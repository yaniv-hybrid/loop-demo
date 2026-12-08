// B-01 · כניסה לבקאופיס
import { db } from '../store.js';
import { ALL_ROLES } from '../logic.js';
import { html, useState } from '../lib.js';
import { login, verify2fa } from '../store.js';
import { Button, Field, Modal, Note, Icon } from '../ui.js';
import { isEmail } from '../logic.js';

const demoUsers = () => db.admins.filter((a) => a.active).slice(0, 7).map((a) => ({ ...a, roleLabel: `${ALL_ROLES[a.role].label}${a.businessId ? ` (${db.businesses.find((b) => b.id === a.businessId)?.name})` : ''}` }));

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errs, setErrs] = useState({});
  const [error, setError] = useState('');
  const [twoFa, setTwoFa] = useState(null);
  const [code, setCode] = useState('');
  const [forgot, setForgot] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    const fe = {};
    if (!email.trim()) fe.email = 'יש להזין אימייל';
    else if (!isEmail(email.trim())) fe.email = 'כתובת האימייל אינה תקינה';
    if (!password) fe.password = 'יש להזין סיסמה';
    setErrs(fe);
    if (Object.keys(fe).length) return;
    const res = login(email, password);
    if (res.ok && res.need2fa) { setTwoFa(res.adminId); setError(''); return; }
    if (!res.ok) { setError(res.error); setPassword(''); }
  };
  const submit2fa = (e) => {
    e.preventDefault();
    const res = verify2fa(twoFa, code);
    if (!res.ok) { setError(res.error); setCode(''); }
  };
  const sendReset = () => {
    if (!isEmail((forgot.email || '').trim())) return setForgot({ ...forgot, err: 'כתובת האימייל אינה תקינה' });
    setForgot({ ...forgot, sent: true, err: '' });
  };

  return html`<div class="login-wrap">
    <div class="login-form">
      <div class="login-logo" aria-label="loop" role="img"><span class="brand-mark" aria-hidden="true"></span><span class="wordmark"></span></div>
      <div class="login-box">
        ${!twoFa ? html`<form onSubmit=${submit} class="col gap-16" novalidate>
          <div><h1>LOOP · בקאופיס</h1><p class="muted mt-4">כניסה לצוות LOOP ולמשתמשי העסקים</p></div>
          <${Field} label="אימייל" required error=${errs.email}>
            <input class="input ltr" style="display:block;text-align:left" type="email" autocomplete="username" value=${email} onInput=${(e) => setEmail(e.target.value)} placeholder="name@loop.app" />
          <//>
          <${Field} label="סיסמה" required error=${errs.password}>
            <input class="input ltr" style="display:block;text-align:left" type="password" autocomplete="current-password" value=${password} onInput=${(e) => setPassword(e.target.value)} />
          <//>
          <div class="row between"><span></span><button type="button" class="linkbtn" onClick=${() => setForgot({ email, sent: false })}>שכחתי סיסמה</button></div>
          <${Button} variant="primary" type="submit" class="block" disabled=${!email || !password}>כניסה<//>
          ${error && html`<${Note} tone="red" icon="alert">${error}<//>`}
          <${Note} tone="gray">
            <b>סביבת הדגמה.</b> מילוי פרטי כניסה בתור:
            <div class="col mt-4" style="gap:4px">${demoUsers().map((a) => html`<button type="button" class="linkbtn" style="text-align:start" onClick=${() => { setEmail(a.email); setPassword(a.password); setErrs({}); }}>${a.name} · ${a.roleLabel}</button>`)}</div>
          <//>
        </form>` : html`<form onSubmit=${submit2fa} class="col gap-16">
          <div><h1>אימות דו-שלבי</h1><p class="muted mt-4">יש להזין את הקוד בן 6 הספרות מאפליקציית האימות.</p></div>
          <input class="input otp" inputmode="numeric" maxlength="6" autofocus value=${code} onInput=${(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="••••••" />
          <${Button} variant="primary" type="submit" class="block" disabled=${code.length !== 6}>אימות וכניסה<//>
          ${error && html`<${Note} tone="red" icon="alert">${error}<//>`}
          <${Note} tone="gray">בסביבת ההדגמה הקוד הוא <span class="ltr">123456</span>.<//>
          <button type="button" class="linkbtn" onClick=${() => { setTwoFa(null); setCode(''); setError(''); setPassword(''); }}>חזרה לכניסה</button>
        </form>`}
      </div>
    </div>
    ${forgot && html`<${Modal} title="איפוס סיסמה" onClose=${() => setForgot(null)} footer=${forgot.sent
        ? html`<${Button} variant="primary" onClick=${() => setForgot(null)}>סגירה<//>`
        : html`<${Button} variant="primary" onClick=${sendReset}>שליחת קישור לאיפוס<//><${Button} onClick=${() => setForgot(null)}>ביטול<//>`}>
      ${forgot.sent
        ? html`<div class="row top gap-12"><span style="color:var(--green)"><${Icon} name="mail" size=${22} /></span><div>אם הכתובת רשומה, נשלח אליה קישור לאיפוס. הקישור חד-פעמי ותקף ל-30 דקות.</div></div>`
        : html`<${Field} label="אימייל" required error=${forgot.err} hint="נשלח קישור חד-פעמי לאיפוס הסיסמה.">
            <input class="input ltr" style="display:block;text-align:left" type="email" value=${forgot.email} onInput=${(e) => setForgot({ ...forgot, email: e.target.value, err: '' })} />
          <//>`}
    <//>`}
  </div>`;
}
