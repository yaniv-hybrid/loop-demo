// ערכת רכיבי ה-UI של הבקאופיס.
import { html, useState, useEffect, useRef, useMemo } from './lib.js';
import { initials } from './logic.js';

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  campaign: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  withdraw: '<path d="M12 17V3"/><path d="m6 9 6-6 6 6"/><path d="M5 21h14"/>',
  settle: '<path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 23-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  terms: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevLeft: '<path d="m15 18-6-6 6-6"/>',
  chevRight: '<path d="m9 18 6-6-6-6"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  play: '<path d="M6 4l13 8-13 8V4z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M17 20h4v-3"/>',
  alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  undo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  trend: '<path d="m23 6-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.500-5a2.5 2.5 0 0 1 0 5"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/>',
  snow: '<path d="M12 2v20M4 6l16 12M20 6 4 18"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
};
export function Icon({ name, size = 16 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] || '' }}></svg>`;
}

export function Button({ variant = '', size = '', icon, children, class: cls = '', type = 'button', ...rest }) {
  const iconOnly = icon && (children == null || children === false || (Array.isArray(children) && !children.length));
  return html`<button type=${type} class=${`btn ${variant} ${size} ${iconOnly ? 'icon' : ''} ${cls}`} ...${rest}>
    ${icon && html`<${Icon} name=${icon} size=${size === 'sm' ? 14 : 16} />`}${children}
  </button>`;
}
export const Badge = ({ tone = '', dot, children }) => html`<span class=${`badge ${tone}`}>${dot && html`<i></i>`}${children}</span>`;
export const StatusBadge = ({ map, value }) => { const m = map[value] || { label: value, tone: '' }; return html`<${Badge} tone=${m.tone} dot>${m.label}<//>`; };
export const Avatar = ({ name, lg }) => html`<span class=${`avatar ${lg ? 'lg' : ''}`}>${initials(name)}</span>`;

export function Card({ title, icon, actions, children, flush, foot, class: cls = '' }) {
  return html`<section class=${`card ${cls}`}>
    ${(title || actions) && html`<div class="card-head"><h2>${icon && html`<${Icon} name=${icon} />`}${title}</h2>${actions && html`<div class="row">${actions}</div>`}</div>`}
    <div class=${`card-body ${flush ? 'flush' : ''}`}>${children}</div>
    ${foot && html`<div class="card-foot">${foot}</div>`}
  </section>`;
}
export function Field({ label, required, hint, error, counter, children, class: cls = '' }) {
  return html`<div class=${`field ${error ? 'has-err' : ''} ${cls}`}>
    ${label && html`<label><span>${label}${required && html`<span class="req">*</span>`}</span>${counter && html`<span class="counter">${counter}</span>`}</label>`}
    ${children}
    ${error ? html`<div class="err">${error}</div>` : hint ? html`<div class="hint">${hint}</div>` : null}
  </div>`;
}
export const Toggle = ({ checked, onChange, disabled, label }) => html`<span class="row"><button type="button" role="switch" aria-checked=${!!checked} aria-label=${label || ''} class=${`toggle ${checked ? 'on' : ''}`} disabled=${disabled} onClick=${() => onChange(!checked)}></button>${label && html`<span>${label}</span>`}</span>`;
export const Seg = ({ options, value, onChange, disabled }) => html`<div class="seg">${options.map((o) => html`<button type="button" class=${o.value === value ? 'on' : ''} disabled=${disabled} onClick=${() => onChange(o.value)}>${o.icon && html`<${Icon} name=${o.icon} size=${14} />`}${o.label}</button>`)}</div>`;
export const Search = ({ value, onInput, placeholder, maxlength = 50 }) => html`<div class="search"><${Icon} name="search" size=${15} /><input class="input" type="search" value=${value} maxlength=${maxlength} placeholder=${placeholder} onInput=${(e) => onInput(e.target.value)} /></div>`;
export const Note = ({ tone = '', icon = 'info', children }) => html`<div class=${`note ${tone}`}><${Icon} name=${icon} /><div>${children}</div></div>`;
export const Empty = ({ icon = 'search', title, text, children }) => html`<div class="empty"><div class="ico"><${Icon} name=${icon} size=${22} /></div><h3>${title}</h3>${text && html`<p>${text}</p>`}${children && html`<div class="mt-12 row" style="justify-content:center">${children}</div>`}</div>`;
export const Kpi = ({ label, value, sub, icon }) => html`<div class="card kpi"><div class="k-label">${label}${icon && html`<span class="k-ico"><${Icon} name=${icon} size=${15} /></span>`}</div><div class="k-val num">${value}</div>${sub && html`<div class="k-sub">${sub}</div>`}</div>`;
export const PageHead = ({ title, sub, badge, children }) => html`<div class="page-head"><div><div class="row"><h1>${title}</h1>${badge}</div>${sub && html`<p class="sub">${sub}</p>`}</div><div class="row wrap">${children}</div></div>`;
export const Tabs = ({ tabs, value, onChange }) => html`<div class="tabs" role="tablist">${tabs.map((t) => html`<button role="tab" class=${t.id === value ? 'on' : ''} onClick=${() => onChange(t.id)}>${t.icon && html`<${Icon} name=${t.icon} size=${14} />`}${t.label}${t.count != null && html`<span class="n">${t.count}</span>`}</button>`)}</div>`;
export const Dl = ({ items }) => html`<dl class="dl">${items.filter(Boolean).map(([k, v]) => html`<dt>${k}</dt><dd>${v ?? '—'}</dd>`)}</dl>`;
export const Ltr = ({ children }) => html`<span class="ltr num">${children}</span>`;

