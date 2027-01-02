// De regels van de API voor invoer staan hier samen.
// Dit bestand kent geen database en geen req of res: het zijn gewone functies die een waarde nakijken.
// Elke check-functie geeft een foutmelding terug als er iets niet klopt, of null als alles in orde is.
// De route stuurt die melding dan door met status 400.
// De Angular-app toont dezelfde regels, maar enkel voor het gemak: de API beslist.
// De database kijkt de grenzen nog eens na met CHECK (zie database.sql).

// Is dit een tekst van 1 tot max tekens, zonder spaties vooraan of achteraan en zonder onzichtbare stuurtekens?
function isText(value, max) {
  return typeof value === 'string' && value.length >= 1 && value.length <= max
    && value === value.trim() && !/\p{Cc}/u.test(value);
}

// Id's zijn UUID's. De app maakt ze zelf, zodat ze ook zonder internet iets nieuws kan bewaren.
export function isId(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Is dit een datum die echt bestaat, in de vorm JJJJ-MM-DD, tussen 2000 en 2100?
// 2027-02-30 heeft de juiste vorm, maar JavaScript maakt er 2 maart van en dan klopt de tekst niet meer.
function isDate(value) {
  if (typeof value !== 'string' || !/^(20\d\d|2100)-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// De datum van een dag in de maand van date. Dag 31 in een kortere maand wordt de laatste dag van die maand.
function dayInMonth(date, day) {
  const [year, month] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return date.slice(0, 8) + String(Math.min(day, last)).padStart(2, '0');
}

// Een e-mailadres bewaren en vergelijken we altijd in kleine letters
export function cleanEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function checkEmail(email) {
  if (email.length > 80 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) {
    return 'Vul een geldig e-mailadres in';
  }
  return null;
}

// Wachtwoord: minstens 12 tekens met een hoofdletter, een cijfer en een speciaal teken, maximaal 72 bytes (bcrypt kijkt enkel naar de eerste 72).
// Een speciaal teken is alles wat geen letter, cijfer of spatie is. De app toont vooraf wat er ontbreekt (services/rules.ts).
export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 12) {
    return 'Het wachtwoord moet minstens 12 tekens lang zijn';
  }
  if (!/\p{Lu}/u.test(password) || !/\d/.test(password) || !/[^\p{L}\p{N}\s]/u.test(password)) {
    return 'Het wachtwoord heeft een hoofdletter, een cijfer en een speciaal teken nodig';
  }
  if (Buffer.byteLength(password) > 72) {
    return 'Het wachtwoord mag maximaal 72 tekens lang zijn';
  }
  return null;
}

export function checkName(name) {
  return isText(name, 30) ? null : 'Vul een naam in (maximaal 30 tekens)';
}

// Het thema: { themeCode, isDark }. Welke thema's er zijn, staat in de tabel themes.
export function checkTheme({ themeCode, isDark }) {
  return ['pink', 'olive'].includes(themeCode) && typeof isDark === 'boolean' ? null : 'Kies een thema';
}

// Welke rollen er zijn, staat in de tabel roles
export function checkRole(roleCode) {
  return ['user', 'superadmin'].includes(roleCode) ? null : 'Kies een rol';
}

// De code van een uitnodiging bestaat uit 8 cijfers
export function checkCode(code) {
  return typeof code === 'string' && /^\d{8}$/.test(code) ? null : 'Vul je code in';
}

// De herstelcode: 12 tekens, bv. K7PM-4XQT-9RWD. Zonder I, L, O, 0 en 1, want die lijken te veel op elkaar.
export const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const RECOVERY_LENGTH = 12;

// Kleine letters, spaties en streepjes mogen. Geeft '' als dit geen herstelcode is.
export function cleanRecoveryCode(code) {
  const clean = typeof code === 'string' && code.length <= 30 ? code.toUpperCase().replace(/[\s-]/g, '') : '';
  return clean.length === RECOVERY_LENGTH && [...clean].every((char) => RECOVERY_ALPHABET.includes(char)) ? clean : '';
}

// Een JPEG van hoogstens 100 kB. We kijken naar de eerste bytes: de naam of het type van een bestand kan liegen.
export function checkAvatar(content) {
  if (!Buffer.isBuffer(content) || content.length > 100000 || !content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return 'Kies een foto (jpg, maximaal 100 kB)';
  }
  return null;
}

// Een eigen categorie: { typeCode, name, icon, archived }
export function checkCategory(category) {
  if (typeof category !== 'object' || category === null) {
    return 'Vul een categorie in';
  }
  if (!['income', 'expense'].includes(category.typeCode)) {
    return 'Kies inkomsten of uitgaven';
  }
  if (!isText(category.name, 14)) {
    return 'Vul een naam in (maximaal 14 tekens)';
  }
  if (typeof category.icon !== 'string' || !/^[a-z0-9-]{1,40}$/.test(category.icon)) {
    return 'Kies een icoon';
  }
  if (category.archived !== undefined && typeof category.archived !== 'boolean') {
    return 'De categorie is niet geldig';
  }
  return null;
}

// Is dit een tijdstip zoals JavaScript het schrijft (2027-01-05T10:30:00.000Z), niet later dan morgen?
// Een dag speling: de klok van een toestel kan verkeerd staan.
function isTimestamp(value) {
  return typeof value === 'string' && /^20\d\d-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(value)
    && Date.parse(value) <= Date.now() + 24 * 60 * 60 * 1000;
}

// Een verrichting: { categoryId, amountCents, description, date, recurrence, createdAt }
// recurrence is null, of { frequencyCode: 'week' | 'month', dayOfMonth, endDate }
// createdAt mag ontbreken: dan telt het moment waarop de API de verrichting bewaart
export function checkTransaction(transaction) {
  if (typeof transaction !== 'object' || transaction === null) {
    return 'Vul een verrichting in';
  }
  const { categoryId, amountCents, description, date, recurrence, createdAt } = transaction;
  if (!isId(categoryId)) {
    return 'Kies een categorie';
  }
  if (!Number.isInteger(amountCents) || amountCents < 1 || amountCents > 999999999) {
    return 'Vul een geldig bedrag in';
  }
  if (description !== '' && !isText(description, 60)) {
    return 'De omschrijving is niet geldig (maximaal 60 tekens)';
  }
  if (!isDate(date)) {
    return 'Kies een geldige datum';
  }
  if (createdAt !== undefined && !isTimestamp(createdAt)) {
    return 'Het tijdstip is niet geldig';
  }
  if (recurrence === null || recurrence === undefined) {
    return null;
  }
  return checkRecurrence(recurrence, date);
}

function checkRecurrence({ frequencyCode, dayOfMonth, endDate }, date) {
  if (!['week', 'month'].includes(frequencyCode)) {
    return 'Kies elke week of elke maand';
  }
  if (frequencyCode === 'week' && dayOfMonth !== null && dayOfMonth !== undefined) {
    return 'Een dag van de maand hoort enkel bij elke maand';
  }
  if (frequencyCode === 'month'
    && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31 || dayInMonth(date, dayOfMonth) !== date)) {
    return 'De dag van de maand klopt niet met de datum';
  }
  if (endDate !== null && endDate !== undefined && (!isDate(endDate) || endDate < date)) {
    return 'De einddatum moet na de eerste datum vallen';
  }
  return null;
}
