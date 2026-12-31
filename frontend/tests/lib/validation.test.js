import { expect, test } from "vitest";

import { accountBody, firstError } from "@/lib/validation";

test("gives the first problem as text, or nothing", () => {
  const body = { account_name: "A", account_type: "cash" };

  expect(firstError(accountBody.create, body)).toBeUndefined();
  expect(firstError(accountBody.create, { ...body, account_name: "" })).toBe(
    "Account name is required",
  );
});
