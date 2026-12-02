"""Автотесты основных сценариев. Запуск: python manage.py test school"""
from io import StringIO

from django.core.files.uploadedfile import SimpleUploadedFile

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .models import Profile

User = get_user_model()


def client_for(user):
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION=f"Token {Token.objects.get_or_create(user=user)[0].key}")
    return c


class PlatformFlowTest(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("director@school.uz", "director@school.uz", "admin12345")
        self.a = client_for(self.admin)
        r = self.a.post("/api/staff/", {"full_name": "Устаза Фатима", "login": "fatima@school.uz",
                                        "password": "teach12345", "role": "teacher"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.teacher = User.objects.get(username="fatima@school.uz")
        self.t = client_for(self.teacher)
        self.course = self.a.post("/api/courses/", {"title": "Арабский с нуля", "sort": 1}, format="json").json()["id"]

    def _student(self, email="maryam@mail.ru"):
        r = APIClient().post("/api/auth/register/", {"email": email, "password": "stud12345",
                                                     "full_name": "Марьям", "phone": "+998"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f"Token {r.json()['token']}")
        return c, User.objects.get(username=email)

    def _group(self):
        r = self.t.post("/api/groups/", {"name": "Нур", "kind": "group", "course": self.course,
                                         "current": 1, "unlocked": 1, "package_size": 12, "remind_after": 8}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        return r.json()

    def _chapters(self):
        for num in (1, 2):
            r = self.t.post("/api/chapters/", {"course": self.course, "num": num, "title": f"Глава {num}",
                                               "words": [{"ar": "كِتَابٌ", "ru": "книга"}, {"ar": "قَلَمٌ", "ru": "ручка"},
                                                         {"ar": "بَابٌ", "ru": "дверь"}],
                                               "dialogue": [{"ar": "مَا هٰذَا؟", "ru": "Что это?"}], "homework": "ДЗ"}, format="json")
            self.assertEqual(r.status_code, 201, r.content)

    def test_health_config_and_migrations(self):
        self.assertEqual(APIClient().get("/api/health/").status_code, 200)
        self.assertIn("currency", APIClient().get("/api/config/").json())
        out = StringIO()
        call_command("makemigrations", "school", "--check", "--dry-run", stdout=out)

    def test_login_and_roles(self):
        r = APIClient().post("/api/auth/login/", {"login": "Fatima@School.uz", "password": "teach12345"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["me"]["role"], "teacher")
        self.assertEqual(self.a.get("/api/me/").json()["role"], "admin")
        self.assertEqual(self.t.get("/api/finance/students/").status_code, 403)  # оплату учениц преподаватель не видит
        self.assertEqual(self.t.get("/api/salary/me/").status_code, 200)

    def test_student_full_flow(self):
        self._chapters()
        g = self._group()
        s, su = self._student()
        self.assertIsNone(s.get("/api/me/").json()["group"])
        self.assertEqual(s.post("/api/homework/", {"chapter": 1, "text": "x"}).status_code, 403)  # без группы нельзя

        # вступление по ссылке
        self.assertEqual(APIClient().get(f"/api/invite/{g['invite_code']}/").status_code, 200)
        me = s.post("/api/join/", {"code": g["invite_code"]}, format="json").json()
        self.assertEqual(me["group"]["id"], g["id"])

        # главы: вторая закрыта
        chs = s.get("/api/chapters/").json()
        self.assertTrue(chs[0]["open"])
        self.assertFalse(chs[1]["open"])
        self.assertNotIn("words", chs[1])
        self.assertEqual(len(me["week_words"]["words"]), 3)

        # домашка → проверка
        ch1 = chs[0]["id"]
        hw = s.post("/api/homework/", {"chapter": ch1, "text": "هٰذَا كِتَابٌ"})
        self.assertEqual(hw.status_code, 201, hw.content)
        self.assertEqual(len(self.t.get("/api/homework/").json()), 1)
        r = self.t.post(f"/api/homework/{hw.json()['id']}/review/", {"status": "approved", "comment": "Молодец"}, format="json")
        self.assertEqual(r.json()["status"], "approved")

        # урок с пропуском, открытие главы
        r = self.t.post(f"/api/groups/{g['id']}/mark_lesson/", {"date": "2026-11-20", "absent": [su.id]}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        sub = s.get("/api/me/").json()["subscription"]
        self.assertEqual(sub["done"], 1)
        self.assertTrue(sub["lessons"][0]["absent"])
        self.t.post(f"/api/groups/{g['id']}/open_next/")
        self.assertTrue(s.get("/api/chapters/").json()[1]["open"])

        # удаление из группы закрывает доступ
        self.t.post(f"/api/groups/{g['id']}/remove_member/", {"student": su.id}, format="json")
        self.assertEqual(s.get("/api/chapters/").json(), [])

    def test_money(self):
        g = self._group()
        s, su = self._student()
        s.post("/api/join/", {"code": g["invite_code"]}, format="json")
        # цену меняет только руководитель
        self.t.patch(f"/api/groups/{g['id']}/", {"price": 1}, format="json")
        self.assertEqual(self.a.get(f"/api/groups/{g['id']}/").json()["price"], 0)
        r = self.a.patch(f"/api/groups/{g['id']}/", {"price": 3000, "teacher_rate": 500, "teacher_rate_type": "lesson"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(self.a.get("/api/finance/students/").status_code, 200)
        charge = s.get("/api/me/").json()["billing"]["charges"][0]
        self.assertEqual(charge["amount"], 3000)
        self.a.post("/api/finance/pay/", {"charge": charge["id"], "amount": 1000}, format="json")
        self.assertEqual(s.get("/api/me/").json()["billing"]["left"], 2000)
        self.assertNotIn("price", self.t.get(f"/api/groups/{g['id']}/").json())

        # оплата преподавателю
        from django.utils import timezone
        self.t.post(f"/api/groups/{g['id']}/mark_lesson/", {"date": str(timezone.localdate())}, format="json")
        sal = self.t.get("/api/salary/me/").json()
        self.assertEqual(sal["earned"], 500)
        self.a.post("/api/salary/payout/", {"teacher": self.teacher.id, "period": sal["period"], "amount": 200}, format="json")
        self.assertEqual(self.a.get(f"/api/salary/{self.teacher.id}/?period={sal['period']}").json()["left"], 300)
        self.assertEqual(self.a.get("/api/reports/?year=2026").status_code, 200)

    def test_individual_student_and_passwords(self):
        r = self.t.post("/api/students/", {"full_name": "Аиша", "login": "+998901112233", "password": "aisha12345",
                                           "new_individual": True, "course": self.course}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        aisha = User.objects.get(username="+998901112233")
        self.assertEqual(aisha.profile.group.kind, "individual")
        r = self.t.post(f"/api/users/{aisha.id}/reset_password/")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(aisha.__class__.objects.get(pk=aisha.pk).check_password(r.json()["password"]))
        self.assertEqual(self.t.delete(f"/api/students/{aisha.id}/").status_code, 403)  # удаляет только руководитель
        self.assertEqual(self.a.delete(f"/api/students/{aisha.id}/").status_code, 204)

    def test_content_progress_library(self):
        self._chapters()
        g = self._group()
        s, _ = self._student()
        s.post("/api/join/", {"code": g["invite_code"]}, format="json")
        r = s.post("/api/progress/game/", {"game": "quiz", "score": 2, "total": 2,
                                           "words": [{"ar": "كِتَابٌ", "ru": "книга", "ok": True}]}, format="json")
        self.assertEqual(r.status_code, 200)
        p = s.get("/api/progress/").json()
        self.assertGreaterEqual(p["streak"], 1)
        self.assertEqual(p["games"], 1)

        r = self.a.post("/api/stories/", {"title": "Рассказ", "text": "هٰذَا كِتَابٌ", "glossary": [{"ar": "كِتَابٌ", "ru": "книга"}]}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(len(s.get("/api/stories/").json()), 1)
        sec = self.a.post("/api/library/sections/", {"title": "Грамматика"}, format="json").json()
        r = self.a.post("/api/library/books/", {"section": sec["id"], "title": "Книга", "url": "https://example.com/b"})
        self.assertEqual(r.status_code, 201, r.content)

        self.assertEqual(self.a.patch("/api/settings/", {"week_words_count": 5, "arabic_font": "amiri"}, format="json").status_code, 200)
        self.assertEqual(APIClient().get("/api/config/").json()["arabic_font"], "amiri")
        r = APIClient().post("/api/applications/", {"full_name": "Сафия", "phone": "+998", "course": self.course}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(len(self.a.get("/api/applications/").json()), 1)
        self.assertEqual(s.get("/api/applications/").status_code, 403)

    def test_profile_role_guard(self):
        s, su = self._student()
        s.patch("/api/me/", {"full_name": "Новое имя"}, format="json")
        su.refresh_from_db()
        self.assertEqual(su.profile.full_name, "Новое имя")
        self.assertEqual(su.profile.role, Profile.STUDENT)
        self.assertEqual(s.get("/api/staff/").status_code, 403)

    def test_word_audio_and_range(self):
        self._chapters()
        g = self._group()
        s, _ = self._student()
        s.post("/api/join/", {"code": g["invite_code"]}, format="json")
        ch = self.t.get("/api/chapters/").json()[0]["id"]
        snd = SimpleUploadedFile("word.m4a", b"0123456789" * 20, content_type="audio/mp4")
        r = self.t.post(f"/api/chapters/{ch}/word_audio/", {"ar": "كِتَابٌ", "file": snd})
        self.assertEqual(r.status_code, 201, r.content)
        url = s.get("/api/chapters/").json()[0]["word_audio"]["كِتَابٌ"]
        full = APIClient().get(url)
        self.assertEqual(full.status_code, 200)
        part = APIClient().get(url, HTTP_RANGE="bytes=0-9")
        self.assertEqual(part.status_code, 206)
        self.assertEqual(part["Content-Range"], "bytes 0-9/200")
        self.assertEqual(part.content, b"0123456789")
        self.assertEqual(s.post(f"/api/chapters/{ch}/word_audio/", {"ar": "x"}).status_code, 403)
        from urllib.parse import quote
        self.assertEqual(self.t.delete(f"/api/chapters/{ch}/word_audio/?ar={quote('كِتَابٌ')}").status_code, 204)
        self.assertEqual(s.get("/api/chapters/").json()[0]["word_audio"], {})

    @override_settings(ANTHROPIC_API_KEY="", GEMINI_API_KEY="")
    def test_ai_settings(self):
        self.assertFalse(APIClient().get("/api/config/").json()["ai_enabled"])
        r = self.a.patch("/api/settings/", {"ai_provider": "gemini", "gemini_key": "AIza-test-5678"}, format="json")
        self.assertTrue(r.json()["gemini_key_set"])
        self.assertEqual(r.json()["gemini_key_tail"], "5678")
        self.assertTrue(APIClient().get("/api/config/").json()["ai_enabled"])
        self.a.patch("/api/settings/", {"gemini_key": ""}, format="json")
        r = self.a.patch("/api/settings/", {"ai_provider": "claude", "ai_key": "sk-ant-test-1234", "ai_mode": "auto_student"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertTrue(body["ai_key_set"])
        self.assertEqual(body["ai_key_tail"], "1234")
        self.assertNotIn("ai_key", body)  # сам ключ наружу не отдаём
        cfg = APIClient().get("/api/config/").json()
        self.assertTrue(cfg["ai_enabled"])
        self.assertEqual(cfg["ai_mode"], "auto_student")
        self.assertEqual(self.a.patch("/api/settings/", {"ai_mode": "bad"}, format="json").json()["ai_mode"], "auto_student")
        self.assertEqual(self.t.patch("/api/settings/", {"ai_key": "x"}, format="json").status_code, 403)
        self.a.patch("/api/settings/", {"ai_key": ""}, format="json")
        self.assertFalse(APIClient().get("/api/config/").json()["ai_enabled"])
        self.assertEqual(self.t.post("/api/ai/glossary/", {"text": "كتاب"}, format="json").status_code, 400)

    def test_library_closed_without_group(self):
        self.a.post("/api/stories/", {"title": "Рассказ", "text": "كتاب", "glossary": []}, format="json")
        s, _ = self._student("newbie@mail.ru")
        self.assertEqual(s.get("/api/stories/").json(), [])
        self.assertEqual(s.get("/api/library/books/").json(), [])
        g = self._group()
        s.post("/api/join/", {"code": g["invite_code"]}, format="json")
        self.assertEqual(len(s.get("/api/stories/").json()), 1)

    def test_group_tasks(self):
        self._chapters()
        g = self._group()
        s, _ = self._student()
        s.post("/api/join/", {"code": g["invite_code"]}, format="json")
        # чужой преподаватель не может дать задание группе
        r = self.a.post("/api/staff/", {"full_name": "Другая", "login": "other@school.uz", "password": "teach12345", "role": "teacher"}, format="json")
        other = client_for(User.objects.get(username="other@school.uz"))
        self.assertEqual(other.post("/api/tasks/", {"group": g["id"], "chapter_num": 1, "text": "x"}, format="json").status_code, 403)
        r = self.t.post("/api/tasks/", {"group": g["id"], "chapter_num": 1, "text": "Выучить диалог наизусть", "replace": True}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        tid = r.json()["id"]
        self.t.post("/api/tasks/", {"group": g["id"], "chapter_num": 2, "text": "Задание ко 2 главе"}, format="json")
        tasks = s.get("/api/tasks/").json()  # вторая глава ещё закрыта
        self.assertEqual([t["chapter_num"] for t in tasks], [1])
        self.assertTrue(tasks[0]["replace"])
        self.assertEqual(self.t.patch(f"/api/tasks/{tid}/", {"text": "Новый текст"}, format="json").json()["text"], "Новый текст")
        self.assertEqual(s.post("/api/tasks/", {"group": g["id"], "chapter_num": 1, "text": "x"}, format="json").status_code, 403)
        self.assertEqual(self.t.post("/api/tasks/", {"group": g["id"], "chapter_num": 1, "text": "  "}, format="json").status_code, 400)
        self.assertEqual(self.a.delete(f"/api/tasks/{tid}/").status_code, 204)
