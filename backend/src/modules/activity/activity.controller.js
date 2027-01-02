import { query } from "../../database/db.js";
import { ok } from "../../utils/respond.js";
import { fetchActivity } from "./activity.service.js";

// GET /api/v1/activity
export const getActivity = async (req, res) => {
  ok(res, { activity: await fetchActivity(req.user.sub) });
};

// DELETE /api/v1/activity
export const clearActivity = async (req, res) => {
  await query(`DELETE FROM f_wallet.audit_logs WHERE user_id = $1`, [
    req.user.sub,
  ]);

  ok(res);
};
