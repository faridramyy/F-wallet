# Setup

## What you need

- Node 24
- Postgres 18, with its commands (`initdb`, `pg_ctl`, `psql`, `pg_dump`) on
  your path

## On a new computer

Run these from the project folder.

1. Install the packages and make the settings files:

   ```bash
   npm install
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

2. In `backend/.env`, set `LOCAL_USER_ID` and `LOCAL_USER_EMAIL`. To use a
   backup from another computer, use the same values as there: the app only
   shows the data of this user.

3. Make the database:

   ```bash
   initdb -D data/postgres -U postgres --auth=trust -E UTF8
   printf "port = 5498\nlisten_addresses = '127.0.0.1'\n" >> data/postgres/postgresql.conf
   npm run db:start
   ```

4. Fill it, in one of two ways:
   - Start empty: `npm run migrate`
   - Use a backup: see [Restoring a backup](database.md#restoring-a-backup)

5. Start the app with `npm run dev` and open http://localhost:5174.

## Settings files

Both files are ignored by git, and every line in them is explained there. After
a change, restart the app.

`backend/.env`

| Name                                | Meaning                                   |
| ----------------------------------- | ----------------------------------------- |
| `NODE_ENV`                          | `development` logs every request          |
| `PORT`                              | Port of the API                           |
| `CORS_ORIGIN`                       | The only web address that may use the API |
| `DB_HOST`, `DB_PORT`, `DB_USER`     | How to reach Postgres                     |
| `DB_DATABASE_NAME`                  | The database inside it                    |
| `DB_MAX_CONNECTIONS`                | Most connections open at once             |
| `LOCAL_USER_ID`, `LOCAL_USER_EMAIL` | Whose data the app shows                  |

`frontend/.env`

| Name                | Meaning            |
| ------------------- | ------------------ |
| `VITE_API_BASE_URL` | Address of the API |

## Changing a port

| Port | Used by  | Change it in                                                                                                     |
| ---- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| 5174 | Frontend | `frontend/vite.config.js` and `CORS_ORIGIN`                                                                      |
| 4010 | API      | `PORT` and `VITE_API_BASE_URL`                                                                                   |
| 5498 | Postgres | `DB_PORT`, `data/postgres/postgresql.conf`, `db:backup` in `package.json`, and `TEST_DB_PORT` when running tests |
