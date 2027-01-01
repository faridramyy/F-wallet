#!/bin/bash
# Run on the Raspberry Pi with sudo, in the folder with these files. Starts the
# app, gives it a private Tailscale address and turns on updates and backups.
# With a restore.dump next to it, an empty database is first filled from that.
# Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
folder=$PWD
umask 077
sql() { docker compose exec -T database psql -U postgres -v ON_ERROR_STOP=1 -Atc "$1"; }

for name in CORS_ORIGIN TAILSCALE_LOGIN LOCAL_USER_ID LOCAL_USER_EMAIL; do
  grep -q "^$name=." .env || { echo "Set $name in $folder/.env first."; exit 1; }
done

docker compose pull
docker compose up -d --wait database
if [ -f restore.dump ] && [ "$(sql "SELECT to_regclass('f_wallet.users') IS NULL")" = t ]; then
  docker compose exec -T database pg_restore -U postgres -d postgres \
    --single-transaction --no-owner --no-privileges < restore.dump
  echo "Backup restored"
fi
docker compose run --rm app node backend/src/database/migrate.js
docker compose up -d --wait --wait-timeout 120

unit() { # name, script, when
  cat > "/etc/systemd/system/f-wallet-$1.service" << UNIT
[Unit]
Description=F-wallet $1
Requires=docker.service
After=docker.service network-online.target

[Service]
Type=oneshot
ExecStart=$folder/$2
UNIT
  cat > "/etc/systemd/system/f-wallet-$1.timer" << UNIT
[Unit]
Description=F-wallet $1

[Timer]
$3

[Install]
WantedBy=timers.target
UNIT
  chmod 644 /etc/systemd/system/f-wallet-"$1".*
}
unit update update.sh $'OnBootSec=2min\nOnUnitInactiveSec=5min'
unit backup backup.sh $'OnCalendar=*-*-* 03:30\nPersistent=true'
systemctl daemon-reload
systemctl enable --now f-wallet-update.timer f-wallet-backup.timer
./backup.sh

# Prints a link the first time, to turn on HTTPS for your Tailscale network.
tailscale serve --bg 4010
echo "Open $(sed -n 's/^CORS_ORIGIN=//p' .env)"
