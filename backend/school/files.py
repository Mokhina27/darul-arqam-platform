"""Отдача файлов с поддержкой Range — без неё Safari на iPhone не проигрывает аудио."""
import mimetypes
import re
from pathlib import Path

from django.http import FileResponse, HttpResponse

RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")
AUDIO_TYPES = {
    ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".aac": "audio/aac", ".mp3": "audio/mpeg",
    ".webm": "audio/webm", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".opus": "audio/ogg", ".wav": "audio/wav",
}


def guess_type(name, fallback=""):
    ext = Path(name or "").suffix.lower()
    return fallback or AUDIO_TYPES.get(ext) or mimetypes.guess_type(name or "")[0] or "application/octet-stream"


def file_response(request, fieldfile, content_type="", filename=None, cache="private, max-age=3600"):
    """FileResponse целиком или кусок (206), если браузер прислал Range."""
    ctype = guess_type(fieldfile.name, content_type)
    size = fieldfile.size
    m = RANGE_RE.match(request.headers.get("Range", "").strip())
    if not m or size == 0:
        resp = FileResponse(fieldfile.open("rb"), content_type=ctype, filename=filename or "")
        if not filename:
            resp["Content-Disposition"] = "inline"
    else:
        start_s, end_s = m.groups()
        if start_s == "":
            start, end = max(size - int(end_s or 0), 0), size - 1
        else:
            start = int(start_s)
            end = min(int(end_s), size - 1) if end_s else size - 1
        if start >= size or start > end:
            resp = HttpResponse(status=416)
            resp["Content-Range"] = f"bytes */{size}"
            return resp
        with fieldfile.open("rb") as fh:
            fh.seek(start)
            data = fh.read(end - start + 1)
        resp = HttpResponse(data, status=206, content_type=ctype)
        resp["Content-Range"] = f"bytes {start}-{end}/{size}"
        resp["Content-Length"] = str(len(data))
    resp["Accept-Ranges"] = "bytes"
    resp["Cache-Control"] = cache
    return resp
