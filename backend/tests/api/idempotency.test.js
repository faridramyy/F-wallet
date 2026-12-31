import assert from "node:assert/strict";
import { test } from "node:test";

import {
  call,
  countRows,
  newAccount,
  newToken,
  ok,
  query,
  refused,
} from "../helpers/api.js";
import { deleteExpiredIdempotencyKeys } from "../../src/middleware/idempotency.js";

const setUp = async () => {
  await newAccount({ account_name: "Visa" });
  const { headers } = await newToken();
  return (body, key = "key-1") => [
    "POST",
    "/transactions/apple-pay",
    { card: "Visa", ...body },
    { ...headers, "Idempotency-Key": key },
  ];
};

test("a retry gets the first answer and adds nothing", async () => {
  const pay = await setUp();
  const first = await ok(...pay({ amount: "3" }));
  const retry = await call(...pay({ amount: "3" }));

  assert.equal(
    retry.data.transaction.transaction_id,
    first.transaction.transaction_id,
  );
  assert.equal(retry.headers.get("idempotent-replayed"), "true");
  assert.equal(await countRows("transactions"), 1);

  await ok(...pay({ amount: "3" }, "key-2"));
  assert.equal(await countRows("transactions"), 2);
});

test("retries sent at the same moment add it once", async () => {
  const pay = await setUp();
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => call(...pay({ amount: "3" }))),
  );

  assert.equal(await countRows("transactions"), 1);
  assert.ok(results.every((r) => r.status === 201 || r.status === 409));
});

test("the same key for another payment is refused", async () => {
  const pay = await setUp();
  await ok(...pay({ amount: "3" }));

  await refused(422, /different request/, ...pay({ amount: "4" }));
});

test("a failed request releases its key", async () => {
  const pay = await setUp();

  await refused(422, null, ...pay({ amount: "3", card: "Nope" }));
  await ok(...pay({ amount: "3" }));
});

test("keys are forgotten after a day", async () => {
  const pay = await setUp();
  await ok(...pay({ amount: "3" }));
  assert.equal(await deleteExpiredIdempotencyKeys(), 0);

  await query(
    `UPDATE f_wallet.api_idempotency_keys
     SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day'`,
  );
  assert.equal(await deleteExpiredIdempotencyKeys(), 1);
});
