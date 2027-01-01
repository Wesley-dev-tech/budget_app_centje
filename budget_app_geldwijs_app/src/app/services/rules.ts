// Dezelfde regels als in de API (rules.js), enkel om meteen een melding te tonen. De API beslist.
export const isEmail = (text: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(text);

export const MIN_PASSWORD = 12;

// Wat er naast de lengte in een wachtwoord moet staan. Een speciaal teken is alles wat geen letter, cijfer of spatie is.
export const PASSWORD_PARTS = [
  { name: '1\u00a0hoofdletter', isIn: (password: string) => /\p{Lu}/u.test(password) },
  { name: '1\u00a0cijfer', isIn: (password: string) => /\d/.test(password) },
  { name: '1\u00a0speciaal\u00a0teken', isIn: (password: string) => /[^\p{L}\p{N}\s]/u.test(password) },
];

// Voor de schermen waar je een wachtwoord kiest
export const PASSWORD_RULE = `Kies een wachtwoord van minstens ${MIN_PASSWORD} tekens, met minstens 1 hoofdletter, 1 cijfer en 1 speciaal teken.`;

// Wat er nog ontbreekt, bv. "Nog nodig: 3 tekens, 1 hoofdletter en 1 cijfer". Leeg als het wachtwoord goed is.
export function passwordProblem(password: string): string {
  const short = MIN_PASSWORD - password.length;
  const missing = PASSWORD_PARTS.filter((part) => !part.isIn(password)).map((part) => part.name);
  if (short > 0) missing.unshift(short === 1 ? '1 teken' : `${short} tekens`);
  const last = missing.pop();
  return last ? `Nog nodig: ${missing.length ? `${missing.join(', ')} en ` : ''}${last}` : '';
}

const STRONG_FROM = 16;
// Woorden en reeksen die iemand als eerste probeert
const EASY = /wachtwoord|paswoord|passwoord|password|welkom|geheim|qwert|azert|geldwijs|abcd|1234|2345|3456|4567|5678|6789|(.)\1\1/i;

// Zwak, goed of sterk, met een korte hint. De voorwaarden zijn verplicht, de sterkte is enkel een raad.
export function passwordStrength(password: string, known: string[] = []): { level: string; hint: string } {
  const short = MIN_PASSWORD - password.length;
  if (!password) return { level: `Minstens ${MIN_PASSWORD} tekens`, hint: '' };
  if (short > 0) return { level: 'Zwak', hint: `Nog ${short} ${short === 1 ? 'teken' : 'tekens'}` };
  if (passwordProblem(password)) return { level: 'Zwak', hint: 'Nog niet volledig' };
  const words = known.flatMap((text) => text.split('@')[0].toLowerCase().split(/[^\p{L}]+/u)).filter((word) => word.length > 2);
  if (EASY.test(password) || words.some((word) => password.toLowerCase().includes(word))) return { level: 'Zwak', hint: 'Makkelijk te raden' };
  return password.length < STRONG_FROM ? { level: 'Goed', hint: `Sterk vanaf ${STRONG_FROM} tekens` } : { level: 'Sterk', hint: 'Moeilijk te raden' };
}
