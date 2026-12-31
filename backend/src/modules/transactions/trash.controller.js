import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import {
  assertWithinRefundable,
  deleteTransactionsForever,
  findTransaction,
  selectTransactions,
} from "./transactions.service.js";

// "Recently deleted": transactions with status "deleted". Skipped recurring
// occurrences have that status too, but never had money in them, so they are
// left out (they still have a scheduled_account_id).
const IN_TRASH = "status = 'deleted' AND scheduled_account_id IS NULL";

// GET /api/v1/transactions/deleted
export const getDeletedTransactions = async (req, res) =>
  ok(res, {
    transactions: await selectTransactions(
      query,
      req.user.sub,
      `
        WHERE t.user_id = $1
          AND t.status = 'deleted'
          AND t.scheduled_account_id IS NULL
        ORDER BY t.deleted_at DESC
        LIMIT 200
      `,
      [req.user.sub],
      ", t.deleted_at",
    ),
  });

// POST /api/v1/transactions/:transactionId/restore
export const restoreTransaction = async (req, res) => {
  const { transactionId } = req.validated.params;
  const userId = req.user.sub;

  const restored = await transaction(async (run) => {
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

  ok(res, { transaction: restored });
};

// All of it when transactionId is null. Returns how many were there.
const removeFromTrash = (userId, transactionId) =>
  transaction(async (run) => {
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

  ok(res);
};

// DELETE /api/v1/transactions/deleted
export const emptyTrash = async (req, res) =>
  ok(res, { deleted: await removeFromTrash(req.user.sub, null) });
