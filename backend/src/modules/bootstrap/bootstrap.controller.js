import { ok } from "../../utils/respond.js";
import {
  fetchAccounts,
  fetchArchivedAccounts,
} from "../accounts/accounts.service.js";
import { fetchBudgets } from "../budgets/budgets.service.js";
import {
  fetchArchivedCategories,
  fetchCategories,
} from "../categories/categories.service.js";
import { fetchGroceries } from "../groceries/groceries.service.js";
import { runUserJobs } from "../jobs.js";
import { fetchRecurring } from "../recurring/recurring.service.js";
import { fetchReminders } from "../reminders/reminders.service.js";
import { fetchSettings } from "../settings/settings.service.js";
import { ensureUserSettings, upsertUser } from "../users/users.service.js";

// GET /api/v1/bootstrap
//
// Returns everything the app needs at startup, in one response,
// so the client does not have to make one request per page.
export const getBootstrap = async (req, res) => {
  const userId = req.user.sub;

  // These two writes must run first and in this order: user_settings has a
  // foreign key to users. They also make sure a brand-new user gets a
  // user row and default settings on their very first request.
  const user = await upsertUser(req.user);

  await ensureUserSettings(userId);

  // Before the reads, so they include what this adds. The app must still
  // open when it fails; the hourly run tries again.
  const posted = await runUserJobs(userId).catch((error) => {
    console.error("[jobs] Failed while opening the app:", error.message);
    return 0;
  });

  // The reads do not depend on each other, so they run in parallel.
  const [
    settings,
    accounts,
    archivedAccounts,
    categories,
    archivedCategories,
    budgets,
    groceries,
    recurring,
  ] = await Promise.all([
    fetchSettings(userId),
    fetchAccounts(userId),
    fetchArchivedAccounts(userId),
    fetchCategories(userId),
    fetchArchivedCategories(userId),
    fetchBudgets(userId),
    fetchGroceries(userId),
    fetchRecurring(userId),
  ]);

  ok(res, {
    user,
    settings,
    accounts,
    archived_accounts: archivedAccounts,
    categories,
    archived_categories: archivedCategories,
    budgets,
    groceries,
    recurring,
    reminders: await fetchReminders(userId, settings.timezone),
    // Tells the client that transactions it loaded meanwhile are old.
    posted,
  });
};
