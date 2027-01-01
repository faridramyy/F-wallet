// Pure calculations over the loaded transactions, for overview cards and
// dashboard charts. All money is in integer cents.

import { budgetPeriod } from "./budget-period";
import { monthKey } from "./date-keys";
import { pad, userNow } from "./date-settings";
import { formatMonthShort } from "./formatters";

// The dashboard can look back this many months (including this one), and
// its cash-flow chart shows this many months ending at the chosen month.
// The app loads enough history to cover both.
export const SELECTABLE_MONTHS = 12;
// How far ahead the dashboard can look (future-dated transactions).
export const FUTURE_MONTHS = 12;
export const CASH_FLOW_MONTHS = 12;
export const HISTORY_MONTHS = SELECTABLE_MONTHS + CASH_FLOW_MONTHS - 1;

export const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

// The calendar month `offset` months from (year, month); offset may be negative.
export function shiftMonth(year, month, offset) {
  const date = new Date(year, month - 1 + offset, 1);
  const y = date.getFullYear();
  const m = date.getMonth() + 1;

  return { year: y, month: m, key: monthKey(y, m) };
}

// The current month, the previous one, and today's day of the month.
export function getMonthContext(now = userNow()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  return {
    current: { year, month, key: monthKey(year, month) },
    previous: shiftMonth(year, month, -1),
    today: now.getDate(),
  };
}

// Context for a chosen month: that month, the one before, how many of its
// days count ("today" for the current month, all of them for a past or
// future one), and whether it is the current month.
export function getSelectedMonthContext(year, month, now = userNow()) {
  const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;
  const days = daysInMonth(year, month);

  return {
    current: { year, month, key: monthKey(year, month) },
    previous: shiftMonth(year, month, -1),
    today: isCurrent ? now.getDate() : days,
    days,
    isCurrent,
  };
}

// The last `count` months, oldest first, with a short label ("Jun").
export function lastMonths(count, now = userNow()) {
  const { current } = getMonthContext(now);

  return Array.from({ length: count }, (_, index) => {
    const month = shiftMonth(current.year, current.month, index - count + 1);
    return {
      ...month,
      label: formatMonthShort(month.year, month.month),
    };
  });
}

const cents = (transaction) => Number(transaction.amount_cents ?? 0);
const dayOf = (transaction) =>
  Number(transaction.transaction_date.slice(8, 10));

const inMonth = (transaction, key, throughDay = 31) =>
  transaction.transaction_date?.startsWith(key) &&
  dayOf(transaction) <= throughDay;

// What a transaction adds to spending: an expense adds its amount and a
// refund takes it back. Income and transfers are not spending.
const spendingCents = (transaction) => {
  if (transaction.transaction_type === "expense") return cents(transaction);
  if (transaction.transaction_type === "refund") return -cents(transaction);
  return 0;
};

// Income, spending and net for a list of transactions. Spending is expenses
// minus refunds. Transfers move money between your own accounts, so they are
// left out.
export function summarize(transactions) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const transaction of transactions) {
    if (transaction.transaction_type === "income") {
      income += cents(transaction);
      incomeCount += 1;
    } else if (transaction.transaction_type === "expense") {
      expenseCount += 1;
    }
    expense += spendingCents(transaction);
  }

  return {
    income,
    expense,
    net: income - expense,
    count: incomeCount + expenseCount,
    incomeCount,
    expenseCount,
    // Share of income kept; null when there was no income to measure against.
    savingsRate: income > 0 ? (income - expense) / income : null,
  };
}

// summarize() for one month, optionally only through a given day.
export const summarizeMonth = (transactions, key, throughDay) =>
  summarize(transactions.filter((t) => inMonth(t, key, throughDay)));

// Fractional change from `previous` to `current`; null when there is no base.
export const percentChange = (current, previous) =>
  previous > 0 ? (current - previous) / previous : null;

