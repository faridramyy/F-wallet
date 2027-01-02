// Builds the prompt the user pastes into an AI assistant to be guided through
// making an iPhone Shortcut that records every Apple Pay payment. The server
// reads the amount and finds the account, category and date, so the Shortcut
// only passes on what the iPhone gives it.
export function buildShortcutPrompt({ url, token, accountId }) {
  return `Guide me step by step through making an iPhone automation in the Shortcuts app that sends every Apple Pay payment to my budgeting app. Use exactly these settings and add no other actions.

1. Shortcuts > Automation > + > Wallet (called "Transaction" before iOS 26). Select all my cards and all categories. Choose "Run Immediately". Then choose "Create New Shortcut" (called "New Blank Automation" before iOS 26).

2. Add the action "Get Contents of URL":
   - URL: ${url}
   - Method: POST
   - Headers: one header. Key: Authorization. Value: Bearer ${token}
   - Request Body: JSON, with these fields, all of type Text:
     - amount: the variable Shortcut Input, set to its "Amount" property
     - merchant: the variable Shortcut Input, set to its "Merchant" property
     - card: the variable Shortcut Input, set to its "Card or Pass" property${
       accountId ? `\n     - account_id: ${accountId}` : ""
     }

3. Add the action "Get Dictionary Value": get the value for the key "message" in Contents of URL.

4. Add the action "Show Notification" with the Dictionary Value from step 3.

5. Let me test it with the play button. Without a payment the notification should be "The amount is missing.", which means that the connection works.

Do not convert the amount, and do not add a date or a category: the server does that. "message" always says what happened, also when a payment could not be recorded.
`;
}
