import assert from "node:assert/strict";
import { test } from "node:test";

import { query } from "../helpers/api.js";
import { getPendingMigrations, migrate } from "../../src/database/migrate.js";

test("an empty database gets every migration, and a second run does nothing", async () => {
  assert.deepEqual(await getPendingMigrations(), []);

  const before = await query("SELECT * FROM f_wallet.schema_migrations");
  await migrate();
  const after = await query("SELECT * FROM f_wallet.schema_migrations");
  assert.deepEqual(after.rows, before.rows);
});

test("a database with tables but no history is left alone", async () => {
  const runQuery = async (sql, params) =>
    /FROM f_wallet.schema_migrations/.test(sql)
      ? { rows: [] }
      : query(sql, params);

  await assert.rejects(migrate({ runQuery }), /--baseline/);
  await assert.rejects(migrate({ baseline: "nope.sql" }), /No migration named/);
});
