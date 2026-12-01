#!/usr/bin/env bash
# ============================================================
#  Darul Arqam — установка на чистый сервер Ubuntu одной командой:
#     sudo bash scripts/install.sh
# ============================================================
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT_DIR="$(pwd)"

green() { printf "\033[32m%s\033[0m\n" "$*"; }
yellow() { printf "\033[33m%s\033[0m\n" "$*"; }
red() { printf "\033[31m%s\033[0m\n" "$*"; }
ask() { local q="$1" def="${2:-}" a; read -r -p "$q${def:+ [$def]}: " a; echo "${a:-$def}"; }

[ "$(id -u)" = "0" ] || { red "Запустите так: sudo bash scripts/install.sh"; exit 1; }

green "1/7  Проверяю систему…"
if ! command -v docker >/dev/null 2>&1; then
  yellow "Устанавливаю Docker (1–2 минуты)…"
  curl -fsSL https://get.docker.com | sh
fi
docker compose version >/dev/null 2>&1 || { red "Не найден docker compose"; exit 1; }

# Подкачка, чтобы сборка не падала на сервере с малой памятью
if [ "$(free -m | awk '/Mem:/ {print $2}')" -lt 3500 ] && ! swapon --show | grep -q swapfile; then
  yellow "Добавляю файл подкачки 2 ГБ…"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

green "2/7  Настройки сайта"
if [ -f .env ]; then
  yellow "Файл .env уже есть — использую его (чтобы начать заново, удалите .env)."
else
  DOMAIN=$(ask "Домен сайта без https:// (например darularqam.uz)")
  DOMAIN=$(echo "$DOMAIN" | sed -E 's#^https?://##; s#/.*$##' | tr 'A-Z' 'a-z')
  ADMIN_LOGIN=$(ask "Email руководителя (это логин для входа)")
  while true; do
    read -r -s -p "Пароль руководителя (не меньше 8 символов): " ADMIN_PASSWORD; echo
    case "$ADMIN_PASSWORD" in *"'"*|*'"'*|*' '*) red "Без кавычек и пробелов, пожалуйста"; continue;; esac
    [ ${#ADMIN_PASSWORD} -ge 8 ] && break; red "Слишком короткий пароль"
  done
  ADMIN_NAME=$(ask "Ваше имя (как показывать на сайте)" "Руководитель")
  CONTACT=$(ask "Ссылка на администратора (Telegram/WhatsApp)" "https://t.me/")
  SEED=$(ask "Добавить пример курса с 3 главами и рассказ? (д/н)" "д")
  TG_TOKEN=$(ask "Токен Telegram-бота от @BotFather (Enter — пропустить)" "")
  TG_NAME=""
  [ -n "$TG_TOKEN" ] && TG_NAME=$(ask "Имя бота без @ (например darul_arqam_bot)" | tr -d " @")
  AI_KEY=$(ask "Ключ ИИ-проверки Anthropic (Enter — пропустить)" "")
  gen() { openssl rand -hex "$1"; }
  umask 077
  cat > .env <<ENV
DOMAIN=$DOMAIN
SECRET_KEY=$(gen 32)
DB_PASSWORD=$(gen 16)
ADMIN_LOGIN=$ADMIN_LOGIN
ADMIN_PASSWORD='$ADMIN_PASSWORD'
ADMIN_NAME='${ADMIN_NAME//\'/}'
SCHOOL_CONTACT_URL='$CONTACT'
SCHOOL_CURRENCY=₽
SEED_DEMO=$([ "$SEED" = "д" ] || [ "$SEED" = "y" ] && echo 1 || echo 0)
TELEGRAM_BOT_TOKEN='$TG_TOKEN'
TELEGRAM_BOT_USERNAME='$TG_NAME'
TELEGRAM_WEBHOOK_SECRET=$(gen 16)
ANTHROPIC_API_KEY='$AI_KEY'
AI_MODEL=claude-sonnet-5-5
ENV
  chmod 600 .env
  green "Настройки сохранены в .env"
fi
set -a; . ./.env; set +a

green "3/7  Проверяю домен $DOMAIN…"
SERVER_IP=$(curl -fs4 https://api.ipify.org || true)
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk '{print $1; exit}' || true)
if [ -n "$SERVER_IP" ] && [ "$SERVER_IP" != "$DNS_IP" ]; then
  yellow "Внимание: домен $DOMAIN указывает на '${DNS_IP:-никуда}', а IP сервера $SERVER_IP."
  yellow "Добавьте у регистратора запись A: $DOMAIN → $SERVER_IP и подождите 5–30 минут."
  read -r -p "Продолжить всё равно? (д/н) [н]: " go; [ "${go:-н}" = "д" ] || exit 1
fi

green "4/7  Открываю порты (SSH, HTTP, HTTPS)…"
if [ -f /etc/iptables/rules.v4 ] && grep -q -- "-A INPUT -j REJECT" /etc/iptables/rules.v4; then
  # Oracle Cloud: свой файрвол iptables — открываем 80/443 в нём (ufw не включаем)
  for rule in "-p tcp --dport 80" "-p tcp --dport 443" "-p udp --dport 443"; do
    iptables -C INPUT $rule -m state --state NEW -j ACCEPT 2>/dev/null || \
      iptables -I INPUT "$(iptables -L INPUT --line-numbers | awk '/REJECT/{print $1; exit}' | grep . || echo 1)" $rule -m state --state NEW -j ACCEPT
    grep -q -- "-A INPUT $rule -m state --state NEW -j ACCEPT" /etc/iptables/rules.v4 || \
      sed -i "0,/-A INPUT -j REJECT/s//-A INPUT $rule -m state --state NEW -j ACCEPT\n-A INPUT -j REJECT/" /etc/iptables/rules.v4
  done
  yellow "Oracle: не забудьте открыть порты 80 и 443 в Security List (см. инструкцию)."
elif command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw allow 443/udp >/dev/null
  ufw --force enable >/dev/null
fi

green "5/7  Собираю и запускаю (первый раз 5–10 минут)…"
docker compose up -d --build

green "6/7  Жду, пока сайт запустится…"
for i in $(seq 1 60); do
  if docker compose exec -T backend curl -fs http://localhost:8000/api/health/ >/dev/null 2>&1; then ok=1; break; fi
  sleep 5
done
[ "${ok:-0}" = "1" ] || { red "Сервер не ответил. Посмотрите ошибки: docker compose logs backend --tail 100"; exit 1; }

if [ -n "${TELEGRAM_BOT_TOKEN:-}" ]; then
  docker compose exec -T backend python manage.py telegram_webhook || yellow "Telegram-бот не подключился — проверьте токен"
fi

green "7/7  Расписание: напоминания, сводка, ежедневный бэкап…"
CRON_FILE=/etc/cron.d/darul-arqam
cat > "$CRON_FILE" <<CRON
SHELL=/bin/bash
*/10 * * * * root cd $PROJECT_DIR && docker compose exec -T backend python manage.py send_reminders >/dev/null 2>&1
0 9 * * 1 root cd $PROJECT_DIR && docker compose exec -T backend python manage.py weekly_summary >/dev/null 2>&1
30 3 * * * root cd $PROJECT_DIR && bash scripts/backup.sh >/dev/null 2>&1
CRON
chmod 644 "$CRON_FILE"

echo
green "✅ Готово! Сайт: https://$DOMAIN"
green "   Вход руководителя: $ADMIN_LOGIN (пароль — который вы ввели)"
echo "   Если сайт сразу не открылся по https — подождите 1–2 минуты, сертификат выпускается автоматически."
echo "   Проверить, что всё работает: sudo bash scripts/check.sh"
