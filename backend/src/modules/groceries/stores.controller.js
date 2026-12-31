import { randomUUID } from "node:crypto";

import { query } from "../../database/db.js";
import { conflictOnDuplicate } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { upsertUser } from "../users/users.service.js";
import { archiveHandlers } from "./archive.js";
import { STORE, findRecord } from "./groceries.service.js";

const CONFLICT = "You already have a store with this name.";

// POST /api/v1/groceries/stores
export const createStore = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const data = req.validated.body;

  await upsertUser(req.user);

  const { rows } = await query(
    `
      INSERT INTO f_wallet.grocery_stores (
        store_id, user_id, store_name, location, notes
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${STORE.columns}
    `,
    [
      randomUUID(),
      req.user.sub,
      data.store_name,
      data.location || null,
      data.notes || null,
    ],
  );

  ok(res, { store: rows[0] }, 201);
});

// PATCH /api/v1/groceries/stores/:storeId
export const updateStore = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const { storeId } = req.validated.params;
  const pick = pickUpdate(req.validated.body);
  const store = await findRecord(STORE, req.user.sub, storeId);

  const { rows } = await query(
    `
      UPDATE f_wallet.grocery_stores
      SET
        store_name = $3,
        location = $4,
        notes = $5,
        updated_at = DEFAULT
      WHERE store_id = $1 AND user_id = $2
      RETURNING ${STORE.columns}
    `,
    [
      storeId,
      req.user.sub,
      pick("store_name", store.store_name),
      pick("location", store.location) || null,
      pick("notes", store.notes) || null,
    ],
  );

  ok(res, { store: rows[0] });
});

// DELETE /api/v1/groceries/stores/:storeId, and its /restore and /permanent
export const {
  archive: archiveStore,
  restore: restoreStore,
  deleteForever: deleteStoreForever,
} = archiveHandlers(STORE, "storeId");
