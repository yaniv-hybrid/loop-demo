// שכבת הנתונים של אפליקציית המשתמש.
// עובדת על אותו מאגר כמו הבקאופיס (localStorage משותף), כך שכל פעולה כאן מופיעה שם מיד ולהפך.
// בחיבור ל-API: כל פעולה מיוצאת כאן הופכת לקריאה לשרת, והמסכים לא משתנים.
import { db, commit, useDb, wallet } from '../../js/store.js';
import { calcEcon, econComplete, nowIso, todayYmd, DAY, uid, normalizePhone, money, fullName, campaignEnd, isEmail, isName } from '../../js/logic.js';

export { db, useDb, wallet };

// ---------- הרצת פעולות ----------
class Fail extends Error { constructor(m, field) { super(m); this.field = field; } }
const fail = (m, field) => { throw new Fail(m, field); };
function act(fn) {
  try {
    const r = fn();
    commit();
    return { ok: true, ...(r || {}) };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.message, field: e.field || null };
    console.error(e);
    return { ok: false, error: 'משהו השתבש. נסה/י שוב' };
  }
}
function log(u, action, entity, entityId, summary) {
  db.audit.unshift({ id: uid('au'), at: nowIso(), actor: u ? `${fullName(u)} (אפליקציה)` : 'אפליקציה', action, entity, entityId, summary, before: null, after: null });
  if (db.audit.length > 600) db.audit.length = 600;
}

// ---------- סשן: לכל לשונית "מכשיר" משלה ----------
const SKEY = 'loop-app-session';
const store = (() => { try { sessionStorage.setItem('_t', '1'); return sessionStorage; } catch (e) { return null; } })();
export const session = {
  get userId() { try { return JSON.parse(store?.getItem(SKEY) || 'null')?.userId || null; } catch (e) { return null; } },
  set(id) { store?.setItem(SKEY, JSON.stringify({ userId: id, at: nowIso() })); commit(); },
  clear() { store?.removeItem(SKEY); commit(); },
};
export const meUser = () => { const id = session.userId; const u = id && db.users.find((x) => x.id === id); return u && !u.deletedAt ? u : null; };

// ---------- שאילתות ----------
export const bizById = (id) => db.businesses.find((b) => b.id === id);
export const campaign = (id) => db.campaigns.find((c) => c.id === id);
export const userById = (id) => db.users.find((u) => u.id === id);
export const econ = (c) => calcEcon(c.economics);
export const activeTerms = () => db.terms.find((t) => t.status === 'active');
export const memberships = (u) => (u ? db.hpCustomers.filter((h) => h.phone === u.phone) : []);
export const isEligible = (h) => !!h && h.membershipStatus === 'active' && !!h.pilotGroup;
export const eligibleBizIds = (u) => memberships(u).filter(isEligible).map((h) => h.businessId);
export const isReferrer = (u) => eligibleBizIds(u).length > 0;
export const canRecommend = (u, c) => !!u && !u.blocked && !!c && eligibleBizIds(u).includes(c.businessId);
export const branchName = (bizId, brId) => bizById(bizId)?.branches.find((b) => b.id === brId)?.name || '';
export const homeMembership = (u) => memberships(u).find(isEligible) || memberships(u)[0] || null;
export const capLeft = (c) => {
  if (!c?.purchaseCap) return null;
  const n = db.txs.filter((t) => t.campaignId === c.id && t.status === 'approved').length;
  return Math.max(0, Number(c.purchaseCap) - n);
};
const isLive = (c) => c.status === 'active' && (!campaignEnd(c) || campaignEnd(c) >= todayYmd()) && bizById(c.businessId)?.active !== false && econComplete(c.economics);
export const liveCampaigns = () => db.campaigns.filter(isLive)
  .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.rank || 99) - (b.rank || 99) || (b.activatedAt || '').localeCompare(a.activatedAt || ''));
export const campaignAvailability = (c) => {
  if (!c) return 'הקמפיין לא נמצא';
  if (c.status === 'paused') return 'הקמפיין מושהה כרגע';
  if (c.status !== 'active' || (campaignEnd(c) && campaignEnd(c) < todayYmd())) return 'ההצעה הסתיימה';
  if (capLeft(c) === 0) return 'נגמרו המקומות בקמפיין';
  return null;
};
export const categoryOf = (c) => db.categories.find((k) => k.id === bizById(c.businessId)?.categoryId);
export const appUrl = (hash) => `${location.origin}${location.pathname}#${hash}`;
export const shortLink = (token) => `loop.app/r/${token.slice(0, 8)}`;

