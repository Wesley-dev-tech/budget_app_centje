/* =====================================================
   GEGEVENS: categorieen, datums, bedragen, berekeningen en opslag.
   Hier staat niets over het scherm, dat zit in app.js.
   Bedragen worden overal als hele centen bewaard, zo zijn er geen afrondingsfouten.
   ===================================================== */

/* ---------- vaste categorieen: [naam, Font Awesome-icoon] ---------- */
const CATEGORIEEN = {
  in: {
    uitkering: ['Uitkering', 'building-columns'],
    terugbetaling: ['Terugbetaling', 'rotate-left'],
    cadeau: ['Cadeau', 'gift'],
  },
  uit: {
    boodschappen: ['Boodschappen', 'basket-shopping'],
    gezondheid: ['Gezondheid', 'heart-pulse'],
    vervoer: ['Vervoer', 'car'],
    horeca: ['Horeca', 'utensils'],
    shoppen: ['Shoppen', 'bag-shopping'],
    vrijetijd: ['Vrije tijd', 'champagne-glasses'],
    sparen: ['Sparen', 'piggy-bank'],
    verzorging: ['Verzorging', 'spray-can-sparkles'],
  },
};
// Iconen voor een eigen categorie: inkomsten en uitgaven hebben elk hun eigen reeks
const ICONEN = {
  in: ['briefcase', 'laptop-code', 'hand-holding-dollar', 'money-bill-wave', 'coins', 'sack-dollar', 'wallet', 'vault', 'chart-line', 'percent', 'money-check-dollar', 'receipt',
    'store', 'tags', 'handshake', 'key', 'children', 'graduation-cap', 'trophy', 'ticket', 'cake-candles', 'envelope-open-text', 'hand-holding-heart', 'landmark',
    'money-bills', 'file-invoice-dollar', 'calculator', 'cash-register', 'box-open', 'user-tie', 'users', 'building', 'medal', 'clover', 'dice', 'comments-dollar'],
  uit: ['house', 'bolt', 'wifi', 'mobile-screen-button', 'tv', 'shield-halved', 'gas-pump', 'bicycle', 'wrench', 'couch', 'paw', 'baby',
    'shirt', 'gem', 'scissors', 'tooth', 'pills', 'dumbbell', 'book-open', 'music', 'gamepad', 'plane', 'mug-hot', 'seedling',
    'droplet', 'fire', 'plug', 'broom', 'hammer', 'bed', 'glasses', 'stethoscope', 'train', 'umbrella-beach', 'film', 'palette'],
};
// Voorstellen bij een nieuwe categorie: een tik vult de naam en het juiste icoon in
const VOORSTELLEN = {
  in: [['Loon', 'briefcase'], ['Verkoop', 'tags'], ['Kinderbijslag', 'children'], ['Huur', 'key'], ['Premie', 'medal'], ['Studiebeurs', 'graduation-cap']],
  uit: [['Wonen', 'house'], ['Energie', 'bolt'], ['Internet', 'wifi'], ['Huisdier', 'paw'], ['Reizen', 'plane'], ['Sport', 'dumbbell']],
};

