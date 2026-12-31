import assert from "node:assert/strict";
import { test } from "node:test";

import { USER, call } from "../helpers/api.js";

test("reports that the API is running", async () => {
  const result = await call("GET", "/health");

  assert.equal(result.status, 200);
});

test("reports that the database answers", async () => {
  const result = await call("GET", "/health/db");

  assert.equal(result.status, 200);
  assert.match(result.database, /^f_wallet_test_/);
});

test("shows which user requests are made as", async () => {
  const result = await call("GET", "/health/auth");

  assert.deepEqual(result.user, USER);
});
