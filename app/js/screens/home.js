// בית (C-09 + Discover + פיד), מסך קמפיין לממליץ (C-10), שליחת המלצה (C-11) ודף עסק (C-14).
import { html, useState, useEffect } from '../../../js/lib.js';
import {
  db, meUser, liveCampaigns, canRecommend, isReferrer, eligibleBizIds, bizById, campaign, econ, capLeft, campaignAvailability, categoryOf, memberships,
  isEligible, branchName, homeMembership, myRecs, offersFor, wallet, myGame, unreadCount, sendRec, shareText, recUrl, channelHref, CHANNEL_NAMES, shortLink, likePost, txOfRec, codeOfRec, viewPost,
} from '../data.js';
import { money, fmtDate, fullName } from '../../../js/logic.js';
import { Ic, Top, Btn, Tag, Acc, Art, Ring, notify, toast, report, go, back, Avatar, artBg } from '../ui.js';

const short = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || '');
const rewardLabel = (c, who) => { const r = c.economics[who === 'me' ? 'referrerReward' : 'refereeReward']; return r?.type === 'pct' ? `${r.value}%` : money(econ(c)[who === 'me' ? 'referrer' : 'referee']); };

// ---------- כרטיס קמפיין גדול (ממליץ) ----------
function CampCard({ c, u, lime }) {
  const e = econ(c), b = bizById(c.businessId);
  const left = capLeft(c);
  const can = canRecommend(u, c);
  return html`<div class=${`${lime ? 'lime-card' : 'grad-card'} camp press`} onClick=${() => go(`/c/${c.id}`)}>
    ${!lime && html`<${Art} seed=${c.id} />`}
    <div class="row between"><span class=${`tag ${lime ? 'ink' : 'glass'}`}>${b.name}</span>${c.featured && html`<span class=${`tag ${lime ? '' : 'lime'}`} style=${lime ? 'background:rgba(23,32,92,.1)' : ''}>מומלץ</span>`}</div>
    <div class="spacer"></div>
    <div class="tiny" style="opacity:.75;font-weight:700">את/ה מקבל/ת על כל חבר/ה</div>
    <div class="amount big-reward">${rewardLabel(c, 'me')}</div>
    <div class="h-sm mt-8" style="font-weight:600">${c.title}</div>
    <div class="row between mt-16">
      <div class="small" style="opacity:.8">החבר/ה מקבל/ת ${money(e.referee)}<br />בתוקף עד ${fmtDate(c.endDate || c.startDate)}${left != null ? ` · נותרו ${left} מקומות` : ''}</div>
      ${can && html`<button class="go-circle" aria-label="המלצה לחבר" onClick=${(ev) => { ev.stopPropagation(); go(`/c/${c.id}/share`); }}><${Ic} n="send" s=${24} w=${2} /></button>`}
    </div>
  </div>`;
}
function CampRow({ c, u }) {
  const b = bizById(c.businessId), e = econ(c), k = categoryOf(c);
  const can = canRecommend(u, c);
  return html`<button class="li press" onClick=${() => go(`/c/${c.id}`)}>
    <span class="thumb" style=${`background:${artBg(c.id)}`}><${Art} seed=${c.id} /><span style="position:relative">${b.short || b.name[0]}</span></span>
    <div class="main"><div class="ttl">${c.title}</div><div class="sub">${b.name}${k ? ` · ${k.name}` : ''}</div>
      <div class="row gap-6 mt-8">${can ? html`<span class="tag lime">${rewardLabel(c, 'me')} לך</span>` : html`<span class="tag">לחברים של ${b.name}</span>`}<span class="tag">${money(e.referee)} לחבר/ה</span></div>
    </div>
    <${Ic} n="fwd" s=${18} />
  </button>`;
}
function Post({ p }) {
  const [liked, setLiked] = useState(false);
  const c = p.campaignId && campaign(p.campaignId);
  const kind = { story: 'סיפור הצלחה', tip: 'טיפ', promo: 'חדש ב-LOOP' }[p.type];
  return html`<div class=${p.type === 'story' ? 'lime-card' : 'card'} style="border-radius:26px">
    <div class="row between"><span class=${`tag ${p.type === 'story' ? 'ink' : ''}`}>${kind}</span>${p.pinned && html`<span class="tiny" style="font-weight:700;opacity:.6">נעוץ</span>`}</div>
    <h3 class="h-md mt-12">${p.title}</h3>
    <p class="small mt-8" style="line-height:1.55;margin-bottom:0;opacity:.8">${p.body}</p>
    <div class="row between mt-16">
      <button class="row gap-6" style="border:0;background:none;padding:0;font-weight:700" onClick=${() => { if (!liked) { likePost(p.id); setLiked(true); } }} aria-pressed=${liked}>
        <span style=${`color:${liked ? 'var(--coral)' : 'inherit'};transition:transform .3s var(--bounce);transform:scale(${liked ? 1.25 : 1})`}><${Ic} n="heart" s=${20} /></span><span class="small">${(p.likes || 0)}</span>
      </button>
      ${c && c.status === 'active' && html`<button class="textbtn small" onClick=${() => go(`/c/${c.id}`)}>לקמפיין</button>`}
    </div>
  </div>`;
}

