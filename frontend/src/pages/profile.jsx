import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Hand, Mark, Section, Tape } from '../ui.jsx';

function TelegramCard() {
  const { run } = useApp();
  const [t, setT] = useState(null);
  const load = () => api.telegramLink().then(setT).catch(() => setT({ linked: false, url: '' }));
  useEffect(() => { load(); }, []);
  if (!t) return null;
  return (
    <div className="paper pad tg-card">
      <Tape c="sky" r={-2} />
      <h2 className="h2">Уведомления в Telegram</h2>
      <p className="mute">Проверенная домашка, напоминание «урок через час», новая запись урока и оплата — сразу в Telegram. Там же можно восстановить пароль.</p>
      {t.linked ? (
        <div className="row"><span className="stamp stamp-ok">подключено</span>
          <button className="btn ghost sm" onClick={() => run(() => api.telegramUnlink(), 'Telegram отключён').then(load)}>Отключить</button></div>
      ) : t.url ? (
        <div className="row">
          <a className="btn" href={t.url} target="_blank" rel="noopener noreferrer">Подключить Telegram</a>
          <button className="btn ghost sm" onClick={load}>Я нажала «Start» — проверить</button>
        </div>
      ) : <p className="small mute">Бот школы ещё не настроен — руководитель включит его в «Школа → Настройки».</p>}
    </div>
  );
}

export function Profile() {
  const { me, run } = useApp();
  async function save(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await run(() => api.updateMe({ full_name: d.full_name.trim(), phone: d.phone.trim() }), 'Сохранено');
  }
  async function pass(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (d.new !== d.new2) { await run(() => Promise.reject(new Error('новые пароли не совпадают'))); return; }
    if (await run(() => api.changePassword(d.old, d.new), 'Пароль изменён')) e.target.reset();
  }
  return (
    <div className="page">
      <h1 className="h1">Мой <Mark c="rose">профиль</Mark></h1>
      <p className="lead">Логин для входа: <b>{me.login}</b></p>
      <div className="grid2">
        <form className="paper pad" onSubmit={save}>
          <Tape c="butter" r={-2} />
          <h2 className="h2">Данные</h2>
          <label htmlFor="pf-n">Имя и фамилия</label><input id="pf-n" name="full_name" defaultValue={me.full_name} required />
          <label htmlFor="pf-p">Телефон / Telegram</label><input id="pf-p" name="phone" defaultValue={me.phone} />
          <button className="btn mt">Сохранить</button>
        </form>
        <form className="paper pad" onSubmit={pass}>
          <Tape c="rose" r={2} />
          <h2 className="h2">Сменить пароль</h2>
          <label htmlFor="pw-o">Текущий пароль</label><input id="pw-o" name="old" type="password" required autoComplete="current-password" />
          <label htmlFor="pw-n">Новый пароль</label><input id="pw-n" name="new" type="password" minLength={6} required autoComplete="new-password" />
          <label htmlFor="pw-2">Ещё раз</label><input id="pw-2" name="new2" type="password" minLength={6} required autoComplete="new-password" />
          <button className="btn mt">Сменить пароль</button>
        </form>
      </div>
      <Section title="Telegram"><TelegramCard /></Section>
      <p className="mt"><Hand className="mute">забыть пароль не страшно: на странице входа есть «Забыла пароль»</Hand></p>
    </div>
  );
}

export function ForgotPassword({ onBack }) {
  const [step, setStep] = useState(1);
  const [login, setLogin] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function request(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api.resetRequest(login.trim()); setMsg(r.detail); setStep(2); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  async function confirm(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const d = Object.fromEntries(new FormData(e.target));
    try { const r = await api.resetConfirm({ login: login.trim(), code: d.code.trim(), password: d.password }); setMsg(r.detail); setStep(3); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <div className="paper pad form">
      <Tape c="rose" r={-2} />
      <h2 className="h2">Восстановление пароля</h2>
      {step === 1 && <form onSubmit={request}>
        <p className="mute small">Код придёт в Telegram (если он подключён) или на почту.</p>
        <label htmlFor="fp-l">Email или логин</label><input id="fp-l" value={login} onChange={(e) => setLogin(e.target.value)} required autoComplete="username" />
        {err && <p className="err">{err}</p>}
        <div className="row mt"><button className="btn" disabled={busy}>Получить код</button><button type="button" className="btn ghost" onClick={onBack}>Назад</button></div>
      </form>}
      {step === 2 && <form onSubmit={confirm}>
        <p className="mute small">{msg}</p>
        <label htmlFor="fp-c">Код</label><input id="fp-c" name="code" inputMode="numeric" required autoComplete="one-time-code" />
        <label htmlFor="fp-p">Новый пароль</label><input id="fp-p" name="password" type="password" minLength={6} required autoComplete="new-password" />
        {err && <p className="err">{err}</p>}
        <div className="row mt"><button className="btn" disabled={busy}>Сменить пароль</button><button type="button" className="btn ghost" onClick={onBack}>Назад</button></div>
      </form>}
      {step === 3 && <><p>{msg}</p><button className="btn mt" onClick={onBack}>Войти</button></>}
    </div>
  );
}
