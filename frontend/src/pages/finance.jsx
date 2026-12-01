import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { CoursePicker, resolveCourse } from './editor.jsx';
import { Empty, Hand, Mark, Pin, Section, Sticker, Tape } from '../ui.jsx';
import { Confirm } from './teacher.jsx';

const today = () => new Date().toISOString().slice(0, 10);
const thisMonth = () => today().slice(0, 7);
const shiftMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(' г.', ''); };
const short = (d) => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
export const useMoney = () => {
  const { config } = useApp();
  return (n) => `${Number(n || 0).toLocaleString('ru-RU')} ${config.currency || '₽'}`;
};
const payState = (i) => (i.left === 0 ? ['ok', 'оплачено'] : i.paid > 0 ? ['part', 'частично'] : ['no', 'не оплачено']);
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);

function MonthPicker({ value, onChange }) {
  return (
    <div className="monthpick" role="group" aria-label="Месяц">
      <button className="btn ghost sm" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Предыдущий месяц">‹</button>
      <b>{monthLabel(value)}</b>
      <button className="btn ghost sm" onClick={() => onChange(shiftMonth(value, 1))} aria-label="Следующий месяц">›</button>
      {value !== thisMonth() && <button className="link" onClick={() => onChange(thisMonth())}>этот месяц</button>}
    </div>
  );
}

function Crumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Навигация">
      {items.map(([label, fn], k) => (
        <span key={k}>{fn ? <button className="link" onClick={fn}>{label}</button> : <b>{label}</b>}{k < items.length - 1 && <span aria-hidden="true"> › </span>}</span>
      ))}
    </nav>
  );
}

function Ledger3({ due, paid, left, labels = ['Должны', 'Внесли', 'Осталось'] }) {
  const money = useMoney();
  return (
    <div className="ledger3">
      <div><small>{labels[0]}</small><b>{money(due)}</b></div>
      <div><small>{labels[1]}</small><b>{money(paid)}</b></div>
      <div className={left ? 'due' : 'ok'}><small>{labels[2]}</small><b>{money(left)}</b></div>
    </div>
  );
}

/* ================= Оплата учениц (руководитель) ================= */
function ChargeRow({ c, onChange }) {
  const { run } = useApp();
  const money = useMoney();
  const [open, setOpen] = useState(null);
  const [cls, label] = payState(c);
  const act = async (fn, msg) => { if (await run(fn, msg)) { setOpen(null); onChange(); } };
  return (
    <div className={`ledger-row st-${cls}`}>
      <div className="lr-main">
        <div className="lr-who"><b>{c.student_name}</b>{!c.in_group && <small className="mute">уже не в группе</small>}</div>
        <span className="lr-num" data-l="Сумма">{money(c.amount)}</span>
        <span className="lr-num" data-l="Внесено">{money(c.paid)}</span>
        <span className={`lr-num lr-left ${c.left ? 'due' : ''}`} data-l="Осталось">{money(c.left)}</span>
        <span className={`paystate ps-${cls}`}>{label}</span>
        <div className="row lr-act">
          {c.left > 0 && <button className="btn sm" onClick={() => setOpen(open === 'pay' ? null : 'pay')}>+ Оплата</button>}
          <button className="btn ghost sm" onClick={() => setOpen(open === 'more' ? null : 'more')} aria-expanded={open === 'more'}>{open === 'more' ? 'Скрыть' : 'Ещё'}</button>
        </div>
      </div>
      {open === 'pay' && (
        <form className="lr-form" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); act(() => api.pay({ charge: c.id, amount: +d.amount, paid_at: d.paid_at, note: d.note.trim() }), `Внесено ${money(+d.amount)}`); }}>
          <div><label htmlFor={`pa-${c.id}`}>Сколько внесла</label><input id={`pa-${c.id}`} name="amount" type="number" min="1" defaultValue={c.left} required /></div>
          <div><label htmlFor={`pd-${c.id}`}>Дата</label><input id={`pd-${c.id}`} name="paid_at" type="date" defaultValue={today()} required /></div>
          <div className="grow2"><label htmlFor={`pn-${c.id}`}>Комментарий</label><input id={`pn-${c.id}`} name="note" placeholder="Например: перевод на карту" /></div>
          <button className="btn">Сохранить</button>
        </form>
      )}
      {open === 'more' && (
        <div className="lr-more">
          {c.payments.length ? (
            <ul className="history">{c.payments.map((p) => (
              <li key={p.id}><span className="h-date">{short(p.paid_at)}</span><span className="grow">{money(p.amount)}{p.note && ` · ${p.note}`}</span>
                <Confirm onYes={() => act(() => api.deletePayment(p.id), 'Оплата удалена')}>Удалить</Confirm></li>
            ))}</ul>
          ) : <p className="mute small">Оплат ещё не было.</p>}
          <form className="row mt" onSubmit={(e) => { e.preventDefault(); act(() => api.setChargeAmount(c.id, +e.target.elements.amt.value), 'Сумма изменена'); }}>
            <label htmlFor={`ia-${c.id}`} className="inline">Сумма для этой ученицы (скидка):</label>
            <input id={`ia-${c.id}`} name="amt" type="number" min="0" defaultValue={c.amount} className="auto-w" />
            <button className="btn ghost sm">Изменить</button>
            <Confirm onYes={() => act(() => api.deleteCharge(c.id), 'Начисление удалено')}>Удалить начисление</Confirm>
          </form>
        </div>
      )}
    </div>
  );
}

