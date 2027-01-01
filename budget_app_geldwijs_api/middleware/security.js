// Beveiliging die voor elke request geldt, nog voor een route aan de beurt komt.
import helmet from 'helmet';

// De documentatie (docs.html) laadt Swagger UI van unpkg. Al de rest van de API geeft enkel JSON of een foto.
export const headers = helmet({
  frameguard: { action: 'deny' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'self'", 'https://unpkg.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
});

// Antwoorden met persoonlijke gegevens mag geen enkele browser of tussenliggende server bewaren
export function noStore(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

// Een andere website mag in naam van de gebruiker niets wijzigen (CSRF).
// De browser stuurt bij elke wijziging mee van welke site ze komt (Origin). Dat moet de Angular-app zijn.
// Zonder Origin komt de request niet van een website (bv. REST Client): daar zit ook geen cookie van iemand anders in.
// Dit is een tweede slot: de cookies gaan door SameSite=Strict al niet mee vanaf een andere site.
export function sameOriginOnly(req, res, next) {
  const origin = req.get('Origin');
  const changes = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  // Lokaal mag ook de documentatie (docs.html) van de API zelf, zodat je elke route kan uitproberen
  const isDocs = !process.env.VERCEL && origin === `http://${req.get('Host')}`;
  const isForeign = origin !== undefined ? origin !== process.env.APP_URL && !isDocs : req.get('Sec-Fetch-Site') === 'cross-site';
  if (changes && isForeign) {
    return res.status(403).json({ error: 'Deze website mag dit niet' });
  }
  next();
}
