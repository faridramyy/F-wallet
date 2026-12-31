import { z } from "zod";

import { categoryBody } from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

const params = idParam("categoryId");

export const createCategorySchema = z.object({ body: categoryBody.create });
export const updateCategorySchema = z.object({
  body: categoryBody.update,
  params,
});
export const categoryIdSchema = z.object({ params });
export const reorderCategoriesSchema = z.object({
  body: z.object({ category_ids: z.array(z.string().uuid()).min(1) }).strict(),
});
