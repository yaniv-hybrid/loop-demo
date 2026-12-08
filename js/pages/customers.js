// B-05 לקוחות לופ · B-06 ייבוא לקוחות · B-07 פרופיל משתמש
import { html, useState, useMemo, useRef } from '../lib.js';
import {
  db, people, personByKey, business, branchName, can, isEligibleHp, wallet, logExport, runImport, releaseBlock, blockUser,
  setWalletFrozen, setKyc, campaignById, userById, profileKey, scope } from '../store.js';
import {
  Button, PageHead, Search, Card, DataTable, UserCell, Badge, StatusBadge, Empty, Note, Kpi, Dl, Ltr, Tabs, Avatar, Dropdown, Stages,
  Icon, Field, toast, confirmDialog, report,
} from '../ui.js';
import { go } from '../shell.js';
import {
  fmtDate, fmtDateTime, fmtPhone, fmtNum, money, ago, fullName, toCsv, download, parseCsv, todayYmd,
  CUSTOMER_STATUS, MEMBERSHIP_STATUS, KYC_STATUS, NOTIF_PREF, GENDER, REC_STATUS, CHANNEL, TX_STATUS, REWARD_STATUS, REWARD_ROLE, WD_STATUS,
  IMPORT_FIELDS, autoMap, validateImport,
} from '../logic.js';

const Select = ({ value, onChange, options, label }) => html`<select class="input select" aria-label=${label} value=${value} onChange=${(e) => onChange(e.target.value)}>
  ${options.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>`;

