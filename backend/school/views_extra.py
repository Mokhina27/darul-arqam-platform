"""Telegram, пароли, прогресс, отчёты, заявки, рассказы, настройки, озвучка."""
import csv
import datetime
import io
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db.models import Sum
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import telegram
from .files import file_response
from .learning import due_words, progress, record_game
from .models import Application, Chapter, Charge, Payment, Profile, SiteSettings, Story, TeacherPayout, WordAudio
from .permissions import IsAdmin, IsTeacher, ReadOrTeacher, is_admin, is_teacher

User = get_user_model()
AUDIO_SALT = "audio-file"


def signed(prefix, obj_id):
    return f"/api/{prefix}/{obj_id}/?sig={signing.TimestampSigner(salt=AUDIO_SALT).sign(f'{prefix}:{obj_id}')}"


def check_sig(request, prefix, obj_id):
    try:
        value = signing.TimestampSigner(salt=AUDIO_SALT).unsign(request.query_params.get("sig", ""), max_age=60 * 60 * 12)
    except signing.BadSignature as e:
        raise Http404 from e
    if value != f"{prefix}:{obj_id}":
        raise Http404


def _new_password(request_password):
    try:
        validate_password(request_password)
    except DjangoValidationError as e:
        raise ValidationError({"password": "Пароль слишком простой или короче 6 символов"}) from e


# ---------- Telegram ----------
@api_view(["GET", "DELETE"])
def telegram_link(request):
    p = request.user.profile
    if request.method == "DELETE":
        p.telegram_chat_id = ""
        p.save(update_fields=["telegram_chat_id"])
    bot = SiteSettings.get().bot_username or settings.TELEGRAM_BOT_USERNAME
    code = telegram.link_code(p)
    return Response({"linked": bool(p.telegram_chat_id), "bot": bot,
                     "url": f"https://t.me/{bot}?start={code}" if bot else ""})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def telegram_webhook(request, secret):
    if not settings.TELEGRAM_WEBHOOK_SECRET or secret != settings.TELEGRAM_WEBHOOK_SECRET:
        raise Http404
    msg = request.data.get("message") or {}
    chat_id = str((msg.get("chat") or {}).get("id", ""))
    text = str(msg.get("text", ""))
    if not chat_id:
        return Response({"ok": True})
    if text.startswith("/start"):
        code = text.split(" ", 1)[1].strip() if " " in text else ""
        p = Profile.objects.filter(telegram_code=code).select_related("user").first() if code else None
        if p:
            p.telegram_chat_id = chat_id
            p.save(update_fields=["telegram_chat_id"])
            telegram.send(chat_id, f"Ассаламу Алайкум, {p.full_name or 'сестра'}! Уведомления Darul Arqam подключены ✨")
        else:
            telegram.send(chat_id, "Ассаламу Алайкум! Чтобы подключить уведомления, нажмите «Подключить Telegram» в своём профиле на сайте школы.")
    return Response({"ok": True})


# ---------- Пароли ----------
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def reset_request(request):
    login = str(request.data.get("login", "")).strip().lower().replace(" ", "")
    user = User.objects.filter(username=login).select_related("profile").first()
    if user and hasattr(user, "profile"):
        p = user.profile
        p.reset_code = f"{secrets.randbelow(10**6):06d}"
        p.reset_expires = timezone.now() + timedelta(minutes=20)
        p.save(update_fields=["reset_code", "reset_expires"])
        text = f"Код для восстановления пароля Darul Arqam: {p.reset_code}\nОн действует 20 минут."
        if p.telegram_chat_id:
            telegram.send(p.telegram_chat_id, text)
        elif user.email and settings.EMAIL_HOST:
            try:
                send_mail("Восстановление пароля", text, None, [user.email], fail_silently=True)
            except Exception:  # noqa: BLE001
                pass
    return Response({"detail": "Если такой аккаунт есть, код отправлен в Telegram или на почту. "
                               "Не пришёл — напишите администратору, он сбросит пароль."})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def reset_confirm(request):
    login = str(request.data.get("login", "")).strip().lower().replace(" ", "")
    user = User.objects.filter(username=login).select_related("profile").first()
    p = getattr(user, "profile", None) if user else None
    code = str(request.data.get("code", "")).strip()
    if not p or not p.reset_code or p.reset_code != code or not p.reset_expires or p.reset_expires < timezone.now():
        raise ValidationError({"detail": "Код неверный или устарел"})
    password = str(request.data.get("password", ""))
    _new_password(password)
    user.set_password(password)
    user.save()
    p.reset_code, p.reset_expires = "", None
    p.save(update_fields=["reset_code", "reset_expires"])
    return Response({"detail": "Пароль изменён — войдите с новым паролем"})


