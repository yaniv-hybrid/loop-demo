// ריבוי עסקים (B-02a), משתמשי עסק, אינטגרציות (API / Webhooks) וקודי מימוש במועדון.
import { html, useState } from '../lib.js';
import {
  db, scope, business, bid, branchName, can, me, userById, campaignById, profileKey, campaignStats,
  setBusiness, createBusiness, setBusinessActive, bizUsers, saveBizUser,
  checkCode, redeemCode, voidCode, extendCode,
  WEBHOOK_EVENTS, createApiKey, revokeApiKey, saveWebhook, deleteWebhook, testWebhook, saveIntegration, syncNow,
} from '../store.js';
import {
  Button, PageHead, Search, Card, DataTable, Badge, StatusBadge, Empty, Note, Kpi, Dl, Ltr, Tabs, Modal, Field, Toggle, Seg, UserCell, Icon, Dropdown,
  toast, confirmDialog, report,
} from '../ui.js';
import { go } from '../shell.js';
import { fmtDate, fmtDateTime, fmtNum, money, ago, fullName, nowIso, BIZ_ROLES, isBizRole, CODE_STATUS, PAYMENT_MODEL, isEmail } from '../logic.js';

const Select = ({ value, onChange, options, label, disabled }) => html`<select class="input select" aria-label=${label} disabled=${disabled} value=${value} onChange=${(e) => onChange(e.target.value)}>
  ${options.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>`;
const Input = ({ value, onInput, ...rest }) => html`<input class="input" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} ...${rest} />`;
const uName = (id) => fullName(userById(id));

