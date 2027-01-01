import { expect, test } from "vitest";

import {
  budgetAlerts,
  compareToBudget,
  cumulativeDailySpending,
  getMonthBudget,
  lastMonths,
  largestExpense,
  niceScale,
  percentChange,
  shiftMonth,
  spendingByCategory,
  summarize,
  summarizeMonth,
  topMerchant,
} from "@/lib/analytics";
import { budget, transaction } from "../helpers/data";

const expense = (amount_cents, fields) =>
  transaction({ amount_cents, ...fields });
const refund = (amount_cents, fields) =>
  transaction({ amount_cents, transaction_type: "refund", ...fields });
const income = (amount_cents, fields) =>
  transaction({ amount_cents, transaction_type: "income", ...fields });

test("refunds lower spending and transfers don't count", () => {
  const totals = summarize([
    income(10000),
    expense(3000),
    refund(1000),
    transaction({ transaction_type: "transfer", amount_cents: 99999 }),
  ]);

  expect(totals).toMatchObject({
    income: 10000,
    expense: 2000,
    net: 8000,
    savingsRate: 0.8,
  });
  expect(summarize([]).savingsRate).toBeNull();
});

test("a month counts only its own days, up to a chosen day", () => {
  const list = [
    expense(1, { transaction_date: "2026-05-31" }),
    expense(10, { transaction_date: "2026-06-01" }),
    expense(100, { transaction_date: "2026-06-20" }),
  ];

  expect(summarizeMonth(list, "2026-06").expense).toBe(110);
  expect(summarizeMonth(list, "2026-06", 15).expense).toBe(10);
});

test("months shift across years", () => {
  expect(shiftMonth(2026, 1, -1).key).toBe("2025-12");
  expect(shiftMonth(2026, 12, 1).key).toBe("2027-01");
  expect(lastMonths(3).map((m) => m.key)).toEqual([
    "2026-04",
    "2026-05",
    "2026-06",
  ]);
});

test("small categories are folded into Other, refunded ones disappear", () => {
  const list = [1, 2, 3, 4, 5].map((n) =>
    expense(n * 100, { category_id: `c${n}`, category_name: `C${n}` }),
  );
  const refunded = { category_id: "r", category_name: "Refunded" };

  const result = spendingByCategory(
    [...list, expense(50, refunded), refund(50, refunded)],
    "2026-06",
    2,
  );
  expect(result.map((c) => [c.name, c.cents])).toEqual([
    ["C5", 500],
    ["C4", 400],
    ["Other (3)", 600],
  ]);
});

test("daily spending adds up over the month", () => {
  const days = cumulativeDailySpending(
    [
      expense(100, { transaction_date: "2026-06-01" }),
      expense(50, { transaction_date: "2026-06-03" }),
    ],
    2026,
    6,
  );

  expect(days).toHaveLength(30);
  expect(days.slice(0, 4)).toEqual([100, 100, 150, 150]);
});

test("finds the largest expense and the top merchant", () => {
  const list = [
    expense(500, { merchant: "Ikea" }),
    expense(300, { merchant: "Metro" }),
    expense(400, { merchant: "Metro" }),
    income(9999, { merchant: "Work" }),
  ];

  expect(largestExpense(list, "2026-06").merchant).toBe("Ikea");
  expect(topMerchant(list, "2026-06")).toEqual({ name: "Metro", cents: 700 });
  expect(largestExpense(list, "2026-05")).toBeNull();
  expect(topMerchant([], "2026-06")).toBeNull();
});

test("a change needs something to compare with", () => {
  expect(percentChange(150, 100)).toBe(0.5);
  expect(percentChange(150, 0)).toBeNull();
});

test("chart axes end on a round number above the value", () => {
  expect(niceScale(830).max).toBe(1000);
  expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
});

test("finds the budget of a month, without archived or income categories", () => {
  const [limit] = budget().allocations;
  const june = budget({
    allocations: [
      limit,
      { ...limit, category_id: "x", category_is_archived: true },
      { ...limit, category_id: "y", category_type: "income" },
    ],
  });

  expect(getMonthBudget([june], 2026, 6)).toMatchObject({
    from: "2026-06-01",
    to: "2026-06-30",
    totalCents: 10000,
  });
  expect(getMonthBudget([june], 2026, 7)).toMatchObject({
    budget: null,
    totalCents: 0,
  });
});

test("compares a month with its budget, sub-categories under their parent", () => {
  const [limit] = budget().allocations;
  const june = budget({
    allocations: [
      limit,
      { ...limit, category_id: "car", category_name: "Car" },
      { ...limit, category_id: "zero", allocated_cents: "0" },
    ],
  });
  const parent = limit.category_id;
  const categories = [
    { category_id: parent, parent_category_id: null },
    { category_id: "dining", parent_category_id: parent },
    { category_id: "cafe", parent_category_id: "dining" },
    { category_id: "gifts", parent_category_id: null },
  ];
  const list = [
    expense(3000),
    expense(9000, { category_id: "cafe" }),
    refund(1000, { category_id: "cafe" }),
    expense(500, { category_id: "gifts" }),
    expense(200, { category_id: null }),
    expense(7777, { transaction_date: "2026-05-31" }),
  ];

  expect(compareToBudget([june], list, categories, 2026, 6)).toMatchObject({
    rows: [
      { name: "Food", spentCents: 11000, limitCents: 10000 },
      { name: "Car", spentCents: 0, limitCents: 10000 },
    ],
    spentCents: 11700,
    limitCents: 20000,
    otherCents: 700,
  });
  expect(compareToBudget([june], list, categories, 2026, 4).rows).toEqual([]);
});

test("alerts start at 80% of a limit and count only the budget's month", () => {
  const year = budget({
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    resets_monthly: true,
  });
  const lastMonth = expense(9000, { transaction_date: "2026-05-20" });

  expect(budgetAlerts([year], [lastMonth, expense(7999)])).toEqual([]);
  expect(budgetAlerts([year], [lastMonth, expense(8000)])).toMatchObject([
    { name: "Food", spentCents: 8000, limitCents: 10000 },
  ]);
  // Without the reset, May counts too.
  expect(
    budgetAlerts([{ ...year, resets_monthly: false }], [lastMonth]),
  ).toHaveLength(1);
});
