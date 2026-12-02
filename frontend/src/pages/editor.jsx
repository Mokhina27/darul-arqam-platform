// Общие части форм: подсказки, выбор курса, списки слов с предпросмотром и записью голоса.
import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Hand } from '../ui.jsx';
import { hasArabic, parseLines, speak, toLines } from '../utils.js';

/* ---------- подсказки ---------- */
export function Hint({ title = 'Подсказка', children, open = false }) {
  return (
    <details className="hint" open={open}>
      <summary><span className="hint-i" aria-hidden="true">?</span>{title}</summary>
      <div className="hint-body">{children}</div>
    </details>
  );
}
export const Tip = ({ children }) => <small className="tip">{children}</small>;

/* ---------- выбор курса: из списка или свой вариант ---------- */
export const COURSE_SUGGEST = [
  'Арабский язык: Байна ядайк, часть 1', 'Арабский язык: Байна ядайк, часть 2', 'Арабский язык: Байна ядайк, часть 3',
  'Мединский курс, том 1', 'Мединский курс, том 2', 'Арабский язык с нуля', 'Разговорный арабский', 'Таджвид', 'Курс для преподавателей',
];

export function CoursePicker({ id, defaultValue }) {
  const { courses } = useApp();
  const [val, setVal] = useState(() => defaultValue ?? courses[0]?.id ?? 'new');
  const [title, setTitle] = useState('');
  const sugg = COURSE_SUGGEST.filter((t) => !courses.some((c) => c.title.trim().toLowerCase() === t.toLowerCase()));
  return (
    <div className="cpick">
      <div className="cpick-chips" role="radiogroup" aria-label="Курс">
        {courses.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={val === c.id} className={`cchip ${val === c.id ? 'on' : ''}`} onClick={() => setVal(c.id)}>{c.title}</button>
        ))}
        <button type="button" role="radio" aria-checked={val === 'new'} className={`cchip add ${val === 'new' ? 'on' : ''}`} onClick={() => setVal('new')}>+ свой вариант</button>
      </div>
      {val === 'new' ? (
        <div className="cpick-new">
          <input id={id} name="course_new" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200}
            placeholder="Например: Арабский язык: Байна ядайк, часть 1" />
          {sugg.length > 0 && (
            <div className="cpick-sugg">
              <Hand className="mute">быстрый выбор:</Hand>
              {sugg.map((t) => <button key={t} type="button" className="chip-sm" onClick={() => setTitle(t)}>{t}</button>)}
            </div>
          )}
          <Tip>Курс создастся сам при сохранении. Описание и показ ученицам во вкладке «Курсы школы» — в разделе «Курсы».</Tip>
        </div>
      ) : <input type="hidden" name="course" value={val} />}
    </div>
  );
}

// id выбранного курса; новый курс создаётся перед сохранением формы
export async function resolveCourse(d, courses) {
  const t = (d.course_new || '').trim();
  if (!t) return +d.course;
  const same = courses.find((c) => c.title.trim().toLowerCase() === t.toLowerCase());
  if (same) return same.id;
  const c = await api.saveCourse({ title: t, level: '', description: '', sort: courses.length + 1, show_in_catalog: false });
  return c.id;
}

/* ---------- запись голоса для одного слова ---------- */
const MAX_SECS = 10;
let activeStop = null; // одновременно пишется только одно слово

