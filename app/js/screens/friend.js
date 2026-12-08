// מסלול המומלץ: דף נחיתה (C-15), התקנה (C-16), מסך ההטבה (C-18), תשלום (C-19), אישור (C-20) וקוד מימוש.
import { html, useState, useEffect } from '../../../js/lib.js';
import {
  db, meUser, recByToken, linkState, openRec, attachReferee, campaign, bizById, econ, userById, txOfRec, codeOfRec, purchase, issueCode, campaignAvailability, branchName, capLeft,
} from '../data.js';
import { money, fmtDate, fullName, fmtDateTime, PAY_METHOD } from '../../../js/logic.js';
import { Ic, Top, Btn, Field, Acc, Art, Avatar, artBg, toast, report, go, notify, useBusy } from '../ui.js';
import { flow } from './onboard.js';

const Browser = ({ token }) => html`<div class="browser"><${Ic} n="lock" s=${13} /><div class="url"><span class="ltr">loop.app/r/${token.slice(0, 8)}</span></div><${Ic} n="share" s=${16} /></div>`;

// ---------- C-15 דף נחיתה ----------
export function Landing({ token }) {
  const [rec, setRec] = useState(() => recByToken(token));
  useEffect(() => { const res = openRec(token); if (res.ok) setRec(res.rec); }, [token]);
  const st = linkState(rec);
  const u = meUser();
  if (st.kind !== 'ok') {
    const msg = { invalid: ['הקישור אינו תקין', 'ייתכן שהקישור הועתק חלקית. אפשר לבקש מהחבר/ה לשלוח אותו שוב.'], expired: ['תוקף ההמלצה פג', 'אפשר לבקש מהחבר/ה קישור חדש.'], inactive: [st.reason || 'ההצעה כבר לא זמינה', 'הקמפיין הסתיים או שנגמרו המקומות. אולי יהיה קמפיין חדש בקרוב.'] }[st.kind];
    return html`<div class="page" style="padding-bottom:0"><${Browser} token=${token} />
      <div class="spacer"></div>
      <div class="pad center stagger"><div style="width:96px;height:96px;border-radius:50%;background:var(--paper-2);display:grid;place-items:center;margin:0 auto"><${Ic} n="link" s=${40} /></div>
        <h1 class="h-lg mt-24">${msg[0]}</h1><p class="lead">${msg[1]}</p></div>
      <div class="spacer"></div>
      <div class="foot"><${Btn} kind="ghost" onClick=${() => go('/', true)}>להכיר את LOOP<//></div></div>`;
  }
  const c = st.c, b = bizById(c.businessId), e = econ(c), ref = userById(rec.referrerId);
  const own = u?.id === rec.referrerId;
  const cta = () => {
    flow.set({ ref: token });
    if (own) return toast('זה הקישור שלך. רק החבר/ה יכול/ה להשתמש בו', true);
    if (u) {
      const res = attachReferee(token);
      flow.clear();
      if (!report(res)) return;
      return go(`/offer/${res.rec.id}${res.alreadyMember ? '?member=1' : ''}`);
    }
    go(`/r/${token}/get`);
  };
  return html`<div class="page" style="padding-bottom:0"><${Browser} token=${token} />
    <div class="row pad" style="height:60px;justify-content:space-between"><span class="brandmark" role="img" aria-label="loop"></span><span class="tag">${b.name}</span></div>
    <div class="pad stagger">
      <div class="row gap-12"><${Avatar} name=${fullName(ref)} lg /><div><div class="h-md">${ref.firstName} חושב/ת שזה בשבילך</div><div class="small soft mt-4">קיבלת המלצה אישית להצטרף ל-${b.name}</div></div></div>
      <div class="ink-card mt-24" style="padding:0">
        <div style=${`height:150px;position:relative;background:${artBg(c.id)}`}><${Art} seed=${c.id} /></div>
        <div style="padding:20px">
          <div class="h-md">${c.title}</div>
          <div class="tiny mute mt-12" style="font-weight:700">מה מקבלים בזכות ההמלצה</div>
          <div class="amount mt-8" style="font-size:52px;color:var(--lime)">${money(e.referee)}</div>
          <div class="small" style="opacity:.8">לארנק ב-LOOP, אחרי ההצטרפות. אפשר למשוך לבנק.</div>
          <div class="row between mt-16 small" style="padding-top:14px;border-top:1px solid rgba(243,239,230,.14)"><span>${c.economics.recurring?.enabled ? `${money(e.monthly)} לחודש` : money(e.total)}</span><span class="mute">בתוקף עד ${fmtDate(c.endDate || c.startDate)}</span></div>
        </div>
      </div>
      ${c.description && html`<p class="lead">${c.description}</p>`}
      ${own && html`<div class="card mt-12 small" style="background:var(--warm-soft);box-shadow:none"><b>זה הקישור שלך.</b> כך החבר/ה יראה/תראה את ההמלצה.</div>`}
    </div>
    <div class="spacer" style="min-height:20px"></div>
    <div class="foot"><${Btn} kind="lime" onClick=${cta}>לקבלת ההטבה<span class="arrow"><${Ic} n="fwd" s=${20} /></span><//></div>
  </div>`;
}

