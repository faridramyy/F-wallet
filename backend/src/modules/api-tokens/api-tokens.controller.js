import { randomUUID } from "node:crypto";

import { query, transaction } from "../../database/db.js";
import { createError } from "../../utils/http-error.js";
import { ok } from "../../utils/respond.js";
import { upsertUser } from "../users/users.service.js";
import {
  apiTokenColumns,
  generateToken,
  hashToken,
} from "./api-tokens.service.js";

// A user can have at most this many active tokens.
const MAX_ACTIVE_TOKENS = 10;

// GET /api/v1/api-tokens
// Active tokens first, then revoked ones (kept for history), newest first.
export const getApiTokens = async (req, res) => {
  const result = await query(
    `
      SELECT ${apiTokenColumns}
      FROM f_wallet.api_tokens
      WHERE user_id = $1
      ORDER BY (status = 'active') DESC, created_at DESC
    `,
    [req.user.sub],
  );

  ok(res, { api_tokens: result.rows });
};

// POST /api/v1/api-tokens
// The only response that ever contains the token itself.
export const createApiToken = async (req, res) => {
  const { token_name: tokenName, expires_in_days: expiresInDays } =
    req.validated.body;
  const userId = req.user.sub;

  await upsertUser(req.user);

  const active = await query(
    `
      SELECT count(*)::int AS count
      FROM f_wallet.api_tokens
      WHERE user_id = $1
        AND status = 'active'
    `,
    [userId],
  );

  if (active.rows[0].count >= MAX_ACTIVE_TOKENS) {
    throw createError(
      `You can have up to ${MAX_ACTIVE_TOKENS} active tokens. Revoke one first.`,
      409,
      "token_limit",
    );
  }

  const token = generateToken();

  const result = await query(
    `
      INSERT INTO f_wallet.api_tokens (
        api_token_id,
        user_id,
        token_name,
        token_hash,
        token_last_four,
        expires_at
      )
      VALUES (
        $1, $2, $3, $4, $6,
        CASE WHEN $5::int IS NULL THEN NULL
             ELSE now() + make_interval(days => $5::int)
        END
      )
      RETURNING ${apiTokenColumns}
    `,
    [
      randomUUID(),
      userId,
      tokenName,
      hashToken(token),
      expiresInDays,
      // Shown in Settings to tell tokens apart; too short to guess from.
      token.slice(-4),
    ],
  );

  ok(res, { api_token: result.rows[0], token }, 201);
};

// DELETE /api/v1/api-tokens/:apiTokenId/permanent
// Only a token that no longer works. Its transactions stay.
export const deleteApiTokenForever = async (req, res) => {
  const ids = [req.validated.params.apiTokenId, req.user.sub];

  await transaction(async (run) => {
    const found = await run(
      `
        SELECT 1
        FROM f_wallet.api_tokens
        WHERE api_token_id = $1
          AND user_id = $2
          AND (status = 'revoked' OR expires_at <= now())
      `,
      ids,
    );

    if (found.rowCount === 0) {
      throw createError("Revoke the token before deleting it.", 409);
    }

    await run(
      `
        DELETE FROM f_wallet.api_idempotency_keys
        WHERE api_token_id = $1 AND user_id = $2
      `,
      ids,
    );
    await run(
      `DELETE FROM f_wallet.api_tokens WHERE api_token_id = $1 AND user_id = $2`,
      ids,
    );
  });

  ok(res);
};

// DELETE /api/v1/api-tokens/:apiTokenId
// Revokes the token; it stops working at once. The row stays because
// idempotency keys reference it.
export const revokeApiToken = async (req, res) => {
  const result = await query(
    `
      UPDATE f_wallet.api_tokens
      SET
        status = 'revoked',
        revoked_at = now(),
        updated_at = DEFAULT
      WHERE api_token_id = $1
        AND user_id = $2
        AND status = 'active'
      RETURNING ${apiTokenColumns}
    `,
    [req.validated.params.apiTokenId, req.user.sub],
  );

  if (result.rowCount === 0) {
    throw createError("Active token not found.", 404);
  }

  ok(res, { api_token: result.rows[0] });
};
