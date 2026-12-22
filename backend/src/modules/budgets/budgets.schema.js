import { z } from "zod";

import { allocationsBody, budgetBody } from "../../../../shared/validation.js";

export const listBudgetsSchema = z.object({
  body: z.object({}),

  query: z
    .object({
      year: z.coerce.number().int().min(2000).max(9999).optional(),
    })
    .strict(),

  params: z.object({}),
});

export const createBudgetSchema = z.object({
  body: budgetBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateBudgetSchema = z.object({
  body: budgetBody.update,
  query: z.object({}),
  params: z.object({ budgetId: z.string().uuid() }),
});

export const budgetIdSchema = z.object({
  body: z.object({}),

  query: z.object({}),

  params: z.object({
    budgetId: z.string().uuid(),
  }),
});

export const replaceAllocationsSchema = z.object({
  body: allocationsBody,
  query: z.object({}),
  params: z.object({ budgetId: z.string().uuid() }),
});
