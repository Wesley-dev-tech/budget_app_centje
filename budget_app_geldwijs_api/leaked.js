// Staat een wachtwoord in een lijst die hackers ooit buitmaakten? Dan proberen ze het als eerste, hoe sterk het ook lijkt.
// Have I Been Pwned houdt die lijsten bij. Het wachtwoord zelf vertrekt nooit: we sturen enkel de eerste 5 tekens van de hash
// en krijgen alle hashes terug die zo beginnen. Of de onze erbij is, kijken we hier na.
import { createHash } from 'node:crypto';
import { HttpError } from './errors.js';

export async function assertNotLeaked(password) {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  let list;
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },   // elk antwoord is ongeveer even lang, zodat ook de lengte niets verraadt
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      throw new Error(`status ${response.status}`);
    }
    list = await response.text();
  } catch (error) {
    // Is die dienst even weg, dan mag dat niemand tegenhouden
    return console.error('Gelekte wachtwoorden niet nagekeken:', error.message);
  }
  // Elke regel is "rest van de hash:aantal keer gezien". Aantal 0 is opvulling.
  const found = list.split(/\r?\n/).some((line) => line.startsWith(`${hash.slice(5)}:`) && !line.endsWith(':0'));
  if (found) {
    throw new HttpError(400, 'Dit wachtwoord is ooit gelekt. Kies een ander wachtwoord');
  }
}
