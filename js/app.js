/* =====================================================
   SCHERM: alles tekenen en alle knoppen.
   ===================================================== */
const $ = id => document.getElementById(id);
// Tekst van de gebruiker wordt altijd ontsnapt voor hij in de HTML komt
const veilig = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const icoon = naam => `<i class="fa-solid fa-${naam}"></i>`;
const hoofdletter = s => s[0].toUpperCase() + s.slice(1);

let weergave = 'maand', maand = vandaag().slice(0, 7); // wat het overzicht toont
const tab = { maand: 0, jaar: 0 };                    // welk tabblad open staat, per weergave
let scherm = 'overzicht', soort = 'uit', bewerk = null, downloads = null;

/* ---------- schermen wisselen (de terugknop van de browser werkt mee) ---------- */
function toon(naam) {
  scherm = naam;
  for (const s of ['overzicht', 'invoer', 'categorie']) $('s-' + s).hidden = s !== naam;
  if (naam !== 'overzicht') { $('toast').hidden = true; $('s-' + naam).scrollTop = 0; }
  if ($('blad').open) sluitBlad();
  const h = naam === 'invoer' ? (soort === 'in' ? 'inkomsten' : 'uitgaven') : naam;
  if (location.hash.slice(1) !== h && !(naam === 'overzicht' && !location.hash)) location.hash = h;
}
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (h === 'inkomsten' || h === 'uitgaven') {
    const s = h === 'inkomsten' ? 'in' : 'uit';
    if (scherm === 'categorie' && soort === s) toon('invoer');
    else if (scherm !== 'invoer' || soort !== s) openInvoer(null, s);
  } else if (h === 'categorie') { if (scherm !== 'categorie') openCategorie(); }
  else if (scherm !== 'overzicht') toon('overzicht');
});
document.querySelectorAll('.terug').forEach(k => { k.onclick = () => { document.activeElement?.blur(); toon(scherm === 'categorie' ? 'invoer' : 'overzicht'); }; });

/* ---------- overzicht ---------- */
const periode = () => (weergave === 'jaar' ? verrichtingenJaar(maand.slice(0, 4)) : verrichtingenVan(maand));
const periodeNaam = () => (weergave === 'jaar' ? maand.slice(0, 4) : hoofdletter(maandJaar(maand)));
const procent = d => `${d > 0 && d < 1 ? '< 1' : Math.round(d)} %`;
function verdeel(lijst) { // uitgaven per categorie, grootste eerst
  const per = {}, totaal = som(lijst, 'uit');
  for (const r of lijst) if (r.soort === 'uit') per[r.cat] = (per[r.cat] || 0) + r.centen;
  return Object.entries(per).sort((a, b) => b[1] - a[1]).map(([id, centen]) => { const [naam, ic] = categorie('uit', id); return { id, naam, ic, centen, deel: procent(centen / totaal * 100) }; });
}
const maandenVan = jaar => Array.from({ length: 12 }, (_, i) => { const k = `${jaar}-${twee(i + 1)}`, l = verrichtingenVan(k); return { k, i: som(l, 'in'), u: som(l, 'uit') }; });

