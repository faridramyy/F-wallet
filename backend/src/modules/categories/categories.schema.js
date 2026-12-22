import { z } from "zod";

import { categoryBody } from "../../../../shared/validation.js";

export const createCategorySchema = z.object({
  body: categoryBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateCategorySchema = z.object({
  body: categoryBody.update,
  query: z.object({}),
  params: z.object({ categoryId: z.string().uuid() }),
});

export const categoryIdSchema = z.object({
  body: z.object({}),

  query: z.object({}),

  params: z.object({
    categoryId: z.string().uuid(),
  }),
});

export const reorderCategoriesSchema = z.object({
  body: z
    .object({
      category_ids: z.array(z.string().uuid()).min(1),
    })
    .strict(),

  query: z.object({}),

  params: z.object({}),
});
