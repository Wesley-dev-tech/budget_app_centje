// De query's voor categorieen en verrichtingen. Ze staan hier 1 keer: de gewone routes gebruiken ze,
// en ook POST /changes, dat veel wijzigingen in 1 keer bewaart.
// query is altijd de functie uit withUser (db.js): de database geeft dus enkel de eigen rijen.
import { HttpError } from './errors.js';

const CATEGORY_COLUMNS = `id, type_code AS "typeCode", name, icon, is_savings AS "isSavings", archived,
  user_id IS NULL AS "isStandard"`;

// Alle categorieen: eerst de standaardcategorieen, daarna de eigen categorieen op naam.
// Verwijderde categorieen (archived) gaan mee, want oude verrichtingen hebben hun naam en icoon nog nodig.
export function findCategories(query) {
  return query(`SELECT ${CATEGORY_COLUMNS} FROM categories ORDER BY user_id IS NOT NULL, lower(name)`);
}

// Bewaart een eigen categorie: nieuw, of gewijzigd als het id al bestaat. De soort kan nooit meer wijzigen.
// Een standaardcategorie of die van iemand anders kan je zo nooit overschrijven: de database weigert dat.
export async function saveCategory(query, userId, id, { typeCode, name, icon, archived = false }) {
  const [own] = await query('SELECT type_code AS "typeCode" FROM categories WHERE id = $1 AND user_id = $2', [id, userId]);
  if (own && own.typeCode !== typeCode) {
    throw new HttpError(400, 'De soort van een categorie kan je niet wijzigen');
  }
  if (!archived) {
    const [same] = await query(
      `SELECT id FROM categories
       WHERE type_code = $1 AND lower(name) = lower($2) AND NOT archived AND id <> $3`,
      [typeCode, name, id]
    );
    if (same) {
      throw new HttpError(409, 'Er bestaat al een categorie met deze naam');
    }
  }
  if (!own) {
    await query('INSERT INTO categories (id, user_id, type_code, name, icon) VALUES ($1, $2, $3, $4, $5)', [id, userId, typeCode, name, icon]);
  }
  await query('UPDATE categories SET name = $2, icon = $3, archived = $4 WHERE id = $1', [id, name, icon, archived]);
}

// Verwijdert een eigen categorie. Gebruiken er nog verrichtingen ze, dan wordt ze enkel verborgen (archived):
// anders weten die niet meer of ze een inkomst of een uitgave zijn en kloppen de oude totalen niet.
export async function deleteCategory(query, userId, id) {
  const rows = await query('UPDATE categories SET archived = true WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
  return rows.length > 0;
}

// Ruimt verborgen categorieen op die door geen enkele verrichting meer gebruikt worden.
// De routes doen dit als laatste stap, nadat alle wijzigingen bewaard zijn.
export async function deleteUnusedCategories(query, userId) {
  await query(
    `DELETE FROM categories c WHERE c.user_id = $1 AND c.archived
     AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = c.id)`,
    [userId]
  );
}

// Alle verrichtingen, elk met haar herhaling (of null). LEFT JOIN: de meeste hebben geen herhaling.
export async function findTransactions(query, id = null) {
  const rows = await query(
    `SELECT t.id, t.category_id AS "categoryId", t.amount_cents AS "amountCents", t.description, t.date,
            t.created_at AS "createdAt", r.frequency_code AS "frequencyCode", r.day_of_month AS "dayOfMonth", r.end_date AS "endDate"
     FROM transactions t
     LEFT JOIN recurrences r ON r.transaction_id = t.id
     WHERE $1::uuid IS NULL OR t.id = $1
     ORDER BY t.date, t.created_at, t.id`,
    [id]
  );
  return rows.map(({ frequencyCode, dayOfMonth, endDate, ...transaction }) => ({
    ...transaction,
    recurrence: frequencyCode ? { frequencyCode: frequencyCode, dayOfMonth: dayOfMonth, endDate: endDate } : null,
  }));
}

// Bewaart een verrichting: nieuw, of gewijzigd als het id al bestaat.
// Zo is het geen probleem als de app na een slechte verbinding iets 2 keer stuurt.
// createdAt telt enkel bij een nieuwe: zo blijft de volgorde juist van wat zonder internet ingevuld is.
export async function saveTransaction(query, userId, id, { categoryId, amountCents, description, date, recurrence, createdAt }) {
  const [category] = await query('SELECT id FROM categories WHERE id = $1', [categoryId]);
  if (!category) {
    throw new HttpError(400, 'Deze categorie bestaat niet');
  }
  await query(
    `INSERT INTO transactions (id, user_id, category_id, amount_cents, description, date, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, coalesce($7::timestamptz, now()))
     ON CONFLICT (id) DO UPDATE SET category_id = excluded.category_id, amount_cents = excluded.amount_cents,
       description = excluded.description, date = excluded.date`,
    [id, userId, categoryId, amountCents, description, date, createdAt ?? null]
  );
  await query('DELETE FROM recurrences WHERE transaction_id = $1', [id]);
  if (recurrence) {
    await query(
      'INSERT INTO recurrences (transaction_id, frequency_code, day_of_month, end_date) VALUES ($1, $2, $3, $4)',
      [id, recurrence.frequencyCode, recurrence.dayOfMonth ?? null, recurrence.endDate ?? null]
    );
  }
}

// Verwijdert een verrichting. Haar herhaling gaat vanzelf mee (ON DELETE CASCADE).
export async function deleteTransaction(query, id) {
  const rows = await query('DELETE FROM transactions WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}
