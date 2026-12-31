import { query } from "../../database/db.js";

// Data access shared by every module that writes for the signed-in user.

// Creates the user's row on their first request and keeps the email in sync
// with backend/.env. Returns the row. Other tables reference users, so call this
// before the first write that needs it.
//   user: req.user ({ sub, email })
export const upsertUser = async (user) => {
  const result = await query(
    `
      INSERT INTO f_wallet.users (
        user_id,
        email
      )
      VALUES ($1, $2)
      ON CONFLICT (user_id)
      DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = CASE
          WHEN f_wallet.users.email IS DISTINCT FROM EXCLUDED.email
          THEN EXCLUDED.updated_at
          ELSE f_wallet.users.updated_at
        END
      RETURNING
        user_id,
        email,
        created_at,
        updated_at
    `,
    [user.sub, user.email],
  );

  return result.rows[0];
};

// Creates the user's settings row with the database defaults if missing.
export const ensureUserSettings = (userId) =>
  query(
    `
      INSERT INTO f_wallet.user_settings (
        user_id
      )
      VALUES ($1)
      ON CONFLICT (user_id) DO NOTHING
    `,
    [userId],
  );

// The settings the server acts on: the user's timezone, how far ahead
// recurring transactions are created, and which notifications are on.
export const getPreferences = async (userId) => {
  const result = await query(
    `
      SELECT
        timezone,
        recurring_generation_window_days,
        notify_recurring_reminders,
        notify_apple_pay_failures,
        notify_unknown_cards,
        notify_unmatched_accounts,
        notify_monthly_reports
      FROM f_wallet.user_settings
      WHERE user_id = $1
    `,
    [userId],
  );

  // No row yet: the user has not opened the app. Same as the table defaults.
  return (
    result.rows[0] ?? {
      timezone: "America/Toronto",
      recurring_generation_window_days: 7,
      notify_recurring_reminders: true,
      notify_apple_pay_failures: true,
      notify_unknown_cards: true,
      notify_unmatched_accounts: true,
      notify_monthly_reports: true,
    }
  );
};
