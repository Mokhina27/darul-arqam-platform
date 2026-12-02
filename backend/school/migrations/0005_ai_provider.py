from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("school", "0004_ai_settings"),
    ]

    operations = [
        migrations.AddField(
            model_name="sitesettings",
            name="ai_provider",
            field=models.CharField(choices=[("gemini", "Gemini (Google) — бесплатный лимит"), ("claude", "Claude (Anthropic) — оплата по факту")], default="gemini", max_length=20, verbose_name="Какой ИИ проверяет"),
        ),
        migrations.AddField(
            model_name="sitesettings",
            name="gemini_key",
            field=models.CharField(blank=True, max_length=300, verbose_name="Ключ Gemini API (Google)"),
        ),
    ]
