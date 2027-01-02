import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { choose, openApp } from "../helpers/app";
import { account, budget, category, transaction, visa } from "../helpers/data";

const item = transaction();
const path = `/transactions/${item.transaction_id}`;
const saved = (body) => ({
  transaction: transaction({ ...body, transaction_id: "new" }),
});
const act = async (user, action) => {
  await user.click(
    await screen.findByRole("button", { name: "Transaction actions" }),
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
};

test("adds an expense", async () => {
  const { user, sent } = await openApp("/transactions", {
    routes: { "POST /transactions": saved },
  });

  await user.click(screen.getByRole("button", { name: /Add new Transaction/ }));
  await user.type(await screen.findByLabelText("Amount"), "12.99");
  await user.type(screen.getByLabelText("Merchant"), "Bakery");
  await choose(user, "Category", "Food");
  await user.click(screen.getByRole("button", { name: "Add expense" }));

  expect(await screen.findByText("Bakery")).toBeTruthy();
  expect(sent("POST /transactions")).toEqual([
    {
      transaction_type: "expense",
      account_id: account().account_id,
      category_id: category().category_id,
      merchant: "Bakery",
      amount_cents: 1299,
      transaction_date: "2026-06-15",
      description: null,
      notes: null,
    },
  ]);
  // Balances are read again.
  await waitFor(() => expect(sent("GET /accounts")).toHaveLength(1));
});

test("marks what came from the iPhone Shortcut", async () => {
  await openApp("/transactions", {
    transactions: [
      transaction({ merchant: "Bakery", source: "iphone_shortcut" }),
      transaction({ transaction_id: "typed", source: "manual" }),
    ],
  });

  expect(await screen.findByText("Bakery")).toBeTruthy();
  expect(screen.getAllByText("Shortcut")).toHaveLength(1);
});

test("adds a transfer between two accounts", async () => {
  const { user, sent } = await openApp("/transactions", {
    routes: { "POST /transactions/transfers": saved },
  });

  await user.click(screen.getByRole("button", { name: /Add new Transaction/ }));
  await user.click(await screen.findByRole("tab", { name: "Transfer" }));
  await user.type(screen.getByLabelText("Amount"), "50");
  await user.click(screen.getByRole("button", { name: "Add transfer" }));

  await waitFor(() =>
    expect(sent("POST /transactions/transfers")[0]).toMatchObject({
      from_account_id: account().account_id,
      to_account_id: visa.account_id,
      amount_cents: 5000,
    }),
  );
});

const euros = account({
  account_id: "10000000-0000-4000-8000-000000000003",
  account_name: "Euros",
  currency: "EUR",
});

test("a transfer to another currency asks for the exchange rate", async () => {
  const { user, sent } = await openApp("/transactions", {
    data: { accounts: [account(), visa, euros] },
    routes: { "POST /transactions/transfers": saved },
  });

  await user.click(screen.getByRole("button", { name: /Add new Transaction/ }));
  await user.click(await screen.findByRole("tab", { name: "Transfer" }));
  await user.type(screen.getByLabelText("Amount"), "50");
  expect(screen.queryByLabelText(/Exchange rate/)).toBeNull();

  await choose(user, "To", /Euros/);
  const rate = screen.getByLabelText("Exchange rate (1 CAD in EUR)");
  await user.type(rate, "abc");
  await user.click(screen.getByRole("button", { name: "Add transfer" }));
  expect(await screen.findByText(/Enter a valid exchange rate/)).toBeTruthy();
  expect(sent("POST /transactions/transfers")).toEqual([]);

  await user.clear(rate);
  await user.type(rate, "0.6254");
  expect(screen.getByText("€31.27 arrives.")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Add transfer" }));

  await waitFor(() =>
    expect(sent("POST /transactions/transfers")[0]).toMatchObject({
      to_account_id: euros.account_id,
      amount_cents: 5000,
      to_amount_cents: 3127,
    }),
  );
});

test("editing a transfer between currencies starts from its rate", async () => {
  const transfer = transaction({
    transaction_type: "transfer",
    merchant: null,
    category_id: null,
    amount_cents: 5000,
    account_currency: "CAD",
    to_account_id: euros.account_id,
    to_account_name: "Euros",
    to_account_currency: "EUR",
    to_amount_cents: 3100,
  });
  const own = `PATCH /transactions/transfers/${transfer.transaction_id}`;
  const { user, sent } = await openApp("/transactions", {
    data: { accounts: [account(), euros] },
    transactions: [transfer],
    routes: { [own]: (body) => ({ transaction: { ...transfer, ...body } }) },
  });

  expect(await screen.findByText("€31.00 arrived")).toBeTruthy();
  await act(user, "Edit");
  const rate = await screen.findByLabelText(/Exchange rate/);
  expect(rate.value).toBe("0.62");
  await user.clear(rate);
  await user.type(rate, "0.64");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText("€32.00 arrived")).toBeTruthy();
  expect(sent(own)).toEqual([{ to_amount_cents: 3200 }]);
});

test("a wrong amount is refused before anything is sent", async () => {
  const { user, sent } = await openApp("/transactions");

  await user.click(screen.getByRole("button", { name: /Add new Transaction/ }));
  await user.type(await screen.findByLabelText("Amount"), "12,99");
  await user.click(screen.getByRole("button", { name: "Add expense" }));

  expect(await screen.findByText(/Enter a valid amount/)).toBeTruthy();
  expect(sent("POST /transactions")).toEqual([]);
});

test("editing sends only what changed", async () => {
  const { user, sent } = await openApp("/transactions", {
    transactions: [item],
    routes: {
      [`PATCH ${path}`]: (body) => ({ transaction: { ...item, ...body } }),
    },
  });

  await act(user, "Edit");
  await user.clear(await screen.findByLabelText("Merchant"));
  await user.type(screen.getByLabelText("Merchant"), "Loblaws");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText("Loblaws")).toBeTruthy();
  expect(sent(`PATCH ${path}`)).toEqual([{ merchant: "Loblaws" }]);
});