function WordVoice({ chapterId, ar, own }) {
  const { run, toast } = useApp();
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const stopRef = useRef(null);
  const fileRef = useRef(null);
  useEffect(() => () => stopRef.current?.(true), []);

  const upload = async (file) => { setBusy(true); await run(() => api.uploadWordAudio(chapterId, ar, file), 'Голос сохранён'); setBusy(false); };

  async function start() {
    activeStop?.();
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { toast('Нет доступа к микрофону — разрешите его в браузере или загрузите файл кнопкой ⬆'); return; }
    // AAC в mp4 играет и на iPhone, и на Android; если браузер не умеет — формат по умолчанию
    const prefer = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4'].find((t) => window.MediaRecorder?.isTypeSupported?.(t));
    const mr = prefer ? new MediaRecorder(stream, { mimeType: prefer }) : new MediaRecorder(stream);
    const chunks = [];
    let cancelled = false;
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (cancelled || !chunks.length) return;
      const type = (mr.mimeType || 'audio/webm').split(';')[0];
      const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      upload(new File(chunks, `word.${ext}`, { type }));
    };
    let t = 0;
    const timer = setInterval(() => { t += 1; setSecs(t); if (t >= MAX_SECS) stop(); }, 1000);
    function stop(cancel = false) {
      cancelled = cancel;
      clearInterval(timer);
      if (mr.state !== 'inactive') mr.stop();
      setRec(false); stopRef.current = null; if (activeStop === stop) activeStop = null;
    }
    stopRef.current = stop; activeStop = stop;
    mr.start(); setSecs(0); setRec(true);
  }

  return (
    <span className="wv">
      <button type="button" className="wv-b" title="Послушать" aria-label={`Послушать: ${ar}`} onClick={() => speak(ar)}>▶</button>
      {rec ? (
        <button type="button" className="wv-b rec" onClick={() => stopRef.current?.()} aria-label="Остановить запись"><span className="rec-dot" /> {secs}с · стоп</button>
      ) : (
        <button type="button" className="wv-b" title="Записать свой голос" aria-label={`Записать голос: ${ar}`} onClick={start} disabled={busy}>🎙</button>
      )}
      <button type="button" className="wv-b" title="Загрузить файл mp3/m4a" aria-label={`Загрузить аудио: ${ar}`} onClick={() => fileRef.current?.click()} disabled={busy}>⬆</button>
      <input ref={fileRef} type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) upload(f); }} />
      {own ? (
        <>
          <span className="wv-own" title="Звучит ваша запись">свой голос ✓</span>
          <button type="button" className="wv-b del" title="Удалить запись" aria-label={`Удалить запись: ${ar}`}
            onClick={() => run(() => api.deleteWordAudio(chapterId, ar), 'Запись удалена — снова звучит голос браузера')}>✕</button>
        </>
      ) : <span className="wv-auto" title="Пока звучит синтезированный голос браузера">голос браузера</span>}
      {busy && <Hand className="mute">сохраняю…</Hand>}
    </span>
  );
}

/* ---------- поле «по строке: арабский — перевод» с предпросмотром ---------- */
function problems(item) {
  if (!item.ru) return 'нет перевода — поставьте « — » между арабским и переводом';
  if (!hasArabic(item.ar) && hasArabic(item.ru)) return 'арабское и перевод поменялись местами — арабское пишется первым';
  if (!hasArabic(item.ar)) return 'в начале строки нет арабских букв';
  return '';
}

export function LinesField({ id, name, label, defaultValue, rows = 6, tip, example, chapter, voice = true }) {
  const [text, setText] = useState(() => toLines(defaultValue));
  const items = parseLines(text);
  const bad = items.filter((x) => problems(x)).length;
  return (
    <div className="lines-field">
      <label htmlFor={id}>{label}</label>
      {tip && <Tip>{tip}</Tip>}
      <textarea id={id} name={name} dir="auto" rows={rows} value={text} onChange={(e) => setText(e.target.value)} placeholder={example} />
      {!text && example && <button type="button" className="link small" onClick={() => setText(example)}>вставить пример</button>}
      {items.length > 0 && (
        <details className="preview" open={bad > 0}>
          <summary>
            <Hand>{voice && chapter?.id ? 'предпросмотр и запись голоса' : 'предпросмотр'}: {items.length}</Hand>
            {bad > 0 ? <span className="pv-bad"> · проверьте строк: {bad}</span> : <span className="pv-ok"> · всё верно ✓</span>}
          </summary>
          <ol className="pv-list">
            {items.map((x, i) => {
              const p = problems(x);
              return (
                <li key={`${i}-${x.ar}`} className={p ? 'bad' : ''}>
                  <Ar className="pv-ar">{x.ar}</Ar>
                  <span className="pv-ru">{x.ru || '—'}</span>
                  {p ? <span className="pv-err">{p}</span>
                    : voice && chapter?.id ? <WordVoice chapterId={chapter.id} ar={x.ar} own={!!chapter.word_audio?.[x.ar]} />
                      : voice ? <button type="button" className="wv-b" onClick={() => speak(x.ar)} aria-label={`Послушать: ${x.ar}`}>▶</button> : null}
                </li>
              );
            })}
          </ol>
          {voice && !chapter?.id && <Tip>Сохраните главу — после этого у каждого слова появится кнопка 🎙, чтобы записать свой голос.</Tip>}
        </details>
      )}
    </div>
  );
}