// ---------- C-09 בית ----------
export function Home() {
  const u = meUser();
  const [cat, setCat] = useState('');
  const live = liveCampaigns();
  const mine = live.filter((c) => canRecommend(u, c));
  const referrer = isReferrer(u);
  const w = wallet(u.id);
  const g = myGame(u);
  const offers = offersFor(u).filter((r) => r.status !== 'purchased' || codeOfRec(r)?.status === 'issued');
  const cats = db.categories.filter((k) => k.active).sort((a, b) => a.order - b.order).filter((k) => live.some((c) => categoryOf(c)?.id === k.id));
  const discover = live.filter((c) => !mine.includes(c) && (!cat || categoryOf(c)?.id === cat));
  const posts = db.posts.filter((p) => p.status === 'published').sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.publishAt || '').localeCompare(a.publishAt || ''));
  const home = homeMembership(u);
  const unread = unreadCount(u);
  const hour = new Date().getHours();
  const hi = hour < 5 ? 'לילה טוב' : hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
  return html`<div class="page with-tabs">
    <div class="row pad" style="height:62px">
      <span class="brandmark" role="img" aria-label="loop" style="width:72px;height:24px"></span>
      <div class="spacer"></div>
      <button class="iconbtn" onClick=${() => go('/alerts')} aria-label=${`התראות${unread ? `, ${unread} חדשות` : ''}`}><${Ic} n="bell" s=${21} />${unread > 0 && html`<span class="dot">${unread > 9 ? '9+' : unread}</span>`}</button>
      <button class="iconbtn clear" style="padding:0" onClick=${() => go('/me')} aria-label="פרופיל"><${Avatar} name=${fullName(u)} /></button>
    </div>
    <div class="pad stagger">
      <div class="mt-8">
        <h1 class="h-xl">${hi}, ${u.firstName}</h1>
        ${referrer && home && html`<div class="mt-12"><span class="tag ink"><span class="dt" style="background:var(--lime)"></span>מזוהה כלקוח/ה ${bizById(home.businessId).name} · ${branchName(home.businessId, home.homeClub)}</span></div>`}
      </div>

      ${(referrer || w.pending + w.available + w.withdrawn > 0) && html`<div class="card stat-strip mt-16">
        <button class="press" onClick=${() => go('/wallet')} aria-label=${`ארנק: ${money(w.available)} זמין${w.pending ? `, ${money(w.pending)} בדרך` : ''}`}>
          <span class="ico"><${Ic} n="wallet" s=${20} /></span>
          <span class="grow"><span class="amount">${money(w.available)}</span><span class="tiny mute">${w.pending ? `+${money(w.pending)} בדרך` : 'בארנק · זמין למשיכה'}</span></span>
        </button>
        ${referrer && g.enabled && html`<span class="sep" aria-hidden="true"></span>
        <button class="press" onClick=${() => go('/recs')} aria-label=${`${g.purchased} הצטרפו בזכותך, רמה: ${g.level.name}`}>
          <${Ring} size=${40} stroke=${5} value=${g.progress}><b class="small">${g.purchased}</b><//>
          <span class="grow"><span class="lbl">הצטרפו</span><span class="tiny mute">${g.level.name}</span></span>
        </button>`}
      </div>`}

      ${offers.length > 0 && html`<div class="mt-32">
        <h2 class="h-md">ההטבות שלך</h2>
        <div class="col gap-12 mt-12">${offers.map((r) => { const c = campaign(r.campaignId), ref = db.users.find((x) => x.id === r.referrerId); return html`<button class="lime-card press" style="border:0;text-align:right;padding:18px" onClick=${() => go(`/offer/${r.id}`)}>
          <div class="row gap-12"><${Avatar} name=${fullName(ref)} ink /><div class="grow"><div class="small" style="font-weight:700">${ref.firstName} המליץ/ה לך</div><div class="h-sm" style="font-weight:600">${c.title}</div></div><${Ic} n="fwd" /></div>
          <div class="row gap-6 mt-12"><span class="tag ink">${money(econ(c).referee)} לארנק שלך</span>${codeOfRec(r)?.status === 'issued' && html`<span class="tag ink">יש לך קוד מימוש</span>`}</div>
        </button>`; })}</div>
      </div>`}

      ${referrer && html`<div class="mt-32">
        <div class="row between"><h2 class="h-md">קמפיינים פעילים</h2><span class="tag">${mine.length}</span></div>
        ${mine.length ? html`<div class="carousel mt-12">${mine.map((c, i) => html`<${CampCard} c=${c} u=${u} lime=${i % 2 === 1} />`)}</div>`
          : html`<div class="card mt-12 center" style="padding:30px 20px"><${Ic} n="clock" s=${30} /><div class="h-sm mt-8">אין כרגע קמפיין פעיל</div><div class="small mute mt-4">נעדכן ברגע שיעלה קמפיין חדש</div></div>`}
      </div>`}

      ${!referrer && offers.length === 0 && html`<div class="ink-card mt-24" style="padding:24px">
        <${Art} seed="welcome" opacity=${0.45} />
        <div class="h-md" style="position:relative">איך זה עובד?</div>
        <p class="small mt-8" style="position:relative;line-height:1.6;opacity:.85">חברים שלך שמנויים בעסקים ב-LOOP יכולים לשלוח לך המלצה אישית. כשמצטרפים דרכה, מקבלים כסף לארנק. אם יש לך מנוי פעיל, הזיהוי יתעדכן אוטומטית.</p>
      </div>`}

      ${(discover.length > 0 || cat) && html`<div class="mt-32">
        <h2 class="h-md">${referrer ? 'גלו עוד' : 'מה יש ב-LOOP'}</h2>
        ${cats.length > 1 && html`<div class="chips mt-12"><button class=${`chip ${!cat ? 'on' : ''}`} onClick=${() => setCat('')}>הכול</button>${cats.map((k) => html`<button class=${`chip ${cat === k.id ? 'on' : ''}`} onClick=${() => setCat(k.id)}><i style=${`background:${k.color}`}></i>${k.name}</button>`)}</div>`}
        <div class="list mt-12">${discover.length ? discover.map((c) => html`<${CampRow} c=${c} u=${u} />`) : html`<div class="li"><div class="main sub">אין קמפיינים בקטגוריה הזו כרגע</div></div>`}</div>
      </div>`}

      ${posts.length > 0 && html`<div class="mt-32">
        <h2 class="h-md">מה חדש</h2>
        <div class="col gap-12 mt-12">${posts.map((p) => html`<${Post} p=${p} key=${p.id} />`)}</div>
      </div>`}
    </div>
  </div>`;
}

