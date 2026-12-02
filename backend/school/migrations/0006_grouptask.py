import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("school", "0005_ai_provider"),
    ]

    operations = [
        migrations.CreateModel(
            name="GroupTask",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("chapter_num", models.PositiveIntegerField(verbose_name="Номер главы")),
                ("text", models.TextField(verbose_name="Задание")),
                ("replace", models.BooleanField(default=False, verbose_name="Вместо задания из главы")),
                ("due", models.DateField(blank=True, null=True, verbose_name="Сдать до")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("author", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL, verbose_name="Кто дал")),
                ("group", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="tasks", to="school.group", verbose_name="Группа")),
            ],
            options={
                "verbose_name": "Задание группе",
                "verbose_name_plural": "Задания группам",
                "ordering": ["chapter_num", "created_at"],
            },
        ),
    ]
