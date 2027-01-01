// Routes zonder aanmelding: een account maken, aanmelden, afmelden en een nieuw wachtwoord kiezen.
// POST /register, POST /register/confirm, POST /login, POST /logout, POST /password/forgot en POST /password/reset.
//
// Deze routes verklappen nooit of een e-mailadres bestaat of toegang heeft:
// het antwoord en de tijd die het duurt, zijn in alle gevallen hetzelfde.
import { randomBytes } from 'node:crypto';
import express from 'express';
import { query, withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { APP_NAME, sendMail } from '../mail.js';
import { auth, clearCookies, clearResetCookie, readResetCookie, setCookies, setResetCookie } from '../middleware/auth.js';
import { clearAttempts, countAttempt, countMail, secretHash } from '../middleware/limit.js';
import { checkCode, checkEmail, checkName, checkPassword, cleanEmail } from '../rules.js';
import { admin, userAuth } from '../supabase.js';

const router = express.Router();

// Wacht tot er minstens ms milliseconden voorbij zijn sinds start. Zo kan niemand uit de snelheid iets afleiden.
async function atLeast(start, ms) {
  const left = ms - (Date.now() - start);
  if (left > 0) {
    await new Promise((resolve) => setTimeout(resolve, left));
  }
}

// De afzender van een request. Online zet Vercel dit adres zelf, de gebruiker kan het niet vervalsen.
function ipOf(req) {
  return (process.env.VERCEL && req.get('x-real-ip')) || req.socket.remoteAddress || 'onbekend';
}

// Een code aanvragen bij Supabase en ze mailen, maar enkel als het adres toegang heeft.
// Wat er misloopt, staat in de logs: de client krijgt altijd hetzelfde antwoord.
async function mailCode(email, type) {
  const [allowed] = await query('SELECT email FROM private.allowed_emails WHERE email = $1', [email]);
  if (type === 'signup' && !allowed) {
    return;
  }
  // Het echte wachtwoord kiest de gebruiker pas bij het bevestigen. Tot dan staat er een willekeurig wachtwoord dat niemand kent:
  // zo kan niemand alvast een account maken op het adres van iemand anders en er later mee binnen geraken.
  const { data, error } = await admin.generateLink(
    type === 'signup'
      ? { type: 'signup', email: email, password: randomBytes(36).toString('base64') }
      : { type: 'recovery', email: email }
  );
  if (error && type === 'signup' && /exists|registered/i.test(`${error.code} ${error.message}`)) {
    return sendMail(email, `Je hebt al een account bij ${APP_NAME}`,
      'Iemand wou met dit e-mailadres een account maken, maar dat bestaat al. Was jij het? Kies in de app dan voor aanmelden.');
  }
  if (error) {
    if (error.code !== 'user_not_found') {
      console.error('Code niet gemaakt:', error.message);
    }
    return;
  }
  if (type === 'signup') {
    return sendMail(email, `Je code voor ${APP_NAME}`, `Welkom bij ${APP_NAME}. Geef deze code in de app in om je e-mailadres te bevestigen.`, data.properties.email_otp);
  }
  return sendMail(email, `Nieuw wachtwoord voor ${APP_NAME}`, 'Geef deze code in de app in om een nieuw wachtwoord te kiezen.', data.properties.email_otp);
}

async function requestCode(req, res, type) {
  const start = Date.now();
  const email = cleanEmail(req.body?.email);
  assertValid(checkEmail(email));
  await countAttempt('code-ip', ipOf(req), 30, 60);
  await countMail(email);
  await mailCode(email, type).catch((error) => console.error('Code niet verstuurd:', error.message));
  await atLeast(start, 2000);
  res.status(202).json({ message: 'Heeft dit adres toegang, dan is er een code onderweg' });
}

// Een code uit de mail omruilen voor een aanmelding. Wie de code heeft, is de eigenaar van de mailbox.
async function confirmCode(req, type) {
  const email = cleanEmail(req.body?.email);
  const { code, password } = req.body ?? {};
  assertValid(checkEmail(email) || checkCode(code) || checkPassword(password));
  await countAttempt('code', email, 5, 15);

  const client = userAuth();
  const { data, error } = await client.verifyOtp({ email: email, token: readResetCookie(req, secretHash(`${email}|${code}`)) ?? code, type: type });
  if (error?.status >= 500 || error?.name === 'AuthRetryableFetchError') {
    throw new HttpError(503, 'De server is even niet bereikbaar');
  }
  if (error || !data.session) {
    throw new HttpError(400, 'Deze code klopt niet of is vervallen');
  }
  await clearAttempts('code', email);
  return { client: client, user: data.user, email: email, code: code, password: password };
}

// Een code werkt maar 1 keer. Is het nieuwe wachtwoord geweigerd, dan maken we een nieuwe code en bewaren we die in een cookie
// op dit toestel. Zo mag de gebruiker de code uit zijn mail nog eens gebruiken, maar enkel hier.
async function keepCode(res, email, code) {
  const { data, error } = await admin.generateLink({ type: 'recovery', email: email });
  if (error) {
    return console.error('Code niet bewaard:', error.message);
  }
  setResetCookie(res, secretHash(`${email}|${code}`), data.properties.email_otp);
}

// Zet het nieuwe wachtwoord, meldt alle toestellen af en maakt daarna 1 nieuwe aanmelding
async function startWithPassword(user, password) {
  const { error: updateError } = await admin.updateUserById(user.id, { password: password });
  if (updateError) {
    throw updateError.code === 'weak_password' ? new HttpError(400, 'Kies een sterker wachtwoord') : updateError;
  }
  const { data, error } = await userAuth().signInWithPassword({ email: user.email, password: password });
  if (error) {
    throw error;
  }
  const { error: signOutError } = await admin.signOut(data.session.access_token, 'others');
  if (signOutError) {
    throw signOutError;
  }
  return data;
}

// Stap 1 van een account: het e-mailadres bevestigen met een code
router.post('/register', (req, res) => requestCode(req, res, 'signup'));

// Stap 2: de code, met de naam en het wachtwoord. Nu pas bestaat het profiel.
router.post('/register/confirm', async (req, res) => {
  const { name } = req.body ?? {};
  assertValid(checkName(name));
  const confirmed = await confirmCode(req, 'signup');
  const { user, session } = await startWithPassword(confirmed.user, confirmed.password);
  await withUser(user.id, (sql) => sql(
    'INSERT INTO profiles (user_id, name) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET name = excluded.name',
    [user.id, name]
  ));
  setCookies(res, session);
  res.status(201).json({ message: 'Account gemaakt' });
});

// Aanmelden: de JWT komt in een HttpOnly cookie en nooit in het antwoord, zodat geen enkel script ze kan lezen.
// Een onbekend e-mailadres en een fout wachtwoord geven allebei dezelfde 401.
router.post('/login', async (req, res) => {
  const start = Date.now();
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;
  await countAttempt('login-ip', ipOf(req), 30, 15);
  if (!checkEmail(email) && typeof password === 'string' && password.length <= 200) {
    await countAttempt('login', email, 5, 15);
    const { data, error } = await userAuth().signInWithPassword({ email: email, password: password });
    if (data?.session) {
      await clearAttempts('login', email);
      setCookies(res, data.session);
      return res.json({ message: 'Aangemeld' });
    }
    if (error?.status >= 500 || error?.name === 'AuthRetryableFetchError') {
      throw new HttpError(503, 'De server is even niet bereikbaar');
    }
  }
  await atLeast(start, 700);
  res.status(401).json({ error: 'E-mailadres of wachtwoord klopt niet' });
});

// Afmelden: de aanmelding vervalt ook op de server, een bewaarde kopie van de JWT is dus waardeloos.
// auth staat ervoor: is de JWT al vervallen, dan vernieuwt die ze eerst, anders kan de server de aanmelding niet wissen.
router.post('/logout', auth, async (req, res) => {
  const { error } = await admin.signOut(req.token, 'local');
  clearCookies(res);
  if (error) {
    throw error;
  }
  res.status(204).end();
});

// Wachtwoord vergeten: een code naar het e-mailadres, en daarmee een nieuw wachtwoord kiezen
router.post('/password/forgot', (req, res) => requestCode(req, res, 'recovery'));

// Het nieuwe wachtwoord mag niet het huidige zijn. Dat kijkt Supabase na: enkel die heeft de hash van het huidige wachtwoord.
// Het antwoord komt pas na een juiste code. Zo kan niemand hier wachtwoorden van iemand anders uitproberen.
router.post('/password/reset', async (req, res) => {
  const { client, user, email, code, password } = await confirmCode(req, 'recovery');
  const { error } = await client.updateUser({ password: password });
  if (error) {
    await keepCode(res, email, code);
    await client.signOut({ scope: 'local' });
    if (error.code === 'same_password') {
      throw new HttpError(400, 'Kies een ander wachtwoord dan je huidige');
    }
    throw error.code === 'weak_password' ? new HttpError(400, 'Kies een sterker wachtwoord') : error;
  }
  const { session } = await startWithPassword(user, password);
  clearResetCookie(res);
  setCookies(res, session);
  res.json({ message: 'Je wachtwoord is gewijzigd' });
});

export { startWithPassword };
export default router;
