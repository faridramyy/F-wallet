import { query } from "../../database/db.js";

// Where each kind of record in the log lives. `extra` adds what belongs to the
// record but is stored in another table.
const RECORDS = {
  account: { table: "accounts", id: "account_id" },
  category: { table: "categories", id: "category_id" },
  budget: {
    table: "budgets",
    id: "budget_id",
    extra: `'category_limits', (
      SELECT jsonb_object_agg(c.category_id, c.allocated_cents)
      FROM f_wallet.budget_categories c
      WHERE c.user_id = r.user_id AND c.budget_id = r.budget_id
    )`,
  },
  transaction: {
    table: "transactions",
    id: "transaction_id",
    extra: `'account_ids', (
      SELECT jsonb_agg(e.account_id ORDER BY e.entry_role)
      FROM f_wallet.transaction_entries e
      WHERE e.user_id = r.user_id AND e.transaction_id = r.transaction_id
    )`,
  },
  "recurring transaction": {
    table: "recurring_rules",
    id: "recurring_rule_id",
  },
  settings: { table: "user_settings", id: "user_id" },
  store: { table: "grocery_stores", id: "store_id" },
  product: { table: "grocery_products", id: "product_id" },
  price: { table: "grocery_prices", id: "price_id" },
};

// The record as it is now, to compare before and after an update.
export const readRecord = async (entityType, entityId, userId) => {
  const source = RECORDS[entityType];
  if (!source) return null;

  const { rows } = await query(
    `
      SELECT to_jsonb(r) || jsonb_build_object(${source.extra ?? ""}) AS record
      FROM f_wallet.${source.table} r
      WHERE r.user_id = $1 AND r.${source.id}::text = $2
    `,
    [userId, entityId],
  );

  return rows[0]?.record ?? null;
};

// The names of the fields that differ, never their values.
export const changedFields = (before, after) => {
  if (!before || !after) return [];

  return Object.keys(after).filter(
    (key) =>
      key !== "updated_at" &&
      JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
};

// The last 100 changes. `details` says which record it was. It is read from the
// record itself and not stored in the log, so it is gone once the record is.
export const fetchActivity = async (userId) => {
  const { rows } = await query(
    `
      SELECT
        l.audit_log_id,
        l.entity_type,
        l.action,
        l.new_values,
        l.created_at,
        token.token_name,
        CASE
          WHEN t.transaction_id IS NOT NULL THEN jsonb_build_object(
            'transaction_type', t.transaction_type,
            'description', t.description,
            'merchant', COALESCE(
              t.merchant, original.description, original.merchant
            ),
            'category_name', t_category.category_name,
            'account_name', (
              SELECT string_agg(
                a.account_name, ' → ' ORDER BY e.entry_role DESC
              )
              FROM f_wallet.transaction_entries e
              JOIN f_wallet.accounts a
                ON a.user_id = e.user_id AND a.account_id = e.account_id
              WHERE e.user_id = t.user_id
                AND e.transaction_id = t.transaction_id
            ),
            'date', t.transaction_date
          )
          WHEN r.recurring_rule_id IS NOT NULL THEN jsonb_build_object(
            'description', r.description,
            'merchant', r.merchant,
            'category_name', r_category.category_name,
            'account_name', r_account.account_name,
            'frequency', r.frequency
          )
          WHEN b.budget_id IS NOT NULL THEN jsonb_build_object(
            'description', b.name,
            'start_date', b.start_date,
            'end_date', b.end_date
          )
          WHEN p.price_id IS NOT NULL THEN jsonb_build_object(
            'description', product.product_name,
            'store_name', store.store_name,
            'date', p.observed_on
          )
        END AS details
      FROM f_wallet.audit_logs l
      LEFT JOIN f_wallet.api_tokens token
        ON token.user_id = l.user_id
        AND token.api_token_id::text = l.new_values ->> 'token_id'
      LEFT JOIN f_wallet.transactions t
        ON l.entity_type = 'transaction'
        AND t.user_id = l.user_id
        AND t.transaction_id = l.entity_id
      LEFT JOIN f_wallet.transactions original
        ON original.user_id = t.user_id
        AND original.transaction_id = t.original_transaction_id
      LEFT JOIN f_wallet.categories t_category
        ON t_category.user_id = t.user_id
        AND t_category.category_id = t.category_id
      LEFT JOIN f_wallet.recurring_rules r
        ON l.entity_type = 'recurring transaction'
        AND r.user_id = l.user_id
        AND r.recurring_rule_id = l.entity_id
        AND r.status <> 'deleted'
      LEFT JOIN f_wallet.categories r_category
        ON r_category.user_id = r.user_id
        AND r_category.category_id = r.category_id
      LEFT JOIN f_wallet.accounts r_account
        ON r_account.user_id = r.user_id
        AND r_account.account_id = r.account_id
      LEFT JOIN f_wallet.budgets b
        ON l.entity_type = 'budget'
        AND b.user_id = l.user_id
        AND b.budget_id = l.entity_id
      LEFT JOIN f_wallet.grocery_prices p
        ON l.entity_type = 'price'
        AND p.user_id = l.user_id
        AND p.price_id = l.entity_id
      LEFT JOIN f_wallet.grocery_products product
        ON product.user_id = p.user_id
        AND product.product_id = p.product_id
      LEFT JOIN f_wallet.grocery_stores store
        ON store.user_id = p.user_id
        AND store.store_id = p.store_id
      WHERE l.user_id = $1
      ORDER BY l.created_at DESC
      LIMIT 100
    `,
    [userId],
  );

  return rows;
};
