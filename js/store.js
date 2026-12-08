// שכבת הנתונים של הבקאופיס. כרגע: זיכרון + localStorage.
// כל שינוי עובר דרך פעולה מיוצאת (action). בחיבור ל-API מחליפים את גוף הפעולות בקריאות לשרת,
// והמסכים לא משתנים. השרת יהיה מקור האמת לכסף, לזכאות ולמצבים; כאן זו הדמיה של אותם חוקים.
import { useState, useEffect } from './lib.js';
import { buildSeed, SCHEMA } from './seed.js';
import {
  nowIso, todayYmd, DAY, uid, calcEcon, campaignEnd, campaignErrors, econErrors, emptyCampaign, emptyEconomics,
  roleCan, normalizePhone, fullName, money, CAMPAIGN_STATUS, isBizRole, BIZ_ROLES, isEmail, pct,
} from './logic.js';

const KEY = 'loop-admin-db';
export let db = load();
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d.schema === SCHEMA) return migrate(d);
    }
  } catch (e) { /* נתונים פגומים: נבנה מחדש */ }
  return buildSeed();
}
// עדכונים קטנים לנתונים קיימים בלי לאפס את ההדגמה
function migrate(d) {
  const avi = d.admins?.find((a) => a.email === 'avi@loop.app');
  const amit = d.admins?.find((a) => a.email === 'amit@loop.app');
  let changed = false;
  if (avi && avi.role !== 'editor') { avi.role = 'editor'; avi.canEditEconomics = false; changed = true; }
  if (amit && amit.role !== 'finance') { amit.role = 'finance'; amit.canEditEconomics = true; changed = true; }
  const yonatan = d.admins?.findIndex((a) => a.email === 'yonatan@loop.app');
  if (yonatan >= 0) { if (d.session?.adminId === d.admins[yonatan].id) d.session = null; d.admins.splice(yonatan, 1); changed = true; }
  // סדר: אבי לפני עמית
  const ia = d.admins?.indexOf(avi), ib = d.admins?.indexOf(amit);
  if (avi && amit && ib < ia) { d.admins.splice(ia, 1); d.admins.splice(ib, 0, avi); changed = true; }
  if (changed) try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* לא חובה */ }
  return d;
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('שמירה מקומית נכשלה', e); }
}
export function commit() {
  persist();
  subs.forEach((f) => f());
}
// סנכרון בין לשוניות: הבקאופיס ואפליקציית המשתמש חולקים את אותו מאגר, ושינוי באחד מופיע מיד בשני.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { const d = JSON.parse(e.newValue); if (d.schema === SCHEMA) { db = migrate(d); subs.forEach((f) => f()); } } catch (err) { /* מתעלמים מערך פגום */ }
});
export function useDb() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((x) => x + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return db;
}
export function resetDemo() {
  const theme = db.theme, session = db.session;
  db = buildSeed();
  db.theme = theme; db.session = session;
  tick(true);
  commit();
}

// ---------- משתמש מחובר והרשאות ----------
export const me = () => (db.session ? db.admins.find((a) => a.id === db.session.adminId) : null);
export const can = (cap) => roleCan(me(), cap);
class ActionError extends Error {}
const fail = (msg) => { throw new ActionError(msg); };
const need = (cap, msg = 'אין לך הרשאה לבצע את הפעולה') => { if (!can(cap)) fail(msg); };
function log(action, entity, entityId, summary, before = null, after = null, actor) {
  db.audit.unshift({ id: uid('au'), at: nowIso(), actor: actor || me()?.name || 'מערכת', action, entity, entityId, summary, before, after });
  if (db.audit.length > 600) db.audit.length = 600;
}
/** מריץ פעולה, שומר ומחזיר {ok} או {error}. כך כל המסכים מטפלים בשגיאות באותה צורה. */
function run(fn) {
  try {
    const res = fn();
    commit();
    return { ok: true, ...(res || {}) };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message, errors: e.errors || null };
    console.error(e);
    return { ok: false, error: 'אירעה שגיאה. נסה/י שוב' };
  }
}

// ---------- שאילתות ----------
/** העסק שבהקשרו עובדים. משתמש של עסק נעול לעסק שלו; צוות LOOP בוחר עסק. */
export const bid = () => { const a = me(); return a && isBizRole(a.role) ? a.businessId : db.businessId; };
export const business = () => db.businesses.find((b) => b.id === bid()) || db.businesses[0];
const myBranch = () => { const a = me(); return a && a.role === 'biz_branch' ? a.branchId : null; };
const campIds = () => new Set(db.campaigns.filter((c) => c.businessId === bid()).map((c) => c.id));
/** תצוגת הנתונים של העסק הנוכחי (ושל הסניף, למנהל סניף). המסכים קוראים מכאן ולא מ-db ישירות. */
export const scope = {
  get campaigns() { const b = bid(), br = myBranch(); return db.campaigns.filter((c) => c.businessId === b && (!br || c.branchIds.includes(br) || c.status === 'draft')); },
  get hpCustomers() { const b = bid(), br = myBranch(); return db.hpCustomers.filter((h) => h.businessId === b && (!br || h.homeClub === br)); },
  get recs() { const ids = campIds(), br = myBranch(); return db.recs.filter((r) => ids.has(r.campaignId) && (!br || hpOfUser(userById(r.referrerId))?.homeClub === br)); },
  get txs() { const ids = campIds(), br = myBranch(); return db.txs.filter((t) => ids.has(t.campaignId) && (!br || t.branchId === br)); },
  get rewards() { const ids = new Set(scope.txs.map((t) => t.id)); return db.rewards.filter((r) => ids.has(r.txId)); },
  get codes() { const ids = campIds(), br = myBranch(); return db.codes.filter((c) => ids.has(c.campaignId) && (!br || !c.branchId || c.branchId === br)); },
  get users() { const phones = new Set(scope.hpCustomers.map((h) => h.phone)); const inRecs = new Set(); scope.recs.forEach((r) => { inRecs.add(r.referrerId); if (r.refereeId) inRecs.add(r.refereeId); }); return db.users.filter((u) => phones.has(u.phone) || inRecs.has(u.id)); },
  get imports() { const b = bid(); return db.imports.filter((i) => i.businessId === b); },
  get settlements() { const b = bid(); return db.settlements.filter((x) => x.businessId === b); },
  get reports() { const b = bid(); return db.reports.filter((x) => (x.businessId || 'biz_hp') === b); },
  get pushes() { const ids = campIds(); return db.pushes.filter((x) => ids.has(x.campaignId)); },
};
export const branchName = (id) => business().branches.find((b) => b.id === id)?.name || '—';
export const userById = (id) => db.users.find((u) => u.id === id);
export const hpById = (id) => db.hpCustomers.find((h) => h.id === id);
export const campaignById = (id) => db.campaigns.find((c) => c.id === id);
export const hpOfUser = (u) => { if (!u) return null; const b = bid(); return db.hpCustomers.find((h) => h.phone === u.phone && h.businessId === b) || null; };
export const isEligibleHp = (h) => !!h && h.membershipStatus === 'active' && !!h.pilotGroup;
export const isReferrer = (u) => isEligibleHp(hpOfUser(u));
export function userRoles(u) {
  if (!u) return [];
  const roles = [];
  if (isReferrer(u) || db.recs.some((r) => r.referrerId === u.id)) roles.push('referrer');
  if (db.recs.some((r) => r.refereeId === u.id)) roles.push('referee');
  return roles;
}
export function campaignStats(c) {
  const recs = db.recs.filter((r) => r.campaignId === c.id);
  const txs = db.txs.filter((t) => t.campaignId === c.id);
  const approved = txs.filter((t) => t.status === 'approved');
  const st = (s) => recs.filter((r) => ['sent', 'opened', 'registered', 'purchased'].indexOf(r.status) >= ['sent', 'opened', 'registered', 'purchased'].indexOf(s)).length;
  return {
    exposures: (c.exposures || 0) + (c.qrScans || 0), sent: recs.length, opened: st('opened'), registered: st('registered'), purchased: approved.length,
    revenue: approved.reduce((s, t) => s + t.amount, 0), referrers: new Set(recs.map((r) => r.referrerId)).size,
    openRecs: recs.filter((r) => r.status !== 'purchased').length, left: c.purchaseCap ? Math.max(0, c.purchaseCap - approved.length) : null,
  };
}
export function wallet(userId) {
  const w = { pending: 0, available: 0, in_withdrawal: 0, withdrawn: 0, debt: 0, cancelled: 0 };
  db.rewards.forEach((r) => { if (r.userId === userId) w[r.status] += r.amount; });
  return w;
}
/** רשימה מאוחדת: כל שורות מאגר העסק, ועוד משתמשי LOOP שאינם במאגר (מומלצים). */
export function people() {
  const byPhone = new Map(db.users.map((u) => [u.phone, u]));
  const buyers = new Set(scope.txs.filter((t) => t.status === 'approved').map((t) => t.buyerId));
  const base = scope.hpCustomers;
  const out = base.map((hp) => {
    const user = byPhone.get(hp.phone) || null;
    return { key: `h:${hp.id}`, hp, user, name: fullName(user || hp), phone: hp.phone, purchased: !!user && buyers.has(user.id) };
  });
  const hpPhones = new Set(base.map((h) => h.phone));
  scope.users.forEach((u) => { if (!hpPhones.has(u.phone)) out.push({ key: `u:${u.id}`, hp: null, user: u, name: fullName(u), phone: u.phone, purchased: buyers.has(u.id) }); });
  return out;
}
export function personByKey(key) {
  const [kind, id] = [key.slice(0, 1), key.slice(2)];
  if (kind === 'h') { const hp = db.hpCustomers.find((h) => h.id === id && h.businessId === bid()); return hp ? { key, hp, user: db.users.find((u) => u.phone === hp.phone) || null } : null; }
  const user = userById(id);
  if (!user) return null;
  const hp = hpOfUser(user);
  return { key: hp ? `h:${hp.id}` : key, hp, user };
}
export const profileKey = (u) => { const hp = hpOfUser(u); return hp ? `h:${hp.id}` : `u:${u.id}`; };
export function attention() {
  return {
    withdrawals: db.withdrawals.filter((w) => w.status === 'requested' || w.status === 'failed').length,
    pendingTx: scope.txs.filter((t) => t.status === 'pending').length,
    activation: scope.txs.filter((t) => t.status === 'approved' && !t.hpActivatedAt).length,
    blocked: scope.users.filter((u) => u.blocked).length,
    codes: scope.codes.filter((c) => c.status === 'issued').length,
  };
}

