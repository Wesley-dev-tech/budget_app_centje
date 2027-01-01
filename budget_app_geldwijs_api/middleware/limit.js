// De rem op pogingen: tegen het raden van wachtwoorden en codes, en tegen het versturen van veel mails.
// De pogingen staan in de database (private.auth_attempts), want online (Vercel) draaien er meerdere servers
// die elkaars geheugen niet kennen.
import { createHmac } from 'node:crypto';
import { query } from '../db.js';
import { HttpError } from '../errors.js';

// Een hash met een geheime sleutel: uit de database kan niemand het e-mailadres of IP-adres aflezen
export function secretHash(value) {
  return createHmac('sha256', process.env.HASH_SECRET).update(value).digest('hex');
}

// Noteert een poging en gooit 429 als er in de laatste minuten te veel waren.
// Eerst noteren en dan pas tellen: wie veel pogingen tegelijk stuurt, komt er zo niet door.
export async function countAttempt(action, key, max, minutes) {
  const keyHash = secretHash(key);
  await query("DELETE FROM private.auth_attempts WHERE created_at < now() - interval '1 day'");
  await query('INSERT INTO private.auth_attempts (action, key_hash) VALUES ($1, $2)', [action, keyHash]);
  const [row] = await query(
    `SELECT count(*)::int AS total FROM private.auth_attempts
     WHERE action = $1 AND key_hash = $2 AND created_at > now() - make_interval(mins => $3)`,
    [action, keyHash, minutes]
  );
  if (row.total > max) {
    throw new HttpError(429, 'Te veel pogingen. Probeer het straks opnieuw');
  }
}

// Na een juiste aanmelding begint de telling opnieuw
export async function clearAttempts(action, key) {
  await query('DELETE FROM private.auth_attempts WHERE action = $1 AND key_hash = $2', [action, secretHash(key)]);
}

// Hoogstens 5 mails per uur naar hetzelfde adres en 50 per dag in totaal
export async function countMail(email) {
  await countAttempt('mail', email, 5, 60);
  await countAttempt('mail-total', 'all', 50, 24 * 60);
}
