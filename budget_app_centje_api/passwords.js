// Is dit wachtwoord ooit gelekt bij een andere website? Zo'n wachtwoord proberen hackers als eerste.
// De dienst Have I Been Pwned krijgt enkel de eerste 5 tekens van de hash te zien, nooit het wachtwoord zelf.
// Is de dienst niet bereikbaar, dan laten we het wachtwoord door.
import { createHash } from 'node:crypto';

export async function checkLeaked(password) {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  try {
    const response = await fetch('https://api.pwnedpasswords.com/range/' + hash.slice(0, 5), {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(2500),
    });
    const lines = response.ok ? (await response.text()).split('\n') : [];
    // Elke regel is de rest van een hash en hoe vaak ze gelekt is. Aantal 0 is opvulling.
    const leaked = lines.some((line) => {
      const [rest, count] = line.trim().split(':');
      return rest === hash.slice(5) && Number(count) > 0;
    });
    return leaked ? 'Dit wachtwoord is ooit gelekt bij een andere website. Kies een ander' : null;
  } catch {
    return null;
  }
}