// ---------- C-10 מסך קמפיין לממליץ ----------
export function CampaignView({ id, preview }) {
  const u = meUser();
  const c = campaign(id);
  useEffect(() => { if (c && !preview) { c.exposures = (c.exposures || 0) + 1; } }, [id]);
  if (!c) return html`<div class="page"><${Top} /><div class="pad center mt-32"><h1 class="h-md">הקמפיין לא נמצא</h1></div></div>`;
  const b = bizById(c.businessId), e = econ(c);
  const na = campaignAvailability(c);
  const can = canRecommend(u, c);
  const left = capLeft(c);
  const recs = u ? myRecs(u).filter((r) => r.campaignId === c.id) : [];
  const joined = recs.filter((r) => r.status === 'purchased').length;
  const code = c.economics.paymentModel === 'code', rec = c.economics.recurring?.enabled;
  const [fg] = [artBg(c.id)];
  const reason = na || (!u ? 'יש להתחבר כדי להמליץ' : !can ? (memberships(u).some((h) => h.businessId === b.id) ? `ההמלצה פתוחה למנויים פעילים בקבוצת הממליצים של ${b.name}` : `רק מנויים של ${b.name} יכולים להמליץ על הקמפיין`) : null);
  return html`<div class="page" style="padding-bottom:0">
    <div class="hero" style=${`background:${fg}`}>
      <${Art} seed=${c.id} />
      <div class="row" style="height:58px">
        <button class="iconbtn" style="background:rgba(255,255,255,.55)" onClick=${() => (preview ? window.close() : back())} aria-label="חזרה"><${Ic} n="back" /></button>
        <div class="spacer"></div>
        ${preview && html`<span class="tag lime">תצוגה מקדימה</span>`}
      </div>
      <div class="stagger mt-32">
        <button class="tag glass" style="border:0" onClick=${() => go(`/biz/${b.id}`)}>${b.name} <${Ic} n="fwd" s=${14} /></button>
        <h1 class="h-xl mt-12" style="max-width:300px">${c.title}</h1>
        <div class="row gap-6 mt-16 wrap">
          <span class="tag glass">בתוקף עד ${fmtDate(c.endDate || c.startDate)}</span>
          ${left != null && html`<span class="tag glass">נותרו ${left} מקומות</span>`}
        </div>
      </div>
    </div>
    <div class="pad stagger" style="margin-top:-18px;position:relative">
      <div class="tiles">
        <div class="tile ink"><div class="tiny" style="opacity:.7;font-weight:700">את/ה מקבל/ת</div><div class="amount mt-8" style="font-size:36px;color:var(--lime)">${rewardLabel(c, 'me')}</div><div class="tiny mt-4" style="opacity:.6">על כל חבר/ה שמצטרף/ת</div></div>
        <div class="tile lime"><div class="tiny" style="font-weight:700;opacity:.7">החבר/ה מקבל/ת</div><div class="amount mt-8" style="font-size:36px">${money(e.referee)}</div><div class="tiny mt-4" style="opacity:.7">לארנק, אחרי ההצטרפות</div></div>
      </div>
      ${c.description && html`<p class="lead" style="color:var(--ink)">${c.description}</p>`}
      <div class="card mt-16">
        <dl class="facts" style="margin:0">
          <dt>מחיר</dt><dd>${rec ? `${money(e.monthly)} לחודש × ${e.months}` : money(e.total)}</dd>
          ${(c.economics.addons || []).map((a) => html`<dt>${a.name}</dt><dd>${a.free ? 'ללא עלות' : money(a.price)}</dd>`)}
          <dt>תשלום</dt><dd>${code ? `בעסק, עם קוד מימוש` : 'באפליקציה'}${Number(c.economics.maxInstallments) > 1 ? ` · עד ${c.economics.maxInstallments} תשלומים` : ''}</dd>
          <dt>תאריכים</dt><dd>${fmtDate(c.startDate)}${c.endDate && c.endDate !== c.startDate ? ` – ${fmtDate(c.endDate)}` : ''}</dd>
          ${c.redeemUntil && html`<dt>מימוש עד</dt><dd>${fmtDate(c.redeemUntil)}</dd>`}
        </dl>
      </div>
      ${recs.length > 0 && html`<button class="card press mt-12 row gap-12" style="border:0;width:100%;text-align:right" onClick=${() => go('/recs')}>
        <${Ring} size=${54} stroke=${6} value=${recs.length ? joined / recs.length : 0}><b class="small">${joined}</b><//>
        <div class="grow"><b>שלחת ${recs.length} המלצות בקמפיין הזה</b><div class="small mute">${joined} הצטרפו · ${recs.filter((r) => r.status === 'registered').length} נרשמו ועוד לא רכשו</div></div><${Ic} n="fwd" s=${18} />
      </button>`}
      <div class="mt-16">
        <${Acc} title="תנאי הקמפיין">${c.terms}\n\nהתגמול ניתן רק אחרי שהחבר/ה משלים/ה רכישה, וזמין למשיכה בתום ${db.settings.rewardHoldDays} יום.<//>
        <${Acc} title="איך מממשים?">${c.redemptionInfo || 'פרטי המימוש יופיעו אחרי הרכישה.'}<//>
      </div>
    </div>
    <div class="spacer" style="min-height:24px"></div>
    <div class="foot">
      ${reason && !preview && html`<div class="small center soft" style="margin-bottom:10px;font-weight:600">${reason}</div>`}
      <${Btn} kind="lime" disabled=${!!reason || preview} onClick=${() => go(`/c/${c.id}/share`)}><${Ic} n="send" s=${20} />המלצה לחבר/ה<//>
    </div>
  </div>`;
}

