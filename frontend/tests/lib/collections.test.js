import { expect, test } from "vitest";

import { removeById, replaceById } from "@/lib/collections";

const list = [{ id: 1 }, { id: 2 }];

test("replaces and removes by id without changing the list", () => {
  expect(replaceById(list, "id", { id: 2, name: "new" })).toEqual([
    { id: 1 },
    { id: 2, name: "new" },
  ]);
  expect(removeById(list, "id", 1)).toEqual([{ id: 2 }]);
  expect(list).toEqual([{ id: 1 }, { id: 2 }]);
});
