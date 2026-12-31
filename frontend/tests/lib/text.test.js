import { expect, test } from "vitest";

import { capitalize, plural } from "@/lib/text";

test("writes counts and capitals", () => {
  expect(plural(1, "budget")).toBe("1 budget");
  expect(plural(0, "budget")).toBe("0 budgets");
  expect(plural(2, "category", "categories")).toBe("2 categories");
  expect(capitalize("api token")).toBe("Api token");
});
