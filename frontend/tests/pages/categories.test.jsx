import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { openApp } from "../helpers/app";
import { budget, category, transaction } from "../helpers/data";

test("adds a category", async () => {
  const { user, sent } = await openApp("/categories", {
    routes: {
      "POST /categories": (body) => ({
        category: category({ ...body, category_id: "new" }),
      }),
    },
  });

  await user.click(await screen.findByRole("button", { name: /New category/ }));
  await user.type(await screen.findByLabelText("Category name"), "Travel");
  await user.click(screen.getByRole("button", { name: /Create category/ }));

  expect((await screen.findAllByText("Travel")).length).toBeGreaterThan(0);
  expect(sent("POST /categories")[0]).toMatchObject({
    category_name: "Travel",
    category_type: "expense",
  });
});

test("creates a budget", async () => {
  const { user, sent } = await openApp("/categories", {
    routes: {
      "POST /budgets": (body) => ({
        budget: budget({ ...body, allocations: [] }),
      }),
    },
  });

  await user.click(await screen.findByRole("tab", { name: "Budgets" }));
  await user.click(
    (await screen.findAllByRole("button", { name: /budget/i }))[0],
  );
  await user.type(
    await screen.findByLabelText("Budget name (optional)"),
    "Summer",
  );
  await user.click(screen.getByRole("button", { name: "Create budget" }));

  await waitFor(() =>
    expect(sent("POST /budgets")[0]).toMatchObject({ name: "Summer" }),
  );
  expect((await screen.findAllByText(/Summer/)).length).toBeGreaterThan(0);
});

test("says how far over the budget is", async () => {
  await openApp("/categories", {
    data: { budgets: [budget()] },
    transactions: [transaction({ amount_cents: 12500 })],
  });

  const summary = await screen.findByRole("region", { name: "Current budget" });
  expect(summary.textContent).toMatch(/Over budget by.*\$25\.00Total budget/);
  expect(summary.textContent).toContain("16 days left");
  expect(screen.getByText("$25.00 over")).toBeTruthy();
});

test("archives a category from its menu", async () => {
  const id = category().category_id;
  const { user, sent } = await openApp("/categories", {
    routes: { [`DELETE /categories/${id}`]: { category: category() } },
  });

  await user.click(await screen.findByRole("button", { name: "Food actions" }));
  await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
  await user.click(
    await screen.findByRole("button", { name: "Archive category" }),
  );
  await waitFor(() => expect(sent(`DELETE /categories/${id}`)).toHaveLength(1));
});

test("pressing a category shows only its transactions of this month", async () => {
  const food = category();
  const dining = category({
    category_id: "dining",
    category_name: "Dining",
    parent_category_id: food.category_id,
  });
  const { user } = await openApp("/categories", {
    data: {
      categories: [
        food,
        dining,
        category({ category_id: "travel", category_name: "Travel" }),
      ],
    },
    transactions: [
      transaction({ transaction_id: "a", merchant: "Metro" }),
      transaction({
        transaction_id: "b",
        merchant: "Sushi bar",
        category_id: "dining",
      }),
      transaction({
        transaction_id: "c",
        merchant: "Airline",
        category_id: "travel",
      }),
      transaction({
        transaction_id: "d",
        merchant: "Old shop",
        transaction_date: "2026-05-31",
      }),
    ],
  });

  await user.click(await screen.findByRole("link", { name: "Food" }));

  expect(await screen.findByText("Matching transactions")).toBeTruthy();
  expect(screen.getAllByText("Metro").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Sushi bar").length).toBeGreaterThan(0);
  expect(screen.queryByText("Airline")).toBeNull();
  expect(screen.queryByText("Old shop")).toBeNull();
});
