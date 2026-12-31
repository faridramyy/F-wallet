// Dates are "YYYY-MM-DD", calculated in UTC so no timezone shifts a day.
const toKey = (date) => date.toISOString().slice(0, 10);

// The date `count` months later, on the last day when the month is shorter.
function addMonths(key, count) {
  const [year, month, day] = key.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return toKey(
    new Date(Date.UTC(year, month - 1 + count, Math.min(day, lastDay))),
  );
}

// The day before `key` moved by `count` months: where a period that long ends.
export function endOfMonths(key, count) {
  const next = new Date(addMonths(key, count));
  next.setUTCDate(next.getUTCDate() - 1);
  return toKey(next);
}

// The dates a budget's limits apply to on `date` (a day within the budget):
// all of it, or one month counted from its start day if it resets monthly.
// Counting from the start date keeps a budget starting on the 31st on the
// last day of each month.
export function budgetPeriod(budget, date) {
  const { start_date: start, end_date: end } = budget;
  if (!budget.resets_monthly) return { from: start, to: end };

  let count = 0;
  while (addMonths(start, count + 1) <= date) count += 1;

  const to = endOfMonths(start, count + 1);
  return { from: addMonths(start, count), to: to < end ? to : end };
}
