import pg from "pg";
import env from "../config/env.js";

const { database: config } = env;

const assertConfig = () => {
  const missing = ["host", "user", "database"].filter((key) => !config[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing database configuration: ${missing.join(", ")}. Check backend/.env.`,
    );
  }
};

const createPool = () => {
  assertConfig();

  const newPool = new pg.Pool({
    host: config.host,
    port: config.port,
    user: config.user,
    database: config.database,
    max: config.maxConnections,
  });

  newPool.on("error", (error) => {
    console.error("[db] Idle client error:", error.message);
  });

  return newPool;
};

let pool;

const getPool = () => {
  pool ??= createPool();
  return pool;
};

export const query = (text, params = []) => getPool().query(text, params);

// Runs callback(run) in one database transaction. `run` works like `query`
// above, so a helper that takes `run` works inside and outside of one.
export const transaction = async (callback) => {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await callback((text, params) => client.query(text, params));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const checkConnection = async () => {
  const startedAt = Date.now();

  const { rows } = await query(
    "SELECT current_database() AS database, current_user AS user",
  );

  return {
    ...rows[0],
    latencyMs: Date.now() - startedAt,
  };
};

export const closePool = async () => {
  if (!pool) {
    return;
  }

  const current = pool;
  pool = undefined;
  await current.end();
};
