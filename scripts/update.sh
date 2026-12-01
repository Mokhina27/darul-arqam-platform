#!/usr/bin/env bash
# Обновить сайт после изменений в коде:  sudo bash scripts/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
echo "1/4  Бэкап перед обновлением…"; bash scripts/backup.sh
echo "2/4  Забираю новую версию из GitHub…"; git fetch && git reset --hard @{u}
echo "3/4  Пересобираю и перезапускаю…"; docker compose up -d --build
echo "4/4  Проверяю…"
for i in $(seq 1 40); do
  docker compose exec -T backend curl -fs http://localhost:8000/api/health/ >/dev/null 2>&1 && { echo "✅ Обновлено, сайт работает"; docker image prune -f >/dev/null; exit 0; }
  sleep 5
done
echo "❌ Сервер не ответил. Ошибки: docker compose logs backend --tail 100"
echo "   Откатить: git log --oneline (найдите прошлую версию), git checkout <номер> && docker compose up -d --build"
exit 1
