// B-08 · הגדרות כלכליות (אזור נפרד ומוגן)
import { html, useState, useEffect } from '../lib.js';
import { campaignById, saveEconomics, can, campaignStats, business } from '../store.js';
import { Button, Card, Field, PageHead, Seg, StatusBadge, Note, Icon, toast, confirmDialog } from '../ui.js';
import { guard, CampaignTabs } from '../shell.js';
import { CAMPAIGN_STATUS, calcEcon, econErrors, money, fmtDateTime, uid, rewardText, PAYMENT_MODEL } from '../logic.js';
import { Toggle } from '../ui.js';

function Amount({ label, hint, value, onChange, error, disabled }) {
  return html`<${Field} label=${label} required error=${error} hint=${hint}>
    <div class="input-group">
      <input class="input num" type="number" min="0" step="any" disabled=${disabled} value=${value.value} onInput=${(e) => onChange({ ...value, value: e.target.value })} />
      <${Seg} value=${value.type} disabled=${disabled} onChange=${(t) => onChange({ ...value, type: t })} options=${[{ value: 'ils', label: '₪' }, { value: 'pct', label: '%' }]} />
    </div>
  <//>`;
}

export function CampaignEconomics({ id }) {
  const c = campaignById(id);
  const [e, setE] = useState(() => JSON.parse(JSON.stringify(c?.economics || {})));
  const [errs, setErrs] = useState({});
  const [hist, setHist] = useState(false);
  useEffect(() => () => { guard.dirty = false; }, []);
  if (!c) return html`<${Card}><div class="empty"><h3>הקמפיין לא נמצא</h3><a href="#/campaigns">חזרה לרשימה</a></div><//>`;
  const allowed = can('economics.edit');
  const set = (k, v) => { setE((p) => ({ ...p, [k]: v })); setErrs({}); guard.dirty = true; };
  const setAddon = (i, patch) => set('addons', e.addons.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const x = calcEcon(e);
  const stats = campaignStats(c);
  const everLive = !!c.activatedAt;
  const over = x.total > 0 && x.hp < 0;

  const cancel = () => { setE(JSON.parse(JSON.stringify(c.economics))); setErrs({}); guard.dirty = false; toast('השינויים בוטלו'); };
  const save = async () => {
    const fe = econErrors(e);
    if (Object.keys(fe).length) { setErrs(fe); toast('יש לתקן את השדות המסומנים', 'err'); return; }
    if (over && !(await confirmDialog({ title: 'סכום החלוקה גבוה מהמחיר', danger: true, body: `התגמולים והעמלה (${money(x.referrer + x.referee + x.fee)}) גבוהים מהמחיר לתשלום (${money(x.total)}). החלק של ${business().name} יוצא שלילי. לשמור בכל זאת?`, confirm: 'שמירה בכל זאת' }))) return;
    if (everLive && stats.openRecs > 0 && !(await confirmDialog({ title: 'שינוי תנאים בקמפיין עם המלצות פתוחות', body: html`<div class="col gap-8"><div>יש <b>${stats.openRecs}</b> המלצות פתוחות. הן ימשיכו לפי התנאים שבהם נשלחו (גרסה ${c.economics.version}).</div><div class="muted">התנאים החדשים יחולו רק על המלצות שיישלחו מעכשיו, ויישמרו כגרסה ${c.economics.version + 1}.</div></div>`, confirm: 'שמירת גרסה חדשה' }))) return;
    const res = saveEconomics(id, e);
    if (!res.ok) { setErrs(res.errors || {}); toast(res.error, 'err'); return; }
    guard.dirty = false;
    setE(JSON.parse(JSON.stringify(campaignById(id).economics)));
    toast(`ההגדרות הכלכליות נשמרו (גרסה ${res.version})`);
  };
  const parts = [['תגמול לממליץ', x.referrer, '#3d5ef0'], ['תגמול למומלץ', x.referee, '#0e9f6e'], ['עמלת LOOP', x.fee, '#d98a00'], [`חלק ${business().name}`, Math.max(0, x.hp), '#9a9aae']];

  return html`
    <${PageHead} title="הגדרות כלכליות" sub=${html`${c.title || 'ללא כותרת'} · ${business().name} · <span class="ltr">${c.code}</span>`} badge=${html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${c.status} />`}>
      ${allowed && html`<${Button} onClick=${cancel}>ביטול<//><${Button} variant="primary" icon="lock" onClick=${save}>שמירת הגדרות כלכליות<//>`}
    <//>
    <${CampaignTabs} id=${id} value="economics" />
    <div class="mb-16"><${Note} tone=${allowed ? 'amber' : 'gray'} icon="lock">
      <b>אזור מוגן.</b> עריכה למשתמשים מורשים בלבד. הרשאה לעריכת תוכן הקמפיין אינה מעניקה הרשאה לשינוי התנאים הכלכליים.
      ${!allowed && html` <b>אין לך הרשאה לשנות הגדרות כלכליות</b>, ולכן המסך מוצג לקריאה בלבד.`}
    <//></div>
    <div class="grid g-main">
      <fieldset class="col gap-16" disabled=${!allowed} style="border:0;padding:0;margin:0;min-width:0">
        <${Card} title="מחיר ותוספות" icon="card">
          <div class="grid g2">
            <${Field} label=${e.recurring?.enabled ? 'חיוב חודשי' : 'מחיר בסיס'} required error=${errs.basePrice} hint=${e.recurring?.enabled ? 'הסכום שנגבה בכל חודש בהוראת הקבע' : 'מוצג למומלץ במסך התשלום'}>
              <div class="input-group"><input class="input num" type="number" min="0" step="any" value=${e.basePrice} onInput=${(ev) => set('basePrice', ev.target.value)} /><span class="addon">₪</span></div>
            <//>
            <${Field} label="מספר תשלומים מרבי" required error=${errs.maxInstallments} hint="1 = תשלום אחד בלבד. התגמול מחושב תמיד מהסכום המלא">
              <input class="input num" type="number" min="1" max="12" step="1" value=${e.maxInstallments} onInput=${(ev) => set('maxInstallments', ev.target.value)} />
            <//>
          </div>
          <div class="label mt-16 mb-8">תוספות</div>
          ${e.addons.length === 0 && html`<p class="muted small mb-8">אין תוספות. אפשר להוסיף רכיב בתשלום או רכיב שניתן ללא עלות.</p>`}
          <div class="col">${e.addons.map((a, i) => html`<div class="row top gap-12" key=${a.id}>
            <${Field} class="grow" error=${errs[`addon_name_${i}`]}><input class="input" maxlength="40" placeholder="שם התוספת" value=${a.name} onInput=${(ev) => setAddon(i, { name: ev.target.value })} /><//>
            <${Field} error=${errs[`addon_price_${i}`]}><div class="input-group" style="width:130px"><input class="input num" type="number" min="0" step="any" disabled=${a.free} value=${a.free ? 0 : a.price} onInput=${(ev) => setAddon(i, { price: ev.target.value })} /><span class="addon">₪</span></div><//>
            <label class="check" style="height:38px"><input type="checkbox" checked=${a.free} onChange=${(ev) => setAddon(i, { free: ev.target.checked, price: ev.target.checked ? 0 : a.price })} />ללא עלות</label>
            <${Button} variant="ghost" icon="x" onClick=${() => set('addons', e.addons.filter((_, j) => j !== i))} aria-label="הסרת התוספת" />
          </div>`)}</div>
          <button type="button" class="linkbtn mt-8" onClick=${() => set('addons', [...e.addons, { id: uid('ad'), name: '', price: '', free: false }])}>+ הוספת תוספת</button>
        <//>
        <${Card} title="מודל תשלום" icon="wallet">
          <div class="col gap-16">
            <${Field} label="איך המומלץ משלם?" hint=${e.paymentModel === 'code' ? 'המומלץ מקבל קוד מימוש, משלם בסניף, והעסק מממש את הקוד. LOOP מחייבת את העסק בתגמולים ובעמלה בהתחשבנות' : 'התשלום מתבצע באפליקציה. LOOP סולקת, מנכה תגמולים ועמלה ומעבירה לעסק את היתרה'}>
              <${Seg} value=${e.paymentModel || 'online'} onChange=${(v) => set('paymentModel', v)} options=${Object.entries(PAYMENT_MODEL).map(([value, label]) => ({ value, label }))} />
            <//>
            <div class="grid g2">
              ${e.paymentModel === 'code' && html`<${Field} label="תוקף קוד המימוש" required error=${errs.codeValidityDays} hint="ימים מרגע ההרשמה של המומלץ">
                <div class="input-group"><input class="input num" type="number" min="1" max="365" value=${e.codeValidityDays} onInput=${(ev) => set('codeValidityDays', ev.target.value)} /><span class="addon">ימים</span></div><//>`}
              <div class="col gap-8">
                <${Toggle} checked=${!!e.recurring?.enabled} onChange=${(v) => set('recurring', { months: 12, ...(e.recurring || {}), enabled: v })} label="חיוב חודשי בהוראת קבע" />
                ${e.recurring?.enabled && html`<${Field} label="תקופת התחייבות" required error=${errs.recurringMonths} hint="התגמולים מחושבים משווי ההתחייבות המלא">
                  <div class="input-group" style="max-width:180px"><input class="input num" type="number" min="2" max="36" value=${e.recurring.months} onInput=${(ev) => set('recurring', { ...e.recurring, months: ev.target.value })} /><span class="addon">חודשים</span></div><//>`}
              </div>
            </div>
          </div>
        <//>
        <${Card} title="חלוקת תגמולים ועמלה" icon="gift">
          <div class="grid g3">
            <${Amount} label="תגמול לממליץ" hint="נזקף לארנק רק אחרי עסקה מאושרת" value=${e.referrerReward} onChange=${(v) => set('referrerReward', v)} error=${errs.referrerReward} disabled=${!allowed} />
            <${Amount} label="תגמול למומלץ" hint="כסף לארנק של החבר, מוצג בדף הנחיתה" value=${e.refereeReward} onChange=${(v) => set('refereeReward', v)} error=${errs.refereeReward} disabled=${!allowed} />
            <${Amount} label="עמלת LOOP" hint="לכל עסקה משויכת. לא מוצגת באפליקציה ואינה מוחזרת בזיכוי" value=${e.loopFee} onChange=${(v) => set('loopFee', v)} error=${errs.loopFee} disabled=${!allowed} />
          </div>
          <p class="muted small mt-12">אחוזים מחושבים מהסכום לתשלום (מחיר בסיס ועוד תוספות בתשלום). למשתמשים באפליקציה התגמול מוצג תמיד בשקלים.</p>
        <//>
        <${Card} title="תנאים כלכליים" icon="terms">
          <${Field} error=${errs.terms} counter=${`${(e.terms || '').length}/2,000`} hint="תיעוד פנימי של התנאים שסוכמו מול העסק. לא מוצג למשתמשים">
            <textarea class="textarea" rows="3" maxlength="2000" value=${e.terms} onInput=${(ev) => set('terms', ev.target.value)}></textarea>
          <//>
        <//>
      </fieldset>
      <div class="col gap-16" style="position:sticky;top:72px">
        <${Card} title="חלוקת עסקה אחת">
          <div class="row between"><span class="muted">סכום לתשלום</span><b class="num" style="font-size:22px">${money(x.total)}</b></div>
          ${x.months > 1 ? html`<div class="muted small">${money(x.monthly)} לחודש × ${x.months} חודשים${x.addons > 0 ? ` + תוספות ${money(x.addons)}` : ''} · חיוב ראשון ${money(x.firstCharge)}</div>`
            : x.addons > 0 && html`<div class="muted small">מחיר בסיס ${money(e.basePrice)} + תוספות ${money(x.addons)}</div>`}
          ${e.paymentModel === 'code' && html`<div class="mt-8"><${Note} tone="gray" icon="qr">העסק גובה את התשלום. LOOP תחייב את העסק ב-${money(x.referrer + x.referee + x.fee)} לכל מימוש.<//></div>`}
          <div class="split-bar mt-12">${x.total > 0 && parts.map(([, v, color]) => html`<i style=${`width:${(v / Math.max(x.total, x.referrer + x.referee + x.fee)) * 100}%;background:${color}`}></i>`)}</div>
          <div class="legend">${parts.map(([label, v, color], i) => html`<div><i style=${`background:${color}`}></i>${label}<b class="num" style=${i === 3 && x.hp < 0 ? 'color:var(--red-text)' : ''}>${money(i === 3 ? x.hp : v)}</b></div>`)}</div>
          ${over && html`<div class="mt-12"><${Note} tone="red" icon="alert">סכום התגמולים והעמלה גבוה מהמחיר.<//></div>`}
        <//>
        <${Card} title="גרסאות" icon="clock">
          ${c.economics.version ? html`
            <div class="row between"><b>גרסה ${c.economics.version}</b><span class="badge green">בתוקף</span></div>
            <div class="muted small mt-4">עודכן ${fmtDateTime(c.economics.updatedAt)} · ${c.economics.updatedBy}</div>
            ${everLive && html`<p class="small mt-8">${stats.openRecs} המלצות פתוחות. כל המלצה שומרת את התנאים שהיו בתוקף כשנשלחה.</p>`}
            ${(c.econHistory || []).length > 0 && html`<button type="button" class="linkbtn mt-8" onClick=${() => setHist(!hist)}>${hist ? 'הסתרת' : 'הצגת'} ${c.econHistory.length} גרסאות קודמות</button>`}
            ${hist && html`<div class="col mt-8">${c.econHistory.map((h) => { const hx = calcEcon(h); return html`<div class="note gray" style="display:block"><b>גרסה ${h.version}</b> · ${fmtDateTime(h.updatedAt)} · ${h.updatedBy}<div class="small mt-4">מחיר ${money(hx.total)} · ממליץ ${rewardText(h.referrerReward, hx.total)} · מומלץ ${rewardText(h.refereeReward, hx.total)} · עמלה ${rewardText(h.loopFee, hx.total)}</div></div>`; })}</div>`}`
            : html`<p class="muted small">עדיין לא נשמרו הגדרות כלכליות. בלעדיהן אי אפשר להפעיל את הקמפיין.</p>`}
        <//>
      </div>
    </div>`;
}
