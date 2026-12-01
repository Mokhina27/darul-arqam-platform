"""ИИ-проверка домашки через Claude API."""
import base64
import io

import anthropic
from django.conf import settings
from PIL import Image, ImageOps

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

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    msg = client.messages.create(model=settings.AI_MODEL, max_tokens=1500,
                                 messages=[{"role": "user", "content": content}])
    return "".join(b.text for b in msg.content if b.type == "text").strip()
