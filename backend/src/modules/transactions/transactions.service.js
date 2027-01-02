import { randomUUID } from "node:crypto";

import { transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { setClause } from "../../utils/sql.js";
import { assertAccountUsable } from "../accounts/accounts.service.js";
import { assertCategoryUsable } from "../categories/categories.service.js";

// Reading and writing transactions and their ledger entries, for every kind
// of transaction. `run` is `query`, or the function a database transaction
// gives (database/db.js).
//
// Ledger convention: each entry is signed from the account's point of view,
// so an account balance is opening_balance_cents + SUM(entries).
// Expense = money leaves the account (negative). Income = money enters it.
// A transfer has two entries: -amount on the source, +amount on the
// destination (converted when its currency differs). A refund is one +amount entry (money comes back).
export const signedAmount = (type, cents) =>
  type === "expense" ? -cents : cents;

// `::text` makes Postgres send dates as "2026-11-22". Without it the pg driver
// turns a DATE into a JavaScript Date, and JSON.stringify then shifts it by the
// server's timezone offset (a classic off-by-one-day bug).
const transactionColumns = `
  t.transaction_id,
  t.category_id,
  c.category_name,
  t.transaction_type,
  t.status,
  t.amount_cents,
  t.transaction_date::text AS transaction_date,
  t.effective_date::text AS effective_date,
  t.description,
  t.merchant,
  t.source,
  t.notes,
  t.original_transaction_id,
  t.transfer_group_id,
  t.recurring_rule_id,
  (
    SELECT COALESCE(o.description, o.merchant)
    FROM f_wallet.transactions AS o
    WHERE o.user_id = t.user_id
      AND o.transaction_id = t.original_transaction_id
  ) AS original_title,
  (
    SELECT COALESCE(SUM(r.amount_cents), 0)
    FROM f_wallet.transactions AS r
    WHERE r.user_id = t.user_id
      AND r.original_transaction_id = t.transaction_id
      AND r.status = 'posted'
  ) AS refunded_cents,
  t.created_at,
  t.updated_at
`;

// ---------------------------------------------------------------- reading

// Adds `entries`, `account_id` and `account_name` to each transaction row and
// converts bigint (which pg returns as a string) to a normal number.
// For a transfer, account_* is the source and to_* the destination.
const withEntries = async (run, userId, rows) => {
  if (rows.length === 0) return [];

  const entryResult = await run(
    `
      SELECT
        e.entry_id,
        e.transaction_id,
        e.account_id,
        a.account_name,
        a.currency,
        e.entry_role,
        e.amount_cents
      FROM f_wallet.transaction_entries AS e
      JOIN f_wallet.accounts AS a
        ON a.account_id = e.account_id
       AND a.user_id = e.user_id
      WHERE e.user_id = $1
        AND e.transaction_id = ANY ($2::uuid[])
      ORDER BY
        CASE e.entry_role WHEN 'source' THEN 0 WHEN 'destination' THEN 2 ELSE 1 END,
        e.created_at ASC,
        e.entry_id ASC
    `,
    [userId, rows.map((row) => row.transaction_id)],
  );

  const entriesByTransaction = new Map();

  for (const entry of entryResult.rows) {
    const list = entriesByTransaction.get(entry.transaction_id) ?? [];
    list.push({ ...entry, amount_cents: Number(entry.amount_cents) });
    entriesByTransaction.set(entry.transaction_id, list);
  }

  return rows.map((row) => {
    const entries = entriesByTransaction.get(row.transaction_id) ?? [];
    const destination = entries.find((e) => e.entry_role === "destination");

    return {
      ...row,
      amount_cents: Number(row.amount_cents),
      refunded_cents: Number(row.refunded_cents),
      account_id: entries[0]?.account_id ?? null,
      account_name: entries[0]?.account_name ?? null,
      account_currency: entries[0]?.currency ?? null,
      to_account_id: destination?.account_id ?? null,
      to_account_name: destination?.account_name ?? null,
      to_account_currency: destination?.currency ?? null,
      to_amount_cents: destination?.amount_cents ?? null,
      entries,
    };
  });
};

// Transactions with their entries. `rest` is the SQL from WHERE on, where t is
// the transaction; `extraColumns` adds to the usual columns.
export const selectTransactions = async (
  run,
  userId,
  rest,
  params,
  extraColumns = "",
) => {
  const { rows } = await run(
    `
      SELECT ${transactionColumns}${extraColumns}
      FROM f_wallet.transactions AS t
      LEFT JOIN f_wallet.categories AS c
        ON c.category_id = t.category_id
       AND c.user_id = t.user_id
      ${rest}
    `,
    params,
  );

  return withEntries(run, userId, rows);
};

// One posted transaction, or undefined.
export const findTransaction = async (run, userId, transactionId) => {
  const [found] = await selectTransactions(
    run,
    userId,
    "WHERE t.transaction_id = $1 AND t.user_id = $2 AND t.status = 'posted'",
    [transactionId, userId],
  );
  return found;
};

// ---------------------------------------------------------------- writing

// Adds a posted transaction (without its entries) and returns its id. The
// keys of `fields` are column names.
export const insertTransactionRow = async (run, userId, fields) => {
  const row = {
    transaction_id: randomUUID(),
    user_id: userId,
    status: "posted",
    effective_date: fields.transaction_date,
    ...fields,
  };
  const columns = Object.keys(row);

  await run(
    `
      INSERT INTO f_wallet.transactions (${columns.join(", ")})
      VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})
    `,
    Object.values(row),
  );

  return row.transaction_id;
};

// Changes a posted transaction. `fields` as above, with its date.
export const updateTransactionRow = (run, userId, transactionId, fields) => {
  const { set, values } = setClause(
    { ...fields, effective_date: fields.transaction_date },
    3,
  );

  return run(
    `
      UPDATE f_wallet.transactions
      SET ${set}
      WHERE transaction_id = $1 AND user_id = $2 AND status = 'posted'
    `,
    [transactionId, userId, ...values],
  );
};

export const insertEntry = (run, userId, entry) =>
  run(
    `
      INSERT INTO f_wallet.transaction_entries (
        entry_id,
        user_id,
        transaction_id,
        account_id,
        entry_role,
        amount_cents
      )
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      randomUUID(),
      userId,
      entry.transactionId,
      entry.accountId,
      entry.role,
      entry.amountCents,
    ],
  );

export const updateEntry = (run, userId, entryId, entry) =>
  run(
    `
      UPDATE f_wallet.transaction_entries
      SET account_id = $3, entry_role = $4, amount_cents = $5
      WHERE entry_id = $1 AND user_id = $2
    `,
    [entryId, userId, entry.accountId, entry.role, entry.amountCents],
  );

// Saves an income or expense and returns it.
export const createIncomeOrExpense = (user, data) =>
  transaction(async (run) => {
    const userId = user.sub;
    const { account_id: accountId, ...fields } = data;
    const type = data.transaction_type;

    await assertAccountUsable(run, userId, accountId);
    if (data.category_id) {
      await assertCategoryUsable(run, userId, data.category_id, type);
    }

    const transactionId = await insertTransactionRow(run, userId, {
      ...fields,
      source: user.apiTokenId ? "iphone_shortcut" : "manual",
    });

    await insertEntry(run, userId, {
      transactionId,
      accountId,
      role: type,
      amountCents: signedAmount(type, data.amount_cents),
    });

    return findTransaction(run, userId, transactionId);
  });

// Deletes transactions with everything that hangs on them: ledger entries,
// refunds and transfer groups.
export const deleteTransactionsForever = async (run, userId, ids) => {
  if (ids.length === 0) return;

  const { rows } = await run(
    `
      SELECT transaction_id, transfer_group_id
      FROM f_wallet.transactions
      WHERE user_id = $1
        AND (
          transaction_id = ANY ($2::uuid[])
          OR original_transaction_id = ANY ($2::uuid[])
        )
    `,
    [userId, ids],
  );
  const all = [userId, rows.map((row) => row.transaction_id)];

  await run(
    `
      DELETE FROM f_wallet.transaction_entries
      WHERE user_id = $1 AND transaction_id = ANY ($2::uuid[])
    `,
    all,
  );
  // The saved response holds a copy of the transaction.
  await run(
    `
      DELETE FROM f_wallet.api_idempotency_keys
      WHERE user_id = $1 AND transaction_id = ANY ($2::uuid[])
    `,
    all,
  );
  // Refunds point at their expense, so they go first.
  await run(
    `
      DELETE FROM f_wallet.transactions
      WHERE user_id = $1
        AND transaction_id = ANY ($2::uuid[])
        AND original_transaction_id IS NOT NULL
    `,
    all,
  );
  await run(
    `
      DELETE FROM f_wallet.transactions
      WHERE user_id = $1 AND transaction_id = ANY ($2::uuid[])
    `,
    all,
  );
  await run(
    `
      DELETE FROM f_wallet.transfer_groups
      WHERE user_id = $1 AND transfer_group_id = ANY ($2::uuid[])
    `,
    [userId, rows.map((row) => row.transfer_group_id).filter(Boolean)],
  );
};

// ---------------------------------------------------------------- refunds

export const assertWithinRefundable = (amountCents, refundableCents) => {
  if (amountCents > refundableCents) {
    throw createError(
      refundableCents > 0
        ? `You can refund at most $${(refundableCents / 100).toFixed(2)} for this expense.`
        : "This expense has already been fully refunded.",
      400,
    );
  }
};
