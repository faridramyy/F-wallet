import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import {
  nextDisplayOrder,
  saveDisplayOrder,
} from "../../database/display-order.js";
import { conflictOnDuplicate, createError } from "../../utils/http-error.js";
import { pickUpdate } from "../../utils/patch.js";
import { ok } from "../../utils/respond.js";
import { setClause } from "../../utils/sql.js";
import { assertAccountUsable } from "../accounts/accounts.service.js";
import { upsertUser } from "../users/users.service.js";
import {
  categoryColumns,
  fetchArchivedCategories,
  fetchCategories,
  findCategory,
} from "./categories.service.js";

const CONFLICT = "A category with this name already exists.";

const findActive = async (run, userId, categoryId) => {
  const category = await findCategory(run, userId, categoryId);
  if (!category || category.is_archived) {
    throw createError("Category not found.", 404);
  }
  return category;
};

// Checks a category's parent and default account.
const assertReferencesUsable = async (
  run,
  userId,
  { categoryId = null, type, parentId, defaultAccountId },
) => {
  // Walk up the parents, so a category never ends up inside itself.
  const visited = new Set();
  let currentId = parentId;

  while (currentId) {
    if (currentId === categoryId) {
      throw createError(
        "A category cannot be its own parent or descendant.",
        400,
      );
    }

    if (visited.has(currentId)) {
      throw createError(
        "The existing category hierarchy contains a circular relationship.",
        400,
      );
    }

    visited.add(currentId);

    const parent = await findCategory(run, userId, currentId);

    if (!parent) throw createError("Parent category not found.", 404);

    if (parent.is_archived) {
      throw createError(
        "An archived category cannot be used as a parent.",
        400,
      );
    }

    if (parent.category_type !== type) {
      throw createError(
        "A subcategory must have the same type as its parent.",
        400,
      );
    }

    currentId = parent.parent_category_id;
  }

  if (defaultAccountId) {
    await assertAccountUsable(run, userId, defaultAccountId, "Default account");
  }
};

// GET /api/v1/categories
export const getCategories = async (req, res) =>
  ok(res, { categories: await fetchCategories(req.user.sub) });

// GET /api/v1/categories/archived
export const getArchivedCategories = async (req, res) =>
  ok(res, { categories: await fetchArchivedCategories(req.user.sub) });

// GET /api/v1/categories/:categoryId
export const getCategory = async (req, res) =>
  ok(res, {
    category: await findActive(
      query,
      req.user.sub,
      req.validated.params.categoryId,
    ),
  });

// POST /api/v1/categories
export const createCategory = conflictOnDuplicate(
  CONFLICT,
  async (req, res) => {
    const data = req.validated.body;
    const userId = req.user.sub;

    await upsertUser(req.user);

    const { rows } = await transaction(async (run) => {
      await assertReferencesUsable(run, userId, {
        type: data.category_type,
        parentId: data.parent_category_id,
        defaultAccountId: data.default_account_id,
      });

      return run(
        `
          INSERT INTO f_wallet.categories (
            category_id,
            user_id,
            category_name,
            category_type,
            parent_category_id,
            default_account_id,
            display_order,
            notes
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING ${categoryColumns}
        `,
        [
          randomUUID(),
          userId,
          data.category_name,
          data.category_type,
          data.parent_category_id ?? null,
          data.default_account_id ?? null,
          await nextDisplayOrder(run, "categories", userId),
          data.notes ?? null,
        ],
      );
    });

    ok(res, { category: rows[0] }, 201);
  },
);

// PATCH /api/v1/categories/order
export const reorderCategories = async (req, res) => {
  const userId = req.user.sub;

  await transaction((run) =>
    saveDisplayOrder(
      run,
      { table: "categories", idColumn: "category_id", noun: "category" },
      userId,
      req.validated.body.category_ids,
    ),
  );

  ok(res, { categories: await fetchCategories(userId) });
};