// ---------- חלונות ----------
export function Modal({ title, onClose, children, footer, size = '' }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onClose && onClose();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  return html`<div class="overlay" onMouseDown=${(e) => e.target === e.currentTarget && onClose && onClose()}>
    <div class=${`modal ${size}`} role="dialog" aria-modal="true">
      <div class="modal-head"><h2>${title}</h2>${onClose && html`<${Button} variant="ghost" size="sm" icon="x" onClick=${onClose} aria-label="סגירה" />`}</div>
      <div class="modal-body">${children}</div>
      ${footer && html`<div class="modal-foot">${footer}</div>`}
    </div>
  </div>`;
}
export function Drawer({ title, onClose, children, footer }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  return html`<div class="overlay" style="place-items:stretch;padding:0" onMouseDown=${(e) => e.target === e.currentTarget && onClose()}>
    <aside class="drawer" role="dialog" aria-modal="true">
      <div class="modal-head"><h2>${title}</h2><${Button} variant="ghost" size="sm" icon="x" onClick=${onClose} aria-label="סגירה" /></div>
      <div class="drawer-body">${children}</div>
      ${footer && html`<div class="modal-foot">${footer}</div>`}
    </aside>
  </div>`;
}
export function Dropdown({ label, icon = 'more', items, variant = '', size = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, [open]);
  const list = items.filter(Boolean);
  if (!list.length) return null;
  return html`<span class="dd" ref=${ref}>
    <${Button} variant=${variant} size=${size} icon=${icon} onClick=${(e) => { e.stopPropagation(); setOpen(!open); }} aria-label=${label || 'פעולות נוספות'}>${label}<//>
    ${open && html`<div class="dd-menu" onClick=${(e) => e.stopPropagation()}>${list.map((it) => it === '-' ? html`<hr />` : html`<button class=${it.danger ? 'danger' : ''} disabled=${it.disabled} title=${it.title || ''} onClick=${() => { setOpen(false); it.onClick(); }}>${it.icon && html`<${Icon} name=${it.icon} size=${15} />`}${it.label}</button>`)}</div>`}
  </span>`;
}

