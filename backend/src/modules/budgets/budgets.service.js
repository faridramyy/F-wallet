import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";

// Budgets with their category limits: all of them, or one.
const selectBudgets = async (run, userId, budgetId = null) => {
  const { rows } = await run(
    `
      SELECT
        b.budget_id,
        b.start_date::text AS start_date,
        b.end_date::text AS end_date,
        b.name,
        COALESCE(b.resets_monthly, FALSE) AS resets_monthly,
        b.created_at,
        b.updated_at,
        bc.budget_category_id,
        bc.category_id,
        bc.allocated_cents,
        c.category_name,
        c.category_type,
        c.is_archived AS category_is_archived
      FROM f_wallet.budgets b
      LEFT JOIN f_wallet.budget_categories bc
        ON bc.budget_id = b.budget_id
       AND bc.user_id = b.user_id
      LEFT JOIN f_wallet.categories c
        ON c.category_id = bc.category_id
       AND c.user_id = bc.user_id
      WHERE b.user_id = $1
        AND ($2::uuid IS NULL OR b.budget_id = $2::uuid)
      ORDER BY b.start_date DESC, c.category_name ASC
    `,
    [userId, budgetId],
  );

  const budgets = new Map();

  for (const row of rows) {
    if (!budgets.has(row.budget_id)) {
      budgets.set(row.budget_id, {
        budget_id: row.budget_id,
        start_date: row.start_date,
        end_date: row.end_date,
        name: row.name,
        resets_monthly: row.resets_monthly,
        created_at: row.created_at,
        updated_at: row.updated_at,
        allocations: [],
      });
    }

    if (row.budget_category_id !== null) {
      budgets.get(row.budget_id).allocations.push({
        budget_category_id: row.budget_category_id,
        category_id: row.category_id,
        category_name: row.category_name,
        category_type: row.category_type,
        category_is_archived: row.category_is_archived,
        allocated_cents: row.allocated_cents,
      });
    }
  }

  return [...budgets.values()];
};

export const fetchBudgets = (userId) => selectBudgets(query, userId);

export const findBudget = async (run, userId, budgetId) => {
  const [budget] = await selectBudgets(run, userId, budgetId);
  if (!budget) throw createError("Budget not found.", 404);
  return budget;
};
