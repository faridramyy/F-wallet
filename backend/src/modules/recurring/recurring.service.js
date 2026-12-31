import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import { addDays, todayIn } from "../../utils/dates.js";
import { createReminder } from "../reminders/reminders.service.js";
import { insertEntry } from "../transactions/transactions.controller.js";
import { isFinished, nextOccurrence } from "../../../../shared/schedule.js";

// A rule creates its transactions ahead of time with status "scheduled" and
// no ledger entry, so they don't touch balances or reports. On their date
// they become "posted" and get their entry.

export const ruleColumns = `
  recurring_rule_id,
  account_id,
  category_id,
  transaction_type,
  amount_cents,
  description,
  merchant,
  notes,
  frequency,
  start_date::text AS start_date,
  next_occurrence_date::text AS next_occurrence_date,
  end_condition,
  end_date::text AS end_date,
  occurrence_limit,
  generated_occurrences,
  status,
  reminder_enabled,
  reminder_days_before
`;

// Stops a rule nobody has run for years from filling one transaction.
const MAX_PER_RUN = 400;

const ruleTitle = (rule) =>
  rule.description || rule.merchant || "Recurring transaction";

const createOccurrences = (userId, ruleId, preferences, horizon) =>
  transaction(async (client) => {
    const run = (text, params) => client.query(text, params);

    // Locked, so two runs at once can't both advance the rule.
    const { rows } = await run(
      `
        SELECT ${ruleColumns}
        FROM f_wallet.recurring_rules
        WHERE recurring_rule_id = $1 AND user_id = $2 AND status = 'active'
        FOR UPDATE
      `,
      [ruleId, userId],
    );
    const rule = rows[0];
    if (!rule) return;

    for (
      let created = 0;
      created < MAX_PER_RUN &&
      rule.next_occurrence_date <= horizon &&
      !isFinished(rule);
      created += 1
    ) {
      const date = rule.next_occurrence_date;

      // An occurrence the user skipped is still there as "deleted", and
      // stays skipped.
      const inserted = await run(
        `
          INSERT INTO f_wallet.transactions (
            transaction_id, user_id, category_id, transaction_type, status,
            amount_cents, transaction_date, effective_date, description,
            merchant, source, notes, recurring_rule_id,
            recurrence_occurrence_date, scheduled_account_id
          )
          VALUES (
            $1, $2, $3, $4, 'scheduled', $5, $6::date, $6::date, $7, $8,
            'system', $9, $10, $6::date, $11
          )
          ON CONFLICT (user_id, recurring_rule_id, recurrence_occurrence_date)
          DO NOTHING
        `,
        [
          randomUUID(),
          userId,
          rule.category_id,
          rule.transaction_type,
          rule.amount_cents,
          date,
          rule.description,
          rule.merchant,
          rule.notes,
          ruleId,
          rule.account_id,
        ],
      );

      if (
        inserted.rowCount > 0 &&
        rule.reminder_enabled &&
        preferences.notify_recurring_reminders
      ) {
        await createReminder(run, userId, {
          title: `${ruleTitle(rule)} on ${date}`,
          description: `${(Number(rule.amount_cents) / 100).toFixed(2)} ${rule.transaction_type}, added automatically on its date.`,
          dueDate: addDays(date, -rule.reminder_days_before),
          ruleId,
          occurrenceDate: date,
        });
      }

      rule.generated_occurrences += 1;
      rule.next_occurrence_date = nextOccurrence(
        rule.start_date,
        rule.frequency,
        date,
      );
    }

    await run(
      `
        UPDATE f_wallet.recurring_rules
        SET next_occurrence_date = $3::date, generated_occurrences = $4
        WHERE recurring_rule_id = $1 AND user_id = $2
      `,
      [ruleId, userId, rule.next_occurrence_date, rule.generated_occurrences],
    );
  });

const postOccurrence = (userId, row) =>
  transaction(async (client) => {
    const run = (text, params) => client.query(text, params);

    const updated = await run(
      `
        UPDATE f_wallet.transactions
        SET status = 'posted', scheduled_account_id = NULL, updated_at = DEFAULT
        WHERE transaction_id = $1 AND user_id = $2 AND status = 'scheduled'
      `,
      [row.transaction_id, userId],
    );
    // Another run posted it first.
    if (updated.rowCount === 0) return;

    const cents = Number(row.amount_cents);
    await insertEntry(run, userId, {
      transactionId: row.transaction_id,
      accountId: row.scheduled_account_id,
      role: row.transaction_type,
      amountCents: row.transaction_type === "expense" ? -cents : cents,
    });
  });

