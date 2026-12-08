// B-02 · רשימת קמפיינים
import { html, useState } from '../lib.js';
import { db, business, campaignStats, can, duplicateCampaign, scope } from '../store.js';
import { Button, PageHead, Seg, Search, StatusBadge, Empty, Dropdown, Card, DataTable, report } from '../ui.js';
import { go } from '../shell.js';
import { primaryStatusAction, endCampaign } from './common.js';
import { CAMPAIGN_STATUS, campaignDates, campaignBg, calcEcon, money, econComplete, END_REASON } from '../logic.js';

const pref = { get: () => { try { return localStorage.getItem('loop-campaign-view') || 'grid'; } catch (e) { return 'grid'; } }, set: (v) => { try { localStorage.setItem('loop-campaign-view', v); } catch (e) { /* לא קריטי */ } } };

export function Campaigns({ route }) {
  const biz = business();
  const [view, setView] = useState(pref.get());
  const [status, setStatus] = useState(route.query.status || 'all');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const mine = scope.campaigns.filter((c) => c.businessId === biz.id);
  const searched = mine.filter((c) => !term || c.title.toLowerCase().includes(term) || c.code.toLowerCase().includes(term));
  const list = searched.filter((c) => status === 'all' || c.status === status);
  const count = (s) => searched.filter((c) => s === 'all' || c.status === s).length;
  const filters = [['all', 'הכל'], ['active', 'פעיל'], ['scheduled', 'מתוזמן'], ['paused', 'מושהה'], ['draft', 'טיוטה'], ['ended', 'הסתיים']];
  const canEdit = can('campaign.edit');

  const more = (c) => [
    { label: 'הגדרות כלכליות', icon: 'lock', onClick: () => go(`/campaigns/${c.id}/economics`) },
    canEdit && { label: 'שכפול כטיוטה', icon: 'copy', onClick: () => { const r = duplicateCampaign(c.id); if (report(r, 'נוצר עותק כטיוטה')) go(`/campaigns/${r.id}/edit`); } },
    can('campaign.status') && ['active', 'paused', 'scheduled'].includes(c.status) && '-',
    can('campaign.status') && ['active', 'paused', 'scheduled'].includes(c.status) && { label: 'סיום הקמפיין', icon: 'stop', danger: true, onClick: () => endCampaign(c) },
  ];
  const econ = (c) => (econComplete(c.economics) ? calcEcon(c.economics) : null);

  const cardView = html`<div class="grid g-auto">${list.map((c) => {
    const e = econ(c), s = campaignStats(c), act = primaryStatusAction(c);
    return html`<article class="card camp-card" key=${c.id}>
      <a href=${`#/campaigns/${c.id}`} class="camp-img" style=${`background-image:${campaignBg(c)}`} aria-label=${c.title}>
        <${StatusBadge} map=${CAMPAIGN_STATUS} value=${c.status} /><span class="logo">${biz.name.toUpperCase()}</span>
      </a>
      <div class="camp-body">
        <div>
          <h3 style="font-size:15px">${c.title || 'ללא כותרת'}</h3>
          <div class="muted small">${campaignDates(c)}${c.status === 'ended' && c.endReason ? ` · ${END_REASON[c.endReason]}` : ''}</div>
        </div>
        <div class="camp-meta">
          <div><span>החבר/ה מקבל/ת</span><b class="num">${e ? money(e.referee) : '—'}</b></div>
          <div><span>הממליץ/ה מקבל/ת</span><b class="num">${e ? money(e.referrer) : '—'}</b></div>
        </div>
        <div class="row between small muted" style="margin-top:auto">
          <span><span class="ltr strong" style="color:var(--text-2)">${c.code}</span> · ${c.branchIds.length ? `${c.branchIds.length} סניפים` : 'ללא סניפים'}</span>
          <span>${s.sent} המלצות · ${s.purchased}${c.purchaseCap ? `/${c.purchaseCap}` : ''} רכישות</span>
        </div>
      </div>
      <div class="camp-actions">
        <${Button} size="sm" icon="eye" onClick=${() => go(`/campaigns/${c.id}`)}>צפייה<//>
        <${Button} size="sm" icon="edit" onClick=${() => go(`/campaigns/${c.id}/edit`)}>${canEdit ? 'עריכה' : 'פרטים'}<//>
        ${act && html`<${Button} size="sm" icon=${act.icon} variant=${act.label === 'הפעלה' ? 'primary' : ''} onClick=${act.run}>${act.label}<//>`}
        <${Dropdown} size="sm" items=${more(c)} />
      </div>
    </article>`;
  })}</div>`;

  const cols = [
    { label: 'קמפיין', sort: (c) => c.title, render: (c) => html`<div class="row gap-12"><span style=${`width:40px;height:40px;border-radius:9px;flex:none;background:${campaignBg(c)};background-size:cover;background-position:center`}></span><div><b>${c.title || 'ללא כותרת'}</b><div class="muted small ltr">${c.code}</div></div></div>` },
    { label: 'סטטוס', sort: (c) => c.status, render: (c) => html`<${StatusBadge} map=${CAMPAIGN_STATUS} value=${c.status} />` },
    { label: 'תאריכים', sort: (c) => c.startDate || '9', render: (c) => html`<span class="nowrap">${campaignDates(c)}</span>` },
    { label: 'לחבר', render: (c) => html`<span class="num">${econ(c) ? money(econ(c).referee) : '—'}</span>` },
    { label: 'לממליץ', render: (c) => html`<span class="num">${econ(c) ? money(econ(c).referrer) : '—'}</span>` },
    { label: 'סניפים', render: (c) => c.branchIds.length || '—' },
    { label: 'המלצות', sort: (c) => campaignStats(c).sent, render: (c) => html`<span class="num">${campaignStats(c).sent}</span>` },
    { label: 'רכישות', sort: (c) => campaignStats(c).purchased, render: (c) => html`<span class="num">${campaignStats(c).purchased}${c.purchaseCap ? ` / ${c.purchaseCap}` : ''}</span>` },
    { label: '', cls: 'w1', render: (c) => { const act = primaryStatusAction(c); return html`<div class="row" onClick=${(e) => e.stopPropagation()}>
      <${Button} size="sm" icon="edit" onClick=${() => go(`/campaigns/${c.id}/edit`)} title="עריכה" aria-label="עריכה" />
      ${act && html`<${Button} size="sm" icon=${act.icon} onClick=${act.run}>${act.label}<//>`}
      <${Dropdown} size="sm" items=${more(c)} /></div>`; } },
  ];

  return html`
    <${PageHead} title="קמפיינים" sub=${`${biz.name} · ${mine.length} קמפיינים`}>
      <${Seg} value=${view} onChange=${(v) => { setView(v); pref.set(v); }} options=${[{ value: 'grid', label: 'גריד', icon: 'grid' }, { value: 'table', label: 'טבלה', icon: 'list' }]} />
      ${canEdit && html`<${Button} variant="primary" icon="plus" onClick=${() => go('/campaigns/new')}>קמפיין חדש<//>`}
    <//>
    <div class="row between wrap mb-16 gap-12">
      <div class="chips">${filters.map(([k, label]) => html`<button class=${`chip ${status === k ? 'on' : ''}`} onClick=${() => setStatus(k)}>${label}<span class="n">${count(k)}</span></button>`)}</div>
      <div style="width:280px;max-width:100%"><${Search} value=${q} onInput=${setQ} placeholder="חיפוש לפי שם קמפיין או קוד" /></div>
    </div>
    ${!mine.length ? html`<${Card}><${Empty} icon="campaign" title="עוד אין קמפיינים" text="יוצרים קמפיין, מגדירים את התנאים הכלכליים ומפעילים.">${canEdit && html`<${Button} variant="primary" icon="plus" onClick=${() => go('/campaigns/new')}>קמפיין חדש<//>`}<//><//>`
      : !list.length ? html`<${Card}><${Empty} title="לא נמצאו קמפיינים" text="אפשר לנסות חיפוש אחר או לנקות את הסינון."><${Button} onClick=${() => { setQ(''); setStatus('all'); }}>ניקוי חיפוש וסינון<//><//><//>`
      : view === 'grid' ? cardView
      : html`<${Card} flush><${DataTable} cols=${cols} rows=${list} onRow=${(c) => go(`/campaigns/${c.id}`)} noun="קמפיינים" /><//>`}`;
}
