import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { setClause } from "../../utils/sql.js";
import { upsertUser } from "../users/users.service.js";
import { fetchBudgets, findBudget } from "./budgets.service.js";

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

const deleteAllocations = (run, userId, budgetId) =>
  run(
    `DELETE FROM f_wallet.budget_categories WHERE budget_id = $1 AND user_id = $2`,
    [budgetId, userId],
  );

// GET /api/v1/budgets
export const getBudgets = async (req, res) =>
  ok(res, { budgets: await fetchBudgets(req.user.sub) });

// GET /api/v1/budgets/:budgetId
export const getBudget = async (req, res) =>
  ok(res, {
    budget: await findBudget(
      query,
      req.user.sub,
      req.validated.params.budgetId,
    ),
  });

// POST /api/v1/budgets
export const createBudget = async (req, res) => {
  const { start_date, end_date, name, resets_monthly } = req.validated.body;
  const userId = req.user.sub;
  const budgetId = randomUUID();

  await upsertUser(req.user);
  await assertNoOverlap(userId, start_date, end_date);

  await query(
    `
      INSERT INTO f_wallet.budgets (
        budget_id, user_id, start_date, end_date, name, resets_monthly
      )
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      budgetId,
      userId,
      start_date,
      end_date,
      name ?? null,
      resets_monthly ?? false,
    ],
  );

  ok(res, { budget: await findBudget(query, userId, budgetId) }, 201);
};

// PATCH /api/v1/budgets/:budgetId
export const updateBudget = async (req, res) => {
  const { budgetId } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user.sub;

  if (updates.start_date) {
    await assertNoOverlap(
      userId,
      updates.start_date,
      updates.end_date,
      budgetId,
    );
  }

  const { set, values } = setClause(updates, 3);
  await query(
    `UPDATE f_wallet.budgets SET ${set} WHERE budget_id = $1 AND user_id = $2`,
    [budgetId, userId, ...values],
  );

  ok(res, { budget: await findBudget(query, userId, budgetId) });
};

// PUT /api/v1/budgets/:budgetId/allocations
export const replaceBudgetAllocations = async (req, res) => {
  const { budgetId } = req.validated.params;
  const { allocations } = req.validated.body;
  const userId = req.user.sub;

  const budget = await transaction(async (run) => {
    await findBudget(run, userId, budgetId);

    const usable = await run(
      `
        SELECT 1
        FROM f_wallet.categories
        WHERE user_id = $1
          AND is_archived = FALSE
          AND category_type = 'expense'
          AND category_id = ANY ($2::uuid[])
      `,
      [userId, allocations.map((allocation) => allocation.category_id)],
    );

    if (usable.rowCount !== allocations.length) {
      throw createError(
        "One or more categories are invalid, archived, or are not expense categories.",
        400,
      );
    }

    await deleteAllocations(run, userId, budgetId);

    for (const allocation of allocations) {
      await run(
        `
          INSERT INTO f_wallet.budget_categories (
            budget_category_id, user_id, budget_id, category_id, allocated_cents
          )
          VALUES ($1, $2, $3, $4, $5)
        `,
        [
          randomUUID(),
          userId,
          budgetId,
          allocation.category_id,
          allocation.allocated_cents,
        ],
      );
    }

    return findBudget(run, userId, budgetId);
  });

  ok(res, { budget });
};

// DELETE /api/v1/budgets/:budgetId
export const deleteBudget = async (req, res) => {
  const { budgetId } = req.validated.params;
  const userId = req.user.sub;

  await transaction(async (run) => {
    await deleteAllocations(run, userId, budgetId);

    const { rowCount } = await run(
      `DELETE FROM f_wallet.budgets WHERE budget_id = $1 AND user_id = $2`,
      [budgetId, userId],
    );
    if (rowCount === 0) throw createError("Budget not found.", 404);
  });

  ok(res);
};
