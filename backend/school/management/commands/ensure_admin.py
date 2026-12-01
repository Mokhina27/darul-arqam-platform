"""Создаёт руководителя из переменных ADMIN_LOGIN / ADMIN_PASSWORD / ADMIN_NAME, если его ещё нет."""
import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from school.models import Profile, SiteSettings


class Command(BaseCommand):
    help = "Создаёт аккаунт руководителя при первом запуске"

    def handle(self, *args, **opts):
        SiteSettings.get()
        login = os.environ.get("ADMIN_LOGIN", "").strip().lower()
        password = os.environ.get("ADMIN_PASSWORD", "")
        if not login or not password:
            self.stdout.write("ADMIN_LOGIN/ADMIN_PASSWORD не заданы — пропускаю")
            return
        User = get_user_model()
        if User.objects.filter(username=login).exists():
            self.stdout.write(f"Руководитель {login} уже есть")
            return
        user = User.objects.create_superuser(username=login, email=login if "@" in login else "", password=password)
        Profile.objects.update_or_create(user=user, defaults={
            "role": Profile.ADMIN, "full_name": os.environ.get("ADMIN_NAME", "Руководитель")})
        self.stdout.write(self.style.SUCCESS(f"Создан руководитель {login}"))
