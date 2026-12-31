import assert from "node:assert/strict";
import { test } from "node:test";
import {
  matchAccount,
  parseAmount,
} from "../../src/modules/transactions/apple-pay.js";

test("reads amounts as Shortcuts writes them", () => {
  for (const [text, cents] of [
    ["$12.99", 1299],
    ["CA$1,234.50", 123450],
    ["12,99 $", 1299],
    ["1.234,56 €", 123456],
    ["1,234", 123400],
    ["1 234,5", 123450],
    ["5", 500],
    [12.99, 1299],
    [0.1, 10],
  ]) {
    assert.equal(parseAmount(text), cents, String(text));
  }
});

test("rejects amounts that are empty, zero, negative or not money", () => {
  for (const text of ["", "$", "0.00", "-5.00", "free"]) {
    assert.equal(parseAmount(text), null, text);
  }
});

test("matches a card to one account, or to none when unsure", () => {
  const visa = {
    account_name: "Visa",
    institution_name: "TD",
    card_last_four: "1234",
  };
  const gold = {
    account_name: "Visa Gold",
    institution_name: "RBC",
    card_last_four: "9999",
  };
  const cash = { account_name: "Cash" };
  const all = [visa, gold, cash];

  assert.equal(matchAccount("My Card •••• 9999", all), gold);
  assert.equal(matchAccount("TD Visa", all), visa);
  assert.equal(matchAccount("visa", all), visa);
  assert.equal(matchAccount("Amex", all), null);
  assert.equal(matchAccount("", all), null);
  assert.equal(matchAccount("RBC Visa Gold", all), null);
});