// ============================================================ B-02a · בחירת עסק
export function Businesses() {
  const allowed = can('partners.manage');
  const [q, setQ] = useState('');
  const [create, setCreate] = useState(null);
  const term = q.trim().toLowerCase();
  const list = db.businesses.filter((b) => !term || b.name.toLowerCase().includes(term) || b.code.toLowerCase().includes(term));
  const stat = (b) => {
    const camps = db.campaigns.filter((c) => c.businessId === b.id);
    const ids = new Set(camps.map((c) => c.id));
    const txs = db.txs.filter((t) => ids.has(t.campaignId) && t.status === 'approved');
    return { camps: camps.length, live: camps.filter((c) => c.status === 'active').length, customers: db.hpCustomers.filter((h) => h.businessId === b.id).length, purchases: txs.length, revenue: txs.reduce((s, t) => s + t.amount, 0) };
  };
  const choose = (b, to = '/campaigns') => { if (report(setBusiness(b.id))) { toast(`עובדים עכשיו מול ${b.name}`); go(to); } };
  const save = () => { const res = createBusiness(create); if (report(res, 'העסק נוסף. אפשר להגדיר סניפים ולייבא לקוחות')) { setCreate(null); go('/partners'); } };
  const toggle = async (b) => {
    if (b.active && !(await confirmDialog({ title: `השבתת ${b.name}`, danger: true, confirm: 'השבתה', body: 'העסק לא יוצג באפליקציה ולא יהיה אפשר להפעיל עבורו קמפיינים. הנתונים נשמרים.' }))) return;
    report(setBusinessActive(b.id, !b.active), b.active ? 'העסק הושבת' : 'העסק הופעל');
  };
  const cat = (id) => db.categories.find((c) => c.id === id);
  return html`
    <${PageHead} title="עסקים" sub="בוחרים את העסק שבהקשרו עובדים. כל המסכים (קמפיינים, לקוחות, עסקאות, התחשבנות ודוחות) מציגים את נתוני העסק שנבחר.">
      ${allowed && html`<${Button} variant="primary" icon="plus" onClick=${() => setCreate({ name: '', short: '', categoryId: db.categories.find((c) => c.active)?.id || '', notifyEmail: '', about: '' })}>עסק חדש<//>`}
    <//>
    <div class="row mb-16"><div style="width:320px;max-width:100%"><${Search} value=${q} onInput=${setQ} placeholder="חיפוש לפי שם עסק או מזהה" /></div></div>
    ${!list.length ? html`<${Card}><${Empty} title="לא נמצאו עסקים" /><//>` : html`<div class="grid g-auto">${list.map((b) => { const s = stat(b), cur = b.id === bid(), c = cat(b.categoryId); return html`
      <article class="card" key=${b.id} style=${`display:flex;flex-direction:column;${cur ? 'outline:2px solid var(--accent);outline-offset:-1px;' : ''}${b.active ? '' : 'border-style:dashed;opacity:.8'}`}>
        <div class="card-body col gap-12" style="flex:1">
          <div class="row gap-12">
            <span class="biz-logo" style="width:44px;height:44px;font-size:15px">${b.short}</span>
            <div class="grow"><div class="strong" style="font-size:15px">${b.name}</div><div class="muted small"><span class="ltr">${b.code}</span>${c ? ` · ${c.name}` : ''}</div></div>
            ${cur ? html`<${Badge} tone="accent" dot>נבחר<//>` : !b.active && html`<${Badge}>מושבת<//>`}
          </div>
          <div class="camp-meta">
            <div><span>סניפים</span><b class="num">${b.branches.length}</b></div>
            <div><span>קמפיינים (פעילים)</span><b class="num">${s.camps} (${s.live})</b></div>
            <div><span>לקוחות במאגר</span><b class="num">${fmtNum(s.customers)}</b></div>
            <div><span>מחזור רכישות</span><b class="num">${money(s.revenue)}</b></div>
          </div>
        </div>
        <div class="camp-actions">
          <${Button} size="sm" variant=${cur ? '' : 'primary'} onClick=${() => choose(b)}>${cur ? 'לקמפיינים' : 'בחירה'}<//>
          <${Button} size="sm" icon="list" onClick=${() => choose(b, '/partners')}>פרטים וסניפים<//>
          ${allowed && html`<${Dropdown} size="sm" items=${[{ label: b.active ? 'השבתת העסק' : 'הפעלת העסק', icon: b.active ? 'pause' : 'play', danger: b.active, onClick: () => toggle(b) }]} />`}
        </div>
      </article>`; })}</div>`}
    ${create && html`<${Modal} title="עסק חדש" onClose=${() => setCreate(null)} footer=${html`<${Button} variant="primary" onClick=${save}>הוספת העסק<//><${Button} onClick=${() => setCreate(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <div class="grid g2">
          <${Field} label="שם העסק" required><${Input} value=${create.name} onInput=${(v) => setCreate({ ...create, name: v })} maxlength="60" /><//>
          <${Field} label="קיצור ללוגו" hint="עד 2 תווים"><${Input} value=${create.short} onInput=${(v) => setCreate({ ...create, short: v.slice(0, 2) })} maxlength="2" style="max-width:90px" /><//>
        </div>
        <${Field} label="קטגוריה" hint="לפיה העסק מוצג ב-Discover"><${Select} label="קטגוריה" value=${create.categoryId} onChange=${(v) => setCreate({ ...create, categoryId: v })} options=${[['', 'ללא קטגוריה'], ...db.categories.filter((c) => c.active).map((c) => [c.id, c.name])]} /><//>
        <${Field} label="אימייל להתראות רכישה" error=${create.notifyEmail && !isEmail(create.notifyEmail) ? 'כתובת האימייל אינה תקינה' : ''}><${Input} type="email" class="input ltr" value=${create.notifyEmail} onInput=${(v) => setCreate({ ...create, notifyEmail: v })} /><//>
        <${Field} label="תיאור" counter=${`${create.about.length}/300`}><textarea class="textarea" maxlength="300" value=${create.about} onInput=${(e) => setCreate({ ...create, about: e.target.value })}></textarea><//>
        <${Note} tone="gray">מזהה העסק נקבע אוטומטית. אחרי ההוספה מגדירים סניפים, מייבאים את מאגר הלקוחות ויוצרים קמפיין ראשון.<//>
      </div>
    <//>`}`;
}

// ============================================================ משתמשי העסק (מוצג במסך "פרטי העסק וסניפים")
export function BizUsersCard() {
  const allowed = can('partners.manage');
  const biz = business();
  const [edit, setEdit] = useState(null);
  const save = () => { if (report(saveBizUser(edit), edit.id ? 'המשתמש עודכן' : 'המשתמש נוסף. נשלחה הזמנה באימייל')) setEdit(null); };
  const cols = [
    { label: 'משתמש', sort: (a) => a.name, render: (a) => html`<${UserCell} name=${a.name} sub=${html`<${Ltr}>${a.email}<//>`} />` },
    { label: 'תפקיד', render: (a) => BIZ_ROLES[a.role].label },
    { label: 'סניף', render: (a) => (a.role === 'biz_branch' ? branchName(a.branchId) : 'כל הסניפים') },
    { label: 'סטטוס', render: (a) => (a.active ? html`<${Badge} tone="green" dot>פעיל<//>` : html`<${Badge} dot>מושבת<//>`) },
    { label: 'כניסה אחרונה', render: (a) => (a.lastLogin ? ago(a.lastLogin) : 'טרם נכנס/ה') },
    { label: '', cls: 'w1', render: (a) => allowed && html`<${Button} size="sm" icon="edit" onClick=${() => setEdit({ ...a })}>עריכה<//>` },
  ];
  return html`
    <${Card} title=${`משתמשי העסק (${bizUsers().length})`} icon="users" flush class="mt-16" actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${() => setEdit({ name: '', email: '', role: 'biz_network', branchId: biz.branches[0]?.id || '', twoFactor: false, active: true })}>משתמש חדש<//>`}>
      <${DataTable} cols=${cols} rows=${bizUsers()} noun="משתמשים" empty=${html`<${Empty} icon="users" title="אין משתמשים בצד העסק" text="מנהל רשת ומנהלי סניפים נכנסים לפאנל העסקי ורואים רק את הנתונים של העסק שלהם." />`} />
    <//>
    ${edit && html`<${Modal} title=${edit.id ? 'עריכת משתמש עסק' : 'משתמש עסק חדש'} onClose=${() => setEdit(null)} footer=${html`<${Button} variant="primary" onClick=${save}>שמירה<//><${Button} onClick=${() => setEdit(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="שם מלא" required><${Input} value=${edit.name} onInput=${(v) => setEdit({ ...edit, name: v })} maxlength="60" /><//>
        <${Field} label="אימייל" required><${Input} type="email" class="input ltr" value=${edit.email} onInput=${(v) => setEdit({ ...edit, email: v })} /><//>
        <${Field} label="תפקיד" hint=${BIZ_ROLES[edit.role].desc}><${Seg} value=${edit.role} onChange=${(v) => setEdit({ ...edit, role: v })} options=${Object.entries(BIZ_ROLES).map(([value, r]) => ({ value, label: r.label }))} /><//>
        ${edit.role === 'biz_branch' && html`<${Field} label="סניף" required><${Select} label="סניף" value=${edit.branchId} onChange=${(v) => setEdit({ ...edit, branchId: v })} options=${biz.branches.map((b) => [b.id, b.name])} /><//>`}
        <${Toggle} checked=${edit.twoFactor} onChange=${(v) => setEdit({ ...edit, twoFactor: v })} label="אימות דו-שלבי בכניסה" />
        <${Toggle} checked=${edit.active} onChange=${(v) => setEdit({ ...edit, active: v })} label="משתמש פעיל" />
      </div>
    <//>`}`;
}

// ============================================================ אינטגרציות
const API_DOC = `POST /v1/customers/batch        העלאה או עדכון של לקוחות (עד 1,000 בבקשה)
GET  /v1/customers/{id}          סטטוס לקוח וזכאות להמליץ
GET  /v1/purchases?from=&to=     רכישות בטווח תאריכים
POST /v1/purchases/{id}/activate סימון שהמנוי הופעל
POST /v1/codes/{code}/redeem     מימוש קוד בסניף

Authorization: Bearer <API key>`;
const HOOK_SAMPLE = `{
  "event": "purchase.approved",
  "transaction_id": "TX-10042",
  "campaign_code": "CMP-0007",
  "buyer": { "first_name": "...", "phone": "+9725..." },
  "referrer_customer_id": "MC-20014",
  "amount": 3000
}`;

export function Integrations() {
  const biz = business();
  const it = biz.integration;
  const allowed = can('partners.manage');
  const [hook, setHook] = useState(null);
  const [secret, setSecret] = useState(null);
  const keys = it.apiKeys;
  const activeKeys = keys.filter((k) => !k.revokedAt).length;

  const newKey = async () => {
    const label = await confirmDialog({ title: 'מפתח API חדש', confirm: 'יצירת מפתח', body: 'המפתח יוצג פעם אחת בלבד, מיד אחרי היצירה.', input: { label: 'תיאור המפתח', max: 60, placeholder: 'למשל: סביבת הייצור של ה-CRM' } });
    if (!label) return;
    const res = createApiKey(label);
    if (report(res)) setSecret(res.secret);
  };
  const revoke = async (k) => { if (await confirmDialog({ title: 'ביטול מפתח API', danger: true, confirm: 'ביטול המפתח', body: `כל מערכת שמשתמשת במפתח "${k.label}" תפסיק לעבוד מיד. הפעולה אינה הפיכה.` })) report(revokeApiKey(k.id), 'המפתח בוטל'); };
  const removeHook = async (w) => { if (await confirmDialog({ title: 'הסרת Webhook', danger: true, confirm: 'הסרה', body: html`לא יישלחו יותר אירועים אל <span class="ltr">${w.url}</span>.` })) report(deleteWebhook(w.id), 'ה-Webhook הוסר'); };
  const test = (w) => { const res = testWebhook(w.id); if (report(res)) toast(`נשלח אירוע בדיקה. תשובה: ${res.status}`); };
  const sync = () => { const res = syncNow(); report(res, res.ok ? `הסנכרון הושלם: ${fmtNum(res.count)} רשומות נבדקו` : ''); };
  const copy = async () => { try { await navigator.clipboard.writeText(secret); toast('המפתח הועתק'); } catch (e) { toast('לא ניתן להעתיק אוטומטית. יש לסמן ולהעתיק ידנית', 'err'); } };

  const keyCols = [
    { label: 'מפתח', render: (k) => html`<b>${k.label}</b><div class="muted small ltr">${k.prefix}…</div>` },
    { label: 'נוצר', render: (k) => html`${fmtDate(k.createdAt)} <span class="muted">· ${k.by}</span>` },
    { label: 'שימוש אחרון', render: (k) => (k.lastUsedAt ? ago(k.lastUsedAt) : 'טרם נעשה שימוש') },
    { label: 'סטטוס', render: (k) => (k.revokedAt ? html`<${Badge} dot>בוטל ${fmtDate(k.revokedAt)}<//>` : html`<${Badge} tone="green" dot>פעיל<//>`) },
    { label: '', cls: 'w1', render: (k) => allowed && !k.revokedAt && html`<${Button} size="sm" variant="danger-ghost" onClick=${() => revoke(k)}>ביטול<//>` },
  ];
  const hookCols = [
    { label: 'כתובת', render: (w) => html`<${Ltr}>${w.url}<//>` },
    { label: 'אירועים', render: (w) => html`<div class="row wrap" style="gap:4px">${w.events.map((e) => html`<${Badge} tone="outline">${WEBHOOK_EVENTS[e] || e}<//>`)}</div>` },
    { label: 'מסירה אחרונה', render: (w) => (w.lastAt ? html`<${Badge} tone=${w.lastStatus === 200 ? 'green' : 'red'}>${w.lastStatus}<//> <span class="muted small">${ago(w.lastAt)}</span>` : '—') },
    { label: 'פעיל', render: (w) => (w.active ? html`<${Badge} tone="green" dot>פעיל<//>` : html`<${Badge} dot>כבוי<//>`) },
    { label: '', cls: 'w1', render: (w) => allowed && html`<div class="row"><${Button} size="sm" icon="send" onClick=${() => test(w)}>בדיקה<//><${Button} size="sm" icon="edit" onClick=${() => setHook({ ...w, events: [...w.events] })} aria-label="עריכה" /><${Button} size="sm" icon="x" onClick=${() => removeHook(w)} aria-label="הסרה" /></div>` },
  ];
  const dlCols = [
    { label: 'מועד', sort: (d) => d.at, render: (d) => html`<span class="nowrap">${fmtDateTime(d.at)}</span>` },
    { label: 'אירוע', render: (d) => html`<${Ltr}>${d.event}<//>` }, { label: 'יעד', render: (d) => html`<span class="ltr muted">${d.url}</span>` },
    { label: 'תשובה', render: (d) => html`<${Badge} tone=${d.status === 200 ? 'green' : 'red'}>${d.status}<//>` }, { label: 'זמן', cls: 'end', render: (d) => html`<span class="num">${fmtNum(d.ms)} ms</span>` },
  ];

  return html`
    <${PageHead} title="אינטגרציות" sub=${`חיבור אוטומטי בין LOOP למערכות של ${biz.name}: סנכרון מאגר הלקוחות ב-API ודיווח אירועים ב-Webhooks, במקום קבצים ידניים.`} />
    ${!allowed && html`<div class="mb-16"><${Note} tone="gray" icon="lock">לתפקיד שלך יש הרשאת צפייה בלבד באינטגרציות.<//></div>`}
    <div class="grid g4 mb-16">
      <${Kpi} label="מצב העברת הנתונים" value=${it.mode === 'api' ? 'API' : 'קבצים'} sub=${it.mode === 'api' ? 'סנכרון אוטומטי' : 'ייבוא Excel / CSV ידני'} icon="settle" />
      <${Kpi} label="מפתחות API פעילים" value=${activeKeys} icon="lock" />
      <${Kpi} label="Webhooks פעילים" value=${it.webhooks.filter((w) => w.active).length} icon="send" />
      <${Kpi} label="סנכרון אחרון" value=${it.sync.lastSyncAt ? ago(it.sync.lastSyncAt) : '—'} sub=${it.sync.lastResult || 'טרם בוצע'} icon="clock" />
    </div>
    <div class="grid g2 mb-16">
      <${Card} title="סנכרון מאגר הלקוחות" icon="users">
        <div class="col gap-16">
          <${Field} label="מקור הנתונים" hint=${it.mode === 'api' ? 'העסק דוחף עדכונים ל-API, ו-LOOP מושכת את המאגר בתדירות שנקבעה. ייבוא קובץ נשאר זמין כגיבוי' : 'המאגר מתעדכן רק בייבוא קובץ ממסך "ייבוא לקוחות"'}>
            <${Seg} value=${it.mode} disabled=${!allowed} onChange=${(v) => report(saveIntegration({ mode: v }), 'נשמר')} options=${[{ value: 'manual', label: 'קבצים ידניים' }, { value: 'api', label: 'API אוטומטי' }]} /><//>
          ${it.mode === 'api' && html`
            <${Toggle} checked=${it.sync.enabled} disabled=${!allowed} onChange=${(v) => report(saveIntegration({ sync: { enabled: v } }), v ? 'הסנכרון המתוזמן הופעל' : 'הסנכרון המתוזמן כובה')} label="סנכרון מתוזמן" />
            <${Field} label="תדירות"><${Select} label="תדירות" disabled=${!allowed || !it.sync.enabled} value=${it.sync.frequency} onChange=${(v) => report(saveIntegration({ sync: { frequency: v } }), 'נשמר')} options=${[['hourly', 'כל שעה'], ['daily', 'פעם ביום (02:00)'], ['weekly', 'פעם בשבוע']]} /><//>
            ${!activeKeys && html`<${Note} tone="amber" icon="alert">אין מפתח API פעיל. יש ליצור מפתח ולמסור אותו לעסק.<//>`}
            ${can('import') && html`<div><${Button} icon="settle" disabled=${!activeKeys} onClick=${sync}>סנכרון עכשיו<//></div>`}`}
        </div>
      <//>
      <${Card} title="תיעוד ה-API" icon="file">
        <pre class="code">${API_DOC}</pre>
        <div class="muted small mt-12 mb-8">דוגמה לגוף Webhook:</div>
        <pre class="code">${HOOK_SAMPLE}</pre>
      <//>
    </div>
    <${Card} title="מפתחות API" icon="lock" flush class="mb-16" actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${newKey}>מפתח חדש<//>`}>
      <${DataTable} cols=${keyCols} rows=${keys} noun="מפתחות" empty=${html`<${Empty} icon="lock" title="עוד לא נוצר מפתח API" />`} />
    <//>
    <${Card} title="Webhooks" icon="send" flush class="mb-16" actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${() => setHook({ url: 'https://', events: ['purchase.approved'], active: true })}>Webhook חדש<//>`}>
      <${DataTable} cols=${hookCols} rows=${it.webhooks} noun="Webhooks" empty=${html`<${Empty} icon="send" title="לא הוגדרו Webhooks" text="בלי Webhook העסק מקבל התראת אימייל על כל רכישה ודוח CSV תקופתי." />`} />
    <//>
    <${Card} title="יומן מסירות" icon="clock" flush>
      <${DataTable} cols=${dlCols} rows=${it.deliveries} initialSort=${{ i: 0, desc: true }} pageSize=${8} noun="מסירות" rowClass=${(d) => (d.status === 200 ? '' : 'bad')} empty=${html`<${Empty} icon="clock" title="עוד לא נשלחו אירועים" />`} />
    <//>
    ${hook && html`<${Modal} title=${hook.id ? 'עריכת Webhook' : 'Webhook חדש'} onClose=${() => setHook(null)} footer=${html`<${Button} variant="primary" onClick=${() => { if (report(saveWebhook(hook), 'ה-Webhook נשמר')) setHook(null); }}>שמירה<//><${Button} onClick=${() => setHook(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="כתובת יעד (HTTPS)" required><${Input} class="input ltr" value=${hook.url} onInput=${(v) => setHook({ ...hook, url: v })} maxlength="200" /><//>
        <${Field} label="אירועים" required><div class="col gap-8">${Object.entries(WEBHOOK_EVENTS).map(([k, l]) => html`<label class="check"><input type="checkbox" checked=${hook.events.includes(k)} onChange=${(e) => setHook({ ...hook, events: e.target.checked ? [...hook.events, k] : hook.events.filter((x) => x !== k) })} />${l} <span class="muted small ltr">${k}</span></label>`)}</div><//>
        <${Toggle} checked=${hook.active} onChange=${(v) => setHook({ ...hook, active: v })} label="פעיל" />
        <${Note} tone="gray">כל בקשה נחתמת ב-HMAC עם סוד ה-Webhook. מסירה שנכשלה תנוסה שוב עד 5 פעמים.<//>
      </div>
    <//>`}
    ${secret && html`<${Modal} title="המפתח נוצר" onClose=${() => setSecret(null)} footer=${html`<${Button} variant="primary" icon="copy" onClick=${copy}>העתקה<//><${Button} onClick=${() => setSecret(null)}>סגירה<//>`}>
      <div class="col gap-12"><${Note} tone="amber" icon="alert">זו הפעם היחידה שהמפתח מוצג. יש להעתיק ולשמור אותו במקום מאובטח.<//><pre class="code">${secret}</pre></div>
    <//>`}`;
}

// ============================================================ קודי מימוש במועדון
export function Redemptions() {
  const biz = business();
  const admin = me();
  const allowed = can('redeem');
  const [input, setInput] = useState('');
  const [found, setFound] = useState(null);
  const [branch, setBranch] = useState(admin.branchId || '');
  const [status, setStatus] = useState('issued');
  const [q, setQ] = useState('');
  const codes = scope.codes;
  const usesCodes = scope.campaigns.some((c) => c.economics.paymentModel === 'code');
  const term = q.trim().toLowerCase();
  const rows = codes.filter((c) => (status === 'all' || c.status === status) && (!term || c.code.toLowerCase().includes(term) || uName(c.refereeId).toLowerCase().includes(term)));
  const soon = nowIso().slice(0, 10);

  const check = (e) => {
    e?.preventDefault();
    if (!input.trim()) return;
    const res = checkCode(input);
    setFound(res);
    if (res.code && !branch && !admin.branchId) setBranch(res.campaign.branchIds[0] || '');
  };
  const redeem = async () => {
    const { code, campaign: c, econ } = found;
    const ok = await confirmDialog({ title: 'מימוש קוד', confirm: 'אישור המימוש', body: html`<div class="col gap-8">
      <div>לאשר שהלקוח/ה <b>${uName(code.refereeId)}</b> שילמ/ה בסניף <b>${branchName(branch)}</b>?</div>
      <div class="muted">תיפתח עסקה על סך ${money(econ.total)}, וייזקפו תגמולים לממליץ ולמומלץ. ${biz.name} תחויב ב-${money(econ.referrer + econ.referee + econ.fee)} בהתחשבנות הבאה.</div></div>` });
    if (!ok) return;
    const res = redeemCode(code.code, branch);
    if (report(res, `הקוד מומש. נפתחה עסקה ${res.txId}`)) { setFound(null); setInput(''); }
  };
  const doVoid = async (c) => { const reason = await confirmDialog({ title: `ביטול הקוד ${c.code}`, danger: true, confirm: 'ביטול הקוד', body: 'המומלץ לא יוכל לממש את הקוד בסניף.', input: { label: 'סיבה', max: 200 } }); if (reason) report(voidCode(c.id, reason), 'הקוד בוטל'); };
  const doExtend = async (c) => { const d = await confirmDialog({ title: `הארכת תוקף ${c.code}`, confirm: 'הארכה', body: 'התוקף החדש נספר מהיום.', input: { label: 'מספר ימים', value: '14', max: 3 } }); if (d) report(extendCode(c.id, Number(d)), 'תוקף הקוד הוארך'); };

  const cols = [
    { label: 'קוד', sort: (c) => c.code, render: (c) => html`<${Ltr}><b>${c.code}</b><//>` },
    { label: 'מומלץ/ת', sort: (c) => uName(c.refereeId), render: (c) => html`<${UserCell} name=${uName(c.refereeId)} sub=${`בהמלצת ${uName(c.referrerId)}`} />` },
    { label: 'קמפיין', render: (c) => html`<${Ltr}>${campaignById(c.campaignId)?.code}<//>` },
    { label: 'סטטוס', sort: (c) => c.status, render: (c) => html`<${StatusBadge} map=${CODE_STATUS} value=${c.status} />` },
    { label: 'הונפק', sort: (c) => c.issuedAt, render: (c) => fmtDate(c.issuedAt) },
    { label: 'בתוקף עד', sort: (c) => c.expiresAt, render: (c) => (c.status === 'issued' && c.expiresAt.slice(0, 10) <= soon ? html`<${Badge} tone="amber">פג היום<//>` : fmtDate(c.expiresAt)) },
    { label: 'מימוש', render: (c) => (c.redeemedAt ? html`${fmtDate(c.redeemedAt)} · ${branchName(c.branchId)}<div class="muted small">${c.redeemedBy} · <a class="ltr" href=${`#/transactions?tx=${c.txId}`}>${c.txId}</a></div>` : c.note || '—') },
    { label: '', cls: 'w1', render: (c) => allowed && ['issued', 'expired'].includes(c.status) && html`<div class="row">
        ${c.status === 'issued' && html`<${Button} size="sm" variant="primary" onClick=${() => { setInput(c.code); setFound(checkCode(c.code)); if (!branch) setBranch(campaignById(c.campaignId).branchIds[0]); window.scrollTo(0, 0); }}>מימוש<//>`}
        <${Dropdown} size="sm" items=${[{ label: 'הארכת תוקף', icon: 'clock', onClick: () => doExtend(c) }, c.status === 'issued' && { label: 'ביטול הקוד', icon: 'x', danger: true, onClick: () => doVoid(c) }]} /></div>` },
  ];
  const chips = [['issued', 'ממתינים למימוש'], ['redeemed', 'מומשו'], ['expired', 'פגו'], ['void', 'בוטלו'], ['all', 'הכל']];
  const redeemed = codes.filter((c) => c.status === 'redeemed');
  const fc = found?.code, fcamp = found?.campaign;

  return html`
    <${PageHead} title="קודי מימוש" sub=${`בקמפיינים במודל "${PAYMENT_MODEL.code}" המומלץ מקבל קוד אישי, משלם בסניף, והצוות מממש את הקוד כאן. המימוש יוצר את העסקה ואת התגמולים.`} />
    ${!usesCodes && !codes.length && html`<div class="mb-16"><${Note} tone="gray">ב-${biz.name} אין כרגע קמפיין במודל קוד מימוש. את מודל התשלום קובעים בהגדרות הכלכליות של הקמפיין.<//></div>`}
    <div class="grid g4 mb-16">
      <${Kpi} label="ממתינים למימוש" value=${codes.filter((c) => c.status === 'issued').length} icon="qr" />
      <${Kpi} label="מומשו" value=${redeemed.length} sub=${`${codes.length ? Math.round((redeemed.length / codes.length) * 100) : 0}% מהקודים שהונפקו`} icon="check" />
      <${Kpi} label="פגו בלי מימוש" value=${codes.filter((c) => c.status === 'expired').length} icon="clock" />
      <${Kpi} label="בוטלו" value=${codes.filter((c) => c.status === 'void').length} icon="x" />
    </div>
    ${allowed && html`<${Card} title="מימוש קוד" icon="qr" class="mb-16">
      <form class="row wrap gap-12" style="align-items:flex-end" onSubmit=${check}>
        <${Field} label="קוד המימוש שהלקוח מציג"><input class="input ltr" style="width:220px;text-transform:uppercase;font-weight:700;letter-spacing:.08em" maxlength="12" placeholder="NS-XXXXXX" value=${input} onInput=${(e) => { setInput(e.target.value); setFound(null); }} /><//>
        <${Button} type="submit" variant="primary" icon="search" disabled=${!input.trim()}>בדיקת הקוד<//>
      </form>
      ${found && !fc && html`<div class="mt-12"><${Note} tone="red" icon="alert">${found.problem}. כדאי לוודא שהקוד הוקלד נכון.<//></div>`}
      ${fc && html`<div class="mt-16 grid g2">
        <${Dl} items=${[
          ['קוד', html`<${Ltr}><b>${fc.code}</b><//> <${StatusBadge} map=${CODE_STATUS} value=${fc.status} />`], ['מומלץ/ת', uName(fc.refereeId)], ['ממליץ/ה', uName(fc.referrerId)],
          ['קמפיין', html`${fcamp.title} <span class="muted ltr">${fcamp.code}</span>`], ['בתוקף עד', fmtDateTime(fc.expiresAt)],
        ]} />
        <div class="col gap-12">
          <div class="row between"><span class="muted">לתשלום בסניף</span><b class="num" style="font-size:22px">${found.econ.months > 1 ? `${money(found.econ.firstCharge)} + ${money(found.econ.monthly)} × ${found.econ.months - 1}` : money(found.econ.total)}</b></div>
          ${found.problem ? html`<${Note} tone="red" icon="alert">אי אפשר לממש: <b>${found.problem}</b>.<//>` : html`
            <${Field} label="סניף המימוש" required><${Select} label="סניף" disabled=${!!admin.branchId} value=${branch} onChange=${setBranch} options=${fcamp.branchIds.map((b) => [b, branchName(b)])} /><//>
            <${Button} variant="primary" icon="check" disabled=${!branch || !fcamp.branchIds.includes(branch)} onClick=${redeem}>מימוש הקוד<//>
            ${branch && !fcamp.branchIds.includes(branch) && html`<${Note} tone="amber" icon="alert">הסניף שלך אינו משתתף בקמפיין הזה.<//>`}`}
        </div>
      </div>`}
    <//>`}
    <${Card} flush>
      <div class="toolbar">
        <div class="chips">${chips.map(([k, l]) => html`<button class=${`chip ${status === k ? 'on' : ''}`} onClick=${() => setStatus(k)}>${l}<span class="n">${codes.filter((c) => k === 'all' || c.status === k).length}</span></button>`)}</div>
        <div class="grow"></div><${Search} value=${q} onInput=${setQ} placeholder="קוד או שם המומלץ" />
      </div>
      <${DataTable} key=${`${status}|${term}`} cols=${cols} rows=${rows} initialSort=${{ i: 4, desc: true }} noun="קודים" empty=${html`<${Empty} icon="qr" title="אין קודים להצגה" />`} />
    <//>`;
}
