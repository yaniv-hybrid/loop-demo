// ניהול: שותפים וסניפים, תקנון, התראות, צוות והרשאות, יומן שינויים, הגדרות.
import { html, useState, useEffect } from '../lib.js';
import {
  db, business, can, me, campaignById, logExport, resetDemo,
  saveBusiness, saveBranch, saveTermsDraft, publishTerms, saveTemplate, saveAdmin, unlockAdmin, saveSettings, scope } from '../store.js';
import {
  Button, PageHead, Search, Card, DataTable, Badge, StatusBadge, Empty, Note, Dl, Ltr, Tabs, Modal, Field, Toggle, Avatar, Icon, UserCell,
  toast, confirmDialog, report,
} from '../ui.js';
import { guard } from '../shell.js';
import { BizUsersCard } from './business.js';
import { fmtDate, fmtDateTime, fmtNum, ago, toCsv, download, todayYmd, nowIso, TERMS_STATUS, ROLES, isEmail, isBizRole } from '../logic.js';

const Select = ({ value, onChange, options, label, disabled }) => html`<select class="input select" aria-label=${label} disabled=${disabled} value=${value} onChange=${(e) => onChange(e.target.value)}>
  ${options.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>`;
const Input = ({ value, onInput, ...rest }) => html`<input class="input" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} ...${rest} />`;
const lock = (text) => html`<div class="mb-16"><${Note} tone="gray" icon="lock">${text}<//></div>`;
/** מסמן שיש שינויים שלא נשמרו, כדי שמעבר מסך יבקש אישור. */
const useDirty = (dirty) => useEffect(() => { guard.dirty = dirty; return () => { guard.dirty = false; }; }, [dirty]);

