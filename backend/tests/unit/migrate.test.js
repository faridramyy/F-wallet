import assert from "node:assert/strict";
import { test } from "node:test";
import { splitStatements } from "../../src/database/migrate.js";

test("splits on semicolons, but not inside strings or comments", () => {
  assert.deepEqual(
    splitStatements(`
      -- don't split; this is a comment
      INSERT INTO t VALUES ('a;b -- c', 'it''s'); -- trailing; note
      DROP TABLE t;
      -- end
    `),
    ["INSERT INTO t VALUES ('a;b -- c', 'it''s')", "DROP TABLE t"],
  );
});