// ---------- C-11 שליחת המלצה ----------
export function Share({ id }) {
  const u = meUser(), c = campaign(id);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(null);
  if (!c) { go('/home', true); return null; }
  const b = bizById(c.businessId);
  const text = shareText(c, u);
  const block = campaignAvailability(c) || (!canRecommend(u, c) ? 'רק מנויים פעילים יכולים להמליץ' : null);
  // הכול קורה בתוך הלחיצה עצמה, אחרת הדפדפן חוסם את פתיחת חלון השיתוף
  const send = (channel) => {
    if (busy) return;
    const res = sendRec(c.id, channel, name);
    if (!report(res)) return;
    const url = recUrl(res.rec), href = channelHref(channel, text, url);
    if (href?.startsWith('http')) window.open(href, '_blank', 'noopener');
    else if (href) { const a = document.createElement('a'); a.href = href; a.click(); }
    else if (channel === 'copy') { try { navigator.clipboard?.writeText(`${text}\n${url}`); } catch (e) { /* בלי לוח */ } }
    else if (channel === 'other') navigator.share?.({ title: c.title, text, url }).catch(() => {});
    setBusy(channel);
    setTimeout(() => { setBusy(null); go(`/sent/${res.rec.id}${channel === 'copy' ? '?copied=1' : ''}`, true); }, 450);
  };
  const Ch = ({ id, ic, bg, s = 24 }) => html`<button class="channel" disabled=${!!block} onClick=${() => send(id)}><span class="cico" style=${`background:${bg}`}>${busy === id ? html`<span class="btn busy" style="background:none;height:auto;width:auto;padding:0"></span>` : html`<${Ic} n=${ic} s=${s} />`}</span>${CHANNEL_NAMES[id]}</button>`;
  return html`<div class="page">
    <${Top} close title="המלצה לחבר/ה" />
    <div class="pad stagger">
      <p class="soft" style="margin:0;line-height:1.55">לכל שליחה נוצר קישור אישי משלה, כך שנדע בדיוק מי הצטרף בזכותך.</p>
      <label class="field"><span class="lbl">למי שולחים? (לא חובה, רק בשבילך)</span><input class="input" maxlength="30" placeholder="למשל: נועה מהעבודה" value=${name} onInput=${(e) => setName(e.target.value)} /></label>
      <div class="chat mt-24">
        <div class="bubble">${text}
          <div class="lnk"><div class="art" style=${`background:${artBg(c.id)}`}><${Art} seed=${c.id} /></div>
            <div class="meta"><b>${c.title}</b><div class="mute ltr" style="display:block;text-align:right">${b.name} · loop.app/r/…</div></div></div>
          <div class="tiny mute" style="text-align:left;margin-top:4px">${new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })} ✓✓</div>
        </div>
      </div>
      <div class="eyebrow mt-24">איך לשלוח?</div>
      <div class="channels mt-12">
        <${Ch} id="whatsapp" ic="wa" bg="#25d366" s=${26} />
        <${Ch} id="facebook" ic="fb" bg="#1877f2" />
        <${Ch} id="x" ic="xs" bg="#0f1419" s=${20} />
        <${Ch} id="telegram" ic="tg" bg="#29a9eb" />
        <${Ch} id="linkedin" ic="li" bg="#0a66c2" />
        <${Ch} id="sms" ic="sms" bg="var(--blue)" />
        <${Ch} id="email" ic="mail" bg="#ea4335" />
        <${Ch} id="copy" ic="copy" bg="var(--ink)" />
      </div>
      ${typeof navigator.share === 'function' && !block && html`<button class="textbtn mt-16" style="display:flex;gap:8px;align-items:center;margin-inline:auto" onClick=${() => send('other')}><${Ic} n="share" s=${18} />שיתוף בדרך אחרת</button>`}
      ${block && html`<div class="center small mt-16" style="color:var(--coral);font-weight:700">${block}</div>`}
      <p class="tiny mute center mt-24">${money(econ(c).referrer)} לך ו-${money(econ(c).referee)} לחבר/ה, רק אחרי שהחבר/ה מצטרף/ת בפועל.</p>
    </div>
  </div>`;
}

