import { assert, test } from "vitest";
import { budgetPeriod, endOfMonths } from "@/lib/budget-period";

const budget = (start_date, end_date, resets_monthly = true) => ({
  start_date,
  end_date,
  resets_monthly,
});

test("without a reset the limits cover the whole budget", () => {
  assert.deepEqual(
    budgetPeriod(budget("2026-01-01", "2026-12-31", false), "2026-05-10"),
    { from: "2026-01-01", to: "2026-12-31" },
  );
});

test("a monthly budget covers the month of the date", () => {
  const year = budget("2026-01-01", "2027-12-31");
  assert.deepEqual(budgetPeriod(year, "2026-01-31"), {
    from: "2026-01-01",
    to: "2026-01-31",
  });
  assert.deepEqual(budgetPeriod(year, "2027-02-01"), {
    from: "2027-02-01",
    to: "2027-02-28",
  });
});

test("months are counted from the start day and stop at the end date", () => {
  const payday = budget("2026-01-15", "2026-03-20");
  assert.deepEqual(budgetPeriod(payday, "2026-02-14"), {
    from: "2026-01-15",
    to: "2026-02-14",
  });
  assert.deepEqual(budgetPeriod(payday, "2026-03-16"), {
    from: "2026-03-15",
    to: "2026-03-20",
  });
});

test("a start on the 31st leaves no gap in short months", () => {
  const late = budget("2026-01-31", "2026-12-31");
  assert.deepEqual(budgetPeriod(late, "2026-02-27"), {
    from: "2026-01-31",
    to: "2026-02-27",
  });
  assert.deepEqual(budgetPeriod(late, "2026-03-01"), {
    from: "2026-02-28",
    to: "2026-03-30",
  });
});

test("endOfMonths", () => {
  assert.equal(endOfMonths("2026-01-01", 12), "2026-12-31");
});
