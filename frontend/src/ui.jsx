// Декор в стиле «учебный дневник»: скотч, кнопки-булавки, стикеры, маркер, штампы, каракули.
import { useEffect, useState } from 'react';
import { STATUS, speak } from './utils.js';

export const Tape = ({ c = 'rose', r = -3, className = '', style }) => (
  <span aria-hidden="true" className={`tape tape-${c} ${className}`} style={{ '--r': `${r}deg`, ...style }} />
);

export const Pin = ({ c = 'terra', style }) => <span aria-hidden="true" className={`pin pin-${c}`} style={style} />;

export const Sticker = ({ c = 'butter', r = -8, children, className = '', style }) => (
  <span className={`sticker sticker-${c} ${className}`} style={{ '--r': `${r}deg`, ...style }}>{children}</span>
);

export const Mark = ({ c = 'butter', children }) => <mark className={`hl hl-${c}`}>{children}</mark>;

export const Hand = ({ children, className = '', ...p }) => <span className={`hand ${className}`} {...p}>{children}</span>;

export const Ar = ({ children, className = '', ...p }) => <span dir="rtl" className={`ar ${className}`} {...p}>{children}</span>;

export const Sparkle = ({ size = 18, color = 'var(--latte)', style, className = '' }) => (
  <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 1c.8 6.2 4.8 10.2 11 11-6.2.8-10.2 4.8-11 11-.8-6.2-4.8-10.2-11-11C7.2 11.2 11.2 7.2 12 1z" fill={color} />
  </svg>
);

export const Flower = ({ size = 28, color = 'var(--rose-ink)', style }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40" style={style} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round">
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="20" cy="11" rx="5" ry="8.5" transform={`rotate(${a} 20 20)`} />)}
    <circle cx="20" cy="20" r="3.2" fill={color} />
  </svg>
);

export const Arrow = ({ flip, style, className = '' }) => (
  <svg aria-hidden="true" className={className} width="64" height="40" viewBox="0 0 64 40" style={{ transform: flip ? 'scaleX(-1)' : undefined, ...style }} fill="none" stroke="var(--brown)" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 8c14 22 32 26 52 20" />
    <path d="M47 21l9 7-11 4" />
  </svg>
);

export const Clip = ({ style }) => (
  <svg aria-hidden="true" className="clip" width="26" height="62" viewBox="0 0 26 62" style={style} fill="none" stroke="#9a8a7c" strokeWidth="2.6" strokeLinecap="round">
    <path d="M18 18v30a6 6 0 0 1-12 0V12a9 9 0 0 1 18 0v34" />
  </svg>
);

export const Lock = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
);

export const Play = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
);

export const Stamp = ({ status, children }) => {
  const s = STATUS[status] || STATUS.pending;
  return <span className={`stamp stamp-${s.cls}`}>{children || s.label}</span>;
};

export const Section = ({ title, note, children, id }) => (
  <section className="section" id={id}>
    <div className="sh"><Sparkle size={16} /><h2>{title}</h2>{note && <Hand className="sh-note">{note}</Hand>}</div>
    {children}
  </section>
);

export const Empty = ({ children }) => <div className="empty"><Flower size={30} /><Hand>{children}</Hand></div>;

export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(() => setMsg(''), 2800); return () => clearTimeout(t); }, [msg]);
  const node = <div className={`toast ${msg ? 'on' : ''}`} role="status" aria-live="polite"><Hand>{msg}</Hand></div>;
  return [node, setMsg];
}

export const SpeakBtn = ({ text, className = '', label = 'Послушать' }) => (
  <button type="button" className={`speak ${className}`} aria-label={`${label}: ${text}`} title={label}
    onClick={(e) => { e.stopPropagation(); speak(text); }}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
  </button>
);

// разбор ответа ИИ: ❌ как было, ✅ как правильно, 💡 почему; обычный текст — как есть
export function Feedback({ text }) {
  const lines = String(text || '').split('\n');
  if (!lines.some((l) => /^\s*(❌|✅|💡)/.test(l))) return <p className="fb-plain">{text}</p>;
  return (
    <div className="fb">
      {lines.map((raw, i) => {
        const l = raw.trim();
        if (!l) return <div key={i} className="fb-gap" />;
        const m = l.match(/^(❌|✅|💡|🌸)\uFE0F?\s*(.*)$/u);
        if (!m) return <p key={i} className="fb-text">{l}</p>;
        const kind = { '❌': 'bad', '✅': 'good', '💡': 'why', '🌸': 'cheer' }[m[1]];
        const icon = { bad: '✕', good: '✓', why: 'i', cheer: '✿' }[kind];
        return (
          <div key={i} className={`fb-line fb-${kind}`}>
            <span className="fb-ic" aria-hidden="true">{icon}</span>
            <span className="fb-t" dir={kind === 'bad' || kind === 'good' ? 'auto' : 'ltr'}>{m[2]}</span>
          </div>
        );
      })}
    </div>
  );
}
