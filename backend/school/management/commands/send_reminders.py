"""Напоминание «урок через час». Запускать каждые 10–15 минут (cron):
*/10 * * * * docker compose exec -T backend python manage.py send_reminders
"""
import datetime

from django.core.management.base import BaseCommand
from django.utils import timezone

from school import telegram
from school.models import Group, Profile


class Command(BaseCommand):
    help = "Отправляет ученицам и преподавателю напоминание за час до урока"

    def handle(self, *args, **opts):
        now = timezone.localtime()
        sent = 0
        for g in Group.objects.exclude(lesson_time=None).select_related("teacher__profile"):
            if now.weekday() not in (g.lesson_days or []):
                continue
            start = timezone.make_aware(datetime.datetime.combine(now.date(), g.lesson_time), timezone.get_current_timezone())
            minutes = (start - now).total_seconds() / 60
            if not 0 < minutes <= 65:
                continue
            if g.last_reminder_at and (now - g.last_reminder_at).total_seconds() < 6 * 3600:
                continue
            text = f"⏰ Урок через {round(minutes)} мин — <b>{g.name}</b>, начало в {g.lesson_time.strftime('%H:%M')}."
            button = ("Подключиться к уроку", g.meeting_url) if g.meeting_url else telegram.site_button()
            members = [p.user for p in Profile.objects.filter(group=g, role=Profile.STUDENT).select_related("user")]
            telegram.notify_many(members + ([g.teacher] if g.teacher else []), text, button)
            g.last_reminder_at = now
            g.save(update_fields=["last_reminder_at"])
            sent += 1
        self.stdout.write(f"Напоминаний: {sent}")
