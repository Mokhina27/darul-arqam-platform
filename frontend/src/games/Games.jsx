import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../ctx.js';
import { Ar, Empty, Hand, Mark, Pin, SpeakBtn, Sparkle, Tape } from '../ui.jsx';
import { NOTE_COLORS, shuffle, speak, splitLetters, tilt } from '../utils.js';
import { nav } from '../pages/student.jsx';
import { Hint } from '../pages/editor.jsx';

const GAMES = [
  ['review', 'Повторение', 'слова, которые пора вспомнить', 'peach'],
  ['cards', 'Карточки', 'посмотри слово — переверни', 'butter'],
  ['pairs', 'Найди пару', 'слово + перевод', 'rose'],
  ['quiz', 'Тест', 'выбери перевод', 'sage'],
  ['order', 'Собери фразу', 'слова по порядку', 'sky'],
  ['letters', 'Пазл из букв', 'собери слово', 'lilac'],
];
const SRC_KEY = 'darul_games_words';
const WORD_SRC = [['main', 'Слова главы'], ['all', '+\u00a0бонусные'], ['extra', 'Только бонусные']];
const HOWTO = {
  review: 'Платформа сама подбирает слова, которые ты давно не повторяла или в которых ошибалась. Выбери правильный перевод — трудные слова вернутся снова через пару дней.',
  cards: 'Посмотри на слово и вспомни перевод. Нажми на карточку — она перевернётся и прозвучит, 🔊 — послушать ещё раз. «Знаю» — дальше, «Ещё повторю» — карточка вернётся в конце.',
  pairs: 'Нажми на арабское слово (оно прозвучит), потом на его перевод. Верная пара исчезнет. Постарайся найти все пары за меньшее число ходов.',
  quiz: 'Прочитай и послушай слово 🔊, затем выбери правильный перевод из четырёх. После ответа нажми «Дальше».',
  order: 'Сверху — перевод фразы. Нажимай арабские слова по порядку (читаем справа налево) и нажми «Проверить». Ошиблась — «Сбросить» и попробуй снова.',
  letters: 'Сверху — перевод. Собери слово из букв справа налево, огласовки уже стоят на буквах. Нажми на букву в ответе, чтобы вернуть её.',
};

