import { useCallback, useEffect, useState } from 'react';
import { api, pendingInvite } from './api.js';
import { Ctx } from './ctx.js';
import { setRecordedAudio } from './utils.js';
import { Ar, Flower, Hand, Mark, Pin, Sparkle, Tape, useToast } from './ui.jsx';
import { Courses, Home, HomeworkPage, Program, ChapterPage, Waiting } from './pages/student.jsx';
import { Catalog, ChaptersAdmin, Groups, Records, Review, Students } from './pages/teacher.jsx';
import { LessonsPage, Team } from './pages/manage.jsx';
import { Library } from './pages/library.jsx';
import { MyPayments, MySalary, StudentFinance, TeacherPayments, monthLabel, useMoney } from './pages/finance.jsx';
import { Games } from './games/Games.jsx';
import { Progress } from './pages/progress.jsx';
import { ForgotPassword, Profile } from './pages/profile.jsx';
import { School } from './pages/school.jsx';

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => { const f = () => setH(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

const STUDENT_TABS = [['home', 'Сейчас', 'butter'], ['program', 'Программа', 'sage'], ['hw', 'Домашка', 'rose'], ['games', 'Игры', 'sky'], ['progress', 'Прогресс', 'peach'], ['library', 'Библиотека', 'lilac'], ['pay', 'Оплата', 'sage'], ['courses', 'Курсы школы', 'butter']];
const WAITING_TABS = [['home', 'Сейчас', 'butter'], ['courses', 'Курсы школы', 'lilac']];
const TEACHER_TABS = [['review', 'Проверка', 'rose'], ['students', 'Ученицы', 'butter'], ['groups', 'Группы', 'sage'], ['lessons', 'Уроки', 'sky'], ['mypay', 'Моя оплата', 'lilac'], ['chapters', 'Главы', 'peach'], ['records', 'Записи', 'lilac'], ['library', 'Библиотека', 'rose'], ['catalog', 'Курсы', 'butter']];
const ADMIN_TABS = [TEACHER_TABS[0], TEACHER_TABS[1], ['team', 'Команда', 'lilac'], ['finance', 'Оплата учениц', 'sage'], ['salary', 'Оплата преподавателям', 'peach'], ...TEACHER_TABS.slice(2).filter((t) => !['mypay', 'catalog'].includes(t[0])), ['school', 'Школа', 'butter']];

const joinCodeFromHash = () => (location.hash.startsWith('#join-') ? decodeURIComponent(location.hash.slice(6)) : null);

export default function App() {
  const [me, setMe] = useState(undefined);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [toastNode, toast] = useToast();
  const hash = useHash();

  const load = useCallback(async () => {
    setError('');
    try {
      const code = joinCodeFromHash();
      if (code) pendingInvite.set(code);
      let m = await api.me();
      // ученица пришла по ссылке-приглашению — вступает в группу
      const pending = pendingInvite.get();
      if (m && pending) {
        pendingInvite.set(null);
        if (m.role === 'student') {
          try { m = await api.join(pending); toast(`Добро пожаловать в «${m.group?.name}»!`); }
          catch (e) { toast(e.message); }
        }
        location.hash = '';
      }
      setMe(m);
      if (!m) { setData(null); return; }
      const teacher = m.role === 'teacher' || m.role === 'admin';
      const none = Promise.resolve([]);
      const [chapters, groups, recordings, homework, courses, config, sections, books, students, lessons, staff, stories, tasks] = await Promise.all([
        api.chapters(), api.groups(), api.recordings(), api.homework(), api.courses(), api.config(), api.sections(), api.books(),
        teacher ? api.students() : none, teacher ? api.lessons() : none, m.role === 'admin' ? api.staff() : none, api.stories(),
        api.tasks().catch(() => []),
      ]);
      document.documentElement.dataset.arfont = config.arabic_font || 'scheherazade';
      setRecordedAudio(chapters);
      setData({ chapters, groups, recordings, homework, courses, config, sections, books, students, lessons, staff, stories, tasks });
    } catch (e) { setError(e.message || String(e)); }
  }, [toast]);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (hash.startsWith('join-') && me) load(); }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = useCallback(async (fn, okMsg) => {
    try { await fn(); if (okMsg) toast(okMsg); await load(); return true; }
    catch (e) { toast(`Не получилось: ${e.message || e}`); return false; }
  }, [load, toast]);

  if (error) return <div className="screen-center"><div className="paper pad"><Tape /><h2 className="h2">Не удалось загрузить</h2><p className="mute">{error}</p><button className="btn" onClick={load}>Попробовать ещё раз</button></div></div>;
  if (me === undefined || (me && !data)) return <div className="screen-center"><Hand className="loading">открываю дневник…</Hand></div>;
  if (!me) return <>{api.demo && <DemoBar onSwitch={(r) => { api.setRole(r); location.hash = ''; load(); }} />}<Auth onDone={load} />{toastNode}</>;

  const admin = me.role === 'admin';
  const teacher = admin || me.role === 'teacher';
  const ctx = { me, ...data, teacher, admin, run, toast, reload: load };
  const tabs = admin ? ADMIN_TABS : teacher ? TEACHER_TABS : me.group ? STUDENT_TABS : me.billing?.charges?.length ? [...WAITING_TABS, ['pay', 'Оплата', 'sage']] : WAITING_TABS;
  const route = hash.startsWith('ch-') ? 'chapter' : hash === 'profile' || tabs.some((t) => t[0] === hash) ? hash : tabs[0][0];
  const badge = {
    review: data.homework.filter((h) => h.status === 'pending').length,
    students: admin ? data.students.filter((s) => !s.group).length : 0,
    pay: me.billing?.left ? '!' : 0,
    hw: data.homework.filter((h) => h.status === 'revise').length,
  };
  const pages = {
    home: me.group ? Home : Waiting, program: Program, chapter: ChapterPage, hw: HomeworkPage, games: Games, courses: Courses, library: Library,
    review: Review, students: Students, team: Team, finance: StudentFinance, salary: TeacherPayments, mypay: MySalary, pay: MyPayments, progress: Progress, profile: Profile, school: School, groups: Groups, lessons: LessonsPage, chapters: ChaptersAdmin, records: Records, catalog: Catalog,
  };
  const Page = pages[route];
  const active = route === 'chapter' ? (teacher ? 'chapters' : 'program') : route;

  return (
    <Ctx.Provider value={ctx}>
      {api.demo && <DemoBar onSwitch={(r) => { api.setRole(r); location.hash = ''; load(); }} />}
      <header className="masthead">
        <a className="brand" href="#">
          <span className="seal"><Ar>دار الأرقم</Ar></span>
          <span><b>Darul Arqam</b><Hand>{admin ? 'кабинет руководителя' : teacher ? 'кабинет преподавателя' : 'мой арабский дневник'}</Hand></span>
        </a>
        <div className="who">
          <a className="avatar" href="#profile" title="Мой профиль">{(me.full_name || me.login || '?').slice(0, 1)}</a>
          <span className="who-t"><b>{me.full_name || me.login}</b><small>{admin ? 'руководитель' : teacher ? 'преподаватель' : me.group?.name || 'ждёт группу'}</small></span>
          <a className="link" href="#profile">профиль</a>
          <button className="link" onClick={async () => { await api.logout(); load(); }}>выйти</button>
        </div>
      </header>
      <nav className="ribbons" aria-label="Разделы" style={{ '--n': tabs.length }}>
        {tabs.map(([k, label, c]) => (
          <a key={k} href={`#${k}`} className={`ribbon r-${c} ${active === k ? 'on' : ''}`} aria-current={active === k ? 'page' : undefined}>
            {label}{badge[k] ? <span className="count">{badge[k]}</span> : null}
          </a>
        ))}
      </nav>
      {me.billing?.left > 0 && route !== 'pay' && <PayBar me={me} contact={data.config.contact_url} />}
      <main className="main" key={route + hash}><Page id={hash.slice(3)} /></main>
      <footer className="foot"><Flower size={22} /><Hand>Darul Arqam · онлайн-школа арабского языка</Hand></footer>
      {toastNode}
    </Ctx.Provider>
  );
}

function PayBar({ me, contact }) {
  const money = useMoney();
  const due = me.billing.charges.filter((c) => c.left > 0).sort((a, b) => a.period.localeCompare(b.period));
  return (
    <div className="paybar" role="alert">
      <Pin c="terra" />
      <div>
        <b>К оплате: {money(me.billing.left)}</b>
        <span>{due.map((c) => `${monthLabel(c.period)} — ${money(c.left)}`).join(' · ')}</span>
      </div>
      <a className="btn ghost sm" href="#pay">Подробнее</a>
      <a className="btn sm" href={contact} target="_blank" rel="noopener noreferrer">Написать администратору</a>
    </div>
  );
}

function DemoBar({ onSwitch }) {
  const [r, setR] = useState(api.role());
  return (
    <div className="demobar">
      <Hand>демо-просмотр · смотреть как</Hand>
      <span className="seg">
        {[['guest', 'вход / регистрация'], ['student', 'ученица'], ['newbie', 'новая ученица'], ['teacher', 'преподаватель'], ['admin', 'руководитель']].map(([k, l]) => (
          <button key={k} className={r === k ? 'on' : ''} onClick={() => { setR(k); onSwitch(k); }}>{l}</button>
        ))}
      </span>
    </div>
  );
}

const AUTH_STEPS = [
  ['butter', 'Регистрация', 'имя, телефон и email — это минута'],
  ['rose', 'Ссылка в группу', 'преподаватель пришлёт приглашение'],
  ['sage', 'Учёба', 'главы, слова, игры и домашка — в одном дневнике'],
];

function Auth({ onDone }) {
  const code = pendingInvite.get() || joinCodeFromHash();
  const [mode, setMode] = useState(code ? 'up' : 'in');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(null);
  const [forgot, setForgot] = useState(false);
  const [showPw, setShowPw] = useState(false);
  useEffect(() => { if (code) api.inviteInfo(code).then(setInvite).catch(() => setMsg('Ссылка-приглашение устарела — попросите преподавателя прислать новую')); }, [code]);

  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (mode === 'up' && d.password !== d.password2) { setMsg('Пароли не совпадают'); return; }
    setBusy(true); setMsg('');
    try {
      if (mode === 'in') await api.login(d.login.trim(), d.password);
      else await api.register({ email: d.login.trim(), password: d.password, full_name: d.full_name.trim(), phone: d.phone.trim() });
      await onDone();
    } catch (er) { setMsg(er.message || 'Ошибка'); }
    setBusy(false);
  }
  const switchTo = (m) => { setMode(m); setMsg(''); setForgot(false); };

  return (
    <div className="auth2">
      <section className="auth-cover" aria-label="О школе">
        <div className="cover-top">
          <span className="seal lg"><Ar>دار الأرقم</Ar></span>
          <h1 className="cover-title">Darul <Mark c="rose">Arqam</Mark></h1>
          <Hand className="cover-sub">онлайн-школа арабского языка <Sparkle size={14} color="#e2bd78" /></Hand>
        </div>
        <ol className="cover-steps">
          {AUTH_STEPS.map(([c, t, d], i) => (
            <li key={t} className={`note note-${c}`} style={{ '--t': `${[-2.5, 1.8, -1.2][i]}deg` }}>
              {i === 1 ? <Tape c="lilac" r={5} /> : <Pin c={i ? 'olive' : 'terra'} />}
              <span className="step-n">{i + 1}</span>
              <b>{t}</b>
              <Hand>{d}</Hand>
            </li>
          ))}
        </ol>
        <div className="cover-words" aria-hidden="true">
          <span className="ar">اِقْرَأْ</span><span className="ar">عِلْمٌ</span><span className="ar">نُورٌ</span>
        </div>
      </section>

      <section className="auth-side">
        {invite && (
          <div className="note note-sage invite-note" style={{ '--t': '-1deg' }}>
            <Tape c="butter" r={3} />
            <Hand className="comment-k">тебя пригласили в группу</Hand>
            <b>{invite.name}</b>
            <small>{invite.course_title}{invite.teacher_name && ` · преподаватель: ${invite.teacher_name}`}</small>
          </div>
        )}
        <div className="auth-tabs" role="tablist" aria-label="Вход или регистрация">
          <button role="tab" aria-selected={mode === 'in' && !forgot} className={`ribbon r-butter ${mode === 'in' && !forgot ? 'on' : ''}`} onClick={() => switchTo('in')}>Вход</button>
          <button role="tab" aria-selected={mode === 'up'} className={`ribbon r-rose ${mode === 'up' ? 'on' : ''}`} onClick={() => switchTo('up')}>Регистрация</button>
        </div>
        {forgot ? <ForgotPassword onBack={() => setForgot(false)} /> : (
          <form className="paper pad auth-form" onSubmit={submit} key={mode}>
            <Tape c={mode === 'in' ? 'butter' : 'rose'} r={-2} />
            {mode === 'in' ? <>
              <h2 className="h2">С возвращением!</h2>
              <p className="mute small">Войди в свой арабский дневник.</p>
            </> : <>
              <h2 className="h2">Новая ученица</h2>
              <p className="mute small">{invite ? 'Зарегистрируйся — и сразу попадёшь в свою группу.' : 'После регистрации преподаватель пришлёт ссылку на твою группу.'}</p>
              <div className="grid2 tight">
                <div><label htmlFor="fn">Имя и фамилия</label><input id="fn" name="full_name" required autoComplete="name" placeholder="Марьям Юсупова" /></div>
                <div><label htmlFor="ph">Телефон или Telegram</label><input id="ph" name="phone" required autoComplete="tel" placeholder="+998 90 000 00 00" /></div>
              </div>
            </>}
            <label htmlFor="lg">{mode === 'in' ? 'Email или логин' : 'Email'}</label>
            <input id="lg" name="login" type={mode === 'in' ? 'text' : 'email'} required autoComplete={mode === 'in' ? 'username' : 'email'} placeholder="you@mail.ru" />
            <label htmlFor="pw">Пароль</label>
            <div className="pw-wrap">
              <input id="pw" name="password" type={showPw ? 'text' : 'password'} required minLength={6} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} placeholder={mode === 'up' ? 'не меньше 6 символов' : ''} />
              <button type="button" className="link pw-eye" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Скрыть пароль' : 'Показать пароль'}>{showPw ? 'скрыть' : 'показать'}</button>
            </div>
            {mode === 'up' && <><label htmlFor="pw2">Пароль ещё раз</label><input id="pw2" name="password2" type={showPw ? 'text' : 'password'} required minLength={6} autoComplete="new-password" /></>}
            {msg && <p className="err">{msg}</p>}
            <button className="btn wide mt" disabled={busy}>{busy ? 'Минутку…' : mode === 'in' ? 'Войти' : 'Зарегистрироваться'}</button>
            <div className="auth-foot">
              {mode === 'in'
                ? <><button type="button" className="link" onClick={() => setForgot(true)}>Забыла пароль?</button><span>Нет аккаунта? <button type="button" className="link" onClick={() => switchTo('up')}>Регистрация</button></span></>
                : <span>Уже есть аккаунт? <button type="button" className="link" onClick={() => switchTo('in')}>Войти</button></span>}
            </div>
          </form>
        )}
        <Hand className="auth-note">Ассаламу Алайкум и добро пожаловать <Flower size={18} /></Hand>
      </section>
    </div>
  );
}
