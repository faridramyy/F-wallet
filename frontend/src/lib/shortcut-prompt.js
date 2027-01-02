// Builds the text the user pastes into "Describe a shortcut" in the Shortcuts
// app. Siri makes the automation from it. At each payment the iPhone picks the
// account and category from these lists, and the server does the rest.
export function buildShortcutPrompt({ url, token, accounts, categories }) {
  const accountLines = accounts
    .map((account) =>
      [
        account.account_name,
        account.institution_name,
        account.card_last_four && `card ending ${account.card_last_four}`,
      ]
        .filter(Boolean)
        .join(", ")
        .concat(` = ${account.account_id}`),
    )
    .join("\n");
  const categoryLines = categories
    .filter((category) => category.category_type === "expense")
    .map((category) => `${category.category_name} = ${category.category_id}`)
    .join("\n");

  return `When I tap to pay with Apple Pay, with any card, run immediately:

1. Use the on-device model. Give it the Card or Pass property and the Merchant property of the payment, and the two lists below. Ask it to match the card to one account and the merchant to one category. Set its Output to Dictionary, with the keys account_id and category_id.

2. Get contents of this URL: ${url}
Method: POST
Header: Authorization = Bearer ${token}
JSON body, all text:
amount = Amount property of the payment
merchant = Merchant property of the payment
card = Card or Pass property of the payment
account_id = account_id from step 1
category_id = category_id from step 1

3. Show a notification with "message" from the answer.

Accounts:
${accountLines}

Categories:
${categoryLines}
`;
}
