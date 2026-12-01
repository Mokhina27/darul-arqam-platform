"""Один раз после запуска: python manage.py telegram_webhook"""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from school import telegram


class Command(BaseCommand):
    help = "Подключает Telegram-бота к сайту (webhook)"

    def handle(self, *args, **opts):
        if not (settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_WEBHOOK_SECRET and settings.SITE_URL.startswith("https://")):
            raise CommandError("Заполните TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET и SITE_URL (https://…) в .env")
        self.stdout.write(str(telegram.set_webhook()))
