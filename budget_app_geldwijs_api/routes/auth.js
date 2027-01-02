// Routes zonder aanmelding: een account maken, aanmelden, afmelden en een vergeten wachtwoord vervangen.
// POST /register, POST /login, POST /logout en POST /password/reset.
//
// De app verstuurt geen mails. Een nieuwe gebruiker krijgt zijn code van de superadmin (zie routes/users.js).
// Daarna heeft hij een eigen herstelcode, voor als hij zijn wachtwoord vergeet.
//
// Deze routes verklappen nooit of een e-mailadres bestaat of uitgenodigd is:
// het antwoord en de tijd die het duurt, zijn in alle gevallen hetzelfde.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { query, withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { assertNotLeaked } from '../leaked.js';
import { auth, clearCookies, setCookies } from '../middleware/auth.js';
import { clearAttempts, countAttempt, secretHash } from '../middleware/limit.js';
import { RECOVERY_ALPHABET, RECOVERY_LENGTH, checkCode, checkEmail, checkName, checkPassword, cleanEmail, cleanRecoveryCode } from '../rules.js';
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

export const sameHash = (hash, value) => timingSafeEqual(Buffer.from(hash), Buffer.from(secretHash(value)));

// De sleutel waarmee de app een account mag verwijderen. Je krijgt ze enkel na een juist wachtwoord.
// De app bewaart ze versleuteld met de pincode: wie zijn pincode kent, kan ze later dus ook gebruiken.
// Zonder geldige aanmelding is ze waardeloos, want ze geldt enkel voor deze gebruiker.
export const confirmKey = (userId) => secretHash(`${userId}|confirm`);

// Een herstelcode om te tonen, met de hash om te bewaren
export function makeRecoveryCode(userId) {
  const code = Array.from({ length: RECOVERY_LENGTH }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]).join('');
  return { text: code.match(/.{4}/g).join('-'), hash: secretHash(`${userId}|${code}`) };
}

// Maakt een nieuwe herstelcode voor de gebruiker. De vorige werkt dan niet meer.
// Dit is het enige moment waarop de code leesbaar is: in de database komt enkel de hash.
export async function newRecoveryCode(userId) {
  const { text, hash } = makeRecoveryCode(userId);
  await withUser(userId, (sql) => sql(
    'INSERT INTO private.recovery_codes (user_id, code_hash) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = NULL',
    [userId, hash]
  ));
  return text;
}

// Een foute code en een onbekend adres geven hetzelfde antwoord, na dezelfde tijd
async function refuseCode(start) {
  await atLeast(start, 700);
  throw new HttpError(400, 'Deze code klopt niet of is vervallen');
}

// Het allereerste account: dan is er nog geen superadmin om een code te geven.
// Daarvoor staan SETUP_EMAIL en SETUP_CODE in .env. Zodra er 1 account bestaat, doet dit niets meer.
async function inviteFirst(email, code) {
  const { SETUP_EMAIL, SETUP_CODE } = process.env;
  if (SETUP_EMAIL && SETUP_CODE && email === cleanEmail(SETUP_EMAIL) && sameHash(secretHash(SETUP_CODE), code)) {
    await query('SELECT private.invite_first($1, $2)', [email, secretHash(`${email}|${code}`)]);
  }
}

// Klopt de code van de uitnodiging? De poging telt eerst mee en wordt dan pas vergeleken: na 5 fouten is de uitnodiging waardeloos.
async function isInvited(email, code) {
  const [invitation] = await query(
    `UPDATE private.invitations SET attempts = attempts + 1
     WHERE email = $1 AND attempts < 5 AND expires_at > now() RETURNING code_hash AS hash`,
    [email]
  );
  return Boolean(invitation) && sameHash(invitation.hash, `${email}|${code}`);
}

