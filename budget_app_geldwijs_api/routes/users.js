// Routes voor het beheer van de gebruikers. Enkel voor een superadmin.
// Een superadmin ziet wie er een account heeft, maar nooit iemands bedragen, categorieen of foto.
import { randomInt } from 'node:crypto';
import express from 'express';
import { withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { auth } from '../middleware/auth.js';
import { countAttempt, secretHash } from '../middleware/limit.js';
import { superadmin } from '../middleware/superadmin.js';
import { checkEmail, checkRole, cleanEmail, isId } from '../rules.js';
import { admin } from '../supabase.js';
import { makeRecoveryCode } from './auth.js';
import { assertConfirmed, assertPassword } from './me.js';

const router = express.Router();
const INVITATION_DAYS = 7;

const listUsers = (userId) => withUser(userId, (query) => query(
  'SELECT id, email, name, role_code AS "roleCode", expires_at AS "expiresAt" FROM private.list_users() ORDER BY id IS NULL, role_code, lower(name), email'
));

// Wie heeft een account, en wie is er uitgenodigd?
// Bij een uitnodiging is id null. expiresAt zegt tot wanneer de code werkt, en is null bij een account.
router.get('/users', auth, superadmin, async (req, res) => {
  res.json(await listUsers(req.user.id));
});

// Iemand uitnodigen, met de rol die hij krijgt. De code staat enkel in dit antwoord, in de database staat enkel de hash.
// Nog eens uitnodigen geeft een nieuwe code: de vorige werkt dan niet meer.
router.post('/users/invitations', auth, superadmin, async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const { roleCode } = req.body ?? {};
  assertValid(checkEmail(email) ?? checkRole(roleCode));
  await countAttempt('invite', req.user.id, 20, 60);
  if ((await listUsers(req.user.id)).some((user) => user.id && user.email === email)) {
    throw new HttpError(409, 'Dit e-mailadres heeft al een account');
  }
  const code = String(randomInt(100000000)).padStart(8, '0');
  const [invitation] = await withUser(req.user.id, async (query) => {
    await query('DELETE FROM private.invitations WHERE email = $1', [email]);
    return query(
      `INSERT INTO private.invitations (email, role_code, code_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(days => $4)) RETURNING expires_at AS "expiresAt"`,
      [email, roleCode, secretHash(`${email}|${code}`), INVITATION_DAYS]
    );
  });
  res.status(201).json({ email: email, code: code, expiresAt: invitation.expiresAt });
});

// Een uitnodiging intrekken. Het adres staat in de body, zodat het niet in de logs van de server komt.
router.delete('/users/invitations', auth, superadmin, async (req, res) => {
  const email = cleanEmail(req.body?.email);
  assertValid(checkEmail(email));
  const [removed] = await withUser(req.user.id, (query) => query('DELETE FROM private.invitations WHERE email = $1 RETURNING email', [email]));
  if (!removed) {
    throw new HttpError(404, 'Deze uitnodiging bestaat niet');
  }
  res.status(204).end();
});

// Iemand een andere rol geven. De database bewaakt dat er altijd minstens 1 superadmin is.
router.put('/users/:id/role', auth, superadmin, async (req, res) => {
  const { roleCode } = req.body ?? {};
  assertValid((isId(req.params.id) ? null : 'Het id is niet geldig') ?? checkRole(roleCode));
  const [row] = await withUser(req.user.id, (query) => query('SELECT private.set_role($1, $2) AS found', [req.params.id, roleCode]))
    .catch((error) => {
      throw error.code === '23514' ? new HttpError(409, 'Er moet minstens 1 superadmin blijven') : error;
    });
  if (!row.found) {
    throw new HttpError(404, 'Deze gebruiker bestaat niet');
  }
  res.status(204).end();
});

// Iemand redden die zijn wachtwoord en zijn herstelcode kwijt is: een nieuwe herstelcode, 1 uur geldig.
// Dit vraagt het wachtwoord van de superadmin. Het eigen wachtwoord wijzigen gaat met PUT /me/password.
// Gebruikt iemand de code, dan verandert het wachtwoord en worden alle toestellen afgemeld: dat blijft dus nooit onopgemerkt.
router.post('/users/:id/recovery', auth, superadmin, async (req, res) => {
  const id = req.params.id.toLowerCase();
  assertValid(isId(id) ? null : 'Het id is niet geldig');
  if (id === req.user.id) {
    throw new HttpError(400, 'Een nieuwe herstelcode voor jezelf krijg je door je wachtwoord te wijzigen');
  }
  await assertPassword(req.user, req.body?.password);
  const { text, hash } = makeRecoveryCode(id);
  const [row] = await withUser(req.user.id, (query) => query('SELECT private.rescue($1, $2) AS "expiresAt"', [id, hash]));
  if (!row.expiresAt) {
    throw new HttpError(404, 'Deze gebruiker bestaat niet');
  }
  res.json({ code: text, expiresAt: row.expiresAt });
});

// Een gebruiker verwijderen, met alles wat hij invulde (ON DELETE CASCADE).
// Zijn adres heeft daarna geen toegang meer, want er is geen uitnodiging.
// Ook dit moet de superadmin eerst bevestigen (POST /me/confirm). Het eigen account wissen gaat met DELETE /me.
router.delete('/users/:id', auth, superadmin, async (req, res) => {
  assertValid(isId(req.params.id) ? null : 'Het id is niet geldig');
  if (req.params.id.toLowerCase() === req.user.id) {
    throw new HttpError(400, 'Je eigen account verwijder je bij je eigen gegevens');
  }
  const found = (await listUsers(req.user.id)).find((user) => user.id === req.params.id.toLowerCase());
  if (!found) {
    throw new HttpError(404, 'Deze gebruiker bestaat niet');
  }
  await assertConfirmed(req.user, req.body?.confirmKey);
  const { error } = await admin.deleteUser(found.id);
  if (error) {
    throw error;
  }
  res.status(204).end();
});

export default router;