// PATCH /api/v1/categories/:categoryId
export const updateCategory = conflictOnDuplicate(
  CONFLICT,
  async (req, res) => {
    const { categoryId } = req.validated.params;
    const updates = req.validated.body;
    const userId = req.user.sub;
    const pick = pickUpdate(updates);

    const { rows } = await transaction(async (run) => {
      const existing = await findActive(run, userId, categoryId);
      const type = pick("category_type", existing.category_type);

      await assertReferencesUsable(run, userId, {
        categoryId,
        type,
        parentId: pick("parent_category_id", existing.parent_category_id),
        defaultAccountId: pick(
          "default_account_id",
          existing.default_account_id,
        ),
      });

      // A category's type cannot change if it would invalidate its children.
      if (type !== existing.category_type) {
        const children = await run(
          `
            SELECT 1
            FROM f_wallet.categories
            WHERE user_id = $1
              AND parent_category_id = $2
              AND category_type <> $3
          `,
          [userId, categoryId, type],
        );

        if (children.rowCount > 0) {
          throw createError(
            "Cannot change category type while its children have a different type.",
            400,
          );
        }
      }

      const { set, values } = setClause(updates, 3);
      return run(
        `
          UPDATE f_wallet.categories
          SET ${set}
          WHERE category_id = $1 AND user_id = $2
          RETURNING ${categoryColumns}
        `,
        [categoryId, userId, ...values],
      );
    });

    ok(res, { category: rows[0] });
  },
);

// DELETE /api/v1/categories/:categoryId
export const archiveCategory = async (req, res) => {
  const { categoryId } = req.validated.params;
  const userId = req.user.sub;

  const { rows } = await transaction(async (run) => {
    await findActive(run, userId, categoryId);

    const children = await run(
      `
        SELECT 1
        FROM f_wallet.categories
        WHERE user_id = $1 AND parent_category_id = $2 AND is_archived = FALSE
      `,
      [userId, categoryId],
    );

    if (children.rowCount > 0) {
      throw createError(
        "Archive or reassign active subcategories before archiving this category.",
        409,
      );
    }

    return run(
      `
        UPDATE f_wallet.categories
        SET is_archived = TRUE, archived_at = NOW(), updated_at = DEFAULT
        WHERE category_id = $1 AND user_id = $2
        RETURNING ${categoryColumns}
      `,
      [categoryId, userId],
    );
  });

  ok(res, { category: rows[0] });
};

// POST /api/v1/categories/:categoryId/restore
export const restoreCategory = conflictOnDuplicate(
  CONFLICT,
  async (req, res) => {
    const { categoryId } = req.validated.params;
    const userId = req.user.sub;

    const { rows } = await transaction(async (run) => {
      const category = await findCategory(run, userId, categoryId);
      if (!category?.is_archived) {
        throw createError("Archived category not found.", 404);
      }

      if (category.parent_category_id) {
        const parent = await findCategory(
          run,
          userId,
          category.parent_category_id,
        );

        if (
          !parent ||
          parent.is_archived ||
          parent.category_type !== category.category_type
        ) {
          throw createError(
            "Restore the parent category before restoring this subcategory.",
            409,
          );
        }
      }

      return run(
        `
          UPDATE f_wallet.categories
          SET is_archived = FALSE, archived_at = NULL, updated_at = DEFAULT
          WHERE category_id = $1 AND user_id = $2
          RETURNING ${categoryColumns}
        `,
        [categoryId, userId],
      );
    });

    ok(res, { category: rows[0] });
  },
);

// DELETE /api/v1/categories/:categoryId/permanent
// Only an archived category. Its transactions stay, without a category.
export const deleteCategoryForever = async (req, res) => {
  const { categoryId } = req.validated.params;
  const userId = req.user.sub;

  await transaction(async (run) => {
    const ids = [userId, categoryId];

    const category = await findCategory(run, userId, categoryId);
    if (!category?.is_archived) {
      throw createError("Archived category not found.", 404);
    }

    // A recurring transaction can't exist without a category.
    const rules = await run(
      `
        SELECT 1
        FROM f_wallet.recurring_rules
        WHERE user_id = $1 AND category_id = $2
        LIMIT 1
      `,
      ids,
    );

    if (rules.rowCount > 0) {
      throw createError(
        "A recurring transaction uses this category. Change or delete it first.",
        409,
      );
    }

    await run(
      `
        UPDATE f_wallet.transactions
        SET category_id = NULL, updated_at = DEFAULT
        WHERE user_id = $1 AND category_id = $2
      `,
      ids,
    );
    await run(
      `
        DELETE FROM f_wallet.budget_categories
        WHERE user_id = $1 AND category_id = $2
      `,
      ids,
    );
    await run(
      `
        UPDATE f_wallet.categories
        SET parent_category_id = NULL, updated_at = DEFAULT
        WHERE user_id = $1 AND parent_category_id = $2
      `,
      ids,
    );
    await run(
      `DELETE FROM f_wallet.categories WHERE user_id = $1 AND category_id = $2`,
      ids,
    );
  });

  ok(res);
};
