import { expect, test } from "vitest";

import {
  EMPTY_FILTERS,
  UNCATEGORIZED,
  filterTransactions,
  filtersFromAddress,
  hasActiveFilters,
} from "@/lib/transaction-filters";
import { category, transaction } from "../helpers/data";

const categories = [
  category({ category_id: "food" }),
  category({ category_id: "dining", parent_category_id: "food" }),
  category({ category_id: "sushi", parent_category_id: "dining" }),
];
const list = [
  transaction({
    transaction_id: "lunch",
    category_id: "sushi",
    account_id: "bank",
    transaction_date: "2026-06-01",
  }),
  transaction({
    transaction_id: "move",
    transaction_type: "transfer",
    merchant: null,
    category_id: null,
    category_name: null,
    account_id: "bank",
    to_account_id: "visa",
    transaction_date: "2026-06-05",
  }),
  transaction({
    transaction_id: "cash",
    merchant: "Kiosk",
    category_id: null,
    category_name: null,
    account_id: "wallet",
    transaction_date: "2026-06-10",
  }),
];
const found = (filters) =>
  filterTransactions(list, { ...EMPTY_FILTERS, ...filters }, categories).map(
    (t) => t.transaction_id,
  );

test("no filters show everything", () => {
  expect(found({})).toEqual(["lunch", "move", "cash"]);
  expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  expect(hasActiveFilters({ ...EMPTY_FILTERS, type: "income" })).toBe(true);
});

test("each filter", () => {
  expect(found({ search: " kiosk " })).toEqual(["cash"]);
  expect(found({ type: "transfer" })).toEqual(["move"]);
  expect(found({ from: "2026-06-05", to: "2026-06-05" })).toEqual(["move"]);
});

test("both sides of a transfer match an account", () => {
  expect(found({ accountId: "visa" })).toEqual(["move"]);
  expect(found({ accountId: "bank" })).toEqual(["lunch", "move"]);
});

test("a category includes every level below it", () => {
  expect(found({ categoryId: "food" })).toEqual(["lunch"]);
  expect(found({ categoryId: UNCATEGORIZED })).toEqual(["cash"]);
});

test("a link can ask for a category and a month", () => {
  const from = (address) =>
    filtersFromAddress(new URLSearchParams(address), [], categories);

  expect(from("category=food&month=2028-02")).toEqual({
    ...EMPTY_FILTERS,
    categoryId: "food",
    from: "2028-02-01",
    to: "2028-02-29",
  });
  expect(from("category=gone&month=2026-13")).toEqual(EMPTY_FILTERS);
  expect(from("")).toEqual(EMPTY_FILTERS);
});