// Income and expenses per month, for the given months (oldest first).
export function monthlyCashFlow(transactions, months) {
  return months.map((month) => ({
    ...month,
    ...summarizeMonth(transactions, month.key),
  }));
}

// Spending (expenses minus refunds) per category in a month, largest first.
// Everything past `limit` categories is folded into "Other".
export function spendingByCategory(transactions, key, limit = 5) {
  const totals = new Map();

  for (const t of transactions) {
    if (!spendingCents(t) || !inMonth(t, key)) continue;

    const id = t.category_id ?? "uncategorized";
    const entry = totals.get(id) ?? {
      id,
      name: t.category_name ?? "Uncategorized",
      cents: 0,
    };

    entry.cents += spendingCents(t);
    totals.set(id, entry);
  }

  // A category fully refunded this month has nothing left to show.
  const ranked = [...totals.values()]
    .filter((entry) => entry.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  if (ranked.length <= limit + 1) return ranked;

  const rest = ranked.slice(limit);
  return [
    ...ranked.slice(0, limit),
    {
      id: "other",
      name: `Other (${rest.length})`,
      cents: rest.reduce((sum, item) => sum + item.cents, 0),
    },
  ];
}

// Running total of expenses for each day of a month: index 0 is day 1.
export function cumulativeDailySpending(transactions, year, month) {
  const key = monthKey(year, month);
  const daily = new Array(daysInMonth(year, month)).fill(0);

  for (const t of transactions) {
    if (inMonth(t, key)) daily[dayOf(t) - 1] += spendingCents(t);
  }

  let total = 0;
  return daily.map((value) => (total += value));
}

// The single biggest expense in a month, or null.
export function largestExpense(transactions, key) {
  let largest = null;

  for (const t of transactions) {
    if (
      t.transaction_type === "expense" &&
      inMonth(t, key) &&
      (!largest || cents(t) > cents(largest))
    ) {
      largest = t;
    }
  }

  return largest;
}

// The merchant with the most expense spending in a month, or null.
export function topMerchant(transactions, key) {
  const totals = new Map();

  for (const t of transactions) {
    if (t.transaction_type === "expense" && t.merchant && inMonth(t, key)) {
      totals.set(t.merchant, (totals.get(t.merchant) ?? 0) + cents(t));
    }
  }

  let top = null;
  for (const [name, total] of totals) {
    if (!top || total > top.cents) top = { name, cents: total };
  }

  return top;
}

// A "nice" axis maximum (1, 2, 2.5 or 5 × a power of ten) at or above
// `value`, and evenly spaced ticks from 0 up to it.
export function niceScale(value, tickCount = 4) {
  if (value <= 0) return { max: 1, ticks: [0, 1] };

  const rawStep = value / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step =
    [1, 2, 2.5, 5, 10].map((n) => n * magnitude).find((n) => n >= rawStep) ??
    10 * magnitude;
  const max = step * Math.ceil(value / step);

  return {
    max,
    ticks: Array.from(
      { length: Math.round(max / step) + 1 },
      (_, i) => i * step,
    ),
  };
}

// What a budget's category limits add up to.
export const allocatedCents = (allocations) =>
  allocations.reduce((sum, a) => sum + Number(a.allocated_cents ?? 0), 0);

// The budget for a month: the one covering today for the current month, the
// first one touching the month otherwise. `from` and `to` are the dates its
// limits apply to (for a budget that resets monthly, the period starting in
// a past or future month), or the whole month without a budget.
//   allocations: its active expense-category allocations
//   totalCents: what was budgeted across those categories (0 without a budget)
export function getMonthBudget(budgets, year, month) {
  const { current, today, days, isCurrent } = getSelectedMonthContext(
    year,
    month,
  );
  const first = `${current.key}-01`;
  const last = `${current.key}-${pad(days)}`;
  const todayDate = `${current.key}-${pad(today)}`;
  const [from, to] = isCurrent ? [todayDate, todayDate] : [first, last];

  const budget =
    budgets
      .filter((b) => b.start_date <= to && b.end_date >= from)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))[0] ?? null;

  const period = budget
    ? budgetPeriod(budget, to < budget.end_date ? to : budget.end_date)
    : { from: first, to: last };

  const allocations = (budget?.allocations ?? []).filter(
    (a) => a.category_type === "expense" && !a.category_is_archived,
  );

  return {
    budget,
    ...period,
    allocations,
    totalCents: allocatedCents(allocations),
  };
}

