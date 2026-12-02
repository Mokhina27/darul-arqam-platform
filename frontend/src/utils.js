export const parseLines = (t) =>
  String(t || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/\s+[—–-]\s+|\s*[—–|\t]\s*/);
    return { ar: (p[0] || '').trim(), ru: p.slice(1).join(' — ').trim() };
  });

export const toLines = (a) => (a || []).map((x) => `${x.ar} — ${x.ru}`).join('\n');

export const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const fmt = (d) => (d ? new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export const hasArabic = (s) => /[؀-ۿ]/.test(s || '');

// буква + её огласовки
export const splitLetters = (w) => w.match(/[^\sً-ٰٟـ][ً-ٰٟ]*/g) || [];

export const STATUS = {
  pending: { cls: 'wait', label: 'на проверке' },
  approved: { cls: 'ok', label: 'принято' },
  revise: { cls: 'warn', label: 'исправить' },
};

// цвета стикеров по кругу
export const NOTE_COLORS = ['butter', 'rose', 'sage', 'sky', 'lilac', 'peach'];
export const tilt = (i) => [-1.6, 1.1, -0.6, 1.8, -1.2, 0.7][i % 6];
export const firstName = (n) => (n || '').trim().split(/\s+/)[0] || '';

// ---------- арабский: озвучка и поиск слова в словарике ----------
const HARAKAT = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export const normAr = (s) => String(s || '')
  .replace(HARAKAT, '')
  .replace(/[.,،؛;:!?؟«»"'()\[\]\-–—…]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .trim();

export function lookup(word, glossary) {
  const map = new Map();
  (glossary || []).forEach((g) => map.set(normAr(g.ar), g));
  const w = normAr(word);
  const tries = [w, w.replace(/^و/, ''), w.replace(/^(ال|وال|بال|فال|كال|لل)/, ''), w.replace(/^و?ال/, ''), w.replace(/^[وفبلك]/, '')];
  for (const t of tries) {
    if (map.has(t)) return map.get(t);
    for (const [k, v] of map) if (normAr(k).replace(/^ال/, '') === t.replace(/^ال/, '')) return v;
  }
  return null;
}

// своя озвучка слов (записана преподавателем): точное совпадение, затем без огласовок
const recorded = new Map();
const recordedLoose = new Map();
export function setRecordedAudio(chapters) {
  recorded.clear(); recordedLoose.clear();
  (chapters || []).forEach((c) => Object.entries(c.word_audio || {}).forEach(([ar, url]) => {
    recorded.set(ar.trim(), url);
    if (!recordedLoose.has(normAr(ar))) recordedLoose.set(normAr(ar), url);
  }));
}
export const recordedUrl = (text) => recorded.get(String(text || '').trim()) || recordedLoose.get(normAr(text)) || '';

let player;
export function speak(text, rate = 0.8) {
  const url = recordedUrl(text);
  if (url) {
    try {
      window.speechSynthesis?.cancel();
      if (!player) player = new Audio();
      player.pause();
      player.src = url;
      const p = player.play();
      if (p?.catch) p.catch(() => browserVoice(text, rate));
      return true;
    } catch { /* голос браузера ниже */ }
  }
  return browserVoice(text, rate);
}

let arVoice;
export const hasArabicVoice = () => {
  try { return !!window.speechSynthesis?.getVoices().some((v) => v.lang?.toLowerCase().startsWith('ar')); } catch { return false; }
};
function browserVoice(text, rate) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    if (!arVoice) arVoice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('ar'));
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = arVoice?.lang || 'ar-SA';
    if (arVoice) u.voice = arVoice;
    u.rate = rate;
    synth.speak(u);
    return true;
  } catch { return false; }
}

export const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
// ближайший урок по дням недели (0 = пн) и времени 'HH:MM'
export function nextLesson(days, time) {
  if (!days?.length || !time) return null;
  const [h, m] = time.split(':').map(Number);
  const now = new Date();
  for (let k = 0; k < 8; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, h, m);
    const wd = (d.getDay() + 6) % 7;
    if (days.includes(wd) && d > new Date(now.getTime() - 60 * 60 * 1000)) return d;
  }
  return null;
}

export const fmtDay = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : '');

// задание к главе: задание из учебника + задания преподавателя группе (дополнительные или «вместо»)
export function chapterTasks(ch, tasks) {
  const mine = (tasks || []).filter((t) => t.chapter_num === ch?.num);
  const replace = mine.filter((t) => t.replace);
  const main = replace.length ? null : (ch?.homework || '');
  const list = [...replace, ...mine.filter((t) => !t.replace)];
  return { main, list, any: !!(main || list.length) };
}
