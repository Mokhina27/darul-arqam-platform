from django.contrib import admin

from .models import GroupTask, WordAudio, Application, SiteSettings, Story, Book, Chapter, Course, Group, Homework, HomeworkFile, Lesson, Charge, LibrarySection, Payment, Profile, TeacherPayout, Recording


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ["title", "level", "sort", "show_in_catalog"]
    list_editable = ["sort", "show_in_catalog"]


@admin.register(Group)
class GroupAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "schedule", "teacher", "price", "teacher_rate", "teacher_rate_type"]
    list_filter = ["kind", "course", "teacher"]
    search_fields = ["name"]


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["full_name", "user", "phone", "role", "group"]
    list_filter = ["role", "group"]
    list_editable = ["role", "group"]
    search_fields = ["full_name", "user__username", "user__email", "phone"]


@admin.register(Chapter)
class ChapterAdmin(admin.ModelAdmin):
    list_display = ["num", "title", "course"]
    list_filter = ["course"]


@admin.register(Recording)
class RecordingAdmin(admin.ModelAdmin):
    list_display = ["title", "group", "chapter_num", "created_at"]
    list_filter = ["group"]


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ["group", "package_no", "date", "chapter_num", "note", "marked_by"]
    list_filter = ["group"]


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0


@admin.register(Charge)
class ChargeAdmin(admin.ModelAdmin):
    list_display = ["student", "group", "period", "amount"]
    list_filter = ["group", "period"]
    inlines = [PaymentInline]


@admin.register(TeacherPayout)
class TeacherPayoutAdmin(admin.ModelAdmin):
    list_display = ["teacher", "period", "amount", "paid_at", "note"]
    list_filter = ["teacher", "period"]


class HomeworkFileInline(admin.TabularInline):
    model = HomeworkFile
    extra = 0


@admin.register(Homework)
class HomeworkAdmin(admin.ModelAdmin):
    list_display = ["student", "chapter", "status", "created_at", "reviewed_at"]
    list_filter = ["status", "chapter__course"]
    inlines = [HomeworkFileInline]


@admin.register(LibrarySection)
class LibrarySectionAdmin(admin.ModelAdmin):
    list_display = ["title", "sort"]
    list_editable = ["sort"]


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ["title", "author", "section", "level"]
    list_filter = ["section"]
    search_fields = ["title", "author"]


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = ["school_name", "contact_url", "currency", "week_words_count", "week_words_days"]


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ["full_name", "phone", "course", "status", "created_at"]
    list_filter = ["status", "course"]


@admin.register(Story)
class StoryAdmin(admin.ModelAdmin):
    list_display = ["title", "level", "sort"]


@admin.register(WordAudio)
class WordAudioAdmin(admin.ModelAdmin):
    list_display = ["ar", "chapter", "created_at"]
    list_filter = ["chapter__course"]


@admin.register(GroupTask)
class GroupTaskAdmin(admin.ModelAdmin):
    list_display = ["group", "chapter_num", "replace", "due", "author"]
    list_filter = ["group"]