// ============================================================ B-05
export function Customers({ route }) {
  const biz = business();
  const [q, setQ] = useState('');
  const [flags, setFlags] = useState(() => new Set(route.query.blocked ? ['blocked'] : []));
  const [ms, setMs] = useState('');
  const [club, setClub] = useState('');
  const [src, setSrc] = useState('');
  const [sel, setSel] = useState(new Set());
  const referrerIds = new Set(scope.recs.map((r) => r.referrerId));
  const all = people().map((p) => ({
    ...p, registered: !!p.user, eligible: isEligibleHp(p.hp), pilot: !!p.hp?.pilotGroup, blocked: !!p.user?.blocked,
    referrer: !!p.user && referrerIds.has(p.user.id),
  }));
  const FLAGS = [['registered', 'רשומים באפליקציה'], ['eligible', 'זכאים להמליץ'], ['referrer', 'המליצו בפועל'], ['purchased', 'רכשו'], ['pilot', 'קבוצת ממליצים'], ['blocked', 'חסומים']];
  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, '').replace(/^(972|0)/, '');
  const rows = all.filter((p) => {
    if (term && !(p.name.toLowerCase().includes(term) || (digits.length >= 3 && p.phone.includes(digits)) || (p.user && p.user.id.toLowerCase().includes(term)) || (p.hp && p.hp.id.toLowerCase().includes(term)))) return false;
    for (const f of flags) if (!p[f]) return false;
    if (ms && p.hp?.membershipStatus !== ms) return false;
    if (club && p.hp?.homeClub !== club) return false;
    if (src === 'hp' && !p.hp) return false;
    if (src === 'loop' && p.hp) return false;
    return true;
  });
  const toggle = (f) => { const s = new Set(flags); s.has(f) ? s.delete(f) : s.add(f); setFlags(s); };
  const clear = () => { setQ(''); setFlags(new Set()); setMs(''); setClub(''); setSrc(''); };
  const filtered = term || flags.size || ms || club || src;
  const lastImport = scope.imports[0];

  const exportCsv = () => {
    const list = sel.size ? rows.filter((p) => sel.has(p.key)) : rows;
    const csv = toCsv(list, [
      { label: 'מזהה LOOP', get: (p) => p.user?.id || '' }, { label: 'מזהה בעסק', get: (p) => p.hp?.id || '' },
      { label: 'שם פרטי', get: (p) => (p.user || p.hp).firstName }, { label: 'שם משפחה', get: (p) => (p.user || p.hp).lastName },
      { label: 'טלפון', get: (p) => fmtPhone(p.phone) }, { label: 'אימייל', get: (p) => p.user?.email || p.hp?.email || '' },
      { label: 'סטטוס לקוח', get: (p) => (p.hp ? CUSTOMER_STATUS[p.hp.customerStatus] : 'לא במאגר העסק') },
      { label: 'סטטוס מנוי', get: (p) => (p.hp ? MEMBERSHIP_STATUS[p.hp.membershipStatus].label : '') },
      { label: 'מועדון בית', get: (p) => (p.hp ? branchName(p.hp.homeClub) : '') },
      { label: 'קבוצת ממליצים', get: (p) => (p.pilot ? 'כן' : 'לא') }, { label: 'רשום באפליקציה', get: (p) => (p.registered ? 'כן' : 'לא') },
      { label: 'תאריך הרשמה', get: (p) => (p.user ? p.user.createdAt.slice(0, 10) : '') }, { label: 'זכאי להמליץ', get: (p) => (p.eligible ? 'כן' : 'לא') },
      { label: 'רכש', get: (p) => (p.purchased ? 'כן' : 'לא') }, { label: 'חסום', get: (p) => (p.blocked ? 'כן' : 'לא') },
    ]);
    const res = logExport('לקוחות לופ', list.length);
    if (!report(res)) return;
    download(`loop-customers-${todayYmd()}.csv`, csv);
    toast(`יוצאו ${fmtNum(list.length)} שורות`);
  };

  const cols = [
    { label: 'לקוח', sort: (p) => p.name, render: (p) => html`<${UserCell} name=${p.name} sub=${html`<${Ltr}>${fmtPhone(p.phone)}<//>`} />` },
    { label: 'מזהה LOOP', sort: (p) => p.user?.id || '', render: (p) => (p.user ? html`<${Ltr}>${p.user.id}<//>` : html`<span class="muted">לא נרשם/ה</span>`) },
    { label: 'מזהה בעסק', sort: (p) => p.hp?.id || '', render: (p) => (p.hp ? html`<${Ltr}>${p.hp.id}<//>` : html`<span class="muted">לא במאגר</span>`) },
    { label: 'סטטוס לקוח', sort: (p) => p.hp?.customerStatus || 'z', render: (p) => (p.hp ? CUSTOMER_STATUS[p.hp.customerStatus] : html`<${Badge} tone="violet">מומלץ<//>`) },
    { label: 'מנוי', sort: (p) => p.hp?.membershipStatus || 'z', render: (p) => (p.hp ? html`<${StatusBadge} map=${MEMBERSHIP_STATUS} value=${p.hp.membershipStatus} />` : '—') },
    { label: 'מועדון בית', sort: (p) => (p.hp ? branchName(p.hp.homeClub) : ''), render: (p) => (p.hp ? branchName(p.hp.homeClub) : '—') },
    { label: 'סימונים', render: (p) => html`<div class="row wrap" style="gap:4px">
        ${p.eligible && html`<${Badge} tone="accent">ממליץ<//>`}${p.pilot && !p.eligible && html`<${Badge} tone="outline">קבוצת ממליצים<//>`}
        ${p.purchased && html`<${Badge} tone="green">רכש<//>`}${p.blocked && html`<${Badge} tone="red">חסום<//>`}${p.user?.walletFrozen && html`<${Badge} tone="blue">ארנק מוקפא<//>`}
      </div>` },
    { label: 'נרשם/ה', sort: (p) => p.user?.createdAt || '', render: (p) => (p.user ? html`<span class="nowrap">${fmtDate(p.user.createdAt)}</span>` : '—') },
  ];

  return html`
    <${PageHead} title="לקוחות לופ" sub=${`${fmtNum(scope.hpCustomers.length)} רשומות במאגר ${biz.name} · ${fmtNum(scope.users.length)} רשומים באפליקציה${lastImport ? ` · ייבוא אחרון ${fmtDate(lastImport.at)}` : ''}`}>
      ${can('export') && html`<${Button} icon="download" onClick=${exportCsv}>${sel.size ? `ייצוא ${sel.size} נבחרים` : 'ייצוא CSV'}<//>`}
      ${can('import') && html`<${Button} variant="primary" icon="upload" onClick=${() => go('/customers/import')}>ייבוא לקוחות<//>`}
    <//>
    <${Card} flush>
      <div class="toolbar">
        <${Search} value=${q} onInput=${setQ} placeholder="חיפוש לפי שם, טלפון, מזהה LOOP או מזהה בעסק" />
        <${Select} label="סטטוס מנוי" value=${ms} onChange=${setMs} options=${[['', 'כל סטטוסי המנוי'], ['active', 'מנוי פעיל'], ['frozen', 'מנוי מוקפא'], ['ended', 'מנוי שהסתיים']]} />
        <${Select} label="מועדון בית" value=${club} onChange=${setClub} options=${[['', 'כל המועדונים'], ...biz.branches.map((b) => [b.id, b.name])]} />
        <${Select} label="מקור" value=${src} onChange=${setSrc} options=${[['', 'כל המקורות'], ['hp', 'מאגר העסק'], ['loop', 'מומלצים (לא במאגר)']]} />
        ${filtered && html`<button class="linkbtn" onClick=${clear}>ניקוי</button>`}
      </div>
      <div class="toolbar"><div class="chips">${FLAGS.map(([k, l]) => html`<button class=${`chip ${flags.has(k) ? 'on' : ''}`} aria-pressed=${flags.has(k)} onClick=${() => toggle(k)}>${l}<span class="n">${fmtNum(all.filter((p) => p[k]).length)}</span></button>`)}</div></div>
      ${sel.size > 0 && html`<div class="bulkbar"><span>${sel.size} נבחרו</span><button class="linkbtn" onClick=${exportCsv}>ייצוא הנבחרים</button><button class="linkbtn" onClick=${() => setSel(new Set())}>ביטול הבחירה</button></div>`}
      <${DataTable} key=${`${term}|${[...flags]}|${ms}|${club}|${src}`} cols=${cols} rows=${rows} rowKey=${(p) => p.key} onRow=${(p) => go(`/profile/${p.key}`)} pageSize=${15}
        selected=${sel} onSelect=${can('export') ? setSel : null} rowClass=${(p) => (p.blocked ? 'bad' : '')} noun="לקוחות"
        empty=${html`<${Empty} title="לא נמצאו לקוחות" text="אפשר לנסות חיפוש אחר או לנקות את הסינון."><${Button} onClick=${clear}>ניקוי חיפוש וסינון<//><//>`} />
    <//>`;
}

// ============================================================ B-07
const profileLink = (u) => (u ? html`<a href=${`#/profile/${profileKey(u)}`}><b>${fullName(u)}</b></a>` : html`<span class="muted">—</span>`);

export function Profile({ personKey }) {
  const p = personByKey(personKey);
  const [tab, setTab] = useState('referrer');
  if (!p) return html`<${Card}><${Empty} icon="user" title="המשתמש לא נמצא" text="ייתכן שהרשומה הוסרה מהמאגר."><${Button} variant="primary" onClick=${() => go('/customers')}>לרשימת הלקוחות<//><//><//>`;
  const { hp, user: u } = p;
  const base = u || hp;
  const name = fullName(base);
  const eligible = isEligibleHp(hp);
  const w = u ? wallet(u.id) : null;
  const asReferrer = u ? scope.recs.filter((r) => r.referrerId === u.id) : [];
  const asReferee = u ? scope.recs.filter((r) => r.refereeId === u.id) : [];
  const txs = u ? scope.txs.filter((t) => t.buyerId === u.id || t.referrerId === u.id) : [];
  const rewards = u ? db.rewards.filter((r) => r.userId === u.id) : [];
  const wds = u ? db.withdrawals.filter((x) => x.userId === u.id) : [];
  const canUsers = can('users.manage'), canFin = can('finance.manage');

  const doBlock = async () => {
    const reason = await confirmDialog({ title: 'חסימת משתמש', danger: true, confirm: 'חסימה', body: `${name} לא יוכל/תוכל להיכנס לאפליקציה עד לשחרור החסימה.`, input: { label: 'סיבת החסימה', max: 200 } });
    if (reason) report(blockUser(u.id, reason), 'המשתמש נחסם');
  };
  const doRelease = async () => {
    if (await confirmDialog({ title: 'שחרור חסימה', body: `החסימה של ${name} תוסר, ויהיה אפשר להיכנס שוב עם קוד אימות חדש.`, confirm: 'שחרור חסימה' })) report(releaseBlock(u.id), 'החסימה שוחררה');
  };
  const doFreeze = async () => {
    if (u.walletFrozen) { if (await confirmDialog({ title: 'שחרור ארנק', body: 'המשתמש יוכל לבקש משיכות שוב.', confirm: 'שחרור' })) report(setWalletFrozen(u.id, false), 'הארנק שוחרר'); return; }
    const reason = await confirmDialog({ title: 'הקפאת ארנק', danger: true, confirm: 'הקפאה', body: 'כל עוד הארנק מוקפא לא יאושרו משיכות. תגמולים ממשיכים להיצבר.', input: { label: 'סיבת ההקפאה', max: 200 } });
    if (reason) report(setWalletFrozen(u.id, true, reason), 'הארנק הוקפא');
  };

  const campCell = (id) => { const c = campaignById(id); return c ? html`<a href=${`#/campaigns/${c.id}`} onClick=${(e) => e.stopPropagation()}>${c.title}</a>` : '—'; };
  const recCols = (other, otherLabel) => [
    { label: 'קמפיין', render: (r) => campCell(r.campaignId) },
    { label: otherLabel, render: (r) => profileLink(userById(r[other])) },
    { label: 'ערוץ', render: (r) => CHANNEL[r.channel] },
    { label: 'נשלחה', sort: (r) => r.sentAt, render: (r) => html`<span class="nowrap">${fmtDateTime(r.sentAt)}</span>` },
    { label: 'התקדמות', sort: (r) => REC_STATUS[r.status].step, render: (r) => html`<div class="row"><${Stages} step=${REC_STATUS[r.status].step} /><span>${REC_STATUS[r.status].label}</span></div>` },
    { label: 'רכישה', render: (r) => (r.purchasedAt ? fmtDate(r.purchasedAt) : '—') },
  ];
  const txCols = [
    { label: 'עסקה', render: (t) => html`<${Ltr}>${t.id}<//>` },
    { label: 'תפקיד', render: (t) => (t.buyerId === u.id ? 'רוכש/ת' : 'ממליץ/ה') },
    { label: 'קמפיין', render: (t) => campCell(t.campaignId) },
    { label: 'סכום', cls: 'end', sort: (t) => t.amount, render: (t) => html`<span class="num">${money(t.amount)}</span>` },
    { label: 'סטטוס', render: (t) => html`<${StatusBadge} map=${TX_STATUS} value=${t.status} />` },
    { label: 'תאריך', sort: (t) => t.createdAt, render: (t) => html`<span class="nowrap">${fmtDateTime(t.createdAt)}</span>` },
  ];
  const rwCols = [
    { label: 'תגמול', render: (r) => html`<${Ltr}>${r.id}<//>` },
    { label: 'בתור', render: (r) => REWARD_ROLE[r.role] },
    { label: 'עסקה', render: (r) => html`<a href=${`#/transactions?tx=${r.txId}`} class="ltr">${r.txId}</a>` },
    { label: 'סכום', cls: 'end', sort: (r) => r.amount, render: (r) => html`<span class="num">${money(r.amount)}</span>` },
    { label: 'סטטוס', render: (r) => html`<${StatusBadge} map=${REWARD_STATUS} value=${r.status} />` },
    { label: 'זמין מ-', sort: (r) => r.availableAt, render: (r) => fmtDate(r.availableAt) },
    { label: 'הערה', render: (r) => r.note || '—' },
  ];
  const wdCols = [
    { label: 'בקשה', render: (x) => html`<${Ltr}>${x.id}<//>` },
    { label: 'סכום', cls: 'end', render: (x) => html`<span class="num">${money(x.amount)}</span>` },
    { label: 'סטטוס', render: (x) => html`<${StatusBadge} map=${WD_STATUS} value=${x.status} />` },
    { label: 'התבקשה', sort: (x) => x.requestedAt, render: (x) => fmtDateTime(x.requestedAt) },
    { label: 'טופלה', render: (x) => fmtDateTime(x.processedAt) },
    { label: 'אסמכתא / סיבה', render: (x) => x.paymeRef || x.failReason || '—' },
  ];
  const sortNew = { i: 3, desc: true };
  const tabs = [
    { id: 'referrer', label: 'כממליץ/ה', count: asReferrer.length }, { id: 'referee', label: 'כמומלץ/ת', count: asReferee.length },
    { id: 'tx', label: 'עסקאות', count: txs.length }, { id: 'rewards', label: 'תגמולים', count: rewards.length }, { id: 'wd', label: 'משיכות', count: wds.length },
  ];
  const none = (title, text) => html`<${Empty} icon="info" title=${title} text=${text} />`;

  return html`
    <div class="page-head">
      <div class="row gap-16">
        <div>
          <div class="row wrap"><h1>${name}</h1>
            ${eligible && html`<${Badge} tone="accent">זכאי/ת להמליץ<//>`}
            ${u && asReferee.length > 0 && html`<${Badge} tone="violet">מומלץ/ת<//>`}
            ${!u && html`<${Badge}>לא רשום/ה באפליקציה<//>`}
            ${u?.blocked && html`<${Badge} tone="red" dot>חסום/ה<//>`}
            ${u?.walletFrozen && html`<${Badge} tone="blue" dot>ארנק מוקפא<//>`}
          </div>
          <p class="sub"><${Ltr}>${fmtPhone(base.phone)}<//>${u ? html` · <${Ltr}>${u.id}<//>` : ''}${hp ? html` · <${Ltr}>${hp.id}<//>` : ''}</p>
        </div>
      </div>
      <div class="row wrap">
        ${u && html`<${Button} icon="external" onClick=${() => window.open(`app/#/as/${u.id}`, 'loop-app')} title="פתיחת האפליקציה כפי שהמשתמש רואה אותה">צפייה באפליקציה<//>`}
        ${u && canFin && html`<${Button} icon="snow" onClick=${doFreeze}>${u.walletFrozen ? 'שחרור ארנק' : 'הקפאת ארנק'}<//>`}
        ${u && canUsers && (u.blocked ? html`<${Button} variant="primary" icon="unlock" onClick=${doRelease}>שחרור חסימה<//>` : html`<${Button} variant="danger-ghost" icon="lock" onClick=${doBlock}>חסימה<//>`)}
      </div>
    </div>
    ${u?.blocked && html`<div class="mb-16"><${Note} tone="red" icon="lock"><b>המשתמש חסום</b> מאז ${fmtDateTime(u.blocked.at)}. ${u.blocked.reason}.${u.blocked.by ? ` נחסם ע"י ${u.blocked.by}.` : ''}<//></div>`}
    ${u?.walletFrozen && html`<div class="mb-16"><${Note} tone="amber" icon="snow"><b>הארנק מוקפא</b> מאז ${fmtDate(u.walletFrozen.at)} (${u.walletFrozen.by}). ${u.walletFrozen.reason}.<//></div>`}
    ${!u && html`<div class="mb-16"><${Note} tone="gray">הלקוח/ה נמצא/ת במאגר ${business().name} אבל עדיין לא נרשם/ה לאפליקציה. ${eligible ? 'בהרשמה עם אותו מספר טלפון יזוהה/תזוהה אוטומטית כממליץ/ה.' : 'כרגע אינו/ה זכאי/ת להמליץ (נדרש מנוי פעיל בקבוצת הממליצים).'}<//></div>`}

    <div class="grid g3 mb-16">
      <${Card} title="פרטים אישיים" icon="user">
        <${Dl} items=${[
          ['שם מלא', name], ['טלפון', html`<${Ltr}>${fmtPhone(base.phone)}<//>`], ['אימייל', (u?.email || hp?.email) ? html`<${Ltr}>${u?.email || hp?.email}<//>` : '—'],
          hp && ['מגדר', GENDER[hp.gender] || '—'], hp && ['שנת לידה', hp.birthYear || '—'], hp && ['כתובת', hp.address || '—'],
          u && ['נרשם/ה', fmtDateTime(u.createdAt)], u && ['אפליקציה', u.appInstalled ? 'מותקנת' : 'לא מותקנת'],
        ]} />
      <//>
      <${Card} title=${`רשומה ב-${business().name}`} icon="building">
        ${hp ? html`<${Dl} items=${[
          ['מזהה לקוח', html`<${Ltr}>${hp.id}<//>`], ['סטטוס לקוח', CUSTOMER_STATUS[hp.customerStatus]],
          ['סטטוס מנוי', html`<${StatusBadge} map=${MEMBERSHIP_STATUS} value=${hp.membershipStatus} />`], ['מועדון בית', branchName(hp.homeClub)],
          ['קבוצת ממליצים', hp.pilotGroup ? 'כן' : 'לא'], ['זכאות להמליץ', eligible ? html`<${Badge} tone="green">זכאי/ת<//>` : html`<span class="muted">${hp.membershipStatus !== 'active' ? 'לא: המנוי אינו פעיל' : 'לא: מחוץ לקבוצת הממליצים'}</span>`],
          ['עודכן בייבוא', fmtDate(hp.importedAt)],
        ]} />` : html`<div class="muted">המספר לא נמצא במאגר ${business().name}. המשתמש הגיע דרך המלצה ואינו זכאי להמליץ.</div>`}
      <//>
      <${Card} title="ארנק" icon="wallet" actions=${u && canFin && html`<${Dropdown} size="sm" icon="edit" label="KYC" items=${['none', 'pending', 'verified', 'rejected'].filter((k) => k !== u.kyc).map((k) => ({ label: KYC_STATUS[k].label, onClick: () => report(setKyc(u.id, k), 'סטטוס ה-KYC עודכן') }))} />`}>
        ${u ? html`
          <div class="row between"><span class="muted">זמין למשיכה</span><b class="num" style="font-size:22px">${money(w.available)}</b></div>
          <div class="legend" style="margin-top:10px">
            <div><i style="background:var(--amber)"></i>ממתין (${db.settings.rewardHoldDays} יום)<b class="num">${money(w.pending)}</b></div>
            <div><i style="background:var(--blue)"></i>בתהליך משיכה<b class="num">${money(w.in_withdrawal)}</b></div>
            <div><i style="background:var(--border-strong)"></i>נמשך עד היום<b class="num">${money(w.withdrawn)}</b></div>
            ${w.debt > 0 && html`<div><i style="background:var(--red)"></i>חוב לקיזוז<b class="num" style="color:var(--red-text)">${money(w.debt)}</b></div>`}
          </div>
          <div class="row between mt-12"><span class="muted">אימות זהות (PayMe)</span><${StatusBadge} map=${KYC_STATUS} value=${u.kyc} /></div>
        ` : html`<div class="muted">הארנק נפתח רק אחרי הרשמה לאפליקציה.</div>`}
      <//>
    </div>

    ${u && html`<div class="grid g2 mb-16">
      <${Card} title="הסכמות והעדפות" icon="terms">
        <${Dl} items=${[
          ['תקנון', html`גרסה ${u.termsVersion} · אושר ${fmtDateTime(u.termsAt)}${db.terms.find((t) => t.status === 'active')?.version !== u.termsVersion ? html` <${Badge} tone="amber">גרסה ישנה<//>` : ''}`],
          ['דיוור שיווקי', html`${u.marketing ? html`<${Badge} tone="green">מאושר<//>` : html`<${Badge}>לא מאושר<//>`} <span class="muted small">עודכן ${fmtDate(u.marketingAt)}</span>`],
          ['התראות', NOTIF_PREF[u.notifPref]],
        ]} />
      <//>
      <${Card} title="היסטוריית הסכמות" icon="clock">
        <div class="timeline">${[...u.consentLog].reverse().map((c) => html`<div class="tl-item"><span class=${`tl-dot ${c.value ? 'green' : 'gray'}`}></span><div>
          <div>${c.type === 'terms' ? `אישור תקנון, גרסה ${c.version}` : c.value ? 'הסכמה לדיוור שיווקי' : 'הסרה מדיוור שיווקי'}</div><div class="muted small">${fmtDateTime(c.at)}</div></div></div>`)}</div>
      <//>
    </div>
    <${Card} flush>
      <div style="padding:0 14px"><${Tabs} tabs=${tabs} value=${tab} onChange=${setTab} /></div>
      <div style="margin-top:-20px">
      ${tab === 'referrer' && html`<${DataTable} cols=${recCols('refereeId', 'מומלץ/ת')} rows=${asReferrer} initialSort=${sortNew} noun="המלצות" empty=${none('עוד לא נשלחו המלצות', eligible ? 'המשתמש זכאי להמליץ אבל עדיין לא שיתף קמפיין.' : 'המשתמש אינו זכאי להמליץ.')} />`}
      ${tab === 'referee' && html`<${DataTable} cols=${recCols('referrerId', 'ממליץ/ה')} rows=${asReferee} initialSort=${sortNew} noun="המלצות" empty=${none('לא התקבלו המלצות', 'המשתמש לא נרשם דרך קישור המלצה.')} />`}
      ${tab === 'tx' && html`<${DataTable} cols=${txCols} rows=${txs} initialSort=${{ i: 5, desc: true }} onRow=${(t) => go(`/transactions?tx=${t.id}`)} noun="עסקאות" empty=${none('אין עסקאות', 'אין עסקאות שבהן המשתמש רוכש או ממליץ.')} />`}
      ${tab === 'rewards' && html`<${DataTable} cols=${rwCols} rows=${rewards} initialSort=${{ i: 5, desc: true }} noun="תגמולים" empty=${none('אין תגמולים', 'תגמול נוצר כשעסקה מאושרת.')} />`}
      ${tab === 'wd' && html`<${DataTable} cols=${wdCols} rows=${wds} initialSort=${sortNew} onRow=${() => go('/withdrawals')} noun="משיכות" empty=${none('אין בקשות משיכה', 'המשתמש עוד לא ביקש למשוך כסף מהארנק.')} />`}
      </div>
    <//>`}`;
}

// ============================================================ B-06
const MAX_MB = 10;
let xlsxLoading = null;
const loadXlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : (xlsxLoading ||= new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
  s.onload = () => resolve(window.XLSX);
  s.onerror = () => { xlsxLoading = null; reject(new Error('לא ניתן לטעון את רכיב קריאת ה-Excel. אפשר לשמור את הקובץ כ-CSV ולהעלות שוב')); };
  document.head.appendChild(s);
}));
async function readTable(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['csv', 'xlsx', 'xls'].includes(ext)) throw new Error('סוג הקובץ לא נתמך. יש להעלות קובץ Excel (xlsx) או CSV');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`הקובץ גדול מדי (עד ${MAX_MB}MB)`);
  if (!file.size) throw new Error('הקובץ ריק');
  const buf = await file.arrayBuffer();
  let rows;
  if (ext === 'csv') {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { throw new Error('הקובץ אינו בקידוד UTF-8. יש לשמור אותו כ-"CSV UTF-8" ולהעלות שוב'); }
    rows = parseCsv(text.replace(/^﻿/, ''));
  } else {
    const XLSX = await loadXlsx();
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }).map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some((c) => c !== ''));
  }
  if (rows.length < 2) throw new Error('בקובץ אין שורות נתונים (נדרשת שורת כותרות ולפחות שורה אחת)');
  if (rows.length > 50001) throw new Error('הקובץ מכיל יותר מ-50,000 שורות. יש לפצל אותו');
  return { headers: rows[0], data: rows.slice(1) };
}
const sampleCsv = () => {
  const b = business().branches;
  return [IMPORT_FIELDS.map((f) => f.key).join(','),
    `MC-90001,דנה,ישראלי,050-1234567,member,active,${b[0].name},כן,dana@example.com,f,1990,תל אביב`,
    `MC-90002,יוסי,כהן,0521234567,member,frozen,${b[1]?.name || b[0].name},לא,,m,1985,הרצליה`,
    `MC-90003,מיכל,לוי,+972541234567,lead,ended,${b[0].name},לא,michal@example.com,,,`].join('\r\n');
};

export function ImportPage() {
  const biz = business();
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null); // { name, headers, data }
  const [map, setMap] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const [view, setView] = useState('errors');
  const [result, setResult] = useState(null);
  const inputRef = useRef();
  const allowed = can('import');

  const pick = async (f) => {
    if (!f) return;
    setErr(''); setBusy(true);
    try {
      const t = await readTable(f);
      setFile({ name: f.name, ...t }); setMap(autoMap(t.headers)); setStep(2);
    } catch (e) { setErr(e.message || 'לא ניתן לקרוא את הקובץ'); }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
  };
  const reset = () => { setStep(1); setFile(null); setMap({}); setErr(''); setResult(null); setView('errors'); };

  const missing = IMPORT_FIELDS.filter((f) => f.required && !(map[f.key] >= 0));
  const usedTwice = Object.values(map).filter((v) => v >= 0).some((v, i, a) => a.indexOf(v) !== i);

  const checked = useMemo(() => {
    if (step < 3 || !file) return null;
    const rows = validateImport(file.data, map, biz.branches);
    const byPhone = new Map(scope.hpCustomers.map((h) => [h.phone, h.id]));
    rows.forEach((r) => { const owner = r.rec.phone && byPhone.get(r.rec.phone); if (owner && r.rec.hpId && owner !== r.rec.hpId) r.errors.push({ field: 'mobile_phone', msg: `הטלפון כבר משויך ללקוח ${owner} במאגר` }); });
    const errors = rows.filter((r) => r.errors.length);
    const dups = rows.filter((r) => !r.errors.length && r.dupOf != null);
    const valid = rows.filter((r) => !r.errors.length && r.dupOf == null);
    const existing = new Set(scope.hpCustomers.map((h) => h.id));
    return { rows, errors, dups, valid, updates: valid.filter((r) => existing.has(r.rec.hpId)).length };
  }, [step, file, map]);

  const errorReport = () => {
    const list = [...checked.errors, ...checked.dups].sort((a, b) => a.line - b.line);
    download(`import-errors-${todayYmd()}.csv`, toCsv(list, [
      { label: 'שורה בקובץ', key: 'line' }, { label: 'סוג', get: (r) => (r.errors.length ? 'שגיאה' : 'כפילות') },
      { label: 'פירוט', get: (r) => (r.errors.length ? r.errors.map((e) => e.msg).join('; ') : `כפילות של שורה ${r.dupOf}`) },
      ...file.headers.map((h, i) => ({ label: h, get: (r) => r.raw[i] ?? '' })),
    ]));
  };
  const doImport = async () => {
    const ok = await confirmDialog({ title: 'ייבוא למאגר', confirm: `ייבוא ${fmtNum(checked.valid.length)} שורות`, body: html`<div class="col gap-8">
      <div>ייובאו <b>${fmtNum(checked.valid.length)}</b> שורות תקינות: ${fmtNum(checked.valid.length - checked.updates)} חדשות ו-${fmtNum(checked.updates)} עדכונים לרשומות קיימות.</div>
      ${(checked.errors.length > 0 || checked.dups.length > 0) && html`<div class="muted">${fmtNum(checked.errors.length)} שורות שגויות ו-${fmtNum(checked.dups.length)} כפילויות ידולגו.</div>`}
      <div class="muted">אחרי הייבוא תתבצע התאמה מחדש של משתמשי האפליקציה לפי מספר טלפון, והזכאות להמליץ תתעדכן.</div></div>` });
    if (!ok) return;
    const res = runImport(checked.valid, { fileName: file.name, total: checked.rows.length, errors: checked.errors.length, duplicates: checked.dups.length });
    if (report(res)) { setResult({ ...res, valid: checked.valid.length, errors: checked.errors.length, dups: checked.dups.length }); setStep(4); }
  };

  const steps = ['העלאת קובץ', 'מיפוי עמודות', 'בדיקה ותצוגה מקדימה', 'סיום'];
  const histCols = [
    { label: 'קובץ', render: (i) => html`<div class="row"><${Icon} name="file" /><span class="ltr">${i.fileName}</span></div>` },
    { label: 'תאריך', sort: (i) => i.at, render: (i) => fmtDateTime(i.at) }, { label: 'בוצע ע"י', render: (i) => i.by },
    { label: 'שורות', cls: 'end', render: (i) => fmtNum(i.total) }, { label: 'תקינות', cls: 'end', render: (i) => fmtNum(i.valid) },
    { label: 'שגויות', cls: 'end', render: (i) => (i.errors ? html`<span style="color:var(--red-text)">${i.errors}</span>` : 0) }, { label: 'כפילויות', cls: 'end', render: (i) => i.duplicates },
    { label: 'חדשות', cls: 'end', render: (i) => fmtNum(i.created) }, { label: 'עודכנו', cls: 'end', render: (i) => fmtNum(i.updated) }, { label: 'שינויי זכאות', cls: 'end', render: (i) => i.rematched },
  ];
  const fieldLabel = (k) => IMPORT_FIELDS.find((f) => f.key === k)?.label || k;
  const rowCols = (kind) => [
    { label: 'שורה', cls: 'w1', sort: (r) => r.line, render: (r) => html`<span class="num">${r.line}</span>` },
    { label: 'מזהה בעסק', render: (r) => html`<${Ltr}>${r.rec.hpId || '—'}<//>` },
    { label: 'שם', render: (r) => fullName(r.rec) },
    { label: 'טלפון', render: (r) => html`<${Ltr}>${r.rec.phone ? fmtPhone(r.rec.phone) : (map.mobile_phone >= 0 ? r.raw[map.mobile_phone] : '') || '—'}<//>` },
    kind === 'errors' ? { label: 'שגיאות', render: (r) => html`<div class="row wrap" style="gap:4px">${r.errors.map((e) => html`<${Badge} tone="red">${fieldLabel(e.field)}: ${e.msg}<//>`)}</div>` }
      : kind === 'dups' ? { label: 'פירוט', render: (r) => `כפילות של שורה ${r.dupOf} (אותו מזהה או אותו טלפון). השורה הראשונה נשמרת` }
      : { label: 'מנוי', render: (r) => html`<${StatusBadge} map=${MEMBERSHIP_STATUS} value=${r.rec.membershipStatus} />` },
    ...(kind === 'valid' ? [{ label: 'מועדון בית', render: (r) => branchName(r.rec.homeClub) }, { label: 'קבוצת ממליצים', render: (r) => (r.rec.pilotGroup ? 'כן' : 'לא') }, { label: 'פעולה', render: (r) => (scope.hpCustomers.some((h) => h.id === r.rec.hpId) ? 'עדכון' : html`<${Badge} tone="green">חדש<//>`) }] : []),
  ];

  return html`
    <${PageHead} title="ייבוא לקוחות" sub=${`טעינה ועדכון של מאגר הלקוחות של ${biz.name}. הזיהוי באפליקציה נעשה לפי מספר הטלפון הנייד.`}>
      <${Button} icon="download" onClick=${() => download('loop-import-sample.csv', sampleCsv())}>קובץ לדוגמה<//>
    <//>
    ${!allowed && html`<div class="mb-16"><${Note} tone="amber" icon="lock">לתפקיד שלך אין הרשאה לייבא לקוחות. אפשר לצפות בהיסטוריית הייבוא בלבד.<//></div>`}
    ${allowed && html`<${Card} class="mb-16">
      <div class="steps">${steps.map((s, i) => html`<div class=${`step ${i + 1 < step || step === 4 ? 'done' : i + 1 === step ? 'cur' : ''}`}>${s}</div>`)}</div>

      ${step === 1 && html`
        <div class=${`drop ${over ? 'over' : ''}`} role="button" tabindex="0" onClick=${() => inputRef.current.click()} onKeyDown=${(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current.click()}
          onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}>
          <div class="ico"><${Icon} name="upload" size=${20} /></div>
          <div class="strong">${busy ? 'קורא את הקובץ…' : 'גוררים לכאן קובץ, או לוחצים לבחירה'}</div>
          <div class="muted small mt-4">Excel (xlsx) או CSV בקידוד UTF-8 · עד ${MAX_MB}MB · שורה ראשונה: כותרות העמודות</div>
          <input ref=${inputRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange=${(e) => pick(e.target.files[0])} />
        </div>
        ${err && html`<div class="mt-12"><${Note} tone="red" icon="alert">${err}<//></div>`}
        <div class="grid g2 mt-16">
          <div><div class="strong mb-8">שדות חובה</div><div class="row wrap" style="gap:6px">${IMPORT_FIELDS.filter((f) => f.required).map((f) => html`<${Badge} tone=${f.keyField ? 'accent' : 'outline'}>${f.label}${f.keyField ? ' (מפתח זיהוי)' : ''}<//>`)}</div></div>
          <div><div class="strong mb-8">שדות רשות</div><div class="row wrap" style="gap:6px">${IMPORT_FIELDS.filter((f) => !f.required).map((f) => html`<${Badge} tone="outline">${f.label}<//>`)}</div></div>
        </div>
        <div class="mt-16"><${Note} tone="gray">ייבוא חוזר מעדכן רשומות קיימות לפי מזהה הלקוח אצל העסק. רק מנוי <b>פעיל</b> שמסומן ב<b>קבוצת הממליצים</b> הופך לממליץ. ערכי "מועדון בית" צריכים להתאים לשמות הסניפים במסך השותפים.<//></div>`}

      ${step === 2 && file && html`
        <div class="row between wrap mb-16"><div><span class="strong ltr">${file.name}</span><span class="muted"> · ${fmtNum(file.data.length)} שורות נתונים · ${file.headers.length} עמודות</span></div><button class="linkbtn" onClick=${reset}>החלפת קובץ</button></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>שדה במערכת</th><th>עמודה בקובץ</th><th>דוגמה מהשורה הראשונה</th></tr></thead>
          <tbody>${IMPORT_FIELDS.map((f) => { const idx = map[f.key]; const clash = idx >= 0 && Object.entries(map).some(([k, v]) => k !== f.key && v === idx); return html`<tr class=${f.required && !(idx >= 0) ? 'warn' : clash ? 'bad' : ''}>
            <td><b>${f.label}</b>${f.required && html`<span class="req" style="color:var(--red)"> *</span>`}${f.keyField && html` <${Badge} tone="accent">מפתח זיהוי<//>`}${f.hint && html`<div class="muted small">${f.hint}</div>`}</td>
            <td><select class="input select" style="min-width:200px" aria-label=${`עמודה עבור ${f.label}`} value=${idx} onChange=${(e) => setMap({ ...map, [f.key]: Number(e.target.value) })}>
              <option value="-1">${f.required ? 'בחירת עמודה…' : 'לא לייבא'}</option>${file.headers.map((hd, i) => html`<option value=${i}>${hd || `עמודה ${i + 1}`}</option>`)}</select>
              ${clash && html`<div class="err" style="color:var(--red-text);font-size:12px">העמודה משויכת לשדה נוסף</div>`}</td>
            <td class="muted">${idx >= 0 ? file.data[0][idx] || '—' : '—'}</td></tr>`; })}</tbody></table></div>
        ${missing.length > 0 && html`<div class="mt-12"><${Note} tone="amber" icon="alert">יש לשייך עמודה לכל שדות החובה. חסר: <b>${missing.map((f) => f.label).join(', ')}</b>.<//></div>`}
        <div class="row mt-16"><${Button} variant="primary" disabled=${missing.length > 0 || usedTwice} onClick=${() => { setStep(3); setView('errors'); }}>המשך לבדיקה<//><${Button} onClick=${reset}>ביטול<//></div>`}

      ${step === 3 && checked && html`
        <div class="grid g4 mb-16">
          <${Kpi} label="שורות בקובץ" value=${fmtNum(checked.rows.length)} icon="file" />
          <${Kpi} label="תקינות לייבוא" value=${fmtNum(checked.valid.length)} sub=${`${fmtNum(checked.valid.length - checked.updates)} חדשות · ${fmtNum(checked.updates)} עדכונים`} icon="check" />
          <${Kpi} label="שגויות" value=${fmtNum(checked.errors.length)} sub="ידולגו בייבוא" icon="alert" />
          <${Kpi} label="כפילויות" value=${fmtNum(checked.dups.length)} sub="נשמרת ההופעה הראשונה" icon="copy" />
        </div>
        <${Tabs} value=${view} onChange=${setView} tabs=${[{ id: 'errors', label: 'שגיאות', count: checked.errors.length }, { id: 'dups', label: 'כפילויות', count: checked.dups.length }, { id: 'valid', label: 'תצוגה מקדימה', count: Math.min(5, checked.valid.length) }]} />
        ${view === 'errors' && html`<${DataTable} cols=${rowCols('errors')} rows=${checked.errors} rowKey=${(r) => r.line} pageSize=${8} noun="שורות" empty=${html`<${Empty} icon="check" title="אין שגיאות" text="כל השורות עברו את הבדיקות." />`} />`}
        ${view === 'dups' && html`<${DataTable} cols=${rowCols('dups')} rows=${checked.dups} rowKey=${(r) => r.line} pageSize=${8} noun="שורות" empty=${html`<${Empty} icon="check" title="אין כפילויות" />`} />`}
        ${view === 'valid' && html`<${DataTable} cols=${rowCols('valid')} rows=${checked.valid.slice(0, 5)} rowKey=${(r) => r.line} noun="שורות (5 הראשונות)" empty=${html`<${Empty} icon="alert" title="אין שורות תקינות" text="יש לתקן את הקובץ ולהעלות שוב." />`} />`}
        <div class="row wrap mt-16">
          <${Button} variant="primary" icon="upload" disabled=${!checked.valid.length} onClick=${doImport}>ייבוא ${fmtNum(checked.valid.length)} שורות תקינות<//>
          ${(checked.errors.length > 0 || checked.dups.length > 0) && html`<${Button} icon="download" onClick=${errorReport}>הורדת דוח שגיאות<//>`}
          <${Button} onClick=${() => setStep(2)}>חזרה למיפוי<//><${Button} variant="ghost" onClick=${reset}>ביטול<//>
        </div>`}

      ${step === 4 && result && html`
        <${Empty} icon="check" title="הייבוא הושלם" text=${`${fmtNum(result.valid)} שורות נטענו מהקובץ ${file.name}.`}>
          <${Button} variant="primary" onClick=${() => go('/customers')}>לרשימת הלקוחות<//><${Button} onClick=${reset}>ייבוא נוסף<//>
        <//>
        <div class="grid g4 mt-16">
          <${Kpi} label="רשומות חדשות" value=${fmtNum(result.created)} /><${Kpi} label="רשומות שעודכנו" value=${fmtNum(result.updated)} />
          <${Kpi} label="דולגו" value=${fmtNum(result.errors + result.dups)} sub=${`${result.errors} שגויות · ${result.dups} כפילויות`} />
          <${Kpi} label="שינויי זכאות" value=${fmtNum(result.rematched)} sub=${`${result.gained} הפכו לממליצים · ${result.lost} איבדו זכאות`} />
        </div>`}
    <//>`}
    <${Card} title="היסטוריית ייבוא" icon="clock" flush>
      <${DataTable} cols=${histCols} rows=${scope.imports} noun="ייבואים" empty=${html`<${Empty} icon="upload" title="עוד לא בוצע ייבוא" />`} />
    <//>`;
}