function GroupPay({ g, teacherName, period, onChange }) {
  const { run } = useApp();
  const money = useMoney();
  const [price, setPrice] = useState(g.price || '');
  const [schedule, setSchedule] = useState(g.schedule || '');
  return (
    <div className="paper pad ledger">
      <Tape c="butter" r={-2} />
      <div className="group-head">
        <div>
          <Hand className="comment-k">{g.kind === 'individual' ? 'индивидуально' : 'группа'} · {monthLabel(period)}</Hand>
          <h2 className="h2">{g.name}</h2>
          <p className="mute small">{g.schedule || 'время не указано'} · устаза: <b>{teacherName}</b> · {g.members} {plural(g.members, 'ученица', 'ученицы', 'учениц')}</p>
        </div>
        <form className="settings-mini" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.saveGroup({ id: g.id, price: +price || 0, schedule: schedule.trim() }), 'Сохранено')) onChange(); }}>
          <div><label htmlFor={`gp-${g.id}`}>Цена для ученицы в месяц</label><input id={`gp-${g.id}`} type="number" min="0" step="100" value={price} onChange={(e) => setPrice(e.target.value)} className="price-in" /></div>
          <div><label htmlFor={`gs-${g.id}`}>Время занятий</label><input id={`gs-${g.id}`} value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="Пн, Ср, Пт · 9:00" /></div>
          <button className="btn ghost sm" disabled={+price === g.price && schedule === (g.schedule || '')}>Сохранить</button>
        </form>
      </div>
      <p className="formula">
        {g.price ? <>{g.members} × {money(g.price)} = <b>{money(g.members * g.price)}</b> <Hand className="mute">в месяц</Hand></> : <Hand className="mute">укажите цену — начисления ученицам появятся сами</Hand>}
      </p>
      {g.charges.length ? <div className="ledger-list">{g.charges.map((c) => <ChargeRow key={c.id} c={c} onChange={onChange} />)}</div> : <Empty>за этот месяц начислений нет</Empty>}
      <Ledger3 due={g.due} paid={g.paid} left={g.left} />
    </div>
  );
}

function NewGroupForm({ teacherId, onDone }) {
  const { courses, run } = useApp();
  const [kind, setKind] = useState('group');
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const body = { name: d.name.trim(), kind, schedule: d.schedule.trim(), price: +d.price || 0, teacher_rate: +d.teacher_rate || 0,
      teacher_rate_type: d.teacher_rate_type, current: 1, unlocked: 1, package_size: kind === 'group' ? 12 : 8, remind_after: kind === 'group' ? 8 : 6 };
    if (teacherId) body.teacher = teacherId;
    if (await run(async () => { body.course = await resolveCourse(d, courses); await api.saveGroup(body); }, 'Группа добавлена — ссылка-приглашение во вкладке «Группы»')) onDone();
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="sage" r={-2} />
      <h2 className="h2">Новая группа или индивидуальная ученица</h2>
      <div className="seg mb">
        <button type="button" className={kind === 'group' ? 'on' : ''} onClick={() => setKind('group')}>Группа</button>
        <button type="button" className={kind === 'individual' ? 'on' : ''} onClick={() => setKind('individual')}>Индивидуально</button>
      </div>
      <label htmlFor="ng-c">Курс</label>
      <CoursePicker id="ng-c" />
      <div className="grid2">
        <div><label htmlFor="ng-n">Название</label><input id="ng-n" name="name" required placeholder={kind === 'group' ? 'Группа «Нур» — утро' : 'Индивидуально — имя'} /></div>
        <div><label htmlFor="ng-s">Время занятий</label><input id="ng-s" name="schedule" placeholder="Пн, Ср, Пт · 9:00" /></div>
        <div><label htmlFor="ng-p">Цена для ученицы в месяц</label><input id="ng-p" name="price" type="number" min="0" step="100" defaultValue={kind === 'group' ? 3000 : 6000} key={kind} /></div>
        <div><label htmlFor="ng-r">Оплата преподавателю</label><input id="ng-r" name="teacher_rate" type="number" min="0" step="100" defaultValue={0} /></div>
        <div><label htmlFor="ng-rt">Как считать</label><select id="ng-rt" name="teacher_rate_type"><option value="lesson">за каждый урок</option><option value="month">фиксированно в месяц</option></select></div>
      </div>
      <div className="row mt"><button className="btn">Добавить</button><button type="button" className="btn ghost" onClick={onDone}>Отмена</button></div>
    </form>
  );
}