// ============================================================ שותפים
export function Partners() {
  const biz = business();
  const allowed = can('partners.manage');
  const [f, setF] = useState(() => ({ name: biz.name, about: biz.about, website: biz.website, supportPhone: biz.supportPhone, notifyEmail: biz.notifyEmail, notifyOnPurchase: biz.notifyOnPurchase, reportEmail: biz.reportEmail }));
  const [dirty, setDirty] = useState(false);
  const [branch, setBranch] = useState(null);
  useDirty(dirty);
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setDirty(true); };
  const save = () => { if (report(saveBusiness(f), 'פרטי העסק נשמרו')) setDirty(false); };
  const members = (id) => scope.hpCustomers.filter((h) => h.homeClub === id).length;
  const usedIn = (id) => scope.campaigns.filter((c) => c.branchIds.includes(id) && ['active', 'scheduled', 'paused'].includes(c.status)).length;
  const saveBr = () => {
    if (!branch.active && usedIn(branch.id)) return toast('הסניף משויך לקמפיין חי. יש להסיר אותו מהקמפיין לפני השבתה', 'err');
    if (report(saveBranch(branch), branch.id ? 'הסניף עודכן' : 'הסניף נוסף')) setBranch(null);
  };
  const cols = [
    { label: 'סניף', sort: (b) => b.name, render: (b) => html`<b>${b.name}</b>` }, { label: 'עיר', sort: (b) => b.city, render: (b) => b.city || '—' },
    { label: 'בתוכנית', render: (b) => (b.inPilot ? html`<${Badge} tone="accent">משתתף<//>` : html`<span class="muted">לא</span>`) },
    { label: 'סטטוס', render: (b) => (b.active ? html`<${Badge} tone="green" dot>פעיל<//>` : html`<${Badge} dot>מושבת<//>`) },
    { label: 'לקוחות במאגר', cls: 'end', sort: (b) => members(b.id), render: (b) => fmtNum(members(b.id)) },
    { label: 'קמפיינים חיים', cls: 'end', render: (b) => usedIn(b.id) || '—' },
    { label: '', cls: 'w1', render: (b) => allowed && html`<${Button} size="sm" icon="edit" onClick=${() => setBranch({ ...b })}>עריכה<//>` },
  ];
  return html`
    <${PageHead} title=${biz.name} sub="פרטי העסק שנבחר, הסניפים שלו והמשתמשים שלו בפאנל העסקי." badge=${html`<${Badge} tone="outline">${biz.code}<//>`}>
      ${allowed && html`<${Button} variant="primary" disabled=${!dirty} onClick=${save}>שמירת שינויים<//>`}
    <//>
    ${!allowed && lock('לתפקיד שלך יש הרשאת צפייה בלבד בפרטי השותפים.')}
    <div class="grid g-main mb-16">
      <${Card} title="פרטי העסק" icon="building">
        <div class="col gap-16">
          <div class="grid g2">
            <${Field} label="שם העסק" required><${Input} value=${f.name} onInput=${set('name')} maxlength="60" disabled=${!allowed} /><//>
            <${Field} label="אתר"><${Input} value=${f.website} onInput=${set('website')} class="input ltr" maxlength="120" disabled=${!allowed} /><//>
          </div>
          <${Field} label="תיאור (מוצג באפליקציה)" counter=${`${(f.about || '').length}/300`}><textarea class="textarea" maxlength="300" disabled=${!allowed} value=${f.about} onInput=${(e) => set('about')(e.target.value)}></textarea><//>
          <${Field} label="טלפון שירות לקוחות" hint="מוצג למשתמשים במסכי המימוש והעזרה"><${Input} value=${f.supportPhone} onInput=${set('supportPhone')} class="input ltr" maxlength="20" disabled=${!allowed} style="max-width:220px" /><//>
        </div>
      <//>
      <${Card} title="דיווח לעסק" icon="mail">
        <div class="col gap-16">
          <${Toggle} checked=${f.notifyOnPurchase} onChange=${set('notifyOnPurchase')} disabled=${!allowed} label="התראת אימייל מיידית על כל רכישה" />
          <${Field} label="אימייל להתראות רכישה" hint="לשם נשלחים פרטי הרוכש להפעלת המנוי"><${Input} type="email" value=${f.notifyEmail} onInput=${set('notifyEmail')} class="input ltr" disabled=${!allowed} /><//>
          <${Field} label="אימייל לדוח התקופתי (BI)"><${Input} type="email" value=${f.reportEmail} onInput=${set('reportEmail')} class="input ltr" disabled=${!allowed} /><//>
        </div>
      <//>
    </div>
    <${Card} title=${`סניפים (${biz.branches.length})`} icon="building" flush actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${() => setBranch({ name: '', city: '', inPilot: false, active: true })}>סניף חדש<//>`}>
      <${DataTable} cols=${cols} rows=${biz.branches} noun="סניפים" empty=${html`<${Empty} icon="building" title="עוד לא הוגדרו סניפים" text="בלי סניפים אי אפשר לייבא לקוחות או להפעיל קמפיין." />`} />
    <//>
    <${BizUsersCard} />
    ${branch && html`<${Modal} title=${branch.id ? 'עריכת סניף' : 'סניף חדש'} onClose=${() => setBranch(null)} footer=${html`<${Button} variant="primary" onClick=${saveBr}>שמירה<//><${Button} onClick=${() => setBranch(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="שם הסניף" required hint="השם חייב להתאים לערך בעמודת 'מועדון בית' בקובץ הייבוא"><${Input} value=${branch.name} onInput=${(v) => setBranch({ ...branch, name: v })} maxlength="40" /><//>
        <${Field} label="עיר"><${Input} value=${branch.city} onInput=${(v) => setBranch({ ...branch, city: v })} maxlength="40" /><//>
        <${Toggle} checked=${branch.inPilot} onChange=${(v) => setBranch({ ...branch, inPilot: v })} label="הסניף משתתף בתוכנית ההמלצות" />
        <${Toggle} checked=${branch.active} onChange=${(v) => setBranch({ ...branch, active: v })} label="סניף פעיל (ניתן לבחירה בקמפיינים)" />
      </div>
    <//>`}`;
}

// ============================================================ תקנון
const bumpVersion = (v) => { const m = String(v).match(/^(\d+)\.(\d+)$/); return m ? `${m[1]}.${Number(m[2]) + 1}` : `${v}.1`; };

