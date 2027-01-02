import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { openApp } from "../helpers/app";

const store = {
  store_id: "50000000-0000-4000-8000-000000000001",
  store_name: "Metro",
  location: null,
  notes: null,
  is_archived: false,
};
const product = {
  product_id: "60000000-0000-4000-8000-000000000001",
  product_name: "Milk",
  brand: null,
  unit_kind: "volume",
  notes: null,
  is_archived: false,
};
const price = {
  price_id: "p1",
  product_id: product.product_id,
  store_id: store.store_id,
  price_cents: "600",
  package_quantity: "4",
  package_unit: "l",
  is_sale: false,
  observed_on: "2026-06-01",
  notes: null,
  created_at: "2026-06-01T10:00:00Z",
};

test("shows the best price per litre", async () => {
  await openApp("/groceries", {
    data: {
      groceries: {
        stores: [store],
        products: [product],
        prices: [price],
        list: [],
      },
    },
  });

  expect(await screen.findByText("Milk")).toBeTruthy();
  expect(screen.getAllByText(/\$1\.50/).length).toBeGreaterThan(0);
});

test("a price needs a product first", async () => {
  const { user } = await openApp("/groceries");

  await user.click(await screen.findByRole("button", { name: "Log price" }));
  expect(await screen.findByText("Add a product first.")).toBeTruthy();
});

test("adds a store, then archives it", async () => {
  const path = `/groceries/stores/${store.store_id}`;
  const { user, sent } = await openApp("/groceries", {
    routes: {
      "POST /groceries/stores": (body) => ({ store: { ...store, ...body } }),
      [`DELETE ${path}`]: { store: { ...store, is_archived: true } },
    },
  });

  await user.click(await screen.findByRole("tab", { name: /Stores/ }));
  await user.click(screen.getByRole("button", { name: "New store" }));
  await user.type(await screen.findByLabelText("Store name"), "Metro");
  await user.click(screen.getByRole("button", { name: "Add store" }));

  await user.click(
    await screen.findByRole("button", { name: "Archive Metro" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Archive store" }),
  );
  await waitFor(() => expect(sent(`DELETE ${path}`)).toHaveLength(1));
  expect(await screen.findByRole("button", { name: "Restore" })).toBeTruthy();
});

const listPath = `/groceries/list/${product.product_id}`;
const onList = (fields = {}) => ({
  product_id: product.product_id,
  is_checked: false,
  price_id: null,
  created_at: "2026-06-14T10:00:00Z",
  ...fields,
});
const withList = (list, prices = [price]) => ({
  groceries: { stores: [store], products: [product], prices, list },
});
const saveItem = {
  [`PUT ${listPath}`]: (body) => ({ item: onList(body) }),
};

test("ticking a product asks for its price and logs it", async () => {
  const { user, sent } = await openApp("/groceries", {
    data: withList([onList()]),
    routes: {
      ...saveItem,
      "POST /groceries/prices": (body) => ({
        price: { ...price, ...body, price_id: "p2" },
      }),
    },
  });

  await user.click(await screen.findByRole("checkbox", { name: "Milk" }));
  // The store and package of last time are filled in; only the price is asked.
  expect(document.activeElement).toBe(screen.getByLabelText("Price"));
  await user.keyboard("5.49{Enter}");

  const cart = await screen.findByRole("list", { name: "In the cart" });
  expect(cart.textContent).toContain("$5.49 at Metro");
  expect(sent("POST /groceries/prices")).toEqual([
    {
      product_id: product.product_id,
      store_id: store.store_id,
      price_cents: 549,
      package_quantity: 4,
      package_unit: "l",
      is_sale: false,
      observed_on: "2026-06-15",
    },
  ]);
  expect(sent(`PUT ${listPath}`)).toEqual([
    { is_checked: true, price_id: "p2" },
  ]);
});

test("ticking again on the same day corrects the price", async () => {
  const today = { ...price, observed_on: "2026-06-15" };
  const { user, sent } = await openApp("/groceries", {
    data: withList([onList()], [today]),
    routes: {
      ...saveItem,
      "PATCH /groceries/prices/p1": (body) => ({
        price: { ...today, ...body },
      }),
    },
  });

  await user.click(await screen.findByRole("checkbox", { name: "Milk" }));
  await user.keyboard("5.49{Enter}");

  await screen.findByRole("list", { name: "In the cart" });
  expect(sent("PATCH /groceries/prices/p1")).toHaveLength(1);
});

test("the price can be skipped", async () => {
  const { user, sent } = await openApp("/groceries", {
    data: withList([onList()]),
    routes: saveItem,
  });

  await user.click(await screen.findByRole("checkbox", { name: "Milk" }));
  await user.click(screen.getByRole("button", { name: "Skip price" }));

  await screen.findByRole("list", { name: "In the cart" });
  expect(sent(`PUT ${listPath}`)).toEqual([{ is_checked: true }]);
});

test("adds a known product, and makes an unknown one first", async () => {
  const bread = { ...product, product_id: "bread", product_name: "Bread" };
  const { user } = await openApp("/groceries", {
    data: withList([]),
    routes: {
      ...saveItem,
      "POST /groceries/products": { product: bread },
      "PUT /groceries/list/bread": (body) => ({
        item: onList({ ...body, product_id: "bread" }),
      }),
    },
  });

  await user.click(await screen.findByRole("tab", { name: /List/ }));
  const field = screen.getByLabelText("Add a product to the list");
  await user.type(field, "mil{Enter}");
  expect(await screen.findByRole("checkbox", { name: "Milk" })).toBeTruthy();

  await user.type(field, "Bread{Enter}");
  expect((await screen.findByLabelText("Product name")).value).toBe("Bread");
  await user.click(screen.getByRole("button", { name: "Add product" }));
  expect(await screen.findByRole("checkbox", { name: "Bread" })).toBeTruthy();
});

test("clearing the cart keeps what is still to buy", async () => {
  const bread = { ...product, product_id: "bread", product_name: "Bread" };
  const { user } = await openApp("/groceries", {
    data: {
      groceries: {
        stores: [store],
        products: [product, bread],
        prices: [price],
        list: [
          onList({ is_checked: true, price_id: "p1" }),
          onList({ product_id: "bread" }),
        ],
      },
    },
    routes: { "DELETE /groceries/list/checked": {} },
  });

  await user.click(await screen.findByRole("button", { name: "Clear cart" }));
  await waitFor(() =>
    expect(screen.queryByRole("checkbox", { name: "Milk" })).toBeNull(),
  );
  expect(screen.getByRole("checkbox", { name: "Bread" })).toBeTruthy();
});
