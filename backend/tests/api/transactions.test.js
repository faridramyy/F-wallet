import assert from "node:assert/strict";
import { test } from "node:test";

import {
  UNKNOWN_ID,
  entriesTotal,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const pathOf = (item) => `/transactions/${item.transaction_id}`;

test("an expense lowers the balance and income raises it", async () => {
  const { account_id: id } = await newAccount();

  const spent = await newTransaction({ account_id: id, merchant: "Metro" });
  assert.equal(spent.source, "manual");
  assert.equal(spent.account_name, "Chequing");
  assert.equal(await entriesTotal(id), -1000);

  await newTransaction({
    account_id: id,
    transaction_type: "income",
    amount_cents: 250000,
  });
  assert.equal(await entriesTotal(id), 249000);
});

test("editing moves the money to the new amount, type and account", async () => {
  const a = await newAccount({ account_name: "A" });
  const b = await newAccount({ account_name: "B" });
  const item = await newTransaction({
    account_id: a.account_id,
    notes: "Keep",
  });

  await ok("PATCH", pathOf(item), { amount_cents: 1500 });
  assert.equal(await entriesTotal(a.account_id), -1500);

  await ok("PATCH", pathOf(item), {
    transaction_type: "income",
    account_id: b.account_id,
  });
  assert.equal(await entriesTotal(a.account_id), 0);
  assert.equal(await entriesTotal(b.account_id), 1500);
  assert.equal((await ok("GET", pathOf(item))).transaction.notes, "Keep");
});

test("null clears a field", async () => {
  const { account_id: id } = await newAccount();
  const item = await newTransaction({ account_id: id, merchant: "Metro" });

  const { transaction } = await ok("PATCH", pathOf(item), { merchant: null });
  assert.equal(transaction.merchant, null);
});

test("refuses accounts and categories that can't be used", async () => {
  const account = await newAccount();
  const salary = await newCategory({
    category_name: "Salary",
    category_type: "income",
  });
  const body = {
    transaction_type: "expense",
    account_id: account.account_id,
    amount_cents: 100,
    transaction_date: today,
  };

  await refused(404, /Account/, "POST", "/transactions", {
    ...body,
    account_id: UNKNOWN_ID,
  });
  await refused(404, /Category/, "POST", "/transactions", {
    ...body,
    category_id: UNKNOWN_ID,
  });
  await refused(400, /income category/, "POST", "/transactions", {
    ...body,
    category_id: salary.category_id,
  });
  await ok("DELETE", `/accounts/${account.account_id}`);
  await refused(404, /archived/, "POST", "/transactions", body);
});

test("refuses bad amounts, dates and unknown fields", async () => {
  const { account_id: id } = await newAccount();
  const body = {
    transaction_type: "expense",
    account_id: id,
    amount_cents: 100,
    transaction_date: today,
  };

  for (const change of [
    { amount_cents: 0 },
    { amount_cents: -5 },
    { amount_cents: 1.5 },
    { amount_cents: "100" },
    { transaction_date: "2026-02-30" },
    { transaction_type: "transfer" },
    { user_id: "someone-else" },
  ]) {
    await refused(400, null, "POST", "/transactions", { ...body, ...change });
  }
  assert.equal(await entriesTotal(id), 0);
});

test("lists newest first, in pages", async () => {
  const { account_id: id } = await newAccount();
  for (const day of ["01", "03", "02"]) {
    await newTransaction({
      account_id: id,
      transaction_date: `2026-01-${day}`,
    });
  }

  const first = await ok("GET", "/transactions?limit=2");
  assert.deepEqual(
    first.transactions.map((t) => t.transaction_date),
    ["2026-01-03", "2026-01-02"],
  );
  assert.equal(first.pagination.has_more, true);

  const second = await ok("GET", "/transactions?limit=2&offset=2");
  assert.equal(second.transactions.length, 1);
  assert.equal(second.pagination.has_more, false);
});

test("filters by account, category, type and date", async () => {
  const a = await newAccount({ account_name: "A" });
  const b = await newAccount({ account_name: "B" });
  const food = await newCategory();
  await newTransaction({
    account_id: a.account_id,
    category_id: food.category_id,
    transaction_date: "2026-01-10",
  });
  await newTransaction({
    account_id: b.account_id,
    transaction_type: "income",
    transaction_date: "2026-02-10",
  });
  const count = async (filter) =>
    (await ok("GET", `/transactions?${filter}`)).transactions.length;

  assert.equal(await count(`account_id=${a.account_id}`), 1);
  assert.equal(await count(`category_id=${food.category_id}`), 1);
  assert.equal(await count("transaction_type=income"), 1);
  assert.equal(await count("from=2026-01-10&to=2026-01-10"), 1);
  assert.equal(await count("from=2026-03-01"), 0);
  await refused(
    400,
    /on or before/,
    "GET",
    "/transactions?from=2026-02-01&to=2026-01-01",
  );
  await refused(400, null, "GET", "/transactions?limit=201");
});
