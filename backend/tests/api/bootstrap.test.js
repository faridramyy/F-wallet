import assert from "node:assert/strict";
import { test } from "node:test";

import {
  USER,
  call,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  query,
} from "../helpers/api.js";
import { runAllJobs } from "../../src/modules/jobs.js";

test("a brand-new user gets an empty app with settings", async () => {
  await query("DELETE FROM f_wallet.user_settings");
  await query("DELETE FROM f_wallet.users");
  const data = await ok("GET", "/bootstrap");

  assert.equal(data.user.user_id, USER.sub);
  assert.equal(data.settings.currency, "CAD");
  assert.deepEqual(data.accounts, []);
  assert.deepEqual(data.groceries, {
    stores: [],
    products: [],
    prices: [],
    list: [],
  });
  assert.deepEqual(data.recurring, { rules: [], upcoming: [] });
});

test("holds the same data as the separate requests", async () => {
  const account = await newAccount();
  const archived = await newAccount({ account_name: "Old" });
  await ok("DELETE", `/accounts/${archived.account_id}`);
  await newCategory();
  await newTransaction({ account_id: account.account_id });
  await ok("POST", "/budgets", {
    start_date: "2026-01-01",
    end_date: "2026-01-31",
  });

  const data = await ok("GET", "/bootstrap");
  for (const [key, path, field] of [
    ["accounts", "/accounts", "accounts"],
    ["archived_accounts", "/accounts/archived", "accounts"],
    ["categories", "/categories", "categories"],
    ["archived_categories", "/categories/archived", "categories"],
    ["budgets", "/budgets", "budgets"],
    ["settings", "/settings", "settings"],
  ]) {
    assert.deepEqual(data[key], (await ok("GET", path))[field], key);
  }
});

test("the hourly run works for every user", async () => {
  await newAccount();
  await runAllJobs();
});

test("one user never sees another's data", async () => {
  await query(
    "INSERT INTO f_wallet.users (user_id, email) VALUES ('other', 'other@example.com')",
  );
  const { rows } = await query(
    `INSERT INTO f_wallet.accounts (account_id, user_id, account_name, account_type, display_order)
     VALUES (gen_random_uuid(), 'other', 'Theirs', 'cash', 0) RETURNING account_id`,
  );

  assert.deepEqual((await ok("GET", "/bootstrap")).accounts, []);
  const path = `/accounts/${rows[0].account_id}`;
  for (const request of [
    ["GET", path],
    ["PATCH", path, { account_name: "Mine" }],
    ["DELETE", path],
  ]) {
    assert.equal((await call(...request)).status, 404);
  }
});