@api_view(["POST"])
def change_password(request):
    if not request.user.check_password(str(request.data.get("old", ""))):
        raise ValidationError({"detail": "Текущий пароль неверный"})
    new = str(request.data.get("new", ""))
    _new_password(new)
    request.user.set_password(new)
    request.user.save()
    return Response({"detail": "Пароль изменён"})


@api_view(["POST"])
@permission_classes([IsTeacher])
def admin_reset_password(request, user_id):
    """Руководитель — любому; преподаватель — ученицам своих групп."""
    user = get_object_or_404(User, pk=user_id)
    if not is_admin(request.user):
        g = getattr(getattr(user, "profile", None), "group", None)
        if is_teacher(user) or not g or g.teacher_id != request.user.id:
            raise PermissionDenied("Можно сбросить пароль только ученицам своих групп")
    password = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(8))
    user.set_password(password)
    user.save()
    return Response({"login": user.username, "password": password})


# ---------- Прогресс и повторение ----------
@api_view(["GET"])
def my_progress(request):
    return Response({**progress(request.user), "due_words": due_words(request.user)})


@api_view(["POST"])
def game_result(request):
    d = request.data
    record_game(request.user, d.get("game", ""), d.get("score", 0), d.get("total", 0), d.get("words", []))
    return Response({"ok": True})


# ---------- Отчёты (руководитель) ----------
def _report_rows(year):
    rows = []
    for m in range(1, 13):
        start = datetime.date(year, m, 1)
        end = datetime.date(year + (m == 12), m % 12 + 1, 1)
        charged = Charge.objects.filter(period=start).aggregate(s=Sum("amount"))["s"] or 0
        received = Payment.objects.filter(paid_at__gte=start, paid_at__lt=end).aggregate(s=Sum("amount"))["s"] or 0
        paid_out = TeacherPayout.objects.filter(paid_at__gte=start, paid_at__lt=end).aggregate(s=Sum("amount"))["s"] or 0
        students = Charge.objects.filter(period=start).values("student").distinct().count()
        rows.append({"month": f"{year}-{m:02d}", "charged": charged, "received": received, "paid_out": paid_out,
                     "net": received - paid_out, "students": students})
    return rows


@api_view(["GET"])
@permission_classes([IsAdmin])
def reports(request):
    year = int(request.query_params.get("year") or timezone.localdate().year)
    rows = _report_rows(year)
    keys = ("charged", "received", "paid_out", "net")
    return Response({"year": year, "months": rows, "total": {k: sum(r[k] for r in rows) for k in keys}})


@api_view(["GET"])
@permission_classes([IsAdmin])
def reports_csv(request):
    year = int(request.query_params.get("year") or timezone.localdate().year)
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    w.writerow(["Месяц", "Учениц", "Начислено", "Получено от учениц", "Выплачено преподавателям", "Остаток школы"])
    for r in _report_rows(year):
        w.writerow([r["month"], r["students"], r["charged"], r["received"], r["paid_out"], r["net"]])
    resp = HttpResponse("﻿" + buf.getvalue(), content_type="text/csv; charset=utf-8")
    resp["Content-Disposition"] = f'attachment; filename="darul-arqam-{year}.csv"'
    return resp


# ---------- Заявки на курсы ----------
class ApplicationSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True, default="")

    class Meta:
        model = Application
        fields = ["id", "full_name", "phone", "course", "course_title", "comment", "status", "created_at"]
        read_only_fields = ["status", "created_at"]


