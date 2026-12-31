import assert from "node:assert/strict";
import { test } from "node:test";

import {
  UNKNOWN_ID,
  addDays,
  entriesTotal,
  newAccount,
  newCategory,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const setUp = async (fields = {}) => {
  const account = await newAccount();
  const category = await newCategory({ category_name: "Gym" });
  const rule = {
    transaction_type: "expense",
    account_id: account.account_id,
    category_id: category.category_id,
    amount_cents: 1000,
    description: "Gym",
    frequency: "daily",
    start_date: today,
    end_condition: "never",
    reminder_enabled: false,
    reminder_days_before: 0,
    ...fields,
  };
  const saved = await ok("POST", "/recurring", rule);
  return {
    account,
    rule,
    saved,
    path: `/recurring/${saved.rules[0].recurring_rule_id}`,
  };
};

test("posts what is due today and plans the days ahead", async () => {
  const { account, saved } = await setUp();

  assert.equal(saved.posted, 1);
  assert.equal(saved.upcoming.length, 7);
  // Only the posted one counts in the balance.
  assert.equal(await entriesTotal(account.account_id), -1000);
});

test("opening the app many times posts it once", async () => {
  const { account } = await setUp();

  await Promise.all([1, 2, 3].map(() => ok("GET", "/bootstrap")));
  await ok("GET", "/recurring");
  assert.equal(await entriesTotal(account.account_id), -1000);
});

test("a skipped day stays skipped when the rule changes", async () => {
  const { rule, saved, path } = await setUp();
  const [next] = saved.upcoming;

  await ok("DELETE", `/recurring/upcoming/${next.transaction_id}`);
  const changed = await ok("PUT", path, { ...rule, amount_cents: 2000 });

  assert.equal(changed.posted, 0);
  assert.equal(changed.upcoming.length, 6);
  assert.ok(changed.upcoming.every((item) => item.amount_cents === 2000));
  // It never had money in it, so it isn't in the trash.
  assert.equal(
    (await ok("GET", "/transactions/deleted")).transactions.length,
    0,
  );
});

test("pausing clears the plan and resuming brings it back", async () => {
  const { path } = await setUp();

  const paused = await ok("PATCH", `${path}/status`, { status: "paused" });
  assert.equal(paused.upcoming.length, 0);
  const active = await ok("PATCH", `${path}/status`, { status: "active" });
  assert.equal(active.upcoming.length, 7);
  assert.equal(active.posted, 0);
});

test("stops after its number of times or its end date", async () => {
  const { saved } = await setUp({
    end_condition: "occurrence_count",
    occurrence_limit: 3,
  });
  assert.equal(saved.upcoming.length, 2);
  assert.equal(saved.rules[0].is_finished, true);

  const { account_id, category_id } = saved.rules[0];
  const second = await ok("POST", "/recurring", {
    transaction_type: "expense",
    account_id,
    category_id,
    amount_cents: 1,
    description: "Until",
    frequency: "daily",
    start_date: today,
    end_condition: "end_date",
    end_date: addDays(today, 1),
    reminder_enabled: false,
    reminder_days_before: 0,
  });
  assert.equal(
    second.upcoming.filter((item) => item.description === "Until").length,
    1,
  );
});

test("refuses a rule whose ending is incomplete", async () => {
  const { rule, path } = await setUp();

  await refused(400, /end date/, "PUT", path, {
    ...rule,
    end_condition: "end_date",
  });
  await refused(400, /how many times/, "PUT", path, {
    ...rule,
    end_condition: "occurrence_count",
  });
  await refused(404, null, "PUT", `/recurring/${UNKNOWN_ID}`, rule);
});

test("deleting a rule keeps what was already posted", async () => {
  const { account, path } = await setUp();

  const left = await ok("DELETE", path);
  assert.equal(left.rules.length, 0);
  assert.equal(left.upcoming.length, 0);
  assert.equal(await entriesTotal(account.account_id), -1000);
});
