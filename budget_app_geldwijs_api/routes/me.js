// Routes voor het eigen profiel: gegevens, foto, wachtwoord, e-mailadres en het account wissen.
// auth staat voor elke route. Het id komt altijd uit de JWT en nooit uit de request:
// niemand kan dus het profiel van iemand anders opvragen of wijzigen.
import express from 'express';
import { withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { assertNotLeaked } from '../leaked.js';
import { auth, clearCookies, setCookies } from '../middleware/auth.js';
import { clearAttempts, countAttempt, secretHash } from '../middleware/limit.js';
import { checkAvatar, checkEmail, checkName, checkPassword, checkTheme, cleanEmail } from '../rules.js';
import { admin, userAuth } from '../supabase.js';
import { confirmKey, newRecoveryCode, sameHash, startWithPassword } from './auth.js';

const router = express.Router();

// Voor een belangrijke wijziging vragen we altijd het huidige wachtwoord.
// Zo kan iemand die een open scherm vindt, het account niet overnemen of wissen.
// 400 en geen 401: de gebruiker is wel aangemeld, enkel zijn invoer is fout.
export async function assertPassword(user, password) {
  if (typeof password !== 'string' || password.length > 200) {
    throw new HttpError(400, 'Je huidige wachtwoord klopt niet');
  }
  await countAttempt('password', user.id, 5, 15);
  const { data, error } = await userAuth().signInWithPassword({ email: user.email, password: password });
  if (error?.status >= 500 || error?.name === 'AuthRetryableFetchError') {
    throw new HttpError(503, 'De server is even niet bereikbaar');
  }
  if (error || !data.session) {
    throw new HttpError(400, 'Je huidige wachtwoord klopt niet');
  }
  await admin.signOut(data.session.access_token, 'local');   // deze aanmelding diende enkel om het wachtwoord na te kijken
  await clearAttempts('password', user.id);
}

// Voor het verwijderen van een account: klopt de sleutel die de gebruiker na zijn wachtwoord kreeg?
export async function assertConfirmed(user, key) {
  await countAttempt('confirm', user.id, 5, 15);
  if (typeof key !== 'string' || !sameHash(secretHash(confirmKey(user.id)), key)) {
    throw new HttpError(400, 'Bevestig eerst met je wachtwoord of je pincode');
  }
  await clearAttempts('confirm', user.id);
}

// Bevestigen met het wachtwoord, als eerste stap van het verwijderen. Met een pincode heeft de app de sleutel al.
router.post('/me/confirm', auth, async (req, res) => {
  await assertPassword(req.user, req.body?.password);
  res.json({ confirmKey: confirmKey(req.user.id) });
});

// Mijn gegevens. Aan het id ziet de app of er iemand anders aanmeldt op hetzelfde toestel.
// avatarVersion verandert bij elke nieuwe foto en is null zonder foto.
// profile is null als er iets misliep net na het maken van het account: PUT /me maakt het dan alsnog.
router.get('/me', auth, async (req, res) => {
  const [profile] = await withUser(req.user.id, (query) => query(
    `SELECT p.name, p.role_code AS "roleCode", p.theme_code AS "themeCode", p.is_dark AS "isDark", a.updated_at AS "avatarVersion"
     FROM profiles p LEFT JOIN avatars a ON a.user_id = p.user_id WHERE p.user_id = $1`,
    [req.user.id]
  ));
  res.json({
    id: req.user.id, email: req.user.email, name: profile?.name ?? null, roleCode: profile?.roleCode ?? 'user', avatarVersion: profile?.avatarVersion ?? null,
    themeCode: profile?.themeCode ?? 'pink', isDark: profile?.isDark ?? false,
  });
});

router.put('/me', auth, async (req, res) => {
  const { name, themeCode, isDark } = req.body ?? {};
  assertValid(checkName(name) ?? checkTheme({ themeCode, isDark }));
  await withUser(req.user.id, (query) => query(
    `INSERT INTO profiles (user_id, name, theme_code, is_dark) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, theme_code = excluded.theme_code, is_dark = excluded.is_dark`,
    [req.user.id, name, themeCode, isDark]
  ));
  res.status(204).end();
});

// De profielfoto. De app verkleint ze eerst en stuurt de JPEG zelf als body (Content-Type: image/jpeg).
router.get('/me/avatar', auth, async (req, res) => {
  const [avatar] = await withUser(req.user.id, (query) => query('SELECT content FROM avatars WHERE user_id = $1', [req.user.id]));
  if (!avatar) {
    throw new HttpError(404, 'Je hebt geen foto');
  }
  res.type('image/jpeg').send(avatar.content);
});

router.put('/me/avatar', auth, express.raw({ type: 'image/jpeg', limit: 100000 }), async (req, res) => {
  assertValid(checkAvatar(req.body));
  await withUser(req.user.id, (query) => query(
    'INSERT INTO avatars (user_id, content) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET content = excluded.content, updated_at = now()',
    [req.user.id, req.body]
  ));
  res.status(204).end();
});

router.delete('/me/avatar', auth, async (req, res) => {
  await withUser(req.user.id, (query) => query('DELETE FROM avatars WHERE user_id = $1', [req.user.id]));
  res.status(204).end();
});

// Een nieuw wachtwoord. Alle andere toestellen worden meteen afgemeld, dit toestel krijgt een nieuwe aanmelding.
// Er komt ook een nieuwe herstelcode. Ben je enkel die kwijt, dan volstaat het dus om je wachtwoord te wijzigen.
router.put('/me/password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  assertValid(checkPassword(newPassword));
  await assertPassword(req.user, currentPassword);
  if (currentPassword === newPassword) {
    throw new HttpError(400, 'Kies een ander wachtwoord dan het huidige');
  }
  await assertNotLeaked(newPassword);
  const { session } = await startWithPassword(req.user, newPassword);
  const recoveryCode = await newRecoveryCode(req.user.id);
  setCookies(res, session);
  res.json({ recoveryCode: recoveryCode });
});

// Een nieuw e-mailadres. Daarmee meld je je voortaan aan.
router.put('/me/email', auth, async (req, res) => {
  const email = cleanEmail(req.body?.email);
  assertValid(checkEmail(email));
  if (email === req.user.email) {
    throw new HttpError(400, 'Dit is al je e-mailadres');
  }
  await assertPassword(req.user, req.body?.password);
  const { error } = await admin.updateUserById(req.user.id, { email: email, email_confirm: true });
  if (error) {
    console.error('E-mailadres niet gewijzigd:', error.message);
    throw new HttpError(409, 'Dit e-mailadres kan je niet gebruiken');
  }
  res.status(204).end();
});

// Het account wissen. Profiel, foto, categorieen en verrichtingen gaan vanzelf mee (ON DELETE CASCADE).
router.delete('/me', auth, async (req, res) => {
  await assertConfirmed(req.user, req.body?.confirmKey);
  const { error } = await admin.deleteUser(req.user.id);
  if (error) {
    throw error;
  }
  clearCookies(res);
  res.status(204).end();
});

export default router;
