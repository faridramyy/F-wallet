// Applies the SQL files in ./migrations, in name order, once each.
//
//   npm run migrate                                  apply what is pending
//   npm run migrate -- --baseline <last_file.sql>    record files up to and
//       including this one as applied, without running them
//
// Aurora DSQL allows one DDL statement per transaction, so a file can't be
// rolled back as a whole. Progress is saved after every statement instead, and
// a failed file continues from the statement that failed.
import { readdir, readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { closePool, query } from "./db.js";

const MIGRATIONS_DIR = new URL("./migrations/", import.meta.url);

// shortcut: no $$-quoted bodies or block comments, extend when a migration needs them.
export const splitStatements = (sql) =>
  (
    sql
      .replace(/('[^']*')|--.*/g, (_, quoted) => quoted ?? "")
      .match(/(?:'[^']*'|[^;'])+/g) ?? []
  )
    .map((statement) => statement.trim())
    .filter(Boolean);

// CREATE INDEX ASYNC returns before the index is built, and the build can fail.
const waitForJob = async (runQuery, jobId) => {
  for (;;) {
    const { rows } = await runQuery(
      "SELECT status, details FROM sys.jobs WHERE job_id = $1",
      [jobId],
    );
    const status = rows[0]?.status;

    if (status === "completed") return;
    if (status !== "submitted" && status !== "processing") {
      throw new Error(
        `Index job ${jobId} ${status ?? "not found"}: ${rows[0]?.details ?? "no details"}. Drop the invalid index before migrating again.`,
      );
    }
    await sleep(1000);
  }
};

const listMigrations = async (directory) =>
  (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();

// Files not fully applied yet. Read-only, so the app checks it at startup.
export const getPendingMigrations = async ({
  runQuery = query,
  directory = MIGRATIONS_DIR,
} = {}) => {
  const { rows } = await runQuery(
    "SELECT name FROM f_wallet.schema_migrations WHERE applied_at IS NOT NULL",
  );
  const applied = new Set(rows.map((row) => row.name));

  return (await listMigrations(directory)).filter((name) => !applied.has(name));
};

const saveProgress = (runQuery, name, statementsDone, isComplete) =>
  runQuery(
    `INSERT INTO f_wallet.schema_migrations (name, statements_done, applied_at)
     VALUES ($1, $2, CASE WHEN $3::boolean THEN now() END)
     ON CONFLICT (name) DO UPDATE
     SET statements_done = EXCLUDED.statements_done,
         applied_at = EXCLUDED.applied_at`,
    [name, statementsDone, isComplete],
  );

export const migrate = async ({
  baseline,
  runQuery = query,
  directory = MIGRATIONS_DIR,
} = {}) => {
  const files = await listMigrations(directory);

  if (baseline !== undefined && !files.includes(baseline)) {
    throw new Error(`No migration named "${baseline}".`);
  }

  await runQuery("CREATE SCHEMA IF NOT EXISTS f_wallet");
  await runQuery(
    `CREATE TABLE IF NOT EXISTS f_wallet.schema_migrations (
       name            varchar(255) PRIMARY KEY,
       statements_done integer NOT NULL,
       applied_at      timestamptz
     )`,
  );

  const { rows } = await runQuery(
    "SELECT name, statements_done, applied_at FROM f_wallet.schema_migrations",
  );
  const recorded = new Map(rows.map((row) => [row.name, row]));

  if (recorded.size === 0 && baseline === undefined) {
    const existing = await runQuery(
      "SELECT 1 FROM pg_tables WHERE schemaname = 'f_wallet' AND tablename = 'users'",
    );
    if (existing.rows.length > 0) {
      throw new Error(
        "This database already has tables but no migration history. Run once with --baseline <last applied file>.",
      );
    }
  }

  for (const name of files) {
    const record = recorded.get(name);
    if (record?.applied_at) continue;

    const statements = splitStatements(
      await readFile(new URL(name, directory), "utf8"),
    );

    if (baseline !== undefined) {
      if (name > baseline) break;
      await saveProgress(runQuery, name, statements.length, true);
      console.log(`Recorded ${name} (not run)`);
      continue;
    }

    for (let i = record?.statements_done ?? 0; i < statements.length; i++) {
      try {
        const result = await runQuery(statements[i]);
        const jobId = result.rows?.[0]?.job_id;
        if (jobId) await waitForJob(runQuery, jobId);
      } catch (error) {
        throw new Error(
          `${name}, statement ${i + 1} of ${statements.length}: ${error.message}`,
          { cause: error },
        );
      }
      await saveProgress(runQuery, name, i + 1, false);
    }
    await saveProgress(runQuery, name, statements.length, true);
    console.log(`Applied ${name}`);
  }
};

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: { baseline: { type: "string" } } });
    await migrate(values);
    console.log("Migrations done");
  } catch (error) {
    console.error(`Migration failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}