// ---------- C-16 התקנה / המשך ----------
export function Install({ token }) {
  const rec = recByToken(token);
  const [installing, setInstalling] = useState(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!installing) return;
    const id = setInterval(() => setP((x) => { if (x >= 100) { clearInterval(id); return 100; } return x + 7; }), 70);
    return () => clearInterval(id);
  }, [installing]);
  useEffect(() => { if (p >= 100) setTimeout(() => { flow.set({ ref: token }); go('/auth/phone', true); }, 350); }, [p]);
  if (!rec) { go(`/r/${token}`, true); return null; }
  const ref = userById(rec.referrerId);
  const ios = /iPhone|iPad|Mac/.test(navigator.userAgent);
  const store = (k) => { flow.set({ ref: token }); setInstalling(k); };
  return html`<div class="page">
    <${Top} backTo=${`/r/${token}`} />
    <div class="spacer"></div>
    <div class="pad center stagger">
      <div style="width:110px;height:110px;border-radius:32px;background:var(--ink);display:grid;place-items:center;margin:0 auto;box-shadow:0 20px 40px -14px rgba(21,20,15,.5)">
        ${installing ? html`<svg width="64" height="64" viewBox="0 0 64 64" style="transform:rotate(-90deg)"><circle cx="32" cy="32" r="26" fill="none" stroke="#3a3833" stroke-width="7" /><circle cx="32" cy="32" r="26" fill="none" stroke="#d2fb3c" stroke-width="7" stroke-linecap="round" stroke-dasharray=${163} stroke-dashoffset=${163 * (1 - p / 100)} /></svg>`
          : html`<svg width="58" height="58" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" fill="none" stroke="#d2fb3c" stroke-width="3.4" /></svg>`}
      </div>
      <h1 class="h-lg mt-24">${installing ? 'מתקינים את LOOP…' : 'עוד צעד אחד וההטבה אצלך'}</h1>
      <p class="lead">${installing ? 'מיד נפתח את האפליקציה בדיוק במקום הנכון.' : `מורידים את LOOP ונרשמים בשנייה. ההמלצה של ${ref.firstName} מחכה לך שם.`}</p>
      <div class="mt-16"><span class="tag ok"><${Ic} n="check" s=${14} w=${2.6} />ההמלצה נשמרה עבורך</span></div>
    </div>
    <div class="spacer"></div>
    ${!installing && html`<div class="foot col gap-12">
      <${Btn} onClick=${() => store(ios ? 'ios' : 'android')}>${ios ? 'הורדה מ-App Store' : 'הורדה מ-Google Play'}<//>
      <${Btn} kind="ghost" onClick=${() => store(ios ? 'android' : 'ios')}>${ios ? 'יש לי אנדרואיד' : 'יש לי אייפון'}<//>
      <button class="textbtn" style="align-self:center" onClick=${() => { flow.set({ ref: token }); go('/auth/phone'); }}>כבר יש לי את LOOP, לפתוח באפליקציה</button>
    </div>`}
  </div>`;
}

// ---------- C-18 מסך ההטבה למומלץ ----------
export function Offer({ id, query }) {
  const u = meUser();
  const r = db.recs.find((x) => x.id === id);
  const [busy, run] = useBusy();
  if (!r || (r.refereeId !== u.id && !query.member)) return html`<div class="page"><${Top} backTo="/home" /><div class="pad center mt-32"><h1 class="h-md">ההטבה לא נמצאה</h1></div></div>`;
  const c = campaign(r.campaignId), b = bizById(c.businessId), e = econ(c), ref = userById(r.referrerId);
  const tx = txOfRec(r), code = codeOfRec(r);
  const na = campaignAvailability(c);
  const isCode = c.economics.paymentModel === 'code';
  const rec = c.economics.recurring?.enabled;
  const getCode = () => run(() => { const res = issueCode(r.id); if (report(res)) go(`/code/${res.code.id}`); }, 700);
  if (query.member) return html`<div class="page"><${Top} backTo="/home" />
    <div class="spacer"></div>
    <div class="pad center stagger"><div style="width:100px;height:100px;border-radius:50%;background:var(--lime);display:grid;place-items:center;margin:0 auto"><${Ic} n="user" s=${42} /></div>
      <h1 class="h-lg mt-24">את/ה כבר מנוי/ה ב-${b.name}</h1>
      <p class="lead">ההטבה מיועדת למצטרפים חדשים, ולכן לא נוכל להפעיל אותה. אבל את/ה יכול/ה להמליץ בעצמך ולהרוויח.</p></div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} onClick=${() => go('/home', true)}>לדף הבית<//></div></div>`;
  return html`<div class="page" style="padding-bottom:0">
    <${Top} backTo="/home" title=${b.name} />
    <div class="pad stagger">
      <div class="row gap-12"><${Avatar} name=${fullName(ref)} /><div class="grow"><b>${ref.firstName} המליץ/ה לך</b><div class="tiny mute">${fmtDate(r.sentAt)}</div></div></div>
      <div class="card mt-16" style="padding:0;overflow:hidden">
        <div style=${`height:140px;position:relative;background:${artBg(c.id)}`}><${Art} seed=${c.id} /></div>
        <div style="padding:18px"><h1 class="h-md">${c.title}</h1>${c.description && html`<p class="small soft" style="line-height:1.55;margin:8px 0 0">${c.description}</p>`}</div>
      </div>
      <div class="lime-card mt-12" style="padding:20px">
        <div class="tiny" style="font-weight:800;opacity:.7">ההטבה שלך</div>
        <div class="row between" style="align-items:flex-end"><div class="amount" style="font-size:48px">${money(e.referee)}</div><div class="small" style="text-align:left;font-weight:600;max-width:150px">לארנק שלך אחרי ההצטרפות. אפשר למשוך לבנק.</div></div>
      </div>
      <div class="card mt-12">
        <dl class="facts" style="margin:0">
          <dt>מחיר</dt><dd>${rec ? `${money(e.monthly)} לחודש` : money(e.total)}</dd>
          ${rec && html`<dt>התחייבות</dt><dd>${e.months} חודשים בהוראת קבע</dd>`}
          ${(c.economics.addons || []).map((a) => html`<dt>${a.name}</dt><dd>${a.free ? 'ללא עלות' : money(a.price)}</dd>`)}
          <dt>בתוקף עד</dt><dd>${fmtDate(c.redeemUntil || c.endDate)}</dd>
        </dl>
      </div>
      ${tx && tx.status === 'approved' && html`<div class="card mt-12" style="background:var(--ok-soft);box-shadow:none"><div class="row gap-12"><${Ic} n="check" s=${24} w=${2.4} /><div><b>הצטרפת ב-${fmtDate(tx.approvedAt)}</b><div class="small">${tx.hpActivatedAt ? 'המנוי הופעל' : 'המנוי יופעל בהגעה לסניף'}</div></div></div></div>`}
      <div class="mt-16">
        <${Acc} title="תנאי הקמפיין">${c.terms}<//>
        <${Acc} title=${isCode ? 'איך מממשים בעסק?' : 'מה קורה אחרי התשלום?'} open=${!!tx}>${c.redemptionInfo || 'פרטי המימוש יופיעו אחרי הרכישה.'}<//>
      </div>
    </div>
    <div class="spacer" style="min-height:20px"></div>
    <div class="foot">
      ${tx?.status === 'approved' ? html`<${Btn} kind="ghost" onClick=${() => go(`/done/${tx.id}`)}>לאישור ההצטרפות<//>`
        : code && code.status === 'issued' ? html`<${Btn} kind="lime" onClick=${() => go(`/code/${code.id}`)}><${Ic} n="qr" s=${20} />הקוד שלי<//>`
        : html`${na && html`<div class="small center" style="color:var(--coral);font-weight:700;margin-bottom:10px">${na}</div>`}
          <${Btn} kind="lime" busy=${busy} disabled=${!!na} onClick=${() => (isCode ? getCode() : go(`/pay/${r.id}`))}>${isCode ? 'קבלת קוד מימוש' : 'הצטרפות ותשלום'}<span class="arrow"><${Ic} n="fwd" s=${20} /></span><//>
          <div class="tiny mute center mt-8">${isCode ? `משלמים ב-${b.name} עם הקוד` : 'Apple Pay · Google Pay · Bit · כרטיס אשראי'}</div>`}
    </div>
  </div>`;
}

// ---------- C-19 תשלום ----------
const luhn = (n) => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = Number(n[i]); if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
function cardErrors(v) {
  const num = v.num.replace(/\s/g, '');
  if (!num || !v.exp || !v.cvv) return { all: 'יש למלא את כל פרטי הכרטיס' };
  const e = {};
  if (!/^\d{8,19}$/.test(num) || !luhn(num)) e.num = 'מספר הכרטיס אינו תקין';
  const m = /^(\d{2})\/(\d{2})$/.exec(v.exp);
  const now = new Date();
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || new Date(2000 + Number(m[2]), Number(m[1]), 0) < new Date(now.getFullYear(), now.getMonth(), 1)) e.exp = 'תוקף הכרטיס אינו תקין';
  if (!/^\d{3,4}$/.test(v.cvv)) e.cvv = 'קוד האבטחה אינו תקין';
  return e;
}
export function Pay({ id }) {
  const u = meUser();
  const r = db.recs.find((x) => x.id === id);
  const [method, setMethod] = useState(null);
  const [v, setV] = useState({ num: '', exp: '', cvv: '' });
  const [err, setErr] = useState({});
  const [inst, setInst] = useState(1);
  const [processing, setProcessing] = useState(null);
  if (!r || r.refereeId !== u.id) { go('/home', true); return null; }
  const c = campaign(r.campaignId), b = bizById(c.businessId), e = econ(c);
  const rec = c.economics.recurring?.enabled;
  const maxInst = Math.max(1, Number(c.economics.maxInstallments) || 1);
  const charge = rec ? e.firstCharge : e.total;
  const pay = (m) => {
    if (m === 'card') { const ce = cardErrors(v); setErr(ce); if (Object.keys(ce).length) return; }
    setProcessing(m);
    setTimeout(() => {
      const res = purchase(r.id, m, inst);
      setProcessing(null);
      if (!res.ok) { toast(res.error === 'ההצעה כבר לא זמינה' ? res.error : 'התשלום לא עבר. אפשר לנסות שוב או לבחור אמצעי תשלום אחר', true); return; }
      const ref = userById(r.referrerId);
      go(`/done/${res.tx.id}`, true);
      setTimeout(() => notify({ title: 'LOOP', body: `ברוכים הבאים ל-${b.name}! ${money(e.referee)} בדרך לארנק שלך. ${ref.firstName} קיבל/ה עדכון` }), 1600);
    }, m === 'card' ? 1500 : 1900);
  };
  const fmtNum = (s) => s.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
  const fmtExp = (s) => { const d = s.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
  const quick = [['applepay', 'Apple Pay', '#000', '#fff'], ['googlepay', 'Google Pay', '#fff', '#15140f'], ['bit', 'bit', '#00c4cc', '#fff']];
  return html`<div class="page">
    <${Top} title="תשלום" backTo=${`/offer/${r.id}`} />
    <div class="pad stagger">
      <div class="card">
        <div class="row between"><b>${c.title}</b><span class="tiny mute">${b.name}</span></div>
        <div class="col gap-8 mt-12 small">
          <div class="row between"><span class="soft">${rec ? `מנוי חודשי × ${e.months}` : 'מחיר'}</span><span class="num">${rec ? money(e.monthly) + ' לחודש' : money(e.total - e.addons)}</span></div>
          ${(c.economics.addons || []).map((a) => html`<div class="row between"><span class="soft">${a.name}</span><span>${a.free ? 'ללא עלות' : money(a.price)}</span></div>`)}
          <div class="row between"><span class="soft">ההטבה שלך</span><span style="font-weight:700">+${money(e.referee)} לארנק</span></div>
        </div>
        <div class="row between mt-16" style="padding-top:14px;border-top:1px solid var(--line)"><b>${rec ? 'חיוב ראשון' : 'לתשלום'}</b><span class="amount" style="font-size:28px">${money(charge)}</span></div>
        ${rec && html`<div class="tiny mute mt-4">ואחריו ${e.months - 1} חיובים חודשיים של ${money(e.monthly)} בהוראת קבע</div>`}
      </div>
      <div class="eyebrow mt-24">תשלום מהיר</div>
      <div class="col gap-8 mt-12">${quick.map(([k, l, bg, fg]) => html`<button class="btn" style=${`background:${bg};color:${fg};${bg === '#fff' ? 'box-shadow:inset 0 0 0 1.5px var(--line-2)' : ''}`} disabled=${!!processing} onClick=${() => pay(k)}>
        ${processing === k ? html`<span class="btn busy" style=${`background:none;height:auto;width:auto;padding:0;color:${fg}`}></span>` : html`<span style="font:600 19px var(--display)">${l}</span>`}</button>`)}</div>
      <button class="row between mt-24" style="width:100%;border:0;background:none;padding:0" onClick=${() => setMethod(method === 'card' ? null : 'card')} aria-expanded=${method === 'card'}>
        <span class="eyebrow">או בכרטיס אשראי</span><${Ic} n="chev" s=${18} style=${method === 'card' ? 'transform:rotate(180deg)' : ''} />
      </button>
      ${method === 'card' && html`<div class="card mt-12" style="animation:rise .4s var(--ease)">
        <${Field} label="מספר כרטיס" error=${err.num || err.all}><input class="input ltr num" style="display:block;text-align:left" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" value=${v.num} onInput=${(ev) => { { const x = fmtNum(ev.target.value); setV((o) => ({ ...o, num: x })); } setErr({}); }} /><//>
        <div class="row gap-16" style="align-items:flex-start">
          <div class="grow"><${Field} label="תוקף" error=${err.exp}><input class="input ltr num" style="display:block;text-align:left" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" value=${v.exp} onInput=${(ev) => { { const x = fmtExp(ev.target.value); setV((o) => ({ ...o, exp: x })); } setErr({}); }} /><//></div>
          <div style="width:110px"><${Field} label="CVV" error=${err.cvv}><input class="input ltr num" style="display:block;text-align:left" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="•••" value=${v.cvv} onInput=${(ev) => { { const x = ev.target.value.replace(/\D/g, ''); setV((o) => ({ ...o, cvv: x })); } setErr({}); }} /><//></div>
        </div>
        ${maxInst > 1 && html`<${Field} label="תשלומים"><select class="input select" value=${inst} onChange=${(ev) => setInst(Number(ev.target.value))}>${Array.from({ length: maxInst }, (_, i) => html`<option value=${i + 1}>${i === 0 ? 'תשלום אחד' : `${i + 1} תשלומים של ${money(charge / (i + 1))}`}</option>`)}</select><//>`}
        <div class="mt-24"><${Btn} busy=${processing === 'card'} onClick=${() => pay('card')}><${Ic} n="lock" s=${18} />תשלום ${money(charge)}<//></div>
        <div class="tiny mute center mt-8">סביבת הדגמה: אין חיוב אמיתי. כרטיס לבדיקה: 4242 4242 4242 4242</div>
      </div>`}
      <div class="row gap-6 tiny mute mt-24" style="justify-content:center"><${Ic} n="lock" s=${14} />תשלום מאובטח בתוך LOOP. פרטי הכרטיס לא נשמרים אצלנו</div>
    </div>
    ${processing && processing !== 'card' && html`<div class="scrim" style="align-items:flex-end"><div class="sheet center" style="padding-bottom:44px"><div class="grab"></div>
      <div style="font:600 22px var(--display)">${PAY_METHOD[processing]}</div>
      <div class="amount mt-16" style="font-size:40px">${money(charge)}</div><div class="small mute mt-8">${b.name} · באמצעות LOOP</div>
      <div class="mt-24" style="display:grid;place-items:center"><span class="btn busy" style="background:none;width:auto;height:auto;color:var(--ink)"></span></div>
      <div class="small mt-24 soft">מאשרים…</div></div></div>`}
  </div>`;
}

