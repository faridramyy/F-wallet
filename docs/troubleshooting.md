# Troubleshooting

## "Port 5174 is already in use"

The app is already running in another terminal. Use that one, or stop it there
with Ctrl+C. To find it: `lsof -nP -iTCP:5174 -sTCP:LISTEN`.

## "We couldn't load your data"

The page works but the API or the database does not.

1. Look at the terminal where `npm run dev` runs for the reason.
2. Run `npm run db:start`, then press "Try again".
3. Open http://localhost:4010/api/v1/health/db to check the database.

## "No internet connection" or "We couldn't open this page"

The browser is offline. If only this app says so, look in the browser's dev
tools: Network must be on "No throttling", not "Offline".

## "Can't reach the server"

The API does not answer. On this computer, check that `npm run dev` runs. For
the app on the Raspberry Pi, check that Tailscale is on.

## "Page not found"

The app has no page at this address. Press "Go to dashboard", or check the
address for a typing mistake.

## Amounts show as $••••

They are hidden. Press the eye button at the top to show them again.

## The database does not start

The reason is at the end of `data/postgres.log`. If another program uses port
5498, stop that program or [change the port](setup.md#changing-a-port).

## The app opens but is empty

`LOCAL_USER_ID` in `backend/.env` does not match the data. This shows the right
one:

```bash
psql -h 127.0.0.1 -p 5498 -U postgres -c "SELECT user_id, email FROM f_wallet.users"
```

## "Database migrations not applied"

Run `npm run db:backup`, then `npm run migrate`.

## "Not allowed from this address"

The page's address is not `CORS_ORIGIN` in `backend/.env`. Open the app at
exactly http://localhost:5174, not http://127.0.0.1:5174.

## Something was deleted by accident

- A transaction: Transactions, then Deleted.
- An account, category, store or product that was archived: its Archived tab.
- Deleted for good: only a [backup](database.md#restoring-a-backup) has it.

## Stopping the database

It keeps running after Ctrl+C, and uses little. To stop it:

```bash
pg_ctl -D data/postgres stop
```
