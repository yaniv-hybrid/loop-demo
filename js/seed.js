// נתוני הדגמה דטרמיניסטיים. כל התאריכים יחסיים להיום, כדי שהמערכת תיראה "חיה".
// כשיהיה API, הקובץ הזה יורד וה-store יטען מהשרת.
import { calcEcon, ymd, DAY, emptyEconomics } from './logic.js';

export const SCHEMA = 7;

function prng(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['דנה', 'יואב', 'נועה', 'איתי', 'מאיה', 'עומר', 'שירה', 'אורי', 'תמר', 'רון', 'ליאור', 'הילה', 'גיא', 'מיכל', 'אלון', 'יעל', 'עידו', 'רוני', 'נדב', 'אביגיל', 'דניאל', 'שני', 'אסף', 'קרן', 'תום', 'ענבל', 'אריאל', 'בר', 'עדי', 'נטע', 'רותם', 'אופיר', 'גל', 'סיוון', 'מתן', 'הדר', 'ניר', 'אור', 'טל', 'לירון'];
const LAST = ['לוי', 'כהן', 'מזרחי', 'פרץ', 'ביטון', 'דהן', 'אברהם', 'פרידמן', 'אזולאי', 'מלכה', 'כץ', 'יוסף', 'חדד', 'עמר', 'אוחיון', 'גבאי', 'בן דוד', 'שפירא', 'רוזנברג', 'לביא', 'סגל', 'שחר', 'ברק', 'גולן', 'נחום', 'וקנין', 'שלום', 'זילברמן', 'אלוני', 'רביבו'];

const TERMS_BODY = `1. כללי
LOOP היא פלטפורמה להמלצות בין אנשים. השימוש באפליקציה כפוף לתנאים אלה ולמדיניות הפרטיות.

2. הרשמה וזיהוי
ההרשמה מתבצעת באמצעות מספר טלפון נייד וקוד אימות. מספר הטלפון משמש לזיהוי המשתמש, ובכלל זה לזיהויו כלקוח קיים של בית העסק המשתתף.

3. המלצות ותגמולים
תגמול ניתן רק בגין המלצה שהובילה לעסקה מאושרת. התגמול נזקף לארנק המשתמש וזמין למשיכה בתום 21 יום ממועד העסקה, ובכפוף לאימות זהות. עסקה שבוטלה מבטלת את התגמול בגינה.

4. תשלומים
התשלום מתבצע באמצעות ספק סליקה מורשה. LOOP אינה שומרת פרטי אמצעי תשלום.

5. פרטיות
LOOP אוספת את המידע המינימלי הנדרש להפעלת השירות. ניתן לבקש מחיקת חשבון בכל עת דרך מסך ההגדרות.

6. הגבלת אחריות
LOOP אינה צד לעסקה בין המשתמש לבין בית העסק, ואינה אחראית לטיב השירות שמספק בית העסק.

7. שינויים בתקנון
LOOP רשאית לעדכן את התקנון. גרסה מעודכנת תפורסם באפליקציה.`;

export function buildSeed() {
  const rnd = prng(20270125);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const NOW = Date.now();
  const iso = (ms) => new Date(Math.min(ms, NOW - 60000)).toISOString();
  const agoIso = (days, hours = 0) => new Date(NOW - days * DAY - hours * 3600000).toISOString();
  const day = (offset) => ymd(new Date(NOW + offset * DAY));

  const phones = new Set();
  const phone = () => {
    for (;;) {
      const p = `+9725${pick(['0', '2', '3', '4', '8'])}${String(int(1000000, 9999999))}`;
      if (!phones.has(p)) { phones.add(p); return p; }
    }
  };

  // ---------- עסק וסניפים ----------
  const branches = [
    { id: 'br_ramat_aviv', name: 'רמת אביב', city: 'תל אביב', inPilot: true, active: true },
    { id: 'br_herzliya', name: 'הרצליה פיתוח', city: 'הרצליה', inPilot: true, active: true },
    { id: 'br_rishon', name: 'ראשון לציון', city: 'ראשון לציון', inPilot: true, active: true },
    { id: 'br_jerusalem', name: 'ירושלים מלחה', city: 'ירושלים', inPilot: false, active: true },
    { id: 'br_haifa', name: 'חיפה גרנד קניון', city: 'חיפה', inPilot: false, active: true },
  ];
  const pilotBranches = branches.filter((b) => b.inPilot).map((b) => b.id);
  const businesses = [{
    id: 'biz_hp', name: 'Motion Club', code: 'BIZ-001', short: 'MC', active: true,
    about: 'רשת מועדוני כושר ובריאות (עסק לדוגמה). חדרי כושר, בריכות, סטודיו ומגוון שיעורים.',
    website: 'https://www.motionclub.example', supportPhone: '*5000',
    notifyEmail: 'referrals@motionclub.example', notifyOnPurchase: true, reportEmail: 'bi@motionclub.example',
    branches, categoryId: 'cat_fitness', createdAt: agoIso(100),
    integration: {
      mode: 'manual', sync: { enabled: false, frequency: 'daily', lastSyncAt: null, lastResult: '' },
      apiKeys: [{ id: 'key_1', label: 'סביבת בדיקות של Motion Club', prefix: 'lp_test_7f3a', createdAt: agoIso(12), lastUsedAt: agoIso(3), revokedAt: null, by: 'יניב קנטור' }],
      webhooks: [{ id: 'wh_1', url: 'https://crm.motionclub.example/hooks/loop', events: ['purchase.approved', 'purchase.refunded'], active: true, lastStatus: 200, lastAt: agoIso(0, 9) }],
      deliveries: [
        { id: 'dl_1', at: agoIso(0, 9), event: 'purchase.approved', url: 'https://crm.motionclub.example/hooks/loop', status: 200, ms: 184 },
        { id: 'dl_2', at: agoIso(1, 5), event: 'purchase.refunded', url: 'https://crm.motionclub.example/hooks/loop', status: 200, ms: 231 },
        { id: 'dl_3', at: agoIso(2, 2), event: 'purchase.approved', url: 'https://crm.motionclub.example/hooks/loop', status: 503, ms: 5000 },
      ],
    },
  }, {
    id: 'biz_ns', name: 'סטודיו נשימה', code: 'BIZ-002', short: 'נש', active: true,
    about: 'רשת סטודיו ליוגה ופילאטיס. שיעורים קבוצתיים בקבוצות קטנות.',
    website: 'https://neshima.example', supportPhone: '03-5550123',
    notifyEmail: 'hello@neshima.example', notifyOnPurchase: true, reportEmail: 'hello@neshima.example',
    branches: [
      { id: 'br_ns_tlv', name: 'תל אביב – נווה צדק', city: 'תל אביב', inPilot: true, active: true },
      { id: 'br_ns_rg', name: 'רמת גן', city: 'רמת גן', inPilot: true, active: true },
    ],
    categoryId: 'cat_wellness', createdAt: agoIso(16),
    integration: { mode: 'manual', sync: { enabled: false, frequency: 'daily', lastSyncAt: null, lastResult: '' }, apiKeys: [], webhooks: [], deliveries: [] },
  }];

  // ---------- מאגר לקוחות HP ----------
  const hpCustomers = [];
  for (let i = 0; i < 240; i++) {
    const pilot = i < 34;
    const r = rnd();
    const lead = !pilot && r > 0.92;
    const membershipStatus = pilot ? 'active' : lead ? 'ended' : r < 0.66 ? 'active' : r < 0.8 ? 'frozen' : 'ended';
    const firstName = i === 0 ? 'דנה' : pick(FIRST), lastName = i === 0 ? 'לוי' : pick(LAST);
    hpCustomers.push({
      id: `MC-${20000 + i * 7}`, businessId: 'biz_hp', firstName, lastName, phone: phone(),
      email: rnd() < 0.7 ? `user${i + 1}@example.com` : '', gender: pick(['m', 'f', 'f', 'm', null]), birthYear: int(1962, 2004),
      address: pick(['תל אביב', 'הרצליה', 'רמת השרון', 'ראשון לציון', 'גבעתיים', 'ירושלים', 'חיפה', 'רעננה']),
      customerStatus: lead ? 'lead' : membershipStatus === 'ended' ? 'former' : 'member', membershipStatus,
      homeClub: pilot ? pick(pilotBranches) : pick(branches).id, pilotGroup: pilot,
      importedAt: agoIso(i < 200 ? 82 : 24), importId: i < 200 ? 'imp_1' : 'imp_2',
    });
  }

  // ---------- משתמשי LOOP ----------
  let userSeq = 100000;
  const users = [];
  const mkUser = (o) => {
    const createdAt = o.createdAt;
    const marketing = rnd() < 0.55;
    const u = {
      id: `LP-${++userSeq}`, phone: o.phone, firstName: o.firstName, lastName: o.lastName, email: o.email || '', createdAt,
      hpId: o.hpId || null, termsVersion: createdAt < agoIso(30) ? '1.0' : '1.1', termsAt: createdAt, marketing, marketingAt: createdAt,
      consentLog: [{ type: 'terms', value: true, version: createdAt < agoIso(30) ? '1.0' : '1.1', at: createdAt }, { type: 'marketing', value: marketing, at: createdAt }],
      notifPref: pick(['all', 'all', 'all', 'rewards', 'none']), appInstalled: true, blocked: null, kyc: 'none', walletFrozen: null, deletedAt: null,
    };
    users.push(u);
    return u;
  };
  const referrers = hpCustomers.slice(0, 27).map((h, i) => mkUser({ ...h, hpId: h.id, createdAt: agoIso(i < 15 ? int(70, 80) : int(18, 26), int(0, 20)) }));
  [40, 41, 42, 43].forEach((i) => mkUser({ ...hpCustomers[i], hpId: hpCustomers[i].id, createdAt: agoIso(int(5, 40), int(0, 20)) }));
  hpCustomers[40].membershipStatus = 'frozen'; hpCustomers[40].customerStatus = 'member';
  hpCustomers[41].membershipStatus = 'active'; hpCustomers[41].customerStatus = 'member';
  hpCustomers[42].membershipStatus = 'ended'; hpCustomers[42].customerStatus = 'former';

  // ---------- קמפיינים ----------
  const econ = (o) => ({ ...emptyEconomics(), ...o, version: 1, updatedAt: agoIso(o._ago || 30), updatedBy: 'יניב קנטור' });
  const baseCamp = { businessId: 'biz_hp', image: null, dateMode: 'range', endReason: null, exposures: 0, qrScans: 0, econHistory: [], recurrence: 'none', parentId: null, featured: false, rank: 0 };
  const campaigns = [
    {
      ...baseCamp, id: 'cmp_7', code: 'CMP-0007', title: 'מנוי שנתי – חברים מביאים חברים', status: 'active', featured: true, rank: 1,
      description: 'מנוי שנתי מלא לכל מתקני המועדון: חדר כושר, בריכה, סטודיו ושיעורים. מתאים למצטרפים חדשים בלבד.',
      terms: 'ההצעה למנוי יחיד בלבד, למצטרפים חדשים שלא היו מנויים ב-12 החודשים האחרונים. התגמול נזקף לארנק רק לאחר שהחבר/ה השלימ/ה רכישה, וזמין למשיכה בתום 21 יום. אין כפל מבצעים.',
      redemptionInfo: 'מגיעים לדלפק הקבלה במועדון שבחרתם עם תעודה מזהה, מציגים את מסך אישור הרכישה, והמנוי מופעל במקום.',
      shareMessage: 'היי! אני מתאמנ/ת ב-Motion Club וממליצ/ה לך על מנוי שנתי. מי שמצטרף דרכי מקבל ₪150 לארנק 🙌',
      startDate: day(-20), endDate: day(25), redeemUntil: day(40), branchIds: pilotBranches, purchaseCap: 60, exposures: 418, qrScans: 57,
      economics: econ({ basePrice: 3000, addons: [{ id: 'a1', name: 'ערכת פתיחה', price: 0, free: true }], referrerReward: { type: 'ils', value: 150 }, refereeReward: { type: 'ils', value: 150 }, loopFee: { type: 'ils', value: 150 }, terms: 'חלוקה שווה: ₪150 לממליץ, ₪150 למומלץ, ₪150 עמלת LOOP. היתרה מועברת ל-Motion Club בהתחשבנות שבועית.', _ago: 22 }),
      createdAt: agoIso(24), updatedAt: agoIso(6), activatedAt: agoIso(20),
    },
    {
      ...baseCamp, id: 'cmp_8', code: 'CMP-0008', title: 'מנוי זוגי לחורף', status: 'paused',
      description: 'שני מנויים שנתיים במחיר מיוחד, כולל אימון היכרות אישי לכל אחד.',
      terms: 'ההצעה לזוג מצטרפים חדשים בלבד. שני המנויים נפתחים באותו מועדון ובאותו מועד.',
      redemptionInfo: 'מגיעים יחד לדלפק הקבלה עם תעודות מזהות ומציגים את אישור הרכישה.',
      shareMessage: 'מצאתי לנו מבצע זוגי ב-Motion Club – שווה להציץ!',
      startDate: day(-12), endDate: day(18), redeemUntil: day(30), branchIds: ['br_ramat_aviv', 'br_herzliya'], purchaseCap: 25, exposures: 96, qrScans: 8,
      economics: econ({ basePrice: 5200, addons: [{ id: 'a1', name: 'אימון היכרות אישי', price: 0, free: true }], referrerReward: { type: 'ils', value: 250 }, refereeReward: { type: 'ils', value: 250 }, loopFee: { type: 'pct', value: 5 }, _ago: 13 }),
      createdAt: agoIso(15), updatedAt: agoIso(2), activatedAt: agoIso(12),
    },
    {
      ...baseCamp, id: 'cmp_9', code: 'CMP-0009', title: 'חודש ניסיון בפברואר', status: 'scheduled', recurrence: 'monthly',
      description: 'חודש ניסיון מלא במחיר סמלי, עם אפשרות להמשיך למנוי שנתי.',
      terms: 'למצטרפים חדשים בלבד. חודש אחד, ללא התחייבות.', redemptionInfo: 'מציגים את אישור הרכישה בדלפק הקבלה.', shareMessage: '',
      image: null, startDate: day(30), endDate: day(58), redeemUntil: day(70), branchIds: branches.map((b) => b.id), purchaseCap: '',
      economics: econ({ basePrice: 199, referrerReward: { type: 'ils', value: 40 }, refereeReward: { type: 'ils', value: 40 }, loopFee: { type: 'pct', value: 10 }, _ago: 3 }),
      createdAt: agoIso(4), updatedAt: agoIso(3), activatedAt: agoIso(3),
    },
    {
      ...baseCamp, id: 'cmp_6', code: 'CMP-0006', title: 'מבצע ההשקה', status: 'ended', endReason: 'date',
      description: 'מנוי שנתי במחיר השקה, לחברים של המנויים הראשונים.',
      terms: 'למצטרפים חדשים בלבד. התגמול זמין למשיכה בתום 21 יום.', redemptionInfo: 'מציגים את אישור הרכישה בדלפק הקבלה.', shareMessage: '',
      startDate: day(-76), endDate: day(-45), redeemUntil: day(-30), branchIds: pilotBranches, purchaseCap: 40, exposures: 302, qrScans: 21,
      economics: econ({ basePrice: 2400, referrerReward: { type: 'ils', value: 100 }, refereeReward: { type: 'ils', value: 100 }, loopFee: { type: 'pct', value: 5 }, _ago: 78 }),
      createdAt: agoIso(80), updatedAt: agoIso(45), activatedAt: agoIso(76),
    },
    {
      ...baseCamp, id: 'cmp_10', code: 'CMP-0010', title: 'מנוי סטודנט', status: 'draft',
      description: '', terms: '', redemptionInfo: '', shareMessage: '', startDate: '', endDate: '', redeemUntil: '', branchIds: [], purchaseCap: '',
      economics: { ...emptyEconomics() }, createdAt: agoIso(1), updatedAt: agoIso(1), activatedAt: null,
    },
  ];
  campaigns.forEach((c) => delete c.economics._ago);

  // ---------- המלצות, מומלצים ועסקאות ----------
  const recs = [], txs = [], rewards = [];
  let txSeq = 10000, rewSeq = 0;
  const token = () => Array.from({ length: 22 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[int(0, 31)]).join('');
  const mkTx = (rec, c, at, status) => {
    const e = calcEcon(c.economics);
    const tx = {
      id: `TX-${++txSeq}`, recId: rec.id, campaignId: c.id, buyerId: rec.refereeId, referrerId: rec.referrerId, amount: e.total,
      method: pick(['card', 'card', 'bit', 'applepay', 'applepay', 'googlepay']), installments: 1, providerRef: `PM-${int(10000000, 99999999)}`,
      invoiceNo: status === 'approved' ? `INV-${int(40000, 49999)}` : null, status, createdAt: iso(at), approvedAt: status === 'approved' ? iso(at + 9000) : null,
      refundedAt: null, refundReason: null, split: { referrer: e.referrer, referee: e.referee, fee: e.fee, hp: e.hp },
      hpNotifiedAt: status === 'approved' ? iso(at + 30000) : null, hpActivatedAt: null, settlementId: null, refundSettlementId: null,
      branchId: pick(c.branchIds), collectedBy: 'loop', codeId: null,
    };
    txs.push(tx);
    return tx;
  };
  const mkRewards = (tx) => {
    [['referrer', tx.referrerId, tx.split.referrer], ['referee', tx.buyerId, tx.split.referee]].forEach(([role, userId, amount]) => {
      if (!amount) return;
      const availMs = new Date(tx.approvedAt).getTime() + 21 * DAY;
      rewards.push({
        id: `RW-${String(++rewSeq).padStart(5, '0')}`, txId: tx.id, userId, role, amount, status: availMs <= NOW ? 'available' : 'pending',
        createdAt: tx.approvedAt, availableAt: new Date(availMs).toISOString(), withdrawalId: null, withdrawnAt: null, cancelledAt: null, note: '',
      });
    });
  };
  const genRecs = (c, n, startAgo, endAgo, pool) => {
    for (let i = 0; i < n; i++) {
      const ref = pool[Math.floor(Math.pow(rnd(), 1.6) * pool.length)];
      const sent = NOW - (endAgo + rnd() * (startAgo - endAgo)) * DAY;
      const rec = { id: `rec_${recs.length + 1}`, token: token(), campaignId: c.id, referrerId: ref.id, channel: pick(['whatsapp', 'whatsapp', 'whatsapp', 'sms', 'other']), sentAt: iso(sent), openedAt: null, refereeId: null, registeredAt: null, purchasedAt: null, status: 'sent', econVersion: 1 };
      recs.push(rec);
      const opened = sent + int(4, 1800) * 60000;
      if (rnd() > 0.68 || opened > NOW) continue;
      rec.openedAt = iso(opened); rec.status = 'opened';
      const reg = opened + int(3, 1200) * 60000;
      if (rnd() > 0.56 || reg > NOW) continue;
      const u = mkUser({ phone: phone(), firstName: recs.length === 3 ? 'יואב' : pick(FIRST), lastName: recs.length === 3 ? 'כהן' : pick(LAST), email: rnd() < 0.6 ? `friend${users.length}@example.com` : '', createdAt: iso(reg) });
      rec.refereeId = u.id; rec.registeredAt = iso(reg); rec.status = 'registered';
      const buy = reg + int(10, 5000) * 60000;
      if (rnd() > 0.52 || buy > NOW - 3600000) continue;
      rec.purchasedAt = iso(buy); rec.status = 'purchased';
      const tx = mkTx(rec, c, buy, 'approved');
      tx.hpActivatedAt = buy < NOW - 3 * DAY ? iso(buy + int(2, 40) * 3600000) : null;
      mkRewards(tx);
    }
  };
  genRecs(campaigns[3], 62, 76, 46, referrers.slice(0, 15));
  genRecs(campaigns[0], 96, 20, 0.2, referrers);
  genRecs(campaigns[1], 20, 12, 2.5, referrers.slice(0, 12));

  // עסקאות חריגות: בבדיקה, נכשלה
  const regOpen = recs.filter((r) => r.campaignId === 'cmp_7' && r.status === 'registered');
  if (regOpen[0]) mkTx(regOpen[0], campaigns[0], NOW - 25 * 60000, 'pending');
  if (regOpen[1]) mkTx(regOpen[1], campaigns[0], NOW - 4 * 3600000, 'pending');
  if (regOpen[2]) mkTx(regOpen[2], campaigns[0], NOW - 30 * 3600000, 'failed');

  // ---------- משיכות ----------
  const withdrawals = [];
  let wdSeq = 2000;
  const byUser = {};
  rewards.filter((r) => r.status === 'available').forEach((r) => (byUser[r.userId] ||= []).push(r));
  const holders = Object.entries(byUser).sort((a, b) => b[1].length - a[1].length);
  holders.slice(0, 11).forEach(([userId, list], i) => {
    const u = users.find((x) => x.id === userId);
    const kind = i < 7 ? 'paid' : i < 10 ? 'requested' : 'failed';
    const reqAt = kind === 'paid' ? agoIso(int(6, 18), int(0, 20)) : agoIso(int(0, 2), int(1, 20));
    const wd = {
      id: `WD-${++wdSeq}`, userId, amount: list.reduce((s, r) => s + r.amount, 0), debtOffset: 0, status: kind, requestedAt: reqAt,
      processedAt: kind === 'requested' ? null : iso(new Date(reqAt).getTime() + int(2, 30) * 3600000), paymeRef: kind === 'paid' ? `PO-${int(100000, 999999)}` : null,
      failReason: kind === 'failed' ? 'פרטי חשבון הבנק שגויים (נדחה ע"י PayMe)' : null, rewardIds: list.map((r) => r.id), by: kind === 'requested' ? null : 'אבי זיו',
    };
    withdrawals.push(wd);
    u.kyc = i === 9 ? 'pending' : 'verified';
    list.forEach((r) => { r.withdrawalId = wd.id; r.status = kind === 'paid' ? 'withdrawn' : 'in_withdrawal'; r.withdrawnAt = kind === 'paid' ? wd.processedAt : null; });
  });
  holders.slice(11, 15).forEach(([userId]) => { users.find((x) => x.id === userId).kyc = 'verified'; });

  // ---------- זיכויים והכחשת עסקה ----------
  const cancelRewards = (tx, at, note) => rewards.filter((r) => r.txId === tx.id).forEach((r) => {
    if (r.status === 'withdrawn') { r.status = 'debt'; r.note = `${note} לאחר משיכה`; }
    else if (r.status !== 'in_withdrawal') { r.status = 'cancelled'; r.note = note; }
    r.cancelledAt = at;
  });
  const withdrawnTx = txs.find((t) => t.campaignId === 'cmp_6' && rewards.some((r) => r.txId === t.id && r.role === 'referrer' && r.status === 'withdrawn'));
  if (withdrawnTx) { withdrawnTx.status = 'refunded'; withdrawnTx.refundedAt = agoIso(9); withdrawnTx.refundReason = 'ביטול מנוי לבקשת הלקוח (אושר ע"י Motion Club)'; cancelRewards(withdrawnTx, withdrawnTx.refundedAt, 'העסקה זוכתה'); }
  const recentTx = txs.filter((t) => t.campaignId === 'cmp_7' && t.status === 'approved');
  if (recentTx[2]) { const t = recentTx[2]; t.status = 'refunded'; t.refundedAt = agoIso(1, 5); t.refundReason = 'חיוב כפול – הלקוח רכש גם בסניף'; cancelRewards(t, t.refundedAt, 'העסקה זוכתה'); }
  if (recentTx[5]) { const t = recentTx[5]; t.status = 'chargeback'; t.refundedAt = agoIso(3); t.refundReason = 'הכחשת עסקה מחברת האשראי'; cancelRewards(t, t.refundedAt, 'הכחשת עסקה'); }

  // ---------- התחשבנות עם העסק ----------
  const settled = txs.filter((t) => t.campaignId === 'cmp_6' && t.approvedAt && t.approvedAt < agoIso(44));
  settled.forEach((t) => (t.settlementId = 'ST-301'));
  const settlements = [{
    id: 'ST-301', businessId: 'biz_hp', from: day(-76), to: day(-45), txIds: settled.map((t) => t.id), refundTxIds: [],
    gross: settled.reduce((s, t) => s + t.amount, 0), hpShare: settled.reduce((s, t) => s + t.split.hp, 0), deductions: 0, owedToLoop: 0,
    net: settled.reduce((s, t) => s + t.split.hp, 0), status: 'transferred', createdAt: agoIso(43), transferredAt: agoIso(41), ref: 'העברה בנקאית 558210', by: 'אבי זיו',
  }];

  // ---------- חריגים במשתמשים ----------
  const referees = users.filter((u) => !u.hpId);
  if (referees[5]) referees[5].blocked = { at: agoIso(2, 3), reason: '3 ניסיונות שגויים להזנת קוד אימות (OTP)' };
  if (referees[11]) referees[11].blocked = { at: agoIso(0, 6), reason: '3 ניסיונות שגויים להזנת קוד אימות (OTP)' };
  referrers[2].walletFrozen = { at: agoIso(4), reason: 'חשד להמלצות פיקטיביות: כמה רכישות מאותו אמצעי תשלום', by: 'אבי זיו' };
  referrers[4].marketing = false; referrers[4].marketingAt = agoIso(8);
  referrers[4].consentLog.push({ type: 'marketing', value: false, at: agoIso(8) });


  // ---------- עסק שני: מודל קוד מימוש במועדון + הוראת קבע ----------
  const nsBranches = ['br_ns_tlv', 'br_ns_rg'];
  const nsCustomers = [];
  for (let i = 0; i < 36; i++) {
    const active = i < 26;
    nsCustomers.push({
      id: `NS-${5000 + i * 3}`, businessId: 'biz_ns', firstName: pick(FIRST), lastName: pick(LAST), phone: phone(), email: rnd() < 0.6 ? `ns${i + 1}@example.com` : '',
      gender: pick(['f', 'f', 'm', null]), birthYear: int(1970, 2003), address: pick(['תל אביב', 'רמת גן', 'גבעתיים']),
      customerStatus: active ? 'member' : 'former', membershipStatus: active ? 'active' : 'ended', homeClub: pick(nsBranches), pilotGroup: i < 14,
      importedAt: agoIso(14), importId: 'imp_3',
    });
  }
  hpCustomers.push(...nsCustomers);
  const nsReferrers = nsCustomers.slice(0, 8).map((h) => mkUser({ ...h, hpId: h.id, createdAt: agoIso(int(9, 13), int(0, 20)) }));
  const nsCamp = {
    ...baseCamp, businessId: 'biz_ns', id: 'cmp_ns1', code: 'NS-0001', title: 'כרטיסייה חודשית – חברה מביאה חברה', status: 'active', featured: true, rank: 2, recurrence: 'monthly',
    description: 'מנוי חודשי בהוראת קבע לכל שיעורי היוגה והפילאטיס, עם שיעור ניסיון ראשון במתנה.',
    terms: 'למצטרפות ולמצטרפים חדשים בלבד. התשלום מתבצע בסטודיו בהוראת קבע. התגמול נזקף לארנק לאחר מימוש הקוד בסטודיו.',
    redemptionInfo: 'מציגים את קוד המימוש בדלפק הסטודיו, משלמים במקום, והמנוי נפתח.', shareMessage: 'בואי לנסות איתי יוגה בסטודיו נשימה 🧘',
    startDate: day(-10), endDate: day(20), redeemUntil: day(35), branchIds: nsBranches, purchaseCap: '', exposures: 71, qrScans: 12,
    economics: econ({ basePrice: 320, paymentModel: 'code', codeValidityDays: 21, recurring: { enabled: true, months: 6 }, addons: [{ id: 'a1', name: 'שיעור ניסיון', price: 0, free: true }], referrerReward: { type: 'ils', value: 120 }, refereeReward: { type: 'ils', value: 80 }, loopFee: { type: 'pct', value: 6 }, terms: 'העסק גובה בעצמו. LOOP מחייבת את העסק בתגמולים ובעמלה בהתחשבנות חודשית.', _ago: 11 }),
    createdAt: agoIso(12), updatedAt: agoIso(10), activatedAt: agoIso(10),
  };
  delete nsCamp.economics._ago;
  campaigns.push(nsCamp, {
    ...baseCamp, businessId: 'biz_ns', id: 'cmp_ns2', code: 'NS-0002', title: 'סדנת נשימה לזוגות', status: 'draft',
    description: '', terms: '', redemptionInfo: '', shareMessage: '', startDate: '', endDate: '', redeemUntil: '', branchIds: [], purchaseCap: '',
    economics: { ...emptyEconomics() }, createdAt: agoIso(2), updatedAt: agoIso(2), activatedAt: null,
  });
  const codes = [];
  const codeStr = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[int(0, 31)]).join('');
  for (let i = 0; i < 22; i++) {
    const ref = nsReferrers[Math.floor(Math.pow(rnd(), 1.5) * nsReferrers.length)];
    const sent = NOW - (0.3 + rnd() * 9.5) * DAY;
    const rec = { id: `rec_${recs.length + 1}`, token: token(), campaignId: nsCamp.id, referrerId: ref.id, channel: pick(['whatsapp', 'whatsapp', 'sms', 'other']), sentAt: iso(sent), openedAt: null, refereeId: null, registeredAt: null, purchasedAt: null, status: 'sent', econVersion: 1 };
    recs.push(rec);
    const opened = sent + int(5, 900) * 60000;
    if (rnd() > 0.75 || opened > NOW) continue;
    rec.openedAt = iso(opened); rec.status = 'opened';
    const reg = opened + int(3, 600) * 60000;
    if (rnd() > 0.7 || reg > NOW) continue;
    const u = mkUser({ phone: phone(), firstName: pick(FIRST), lastName: pick(LAST), email: `nsfriend${i}@example.com`, createdAt: iso(reg) });
    rec.refereeId = u.id; rec.registeredAt = iso(reg); rec.status = 'registered';
    const code = { id: `cd_${codes.length + 1}`, code: `NS-${codeStr()}`, recId: rec.id, campaignId: nsCamp.id, refereeId: u.id, referrerId: ref.id, status: 'issued', issuedAt: iso(reg + 60000), expiresAt: new Date(reg + 21 * DAY).toISOString(), redeemedAt: null, redeemedBy: null, branchId: null, txId: null };
    codes.push(code);
    const buy = reg + int(600, 5000) * 60000;
    if (rnd() > 0.6 || buy > NOW - 3600000) continue;
    rec.purchasedAt = iso(buy); rec.status = 'purchased';
    const tx = mkTx(rec, nsCamp, buy, 'approved');
    Object.assign(tx, { method: 'club', collectedBy: 'business', providerRef: code.code, invoiceNo: null, hpActivatedAt: tx.approvedAt, hpNotifiedAt: null, codeId: code.id });
    Object.assign(code, { status: 'redeemed', redeemedAt: tx.approvedAt, redeemedBy: 'מאיה רוזן', branchId: tx.branchId, txId: tx.id });
    mkRewards(tx);
  }

  // ---------- ייבוא, תקנון, Push, התראות, צוות ----------
  const imports = [
    { id: 'imp_1', businessId: 'biz_hp', fileName: 'motion_customers_2026-11.csv', at: agoIso(82), by: 'יניב קנטור', total: 212, valid: 200, errors: 9, duplicates: 3, created: 200, updated: 0, rematched: 0 },
    { id: 'imp_2', businessId: 'biz_hp', fileName: 'motion_customers_update.xlsx', at: agoIso(24), by: 'עמית שגב', total: 244, valid: 240, errors: 3, duplicates: 1, created: 40, updated: 200, rematched: 2 },
    { id: 'imp_3', businessId: 'biz_ns', fileName: 'neshima_members.csv', at: agoIso(14), by: 'עמית שגב', total: 37, valid: 36, errors: 1, duplicates: 0, created: 36, updated: 0, rematched: 0 },
  ];
  const terms = [
    { id: 'tv_1', version: '1.0', title: 'תקנון ותנאי שימוש', body: TERMS_BODY.replace('21 יום', '30 יום'), status: 'archived', createdAt: agoIso(95), publishedAt: agoIso(90), by: 'יניב קנטור', requireReconsent: false },
    { id: 'tv_2', version: '1.1', title: 'תקנון ותנאי שימוש', body: TERMS_BODY, status: 'active', createdAt: agoIso(32), publishedAt: agoIso(30), by: 'יניב קנטור', requireReconsent: false },
    { id: 'tv_3', version: '1.2', title: 'תקנון ותנאי שימוש', body: TERMS_BODY + '\n\n8. משיכת כספים\nמשיכה מהארנק מותנית בסכום מינימלי של ₪50 ובאימות זהות אצל ספק התשלומים.', status: 'draft', createdAt: agoIso(2), publishedAt: null, by: 'עמית שגב', requireReconsent: true },
  ];
  const pushes = [
    { id: 'push_1', campaignId: 'cmp_6', text: 'הקמפיין הראשון באוויר! המליצו לחברים וקבלו ₪100 על כל הצטרפות.', sentAt: agoIso(75), by: 'יניב קנטור', recipients: 15, delivered: 12 },
    { id: 'push_2', campaignId: 'cmp_7', text: 'קמפיין חדש: מנוי שנתי. ₪150 לכם ו-₪150 לחבר על כל הצטרפות 💪', sentAt: agoIso(20), by: 'יניב קנטור', recipients: 27, delivered: 21 },
    { id: 'push_3', campaignId: 'cmp_7', text: 'נשארו עוד מקומות בקמפיין השנתי. למי עוד לא שלחתם?', sentAt: agoIso(6), by: 'עמית שגב', recipients: 27, delivered: 22 },
  ];
  const templates = [
    { id: 'nt_1', event: 'קמפיין חדש עלה לאוויר', audience: 'ממליצים זכאים', channel: 'push', title: 'קמפיין חדש מחכה לך', body: '{שם הקמפיין}: המליצו לחברים וקבלו {תגמול}.', target: 'מסך קמפיין – ממליץ', enabled: true },
    { id: 'nt_2', event: 'חבר נרשם מהמלצה', audience: 'ממליץ', channel: 'push', title: '{שם החבר} נרשם/ה בזכותך', body: 'עוד צעד אחד והתגמול אצלך.', target: 'ההמלצות שלי', enabled: true },
    { id: 'nt_3', event: 'חבר רכש (עסקה אושרה)', audience: 'ממליץ', channel: 'push', title: '{שם החבר} רכש/ה בזכותך!', body: '{סכום} נכנסו לארנק שלך ויהיו זמינים למשיכה בעוד 21 יום.', target: 'ארנק', enabled: true },
    { id: 'nt_4', event: 'תגמול נזקף לארנק המומלץ', audience: 'מומלץ', channel: 'push', title: 'קיבלת {סכום} לארנק', body: 'תודה שהצטרפת. הסכום יהיה זמין למשיכה בעוד 21 יום.', target: 'ארנק', enabled: true },
    { id: 'nt_5', event: 'אישור הזמנה', audience: 'מומלץ (רוכש)', channel: 'email', title: 'אישור הזמנה – {שם הקמפיין}', body: 'מספר עסקה {מספר עסקה}. למימוש: {אופן המימוש}.', target: 'אישור רכישה', enabled: true },
    { id: 'nt_6', event: 'תגמול הפך לזמין למשיכה', audience: 'ממליץ / מומלץ', channel: 'push', title: '{סכום} זמינים למשיכה', body: 'אפשר למשוך את הכסף לחשבון הבנק מתוך הארנק.', target: 'ארנק', enabled: true },
    { id: 'nt_7', event: 'תזכורת על תגמול שממתין (למי שלא אישר התראות)', audience: 'ממליץ / מומלץ', channel: 'sms', title: '', body: 'מחכים לך {סכום} בארנק LOOP. כניסה: {קישור}', target: 'ארנק', enabled: true },
    { id: 'nt_8', event: 'משיכה הועברה', audience: 'ממליץ / מומלץ', channel: 'push', title: 'הכסף בדרך אליך', body: '{סכום} הועברו לחשבון הבנק שלך.', target: 'ארנק', enabled: true },
    { id: 'nt_9', event: 'משיכה נכשלה', audience: 'ממליץ / מומלץ', channel: 'push', title: 'המשיכה לא הושלמה', body: 'יש לעדכן את פרטי החשבון ולנסות שוב.', target: 'ארנק', enabled: true },
    { id: 'nt_10', event: 'תגמול בוטל (העסקה זוכתה)', audience: 'ממליץ / מומלץ', channel: 'push', title: 'עדכון על תגמול', body: 'העסקה של {שם החבר} בוטלה, ולכן התגמול בגינה בוטל.', target: 'ההמלצות שלי', enabled: true },
    { id: 'nt_11', event: 'המומלץ כבר מנוי', audience: 'ממליץ', channel: 'push', title: 'תודה שרצית להמליץ', body: '{שם החבר} כבר מנוי/ה. אפשר להמליץ לחברים אחרים.', target: 'בית הממליץ', enabled: true },
    { id: 'nt_12', event: 'רכישה חדשה (להפעלת מנוי)', audience: 'Motion Club', channel: 'email', title: 'רכישה חדשה דרך LOOP – {מספר עסקה}', body: 'פרטי הרוכש: {שם}, {טלפון}. קמפיין {קוד קמפיין}, סניף {סניף}. נא להפעיל את המנוי.', target: '—', enabled: true },
  ];
  const admins = [
    { id: 'adm_1', name: 'יניב קנטור', email: 'yaniv@loop.app', password: 'loop1234', role: 'admin', canEditEconomics: true, twoFactor: false, active: true, lastLogin: agoIso(0, 3), failed: 0, lockedUntil: null, createdAt: agoIso(100) },
    { id: 'adm_3', name: 'אבי זיו', email: 'avi@loop.app', password: 'loop1234', role: 'editor', canEditEconomics: false, twoFactor: true, active: true, lastLogin: agoIso(0, 20), failed: 0, lockedUntil: null, createdAt: agoIso(60) },
    { id: 'adm_2', name: 'עמית שגב', email: 'amit@loop.app', password: 'loop1234', role: 'finance', canEditEconomics: true, twoFactor: false, active: true, lastLogin: agoIso(1, 2), failed: 0, lockedUntil: null, createdAt: agoIso(90) },
    { id: 'adm_5', name: 'שרון דיין', email: 'sharon@motionclub.example', password: 'loop1234', role: 'biz_network', businessId: 'biz_hp', branchId: null, canEditEconomics: false, twoFactor: false, active: true, lastLogin: agoIso(2, 4), failed: 0, lockedUntil: null, createdAt: agoIso(20) },
    { id: 'adm_6', name: 'אלי נגר', email: 'eli@motionclub.example', password: 'loop1234', role: 'biz_branch', businessId: 'biz_hp', branchId: 'br_herzliya', canEditEconomics: false, twoFactor: false, active: true, lastLogin: agoIso(1, 7), failed: 0, lockedUntil: null, createdAt: agoIso(20) },
    { id: 'adm_7', name: 'מאיה רוזן', email: 'maya@neshima.example', password: 'loop1234', role: 'biz_network', businessId: 'biz_ns', branchId: null, canEditEconomics: false, twoFactor: false, active: true, lastLogin: agoIso(0, 5), failed: 0, lockedUntil: null, createdAt: agoIso(12) },
  ];
  const categories = [
    { id: 'cat_fitness', name: 'כושר ובריאות', color: '#5b4bff', active: true, order: 1 },
    { id: 'cat_wellness', name: 'יוגה ו-Wellness', color: '#0e9f6e', active: true, order: 2 },
    { id: 'cat_beauty', name: 'טיפוח ויופי', color: '#d6336c', active: true, order: 3 },
    { id: 'cat_food', name: 'מסעדות וקפה', color: '#d98a00', active: false, order: 4 },
  ];
  const posts = [
    { id: 'post_1', type: 'story', title: 'דנה הביאה 4 חברות וקיבלה ₪600', body: 'איך המלצה אחת בוואטסאפ הפכה לקבוצת אימון קבועה.', businessId: 'biz_hp', campaignId: 'cmp_7', status: 'published', publishAt: agoIso(5), pinned: true, views: 412, likes: 37, by: 'עמית שגב' },
    { id: 'post_2', type: 'tip', title: '3 דרכים לשתף המלצה שבאמת עובדת', body: 'הודעה אישית, שעה נכונה, ולמי שבאמת חיפש.', businessId: null, campaignId: null, status: 'published', publishAt: agoIso(9), pinned: false, views: 268, likes: 21, by: 'עמית שגב' },
    { id: 'post_3', type: 'promo', title: 'חדש ב-LOOP: סטודיו נשימה', body: 'יוגה ופילאטיס בקבוצות קטנות. ממליצים וחוסכים.', businessId: 'biz_ns', campaignId: 'cmp_ns1', status: 'published', publishAt: agoIso(8), pinned: false, views: 143, likes: 9, by: 'יניב קנטור' },
    { id: 'post_4', type: 'tip', title: 'מה קורה אחרי שהחבר רכש?', body: 'התגמול נכנס לארנק, ואחרי 21 יום אפשר למשוך אותו לחשבון הבנק.', businessId: null, campaignId: null, status: 'draft', publishAt: null, pinned: false, views: 0, likes: 0, by: 'עמית שגב' },
  ];
  const gamification = {
    enabled: true, points: { send: 5, registered: 20, purchased: 100 },
    levels: [
      { id: 'lv_1', name: 'מתחיל/ה', minPurchases: 0, perk: 'גישה לכל הקמפיינים' },
      { id: 'lv_2', name: 'ממליץ/ה פעיל/ה', minPurchases: 2, perk: 'תג בפרופיל' },
      { id: 'lv_3', name: 'שגריר/ה', minPurchases: 4, perk: 'גישה מוקדמת לקמפיינים חדשים' },
      { id: 'lv_4', name: 'אלוף/ת LOOP', minPurchases: 7, perk: 'בונוס ₪100 חד-פעמי' },
    ],
    badges: [
      { id: 'bd_1', name: 'המלצה ראשונה', rule: 'sent', threshold: 1, enabled: true },
      { id: 'bd_2', name: 'חבר ראשון הצטרף', rule: 'purchased', threshold: 1, enabled: true },
      { id: 'bd_3', name: 'חמישייה', rule: 'purchased', threshold: 5, enabled: true },
      { id: 'bd_4', name: 'משתף סדרתי', rule: 'sent', threshold: 10, enabled: true },
    ],
  };
  const discover = { mode: 'manual', weights: { conversion: 50, reward: 30, recency: 20 } };
  const automations = [
    { id: 'au_cap', type: 'cap_alert', enabled: true, params: { percent: 80 }, runs: 0, lastRunAt: null, state: {} },
    { id: 'au_wd', type: 'auto_approve_withdrawal', enabled: false, params: { maxAmount: 300 }, runs: 0, lastRunAt: null, state: {} },
    { id: 'au_refund', type: 'pause_on_refund_rate', enabled: false, params: { percent: 25, minPurchases: 8 }, runs: 0, lastRunAt: null, state: {} },
    { id: 'au_bonus', type: 'referrer_bonus', enabled: false, params: { every: 3, amount: 100 }, runs: 0, lastRunAt: null, state: {} },
    { id: 'au_remind', type: 'remind_unopened', enabled: true, params: { days: 3 }, runs: 0, lastRunAt: null, state: {} },
    { id: 'au_expire', type: 'expire_codes', enabled: true, params: {}, runs: 0, lastRunAt: null, state: {} },
  ];
  const A = (days, hours, actor, action, entity, entityId, summary, before, after) => ({ id: `au_${days}_${hours}_${entityId}`, at: agoIso(days, hours), actor, action, entity, entityId, summary, before: before ?? null, after: after ?? null });
  const audit = [
    A(0, 5, 'מערכת', 'חסימה', 'משתמש', referees[11]?.id || '-', 'משתמש נחסם אחרי 3 ניסיונות OTP שגויים'),
    A(1, 5, 'אבי זיו', 'זיכוי', 'עסקה', recentTx[2]?.id || '-', 'זיכוי עסקה: חיוב כפול – הלקוח רכש גם בסניף', { status: 'approved' }, { status: 'refunded' }),
    A(2, 4, 'עמית שגב', 'השהיה', 'קמפיין', 'CMP-0008', 'הקמפיין "מנוי זוגי לחורף" הושהה', { status: 'active' }, { status: 'paused' }),
    A(3, 2, 'מערכת', 'הכחשת עסקה', 'עסקה', recentTx[5]?.id || '-', 'התקבלה הכחשת עסקה מ-PayMe; התגמולים בוטלו'),
    A(4, 1, 'אבי זיו', 'הקפאת ארנק', 'משתמש', referrers[2].id, 'הארנק הוקפא: חשד להמלצות פיקטיביות'),
    A(6, 3, 'עמית שגב', 'שליחת Push', 'קמפיין', 'CMP-0007', 'נשלח Push ל-27 ממליצים'),
    A(13, 2, 'יניב קנטור', 'הגדרות כלכליות', 'קמפיין', 'CMP-0008', 'נשמרו הגדרות כלכליות (גרסה 1)', null, { basePrice: 5200, referrerReward: '₪250', refereeReward: '₪250', loopFee: '5%' }),
    A(20, 1, 'יניב קנטור', 'הפעלה', 'קמפיין', 'CMP-0007', 'הקמפיין "מנוי שנתי – חברים מביאים חברים" הופעל', { status: 'draft' }, { status: 'active' }),
    A(24, 0, 'עמית שגב', 'ייבוא', 'מאגר לקוחות', 'imp_2', 'יובאו 240 שורות תקינות (40 חדשות, 200 עודכנו)'),
    A(30, 0, 'יניב קנטור', 'פרסום תקנון', 'תקנון', '1.1', 'גרסה 1.1 פורסמה כגרסה הפעילה'),
    A(41, 0, 'אבי זיו', 'התחשבנות', 'התחשבנות', 'ST-301', 'התחשבנות ST-301 סומנה כהועברה ל-Motion Club'),
  ];

  return {
    schema: SCHEMA, session: null, theme: 'light', businessId: 'biz_hp',
    businesses, campaigns, hpCustomers, users, recs, txs, rewards, withdrawals, imports, terms, pushes, templates, admins, audit, settlements,
    codes, categories, posts, gamification, discover, automations, autoLog: [],
    reports: [{ id: 'rp_1', at: agoIso(7), by: 'יניב קנטור', from: day(-14), to: day(-7), rows: 38, campaignId: '' }],
    settings: { rewardHoldDays: 21, minWithdrawal: 50, linkValidityDays: 30, attribution: 'first', otpMaxAttempts: 3, otpBlock: 'permanent', reminderEveryDays: 14, reminderDurationDays: 30, hpReportFrequency: 'weekly', sessionHours: 8, installmentsAllowed: false },
    counters: { user: userSeq, tx: txSeq, wd: wdSeq, st: 301, rw: rewSeq, code: codes.length },
  };
}
