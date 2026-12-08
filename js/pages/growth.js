// אנליטיקה מתקדמת, אוטומציות, ניהול תוכן (Discover / קטגוריות / פיד) וגיימיפיקציה.
import { html, useState, useEffect } from '../lib.js';
import {
  db, scope, business, branchName, can, userById, hpOfUser, campaignById, profileKey, logExport, leaderboard,
  runAutomationsNow, saveAutomation, saveCategory, moveCategory, setCampaignDiscover, saveDiscover, savePost, setPostStatus, saveGamification,
} from '../store.js';
import {
  Button, PageHead, Card, DataTable, Badge, StatusBadge, Empty, Note, Kpi, Tabs, Modal, Field, Toggle, Seg, UserCell, Icon, Ltr, Dropdown,
  toast, confirmDialog, report,
} from '../ui.js';
import { guard } from '../shell.js';
import { Funnel } from './common.js';
import { fmtDate, fmtDateTime, fmtNum, money, pct, ago, fullName, toCsv, download, todayYmd, ymd, DAY, uid, calcEcon, econComplete, CHANNEL, PAY_METHOD, REC_STATUS, CAMPAIGN_STATUS } from '../logic.js';

const Select = ({ value, onChange, options, label, disabled }) => html`<select class="input select" aria-label=${label} disabled=${disabled} value=${value} onChange=${(e) => onChange(e.target.value)}>
  ${options.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>`;
