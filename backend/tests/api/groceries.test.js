import assert from "node:assert/strict";
import { test } from "node:test";

import { addDays, ok, refused, today } from "../helpers/api.js";

const newStore = async (store_name = "Metro") =>
  (await ok("POST", "/groceries/stores", { store_name })).store;
const newProduct = async (fields = {}) =>
  (
    await ok("POST", "/groceries/products", {
      product_name: "Milk",
      unit_kind: "volume",
      ...fields,
    })
  ).product;
const priceBody = (product, store, fields = {}) => ({
  product_id: product.product_id,
  store_id: store.store_id,
  price_cents: 499,
  package_quantity: 4,
  package_unit: "l",
  observed_on: today,
  ...fields,
});

test("logs, edits and deletes a price", async () => {
  const store = await newStore();
  const product = await newProduct();
  const { price } = await ok(
    "POST",
    "/groceries/prices",
    priceBody(product, store),
  );
  const path = `/groceries/prices/${price.price_id}`;

  await ok("PATCH", path, { price_cents: 450, is_sale: true });
  const [saved] = (await ok("GET", "/groceries")).prices;
  assert.equal(Number(saved.price_cents), 450);
  assert.equal(saved.is_sale, true);
  assert.equal(Number(saved.package_quantity), 4);

  await ok("DELETE", path);
  assert.equal((await ok("GET", "/groceries")).prices.length, 0);
  await refused(404, null, "DELETE", path);
});

test("the unit must fit how the product is measured", async () => {
  const store = await newStore();
  const product = await newProduct();

  await refused(
    400,
    /measured by volume/,
    "POST",
    "/groceries/prices",
    priceBody(product, store, { package_unit: "kg" }),
  );

  await ok("POST", "/groceries/prices", priceBody(product, store));
  await refused(
    409,
    /other units/,
    "PATCH",
    `/groceries/products/${product.product_id}`,
    { unit_kind: "weight" },
  );
});

test("refuses prices from the future and impossible sizes", async () => {
  const store = await newStore();
  const product = await newProduct();

  for (const change of [
    { observed_on: addDays(today, 3) },
    { package_quantity: 0 },
    { package_quantity: 1.2345 },
    { price_cents: 0 },
  ]) {
    await refused(
      400,
      null,
      "POST",
      "/groceries/prices",
      priceBody(product, store, change),
    );
  }
});

test("refuses a duplicate store or product", async () => {
  await newStore();
  await newProduct();

  await refused(409, /already have a store/, "POST", "/groceries/stores", {
    store_name: "Metro",
  });
  await refused(409, /already have this/, "POST", "/groceries/products", {
    product_name: "Milk",
    unit_kind: "volume",
  });
  // Another brand is another product.
  await newProduct({ brand: "Natrel" });
});

for (const kind of ["store", "product"]) {
  test(`an archived ${kind} gets no new prices; deleting it removes them`, async () => {
    const store = await newStore();
    const product = await newProduct();
    const body = priceBody(product, store);
    await ok("POST", "/groceries/prices", body);
    const path = `/groceries/${kind}s/${body[`${kind}_id`]}`;

    await refused(404, /Archived/, "DELETE", `${path}/permanent`);
    await ok("DELETE", path);
    await refused(404, null, "POST", "/groceries/prices", body);
    assert.equal((await ok("GET", "/groceries")).prices.length, 1);

    await ok("POST", `${path}/restore`);
    await ok("POST", "/groceries/prices", body);

    await ok("DELETE", path);
    await ok("DELETE", `${path}/permanent`);
    const left = await ok("GET", "/groceries");
    assert.equal(left.prices.length, 0);
    assert.equal(left[`${kind}s`].length, 0);
  });
}
