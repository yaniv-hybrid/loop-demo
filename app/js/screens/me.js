// ההמלצות שלי (C-12), ארנק ומשיכה, התראות, פרופיל והגדרות (C-13), תקנון.
import { html, useState, useEffect } from '../../../js/lib.js';
import {
  db, meUser, myRecs, campaign, bizById, recTag, stepOf, STEPS, friendName, myGame, wallet, rewardsOfUser, withdrawalsOfUser, isReferrer, notifications,
  markNotificationsSeen, BANKS, payoutErrors, savePayout, requestWithdrawal, updateProfile, setMarketing, setNotifPref, deleteAccount, logout, activeTerms,
  memberships, isEligible, branchName, nameErrors, emailError, liveCampaigns, canRecommend, txOfRec, eligibleBizIds,
} from '../data.js';
import { money, fmtDate, fullName, fmtPhone, ago, fmtDateTime } from '../../../js/logic.js';
import { Ic, Top, Btn, Tag, Field, Ring, Loop4, Toggle, Seg, Avatar, ask, toast, report, go, useBusy, notify } from '../ui.js';

const CH = { whatsapp: 'WhatsApp', sms: 'SMS', other: 'שיתוף' };

// ---------- C-12 ההמלצות שלי ----------
export function Recs() {
  const u = meUser();
  const recs = myRecs(u);
  const g = myGame(u);
  const w = wallet(u.id);
  const [filter, setFilter] = useState('all');
  if (!isReferrer(u) && !recs.length) return html`<div class="page with-tabs"><div class="pad" style="height:62px"></div>
    <div class="pad stagger"><h1 class="h-xl">ההמלצות שלי</h1>
      <div class="card mt-24 center" style="padding:34px 22px"><${Ring} size=${96} stroke=${9} value=${0}><${Ic} n="loop" s=${30} /><//>
        <div class="h-sm mt-16">המלצות פתוחות למנויים פעילים</div><p class="small mute">כשיזוהה אצלך מנוי פעיל באחד העסקים, תוכל/י להמליץ לחברים ולעקוב כאן אחרי כל המלצה.</p></div></div></div>`;
  const by = {};
  const list = recs.filter((r) => filter === 'all' || (filter === 'open' ? r.status !== 'purchased' : r.status === 'purchased'));
  list.forEach((r) => (by[r.campaignId] ||= []).push(r));
  const registered = recs.filter((r) => r.registeredAt).length, bought = recs.filter((r) => r.status === 'purchased').length;
  const earned = rewardsOfUser(u).filter((r) => r.role !== 'referee' && !['cancelled', 'debt'].includes(r.status)).reduce((s, r) => s + r.amount, 0);
  const bestLive = liveCampaigns().find((c) => canRecommend(u, c));
  return html`<div class="page with-tabs">
    <div class="pad" style="height:62px;display:flex;align-items:center"><span class="eyebrow">מעקב</span></div>
    <div class="pad stagger">
      <h1 class="h-xl">ההמלצות שלי</h1>
      <div class="ink-card mt-16">
        <div class="row between" style="align-items:flex-end">
          <div><div class="tiny mute" style="font-weight:700">הרווחת עד היום</div><div class="amount mt-8" style="font-size:44px;color:var(--lime)">${money(earned)}</div></div>
          ${g.enabled && html`<${Ring} size=${78} stroke=${7} value=${g.progress} track="rgba(243,239,230,.14)" color="var(--lime)"><div class="tiny" style="font-weight:700;line-height:1.2">${g.level.name}</div><//>`}
        </div>
        <div class="row mt-24" style="gap:0">
          ${[['שלחת', recs.length], ['נרשמו', registered], ['הצטרפו', bought]].map(([l, n], i) => html`<div class="grow" style=${i ? 'border-right:1px solid rgba(243,239,230,.14);padding-right:14px' : ''}><div class="amount" style="font-size:28px">${n}</div><div class="tiny mute" style="font-weight:700">${l}</div></div>`)}
        </div>
        ${g.enabled && g.next && html`<div class="mt-16"><div class="bar"><i style=${`width:${Math.round(g.progress * 100)}%`}></i></div><div class="tiny mute mt-8">עוד ${g.toNext} הצטרפויות לרמת ${g.next.name}${g.next.perk ? ` · ${g.next.perk}` : ''}</div></div>`}
      </div>
      ${w.available > 0 && !u.payout && u.kyc !== 'verified' && html`<button class="lime-card press mt-12" style="border:0;width:100%;text-align:right;padding:18px" onClick=${() => go('/wallet/payout')}>
        <div class="row gap-12"><${Ic} n="gift" s=${26} /><div class="grow"><b>יש לך תגמול מאושר של ${money(w.available)}</b><div class="small">כדי לקבל אותו, הזן/י פרטי קבלת תשלום</div></div><${Ic} n="fwd" /></div>
      </button>`}
      ${g.enabled && g.badges.length > 0 && html`<div class="chips mt-16">${g.badges.map((b) => html`<span class=${`chip ${b.got ? 'on' : ''}`} style=${b.got ? '' : 'opacity:.55'} title=${b.got ? 'הושג' : `${b.have}/${b.threshold}`}><${Ic} n=${b.got ? 'trophy' : 'lock'} s=${15} />${b.name}</span>`)}</div>`}
      <div class="mt-24"><${Seg} value=${filter} onChange=${setFilter} options=${[['all', `הכול · ${recs.length}`], ['open', 'בתהליך'], ['done', 'הצטרפו']]} /></div>
      ${!list.length && html`<div class="card mt-16 center" style="padding:30px 20px">
        <div class="h-sm">${recs.length ? 'אין המלצות בסינון הזה' : 'עוד לא שלחת המלצות'}</div>
        ${!recs.length && bestLive && html`<div class="mt-16"><${Btn} kind="lime" class="sm" style="width:auto;margin:0 auto" onClick=${() => go(`/c/${bestLive.id}/share`)}>להמלצה ראשונה<//></div>`}
      </div>`}
      ${Object.entries(by).map(([cid, rs]) => { const c = campaign(cid); return html`<div class="mt-24">
        <div class="row between"><div><div class="h-sm" style="font-weight:600">${c?.title}</div><div class="tiny mute">${bizById(c?.businessId)?.name}</div></div><span class="tag">${rs.length}</span></div>
        <div class="col gap-8 mt-12">${rs.map((r) => { const t = recTag(r); return html`<div class="card" style="padding:16px">
          <div class="row between"><div class="row gap-12"><${Avatar} name=${friendName(r)} /><div><b>${friendName(r)}</b><div class="tiny mute">${CH[r.channel] || 'שיתוף'} · ${fmtDate(r.sentAt)}</div></div></div><${Tag} tone=${t.tone}>${t.label}<//></div>
          <div class="mt-16"><${Loop4} step=${stepOf(r)} labels=${STEPS} /></div>
        </div>`; })}</div>
      </div>`; })}
    </div>
  </div>`;
}

// ---------- ארנק ----------
const RW = { pending: ['ממתין', 'warm'], available: ['זמין', 'ok'], in_withdrawal: ['במשיכה', ''], withdrawn: ['נמשך', ''], cancelled: ['בוטל', 'bad'], debt: ['חוב לקיזוז', 'bad'] };
const WD = { requested: ['בטיפול', 'warm'], paid: ['הועברה', 'ok'], failed: ['נכשלה', 'bad'], rejected: ['נדחתה', 'bad'] };
export function Wallet() {
  const u = meUser();
  const w = wallet(u.id);
  const rewards = rewardsOfUser(u);
  const wds = withdrawalsOfUser(u);
  const [busy, run] = useBusy();
  const min = Number(db.settings.minWithdrawal) || 50;
  const nextRelease = rewards.filter((r) => r.status === 'pending').sort((a, b) => a.availableAt.localeCompare(b.availableAt))[0];
  const total = w.available + w.pending + w.in_withdrawal;
  const openWd = wds.find((x) => x.status === 'requested');
  const withdraw = async () => {
    if (!u.payout && u.kyc !== 'verified') return go('/wallet/payout');
    const ok = await ask({ title: `משיכה של ${money(w.available)}`, body: `הסכום יועבר לחשבון ${u.payout ? `${BANKS.find((b) => b[0] === u.payout.bank)?.[1] || ''} ****${u.payout.last4}` : 'הבנק שלך'}, בדרך כלל תוך 3 ימי עסקים.${w.debt ? ` חוב של ${money(w.debt)} יקוזז מהסכום.` : ''}`, confirm: 'אישור משיכה' });
    if (!ok) return;
    run(() => { if (report(requestWithdrawal(), 'הבקשה התקבלה')) notify({ title: 'LOOP', body: `בקשת משיכה של ${money(w.available)} בטיפול` }); }, 900);
  };
  const ref = (rw) => { const t = db.txs.find((x) => x.id === rw.txId); const c = t && campaign(t.campaignId); const other = t && db.users.find((x) => x.id === (rw.role === 'referrer' ? t.buyerId : t.referrerId)); return { c, other }; };
  return html`<div class="page with-tabs">
    <div class="pad" style="height:62px;display:flex;align-items:center;justify-content:center"><span class="eyebrow">ארנק</span></div>
    <div class="pad stagger">
      <div class="center">
        <${Ring} size=${220} stroke=${14} value=${total ? w.available / total : 0}>
          <div><div class="tiny mute" style="font-weight:700">זמין למשיכה</div><div class="amount mt-8" style="font-size:46px">${money(w.available)}</div>${w.pending > 0 && html`<div class="small soft mt-8">+ ${money(w.pending)} בדרך</div>`}</div>
        <//>
      </div>
      ${u.walletFrozen && html`<div class="card mt-16 row gap-12" style="background:var(--coral-soft);box-shadow:none"><${Ic} n="lock" /><div class="small"><b>הארנק מוקפא</b><div>לפרטים אפשר לפנות לתמיכה של LOOP.</div></div></div>`}
      ${w.debt > 0 && html`<div class="card mt-16 row gap-12" style="background:var(--warm-soft);box-shadow:none"><${Ic} n="info" /><div class="small">עסקה שזוכתה אחרי משיכה יצרה חוב של <b>${money(w.debt)}</b>. הוא יקוזז מהמשיכה הבאה.</div></div>`}
      <div class="mt-24">
        ${openWd ? html`<div class="card row gap-12"><${Ring} size=${44} stroke=${5} value=${0.6}><${Ic} n="clock" s=${16} /><//><div class="grow"><b>משיכה של ${money(openWd.amount)} בטיפול</b><div class="small mute">נשלחה ${ago(openWd.requestedAt)}</div></div></div>`
          : html`<${Btn} kind="lime" busy=${busy} disabled=${w.available < min || !!u.walletFrozen} onClick=${withdraw}><${Ic} n="bank" s=${20} />משיכה לחשבון הבנק<//>
          ${w.available < min && html`<div class="small mute center mt-8">${w.available > 0 ? `אפשר למשוך מ-${money(min)}` : nextRelease ? `${money(nextRelease.amount)} יהיו זמינים ב-${fmtDate(nextRelease.availableAt)}` : `סכום מינימלי למשיכה: ${money(min)}`}</div>`}`}
      </div>
      <div class="list mt-24">
        <button class="li" onClick=${() => go('/wallet/payout')}><span class="ico"><${Ic} n="bank" s=${20} /></span>
          <div class="main"><div class="ttl">פרטי קבלת תשלום</div><div class="sub">${u.payout ? `${BANKS.find((b) => b[0] === u.payout.bank)?.[1] || u.payout.bank} · סניף ${u.payout.branch} · ****${u.payout.last4}` : 'עוד לא הוזנו'}</div></div>
          ${u.kyc === 'verified' ? html`<span class="tag ok">מאומת</span>` : u.kyc === 'pending' ? html`<span class="tag warm">בבדיקה</span>` : u.kyc === 'rejected' ? html`<span class="tag bad">נדחה</span>` : html`<${Ic} n="fwd" s=${18} />`}
        </button>
      </div>
      <div class="card mt-12" style="padding:6px 18px">
        ${[['ממתין (21 יום אחרי הרכישה)', w.pending], ['זמין למשיכה', w.available], ['בתהליך משיכה', w.in_withdrawal], ['נמשך עד היום', w.withdrawn]].map(([l, v]) => html`<div class="money-row"><span class="soft small" style="font-weight:600">${l.replace('21', db.settings.rewardHoldDays)}</span><b class="num">${money(v)}</b></div>`)}
      </div>
      ${rewards.length > 0 && html`<div class="mt-32"><h2 class="h-md">תנועות</h2>
        <div class="list mt-12">${rewards.slice(0, 30).map((rw) => { const { c, other } = ref(rw); const [l, tone] = RW[rw.status]; return html`<div class="li">
          <span class="ico" style=${rw.role === 'referee' ? 'background:var(--lime)' : ''}><${Ic} n=${rw.role === 'referee' ? 'gift' : rw.role === 'bonus' ? 'trophy' : 'user'} s=${19} /></span>
          <div class="main"><div class="ttl">${rw.role === 'referee' ? 'הטבת הצטרפות' : rw.role === 'bonus' ? 'בונוס' : `${other?.firstName || 'חבר/ה'} הצטרף/ה`}</div><div class="sub">${c?.title || rw.note || ''} · ${fmtDate(rw.createdAt)}${rw.status === 'pending' ? ` · זמין ב-${fmtDate(rw.availableAt)}` : ''}</div></div>
          <div style="text-align:left"><div class="amount" style=${`font-size:18px;${['cancelled', 'debt'].includes(rw.status) ? 'text-decoration:line-through;opacity:.5' : ''}`}>+${money(rw.amount)}</div><span class=${`tag ${tone}`} style="height:20px;font-size:11px;margin-top:4px">${l}</span></div>
        </div>`; })}</div></div>`}
      ${wds.length > 0 && html`<div class="mt-32"><h2 class="h-md">משיכות</h2>
        <div class="list mt-12">${wds.map((x) => { const [l, tone] = WD[x.status]; return html`<div class="li"><span class="ico"><${Ic} n="bank" s=${19} /></span>
          <div class="main"><div class="ttl">${money(x.amount - (x.debtOffset || 0))}</div><div class="sub">${fmtDate(x.requestedAt)}${x.failReason ? ` · ${x.failReason}` : ''}</div></div><${Tag} tone=${tone}>${l}<//></div>`; })}</div></div>`}
      ${!rewards.length && html`<div class="card mt-24 center" style="padding:28px"><div class="h-sm">הארנק עוד ריק</div><div class="small mute mt-4">${isReferrer(u) ? 'כשחבר/ה מצטרף/ת בזכותך, התגמול מופיע כאן' : 'הטבות הצטרפות מחברים יופיעו כאן'}</div></div>`}
    </div>
  </div>`;
}

// ---------- פרטי קבלת תשלום ----------
export function Payout() {
  const u = meUser();
  const [p, setP] = useState({ holder: u.payout?.holder || fullName(u), idNumber: '', bank: u.payout?.bank || '', branch: u.payout?.branch || '', account: '' });
  const [err, setErr] = useState({});
  const [busy, run] = useBusy();
  const set = (k) => (e) => { const val = e.target.value.replace(k === 'holder' ? /[^\S ]/g : /\D/g, ''); setP((o) => ({ ...o, [k]: val })); setErr((o) => (o[k] ? { ...o, [k]: null } : o)); };
  const submit = () => {
    const e = payoutErrors(p); setErr(e);
    if (Object.keys(e).length) return;
    run(() => { if (report(savePayout(p), 'הפרטים נשמרו')) go('/wallet', true); }, 900);
  };
  return html`<div class="page">
    <${Top} title="פרטי קבלת תשלום" backTo="/wallet" />
    <div class="pad stagger">
      <p class="soft" style="margin:0;line-height:1.55">לחשבון הזה נעביר את הכסף מהארנק. הפרטים מאומתים מול ספק התשלומים, ונשמרות אצלנו רק 4 הספרות האחרונות.</p>
      ${u.kyc === 'rejected' && html`<div class="card mt-16" style="background:var(--coral-soft);box-shadow:none"><b>האימות נדחה.</b> <span class="small">יש לבדוק שהחשבון רשום על שמך ולנסות שוב.</span></div>`}
      <${Field} label="שם בעל/ת החשבון" error=${err.holder}><input class="input" maxlength="60" value=${p.holder} onInput=${(e) => { const x = e.target.value; setP((o) => ({ ...o, holder: x })); }} /><//>
      <${Field} label="מספר תעודת זהות" error=${err.idNumber}><input class="input ltr" style="display:block;text-align:right" inputmode="numeric" maxlength="9" value=${p.idNumber} onInput=${set('idNumber')} /><//>
      <${Field} label="בנק" error=${err.bank}><select class="input select" value=${p.bank} onChange=${(e) => { { const x = e.target.value; setP((o) => ({ ...o, bank: x })); } setErr({ ...err, bank: null }); }}><option value="">בחירת בנק</option>${BANKS.map(([v, l]) => html`<option value=${v}>${l} (${v})</option>`)}</select><//>
      <div class="row gap-16" style="align-items:flex-start">
        <div style="width:110px"><${Field} label="סניף" error=${err.branch}><input class="input ltr" style="display:block;text-align:right" inputmode="numeric" maxlength="3" value=${p.branch} onInput=${set('branch')} /><//></div>
        <div class="grow"><${Field} label="מספר חשבון" error=${err.account}><input class="input ltr" style="display:block;text-align:right" inputmode="numeric" maxlength="9" value=${p.account} onInput=${set('account')} /><//></div>
      </div>
      <div class="row gap-6 small mute mt-24"><${Ic} n="lock" s=${16} />החשבון חייב להיות רשום על שמך</div>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} busy=${busy} onClick=${submit}>שמירת הפרטים<//></div>
  </div>`;
}

// ---------- התראות ----------
export function Alerts() {
  const u = meUser();
  const [seenAt] = useState(u.notifSeenAt || u.createdAt);
  const list = notifications(u);
  useEffect(() => { markNotificationsSeen(); }, []);
  return html`<div class="page">
    <${Top} title="התראות" />
    <div class="pad stagger">
      ${!list.length && html`<div class="center mt-32"><${Ring} size=${100} stroke=${9} value=${0}><${Ic} n="bell" s=${30} /><//><div class="h-sm mt-16">אין התראות עדיין</div></div>`}
      ${list.map((n) => html`<button class="row gap-12 press" style="width:100%;border:0;background:none;text-align:right;padding:14px 0;border-bottom:1px solid var(--line);align-items:flex-start" onClick=${() => n.to && go(n.to)}>
        <span class="ico" style=${`width:42px;height:42px;border-radius:15px;display:grid;place-items:center;flex:none;background:${n.at > seenAt ? 'var(--lime)' : 'var(--paper-2)'}`}><${Ic} n=${n.icon} s=${20} /></span>
        <div class="grow"><div style="font-weight:700">${n.title}</div>${n.body && html`<div class="small soft mt-4">${n.body}</div>`}<div class="tiny mute mt-4">${ago(n.at)}</div></div>
        ${n.at > seenAt && html`<span style="width:8px;height:8px;border-radius:50%;background:var(--coral);margin-top:8px"></span>`}
      </button>`)}
    </div>
  </div>`;
}

// ---------- C-13 פרופיל והגדרות ----------
export function Profile() {
  const u = meUser();
  const g = myGame(u);
  const ms = memberships(u);
  const t = activeTerms();
  const doLogout = async () => { if (await ask({ title: 'להתנתק?', body: 'בכניסה הבאה נשלח קוד אימות לטלפון.', confirm: 'התנתקות' })) { logout(); go('/auth/phone', true); } };
  const doDelete = async () => {
    const w = wallet(u.id);
    const money0 = w.available + w.pending;
    if (!(await ask({ title: 'מחיקת החשבון', body: `${money0 > 0 ? `יש בארנק ${money(money0)} שעוד לא נמשכו, והם יאבדו. ` : ''}ההמלצות שלך וההיסטוריה יימחקו, ואי אפשר לשחזר את החשבון.`, confirm: 'מחיקה לצמיתות', danger: true }))) return;
    if (report(deleteAccount())) { go('/', true); toast('החשבון נמחק'); }
  };
  return html`<div class="page with-tabs">
    <div class="pad" style="height:62px;display:flex;align-items:center"><span class="eyebrow">פרופיל</span></div>
    <div class="pad stagger">
      <div class="row gap-16">
        <${Avatar} name=${fullName(u)} lg />
        <div class="grow"><h1 class="h-lg">${fullName(u)}</h1><div class="small soft ltr" style="display:block;text-align:right">${fmtPhone(u.phone)}</div>
          <div class="row gap-6 mt-8 wrap">${isReferrer(u) ? html`<span class="tag ink">ממליץ/ה</span>` : html`<span class="tag">משתמש/ת</span>`}${g.enabled && isReferrer(u) && html`<span class="tag lime">${g.level.name} · ${g.points} נק׳</span>`}</div></div>
      </div>
      ${ms.length > 0 && html`<div class="mt-24"><div class="eyebrow">העסקים שלי</div>
        <div class="list mt-8">${ms.map((h) => { const b = bizById(h.businessId); return html`<button class="li" onClick=${() => go(`/biz/${b.id}`)}><span class="ico" style="font:600 14px var(--display)">${b.short || b.name[0]}</span>
          <div class="main"><div class="ttl">${b.name}</div><div class="sub">${branchName(b.id, h.homeClub) || '—'}</div></div>${isEligible(h) ? html`<span class="tag ok">מזוהה</span>` : html`<span class="tag">${h.membershipStatus === 'frozen' ? 'מנוי מוקפא' : h.membershipStatus === 'ended' ? 'מנוי הסתיים' : 'לא בקבוצת הממליצים'}</span>`}</button>`; })}</div></div>`}
      <div class="mt-24"><div class="eyebrow">חשבון</div>
        <div class="list mt-8">
          <button class="li" onClick=${() => go('/me/edit')}><span class="ico"><${Ic} n="edit" s=${19} /></span><div class="main"><div class="ttl">פרטים אישיים</div><div class="sub">${u.email || 'בלי אימייל'}</div></div><${Ic} n="fwd" s=${18} /></button>
          <button class="li" onClick=${() => go('/wallet/payout')}><span class="ico"><${Ic} n="bank" s=${19} /></span><div class="main"><div class="ttl">פרטי קבלת תשלום</div><div class="sub">${u.payout ? `****${u.payout.last4}` : 'עוד לא הוזנו'}</div></div><${Ic} n="fwd" s=${18} /></button>
        </div></div>
      <div class="mt-24"><div class="eyebrow">התראות ופרטיות</div>
        <div class="card mt-8">
          <div class="small" style="font-weight:700">אילו התראות לקבל</div>
          <div class="mt-12"><${Seg} value=${u.notifPref} onChange=${(v) => report(setNotifPref(v), 'נשמר')} options=${[['all', 'הכול'], ['rewards', 'רק תגמולים'], ['none', 'בלי']]} /></div>
          <div class="row between mt-16" style="padding-top:14px;border-top:1px solid var(--line)"><div class="grow small"><b>דיוור ושימוש במידע</b><div class="mute">עודכן ${fmtDate(u.marketingAt)}. לא משפיע על השימוש באפליקציה</div></div><${Toggle} on=${u.marketing} onChange=${(v) => report(setMarketing(v), v ? 'ההסכמה נשמרה' : 'ההסכמה בוטלה')} label="דיוור ושימוש במידע" /></div>
        </div>
        <div class="list mt-12"><button class="li" onClick=${() => go('/me/terms')}><span class="ico"><${Ic} n="file" s=${19} /></span><div class="main"><div class="ttl">תקנון ומדיניות פרטיות</div><div class="sub">אישרת גרסה ${u.termsVersion} ב-${fmtDate(u.termsAt)}${t && t.version !== u.termsVersion ? ` · גרסה ${t.version} זמינה` : ''}</div></div><${Ic} n="fwd" s=${18} /></button></div>
      </div>
      <div class="list mt-24">
        <button class="li" onClick=${doLogout}><span class="ico"><${Ic} n="logout" s=${19} /></span><div class="main ttl">התנתקות</div></button>
        <button class="li danger" onClick=${doDelete}><span class="ico" style="background:var(--coral-soft)"><${Ic} n="trash" s=${19} /></span><div class="main ttl">מחיקת חשבון</div></button>
      </div>
      <div class="center tiny mute mt-24">LOOP · גרסה 1.0.0 (הדגמה)</div>
    </div>
  </div>`;
}
export function EditProfile() {
  const u = meUser();
  const [v, setV] = useState({ firstName: u.firstName, lastName: u.lastName, email: u.email || '' });
  const [err, setErr] = useState({});
  const [busy, run] = useBusy();
  const submit = () => {
    const e = { ...nameErrors(v), ...(emailError(v.email) ? { email: emailError(v.email) } : {}) }; setErr(e);
    if (Object.keys(e).length) return;
    run(() => { if (report(updateProfile(v), 'הפרטים עודכנו')) go('/me', true); }, 600);
  };
  const set = (k) => (e) => { const val = e.target.value; setV((o) => ({ ...o, [k]: val })); setErr((o) => (o[k] ? { ...o, [k]: null } : o)); };
  return html`<div class="page">
    <${Top} title="פרטים אישיים" backTo="/me" />
    <div class="pad stagger">
      <${Field} label="שם פרטי" error=${err.firstName}><input class="input" maxlength="30" value=${v.firstName} onInput=${set('firstName')} /><//>
      <${Field} label="שם משפחה" error=${err.lastName}><input class="input" maxlength="30" value=${v.lastName} onInput=${set('lastName')} /><//>
      <${Field} label="אימייל (רשות)" error=${err.email}><input class="input ltr" style="display:block;text-align:right" type="email" maxlength="254" value=${v.email} onInput=${set('email')} /><//>
      <${Field} label="טלפון נייד" hint="מספר הטלפון מזהה אותך ולא ניתן לשנות אותו כאן"><div class="input ltr" style="display:block;text-align:right;color:var(--mute)">${fmtPhone(u.phone)}</div><//>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} busy=${busy} onClick=${submit}>שמירה<//></div>
  </div>`;
}
export function TermsView() {
  const t = activeTerms();
  return html`<div class="page"><${Top} title="תקנון" backTo="/me" />
    <div class="pad"><span class="tag">גרסה ${t.version} · ${fmtDate(t.publishedAt)}</span>
      <div class="mt-16" style="white-space:pre-wrap;line-height:1.7;font-size:15px;color:var(--ink-soft)">${t.body}</div></div></div>`;
}
