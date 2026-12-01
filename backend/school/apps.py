from django.apps import AppConfig


class SchoolConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "school"
    verbose_name = "Школа Darul Arqam"

    def ready(self):
        from django.contrib.auth import get_user_model
        from django.db.models.signals import post_save

        from .models import Profile

        def ensure_profile(sender, instance, created, **kwargs):
            if created:
                Profile.objects.get_or_create(
                    user=instance,
                    defaults={"role": Profile.ADMIN if instance.is_superuser else Profile.STUDENT},
                )

        post_save.connect(ensure_profile, sender=get_user_model(), dispatch_uid="school_ensure_profile")
