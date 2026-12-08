// B-04 · סטטוס קמפיין: Funnel, ממליצים, QR ושליחת Push
import { html, useState, useEffect } from '../lib.js';
import { db, campaignById, campaignStats, business, branchName, userById, hpOfUser, can, sendPush, pushAudience, profileKey, scope } from '../store.js';
import { Button, Card, PageHead, StatusBadge, Note, Kpi, Modal, Field, DataTable, UserCell, Empty, Dropdown, toast, report, Badge } from '../ui.js';
import { go, CampaignTabs } from '../shell.js';
import { Funnel, activateCampaign, pauseCampaign, endCampaign, restoreCampaign } from './common.js';
import { CAMPAIGN_STATUS, campaignDates, money, fmtNum, pct, fullName, fmtDateTime, fmtDate, download, END_REASON, calcEcon, econComplete } from '../logic.js';

let qrLib = null;
function loadQr() {
  if (qrLib) return qrLib;
  qrLib = new Promise((resolve, reject) => {
    if (window.qrcode) return resolve(window.qrcode);
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
    s.onload = () => resolve(window.qrcode);
    s.onerror = () => { qrLib = null; reject(new Error('qr')); };
    document.head.appendChild(s);
  });
  return qrLib;
}
function qrCanvas(qr, px = 1200) {
  const n = qr.getModuleCount(), margin = 4, cell = Math.floor(px / (n + margin * 2));
  const cv = document.createElement('canvas');
  cv.width = cv.height = cell * (n + margin * 2);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect((col + margin) * cell, (r + margin) * cell, cell, cell);
  return cv;
}

function QrCard({ c }) {
  const [qr, setQr] = useState(null);
  const [err, setErr] = useState(false);
  const url = `https://loop.app/c/${c.code}?src=qr`;
  useEffect(() => {
    loadQr().then((lib) => { const q = lib(0, 'M'); q.addData(url); q.make(); setQr(q); }).catch(() => setErr(true));
  }, [url]);
  const png = () => qrCanvas(qr).toBlob((b) => download(`loop-qr-${c.code}.png`, b, 'image/png'));
  const pdf = () => {
    const w = window.open('', '_blank');
    if (!w) return toast('הדפדפן חסם את חלון ההדפסה', 'err');
    w.document.write(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>QR ${c.code}</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:60px 40px}h1{font-size:34px;margin:0 0 8px}p{font-size:18px;color:#444;margin:0 0 28px}img{width:420px;height:420px}small{display:block;margin-top:24px;color:#777;direction:ltr}</style></head><body><h1>${c.title.replace(/[<>&]/g, '')}</h1><p>סורקים, מצטרפים ל-LOOP ומתחילים להמליץ</p><img src="${qrCanvas(qr, 1000).toDataURL('image/png')}"><small>${url}</small><script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);
    w.document.close();
  };
  return html`<${Card} title="QR למסכי המועדון" icon="qr">
    <div class="qr-box">${qr ? html`<div dangerouslySetInnerHTML=${{ __html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) }}></div>` : html`<div class="muted small" style="height:180px;display:grid;place-items:center">${err ? 'לא הצלחנו לטעון את מחולל ה-QR (נדרש חיבור לאינטרנט)' : 'מפיק קוד…'}</div>`}</div>
    <div class="muted small mt-8" style="text-align:center"><span class="ltr">${url}</span></div>
    <p class="muted small mt-8">הקוד מוביל לדף הקמפיין. סריקה בלי ממליץ נספרת כחשיפה לקמפיין, בלי תגמול.</p>
    <div class="row mt-12"><${Button} size="sm" icon="download" class="grow" disabled=${!qr} onClick=${png}>PNG<//><${Button} size="sm" icon="file" class="grow" disabled=${!qr} onClick=${pdf}>PDF להדפסה<//></div>
    <div class="row between small mt-12"><span class="muted">סריקות עד כה</span><b class="num">${fmtNum(c.qrScans || 0)}</b></div>
  <//>`;
}

