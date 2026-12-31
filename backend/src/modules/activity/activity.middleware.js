import { randomUUID } from "node:crypto";

import { query } from "../../database/db.js";

// Records every successful change in audit_logs: what was changed, how and
// from where. It stores which fields were sent, never their values, so the
// log holds no amounts or notes.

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
export const describeChange = (method, path, userId, data = {}) => {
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

const save = async (req, change) => {
  const userId = req.user.sub;

  if (change.action === "deleted permanently") {
    await query(
      `DELETE FROM f_wallet.audit_logs WHERE user_id = $1 AND entity_id = $2`,
      [userId, change.entityId],
    );
  }

  await query(
    `
      INSERT INTO f_wallet.audit_logs (
        audit_log_id, user_id, entity_type, entity_id, action, new_values,
        user_agent
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
    `,
    [
      randomUUID(),
      userId,
      change.entityType,
      change.entityId,
      change.action,
      JSON.stringify({
        name: change.name,
        fields: Object.keys(req.body ?? {}),
        via_token: Boolean(req.user.apiTokenId),
      }),
      req.headers["user-agent"]?.slice(0, 500) ?? null,
    ],
  );
};

const recordActivity = (req, res, next) => {
  if (req.method === "GET") return next();

  const { method, path } = req;
  const sendJson = res.json.bind(res);

  // Saved before the response is sent, so the log is complete once it arrives.
  res.json = (body) => {
    const change =
      res.statusCode < 400 &&
      req.user &&
      describeChange(method, path, req.user.sub, body?.data);

    if (!change) return sendJson(body);

    save(req, change)
      .catch((error) =>
        console.error("[activity] Could not save change:", error.message),
      )
      .finally(() => sendJson(body));
    return res;
  };

  next();
};

export default recordActivity;
