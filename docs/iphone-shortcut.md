# iPhone Shortcut and API tokens

An iPhone automation can send each Apple Pay payment to the app.

This needs the app on the [Raspberry Pi](raspberry-pi.md), and Tailscale turned
on on the iPhone. With `npm run dev` the API only accepts requests from that
computer, so only scripts there can use a token.

Do not simply open the API to your network: it has no password, so everyone on
the network could read and change your data.

## API tokens

Make one in Settings. It is shown once; the database only keeps a hash of it.
It can add transactions and nothing else, can expire, and can be revoked at any
time.

For the Shortcut, make the token on the iPhone itself. The window that shows the
token has a prompt to copy. Paste it into "Describe a shortcut" in the Shortcuts
app, and Siri builds the automation. The prompt holds the token and the names
and ids of your accounts and categories; at each payment the iPhone picks the
account and category from them.

Then tap ▶ once and allow the connection, or the first payment gets stuck on
that question. "The amount is missing." means that it reaches the app. That try
also appears under the bell.

To add an expense from a script:

```bash
curl http://localhost:4010/api/v1/transactions/apple-pay \
  -H "Authorization: Bearer fw_your_token" \
  -H "Content-Type: application/json" \
  -d '{"amount": "$12.50", "merchant": "Metro", "card": "Visa 1234"}'
```

## How a payment is recorded

- **Amount**: read from text such as `$12.50`.
- **Account**: found from the card's last four digits or name. If none matches,
  `account_id` from the request is used, and the bell says that the card is
  unknown. Without `account_id`, the payment is refused.
- **Category**: the one last used for the same merchant, or else `category_id`
  from the request. An id that is wrong is ignored, so the payment is recorded
  anyway.
- **Date**: today, in the timezone from Settings.
- **Tag**: the transaction shows "Shortcut" next to its name (on a phone, a small
  phone icon). So does everything
  else that was added with an API token.

A payment that could not be recorded also appears under the bell, because the
phone may not show the error. The answer's `message` is written to be shown as
a notification.
