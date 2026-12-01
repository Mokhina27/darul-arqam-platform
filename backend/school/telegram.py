"""Уведомления в Telegram через бота. Без токена — тихо ничего не делает."""
import json
import logging
import secrets
import threading
import urllib.request

from django.conf import settings

log = logging.getLogger(__name__)


def _api(method, payload):
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        return None
    req = urllib.request.Request(f"https://api.telegram.org/bot{token}/{method}",
                                 data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return json.loads(r.read().decode())
    except Exception as e:  # noqa: BLE001 — уведомление не должно ломать основное действие
        log.warning("telegram %s failed: %s", method, e)
        return None


def send(chat_id, text, button=None):
    """Отправить сообщение в фоне. button = (текст, ссылка)."""
    if not chat_id or not settings.TELEGRAM_BOT_TOKEN:
        return
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True}
    if button:
        payload["reply_markup"] = {"inline_keyboard": [[{"text": button[0], "url": button[1]}]]}
    threading.Thread(target=_api, args=("sendMessage", payload), daemon=True).start()


def notify(user, text, button=None):
    p = getattr(user, "profile", None)
    if p and p.telegram_chat_id:
        send(p.telegram_chat_id, text, button)


def notify_many(users, text, button=None):
    for u in users:
        notify(u, text, button)


def site_button(label="Открыть кабинет", hash_=""):
    url = settings.SITE_URL.rstrip("/") + "/" + (f"#{hash_}" if hash_ else "")
    return (label, url) if settings.SITE_URL.startswith("https://") else None


def link_code(profile):
    if not profile.telegram_code:
        profile.telegram_code = secrets.token_urlsafe(12).replace("-", "").replace("_", "")[:16]
        profile.save(update_fields=["telegram_code"])
    return profile.telegram_code


def set_webhook():
    url = f"{settings.SITE_URL.rstrip('/')}/api/telegram/webhook/{settings.TELEGRAM_WEBHOOK_SECRET}/"
    return _api("setWebhook", {"url": url, "allowed_updates": ["message"]})
