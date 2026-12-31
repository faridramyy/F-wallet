import { createError } from "../utils/http-error.js";

// The user's own order of accounts and categories (display_order).

// The position after the last one, archived records included.
export const nextDisplayOrder = async (run, table, userId) => {
  const { rows } = await run(
    `
      SELECT COALESCE(MAX(display_order), -1) + 1 AS next_order
      FROM f_wallet.${table}
      WHERE user_id = $1
    `,
    [userId],
  );
  return Number(rows[0].next_order);
};

// Saves a new order. `ids` must be every active record, once each.
export const saveDisplayOrder = async (
  run,
  { table, idColumn, noun },
  userId,
  ids,
) => {
  if (new Set(ids).size !== ids.length) {
    throw createError(`Duplicate ${noun} IDs are not allowed.`, 400);
  }

  const { rows } = await run(
    `
      SELECT ${idColumn} AS id
      FROM f_wallet.${table}
      WHERE user_id = $1 AND is_archived = FALSE
    `,
    [userId],
  );
  const active = new Set(rows.map((row) => row.id));

  if (active.size !== ids.length || !ids.every((id) => active.has(id))) {
    throw createError(
      `The submitted ${noun} list does not match your active ${table}.`,
      400,
    );
  }

  // Move active positions above every used position first (archived records
  // keep theirs). This avoids conflicts with the unique
  // (user_id, display_order) index of accounts while the new order is written.
  await run(
    `
      UPDATE f_wallet.${table}
      SET display_order = display_order + (
        SELECT COALESCE(MAX(display_order), 0) + 1
        FROM f_wallet.${table}
        WHERE user_id = $1
      )
      WHERE user_id = $1 AND is_archived = FALSE
    `,
    [userId],
  );

  for (const [index, id] of ids.entries()) {
    await run(
      `
        UPDATE f_wallet.${table}
        SET display_order = $3, updated_at = DEFAULT
        WHERE ${idColumn} = $1 AND user_id = $2 AND is_archived = FALSE
      `,
      [id, userId, index],
    );
  }
};
