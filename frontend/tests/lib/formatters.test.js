import { expect, test } from "vitest";

import {
  centsToInput,
  currencySymbol,
  dollarsToCents,
  formatCents,
  formatMonthYear,
  getTransactionTitle,
} from "@/lib/formatters";
import { transaction } from "../helpers/data";

test("typed amounts become exact cents", () => {
  expect(dollarsToCents("1.005")).toBeNull();
  expect(dollarsToCents("19.99")).toBe(1999);
  expect(dollarsToCents(" 5 ")).toBe(500);
  expect(dollarsToCents("5.")).toBe(500);
  expect(dollarsToCents("0.1")).toBe(10);
  expect(dollarsToCents("1234567.89")).toBe(123456789);
});

test("refuses what isn't an amount", () => {
  for (const text of ["", "abc", "-5", "1,50", "1e3", "99999999999999999"]) {
    expect(dollarsToCents(text), text).toBeNull();
  }
});

test("cents become text for an input", () => {
  expect(centsToInput("1999")).toBe("19.99");
  expect(centsToInput(-5)).toBe("-0.05");
  expect(centsToInput(null)).toBe("0.00");
  expect(centsToInput("x")).toBe("0.00");
});

test("shows money in its currency", () => {
  expect(formatCents("123456", "CAD")).toBe("$1,234.56");
  expect(formatCents(null, "CAD")).toBe("$0.00");
  expect(currencySymbol("CAD")).toBe("$");
  expect(formatMonthYear(2026, 6)).toBe("June 2026");
});

test("a transaction's title: description, merchant, category, type", () => {
  const title = (fields) => getTransactionTitle(transaction(fields));

  expect(title({ description: "Lunch" })).toBe("Lunch");
  expect(title({})).toBe("Metro");
  expect(title({ merchant: null })).toBe("Food");
  expect(title({ merchant: null, category_name: null })).toBe("Transaction");
  expect(title({ transaction_type: "transfer" })).toBe("Transfer");
  expect(title({ transaction_type: "refund", original_title: "Shoes" })).toBe(
    "Refund · Shoes",
  );
});
