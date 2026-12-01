"""Сводка руководителю в Telegram. Запускать раз в неделю (cron):
0 9 * * 1 docker compose exec -T backend python manage.py weekly_summary
"""
import datetime

from django.core.management.base import BaseCommand
from django.db.models import Sum
from django.utils import timezone

from school import telegram
from school.models import Application, Charge, Homework, Lesson, Payment, Profile
from school.serializers import display_name
from school.services import month_start


class Command(BaseCommand):
    help = "Отправляет руководителю недельную сводку"

    def handle(self, *args, **opts):
        week_ago = timezone.now() - datetime.timedelta(days=7)
        pending = Homework.objects.filter(status=Homework.PENDING).select_related("student__profile__group__teacher__profile")
        by_teacher = {}
        for h in pending:
            g = getattr(h.student.profile, "group", None)
            name = display_name(g.teacher) if g and g.teacher else "без преподавателя"
            by_teacher[name] = by_teacher.get(name, 0) + 1
        m = month_start()
        charged = Charge.objects.filter(period=m).aggregate(s=Sum("amount"))["s"] or 0
        received = Payment.objects.filter(charge__period=m).aggregate(s=Sum("amount"))["s"] or 0
        lines = [
            "📊 <b>Неделя в Darul Arqam</b>",
            f"Проведено уроков: {Lesson.objects.filter(created_at__gte=week_ago).count()}",
            f"Сдано домашек: {Homework.objects.filter(created_at__gte=week_ago).count()}",
            f"Ждут проверки: {pending.count()}" + ("".join(f"\n  • {n}: {c}" for n, c in by_teacher.items()) if by_teacher else ""),
            f"Оплата за месяц: получено {received:,} из {charged:,}".replace(",", " "),
            f"Новых заявок: {Application.objects.filter(status=Application.NEW).count()}",
            f"Новых учениц без группы: {Profile.objects.filter(role=Profile.STUDENT, group=None).count()}",
        ]
        admins = [p.user for p in Profile.objects.filter(role=Profile.ADMIN).select_related("user")]
        telegram.notify_many(admins, "\n".join(lines), telegram.site_button())
        self.stdout.write("\n".join(lines))
