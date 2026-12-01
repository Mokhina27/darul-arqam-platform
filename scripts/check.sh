#!/usr/bin/env bash
# Проверка, что всё работает:  sudo bash scripts/check.sh
set -uo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
echo "— Контейнеры:"; docker compose ps
echo "— Сайт:"; curl -fsS -o /dev/null -w "https://$DOMAIN → %{http_code}\n" "https://$DOMAIN/" || echo "сайт не открывается по https"
echo "— API:"; curl -fsS "https://$DOMAIN/api/health/" && echo
echo "— Проверка настроек Django:"; docker compose exec -T backend python manage.py check --deploy --fail-level ERROR
echo "— Автотесты (1–2 минуты):"; docker compose exec -T backend python manage.py test school --noinput -v 1
