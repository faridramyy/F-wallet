// Grocery price tracking: units, unit prices and "where is it cheapest".
//
// Each product is measured by weight, volume or count. Its prices are
// compared per kg, per L or per item, so a 4 L jug and a 2 L carton of the
// same milk can be compared directly.

import { dollarsToCents, formatCents } from "./formatters";
import { PACKAGE_UNITS as UNIT_VALUES, unitKindOf } from "./validation";

export const UNIT_KINDS = [
  { value: "weight", label: "Weight", base: "kg", per: "/kg" },
  { value: "volume", label: "Volume", base: "L", per: "/L" },
  { value: "count", label: "Count", base: "item", per: "/item" },
];

// toBase: how many base units (kg, L or items) one of this unit is.
const UNIT_DETAILS = {
  g: { label: "g", toBase: 0.001 },
  kg: { label: "kg", toBase: 1 },
  lb: { label: "lb", toBase: 0.45359237 },
  oz: { label: "oz", toBase: 0.028349523125 },
  ml: { label: "ml", toBase: 0.001 },
  l: { label: "L", toBase: 1 },
  each: { label: "each", toBase: 1 },
};

export const PACKAGE_UNITS = UNIT_VALUES.map((value) => ({
  value,
  kind: unitKindOf(value),
  ...UNIT_DETAILS[value],
}));

export const getUnitKind = (value) =>
  UNIT_KINDS.find((kind) => kind.value === value) ?? UNIT_KINDS[2];

export const getPackageUnit = (value) =>
  PACKAGE_UNITS.find((unit) => unit.value === value) ?? PACKAGE_UNITS[6];

export const unitsForKind = (kind) =>
  PACKAGE_UNITS.filter((unit) => unit.kind === kind);

// The unit a new price starts with for a product of this kind.
export const defaultUnitForKind = (kind) =>
  ({ weight: "kg", volume: "l", count: "each" })[kind] ?? "each";

export const productLabel = (product) =>
  product
    ? [product.product_name, product.brand].filter(Boolean).join(" · ")
    : "Unknown product";

// Cents per kg / L / item, as a (fractional) number.
export function unitPriceCents(price) {
  const quantity = Number(price.package_quantity);
  const unit = getPackageUnit(price.package_unit);

  return Number(price.price_cents) / (quantity * unit.toBase);
}

// The part of a price's request body that PriceFields fills in. price_cents is
// null when the text is not an amount.
export const priceFromForm = (form) => ({
  price_cents: dollarsToCents(form.price),
  package_quantity: Number(form.package_quantity),
  package_unit: form.package_unit,
  is_sale: form.is_sale,
});

// "$4.99 /kg"
export const formatUnitPrice = (cents, kind, currency) =>
  `${formatCents(Math.round(cents), currency)} ${getUnitKind(kind).per}`;

// "2 L", "500 g", "12 each"
export function formatPackage(price) {
  const quantity = Number(price.package_quantity);
  return `${quantity.toLocaleString("en-CA", { maximumFractionDigits: 3 })} ${getPackageUnit(price.package_unit).label}`;
}

// Newest first: by date seen, then by when it was entered.
const isNewer = (a, b) =>
  a.observed_on > b.observed_on ||
  (a.observed_on === b.observed_on && a.created_at > b.created_at);

// For each product: the latest regular price and the latest sale price at
// every store, and the cheapest of each per unit.
//
//   Map<product_id, {
//     stores: [{ store_id, regular?, sale? }],  each price with .unitCents
//     bestRegular?, bestSale?,                  a price with .unitCents
//     lastSeen?,                                newest price of any kind
//   }>
export function summarizePrices(prices) {
  const byProduct = new Map();

  for (const price of prices) {
    let entry = byProduct.get(price.product_id);

    if (!entry) {
      entry = { storeMap: new Map(), lastSeen: null };
      byProduct.set(price.product_id, entry);
    }

    if (!entry.lastSeen || isNewer(price, entry.lastSeen)) {
      entry.lastSeen = price;
    }

    let store = entry.storeMap.get(price.store_id);

    if (!store) {
      store = { store_id: price.store_id };
      entry.storeMap.set(price.store_id, store);
    }

    const slot = price.is_sale ? "sale" : "regular";

    if (!store[slot] || isNewer(price, store[slot])) {
      store[slot] = { ...price, unitCents: unitPriceCents(price) };
    }
  }

  const cheapest = (list) =>
    list.reduce(
      (best, item) =>
        item && (!best || item.unitCents < best.unitCents) ? item : best,
      null,
    );

  const summary = new Map();

  for (const [productId, entry] of byProduct) {
    const stores = [...entry.storeMap.values()];

    summary.set(productId, {
      stores,
      bestRegular: cheapest(stores.map((store) => store.regular)),
      bestSale: cheapest(stores.map((store) => store.sale)),
      lastSeen: entry.lastSeen,
    });
  }

  return summary;
}

// The package a new price starts with: the one last bought in this store, or
// else anywhere. `prices` is newest first.
export function startingPackage(product, prices, storeId) {
  const earlier = prices.filter((p) => p.product_id === product.product_id);
  const last = earlier.find((p) => p.store_id === storeId) ?? earlier[0];

  return {
    package_quantity: last ? String(Number(last.package_quantity)) : "1",
    package_unit: last?.package_unit ?? defaultUnitForKind(product.unit_kind),
  };
}

// Where you most likely are: the store of the price entered last, or the only
// store. "" when neither says it.
export function lastStoreId(prices, stores) {
  const last = prices.reduce(
    (newest, price) =>
      !newest || price.created_at > newest.created_at ? price : newest,
    null,
  );

  if (stores.some((store) => store.store_id === last?.store_id)) {
    return last.store_id;
  }
  return stores.length === 1 ? stores[0].store_id : "";
}

// The store with the best regular price for most of these products:
// { storeId, count }, or null when no product has a price to compare.
//   summaries: from summarizePrices()
export function cheapestStoreForList(productIds, summaries) {
  const counts = new Map();

  for (const id of productIds) {
    const summary = summaries.get(id);
    // One store alone says nothing about where it is cheapest.
    if (!summary?.bestRegular || summary.stores.length < 2) continue;

    const { store_id: storeId } = summary.bestRegular;
    counts.set(storeId, (counts.get(storeId) ?? 0) + 1);
  }

  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best ? { storeId: best[0], count: best[1] } : null;
}

// The price already logged today for the same package in the same store, so
// ticking a product twice corrects it instead of logging it twice.
export const sameDayPrice = (prices, body) =>
  prices.find(
    (price) =>
      [
        "product_id",
        "store_id",
        "observed_on",
        "package_unit",
        "is_sale",
      ].every((key) => price[key] === body[key]) &&
      Number(price.package_quantity) === body.package_quantity,
  );