function teken() {
  const jaar = weergave === 'jaar', lijst = periode(), inkomsten = som(lijst, 'in'), uitgaven = som(lijst, 'uit'), saldo = inkomsten - uitgaven;
  $('titel').textContent = periodeNaam();
  $('periodeWissel').dataset.stand = jaar ? 1 : 0;
  $('vMaand').setAttribute('aria-pressed', !jaar); $('vJaar').setAttribute('aria-pressed', jaar);
  $('vorige').setAttribute('aria-label', jaar ? 'Vorig jaar' : 'Vorige maand'); $('volgende').setAttribute('aria-label', jaar ? 'Volgend jaar' : 'Volgende maand');
  $('plusUit').disabled = $('plusIn').disabled = $('bewaar').disabled = !magBewaren();

  const bedrag = euro(saldo), deel = inkomsten ? uitgaven / inkomsten * 100 : uitgaven ? 100 : 0;
  $('saldoNaam').textContent = saldo < 0 ? 'Tekort' : 'Nog over';
  $('saldo').textContent = bedrag;
  $('saldo').style.setProperty('--maat', bedrag.length <= 8 ? 11.8 : bedrag.length <= 10 ? 10 : bedrag.length <= 12 ? 8.8 : 7.6);
  $('ringDeel').style.strokeDasharray = `${Math.min(deel, 100)} 200`;
  $('ringDeel').style.opacity = deel ? 1 : 0;
  $('ringUitleg').textContent = inkomsten ? `${procent(deel)} uitgegeven` : '';
  for (const [s, c, naam] of [['In', inkomsten, 'Inkomsten'], ['Uit', uitgaven, 'Uitgaven']]) { $('som' + s).textContent = euro(c); $('toon' + s).setAttribute('aria-label', `${naam} ${euro(c)}, toon alles`); }
  extraCijfers(lijst, saldo, uitgaven, jaar).forEach(([naam, waarde], i) => { $(`info${i + 1}Naam`).textContent = naam; $('info' + (i + 1)).textContent = waarde; });

  $('tab0').textContent = jaar ? 'Maanden' : 'Verdeling'; $('tab1').textContent = jaar ? 'Verdeling' : 'Kalender';
  $('tabs').dataset.stand = tab[weergave];
  $('tab0').setAttribute('aria-pressed', !tab[weergave]); $('tab1').setAttribute('aria-pressed', !!tab[weergave]);
  $('paneel').innerHTML = !klaar && !opslag ? '<p class="noot">Laden</p>' : jaar === !tab[weergave] ? (jaar ? maandenHTML() : kalenderHTML()) : verdelingHTML(lijst, jaar);

  if ($('blad').open) vulBlad();
  if (scherm !== 'overzicht') { tekenKeuzes(gekozen('cat')); tekenEerder(); }
  if (scherm === 'categorie') tekenEigen();
}
// Twee cijfers naast de ring die passen bij de periode
function extraCijfers(lijst, saldo, uitgaven, jaar) {
  const nu = vandaag(), gespaard = lijst.reduce((t, r) => t + (r.soort === 'uit' && r.cat === 'sparen' ? r.centen : 0), 0);
  if (jaar) {
    const n = maandenVan(maand.slice(0, 4)).filter(m => m.i || m.u).length;
    return [['Per maand', euro(n ? Math.round(uitgaven / n) : 0)], ['Gespaard', euro(gespaard)]];
  }
  if (maand === nu.slice(0, 7)) {
    const dagen = dagenIn(maand) - Number(nu.slice(8)) + 1;
    return [['Nog per dag', euro(saldo > 0 ? Math.floor(saldo / dagen) : 0)], ['Gepland', euro(lijst.reduce((t, r) => t + (r.soort === 'uit' && r.datum > nu ? r.centen : 0), 0))]];
  }
  return [['Per dag', euro(Math.round(uitgaven / dagenIn(maand)))], ['Gespaard', euro(gespaard)]];
}
// Vier weetjes onder de verdeling, ze vullen de rest van het kader
function kortHTML(lijst, jaar) {
  const uit = lijst.filter(r => r.soort === 'uit'), totaal = som(uit, 'uit'), dag = d => datumTekst(d, { day: 'numeric', month: 'long' }), tegels = [];
  if (jaar) {
    const m = maandenVan(maand.slice(0, 4)).filter(x => x.i || x.u), duur = m.reduce((a, b) => (b.u > a.u ? b : a)), beste = m.reduce((a, b) => (b.i - b.u > a.i - a.u ? b : a));
    tegels.push(['Duurste maand', euro(duur.u), hoofdletter(maandNaam(duur.k))], ['Beste maand', euro(beste.i - beste.u), hoofdletter(maandNaam(beste.k))]);
  } else {
    const vorige = schuifMaand(maand, -1), verschil = totaal - som(verrichtingenVan(vorige), 'uit'), per = {};
    for (const r of uit) per[r.datum] = (per[r.datum] || 0) + r.centen;
    const duur = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
    tegels.push(verschil === totaal ? ['Gemiddelde uitgave', euro(Math.round(totaal / uit.length)), uit.length === 1 ? '1 uitgave' : uit.length + ' uitgaven'] : [`Tegenover ${maandNaam(vorige)}`, euro(Math.abs(verschil)), verschil > 0 ? 'meer uitgegeven' : verschil ? 'minder uitgegeven' : 'evenveel'], ['Duurste dag', euro(duur[1]), dag(duur[0])]);
  }
  const groot = uit.reduce((a, b) => (b.centen > a.centen ? b : a)), vast = uit.filter(r => r.vast);
  tegels.push(['Grootste uitgave', euro(groot.centen), groot.oms || categorie('uit', groot.cat)[0]], ['Elke maand vast', euro(som(vast, 'uit')), vast.length ? `${Math.round(som(vast, 'uit') / totaal * 100)} % van je uitgaven` : 'niets ingesteld']);
  return `<div class="kort">${tegels.map(([naam, bedrag, onder]) => `<div class="weetje"><span>${veilig(naam)}</span><strong>${bedrag}</strong><small>${veilig(onder)}</small></div>`).join('')}</div>`;
}
// Nog geen uitgaven: meteen kunnen beginnen in plaats van een leeg kader
function beginHTML(jaar) {
  const helemaalLeeg = opslag === echteOpslag && ![...alles.values()].some(r => r.type !== 'cat');
  const lijst = [...Object.entries(CATEGORIEEN.uit), ...eigenCategorieen('uit').map(([id, r]) => [id, [r.naam, r.icoon]])].slice(0, 9);
  return `<div class="begin"><p class="noot">${helemaalLeeg && inBrowser ? 'Zet Centje eerst op je beginscherm via de deelknop van Safari. Wat je hier invult, gaat niet mee.' : `Nog geen uitgaven in ${jaar ? maand.slice(0, 4) : maandJaar(maand)}. Waaraan gaf je iets uit?`}</p>
    <div class="keuzes" data-kolommen="${kolommen(lijst.length)}">${lijst.map(([id, [naam, ic]]) => `<button type="button" class="tegel" data-nieuw="${veilig(id)}" ${magBewaren() ? '' : 'disabled'}>${icoon(ic)}${veilig(naam)}</button>`).join('')}</div>
    ${helemaalLeeg ? '<button type="button" class="knop licht" data-demo>Bekijk het voorbeeld</button>' : ''}</div>`;
}
const kolommen = n => (n <= 4 ? 2 : n % 4 === 0 ? 4 : 3); // zodat er zo weinig mogelijk gaten zijn, de laatste tegel vult de rest
function verdelingHTML(lijst, jaar) {
  const rijen = verdeel(lijst);
  if (!rijen.length) return beginHTML(jaar);
  return '<div class="verdeling">' + rijen.map(v => `<button type="button" class="regel" data-cat="${veilig(v.id)}"><span class="vak">${icoon(v.ic)}</span><span><b>${veilig(v.naam)}</b><span class="staaf"><i style="width:${Math.max(3, v.centen / rijen[0].centen * 100)}%"></i></span></span><span class="geld">${euro(v.centen)}<small>${v.deel}</small></span></button>`).join('') + '</div>' + kortHTML(lijst, jaar);
}
function maandenHTML() {
  const m = maandenVan(maand.slice(0, 4)), max = Math.max(1, ...m.flatMap(x => [x.i, x.u]));
  const staaf = (c, t) => `<span><i style="width:${c ? Math.max(4, c / max * 100) : 0}%"></i><em>${t} ${kaal(c)}</em></span>`;
  return '<div class="maanden">' + m.map(x => `<button type="button" class="regel ${x.i || x.u ? '' : 'nul'}" data-maand="${x.k}" aria-label="${maandJaar(x.k)}: inkomsten ${euro(x.i)}, uitgaven ${euro(x.u)}, saldo ${euro(x.i - x.u)}"><b>${datumTekst(x.k, { month: 'short' }).replace('.', '')}</b>${x.i || x.u ? `<span class="duo">${staaf(x.i, '+')}${staaf(x.u, '-')}</span>` : '<small>Niets ingevuld</small>'}<span class="geld">${euro(x.i - x.u)}</span></button>`).join('') + '</div>';
}
// Volledige weken: de dagen van de vorige en de volgende maand vullen het rooster op
function kalenderHTML() {
  const nu = vandaag(), per = {}, eerste = maand + '-01', begin = schuifDag(eerste, -weekdag(eerste)), laatste = opDag(maand, 31), einde = schuifDag(laatste, 6 - weekdag(laatste));
  for (const m of [schuifMaand(maand, -1), maand, schuifMaand(maand, 1)]) for (const r of verrichtingenVan(m)) (per[r.datum] ||= { in: 0, uit: 0 })[r.soort] += r.centen;
  let cellen = '';
  for (let d = begin; d <= einde; d = schuifDag(d, 1)) {
    const p = per[d], label = `${datumTekst(d, { weekday: 'long', day: 'numeric', month: 'long' })}${p?.in ? ', inkomsten ' + euro(p.in) : ''}${p?.uit ? ', uitgaven ' + euro(p.uit) : ''}`;
    cellen += `<button type="button" class="dag-cel ${d.slice(0, 7) === maand ? '' : 'ander'} ${p ? 'vol' : ''} ${d === nu ? 'nu' : ''}" data-dag="${d}" aria-label="${label}">${Number(d.slice(8))}<span class="stippen">${p?.in ? '<i class="in"></i>' : ''}${p?.uit ? '<i></i>' : ''}</span></button>`;
  }
  return `<div class="kalender">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(d => `<span class="wd">${d}</span>`).join('')}${cellen}</div>`;
}
// In het jaaroverzicht meteen naar de laatste maand waarin iets ingevuld is
function naarBegin() {
  const gevuld = weergave === 'jaar' && !tab.jaar ? [...$('paneel').querySelectorAll('.regel:not(.nul)')].pop() : null;
  $('paneel').scrollTop = gevuld ? gevuld.offsetTop + gevuld.offsetHeight - $('paneel').offsetTop - $('paneel').clientHeight + 10 : 0;
}
const blader = n => { maand = schuifMaand(maand, weergave === 'jaar' ? n * 12 : n); teken(); naarBegin(); };
$('vorige').onclick = () => blader(-1);
$('volgende').onclick = () => blader(1);
function zetWeergave(w) { weergave = w; if (scherm !== 'overzicht') toon('overzicht'); teken(); naarBegin(); }
$('vMaand').onclick = () => zetWeergave('maand');
$('vJaar').onclick = () => zetWeergave('jaar');
[0, 1].forEach(i => { $('tab' + i).onclick = () => { tab[weergave] = i; teken(); naarBegin(); }; });
$('paneel').onclick = e => {
  const k = e.target.closest('button');
  if (!k) return;
  if (k.dataset.maand) { maand = k.dataset.maand; zetWeergave('maand'); }
  else if (k.dataset.dag) openDag(k.dataset.dag);
  else if (k.dataset.cat) openVerdeling(k.dataset.cat);
  else if (k.dataset.nieuw) openInvoer(null, 'uit', { cat: k.dataset.nieuw });
  else if ('demo' in k.dataset) startVoorbeeld();
};
// Home: altijd terug naar de verdeling van deze maand
$('home').onclick = () => { maand = vandaag().slice(0, 7); tab.maand = 0; document.activeElement?.blur(); zetWeergave('maand'); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) teken(); });

