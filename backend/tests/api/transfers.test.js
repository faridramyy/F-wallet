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

const setUp = async () => {
  const bank = await newAccount({ account_name: "Bank" });
  const card = await newAccount({
    account_name: "Visa",
    account_type: "credit_card",
  });
  const { transaction } = await ok("POST", "/transactions/transfers", {
    from_account_id: bank.account_id,
    to_account_id: card.account_id,
    amount_cents: 2000,
    transaction_date: today,
  });
  return { bank, card, transfer: transaction };
};

test("moves money between two accounts", async () => {
  const { bank, card, transfer } = await setUp();

  assert.equal(transfer.transaction_type, "transfer");
  assert.equal(transfer.account_id, bank.account_id);
  assert.equal(transfer.to_account_id, card.account_id);
  assert.equal(await entriesTotal(bank.account_id), -2000);
  assert.equal(await entriesTotal(card.account_id), 2000);
});

test("editing changes both sides", async () => {
  const { bank, card, transfer } = await setUp();
  const cash = await newAccount({ account_name: "Cash" });

  await ok("PATCH", `/transactions/transfers/${transfer.transaction_id}`, {
    amount_cents: 500,
    to_account_id: cash.account_id,
  });

  assert.equal(await entriesTotal(bank.account_id), -500);
  assert.equal(await entriesTotal(card.account_id), 0);
  assert.equal(await entriesTotal(cash.account_id), 500);
});

test("the two accounts must differ", async () => {
  const { bank, card, transfer } = await setUp();

  await refused(400, /two different/, "POST", "/transactions/transfers", {
    from_account_id: bank.account_id,
    to_account_id: bank.account_id,
    amount_cents: 1,
    transaction_date: today,
  });
  await refused(
    400,
    /two different/,
    "PATCH",
    `/transactions/transfers/${transfer.transaction_id}`,
    { from_account_id: card.account_id },
  );
});

test("transfers and other transactions are edited at their own address", async () => {
  const { bank, transfer } = await setUp();
  const expense = await newTransaction({ account_id: bank.account_id });

  await refused(
    400,
    /Only income and expense/,
    "PATCH",
    `/transactions/${transfer.transaction_id}`,
    { amount_cents: 1 },
  );
  await refused(
    404,
    /Transfer not found/,
    "PATCH",
    `/transactions/transfers/${expense.transaction_id}`,
    { amount_cents: 1 },
  );
});

test("deleting gives the money back to both accounts", async () => {
  const { bank, card, transfer } = await setUp();
  const path = `/transactions/${transfer.transaction_id}`;

  await ok("DELETE", path);
  assert.equal(await entriesTotal(bank.account_id), 0);
  assert.equal(await entriesTotal(card.account_id), 0);

  await ok("DELETE", `${path}/permanent`);
  assert.equal(await countRows("transaction_entries"), 0);
  assert.equal(await countRows("transfer_groups"), 0);
});

const setUpCurrencies = async () => {
  const usd = await newAccount({ account_name: "Dollars", currency: "USD" });
  const eur = await newAccount({ account_name: "Euros", currency: "EUR" });
  const body = {
    from_account_id: usd.account_id,
    to_account_id: eur.account_id,
    amount_cents: 10000,
    transaction_date: today,
  };
  return { usd, eur, body };
};

test("between two currencies each account gets its own amount", async () => {
  const { usd, eur, body } = await setUpCurrencies();
  const path = "/transactions/transfers";

  await refused(400, /different currencies/, "POST", path, body);
  const { transaction } = await ok("POST", path, {
    ...body,
    to_amount_cents: 9200,
  });

  assert.equal(transaction.amount_cents, 10000);
  assert.equal(transaction.to_amount_cents, 9200);
  assert.equal(transaction.account_currency, "USD");
  assert.equal(transaction.to_account_currency, "EUR");
  assert.equal(await entriesTotal(usd.account_id), -10000);
  assert.equal(await entriesTotal(eur.account_id), 9200);

  const own = `${path}/${transaction.transaction_id}`;
  await ok("PATCH", own, { notes: "Holiday" });
  assert.equal(await entriesTotal(eur.account_id), 9200);
  await ok("PATCH", own, { to_amount_cents: 9300 });
  assert.equal(await entriesTotal(usd.account_id), -10000);
  assert.equal(await entriesTotal(eur.account_id), 9300);

  // To an account in the same currency, the same amount arrives.
  const savings = await newAccount({ account_name: "S", currency: "USD" });
  await ok("PATCH", own, { to_account_id: savings.account_id });
  assert.equal(await entriesTotal(eur.account_id), 0);
  assert.equal(await entriesTotal(savings.account_id), 10000);

  // And back: the amount that arrives is needed again.
  await refused(400, /different currencies/, "PATCH", own, {
    to_account_id: eur.account_id,
  });
});

test("in one currency no other amount can arrive", async () => {
  const { bank, card } = await setUp();

  await refused(400, /same currency/, "POST", "/transactions/transfers", {
    from_account_id: bank.account_id,
    to_account_id: card.account_id,
    amount_cents: 1000,
    to_amount_cents: 900,
    transaction_date: today,
  });
});

test("a note can change after an account's currency did", async () => {
  const { card, transfer } = await setUp();

  await ok("PATCH", `/accounts/${card.account_id}`, { currency: "EUR" });
  await ok("PATCH", `/transactions/transfers/${transfer.transaction_id}`, {
    notes: "Paid",
  });
  assert.equal(await entriesTotal(card.account_id), 2000);
});
