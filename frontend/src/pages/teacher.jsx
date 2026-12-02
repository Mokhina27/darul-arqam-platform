import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Empty, Feedback, Hand, Mark, Section, Sticker, Tape } from '../ui.jsx';
import { WEEKDAYS, fmt, fmtDay, parseLines, toLines } from '../utils.js';
import { CourseCards, HomeworkCard, nav } from './student.jsx';
import { ChapterImport, CoursePicker, Hint, LinesField, Tip, resolveCourse } from './editor.jsx';

export const Confirm = ({ onYes, children = 'Удалить', className = 'btn ghost sm' }) => {
  const [sure, setSure] = useState(false);
  return <button type="button" className={className} onClick={() => (sure ? onYes() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Точно удалить?' : children}</button>;
};

/* ---------- проверка домашки ---------- */
function ReviewCard({ h }) {
  const { run, config, admin } = useApp();
  const [comment, setComment] = useState(h.teacher_comment || '');
  const [busy, setBusy] = useState('');
  const [needKey, setNeedKey] = useState(false);
  const ai = (fn) => () => (config.ai_enabled ? fn() : setNeedKey(true));
  const act = async (key, fn, msg) => { setBusy(key); await run(fn, msg); setBusy(''); };
  async function aiDraft() {
    setBusy('ai');
    try { const r = await api.aiCheck(h.id, false); if (!comment) setComment(r.ai_comment || ''); await run(async () => {}, 'ИИ проверил — посмотри комментарий и одобри'); }
    catch (e) { await run(() => Promise.reject(e)); }
    setBusy('');
  }
  return (
    <HomeworkCard h={h} showName>
      {h.ai_comment ? (
        <div className="note note-lilac comment" style={{ '--t': '0.6deg' }}>
          <Hand className="comment-k">проверка ИИ{config.ai_mode === 'auto_student' ? ' · ученица уже видит' : ''}</Hand><Feedback text={h.ai_comment} />
          {!comment && <button type="button" className="link small" onClick={() => setComment(h.ai_comment)}>взять в мой комментарий</button>}
        </div>
      ) : h.status === 'pending' && config.ai_enabled && config.ai_mode !== 'manual' && h.files?.length + (h.text ? 1 : 0) > 0 ? (
        <p className="small mute">ИИ проверяет работу… обновите страницу через минуту.</p>
      ) : null}
      <label htmlFor={`c-${h.id}`}>Комментарий для ученицы</label>
      <textarea id={`c-${h.id}`} rows={4} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ошибки, замечания или похвала" dir="auto" />
      <div className="row mt">
        <button className="btn" disabled={!!busy} onClick={() => act('ok', () => api.review(h.id, 'approved', comment), 'Принято — ученица увидит комментарий')}>Одобрить</button>
        <button className="btn ghost" disabled={!!busy} onClick={() => (comment.trim() ? act('rev', () => api.review(h.id, 'revise', comment), 'Отправлено на доработку') : run(() => Promise.reject(new Error('напиши, что исправить'))))}>На доработку</button>
        <button className="btn soft sm" disabled={!!busy} onClick={ai(aiDraft)}>{busy === 'ai' ? 'ИИ читает фото…' : h.ai_comment ? '✨ Проверить ИИ ещё раз' : '✨ Проверить ИИ'}</button>
        <button className="btn rose sm" disabled={!!busy} onClick={ai(() => act('aiok', () => api.aiCheck(h.id, true), 'ИИ проверил и одобрил'))}>{busy === 'aiok' ? 'ИИ читает фото…' : 'Я занята — ИИ проверит и одобрит'}</button>
      </div>
      {needKey && (
        <div className="note note-butter need-key" style={{ '--t': '-0.4deg' }}>
          <b>ИИ пока не подключён.</b>{' '}
          {admin
            ? <>Подключите бесплатный Gemini или Claude: <a href="#school" className="link" onClick={() => { nav.schoolTab = 'settings'; }}>Школа → Настройки → «ИИ-проверка домашки»</a> — там пошаговая подсказка.</>
            : <>Его подключает руководитель в «Школа → Настройки».</>}
        </div>
      )}
    </HomeworkCard>
  );
}

const ago = (d) => { const h = Math.round((Date.now() - new Date(d)) / 36e5); return h < 24 ? `${Math.max(h, 1)} ч` : `${Math.round(h / 24)} дн.`; };

function ReviewControl({ homework, teacherF, setTeacherF }) {
  // руководитель: кто из преподавателей сколько проверил
  const rows = Object.values(homework.reduce((acc, h) => {
    const k = h.teacher_name || 'Без преподавателя';
    acc[k] ||= { name: k, pending: 0, revise: 0, approved: 0, oldest: null };
    acc[k][h.status] += 1;
    if (h.status === 'pending' && (!acc[k].oldest || h.created_at < acc[k].oldest)) acc[k].oldest = h.created_at;
    return acc;
  }, {})).sort((a, b) => b.pending - a.pending);
  return (
    <div className="paper pad control">
      <Tape c="lilac" r={-2} />
      <h2 className="h2">Контроль проверки</h2>
      <div className="ctrl-table" role="table" aria-label="Проверка по преподавателям">
        <div className="ctrl-row head" role="row"><span>Преподаватель</span><span>Ждут проверки</span><span>Проверено</span><span>Дольше всех ждёт</span><span /></div>
        {rows.map((r) => (
          <div key={r.name} className={`ctrl-row ${r.pending ? 'late' : ''}`} role="row">
            <b>{r.name}</b>
            <span data-l="Ждут проверки">{r.pending ? <span className="stamp stamp-warn">{r.pending} не проверено</span> : <span className="stamp stamp-ok">всё проверено</span>}</span>
            <span data-l="Проверено">{r.approved + r.revise}</span>
            <span data-l="Дольше всех ждёт">{r.oldest ? ago(r.oldest) : '—'}</span>
            <button className="btn ghost sm" onClick={() => setTeacherF(teacherF === r.name ? '' : r.name)}>{teacherF === r.name ? 'Показать всех' : 'Показать'}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Review() {
  const { homework, admin } = useApp();
  const [f, setF] = useState('pending');
  const [teacherF, setTeacherF] = useState('');
  const mine = homework.filter((h) => !teacherF || (h.teacher_name || 'Без преподавателя') === teacherF);
  const n = (k) => mine.filter((h) => h.status === k).length;
  const list = mine.filter((h) => f === 'all' || h.status === f);
  return (
    <div className="page">
      <h1 className="h1">Проверка <Mark c="rose">домашки</Mark></h1>
      {admin && <ReviewControl homework={homework} teacherF={teacherF} setTeacherF={setTeacherF} />}
      {admin && teacherF && <p className="lead mt">Показаны работы учениц: <b>{teacherF}</b></p>}
      <div className="seg big mb mt">
        {[['pending', 'Ждут', n('pending')], ['revise', 'На доработке', n('revise')], ['approved', 'Принятые', n('approved')], ['all', 'Все', mine.length]].map(([k, l, c]) => (
          <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l} · {c}</button>
        ))}
      </div>
      {list.length ? <div className="stack">{list.map((h) => <ReviewCard key={h.id} h={h} />)}</div> : <Empty>здесь пусто — всё проверено</Empty>}
    </div>
  );
}

/* ---------- ученицы ---------- */
export const genPassword = () => Array.from({ length: 8 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

function AddStudent({ onClose }) {
  const { groups, courses, staff, admin, run, me } = useApp();
  const [mode, setMode] = useState(groups.length ? 'group' : 'individual');
  const [pw, setPw] = useState(genPassword);
  const [created, setCreated] = useState(null);
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const body = { full_name: d.full_name.trim(), login: d.login.trim(), phone: d.phone.trim(), password: d.password };
    if (mode === 'group') body.group = +d.group;
    else Object.assign(body, { new_individual: true, schedule: (d.schedule || '').trim(), package_size: +d.package_size, remind_after: +d.remind_after, teacher: d.teacher ? +d.teacher : undefined,
      price: d.price ? +d.price : undefined, teacher_rate: d.teacher_rate ? +d.teacher_rate : undefined, teacher_rate_type: d.teacher_rate_type });
    if (await run(async () => { if (mode !== 'group') body.course = await resolveCourse(d, courses); await api.addStudent(body); }, 'Ученица добавлена')) setCreated({ name: body.full_name, login: body.login, password: body.password });
  }
  if (created) {
    const text = `Ассаламу Алайкум, ${created.name}! Ваш кабинет Darul Arqam: ${location.origin}${location.pathname}\nЛогин: ${created.login}\nПароль: ${created.password}`;
    return (
      <div className="note note-sage created" style={{ '--t': '-0.6deg' }}>
        <Tape c="butter" r={2} />
        <Hand className="comment-k">отправьте ученице данные для входа</Hand>
        <pre className="creds">{text}</pre>
        <div className="row"><CopyBtn text={text} /><button className="btn ghost sm" onClick={onClose}>Готово</button></div>
      </div>
    );
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="butter" r={-2} />
      <h2 className="h2">Новая ученица</h2>
      <Hint title="Когда добавлять ученицу вручную">
        <p>Обычно ученицы регистрируются сами по <b>ссылке-приглашению</b> группы (вкладка «Группы») — вручную ничего делать не нужно.</p>
        <p>Вручную удобно для <b>индивидуальных</b> занятий или если ученице сложно зарегистрироваться: придумайте логин (почта или телефон), пароль создастся сам — после добавления скопируйте готовое сообщение и отправьте ей.</p>
      </Hint>
      <div className="seg mb">
        <button type="button" className={mode === 'individual' ? 'on' : ''} onClick={() => setMode('individual')}>Индивидуально</button>
        <button type="button" className={mode === 'group' ? 'on' : ''} onClick={() => setMode('group')} disabled={!groups.length}>В существующую группу</button>
      </div>
      <div className="grid2">
        <div><label htmlFor="s-n">Имя и фамилия</label><input id="s-n" name="full_name" required /></div>
        <div><label htmlFor="s-p">Телефон / Telegram</label><input id="s-p" name="phone" /></div>
        <div><label htmlFor="s-l">Логин для входа (email или телефон)</label><input id="s-l" name="login" required autoComplete="off" /></div>
        <div><label htmlFor="s-pw">Пароль</label><div className="row nowrap"><input id="s-pw" name="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /><button type="button" className="btn ghost sm" onClick={() => setPw(genPassword())}>Другой</button></div></div>
      </div>
      {mode === 'group' ? (
        <><label htmlFor="s-g">Группа</label><select id="s-g" name="group">{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></>
      ) : (
        <>
        <label htmlFor="s-c">Курс</label>
        <CoursePicker id="s-c" />
        <div className="grid2">
          <div><label htmlFor="s-sch">Время занятий</label><input id="s-sch" name="schedule" placeholder="Вт, Чт · 18:00" /></div>
          {admin && <div><label htmlFor="s-pr">Цена в месяц</label><input id="s-pr" name="price" type="number" min="0" step="100" defaultValue={6000} /></div>}
          {admin && <div><label htmlFor="s-rt">Оплата преподавателю</label><div className="row nowrap"><input id="s-rt" name="teacher_rate" type="number" min="0" step="100" defaultValue={0} /><select name="teacher_rate_type" className="auto" aria-label="Как считать"><option value="lesson">за урок</option><option value="month">в месяц</option></select></div></div>}
          {admin && <div><label htmlFor="s-t">Преподаватель</label><select id="s-t" name="teacher" defaultValue={me.id}>{staff.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></div>}
          <div><label htmlFor="s-ps">Уроков в абонементе</label><input id="s-ps" name="package_size" type="number" min="1" defaultValue={8} /></div>
          <div><label htmlFor="s-ra">Напомнить об оплате после урока</label><input id="s-ra" name="remind_after" type="number" min="1" defaultValue={6} /></div>
        </div>
        </>
      )}
      <div className="row mt"><button className="btn">Добавить ученицу</button><button type="button" className="btn ghost" onClick={onClose}>Отмена</button></div>
    </form>
  );
}

export function ResetPassword({ userId, name }) {
  const { run } = useApp();
  const [res, setRes] = useState(null);
  if (res) {
    const text = `${name}, новые данные для входа в Darul Arqam:\nЛогин: ${res.login}\nПароль: ${res.password}`;
    return <span className="row reset-res"><code>{res.password}</code><CopyBtn text={text} label="Скопировать" /><button className="link" onClick={() => setRes(null)}>ок</button></span>;
  }
  return <Confirm className="btn ghost sm" onYes={() => run(async () => setRes(await api.adminResetPassword(userId)), 'Новый пароль создан — отправьте его')}>Сбросить пароль</Confirm>;
}

export function CopyBtn({ text, label = 'Скопировать' }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="btn soft sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* ignore */ } }}>{ok ? 'Скопировано ✓' : label}</button>;
}

export function Students() {
  const { students, groups, admin, run } = useApp();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const match = (s) => !q || `${s.full_name} ${s.login} ${s.phone}`.toLowerCase().includes(q.toLowerCase());
  const waiting = students.filter((s) => !s.group && match(s));
  const row = (s) => (
    <div className="srow" key={s.id}>
      <span className="avatar">{(s.full_name || '?').slice(0, 1)}</span>
      <div className="srow-who"><b>{s.full_name || 'Без имени'}</b><small className="mute">{s.login}{s.phone && ` · ${s.phone}`}</small></div>
      <Hand className="srow-hw">домашек: {s.hw_total} · принято {s.hw_approved}{s.lessons_total ? ` · пропуски ${s.absences} из ${s.lessons_total}` : ''}{s.telegram ? ' · TG ✓' : ''}</Hand>
      <div className="row srow-act">
        <ResetPassword userId={s.id} name={s.full_name} />
        <select className="auto" aria-label={`Группа: ${s.full_name}`} value={s.group || ''} onChange={(e) => run(() => api.updateStudent(s.id, { group: e.target.value ? +e.target.value : null }), e.target.value ? 'Ученица переведена' : 'Удалена из группы')}>
          <option value="">— без группы —</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        {s.group && <Confirm onYes={() => run(() => api.updateStudent(s.id, { group: null }), 'Удалена из группы — доступ закрыт')}>Удалить из группы</Confirm>}
        {admin && <Confirm onYes={() => run(() => api.deleteStudent(s.id), 'Аккаунт удалён')}>Удалить аккаунт</Confirm>}
      </div>
    </div>
  );
  return (
    <div className="page">
      <h1 className="h1">{admin ? 'Все' : 'Мои'} <Mark c="butter">ученицы</Mark></h1>
      <p className="lead">В группу ученицы вступают сами по ссылке-приглашению (вкладка «Группы»). Индивидуальную ученицу можно добавить вручную.</p>
      <div className="row mb">
        {!adding && <button className="btn" onClick={() => setAdding(true)}>+ Добавить ученицу</button>}
        <input className="search" type="search" placeholder="Поиск по имени или телефону" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск" />
      </div>
      {adding && <AddStudent onClose={() => setAdding(false)} />}
      {admin && (
        <Section title="Ждут группу" note={waiting.length ? 'зарегистрировались, но ещё не вступили' : ''}>
          {waiting.length ? <div className="paper list-paper"><Tape c="rose" r={-2} />{waiting.map(row)}</div> : <Empty>все ученицы в группах</Empty>}
        </Section>
      )}
      {groups.map((g) => {
        const list = students.filter((s) => s.group === g.id && match(s));
        return (
          <Section key={g.id} title={g.name} note={`${g.kind === 'individual' ? 'индивидуально' : 'группа'}${admin && g.teacher_name ? ` · ${g.teacher_name}` : ''} · ${list.length}`}>
            {list.length ? <div className="paper list-paper">{list.map(row)}</div> : <Empty>{g.kind === 'individual' ? 'ученицы нет' : 'пока никто не вступил — отправьте ссылку'}</Empty>}
          </Section>
        );
      })}
    </div>
  );
}

/* ---------- группы ---------- */
function GroupTasks({ g }) {
  const { chapters, tasks, run } = useApp();
  const [edit, setEdit] = useState(null); // null | 'new' | id
  const list = tasks.filter((t) => t.group === g.id);
  const chs = chapters.filter((c) => c.course === g.course).sort((a, b) => a.num - b.num);
  const cur = edit === 'new' ? { chapter_num: g.current || 1, text: '', replace: false, due: '' } : list.find((t) => t.id === edit);
  const [num, setNum] = useState(cur?.chapter_num);
  const book = chs.find((c) => c.num === +(num ?? cur?.chapter_num))?.homework;
  async function save(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const body = { group: g.id, chapter_num: +d.chapter_num, text: d.text.trim(), replace: d.replace === '1', due: d.due || null };
    if (cur.id) body.id = cur.id;
    if (await run(() => api.saveTask(body), cur.id ? 'Задание изменено' : 'Задание отправлено группе')) setEdit(null);
  }
  const open = (v) => { setEdit(v); setNum(undefined); };
  return (
    <div className="gtasks">
      <div className="row between">
        <Hand className="comment-k">домашние задания группе{list.length ? ` · ${list.length}` : ''}</Hand>
        {!cur && <button type="button" className="btn ghost sm" onClick={() => open('new')}>+ Дать задание</button>}
      </div>
      {list.length > 0 && !cur && (
        <ul className="gtask-list">
          {list.map((t) => (
            <li key={t.id}>
              <span><b>Глава {t.chapter_num}</b> · {t.replace ? 'вместо задания из главы' : 'дополнительно'}{t.due ? ` · до ${fmtDay(t.due)}` : ''}{t.chapter_num > g.unlocked ? ' · глава ещё закрыта' : ''}</span>
              <p>{t.text}</p>
              <div className="row">
                <button type="button" className="btn ghost sm" onClick={() => open(t.id)}>Изменить</button>
                <Confirm onYes={() => run(() => api.deleteTask(t.id), 'Задание удалено')}>Удалить</Confirm>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!list.length && !cur && <small className="tip">Задание из главы ученицы видят сами. Здесь можно дать группе своё — вместо него или дополнительно.</small>}
      {cur && (
        <form className="settings" onSubmit={save}>
          <div className="grid2">
            <div>
              <label htmlFor={`tk-ch-${g.id}`}>Глава</label>
              <select id={`tk-ch-${g.id}`} name="chapter_num" defaultValue={cur.chapter_num} onChange={(e) => setNum(+e.target.value)}>
                {chs.map((c) => <option key={c.id} value={c.num}>Глава {c.num}. {c.title}</option>)}
              </select>
            </div>
            <div><label htmlFor={`tk-due-${g.id}`}>Сдать до (по желанию)</label><input id={`tk-due-${g.id}`} name="due" type="date" defaultValue={cur.due || ''} /></div>
          </div>
          {book && <div className="book-task"><Hand className="mute">задание из главы:</Hand> <span>{book}</span></div>}
          <div className="ai-modes two">
            <label className="ai-mode"><input type="radio" name="replace" value="0" defaultChecked={!cur.replace} /><span><b>Дополнительно</b><small>ученицы увидят и задание главы, и ваше</small></span></label>
            <label className="ai-mode"><input type="radio" name="replace" value="1" defaultChecked={cur.replace} /><span><b>Вместо задания из главы</b><small>ученицы этой группы увидят только ваше</small></span></label>
          </div>
          <label htmlFor={`tk-t-${g.id}`}>Задание</label>
          <textarea id={`tk-t-${g.id}`} name="text" rows={4} required defaultValue={cur.text} placeholder="Например: выучить диалог наизусть и записать голосовое; написать 5 предложений о своей семье" />
          <div className="row mt">
            <button className="btn sm">{cur.id ? 'Сохранить' : 'Отправить группе'}</button>
            <button type="button" className="btn ghost sm" onClick={() => setEdit(null)}>Отмена</button>
          </div>
        </form>
      )}
    </div>
  );
}

function GroupCard({ g, i }) {
  const { chapters, courses, staff, admin, run } = useApp();
  const link = `${location.origin}${location.pathname}#join-${g.invite_code}`;
  const [edit, setEdit] = useState(false);
  return (
    <div className="paper pad gcard">
      <Tape c={['sage', 'butter', 'sky', 'rose'][i % 4]} r={i % 2 ? 3 : -3} />
      <div className="row between">
        <h3>{g.name}</h3>
        <Sticker c={g.kind === 'individual' ? 'lilac' : 'sage'} r={-4} className="sm">{g.kind === 'individual' ? 'индивидуально' : 'группа'}</Sticker>
      </div>
      {g.meeting_url && <a className="small" href={g.meeting_url} target="_blank" rel="noopener noreferrer">ссылка на урок ↗</a>}
      <small className="mute">{g.schedule ? `${g.schedule} · ` : ''}{g.course_title} · учениц: {g.members?.length ?? 0}{g.teacher_name ? ` · ${g.teacher_name}` : ' · без преподавателя'}</small>

      <div className="invite">
        <Hand className="comment-k">ссылка-приглашение</Hand>
        <code>{link}</code>
        <div className="row">
          <CopyBtn text={link} label="Скопировать ссылку" />
          <Confirm className="btn ghost sm" onYes={() => run(() => api.newInvite(g.id), 'Новая ссылка готова — старая больше не работает')}>Новая ссылка</Confirm>
        </div>
      </div>

      <div className="progress" aria-label={`Открыто ${g.unlocked} из ${g.max_num}`}>
        {Array.from({ length: g.max_num }, (_, k) => <span key={k} className={k + 1 <= g.unlocked ? (k + 1 === g.current ? 'now' : 'on') : ''}>{k + 1}</span>)}
      </div>
      <div className="row">
        <button className="btn" disabled={g.unlocked >= g.max_num} onClick={() => run(() => api.openNext(g.id), `Глава ${g.unlocked + 1} открыта`)}>Открыть следующую главу</button>
        <button className="btn ghost sm" disabled={g.unlocked <= 1} onClick={() => run(() => api.closeLast(g.id))}>Закрыть последнюю</button>
      </div>
      <div className="row mt">
        <label htmlFor={`cur-${g.id}`} className="inline">Сейчас проходим:</label>
        <select id={`cur-${g.id}`} className="auto" value={g.current} onChange={(e) => run(() => api.saveGroup({ id: g.id, current: +e.target.value }), 'Сохранено')}>
          {chapters.filter((c) => c.course === g.course && c.num <= g.unlocked).map((c) => <option key={c.id} value={c.num}>Глава {c.num}. {c.title}</option>)}
        </select>
        <button className="btn ghost sm" onClick={() => setEdit(!edit)}>{edit ? 'Скрыть настройки' : 'Настройки'}</button>
      </div>
      <GroupTasks g={g} />
      {edit && (
        <form className="settings" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); const days = [0, 1, 2, 3, 4, 5, 6].filter((k) => e.target.elements[`day${k}`].checked); const body = { id: g.id, name: d.name.trim(), course: +d.course, schedule: d.schedule.trim(), lesson_days: days, lesson_time: d.lesson_time || null, meeting_url: d.meeting_url.trim(), package_size: +d.package_size, remind_after: +d.remind_after }; if (admin) Object.assign(body, { teacher: d.teacher ? +d.teacher : null, price: +d.price || 0, teacher_rate: +d.teacher_rate || 0, teacher_rate_type: d.teacher_rate_type }); run(() => api.saveGroup(body), 'Сохранено').then((ok) => ok && setEdit(false)); }}>
          <div className="grid2">
            <div><label htmlFor={`gn-${g.id}`}>Название</label><input id={`gn-${g.id}`} name="name" defaultValue={g.name} required /></div>
            <div><label htmlFor={`gco-${g.id}`}>Курс (учебник группы)</label><select id={`gco-${g.id}`} name="course" defaultValue={g.course}>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
            <div><label htmlFor={`gsch-${g.id}`}>Время занятий (текстом)</label><input id={`gsch-${g.id}`} name="schedule" defaultValue={g.schedule} placeholder="Пн, Ср, Пт · 9:00" /></div>
            <div><span className="lbl">Дни уроков — для напоминаний</span><div className="days">{WEEKDAYS.map((w, k) => <label key={k} className="day"><input type="checkbox" name={`day${k}`} defaultChecked={(g.lesson_days || []).includes(k)} />{w}</label>)}</div></div>
            <div><label htmlFor={`gtm-${g.id}`}>Начало урока</label><input id={`gtm-${g.id}`} name="lesson_time" type="time" defaultValue={(g.lesson_time || '').slice(0, 5)} /></div>
            <div><label htmlFor={`gmu-${g.id}`}>Ссылка на урок (Zoom, Telegram)</label><input id={`gmu-${g.id}`} name="meeting_url" type="url" defaultValue={g.meeting_url} placeholder="https://…" /></div>
            {admin && <>
              <div><label htmlFor={`gpr-${g.id}`}>Цена для ученицы в месяц</label><input id={`gpr-${g.id}`} name="price" type="number" min="0" step="100" defaultValue={g.price} /></div>
              <div><label htmlFor={`grt-${g.id}`}>Оплата преподавателю</label><div className="row nowrap"><input id={`grt-${g.id}`} name="teacher_rate" type="number" min="0" step="100" defaultValue={g.teacher_rate} /><select name="teacher_rate_type" defaultValue={g.teacher_rate_type} className="auto" aria-label="Как считать"><option value="lesson">за урок</option><option value="month">в месяц</option></select></div></div>
            </>}
            {admin && <div><label htmlFor={`gt-${g.id}`}>Преподаватель</label><select id={`gt-${g.id}`} name="teacher" defaultValue={g.teacher || ''}><option value="">— не назначен —</option>{staff.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></div>}
            <div><label htmlFor={`gp-${g.id}`}>Уроков в абонементе</label><input id={`gp-${g.id}`} name="package_size" type="number" min="1" defaultValue={g.package_size} /></div>
            <div><label htmlFor={`gr-${g.id}`}>Напомнить об оплате после урока</label><input id={`gr-${g.id}`} name="remind_after" type="number" min="1" defaultValue={g.remind_after} /></div>
          </div>
          <div className="row mt"><button className="btn sm">Сохранить</button><Confirm onYes={() => run(() => api.deleteGroup(g.id), 'Группа удалена')}>Удалить группу</Confirm></div>
        </form>
      )}
    </div>
  );
}

export function Groups() {
  const { groups, courses, staff, admin, me, run } = useApp();
  const [kind, setKind] = useState('group');
  return (
    <div className="page">
      <h1 className="h1">Группы и <Mark c="sage">главы</Mark></h1>
      <p className="lead">Отправьте ссылку-приглашение в чат группы: ученица откроет её, зарегистрируется и сразу попадёт в группу. Главы открываются кнопкой «Открыть следующую главу».</p>
      <div className="cards2">{groups.map((g, i) => <GroupCard key={g.id} g={g} i={i} />)}</div>
      {!groups.length && <Empty>создайте первую группу</Empty>}
      <Section title="Новая группа">
        <Hint title="Как создать группу и пригласить учениц">
          <ol>
            <li>Выберите «Группа» или «Индивидуально», впишите название и время занятий.</li>
            <li>Выберите курс — из этого учебника ученицы будут видеть главы. Нет нужного — «+ свой вариант».</li>
            <li><b>Абонемент</b> — сколько уроков оплачивается за раз; <b>напомнить об оплате</b> — после какого урока ученица увидит напоминание.</li>
            <li>После создания нажмите «Скопировать ссылку» в карточке группы и отправьте в чат группы. Ученица откроет её, зарегистрируется и сразу окажется в группе.</li>
          </ol>
        </Hint>
        <form className="paper pad form-narrow" onSubmit={(e) => {
          e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
          const body = { name: d.name.trim(), kind, schedule: d.schedule.trim(), current: 1, unlocked: 1, package_size: +d.package_size, remind_after: +d.remind_after };
          if (admin) Object.assign(body, { teacher: d.teacher ? +d.teacher : undefined, price: +d.price || 0, teacher_rate: +d.teacher_rate || 0, teacher_rate_type: d.teacher_rate_type });
          run(async () => { body.course = await resolveCourse(d, courses); await api.saveGroup(body); }, 'Группа создана — скопируйте ссылку-приглашение'); e.target.reset();
        }}>
          <div className="seg mb">
            <button type="button" className={kind === 'group' ? 'on' : ''} onClick={() => setKind('group')}>Группа</button>
            <button type="button" className={kind === 'individual' ? 'on' : ''} onClick={() => setKind('individual')}>Индивидуально</button>
          </div>
          <label htmlFor="g-name">Название</label><input id="g-name" name="name" required placeholder={kind === 'group' ? 'Группа «Нур» — утро' : 'Индивидуально — имя ученицы'} />
          <label htmlFor="g-sch">Время занятий</label><input id="g-sch" name="schedule" placeholder="Пн, Ср, Пт · 9:00" />
          <label htmlFor="g-course">Курс (учебник группы)</label>
          <CoursePicker id="g-course" />
          {admin && <div className="grid2">
            <div><label htmlFor="g-pr">Цена для ученицы в месяц</label><input id="g-pr" name="price" type="number" min="0" step="100" defaultValue={kind === 'group' ? 3000 : 6000} key={kind + 'pr'} /></div>
            <div><label htmlFor="g-rt">Оплата преподавателю</label><div className="row nowrap"><input id="g-rt" name="teacher_rate" type="number" min="0" step="100" defaultValue={0} /><select name="teacher_rate_type" className="auto" aria-label="Как считать"><option value="lesson">за урок</option><option value="month">в месяц</option></select></div></div>
          </div>}
          {admin && <><label htmlFor="g-t">Преподаватель</label><select id="g-t" name="teacher" defaultValue={me.id}>{staff.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></>}
          <div className="grid2">
            <div><label htmlFor="g-ps">Уроков в абонементе</label><input id="g-ps" name="package_size" type="number" min="1" defaultValue={kind === 'group' ? 12 : 8} key={kind + 'ps'} /></div>
            <div><label htmlFor="g-ra">Напомнить об оплате после урока</label><input id="g-ra" name="remind_after" type="number" min="1" defaultValue={kind === 'group' ? 8 : 6} key={kind + 'ra'} /></div>
          </div>
          <button className="btn mt">Создать</button>
        </form>
      </Section>
    </div>
  );
}

/* ---------- главы ---------- */
export function ChaptersAdmin() {
  const { chapters, courses, run } = useApp();
  const [edit, setEdit] = useState(null);
  const blank = { course: courses[0]?.id, num: Math.max(0, ...chapters.map((c) => c.num)) + 1, title: '', words: [], extra: [], phrases: [], dialogue: [], homework: '' };
  const cur = edit === 'new' ? blank : chapters.find((c) => c.id === edit);

  async function save(e, stay) {
    e.preventDefault();
    const form = e.target.closest('form');
    if (stay && !form.reportValidity()) return;
    const d = Object.fromEntries(new FormData(form));
    let saved = null;
    const ok = await run(async () => {
      const ch = { course: await resolveCourse(d, courses), num: +d.num, title: d.title.trim(), words: parseLines(d.words), extra: parseLines(d.extra), phrases: parseLines(d.phrases), dialogue: parseLines(d.dialogue), homework: d.homework.trim() };
      if (cur.id) ch.id = cur.id;
      saved = await api.saveChapter(ch);
    }, stay ? 'Глава сохранена — теперь можно записать голос для слов' : 'Глава сохранена');
    if (ok) setEdit(stay && saved?.id ? saved.id : null);
  }
  return (
    <div className="page">
      <h1 className="h1">Главы и <Mark c="peach">материалы</Mark></h1>
      <p className="lead">Слова, фразы и диалог — по одной строке: <Ar className="inl-ar">كِتَابٌ</Ar> — книга</p>
      <Hint title="Как добавить новую главу — 4 шага">
        <ol>
          <li><b>Курс</b> — нажмите на нужный или «+ свой вариант» и впишите название (например, «Байна ядайк, часть 2»). Новый курс создастся сам.</li>
          <li><b>Номер и название</b> — номер определяет порядок: главы открываются ученицам по номерам кнопкой «Открыть следующую главу» в «Группах».</li>
          <li><b>Слова, фразы, диалог</b> — каждая строка: арабское <b>—</b> перевод. Можно вставить списком из Word, Google Docs или Telegram. Под полем сразу видно, как строки поняла платформа, а ошибки подсвечены.</li>
          <li><b>Сохраните</b> — и откройте «предпросмотр» под словами: у каждого слова появятся кнопки ▶ послушать, 🎙 записать свой голос, ⬆ загрузить файл.</li>
        </ol>
        <p>Из этих же слов сами собираются игры: карточки, тест, пары, пазл из букв; из фраз и диалога — «Собери фразу».</p>
        <p><b>Много глав сразу:</b> кнопка «⬆ Загрузить главы из файла» принимает файл .json (его может подготовить Claude по страницам учебника). Главы с тем же курсом и номером обновятся, новые добавятся.</p>
      </Hint>
      {cur ? (
        <form className="paper pad" onSubmit={save} key={edit}>
          <Tape c="butter" r={-2} />
          <h2 className="h2">{cur.id ? `Глава ${cur.num}: редактирование` : 'Новая глава'}</h2>
          <label htmlFor="c-course">Курс (учебник)</label>
          <CoursePicker id="c-course" defaultValue={cur.course} />
          <div className="grid2">
            <div><label htmlFor="c-num">Номер</label><input id="c-num" name="num" type="number" min="1" required defaultValue={cur.num} /></div>
            <div><label htmlFor="c-title">Название</label><input id="c-title" name="title" required defaultValue={cur.title} placeholder="Например: Моя семья" /></div>
          </div>
          <div className="grid2">
            <LinesField id="c-w" name="words" label="Новые слова" rows={8} defaultValue={cur.words} chapter={cur}
              tip="Главные слова урока: карточки на странице главы и все игры." example={'كِتَابٌ — книга\nقَلَمٌ — ручка\nبَيْتٌ — дом'} />
            <LinesField id="c-x" name="extra" label="Можно использовать" rows={8} defaultValue={cur.extra} chapter={cur}
              tip="Дополнительные слова: показываются отдельным списком и тоже попадают в игры." example={'جَمِيلٌ — красивый\nكَبِيرٌ — большой'} />
          </div>
          <LinesField id="c-p" name="phrases" label="Фразы" rows={5} defaultValue={cur.phrases} chapter={cur}
            tip="Для игры «Собери фразу» — в каждой фразе от 2 слов." example={'هٰذَا كِتَابٌ — Это книга\nأَيْنَ الْقَلَمُ؟ — Где ручка?'} />
          <LinesField id="c-d" name="dialogue" label="Диалог: реплика — перевод" rows={7} defaultValue={cur.dialogue} chapter={cur}
            tip="Реплики по очереди: 1-я строка — А, 2-я — Б, 3-я — снова А. Ученица может скрыть перевод и проверить себя." example={'مَا اسْمُكِ؟ — Как тебя зовут?\nاِسْمِي مَرْيَمُ — Меня зовут Марьям'} />
          <label htmlFor="c-h">Домашнее задание</label>
          <Tip>Общее задание главы для всех групп: ученица увидит его в главе и во вкладке «Домашка». Своё задание для одной группы — вместо этого или дополнительно — преподаватель даёт в «Группах» → «+ Дать задание».</Tip>
          <textarea id="c-h" name="homework" rows={3} defaultValue={cur.homework} placeholder="Например: выучить 10 слов, прочитать диалог вслух и записать голосовое" />
          <Hint title="Как добавить звук к словам">
            <p><b>Сразу, без загрузки:</b> у каждого слова кнопка 🔊 — читает голос браузера. На iPhone и Mac он обычно хороший, на некоторых Android — может отсутствовать.</p>
            <p><b>Своим голосом по словам (лучше всего):</b> сохраните главу, откройте «предпросмотр» под словами и нажмите 🎙 у слова — скажите слово и нажмите «стоп» (до 10 секунд). Или ⬆ — загрузить готовый файл mp3/m4a. Ученицы и в главе, и в играх услышат именно вашу запись.</p>
            <p><b>Одна общая запись на всю главу:</b> файл ниже — ученица послушает все слова подряд.</p>
          </Hint>
          {cur.id ? (
            <div className="audio-up">
              <span className="lbl">Общая аудиозапись главы (по желанию, mp3/m4a)</span>
              {cur.audio_url && <div className="row"><audio controls src={cur.audio_url} preload="none" /><Confirm onYes={() => run(() => api.deleteChapterAudio(cur.id), 'Озвучка удалена')}>Удалить</Confirm></div>}
              <input type="file" accept="audio/*" aria-label="Загрузить озвучку" onChange={(e) => { const f = e.target.files[0]; if (f) run(() => api.uploadChapterAudio(cur.id, f), 'Озвучка загружена'); }} />
            </div>
          ) : <p className="small mute">Общую запись и голос по словам можно добавить после сохранения главы.</p>}
          <div className="row mt">
            <button className="btn">Сохранить главу</button>
            {!cur.id && <button type="button" className="btn soft" onClick={(e) => save(e, true)}>Сохранить и записать голос</button>}
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Отмена</button>
            {cur.id && <Confirm onYes={async () => { if (await run(() => api.deleteChapter(cur.id), 'Глава удалена')) setEdit(null); }}>Удалить главу</Confirm>}
          </div>
        </form>
      ) : <div className="row"><button className="btn mb" onClick={() => setEdit('new')}>+ Добавить главу</button><ChapterImport /></div>}
      <div className="stack mt">
        {courses.map((co) => {
          const list = chapters.filter((c) => c.course === co.id);
          if (!list.length) return null;
          return (
            <Section key={co.id} title={co.title}>
              <div className="chips-list">
                {list.map((c) => (
                  <div key={c.id} className="chrow paper">
                    <span className="idx-num">{c.num}</span>
                    <div className="grow"><b>{c.title}</b><small className="mute"> · слов: {c.words?.length || 0} · реплик: {c.dialogue?.length || 0}</small></div>
                    <a className="btn ghost sm" href={`#ch-${c.id}`}>Как видит ученица</a>
                    <button className="btn soft sm" onClick={() => { setEdit(c.id); scrollTo(0, 0); }}>Изменить</button>
                  </div>
                ))}
              </div>
            </Section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- записи уроков ---------- */
export function Records() {
  const { recordings, groups, run } = useApp();
  return (
    <div className="page">
      <h1 className="h1">Записи <Mark c="sky">уроков</Mark></h1>
      <p className="lead">Ссылка на запись — YouTube «доступ по ссылке», Google Диск или Telegram. Ученицы увидят её в своей главе.</p>
      <Hint title="Как правильно добавить запись урока">
        <ol>
          <li><b>YouTube:</b> при загрузке выберите «Доступ по ссылке» (не «Открытый»), затем «Поделиться» → «Копировать».</li>
          <li><b>Google Диск:</b> правой кнопкой по файлу → «Открыть доступ» → «Все, у кого есть ссылка» → «Копировать ссылку».</li>
          <li><b>Telegram:</b> в закрытом канале нажмите на видео → «Копировать ссылку».</li>
          <li>Выберите группу и номер главы — запись появится у учениц этой группы на странице главы.</li>
        </ol>
      </Hint>
      <form className="paper pad" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); run(() => api.addRecording({ group: +d.group, chapter_num: +d.chapter_num, title: d.title.trim(), url: d.url.trim() }), 'Запись добавлена'); e.target.reset(); }}>
        <Tape c="sky" r={2} />
        <div className="grid3">
          <div><label htmlFor="r-g">Группа</label><select id="r-g" name="group" required>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label htmlFor="r-n">Глава №</label><input id="r-n" name="chapter_num" type="number" min="1" required defaultValue={groups[0]?.current || 1} /></div>
          <div><label htmlFor="r-t">Название</label><input id="r-t" name="title" placeholder="Урок 3 — моя семья" /></div>
        </div>
        <label htmlFor="r-u">Ссылка</label><input id="r-u" name="url" type="url" required placeholder="https://…" />
        <button className="btn mt">Добавить запись</button>
      </form>
      <Section title="Добавленные">
        {recordings.length ? <div className="paper list-paper">{recordings.map((r) => (
          <div className="srow" key={r.id}>
            <Sticker c="sky" r={-5} className="sm">гл. {r.chapter_num}</Sticker>
            <div className="srow-who"><b>{r.title || 'Запись урока'}</b><a className="small" href={r.url} target="_blank" rel="noopener noreferrer">{r.url}</a></div>
            <Hand className="srow-hw">{r.group_name} · {fmt(r.created_at)}</Hand>
            <Confirm onYes={() => run(() => api.deleteRecording(r.id), 'Удалено')} />
          </div>
        ))}</div> : <Empty>записей пока нет</Empty>}
      </Section>
    </div>
  );
}

/* ---------- курсы школы ---------- */
export function Catalog({ embedded }) {
  const { courses, run } = useApp();
  const [edit, setEdit] = useState(null);
  const cur = edit === 'new' ? { title: '', level: '', description: '', sort: courses.length + 1, show_in_catalog: true } : courses.find((c) => c.id === edit);
  async function save(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const c = { title: d.title.trim(), level: d.level.trim(), description: d.description.trim(), sort: +d.sort || 0, show_in_catalog: !!d.show };
    if (cur.id) c.id = cur.id;
    if (await run(() => api.saveCourse(c), 'Курс сохранён')) setEdit(null);
  }
  return (
    <div className={embedded ? '' : 'page'}>
      {!embedded && <h1 className="h1">Курсы <Mark c="lilac">школы</Mark></h1>}
      <p className="lead">Курсы — это и учебники для групп, и витрина во вкладке «Курсы школы» у учениц.</p>
      <Hint title="Что такое курс и где он виден">
        <p>Курс — это учебник: к нему привязаны главы и группы (например, «Байна ядайк, часть 1» и «…часть 2» — два разных курса со своими главами).</p>
        <p>Галочка «Показывать ученицам» выводит курс с описанием во вкладку «Курсы школы» — там ученицы могут оставить заявку. Без галочки курс работает только как учебник для групп.</p>
        <p>Переименовать курс можно кнопкой «Изменить» — главы и группы останутся на месте.</p>
      </Hint>
      {cur ? (
        <form className="paper pad form-narrow" onSubmit={save} key={edit}>
          <Tape c="lilac" r={-3} />
          <label htmlFor="k-t">Название</label><input id="k-t" name="title" required defaultValue={cur.title} placeholder="Арабский язык: Байна ядайк, часть 1" />
          <label htmlFor="k-l">Уровень</label><input id="k-l" name="level" defaultValue={cur.level} placeholder="Начальный / Средний / Любой" />
          <label htmlFor="k-d">Описание</label><textarea id="k-d" name="description" rows={3} defaultValue={cur.description} />
          <label htmlFor="k-s">Порядок</label><input id="k-s" name="sort" type="number" defaultValue={cur.sort} />
          <label className="check"><input type="checkbox" name="show" defaultChecked={cur.show_in_catalog} /> Показывать ученицам во вкладке «Курсы школы»</label>
          <div className="row mt"><button className="btn">Сохранить</button><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Отмена</button></div>
        </form>
      ) : <button className="btn mb" onClick={() => setEdit('new')}>+ Добавить курс</button>}
      <CourseCards courses={courses} actions={(c) => (
        <div className="row">
          <button className="btn soft sm" onClick={() => { setEdit(c.id); scrollTo(0, 0); }}>Изменить</button>
          <Confirm onYes={() => run(() => api.deleteCourse(c.id), 'Курс удалён')} />
          {!c.show_in_catalog && <Hand className="mute">скрыт</Hand>}
        </div>
      )} />
    </div>
  );
}
