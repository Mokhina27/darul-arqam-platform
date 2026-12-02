import datetime

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import ai, telegram
from .files import file_response
from .learning import touch, week_words
from .models import (Book, Chapter, Charge, Course, Group, GroupTask, Homework, HomeworkFile, Lesson, LibrarySection, Payment,
                     Profile, Recording, TeacherPayout, new_invite_code)
from .permissions import (IsAdmin, IsTeacher, ReadOrTeacher, can_open_chapter, is_admin, is_teacher, role_of,
                          student_group, teacher_groups)
from .serializers import (BOOK_SALT, FILE_SALT, BookSerializer, ChapterSerializer, CourseSerializer, GroupSerializer,
                          GroupTaskSerializer,
                          HomeworkSerializer, LessonSerializer, LibrarySectionSerializer, RecordingSerializer,
                          StaffSerializer, StudentSerializer, display_name)
from .services import (apply_new_price, charge_data, ensure_charges, mark_lesson, month_start, next_month,
                       parse_period, period_str, student_billing, student_subscription, teacher_debt, teacher_month,
                       totals, unmark_lesson)

User = get_user_model()
ALLOWED_TYPES = ("image/", "audio/", "video/", "application/pdf")


def me_payload(user):
    p = user.profile
    role = role_of(user)
    g = p.group if role == "student" else None
    return {
        "id": user.id,
        "login": user.username,
        "email": user.email,
        "full_name": p.full_name,
        "phone": p.phone,
        "role": role,
        "group": None if not g else {
            "id": g.id, "name": g.name, "kind": g.kind, "schedule": g.schedule, "course": g.course_id, "course_title": g.course.title,
            "current": g.current, "unlocked": g.unlocked, "teacher_name": display_name(g.teacher),
            "lesson_days": g.lesson_days, "lesson_time": g.lesson_time.strftime("%H:%M") if g.lesson_time else "",
            "meeting_url": g.meeting_url,
        },
        "week_words": week_words(g) if g else None,
        "telegram": bool(p.telegram_chat_id),
        "subscription": student_subscription(user) if g else None,
        "billing": student_billing(user) if role == "student" else None,
    }


def normalize_login(value):
    return str(value or "").strip().lower().replace(" ", "")


def create_account(login, password, full_name, phone="", role=Profile.STUDENT, group=None):
    login = normalize_login(login)
    if not login:
        raise ValidationError({"login": "Укажите email или телефон для входа"})
    if not full_name:
        raise ValidationError({"full_name": "Введите имя"})
    if User.objects.filter(username=login).exists():
        raise ValidationError({"login": "Такой логин уже есть — войдите или выберите другой"})
    try:
        validate_password(password)
    except DjangoValidationError as e:
        raise ValidationError({"password": "Пароль слишком простой или короче 6 символов"}) from e
    with transaction.atomic():
        user = User.objects.create_user(username=login, email=login if "@" in login else "", password=password)
        Profile.objects.update_or_create(user=user, defaults={
            "full_name": full_name[:200], "phone": phone[:100], "role": role, "group": group})
    user.refresh_from_db()
    return user


# ---------- Авторизация ----------
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def register(request):
    d = request.data
    user = create_account(d.get("email") or d.get("login"), str(d.get("password", "")),
                          str(d.get("full_name", "")).strip(), str(d.get("phone", "")).strip())
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "me": me_payload(user)}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def login(request):
    login_value = normalize_login(request.data.get("login") or request.data.get("email"))
    user = authenticate(request, username=login_value, password=request.data.get("password", ""))
    if not user:
        raise ValidationError({"detail": "Неверный логин или пароль"})
    Profile.objects.get_or_create(user=user)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "me": me_payload(user)})


