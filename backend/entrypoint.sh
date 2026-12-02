#!/bin/sh
# Запуск бэкенда: миграции → руководитель → (пример курса) → сервер
set -e
python manage.py migrate --noinput
python manage.py ensure_admin
if [ "${SEED_DEMO:-0}" = "1" ] && [ ! -f /data/media/.seeded ]; then
  python manage.py seed_demo && mkdir -p /data/media && touch /data/media/.seeded
fi
exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --threads 2 --timeout 600 \
  --access-logfile - --error-logfile -
