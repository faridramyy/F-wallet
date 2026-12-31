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
      groceries: { stores: [store], products: [product], prices: [price] },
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
