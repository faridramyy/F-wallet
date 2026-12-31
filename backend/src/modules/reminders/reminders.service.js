import { randomUUID } from "node:crypto";

import { query } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { getPreferences } from "../users/users.service.js";

// Reminders are the app's notifications: recurring payments coming up, Apple
// Pay problems and finished monthly reports. They are shown in the app only.

const MAX_TITLE = 150;

// Skipped quietly when this occurrence already has a reminder.
export const createReminder = (
  run,
  userId,
  { title, description = null, dueDate, ruleId = null, occurrenceDate = null },
) =>
  run(
    `
      INSERT INTO f_wallet.reminders (
        reminder_id, user_id, recurring_rule_id, recurrence_occurrence_date,
        title, description, due_date
      )
      VALUES ($1, $2, $3, $4::date, $5, $6, $7::date)
      ON CONFLICT (user_id, recurring_rule_id, recurrence_occurrence_date)
      DO NOTHING
    `,
    [
      randomUUID(),
      userId,
      ruleId,
      occurrenceDate,
      title.slice(0, MAX_TITLE),
      description,
      dueDate,
    ],
  );

// Tells the user something happened today, unless they turned that kind of
// notification (a notify_... setting) off.
export const notify = async (userId, setting, title, description) => {
  const preferences = await getPreferences(userId);
  if (!preferences[setting]) return;

  await createReminder(query, userId, {
    title,
    description,
    dueDate: todayIn(preferences.timezone),
  });
};

// What the bell shows: reminders that are due, newest first.
export const fetchReminders = async (userId, timezone) => {
  const result = await query(
    `
      SELECT
        reminder_id,
        title,
        description,
        due_date::text AS due_date,
        created_at
      FROM f_wallet.reminders
      WHERE user_id = $1
        AND status = 'pending'
        AND due_date <= $2::date
      ORDER BY due_date DESC, created_at DESC
      LIMIT 50
    `,
    [userId, todayIn(timezone)],
  );

  return result.rows;
};
