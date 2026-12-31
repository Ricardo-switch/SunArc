/*
 * Apparaten, in ontwerp 2 (besluit 104; schets Wand-Apparaten-Nu, besluit 140).
 * Het nu, naast Vandaag dat de tijd is: per apparaat een kaart met wat het
 * doet, wat het nu vraagt, wat het vandaag gebruikte en welk deel op eigen
 * zon, of hoe lang het aan stond als er geen meter is. Wat iets doet, staat
 * bovenaan. Een uitstelbaar apparaat kiest hier "klaar voor" (besluit 101), een
 * jacuzzi "klaar om" (besluit 186). De zinnen en de keuzes komen kant-en-klaar van de dienst
 * (besluit 94); de pagina zet ze neer en rekent alleen de resterende tijd uit.
 *
 * Sinds besluit 294 in soorten (Klimaat, Licht, Zonwering, Warm water en bad, Witgoed,
 * Auto en laden, Thuisaccu, Stekkers), met bovenaan een rij om te springen,
 * en alle lampen per kamer met een schakelaar. De pagina mag op de wand scrollen.
 *
 * Eerlijk over wat er is (besluit 104): een batterij of een auto staat hier pas
 * als het huis er een heeft. De tijd kiezen gaat naar de dienst, nooit naar
 * Home Assistant.
 */
'use strict';

const { $$, nl, esc, klokVan, haal, deur } = app;
// De teksten staan in kit/teksten.*.js (besluit 185).
const { t } = taal;

let state = null;
let vandaag = null;
let zon = null;
let aansluiting = null;
let huisData = null;
/** De schakelaars met de keuzes van de bewoner (besluit 297), en of SunArc ze hier kan bedienen. */
let schakelaarData = null;
/** De slimme stekkers (besluit 264), voor het getal op Toevoegen. */
let stekkerLijst = [];
/** Zijn de gegevens een keer binnen? De stand (`app.live`) komt soms eerder, en dan klopt het getal op Toevoegen nog niet. */
let allesBinnen = false;
let opbrengst = null;
/** Alle camera's uit Home Assistant, met hoe vaak ze vandaag iets zagen. */
let camData = null;
/** Het antwoord op de laatste keuze per apparaat, tot het volgende besluit het overneemt. */
const gezegd = new Map();

async function laadAlles() {
  const [s, v, z, a, h, o, sch, st] = await Promise.allSettled([haal('api/state'), haal('api/vandaag'), haal('api/zon'), haal('api/aansluiting'), haal('api/huis'), haal('api/opbrengst?soort=dag'), haal('api/schakelaars'), haal('api/stekker'), haal('api/cameras?alle=1').then((x) => (camData = x)).catch(() => null)]);
  if (h.status === 'fulfilled') huisData = h.value;
  if (sch.status === 'fulfilled') schakelaarData = sch.value;
  if (st.status === 'fulfilled') stekkerLijst = st.value?.stekkers ?? [];
  if (o.status === 'fulfilled') opbrengst = o.value;
  if (s.status === 'fulfilled') state = s.value;
  if (v.status === 'fulfilled') vandaag = v.value;
  if (z.status === 'fulfilled') zon = z.value;
  if (a.status === 'fulfilled') aansluiting = a.value;
  allesBinnen = true;
  teken();
  void camPlaatjes();
}

/* ------------------------------------------------------------ de ring */

const RING = 2 * Math.PI * 27;

function ring({ deel = 0, kleur = '#F7B548', tekst = '', label = '', gestippeld = false, binnen = false }) {
  const spoor = gestippeld
    ? `<circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="2" stroke-dasharray="4 6"/>`
    : `<circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="6"/>`;
  const boog = deel > 0 ? `<circle cx="32" cy="32" r="27" fill="none" stroke="${kleur}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(deel * RING).toFixed(1)} ${RING.toFixed(1)}" transform="rotate(-90 32 32)"/>` : '';
  const kern = binnen ? `<circle cx="32" cy="32" r="11" fill="none" stroke="#B8C4CF" stroke-width="3"/>` : '';
  const woord = tekst ? `<text x="32" y="37" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="600" font-size="15" fill="#EEF3F7">${esc(tekst)}</text>` : '';
  return `<svg class="ring" viewBox="0 0 64 64" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${spoor}${boog}${kern}${woord}</svg>`;
}

const duurTekst = (min) => (min >= 60 ? t('thuis.apparaat.uren', { u: Math.floor(min / 60), m: String(Math.round(min % 60)).padStart(2, '0') }) : t('thuis.apparaat.minuten', { m: Math.max(1, Math.round(min)) }));

/* ------------------------------------------------------- een apparaat */

/**
 * Wanneer een draaiend apparaat begon en klaar is. Draait hij nog, dan is de
 * laatste strook van vandaag open: zijn begin is de start. Klaar is de start
 * plus de duur van het programma, zoals het apparaat die meldt.
 */
function looptijd(d) {
  const spans = (vandaag?.uitstelbaar ?? []).find((u) => u.id === d.id);
  const laatste = spans?.draaide?.[spans.draaide.length - 1];
  const open = d.stand === 'running' && laatste && Date.now() - laatste.totMs < 5 * 60_000 && laatste.vanMs > (vandaag?.vanMs ?? 0);
  if (!open) return null;
  // De resterende tijd van het apparaat gaat voor de duur van het programma (besluit 167).
  return { start: laatste.vanMs, klaar: d.restMin != null ? Date.now() + d.restMin * 60_000 : d.duurMin ? laatste.vanMs + d.duurMin * 60_000 : null };
}

function kaart(d) {
  const spans = (vandaag?.uitstelbaar ?? []).find((u) => u.id === d.id);
  const nu = Date.now();
  const start = looptijd(d)?.start ?? null;
  const zouOm = spans?.zouStarten?.[0]?.vanMs;

  let boven;
  let toon = '';
  let zin = d.zin;
  let rest = null;
  if (d.stand === 'running' && d.klaarSindsMs != null) {
    // Klaar met drogen; de trommel draait nog tegen kreuken (besluit 167). Dat zegt de kop van de dienst.
    toon = 'mint-t';
    boven = ring({ deel: 1, kleur: '#6EE7B7', tekst: '✓', label: t('vandaag.isKlaar', { naam: d.naam }) });
  } else if (d.stand === 'running') {
    toon = 'zon-t';
    const klaarOm = looptijd(d)?.klaar ?? null;
    if (start != null && klaarOm != null) {
      const gelopen = (nu - start) / 60_000;
      const over = Math.max(0, (klaarOm - nu) / 60_000);
      const klaar = klaarOm;
      boven = ring({ deel: Math.min(1, gelopen / Math.max(1, gelopen + over)), tekst: duurTekst(over), label: t('apparaten.nogMinuten', { naam: d.naam, n: Math.round(over) }) });
      toon = 'zon-t';
      zin = `${t('apparaten.begon', { klok: klokVan(start) })}${zouOm != null && zouOm < start ? ` ${t('apparaten.zou', { klok: klokVan(zouOm) })}` : ''}`;
      rest = over > 0 ? { van: nu, tot: klaar } : null;
      d = { ...d, kop: t('apparaten.klaarRond', { kop: d.kop, klok: klokVan(klaar) }) };
    } else {
      boven = ring({ deel: 1, label: t('kamer.draait', { naam: d.naam }) });
    }
  } else if (d.stand === 'would_start') {
    toon = 'zon-t';
    boven = ring({ gestippeld: true, binnen: true, deel: 0.08 });
  } else if (d.stand === 'waiting') {
    boven = ring({ gestippeld: true, binnen: true });
  } else {
    boven = ring({ gestippeld: true });
  }
  void rest;
  const draaide = (spans?.draaide ?? []).reduce((som, x) => som + (x.totMs - x.vanMs), 0);
  // Draait hij, dan zette de bewoner hem aan: SunArc start nog niets zelf (de schaduw,
  // besluit 64). Dan niet "Start op zon", dat las alsof de zon hem startte.
  // Zonder panelen (besluit 416) start SunArc hem op tijd, niet op zon.
  const zonder = app.huisSoort()?.zon === false;
  const label = d.stand === 'running' && !d.doorSmartClimate ? `<span class="label">${esc(t('apparaten.zelfGestart'))}</span>` : `<span class="label zon">${esc(t(zonder ? 'apparaten.startOpTijd' : 'apparaten.startOpZon'))}</span>`;
  const el = document.createElement('section');
  el.className = 'glas app';
  el.dataset.actief = String(d.stand === 'running' || d.stand === 'would_start' || d.stand === 'waiting');
  // Voor de kop van de soort (besluit 293): wachten op zon is niet hetzelfde als bezig.
  el.dataset.wacht = String(d.stand === 'would_start' || d.stand === 'waiting');
  el.dataset.wachtzon = el.dataset.wacht;
  el.innerHTML = `
    <div class="boven">${boven}<div><b>${esc(d.naam)}</b><span class="klein ${toon}">${esc(d.kop)}</span></div></div>
    <p class="mini zin">${esc(zin)}</p>
    <div class="labels">${label}</div>
    <div class="vandaag"><span>${esc(t('w.vandaag'))}</span><b>${esc(draaide > 0 ? t('apparaten.gedraaid', { duur: uren(draaide) }) : t('apparaten.nietGedraaid'))}</b></div>`;

  // Een tik opent altijd het blad (besluit 245): wacht hij op zon, dan uiterlijk klaar en Nu starten
  // (besluit 238); anders hoe je hem klaarzet, zodat je ziet dat er iets mee kan.
  el.dataset.blad = 'witgoed';
  el.dataset.wg = d.id;
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', t(d.kanKiezen ? 'witgoed.openBlad' : 'witgoed.openUitleg', { naam: d.naam }));
  const startWijze = witgoedStartVan(d.id);
  const regel = (tekst) => el.querySelector('.zin').insertAdjacentHTML('afterend', `<p class="mini wg-regel">${esc(tekst)}</p>`);
  if (d.kanKiezen && d.klaarVoor) regel(t('witgoed.klaarVoorKort', { klok: d.klaarVoor }));
  else if (!d.kanKiezen && d.stand !== 'running') {
    // De stap op de machine van dit merk (besluit 415): Remote Start, Smart Control of MobileStart.
    const knop = hand.witgoedKnop(startWijze);
    regel(hand.zelfStarten(startWijze) ? t('witgoed.kaartZelf') : knop ? t('witgoed.kaartStap', { knop, hoe: t(zonder ? 'witgoed.opTijd' : 'w.opZon2') }) : t('witgoed.hoeKlaarzetten'));
    // De regel zegt het dan al, met de knop van het merk: de algemene zin met "op afstand starten" kan weg.
    if (knop || hand.zelfStarten(startWijze)) el.querySelector('.zin')?.remove();
  }
  witgoedNu.set(d.id, { ...d, start: startWijze });
  return el;
}

/** Een apparaat uit het huis, in een kamer of zonder kamer. */
function huisApparaat(id) {
  for (const e of huisData?.etages ?? []) for (const r of e.ruimtes ?? []) for (const a of r.apparaten ?? []) if (a.id === id) return a;
  return (huisData?.zonderRuimte ?? []).find((a) => a.id === id) ?? null;
}
/** Hoe dit witgoed start (besluit 415), uit het huis: de koppeling, de manier en wat er mist. */
const witgoedStartVan = (id) => huisApparaat(id)?.witgoedStart ?? null;

/** Het witgoed op de kaarten, voor het blad. */
const witgoedNu = new Map();
/** Van Te doen (apparaten.html#wg-droger): dat blad meteen open, één keer. */
let wgUitAdres = location.hash.startsWith('#wg-') ? decodeURIComponent(location.hash.slice(4)) : null;
let bladUitAdres = /^#(laden|accu)/.test(location.hash) ? decodeURIComponent(location.hash.slice(1)) : null;
/** Van het blad Wat er meespeelt (besluit 367): apparaten.html#klimaat-climate.beneden opent dat apparaat, één keer. */
let klimaatUitAdres = location.hash.startsWith('#klimaat-') ? decodeURIComponent(location.hash.slice(9)) : null;
function openUitAdres() {
  if (klimaatUitAdres) {
    const id = klimaatUitAdres;
    klimaatUitAdres = null;
    void hand.openen(id);
  }
  if (bladUitAdres && aansluiting) {
    const [wat, ...rest] = bladUitAdres.split('-');
    const id = rest.join('-');
    const alle = aansluiting.laden?.apparaten ?? [];
    // Het lijstpaneel is weg (stap 4): zonder apparaat naar Toevoegen › Auto en laden of Thuisaccu.
    const doel = wat === 'accu' ? (huisData?.opslag?.batterij && id !== 'lijst' ? 'accu' : null) : alle.some((x) => x.id === id) ? `laden:${id}` : null;
    bladUitAdres = null;
    if (!doel) return void location.replace(`toevoegen.html#${wat === 'accu' ? 'energie' : 'auto'}`);
    openVrijBlad(doel);
  }
  if (!wgUitAdres || !witgoedNu.has(wgUitAdres)) return;
  void openWitgoed(wgUitAdres);
  wgUitAdres = null;
}

/* ------------------------------------------- de boiler en de jacuzzi */

let tankNr = 0;
/** De tank van de boiler, gevuld tot de temperatuur, met een streep bij het doel op zon (besluit 186). */
function tank(b) {
  const deel = b.temperatuurC == null ? 0.5 : Math.max(0.08, Math.min(1, (b.temperatuurC - 20) / Math.max(1, b.zonC - 20)));
  const hoog = Math.round(52 * deel);
  // Een eigen naam per tekening: wand en telefoon staan allebei in de pagina, en een verborgen verloop tekent niet.
  const id = `tank-${b.id}-${++tankNr}`;
  const tekst = b.temperatuurC == null ? '' : `<text x="32" y="44" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="600" font-size="13" fill="#fff">${esc(nl(b.temperatuurC, 0))}°</text>`;
  const label = b.temperatuurC == null ? b.naam : t('apparaten.tank', { naam: b.naam, temp: nl(b.temperatuurC, 0) });
  return `<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="${esc(label)}"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4d86c9"/><stop offset="0.55" stop-color="#ff9a6b"/><stop offset="1" stop-color="#ff6a3d"/></linearGradient><clipPath id="${id}-v"><rect x="18" y="6" width="28" height="52" rx="12"/></clipPath></defs><rect x="18" y="6" width="28" height="52" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/><g clip-path="url(#${id}-v)"><rect x="18" y="${58 - hoog}" width="28" height="${hoog}" fill="url(#${id})"/></g>${b.bron === 'zon' ? '<path d="M14 13h36" stroke="#F7B548" stroke-width="1.5" stroke-dasharray="3 3"/>' : ''}${tekst}</svg>`;
}

/**
 * Een slimme stekker (besluit 264): het vaste stekkericoon, de naam uit Home
 * Assistant, wat hij nu trekt, en of hij op zon aan zou gaan of uit. SunArc
 * kijkt mee; schakelen doet hij nog niet.
 */
