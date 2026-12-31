import { expect, test } from "vitest";

import { nextDates, plannedTransactions } from "@/lib/recurring";
import { account, category } from "../helpers/data";

const rule = {
  recurring_rule_id: "rent",
  account_id: account().account_id,
  category_id: category().category_id,
  transaction_type: "expense",
  amount_cents: 70000,
  description: "Rent",
  frequency: "monthly",
  start_date: "2026-01-31",
  next_occurrence_date: "2026-07-31",
  end_condition: "never",
  end_date: null,
  occurrence_limit: null,
  generated_occurrences: 6,
  status: "active",
};

const dates = (rules, { upcoming = [], accounts = [account()] } = {}) =>
  plannedTransactions({
    recurring: { rules, upcoming },
    accounts,
    categories: [category()],
    to: "2026-10-31",
  }).map((t) => t.transaction_date);

test("adds every coming date after those already scheduled", () => {
  expect(
    dates([rule], { upcoming: [{ transaction_date: "2026-06-30" }] }),
  ).toEqual([
    "2026-06-30",
    "2026-07-31",
    "2026-08-31",
    "2026-09-30",
    "2026-10-31",
  ]);
});

test("stops at the rule's end date or number of times", () => {
  expect(
    dates([{ ...rule, end_condition: "end_date", end_date: "2026-08-31" }]),
  ).toEqual(["2026-07-31", "2026-08-31"]);
  expect(
    dates([
      { ...rule, end_condition: "occurrence_count", occurrence_limit: 7 },
    ]),
  ).toEqual(["2026-07-31"]);
});

test("leaves out paused rules and rules on an archived account", () => {
  expect(dates([{ ...rule, status: "paused" }])).toEqual([]);
  expect(dates([rule], { accounts: [] })).toEqual([]);
});

test("previews the next dates of a form, also when it is half filled in", () => {
  const form = {
    frequency: "monthly",
    start_date: "2026-01-31",
    end_condition: "never",
    end_date: "",
    occurrence_limit: "",
  };
  const from = "2026-06-15";

  expect(nextDates(form, { from })).toEqual([
    "2026-06-30",
    "2026-07-31",
    "2026-08-31",
  ]);
  expect(nextDates({ ...form, start_date: "" }, { from })).toEqual([]);

  const limited = { ...form, end_condition: "occurrence_count" };
  expect(nextDates(limited, { from })).toHaveLength(3);
  expect(
    nextDates({ ...limited, occurrence_limit: "6" }, { from, generated: 5 }),
  ).toEqual(["2026-06-30"]);

  const dated = { ...form, end_condition: "end_date" };
  expect(nextDates(dated, { from })).toHaveLength(3);
  expect(nextDates({ ...dated, end_date: "2026-06-20" }, { from })).toEqual([]);
});
