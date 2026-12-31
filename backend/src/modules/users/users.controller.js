import { ok } from "../../utils/respond.js";
import { upsertUser } from "./users.service.js";

// GET /api/v1/users/me
export const getCurrentUser = async (req, res) =>
  ok(res, { user: await upsertUser(req.user) });
