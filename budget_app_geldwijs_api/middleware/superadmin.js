// Middleware: laat enkel een superadmin door, anders 403. Staat altijd na auth.
// De rol komt bij elke request uit de database en nooit uit de JWT of de request:
// wie geen superadmin meer is, kan dus meteen niets meer.
import { withUser } from '../db.js';

export async function superadmin(req, res, next) {
  const [row] = await withUser(req.user.id, (query) => query('SELECT private.is_superadmin() AS allowed'));
  if (!row.allowed) {
    return res.status(403).json({ error: 'Je hebt hier geen toegang toe' });
  }
  next();
}
