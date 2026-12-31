import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { setClause } from "../../utils/sql.js";
import { ensureUserSettings, upsertUser } from "../users/users.service.js";
import { fetchSettings, settingsColumns } from "./settings.service.js";

// GET /api/v1/settings
export const getSettings = async (req, res) => {
  await upsertUser(req.user);
  await ensureUserSettings(req.user.sub);

  ok(res, { settings: await fetchSettings(req.user.sub) });
};

// PATCH /api/v1/settings
export const updateSettings = async (req, res) => {
  const { set, values } = setClause(req.validated.body, 2);

  const { rows } = await query(
    `
      UPDATE f_wallet.user_settings
      SET ${set}
      WHERE user_id = $1
      RETURNING ${settingsColumns}
    `,
    [req.user.sub, ...values],
  );

  if (!rows[0]) {
    throw createError(
      "Settings not found. Fetch settings before updating.",
      404,
    );
  }

  ok(res, { settings: rows[0] });
};