// Creates upcoming transactions and posts those that are due. Returns how
// many were posted. Rules on an archived account or category wait.
export const runRecurring = async (userId, preferences) => {
  const today = todayIn(preferences.timezone);
  const horizon = addDays(today, preferences.recurring_generation_window_days);

  const rules = await query(
    `
      SELECT r.recurring_rule_id
      FROM f_wallet.recurring_rules AS r
      JOIN f_wallet.accounts AS a
        ON a.user_id = r.user_id AND a.account_id = r.account_id
      JOIN f_wallet.categories AS c
        ON c.user_id = r.user_id AND c.category_id = r.category_id
      WHERE r.user_id = $1
        AND r.status = 'active'
        AND r.next_occurrence_date <= $2::date
        AND (r.end_date IS NULL OR r.next_occurrence_date <= r.end_date)
        AND (
          r.occurrence_limit IS NULL
          OR r.generated_occurrences < r.occurrence_limit
        )
        AND a.is_archived = FALSE
        AND c.is_archived = FALSE
    `,
    [userId, horizon],
  );

  for (const { recurring_rule_id: ruleId } of rules.rows) {
    await createOccurrences(userId, ruleId, preferences, horizon);
  }

  const due = await query(
    `
      SELECT
        t.transaction_id, t.transaction_type, t.amount_cents,
        t.scheduled_account_id
      FROM f_wallet.transactions AS t
      JOIN f_wallet.accounts AS a
        ON a.user_id = t.user_id AND a.account_id = t.scheduled_account_id
      WHERE t.user_id = $1
        AND t.status = 'scheduled'
        AND t.transaction_date <= $2::date
        AND a.is_archived = FALSE
    `,
    [userId, today],
  );

  for (const row of due.rows) await postOccurrence(userId, row);

  return due.rowCount;
};

// Removes what a rule has scheduled but not posted. Returns the earliest
// date removed (null when nothing was) and how many.
export const clearScheduled = async (run, userId, ruleId) => {
  const removed = await run(
    `
      DELETE FROM f_wallet.transactions
      WHERE user_id = $1 AND recurring_rule_id = $2 AND status = 'scheduled'
      RETURNING recurrence_occurrence_date::text AS date
    `,
    [userId, ruleId],
  );

  await run(
    `
      DELETE FROM f_wallet.reminders
      WHERE user_id = $1 AND recurring_rule_id = $2
    `,
    [userId, ruleId],
  );

  return {
    earliest: removed.rows.map((row) => row.date).sort()[0] ?? null,
    count: removed.rowCount,
  };
};

// Deletes a rule for good. Transactions it already posted stay, unlinked.
export const deleteRuleForever = async (run, userId, ruleId) => {
  await clearScheduled(run, userId, ruleId);

  // Skipped occurrences only exist to stop the rule from creating them again.
  await run(
    `
      DELETE FROM f_wallet.transactions
      WHERE user_id = $1
        AND recurring_rule_id = $2
        AND status = 'deleted'
        AND scheduled_account_id IS NOT NULL
    `,
    [userId, ruleId],
  );

  await run(
    `
      UPDATE f_wallet.transactions
      SET recurring_rule_id = NULL, recurrence_occurrence_date = NULL
      WHERE user_id = $1 AND recurring_rule_id = $2
    `,
    [userId, ruleId],
  );

  return run(
    `
      DELETE FROM f_wallet.recurring_rules
      WHERE user_id = $1 AND recurring_rule_id = $2
    `,
    [userId, ruleId],
  );
};

// Every rule and every scheduled transaction, for the app.
export const fetchRecurring = async (userId) => {
  const [rules, upcoming] = await Promise.all([
    query(
      `
        SELECT ${ruleColumns}
        FROM f_wallet.recurring_rules
        WHERE user_id = $1
        ORDER BY next_occurrence_date ASC, created_at ASC
      `,
      [userId],
    ),
    query(
      `
        SELECT
          t.transaction_id,
          t.recurring_rule_id,
          t.transaction_type,
          t.amount_cents,
          t.transaction_date::text AS transaction_date,
          t.description,
          t.merchant,
          c.category_name,
          a.account_name
        FROM f_wallet.transactions AS t
        LEFT JOIN f_wallet.categories AS c
          ON c.user_id = t.user_id AND c.category_id = t.category_id
        LEFT JOIN f_wallet.accounts AS a
          ON a.user_id = t.user_id AND a.account_id = t.scheduled_account_id
        WHERE t.user_id = $1 AND t.status = 'scheduled'
        ORDER BY t.transaction_date ASC, t.created_at ASC
      `,
      [userId],
    ),
  ]);

  const withNumber = (row) => ({
    ...row,
    amount_cents: Number(row.amount_cents),
  });

  return {
    rules: rules.rows.map((rule) => ({
      ...withNumber(rule),
      is_finished: isFinished(rule),
    })),
    upcoming: upcoming.rows.map(withNumber),
  };
};
