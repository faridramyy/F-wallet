import { z } from "zod";

import { accountBody } from "../../../../shared/validation.js";

export const createAccountSchema = z.object({
  body: accountBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateAccountSchema = z.object({
  body: accountBody.update,
  query: z.object({}),
  params: z.object({ accountId: z.string().uuid() }),
});

export const accountIdSchema = z.object({
  body: z.object({}),

  query: z.object({}),

  params: z.object({
    accountId: z.string().uuid(),
  }),
});

export const reorderAccountsSchema = z.object({
  body: z
    .object({
      account_ids: z.array(z.string().uuid()).min(1),
    })
    .strict(),

  query: z.object({}),

  params: z.object({}),
});