// ---------- תהליכי רקע (בשרת: Cron) ----------
export function tick(silent) {
  let changed = false;
  const today = todayYmd(), now = nowIso();
  db.campaigns.forEach((c) => {
    if (c.status === 'scheduled' && c.startDate && c.startDate <= today) { c.status = 'active'; changed = true; log('הפעלה', 'קמפיין', c.code, `הקמפיין "${c.title}" עלה לאוויר בתאריך ההתחלה`, null, null, 'מערכת'); }
    const end = campaignEnd(c);
    if ((c.status === 'active' || c.status === 'paused') && end && end < today) { const wasActive = c.status === 'active'; c.status = 'ended'; c.endReason = 'date'; changed = true; log('סיום', 'קמפיין', c.code, `הקמפיין "${c.title}" הסתיים: הגיע תאריך הסיום`, null, null, 'מערכת'); if (wasActive) rollMonthly(c); }
    if (c.status === 'active' && c.purchaseCap && campaignStats(c).left === 0) { c.status = 'ended'; c.endReason = 'cap'; changed = true; log('סיום', 'קמפיין', c.code, `הקמפיין "${c.title}" הסתיים: נגמרו המקומות`, null, null, 'מערכת'); }
  });
  db.rewards.forEach((r) => { if (r.status === 'pending' && r.availableAt <= now) { r.status = 'available'; changed = true; } });
  if (runAutomations()) changed = true;
  if (db.session && db.session.expiresAt < now) { db.session = null; changed = true; }
  if (changed && !silent) commit(); else if (changed) persist();
}

// ---------- כניסה ----------
export function login(email, password) {
  const em = String(email).trim().toLowerCase();
  const a = db.admins.find((x) => x.email.toLowerCase() === em);
  const generic = { ok: false, error: 'אימייל או סיסמה שגויים' };
  if (!a || !a.active) return generic;
  if (a.lockedUntil && a.lockedUntil > nowIso()) return { ok: false, error: 'החשבון ננעל זמנית. נסה/י שוב מאוחר יותר' };
  if (a.password !== password) {
    a.failed = (a.failed || 0) + 1;
    if (a.failed >= 5) { a.lockedUntil = new Date(Date.now() + 15 * 60000).toISOString(); a.failed = 0; log('נעילה', 'צוות', a.email, 'החשבון ננעל ל-15 דקות אחרי 5 ניסיונות כניסה כושלים', null, null, 'מערכת'); commit(); return { ok: false, error: 'החשבון ננעל זמנית. נסה/י שוב מאוחר יותר' }; }
    persist();
    return generic;
  }
  a.failed = 0; a.lockedUntil = null;
  if (a.twoFactor) { persist(); return { ok: true, need2fa: true, adminId: a.id }; }
  return openSession(a);
}
export function verify2fa(adminId, code) {
  const a = db.admins.find((x) => x.id === adminId);
  if (!a || code !== '123456') return { ok: false, error: 'הקוד שגוי, נסה/י שוב' };
  return openSession(a);
}
function openSession(a) {
  a.lastLogin = nowIso();
  db.session = { adminId: a.id, expiresAt: new Date(Date.now() + db.settings.sessionHours * 3600000).toISOString() };
  commit();
  return { ok: true };
}
export function logout() { db.session = null; commit(); }
export function setTheme(t) { db.theme = t; commit(); }

// ---------- קמפיינים ----------
const otherCodes = (id) => db.campaigns.filter((c) => c.id !== id).map((c) => c.code.toUpperCase());
export const nextCampaignCode = () => {
  const max = db.campaigns.reduce((m, c) => Math.max(m, Number((c.code.match(/(\d+)$/) || [])[1]) || 0), 0);
  return `CMP-${String(max + 1).padStart(4, '0')}`;
};
export function saveCampaign(draft, { activate } = {}) {
  return run(() => {
    need('campaign.edit');
    const isNew = !draft.id;
    const existing = isNew ? null : campaignById(draft.id);
    const data = { ...draft, code: (draft.code || '').trim().toUpperCase(), title: (draft.title || '').trim(), purchaseCap: draft.purchaseCap === '' || draft.purchaseCap == null ? '' : Number(draft.purchaseCap) };
    if (data.dateMode === 'single') data.endDate = data.startDate;
    data.economics = existing ? existing.economics : data.economics || emptyEconomics();
    // קמפיין שכבר באוויר (פעיל או מתוזמן) חייב להישאר שלם, ולכן גם שמירה רגילה בודקת את כל שדות החובה.
    const live = !!existing && ['active', 'scheduled'].includes(existing.status);
    const strict = !!activate || live;
    const errors = campaignErrors(data, { strict, existingCodes: otherCodes(draft.id), isNew });
    if (live && errors.endDate === 'תאריך הסיום כבר עבר') delete errors.endDate;
    if (existing?.activatedAt && data.code !== existing.code) errors.code = 'אי אפשר לשנות קוד של קמפיין שכבר הופעל';
    if (activate) need('campaign.status');
    if (Object.keys(errors).length) { const e = new ActionError(strict ? 'יש לתקן את השדות המסומנים' : Object.values(errors)[0]); e.errors = errors; throw e; }
    const c = existing || { ...emptyCampaign(data.businessId), id: uid('cmp'), createdAt: nowIso() };
    const keys = ['businessId', 'code', 'title', 'description', 'image', 'terms', 'redemptionInfo', 'shareMessage', 'dateMode', 'startDate', 'endDate', 'redeemUntil', 'branchIds', 'purchaseCap', 'recurrence'];
    if (!data.recurrence) data.recurrence = existing?.recurrence || 'none';
    keys.forEach((k) => (c[k] = data[k]));
    c.updatedAt = nowIso();
    if (isNew) db.campaigns.unshift(c);
    log(isNew ? 'יצירה' : 'עריכה', 'קמפיין', c.code, `${isNew ? 'נוצר' : 'עודכן'} הקמפיין "${c.title || 'ללא כותרת'}"`);
    if (activate && c.status !== 'active' && c.status !== 'scheduled') applyStatus(c, 'active');
    return { id: c.id, status: c.status };
  }, true);
}
function applyStatus(c, target) {
  const from = c.status;
  let to = target;
  if (target === 'active') {
    const missing = Object.keys(campaignErrors(c, { strict: true }));
    if (missing.length) fail('לא ניתן להפעיל: חסרים פרטים בקמפיין');
    if (c.purchaseCap && campaignStats(c).left === 0) fail('לא ניתן להפעיל: נגמרו המקומות בקמפיין');
    to = c.startDate > todayYmd() ? 'scheduled' : 'active';
    if (!c.activatedAt) c.activatedAt = nowIso();
    c.endReason = null;
  }
  if (target === 'ended') c.endReason = 'manual';
  if (target === 'paused' && from === 'ended') c.endReason = null;
  c.status = to;
  c.updatedAt = nowIso();
  const verb = { active: 'הופעל', scheduled: 'תוזמן להפעלה', paused: from === 'ended' ? 'שוחזר (במצב מושהה)' : 'הושהה', ended: 'הסתיים ידנית' }[to];
  log({ active: 'הפעלה', scheduled: 'תזמון', paused: from === 'ended' ? 'שחזור' : 'השהיה', ended: 'סיום' }[to], 'קמפיין', c.code, `הקמפיין "${c.title}" ${verb}`, { status: CAMPAIGN_STATUS[from].label }, { status: CAMPAIGN_STATUS[to].label });
}
/** מעברי מצב: טיוטה/מושהה → פעיל (או מתוזמן), פעיל/מתוזמן → מושהה, כל מצב חי → הסתיים, הסתיים → שחזור למושהה. */
export function setCampaignStatus(id, target) {
  return run(() => {
    need('campaign.status');
    const c = campaignById(id);
    if (!c) fail('הקמפיין לא נמצא');
    const allowed = { draft: ['active'], scheduled: ['paused', 'ended'], active: ['paused', 'ended'], paused: ['active', 'ended'], ended: ['paused'] }[c.status] || [];
    if (!allowed.includes(target)) fail('המעבר אינו אפשרי במצב הנוכחי של הקמפיין');
    if (target === 'paused' && c.status === 'ended') {
      if (campaignEnd(c) && campaignEnd(c) < todayYmd()) fail('לא ניתן לשחזר: תאריך הסיום עבר. יש לעדכן את התאריכים בעריכה');
    }
    applyStatus(c, target);
    return { status: c.status };
  });
}
export function duplicateCampaign(id) {
  return run(() => {
    need('campaign.edit');
    const src = campaignById(id);
    const c = { ...JSON.parse(JSON.stringify(src)), id: uid('cmp'), code: nextCampaignCode(), title: `${src.title} (עותק)`, status: 'draft', endReason: null, exposures: 0, qrScans: 0, startDate: '', endDate: '', redeemUntil: '', createdAt: nowIso(), updatedAt: nowIso(), activatedAt: null, econHistory: [] };
    c.economics = { ...c.economics, version: c.economics.version ? 1 : 0 };
    db.campaigns.unshift(c);
    log('שכפול', 'קמפיין', c.code, `נוצר עותק של "${src.title}"`);
    return { id: c.id };
  });
}
export function saveEconomics(id, econ) {
  return run(() => {
    need('economics.edit', 'אין לך הרשאה לשנות הגדרות כלכליות');
    const c = campaignById(id);
    const errors = econErrors(econ);
    if (Object.keys(errors).length) { const e = new ActionError('יש לתקן את השדות המסומנים'); e.errors = errors; throw e; }
    const clean = {
      basePrice: Number(econ.basePrice), maxInstallments: Number(econ.maxInstallments), terms: econ.terms || '',
      addons: econ.addons.map((a) => ({ id: a.id || uid('ad'), name: a.name.trim(), free: !!a.free, price: a.free ? 0 : Number(a.price) })),
      referrerReward: { type: econ.referrerReward.type, value: Number(econ.referrerReward.value) },
      refereeReward: { type: econ.refereeReward.type, value: Number(econ.refereeReward.value) },
      loopFee: { type: econ.loopFee.type, value: Number(econ.loopFee.value) },
      paymentModel: econ.paymentModel === 'code' ? 'code' : 'online', codeValidityDays: Number(econ.codeValidityDays) || 30,
      recurring: { enabled: !!econ.recurring?.enabled, months: Number(econ.recurring?.months) || 12 },
    };
    const prev = c.economics;
    if (prev.version) c.econHistory = [{ ...prev }, ...(c.econHistory || [])];
    c.economics = { ...clean, version: (prev.version || 0) + 1, updatedAt: nowIso(), updatedBy: me().name };
    c.updatedAt = nowIso();
    const sum = (e) => { const x = calcEcon(e); return { מחיר: money(x.total), ממליץ: money(x.referrer), מומלץ: money(x.referee), 'עמלת LOOP': money(x.fee), 'חלק העסק': money(x.hp) }; };
    log('הגדרות כלכליות', 'קמפיין', c.code, `נשמרו הגדרות כלכליות (גרסה ${c.economics.version})`, prev.version ? sum(prev) : null, sum(c.economics));
    return { version: c.economics.version };
  });
}
export function sendPush(campaignId, text) {
  return run(() => {
    need('push.send');
    const c = campaignById(campaignId);
    const t = (text || '').trim();
    if (!t) fail('יש להזין נוסח הודעה');
    if (t.length > 120) fail('הנוסח ארוך מדי (עד 120 תווים)');
    if (c.status !== 'active') fail('לא ניתן לשלוח לקמפיין לא פעיל');
    const targets = db.users.filter((u) => !u.deletedAt && !u.blocked && isReferrer(u) && c.branchIds.includes(hpOfUser(u).homeClub));
    const delivered = targets.filter((u) => u.notifPref === 'all').length;
    db.pushes.unshift({ id: uid('push'), campaignId, text: t, sentAt: nowIso(), by: me().name, recipients: targets.length, delivered });
    log('שליחת Push', 'קמפיין', c.code, `נשלח Push ל-${targets.length} ממליצים (${delivered} עם התראות פעילות)`);
    return { recipients: targets.length, delivered };
  });
}
export const pushAudience = (c) => {
  const targets = db.users.filter((u) => !u.deletedAt && !u.blocked && isReferrer(u) && c.branchIds.includes(hpOfUser(u).homeClub));
  return { total: targets.length, enabled: targets.filter((u) => u.notifPref === 'all').length };
};

