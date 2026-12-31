// Starts the real API on a database of its own, made for one test file and
// dropped after it, so tests never touch your data and files run in parallel.
//
// Needs a running Postgres: by default the app's own (npm run db:start), or
// the one in TEST_DB_HOST, TEST_DB_PORT and TEST_DB_USER.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach } from "node:test";
import pg from "pg";

const databaseName = `f_wallet_test_${randomUUID().replaceAll("-", "")}`;
const server = {
  host: process.env.TEST_DB_HOST ?? "127.0.0.1",
  port: Number(process.env.TEST_DB_PORT ?? 5498),
  user: process.env.TEST_DB_USER ?? "postgres",
};

export const ORIGIN = "http://localhost:5174";
export const USER = { sub: "test-user", email: "test@example.com" };

// Set before the app is imported; dotenv doesn't replace what is already set.
Object.assign(process.env, {
  NODE_ENV: "test",
  CORS_ORIGIN: ORIGIN,
  DB_HOST: server.host,
  DB_PORT: String(server.port),
  DB_USER: server.user,
  DB_DATABASE_NAME: databaseName,
  DB_MAX_CONNECTIONS: "5",
  LOCAL_USER_ID: USER.sub,
  LOCAL_USER_EMAIL: USER.email,
});

const { default: env } = await import("../../src/config/env.js");
assert.equal(env.database.database, databaseName, "not the test database");

const { default: app } = await import("../../src/app.js");
const { closePool, query } = await import("../../src/database/db.js");
const { migrate } = await import("../../src/database/migrate.js");
const { addDays, todayIn } = await import("../../src/utils/dates.js");

const asAdmin = async (sql) => {
  const client = new pg.Client({ ...server, database: "postgres" });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};

await asAdmin(`CREATE DATABASE ${databaseName}`);
const dropDatabase = () =>
  asAdmin(`DROP DATABASE ${databaseName} WITH (FORCE)`);

const log = console.log;
console.log = () => {};
try {
  await migrate();
} catch (error) {
  await closePool();
  await dropDatabase();
  throw error;
}
console.log = log;

const listener = app.listen(0, "127.0.0.1");
await new Promise((resolve) => listener.once("listening", resolve));
export const BASE_URL = `http://127.0.0.1:${listener.address().port}`;

after(async () => {
  listener.closeAllConnections();
  await new Promise((resolve) => listener.close(resolve));
  await closePool();
  await dropDatabase();
});

const { rows: tables } = await query(
  `SELECT tablename FROM pg_tables
   WHERE schemaname = 'f_wallet' AND tablename <> 'schema_migrations'`,
);
const tableList = tables.map((t) => `f_wallet.${t.tablename}`).join(", ");

// Every test starts with an empty database that knows the user.
beforeEach(async () => {
  await query(`TRUNCATE ${tableList}`);
  await ok("GET", "/settings");
});

// ------------------------------------------------------------- requests

// The answer with its HTTP status: { status, headers, success, data, message }
export const call = async (method, path, body, headers = {}) => {
  const response = await fetch(`${BASE_URL}/api/v1${path}`, {
    method,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    ...(await response.json()),
    status: response.status,
    headers: response.headers,
  };
};

// A request that must work; returns its data.
export const ok = async (...request) => {
  const result = await call(...request);
  assert.ok(
    result.status < 300,
    `${request[0]} ${request[1]}: ${result.status} ${result.message} ${JSON.stringify(result.errors ?? "")}`,
  );
  return result.data;
};

// A request that must be refused with this status, and optionally a message.
export const refused = async (status, message, ...request) => {
  const result = await call(...request);
  assert.equal(
    result.status,
    status,
    `${request[0]} ${request[1]}: ${result.status} ${result.message}`,
  );
  if (message) {
    assert.match(
      [result.message, ...(result.errors ?? []).map((e) => e.message)].join(
        " ",
      ),
      message,
    );
  }
  return result;
};

// ----------------------------------------------------------- test data

export { addDays, query };
export const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
export const today = todayIn("America/Toronto");

export const newAccount = async (fields = {}) =>
  (
    await ok("POST", "/accounts", {
      account_name: "Chequing",
      account_type: "checking",
      ...fields,
    })
  ).account;

export const newCategory = async (fields = {}) =>
  (
    await ok("POST", "/categories", {
      category_name: "Food",
      category_type: "expense",
      ...fields,
    })
  ).category;

export const newTransaction = async (fields) =>
  (
    await ok("POST", "/transactions", {
      transaction_type: "expense",
      amount_cents: 1000,
      transaction_date: today,
      ...fields,
    })
  ).transaction;

// The headers of a new API token, and its record.
export const newToken = async (fields = {}) => {
  const { token, api_token: record } = await ok("POST", "/api-tokens", {
    token_name: "iPhone",
    expires_in_days: null,
    ...fields,
  });
  return { token, record, headers: { Authorization: `Bearer ${token}` } };
};

// What the account's transactions add up to, in cents.
export const entriesTotal = async (accountId) =>
  Number(
    (await ok("GET", "/accounts")).accounts.find(
      (account) => account.account_id === accountId,
    ).entries_total_cents,
  );

export const countRows = async (table) =>
  (await query(`SELECT count(*)::int AS n FROM f_wallet.${table}`)).rows[0].n;
