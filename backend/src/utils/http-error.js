// Builds an error the central error handler (middleware/error-handler.js)
// turns into a JSON response:
//
//   throw createError("Account not found.", 404);
//   -> 404 { success: false, message: "Account not found." }
//
// Express passes what an async handler throws on to it. `code` is an optional
// machine-readable reason the client can branch on (e.g. "token_expired");
// `details` is an optional list of field errors.
export const createError = (message, statusCode, code, details) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  if (details) error.details = details;
  return error;
};

// Wraps a handler whose writes can hit a unique constraint: Postgres code
// 23505 becomes a 409 with `message` instead of a 500.
export const conflictOnDuplicate = (message, handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    throw error.code === "23505" ? createError(message, 409) : error;
  }
};