/* ---------- pop-up met de details ---------- */
let bladInhoud = null; // functie die de inhoud opnieuw berekent, zodat de pop-up altijd klopt
const nieuwsteEerst = l => l.sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id));
function regelHTML(r, metDatum, metCat) {
  const [naam, ic] = categorie(r.soort, r.cat), nu = vandaag();
  const onder = [metDatum && datumTekst(r.datum, { weekday: 'short', day: 'numeric', month: 'long' }).replace('.', ''), metCat && r.oms && naam, r.vast && 'elke maand', r.datum > nu && 'gepland'].filter(Boolean).join(', ');
  return `<button type="button" class="regel" data-id="${veilig(r.id)}" data-maand="${r.datum.slice(0, 7)}"><span class="vak ${r.soort}">${icoon(ic)}</span><span><b>${veilig(r.oms || naam)}</b>${onder ? `<small>${veilig(onder)}</small>` : ''}</span><span class="geld ${r.soort}">${r.soort === 'in' ? '+' : '-'} ${kaal(r.centen)}</span></button>`;
}
function vulBlad() {
  const b = bladInhoud();
  $('bladIcoon').className = 'vak ' + (b.kleur || ''); $('bladIcoon').innerHTML = icoon(b.icoon);
  $('bladTitel').textContent = b.titel; $('bladOnder').textContent = b.onder; $('bladTotaal').textContent = b.totaal;
  $('bladLijst').innerHTML = b.rijen.join('') || `<p>${b.leeg}</p>`;
  $('bladVoet').innerHTML = b.knoppen.map(k => `<div class="col"><button type="button" class="knop ${k.soort === 'in' ? 'framboos' : 'wijn'}" data-soort="${k.soort}">${icoon(k.soort === 'in' || k.tekst === 'Toevoegen' ? 'plus' : 'minus')}${k.tekst}</button></div>`).join('');
  $('bladVoet').querySelectorAll('button').forEach((k, i) => { k.disabled = !magBewaren(); k.onclick = () => openInvoer(null, b.knoppen[i].soort, b.knoppen[i].vooraf); });
}
function openBlad(inhoud) {
  bladInhoud = inhoud; vulBlad();
  $('blad').style.transform = '';
  if (!$('blad').open) $('blad').showModal();
  $('bladTitel').focus({ preventScroll: true }); $('bladLijst').scrollTop = 0;
}
const sluitBlad = () => $('blad').close();
function openVerdeling(id) {
  openBlad(() => {
    const lijst = periode(), v = verdeel(lijst).find(x => x.id === id), [naam, ic] = categorie('uit', id);
    return { icoon: ic, titel: naam, onder: `${periodeNaam()}${v ? ', ' + v.deel : ''}`, totaal: euro(v?.centen || 0), leeg: 'Geen uitgaven meer in deze categorie.',
      rijen: nieuwsteEerst(lijst.filter(r => r.soort === 'uit' && r.cat === id)).map(r => regelHTML(r, true)), knoppen: [{ soort: 'uit', tekst: 'Toevoegen', vooraf: { cat: id } }] };
  });
}
function openSoort(s) {
  openBlad(() => {
    const lijst = periode().filter(r => r.soort === s), naam = s === 'in' ? 'Inkomsten' : 'Uitgaven';
    return { icoon: s === 'in' ? 'plus' : 'minus', kleur: s, titel: naam, onder: periodeNaam(), totaal: euro(som(lijst, s)), leeg: `Nog geen ${naam.toLowerCase()}.`,
      rijen: nieuwsteEerst(lijst).map(r => regelHTML(r, true, true)), knoppen: [{ soort: s, tekst: 'Toevoegen' }] };
  });
}
function openDag(dag) {
  openBlad(() => {
    const lijst = verrichtingenVan(dag.slice(0, 7)).filter(r => r.datum === dag);
    return { icoon: 'calendar-day', titel: hoofdletter(datumTekst(dag, { weekday: 'long' })), onder: datumTekst(dag, { day: 'numeric', month: 'long', year: 'numeric' }), totaal: lijst.length ? euro(som(lijst, 'in') - som(lijst, 'uit')) : '', leeg: 'Niets op deze dag.',
      rijen: nieuwsteEerst(lijst).map(r => regelHTML(r, false, true)), knoppen: [{ soort: 'uit', tekst: 'Uitgaven', vooraf: { datum: dag } }, { soort: 'in', tekst: 'Inkomsten', vooraf: { datum: dag } }] };
  });
}
$('toonIn').onclick = () => openSoort('in');
$('toonUit').onclick = () => openSoort('uit');
$('bladDicht').onclick = sluitBlad;
$('bladLijst').onclick = e => { const k = e.target.closest('.regel'), r = k && verrichtingenVan(k.dataset.maand).find(x => x.id === k.dataset.id); if (r) openInvoer(r); };
document.querySelectorAll('dialog').forEach(d => { d.onclick = e => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close(); }; });
{ // de pop-up met de vinger naar beneden vegen om te sluiten
  const kop = $('bladKop'), blad = $('blad'); let begin = null;
  kop.onpointerdown = e => { if (!e.target.closest('button')) { begin = e.clientY; kop.setPointerCapture(e.pointerId); } };
  kop.onpointermove = e => { if (begin !== null) blad.style.transform = `translateY(${Math.max(0, e.clientY - begin)}px)`; };
  kop.onpointerup = kop.onpointercancel = e => { if (begin === null) return; const weg = e.type === 'pointerup' && e.clientY - begin > 90; begin = null; blad.style.transform = ''; if (weg) sluitBlad(); };
}

