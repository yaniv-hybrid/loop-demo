// רכיבים ופעולות משותפים למסכי הקמפיין ולמסכים נוספים.
import { html } from '../lib.js';
import { db, setCampaignStatus, campaignStats, can, scope } from '../store.js';
import { confirmDialog, report, toast } from '../ui.js';
import { go } from '../shell.js';
import { missingForActivation, fmtDate, todayYmd, pct, fmtNum } from '../logic.js';

export async function activateCampaign(c) {
  const missing = missingForActivation(c);
  if (missing.length) {
    const ok = await confirmDialog({ title: 'לא ניתן להפעיל: חסרים פרטים בקמפיין', body: html`<div>כדי להפעיל יש להשלים: <b>${missing.join(', ')}</b>.</div>`, confirm: missing.length === 1 && missing[0] === 'הגדרות כלכליות' ? 'להגדרות הכלכליות' : 'לעריכת הקמפיין', cancel: 'סגירה' });
    if (ok) go(missing.length === 1 && missing[0] === 'הגדרות כלכליות' ? `/campaigns/${c.id}/economics` : `/campaigns/${c.id}/edit`);
    return false;
  }
  const others = scope.campaigns.filter((x) => x.id !== c.id && x.status === 'active');
  const future = c.startDate > todayYmd();
  const ok = await confirmDialog({
    title: future ? 'תזמון הפעלה' : 'הפעלת קמפיין',
    body: html`<div class="col gap-8">
      <div>${future ? html`תאריך ההתחלה הוא ${fmtDate(c.startDate)}. הקמפיין ימתין במצב <b>מתוזמן</b> ויעלה לאוויר לבד בתאריך הזה.` : html`הקמפיין <b>${c.title}</b> יוצג מיד לממליצים באפליקציה.`}</div>
      ${others.length > 0 && html`<div class="muted">כרגע פעילים ${others.length === 1 ? `קמפיין נוסף (${others[0].title})` : `${others.length} קמפיינים נוספים`}. הקמפיינים ירוצו במקביל.</div>`}
    </div>`,
    confirm: future ? 'תזמון' : 'הפעלה',
  });
  if (!ok) return false;
  const res = setCampaignStatus(c.id, 'active');
  return report(res, res.status === 'scheduled' ? 'הקמפיין תוזמן להפעלה' : 'הקמפיין הופעל');
}
export async function pauseCampaign(c) {
  const ok = await confirmDialog({ title: 'השהיית קמפיין', body: 'הקמפיין יוסר מהאפליקציה ולא יהיה אפשר לשלוח ממנו המלצות חדשות. מי שכבר קיבל המלצה יראה "הקמפיין לא פעיל" עד להפעלה מחדש. אפשר להפעיל שוב בכל רגע.', confirm: 'השהיה' });
  return ok && report(setCampaignStatus(c.id, 'paused'), 'הקמפיין הושהה');
}
export async function endCampaign(c) {
  const st = campaignStats(c);
  const ok = await confirmDialog({
    title: 'סיום קמפיין', danger: true, confirm: 'סיום הקמפיין',
    body: html`<div class="col gap-8"><div>הקמפיין <b>${c.title}</b> יסתיים ולא יוצג יותר לממליצים.</div>
      <div class="muted">${st.openRecs} המלצות פתוחות${c.redeemUntil ? ` ניתנות למימוש עד ${fmtDate(c.redeemUntil)}` : ' לא יהיו ניתנות למימוש'}. תגמולים על עסקאות שכבר בוצעו ממשיכים כרגיל.</div></div>`,
  });
  return ok && report(setCampaignStatus(c.id, 'ended'), 'הקמפיין הסתיים');
}
export async function restoreCampaign(c) {
  const ok = await confirmDialog({ title: 'שחזור קמפיין', body: 'הקמפיין יחזור למצב "מושהה". כדי להעלות אותו שוב לאוויר יש להפעיל אותו.', confirm: 'שחזור' });
  return ok && report(setCampaignStatus(c.id, 'paused'), 'הקמפיין שוחזר למצב מושהה');
}
/** הפעולה הראשית שמתאימה למצב הקמפיין (הכפתור השלישי בכרטיס). */
export function primaryStatusAction(c) {
  if (!can('campaign.status')) return null;
  return {
    draft: { label: 'הפעלה', icon: 'play', run: () => activateCampaign(c) },
    paused: { label: 'הפעלה', icon: 'play', run: () => activateCampaign(c) },
    active: { label: 'השהיה', icon: 'pause', run: () => pauseCampaign(c) },
    scheduled: { label: 'השהיה', icon: 'pause', run: () => pauseCampaign(c) },
    ended: { label: 'שחזור', icon: 'undo', run: () => restoreCampaign(c) },
  }[c.status];
}

export function Funnel({ stats }) {
  const rows = [
    ['חשיפות', 'צפיות בקמפיין וסריקות QR', stats.exposures],
    ['המלצות נשלחו', 'קישורים אישיים שנוצרו', stats.sent],
    ['קישורים נפתחו', 'כניסות לדף הנחיתה', stats.opened],
    ['נרשמו', 'מומלצים שסיימו רישום', stats.registered],
    ['רכשו', 'עסקאות מאושרות', stats.purchased],
  ];
  const max = Math.max(1, ...rows.map((r) => r[2]));
  return html`<div class="funnel">${rows.map(([label, sub, n], i) => html`<div class="funnel-row">
    <div class="f-label">${label}<span>${sub}</span></div>
    <div class="funnel-bar"><i style=${`width:${Math.max(6, (n / max) * 100)}%`}>${fmtNum(n)}</i></div>
    <div class="f-pct">${i > 1 ? `${pct(n, rows[i - 1][2])}%` : ''}</div>
  </div>`)}
  <div class="muted small">האחוז בכל שורה הוא שיעור המעבר מהשלב הקודם. השלבים נספרים גם בדוח לעסק.</div></div>`;
}
export const noPerm = () => toast('אין לך הרשאה לבצע את הפעולה', 'err');
