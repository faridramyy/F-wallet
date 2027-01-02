import assert from "node:assert/strict";
import { test } from "node:test";

import {
  USER,
  addDays,
  call,
  newAccount,
  newCategory,
  newToken,
  newTransaction,
  ok,
  query,
  refused,
  today,
} from "../helpers/api.js";

// Imported after the helpers, which choose the test database.
const { changedFields, readRecord } =
  await import("../../src/modules/activity/activity.service.js");

const activity = async () => (await ok("GET", "/activity")).activity;

test("records what changed, without amounts", async () => {
  const { account_id: id } = await newAccount();
  await newTransaction({ account_id: id, amount_cents: 98765 });

  const log = await activity();
  assert.deepEqual(
    log.map((item) => `${item.action} ${item.entity_type}`),
    ["created transaction", "created account"],
  );
  assert.equal(log[1].new_values.name, "Chequing");
  assert.ok(!JSON.stringify(log).includes("98765"));
});

test("refused requests and reading are not recorded", async () => {
  await refused(400, null, "POST", "/accounts", {});
  await ok("GET", "/accounts");

  assert.deepEqual(await activity(), []);
});

test("a permanent delete removes the name from the log", async () => {
  const { account_id: id } = await newAccount({ account_name: "Secret" });
  await newTransaction({ account_id: id });
  await ok("DELETE", `/accounts/${id}`);
  await ok("DELETE", `/accounts/${id}/permanent`);

  assert.ok(!JSON.stringify(await activity()).includes("Secret"));
});

test("can be cleared", async () => {
  await newAccount();
  await ok("DELETE", "/activity");

  assert.deepEqual(await activity(), []);
});

test("says which fields an update changed, and nothing else", async () => {
  const { account_id: id } = await newAccount();
  const { account_id: other } = await newAccount({ account_name: "Visa" });
  const { transaction_id: coffee } = await newTransaction({
    account_id: id,
    merchant: "Corner Cafe",
  });
  const changed = async () => (await activity())[0].new_values.changed;

  await ok("PATCH", `/accounts/${id}`, {
    account_name: "Daily",
    account_type: "checking",
  });
  assert.deepEqual(await changed(), ["account_name"]);

  await ok("PATCH", `/transactions/${coffee}`, { account_id: other });
  assert.deepEqual(await changed(), ["account_ids"]);

  const { budget_id: budget } = (
    await ok("POST", "/budgets", { start_date: today, end_date: today })
  ).budget;
  const { category_id: food } = await newCategory();
  await ok("PUT", `/budgets/${budget}/allocations`, {
    allocations: [{ category_id: food, allocated_cents: 98765 }],
  });
  assert.deepEqual(await changed(), ["category_limits"]);
  assert.ok(!JSON.stringify(await activity()).includes("98765"));
});

// Read directly: the test user's id is no UUID, so its settings aren't logged.
test("can compare settings", async () => {
  const read = () => readRecord("settings", USER.sub, USER.sub);
  const before = await read();
  await ok("PATCH", "/settings", { theme: "dark" });
  assert.deepEqual(changedFields(before, await read()), ["theme"]);
});

test("describes the record, until it is deleted for good", async () => {
  const from = await newAccount();
  const to = await newAccount({ account_name: "Savings" });
  const { category_id: food } = await newCategory();
  const { transaction_id: coffee } = await newTransaction({
    account_id: from.account_id,
    category_id: food,
    merchant: "Corner Cafe",
  });
  assert.deepEqual((await activity())[0].details, {
    transaction_type: "expense",
    description: null,
    merchant: "Corner Cafe",
    category_name: "Food",
    account_name: "Chequing",
    date: today,
  });

  await ok("POST", "/transactions/transfers", {
    from_account_id: from.account_id,
    to_account_id: to.account_id,
    amount_cents: 500,
    transaction_date: today,
  });
  assert.equal(
    (await activity())[0].details.account_name,
    "Chequing → Savings",
  );

  await ok("DELETE", `/transactions/${coffee}`);
  await ok("DELETE", `/transactions/${coffee}/permanent`);
  assert.ok(!JSON.stringify(await activity()).includes("Corner Cafe"));
});

test("names the API token that was used", async () => {
  const { account_id: id } = await newAccount();
  const { headers } = await newToken();
  const body = {
    account_id: id,
    transaction_type: "expense",
    amount_cents: 1000,
    transaction_date: today,
  };
  assert.equal(
    (await call("POST", "/transactions", body, headers)).status,
    201,
  );

  assert.equal((await activity())[0].token_name, "iPhone");
});

test("pausing, resuming and describing a recurring transaction", async () => {
  const { account_id } = await newAccount();
  const { category_id } = await newCategory();
  await ok("POST", "/recurring", {
    account_id,
    category_id,
    transaction_type: "expense",
    amount_cents: 1000,
    merchant: "Gym",
    frequency: "monthly",
    start_date: addDays(today, 60),
    end_condition: "never",
    reminder_enabled: false,
    reminder_days_before: 1,
  });
  const [created] = await activity();
  assert.equal(created.action, "created");
  assert.equal(created.details.merchant, "Gym");

  const { rows } = await query(
    "SELECT recurring_rule_id AS id FROM f_wallet.recurring_rules",
  );
  const path = `/recurring/${rows[0].id}/status`;
  await ok("PATCH", path, { status: "paused" });
  assert.equal((await activity())[0].action, "paused");
  await ok("PATCH", path, { status: "active" });
  assert.equal((await activity())[0].action, "resumed");
});
