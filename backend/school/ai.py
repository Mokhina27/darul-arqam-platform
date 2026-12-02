"""ИИ-проверка домашки: Gemini (Google, бесплатный лимит) или Claude (Anthropic, оплата по факту)."""
import base64
import io
import json
import logging
import re
import threading
import urllib.error
import urllib.request

import anthropic
from django.conf import settings
from PIL import Image, ImageOps

log = logging.getLogger(__name__)
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


def _settings():
    from .models import SiteSettings
    return SiteSettings.get()


def provider():
    return _settings().ai_provider or "gemini"


def api_key():
    """Ключ выбранного ИИ из «Школа → Настройки» (для Claude — ещё и из .env на сервере)."""
    s = _settings()
    if (s.ai_provider or "gemini") == "gemini":
        return (s.gemini_key or "").strip() or settings.GEMINI_API_KEY
    return (s.ai_key or "").strip() or settings.ANTHROPIC_API_KEY


def enabled():
    return bool(api_key())


def mode():
    return _settings().ai_mode if enabled() else "manual"


class AIError(Exception):
    pass


def _gemini(blocks, max_tokens):
    parts = []
    for b in blocks:
        if b["type"] == "text":
            parts.append({"text": b["text"]})
        else:  # картинка или PDF
            parts.append({"inline_data": {"mime_type": b["source"]["media_type"], "data": b["source"]["data"]}})
    # лимит длины не задаём: у новых моделей Gemini в него входят и «размышления», ответ может обрезаться
    body = json.dumps({"contents": [{"role": "user", "parts": parts}]}).encode()
    req = urllib.request.Request(GEMINI_URL.format(model=settings.GEMINI_MODEL), data=body, method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": api_key()})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            data = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="ignore")[:500]
        raise AIError(f"HTTP {e.code}: {detail}") from e
    texts = [p.get("text", "") for c in data.get("candidates", [])[:1] for p in c.get("content", {}).get("parts", []) if not p.get("thought")]
    out = "".join(texts).strip()
    if not out:
        raise AIError(f"пустой ответ: {json.dumps(data)[:300]}")
    return out


def _claude(blocks, max_tokens):
    msg = anthropic.Anthropic(api_key=api_key()).messages.create(
        model=settings.AI_MODEL, max_tokens=max_tokens, messages=[{"role": "user", "content": blocks}])
    return "".join(b.text for b in msg.content if b.type == "text").strip()


def ask(blocks, max_tokens=1500):
    """blocks — список частей в формате Claude: text / image / document."""
    return _gemini(blocks, max_tokens) if provider() == "gemini" else _claude(blocks, max_tokens)


PROMPT = """Ты — заботливая преподавательница арабского языка в онлайн-школе Darul Arqam. Проверь домашнее задание ученицы.

Глава: {chapter}
Задание: {task}
Слова главы:
{words}

Ответ ученицы (текст):
{answer}

Проверь арабский: правописание, огласовки (харакаты), род (هٰذَا / هٰذِهِ), согласование, порядок слов, соответствие заданию.
Если есть фото тетради или PDF — проверь и их. Не выдумывай то, чего нет на фото.
Сначала внимательно прочитай всё, что написано на фото, и проверь каждое предложение.
Пиши по-русски, коротко и доброжелательно, обращайся к ученице на «ты» в женском роде.

Формат ответа — строго такой. Для каждой ошибки три строки, между ошибками пустая строка:
❌ как написала ученица (точно, с её огласовками)
✅ правильный вариант (с огласовками)
💡 коротко, почему (одно предложение)

Если ошибок нет — одна строка: ✅ Ошибок нет — всё написано верно!
В самом конце — одна короткая фраза поддержки, начни её с 🌸.
Ничего другого не пиши: без заголовков, вступлений и markdown.
Слово Аллах пиши как «Аллаh»."""


def _image_block(fieldfile):
    with fieldfile.open("rb") as fh:
        img = ImageOps.exif_transpose(Image.open(fh))
        img = img.convert("RGB")
        img.thumbnail((1600, 1600))
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=85)
    return {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                         "data": base64.standard_b64encode(buf.getvalue()).decode()}}


