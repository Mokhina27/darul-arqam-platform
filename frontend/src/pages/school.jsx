import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Empty, Hand, Mark, Section, Sticker, Tape } from '../ui.jsx';
import { fmt } from '../utils.js';
import { monthLabel, useMoney } from './finance.jsx';
import { Catalog, Confirm } from './teacher.jsx';
import { Hint, Tip } from './editor.jsx';
import { nav } from './student.jsx';

function Reports() {
  const money = useMoney();
  const { toast } = useApp();
  const [year, setYear] = useState(new Date().getFullYear());
  const [r, setR] = useState(null);
  useEffect(() => { setR(null); api.reports(year).then(setR); }, [year]);
  const max = r ? Math.max(1, ...r.months.map((m) => Math.max(m.received, m.paid_out))) : 1;
  return (
    <>
      <div className="row between mb">
        <div className="monthpick"><button className="btn ghost sm" onClick={() => setYear(year - 1)} aria-label="Предыдущий год">‹</button><b>{year}</b><button className="btn ghost sm" onClick={() => setYear(year + 1)} aria-label="Следующий год">›</button></div>
        <button className="btn soft" onClick={() => api.reportsCsv(year).catch((e) => toast(e.message))}>Скачать для Excel</button>
      </div>
      {!r ? <Hand className="loading">считаю…</Hand> : <>
        <div className="stickers mb">
          <Sticker c="butter" r={-5} className="money"><b>{money(r.total.received)}</b>получено от учениц</Sticker>
          <Sticker c="lilac" r={4} className="money"><b>{money(r.total.paid_out)}</b>выплачено преподавателям</Sticker>
          <Sticker c="sage" r={-3} className="money"><b>{money(r.total.net)}</b>остаётся школе</Sticker>
        </div>
        <div className="paper pad">
          <Tape c="sage" r={-2} />
          <div className="rep-legend"><span className="lg-in">получено</span><span className="lg-out">выплачено</span></div>
          <div className="report">
            <div className="rep-row head"><span>Месяц</span><span>Учениц</span><span>Начислено</span><span>Получено</span><span>Выплачено</span><span>Остаток</span></div>
            {r.months.map((m) => (
              <div key={m.month} className={`rep-row ${m.charged || m.received || m.paid_out ? '' : 'empty-row'}`}>
                <b className="cap1">{monthLabel(m.month)}</b>
                <span data-l="Учениц">{m.students}</span>
                <span data-l="Начислено">{money(m.charged)}</span>
                <span data-l="Получено"><i className="bar in" style={{ width: `${(m.received / max) * 100}%` }} />{money(m.received)}</span>
                <span data-l="Выплачено"><i className="bar out" style={{ width: `${(m.paid_out / max) * 100}%` }} />{money(m.paid_out)}</span>
                <b data-l="Остаток" className={m.net < 0 ? 'due' : ''}>{money(m.net)}</b>
              </div>
            ))}
          </div>
        </div>
      </>}
    </>
  );
}

function Applications() {
  const { run } = useApp();
  const [list, setList] = useState(null);
  const load = () => api.applications().then(setList);
  useEffect(() => { load(); }, []);
  if (!list) return <Hand className="loading">загружаю…</Hand>;
  const act = (fn, msg) => run(fn, msg).then(load);
  return list.length ? (
    <div className="paper list-paper">
      <Tape c="rose" r={-2} />
      {list.map((a) => (
        <div key={a.id} className={`srow app-row ${a.status}`}>
          <span className="avatar">{a.full_name.slice(0, 1)}</span>
          <div className="srow-who"><b>{a.full_name}</b><small className="mute">{a.phone} · {fmt(a.created_at)}</small>{a.comment && <small>«{a.comment}»</small>}</div>
          <Hand className="srow-hw">{a.course_title || 'курс не выбран'}</Hand>
          <div className="row srow-act">
            {a.status === 'new' ? <button className="btn sm" onClick={() => act(() => api.setApplication(a.id, 'done'), 'Отмечено как обработанная')}>Обработана</button>
              : <span className="stamp stamp-ok">обработана</span>}
            <Confirm onYes={() => act(() => api.deleteApplication(a.id), 'Удалено')} />
          </div>
        </div>
      ))}
    </div>
  ) : <Empty>заявок пока нет</Empty>;
}

