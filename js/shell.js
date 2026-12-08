// מעטפת הבקאופיס: ניתוב (hash), תפריט צד וסרגל עליון.
import { html, useState, useEffect } from './lib.js';
import { db, me, logout, setTheme, business, attention } from './store.js';
import { Icon, Button, Avatar, Dropdown, Badge, confirmDialog } from './ui.js';
import { ALL_ROLES, isBizRole } from './logic.js';
import { branchName } from './store.js';

export function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?');
  return { path, parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export const go = (p) => { location.hash = p; };
/** מסך עם טופס מסמן dirty=true; מעבר למסך אחר יבקש אישור (אזהרה על שינויים שלא נשמרו). */
export const guard = { dirty: false };
window.addEventListener('beforeunload', (e) => { if (guard.dirty) { e.preventDefault(); e.returnValue = ''; } });

export function useRoute() {
  const [route, setRoute] = useState(parseHash());
  useEffect(() => {
    let current = location.hash;
    const on = async () => {
      if (location.hash === current) return;
      if (guard.dirty) {
        const target = location.hash;
        history.replaceState(null, '', current || '#/');
        const ok = await confirmDialog({ title: 'יש שינויים שלא נשמרו', body: 'אם תצא/י מהמסך עכשיו, השינויים שלא נשמרו יאבדו.', confirm: 'יציאה בלי לשמור', cancel: 'להישאר במסך', danger: true });
        if (!ok) return;
        guard.dirty = false;
        current = target;
        history.replaceState(null, '', target);
      } else current = location.hash;
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** biz: מי מצד העסק רואה את הפריט (true = מנהל רשת ומנהל סניף, 'network' = מנהל רשת בלבד). פריט בלי biz מוצג לצוות LOOP בלבד. */
const NAV = [
  { group: 'ראשי', items: [
    { to: '/', icon: 'dashboard', label: 'לוח בקרה', match: (p) => p === '/', biz: true },
    { to: '/campaigns', icon: 'campaign', label: 'קמפיינים', biz: true },
    { to: '/analytics', icon: 'trend', label: 'אנליטיקה', biz: 'network' },
  ] },
  { group: 'לקוחות', items: [
    { to: '/customers', icon: 'users', label: 'לקוחות לופ', match: (p) => p === '/customers' || p.startsWith('/profile'), count: 'blocked', biz: 'network' },
    { to: '/customers/import', icon: 'upload', label: 'ייבוא לקוחות' },
  ] },
  { group: 'כספים', items: [
    { to: '/transactions', icon: 'card', label: 'עסקאות', count: 'pendingTx', biz: true },
    { to: '/redemptions', icon: 'qr', label: 'קודי מימוש', count: 'codes', biz: true },
    { to: '/rewards', icon: 'wallet', label: 'תגמולים וארנקים' },
    { to: '/withdrawals', icon: 'withdraw', label: 'משיכות', count: 'withdrawals' },
    { to: '/settlement', icon: 'settle', label: 'התחשבנות עם העסק', biz: 'network' },
  ] },
  { group: 'דיווח', items: [{ to: '/reports', icon: 'report', label: 'דוח לעסק', biz: 'network' }] },
  { group: 'תוכן באפליקציה', items: [
    { to: '/content', icon: 'grid', label: 'Discover ופיד' },
    { to: '/gamification', icon: 'gift', label: 'גיימיפיקציה' },
  ] },
  { group: 'ניהול', items: [
    { to: '/businesses', icon: 'building', label: 'עסקים' },
    { to: '/partners', icon: 'list', label: 'פרטי העסק וסניפים' },
    { to: '/integrations', icon: 'external', label: 'אינטגרציות' },
    { to: '/automations', icon: 'play', label: 'אוטומציות' },
    { to: '/terms', icon: 'terms', label: 'תקנון' },
    { to: '/notifications', icon: 'bell', label: 'התראות' },
    { to: '/team', icon: 'shield', label: 'צוות והרשאות' },
    { to: '/audit', icon: 'clock', label: 'יומן שינויים' },
    { to: '/settings', icon: 'settings', label: 'הגדרות' },
  ] },
];
const visible = (it, admin) => !isBizRole(admin.role) || it.biz === true || (it.biz === 'network' && admin.role === 'biz_network');
/** האם מותר לתפקיד להיכנס לנתיב. משמש גם את הנתב, כדי שקישור ישיר לא יעקוף את התפריט. */
export function routeAllowed(path, admin) {
  if (!isBizRole(admin.role)) return true;
  if (path.startsWith('/profile')) return admin.role === 'biz_network';
  const items = NAV.flatMap((g) => g.items).filter((it) => visible(it, admin));
  return items.some((it) => (it.to === '/' ? path === '/' : path === it.to || path.startsWith(it.to + '/'))) && path !== '/customers/import';
}

export function Shell({ route, crumbs, children }) {
  const [open, setOpen] = useState(false);
  const admin = me();
  const biz = business();
  const att = attention();
  useEffect(() => setOpen(false), [route.path]);
  const isActive = (it) => (it.match ? it.match(route.path) : route.path === it.to || route.path.startsWith(it.to + '/'));
  const doLogout = async () => {
    if (await confirmDialog({ title: 'התנתקות', body: 'להתנתק מהבקאופיס?', confirm: 'התנתקות' })) { guard.dirty = false; logout(); }
  };
  return html`<div class="shell">
    ${open && html`<div class="scrim" onClick=${() => setOpen(false)}></div>`}
    <aside class=${`sidebar ${open ? 'open' : ''}`}>
      <div class="brand"><span class="brand-mark" aria-hidden="true"></span><div><span class="wordmark" role="img" aria-label="loop"></span><span>${isBizRole(admin.role) ? 'פאנל עסקי' : 'בקאופיס'}</span></div></div>
      ${isBizRole(admin.role) ? html`<div class="biz-switch">
        <span class="biz-logo">${biz.short}</span>
        <div class="grow"><div class="strong">${biz.name}</div><div class="muted small">${admin.role === 'biz_branch' ? `סניף ${branchName(admin.branchId)}` : `${biz.code} · פאנל עסקי`}</div></div>
      </div>` : html`<a class="biz-switch" href="#/businesses" title="החלפת עסק" style="text-decoration:none;color:inherit">
        <span class="biz-logo">${biz.short}</span>
        <div class="grow"><div class="strong">${biz.name}</div><div class="muted small">${biz.code} · ${biz.branches.filter((b) => b.active).length} סניפים</div></div>
        <${Icon} name="chevDown" size=${15} />
      </a>`}
      <nav class="nav">
        ${NAV.map((g) => ({ ...g, items: g.items.filter((it) => visible(it, admin)) })).filter((g) => g.items.length).map((g) => html`<div class="nav-group">${g.group}</div>
          ${g.items.map((it) => html`<a href=${`#${it.to}`} class=${isActive(it) ? 'active' : ''}>
            <${Icon} name=${it.icon} size=${17} /><span>${it.label}</span>${it.count && att[it.count] > 0 && html`<span class="cnt">${att[it.count]}</span>`}
          </a>`)}`)}
      </nav>
      <div class="side-user">
        <div class="grow"><div class="strong">${admin.name}</div><div class="muted small">${ALL_ROLES[admin.role].label}</div></div>
        <${Button} variant="ghost" size="sm" icon="logout" onClick=${doLogout} title="התנתקות" aria-label="התנתקות" />
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <${Button} variant="ghost" size="sm" icon="menu" class="menu-btn" onClick=${() => setOpen(true)} aria-label="תפריט" />
        <div class="crumbs grow">${crumbs.map((c, i) => html`${i > 0 && html`<span>/</span>`}${c.to && i < crumbs.length - 1 ? html`<a href=${`#${c.to}`}>${c.label}</a>` : html`<b>${c.label}</b>`}`)}</div>
        <${Badge} tone="amber">סביבת הדגמה<//>
        ${html`<${Button} size="sm" icon="external" onClick=${() => window.open('app/', 'loop-app')} title="פתיחת אפליקציית המשתמש בלשונית חדשה">אפליקציית המשתמש<//>`}
        <${Button} variant="ghost" size="sm" icon=${db.theme === 'dark' ? 'sun' : 'moon'} onClick=${() => setTheme(db.theme === 'dark' ? 'light' : 'dark')} title="מצב תצוגה" aria-label="החלפת מצב תצוגה" />
        <${Dropdown} icon="user" variant="ghost" size="sm" label=${admin.name} items=${[
          !isBizRole(admin.role) && { label: 'צוות והרשאות', icon: 'shield', onClick: () => go('/team') },
          !isBizRole(admin.role) && { label: 'הגדרות', icon: 'settings', onClick: () => go('/settings') },
          !isBizRole(admin.role) && '-',
          { label: 'התנתקות', icon: 'logout', onClick: doLogout },
        ]} />
      </header>
      <main class="page">${children}</main>
    </div>
  </div>`;
}

/** לשוניות הקמפיין המשותפות לשלושת מסכי הקמפיין (תוכן, כלכלי, סטטוס). */
export function CampaignTabs({ id, value }) {
  const tabs = [
    { id: 'edit', label: 'תוכן ופרטי קמפיין', icon: 'edit', to: id ? `/campaigns/${id}/edit` : '/campaigns/new' },
    { id: 'economics', label: 'הגדרות כלכליות', icon: 'lock', to: id && `/campaigns/${id}/economics` },
    { id: 'status', label: 'סטטוס וביצועים', icon: 'trend', to: id && `/campaigns/${id}` },
  ];
  return html`<div class="tabs">${tabs.map((t) => t.to
    ? html`<a href=${`#${t.to}`} class=${t.id === value ? 'on' : ''}><${Icon} name=${t.icon} size=${14} />${t.label}</a>`
    : html`<button disabled title="יש לשמור את הקמפיין כטיוטה קודם" style="opacity:.5;cursor:not-allowed"><${Icon} name=${t.icon} size=${14} />${t.label}</button>`)}</div>`;
}
