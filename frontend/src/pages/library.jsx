import { useMemo, useRef, useState } from 'react';
import { lookup, normAr, parseLines, toLines } from '../utils.js';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Empty, Hand, Mark, Pin, Section, SpeakBtn, Sticker, Tape } from '../ui.jsx';
import { Confirm } from './teacher.jsx';
import { Hint, Tip } from './editor.jsx';

const COVERS = ['rose', 'sage', 'sky', 'butter', 'lilac', 'peach'];

function BookForm({ onClose }) {
  const { sections, run, toast, config } = useApp();
  const maxMb = config.max_book_mb || 200;
  const [pct, setPct] = useState(null);
  async function submit(e) {
    e.preventDefault();
    if (pct !== null) return;
    const f = e.target, d = Object.fromEntries(new FormData(f));
    const file = f.elements.file.files[0];
    const book = { section: d.section, title: d.title.trim(), author: d.author.trim(), level: d.level.trim(), description: d.description.trim(), url: d.url.trim() };
    if (file) book.file = file;
    if (!file && !book.url) { toast('Прикрепите файл или вставьте ссылку на книгу'); return; }
    if (file && file.size > maxMb * 1024 * 1024) { toast(`Файл ${Math.round(file.size / 1048576)} МБ — больше ${maxMb} МБ. Сожмите PDF или вставьте ссылку`); return; }
    setPct(file ? 0 : null);
    const ok = await run(() => api.saveBook(book, file ? setPct : undefined), 'Книга добавлена');
    setPct(null);
    if (ok) onClose();
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="peach" r={-2} />
      <h2 className="h2">Новая книга</h2>
      <Hint title="Как добавить книгу">
        <ol>
          <li>Выберите раздел (нет нужного — закройте форму и добавьте раздел справа от кнопки).</li>
          <li><b>Файл</b> — PDF до {maxMb} МБ: книга хранится на сайте и открывается только ученицам школы. Большая книга грузится несколько минут — не закрывайте страницу, пока идёт полоса загрузки.</li>
          <li><b>Или ссылка</b> — если файл ещё больше: Google Диск («Все, у кого есть ссылка») или пост в Telegram-канале. PDF можно и сжать, например на ilovepdf.com → «Сжать PDF».</li>
          <li>«Коротко о книге» поможет ученицам понять, для какого уровня она.</li>
        </ol>
      </Hint>
      <div className="grid2">
        <div><label htmlFor="b-s">Раздел</label><select id="b-s" name="section" required>{sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div>
        <div><label htmlFor="b-l">Уровень</label><input id="b-l" name="level" placeholder="Начальный / Средний / Любой" /></div>
        <div><label htmlFor="b-t">Название</label><input id="b-t" name="title" required /></div>
        <div><label htmlFor="b-a">Автор</label><input id="b-a" name="author" /></div>
      </div>
      <label htmlFor="b-d">Коротко о книге</label><textarea id="b-d" name="description" rows={2} />
      <div className="grid2">
        <div><label htmlFor="b-f">Файл (PDF, до {maxMb} МБ)</label><input id="b-f" name="file" type="file" accept="application/pdf,image/*,audio/*,.epub" /></div>
        <div><label htmlFor="b-u">…или ссылка (Google Диск, Telegram)</label><input id="b-u" name="url" type="url" placeholder="https://…" /></div>
      </div>
      {pct !== null && (
        <div role="status">
          <div className="upload-bar"><span style={{ width: `${pct}%` }} /></div>
          <Hand className="mute">{pct < 100 ? `загружаю книгу: ${pct}% — не закрывайте страницу` : 'сохраняю на сервере…'}</Hand>
        </div>
      )}
      <div className="row mt"><button className="btn" disabled={pct !== null}>{pct !== null ? 'Загружаю…' : 'Добавить книгу'}</button><button type="button" className="btn ghost" onClick={onClose} disabled={pct !== null}>Отмена</button></div>
    </form>
  );
}

/* ---------- рассказы с переводом по нажатию ---------- */
const clean = (w) => String(w || '').replace(/[.,،؛;:!?؟«»"'()\[\]…]/g, '').trim();
const storyWords = (text) => [...new Set(String(text || '').split(/\s+/).map(clean).filter(Boolean))];

// общий словарь школы: слова всех глав и словарики всех рассказов
function useSchoolDict() {
  const { chapters, stories } = useApp();
  return useMemo(() => [
    ...chapters.flatMap((c) => [...(c.words || []), ...(c.extra || [])]),
    ...stories.flatMap((x) => x.glossary || []),
  ].filter((g) => g?.ar && g?.ru), [chapters, stories]);
}
const translateUrl = (w) => `https://translate.google.com/?sl=ar&tl=ru&text=${encodeURIComponent(w)}&op=translate`;

function StoryReader({ story, onBack }) {
  const { teacher, run } = useApp();
  const dict = useSchoolDict();
  const find = (w) => lookup(w, story.glossary) || lookup(w, dict);
  const [pick, setPick] = useState(null);
  const [showTr, setShowTr] = useState(false);
  const [newRu, setNewRu] = useState('');
  async function addWord() {
    const ru = newRu.trim();
    if (!ru) return;
    const entry = { ar: pick.word, ru };
    if (await run(() => api.saveStory({ id: story.id, glossary: [...(story.glossary || []), entry] }), 'Слово добавлено в словарик')) {
      setPick({ ...pick, entry }); setNewRu('');
    }
  }
  const paragraphs = String(story.text || '').split(/\n+/).filter(Boolean);
  const trParas = String(story.translation || '').split(/\n+/).filter(Boolean);
  return (
    <div className="reader">
      <button className="link" onClick={onBack}>← все рассказы</button>
      <div className="paper pad story-paper">
        <Tape c="peach" r={-2} />
        <Hand className="comment-k">{story.level || 'рассказ'}</Hand>
        <h2 className="h2">{story.title}</h2>
        <div className="row mb">
          <SpeakBtn text={story.text} label="Прочитать весь рассказ" />
          {story.audio_url && <audio controls src={story.audio_url} preload="none" />}
          <button className="btn soft sm" onClick={() => setShowTr(!showTr)}>{showTr ? 'Скрыть перевод' : 'Показать перевод'}</button>
          <Hand className="mute">{teacher ? 'нажмите на слово с пунктиром, чтобы сразу добавить перевод' : 'нажми на любое слово — увидишь перевод'}</Hand>
        </div>
        <div className="story-text" dir="rtl">
          {paragraphs.map((para, pi) => (
            <p key={pi}>
              {para.split(/(\s+)/).map((tok, ti) => (/^\s+$/.test(tok) || !tok ? tok : (
                <button key={ti} type="button" className={`sw ${pick?.key === `${pi}-${ti}` ? 'on' : ''} ${teacher && !find(tok) ? 'miss' : ''}`}
                  onClick={() => { setNewRu(''); setPick({ key: `${pi}-${ti}`, word: clean(tok), entry: find(tok) }); }}>{tok}</button>
              )))}
              {showTr && trParas[pi] && <span className="story-tr" dir="ltr">{trParas[pi]}</span>}
            </p>
          ))}
        </div>
      </div>
      {pick && (
        <div className="note note-butter word-pop" role="dialog" aria-label="Перевод слова" style={{ '--t': '-1deg' }}>
          <Pin c="terra" />
          <button className="link pop-close" onClick={() => setPick(null)} aria-label="Закрыть">✕</button>
          <div className="row"><Ar className="pop-ar">{pick.entry?.ar || pick.word}</Ar><SpeakBtn text={pick.entry?.ar || pick.word} /></div>
          {pick.entry ? <Hand className="pop-ru">{pick.entry.ru}</Hand> : (
            <>
              <Hand className="pop-ru mute">перевода пока нет в словарике</Hand>
              {teacher ? (
                <form className="row nowrap pop-add" onSubmit={(e) => { e.preventDefault(); addWord(); }}>
                  <input value={newRu} onChange={(e) => setNewRu(e.target.value)} placeholder="перевод" aria-label="Перевод слова" autoFocus />
                  <button className="btn sm">Добавить</button>
                </form>
              ) : null}
              <a className="link small" href={translateUrl(pick.word)} target="_blank" rel="noopener noreferrer">посмотреть в переводчике →</a>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StoryForm({ story, onClose }) {
  const { run, config, toast } = useApp();
  const dict = useSchoolDict();
  const [text, setText] = useState(story?.text || '');
  const [gl, setGl] = useState(toLines(story?.glossary || []));
  const [aiBusy, setAiBusy] = useState(false);
  const trRef = useRef(null);
  const glRef = useRef(null);
  const own = parseLines(gl);
  const notInOwn = storyWords(text).filter((w) => !lookup(w, own));
  const fromSchool = notInOwn.filter((w) => lookup(w, dict));
  const missing = notInOwn.filter((w) => !lookup(w, dict));
  const addLines = (pairs) => {
    const have = new Set(own.map((x) => normAr(x.ar)));
    const add = pairs.filter((x) => x.ar && !have.has(normAr(x.ar)) && have.add(normAr(x.ar)));
    if (add.length) setGl((g) => [g.trim(), toLines(add)].filter(Boolean).join('\n'));
    return add.length;
  };
  const fillFromSchool = () => {
    const n = addLines(fromSchool.map((w) => ({ ar: w, ru: lookup(w, dict).ru })));
    toast(n ? `Добавлено из словаря школы: ${n}` : 'В словаре школы больше ничего не нашлось');
  };
  async function fillAi() {
    setAiBusy(true);
    try {
      const r = await api.aiGlossary(text, trRef.current?.value || '');
      const n = addLines(r.glossary || []);
      toast(n ? `ИИ добавил слов: ${n} — проверьте перевод` : 'ИИ не нашёл новых слов');
    } catch (e) { toast(e.message); }
    setAiBusy(false);
  }
  const addEmpty = (w) => { setGl((g) => `${g.trim() ? `${g.trim()}\n` : ''}${w} — `); glRef.current?.focus(); setTimeout(() => { const el = glRef.current; if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length; } }, 0); };
  async function submit(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const file = e.target.elements.audio.files[0];
    const body = { title: d.title.trim(), level: d.level.trim(), text: text.trim(), translation: d.translation.trim(), glossary: parseLines(gl) };
    if (story?.id) body.id = story.id;
    if (file) body.audio = file;
    if (await run(() => api.saveStory(body), 'Рассказ сохранён')) onClose();
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="peach" r={-2} />
      <h2 className="h2">{story?.id ? 'Изменить рассказ' : 'Новый рассказ'}</h2>
      <Hint title="Как добавить рассказ с переводом по нажатию">
        <ol>
          <li>Вставьте арабский текст. Абзацы — с новой строки.</li>
          <li>Перевод целиком — по желанию (ученица откроет его кнопкой).</li>
          <li><b>Словарик</b> — это перевод по нажатию на слово. Слова из глав и других рассказов переводятся сами. Остальные: «✨ Заполнить с помощью ИИ», или нажмите на слово в списке «Без перевода» и впишите перевод.</li>
          <li>Слова с <span className="ar">ال</span>, <span className="ar">و</span>, <span className="ar">ب</span> находятся сами: достаточно перевести <span className="ar">كِتَاب</span>, и <span className="ar">وَالْكِتَابُ</span> тоже откроется.</li>
          <li>Уже в готовом рассказе нажмите на слово с пунктиром — и сразу впишите перевод.</li>
        </ol>
      </Hint>
      <div className="grid2">
        <div><label htmlFor="st-t">Название</label><input id="st-t" name="title" required defaultValue={story?.title} /></div>
        <div><label htmlFor="st-l">Уровень</label><input id="st-l" name="level" defaultValue={story?.level} placeholder="Начальный" /></div>
      </div>
      <label htmlFor="st-x">Текст на арабском (абзацы — с новой строки)</label>
      <textarea id="st-x" dir="rtl" rows={6} className="ar-input" value={text} onChange={(e) => setText(e.target.value)} required />
      <label htmlFor="st-r">Перевод целиком (абзацы — с новой строки)</label>
      <Tip>По желанию: ученица откроет его кнопкой «Показать перевод». ИИ использует его как подсказку для словарика.</Tip>
      <textarea id="st-r" name="translation" rows={4} defaultValue={story?.translation} ref={trRef} />
      <label htmlFor="st-g">Словарик для перевода по нажатию: слово — перевод (по одному в строке)</label>
      <Tip>Слова, которые уже есть в главах и других рассказах, переводятся сами. Остальные добавьте сюда — кнопками ниже или вручную.</Tip>
      {text && (
        <div className="row mb">
          {config.ai_enabled
            ? <button type="button" className="btn soft sm" onClick={fillAi} disabled={aiBusy}>{aiBusy ? 'ИИ составляет словарик…' : '✨ Заполнить словарик с помощью ИИ'}</button>
            : <small className="tip">✨ С ИИ словарик заполняется одной кнопкой — его подключают в «Школа → Настройки».</small>}
          {fromSchool.length > 0 && <button type="button" className="btn ghost sm" onClick={fillFromSchool}>Взять из словаря школы ({fromSchool.length})</button>}
        </div>
      )}
      <textarea id="st-g" ref={glRef} dir="auto" rows={7} value={gl} onChange={(e) => setGl(e.target.value)} placeholder="كِتَابٌ — книга" />
      {text && (
        <div className="small gl-status">
          {missing.length ? (
            <>
              <span className="pv-bad">Без перевода: {missing.length}</span> <span className="mute">— нажмите на слово, чтобы вписать перевод:</span>
              <div className="cpick-sugg">{missing.slice(0, 40).map((w) => <button key={w} type="button" className="chip-sm ar" onClick={() => addEmpty(w)}>{w}</button>)}</div>
            </>
          ) : <span className="pv-ok">У всех слов есть перевод ✓</span>}
          {fromSchool.length > 0 && <div className="mute">Ещё {fromSchool.length} слов переведутся сами из словаря школы ✓</div>}
        </div>
      )}
      <label htmlFor="st-a">Аудио чтения (по желанию)</label><input id="st-a" name="audio" type="file" accept="audio/*" />
      <div className="row mt"><button className="btn">Сохранить</button><button type="button" className="btn ghost" onClick={onClose}>Отмена</button></div>
    </form>
  );
}

function Stories() {
  const { stories, teacher, run } = useApp();
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const story = stories.find((x) => x.id === open);
  if (story) return <StoryReader story={story} onBack={() => setOpen(null)} />;
  return (
    <>
      {teacher && (edit ? <StoryForm story={edit === 'new' ? null : stories.find((x) => x.id === edit)} onClose={() => setEdit(null)} />
        : <button className="btn mb" onClick={() => setEdit('new')}>+ Добавить рассказ</button>)}
      {stories.length ? (
        <div className="pinboard">
          {stories.map((st, i) => (
            <div key={st.id} className={`course c-${COVERS[i % 6]}`} style={{ '--t': `${[-1, 0.8, -0.4][i % 3]}deg` }}>
              <Pin c={i % 2 ? 'olive' : 'terra'} />
              <div className="course-top"><Hand>{st.level || 'рассказ'}</Hand></div>
              <h3>{st.title}</h3>
              <p className="ar story-preview" dir="rtl">{String(st.text).slice(0, 90)}…</p>
              <div className="row">
                <button className="btn sm" onClick={() => setOpen(st.id)}>Читать</button>
                {teacher && <><button className="btn ghost sm" onClick={() => setEdit(st.id)}>Изменить</button><Confirm onYes={() => run(() => api.deleteStory(st.id), 'Удалено')} /></>}
              </div>
            </div>
          ))}
        </div>
      ) : <Empty>рассказы скоро появятся</Empty>}
    </>
  );
}

export function Library() {
  const [tab, setTab] = useState('stories');
  return (
    <div className="page">
      <h1 className="h1">Библио<Mark c="peach">тека</Mark></h1>
      <p className="lead">Рассказы с переводом по нажатию и книги по разделам — для учениц и преподавателей.</p>
      <div className="seg big mb">
        <button className={tab === 'stories' ? 'on' : ''} onClick={() => setTab('stories')}>Рассказы</button>
        <button className={tab === 'books' ? 'on' : ''} onClick={() => setTab('books')}>Книги</button>
      </div>
      {tab === 'stories' ? <Stories /> : <Books />}
    </div>
  );
}

function Books() {
  const { sections, books, teacher, run } = useApp();
  const [sec, setSec] = useState('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const list = books.filter((b) => (!sec || String(b.section) === sec) && (!q || `${b.title} ${b.author} ${b.description}`.toLowerCase().includes(q.toLowerCase())));
  const shown = sections.filter((s) => !sec || String(s.id) === sec);
  return (
    <div>
      <p className="lead"><Ar className="inl-ar">اُطْلُبُوا الْعِلْمَ</Ar> <Hand className="mute">— ищите знание</Hand></p>
      <div className="row mb">
        <div className="shelf-tabs" role="tablist" aria-label="Разделы">
          <button role="tab" aria-selected={!sec} className={!sec ? 'on' : ''} onClick={() => setSec('')}>Все</button>
          {sections.map((s, i) => (
            <button key={s.id} role="tab" aria-selected={sec === String(s.id)} className={`c-${COVERS[i % 6]} ${sec === String(s.id) ? 'on' : ''}`} onClick={() => setSec(String(s.id))}>{s.title}</button>
          ))}
        </div>
        <input className="search" type="search" placeholder="Поиск книги" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск книги" />
      </div>
      {teacher && !sections.length && <Tip>Сначала создайте раздел (например, «Грамматика» или «Словари»), затем добавьте в него книгу.</Tip>}
      {teacher && (
        <div className="row mb">
          {!adding && <button className="btn" onClick={() => setAdding(true)} disabled={!sections.length}>+ Добавить книгу</button>}
          <form className="row" onSubmit={(e) => { e.preventDefault(); const t = e.target.elements.st.value.trim(); if (t) run(() => api.saveSection({ title: t, sort: sections.length + 1 }), 'Раздел добавлен'); e.target.reset(); }}>
            <input name="st" className="auto-w" placeholder="Новый раздел" aria-label="Название нового раздела" />
            <button className="btn ghost sm">Добавить раздел</button>
          </form>
        </div>
      )}
      {adding && <BookForm onClose={() => setAdding(false)} />}
      {!books.length && <Empty>книги скоро появятся</Empty>}
      {shown.map((s) => {
        const items = list.filter((b) => b.section === s.id);
        if (!items.length && (q || !teacher)) return null;
        const ci = sections.findIndex((x) => x.id === s.id);
        return (
          <Section key={s.id} title={s.title} note={`${items.length} ${items.length === 1 ? 'книга' : 'книг'}`}>
            {items.length ? (
              <div className="shelf">
                {items.map((b, k) => {
                  const href = b.file_url || b.url;
                  return (
                    <article key={b.id} className={`book c-${COVERS[(ci + k) % 6]}`} style={{ '--t': `${[-1.2, 0.8, -0.4, 1.4][k % 4]}deg` }}>
                      <div className="cover">
                        <span className="cover-band" />
                        <h3>{b.title}</h3>
                        {b.author && <Hand className="cover-author">{b.author}</Hand>}
                        {b.level && <span className="cover-level">{b.level}</span>}
                      </div>
                      {b.description && <p className="book-desc">{b.description}</p>}
                      <div className="row">
                        {href && <a className="btn sm" href={href} target="_blank" rel="noopener noreferrer">Читать</a>}
                        {teacher && <Confirm onYes={() => run(() => api.deleteBook(b.id), 'Книга удалена')} />}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="row"><Empty>в разделе пока нет книг</Empty>{teacher && <Confirm onYes={() => run(() => api.deleteSection(s.id), 'Раздел удалён')}>Удалить раздел</Confirm>}</div>
            )}
          </Section>
        );
      })}
    </div>
  );
}
