// כניסה והרשמה: Splash, היכרות, טלפון, קוד אימות, תקנון, פרטים, זיהוי, הרשאות (C-01 עד C-08), ורישום מומלץ (C-17).
import { html, useState, useEffect, useRef } from '../../../js/lib.js';
import {
  db, meUser, activeTerms, sendOtp, verifyOtp, otpState, createUser, phoneError, nameErrors, emailError, eligibleBizIds, bizById, memberships,
  setPushEnabled, acceptTerms, needsReconsent, recByToken, userById, attachReferee, econ, campaign, branchName,
} from '../data.js';
import { fmtPhone, money, fullName } from '../../../js/logic.js';
import { Ic, Top, Btn, Field, Check, notify, toast, report, go, useTimer, useFocus, useBusy, Avatar } from '../ui.js';

// ---------- מצב ההרשמה בין המסכים ----------
const FKEY = 'loop-app-flow';
export const flow = {
  get() { try { return JSON.parse(sessionStorage.getItem(FKEY) || '{}'); } catch (e) { return {}; } },
  set(p) { sessionStorage.setItem(FKEY, JSON.stringify({ ...flow.get(), ...p })); },
  clear() { sessionStorage.removeItem(FKEY); },
};
const WKEY = 'loop-app-welcomed';
const welcomed = () => { try { return localStorage.getItem(WKEY) === '1'; } catch (e) { return false; } };
const markWelcomed = () => { try { localStorage.setItem(WKEY, '1'); } catch (e) { /* לא חובה */ } };

/** לאן ממשיכים אחרי כניסה מוצלחת. */
export function afterLogin(u, isNew) {
  const f = flow.get();
  if (f.ref) {
    const res = attachReferee(f.ref);
    flow.clear();
    if (!res.ok) { toast(res.error, true); return go('/home', true); }
    if (res.alreadyMember) return go(`/offer/${res.rec.id}?member=1`, true);
    if (isNew) notify({ title: 'ברוכים הבאים ל-LOOP', body: `ההטבה מ${fullName(userById(res.rec.referrerId)).split(' ')[0]} שמורה עבורך` });
    return go(`/offer/${res.rec.id}`, true);
  }
  flow.clear();
  if (isNew) return go('/auth/hello', true);
  if (needsReconsent(u)) return go('/auth/reconsent', true);
  toast(`טוב לראות אותך, ${u.firstName}`);
  return go('/home', true);
}

// ---------- C-01 Splash ----------
export function Splash() {
  useEffect(() => {
    const t = setTimeout(() => {
      const u = meUser();
      if (u) return go(needsReconsent(u) ? '/auth/reconsent' : '/home', true);
      go(welcomed() ? '/auth/phone' : '/welcome', true);
    }, 1250);
    return () => clearTimeout(t);
  }, []);
  return html`<div class="splash"><div class="logo">
    <img class="sym" src="../assets/loop-symbol.svg" width="240.865" height="112.364" alt="" />
    <span class="wm" role="img" aria-label="loop"></span>
  </div></div>`;
}

