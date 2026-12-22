import { z } from "zod";

import {
  dateString,
  refundBody,
  transactionBody,
  transferBody,
} from "../../../../shared/validation.js";

const TRANSACTION_TYPES = [
  "income",
  "expense",
  "transfer",
  "refund",
  "adjustment",
];

export const listTransactionsSchema = z.object({
  body: z.object({}),

  query: z
    .object({
      limit: z.coerce.number().int().min(1).max(200).default(50),
      offset: z.coerce.number().int().min(0).default(0),
      account_id: z.string().uuid().optional(),
      category_id: z.string().uuid().optional(),
      transaction_type: z.enum(TRANSACTION_TYPES).optional(),
      from: dateString.optional(),
      to: dateString.optional(),
    })
    .strict()
    .refine((data) => !data.from || !data.to || data.from <= data.to, {
      message: "'from' must be on or before 'to'",
    }),

  params: z.object({}),
});

export const createTransactionSchema = z.object({
  body: transactionBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateTransactionSchema = z.object({
  body: transactionBody.update,
  query: z.object({}),
  params: z.object({ transactionId: z.string().uuid() }),
});

export const transactionIdSchema = z.object({
  body: z.object({}),

  query: z.object({}),

  params: z.object({
    transactionId: z.string().uuid(),
  }),
});

// Transfers: money moving between two of the user's own accounts.
export const createTransferSchema = z.object({
  body: transferBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateTransferSchema = z.object({
  body: transferBody.update,
  query: z.object({}),
  params: z.object({ transactionId: z.string().uuid() }),
});

// Refunds: money returned for an expense. The expense is the URL's
// :transactionId when creating; the refund's own id when editing.
export const createRefundSchema = z.object({
  body: refundBody.create,
  query: z.object({}),
  params: z.object({ transactionId: z.string().uuid() }),
});

export const updateRefundSchema = z.object({
  body: refundBody.update,
  query: z.object({}),
  params: z.object({ transactionId: z.string().uuid() }),
});
