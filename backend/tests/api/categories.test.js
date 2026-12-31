import assert from "node:assert/strict";
import { test } from "node:test";

import {
  UNKNOWN_ID,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const names = async (path = "/categories") =>
  (await ok("GET", path)).categories.map((c) => c.category_name);
const pathOf = (category) => `/categories/${category.category_id}`;

test("creates a category with a parent and a default account", async () => {
  const account = await newAccount();
  const food = await newCategory();
  const dining = await newCategory({
    category_name: "Dining",
    parent_category_id: food.category_id,
    default_account_id: account.account_id,
  });

  assert.equal(dining.parent_category_id, food.category_id);
  assert.equal(dining.default_account_id, account.account_id);
});

test("refuses a parent or account that can't be used", async () => {
  const salary = await newCategory({
    category_name: "Salary",
    category_type: "income",
  });
  const body = { category_name: "X", category_type: "expense" };

  await refused(404, /Parent/, "POST", "/categories", {
    ...body,
    parent_category_id: UNKNOWN_ID,
  });
  await refused(400, /same type/, "POST", "/categories", {
    ...body,
    parent_category_id: salary.category_id,
  });
  await refused(404, /account/, "POST", "/categories", {
    ...body,
    default_account_id: UNKNOWN_ID,
  });
});

test("a category can't end up inside itself", async () => {
  const parent = await newCategory();
  const child = await newCategory({
    category_name: "Dining",
    parent_category_id: parent.category_id,
  });

  for (const id of [parent.category_id, child.category_id]) {
    await refused(400, /own parent/, "PATCH", pathOf(parent), {
      parent_category_id: id,
    });
  }
  await refused(400, /children/, "PATCH", pathOf(parent), {
    category_type: "income",
  });
});

test("renames, and refuses a name that is taken", async () => {
  const food = await newCategory();
  await newCategory({ category_name: "Gas" });

  await ok("PATCH", pathOf(food), { category_name: "Groceries" });
  assert.deepEqual((await names()).sort(), ["Gas", "Groceries"]);
  await refused(409, /already exists/, "PATCH", pathOf(food), {
    category_name: "Gas",
  });
  await refused(404, null, "GET", `/categories/${UNKNOWN_ID}`);
});

test("saves a new order, and only a complete one", async () => {
  const a = await newCategory({ category_name: "A" });
  const b = await newCategory({ category_name: "B" });

  await ok("PATCH", "/categories/order", {
    category_ids: [b.category_id, a.category_id],
  });
  assert.deepEqual(await names(), ["B", "A"]);
  await refused(400, /does not match/, "PATCH", "/categories/order", {
    category_ids: [a.category_id],
  });
});

test("sub-categories are archived before and restored after their parent", async () => {
  const parent = await newCategory();
  const child = await newCategory({
    category_name: "Dining",
    parent_category_id: parent.category_id,
  });

  await refused(409, /subcategories/, "DELETE", pathOf(parent));
  await ok("DELETE", pathOf(child));
  await ok("DELETE", pathOf(parent));
  assert.equal((await names("/categories/archived")).length, 2);

  await refused(409, /parent/, "POST", `${pathOf(child)}/restore`);
  await ok("POST", `${pathOf(parent)}/restore`);
  await ok("POST", `${pathOf(child)}/restore`);
  assert.equal((await names()).length, 2);
});

test("a permanent delete keeps the transactions, without a category", async () => {
  const account = await newAccount();
  const food = await newCategory();
  const spent = await newTransaction({
    account_id: account.account_id,
    category_id: food.category_id,
  });

  await refused(404, /Archived/, "DELETE", `${pathOf(food)}/permanent`);
  await ok("DELETE", pathOf(food));
  await ok("DELETE", `${pathOf(food)}/permanent`);

  const { transaction } = await ok(
    "GET",
    `/transactions/${spent.transaction_id}`,
  );
  assert.equal(transaction.category_id, null);
  assert.equal(transaction.amount_cents, 1000);
});

test("a category a recurring transaction uses can't be deleted", async () => {
  const account = await newAccount();
  const rent = await newCategory({ category_name: "Rent" });
  await ok("POST", "/recurring", {
    transaction_type: "expense",
    account_id: account.account_id,
    category_id: rent.category_id,
    amount_cents: 100000,
    frequency: "monthly",
    start_date: today,
    end_condition: "never",
    reminder_enabled: false,
    reminder_days_before: 0,
  });

  await ok("DELETE", pathOf(rent));
  await refused(409, /recurring/, "DELETE", `${pathOf(rent)}/permanent`);
});
