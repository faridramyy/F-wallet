# iPhone Shortcut and API tokens

An iPhone automation can send each Apple Pay payment to the app.

> **This does not work with the app as it runs now.** The API only accepts
> requests from this computer, and an iPhone is another device. Tokens do work
> for scripts on this computer.

Making it work again needs a safe way for the phone to reach this computer.
Do not simply open the API to your network: it has no password, so everyone on
the network could read and change your data.

## API tokens

Make one in Settings. It is shown once; the database only keeps a hash of it.
It can add transactions and nothing else, can expire, and can be revoked at any
time. The window that shows it also has a text to paste into an AI assistant,
which then guides you through making the Shortcut.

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
  from the request.
- **Date**: today, in the timezone from Settings.

A payment that could not be recorded also appears under the bell, because the
phone may not show the error. The answer's `message` is written to be shown as
a notification.