export function StudentFinance() {
  const money = useMoney();
  const [period, setPeriod] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [tid, setTid] = useState(null);
  const [gid, setGid] = useState(null);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const reload = () => api.financeStudents(period).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { reload(); }, [period]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="page"><Empty>{err}</Empty></div>;
  if (!data) return <div className="page"><Hand className="loading">считаю…</Hand></div>;
  const teacher = data.teachers.find((t) => t.id === tid);
  const group = teacher?.groups.find((g) => g.id === gid);
  const t = data.total;
  const top = () => { setTid(null); setGid(null); setAdding(false); };

  return (
    <div className="page">
      <h1 className="h1">Оплата <Mark c="sage">учениц</Mark></h1>
      <p className="lead">Видят только руководитель и сама ученица. Преподаватели этот раздел не видят.</p>
      <div className="row between mb"><MonthPicker value={period} onChange={setPeriod} /></div>

      {!teacher && <>
        <div className="stickers mb">
          <Sticker c="butter" r={-5} className="money"><b>{money(t.due)}</b>должны за месяц</Sticker>
          <Sticker c="sage" r={4} className="money"><b>{money(t.paid)}</b>внесли</Sticker>
          <Sticker c="rose" r={-3} className="money"><b>{money(t.left)}</b>осталось</Sticker>
          {t.old_debts > 0 && <Sticker c="lilac" r={5} className="money"><b>{money(t.old_debts)}</b>долги прошлых месяцев</Sticker>}
        </div>
        <Section title="Преподаватели" note="нажмите, чтобы увидеть группы">
          <div className="cards2">
            {data.teachers.map((x, i) => (
              <button key={x.id} className="paper pad pick-card" onClick={() => setTid(x.id)}>
                <Tape c={['rose', 'sage', 'sky', 'butter'][i % 4]} r={i % 2 ? 3 : -3} />
                <span className="row"><span className="avatar lg">{x.name.slice(0, 1)}</span><span className="grow"><b className="pc-title">{x.name}</b><small className="mute">{x.groups.filter((g) => g.kind === 'group').length} гр. · {x.groups.filter((g) => g.kind === 'individual').length} индив.</small></span></span>
                <Ledger3 due={x.due} paid={x.paid} left={x.left} />
              </button>
            ))}
          </div>
        </Section>
      </>}

      {teacher && !group && <>
        <Crumbs items={[['Все преподаватели', top], [teacher.name]]} />
        {[['group', 'Группы'], ['individual', 'Индивидуальные']].map(([k, title]) => {
          const gs = teacher.groups.filter((g) => g.kind === k);
          return (
            <Section key={k} title={title} note={`${gs.length}`}>
              {gs.length ? <div className="cards2">{gs.map((g, i) => (
                <button key={g.id} className="paper pad pick-card" onClick={() => setGid(g.id)}>
                  <Tape c={['sky', 'butter', 'sage', 'rose'][i % 4]} r={i % 2 ? 2 : -2} />
                  <b className="pc-title">{g.name}</b>
                  <small className="mute">{g.schedule || 'время не указано'} · {g.members} {plural(g.members, 'ученица', 'ученицы', 'учениц')} · по {money(g.price)}</small>
                  <span className="pc-count">{g.charges.length ? `оплатили ${g.paid_count} из ${g.charges.length}` : 'начислений нет'}</span>
                  <Ledger3 due={g.due} paid={g.paid} left={g.left} />
                </button>
              ))}</div> : <Empty>{k === 'group' ? 'групп нет' : 'индивидуальных нет'}</Empty>}
            </Section>
          );
        })}
        <div className="mt">{adding ? <NewGroupForm teacherId={teacher.id || null} onDone={() => { setAdding(false); reload(); }} /> : <button className="btn" onClick={() => setAdding(true)}>+ Добавить группу или индивидуальную</button>}</div>
        <div className="grand paper"><Pin c="terra" /><Hand className="comment-k">итого у {teacher.name} за {monthLabel(period)}</Hand><Ledger3 due={teacher.due} paid={teacher.paid} left={teacher.left} /></div>
      </>}

      {group && <>
        <Crumbs items={[['Все преподаватели', top], [teacher.name, () => setGid(null)], [group.name]]} />
        <GroupPay key={group.id + period} g={group} teacherName={teacher.name} period={period} onChange={reload} />
      </>}

      {!teacher && <div className="grand paper"><Pin c="terra" /><Hand className="comment-k">общая сумма за {monthLabel(period)}</Hand><Ledger3 due={t.due} paid={t.paid} left={t.left} /></div>}
    </div>
  );
}

