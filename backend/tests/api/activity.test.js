import assert from "node:assert/strict";
import { test } from "node:test";

import { newAccount, newTransaction, ok, refused } from "../helpers/api.js";

const activity = async () => (await ok("GET", "/activity")).activity;

test("records what changed, without amounts", async () => {
  const { account_id: id } = await newAccount();
  await newTransaction({ account_id: id, amount_cents: 98765 });

  const log = await activity();
  assert.deepEqual(
    log.map((item) => `${item.action} ${item.entity_type}`),
    ["created transaction", "created account"],
  );
  assert.equal(log[1].new_values.name, "Chequing");
  assert.ok(!JSON.stringify(log).includes("98765"));
});

test("refused requests and reading are not recorded", async () => {
  await refused(400, null, "POST", "/accounts", {});
  await ok("GET", "/accounts");

  assert.deepEqual(await activity(), []);
});

test("a permanent delete removes the name from the log", async () => {
  const { account_id: id } = await newAccount({ account_name: "Secret" });
  await newTransaction({ account_id: id });
  await ok("DELETE", `/accounts/${id}`);
  await ok("DELETE", `/accounts/${id}/permanent`);

  assert.ok(!JSON.stringify(await activity()).includes("Secret"));
});

test("can be cleared", async () => {
  await newAccount();
  await ok("DELETE", "/activity");

  assert.deepEqual(await activity(), []);
});