/* ---------- inkomsten of uitgaven invullen ---------- */
const gekozen = naam => document.querySelector(`input[name=${naam}]:checked`)?.value;
const nieuweDatum = () => { const nu = vandaag(); return weergave === 'maand' && maand !== nu.slice(0, 7) ? maand + '-01' : nu; };
const tegel = (naam, waarde, tekst, ic, aan, label) => `<input type="radio" class="btn-check" name="${naam}" id="${naam}-${veilig(waarde)}" value="${veilig(waarde)}" ${aan ? 'checked' : ''}><label class="tegel" for="${naam}-${veilig(waarde)}" ${label ? `aria-label="${veilig(label)}"` : ''}>${icoon(ic)}${veilig(tekst)}</label>`;
function tekenKeuzes(keuze) {
  const lijst = [...Object.entries(CATEGORIEEN[soort]), ...eigenCategorieen(soort).map(([id, r]) => [id, [r.naam, r.icoon]])];
  // een geschrapte eigen categorie blijft kiesbaar bij wat er al mee bewaard is
  if (bewerk && bewerk.soort === soort && !lijst.some(([id]) => id === bewerk.cat)) lijst.push([bewerk.cat, categorie(soort, bewerk.cat)]);
  $('keuzes').dataset.kolommen = kolommen(lijst.length + 1);
  $('keuzes').innerHTML = lijst.map(([id, [naam, ic]]) => tegel('cat', id, naam, ic, id === keuze)).join('') + `<button type="button" class="tegel nieuw ${lijst.length > 3 && lijst.length % 3 === 0 && kolommen(lijst.length + 1) === 3 ? 'alleen' : ''}" id="nieuweCat">${icoon('plus')}Nieuwe</button>`;
  $('nieuweCat').onclick = openCategorie;
}
// Omschrijvingen die al eerder gebruikt zijn: een tik vult ze in, en ook de rest als dat nog leeg is
function tekenEerder() {
  const lijst = bewerk || $('oms').value ? [] : eerder(soort, gekozen('cat'), 3);
  $('eerder').hidden = !lijst.length;
  $('eerder').innerHTML = lijst.map((r, i) => `<button type="button" data-i="${i}">${veilig(r.oms)}</button>`).join('');
  $('eerder').onclick = e => {
    const r = lijst[e.target.closest('button')?.dataset.i];
    if (!r) return;
    $('oms').value = r.oms;
    if (!$('bedrag').value) { $('bedrag').value = kaal(r.centen); $('fBedrag').textContent = ''; }
    if (!gekozen('cat')) { tekenKeuzes(r.cat); $('fCat').textContent = ''; }
    tekenEerder();
  };
}
// Datum: zes dagen om meteen op te tikken, en een kalender voor elke andere dag
let datum = '';
function zetDatum(d) {
  datum = d; $('fDatum').textContent = '';
  const nu = vandaag(), verschil = Math.round((new Date(d + 'T12:00') - new Date(nu + 'T12:00')) / 864e5);
  $('datumTekst').innerHTML = `${hoofdletter(datumTekst(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}`;
  const laatste = verschil <= 0 && verschil > -6 ? nu : schuifDag(d, 2);
  $('dagen').innerHTML = [5, 4, 3, 2, 1, 0].map(n => { const x = schuifDag(laatste, -n); return `<button type="button" data-datum="${x}" aria-pressed="${x === d}" aria-label="${datumTekst(x, { weekday: 'long', day: 'numeric', month: 'long' })}"><span>${x === nu ? 'nu' : datumTekst(x, { weekday: 'short' }).replace('.', '')}</span><b>${Number(x.slice(8))}</b></button>`; }).join('')
    + `<label class="andere" for="datum">${icoon('calendar-days')}<input type="date" id="datum" value="${d}" aria-label="Andere datum"></label>`;
  $('datum').onchange = e => { if (/^(19|20)\d\d-\d\d-\d\d$/.test(e.target.value)) zetDatum(e.target.value); };
}
$('dagen').onclick = e => { const k = e.target.closest('button'); if (k) zetDatum(k.dataset.datum); };
function openInvoer(r, s = 'uit', vooraf) {
  bewerk = r || null; soort = r?.soort || s;
  const w = { bedrag: '', oms: '', cat: null, vast: false, datum: nieuweDatum(), ...(r && { ...r, bedrag: kaal(r.centen) }), ...vooraf };
  const naam = soort === 'in' ? 'Inkomsten' : 'Uitgaven';
  $('invoerTitel').textContent = r ? naam + ' wijzigen' : naam + ' toevoegen';
  $('bedrag').value = w.bedrag; $('oms').value = w.oms; zetDatum(w.datum); $('vast').checked = w.vast;
  $('fBedrag').textContent = $('fCat').textContent = $('fDatum').textContent = '';
  tekenKeuzes(w.cat); tekenEerder();
  $('wegVak').hidden = !r; $('bereikVak').hidden = !r?.vast;
  $('vastUitleg').textContent = r?.vast ? `sinds ${maandJaar(r.start)}${r.tot ? ', tot en met ' + maandJaar(r.tot) : ''}` : 'komt vanzelf terug';
  if (r?.vast) {
    const later = r.datum.slice(0, 7) > r.start.slice(0, 7), m = maandNaam(r.datum);
    const opties = [['een', 'Alleen ' + m], ...(later ? [['vanaf', 'Vanaf ' + m], ['alle', 'Alles']] : [['alle', 'Vanaf ' + m]])];
    const aan = w.bereik || (later ? 'vanaf' : 'alle');
    $('bereik').innerHTML = opties.map(([k, t]) => `<input type="radio" class="btn-check" name="bereik" id="bereik-${k}" value="${k}" ${k === aan ? 'checked' : ''}><label class="tegel" for="bereik-${k}">${t}</label>`).join('');
  }
  toon('invoer');
  if (!r && !w.bedrag) $('bedrag').focus({ preventScroll: true });
}
$('plusUit').onclick = () => openInvoer(null, 'uit');
$('plusIn').onclick = () => openInvoer(null, 'in');

