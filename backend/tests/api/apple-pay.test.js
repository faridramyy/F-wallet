import assert from "node:assert/strict";
import { test } from "node:test";

import {
  UNKNOWN_ID,
  newAccount,
  newCategory,
  newToken,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const setUp = async () => {
  const visa = await newAccount({
    account_name: "Visa",
    account_type: "credit_card",
    card_last_four: "1234",
  });
  const { headers } = await newToken();
  const pay = (body) => ["POST", "/transactions/apple-pay", body, headers];
  return { visa, headers, pay };
};
const titles = async () =>
  (await ok("GET", "/reminders")).reminders.map((r) => r.title);

test("finds the account, category and date by itself", async () => {
  const { visa, pay } = await setUp();
  const food = await newCategory();
  await newTransaction({
    account_id: visa.account_id,
    category_id: food.category_id,
    merchant: "Cafe",
  });

  const { transaction } = await ok(
    ...pay({
      amount: "CA$12.99",
      merchant: "CAFE",
      card: "TD Visa •••• 1234",
    }),
  );

  assert.equal(transaction.amount_cents, 1299);
  assert.equal(transaction.account_id, visa.account_id);
  assert.equal(transaction.category_id, food.category_id);
  assert.equal(transaction.transaction_date, today);
  assert.equal(transaction.source, "iphone_shortcut");
});

test("an unknown card is reported in the app, unless there is a fallback", async () => {
  const { visa, pay } = await setUp();
  const body = { amount: "$5", merchant: "X", card: "Amex" };

  await refused(422, null, ...pay(body));
  assert.equal((await titles()).length, 1);

  const { transaction } = await ok(
    ...pay({ ...body, account_id: visa.account_id }),
  );
  assert.equal(transaction.account_id, visa.account_id);
});

test("uses the iPhone's category, and ignores a wrong one", async () => {
  const { pay } = await setUp();
  const { category_id: food } = await newCategory();
  const { category_id: salary } = await newCategory({
    category_name: "Salary",
    category_type: "income",
  });
  const categoryFor = async (merchant, category_id) =>
    (
      await ok(
        ...pay({ amount: "$5", merchant, card: "Visa 1234", category_id }),
      )
    ).transaction.category_id;

  assert.equal(await categoryFor("A", food), food);
  assert.equal(await categoryFor("B", salary), null);
  assert.equal(await categoryFor("C", UNKNOWN_ID), null);
  assert.equal(await categoryFor("D", "Food"), null);
});

test("an unreadable amount is refused and reported", async () => {
  const { pay } = await setUp();

  // What the Shortcut shows when it is tried without a payment.
  const empty = await refused(400, null, ...pay({ amount: "", card: "" }));
  assert.equal(empty.message, "The amount is missing.");
  await refused(400, null, ...pay({ amount: "free", card: "Visa" }));
  assert.deepEqual(await titles(), [
    "Apple Pay transaction not recorded",
    "Apple Pay transaction not recorded",
  ]);
});

test("failure messages can be turned off", async () => {
  const { pay } = await setUp();
  await ok("PATCH", "/settings", { notify_apple_pay_failures: false });

  await refused(400, null, ...pay({ amount: "free", card: "Visa" }));
  assert.deepEqual(await titles(), []);
});

test("accepts numbers as text and empty fields, as Shortcuts sends them", async () => {
  const { visa, headers } = await setUp();

  const { transaction } = await ok(
    "POST",
    "/transactions",
    {
      transaction_type: "expense",
      account_id: visa.account_id,
      category_id: "",
      amount_cents: "1299",
      transaction_date: today,
    },
    headers,
  );
  assert.equal(transaction.amount_cents, 1299);
  assert.equal(transaction.category_id, null);
});