const Input = ({ value, onInput, ...rest }) => html`<input class="input" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} ...${rest} />`;
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
const daysAgo = (n) => ymd(new Date(Date.now() - n * DAY));
const useDirty = (dirty) => useEffect(() => { guard.dirty = dirty; return () => { guard.dirty = false; }; }, [dirty]);
const lock = (text) => html`<div class="mb-16"><${Note} tone="gray" icon="lock">${text}<//></div>`;
/** פס אופקי בגוון אחד, לצד הערך המספרי. הערך תמיד כתוב, כך שהצבע אינו הנשא היחיד של המידע. */
const Meter = ({ value, max, label }) => html`<div class="row gap-8" title=${label || ''}><span style="flex:1;height:8px;border-radius:4px;background:var(--surface-3);overflow:hidden;min-width:60px"><i style=${`display:block;height:100%;border-radius:4px;background:var(--accent);width:${max ? Math.max(2, (value / max) * 100) : 0}%`}></i></span></div>`;
const median = (arr) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dur = (ms) => (ms == null ? '—' : ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))} דק׳` : ms < 2 * DAY ? `${Math.round(ms / 3600000)} שע׳` : `${(ms / DAY).toFixed(1)} ימים`);

// ============================================================ אנליטיקה
/** גרף עמודות של סדרה אחת, עם ערך מוצג בריחוף. לכל מדד גרף משלו וציר משלו (בלי ציר כפול). */
function BarSeries({ title, buckets, pick, unit }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...buckets.map(pick));
  const total = sum(buckets, pick);
  const cur = hover != null ? buckets[hover] : null;
  return html`<div>
    <div class="row between"><div class="strong">${title}</div><div class="muted small">${cur ? html`${cur.label}: <b style="color:var(--text)">${fmtNum(pick(cur))}</b> ${unit}` : html`סה"כ <b style="color:var(--text)">${fmtNum(total)}</b> · שיא ${fmtNum(max)}`}</div></div>
    <div class="bars mt-8" style="gap:2px;height:96px" onMouseLeave=${() => setHover(null)}>${buckets.map((b, i) => html`<div tabindex="0" role="img" aria-label=${`${b.label}: ${pick(b)} ${unit}`} onMouseEnter=${() => setHover(i)} onFocus=${() => setHover(i)} onBlur=${() => setHover(null)}
      style=${`height:${(pick(b) / max) * 100}%;border-radius:4px 4px 0 0;opacity:${hover == null || hover === i ? 1 : 0.45}`}></div>`)}</div>
    <div class="row between muted small mt-4"><span>${buckets[0]?.label}</span><span>${buckets[buckets.length - 1]?.label}</span></div>
  </div>`;
}

export function Analytics() {
  const biz = business();
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(todayYmd());
  const [camp, setCamp] = useState('');
  const valid = from && to && from <= to;
  const inR = (iso) => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
  const recs = valid ? scope.recs.filter((r) => inR(r.sentAt) && (!camp || r.campaignId === camp)) : [];
  const txAll = valid ? scope.txs.filter((t) => ['approved', 'refunded', 'chargeback'].includes(t.status) && inR(t.approvedAt) && (!camp || t.campaignId === camp)) : [];
  const txs = txAll.filter((t) => t.status === 'approved');
  const step = (n) => recs.filter((r) => REC_STATUS[r.status].step >= n).length;
  const stats = { exposures: sum(scope.campaigns.filter((c) => !camp || c.id === camp), (c) => (c.exposures || 0) + (c.qrScans || 0)), sent: recs.length, opened: step(2), registered: step(3), purchased: step(4) };
  const referrers = new Set(recs.map((r) => r.referrerId));
  const revenue = sum(txs, (t) => t.amount);

  // סדרת זמן: יומי עד 45 יום, מעבר לזה שבועי
  const days = valid ? Math.round((new Date(to) - new Date(from)) / DAY) + 1 : 0;
  const size = days > 45 ? 7 : 1;
  const buckets = [];
  for (let i = 0; i < days; i += size) {
    const a = ymd(new Date(new Date(from + 'T12:00:00').getTime() + i * DAY)), b = ymd(new Date(new Date(from + 'T12:00:00').getTime() + Math.min(days - 1, i + size - 1) * DAY));
    const inB = (iso) => iso && iso.slice(0, 10) >= a && iso.slice(0, 10) <= b;
    buckets.push({ label: size === 1 ? fmtDate(a).slice(0, 5) : `${fmtDate(a).slice(0, 5)}–${fmtDate(b).slice(0, 5)}`, sent: recs.filter((r) => inB(r.sentAt)).length, bought: txs.filter((t) => inB(t.approvedAt)).length });
  }

  const branchOfRec = (r) => hpOfUser(userById(r.referrerId))?.homeClub;
  const byBranch = biz.branches.map((b) => {
    const rr = recs.filter((r) => branchOfRec(r) === b.id), tt = txs.filter((t) => t.branchId === b.id);
    return { id: b.id, name: b.name, referrers: new Set(rr.map((r) => r.referrerId)).size, sent: rr.length, purchases: tt.length, revenue: sum(tt, (t) => t.amount) };
  }).filter((x) => x.sent || x.purchases);
  const byChannel = Object.keys(CHANNEL).map((k) => { const rr = recs.filter((r) => r.channel === k); return { id: k, name: CHANNEL[k], sent: rr.length, opened: rr.filter((r) => r.openedAt).length, purchased: rr.filter((r) => r.status === 'purchased').length }; }).filter((x) => x.sent);
  const byMethod = Object.keys(PAY_METHOD).map((k) => { const tt = txs.filter((t) => t.method === k); return { id: k, name: PAY_METHOD[k], count: tt.length, revenue: sum(tt, (t) => t.amount) }; }).filter((x) => x.count);
  const byCamp = scope.campaigns.filter((c) => c.status !== 'draft' && (!camp || c.id === camp)).map((c) => {
    const rr = recs.filter((r) => r.campaignId === c.id), ta = txAll.filter((t) => t.campaignId === c.id), tt = ta.filter((t) => t.status === 'approved');
    return { id: c.id, c, sent: rr.length, opened: rr.filter((r) => r.openedAt).length, purchases: tt.length, revenue: sum(tt, (t) => t.amount), rewards: sum(tt, (t) => t.split.referrer + t.split.referee), fee: sum(tt, (t) => t.split.fee), refunds: ta.length - tt.length };
  });
  const top = [...referrers].map((id) => { const rr = recs.filter((r) => r.referrerId === id), tt = txs.filter((t) => t.referrerId === id); return { id, user: userById(id), sent: rr.length, purchases: tt.length, earned: sum(tt, (t) => t.split.referrer) }; }).filter((x) => x.user).sort((a, b) => b.purchases - a.purchases || b.sent - a.sent).slice(0, 8);
  const t1 = median(recs.filter((r) => r.openedAt).map((r) => new Date(r.openedAt) - new Date(r.sentAt)));
  const t2 = median(recs.filter((r) => r.registeredAt).map((r) => new Date(r.registeredAt) - new Date(r.openedAt)));
  const t3 = median(recs.filter((r) => r.purchasedAt).map((r) => new Date(r.purchasedAt) - new Date(r.registeredAt)));
  const maxOf = (list, k) => Math.max(1, ...list.map((x) => x[k]));

  const exportCsv = () => {
    if (!report(logExport('אנליטיקה: השוואת קמפיינים', byCamp.length))) return;
    download(`loop-analytics-${from}_${to}.csv`, toCsv(byCamp, [
      { label: 'קוד קמפיין', get: (x) => x.c.code }, { label: 'קמפיין', get: (x) => x.c.title }, { label: 'המלצות', key: 'sent' }, { label: 'נפתחו', key: 'opened' }, { label: 'רכישות', key: 'purchases' },
      { label: 'המרה %', get: (x) => pct(x.purchases, x.sent) }, { label: 'מחזור', key: 'revenue' }, { label: 'תגמולים', key: 'rewards' }, { label: 'עמלת LOOP', key: 'fee' }, { label: 'זיכויים', key: 'refunds' },
    ]));
  };
  const presets = [['30 יום', 30], ['90 יום', 90], ['שנה', 365]];
  const num = (v) => html`<span class="num">${fmtNum(v)}</span>`;

  return html`
    <${PageHead} title="אנליטיקה" sub=${`ביצועי ההמלצות של ${biz.name} לאורך זמן, לפי סניף, ערוץ וקמפיין.`}>
      ${can('export') && html`<${Button} icon="download" disabled=${!byCamp.length} onClick=${exportCsv}>ייצוא CSV<//>`}
    <//>
    <${Card} class="mb-16">
      <div class="row wrap gap-12" style="align-items:flex-end">
        <${Field} label="מתאריך"><input class="input" type="date" value=${from} onInput=${(e) => setFrom(e.target.value)} /><//>
        <${Field} label="עד תאריך"><input class="input" type="date" value=${to} onInput=${(e) => setTo(e.target.value)} /><//>
        <${Field} label="קמפיין"><${Select} label="קמפיין" value=${camp} onChange=${setCamp} options=${[['', 'כל הקמפיינים'], ...scope.campaigns.filter((c) => c.status !== 'draft').map((c) => [c.id, `${c.code} · ${c.title}`])]} /><//>
        <div class="chips" style="padding-bottom:3px">${presets.map(([l, n]) => html`<button class=${`chip ${from === daysAgo(n) && to === todayYmd() ? 'on' : ''}`} onClick=${() => { setFrom(daysAgo(n)); setTo(todayYmd()); }}>${l}</button>`)}</div>
      </div>
      ${!valid && html`<div class="mt-12"><${Note} tone="amber" icon="alert">תאריך הסיום חייב להיות אחרי תאריך ההתחלה.<//></div>`}
    <//>
    <div class="grid g4 mb-16">
      <${Kpi} label="המלצות שנשלחו" value=${fmtNum(recs.length)} sub=${`${referrers.size} ממליצים פעילים · ${referrers.size ? (recs.length / referrers.size).toFixed(1) : 0} לממליץ`} icon="send" />
      <${Kpi} label="המרה מהמלצה לרכישה" value=${`${pct(stats.purchased, recs.length)}%`} sub=${`${pct(stats.opened, recs.length)}% נפתחו · ${pct(stats.registered, stats.opened)}% מהם נרשמו`} icon="trend" />
      <${Kpi} label="מחזור רכישות" value=${money(revenue)} sub=${`${txs.length} רכישות · ממוצע ${money(txs.length ? revenue / txs.length : 0)}`} icon="card" />
      <${Kpi} label="עלות תגמולים לרכישה" value=${money(txs.length ? sum(txs, (t) => t.split.referrer + t.split.referee) / txs.length : 0)} sub=${`זיכויים: ${pct(txAll.length - txs.length, txAll.length)}% מהרכישות`} icon="gift" />
    </div>
    ${!recs.length && !txs.length ? html`<${Card}><${Empty} icon="trend" title="אין פעילות בטווח שנבחר" text="אפשר להרחיב את טווח התאריכים או לבחור קמפיין אחר." /><//>` : html`
    <div class="grid g2 mb-16">
      <${Card} title=${`מגמה ${size === 1 ? 'יומית' : 'שבועית'}`} icon="calendar">
        <div class="col gap-24">
          <${BarSeries} title="המלצות שנשלחו" buckets=${buckets} pick=${(b) => b.sent} unit="המלצות" />
          <${BarSeries} title="רכישות מאושרות" buckets=${buckets} pick=${(b) => b.bought} unit="רכישות" />
        </div>
      <//>
      <${Card} title="משפך ההמלצה בטווח" icon="trend"><${Funnel} stats=${stats} />
        <div class="grid g3 mt-16">
          <div><div class="muted small">משליחה לפתיחה</div><b class="num">${dur(t1)}</b></div>
          <div><div class="muted small">מפתיחה להרשמה</div><b class="num">${dur(t2)}</b></div>
          <div><div class="muted small">מהרשמה לרכישה</div><b class="num">${dur(t3)}</b></div>
        </div>
        <div class="muted small mt-4">זמן חציוני בין השלבים.</div>
      <//>
    </div>
    <div class="grid g2 mb-16">
      <${Card} title="לפי סניף" icon="building" flush>
        <${DataTable} rows=${byBranch} initialSort=${{ i: 3, desc: true }} noun="סניפים" empty=${html`<${Empty} title="אין נתונים" />`} cols=${[
          { label: 'סניף', sort: (x) => x.name, render: (x) => html`<b>${x.name}</b>` }, { label: 'ממליצים', cls: 'end', sort: (x) => x.referrers, render: (x) => num(x.referrers) },
          { label: 'המלצות', cls: 'end', sort: (x) => x.sent, render: (x) => num(x.sent) }, { label: 'רכישות', cls: 'end', sort: (x) => x.purchases, render: (x) => num(x.purchases) },
          { label: 'מחזור', cls: 'end', sort: (x) => x.revenue, render: (x) => html`<span class="num">${money(x.revenue)}</span>` },
          { label: '', render: (x) => html`<${Meter} value=${x.revenue} max=${maxOf(byBranch, 'revenue')} label=${`${x.name}: ${money(x.revenue)}`} />` },
        ]} />
      <//>
      <${Card} title="לפי ערוץ שיתוף" icon="send" flush>
        <${DataTable} rows=${byChannel} initialSort=${{ i: 1, desc: true }} noun="ערוצים" empty=${html`<${Empty} title="אין נתונים" />`} cols=${[
          { label: 'ערוץ', render: (x) => html`<b>${x.name}</b>` }, { label: 'נשלחו', cls: 'end', sort: (x) => x.sent, render: (x) => num(x.sent) },
          { label: 'נפתחו', cls: 'end', sort: (x) => pct(x.opened, x.sent), render: (x) => `${pct(x.opened, x.sent)}%` }, { label: 'רכשו', cls: 'end', sort: (x) => pct(x.purchased, x.sent), render: (x) => `${pct(x.purchased, x.sent)}%` },
          { label: 'נתח מההמלצות', render: (x) => html`<${Meter} value=${x.sent} max=${maxOf(byChannel, 'sent')} label=${`${x.name}: ${x.sent}`} />` },
        ]} />
      <//>
    </div>
    <${Card} title="השוואת קמפיינים" icon="campaign" flush class="mb-16">
      <${DataTable} rows=${byCamp} initialSort=${{ i: 5, desc: true }} noun="קמפיינים" onRow=${(x) => (location.hash = `/campaigns/${x.id}`)} empty=${html`<${Empty} title="אין קמפיינים" />`} cols=${[
        { label: 'קמפיין', sort: (x) => x.c.title, render: (x) => html`<b>${x.c.title}</b><div class="muted small ltr">${x.c.code}</div>` },
        { label: 'סטטוס', render: (x) => html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${x.c.status} />` },
        { label: 'המלצות', cls: 'end', sort: (x) => x.sent, render: (x) => num(x.sent) }, { label: 'רכישות', cls: 'end', sort: (x) => x.purchases, render: (x) => num(x.purchases) },
        { label: 'המרה', cls: 'end', sort: (x) => pct(x.purchases, x.sent), render: (x) => `${pct(x.purchases, x.sent)}%` },
        { label: 'מחזור', cls: 'end', sort: (x) => x.revenue, render: (x) => html`<b class="num">${money(x.revenue)}</b>` },
        { label: 'תגמולים', cls: 'end', sort: (x) => x.rewards, render: (x) => html`<span class="num">${money(x.rewards)}</span>` },
        { label: 'עמלת LOOP', cls: 'end', sort: (x) => x.fee, render: (x) => html`<span class="num">${money(x.fee)}</span>` },
        { label: 'זיכויים', cls: 'end', sort: (x) => x.refunds, render: (x) => (x.refunds ? html`<span style="color:var(--red-text)">${x.refunds}</span>` : '—') },
      ]} />
    <//>
    <div class="grid g2">
      <${Card} title="הממליצים המובילים" icon="users" flush>
        <${DataTable} rows=${top} noun="ממליצים" onRow=${(x) => (location.hash = `/profile/${profileKey(x.user)}`)} empty=${html`<${Empty} title="אין נתונים" />`} cols=${[
          { label: 'ממליץ/ה', render: (x) => html`<${UserCell} name=${fullName(x.user)} sub=${hpOfUser(x.user) ? branchName(hpOfUser(x.user).homeClub) : ''} />` },
          { label: 'המלצות', cls: 'end', render: (x) => num(x.sent) }, { label: 'רכישות', cls: 'end', render: (x) => html`<b class="num">${x.purchases}</b>` },
          { label: 'המרה', cls: 'end', render: (x) => `${pct(x.purchases, x.sent)}%` }, { label: 'הרוויח/ה', cls: 'end', render: (x) => html`<span class="num">${money(x.earned)}</span>` },
        ]} />
      <//>
      <${Card} title="אמצעי תשלום" icon="card" flush>
        <${DataTable} rows=${byMethod} initialSort=${{ i: 1, desc: true }} noun="אמצעים" empty=${html`<${Empty} title="אין רכישות בטווח" />`} cols=${[
          { label: 'אמצעי', render: (x) => html`<b>${x.name}</b>` }, { label: 'רכישות', cls: 'end', sort: (x) => x.count, render: (x) => num(x.count) },
          { label: 'מחזור', cls: 'end', sort: (x) => x.revenue, render: (x) => html`<span class="num">${money(x.revenue)}</span>` },
          { label: 'נתח', render: (x) => html`<${Meter} value=${x.count} max=${maxOf(byMethod, 'count')} label=${`${x.name}: ${x.count}`} />` },
        ]} />
      <//>
    </div>`}`;
}

