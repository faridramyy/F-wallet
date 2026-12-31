import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";

import {
  createRule,
  deleteRule,
  getRecurring,
  setRuleStatus,
  skipOccurrence,
  updateRule,
} from "./recurring.controller.js";
import {
  createRuleSchema,
  occurrenceIdSchema,
  ruleIdSchema,
  ruleStatusSchema,
  updateRuleSchema,
} from "./recurring.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", getRecurring);
router.post("/", validate(createRuleSchema), createRule);
router.delete(
  "/upcoming/:transactionId",
  validate(occurrenceIdSchema),
  skipOccurrence,
);
router.put("/:ruleId", validate(updateRuleSchema), updateRule);
router.patch("/:ruleId/status", validate(ruleStatusSchema), setRuleStatus);
router.delete("/:ruleId", validate(ruleIdSchema), deleteRule);

export default router;
