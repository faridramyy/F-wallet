import { query } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { ok } from "../../utils/respond.js";
import { getPreferences } from "../users/users.service.js";
import { fetchReminders } from "./reminders.service.js";

// GET /api/v1/reminders
export const getReminders = async (req, res) => {
  const { timezone } = await getPreferences(req.user.sub);

  ok(res, { reminders: await fetchReminders(req.user.sub, timezone) });
};

// DELETE /api/v1/reminders
// Clears what the bell shows; reminders not due yet stay.
export const dismissAllReminders = async (req, res) => {
  const { timezone } = await getPreferences(req.user.sub);

  await query(
    `DELETE FROM f_wallet.reminders WHERE user_id = $1 AND due_date <= $2::date`,
    [req.user.sub, todayIn(timezone)],
  );

  ok(res);
};

// DELETE /api/v1/reminders/:reminderId
export const dismissReminder = async (req, res) => {
  await query(
    `DELETE FROM f_wallet.reminders WHERE reminder_id = $1 AND user_id = $2`,
    [req.validated.params.reminderId, req.user.sub],
  );

  ok(res);
};
