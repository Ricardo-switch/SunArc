/*
 * Energie (besluit 130, schets Wand-Instellingen-Energie): je panelen, je
 * aansluiting, je meters, wat je betaalt en je verwarming, in één groep.
 * Hier kwamen Zon en aansluiting (besluiten 103, 117, 122) en Meters en prijzen
 * (102, 110, 116) samen: het contract stond bij het een en de prijzen bij het
 * ander. Twee deuren in de dienst, één pagina; wat je verandert, wordt meteen
 * bewaard. Bewaren vraagt een beheerder.
 *
 * Auto en laadpaal en de thuisaccu stel je sinds besluit 318 in op hun kaart
 * bij Apparaten; laden.js en thuisaccu.js tekenen daar hetzelfde. Een oude
 * link naar die delen gaat naar Apparaten.
 */
'use strict';

if (location.hash === '#auto' || location.hash === '#accu') location.replace(location.hash === '#auto' ? 'toevoegen.html#auto' : 'toevoegen.html#energie');
// De soort verwarming staat sinds besluit 350 bij Klimaat: een oud adres gaat daarheen.
const naarKlimaat = () => location.hash === '#verwarming' && location.replace('comfort.html#verwarming');
naarKlimaat();
addEventListener('hashchange', naarKlimaat);

const { $$, esc, haal, nl } = app;

let zon = null;
/** Het huis (besluit 167): de thermostaten, voor wie de ketel aanzet. */
let huisData = null;
/** De aansluiting: wat de dienst zegt (`api/aansluiting`), en de antwoorden zoals ze nu zijn. */
let aInfo = null;
let a = null;
/** De meters en prijzen (`api/energie`). */
let eInfo = null;
let e = null;
/** Normaal en dal gekozen; los van de prijs, want die kan nog leeg zijn. */
let dubbel = false;
/**
 * Aanpassen van hoe de panelen liggen (besluit 157, panelen.js). `zelf`: Zelf
 * aanpassen is open, met de kant en het aantal (besluit 187).
 */
const ligStaat = { aanpassen: false, concept: null, zelf: false, na: () => teken() };
/** Daken en panelen (besluit 254, dakvlakken.js): welk scherm, en het vlak dat open staat. */
/** Of de rondleiding van Daken en panelen al geprobeerd is, op deze pagina. */
let rondjeGeprobeerd = false;
const dakStaat = { scherm: 'alle', concept: null, origineel: null, genomen: false, zicht: 'boven', achterGezien: (() => {
  try {
    return localStorage.getItem('sc-dak-gezien');
  } catch {
    return null;
  }
})() };
/** Het deel dat het laatst getekend werd: wie Daken en panelen opent, begint bij de vlakken. */
let vorigDeel = null;

const leeg = () => ({ versie: 1, bron: 'zelf', net: { afname: [], teruglevering: [] }, zon: [], gas: null, apparaten: [], prijzen: { stroom: null, teruglevering: null, gas: null, vastPerMaand: null } });
/** Tarief 1 van een slimme meter is het daltarief (zelfde regel als de dienst, tarief.ts). */
const raadDal = (id) => /(?:tarief|tariff|tarif)[ _-]?1(?![0-9])|_t1(?![0-9a-z])|\blaag\b|\blow\b|dal[ _-]?tarief|(?:^|[^a-z])dal(?:[^a-z]|$)/i.test(id);

/** Vult aan wat een oudere instelling nog niet had, zodat het scherm één vorm kent. */
function aanvullen(c) {
  const p = c.prijzen;
  p.stroomDal ??= null;
  p.dalUren ??= 'nl';
  p.dalEigen ??= { van: 23, tot: 7, weekend: true };
  p.vanaf2027 ??= { vergoeding: null, kosten: null };
  p.vast ??= [];
  p.contractStart ??= null;
  if (p.vastPerMaand != null && !p.vast.length) p.vast.push({ naam: t('energie.vasteKosten'), bedrag: p.vastPerMaand, per: 'maand', soort: 'stroom' });
  p.vastPerMaand = null;
  c.net.dal ??= [...c.net.afname, ...c.net.teruglevering].filter(raadDal);
  return c;
}

async function laadAlles() {
  const [ai, ei, z, h] = await Promise.allSettled([haal('api/aansluiting'), haal('api/energie'), haal('api/zon'), haal('api/huis')]);
  if (z.status === 'fulfilled') zon = z.value;
  // De thermostaten uit het huis (besluit 167): welke de ketel stuurt.
  if (h.status === 'fulfilled') huisData = h.value;
  if (ai.status === 'fulfilled') {
    aInfo = ai.value;
    const x = aInfo.antwoorden;
    a = {
      panelen: { ligging: x?.panelen.ligging ?? null, aantal: x?.panelen.aantal ?? null, voorkant: x?.panelen.voorkant ?? null, achterkant: x?.panelen.achterkant ?? null },
      zekering: x?.zekering ?? null,
      tarief: x?.tarief ?? null,
      // De hele verwarming gaat mee (besluit 397): ook de prijs per GJ, de omslag en wat er elektrisch verwarmt.
    verwarming: { soort: null, aanvoerC: null, thermostaat: null, ...(x?.verwarming ?? {}) },
      voorkantZon: x?.voorkantZon ?? null,
      dak: x?.dak ?? null,
      // Panelen op de garage, carport of het tuinhuis (besluit 187).
      elders: { ...(x?.elders ?? {}) },
      // Daken en panelen (besluit 254): elk vlak apart, als de bewoner ze bewaarde.
      daken: x?.daken ?? null,
      opZon: { ...(x?.opZon ?? {}) },
      // Apparaten uit de configuratie die van zon zijn gehaald (besluit 167): gaan mee.
      opZonUit: [...(x?.opZonUit ?? [])],
      // Auto en laadpaal (besluit 259): wat de bewoner uitzette of zelf koos, en per auto de instelling.
      laden: JSON.parse(JSON.stringify(x?.laden ?? { aan: {}, rol: {}, instelling: {} })),
      // Thuisaccu (besluit 271): wat de bewoner uitzette of zelf koos, en per accu welke sensor wat is.
      accu: JSON.parse(JSON.stringify(x?.accu ?? { aan: {}, zelf: [], instelling: {} })),
    };
  }
  if (ei.status === 'fulfilled') {
    eInfo = ei.value;
    e = aanvullen(JSON.parse(JSON.stringify(eInfo.instellingen ?? eInfo.voorstel ?? leeg())));
    dubbel = e.prijzen.stroomDal != null;
  }
  teken();
}

/* ------------------------------------------------------------ hulpjes */

const gelijk = (x, y) => JSON.stringify(x) === JSON.stringify(y);

