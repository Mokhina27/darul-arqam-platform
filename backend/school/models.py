import secrets
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models


class Course(models.Model):
    title = models.CharField("Название", max_length=200)
    level = models.CharField("Уровень", max_length=100, blank=True)
    description = models.TextField("Описание", blank=True)
    sort = models.PositiveIntegerField("Порядок", default=0)
    show_in_catalog = models.BooleanField("Показывать во вкладке «Курсы школы»", default=True)

    class Meta:
        ordering = ["sort", "id"]
        verbose_name = "Курс"
        verbose_name_plural = "Курсы"

    def __str__(self):
        return self.title


def new_invite_code():
    return secrets.token_urlsafe(9)


class Group(models.Model):
    GROUP, INDIVIDUAL = "group", "individual"
    KINDS = [(GROUP, "Группа"), (INDIVIDUAL, "Индивидуально")]

    name = models.CharField("Название", max_length=200)
    kind = models.CharField("Формат", max_length=20, choices=KINDS, default=GROUP)
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name="groups", verbose_name="Курс")
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="teaching_groups", verbose_name="Преподаватель")
    current = models.PositiveIntegerField("Сейчас проходим главу", default=1)
    unlocked = models.PositiveIntegerField("Открыто до главы", default=1)
    invite_code = models.CharField("Код приглашения", max_length=32, default=new_invite_code, db_index=True)
    package_size = models.PositiveIntegerField("Уроков в абонементе", default=12)
    remind_after = models.PositiveIntegerField("Напомнить об оплате после урока", default=8)
    package_no = models.PositiveIntegerField("Текущий абонемент №", default=1)
    schedule = models.CharField("Время занятий", max_length=200, blank=True)
    lesson_days = models.JSONField("Дни занятий (0=пн … 6=вс)", default=list, blank=True)
    lesson_time = models.TimeField("Время начала", null=True, blank=True)
    meeting_url = models.URLField("Ссылка на урок (Zoom, Telegram)", max_length=500, blank=True)
    last_reminder_at = models.DateTimeField(null=True, blank=True)
    price = models.PositiveIntegerField("Оплата ученицы в месяц", default=0)
    teacher_rate = models.PositiveIntegerField("Оплата преподавателю", default=0)
    teacher_rate_type = models.CharField("Как считать оплату преподавателю", max_length=10,
                                         choices=[("lesson", "за урок"), ("month", "в месяц")], default="lesson")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Группа"
        verbose_name_plural = "Группы"

    def __str__(self):
        return self.name


class Profile(models.Model):
    STUDENT, TEACHER, ADMIN = "student", "teacher", "admin"
    ROLES = [(STUDENT, "Ученица"), (TEACHER, "Преподаватель"), (ADMIN, "Руководитель")]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    full_name = models.CharField("Имя и фамилия", max_length=200, blank=True)
    phone = models.CharField("Телефон / Telegram", max_length=100, blank=True)
    role = models.CharField("Роль", max_length=20, choices=ROLES, default=STUDENT)
    group = models.ForeignKey(Group, null=True, blank=True, on_delete=models.SET_NULL, related_name="members", verbose_name="Группа")
    telegram_chat_id = models.CharField("Telegram chat id", max_length=50, blank=True)
    telegram_code = models.CharField(max_length=40, blank=True, db_index=True)
    reset_code = models.CharField(max_length=10, blank=True)
    reset_expires = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Профиль"
        verbose_name_plural = "Профили"

    def __str__(self):
        return self.full_name or self.user.email


class Chapter(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="chapters", verbose_name="Курс")
    num = models.PositiveIntegerField("Номер")
    title = models.CharField("Название", max_length=200)
    words = models.JSONField("Новые слова", default=list, blank=True)
    extra = models.JSONField("Слова, которые можно использовать", default=list, blank=True)
    phrases = models.JSONField("Фразы", default=list, blank=True)
    dialogue = models.JSONField("Диалог", default=list, blank=True)
    homework = models.TextField("Домашнее задание", blank=True)
    audio = models.FileField("Озвучка слов главы", upload_to="audio/chapters/", blank=True)

    class Meta:
        ordering = ["course", "num"]
        unique_together = [("course", "num")]
        verbose_name = "Глава"
        verbose_name_plural = "Главы"

    def __str__(self):
        return f"{self.course} — {self.num}. {self.title}"


class WordAudio(models.Model):
    """Озвучка отдельного слова или фразы голосом преподавателя."""
    chapter = models.ForeignKey(Chapter, on_delete=models.CASCADE, related_name="word_audio", verbose_name="Глава")
    ar = models.CharField("Слово", max_length=200)
    file = models.FileField("Аудио", upload_to="audio/words/")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("chapter", "ar")]
        verbose_name = "Озвучка слова"
        verbose_name_plural = "Озвучка слов"

    def __str__(self):
        return self.ar


