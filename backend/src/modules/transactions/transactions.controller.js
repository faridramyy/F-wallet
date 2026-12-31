import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { assertAccountUsable } from "../accounts/accounts.service.js";
import { assertCategoryUsable } from "../categories/categories.service.js";
import {
  createIncomeOrExpense,
  findTransaction,
  selectTransactions,
  signedAmount,
  updateEntry,
  updateTransactionRow,
} from "./transactions.service.js";

// Income and expense are edited here; transfers and refunds have their own
// endpoints (transfers.controller.js, refunds.controller.js).
const EDITABLE_TYPES = ["income", "expense"];

// Types the user can delete. Adjustments are system-made.
const DELETABLE_TYPES = ["income", "expense", "transfer", "refund"];

// GET /api/v1/transactions
export const getTransactions = async (req, res) => {
  const filters = req.validated.query;
  const userId = req.user.sub;

  const conditions = ["t.user_id = $1", "t.status = 'posted'"];
  const params = [userId];

  const addCondition = (sql, value) => {
    params.push(value);
    conditions.push(sql.replace("?", `$${params.length}`));
  };

  if (filters.transaction_type) {
    addCondition("t.transaction_type = ?", filters.transaction_type);
  }

  if (filters.category_id) {
    addCondition("t.category_id = ?", filters.category_id);
  }

  if (filters.from) {
    addCondition("t.transaction_date >= ?::date", filters.from);
  }

  if (filters.to) {
    addCondition("t.transaction_date <= ?::date", filters.to);
  }

  // The account lives on the entries table, so filter with EXISTS.
  if (filters.account_id) {
    addCondition(
      `EXISTS (
        SELECT 1
        FROM f_wallet.transaction_entries AS e
        WHERE e.user_id = t.user_id
          AND e.transaction_id = t.transaction_id
          AND e.account_id = ?
      )`,
      filters.account_id,
    );
  }

  // Ask for one extra row so we can tell the client if there is a next page
  // without running a separate COUNT query.
  params.push(filters.limit + 1, filters.offset);

  const found = await selectTransactions(
    query,
    userId,
    `
      WHERE ${conditions.join(" AND ")}
      ORDER BY t.transaction_date DESC, t.created_at DESC, t.transaction_id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  ok(res, {
    transactions: found.slice(0, filters.limit),
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      has_more: found.length > filters.limit,
    },
  });
};

// GET /api/v1/transactions/:transactionId
export const getTransaction = async (req, res) => {
  const found = await findTransaction(
    query,
    req.user.sub,
    req.validated.params.transactionId,
  );

  if (!found) throw createError("Transaction not found.", 404);

  ok(res, { transaction: found });
};

// POST /api/v1/transactions
export const createTransaction = async (req, res) =>
  ok(
    res,
    { transaction: await createIncomeOrExpense(req.user, req.validated.body) },
    201,
  );

// PATCH /api/v1/transactions/:transactionId
export const updateTransaction = async (req, res) => {
  const { transactionId } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user.sub;

  const updated = await transaction(async (run) => {
    const existing = await findTransaction(run, userId, transactionId);

    if (!existing) throw createError("Transaction not found.", 404);

    if (!EDITABLE_TYPES.includes(existing.transaction_type)) {
      throw createError(
        "Only income and expense transactions can be edited.",
        400,
      );
    }

    // An expense with refunds must stay an expense, and cannot drop below
    // what has already been refunded.
    if (existing.refunded_cents > 0) {
      if (
        updates.transaction_type !== undefined &&
        updates.transaction_type !== existing.transaction_type
      ) {
        throw createError(
          "This expense has refunds, so it cannot become income.",
          400,
        );
      }

      if (
        updates.amount_cents !== undefined &&
        updates.amount_cents < existing.refunded_cents
      ) {
        throw createError(
          "The amount cannot be less than what has already been refunded.",
          400,
        );
      }
    }

    const entry = existing.entries[0];

    if (!entry) {
      throw createError("Transaction has no account entry.", 409);
    }

    const pick = pickUpdate(updates);
    const type = pick("transaction_type", existing.transaction_type);
    const accountId = pick("account_id", entry.account_id);
    const categoryId = pick("category_id", existing.category_id);
    const amountCents = pick("amount_cents", existing.amount_cents);

    // Only re-validate what changed. Otherwise a transaction could never be
    // edited again after its category or account was archived.
    if (updates.account_id !== undefined) {
      await assertAccountUsable(run, userId, accountId);
    }

    const categoryChanged = updates.category_id !== undefined;
    const typeChanged = type !== existing.transaction_type;

    if (categoryId && (categoryChanged || typeChanged)) {
      await assertCategoryUsable(run, userId, categoryId, type);
    }

    await updateTransactionRow(run, userId, transactionId, {
      category_id: categoryId,
      transaction_type: type,
      amount_cents: amountCents,
      transaction_date: pick("transaction_date", existing.transaction_date),
      description: pick("description", existing.description),
      merchant: pick("merchant", existing.merchant),
      notes: pick("notes", existing.notes),
    });

    await updateEntry(run, userId, entry.entry_id, {
      accountId,
      role: type,
      amountCents: signedAmount(type, amountCents),
    });

    return findTransaction(run, userId, transactionId);
  });

  ok(res, { transaction: updated });
};

// DELETE /api/v1/transactions/:transactionId
// Moves it to "Recently deleted" (trash.controller.js), where it can be
// restored or deleted for good.
export const deleteTransaction = async (req, res) => {
  const { transactionId } = req.validated.params;
  const userId = req.user.sub;

  const existing = await findTransaction(query, userId, transactionId);

  if (!existing) throw createError("Transaction not found.", 404);

  if (!DELETABLE_TYPES.includes(existing.transaction_type)) {
    throw createError("This transaction cannot be deleted.", 400);
  }

  // A refund must point at a live expense.
  if (existing.refunded_cents > 0) {
    throw createError(
      "This expense has refunds. Delete its refunds first.",
      400,
    );
  }

  await query(
    `
      UPDATE f_wallet.transactions
      SET status = 'deleted', deleted_at = NOW(), updated_at = DEFAULT
      WHERE transaction_id = $1 AND user_id = $2 AND status = 'posted'
    `,
    [transactionId, userId],
  );

  ok(res, { transaction_id: transactionId });
};
