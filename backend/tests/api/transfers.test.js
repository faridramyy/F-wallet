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