function stekkerKaart(b) {
  const aan = b.stookt;
  // Zoals bij de airco's: op zon of wachtend op zon geel, aan zonder zon gloed.
  const kleur = (aan && b.stand === 'waiting') || b.bron === 'net' ? 'var(--gloed)' : b.stand === 'would_heat' || b.stand === 'waiting' ? 'var(--zon)' : 'var(--net)';
  const kw = b.vermogenW != null && b.vermogenW >= 5 ? `${nl(b.vermogenW / 1000)}<span>${esc(t('apparaten.kwNu'))}</span>` : '';
  const el = document.createElement('section');
  el.className = 'glas app';
  el.dataset.actief = String(aan || b.stand === 'would_heat');
  el.dataset.wacht = String(!aan && b.stand === 'waiting');
  el.dataset.wachtzon = el.dataset.wacht;
  // Met de hand (besluit 265): in zonkleur, met tot wanneer.
  const st = hand.stekker(b.id);
  const metHand = st?.actief;
  // Op zon, echt geschakeld (besluit 267): dan zegt de kop wat er nu gebeurt, niet wat zou.
  const zon = st?.zon;
  const kop = zon?.schakelt && b.stand === 'would_heat' && !aan ? t('apparaten.stekkerGaatAan') : zon?.vanSunArc && aan && b.stand === 'waiting' ? t('apparaten.stekkerGaatUit') : b.kop;
  const zin = zon?.rustTot ? t('apparaten.stekkerRust') : zon?.schakelt && aan && !zon.vanSunArc && b.stand === 'waiting' ? `${b.zin} ${t('apparaten.stekkerZelfAan')}` : b.zin;
  const etiket = zon?.schakelt ? 'apparaten.stekkerSchakelt' : st?.toegelaten ? 'apparaten.stekkerMag' : 'w.sunarcKijktMee';
  el.innerHTML = `
    <div class="kopje"><span class="ik">${iconen.svg('stekker')}</span><div><b>${esc(b.naam)}</b><span class="mini">${esc(t('apparaten.stekker'))}</span></div><div class="kw">${kw}</div></div>
    <div class="stand"><i style="background: ${kleur}"></i>${esc(kop)}</div>
    ${metHand ? `<p class="mini zin" style="color: var(--zon-t); font-weight: 600">${esc(t(metHand.aan ? 'hand.stekkerAanTot' : 'hand.stekkerUitTot', { klok: klokVan(metHand.totMs) }))}</p>` : `<p class="mini zin">${esc(zin)}</p>`}
    <p class="mini etiket">${esc(t(aan ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit'))} · ${esc(t(etiket))}</p>`;
  return stekkerBlad(el, b.id, b.naam);
}

/** Een tik op een stekker opent zijn blad (besluit 265): aan of uit, met een eind. */
function stekkerBlad(el, id, naam) {
  el.dataset.blad = 'stekker';
  el.dataset.stekker = id;
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', t('apparaten.stekkerOpen', { naam }));
  return el;
}

function bufferKaart(b) {
  if (b.soort === 'stekker') return stekkerKaart(b);
  const kleur = b.bron === 'zon' ? '#F7B548' : b.bron === 'net' ? '#ff9a6b' : '#6EE7B7';
  const toon = b.bron === 'zon' ? 'zon-t' : b.bron === 'net' ? 'gloed-t' : b.stand === 'full' ? 'mint-t' : '';
  const deel = b.temperatuurC == null ? 0 : Math.max(0, Math.min(1, (b.temperatuurC - 20) / Math.max(1, b.zonC - 20)));
  const boven = b.soort === 'boiler' ? tank(b) : ring({ deel, kleur, tekst: b.temperatuurC == null ? '' : `${nl(b.temperatuurC, 0)}°`, label: b.temperatuurC == null ? b.naam : t('apparaten.tank', { naam: b.naam, temp: nl(b.temperatuurC, 0) }) });
  const el = document.createElement('section');
  el.className = 'glas app';
  el.dataset.actief = String(b.stand === 'would_heat' || b.stookt);
  el.innerHTML = `
    <div class="boven">${boven}<div><b>${esc(b.naam)}</b><span class="klein ${toon}">${esc(b.kop)}</span></div></div>
    <p class="mini zin">${esc(b.zin)}</p>
    <div class="labels"><span class="label zon">${esc(t('apparaten.warmteOpZon'))}</span></div>`;
  if (b.keuzes.length > 0) {
    const opties = [{ tekst: t('apparaten.geenHaast'), waarde: null }, ...b.keuzes];
    const blok = document.createElement('div');
    blok.innerHTML = `<div class="mini onder-8">${esc(t('apparaten.klaarOm'))}</div><div class="keuze" role="group" aria-label="${esc(t('apparaten.klaarOmVan', { naam: b.naam }))}"></div><p class="mini gezegd geen-marge boven-8" aria-live="polite">${esc(gezegd.get(b.id) ?? '')}</p>`;
    const groep = blok.querySelector('.keuze');
    const antwoord = blok.querySelector('.gezegd');
    for (const o of opties) {
      const knop = document.createElement('button');
      knop.type = 'button';
      knop.textContent = o.tekst;
      knop.setAttribute('aria-pressed', String(o.waarde == null ? b.klaarOm == null : b.klaarOm?.atMs === o.waarde));
      knop.addEventListener('click', () => void kiesKlaarOm(b, o, groep, knop, antwoord));
      groep.append(knop);
    }
    el.append(blok);
  }
  // Een tik op de kaart (niet op een keuze) opent het blad van de boiler of jacuzzi (besluit 298).
  return metBlad(el, `buffer:${b.id}`, b.naam);
}

async function kiesKlaarOm(b, optie, groep, knop, antwoord) {
  antwoord.textContent = t('apparaten.even');
  try {
    const res = await deur('api/klaarom', { id: b.id, klaarOm: optie.waarde });
    if (res === null) return;
    const uit = await res.json().catch(() => ({}));
    const tekst = !res.ok
      ? uit.fout ?? t('kamer.mislukt')
      : optie.waarde
        ? t('apparaten.klaarOmGenoteerd', { tekst: optie.tekst, doel: uit.klaarOm?.targetC ?? b.zonC })
        : t('apparaten.klaarOmWeg', { min: b.ondergrensC });
    if (res.ok) [...groep.children].forEach((x) => x.setAttribute('aria-pressed', String(x === knop)));
    gezegd.set(b.id, tekst);
    antwoord.textContent = tekst;
  } catch {
    antwoord.textContent = t('kamer.geenVerbinding');
  }
}

/* ------------------------------------------------------- het klimaat */

const uren = (ms) => {
  const min = Math.round(ms / 60_000);
  return min < 60 ? t('vandaag.minuten', { n: Math.max(1, min) }) : t('apparaten.uren', { uren: nl(min / 60) });
};
/** De rol van een klimaatapparaat: houdt, zon of kijken (teksten.*.js). */
const ROL = (rol) => t(`apparaten.rol.${rol}`);
const IK = {
  airco: iconen.svg('airco'),
  warm: iconen.svg('boiler'),
};

/** Elk klimaatapparaat in een kamer, met zijn kamer. */
const klimaat = () => (huisData?.etages ?? []).flatMap((e) => (e.ruimtes ?? []).flatMap((r) => (r.apparaten ?? []).filter((a) => a.soort === 'klimaat').map((a) => ({ a, r }))));

/**
 * Een klimaatapparaat nu: wat het doet (uit wat de dienst zegt, of wat Home
 * Assistant meldt), wat het vraagt, en wat het vandaag deed.
 */
function klimaatKaart({ a, r }) {
  const id = a.actuatorId ?? a.id;
  const bew = state?.bewoner?.apparaten?.find((x) => x.actuatorId === id);
  const wacht = (state?.rejected ?? []).find((x) => x.blockedBy === 'insufficient_power_budget' && x.intent?.actuatorId === id && x.intent?.budgetW > 0);
  const code = a.klimaat?.actieCode ?? '';
  const doet = /^(koelt|verwarmt|verwarmt-voor|droogt|ventileert)$/.test(code);
  // Alleen wie op zon wacht, heet zo: een thermostaat die op zijn draaitijd wacht, kreeg ook "Wacht op zon".
  const stand = bew?.soort === 'wait' ? (wacht ? [t('apparaten.wachtZon'), 'var(--zon)'] : [t('w.wacht'), '#8796a8']) : doet ? [huismodel.metHoofdletter(a.klimaat.actie), code === 'koelt' ? 'var(--ijs)' : 'var(--gloed)'] : [huismodel.metHoofdletter(a.stand ?? t('w.onbekend')), 'var(--mint)'];
  // Niet twee keer hetzelfde: de zin begon met de stand ("Verwarmen naar 20° · onder het doel"),
  // en een stand die het doel al noemt ("Automatisch naar 18°") kreeg "Doel 18°." eronder. Een radiatorknop noemt het ook al.
  // Een warmtepomp met een stooklijn of watertemperatuur als doel (testerronde, november 2026): dat zegt hij, geen kamer.
  const soortDoel = a.klimaat?.ha?.doel ?? 'kamer';
  const getalDoel = a.klimaat?.doelC != null ? nl(a.klimaat.doelC, Number.isInteger(a.klimaat.doelC) ? 0 : 1) : null;
  const doel = getalDoel == null ? null : soortDoel === 'stooklijn' ? t('apparaten.stooklijn', { doel: `${a.klimaat.doelC > 0 ? '+' : ''}${getalDoel}` }) : soortDoel === 'water' ? t('apparaten.water', { doel: getalDoel }) : `${getalDoel}°`;
  const standLaag = stand[0].toLowerCase();
  const rest = bew?.tekst?.toLowerCase().startsWith(standLaag) ? bew.tekst.slice(standLaag.length).replace(/^[\s·,.;:–-]+/, '') : bew?.tekst;
  // Twee doelen bij één thermostaat: bovenaan wat het apparaat zelf zegt ("Automatisch naar 18°"),
  // eronder wat SunArc zou doen. Doet het apparaat het niet zelf, dan zegt de zin van wie hij is.
  const vanSC = rest && !doet && bew?.soort !== 'wait' ? t('apparaten.zouKiezen', { wat: rest }) : rest ? `${huismodel.metHoofdletter(rest)}.` : '';
  const zin = bew?.tekst
    ? [vanSC, wacht ? t('apparaten.begintBij', { kw: nl(wacht.intent.budgetW / 1000) }) : ''].filter(Boolean).join(' ')
    : doel && !standLaag.includes(doel) && !(a.radiatorknop && a.standCode !== 'uit' && a.standCode !== 'geen-verbinding') ? t('vandaag.doel', { doel }) : '';
  // Zonder meter niets rechtsboven (besluit 226): een streepje met "geen meter" zei alleen wat er niet is.
  const kw = a.klimaat?.vermogenW != null ? `${nl(a.klimaat.vermogenW / 1000)}<span>${esc(t('apparaten.kwNu'))}</span>` : '';
  // Vandaag: uit de kWh-meter van het apparaat (Opbrengst), anders hoe lang het aan stond.
  const meter = (opbrengst?.apparaten ?? []).find((m) => m.id === a.klimaat?.energieMeter);
  const aan = (vandaag?.apparaten ?? []).find((x) => x.actuatorId === id)?.huidig ?? [];
  const aanMs = aan.reduce((som, x) => som + (x.totMs - x.vanMs), 0);
  const zonPct = meter && meter.kwh > 0 ? Math.round((meter.zonKwh / meter.kwh) * 100) : 0;
  const vandaagKop = `<span>${esc(t('w.vandaag'))}</span>`;
  const dag = meter
    ? `<div class="vandaag">${vandaagKop}<b>${esc(t('apparaten.eigenZon', { kwh: nl(meter.kwh), pct: zonPct }))}</b></div><div class="verdeel"><i style="width: ${zonPct}%; background: var(--zon)"></i><i style="width: ${100 - zonPct}%; background: #8796a8"></i></div>`
    : `<div class="vandaag">${vandaagKop}<b>${esc(aanMs > 0 ? t('apparaten.aan', { duur: uren(aanMs) }) : t('apparaten.nietAan'))}</b></div>`;
  // Gewone tekst in één regel, geen etiketjes (besluit 228): "Houdt op temperatuur · filter 20%".
  const labels = [a.klimaat?.rol ? ROL(a.klimaat.rol) : '', a.klimaat?.filter?.pct != null ? t('w.filter', { pct: a.klimaat.filter.pct }) : ''].filter(Boolean).join(' · ');
  // Kan hij op zon maar staat hij er niet op: de weg erheen, naar De zon verdelen (besluit 345: daar staat op zon).
  // Alleen met een kamer of zone bij Klimaat (een zone met eigen regeling, zoals de zithoek): anders is er daar niets te kiezen.
  const klimaatKamer = (r.zones ?? []).find((z) => z.id === a.zone)?.regeling?.zoneId ?? r.zoneId ?? null;
  const naarZon = app.huisSoort()?.zon !== false && klimaatKamer && a.klimaat?.rol && a.klimaat.rol !== 'zon' && huismodel.kanOpZon(a, huisData, aansluiting?.antwoorden?.verwarming ?? null)
    ? `<span class="mini opzon" data-opzon-klimaat="energie.html#zon">${esc(t('apparaten.opZonBijZon'))} ›</span>`
    : '';
  // Een groep, geen link: er staat een eigen knop in (Klopt iets niet?), en een knop in een link kan niet.
  // De link naar de kamer zit op de naam en ligt over de hele kaart.
  const el = document.createElement('div');
  el.className = 'glas app';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', a.naam);
  const naarKamer = `kamer.html#${encodeURIComponent(r.id)}/${encodeURIComponent(a.id)}`;
  el.dataset.actief = String(doet || bew?.soort === 'wait');
  el.dataset.wacht = String(!doet && bew?.soort === 'wait');
  el.dataset.wachtzon = String(!doet && bew?.soort === 'wait' && !!wacht);
  // Alleen "SunArc zou: …": dan kan hij samen met de andere kaarten bovenaan (besluit 226).
  if (vanSC && zin === vanSC && rest && !doet && bew?.soort !== 'wait') el.dataset.zou = rest;
  // Met de hand (besluit 235): in zonkleur, met wanneer het terug gaat. Een tik opent het blad (besluit 238).
  const bijHand = hand.bij({ actuatorId: id, id: a.id });
  const metHand = bijHand?.actief ? bijHand : null;
  if (bijHand) {
    // Geen link naar de kamer, maar het blad hier.
    el.dataset.blad = 'klimaat';
    el.dataset.klimaat = bijHand.id;
    el.tabIndex = 0;
    el.setAttribute('aria-label', t('w.openen', { naam: a.naam }));
  }
  el.innerHTML = `
    <div class="kopje"><span class="ik${a.klimaat?.kanKoelen ? '' : ' warm'}">${a.klimaat?.kanKoelen ? IK.airco : IK.warm}</span><div><b>${bijHand ? esc(a.naam) : `<a class="kaartlink" href="${naarKamer}">${esc(a.naam)}</a>`}</b><span class="mini">${esc(r.naam)}</span></div><div class="kw">${kw}</div></div>
    <div class="stand"><i style="background: ${stand[1]}"></i>${esc(stand[0])}</div>
    ${metHand ? `<p class="mini zin" style="color: var(--zon-t); font-weight: 600">${esc(huismodel.metHoofdletter(hand.nuZin(metHand)))}</p>` : zin ? `<p class="mini zin">${esc(zin)}</p>` : ''}
    ${labels ? `<p class="mini etiket">${esc(labels)}</p>` : ''}
    ${naarZon}
    ${dag}
    <button type="button" class="meld-app" data-meld-probleem data-apparaat="${esc(a.id)}" data-naam="${esc(a.naam)}">${esc(t('melden.klopt'))}</button>`;
  return el;
}

/*
 * De auto en de thuisbatterij (besluit 182): hoe vol, wat ze doen en met
 * hoeveel. Alleen lezen; een tik op de kaart op Thuis komt hier uit
 * (apparaten.html#auto, #batterij).
 */
const LADING_IK = {
  auto: iconen.svg('auto'),
  batterij: iconen.svg('batterij'),
};
/**
 * De thuisaccu in de schaduw (besluit 274): laadt hij met zon, dan wat SunArc
 * zou aanzetten als dat zon over was. Alleen kijken; er gaat niets naar het huis.
 */
