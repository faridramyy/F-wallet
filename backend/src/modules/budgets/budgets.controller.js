import { randomUUID } from "node:crypto";
import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { upsertUser } from "../users/users.service.js";

const budgetColumns = `
  budget_id,
  start_date::text AS start_date,
  end_date::text AS end_date,
  name,
  COALESCE(resets_monthly, FALSE) AS resets_monthly,
  created_at,
  updated_at
`;

// Budgets can't overlap, so every day belongs to at most one budget.
// shortcut: two simultaneous requests could both pass, add a lock if that matters.
const assertNoOverlap = async (userId, startDate, endDate, budgetId = null) => {
  const { rowCount } = await query(
    `
      SELECT 1
      FROM f_wallet.budgets
      WHERE user_id = $1
        AND start_date <= $3::date
        AND end_date >= $2::date
        AND ($4::uuid IS NULL OR budget_id <> $4::uuid)
      LIMIT 1
    `,
    [userId, startDate, endDate, budgetId],
  );

  if (rowCount > 0) {
    throw createError(
      "Another budget already covers some of these dates.",
      409,
    );
  }
};

const getBudgetWithAllocations = async (client, userId, budgetId) => {
  const result = await client.query(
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
      WHERE b.budget_id = $1
        AND b.user_id = $2
      ORDER BY c.category_name ASC
    `,
    [budgetId, userId],
  );

  if (result.rowCount === 0) {
    return null;
  }

  const firstRow = result.rows[0];

  const allocations = result.rows
    .filter((row) => row.budget_category_id !== null)
    .map((row) => ({
      budget_category_id: row.budget_category_id,
      category_id: row.category_id,
      category_name: row.category_name,
      category_type: row.category_type,
      category_is_archived: row.category_is_archived,
      allocated_cents: row.allocated_cents,
    }));

  return {
    budget_id: firstRow.budget_id,
    start_date: firstRow.start_date,
    end_date: firstRow.end_date,
    name: firstRow.name,
    resets_monthly: firstRow.resets_monthly,
    created_at: firstRow.created_at,
    updated_at: firstRow.updated_at,
    allocations,
  };
};

// Shared by GET /api/v1/budgets and GET /api/v1/bootstrap.
// Returns every budget (optionally only those touching one year) with its allocations.
export const fetchBudgets = async (userId, year) => {
  const params = [userId];
  let yearCondition = "";

  if (year !== undefined) {
    params.push(`${year}-01-01`, `${year}-12-31`);
    yearCondition = "AND b.end_date >= $2::date AND b.start_date <= $3::date";
  }

  const result = await query(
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
        ${yearCondition}
      ORDER BY
        b.start_date DESC,
        c.category_name ASC
    `,
    params,
  );

  const budgetsMap = new Map();

  for (const row of result.rows) {
    if (!budgetsMap.has(row.budget_id)) {
      budgetsMap.set(row.budget_id, {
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
      budgetsMap.get(row.budget_id).allocations.push({
        budget_category_id: row.budget_category_id,
        category_id: row.category_id,
        category_name: row.category_name,
        category_type: row.category_type,
        category_is_archived: row.category_is_archived,
        allocated_cents: row.allocated_cents,
      });
    }
  }

  return Array.from(budgetsMap.values());
};

// GET /api/v1/budgets
export const getBudgets = async (req, res, next) => {
  try {
    const { year } = req.validated.query;

    const budgets = await fetchBudgets(req.user.sub, year);

    res.status(200).json({
      success: true,
      data: { budgets },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/budgets/:budgetId
export const getBudget = async (req, res, next) => {
  try {
    const { budgetId } = req.validated.params;

    const budget = await getBudgetWithAllocations(
      { query },
      req.user.sub,
      budgetId,
    );

    if (!budget) {
      return next(createError("Budget not found.", 404));
    }

    res.status(200).json({
      success: true,
      data: { budget },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/budgets
export const createBudget = async (req, res, next) => {
  try {
    const { start_date, end_date, name, resets_monthly } = req.validated.body;

    await upsertUser(req.user);
    await assertNoOverlap(req.user.sub, start_date, end_date);

    const budgetId = randomUUID();

    const result = await query(
      `
        INSERT INTO f_wallet.budgets (
          budget_id,
          user_id,
          start_date,
          end_date,
          name,
          resets_monthly
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${budgetColumns}
      `,
      [
        budgetId,
        req.user.sub,
        start_date,
        end_date,
        name ?? null,
        resets_monthly ?? false,
      ],
    );

    res.status(201).json({
      success: true,
      data: {
        budget: {
          ...result.rows[0],
          allocations: [],
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/budgets/:budgetId
export const updateBudget = async (req, res, next) => {
  try {
    const { budgetId } = req.validated.params;
    const updates = req.validated.body;

    const allowedFields = ["start_date", "end_date", "name", "resets_monthly"];

    if (updates.start_date) {
      await assertNoOverlap(
        req.user.sub,
        updates.start_date,
        updates.end_date,
        budgetId,
      );
    }

    const assignments = [];
    const values = [budgetId, req.user.sub];

    for (const field of allowedFields) {
      if (Object.hasOwn(updates, field)) {
        values.push(updates[field]);
        assignments.push(`${field} = $${values.length}`);
      }
    }

    assignments.push("updated_at = DEFAULT");

    const result = await query(
      `
        UPDATE f_wallet.budgets
        SET ${assignments.join(", ")}
        WHERE budget_id = $1
          AND user_id = $2
        RETURNING ${budgetColumns}
      `,
      values,
    );

    if (result.rowCount === 0) {
      return next(createError("Budget not found.", 404));
    }

    const budget = await getBudgetWithAllocations(
      { query },
      req.user.sub,
      budgetId,
    );

    res.status(200).json({
      success: true,
      data: { budget },
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/v1/budgets/:budgetId/allocations
export const replaceBudgetAllocations = async (req, res, next) => {
  try {
    const { budgetId } = req.validated.params;
    const { allocations } = req.validated.body;

    const budget = await transaction(async (client) => {
      const budgetResult = await client.query(
        `
          SELECT budget_id
          FROM f_wallet.budgets
          WHERE budget_id = $1
            AND user_id = $2
        `,
        [budgetId, req.user.sub],
      );

      if (budgetResult.rowCount === 0) {
        throw createError("Budget not found.", 404);
      }

      if (allocations.length > 0) {
        const categoryIds = allocations.map(
          (allocation) => allocation.category_id,
        );

        const placeholders = categoryIds
          .map((_, index) => `$${index + 2}`)
          .join(", ");

        const categoryResult = await client.query(
          `
            SELECT category_id
            FROM f_wallet.categories
            WHERE user_id = $1
              AND is_archived = FALSE
              AND category_type = 'expense'
              AND category_id IN (${placeholders})
          `,
          [req.user.sub, ...categoryIds],
        );

        if (categoryResult.rowCount !== categoryIds.length) {
          throw createError(
            "One or more categories are invalid, archived, or are not expense categories.",
            400,
          );
        }
      }

      await client.query(
        `
          DELETE FROM f_wallet.budget_categories
          WHERE budget_id = $1
            AND user_id = $2
        `,
        [budgetId, req.user.sub],
      );

      for (const allocation of allocations) {
        await client.query(
          `
            INSERT INTO f_wallet.budget_categories (
              budget_category_id,
              user_id,
              budget_id,
              category_id,
              allocated_cents
            )
            VALUES ($1, $2, $3, $4, $5)
          `,
          [
            randomUUID(),
            req.user.sub,
            budgetId,
            allocation.category_id,
            allocation.allocated_cents,
          ],
        );
      }

      return getBudgetWithAllocations(client, req.user.sub, budgetId);
    });

    res.status(200).json({
      success: true,
      data: { budget },
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/budgets/:budgetId
export const deleteBudget = async (req, res, next) => {
  try {
    const { budgetId } = req.validated.params;

    await transaction(async (client) => {
      const budgetResult = await client.query(
        `
          SELECT budget_id
          FROM f_wallet.budgets
          WHERE budget_id = $1
            AND user_id = $2
        `,
        [budgetId, req.user.sub],
      );

      if (budgetResult.rowCount === 0) {
        throw createError("Budget not found.", 404);
      }

      await client.query(
        `
          DELETE FROM f_wallet.budget_categories
          WHERE budget_id = $1
            AND user_id = $2
        `,
        [budgetId, req.user.sub],
      );

      await client.query(
        `
          DELETE FROM f_wallet.budgets
          WHERE budget_id = $1
            AND user_id = $2
        `,
        [budgetId, req.user.sub],
      );
    });

    res.status(200).json({
      success: true,
      message: "Budget deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