// Het cijferklavier van de iPhone heeft geen klaar-toets. Sluiten kan met het vinkje, met een tik ernaast of door een categorie te kiezen.
$('bedragKlaar').onclick = () => $('bedrag').blur();
$('bedrag').onblur = () => { const c = leesBedrag($('bedrag').value); if (c) { $('bedrag').value = kaal(c); $('fBedrag').textContent = ''; } };
for (const id of ['bedrag', 'oms', 'catNaam']) $(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
document.addEventListener('pointerup', e => { // geen click: die komt op een iPhone niet door op gewone tekst
  const a = document.activeElement;
  if (/^(bedrag|oms|catNaam)$/.test(a?.id) && (e.target.closest('#bedragKlaar') || !e.target.closest('input:not([type=radio]):not([type=checkbox]),label[for=oms],label[for=catNaam],.bedrag'))) a.blur();
}, true);
$('keuzes').onchange = () => { $('fCat').textContent = ''; tekenEerder(); };
$('oms').oninput = tekenEerder;

$('s-invoer').onsubmit = e => {
  e.preventDefault();
  if (!magBewaren()) return;
  document.activeElement?.blur();
  const centen = leesBedrag($('bedrag').value), cat = gekozen('cat'), datumOk = /^(19|20)\d\d-\d\d-\d\d$/.test(datum);
  $('fBedrag').textContent = centen ? '' : 'Vul een bedrag in, bijvoorbeeld 12,50';
  $('fCat').textContent = cat ? '' : 'Kies een categorie';
  $('fDatum').textContent = datumOk ? '' : 'Kies een datum';
  const fout = !centen ? 'fBedrag' : !cat ? 'fCat' : !datumOk ? 'fDatum' : null;
  if (fout) return $(fout).scrollIntoView({ block: 'center' });
  const r = bewerk;
  if (r && !alles.has(r.id)) { toon('overzicht'); return bericht('Dit bestaat niet meer.'); }
  const nieuw = { soort, centen, cat, oms: $('oms').value.trim(), datum, vast: $('vast').checked };
  if (nieuw.vast) { nieuw.dag = r?.vast && datum === r.datum ? r.dag : Number(datum.slice(8)); nieuw.tot = null; }
  const bereik = r?.vast ? gekozen('bereik') : null;
  const stappen = !r ? [{ id: nieuwId(), van: null, naar: nieuw }] : r.vast ? stappenVast(r, nieuw, bereik) : [{ id: r.id, van: alles.get(r.id), naar: nieuw }];
  if (weergave === 'maand' && bereik !== 'alle') maand = datum.slice(0, 7);
  toon('overzicht'); teken();
  voerUit(stappen, r ? 'Wijziging bewaard' : soort === 'in' ? 'Inkomsten toegevoegd' : 'Uitgaven toegevoegd');
};
$('weg').onclick = () => {
  const r = bewerk;
  toon('overzicht');
  if (alles.has(r.id) && magBewaren()) voerUit(r.vast ? stappenVast(r, null, gekozen('bereik')) : [{ id: r.id, van: alles.get(r.id), naar: null }], 'Verwijderd');
};

/* ---------- eigen categorieen ---------- */
function openCategorie() {
  $('catTitel').textContent = soort === 'in' ? 'Categorie voor inkomsten' : 'Categorie voor uitgaven';
  $('iconen').innerHTML = ICONEN[soort].map((n, i) => tegel('icoon', n, '', n, !i, 'Icoon ' + (i + 1))).join('');
  $('catNaam').value = ''; tekenVoorbeeld(); $('fNaam').textContent = '';
  tekenEigen(); toon('categorie');
}
const tekenVoorbeeld = () => { $('catVoorbeeld').innerHTML = icoon(gekozen('icoon')); };
$('iconen').onchange = tekenVoorbeeld;
function tekenEigen() {
  const eigen = eigenCategorieen(soort), namen = eigen.map(([, r]) => r.naam.toLowerCase());
  $('voorstellen').innerHTML = VOORSTELLEN[soort].filter(([n]) => !namen.includes(n.toLowerCase())).map(([n, ic]) => `<button type="button" data-naam="${n}" data-icoon="${ic}">${n}</button>`).join('');
  $('eigenLijst').hidden = !eigen.length;
  $('eigenLijst').innerHTML = eigen.map(([id, r]) => `<div class="veldrij">${icoon(r.icoon)}<span>${veilig(r.naam)}</span><button type="button" class="pijl" data-id="${veilig(id)}" aria-label="${veilig(r.naam)} verwijderen">${icoon('trash-can')}</button></div>`).join('');
}
$('voorstellen').onclick = e => {
  const k = e.target.closest('button');
  if (!k) return;
  $('catNaam').value = k.dataset.naam; $('icoon-' + k.dataset.icoon).checked = true; $('fNaam').textContent = ''; tekenVoorbeeld();
};
$('eigenLijst').onclick = e => {
  const id = e.target.closest('button')?.dataset.id, r = alles.get(id);
  if (!r || !magBewaren()) return;
  const gebruikt = [...alles.values()].some(x => x.cat === id); // nog in gebruik: verbergen, zodat oude bedragen hun naam houden
  voerUit([{ id, van: r, naar: gebruikt ? { ...r, weg: true } : null }], 'Categorie verwijderd');
};
$('s-categorie').onsubmit = async e => {
  e.preventDefault();
  if (!magBewaren()) return;
  document.activeElement?.blur();
  const naam = $('catNaam').value.trim();
  const bestaat = [...Object.values(CATEGORIEEN[soort]).map(c => c[0]), ...eigenCategorieen(soort).map(([, r]) => r.naam)].some(n => n.toLowerCase() === naam.toLowerCase());
  $('fNaam').textContent = !naam ? 'Geef een naam' : bestaat ? 'Deze categorie bestaat al' : '';
  if (!naam || bestaat) return $('s-categorie').scrollTo(0, 0);
  const id = 'c' + nieuwId();
  if (await voerUit([{ id, van: null, naar: { type: 'cat', soort, naam, icoon: gekozen('icoon'), weg: false } }], 'Categorie toegevoegd', false)) { toon('invoer'); tekenKeuzes(id); $('fCat').textContent = ''; }
};

/* ---------- bewaren, met ongedaan maken ---------- */
const magBewaren = () => !!opslag && (opslag !== echteOpslag || klaar);
async function voerUit(stappen, tekst, terug = true) {
  const o = opslag, gedaan = [];
  try {
    for (const s of stappen) { await o.schrijf(s.id, s.naar); gedaan.push(s); }
    bericht(tekst, terug && (() => { if (opslag === o) voerUit(stappen.map(s => ({ id: s.id, van: s.naar, naar: s.van })).reverse(), 'Ongedaan gemaakt', false); }));
    return true;
  } catch (fout) {
    for (const s of gedaan.reverse()) try { await o.schrijf(s.id, s.van); } catch { /* al gemeld */ }
    bericht(fout?.code === 'quota_exceeded' || fout?.name === 'QuotaExceededError' ? 'De opslag is vol.' : 'Bewaren is niet gelukt. Probeer opnieuw.');
    return false;
  }
}
let klok;
function bericht(tekst, terug) {
  const t = $('toast'), k = t.querySelector('button');
  t.querySelector('span').textContent = tekst; k.hidden = !terug;
  k.onclick = () => { t.hidden = true; terug(); };
  t.hidden = false; clearTimeout(klok); klok = setTimeout(() => { t.hidden = true; }, terug ? 6000 : 4000);
}
function meld(tekst, knop, actie) {
  const m = $('melding'), k = m.querySelector('button');
  m.hidden = !tekst; m.querySelector('span').textContent = tekst || '';
  k.hidden = !knop; k.textContent = knop || ''; k.onclick = actie || null;
}

/* ---------- pdf van de maand of het jaar dat open staat ---------- */
$('pdf').onclick = async () => {
  const lijst = periode(), jaar = weergave === 'jaar', naam = `Centje ${periodeNaam()}.pdf`;
  if (!lijst.length) return bericht(`Nog niets ingevuld in ${jaar ? maand.slice(0, 4) : maandJaar(maand)}.`);
  const pdf = maakPdf({
    titel: periodeNaam(), inkomsten: som(lijst, 'in'), uitgaven: som(lijst, 'uit'), verdeling: verdeel(lijst),
    maanden: jaar && maandenVan(maand.slice(0, 4)).map(m => ({ ...m, naam: hoofdletter(maandNaam(m.k)) })),
    bedragen: lijst.sort((a, b) => a.datum.localeCompare(b.datum) || a.id.localeCompare(b.id)).map(r => ({ ...r, datum: r.datum.split('-').reverse().join('/'), cat: categorie(r.soort, r.cat)[0], oms: r.oms || categorie(r.soort, r.cat)[0] })),
  });
  try {
    if (inClaude) {
      if (!downloads) return bericht('Opslaan kan niet in deze weergave.');
      await downloads.save({ filename: naam, data: pdf });
      return bericht('De pdf is klaar.');
    }
    const bestand = new File([pdf], naam, { type: 'application/pdf' });
    // iPhone: het deelvenster, met daarin "Bewaar in Bestanden"
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [bestand] })) return await navigator.share({ files: [bestand] });
    const a = document.createElement('a'); a.href = URL.createObjectURL(pdf); a.download = naam; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (fout) {
    if (fout?.name === 'AbortError' || fout?.code === 'declined') return; // zelf gesloten
    bericht(fout?.code === 'rate_limited' ? 'Er staat al een venster open.' : 'De pdf kon niet bewaard worden.');
  }
};

