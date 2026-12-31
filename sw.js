/* Service worker van Centje: bewaart de app zelf op het toestel, zodat hij offline werkt.
   Verhoog VERSIE bij elke nieuwe versie die je online zet. */
const VERSIE = 'centje-v3';
const BESTANDEN = ['./', 'index.html', 'manifest.json', 'css/stijl.css', 'js/gegevens.js', 'js/pdf.js', 'js/app.js', 'logo/centje-logo-animatie.svg',
  'vendor/bootstrap/bootstrap.min.css', 'vendor/fontawesome/css/fontawesome.min.css', 'vendor/fontawesome/css/solid.min.css',
  'vendor/fontawesome/webfonts/fa-solid-900.woff2', 'vendor/fonts/quicksand.woff2', 'vendor/fonts/figtree.woff2',
  'favicon.ico', 'icons/icoon.svg', 'icons/icoon-192.png', 'icons/icoon-512.png', 'icons/icoon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(namen => Promise.all(namen.filter(n => n.startsWith('centje-') && n !== VERSIE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIE).then(async c => await c.match(e.request, { ignoreSearch: true })
    || (e.request.mode === 'navigate' ? await c.match('index.html') : null) || fetch(e.request)));
});
