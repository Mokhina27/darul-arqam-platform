import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import school.models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Course",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=200, verbose_name="Название")),
                ("level", models.CharField(blank=True, max_length=100, verbose_name="Уровень")),
                ("description", models.TextField(blank=True, verbose_name="Описание")),
                ("sort", models.PositiveIntegerField(default=0, verbose_name="Порядок")),
                ("show_in_catalog", models.BooleanField(default=True, verbose_name="Показывать во вкладке «Курсы школы»")),
            ],
            options={"verbose_name": "Курс", "verbose_name_plural": "Курсы", "ordering": ["sort", "id"]},
        ),
        migrations.CreateModel(
            name="Group",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=200, verbose_name="Название")),
                ("kind", models.CharField(choices=[("group", "Группа"), ("individual", "Индивидуально")], default="group", max_length=20, verbose_name="Формат")),
                ("current", models.PositiveIntegerField(default=1, verbose_name="Сейчас проходим главу")),
                ("unlocked", models.PositiveIntegerField(default=1, verbose_name="Открыто до главы")),
                ("invite_code", models.CharField(db_index=True, default=school.models.new_invite_code, max_length=32, verbose_name="Код приглашения")),
                ("package_size", models.PositiveIntegerField(default=12, verbose_name="Уроков в абонементе")),
                ("remind_after", models.PositiveIntegerField(default=8, verbose_name="Напомнить об оплате после урока")),
                ("package_no", models.PositiveIntegerField(default=1, verbose_name="Текущий абонемент №")),
                ("schedule", models.CharField(blank=True, max_length=200, verbose_name="Время занятий")),
                ("price", models.PositiveIntegerField(default=0, verbose_name="Оплата ученицы в месяц")),
                ("teacher_rate", models.PositiveIntegerField(default=0, verbose_name="Оплата преподавателю")),
                ("teacher_rate_type", models.CharField(choices=[("lesson", "за урок"), ("month", "в месяц")], default="lesson", max_length=10, verbose_name="Как считать оплату преподавателю")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("course", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="groups", to="school.course", verbose_name="Курс")),
                ("teacher", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="teaching_groups", to=settings.AUTH_USER_MODEL, verbose_name="Преподаватель")),
            ],
            options={"verbose_name": "Группа", "verbose_name_plural": "Группы", "ordering": ["name"]},
        ),
        migrations.CreateModel(
            name="Profile",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("full_name", models.CharField(blank=True, max_length=200, verbose_name="Имя и фамилия")),
                ("phone", models.CharField(blank=True, max_length=100, verbose_name="Телефон / Telegram")),
                ("role", models.CharField(choices=[("student", "Ученица"), ("teacher", "Преподаватель"), ("admin", "Руководитель")], default="student", max_length=20, verbose_name="Роль")),
                ("group", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="members", to="school.group", verbose_name="Группа")),
                ("user", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="profile", to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Профиль", "verbose_name_plural": "Профили"},
        ),
        migrations.CreateModel(
            name="Chapter",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("num", models.PositiveIntegerField(verbose_name="Номер")),
                ("title", models.CharField(max_length=200, verbose_name="Название")),
                ("words", models.JSONField(blank=True, default=list, verbose_name="Новые слова")),
                ("extra", models.JSONField(blank=True, default=list, verbose_name="Слова, которые можно использовать")),
                ("phrases", models.JSONField(blank=True, default=list, verbose_name="Фразы")),
                ("dialogue", models.JSONField(blank=True, default=list, verbose_name="Диалог")),
                ("homework", models.TextField(blank=True, verbose_name="Домашнее задание")),
                ("course", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="chapters", to="school.course", verbose_name="Курс")),
            ],
            options={"verbose_name": "Глава", "verbose_name_plural": "Главы", "ordering": ["course", "num"], "unique_together": {("course", "num")}},
        ),
        migrations.CreateModel(
            name="Recording",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("chapter_num", models.PositiveIntegerField(verbose_name="Номер главы")),
                ("title", models.CharField(blank=True, max_length=200, verbose_name="Название")),
                ("url", models.URLField(max_length=500, verbose_name="Ссылка")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("group", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="recordings", to="school.group", verbose_name="Группа")),
            ],
            options={"verbose_name": "Запись урока", "verbose_name_plural": "Записи уроков", "ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="Homework",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("text", models.TextField(blank=True, verbose_name="Ответ")),
                ("status", models.CharField(choices=[("pending", "На проверке"), ("approved", "Принято"), ("revise", "Нужно исправить")], default="pending", max_length=20, verbose_name="Статус")),
                ("teacher_comment", models.TextField(blank=True, verbose_name="Комментарий преподавателя")),
                ("ai_comment", models.TextField(blank=True, verbose_name="Проверка ИИ")),
                ("created_at", models.DateTimeField(auto_now_add=True, verbose_name="Сдано")),
                ("reviewed_at", models.DateTimeField(blank=True, null=True, verbose_name="Проверено")),
                ("chapter", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="homeworks", to="school.chapter", verbose_name="Глава")),
                ("reviewed_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
                ("student", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="homework", to=settings.AUTH_USER_MODEL, verbose_name="Ученица")),
            ],
            options={"verbose_name": "Домашнее задание", "verbose_name_plural": "Домашние задания", "ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="HomeworkFile",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("file", models.FileField(upload_to=school.models.homework_path)),
                ("name", models.CharField(max_length=255)),
                ("content_type", models.CharField(blank=True, max_length=100)),
                ("homework", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="files", to="school.homework")),
            ],
            options={"verbose_name": "Файл домашки", "verbose_name_plural": "Файлы домашки"},
        ),
        migrations.CreateModel(
            name="Lesson",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("package_no", models.PositiveIntegerField(verbose_name="Абонемент №")),
                ("date", models.DateField(verbose_name="Дата")),
                ("chapter_num", models.PositiveIntegerField(blank=True, null=True, verbose_name="Глава")),
                ("note", models.CharField(blank=True, max_length=300, verbose_name="Тема / заметка")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("group", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="lessons", to="school.group", verbose_name="Группа")),
                ("marked_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
                ("teacher", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="taught_lessons", to=settings.AUTH_USER_MODEL, verbose_name="Преподаватель")),
                ("teacher_fee", models.PositiveIntegerField(default=0, verbose_name="Оплата преподавателю за урок")),
            ],
            options={"verbose_name": "Проведённый урок", "verbose_name_plural": "Проведённые уроки", "ordering": ["-date", "-id"]},
        ),
        migrations.CreateModel(
            name="Charge",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("period", models.DateField(verbose_name="Месяц (1-е число)")),
                ("amount", models.PositiveIntegerField(verbose_name="Сумма к оплате")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("group", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="charges", to="school.group", verbose_name="Группа")),
                ("student", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="charges", to=settings.AUTH_USER_MODEL, verbose_name="Ученица")),
            ],
            options={"verbose_name": "Начисление ученице", "verbose_name_plural": "Начисления ученицам", "ordering": ["-period", "group", "id"], "unique_together": {("student", "group", "period")}},
        ),
        migrations.CreateModel(
            name="Payment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("amount", models.PositiveIntegerField(verbose_name="Внесено")),
                ("paid_at", models.DateField(verbose_name="Дата оплаты")),
                ("note", models.CharField(blank=True, max_length=300, verbose_name="Комментарий")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("charge", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="payments", to="school.charge", verbose_name="Начисление")),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Оплата от ученицы", "verbose_name_plural": "Оплаты от учениц", "ordering": ["-paid_at", "-id"]},
        ),
        migrations.CreateModel(
            name="TeacherPayout",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("period", models.DateField(verbose_name="За месяц (1-е число)")),
                ("amount", models.PositiveIntegerField(verbose_name="Выплачено")),
                ("paid_at", models.DateField(verbose_name="Дата выплаты")),
                ("note", models.CharField(blank=True, max_length=300, verbose_name="Комментарий")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
                ("teacher", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="payouts", to=settings.AUTH_USER_MODEL, verbose_name="Преподаватель")),
            ],
            options={"verbose_name": "Выплата преподавателю", "verbose_name_plural": "Выплаты преподавателям", "ordering": ["-paid_at", "-id"]},
        ),
        migrations.CreateModel(
            name="LibrarySection",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=200, verbose_name="Раздел")),
                ("sort", models.PositiveIntegerField(default=0, verbose_name="Порядок")),
            ],
            options={"verbose_name": "Раздел библиотеки", "verbose_name_plural": "Разделы библиотеки", "ordering": ["sort", "id"]},
        ),
        migrations.CreateModel(
            name="Book",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=300, verbose_name="Название")),
                ("author", models.CharField(blank=True, max_length=200, verbose_name="Автор")),
                ("level", models.CharField(blank=True, max_length=100, verbose_name="Уровень")),
                ("description", models.TextField(blank=True, verbose_name="Описание")),
                ("file", models.FileField(blank=True, upload_to=school.models.book_path, verbose_name="Файл (PDF и др.)")),
                ("file_name", models.CharField(blank=True, max_length=255)),
                ("content_type", models.CharField(blank=True, max_length=100)),
                ("url", models.URLField(blank=True, max_length=500, verbose_name="Или ссылка")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
                ("section", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="books", to="school.librarysection", verbose_name="Раздел")),
            ],
            options={"verbose_name": "Книга", "verbose_name_plural": "Книги", "ordering": ["section", "title"]},
        ),
    ]
