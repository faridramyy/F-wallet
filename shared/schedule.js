// When recurring transactions happen. The server creates them with these
// rules and the calendar shows the coming ones with the same rules.
// Dates are "YYYY-MM-DD" strings.

export const addDays = (date, days) => {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

const DAYS = { daily: 1, weekly: 7, biweekly: 14 };
const MONTHS = {
  monthly: 1,
  every_two_months: 2,
  quarterly: 3,
  every_six_months: 6,
  yearly: 12,
};

// Always counted from the start date, so a rule starting on Jan 31 falls on
// Feb 28 and then on Mar 31 again.
const addMonths = (date, count) => {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + count, 0)).getUTCDate();

  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
};

// The first occurrence on or after `from`.
export const firstOccurrence = (startDate, frequency, from) => {
  if (from <= startDate) return startDate;

  const step = DAYS[frequency];

  if (step) {
    const daysBetween = (Date.parse(from) - Date.parse(startDate)) / 86_400_000;
    return addDays(startDate, Math.ceil(daysBetween / step) * step);
  }

  for (let count = MONTHS[frequency]; ; count += MONTHS[frequency]) {
    const date = addMonths(startDate, count);
    if (date >= from) return date;
  }
};

export const nextOccurrence = (startDate, frequency, date) =>
  firstOccurrence(startDate, frequency, addDays(date, 1));

// True when the rule creates nothing more.
export const isFinished = (rule) =>
  (rule.end_condition === "end_date" &&
    rule.next_occurrence_date > rule.end_date) ||
  (rule.end_condition === "occurrence_count" &&
    rule.generated_occurrences >= rule.occurrence_limit);
