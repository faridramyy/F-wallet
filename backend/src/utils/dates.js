// Calendar dates are "YYYY-MM-DD" strings everywhere, so they compare and
// sort as text and never shift with the server's timezone.

// Today's date in the user's timezone (user_settings.timezone).
export const todayIn = (timezone, now = new Date()) => {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    // An unknown timezone must not stop the request.
    return now.toISOString().slice(0, 10);
  }
};

export { addDays } from "../../../shared/schedule.js";
