// לוגיקה עסקית טהורה: עיצוב ערכים, תוויות, חישובים כלכליים וולידציות.
// אין כאן תלות ב-store, כך שאפשר לשתף את הקובץ עם שרת ה-API בהמשך.

export const DAY = 86400000;
const z = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const todayYmd = () => ymd(new Date());
export const nowIso = () => new Date().toISOString();
const toDate = (v) => (typeof v === 'string' && v.length === 10 ? new Date(v + 'T12:00:00') : new Date(v));
export const fmtDate = (v) => (v ? toDate(v).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
export const fmtTime = (v) => (v ? toDate(v).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '');
export const fmtDateTime = (v) => (v ? `${fmtDate(v)} ${fmtTime(v)}` : '—');
export const fmtNum = (n) => (Number(n) || 0).toLocaleString('he-IL');
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const money = (n) => `₪${round2(n).toLocaleString('he-IL', { maximumFractionDigits: 2 })}`;
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY);
export function ago(v) {
  const m = Math.round((Date.now() - toDate(v)) / 60000);
  if (m < 1) return 'עכשיו';
  if (m < 60) return `לפני ${m} דק׳`;
  if (m < 1440) return `לפני ${Math.round(m / 60)} שע׳`;
  const d = Math.round(m / 1440);
  return d < 31 ? `לפני ${d} ימים` : fmtDate(v);
}

let seq = 0;
export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------- טלפון, שמות, אימייל ----------
export function normalizePhone(raw) {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('972')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^5\d{8}$/.test(d) ? `+972${d}` : null;
}
export const fmtPhone = (p) => (p && p.startsWith('+972') ? `0${p.slice(4, 6)}-${p.slice(6)}` : p || '—');
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 254;
export const isName = (s) => /^[A-Za-z֐-׿ '\-׳']+$/.test(s);
export const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
export const fullName = (o) => (o ? `${o.firstName || ''} ${o.lastName || ''}`.trim() || '—' : '—');