function accuSchaduwZin() {
  const a = state?.bewoner?.accu;
  if (!a) return null;
  const kw = nl(a.zonKw);
  const wat = a.zou.length > 1 ? `${a.zou.slice(0, -1).join(', ')} ${t('tk.en')} ${a.zou.at(-1)}` : a.zou[0];
  return a.zou.length ? t('apparaten.accuSchaduw', { kw, wat }) : t('apparaten.accuSchaduwNiets', { kw });
}

/** Met de maat (besluit 275): hoeveel kWh erin zit, en hoe laat hij vol is of hoe lang hij het huis nog voedt. */
function accuMaatZin(b) {
  if (b?.maatKWh == null || b.nogKWh == null) return '';
  const deel = t('apparaten.accuNog', { nog: nl(b.nogKWh), maat: nl(b.maatKWh, b.maatKWh % 1 ? 1 : 0) });
  const erbij = b.volOm ? t('apparaten.accuVolOm', { tijd: window.taal.klok(Date.parse(b.volOm)) }) : b.urenNog != null ? t('apparaten.accuUren', { uren: nl(b.urenNog) }) : '';
  return [deel, erbij].filter(Boolean).join(' · ');
}

/** Bij meer accu's (besluit 275): elk een regel met hoe vol en wat hij doet. */
function accuRegels(lijst) {
  if (!lijst || lijst.length < 2) return '';
  const doet = (b) => (b.stand === 'laadt' ? t('auto.stand.laadt') : b.stand === 'levert' ? t('apparaten.levert') : b.stand === 'rust' ? t('thuis.lading.rust') : '');
  return `<div class="accuregels">${lijst.map((b) => `<div class="accuregel"><b>${esc(b.naam)}</b><span>${esc([b.pct != null ? `${nl(b.pct, 0)}%` : null, doet(b), b.vermogenW != null && Math.abs(b.vermogenW) >= 50 ? `${nl(Math.abs(b.vermogenW) / 1000)} kW` : null].filter(Boolean).join(' · '))}</span></div>`).join('')}</div>`;
}

function ladingKaart(soort, o) {
  const w = o.vermogenW;
  const kw = w != null && Math.abs(w) >= 50 ? `${nl(Math.abs(w) / 1000)}<span>${esc(t(soort === 'batterij' && w < 0 ? 'apparaten.kwNaarHuis' : 'apparaten.kwLaden'))}</span>` : '–<span>kW</span>';
  const [sleutel, kleur] =
    soort === 'auto'
      ? o.laadt ? ['auto.stand.laadt', 'var(--mint)'] : o.aangesloten === true ? ['thuis.lading.aangesloten', 'var(--net)'] : o.aangesloten === false ? ['thuis.lading.nietAangesloten', 'var(--net)'] : ['w.onbekend', 'var(--net)']
      : o.stand === 'laadt' ? ['auto.stand.laadt', 'var(--zon)'] : o.stand === 'levert' ? ['apparaten.levert', 'var(--violet)'] : o.stand === 'rust' ? ['thuis.lading.rust', 'var(--net)'] : ['w.onbekend', 'var(--net)'];
  const tekst = t(sleutel);
  const pct = o.pct == null ? null : Math.max(0, Math.min(100, o.pct));
  const zin = soort === 'auto'
    ? [o.bereikKm != null ? t('apparaten.bereik', { km: nl(o.bereikKm, 0) }) : '', o.pct == null ? t('apparaten.laadpaal') : ''].filter(Boolean).join(' ')
    : [accuMaatZin(o), accuSchaduwZin() ?? t('apparaten.batterijKijkt')].filter(Boolean).join(' ');
  const lijstAccus = soort === 'batterij' ? huisData?.opslag?.batterijen : null;
  const naam = lijstAccus?.length > 1 ? t('apparaten.accuSamen', { n: lijstAccus.length }) : o.naam;
  // De auto opent zijn blad (besluit 318), met de weg naar de pagina Auto erin.
  const el = document.createElement('div');
  el.className = 'glas app';
  el.dataset.lading = soort;
  el.dataset.actief = String(soort === 'auto' ? !!o.laadt : o.stand === 'laadt' || o.stand === 'levert');
  el.innerHTML = `
    <div class="kopje"><span class="ik">${LADING_IK[soort]}</span><div><b>${esc(naam)}</b><span class="mini">${esc(t(soort === 'auto' ? 'w.deAuto' : 'apparaten.thuisbatterij'))}</span></div><div class="kw">${kw}</div></div>
    <div class="stand"><i style="background: ${kleur}"></i>${esc(tekst)}</div>
    <div class="vandaag"><span>${esc(t('apparaten.lading'))}</span><b>${pct == null ? esc(t('w.onbekend2')) : `${nl(pct, 0)}%`}</b></div>
    <div class="verdeel"><i style="width: ${pct ?? 0}%; background: ${kleur}"></i></div>
    ${accuRegels(lijstAccus)}
    ${zin ? `<p class="mini zin">${esc(zin)}</p>` : ''}`;
  // De thuisaccu en de auto openen hun blad (besluit 298 en 318).
  if (soort === 'batterij') return metBlad(el, 'accu', naam);
  return metBlad(el, `laden:${o.id}`, naam);
}

/**
 * De auto bij Auto en laden (ronde Energie, schets Wand-Energie-Ronde #auto):
 * een tik op de kaart opent de pagina Auto, Instellen opent het blad. Hoe vol,
 * met de laadgrens als streepje, wat hij doet en sinds wanneer, het bereik en de
 * laadgrens in een zin.
 */
function autoKaart(o) {
  const href = `auto.html#${encodeURIComponent(o.id)}`;
  const weg = o.thuis === false;
  const [sleutel, kleur] = weg
    ? ['auto.stand.weg', 'var(--zacht)']
    : o.paalOfflineSinds
      ? ['auto.stand.offline', 'var(--gloed)']
      : o.wachtOpPasje
        ? ['auto.stand.pasje', 'var(--gloed)']
        : o.laadt
          ? ['auto.stand.laadt', 'var(--mint)']
          : o.aangesloten === true
            ? ['thuis.lading.aangesloten', 'var(--net)']
            : o.aangesloten === false
              ? ['thuis.lading.nietAangesloten', 'var(--net)']
              : ['w.onbekend', 'var(--net)'];
  const sindsIso = weg ? o.wegSinds : o.aangesloten === true ? o.kabelSinds : null;
  const sinds = sindsIso && Number.isFinite(Date.parse(sindsIso)) ? t('thuis.open.sinds', { tijd: app.wanneer(Date.parse(sindsIso)) }) : '';
  const w = o.vermogenW;
  const kw = o.laadt && w != null && Math.abs(w) >= 50 ? ` · ${nl(Math.abs(w) / 1000)} kW` : '';
  const pct = o.pct == null ? null : Math.max(0, Math.min(100, o.pct));
  const grens = o.laadgrens != null ? Math.max(0, Math.min(100, o.laadgrens)) : null;
  const zin = [
    o.bereikKm != null ? t('auto.bereik', { km: nl(o.bereikKm, 0) }) : '',
    grens != null ? t(o.laadgrensZelf ? 'apparaten.auto.grensZelf' : 'apparaten.auto.grens', { pct: nl(grens, 0) }) : '',
  ].filter(Boolean).join(' · ');
  const el = document.createElement('div');
  el.className = 'glas app autokaart';
  el.dataset.lading = 'auto';
  el.dataset.actief = String(!!o.laadt);
  el.innerHTML = `
    <div class="kopje"><span class="ik" style="background: rgba(110, 231, 183, 0.14); color: #6ee7b7">${LADING_IK.auto}</span><div><b><a class="kaartlink" href="${esc(href)}">${esc(o.naam)}</a></b><span class="mini">${esc(o.paalNaam ?? t('w.deAuto'))}</span></div><div class="kw">${pct == null ? '–' : `${nl(pct, 0)}%`}</div></div>
    <div class="stand"><i style="background: ${kleur}"></i>${esc(t(sleutel))}${sinds ? `<span class="mini">· ${esc(sinds)}</span>` : ''}${esc(kw)}</div>
    <div class="autobalk"><i style="width: ${pct ?? 0}%; background: ${o.laadt ? 'var(--mint)' : '#6ee7b7'}"></i>${grens != null && grens < 100 ? `<s style="left: ${grens}%"></s>` : ''}</div>
    ${pct == null ? `<p class="mini zin">${esc(t('apparaten.laadpaal'))}</p>` : ''}
    ${zin ? `<p class="mini zin">${esc(zin)}</p>` : ''}
    <div class="autovoet"><span class="pagina">${esc(t('apparaten.auto.pagina'))} ›</span><button type="button" class="instel" data-vrij="laden:${esc(o.id)}">${esc(t('w.instellen'))}</button></div>`;
  return el;
}

/** Een laadpaal bij Auto en laden (besluit 318): een tik opent zijn blad, waar je hem instelt. */
function paalKaart(x) {
  const el = document.createElement('div');
  el.className = 'glas app';
  el.dataset.actief = 'false';
  el.innerHTML = `
    <div class="kopje"><span class="ik">${iconen.svg('laadpaal')}</span><div><b>${esc(x.naam)}</b><span class="mini">${esc(t('laden.rol.laadpaal'))}</span></div></div>
    <p class="mini zin">${esc(x.stroomA ? t('laden.paalKan', { min: x.stroomA.min, max: x.stroomA.max }) : t('laden.paalKanNiet'))}</p>`;
  return metBlad(el, `laden:${x.id}`, x.naam);
}

/** Een apparaat dat de dienst vond maar dat (nog) niet op zon staat. */
function nietOpZon(a) {
  // Een huis zonder panelen: geen "Niet op zon" en geen weg naar De zon verdelen, alleen de naam.
  const metZon = app.huisSoort()?.zon !== false;
  // Een stekker opent zijn blad, ook als hij niet op zon staat (besluit 265).
  if (a.soort === 'stekker') {
    const s = hand.stekker(a.id);
    const el = document.createElement('section');
    el.className = 'glas app niet';
    el.innerHTML = `
    <div class="kopje"><span class="ik">${iconen.svg('stekker')}</span><div><b>${esc(a.naam)}</b>${metZon ? `<span class="mini">${esc(t('apparaten.nietOpZon'))}</span>` : ''}</div></div>
    ${s?.actief ? `<p class="mini zin" style="color: var(--zon-t); font-weight: 600">${esc(hand.stekkerZin(s))}</p>` : metZon ? `<p class="mini zin">${esc(t('apparaten.stekkerOpZon'))}</p>` : ''}`;
    return stekkerBlad(el, a.id, a.naam);
  }
  const el = document.createElement('section');
  el.className = 'glas app niet';
  // Zonder panelen (besluit 416): wat hij nu doet, en dat SunArc hem op tijd kan starten. Eerst stond er alleen de naam.
  const witgoed = soortVanGevonden(a.soort) === 'witgoed';
  const stand = huisApparaat(a.id)?.stand ?? null;
  const onder = metZon ? `<p class="mini zin">${esc(t('apparaten.zetOpZon'))}</p>` : witgoed ? `<p class="mini wg-regel">${esc(t('witgoed.kaartOpTijd'))}</p>` : '';
  el.innerHTML = `
    <div class="boven">${ring({ gestippeld: true })}<div><b>${esc(a.naam)}</b>${metZon ? `<span class="klein">${esc(t('apparaten.nietOpZon'))}</span>` : stand ? `<span class="klein">${esc(stand)}</span>` : ''}</div></div>
    ${onder}`;
  return metBlad(el, `opzon:${a.id}`, a.naam);
}

/* ------------------------------------------------------------- de zon */

const ZON = '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#F7B548"/><g stroke="#F7B548" stroke-width="2.4" stroke-linecap="round"><path d="M20 3v4M20 33v4M3 20h4M33 20h4M8 8l3 3M29 29l3 3M8 32l3-3M29 11l3-3"/></g></svg>';
const MAAN = '<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><path d="M26 8a13 13 0 1 0 6 20A11 11 0 0 1 26 8z" fill="#B8C4CF"/></svg>';

/**
 * Hoeveel zon er over is, met eronder een strook: waar de stroom nu heen gaat
 * (de airco's, de rest van het huis, terug naar het net). Sinds besluit 293
 * één blok bovenaan in plaats van een balk onder de kaarten, die nu scrollen.
 */
function tekenZonchip() {
  const s = state?.bewoner?.stromen ?? {};
  const zonKw = s.zonKw ?? 0;
  const overKw = Math.max(0, (state?.explanation?.budget?.surplusW ?? 0) / 1000);
  let kop;
  let onder;
  // Een huis zonder panelen: geen zon, maar wat het huis nu gebruikt.
  if (app.huisSoort()?.zon === false) {
    kop = t('apparaten.nuVanNet', { kw: nl(Math.max(0, s.netKw ?? 0)) });
    onder = t('apparaten.geenPanelen');
  } else if (zonKw < 0.05) {
    kop = t('apparaten.geenZon');
    onder = t('apparaten.leverenNiets');
  } else if (overKw < 0.05) {
    kop = t('apparaten.geenZonOver');
    onder = t('apparaten.naarHuis', { kw: nl(zonKw) });
  } else {
    kop = t('apparaten.over', { kw: nl(overKw) });
    onder = t((s.aircoKw ?? 0) > 0.05 ? 'apparaten.vanZonAirco' : 'apparaten.vanZon', { kw: nl(zonKw) });
  }
  const delen = [
    [t('apparaten.deAircos'), s.aircoKw ?? 0, 'var(--ijs)'],
    // 's Avonds geeft de omvormer niets door: dan is wat van het net komt het huis (besluit 226).
    [t('apparaten.restHuis'), s.huisKw ?? Math.max(0, (s.netKw ?? 0) - (s.aircoKw ?? 0)), '#B8C4CF'],
    [t('apparaten.terugNet'), Math.max(0, -(s.netKw ?? 0)), 'var(--mint)'],
  ].filter(([, kw]) => kw >= 0.05);
  const totaal = delen.reduce((som, [, kw]) => som + kw, 0);
  const uitleg = `${t((s.zonKw ?? 0) >= 0.05 ? 'thuis.stromen.kop' : 'apparaten.watGebruikt')}: ${delen.map(([naam, kw]) => `${naam} ${nl(kw)} kW`).join(', ')}`;
  const strook = totaal > 0 ? `<div class="strook" role="img" aria-label="${esc(uitleg)}" title="${esc(uitleg)}">${delen.map(([, kw, kleur]) => `<i style="width: ${((kw / totaal) * 100).toFixed(1)}%; background: ${kleur}"></i>`).join('')}</div>` : '';
  $$('[data-zonchip]').forEach((el) => (el.innerHTML = `${zonKw < 0.05 ? MAAN : ZON}<div><div class="kop-3">${esc(kop)}</div><div class="mini">${esc(onder)}</div></div>${strook}`));
}

/* ------------------------------------------------- de soorten (293) */

/** De soorten, in deze volgorde op de pagina; een lege soort staat er niet. */
const SOORTEN = ['klimaat', 'licht', 'zonwering', 'cameras', 'water', 'witgoed', 'auto', 'energie', 'stekkers', 'schakelaars', 'sensoren'];
const SOORT_IK = { klimaat: 'airco', licht: 'lamp', zonwering: 'screen', cameras: 'camera', water: 'boiler', witgoed: 'witgoed', auto: 'auto', energie: 'batterij', stekkers: 'stekker', schakelaars: 'apparaat', sensoren: 'beweging' };
/** Het vlak achter het icoon van de soort, als r, g, b. */
const SOORT_VLAK = { klimaat: '111, 211, 255', licht: '247, 181, 72', zonwering: '247, 181, 72', cameras: '169, 156, 255', water: '255, 122, 77', witgoed: '110, 231, 183', auto: '143, 134, 255', energie: '110, 231, 183', stekkers: '201, 211, 220', schakelaars: '201, 211, 220', sensoren: '156, 192, 228' };
/** Wat de dienst vond maar nog niet op zon staat: een stekker, een boiler of jacuzzi, of witgoed. */
const soortVanGevonden = (s) => (s === 'stekker' ? 'stekkers' : s === 'boiler' || s === 'jacuzzi' ? 'water' : 'witgoed');