/* ---------- voorbeeld ---------- */
function startVoorbeeld() {
  opslag = lokaleOpslag(voorbeeld(), null, bijWijziging); alles = opslag.inhoud();
  maand = vandaag().slice(0, 7); weergave = 'maand';
  meld('Voorbeeld, er wordt niets bewaard', 'Stoppen', () => { opslag = echteOpslag; alles = opslag?.inhoud() || new Map(); meld(); toon('overzicht'); teken(); });
  teken();
}

/* ---------- logo ---------- */
const inBrowser = !inClaude && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches; // nog niet op het beginscherm
$('jaartal').textContent = new Date().getFullYear();
// Het bewegende logo komt uit een apart bestand, zodat je het ook los kan gebruiken
fetch('logo/centje-logo-animatie.svg').then(r => (r.ok ? r.text() : '')).then(svg => { document.querySelectorAll('.logo-plaats').forEach(p => { p.innerHTML = svg; }); }).catch(() => {});
$('start').addEventListener('animationend', e => { if (e.animationName === 'weg') $('start').remove(); });

/* ---------- toetsenbord van de iPhone: de app past zich aan de vrije hoogte aan ---------- */
if (window.visualViewport && window.top === window) {
  const pas = () => {
    const open = innerHeight - visualViewport.height > 120;
    document.body.classList.toggle('toetsen', open);
    $('app').style.height = open ? visualViewport.height + 'px' : '';
    if (open) { scrollTo(0, 0); const a = document.activeElement; if (/^(oms|catNaam)$/.test(a?.id)) a.scrollIntoView({ block: 'center' }); }
  };
  visualViewport.addEventListener('resize', pas);
}

