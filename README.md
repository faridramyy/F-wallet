# F-wallet

A personal finance app that runs on your own Raspberry Pi or computer:
accounts, transactions, budgets, recurring payments and grocery prices. A React
frontend, an Express API and a Postgres database. There is no sign-in: on a
computer the API only accepts requests from that computer, and on the Pi only
from your own Tailscale account.

The app for daily use is on the Pi, and updates itself after a push to `main`:
see [docs/raspberry-pi.md](docs/raspberry-pi.md). The rest of this page is about
running it on a computer, to work on the code.

## Run it

```bash
npm run dev
```

Then open http://localhost:5174. Ctrl+C stops the app; the database keeps
running.

First time on this computer? See [docs/setup.md](docs/setup.md).

## Your data

Everything is in the `data` folder, which git ignores: the live database in
`data/postgres` and a backup from every start in `data/backups`. Copy
`data/backups` to another disk now and then, and never run `git clean -x` here:
it would delete the `data` folder. More in [docs/database.md](docs/database.md).

## Commands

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

## Documentation

| File                                               | About                                              |
| -------------------------------------------------- | -------------------------------------------------- |
| [docs/setup.md](docs/setup.md)                     | Installing on a new computer, the settings files   |
| [docs/raspberry-pi.md](docs/raspberry-pi.md)       | The app for daily use: access, updates, backups    |
| [docs/features.md](docs/features.md)               | What each page does and the rules behind it        |
| [docs/architecture.md](docs/architecture.md)       | The parts, how they connect, where the code is     |
| [docs/database.md](docs/database.md)               | Tables, backups, restoring, changing the structure |
| [docs/api.md](docs/api.md)                         | Every address of the API                           |
| [docs/frontend.md](docs/frontend.md)               | How the pages get, change and show data            |
| [docs/iphone-shortcut.md](docs/iphone-shortcut.md) | Apple Pay payments and API tokens                  |
| [docs/testing.md](docs/testing.md)                 | Tests and the checks on GitHub                     |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Common problems                                    |