// ---------- תוויות וסטטוסים ----------
export const CAMPAIGN_STATUS = {
  draft: { label: 'טיוטה', tone: '' },
  scheduled: { label: 'מתוזמן', tone: 'blue' },
  active: { label: 'פעיל', tone: 'green' },
  paused: { label: 'מושהה', tone: 'amber' },
  ended: { label: 'הסתיים', tone: 'outline' },
};
export const END_REASON = { date: 'הגיע תאריך הסיום', cap: 'נגמרו המקומות', manual: 'סיום ידני' };
export const REC_STATUS = {
  sent: { label: 'נשלחה', tone: '', step: 1 },
  opened: { label: 'נפתחה', tone: 'blue', step: 2 },
  registered: { label: 'נרשם', tone: 'violet', step: 3 },
  purchased: { label: 'רכש', tone: 'green', step: 4 },
};
export const CHANNEL = { whatsapp: 'WhatsApp', sms: 'SMS', other: 'שיתוף אחר' };
export const TX_STATUS = {
  pending: { label: 'בבדיקה', tone: 'amber' },
  approved: { label: 'אושרה', tone: 'green' },
  failed: { label: 'נכשלה', tone: '' },
  refunded: { label: 'זוכתה', tone: 'red' },
  chargeback: { label: 'הכחשת עסקה', tone: 'red' },
};
export const PAY_METHOD = { card: 'כרטיס אשראי', bit: 'Bit', applepay: 'Apple Pay', googlepay: 'Google Pay', club: 'תשלום במועדון (קוד מימוש)', standing: 'הוראת קבע' };
export const PAYMENT_MODEL = { online: 'תשלום באפליקציה (LOOP סולקת)', code: 'קוד מימוש במועדון (העסק גובה)' };
export const CODE_STATUS = { issued: { label: 'ממתין למימוש', tone: 'amber' }, redeemed: { label: 'מומש', tone: 'green' }, expired: { label: 'פג תוקף', tone: '' }, void: { label: 'בוטל', tone: 'red' } };
export const RECURRENCE = { none: 'חד-פעמי', monthly: 'מבצע חודשי מתחלף' };
export const REWARD_STATUS = {
  pending: { label: 'ממתין', tone: 'amber' },
  available: { label: 'זמין למשיכה', tone: 'green' },
  in_withdrawal: { label: 'בתהליך משיכה', tone: 'blue' },
  withdrawn: { label: 'נמשך', tone: 'outline' },
  cancelled: { label: 'בוטל', tone: '' },
  debt: { label: 'חוב לקיזוז', tone: 'red' },
};
export const REWARD_ROLE = { referrer: 'ממליץ', referee: 'מומלץ', bonus: 'בונוס' };
export const WD_STATUS = {
  requested: { label: 'ממתינה לאישור', tone: 'amber' },
  paid: { label: 'הועברה', tone: 'green' },
  failed: { label: 'נכשלה', tone: 'red' },
  rejected: { label: 'נדחתה', tone: '' },
};
export const KYC_STATUS = {
  none: { label: 'לא נפתח ארנק', tone: '' },
  pending: { label: 'KYC בבדיקה', tone: 'amber' },
  verified: { label: 'KYC מאומת', tone: 'green' },
  rejected: { label: 'KYC נדחה', tone: 'red' },
};
export const CUSTOMER_STATUS = { member: 'מנוי', former: 'מנוי לשעבר', lead: 'ליד' };
export const MEMBERSHIP_STATUS = {
  active: { label: 'פעיל', tone: 'green' },
  frozen: { label: 'מוקפא', tone: 'blue' },
  ended: { label: 'הסתיים', tone: '' },
};
export const NOTIF_PREF = { all: 'כל ההתראות', rewards: 'תגמולים בלבד', none: 'ללא התראות' };
export const ROLES = {
  admin: { label: 'מנהל מערכת', desc: 'גישה מלאה לכל המסכים והפעולות' },
  editor: { label: 'עורך תוכן', desc: 'קמפיינים, ייבוא לקוחות ושליחת Push. בלי כספים' },
  finance: { label: 'כספים', desc: 'עסקאות, ארנקים, משיכות והתחשבנות' },
  viewer: { label: 'צפייה בלבד', desc: 'קריאה בלבד בכל המסכים' },
};
/** תפקידים בצד העסק (פאנל עסקי). המשתמש רואה רק את העסק שלו, ומנהל סניף רק את הסניף שלו. */
export const BIZ_ROLES = {
  biz_network: { label: 'מנהל רשת', desc: 'צפייה בכל נתוני העסק, מימוש קודים, הפעלת מנויים ודוחות' },
  biz_branch: { label: 'מנהל סניף', desc: 'עסקאות וקודי מימוש של הסניף שלו בלבד' },
};
export const ALL_ROLES = { ...ROLES, ...BIZ_ROLES };
export const isBizRole = (r) => r === 'biz_network' || r === 'biz_branch';
const CAPS = {
  admin: ['*'],
  editor: ['campaign.edit', 'campaign.status', 'push.send', 'import', 'export', 'partners.manage', 'terms.manage', 'notifications.manage'],
  finance: ['finance.manage', 'export', 'users.manage', 'tx.activate', 'redeem'],
  viewer: [],
  biz_network: ['export', 'tx.activate', 'redeem'],
  biz_branch: ['tx.activate', 'redeem'],
};
export function roleCan(admin, cap) {
  if (!admin || !admin.active) return false;
  if (cap === 'economics.edit') return admin.role === 'admin' || !!admin.canEditEconomics;
  const caps = CAPS[admin.role] || [];
  return caps.includes('*') || caps.includes(cap);
}
export const TERMS_STATUS = { draft: { label: 'טיוטה', tone: '' }, active: { label: 'פעילה', tone: 'green' }, archived: { label: 'בארכיון', tone: 'outline' } };

