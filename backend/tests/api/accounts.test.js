import assert from "node:assert/strict";
import { test } from "node:test";

import {
  UNKNOWN_ID,
  countRows,
  entriesTotal,
  newAccount,
  newCategory,
  newTransaction,
  ok,
  refused,
  today,
} from "../helpers/api.js";

const names = async (path = "/accounts") =>
  (await ok("GET", path)).accounts.map((account) => account.account_name);

test("creates an account with its defaults", async () => {
  const account = await newAccount();

  assert.equal(account.currency, "CAD");
  assert.equal(Number(account.opening_balance_cents), 0);
  assert.equal(account.include_in_net_worth, true);
  assert.deepEqual(await names(), ["Chequing"]);
});

test("keeps credit card details on credit cards only", async () => {
  const card = await newAccount({
    account_name: "Visa",
    account_type: "credit_card",
    credit_limit_cents: 500000,
    card_last_four: "1234",
    payment_due_day: 9,
  });
  assert.equal(card.card_last_four, "1234");

  await refused(400, /only allowed for credit cards/, "POST", "/accounts", {
    account_name: "Cash",
    account_type: "cash",
    card_last_four: "1234",
  });

  // Turning the card into a cash account clears them.
  const path = `/accounts/${card.account_id}`;
  const { account } = await ok("PATCH", path, { account_type: "cash" });
  assert.equal(account.card_last_four, null);
  assert.equal(account.credit_limit_cents, null);
  await refused(400, /only allowed for credit card/, "PATCH", path, {
    payment_due_day: 3,
  });
});

test("refuses bad input", async () => {
  await refused(400, /required/, "POST", "/accounts", {
    account_name: "  ",
    account_type: "cash",
  });
  await refused(400, null, "POST", "/accounts", {
    account_name: "A",
    account_type: "bitcoin",
  });
  await refused(400, null, "GET", "/accounts/not-an-id");
  await refused(404, /not found/, "GET", `/accounts/${UNKNOWN_ID}`);
});

test("refuses a second account with the same name", async () => {
  await newAccount();
  await refused(409, /already exists/, "POST", "/accounts", {
    account_name: "Chequing",
    account_type: "savings",
  });
});

test("changes only the fields that were sent", async () => {
  const { account_id: id } = await newAccount({ notes: "Main" });
  await ok("PATCH", `/accounts/${id}`, { account_name: "Everyday" });

  const { account } = await ok("GET", `/accounts/${id}`);
  assert.equal(account.account_name, "Everyday");
  assert.equal(account.notes, "Main");

  await refused(400, /At least one/, "PATCH", `/accounts/${id}`, {});
});

test("saves a new order, and only a complete one", async () => {
  const a = await newAccount({ account_name: "A" });
  const b = await newAccount({ account_name: "B" });
  const c = await newAccount({ account_name: "C" });
  const order = (...list) => ({ account_ids: list.map((x) => x.account_id) });

  await ok("PATCH", "/accounts/order", order(c, a, b));
  assert.deepEqual(await names(), ["C", "A", "B"]);

  await refused(400, /does not match/, "PATCH", "/accounts/order", order(a, b));
  await refused(400, /Duplicate/, "PATCH", "/accounts/order", order(a, a, b));
  assert.deepEqual(await names(), ["C", "A", "B"]);
});

test("archives and restores", async () => {
  const { account_id: id } = await newAccount();

  await ok("DELETE", `/accounts/${id}`);
  assert.deepEqual(await names(), []);
  assert.deepEqual(await names("/accounts/archived"), ["Chequing"]);
  await refused(404, null, "DELETE", `/accounts/${id}`);

  await ok("POST", `/accounts/${id}/restore`);
  assert.deepEqual(await names(), ["Chequing"]);
  await refused(404, null, "POST", `/accounts/${id}/restore`);
});

test("a permanent delete takes everything on the account with it", async () => {
  const old = await newAccount({ account_name: "Old" });
  const kept = await newAccount({ account_name: "Kept" });
  const category = await newCategory({ default_account_id: old.account_id });

  await newTransaction({ account_id: old.account_id });
  await newTransaction({ account_id: kept.account_id, amount_cents: 300 });
  await ok("POST", "/transactions/transfers", {
    from_account_id: old.account_id,
    to_account_id: kept.account_id,
    amount_cents: 5000,
    transaction_date: today,
  });
  assert.equal(await entriesTotal(kept.account_id), 4700);

  const path = `/accounts/${old.account_id}`;
  await refused(404, /Archived account/, "DELETE", `${path}/permanent`);
  await ok("DELETE", path);
  await ok("DELETE", `${path}/permanent`);

  assert.deepEqual(await names("/accounts/archived"), []);
  assert.equal(await entriesTotal(kept.account_id), -300);
  assert.equal(await countRows("transactions"), 1);
  assert.equal(await countRows("transfer_groups"), 0);
  const saved = await ok("GET", `/categories/${category.category_id}`);
  assert.equal(saved.category.default_account_id, null);
});

test("editing, ordering and restoring keep the live balance", async () => {
  const account = await newAccount();
  await newTransaction({ account_id: account.account_id });
  const path = `/accounts/${account.account_id}`;
  const total = (item) => Number(item.entries_total_cents);

  const edited = await ok("PATCH", path, { notes: "Main" });
  assert.equal(total(edited.account), -1000);

  const ordered = await ok("PATCH", "/accounts/order", {
    account_ids: [account.account_id],
  });
  assert.equal(total(ordered.accounts[0]), -1000);

  await ok("DELETE", path);
  const restored = await ok("POST", `${path}/restore`);
  assert.equal(total(restored.account), -1000);
});
