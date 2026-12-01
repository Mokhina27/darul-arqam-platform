#!/usr/bin/env bash
# Восстановить из бэкапа:  sudo bash scripts/restore.sh /root/darul-backups/db_ДАТА.sql.gz [/root/darul-backups/media_ДАТА.tar.gz]
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f "${1:-}" ] || { echo "Укажите файл db_….sql.gz"; exit 1; }
read -r -p "База будет заменена данными из бэкапа. Продолжить? (д/н): " a; [ "$a" = "д" ] || exit 1
docker compose stop backend
docker compose exec -T db psql -U darul -d postgres -c "DROP DATABASE IF EXISTS darul;" -c "CREATE DATABASE darul OWNER darul;"
gunzip -c "$1" | docker compose exec -T db psql -U darul -d darul >/dev/null
docker compose start backend
if [ -f "${2:-}" ]; then docker compose exec -T backend sh -c "rm -rf /data/media && tar -xzf - -C /data" < "$2"; fi
echo "✅ Восстановлено"
