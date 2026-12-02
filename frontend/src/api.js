import { createDemoApi } from './demoApi.js';

const TOKEN_KEY = 'darul_arqam_token';
const store = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (v) => { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

function errorText(data, status) {
  if (!data) return `Ошибка ${status}`;
  if (typeof data === 'string') return data;
  if (data.detail) return String(data.detail);
  const first = Object.values(data)[0];
  return Array.isArray(first) ? String(first[0]) : String(first ?? `Ошибка ${status}`);
}

function createRealApi() {
  let token = store.get();
  async function req(method, path, body) {
    const headers = {};
    if (token) headers.Authorization = `Token ${token}`;
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    const res = await fetch(`/api/${path}`, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
    if (res.status === 401) { token = null; store.set(null); }
    if (res.status === 204) return null;
    let data = null;
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) { const e = new Error(errorText(data, res.status)); e.status = res.status; throw e; }
    return data;
  }
  const crud = (name, key = 'id') => ({
    list: () => req('GET', `${name}/`),
    save: (obj) => (obj[key] ? req('PATCH', `${name}/${obj[key]}/`, obj) : req('POST', `${name}/`, obj)),
    remove: (id) => req('DELETE', `${name}/${id}/`),
  });
  const chapters = crud('chapters'), groups = crud('groups'), recordings = crud('recordings'), courses = crud('courses'), tasks = crud('tasks');
  const sections = crud('library/sections');
  const g = (id, act, body) => req('POST', `groups/${id}/${act}/`, body || {});
  return {
    demo: false,
    async me() { if (!token) return null; try { return await req('GET', 'me/'); } catch (e) { if (e.status === 401) return null; throw e; } },
    async login(login, password) { const r = await req('POST', 'auth/login/', { login, password }); token = r.token; store.set(token); return r.me; },
    async register(d) { const r = await req('POST', 'auth/register/', d); token = r.token; store.set(token); return r.me; },
    async logout() { try { await req('POST', 'auth/logout/'); } finally { token = null; store.set(null); } },
    config: () => req('GET', 'config/'),
    inviteInfo: (code) => req('GET', `invite/${encodeURIComponent(code)}/`),
    join: (code) => req('POST', 'join/', { code }),
    chapters: chapters.list, saveChapter: chapters.save, deleteChapter: chapters.remove,
    groups: groups.list, saveGroup: groups.save, deleteGroup: groups.remove,
    openNext: (id) => g(id, 'open_next'), closeLast: (id) => g(id, 'close_last'), newInvite: (id) => g(id, 'new_invite'),
    markLesson: (id, d) => g(id, 'mark_lesson', d),
    removeMember: (id, student) => g(id, 'remove_member', { student }),
    lessons: () => req('GET', 'lessons/'), deleteLesson: (id) => req('DELETE', `lessons/${id}/`),
    students: () => req('GET', 'students/'),
    addStudent: (d) => req('POST', 'students/', d),
    updateStudent: (id, patch) => req('PATCH', `students/${id}/`, patch),
    deleteStudent: (id) => req('DELETE', `students/${id}/`),
    staff: () => req('GET', 'staff/'), addStaff: (d) => req('POST', 'staff/', d),
    updateStaff: (id, patch) => req('PATCH', `staff/${id}/`, patch), deleteStaff: (id) => req('DELETE', `staff/${id}/`),
    recordings: recordings.list, addRecording: recordings.save, deleteRecording: recordings.remove,
    tasks: tasks.list, saveTask: tasks.save, deleteTask: tasks.remove,
    homework: () => req('GET', 'homework/'),
    submitHomework(chapter, text, files) {
      const fd = new FormData();
      fd.append('chapter', chapter); fd.append('text', text);
      [...files].forEach((f) => fd.append('files', f));
      return req('POST', 'homework/', fd);
    },
    review: (id, status, comment) => req('POST', `homework/${id}/review/`, { status, comment }),
    aiCheck: (id, approve) => req('POST', `homework/${id}/ai_check/`, { approve }),
    courses: courses.list, saveCourse: courses.save, deleteCourse: courses.remove,
    sections: sections.list, saveSection: sections.save, deleteSection: sections.remove,
    books: () => req('GET', 'library/books/'),
    saveBook(b, onProgress) {
      const fd = new FormData();
      Object.entries(b).forEach(([k, v]) => { if (v !== undefined && v !== null && k !== 'id') fd.append(k, v); });
      const method = b.id ? 'PATCH' : 'POST';
      const path = b.id ? `library/books/${b.id}/` : 'library/books/';
      if (!onProgress) return req(method, path, fd);
      // большие книги — с полосой загрузки
      return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open(method, `/api/${path}`);
        if (token) x.setRequestHeader('Authorization', `Token ${token}`);
        x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
        x.onload = () => {
          let data = null;
          try { data = JSON.parse(x.responseText); } catch { /* empty */ }
          if (x.status >= 200 && x.status < 300) resolve(data);
          else reject(new Error(x.status === 413 ? 'Файл слишком большой для сервера' : errorText(data, x.status)));
        };
        x.onerror = () => reject(new Error('Связь прервалась — проверьте интернет и попробуйте ещё раз'));
        x.send(fd);
      });
    },
    deleteBook: (id) => req('DELETE', `library/books/${id}/`),
    financeStudents: (period) => req('GET', `finance/students/?period=${period || ''}`),
    pay: (d) => req('POST', 'finance/pay/', d),
    deletePayment: (id) => req('DELETE', `finance/payments/${id}/`),
    setChargeAmount: (id, amount) => req('PATCH', `finance/charges/${id}/`, { amount }),
    deleteCharge: (id) => req('DELETE', `finance/charges/${id}/`),
    salaryList: (period) => req('GET', `salary/?period=${period || ''}`),
    salary: (teacher, period) => req('GET', `salary/${teacher}/?period=${period || ''}`),
    payout: (d) => req('POST', 'salary/payout/', d),
    deletePayout: (id) => req('DELETE', `salary/payouts/${id}/`),
    // профиль, пароли, Telegram
    updateMe: (d) => req('PATCH', 'me/', d),
    changePassword: (old, nw) => req('POST', 'auth/password/', { old, new: nw }),
    resetRequest: (login) => req('POST', 'auth/reset/', { login }),
    resetConfirm: (d) => req('POST', 'auth/reset/confirm/', d),
    adminResetPassword: (userId) => req('POST', `users/${userId}/reset_password/`),
    telegramLink: () => req('GET', 'me/telegram/'),
    telegramUnlink: () => req('DELETE', 'me/telegram/'),
    // прогресс и повторение
    progress: () => req('GET', 'progress/'),
    gameResult: (d) => req('POST', 'progress/game/', d),
    // отчёты, заявки, настройки
    reports: (year) => req('GET', `reports/?year=${year}`),
    async reportsCsv(year) {
      const res = await fetch(`/api/reports/csv/?year=${year}`, { headers: { Authorization: `Token ${token}` } });
      if (!res.ok) throw new Error('Не удалось скачать отчёт');
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `darul-arqam-${year}.csv` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    applications: () => req('GET', 'applications/'),
    applyCourse: (d) => req('POST', 'applications/', d),
    setApplication: (id, status) => req('PATCH', `applications/${id}/`, { status }),
    deleteApplication: (id) => req('DELETE', `applications/${id}/`),
    settings: () => req('GET', 'settings/'),
    saveSettings: (d) => req('PATCH', 'settings/', d),
    aiTest: () => req('POST', 'ai/test/', {}),
    aiGlossary: (text, translation) => req('POST', 'ai/glossary/', { text, translation }),
    // рассказы и озвучка
    stories: () => req('GET', 'stories/'),
    saveStory(st) {
      const fd = new FormData();
      Object.entries(st).forEach(([k, v]) => { if (v === undefined || v === null || k === 'id') return; fd.append(k, k === 'glossary' ? JSON.stringify(v) : v); });
      return st.id ? req('PATCH', `stories/${st.id}/`, fd) : req('POST', 'stories/', fd);
    },
    deleteStory: (id) => req('DELETE', `stories/${id}/`),
    uploadChapterAudio(id, file) { const fd = new FormData(); fd.append('file', file); return req('POST', `chapters/${id}/audio/`, fd); },
    deleteChapterAudio: (id) => req('DELETE', `chapters/${id}/audio/`),
    uploadWordAudio(id, ar, file) { const fd = new FormData(); fd.append('ar', ar); fd.append('file', file); return req('POST', `chapters/${id}/word_audio/`, fd); },
    deleteWordAudio: (id, ar) => req('DELETE', `chapters/${id}/word_audio/?ar=${encodeURIComponent(ar)}`),
  };
}

const DEMO = import.meta.env?.VITE_DEMO === '1';
export const api = DEMO ? createDemoApi() : createRealApi();

// приглашение по ссылке #join-КОД переживает вход и регистрацию
const INVITE_KEY = 'darul_arqam_invite';
export const pendingInvite = {
  get: () => { try { return sessionStorage.getItem(INVITE_KEY); } catch { return null; } },
  set: (v) => { try { v ? sessionStorage.setItem(INVITE_KEY, v) : sessionStorage.removeItem(INVITE_KEY); } catch { /* ignore */ } },
};