@api_view(["POST"])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET", "PATCH"])
def me(request):
    Profile.objects.get_or_create(user=request.user)
    if request.method == "GET" and role_of(request.user) == "student":
        touch(request.user)  # для серии дней
    if request.method == "PATCH":
        p = request.user.profile
        p.full_name = str(request.data.get("full_name", p.full_name))[:200]
        p.phone = str(request.data.get("phone", p.phone))[:100]
        p.save(update_fields=["full_name", "phone"])
    return Response(me_payload(request.user))


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def config(request):
    from .models import SiteSettings
    st = SiteSettings.get()
    return Response({"contact_url": st.contact_url or settings.SCHOOL_CONTACT_URL, "max_book_mb": settings.MAX_BOOK_FILE_MB, "ai_enabled": ai.enabled(), "ai_mode": ai.mode(), "ai_provider": ai.provider(),
                     "currency": st.currency or settings.SCHOOL_CURRENCY, "school_name": st.school_name,
                     "bot": st.bot_username or settings.TELEGRAM_BOT_USERNAME, "telegram_enabled": bool(settings.TELEGRAM_BOT_TOKEN),
                     "week_words_count": st.week_words_count, "week_words_days": st.week_words_days,
                     "arabic_font": st.arabic_font})


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    """Проверка, что сайт и база работают."""
    from django.db import connection
    with connection.cursor() as c:
        c.execute("SELECT 1")
    return Response({"ok": True})


# ---------- Приглашение в группу ----------
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def invite_info(request, code):
    g = Group.objects.filter(invite_code=code).select_related("teacher__profile", "course").first()
    if not g:
        raise Http404
    return Response({"name": g.name, "course_title": g.course.title, "teacher_name": display_name(g.teacher)})


@api_view(["POST"])
def join_group(request):
    if is_teacher(request.user):
        raise ValidationError({"detail": "Ссылка-приглашение — для учениц"})
    g = Group.objects.filter(invite_code=str(request.data.get("code", ""))).first()
    if not g:
        raise ValidationError({"detail": "Ссылка устарела — попросите преподавателя прислать новую"})
    p = request.user.profile
    p.group = g
    p.save(update_fields=["group"])
    ensure_charges(g)
    return Response(me_payload(request.user))


# ---------- Курсы, группы, главы ----------
class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        qs = Course.objects.all()
        return qs if is_teacher(self.request.user) else qs.filter(show_in_catalog=True)


class GroupViewSet(viewsets.ModelViewSet):
    serializer_class = GroupSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        user = self.request.user
        if is_teacher(user):
            return teacher_groups(user)
        g = student_group(user)
        return Group.objects.filter(id=g.id).select_related("course", "teacher__profile") if g else Group.objects.none()

    def _check_teacher_field(self, serializer):
        teacher = serializer.validated_data.get("teacher")
        if not is_admin(self.request.user):
            return self.request.user if serializer.instance is None else serializer.instance.teacher
        if teacher and not is_teacher(teacher):
            raise ValidationError({"teacher": "Выбранный человек не преподаватель"})
        return teacher if "teacher" in serializer.validated_data else (
            serializer.instance.teacher if serializer.instance else self.request.user)

    MONEY_FIELDS = ("price", "teacher_rate", "teacher_rate_type")

    def _strip_money(self, serializer):
        if not is_admin(self.request.user):  # цены меняет только руководитель
            for f in self.MONEY_FIELDS:
                serializer.validated_data.pop(f, None)

    def perform_create(self, serializer):
        self._strip_money(serializer)
        g = serializer.save(teacher=self._check_teacher_field(serializer))
        ensure_charges(g)

    def perform_update(self, serializer):
        self._strip_money(serializer)
        old_price = serializer.instance.price
        g = serializer.save(teacher=self._check_teacher_field(serializer))
        if g.price != old_price:
            apply_new_price(g)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def open_next(self, request, pk=None):
        g = self.get_object()
        last = g.course.chapters.order_by("-num").values_list("num", flat=True).first() or 0
        if g.unlocked < last:
            g.unlocked += 1
            g.current = g.unlocked
            g.save(update_fields=["unlocked", "current"])
        return Response(self.get_serializer(g).data)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def close_last(self, request, pk=None):
        g = self.get_object()
        if g.unlocked > 1:
            g.unlocked -= 1
            g.current = min(g.current, g.unlocked)
            g.save(update_fields=["unlocked", "current"])
        return Response(self.get_serializer(g).data)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def new_invite(self, request, pk=None):
        g = self.get_object()
        g.invite_code = new_invite_code()
        g.save(update_fields=["invite_code"])
        return Response(self.get_serializer(g).data)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def mark_lesson(self, request, pk=None):
        g = self.get_object()
        try:
            date = datetime.date.fromisoformat(str(request.data.get("date") or timezone.localdate()))
        except ValueError as e:
            raise ValidationError({"date": "Неверная дата"}) from e
        num = request.data.get("chapter_num")
        mark_lesson(g, request.user, date, int(num) if num else g.current, str(request.data.get("note", "")),
                    request.data.get("absent") or [])
        g.refresh_from_db()
        return Response(self.get_serializer(g).data)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def remove_member(self, request, pk=None):
        g = self.get_object()
        Profile.objects.filter(user_id=request.data.get("student"), group=g).update(group=None)
        return Response(self.get_serializer(g).data)


class LessonViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = LessonSerializer
    permission_classes = [IsTeacher]

    def get_queryset(self):
        qs = Lesson.objects.filter(group__in=teacher_groups(self.request.user)).select_related("marked_by__profile")
        gid = self.request.query_params.get("group")
        return qs.filter(group_id=gid) if gid else qs

    def perform_destroy(self, instance):
        unmark_lesson(instance)


class ChapterViewSet(viewsets.ModelViewSet):
    serializer_class = ChapterSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        qs = Chapter.objects.select_related("course").prefetch_related("word_audio")
        if is_teacher(self.request.user):
            return qs
        g = student_group(self.request.user)
        return qs.filter(course_id=g.course_id) if g else qs.none()


# ---------- Ученицы ----------
class StudentViewSet(viewsets.ModelViewSet):
    """Преподаватель видит учениц своих групп, руководитель — всех."""
    serializer_class = StudentSerializer
    permission_classes = [IsTeacher]
    lookup_field = "user_id"
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        qs = (Profile.objects.filter(role=Profile.STUDENT, user__is_staff=False, user__is_superuser=False)
              .select_related("user", "group__teacher__profile")
              .annotate(hw_total=Count("user__homework"),
                        hw_approved=Count("user__homework", filter=Q(user__homework__status=Homework.APPROVED)))
              .order_by("-user__date_joined"))
        return qs if is_admin(self.request.user) else qs.filter(group__teacher=self.request.user)

    def _allowed_group(self, group_id):
        if not group_id:
            return None
        return get_object_or_404(teacher_groups(self.request.user), pk=group_id)

    def create(self, request, *args, **kwargs):
        """Добавить ученицу вручную (например, на индивидуальные занятия)."""
        d = request.data
        full_name = str(d.get("full_name", "")).strip()
        with transaction.atomic():
            group = self._allowed_group(d.get("group"))
            if not group and d.get("new_individual"):
                course = get_object_or_404(Course, pk=d.get("course"))
                teacher = request.user
                if is_admin(request.user) and d.get("teacher"):
                    teacher = get_object_or_404(User, pk=d.get("teacher"))
                money = {}
                if is_admin(request.user):
                    money = {"price": _int(d.get("price") or 0, "price"), "teacher_rate": _int(d.get("teacher_rate") or 0, "teacher_rate"),
                             "teacher_rate_type": "month" if d.get("teacher_rate_type") == "month" else "lesson"}
                group = Group.objects.create(name=f"Индивидуально — {full_name}", kind=Group.INDIVIDUAL, course=course,
                                             teacher=teacher, package_size=int(d.get("package_size") or 8),
                                             remind_after=int(d.get("remind_after") or 6),
                                             schedule=str(d.get("schedule", ""))[:200], **money)
            user = create_account(d.get("login"), str(d.get("password", "")), full_name,
                                  str(d.get("phone", "")).strip(), Profile.STUDENT, group)
            if group:
                ensure_charges(group)
        obj = self.get_queryset().filter(user=user).first()
        if obj is None:
            obj = user.profile
            obj.hw_total = obj.hw_approved = 0
        return Response(self.get_serializer(obj).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        p = self.get_object()
        if "group" in request.data:
            p.group = self._allowed_group(request.data.get("group"))
        for f in ("full_name", "phone"):
            if f in request.data:
                setattr(p, f, str(request.data[f])[:200])
        p.save()
        if p.group:
            ensure_charges(p.group)
        return Response({"ok": True})

    def destroy(self, request, *args, **kwargs):
        if not is_admin(request.user):
            raise PermissionDenied("Удалить аккаунт может только руководитель. Чтобы убрать из группы — «Удалить из группы».")
        self.get_object().user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------- Преподаватели (только руководитель) ----------
class StaffViewSet(viewsets.ModelViewSet):
    serializer_class = StaffSerializer
    permission_classes = [IsAdmin]
    lookup_field = "user_id"
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return (Profile.objects.filter(Q(role__in=[Profile.TEACHER, Profile.ADMIN]) | Q(user__is_superuser=True))
                .select_related("user")
                .annotate(groups_count=Count("user__teaching_groups", distinct=True),
                          students_count=Count("user__teaching_groups__members", distinct=True))
                .order_by("full_name"))

    def create(self, request, *args, **kwargs):
        d = request.data
        role = d.get("role") if d.get("role") in (Profile.TEACHER, Profile.ADMIN) else Profile.TEACHER
        user = create_account(d.get("login"), str(d.get("password", "")), str(d.get("full_name", "")).strip(),
                              str(d.get("phone", "")).strip(), role)
        return Response(self.get_serializer(self.get_queryset().get(user=user)).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        p = self.get_object()
        if request.data.get("role") in (Profile.TEACHER, Profile.ADMIN, Profile.STUDENT):
            if p.user_id == request.user.id:
                raise ValidationError({"detail": "Нельзя менять роль самой себе"})
            p.role = request.data["role"]
        if "full_name" in request.data:
            p.full_name = str(request.data["full_name"])[:200]
        p.save()
        return Response(self.get_serializer(self.get_queryset().get(pk=p.pk)).data)

    def destroy(self, request, *args, **kwargs):
        p = self.get_object()
        if p.user_id == request.user.id:
            raise ValidationError({"detail": "Нельзя удалить саму себя"})
        p.user.delete()  # группы останутся без преподавателя — их можно передать другому
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------- Записи уроков ----------
class RecordingViewSet(viewsets.ModelViewSet):
    serializer_class = RecordingSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        qs = Recording.objects.select_related("group")
        user = self.request.user
        if is_teacher(user):
            return qs if is_admin(user) else qs.filter(group__teacher=user)
        g = student_group(user)
        return qs.filter(group=g, chapter_num__lte=g.unlocked) if g else qs.none()

    def perform_create(self, serializer):
        if not teacher_groups(self.request.user).filter(pk=serializer.validated_data["group"].pk).exists():
            raise PermissionDenied("Это не ваша группа")
        rec = serializer.save()
        members = User.objects.filter(profile__group=rec.group, profile__role=Profile.STUDENT)
        telegram.notify_many(members, f"🎬 Новая запись урока: <b>{rec.title or f'глава {rec.chapter_num}'}</b>",
                             telegram.site_button("Смотреть", "home"))


class GroupTaskViewSet(viewsets.ModelViewSet):
    """Задания группе: преподаватель — своим группам, руководитель — любым."""
    serializer_class = GroupTaskSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        qs = GroupTask.objects.select_related("group", "author__profile")
        user = self.request.user
        if is_teacher(user):
            return qs if is_admin(user) else qs.filter(group__teacher=user)
        g = student_group(user)
        return qs.filter(group=g, chapter_num__lte=g.unlocked) if g else qs.none()

    def _check(self, group):
        if not teacher_groups(self.request.user).filter(pk=group.pk).exists():
            raise PermissionDenied("Это не ваша группа")

    def perform_create(self, serializer):
        self._check(serializer.validated_data["group"])
        task = serializer.save(author=self.request.user)
        if task.chapter_num <= task.group.unlocked:
            members = User.objects.filter(profile__group=task.group, profile__role=Profile.STUDENT)
            kind = "Новое задание" if task.replace else "Дополнительное задание"
            telegram.notify_many(members, f"📝 {kind} к главе {task.chapter_num}:\n{task.text[:300]}",
                                 telegram.site_button("Открыть", "hw"))

    def perform_update(self, serializer):
        self._check(serializer.instance.group)
        if "group" in serializer.validated_data:
            self._check(serializer.validated_data["group"])
        serializer.save()

    def perform_destroy(self, instance):
        self._check(instance.group)
        instance.delete()


# ---------- Домашка ----------
class HomeworkViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                      mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = HomeworkSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = Homework.objects.select_related("student__profile", "chapter").prefetch_related("files")
        user = self.request.user
        if is_teacher(user):
            if not is_admin(user):
                qs = qs.filter(student__profile__group__teacher=user)
            st = self.request.query_params.get("status")
            return qs.filter(status=st) if st else qs
        return qs.filter(student=user)

    def destroy(self, request, *args, **kwargs):
        if not is_teacher(request.user):
            raise PermissionDenied("Удалять может только преподаватель")
        return super().destroy(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        if not is_teacher(request.user) and not student_group(request.user):
            raise PermissionDenied("Сначала вступите в группу по ссылке преподавателя")
        chapter = get_object_or_404(Chapter, pk=request.data.get("chapter"))
        if not can_open_chapter(request.user, chapter):
            raise PermissionDenied("Эта глава ещё закрыта")
        files = request.FILES.getlist("files")
        text = str(request.data.get("text", "")).strip()
        if not text and not files:
            raise ValidationError({"detail": "Напишите ответ или прикрепите файл"})
        if len(files) > 10:
            raise ValidationError({"detail": "Не больше 10 файлов"})
        limit = settings.MAX_HOMEWORK_FILE_MB * 1024 * 1024
        for f in files:
            if f.size > limit:
                raise ValidationError({"detail": f"Файл «{f.name}» больше {settings.MAX_HOMEWORK_FILE_MB} МБ"})
            if not (f.content_type or "").startswith(ALLOWED_TYPES):
                raise ValidationError({"detail": f"Файл «{f.name}»: можно фото, аудио, видео или PDF"})
        with transaction.atomic():
            hw = Homework.objects.create(student=request.user, chapter=chapter, text=text[:20000])
            for f in files:
                HomeworkFile.objects.create(homework=hw, file=f, name=f.name[:255], content_type=f.content_type or "")
        if ai.mode() in ("auto", "auto_student") and not is_teacher(request.user):
            hw_id = hw.id
            transaction.on_commit(lambda: ai.check_in_background(hw_id))
        g = student_group(request.user)
        if g and g.teacher:
            telegram.notify(g.teacher, f"📒 Новая домашка: <b>{display_name(request.user)}</b> ({g.name}), глава {chapter.num}",
                            telegram.site_button("Проверить", "review"))
        return Response(self.get_serializer(hw).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def review(self, request, pk=None):
        hw = self.get_object()
        st = request.data.get("status")
        if st not in (Homework.APPROVED, Homework.REVISE, Homework.PENDING):
            raise ValidationError({"status": "Неверный статус"})
        comment = str(request.data.get("comment", "")).strip()
        if st == Homework.REVISE and not comment:
            raise ValidationError({"detail": "Напишите, что нужно исправить"})
        hw.status, hw.teacher_comment = st, comment
        hw.reviewed_at, hw.reviewed_by = timezone.now(), request.user
        hw.save()
        self._notify_checked(hw)
        return Response(self.get_serializer(hw).data)

    def _notify_checked(self, hw):
        if hw.status == Homework.APPROVED:
            text = "✅ Домашка принята!"
        elif hw.status == Homework.REVISE:
            text = "✏️ Домашку нужно немного исправить."
        else:
            return
        ch = f" (глава {hw.chapter.num})" if hw.chapter else ""
        telegram.notify(hw.student, f"{text}{ch} Комментарий преподавателя — в кабинете.", telegram.site_button("Открыть", "hw"))

    @action(detail=True, methods=["post"], permission_classes=[IsTeacher])
    def ai_check(self, request, pk=None):
        hw = self.get_object()
        if not ai.enabled():
            raise ValidationError({"detail": "ИИ не подключён: руководитель добавляет ключ в «Школа → Настройки»"})
        try:
            comment = ai.check_homework(hw)
        except Exception as e:  # noqa: BLE001 — показываем причину преподавателю
            from .views_extra import _ai_error
            raise ValidationError({"detail": _ai_error(e)}) from e
        hw.ai_comment = comment
        if request.data.get("approve"):
            hw.status, hw.teacher_comment = Homework.APPROVED, comment
            hw.reviewed_at, hw.reviewed_by = timezone.now(), request.user
        hw.save()
        if request.data.get("approve"):
            self._notify_checked(hw)
        return Response(self.get_serializer(hw).data)


# ---------- Оплата учениц (руководитель; ученица видит свою в /me) ----------
def _int(value, field):
    try:
        return int(value)
    except (TypeError, ValueError) as e:
        raise ValidationError({field: "Введите число"}) from e


def _date(value):
    try:
        return datetime.date.fromisoformat(str(value or timezone.localdate()))
    except ValueError as e:
        raise ValidationError({"paid_at": "Неверная дата"}) from e


@api_view(["GET"])
@permission_classes([IsAdmin])
def finance_students(request):
    """Преподаватели → их группы и индивидуальные → ученицы: сколько начислено за месяц, внесено, осталось."""
    period = parse_period(request.query_params.get("period"))
    groups = list(Group.objects.select_related("teacher__profile", "course").order_by("kind", "name"))
    for g in groups:
        ensure_charges(g)
    charges = (Charge.objects.filter(period=period).select_related("student__profile", "group")
               .prefetch_related("payments").order_by("student__profile__full_name"))
    by_group = {}
    for c in charges:
        d = charge_data(c)
        d["student_name"] = display_name(c.student)
        d["in_group"] = c.student.profile.group_id == c.group_id if hasattr(c.student, "profile") else False
        by_group.setdefault(c.group_id, []).append(d)
    teachers = {}
    for g in groups:
        items = by_group.get(g.id, [])
        key = g.teacher_id or 0
        t = teachers.setdefault(key, {"id": key, "name": display_name(g.teacher) or "Без преподавателя", "groups": []})
        t["groups"].append({
            "id": g.id, "name": g.name, "kind": g.kind, "schedule": g.schedule, "course": g.course_id,
            "price": g.price, "members": g.members.count(), "teacher": g.teacher_id,
            "charges": items, "paid_count": sum(1 for i in items if i["left"] == 0), **totals(items),
        })
    out = []
    for t in teachers.values():
        t.update(totals(t["groups"], due="due"))
        out.append(t)
    out.sort(key=lambda t: (t["id"] == 0, t["name"]))
    debts = (Charge.objects.filter(period__lt=period).select_related("student__profile", "group").prefetch_related("payments"))
    old_left = sum(charge_data(c)["left"] for c in debts)
    return Response({"period": period_str(period), "teachers": out,
                     "total": {**totals(out, due="due"), "old_debts": old_left}})


@api_view(["POST"])
@permission_classes([IsAdmin])
def finance_pay(request):
    c = get_object_or_404(Charge, pk=request.data.get("charge"))
    amount = _int(request.data.get("amount"), "amount")
    if amount <= 0:
        raise ValidationError({"amount": "Сумма должна быть больше нуля"})
    Payment.objects.create(charge=c, amount=amount, paid_at=_date(request.data.get("paid_at")),
                           note=str(request.data.get("note", ""))[:300], created_by=request.user)
    return Response(charge_data(c), status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAdmin])
def finance_payment_delete(request, pk):
    get_object_or_404(Payment, pk=pk).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAdmin])
def finance_charge(request, pk):
    c = get_object_or_404(Charge, pk=pk)
    if request.method == "DELETE":
        c.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    c.amount = max(0, _int(request.data.get("amount"), "amount"))
    c.save(update_fields=["amount"])
    return Response(charge_data(c))


# ---------- Оплата преподавателям (руководитель — все, преподаватель — только своя) ----------
def _staff_users():
    return User.objects.filter(Q(profile__role__in=[Profile.TEACHER, Profile.ADMIN]) | Q(is_superuser=True)).select_related("profile")


@api_view(["GET"])
@permission_classes([IsAdmin])
def salary_list(request):
    period = parse_period(request.query_params.get("period"))
    rows = []
    for u in _staff_users():
        m = teacher_month(u, period)
        if not m["groups"] and not m["payouts"] and role_of(u) == "admin":
            continue
        rows.append({"id": u.id, "name": display_name(u), "groups": len(m["groups"]), "earned": m["earned"],
                     "paid": m["paid"], "left": m["left"], "debt_all": teacher_debt(u, period)})
    rows.sort(key=lambda r: r["name"])
    return Response({"period": period_str(period), "teachers": rows,
                     "total": {"earned": sum(r["earned"] for r in rows), "paid": sum(r["paid"] for r in rows),
                               "left": sum(r["left"] for r in rows)}})


@api_view(["GET"])
@permission_classes([IsTeacher])
def salary_detail(request, pk=None):
    if pk is None or str(pk) == str(request.user.id):
        teacher = request.user
    elif is_admin(request.user):
        teacher = get_object_or_404(User, pk=pk)
    else:
        raise PermissionDenied("Можно смотреть только свою оплату")
    period = parse_period(request.query_params.get("period"))
    data = teacher_month(teacher, period)
    data.update({"teacher": teacher.id, "name": display_name(teacher), "debt_all": teacher_debt(teacher, period),
                 "prev": period_str(month_start(period - datetime.timedelta(days=1))), "next": period_str(next_month(period))})
    return Response(data)


@api_view(["POST"])
@permission_classes([IsAdmin])
def salary_payout(request):
    teacher = get_object_or_404(User, pk=request.data.get("teacher"))
    amount = _int(request.data.get("amount"), "amount")
    if amount <= 0:
        raise ValidationError({"amount": "Сумма должна быть больше нуля"})
    TeacherPayout.objects.create(teacher=teacher, period=parse_period(request.data.get("period")), amount=amount,
                                 paid_at=_date(request.data.get("paid_at")), note=str(request.data.get("note", ""))[:300],
                                 created_by=request.user)
    return Response({"ok": True}, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAdmin])
