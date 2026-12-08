// כספים ודיווח: עסקאות, תגמולים וארנקים, משיכות, התחשבנות עם העסק, דוח ל-Motion Club.
import { html, useState } from '../lib.js';
import {
  db, business, branchName, can, userById, hpOfUser, campaignById, campaignStats, profileKey, wallet, logExport, logReport,
  refundTx, resolvePendingTx, markHpActivated, resendHpNotification, cancelReward, setWalletFrozen,
  approveWithdrawal, closeWithdrawal, settlementPreview, createSettlement, markSettlementTransferred, scope } from '../store.js';
import {
  Button, PageHead, Search, Card, DataTable, UserCell, Badge, StatusBadge, Empty, Note, Kpi, Dl, Ltr, Tabs, Dropdown, Drawer, Modal, Field,
  toast, confirmDialog, report,
} from '../ui.js';
import { go } from '../shell.js';
import {
  fmtDate, fmtDateTime, fmtPhone, fmtNum, money, ago, fullName, toCsv, download, todayYmd, ymd, DAY, pct,
  TX_STATUS, PAY_METHOD, REWARD_STATUS, REWARD_ROLE, WD_STATUS, KYC_STATUS, REC_STATUS,
} from '../logic.js';

const Select = ({ value, onChange, options, label }) => html`<select class="input select" aria-label=${label} value=${value} onChange=${(e) => onChange(e.target.value)}>
  ${options.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>`;