/** Een rij keuzes waarvan er één aan staat; de waarde staat als JSON op de knop. */
function keuzes(label, sleutel, opties, huidig, uit = false) {
  return `<div class="keuzes" role="group" aria-label="${esc(label)}">${opties.map(([w, x]) => `<button type="button" data-kies="${esc(sleutel)}" data-waarde='${esc(JSON.stringify(w))}' aria-pressed="${gelijk(w, huidig)}" ${uit ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div>`;
}
function bedragVeld(label, pad, waarde, hint = '', min = '0', leegIsFout = false) {
  return `<label class="veldnaam">${esc(label)}<input class="invoer${leegIsFout && waarde == null ? ' leeg' : ''}" type="number" inputmode="decimal" step="any" ${min === '' ? '' : `min="${min}"`} data-prijs="${esc(pad)}" value="${waarde ?? ''}" placeholder="${esc(hint)}"></label>`;
}
const kop = (titel, rechts = '') => `<div class="kopregel"><h2 class="kop-2">${esc(titel)}</h2>${rechts}</div>`;
const blok = (titel, inhoud) => `<div class="deelvraag">${titel ? `<h3 class="kop-3">${esc(titel)}</h3>` : ''}${inhoud}</div>`;
/** Op de wand twee kolommen naast elkaar, zodat een deel zonder scrollen past (besluit 163); op de telefoon onder elkaar. */
/** Of de vaste kosten op de wand over de hele breedte openstaan om aan te passen. */
let vastBewerk = false;
const kolommen = (links, rechts) => `<div class="kolommen"><div>${links}</div><div>${rechts}</div></div>`;
/** Drie kolommen op de wand voor Meters: met een echt huis schoof het blad in twee. */
const drieKolommen = (a1, a2, a3) => `<div class="kolommen drie"><div>${a1}</div><div>${a2}</div><div>${a3}</div></div>`;
const naamVan = (id) => eInfo?.meters?.find((m) => m.id === id)?.naam ?? id;

/* ------------------------------------------------------------ de delen */

function zekeringNu() {
  return a?.zekering && a.zekering !== 'weetniet' ? a.zekering : aInfo?.configuratie?.zekering ?? null;
}

function delen() {
  const p = e?.prijzen;
  const vlakken = aInfo?.daken?.vlakken ?? [];
  const geen = a?.panelen.ligging === 'geen';
  const z = zekeringNu();
  // Een prijs per uur is ook een stroomprijs (issue 126).
  const prijsMist = e && ((p.stroom == null && !p.dynamisch) || (e.gas && p.gas == null));
  return [
    { id: 'panelen', titel: t('w.zonnepanelen'), zin: dakvlakken.kortZin(aInfo?.daken) ?? (geen ? t('w.geenPanelen') : t('instellingen.nogKiezen')), stand: !aInfo ? null : vlakken.length || geen ? 'goed' : 'mist' },
    // De zon verdelen (besluit 343): wie de zon krijgt die over is, naast de panelen.
    { id: 'zon', icoon: 'opzon', titel: t('zv.titel'), zin: zonVerdelen.zin(), stand: 'goed' },
    { id: 'aansluiting', titel: t('w.aansluiting'), zin: z ? `${z.fasen} × ${z.ampere} A` : t('energie.zekeringKiezen'), stand: !aInfo ? null : z ? 'goed' : 'mist' },
    { id: 'meters', titel: t('energie.meters'), zin: e ? [e.net.afname.length ? t('energie.stroom') : null, e.gas ? t('energie.gas') : null, e.apparaten.length ? t('w.apparaten', { n: e.apparaten.length }) : null].filter(Boolean).join(', ') || t('instellingen.nogKiezen') : '…', stand: !e ? null : e.net.afname.length ? 'goed' : 'mist' },
    { id: 'prijzen', titel: t('energie.prijzen'), zin: !e ? '…' : p.dynamisch ? t('energie.prijsPerUur') : p.stroom == null ? t('energie.prijsMist') : t('energie.prijsPerKwh', { prijs: nl(p.stroom, 2) }), stand: !e ? null : prijsMist ? 'mist' : 'goed' },
    // Auto en laadpaal en de thuisaccu staan op hun kaart bij Apparaten (besluit 318).
  ];
}

/* Zonnepanelen */

function elke(s) {
  if (s == null) return null;
  if (s < 90) return t('energie.elkeMinuut');
  if (s < 5400) return t('energie.elkeMinuten', { n: Math.round(s / 60) });
  return t('energie.elkUur', { n: Math.round(s / 3600) });
}

/** Het huis bij Zonnepanelen (besluit 187): de gemeten ligging op het dak, met de graden erbij. */
function tekenPanelenHuis() {
  const el = document.querySelector(`${app.zicht()} [data-pan-podium]`);
  if (!el || !huisData || !a) return;
  const tek = huismodel.tekening(huisData, { zon, kamer: (r) => ({ ...huismodel.kamerModel(r, null), stil: true, temp: null, zin: null, stand: null }) });
  const v = aInfo?.ligging;
  const el2 = a.elders ?? {};
  const delen = huismodel.huisDelen(tek, el2);
  const d = aInfo?.daken;
  const leert = !d?.vlakken.length || d.vlakken.every((x) => x.bron === 'schatting');
  // Per vlak de letter op het huis (besluit 254), voor zover de tekening het vlak kent.
  const op = d ? dakvlakken.opHetHuis(d, a, tek) : { labels: [], mist: [] };
  // Op de telefoon geen labels: daar passen ze niet, en de lijst eronder zegt hetzelfde.
  const labels = app.telStand() ? [] : op.labels;
  const model = {
    beschrijving: t('panelen3.huisLabel'),
    tijd: 'dag',
    seizoen: 'zomer',
    // De echte zon met de ring van vandaag (besluit 205); op de telefoon zonder ring.
    zon: { stand: 0.68, aandeel: 0.8, ...(huismodel.zonNu(zon) ?? {}), ...(app.telStand() ? { geenRing: true } : {}), ...huismodel.panelenOpDak(a.panelen, tek.piekW) },
    ...(leert ? { spook: ['panelen'] } : {}),
    wolken: 0.1,
    ...(huismodel.kompasVan(v, a.panelen) ? { kompas: { ...huismodel.kompasVan(v, a.panelen), groot: true } } : {}),
    // Het huis zelf, zoals elke pagina het tekent (besluit 191), met de panelen op een ander dak.
    ...delen,
    buitenunit: null,
    balkon: null,
    voortuin: null,
    // Zonder auto op de oprit: daar staat het grote kompas.
    oprit: delen.oprit ? { ...delen.oprit, auto: null } : null,
    labels,
  };
  /*
   * Het huis zoals gekozen in Je huis (src/huisthuis.js), met de letters op de getekende daken: wat daar niet te zien
   * is (de garage, een vlak aan de achterkant), staat in de zin eronder. Anders het standaardhuis.
   */
  const tel = app.telStand();
  const breedte = el.clientWidth || 440, hoogte = el.clientHeight || 420;
  const opMaat = !!window.huisThuis?.teken(el, model, { soort: 'panelen', tel, breedte, hoogte, huisData, zonData: zon, opnieuw: tekenPanelenHuis });
  if (!opMaat && window.huisThuis && !window.huisThuis.poppenhuis(tekenPanelenHuis)) return;
  if (!opMaat) huis.teken(el, model, { breedte, hoogte, marge: 0.05, schuifY: 16 });
  // Op de getekende daken staan geen panelen op de garage; een vlak aan de achterkant is er wel, maar niet te zien.
  const garage = opMaat ? op.labels.filter((l) => l.bij === 'panelenGarage').map((l) => l.letter) : [];
  const achter = opMaat ? window.huisThuis.labelsWeg.filter((x) => !garage.includes(x) && !op.mist.includes(x)) : [];
  const noot = [dakvlakken.nietGetekend([...new Set([...op.mist, ...garage])].sort()), achter.length ? t('daken.achterkant', { n: achter.length, letters: achter.sort().join(', ') }) : ''].filter(Boolean).join(' ');
  // Het getekende huis blijft staan als er niets veranderde: dan de zin niet nog eens erbij.
  el.querySelector(':scope > .dk-noot')?.remove();
  if (noot) el.insertAdjacentHTML('beforeend', `<p class="dk-noot">${esc(noot)}</p>`);
}

function zonnesensorBlok() {
  const z = aInfo.zonnesensor;
  if (!z) return '';
  const chip = z.snelGenoeg == null ? ['', t('energie.sensor.gemeten')] : z.snelGenoeg ? ['goed', t('energie.sensor.snel')] : ['traag', t('energie.sensor.traag')];
  const sensorZin = z.intervalS == null ? t('energie.sensor.meet') : z.snelGenoeg ? (z.merk ? t('energie.sensor.snelMerk', { merk: z.merk, elke: elke(z.intervalS) }) : t('energie.sensor.snelZin', { elke: elke(z.intervalS) })) : t('energie.sensor.traagZin', { elke: elke(z.intervalS) });
  return blok('', `<div class="kopregel"><h3 class="kop-3">${esc(t('energie.sensor.kop'))}</h3><span class="label-chip ${chip[0]}">${esc(chip[1])}</span></div>
    <p class="uitleg">${esc(sensorZin)}</p>
    ${z.snelGenoeg === false && z.weg ? `<p class="mini">${esc(t('energie.sensor.lokaal', { weg: z.weg }))}</p>` : ''}`);
}

/** Daken en panelen (besluit 254): elk vlak apart, met het huis ernaast. */
function panelenVorm() {
  return dakvlakken.vorm(aInfo.daken, dakStaat, {
    helderW: zon?.heldereLuchtW ?? null,
    // Met de teller van de opbrengst (ronde Energie): de omvormer staat op één plek.
    omvormers: blok(t('energie.omvormersKop'), vermogens.zonBlok(aInfo, a, e && eInfo ? { tellers: e.zon, meters: eInfo.meters, naamVan, bezet: inGebruik() } : null)),
    // De zonnesensor alleen als hij te traag is: dan is er iets te doen.
    sensor: aInfo.zonnesensor?.snelGenoeg === false ? zonnesensorBlok() : '',
    geen: a.panelen.ligging === 'geen',
  });
}

/* Aansluiting */

function aansluitingVorm() {
  const uitConfig = aInfo.configuratie.zekering;
  const huidig = a.zekering ?? uitConfig;
  const fasen = aInfo.gevonden.fasen.length;
  const noot = a.zekering == null && uitConfig
    ? t('energie.uitConfig', { fasen: uitConfig.fasen, ampere: uitConfig.ampere })
    : fasen === 0
      ? t('energie.geenFase')
      : a.zekering?.fasen === 3 && fasen < 3
        ? t('energie.meetFasen', { fasen: t('energie.fase', { n: fasen }) })
        : t('energie.waarZekering');
  // Eerst de fasen, dan de ampère (stap 4): dezelfde vraag als bij Inrichten (zekering.js).
  return `${kop(t('w.aansluiting'))}
    ${zekeringNu() ? '' : `<div class="melding"><span class="stip" style="background: var(--gloed)"></span>${esc(t('energie.zonderZekering'))}</div>`}
    ${blok(t('instellingen.zekering'), `<p class="uitleg">${esc(t('energie.zekeringUitleg'))}</p>
      ${zekering.vorm(huidig)}
      <p class="mini">${esc(noot)}</p>`)}
    ${huidig && huidig !== 'weetniet' ? blok(t('vermogens.faseKop'), vermogens.faseBlok(aInfo, a, huidig.fasen)) : ''}`;
}

/* Meters */

function inGebruik() {
  return new Set([...e.net.afname, ...e.net.teruglevering, ...e.zon, ...(e.gas ? [e.gas] : []), ...e.apparaten.map((x) => x.id)]);
}

function meterKeuze(label, plek, rol, soort, leegTekst = t('energie.meterErbij')) {
  const bezet = inGebruik();
  const vrij = (eInfo.meters ?? []).filter((m) => m.soort === soort && !bezet.has(m.id));
  if (!vrij.length) return '';
  const past = vrij.filter((m) => m.rol === rol);
  const rest = vrij.filter((m) => m.rol !== rol);
  // Dezelfde naam twee keer, zoals de stand en de maand van een stekker (besluit 264): dan het id erachter.
  const dubbel = new Set(vrij.map((m) => m.naam).filter((n, i, alle) => alle.indexOf(n) !== i));
  const opt = (m) => `<option value="${esc(m.id)}">${esc(dubbel.has(m.naam) ? `${m.naam} (${m.id.replace(/^sensor\./, '')})` : m.naam)}</option>`;
  const lijst = past.length && rest.length ? `<optgroup label="${esc(t('w.pastHierbij'))}">${past.map(opt).join('')}</optgroup><optgroup label="${esc(t('energie.andereMeters'))}">${rest.map(opt).join('')}</optgroup>` : vrij.map(opt).join('');
  return `<select class="invoer" aria-label="${esc(label)}" data-meer="${plek}"><option value="">${esc(leegTekst)}</option>${lijst}</select>`;
}

function rol(plek, ids, rolNaam, soort, een = false) {
  const titel = t(`energie.rol.${plek}`);
  const tarief = (plek === 'afname' || plek === 'teruglevering') && dubbel;
  const dal = new Set(e.net.dal ?? []);
  const chips = ids.length
    ? ids.map((id) => `<span class="meterchip"><button type="button" data-weg="${plek}" data-id="${esc(id)}" aria-label="${esc(t('w.weghalen2', { naam: naamVan(id) }))}">${esc(naamVan(id))}<span aria-hidden="true">×</span></button>${tarief ? `<button type="button" class="tariefknop" data-tarief="${esc(id)}" aria-label="${esc(t('energie.dalOfNormaal', { naam: naamVan(id) }))}">${esc(t(dal.has(id) ? 'energie.dal' : 'energie.normaal'))}</button>` : ''}</span>`).join('')
    : `<span class="mini">${esc(t('w.geen'))}</span>`;
  return `<div style="display: flex; flex-direction: column; gap: 6px; padding: 6px 0">
    <b style="font-size: 14px">${esc(titel)}</b>
    <div class="meterchips">${chips}</div>
    ${!een || !ids.length ? meterKeuze(t('energie.erbijLabel', { titel }), plek, rolNaam, soort) : ''}
  </div>`;
}

/**
 * De teller van de opbrengst volgt de omvormer (ronde Energie): zet hem in de
 * meters en zegt of die mee moeten. Ontbreekt er nog een prijs, dan alleen de
 * omvormer; de teller staat dan wel klaar.
 */
function tellersVolgen() {
  if (!e || !aInfo) return false;
  const nieuw = vermogens.tellersBij(aInfo, a, e.zon);
  if (JSON.stringify(nieuw) === JSON.stringify(e.zon)) return false;
  e.zon = nieuw;
  return !energieFout();
}

/** De zonnepanelen bij Meters: alleen wat telt, gekozen wordt bij de omvormer (ronde Energie). */
function zonRij() {
  const chips = e.zon.length
    ? e.zon.map((id) => `<span class="meterchip"><span class="meterchip-tekst">${esc(naamVan(id))}</span></span>`).join('')
    : `<span class="mini">${esc(t('w.geen'))}</span>`;
  return `<div style="display: flex; flex-direction: column; gap: 6px; padding: 6px 0">
    <b style="font-size: 14px">${esc(t('energie.rol.zon'))}</b>
    <div class="meterchips">${chips}</div>
    <a class="mini" href="energie.html#panelen" data-naar-panelen>${esc(t('energie.zonBijPanelen'))}</a>
  </div>`;
}

/** Het vermogen van de panelen in het Energie-dashboard (ronde Energie), zoals SunArc het kent. */
function omvormersUitHa() {
  return (eInfo?.omvormersUitHa ?? []).filter((id) => aInfo?.vermogens?.some((v) => v.id === id));
}

function metersVorm() {
  const v = eInfo.voorstel;
  const wat = v ? [
    v.net.afname.length ? t('energie.wat.afname') : null,
    v.net.teruglevering.length ? t('energie.wat.teruglevering') : null,
    v.zon.length ? t('energie.wat.zon') : null,
    omvormersUitHa().length ? t('energie.wat.omvormer') : null,
    v.gas ? t('energie.gas') : null,
    v.apparaten.length ? t('energie.wat.apparaten', { n: v.apparaten.length }) : null,
  ].filter(Boolean) : [];
  const lijst = wat.length > 1 ? `${wat.slice(0, -1).join(', ')} ${t('tk.en')} ${wat.at(-1)}` : wat[0];
  const uitHa = v
    ? blok(t('energie.uitHA'), `<p class="uitleg">${esc(t('energie.inDashboard', { lijst: lijst ?? t('energie.geenMeters') }))}</p><button type="button" class="knop" data-overnemen style="align-self: start">${esc(t('energie.overnemen'))}</button>`)
    : blok(t('energie.uitHA'), `<p class="uitleg">${esc(eInfo.fout ?? t('energie.geenDashboard'))}</p>`);
  const rijen = e.apparaten.map((x, i) => `<div class="regelrij"><div class="l"><input class="invoer" data-apparaatnaam="${i}" value="${esc(x.naam)}" maxlength="40" aria-label="${esc(t('energie.naamVan', { naam: naamVan(x.id) }))}"><span>${esc(naamVan(x.id))}</span></div><button type="button" class="knop" data-apparaat-weg="${i}" aria-label="${esc(t('w.weghalen2', { naam: x.naam }))}">${esc(t('energie.weg'))}</button></div>`).join('');
  const apparatenBlok = blok(t('energie.eigenMeter'), `${rijen || `<p class="uitleg">${esc(t('energie.nogGeenApparaat'))}</p>`}${meterKeuze(t('energie.apparaatErbij'), 'apparaat', 'apparaat', 'energy', t('energie.apparaatErbij'))}`);
  return `${kop(t('energie.meters'))}
    ${e.net.afname.length ? '' : `<div class="melding"><span class="stip" style="background: var(--gloed)"></span>${esc(t('stand.metersZin'))}</div>`}
    ${drieKolommen(
      `${uitHa}${aInfo && a ? blok(t('energie.vermogenKop'), vermogens.netBlok(aInfo, a)) : ''}`,
      blok(t('energie.welkeMeter'), `${rol('afname', e.net.afname, 'afname', 'energy')}${rol('teruglevering', e.net.teruglevering, 'teruglevering', 'energy')}${dubbel ? `<p class="mini">${esc(t('energie.tikDal'))}</p>` : ''}${zonRij()}`),
      `${blok('', rol('gas', e.gas ? [e.gas] : [], 'gas', 'volume', true))}${apparatenBlok}`,
    )}`;
}

/* Contract en prijzen */

/** Eigen daltijden (besluit 178): van welk uur tot welk uur, en het weekend. */
function eigenDal(d) {
  const uren = (sleutel, huidig) => `<select class="invoer" data-daleigen="${sleutel}" aria-label="${esc(t(sleutel === 'van' ? 'energie.dalVanaf' : 'energie.dalTot'))}">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === huidig ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select>`;
  return `<div class="twee"><label class="veldnaam">${esc(t('w.vanaf'))}${uren('van', d.van)}</label><label class="veldnaam">${esc(t('w.tot2'))}${uren('tot', d.tot)}</label></div>
    ${keuzes(t('energie.weekend'), 'dalWeekend', [[true, t('energie.weekendDal')], [false, t('energie.weekendGewoon')]], d.weekend)}
    <p class="mini">${esc(t('energie.feestdagen'))}</p>`;
}

/** Posten om mee te beginnen, in de taal van de app; de naam wordt bewaard zoals hij er dan staat. */
const VOORSTELLEN = [
  { naam: 'leveringStroom', per: 'dag', soort: 'stroom' },
  { naam: 'netStroom', per: 'dag', soort: 'stroom' },
  { naam: 'vermindering', per: 'dag', soort: 'stroom' },
  { naam: 'terugleverkosten', per: 'dag', soort: 'stroom' },
  { naam: 'leveringGas', per: 'dag', soort: 'gas' },
  { naam: 'netGas', per: 'dag', soort: 'gas' },
].map((x) => ({ ...x, naam: t(`energie.post.${x.naam}`) }));

function prijzenVorm() {
  const p = e.prijzen;
  const perMeter = () => {
    const dal = new Set(e.net.dal ?? []);
    return e.net.afname.some((id) => dal.has(id)) && e.net.afname.some((id) => !dal.has(id));
  };
  const dalTijden = !dubbel ? '' : perMeter()
    ? `<p class="mini">${esc(t('energie.meterApart'))}</p>`
    : `<span class="veldnaam">${esc(t('energie.wanneerDal'))}</span>${keuzes(t('energie.daltarief'), 'dalUren', ['nl', 'zuid', 'eigen'].map((x) => [x, t(`energie.dal.${x}`)]), p.dalUren)}${p.dalUren === 'eigen' ? eigenDal(p.dalEigen) : ''}`;
  const opt = (lijst, huidig) => lijst.map(([w, x]) => `<option value="${w}" ${w === huidig ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const vastRijen = p.vast.map((v, i) => `<div class="vastrij">
      <input class="invoer" data-vast="naam" data-i="${i}" value="${esc(v.naam)}" maxlength="40" aria-label="${esc(t('energie.naamPost'))}">
      <div class="vastregel">
        <input class="invoer${v.bedrag == null ? ' leeg' : ''}" type="number" inputmode="decimal" step="any" data-vast="bedrag" data-i="${i}" value="${v.bedrag ?? ''}" aria-label="${esc(t('energie.bedragVan', { naam: v.naam }))}">
        <select class="invoer" data-vast="per" data-i="${i}" aria-label="${esc(t('energie.per'))}">${opt(['dag', 'maand', 'jaar'].map((x) => [x, t(`energie.per.${x}`)]), v.per)}</select>
        <select class="invoer" data-vast="soort" data-i="${i}" aria-label="${esc(t('energie.stroomOfGas'))}">${opt([['stroom', t('energie.stroom')], ['gas', t('energie.gas')]], v.soort)}</select>
        <button type="button" class="knop" data-vast-weg="${i}" aria-label="${esc(t('w.weghalen2', { naam: v.naam }))}">×</button>
      </div>
    </div>`);
  const posten = vastRijen.join('');
  const erbij = VOORSTELLEN.filter((x) => !p.vast.some((v) => v.naam.toLowerCase() === x.naam.toLowerCase()));
  const erbijKnoppen = `<div class="meterchips">${erbij.map((x) => `<button type="button" data-vast-erbij="${esc(x.naam)}">+ ${esc(x.naam)}</button>`).join('')}<button type="button" data-vast-erbij="">${esc(t('energie.anderePost'))}</button></div>`;
  /*
   * Vaste kosten op de wand: met zes posten schoof het blad
   * 553 punten. Daarom een regel per post, en Aanpassen zet ze over de hele
   * breedte, in twee kolommen. Op de telefoon blijft alles onder elkaar.
   */
  if (vastBewerk) {
    const helft = Math.ceil(p.vast.length / 2);
    const rijen = vastRijen;
    return `${kop(t('energie.vasteKosten'), `<button type="button" class="knop knop-licht" data-vast-bewerk="">${esc(t('algemeen.klaar'))}</button>`)}
      ${kolommen(rijen.slice(0, helft).join(''), `${rijen.slice(helft).join('')}${erbijKnoppen}<p class="mini">${esc(t('energie.postUitleg'))}</p>`)}`;
  }
  const kort = p.vast.length
    ? `<div class="vastkort">${p.vast.map((v) => `<div class="regel${v.bedrag == null ? ' leeg' : ''}"><span>${esc(v.naam)}</span><b>${v.bedrag == null ? esc(t('energie.vastLeeg')) : `${esc(taal.valuta())} ${nl(v.bedrag, 2)} ${esc(t(`energie.per.${v.per}`))}`}</b></div>`).join('')}</div><button type="button" class="knop" data-vast-bewerk="1">${esc(t('energie.vastAanpassen'))}</button>`
    : '';
  // Wat Home Assistant nu per uur telt (issue 128), uit het voorstel: met een prijs per uur daarin telt hij de stroom.
  // Antwoordde Home Assistant niet, dan weet de pagina het niet en zegt hij niets.
  const nuInHA = eInfo && !eInfo.fout ? eInfo.voorstel?.prijzen?.dynamisch ?? null : undefined;
  // Telt Home Assistant ook het gas, en is het hetzelfde gas, dan is een vaste gasprijs niet nodig.
  const gasPerUur = !!(p.dynamisch && nuInHA?.gas && eInfo.voorstel?.gas === e.gas);
  // Bij een prijs per uur is een vaste stroomprijs niet nodig (issue 126).
  const mist = p.stroom == null && !p.dynamisch ? t('energie.mistStroom') : e.gas && p.gas == null && !gasPerUur ? t('energie.mistGas') : '';
  // Een prijs per uur (testerronde, november 2026): Opbrengst rekent dan met de kostentellers van Home Assistant.
  const dynKan = !p.dynamisch ? eInfo?.voorstel?.prijzen?.dynamisch ?? null : null;
  // Kent Home Assistant de prijs per uur nog niet, dan zegt het hier wat er mist en welke sensor hem al geeft (issue 119).
  const sensor = eInfo?.prijsSensoren?.[0] ?? null;
  const uurprijsMist = a?.tarief === 'dynamisch' && !p.dynamisch && !dynKan
    ? `<div class="melding" data-uurprijs-mist><span class="stip" style="background: var(--gloed)"></span><span>${esc(t('energie.uurprijsMist'))}${sensor ? ` ${esc(t(sensor.prijs != null ? 'energie.uurprijsSensor' : 'energie.uurprijsSensorZonder', { naam: sensor.naam, prijs: sensor.prijs != null ? taal.geld(sensor.prijs, 2) : '' }))}` : ''} ${app.inHA() ? `<button type="button" class="knop-tekst" data-uurprijs-ha>${esc(t('energie.uurprijsOpenHA'))}</button> ` : ''}<button type="button" class="knop-tekst" data-uurprijs-opnieuw>${esc(t('energie.uurprijsOpnieuw'))}</button></span></div>`
    : '';
  // Per uur aan, maar Home Assistant telt de kosten van de stroom niet (issue 128): dan telt Opbrengst ze ook niet.
  const uurkostenMist = p.dynamisch && nuInHA === null;
  const uurprijs = uurkostenMist
    ? `<div class="melding" data-uurkosten-mist><span class="stip" style="background: var(--gloed)"></span><span>${esc(t('energie.uurkostenMist'))} ${app.inHA() ? `<button type="button" class="knop-tekst" data-uurprijs-ha>${esc(t('energie.uurprijsOpenHA'))}</button> ` : ''}<button type="button" class="knop-tekst" data-uurprijs-opnieuw>${esc(t('energie.uurprijsOpnieuw'))}</button> <button type="button" class="knop-tekst" data-uurprijs-uit>${esc(t('energie.uurprijsUit'))}</button></span></div>`
    : p.dynamisch
    ? `<div class="melding"><span class="stip" style="background: var(--mint)"></span><span>${esc(eInfo?.prijsNu != null ? t('energie.uurprijsAan', { prijs: taal.geld(eInfo.prijsNu, 2) }) : t('energie.uurprijsAanZonder'))} <button type="button" class="knop-tekst" data-uurprijs-uit>${esc(t('energie.uurprijsUit'))}</button></span></div>`
    : dynKan
      ? `<div class="melding"><span class="stip" style="background: var(--gloed)"></span><span>${esc(t('energie.uurprijsKan'))} <button type="button" class="knop-tekst" data-uurprijs>${esc(t('energie.uurprijsOvernemen'))}</button></span></div>`
      : uurprijsMist;
  // Met een prijs per uur (issue 126): geen normaal en dal, en de stroomprijs is een gemiddelde dat mag ontbreken.
  const stroomBlok = p.dynamisch
    ? `<p class="uitleg">${esc(t('energie.stroomPerUur'))}</p>
      ${bedragVeld(t('energie.stroomGemiddeld'), 'stroom', p.stroom, nl(0.25, 2))}`
    : `<div class="${dubbel ? 'twee' : ''}">${bedragVeld(t(dubbel ? 'energie.normaalKwh' : 'energie.perKwh'), 'stroom', p.stroom, nl(0.27, 2), '0', true)}${dubbel ? bedragVeld(t('energie.dalKwh'), 'stroomDal', p.stroomDal, nl(0.25, 2), '0', true) : ''}</div>
      <p class="mini">${esc(t('energie.totaalprijs'))}</p>${dalTijden}`;
  // Teruglevering per uur, als Home Assistant die telt; anders zegt het wat er mist, en blijven de bedragen.
  const terugKan = p.dynamisch && !p.dynamisch.terug.length && eInfo?.voorstel?.prijzen?.dynamisch?.terug?.length;
  // Geen keuze over salderen meer (besluit 334): de dienst rekent 2026 en eerder er zelf mee.
  const terugVast = `<p class="uitleg">${esc(t('energie.terugUitleg'))}</p>
      <div class="twee">${bedragVeld(t('energie.jeKrijgt'), 'vanaf2027.vergoeding', p.vanaf2027.vergoeding, nl(0.07, 2))}${bedragVeld(t('energie.jeBetaalt'), 'vanaf2027.kosten', p.vanaf2027.kosten, nl(0.06, 2))}</div>`;
  const terugBlok = !p.dynamisch
    ? terugVast
    : p.dynamisch.terug.length
      ? `<div class="melding"><span class="stip" style="background: var(--mint)"></span><span>${esc(t('energie.terugPerUur'))}</span></div>`
      : `<div class="melding" data-terug-niet-per-uur><span class="stip" style="background: var(--gloed)"></span><span>${esc(t(terugKan ? 'energie.terugPerUurKan' : 'energie.terugNietPerUur'))} ${terugKan ? `<button type="button" class="knop-tekst" data-uurprijs>${esc(t('energie.uurprijsOvernemen'))}</button>` : `${app.inHA() ? `<button type="button" class="knop-tekst" data-uurprijs-ha>${esc(t('energie.uurprijsOpenHA'))}</button> ` : ''}<button type="button" class="knop-tekst" data-uurprijs-opnieuw>${esc(t('energie.uurprijsOpnieuw'))}</button>`}</span></div>
      ${terugVast}`;
  return `${kop(t('energie.prijzen'))}
    ${mist ? `<div class="melding"><span class="stip" style="background: var(--gloed)"></span>${esc(mist)}</div>` : ''}
    ${kolommen(`${blok(t('ct.soort'), `${contract.vorm(a ? contract.van(a.tarief, dubbel) ?? (p.stroom != null ? 'enkel' : null) : null, !a)}
      <p class="mini">${esc(t('energie.dynamischUitleg'))}</p>
      ${uurprijs}
      <label class="veldnaam">${esc(t('energie.contractStart'))}<input class="invoer" type="date" data-contract value="${esc(p.contractStart ?? '')}" min="2000-01-01" max="2100-12-31"></label>
      <p class="mini">${esc(t('energie.contractUitleg'))}</p>`)}${blok(t('opbrengst.stroom'), stroomBlok)}${e.gas ? blok(t('opbrengst.gas'), gasPerUur
      ? `<div class="melding" data-gas-per-uur><span class="stip" style="background: var(--mint)"></span><span>${esc(t('energie.gasPerUur'))}</span></div>`
      : `${bedragVeld(t('energie.perM3'), 'gas', p.gas, nl(1.36, 2), '0', true)}<p class="mini">${esc(t('energie.gasTotaal'))}</p>`) : ''}`, `${blok(t('energie.teruglevering'), terugBlok)}${blok(t('energie.vasteKosten'), p.vast.length
      ? `<div class="vast-tel">${posten}${erbijKnoppen}<p class="mini">${esc(t('energie.postUitleg'))}</p></div><div class="vast-wand">${kort}</div>`
      : `<p class="uitleg">${esc(t('energie.geenPosten'))}</p>${erbijKnoppen}<p class="mini">${esc(t('energie.postUitleg'))}</p>`)}`)}`;
}

/* Verwarming */

/**
 * De thermostaat die de ketel stuurt (besluit 167), zoals een Nest. Niets
 * gekozen: het voorstel uit Home Assistant. De radiatoren gaan daarmee aan.
 */
/* Ernaast */

/** De delen met een "Waar vind je het?" (energie.naast.<deel>.waar). Waarvoor dit nodig is ging weg in besluit 344. */
const NAAST = new Set(['panelen', 'zon', 'aansluiting', 'meters', 'prijzen']);

function naast(id) {
  const deel = NAAST.has(id) ? id : 'panelen';
  // De ligging van de panelen gaat meteen in (besluit 157); de zekering, de netmeter en de omvormers na een start.
  const laterZin = { aansluiting: 'energie.zekeringLater', meters: 'energie.later', panelen: 'energie.later' }[id];
  // Met een knop om meteen opnieuw te starten (testerronde, november 2026).
  const later = aInfo?.volgendeStart && laterZin ? `<div class="glas"><h3>${esc(t('regeling.ingaat'))}</h3><p class="geen-marge">${esc(t(laterZin))}</p><button type="button" class="knop boven-8" data-herstart style="align-self: start">${esc(t('basis.herstart'))}</button></div>` : '';
  return `<div class="glas"><h3>${esc(t('energie.waarVind'))}</h3><p class="geen-marge">${esc(t(`energie.naast.${deel}.waar`))}</p></div>${later}`;
}
/* ------------------------------------------------------------ tekenen */

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  if (!aInfo && !eInfo) return;
  // Niet onder de vinger opnieuw opbouwen.
  if (document.activeElement?.matches('input:not([type="date"]):not([type="range"])')) return;
  const nu = groep.tekenDelen(delen());
  // Op de telefoon is de lijst zonder deel in het adres: dan staat er geen deel open.
  const open = location.hash.length > 1 ? nu : null;
  if (open === 'panelen' && vorigDeel !== 'panelen') Object.assign(dakStaat, { scherm: 'alle', concept: null, origineel: null, genomen: false });
  vorigDeel = open;
  const wacht = `<p class="klein">${esc(t('algemeen.laden'))}…</p>`;
  const vorm = {
    panelen: () => (a ? panelenVorm() : wacht),
    zon: () => zonVerdelen.vorm(),
    aansluiting: () => (a ? aansluitingVorm() : wacht),
    meters: () => (e ? metersVorm() : wacht),
    prijzen: () => (e ? prijzenVorm() : wacht),
  }[nu]?.() ?? wacht;
  // Een eigen voorvoegsel per scherm voor de namen in de tekening van boven (besluit 254): wand en telefoon staan allebei in de pagina.
  // Wat schuift (de rechterkolom van Daken en panelen) houdt zijn plek bij opnieuw tekenen.
  $$('[data-vorm]').forEach((el, i) => {
    const plek = [...el.querySelectorAll('.pan-rechts')].map((x) => x.scrollTop);
    el.innerHTML = vorm.replaceAll('dkid-', `dk${i}-`);
    el.querySelectorAll('.pan-rechts').forEach((x, j) => (x.scrollTop = plek[j] ?? 0));
  });
  // Hulp op de plek (besluit 325): onder Waarvoor is dit? het stukje handleiding van dit deel.
  const stukjes = { aansluiting: ['hoofdzekering'], meters: ['meters'], prijzen: ['prijzen'] }[nu] ?? [];
  $$('[data-naast]').forEach((el) => (el.innerHTML = `${naast(nu)}${window.hulp?.naast(stukjes) ?? ''}`));
  if (nu === 'panelen') tekenPanelenHuis();
  // De eerste keer Daken en panelen (besluit 254): een eigen korte rondleiding, als de vlakken er staan.
  if (open === 'panelen' && aInfo?.daken && dakStaat.scherm === 'alle' && !rondjeGeprobeerd) {
    rondjeGeprobeerd = true;
    window.rondleiding?.eigen('daken', dakvlakken.RONDJE);
  }
}

/* ------------------------------------------------------------ bewaren */

/** `ookEnergie`: de uurprijs hoort bij het soort contract (issue 119), dan gaan ze samen in één keer. */
function bewaarAansluiting(ookEnergie = false, zonOok = false) {
  if (ookEnergie && energieFout()) return groep.zegBewaard('fout', energieFout());
  groep.bewaarStraks(async () => {
    const opZon = Object.fromEntries(Object.entries(a.opZon).filter(([, v]) => typeof v === 'boolean'));
    // De netmeter en de omvormers alleen als ze hier gekozen zijn; anders houdt de dienst wat er stond.
    const uit = await groep.stuur('api/aansluiting', { panelen: a.panelen, zekering: a.zekering, tarief: a.tarief, verwarming: a.verwarming, voorkantZon: a.voorkantZon, dak: a.dak, elders: a.elders, daken: a.daken, opZon, opZonUit: a.opZonUit, netmeter: a.netmeter, omvormers: a.omvormers, faseKeuze: a.faseKeuze, laden: a.laden, accu: a.accu });
    if (uit?.ok) {
      aInfo = uit.antwoord;
      // Het dak zoals de dienst het bewaarde: "klopt" en "aanpassen" worden een gewoon dak.
      a.dak = aInfo.antwoorden?.dak ?? null;
      a.daken = aInfo.antwoorden?.daken ?? null;
      teken();
      // Andere vlakken: de zon bij heldere lucht opnieuw (besluit 254).
      if (zonOok) {
        zon = await haal('api/zon').catch(() => zon);
        teken();
      }
    }
    if (uit?.ok && ookEnergie) return stuurEnergie();
    return uit;
  });
}

/** Wat er nog mist voor de prijzen bewaard kunnen worden, of null. */
function energieFout() {
  if (dubbel && e.prijzen.stroomDal == null && !e.prijzen.dynamisch) return t('energie.vulDal');
  const leegBedrag = e.prijzen.vast.find((v) => v.bedrag == null);
  return leegBedrag ? t('energie.vulBedrag', { naam: leegBedrag.naam }) : null;
}

async function stuurEnergie() {
  const uit = await groep.stuur('api/energie', { ...e, bron: e.bron ?? 'zelf' });
  if (uit?.ok) {
    eInfo = { ...eInfo, instellingen: uit.antwoord };
    teken();
  }
  return uit;
}

function bewaarEnergie() {
  if (energieFout()) return groep.zegBewaard('fout', energieFout());
  groep.bewaarStraks(stuurEnergie);
}

/* ------------------------------------------------------------ doen */

/** Daken en panelen bewaren (besluit 254), met de oude antwoorden erbij voor wat die nog leest. */
function bewaarDaken(w) {
  const d = aInfo.daken;
  if (w.geen) {
    a.panelen = { ligging: 'geen', aantal: null, voorkant: null, achterkant: null };
    a.elders = {};
    a.daken = null;
    a.dak = null;
  } else {
    // De gebouwen van boven gaan mee (besluit 254, stap 2a): wat de tekening nu laat zien.
    const gebouwen = w.gebouwen ?? dakvlakken.gebouwenUit(d);
    const omgeving = w.omgeving ?? d.tekening?.omgeving ?? [];
    // Wat elke omvormer hooguit levert (stap 4): wat de bewoner invulde blijft staan.
    const grenzen = w.grenzen ?? a.daken?.grenzen ?? {};
    // Wat de kaarten zeiden blijft staan tot de bewoner opnieuw kijkt.
    const kaartStand = w.kaartStand ?? a.daken?.kaartStand ?? d.kaartStand ?? null;
    // Het dak uit 3D BAG: zolang het hoofdhuis uit 3D BAG komt.
    const uitBag = gebouwen.some((g) => g.soort === 'hoofdhuis' && g.bron === 'kaart' && g.kaart === 'bag3d');
    const kaartDak = !uitBag ? null : w.kaartDak !== undefined ? w.kaartDak : (a.daken?.kaartDak ?? d.kaartDak ?? null);
    a.daken = w.vlakken.length || gebouwen.length ? { vlakken: w.vlakken, voorgevelDeg: d.voorgevelDeg, omvormerW: d.omvormerW, gebouwen, omgeving, ...(Object.keys(grenzen).length ? { grenzen } : {}), ...(kaartStand ? { kaartStand } : {}), ...(kaartDak?.length ? { kaartDak } : {}) } : null;
    const oud = dakvlakken.oudeAntwoorden(w.vlakken, d.voorgevelDeg, a.panelen);
    a.panelen = oud.panelen;
    a.elders = oud.elders;
    // Meteen zo laten zien; de dienst stuurt het daarna terug.
    // Een verschoven blok staat meteen op zijn nieuwe plek (stap 2b); de dienst tekent het daarna precies.
    aInfo = { ...aInfo, daken: { ...d, ...(w.tekening ? { tekening: w.tekening } : {}), kaartStand, kaartDak, bewaard: w.vlakken.length > 0, vlakken: w.vlakken.map((v) => ({ ...v, peakW: Math.round(dakvlakken.piek(v)) })) } };
  }
  teken();
  bewaarAansluiting(false, true);
}

function zetMeters(plek, ids) {
  if (plek === 'afname') e.net.afname = ids;
  else if (plek === 'teruglevering') e.net.teruglevering = ids;
  else if (plek === 'zon') e.zon = ids;
  else if (plek === 'gas') e.gas = ids[0] ?? null;
}
function leesMeters(plek) {
  if (plek === 'afname') return e.net.afname;
  if (plek === 'teruglevering') return e.net.teruglevering;
  if (plek === 'zon') return e.zon;
  return e.gas ? [e.gas] : [];
}
function netDalBij() {
  const net = new Set([...e.net.afname, ...e.net.teruglevering]);
  e.net.dal = (e.net.dal ?? []).filter((id) => net.has(id));
}

document.addEventListener('click', async (ev) => {
  // De dakvlakken in de tekening van boven zijn geen knoppen, maar wel aan te tikken (besluit 254).
  const knop = ev.target.closest('button, [data-dak-dakvlak]');
  if (!knop || knop.disabled) return;
  // Het vraagteken bij Daken en panelen: de rondleiding opnieuw, zoals op Thuis.
  if (knop.hasAttribute('data-dak-uitleg')) {
    if (dakStaat.scherm !== 'alle') {
      Object.assign(dakStaat, { scherm: 'alle', concept: null, origineel: null });
      teken();
    }
    window.rondleiding?.eigen('daken', dakvlakken.RONDJE, true);
    return;
  }
  // Daken en panelen (besluit 254).
  if (a && Object.keys(knop.dataset).some((k) => k.startsWith('dak'))) {
    const wat = dakvlakken.klik(knop, aInfo?.daken, dakStaat);
    if (wat === 'teken') teken();
    else if (wat) bewaarDaken(wat);
    return;
  }
  // Het overzicht van de panelen (besluit 187): een paneel erbij of eraf, een ander dak, zelf aanpassen.
  if (a && knop.dataset.panStap) {
    const d = Number(knop.dataset.d);
    const [s, plek] = knop.dataset.panStap.split(':');
    if (s === 'elders') {
      const n = Math.min(200, (a.elders[plek] ?? 0) + d);
      if (n > 0) a.elders[plek] = n;
      else delete a.elders[plek];
    } else a.panelen[s] = Math.min(200, Math.max(1, (a.panelen[s] ?? 0) + d));
    teken();
    return bewaarAansluiting();
  }
  if (a && knop.dataset.panErbij) {
    a.elders[knop.dataset.panErbij] = 1;
    teken();
    return bewaarAansluiting();
  }
  if (knop.hasAttribute('data-pan-zelf') || knop.hasAttribute('data-pan-klaar')) {
    ligStaat.zelf = knop.hasAttribute('data-pan-zelf');
    return teken();
  }
  // Een omvormer weghalen (testerronde, november 2026); zijn teller gaat mee (ronde Energie).
  if (a && vermogens.klik(knop, aInfo, a)) {
    teken();
    return bewaarAansluiting(tellersVolgen());
  }
  // Een teller die de bewoner zelf koos, weghalen (ronde Energie).
  if (e && knop.dataset.tellerWeg) {
    e.zon = e.zon.filter((id) => id !== knop.dataset.tellerWeg);
    teken();
    return bewaarEnergie();
  }
  // Hoe de panelen liggen (besluit 157).
  if (a && Object.keys(knop.dataset).some((k) => k.startsWith('lig'))) {
    const wat = ligging.klik(knop, aInfo?.ligging, a, ligStaat);
    if (wat) teken();
    if (wat === 'bewaar') bewaarAansluiting();
    return;
  }
  // De hoofdzekering (stap 4, zekering.js): eerst de fasen, dan de ampère.
  if (a) {
    const z = zekering.klik(knop, a.zekering ?? aInfo?.configuratie?.zekering ?? null);
    if (z === 'teken') return teken();
    if (z !== undefined) {
      a.zekering = z;
      teken();
      return bewaarAansluiting();
    }
  }
  // Het soort contract (stap 4, contract.js): één rij, daarna alleen de prijzen die erbij horen.
  const ct = a ? contract.klik(knop) : undefined;
  if (ct !== undefined) {
    a.tarief = contract.tarief(ct);
    dubbel = ct === 'dagnacht';
    let ookEnergie = false;
    if (e && eInfo?.instellingen) {
      if (!dubbel && e.prijzen.stroomDal != null) {
        e.prijzen.stroomDal = null;
        ookEnergie = true;
      }
      // Per uur neemt de uurprijs van Home Assistant over, een vaste prijs zet hem uit (issue 119).
      const dyn = eInfo?.voorstel?.prijzen?.dynamisch;
      if (ct === 'dynamisch' && !e.prijzen.dynamisch && dyn) {
        e.prijzen.dynamisch = JSON.parse(JSON.stringify(dyn));
        ookEnergie = true;
      }
      if ((ct === 'enkel' || ct === 'dagnacht') && e.prijzen.dynamisch) {
        delete e.prijzen.dynamisch;
        ookEnergie = true;
      }
    }
    teken();
    return bewaarAansluiting(ookEnergie);
  }
  if (knop.dataset.kies) {
    const w = JSON.parse(knop.dataset.waarde);
    const s = knop.dataset.kies;
    // De aansluiting.
    if (a && s === 'ligging') {
      // Wie hier de kant kiest, blijft in dit formulier tot Klaar (besluit 187): eerst het aantal.
      a.panelen.ligging = w;
      ligStaat.zelf = true;
      teken();
      return bewaarAansluiting();
    }
    // De prijzen.
    if (e && s === 'dalUren') e.prijzen.dalUren = w;
    else if (e && s === 'dalWeekend') e.prijzen.dalEigen = { ...e.prijzen.dalEigen, weekend: w };
    else return;
    teken();
    return bewaarEnergie();
  }
  // Energie in Home Assistant, om de prijs per uur daar te zetten (issue 119); daarna opnieuw kijken.
  if (knop.hasAttribute('data-uurprijs-ha')) return void app.naarHAScherm('/config/energy');
  if (knop.hasAttribute('data-uurprijs-opnieuw')) return void laadAlles();
  if (!e) return;
  const p = e.prijzen;
  if (knop.dataset.weg) {
    zetMeters(knop.dataset.weg, leesMeters(knop.dataset.weg).filter((x) => x !== knop.dataset.id));
    netDalBij();
  } else if (knop.dataset.tarief) {
    const dal = new Set(e.net.dal ?? []);
    if (dal.has(knop.dataset.tarief)) dal.delete(knop.dataset.tarief);
    else dal.add(knop.dataset.tarief);
    e.net.dal = [...dal];
  } else if (knop.dataset.apparaatWeg != null) {
    e.apparaten.splice(Number(knop.dataset.apparaatWeg), 1);
  } else if (knop.dataset.vastWeg != null) {
    p.vast.splice(Number(knop.dataset.vastWeg), 1);
  } else if (knop.dataset.vastBewerk != null) {
    vastBewerk = knop.dataset.vastBewerk === '1';
    return teken();
  } else if (knop.dataset.vastErbij != null) {
    // Op de wand gaat een nieuwe post meteen naar de hele breedte, om het bedrag in te vullen.
    if (app.zicht() === '#wand') vastBewerk = true;
    const v = VOORSTELLEN.find((x) => x.naam === knop.dataset.vastErbij);
    p.vast.push({ naam: v?.naam ?? t('energie.post.vast'), bedrag: null, per: v?.per ?? 'dag', soort: v?.soort ?? 'stroom' });
    teken();
    // Meteen het bedrag invullen; bewaard wordt pas als er een bedrag staat.
    requestAnimationFrame(() => document.querySelector(`${app.zicht()} [data-vast="bedrag"][data-i="${p.vast.length - 1}"]`)?.focus());
    return;
  } else if (knop.hasAttribute('data-overnemen')) {
    const v = JSON.parse(JSON.stringify(eInfo.voorstel));
    // Met de uurprijs, als Home Assistant er een kent (testerronde, november 2026).
    e = aanvullen({ ...v, prijzen: { ...p, stroom: p.stroom ?? v.prijzen.stroom, gas: p.gas ?? v.prijzen.gas, teruglevering: p.teruglevering ?? v.prijzen.teruglevering, ...(v.prijzen.dynamisch ? { dynamisch: v.prijzen.dynamisch } : {}) } });
    // De omvormer zoals Home Assistant hem bij de panelen gebruikt (ronde Energie): dat vermogen van nu.
    const omv = omvormersUitHa();
    if (a && omv.length && JSON.stringify(omv) !== JSON.stringify(vermogens.zonNu(aInfo, a))) {
      a.omvormers = omv;
      teken();
      return bewaarAansluiting(true);
    }
  } else if (knop.hasAttribute('data-uurprijs') || knop.hasAttribute('data-uurprijs-uit')) {
    const aan = knop.hasAttribute('data-uurprijs');
    if (aan) {
      e.prijzen.dynamisch = JSON.parse(JSON.stringify(eInfo.voorstel.prijzen.dynamisch));
      // Een prijs per uur kent geen normaal en dal (issue 126).
      dubbel = false;
      e.prijzen.stroomDal = null;
    } else delete e.prijzen.dynamisch;
    // Het soort contract gaat mee (issue 119).
    const tarief = aan ? 'dynamisch' : 'vast';
    if (a && a.tarief !== tarief) {
      a.tarief = tarief;
      teken();
      return bewaarAansluiting(true);
    }
  } else return;
  teken();
  bewaarEnergie();
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (ligging.verander(t, ligStaat)) return teken();
  const dak = dakvlakken.verander(t, dakStaat, aInfo?.daken);
  if (dak === 'teken') return teken();
  if (dak) return bewaarDaken(dak);
  // De netmeter en de omvormers (testerronde, november 2026); de teller volgt de omvormer (ronde Energie).
  if (a && vermogens.verander(t, aInfo, a)) {
    teken();
    return bewaarAansluiting(tellersVolgen());
  }
  if (e && t.hasAttribute('data-teller-erbij')) {
    if (!t.value) return;
    e.zon = [...e.zon, t.value];
    teken();
    return bewaarEnergie();
  }
  // De aansluiting.
  const z = a ? zekering.verander(t, a.zekering ?? aInfo?.configuratie?.zekering ?? null) : undefined;
  if (z !== undefined) {
    a.zekering = z;
    teken();
    return bewaarAansluiting();
  }
  if (t.dataset.aantal && a) {
    a.panelen[t.dataset.aantal] = t.value === '' ? null : Math.round(Number(t.value));
    return bewaarAansluiting();
  }
  // De meters en prijzen.
  if (!e) return;
  const p = e.prijzen;
  if (t.dataset.meer) {
    if (!t.value) return;
    if (t.dataset.meer === 'apparaat') e.apparaten.push({ id: t.value, naam: naamVan(t.value).slice(0, 40) });
    else {
      zetMeters(t.dataset.meer, [...leesMeters(t.dataset.meer), t.value]);
      if ((t.dataset.meer === 'afname' || t.dataset.meer === 'teruglevering') && raadDal(t.value)) e.net.dal = [...(e.net.dal ?? []), t.value];
    }
    teken();
  } else if (t.dataset.prijs) {
    const v = t.value === '' ? null : Number(t.value);
    const [x, y] = t.dataset.prijs.split('.');
    if (y) p[x][y] = v;
    else p[x] = v;
    t.classList.toggle('leeg', v == null && t.classList.contains('leeg'));
  } else if (t.dataset.daleigen) {
    // Eigen daltijden (besluit 178): van en tot verschillend, anders blijft het zoals het was.
    const d = { ...p.dalEigen, [t.dataset.daleigen]: Number(t.value) };
    if (d.van === d.tot) {
      t.value = String(p.dalEigen[t.dataset.daleigen]);
      return;
    }
    p.dalEigen = d;
  } else if (t.hasAttribute('data-contract')) {
    p.contractStart = /^\d{4}-\d{2}-\d{2}$/.test(t.value) ? t.value : null;
  } else if (t.dataset.vast) {
    const post = p.vast[Number(t.dataset.i)];
    if (!post) return;
    if (t.dataset.vast === 'bedrag') {
      let v = t.value === '' ? null : Number(t.value);
      // Een vermindering of korting is een aftrek, ook als hij zonder min is ingevuld.
      if (v != null && v > 0 && /vermindering|korting|teruggave|reduction|discount|rebate/i.test(post.naam)) v = -v;
      post.bedrag = v;
      if (v != null && String(v) !== t.value) t.value = String(v);
    } else if (t.dataset.vast === 'naam') post.naam = t.value.trim() || post.naam;
    else post[t.dataset.vast] = t.value;
  } else if (t.dataset.apparaatnaam != null) {
    const x = e.apparaten[Number(t.dataset.apparaatnaam)];
    if (x) x.naam = t.value.trim() || x.naam;
  } else return;
  bewaarEnergie();
});

// Na het invullen van een veld de delen links bijwerken (de stip en de zin).
// Alleen na een veld: een knop die de focus verliest (bij vegen door een lijst) tekende anders alles opnieuw.
document.addEventListener('focusout', (ev) => {
  if (ev.target?.matches?.('input, select, textarea')) setTimeout(teken, 0);
});

/* ------------------------------------------------------------ starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
zonVerdelen.na = teken;
void zonVerdelen.laad();
addEventListener('standwissel', teken);
addEventListener('hashchange', teken);

app.start('instellingen');
void laadAlles();
