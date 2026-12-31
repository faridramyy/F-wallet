import { query } from "../database/db.js";
import { createReminder } from "../modules/reminders/reminders.service.js";
import { getPreferences } from "../modules/users/users.service.js";
import { todayIn } from "../utils/dates.js";

// For the routes a personal API token can use. Browser requests pass through.

// Shortcuts sends empty text for a variable without a value, and numbers as
// text, so both are tidied before validation.
export const cleanTokenBody = (req, res, next) => {
  if (req.user.apiTokenId && req.body && typeof req.body === "object") {
    req.body = Object.fromEntries(
      Object.entries(req.body).filter(
        ([, value]) =>
          value !== null && !(typeof value === "string" && !value.trim()),
      ),
    );

    if (/^\s*\d+\s*$/.test(req.body.amount_cents)) {
      req.body.amount_cents = Number(req.body.amount_cents);
    }
  }
  next();
};

export const notify = async (userId, setting, title, description) => {
  const preferences = await getPreferences(userId);
  if (!preferences[setting]) return;

  await createReminder(query, userId, {
    title,
    description,
    dueDate: todayIn(preferences.timezone),
  });
};

// Nobody sees a Shortcut's error on the phone, so it is shown in the app too.
// An error can name its own setting with `notifySetting`.
export const notifyTokenFailure = async (error, req, res, next) => {
  const isDuplicate = error.code?.startsWith?.("idempotency_");

  if (req.user?.apiTokenId && !isDuplicate) {
    const isKnown = error.statusCode && error.statusCode < 500;
    const details = error.details?.map((item) => item.message).join(" ");
    const reason = isKnown
      ? [error.message, details].filter(Boolean).join(": ")
      : "Something went wrong on the server.";
    const what = [req.body?.amount, req.body?.merchant]
      .filter(Boolean)
      .join(" at ");

    await notify(
      req.user.sub,
      error.notifySetting ?? "notify_apple_pay_failures",
      "Apple Pay transaction not recorded",
      [what.slice(0, 200), reason].filter(Boolean).join(". "),
    ).catch((failure) =>
      console.error("[token] Could not save reminder:", failure.message),
    );
  }

  next(error);
};