// ---------- ייבוא לקוחות ----------
export function runImport(validRows, meta) {
  return run(() => {
    need('import');
    const before = new Map(db.users.map((u) => [u.id, isReferrer(u)]));
    const importId = uid('imp');
    let created = 0, updated = 0;
    validRows.forEach(({ rec }) => {
      const data = { firstName: rec.firstName, lastName: rec.lastName, phone: rec.phone, email: rec.email, gender: rec.gender, birthYear: rec.birthYear, address: rec.address, customerStatus: rec.customerStatus, membershipStatus: rec.membershipStatus, homeClub: rec.homeClub, pilotGroup: rec.pilotGroup, importedAt: nowIso(), importId };
      const ex = db.hpCustomers.find((h) => h.id === rec.hpId && h.businessId === bid());
      if (ex) { Object.assign(ex, data); updated++; } else { db.hpCustomers.push({ id: rec.hpId, businessId: bid(), ...data }); created++; }
    });
    let rematched = 0, gained = 0, lost = 0;
    db.users.forEach((u) => {
      const hp = hpOfUser(u);
      if (hp) u.hpId = hp.id;
      const now = isEligibleHp(hp), was = before.get(u.id);
      if (now !== was) { rematched++; if (now) gained++; else lost++; }
    });
    const batch = { id: importId, businessId: bid(), fileName: meta.fileName, at: nowIso(), by: me().name, total: meta.total, valid: validRows.length, errors: meta.errors, duplicates: meta.duplicates, created, updated, rematched };
    db.imports.unshift(batch);
    log('ייבוא', 'מאגר לקוחות', importId, `יובאו ${validRows.length} שורות תקינות מהקובץ ${meta.fileName} (${created} חדשות, ${updated} עודכנו)`);
    return { created, updated, rematched, gained, lost };
  });
}

// ---------- משתמשים ----------
export function releaseBlock(userId) {
  return run(() => {
    need('users.manage');
    const u = userById(userId);
    if (!u?.blocked) fail('המשתמש אינו חסום');
    u.blocked = null;
    log('שחרור חסימה', 'משתמש', u.id, `שוחררה החסימה של ${fullName(u)}`);
  });
}
export function blockUser(userId, reason) {
  return run(() => {
    need('users.manage');
    const u = userById(userId);
    if (!reason?.trim()) fail('יש להזין סיבה');
    u.blocked = { at: nowIso(), reason: reason.trim(), by: me().name };
    log('חסימה', 'משתמש', u.id, `${fullName(u)} נחסם/ה: ${reason.trim()}`);
  });
}
export function setWalletFrozen(userId, frozen, reason) {
  return run(() => {
    need('finance.manage');
    const u = userById(userId);
    if (frozen && !reason?.trim()) fail('יש להזין סיבה להקפאה');
    u.walletFrozen = frozen ? { at: nowIso(), reason: reason.trim(), by: me().name } : null;
    log(frozen ? 'הקפאת ארנק' : 'שחרור ארנק', 'משתמש', u.id, frozen ? `הארנק של ${fullName(u)} הוקפא: ${reason.trim()}` : `הארנק של ${fullName(u)} שוחרר`);
  });
}
export function setKyc(userId, status) {
  return run(() => {
    need('finance.manage');
    const u = userById(userId);
    const prev = u.kyc;
    u.kyc = status;
    log('עדכון KYC', 'משתמש', u.id, `סטטוס ה-KYC של ${fullName(u)} עודכן ידנית`, { kyc: prev }, { kyc: status });
  });
}

