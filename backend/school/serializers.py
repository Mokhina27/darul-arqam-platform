from django.core import signing
from django.db.models import Max
from rest_framework import serializers

from .models import Book, Chapter, Course, Group, GroupTask, Homework, HomeworkFile, Lesson, LibrarySection, Profile, Recording
from .permissions import can_open_chapter, is_admin, is_teacher
from .services import progress

FILE_SALT = "homework-file"
BOOK_SALT = "library-file"
CONTENT_FIELDS = ("words", "extra", "phrases", "dialogue", "homework")


def signed_url(prefix, salt, obj_id):
    return f"/api/{prefix}/{obj_id}/?sig={signing.TimestampSigner(salt=salt).sign(str(obj_id))}"


def display_name(user):
    if not user:
        return ""
    p = getattr(user, "profile", None)
    return (p.full_name if p else "") or user.email or user.username


def validate_pairs(value):
    if not isinstance(value, list):
        raise serializers.ValidationError("Ожидается список")
    clean = []
    for item in value[:300]:
        if not isinstance(item, dict):
            raise serializers.ValidationError("Каждая строка: {ar, ru}")
        ar, ru = str(item.get("ar", "")).strip(), str(item.get("ru", "")).strip()
        if ar or ru:
            clean.append({"ar": ar[:500], "ru": ru[:500]})
    return clean


class CourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = ["id", "title", "level", "description", "sort", "show_in_catalog"]


class GroupSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    teacher_name = serializers.SerializerMethodField()
    max_num = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()
    members = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = ["id", "name", "kind", "course", "course_title", "teacher", "teacher_name", "current", "unlocked",
                  "invite_code", "package_size", "remind_after", "package_no", "schedule", "lesson_days", "lesson_time",
                  "meeting_url", "price", "teacher_rate",
                  "teacher_rate_type", "max_num", "progress", "members"]
        read_only_fields = ["invite_code", "package_no"]

    def get_teacher_name(self, obj):
        return display_name(obj.teacher)

    def get_max_num(self, obj):
        return obj.course.chapters.aggregate(m=Max("num"))["m"] or 0

    def get_progress(self, obj):
        return progress(obj)

    def get_members(self, obj):
        if not is_teacher(self.context["request"].user):
            return None
        return [{"id": m.user_id, "full_name": m.full_name or m.user.username}
                for m in obj.members.select_related("user").order_by("full_name")]

    def to_representation(self, obj):
        data = super().to_representation(obj)
        user = self.context["request"].user
        if not is_teacher(user):
            data.pop("invite_code", None)
            data.pop("members", None)
        if not is_admin(user):  # оплату учениц видит только руководитель
            data.pop("price", None)
        if not is_teacher(user):
            data.pop("teacher_rate", None)
            data.pop("teacher_rate_type", None)
        return data


class ChapterSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    open = serializers.SerializerMethodField()
    audio_url = serializers.SerializerMethodField()
    word_audio = serializers.SerializerMethodField()

    class Meta:
        model = Chapter
        fields = ["id", "course", "course_title", "num", "title", "open", "audio_url", "word_audio", *CONTENT_FIELDS]

    def get_audio_url(self, obj):
        if not obj.audio:
            return ""
        from .views_extra import signed
        return signed("chapters/audio", obj.id)

    def get_word_audio(self, obj):
        from .views_extra import signed
        return {wa.ar: signed("words/audio", wa.id) for wa in obj.word_audio.all()}

    def get_open(self, obj):
        return can_open_chapter(self.context["request"].user, obj)

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not data["open"]:  # закрытые главы — только номер и название
            for f in (*CONTENT_FIELDS, "audio_url", "word_audio"):
                data.pop(f, None)
        return data

    validate_words = validate_extra = validate_phrases = validate_dialogue = staticmethod(validate_pairs)


class StudentSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user_id", read_only=True)
    login = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    date_joined = serializers.DateTimeField(source="user.date_joined", read_only=True)
    group_name = serializers.CharField(source="group.name", read_only=True, default="")
    teacher_name = serializers.SerializerMethodField()
    hw_total = serializers.IntegerField(read_only=True)
    hw_approved = serializers.IntegerField(read_only=True)
    absences = serializers.SerializerMethodField()
    lessons_total = serializers.SerializerMethodField()
    telegram = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = ["id", "full_name", "login", "email", "phone", "group", "group_name", "teacher_name",
                  "date_joined", "hw_total", "hw_approved", "absences", "lessons_total", "telegram"]

    def get_teacher_name(self, obj):
        return display_name(obj.group.teacher) if obj.group else ""

    def _lessons(self, obj):
        if not obj.group_id:
            return []
        return list(obj.group.lessons.filter(date__gte=obj.user.date_joined.date()).values_list("absent", flat=True))

    def get_absences(self, obj):
        return sum(1 for a in self._lessons(obj) if obj.user_id in (a or []))

    def get_lessons_total(self, obj):
        return len(self._lessons(obj))

    def get_telegram(self, obj):
        return bool(obj.telegram_chat_id)


class StaffSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user_id", read_only=True)
    login = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    groups_count = serializers.IntegerField(read_only=True)
    students_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Profile
        fields = ["id", "full_name", "login", "email", "phone", "role", "groups_count", "students_count"]


class GroupTaskSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(source="group.name", read_only=True)
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = GroupTask
        fields = ["id", "group", "group_name", "chapter_num", "text", "replace", "due", "author_name", "created_at"]

    def get_author_name(self, obj):
        return display_name(obj.author) if obj.author else ""

    def validate_text(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("Напишите задание")
        return value


class RecordingSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(source="group.name", read_only=True)

    class Meta:
        model = Recording
        fields = ["id", "group", "group_name", "chapter_num", "title", "url", "created_at"]


class LessonSerializer(serializers.ModelSerializer):
    marked_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = ["id", "group", "package_no", "date", "chapter_num", "note", "absent", "marked_by_name", "created_at"]

    def get_marked_by_name(self, obj):
        return display_name(obj.marked_by)


class HomeworkFileSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = HomeworkFile
        fields = ["id", "name", "content_type", "url"]

    def get_url(self, obj):
        return signed_url("files", FILE_SALT, obj.id)


class HomeworkSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    group_name = serializers.SerializerMethodField()
    teacher_name = serializers.SerializerMethodField()
    chapter_num = serializers.IntegerField(source="chapter.num", read_only=True, default=None)
    chapter_title = serializers.CharField(source="chapter.title", read_only=True, default="")
    files = HomeworkFileSerializer(many=True, read_only=True)

    class Meta:
        model = Homework
        fields = ["id", "student", "student_name", "group_name", "teacher_name", "chapter", "chapter_num", "chapter_title", "text", "files",
                  "status", "teacher_comment", "ai_comment", "created_at", "reviewed_at"]
        read_only_fields = ["student", "status", "teacher_comment", "ai_comment", "created_at", "reviewed_at"]

    def get_student_name(self, obj):
        return display_name(obj.student)

    def to_representation(self, obj):
        data = super().to_representation(obj)
        req = self.context.get("request")
        if req and not is_teacher(req.user):  # черновик ИИ ученица видит, только если так настроено
            if "_ai_student" not in self.context:
                from . import ai
                self.context["_ai_student"] = ai.mode() == "auto_student"
            if not self.context["_ai_student"]:
                data["ai_comment"] = ""
        return data

    def _group(self, obj):
        p = getattr(obj.student, "profile", None)
        return p.group if p else None

    def get_group_name(self, obj):
        g = self._group(obj)
        return g.name if g else ""

    def get_teacher_name(self, obj):
        g = self._group(obj)
        return display_name(g.teacher) if g else ""


class LibrarySectionSerializer(serializers.ModelSerializer):
    books_count = serializers.IntegerField(source="books.count", read_only=True)

    class Meta:
        model = LibrarySection
        fields = ["id", "title", "sort", "books_count"]


class BookSerializer(serializers.ModelSerializer):
    section_title = serializers.CharField(source="section.title", read_only=True)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = ["id", "section", "section_title", "title", "author", "level", "description", "url",
                  "file", "file_url", "file_name", "content_type", "created_at"]
        read_only_fields = ["file_name", "content_type", "created_at"]
        extra_kwargs = {"file": {"write_only": True, "required": False}}

    def get_file_url(self, obj):
        return signed_url("library/files", BOOK_SALT, obj.id) if obj.file else ""

    def validate(self, attrs):
        f = attrs.get("file")
        if f:
            attrs["file_name"] = f.name[:255]
            attrs["content_type"] = getattr(f, "content_type", "") or ""
        if not self.instance and not f and not attrs.get("url"):
            raise serializers.ValidationError({"detail": "Прикрепите файл или вставьте ссылку"})
        return attrs