// ---------- C-20 אישור ----------
export function Done({ id }) {
  const u = meUser();
  const tx = db.txs.find((t) => t.id === id);
  if (!tx || tx.buyerId !== u.id) { go('/home', true); return null; }
  const c = campaign(tx.campaignId), b = bizById(c.businessId);
  const rw = db.rewards.find((x) => x.txId === tx.id && x.userId === u.id);
  return html`<div class="page">
    <div class="pad stagger" style="padding-top:24px">
      <div class="burst">
        <svg class="r" viewBox="0 0 190 190"><circle class="draw" cx="95" cy="95" r="88" fill="none" stroke="var(--lime)" stroke-width="5" stroke-linecap="round" /></svg>
        <div class="core"><${Ic} n="check" s=${54} w=${2.6} /></div>
        ${[[-80, -40], [80, -50], [-70, 60], [86, 52], [0, -96], [0, 96], [-50, -84], [56, 84]].map(([x, y]) => html`<i class="spark" style=${`--x:${x}px;--y:${y}px`}></i>`)}
      </div>
      <h1 class="h-lg center mt-24">ברוכים הבאים ל-${b.name}!</h1>
      <p class="lead center" style="color:#b9b3a5">${userById(tx.referrerId)?.firstName} קיבל/ה עדכון שהצטרפת בזכותו/ה.</p>
      ${rw && html`<div class="lime-card mt-24 row between" style="padding:18px 20px"><div><div class="tiny" style="font-weight:800;opacity:.7">נכנס לארנק שלך</div><div class="amount" style="font-size:34px">${money(rw.amount)}</div></div><div class="small" style="text-align:left;font-weight:600">זמין למשיכה<br />ב-${fmtDate(rw.availableAt)}</div></div>`}
      <div class="mt-12" style="background:var(--ink-2);border-radius:24px;padding:16px 18px">
        <dl class="facts" style="margin:0;color:var(--paper)">
          <dt style="color:#a29d90">מוצר</dt><dd>${c.title}</dd>
          <dt style="color:#a29d90">סכום</dt><dd>${money(tx.amount)}${tx.installments > 1 ? ` · ${tx.installments} תשלומים` : ''}</dd>
          <dt style="color:#a29d90">אמצעי תשלום</dt><dd>${PAY_METHOD[tx.method]}</dd>
          <dt style="color:#a29d90">מספר עסקה</dt><dd class="ltr">${tx.id}</dd>
          <dt style="color:#a29d90">תאריך</dt><dd>${fmtDateTime(tx.approvedAt)}</dd>
        </dl>
      </div>
      ${c.redemptionInfo && html`<div class="mt-16" style="border:1.5px dashed #3a3833;border-radius:24px;padding:16px 18px"><div class="tiny" style="font-weight:800;color:var(--lime)">מה עכשיו?</div><div class="small mt-8" style="line-height:1.6">${c.redemptionInfo}</div></div>`}
    </div>
    <div class="spacer" style="min-height:20px"></div>
    <div class="foot col gap-12"><${Btn} kind="lime" onClick=${() => go('/wallet', true)}>לארנק שלי<//><${Btn} kind="ghost" onClick=${() => go('/home', true)}>סיום<//></div>
  </div>`;
}

