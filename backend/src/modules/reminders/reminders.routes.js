import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";
import {
  dismissAllReminders,
  dismissReminder,
  getReminders,
} from "./reminders.controller.js";
import { reminderIdSchema } from "./reminders.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", getReminders);
router.delete("/", dismissAllReminders);
router.delete("/:reminderId", validate(reminderIdSchema), dismissReminder);

export default router;
