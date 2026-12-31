import env from "../config/env.js";
import { createError } from "../utils/http-error.js";
import {
  TOKEN_PREFIX,
  findTokenByValue,
  touchToken,
} from "../modules/api-tokens/api-tokens.service.js";

// The app runs on its owner's computer without a sign-in, so every request is
// that user (config/env.js). app.js refuses requests from other websites.
//
// allowApiToken (only on POST /transactions) also takes a personal API token
// ("Authorization: Bearer fw_..."), for scripts. Those requests carry
// req.user.apiTokenId.

const bearerToken = (req) =>
  /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];

const requireAuth = (req, res, next) => {
  if (bearerToken(req)?.startsWith(TOKEN_PREFIX)) {
    return next(
      createError("API tokens can't be used here.", 401, "token_invalid"),
    );
  }

  req.user = { ...env.user };
  next();
};

// Checks the personal API token when there is one.
export const allowApiToken = async (req, res, next) => {
  const token = bearerToken(req);

  if (!token?.startsWith(TOKEN_PREFIX)) {
    return requireAuth(req, res, next);
  }

  try {
    const found = await findTokenByValue(token);

    if (!found) {
      return next(createError("Invalid API token.", 401, "token_invalid"));
    }
    if (found.status !== "active") {
      return next(
        createError("This API token was revoked.", 401, "token_revoked"),
      );
    }
    if (found.expires_at && new Date(found.expires_at) <= new Date()) {
      return next(
        createError("This API token has expired.", 401, "token_expired"),
      );
    }

    req.user = {
      sub: found.user_id,
      email: found.email,
      apiTokenId: found.api_token_id,
    };

    // Bookkeeping only: a failure here must not fail the request.
    touchToken(found.api_token_id).catch((error) =>
      console.error("[auth] Could not record token use:", error.message),
    );

    next();
  } catch (error) {
    next(error);
  }
};

export default requireAuth;
