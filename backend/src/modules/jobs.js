import { query } from "../database/db.js";
import { runRecurring } from "./recurring/recurring.service.js";
import { createMissingReports } from "./reports/reports.service.js";
import { getPreferences } from "./users/users.service.js";

// The work that depends on the date, for one user: post due recurring
// transactions and add finished monthly reports. Runs when the app opens and
// hourly. Returns how many transactions were posted.
export const runUserJobs = async (userId) => {
  const preferences = await getPreferences(userId);
  const posted = await runRecurring(userId, preferences);
  await createMissingReports(userId, preferences);
  return posted;
};

// Every user in turn; one failure doesn't stop the others.
export const runAllJobs = async () => {
  const { rows } = await query("SELECT user_id FROM f_wallet.users");

  for (const { user_id: userId } of rows) {
    try {
      await runUserJobs(userId);
    } catch (error) {
      console.error("[jobs] A user's hourly jobs failed:", error.message);
    }
  }
};
