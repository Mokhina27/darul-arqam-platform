import { useState } from 'react';
import { lookup, parseLines, toLines } from '../utils.js';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Empty, Hand, Mark, Pin, Section, SpeakBtn, Sticker, Tape } from '../ui.jsx';
import { Confirm } from './teacher.jsx';

const COVERS = ['rose', 'sage', 'sky', 'butter', 'lilac', 'peach'];

function BookForm({ onClose }) {
  const { sections, run } = useApp();
  async function submit(e) {
    e.preventDefault();
    const f = e.target, d = Object.fromEntries(new FormData(f));
    const file = f.elements.file.files[0];
    const book = { section: d.section, title: d.title.trim(), author: d.author.trim(), level: d.level.trim(), description: d.description.trim(), url: d.url.trim() };
    if (file) book.file = file;
    if (!file && !book.url) return;
    if (await run(() => api.saveBook(book), 'Книга добавлена')) onClose();
  }
  return (
    <form className="paper pad" onSubmit={submit}>
      <Tape c="peach" r={-2} />
      <h2 className="h2">Новая книга</h2>
      <div className="grid2">
        <div><label htmlFor="b-s">Раздел</label><select id="b-s" name="section" required>{sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div>
        <div><label htmlFor="b-l">Уровень</label><input id="b-l" name="level" placeholder="Начальный / Средний / Любой" /></div>
        <div><label htmlFor="b-t">Название</label><input id="b-t" name="title" required /></div>
        <div><label htmlFor="b-a">Автор</label><input id="b-a" name="author" /></div>
      </div>
      <label htmlFor="b-d">Коротко о книге</label><textarea id="b-d" name="description" rows={2} />
      <div className="grid2">
        <div><label htmlFor="b-f">Файл (PDF, до 50 МБ)</label><input id="b-f" name="file" type="file" accept="application/pdf,image/*,audio/*,.epub" /></div>
        <div><label htmlFor="b-u">…или ссылка (Google Диск, Telegram)</label><input id="b-u" name="url" type="url" placeholder="https://…" /></div>
      </div>
      <div className="row mt"><button className="btn">Добавить книгу</button><button type="button" className="btn ghost" onClick={onClose}>Отмена</button></div>
    </form>
  );
}

/* ---------- рассказы с переводом по нажатию ---------- */
function StoryReader({ story, onBack }) {
  const [pick, setPick] = useState(null);
  const [showTr, setShowTr] = useState(false);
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
          <Hand className="mute">нажми на любое слово — увидишь перевод</Hand>
        </div>
        <div className="story-text" dir="rtl">
          {paragraphs.map((para, pi) => (
            <p key={pi}>
              {para.split(/(\s+)/).map((tok, ti) => (/^\s+$/.test(tok) || !tok ? tok : (
                <button key={ti} type="button" className={`sw ${pick?.key === `${pi}-${ti}` ? 'on' : ''}`}
                  onClick={() => { const g = lookup(tok, story.glossary); setPick({ key: `${pi}-${ti}`, word: tok.replace(/[.,،؛:!?؟«»]/g, ''), entry: g }); }}>{tok}</button>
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
          <Hand className="pop-ru">{pick.entry ? pick.entry.ru : 'перевода пока нет в словарике'}</Hand>
        </div>
      )}
    </div>
  );
}

function StoryForm({ story, onClose }) {
  const { run } = useApp();
  const [text, setText] = useState(story?.text || '');
  const [gl, setGl] = useState(toLines(story?.glossary || []));
  const missing = [...new Set(text.split(/\s+/).map((w) => w.replace(/[.,،؛:!?؟«»"]/g, '')).filter(Boolean))]
    .filter((w) => !lookup(w, parseLines(gl)));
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
      <div className="grid2">
        <div><label htmlFor="st-t">Название</label><input id="st-t" name="title" required defaultValue={story?.title} /></div>
        <div><label htmlFor="st-l">Уровень</label><input id="st-l" name="level" defaultValue={story?.level} placeholder="Начальный" /></div>
      </div>
      <label htmlFor="st-x">Текст на арабском (абзацы — с новой строки)</label>
      <textarea id="st-x" dir="rtl" rows={6} className="ar-input" value={text} onChange={(e) => setText(e.target.value)} required />
      <label htmlFor="st-g">Словарик: слово — перевод (по одному в строке)</label>
      <textarea id="st-g" dir="auto" rows={6} value={gl} onChange={(e) => setGl(e.target.value)} placeholder="كِتَابٌ — книга" />
      {text && <p className="small mute">{missing.length ? <>Без перевода ({missing.length}): <span className="ar">{missing.slice(0, 20).join('، ')}</span></> : 'У всех слов есть перевод ✓'}</p>}
      <label htmlFor="st-r">Перевод целиком (абзацы — с новой строки)</label>
      <textarea id="st-r" name="translation" rows={4} defaultValue={story?.translation} />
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