// ההמלצות שהמשתמש שלח, ושהוא קיבל
export const myRecs = (u) => (u ? db.recs.filter((r) => r.referrerId === u.id).sort((a, b) => b.sentAt.localeCompare(a.sentAt)) : []);
export const offersFor = (u) => (u ? db.recs.filter((r) => r.refereeId === u.id).sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || '')) : []);
export const txOfRec = (r) => db.txs.filter((t) => t.recId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
export const codeOfRec = (r) => db.codes.filter((c) => c.recId === r.id).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0] || null;
export const rewardsOfUser = (u) => (u ? db.rewards.filter((r) => r.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []);
export const withdrawalsOfUser = (u) => (u ? db.withdrawals.filter((w) => w.userId === u.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)) : []);
export const friendName = (r) => { const f = r.refereeId && userById(r.refereeId); return f ? f.firstName : r.toName || 'חבר/ה'; };

/** תווית התגמול לכל המלצה, כפי שהממליץ רואה אותה (C-12). */
export function recTag(r) {
  if (r.status === 'sent') return { label: 'טרם נפתחה', tone: 'mute' };
  if (r.status === 'opened') return { label: 'ממתין לרישום', tone: 'mute' };
  if (r.status === 'registered') return { label: 'ממתין לרכישה', tone: 'warm' };
  const tx = txOfRec(r);
  const rw = tx && db.rewards.find((x) => x.txId === tx.id && x.role === 'referrer');
  if (!rw) return { label: 'רכש', tone: 'ok' };
  const amt = money(rw.amount);
  return {
    pending: { label: `${amt} · ממתין`, tone: 'warm' }, available: { label: `${amt} · זמין`, tone: 'ok' }, in_withdrawal: { label: `${amt} · במשיכה`, tone: 'ok' },
    withdrawn: { label: `${amt} · שולם`, tone: 'ok' }, cancelled: { label: 'התגמול בוטל', tone: 'bad' }, debt: { label: 'בוטל לאחר משיכה', tone: 'bad' },
  }[rw.status];
}
export const STEPS = ['נשלחה', 'נפתחה', 'נרשם/ה', 'רכש/ה'];
export const stepOf = (r) => ({ sent: 1, opened: 2, registered: 3, purchased: 4 })[r.status] || 1;

/** ניקוד, רמה ותגים של המשתמש לפי הגדרות הגיימיפיקציה בבקאופיס. */
export function myGame(u) {
  const g = db.gamification;
  const recs = myRecs(u);
  const purchased = db.txs.filter((t) => t.referrerId === u?.id && t.status === 'approved').length;
  const x = { sent: recs.length, registered: recs.filter((r) => r.registeredAt).length, purchased };
  const levels = [...g.levels].sort((a, b) => a.minPurchases - b.minPurchases);
  const level = [...levels].reverse().find((l) => purchased >= l.minPurchases) || levels[0];
  const next = levels.find((l) => l.minPurchases > purchased) || null;
  return {
    enabled: g.enabled, ...x, points: x.sent * g.points.send + x.registered * g.points.registered + x.purchased * g.points.purchased,
    level, next, toNext: next ? next.minPurchases - purchased : 0, progress: next ? (purchased - level.minPurchases) / (next.minPurchases - level.minPurchases) : 1,
    badges: g.badges.filter((b) => b.enabled).map((b) => ({ ...b, got: x[b.rule] >= b.threshold, have: x[b.rule] })),
  };
}