function PushModal({ c, onClose }) {
  const [text, setText] = useState('');
  const [step, setStep] = useState(1);
  const [err, setErr] = useState('');
  const aud = pushAudience(c);
  const next = () => {
    if (!text.trim()) return setErr('יש להזין נוסח הודעה');
    setStep(2);
  };
  const send = () => {
    const res = sendPush(c.id, text);
    if (report(res, res.ok ? `ההודעה נשלחה ל-${res.recipients} ממליצים` : '')) onClose();
  };
  return html`<${Modal} title="שליחת Push לממליצים" onClose=${onClose} footer=${step === 1
      ? html`<${Button} variant="primary" onClick=${next}>המשך לאישור<//><${Button} onClick=${onClose}>ביטול<//>`
      : html`<${Button} variant="primary" icon="send" onClick=${send}>שליחה ל-${aud.total} ממליצים<//><${Button} onClick=${() => setStep(1)}>חזרה לעריכה<//>`}>
    ${step === 1 ? html`<div class="col gap-12">
        <${Field} label="נוסח ההודעה" required error=${err} counter=${`${text.length}/120`}>
          <textarea class="textarea" maxlength="120" rows="3" autofocus value=${text} onInput=${(e) => { setText(e.target.value); setErr(''); }} placeholder="לדוגמה: נשארו עוד מקומות בקמפיין. למי עוד לא שלחתם?"></textarea>
        <//>
        <${Note} tone="gray">ההודעה תישלח לכל הממליצים הזכאים בסניפי הקמפיין: <b>${aud.total}</b> ממליצים, מהם <b>${aud.enabled}</b> עם התראות פעילות.<//>
      </div>`
      : html`<div class="col gap-12">
        <div class="card" style="padding:14px"><div class="row gap-12 top"><span class="brand-mark"><i></i></span><div><b>LOOP</b><div>${text}</div></div></div></div>
        <div>לשלוח את ההודעה ל-<b>${aud.total}</b> ממליצים בקמפיין <b>${c.title}</b>?</div>
        ${aud.total - aud.enabled > 0 && html`<${Note} tone="amber" icon="alert">${aud.total - aud.enabled} ממליצים לא אישרו התראות, וההודעה לא תגיע אליהם. הם יראו את הקמפיין בבית הממליץ.<//>`}
      </div>`}
  <//>`;
}

