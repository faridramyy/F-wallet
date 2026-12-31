import assert from "node:assert/strict";
import { test } from "node:test";
import { describeChange } from "../../src/modules/activity/activity.middleware.js";

const id = "11111111-2222-4333-8444-555555555555";
const describe = (method, path, data) => describeChange(method, path, id, data);

test("names the change from the request", () => {
  assert.equal(
    describe("POST", "/accounts", {
      account: { account_id: id, account_name: "Visa" },
    }).name,
    "Visa",
  );
  assert.equal(describe("DELETE", `/accounts/${id}`).action, "archived");
  assert.equal(describe("DELETE", `/budgets/${id}`).action, "deleted");
  assert.equal(
    describe("POST", `/groceries/stores/${id}/restore`).entityType,
    "store",
  );
  assert.equal(describe("PATCH", "/settings").entityId, id);
});

test("a permanent delete keeps no name", () => {
  const change = describe("DELETE", `/accounts/${id}/permanent`, {
    account: { account_id: id, account_name: "Visa" },
  });
  assert.equal(change.action, "deleted permanently");
  assert.equal(change.name, null);
});

test("reordering and dismissing reminders are not logged", () => {
  assert.equal(describe("PATCH", "/accounts/order", { accounts: [] }), null);
  assert.equal(describe("DELETE", `/reminders/${id}`), null);
});

test("a transaction does not store its account's name", () => {
  const change = describe("POST", "/transactions", {
    transaction: { transaction_id: id, account_name: "Visa" },
  });
  assert.equal(change.name, null);
});
