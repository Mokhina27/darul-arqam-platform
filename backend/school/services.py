"""Уроки, оплата учениц (по месяцам) и оплата преподавателям."""
import datetime

from django.db.models import Count, Q, Sum
from django.utils import timezone

from . import telegram
from .models import Charge, Group, Lesson, Profile, TeacherPayout
from .permissions import student_group


# ---------- месяцы ----------
def month_start(d=None):
    d = d or timezone.localdate()
    return d.replace(day=1)


def next_month(d):
    return (d.replace(day=28) + datetime.timedelta(days=4)).replace(day=1)


def parse_period(value):
    """'2026-11' → date(2026, 11, 1); пусто — текущий месяц."""
    if not value:
        return month_start()
    try:
        y, m = str(value)[:7].split("-")
        return datetime.date(int(y), int(m), 1)
    except (ValueError, TypeError):
        return month_start()


MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"]


def period_str(d):
    return d.strftime("%Y-%m")


# ---------- уроки ----------
def progress(group):
    done = group.lessons.filter(package_no=group.package_no).count()
    return {"package_no": group.package_no, "size": group.package_size, "done": done, "remind_after": group.remind_after}


def student_subscription(user):
    g = student_group(user)
    if not g:
        return None
    p = progress(g)
    p["lessons"] = [
        {"date": str(x["date"]), "chapter_num": x["chapter_num"], "note": x["note"], "absent": user.id in (x["absent"] or [])}
        for x in g.lessons.filter(package_no=g.package_no).order_by("date", "id").values("date", "chapter_num", "note", "absent")
    ]
    return p


def mark_lesson(group, user, date, chapter_num=None, note="", absent=None):
    """Отметить проведённый урок. Если абонемент заполнен — начинается следующий."""
    if group.lessons.filter(package_no=group.package_no).count() >= group.package_size:
        group.package_no += 1
        group.save(update_fields=["package_no"])
    lesson = Lesson.objects.create(
        group=group, package_no=group.package_no, date=date, chapter_num=chapter_num, note=note[:300], marked_by=user,
        teacher=group.teacher, teacher_fee=group.teacher_rate if group.teacher_rate_type == "lesson" else 0,
        absent=[int(x) for x in (absent or []) if str(x).isdigit()])
    ensure_charges(group)
    return lesson


def unmark_lesson(lesson):
    g = lesson.group
    was_current = lesson.package_no == g.package_no
    lesson.delete()
    if was_current and g.package_no > 1 and not g.lessons.filter(package_no=g.package_no).exists():
        g.package_no -= 1
        g.save(update_fields=["package_no"])


# ---------- оплата учениц ----------
def ensure_charges(group):
    """Начисления ученицам группы за текущий месяц; после урока-напоминания — и за следующий.
    Без цены начисления не создаются. Повторный вызов ничего не дублирует."""
    if not group.price:
        return
    periods = [month_start()]
    if group.lessons.filter(package_no=group.package_no).count() >= group.remind_after:
        periods.append(next_month(periods[0]))
    for p in Profile.objects.filter(group=group, role=Profile.STUDENT).select_related("user"):
        for per in periods:
            _, created = Charge.objects.get_or_create(student_id=p.user_id, group=group, period=per, defaults={"amount": group.price})
            if created and p.telegram_chat_id:
                telegram.send(p.telegram_chat_id, f"💳 Пора оплатить занятия за {MONTHS[per.month - 1]} {per.year}. "
                                                  "Подробности — во вкладке «Оплата».", telegram.site_button("Открыть", "pay"))


def apply_new_price(group):
    """Новая цена применяется к ещё не оплаченным начислениям с текущего месяца."""
    Charge.objects.filter(group=group, period__gte=month_start(), payments__isnull=True).update(amount=group.price)
    ensure_charges(group)


def charge_data(c):
    paid = sum(p.amount for p in c.payments.all())
    return {
        "id": c.id, "student": c.student_id, "group": c.group_id, "period": period_str(c.period),
        "amount": c.amount, "paid": paid, "left": max(0, c.amount - paid),
        "payments": [{"id": p.id, "amount": p.amount, "paid_at": str(p.paid_at), "note": p.note} for p in c.payments.all()],
    }


def totals(items, due="amount"):
    return {"due": sum(i[due] for i in items), "paid": sum(i["paid"] for i in items), "left": sum(i["left"] for i in items)}


def student_billing(user):
    rows = []
    for c in Charge.objects.filter(student=user).select_related("group").prefetch_related("payments").order_by("-period"):
        d = charge_data(c)
        d["group_name"] = c.group.name
        rows.append(d)
    return {"charges": rows, **totals(rows)}


# ---------- оплата преподавателям ----------
def teacher_month(teacher, period):
    """Сколько школа должна преподавателю за месяц: по каждой группе и всего; выплаты и остаток."""
    end = next_month(period)
    lessons = Lesson.objects.filter(teacher=teacher, date__gte=period, date__lt=end)
    by_group, counts = {}, {}
    for row in lessons.values("group_id").annotate(fee=Sum("teacher_fee"), n=Count("id")).order_by():
        by_group[row["group_id"]] = row["fee"] or 0
        counts[row["group_id"]] = row["n"]
    groups = Group.objects.filter(Q(teacher=teacher) | Q(id__in=list(by_group))).order_by("kind", "name")
    rows = []
    for g in groups:
        n = counts.get(g.id, 0)
        if g.teacher_rate_type == "month":
            # фиксированная сумма за месяц — за группы, которые ведёт сейчас (с месяца создания группы)
            earned = g.teacher_rate if g.teacher_id == teacher.id and period >= month_start(g.created_at.date()) else 0
            how = f"{g.teacher_rate} в месяц"
        else:
            earned = by_group.get(g.id, 0)
            how = f"{g.teacher_rate} за урок × {n}"
        rows.append({"group": g.id, "name": g.name, "kind": g.kind, "schedule": g.schedule, "lessons": n,
                     "rate": g.teacher_rate, "rate_type": g.teacher_rate_type, "how": how, "earned": earned})
    payouts = list(TeacherPayout.objects.filter(teacher=teacher, period=period).order_by("-paid_at", "-id"))
    earned = sum(r["earned"] for r in rows)
    paid = sum(p.amount for p in payouts)
    return {
        "period": period_str(period), "groups": rows, "earned": earned, "paid": paid, "left": max(0, earned - paid),
        "payouts": [{"id": p.id, "amount": p.amount, "paid_at": str(p.paid_at), "note": p.note} for p in payouts],
    }


def teacher_debt(teacher, upto=None):
    """Долг школы преподавателю за все месяцы до выбранного включительно."""
    upto = upto or month_start()
    first = [d for d in (
        Lesson.objects.filter(teacher=teacher).order_by("date").values_list("date", flat=True).first(),
        TeacherPayout.objects.filter(teacher=teacher).order_by("period").values_list("period", flat=True).first(),
        teacher.teaching_groups.order_by("created_at").values_list("created_at", flat=True).first(),
    ) if d]
    if not first:
        return 0
    start = month_start(min(d.date() if isinstance(d, datetime.datetime) else d for d in first))
    total, per = 0, start
    while per <= upto:
        m = teacher_month(teacher, per)
        total += m["earned"] - m["paid"]
        per = next_month(per)
    return max(0, total)