/* ---------- загрузка сразу многих глав из файла .json ---------- */
function toPairs(list) {
  return (Array.isArray(list) ? list : []).map((x) => {
    if (typeof x === 'string') return parseLines(x)[0];
    if (Array.isArray(x)) return { ar: String(x[0] || '').trim(), ru: String(x[1] || '').trim() };
    if (x && typeof x === 'object') return { ar: String(x.ar || '').trim(), ru: String(x.ru || '').trim() };
    return null;
  }).filter((x) => x && x.ar);
}

export function parseChapterFile(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.chapters;
  if (!Array.isArray(list) || !list.length) throw new Error('В файле нет списка глав');
  return list.map((c, i) => {
    const num = parseInt(c.num ?? c.number ?? i + 1, 10);
    const title = String(c.title || '').trim();
    if (!num || !title) throw new Error(`Глава №${i + 1}: нужен номер и название`);
    return {
      course: String(c.course || data.course || '').trim(), num, title,
      words: toPairs(c.words), extra: toPairs(c.extra), phrases: toPairs(c.phrases), dialogue: toPairs(c.dialogue),
      homework: String(c.homework || '').trim(),
    };
  });
}

export function ChapterImport() {
  const { chapters, courses, run, toast } = useApp();
  const [items, setItems] = useState(null);
  const fileRef = useRef(null);

  async function pick(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { setItems(parseChapterFile(await f.text())); } catch (err) { toast(`Не получилось прочитать файл: ${err.message}`); }
  }
  const courseOf = (title) => courses.find((c) => c.title.trim().toLowerCase() === title.toLowerCase());
  const exists = (it) => { const co = courseOf(it.course); return co && chapters.some((c) => c.course === co.id && c.num === it.num); };

  async function upload() {
    const ok = await run(async () => {
      const made = new Map();
      for (const it of items) {
        const key = it.course.toLowerCase();
        if (!made.has(key)) {
          const co = courseOf(it.course) || (it.course ? await api.saveCourse({ title: it.course, level: '', description: '', sort: courses.length + made.size + 1, show_in_catalog: false }) : courses[0]);
          if (!co) throw new Error('Укажите курс в файле');
          made.set(key, co.id);
        }
        const course = made.get(key);
        const old = chapters.find((c) => c.course === course && c.num === it.num);
        const { course: _c, ...rest } = it;
        await api.saveChapter({ ...rest, course, ...(old ? { id: old.id } : {}) });
      }
    }, `Загружено глав: ${items.length}`);
    if (ok) setItems(null);
  }

  return (
    <>
      <button type="button" className="btn ghost mb" onClick={() => fileRef.current?.click()}>⬆ Загрузить главы из файла</button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={pick} />
      {items && (
        <div className="paper pad mb import-panel">
          <h3 className="h3">Проверьте перед загрузкой</h3>
          <ol className="import-list">
            {items.map((it) => (
              <li key={`${it.course}-${it.num}`}>
                <b>{it.course || 'курс по умолчанию'}</b> · глава {it.num}. {it.title} — слов: {it.words.length}, доп.: {it.extra.length}, фраз: {it.phrases.length}, диалог: {it.dialogue.length}
                {exists(it) ? <span className="pv-bad"> · заменит существующую</span> : <span className="pv-ok"> · новая</span>}
              </li>
            ))}
          </ol>
          <div className="row">
            <button type="button" className="btn" onClick={upload}>Загрузить {items.length} глав</button>
            <button type="button" className="btn ghost" onClick={() => setItems(null)}>Отмена</button>
          </div>
        </div>
      )}
    </>
  );
}