/* ---------- opstarten ---------- */
let traag;
function bijWijziging(o, zeker = true) {
  if (o !== opslag && o !== echteOpslag && echteOpslag) return;
  if (o !== echteOpslag && opslag !== o) { echteOpslag = o; opslag ||= o; }
  if (o === echteOpslag && zeker && !klaar) { klaar = true; clearTimeout(traag); if (opslag === o) meld(); }
  if (o === opslag) { alles = o.inhoud(); teken(); }
}
function bijFout(tekst) { clearTimeout(traag); klaar = false; meld(tekst); teken(); }
function start(h) {
  h = h || {};
  if (h.maand) { maand = h.maand; weergave = h.weergave; $('start')?.remove(); }
  if (h.voorbeeld) startVoorbeeld();
  if (inClaude) {
    claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
    traag = setTimeout(() => { if (!klaar) meld('Je gegevens zijn nog niet geladen. Controleer je verbinding.'); }, 10000);
    openClaude(bijWijziging, bijFout).then(o => { if (o) { echteOpslag = o; opslag ||= o; teken(); } }).catch(() => bijFout('Je gegevens konden niet geladen worden. Herlaad de pagina.'));
  } else { echteOpslag = openToestel(bijWijziging); opslag ||= echteOpslag; klaar = true; if (opslag === echteOpslag) alles = opslag.inhoud(); }
  teken();
  if (h.invoer) openInvoer(h.invoer.bewerk, h.invoer.soort, h.invoer);
  else dispatchEvent(new Event('hashchange'));
}
// Na een nieuwe versie: terug naar dezelfde plek, met wat al ingevuld was
window.claude?.hot?.snapshot?.(() => ({ maand, weergave, voorbeeld: !!opslag && opslag !== echteOpslag, invoer: scherm !== 'overzicht' ? { bewerk, soort, bedrag: $('bedrag').value, cat: gekozen('cat'), oms: $('oms').value, datum, vast: $('vast').checked, bereik: gekozen('bereik') } : null }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);

// PWA: de service worker laat de app ook zonder internet werken
if (!inClaude && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
