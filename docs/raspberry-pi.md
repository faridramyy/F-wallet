# On the Raspberry Pi

The app you use every day runs on a Raspberry Pi, in two containers: the app
(the API, which also serves the frontend) and Postgres 18. `npm run dev` on a
computer is only for working on the code and has a database of its own. The two
do not share data.

## Who can open it

There is still no password. Instead:

- The app listens only on the Pi itself. Tailscale Serve passes requests on to
  it, so only devices in your Tailscale network can reach it, not your Wi-Fi or
  the internet.
- Tailscale tells the app which account is asking. The app refuses every
  account except `TAILSCALE_LOGIN`.

Anyone who can use your unlocked phone or computer can open the app. Never turn
on Tailscale Funnel for it: that opens it to the internet.

## Updates

1. You push to `main` and the checks on GitHub pass.
2. GitHub publishes the image `ghcr.io/faridramyy/f-wallet`. It is public, like
   the code, and has no data or settings in it (`.dockerignore`).
3. Within about five minutes the Pi sees it. It saves a backup, applies new
   migrations and starts the new version (`deploy/update.sh`).

GitHub has no access to the Pi. A push with `[skip ci]` publishes nothing.

If a version does not start, the Pi does not try it again: push a fix, or
delete the file `failed-image` to retry the same one. To see what happened:

```bash
journalctl -u f-wallet-update -n 50
```

Changes to the files in `deploy` are not part of the image. Copy them to the Pi
yourself and run `sudo ./install.sh` again.

## Backups

Every night at 03:30 and before every update, in `~/f-wallet/backups` on the Pi.
Those older than 30 days are deleted. They are on the same card as the
database, so copy them to your computer now and then:

```bash
scp -r you@your-pi.local:f-wallet/backups data/
```

To restore one, on the Pi in `~/f-wallet`. This replaces everything in the app:

```bash
sudo ./backup.sh
sudo docker compose stop app
sudo cat backups/<file>.dump | sudo docker compose exec -T database pg_restore -U postgres -d postgres --clean --if-exists --no-owner --no-privileges
sudo docker compose start app
```

## Installing

The Pi needs Docker and Tailscale.

1. Copy the files in `deploy` to `~/f-wallet` on the Pi.
2. There, copy `.env.example` to `.env` and fill it in.
3. To start with existing data, add a backup named `restore.dump`.
4. Run `sudo ./install.sh`. The first time, open the link it prints to turn on
   HTTPS. The Pi's Tailscale name then appears in a public list of
   certificates.