/* ================= Оплата преподавателям ================= */
function SalaryDetail({ teacherId, period, setPeriod, canPay, onBack }) {
  const { run } = useApp();
  const money = useMoney();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [editRate, setEditRate] = useState(null);
  const load = () => api.salary(teacherId, period).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [teacherId, period]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <Empty>{err}</Empty>;
  if (!d) return <Hand className="loading">считаю…</Hand>;
  const act = async (fn, msg) => { if (await run(fn, msg)) { setEditRate(null); load(); } };
  return (
    <>
      {onBack && <Crumbs items={[['Все преподаватели', onBack], [d.name]]} />}
      <div className="row between mb"><MonthPicker value={period} onChange={setPeriod} /></div>
      <div className="paper pad ledger">
        <Tape c="lilac" r={-2} />
        <Hand className="comment-k">{monthLabel(period)}</Hand>
        <h2 className="h2">{d.name}</h2>
        <div className="sal-list">
          <div className="sal-row head"><span>Группа</span><span>Как считается</span><span>Сумма</span></div>
          {d.groups.map((g) => (
            <div key={g.group} className="sal-row">
              <div><b>{g.name}</b><small className="mute">{g.kind === 'individual' ? 'индивидуально' : 'группа'}{g.schedule && ` · ${g.schedule}`}</small></div>
              <div data-l="Как считается">
                {editRate === g.group ? (
                  <form className="row" onSubmit={(e) => { e.preventDefault(); const f = e.target.elements; act(() => api.saveGroup({ id: g.group, teacher_rate: +f.rate.value || 0, teacher_rate_type: f.type.value }), 'Ставка изменена'); }}>
                    <input name="rate" type="number" min="0" step="100" defaultValue={g.rate} className="price-in" aria-label="Ставка" />
                    <select name="type" defaultValue={g.rate_type} className="auto" aria-label="Как считать"><option value="lesson">за урок</option><option value="month">в месяц</option></select>
                    <button className="btn sm">OK</button>
                  </form>
                ) : (
                  <span>{g.rate_type === 'month' ? `${money(g.rate)} в месяц` : `${money(g.rate)} за урок × ${g.lessons} ${plural(g.lessons, 'урок', 'урока', 'уроков')}`}
                    {canPay && <button className="link" onClick={() => setEditRate(g.group)}>изменить</button>}</span>
                )}
              </div>
              <b className="lr-num" data-l="Сумма">{money(g.earned)}</b>
            </div>
          ))}
          {!d.groups.length && <Empty>групп нет</Empty>}
        </div>
        <Ledger3 due={d.earned} paid={d.paid} left={d.left} labels={['Должны за месяц', 'Внесли', 'Осталось']} />
        {d.debt_all > d.left && <p className="small mute">С учётом прошлых месяцев школа должна всего: <b>{money(d.debt_all)}</b></p>}

        <h3 className="sub-h">Оплаты преподавателю</h3>
        {d.payouts.length ? (
          <ul className="history">{d.payouts.map((p) => (
            <li key={p.id}><span className="h-date">{short(p.paid_at)}</span><span className="grow">{money(p.amount)}{p.note && ` · ${p.note}`}</span>
              {canPay && <Confirm onYes={() => act(() => api.deletePayout(p.id), 'Удалено')}>Удалить</Confirm>}</li>
          ))}</ul>
        ) : <p className="mute small">За этот месяц оплат ещё не было.</p>}
        {canPay && d.left > 0 && (
          <form className="lr-form" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); act(() => api.payout({ teacher: d.teacher, period, amount: +f.amount, paid_at: f.paid_at, note: f.note.trim() }), `Оплата ${money(+f.amount)} записана`); }}>
            <div><label htmlFor="po-a">Сделали оплату</label><input id="po-a" name="amount" type="number" min="1" defaultValue={d.left} required /></div>
            <div><label htmlFor="po-d">Дата</label><input id="po-d" name="paid_at" type="date" defaultValue={today()} required /></div>
            <div className="grow2"><label htmlFor="po-n">Комментарий</label><input id="po-n" name="note" placeholder="Например: перевод на карту" /></div>
            <button className="btn">Записать</button>
          </form>
        )}
      </div>
    </>
  );
}

