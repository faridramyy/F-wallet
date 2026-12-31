import { query } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { createReminder } from "../reminders/reminders.service.js";

// A row in monthly_reports says that a finished month has a report. Its
// figures are worked out when it is opened, so later edits are included and
// no file is stored (s3_key and file_size_bytes stay empty).

// Adds a report for every finished month with transactions, and tells the
// user about last month's.
export const createMissingReports = async (userId, preferences) => {
  const today = todayIn(preferences.timezone);

  const created = await query(
    `
      INSERT INTO f_wallet.monthly_reports (
        monthly_report_id, user_id, report_year, report_month, status,
        generated_at
      )
      SELECT gen_random_uuid(), $1, m.year, m.month, 'completed', now()
      FROM (
        SELECT DISTINCT
          EXTRACT(YEAR FROM transaction_date)::int AS year,
          EXTRACT(MONTH FROM transaction_date)::int AS month
        FROM f_wallet.transactions
        WHERE user_id = $1
          AND status = 'posted'
          AND transaction_date >= '2000-01-01'
          AND transaction_date < $2::date
      ) AS m
      ON CONFLICT (user_id, report_year, report_month) DO NOTHING
      RETURNING report_year, report_month
    `,
    [userId, `${today.slice(0, 7)}-01`],
  );

  const [year, month] = today.split("-").map(Number);
  const last = month === 1 ? [year - 1, 12] : [year, month - 1];
  const isNew = created.rows.some(
    (row) => row.report_year === last[0] && row.report_month === last[1],
  );

  if (isNew && preferences.notify_monthly_reports) {
    const name = new Date(Date.UTC(last[0], last[1] - 1)).toLocaleDateString(
      "en-CA",
      { month: "long", year: "numeric", timeZone: "UTC" },
    );

    await createReminder(query, userId, {
      title: `Your ${name} report is ready`,
      description: "Open it from Transactions, under Reports.",
      dueDate: today,
    });
  }
};
