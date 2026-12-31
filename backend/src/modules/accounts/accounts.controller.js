import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import {
  nextDisplayOrder,
  saveDisplayOrder,
} from "../../database/display-order.js";
import { conflictOnDuplicate, createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { setClause } from "../../utils/sql.js";
import { deleteRuleForever } from "../recurring/recurring.service.js";
import { deleteTransactionsForever } from "../transactions/transactions.service.js";
import { upsertUser } from "../users/users.service.js";
import {
  fetchAccounts,
  fetchArchivedAccounts,
  findAccount,
} from "./accounts.service.js";

const CREDIT_CARD_FIELDS = [
  "credit_limit_cents",
  "card_last_four",
  "statement_closing_day",
  "payment_due_day",
];

const CONFLICT = "An account with this name or position already exists.";

// GET /api/v1/accounts
export const getAccounts = async (req, res) =>
  ok(res, { accounts: await fetchAccounts(req.user.sub) });

// GET /api/v1/accounts/archived
export const getArchivedAccounts = async (req, res) =>
  ok(res, { accounts: await fetchArchivedAccounts(req.user.sub) });

// GET /api/v1/accounts/:accountId
export const getAccount = async (req, res) =>
  ok(res, {
    account: await findAccount(req.user.sub, req.validated.params.accountId),
  });

// POST /api/v1/accounts
export const createAccount = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const data = req.validated.body;
  const userId = req.user.sub;
  const accountId = randomUUID();

  await upsertUser(req.user);

  await transaction(async (run) =>
    run(
      `
        INSERT INTO f_wallet.accounts (
          account_id,
          user_id,
          account_name,
          account_type,
          institution_name,
          currency,
          opening_balance_cents,
          credit_limit_cents,
          card_last_four,
          statement_closing_day,
          payment_due_day,
          include_in_net_worth,
          notes,
          display_order
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13, $14
        )
      `,
      [
        accountId,
        userId,
        data.account_name,
        data.account_type,
        data.institution_name ?? null,
        data.currency ?? "CAD",
        data.opening_balance_cents ?? 0,
        data.credit_limit_cents ?? null,
        data.card_last_four ?? null,
        data.statement_closing_day ?? null,
        data.payment_due_day ?? null,
        data.include_in_net_worth ?? true,
        data.notes ?? null,
        await nextDisplayOrder(run, "accounts", userId),
      ],
    ),
  );

  ok(res, { account: await findAccount(userId, accountId) }, 201);
});

// PATCH /api/v1/accounts/order
export const reorderAccounts = conflictOnDuplicate(
  CONFLICT,
  async (req, res) => {
    const userId = req.user.sub;

    await transaction((run) =>
      saveDisplayOrder(
        run,
        { table: "accounts", idColumn: "account_id", noun: "account" },
        userId,
        req.validated.body.account_ids,
      ),
    );

    ok(res, { accounts: await fetchAccounts(userId) });
  },
);

// PATCH /api/v1/accounts/:accountId
export const updateAccount = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const { accountId } = req.validated.params;
  const userId = req.user.sub;
  let changes = req.validated.body;

  const existing = await findAccount(userId, accountId);

  // Only a credit card has card details, so any other type clears them.
  if ((changes.account_type ?? existing.account_type) !== "credit_card") {
    const sent = CREDIT_CARD_FIELDS.find((field) => changes[field] != null);
    if (sent) {
      throw createError(
        `${sent} is only allowed for credit card accounts.`,
        400,
      );
    }
    changes = {
      ...changes,
      ...Object.fromEntries(CREDIT_CARD_FIELDS.map((field) => [field, null])),
    };
  }

  const { set, values } = setClause(changes, 3);
  await query(
    `
      UPDATE f_wallet.accounts
      SET ${set}
      WHERE account_id = $1 AND user_id = $2 AND is_archived = FALSE
    `,
    [accountId, userId, ...values],
  );

  ok(res, { account: await findAccount(userId, accountId) });
});

// DELETE /api/v1/accounts/:accountId
export const archiveAccount = async (req, res) => {
  const { accountId } = req.validated.params;
  const userId = req.user.sub;

  const { rowCount } = await query(
    `
      UPDATE f_wallet.accounts
      SET is_archived = TRUE, archived_at = NOW(), updated_at = DEFAULT
      WHERE account_id = $1 AND user_id = $2 AND is_archived = FALSE
    `,
    [accountId, userId],
  );

  if (rowCount === 0) throw createError("Account not found.", 404);

  ok(res, { account: await findAccount(userId, accountId, true) });
};

// POST /api/v1/accounts/:accountId/restore
export const restoreAccount = conflictOnDuplicate(
  CONFLICT,
  async (req, res) => {
    const { accountId } = req.validated.params;
    const userId = req.user.sub;

    // The restored account goes to the end of the active list. Every
    // account keeps a unique display_order, archived ones included.
    const { rowCount } = await transaction(async (run) =>
      run(
        `
          UPDATE f_wallet.accounts
          SET
            is_archived = FALSE,
            archived_at = NULL,
            display_order = $3,
            updated_at = DEFAULT
          WHERE account_id = $1 AND user_id = $2 AND is_archived = TRUE
        `,
        [accountId, userId, await nextDisplayOrder(run, "accounts", userId)],
      ),
    );

    if (rowCount === 0) throw createError("Archived account not found.", 404);

    ok(res, { account: await findAccount(userId, accountId) });
  },
);

// DELETE /api/v1/accounts/:accountId/permanent
// Only an archived account, with everything recorded on it. Transfers and
// refunds that touch it go too, which changes the other account's balance.
export const deleteAccountForever = async (req, res) => {
  const { accountId } = req.validated.params;
  const userId = req.user.sub;

  await transaction(async (run) => {
    const account = await run(
      `
        SELECT account_id
        FROM f_wallet.accounts
        WHERE account_id = $1 AND user_id = $2 AND is_archived = TRUE
      `,
      [accountId, userId],
    );

    if (account.rowCount === 0) {
      throw createError("Archived account not found.", 404);
    }

    const rules = await run(
      `
        SELECT recurring_rule_id
        FROM f_wallet.recurring_rules
        WHERE user_id = $1 AND account_id = $2
      `,
      [userId, accountId],
    );
    for (const rule of rules.rows) {
      await deleteRuleForever(run, userId, rule.recurring_rule_id);
    }

    const found = await run(
      `
        SELECT transaction_id
        FROM f_wallet.transaction_entries
        WHERE user_id = $1 AND account_id = $2
        UNION
        SELECT transaction_id
        FROM f_wallet.transactions
        WHERE user_id = $1 AND scheduled_account_id = $2
      `,
      [userId, accountId],
    );
    await deleteTransactionsForever(
      run,
      userId,
      found.rows.map((row) => row.transaction_id),
    );

    // Transfers edited to use other accounts keep no link to this one, but a
    // group without its transaction would block the delete.
    await run(
      `
        DELETE FROM f_wallet.transfer_groups
        WHERE user_id = $1
          AND (source_account_id = $2 OR destination_account_id = $2)
      `,
      [userId, accountId],
    );
    await run(
      `
        UPDATE f_wallet.categories
        SET default_account_id = NULL, updated_at = DEFAULT
        WHERE user_id = $1 AND default_account_id = $2
      `,
      [userId, accountId],
    );
    await run(
      `DELETE FROM f_wallet.accounts WHERE user_id = $1 AND account_id = $2`,
      [userId, accountId],
    );
  });

  ok(res);
};
