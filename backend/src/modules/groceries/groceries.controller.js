import { ok } from "../../utils/respond.js";
import { fetchGroceries } from "./groceries.service.js";

// GET /api/v1/groceries
export const getGroceries = async (req, res) =>
  ok(res, await fetchGroceries(req.user.sub));
