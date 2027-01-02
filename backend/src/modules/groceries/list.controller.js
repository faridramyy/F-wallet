import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { PRODUCT, listColumns, notFound } from "./groceries.service.js";

// PUT /api/v1/groceries/list/:productId
// Puts a product on the shopping list, or ticks or unticks it there. Sending
// the same request again changes nothing.
export const saveListItem = async (req, res) => {
  const { productId } = req.validated.params;
  const { is_checked: isChecked, price_id: priceId } = req.validated.body;
  const userId = req.user.sub;

  const product = await query(
    `
      SELECT 1
      FROM f_wallet.grocery_products
      WHERE product_id = $1 AND user_id = $2 AND is_archived = FALSE
    `,
    [productId, userId],
  );
  if (product.rowCount === 0) throw notFound(PRODUCT);

  if (priceId) {
    const price = await query(
      `
        SELECT 1
        FROM f_wallet.grocery_prices
        WHERE price_id = $1 AND product_id = $2 AND user_id = $3
      `,
      [priceId, productId, userId],
    );
    if (price.rowCount === 0) {
      throw createError("This product has no such price.", 404);
    }
  }

  const { rows } = await query(
    `
      INSERT INTO f_wallet.grocery_list_items (
        user_id, product_id, is_checked, price_id
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id, product_id) DO UPDATE
      SET is_checked = EXCLUDED.is_checked, price_id = EXCLUDED.price_id
      RETURNING ${listColumns}
    `,
    [userId, productId, isChecked, priceId ?? null],
  );

  ok(res, { item: rows[0] });
};

// DELETE /api/v1/groceries/list/:productId
export const removeListItem = async (req, res) => {
  await query(
    `
      DELETE FROM f_wallet.grocery_list_items
      WHERE product_id = $1 AND user_id = $2
    `,
    [req.validated.params.productId, req.user.sub],
  );

  ok(res);
};

// DELETE /api/v1/groceries/list/checked
// Takes the ticked products off the list. Their prices stay in the log.
export const clearCheckedItems = async (req, res) => {
  await query(
    `
      DELETE FROM f_wallet.grocery_list_items
      WHERE user_id = $1 AND is_checked = TRUE
    `,
    [req.user.sub],
  );

  ok(res);
};
