import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import { query } from "../../database/db.js";

const router = Router();

router.use(requireAuth);

// GET /api/v1/activity
router.get("/", async (req, res) => {
  const result = await query(
    `
      SELECT audit_log_id, entity_type, action, new_values, created_at
      FROM f_wallet.audit_logs
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 100
    `,
    [req.user.sub],
  );

  res.json({ success: true, data: { activity: result.rows } });
});

// DELETE /api/v1/activity
router.delete("/", async (req, res) => {
  await query(`DELETE FROM f_wallet.audit_logs WHERE user_id = $1`, [
    req.user.sub,
  ]);

  res.json({ success: true, data: {} });
});

export default router;
