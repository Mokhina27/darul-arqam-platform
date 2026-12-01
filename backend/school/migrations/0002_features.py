import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("school", "0001_initial"),
    ]

    operations = [
        migrations.AddField("profile", "telegram_chat_id", models.CharField(blank=True, max_length=50, verbose_name="Telegram chat id")),
        migrations.AddField("profile", "telegram_code", models.CharField(blank=True, db_index=True, max_length=40)),
        migrations.AddField("profile", "reset_code", models.CharField(blank=True, max_length=10)),
        migrations.AddField("profile", "reset_expires", models.DateTimeField(blank=True, null=True)),
        migrations.AddField("group", "lesson_days", models.JSONField(blank=True, default=list, verbose_name="Дни занятий (0=пн … 6=вс)")),
        migrations.AddField("group", "lesson_time", models.TimeField(blank=True, null=True, verbose_name="Время начала")),
        migrations.AddField("group", "meeting_url", models.URLField(blank=True, max_length=500, verbose_name="Ссылка на урок (Zoom, Telegram)")),
        migrations.AddField("group", "last_reminder_at", models.DateTimeField(blank=True, null=True)),
        migrations.AddField("lesson", "absent", models.JSONField(blank=True, default=list, verbose_name="Отсутствовали (id учениц)")),
        migrations.AddField("chapter", "audio", models.FileField(blank=True, upload_to="audio/chapters/", verbose_name="Озвучка слов главы")),
        migrations.CreateModel(
            name="SiteSettings",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("school_name", models.CharField(default="Darul Arqam", max_length=200, verbose_name="Название школы")),
                ("contact_url", models.URLField(blank=True, max_length=500, verbose_name="Ссылка на администратора")),
                ("currency", models.CharField(default="₽", max_length=10, verbose_name="Валюта")),
                ("bot_username", models.CharField(blank=True, max_length=100, verbose_name="Имя Telegram-бота (без @)")),
                ("week_words_count", models.PositiveIntegerField(default=3, verbose_name="Слов недели")),
                ("week_words_days", models.PositiveIntegerField(default=7, verbose_name="Обновлять слова каждые N дней")),
                ("arabic_font", models.CharField(choices=[("scheherazade", "Scheherazade New"), ("amiri", "Amiri")], default="scheherazade", max_length=20, verbose_name="Арабский шрифт")),
            ],
            options={"verbose_name": "Настройки школы", "verbose_name_plural": "Настройки школы"},
        ),
        migrations.CreateModel(
            name="Activity",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("date", models.DateField()),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="activity", to=settings.AUTH_USER_MODEL)),
            ],
            options={"unique_together": {("user", "date")}},
        ),
        migrations.CreateModel(
            name="GameResult",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("game", models.CharField(max_length=30)),
                ("score", models.PositiveIntegerField(default=0)),
                ("total", models.PositiveIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="game_results", to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.CreateModel(
            name="WordCard",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("ar", models.CharField(max_length=300)),
                ("ru", models.CharField(max_length=300)),
                ("box", models.PositiveIntegerField(default=0)),
                ("due", models.DateField()),
                ("seen", models.PositiveIntegerField(default=0)),
                ("correct", models.PositiveIntegerField(default=0)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="word_cards", to=settings.AUTH_USER_MODEL)),
            ],
            options={"unique_together": {("user", "ar")}},
        ),
        migrations.CreateModel(
            name="Application",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("full_name", models.CharField(max_length=200, verbose_name="Имя")),
                ("phone", models.CharField(max_length=100, verbose_name="Телефон / Telegram")),
                ("comment", models.TextField(blank=True, verbose_name="Комментарий")),
                ("status", models.CharField(choices=[("new", "новая"), ("done", "обработана")], default="new", max_length=10, verbose_name="Статус")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("course", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to="school.course", verbose_name="Курс")),
                ("user", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Заявка на курс", "verbose_name_plural": "Заявки на курсы", "ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="Story",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=300, verbose_name="Название")),
                ("level", models.CharField(blank=True, max_length=100, verbose_name="Уровень")),
                ("text", models.TextField(verbose_name="Текст на арабском")),
                ("translation", models.TextField(blank=True, verbose_name="Перевод целиком")),
                ("glossary", models.JSONField(blank=True, default=list, verbose_name="Словарик: слово — перевод")),
                ("audio", models.FileField(blank=True, upload_to="audio/stories/", verbose_name="Аудио")),
                ("sort", models.PositiveIntegerField(default=0, verbose_name="Порядок")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Рассказ", "verbose_name_plural": "Рассказы", "ordering": ["sort", "id"]},
        ),
    ]