// ---------- עסקאות ----------
function createRewards(tx) {
  const hold = db.settings.rewardHoldDays;
  [['referrer', tx.referrerId, tx.split.referrer], ['referee', tx.buyerId, tx.split.referee]].forEach(([role, userId, amount]) => {
    if (!amount || !userId) return;
    db.rewards.push({ id: `RW-${String(++db.counters.rw).padStart(5, '0')}`, txId: tx.id, userId, role, amount, status: 'pending', createdAt: nowIso(), availableAt: new Date(Date.now() + hold * DAY).toISOString(), withdrawalId: null, withdrawnAt: null, cancelledAt: null, note: '' });
  });
}
function reverseRewards(tx, note) {
  let cancelled = 0, debt = 0;
  db.rewards.filter((r) => r.txId === tx.id).forEach((r) => {
    if (r.status === 'cancelled' || r.status === 'debt') return;
    if (r.status === 'withdrawn') { r.status = 'debt'; r.note = `${note} לאחר משיכה`; debt += r.amount; }
    else {
      if (r.status === 'in_withdrawal') {
        const wd = db.withdrawals.find((w) => w.id === r.withdrawalId);
        if (wd) { wd.rewardIds = wd.rewardIds.filter((x) => x !== r.id); wd.amount -= r.amount; if (!wd.rewardIds.length) { wd.status = 'rejected'; wd.processedAt = nowIso(); wd.failReason = 'כל התגמולים בבקשה בוטלו'; } }
        r.withdrawalId = null;
      }
      r.status = 'cancelled'; r.note = note; cancelled += r.amount;
    }
    r.cancelledAt = nowIso();
  });
  return { cancelled, debt };
}
export function refundTx(txId, reason, kind = 'refunded') {
  return run(() => {
    need('finance.manage');
    const tx = db.txs.find((t) => t.id === txId);
    if (tx.status !== 'approved') fail('אפשר לזכות רק עסקה מאושרת');
    if (!reason?.trim()) fail('יש להזין סיבה');
    tx.status = kind; tx.refundedAt = nowIso(); tx.refundReason = reason.trim();
    const res = reverseRewards(tx, kind === 'refunded' ? 'העסקה זוכתה' : 'הכחשת עסקה');
    emit(campaignById(tx.campaignId)?.businessId, 'purchase.refunded');
    log(kind === 'refunded' ? 'זיכוי' : 'הכחשת עסקה', 'עסקה', tx.id, `${kind === 'refunded' ? 'זיכוי עסקה' : 'הכחשת עסקה'} על סך ${money(tx.amount)}: ${reason.trim()}. תגמולים שבוטלו: ${money(res.cancelled)}${res.debt ? `, חוב לקיזוז: ${money(res.debt)}` : ''}`, { status: 'approved' }, { status: kind });
    return res;
  });
}
export function resolvePendingTx(txId, approve) {
  return run(() => {
    need('finance.manage');
    const tx = db.txs.find((t) => t.id === txId);
    if (tx.status !== 'pending') fail('העסקה אינה במצב "בבדיקה"');
    const c = campaignById(tx.campaignId);
    if (approve) {
      tx.status = 'approved'; tx.approvedAt = nowIso(); tx.invoiceNo = `INV-${50000 + db.txs.length}`;
      tx.hpNotifiedAt = business().notifyOnPurchase ? nowIso() : null;
      emit(c.businessId, 'purchase.approved');
      const rec = db.recs.find((r) => r.id === tx.recId);
      if (rec) { rec.status = 'purchased'; rec.purchasedAt = nowIso(); }
      createRewards(tx);
      log('אישור עסקה', 'עסקה', tx.id, `העסקה אושרה ידנית מול PayMe. נוצרו תגמולים לממליץ ולמומלץ`, { status: 'pending' }, { status: 'approved' });
      if (c.status === 'active' && c.purchaseCap && campaignStats(c).left === 0) { c.status = 'ended'; c.endReason = 'cap'; log('סיום', 'קמפיין', c.code, `הקמפיין "${c.title}" הסתיים: נגמרו המקומות`, null, null, 'מערכת'); }
    } else {
      tx.status = 'failed';
      log('עסקה נכשלה', 'עסקה', tx.id, 'העסקה סומנה כנכשלה אחרי בדיקה מול PayMe; לא בוצע חיוב', { status: 'pending' }, { status: 'failed' });
    }
  });
}
export function markHpActivated(txId, activated = true) {
  return run(() => {
    need('tx.activate');
    const tx = db.txs.find((t) => t.id === txId);
    tx.hpActivatedAt = activated ? nowIso() : null;
    log('הפעלת מנוי', 'עסקה', tx.id, activated ? `סומן שהמנוי הופעל ב-${business().name}` : 'בוטל סימון הפעלת המנוי');
  });
}
export function resendHpNotification(txId) {
  return run(() => {
    need('finance.manage');
    const tx = db.txs.find((t) => t.id === txId);
    tx.hpNotifiedAt = nowIso();
    log('התראה לעסק', 'עסקה', tx.id, `נשלחה שוב התראת רכישה אל ${business().notifyEmail}`);
  });
}
export function cancelReward(rewardId, reason) {
  return run(() => {
    need('finance.manage');
    const r = db.rewards.find((x) => x.id === rewardId);
    if (!['pending', 'available'].includes(r.status)) fail('אפשר לבטל רק תגמול ממתין או זמין');
    if (!reason?.trim()) fail('יש להזין סיבה');
    const prev = r.status;
    r.status = 'cancelled'; r.cancelledAt = nowIso(); r.note = reason.trim();
    log('ביטול תגמול', 'תגמול', r.id, `תגמול על סך ${money(r.amount)} בוטל: ${reason.trim()}`, { status: prev }, { status: 'cancelled' });
  });
}

// ---------- משיכות ----------
export function approveWithdrawal(id) {
  return run(() => {
    need('finance.manage');
    return payWithdrawal(db.withdrawals.find((w) => w.id === id), me().name);
  });
}
function payWithdrawal(wd, by) {
  {
    const u = userById(wd.userId);
    if (!['requested', 'failed'].includes(wd.status)) fail('הבקשה כבר טופלה');
    if (u.kyc !== 'verified') fail('לא ניתן להעביר: אימות הזהות (KYC) של המשתמש לא הושלם');
    if (u.walletFrozen) fail('לא ניתן להעביר: הארנק של המשתמש מוקפא');
    const debts = db.rewards.filter((r) => r.userId === u.id && r.status === 'debt');
    const debtSum = debts.reduce((s, r) => s + r.amount, 0);
    const offset = Math.min(debtSum, wd.amount);
    if (wd.amount - offset < db.settings.minWithdrawal && wd.amount - offset > 0) fail(`הסכום להעברה אחרי קיזוז חוב נמוך מהמינימום (${money(db.settings.minWithdrawal)})`);
    let left = offset;
    debts.forEach((r) => { if (left >= r.amount) { left -= r.amount; r.status = 'cancelled'; r.note = `קוזז במשיכה ${wd.id}`; } });
    wd.debtOffset = offset - left;
    wd.status = 'paid'; wd.processedAt = nowIso(); wd.paymeRef = `PO-${Math.floor(100000 + Math.random() * 899999)}`; wd.failReason = null; wd.by = by;
    db.rewards.filter((r) => wd.rewardIds.includes(r.id)).forEach((r) => { r.status = 'withdrawn'; r.withdrawnAt = wd.processedAt; });
    log('אישור משיכה', 'משיכה', wd.id, `הועברו ${money(wd.amount - wd.debtOffset)} אל ${fullName(u)} דרך PayMe${wd.debtOffset ? ` (קוזז חוב של ${money(wd.debtOffset)})` : ''}`, null, { status: 'paid', ref: wd.paymeRef }, by);
    return { net: wd.amount - wd.debtOffset };
  }
}
export function closeWithdrawal(id, status, reason) {
  return run(() => {
    need('finance.manage');
    const wd = db.withdrawals.find((w) => w.id === id);
    if (!['requested', 'failed'].includes(wd.status)) fail('הבקשה כבר טופלה');
    if (!reason?.trim()) fail('יש להזין סיבה');
    wd.status = status; wd.processedAt = nowIso(); wd.failReason = reason.trim(); wd.by = me().name;
    if (status === 'rejected') db.rewards.filter((r) => wd.rewardIds.includes(r.id)).forEach((r) => { r.status = 'available'; r.withdrawalId = null; });
    log(status === 'rejected' ? 'דחיית משיכה' : 'משיכה נכשלה', 'משיכה', wd.id, `${status === 'rejected' ? 'הבקשה נדחתה והסכום חזר ליתרה הזמינה' : 'ההעברה סומנה ככושלת'}: ${reason.trim()}`);
  });
}

