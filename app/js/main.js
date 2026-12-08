// אפליקציית המשתמש של LOOP: נתב, מסגרת מכשיר, סרגל ניווט וקונסולת הדגמה.
import { html, render, useState, useEffect } from '../../js/lib.js';
import { useDb, db, wallet } from '../../js/store.js';
import { meUser, session, isReferrer, demoPeople, campaign, myRecs, eligibleBizIds, bizById, importRec, recUrl } from './data.js';
import { fullName, fmtPhone } from '../../js/logic.js';
import { Ic, Layers, Avatar, go, toast, artBg } from './ui.js';
import * as O from './screens/onboard.js';
import * as H from './screens/home.js';
import * as M from './screens/me.js';
import * as F from './screens/friend.js';

// ---------- נתב ----------
function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { path, parts: path.split('/').filter(Boolean), query };
}
function useRoute() {
  const [r, setR] = useState(parse());
  useEffect(() => { const f = () => setR(parse()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}
// כניסה ממסכי הבקאופיס: "צפייה כמשתמש" ו"פתיחה כחבר/ה" (מכשיר חדש, בלי סשן)
// נרשם לפני הנתב, כך שרץ לפניו גם בשינוי hash (חלון האפליקציה כבר פתוח והאדמין לוחץ שוב)
function boot() {
  const { parts, query } = parse();
  if (parts[0] === 'r' && parts[1]) importRec(parts[1], query);
  if (query.d === 'new') { session.clear(); O.flow.clear(); location.replace(`#/${parts.join('/')}`); }
  if (parts[0] === 'as' && parts[1]) {
    const u = db.users.find((x) => x.id === parts[1] && !x.deletedAt);
    if (u) { session.set(u.id); location.replace('#/home'); } else location.replace('#/');
  }
}
boot();
window.addEventListener('hashchange', boot);

/** מסך לפי נתיב: { view, tab, dark, tint, auth } */
function resolve({ parts, query }) {
  const [a, b, c] = parts;
  const u = meUser();
  const R = (view, o = {}) => ({ view, ...o });
  if (!a) return R(html`<${O.Splash} />`, { dark: true });
  if (a === 'welcome') return R(html`<${O.Welcome} />`, { dark: true });
  if (a === 'auth') {
    const s = { phone: O.Phone, otp: O.Otp, terms: O.Terms, details: O.Details, hello: O.Hello, push: O.Push, reconsent: O.Reconsent }[b];
    return s ? R(html`<${s} />`) : R(html`<${O.Phone} />`);
  }
  if (a === 'r' && b) {
    if (c === 'get') return R(html`<${F.Install} token=${b} />`);
    return R(html`<${F.Landing} token=${b} key=${b} />`, { web: true });
  }
  if (a === 'preview' && b) {
    const camp = campaign(b);
    return R(html`<${H.CampaignView} id=${b} preview />`, { tint: camp && artBg(camp.id) });
  }
  // מכאן והלאה: מסכים למשתמש מחובר
  if (!u) return R(null, { redirect: '/' });
  if (u.blocked) return R(html`<${O.Blocked} u=${u} />`);
  const map = {
    home: () => R(html`<${H.Home} />`, { tab: 'home' }),
    recs: () => R(html`<${M.Recs} />`, { tab: 'recs' }),
    wallet: () => (b === 'payout' ? R(html`<${M.Payout} />`) : R(html`<${M.Wallet} />`, { tab: 'wallet' })),
    me: () => (b === 'edit' ? R(html`<${M.EditProfile} />`) : b === 'terms' ? R(html`<${M.TermsView} />`) : R(html`<${M.Profile} />`, { tab: 'me' })),
    alerts: () => R(html`<${M.Alerts} />`),
    c: () => (c === 'share' ? R(html`<${H.Share} id=${b} key=${b} />`) : R(html`<${H.CampaignView} id=${b} key=${b} />`, { tint: campaign(b) && artBg(b) })),
    sent: () => R(html`<${H.Sent} id=${b} query=${query} />`, { dark: true }),
    biz: () => R(html`<${H.BizView} id=${b} key=${b} />`, { tint: artBg(b) }),
    offer: () => R(html`<${F.Offer} id=${b} query=${query} key=${b} />`),
    pay: () => R(html`<${F.Pay} id=${b} key=${b} />`),
    done: () => R(html`<${F.Done} id=${b} />`, { dark: true }),
    code: () => R(html`<${F.CodeView} id=${b} />`, { dark: true }),
  };
  return (map[a] || (() => R(null, { redirect: '/home' })))();
}

// ---------- סרגל ניווט ----------
function Tabbar({ tab }) {
  const u = meUser();
  const w = wallet(u.id);
  const items = [
    ['home', '/home', 'home', 'בית'],
    isReferrer(u) || myRecs(u).length ? ['recs', '/recs', 'loop', 'המלצות'] : null,
    ['wallet', '/wallet', 'wallet', 'ארנק', w.available > 0],
    ['me', '/me', 'user', 'פרופיל'],
  ].filter(Boolean);
  return html`<nav class="tabbar" aria-label="ניווט ראשי">${items.map(([k, to, ic, l, badge]) => html`<a href=${`#${to}`} class=${tab === k ? 'on' : ''} aria-current=${tab === k ? 'page' : null}><${Ic} n=${ic} s=${21} w=${tab === k ? 2.2 : 1.8} />${l}${badge && tab !== k && html`<span class="badge"></span>`}</a>`)}</nav>`;
}

// ---------- קונסולת הדגמה (מחוץ למכשיר, בדסקטופ בלבד) ----------
function Console() {
  const u = meUser();
  const { personas, fresh } = demoPeople();
  const recs = u ? myRecs(u).filter((r) => r.status !== 'purchased').slice(0, 4) : [];
  const as = (id) => { session.set(id); go('/home'); };
  const tryReg = (phone) => { session.clear(); O.flow.clear(); O.flow.set({ phone }); go('/auth/phone'); toast('המספר הוזן. לוחצים "שלחו לי קוד"'); };
  const newUser = () => { session.clear(); O.flow.clear(); try { localStorage.removeItem('loop-app-welcomed'); } catch (e) { /* לא חובה */ } go('/'); };
  return html`<aside class="console">
    <div class="brand"><span class="brandsym" style="width:44px;height:21px"></span><span class="brandmark" role="img" aria-label="loop" style="width:76px;height:25px"></span></div>
    <div class="note">אפליקציית המשתמש, מחוברת לאותם נתונים של הבקאופיס. כל פעולה כאן מופיעה שם מיד, ולהפך.</div>
    <h4>מחובר/ת עכשיו</h4>
    ${u ? html`<div class="p on"><${Avatar} name=${fullName(u)} /><div class="grow"><b>${fullName(u)}</b><div class="small mute">${isReferrer(u) ? `ממליץ/ה · ${eligibleBizIds(u).map((id) => bizById(id).name).join(', ')}` : 'משתמש/ת'}</div></div></div>`
      : html`<div class="p"><span class="avatar" style="background:var(--paper-2)">?</span><div class="grow"><b>אורח/ת</b><div class="small mute">לא מחובר/ת</div></div></div>`}
    <h4>צפייה כמשתמש/ת</h4>
    ${personas.filter((p) => p.user.id !== u?.id).map((p) => html`<button class="p" onClick=${() => as(p.user.id)}><${Avatar} name=${fullName(p.user)} /><div class="grow"><b>${fullName(p.user)}</b><div class="small mute">${p.role}</div></div></button>`)}
    <button class="p" onClick=${newUser}><span class="avatar" style="background:var(--paper-2)"><${Ic} n="plus" s=${16} /></span><div class="grow"><b>משתמש/ת חדש/ה</b><div class="small mute">מההתחלה: היכרות והרשמה</div></div></button>
    ${fresh.length > 0 && html`<h4>הרשמה אמיתית כממליץ/ה</h4>
      <div class="note" style="margin:0 0 8px">מנויים זכאים במאגר שעוד לא נרשמו. ההרשמה עם המספר מזהה אותם אוטומטית.</div>
      ${fresh.map((f) => html`<button class="p" onClick=${() => tryReg(f.phone)}><${Avatar} name=${f.name} /><div class="grow"><b>${f.name}</b><div class="small mute"><span class="ltr">${fmtPhone(f.phone)}</span> · ${f.biz}</div></div></button>`)}`}
    ${recs.length > 0 && html`<h4>פתיחת המלצה כחבר/ה</h4>
      <div class="note" style="margin:0 0 8px">נפתח בלשונית חדשה, כמו מכשיר של החבר/ה.</div>
      ${recs.map((r) => html`<button class="p" onClick=${() => window.open(recUrl(r), '_blank')}><span class="avatar" style=${`background:${artBg(r.campaignId)};color:var(--paper)`}><${Ic} n="link" s=${15} /></span><div class="grow"><b>${r.toName || 'המלצה'} · ${campaign(r.campaignId)?.title}</b><div class="small mute">${{ sent: 'נשלחה', opened: 'נפתחה', registered: 'נרשם/ה' }[r.status]}</div></div><${Ic} n="ext" s=${15} /></button>`)}`}
    <a class="back" href="../index.html"><${Ic} n="back" s=${16} />חזרה לבקאופיס</a>
  </aside>`;
}

function Clock() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setT(new Date()), 15000); return () => clearInterval(id); }, []);
  return html`<span>${t.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>`;
}

