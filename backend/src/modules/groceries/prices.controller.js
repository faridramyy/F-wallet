import { randomUUID } from "node:crypto";

import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { PRICE, findRecord, notFound } from "./groceries.service.js";
import { UNIT_KINDS, unitKindOf } from "../../../../shared/validation.js";

// Checks that the product and store exist, are active, and that the package
// unit suits the product (no "kg" for a product counted in items).
const assertPriceTargets = async ({
  userId,
  productId,
  storeId,
  packageUnit,
}) => {
  const [product, store] = await Promise.all([
    query(
      `
        SELECT unit_kind
        FROM f_wallet.grocery_products
        WHERE product_id = $1 AND user_id = $2 AND is_archived = FALSE
      `,
      [productId, userId],
    ),
    query(
      `
        SELECT 1
        FROM f_wallet.grocery_stores
        WHERE store_id = $1 AND user_id = $2 AND is_archived = FALSE
      `,
      [storeId, userId],
    ),
  ]);

  if (product.rowCount === 0) {
    throw createError("Product not found.", 404);
  }

  if (store.rowCount === 0) {
    throw createError("Store not found.", 404);
  }

  const unitKind = product.rows[0].unit_kind;

  if (unitKindOf(packageUnit) !== unitKind) {
    throw createError(
      `This product is measured by ${unitKind}; use ${UNIT_KINDS[unitKind].join(", ")}.`,
      400,
    );
  }
};

// POST /api/v1/groceries/prices
export const createPrice = async (req, res) => {
  const data = req.validated.body;
  const userId = req.user.sub;

  await assertPriceTargets({
    userId,
    productId: data.product_id,
    storeId: data.store_id,
    packageUnit: data.package_unit,
  });

  const { rows } = await query(
    `
      INSERT INTO f_wallet.grocery_prices (
        price_id, user_id, product_id, store_id, price_cents,
        package_quantity, package_unit, is_sale, observed_on, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING ${PRICE.columns}
    `,
    [
      randomUUID(),
      userId,
      data.product_id,
      data.store_id,
      data.price_cents,
      data.package_quantity,
      data.package_unit,
      data.is_sale ?? false,
      data.observed_on,
      data.notes || null,
    ],
  );

  ok(res, { price: rows[0] }, 201);
};

// PATCH /api/v1/groceries/prices/:priceId
export const updatePrice = async (req, res) => {
  const { priceId } = req.validated.params;
  const userId = req.user.sub;
  const updates = req.validated.body;
  const pick = pickUpdate(updates);

  const price = await findRecord(PRICE, userId, priceId);
  const productId = pick("product_id", price.product_id);
  const storeId = pick("store_id", price.store_id);
  const packageUnit = pick("package_unit", price.package_unit);

  // Re-check only when what the check covers changed, so a price for a
  // product that was archived later can still have its notes fixed.
  if (
    updates.product_id !== undefined ||
    updates.store_id !== undefined ||
    updates.package_unit !== undefined
  ) {
    await assertPriceTargets({ userId, productId, storeId, packageUnit });
  }

  const { rows } = await query(
    `
      UPDATE f_wallet.grocery_prices
      SET
        product_id = $3,
        store_id = $4,
        price_cents = $5,
        package_quantity = $6,
        package_unit = $7,
        is_sale = $8,
        observed_on = $9,
        notes = $10,
        updated_at = DEFAULT
      WHERE price_id = $1 AND user_id = $2
      RETURNING ${PRICE.columns}
    `,
    [
      priceId,
      userId,
      productId,
      storeId,
      pick("price_cents", price.price_cents),
      pick("package_quantity", price.package_quantity),
      packageUnit,
      pick("is_sale", price.is_sale),
      pick("observed_on", price.observed_on),
      pick("notes", price.notes) || null,
    ],
  );

  ok(res, { price: rows[0] });
};

// DELETE /api/v1/groceries/prices/:priceId
// A price is a single log entry, so it is deleted outright.
export const deletePrice = async (req, res) => {
  const { rowCount } = await query(
    `DELETE FROM f_wallet.grocery_prices WHERE price_id = $1 AND user_id = $2`,
    [req.validated.params.priceId, req.user.sub],
  );

  if (rowCount === 0) throw notFound(PRICE);

  ok(res);
};