class GroupTask(models.Model):
    """Задание преподавателя своей группе: дополнительно к заданию главы или вместо него."""
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="tasks", verbose_name="Группа")
    chapter_num = models.PositiveIntegerField("Номер главы")
    text = models.TextField("Задание")
    replace = models.BooleanField("Вместо задания из главы", default=False)
    due = models.DateField("Сдать до", null=True, blank=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                               related_name="+", verbose_name="Кто дал")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["chapter_num", "created_at"]
        verbose_name = "Задание группе"
        verbose_name_plural = "Задания группам"

    def __str__(self):
        return f"{self.group} · глава {self.chapter_num}"


class Recording(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="recordings", verbose_name="Группа")
    chapter_num = models.PositiveIntegerField("Номер главы")
    title = models.CharField("Название", max_length=200, blank=True)
    url = models.URLField("Ссылка", max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Запись урока"
        verbose_name_plural = "Записи уроков"


class Homework(models.Model):
    PENDING, APPROVED, REVISE = "pending", "approved", "revise"
    STATUSES = [(PENDING, "На проверке"), (APPROVED, "Принято"), (REVISE, "Нужно исправить")]

    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="homework", verbose_name="Ученица")
    chapter = models.ForeignKey(Chapter, null=True, blank=True, on_delete=models.SET_NULL, related_name="homeworks", verbose_name="Глава")
    text = models.TextField("Ответ", blank=True)
    status = models.CharField("Статус", max_length=20, choices=STATUSES, default=PENDING)
    teacher_comment = models.TextField("Комментарий преподавателя", blank=True)
    ai_comment = models.TextField("Проверка ИИ", blank=True)
    created_at = models.DateTimeField("Сдано", auto_now_add=True)
    reviewed_at = models.DateTimeField("Проверено", null=True, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Домашнее задание"
        verbose_name_plural = "Домашние задания"


def homework_path(instance, filename):
    return f"homework/{instance.homework.student_id}/{uuid.uuid4().hex}{Path(filename).suffix.lower()[:10]}"


class HomeworkFile(models.Model):
    homework = models.ForeignKey(Homework, on_delete=models.CASCADE, related_name="files")
    file = models.FileField(upload_to=homework_path)
    name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100, blank=True)

    class Meta:
        verbose_name = "Файл домашки"
        verbose_name_plural = "Файлы домашки"


class Lesson(models.Model):
    """Проведённый урок — отмечает преподаватель после занятия."""
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="lessons", verbose_name="Группа")
    package_no = models.PositiveIntegerField("Абонемент №")
    date = models.DateField("Дата")
    chapter_num = models.PositiveIntegerField("Глава", null=True, blank=True)
    note = models.CharField("Тема / заметка", max_length=300, blank=True)
    marked_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name="taught_lessons", verbose_name="Преподаватель")
    teacher_fee = models.PositiveIntegerField("Оплата преподавателю за урок", default=0)
    absent = models.JSONField("Отсутствовали (id учениц)", default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Проведённый урок"
        verbose_name_plural = "Проведённые уроки"


class Charge(models.Model):
    """Начисление ученице за месяц в группе. Создаётся автоматически по цене группы."""
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="charges", verbose_name="Ученица")
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name="charges", verbose_name="Группа")
    period = models.DateField("Месяц (1-е число)")
    amount = models.PositiveIntegerField("Сумма к оплате")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-period", "group", "id"]
        unique_together = [("student", "group", "period")]
        verbose_name = "Начисление ученице"
        verbose_name_plural = "Начисления ученицам"


