import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Empty, Hand, Mark, Section, Sticker, Tape } from '../ui.jsx';
import { Confirm, CopyBtn, ResetPassword, genPassword } from './teacher.jsx';

const today = () => new Date().toISOString().slice(0, 10);
const short = (d) => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

/* ---------- уроки и оплата ---------- */
function Beads({ p }) {
  return (
    <ol className="beads" aria-label={`Проведено ${p.done} из ${p.size}`}>
      {Array.from({ length: p.size }, (_, k) => (
        <li key={k} className={`bead ${k < p.done ? 'done' : ''} ${k + 1 === p.remind_after ? 'remind' : ''}`}><span>{k + 1}</span></li>
      ))}
    </ol>
  );
}

function GroupLessons({ g, i }) {
  const { chapters, lessons, run } = useApp();
  const p = g.progress;
  const [busy, setBusy] = useState(false);
  const history = lessons.filter((l) => l.group === g.id).slice(0, 6);
  const full = p.done >= p.size;
  async function mark(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    const absent = (g.members || []).filter((m) => !e.target.elements[`att-${m.id}`]?.checked).map((m) => m.id);
    await run(() => api.markLesson(g.id, { date: d.date, chapter_num: +d.chapter_num || null, note: d.note.trim(), absent }),
      full ? `Урок отмечен — начался абонемент №${p.package_no + 1}` : `Урок ${p.done + 1} из ${p.size} отмечен`);
    setBusy(false);
  }
  return (
    <div className="paper pad lessons-card">
      <Tape c={['sky', 'sage', 'butter', 'rose'][i % 4]} r={i % 2 ? 2 : -2} />
      <div className="row between">
        <div><h3>{g.name}</h3><small className="mute">{g.kind === 'individual' ? 'индивидуально' : 'группа'}{g.teacher_name && ` · ${g.teacher_name}`}</small></div>
        <Sticker c="butter" r={-4} className="sm">абонемент №{p.package_no}</Sticker>
      </div>
      <Beads p={p} />
      <p className="small mute">Проведено <b>{p.done} из {p.size}</b>. В группе {g.members?.length ?? 0} уч.{full && ' Абонемент заполнен: следующий урок начнёт новый.'}</p>

      <form className="mark-form" onSubmit={mark}>
        <div><label htmlFor={`ld-${g.id}`}>Дата</label><input id={`ld-${g.id}`} name="date" type="date" defaultValue={today()} required /></div>
        <div><label htmlFor={`lc-${g.id}`}>Глава</label>
          <select id={`lc-${g.id}`} name="chapter_num" defaultValue={g.current}>
            {chapters.filter((c) => c.course === g.course && c.num <= g.unlocked).map((c) => <option key={c.id} value={c.num}>{c.num}. {c.title}</option>)}
          </select></div>
        <div className="grow2"><label htmlFor={`ln-${g.id}`}>Тема (по желанию)</label><input id={`ln-${g.id}`} name="note" placeholder="Например: диалог, повторение слов" /></div>
        {g.members?.length > 0 && (
          <fieldset className="attendance">
            <legend>Кто был на уроке</legend>
            {g.members.map((m) => <label key={m.id} className="att"><input type="checkbox" name={`att-${m.id}`} defaultChecked />{m.full_name}</label>)}
          </fieldset>
        )}
        <button className="btn" disabled={busy}>{busy ? 'Отмечаю…' : 'Отметить проведённый урок'}</button>
      </form>

      {history.length > 0 && <>
        <h4 className="sub-h">Последние уроки</h4>
        <ul className="history">
          {history.map((l) => (
            <li key={l.id}>
              <span className="h-date">{short(l.date)}</span>
              <span className="grow">{l.chapter_num ? `глава ${l.chapter_num}` : 'урок'}{l.note && ` · ${l.note}`}{l.absent?.length ? ` · не было: ${l.absent.map((id) => g.members?.find((m) => m.id === id)?.full_name?.split(' ')[0] || '?').join(', ')}` : ' · все были'}</span>
              <Confirm onYes={() => run(() => api.deleteLesson(l.id), 'Отметка урока снята')}>Отменить</Confirm>
            </li>
          ))}
        </ul>
      </>}
    </div>
  );
}

export function LessonsPage() {
  const { groups } = useApp();
  return (
    <div className="page">
      <h1 className="h1">Проведённые <Mark c="sky">уроки</Mark></h1>
      <p className="lead">После каждого урока отметьте его здесь — ученицы увидят, сколько уроков абонемента уже прошло.</p>
      <div className="stack mt">{groups.map((g, i) => <GroupLessons key={g.id} g={g} i={i} />)}</div>
      {!groups.length && <Empty>сначала создайте группу</Empty>}
    </div>
  );
}

