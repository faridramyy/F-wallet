import { transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { assertAccountUsable } from "../accounts/accounts.service.js";
import {
  assertWithinRefundable,
  findTransaction,
  insertEntry,
  insertTransactionRow,
  updateEntry,
  updateTransactionRow,
} from "./transactions.service.js";

// A refund is money returned for an expense. It is one transaction row
// (type "refund") pointing at the expense through original_transaction_id,
// with one +amount ledger entry on the account the money comes back to.
// It keeps the expense's category, so the category's spending goes down by
// the refunded amount. All refunds of an expense together can never exceed
// the expense.

// The expense a refund belongs to, checked to be a live expense.
const findRefundableExpense = async (run, userId, expenseId) => {
  const expense = await findTransaction(run, userId, expenseId);

  if (!expense) {
    throw createError("Expense not found.", 404);
  }

  if (expense.transaction_type !== "expense") {
    throw createError("Only expenses can be refunded.", 400);
  }

  return expense;
};

// POST /api/v1/transactions/:transactionId/refunds
// :transactionId is the expense being refunded.
export const createRefund = async (req, res) => {
  const data = req.validated.body;
  const userId = req.user.sub;

  const created = await transaction(async (run) => {
    const expense = await findRefundableExpense(
      run,
      userId,
      req.validated.params.transactionId,
    );

    assertWithinRefundable(
      data.amount_cents,
      expense.amount_cents - expense.refunded_cents,
    );

    // By default the money goes back to the account that paid.
    const accountId = data.account_id ?? expense.account_id;
    await assertAccountUsable(run, userId, accountId);

    const refundId = await insertTransactionRow(run, userId, {
      transaction_type: "refund",
      category_id: expense.category_id,
      original_transaction_id: expense.transaction_id,
      amount_cents: data.amount_cents,
      transaction_date: data.transaction_date,
      description: data.description,
      merchant: expense.merchant,
      source: "manual",
      notes: data.notes,
    });

    await insertEntry(run, userId, {
      transactionId: refundId,
      accountId,
      role: "refund",
      amountCents: data.amount_cents,
    });

    return findTransaction(run, userId, refundId);
  });

  ok(res, { transaction: created }, 201);
};

// PATCH /api/v1/transactions/refunds/:transactionId
// :transactionId is the refund itself.
export const updateRefund = async (req, res) => {
  const { transactionId: refundId } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user.sub;

  const updated = await transaction(async (run) => {
    const refund = await findTransaction(run, userId, refundId);

    if (refund?.transaction_type !== "refund") {
      throw createError("Refund not found.", 404);
    }

    const entry = refund.entries[0];

    if (!entry) throw createError("Refund has no account entry.", 409);

    const pick = pickUpdate(updates);
    const accountId = pick("account_id", entry.account_id);
    const amountCents = pick("amount_cents", refund.amount_cents);

    if (updates.amount_cents !== undefined) {
      const expense = await findRefundableExpense(
        run,
        userId,
        refund.original_transaction_id,
      );

      // This refund's own amount is still counted in refunded_cents.
      assertWithinRefundable(
        amountCents,
        expense.amount_cents - expense.refunded_cents + refund.amount_cents,
      );
    }

    if (updates.account_id !== undefined) {
      await assertAccountUsable(run, userId, accountId);
    }

    await updateTransactionRow(run, userId, refundId, {
      amount_cents: amountCents,
      transaction_date: pick("transaction_date", refund.transaction_date),
      description: pick("description", refund.description),
      notes: pick("notes", refund.notes),
    });

    await updateEntry(run, userId, entry.entry_id, {
      accountId,
      role: "refund",
      amountCents,
    });

    return findTransaction(run, userId, refundId);
  });

  ok(res, { transaction: updated });
};