const AI_PROVIDERS = [
  ['gemini', 'Gemini (Google) — бесплатно', 'бесплатный дневной лимит, карта не нужна; ключ — за 2 минуты'],
  ['claude', 'Claude (Anthropic) — платно', 'оплата по факту, несколько центов за проверку, без дневного лимита'],
];
const AI_MODES = [
  ['manual', 'По кнопке', 'преподаватель сам нажимает «Проверить ИИ» в «Проверке»'],
  ['auto', 'Сразу после сдачи', 'ИИ проверяет фото и текст за минуту; замечания видит только преподаватель'],
  ['auto_student', 'Сразу — ученица видит ошибки', 'ученица через минуту видит замечания ИИ, а оценку ставит преподаватель'],
];

function Settings() {
  const { run, toast } = useApp();
  const [s, setS] = useState(null);
  const [testing, setTesting] = useState(false);
  const [prov, setProv] = useState('gemini');
  useEffect(() => { api.settings().then((x) => { setS(x); setProv(x.ai_provider || 'gemini'); }); }, []);
  if (!s) return <Hand className="loading">загружаю…</Hand>;
  async function save(e) {
    e.preventDefault();
    const { ai_key_new: key = '', ...d } = Object.fromEntries(new FormData(e.target));
    const body = { ...d, week_words_count: +d.week_words_count, week_words_days: +d.week_words_days };
    if (key.trim()) body[prov === 'gemini' ? 'gemini_key' : 'ai_key'] = key.trim();
    if (await run(async () => setS(await api.saveSettings(body)), key.trim() ? 'Настройки и ключ сохранены — нажмите «Проверить ключ»' : 'Настройки сохранены')) e.target.elements.ai_key_new.value = '';
  }
  async function test() {
    setTesting(true);
    try { await api.aiTest(); toast('Ключ работает ✓ ИИ-проверка включена'); } catch (err) { toast(err.message); }
    setTesting(false);
  }
  return (
    <form className="paper pad form-narrow" onSubmit={save}>
      <Tape c="butter" r={-2} />
      <label htmlFor="ss-n">Название школы</label><input id="ss-n" name="school_name" defaultValue={s.school_name} />
      <label htmlFor="ss-c">Ссылка на администратора (Telegram, WhatsApp)</label><input id="ss-c" name="contact_url" type="url" defaultValue={s.contact_url} placeholder="https://t.me/…" />
      <label htmlFor="ss-cur">Валюта</label><input id="ss-cur" name="currency" defaultValue={s.currency} className="auto-w" />
      <label htmlFor="ss-b">Имя Telegram-бота школы (без @)</label><input id="ss-b" name="bot_username" defaultValue={s.bot_username} placeholder="darul_arqam_bot" />
      <h3 className="sub-h">Арабский шрифт</h3>
      <div className="font-preview">
        {[['scheherazade', 'Scheherazade New', "'Scheherazade New', serif"], ['amiri', 'Amiri', 'Amiri, serif']].map(([k, label, ff]) => (
          <label key={k} className="font-opt">
            <input type="radio" name="arabic_font" value={k} defaultChecked={(s.arabic_font || 'scheherazade') === k}
              onChange={() => { document.documentElement.dataset.arfont = k; }} />
            <span className="ar" style={{ fontFamily: ff }}>كِتَابٌ جَمِيلٌ</span>
            {label}
          </label>
        ))}
      </div>
      <h3 className="sub-h">Слова недели на главной у учениц</h3>
      <div className="grid2">
        <div><label htmlFor="ss-wc">Сколько слов показывать</label><select id="ss-wc" name="week_words_count" defaultValue={s.week_words_count}>{[3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
        <div><label htmlFor="ss-wd">Обновлять каждые</label><select id="ss-wd" name="week_words_days" defaultValue={s.week_words_days}>{[3, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{n} дней</option>)}</select></div>
      </div>
      <p className="small mute">Слова подбираются сами из главы, которую группа проходит сейчас, — у каждой группы свои.</p>

      <h3 className="sub-h">ИИ-проверка домашки (фото, PDF и текст)</h3>
      <p className="small mute">Один ключ на всю школу: преподаватели ничего не регистрируют и не платят, их проверки идут через этот ключ.</p>
      <label>Какой ИИ проверяет</label>
      <div className="ai-modes">
        {AI_PROVIDERS.map(([k, t, d]) => (
          <label key={k} className="ai-mode">
            <input type="radio" name="ai_provider" value={k} checked={prov === k} onChange={() => setProv(k)} />
            <span><b>{t}</b><small>{d}</small></span>
          </label>
        ))}
      </div>
      {(() => {
        const set = prov === 'gemini' ? s.gemini_key_set : s.ai_key_set;
        const tail = prov === 'gemini' ? s.gemini_key_tail : s.ai_key_tail;
        const server = prov === 'gemini' ? s.gemini_from_server : s.ai_from_server;
        const field = prov === 'gemini' ? 'gemini_key' : 'ai_key';
        return (
          <>
            <div className={`ai-status ${set || server ? 'on' : ''}`}>
              {set ? <>{prov === 'gemini' ? 'Gemini' : 'Claude'} подключён ✓ <span className="mute">ключ …{tail}</span></> : server ? 'Подключён ✓ (ключ задан на сервере)' : `${prov === 'gemini' ? 'Gemini' : 'Claude'} пока не подключён`}
            </div>
            {prov === 'gemini' ? (
              <Hint title="Как получить бесплатный ключ Gemini — 2 минуты">
                <ol>
                  <li>Откройте <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> и войдите своим Google-аккаунтом (Gmail).</li>
                  <li>Нажмите <b>Create API key</b> (Создать ключ). Карта не нужна.</li>
                  <li>Скопируйте ключ — он начинается с <code>AIza</code>.</li>
                  <li>Вставьте его в поле ниже, нажмите «Сохранить», затем «Проверить ключ».</li>
                </ol>
                <p>Бесплатно в пределах дневного лимита Google: для школы обычно хватает. Если лимит закончится, ИИ напишет об этом, и на следующий день всё снова заработает. На бесплатном тарифе Google может использовать присланные данные для улучшения своих продуктов.</p>
              </Hint>
            ) : (
              <Hint title="Как подключить Claude — 5 минут">
                <ol>
                  <li>Откройте <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer">console.anthropic.com</a> и зарегистрируйтесь.</li>
                  <li>В разделе <b>Billing</b> пополните баланс картой Visa или Mastercard. Деньги списываются по факту: проверка одной домашки с фото — несколько центов.</li>
                  <li>В разделе <b>API Keys</b> нажмите <b>Create Key</b> и скопируйте ключ (начинается с <code>sk-ant-</code>).</li>
                  <li>Вставьте его ниже, нажмите «Сохранить», затем «Проверить ключ».</li>
                </ol>
              </Hint>
            )}
            <label htmlFor="ss-ai">{set ? 'Заменить ключ' : prov === 'gemini' ? 'Ключ Gemini' : 'Ключ Claude'}</label>
            <input id="ss-ai" name="ai_key_new" key={prov} type="password" autoComplete="off" placeholder={set ? 'оставьте пустым, чтобы не менять' : prov === 'gemini' ? 'AIza…' : 'sk-ant-…'} />
            <div className="row">
              <button type="button" className="btn soft sm" onClick={test} disabled={testing || !(set || server) || prov !== s.ai_provider}>{testing ? 'Проверяю…' : 'Проверить ключ'}</button>
              {set && <Confirm onYes={() => run(async () => setS(await api.saveSettings({ [field]: '' })), 'Ключ удалён')}>Удалить ключ</Confirm>}
            </div>
            {prov !== s.ai_provider && <Tip>Нажмите «Сохранить» внизу, чтобы переключиться на {prov === 'gemini' ? 'Gemini' : 'Claude'}.</Tip>}
          </>
        );
      })()}
      <p className="small mute">ИИ читает текст, фото тетради и PDF, сверяет с заданием и словами главы и пишет ошибки: ✕ как было → ✓ как правильно. Голосовые и видео он не слушает — их проверяет преподаватель.</p>
      <label className="mt">Когда ИИ проверяет домашку</label>
      <div className="ai-modes">
        {AI_MODES.map(([k, t, d]) => (
          <label key={k} className="ai-mode">
            <input type="radio" name="ai_mode" value={k} defaultChecked={(s.ai_mode || 'manual') === k} />
            <span><b>{t}</b><small>{d}</small></span>
          </label>
        ))}
      </div>
      <button className="btn mt">Сохранить</button>
    </form>
  );
}

export function School() {
  const [tab, setTab] = useState(() => { const t = nav.schoolTab; nav.schoolTab = null; return t || 'reports'; });
  const tabs = [['reports', 'Отчёты'], ['apps', 'Заявки'], ['catalog', 'Курсы'], ['settings', 'Настройки']];
  return (
    <div className="page">
      <h1 className="h1">Школа <Mark c="butter">Darul Arqam</Mark></h1>
      <div className="seg big mb">{tabs.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'reports' && <Section title="Доходы и выплаты по месяцам"><Reports /></Section>}
      {tab === 'apps' && <Section title="Заявки на курсы" note="ученицы оставляют их во вкладке «Курсы школы»"><Applications /></Section>}
      {tab === 'catalog' && <Catalog embedded />}
      {tab === 'settings' && <Section title="Настройки"><Settings /></Section>}
    </div>
  );
}
