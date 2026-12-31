/* =====================================================
   PDF: maakt het overzicht als pdf, zonder externe bibliotheek en ook offline.
   Een pdf is een tekstbestand met genummerde objecten; de letters (Helvetica) zitten in elke pdf-lezer.
   ===================================================== */
const PDF_BREEDTE = (() => { // breedte van elk teken in duizendsten, voor netjes uitlijnen
  const cijfers = Array(10).fill(556);
  const gewoon = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, ...cijfers, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const vet = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, ...cijfers, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  return { gewoon, vet };
})();

function maakPdf({ titel, inkomsten, uitgaven, verdeling, maanden, bedragen }) {
  const B = 595, H = 842, L = 40, R = B - 40, paginas = [];
  let uit, y;
  const kleur = { wijn: '.29 .071 .188', framboos: '.71 .188 .373', roos: '.89 .561 .682', blos: '.969 .851 .89', poeder: '.992 .953 .965', wit: '1 1 1', zacht: '.42 .263 .345' };
  // Tekens die de pdf-letters niet kennen (zoals emoji) vallen weg
  const schoon = s => [...String(s).normalize('NFC').replace(/\u00a0/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')].filter(c => c === '€' || (c >= ' ' && c <= '~') || (c >= '\u00a1' && c <= '\u00ff')).join('');
  const basis = c => c.normalize('NFD')[0]; // e met accent is even breed als e
  const breed = (s, maat, vet) => [...schoon(s)].reduce((t, c) => t + ((vet ? PDF_BREEDTE.vet : PDF_BREEDTE.gewoon)[(c === '€' ? 48 : basis(c).charCodeAt(0)) - 32] ?? 556), 0) * maat / 1000;
  const kort = (s, maat, max) => { s = schoon(s); if (breed(s, maat) <= max) return s; while (s && breed(s + '...', maat) > max) s = s.slice(0, -1); return s.trimEnd() + '...'; };
  const teken = s => schoon(s).replace(/€/g, '\x80').replace(/[\\()]/g, '\\$&');
  const n = v => +v.toFixed(2);
  const vlak = (x, b, w, h, k) => uit.push(`${kleur[k]} rg ${n(x)} ${n(H - b - h)} ${n(w)} ${n(h)} re f`);
  const tekst = (s, x, b, { maat = 10, vet = false, k = 'wijn', uitlijnen = 'l' } = {}) => {
    const w = breed(s, maat, vet), px = uitlijnen === 'r' ? x - w : uitlijnen === 'm' ? x - w / 2 : x;
    uit.push(`BT /${vet ? 'V' : 'G'} ${maat} Tf ${kleur[k]} rg ${n(px)} ${n(H - b)} Td (${teken(s)}) Tj ET`);
  };
  const logo = (x, b, maat) => {
    const s = maat / 200, p = (a, c) => `${n(x + a * s)} ${n(H - b - c * s)}`, graden = Math.PI / 180, stap = 45 * graden, k = 4 / 3 * Math.tan(stap / 4) * 75;
    let d = `${p(153.033, 46.967)} m `;
    for (let i = 0, h = -45 * graden; i < 6; i++, h -= stap) { // de boog in zes stukken
      const e = h - stap, a = t => [100 + 75 * Math.cos(t), 100 + 75 * Math.sin(t)], [x1, y1] = a(h), [x2, y2] = a(e);
      d += `${p(x1 + k * Math.sin(h), y1 - k * Math.cos(h))} ${p(x2 - k * Math.sin(e), y2 + k * Math.cos(e))} ${p(x2, y2)} c `;
    }
    uit.push(`${kleur.wijn} RG ${n(30 * s)} w 1 J ${d}S`);
    const c = [[118, 136], [96, 120, 80, 108, 80, 90], [80, 77, 90, 69, 101, 69], [109, 69, 115, 73, 118, 80], [121, 73, 127, 69, 135, 69], [146, 69, 156, 77, 156, 90], [156, 108, 140, 120, 118, 136]];
    uit.push(`${kleur.wit} rg ${p(...c[0])} m ` + c.slice(1).map(q => `${p(q[0], q[1])} ${p(q[2], q[3])} ${p(q[4], q[5])} c`).join(' ') + ' f');
  };
  const pagina = () => {
    uit = []; paginas.push(uit);
    vlak(0, 0, B, 74, 'roos'); logo(L - 4, 15, 44);
    tekst('Centje', L + 48, 45, { maat: 22, vet: true }); tekst(titel, R, 44, { maat: 16, vet: true, uitlijnen: 'r' });
    y = 100;
  };
  const plaats = h => { if (y + h > H - 50) pagina(); };
  const kop = (t, kolommen, rij = 20) => { plaats(44 + rij); y += 8; tekst(t, L, y + 12, { maat: 14, vet: true }); y += 24; koppen(kolommen); };
  const koppen = kolommen => { vlak(L, y, R - L, 20, 'blos'); kolommen.forEach(([s, x, u]) => tekst(s, x, y + 14, { maat: 9, vet: true, uitlijnen: u })); y += 20; };
  const rij = (i, cellen, kolommen) => {
    if (y + 20 > H - 50) { pagina(); koppen(kolommen); }
    if (i % 2) vlak(L, y, R - L, 20, 'poeder');
    cellen(); y += 20;
  };

  pagina();
  const saldo = inkomsten - uitgaven, w = (R - L - 20) / 3;
  [['Inkomsten', inkomsten], ['Uitgaven', uitgaven], [saldo < 0 ? 'Tekort' : 'Nog over', saldo]].forEach(([s, c], i) => {
    const x = L + i * (w + 10);
    vlak(x, y, w, 52, i === 2 ? 'wijn' : 'blos');
    tekst(s, x + w / 2, y + 19, { uitlijnen: 'm', k: i === 2 ? 'wit' : 'zacht' }); tekst(euro(c), x + w / 2, y + 40, { maat: 16, vet: true, uitlijnen: 'm', k: i === 2 ? 'wit' : 'wijn' });
  });
  y += 62;

  if (maanden) {
    const k = [['Maand', L + 8, 'l'], ['Inkomsten', 290, 'r'], ['Uitgaven', 420, 'r'], ['Saldo', R - 8, 'r']];
    kop('Maand per maand', k);
    maanden.forEach((m, i) => rij(i, () => { tekst(m.naam, L + 8, y + 14); tekst(euro(m.i), 290, y + 14, { uitlijnen: 'r' }); tekst(euro(m.u), 420, y + 14, { uitlijnen: 'r' }); tekst(euro(m.i - m.u), R - 8, y + 14, { uitlijnen: 'r', vet: true }); }, k));
  }
  if (verdeling.length) {
    const k = [['Categorie', L + 8, 'l'], ['Bedrag', R - 60, 'r'], ['Deel', R - 8, 'r']], max = verdeling[0].centen;
    kop('Verdeling uitgaven', k);
    verdeling.forEach((v, i) => rij(i, () => {
      tekst(kort(v.naam, 10, 150), L + 8, y + 14); vlak(210, y + 7, 200, 6, 'blos'); vlak(210, y + 7, Math.max(1, v.centen / max * 200), 6, 'framboos');
      tekst(euro(v.centen), R - 60, y + 14, { uitlijnen: 'r' }); tekst(v.deel, R - 8, y + 14, { uitlijnen: 'r' });
    }, k));
  }
  if (bedragen.length) {
    const k = [['Datum', L + 8, 'l'], ['Omschrijving', 110, 'l'], ['Categorie', 320, 'l'], ['Bedrag', R - 8, 'r']];
    kop('Alle bedragen', k);
    bedragen.forEach((b, i) => rij(i, () => {
      tekst(b.datum, L + 8, y + 14); tekst(kort(b.oms, 10, 200), 110, y + 14); tekst(kort(b.cat, 10, 130), 320, y + 14);
      tekst((b.soort === 'in' ? '+ ' : '- ') + euro(b.centen), R - 8, y + 14, { uitlijnen: 'r', vet: b.soort === 'in', k: b.soort === 'in' ? 'framboos' : 'wijn' });
    }, k));
  }
  const datum = datumTekst(vandaag(), { day: 'numeric', month: 'long', year: 'numeric' });
  paginas.forEach((p, i) => { uit = p; tekst('Gemaakt op ' + datum, L, H - 24, { maat: 9, k: 'zacht' }); tekst(`Pagina ${i + 1} van ${paginas.length}`, R, H - 24, { maat: 9, k: 'zacht', uitlijnen: 'r' }); });

  // Het bestand zelf: 1 catalogus, 2 paginalijst, 3 en 4 letters, 5 info, daarna per pagina 2 objecten
  const font = f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`;
  const objecten = ['<< /Type /Catalog /Pages 2 0 R /Lang (nl-BE) >>', `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`, font('Helvetica'), font('Helvetica-Bold'), `<< /Title (${teken('Centje ' + titel)}) /Producer (Centje) >>`];
  paginas.forEach((p, i) => {
    const inhoud = p.join('\n');
    objecten.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${B} ${H}] /Resources << /Font << /G 3 0 R /V 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, `<< /Length ${inhoud.length} >>\nstream\n${inhoud}\nendstream`);
  });
  let bestand = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const plekken = objecten.map((o, i) => { const p = bestand.length; bestand += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const start = bestand.length;
  bestand += `xref\n0 ${objecten.length + 1}\n0000000000 65535 f \n${plekken.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objecten.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Blob([Uint8Array.from(bestand, c => c.charCodeAt(0))], { type: 'application/pdf' });
}