def _pdf_block(fieldfile):
    with fieldfile.open("rb") as fh:
        data = fh.read()
    return {"type": "document", "source": {"type": "base64", "media_type": "application/pdf",
                                            "data": base64.standard_b64encode(data).decode()}}


def check_homework(hw):
    content = []
    for f in hw.files.all():
        ct = f.content_type or ""
        if ct.startswith("image/"):
            content.append(_image_block(f.file))
        elif ct == "application/pdf" and f.file.size < 20 * 1024 * 1024:
            content.append(_pdf_block(f.file))
        # аудио и видео ИИ не слушает — их проверяет преподаватель

    ch = hw.chapter
    task = (ch.homework if ch else "") or ""
    group = getattr(getattr(hw.student, "profile", None), "group", None)
    if ch and group and group.course_id == ch.course_id:
        extra = list(group.tasks.filter(chapter_num=ch.num))
        if any(t.replace for t in extra):
            task = ""
        task = "\n".join([x for x in [task, *[t.text for t in extra]] if x])
    words = "\n".join(f"{w.get('ar', '')} — {w.get('ru', '')}" for w in ((ch.words + ch.extra) if ch else []))
    content.append({"type": "text", "text": PROMPT.format(
        chapter=f"{ch.num}. {ch.title}" if ch else "—",
        task=task or "—",
        words=words or "—",
        answer=hw.text or "(ответ только в файлах выше)",
    )})

    return ask(content, 2000)


def check_in_background(hw_id):
    """Автопроверка сразу после сдачи: не задерживает ученицу, результат появится через минуту."""
    def job():
        from django.db import connection

        from . import telegram
        from .models import Homework
        try:
            hw = Homework.objects.select_related("chapter", "student").get(pk=hw_id)
            comment = check_homework(hw)
            Homework.objects.filter(pk=hw_id, ai_comment="").update(ai_comment=comment)
            if mode() == "auto_student":
                telegram.notify(hw.student, "🤖 ИИ проверил твою домашку — посмотри замечания в кабинете. Оценку поставит преподаватель.",
                                telegram.site_button("Открыть", "hw"))
        except Exception:  # noqa: BLE001 — автопроверка не должна мешать сдаче домашки
            log.exception("ИИ-автопроверка домашки %s не удалась", hw_id)
        finally:
            connection.close()
    threading.Thread(target=job, daemon=True).start()


GLOSSARY_PROMPT = """Составь словарик к арабскому тексту для ученицы, которая учит арабский.
Для каждого слова текста — в том виде, как оно написано в тексте (с огласовками и приставками وَ، الْ، بِ и т. п.) — дай короткий русский перевод в этом контексте.
Строго по одному слову в строке, формат: арабское слово — перевод
Без нумерации, заголовков и пояснений, без повторов. Слово Аллах пиши как «Аллаh».

Текст:
{text}

Перевод текста целиком (для контекста):
{translation}"""
_SPLIT = re.compile(r"\s+[—–-]\s+|\s*[—–]\s*")
_ARABIC = re.compile(r"[\u0600-\u06FF]")


def glossary(text, translation=""):
    out = ask([{"type": "text", "text": GLOSSARY_PROMPT.format(text=text[:6000], translation=(translation or "—")[:6000])}], 8000)
    items, seen = [], set()
    for line in out.splitlines():
        parts = _SPLIT.split(line.strip().lstrip("-•* ").strip(), maxsplit=1)
        if len(parts) != 2:
            continue
        ar, ru = parts[0].strip(), parts[1].strip()
        if ar and ru and _ARABIC.search(ar) and ar not in seen:
            seen.add(ar)
            items.append({"ar": ar[:200], "ru": ru[:300]})
    return items[:1000]


def ping():
    """Проверка ключа из настроек."""
    ask([{"type": "text", "text": "Ответь одним словом: ок"}], 50)