// ---------- C-14 דף העסק ----------
export function BizView({ id }) {
  const u = meUser();
  const b = bizById(id);
  if (!b) { go('/home', true); return null; }
  const h = memberships(u).find((x) => x.businessId === b.id);
  const camps = liveCampaigns().filter((c) => c.businessId === b.id);
  const branches = b.branches.filter((x) => x.active !== false);
  return html`<div class="page">
    <div class="hero" style=${`background:${artBg(b.id)}`}>
      <${Art} seed=${b.id} variant=${1} />
      <div class="row" style="height:58px"><button class="iconbtn" style="background:rgba(255,255,255,.55)" onClick=${() => back()} aria-label="חזרה"><${Ic} n="back" /></button></div>
      <div class="stagger mt-24">
        <span class="avatar lg" style="background:var(--paper);color:var(--ink)">${b.short || b.name[0]}</span>
        <h1 class="h-xl mt-16">${b.name}</h1>
        ${h && html`<div class="mt-12"><span class="tag glass">${isEligible(h) ? 'את/ה מנוי/ה כאן' : 'מנוי לא פעיל'} · ${branchName(b.id, h.homeClub)}</span></div>`}
      </div>
    </div>
    <div class="pad stagger mt-24">
      <p class="lead" style="margin:0;color:var(--ink)">${b.about}</p>
      ${camps.length > 0 && html`<div class="mt-24"><h2 class="h-md">הטבות פעילות</h2><div class="list mt-12">${camps.map((c) => html`<${CampRow} c=${c} u=${u} />`)}</div></div>`}
      <div class="mt-24"><h2 class="h-md">סניפים</h2>
        <div class="list mt-12">${branches.map((x) => html`<div class="li"><span class="ico"><${Ic} n="pin" s=${20} /></span><div class="main"><div class="ttl">${x.name}</div><div class="sub">${x.city}</div></div>${h?.homeClub === x.id && html`<span class="tag lime">המועדון שלך</span>`}</div>`)}</div>
      </div>
      <div class="list mt-24">
        <a class="li" href=${b.website} target="_blank" rel="noopener" style="text-decoration:none"><span class="ico"><${Ic} n="globe" s=${20} /></span><div class="main"><div class="ttl">לאתר ${b.name}</div><div class="sub ltr" style="display:block;text-align:right">${b.website.replace(/^https?:\/\//, '')}</div></div><${Ic} n="ext" s=${18} /></a>
        <a class="li" href=${`tel:${b.supportPhone}`} style="text-decoration:none"><span class="ico"><${Ic} n="phone" s=${20} /></span><div class="main"><div class="ttl">שירות לקוחות</div><div class="sub ltr" style="display:block;text-align:right">${b.supportPhone}</div></div></a>
      </div>
    </div>
  </div>`;
}

