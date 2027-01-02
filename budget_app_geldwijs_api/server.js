// Startpunt van de API. Dit bestand zet enkel de app op:
// middleware aanzetten, de routes koppelen, fouten opvangen en de server starten.
// Hier staat geen SQL en geen controle van invoer: de query's staan in queries.js en routes/,
// de controle van de JWT in middleware/auth.js en de regels voor de invoer in rules.js.
// De waarden uit .env leest Node zelf in met --env-file (zie package.json).
// Online (Vercel) staan ze in de instellingen van het project, en start Vercel de server zelf.
import express from 'express';
import cookieParser from 'cookie-parser';
import { HttpError } from './errors.js';
import { headers, noStore, sameOriginOnly } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import categoryRoutes from './routes/categories.js';
import transactionRoutes from './routes/transactions.js';
import userRoutes from './routes/users.js';

const app = express();
app.disable('x-powered-by');

// Deze lopen voor elke request, nog voor een route aan de beurt komt
app.use(headers);                         // veilige headers (helmet)
app.use(express.static('public'));        // docs.html en openapi.yaml serveren (online doet Vercel dat zelf)
app.use(noStore);                         // antwoorden met gegevens mag niemand bewaren
app.use(sameOriginOnly);                  // enkel de Angular-app mag iets wijzigen
app.use(express.json({ limit: '300kb' })); // body van requests als JSON inlezen
app.use(cookieParser());                  // cookies inlezen in req.cookies

// De routes, per onderwerp in een eigen bestand.
// Elke route schrijft haar volledige pad (bv. /transactions/:id), daarom staat hier geen prefix.
// Of je aangemeld moet zijn, staat bij de route zelf: auth. Mag enkel een superadmin erin, dan staat er ook superadmin.
app.use(authRoutes);
app.use(meRoutes);
app.use(categoryRoutes);
app.use(transactionRoutes);
app.use(userRoutes);

// Onbekende route: ook dan antwoorden we met JSON (404)
app.use((req, res) => {
  res.status(404).json({ error: 'Deze route bestaat niet' });
});

// Foutafhandeling: fouten in async routes komen in Express 5 vanzelf hier terecht.
// Express herkent deze middleware aan haar 4 parameters (err, req, res, next). Ze staat helemaal onderaan.
app.use((err, req, res, next) => {
  // Onze eigen fouten (errors.js) hebben een melding voor de gebruiker
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'De body is geen geldige JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'De body is te groot' });
  }
  // Codes van PostgreSQL. 42501: de rij is van iemand anders. We doen of ze niet bestaat, zo verraden we niets.
  if (err.code === '42501') {
    return res.status(404).json({ error: 'Dit bestaat niet' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Dit bestaat al' });
  }
  if (err.code === '23503' || err.code === '23514') {
    return res.status(400).json({ error: 'De gegevens zijn niet geldig' });
  }
  // Andere fouten van de client krijgen van Express zelf een status tussen 400 en 499 (bv. een kapotte code in de URL)
  if (err.status >= 400 && err.status <= 499 && err.expose) {
    return res.status(err.status).json({ error: 'De request is niet geldig' });
  }
  // Al de rest is een fout van de server zelf: 500.
  // De echte fout tonen we enkel in de logs. De client krijgt geen details te zien.
  console.error(err);
  res.status(500).json({ error: 'Er liep iets mis op de server' });
});

// Lokaal starten we zelf de server. De poort komt uit .env. Staat ze daar niet, dan nemen we 3000.
// Op Vercel bestaat process.env.VERCEL: daar start Vercel de app zelf met de export hieronder.
if (!process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`API draait op http://localhost:${port}`);
  });
}

export default app;