class ApplicationViewSet(viewsets.ModelViewSet):
    serializer_class = ApplicationSerializer
    queryset = Application.objects.select_related("course")
    http_method_names = ["get", "post", "patch", "delete"]

    def get_permissions(self):
        return [AllowAny()] if self.action == "create" else [IsAdmin()]

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        app = serializer.save(user=user)
        for admin in User.objects.filter(profile__role=Profile.ADMIN):
            telegram.notify(admin, f"📝 Новая заявка: <b>{app.full_name}</b>, {app.phone}"
                                   f"{f' — {app.course.title}' if app.course else ''}", telegram.site_button("Открыть", "school"))

    def partial_update(self, request, *args, **kwargs):
        app = self.get_object()
        if request.data.get("status") in (Application.NEW, Application.DONE):
            app.status = request.data["status"]
            app.save(update_fields=["status"])
        return Response(self.get_serializer(app).data)


# ---------- Рассказы ----------
class StorySerializer(serializers.ModelSerializer):
    audio_url = serializers.SerializerMethodField()

    class Meta:
        model = Story
        fields = ["id", "title", "level", "text", "translation", "glossary", "audio", "audio_url", "sort", "created_at"]
        extra_kwargs = {"audio": {"write_only": True, "required": False}}

    def get_audio_url(self, obj):
        return signed("stories/audio", obj.id) if obj.audio else ""

    def validate_glossary(self, value):
        import json
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except ValueError as e:
                raise serializers.ValidationError("Неверный словарик") from e
        return [{"ar": str(x.get("ar", ""))[:200], "ru": str(x.get("ru", ""))[:300]} for x in (value or [])[:1000] if isinstance(x, dict)]


class StoryViewSet(viewsets.ModelViewSet):
    serializer_class = StorySerializer
    permission_classes = [ReadOrTeacher]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        from .permissions import student_group
        qs = Story.objects.all()
        return qs if is_teacher(self.request.user) or student_group(self.request.user) else qs.none()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def story_audio(request, pk):
    check_sig(request, "stories/audio", pk)
    s = get_object_or_404(Story, pk=pk)
    if not s.audio:
        raise Http404
    return file_response(request, s.audio)


# ---------- Озвучка главы ----------
@api_view(["POST", "DELETE"])
@permission_classes([IsTeacher])
def chapter_audio_upload(request, pk):
    ch = get_object_or_404(Chapter, pk=pk)
    if request.method == "DELETE":
        ch.audio.delete(save=True)
        return Response(status=status.HTTP_204_NO_CONTENT)
    f = request.FILES.get("file")
    if not f or not (f.content_type or "").startswith("audio/"):
        raise ValidationError({"file": "Прикрепите аудиофайл"})
    if f.size > 30 * 1024 * 1024:
        raise ValidationError({"file": "Файл больше 30 МБ"})
    ch.audio.save(f.name, f, save=True)
    return Response({"audio_url": signed("chapters/audio", ch.id)})


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def chapter_audio(request, pk):
    check_sig(request, "chapters/audio", pk)
    ch = get_object_or_404(Chapter, pk=pk)
    if not ch.audio:
        raise Http404
    return file_response(request, ch.audio)


# ---------- Озвучка отдельных слов ----------
def _word_key(request):
    ar = (request.query_params.get("ar") or request.data.get("ar") or "").strip()[:200]
    if not ar:
        raise ValidationError({"ar": "Не указано слово"})
    return ar


