import { randomUUID } from "node:crypto";

import { query } from "../../database/db.js";
import { conflictOnDuplicate, createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { upsertUser } from "../users/users.service.js";
import { archiveHandlers } from "./archive.js";
import { PRODUCT, findRecord } from "./groceries.service.js";
import { UNIT_KINDS } from "../../../../shared/validation.js";

const CONFLICT = "You already have this product.";

// The unique (user, name, brand) constraint lets two products with the same
// name and no brand through, because NULLs never clash. Catch that here.
const assertNoUnbrandedTwin = async ({ userId, name, brand, exceptId }) => {
  if (brand) return;

  const result = await query(
    `
      SELECT 1
      FROM f_wallet.grocery_products
      WHERE user_id = $1
        AND product_name = $2
        AND brand IS NULL
        AND product_id IS DISTINCT FROM $3
      LIMIT 1
    `,
    [userId, name, exceptId ?? null],
  );

  if (result.rowCount > 0) {
    throw createError(CONFLICT, 409);
  }
};

// Every logged price must stay comparable, so the kind can only change while
// no price uses a unit of the old kind.
const assertPricesFit = async (userId, productId, unitKind) => {
  const { rowCount } = await query(
    `
      SELECT 1
      FROM f_wallet.grocery_prices
      WHERE user_id = $1
        AND product_id = $2
        AND package_unit <> ALL ($3::varchar[])
      LIMIT 1
    `,
    [userId, productId, UNIT_KINDS[unitKind]],
  );

  if (rowCount > 0) {
    throw createError(
      "This product already has prices in other units, so its unit type can't change.",
      409,
    );
  }
};

// POST /api/v1/groceries/products
export const createProduct = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const data = req.validated.body;
  const userId = req.user.sub;
  const brand = data.brand || null;

  await upsertUser(req.user);
  await assertNoUnbrandedTwin({ userId, name: data.product_name, brand });

  const { rows } = await query(
    `
      INSERT INTO f_wallet.grocery_products (
        product_id, user_id, product_name, brand, unit_kind, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${PRODUCT.columns}
    `,
    [
      randomUUID(),
      userId,
      data.product_name,
      brand,
      data.unit_kind,
      data.notes || null,
    ],
  );

  ok(res, { product: rows[0] }, 201);
});

// PATCH /api/v1/groceries/products/:productId
export const updateProduct = conflictOnDuplicate(CONFLICT, async (req, res) => {
  const { productId } = req.validated.params;
  const userId = req.user.sub;
  const pick = pickUpdate(req.validated.body);

  const product = await findRecord(PRODUCT, userId, productId);
  const name = pick("product_name", product.product_name);
  const brand = pick("brand", product.brand) || null;
  const unitKind = pick("unit_kind", product.unit_kind);

  await assertNoUnbrandedTwin({ userId, name, brand, exceptId: productId });

  if (unitKind !== product.unit_kind) {
    await assertPricesFit(userId, productId, unitKind);
  }

  const { rows } = await query(
    `
      UPDATE f_wallet.grocery_products
      SET
        product_name = $3,
        brand = $4,
        unit_kind = $5,
        notes = $6,
        updated_at = DEFAULT
      WHERE product_id = $1 AND user_id = $2
      RETURNING ${PRODUCT.columns}
    `,
    [
      productId,
      userId,
      name,
      brand,
      unitKind,
      pick("notes", product.notes) || null,
    ],
  );

  ok(res, { product: rows[0] });
});

// DELETE /api/v1/groceries/products/:productId, and its /restore and /permanent
export const {
  archive: archiveProduct,
  restore: restoreProduct,
  deleteForever: deleteProductForever,
} = archiveHandlers(PRODUCT, "productId");