class Payment(models.Model):
    """Оплата от ученицы по начислению (можно частями)."""
    charge = models.ForeignKey(Charge, on_delete=models.CASCADE, related_name="payments", verbose_name="Начисление")
    amount = models.PositiveIntegerField("Внесено")
    paid_at = models.DateField("Дата оплаты")
    note = models.CharField("Комментарий", max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_at", "-id"]
        verbose_name = "Оплата от ученицы"
        verbose_name_plural = "Оплаты от учениц"


class TeacherPayout(models.Model):
    """Выплата преподавателю за месяц (можно частями)."""
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payouts", verbose_name="Преподаватель")
    period = models.DateField("За месяц (1-е число)")
    amount = models.PositiveIntegerField("Выплачено")
    paid_at = models.DateField("Дата выплаты")
    note = models.CharField("Комментарий", max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_at", "-id"]
        verbose_name = "Выплата преподавателю"
        verbose_name_plural = "Выплаты преподавателям"


class LibrarySection(models.Model):
    title = models.CharField("Раздел", max_length=200)
    sort = models.PositiveIntegerField("Порядок", default=0)

    class Meta:
        ordering = ["sort", "id"]
        verbose_name = "Раздел библиотеки"
        verbose_name_plural = "Разделы библиотеки"

    def __str__(self):
        return self.title


def book_path(instance, filename):
    return f"library/{uuid.uuid4().hex}{Path(filename).suffix.lower()[:10]}"


class Book(models.Model):
    section = models.ForeignKey(LibrarySection, on_delete=models.CASCADE, related_name="books", verbose_name="Раздел")
    title = models.CharField("Название", max_length=300)
    author = models.CharField("Автор", max_length=200, blank=True)
    level = models.CharField("Уровень", max_length=100, blank=True)
    description = models.TextField("Описание", blank=True)
    file = models.FileField("Файл (PDF и др.)", upload_to=book_path, blank=True)
    file_name = models.CharField(max_length=255, blank=True)
    content_type = models.CharField(max_length=100, blank=True)
    url = models.URLField("Или ссылка", max_length=500, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["section", "title"]
        verbose_name = "Книга"
        verbose_name_plural = "Книги"

    def __str__(self):
        return self.title


AI_PROVIDERS = [("gemini", "Gemini (Google) — бесплатный лимит"), ("claude", "Claude (Anthropic) — оплата по факту")]
AI_MODES = [("manual", "По кнопке преподавателя"), ("auto", "Сразу после сдачи — видит преподаватель"),
            ("auto_student", "Сразу после сдачи — ошибки видит и ученица")]


class SiteSettings(models.Model):
    """Настройки школы — меняет руководитель прямо на платформе."""
    school_name = models.CharField("Название школы", max_length=200, default="Darul Arqam")
    contact_url = models.URLField("Ссылка на администратора", max_length=500, blank=True)
    currency = models.CharField("Валюта", max_length=10, default="₽")
    bot_username = models.CharField("Имя Telegram-бота (без @)", max_length=100, blank=True)
    week_words_count = models.PositiveIntegerField("Слов недели", default=3)
    week_words_days = models.PositiveIntegerField("Обновлять слова каждые N дней", default=7)
    arabic_font = models.CharField("Арабский шрифт", max_length=20, default="scheherazade",
                                   choices=[("scheherazade", "Scheherazade New"), ("amiri", "Amiri")])
    ai_key = models.CharField("Ключ Claude API для ИИ-проверки", max_length=300, blank=True)
    ai_mode = models.CharField("Когда ИИ проверяет домашку", max_length=20, default="manual", choices=AI_MODES)
    ai_provider = models.CharField("Какой ИИ проверяет", max_length=20, default="gemini", choices=AI_PROVIDERS)
    gemini_key = models.CharField("Ключ Gemini API (Google)", max_length=300, blank=True)

    class Meta:
        verbose_name = "Настройки школы"
        verbose_name_plural = "Настройки школы"

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Activity(models.Model):
    """День, когда ученица заходила или занималась — для серии дней."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activity")
    date = models.DateField()

    class Meta:
        unique_together = [("user", "date")]


class GameResult(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="game_results")
    game = models.CharField(max_length=30)
    score = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)


class WordCard(models.Model):
    """Карточка слова для повторения по интервалам (коробки Лейтнера)."""
    INTERVALS = [0, 1, 2, 4, 8, 16, 32]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="word_cards")
    ar = models.CharField(max_length=300)
    ru = models.CharField(max_length=300)
    box = models.PositiveIntegerField(default=0)
    due = models.DateField()
    seen = models.PositiveIntegerField(default=0)
    correct = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = [("user", "ar")]


class Application(models.Model):
    """Заявка на курс."""
    NEW, DONE = "new", "done"
    full_name = models.CharField("Имя", max_length=200)
    phone = models.CharField("Телефон / Telegram", max_length=100)
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.SET_NULL, verbose_name="Курс")
    comment = models.TextField("Комментарий", blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    status = models.CharField("Статус", max_length=10, choices=[(NEW, "новая"), (DONE, "обработана")], default=NEW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Заявка на курс"
        verbose_name_plural = "Заявки на курсы"


class Story(models.Model):
    """Рассказ для чтения: нажатие на слово показывает перевод."""
    title = models.CharField("Название", max_length=300)
    level = models.CharField("Уровень", max_length=100, blank=True)
    text = models.TextField("Текст на арабском")
    translation = models.TextField("Перевод целиком", blank=True)
    glossary = models.JSONField("Словарик: слово — перевод", default=list, blank=True)
    audio = models.FileField("Аудио", upload_to="audio/stories/", blank=True)
    sort = models.PositiveIntegerField("Порядок", default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort", "id"]
        verbose_name = "Рассказ"
        verbose_name_plural = "Рассказы"

    def __str__(self):
        return self.title
