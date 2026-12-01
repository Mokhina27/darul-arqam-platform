"""Слова недели, серия дней, награды, повторение слов по интервалам."""
import datetime

from django.utils import timezone

from .models import Activity, Chapter, GameResult, Homework, SiteSettings, WordCard

EPOCH = datetime.date(2024, 1, 1)


def week_words(group):
    """N слов по теме текущей главы группы. Сами меняются каждые D дней."""
    if not group:
        return None
    s = SiteSettings.get()
    count, days = max(1, s.week_words_count), max(1, s.week_words_days)
    chapters = list(Chapter.objects.filter(course_id=group.course_id, num__lte=group.unlocked).order_by("-num"))
    current = next((c for c in chapters if c.num == group.current), chapters[0] if chapters else None)
    if not current:
        return None
    pool = [w for w in (current.words or []) + (current.extra or []) if w.get("ar")]
    for c in chapters:  # если в главе мало слов — добираем из предыдущих открытых
        if len(pool) >= count * 2:
            break
        if c.id != current.id:
            pool += [w for w in (c.words or []) if w.get("ar") and w not in pool]
    if not pool:
        return None
    today = timezone.localdate()
    idx = (today - EPOCH).days // days
    start = (idx * count + group.id * 7) % len(pool)
    words = [pool[(start + k) % len(pool)] for k in range(min(count, len(pool)))]
    period_start = EPOCH + datetime.timedelta(days=idx * days)
    return {"words": words, "chapter_num": current.num, "chapter_title": current.title,
            "from": str(period_start), "until": str(period_start + datetime.timedelta(days=days - 1))}


def touch(user):
    Activity.objects.get_or_create(user=user, date=timezone.localdate())


def streak(user):
    days = set(Activity.objects.filter(user=user).values_list("date", flat=True))
    d, n = timezone.localdate(), 0
    if d not in days:
        d -= datetime.timedelta(days=1)
    while d in days:
        n += 1
        d -= datetime.timedelta(days=1)
    return n


BADGES = [
    ("hw1", "Первая домашка принята", lambda s: s["hw_approved"] >= 1),
    ("hw10", "10 домашек принято", lambda s: s["hw_approved"] >= 10),
    ("streak3", "3 дня подряд", lambda s: s["best"] >= 3),
    ("streak7", "Неделя без пропусков", lambda s: s["best"] >= 7),
    ("streak30", "Месяц подряд", lambda s: s["best"] >= 30),
    ("words10", "10 слов выучено", lambda s: s["learned"] >= 10),
    ("words50", "50 слов выучено", lambda s: s["learned"] >= 50),
    ("games10", "10 игр сыграно", lambda s: s["games"] >= 10),
    ("perfect", "Игра без ошибок", lambda s: s["perfect"] >= 1),
]


def best_streak(user):
    days = sorted(Activity.objects.filter(user=user).values_list("date", flat=True))
    best = cur = 0
    prev = None
    for d in days:
        cur = cur + 1 if prev and (d - prev).days == 1 else 1
        best, prev = max(best, cur), d
    return best


def progress(user):
    today = timezone.localdate()
    results = GameResult.objects.filter(user=user)
    stats = {
        "streak": streak(user),
        "best": best_streak(user),
        "days": Activity.objects.filter(user=user).count(),
        "learned": WordCard.objects.filter(user=user, box__gte=3).count(),
        "in_progress": WordCard.objects.filter(user=user, box__lt=3).count(),
        "due": WordCard.objects.filter(user=user, due__lte=today).count(),
        "games": results.count(),
        "stars": sum(3 if r.total and r.score == r.total else 2 if r.total and r.score * 2 >= r.total else 1 for r in results),
        "perfect": sum(1 for r in results if r.total and r.score == r.total),
        "hw_approved": Homework.objects.filter(student=user, status=Homework.APPROVED).count(),
    }
    stats["badges"] = [{"key": k, "title": t, "got": bool(f(stats))} for k, t, f in BADGES]
    return stats


def due_words(user, limit=20):
    today = timezone.localdate()
    return [{"ar": c.ar, "ru": c.ru, "box": c.box}
            for c in WordCard.objects.filter(user=user, due__lte=today).order_by("due", "box")[:limit]]


def record_game(user, game, score, total, words):
    """Сохранить результат игры и передвинуть слова по коробкам повторения."""
    GameResult.objects.create(user=user, game=str(game)[:30], score=max(0, int(score)), total=max(0, int(total)))
    touch(user)
    today = timezone.localdate()
    for w in (words or [])[:100]:
        ar, ru = str(w.get("ar", ""))[:300], str(w.get("ru", ""))[:300]
        if not ar:
            continue
        card, _ = WordCard.objects.get_or_create(user=user, ar=ar, defaults={"ru": ru, "due": today})
        card.seen += 1
        if w.get("ok"):
            card.correct += 1
            card.box = min(card.box + 1, len(WordCard.INTERVALS) - 1)
        else:
            card.box = 0
        card.due = today + datetime.timedelta(days=WordCard.INTERVALS[card.box])
        card.ru = ru or card.ru
        card.save()