/**
 * Waar een apparaat in huis staat: de kamer met dat apparaat open. In het blad
 * (besluit 298) als tweede weg, naast bedienen in het blad zelf. Null als het
 * huis het in geen kamer kent.
 */
function plekVan(...ids) {
  for (const e of huisData?.etages ?? []) {
    for (const r of e.ruimtes ?? []) {
      const a = (r.apparaten ?? []).find((x) => ids.includes(x.id) || (x.actuatorId != null && ids.includes(x.actuatorId)));
      if (a) return `kamer.html#${encodeURIComponent(r.id)}/${encodeURIComponent(a.id)}`;
    }
  }
  return null;
}

/** Een kaart die zijn blad opent (besluit 298): een tik of Enter, behalve op een knop erin. */
function metBlad(el, sleutel, naam) {
  el.dataset.vrij = sleutel;
  /*
   * De kaart zelf is geen knop meer: er zitten knoppen in, zoals het beeld van een camera (knop in een knop,
   * kwaliteitsronde 3). De naam is de knop naar het blad, voor het toetsenbord en een schermlezer; een tik
   * ergens anders op de kaart opent het blad zoals eerst.
   */
  const kop = el.querySelector('.kopje b, .boven b, b');
  if (!kop) {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', t('w.openen', { naam }));
    return el;
  }
  kop.innerHTML = `<button type="button" class="kaartnaam" aria-label="${esc(t('w.openen', { naam }))}">${kop.innerHTML}</button>`;
  return el;
}

/** Wat je net tikte, tot Home Assistant de nieuwe stand doorgeeft (lampwens.js, voor elke pagina dezelfde). */
// Een lampgroep met zijn lampen (kwaliteitsronde 3, 4b) staat aan zodra er één brandt.
const lampAan = (d) => ((d.ledenNu ?? []).length > 1 && !lampWens.wacht(d.id) ? d.ledenNu.some((l) => lampWens.aan(l.id, l.aan === true)) : lampWens.aan(d.id, d.aan === true));
/** De lampgroepen die openstaan (kwaliteitsronde 3, 4b): tot de pagina sluit. */
const openGroepen = new Set();
/** Hoe een lamp in een groep erbij staat: aan met zijn helderheid, of uit. */
const lidStand = (l) => (lampAan(l) ? (l.dimbaar && l.helderheidPct != null && !lampWens.wacht(l.id) ? t('eigen.lamp.aanPct', { pct: l.helderheidPct }) : t('eigen.lamp.aan')) : t('eigen.lamp.uit'));

/** Alle lampen per kamer, in de volgorde van het huis; zonder kamer achteraan. */
function lampenPerKamer() {
  const vakken = (huisData?.etages ?? []).flatMap((e) => (e.ruimtes ?? []).map((r) => ({ id: r.id, naam: r.naam, lampen: (r.apparaten ?? []).filter((a) => a.soort === 'licht') }))).filter((v) => v.lampen.length > 0);
  // Een verborgen kamer (besluit 362): zijn lampen blijven hier te bedienen.
  for (const r of huisData?.verborgenKamers ?? []) {
    const lampen = (r.apparaten ?? []).filter((a) => a.soort === 'licht');
    if (lampen.length) vakken.push({ id: r.id, naam: r.naam, lampen });
  }
  const los = (huisData?.zonderRuimte ?? []).filter((a) => a.soort === 'licht');
  return los.length ? [...vakken, { naam: null, lampen: los }] : vakken;
}

/** Een kamer met zijn lampen, elk met een schakelaar als licht bedienen mag (besluit 97). */
function kamerVak({ id: kamer, naam, lampen }) {
  const mag = huisData?.lichtBedienen === true;
  const aan = lampen.filter(lampAan).length;
  const kop = naam
    ? `<b>${esc(naam)}</b><small>${esc(aan ? t('apparaten.lampenAan', { n: aan, m: lampen.length }) : t('apparaten.lampenUit'))}</small>`
    : `<b>${esc(t('apparaten.zonderKamer'))}</b><a class="mist" href="jehuis.html#bg/apparaten">${esc(t('apparaten.kiesKamer'))}</a>`;
  const schakel = (d, op) => `<button type="button" class="schakelaar" role="switch" aria-checked="${op}" aria-label="${esc(t('apparaten.lampAanUit', { naam: d.naam }))}" data-lamp="${esc(d.id)}" ${mag ? '' : 'disabled'}></button>`;
  const rijen = lampen
    .map((d) => {
      const op = lampAan(d);
      // Een tik op de naam opent het blad van de lamp (besluit 298).
      void kamer;
      const leden = d.ledenNu ?? [];
      if (leden.length < 2) {
        return `<div class="lamp${op ? ' aan' : ''}"><span class="lik">${iconen.svg('lamp')}</span><button type="button" class="lnaam" data-vrij="lamp:${esc(d.id)}" aria-label="${esc(t('w.openen', { naam: d.naam }))}">${esc(d.naam)}${d.via ? `<small>${esc(t('apparaten.via', { via: d.via }))}</small>` : ''}</button><button type="button" class="schakelaar" role="switch" aria-checked="${op}" aria-label="${esc(t('apparaten.lampAanUit', { naam: d.naam }))}" data-lamp="${esc(d.id)}" ${mag ? '' : 'disabled'}></button></div>`;
      }
      // Een lampgroep (kwaliteitsronde 3, 4b; schets Lampgroep): één regel met de hoofdschakelaar, en een pijltje dat zijn
      // lampen eronder openklapt, elk met een eigen schakelaar. Brandt er één, dan staat de groep aan; een tik zet alles uit.
      const n = leden.filter(lampAan).length;
      const open = openGroepen.has(d.id);
      const zin = n ? t('apparaten.lampenAan', { n, m: leden.length }) : t('apparaten.groep.uit', { n: leden.length });
      const lid = (l) => `<div class="lamp${lampAan(l) ? ' aan' : ''}"><span class="lik">${iconen.svg('lamp')}</span><button type="button" class="lnaam" data-vrij="lamp:${esc(l.id)}">${esc(l.naam)}<small>${esc(lidStand(l))}</small></button>${schakel(l, lampAan(l))}</div>`;
      return `<div class="lamp metklap${op ? ' aan' : ''}"><span class="lik">${iconen.svg('lamp')}</span><button type="button" class="lnaam" data-vrij="lamp:${esc(d.id)}">${esc(d.naam)}<small>${esc(zin)}</small></button><button type="button" class="klap" data-klap="${esc(d.id)}" aria-expanded="${open}" aria-label="${esc(t('apparaten.groep.lampen', { naam: d.naam }))}"><i aria-hidden="true">›</i></button>${schakel(d, op)}</div>${open ? `<div class="leden" role="group" aria-label="${esc(t('apparaten.groep.lampen', { naam: d.naam }))}">${leden.map(lid).join('')}</div>` : ''}`;
    })
    .join('');
  const el = document.createElement('div');
  el.className = 'glas kamervak';
  el.innerHTML = `<div class="kkop">${kop}</div>${rijen}`;
  return el;
}

/** Een lamp aan of uit, via dezelfde deur als bij een kamer (`api/licht`): de schakelaar gaat meteen om (lampwens.js). */
function schakelLamp(knop) {
  const id = knop.dataset.lamp;
  const aan = knop.getAttribute('aria-checked') !== 'true';
  // Een groep: zijn lampen gaan meteen mee om; een lamp in een groep: de groep volgt uit zijn lampen.
  const leden = (vindLamp(id)?.d.ledenNu ?? []).map((l) => l.id);
  const groep = vindLamp(id)?.groep?.id;
  if (groep && lampWens.wacht(groep)) lampWens.zet([groep], aan || (vindLamp(groep)?.d.ledenNu ?? []).some((l) => l.id !== id && lampAan(l)));
  const gedaan = lampWens.schakel({ knop, ids: [id, ...leden], sleutel: id, aan, stuur: () => deur('api/licht', { doel: 'lamp', id, aan }), opnieuw: laadAlles });
  if (gedaan) teken();
}

/* --------------------------------------------- een schakelaar (297) */

/** Een kachel of ventilator achter een schakelaar staat bij Klimaat (besluit 300). */
const KLIMAAT_WAT = new Set(['kachel', 'ventilator']);
/** De stekkers die bij een schakelaar horen: die staan bij hem, niet nog eens bij Stekkers. */
// Ook een schakelaar op zon (besluit 304): die doet mee als stekker, maar staat hier als schakelaar.
const stekkersBijSchakelaar = () => new Set((schakelaarData?.schakelaars ?? []).flatMap((x) => [x.keuze?.stekker, x.opZonId]).filter(Boolean));
/** Een schakelaar op zon (besluit 304): wat hij op zon doet, uit de warmtebuffers, als hij op zon staat. */
const opZonVan = (s) => (s.opZonId ? (state?.bewoner?.warmtebuffers ?? []).find((b) => b.id === s.opZonId) ?? null : null);

