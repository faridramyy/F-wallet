// Reads what the iPhone's Transaction automation gives a Shortcut.

// "$12.99", "CA$1,234.50", "12,99 €" or 12.99 as cents; null if unreadable.
// The last separator is the decimal point when one or two digits follow it.
export const parseAmount = (value) => {
  const text = String(value).replace(/[^\d.,-]/g, "");
  const match = /^(\d[\d.,]*?)(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return null;

  const cents =
    Number(match[1].replace(/[.,]/g, "")) * 100 +
    Number((match[2] ?? "").padEnd(2, "0"));

  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
};

const simplify = (text) =>
  (text ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// The account for a Wallet card name such as "TD Visa •••• 1234": by the last
// four digits, else by name. null when none or several fit.
export const matchAccount = (card, accounts) => {
  const name = simplify(card);
  if (!name) return null;

  const digits = name.match(/\b\d{4}\b/g) ?? [];
  const byDigits = accounts.filter((a) => digits.includes(a.card_last_four));
  if (byDigits.length === 1) return byDigits[0];

  const byName = (byDigits.length > 0 ? byDigits : accounts).filter(
    (account) => {
      const names = [
        simplify(account.account_name),
        simplify(`${account.institution_name ?? ""} ${account.account_name}`),
      ];
      return names.some(
        (own) =>
          own &&
          (` ${name} `.includes(` ${own} `) ||
            ` ${own} `.includes(` ${name} `)),
      );
    },
  );

  // Two accounts can both be part of the name; an exact match settles it.
  const exact = byName.filter((a) => simplify(a.account_name) === name);
  if (exact.length === 1) return exact[0];

  return byName.length === 1 ? byName[0] : null;
};
