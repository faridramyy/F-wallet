import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import usersRoutes from "../modules/users/users.routes.js";
import settingsRoutes from "../modules/settings/settings.routes.js";
import accountsRoutes from "../modules/accounts/accounts.routes.js";
import categoriesRoutes from "../modules/categories/categories.routes.js";
import budgetsRoutes from "../modules/budgets/budgets.routes.js";
import transactionsRoutes from "../modules/transactions/transactions.routes.js";
import bootstrapRoutes from "../modules/bootstrap/bootstrap.routes.js";
import apiTokensRoutes from "../modules/api-tokens/api-tokens.routes.js";
import groceriesRoutes from "../modules/groceries/groceries.routes.js";
import recurringRoutes from "../modules/recurring/recurring.routes.js";
import remindersRoutes from "../modules/reminders/reminders.routes.js";
import reportsRoutes from "../modules/reports/reports.routes.js";
import activityRoutes from "../modules/activity/activity.routes.js";
import recordActivity from "../modules/activity/activity.middleware.js";

const router = Router();

router.use(recordActivity);

router.use("/health", healthRoutes);
router.use("/users", usersRoutes);
router.use("/settings", settingsRoutes);
router.use("/accounts", accountsRoutes);
router.use("/categories", categoriesRoutes);
router.use("/budgets", budgetsRoutes);
router.use("/transactions", transactionsRoutes);
router.use("/bootstrap", bootstrapRoutes);
router.use("/api-tokens", apiTokensRoutes);
router.use("/groceries", groceriesRoutes);
router.use("/recurring", recurringRoutes);
router.use("/reminders", remindersRoutes);
router.use("/reports", reportsRoutes);
router.use("/activity", activityRoutes);

export default router;
