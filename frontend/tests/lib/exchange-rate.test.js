import { expect, test } from "vitest";

import { convertCents, rateBetween } from "@/lib/exchange-rate";

test("converts cents and rounds to the nearest one", () => {
  expect(convertCents(5000, "1.3654")).toBe(6827);
  expect(convertCents(100, "1.005")).toBe(101);
  expect(convertCents(100, " 2. ")).toBe(200);
});

test("refuses what isn't a rate", () => {
  for (const rate of ["", "0", "0.00", "-1", "1,3", "abc"]) {
    expect(convertCents(100, rate), rate).toBeNull();
  }
  expect(convertCents(Number.MAX_SAFE_INTEGER, "2")).toBeNull();
});

test("finds the rate of a saved transfer, exact to the cent", () => {
  expect(rateBetween(10000, 9200)).toBe("0.92");
  expect(rateBetween(5000, 5000)).toBe("1");
  for (const [sent, received] of [
    [3, 7],
    [123456789, 98765432],
    [100000000000, 7],
  ]) {
    expect(convertCents(sent, rateBetween(sent, received))).toBe(received);
  }
});