// ============================================================ אוטומציות
const AUTO = {
  cap_alert: { title: 'התראה כשקמפיין מתקרב למכסה', desc: 'שולחת התראה לצוות כשמספר הרכישות מגיע לסף שנקבע מתוך מכסת המקומות.', icon: 'alert', fields: [['percent', 'סף', '%']] },
  auto_approve_withdrawal: { title: 'אישור אוטומטי של משיכות קטנות', desc: 'מאשרת ומעבירה משיכה בלי טיפול ידני, רק למשתמש עם KYC מאומת, ארנק לא מוקפא וללא חוב.', icon: 'withdraw', fields: [['maxAmount', 'עד סכום', '₪']] },
  pause_on_refund_rate: { title: 'השהיית קמפיין בשיעור זיכויים חריג', desc: 'משהה קמפיין פעיל כששיעור הזיכויים וההכחשות חוצה את הסף, כדי לעצור חשד לניצול לרעה.', icon: 'pause', fields: [['percent', 'סף זיכויים', '%'], ['minPurchases', 'מינימום רכישות', 'רכישות']] },
  referrer_bonus: { title: 'בונוס לממליץ מצטיין', desc: 'מוסיפה תגמול בונוס לארנק על כל מספר קבוע של רכישות באותו קמפיין. הבונוס ממומן מתקציב LOOP ואינו מקוזז מהעסק.', icon: 'gift', fields: [['every', 'על כל', 'רכישות'], ['amount', 'בונוס', '₪']] },
  remind_unopened: { title: 'תזכורת על המלצה שלא נפתחה', desc: 'שולחת לממליץ Push עם הצעה לשלוח שוב, כשהחבר לא פתח את הקישור.', icon: 'bell', fields: [['days', 'אחרי', 'ימים']] },
  expire_codes: { title: 'סגירת קודי מימוש שפג תוקפם', desc: 'מסמנת קודי מימוש שלא נוצלו עד תאריך התפוגה.', icon: 'clock', fields: [] },
};