/** רגע ההצלחה אחרי שליחה. */
export function Sent({ id, query }) {
  const r = db.recs.find((x) => x.id === id);
  if (!r) { go('/home', true); return null; }
  const url = recUrl(r);
  return html`<div class="page">
    <${Top} close onBack=${() => go(`/c/${r.campaignId}`)} />
    <div class="spacer"></div>
    <div class="pad center stagger">
      <div class="burst">
        <svg class="r" viewBox="0 0 190 190"><circle class="draw" cx="95" cy="95" r="88" fill="none" stroke="var(--lime)" stroke-width="5" stroke-linecap="round" /></svg>
        <div class="core"><${Ic} n="send" s=${48} w=${2} /></div>
        ${[[-80, -40], [80, -50], [-70, 60], [86, 52], [0, -96], [0, 96]].map(([x, y]) => html`<i class="spark" style=${`--x:${x}px;--y:${y}px`}></i>`)}
      </div>
      <h1 class="h-lg mt-24">ההמלצה נשלחה</h1>
      <p class="lead" style="color:#b9b3a5">${query.copied ? 'ההודעה והקישור הועתקו. ' : ''}נעדכן אותך כש${r.toName || 'החבר/ה'} פותח/ת את הקישור, נרשם/ת ומצטרף/ת.</p>
      <div class="row gap-6 mt-16" style="justify-content:center"><span class="tag glass"><${Ic} n="link" s=${14} /><span class="ltr">${shortLink(r.token)}</span></span></div>
    </div>
    <div class="spacer"></div>
    <div class="foot col gap-12">
      <${Btn} kind="lime" onClick=${() => go('/recs')}>להמלצות שלי<//>
      <${Btn} kind="ghost" onClick=${() => go(`/c/${r.campaignId}/share`, true)}>להמליץ לעוד חבר/ה<//>
      <button class="textbtn" style="color:#b9b3a5;align-self:center" onClick=${() => window.open(url, '_blank')}>פתיחת הקישור כחבר/ה (הדגמה)</button>
    </div>
  </div>`;
}