export function Games() {
  const { chapters, teacher } = useApp();
  const open = chapters.filter((c) => c.open);
  const [chId, setChId] = useState('');
  const [game, setGame] = useState(() => { const r = nav.review; nav.review = false; return r ? 'review' : 'cards'; });
  const [round, setRound] = useState(0);
  const [src, setSrcState] = useState(() => { try { return localStorage.getItem(SRC_KEY) || 'main'; } catch { return 'main'; } });
  const setSrc = (v) => { setSrcState(v); try { localStorage.setItem(SRC_KEY, v); } catch { /* ignore */ } };
  const chs = chId ? open.filter((c) => String(c.id) === chId) : open;
  const bonusCount = chs.reduce((n, c) => n + (c.extra?.length || 0), 0);
  const mode = bonusCount ? src : 'main';
  const pool = useMemo(() => {
    const words = [], phrases = [];
    chs.forEach((c) => {
      if (mode !== 'extra') words.push(...(c.words || []));
      if (mode !== 'main') words.push(...(c.extra || []));
      phrases.push(...(c.phrases || []), ...(c.dialogue || []));
    });
    const seen = new Set();
    const uniq = words.filter((w) => w.ar && w.ru && !seen.has(w.ar) && seen.add(w.ar));
    return { words: uniq, phrases: phrases.filter((p) => p.ar && p.ar.trim().split(/\s+/).length > 1) };
  }, [chId, chapters, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = () => setRound((r) => r + 1);
  const G = { review: Review, cards: Cards, pairs: Pairs, quiz: Quiz, order: Order, letters: Letters }[game];
  const save = teacher ? () => {} : (d) => api.gameResult({ game, ...d }).catch(() => {});

  return (
    <div className="page">
      <h1 className="h1">Игры для <Mark c="sky">запоминания</Mark></h1>
      <div className="row mb">
        <label htmlFor="g-ch" className="inline">Слова из:</label>
        <select id="g-ch" className="auto" value={chId} onChange={(e) => setChId(e.target.value)}>
          <option value="">всех открытых глав</option>
          {open.map((c) => <option key={c.id} value={c.id}>главы {c.num}. {c.title}</option>)}
        </select>
        {!teacher && <a href="#progress" className="link">мой прогресс →</a>}
      </div>
      <div className="row mb words-src">
        <span className="inline">Какие слова:</span>
        <div className="seg" role="radiogroup" aria-label="Какие слова">
          {WORD_SRC.map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} className={mode === k ? 'on' : ''}
              disabled={k !== 'main' && !bonusCount} onClick={() => { setSrc(k); restart(); }}>{l}</button>
          ))}
        </div>
        <Hand className="mute">{bonusCount ? `слов в игре: ${pool.words.length}` : 'в этих главах нет бонусных слов'}</Hand>
      </div>
      <div className="gamepick">
        {GAMES.map(([k, t, d, c], i) => (
          <button key={k} className={`gcard-pick c-${c} ${game === k ? 'on' : ''}`} style={{ '--t': `${tilt(i) * 0.6}deg` }} onClick={() => { setGame(k); restart(); }}>
            <b>{t}</b><Hand>{d}</Hand>
          </button>
        ))}
      </div>
      {teacher && (
        <Hint title="Откуда берутся слова в играх">
          <p>Игры собираются сами из открытых глав — ничего отдельно добавлять не нужно.</p>
          <ul>
            <li><b>Карточки, тест, пары, повторение</b> — из «Новых слов»; кнопками «+ бонусные» и «Только бонусные» ученица добавляет слова из «Можно использовать».</li>
            <li><b>Собери фразу</b> — из «Фраз» и диалога (строки, где больше одного слова).</li>
            <li><b>Пазл из букв</b> — из слов без пробелов длиннее двух букв.</li>
            <li><b>Звук</b> — ваша запись слова (🎙 в редакторе главы), а если её нет — голос браузера.</li>
          </ul>
        </Hint>
      )}
      <p className="howto"><b>Как играть:</b> {HOWTO[game]}</p>
      <div className="stage paper">
        <Tape c="butter" r={-2} style={{ left: '30%' }} /><Tape c="rose" r={3} style={{ left: '72%' }} />
        <G key={`${game}-${chId}-${mode}-${round}`} pool={pool} restart={restart} save={save} />
      </div>
    </div>
  );
}

