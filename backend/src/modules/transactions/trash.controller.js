import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { assertWithinRefundable } from "./refunds.controller.js";
import {
  findTransaction,
  transactionColumns,
  withEntries,
} from "./transactions.controller.js";

// "Recently deleted": transactions with status "deleted". Skipped recurring
// occurrences have that status too, but never had money in them, so they are
// left out (they still have a scheduled_account_id).
const IN_TRASH = "status = 'deleted' AND scheduled_account_id IS NULL";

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

// GET /api/v1/transactions/deleted
export const getDeletedTransactions = async (req, res) => {
  const userId = req.user.sub;

  const result = await query(
    `
      SELECT ${transactionColumns}, t.deleted_at
      FROM f_wallet.transactions AS t
      LEFT JOIN f_wallet.categories AS c
        ON c.category_id = t.category_id
       AND c.user_id = t.user_id
      WHERE t.user_id = $1 AND t.${IN_TRASH.replace("AND ", "AND t.")}
      ORDER BY t.deleted_at DESC
      LIMIT 200
    `,
    [userId],
  );

  res.json({
    success: true,
    data: { transactions: await withEntries(query, userId, result.rows) },
  });
};

// POST /api/v1/transactions/:transactionId/restore
export const restoreTransaction = async (req, res) => {
  const { transactionId } = req.validated.params;
  const userId = req.user.sub;

  const restored = await transaction(async (client) => {
    const run = (text, params) => client.query(text, params);

    const { rows } = await run(
      `
        UPDATE f_wallet.transactions
        SET status = 'posted', deleted_at = NULL, updated_at = DEFAULT
        WHERE transaction_id = $1 AND user_id = $2 AND ${IN_TRASH}
        RETURNING original_transaction_id
      `,
      [transactionId, userId],
    );

    if (!rows[0]) throw createError("Deleted transaction not found.", 404);

    // A refund needs its expense, with enough left to refund. The restored
    // refund is already part of refunded_cents.
    if (rows[0].original_transaction_id) {
      const expense = await findTransaction(
        run,
        userId,
        rows[0].original_transaction_id,
      );
      if (!expense) {
        throw createError("Restore the refunded expense first.", 409);
      }
      const refund = await findTransaction(run, userId, transactionId);
      assertWithinRefundable(
        refund.amount_cents,
        expense.amount_cents - expense.refunded_cents + refund.amount_cents,
      );
    }

    return findTransaction(run, userId, transactionId);
  });

  res.json({ success: true, data: { transaction: restored } });
};

const removeFromTrash = async (userId, transactionId) =>
  transaction(async (client) => {
    const run = (text, params) => client.query(text, params);

    const { rows } = await run(
      `
        SELECT transaction_id
        FROM f_wallet.transactions
        WHERE user_id = $1
          AND ${IN_TRASH}
          AND ($2::uuid IS NULL OR transaction_id = $2::uuid)
      `,
      [userId, transactionId],
    );

    await deleteTransactionsForever(
      run,
      userId,
      rows.map((row) => row.transaction_id),
    );
    return rows.length;
  });

// DELETE /api/v1/transactions/:transactionId/permanent
export const deleteForever = async (req, res) => {
  const { transactionId } = req.validated.params;

  if ((await removeFromTrash(req.user.sub, transactionId)) === 0) {
    throw createError("Deleted transaction not found.", 404);
  }

  res.json({ success: true, data: {} });
};

// DELETE /api/v1/transactions/deleted
export const emptyTrash = async (req, res) => {
  res.json({
    success: true,
    data: { deleted: await removeFromTrash(req.user.sub, null) },
  });
};
