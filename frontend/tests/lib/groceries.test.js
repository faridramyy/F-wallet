import { expect, test } from "vitest";

import {
  PACKAGE_UNITS,
  cheapestStoreForList,
  defaultUnitForKind,
  formatPackage,
  formatUnitPrice,
  lastStoreId,
  productLabel,
  sameDayPrice,
  startingPackage,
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

test("the list names the store that is cheapest for most products", () => {
  const summaries = summarizePrices([
    price(),
    price({ store_id: "iga", price_cents: "500" }),
    price({ product_id: "eggs" }),
    price({ product_id: "eggs", store_id: "iga", price_cents: "500" }),
    price({ product_id: "rice" }),
    price({ product_id: "rice", store_id: "iga", price_cents: "900" }),
    price({ product_id: "salt" }),
  ]);

  expect(
    cheapestStoreForList(["milk", "eggs", "rice", "new"], summaries),
  ).toEqual({ storeId: "iga", count: 2 });
  // Only ever seen in one store: nothing to compare.
  expect(cheapestStoreForList(["salt"], summaries)).toBeNull();
});

test("a new price starts from the last store and its package", () => {
  const prices = [
    price({ package_quantity: "2.000", created_at: "2026-06-03T10:00:00Z" }),
    price({ store_id: "iga", created_at: "2026-06-02T10:00:00Z" }),
  ];
  const stores = [{ store_id: "metro" }, { store_id: "iga" }];
  const milk = { product_id: "milk", unit_kind: "volume" };

  expect(lastStoreId(prices, stores)).toBe("metro");
  expect(lastStoreId(prices, [{ store_id: "iga" }])).toBe("iga");
  expect(lastStoreId([], stores)).toBe("");
  expect(startingPackage(milk, prices, "metro").package_quantity).toBe("2");
  expect(startingPackage(milk, prices, "iga").package_quantity).toBe("4");
  expect(startingPackage(milk, [], "iga")).toEqual({
    package_quantity: "1",
    package_unit: "l",
  });
});

test("only the same package, store and day is the same price", () => {
  const logged = price();
  const body = { ...logged, price_cents: 700, package_quantity: 4 };

  expect(sameDayPrice([logged], body)).toBe(logged);
  expect(sameDayPrice([logged], { ...body, package_quantity: 2 })).toBe(
    undefined,
  );
  expect(sameDayPrice([logged], { ...body, is_sale: true })).toBe(undefined);
});
