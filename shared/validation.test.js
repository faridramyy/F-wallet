import assert from "node:assert/strict";
import { test } from "node:test";

import * as rules from "./validation.js";
import * as accounts from "../backend/src/modules/accounts/accounts.schema.js";
import * as budgets from "../backend/src/modules/budgets/budgets.schema.js";
import * as categories from "../backend/src/modules/categories/categories.schema.js";
import * as groceries from "../backend/src/modules/groceries/groceries.schema.js";
import * as settings from "../backend/src/modules/settings/settings.schema.js";
import * as tokens from "../backend/src/modules/api-tokens/api-tokens.schema.js";
import * as transactions from "../backend/src/modules/transactions/transactions.schema.js";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const accepts = (schema, body) => schema.safeParse(body).success;

// The forms use the shared bodies directly, so the two sides can only drift
// if an endpoint stops using them.
test("every endpoint validates with the shared body", () => {
  const pairs = [
    [accounts.createAccountSchema, rules.accountBody.create],
    [accounts.updateAccountSchema, rules.accountBody.update],
    [budgets.createBudgetSchema, rules.budgetBody.create],
    [budgets.updateBudgetSchema, rules.budgetBody.update],
    [budgets.replaceAllocationsSchema, rules.allocationsBody],
    [categories.createCategorySchema, rules.categoryBody.create],
    [categories.updateCategorySchema, rules.categoryBody.update],
    [groceries.createStoreSchema, rules.storeBody.create],
    [groceries.updateStoreSchema, rules.storeBody.update],
    [groceries.createProductSchema, rules.productBody.create],
    [groceries.updateProductSchema, rules.productBody.update],
    [groceries.createPriceSchema, rules.priceBody.create],
    [groceries.updatePriceSchema, rules.priceBody.update],
    [settings.updateSettingsSchema, rules.settingsBody],
    [tokens.createApiTokenSchema, rules.apiTokenBody],
    [transactions.createTransactionSchema, rules.transactionBody.create],
    [transactions.updateTransactionSchema, rules.transactionBody.update],
    [transactions.createTransferSchema, rules.transferBody.create],
    [transactions.updateTransferSchema, rules.transferBody.update],
    [transactions.createRefundSchema, rules.refundBody.create],
    [transactions.updateRefundSchema, rules.refundBody.update],
  ];

  pairs.forEach(([endpoint, body], index) =>
    assert.equal(endpoint.shape.body, body, `pair ${index}`),
  );
});

test("text is trimmed, required and limited", () => {
  const store = (store_name, notes) =>
    accepts(rules.storeBody.create, { store_name, notes });

  assert.ok(store(` ${"x".repeat(100)} `));
  assert.ok(!store("x".repeat(101)));
  assert.ok(!store("   "));
  assert.ok(store("ok", "n".repeat(2000)));
  assert.ok(!store("ok", "n".repeat(2001)));
});

test("credit card details are only for credit cards", () => {
  const account = (account_type, extra) =>
    accepts(rules.accountBody.create, {
      account_name: "Visa",
      account_type,
      ...extra,
    });

  assert.ok(account("credit_card", { card_last_four: "1234" }));
  assert.ok(!account("credit_card", { card_last_four: "123" }));
  assert.ok(!account("credit_card", { payment_due_day: 32 }));
  assert.ok(!account("cash", { card_last_four: "1234" }));
  assert.ok(account("cash", { card_last_four: null }));
});

test("budget dates are real, in order and sent together", () => {
  const { create, update } = rules.budgetBody;
  const dates = (start_date, end_date) => ({ start_date, end_date });

  assert.ok(accepts(create, dates("2028-02-01", "2028-02-29")));
  assert.ok(!accepts(create, dates("2027-02-01", "2027-02-29")));
  assert.ok(!accepts(create, dates("2027-02-02", "2027-02-01")));
  assert.ok(!accepts(update, { end_date: "2027-02-01" }));
  assert.ok(accepts(update, { name: null }));
  assert.ok(!accepts(update, {}));
});

test("transfers need two different accounts and a positive amount", () => {
  const transfer = (to_account_id, amount_cents) =>
    accepts(rules.transferBody.create, {
      from_account_id: A,
      to_account_id,
      amount_cents,
      transaction_date: "2026-12-01",
    });

  assert.ok(transfer(B, 1));
  assert.ok(!transfer(A, 1));
  assert.ok(!transfer(B, 0));
  assert.ok(!transfer(B, 1.5));
});

test("prices allow 3 decimals and no future dates", () => {
  const price = (package_quantity, observed_on) =>
    accepts(rules.priceBody.create, {
      product_id: A,
      store_id: B,
      price_cents: 499,
      package_quantity,
      package_unit: "kg",
      observed_on,
    });
  const inDays = (days) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  assert.ok(price(1.125, inDays(0)));
  assert.ok(!price(1.1255, inDays(0)));
  assert.ok(!price(NaN, inDays(0)));
  assert.ok(!price(1, inDays(2)));
});

test("API tokens last 30, 90 or 365 days, or forever", () => {
  const token = (expires_in_days) =>
    accepts(rules.apiTokenBody, { token_name: "Phone", expires_in_days });

  assert.ok([30, 90, 365, null].every(token));
  assert.ok(!token(31));
  assert.ok(!token(undefined));
});