/* ---------- команда (руководитель) ---------- */
function AddStaff({ onClose }) {
  const { run } = useApp();
  const [pw, setPw] = useState(genPassword);
  const [created, setCreated] = useState(null);
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const body = { full_name: d.full_name.trim(), login: d.login.trim(), phone: d.phone.trim(), password: d.password, role: d.role };
    if (await run(() => api.addStaff(body), 'Добавлено')) setCreated(body);
  }
  if (created) {
    const text = `Ассаламу Алайкум, ${created.full_name}! Ваш кабинет ${created.role === 'admin' ? 'руководителя' : 'преподавателя'} Darul Arqam: ${location.origin}${location.pathname}\nЛогин: ${created.login}\nПароль: ${created.password}`;
    return (
      <div className="note note-sage created" style={{ '--t': '-0.6deg' }}>
        <Tape c="butter" r={2} />
        <Hand className="comment-k">отправьте данные для входа</Hand>
        <pre className="creds">{text}</pre>
        <div className="row"><CopyBtn text={text} /><button className="btn ghost sm" onClick={onClose}>Готово</button></div>
      </div>
    );
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="lilac" r={-2} />
      <h2 className="h2">Новый сотрудник</h2>
      <div className="grid2">
        <div><label htmlFor="t-n">Имя</label><input id="t-n" name="full_name" required placeholder="Устаза …" /></div>
        <div><label htmlFor="t-p">Телефон / Telegram</label><input id="t-p" name="phone" /></div>
        <div><label htmlFor="t-l">Логин (email или телефон)</label><input id="t-l" name="login" required autoComplete="off" /></div>
        <div><label htmlFor="t-pw">Пароль</label><div className="row nowrap"><input id="t-pw" name="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /><button type="button" className="btn ghost sm" onClick={() => setPw(genPassword())}>Другой</button></div></div>
        <div><label htmlFor="t-r">Роль</label><select id="t-r" name="role"><option value="teacher">Преподаватель</option><option value="admin">Руководитель (полный доступ)</option></select></div>
      </div>
      <div className="row mt"><button className="btn">Добавить</button><button type="button" className="btn ghost" onClick={onClose}>Отмена</button></div>
    </form>
  );
}

export function Team() {
  const { staff, groups, students, homework, me, run } = useApp();
  const [adding, setAdding] = useState(false);
  const stats = [
    ['butter', staff.filter((s) => s.role === 'teacher').length, 'учителей'],
    ['sage', groups.length, 'групп'],
    ['sky', students.filter((s) => s.group).length, 'учениц учатся'],
    ['rose', students.filter((s) => !s.group).length, 'ждут группу'],
    ['lilac', homework.filter((h) => h.status === 'pending').length, 'домашек ждут'],
  ];
  return (
    <div className="page">
      <h1 className="h1">Команда <Mark c="lilac">школы</Mark></h1>
      <p className="lead">Руководитель видит всех преподавателей, их группы и учениц, может добавлять и удалять сотрудников и учениц.</p>
      <div className="stickers mb">{stats.map(([c, n, l], k) => <Sticker key={l} c={c} r={[-6, 4, -3, 6, -5][k]}><b>{n}</b>{l}</Sticker>)}</div>
      {adding ? <AddStaff onClose={() => setAdding(false)} /> : <button className="btn mb" onClick={() => setAdding(true)}>+ Добавить преподавателя</button>}

      <div className="cards2 mt">
        {staff.map((t, i) => {
          const own = groups.filter((g) => g.teacher === t.id);
          return (
            <div key={t.id} className="paper pad staff-card">
              <Tape c={['rose', 'sage', 'sky', 'butter'][i % 4]} r={i % 2 ? 3 : -3} />
              <div className="row">
                <span className="avatar lg">{(t.full_name || '?').slice(0, 1)}</span>
                <div className="grow"><h3>{t.full_name}</h3><small className="mute">{t.login}{t.phone && ` · ${t.phone}`}</small></div>
                <Sticker c={t.role === 'admin' ? 'lilac' : 'butter'} r={-4} className="sm">{t.role === 'admin' ? 'руководитель' : 'преподаватель'}</Sticker>
              </div>
              <p className="small mute">Групп: {t.groups_count} · учениц: {t.students_count}</p>
              {own.length > 0 && (
                <ul className="mini-groups">
                  {own.map((g) => <li key={g.id}><span>{g.name}</span><small className="mute">{g.members?.length ?? 0} уч. · урок {g.progress.done}/{g.progress.size}</small></li>)}
                </ul>
              )}
              {t.id !== me.id && (
                <div className="row mt">
                  <select className="auto" aria-label="Роль" value={t.role} onChange={(e) => run(() => api.updateStaff(t.id, { role: e.target.value }), 'Роль изменена')}>
                    <option value="teacher">Преподаватель</option><option value="admin">Руководитель</option>
                  </select>
                  <ResetPassword userId={t.id} name={t.full_name} />
                  <Confirm onYes={() => run(() => api.deleteStaff(t.id), 'Удалено — группы остались без преподавателя, назначьте нового')}>Удалить</Confirm>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Section title="Группы без преподавателя">
        {groups.filter((g) => !g.teacher).length
          ? <div className="paper list-paper">{groups.filter((g) => !g.teacher).map((g) => <div className="srow" key={g.id}><span className="avatar">!</span><div className="srow-who"><b>{g.name}</b><small className="mute">назначьте преподавателя в «Группы → Настройки»</small></div></div>)}</div>
          : <Empty>у всех групп есть преподаватель</Empty>}
      </Section>
    </div>
  );
}
