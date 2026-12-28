#!/usr/bin/env bash
# #115 Daily database backup for Tech Family Hub.
#
#   ./scripts/backup-db.sh                 # one backup now
#   crontab -e  ->  30 2 * * * /path/to/tech-family-hub/scripts/backup-db.sh >> /var/log/thf-backup.log 2>&1
#
# Settings (environment variables, or put them in scripts/backup.env which this script reads):
#   PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE  where the database is (plain server, cPanel, VPS)
#   USE_DOCKER=1                                 use the `db` container from docker-compose instead
#   BACKUP_DIR=./backups                         where dump files go (never inside a public web folder)
#   KEEP_DAYS=14                                 older local dumps are deleted
#   RCLONE_REMOTE=gdrive:thf-backups             optional: copy each dump to cloud storage with rclone
#
# Dumps contain members' personal data: keep them private and encrypted when off the server.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
[ -f "$here/backup.env" ] && . "$here/backup.env"

BACKUP_DIR="${BACKUP_DIR:-$here/../backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
PGDATABASE="${PGDATABASE:-techfamilyhub}"
stamp="$(date +%Y-%m-%d_%H%M)"
file="techfamilyhub_${stamp}.dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

if [ "${USE_DOCKER:-0}" = "1" ]; then
  docker compose -f "$here/../docker-compose.yml" exec -T db \
    pg_dump -U "${PGUSER:-postgres}" -d "$PGDATABASE" --format=custom --compress=9 > "$BACKUP_DIR/$file"
else
  pg_dump --format=custom --compress=9 --file="$BACKUP_DIR/$file" "$PGDATABASE"
fi

# A dump that cannot be listed is broken: fail loudly so the cron log shows it.
if ! pg_restore --list "$BACKUP_DIR/$file" > /dev/null 2>&1; then
  echo "$(date -Is) BACKUP FAILED: $file is not a readable dump" >&2
  exit 1
fi
echo "$(date -Is) backup ok: $file ($(du -h "$BACKUP_DIR/$file" | cut -f1))"

if [ -n "${RCLONE_REMOTE:-}" ]; then
  rclone copy "$BACKUP_DIR/$file" "$RCLONE_REMOTE" && echo "$(date -Is) copied to $RCLONE_REMOTE"
fi

find "$BACKUP_DIR" -name 'techfamilyhub_*.dump' -type f -mtime +"$KEEP_DAYS" -delete
