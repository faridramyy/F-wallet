import { query } from "../../database/db.js";
import { ok } from "../../utils/respond.js";

// GET /api/v1/activity
export const getActivity = async (req, res) => {
  const { rows } = await query(
    `
      SELECT audit_log_id, entity_type, action, new_values, created_at
      FROM f_wallet.audit_logs
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 100
    `,
    [req.user.sub],
  );

  ok(res, { activity: rows });
};

// DELETE /api/v1/activity
export const clearActivity = async (req, res) => {
  await query(`DELETE FROM f_wallet.audit_logs WHERE user_id = $1`, [
    req.user.sub,
  ]);

  ok(res);
};
