from rest_framework.permissions import SAFE_METHODS, BasePermission


def role_of(user):
    """student | teacher | admin (руководитель)."""
    if not user or not user.is_authenticated:
        return None
    if user.is_superuser:
        return "admin"
    profile = getattr(user, "profile", None)
    role = profile.role if profile else "student"
    if user.is_staff and role == "student":
        return "teacher"
    return role


def is_admin(user):
    return role_of(user) == "admin"


def is_teacher(user):
    """Преподаватель или руководитель."""
    return role_of(user) in ("teacher", "admin")


def student_group(user):
    profile = getattr(user, "profile", None)
    return profile.group if profile else None


def teacher_groups(user):
    from .models import Group
    qs = Group.objects.select_related("course", "teacher__profile")
    return qs if is_admin(user) else qs.filter(teacher=user)


def can_open_chapter(user, chapter):
    if is_teacher(user):
        return True
    group = student_group(user)
    return bool(group and chapter.course_id == group.course_id and chapter.num <= group.unlocked)


class IsTeacher(BasePermission):
    def has_permission(self, request, view):
        return is_teacher(request.user)


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return is_admin(request.user)


class ReadOrTeacher(BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        return request.method in SAFE_METHODS or is_teacher(request.user)