// ---------- C-02 היכרות ----------
const SLIDES = [
  { t: 'מזהים אותך כלקוח', b: 'מתחברים עם מספר הטלפון, ו-LOOP מזהה באילו עסקים יש לך מנוי. בלי טפסים ובלי פרטי אשראי.' },
  { t: 'ממליצים ומרוויחים', b: 'שולחים לחבר קישור אישי. כשהוא מצטרף, שניכם מקבלים כסף אמיתי לארנק.' },
  { t: 'מגלים עוד עסקים', b: 'הטבות חדשות מעסקים שאתם אוהבים, וממליצים רק על מה שבאמת עובד בשבילכם.' },
];
function SlideArt({ i }) {
  if (i === 0) return html`<svg viewBox="0 0 240 240" width="240" height="240" style="animation:pop .7s var(--bounce)">
    <circle cx="120" cy="120" r="100" fill="none" stroke="#d2fb3c" stroke-opacity=".18" stroke-width="2" />
    <rect x="58" y="70" width="124" height="100" rx="24" fill="#2b2924" />
    <circle cx="94" cy="108" r="16" fill="#f3efe6" opacity=".9" /><rect x="118" y="98" width="46" height="8" rx="4" fill="#f3efe6" opacity=".5" /><rect x="118" y="114" width="30" height="8" rx="4" fill="#f3efe6" opacity=".3" />
    <rect x="76" y="140" width="88" height="10" rx="5" fill="#f3efe6" opacity=".15" />
    <circle cx="174" cy="74" r="26" fill="#d2fb3c" /><path d="m163 74 8 8 15-16" fill="none" stroke="#15140f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;
  if (i === 1) return html`<svg viewBox="0 0 240 240" width="240" height="240" style="animation:pop .7s var(--bounce)">
    <path d="M62 150 C 62 60, 178 60, 178 150" fill="none" stroke="#d2fb3c" stroke-width="3" stroke-dasharray="6 8" />
    <circle cx="62" cy="160" r="30" fill="#f3efe6" /><circle cx="178" cy="160" r="30" fill="#d2fb3c" />
    <text x="62" y="170" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="26" fill="#15140f">א</text>
    <text x="178" y="170" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="26" fill="#15140f">ב</text>
    <rect x="86" y="58" width="68" height="38" rx="19" fill="#d2fb3c" /><text x="120" y="84" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="20" fill="#15140f">₪150</text>
  </svg>`;
  return html`<svg viewBox="0 0 240 240" width="240" height="240" style="animation:pop .7s var(--bounce)">
    ${[[70, 70, '#d2fb3c'], [120, 60, '#ff5b37'], [170, 80, '#f3efe6'], [80, 130, '#2e2bd1'], [140, 120, '#d2fb3c'], [190, 140, '#c4b48f'], [100, 180, '#f3efe6'], [160, 180, '#ff5b37']].map(([x, y, c], k) => html`<circle cx=${x} cy=${y} r=${k % 3 === 0 ? 22 : 16} fill=${c} opacity=${k % 2 ? 0.9 : 1} />`)}
  </svg>`;
}
export function Welcome() {
  const [i, setI] = useState(0);
  const x0 = useRef(null);
  const last = i === SLIDES.length - 1;
  const done = () => { markWelcomed(); go('/auth/phone'); };
  const next = () => (last ? done() : setI(i + 1));
  return html`<div class="page" style="padding-bottom:0"
      onTouchStart=${(e) => (x0.current = e.touches[0].clientX)}
      onTouchEnd=${(e) => { const dx = e.changedTouches[0].clientX - (x0.current ?? 0); if (dx > 50 && !last) setI(i + 1); if (dx < -50 && i > 0) setI(i - 1); }}>
    <div class="row between pad" style="height:56px">
      <span class="brandmark" role="img" aria-label="loop" style="width:70px;height:23px"></span>
      ${i > 0 && !last ? html`<button class="textbtn" style="color:inherit" onClick=${done}>דלג</button>` : html`<span></span>`}
    </div>
    <div style="flex:1;display:grid;place-items:center" key=${i}><${SlideArt} i=${i} /></div>
    <div class="pad stagger" key=${`t${i}`}>
      <h1 class="h-xl">${SLIDES[i].t}</h1>
      <p class="lead" style="color:#b9b3a5">${SLIDES[i].b}</p>
    </div>
    <div class="foot">
      <div class="dots mt-8" style="margin-bottom:22px">${SLIDES.map((_, k) => html`<i class=${k === i ? 'on' : ''} style=${k === i ? 'background:var(--lime)' : 'background:#3a3833'}></i>`)}</div>
      <${Btn} kind="lime" onClick=${next}>${last ? 'בואו נתחיל' : 'הבא'}<span class="arrow"><${Ic} n="fwd" s=${20} /></span><//>
    </div>
  </div>`;
}

// ---------- מד התקדמות בהרשמה ----------
const Stepper = ({ n, of, label }) => html`<div class="pad">
  <div class="row gap-6">${Array.from({ length: of }, (_, k) => html`<span style=${`flex:1;height:4px;border-radius:2px;background:${k < n ? 'var(--ink)' : 'var(--paper-3)'};transition:background .4s`}></span>`)}</div>
  <div class="tiny mute mt-8" style="font-weight:700">שלב ${n} מתוך ${of} · ${label}</div>
</div>`;
/** באנר "מצטרפים בהמלצת…" לאורך רישום המומלץ. */
function RefBanner() {
  const f = flow.get();
  const r = f.ref && recByToken(f.ref);
  if (!r) return null;
  const ref = userById(r.referrerId), c = campaign(r.campaignId);
  return html`<div class="pad mt-8"><div class="row gap-12" style="background:var(--lime);border-radius:20px;padding:10px 14px">
    <${Avatar} name=${fullName(ref)} ink />
    <div class="grow small"><b>מצטרפים בהמלצת ${ref?.firstName}</b><div>${money(econ(c).referee)} לארנק שלך אחרי ההצטרפות</div></div>
  </div></div>`;
}

// ---------- C-03 / C-17 טלפון ----------
export function Phone() {
  const f = flow.get();
  const isRef = !!f.ref;
  const [phone, setPhone] = useState(f.phone ? fmtPhone(f.phone).replace('-', '') : '');
  const [name, setName] = useState(f.fullName || '');
  const [err, setErr] = useState({});
  const [touched, setTouched] = useState({});
  const [busy, run] = useBusy();
  const ref = useFocus();
  const nameErr = () => {
    const s = name.trim();
    if (!s) return 'יש להזין שם מלא';
    if (s.split(/\s+/).length < 2 || s.length < 2 || s.length > 60) return 'יש להזין שם פרטי ושם משפחה';
    const [a, ...b] = s.split(/\s+/);
    const e = nameErrors({ firstName: a, lastName: b.join(' ') });
    return e.firstName || e.lastName ? 'השם יכול להכיל אותיות בלבד' : null;
  };
  const valid = !phoneError(phone) && (!isRef || !nameErr());
  const submit = () => {
    const e = { phone: phoneError(phone), name: isRef ? nameErr() : null };
    setErr(e); setTouched({ phone: true, name: true });
    if (e.phone || e.name) return;
    run(() => {
      const res = sendOtp(phone);
      if (!res.ok) return setErr({ phone: res.error });
      flow.set({ phone: res.phone, fullName: isRef ? name.trim() : f.fullName });
      notify({ icon: 'sms', title: 'הודעות · LOOP', body: `קוד האימות שלך ל-LOOP הוא ${res.code}. אין למסור אותו לאף אחד.`, ms: 9000 });
      go('/auth/otp');
    }, 700);
  };
  return html`<div class="page">
    <${Top} backTo=${isRef ? `/r/${f.ref}/get` : '/welcome'} />
    ${isRef ? html`<${Stepper} n=${1} of=${3} label="טלפון" />` : html`<${Stepper} n=${1} of=${4} label="טלפון" />`}
    ${isRef && html`<${RefBanner} />`}
    <div class="pad mt-24 stagger">
      <h1 class="h-lg">${isRef ? 'נרשמים בשנייה' : 'מה מספר הטלפון שלך?'}</h1>
      <p class="lead">${isRef ? 'שם ומספר טלפון, וההטבה אצלך.' : 'נשלח אליך קוד ב-SMS. המספר גם מזהה אותך כלקוח/ה בעסקים שאת/ה מנוי/ה בהם.'}</p>
      ${isRef && html`<${Field} label="שם מלא" error=${touched.name && err.name}>
        <input class="input" ref=${ref} value=${name} maxlength="60" autocomplete="name" placeholder="ישראל ישראלי"
          onInput=${(e) => { setName(e.target.value); if (touched.name) setErr({ ...err, name: null }); }} onBlur=${() => { setTouched({ ...touched, name: true }); setErr({ ...err, name: nameErr() }); }} />
      <//>`}
      <${Field} label="טלפון נייד" error=${touched.phone && err.phone} hint="בלי פרטי אשראי או בנק. ההרשמה לוקחת כ-20 שניות">
        <div class="phone-in"><span class="pre">+972</span>
          <input class="input" ref=${isRef ? null : ref} inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="050-0000000" value=${phone}
            onInput=${(e) => { setPhone(e.target.value.replace(/[^\d\-\s+]/g, '')); if (touched.phone) setErr({ ...err, phone: null }); }}
            onBlur=${() => { if (phone) { setTouched({ ...touched, phone: true }); setErr({ ...err, phone: phoneError(phone) }); } }}
            onKeyDown=${(e) => e.key === 'Enter' && submit()} />
        </div>
      <//>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} busy=${busy} disabled=${!valid} onClick=${submit}>שלחו לי קוד<span class="arrow"><${Ic} n="fwd" s=${20} /></span><//></div>
  </div>`;
}

// ---------- C-04 קוד אימות ----------
export function Otp() {
  const f = flow.get();
  const o = otpState();
  const [digits, setDigits] = useState(['', '', '', '']);
  const [err, setErr] = useState(null);
  const [nonce, setNonce] = useState(0);
  const left = useTimer(60, [nonce]);
  const refs = [useRef(), useRef(), useRef(), useRef()];
  useEffect(() => { if (!o?.phone) go('/auth/phone', true); else setTimeout(() => refs[0].current?.focus(), 400); }, []);
  const submit = (code) => {
    const res = verifyOtp(code);
    if (!res.ok) {
      setErr(res.error); setDigits(['', '', '', '']);
      setTimeout(() => refs[0].current?.focus(), 50);
      return;
    }
    if (res.existing) return afterLogin(res.user, false);
    go(f.ref ? '/auth/terms' : '/auth/terms');
  };
  const setAt = (k, v) => {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) { // הדבקה של קוד מלא
      const all = d.slice(0, 4).split('');
      const next = [0, 1, 2, 3].map((i) => all[i] || '');
      setDigits(next); setErr(null);
      if (all.length === 4) submit(all.join('')); else refs[all.length]?.current?.focus();
      return;
    }
    const next = [...digits]; next[k] = d; setDigits(next); setErr(null);
    if (d && k < 3) refs[k + 1].current?.focus();
    if (d && k === 3 && next.every(Boolean)) submit(next.join(''));
  };
  const resend = () => {
    const res = sendOtp(o.phone);
    if (!res.ok) return toast(res.error, true);
    setNonce(nonce + 1); setErr(null); setDigits(['', '', '', '']);
    notify({ icon: 'sms', title: 'הודעות · LOOP', body: `קוד האימות שלך ל-LOOP הוא ${res.code}. אין למסור אותו לאף אחד.`, ms: 9000 });
  };
  const ss = String(left).padStart(2, '0');
  return html`<div class="page">
    <${Top} backTo="/auth/phone" />
    <${Stepper} n=${2} of=${f.ref ? 3 : 4} label="אימות" />
    <div class="pad mt-24 stagger">
      <h1 class="h-lg">הזנת קוד אימות</h1>
      <p class="lead">שלחנו קוד בן 4 ספרות אל <b class="ltr">${fmtPhone(o?.phone)}</b>. <button class="textbtn" onClick=${() => go('/auth/phone')}>שינוי מספר</button></p>
      <div class=${`boxes ${err ? 'err' : ''}`}>
        ${digits.map((d, k) => html`<input ref=${refs[k]} class=${d ? 'filled' : ''} inputmode="numeric" autocomplete=${k === 0 ? 'one-time-code' : 'off'} maxlength=${k === 0 ? 4 : 1} value=${d} aria-label=${`ספרה ${k + 1}`}
          onInput=${(e) => setAt(k, e.target.value)} onKeyDown=${(e) => { if (e.key === 'Backspace' && !digits[k] && k > 0) refs[k - 1].current?.focus(); }} />`)}
      </div>
      ${err && html`<div class="center mt-16" style="color:var(--coral);font-weight:700" role="alert">${err}</div>`}
      <div class="center mt-24 soft">${left > 0 ? html`שליחה חוזרת בעוד <b class="ltr num">0:${ss}</b>` : html`<button class="textbtn" onClick=${resend}>שליחה חוזרת</button>`}</div>
    </div>
  </div>`;
}

// ---------- C-05 תקנון והסכמות ----------
export function Terms() {
  const f = flow.get();
  const t = activeTerms();
  const [read, setRead] = useState(false);
  const [agree, setAgree] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [busy, run] = useBusy();
  const box = useRef();
  useEffect(() => { const el = box.current; if (el && el.scrollHeight <= el.clientHeight + 8) setRead(true); }, []);
  useEffect(() => { if (!otpState()?.verified) go('/auth/phone', true); }, []);
  const next = () => run(() => {
    flow.set({ marketing });
    if (!f.ref) return go('/auth/details');
    const [first, ...rest] = (f.fullName || '').split(/\s+/);
    const res = createUser({ firstName: first, lastName: rest.join(' '), email: '', marketing });
    if (!report(res)) return;
    afterLogin(res.user, true);
  });
  return html`<div class="page">
    <${Top} backTo="/auth/otp" />
    <${Stepper} n=${3} of=${f.ref ? 3 : 4} label="הסכמות" />
    <div class="pad mt-24">
      <h1 class="h-lg">תקנון ותנאי שימוש</h1>
      <div ref=${box} class="card mt-16" style="height:230px;overflow-y:auto;font-size:14px;line-height:1.65;white-space:pre-wrap;color:var(--ink-soft)"
        onScroll=${(e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 12) setRead(true); }}>
        <b style="color:var(--ink)">${t?.title} · גרסה ${t?.version}</b>\n\n${t?.body}
      </div>
      ${!read && html`<div class="tiny mute mt-8 row gap-6" style="font-weight:700"><${Ic} n="chev" s=${14} />יש לגלול עד הסוף כדי לאשר</div>`}
      <div class="mt-8">
        <${Check} checked=${agree} locked=${!read} onChange=${setAgree}>קראתי ואני מאשר/ת את <b>תנאי השימוש</b>, <b>מדיניות הפרטיות</b> והגבלת האחריות של LOOP<//>
        <${Check} checked=${marketing} onChange=${setMarketing}><span class="soft">אשמח לקבל עדכונים והטבות, ומאשר/ת שימוש במידע לשיפור ההצעות (לא חובה)</span><//>
      </div>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} busy=${busy} disabled=${!agree} onClick=${next}>אישור והמשך<//></div>
  </div>`;
}

// ---------- C-06 פרטים אישיים ----------
export function Details() {
  const f = flow.get();
  const o = otpState();
  // מנוי מוכר במאגר העסק: השם כבר ידוע, רק מאשרים
  const known = o?.phone ? db.hpCustomers.find((h) => h.phone === o.phone) : null;
  const [v, setV] = useState({ firstName: known?.firstName || '', lastName: known?.lastName || '', email: known?.email || '' });
  const [err, setErr] = useState({});
  const [busy, run] = useBusy();
  const r1 = useFocus();
  useEffect(() => { if (!o?.verified) go('/auth/phone', true); }, []);
  const check = (k) => { const e = { ...nameErrors(v), email: emailError(v.email) }; setErr({ ...err, [k]: e[k] || null }); };
  const allErr = () => ({ ...nameErrors(v), ...(emailError(v.email) ? { email: emailError(v.email) } : {}) });
  const submit = () => {
    const e = allErr(); setErr(e);
    if (Object.keys(e).length) return;
    run(() => { const res = createUser({ ...v, marketing: f.marketing }); if (report(res)) afterLogin(res.user, true); }, 900);
  };
  const set = (k) => (e) => { const val = e.target.value; setV((o) => ({ ...o, [k]: val })); setErr((o) => (o[k] ? { ...o, [k]: null } : o)); };
  return html`<div class="page">
    <${Top} backTo="/auth/terms" />
    <${Stepper} n=${4} of=${4} label="פרטים · כמעט סיימנו" />
    <div class="pad mt-24 stagger">
      <h1 class="h-lg">כמה פרטים ונתחיל</h1>
      <p class="lead">רק מה שצריך כדי לזהות אותך. בלי פרטי אשראי או בנק.</p>
      <div class="row gap-16" style="align-items:flex-start">
        <div class="grow"><${Field} label="שם פרטי" error=${err.firstName}><input class="input" ref=${r1} maxlength="30" autocomplete="given-name" value=${v.firstName} onInput=${set('firstName')} onBlur=${() => v.firstName && check('firstName')} /><//></div>
        <div class="grow"><${Field} label="שם משפחה" error=${err.lastName}><input class="input" maxlength="30" autocomplete="family-name" value=${v.lastName} onInput=${set('lastName')} onBlur=${() => v.lastName && check('lastName')} /><//></div>
      </div>
      <${Field} label="טלפון נייד">
        <div class="row between" style="border-bottom:2px solid var(--line);padding:10px 0"><span class="ltr" style="font-size:20px;font-weight:500">${fmtPhone(o?.phone)}</span><span class="tag ok"><${Ic} n="check" s=${14} w=${2.6} />אומת</span></div>
      <//>
      <${Field} label="אימייל (רשות)" error=${err.email}><input class="input ltr" style="display:block;text-align:right" type="email" maxlength="254" autocomplete="email" placeholder="name@example.com" value=${v.email} onInput=${set('email')} onBlur=${() => check('email')} /><//>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} busy=${busy} disabled=${!v.firstName.trim() || !v.lastName.trim()} onClick=${submit}>המשך<//></div>
  </div>`;
}

// ---------- C-07 זיהוי כלקוח ----------
export function Hello() {
  const u = meUser();
  if (!u) { go('/auth/phone', true); return null; }
  const biz = eligibleBizIds(u).map(bizById);
  const other = memberships(u).filter((h) => !eligibleBizIds(u).includes(h.businessId));
  const ok = biz.length > 0;
  return html`<div class="page">
    <div class="spacer"></div>
    <div class="pad center stagger">
      <div class="burst">
        <svg class="r" viewBox="0 0 190 190"><circle class="draw" cx="95" cy="95" r="88" fill="none" stroke=${ok ? 'var(--ink)' : 'var(--paper-3)'} stroke-width="5" stroke-linecap="round" /></svg>
        <div class="core" style=${ok ? '' : 'background:var(--paper-2)'}>${ok ? html`<${Ic} n="check" s=${52} w=${2.6} />` : html`<${Ic} n="user" s=${46} />`}</div>
        ${ok && [[-80, -40], [80, -50], [-70, 60], [86, 52], [0, -96], [0, 96]].map(([x, y]) => html`<i class="spark" style=${`--x:${x}px;--y:${y}px`}></i>`)}
      </div>
      <h1 class="h-lg mt-24">${ok ? `זיהינו אותך כלקוח/ה ${biz.map((b) => b.name).join(' ו-')}` : `נעים להכיר, ${u.firstName}`}</h1>
      <p class="lead">${ok ? 'מעכשיו אפשר להמליץ לחברים ולקבל כסף לארנק על כל מי שמצטרף.' : 'לא מצאנו אותך במאגר העסקים. אפשר לקבל המלצות מחברים וליהנות מההטבות, ואם יש לך מנוי פעיל, הזיהוי יתעדכן אוטומטית.'}</p>
      ${ok && html`<div class="col gap-6 mt-16" style="align-items:center">${biz.map((b) => { const h = memberships(u).find((x) => x.businessId === b.id); return html`<span class="tag ink"><span class="dt" style="background:var(--lime)"></span>${b.name} · ${branchName(b.id, h.homeClub)}</span>`; })}</div>`}
      ${!ok && other.length > 0 && html`<p class="small mute mt-12">נמצאת רשומה אצל ${other.map((h) => bizById(h.businessId)?.name).join(', ')}, אבל המנוי אינו פעיל כרגע.</p>`}
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} kind=${ok ? 'lime' : ''} onClick=${() => go('/auth/push', true)}>${ok ? 'יאללה, בואו נתחיל' : 'המשך'}<span class="arrow"><${Ic} n="fwd" s=${20} /></span><//></div>
  </div>`;
}

// ---------- C-08 הרשאות ----------
export function Push() {
  const finish = (on) => {
    setPushEnabled(on);
    if (on) notify({ title: 'LOOP', body: 'ההתראות פועלות. נעדכן כשחבר נרשם או מצטרף בזכותך' });
    go('/home', true);
  };
  return html`<div class="page">
    <div class="spacer"></div>
    <div class="pad center stagger">
      <div style="width:132px;height:132px;border-radius:44px;background:var(--ink);color:var(--lime);display:grid;place-items:center;margin:0 auto;transform:rotate(-8deg)"><${Ic} n="bell" s=${58} w=${1.6} /></div>
      <h1 class="h-lg mt-32">לא לפספס אף הטבה</h1>
      <p class="lead">נעדכן כשעולה קמפיין חדש, וכשחבר נרשם או מצטרף בזכותך. רק דברים שחשובים.</p>
      <div class="card mt-24" style="text-align:right"><div class="row gap-12"><span class="avatar ink" style="width:38px;height:38px;font-size:14px">L</span><div class="grow small"><b>LOOP</b><div class="soft">יואב הצטרף בזכותך! ₪150 נכנסו לארנק 🎉</div></div></div></div>
    </div>
    <div class="spacer"></div>
    <div class="foot col gap-12"><${Btn} onClick=${() => finish(true)}>אפשר התראות<//><${Btn} kind="ghost" onClick=${() => finish(false)}>לא עכשיו<//></div>
  </div>`;
}

// ---------- אישור מחדש של תקנון שהתעדכן ----------
export function Reconsent() {
  const t = activeTerms();
  const [agree, setAgree] = useState(false);
  return html`<div class="page">
    <div class="pad mt-24">
      <span class="tag warm">עדכון</span>
      <h1 class="h-lg mt-12">התקנון התעדכן</h1>
      <p class="lead">כדי להמשיך יש לאשר את גרסה ${t.version}.</p>
      <div class="card mt-16" style="height:300px;overflow-y:auto;font-size:14px;line-height:1.65;white-space:pre-wrap;color:var(--ink-soft)">${t.body}</div>
      <${Check} checked=${agree} onChange=${setAgree}>קראתי ואני מאשר/ת את התקנון המעודכן<//>
    </div>
    <div class="spacer"></div>
    <div class="foot"><${Btn} disabled=${!agree} onClick=${() => { if (report(acceptTerms(), 'תודה, אפשר להמשיך')) go('/home', true); }}>אישור והמשך<//></div>
  </div>`;
}

export function Blocked({ u }) {
  const b = bizById(memberships(u)[0]?.businessId) || db.businesses[0];
  return html`<div class="page">
    <div class="spacer"></div>
    <div class="pad center stagger">
      <div style="width:110px;height:110px;border-radius:50%;background:var(--coral-soft);color:var(--coral);display:grid;place-items:center;margin:0 auto"><${Ic} n="lock" s=${46} /></div>
      <h1 class="h-lg mt-24">החשבון חסום כרגע</h1>
      <p class="lead">${u.blocked.reason}. אפשר לפנות לתמיכה של LOOP כדי לשחרר את החסימה.</p>
    </div>
    <div class="spacer"></div>
    <div class="foot"><a class="btn" href=${`tel:${b.supportPhone}`} style="text-decoration:none"><${Ic} n="phone" s=${20} />פנייה לתמיכה<//></div>
  </div>`;
}
