import { expect, test } from "vitest";

import {
  getAccountBalance,
  getAccountType,
  nextDayOfMonth,
  summarizeAccounts,
} from "@/lib/accounts";
import { account, visa } from "../helpers/data";

test("a bank balance is the opening balance plus its transactions", () => {
  const balance = getAccountBalance(
    account({ opening_balance_cents: "10000", entries_total_cents: "-2550" }),
  );

  expect(balance).toMatchObject({ amount: 74.5, isNegative: false });
});

test("an overdrawn account is negative", () => {
  const balance = getAccountBalance(account({ entries_total_cents: "-100" }));

  expect(balance).toMatchObject({
    amount: 1,
    isNegative: true,
    netCents: -100,
  });
});

test("spending on a card adds to what is owed, a payment reduces it", () => {
  const spent = { ...visa, opening_balance_cents: "5000" };

  expect(
    getAccountBalance({ ...spent, entries_total_cents: "-2000" }),
  ).toMatchObject({ owedCents: 7000, netCents: -7000, isNegative: true });
  expect(
    getAccountBalance({ ...spent, entries_total_cents: "6000" }),
  ).toMatchObject({ owedCents: 0, netCents: 1000, isNegative: false });
});

test("totals leave out accounts not counted in net worth", () => {
  expect(
    summarizeAccounts([
      account({ opening_balance_cents: "10000" }),
      account({ opening_balance_cents: "99999", include_in_net_worth: false }),
      { ...visa, entries_total_cents: "-30000" },
    ]),
  ).toEqual({
    netCents: -20000,
    debtCents: 30000,
    availableCents: 70000,
    limitCents: 100000,
  });
});

test("the next due day is today or later, and exists in short months", () => {
  expect(nextDayOfMonth(15)).toBe("2026-06-15");
  expect(nextDayOfMonth(9)).toBe("2026-07-09");
  expect(nextDayOfMonth(31)).toBe("2026-06-30");
  expect(nextDayOfMonth(31, new Date(2026, 1, 1))).toBe("2026-02-28");
});

test("an unknown account type still has a label", () => {
  expect(getAccountType("credit_card").label).toBe("Credit card");
  expect(getAccountType("???").label).toBe("Account");
});
