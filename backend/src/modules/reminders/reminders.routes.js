import { Router } from "express";
import { z } from "zod";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";
import { query } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { getPreferences } from "../users/users.service.js";
import { fetchReminders } from "./reminders.service.js";

const router = Router();

router.use(requireAuth);

// GET /api/v1/reminders
router.get("/", async (req, res) => {
  const { timezone } = await getPreferences(req.user.sub);

  res.json({
    success: true,
    data: { reminders: await fetchReminders(req.user.sub, timezone) },
  });
});

// DELETE /api/v1/reminders
// Clears what the bell shows; reminders not due yet stay.
router.delete("/", async (req, res) => {
  const { timezone } = await getPreferences(req.user.sub);

  await query(
    `
      DELETE FROM f_wallet.reminders
      WHERE user_id = $1 AND due_date <= $2::date
    `,
    [req.user.sub, todayIn(timezone)],
  );

  res.json({ success: true, data: {} });
});

// DELETE /api/v1/reminders/:reminderId
router.delete(
  "/:reminderId",
  validate(z.object({ params: z.object({ reminderId: z.string().uuid() }) })),
  async (req, res) => {
    await query(
      `
        DELETE FROM f_wallet.reminders
        WHERE reminder_id = $1 AND user_id = $2
      `,
      [req.validated.params.reminderId, req.user.sub],
    );

    res.json({ success: true, data: {} });
  },
);

export default router;
