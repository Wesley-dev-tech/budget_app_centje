// Routes voor het eigen profiel: gegevens, foto, wachtwoord, e-mailadres en het account wissen.
// auth staat voor elke route. Het id komt altijd uit de JWT en nooit uit de request:
// niemand kan dus het profiel van iemand anders opvragen of wijzigen.
import { randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { sendMail } from '../mail.js';
import { auth, clearCookies, setCookies } from '../middleware/auth.js';
import { clearAttempts, countAttempt, countMail, secretHash } from '../middleware/limit.js';
import { checkLeaked } from '../passwords.js';
import { checkAvatar, checkCode, checkEmail, checkName, checkPassword, checkTheme, cleanEmail } from '../rules.js';
import { admin, userAuth } from '../supabase.js';
import { startWithPassword } from './auth.js';

const router = express.Router();

// Voor een belangrijke wijziging vragen we altijd het huidige wachtwoord.
// Zo kan iemand die een open scherm vindt, het account niet overnemen of wissen.
// 400 en geen 401: de gebruiker is wel aangemeld, enkel zijn invoer is fout.
async function assertPassword(user, password) {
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

// Mijn gegevens. Aan het id ziet de app of er iemand anders aanmeldt op hetzelfde toestel.
// avatarVersion verandert bij elke nieuwe foto en is null zonder foto.
// profile is null als de app stopte net na het bevestigen van het account: PUT /me maakt het dan alsnog.
router.get('/me', auth, async (req, res) => {
  const [profile] = await withUser(req.user.id, (query) => query(
    `SELECT p.name, p.theme_code AS "themeCode", p.is_dark AS "isDark", a.updated_at AS "avatarVersion"
     FROM profiles p LEFT JOIN avatars a ON a.user_id = p.user_id WHERE p.user_id = $1`,
    [req.user.id]
  ));
  res.json({
    id: req.user.id, email: req.user.email, name: profile?.name ?? null, avatarVersion: profile?.avatarVersion ?? null,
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
router.put('/me/password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  assertValid(checkPassword(newPassword));
  await assertPassword(req.user, currentPassword);
  if (currentPassword === newPassword) {
    throw new HttpError(400, 'Kies een ander wachtwoord dan het huidige');
  }
  assertValid(await checkLeaked(newPassword));
  const { session } = await startWithPassword(req.user, newPassword);
  setCookies(res, session);
  res.status(204).end();
});

// Een nieuw e-mailadres, stap 1: een code naar het nieuwe adres. In de database staat enkel de hash van de code.
router.post('/me/email', auth, async (req, res) => {
  const email = cleanEmail(req.body?.email);
  assertValid(checkEmail(email));
  if (email === req.user.email) {
    throw new HttpError(400, 'Dit is al je e-mailadres');
  }
  await assertPassword(req.user, req.body?.password);
  await countMail(email);
  const code = String(randomInt(100000000)).padStart(8, '0');
  await withUser(req.user.id, async (query) => {
    await query('DELETE FROM private.email_codes WHERE user_id = $1', [req.user.id]);
    await query(
      "INSERT INTO private.email_codes (user_id, new_email, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '1 hour')",
      [req.user.id, email, secretHash(`${req.user.id}|${email}|${code}`)]
    );
  });
  await sendMail(email, 'Bevestig je nieuwe e-mailadres', 'Geef deze code in de app in om dit e-mailadres voor Centje te gebruiken.', code);
  res.status(202).json({ message: 'Er is een code onderweg' });
});

// Stap 2: de code nakijken. De poging telt eerst mee en wordt dan pas vergeleken: na 5 fouten is de code waardeloos.
router.post('/me/email/confirm', auth, async (req, res) => {
  const { code } = req.body ?? {};
  assertValid(checkCode(code));
  const [row] = await withUser(req.user.id, (query) => query(
    `UPDATE private.email_codes SET attempts = attempts + 1
     WHERE user_id = $1 AND attempts < 5 AND expires_at > now() RETURNING new_email AS email, code_hash AS hash`,
    [req.user.id]
  ));
  const expected = row ? Buffer.from(row.hash) : null;
  if (!row || !timingSafeEqual(expected, Buffer.from(secretHash(`${req.user.id}|${row.email}|${code}`)))) {
    throw new HttpError(400, 'Deze code klopt niet of is vervallen');
  }
  const { error } = await admin.updateUserById(req.user.id, { email: row.email, email_confirm: true });
  if (error) {
    console.error('E-mailadres niet gewijzigd:', error.message);
    throw new HttpError(409, 'Dit e-mailadres kan je niet gebruiken');
  }
  await withUser(req.user.id, (query) => query('DELETE FROM private.email_codes WHERE user_id = $1', [req.user.id]));
  // De vorige mailbox krijgt een melding, voor als iemand anders dit deed. Mislukt die mail, dan is de wijziging toch gelukt.
  await sendMail(req.user.email, 'Je e-mailadres bij Centje is gewijzigd',
    'Je meldt je voortaan aan met een ander e-mailadres. Heb je dit niet zelf gedaan, neem dan meteen contact op met Wesley.').catch(() => {});
  res.status(204).end();
});

// Het account wissen. Profiel, foto, categorieen en verrichtingen gaan vanzelf mee (ON DELETE CASCADE).
router.delete('/me', auth, async (req, res) => {
  await assertPassword(req.user, req.body?.password);
  const { error } = await admin.deleteUser(req.user.id);
  if (error) {
    throw error;
  }
  clearCookies(res);
  res.status(204).end();
});

export default router;