function Done({ score, total, restart, note, save, words }) {
  const sent = useRef(false);
  useEffect(() => { if (!sent.current) { sent.current = true; save?.({ score, total, words }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const stars = total && score === total ? 3 : score * 2 >= total ? 2 : 1;
  return (
    <div className="game-done">
      <div className="stars" aria-label={`${stars} из 3 звёзд`}>{[1, 2, 3].map((k) => <Sparkle key={k} size={34} color={k <= stars ? 'var(--butter-ink)' : 'var(--line)'} />)}</div>
      <div className="done-score">{score} <span>из {total}</span></div>
      <Hand>{score === total ? 'ма шаа Аллаh, без ошибок!' : note || 'повтори слова и попробуй ещё раз'}</Hand>
      <button className="btn mt" onClick={restart}>Сыграть ещё раз</button>
    </div>
  );
}
const tooFew = (what) => <Empty>для этой игры пока мало {what} в открытых главах</Empty>;

function Review({ pool, restart, save }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api.progress().then((p) => {
      let list = p.due_words || [];
      if (list.length < 5) list = list.concat(shuffle(pool.words).filter((w) => !list.some((x) => x.ar === w.ar)).slice(0, 8 - list.length));
      setItems(list.slice(0, 15));
    }).catch(() => setItems(shuffle(pool.words).slice(0, 8)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return <Hand className="loading">собираю слова…</Hand>;
  if (items.length < 2) return tooFew('слов');
  return <QuizCore items={items} allWords={pool.words.length >= 4 ? pool.words : items} restart={restart} save={save} intro="слова, которые пора повторить" />;
}

function Cards({ pool, restart, save }) {
  const [items, setItems] = useState(() => shuffle(pool.words));
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState(0);
  const log = useRef({});
  if (!items.length) return tooFew('слов');
  if (i >= items.length) return <Done score={known} total={pool.words.length} restart={restart} save={save} words={Object.values(log.current)} note="карточки, которые не знала, повторились в конце" />;
  const w = items[i];
  const next = (k) => {
    if (!(w.ar in log.current)) log.current[w.ar] = { ar: w.ar, ru: w.ru, ok: k };
    if (k) setKnown(known + 1); else setItems([...items, w]);
    setFlip(false); setI(i + 1);
  };
  return (
    <div className="cards-game">
      <p className="score">карточка {i + 1} из {items.length} · знаю: {known}</p>
      <button className={`flashcard ${flip ? 'flipped' : ''}`} onClick={() => { if (!flip) speak(w.ar); setFlip(!flip); }} aria-label="Перевернуть карточку">
        <span className="fc-face fc-front"><Ar className="fc-ar">{w.ar}</Ar><Hand className="mute">нажми, чтобы перевернуть</Hand></span>
        <span className="fc-face fc-back"><Hand className="fc-ru">{w.ru}</Hand><Ar className="fc-ar sm">{w.ar}</Ar></span>
      </button>
      <div className="row center mt">
        <SpeakBtn text={w.ar} className="big" />
        <button className="btn ghost" onClick={() => next(false)}>Ещё повторю</button>
        <button className="btn" onClick={() => next(true)}>Знаю</button>
      </div>
    </div>
  );
}

function Pairs({ pool, restart, save }) {
  const [ws] = useState(() => shuffle(pool.words).slice(0, 6));
  const [tiles] = useState(() => shuffle(ws.flatMap((w, k) => [{ k, t: w.ar, ar: true }, { k, t: w.ru }])));
  const [sel, setSel] = useState(null);
  const [done, setDone] = useState([]);
  const [moves, setMoves] = useState(0);
  const [bad, setBad] = useState([]);
  const missed = useRef(new Set());
  if (pool.words.length < 3) return tooFew('слов');
  const total = ws.length;
  if (done.length === total) {
    return <Done score={total - missed.current.size} total={total} restart={restart} save={save} note={`найдено за ${moves} ходов`}
      words={ws.map((w, k) => ({ ar: w.ar, ru: w.ru, ok: !missed.current.has(k) }))} />;
  }
  function click(i) {
    if (sel === null) { if (tiles[i].ar) speak(tiles[i].t); return setSel(i); }
    if (sel === i) return setSel(null);
    const a = tiles[sel], b = tiles[i];
    setMoves(moves + 1);
    if (a.k === b.k && !!a.ar !== !!b.ar) setDone([...done, a.k]);
    else { missed.current.add(a.k); missed.current.add(b.k); setBad([sel, i]); setTimeout(() => setBad([]), 450); }
    setSel(null);
  }
  return (
    <>
      <p className="score">пар найдено: {done.length} из {total} · ходов: {moves}</p>
      <div className="tiles">
        {tiles.map((t, i) => (
          <button key={i} className={`tile note-${NOTE_COLORS[t.k % 6]} ${sel === i ? 'sel' : ''} ${done.includes(t.k) ? 'gone' : ''} ${bad.includes(i) ? 'bad' : ''}`}
            style={{ '--t': `${tilt(i) * 0.8}deg` }} onClick={() => click(i)} disabled={done.includes(t.k)}>
            {t.ar ? <Ar className="tile-ar">{t.t}</Ar> : <Hand className="tile-ru">{t.t}</Hand>}
          </button>
        ))}
      </div>
    </>
  );
}

function QuizCore({ items, allWords, restart, save, intro }) {
  const [qs] = useState(() => items.map((w) => {
    const others = [...new Set(allWords.filter((x) => x.ru !== w.ru).map((x) => x.ru))];
    return { w, opts: shuffle([w.ru, ...shuffle(others).slice(0, 3)]) };
  }));
  const [i, setI] = useState(0);
  const [ans, setAns] = useState(null);
  const [score, setScore] = useState(0);
  const log = useRef([]);
  if (i >= qs.length) return <Done score={score} total={qs.length} restart={restart} save={save} words={log.current} />;
  const q = qs[i];
  return (
    <>
      <p className="score">{intro ? `${intro} · ` : ''}вопрос {i + 1} из {qs.length} · верно: {score}</p>
      <div className="quiz-word"><Pin /><Ar>{q.w.ar}</Ar><SpeakBtn text={q.w.ar} className="quiz-speak" /></div>
      <div className="opts">
        {q.opts.map((o, k) => (
          <button key={k} disabled={ans !== null} className={`opt ${ans !== null ? (o === q.w.ru ? 'right' : k === ans ? 'wrong' : '') : ''}`}
            onClick={() => { const ok = o === q.w.ru; setAns(k); if (ok) setScore(score + 1); log.current.push({ ar: q.w.ar, ru: q.w.ru, ok }); }}>{o}</button>
        ))}
      </div>
      {ans !== null && <div className="row center mt"><button className="btn" onClick={() => { setAns(null); setI(i + 1); }}>Дальше</button></div>}
    </>
  );
}

function Quiz({ pool, restart, save }) {
  const [items] = useState(() => shuffle(pool.words).slice(0, 10));
  if (pool.words.length < 4) return tooFew('слов');
  return <QuizCore items={items} allWords={pool.words} restart={restart} save={save} />;
}

function Builder({ items, split, joiner, label, restart, save, trackWords }) {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const log = useRef([]);
  const mk = (it) => { const p = split(it.ar).map((t, k) => ({ t, k })); let s = shuffle(p); if (s.length > 1 && s.every((x, k) => x.k === k)) s = s.reverse(); return s; };
  const [left, setLeft] = useState(() => (items[0] ? mk(items[0]) : []));
  const [picked, setPicked] = useState([]);
  const [res, setRes] = useState(null);
  if (i >= items.length) return <Done score={score} total={items.length} restart={restart} save={save} words={trackWords ? log.current : []} note="собрано с первой попытки" />;
  const it = items[i];
  const target = split(it.ar).join(joiner);
  const check = () => { const ok = picked.map((p) => p.t).join(joiner) === target; setRes(ok); if (ok) setScore(score + 1); log.current.push({ ar: it.ar, ru: it.ru, ok }); speak(it.ar); };
  const next = () => { const n = i + 1; setI(n); setPicked([]); setRes(null); if (items[n]) setLeft(mk(items[n])); };
  return (
    <>
      <p className="score">{i + 1} из {items.length} · {label}: <Mark c="butter">{it.ru}</Mark></p>
      <div className="answer" dir="rtl" aria-live="polite">
        {picked.length ? picked.map((p, k) => (
          <button key={k} className="chip ar" onClick={() => { if (res !== null) return; setLeft([...left, p]); setPicked(picked.filter((_, j) => j !== k)); }}>{p.t}</button>
        )) : <Hand className="mute">нажимай по порядку</Hand>}
      </div>
      <div className="chips" dir="rtl">
        {left.map((p, k) => (
          <button key={k} className="chip ar" style={{ '--t': `${tilt(k) * 1.2}deg` }} onClick={() => { setPicked([...picked, p]); setLeft(left.filter((_, j) => j !== k)); }}>{p.t}</button>
        ))}
      </div>
      {res !== null && <p className="mt">{res ? <Hand className="good">верно, молодец!</Hand> : <><Hand className="badtxt">почти! правильно:</Hand> <Ar className="inl-ar">{it.ar}</Ar></>}</p>}
      <div className="row mt">
        {res !== null ? <button className="btn" onClick={next}>Дальше</button> : <>
          <button className="btn" disabled={left.length > 0} onClick={check}>Проверить</button>
          <button className="btn ghost" onClick={() => { setLeft([...left, ...picked]); setPicked([]); }}>Сбросить</button>
        </>}
      </div>
    </>
  );
}

function Order({ pool, restart, save }) {
  const [items] = useState(() => shuffle(pool.phrases).slice(0, 8));
  if (!items.length) return tooFew('фраз');
  return <Builder items={items} split={(s) => s.trim().split(/\s+/)} joiner=" " label="собери фразу" restart={restart} save={save} />;
}

function Letters({ pool, restart, save }) {
  const [items] = useState(() => shuffle(pool.words.filter((w) => !/\s/.test(w.ar) && splitLetters(w.ar).length > 2)).slice(0, 10));
  if (!items.length) return tooFew('слов');
  return <Builder items={items} split={splitLetters} joiner="" label="собери слово" restart={restart} save={save} trackWords />;
}
