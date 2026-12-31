import assert from "node:assert/strict";
import { test } from "node:test";

import { UNKNOWN_ID, newCategory, ok, refused } from "../helpers/api.js";

const january = { start_date: "2026-01-01", end_date: "2026-01-31" };
const newBudget = async (fields = january) =>
  (await ok("POST", "/budgets", fields)).budget;
const pathOf = (budget) => `/budgets/${budget.budget_id}`;

test("creates a budget, by default for its whole period", async () => {
  const budget = await newBudget();

  assert.equal(budget.start_date, "2026-01-01");
  assert.equal(budget.resets_monthly, false);
  assert.deepEqual(budget.allocations, []);
});

test("remembers that a budget resets every month", async () => {
  const budget = await newBudget({
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    resets_monthly: true,
  });
  assert.equal(budget.resets_monthly, true);

  // A change of name alone doesn't turn it off.
  await ok("PATCH", pathOf(budget), { name: "2026" });
  const saved = (await ok("GET", pathOf(budget))).budget;
  assert.equal(saved.resets_monthly, true);
  assert.equal(saved.name, "2026");

  await ok("PATCH", pathOf(budget), { resets_monthly: false });
  assert.equal((await ok("GET", pathOf(budget))).budget.resets_monthly, false);
});

test("two budgets can't cover the same day", async () => {
  const first = await newBudget();
  await refused(409, /already covers/, "POST", "/budgets", {
    start_date: "2026-01-31",
    end_date: "2026-02-28",
  });

  const next = await newBudget({
    start_date: "2026-02-01",
    end_date: "2026-02-28",
  });
  await refused(409, /already covers/, "PATCH", pathOf(next), {
    start_date: "2026-01-15",
    end_date: "2026-02-28",
  });
  // Its own dates don't count against it.
  await ok("PATCH", pathOf(first), {
    start_date: "2026-01-02",
    end_date: "2026-01-31",
  });
});

test("refuses dates that make no sense", async () => {
  await refused(400, /before the start/, "POST", "/budgets", {
    start_date: "2026-02-01",
    end_date: "2026-01-01",
  });
  await refused(400, /real calendar date/, "POST", "/budgets", {
    start_date: "2026-02-30",
    end_date: "2026-03-01",
  });
  const budget = await newBudget();
  await refused(400, /together/, "PATCH", pathOf(budget), {
    end_date: "2026-01-20",
  });
});

test("replaces all category limits at once", async () => {
  const budget = await newBudget();
  const food = await newCategory();
  const gas = await newCategory({ category_name: "Gas" });
  const put = (allocations) => [
    "PUT",
    `${pathOf(budget)}/allocations`,
    { allocations },
  ];
  const limit = (category, cents) => ({
    category_id: category.category_id,
    allocated_cents: cents,
  });

  await ok(...put([limit(food, 50000), limit(gas, 10000)]));
  const saved = (await ok(...put([limit(food, 60000)]))).budget;
  assert.equal(saved.allocations.length, 1);
  assert.equal(Number(saved.allocations[0].allocated_cents), 60000);

  await refused(
    400,
    /only appear once/,
    ...put([limit(food, 1), limit(food, 2)]),
  );
  await refused(400, /can't be negative/, ...put([limit(food, -1)]));
});

test("limits are for active expense categories; a refusal changes nothing", async () => {
  const budget = await newBudget();
  const food = await newCategory();
  const salary = await newCategory({
    category_name: "Salary",
    category_type: "income",
  });
  const path = `${pathOf(budget)}/allocations`;
  const limit = (id) => ({ category_id: id, allocated_cents: 100 });

  await ok("PUT", path, { allocations: [limit(food.category_id)] });
  for (const id of [salary.category_id, UNKNOWN_ID]) {
    await refused(400, /not expense categories/, "PUT", path, {
      allocations: [limit(id)],
    });
  }
  const { budget: saved } = await ok("GET", pathOf(budget));
  assert.equal(saved.allocations[0].category_id, food.category_id);
});

test("lists by year and deletes", async () => {
  const budget = await newBudget();
  await newBudget({ start_date: "2025-12-01", end_date: "2025-12-31" });

  assert.equal((await ok("GET", "/budgets")).budgets.length, 2);
  assert.equal((await ok("GET", "/budgets?year=2026")).budgets.length, 1);

  await ok("DELETE", pathOf(budget));
  await refused(404, /not found/, "GET", pathOf(budget));
  await refused(404, /not found/, "DELETE", pathOf(budget));
});