function App() {
  useDb();
  const route = useRoute();
  const r = resolve(route);
  // הפניה רק אם הנתיב עדיין נוכחי (אחרת רינדור ישן עם סשן שנוקה ידרוס כניסה מקישור)
  useEffect(() => { if (r.redirect && parse().path === route.path) go(r.redirect, true); }, [r.redirect, route.path]);
  useEffect(() => { document.querySelector('.view')?.scrollTo(0, 0); }, [route.path]);
  const dark = !!r.dark;
  const tint = r.tint;
  return html`<div class="stage">
    <div class="device">
      <div class=${`screen ${dark ? 'dark' : ''}`}>
        <div class="island"></div>
        <div class="statusbar" style=${tint ? `background:${tint};color:var(--ink)` : ''}><${Clock} /><span class="icons">
          <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="7" rx="1" /><rect x="10" y="2.5" width="3" height="9.5" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
          <svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="16" height="8" rx="2" fill="currentColor" /><rect x="23.5" y="4" width="1.8" height="4" rx=".9" fill="currentColor" opacity=".4" /></svg>
        </span></div>
        <main class="view" key=${route.path}>${r.view}</main>
        ${r.tab && html`<${Tabbar} tab=${r.tab} />`}
        <${Layers} />
        <div class="home-ind"></div>
      </div>
    </div>
    <${Console} />
  </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
