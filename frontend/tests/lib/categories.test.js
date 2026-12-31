import { expect, test } from "vitest";

import {
  buildCategoryTree,
  flattenCategoryTree,
  moveWithinParent,
  rollUpBudgetUsage,
} from "@/lib/categories";
import { category } from "../helpers/data";

const make = (category_id, parent_category_id = null, display_order = 0) =>
  category({
    category_id,
    category_name: category_id,
    parent_category_id,
    display_order,
  });
const ids = (nodes) => flattenCategoryTree(nodes).map((c) => c.category_id);

const list = [
  make("food", null, 1),
  make("dining", "food", 3),
  make("groceries", "food", 2),
  make("car", null, 0),
];

test("sub-categories follow their parent, in display order", () => {
  expect(ids(buildCategoryTree(list, "expense"))).toEqual([
    "car",
    "food",
    "groceries",
    "dining",
  ]);
  expect(buildCategoryTree(list, "income")).toEqual([]);
});

test("a category with a missing parent or a loop is still shown", () => {
  expect(ids(buildCategoryTree([make("a", "gone")], "expense"))).toEqual(["a"]);
  expect(
    ids(buildCategoryTree([make("a", "b"), make("b", "a")], "expense")).sort(),
  ).toEqual(["a", "b"]);
});

test("moving reorders siblings only", () => {
  const tree = buildCategoryTree(list, "expense");

  expect(ids(moveWithinParent(tree, "food", 0, 1))).toEqual([
    "car",
    "food",
    "dining",
    "groceries",
  ]);
  expect(ids(moveWithinParent(tree, null, 0, 1))[0]).toBe("food");
  expect(ids(tree)[0]).toBe("car");
});

test("a parent's budget use includes its sub-categories", () => {
  const usage = rollUpBudgetUsage(
    buildCategoryTree(list, "expense"),
    { food: 1, dining: 10 },
    { groceries: 100 },
  );

  expect(usage.get("food")).toEqual({ spentCents: 11, limitCents: 100 });
  expect(usage.get("dining")).toEqual({ spentCents: 10, limitCents: 0 });
});