test("deletes after asking", async () => {
  const { user, sent } = await openApp("/transactions", {
    transactions: [item],
    routes: { [`DELETE ${path}`]: {} },
  });

  await act(user, "Delete");
  expect(sent(`DELETE ${path}`)).toHaveLength(0);
  await user.click(
    await screen.findByRole("button", { name: "Delete transaction" }),
  );
  await waitFor(() => expect(screen.queryByText("Metro")).toBeNull());
  expect(sent(`DELETE ${path}`)).toHaveLength(1);
});

test("refunds an expense", async () => {
  const { user, sent } = await openApp("/transactions", {
    transactions: [item],
    routes: {
      [`POST ${path}/refunds`]: (body) => ({
        transaction: transaction({
          ...body,
          transaction_id: "refund",
          transaction_type: "refund",
          original_title: "Metro",
          original_transaction_id: item.transaction_id,
        }),
      }),
      [`GET ${path}`]: { transaction: { ...item, refunded_cents: 500 } },
    },
  });

  await act(user, "Refund");
  const amount = await screen.findByLabelText("Amount refunded");
  await user.clear(amount);
  await user.type(amount, "5");
  await user.click(screen.getByRole("button", { name: /refund/i }));

  expect(await screen.findByText("Refund · Metro")).toBeTruthy();
  expect(await screen.findByText("$5.00 refunded")).toBeTruthy();
  expect(sent(`POST ${path}/refunds`)[0].amount_cents).toBe(500);
});

test("search narrows the list", async () => {
  const { user } = await openApp("/transactions", {
    transactions: [
      item,
      transaction({ transaction_id: "2", merchant: "Ikea" }),
    ],
  });

  await user.type(await screen.findByLabelText("Search"), "ikea");
  await waitFor(() => expect(screen.queryByText("Metro")).toBeNull());
  expect(screen.getByText("Ikea")).toBeTruthy();
});