// ---------- הגדרות כלכליות ----------
export const emptyEconomics = () => ({
  basePrice: '', addons: [], referrerReward: { type: 'ils', value: '' }, refereeReward: { type: 'ils', value: '' },
  loopFee: { type: 'ils', value: '' }, maxInstallments: 1, terms: '', version: 0, updatedAt: null, updatedBy: null,
  paymentModel: 'online', codeValidityDays: 30, recurring: { enabled: false, months: 12 },
});
const isSet = (v) => v !== '' && v !== null && v !== undefined && !Number.isNaN(Number(v));
/** מחשב את חלוקת העסקה. אחוזים מחושבים מהסכום לתשלום (מחיר בסיס + תוספות בתשלום). */
export function calcEcon(e) {
  const addons = (e?.addons || []).reduce((s, a) => s + (a.free ? 0 : Number(a.price) || 0), 0);
  const months = e?.recurring?.enabled ? Math.max(1, Number(e.recurring.months) || 1) : 1;
  const monthly = round2(Number(e?.basePrice) || 0);
  // בהוראת קבע מחיר הבסיס הוא החיוב החודשי, והתגמולים מחושבים משווי ההתחייבות המלא.
  const total = round2(monthly * months + addons);
  const val = (r) => (!r || !isSet(r.value) ? 0 : r.type === 'pct' ? round2((total * Number(r.value)) / 100) : round2(r.value));
  const referrer = val(e?.referrerReward), referee = val(e?.refereeReward), fee = val(e?.loopFee);
  return { addons, total, referrer, referee, fee, hp: round2(total - referrer - referee - fee), months, monthly, firstCharge: round2(monthly + addons) };
}
export function econErrors(e) {
  const err = {};
  const c = calcEcon(e);
  if (!isSet(e.basePrice)) err.basePrice = 'יש להזין מחיר';
  else if (!(Number(e.basePrice) > 0) || !/^\d+(\.\d{1,2})?$/.test(String(e.basePrice))) err.basePrice = 'יש להזין מחיר תקין';
  (e.addons || []).forEach((a, i) => {
    if (!String(a.name || '').trim()) err[`addon_name_${i}`] = 'יש להזין שם לתוספת';
    else if (a.name.length > 40) err[`addon_name_${i}`] = 'עד 40 תווים';
    if (!a.free && (!isSet(a.price) || Number(a.price) < 0)) err[`addon_price_${i}`] = 'יש להזין מחיר תקין';
  });
  const rule = (key, r, emptyMsg) => {
    if (!r || !isSet(r.value)) return (err[key] = emptyMsg);
    const v = Number(r.value);
    if (r.type === 'pct' && (v < 0 || v > 100)) err[key] = 'האחוז צריך להיות בין 0 ל-100';
    else if (v < 0) err[key] = 'יש להזין ערך תקין';
  };
  rule('referrerReward', e.referrerReward, 'יש להזין תגמול לממליץ');
  rule('refereeReward', e.refereeReward, 'יש להזין תגמול למומלץ');
  rule('loopFee', e.loopFee, 'יש להזין עמלת LOOP');
  if (!err.referrerReward && c.total > 0 && c.referrer > c.total) err.referrerReward = 'התגמול גבוה מהמחיר';
  if (!err.refereeReward && c.total > 0 && c.referee >= c.total) err.refereeReward = 'התגמול לא יכול להיות גבוה מהמחיר';
  const inst = Number(e.maxInstallments);
  if (!Number.isInteger(inst) || inst < 1 || inst > 12) err.maxInstallments = 'מספר שלם בין 1 ל-12';
  if ((e.terms || '').length > 2000) err.terms = 'הטקסט ארוך מדי';
  if (e.recurring?.enabled) { const m = Number(e.recurring.months); if (!Number.isInteger(m) || m < 2 || m > 36) err.recurringMonths = 'מספר שלם בין 2 ל-36'; }
  if (e.paymentModel === 'code') { const d = Number(e.codeValidityDays); if (!Number.isInteger(d) || d < 1 || d > 365) err.codeValidityDays = 'מספר שלם בין 1 ל-365'; }
  return err;
}
export const econComplete = (e) => !!e && Object.keys(econErrors(e)).length === 0;
export const rewardText = (r, total) => (!r || !isSet(r.value) ? '—' : r.type === 'pct' ? `${money((total * r.value) / 100)} (${r.value}%)` : money(r.value));

