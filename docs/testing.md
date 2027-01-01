# Tests

```bash
npm test
```

Runs both parts: `npm run test:backend` and `npm run test:frontend`. The tests
never use your data. `npm test` starts Postgres first; before
`npm run test:backend` alone, run `npm run db:start` if it is not running.

| Folder                      | What it tests                                        |
| --------------------------- | ---------------------------------------------------- |
| `backend/tests/api`         | One file per subject, with the real API and Postgres |
| `backend/tests/unit`        | Calculations and validation rules                    |
| `frontend/tests/lib`        | Calculations and formatting                          |
| `frontend/tests/hooks`      | Shared React hooks                                   |
| `frontend/tests/components` | Forms and shared controls                            |
| `frontend/tests/pages`      | The whole app, page by page, with a fake API         |

Each file in `backend/tests/api` makes a temporary database named
`f_wallet_test_...`, with the same structure as the real one, and deletes it at
the end. `TEST_DB_HOST`, `TEST_DB_PORT` and `TEST_DB_USER` choose another
Postgres server.

In frontend tests "today" is always 15 June 2026. A request without a prepared
answer fails the test.

To run one file:

```bash
node --test backend/tests/api/budgets.test.js
```

```bash
npm run test:frontend -- tests/pages/accounts.test.jsx
```

Not tested: how the pages look, dragging, and a real iPhone.

## On GitHub

`.github/workflows/ci.yml` runs on every push and pull request, in three parts:

1. Formatting, lint (also finds unused code), build, and whether the backend loads
2. Backend tests, with their own Postgres
3. Frontend tests

On `main`, when all three pass, a fourth part publishes the app for the
[Raspberry Pi](raspberry-pi.md#updates).

Before pushing, fix the formatting with `npm run format`.
