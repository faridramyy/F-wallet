import { z } from "zod";

import { allocationsBody, budgetBody } from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

const params = idParam("budgetId");

export const createBudgetSchema = z.object({ body: budgetBody.create });
export const updateBudgetSchema = z.object({ body: budgetBody.update, params });
export const budgetIdSchema = z.object({ params });
export const replaceAllocationsSchema = z.object({
  body: allocationsBody,
  params,
});
