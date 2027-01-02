// De verbinding met de PostgreSQL-database (Supabase). Dit is de enige plek waar die verbinding gemaakt wordt.
// De gegevens komen uit .env (DATABASE_URL) en staan dus nooit in de code of in git.
// De API verbindt met de beperkte gebruiker geldwijs_api: die mag enkel wat database.sql toelaat.
//
// Waarden gaan altijd apart mee als $1, $2, ... en worden nooit in de SQL-tekst geplakt.
// Zo kan niemand via een invoerveld zelf SQL uitvoeren (SQL-injectie).
import { readFileSync } from 'node:fs';
import pg from 'pg';

// DATE (type 1082) als tekst teruggeven (bv. '2027-01-01'), zonder omrekening naar een tijdzone
pg.types.setTypeParser(1082, (value) => value);

// De verbinding is versleuteld, en met het certificaat van Supabase kijken we ook na
// of we echt met Supabase spreken en niet met iemand die ertussen zit.
// Voor een lokale PostgreSQL zonder SSL zet je DB_SSL=false in .env.
const ca = readFileSync(new URL('./supabase-ca.crt', import.meta.url), 'utf8');

// max: 3 is genoeg voor 1 serverless functie op Vercel; de pooler van Supabase verdeelt ze verder
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { ca: ca, rejectUnauthorized: true },
  max: 3,
  connectionTimeoutMillis: 8000,
});

// Valt een verbinding die niets doet weg, dan mag dat de API niet stoppen: de pool maakt een nieuwe
pool.on('error', (error) => console.error('Database:', error.message));

// Voert query's uit voor 1 gebruiker, als 1 transactie: alles lukt, of er verandert niets.
// app.user_id zegt aan de database wie er aangemeld is. De beveiliging per rij (RLS) geeft daarna
// enkel de rijen van die gebruiker, ook als we in een query een WHERE zouden vergeten.
// true bij set_config: de waarde geldt enkel binnen deze transactie en blijft dus nooit hangen voor de volgende.
// work krijgt de functie query(sql, waarden), die de gevonden rijen teruggeeft.
export async function withUser(userId, work) {
  const client = await pool.connect();
  let broken;
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch((rollbackError) => { broken = rollbackError; });
    throw error;
  } finally {
    client.release(broken);   // een verbinding waarop ook ROLLBACK mislukt, gooit de pool weg
  }
}

// Voor wat nodig is voor er iemand aangemeld is: de uitnodigingen, de herstelcodes en de rem op pogingen.
// Zonder app.user_id geeft elke andere tabel nul rijen terug.
export async function query(sql, params) {
  return (await pool.query(sql, params)).rows;
}
