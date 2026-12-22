// The rules shared with the server, plus the check forms run before sending.
export * from "../../../shared/validation.js";

// The first problem with a request body, as text for the user; undefined when
// it is valid.
export const firstError = (schema, body) =>
  schema.safeParse(body).error?.issues[0].message;