// ---------- קמפיין ----------
export const emptyCampaign = (businessId) => ({
  id: null, businessId, code: '', title: '', description: '', image: null, terms: '', redemptionInfo: '', shareMessage: '',
  dateMode: 'range', startDate: '', endDate: '', redeemUntil: '', branchIds: [], purchaseCap: '', status: 'draft', endReason: null,
  exposures: 0, qrScans: 0, economics: emptyEconomics(), econHistory: [], createdAt: null, updatedAt: null, activatedAt: null,
  recurrence: 'none', parentId: null, featured: false, rank: 0,
});
export const campaignEnd = (c) => (c.dateMode === 'single' ? c.startDate : c.endDate);
/** שגיאות בטופס הקמפיין. strict=true בודק את כל שדות החובה להפעלה. */
export function campaignErrors(c, { strict, existingCodes = [], isNew } = {}) {
  const err = {};
  if (!c.businessId) err.businessId = 'יש לבחור עסק';
  const code = (c.code || '').trim();
  if (!code) err.code = 'יש להזין קוד קמפיין';
  else if (!/^[A-Za-z0-9\-_]{3,20}$/.test(code)) err.code = 'אותיות באנגלית, ספרות ומקף בלבד (3–20 תווים)';
  else if (existingCodes.includes(code.toUpperCase())) err.code = 'הקוד כבר בשימוש';
  if ((c.title || '').length > 60) err.title = 'הכותרת ארוכה מדי';
  if ((c.description || '').length > 1000) err.description = 'התיאור ארוך מדי';
  if ((c.terms || '').length > 3000) err.terms = 'הטקסט ארוך מדי';
  if ((c.redemptionInfo || '').length > 1000) err.redemptionInfo = 'הטקסט ארוך מדי';
  if ((c.shareMessage || '').length > 300) err.shareMessage = 'הטקסט ארוך מדי';
  const end = campaignEnd(c);
  if (c.dateMode === 'range' && c.startDate && c.endDate && c.endDate < c.startDate) err.endDate = 'תאריך הסיום לא יכול להיות לפני תאריך ההתחלה';
  if (isNew && end && end < todayYmd()) err.endDate = 'תאריך הסיום כבר עבר';
  if (c.redeemUntil && end && c.redeemUntil < end) err.redeemUntil = 'תאריך המימוש האחרון לא יכול להיות לפני סוף הקמפיין';
  if (c.purchaseCap !== '' && c.purchaseCap != null && (!Number.isInteger(Number(c.purchaseCap)) || Number(c.purchaseCap) < 1)) err.purchaseCap = 'יש להזין מספר שלם חיובי, או להשאיר ריק';
  if (strict) {
    if (!(c.title || '').trim()) err.title = 'יש להזין כותרת';
    if (!c.startDate || (c.dateMode === 'range' && !c.endDate)) err.startDate = 'יש להזין תאריכי קמפיין';
    if (end && end < todayYmd() && !err.endDate) err.endDate = 'תאריך הסיום כבר עבר';
    if (!c.branchIds?.length) err.branchIds = 'יש לבחור לפחות סניף אחד';
    if (!c.image) err.image = 'יש להעלות תמונה';
    if (!(c.terms || '').trim()) err.terms = 'יש להזין את תנאי הקמפיין';
    if (!econComplete(c.economics)) err.economics = 'יש להשלים את ההגדרות הכלכליות';
  }
  return err;
}
export const FIELD_LABEL = {
  businessId: 'עסק', code: 'קוד קמפיין', title: 'כותרת', startDate: 'תאריכים', endDate: 'תאריך סיום', branchIds: 'סניפים',
  image: 'תמונה', terms: 'תנאי הקמפיין', economics: 'הגדרות כלכליות', redeemUntil: 'תאריך אחרון למימוש', purchaseCap: 'מכסת מקומות',
};
export const missingForActivation = (c) => Object.keys(campaignErrors(c, { strict: true })).map((k) => FIELD_LABEL[k] || k);
export function campaignDates(c) {
  if (!c.startDate) return 'טרם נקבעו תאריכים';
  if (c.dateMode === 'single' || !c.endDate || c.endDate === c.startDate) return fmtDate(c.startDate);
  return `${fmtDate(c.startDate)} – ${fmtDate(c.endDate)}`;
}
const GRADS = [
  // מעברי הצבע של המותג (Figma v2 – gradient system)
  'linear-gradient(180deg,#6689fd,#8ac1f9 50%,#e9ff92)', 'linear-gradient(180deg,#6588fc,#76c2ff 50%,#9fffed)',
  'linear-gradient(180deg,#6689fd,#b993fa 50%,#feb2e1)', 'linear-gradient(180deg,#6689fd,#ffb671)', 'linear-gradient(180deg,#17205c,#3d5ef0)',
];
export function campaignBg(c) {
  if (c?.image) return `url("${c.image}")`;
  const s = String(c?.code || c?.id || '');
  let hsh = 0;
  for (const ch of s) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADS[hsh % GRADS.length];
}