// ---------- התחשבנות עם העסק ----------
const loopDue = (t) => t.split.referrer + t.split.referee + t.split.fee;
/** התחשבנות דו-כיוונית: בעסקאות שנסלקו ב-LOOP העסק מקבל את חלקו; בעסקאות שהעסק גבה בעצמו (קוד מימוש) העסק חייב ל-LOOP תגמולים ועמלה. */
export function settlementPreview(from, to) {
  const inRange = (iso) => iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
  const mine = scope.txs;
  const txs = mine.filter((t) => !t.settlementId && t.approvedAt && inRange(t.approvedAt) && t.status === 'approved');
  const refunds = mine.filter((t) => t.settlementId && !t.refundSettlementId && ['refunded', 'chargeback'].includes(t.status) && t.refundedAt.slice(0, 10) <= to);
  const online = txs.filter((t) => t.collectedBy !== 'business'), club = txs.filter((t) => t.collectedBy === 'business');
  const gross = txs.reduce((s, t) => s + t.amount, 0), hpShare = online.reduce((s, t) => s + t.split.hp, 0);
  const owedToLoop = club.reduce((s, t) => s + loopDue(t), 0);
  // זיכוי עסקה שנסלקה ב-LOOP: כל הסכום חוזר ללקוח ולכן מקוזז. בעסקה שהעסק גבה: מוחזרים לעסק התגמולים (העמלה אינה מוחזרת).
  const deductions = refunds.reduce((s, t) => s + (t.collectedBy === 'business' ? -(t.split.referrer + t.split.referee) : t.amount), 0);
  const r2 = (n) => Math.round(n * 100) / 100;
  return { txs, refunds, online, club, gross: r2(gross), hpShare: r2(hpShare), owedToLoop: r2(owedToLoop), deductions: r2(deductions), fees: r2(txs.reduce((s, t) => s + t.split.fee, 0)), rewards: r2(txs.reduce((s, t) => s + t.split.referrer + t.split.referee, 0)), net: r2(hpShare - owedToLoop - deductions) };
}
export function createSettlement(from, to) {
  return run(() => {
    need('finance.manage');
    if (!from || !to || to < from) fail('יש לבחור טווח תאריכים תקין');
    const p = settlementPreview(from, to);
    if (!p.txs.length && !p.refunds.length) fail('אין עסקאות פתוחות להתחשבנות בטווח שנבחר');
    const id = `ST-${++db.counters.st}`;
    p.txs.forEach((t) => (t.settlementId = id));
    p.refunds.forEach((t) => (t.refundSettlementId = id));
    db.settlements.unshift({ id, businessId: bid(), from, to, txIds: p.txs.map((t) => t.id), refundTxIds: p.refunds.map((t) => t.id), gross: p.gross, hpShare: p.hpShare, owedToLoop: p.owedToLoop, deductions: p.deductions, net: p.net, status: 'open', createdAt: nowIso(), transferredAt: null, ref: '', by: me().name });
    log('התחשבנות', 'התחשבנות', id, `נוצרה התחשבנות ${id}: ${p.txs.length} עסקאות, ${p.net >= 0 ? 'נטו להעברה לעסק' : 'נטו לגבייה מהעסק'} ${money(Math.abs(p.net))}`);
    return { id };
  });
}
export function markSettlementTransferred(id, ref) {
  return run(() => {
    need('finance.manage');
    const s = db.settlements.find((x) => x.id === id);
    if (!ref?.trim()) fail('יש להזין אסמכתא להעברה');
    s.status = 'transferred'; s.transferredAt = nowIso(); s.ref = ref.trim();
    log('התחשבנות', 'התחשבנות', id, `התחשבנות ${id} סומנה כהועברה (${ref.trim()})`, { status: 'open' }, { status: 'transferred' });
  });
}
export function logReport(meta) {
  return run(() => {
    need('export');
    db.reports.unshift({ id: uid('rp'), at: nowIso(), by: me().name, businessId: bid(), ...meta });
    log('דוח לעסק', 'דוח', `${meta.from}–${meta.to}`, `הופק דוח CSV ל-${business().name}: ${meta.rows} שורות`);
  });
}
export const logExport = (what, rows) => run(() => { need('export'); log('ייצוא', 'ייצוא', what, `יוצא קובץ CSV: ${what} (${rows} שורות)`); });

// ---------- שותפים ----------
export function saveBusiness(patch) {
  return run(() => {
    need('partners.manage');
    const b = business();
    if (!patch.name?.trim()) fail('יש להזין שם עסק');
    if (patch.notifyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(patch.notifyEmail)) fail('כתובת האימייל להתראות אינה תקינה');
    Object.assign(b, patch);
    log('עריכה', 'עסק', b.code, `עודכנו פרטי העסק ${b.name}`);
  });
}
export function saveBranch(branch) {
  return run(() => {
    need('partners.manage');
    const b = business();
    if (!branch.name?.trim()) fail('יש להזין שם סניף');
    if (b.branches.some((x) => x.id !== branch.id && x.name.trim() === branch.name.trim())) fail('כבר קיים סניף בשם הזה');
    if (branch.id) Object.assign(b.branches.find((x) => x.id === branch.id), branch);
    else b.branches.push({ ...branch, id: uid('br'), name: branch.name.trim() });
    log(branch.id ? 'עריכה' : 'יצירה', 'סניף', branch.name, `${branch.id ? 'עודכן' : 'נוסף'} הסניף ${branch.name}`);
  });
}

// ---------- תקנון ----------
export function saveTermsDraft(t) {
  return run(() => {
    need('terms.manage');
    if (!t.version?.trim()) fail('יש להזין מספר גרסה');
    if (!t.body?.trim()) fail('יש להזין את תוכן התקנון');
    if (db.terms.some((x) => x.id !== t.id && x.version === t.version.trim())) fail('מספר הגרסה כבר קיים');
    if (t.id) Object.assign(db.terms.find((x) => x.id === t.id), { version: t.version.trim(), title: t.title, body: t.body, requireReconsent: !!t.requireReconsent });
    else db.terms.unshift({ id: uid('tv'), version: t.version.trim(), title: t.title || 'תקנון ותנאי שימוש', body: t.body, status: 'draft', createdAt: nowIso(), publishedAt: null, by: me().name, requireReconsent: !!t.requireReconsent });
    log('תקנון', 'תקנון', t.version, `נשמרה טיוטת תקנון ${t.version}`);
  });
}
export function publishTerms(id) {
  return run(() => {
    need('terms.manage');
    const t = db.terms.find((x) => x.id === id);
    db.terms.forEach((x) => { if (x.status === 'active') x.status = 'archived'; });
    t.status = 'active'; t.publishedAt = nowIso();
    log('פרסום תקנון', 'תקנון', t.version, `גרסה ${t.version} פורסמה כגרסה הפעילה${t.requireReconsent ? ' (נדרש אישור מחדש ממשתמשים קיימים)' : ''}`);
  });
}

// ---------- התראות, צוות, הגדרות ----------
export function saveTemplate(t) {
  return run(() => {
    need('notifications.manage');
    if (!t.body?.trim()) fail('יש להזין נוסח');
    Object.assign(db.templates.find((x) => x.id === t.id), { title: t.title, body: t.body, enabled: t.enabled });
    log('התראות', 'תבנית התראה', t.id, `עודכנה התבנית "${t.event}"`);
  });
}
export function saveAdmin(a) {
  return run(() => {
    need('admins.manage');
    const email = (a.email || '').trim().toLowerCase();
    if (!a.name?.trim()) fail('יש להזין שם');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail('כתובת האימייל אינה תקינה');
    if (db.admins.some((x) => x.id !== a.id && x.email.toLowerCase() === email)) fail('כבר קיים משתמש עם האימייל הזה');
    if (isBizRole(a.role)) fail('משתמשי עסק מנוהלים במסך השותפים');
    const ex = a.id ? db.admins.find((x) => x.id === a.id) : null;
    const admins = db.admins.filter((x) => x.active && x.role === 'admin' && x.id !== a.id).length;
    if (ex && ex.role === 'admin' && ex.active && (a.role !== 'admin' || !a.active) && admins === 0) fail('חייב להישאר לפחות מנהל מערכת פעיל אחד');
    if (ex && ex.id === me().id && !a.active) fail('אי אפשר להשבית את המשתמש שלך');
    const data = { name: a.name.trim(), email, role: a.role, canEditEconomics: a.role === 'admin' ? true : !!a.canEditEconomics, twoFactor: !!a.twoFactor, active: !!a.active };
    if (ex) Object.assign(ex, data);
    else db.admins.push({ id: uid('adm'), password: 'loop1234', lastLogin: null, failed: 0, lockedUntil: null, createdAt: nowIso(), ...data });
    log(ex ? 'עריכה' : 'יצירה', 'צוות', email, `${ex ? 'עודכן' : 'נוסף'} משתמש הצוות ${data.name}`);
  });
}
export function unlockAdmin(id) {
  return run(() => { need('admins.manage'); const a = db.admins.find((x) => x.id === id); a.lockedUntil = null; a.failed = 0; log('שחרור נעילה', 'צוות', a.email, `שוחררה הנעילה של ${a.name}`); });
}
export function saveSettings(patch) {
  return run(() => {
    need('settings.manage');
    const int = (v, min, max, label) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) fail(`${label}: מספר שלם בין ${min} ל-${max}`); return n; };
    const next = {
      ...db.settings, ...patch,
      rewardHoldDays: int(patch.rewardHoldDays, 0, 90, 'תקופת המתנה'), minWithdrawal: int(patch.minWithdrawal, 0, 1000, 'מינימום למשיכה'),
      linkValidityDays: int(patch.linkValidityDays, 1, 365, 'תוקף קישור'), otpMaxAttempts: int(patch.otpMaxAttempts, 3, 10, 'ניסיונות OTP'),
      reminderEveryDays: int(patch.reminderEveryDays, 1, 60, 'תדירות תזכורת'), reminderDurationDays: int(patch.reminderDurationDays, 1, 180, 'משך תזכורות'),
      sessionHours: int(patch.sessionHours, 1, 24, 'תוקף התחברות'),
    };
    const before = {}, after = {};
    Object.keys(next).forEach((k) => { if (next[k] !== db.settings[k]) { before[k] = db.settings[k]; after[k] = next[k]; } });
    db.settings = next;
    if (Object.keys(after).length) log('הגדרות', 'הגדרות מערכת', 'settings', 'עודכנו הגדרות המערכת', before, after);
  });
}