test("a deleted transaction can be put back", async () => {
  const { user } = await openApp("/transactions", {
    routes: {
      "GET /transactions/deleted": {
        transactions: [{ ...item, deleted_at: "2026-06-12T12:00:00Z" }],
      },
      [`POST ${path}/restore`]: { transaction: item },
    },
  });

  await user.click(await screen.findByRole("tab", { name: "Deleted" }));
  await user.click(await screen.findByRole("button", { name: "Restore" }));
  expect(await screen.findByText("No deleted transactions")).toBeTruthy();
  await user.click(screen.getByRole("tab", { name: "History" }));
  expect(await screen.findByText("Metro")).toBeTruthy();
});

test("pauses a recurring transaction", async () => {
  const rule = {
    ...item,
    recurring_rule_id: "rule",
    description: "Rent",
    frequency: "monthly",
    start_date: "2026-01-01",
    status: "active",
    is_finished: false,
  };
  const { user, sent } = await openApp("/transactions", {
    data: { recurring: { rules: [rule], upcoming: [] } },
    routes: {
      "PATCH /recurring/rule/status": {
        rules: [{ ...rule, status: "paused" }],
        upcoming: [],
        posted: 0,
      },
    },
  });

  await user.click(await screen.findByRole("tab", { name: "Recurring" }));
  await user.click(screen.getByRole("button", { name: "Pause Rent" }));
  expect(
    await screen.findByRole("button", { name: "Resume Rent" }),
  ).toBeTruthy();
  expect(sent("PATCH /recurring/rule/status")).toEqual([{ status: "paused" }]);
});

test("opens a monthly report", async () => {
  const { user } = await openApp("/transactions", {
    data: {
      budgets: [budget({ start_date: "2026-05-01", end_date: "2026-05-31" })],
    },
    transactions: [
      transaction({ amount_cents: 12000, transaction_date: "2026-05-10" }),
    ],
    routes: {
      "GET /reports": { reports: [{ report_year: 2026, report_month: 5 }] },
      "GET /reports/2026/5": {
        report: {
          year: 2026,
          month: 5,
          income_cents: 500000,
          spending_cents: 120000,
          net_cents: 380000,
          transaction_count: 2,
          categories: [{ name: "Food", cents: 120000 }],
          merchants: [],
        },
      },
    },
  });

  await user.click(await screen.findByRole("tab", { name: "Reports" }));
  await user.click(await screen.findByRole("button", { name: "May 2026" }));
  expect(await screen.findByText("$3,800.00")).toBeTruthy();
  expect(screen.getByText("76% of income kept")).toBeTruthy();
  expect(screen.getAllByText("$20.00 over")).toHaveLength(2);
  expect(screen.getByRole("dialog").textContent).toContain("Food$1,200.00100%");
});

test("adds a recurring transaction, showing its dates first", async () => {
  const { user, sent } = await openApp("/transactions", {
    data: {
      categories: [category({ default_account_id: visa.account_id })],
    },
    routes: { "POST /recurring": { rules: [], upcoming: [], posted: 0 } },
  });

  await user.click(await screen.findByRole("tab", { name: "Recurring" }));
  await user.click(screen.getByRole("button", { name: "New" }));
  const dialog = await screen.findByRole("dialog");
  expect(dialog.textContent).toContain(
    "Next: 2026-06-15, 2026-07-15, 2026-08-15 and so on",
  );

  await user.type(screen.getByLabelText("Amount"), "20");
  await choose(user, "Category", "Food");
  await user.click(screen.getByRole("tab", { name: "After" }));
  await user.type(screen.getByLabelText("Number of times"), "2");
  expect(dialog.textContent).toContain("Next: 2026-06-15, 2026-07-15");
  expect(dialog.textContent).not.toContain("and so on");

  await user.click(screen.getByRole("button", { name: "Add recurring" }));
  await waitFor(() =>
    expect(sent("POST /recurring")[0]).toMatchObject({
      amount_cents: 2000,
      account_id: visa.account_id,
      end_condition: "occurrence_count",
      occurrence_limit: 2,
    }),
  );
});