const DateIn = ({ value, onChange, label }) => html`<input class="input" type="date" aria-label=${label} value=${value} onInput=${(e) => onChange(e.target.value)} />`;
const uName = (id) => fullName(userById(id));
const uLink = (id) => { const u = userById(id); return u ? html`<a href=${`#/profile/${profileKey(u)}`} onClick=${(e) => e.stopPropagation()}><b>${fullName(u)}</b></a>` : '—'; };
const campCode = (id) => campaignById(id)?.code || '—';
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
const inRange = (iso, from, to) => !!iso && (!from || iso.slice(0, 10) >= from) && (!to || iso.slice(0, 10) <= to);
const daysAgo = (n) => ymd(new Date(Date.now() - n * DAY));
const readOnly = html`<div class="mb-16"><${Note} tone="gray" icon="lock">לתפקיד שלך יש הרשאת צפייה בלבד במסכי הכספים.<//></div>`;

// ============================================================ עסקאות
export function Transactions({ route }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(route.query.status || '');
  const [camp, setCamp] = useState('');
  const [act, setAct] = useState(route.query.activation === 'pending');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openId, setOpenId] = useState(route.query.tx || null);
  const fin = can('finance.manage');
  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, '').replace(/^(972|0)/, '');
  const rows = scope.txs.filter((t) => {
    const b = userById(t.buyerId);
    if (term && !(t.id.toLowerCase().includes(term) || (t.providerRef || '').toLowerCase().includes(term) || fullName(b).toLowerCase().includes(term) || uName(t.referrerId).toLowerCase().includes(term) || (digits.length >= 3 && b?.phone.includes(digits)))) return false;
    if (status && t.status !== status) return false;
    if (camp && t.campaignId !== camp) return false;
    if (act && !(t.status === 'approved' && !t.hpActivatedAt)) return false;
    if ((from || to) && !inRange(t.createdAt, from, to)) return false;
    return true;
  });
  const approved = scope.txs.filter((t) => t.status === 'approved');
  const reversed = scope.txs.filter((t) => ['refunded', 'chargeback'].includes(t.status));
  const waiting = approved.filter((t) => !t.hpActivatedAt).length;
  const filtered = term || status || camp || act || from || to;
  const clear = () => { setQ(''); setStatus(''); setCamp(''); setAct(false); setFrom(''); setTo(''); };

  const exportCsv = () => {
    if (!report(logExport('עסקאות', rows.length))) return;
    download(`loop-transactions-${todayYmd()}.csv`, toCsv(rows, [
      { label: 'מספר עסקה', key: 'id' }, { label: 'תאריך', get: (t) => t.createdAt.slice(0, 16).replace('T', ' ') }, { label: 'קמפיין', get: (t) => campCode(t.campaignId) },
      { label: 'רוכש', get: (t) => uName(t.buyerId) }, { label: 'טלפון רוכש', get: (t) => fmtPhone(userById(t.buyerId)?.phone) }, { label: 'ממליץ', get: (t) => uName(t.referrerId) },
      { label: 'סכום', key: 'amount' }, { label: 'אמצעי תשלום', get: (t) => PAY_METHOD[t.method] }, { label: 'סטטוס', get: (t) => TX_STATUS[t.status].label },
      { label: 'תגמול ממליץ', get: (t) => t.split.referrer }, { label: 'תגמול מומלץ', get: (t) => t.split.referee }, { label: 'עמלת LOOP', get: (t) => t.split.fee }, { label: 'חלק העסק', get: (t) => t.split.hp },
      { label: 'אסמכתא PayMe', key: 'providerRef' }, { label: 'חשבונית', get: (t) => t.invoiceNo || '' }, { label: 'מנוי הופעל', get: (t) => (t.hpActivatedAt ? t.hpActivatedAt.slice(0, 10) : '') },
      { label: 'התחשבנות', get: (t) => t.settlementId || '' }, { label: 'סיבת זיכוי', get: (t) => t.refundReason || '' },
    ]));
  };

  const cols = [
    { label: 'עסקה', sort: (t) => t.id, render: (t) => html`<${Ltr}><b>${t.id}</b><//>` },
    { label: 'תאריך', sort: (t) => t.createdAt, render: (t) => html`<span class="nowrap">${fmtDateTime(t.createdAt)}</span>` },
    { label: 'רוכש/ת', sort: (t) => uName(t.buyerId), render: (t) => html`<${UserCell} name=${uName(t.buyerId)} sub=${`ממליץ/ה: ${uName(t.referrerId)}`} />` },
    { label: 'קמפיין', render: (t) => html`<${Ltr}>${campCode(t.campaignId)}<//>` },
    { label: 'סכום', cls: 'end', sort: (t) => t.amount, render: (t) => html`<b class="num">${money(t.amount)}</b>` },
    { label: 'תשלום', render: (t) => PAY_METHOD[t.method] },
    { label: 'סטטוס', sort: (t) => t.status, render: (t) => html`<${StatusBadge} map=${TX_STATUS} value=${t.status} />` },
    { label: 'מנוי בעסק', render: (t) => (t.status !== 'approved' ? '—' : t.hpActivatedAt ? html`<${Badge} tone="green">הופעל<//>` : html`<${Badge} tone="amber">ממתין להפעלה<//>`) },
  ];
  const tx = openId && scope.txs.find((t) => t.id === openId);

  return html`
    <${PageHead} title="עסקאות" sub="כל הרכישות שבוצעו דרך המלצות, בסליקה אונליין (PayMe) או במימוש קוד במועדון. הכסף מתחלק לפי ההגדרות הכלכליות של הקמפיין.">
      ${can('export') && html`<${Button} icon="download" onClick=${exportCsv}>ייצוא CSV<//>`}
    <//>
    ${!fin && readOnly}
    <div class="grid g4 mb-16">
      <${Kpi} label="מחזור מאושר" value=${money(sum(approved, (t) => t.amount))} sub=${`${approved.length} עסקאות`} icon="card" />
      <${Kpi} label="עמלות LOOP" value=${money(sum(approved, (t) => t.split.fee))} sub=${`תגמולים: ${money(sum(approved, (t) => t.split.referrer + t.split.referee))}`} icon="trend" />
      <${Kpi} label="בבדיקה מול PayMe" value=${scope.txs.filter((t) => t.status === 'pending').length} sub="דורשות הכרעה ידנית" icon="clock" />
      <${Kpi} label="זיכויים והכחשות" value=${reversed.length} sub=${money(sum(reversed, (t) => t.amount))} icon="undo" />
    </div>
    <${Card} flush>
      <div class="toolbar">
        <${Search} value=${q} onInput=${setQ} placeholder="מספר עסקה, שם, טלפון או אסמכתא" />
        <${Select} label="סטטוס" value=${status} onChange=${setStatus} options=${[['', 'כל הסטטוסים'], ...Object.entries(TX_STATUS).map(([k, v]) => [k, v.label])]} />
        <${Select} label="קמפיין" value=${camp} onChange=${setCamp} options=${[['', 'כל הקמפיינים'], ...scope.campaigns.map((c) => [c.id, `${c.code} · ${c.title}`])]} />
        <${DateIn} label="מתאריך" value=${from} onChange=${setFrom} /><${DateIn} label="עד תאריך" value=${to} onChange=${setTo} />
        <button class=${`chip ${act ? 'on' : ''}`} aria-pressed=${act} onClick=${() => setAct(!act)}>ממתינות להפעלת מנוי<span class="n">${waiting}</span></button>
        ${filtered && html`<button class="linkbtn" onClick=${clear}>ניקוי</button>`}
      </div>
      <${DataTable} key=${`${term}|${status}|${camp}|${act}|${from}|${to}`} cols=${cols} rows=${rows} initialSort=${{ i: 1, desc: true }} onRow=${(t) => setOpenId(t.id)} pageSize=${15} noun="עסקאות"
        rowClass=${(t) => (t.status === 'pending' ? 'warn' : ['refunded', 'chargeback'].includes(t.status) ? 'bad' : '')}
        empty=${html`<${Empty} title="לא נמצאו עסקאות" text="אפשר לנסות חיפוש אחר או לנקות את הסינון.">${filtered && html`<${Button} onClick=${clear}>ניקוי סינון<//>`}<//>`} />
    <//>
    ${tx && html`<${TxDrawer} tx=${tx} fin=${fin} onClose=${() => { setOpenId(null); if (route.query.tx) go('/transactions'); }} />`}`;
}

function TxDrawer({ tx, fin, onClose }) {
  const c = campaignById(tx.campaignId);
  const buyer = userById(tx.buyerId), referrer = userById(tx.referrerId);
  const rewards = db.rewards.filter((r) => r.txId === tx.id);
  const withdrawn = rewards.filter((r) => r.status === 'withdrawn');
  const reverse = async (kind) => {
    const refund = kind === 'refunded';
    const reason = await confirmDialog({
      title: refund ? 'זיכוי עסקה' : 'רישום הכחשת עסקה', danger: true, confirm: refund ? `זיכוי ${money(tx.amount)}` : 'רישום הכחשה',
      body: html`<div class="col gap-8">
        <div>${refund ? (tx.collectedBy === 'business' ? html`העסקה נגבתה במועדון: את ההחזר ללקוח (<b>${money(tx.amount)}</b>) מבצע העסק. כאן מבוטלים התגמולים והחיוב של העסק מול LOOP.` : html`הלקוח יזוכה במלוא הסכום (<b>${money(tx.amount)}</b>) דרך PayMe.`) : 'העסקה תסומן כהכחשת עסקה (Chargeback) שהתקבלה מחברת האשראי.'}</div>
        <div class="muted">התגמולים בגין העסקה יבוטלו (${money(tx.split.referrer + tx.split.referee)}). עמלת LOOP (${money(tx.split.fee)}) אינה מוחזרת לעסק.${tx.settlementId ? ' הסכום יקוזז מההתחשבנות הבאה עם העסק.' : ''}</div>
        ${withdrawn.length > 0 && html`<${Note} tone="amber" icon="alert">${money(sum(withdrawn, (r) => r.amount))} כבר נמשכו מהארנק. הסכום יירשם כ<b>חוב</b> ויקוזז מהמשיכה הבאה.<//>`}
      </div>`,
      input: { label: 'סיבה', max: 200, placeholder: refund ? 'למשל: ביטול מנוי לבקשת הלקוח' : 'למשל: הודעת הכחשה מ-PayMe' },
    });
    if (reason) report(refundTx(tx.id, reason, kind), refund ? 'העסקה זוכתה והתגמולים בוטלו' : 'הכחשת העסקה נרשמה');
  };
  const resolve = async (approve) => {
    const ok = await confirmDialog(approve
      ? { title: 'אישור עסקה', confirm: 'אישור העסקה', body: 'יש לאשר רק אחרי שווידאת ב-PayMe שהחיוב בוצע. ייווצרו תגמולים לממליץ ולמומלץ ותישלח התראה לעסק.' }
      : { title: 'סימון כעסקה שנכשלה', danger: true, confirm: 'סימון כנכשלה', body: 'יש לסמן רק אחרי שווידאת ב-PayMe שלא בוצע חיוב. ההמלצה תישאר פתוחה והמומלץ יוכל לנסות שוב.' });
    if (ok) report(resolvePendingTx(tx.id, approve), approve ? 'העסקה אושרה' : 'העסקה סומנה כנכשלה');
  };
  const events = [
    [tx.createdAt, 'העסקה נפתחה', `${PAY_METHOD[tx.method]} · ${tx.providerRef}`, ''],
    tx.approvedAt && [tx.approvedAt, 'התשלום אושר', tx.invoiceNo ? `חשבונית ${tx.invoiceNo}` : '', 'green'],
    tx.status === 'failed' && [tx.createdAt, 'התשלום נכשל', 'לא בוצע חיוב', 'gray'],
    tx.hpNotifiedAt && [tx.hpNotifiedAt, `התראת רכישה נשלחה ל-${business().name}`, business().notifyEmail, ''],
    tx.hpActivatedAt && [tx.hpActivatedAt, `המנוי הופעל ב-${business().name}`, '', 'green'],
    tx.refundedAt && [tx.refundedAt, tx.status === 'chargeback' ? 'הכחשת עסקה' : 'העסקה זוכתה', tx.refundReason, 'red'],
  ].filter(Boolean).sort((a, b) => (a[0] < b[0] ? -1 : 1));

  return html`<${Drawer} title=${html`עסקה <span class="ltr">${tx.id}</span>`} onClose=${onClose} footer=${fin && html`
      ${tx.status === 'pending' && html`<${Button} variant="primary" icon="check" onClick=${() => resolve(true)}>אישור העסקה<//><${Button} variant="danger-ghost" onClick=${() => resolve(false)}>סימון כנכשלה<//>`}
      ${tx.status === 'approved' && html`
        <${Button} variant=${tx.hpActivatedAt ? '' : 'primary'} icon=${tx.hpActivatedAt ? 'undo' : 'check'} onClick=${() => report(markHpActivated(tx.id, !tx.hpActivatedAt), tx.hpActivatedAt ? 'סימון ההפעלה בוטל' : 'המנוי סומן כמופעל')}>${tx.hpActivatedAt ? 'ביטול סימון הפעלה' : 'המנוי הופעל בעסק'}<//>
        <${Dropdown} label="פעולות" icon="more" items=${[
          { label: 'שליחה חוזרת של ההתראה לעסק', icon: 'mail', onClick: () => report(resendHpNotification(tx.id), 'ההתראה נשלחה שוב') },
          '-', { label: 'זיכוי עסקה', icon: 'undo', danger: true, onClick: () => reverse('refunded') }, { label: 'רישום הכחשת עסקה', icon: 'alert', danger: true, onClick: () => reverse('chargeback') },
        ]} />`}`}>
    <div class="col gap-16">
      <div class="row between"><div><div class="muted small">סכום העסקה</div><div class="num" style="font-size:28px;font-weight:700">${money(tx.amount)}</div></div><${StatusBadge} map=${TX_STATUS} value=${tx.status} /></div>
      ${tx.status === 'pending' && html`<${Note} tone="amber" icon="clock">העסקה ממתינה לתשובה מ-PayMe ${ago(tx.createdAt)}. יש לבדוק במערכת PayMe לפי האסמכתא ולהכריע ידנית.<//>`}
      ${tx.refundReason && html`<${Note} tone="red" icon="undo"><b>${TX_STATUS[tx.status].label}</b> · ${fmtDateTime(tx.refundedAt)}. ${tx.refundReason}<//>`}
      <${Dl} items=${[
        ['קמפיין', c ? html`<a href=${`#/campaigns/${c.id}`}>${c.title}</a> <span class="muted ltr">${c.code}</span>` : '—'],
        ['רוכש/ת', html`${uLink(tx.buyerId)} <span class="muted ltr">${fmtPhone(buyer?.phone)}</span>`],
        ['ממליץ/ה', html`${uLink(tx.referrerId)}${referrer && hpOfUser(referrer) ? html` <span class="muted">· ${branchName(hpOfUser(referrer).homeClub)}</span>` : ''}`],
        ['אמצעי תשלום', `${PAY_METHOD[tx.method]}${tx.installments > 1 ? ` · ${tx.installments} תשלומים` : ''}`],
        [tx.collectedBy === 'business' ? 'קוד מימוש' : 'אסמכתא PayMe', html`<${Ltr}>${tx.providerRef || '—'}<//>`], tx.collectedBy === 'business' && ['נגבה ע"י', `העסק, בסניף ${branchName(tx.branchId)}`], ['חשבונית', tx.invoiceNo ? html`<${Ltr}>${tx.invoiceNo}<//>` : '—'],
        ['התחשבנות', tx.settlementId ? html`<a href="#/settlement" class="ltr">${tx.settlementId}</a>${tx.refundSettlementId ? html` · קוזז ב-<span class="ltr">${tx.refundSettlementId}</span>` : ''}` : html`<span class="muted">טרם נכללה</span>`],
      ]} />
      <div>
        <div class="strong mb-8">חלוקת הכסף</div>
        <div class="split-bar">${[[tx.split.referrer, 'var(--accent)'], [tx.split.referee, 'var(--violet, #a855f7)'], [tx.split.fee, 'var(--amber)'], [Math.max(0, tx.split.hp), 'var(--green)']].map(([v, col]) => html`<i style=${`width:${(v / tx.amount) * 100}%;background:${col}`}></i>`)}</div>
        <div class="legend">
          <div><i style="background:var(--accent)"></i>תגמול לממליץ/ה<b class="num">${money(tx.split.referrer)}</b></div>
          <div><i style="background:var(--violet, #a855f7)"></i>תגמול למומלץ/ת<b class="num">${money(tx.split.referee)}</b></div>
          <div><i style="background:var(--amber)"></i>עמלת LOOP<b class="num">${money(tx.split.fee)}</b></div>
          <div><i style="background:var(--green)"></i>${business().name}<b class="num">${money(tx.split.hp)}</b></div>
        </div>
      </div>
      ${rewards.length > 0 && html`<div><div class="strong mb-8">תגמולים בגין העסקה</div>
        <div class="tbl-wrap"><table class="tbl"><tbody>${rewards.map((r) => html`<tr><td><${Ltr}>${r.id}<//></td><td>${REWARD_ROLE[r.role]} · ${uName(r.userId)}</td><td class="end num">${money(r.amount)}</td><td><${StatusBadge} map=${REWARD_STATUS} value=${r.status} /></td></tr>`)}</tbody></table></div></div>`}
      <div><div class="strong mb-8">ציר זמן</div>
        <div class="timeline">${events.map(([at, title, sub, tone]) => html`<div class="tl-item"><span class=${`tl-dot ${tone}`}></span><div><div>${title}</div><div class="muted small">${fmtDateTime(at)}${sub ? ` · ${sub}` : ''}</div></div></div>`)}</div></div>
    </div>
  <//>`;
}

// ============================================================ תגמולים וארנקים
export function Rewards() {
  const [tab, setTab] = useState('ledger');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const fin = can('finance.manage');
  const term = q.trim().toLowerCase();
  const totals = { pending: 0, available: 0, in_withdrawal: 0, withdrawn: 0, debt: 0, cancelled: 0 };
  scope.rewards.forEach((r) => (totals[r.status] += r.amount));
  const ledger = scope.rewards.filter((r) => (!term || r.id.toLowerCase().includes(term) || r.txId.toLowerCase().includes(term) || uName(r.userId).toLowerCase().includes(term)) && (!status || r.status === status) && (!role || r.role === role));
  const holders = [...new Set(scope.rewards.map((r) => r.userId))].map((id) => ({ id, user: userById(id), w: wallet(id) })).filter((x) => x.user && (!term || fullName(x.user).toLowerCase().includes(term) || x.user.id.toLowerCase().includes(term)));

  const doCancel = async (r) => {
    const reason = await confirmDialog({ title: 'ביטול תגמול', danger: true, confirm: 'ביטול התגמול', body: html`תגמול על סך <b>${money(r.amount)}</b> של ${uName(r.userId)} יבוטל ולא יהיה זמין למשיכה. הפעולה אינה הפיכה.`, input: { label: 'סיבת הביטול', max: 200 } });
    if (reason) report(cancelReward(r.id, reason), 'התגמול בוטל');
  };
  const doFreeze = async (u) => {
    if (u.walletFrozen) { if (await confirmDialog({ title: 'שחרור ארנק', body: `הארנק של ${fullName(u)} ישוחרר ויהיה אפשר לאשר משיכות.`, confirm: 'שחרור' })) report(setWalletFrozen(u.id, false), 'הארנק שוחרר'); return; }
    const reason = await confirmDialog({ title: 'הקפאת ארנק', danger: true, confirm: 'הקפאה', body: `משיכות מהארנק של ${fullName(u)} לא יאושרו עד לשחרור.`, input: { label: 'סיבת ההקפאה', max: 200 } });
    if (reason) report(setWalletFrozen(u.id, true, reason), 'הארנק הוקפא');
  };
  const exportCsv = () => {
    if (!report(logExport('תגמולים', ledger.length))) return;
    download(`loop-rewards-${todayYmd()}.csv`, toCsv(ledger, [
      { label: 'מזהה תגמול', key: 'id' }, { label: 'עסקה', key: 'txId' }, { label: 'משתמש', get: (r) => uName(r.userId) }, { label: 'מזהה LOOP', key: 'userId' },
      { label: 'תפקיד', get: (r) => REWARD_ROLE[r.role] }, { label: 'סכום', key: 'amount' }, { label: 'סטטוס', get: (r) => REWARD_STATUS[r.status].label },
      { label: 'נוצר', get: (r) => r.createdAt.slice(0, 10) }, { label: 'זמין מ-', get: (r) => r.availableAt.slice(0, 10) }, { label: 'משיכה', get: (r) => r.withdrawalId || '' }, { label: 'הערה', key: 'note' },
    ]));
  };
  const ledgerCols = [
    { label: 'תגמול', sort: (r) => r.id, render: (r) => html`<${Ltr}>${r.id}<//>` },
    { label: 'משתמש', sort: (r) => uName(r.userId), render: (r) => html`<${UserCell} name=${uName(r.userId)} sub=${REWARD_ROLE[r.role]} href=${`#/profile/${profileKey(userById(r.userId))}`} />` },
    { label: 'עסקה', render: (r) => html`<a class="ltr" href=${`#/transactions?tx=${r.txId}`}>${r.txId}</a>` },
    { label: 'סכום', cls: 'end', sort: (r) => r.amount, render: (r) => html`<b class="num">${money(r.amount)}</b>` },
    { label: 'סטטוס', sort: (r) => r.status, render: (r) => html`<${StatusBadge} map=${REWARD_STATUS} value=${r.status} />` },
    { label: 'נוצר', sort: (r) => r.createdAt, render: (r) => fmtDate(r.createdAt) },
    { label: 'זמין למשיכה', sort: (r) => r.availableAt, render: (r) => (r.status === 'pending' ? html`<span class="nowrap">${fmtDate(r.availableAt)}</span>` : r.status === 'cancelled' || r.status === 'debt' ? html`<span class="muted">${r.note || '—'}</span>` : fmtDate(r.availableAt)) },
    { label: '', cls: 'w1', render: (r) => fin && ['pending', 'available'].includes(r.status) && html`<${Button} size="sm" variant="danger-ghost" onClick=${() => doCancel(r)}>ביטול<//>` },
  ];
  const walletCols = [
    { label: 'משתמש', sort: (x) => fullName(x.user), render: (x) => html`<${UserCell} name=${fullName(x.user)} sub=${html`<${Ltr}>${x.user.id}<//>`} />` },
    { label: 'ממתין', cls: 'end', sort: (x) => x.w.pending, render: (x) => html`<span class="num">${money(x.w.pending)}</span>` },
    { label: 'זמין', cls: 'end', sort: (x) => x.w.available, render: (x) => html`<b class="num">${money(x.w.available)}</b>` },
    { label: 'בתהליך משיכה', cls: 'end', sort: (x) => x.w.in_withdrawal, render: (x) => html`<span class="num">${money(x.w.in_withdrawal)}</span>` },
    { label: 'נמשך', cls: 'end', sort: (x) => x.w.withdrawn, render: (x) => html`<span class="num">${money(x.w.withdrawn)}</span>` },
    { label: 'חוב', cls: 'end', sort: (x) => x.w.debt, render: (x) => (x.w.debt ? html`<b class="num" style="color:var(--red-text)">${money(x.w.debt)}</b>` : '—') },
    { label: 'KYC', sort: (x) => x.user.kyc, render: (x) => html`<${StatusBadge} map=${KYC_STATUS} value=${x.user.kyc} />` },
    { label: 'ארנק', render: (x) => (x.user.walletFrozen ? html`<${Badge} tone="blue" dot>מוקפא<//>` : html`<${Badge} tone="green" dot>פעיל<//>`) },
    { label: '', cls: 'w1', render: (x) => fin && html`<span onClick=${(e) => e.stopPropagation()}><${Button} size="sm" icon="snow" onClick=${() => doFreeze(x.user)}>${x.user.walletFrozen ? 'שחרור' : 'הקפאה'}<//></span>` },
  ];

  return html`
    <${PageHead} title="תגמולים וארנקים" sub=${`תגמול נזקף לארנק עם אישור העסקה, ונפתח למשיכה אחרי ${db.settings.rewardHoldDays} יום. משיכה מותנית באימות זהות (KYC).`}>
      ${can('export') && tab === 'ledger' && html`<${Button} icon="download" onClick=${exportCsv}>ייצוא CSV<//>`}
    <//>
    ${!fin && readOnly}
    <div class="grid g4 mb-16">
      <${Kpi} label="ממתינים לשחרור" value=${money(totals.pending)} sub=${`בתקופת ההמתנה (${db.settings.rewardHoldDays} יום)`} icon="clock" />
      <${Kpi} label="זמינים למשיכה" value=${money(totals.available)} sub=${`+ ${money(totals.in_withdrawal)} בתהליך משיכה`} icon="wallet" />
      <${Kpi} label="נמשכו עד היום" value=${money(totals.withdrawn)} icon="withdraw" />
      <${Kpi} label="חובות לקיזוז" value=${money(totals.debt)} sub=${`בוטלו: ${money(totals.cancelled)}`} icon="alert" />
    </div>
    <${Tabs} value=${tab} onChange=${(t) => { setTab(t); setQ(''); }} tabs=${[{ id: 'ledger', label: 'יומן תגמולים', icon: 'gift', count: scope.rewards.length }, { id: 'wallets', label: 'ארנקים', icon: 'wallet', count: holders.length }]} />
    <${Card} flush>
      <div class="toolbar">
        <${Search} value=${q} onInput=${setQ} placeholder=${tab === 'ledger' ? 'מזהה תגמול, עסקה או שם משתמש' : 'שם או מזהה LOOP'} />
        ${tab === 'ledger' && html`
          <${Select} label="סטטוס" value=${status} onChange=${setStatus} options=${[['', 'כל הסטטוסים'], ...Object.entries(REWARD_STATUS).map(([k, v]) => [k, v.label])]} />
          <${Select} label="תפקיד" value=${role} onChange=${setRole} options=${[['', 'ממליצים ומומלצים'], ['referrer', 'ממליצים'], ['referee', 'מומלצים']]} />`}
      </div>
      ${tab === 'ledger'
        ? html`<${DataTable} key=${`l|${term}|${status}|${role}`} cols=${ledgerCols} rows=${ledger} initialSort=${{ i: 5, desc: true }} pageSize=${15} noun="תגמולים" rowClass=${(r) => (r.status === 'debt' ? 'bad' : '')} empty=${html`<${Empty} title="לא נמצאו תגמולים" />`} />`
        : html`<${DataTable} key=${`w|${term}`} cols=${walletCols} rows=${holders} rowKey=${(x) => x.id} initialSort=${{ i: 2, desc: true }} pageSize=${15} noun="ארנקים" onRow=${(x) => go(`/profile/${profileKey(x.user)}`)} rowClass=${(x) => (x.user.walletFrozen ? 'warn' : '')} empty=${html`<${Empty} title="לא נמצאו ארנקים" />`} />`}
    <//>`;
}

// ============================================================ משיכות
export function Withdrawals() {
  const [status, setStatus] = useState('open');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const fin = can('finance.manage');
  const term = q.trim().toLowerCase();
  const match = (w, s) => s === 'all' || (s === 'open' ? ['requested', 'failed'].includes(w.status) : w.status === s);
  const searched = db.withdrawals.filter((w) => !term || w.id.toLowerCase().includes(term) || uName(w.userId).toLowerCase().includes(term));
  const rows = searched.filter((w) => match(w, status));
  const debtOf = (userId) => sum(db.rewards.filter((r) => r.userId === userId && r.status === 'debt'), (r) => r.amount);
  const blocker = (w) => { const u = userById(w.userId); return u.walletFrozen ? 'הארנק מוקפא' : u.kyc !== 'verified' ? 'KYC לא הושלם' : null; };

  const approve = async (w) => {
    const u = userById(w.userId), debt = Math.min(debtOf(u.id), w.amount);
    const ok = await confirmDialog({ title: w.status === 'failed' ? 'ניסיון העברה חוזר' : 'אישור משיכה', confirm: `העברת ${money(w.amount - debt)}`, body: html`<div class="col gap-8">
      <div>יועברו <b>${money(w.amount - debt)}</b> אל חשבון הבנק של ${fullName(u)} דרך PayMe.</div>
      ${debt > 0 && html`<${Note} tone="amber" icon="alert">מתוך ${money(w.amount)} יקוזז חוב של ${money(debt)} בגין תגמול שבוטל אחרי משיכה.<//>`}</div>` });
    if (!ok) return;
    const res = approveWithdrawal(w.id);
    if (report(res, `הועברו ${money(res.net)}`)) setOpen(null);
  };
  const close = async (w, kind) => {
    const reason = await confirmDialog(kind === 'rejected'
      ? { title: 'דחיית בקשת משיכה', danger: true, confirm: 'דחיית הבקשה', body: 'הסכום יחזור ליתרה הזמינה בארנק, והמשתמש יקבל הודעה.', input: { label: 'סיבת הדחייה', max: 200 } }
      : { title: 'סימון כהעברה שנכשלה', danger: true, confirm: 'סימון כנכשלה', body: 'הבקשה תישאר פתוחה לניסיון חוזר אחרי שהמשתמש יעדכן פרטים.', input: { label: 'סיבת הכישלון', max: 200, placeholder: 'למשל: פרטי חשבון שגויים' } });
    if (reason && report(closeWithdrawal(w.id, kind, reason), kind === 'rejected' ? 'הבקשה נדחתה' : 'ההעברה סומנה ככושלת')) setOpen(null);
  };
  const exportCsv = () => {
    if (!report(logExport('משיכות', rows.length))) return;
    download(`loop-withdrawals-${todayYmd()}.csv`, toCsv(rows, [
      { label: 'בקשה', key: 'id' }, { label: 'משתמש', get: (w) => uName(w.userId) }, { label: 'מזהה LOOP', key: 'userId' }, { label: 'סכום', key: 'amount' }, { label: 'קיזוז חוב', key: 'debtOffset' },
      { label: 'סטטוס', get: (w) => WD_STATUS[w.status].label }, { label: 'התבקשה', get: (w) => w.requestedAt.slice(0, 16).replace('T', ' ') }, { label: 'טופלה', get: (w) => (w.processedAt || '').slice(0, 16).replace('T', ' ') },
      { label: 'אסמכתא PayMe', get: (w) => w.paymeRef || '' }, { label: 'סיבה', get: (w) => w.failReason || '' }, { label: 'טופל ע"י', get: (w) => w.by || '' },
    ]));
  };
  const cols = [
    { label: 'בקשה', sort: (w) => w.id, render: (w) => html`<${Ltr}><b>${w.id}</b><//>` },
    { label: 'משתמש', sort: (w) => uName(w.userId), render: (w) => html`<${UserCell} name=${uName(w.userId)} sub=${html`<${Ltr}>${fmtPhone(userById(w.userId)?.phone)}<//>`} />` },
    { label: 'סכום', cls: 'end', sort: (w) => w.amount, render: (w) => html`<b class="num">${money(w.amount)}</b>` },
    { label: 'KYC', render: (w) => html`<${StatusBadge} map=${KYC_STATUS} value=${userById(w.userId).kyc} />` },
    { label: 'סטטוס', sort: (w) => w.status, render: (w) => html`<${StatusBadge} map=${WD_STATUS} value=${w.status} />` },
    { label: 'התבקשה', sort: (w) => w.requestedAt, render: (w) => html`<span class="nowrap" title=${fmtDateTime(w.requestedAt)}>${ago(w.requestedAt)}</span>` },
    { label: 'אסמכתא / הערה', render: (w) => (w.paymeRef ? html`<${Ltr}>${w.paymeRef}<//>` : w.failReason ? html`<span class="muted">${w.failReason}</span>` : ['requested'].includes(w.status) && blocker(w) ? html`<${Badge} tone="amber">${blocker(w)}<//>` : '—') },
    { label: '', cls: 'w1', render: (w) => fin && ['requested', 'failed'].includes(w.status) && html`<div class="row" onClick=${(e) => e.stopPropagation()}>
        <${Button} size="sm" variant="primary" disabled=${!!blocker(w)} title=${blocker(w) || ''} onClick=${() => approve(w)}>${w.status === 'failed' ? 'ניסיון חוזר' : 'אישור'}<//>
        <${Dropdown} size="sm" items=${[{ label: 'דחיית הבקשה', icon: 'x', danger: true, onClick: () => close(w, 'rejected') }, w.status === 'requested' && { label: 'סימון כהעברה שנכשלה', icon: 'alert', onClick: () => close(w, 'failed') }]} /></div>` },
  ];
  const chips = [['open', 'לטיפול'], ['requested', 'ממתינות לאישור'], ['failed', 'נכשלו'], ['paid', 'הועברו'], ['rejected', 'נדחו'], ['all', 'הכל']];
  const paid = db.withdrawals.filter((w) => w.status === 'paid');
  const requested = db.withdrawals.filter((w) => w.status === 'requested');
  const w = open && db.withdrawals.find((x) => x.id === open);
  const wu = w && userById(w.userId);

  return html`
    <${PageHead} title="משיכות" sub=${`בקשות למשיכת כסף מהארנק לחשבון הבנק, דרך PayMe. מינימום למשיכה: ${money(db.settings.minWithdrawal)}.`}>
      ${can('export') && html`<${Button} icon="download" onClick=${exportCsv}>ייצוא CSV<//>`}
    <//>
    ${!fin && readOnly}
    <div class="grid g4 mb-16">
      <${Kpi} label="ממתינות לאישור" value=${requested.length} sub=${money(sum(requested, (x) => x.amount))} icon="clock" />
      <${Kpi} label="העברות שנכשלו" value=${db.withdrawals.filter((x) => x.status === 'failed').length} sub="דורשות ניסיון חוזר" icon="alert" />
      <${Kpi} label="הועברו" value=${money(sum(paid, (x) => x.amount - (x.debtOffset || 0)))} sub=${`${paid.length} העברות`} icon="check" />
      <${Kpi} label="חסומות ב-KYC או בהקפאה" value=${requested.filter((x) => blocker(x)).length} icon="lock" />
    </div>
    <${Card} flush>
      <div class="toolbar">
        <div class="chips">${chips.map(([k, l]) => html`<button class=${`chip ${status === k ? 'on' : ''}`} onClick=${() => setStatus(k)}>${l}<span class="n">${searched.filter((x) => match(x, k)).length}</span></button>`)}</div>
        <div class="grow"></div><${Search} value=${q} onInput=${setQ} placeholder="מספר בקשה או שם" />
      </div>
      <${DataTable} key=${`${status}|${term}`} cols=${cols} rows=${rows} initialSort=${{ i: 5, desc: true }} onRow=${(x) => setOpen(x.id)} pageSize=${15} noun="בקשות"
        rowClass=${(x) => (x.status === 'failed' ? 'bad' : x.status === 'requested' && blocker(x) ? 'warn' : '')}
        empty=${html`<${Empty} icon="check" title=${status === 'open' ? 'אין בקשות שממתינות לטיפול' : 'לא נמצאו בקשות'} />`} />
    <//>
    ${w && html`<${Drawer} title=${html`בקשת משיכה <span class="ltr">${w.id}</span>`} onClose=${() => setOpen(null)} footer=${fin && ['requested', 'failed'].includes(w.status) && html`
        <${Button} variant="primary" disabled=${!!blocker(w)} onClick=${() => approve(w)}>${w.status === 'failed' ? 'ניסיון העברה חוזר' : 'אישור והעברה'}<//>
        <${Button} variant="danger-ghost" onClick=${() => close(w, 'rejected')}>דחייה<//>`}>
      <div class="col gap-16">
        <div class="row between"><div><div class="muted small">סכום הבקשה</div><div class="num" style="font-size:28px;font-weight:700">${money(w.amount)}</div></div><${StatusBadge} map=${WD_STATUS} value=${w.status} /></div>
        ${['requested', 'failed'].includes(w.status) && blocker(w) && html`<${Note} tone="amber" icon="lock">לא ניתן להעביר כרגע: <b>${blocker(w)}</b>. ${wu.walletFrozen ? wu.walletFrozen.reason : 'המשתמש צריך להשלים אימות זהות אצל PayMe.'}<//>`}
        ${w.failReason && html`<${Note} tone=${w.status === 'failed' ? 'red' : 'gray'} icon="alert">${w.failReason}<//>`}
        ${['requested', 'failed'].includes(w.status) && debtOf(w.userId) > 0 && html`<${Note} tone="amber" icon="alert">למשתמש חוב של ${money(debtOf(w.userId))} שיקוזז מההעברה.<//>`}
        <${Dl} items=${[
          ['משתמש', html`${uLink(w.userId)} <span class="muted ltr">${wu.id}</span>`], ['אימות זהות', html`<${StatusBadge} map=${KYC_STATUS} value=${wu.kyc} />`],
          ['התבקשה', fmtDateTime(w.requestedAt)], ['טופלה', fmtDateTime(w.processedAt)], ['טופל ע"י', w.by || '—'],
          ['אסמכתא PayMe', w.paymeRef ? html`<${Ltr}>${w.paymeRef}<//>` : '—'], w.debtOffset > 0 && ['קיזוז חוב', money(w.debtOffset)], w.status === 'paid' && ['הועבר בפועל', html`<b>${money(w.amount - (w.debtOffset || 0))}</b>`],
        ]} />
        <div><div class="strong mb-8">תגמולים בבקשה (${w.rewardIds.length})</div>
          <div class="tbl-wrap"><table class="tbl"><tbody>${db.rewards.filter((r) => w.rewardIds.includes(r.id)).map((r) => html`<tr><td><${Ltr}>${r.id}<//></td><td>${REWARD_ROLE[r.role]}</td><td><a class="ltr" href=${`#/transactions?tx=${r.txId}`}>${r.txId}</a></td><td class="end num">${money(r.amount)}</td></tr>`)}</tbody></table></div></div>
      </div>
    <//>`}`;
}

// ============================================================ התחשבנות עם העסק
const ST_STATUS = { open: { label: 'ממתינה להעברה', tone: 'amber' }, transferred: { label: 'הועברה', tone: 'green' } };

export function Settlement() {
  const biz = business();
  const fin = can('finance.manage');
  const unsettled = scope.txs.filter((t) => t.status === 'approved' && !t.settlementId && t.approvedAt);
  const firstOpen = unsettled.reduce((m, t) => (t.approvedAt < m ? t.approvedAt : m), new Date().toISOString()).slice(0, 10);
  const [from, setFrom] = useState(firstOpen);
  const [to, setTo] = useState(todayYmd());
  const [detail, setDetail] = useState(null);
  const valid = from && to && from <= to;
  const p = valid ? settlementPreview(from, to) : null;

  const create = async () => {
    const ok = await confirmDialog({ title: 'יצירת התחשבנות', confirm: 'יצירה', body: html`תיווצר התחשבנות לתקופה ${fmtDate(from)} – ${fmtDate(to)}: <b>${p.txs.length}</b> עסקאות${p.refunds.length ? ` ו-${p.refunds.length} קיזוזים` : ''}, ${p.net < 0 ? 'לגבייה מהעסק' : 'נטו להעברה'} <b>${money(Math.abs(p.net))}</b>. העסקאות יינעלו להתחשבנות הזו.` });
    if (!ok) return;
    const res = createSettlement(from, to);
    if (report(res, `נוצרה התחשבנות ${res.id}`)) setDetail(res.id);
  };
  const transfer = async (s) => {
    const ref = await confirmDialog({ title: `סימון ${s.id} כהועברה`, confirm: 'סימון כהועברה', body: s.net < 0 ? html`יש לסמן רק אחרי שהתשלום מ-${biz.name} התקבל בפועל: <b>${money(-s.net)}</b>.` : html`יש לסמן רק אחרי שההעברה ל-${biz.name} בוצעה בפועל: <b>${money(s.net)}</b>.`, input: { label: 'אסמכתא להעברה', max: 80, placeholder: 'למשל: העברה בנקאית 558210' } });
    if (ref) report(markSettlementTransferred(s.id, ref), 'ההתחשבנות סומנה כהועברה');
  };
  const txOf = (s) => scope.txs.filter((t) => s.txIds.includes(t.id));
  const netCell = (n) => html`<b class="num" style=${n < 0 ? 'color:var(--red-text)' : ''}>${money(Math.abs(n))}</b>${n < 0 ? html`<div class="muted small">לגבייה מהעסק</div>` : ''}`;
  const club = (t) => t.collectedBy === 'business';
  const credit = (t) => (club(t) ? -(t.split.referrer + t.split.referee + t.split.fee) : t.split.hp);
  const exportCsv = (s) => {
    const list = [...txOf(s).map((t) => ({ t, kind: 'עסקה' })), ...scope.txs.filter((t) => s.refundTxIds.includes(t.id)).map((t) => ({ t, kind: 'קיזוז זיכוי' }))];
    if (!report(logExport(`התחשבנות ${s.id}`, list.length))) return;
    download(`loop-settlement-${s.id}.csv`, toCsv(list, [
      { label: 'סוג', key: 'kind' }, { label: 'מספר עסקה', get: (x) => x.t.id }, { label: 'תאריך אישור', get: (x) => (x.t.approvedAt || '').slice(0, 10) }, { label: 'קמפיין', get: (x) => campCode(x.t.campaignId) },
      { label: 'רוכש', get: (x) => uName(x.t.buyerId) }, { label: 'סכום עסקה', get: (x) => x.t.amount }, { label: 'תגמולים', get: (x) => x.t.split.referrer + x.t.split.referee },
      { label: 'עמלת LOOP', get: (x) => x.t.split.fee }, { label: 'נגבה ע"י', get: (x) => (club(x.t) ? 'העסק' : 'LOOP') }, { label: 'לזכות העסק', get: (x) => (x.kind === 'עסקה' ? credit(x.t) : -x.t.amount) },
    ]));
  };
  const cols = [
    { label: 'התחשבנות', sort: (s) => s.id, render: (s) => html`<${Ltr}><b>${s.id}</b><//>` },
    { label: 'תקופה', sort: (s) => s.from, render: (s) => html`<span class="nowrap">${fmtDate(s.from)} – ${fmtDate(s.to)}</span>` },
    { label: 'עסקאות', cls: 'end', render: (s) => s.txIds.length },
    { label: 'מחזור', cls: 'end', render: (s) => html`<span class="num">${money(s.gross)}</span>` },
    { label: 'חלק העסק', cls: 'end', render: (s) => html`<span class="num">${money(s.hpShare)}</span>` },
    { label: 'קיזוזים', cls: 'end', render: (s) => (s.deductions ? html`<span class="num" style="color:var(--red-text)">-${money(s.deductions)}</span>` : '—') },
    { label: 'חוב העסק ל-LOOP', cls: 'end', render: (s) => (s.owedToLoop ? html`<span class="num">-${money(s.owedToLoop)}</span>` : '—') },
    { label: 'נטו', cls: 'end', sort: (s) => s.net, render: (s) => netCell(s.net) },
    { label: 'סטטוס', render: (s) => html`<${StatusBadge} map=${ST_STATUS} value=${s.status} />` },
    { label: '', cls: 'w1', render: (s) => html`<div class="row" onClick=${(e) => e.stopPropagation()}>
        ${fin && s.status === 'open' && html`<${Button} size="sm" variant="primary" onClick=${() => transfer(s)}>סימון כהועברה<//>`}
        ${can('export') && html`<${Button} size="sm" icon="download" onClick=${() => exportCsv(s)} title="הורדת פירוט CSV" aria-label="הורדת פירוט CSV" />`}</div>` },
  ];
  const s = detail && scope.settlements.find((x) => x.id === detail);
  const line = (label, value, strong) => html`<div class="row between" style=${strong ? 'padding-top:10px;border-top:1px solid var(--border);font-weight:700' : ''}><span class=${strong ? '' : 'muted'}>${label}</span><span class="num">${value}</span></div>`;

  return html`
    <${PageHead} title="התחשבנות עם העסק" sub=${`בתשלום אונליין LOOP סולקת, מנכה תגמולים ועמלה ומעבירה ל-${biz.name} את היתרה. בתשלום במועדון העסק גובה, וחייב ל-LOOP את התגמולים והעמלה. הכול מתקזז להתחשבנות אחת.`} />
    ${!fin && readOnly}
    <div class="grid g-main">
      <${Card} title="היסטוריית התחשבנויות" icon="settle" flush>
        <${DataTable} cols=${cols} rows=${scope.settlements} initialSort=${{ i: 1, desc: true }} onRow=${(x) => setDetail(x.id)} noun="התחשבנויות" empty=${html`<${Empty} icon="settle" title="עוד לא נוצרה התחשבנות" />`} />
      <//>
      <${Card} title="התחשבנות חדשה" icon="plus">
        <div class="col gap-12">
          <div class="grid g2"><${Field} label="מתאריך"><${DateIn} label="מתאריך" value=${from} onChange=${setFrom} /><//><${Field} label="עד תאריך"><${DateIn} label="עד תאריך" value=${to} onChange=${setTo} /><//></div>
          ${!valid ? html`<${Note} tone="amber" icon="alert">יש לבחור טווח תאריכים תקין.<//>` : html`
            <div class="col gap-8">
              ${line(`עסקאות מאושרות (${p.txs.length})`, money(p.gross))}
              ${line(`נסלקו אונליין (${p.online.length}): חלק העסק`, money(p.hpShare))}
              ${p.club.length > 0 && line(`נגבו במועדון (${p.club.length}): תגמולים ועמלה ל-LOOP`, `-${money(p.owedToLoop)}`)}
              ${p.refunds.length > 0 && line(`קיזוז זיכויים (${p.refunds.length})`, `-${money(p.deductions)}`)}
              ${line(p.net < 0 ? `לגבייה מ-${biz.name}` : `נטו להעברה ל-${biz.name}`, money(Math.abs(p.net)), true)}
              <div class="muted small">מתוך המחזור: תגמולים ${money(p.rewards)} · עמלת LOOP ${money(p.fees)}</div>
            </div>
            ${!p.txs.length && !p.refunds.length && html`<${Note} tone="gray">אין עסקאות פתוחות להתחשבנות בטווח שנבחר.<//>`}`}
          <div class="muted small">${unsettled.length} עסקאות מאושרות טרם נכללו בהתחשבנות.</div>
          ${fin && html`<${Button} variant="primary" class="block" disabled=${!valid || (!p.txs.length && !p.refunds.length)} onClick=${create}>יצירת התחשבנות<//>`}
        </div>
      <//>
    </div>
    ${s && html`<${Modal} size="lg" title=${html`התחשבנות <span class="ltr">${s.id}</span>`} onClose=${() => setDetail(null)} footer=${html`
        ${fin && s.status === 'open' && html`<${Button} variant="primary" onClick=${() => transfer(s)}>סימון כהועברה<//>`}
        ${can('export') && html`<${Button} icon="download" onClick=${() => exportCsv(s)}>הורדת פירוט CSV<//>`}<${Button} onClick=${() => setDetail(null)}>סגירה<//>`}>
      <div class="col gap-16">
        <div class="grid g4">
          <${Kpi} label="מחזור" value=${money(s.gross)} /><${Kpi} label="חלק העסק (אונליין)" value=${money(s.hpShare)} /><${Kpi} label="חוב ל-LOOP וקיזוזים" value=${(s.owedToLoop || 0) + s.deductions ? `-${money((s.owedToLoop || 0) + s.deductions)}` : '—'} /><${Kpi} label=${s.net < 0 ? 'לגבייה מהעסק' : 'נטו להעברה'} value=${money(Math.abs(s.net))} />
        </div>
        <${Dl} items=${[['תקופה', `${fmtDate(s.from)} – ${fmtDate(s.to)}`], ['סטטוס', html`<${StatusBadge} map=${ST_STATUS} value=${s.status} />`], ['נוצרה', `${fmtDateTime(s.createdAt)} · ${s.by}`], ['הועברה', s.transferredAt ? `${fmtDateTime(s.transferredAt)} · ${s.ref}` : '—']]} />
        <${DataTable} pageSize=${8} noun="עסקאות" rows=${[...txOf(s), ...scope.txs.filter((t) => s.refundTxIds.includes(t.id)).map((t) => ({ ...t, _refund: true, id: `${t.id}-r`, txId: t.id }))]} cols=${[
          { label: 'עסקה', render: (t) => html`<a class="ltr" href=${`#/transactions?tx=${t.txId || t.id}`}>${t.txId || t.id}</a>${t._refund ? html` <${Badge} tone="red">קיזוז<//>` : ''}` },
          { label: 'אושרה', render: (t) => fmtDate(t.approvedAt) }, { label: 'קמפיין', render: (t) => html`<${Ltr}>${campCode(t.campaignId)}<//>` }, { label: 'רוכש/ת', render: (t) => uName(t.buyerId) },
          { label: 'נגבה ע"י', render: (t) => (club(t) ? html`<${Badge} tone="violet">העסק<//>` : 'LOOP') },
          { label: 'סכום', cls: 'end', render: (t) => html`<span class="num">${money(t.amount)}</span>` }, { label: 'לזכות העסק', cls: 'end', render: (t) => html`<b class="num">${t._refund ? `-${money(t.amount)}` : money(credit(t))}</b>` },
        ]} />
      </div>
    <//>`}`;
}

// ============================================================ דוח ל-Motion Club
export function Reports() {
  const biz = business();
  const [from, setFrom] = useState(daysAgo(7));
  const [to, setTo] = useState(todayYmd());
  const [camp, setCamp] = useState('');
  const valid = from && to && from <= to;
  const rows = valid ? scope.txs.filter((t) => t.status !== 'failed' && t.status !== 'pending' && inRange(t.approvedAt || t.createdAt, from, to) && (!camp || t.campaignId === camp)) : [];
  const recs = valid ? scope.recs.filter((r) => inRange(r.sentAt, from, to) && (!camp || r.campaignId === camp)) : [];
  const step = (s) => recs.filter((r) => REC_STATUS[r.status].step >= s).length;
  const approved = rows.filter((t) => t.status === 'approved');
  const branchOf = (t) => { const hp = hpOfUser(userById(t.referrerId)); return hp ? branchName(hp.homeClub) : ''; };
  const CSV_COLS = [
    { label: 'transaction_id', key: 'id' }, { label: 'purchase_date', get: (t) => (t.approvedAt || t.createdAt).slice(0, 16).replace('T', ' ') },
    { label: 'campaign_code', get: (t) => campCode(t.campaignId) }, { label: 'campaign_name', get: (t) => campaignById(t.campaignId)?.title || '' },
    { label: 'buyer_first_name', get: (t) => userById(t.buyerId)?.firstName || '' }, { label: 'buyer_last_name', get: (t) => userById(t.buyerId)?.lastName || '' },
    { label: 'buyer_phone', get: (t) => fmtPhone(userById(t.buyerId)?.phone) }, { label: 'buyer_email', get: (t) => userById(t.buyerId)?.email || '' },
    { label: 'amount', key: 'amount' }, { label: 'status', get: (t) => TX_STATUS[t.status].label },
    { label: 'referrer_hp_id', get: (t) => hpOfUser(userById(t.referrerId))?.id || '' }, { label: 'referrer_name', get: (t) => uName(t.referrerId) }, { label: 'referrer_home_club', get: branchOf },
    { label: 'hp_share', get: (t) => t.split.hp }, { label: 'membership_activated', get: (t) => (t.hpActivatedAt ? t.hpActivatedAt.slice(0, 10) : '') }, { label: 'refund_date', get: (t) => (t.refundedAt ? t.refundedAt.slice(0, 10) : '') },
  ];
  const produce = () => {
    const res = logReport({ from, to, rows: rows.length, campaignId: camp });
    if (!report(res)) return;
    download(`loop-motion-place-${from}_${to}.csv`, toCsv(rows, CSV_COLS));
    toast(`הדוח הופק: ${rows.length} שורות`);
  };
  const cols = [
    { label: 'עסקה', render: (t) => html`<a class="ltr" href=${`#/transactions?tx=${t.id}`}>${t.id}</a>` },
    { label: 'תאריך', sort: (t) => t.approvedAt || t.createdAt, render: (t) => html`<span class="nowrap">${fmtDateTime(t.approvedAt || t.createdAt)}</span>` },
    { label: 'קמפיין', render: (t) => html`<${Ltr}>${campCode(t.campaignId)}<//>` },
    { label: 'רוכש/ת', render: (t) => html`<${UserCell} name=${uName(t.buyerId)} sub=${html`<${Ltr}>${fmtPhone(userById(t.buyerId)?.phone)}<//>`} />` },
    { label: 'ממליץ/ה', render: (t) => html`${uName(t.referrerId)}<div class="muted small">${branchOf(t)}</div>` },
    { label: 'סכום', cls: 'end', sort: (t) => t.amount, render: (t) => html`<span class="num">${money(t.amount)}</span>` },
    { label: 'סטטוס', render: (t) => html`<${StatusBadge} map=${TX_STATUS} value=${t.status} />` },
    { label: 'מנוי הופעל', render: (t) => (t.hpActivatedAt ? fmtDate(t.hpActivatedAt) : t.status === 'approved' ? html`<${Badge} tone="amber">ממתין<//>` : '—') },
  ];
  const logCols = [
    { label: 'הופק', sort: (r) => r.at, render: (r) => fmtDateTime(r.at) }, { label: 'ע"י', render: (r) => r.by },
    { label: 'טווח', render: (r) => html`<span class="nowrap">${fmtDate(r.from)} – ${fmtDate(r.to)}</span>` }, { label: 'קמפיין', render: (r) => (r.campaignId ? campCode(r.campaignId) : 'כל הקמפיינים') }, { label: 'שורות', cls: 'end', render: (r) => fmtNum(r.rows) },
    { label: '', cls: 'w1', render: (r) => html`<${Button} size="sm" onClick=${() => { setFrom(r.from); setTo(r.to); setCamp(r.campaignId || ''); window.scrollTo(0, 0); }}>טעינת הטווח<//>` },
  ];
  const presets = [['7 ימים', 7], ['30 יום', 30], ['90 יום', 90]];

  return html`
    <${PageHead} title=${`דוח ל-${biz.name}`} sub=${`קובץ CSV של הרכישות בטווח תאריכים, להפעלת מנויים ולהתאמה מול ה-BI של העסק. בנוסף נשלחת לעסק התראת אימייל על כל רכישה (${biz.notifyEmail}).`}>
      ${can('export') && html`<${Button} variant="primary" icon="download" disabled=${!valid || !rows.length} onClick=${produce}>הפקת דוח CSV<//>`}
    <//>
    <${Card} class="mb-16">
      <div class="row wrap gap-12" style="align-items:flex-end">
        <${Field} label="מתאריך"><${DateIn} label="מתאריך" value=${from} onChange=${setFrom} /><//>
        <${Field} label="עד תאריך"><${DateIn} label="עד תאריך" value=${to} onChange=${setTo} /><//>
        <${Field} label="קמפיין"><${Select} label="קמפיין" value=${camp} onChange=${setCamp} options=${[['', 'כל הקמפיינים'], ...scope.campaigns.filter((c) => c.status !== 'draft').map((c) => [c.id, `${c.code} · ${c.title}`])]} /><//>
        <div class="chips" style="padding-bottom:3px">${presets.map(([l, n]) => html`<button class=${`chip ${from === daysAgo(n) && to === todayYmd() ? 'on' : ''}`} onClick=${() => { setFrom(daysAgo(n)); setTo(todayYmd()); }}>${l}</button>`)}</div>
      </div>
      ${!valid && html`<div class="mt-12"><${Note} tone="amber" icon="alert">תאריך הסיום חייב להיות אחרי תאריך ההתחלה.<//></div>`}
    <//>
    <div class="grid g4 mb-16">
      <${Kpi} label="רכישות מאושרות" value=${approved.length} sub=${money(sum(approved, (t) => t.amount))} icon="card" />
      <${Kpi} label="לזכות העסק" value=${money(sum(approved, (t) => t.split.hp))} icon="building" />
      <${Kpi} label="המלצות שנשלחו" value=${fmtNum(recs.length)} sub=${`${step(2)} נפתחו · ${step(3)} נרשמו`} icon="send" />
      <${Kpi} label="המרה לרכישה" value=${`${pct(step(4), recs.length)}%`} sub=${`${rows.length - approved.length} זיכויים והכחשות בטווח`} icon="trend" />
    </div>
    <${Card} title="תצוגה מקדימה של הדוח" icon="report" flush class="mb-16">
      <${DataTable} key=${`${from}|${to}|${camp}`} cols=${cols} rows=${rows} initialSort=${{ i: 1, desc: true }} pageSize=${10} noun="שורות" empty=${html`<${Empty} icon="report" title="אין רכישות בטווח שנבחר" text="אפשר להרחיב את טווח התאריכים." />`} />
    <//>
    <${Card} title="דוחות שהופקו" icon="clock" flush>
      <${DataTable} cols=${logCols} rows=${scope.reports} pageSize=${6} noun="דוחות" empty=${html`<${Empty} icon="report" title="עוד לא הופק דוח" />`} />
    <//>`;
}