/** De stekker bij een schakelaar, als regel: de stroom en wat hij trekt; een tik opent zijn blad. */
function stekkerRegel(s) {
  const st = s.keuze?.stekker ? hand.stekker(s.keuze.stekker) : null;
  if (!st) return '';
  const wat = [t(st.aan ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit'), st.vermogenW != null && st.vermogenW >= 5 ? `${nl(st.vermogenW / 1000)} kW` : null].filter(Boolean).join(' · ');
  return `<div class="lamp${st.aan ? ' aan' : ''}"><button type="button" class="lnaam" data-stekkerblad="${esc(st.id)}">${esc(t('apparaten.stroomVia', { naam: st.naam }))}<small>${esc(wat)}</small></button><span class="pijl" aria-hidden="true">›</span></div>`;
}

/** Het icoon bij wat er aan een schakelaar hangt. */
/* ------------------------------------------- de camera's */

/*
 * Camera's bij Apparaten (schets Wand-Apparaten-Cameras): een eigen soort na
 * Licht. Eén camera is één kaart, zoals in Je huis één icoon: het beeld, wat
 * er ook in zit (de schijnwerper met een schakelaar, de bewegingsmelder) en
 * hoe vaak hij vandaag iets zag. Alle camera's uit Home Assistant; of hij op
 * Thuis staat, kies je in zijn blad of bij Extra's.
 */
const camBeeld = new Map();
const camOp = new Map();

/** Verse plaatjes: hooguit elke minuut, en elke tien tellen bij een camera die nu iets ziet, zoals op Thuis. */
async function camPlaatjes() {
  if (document.hidden) return;
  const nu = Date.now();
  let nieuw = false;
  await Promise.all(
    (camData?.cameras ?? []).map(async (c) => {
      if (nu - (camOp.get(c.id) ?? 0) < (c.nu ? 10_000 : 60_000)) return;
      camOp.set(c.id, nu);
      let res = null;
      for (const id of [c.id, ...(c.reserve ?? [])]) {
        res = await fetch(`api/camera?id=${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
        if (res?.ok) break;
      }
      if (!res?.ok) return;
      const oud = camBeeld.get(c.id);
      camBeeld.set(c.id, URL.createObjectURL(await res.blob()));
      if (oud) URL.revokeObjectURL(oud);
      nieuw = true;
    }),
  );
  if (nieuw) teken();
}
// Wat een camera ziet verandert snel: elke tien tellen kijken, en dan alleen de plaatjes die aan de beurt zijn.
setInterval(async () => {
  if (document.hidden || !camData?.cameras?.length) return;
  camData = await haal('api/cameras?alle=1').catch(() => camData);
  teken();
  void camPlaatjes();
}, 10_000);

const camDag = (ms) => taal.datum(new Date(ms), { weekday: 'long', day: 'numeric', month: 'long' });
const isVandaag = (ms) => new Date().toDateString() === new Date(ms).toDateString();

/** Wat er onder het beeld staat, zoals op Thuis: wat hij nu ziet, bij de deurbel wanneer er werd aangebeld, anders wanneer het laatst. */
function camZin(c) {
  if (c.nu) return t('thuis.cam.nu', { wat: t(`thuis.cam.soort.${c.nu}`) });
  if (c.deurbel) return c.aangebeldMs ? (isVandaag(c.aangebeldMs) ? t('thuis.deurbel.om', { klok: klokVan(c.aangebeldMs) }) : t('thuis.deurbel.laatst', { dag: camDag(c.aangebeldMs) })) : t('thuis.deurbel.nooit');
  if (!c.melders) return '';
  if (!c.laatsteMs) return t('thuis.cam.geen');
  const wat = t(`thuis.cam.soort.${c.laatsteSoort ?? 'beweging'}`);
  return isVandaag(c.laatsteMs) ? t('thuis.cam.om', { wat, klok: klokVan(c.laatsteMs) }) : t('thuis.cam.laatst', { wat, dag: camDag(c.laatsteMs) });
}

/** Alles in het huis, in een kamer of zonder, met de kamer erbij. */
const huisAlles = () => [...[...(huisData?.etages ?? []).flatMap((e) => e.ruimtes ?? []), ...(huisData?.verborgenKamers ?? [])].flatMap((r) => (r.apparaten ?? []).map((a) => ({ a, r }))), ...(huisData?.zonderRuimte ?? []).map((a) => ({ a, r: null }))];
/** Waar de camera hangt: de kamer of plek van een van zijn beelden in het huis. */
const camPlek = (c) => huisAlles().find((x) => c.beelden?.includes(x.a.id))?.r?.naam ?? '';
/** De lampen die bij de camera horen (de schijnwerper), uit Je huis: hetzelfde apparaat in Home Assistant. */
const camLampen = (c) => huisAlles().map((x) => x.a).filter((a) => a.soort === 'licht' && a.hoortBij && c.beelden?.includes(a.hoortBij));
/** "Camera oprit schijnwerper" heet hier gewoon "Schijnwerper". */
function zonderCamNaam(naam, cam) {
  if (!naam.toLowerCase().startsWith(cam.toLowerCase())) return naam;
  const rest = naam.slice(cam.length).trim();
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : naam;
}

/** Wat er ook in zit: de lampen met een schakelaar, en de bewegingsmelder met wat hij zag. */
function camErin(c) {
  const mag = huisData?.lichtBedienen === true;
  const lampen = camLampen(c).map((d) => {
    const op = lampAan(d);
    return `<div class="lamp${op ? ' aan' : ''}"><span class="lik">${iconen.svg('lamp')}</span><span class="lnaam">${esc(zonderCamNaam(d.naam, c.naam))}<small>${esc(t(op ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit'))}</small></span><button type="button" class="schakelaar" role="switch" aria-checked="${op}" aria-label="${esc(t('apparaten.lampAanUit', { naam: d.naam }))}" data-lamp="${esc(d.id)}" ${mag ? '' : 'disabled'}></button></div>`;
  });
  const zag = c.nu ? t('apparaten.cam.zietNu') : c.laatsteMs ? (isVandaag(c.laatsteMs) ? t('apparaten.cam.laatst', { klok: klokVan(c.laatsteMs) }) : t('apparaten.cam.laatstDag', { dag: camDag(c.laatsteMs) })) : t('thuis.cam.geen');
  const melder = c.melders ? `<div class="lamp melder${c.nu ? ' aan' : ''}"><span class="lik">${iconen.svg('beweging')}</span><span class="lnaam">${esc(t('apparaten.cam.melder'))}<small>${esc(zag)}</small></span></div>` : '';
  return [...lampen, melder].join('');
}

/** Hoe vaak vandaag: de beweging, en bij de deurbel hoe vaak er werd aangebeld. */
function camVandaag(c) {
  const v = c.vandaag ?? {};
  const delen = [];
  if (v.aangebeld != null) delen.push(t(v.aangebeld === 0 ? 'apparaten.cam.belGeen' : v.aangebeld === 1 ? 'apparaten.cam.belEen' : 'apparaten.cam.belKeer', { n: v.aangebeld }));
  if (v.beweging != null) delen.push(t(v.beweging === 0 ? 'apparaten.cam.bewegingGeen' : v.beweging === 1 ? 'apparaten.cam.bewegingEen' : 'apparaten.cam.bewegingKeer', { n: v.beweging }));
  return delen.join(', ');
}

/** Het beeld met wat hij ziet erop; een tik toont hem groot en live. */
function camBeeldHtml(c) {
  const src = camBeeld.get(c.id);
  const zin = camZin(c);
  return `<button type="button" class="cambeeld${c.nu ? ' nu' : ''}${c.deurbel ? ' bel' : ''}" data-camgroot="${esc(c.id)}" aria-label="${esc(t('thuis.cam.groot', { naam: c.naam }))}">${src ? `<img alt="" src="${src}">` : ''}${c.deurbel && !c.naam.toLowerCase().includes(t('w.deurbel').toLowerCase()) ? `<span class="camnaam">${iconen.svg('deurbel')}${esc(t('w.deurbel'))}</span>` : ''}${zin ? `<span class="camzin"><i></i>${esc(zin)}</span>` : ''}</button>`;
}

function cameraKaart(c) {
  const el = document.createElement('section');
  el.className = `glas app cam${c.nu ? ' ziet' : ''}`;
  el.dataset.actief = String(!!c.nu);
  const vandaag = camVandaag(c);
  const plek = camPlek(c);
  el.innerHTML = `
    <div class="kopje"><span class="ik" style="background: rgba(169, 156, 255, 0.14)">${iconen.svg(c.deurbel ? 'deurbel' : 'camera')}</span><div><b>${esc(c.naam)}</b>${plek ? `<span class="mini">${esc(plek)}</span>` : ''}</div><div class="kw"></div></div>
    ${camBeeldHtml(c)}
    <div class="camerin">${camErin(c)}</div>
    ${vandaag ? `<div class="vandaag"><span>${esc(t('w.vandaag'))}</span><b>${esc(vandaag)}</b></div>` : ''}`;
  return metBlad(el, `camera:${c.id}`, c.naam);
}

/** Hoeveel er nu iets zien, voor de kop van de soort. */
function camSamen(kaarten) {
  const n = kaarten.filter((k) => k.dataset.actief === 'true').length;
  return n ? t('apparaten.cam.zietIets', { n }) : t('apparaten.rustig');
}

/** Het blad van een camera: het beeld, wat er ook in zit, of hij op Thuis staat, en hoe vaak vandaag. */
function cameraBlad(id) {
  const c = (camData?.cameras ?? []).find((x) => x.id === id);
  if (!c) return null;
  const vandaag = camVandaag(c);
  const thuis = c.deurbel
    ? regel(t('apparaten.cam.opThuis'), `<span class="mini">${esc(t('apparaten.cam.altijdThuis'))}</span>`)
    : regel(t('apparaten.cam.opThuis'), `<button type="button" class="schakelaar" role="switch" aria-checked="${c.opThuis}" aria-label="${esc(t('apparaten.cam.opThuis'))}" data-opthuis="${esc(c.id)}"></button>`);
  const erin = camErin(c);
  return {
    naam: c.naam,
    zin: [camPlek(c), camZin(c)].filter(Boolean).join(' · '),
    html: `<div class="camblad">${camBeeldHtml(c)}<p class="mini camlive">${esc(t('apparaten.cam.live'))}</p></div>${erin ? `<div class="in-groep"><h4>${esc(t('ht.app.zitErin'))}</h4><div class="camerin">${erin}</div></div>` : ''}${thuis}${vandaag ? regel(t('w.vandaag'), `<b>${esc(vandaag)}</b>`) : ''}<p class="hand-hoe">${esc(t('apparaten.cam.opnames'))}</p>`,
  };
}

/** Op Thuis aan of uit: dezelfde keuze als bij Extra's, voor het hele huis. */
async function zetOpThuis(id, aan) {
  const c = (camData?.cameras ?? []).find((x) => x.id === id);
  if (!c) return;
  try {
    const f = await haal('api/functies');
    const keuze = structuredClone(f.instellingen ?? f.voorstel);
    const lijst = (keuze.cameras.lijst ?? []).filter((x) => !c.beelden.includes(x));
    if (aan) lijst.push(id);
    keuze.cameras = { aan: lijst.length > 0, lijst };
    await deur('api/functies', keuze);
  } catch {
    // Niet gelukt: de oude stand komt terug met het volgende antwoord.
  }
  camData = await haal('api/cameras?alle=1').catch(() => camData);
  teken();
  hand.verfris();
}

document.addEventListener('click', (e) => {
  const doel = /** @type {Element} */ (e.target);
  const groot = /** @type {HTMLElement | null} */ (doel.closest('[data-camgroot]'));
  if (groot) {
    const lijst = camData?.cameras ?? [];
    const c = lijst.find((x) => x.id === groot.dataset.camgroot);
    if (!c) return;
    const andere = lijst.map((x) => ({ camera: x.id, reserve: x.reserve, naam: x.naam, zin: camZin(x), plaatje: camBeeld.get(x.id) ?? null, voorrang: x.deurbel }));
    app.aanbellen({ camera: c.id, reserve: c.reserve, naam: c.naam, zin: camZin(c), titel: t('apparaten.soort.cameras'), schermAan: false, seconden: 120, voorrang: c.deurbel, andere });
    return;
  }
  const thuis = /** @type {HTMLElement | null} */ (doel.closest('[data-opthuis]'));
  if (thuis) void zetOpThuis(thuis.dataset.opthuis, thuis.getAttribute('aria-checked') !== 'true');
});

/* ------------------------------------------- de zonwering */

/*
 * Screens en zonneschermen (ronde Energie, schets Wand-Energie-Ronde #screens):
 * een eigen soort na Licht, met dezelfde knoppen als in het blad van de kamer,
 * rechtstreeks naar Home Assistant (besluit 121). Een screen dat zijn stand
 * terugmeldt en een stand kan kiezen, krijgt een schuif. Een zonnescherm is open
 * als hij is uitgevouwen (besluit 128).
 */

/**
 * Wat je net koos, tot Home Assistant de nieuwe stand doorgeeft: hoe ver het doek voor het raam hangt, en tot wanneer
 * dat hooguit geldt. Eerst vergat Apparaten het na 8 tellen, terwijl een screen er langer over doet: dan sprong het doek
 * terug naar open tot het er was (blok 7e). Nu zoals in de kamer: tot Home Assistant binnen 3% meldt, hooguit 2 minuten.
 */
const schermWens = new Map();
const WENS_HOOGUIT = 120_000;
const zetSchermWens = (id, pct) => schermWens.set(id, { pct, tot: Date.now() + WENS_HOOGUIT });

/** Van doek (0 is open, 100 voor het raam of uitgevouwen) naar de stand van Home Assistant. */
const schermNaarHa = (d, doekPct) => (d.scherm?.zonnescherm ? doekPct : 100 - doekPct);

/** Alle screens en zonneschermen in het huis, met hun kamer. */
const schermen = () => huisAlles().filter((x) => x.a.soort === 'screen');

/** Hoe ver het doek hangt, 0 tot 1; null als het scherm niets terugmeldt en geen opdracht kent. */
function schermDoek(d) {
  const z = d.scherm?.zonnescherm === true;
  const terug = d.scherm?.terugmelding !== false;
  const ha = terug ? schermNaarHa(d, d.positiePct ?? (z ? (d.aan ? 100 : 0) : d.aan ? 0 : 100)) / 100 : null;
  const wens = schermWens.get(d.id);
  if (wens != null) {
    const bezig = d.standCode === 'gaat-open' || d.standCode === 'gaat-dicht';
    if (Date.now() > wens.tot || (ha != null && !bezig && Math.abs(ha * 100 - wens.pct) <= 3)) schermWens.delete(d.id);
    else return wens.pct / 100;
  }
  if (terug) return ha;
  const laatste = d.scherm?.laatste;
  return laatste ? ((laatste === 'open') === z ? 1 : 0) : null;
}

/** De stand in één of twee woorden, voor rechtsboven op de kaart. */
function schermKort(d, doek) {
  const w = schermWoord(d, doek);
  return w.charAt(0).toUpperCase() + w.slice(1);
}
function schermWoord(d, doek) {
  const z = d.scherm?.zonnescherm === true;
  if (doek == null) return t('kamer.scherm.onbekend');
  if (doek <= 0) return t(z ? 'kamer.scherm.ingeklapt' : 'kamer.scherm.open');
  if (doek >= 1) return t(z ? 'kamer.scherm.uitgevouwen' : 'kamer.scherm.dichtKnop');
  return `${Math.round(doek * 100)}%`;
}

/** Een raam met het doek op zijn stand; het zonnescherm is een luifel boven het raam. */
function schermRaam(doek, luifel) {
  const d = doek ?? 0;
  if (luifel) {
    return `<svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true"><rect x="10" y="30" width="100" height="50" rx="4" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.18)"/><rect x="12" y="10" width="96" height="9" rx="4.5" fill="#2a3a52" stroke="rgba(255,255,255,0.2)"/><path d="M14 19 L106 19 L${(106 + d * 8).toFixed(1)} ${(19 + d * 26).toFixed(1)} L${(14 - d * 8).toFixed(1)} ${(19 + d * 26).toFixed(1)} Z" fill="rgba(247,181,72,${d ? 0.45 : 0})" stroke="${d ? '#f7b548' : 'transparent'}"/></svg>`;
  }
  const h = 58 * d;
  return `<svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true"><rect x="22" y="14" width="76" height="62" rx="3" fill="rgba(111,211,255,0.1)" stroke="rgba(255,255,255,0.22)"/><path d="M60 14v62M22 45h76" stroke="rgba(255,255,255,0.14)"/><rect x="18" y="6" width="84" height="10" rx="3" fill="#2a3a52" stroke="rgba(255,255,255,0.2)"/><rect x="22" y="16" width="76" height="${h.toFixed(1)}" fill="rgba(247,181,72,0.38)"/>${d > 0 ? `<rect x="22" y="${(14 + h).toFixed(1)}" width="76" height="3" rx="1.5" fill="#f7b548"/>` : ''}</svg>`;
}

/** Het plaatje op de kaart: een gordijn, rolluik of rolgordijn tekent zijn eigen soort (besluit 394). */
function schermBeeld(d, doek) {
  const soort = d.scherm?.soort ?? (d.scherm?.zonnescherm ? null : 'screen');
  if (soort && zonwering.eigen(soort)) return `<svg viewBox="0 0 300 290" width="96" height="93" aria-hidden="true" style="border-radius: 10px">${zonwering.tekening(soort, d.scherm?.opent ?? 'dubbel', doek ?? 0)}</svg>`;
  return schermRaam(doek, d.scherm?.zonnescherm === true);
}
/** Het icoon van de soort zonwering. */
const schermIk = (d) => (d.scherm?.zonnescherm ? 'zonnescherm' : (d.scherm?.soort ?? 'screen'));
/** Onder de naam: de kamer, en bij een gordijn hoe hij opengaat. */
const schermOnder = (d, r) => [r?.naam, d.scherm?.soort === 'gordijn' ? t(`in.zw.${d.scherm?.opent ?? 'dubbel'}`).toLowerCase() : null].filter(Boolean).join(' · ');

function schermKaart({ a: d, r }) {
  const z = d.scherm?.zonnescherm === true;
  const terug = d.scherm?.terugmelding !== false;
  const mag = huisData?.schermenBedienen === true;
  const doek = schermDoek(d);
  const schuif = terug && d.scherm?.standKiezen === true && mag;
  const bezig = d.standCode === 'gaat-open' || d.standCode === 'gaat-dicht';
  const zin = !mag ? t('kamer.scherm.uit') : !terug ? t(z ? 'kamer.scherm.rtsZonnescherm' : 'kamer.scherm.rts') : bezig ? d.stand.charAt(0).toUpperCase() + d.stand.slice(1) : t('kamer.scherm.zelf');
  const [links, rechts] = z ? [t('kamer.scherm.ingeklapt'), t('kamer.scherm.uitgevouwen')] : [t('kamer.scherm.openKnop'), t('kamer.scherm.dichtKnop')];
  const pct = Math.round((doek ?? 0) * 100);
  // Een doek dat omlaag zakt, schuif je rechtop; een gordijn en een zonnescherm opzij.
  const staand = schuif && !z && d.scherm?.soort !== 'gordijn';
  const schuifHtml = schuif ? `<label class="schuif${staand ? ' staand' : ''}"><span>${esc(links)}</span><input type="range" min="0" max="100" step="1" value="${pct}" data-schermschuif="${esc(d.id)}" aria-label="${esc(t('kamer.scherm.bedienen', { naam: d.naam }))}"${staand ? ' aria-orientation="vertical"' : ''}><span>${esc(rechts)}</span></label>` : '';
  const knoppen = (z ? [['open', 'uitvouwen'], ['stop', 'stop'], ['dicht', 'inklappen']] : [['open', 'openKnop'], ['stop', 'stop'], ['dicht', 'dichtKnop']]).map(([actie, tekst]) => {
    // Open of dicht ingedrukt als het doek daar staat; een zonnescherm is open als hij uit is.
    const aan = doek != null && actie !== 'stop' && ((actie === 'open') === z ? doek >= 1 : doek <= 0);
    return `<button type="button" data-schermknop="${esc(d.id)}" data-actie="${actie}" aria-pressed="${aan}" ${mag ? '' : 'disabled'}>${esc(t(`kamer.scherm.${tekst}`))}</button>`;
  });
  // De naam opent het blad (besluit 394); de kamer staat daar bij Waar staat hij?
  const naam = esc(d.naam);
  const el = document.createElement('section');
  el.className = 'glas app screen';
  el.dataset.actief = String(doek != null && doek > 0);
  el.dataset.scherm = d.id;
  el.innerHTML = `
    <div class="kopje"><span class="ik" style="background: rgba(247, 181, 72, 0.14); color: #f7b548">${iconen.svg(schermIk(d))}</span><div><b>${naam}</b>${schermOnder(d, r) ? `<span class="mini">${esc(schermOnder(d, r))}</span>` : ''}</div><div class="kw${schermKort(d, doek).length > 8 ? ' lang' : ''}" data-schermkort>${esc(schermKort(d, doek))}</div></div>
    <div class="screenmidden${staand ? ' staand' : ''}"><span data-schermraam>${schermBeeld(d, doek)}</span>${staand ? schuifHtml : ''}<div class="screenrechts"><p class="mini geen-marge">${esc(zin)}</p>${schuif && !staand ? schuifHtml : ''}</div></div>
    <div class="drie" role="group" aria-label="${esc(t('kamer.scherm.bedienen', { naam: d.naam }))}">${knoppen.join('')}</div>
    <p class="mini geen-marge" data-schermfout hidden></p>`;
  // Het blad (besluit 394): waar hij hangt, de soort en hoe een gordijn opengaat.
  return metBlad(el, `zonwering:${d.id}`, d.naam);
}

/** Het blad van zonwering: dezelfde knoppen staan op de kaart, hier de keuzes. */
function zonweringBlad(id) {
  const x = schermen().find((y) => y.a.id === id);
  if (!x) return null;
  const plek = plekVan(id);
  return { naam: x.a.naam, zin: x.r?.naam ?? '', ...(plek ? { pagina: plek } : {}), html: instellen.regels('zonwering', id) };
}

/** Wat de soort nu doet: welke schermen voor het raam hangen of uit zijn. */
function schermSamen() {
  const lijst = schermen().map((x) => x.a);
  const neer = lijst.filter((d) => (schermDoek(d) ?? 0) > 0 && d.scherm?.terugmelding !== false);
  if (neer.length === 1) {
    const doek = schermDoek(neer[0]);
    return t(doek < 1 ? 'apparaten.scherm.een' : 'apparaten.scherm.eenHeel', { naam: neer[0].naam, stand: schermWoord(neer[0], doek) });
  }
  if (neer.length > 1) return t('apparaten.scherm.neer', { n: neer.length });
  return lijst.every((d) => d.scherm?.terugmelding !== false) ? t('apparaten.scherm.allesOpen') : t('apparaten.rustig');
}

/** Een opdracht naar het scherm, door dezelfde deur als het blad van de kamer. */
async function stuurScherm(d, body, kaart) {
  const fout = kaart?.querySelector('[data-schermfout]');
  try {
    const res = await deur('api/scherm', body);
    if (res && !res.ok) {
      const uit = await res.json().catch(() => ({}));
      if (fout) {
        fout.textContent = uit.fout ?? uit.wachten ?? t('kamer.mislukt');
        fout.hidden = false;
      }
    }
  } catch {
    if (fout) {
      fout.textContent = t('kamer.geenVerbinding');
      fout.hidden = false;
    }
  }
  // Een screen doet er een halve minuut over: tot dan vaker kijken, daarna zoals altijd.
  for (const ms of [800, 2500, 6000, 12_000, 20_000, 30_000, 45_000]) setTimeout(() => void laadAlles(), ms);
}

const schermVan = (id) => schermen().find((x) => x.a.id === id)?.a ?? null;

document.addEventListener('click', (e) => {
  const knop = /** @type {HTMLButtonElement | null} */ (/** @type {Element} */ (e.target).closest('[data-schermknop]'));
  if (!knop || knop.disabled) return;
  const d = schermVan(knop.dataset.schermknop);
  if (!d) return;
  const actie = knop.dataset.actie;
  const z = d.scherm?.zonnescherm === true;
  // Open of dicht: het doek alvast op zijn plek, tot Home Assistant het doorgeeft.
  if (actie !== 'stop' && d.scherm?.terugmelding !== false) zetSchermWens(d.id, (actie === 'open') === z ? 100 : 0);
  // Stop: niet meer vasthouden, de stand van Home Assistant telt weer.
  if (actie === 'stop') schermWens.delete(d.id);
  teken();
  void stuurScherm(d, { id: d.id, actie }, knop.closest('.screen'));
});
document.addEventListener('input', (e) => {
  const schuif = /** @type {HTMLInputElement} */ (e.target);
  if (!schuif.dataset?.schermschuif) return;
  const d = schermVan(schuif.dataset.schermschuif);
  const kaart = schuif.closest('.screen');
  if (!d || !kaart) return;
  const doek = Number(schuif.value) / 100;
  kaart.querySelector('[data-schermraam]').innerHTML = schermBeeld(d, doek);
  kaart.querySelector('[data-schermkort]').textContent = schermKort(d, doek);
});
document.addEventListener('change', (e) => {
  const schuif = /** @type {HTMLInputElement} */ (e.target);
  if (!schuif.dataset?.schermschuif) return;
  const d = schermVan(schuif.dataset.schermschuif);
  if (!d) return;
  const doekPct = Number(schuif.value);
  zetSchermWens(d.id, doekPct);
  schuif.blur();
  teken();
  void stuurScherm(d, { id: d.id, actie: 'stand', standPct: schermNaarHa(d, doekPct) }, schuif.closest('.screen'));
});

const WAT_IK = { lamp: 'lamp', kachel: 'warm', ventilator: 'ventilatie', pomp: 'vocht', boiler: 'boiler', fietslader: 'stekker', anders: 'apparaat' };
/** Wat je net tikte bij een schakelaar, tot Home Assistant het doorgeeft. */
const knopWens = new Map();

/** De naam van een knop: wat de bewoner koos, anders de naam van het apparaat (met een nummer bij meer knoppen). */
function knopNaam(s, knop, i) {
  const eigen = s.keuze?.knoppen?.[knop.id]?.trim();
  if (eigen) return eigen;
  const basis = s.keuze?.naam?.trim() || s.naam;
  return s.knoppen.length > 1 ? `${basis} ${i + 1}` : basis;
}

/**
 * Een schakelaar met iets anders dan een lamp (besluit 297): per knop of hij
 * aan staat, met een schakelaar als de bewoner met de hand toeliet en SunArc
 * hier mag schakelen (in de add-on).
 */
function knopRijen(s) {
  const mag = schakelaarData?.bedienen === true && s.keuze?.mag === 'hand';
  return s.knoppen
    .map((k, i) => {
      const aan = knopWens.has(k.id) ? knopWens.get(k.id) : k.aan === true;
      const stand = `${t(aan ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit')}${s.aanname ? ` · ${t('apparaten.laatstGestuurd')}` : ''}`;
      const knop = mag ? `<button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(t('apparaten.lampAanUit', { naam: knopNaam(s, k, i) }))}" data-knop="${esc(k.id)}"></button>` : '';
      return `<div class="lamp${aan ? ' aan' : ''}"><span class="lnaam">${esc(s.knoppen.length > 1 ? knopNaam(s, k, i) : stand)}${s.knoppen.length > 1 ? `<small>${esc(stand)}</small>` : ''}</span>${knop}</div>`;
    })
    .join('');
}

function schakelaarKaart(s) {
  const mag = schakelaarData?.bedienen === true && s.keuze?.mag === 'hand';
  const rijen = knopRijen(s) + stekkerRegel(s);
  const st = s.keuze?.stekker ? hand.stekker(s.keuze.stekker) : null;
  const kw = st?.vermogenW != null ? `${nl(st.vermogenW / 1000)}<span>${esc(t('apparaten.kwNu'))}</span>` : s.nuW != null ? `${nl(s.nuW / 1000)}<span>${esc(t(s.meet ? 'apparaten.kwNu' : 'apparaten.kwIngevuld'))}</span>` : '';
  const zonStand = opZonVan(s);
  const el = document.createElement('section');
  el.className = 'glas app';
  el.dataset.actief = String(s.knoppen.some((k) => (knopWens.has(k.id) ? knopWens.get(k.id) : k.aan === true)));
  el.innerHTML = `
    <div class="kopje"><span class="ik" style="background: rgba(201, 211, 220, 0.14)">${iconen.svg(WAT_IK[s.keuze.wat] ?? 'apparaat')}</span><div><b>${esc(s.keuze.naam || s.naam)}</b><span class="mini">${esc(t(`toev.wat.${s.keuze.wat}`))} · ${esc(t('apparaten.via', { via: s.model ?? s.koppeling }))}</span></div><div class="kw">${kw}</div></div>
    ${s.temperatuurC != null ? `<div class="stand"><i style="background: var(--mint)"></i>${esc(t('apparaten.hetIsEr', { c: nl(s.temperatuurC, 1) }))}</div>` : ''}
    ${zonStand ? `<div class="stand"><i style="background: var(--zon)"></i>${esc(zonStand.kop)}</div>` : ''}
    <div class="knoprijen">${rijen}</div>
    ${mag ? '' : `<p class="mini etiket">${esc(t(schakelaarData?.bedienen ? 'w.sunarcKijktMee' : 'hand.stekkerAlleenAddon'))}</p>`}`;
  return metBlad(el, `schakelaar:${s.id}`, s.keuze.naam || s.naam);
}

/* ------------------------------------------------- sensoren (besluit 403) */

/*
 * Sensoren: alleen echte meetapparaten (een deur- of raamsensor, een bewegingssensor, een thermometer, een
 * rookmelder). Een sensor in een ander apparaat staat bij dat apparaat; wat Home Assistant zelf uitrekent, staat
 * nergens. Elke sensor zegt wat hij meet en waar hij zit; zonder plek staat er oranje de weg naar Je huis.
 */
const sensoren = () => huisAlles().filter((x) => x.a.sensor);
const etageVan = (r) => (r ? ((huisData?.etages ?? []).find((e) => (e.ruimtes ?? []).some((x) => x.id === r.id))?.naam ?? '') : '');
const klokNu = (ms) => (ms != null ? window.taal.klok(ms) : null);
/** Een stand van de dienst ("open", "alles goed") met een hoofdletter, als eerste woord op de kaart. */
const groot = (s) => (s ? huismodel.metHoofdletter(s) : '');

/** Wat voor sensor het is, in een paar woorden. */
function sensorWat(a) {
  if (a.soort === 'opening') return t(`apparaten.sn.wat.${a.opening?.soort ?? 'deur'}`);
  if (a.soort === 'rookmelder') return t('apparaten.sn.wat.rook');
  if (a.meting?.beweging) return t('apparaten.sn.wat.beweging');
  return t('apparaten.sn.wat.meter');
}
const sensorIk = (a) => (a.soort === 'opening' ? 'raam' : a.soort === 'rookmelder' ? 'rookmelder' : a.meting?.beweging ? 'beweging' : 'klimaat');

/** De stand in een paar woorden, met de kleur van de stip; `actief` is iets wat aandacht vraagt (open, beweging, rook). */
function sensorStand(a) {
  const grijs = 'rgb(var(--wit) / 0.28)';
  if (a.soort === 'opening') {
    const o = a.opening;
    if (!o || a.standCode === 'geen-verbinding') return { tekst: groot(a.stand), kleur: grijs, actief: false };
    const sinds = klokNu(o.sindsMs);
    return { tekst: sinds ? t('apparaten.sn.sinds', { stand: groot(a.stand), tijd: sinds }) : groot(a.stand), kleur: o.open ? 'var(--gloed)' : 'var(--mint)', actief: o.open };
  }
  if (a.soort === 'rookmelder') return { tekst: groot(a.stand), kleur: a.rookmelder?.gevaar ? 'var(--gloed)' : 'var(--mint)', actief: !!a.rookmelder?.gevaar };
  const b = a.meting?.beweging;
  if (b) return b.nu ? { tekst: t('apparaten.sn.bewegingNu'), kleur: '#a99cff', actief: true } : { tekst: b.sindsMs != null && isVandaag(b.sindsMs) ? t('apparaten.sn.laatst', { tijd: klokNu(b.sindsMs) }) : t('apparaten.sn.niemand'), kleur: grijs, actief: false };
  const c = a.meting?.temperatuurC;
  return { tekst: c != null ? `${nl(c, 1)}°` : groot(a.stand), kleur: 'var(--mint)', actief: false };
}

/** Wat hij meet, met de waarde van nu: [naam, waarde]. */
function sensorMeet(a) {
  const m = a.meting ?? {};
  const rijen = [];
  if (a.soort === 'opening') rijen.push([t('apparaten.sn.openDicht'), groot(a.stand)]);
  if (a.soort === 'rookmelder') rijen.push([t('jij.meld.rook'), groot(a.stand)]);
  if (m.beweging) rijen.push([t('thuis.cam.soort.beweging'), t(m.beweging.nu ? 'w.ja' : 'ht.nee')]);
  if (m.temperatuurC != null) rijen.push([t('apparaten.sn.temperatuur'), `${nl(m.temperatuurC, 1)}°`]);
  if (m.vochtPct != null) rijen.push([t('apparaten.sn.vocht'), `${nl(m.vochtPct, 0)}%`]);
  if (m.co2Ppm != null) rijen.push(['CO2', t('kamer.co2', { ppm: nl(m.co2Ppm, 0), hoe: t(`kamer.co2.${huismodel.co2Oordeel(m.co2Ppm)}`) })]);
  if (m.luxLx != null) rijen.push([t('pl.soort.licht'), `${nl(m.luxLx, 0)} lux`]);
  if (a.batterijPct != null) rijen.push([t('inr.kan.batterij'), `${nl(a.batterijPct, 0)}%`]);
  return rijen;
}

/** Waar hij zit: een deur of raam en zijn kamer, of een kamer; null zonder plek. */
function sensorPlek(a, r) {
  if (!r) return null;
  const bij = a.opening?.bij;
  return bij ? `${t(`ht.opening.${bij.soort}`)} · ${r.naam}` : [r.naam, etageVan(r).toLowerCase()].filter(Boolean).join(' · ');
}
const naarJeHuis = 'jehuis.html#bg/apparaten';

function sensorKaart({ a, r }) {
  const el = document.createElement('section');
  const stand = sensorStand(a);
  const plek = sensorPlek(a, r);
  el.className = `glas app sn${plek ? '' : ' zonder'}`;
  el.dataset.actief = String(stand.actief);
  const sleep = t(a.soort === 'opening' ? 'apparaten.sn.sleepDeur' : 'apparaten.kiesKamer');
  el.innerHTML = `
    <div class="kopje"><span class="ik" style="background: rgba(${SOORT_VLAK.sensoren}, 0.14); color: rgb(${SOORT_VLAK.sensoren})">${iconen.svg(sensorIk(a))}</span><div><b>${esc(a.naam)}</b><span class="mini">${esc(sensorWat(a))}</span></div><div class="kw"></div></div>
    <div class="stand"><i style="background: ${stand.kleur}"></i>${esc(stand.tekst)}</div>
    <div class="sn-kan">${sensorMeet(a).map(([w, v]) => `<div><span>${esc(w)}</span><b>${esc(v)}</b></div>`).join('')}</div>
    ${plek ? `<div class="sn-plek"><span>${esc(t(a.opening?.bij ? 'ht.sensor.zitOp' : 'apparaten.sn.zitIn'))}</span><b>${esc(plek)}</b></div>` : `<div class="sn-plek"><span class="mist">${esc(t('apparaten.sn.geenPlek'))}</span><a href="${naarJeHuis}">${esc(sleep)} ›</a></div>`}`;
  return metBlad(el, `sensor:${a.id}`, a.naam);
}

/** Hoeveel sensoren, en hoeveel nog zonder plek, voor de kop van de soort. */
function sensorSamen(kaarten) {
  const zonder = kaarten.filter((k) => k.classList.contains('zonder')).length;
  return [t('toev.losse.n', { n: kaarten.length }), zonder ? t('ht.zonderPlek', { n: zonder }) : ''].filter(Boolean).join(' · ');
}

/** Het blad van een sensor: de stand groot, wat hij meet, waar hij zit en wat SunArc ermee doet. */
function sensorBlad(id) {
  const x = sensoren().find((y) => y.a.id === id);
  if (!x) return null;
  const { a, r } = x;
  const stand = sensorStand(a);
  const plek = sensorPlek(a, r);
  const meet = sensorMeet(a).map(([w, v]) => regel(w, `<b>${esc(v)}</b>`)).join('');
  const bij = a.opening?.bij;
  // Een raam- of deursensor: wat SunArc doet als hij openstaat; een binnendeur telt niet bij het leren.
  const doet = a.soort === 'opening'
    ? `<h3 class="bh">${esc(t(plek ? 'vw.doet' : 'apparaten.sn.doetMet'))}</h3><ul class="sn-wat"><li>${esc(t('apparaten.sn.doetThuis'))}</li><li>${esc(t('apparaten.sn.doetTedoen'))}</li><li>${esc(t(bij && !bij.naarBuiten ? 'apparaten.sn.doetBinnen' : 'apparaten.sn.doetLeren'))}</li></ul>`
    : '';
  // De temperatuur als meter van zijn kamer (keuze 16 december 2026): of hij nu meetelt, en waar je dat kiest.
  const meter = r && a.meting?.temperatuurC != null && a.soort === 'meter'
    ? `${regel(t('apparaten.sn.meterVan', { kamer: r.naam }), `<b>${esc(t((r.meetMet ?? []).includes(a.naam) ? 'w.ja' : 'ht.nee'))}</b>`)}<p class="hand-hoe">${esc(t('apparaten.sn.meterZin'))}</p>`
    : '';
  return {
    naam: a.naam,
    zin: [sensorWat(a), r?.naam].filter(Boolean).join(' · '),
    html: `<div class="sn-groot${stand.actief ? ' actief' : ''}"><i style="background: ${stand.kleur}"></i><b>${esc(stand.tekst)}</b></div>
      <h3 class="bh">${esc(t('motor.meet.kop'))}</h3>${meet}
      <h3 class="bh">${esc(t(bij ? 'ht.sensor.zitOp' : 'apparaten.sn.zitIn'))}${plek ? '' : ` <span class="mist">${esc(t('apparaten.sn.geenPlek'))}</span>`}</h3>
      ${plek ? regel(plek, '') : `<p class="hand-hoe">${esc(t(a.soort === 'opening' ? 'apparaten.sn.geenPlekDeur' : 'apparaten.sn.geenPlekKamer'))}</p>`}
      ${meter}${doet}
      ${onder([[naarJeHuis, t('apparaten.sn.inJeHuis')], ...(meter ? [['comfort.html#meten', t('klimaat.meten')]] : [])])}`,
  };
}

/* ------------------------------------------ het blad van elk apparaat (298) */

/** Een regel in een blad: links wat, rechts de waarde of een knop. */
const regel = (wat, rechts) => `<div class="vrij-rij"><span>${esc(wat)}</span>${rechts}</div>`;
const onder = (links) => `<div class="hand-onder">${links.map(([href, tekst]) => `<a class="hand-terug" href="${href}">${esc(tekst)}</a>`).join('')}</div>`;

/** Een lamp, in een kamer of zonder kamer, met de naam van zijn kamer. */
function vindLamp(id) {
  for (const e of huisData?.etages ?? []) for (const r of e.ruimtes ?? []) {
    const d = (r.apparaten ?? []).find((x) => x.id === id && x.soort === 'licht');
    if (d) return { d, kamer: r };
  }
  for (const r of huisData?.verborgenKamers ?? []) {
    const d = (r.apparaten ?? []).find((x) => x.id === id && x.soort === 'licht');
    if (d) return { d, kamer: r, verborgen: true };
  }
  const los = (huisData?.zonderRuimte ?? []).find((x) => x.id === id);
  if (los) return { d: los, kamer: null };
  // Een lamp in een groep (kwaliteitsronde 3, 4b): met de groep en zijn kamer.
  for (const r of [...(huisData?.etages ?? []).flatMap((e) => e.ruimtes ?? []), ...(huisData?.verborgenKamers ?? [])]) {
    for (const g of r.apparaten ?? []) {
      const l = (g.ledenNu ?? []).find((x) => x.id === id);
      if (l) return { d: { ...l, soort: 'licht' }, kamer: r, groep: g };
    }
  }
  return null;
}

function lampBlad(id) {
  const v = vindLamp(id);
  if (!v) return null;
  const { d, kamer } = v;
  const mag = huisData?.lichtBedienen === true;
  const op = lampAan(d);
  const zin = [v.groep ? t('apparaten.groep.in', { groep: v.groep.naam }) : null, kamer?.naam ?? t('apparaten.zonderKamer'), t(op ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit'), d.via ? t('apparaten.via', { via: d.via }) : null].filter(Boolean).join(' · ');
  const schakel = `<button type="button" class="schakelaar" role="switch" aria-checked="${op}" aria-label="${esc(t('apparaten.lampAanUit', { naam: d.naam }))}" data-lamp="${esc(d.id)}" ${mag ? '' : 'disabled'}></button>`;
  const helder = mag && d.dimbaar ? regel(t('apparaten.blad.helder'), `<input type="range" min="1" max="100" step="1" value="${d.helderheidPct ?? 100}" data-helder="${esc(d.id)}" aria-label="${esc(t('apparaten.blad.helder'))}">`) : '';
  // Een verborgen kamer heeft geen eigen pagina: die haal je terug bij Je huis.
  const plek = v.verborgen ? 'jehuis.html#bg' : kamer ? `kamer.html#${encodeURIComponent(kamer.id)}/${encodeURIComponent(d.id)}` : 'jehuis.html#bg/apparaten';
  return {
    naam: d.naam,
    zin,
    html: v.groep
      ? `${regel(t('w.aan'), schakel)}${helder}${mag ? '' : `<p class="hand-hoe">${esc(t('kamer.lichtUit'))}</p>`}<div class="hand-onder"><button type="button" class="hand-terug" data-vrij="lamp:${esc(v.groep.id)}">${esc(v.groep.naam)} ›</button></div>`
      : `${regel(t('w.aan'), schakel)}${helder}${mag ? '' : `<p class="hand-hoe">${esc(t('kamer.lichtUit'))}</p>`}${instellen.lampgroepRegel(d)}${onder([[plek, t(v.verborgen ? 'apparaten.blad.verborgen' : kamer ? 'apparaten.blad.inKamer' : 'apparaten.kiesKamer')]])}`,
  };
}

function bufferBlad(id) {
  const b = (state?.bewoner?.warmtebuffers ?? []).find((x) => x.id === id);
  if (!b) return null;
  const temp = b.temperatuurC == null ? null : regel(t('w.nu2'), `<b>${nl(b.temperatuurC, 0)}°</b>`);
  const kw = b.vermogenW != null ? regel(t('apparaten.blad.vermogen'), `<b>${nl(b.vermogenW / 1000)} kW</b>`) : '';
  const kamer = plekVan(b.id, b.actuator);
  // Waar staat hij? open (besluit 318): dan alleen de kamers.
  const kiezen = instellen.kiezen(b.id, b.naam);
  if (kiezen) return { naam: b.naam, zin: b.kop, html: kiezen };
  return {
    naam: b.naam,
    zin: b.kop,
    html: `${instellen.regels('buffer', b.id)}<p class="hand-hoe">${esc(b.zin)}</p>${temp ?? ''}${kw}${onder(kamer ? [[kamer, t('apparaten.blad.inKamer')]] : [])}`,
  };
}

/** Een apparaat dat niet op zon staat (besluit 318): waar het staat, en op zon zetten, in zijn blad. */
function opZonBlad(id) {
  const a = (aansluiting?.gevonden?.apparaten ?? []).find((x) => x.id === id) ?? (aansluiting?.configuratie?.apparaten ?? []).find((x) => x.id === id);
  if (!a) return null;
  const kiezen = instellen.kiezen(id, a.naam);
  const metZon = app.huisSoort()?.zon !== false;
  return { naam: a.naam, zin: metZon ? t('apparaten.nietOpZon') : '', html: kiezen ?? `${instellen.regels('witgoed', id, { naam: a.naam })}<p class="hand-hoe">${esc(t(metZon ? 'apparaten.opZonHoe' : 'witgoed.opTijdHoe'))}${window.hulp?.vraag('apparaat-op-zon') ?? ''}</p>` };
}

function accuBlad() {
  const o = huisData?.opslag?.batterij;
  if (!o) return null;
  const lijst = huisData?.opslag?.batterijen;
  const naam = lijst?.length > 1 ? t('apparaten.accuSamen', { n: lijst.length }) : o.naam;
  const doet = o.stand === 'laadt' ? t('auto.stand.laadt') : o.stand === 'levert' ? t('apparaten.levert') : o.stand === 'rust' ? t('thuis.lading.rust') : t('w.onbekend');
  const w = o.vermogenW;
  return {
    naam,
    zin: doet,
    html: `${regel(t('apparaten.lading'), `<b>${o.pct == null ? esc(t('w.onbekend2')) : `${nl(o.pct, 0)}%`}</b>`)}${w != null ? regel(t('apparaten.blad.vermogen'), `<b>${nl(Math.abs(w) / 1000)} kW</b>`) : ''}${accuRegels(lijst)}${[accuMaatZin(o), accuSchaduwZin() ?? t('apparaten.batterijKijkt')].filter(Boolean).map((z) => `<p class="hand-hoe">${esc(z)}</p>`).join('')}<div class="in-groep"><h4>${esc(t('w.instellen'))}</h4></div>${instellen.regels('accu', o.id ?? '')}`,
  };
}

function schakelaarBlad(id) {
  const s = (schakelaarData?.schakelaars ?? []).find((x) => x.id === id);
  if (!s?.keuze) return null;
  const mag = schakelaarData?.bedienen === true && s.keuze.mag === 'hand';
  return {
    naam: s.keuze.naam || s.naam,
    zin: [t(`toev.wat.${s.keuze.wat}`), t('apparaten.via', { via: s.model ?? s.koppeling })].join(' · '),
    html: `${s.temperatuurC != null ? regel(t('w.nu2'), `<b>${nl(s.temperatuurC, 1)}°</b>`) : ''}<div class="knoprijen vrij-knoppen">${knopRijen(s)}${stekkerRegel(s)}</div>${s.nuW != null ? regel(t('apparaten.blad.vermogen'), `<b>${nl(s.nuW / 1000)} kW</b>`) : ''}${!s.meet && s.keuze.vermogenW != null ? `<p class="hand-hoe">${esc(t('apparaten.ingevuldZin', { w: s.keuze.vermogenW }))}</p>` : ''}${zonBlok(s)}${mag ? '' : `<p class="hand-hoe">${esc(t(schakelaarData?.bedienen ? 'w.sunarcKijktMee' : 'hand.stekkerAlleenAddon'))}</p>`}${onder([[`toevoegen.html#s-${encodeURIComponent(s.id)}`, t('w.instellen')]])}`,
  };
}

/** Op zon in het blad van een schakelaar (besluit 304): wat hij doet, of dat het kan. */
function zonBlok(s) {
  if (!s.opZonId) return '';
  const b = opZonVan(s);
  if (!b) return `<p class="hand-hoe">${esc(t('apparaten.kanOpZon'))}</p>`;
  return `${regel(t('w.opZon'), `<b>${esc(b.kop)}</b>`)}${b.zin ? `<p class="hand-hoe">${esc(b.zin)}</p>` : ''}`;
}

/** Het blad bij een sleutel als "lamp:light.x", "buffer:boiler", "accu" of "schakelaar:id". */
function vrijBlad(sleutel) {
  const [soort, ...rest] = sleutel.split(':');
  const id = rest.join(':');
  if (soort === 'lamp') return lampBlad(id);
  if (soort === 'buffer') return bufferBlad(id);
  if (soort === 'accu') return accuBlad();
  if (soort === 'schakelaar') return schakelaarBlad(id);
  if (soort === 'opzon') return opZonBlad(id);
  if (soort === 'laden') return ladenBlad(id);
  if (soort === 'camera') return cameraBlad(id);
  if (soort === 'zonwering') return zonweringBlad(id);
  if (soort === 'sensor') return sensorBlad(id);
  // De lijst van laden en van de thuisaccu (besluit 318): zoals eerst bij Energie, nu vanuit Toevoegen.
  return null;
}

/** Een auto of laadpaal (besluit 318): dezelfde keuzes als eerst bij Energie; bovenin Hele pagina naar de pagina Auto. */
function ladenBlad(id) {
  const x = (aansluiting?.laden?.apparaten ?? []).find((y) => y.id === id);
  if (!x) return null;
  return {
    naam: x.naam,
    zin: t(x.rol === 'auto' ? 'laden.rol.auto' : 'laden.rol.laadpaal'),
    pagina: x.rol === 'auto' ? `auto.html#${encodeURIComponent(id)}` : 'auto.html',
    html: instellen.regels('laden', id),
  };
}
const openVrijBlad = (sleutel) => {
  instellen.sluit();
  void instellen.laad();
  hand.openVrij(sleutel, () => vrijBlad(sleutel));
};
// Iets ingesteld op de kaart (besluit 318): de kaarten en het open blad opnieuw.
addEventListener('instellen', () => hand.verfris());

/** De helderheid van een lamp, zodra je de schuif loslaat; door dezelfde deur als een kamer. */
document.addEventListener('change', (e) => {
  const el = e.target.closest?.('[data-helder]');
  if (!el) return;
  lampWens.zet([el.dataset.helder], true);
  void deur('api/licht', { doel: 'lamp', id: el.dataset.helder, aan: true, helderheidPct: Number(el.value) }).catch(() => null);
  for (const ms of [800, 2500]) setTimeout(() => void laadAlles(), ms);
});

/** Een schakelaar met de hand aan of uit (besluit 297), door dezelfde deur als een stekker. */
async function schakelKnop(knop, aan) {
  knopWens.set(knop, aan);
  teken();
  try {
    await deur('api/schakelaar', { knop, aan });
  } catch {
    // Geen verbinding: de stand van Home Assistant komt vanzelf terug.
  }
  for (const ms of [800, 2500]) setTimeout(() => void laadAlles(), ms);
  setTimeout(() => {
    knopWens.delete(knop);
    teken();
  }, 6000);
}

/** In een paar woorden wat een soort nu doet, voor zijn kop. */
function samenvatting(kaarten) {
  const opZon = kaarten.filter((k) => k.dataset.wachtzon === 'true').length;
  const wacht = kaarten.filter((k) => k.dataset.wacht === 'true' && k.dataset.wachtzon !== 'true').length;
  const bezig = kaarten.filter((k) => k.dataset.actief === 'true' && k.dataset.wacht !== 'true').length;
  return [bezig ? t('apparaten.bezig', { n: bezig }) : '', opZon ? t('apparaten.wachtenOpZon', { n: opZon }) : '', wacht ? t('apparaten.wachten', { n: wacht }) : ''].filter(Boolean).join(' · ') || t('apparaten.rustig');
}

/** Een soort: de kop met het icoon, en de kaarten of de kamers met lampen. */
function soortBlok(soort, inhoud, klein) {
  const el = document.createElement('section');
  el.className = 'soort';
  el.dataset.soort = soort;
  // Zo breed als hij kaarten heeft, hooguit drie: kleine soorten delen een rij op de wand.
  el.style.setProperty('--breed', String(Math.min(3, Math.max(1, inhoud.length))));
  el.innerHTML = `<h2><span class="sik" style="background: rgba(${SOORT_VLAK[soort]}, 0.14)">${iconen.svg(SOORT_IK[soort])}</span>${esc(t(`apparaten.soort.${soort}`))}<small>${esc(klein)}</small></h2><div class="${soort === 'licht' ? 'kamers' : 'kaarten'}"></div>`;
  el.lastElementChild.append(...inhoud);
  return el;
}

/** Welke soorten op de telefoon open staan; zolang deze pagina open is. */
const openSoorten = new Set();
function vouw(blok, n) {
  const soort = blok.dataset.soort;
  const open = openSoorten.has(soort) || !!blok.querySelector('.mist');
  const h = blok.querySelector('h2');
  blok.classList.add('vouw');
  blok.classList.toggle('dicht', !open);
  h.innerHTML = `<button type="button" class="soortkop" data-vouw="${esc(soort)}" aria-expanded="${open}">${h.innerHTML.replace('<small>', `<small><b class="tal">${n}</b>`)}<span class="pijl" aria-hidden="true">›</span></button>`;
}
document.addEventListener('click', (e) => {
  const k = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-vouw]'));
  if (!k) return;
  const blok = k.closest('.soort');
  const open = blok.classList.contains('dicht');
  if (open) openSoorten.add(k.dataset.vouw);
  else openSoorten.delete(k.dataset.vouw);
  blok.classList.toggle('dicht', !open);
  k.setAttribute('aria-expanded', String(open));
});

/** De rij met soorten bovenaan; een tik toont alleen die soort, Alles weer alles (besluit 296). */
function tekenSoortenRij(soorten, aantal) {
  const nu = gekozenSoort && soorten.includes(gekozenSoort) ? gekozenSoort : 'alles';
  const knop = (id, naam, n) => `<button type="button" data-naar="${id}" aria-pressed="${id === nu}">${esc(naam)}<small>${n}</small></button>`;
  const html = [knop('alles', t('apparaten.alles'), Object.values(aantal).reduce((a, b) => a + b, 0)), ...soorten.map((s) => knop(s, t(`apparaten.soort.${s}`), aantal[s]))].join('');
  $$('[data-soorten]').forEach((el) => {
    if (el.dataset.html !== html) {
      el.innerHTML = html;
      el.dataset.html = html;
    }
  });
}
/**
 * De gekozen soort blijft staan als je terugkomt, op dit toestel. Kom je voor één apparaat (#wg- of #klimaat-, zoals
 * de kaart van de droger op Thuis), dan eerst zijn soort, zonder de bewaarde keuze te veranderen.
 */
let gekozenSoort = (() => {
  if (wgUitAdres) return 'witgoed';
  if (klimaatUitAdres) return 'klimaat';
  // Van Toevoegen (besluit 422): `#soort-cameras` opent die soort.
  const uitAdres = location.hash.match(/^#soort-([a-z]+)$/)?.[1];
  if (uitAdres && SOORTEN.includes(uitAdres)) return uitAdres;
  try {
    return localStorage.getItem('sc-apparaten-soort');
  } catch {
    return null;
  }
})();

document.addEventListener('click', (e) => {
  // De stekker bij een schakelaar opent zijn eigen blad (besluit 300).
  const stBlad = e.target.closest('[data-stekkerblad]');
  if (stBlad) {
    void hand.openStekker(stBlad.dataset.stekkerblad);
    return;
  }
  const knop = e.target.closest('[data-knop]');
  if (knop && !knop.disabled) {
    void schakelKnop(knop.dataset.knop, knop.getAttribute('aria-checked') !== 'true');
    return;
  }
  const lamp = e.target.closest('[data-lamp]');
  if (lamp && !lamp.disabled) {
    schakelLamp(lamp);
    return;
  }
  // Een lampgroep open of dicht (kwaliteitsronde 3, 4b).
  const klap = e.target.closest('[data-klap]');
  if (klap) {
    const id = klap.dataset.klap;
    if (!openGroepen.delete(id)) openGroepen.add(id);
    tekenNu();
    document.querySelector(`${app.zicht()} [data-klap="${CSS.escape(id)}"]`)?.focus();
    return;
  }
  // Het blad van een apparaat (besluit 298): de naam van een lamp, of een kaart buiten een knop of keuze.
  const naam = e.target.closest('button[data-vrij]');
  const kaart = e.target.closest('.app[data-vrij]');
  if (naam || (kaart && (e.target.closest('.kaartnaam') || !e.target.closest('button, a, input, select')))) {
    openVrijBlad((naam ?? kaart).dataset.vrij);
    return;
  }
  const naar = e.target.closest('[data-naar]');
  if (!naar) return;
  gekozenSoort = naar.dataset.naar;
  try {
    localStorage.setItem('sc-apparaten-soort', gekozenSoort);
  } catch {
    // Zonder opslag geldt de keuze tot de pagina sluit.
  }
  tekenNu();
  // Bovenaan beginnen: op de wand in de lijst, op de telefoon net onder de kop.
  $$('#wand [data-apparaten]').forEach((el) => (el.scrollTop = 0));
  if (app.telStand() && scrollY > 0) document.querySelector('#tel [data-soorten]')?.scrollIntoView({ block: 'start' });
});

/* ------------------------------------------------------------ tekenen */

/*
 * Wat SunArc zou doen, één keer (besluit 226): zeggen twee of meer kaarten
 * hetzelfde ("verwarmen naar 20° · onder het doel"), dan staat dat bovenaan en
 * niet op elke kaart.
 */
function zouSamen(kaarten, plek) {
  const tel = new Map();
  for (const k of kaarten) if (k.dataset.zou) tel.set(k.dataset.zou, (tel.get(k.dataset.zou) ?? 0) + 1);
  const samen = [...tel].filter(([, n]) => n > 1);
  for (const k of kaarten) if (samen.some(([wat]) => wat === k.dataset.zou)) k.querySelector('.zin')?.remove();
  const regel = plek?.querySelector('[data-zou-samen]');
  if (!regel) return;
  regel.hidden = !samen.length;
  regel.textContent = samen.map(([wat, n]) => t('apparaten.zouSamen', { n, wat: wat.replace(/\.$/, '') })).join(' ');
}

/** De kaarten per soort, nieuw getekend; wat nu iets doet eerst (besluit 140). */
function kaartenPerSoort() {
  const lijst = state.bewoner?.uitstelbaar ?? [];
  const buffers = state.bewoner?.warmtebuffers ?? [];
  const opZon = new Set([...lijst, ...buffers].map((d) => d.id));
  const gevonden = (aansluiting?.gevonden?.apparaten ?? []).filter((a) => !opZon.has(a.id));
  const opslag = huisData?.opslag ?? {};
  const per = {
    klimaat: klimaat().map(klimaatKaart),
    witgoed: lijst.map(kaart),
    water: buffers.filter((b) => b.soort !== 'stekker').map(bufferKaart),
    // Een stekker die bij een schakelaar hoort (besluit 300), staat bij die schakelaar.
    stekkers: buffers.filter((b) => b.soort === 'stekker' && !stekkersBijSchakelaar().has(b.id)).map(bufferKaart),
    auto: [...(opslag.autos ?? (opslag.auto ? [opslag.auto] : [])).map(autoKaart), ...(aansluiting?.laden?.apparaten ?? []).filter((x) => x.rol === 'laadpaal' && x.aan).map(paalKaart)],
    energie: opslag.batterij ? [ladingKaart('batterij', opslag.batterij)] : [],
    // Een schakelaar met iets anders dan een lamp (besluit 297); een lamp staat bij Licht.
    // Alle camera's: één camera is één kaart, met wat er ook in zit.
    cameras: (camData?.cameras ?? []).map(cameraKaart),
    // Screens en zonneschermen, in de volgorde van het huis.
    zonwering: schermen().map(schermKaart),
    schakelaars: (schakelaarData?.schakelaars ?? []).filter((x) => x.keuze && x.keuze.wat !== 'lamp' && !KLIMAAT_WAT.has(x.keuze.wat)).map(schakelaarKaart),
    // Sensoren (besluit 403): wat nog geen plek heeft eerst.
    sensoren: [...sensoren().filter((x) => !x.r), ...sensoren().filter((x) => x.r)].map(sensorKaart),
  };
  // Een kachel of ventilator achter een schakelaar bij Klimaat (besluit 300).
  per.klimaat.push(...(schakelaarData?.schakelaars ?? []).filter((x) => x.keuze && KLIMAAT_WAT.has(x.keuze.wat)).map(schakelaarKaart));
  // Verborgen bij Toevoegen of in Je huis (versie 3): geen kaart.
  const verborgen = new Set((huisData?.verborgen ?? []).map((x) => x.id));
  for (const a of gevonden) if (!stekkersBijSchakelaar().has(a.id) && !verborgen.has(a.id)) (per[soortVanGevonden(a.soort)] ??= []).push(nietOpZon(a));
  // De zonwering blijft op zijn plek: een kaart springt niet weg onder de knop die je net tikte.
  for (const s of Object.keys(per)) if (s !== 'zonwering' && s !== 'sensoren') per[s] = [...per[s].filter((k) => k.dataset.actief === 'true'), ...per[s].filter((k) => k.dataset.actief !== 'true')];
  return per;
}

function tekenNu() {
  app.schaal();
  if (!state) return;
  app.luchtVan(zon, state.bewoner?.stromen?.zonKw ?? 0);
  tekenZonchip();
  const vakken = lampenPerKamer();
  let soortenNu = [];
  const aantal = {};
  for (const box of $$('[data-apparaten]')) {
    // Een knop met focus niet onder de vinger weghalen.
    if (box.contains(document.activeElement) && document.activeElement !== document.body && !document.activeElement.matches('[data-lamp], [data-knop], [data-vouw], [data-schermknop], [data-klap]')) continue;
    const per = kaartenPerSoort();
    zouSamen(Object.values(per).flat(), box.closest('#wand, #tel'));
    const blokken = [];
    soortenNu = [];
    for (const s of SOORTEN) {
      if (s === 'licht') {
        if (!vakken.length) continue;
        const lampen = vakken.flatMap((v) => v.lampen);
        const aan = lampen.filter(lampAan).length;
        blokken.push(soortBlok('licht', vakken.map(kamerVak), aan ? t('apparaten.lampenAan', { n: aan, m: lampen.length }) : t('apparaten.lampenUit')));
        aantal.licht = lampen.length;
      } else {
        const kaarten = per[s] ?? [];
        if (!kaarten.length) continue;
        blokken.push(soortBlok(s, kaarten, s === 'cameras' ? camSamen(kaarten) : s === 'zonwering' ? schermSamen() : s === 'sensoren' ? sensorSamen(kaarten) : samenvatting(kaarten)));
        aantal[s] = kaarten.length;
      }
      soortenNu.push(s);
    }
    // Licht is altijd zo breed als de pagina.
    blokken.find((b) => b.dataset.soort === 'licht')?.style.setProperty('--breed', '3');
    // Een soort gekozen in de rij: alleen die soort, over de hele breedte (besluit 296).
    const alleen = gekozenSoort && gekozenSoort !== 'alles' && blokken.some((b) => b.dataset.soort === gekozenSoort) ? gekozenSoort : null;
    for (const b of blokken) {
      b.hidden = alleen != null && b.dataset.soort !== alleen;
      if (alleen) b.style.setProperty('--breed', '3');
    }
    // Op de telefoon bij Alles: elke soort één regel met het aantal, een tik zet hem open.
    // Een soort waar iets mist, staat open.
    if (box.closest('#tel') && !alleen) for (const b of blokken) vouw(b, aantal[b.dataset.soort] ?? 0);
    // Waar je stond, blijft staan: het scrollen in de wand gaat niet terug naar boven.
    const top = box.scrollTop;
    box.replaceChildren(...blokken);
    box.scrollTop = top;
  }
  tekenSoortenRij(soortenNu, aantal);
  // Een open blad volgt wat er verandert, zoals een lamp die aan ging of een droger die klaarstaat.
  hand.verfris(witgoedNu);
  // Hoeveel er nieuw gevonden is: de lijst van Toevoegen zelf (toevoeglijst.js), dus nooit iets wat daar niet staat.
  const nieuw = !allesBinnen ? null : toevoeglijst({ huisData, aansluiting, schakelaars: schakelaarData?.schakelaars ?? [], stekkers: stekkerLijst, buffers: state.bewoner?.warmtebuffers ?? [] }).nieuwAlles().length;
  if (nieuw != null) {
    try {
      // De zijbalk op de wand noemt het getal bij Toevoegen, ook op een andere pagina.
      localStorage.setItem('sc-nieuw-tel', String(nieuw));
    } catch {
      // Zonder opslag zonder getal.
    }
  }
  $$('[data-nieuw-tel]').forEach((el) => {
    if (nieuw == null) return;
    el.hidden = nieuw === 0;
    el.textContent = String(nieuw);
    el.setAttribute('aria-label', t('w.nieuw', { n: nieuw }));
    // De naam van de knop zelf noemt het getal ook (WCAG 2.5.3): op de telefoon staat er alleen + en het getal.
    const knop = el.closest('a[aria-label]');
    if (knop) knop.setAttribute('aria-label', nieuw ? `${t('w.apparaatToevoegen')}, ${t('w.nieuw', { n: nieuw })}` : t('w.apparaatToevoegen'));
  });
  // Van Thuis met #auto of #batterij: naar die kaart (besluit 182), één keer.
  const doel = location.hash.slice(1);
  if ((doel === 'auto' || doel === 'batterij') && !naarKaart) {
    const k = document.querySelector(`${app.telStand() ? '#tel' : '#wand'} [data-lading="${doel}"]`);
    if (k) {
      naarKaart = true;
      // Op de telefoon: zijn soort eerst open.
      const dicht = k.closest('.soort.dicht');
      if (dicht) {
        openSoorten.add(dicht.dataset.soort);
        dicht.classList.remove('dicht');
        dicht.querySelector('[data-vouw]')?.setAttribute('aria-expanded', 'true');
      }
      k.scrollIntoView({ block: 'center' });
    }
  }
  openUitAdres();
}
let naarKaart = false;

// De regel naar Klimaat op een kaart die zelf een link of een blad is: eerst, en alleen hij.
document.addEventListener('click', (e) => {
  const z = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-opzon-klimaat]'));
  if (!z) return;
  e.preventDefault();
  e.stopPropagation();
  location.href = z.dataset.opzonKlimaat ?? 'comfort.html';
}, true);

/* -------------------------------------------------------------- starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);

app.start('apparaten');
void laadAlles();
// Het blad van een apparaat (besluit 238): een tik op een klimaatapparaat of witgoed dat op zon wacht.
async function laadHand() {
  await Promise.allSettled([hand.laad(), hand.laadStekkers()]);
  teken();
}
void laadHand();
setInterval(() => void laadHand(), 60_000);
addEventListener('handveranderd', () => void laadAlles());
/**
 * Het blad van witgoed. Het haalt eerst nog wat op; kwam er in die tijd een nieuwe stand binnen, dan tekende de pagina
 * al voordat het blad er was. Daarom daarna meteen gelijk trekken, anders staat er tot de volgende minuut een oude stand.
 */
async function openWitgoed(id) {
  await hand.openWitgoed(witgoedNu.get(id));
  hand.verfris(witgoedNu);
}
function openBlad(kaartEl) {
  if (kaartEl.dataset.blad === 'klimaat') void hand.openen(kaartEl.dataset.klimaat);
  else if (kaartEl.dataset.blad === 'witgoed' && witgoedNu.has(kaartEl.dataset.wg)) void openWitgoed(kaartEl.dataset.wg);
  else if (kaartEl.dataset.blad === 'stekker') void hand.openStekker(kaartEl.dataset.stekker);
  else return;
  $$('.app.gekozen').forEach((x) => x.classList.remove('gekozen'));
  kaartEl.classList.add('gekozen');
}
document.addEventListener('click', (e) => {
  const k = e.target.closest('.app[data-blad]');
  if (!k || e.target.closest('[data-hand], [data-meld-probleem]')) return;
  e.preventDefault();
  openBlad(k);
});
document.addEventListener('keydown', (e) => {
  const k = e.target.closest?.('.app[data-blad]');
  if (k && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openBlad(k);
    return;
  }
  // Het blad (besluit 298), alleen als de kaart zelf de focus heeft.
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.app[data-vrij]')) {
    e.preventDefault();
    openVrijBlad(e.target.dataset.vrij);
  }
});

setInterval(() => void laadAlles(), 60_000);
// In het voorbeeldhuis verschuift de klok (besluit 237): dan meteen vers.
addEventListener('voorbeeldklok', () => void laadAlles());
app.live((nieuw) => {
  state = nieuw;
  teken();
});
