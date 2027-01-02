# Database

Postgres 18. The files are in `data/postgres`, the log is `data/postgres.log`,
and all tables are in the schema `f_wallet`.

To look inside:

```bash
psql -h 127.0.0.1 -p 5498 -U postgres
```

Then, for example, `SELECT * FROM f_wallet.accounts;`. `\q` leaves.

Do not move, open or edit files in `data/postgres` by hand, and never copy that
folder while Postgres is running: the copy can be damaged. Use backups instead.

## Tables

| Table                                                  | One row is                                                              |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| `users`, `user_settings`                               | The user, and their currency, dates, theme and notifications            |
| `accounts`                                             | A bank account, card or cash                                            |
| `categories`                                           | A category; `parent_category_id` makes it a sub-category                |
| `transactions`                                         | An income, expense, transfer or refund                                  |
| `transaction_entries`                                  | What a transaction adds to or takes from one account                    |
| `transfer_groups`                                      | The two accounts of a transfer                                          |
| `recurring_rules`                                      | A transaction that repeats                                              |
| `reminders`                                            | A notification under the bell                                           |
| `budgets`, `budget_categories`                         | A budget, and its limit for each category                               |
| `monthly_reports`                                      | A finished month that has a report                                      |
| `grocery_stores`, `grocery_products`, `grocery_prices` | Stores, products, and prices seen                                       |
| `grocery_list_items`                                   | A product on the shopping list, and the price logged when it was ticked |
| `api_tokens`                                           | A token for scripts; only a hash of it is kept                          |
| `api_idempotency_keys`                                 | A saved answer, so a repeated token request adds nothing twice          |
| `audit_logs`                                           | A line of the activity log: which fields changed, never values          |
| `schema_migrations`                                    | A database change that has been applied                                 |

## How money is stored

Amounts are whole cents: `$19.99` is `1999`.

An account's balance is not stored. It is always

```
opening_balance_cents + the sum of its transaction_entries
```

| Transaction | Entries                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Income      | `+amount` on the account                                                                                                        |
| Expense     | `-amount` on the account                                                                                                        |
| Refund      | `+amount` on the account                                                                                                        |
| Transfer    | `-amount` on the first account, `+amount` on the second. With two currencies, the second gets what arrived, in its own currency |

For a credit card the opening balance is what you owed at the start, so what
you owe now is `opening_balance_cents - the sum of its entries`.

A transaction's `status` is `posted` (it counts), `scheduled` (recurring, still
to come, without entries) or `deleted` (in the Deleted tab, without counting).

## Backups

Every `npm run dev` saves one in `data/backups`, named after the date and time.
`npm run db:backup` saves one now. Old ones are never deleted, so remove those
you no longer want.

The backups are on the same disk as the database. Copy `data/backups` to
another disk now and then.

### Restoring a backup

This replaces everything in the app with the backup. Changes made after it are
lost, so save the current state first with `npm run db:backup`. Then stop the
app and run, with the name of the backup:

```bash
pg_restore -h 127.0.0.1 -p 5498 -U postgres -d postgres --clean --if-exists --no-owner --no-privileges data/backups/<file>.dump
```

## Changing the structure

The structure is in `backend/src/database/migrations`: `001_initial_schema.sql`
has the first one, and every later file a change to it. Databases that exist
already ran them, so editing one changes nothing for them. For a change:

1. Add a file with the next number, such as `003_add_account_color.sql`.
2. Run `npm run db:backup`, then `npm run migrate`.

Each file runs once; `schema_migrations` remembers which. If a statement fails,
fix it and run `npm run migrate` again: it continues at that statement. The API
warns at startup when a file has not been applied.

Files may not contain `$$` blocks or `/* */` comments (see `migrate.js`).

Older databases also list `002_` to `007_` files in `schema_migrations`. Those
were merged into the first file. Do not reuse these exact names:
`002_api_token_last_four`, `003_grocery_prices`, `004_budget_dates`,
`005_migration_history_access`, `006_feature_access`,
`007_budget_monthly_reset`.

Backups from before 31 December 2026 still have 12 columns that were removed
that day because nothing used them. Restoring one brings them back, which does
no harm.
