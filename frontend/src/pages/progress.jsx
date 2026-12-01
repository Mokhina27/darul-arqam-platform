import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Ar, Empty, Hand, Mark, Section, SpeakBtn, Sparkle, Sticker, Tape } from '../ui.jsx';
import { nav } from './student.jsx';

const BADGE_COLORS = ['butter', 'rose', 'sage', 'sky', 'lilac', 'peach'];
const word = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);

export function Progress() {
  const [p, setP] = useState(null);
  useEffect(() => { api.progress().then(setP); }, []);
  if (!p) return <div className="page"><Hand className="loading">считаю твои успехи…</Hand></div>;
  const got = p.badges.filter((b) => b.got).length;
  return (
    <div className="page">
      <h1 className="h1">Мой <Mark c="peach">прогресс</Mark></h1>
      <p className="lead">Заходи каждый день, играй и повторяй слова — серия растёт, а слова переходят в «выученные».</p>
      <div className="stickers mb">
        <Sticker c="peach" r={-6}><b>{p.streak}</b>{word(p.streak, 'день', 'дня', 'дней')} подряд</Sticker>
        <Sticker c="sage" r={4}><b>{p.learned}</b>слов выучено</Sticker>
        <Sticker c="sky" r={-3}><b>{p.in_progress}</b>учу сейчас</Sticker>
        <Sticker c="butter" r={6}><b>{p.stars}</b>звёзд за игры</Sticker>
        <Sticker c="lilac" r={-4}><b>{p.best}</b>лучшая серия</Sticker>
      </div>

      <Section title="Повторение слов" note="слова возвращаются, когда пора их вспомнить">
        <div className="paper pad review-card">
          <Tape c="sky" r={-2} />
          {p.due_words.length ? <>
            <p><b>{p.due} {word(p.due, 'слово', 'слова', 'слов')}</b> ждут повторения сегодня.</p>
            <div className="due-list">{p.due_words.slice(0, 12).map((w) => <span key={w.ar} className="due-chip"><Ar>{w.ar}</Ar><SpeakBtn text={w.ar} /></span>)}</div>
            <a className="btn mt" href="#games" onClick={() => { nav.review = true; }}>Повторить сейчас</a>
          </> : <p className="mute">На сегодня всё повторено <Sparkle size={14} /> Сыграй в любую игру — новые слова попадут в повторение.</p>}
          <p className="small mute mt">Как это работает: правильный ответ — слово вернётся через 1, 2, 4, 8, 16 дней; ошибка — завтра снова. После трёх верных подряд слово считается выученным.</p>
        </div>
      </Section>

      <Section title="Награды" note={`${got} из ${p.badges.length}`}>
        <div className="badges">
          {p.badges.map((b, i) => (
            <div key={b.key} className={`badge ${b.got ? 'got' : ''}`}>
              <Sticker c={b.got ? BADGE_COLORS[i % 6] : 'lilac'} r={[-6, 4, -3, 6, -5][i % 5]}><Sparkle size={22} color={b.got ? 'var(--cocoa)' : 'var(--mute)'} /></Sticker>
              <Hand>{b.title}</Hand>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Всего">
        {p.days ? <p className="lead">Ты занималась {p.days} {word(p.days, 'день', 'дня', 'дней')}, сыграла {p.games} {word(p.games, 'игру', 'игры', 'игр')}, принято домашек: {p.hw_approved}.</p> : <Empty>начни с игры — и здесь появятся успехи</Empty>}
      </Section>
    </div>
  );
}