// The budget for a month (see getMonthBudget) with `spent`: the spending per
// category id in the dates it covers.
export function getMonthBudgetUse(budgets, transactions, year, month) {
  const budget = getMonthBudget(budgets, year, month);

  return {
    ...budget,
    spent: expenseCentsByCategory(
      inDateRange(transactions, budget.from, budget.to),
    ),
  };
}

// A month's spending against its budget (see getMonthBudget), most used first.
// A category without a limit counts toward the closest parent that has one.
//   rows: [{ id, name, spentCents, limitCents }]
//   spentCents: all spending in the budget's dates
//   otherCents: the part of it that belongs to none of the rows
export function compareToBudget(
  budgets,
  transactions,
  categories,
  year,
  month,
) {
  const { allocations, totalCents, spent, ...period } = getMonthBudgetUse(
    budgets,
    transactions,
    year,
    month,
  );
  const rows = new Map(
    allocations
      .filter((a) => Number(a.allocated_cents) > 0)
      .map((a) => [
        a.category_id,
        {
          id: a.category_id,
          name: a.category_name,
          spentCents: 0,
          limitCents: Number(a.allocated_cents),
        },
      ]),
  );
  const parents = new Map(
    categories.map((c) => [c.category_id, c.parent_category_id]),
  );

  for (const [categoryId, cents] of Object.entries(spent)) {
    let id = categoryId;
    while (id && !rows.has(id)) id = parents.get(id);
    if (id) rows.get(id).spentCents += cents;
  }

  const list = [...rows.values()].sort(
    (a, b) => b.spentCents / b.limitCents - a.spentCents / a.limitCents,
  );
  const spentCents = summarize(
    inDateRange(transactions, period.from, period.to),
  ).expense;

  return {
    ...period,
    rows: list,
    spentCents,
    limitCents: totalCents,
    otherCents: spentCents - list.reduce((sum, row) => sum + row.spentCents, 0),
  };
}

// The transactions dated from `from` to `to` ("YYYY-MM-DD", both included).
export const inDateRange = (transactions, from, to) =>
  transactions.filter(
    (t) => t.transaction_date >= from && t.transaction_date <= to,
  );

// Spending (expenses minus refunds) per category id, with no folding,
// unlike spendingByCategory. Uncategorized is left out.
function expenseCentsByCategory(transactions) {
  const spending = {};

  for (const t of transactions) {
    if (spendingCents(t) && t.category_id) {
      spending[t.category_id] =
        (spending[t.category_id] ?? 0) + spendingCents(t);
    }
  }

  return spending;
}

// Budget limits that are nearly used up (80%) or passed, for the budget
// covering today, most used first. The id changes each month and when the limit
// is passed, so a dismissed alert comes back when there is something new to say.
export function budgetAlerts(budgets, transactions) {
  const { current } = getMonthContext();
  const { allocations, spent } = getMonthBudgetUse(
    budgets,
    transactions,
    current.year,
    current.month,
  );

  return allocations
    .map((a) => {
      const spentCents = spent[a.category_id] ?? 0;
      const limitCents = Number(a.allocated_cents ?? 0);
      const level = spentCents > limitCents ? "over" : "near";

      return {
        id: `${a.category_id}:${current.year}-${current.month}:${level}`,
        name: a.category_name,
        spentCents,
        limitCents,
      };
    })
    .filter((a) => a.limitCents > 0 && a.spentCents >= a.limitCents * 0.8)
    .sort((a, b) => b.spentCents / b.limitCents - a.spentCents / a.limitCents);
}
