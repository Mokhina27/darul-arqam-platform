from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views, views_extra as vx

router = DefaultRouter()
router.register("courses", views.CourseViewSet, basename="course")
router.register("groups", views.GroupViewSet, basename="group")
router.register("lessons", views.LessonViewSet, basename="lesson")
router.register("chapters", views.ChapterViewSet, basename="chapter")
router.register("students", views.StudentViewSet, basename="student")
router.register("staff", views.StaffViewSet, basename="staff")
router.register("recordings", views.RecordingViewSet, basename="recording")
router.register("tasks", views.GroupTaskViewSet, basename="tasks")
router.register("homework", views.HomeworkViewSet, basename="homework")
router.register("library/sections", views.LibrarySectionViewSet, basename="library-section")
router.register("library/books", views.BookViewSet, basename="book")
router.register("applications", vx.ApplicationViewSet, basename="application")
router.register("stories", vx.StoryViewSet, basename="story")

urlpatterns = [
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/logout/", views.logout),
    path("me/", views.me),
    path("config/", views.config),
    path("health/", views.health),
    path("invite/<str:code>/", views.invite_info),
    path("join/", views.join_group),
    path("finance/students/", views.finance_students),
    path("finance/pay/", views.finance_pay),
    path("finance/payments/<int:pk>/", views.finance_payment_delete),
    path("finance/charges/<int:pk>/", views.finance_charge),
    path("salary/", views.salary_list),
    path("salary/me/", views.salary_detail),
    path("salary/<int:pk>/", views.salary_detail),
    path("salary/payout/", views.salary_payout),
    path("salary/payouts/<int:pk>/", views.salary_payout_delete),
    path("files/<int:pk>/", views.homework_file),
    path("me/telegram/", vx.telegram_link),
    path("telegram/webhook/<str:secret>/", vx.telegram_webhook),
    path("auth/reset/", vx.reset_request),
    path("auth/reset/confirm/", vx.reset_confirm),
    path("auth/password/", vx.change_password),
    path("users/<int:user_id>/reset_password/", vx.admin_reset_password),
    path("progress/", vx.my_progress),
    path("progress/game/", vx.game_result),
    path("reports/", vx.reports),
    path("reports/csv/", vx.reports_csv),
    path("stories/audio/<int:pk>/", vx.story_audio),
    path("chapters/audio/<int:pk>/", vx.chapter_audio),
    path("chapters/<int:pk>/audio/", vx.chapter_audio_upload),
    path("chapters/<int:pk>/word_audio/", vx.word_audio_upload),
    path("words/audio/<int:pk>/", vx.word_audio),
    path("ai/test/", vx.ai_test),
    path("ai/glossary/", vx.ai_glossary),
    path("settings/", vx.site_settings),
    path("library/files/<int:pk>/", views.book_file),
    path("", include(router.urls)),
]
