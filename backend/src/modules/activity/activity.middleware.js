import { randomUUID } from "node:crypto";

import env from "../../config/env.js";
import { query } from "../../database/db.js";
import { changedFields, readRecord } from "./activity.service.js";

// Records every successful change in audit_logs: what was changed and how. It
// stores which fields changed, never their values, so the log holds no
// amounts or notes.

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const ENTITIES = {
  accounts: "account",
  categories: "category",
  budgets: "budget",
  transactions: "transaction",
  recurring: "recurring transaction",
  "api-tokens": "API token",
  settings: "settings",
  stores: "store",
  products: "product",
  prices: "price",
};

const ARCHIVED_BY_DELETE = new Set(["account", "category", "store", "product"]);

// Names shown in the log. Only a record's own name: a transaction also carries
// its account's, which must not outlive the account.
const NAME_KEYS = {
  account: "account_name",
  category: "category_name",
  store: "store_name",
  product: "product_name",
  "API token": "token_name",
};

// Reads the change from the request, e.g. DELETE /accounts/<id>/permanent.
// Returns null for requests that are not logged (reordering, reminders...).
export const describeChange = (method, path, userId, data = {}, body = {}) => {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "groceries") parts.shift();

  const entityType = ENTITIES[parts[0]];
  if (!entityType) return null;

  const record = Object.values(data).find(
    (value) => value && typeof value === "object" && !Array.isArray(value),
  );
  const idKey =
    record && Object.keys(record).find((key) => key.endsWith("_id"));
  const entityId =
    entityType === "settings"
      ? userId
      : (parts.findLast((part) => UUID.test(part)) ?? record?.[idKey]);
  if (!UUID.test(entityId ?? "")) return null;

  const last = parts.at(-1);
  let action = { POST: "created", PUT: "updated", PATCH: "updated" }[method];

  if (last === "restore") action = "restored";
  else if (last === "refunds") action = "refunded";
  else if (method === "DELETE") {
    if (last === "permanent" || entityType === "recurring transaction") {
      action = "deleted permanently";
    } else if (entityType === "API token") action = "revoked";
    else action = ARCHIVED_BY_DELETE.has(entityType) ? "archived" : "deleted";
  }
  if (last === "status") {
    action = body.status === "paused" ? "paused" : "resumed";
  }
  if (parts[1] === "upcoming") action = "skipped";

  return {
    entityType,
    entityId,
    action,
    name:
      action === "deleted permanently"
        ? null
        : (record?.[NAME_KEYS[entityType]] ?? null),
  };
};

// The record before an update. Runs before auth.js, which makes every such
// request the user in env. A problem here must not stop the request.
const readBefore = async (method, path) => {
  const userId = env.user.sub;
  const change =
    ["PUT", "PATCH"].includes(method) && describeChange(method, path, userId);
  if (!change) return null;

  try {
    return await readRecord(change.entityType, change.entityId, userId);
  } catch (error) {
    console.error("[activity] Could not read the record:", error.message);
    return null;
  }
};

const save = async (req, change, before) => {
  const userId = req.user.sub;
  const after =
    before && (await readRecord(change.entityType, change.entityId, userId));

  if (change.action === "deleted permanently") {
    await query(
      `DELETE FROM f_wallet.audit_logs WHERE user_id = $1 AND entity_id = $2`,
      [userId, change.entityId],
    );
  }

  await query(
    `
      INSERT INTO f_wallet.audit_logs (
        audit_log_id, user_id, entity_type, entity_id, action, new_values
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb)
    `,
    [
      randomUUID(),
      userId,
      change.entityType,
      change.entityId,
      change.action,
      JSON.stringify({
        name: change.name,
        changed: changedFields(before, after),
        via_token: Boolean(req.user.apiTokenId),
        token_id: req.user.apiTokenId,
      }),
    ],
  );
};

const recordActivity = async (req, res, next) => {
  if (req.method === "GET") return next();

  const { method, path } = req;
  const before = await readBefore(method, path);
  const sendJson = res.json.bind(res);

  // Saved before the response is sent, so the log is complete once it arrives.
  res.json = (body) => {
    const change =
      res.statusCode < 400 &&
      req.user &&
      describeChange(method, path, req.user.sub, body?.data, req.body);

    if (!change) return sendJson(body);

    save(req, change, before)
      .catch((error) =>
        console.error("[activity] Could not save change:", error.message),
      )
      .finally(() => sendJson(body));
    return res;
  };

  next();
};

export default recordActivity;