export function TeacherPayments() {
  const money = useMoney();
  const [period, setPeriod] = useState(thisMonth());
  const [list, setList] = useState(null);
  const [tid, setTid] = useState(null);
  useEffect(() => { if (!tid) api.salaryList(period).then(setList); }, [period, tid]);
  return (
    <div className="page">
      <h1 className="h1">Оплата <Mark c="lilac">преподавателям</Mark></h1>
      <p className="lead">Сколько школа должна каждому преподавателю за его группы. Видят руководитель и сам преподаватель.</p>
      {tid ? <SalaryDetail teacherId={tid} period={period} setPeriod={setPeriod} canPay onBack={() => setTid(null)} /> : !list ? <Hand className="loading">считаю…</Hand> : <>
        <div className="row between mb"><MonthPicker value={period} onChange={setPeriod} /></div>
        <div className="stickers mb">
          <Sticker c="butter" r={-5} className="money"><b>{money(list.total.earned)}</b>должны за месяц</Sticker>
          <Sticker c="sage" r={4} className="money"><b>{money(list.total.paid)}</b>внесли</Sticker>
          <Sticker c="rose" r={-3} className="money"><b>{money(list.total.left)}</b>осталось</Sticker>
        </div>
        <div className="cards2">
          {list.teachers.map((x, i) => (
            <button key={x.id} className="paper pad pick-card" onClick={() => setTid(x.id)}>
              <Tape c={['lilac', 'butter', 'sage', 'rose'][i % 4]} r={i % 2 ? 3 : -3} />
              <span className="row"><span className="avatar lg">{x.name.slice(0, 1)}</span><span className="grow"><b className="pc-title">{x.name}</b><small className="mute">{x.groups} {plural(x.groups, 'группа', 'группы', 'групп')}{x.debt_all > x.left ? ` · всего долг ${money(x.debt_all)}` : ''}</small></span></span>
              <Ledger3 due={x.earned} paid={x.paid} left={x.left} />
            </button>
          ))}
        </div>
        {!list.teachers.length && <Empty>преподавателей пока нет</Empty>}
      </>}
    </div>
  );
}

export function MySalary() {
  const [period, setPeriod] = useState(thisMonth());
  return (
    <div className="page">
      <h1 className="h1">Моя <Mark c="lilac">оплата</Mark></h1>
      <p className="lead">Сколько школа должна вам за каждую группу и сколько уже выплачено. Этот раздел видите только вы и руководитель.</p>
      <SalaryDetail teacherId="me" period={period} setPeriod={setPeriod} canPay={false} />
    </div>
  );
}

/* ================= Ученица ================= */
export function MyPayments() {
  const { me, config } = useApp();
  const money = useMoney();
  const b = me.billing || { charges: [], left: 0 };
  return (
    <div className="page">
      <h1 className="h1">Моя <Mark c="sage">оплата</Mark></h1>
      <p className="lead">Оплату принимает администратор — после оплаты здесь появится отметка.</p>
      {b.left > 0 && (
        <div className="row mb"><Sticker c="rose" r={-4} className="money"><b>{money(b.left)}</b>к оплате</Sticker>
          <a className="btn" href={config.contact_url} target="_blank" rel="noopener noreferrer">Написать администратору</a></div>
      )}
      {b.charges.length ? (
        <div className="months">
          {b.charges.map((c) => {
            const [cls, label] = payState(c);
            return (
              <div key={c.id} className={`month-row st-${cls}`}>
                <div><b className="pc-title">{monthLabel(c.period)}</b><small className="mute">{c.group_name}</small></div>
                {c.left > 0 && <span className="lr-left due">осталось {money(c.left)}</span>}
                <span className={`stamp ${cls === 'ok' ? 'stamp-ok' : cls === 'part' ? 'stamp-wait' : 'stamp-warn'}`}>{label}</span>
              </div>
            );
          })}
        </div>
      ) : <Empty>пока нечего оплачивать</Empty>}
    </div>
  );
}