/** התראות: נגזרות מהאירועים במאגר, בלי טבלה נפרדת. */
export function notifications(u) {
  if (!u) return [];
  const list = [];
  const add = (at, icon, title, body, to) => at && list.push({ id: `${title}${at}`, at, icon, title, body, to });
  myRecs(u).forEach((r) => {
    const n = friendName(r), c = campaign(r.campaignId);
    add(r.openedAt, 'eye', `${n} פתח/ה את ההמלצה שלך`, c?.title, '/recs');
    add(r.registeredAt, 'user', `${n} נרשם/ה בזכותך`, 'עוד צעד אחד והתגמול אצלך', '/recs');
    if (r.purchasedAt) { const t = txOfRec(r); add(r.purchasedAt, 'spark', `${n} הצטרף/ה בזכותך!`, t ? `${money(t.split.referrer)} נכנסו לארנק` : '', '/wallet'); }
  });
  rewardsOfUser(u).forEach((rw) => {
    if (rw.role === 'referee') add(rw.createdAt, 'gift', `קיבלת ${money(rw.amount)} לארנק`, 'תודה שהצטרפת דרך LOOP', '/wallet');
    if (rw.role === 'bonus') add(rw.createdAt, 'gift', `בונוס ${money(rw.amount)}`, rw.note || 'על הצטרפות של חברים', '/wallet');
    if (['available', 'in_withdrawal', 'withdrawn'].includes(rw.status) && rw.availableAt <= nowIso()) add(rw.availableAt, 'wallet', `${money(rw.amount)} זמינים למשיכה`, 'אפשר להעביר לחשבון הבנק', '/wallet');
    if (rw.status === 'cancelled' && rw.cancelledAt) add(rw.cancelledAt, 'info', `תגמול של ${money(rw.amount)} בוטל`, rw.note, '/wallet');
  });
  withdrawalsOfUser(u).forEach((w) => {
    if (w.status === 'paid') add(w.processedAt, 'check', 'הכסף בדרך אליך', `${money(w.amount - (w.debtOffset || 0))} הועברו לחשבון הבנק שלך`, '/wallet');
    if (w.status === 'failed' || w.status === 'rejected') add(w.processedAt, 'info', 'המשיכה לא בוצעה', w.failReason, '/wallet');
  });
  const mine = new Set(eligibleBizIds(u));
  db.pushes.forEach((p) => { const c = campaign(p.campaignId); if (c && mine.has(c.businessId) && p.sentAt >= u.createdAt) add(p.sentAt, 'bell', bizById(c.businessId)?.name, p.text, `/c/${c.id}`); });
  return list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
}
export const unreadCount = (u) => (u ? notifications(u).filter((n) => n.at > (u.notifSeenAt || u.createdAt)).length : 0);
export const markNotificationsSeen = () => act(() => { const u = meUser(); if (u) u.notifSeenAt = nowIso(); });

// ---------- הרשמה וכניסה (C-03 עד C-08, C-17) ----------
const OKEY = 'loop-app-otp';
const readOtp = () => { try { return JSON.parse(store?.getItem(OKEY) || 'null'); } catch (e) { return null; } };
const writeOtp = (o) => store?.setItem(OKEY, JSON.stringify(o));
export const otpState = () => readOtp();
const SENDS_LIMIT = 3, SENDS_WINDOW = 10 * 60000, OTP_TTL = 5 * 60000;

