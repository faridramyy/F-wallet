import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";

const storeColumns = `
  store_id,
  store_name,
  location,
  notes,
  is_archived,
  archived_at,
  created_at,
  updated_at
`;

const productColumns = `
  product_id,
  product_name,
  brand,
  unit_kind,
  notes,
  is_archived,
  archived_at,
  created_at,
  updated_at
`;

const priceColumns = `
  price_id,
  product_id,
  store_id,
  price_cents,
  package_quantity,
  package_unit,
  is_sale,
  observed_on::text AS observed_on,
  notes,
  created_at,
  updated_at
`;

export const listColumns = `
  product_id,
  is_checked,
  price_id,
  created_at
`;

// The three kinds of record: where each is stored and what it is called.
export const STORE = {
  table: "grocery_stores",
  idColumn: "store_id",
  columns: storeColumns,
  noun: "store",
};

export const PRODUCT = {
  table: "grocery_products",
  idColumn: "product_id",
  columns: productColumns,
  noun: "product",
};

export const PRICE = {
  table: "grocery_prices",
  idColumn: "price_id",
  columns: priceColumns,
  noun: "price",
};

export const notFound = ({ noun }) =>
  createError(`${noun[0].toUpperCase()}${noun.slice(1)} not found.`, 404);

// One record of a kind, active or archived.
export const findRecord = async (kind, userId, id) => {
  const { rows } = await query(
    `
      SELECT ${kind.columns}
      FROM f_wallet.${kind.table}
      WHERE ${kind.idColumn} = $1 AND user_id = $2
    `,
    [id, userId],
  );
  if (!rows[0]) throw notFound(kind);
  return rows[0];
};

// Shared by GET /api/v1/groceries and GET /api/v1/bootstrap.
//
// Everything the Groceries page needs: stores, products (active and
// archived, so old prices still have a name), the whole price log, newest
// first, and the shopping list. The client works out unit and best prices.
export const fetchGroceries = async (userId) => {
  const [stores, products, prices, list] = await Promise.all([
    query(
      `
        SELECT ${storeColumns}
          FROM f_wallet.grocery_stores
          WHERE user_id = $1
          ORDER BY store_name ASC
        `,
      [userId],
    ),
    query(
      `
        SELECT ${productColumns}
          FROM f_wallet.grocery_products
          WHERE user_id = $1
          ORDER BY product_name ASC, brand ASC NULLS FIRST
        `,
      [userId],
    ),
    query(
      `
        SELECT ${priceColumns}
          FROM f_wallet.grocery_prices
          WHERE user_id = $1
          ORDER BY observed_on DESC, created_at DESC
        `,
      [userId],
    ),
    query(
      `
        SELECT ${listColumns}
          FROM f_wallet.grocery_list_items
          WHERE user_id = $1
          ORDER BY created_at ASC
        `,
      [userId],
    ),
  ]);

  return {
    stores: stores.rows,
    products: products.rows,
    prices: prices.rows,
    list: list.rows,
  };
};