// ---------- CSV ----------
export function toCsv(rows, cols) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => esc(c.label)).join(','), ...rows.map((r) => cols.map((c) => esc(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','))].join('\r\n');
}
export function download(name, content, type = 'text/csv;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([type.startsWith('text/csv') ? '﻿' : '', content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  const delim = (text.split(/\r?\n/)[0].match(/;/g) || []).length > (text.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

// ---------- ייבוא לקוחות: שדות, מיפוי ובדיקות ----------
export const IMPORT_FIELDS = [
  { key: 'hp_customer_id', label: 'מזהה לקוח אצל העסק', required: true, syn: ['hp_customer_id', 'customer_id', 'id', 'מזהה', 'מזהה לקוח', 'מספר לקוח'] },
  { key: 'first_name', label: 'שם פרטי', required: true, syn: ['first_name', 'firstname', 'שם פרטי'] },
  { key: 'last_name', label: 'שם משפחה', required: true, syn: ['last_name', 'lastname', 'שם משפחה'] },
  { key: 'mobile_phone', label: 'טלפון נייד', required: true, keyField: true, syn: ['mobile_phone', 'mobile', 'phone', 'טלפון', 'נייד', 'טלפון נייד'] },
  { key: 'customer_status', label: 'סטטוס לקוח', required: true, syn: ['customer_status', 'סטטוס לקוח'] },
  { key: 'membership_status', label: 'סטטוס מנוי', required: true, syn: ['membership_status', 'סטטוס מנוי'] },
  { key: 'home_club', label: 'מועדון בית', required: true, syn: ['home_club', 'club', 'מועדון', 'מועדון בית', 'סניף'] },
  { key: 'pilot_group', label: 'קבוצת ממליצים', required: false, syn: ['pilot_group', 'pilot', 'referrer_group', 'קבוצת ממליצים', 'ממליצים', 'פיילוט'], hint: 'כן/לא. רק מנוי פעיל שמסומן בקבוצת הממליצים הופך לממליץ' },
  { key: 'email', label: 'אימייל', required: false, syn: ['email', 'e-mail', 'mail', 'אימייל', 'דוא"ל', 'דואל'] },
  { key: 'gender', label: 'מגדר', required: false, syn: ['gender', 'מגדר', 'מין'] },
  { key: 'birth_year', label: 'שנת לידה', required: false, syn: ['birth_year', 'שנת לידה'] },
  { key: 'address', label: 'כתובת', required: false, syn: ['address', 'כתובת', 'עיר'] },
];
const norm = (s) => String(s || '').toLowerCase().replace(/[\s_\-"׳״']/g, '');
export function autoMap(headers) {
  const map = {};
  const used = new Set();
  for (const f of IMPORT_FIELDS) {
    const idx = headers.findIndex((hd, i) => !used.has(i) && f.syn.some((s) => norm(s) === norm(hd)));
    if (idx >= 0) { map[f.key] = idx; used.add(idx); } else map[f.key] = -1;
  }
  return map;
}
const CS_MAP = { member: 'member', מנוי: 'member', former: 'former', 'מנוי לשעבר': 'former', לשעבר: 'former', lead: 'lead', ליד: 'lead' };
const MS_MAP = { active: 'active', פעיל: 'active', frozen: 'frozen', מוקפא: 'frozen', ended: 'ended', expired: 'ended', הסתיים: 'ended' };
const G_MAP = { m: 'm', male: 'm', זכר: 'm', ז: 'm', f: 'f', female: 'f', נקבה: 'f', נ: 'f', other: 'o', אחר: 'o' };
const YES = ['1', 'yes', 'y', 'true', 'כן', 'v', '✓'];
export const GENDER = { m: 'זכר', f: 'נקבה', o: 'אחר' };
/** בודק את כל השורות. מחזיר לכל שורה רשומה מנורמלת, שגיאות (שדה + הודעה) וסימון כפילות. */
export function validateImport(dataRows, map, branches) {
  const get = (r, k) => (map[k] >= 0 ? String(r[map[k]] ?? '').trim() : '');
  const year = new Date().getFullYear();
  const seenId = new Map(), seenPhone = new Map();
  const out = dataRows.map((r, i) => {
    const errors = [];
    const rec = { hpId: get(r, 'hp_customer_id'), firstName: get(r, 'first_name'), lastName: get(r, 'last_name') };
    if (!rec.hpId) errors.push({ field: 'hp_customer_id', msg: 'מזהה לקוח חסר' });
    if (!rec.firstName || !rec.lastName) errors.push({ field: !rec.firstName ? 'first_name' : 'last_name', msg: 'שם חסר' });
    const rawPhone = get(r, 'mobile_phone');
    rec.phone = normalizePhone(rawPhone);
    if (!rec.phone) errors.push({ field: 'mobile_phone', msg: rawPhone ? 'טלפון לא תקין' : 'טלפון חסר' });
    const email = get(r, 'email').toLowerCase();
    if (email && !isEmail(email)) errors.push({ field: 'email', msg: 'אימייל לא תקין' });
    rec.email = email;
    const g = get(r, 'gender');
    rec.gender = g ? G_MAP[g.toLowerCase()] || null : null;
    if (g && !rec.gender) errors.push({ field: 'gender', msg: 'ערך מגדר לא מוכר' });
    const by = get(r, 'birth_year');
    rec.birthYear = by ? Number(by) : null;
    if (by && (!/^\d{4}$/.test(by) || rec.birthYear < 1900 || rec.birthYear > year)) errors.push({ field: 'birth_year', msg: 'שנת לידה לא תקינה' });
    rec.address = get(r, 'address');
    rec.customerStatus = CS_MAP[get(r, 'customer_status').toLowerCase()];
    if (!rec.customerStatus) errors.push({ field: 'customer_status', msg: 'סטטוס לקוח לא מוכר' });
    rec.membershipStatus = MS_MAP[get(r, 'membership_status').toLowerCase()];
    if (!rec.membershipStatus) errors.push({ field: 'membership_status', msg: 'סטטוס מנוי לא מוכר' });
    const club = get(r, 'home_club');
    const br = branches.find((b) => norm(b.name) === norm(club) || norm(b.id) === norm(club));
    rec.homeClub = br?.id || null;
    if (!br) errors.push({ field: 'home_club', msg: club ? 'מועדון לא מוכר' : 'מועדון בית חסר' });
    rec.pilotGroup = YES.includes(get(r, 'pilot_group').toLowerCase());
    let dupOf = null;
    if (rec.hpId) { if (seenId.has(rec.hpId)) dupOf = seenId.get(rec.hpId); else seenId.set(rec.hpId, i); }
    if (rec.phone && dupOf === null) { if (seenPhone.has(rec.phone)) dupOf = seenPhone.get(rec.phone); else seenPhone.set(rec.phone, i); }
    return { line: i + 2, raw: r, rec, errors, dupOf: dupOf === null ? null : dupOf + 2 };
  });
  return out;
}
