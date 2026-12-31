import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";
import { getReport, getReports } from "./reports.controller.js";
import { reportMonthSchema } from "./reports.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", getReports);
router.get("/:year/:month", validate(reportMonthSchema), getReport);

export default router;
