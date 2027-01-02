# API

The base address is `http://localhost:4010/api/v1`. Requests and answers are
JSON. Amounts are whole cents, dates are `YYYY-MM-DD`, ids are UUIDs.

Success: `{ "success": true, "data": { ... } }`, with status 201 when something
was added and 200 otherwise.

Error: `{ "success": false, "message": "...", "code": "...", "errors": [...] }`.
`code` and `errors` (one entry per wrong field) are only there when they apply.

The fields each request takes are in `shared/validation.js`. A `PATCH` takes
only the fields that change.

"Archive" hides something and can be undone. "Delete for good" cannot.

## Starting the app

| Request          | Does                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------- |
| `GET /bootstrap` | Everything except transactions, in one answer; also runs the due jobs                 |
| `GET /users/me`  | The user                                                                              |
| `GET /health`    | Whether the API runs; `/health/db` checks the database, `/health/auth` shows the user |

## Accounts

| Request                          | Does                                      |
| -------------------------------- | ----------------------------------------- |
| `GET /accounts`                  | Active accounts with their totals         |
| `GET /accounts/archived`         | Archived accounts                         |
| `GET /accounts/:id`              | One account                               |
| `POST /accounts`                 | Adds one                                  |
| `PATCH /accounts/:id`            | Changes one                               |
| `PATCH /accounts/order`          | Saves the order: `account_ids`            |
| `DELETE /accounts/:id`           | Archives it                               |
| `POST /accounts/:id/restore`     | Undoes that                               |
| `DELETE /accounts/:id/permanent` | Deletes it for good with its transactions |

## Categories

The same requests under `/categories`; the order is sent as `category_ids`.
Deleting one for good keeps its transactions, without a category.

## Transactions

| Request                              | Does                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `GET /transactions`                  | Newest first. Optional: `limit` (50, up to 200), `offset`, `account_id`, `category_id`, `transaction_type`, `from`, `to`   |
| `GET /transactions/:id`              | One transaction                                                                                                            |
| `POST /transactions`                 | Adds an income or expense. Also takes an API token                                                                         |
| `PATCH /transactions/:id`            | Changes an income or expense                                                                                               |
| `DELETE /transactions/:id`           | Moves it to Deleted                                                                                                        |
| `POST /transactions/transfers`       | Adds a transfer; `PATCH /transactions/transfers/:id` changes it. Between two currencies, `to_amount_cents` is what arrives |
| `POST /transactions/:id/refunds`     | Refunds an expense; `PATCH /transactions/refunds/:id` changes it                                                           |
| `POST /transactions/apple-pay`       | Adds an Apple Pay payment. Also takes an API token                                                                         |
| `GET /transactions/deleted`          | What is in Deleted                                                                                                         |
| `POST /transactions/:id/restore`     | Puts one back                                                                                                              |
| `DELETE /transactions/:id/permanent` | Deletes one for good                                                                                                       |
| `DELETE /transactions/deleted`       | Deletes everything in Deleted for good                                                                                     |

## Budgets

| Request                        | Does                                     |
| ------------------------------ | ---------------------------------------- |
| `GET /budgets`                 | All budgets with their limits            |
| `GET /budgets/:id`             | One budget                               |
| `POST /budgets`                | Adds one                                 |
| `PATCH /budgets/:id`           | Changes its name, dates or monthly reset |
| `PUT /budgets/:id/allocations` | Replaces all its category limits         |
| `DELETE /budgets/:id`          | Deletes it for good                      |

## Recurring transactions

Every change answers with the whole new schedule.

| Request                          | Does                                              |
| -------------------------------- | ------------------------------------------------- |
| `GET /recurring`                 | The rules, and the transactions already scheduled |
| `POST /recurring`                | Adds a rule                                       |
| `PUT /recurring/:id`             | Replaces a rule                                   |
| `PATCH /recurring/:id/status`    | Pauses (`paused`) or resumes (`active`) it        |
| `DELETE /recurring/:id`          | Deletes it for good; posted transactions stay     |
| `DELETE /recurring/upcoming/:id` | Skips one scheduled transaction                   |

## Groceries

| Request                             | Does                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET /groceries`                    | Stores, products, prices and the shopping list                                                         |
| `POST /groceries/stores`            | Adds a store                                                                                           |
| `POST /groceries/products`          | Adds a product                                                                                         |
| `POST /groceries/prices`            | Adds a price                                                                                           |
| `PATCH /groceries/prices/:id`       | Changes a price                                                                                        |
| `DELETE /groceries/prices/:id`      | Deletes a price for good                                                                               |
| `PUT /groceries/list/:productId`    | Puts a product on the list, or ticks it: `is_checked`, and optionally the `price_id` it was bought for |
| `DELETE /groceries/list/:productId` | Takes it off the list                                                                                  |
| `DELETE /groceries/list/checked`    | Takes every ticked product off the list                                                                |

Stores and products also have `PATCH /:id`, `DELETE /:id` (archive),
`POST /:id/restore` and `DELETE /:id/permanent`.

## Everything else

| Request                                      | Does                                     |
| -------------------------------------------- | ---------------------------------------- |
| `GET /settings`, `PATCH /settings`           | Reads or changes the settings            |
| `GET /reports`, `GET /reports/:year/:month`  | The months with a report, and one report |
| `GET /reminders`                             | The notifications that are due           |
| `DELETE /reminders/:id`, `DELETE /reminders` | Dismisses one, or all that are due       |
| `GET /activity`, `DELETE /activity`          | The last 100 changes; clears the log     |
| `GET /api-tokens`, `POST /api-tokens`        | Lists tokens; makes one                  |
| `DELETE /api-tokens/:id`                     | Revokes a token                          |
| `DELETE /api-tokens/:id/permanent`           | Deletes a token for good                 |

## API tokens

A script sends `Authorization: Bearer fw_...`. A token can only add
transactions (`POST /transactions` and `POST /transactions/apple-pay`); every
other address refuses it.

With the header `Idempotency-Key: <any unique text>`, sending the same request
again within 24 hours returns the first answer, with the header
`Idempotent-Replayed: true`, instead of adding a second transaction. A different
request with the same key is refused with 422. A request that failed can be sent
again with its key. The header only works together with a token.
