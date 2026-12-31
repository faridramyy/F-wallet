import { pad, userNow } from "./date-settings";

// "YYYY-MM-DD" day keys and "YYYY-MM" month keys, in local time, never UTC:
// new Date("2026-11-22") would be UTC midnight, and show as Nov 21 for anyone
// west of UTC.

export const toDateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Today as "YYYY-MM-DD", in the timezone from Settings.
export const todayKey = () => toDateKey(userNow());

// "YYYY-MM" for a year and 1-based month.
export const monthKey = (year, month) => `${year}-${pad(month)}`;

export const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
