// B-03 · יצירה / עריכת קמפיין (תוכן ופרטים, בלי ההגדרות הכלכליות)
import { html, useState, useEffect, useRef } from '../lib.js';
import { db, business, campaignById, saveCampaign, nextCampaignCode, can, campaignStats } from '../store.js';
import { Button, Card, Field, PageHead, Seg, StatusBadge, Note, Icon, toast, Dl } from '../ui.js';
import { go, guard, CampaignTabs } from '../shell.js';
import { emptyCampaign, CAMPAIGN_STATUS, calcEcon, econComplete, money, campaignBg, fmtDate, campaignEnd, rewardText, END_REASON, RECURRENCE } from '../logic.js';

function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) return reject('פורמט הקובץ אינו נתמך (JPG או PNG בלבד)');
    if (file.size > 5 * 1024 * 1024) return reject('הקובץ גדול מדי (עד 5MB)');
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < 1200) return reject(`התמונה קטנה מדי (רוחב ${img.naturalWidth}px, נדרש 1,200px לפחות)`);
      const scale = 1200 / img.naturalWidth;
      const cv = document.createElement('canvas');
      cv.width = 1200; cv.height = Math.round(img.naturalHeight * scale);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', 0.82));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject('לא הצלחנו לקרוא את התמונה');
    img.src = URL.createObjectURL(file);
  });
}

function PhonePreview({ c, mode }) {
  const e = econComplete(c.economics) ? calcEcon(c.economics) : null;
  const end = campaignEnd(c);
  const img = html`<div class="ph-img" style=${`background-image:${campaignBg(c)}`}>${end && html`<span>בתוקף עד ${fmtDate(end)}</span>`}<em><${Icon} name="heart" size=${13} /></em></div>`;
  return html`<div class="phone"><div class="phone-top"><i></i></div><div class="phone-screen">
    <div class="ph-bar"><span>LOOP</span><${Icon} name="bell" size=${15} /></div>
    ${mode === 'referrer' ? html`
      <div style="padding:12px 14px 0;font-weight:800;font-size:15px">היי דנה 👋</div>
      <div class="ph-card">${img}<div class="ph-pad">
        <div style="font-weight:800;font-size:14px">${c.title || 'כותרת הקמפיין'}</div>
        <div style="color:#6b6b78;font-size:11px">${business().name}</div>
        <div class="ph-two"><div><span>החבר/ה מקבל/ת</span><b>${e ? money(e.referee) : '₪—'}</b></div><div><span>את/ה מקבל/ת</span><b>${e ? money(e.referrer) : '₪—'}</b></div></div>
        <div class="ph-btn">המלץ לחבר</div><div class="ph-btn sec" style="margin-top:6px">לפרטים</div>
      </div></div>
      <div style="padding:0 14px 14px;color:#6b6b78;font-size:11px">${c.description || 'תיאור הקמפיין יופיע במסך הפרטים.'}</div>`
    : html`
      <div style="padding:12px 14px 0;font-weight:700">דנה המליצה לך 🎁</div>
      <div class="ph-card">${img}<div class="ph-pad">
        <div style="font-weight:800;font-size:14px">${c.title || 'כותרת הקמפיין'}</div>
        <div style="color:#6b6b78;font-size:11.5px;margin-top:4px">${c.description || 'תיאור הקמפיין'}</div>
        <div style="background:#e9f8f1;border-radius:10px;padding:10px;margin:10px 0"><span style="font-size:10.5px;color:#08724e;font-weight:700">ההטבה שלך</span><div style="font-weight:800;font-size:16px">${e ? `${money(e.referee)} לארנק` : '₪— לארנק'}</div></div>
        <div class="row between"><span style="color:#6b6b78">מחיר</span><b style="font-size:15px">${e ? money(e.total) : '₪—'}</b></div>
        <div class="ph-acc" style="margin-top:10px"><span>תנאי הקמפיין</span><span>⌄</span></div>
        <div class="ph-acc"><span>איך מממשים במועדון?</span><span>⌄</span></div>
        <div class="ph-btn">למימוש</div>
      </div></div>`}
  </div></div>`;
}

