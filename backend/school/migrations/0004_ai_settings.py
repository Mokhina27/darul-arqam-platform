from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("school", "0003_wordaudio"),
    ]

    operations = [
        migrations.AddField(
            model_name="sitesettings",
            name="ai_key",
            field=models.CharField(blank=True, max_length=300, verbose_name="Ключ Claude API для ИИ-проверки"),
        ),
        migrations.AddField(
            model_name="sitesettings",
            name="ai_mode",
            field=models.CharField(choices=[("manual", "По кнопке преподавателя"), ("auto", "Сразу после сдачи — видит преподаватель"), ("auto_student", "Сразу после сдачи — ошибки видит и ученица")], default="manual", max_length=20, verbose_name="Когда ИИ проверяет домашку"),
        ),
    ]
