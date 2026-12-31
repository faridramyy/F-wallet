import { query } from "../../database/db.js";

export const settingsColumns = `
  currency,
  timezone,
  date_format,
  theme,
  notify_recurring_reminders,
  notify_budget_thresholds,
  notify_apple_pay_failures,
  notify_unknown_cards,
  notify_unmatched_accounts,
  notify_monthly_reports,
  recurring_generation_window_days,
  created_at,
  updated_at
`;

export const fetchSettings = async (userId) => {
  const { rows } = await query(
    `SELECT ${settingsColumns} FROM f_wallet.user_settings WHERE user_id = $1`,
    [userId],
  );
  return rows[0];
};
