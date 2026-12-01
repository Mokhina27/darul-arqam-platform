#!/usr/bin/env bash
# Бэкап базы и файлов (домашки, книги, аудио). Хранится 14 последних.  sudo bash scripts/backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DIR=/root/darul-backups; mkdir -p "$DIR"; STAMP=$(date +%Y-%m-%d_%H-%M)
docker compose exec -T db pg_dump -U darul darul | gzip > "$DIR/db_$STAMP.sql.gz"
docker compose exec -T backend tar -czf - -C /data media > "$DIR/media_$STAMP.tar.gz"
ls -1t "$DIR"/db_*.sql.gz | tail -n +15 | xargs -r rm -f
ls -1t "$DIR"/media_*.tar.gz | tail -n +15 | xargs -r rm -f
echo "Бэкап: $DIR/db_$STAMP.sql.gz и media_$STAMP.tar.gz"
