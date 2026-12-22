import { z } from "zod";

import { dateString } from "../transactions/transactions.schema.js";

const budgetFields = {
  start_date: dateString,

  end_date: dateString,

  name: z.string().trim().max(100).nullable().optional(),
};

const endsAfterStart = [
  (data) =>
    !data.start_date || !data.end_date || data.end_date >= data.start_date,
  {
    path: ["end_date"],
    message: "The end date can't be before the start date",
  },
];

const allocationSchema = z
  .object({
    category_id: z.string().uuid(),

    allocated_cents: z.number().int().safe().nonnegative(),
  })
  .strict();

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
  body: z
    .object(budgetFields)
    .strict()
    .refine(...endsAfterStart),

  query: z.object({}),

  params: z.object({}),
});

export const updateBudgetSchema = z.object({
  body: z
    .object(budgetFields)
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one budget field must be provided",
    })
    .refine((data) => !data.start_date === !data.end_date, {
      message: "Send start_date and end_date together",
    })
    .refine(...endsAfterStart),

  query: z.object({}),

  params: z.object({
    budgetId: z.string().uuid(),
  }),
});

export const budgetIdSchema = z.object({
  body: z.object({}),

  query: z.object({}),

  params: z.object({
    budgetId: z.string().uuid(),
  }),
});

export const replaceAllocationsSchema = z.object({
  body: z
    .object({
      allocations: z.array(allocationSchema),
    })
    .strict()
    .refine(
      (data) =>
        new Set(data.allocations.map((item) => item.category_id)).size ===
        data.allocations.length,
      {
        message: "A category can only appear once in a budget",
      },
    ),

  query: z.object({}),

  params: z.object({
    budgetId: z.string().uuid(),
  }),
});
