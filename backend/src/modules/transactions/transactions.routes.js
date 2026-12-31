import { Router } from "express";

import requireAuth, { allowApiToken } from "../../middleware/auth.js";
import idempotency from "../../middleware/idempotency.js";
import {
  cleanTokenBody,
  notifyTokenFailure,
} from "../../middleware/token-requests.js";
import validate from "../../middleware/validate.js";

import {
  getTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "./transactions.controller.js";
import { createTransfer, updateTransfer } from "./transfers.controller.js";
import { createRefund, updateRefund } from "./refunds.controller.js";
import { createApplePayTransaction } from "./apple-pay.controller.js";
import {
  deleteForever,
  emptyTrash,
  getDeletedTransactions,
  restoreTransaction,
} from "./trash.controller.js";

import {
  listTransactionsSchema,
  createTransactionSchema,
  applePaySchema,
  updateTransactionSchema,
  transactionIdSchema,
  createTransferSchema,
  updateTransferSchema,
  createRefundSchema,
  updateRefundSchema,
} from "./transactions.schema.js";

const router = Router();

// Adding an income or expense also works with a personal API token (e.g. an
// iPhone Shortcut). Token requests may send an Idempotency-Key header so a
// retry cannot create a duplicate.
router.post(
  "/",
  allowApiToken,
  idempotency,
  cleanTokenBody,
  validate(createTransactionSchema),
  createTransaction,
  notifyTokenFailure,
);

// An Apple Pay payment as the iPhone Shortcut sees it: amount, merchant and
// card as text. The server finds the account, category and date.
router.post(
  "/apple-pay",
  allowApiToken,
  idempotency,
  cleanTokenBody,
  validate(applePaySchema),
  createApplePayTransaction,
  notifyTokenFailure,
);

// Everything else refuses API tokens.
router.use(requireAuth);

router.get("/", validate(listTransactionsSchema), getTransactions);

// Recently deleted. Register these BEFORE /:transactionId.
router.get("/deleted", getDeletedTransactions);
router.delete("/deleted", emptyTrash);
router.post(
  "/:transactionId/restore",
  validate(transactionIdSchema),
  restoreTransaction,
);
router.delete(
  "/:transactionId/permanent",
  validate(transactionIdSchema),
  deleteForever,
);

// Transfers between the user's own accounts.
router.post("/transfers", validate(createTransferSchema), createTransfer);
router.patch(
  "/transfers/:transactionId",
  validate(updateTransferSchema),
  updateTransfer,
);

// Refunds: created on an expense, edited by their own id.
router.post(
  "/:transactionId/refunds",
  validate(createRefundSchema),
  createRefund,
);
router.patch(
  "/refunds/:transactionId",
  validate(updateRefundSchema),
  updateRefund,
);

router.get("/:transactionId", validate(transactionIdSchema), getTransaction);

router.patch(
  "/:transactionId",
  validate(updateTransactionSchema),
  updateTransaction,
);

router.delete(
  "/:transactionId",
  validate(transactionIdSchema),
  deleteTransaction,
);

export default router;