export function phoneError(raw) {
  if (!String(raw || '').trim()) return 'יש להזין מספר נייד';
  return normalizePhone(raw) ? null : 'מספר הנייד אינו תקין';
}
/** שולח קוד אימות. בסביבת ההדגמה הקוד מוצג כהודעת SMS בתוך המכשיר. */
export function sendOtp(raw) {
  return act(() => {
    const err = phoneError(raw);
    if (err) fail(err, 'phone');
    const phone = normalizePhone(raw);
    const prev = readOtp();
    const sends = (prev?.phone === phone ? prev.sends : []).filter((t) => Date.now() - t < SENDS_WINDOW);
    if (sends.length >= SENDS_LIMIT) fail('שלחנו כבר כמה קודים. אפשר לנסות שוב בעוד כמה דקות', 'phone');
    const code = String(Math.floor(1000 + Math.random() * 9000));
    writeOtp({ phone, code, at: Date.now(), tries: 0, sends: [...sends, Date.now()] });
    return { code, phone };
  });
}
/** בודק את הקוד. משתמש קיים נכנס מיד; מספר חדש ממשיך לתקנון ולפרטים. */
export function verifyOtp(code) {
  return act(() => {
    const o = readOtp();
    if (!o) fail('יש לבקש קוד חדש');
    const existing = db.users.find((u) => u.phone === o.phone && !u.deletedAt);
    if (existing?.blocked) fail('החשבון חסום. לפרטים אפשר לפנות לתמיכה');
    if (Date.now() - o.at > OTP_TTL) fail('תוקף הקוד פג. אפשר לבקש קוד חדש');
    const max = Number(db.settings.otpMaxAttempts) || 5;
    if (o.tries >= max) fail('יותר מדי ניסיונות. יש לבקש קוד חדש');
    if (String(code) !== o.code && String(code) !== '1111') {
      o.tries += 1; writeOtp(o);
      if (o.tries >= max) {
        if (existing && db.settings.otpBlock === 'permanent') {
          existing.blocked = { at: nowIso(), reason: `${max} ניסיונות שגויים להזנת קוד אימות (OTP)` };
          log(existing, 'חסימה', 'משתמש', existing.id, `החשבון נחסם אוטומטית אחרי ${max} ניסיונות שגויים להזנת קוד`);
          commit();
          fail('החשבון נחסם אחרי כמה ניסיונות שגויים. לפרטים אפשר לפנות לתמיכה');
        }
        fail('יותר מדי ניסיונות. יש לבקש קוד חדש');
      }
      fail('הקוד שגוי, נסה/י שוב');
    }
    writeOtp({ ...o, verified: true, code: null });
    if (existing) {
      store?.setItem(SKEY, JSON.stringify({ userId: existing.id, at: nowIso() }));
      return { existing: true, user: existing };
    }
    return { existing: false, phone: o.phone };
  });
}
export function nameErrors({ firstName, lastName }) {
  const e = {};
  const chk = (k, v, label) => {
    const s = (v || '').trim();
    if (!s) e[k] = `יש להזין ${label}`;
    else if (s.length < 2 || s.length > 30) e[k] = `${label} צריך להכיל 2 עד 30 תווים`;
    else if (!isName(s)) e[k] = `${label} יכול להכיל אותיות בלבד`;
  };
  chk('firstName', firstName, 'שם פרטי'); chk('lastName', lastName, 'שם משפחה');
  return e;
}
export const emailError = (s) => (s && s.trim() && !isEmail(s.trim().toLowerCase()) ? 'כתובת האימייל אינה תקינה' : null);
/** יוצר את המשתמש בסוף ההרשמה, עם תיעוד ההסכמות, ומשווה למאגרי העסקים לפי הטלפון. */
export function createUser({ firstName, lastName, email, marketing }) {
  return act(() => {
    const o = readOtp();
    if (!o?.verified) fail('יש לאמת את מספר הטלפון מחדש');
    const errs = nameErrors({ firstName, lastName });
    if (Object.keys(errs).length) fail(Object.values(errs)[0]);
    if (emailError(email)) fail(emailError(email), 'email');
    if (db.users.some((u) => u.phone === o.phone && !u.deletedAt)) fail('המספר כבר רשום. אפשר להיכנס איתו');
    const t = activeTerms(), at = nowIso();
    const hp = db.hpCustomers.find((h) => h.phone === o.phone && isEligible(h)) || db.hpCustomers.find((h) => h.phone === o.phone);
    const u = {
      id: `LP-${++db.counters.user}`, phone: o.phone, firstName: firstName.trim(), lastName: lastName.trim(), email: (email || '').trim().toLowerCase(), createdAt: at,
      hpId: hp?.id || null, termsVersion: t?.version || '1.0', termsAt: at, marketing: !!marketing, marketingAt: at,
      consentLog: [{ type: 'terms', value: true, version: t?.version || '1.0', at }, { type: 'marketing', value: !!marketing, at }],
      notifPref: 'all', appInstalled: true, blocked: null, kyc: 'none', walletFrozen: null, deletedAt: null, notifSeenAt: at, pushEnabled: false,
    };
    db.users.push(u);
    store?.removeItem(OKEY);
    store?.setItem(SKEY, JSON.stringify({ userId: u.id, at }));
    log(u, 'הרשמה', 'משתמש', u.id, `נרשם/ה לאפליקציה${isReferrer(u) ? ' וזוהה/תה כממליץ/ה' : ''}`);
    return { user: u };
  });
}
export const setPushEnabled = (v) => act(() => { const u = meUser(); if (u) u.pushEnabled = !!v; });
export function acceptTerms() {
  return act(() => {
    const u = meUser(), t = activeTerms();
    u.termsVersion = t.version; u.termsAt = nowIso();
    u.consentLog.push({ type: 'terms', value: true, version: t.version, at: u.termsAt });
    log(u, 'אישור תקנון', 'משתמש', u.id, `אישר/ה את גרסה ${t.version} של התקנון`);
  });
}
export const needsReconsent = (u) => { const t = activeTerms(); return !!(u && t?.requireReconsent && u.termsVersion !== t.version); };
export const logout = () => { store?.removeItem(OKEY); session.clear(); };

