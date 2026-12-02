import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Arrow, Clip, Empty, Feedback, Flower, Hand, Lock, Mark, Pin, Play, Section, SpeakBtn, Sparkle, Stamp, Sticker, Tape } from '../ui.jsx';
import { NOTE_COLORS, WEEKDAYS, chapterTasks, firstName, fmt, fmtDay, hasArabic, nextLesson, tilt } from '../utils.js';

export const nav = { hwChapter: null, review: false };
const goHw = (id) => { nav.hwChapter = id; location.hash = 'hw'; };

/* ---------- блоки главы ---------- */
export function WordBoard({ words }) {
  if (!words?.length) return <Empty>слова появятся совсем скоро</Empty>;
  return (
    <div className="board">
      {words.map((w, i) => (
        <div key={i} className={`note note-${NOTE_COLORS[i % NOTE_COLORS.length]}`} style={{ '--t': `${tilt(i)}deg` }}>
          {i % 3 === 0 ? <Tape c={NOTE_COLORS[(i + 2) % 6]} r={tilt(i + 1) * 2} /> : i % 3 === 1 ? <Pin c={i % 2 ? 'terra' : 'olive'} /> : null}
          <span className="note-n">{String(i + 1).padStart(2, '0')}</span>
          <Ar className="note-ar">{w.ar}</Ar>
          <div className="note-foot"><SpeakBtn text={w.ar} className="note-speak" /><Hand className="note-ru">{w.ru}</Hand></div>
        </div>
      ))}
    </div>
  );
}

function Scraps({ words }) {
  return (
    <div className="scraps">
      {words.map((w, i) => (
        <div key={i} className="scrap" style={{ '--t': `${tilt(i + 3) * 0.8}deg` }}>
          <Ar className="scrap-ar">{w.ar}</Ar><Hand>{w.ru}</Hand>
        </div>
      ))}
    </div>
  );
}

function Strips({ phrases }) {
  return (
    <div className="strips">
      {phrases.map((p, i) => (
        <div key={i} className={`strip s-${NOTE_COLORS[(i + 1) % 6]}`}>
          <Ar className="strip-ar">{p.ar}</Ar><span className="strip-ru"><SpeakBtn text={p.ar} /> {p.ru}</span>
        </div>
      ))}
    </div>
  );
}

function Dialogue({ lines }) {
  const [hide, setHide] = useState(false);
  return (
    <>
      <div className="row mb">
        <button className="btn soft sm" onClick={() => setHide(!hide)}>{hide ? 'Показать перевод' : 'Скрыть перевод'}</button>
        <Hand className="mute">прочитай вслух и вспомни перевод</Hand>
      </div>
      <div className={`ruled ${hide ? 'hide' : ''}`}>
        <Clip style={{ position: 'absolute', top: -22, right: 40 }} />
        {lines.map((d, i) => (
          <div key={i} className="ruled-row">
            <span className="who-mark">{i % 2 ? 'Б' : 'А'}</span>
            <Hand className="ruled-ru" onClick={() => hide && setHide(false)}>{d.ru}</Hand>
            <Ar className="ruled-ar">{d.ar} <SpeakBtn text={d.ar} /></Ar>
          </div>
        ))}
      </div>
    </>
  );
}

export function Polaroids({ recs }) {
  if (!recs.length) return <Empty>запись появится после урока</Empty>;
  return (
    <div className="polaroids">
      {recs.map((r, i) => (
        <a key={r.id} className="polaroid" href={r.url} target="_blank" rel="noopener noreferrer" style={{ '--t': `${tilt(i + 1) * 1.3}deg` }}>
          <Tape c={i % 2 ? 'sage' : 'rose'} r={i % 2 ? 4 : -4} />
          <span className="photo"><span className="play"><Play /></span><Ar className="photo-ar">دَرْسٌ</Ar></span>
          <Hand className="cap">{r.title || 'Запись урока'}</Hand>
          <small className="mute">{fmt(r.created_at)}</small>
        </a>
      ))}
    </div>
  );
}

