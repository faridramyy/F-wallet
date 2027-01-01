#!/bin/bash
# Saves a backup of the database on the Pi. Those older than 30 days are deleted.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p backups
file=backups/$(date +%Y-%m-%d_%H%M%S).dump
trap 'rm -f "$file.part"' EXIT
docker compose exec -T database pg_dump -U postgres -Fc postgres > "$file.part"
docker compose exec -T database pg_restore -l < "$file.part" > /dev/null
mv "$file.part" "$file"
chown -R --reference=. backups # so they can be copied without sudo
find backups -name '*.dump' -mtime +30 -delete
echo "Saved $file"
