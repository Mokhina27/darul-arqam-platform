"""ИИ-проверка домашки через Claude API."""
import base64
import io
import logging
import re
import threading

import anthropic
from django.conf import settings
from PIL import Image, ImageOps

log = logging.getLogger(__name__)


def api_key():
    """Ключ из «Школа → Настройки», иначе из .env на сервере."""
    from .models import SiteSettings
    return (SiteSettings.get().ai_key or "").strip() or settings.ANTHROPIC_API_KEY


def enabled():
    return bool(api_key())


def mode():
    from .models import SiteSettings
    return SiteSettings.get().ai_mode if enabled() else "manual"


def _client():
    return anthropic.Anthropic(api_key=api_key())


def _text(msg):
    return "".join(b.text for b in msg.content if b.type == "text").strip()

PROMPT = """Ты — заботливая преподавательница арабского языка в онлайн-школе Darul Arqam. Проверь домашнее задание ученицы.

Глава: {chapter}
Задание: {task}
Слова главы:
{words}

Ответ ученицы (текст):
{answer}

Проверь арабский: правописание, огласовки (харакаты), род (هٰذَا / هٰذِهِ), согласование, порядок слов, соответствие заданию.
Если есть фото тетради или PDF — проверь и их. Не выдумывай то, чего нет на фото.
Пиши по-русски, коротко и доброжелательно, обращайся к ученице на «ты» в женском роде.
Формат: сначала список ошибок «было → нужно» с коротким объяснением; если ошибок нет — так и скажи. В конце одна фраза поддержки.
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
    words = "\n".join(f"{w.get('ar', '')} — {w.get('ru', '')}" for w in ((ch.words + ch.extra) if ch else []))
    content.append({"type": "text", "text": PROMPT.format(
        chapter=f"{ch.num}. {ch.title}" if ch else "—",
        task=(ch.homework if ch else "") or "—",
        words=words or "—",
        answer=hw.text or "(ответ только в файлах выше)",
    )})

    msg = _client().messages.create(model=settings.AI_MODEL, max_tokens=1500,
                                    messages=[{"role": "user", "content": content}])
    return _text(msg)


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
    msg = _client().messages.create(model=settings.AI_MODEL, max_tokens=6000, messages=[{"role": "user", "content": GLOSSARY_PROMPT.format(
        text=text[:6000], translation=(translation or "—")[:6000])}])
    items, seen = [], set()
    for line in _text(msg).splitlines():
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
    _client().messages.create(model=settings.AI_MODEL, max_tokens=5, messages=[{"role": "user", "content": "Ответь словом: ок"}])
