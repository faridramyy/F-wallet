import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { openApp } from "../helpers/app";
import { account, transaction, visa } from "../helpers/data";

const id = account().account_id;

test("shows net money, card debt and credit left", async () => {
  await openApp("/accounts", {
    data: {
      accounts: [
        account({ opening_balance_cents: "50000" }),
        { ...visa, entries_total_cents: "-20000" },
      ],
    },
  });

  const card = async (label) =>
    (await screen.findByText(label)).closest("[data-slot=card]") ??
    screen.getByText(label).parentElement.parentElement;
  expect((await card("Net money")).textContent).toContain("$300.00");
  expect((await card("Card debt")).textContent).toContain("$200.00");
  expect((await card("Available credit")).textContent).toContain("$800.00");
});

test("a new account appears in the list", async () => {
  const { user, sent } = await openApp("/accounts", {
    routes: {
      "POST /accounts": (body) => ({
        account: account({ ...body, account_id: "new" }),
      }),
    },
  });

  await user.click(await screen.findByRole("button", { name: "New account" }));
  await user.type(screen.getByLabelText("Account name"), "Travel fund");
  await user.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Travel fund")).toBeTruthy();
  expect(sent("POST /accounts")).toHaveLength(1);
});

test("an archived account can be restored", async () => {
  const old = account({
    account_name: "Old",
    archived_at: "2026-01-01T12:00:00Z",
  });
  const { user } = await openApp("/accounts", {
    data: { accounts: [visa], archived_accounts: [old] },
    routes: { [`POST /accounts/${id}/restore`]: { account: old } },
  });

  await user.click(await screen.findByRole("tab", { name: /Archived/ }));
  await user.click(screen.getByRole("button", { name: "Restore" }));
  await waitFor(() => expect(screen.queryByText("Old")).toBeNull());
  await user.click(screen.getByRole("tab", { name: /Active/ }));
  expect(await screen.findByText("Old")).toBeTruthy();
});

test("deleting for good asks first", async () => {
  const { user, sent } = await openApp("/accounts", {
    data: { archived_accounts: [account({ account_name: "Old" })] },
    routes: { [`DELETE /accounts/${id}/permanent`]: {} },
  });
  const remove = async (answer) => {
    await user.click(
      screen.getByRole("button", { name: "Delete Old permanently" }),
    );
    await user.click(await screen.findByRole("button", { name: answer }));
  };
  await user.click(await screen.findByRole("tab", { name: /Archived/ }));

  await remove("Cancel");
  await waitFor(() =>
    expect(screen.queryByText("Delete permanently?")).toBeNull(),
  );
  expect(sent(`DELETE /accounts/${id}/permanent`)).toHaveLength(0);

  await remove("Delete permanently");
  await waitFor(() =>
    expect(sent(`DELETE /accounts/${id}/permanent`)).toHaveLength(1),
  );
  // The app loads everything again.
  await waitFor(() => expect(sent("GET /bootstrap")).toHaveLength(2));
});

test("pressing an account shows only its transactions", async () => {
  const { user } = await openApp("/accounts", {
    transactions: [
      transaction(),
      transaction({
        transaction_id: "other",
        merchant: "Shell",
        account_id: visa.account_id,
        account_name: "Visa",
      }),
    ],
  });

  await user.click(await screen.findByRole("link", { name: "Visa" }));
  expect(await screen.findByText("Shell")).toBeTruthy();
  expect(screen.queryByText("Metro")).toBeNull();

  await user.click(screen.getByRole("button", { name: /Clear/ }));
  expect(await screen.findByText("Metro")).toBeTruthy();
});