// ---------- הודעות קופצות ואישורים ----------
let pushToast = () => {}, pushDialog = () => {};
export const toast = (msg, tone = 'ok') => pushToast({ id: Math.random(), msg, tone });
/** חלון אישור. מחזיר Promise: false בביטול, true באישור, או את הטקסט שהוזן כשמבקשים סיבה (input). */
export const confirmDialog = (opts) => new Promise((resolve) => pushDialog({ ...opts, resolve }));
/** מציג הודעה לפי תוצאת פעולה מה-store. מחזיר true אם הצליחה. */
export function report(res, okMsg) {
  if (res.ok) { if (okMsg) toast(okMsg); return true; }
  toast(res.error, 'err');
  return false;
}
export function Overlays() {
  const [toasts, setToasts] = useState([]);
  const [dlg, setDlg] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    pushToast = (t) => { setToasts((l) => [...l.slice(-2), t]); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 3800); };
    pushDialog = (d) => { setText(d.input?.value || ''); setErr(''); setDlg(d); };
  }, []);
  const close = (val) => { dlg.resolve(val); setDlg(null); };
  const ok = () => {
    if (dlg.input) { if (dlg.input.required !== false && !text.trim()) return setErr(dlg.input.error || 'שדה חובה'); return close(text.trim() || true); }
    close(true);
  };
  return html`
    ${dlg && html`<${Modal} title=${dlg.title} onClose=${() => close(false)} footer=${html`
        <${Button} variant=${dlg.danger ? 'danger' : 'primary'} onClick=${ok}>${dlg.confirm || 'אישור'}<//>
        <${Button} onClick=${() => close(false)}>${dlg.cancel || 'ביטול'}<//>`}>
      <div class="col gap-12">
        ${dlg.body && html`<div style="color:var(--text-2)">${dlg.body}</div>`}
        ${dlg.input && html`<${Field} label=${dlg.input.label} required=${dlg.input.required !== false} error=${err} counter=${dlg.input.max ? `${text.length}/${dlg.input.max}` : null}>
          <textarea class="textarea" maxlength=${dlg.input.max || 300} placeholder=${dlg.input.placeholder || ''} value=${text} onInput=${(e) => { setText(e.target.value); setErr(''); }}></textarea>
        <//>`}
      </div>
    <//>`}
    <div class="toasts" aria-live="polite">${toasts.map((t) => html`<div class=${`toast ${t.tone}`} key=${t.id}><${Icon} name=${t.tone === 'err' ? 'alert' : 'check'} />${t.msg}</div>`)}</div>`;
}

// ---------- טבלת נתונים ----------
/** cols: [{ label, render(row), sort(row)?, cls? }]. תומך במיון, עימוד ובחירת שורות. */
export function DataTable({ cols, rows, rowKey = (r) => r.id, onRow, pageSize = 12, empty, selected, onSelect, rowClass, initialSort, noun = 'רשומות' }) {
  const [sort, setSort] = useState(initialSort || null);
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = cols[sort.i];
    if (!col?.sort) return rows;
    const out = [...rows].sort((a, b) => { const x = col.sort(a), y = col.sort(b); return x < y ? -1 : x > y ? 1 : 0; });
    return sort.desc ? out.reverse() : out;
  }, [rows, sort, cols]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = sorted.slice((cur - 1) * pageSize, cur * pageSize);
  const allOn = onSelect && slice.length > 0 && slice.every((r) => selected.has(rowKey(r)));
  const toggleAll = () => { const s = new Set(selected); slice.forEach((r) => (allOn ? s.delete(rowKey(r)) : s.add(rowKey(r)))); onSelect(s); };
  const toggle = (k) => { const s = new Set(selected); s.has(k) ? s.delete(k) : s.add(k); onSelect(s); };
  if (!rows.length) return empty || html`<${Empty} title="אין נתונים להצגה" />`;
  const nums = [];
  for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - cur) <= 1) nums.push(p); else if (nums[nums.length - 1] !== '…') nums.push('…');
  return html`<div class="tbl-wrap"><table class="tbl">
      <thead><tr>
        ${onSelect && html`<th class="w1"><input type="checkbox" checked=${allOn} onChange=${toggleAll} aria-label="בחירת כל השורות בעמוד" /></th>`}
        ${cols.map((c, i) => html`<th class=${`${c.cls || ''} ${c.sort ? 'sortable' : ''}`} onClick=${c.sort ? () => setSort(sort?.i === i ? (sort.desc ? null : { i, desc: true }) : { i, desc: false }) : null}>${c.label}${sort?.i === i ? (sort.desc ? ' ↓' : ' ↑') : ''}</th>`)}
      </tr></thead>
      <tbody>${slice.map((r) => html`<tr key=${rowKey(r)} class=${`${onRow ? 'click' : ''} ${rowClass ? rowClass(r) : ''}`} onClick=${onRow ? () => onRow(r) : null}>
        ${onSelect && html`<td class="w1" onClick=${(e) => e.stopPropagation()}><input type="checkbox" checked=${selected.has(rowKey(r))} onChange=${() => toggle(rowKey(r))} aria-label="בחירת שורה" /></td>`}
        ${cols.map((c) => html`<td class=${c.cls || ''}>${c.render(r)}</td>`)}
      </tr>`)}</tbody>
    </table></div>
    <div class="tbl-foot">
      <span>מציג ${sorted.length ? (cur - 1) * pageSize + 1 : 0}–${Math.min(cur * pageSize, sorted.length)} מתוך ${sorted.length.toLocaleString('he-IL')} ${noun}</span>
      ${pages > 1 && html`<div class="pager">
        <button disabled=${cur === 1} onClick=${() => setPage(cur - 1)} aria-label="העמוד הקודם">›</button>
        ${nums.map((p) => p === '…' ? html`<span>…</span>` : html`<button class=${p === cur ? 'on' : ''} onClick=${() => setPage(p)}>${p}</button>`)}
        <button disabled=${cur === pages} onClick=${() => setPage(cur + 1)} aria-label="העמוד הבא">‹</button>
      </div>`}
    </div>`;
}
export const UserCell = ({ name, sub, href }) => html`<div class="cell-user"><div>${href ? html`<a href=${href} onClick=${(e) => e.stopPropagation()}><b>${name}</b></a>` : html`<b>${name}</b>`}${sub && html`<span>${sub}</span>`}</div></div>`;
export const Stages = ({ step, cancelled }) => html`<span class="stages" title=${['נשלחה', 'נפתחה', 'נרשם', 'רכש'][step - 1]}>${[1, 2, 3, 4].map((i) => html`<i class=${i <= step ? (cancelled && i === 4 ? 'x' : 'on') : ''}></i>`)}</span>`;
