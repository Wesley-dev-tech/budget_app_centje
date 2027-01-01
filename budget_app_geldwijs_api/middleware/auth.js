// Alle controle van wie je bent staat in dit bestand. Een route zet auth voor haar eigen code,
// bv. router.get('/transactions', auth, ...). 401 = we weten niet wie je bent.
//
// Na het aanmelden krijgt de browser 2 cookies:
// - token: de JWT. Die zegt wie je bent en is 1 uur geldig.
// - refresh: daarmee haalt de API een nieuwe JWT op als de vorige vervallen is. Je krijgt er telkens een nieuwe voor
//   in de plaats. Een oude, bijvoorbeeld een gestolen kopie, weigert Supabase.
// Zo blijft de gebruiker aangemeld, en is een gestolen JWT toch maar kort bruikbaar.
import { userAuth, verifier } from '../supabase.js';
import { HttpError } from '../errors.js';

// Online beginnen de namen met __Host-: dan aanvaardt de browser ze enkel over https en van exact dit adres
const online = Boolean(process.env.VERCEL);
const TOKEN = online ? '__Host-token' : 'token';
const REFRESH = online ? '__Host-refresh' : 'refresh';
const RESET = online ? '__Host-reset' : 'reset';

const COOKIE = {
  httpOnly: true,       // JavaScript in de browser kan de cookie niet lezen
  secure: online,       // online gaat de cookie enkel over een versleutelde verbinding
  sameSite: 'strict',   // de cookie gaat enkel mee met requests van je eigen site
  path: '/',
};
// Wie de app 30 dagen niet opent, moet zich opnieuw aanmelden met het wachtwoord
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const RESET_MAX_AGE = 60 * 60 * 1000;

export function setCookies(res, session) {
  res.cookie(TOKEN, session.access_token, { ...COOKIE, maxAge: session.expires_in * 1000 });
  res.cookie(REFRESH, session.refresh_token, { ...COOKIE, maxAge: REFRESH_MAX_AGE });
}

export function clearCookies(res) {
  res.clearCookie(TOKEN, COOKIE);
  res.clearCookie(REFRESH, COOKIE);
}

// Tijdens wachtwoord vergeten, na een geweigerd wachtwoord: de hash van de code die de gebruiker kreeg, met de code die nu werkt
export function setResetCookie(res, codeHash, newCode) {
  res.cookie(RESET, `${codeHash}.${newCode}`, { ...COOKIE, maxAge: RESET_MAX_AGE });
}

// De code die nu werkt, maar enkel voor wie opnieuw dezelfde code ingeeft. Anders null.
export function readResetCookie(req, codeHash) {
  const [savedHash, newCode] = String(req.cookies[RESET] ?? '').split('.');
  return newCode && savedHash === codeHash ? newCode : null;
}

export function clearResetCookie(res) {
  res.clearCookie(RESET, COOKIE);
}

// Is Supabase Auth niet bereikbaar, dan is dat geen fout van de gebruiker: hij mag niet afgemeld worden
function throwIfOffline(error) {
  if (error && (error.name === 'AuthRetryableFetchError' || error.status === 429 || error.status >= 500)) {
    throw new HttpError(503, 'De server is even niet bereikbaar');
  }
}

// Kijkt een JWT na en geeft de gebruiker terug, of null als ze niet geldig is.
// 1. getClaims controleert de handtekening en de vervaldatum met de publieke sleutel van Supabase.
//    Een zelfgemaakte of aangepaste JWT valt hier al af.
// 2. getUser vraagt aan Supabase of deze aanmelding nog bestaat.
//    Na afmelden of een nieuw wachtwoord is een oude JWT dus meteen waardeloos, ook al is ze nog niet vervallen.
async function findUserByToken(token) {
  if (typeof token !== 'string') {
    return null;
  }
  const { data: checked, error: invalid } = await verifier.getClaims(token).catch((error) => ({ data: null, error: error }));
  throwIfOffline(invalid);
  if (invalid || !checked || checked.claims.role !== 'authenticated') {
    return null;
  }
  const { data, error } = await verifier.getUser(token);
  throwIfOffline(error);
  return error ? null : data.user;
}

// Haalt met de refresh-cookie een nieuwe JWT op en zet de nieuwe cookies, of geeft null
async function refreshSession(req, res) {
  const refreshToken = req.cookies[REFRESH];
  if (typeof refreshToken !== 'string') {
    return null;
  }
  const { data, error } = await userAuth().refreshSession({ refresh_token: refreshToken });
  throwIfOffline(error);
  if (error || !data.session) {
    return null;
  }
  setCookies(res, data.session);
  return { user: data.user, token: data.session.access_token };
}

// Middleware: laat enkel aangemelde gebruikers door, anders 401.
// Daarna weet elke route wie het is: req.user = { id, email } en req.token = de JWT.
export async function auth(req, res, next) {
  const token = req.cookies[TOKEN];
  const user = await findUserByToken(token);
  const found = user ? { user: user, token: token } : await refreshSession(req, res);
  if (!found) {
    clearCookies(res);
    return res.status(401).json({ error: 'Je bent niet aangemeld' });
  }
  req.user = { id: found.user.id, email: found.user.email };
  req.token = found.token;
  next();
}
