<div align="center">

<img src="frontend/public/icon-192.png" alt="" width="88" />

# F-wallet

**A personal finance app that I built, host and use every day.**

Accounts, budgets, recurring payments, monthly reports and grocery prices, on my
own Raspberry Pi instead of someone else's cloud.

[![CI](https://github.com/faridramyy/F-wallet/actions/workflows/ci.yml/badge.svg)](https://github.com/faridramyy/F-wallet/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_4-0f172a?logo=tailwindcss&logoColor=38bdf8)
![Node.js 24](https://img.shields.io/badge/Node.js_24-233056?logo=nodedotjs&logoColor=5fa04e)
![Express 5](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL_18-4169e1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ed?logo=docker&logoColor=white)
![Raspberry Pi](https://img.shields.io/badge/Raspberry_Pi-a22846?logo=raspberrypi&logoColor=white)

[The idea](#-the-idea) · [Features](#-features) · [How it works](#-how-it-works) · [Design choices](#-design-choices) · [Run it](#-run-it)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/dashboard-light.webp" />
  <img src="docs/images/dashboard-dark.webp" alt="The dashboard: net worth, income, spending and savings of the month, and a chart of the last 12 months" />
</picture>

<sub>Every name and amount in these pictures is invented.</sub>

</div>

## 💡 The idea

Most budgeting apps want your bank login and keep your financial history on
their servers. I wanted the opposite: one place that answers **"where did my
money go, and what can I still spend?"**, with data that never leaves hardware I
own.

F-wallet is the result. It runs in two containers on a Raspberry Pi, opens on my
phone and laptop through a private network, records Apple Pay payments through
an iPhone Shortcut, and updates itself when I push to `main`.

## ✨ Features

### 📅 See the whole month

Each day shows what was paid. Recurring payments that are still to come are
faded, so there are no surprises. Below it, this month's spending is drawn
against last month's, day by day.

![A calendar with each day's transactions, above the spending charts](docs/images/calendar.webp)

### 🎯 Budgets that say how you are doing

Limits per category, with sub-categories that count toward their parent. Bars
turn amber from 80%, and red for the part that went over. Press a category to
see the transactions behind the number.

![Categories with their spending and limits](docs/images/categories.webp)

### 📊 A report for every finished month

What came in, what went out, what was left over, and each category against its
limit.

![The report of October, compared with the budget](docs/images/report.webp)

### And the rest

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/transactions.webp" alt="Transactions with search and filters" /><br />
      <b>🔎 Transactions</b><br />
      Search, filters, partial refunds, transfers between currencies, and a
      trash to restore from.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/recurring.webp" alt="Recurring transactions and what is coming up" /><br />
      <b>🔁 Recurring payments</b><br />
      Rent, salary and subscriptions add themselves on their date. Pause a rule
      or skip one payment.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/accounts.webp" alt="Accounts with balances and credit card debt" /><br />
      <b>💳 Accounts</b><br />
      Bank accounts, cash and credit cards, with debt, limits and due dates.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/groceries.webp" alt="The best price of each product across stores" /><br />
      <b>🛒 Groceries</b><br />
      Which store is cheapest, whatever the package size. Tick a product on the
      shopping list, and its price goes into the log.
    </td>
  </tr>
</table>

Also: 🔔 budget and payment notifications · 🍎
[Apple Pay through an iPhone Shortcut](docs/iphone-shortcut.md) · 🙈 one button
to hide every amount · 🌗 light and dark theme · 🧾 an activity log. All of it is
described in [docs/features.md](docs/features.md).

### 📱 Designed for the phone first

<p align="center">
  <img src="docs/images/phone-dashboard.webp" alt="The dashboard on a phone" width="24%" />
  <img src="docs/images/phone-categories.webp" alt="Budgets on a phone" width="24%" />
  <img src="docs/images/phone-transactions.webp" alt="Transactions on a phone" width="24%" />
  <img src="docs/images/phone-groceries.webp" alt="The shopping list on a phone, with the best store for each product" width="24%" />
</p>

## 🔧 How it works

```mermaid
flowchart LR
  phone["📱 Phone and laptop"] -->|"Tailscale, a private network"| api
  pay["🍎 Apple Pay Shortcut"] -->|"API token"| api

  subgraph pi["🍓 Raspberry Pi, in Docker"]
    api["Express API<br/>also serves the React app"] --> db[("PostgreSQL")]
    db --> backup["Backup every night"]
  end
```

| Part        | Made with                                         |
| ----------- | ------------------------------------------------- |
| 🎨 Frontend | React 19, Vite, Tailwind CSS 4, React Router      |
| ⚙️ API      | Node.js 24, Express 5, plain SQL without an ORM   |
| 🗄️ Database | PostgreSQL 18                                     |
| ✅ Shared   | Zod validation rules, used by browser and API     |
| 🧪 Tests    | Node test runner, Vitest, Testing Library         |
| 🚀 Delivery | GitHub Actions, GitHub Container Registry, Docker |

**From a push to the Raspberry Pi**

```mermaid
flowchart LR
  push["Push to main"] --> ci["Lint, build<br/>and all tests"]
  ci --> image["Publish<br/>Docker image"]
  image --> pull["The Pi finds it<br/>within 5 minutes"]
  pull --> save["Back up and<br/>migrate"]
  save --> live["New version<br/>is live"]
```

## 🧠 Design choices

- **Money is whole cents, never decimals.** `$19.99` is stored as `1999`, so
  sums have no rounding errors.
- **Balances are calculated, not stored.** A balance is the opening amount plus
  its entries, so it cannot drift away from the transactions.
- **One set of validation rules.** The forms and the API import the same file,
  so they cannot disagree about what is valid.
- **Plain SQL.** Queries stay readable and use what Postgres is good at. A
  change to several tables is saved completely or not at all.
- **Private by design.** There is no public address and no password to steal:
  the app is only reachable in my Tailscale network and accepts one account.
  API tokens are stored as hashes and can only add transactions.
- **The Pi pulls its updates.** GitHub has no access to my home network, and a
  backup is saved before every update.
- **Retries are safe.** A Shortcut can send an idempotency key, so a payment
  sent twice is recorded once.
- **Tests use the real thing.** API tests run against a temporary Postgres
  database, and page tests click through the whole app. There are more than 260
  tests, and all must pass before a version is published.

More in [docs/architecture.md](docs/architecture.md).

## 🚀 Run it

You need Node 24 and Postgres 18. The first time, follow
[docs/setup.md](docs/setup.md). After that:

```bash
npm run dev
```

Then open http://localhost:5174. Ctrl+C stops the app; the database keeps
running.

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Starts the database, saves a backup, starts the app |
| `npm run db:start`  | Starts only the database                            |
| `npm run db:backup` | Saves a backup now                                  |
| `npm run migrate`   | Applies new database changes                        |
| `npm test`          | Runs every test, never on your data                 |
| `npm run lint`      | Looks for mistakes and unused code                  |
| `npm run format`    | Fixes the formatting of all files                   |
| `npm run build`     | Builds the frontend into `frontend/dist`            |

> [!WARNING]
> Your data is in the `data` folder, which git ignores. Never run `git clean -x`
> here: it would delete the database and its backups. Copy `data/backups` to
> another disk now and then.

## 📚 Documentation

| File                                               | About                                              |
| -------------------------------------------------- | -------------------------------------------------- |
| [docs/features.md](docs/features.md)               | What each page does and the rules behind it        |
| [docs/architecture.md](docs/architecture.md)       | The parts, how they connect, where the code is     |
| [docs/api.md](docs/api.md)                         | Every address of the API                           |
| [docs/database.md](docs/database.md)               | Tables, backups, restoring, changing the structure |
| [docs/frontend.md](docs/frontend.md)               | How the pages get, change and show data            |
| [docs/testing.md](docs/testing.md)                 | Tests and the checks on GitHub                     |
| [docs/raspberry-pi.md](docs/raspberry-pi.md)       | The app for daily use: access, updates, backups    |
| [docs/iphone-shortcut.md](docs/iphone-shortcut.md) | Apple Pay payments and API tokens                  |
| [docs/setup.md](docs/setup.md)                     | Installing on a new computer, the settings files   |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Common problems                                    |