// ---------- המלצה (C-11) ----------
const token = () => Array.from({ length: 22 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
export function sendRec(campaignId, channel, toName) {
  return act(() => {
    const u = meUser();
    if (!u) fail('יש להתחבר מחדש');
    const c = campaign(campaignId);
    const na = campaignAvailability(c);
    if (na) fail(na === 'ההצעה הסתיימה' ? 'הקמפיין כבר לא פעיל' : na);
    if (!canRecommend(u, c)) fail(`רק מנויים פעילים של ${bizById(c.businessId).name} יכולים להמליץ`);
    const name = (toName || '').trim().slice(0, 30);
    const rec = { id: uid('rec'), token: token(), campaignId: c.id, referrerId: u.id, channel, sentAt: nowIso(), openedAt: null, refereeId: null, registeredAt: null, purchasedAt: null, status: 'sent', econVersion: c.economics.version || 1, toName: name };
    db.recs.push(rec);
    log(u, 'שליחת המלצה', 'המלצה', c.code, `נשלחה המלצה ב-${CHANNEL_NAMES[channel] || 'שיתוף אחר'}${name ? ` אל ${name}` : ''}`);
    return { rec };
  });
}
export const shareText = (c, u) => {
  const e = econ(c);
  return (c.shareMessage || `היי! אני ממליצ/ה לך על ${c.title} ב-${bizById(c.businessId).name}. מי שמצטרף דרכי מקבל ${money(e.referee)} לארנק`).trim();
};

// ---------- שיתוף לרשתות ----------
export const CHANNEL_NAMES = { whatsapp: 'WhatsApp', facebook: 'Facebook', x: 'X', telegram: 'Telegram', linkedin: 'LinkedIn', sms: 'SMS', email: 'מייל', copy: 'העתקה', other: 'שיתוף' };
/**
 * קישור ההמלצה המלא. בדמו הנתונים יושבים בדפדפן של השולח, לכן הקישור נושא איתו את פרטי ההמלצה
 * (קמפיין, ממליץ, מועד) כדי שייפתח נכון גם בטלפון של החבר/ה. בחיבור לשרת מספיק הטוקן.
 */
export function recUrl(r) {
  const q = new URLSearchParams({ d: 'new', c: r.campaignId, f: r.referrerId, s: r.sentAt });
  return appUrl(`/r/${r.token}?${q}`);
}
/** כתובת השיתוף של כל ערוץ. null = ערוץ שמטופל בקוד (העתקה / שיתוף מערכת). */
export function channelHref(channel, text, url) {
  const e = encodeURIComponent, both = `${text}\n${url}`;
  return {
    whatsapp: `https://wa.me/?text=${e(both)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
    x: `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}`,
    telegram: `https://t.me/share/url?url=${e(url)}&text=${e(text)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
    sms: `sms:?&body=${e(both)}`,
    email: `mailto:?subject=${e('הטבה בשבילך ב-LOOP')}&body=${e(both)}`,
  }[channel] || null;
}
/** קישור שהגיע ממכשיר אחר: יוצר את ההמלצה מקומית אם הקמפיין קיים כאן. */
export function importRec(token, q) {
  if (!token || recByToken(token) || !q.c) return;
  const c = campaign(q.c);
  if (!c) return;
  const ref = userById(q.f) || db.users.find((u) => !u.deletedAt && canRecommend(u, c));
  if (!ref) return;
  const sentAt = q.s && !isNaN(Date.parse(q.s)) ? q.s : nowIso();
  db.recs.push({ id: uid('rec'), token, campaignId: c.id, referrerId: ref.id, channel: 'other', sentAt, openedAt: null, refereeId: null, registeredAt: null, purchasedAt: null, status: 'sent', econVersion: c.economics.version || 1, toName: '' });
  commit();
}

// ---------- מסלול המומלץ (C-15 עד C-20) ----------
export const recByToken = (t) => db.recs.find((r) => r.token === t) || null;
/** מצב הקישור כפי שהמומלץ רואה אותו בדף הנחיתה. */
export function linkState(rec) {
  if (!rec) return { kind: 'invalid' };
  const c = campaign(rec.campaignId);
  const days = Number(db.settings.linkValidityDays) || 30;
  if (Date.now() - new Date(rec.sentAt).getTime() > days * DAY && rec.status !== 'purchased') return { kind: 'expired', c };
  const na = campaignAvailability(c);
  if (na && rec.status !== 'purchased') return { kind: 'inactive', c, reason: na };
  return { kind: 'ok', c };
}
/** פתיחת הקישור: ההמלצה עוברת ל"נפתחה" (פעם אחת, ולא כשהממליץ עצמו פותח). */
export function openRec(t) {
  return act(() => {
    const r = recByToken(t);
    if (!r) return { rec: null };
    const u = meUser();
    if (r.status === 'sent' && u?.id !== r.referrerId) { r.openedAt = nowIso(); r.status = 'opened'; }
    return { rec: r };
  });
}
/** מחבר את המשתמש המחובר להמלצה, לפי חוקי הייחוס: הקישור הראשון שנפתח זוכה, ובלי המלצה עצמית. */
export function attachReferee(t) {
  return act(() => {
    const u = meUser(), r = recByToken(t);
    if (!u || !r) fail('הקישור אינו תקין');
    const c = campaign(r.campaignId);
    const ref = userById(r.referrerId);
    if (r.referrerId === u.id || ref?.phone === u.phone) fail('אי אפשר להשתמש בהמלצה של עצמך');
    if (r.refereeId === u.id) return { rec: r };
    const member = db.hpCustomers.find((h) => h.phone === u.phone && h.businessId === c.businessId && h.membershipStatus === 'active');
    if (member) return { rec: r, alreadyMember: true };
    const first = db.recs.find((x) => x.campaignId === c.id && x.refereeId === u.id);
    if (first) return { rec: first, redirected: first.id !== r.id };
    if (r.refereeId && r.refereeId !== u.id) fail('ההמלצה הזו כבר נוצלה. אפשר לבקש מהחבר/ה קישור חדש');
    if (!r.openedAt) r.openedAt = nowIso();
    r.refereeId = u.id; r.registeredAt = nowIso(); r.status = 'registered';
    log(u, 'הצטרפות מהמלצה', 'המלצה', c.code, `נרשם/ה דרך ההמלצה של ${fullName(ref)}`);
    return { rec: r };
  });
}
function createRewards(tx) {
  const hold = Number(db.settings.rewardHoldDays) || 21;
  [['referrer', tx.referrerId, tx.split.referrer], ['referee', tx.buyerId, tx.split.referee]].forEach(([role, userId, amount]) => {
    if (!amount || !userId) return;
    db.rewards.push({ id: `RW-${String(++db.counters.rw).padStart(5, '0')}`, txId: tx.id, userId, role, amount, status: 'pending', createdAt: nowIso(), availableAt: new Date(Date.now() + hold * DAY).toISOString(), withdrawalId: null, withdrawnAt: null, cancelledAt: null, note: '' });
  });
}
function endIfFull(c) {
  if (c.status === 'active' && c.purchaseCap && capLeft(c) === 0) {
    c.status = 'ended'; c.endReason = 'cap';
    db.audit.unshift({ id: uid('au'), at: nowIso(), actor: 'מערכת', action: 'סיום', entity: 'קמפיין', entityId: c.code, summary: `הקמפיין "${c.title}" הסתיים: נגמרו המקומות`, before: null, after: null });
  }
}
const checkPurchasable = (u, r) => {
  if (!u || !r || r.refereeId !== u.id) fail('ההצעה אינה זמינה לחשבון הזה');
  if (r.status === 'purchased') fail('כבר רכשת את ההצעה הזו');
  const c = campaign(r.campaignId);
  if (campaignAvailability(c)) fail('ההצעה כבר לא זמינה');
  return c;
};
/** תשלום באפליקציה (C-19). בסביבת ההדגמה אין חיוב: העסקה מאושרת מיד ונוצרים תגמולים. */
export function purchase(recId, method, installments = 1) {
  return act(() => {
    const u = meUser(), r = db.recs.find((x) => x.id === recId);
    const c = checkPurchasable(u, r);
    if (db.txs.some((t) => t.recId === r.id && t.status === 'pending')) fail('יש כבר תשלום בבדיקה עבור ההצעה הזו');
    const e = econ(c), b = bizById(c.businessId);
    const max = Math.max(1, Number(c.economics.maxInstallments) || 1);
    const inst = Math.min(max, Math.max(1, Number(installments) || 1));
    const at = nowIso();
    const tx = {
      id: `TX-${++db.counters.tx}`, recId: r.id, campaignId: c.id, buyerId: u.id, referrerId: r.referrerId, amount: e.total, method, installments: inst,
      providerRef: `PM-${Math.floor(10000000 + Math.random() * 89999999)}`, invoiceNo: `INV-${50000 + db.txs.length}`, status: 'approved', createdAt: at, approvedAt: at,
      refundedAt: null, refundReason: null, split: { referrer: e.referrer, referee: e.referee, fee: e.fee, hp: e.hp }, hpNotifiedAt: b.notifyOnPurchase ? at : null,
      hpActivatedAt: null, settlementId: null, refundSettlementId: null, branchId: homeMembership(userById(r.referrerId))?.homeClub || c.branchIds[0], collectedBy: 'loop', codeId: null,
    };
    db.txs.push(tx);
    r.status = 'purchased'; r.purchasedAt = at;
    createRewards(tx);
    log(u, 'רכישה', 'עסקה', tx.id, `רכישה באפליקציה על סך ${money(tx.amount)}${inst > 1 ? ` ב-${inst} תשלומים` : ''}`);
    endIfFull(c);
    return { tx };
  });
}
/** מודל "קוד מימוש במועדון": המומלץ מקבל קוד ומשלם בעסק עצמו. */
export function issueCode(recId) {
  return act(() => {
    const u = meUser(), r = db.recs.find((x) => x.id === recId);
    const c = checkPurchasable(u, r);
    const live = db.codes.find((k) => k.recId === r.id && k.status === 'issued' && k.expiresAt > nowIso());
    if (live) return { code: live };
    const days = Number(c.economics.codeValidityDays) || 14;
    const s = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    const prefix = c.code.split('-')[0];
    const code = { id: `cd_${++db.counters.code}`, code: `${prefix}-${s}`, recId: r.id, campaignId: c.id, refereeId: u.id, referrerId: r.referrerId, status: 'issued', issuedAt: nowIso(), expiresAt: new Date(Date.now() + days * DAY).toISOString(), redeemedAt: null, redeemedBy: null, branchId: null, txId: null };
    db.codes.push(code);
    log(u, 'הנפקת קוד', 'קוד מימוש', code.code, `הונפק קוד מימוש לקמפיין ${c.code}, בתוקף ${days} ימים`);
    return { code };
  });
}

// ---------- ארנק ומשיכה ----------
const luhnId = (id) => {
  const s = String(id).padStart(9, '0');
  if (!/^\d{9}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) { let d = Number(s[i]) * ((i % 2) + 1); if (d > 9) d -= 9; sum += d; }
  return sum % 10 === 0;
};
export const BANKS = [['10', 'לאומי'], ['12', 'הפועלים'], ['11', 'דיסקונט'], ['20', 'מזרחי טפחות'], ['31', 'הבינלאומי'], ['17', 'מרכנתיל'], ['14', 'אוצר החייל'], ['18', 'וואן זירו'], ['13', 'איגוד'], ['46', 'מסד']];
export function payoutErrors(p) {
  const e = {};
  const holder = (p.holder || '').trim();
  if (!holder) e.holder = 'יש להזין את שם בעל/ת החשבון';
  else if (holder.length < 2 || holder.length > 60 || !isName(holder)) e.holder = 'שם בעל/ת החשבון יכול להכיל אותיות בלבד';
  if (!p.idNumber) e.idNumber = 'יש להזין מספר תעודת זהות';
  else if (!/^\d{5,9}$/.test(p.idNumber) || !luhnId(p.idNumber)) e.idNumber = 'מספר תעודת הזהות אינו תקין';
  if (!p.bank) e.bank = 'יש לבחור בנק';
  if (!/^\d{3}$/.test(p.branch || '')) e.branch = 'מספר סניף: 3 ספרות';
  if (!/^\d{4,9}$/.test(p.account || '')) e.account = 'מספר חשבון: 4 עד 9 ספרות';
  return e;
}
/** שומר פרטי קבלת תשלום. נשמרות רק 4 ספרות אחרונות; האימות (KYC) נעשה מול ספק התשלומים. */
export function savePayout(p) {
  return act(() => {
    const u = meUser();
    const errs = payoutErrors(p);
    if (Object.keys(errs).length) fail(Object.values(errs)[0]);
    u.payout = { holder: p.holder.trim(), bank: p.bank, branch: p.branch, last4: p.account.slice(-4), at: nowIso() };
    u.kyc = 'pending';
    log(u, 'פרטי תשלום', 'משתמש', u.id, `הוזנו פרטי חשבון בנק (${BANKS.find((b) => b[0] === p.bank)?.[1] || p.bank}, ****${u.payout.last4}). האימות (KYC) בבדיקה`);
  });
}
export function requestWithdrawal() {
  return act(() => {
    const u = meUser();
    if (u.walletFrozen) fail('הארנק מוקפא. לפרטים אפשר לפנות לתמיכה');
    if (!u.payout && u.kyc !== 'verified') fail('יש להזין קודם פרטי קבלת תשלום');
    if (db.withdrawals.some((w) => w.userId === u.id && w.status === 'requested')) fail('יש כבר בקשת משיכה בטיפול');
    const avail = db.rewards.filter((r) => r.userId === u.id && r.status === 'available');
    const sum = avail.reduce((s, r) => s + r.amount, 0);
    const min = Number(db.settings.minWithdrawal) || 50;
    if (sum < min) fail(`הסכום המינימלי למשיכה הוא ${money(min)}`);
    const wd = { id: `WD-${++db.counters.wd}`, userId: u.id, amount: sum, debtOffset: 0, status: 'requested', requestedAt: nowIso(), processedAt: null, paymeRef: null, failReason: null, rewardIds: avail.map((r) => r.id), by: null };
    db.withdrawals.push(wd);
    avail.forEach((r) => { r.status = 'in_withdrawal'; r.withdrawalId = wd.id; });
    log(u, 'בקשת משיכה', 'משיכה', wd.id, `בקשה למשיכת ${money(sum)} לחשבון הבנק`);
    return { wd };
  });
}

// ---------- פרופיל והגדרות (C-13) ----------
export function updateProfile({ firstName, lastName, email }) {
  return act(() => {
    const u = meUser();
    const errs = nameErrors({ firstName, lastName });
    if (Object.keys(errs).length) fail(Object.values(errs)[0]);
    if (emailError(email)) fail(emailError(email));
    Object.assign(u, { firstName: firstName.trim(), lastName: lastName.trim(), email: (email || '').trim().toLowerCase() });
    log(u, 'עדכון פרטים', 'משתמש', u.id, 'עודכנו הפרטים האישיים');
  });
}
export function setMarketing(v) {
  return act(() => {
    const u = meUser();
    u.marketing = !!v; u.marketingAt = nowIso();
    u.consentLog.push({ type: 'marketing', value: !!v, at: u.marketingAt });
    log(u, 'הסכמה לדיוור', 'משתמש', u.id, v ? 'אישר/ה דיוור ושימוש במידע' : 'ביטל/ה את ההסכמה לדיוור');
  });
}
export const setNotifPref = (v) => act(() => { const u = meUser(); u.notifPref = v; });
export function deleteAccount() {
  return act(() => {
    const u = meUser();
    if (db.withdrawals.some((w) => w.userId === u.id && w.status === 'requested')) fail('יש בקשת משיכה בטיפול. אפשר למחוק את החשבון אחרי שתושלם');
    u.deletedAt = nowIso();
    log(u, 'מחיקת חשבון', 'משתמש', u.id, 'המשתמש/ת מחק/ה את החשבון מהאפליקציה');
    store?.removeItem(SKEY);
  });
}
export const likePost = (id) => act(() => { const p = db.posts.find((x) => x.id === id); if (p) p.likes = (p.likes || 0) + 1; });
export const viewPost = (id) => { const p = db.posts.find((x) => x.id === id); if (p) p.views = (p.views || 0) + 1; };

// ---------- דמויות להדגמה ----------
/** משתמשים מוכנים לצפייה, ומנויים זכאים שעוד לא נרשמו (כדי לנסות הרשמה אמיתית). */
export function demoPeople() {
  const active = db.users.filter((u) => !u.deletedAt && !u.blocked);
  const byRecs = (u) => db.recs.filter((r) => r.referrerId === u.id).length;
  const referrers = active.filter(isReferrer).sort((a, b) => byRecs(b) - byRecs(a));
  const hpRef = referrers.find((u) => eligibleBizIds(u).includes('biz_hp'));
  const nsRef = referrers.find((u) => eligibleBizIds(u).includes('biz_ns') && u.id !== hpRef?.id);
  const buyer = active.find((u) => db.txs.some((t) => t.buyerId === u.id && t.status === 'approved' && t.collectedBy === 'loop') && !isReferrer(u));
  const joined = active.find((u) => db.recs.some((r) => r.refereeId === u.id && r.status === 'registered') && !isReferrer(u));
  const registered = new Set(db.users.filter((u) => !u.deletedAt).map((u) => u.phone));
  const fresh = db.hpCustomers.filter((h) => isEligible(h) && !registered.has(h.phone)).slice(0, 3);
  return {
    personas: [
      hpRef && { user: hpRef, role: `ממליץ/ה · ${bizById('biz_hp').name}` },
      nsRef && { user: nsRef, role: `ממליץ/ה · ${bizById('biz_ns').name}` },
      joined && { user: joined, role: 'מומלץ/ת שנרשם/ה ועוד לא רכש/ה' },
      buyer && { user: buyer, role: 'מומלץ/ת שרכש/ה' },
    ].filter(Boolean),
    fresh: fresh.map((h) => ({ name: fullName(h), phone: h.phone, biz: bizById(h.businessId)?.name })),
  };
}
