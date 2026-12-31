import { expect, test } from "vitest";

import { navigation } from "@/lib/navigation";
import { FREQUENCY_OPTIONS } from "@/lib/recurring";
import { accountOptions, categoryOptions } from "@/lib/select-options";
import { buildShortcutPrompt } from "@/lib/shortcut-prompt";
import { getTransactionKind } from "@/lib/transaction-kinds";
import { account, category, visa } from "../helpers/data";

test("accounts are grouped by type, without empty groups", () => {
  const options = accountOptions([account(), visa], { none: "None" });

  expect(options[0]).toEqual({ value: "", label: "None" });
  expect(options.slice(1).map((group) => group.section)).toEqual([
    "Checking",
    "Credit cards",
  ]);
});

test("categories show their level, and can leave out a whole branch", () => {
  const list = [
    category({ category_id: "food" }),
    category({ category_id: "dining", parent_category_id: "food" }),
    category({ category_id: "gas", category_name: "Gas" }),
  ];
  const values = (options) => options.map((option) => option.value);

  expect(categoryOptions(list, "expense").map((o) => o.depth)).toEqual([
    0, 1, 0,
  ]);
  expect(values(categoryOptions(list, "expense", { exclude: "food" }))).toEqual(
    ["gas"],
  );
  expect(
    values(
      categoryOptions(list, "expense", {
        extra: { value: "old", label: "Archived" },
      }),
    )[0],
  ).toBe("old");
});

test("every frequency has a label", () => {
  expect(FREQUENCY_OPTIONS.every((option) => option.label)).toBe(true);
});

test("every page has its own address", () => {
  const paths = navigation.map((item) => item.path);

  expect(new Set(paths).size).toBe(paths.length);
});

test("the Shortcut prompt holds the address, token and fallback account", () => {
  const settings = { url: "https://x.test/apple-pay", token: "fw_abc" };

  expect(buildShortcutPrompt(settings)).toContain("Bearer fw_abc");
  expect(buildShortcutPrompt(settings)).toContain(settings.url);
  expect(buildShortcutPrompt(settings)).not.toContain("account_id");
  expect(buildShortcutPrompt({ ...settings, accountId: "a1" })).toContain(
    "account_id: a1",
  );
});

test("signs in front of amounts", () => {
  const signs = ["income", "expense", "transfer", "refund", "?"].map(
    (type) => getTransactionKind(type).sign,
  );

  expect(signs).toEqual(["+", "-", "", "+", "-"]);
});
