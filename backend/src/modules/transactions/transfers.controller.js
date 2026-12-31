import { randomUUID } from "node:crypto";

import { transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { assertAccountUsable } from "../accounts/accounts.service.js";
import {
  findTransaction,
  insertEntry,
  insertTransactionRow,
  updateEntry,
  updateTransactionRow,
} from "./transactions.service.js";

// A transfer moves money between two of the user's own accounts. It is one
// transaction row (type "transfer", no category) linked to a transfer_groups
// row that names both accounts, with two ledger entries:
//   source       -amount  (money leaves)
//   destination  +amount  (money arrives; paying a credit card lowers its debt)
// Transfers are not income or spending, so reports leave them out.

// POST /api/v1/transactions/transfers
export const createTransfer = async (req, res) => {
  const data = req.validated.body;
  const userId = req.user.sub;

  const created = await transaction(async (run) => {
    await assertAccountUsable(run, userId, data.from_account_id);
    await assertAccountUsable(run, userId, data.to_account_id);

    const transferGroupId = randomUUID();
    await run(
      `
        INSERT INTO f_wallet.transfer_groups (
          transfer_group_id,
          user_id,
          source_account_id,
          destination_account_id
        )
        VALUES ($1, $2, $3, $4)
      `,
      [transferGroupId, userId, data.from_account_id, data.to_account_id],
    );

    const transactionId = await insertTransactionRow(run, userId, {
      transaction_type: "transfer",
      transfer_group_id: transferGroupId,
      amount_cents: data.amount_cents,
      transaction_date: data.transaction_date,
      description: data.description,
      source: "manual",
      notes: data.notes,
    });

    await insertEntry(run, userId, {
      transactionId,
      accountId: data.from_account_id,
      role: "source",
      amountCents: -data.amount_cents,
    });

    await insertEntry(run, userId, {
      transactionId,
      accountId: data.to_account_id,
      role: "destination",
      amountCents: data.amount_cents,
    });

    return findTransaction(run, userId, transactionId);
  });

  ok(res, { transaction: created }, 201);
};

// PATCH /api/v1/transactions/transfers/:transactionId
export const updateTransfer = async (req, res) => {
  const { transactionId } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user.sub;

  const updated = await transaction(async (run) => {
    const existing = await findTransaction(run, userId, transactionId);

    if (existing?.transaction_type !== "transfer") {
      throw createError("Transfer not found.", 404);
    }

    const entryOf = (role) =>
      existing.entries.find((entry) => entry.entry_role === role);
    const source = entryOf("source");
    const destination = entryOf("destination");

    if (!source || !destination) {
      throw createError("Transfer is missing an account entry.", 409);
    }

    const pick = pickUpdate(updates);
    const fromAccountId = pick("from_account_id", source.account_id);
    const toAccountId = pick("to_account_id", destination.account_id);
    const amountCents = pick("amount_cents", existing.amount_cents);

    if (fromAccountId === toAccountId) {
      throw createError("Choose two different accounts.", 400);
    }

    // Only re-validate accounts that changed, so a transfer from an account
    // archived later can still be edited.
    if (updates.from_account_id !== undefined) {
      await assertAccountUsable(run, userId, fromAccountId);
    }
    if (updates.to_account_id !== undefined) {
      await assertAccountUsable(run, userId, toAccountId);
    }

    await run(
      `
        UPDATE f_wallet.transfer_groups
        SET
          source_account_id = $3,
          destination_account_id = $4,
          updated_at = DEFAULT
        WHERE transfer_group_id = $1 AND user_id = $2
      `,
      [existing.transfer_group_id, userId, fromAccountId, toAccountId],
    );

    await updateTransactionRow(run, userId, transactionId, {
      amount_cents: amountCents,
      transaction_date: pick("transaction_date", existing.transaction_date),
      description: pick("description", existing.description),
      notes: pick("notes", existing.notes),
    });

    await updateEntry(run, userId, source.entry_id, {
      accountId: fromAccountId,
      role: "source",
      amountCents: -amountCents,
    });
    await updateEntry(run, userId, destination.entry_id, {
      accountId: toAccountId,
      role: "destination",
      amountCents,
    });

    return findTransaction(run, userId, transactionId);
  });

  ok(res, { transaction: updated });
};
