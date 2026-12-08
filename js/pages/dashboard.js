// לוח בקרה: תמונת מצב של הפעילות ומה דורש טיפול.
import { html } from '../lib.js';
import { me, can, db, campaignStats, attention, isEligibleHp, isReferrer, userById, campaignById, scope, business } from '../store.js';
import { Card, Kpi, PageHead, Button, Badge, StatusBadge, Empty, Icon } from '../ui.js';
import { Funnel } from './common.js';
import { isBizRole, money, fmtNum, pct, CAMPAIGN_STATUS, campaignDates, campaignBg, ago, fullName, fmtDate, DAY } from '../logic.js';

export function Dashboard() {
  const live = scope.campaigns.filter((c) => c.status === 'active');
  const all = scope.campaigns.map((c) => campaignStats(c));
  const total = all.reduce((a, s) => ({ exposures: a.exposures + s.exposures, sent: a.sent + s.sent, opened: a.opened + s.opened, registered: a.registered + s.registered, purchased: a.purchased + s.purchased, revenue: a.revenue + s.revenue }), { exposures: 0, sent: 0, opened: 0, registered: 0, purchased: 0, revenue: 0 });
  const pilot = scope.hpCustomers.filter(isEligibleHp).length;
  const referrers = scope.users.filter(isReferrer).length;
  const rw = (st) => scope.rewards.filter((r) => r.status === st).reduce((s, r) => s + r.amount, 0);
  const att = attention();
  const drafts = scope.campaigns.filter((c) => c.status === 'draft').length;
  const todo = [
    att.pendingTx && { icon: 'card', text: `${att.pendingTx} עסקאות במצב "בבדיקה" מול PayMe`, to: '/transactions?status=pending', tone: 'amber' },
    att.withdrawals && !isBizRole(me().role) && { icon: 'withdraw', text: `${att.withdrawals} בקשות משיכה ממתינות לטיפול`, to: '/withdrawals', tone: 'amber' },
    att.activation && { icon: 'building', text: `${att.activation} רכישות ממתינות להפעלת מנוי ב-${business().name}`, to: '/transactions?activation=pending', tone: 'blue' },
    att.blocked && { icon: 'lock', text: `${att.blocked} משתמשים חסומים ממתינים לשחרור`, to: '/customers?blocked=1', tone: 'red' },
    drafts && { icon: 'edit', text: `${drafts} קמפיינים בטיוטה`, to: '/campaigns?status=draft', tone: '' },
  ].filter(Boolean);

  const days = Array.from({ length: 21 }, (_, i) => {
    const d = new Date(Date.now() - (20 - i) * DAY).toISOString().slice(0, 10);
    return { d, sent: scope.recs.filter((r) => r.sentAt.slice(0, 10) === d).length, bought: scope.txs.filter((t) => t.status === 'approved' && t.approvedAt.slice(0, 10) === d).length };
  });
  const maxDay = Math.max(1, ...days.map((x) => x.sent));
  const recent = scope.txs.filter((t) => t.status === 'approved').sort((a, b) => (a.approvedAt < b.approvedAt ? 1 : -1)).slice(0, 6);

  return html`
    <${PageHead} title="לוח בקרה" sub=${`תמונת מצב של הפעילות מול ${business().name}`}>
      <${Button} icon="report" onClick=${() => (location.hash = '/reports')}>דוח לעסק<//>
      ${can('campaign.edit') && html`<${Button} variant="primary" icon="plus" onClick=${() => (location.hash = '/campaigns/new')}>קמפיין חדש<//>`}
    <//>
    <div class="grid g4 mb-16">
      <${Kpi} label="ממליצים רשומים" value=${`${referrers} / ${pilot}`} sub=${`${pct(referrers, pilot)}% מקבוצת הממליצים נרשמו`} icon="users" />
      <${Kpi} label="המלצות שנשלחו" value=${fmtNum(total.sent)} sub=${`${pct(total.opened, total.sent)}% נפתחו`} icon="send" />
      <${Kpi} label="רכישות מאושרות" value=${fmtNum(total.purchased)} sub=${`המרה מהמלצה לרכישה: ${pct(total.purchased, total.sent)}%`} icon="check" />
      <${Kpi} label="מחזור עסקאות" value=${money(total.revenue)} sub=${`בארנקים: ${money(rw('pending'))} ממתין · ${money(rw('available'))} זמין`} icon="card" />
    </div>
    <div class="grid g-main">
      <div class="col gap-16">
        <${Card} title="משפך ההמלצה · כל הקמפיינים" icon="trend"><${Funnel} stats=${total} /><//>
        <${Card} title="פעילות ב-21 הימים האחרונים" icon="calendar">
          <div class="bars">${days.map((x) => html`<div title=${`${fmtDate(x.d)}: ${x.sent} המלצות, ${x.bought} רכישות`} style=${`height:${(x.sent / maxDay) * 100}%`}></div>`)}</div>
          <div class="row between muted small mt-8"><span>${fmtDate(days[0].d)}</span><span>המלצות שנשלחו ביום</span><span>היום</span></div>
        <//>
        <${Card} title="רכישות אחרונות" icon="card" flush actions=${html`<a href="#/transactions">לכל העסקאות</a>`}>
          ${recent.length ? html`<div class="tbl-wrap"><table class="tbl"><tbody>${recent.map((t) => html`<tr class="click" onClick=${() => (location.hash = `/transactions?tx=${t.id}`)}>
            <td><b>${fullName(userById(t.buyerId))}</b><div class="muted small">בהמלצת ${fullName(userById(t.referrerId))}</div></td>
            <td class="muted">${campaignById(t.campaignId)?.title}</td>
            <td class="num strong">${money(t.amount)}</td>
            <td class="muted small nowrap">${ago(t.approvedAt)}</td>
            <td class="w1">${t.hpActivatedAt ? html`<${Badge} tone="green">המנוי הופעל<//>` : html`<${Badge} tone="blue">ממתין להפעלה<//>`}</td>
          </tr>`)}</tbody></table></div>` : html`<${Empty} icon="card" title="עוד אין רכישות" />`}
        <//>
      </div>
      <div class="col gap-16">
        <${Card} title="דורש טיפול" icon="alert">
          ${todo.length ? html`<div class="col">${todo.map((t) => html`<a href=${`#${t.to}`} class=${`note ${t.tone || 'gray'}`} style="text-decoration:none"><${Icon} name=${t.icon} /><div class="grow strong">${t.text}</div><${Icon} name="chevLeft" /></a>`)}</div>`
            : html`<div class="row" style="color:var(--green-text)"><${Icon} name="check" /> אין משימות פתוחות</div>`}
        <//>
        <${Card} title="קמפיינים פעילים" icon="campaign" actions=${html`<a href="#/campaigns">לכל הקמפיינים</a>`}>
          ${live.length ? html`<div class="col gap-12">${live.map((c) => { const s = campaignStats(c); return html`<a href=${`#/campaigns/${c.id}`} class="row gap-12" style="text-decoration:none;color:inherit">
            <span style=${`width:52px;height:52px;border-radius:10px;flex:none;background:${campaignBg(c)};background-size:cover;background-position:center`}></span>
            <div class="grow"><div class="strong">${c.title}</div><div class="muted small">${campaignDates(c)}</div>
              <div class="small mt-4">${s.sent} המלצות · ${s.purchased} רכישות${c.purchaseCap ? ` · נותרו ${s.left} מקומות` : ''}</div></div>
          </a>`; })}</div>` : html`<${Empty} icon="campaign" title="אין קמפיין פעיל" text="ממליצים רואים באפליקציה מצב ריק."><${Button} variant="primary" size="sm" onClick=${() => (location.hash = '/campaigns')}>לקמפיינים<//><//>`}
        <//>
        <${Card} title="סטטוס כל הקמפיינים">
          <div class="col">${Object.keys(CAMPAIGN_STATUS).map((k) => html`<div class="row between"><${StatusBadge} map=${CAMPAIGN_STATUS} value=${k} /><b class="num">${scope.campaigns.filter((c) => c.status === k).length}</b></div>`)}</div>
        <//>
      </div>
    </div>`;
}
