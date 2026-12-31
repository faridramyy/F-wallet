import { z } from "zod";

import { recurringBody } from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

const params = idParam("ruleId");

export const createRuleSchema = z.object({ body: recurringBody });
export const updateRuleSchema = z.object({ body: recurringBody, params });
export const ruleStatusSchema = z.object({
  body: z.object({ status: z.enum(["active", "paused"]) }).strict(),
  params,
});
export const ruleIdSchema = z.object({ params });
export const occurrenceIdSchema = z.object({
  params: idParam("transactionId"),
});
