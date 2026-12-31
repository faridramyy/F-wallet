import { Router } from "express";
import { z } from "zod";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";
import { query } from "../../database/db.js";
import { getPreferences } from "../users/users.service.js";
import { createMissingReports } from "./reports.service.js";

const router = Router();

router.use(requireAuth);

const numbers = (rows) =>
  rows.map((row) => ({ ...row, cents: Number(row.cents) }));

// GET /api/v1/reports
router.get("/", async (req, res) => {
  const userId = req.user.sub;
  await createMissingReports(userId, await getPreferences(userId));

  const result = await query(
    `
      SELECT report_year, report_month, generated_at
      FROM f_wallet.monthly_reports
      WHERE user_id = $1 AND status = 'completed'
      ORDER BY report_year DESC, report_month DESC
    `,
    [userId],
  );

  res.json({ success: true, data: { reports: result.rows } });
});

// GET /api/v1/reports/:year/:month
// Spending is expenses minus refunds; transfers are left out.
router.get(
  "/:year/:month",
  validate(
    z.object({
      params: z.object({
        year: z.coerce.number().int().min(2000).max(9999),
        month: z.coerce.number().int().min(1).max(12),
      }),
    }),
  ),
  async (req, res) => {
    const { year, month } = req.validated.params;
    const params = [
      req.user.sub,
      `${year}-${String(month).padStart(2, "0")}-01`,
    ];
    const inMonth = `
      t.user_id = $1
      AND t.status = 'posted'
      AND t.transaction_date >= $2::date
      AND t.transaction_date < ($2::date + interval '1 month')
    `;
    const spending = `
      SUM(CASE t.transaction_type
        WHEN 'refund' THEN -t.amount_cents ELSE t.amount_cents END)
    `;

    const [totals, categories, merchants] = await Promise.all([
      query(
        `
          SELECT t.transaction_type AS type, COUNT(*)::int AS count,
            SUM(t.amount_cents) AS cents
          FROM f_wallet.transactions AS t
          WHERE ${inMonth}
          GROUP BY t.transaction_type
        `,
        params,
      ),
      query(
        `
          SELECT COALESCE(c.category_name, 'Uncategorized') AS name,
            ${spending} AS cents
          FROM f_wallet.transactions AS t
          LEFT JOIN f_wallet.categories AS c
            ON c.user_id = t.user_id AND c.category_id = t.category_id
          WHERE ${inMonth} AND t.transaction_type IN ('expense', 'refund')
          GROUP BY t.category_id, c.category_name
          HAVING ${spending} > 0
          ORDER BY cents DESC
        `,
        params,
      ),
      query(
        `
          SELECT t.merchant AS name, ${spending} AS cents
          FROM f_wallet.transactions AS t
          WHERE ${inMonth}
            AND t.transaction_type IN ('expense', 'refund')
            AND t.merchant IS NOT NULL
          GROUP BY t.merchant
          HAVING ${spending} > 0
          ORDER BY cents DESC
          LIMIT 5
        `,
        params,
      ),
    ]);

    const of = (type) =>
      Number(totals.rows.find((row) => row.type === type)?.cents ?? 0);
    const income = of("income");
    const spent = of("expense") - of("refund");

    res.json({
      success: true,
      data: {
        report: {
          year,
          month,
          income_cents: income,
          spending_cents: spent,
          net_cents: income - spent,
          transaction_count: totals.rows.reduce((n, row) => n + row.count, 0),
          categories: numbers(categories.rows),
          merchants: numbers(merchants.rows),
        },
      },
    });
  },
);

export default router;