function ChapterBody({ ch }) {
  const { recordings, me, teacher, tasks } = useApp();
  const recs = recordings.filter((r) => r.chapter_num === ch.num && (teacher || r.group === me.group?.id));
  return (
    <>
      <Section title="Новые слова" note={`${ch.words?.length || 0} слов — нажми на динамик, чтобы послушать`}>
        {ch.audio_url && <div className="audio-note"><Hand>озвучка устазы</Hand><audio controls src={ch.audio_url} preload="none" /></div>}
        <WordBoard words={ch.words} />
        {ch.words?.length > 0 && <p className="small mute">Закрепить слова помогут <a href="#games" className="link">игры</a>: карточки, тест, пары и пазл из букв.</p>}
      </Section>
      {ch.extra?.length > 0 && <Section title="Можно использовать" note="бонусные слова"><Scraps words={ch.extra} /></Section>}
      {ch.phrases?.length > 0 && <Section title="Фразы"><Strips phrases={ch.phrases} /></Section>}
      {ch.dialogue?.length > 0 && <Section title="Диалог и перевод" note="то, что читали на уроке"><Dialogue lines={ch.dialogue} /></Section>}
      <Section title="Запись урока"><Polaroids recs={recs} /></Section>
      {chapterTasks(ch, teacher ? [] : tasks).any && (
        <Section title="Домашнее задание">
          <div className="letter">
            <Clip style={{ position: 'absolute', top: -18, left: 26 }} />
            <TaskList ch={ch} />
            {!teacher && <button className="btn" onClick={() => goHw(ch.id)}>Сдать домашку</button>}
          </div>
        </Section>
      )}
    </>
  );
}