// ---------- קוד מימוש בעסק ----------
function Qr({ text }) {
  let h = 2166136261;
  const bits = [];
  for (let i = 0; i < 21 * 21; i++) { h ^= text.charCodeAt(i % text.length) + i; h = Math.imul(h, 16777619) >>> 0; bits.push(h & 1); }
  const finder = (x, y) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
  const cells = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    if (finder(x, y)) continue;
    if (bits[y * 21 + x]) cells.push(html`<rect x=${x} y=${y} width="1" height="1" />`);
  }
  const F = (x, y) => html`<g transform=${`translate(${x} ${y})`}><rect width="7" height="7" rx="1.6" /><rect x="1" y="1" width="5" height="5" rx="1" fill="#fff" /><rect x="2" y="2" width="3" height="3" rx=".6" /></g>`;
  return html`<svg viewBox="0 0 21 21" width="100%" height="100%" fill="#15140f" aria-label="קוד QR להצגה בעסק" shape-rendering="crispEdges">${cells}${F(0, 0)}${F(14, 0)}${F(0, 14)}</svg>`;
}
export function CodeView({ id }) {
  const u = meUser();
  const code = db.codes.find((k) => k.id === id);
  if (!code || code.refereeId !== u.id) { go('/home', true); return null; }
  const c = campaign(code.campaignId), b = bizById(c.businessId), e = econ(c);
  const st = code.status === 'issued' && code.expiresAt < new Date().toISOString() ? 'expired' : code.status;
  const tx = code.txId && db.txs.find((t) => t.id === code.txId);
  return html`<div class="page">
    <${Top} backTo=${`/offer/${code.recId}`} title=${b.name} />
    <div class="pad stagger center">
      ${st === 'redeemed' ? html`<div class="burst" style="margin-top:20px"><svg class="r" viewBox="0 0 190 190"><circle class="draw" cx="95" cy="95" r="88" fill="none" stroke="var(--lime)" stroke-width="5" /></svg><div class="core"><${Ic} n="check" s=${52} w=${2.6} /></div></div>
          <h1 class="h-lg mt-24">הקוד מומש</h1><p class="lead" style="color:#b9b3a5">${fmtDateTime(code.redeemedAt)}${code.branchId ? ` · ${branchName(b.id, code.branchId)}` : ''}. ${money(e.referee)} נכנסו לארנק שלך.</p>`
        : html`<div class="tiny" style="font-weight:800;color:var(--lime);margin-top:10px">מציגים את הקוד בדלפק</div>
          <div class="qr mt-16" style=${st !== 'issued' ? 'opacity:.25' : ''}><${Qr} text=${code.code} /></div>
          <div class="code-big mt-24">${code.code}</div>
          <div class="mt-12">${st === 'issued' ? html`<span class="tag glass">בתוקף עד ${fmtDate(code.expiresAt)}</span>` : html`<span class="tag bad">${st === 'void' ? 'הקוד בוטל' : 'תוקף הקוד פג'}</span>`}</div>
          <div class="mt-24" style="text-align:right;background:var(--ink-2);border-radius:24px;padding:16px 18px">
            <div class="row between"><b>${c.title}</b></div>
            <div class="small mt-8" style="line-height:1.6;color:#cfc9bb">${c.redemptionInfo}</div>
            <div class="small mt-12" style="color:#a29d90">${c.economics.recurring?.enabled ? `${money(e.monthly)} לחודש · ${e.months} חודשים` : money(e.total)} · משלמים בעסק</div>
            <div class="small mt-4" style="color:var(--lime);font-weight:700">אחרי המימוש: ${money(e.referee)} לארנק שלך</div>
          </div>`}
    </div>
    <div class="spacer" style="min-height:20px"></div>
    <div class="foot"><${Btn} kind=${st === 'redeemed' ? 'lime' : 'ghost'} onClick=${() => go(st === 'redeemed' ? '/wallet' : '/home')}>${st === 'redeemed' ? 'לארנק שלי' : 'לדף הבית'}<//></div>
  </div>`;
}
