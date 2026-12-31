import { expect, test } from "vitest";

import {
  PACKAGE_UNITS,
  defaultUnitForKind,
  formatPackage,
  formatUnitPrice,
  productLabel,
  summarizePrices,
  unitPriceCents,
  unitsForKind,
} from "@/lib/groceries";

const price = (fields) => ({
  product_id: "milk",
  store_id: "metro",
  price_cents: "600",
  package_quantity: "4",
  package_unit: "l",
  is_sale: false,
  observed_on: "2026-06-01",
  created_at: "2026-06-01T10:00:00Z",
  ...fields,
});

test("different packages compare per litre, kilo or item", () => {
  expect(unitPriceCents(price())).toBe(150);
  expect(
    unitPriceCents(price({ package_quantity: "500", package_unit: "ml" })),
  ).toBeCloseTo(1200);
  expect(
    unitPriceCents(price({ package_quantity: "1", package_unit: "lb" })),
  ).toBeCloseTo(1322.77, 1);
});

test("every unit has a label and a size", () => {
  for (const unit of PACKAGE_UNITS) {
    expect(unit.label, unit.value).toBeTruthy();
    expect(unit.toBase, unit.value).toBeGreaterThan(0);
  }
  for (const kind of ["weight", "volume", "count"]) {
    const values = unitsForKind(kind).map((unit) => unit.value);
    expect(values).toContain(defaultUnitForKind(kind));
  }
});

test("the best price uses each store's latest, sales apart", () => {
  const milk = summarizePrices([
    price({ price_cents: "100", observed_on: "2026-01-01" }),
    price(),
    price({ store_id: "loblaws", price_cents: "560" }),
    price({ store_id: "loblaws", price_cents: "400", is_sale: true }),
  ]).get("milk");

  expect(milk.stores).toHaveLength(2);
  expect(milk.bestRegular).toMatchObject({
    store_id: "loblaws",
    unitCents: 140,
  });
  expect(milk.bestSale).toMatchObject({ unitCents: 100 });
});

test("texts", () => {
  expect(formatPackage(price())).toBe("4 L");
  expect(formatUnitPrice(149.6, "volume", "CAD")).toBe("$1.50 /L");
  expect(productLabel({ product_name: "Milk", brand: "Natrel" })).toBe(
    "Milk · Natrel",
  );
  expect(productLabel(undefined)).toBe("Unknown product");
});
