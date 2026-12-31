import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { createError } from "../../utils/http-error.js";
import {
  assertAccountUsable,
  assertCategoryUsable,
} from "../transactions/transactions.controller.js";
import { getPreferences, upsertUser } from "../users/users.service.js";
import {
  clearScheduled,
  deleteRuleForever,
  fetchRecurring,
  ruleColumns,
  runRecurring,
} from "./recurring.service.js";
import { firstOccurrence } from "../../../../shared/schedule.js";

const FIELDS = [
  "account_id",
  "category_id",
  "transaction_type",
  "amount_cents",
  "description",
  "merchant",
  "notes",
  "frequency",
  "start_date",
  "end_condition",
  "end_date",
  "occurrence_limit",
  "reminder_enabled",
  "reminder_days_before",
];

const valuesOf = (body) => FIELDS.map((field) => body[field] ?? null);

// Brings the schedule up to date and sends all of it, so the app never has
// to work out what a change did. `posted` tells it to reload transactions.
const sendRecurring = async (req, res, preferences, createdId) => {
  const userId = req.user.sub;
  const posted = await runRecurring(userId, preferences);

  res.status(createdId ? 201 : 200).json({
    success: true,
    data: {
      ...(await fetchRecurring(userId)),
      posted,
      ...(createdId && { created: { recurring_rule_id: createdId } }),
    },
  });
};

const checkReferences = async (run, userId, body) => {
  await assertAccountUsable(run, userId, body.account_id);
  await assertCategoryUsable(
    run,
    userId,
    body.category_id,
    body.transaction_type,
  );
};

// Drops what is scheduled and restarts from there, never before today.
const reschedule = async (run, userId, rule, changes, today) => {
  const { earliest, count } = await clearScheduled(
    run,
    userId,
    rule.recurring_rule_id,
  );
  const from = [earliest ?? rule.next_occurrence_date, today].sort()[1];

  return {
    next: firstOccurrence(changes.start_date, changes.frequency, from),
    generated: Math.max(rule.generated_occurrences - count, 0),
  };
};

const findRule = async (run, userId, ruleId) => {
  const { rows } = await run(
    `
      SELECT ${ruleColumns}
      FROM f_wallet.recurring_rules
      WHERE recurring_rule_id = $1 AND user_id = $2
      FOR UPDATE
    `,
    [ruleId, userId],
  );
  if (!rows[0]) throw createError("Recurring transaction not found.", 404);
  return rows[0];
};

// GET /api/v1/recurring
export const getRecurring = async (req, res) =>
  sendRecurring(req, res, await getPreferences(req.user.sub));

// POST /api/v1/recurring
// A start date in the past only sets the rhythm: nothing is added for dates
// before today.
export const createRule = async (req, res) => {
  const body = req.validated.body;
  const userId = req.user.sub;

  await upsertUser(req.user);
  const preferences = await getPreferences(userId);
  await checkReferences(query, userId, body);

  const ruleId = randomUUID();
  const next = firstOccurrence(
    body.start_date,
    body.frequency,
    todayIn(preferences.timezone),
  );

  await query(
    `
      INSERT INTO f_wallet.recurring_rules (
        recurring_rule_id, user_id, next_occurrence_date, ${FIELDS.join(", ")}
      )
      VALUES ($1, $2, $3, ${FIELDS.map((_, index) => `$${index + 4}`).join(", ")})
    `,
    [ruleId, userId, next, ...valuesOf(body)],
  );

  await sendRecurring(req, res, preferences, ruleId);
};

// PUT /api/v1/recurring/:ruleId
// Transactions already posted keep their values; upcoming ones are redone.
export const updateRule = async (req, res) => {
  const body = req.validated.body;
  const { ruleId } = req.validated.params;
  const userId = req.user.sub;
  const preferences = await getPreferences(userId);

  await transaction(async (client) => {
    const run = (text, params) => client.query(text, params);
    const rule = await findRule(run, userId, ruleId);
    await checkReferences(run, userId, body);

    const { next, generated } = await reschedule(
      run,
      userId,
      rule,
      body,
      todayIn(preferences.timezone),
    );

    if (body.occurrence_limit != null && body.occurrence_limit < generated) {
      throw createError(
        `This has already happened ${generated} times, so it can't stop earlier than that.`,
        400,
      );
    }

    await run(
      `
        UPDATE f_wallet.recurring_rules
        SET
          next_occurrence_date = $3,
          generated_occurrences = $4,
          ${FIELDS.map((field, index) => `${field} = $${index + 5}`).join(", ")},
          updated_at = DEFAULT
        WHERE recurring_rule_id = $1 AND user_id = $2
      `,
      [ruleId, userId, next, generated, ...valuesOf(body)],
    );
  });

  await sendRecurring(req, res, preferences);
};

// PATCH /api/v1/recurring/:ruleId/status
// Pausing removes what is scheduled; dates missed while paused are skipped.
export const setRuleStatus = async (req, res) => {
  const { ruleId } = req.validated.params;
  const userId = req.user.sub;
  const preferences = await getPreferences(userId);

  await transaction(async (client) => {
    const run = (text, params) => client.query(text, params);
    const rule = await findRule(run, userId, ruleId);
    const { next, generated } = await reschedule(
      run,
      userId,
      rule,
      rule,
      todayIn(preferences.timezone),
    );

    await run(
      `
        UPDATE f_wallet.recurring_rules
        SET
          status = $3,
          next_occurrence_date = $4,
          generated_occurrences = $5,
          updated_at = DEFAULT
        WHERE recurring_rule_id = $1 AND user_id = $2
      `,
      [ruleId, userId, req.validated.body.status, next, generated],
    );
  });

  await sendRecurring(req, res, preferences);
};

// DELETE /api/v1/recurring/:ruleId
export const deleteRule = async (req, res) => {
  const { ruleId } = req.validated.params;
  const userId = req.user.sub;

  await transaction(async (client) => {
    const run = (text, params) => client.query(text, params);
    const deleted = await deleteRuleForever(run, userId, ruleId);
    if (deleted.rowCount === 0) {
      throw createError("Recurring transaction not found.", 404);
    }
  });

  await sendRecurring(req, res, await getPreferences(userId));
};

// DELETE /api/v1/recurring/upcoming/:transactionId
// Skips one occurrence. The row stays as "deleted" so it isn't created again.
export const skipOccurrence = async (req, res) => {
  const userId = req.user.sub;

  const skipped = await query(
    `
      UPDATE f_wallet.transactions
      SET status = 'deleted', deleted_at = now(), updated_at = DEFAULT
      WHERE transaction_id = $1 AND user_id = $2 AND status = 'scheduled'
      RETURNING recurring_rule_id, recurrence_occurrence_date::text AS date
    `,
    [req.validated.params.transactionId, userId],
  );

  if (skipped.rowCount === 0) {
    throw createError("Upcoming transaction not found.", 404);
  }

  await query(
    `
      DELETE FROM f_wallet.reminders
      WHERE user_id = $1
        AND recurring_rule_id = $2
        AND recurrence_occurrence_date = $3::date
    `,
    [userId, skipped.rows[0].recurring_rule_id, skipped.rows[0].date],
  );

  await sendRecurring(req, res, await getPreferences(userId));
};