// ============================================================ ריבוי עסקים ויכולות מתקדמות
// ---------- ריבוי עסקים ----------
export function setBusiness(id) {
  if (isBizRole(me()?.role)) return { ok: false, error: 'אין הרשאה להחליף עסק' };
  if (!db.businesses.some((b) => b.id === id)) return { ok: false, error: 'העסק לא נמצא' };
  db.businessId = id; commit();
  return { ok: true };
}
export function createBusiness(data) {
  return run(() => {
    need('partners.manage');
    const name = (data.name || '').trim();
    if (!name) fail('יש להזין שם עסק');
    if (db.businesses.some((b) => b.name === name)) fail('כבר קיים עסק בשם הזה');
    if (data.notifyEmail && !isEmail(data.notifyEmail)) fail('כתובת האימייל אינה תקינה');
    const n = db.businesses.reduce((m, b) => Math.max(m, Number((b.code.match(/(\d+)$/) || [])[1]) || 0), 0) + 1;
    const b = {
      id: uid('biz'), name, code: `BIZ-${String(n).padStart(3, '0')}`, short: (data.short || name).trim().slice(0, 2).toUpperCase(), active: true, about: data.about || '', website: data.website || '',
      supportPhone: data.supportPhone || '', notifyEmail: data.notifyEmail || '', notifyOnPurchase: true, reportEmail: data.notifyEmail || '', branches: [], categoryId: data.categoryId || '', createdAt: nowIso(),
      integration: { mode: 'manual', sync: { enabled: false, frequency: 'daily', lastSyncAt: null, lastResult: '' }, apiKeys: [], webhooks: [], deliveries: [] },
    };
    db.businesses.push(b);
    db.businessId = b.id;
    log('יצירה', 'עסק', b.code, `נוסף העסק ${b.name}`);
    return { id: b.id };
  });
}
export function setBusinessActive(id, active) {
  return run(() => {
    need('partners.manage');
    const b = db.businesses.find((x) => x.id === id);
    if (!active && db.campaigns.some((c) => c.businessId === id && ['active', 'scheduled'].includes(c.status))) fail('לעסק יש קמפיינים חיים. יש לסיים או להשהות אותם קודם');
    b.active = active;
    log(active ? 'הפעלה' : 'השבתה', 'עסק', b.code, `העסק ${b.name} ${active ? 'הופעל' : 'הושבת'}`);
  });
}
export const bizUsers = () => db.admins.filter((a) => isBizRole(a.role) && a.businessId === bid());
export function saveBizUser(a) {
  return run(() => {
    need('partners.manage');
    const email = (a.email || '').trim().toLowerCase();
    if (!a.name?.trim()) fail('יש להזין שם');
    if (!isEmail(email)) fail('כתובת האימייל אינה תקינה');
    if (!BIZ_ROLES[a.role]) fail('יש לבחור תפקיד');
    if (a.role === 'biz_branch' && !business().branches.some((b) => b.id === a.branchId)) fail('יש לבחור סניף למנהל הסניף');
    if (db.admins.some((x) => x.id !== a.id && x.email.toLowerCase() === email)) fail('כבר קיים משתמש עם האימייל הזה');
    const data = { name: a.name.trim(), email, role: a.role, businessId: bid(), branchId: a.role === 'biz_branch' ? a.branchId : null, canEditEconomics: false, twoFactor: !!a.twoFactor, active: !!a.active };
    const ex = a.id ? db.admins.find((x) => x.id === a.id) : null;
    if (ex) Object.assign(ex, data);
    else db.admins.push({ id: uid('adm'), password: 'loop1234', lastLogin: null, failed: 0, lockedUntil: null, createdAt: nowIso(), ...data });
    log(ex ? 'עריכה' : 'יצירה', 'משתמש עסק', email, `${ex ? 'עודכן' : 'נוסף'} ${BIZ_ROLES[data.role].label} ב-${business().name}: ${data.name}`);
  });
}

// ---------- קודי מימוש במועדון (חלופה ב') ----------
const findCode = (str) => { const k = String(str || '').trim().toUpperCase(); return scope.codes.find((c) => c.code.toUpperCase() === k) || null; };
/** בדיקת קוד לפני מימוש. מחזיר את פרטי הקוד ואת הסיבה אם אי אפשר לממש. */
export function checkCode(str) {
  const code = findCode(str);
  if (!code) return { code: null, problem: 'הקוד לא נמצא בעסק הזה' };
  const c = campaignById(code.campaignId);
  let problem = null;
  if (code.status === 'redeemed') problem = 'הקוד כבר מומש';
  else if (code.status === 'void') problem = 'הקוד בוטל';
  else if (code.status === 'expired' || code.expiresAt < nowIso()) problem = 'תוקף הקוד פג';
  else if (c.status === 'paused') problem = 'הקמפיין מושהה';
  else if (c.status === 'ended' && (!c.redeemUntil || c.redeemUntil < todayYmd())) problem = 'הקמפיין הסתיים ותאריך המימוש האחרון עבר';
  else if (c.purchaseCap && campaignStats(c).left === 0) problem = 'נגמרו המקומות בקמפיין';
  return { code, campaign: c, econ: calcEcon(c.economics), problem };
}
export function redeemCode(str, branchId) {
  return run(() => {
    need('redeem');
    const { code, campaign: c, problem } = checkCode(str);
    if (!code) fail('הקוד לא נמצא בעסק הזה');
    if (problem) fail(problem);
    const br = myBranch() || branchId;
    if (!c.branchIds.includes(br)) fail('הסניף אינו משתתף בקמפיין');
    const e = calcEcon(c.economics);
    const tx = {
      id: `TX-${++db.counters.tx}`, recId: code.recId, campaignId: c.id, buyerId: code.refereeId, referrerId: code.referrerId, amount: e.total,
      method: c.economics.recurring?.enabled ? 'standing' : 'club', installments: 1, providerRef: code.code, invoiceNo: null, status: 'approved', createdAt: nowIso(), approvedAt: nowIso(),
      refundedAt: null, refundReason: null, split: { referrer: e.referrer, referee: e.referee, fee: e.fee, hp: e.hp }, hpNotifiedAt: null, hpActivatedAt: nowIso(), settlementId: null, refundSettlementId: null,
      branchId: br, collectedBy: 'business', codeId: code.id,
    };
    db.txs.push(tx);
    Object.assign(code, { status: 'redeemed', redeemedAt: tx.approvedAt, redeemedBy: me().name, branchId: br, txId: tx.id });
    const rec = db.recs.find((r) => r.id === code.recId);
    if (rec) { rec.status = 'purchased'; rec.purchasedAt = tx.approvedAt; }
    createRewards(tx);
    emit(c.businessId, 'purchase.approved');
    log('מימוש קוד', 'קוד מימוש', code.code, `הקוד מומש בסניף ${branchName(br)}. נפתחה עסקה ${tx.id} על סך ${money(tx.amount)} ונוצרו תגמולים`);
    if (c.status === 'active' && c.purchaseCap && campaignStats(c).left === 0) { c.status = 'ended'; c.endReason = 'cap'; log('סיום', 'קמפיין', c.code, `הקמפיין "${c.title}" הסתיים: נגמרו המקומות`, null, null, 'מערכת'); }
    return { txId: tx.id, amount: tx.amount };
  });
}
export function voidCode(id, reason) {
  return run(() => {
    need('redeem');
    const code = db.codes.find((c) => c.id === id);
    if (code.status !== 'issued') fail('אפשר לבטל רק קוד שממתין למימוש');
    if (!reason?.trim()) fail('יש להזין סיבה');
    code.status = 'void'; code.note = reason.trim();
    log('ביטול קוד', 'קוד מימוש', code.code, `הקוד בוטל: ${reason.trim()}`);
  });
}
export function extendCode(id, days) {
  return run(() => {
    need('redeem');
    const code = db.codes.find((c) => c.id === id);
    const n = Number(days);
    if (!['issued', 'expired'].includes(code.status)) fail('אפשר להאריך רק קוד שלא מומש');
    if (!Number.isInteger(n) || n < 1 || n > 90) fail('מספר ימים שלם בין 1 ל-90');
    code.status = 'issued'; code.expiresAt = new Date(Date.now() + n * DAY).toISOString();
    log('הארכת קוד', 'קוד מימוש', code.code, `תוקף הקוד הוארך ב-${n} ימים`);
  });
}

// ---------- מבצעים חודשיים מתחלפים ----------
function rollMonthly(c) {
  if (c.recurrence !== 'monthly' || db.campaigns.some((x) => x.parentId === c.id)) return;
  const end = campaignEnd(c);
  const span = Math.max(0, Math.round((new Date(end + 'T12:00:00') - new Date(c.startDate + 'T12:00:00')) / DAY));
  const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const start = new Date(new Date(end + 'T12:00:00').getTime() + DAY);
  const newEnd = new Date(start.getTime() + span * DAY);
  const redeemGap = c.redeemUntil ? Math.round((new Date(c.redeemUntil + 'T12:00:00') - new Date(end + 'T12:00:00')) / DAY) : 0;
  const prefix = (c.code.match(/^(.*?)(\d+)$/) || [])[1] || 'CMP-';
  const maxN = db.campaigns.filter((x) => x.code.startsWith(prefix)).reduce((m, x) => Math.max(m, Number((x.code.match(/(\d+)$/) || [])[1]) || 0), 0);
  const next = {
    ...JSON.parse(JSON.stringify(c)), id: uid('cmp'), code: `${prefix}${String(maxN + 1).padStart(4, '0')}`, parentId: c.id, startDate: ymdOf(start), endDate: ymdOf(newEnd), dateMode: span ? 'range' : 'single',
    redeemUntil: c.redeemUntil ? ymdOf(new Date(newEnd.getTime() + redeemGap * DAY)) : '', status: ymdOf(start) <= todayYmd() ? 'active' : 'scheduled', endReason: null, exposures: 0, qrScans: 0,
    createdAt: nowIso(), updatedAt: nowIso(), activatedAt: nowIso(), econHistory: [],
  };
  next.economics = { ...next.economics, version: 1, updatedAt: nowIso() };
  db.campaigns.unshift(next);
  log('מחזור חדש', 'קמפיין', next.code, `נפתח מחזור חודשי חדש של "${c.title}" (${next.startDate} עד ${next.endDate})`, null, null, 'מערכת');
}

