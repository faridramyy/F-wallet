import { query } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";

export const categoryColumns = `
  category_id,
  category_name,
  category_type,
  parent_category_id,
  default_account_id,
  display_order,
  is_archived,
  archived_at,
  notes,
  created_at,
  updated_at
`;

const selectCategories = async (userId, archived) => {
  const { rows } = await query(
    `
      SELECT ${categoryColumns}
      FROM f_wallet.categories
      WHERE user_id = $1 AND is_archived = $2
      ORDER BY ${archived ? "archived_at DESC" : "display_order ASC"}, category_name ASC
    `,
    [userId, archived],
  );
  return rows;
};

export const fetchCategories = (userId) => selectCategories(userId, false);

export const fetchArchivedCategories = (userId) =>
  selectCategories(userId, true);

// One category, active or archived, or undefined.
export const findCategory = async (run, userId, categoryId) => {
  const { rows } = await run(
    `
      SELECT ${categoryColumns}
      FROM f_wallet.categories
      WHERE category_id = $1 AND user_id = $2
    `,
    [categoryId, userId],
  );
  return rows[0];
};

// Checks that a transaction of this type can use the category.
export const assertCategoryUsable = async (run, userId, categoryId, type) => {
  const category = await findCategory(run, userId, categoryId);

  if (!category) throw createError("Category not found.", 404);

  if (category.is_archived) {
    throw createError("An archived category cannot be used.", 400);
  }

  if (category.category_type !== type) {
    throw createError(
      `An ${category.category_type} category cannot be used for ${type} transactions.`,
      400,
    );
  }
};