export function CampaignEdit({ id }) {
  const existing = id ? campaignById(id) : null;
  const biz = business();
  const [c, setC] = useState(() => (existing ? JSON.parse(JSON.stringify(existing)) : { ...emptyCampaign(biz.id), code: nextCampaignCode() }));
  const [errs, setErrs] = useState({});
  const [mode, setMode] = useState('referrer');
  const [over, setOver] = useState(false);
  const fileRef = useRef();
  const formRef = useRef();
  const canEdit = can('campaign.edit');
  useEffect(() => () => { guard.dirty = false; }, []);
  if (id && !existing) return html`<${Card}><div class="empty"><h3>הקמפיין לא נמצא</h3><a href="#/campaigns">חזרה לרשימה</a></div><//>`;

  const set = (k, v) => { setC((p) => ({ ...p, [k]: v })); setErrs((p) => ({ ...p, [k]: undefined })); guard.dirty = true; };
  const status = existing?.status || 'draft';
  const live = ['active', 'scheduled'].includes(status);
  const branches = biz.branches.filter((b) => b.active);
  const allOn = branches.length > 0 && branches.every((b) => c.branchIds.includes(b.id));
  const toggleBranch = (bid) => set('branchIds', c.branchIds.includes(bid) ? c.branchIds.filter((x) => x !== bid) : [...c.branchIds, bid]);
  const econ = existing?.economics;
  const e = econ && econComplete(econ) ? calcEcon(econ) : null;
  const stats = existing ? campaignStats(existing) : null;

  const pickImage = async (file) => {
    if (!file) return;
    try { set('image', await readImage(file)); } catch (msg) { setErrs((p) => ({ ...p, image: msg })); toast(msg, 'err'); }
  };
  const save = (activate) => {
    const res = saveCampaign(c, { activate });
    if (!res.ok) {
      setErrs(res.errors || {});
      toast(res.error, 'err');
      const keys = Object.keys(res.errors || {});
      if (keys.length === 1 && keys[0] === 'economics') toast('יש להשלים את ההגדרות הכלכליות לפני ההפעלה', 'err');
      setTimeout(() => formRef.current?.querySelector('.has-err')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    guard.dirty = false;
    toast(activate ? (res.status === 'scheduled' ? 'הקמפיין נשמר ותוזמן להפעלה' : 'הקמפיין נשמר והופעל') : status === 'draft' ? 'נשמר כטיוטה' : 'השינויים נשמרו');
    if (!id) go(activate ? `/campaigns/${res.id}` : `/campaigns/${res.id}/edit`);
    else if (activate) go(`/campaigns/${id}`);
  };
  const ro = !canEdit;

  return html`
    <${PageHead} title=${id ? 'עריכת קמפיין' : 'יצירת קמפיין'} sub=${id ? html`${existing.title || 'ללא כותרת'} · <span class="ltr">${existing.code}</span>` : 'מגדירים את ההצעה שתוצג לממליץ ולמומלץ'} badge=${id && html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${status} />`}>
      ${canEdit && html`<${Button} onClick=${() => save(false)}>${status === 'draft' ? 'שמירה כטיוטה' : 'שמירת שינויים'}<//>`}
      ${canEdit && can('campaign.status') && ['draft', 'paused'].includes(status) && html`<${Button} variant="primary" icon="play" onClick=${() => save(true)}>שמירה והפעלה<//>`}
    <//>
    <${CampaignTabs} id=${id} value="edit" />
    ${ro && html`<div class="mb-16"><${Note} tone="gray" icon="lock">יש לך הרשאת צפייה בלבד. אי אפשר לשמור שינויים בקמפיין.<//></div>`}
    ${live && canEdit && html`<div class="mb-16"><${Note} tone="amber" icon="alert">הקמפיין באוויר. שינויים בתוכן ובתמונה יתעדכנו באפליקציה מיד עם השמירה. מחיר ותגמולים נערכים רק בהגדרות הכלכליות.<//></div>`}
    <div class="grid g-main" ref=${formRef}>
      <fieldset class="col gap-16" disabled=${ro} style="border:0;padding:0;margin:0;min-width:0">
        <${Card} title="עסק וזיהוי" icon="building">
          <div class="grid g3">
            <${Field} label="שם עסק" required error=${errs.businessId} hint="הקמפיין שייך לעסק שנבחר בתפריט הצד">
              <select class="select" value=${c.businessId} disabled onChange=${(ev) => set('businessId', ev.target.value)}>${db.businesses.map((b) => html`<option value=${b.id}>${b.name}</option>`)}</select>
            <//>
            <${Field} label="מזהה עסק"><input class="input ltr" style="display:block" readonly value=${biz.code} /><//>
            <${Field} label="קוד קמפיין" required error=${errs.code} hint=${existing?.activatedAt ? 'קוד של קמפיין שהופעל אינו ניתן לשינוי' : 'ייחודי. משמש גם בדוח לעסק'}>
              <input class="input ltr" style="display:block;text-align:left" maxlength="20" value=${c.code} disabled=${!!existing?.activatedAt} onInput=${(ev) => set('code', ev.target.value.toUpperCase())} />
            <//>
          </div>
        <//>
        <${Card} title="תאריכים וסניפים" icon="calendar">
          <div class="col gap-16">
            <div class="row wrap gap-16 top">
              <${Field} label="סוג תאריך"><${Seg} value=${c.dateMode} onChange=${(v) => set('dateMode', v)} options=${[{ value: 'range', label: 'טווח תאריכים' }, { value: 'single', label: 'תאריך יחיד' }]} /><//>
              <${Field} label=${c.dateMode === 'single' ? 'תאריך' : 'מתאריך'} required error=${errs.startDate}><input class="input" type="date" value=${c.startDate} onInput=${(ev) => set('startDate', ev.target.value)} /><//>
              ${c.dateMode === 'range' && html`<${Field} label="עד תאריך" required error=${errs.endDate}><input class="input" type="date" min=${c.startDate} value=${c.endDate} onInput=${(ev) => set('endDate', ev.target.value)} /><//>`}
              <${Field} label="תאריך אחרון למימוש" error=${errs.redeemUntil} hint="עד מתי אפשר לרכוש מהמלצה שנשלחה לפני סוף הקמפיין"><input class="input" type="date" min=${campaignEnd(c)} value=${c.redeemUntil} onInput=${(ev) => set('redeemUntil', ev.target.value)} /><//>
            </div>
            ${c.dateMode === 'single' && errs.endDate && html`<div class="field has-err"><div class="err">${errs.endDate}</div></div>`}
            <${Field} label="מחזוריות" hint=${c.recurrence === 'monthly' ? 'בסיום הקמפיין (לפי תאריך) ייפתח אוטומטית מחזור חדש באותו אורך ובאותם תנאים, עם קוד קמפיין חדש' : 'מבצע חודשי מתחלף נפתח מחדש אוטומטית בכל סיום מחזור'}>
              <${Seg} value=${c.recurrence || 'none'} onChange=${(v) => set('recurrence', v)} options=${Object.entries(RECURRENCE).map(([value, label]) => ({ value, label }))} />
            <//>
            <${Field} label="סניפים משויכים" required error=${errs.branchIds}>
              <div class="chips">
                <button type="button" class=${`chip ${allOn ? 'on' : ''}`} onClick=${() => set('branchIds', allOn ? [] : branches.map((b) => b.id))}>${allOn && html`<${Icon} name="check" size=${13} />`}כל הסניפים</button>
                ${branches.map((b) => html`<button type="button" class=${`chip ${c.branchIds.includes(b.id) ? 'on' : ''}`} onClick=${() => toggleBranch(b.id)}>${c.branchIds.includes(b.id) && html`<${Icon} name="check" size=${13} />`}${b.name}</button>`)}
              </div>
            <//>
          </div>
        <//>
        <${Card} title="תוכן שיווקי" icon="edit">
          <div class="col gap-16">
            <${Field} label="כותרת הקמפיין" required error=${errs.title} counter=${`${c.title.length}/60`}>
              <input class="input" maxlength="60" value=${c.title} onInput=${(ev) => set('title', ev.target.value)} placeholder="לדוגמה: מנוי שנתי בהנחה" />
            <//>
            <${Field} label="תיאור" error=${errs.description} counter=${`${c.description.length}/1,000`} hint="מוצג במסך הקמפיין של הממליץ ושל המומלץ">
              <textarea class="textarea" maxlength="1000" rows="3" value=${c.description} onInput=${(ev) => set('description', ev.target.value)}></textarea>
            <//>
            <${Field} label="תמונה" required error=${errs.image} hint="JPG או PNG, עד 5MB, רוחב 1,200 פיקסלים לפחות">
              <input type="file" accept="image/jpeg,image/png" hidden ref=${fileRef} onChange=${(ev) => { pickImage(ev.target.files[0]); ev.target.value = ''; }} />
              ${c.image ? html`<div class="row gap-12 top">
                  <img src=${c.image} alt="תמונת הקמפיין" style="width:180px;height:100px;object-fit:cover;border-radius:10px;border:1px solid var(--border)" />
                  <div class="col"><${Button} size="sm" icon="image" onClick=${() => fileRef.current.click()}>החלפת תמונה<//><${Button} size="sm" variant="ghost" icon="x" onClick=${() => set('image', null)}>הסרה<//></div>
                </div>`
                : html`<div class=${`drop ${over ? 'over' : ''}`} role="button" tabindex="0" onClick=${() => !ro && fileRef.current.click()} onKeyDown=${(ev) => ev.key === 'Enter' && fileRef.current.click()}
                    onDragOver=${(ev) => { ev.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${(ev) => { ev.preventDefault(); setOver(false); if (!ro) pickImage(ev.dataTransfer.files[0]); }}>
                    <div class="ico"><${Icon} name="image" size=${20} /></div><b>גררו לכאן תמונה או לחצו לבחירה</b><div class="muted small">עד שתועלה תמונה, יוצג באפליקציה רקע ברירת מחדל</div>
                  </div>`}
            <//>
            <${Field} label="תנאי הקמפיין (טקסט למשתמש)" required error=${errs.terms} counter=${`${c.terms.length}/3,000`} hint="כולל ההבהרה שהתגמול ניתן רק אחרי שהחבר ביצע עסקה">
              <textarea class="textarea" maxlength="3000" rows="4" value=${c.terms} onInput=${(ev) => set('terms', ev.target.value)}></textarea>
            <//>
            <${Field} label="איך מממשים במועדון?" error=${errs.redemptionInfo} counter=${`${c.redemptionInfo.length}/1,000`} hint="מוצג למומלץ במסך הקמפיין ובאישור הרכישה. הטקסט מסופק על ידי Motion Club">
              <textarea class="textarea" maxlength="1000" rows="2" value=${c.redemptionInfo} onInput=${(ev) => set('redemptionInfo', ev.target.value)}></textarea>
            <//>
          </div>
        <//>
        <${Card} title="הפצה" icon="send">
          <div class="grid g2">
            <${Field} label="מכסת מקומות (רכישות) לקמפיין" error=${errs.purchaseCap} hint="כשהמכסה מתמלאת הקמפיין מסתיים. ריק = ללא הגבלה">
              <input class="input" type="number" min="1" step="1" value=${c.purchaseCap} onInput=${(ev) => set('purchaseCap', ev.target.value)} placeholder="ללא הגבלה" />
            <//>
            <div class="note gray"><${Icon} name="info" /><div>אין מכסת המלצות לממליץ: כל ממליץ יכול לשלוח כמה המלצות שירצה. המגבלה היחידה היא מכסת המקומות של הקמפיין.</div></div>
          </div>
          <div class="mt-16"><${Field} label="נוסח הודעת ההמלצה" error=${errs.shareMessage} counter=${`${c.shareMessage.length}/300`} hint="הטקסט שהממליץ שולח ב-WhatsApp או ב-SMS. הקישור האישי מתווסף אוטומטית בסוף ההודעה">
            <textarea class="textarea" maxlength="300" rows="2" value=${c.shareMessage} onInput=${(ev) => set('shareMessage', ev.target.value)}></textarea>
          <//></div>
        <//>
      </fieldset>
      <div class="col gap-16" style="position:sticky;top:72px">
        <${Card} title="סטטוס">
          <div class="row between"><${StatusBadge} map=${CAMPAIGN_STATUS} value=${status} />${id && html`<a href=${`#/campaigns/${id}`}>לסטטוס וביצועים</a>`}</div>
          <p class="muted small mt-8">${{
            draft: 'הקמפיין אינו מוצג באפליקציה. אפשר לשמור בלי למלא את כל השדות.',
            scheduled: `הקמפיין יעלה לאוויר לבד ב-${fmtDate(c.startDate)}.`,
            active: 'הקמפיין מוצג לממליצים באפליקציה.',
            paused: 'הקמפיין הוסר זמנית מהאפליקציה. אפשר להפעיל שוב.',
            ended: `הקמפיין הסתיים${existing?.endReason ? ` (${END_REASON[existing.endReason]})` : ''}.`,
          }[status]}</p>
          ${stats && stats.sent > 0 && html`<p class="small mt-8">${stats.sent} המלצות נשלחו · ${stats.purchased} רכישות</p>`}
        <//>
        <${Card} title="תקציר כלכלי" icon="lock" actions=${id && html`<a href=${`#/campaigns/${id}/economics`}>${can('economics.edit') ? 'עריכה' : 'צפייה'}</a>`}>
          ${e ? html`<${Dl} items=${[
              ['מחיר לתשלום', html`<span class="num">${money(e.total)}</span>`],
              ['תגמול לממליץ', html`<span class="num">${rewardText(econ.referrerReward, e.total)}</span>`],
              ['תגמול למומלץ', html`<span class="num">${rewardText(econ.refereeReward, e.total)}</span>`],
              ['עמלת LOOP', html`<span class="num">${rewardText(econ.loopFee, e.total)}</span>`],
            ]} />`
            : html`<div class=${errs.economics ? 'field has-err' : ''}><p class="muted small">${id ? 'ההגדרות הכלכליות עדיין לא הושלמו. בלעדיהן אי אפשר להפעיל את הקמפיין.' : 'ההגדרות הכלכליות נערכות במסך נפרד ומוגן, אחרי שמירת הקמפיין כטיוטה.'}</p>${errs.economics && html`<div class="err mt-4">${errs.economics}</div>`}</div>`}
        <//>
        <${Card} title="תצוגה מקדימה" actions=${html`<${Seg} value=${mode} onChange=${setMode} options=${[{ value: 'referrer', label: 'ממליץ' }, { value: 'referee', label: 'מומלץ' }]} />`}>
          <${PhonePreview} c=${{ ...c, economics: econ || c.economics }} mode=${mode} />
        <//>
      </div>
    </div>`;
}
