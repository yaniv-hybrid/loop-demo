// נקודת הכניסה: ניתוב, שמירת התחברות ועיצוב כהה/בהיר.
import { html, render, useEffect } from './lib.js';
import { useDb, db, me, campaignById, personByKey, bid, setBusiness } from './store.js';
import { Overlays, Card, Empty, Button } from './ui.js';
import { Shell, useRoute, go, routeAllowed } from './shell.js';
import { fullName, isBizRole } from './logic.js';
import { Login } from './pages/login.js';
import { Dashboard } from './pages/dashboard.js';
import { Campaigns } from './pages/campaigns.js';
import { CampaignEdit } from './pages/campaign-edit.js';
import { CampaignEconomics } from './pages/campaign-econ.js';
import { CampaignStatus } from './pages/campaign-status.js';
import * as P from './pages/index.js';

const campTitle = (id) => campaignById(id)?.title || 'קמפיין';
const CAMPS = { label: 'קמפיינים', to: '/campaigns' };
const CUST = { label: 'לקוחות לופ', to: '/customers' };

/** מחזיר { view, crumbs } לפי הנתיב. */
function resolve(route) {
  const [a, b, c] = route.parts;
  const one = (label, view) => ({ crumbs: [{ label }], view });
  if (!routeAllowed(route.path, me())) return one('אין הרשאה', html`<${Card}><${Empty} icon="lock" title="אין לך הרשאה למסך הזה" text="המסך זמין לצוות LOOP או למנהל הרשת בלבד."><${Button} variant="primary" onClick=${() => go('/')}>ללוח הבקרה<//><//><//>`);
  if (!a) return one('לוח בקרה', html`<${Dashboard} />`);
  if (a === 'campaigns') {
    if (!b) return one('קמפיינים', html`<${Campaigns} route=${route} />`);
    if (b === 'new') return { crumbs: [CAMPS, { label: 'קמפיין חדש' }], view: html`<${CampaignEdit} key="new" />` };
    const camp = campaignById(b);
    if (camp && camp.businessId !== bid()) {
      const other = db.businesses.find((x) => x.id === camp.businessId);
      return one('קמפיין של עסק אחר', html`<${Card}><${Empty} icon="building" title=${isBizRole(me().role) ? 'הדף לא נמצא' : `הקמפיין שייך ל-${other?.name || 'עסק אחר'}`} text=${isBizRole(me().role) ? 'ייתכן שהקישור שגוי או שהדף הוסר.' : 'כדי לפתוח אותו צריך לעבור לעסק הזה.'}>
        ${!isBizRole(me().role) && other ? html`<${Button} variant="primary" onClick=${() => setBusiness(other.id)}>מעבר ל-${other.name}<//>` : html`<${Button} variant="primary" onClick=${() => go('/campaigns')}>לרשימת הקמפיינים<//>`}<//><//>`);
    }
    const base = [CAMPS, { label: campTitle(b), to: `/campaigns/${b}` }];
    if (c === 'edit') return { crumbs: [...base, { label: 'עריכה' }], view: html`<${CampaignEdit} key=${b} id=${b} />` };
    if (c === 'economics') return { crumbs: [...base, { label: 'הגדרות כלכליות' }], view: html`<${CampaignEconomics} key=${b} id=${b} />` };
    return { crumbs: [CAMPS, { label: campTitle(b) }], view: html`<${CampaignStatus} key=${b} id=${b} />` };
  }
  if (a === 'customers') {
    if (b === 'import') return { crumbs: [CUST, { label: 'ייבוא לקוחות' }], view: html`<${P.ImportPage} />` };
    return one('לקוחות לופ', html`<${P.Customers} route=${route} />`);
  }
  if (a === 'profile' && b) {
    const p = personByKey(b);
    return { crumbs: [CUST, { label: p ? fullName(p.user || p.hp) : 'פרופיל משתמש' }], view: html`<${P.Profile} key=${b} personKey=${b} />` };
  }
  const simple = {
    transactions: ['עסקאות', P.Transactions], rewards: ['תגמולים וארנקים', P.Rewards], withdrawals: ['משיכות', P.Withdrawals],
    settlement: ['התחשבנות עם העסק', P.Settlement], reports: ['דוח לעסק', P.Reports], partners: ['פרטי העסק וסניפים', P.Partners],
    terms: ['תקנון', P.Terms], notifications: ['התראות', P.Notifications], team: ['צוות והרשאות', P.Team], audit: ['יומן שינויים', P.Audit], settings: ['הגדרות', P.Settings],
    businesses: ['עסקים', P.Businesses], integrations: ['אינטגרציות', P.Integrations], redemptions: ['קודי מימוש', P.Redemptions],
    analytics: ['אנליטיקה', P.Analytics], automations: ['אוטומציות', P.Automations], content: ['Discover ופיד', P.Content], gamification: ['גיימיפיקציה', P.Gamification],
  }[a];
  if (simple) { const View = simple[1]; return one(simple[0], html`<${View} route=${route} key=${`${a}:${bid()}`} />`); }
  return one('הדף לא נמצא', html`<${Card}><${Empty} title="הדף לא נמצא" text="ייתכן שהקישור שגוי או שהדף הוסר."><${Button} variant="primary" onClick=${() => go('/')}>ללוח הבקרה<//><//><//>`);
}

function App() {
  const db = useDb();
  const route = useRoute();
  const admin = me();
  useEffect(() => { document.documentElement.dataset.theme = db.theme; }, [db.theme]);
  if (!admin) return html`<${Login} /><${Overlays} />`;
  const { view, crumbs } = resolve(route);
  return html`<${Shell} route=${route} crumbs=${crumbs}>${view}<//><${Overlays} />`;
}

render(html`<${App} />`, document.getElementById('app'));
