import assert from "node:assert/strict";
import { test } from "node:test";

import { newAccount, newCategory, ok, today } from "../helpers/api.js";

const reminders = async () => (await ok("GET", "/reminders")).reminders;

const addDailyRule = async () => {
  const account = await newAccount();
  const category = await newCategory();
  await ok("POST", "/recurring", {
    transaction_type: "expense",
    account_id: account.account_id,
    category_id: category.category_id,
    amount_cents: 1000,
    description: "Gym",
    frequency: "daily",
    start_date: today,
    end_condition: "never",
    reminder_enabled: true,
    reminder_days_before: 1,
  });
};

test("a recurring payment is announced once, not again on every visit", async () => {
  await addDailyRule();
  const before = await reminders();

  assert.ok(before.length > 0);
  assert.match(before[0].title, /Gym/);
  await ok("GET", "/bootstrap");
  assert.equal((await reminders()).length, before.length);
});

test("can be turned off in the settings", async () => {
  await ok("PATCH", "/settings", { notify_recurring_reminders: false });
  await addDailyRule();

  assert.equal((await reminders()).length, 0);
});

test("dismissing removes one, or all", async () => {
  await addDailyRule();
  const [first, ...rest] = await reminders();

  await ok("DELETE", `/reminders/${first.reminder_id}`);
  assert.equal((await reminders()).length, rest.length);
  await ok("DELETE", "/reminders");
  await ok("GET", "/bootstrap");
  assert.equal((await reminders()).length, 0);
});