// ---------- אוטומציות ----------
const ENGINE = {
  cap_alert(a) {
    const out = [];
    db.campaigns.filter((c) => c.status === 'active' && c.purchaseCap).forEach((c) => {
      const used = c.purchaseCap - campaignStatsRaw(c).left;
      if (!a.state[c.id] && pct(used, c.purchaseCap) >= a.params.percent) { a.state[c.id] = true; out.push(`הקמפיין ${c.code} הגיע ל-${pct(used, c.purchaseCap)}% מהמכסה (${used}/${c.purchaseCap}). נשלחה התראה לצוות`); }
    });
    return out;
  },
  auto_approve_withdrawal(a) {
    const out = [];
    db.withdrawals.filter((w) => w.status === 'requested' && w.amount <= a.params.maxAmount).forEach((w) => {
      const u = userById(w.userId);
      if (!u || u.kyc !== 'verified' || u.walletFrozen || db.rewards.some((r) => r.userId === u.id && r.status === 'debt')) return;
      payWithdrawal(w, 'אוטומציה');
      out.push(`משיכה ${w.id} על סך ${money(w.amount)} אושרה אוטומטית (${fullName(u)})`);
    });
    return out;
  },
  pause_on_refund_rate(a) {
    const out = [];
    db.campaigns.filter((c) => c.status === 'active').forEach((c) => {
      const all = db.txs.filter((t) => t.campaignId === c.id && ['approved', 'refunded', 'chargeback'].includes(t.status));
      const bad = all.filter((t) => t.status !== 'approved').length;
      if (all.length >= a.params.minPurchases && pct(bad, all.length) >= a.params.percent) {
        c.status = 'paused'; c.updatedAt = nowIso();
        log('השהיה', 'קמפיין', c.code, `הקמפיין "${c.title}" הושהה אוטומטית: שיעור זיכויים ${pct(bad, all.length)}%`, { status: 'פעיל' }, { status: 'מושהה' }, 'אוטומציה');
        out.push(`הקמפיין ${c.code} הושהה: ${pct(bad, all.length)}% מהרכישות זוכו (${bad}/${all.length})`);
      }
    });
    return out;
  },
  referrer_bonus(a) {
    const out = [], groups = {};
    db.txs.filter((t) => t.status === 'approved').forEach((t) => (groups[`${t.campaignId}|${t.referrerId}`] ||= []).push(t));
    Object.entries(groups).forEach(([key, list]) => {
      const due = Math.floor(list.length / a.params.every);
      const have = db.rewards.filter((r) => r.role === 'bonus' && r.bonusKey === key).length;
      for (let i = have; i < due; i++) {
        const tx = list.sort((x, y) => (x.approvedAt < y.approvedAt ? -1 : 1))[(i + 1) * a.params.every - 1];
        db.rewards.push({ id: `RW-${String(++db.counters.rw).padStart(5, '0')}`, txId: tx.id, userId: tx.referrerId, role: 'bonus', bonusKey: key, amount: Number(a.params.amount), status: 'pending', createdAt: nowIso(), availableAt: new Date(Date.now() + db.settings.rewardHoldDays * DAY).toISOString(), withdrawalId: null, withdrawnAt: null, cancelledAt: null, note: `בונוס על ${(i + 1) * a.params.every} רכישות` });
        out.push(`בונוס ${money(a.params.amount)} ל-${fullName(userById(tx.referrerId))} על ${(i + 1) * a.params.every} רכישות בקמפיין ${campaignById(tx.campaignId)?.code}`);
      }
    });
    return out;
  },
  remind_unopened(a) {
    const limit = new Date(Date.now() - a.params.days * DAY).toISOString();
    const live = new Set(db.campaigns.filter((c) => c.status === 'active').map((c) => c.id));
    const list = db.recs.filter((r) => r.status === 'sent' && !r.remindedAt && r.sentAt < limit && live.has(r.campaignId));
    list.forEach((r) => (r.remindedAt = nowIso()));
    return list.length ? [`נשלחה תזכורת ל-${new Set(list.map((r) => r.referrerId)).size} ממליצים על ${list.length} המלצות שלא נפתחו`] : [];
  },
  expire_codes() {
    const now = nowIso();
    const list = db.codes.filter((c) => c.status === 'issued' && c.expiresAt < now);
    list.forEach((c) => (c.status = 'expired'));
    return list.length ? [`${list.length} קודי מימוש פגו`] : [];
  },
};
const campaignStatsRaw = (c) => { const n = db.txs.filter((t) => t.campaignId === c.id && t.status === 'approved').length; return { left: Math.max(0, c.purchaseCap - n) }; };
/** מריץ את כל הכללים הפעילים. מחזיר כמה פעולות בוצעו. */
function runAutomations() {
  let n = 0;
  (db.automations || []).filter((a) => a.enabled).forEach((a) => {
    const did = ENGINE[a.type] ? ENGINE[a.type](a) : [];
    if (!did.length) return;
    a.runs += did.length; a.lastRunAt = nowIso(); n += did.length;
    did.forEach((summary) => db.autoLog.unshift({ id: uid('al'), at: nowIso(), ruleId: a.id, type: a.type, summary }));
  });
  if (db.autoLog.length > 300) db.autoLog.length = 300;
  return n;
}
export function runAutomationsNow() { return run(() => { need('settings.manage'); return { count: runAutomations() }; }); }
export function saveAutomation(id, patch) {
  return run(() => {
    need('settings.manage');
    const a = db.automations.find((x) => x.id === id);
    const params = { ...a.params, ...(patch.params || {}) };
    Object.entries(params).forEach(([k, v]) => { const num = Number(v); if (!Number.isFinite(num) || num <= 0) fail('יש להזין ערך מספרי חיובי'); params[k] = num; });
    const before = { enabled: a.enabled, ...a.params };
    a.params = params;
    if (patch.enabled !== undefined) a.enabled = !!patch.enabled;
    log('אוטומציה', 'כלל אוטומציה', a.type, `עודכן כלל האוטומציה (${a.enabled ? 'פעיל' : 'כבוי'})`, before, { enabled: a.enabled, ...a.params });
  });
}

// ---------- אינטגרציות: API ו-Webhooks מול העסק ----------
export const WEBHOOK_EVENTS = { 'purchase.approved': 'רכישה אושרה', 'purchase.refunded': 'רכישה זוכתה', 'recommendation.registered': 'מומלץ נרשם', 'campaign.ended': 'קמפיין הסתיים', 'code.redeemed': 'קוד מומש' };
function emit(businessId, event) {
  const b = db.businesses.find((x) => x.id === businessId);
  if (!b?.integration) return;
  b.integration.webhooks.filter((w) => w.active && w.events.includes(event)).forEach((w) => {
    w.lastStatus = 200; w.lastAt = nowIso();
    b.integration.deliveries.unshift({ id: uid('dl'), at: nowIso(), event, url: w.url, status: 200, ms: 120 + Math.floor(Math.random() * 200) });
  });
  if (b.integration.deliveries.length > 100) b.integration.deliveries.length = 100;
}
const randHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, '0')).join('');
export function createApiKey(label) {
  return run(() => {
    need('partners.manage');
    if (!label?.trim()) fail('יש להזין תיאור למפתח');
    const secret = `lp_demo_${randHex(16)}`;
    business().integration.apiKeys.unshift({ id: uid('key'), label: label.trim(), prefix: secret.slice(0, 12), createdAt: nowIso(), lastUsedAt: null, revokedAt: null, by: me().name });
    log('אינטגרציה', 'מפתח API', business().code, `נוצר מפתח API: ${label.trim()}`);
    return { secret };
  });
}
export function revokeApiKey(id) {
  return run(() => {
    need('partners.manage');
    const k = business().integration.apiKeys.find((x) => x.id === id);
    k.revokedAt = nowIso();
    log('אינטגרציה', 'מפתח API', business().code, `בוטל מפתח API: ${k.label}`);
  });
}
export function saveWebhook(w) {
  return run(() => {
    need('partners.manage');
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test((w.url || '').trim())) fail('יש להזין כתובת HTTPS תקינה');
    if (!w.events?.length) fail('יש לבחור לפחות אירוע אחד');
    const list = business().integration.webhooks;
    const data = { url: w.url.trim(), events: w.events, active: !!w.active };
    if (w.id) Object.assign(list.find((x) => x.id === w.id), data);
    else list.push({ id: uid('wh'), lastStatus: null, lastAt: null, ...data });
    log('אינטגרציה', 'Webhook', business().code, `${w.id ? 'עודכן' : 'נוסף'} Webhook: ${data.url}`);
  });
}
export function deleteWebhook(id) {
  return run(() => {
    need('partners.manage');
    const it = business().integration;
    const w = it.webhooks.find((x) => x.id === id);
    it.webhooks = it.webhooks.filter((x) => x.id !== id);
    log('אינטגרציה', 'Webhook', business().code, `הוסר Webhook: ${w.url}`);
  });
}
export function testWebhook(id) {
  return run(() => {
    need('partners.manage');
    const it = business().integration;
    const w = it.webhooks.find((x) => x.id === id);
    const status = 200;
    w.lastStatus = status; w.lastAt = nowIso();
    it.deliveries.unshift({ id: uid('dl'), at: nowIso(), event: 'test.ping', url: w.url, status, ms: 90 + Math.floor(Math.random() * 150) });
    return { status };
  });
}
export function saveIntegration(patch) {
  return run(() => {
    need('partners.manage');
    const it = business().integration;
    if (patch.mode) it.mode = patch.mode;
    if (patch.sync) it.sync = { ...it.sync, ...patch.sync };
    log('אינטגרציה', 'עסק', business().code, `עודכנו הגדרות הסנכרון (${it.mode === 'api' ? 'API' : 'קבצים ידניים'})`);
  });
}
/** סנכרון מאגר הלקוחות מה-API של העסק. בהדגמה: מרענן את המאגר ומריץ התאמה מחדש, כמו ייבוא. */
export function syncNow() {
  return run(() => {
    need('import');
    const it = business().integration;
    if (it.mode !== 'api') fail('הסנכרון זמין רק במצב API');
    if (!it.apiKeys.some((k) => !k.revokedAt)) fail('אין מפתח API פעיל');
    const list = scope.hpCustomers;
    const stamp = nowIso();
    list.forEach((h) => (h.importedAt = stamp));
    it.sync.lastSyncAt = stamp; it.sync.lastResult = `נבדקו ${list.length} רשומות, ללא שינויים`;
    db.imports.unshift({ id: uid('imp'), businessId: bid(), fileName: 'סנכרון API', at: stamp, by: me().name, total: list.length, valid: list.length, errors: 0, duplicates: 0, created: 0, updated: list.length, rematched: 0 });
    log('סנכרון', 'מאגר לקוחות', business().code, `סנכרון API: ${it.sync.lastResult}`);
    return { count: list.length };
  });
}

