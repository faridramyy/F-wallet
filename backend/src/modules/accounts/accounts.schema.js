import { z } from "zod";

import { accountBody } from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

const params = idParam("accountId");

export const createAccountSchema = z.object({ body: accountBody.create });
export const updateAccountSchema = z.object({
  body: accountBody.update,
  params,
});
export const accountIdSchema = z.object({ params });
export const reorderAccountsSchema = z.object({
  body: z.object({ account_ids: z.array(z.string().uuid()).min(1) }).strict(),
});
