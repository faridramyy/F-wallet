import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";

// Accounts with `entries_total_cents`: the sum of the account's ledger
// entries from posted (not deleted or scheduled) transactions. Entries are
// signed from the account's point of view, so for cash, checking and savings
// the live balance is opening_balance_cents + entries_total_cents. The
// client applies the credit-card rule (see frontend/src/lib/accounts.js).
const selectAccounts = async (
  userId,
  { archived = false, accountId = null } = {},
) => {
  const { rows } = await query(
    `
      SELECT
        a.account_id,
        a.account_name,
        a.account_type,
        a.institution_name,
        a.currency,
        a.opening_balance_cents,
        a.credit_limit_cents,
        a.card_last_four,
        a.statement_closing_day,
        a.payment_due_day,
        a.include_in_net_worth,
        a.is_archived,
        a.archived_at,
        a.notes,
        a.display_order,
        a.created_at,
        a.updated_at,
        COALESCE(totals.entries_total_cents, 0) AS entries_total_cents
      FROM f_wallet.accounts a
      LEFT JOIN (
        SELECT e.account_id, SUM(e.amount_cents) AS entries_total_cents
        FROM f_wallet.transaction_entries e
        JOIN f_wallet.transactions t
          ON t.user_id = e.user_id
         AND t.transaction_id = e.transaction_id
        WHERE e.user_id = $1
          AND t.status = 'posted'
        GROUP BY e.account_id
      ) totals ON totals.account_id = a.account_id
      WHERE a.user_id = $1
        AND a.is_archived = $2
        AND ($3::uuid IS NULL OR a.account_id = $3::uuid)
      ORDER BY ${archived ? "a.archived_at DESC, a.account_name" : "a.display_order"} ASC
    `,
    [userId, archived, accountId],
  );
  return rows;
};

export const fetchAccounts = (userId) => selectAccounts(userId);

export const fetchArchivedAccounts = (userId) =>
  selectAccounts(userId, { archived: true });

// One account, active unless `archived` is true.
export const findAccount = async (userId, accountId, archived = false) => {
  const [account] = await selectAccounts(userId, { archived, accountId });
  if (!account) throw createError("Account not found.", 404);
  return account;
};

export const assertAccountUsable = async (
  run,
  userId,
  accountId,
  label = "Account",
) => {
  const { rowCount } = await run(
    `
      SELECT 1
      FROM f_wallet.accounts
      WHERE account_id = $1 AND user_id = $2 AND is_archived = FALSE
    `,
    [accountId, userId],
  );

  if (rowCount === 0) {
    throw createError(`${label} not found or archived.`, 404);
  }
};
