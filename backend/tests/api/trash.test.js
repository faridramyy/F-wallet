import assert from "node:assert/strict";
import { test } from "node:test";

import {
  countRows,
  entriesTotal,
  newAccount,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const pathOf = (item) => `/transactions/${item.transaction_id}`;
const inTrash = async () =>
  (await ok("GET", "/transactions/deleted")).transactions;

test("a deleted transaction leaves the balance and can come back", async () => {
  const { account_id: id } = await newAccount();
  const item = await newTransaction({ account_id: id });

  await ok("DELETE", pathOf(item));
  assert.equal(await entriesTotal(id), 0);
  assert.equal((await ok("GET", "/transactions")).transactions.length, 0);
  assert.equal((await inTrash()).length, 1);
  await refused(404, null, "DELETE", pathOf(item));

  await ok("POST", `${pathOf(item)}/restore`);
  assert.equal(await entriesTotal(id), -1000);
  assert.equal((await inTrash()).length, 0);
});

test("only deleted transactions can be removed for good", async () => {
  const { account_id: id } = await newAccount();
  const item = await newTransaction({ account_id: id });

  await refused(404, null, "DELETE", `${pathOf(item)}/permanent`);
  await ok("DELETE", pathOf(item));
  await ok("DELETE", `${pathOf(item)}/permanent`);
  assert.equal(await countRows("transactions"), 0);
  assert.equal(await countRows("transaction_entries"), 0);
  await refused(404, null, "POST", `${pathOf(item)}/restore`);
});

test("emptying the trash leaves everything else", async () => {
  const { account_id: id } = await newAccount();
  const kept = await newTransaction({ account_id: id });
  for (const amount_cents of [1, 2]) {
    await ok(
      "DELETE",
      pathOf(await newTransaction({ account_id: id, amount_cents })),
    );
  }

  assert.equal((await ok("DELETE", "/transactions/deleted")).deleted, 2);
  const { transactions } = await ok("GET", "/transactions");
  assert.deepEqual(
    transactions.map((t) => t.transaction_id),
    [kept.transaction_id],
  );
});

test("a refund comes back only while its expense can still take it", async () => {
  const { account_id: id } = await newAccount();
  const expense = await newTransaction({ account_id: id, amount_cents: 900 });
  const refund = async () =>
    (
      await ok("POST", `${pathOf(expense)}/refunds`, {
        amount_cents: 600,
        transaction_date: today,
      })
    ).transaction;

  const first = await refund();
  await ok("DELETE", pathOf(first));
  const second = await refund();
  await refused(400, /at most/, "POST", `${pathOf(first)}/restore`);

  await ok("DELETE", pathOf(second));
  await ok("DELETE", pathOf(expense));
  await refused(409, /expense first/, "POST", `${pathOf(first)}/restore`);

  // Its refunds go with the expense.
  await ok("DELETE", `${pathOf(expense)}/permanent`);
  assert.equal(await countRows("transactions"), 0);
});