export function Automations() {
  const allowed = can('settings.manage');
  const [draft, setDraft] = useState({});
  const val = (a, k) => draft[a.id]?.[k] ?? a.params[k];
  const changed = (a) => !!draft[a.id] && Object.entries(draft[a.id]).some(([k, v]) => String(v) !== String(a.params[k]));
  const saveParams = (a) => { if (report(saveAutomation(a.id, { params: draft[a.id] }), 'הכלל נשמר')) setDraft({ ...draft, [a.id]: undefined }); };
  const toggle = async (a, on) => {
    if (on && a.type === 'auto_approve_withdrawal' && !(await confirmDialog({ title: 'הפעלת אישור משיכות אוטומטי', confirm: 'הפעלה', body: `משיכות עד ${money(val(a, 'maxAmount'))} יועברו בלי בדיקה ידנית, כולל בקשות שכבר ממתינות. להפעיל?` }))) return;
    report(saveAutomation(a.id, { enabled: on, params: draft[a.id] }), on ? 'הכלל הופעל' : 'הכלל כובה');
    setDraft({ ...draft, [a.id]: undefined });
  };
  const runNow = () => { const res = runAutomationsNow(); if (report(res)) toast(res.count ? `בוצעו ${res.count} פעולות` : 'אין מה לבצע כרגע'); };
  const logCols = [
    { label: 'מועד', sort: (l) => l.at, render: (l) => html`<span class="nowrap">${fmtDateTime(l.at)}</span>` },
    { label: 'כלל', render: (l) => html`<${Badge} tone="accent">${AUTO[l.type]?.title || l.type}<//>` },
    { label: 'מה בוצע', render: (l) => l.summary },
  ];
  return html`
    <${PageHead} title="אוטומציות" sub="כללים שהמערכת מריצה לבד, כל דקה. כל פעולה אוטומטית נרשמת כאן וביומן השינויים.">
      ${allowed && html`<${Button} icon="play" onClick=${runNow}>הרצה עכשיו<//>`}
    <//>
    ${!allowed && lock('רק מנהל מערכת יכול לשנות כללי אוטומציה.')}
    <div class="grid g2 mb-16">${db.automations.map((a) => { const m = AUTO[a.type]; return html`
      <${Card} key=${a.id}>
        <div class="row top gap-12">
          <span class="k-ico" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent-text);flex:none"><${Icon} name=${m.icon} size=${17} /></span>
          <div class="grow"><div class="strong">${m.title}</div><div class="muted small mt-4">${m.desc}</div></div>
          <${Toggle} checked=${a.enabled} disabled=${!allowed} onChange=${(v) => toggle(a, v)} label="" />
        </div>
        ${m.fields.length > 0 && html`<div class="row wrap gap-12 mt-16" style="align-items:flex-end">
          ${m.fields.map(([k, label, unit]) => html`<${Field} label=${label}><div class="input-group" style="width:150px"><input class="input num" type="number" min="1" disabled=${!allowed} value=${val(a, k)} onInput=${(e) => setDraft({ ...draft, [a.id]: { ...(draft[a.id] || {}), [k]: e.target.value } })} /><span class="addon">${unit}</span></div><//>`)}
          ${changed(a) && html`<${Button} size="sm" variant="primary" onClick=${() => saveParams(a)}>שמירה<//>`}
        </div>`}
        <div class="row between muted small mt-12"><span>${a.enabled ? html`<${Badge} tone="green" dot>פעיל<//>` : html`<${Badge} dot>כבוי<//>`}</span><span>${a.runs ? `${fmtNum(a.runs)} פעולות · אחרונה ${ago(a.lastRunAt)}` : 'עוד לא הופעל'}</span></div>
      <//>`; })}</div>
    <${Card} title="יומן הרצות" icon="clock" flush>
      <${DataTable} cols=${logCols} rows=${db.autoLog} initialSort=${{ i: 0, desc: true }} noun="פעולות" empty=${html`<${Empty} icon="play" title="עוד לא בוצעו פעולות אוטומטיות" />`} />
    <//>`;
}

// ============================================================ תוכן: Discover, קטגוריות, פיד
const POST_TYPE = { story: { label: 'סיפור הצלחה', tone: 'green' }, tip: { label: 'טיפ', tone: 'blue' }, promo: { label: 'קידום עסק', tone: 'violet' } };
const POST_STATUS = { draft: { label: 'טיוטה', tone: '' }, published: { label: 'מפורסם', tone: 'green' } };
const bizName = (id) => db.businesses.find((b) => b.id === id)?.name || '—';

export function Content() {
  const allowed = can('campaign.edit');
  const [tab, setTab] = useState('discover');
  const [cat, setCat] = useState(null);
  const [post, setPost] = useState(null);
  const [w, setW] = useState(null);
  const d = db.discover;
  const weights = w || d.weights;

  // Discover הוא מסך של האפליקציה כולה, ולכן מוצגים בו הקמפיינים החיים של כל העסקים.
  const live = db.campaigns.filter((c) => ['active', 'scheduled'].includes(c.status));
  const maxReward = Math.max(1, ...live.map((c) => (econComplete(c.economics) ? calcEcon(c.economics).referee : 0)));
  const scored = live.map((c) => {
    const rr = db.recs.filter((r) => r.campaignId === c.id), bought = rr.filter((r) => r.status === 'purchased').length;
    const conv = rr.length ? bought / rr.length : 0, reward = (econComplete(c.economics) ? calcEcon(c.economics).referee : 0) / maxReward;
    const age = c.startDate ? Math.max(0, (Date.now() - new Date(c.startDate + 'T12:00:00')) / DAY) : 0, recency = Math.max(0, 1 - age / 60);
    return { id: c.id, c, conv, score: Math.round(Math.min(1, conv * 4) * weights.conversion + reward * weights.reward + recency * weights.recency) };
  });
  const ordered = [...scored].sort((a, b) => (b.c.featured - a.c.featured) || (d.mode === 'manual' ? ((a.c.rank || 999) - (b.c.rank || 999)) : (b.score - a.score)));
  const wSum = Number(weights.conversion) + Number(weights.reward) + Number(weights.recency);

  const discoverCols = [
    { label: '#', cls: 'w1', render: (x) => html`<b class="num">${ordered.indexOf(x) + 1}</b>` },
    { label: 'קמפיין', render: (x) => html`<b>${x.c.title}</b><div class="muted small">${bizName(x.c.businessId)} · <span class="ltr">${x.c.code}</span></div>` },
    { label: 'קטגוריה', render: (x) => { const k = db.categories.find((q) => q.id === db.businesses.find((b) => b.id === x.c.businessId)?.categoryId); return k ? html`<span class="row" style="gap:6px"><i style=${`width:8px;height:8px;border-radius:50%;background:${k.color}`}></i>${k.name}</span>` : '—'; } },
    { label: 'סטטוס', render: (x) => html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${x.c.status} />` },
    { label: 'המרה', cls: 'end', render: (x) => `${Math.round(x.conv * 100)}%` },
    { label: 'ציון', cls: 'end', render: (x) => html`<span class="num" style=${d.mode === 'manual' ? 'opacity:.5' : ''}>${x.score}</span>` },
    { label: 'מקודם', render: (x) => html`<${Toggle} checked=${!!x.c.featured} disabled=${!allowed} onChange=${(v) => report(setCampaignDiscover(x.id, { featured: v }), v ? 'הקמפיין מקודם בראש Discover' : 'הקידום הוסר')} label="" />` },
    { label: 'מיקום ידני', render: (x) => html`<input class="input num" type="number" min="1" max="99" style="width:70px" disabled=${!allowed || d.mode !== 'manual'} value=${x.c.rank || ''} onChange=${(e) => report(setCampaignDiscover(x.id, { rank: e.target.value }), 'המיקום עודכן')} aria-label="מיקום ידני" />` },
  ];
  const cats = [...db.categories].sort((a, b) => a.order - b.order);
  const catCols = [
    { label: 'קטגוריה', render: (k) => html`<span class="row" style="gap:8px"><i style=${`width:12px;height:12px;border-radius:4px;background:${k.color}`}></i><b>${k.name}</b></span>` },
    { label: 'עסקים', cls: 'end', render: (k) => db.businesses.filter((b) => b.categoryId === k.id).length },
    { label: 'קמפיינים חיים', cls: 'end', render: (k) => live.filter((c) => db.businesses.find((b) => b.id === c.businessId)?.categoryId === k.id).length },
    { label: 'מוצגת באפליקציה', render: (k) => (k.active ? html`<${Badge} tone="green" dot>כן<//>` : html`<${Badge} dot>מוסתרת<//>`) },
    { label: '', cls: 'w1', render: (k) => allowed && html`<div class="row">
        <${Button} size="sm" icon="chevDown" style="transform:rotate(180deg)" disabled=${cats[0].id === k.id} onClick=${() => moveCategory(k.id, -1)} aria-label="העלאה" />
        <${Button} size="sm" icon="chevDown" disabled=${cats[cats.length - 1].id === k.id} onClick=${() => moveCategory(k.id, 1)} aria-label="הורדה" />
        <${Button} size="sm" icon="edit" onClick=${() => setCat({ ...k })}>עריכה<//></div>` },
  ];
  const delPost = async (p) => { if (await confirmDialog({ title: 'מחיקת פוסט', danger: true, confirm: 'מחיקה', body: `הפוסט "${p.title}" יימחק מהפיד. הפעולה אינה הפיכה.` })) report(setPostStatus(p.id, 'deleted'), 'הפוסט נמחק'); };
  const postCols = [
    { label: 'פוסט', render: (p) => html`<div style="max-width:420px"><b>${p.pinned ? '📌 ' : ''}${p.title}</b><div class="muted small">${p.body}</div></div>` },
    { label: 'סוג', render: (p) => html`<${Badge} tone=${POST_TYPE[p.type].tone}>${POST_TYPE[p.type].label}<//>` },
    { label: 'משויך אל', render: (p) => (p.businessId ? html`${bizName(p.businessId)}${p.campaignId ? html`<div class="muted small ltr">${campaignById(p.campaignId)?.code}</div>` : ''}` : html`<span class="muted">כללי</span>`) },
    { label: 'סטטוס', sort: (p) => p.status, render: (p) => html`<${StatusBadge} map=${POST_STATUS} value=${p.status} />` },
    { label: 'פורסם', sort: (p) => p.publishAt || '', render: (p) => fmtDate(p.publishAt) },
    { label: 'צפיות', cls: 'end', sort: (p) => p.views, render: (p) => fmtNum(p.views) }, { label: 'לייקים', cls: 'end', sort: (p) => p.likes, render: (p) => fmtNum(p.likes) },
    { label: '', cls: 'w1', render: (p) => allowed && html`<div class="row"><${Button} size="sm" icon="edit" onClick=${() => setPost({ ...p })}>עריכה<//>
        <${Dropdown} size="sm" items=${[p.status === 'draft' ? { label: 'פרסום', icon: 'send', onClick: () => report(setPostStatus(p.id, 'published'), 'הפוסט פורסם') } : { label: 'החזרה לטיוטה', icon: 'undo', onClick: () => report(setPostStatus(p.id, 'draft'), 'הפוסט הוסר מהפיד') }, '-', { label: 'מחיקה', icon: 'x', danger: true, onClick: () => delPost(p) }]} /></div>` },
  ];
  const submitPost = (publish) => { if (report(savePost(post, publish), publish ? 'הפוסט פורסם' : 'הטיוטה נשמרה')) setPost(null); };

  return html`
    <${PageHead} title="Discover ופיד" sub="מה המשתמשים רואים במסכי הגילוי והפיד באפליקציה: סדר הקמפיינים, הקטגוריות לסינון ופוסטים של תוכן.">
      ${allowed && tab === 'categories' && html`<${Button} variant="primary" icon="plus" onClick=${() => setCat({ name: '', color: '#2f7cf6', active: true })}>קטגוריה חדשה<//>`}
      ${allowed && tab === 'feed' && html`<${Button} variant="primary" icon="plus" onClick=${() => setPost({ type: 'tip', title: '', body: '', businessId: '', campaignId: '', pinned: false })}>פוסט חדש<//>`}
    <//>
    ${!allowed && lock('לתפקיד שלך יש הרשאת צפייה בלבד בניהול התוכן.')}
    <${Tabs} value=${tab} onChange=${setTab} tabs=${[{ id: 'discover', label: 'Discover', icon: 'grid', count: live.length }, { id: 'categories', label: 'קטגוריות', icon: 'list', count: cats.length }, { id: 'feed', label: 'פיד', icon: 'file', count: db.posts.length }]} />
    ${tab === 'discover' && html`
      <${Card} title="שיטת הדירוג" icon="settings" class="mb-16">
        <div class="row wrap gap-16 top">
          <${Field} label="סדר הקמפיינים" hint=${d.mode === 'manual' ? 'הסדר נקבע לפי "מיקום ידני". קמפיין מקודם תמיד ראשון' : 'הסדר מחושב מהציון. קמפיין מקודם תמיד ראשון'}>
            <${Seg} value=${d.mode} disabled=${!allowed} onChange=${(v) => { if (report(saveDiscover({ mode: v, weights: d.weights }), 'שיטת הדירוג עודכנה')) setW(null); }} options=${[{ value: 'manual', label: 'ידני' }, { value: 'algorithmic', label: 'אלגוריתמי' }]} /><//>
          ${d.mode === 'algorithmic' && html`
            ${[['conversion', 'שיעור המרה'], ['reward', 'גובה התגמול לחבר'], ['recency', 'קמפיין חדש']].map(([k, l]) => html`<${Field} label=${`משקל: ${l}`}><div class="input-group" style="width:120px"><input class="input num" type="number" min="0" max="100" disabled=${!allowed} value=${weights[k]} onInput=${(e) => setW({ ...weights, [k]: e.target.value })} /><span class="addon">%</span></div><//>`)}
            ${w && html`<div style="padding-top:22px" class="row"><${Button} variant="primary" disabled=${wSum !== 100} onClick=${() => { if (report(saveDiscover({ mode: 'algorithmic', weights }), 'המשקלות נשמרו')) setW(null); }}>שמירת משקלות<//>${wSum !== 100 && html`<span class="muted small">הסכום ${wSum}%, צריך 100%</span>`}</div>`}`}
        </div>
      <//>
      <${Card} title="סדר התצוגה ב-Discover" icon="grid" flush>
        <${DataTable} cols=${discoverCols} rows=${ordered} pageSize=${20} noun="קמפיינים" empty=${html`<${Empty} icon="campaign" title="אין קמפיינים חיים" text="רק קמפיינים פעילים ומתוזמנים מוצגים ב-Discover." />`} />
      <//>`}
    ${tab === 'categories' && html`<${Card} flush><${DataTable} cols=${catCols} rows=${cats} pageSize=${20} noun="קטגוריות" /><//>`}
    ${tab === 'feed' && html`<${Card} flush><${DataTable} cols=${postCols} rows=${db.posts} pageSize=${10} noun="פוסטים" empty=${html`<${Empty} icon="file" title="הפיד ריק" text="פוסטים של טיפים, סיפורי הצלחה וקידום עסקים." />`} /><//>`}

    ${cat && html`<${Modal} title=${cat.id ? 'עריכת קטגוריה' : 'קטגוריה חדשה'} onClose=${() => setCat(null)} footer=${html`<${Button} variant="primary" onClick=${() => { if (report(saveCategory(cat), 'הקטגוריה נשמרה')) setCat(null); }}>שמירה<//><${Button} onClick=${() => setCat(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="שם הקטגוריה" required><${Input} value=${cat.name} onInput=${(v) => setCat({ ...cat, name: v })} maxlength="30" /><//>
        <${Field} label="צבע"><input type="color" value=${cat.color} onInput=${(e) => setCat({ ...cat, color: e.target.value })} style="width:60px;height:38px;border:1px solid var(--border-strong);border-radius:9px;background:none;padding:2px" aria-label="צבע הקטגוריה" /><//>
        <${Toggle} checked=${cat.active} onChange=${(v) => setCat({ ...cat, active: v })} label="מוצגת באפליקציה כפילטר" />
      </div>
    <//>`}
    ${post && html`<${Modal} size="lg" title=${post.id ? 'עריכת פוסט' : 'פוסט חדש'} onClose=${() => setPost(null)} footer=${html`
        ${post.status !== 'published' && html`<${Button} variant="primary" icon="send" onClick=${() => submitPost(true)}>פרסום<//>`}
        <${Button} variant=${post.status === 'published' ? 'primary' : ''} onClick=${() => submitPost(false)}>${post.status === 'published' ? 'שמירה' : 'שמירת טיוטה'}<//><${Button} onClick=${() => setPost(null)}>ביטול<//>`}>
      <div class="col gap-16">
        <${Field} label="סוג"><${Seg} value=${post.type} onChange=${(v) => setPost({ ...post, type: v })} options=${Object.entries(POST_TYPE).map(([value, t]) => ({ value, label: t.label }))} /><//>
        <${Field} label="כותרת" required counter=${`${post.title.length}/60`}><${Input} value=${post.title} onInput=${(v) => setPost({ ...post, title: v })} maxlength="60" /><//>
        <${Field} label="תוכן" required counter=${`${post.body.length}/400`}><textarea class="textarea" maxlength="400" value=${post.body} onInput=${(e) => setPost({ ...post, body: e.target.value })}></textarea><//>
        <div class="grid g2">
          <${Field} label="עסק"><${Select} label="עסק" value=${post.businessId || ''} onChange=${(v) => setPost({ ...post, businessId: v, campaignId: '' })} options=${[['', 'כללי (ללא עסק)'], ...db.businesses.map((b) => [b.id, b.name])]} /><//>
          <${Field} label="קמפיין מקושר" hint="לחיצה על הפוסט תוביל לקמפיין"><${Select} label="קמפיין" disabled=${!post.businessId} value=${post.campaignId || ''} onChange=${(v) => setPost({ ...post, campaignId: v })} options=${[['', 'ללא'], ...db.campaigns.filter((c) => c.businessId === post.businessId && c.status !== 'draft').map((c) => [c.id, `${c.code} · ${c.title}`])]} /><//>
        </div>
        <${Toggle} checked=${post.pinned} onChange=${(v) => setPost({ ...post, pinned: v })} label="נעוץ בראש הפיד" />
      </div>
    <//>`}`;
}

// ============================================================ גיימיפיקציה
const RULES = [['sent', 'המלצות שנשלחו'], ['registered', 'חברים שנרשמו'], ['purchased', 'חברים שרכשו']];

export function Gamification() {
  const allowed = can('settings.manage');
  const [g, setG] = useState(() => JSON.parse(JSON.stringify(db.gamification)));
  const [dirty, setDirty] = useState(false);
  useDirty(dirty);
  const set = (patch) => { setG({ ...g, ...patch }); setDirty(true); };
  const setRow = (key, i, patch) => set({ [key]: g[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const save = () => { if (report(saveGamification(g), 'הגדרות הגיימיפיקציה נשמרו')) { setG(JSON.parse(JSON.stringify(db.gamification))); setDirty(false); } };
  const board = leaderboard();
  const perLevel = db.gamification.levels.map((l) => ({ ...l, count: board.filter((x) => x.level.id === l.id).length }));
  const cols = [
    { label: '#', cls: 'w1', render: (x) => html`<b class="num">${board.indexOf(x) + 1}</b>` },
    { label: 'ממליץ/ה', render: (x) => html`<${UserCell} name=${fullName(x.user)} sub=${hpOfUser(x.user) ? branchName(hpOfUser(x.user).homeClub) : ''} />` },
    { label: 'רמה', render: (x) => html`<${Badge} tone="accent">${x.level.name}<//>` },
    { label: 'ניקוד', cls: 'end', sort: (x) => x.points, render: (x) => html`<b class="num">${fmtNum(x.points)}</b>` },
    { label: 'המלצות', cls: 'end', sort: (x) => x.sent, render: (x) => x.sent }, { label: 'רכישות', cls: 'end', sort: (x) => x.purchased, render: (x) => x.purchased },
    { label: 'הרוויח/ה', cls: 'end', sort: (x) => x.earned, render: (x) => html`<span class="num">${money(x.earned)}</span>` },
    { label: 'תגים', render: (x) => html`<div class="row wrap" style="gap:4px">${x.badges.map((b) => html`<${Badge} tone="outline">${b.name}<//>`)}</div>` },
  ];
  return html`
    <${PageHead} title="גיימיפיקציה" sub="ניקוד, רמות ותגים שמעודדים ממליצים להמשיך לשתף. הרמות מחושבות לפי רכישות שהושלמו, כך שאי אפשר לצבור אותן בהמלצות ריקות.">
      ${allowed && html`<${Button} variant="primary" disabled=${!dirty} onClick=${save}>שמירת שינויים<//>`}
    <//>
    ${!allowed && lock('רק מנהל מערכת יכול לשנות את הגדרות הגיימיפיקציה.')}
    <fieldset disabled=${!allowed} style="border:0;padding:0;margin:0;min-width:0">
    <div class="grid g2 mb-16">
      <${Card} title="ניקוד" icon="trend">
        <div class="col gap-16">
          <${Toggle} checked=${g.enabled} disabled=${!allowed} onChange=${(v) => set({ enabled: v })} label="הגיימיפיקציה מוצגת באפליקציה" />
          <div class="grid g3">${[['send', 'שליחת המלצה'], ['registered', 'חבר נרשם'], ['purchased', 'חבר רכש']].map(([k, l]) => html`<${Field} label=${l}><div class="input-group"><input class="input num" type="number" min="0" value=${g.points[k]} onInput=${(e) => set({ points: { ...g.points, [k]: e.target.value } })} /><span class="addon">נק׳</span></div><//>`)}</div>
        </div>
      <//>
      <${Card} title="התפלגות ממליצים לפי רמה" icon="users">
        <div class="col gap-12">${perLevel.map((l) => html`<div><div class="row between"><span>${l.name} <span class="muted small">(${l.minPurchases}+ רכישות)</span></span><b class="num">${l.count}</b></div><${Meter} value=${l.count} max=${Math.max(1, ...perLevel.map((x) => x.count))} label=${`${l.name}: ${l.count}`} /></div>`)}</div>
      <//>
    </div>
    <div class="grid g2 mb-16">
      <${Card} title="רמות" icon="shield" actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${() => set({ levels: [...g.levels, { id: uid('lv'), name: '', minPurchases: '', perk: '' }] })}>רמה<//>`}>
        <div class="col gap-8">${g.levels.map((l, i) => html`<div class="row gap-8" key=${l.id}>
          <input class="input" style="flex:2" placeholder="שם הרמה" maxlength="30" value=${l.name} onInput=${(e) => setRow('levels', i, { name: e.target.value })} aria-label="שם הרמה" />
          <input class="input num" style="width:76px" type="number" min="0" placeholder="סף" value=${l.minPurchases} onInput=${(e) => setRow('levels', i, { minPurchases: e.target.value })} aria-label="סף רכישות" />
          <input class="input" style="flex:3" placeholder="הטבה" maxlength="60" value=${l.perk} onInput=${(e) => setRow('levels', i, { perk: e.target.value })} aria-label="הטבה" />
          <${Button} variant="ghost" icon="x" disabled=${g.levels.length <= 1} onClick=${() => set({ levels: g.levels.filter((_, j) => j !== i) })} aria-label="הסרת הרמה" />
        </div>`)}</div>
        <div class="muted small mt-8">שם · סף רכישות שהושלמו · הטבה. חייבת להיות רמה עם סף 0.</div>
      <//>
      <${Card} title="תגים" icon="gift" actions=${allowed && html`<${Button} size="sm" icon="plus" onClick=${() => set({ badges: [...g.badges, { id: uid('bd'), name: '', rule: 'purchased', threshold: 1, enabled: true }] })}>תג<//>`}>
        <div class="col gap-8">${g.badges.map((b, i) => html`<div class="row gap-8" key=${b.id}>
          <input class="input" style="flex:2" placeholder="שם התג" maxlength="30" value=${b.name} onInput=${(e) => setRow('badges', i, { name: e.target.value })} aria-label="שם התג" />
          <select class="input select" style="flex:2" value=${b.rule} onChange=${(e) => setRow('badges', i, { rule: e.target.value })} aria-label="תנאי">${RULES.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>
          <input class="input num" style="width:70px" type="number" min="1" value=${b.threshold} onInput=${(e) => setRow('badges', i, { threshold: e.target.value })} aria-label="סף" />
          <${Toggle} checked=${b.enabled} disabled=${!allowed} onChange=${(v) => setRow('badges', i, { enabled: v })} label="" />
          <${Button} variant="ghost" icon="x" onClick=${() => set({ badges: g.badges.filter((_, j) => j !== i) })} aria-label="הסרת התג" />
        </div>`)}</div>
      <//>
    </div>
    </fieldset>
    <${Card} title=${`טבלת המובילים · ${business().name}`} icon="trend" flush>
      <${DataTable} cols=${cols} rows=${board} pageSize=${10} noun="ממליצים" onRow=${(x) => (location.hash = `/profile/${profileKey(x.user)}`)} empty=${html`<${Empty} icon="users" title="עוד אין ממליצים פעילים" />`} />
    <//>`;
}
