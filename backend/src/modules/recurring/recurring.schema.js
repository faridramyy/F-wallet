import { z } from "zod";

import { recurringBody } from "../../../../shared/validation.js";

const params = z.object({ ruleId: z.string().uuid() });

export const createRuleSchema = z.object({ body: recurringBody });
export const updateRuleSchema = z.object({ body: recurringBody, params });
export const ruleStatusSchema = z.object({
  body: z.object({ status: z.enum(["active", "paused"]) }).strict(),
  params,
});
export const ruleIdSchema = z.object({ params });
export const occurrenceIdSchema = z.object({
  params: z.object({ transactionId: z.string().uuid() }),
});