/* ---------- страницы ---------- */
export function Waiting() {
  const { me, run } = useApp();
  const [code, setCode] = useState('');
  const join = (e) => {
    e.preventDefault();
    const c = code.trim().split('#join-').pop().replace(/^.*\//, '');
    if (c) run(() => api.join(c), 'Ты в группе — добро пожаловать!');
  };
  return (
    <div className="page">
      <h1 className="h1">Ассаламу Алайкум, <Mark c="rose">{firstName(me.full_name) || 'сестра'}</Mark></h1>
      <div className="wait-grid">
        <div className="note note-butter wait-note" style={{ '--t': '-1.5deg' }}>
          <Pin />
          <h2 className="h2">Дождись, пока преподаватель отправит ссылку на твою группу</h2>
          <ol className="steps">
            <li>Преподаватель пришлёт ссылку-приглашение в Telegram или WhatsApp.</li>
            <li>Открой её — и ты сразу окажешься в своей группе.</li>
            <li>После этого здесь откроются уроки, слова, записи и домашка.</li>
          </ol>
        </div>
        <form className="paper pad" onSubmit={join}>
          <Tape c="sage" r={3} />
          <Hand className="comment-k">уже есть ссылка?</Hand>
          <label htmlFor="join-code">Вставь ссылку или код приглашения</label>
          <input id="join-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="https://…/#join-…" />
          <button className="btn mt" disabled={!code.trim()}>Вступить в группу</button>
        </form>
      </div>
      <p className="mt"><a href="#library">Пока можно заглянуть в библиотеку →</a></p>
    </div>
  );
}

export function LessonTracker() {
  const { me } = useApp();
  const s = me.subscription;
  if (!s) return null;
  const left = Math.max(0, s.size - s.done);
  const debt = me.billing?.left || 0;
  return (
    <div className="paper pad tracker">
      <Tape c="sky" r={-2} />
      <div className="tracker-head">
        <div><Hand className="comment-k">{me.group?.schedule || 'мои занятия'}</Hand><h3 className="h2">Проведено {s.done} из {s.size} уроков</h3></div>
        <div className="row">
          <Sticker c="butter" r={-5} className="sm">осталось {left}</Sticker>
          {debt > 0 ? <a href="#pay"><Stamp status="revise">есть оплата</Stamp></a> : me.billing?.charges?.length ? <Stamp status="approved">оплачено</Stamp> : null}
        </div>
      </div>
      <ol className="beads" aria-label={`Проведено ${s.done} из ${s.size}`}>
        {Array.from({ length: s.size }, (_, k) => {
          const l = s.lessons?.[k];
          return (
            <li key={k} className={`bead ${k < s.done ? 'done' : ''} ${l?.absent ? 'miss' : ''}`} title={l ? `${l.date}${l.chapter_num ? ` · глава ${l.chapter_num}` : ''}${l.absent ? ' · пропуск' : ''}` : ''}>
              <span>{k + 1}</span>
              {l && <small>{new Date(l.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</small>}
            </li>
          );
        })}
      </ol>
      <p className="mute small tracker-note">Зелёный — была на уроке, розовый — пропуск. {s.lessons?.some((l) => l.absent) && `Пропусков: ${s.lessons.filter((l) => l.absent).length}. `}Оплата — во вкладке <a href="#pay">«Оплата»</a>.</p>
    </div>
  );
}

function NextLessonNote() {
  const { me } = useApp();
  const g = me.group;
  const d = nextLesson(g?.lesson_days, g?.lesson_time);
  if (!d) return g?.schedule ? <div className="note note-sky next-note" style={{ '--t': '-2deg' }}><Pin c="olive" /><Hand className="wod-k">занятия</Hand><b>{g.schedule}</b></div> : null;
  const today = new Date(); const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const label = d.toDateString() === today.toDateString() ? 'сегодня' : d.toDateString() === tomorrow.toDateString() ? 'завтра' : d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'short' });
  const soon = d - today < 60 * 60 * 1000 && d - today > -60 * 60 * 1000;
  return (
    <div className="note note-sky next-note" style={{ '--t': '-2deg' }}>
      <Pin c="olive" />
      <Hand className="wod-k">следующий урок</Hand>
      <b className="next-when">{label}, {g.lesson_time}</b>
      <small className="mute">{g.lesson_days.map((x) => WEEKDAYS[x]).join(', ')}</small>
      {g.meeting_url && <a className={`btn sm ${soon ? '' : 'ghost'}`} href={g.meeting_url} target="_blank" rel="noopener noreferrer">{soon ? 'Подключиться сейчас' : 'Ссылка на урок'}</a>}
    </div>
  );
}

export function WeekWords() {
  const { me } = useApp();
  const ww = me.week_words;
  if (!ww?.words?.length) return null;
  const until = new Date(ww.until);
  const left = Math.max(0, Math.ceil((until - new Date()) / 864e5) + 1);
  return (
    <Section title="Слова недели" note={`по главе ${ww.chapter_num} «${ww.chapter_title}» · новые через ${left} ${left === 1 ? 'день' : left < 5 ? 'дня' : 'дней'}`}>
      <div className="week-words">
        {ww.words.map((w, i) => (
          <div key={w.ar} className={`note note-${['butter', 'rose', 'sage', 'sky', 'lilac'][i % 5]} ww`} style={{ '--t': `${[-2, 1.5, -1, 2, -1.5][i % 5]}deg` }}>
            {i % 2 ? <Tape c="peach" r={4} /> : <Pin c="terra" />}
            <Ar className="ww-ar">{w.ar}</Ar>
            <div className="note-foot center"><SpeakBtn text={w.ar} className="note-speak" /><Hand className="ww-ru">{w.ru}</Hand></div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Home() {
  const { me, chapters, homework, recordings, tasks } = useApp();
  const [prog, setProg] = useState(null);
  useEffect(() => { api.progress().then(setProg).catch(() => {}); }, []);
  const g = me.group;
  const open = chapters.filter((c) => c.open);
  const ch = open.find((c) => c.num === g.current) || open[open.length - 1];
  if (!ch) return <div className="page"><Empty>преподаватель ещё не добавил главы</Empty></div>;
  const hw = homework.find((h) => h.chapter === ch.id);
  const rec = recordings.find((r) => r.chapter_num === ch.num);
  const done = homework.filter((h) => h.status === 'approved').length;
  return (
    <div className="page">
      <div className="greet">
        <h1 className="h1">Ассаламу Алайкум, <Mark c="rose">{firstName(me.full_name)}</Mark></h1>
        {prog?.streak > 0 ? <a href="#progress" className="streak"><Sticker c="peach" r={-6} className="sm">{prog.streak} {prog.streak === 1 ? 'день' : prog.streak < 5 ? 'дня' : 'дней'} подряд</Sticker></a>
          : <Hand className="greet-note">рада видеть тебя снова <Sparkle size={14} /></Hand>}
        {prog?.due > 0 && <a className="btn soft sm" href="#games" onClick={() => { nav.review = true; }}>Повторить {prog.due} слов</a>}
      </div>

      <div className="hero">
        <div className="paper hero-main">
          <Tape c="sage" r={-3} style={{ left: '18%' }} />
          <Tape c="rose" r={6} style={{ left: '82%' }} />
          <Hand className="kicker">сейчас проходим <Arrow style={{ verticalAlign: 'middle', width: 46, height: 28 }} /></Hand>
          <div className="hero-title">
            <span className="big-num">{ch.num}</span>
            <div><small className="mute">глава</small><h2 className="h-chapter"><Mark c="butter">{ch.title}</Mark></h2></div>
          </div>
          <div className="stickers">
            <Sticker c="butter" r={-6}><b>{ch.words?.length || 0}</b>слов</Sticker>
            <Sticker c="sky" r={5}><b>{prog?.learned ?? 0}</b>выучено всего</Sticker>
            <Sticker c="sage" r={-3}><b>{done}</b>домашек принято</Sticker>
          </div>
          <div className="row mt">
            <a className="btn" href="#games">Повторить в игре</a>
            {chapterTasks(ch, tasks).any && <button className="btn ghost" onClick={() => goHw(ch.id)}>Сдать домашку</button>}
            {hw && <Stamp status={hw.status} />}
          </div>
        </div>
        <div className="hero-side">
          <NextLessonNote />
          {rec ? (
            <a className="polaroid mini" href={rec.url} target="_blank" rel="noopener noreferrer" style={{ '--t': '-4deg' }}>
              <Tape c="lilac" r={-8} />
              <span className="photo"><span className="play"><Play /></span></span>
              <Hand className="cap">запись урока</Hand>
            </a>
          ) : <div className="note note-lilac" style={{ '--t': '-3deg' }}><Hand>запись урока появится здесь</Hand></div>}
          <Flower size={34} style={{ position: 'absolute', right: 4, bottom: -8 }} />
        </div>
      </div>
      <WeekWords />
      <Section title="Мои уроки" note="отмечает преподаватель после каждого урока"><LessonTracker /></Section>
      <ChapterBody ch={ch} />
    </div>
  );
}

export function Program() {
  const { me, chapters } = useApp();
  const g = me.group;
  const open = chapters.filter((c) => c.open).length;
  return (
    <div className="page">
      <h1 className="h1">Программа <Mark c="sage">курса</Mark></h1>
      <p className="lead">{g.course_title} · открыто {open} из {chapters.length} глав <Hand className="mute"> — следующие главы открывает преподаватель</Hand></p>
      <ol className="index paper">
        <Tape c="butter" r={-2} style={{ left: '50%' }} />
        {chapters.map((c) => {
          const cur = c.num === g.current;
          const inner = (
            <>
              <span className={`idx-num ${cur ? 'cur' : ''}`}>{c.num}</span>
              <span className="idx-title">{cur ? <Mark c="butter">{c.title}</Mark> : c.title}</span>
              <span className="idx-dots" aria-hidden="true" />
              {c.open ? (cur ? <Sticker c="rose" r={-6} className="sm">мы здесь</Sticker> : <span className="tick">пройдено ✓</span>)
                : <span className="locked"><Lock /> <Hand>скоро</Hand></span>}
              {cur && <span className="bookmark" aria-hidden="true" />}
            </>
          );
          return (
            <li key={c.id} className={`idx ${c.open ? '' : 'off'} ${cur ? 'now' : ''}`}>
              {c.open ? <a href={`#ch-${c.id}`}>{inner}</a> : <div aria-disabled="true">{inner}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ChapterPage({ id }) {
  const { chapters, teacher } = useApp();
  const ch = chapters.find((c) => String(c.id) === String(id));
  if (!ch || !ch.open) return <div className="page"><Empty>эта глава пока закрыта</Empty><p><a href="#program">← к программе</a></p></div>;
  return (
    <div className="page">
      <a className="back" href={teacher ? '#chapters' : '#program'}>← назад</a>
      <div className="chapter-head">
        <span className="big-num">{ch.num}</span>
        <div><small className="mute">{ch.course_title}</small><h1 className="h1"><Mark c="butter">{ch.title}</Mark></h1></div>
      </div>
      <ChapterBody ch={ch} />
    </div>
  );
}

/* ---------- домашка ---------- */
function FileView({ f }) {
  const t = f.content_type || '';
  if (t.startsWith('image/')) return <a href={f.url} target="_blank" rel="noopener noreferrer" className="thumb"><img src={f.url} alt={f.name} loading="lazy" /></a>;
  if (t.startsWith('audio/')) return <audio controls src={f.url} preload="none" />;
  if (t.startsWith('video/')) return <video controls src={f.url} preload="metadata" className="vid" />;
  return <a className="btn ghost sm" href={f.url} target="_blank" rel="noopener noreferrer">{f.name}</a>;
}

export function HomeworkCard({ h, children, showName }) {
  const { config } = useApp();
  const ar = hasArabic(h.text);
  const aiSoon = !showName && !h.ai_comment && h.status === 'pending' && config?.ai_enabled && config?.ai_mode === 'auto_student'
    && Date.now() - new Date(h.created_at) < 5 * 60e3;
  return (
    <article className="hwcard paper">
      <Tape c={h.status === 'approved' ? 'sage' : h.status === 'revise' ? 'rose' : 'butter'} r={-2} />
      <header className="hw-head">
        <div>
          {showName && <b className="hw-name">{h.student_name}</b>}
          {showName && (h.group_name || h.teacher_name) && <span className="hw-group">{h.group_name}{h.teacher_name && <> · <Hand>{h.teacher_name}</Hand></>}</span>}
          <span>{h.chapter_num ? `Глава ${h.chapter_num}. ${h.chapter_title}` : 'Без главы'}</span>
          <small className="mute">{fmt(h.created_at)}</small>
        </div>
        <Stamp status={h.status} />
      </header>
      {h.text && <div className={`hw-text ${ar ? 'is-ar' : ''}`} dir="auto">{h.text}</div>}
      {h.files?.length > 0 && <div className="files">{h.files.map((f) => <FileView key={f.id} f={f} />)}</div>}
      {aiSoon && <p className="small mute ai-wait"><span className="rec-dot" /> ИИ проверяет работу — замечания появятся здесь через минуту</p>}
      {!showName && h.ai_comment && h.status === 'pending' && (
        <div className="note note-lilac comment" style={{ '--t': '0.6deg' }}>
          <Hand className="comment-k">предварительная проверка ИИ</Hand>
          <Feedback text={h.ai_comment} />
          <small className="mute">Можешь сразу исправить и отправить ещё раз. Оценку поставит преподаватель.</small>
        </div>
      )}
      {!showName && h.teacher_comment && (
        <div className="note note-rose comment" style={{ '--t': '-0.8deg' }}>
          <Hand className="comment-k">от преподавателя</Hand>
          <Feedback text={h.teacher_comment} />
        </div>
      )}
      {children}
    </article>
  );
}

function VoiceRecorder({ clips, setClips }) {
  const [rec, setRec] = useState(null);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearInterval(timer.current), []);
  async function start() {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = mr.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File(chunks, `голосовое-${new Date().toLocaleTimeString('ru-RU').replace(/:/g, '-')}.${ext}`, { type: type.split(';')[0] });
        setClips((c) => [...c, { file, url: URL.createObjectURL(file) }]);
      };
      mr.start();
      setRec(mr); setSecs(0);
      timer.current = setInterval(() => setSecs((x) => x + 1), 1000);
    } catch { setErr('Нет доступа к микрофону — разрешите его в браузере или прикрепите запись файлом'); }
  }
  function stop() { rec?.stop(); setRec(null); clearInterval(timer.current); }
  return (
    <div className="recorder">
      {rec ? <button type="button" className="btn rose" onClick={stop}><span className="rec-dot" /> Остановить · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</button>
        : <button type="button" className="btn soft" onClick={start}>Записать голосовое</button>}
      {clips.map((c, i) => (
        <div key={c.url} className="clip-row"><audio controls src={c.url} /><button type="button" className="link" onClick={() => setClips(clips.filter((_, j) => j !== i))}>убрать</button></div>
      ))}
      {err && <p className="err small">{err}</p>}
    </div>
  );
}

export function TaskList({ ch }) {
  const { tasks, teacher } = useApp();
  const t = chapterTasks(ch, teacher ? [] : tasks);
  return (
    <div className="tasks">
      {t.main && <p className="letter-text">{t.main}</p>}
      {t.list.map((x) => (
        <div key={x.id} className={`task-extra ${x.replace ? 'main' : ''}`}>
          <Hand className="comment-k">{x.replace ? 'задание от преподавателя' : 'дополнительно от преподавателя'}{x.due ? ` · сдать до ${fmtDay(x.due)}` : ''}</Hand>
          <p className="letter-text">{x.text}</p>
        </div>
      ))}
    </div>
  );
}

export function HomeworkPage() {
  const { chapters, homework, me, run, config, reload, tasks } = useApp();
  const [clips, setClips] = useState([]);
  const aiNow = config.ai_enabled && config.ai_mode === 'auto_student';
  // ИИ проверяет в фоне — подтягиваем результат сами, пока ждём (до 5 минут после сдачи)
  const waiting = aiNow && homework.some((h) => h.status === 'pending' && !h.ai_comment && Date.now() - new Date(h.created_at) < 5 * 60e3);
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => reload(), 15000);
    return () => clearTimeout(t);
  }, [waiting, homework, reload]);
  const open = chapters.filter((c) => c.open);
  const def = nav.hwChapter || open.find((c) => c.num === me.group?.current)?.id || open[open.length - 1]?.id;
  const [sel, setSel] = useState(def);
  const [busy, setBusy] = useState(false);
  const selCh = open.find((c) => String(c.id) === String(sel));
  const hasTask = selCh && chapterTasks(selCh, tasks).any;

  async function submit(e) {
    e.preventDefault();
    const f = e.target, text = f.elements.text.value.trim();
    const files = [...f.elements.files.files, ...clips.map((c) => c.file)];
    if (!text && !files.length) return;
    setBusy(true);
    const ok = await run(() => api.submitHomework(sel, text, files), aiNow ? 'Отправлено! ИИ проверит работу за минуту, оценку поставит преподаватель' : 'Домашка отправлена преподавателю');
    setBusy(false);
    if (ok) { nav.hwChapter = null; f.reset(); setClips([]); }
  }
  return (
    <div className="page">
      <h1 className="h1">Домашнее <Mark c="rose">задание</Mark></h1>
      <form className="letter airmail" onSubmit={submit}>
        <Clip style={{ position: 'absolute', top: -18, left: 30 }} />
        <div className="grid2">
          <div>
            <label htmlFor="hw-ch">Глава</label>
            <select id="hw-ch" value={sel || ''} onChange={(e) => setSel(e.target.value)}>
              {open.map((c) => <option key={c.id} value={c.id}>Глава {c.num}. {c.title}</option>)}
            </select>
          </div>
          {hasTask && <div className="note note-butter task" style={{ '--t': '1deg' }}><Hand className="comment-k">задание</Hand><TaskList ch={selCh} /></div>}
        </div>
        <label htmlFor="hw-text">Ответ — можно писать по-арабски</label>
        <textarea id="hw-text" name="text" dir="auto" rows={6} placeholder="Напиши ответ здесь…" />
        <label>Голосовое — прочитай или расскажи вслух</label>
        <VoiceRecorder clips={clips} setClips={setClips} />
        <label htmlFor="hw-files">Фото тетради, видео или PDF</label>
        <input id="hw-files" name="files" type="file" multiple accept="image/*,audio/*,video/*,application/pdf" />
        <div className="row mt">
          <button className="btn" disabled={busy}>{busy ? 'Отправляю…' : 'Отправить преподавателю'}</button>
          <Hand className="mute">преподаватель проверит и оставит комментарий</Hand>
        </div>
      </form>
      <Section title="Мои работы" note={`${homework.length} всего`}>
        {homework.length ? <div className="stack">{homework.map((h) => <HomeworkCard key={h.id} h={h} />)}</div> : <Empty>ты ещё не сдавала домашку</Empty>}
      </Section>
    </div>
  );
}

/* ---------- курсы школы ---------- */
const COURSE_COLORS = ['rose', 'sage', 'sky', 'butter', 'lilac', 'peach'];
export function CourseCards({ courses, actions, onApply }) {
  const { config } = useApp();
  return (
    <div className="pinboard">
      {courses.map((c, i) => (
        <div key={c.id} className={`course c-${COURSE_COLORS[i % 6]}`} style={{ '--t': `${tilt(i) * 0.7}deg` }}>
          <Pin c={i % 2 ? 'olive' : 'terra'} />
          <div className="course-top"><Hand>{c.level || 'курс'}</Hand></div>
          <h3>{c.title}</h3>
          <p>{c.description}</p>
          {actions ? actions(c) : onApply ? <button className="btn sm" onClick={() => onApply(c)}>Записаться</button> : <a className="btn sm" href={config.contact_url} target="_blank" rel="noopener noreferrer">Записаться</a>}
        </div>
      ))}
    </div>
  );
}

export function Courses() {
  const { courses, me, run } = useApp();
  const [course, setCourse] = useState(null);
  const [sent, setSent] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (await run(() => api.applyCourse({ course: course.id, full_name: d.full_name.trim(), phone: d.phone.trim(), comment: d.comment.trim() }), 'Заявка отправлена')) { setSent(true); }
  }
  return (
    <div className="page">
      <h1 className="h1">Другие курсы <Mark c="lilac">Darul Arqam</Mark></h1>
      <p className="lead">Хочешь заниматься ещё? Выбери курс или индивидуальные занятия и оставь заявку — администратор свяжется с тобой.</p>
      {course && (
        <div className="paper pad form-narrow mb">
          <Tape c="lilac" r={-2} />
          {sent ? <><h2 className="h2">Заявка отправлена</h2><p>Администратор свяжется с тобой в ближайшее время, ин шаа Аллаh.</p><button className="btn" onClick={() => { setCourse(null); setSent(false); }}>Хорошо</button></> : (
            <form onSubmit={submit}>
              <h2 className="h2">Заявка: {course.title}</h2>
              <label htmlFor="ap-n">Имя</label><input id="ap-n" name="full_name" defaultValue={me.full_name} required />
              <label htmlFor="ap-p">Телефон или Telegram</label><input id="ap-p" name="phone" defaultValue={me.phone} required />
              <label htmlFor="ap-c">Удобное время, вопросы</label><textarea id="ap-c" name="comment" rows={2} />
              <div className="row mt"><button className="btn">Отправить заявку</button><button type="button" className="btn ghost" onClick={() => setCourse(null)}>Отмена</button></div>
            </form>
          )}
        </div>
      )}
      {courses.length ? <CourseCards courses={courses} onApply={(c) => { setCourse(c); setSent(false); scrollTo(0, 0); }} /> : <Empty>курсы скоро появятся</Empty>}
    </div>
  );
}
