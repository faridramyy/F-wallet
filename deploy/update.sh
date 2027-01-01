#!/bin/bash
# Runs every few minutes on the Pi: when GitHub has published a new image, saves
# a backup, applies database changes and starts the new version.
set -euo pipefail
cd "$(dirname "$0")"
image=ghcr.io/faridramyy/f-wallet:latest

docker compose pull -q app
new=$(docker image inspect -f '{{.Id}}' "$image")
running=$(docker inspect -f '{{.Image}}' "$(docker compose ps -aq app)" 2> /dev/null || true)
[ "$new" = "$running" ] && exit 0
# A version that failed is not tried again; the next push is.
[ "$new" = "$(cat failed-image 2> /dev/null || true)" ] && exit 0

echo "$new" > failed-image
docker compose up -d --wait database
./backup.sh
docker compose run --rm app node backend/src/database/migrate.js
docker compose up -d --wait --wait-timeout 120
rm failed-image
docker image prune -f --filter label=org.opencontainers.image.source=https://github.com/faridramyy/F-wallet > /dev/null
echo "Updated to $new"
