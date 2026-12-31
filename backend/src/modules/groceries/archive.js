import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { notFound } from "./groceries.service.js";

// The archive, restore and delete handlers of stores and products.
//
// They are archived first, so their prices keep pointing at something.
// Archived ones can't get new prices, and can be deleted for good together
// with their prices.
//   kind:  STORE or PRODUCT (groceries.service.js)
//   param: the id's name in the address
export const archiveHandlers = (kind, param) => {
  const { table, idColumn, columns, noun } = kind;

  const setArchived = (archived) => async (req, res) => {
    const { rows } = await query(
      `
        UPDATE f_wallet.${table}
        SET
          is_archived = $3,
          archived_at = ${archived ? "NOW()" : "NULL"},
          updated_at = DEFAULT
        WHERE ${idColumn} = $1 AND user_id = $2 AND is_archived <> $3
        RETURNING ${columns}
      `,
      [req.validated.params[param], req.user.sub, archived],
    );

    if (!rows[0]) throw notFound(kind);

    ok(res, { [noun]: rows[0] });
  };

  const deleteForever = async (req, res) => {
    const ids = [req.validated.params[param], req.user.sub];

    await transaction(async (run) => {
      const found = await run(
        `
          SELECT 1
          FROM f_wallet.${table}
          WHERE ${idColumn} = $1 AND user_id = $2 AND is_archived = TRUE
        `,
        ids,
      );

      if (found.rowCount === 0) {
        throw createError(`Archived ${noun} not found.`, 404);
      }

      await run(
        `DELETE FROM f_wallet.grocery_prices WHERE ${idColumn} = $1 AND user_id = $2`,
        ids,
      );
      await run(
        `DELETE FROM f_wallet.${table} WHERE ${idColumn} = $1 AND user_id = $2`,
        ids,
      );
    });

    ok(res);
  };

  return {
    archive: setArchived(true),
    restore: setArchived(false),
    deleteForever,
  };
};