// Maakt het account bij Supabase. Ging het een vorige keer halverwege mis, dan bestaat het al zonder profiel en gebruiken we dat.
async function makeAccount(email) {
  const password = randomBytes(36).toString('base64');   // startWithPassword zet meteen daarna het gekozen wachtwoord
  const { data, error } = await admin.generateLink({ type: 'signup', email: email, password: password });
  const known = error ? await admin.generateLink({ type: 'recovery', email: email }) : null;
  const user = known ? known.data?.user : data.user;
  if (!user) {
    throw known.error;
  }
  // Een adres met een profiel heeft een eigenaar: dat account geven we nooit aan iemand anders
  const [profile] = await withUser(user.id, (sql) => sql('SELECT user_id FROM profiles WHERE user_id = $1', [user.id]));
  if (profile) {
    return null;
  }
  const { error: confirmError } = await admin.updateUserById(user.id, { email_confirm: true });
  if (confirmError) {
    throw confirmError;
  }
  return user;
}

// Zet het nieuwe wachtwoord, meldt alle toestellen af en maakt daarna 1 nieuwe aanmelding
export async function startWithPassword(user, password) {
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

// Een account maken, met de code van de superadmin. In het antwoord staat de herstelcode: dit is de enige keer dat ze leesbaar is.
router.post('/register', async (req, res) => {
  const start = Date.now();
  const email = cleanEmail(req.body?.email);
  const { code, name, password } = req.body ?? {};
  assertValid(checkName(name) ?? checkEmail(email) ?? checkCode(code) ?? checkPassword(password));
  await countAttempt('code-ip', ipOf(req), 30, 60);
  await countAttempt('code', email, 5, 15);
  await assertNotLeaked(password);
  await inviteFirst(email, code);
  const account = await isInvited(email, code) ? await makeAccount(email) : null;
  if (!account) {
    return refuseCode(start);
  }
  const { user, session } = await startWithPassword(account, password);
  await withUser(user.id, (sql) => sql('INSERT INTO profiles (user_id, name) VALUES ($1, $2)', [user.id, name]));
  const recoveryCode = await newRecoveryCode(user.id);
  await query('DELETE FROM private.invitations WHERE email = $1', [email]);   // pas nu: liep er iets mis, dan werkt de code nog
  await clearAttempts('code', email);
  setCookies(res, session);
  res.status(201).json({ recoveryCode: recoveryCode, confirmKey: confirmKey(user.id) });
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
      return res.json({ confirmKey: confirmKey(data.user.id) });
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

// Wachtwoord vergeten: met de herstelcode kies je een nieuw. Daarna geldt er een nieuwe herstelcode, die in het antwoord staat.
// Het nieuwe wachtwoord mag niet het huidige zijn, maar dat zeggen we pas na een juiste code.
// Zo kan niemand hier wachtwoorden van iemand anders uitproberen.
router.post('/password/reset', async (req, res) => {
  const start = Date.now();
  const email = cleanEmail(req.body?.email);
  const { password } = req.body ?? {};
  const code = cleanRecoveryCode(req.body?.code);
  assertValid(checkEmail(email) ?? (code ? null : 'Vul je herstelcode in') ?? checkPassword(password));
  await countAttempt('code-ip', ipOf(req), 30, 60);
  await countAttempt('code', email, 5, 15);
  await assertNotLeaked(password);
  const [found] = await query('SELECT user_id AS id, code_hash AS hash FROM private.find_recovery($1)', [email]);
  if (!found || !sameHash(found.hash, `${found.id}|${code}`)) {
    return refuseCode(start);
  }
  const { data: current } = await userAuth().signInWithPassword({ email: email, password: password });
  if (current?.session) {
    await admin.signOut(current.session.access_token, 'local');   // deze aanmelding diende enkel om het wachtwoord na te kijken
    throw new HttpError(400, 'Kies een ander wachtwoord dan je huidige');
  }
  const { session } = await startWithPassword({ id: found.id, email: email }, password);
  const recoveryCode = await newRecoveryCode(found.id);
  await clearAttempts('code', email);
  setCookies(res, session);
  res.json({ recoveryCode: recoveryCode, confirmKey: confirmKey(found.id) });
});

export default router;