def salary_payout_delete(request, pk):
    get_object_or_404(TeacherPayout, pk=pk).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


# ---------- Библиотека ----------
def library_open(user):
    """Библиотека — для преподавателей и учениц, которые уже в группе."""
    return is_teacher(user) or bool(student_group(user))


class LibrarySectionViewSet(viewsets.ModelViewSet):
    serializer_class = LibrarySectionSerializer
    permission_classes = [ReadOrTeacher]

    def get_queryset(self):
        qs = LibrarySection.objects.all()
        return qs if library_open(self.request.user) else qs.none()


class BookViewSet(viewsets.ModelViewSet):
    serializer_class = BookSerializer
    permission_classes = [ReadOrTeacher]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = Book.objects.select_related("section")
        return qs if library_open(self.request.user) else qs.none()

    def perform_create(self, serializer):
        f = self.request.FILES.get("file")
        if f and f.size > settings.MAX_BOOK_FILE_MB * 1024 * 1024:
            raise ValidationError({"detail": f"Файл больше {settings.MAX_BOOK_FILE_MB} МБ — загрузите на Google Диск и вставьте ссылку"})
        serializer.save(created_by=self.request.user)


# ---------- Файлы по подписанной ссылке ----------
def _signed_file(request, pk, salt):
    try:
        value = signing.TimestampSigner(salt=salt).unsign(request.query_params.get("sig", ""), max_age=60 * 60 * 6)
    except signing.BadSignature as e:
        raise Http404 from e
    if value != str(pk):
        raise Http404


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def homework_file(request, pk):
    _signed_file(request, pk, FILE_SALT)
    f = get_object_or_404(HomeworkFile, pk=pk)
    return file_response(request, f.file, content_type=f.content_type or "")


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def book_file(request, pk):
    _signed_file(request, pk, BOOK_SALT)
    b = get_object_or_404(Book, pk=pk)
    if not b.file:
        raise Http404
    return file_response(request, b.file, content_type=b.content_type or "", filename=b.file_name or None)
