// רכיבי הממשק של אפליקציית המשתמש: אייקונים, כפתורים, שדות, טבעות ושכבות (הודעה, טוסט, דיאלוג).
import { html, useState, useEffect, useRef } from '../../js/lib.js';

// ---------- ניווט ----------
export const go = (path, replace) => { const h = `#${path}`; if (replace) location.replace(h); else location.hash = h; };
export const back = (fallback = '/home') => { if (history.length > 1) history.back(); else go(fallback); };

// ---------- אייקונים (קו 1.8, ריבוע 24) ----------
const P = {
  back: '<path d="m9 18 6-6-6-6"/>',
  fwd: '<path d="m15 18-6-6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  loop: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/>',
  wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16.5" cy="14" r="1.3" fill="currentColor" stroke="none"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  send: '<path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="3"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  spark: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5 19 19M5 19l3.5-3.5M15.5 8.5 19 5"/>',
  pin: '<path d="M12 22s7-6.1 7-12a7 7 0 0 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  bank: '<path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M12 3 3 8h18z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  store: '<path d="M3 9 4.5 4h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  sms: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
  wa: '<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.7-2.7l.8-1-1-2z" fill="currentColor" stroke="none"/>',
  fb: '<path d="M14 8h2.5V4.5H14A3.5 3.5 0 0 0 10.5 8v2.5H8V14h2.5v7H14v-7h2.5l.5-3.5h-3V8.6c0-.3.3-.6.6-.6z" fill="currentColor" stroke="none"/>',
  xs: '<path d="M4 4l16 16M20 4 4 20" stroke-width="2.2"/>',
  tg: '<path d="M21 4 3 11l6 2.2M21 4l-3 16-9-6.8M21 4 9 13.2v5.3l3-3.1" />',
  li: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.2v.01M12 17v-6.5M12 13.3c0-1.6 1-2.8 2.4-2.8s2.1 1 2.1 2.6V17"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};
export const Ic = ({ n, s = 22, w = 1.8, style }) => html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" style=${style} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: P[n] || '' }}></svg>`;

// ---------- מבנה מסך ----------
/** כותרת עליונה: חזרה (מימין, כי RTL), כותרת, ופעולה. */
export const Top = ({ title, onBack, backTo, right, close }) => html`<div class="top">
  ${onBack !== false ? html`<button class="iconbtn" onClick=${onBack || (() => (backTo ? go(backTo) : back()))} aria-label=${close ? 'סגירה' : 'חזרה'}><${Ic} n=${close ? 'x' : 'back'} /></button>` : html`<div class="top-spacer"></div>`}
  <div class="t">${title || ''}</div>
  ${right || html`<div class="top-spacer"></div>`}
</div>`;

export const Btn = ({ kind = '', busy, children, class: cls = '', ...rest }) => html`<button class=${`btn ${kind} ${busy ? 'busy' : ''} ${cls}`} disabled=${rest.disabled || busy} ...${rest}>${children}</button>`;
export const Tag = ({ tone = '', dot, children }) => html`<span class=${`tag ${tone}`}>${dot && html`<i class="dt"></i>`}${children}</span>`;
export const Avatar = ({ name, lg, ink }) => html`<span class=${`avatar ${lg ? 'lg' : ''} ${ink ? 'ink' : ''}`}>${(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}</span>`;

export function Field({ label, error, hint, children }) {
  return html`<label class=${`field ${error ? 'err' : ''}`}>
    ${label && html`<span class="lbl">${label}</span>`}
    ${children}
    ${error ? html`<div class="msg" role="alert"><${Ic} n="alert" s=${15} w=${2.2} />${error}</div>` : hint && html`<div class="hint">${hint}</div>`}
  </label>`;
}
export const Check = ({ checked, onChange, locked, children }) => html`<label class=${`check ${locked ? 'locked' : ''}`}>
  <input type="checkbox" checked=${checked} disabled=${locked} onChange=${(e) => onChange(e.target.checked)} />
  <span class="box"><${Ic} n="check" s=${16} w=${3} /></span>
  <span class="txt">${children}</span>
</label>`;
export const Toggle = ({ on, onChange, label }) => html`<button class=${`toggle ${on ? 'on' : ''}`} role="switch" aria-checked=${on} aria-label=${label} onClick=${() => onChange(!on)}></button>`;
export const Seg = ({ value, onChange, options }) => html`<div class="seg">${options.map(([v, l]) => html`<button class=${value === v ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;

export function Acc({ title, children, open: o = false }) {
  const [open, setOpen] = useState(o);
  return html`<div class=${`acc ${open ? 'open' : ''}`}>
    <button onClick=${() => setOpen(!open)} aria-expanded=${open}>${title}<${Ic} n="chev" s=${20} /></button>
    ${open && html`<div class="body">${children}</div>`}
  </div>`;
}

// ---------- טבעת: המוטיב של LOOP ----------
export function Ring({ size = 120, stroke = 10, value = 0, track = 'var(--paper-2)', color = 'var(--ink)', children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => { const t = setTimeout(() => setV(Math.max(0, Math.min(1, value))), 60); return () => clearTimeout(t); }, [value]);
  return html`<div class="ring-wrap" style=${`width:${size}px;height:${size}px`}>
    <svg width=${size} height=${size}><circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${track} stroke-width=${stroke} />
      <circle class="ring-arc" cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} /></svg>
    <div class="in">${children}</div>
  </div>`;
}
/** ארבעת שלבי ההמלצה, כרצף של נקודות מחוברות. */
export const Loop4 = ({ step, labels }) => html`<div class="loop4">${labels.map((l, i) => html`<div class=${`st ${i < step ? 'done' : ''} ${i === step - 1 && step < 4 ? 'now' : ''}`}><i></i><span>${l}</span></div>`)}</div>`;

/** עיטור גרפי: טבעות קונצנטריות. משמש כ"תמונה" עד שיגיעו חומרי המותג. */
// מעברי הצבע של המותג (v2 – gradient system): [עליון, אמצע, תחתון]
const ARTS = [
  ['#6689fd', '#8ac1f9', '#e9ff92'], ['#6588fc', '#76c2ff', '#9fffed'], ['#6689fd', '#b993fa', '#feb2e1'], ['#6689fd', '#b3a0e0', '#ffb671'],
];
export const artOf = (seed) => { let h = 0; for (const ch of String(seed || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ARTS[h % ARTS.length]; };
export function Art({ seed, variant = 0, opacity = 1 }) {
  const [c1, c2, c3] = artOf(seed);
  const gid = `g${String(seed || '').replace(/\W/g, '')}${variant}`;
  let h = 0; for (const ch of String(seed || '')) h = (h * 17 + ch.charCodeAt(0)) >>> 0;
  const cx = 40 + (h % 60), cy = 20 + ((h >> 3) % 50);
  return html`<svg class="art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style=${`opacity:${opacity}`}>
    <defs><linearGradient id=${gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${c1} /><stop offset="0.5" stop-color=${c2} /><stop offset="1" stop-color=${c3} /></linearGradient></defs>
    <rect width="100" height="100" fill=${`url(#${gid})`} />
    ${[46, 34, 22].map((r, i) => html`<circle cx=${cx + variant * 6} cy=${cy} r=${r} fill="none" stroke="#fff" stroke-width="0.6" opacity=${0.22 + i * 0.12} />`)}
  </svg>`;
}
export const artBg = (seed) => artOf(seed)[0];

// ---------- שכבות גלובליות ----------
const layer = { banner: null, toast: null, dialog: null, subs: new Set() };
const emit = () => layer.subs.forEach((f) => f());
let bannerT, toastT;
/** הודעת מערכת שנופלת מלמעלה, כמו Push או SMS במכשיר. */
export function notify(b) {
  layer.banner = { ...b, id: Math.random() }; emit();
  clearTimeout(bannerT); bannerT = setTimeout(() => { layer.banner = { ...layer.banner, out: true }; emit(); setTimeout(() => { layer.banner = null; emit(); }, 380); }, b.ms || 5200);
}
export function toast(text, bad) { layer.toast = { text, bad, id: Math.random() }; emit(); clearTimeout(toastT); toastT = setTimeout(() => { layer.toast = null; emit(); }, 2600); }
/** דיאלוג אישור בתוך המכשיר. מחזיר Promise עם true/false. */
export const ask = (o) => new Promise((res) => { layer.dialog = { ...o, res }; emit(); });
/** גיליון תחתון עם תוכן חופשי. */
export const sheet = (render) => new Promise((res) => { layer.dialog = { render, res }; emit(); });
const closeDialog = (v) => { const d = layer.dialog; layer.dialog = null; emit(); d?.res(v); };
export const closeSheet = closeDialog;
export const report = (res, okText) => { if (!res.ok) { toast(res.error, true); return false; } if (okText) toast(okText); return true; };

export function Layers() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((x) => x + 1); layer.subs.add(f); return () => layer.subs.delete(f); }, []);
  const b = layer.banner, t = layer.toast, d = layer.dialog;
  return html`
    ${b && html`<div class=${`banner ${b.out ? 'out' : ''}`} key=${b.id} onClick=${() => { b.onClick?.(); layer.banner = null; emit(); }} role="status">
      <span class="appico">${b.icon === 'sms' ? html`<${Ic} n="sms" s=${20} style="color:#7dd957" />` : html`<svg width="22" height="22" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="#d2fb3c" stroke-width="3.4" /></svg>`}</span>
      <div class="grow"><div class="row between"><span class="b-t">${b.title}</span><span class="tiny mute">עכשיו</span></div><div class="b-b">${b.body}</div></div>
    </div>`}
    ${t && html`<div class=${`toast ${t.bad ? 'bad' : ''}`} key=${t.id} role="status">${t.bad ? html`<${Ic} n="alert" s=${18} />` : html`<${Ic} n="check" s=${18} w=${2.4} />`}${t.text}</div>`}
    ${d && html`<div class="scrim" onClick=${(e) => e.target === e.currentTarget && closeDialog(false)}>
      <div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>
        ${d.render ? d.render(closeDialog) : html`
          <h2 class="h-md">${d.title}</h2>
          ${d.body && html`<p class="lead">${d.body}</p>`}
          <div class="col gap-12 mt-24">
            <${Btn} kind=${d.danger ? '' : ''} style=${d.danger ? 'background:var(--coral);color:#fff' : ''} onClick=${() => closeDialog(true)}>${d.confirm || 'אישור'}<//>
            <${Btn} kind="ghost" onClick=${() => closeDialog(false)}>${d.cancel || 'ביטול'}<//>
          </div>`}
      </div>
    </div>`}`;
}

export function useTimer(sec, deps = []) {
  const [left, setLeft] = useState(sec);
  useEffect(() => { setLeft(sec); const id = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000); return () => clearInterval(id); }, deps);
  return left;
}
export const useFocus = () => { const r = useRef(); useEffect(() => { setTimeout(() => r.current?.focus(), 350); }, []); return r; };
/** כפתור שמראה "בטעינה" לרגע, כדי שהפעולה תרגיש כמו קריאה לשרת. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = (fn, ms = 650) => { if (busy) return; setBusy(true); setTimeout(() => { setBusy(false); fn(); }, ms); };
  return [busy, run];
}