// ---------- תוכן: קטגוריות, Discover ופיד ----------
export function saveCategory(c) {
  return run(() => {
    need('campaign.edit');
    const name = (c.name || '').trim();
    if (!name) fail('יש להזין שם קטגוריה');
    if (db.categories.some((x) => x.id !== c.id && x.name === name)) fail('כבר קיימת קטגוריה בשם הזה');
    if (c.id && !c.active && db.businesses.some((b) => b.categoryId === c.id && b.active)) fail('יש עסקים פעילים בקטגוריה. יש להעביר אותם קודם');
    const data = { name, color: c.color || '#5b4bff', active: !!c.active };
    if (c.id) Object.assign(db.categories.find((x) => x.id === c.id), data);
    else db.categories.push({ id: uid('cat'), order: db.categories.length + 1, ...data });
    log(c.id ? 'עריכה' : 'יצירה', 'קטגוריה', name, `${c.id ? 'עודכנה' : 'נוספה'} הקטגוריה ${name}`);
  });
}
export function moveCategory(id, dir) {
  return run(() => {
    need('campaign.edit');
    const list = [...db.categories].sort((a, b) => a.order - b.order);
    const i = list.findIndex((x) => x.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((x, k) => (x.order = k + 1));
  });
}
export function setCampaignDiscover(id, patch) {
  return run(() => {
    need('campaign.edit');
    const c = campaignById(id);
    if (patch.featured !== undefined) c.featured = !!patch.featured;
    if (patch.rank !== undefined) c.rank = Number(patch.rank) || 0;
    log('Discover', 'קמפיין', c.code, `עודכן מיקום הקמפיין ב-Discover (${c.featured ? 'מקודם' : 'רגיל'}, מיקום ${c.rank || '—'})`);
  });
}
export function saveDiscover(patch) {
  return run(() => {
    need('campaign.edit');
    const w = patch.weights || db.discover.weights;
    const total = Number(w.conversion) + Number(w.reward) + Number(w.recency);
    if (patch.mode === 'algorithmic' && total !== 100) fail('סכום המשקלות חייב להיות 100');
    db.discover = { mode: patch.mode, weights: { conversion: Number(w.conversion), reward: Number(w.reward), recency: Number(w.recency) } };
    log('Discover', 'הגדרות תוכן', 'discover', `שיטת הדירוג ב-Discover: ${patch.mode === 'manual' ? 'ידנית' : 'אלגוריתמית'}`);
  });
}
export function savePost(p, publish) {
  return run(() => {
    need('campaign.edit');
    if (!(p.title || '').trim()) fail('יש להזין כותרת');
    if (!(p.body || '').trim()) fail('יש להזין תוכן');
    const data = { type: p.type, title: p.title.trim(), body: p.body.trim(), businessId: p.businessId || null, campaignId: p.campaignId || null, pinned: !!p.pinned };
    let post = p.id ? db.posts.find((x) => x.id === p.id) : null;
    if (post) Object.assign(post, data);
    else { post = { id: uid('post'), status: 'draft', publishAt: null, views: 0, likes: 0, by: me().name, ...data }; db.posts.unshift(post); }
    if (publish) { post.status = 'published'; post.publishAt = post.publishAt || nowIso(); }
    log(publish ? 'פרסום' : 'עריכה', 'פוסט בפיד', post.title, `${publish ? 'פורסם' : 'נשמר'} הפוסט "${post.title}"`);
  });
}
export function setPostStatus(id, status) {
  return run(() => {
    need('campaign.edit');
    const p = db.posts.find((x) => x.id === id);
    if (status === 'deleted') { db.posts = db.posts.filter((x) => x.id !== id); log('מחיקה', 'פוסט בפיד', p.title, `נמחק הפוסט "${p.title}"`); return; }
    p.status = status; if (status === 'published' && !p.publishAt) p.publishAt = nowIso();
    log(status === 'published' ? 'פרסום' : 'הסרה', 'פוסט בפיד', p.title, `הפוסט "${p.title}" ${status === 'published' ? 'פורסם' : 'הוחזר לטיוטה'}`);
  });
}

// ---------- גיימיפיקציה ----------
export function saveGamification(g) {
  return run(() => {
    need('settings.manage');
    const pts = {};
    ['send', 'registered', 'purchased'].forEach((k) => { const n = Number(g.points[k]); if (!Number.isInteger(n) || n < 0 || n > 10000) fail('ניקוד: מספר שלם בין 0 ל-10,000'); pts[k] = n; });
    const levels = g.levels.map((l) => ({ ...l, name: (l.name || '').trim(), minPurchases: Number(l.minPurchases), perk: l.perk || '' }));
    if (levels.some((l) => !l.name || !Number.isInteger(l.minPurchases) || l.minPurchases < 0)) fail('לכל רמה נדרשים שם וסף רכישות תקין');
    if (new Set(levels.map((l) => l.minPurchases)).size !== levels.length) fail('לכל רמה חייב להיות סף שונה');
    if (!levels.some((l) => l.minPurchases === 0)) fail('חייבת להיות רמת התחלה עם סף 0');
    const badges = g.badges.map((b) => ({ ...b, name: (b.name || '').trim(), threshold: Number(b.threshold) }));
    if (badges.some((b) => !b.name || !Number.isInteger(b.threshold) || b.threshold < 1)) fail('לכל תג נדרשים שם וסף תקין');
    db.gamification = { enabled: !!g.enabled, points: pts, levels: levels.sort((a, b) => a.minPurchases - b.minPurchases), badges };
    log('גיימיפיקציה', 'הגדרות', 'gamification', `עודכנו הגדרות הגיימיפיקציה (${g.enabled ? 'פעילה' : 'כבויה'})`);
  });
}
/** טבלת המובילים של העסק הנוכחי: ניקוד, רמה ותגים לכל ממליץ. */
export function leaderboard() {
  const g = db.gamification, by = {};
  const row = (id) => (by[id] ||= { userId: id, sent: 0, registered: 0, purchased: 0, earned: 0 });
  scope.recs.forEach((r) => { const x = row(r.referrerId); x.sent++; if (r.registeredAt) x.registered++; });
  scope.txs.filter((t) => t.status === 'approved').forEach((t) => { const x = row(t.referrerId); x.purchased++; x.earned += t.split.referrer; });
  const levels = [...g.levels].sort((a, b) => b.minPurchases - a.minPurchases);
  return Object.values(by).map((x) => ({
    ...x, user: userById(x.userId), points: x.sent * g.points.send + x.registered * g.points.registered + x.purchased * g.points.purchased,
    level: levels.find((l) => x.purchased >= l.minPurchases) || levels[levels.length - 1], badges: g.badges.filter((b) => b.enabled && x[b.rule] >= b.threshold),
  })).filter((x) => x.user).sort((a, b) => b.points - a.points);
}

tick(true);
setInterval(() => tick(false), 60000);
export { normalizePhone };
