import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("school", "0002_features"),
    ]

    operations = [
        migrations.CreateModel(
            name="WordAudio",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("ar", models.CharField(max_length=200, verbose_name="Слово")),
                ("file", models.FileField(upload_to="audio/words/", verbose_name="Аудио")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("chapter", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="word_audio", to="school.chapter", verbose_name="Глава")),
            ],
            options={
                "verbose_name": "Озвучка слова",
                "verbose_name_plural": "Озвучка слов",
                "unique_together": {("chapter", "ar")},
            },
        ),
    ]