export function CampaignStatus({ id }) {
  const c = campaignById(id);
  const [push, setPush] = useState(false);
  if (!c) return html`<${Card}><div class="empty"><h3>הקמפיין לא נמצא</h3><a href="#/campaigns">חזרה לרשימה</a></div><//>`;
  const s = campaignStats(c);
  const biz = business();
  const canStatus = can('campaign.status');
  const recs = scope.recs.filter((r) => r.campaignId === c.id);
  const txs = scope.txs.filter((t) => t.campaignId === c.id && t.status === 'approved');
  const byRef = new Map();
  recs.forEach((r) => {
    const row = byRef.get(r.referrerId) || { id: r.referrerId, user: userById(r.referrerId), sent: 0, opened: 0, registered: 0, purchased: 0, reward: 0, pending: 0, available: 0, paid: 0 };
    row.sent++;
    if (r.status !== 'sent') row.opened++;
    if (['registered', 'purchased'].includes(r.status)) row.registered++;
    byRef.set(r.referrerId, row);
  });
  txs.forEach((t) => { const row = byRef.get(t.referrerId); if (row) row.purchased++; });
  scope.rewards.forEach((r) => {
    if (r.role !== 'referrer') return;
    const tx = scope.txs.find((t) => t.id === r.txId);
    const row = tx && tx.campaignId === c.id && byRef.get(r.userId);
    if (!row) return;
    if (r.status === 'pending') row.pending += r.amount;
    else if (['available', 'in_withdrawal'].includes(r.status)) row.available += r.amount;
    else if (r.status === 'withdrawn') row.paid += r.amount;
  });
  const referrers = [...byRef.values()];
  const pushes = scope.pushes.filter((p) => p.campaignId === c.id);
  const e = econComplete(c.economics) ? calcEcon(c.economics) : null;
  const rewardBadge = (r) => (r.pending ? html`<${Badge} tone="amber">ממתין ${money(r.pending)}<//>` : r.available ? html`<${Badge} tone="green">זמין ${money(r.available)}<//>` : r.paid ? html`<${Badge} tone="outline">נמשך ${money(r.paid)}<//>` : html`<span class="muted">—</span>`);

  const cols = [
    { label: 'ממליץ', sort: (r) => fullName(r.user), render: (r) => html`<${UserCell} name=${fullName(r.user)} sub=${r.user?.id} />` },
    { label: 'מועדון בית', sort: (r) => branchName(hpOfUser(r.user)?.homeClub), render: (r) => branchName(hpOfUser(r.user)?.homeClub) },
    { label: 'נשלחו', sort: (r) => r.sent, render: (r) => html`<span class="num">${r.sent}</span>` },
    { label: 'נפתחו', sort: (r) => r.opened, render: (r) => html`<span class="num">${r.opened}</span>` },
    { label: 'נרשמו', sort: (r) => r.registered, render: (r) => html`<span class="num">${r.registered}</span>` },
    { label: 'רכשו', sort: (r) => r.purchased, render: (r) => html`<b class="num">${r.purchased}</b>` },
    { label: 'סטטוס תגמול', render: rewardBadge },
  ];
  const statusBtn = !canStatus ? null : {
    draft: html`<${Button} variant="primary" icon="play" onClick=${() => activateCampaign(c)}>הפעלה<//>`,
    paused: html`<${Button} variant="primary" icon="play" onClick=${() => activateCampaign(c)}>הפעלה מחדש<//>`,
    active: html`<${Button} icon="pause" onClick=${() => pauseCampaign(c)}>השהיית קמפיין<//>`,
    scheduled: html`<${Button} icon="pause" onClick=${() => pauseCampaign(c)}>ביטול התזמון<//>`,
    ended: html`<${Button} icon="undo" onClick=${() => restoreCampaign(c)}>שחזור<//>`,
  }[c.status];

  return html`
    <${PageHead} title=${c.title || 'ללא כותרת'} sub=${html`${biz.name} · <span class="ltr">${c.code}</span> · ${campaignDates(c)}${c.redeemUntil ? ` · מימוש עד ${fmtDate(c.redeemUntil)}` : ''}`} badge=${html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${c.status} />`}>
      ${can('push.send') && html`<${Button} icon="send" disabled=${c.status !== 'active'} title=${c.status !== 'active' ? 'לא ניתן לשלוח לקמפיין לא פעיל' : ''} onClick=${() => setPush(true)}>שליחת Push לממליצים<//>`}
      ${['active', 'scheduled', 'paused'].includes(c.status) && html`<${Button} icon="eye" onClick=${() => window.open(`app/#/preview/${c.id}`, 'loop-app')} title="כך הקמפיין נראה לממליץ באפליקציה">תצוגה באפליקציה<//>`}
      <${Button} icon="edit" onClick=${() => go(`/campaigns/${c.id}/edit`)}>עריכה<//>
      ${statusBtn}
      ${canStatus && ['active', 'paused', 'scheduled'].includes(c.status) && html`<${Dropdown} items=${[{ label: 'סיום הקמפיין', icon: 'stop', danger: true, onClick: () => endCampaign(c) }]} />`}
    <//>
    <${CampaignTabs} id=${id} value="status" />
    ${c.status === 'ended' && html`<div class="mb-16"><${Note} tone="gray">הקמפיין הסתיים${c.endReason ? `: ${END_REASON[c.endReason]}` : ''}. תגמולים על עסקאות שכבר בוצעו ממשיכים כרגיל.${c.redeemUntil && c.redeemUntil >= new Date().toISOString().slice(0, 10) ? ` המלצות שנשלחו ניתנות למימוש עד ${fmtDate(c.redeemUntil)}.` : ''}<//></div>`}
    ${c.status === 'scheduled' && html`<div class="mb-16"><${Note}>הקמפיין מתוזמן ויעלה לאוויר לבד ב-${fmtDate(c.startDate)}.<//></div>`}
    ${c.status === 'paused' && html`<div class="mb-16"><${Note} tone="amber" icon="pause">הקמפיין מושהה ואינו מוצג באפליקציה. מי שפותח קישור המלצה רואה "הקמפיין לא פעיל".<//></div>`}
    <div class="grid g4 mb-16">
      <${Kpi} label="המלצות נשלחו" value=${fmtNum(s.sent)} sub=${`${s.referrers} ממליצים פעילים`} icon="send" />
      <${Kpi} label="רכישות" value=${c.purchaseCap ? `${s.purchased} / ${c.purchaseCap}` : fmtNum(s.purchased)} sub=${c.purchaseCap ? `נותרו ${s.left} מקומות` : 'ללא מכסת מקומות'} icon="check" />
      <${Kpi} label="המרה מהמלצה לרכישה" value=${`${pct(s.purchased, s.sent)}%`} sub=${`${pct(s.opened, s.sent)}% מהקישורים נפתחו`} icon="trend" />
      <${Kpi} label="מחזור" value=${money(s.revenue)} sub=${e ? `תגמולים שנוצרו: ${money(s.purchased * (e.referrer + e.referee))}` : ''} icon="card" />
    </div>
    <div class="grid g-main">
      <div class="col gap-16">
        <${Card} title="Funnel הקמפיין" icon="trend"><${Funnel} stats=${s} /><//>
        <${Card} title=${`ממליצים בקמפיין (${referrers.length})`} icon="users" flush>
          <${DataTable} cols=${cols} rows=${referrers} pageSize=${10} initialSort=${{ i: 2, desc: true }} noun="ממליצים" onRow=${(r) => r.user && go(`/profile/${profileKey(r.user)}`)}
            empty=${html`<${Empty} icon="users" title="אין עדיין ממליצים בקמפיין" text="ממליץ יופיע כאן אחרי ששלח המלצה ראשונה." />`} />
        <//>
      </div>
      <div class="col gap-16">
        <${QrCard} c=${c} />
        <${Card} title="הודעות Push שנשלחו" icon="bell">
          ${pushes.length ? html`<div class="timeline">${pushes.map((p) => html`<div class="tl-item"><span class="tl-dot"></span><div><div>${p.text}</div><div class="muted small">${fmtDateTime(p.sentAt)} · ${p.by} · ${p.recipients} נמענים, ${p.delivered} עם התראות</div></div></div>`)}</div>`
            : html`<p class="muted small">עוד לא נשלחו הודעות בקמפיין הזה.</p>`}
        <//>
      </div>
    </div>
    ${push && html`<${PushModal} c=${c} onClose=${() => setPush(false)} />`}`;
}