export function Terms() {
  const allowed = can('terms.manage');
  const [view, setView] = useState(null);
  const [edit, setEdit] = useState(null);
  const active = db.terms.find((t) => t.status === 'active');
  const draft = db.terms.find((t) => t.status === 'draft');
  const usersOn = (v) => db.users.filter((u) => u.termsVersion === v).length;
  const behind = active ? db.users.filter((u) => u.termsVersion !== active.version).length : 0;
  useDirty(!!edit?.dirty);

  const newDraft = () => setEdit({ version: bumpVersion(db.terms.reduce((m, t) => (t.version > m ? t.version : m), '1.0')), title: active?.title || 'תקנון ותנאי שימוש', body: active?.body || '', requireReconsent: true, dirty: true });
  const saveDraft = () => { if (report(saveTermsDraft(edit), 'הטיוטה נשמרה')) setEdit(null); };
  const publish = async (t) => {
    const ok = await confirmDialog({ title: `פרסום גרסה ${t.version}`, confirm: 'פרסום', body: html`<div class="col gap-8">
      <div>גרסה <b>${t.version}</b> תהפוך לגרסה הפעילה, וגרסה ${active?.version || '—'} תעבור לארכיון. משתמשים חדשים יאשרו את הגרסה החדשה בהרשמה.</div>
      <div class="muted">${t.requireReconsent ? `${fmtNum(db.users.length)} משתמשים קיימים יתבקשו לאשר את התקנון מחדש בכניסה הבאה.` : 'משתמשים קיימים לא יתבקשו לאשר מחדש.'} אי אפשר לערוך גרסה אחרי פרסום.</div></div>` });
    if (ok) report(publishTerms(t.id), `גרסה ${t.version} פורסמה`);
  };
  const cols = [
    { label: 'גרסה', sort: (t) => t.version, render: (t) => html`<b class="num">${t.version}</b>` },
    { label: 'סטטוס', render: (t) => html`<${StatusBadge} map=${TERMS_STATUS} value=${t.status} />` },
    { label: 'נוצרה', sort: (t) => t.createdAt, render: (t) => html`${fmtDate(t.createdAt)} <span class="muted">· ${t.by}</span>` },
    { label: 'פורסמה', sort: (t) => t.publishedAt || '', render: (t) => fmtDate(t.publishedAt) },
    { label: 'אישור מחדש', render: (t) => (t.requireReconsent ? 'נדרש' : 'לא נדרש') },
    { label: 'משתמשים שאישרו', cls: 'end', render: (t) => (t.status === 'draft' ? '—' : fmtNum(usersOn(t.version))) },
    { label: '', cls: 'w1', render: (t) => html`<div class="row" onClick=${(e) => e.stopPropagation()}>
        <${Button} size="sm" icon="eye" onClick=${() => setView(t)}>צפייה<//>
        ${allowed && t.status === 'draft' && html`<${Button} size="sm" icon="edit" onClick=${() => setEdit({ ...t, dirty: false })}>עריכה<//><${Button} size="sm" variant="primary" onClick=${() => publish(t)}>פרסום<//>`}</div>` },
  ];
  return html`
    <${PageHead} title="תקנון" sub="גרסאות התקנון ותנאי השימוש שמוצגים בהרשמה. כל אישור של משתמש נשמר עם מספר הגרסה והמועד.">
      ${allowed && html`<${Button} variant="primary" icon="plus" disabled=${!!draft} title=${draft ? 'כבר קיימת טיוטה פתוחה' : ''} onClick=${newDraft}>גרסה חדשה<//>`}
    <//>
    ${!allowed && lock('לתפקיד שלך יש הרשאת צפייה בלבד בתקנון.')}
    ${active && behind > 0 && html`<div class="mb-16"><${Note} tone="amber">${fmtNum(behind)} משתמשים אישרו גרסה קודמת של התקנון (הגרסה הפעילה: ${active.version}).<//></div>`}
    <${Card} flush><${DataTable} cols=${cols} rows=${db.terms} initialSort=${{ i: 0, desc: true }} onRow=${setView} noun="גרסאות" /><//>
    ${view && html`<${Modal} size="lg" title=${html`${view.title} · גרסה ${view.version}`} onClose=${() => setView(null)} footer=${html`<${Button} onClick=${() => setView(null)}>סגירה<//>`}>
      <div class="row mb-12"><${StatusBadge} map=${TERMS_STATUS} value=${view.status} /><span class="muted small">${view.publishedAt ? `פורסמה ${fmtDateTime(view.publishedAt)}` : 'טרם פורסמה'}</span></div>
      <div class="terms-body">${view.body}</div>
    <//>`}
    ${edit && html`<${Modal} size="lg" title=${edit.id ? `עריכת טיוטה ${edit.version}` : 'גרסת תקנון חדשה'} onClose=${async () => { if (!edit.dirty || await confirmDialog({ title: 'יש שינויים שלא נשמרו', body: 'לסגור בלי לשמור?', confirm: 'סגירה בלי לשמור', danger: true })) setEdit(null); }}
        footer=${html`<${Button} variant="primary" onClick=${saveDraft}>שמירת טיוטה<//><${Button} onClick=${() => setEdit(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <div class="grid g2">
          <${Field} label="מספר גרסה" required><${Input} class="input ltr" value=${edit.version} onInput=${(v) => setEdit({ ...edit, version: v, dirty: true })} maxlength="10" style="max-width:140px" /><//>
          <${Field} label="כותרת"><${Input} value=${edit.title} onInput=${(v) => setEdit({ ...edit, title: v, dirty: true })} maxlength="80" /><//>
        </div>
        <${Field} label="תוכן התקנון" required counter=${`${fmtNum((edit.body || '').length)} תווים`}><textarea class="textarea" style="min-height:320px;line-height:1.7" value=${edit.body} onInput=${(e) => setEdit({ ...edit, body: e.target.value, dirty: true })}></textarea><//>
        <${Toggle} checked=${edit.requireReconsent} onChange=${(v) => setEdit({ ...edit, requireReconsent: v, dirty: true })} label="לדרוש ממשתמשים קיימים לאשר מחדש אחרי הפרסום" />
      </div>
    <//>`}`;
}

// ============================================================ התראות
const CH = { push: { label: 'Push', tone: 'accent' }, sms: { label: 'SMS', tone: 'blue' }, email: { label: 'אימייל', tone: 'violet' } };

export function Notifications() {
  const allowed = can('notifications.manage');
  const [tab, setTab] = useState('templates');
  const [edit, setEdit] = useState(null);
  const s = db.settings;
  const save = () => { if (report(saveTemplate(edit), 'התבנית נשמרה')) setEdit(null); };
  const toggle = (t, v) => report(saveTemplate({ ...t, enabled: v }), v ? 'ההתראה הופעלה' : 'ההתראה הושבתה');
  const vars = (t) => [...new Set(`${t.title} ${t.body}`.match(/\{[^}]+\}/g) || [])];
  const max = (t) => (t.channel === 'sms' ? 134 : t.channel === 'push' ? 120 : 400);
  const cols = [
    { label: 'אירוע', sort: (t) => t.event, render: (t) => html`<b>${t.event}</b><div class="muted small">נמען: ${t.audience}</div>` },
    { label: 'ערוץ', sort: (t) => t.channel, render: (t) => html`<${Badge} tone=${CH[t.channel].tone}>${CH[t.channel].label}<//>` },
    { label: 'נוסח', render: (t) => html`<div style="max-width:420px">${t.title && html`<div class="strong">${t.title}</div>`}<div class="muted">${t.body}</div></div>` },
    { label: 'מוביל אל', render: (t) => t.target },
    { label: 'פעיל', cls: 'w1', render: (t) => html`<span onClick=${(e) => e.stopPropagation()}><${Toggle} checked=${t.enabled} disabled=${!allowed} onChange=${(v) => toggle(t, v)} label="" /></span>` },
    { label: '', cls: 'w1', render: (t) => allowed && html`<${Button} size="sm" icon="edit" onClick=${() => setEdit({ ...t })}>עריכה<//>` },
  ];
  const pushCols = [
    { label: 'נשלח', sort: (p) => p.sentAt, render: (p) => html`<span class="nowrap">${fmtDateTime(p.sentAt)}</span>` },
    { label: 'קמפיין', render: (p) => { const c = campaignById(p.campaignId); return c ? html`<a href=${`#/campaigns/${c.id}`}>${c.title}</a>` : '—'; } },
    { label: 'נוסח', render: (p) => html`<div style="max-width:460px">${p.text}</div>` }, { label: 'נשלח ע"י', render: (p) => p.by },
    { label: 'נמענים', cls: 'end', render: (p) => p.recipients }, { label: 'עם התראות פעילות', cls: 'end', render: (p) => p.delivered },
  ];
  return html`
    <${PageHead} title="התראות" sub="נוסחי ההודעות האוטומטיות שנשלחות למשתמשים ולעסק, והיסטוריית הודעות ה-Push היזומות." />
    ${!allowed && lock('לתפקיד שלך יש הרשאת צפייה בלבד בהתראות.')}
    <div class="mb-16"><${Note}>משתמש שלא אישר התראות יקבל תזכורת SMS על תגמול שממתין לו, כל ${s.reminderEveryDays} יום ולמשך ${s.reminderDurationDays} יום. Push יזום לממליצים נשלח ממסך הסטטוס של הקמפיין.<//></div>
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ id: 'templates', label: 'תבניות אוטומטיות', icon: 'bell', count: db.templates.length }, { id: 'push', label: 'היסטוריית Push יזום', icon: 'send', count: db.pushes.length }]} />
    <${Card} flush>
      ${tab === 'templates'
        ? html`<${DataTable} cols=${cols} rows=${db.templates} pageSize=${20} noun="תבניות" rowClass=${(t) => (t.enabled ? '' : 'warn')} />`
        : html`<${DataTable} cols=${pushCols} rows=${db.pushes} initialSort=${{ i: 0, desc: true }} noun="הודעות" empty=${html`<${Empty} icon="send" title="עוד לא נשלחו הודעות Push" />`} />`}
    <//>
    ${edit && html`<${Modal} title="עריכת תבנית התראה" onClose=${() => setEdit(null)} footer=${html`<${Button} variant="primary" onClick=${save}>שמירה<//><${Button} onClick=${() => setEdit(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Dl} items=${[['אירוע', edit.event], ['נמען', edit.audience], ['ערוץ', html`<${Badge} tone=${CH[edit.channel].tone}>${CH[edit.channel].label}<//>`], ['מוביל אל', edit.target]]} />
        ${edit.channel !== 'sms' && html`<${Field} label=${edit.channel === 'email' ? 'נושא' : 'כותרת'} counter=${`${edit.title.length}/60`}><${Input} value=${edit.title} onInput=${(v) => setEdit({ ...edit, title: v })} maxlength="60" /><//>`}
        <${Field} label="נוסח" required counter=${`${edit.body.length}/${max(edit)}`} hint=${edit.channel === 'sms' ? 'הודעת SMS אחת בעברית: עד 134 תווים כולל הקישור' : null}>
          <textarea class="textarea" maxlength=${max(edit)} value=${edit.body} onInput=${(e) => setEdit({ ...edit, body: e.target.value })}></textarea><//>
        ${vars(edit).length > 0 && html`<div><div class="muted small mb-8">משתנים בתבנית (מוחלפים אוטומטית בשליחה):</div><div class="row wrap" style="gap:6px">${vars(edit).map((v) => html`<${Badge} tone="outline">${v}<//>`)}</div></div>`}
        <${Toggle} checked=${edit.enabled} onChange=${(v) => setEdit({ ...edit, enabled: v })} label="ההתראה פעילה" />
      </div>
    <//>`}`;
}

// ============================================================ צוות והרשאות
const MATRIX = [
  ['צפייה בכל המסכים', 1, 1, 1, 1], ['יצירה ועריכה של קמפיינים', 1, 1, 0, 0], ['הפעלה, השהיה וסיום קמפיין', 1, 1, 0, 0], ['הגדרות כלכליות של קמפיין', 1, 'לפי הרשאה אישית', 'לפי הרשאה אישית', 0],
  ['שליחת Push', 1, 1, 0, 0], ['ייבוא לקוחות', 1, 1, 0, 0], ['ייצוא קבצים ודוחות', 1, 1, 1, 0], ['חסימה ושחרור משתמשים', 1, 0, 1, 0],
  ['זיכויים, משיכות, ארנקים והתחשבנות', 1, 0, 1, 0], ['שותפים, תקנון והתראות', 1, 1, 0, 0], ['צוות, הרשאות והגדרות מערכת', 1, 0, 0, 0],
];

export function Team() {
  const allowed = can('admins.manage');
  const [edit, setEdit] = useState(null);
  const now = nowIso();
  const locked = (a) => a.lockedUntil && a.lockedUntil > now;
  const save = () => {
    const isNew = !edit.id;
    if (report(saveAdmin(edit), isNew ? 'המשתמש נוסף. נשלחה הזמנה באימייל' : 'המשתמש עודכן')) setEdit(null);
  };
  const cols = [
    { label: 'משתמש', sort: (a) => a.name, render: (a) => html`<${UserCell} name=${a.name} sub=${html`<${Ltr}>${a.email}<//>`} />` },
    { label: 'תפקיד', sort: (a) => a.role, render: (a) => html`${ROLES[a.role].label}${a.id === me().id ? html` <${Badge} tone="accent">אני<//>` : ''}` },
    { label: 'הגדרות כלכליות', render: (a) => (a.role === 'admin' || a.canEditEconomics ? html`<${Badge} tone="violet">מורשה<//>` : html`<span class="muted">לא</span>`) },
    { label: 'אימות דו-שלבי', render: (a) => (a.twoFactor ? html`<${Badge} tone="green">פעיל<//>` : html`<span class="muted">כבוי</span>`) },
    { label: 'סטטוס', render: (a) => (!a.active ? html`<${Badge} dot>מושבת<//>` : locked(a) ? html`<${Badge} tone="red" dot>נעול<//>` : html`<${Badge} tone="green" dot>פעיל<//>`) },
    { label: 'כניסה אחרונה', sort: (a) => a.lastLogin || '', render: (a) => (a.lastLogin ? ago(a.lastLogin) : 'טרם נכנס/ה') },
    { label: '', cls: 'w1', render: (a) => allowed && html`<div class="row">
        ${locked(a) && html`<${Button} size="sm" icon="unlock" onClick=${() => report(unlockAdmin(a.id), 'הנעילה שוחררה')}>שחרור נעילה<//>`}
        <${Button} size="sm" icon="edit" onClick=${() => setEdit({ ...a })}>עריכה<//></div>` },
  ];
  const cell = (v) => (v === 1 ? html`<span style="color:var(--green-text)"><${Icon} name="check" size=${15} /></span>` : v === 0 ? html`<span class="muted">—</span>` : html`<span class="muted small">${v}</span>`);
  return html`
    <${PageHead} title="צוות והרשאות" sub="משתמשי הבקאופיס. הכניסה לצוות LOOP בלבד; חשבון ננעל ל-15 דקות אחרי 5 ניסיונות כושלים.">
      ${allowed && html`<${Button} variant="primary" icon="plus" onClick=${() => setEdit({ name: '', email: '', role: 'viewer', canEditEconomics: false, twoFactor: true, active: true })}>משתמש חדש<//>`}
    <//>
    ${!allowed && lock('רק מנהל מערכת יכול לנהל את משתמשי הצוות.')}
    <${Card} flush class="mb-16"><${DataTable} cols=${cols} rows=${db.admins.filter((a) => !isBizRole(a.role))} noun="משתמשים" rowClass=${(a) => (!a.active ? 'warn' : '')} /><//>
    <${Card} title="מה כל תפקיד יכול לעשות" icon="shield" flush>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>פעולה</th>${Object.values(ROLES).map((r) => html`<th title=${r.desc}>${r.label}</th>`)}</tr></thead>
        <tbody>${MATRIX.map(([label, ...v]) => html`<tr><td>${label}</td>${v.map((x) => html`<td>${cell(x)}</td>`)}</tr>`)}</tbody></table></div>
    <//>
    ${edit && html`<${Modal} title=${edit.id ? 'עריכת משתמש צוות' : 'משתמש צוות חדש'} onClose=${() => setEdit(null)} footer=${html`<${Button} variant="primary" onClick=${save}>${edit.id ? 'שמירה' : 'הוספה ושליחת הזמנה'}<//><${Button} onClick=${() => setEdit(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="שם מלא" required><${Input} value=${edit.name} onInput=${(v) => setEdit({ ...edit, name: v })} maxlength="60" /><//>
        <${Field} label="אימייל" required error=${edit.email && !isEmail(edit.email.trim()) ? 'כתובת האימייל אינה תקינה' : ''}><${Input} type="email" class="input ltr" value=${edit.email} onInput=${(v) => setEdit({ ...edit, email: v })} maxlength="120" /><//>
        <${Field} label="תפקיד" hint=${ROLES[edit.role].desc}><${Select} label="תפקיד" value=${edit.role} onChange=${(v) => setEdit({ ...edit, role: v })} options=${Object.entries(ROLES).map(([k, r]) => [k, r.label])} /><//>
        <${Toggle} checked=${edit.role === 'admin' || edit.canEditEconomics} disabled=${edit.role === 'admin' || edit.role === 'viewer'} onChange=${(v) => setEdit({ ...edit, canEditEconomics: v })} label="רשאי/ת לשנות הגדרות כלכליות של קמפיין" />
        <${Toggle} checked=${edit.twoFactor} onChange=${(v) => setEdit({ ...edit, twoFactor: v })} label="אימות דו-שלבי בכניסה" />
        <${Toggle} checked=${edit.active} onChange=${(v) => setEdit({ ...edit, active: v })} label="משתמש פעיל" />
        ${!edit.id && html`<${Note} tone="gray">בסביבת ההדגמה המשתמש נוצר עם סיסמת ברירת המחדל של הדמו. בסביבת הייצור תישלח הזמנה באימייל לקביעת סיסמה.<//>`}
      </div>
    <//>`}`;
}

// ============================================================ יומן שינויים
const SETTING_LABEL = { rewardHoldDays: 'תקופת המתנה (ימים)', minWithdrawal: 'מינימום למשיכה', linkValidityDays: 'תוקף קישור (ימים)', otpMaxAttempts: 'ניסיונות OTP', otpBlock: 'סוג חסימה', reminderEveryDays: 'תדירות תזכורת', reminderDurationDays: 'משך תזכורות', hpReportFrequency: 'תדירות דוח', sessionHours: 'תוקף התחברות (שעות)', installmentsAllowed: 'תשלומים', attribution: 'ייחוס', status: 'סטטוס', kyc: 'KYC', ref: 'אסמכתא' };
const showVal = (v) => (v === true ? 'כן' : v === false ? 'לא' : String(v));

export function Audit() {
  const [q, setQ] = useState('');
  const [actor, setActor] = useState('');
  const [entity, setEntity] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState(null);
  const term = q.trim().toLowerCase();
  const actors = [...new Set(db.audit.map((a) => a.actor))];
  const entities = [...new Set(db.audit.map((a) => a.entity))];
  const rows = db.audit.filter((a) => (!term || `${a.summary} ${a.entityId} ${a.action}`.toLowerCase().includes(term)) && (!actor || a.actor === actor) && (!entity || a.entity === entity)
    && (!from || a.at.slice(0, 10) >= from) && (!to || a.at.slice(0, 10) <= to));
  const filtered = term || actor || entity || from || to;
  const clear = () => { setQ(''); setActor(''); setEntity(''); setFrom(''); setTo(''); };
  const exportCsv = () => {
    if (!report(logExport('יומן שינויים', rows.length))) return;
    download(`loop-audit-${todayYmd()}.csv`, toCsv(rows, [
      { label: 'מועד', get: (a) => a.at.slice(0, 19).replace('T', ' ') }, { label: 'מבצע', key: 'actor' }, { label: 'פעולה', key: 'action' }, { label: 'ישות', key: 'entity' }, { label: 'מזהה', key: 'entityId' },
      { label: 'תיאור', key: 'summary' }, { label: 'לפני', get: (a) => (a.before ? JSON.stringify(a.before) : '') }, { label: 'אחרי', get: (a) => (a.after ? JSON.stringify(a.after) : '') },
    ]));
  };
  const cols = [
    { label: 'מועד', sort: (a) => a.at, render: (a) => html`<span class="nowrap" title=${fmtDateTime(a.at)}>${fmtDateTime(a.at)}</span>` },
    { label: 'מבצע', sort: (a) => a.actor, render: (a) => (a.actor === 'מערכת' ? html`<${Badge} tone="outline">מערכת<//>` : html`<span>${a.actor}</span>`) },
    { label: 'פעולה', sort: (a) => a.action, render: (a) => html`<${Badge} tone="accent">${a.action}<//>` },
    { label: 'ישות', render: (a) => html`${a.entity} <span class="muted ltr">${a.entityId}</span>` },
    { label: 'תיאור', render: (a) => html`<div style="max-width:440px">${a.summary}</div>` },
    { label: '', cls: 'w1', render: (a) => (a.before || a.after) && html`<${Badge} tone="outline">לפני / אחרי<//>` },
  ];
  const diffKeys = open ? [...new Set([...Object.keys(open.before || {}), ...Object.keys(open.after || {})])] : [];
  return html`
    <${PageHead} title="יומן שינויים" sub="תיעוד של כל פעולה בבקאופיס ושל אירועי מערכת: מי, מתי, ומה השתנה. הרשומות אינן ניתנות לעריכה או למחיקה.">
      ${can('export') && html`<${Button} icon="download" onClick=${exportCsv}>ייצוא CSV<//>`}
    <//>
    <${Card} flush>
      <div class="toolbar">
        <${Search} value=${q} onInput=${setQ} placeholder="חיפוש בתיאור, בפעולה או במזהה" />
        <${Select} label="מבצע" value=${actor} onChange=${setActor} options=${[['', 'כל המבצעים'], ...actors.map((a) => [a, a])]} />
        <${Select} label="ישות" value=${entity} onChange=${setEntity} options=${[['', 'כל הישויות'], ...entities.map((a) => [a, a])]} />
        <input class="input" type="date" aria-label="מתאריך" value=${from} onInput=${(e) => setFrom(e.target.value)} /><input class="input" type="date" aria-label="עד תאריך" value=${to} onInput=${(e) => setTo(e.target.value)} />
        ${filtered && html`<button class="linkbtn" onClick=${clear}>ניקוי</button>`}
      </div>
      <${DataTable} key=${`${term}|${actor}|${entity}|${from}|${to}`} cols=${cols} rows=${rows} initialSort=${{ i: 0, desc: true }} pageSize=${20} onRow=${setOpen} noun="רשומות"
        empty=${html`<${Empty} title="לא נמצאו רשומות" text="אפשר לנסות חיפוש אחר או לנקות את הסינון."><${Button} onClick=${clear}>ניקוי סינון<//><//>`} />
    <//>
    ${open && html`<${Modal} title="פרטי רשומה" onClose=${() => setOpen(null)} footer=${html`<${Button} onClick=${() => setOpen(null)}>סגירה<//>`}>
      <div class="col gap-16">
        <${Dl} items=${[['מועד', fmtDateTime(open.at)], ['מבצע', open.actor], ['פעולה', open.action], ['ישות', html`${open.entity} <span class="ltr muted">${open.entityId}</span>`], ['תיאור', open.summary]]} />
        ${diffKeys.length > 0 && html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>שדה</th><th>לפני</th><th>אחרי</th></tr></thead>
          <tbody>${diffKeys.map((k) => html`<tr><td>${SETTING_LABEL[k] || k}</td><td class="muted">${open.before && k in open.before ? showVal(open.before[k]) : '—'}</td><td><b>${open.after && k in open.after ? showVal(open.after[k]) : '—'}</b></td></tr>`)}</tbody></table></div>`}
      </div>
    <//>`}`;
}

// ============================================================ הגדרות
export function Settings() {
  const allowed = can('settings.manage');
  const [f, setF] = useState(() => ({ ...db.settings }));
  const [dirty, setDirty] = useState(false);
  useDirty(dirty);
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setDirty(true); };
  const save = () => { if (report(saveSettings(f), 'ההגדרות נשמרו')) { setF({ ...db.settings }); setDirty(false); } };
  const Num = ({ k, label, hint, unit, min, max }) => html`<${Field} label=${label} hint=${hint}>
    <div class="input-group" style="max-width:200px"><input class="input num" type="number" min=${min} max=${max} disabled=${!allowed} value=${f[k]} onInput=${(e) => set(k)(e.target.value)} /><span class="addon">${unit}</span></div><//>`;
  const reset = async () => {
    if (await confirmDialog({ title: 'איפוס נתוני ההדגמה', danger: true, confirm: 'איפוס', body: 'כל הנתונים בסביבת ההדגמה יחזרו למצב ההתחלתי, וכל שינוי שנעשה יימחק. הפעולה משפיעה רק על הדפדפן הזה.' })) {
      guard.dirty = false; resetDemo(); setF({ ...db.settings }); setDirty(false); toast('נתוני ההדגמה אופסו');
    }
  };
  return html`
    <${PageHead} title="הגדרות" sub="כללי המערכת שחלים על כל הקמפיינים. שינוי חל מכאן והלאה ואינו משנה תגמולים ועסקאות קיימים.">
      ${allowed && html`<${Button} variant="primary" disabled=${!dirty} onClick=${save}>שמירת שינויים<//>`}
    <//>
    ${!allowed && lock('רק מנהל מערכת יכול לשנות את הגדרות המערכת.')}
    <div class="grid g2 mb-16">
      <${Card} title="תגמולים ומשיכות" icon="wallet"><div class="col gap-16">
        ${Num({ k: 'rewardHoldDays', label: 'תקופת המתנה עד שהתגמול זמין למשיכה', hint: 'מגן מפני ביטולים וזיכויים. ברירת המחדל: 21 יום', unit: 'ימים', min: 0, max: 90 })}
        ${Num({ k: 'minWithdrawal', label: 'סכום מינימלי למשיכה', unit: '₪', min: 0, max: 1000 })}
        <${Toggle} checked=${f.installmentsAllowed} disabled=${!allowed} onChange=${set('installmentsAllowed')} label="לאפשר הגדרת תשלומים ברמת הקמפיין" />
      </div><//>
      <${Card} title="המלצות וייחוס" icon="send"><div class="col gap-16">
        ${Num({ k: 'linkValidityDays', label: 'תוקף קישור המלצה אישי', hint: 'אחרי התקופה הקישור מציג "ההמלצה פגה"', unit: 'ימים', min: 1, max: 365 })}
        <${Field} label="ייחוס כשמומלץ קיבל כמה המלצות" hint="הממליץ הראשון שהמומלץ פתח את הקישור שלו מקבל את התגמול">
          <${Select} label="ייחוס" value=${f.attribution} onChange=${set('attribution')} disabled=${!allowed} options=${[['first', 'ההמלצה הראשונה (First touch)'], ['last', 'ההמלצה האחרונה (Last touch)']]} /><//>
      </div><//>
      <${Card} title="כניסה ואבטחה" icon="shield"><div class="col gap-16">
        ${Num({ k: 'otpMaxAttempts', label: 'ניסיונות שגויים של קוד אימות עד חסימה', unit: 'ניסיונות', min: 3, max: 10 })}
        <${Field} label="סוג החסימה אחרי חריגה" hint="חסימה קבועה משוחררת ידנית מפרופיל המשתמש">
          <${Select} label="סוג חסימה" value=${f.otpBlock} onChange=${set('otpBlock')} disabled=${!allowed} options=${[['permanent', 'קבועה, עד שחרור ידני'], ['temporary', 'זמנית, 24 שעות']]} /><//>
        ${Num({ k: 'sessionHours', label: 'תוקף התחברות לבקאופיס', unit: 'שעות', min: 1, max: 24 })}
      </div><//>
      <${Card} title="תזכורות ודיווח" icon="bell"><div class="col gap-16">
        ${Num({ k: 'reminderEveryDays', label: 'תזכורת SMS על תגמול שממתין', hint: 'למשתמשים שלא אישרו התראות Push', unit: 'ימים בין תזכורות', min: 1, max: 60 })}
        ${Num({ k: 'reminderDurationDays', label: 'משך התזכורות', unit: 'ימים', min: 1, max: 180 })}
        <${Field} label="תדירות הדוח התקופתי לעסק">
          <${Select} label="תדירות דוח" value=${f.hpReportFrequency} onChange=${set('hpReportFrequency')} disabled=${!allowed} options=${[['daily', 'יומי'], ['weekly', 'שבועי'], ['monthly', 'חודשי']]} /><//>
      </div><//>
    </div>
    <${Card} title="סביבת הדגמה" icon="info">
      <div class="row between wrap gap-12">
        <div style="max-width:640px" class="muted">הבקאופיס פועל כרגע מול נתוני הדגמה שנשמרים בדפדפן (localStorage), בלי שרת. כל הפעולות אמיתיות מבחינת לוגיקה, אבל שום הודעה או תשלום לא יוצאים בפועל.</div>
        <${Button} variant="danger-ghost" icon="undo" onClick=${reset}>איפוס נתוני ההדגמה<//>
      </div>
    <//>`;
}
