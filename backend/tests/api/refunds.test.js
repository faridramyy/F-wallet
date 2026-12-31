import assert from "node:assert/strict";
import { test } from "node:test";

import {
  entriesTotal,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const setUp = async () => {
  const account = await newAccount();
  const category = await newCategory();
  const expense = await newTransaction({
    account_id: account.account_id,
    category_id: category.category_id,
    amount_cents: 1000,
    merchant: "Shoes",
  });
  return { account, category, expense };
};
const refundOf = (expense, cents) => [
  "POST",
  `/transactions/${expense.transaction_id}/refunds`,
  { amount_cents: cents, transaction_date: today },
];

test("a refund returns money and keeps the expense's category", async () => {
  const { account, category, expense } = await setUp();
  const { transaction: refund } = await ok(...refundOf(expense, 400));

  assert.equal(refund.category_id, category.category_id);
  assert.equal(refund.original_title, "Shoes");
  assert.equal(await entriesTotal(account.account_id), -600);

  const path = `/transactions/${expense.transaction_id}`;
  assert.equal((await ok("GET", path)).transaction.refunded_cents, 400);
});

test("refunds together never exceed the expense", async () => {
  const { expense } = await setUp();
  const { transaction: refund } = await ok(...refundOf(expense, 600));

  await refused(400, /at most \$4\.00/, ...refundOf(expense, 401));
  await ok(...refundOf(expense, 400));
  await refused(400, /fully refunded/, ...refundOf(expense, 1));

  const edit = `/transactions/refunds/${refund.transaction_id}`;
  await refused(400, /at most \$6\.00/, "PATCH", edit, { amount_cents: 601 });
  await ok("PATCH", edit, { amount_cents: 500 });
});

test("a refunded expense can't be deleted, become income or shrink too far", async () => {
  const { expense } = await setUp();
  await ok(...refundOf(expense, 600));
  const path = `/transactions/${expense.transaction_id}`;

  await refused(400, /Delete its refunds first/, "DELETE", path);
  await refused(400, /cannot become income/, "PATCH", path, {
    transaction_type: "income",
    category_id: null,
  });
  await refused(400, /already been refunded/, "PATCH", path, {
    amount_cents: 599,
  });
  await ok("PATCH", path, { amount_cents: 600 });
});

test("only expenses can be refunded", async () => {
  const { account } = await setUp();
  const income = await newTransaction({
    account_id: account.account_id,
    transaction_type: "income",
  });

  await refused(400, /Only expenses/, ...refundOf(income, 1));
});
