import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addDays,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

// A day in last month.
const lastMonth = `${addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)}-10`;
const [year, month] = lastMonth.split("-").map(Number);

test("a finished month gets one report, and the user is told", async () => {
  const { account_id } = await newAccount();
  await newTransaction({ account_id, transaction_date: lastMonth });
  await newTransaction({ account_id });

  await ok("GET", "/bootstrap");
  await ok("GET", "/bootstrap");

  const { reports } = await ok("GET", "/reports");
  assert.equal(reports.length, 1, "not for the current month");
  assert.equal(reports[0].report_year, year);
  assert.equal(reports[0].report_month, month);
  const { reminders } = await ok("GET", "/reminders");
  assert.equal(
    reminders.filter((item) => /report is ready/.test(item.title)).length,
    1,
  );
});

test("the figures follow later changes", async () => {
  const { account_id } = await newAccount();
  const { category_id } = await newCategory();
  const add = (fields) =>
    newTransaction({ account_id, transaction_date: lastMonth, ...fields });
  await add({ category_id, amount_cents: 700 });
  await add({ transaction_type: "income", amount_cents: 5000 });
  await ok("GET", "/bootstrap");

  const path = `/reports/${year}/${month}`;
  const before = JSON.stringify((await ok("GET", path)).report);
  assert.match(before, /700/);
  assert.match(before, /5000/);

  await add({ category_id, amount_cents: 11 });
  assert.match(JSON.stringify((await ok("GET", path)).report), /711/);
});

test("a month without transactions is all zeros", async () => {
  const { report } = await ok("GET", "/reports/2001/1");

  assert.equal(report.transaction_count, 0);
  assert.equal(report.net_cents, 0);
  assert.deepEqual(report.categories, []);
  await refused(400, null, "GET", "/reports/2001/13");
});
