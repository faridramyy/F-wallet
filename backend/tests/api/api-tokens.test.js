import assert from "node:assert/strict";
import { test } from "node:test";

import {
  countRows,
  newAccount,
  newToken,
  ok,
  query,
  refused,
  today,
} from "../helpers/api.js";

const setUp = async (fields) => {
  const account = await newAccount();
  const created = await newToken(fields);
  const add = [
    "POST",
    "/transactions",
    {
      transaction_type: "expense",
      account_id: account.account_id,
      amount_cents: 500,
      transaction_date: today,
    },
    created.headers,
  ];
  return {
    ...created,
    add,
    path: `/api-tokens/${created.record.api_token_id}`,
  };
};

test("the token is shown once and stored only as a hash", async () => {
  const { token, record } = await setUp();

  assert.match(token, /^fw_/);
  assert.equal(record.token_last_four, token.slice(-4));
  const listed = JSON.stringify(await ok("GET", "/api-tokens"));
  assert.ok(!listed.includes(token) && !listed.includes("token_hash"));
  const { rows } = await query("SELECT * FROM f_wallet.api_tokens");
  assert.ok(!JSON.stringify(rows).includes(token));
});

test("a token can add transactions and nothing else", async () => {
  const { headers, add } = await setUp();

  const { transaction } = await ok(...add);
  assert.equal(transaction.source, "iphone_shortcut");

  for (const [method, path] of [
    ["GET", "/transactions"],
    ["GET", "/accounts"],
    ["GET", "/bootstrap"],
    ["GET", "/settings"],
    ["GET", "/api-tokens"],
    ["DELETE", `/transactions/${transaction.transaction_id}`],
    ["DELETE", "/transactions/deleted"],
  ]) {
    await refused(401, /can't be used here/, method, path, undefined, headers);
  }
});

test("a revoked, expired or made-up token is refused", async () => {
  const { path, add } = await setUp({ expires_in_days: 30 });

  await query(
    "UPDATE f_wallet.api_tokens SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day'",
  );
  assert.equal((await refused(401, /expired/, ...add)).code, "token_expired");

  await query("UPDATE f_wallet.api_tokens SET expires_at = NULL");
  await ok("DELETE", path);
  assert.equal((await refused(401, /revoked/, ...add)).code, "token_revoked");

  await refused(401, /Invalid/, ...add.slice(0, 3), {
    Authorization: "Bearer fw_madeup",
  });
  assert.equal(await countRows("transactions"), 0);
});

test("only a revoked token can be deleted; its transactions stay", async () => {
  const { path, add } = await setUp();
  await ok(...add);

  await refused(409, /Revoke the token/, "DELETE", `${path}/permanent`);
  await ok("DELETE", path);
  await refused(404, null, "DELETE", path);
  await ok("DELETE", `${path}/permanent`);
  assert.equal((await ok("GET", "/api-tokens")).api_tokens.length, 0);
  assert.equal(await countRows("transactions"), 1);
});

test("allows ten active tokens", async () => {
  for (let i = 0; i < 10; i += 1) await newToken({ token_name: `T${i}` });

  await refused(409, /up to 10/, "POST", "/api-tokens", {
    token_name: "One more",
    expires_in_days: null,
  });
  await refused(400, null, "POST", "/api-tokens", {
    token_name: "X",
    expires_in_days: 5,
  });
});