@api_view(["POST", "DELETE"])
@permission_classes([IsTeacher])
def word_audio_upload(request, pk):
    ch = get_object_or_404(Chapter, pk=pk)
    ar = _word_key(request)
    old = WordAudio.objects.filter(chapter=ch, ar=ar).first()
    if request.method == "DELETE":
        if old:
            old.file.delete(save=False)
            old.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    f = request.FILES.get("file")
    ctype = (f.content_type or "") if f else ""
    if not f or not (ctype.startswith("audio/") or ctype in ("video/mp4", "video/webm")):
        raise ValidationError({"file": "Прикрепите аудиофайл"})
    if f.size > 5 * 1024 * 1024:
        raise ValidationError({"file": "Файл больше 5 МБ — запишите слово покороче"})
    if old:
        old.file.delete(save=False)
        old.delete()
    wa = WordAudio(chapter=ch, ar=ar)
    wa.file.save(f.name or "word.m4a", f, save=True)
    return Response({"ar": ar, "url": signed("words/audio", wa.id)}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def word_audio(request, pk):
    check_sig(request, "words/audio", pk)
    wa = get_object_or_404(WordAudio, pk=pk)
    return file_response(request, wa.file)


# ---------- Настройки школы ----------
SETTINGS_FIELDS = ["school_name", "contact_url", "currency", "bot_username", "week_words_count", "week_words_days", "arabic_font", "ai_mode", "ai_provider"]
AI_MODE_KEYS = {"manual", "auto", "auto_student"}
AI_PROVIDER_KEYS = {"gemini", "claude"}


@api_view(["GET", "PATCH"])
@permission_classes([IsAdmin])
def site_settings(request):
    s = SiteSettings.get()
    if request.method == "PATCH":
        for f in SETTINGS_FIELDS:
            if f in request.data:
                val = request.data[f]
                if f in ("week_words_count", "week_words_days"):
                    val = max(1, min(30, int(val or 1)))
                if f == "arabic_font" and val not in ("scheherazade", "amiri"):
                    continue
                if f == "ai_mode" and val not in AI_MODE_KEYS:
                    continue
                if f == "ai_provider" and val not in AI_PROVIDER_KEYS:
                    continue
                setattr(s, f, str(val).strip().lstrip("@") if f == "bot_username" else val)
        for f in ("ai_key", "gemini_key"):
            if f in request.data:
                setattr(s, f, str(request.data.get(f) or "").strip()[:300])
        s.save()
    key, gkey = (s.ai_key or "").strip(), (s.gemini_key or "").strip()
    return Response({**{f: getattr(s, f) for f in SETTINGS_FIELDS},
                     "ai_key_set": bool(key), "ai_key_tail": key[-4:] if key else "",
                     "ai_from_server": bool(settings.ANTHROPIC_API_KEY) and not key,
                     "gemini_key_set": bool(gkey), "gemini_key_tail": gkey[-4:] if gkey else "",
                     "gemini_from_server": bool(settings.GEMINI_API_KEY) and not gkey})


# ---------- ИИ: проверка ключа и словарик для рассказа ----------
def _ai_error(e):
    text = str(e)
    low = text.lower()
    if "401" in text or "authentication" in low or "api key not valid" in low or "api_key_invalid" in low or "permission_denied" in low:
        return "Ключ не подошёл — проверьте, что скопировали его целиком"
    if "429" in text or "resource_exhausted" in low or "quota" in low:
        return "Бесплатный лимит ИИ на сейчас исчерпан — попробуйте через минуту или завтра"
    if "credit" in low or "billing" in low:
        return "На счёте Claude закончились средства — пополните баланс в консоли Anthropic"
    if "location" in low and "not supported" in low:
        return "Gemini недоступен из страны, где стоит сервер — выберите Claude"
    return f"ИИ не ответил: {text[:200]}"


@api_view(["POST"])
@permission_classes([IsAdmin])
def ai_test(request):
    from . import ai
    if not ai.enabled():
        raise ValidationError({"detail": "Сначала вставьте ключ и сохраните настройки"})
    try:
        ai.ping()
    except Exception as e:  # noqa: BLE001
        raise ValidationError({"detail": _ai_error(e)}) from e
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([IsTeacher])
def ai_glossary(request):
    from . import ai
    if not ai.enabled():
        raise ValidationError({"detail": "ИИ не подключён: руководитель добавляет ключ в «Школа → Настройки»"})
    text = str(request.data.get("text") or "").strip()
    if not text:
        raise ValidationError({"detail": "Сначала вставьте арабский текст рассказа"})
    try:
        items = ai.glossary(text, str(request.data.get("translation") or ""))
    except Exception as e:  # noqa: BLE001
        raise ValidationError({"detail": _ai_error(e)}) from e
    return Response({"glossary": items})

