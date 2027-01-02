# Architecture

Three programs run on your computer. Nothing is sent to a server elsewhere. On
the Raspberry Pi the API also serves the built frontend, so there are two; see
[raspberry-pi.md](raspberry-pi.md).

```
Browser                    API                         Database
http://localhost:5174 ---> http://localhost:4010 ---> 127.0.0.1:5498
React (Vite)               Express                     Postgres 18
frontend/                  backend/                    data/postgres
```

`npm run dev` first starts Postgres if it is not running and saves a backup,
then starts the API and the frontend together. Both restart or refresh by
themselves when their code changes.

## Folders

| Folder                            | What is in it                                                   |
| --------------------------------- | --------------------------------------------------------------- |
| `frontend/src/pages`              | One file per page                                               |
| `frontend/src/components`         | Parts of the pages, one folder per subject; `ui` has the basics |
| `frontend/src/hooks`              | Behaviour shared by components: forms, actions, loading         |
| `frontend/src/lib`                | Calculations and formatting, without any React                  |
| `backend/src/modules`             | One folder per subject, see below                               |
| `backend/src/middleware`          | Steps that run around requests: user, checks, errors            |
| `backend/src/database`            | Connection, migrations, the saved order of lists                |
| `backend/src/utils`               | Answers, errors, dates and SQL pieces used by every module      |
| `shared`                          | Rules used by both sides                                        |
| `backend/tests`, `frontend/tests` | Tests                                                           |
| `data`                            | Your database and backups; ignored by git                       |
| `deploy`                          | What the Raspberry Pi needs to run the app                      |

`shared` has two files. `validation.js` holds the rules for every form, so the
browser and the API refuse the same things. `schedule.js` works out the dates
of recurring transactions, so the calendar shows the dates the API will use.

A folder in `modules` has up to four kinds of file:

- `*.routes.js`: the addresses, and which check and handler each one uses
- `*.schema.js`: what a request may contain
- `*.controller.js`: the handlers, one per address
- `*.service.js`: SQL and calculations that other modules use too

Handlers throw `createError(message, status)` and Express passes it on, so they
need no `try`. SQL helpers take `run`: `query`, or the function `transaction()`
gives, so the same helper works inside and outside a database transaction.

## What happens to a request

For example, adding a transaction (`POST /api/v1/transactions`):

1. `app.js` refuses requests from other websites or other computers.
2. `modules/activity` prepares to write the change to the activity log. For an
   update it reads the record first, to see later which fields changed.
3. `middleware/auth.js` decides who is asking. A request from the app is always
   the user in `backend/.env`. One with an API token is that token's owner.
4. `middleware/validate.js` checks the request against `shared/validation.js`.
5. The controller runs the SQL. Changes to several tables happen in one
   database transaction: all of them are saved, or none.
6. The answer is `{ "success": true, "data": ... }`. A problem goes to
   `middleware/error-handler.js`, which answers
   `{ "success": false, "message": ... }`. Details of unexpected errors are
   only written to the terminal.

## Users and security

There is no sign-in and no password. On a computer, two things protect the data
(for the Pi, see [raspberry-pi.md](raspberry-pi.md#who-can-open-it)):

- The API and Postgres listen on `127.0.0.1`, which other computers and phones
  cannot reach.
- The API refuses requests that come from any web page except the app itself,
  so a website open in your browser cannot read your data.

Anyone who can use your account on this computer can open the app.

Every table with your data still has a `user_id`, and every query filters on it.

## Work done by itself

`backend/src/modules/jobs.js` runs when the app opens and every hour:

- creates coming recurring transactions, and posts those that are due
- adds a report for each finished month

The hourly run in `server.js` also deletes saved answers for repeated API token
requests after 24 hours.