/* ---------- datums (altijd lokale tijd, tekst als JJJJ-MM-DD) ---------- */
const twee = n => String(n).padStart(2, '0');
function vandaag() { const d = new Date(); return `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`; }
function schuifMaand(maand, n) {
  const [j, m] = maand.split('-').map(Number), t = j * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${twee(t % 12 + 1)}`;
}
// Dag 31 in een kortere maand wordt de laatste dag van die maand
function opDag(maand, dag) {
  const [j, m] = maand.split('-').map(Number);
  return `${maand}-${twee(Math.min(dag, new Date(j, m, 0).getDate()))}`;
}
function datumTekst(datum, opties) {
  const [j, m, d] = datum.split('-').map(Number);
  return new Date(j, m - 1, d || 1).toLocaleDateString('nl-BE', opties);
}
const maandNaam = m => datumTekst(m, { month: 'long' });
const schuifDag = (datum, n) => { const [j, m, d] = datum.split('-').map(Number), t = new Date(j, m - 1, d + n); return `${t.getFullYear()}-${twee(t.getMonth() + 1)}-${twee(t.getDate())}`; };
const dagenIn = m => { const [j, n] = m.split('-').map(Number); return new Date(j, n, 0).getDate(); };
// 0 = maandag ... 6 = zondag
const weekdag = datum => { const [j, m, d] = datum.split('-').map(Number); return (new Date(j, m - 1, d).getDay() + 6) % 7; };
const maandJaar = m => datumTekst(m, { month: 'long', year: 'numeric' });

/* ---------- bedragen ---------- */
const getal = new Intl.NumberFormat('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const kaal = c => getal.format(Math.abs(c) / 100);
const euro = c => (c < 0 ? '-\u00a0' : '') + '€\u00a0' + kaal(c);
// "1.234,56", "12,5" en "12.50" mogen. Geeft centen terug, of null als het geen geldig bedrag is.
function leesBedrag(tekst) {
  let s = tekst.replace(/[\s€]/g, '');
  if (s.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(s)) return null;
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [heel, deel = ''] = s.split('.'), centen = Number(heel) * 100 + Number((deel + '00').slice(0, 2));
  return centen > 0 && centen <= 999999999 ? centen : null;
}

/* ---------- alles wat bewaard is: Map van id naar record ---------- */
// verrichting: {soort:'in'|'uit', centen, cat, oms, datum, vast, dag, tot}
// eigen categorie: {type:'cat', soort, naam, icoon, weg}
let alles = new Map();
const SOORT = s => s === 'in' || s === 'uit';
function geldig(r) {
  if (!r || !SOORT(r.soort)) return false;
  if (r.type === 'cat') return typeof r.naam === 'string' && /^[a-z0-9-]{1,40}$/.test(r.icoon);
  return Number.isSafeInteger(r.centen) && r.centen > 0 && typeof r.cat === 'string' && typeof r.oms === 'string'
    && /^\d{4}-\d\d-\d\d$/.test(r.datum) && (!r.vast || (r.dag >= 1 && r.dag <= 31));
}
function categorie(soort, id) {
  const eigen = alles.get(id);
  return CATEGORIEEN[soort][id] || (eigen?.type === 'cat' ? [eigen.naam, eigen.icoon] : ['Andere', 'ellipsis']);
}
const eigenCategorieen = soort => [...alles].filter(([, r]) => r.type === 'cat' && r.soort === soort && !r.weg).sort((a, b) => a[1].naam.localeCompare(b[1].naam));

/* ---------- berekeningen ---------- */
// Een vast bedrag is 1 record met een startdatum en eventueel een laatste maand (tot).
function verrichtingenVan(maand) {
  const lijst = [];
  for (const [id, r] of alles) {
    if (r.type === 'cat') continue;
    const start = r.datum.slice(0, 7);
    if (!r.vast) { if (start === maand) lijst.push({ ...r, id }); }
    else if (start <= maand && (!r.tot || maand <= r.tot)) lijst.push({ ...r, id, start: r.datum, datum: opDag(maand, r.dag) });
  }
  return lijst;
}
const verrichtingenJaar = jaar => Array.from({ length: 12 }, (_, i) => verrichtingenVan(`${jaar}-${twee(i + 1)}`)).flat();
const som = (lijst, soort) => lijst.reduce((t, r) => t + (r.soort === soort ? r.centen : 0), 0);

// Een vast bedrag wijzigen of schrappen. nieuw = null betekent verwijderen.
// Geeft de stappen terug als [{id, van, naar}]; omgekeerd uitvoeren is "ongedaan maken".
const nieuwId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function stappenVast(r, nieuw, bereik) {
  const oud = alles.get(r.id), maand = r.datum.slice(0, 7), start = oud.datum.slice(0, 7), stappen = [];
  const stopNa = m => (m >= start ? { ...oud, tot: m } : null);
  const houdEinde = n => { n.tot = oud.tot && oud.tot >= n.datum.slice(0, 7) ? oud.tot : null; };
  if (bereik === 'alle') {
    if (nieuw?.vast) {
      if (nieuw.datum.slice(0, 7) === maand) nieuw = { ...nieuw, datum: opDag(start, nieuw.dag) };
      houdEinde(nieuw);
    }
    return [{ id: r.id, van: oud, naar: nieuw }];
  }
  if (bereik === 'vanaf') {
    let einde = schuifMaand(maand, -1);
    if (nieuw) {
      const voor = schuifMaand(nieuw.datum.slice(0, 7), -1);
      if (voor < einde) einde = voor;
      if (nieuw.vast) houdEinde(nieuw);
    }
    stappen.push({ id: r.id, van: oud, naar: stopNa(einde) });
    if (nieuw) stappen.push({ id: nieuwId(), van: null, naar: nieuw });
    return stappen;
  }
  // alleen deze maand: de reeks splitsen rond deze maand
  stappen.push({ id: r.id, van: oud, naar: stopNa(schuifMaand(maand, -1)) });
  const volgende = schuifMaand(maand, 1);
  if (!oud.tot || oud.tot >= volgende) stappen.push({ id: nieuwId(), van: null, naar: { ...oud, datum: opDag(volgende, oud.dag) } });
  if (nieuw) { const { dag, tot, ...rest } = nieuw; stappen.push({ id: nieuwId(), van: null, naar: { ...rest, vast: false } }); }
  return stappen;
}

// Wat al eerder ingevuld werd voor deze soort (en categorie), nieuwste eerst en elke omschrijving 1 keer
function eerder(soort, cat, aantal) {
  const gezien = new Set();
  return [...alles.values()].filter(r => r.type !== 'cat' && r.soort === soort && r.oms && (!cat || r.cat === cat))
    .sort((a, b) => b.datum.localeCompare(a.datum)).filter(r => !gezien.has(r.oms) && gezien.add(r.oms)).slice(0, aantal);
}

/* ---------- opslag ----------
   Op een eigen website (PWA): in de browser van het toestel, met localStorage.
   In Claude: in de private database van wie aangemeld is. */
const SLEUTEL = 'centje';
let opslag = null, echteOpslag = null, klaar = false;
const inClaude = !!window.claude?.use;

function lokaleOpslag(start, bewaar, bijWijziging) {
  let map = new Map(start);
  return {
    inhoud: () => map,
    async schrijf(id, record) {
      const n = new Map(map);
      record ? n.set(id, record) : n.delete(id);
      bewaar?.(n); // gooit een fout als de opslag vol is, dan blijft alles zoals het was
      map = n;
      bijWijziging(this);
    },
  };
}
function openToestel(bijWijziging) {
  let start = [];
  try { start = JSON.parse(localStorage.getItem(SLEUTEL) || '[]').filter(e => geldig(e[1])); } catch { /* geen of onleesbare opslag */ }
  navigator.storage?.persist?.().catch(() => {});
  return lokaleOpslag(start, m => localStorage.setItem(SLEUTEL, JSON.stringify([...m])), bijWijziging);
}
async function openClaude(bijWijziging, bijFout) {
  const [db, gebruiker] = await Promise.all([claude.use('db'), claude.use('user')]), id = await gebruiker?.id();
  if (!db || !id) return bijFout('Je gegevens zijn hier niet bereikbaar. Open de pagina terwijl je bij Claude aangemeld bent.');
  const verzameling = db.collection('data/users/' + id);
  let map = new Map();
  const o = { inhoud: () => map, schrijf: (k, r) => (r ? verzameling.doc(k).set(r) : verzameling.doc(k).delete()) };
  verzameling.onSnapshot(s => {
    map = new Map(s.docs.map(d => [d.id, d.data()]).filter(e => geldig(e[1])));
    bijWijziging(o, !s.metadata.fromCache);
  }, () => bijFout('De verbinding met je gegevens is weg. Herlaad de pagina.'));
  return o;
}

/* ---------- voorbeeld: staat apart en wordt nooit bewaard ---------- */
function voorbeeld() {
  const lijst = [], start = schuifMaand(vandaag().slice(0, 7), -5);
  const zet = (soort, cat, oms, bedrag, datum, vast = false) => lijst.push(['v' + twee(lijst.length), { soort, cat, oms, centen: Math.round(bedrag * 100), datum, vast, ...(vast ? { dag: Number(datum.slice(8)), tot: null } : {}) }]);
  lijst.push(['vcat', { type: 'cat', soort: 'uit', naam: 'Huisdier', icoon: 'paw', weg: false }]);
  zet('in', 'uitkering', '', 1650, start + '-04', true);
  zet('uit', 'sparen', 'Spaarrekening', 150, start + '-05', true);
  zet('uit', 'vervoer', 'Treinabonnement', 49, start + '-01', true);
  for (let i = 0; i < 6; i++) {
    const m = schuifMaand(start, i), d = n => m + '-' + twee(n);
    zet('uit', 'boodschappen', 'Supermarkt', 92.35 + i * 3.1, d(6)); zet('uit', 'boodschappen', 'Supermarkt', 104.8 - i * 2.45, d(13)); zet('uit', 'boodschappen', 'Bakker', 16.4, d(16)); zet('uit', 'boodschappen', 'Supermarkt', 88.6 + i * 2, d(21));
    zet('uit', 'horeca', 'Lunch met vriendin', 27.5 + i, d(11));
    zet('uit', 'verzorging', i % 2 ? 'Kapper' : 'Make-up', i % 2 ? 58 : 34.95, d(18));
    zet('uit', 'vcat', 'Kattenvoer', 31.2, d(9));
    if (i % 2) zet('uit', 'gezondheid', 'Apotheek', 18.75, d(12));
    if (i === 2) zet('uit', 'shoppen', 'Winterjas', 129.95, d(20));
    if (i === 4) { zet('uit', 'shoppen', 'Nieuwe laptop', 899, d(24)); zet('in', 'cadeau', 'Verjaardag', 100, d(17)); }
    if (i === 5) { zet('uit', 'shoppen', 'Kerstcadeaus', 142.5, d(19)); zet('uit', 'vrijetijd', 'Concert', 64, d(20)); zet('in', 'terugbetaling', 'Tandarts', 38.2, d(15)); }
  }
  return lijst;
}
