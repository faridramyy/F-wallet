import { query } from "../../database/db.js";
import { upsertUser, ensureUserSettings } from "../users/users.service.js";
import {
  accountColumns,
  activeAccountsWithTotalsSql,
} from "../accounts/accounts.controller.js";
import { categoryColumns } from "../categories/categories.controller.js";
import { settingsColumns } from "../settings/settings.controller.js";
import { fetchBudgets } from "../budgets/budgets.controller.js";
import { fetchGroceries } from "../groceries/groceries.controller.js";
import { runUserJobs } from "../jobs.js";
import { fetchRecurring } from "../recurring/recurring.service.js";
import { fetchReminders } from "../reminders/reminders.service.js";

// GET /api/v1/bootstrap
//
// Returns everything the app needs at startup, in one response,
// so the client does not have to make one request per page.
export const getBootstrap = async (req, res, next) => {
  try {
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
    // The ORDER BY clauses match the individual list endpoints exactly.
    const [
      settingsResult,
      accountsResult,
      archivedAccountsResult,
      categoriesResult,
      archivedCategoriesResult,
      budgets,
      groceries,
      recurring,
    ] = await Promise.all([
      query(
        `
          SELECT ${settingsColumns}
          FROM f_wallet.user_settings
          WHERE user_id = $1
        `,
        [userId],
      ),
      query(activeAccountsWithTotalsSql, [userId]),
      query(
        `
          SELECT ${accountColumns}
          FROM f_wallet.accounts
          WHERE user_id = $1
            AND is_archived = TRUE
          ORDER BY archived_at DESC, account_name ASC
        `,
        [userId],
      ),
      query(
        `
          SELECT ${categoryColumns}
          FROM f_wallet.categories
          WHERE user_id = $1
            AND is_archived = FALSE
          ORDER BY display_order ASC, category_name ASC
        `,
        [userId],
      ),
      query(
        `
          SELECT ${categoryColumns}
          FROM f_wallet.categories
          WHERE user_id = $1
            AND is_archived = TRUE
          ORDER BY archived_at DESC, category_name ASC
        `,
        [userId],
      ),
      fetchBudgets(userId),
      fetchGroceries(userId),
      fetchRecurring(userId),
    ]);

    const settings = settingsResult.rows[0];

    res.status(200).json({
      success: true,
      data: {
        user,
        settings,
        accounts: accountsResult.rows,
        archived_accounts: archivedAccountsResult.rows,
        categories: categoriesResult.rows,
        archived_categories: archivedCategoriesResult.rows,
        budgets,
        groceries,
        recurring,
        reminders: await fetchReminders(userId, settings.timezone),
        // Tells the client that transactions it loaded meanwhile are old.
        posted,
      },
    });
  } catch (error) {
    next(error);
  }
};
