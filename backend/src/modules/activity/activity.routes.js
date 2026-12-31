import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import { clearActivity, getActivity } from "./activity.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/", getActivity);
router.delete("/", clearActivity);

export default router;
