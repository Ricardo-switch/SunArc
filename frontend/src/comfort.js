/*
 * Klimaat (besluit 317; eerst Comfort, besluit 130, schets Wand-Instellingen-
 * Comfort), op volgorde (besluit 457, schets Wand-Klimaat-Volgorde): eerst
 * wanneer elk dagdeel begint, voor het hele huis, en dan per kamer hoe warm. In
 * een kamer staat de dag als trap, met daaronder voorverwarmen, overdag en
 * 's nachts met − en +. Alles wordt meteen bewaard en de regeling rekent er
 * direct mee.
 *
 * Sinds stap 3 van de kwaliteitsronde (schets Wand-Klimaat-Kamer, 17 november
 * 2026) staat in het blad van een kamer ook wat ervoor zorgt: de apparaten met
 * wat SunArc ermee doet, en of een airco de cv helpt. Dat stond eerst bij Kamers
 * en indeling (Verwarmen en koelen) en bij Regeling (Klimaat, Helpen bij de cv).
 */
'use strict';

const { $$, nl, esc, haal } = app;

let comfort = null;
let state = null;
/** De indeling (api/indeling) en het huis (api/huis), voor wat er in een kamer verwarmt en koelt. */
let indeling = null;
let huisData = null;
/** De verwarming (besluit 167, sinds 350 bij Klimaat › Verwarming): soort en de thermostaat van de ketel. */
let verwarming = null;
/** Helpen bij de cv (besluit 292): welke airco's de ketel helpen, wanneer, en wat warmte kost. */
let helpen = null;
/** Dichte ruimtes buiten met een eigen kachel, zoals een tuinhuis (besluit 432): of ze op Vandaag staan. */
let buiten = [];
const BUITEN = 'b-';
/** Wat er in de kamer verwarmt en koelt (warmte.js); de kamer van de indeling zet tekenNu. */
const zorg = { info: null, huis: null, verwarming: null, kamer: null, kort: true, bewaar: bewaarIndeling, teken: () => teken(), bijToestel: cvRegel, vermogens: null, stroommeters: null };
const warm = warmte.maak(zorg);
/** Wiens comfort (besluit 147): uit het adres, anders dat van wie er kijkt. */
const vanBewoner = new URLSearchParams(location.search).get('bewoner');
const deur = `api/comfort${vanBewoner ? `?bewoner=${encodeURIComponent(vanBewoner)}` : ''}`;
/** Voorrang en de dagdelen zijn van het huis: alleen bij het comfort van de hoofdgebruiker. */
const vanHetHuis = () => !comfort?.van || comfort.van.hoofd;
let zon = null;
/** Wat een dagdeel was voor het uit ging, zodat een tik terug niet de standaard geeft: "kamer:dagdeel:soort". */
const voorUit = new Map();
/** De kamer die Afwezig en vakantie laat zien. */
let afwezigKamer = null;
/** Dagdelen waarin het huis niet op zon laadt, zoals in pv-surplus. */
const ZONLOOS = new Set(['nacht', 'vakantie']);

/** De dag op de balk en in de trap: de ochtend krijgt de helft, want daar zitten voorverwarmen en overdag dicht op elkaar. */
const DAGSCHAAL = [[0, 0], [300, 13], [570, 63], [1200, 79], [1440, 100]];
const uurPct = (uur) => tijdschuif.naarPct(DAGSCHAAL, uur * 60);
const klokUur = (uur) => app.klokUur(uur);
/** De kleuren van de dagdelen, overal dezelfde; weg en vakantie zijn grijs. */
const DAGDEEL_KLEUR = { voorverwarmen: 'rgb(255 122 77 / 0.85)', dag: 'rgb(247 181 72 / 0.72)', nacht: 'rgb(143 134 255 / 0.75)', afwezig: 'rgb(var(--wit) / 0.3)', vakantie: 'rgb(var(--wit) / 0.3)' };
const graden = (c) => `${nl(c, Number.isInteger(c) ? 0 : 1)}°`;
const MODI = ['dag', 'voorverwarmen', 'nacht', 'afwezig', 'vakantie'];
/** Een nieuw doel als je verwarmen of koelen aanzet in een dagdeel: de standaard voor een nieuw huis (besluit 204). */
const nieuw = (soort, m) => (soort === 'heat' ? comfort.standaard.warm : comfort.standaard.koel)[m];
/** Een kamer op de standaard (besluit 204): verwarmen in elk dagdeel als hij dat kan, koelen alleen overdag. */
function standaardModi(k) {
  const s = comfort.standaard;
  // Binnen wat de apparaten kunnen: een thermostaat die pas bij 16° begint, krijgt 16° voor weg.
  const binnen = (v, r) => (r ? Math.min(r[1], Math.max(r[0], v)) : v);
  const warm = (m) => (k.kanVerwarmen ? binnen(s.warm[m], k.haalbaar?.verwarmen) : null);
  return { dag: { heat: warm('dag'), cool: k.kanKoelen ? binnen(s.koel.dag, k.haalbaar?.koelen) : null }, voorverwarmen: { heat: warm(vanHetHuis() ? 'voorverwarmen' : 'dag'), cool: null }, nacht: { heat: warm('nacht'), cool: null }, afwezig: { heat: warm('afwezig'), cool: null }, vakantie: { heat: warm('vakantie'), cool: null } };
}
const opStandaard = (k) => k.nooitWarmerC == null && !(vanHetHuis() && k.voorMetAirco) && MODI.every((m) => k.modi[m].heat === standaardModi(k)[m].heat && k.modi[m].cool === standaardModi(k)[m].cool);
/** Een kamer terug naar standaard; voorverwarmen dan weer met alleen de cv. */
function naarStandaard(k) {
  k.modi = standaardModi(k);
  k.nooitWarmerC = null;
  if (vanHetHuis() && k.voorMetAirco != null) k.voorMetAirco = false;
}
const dagdelenStandaard = () => ['voorverwarmen', 'dag', 'nacht'].every((x) => comfort.dagdelen[x] === comfort.standaard.dagdelen[x]);
/** Na een tik op "Alles terug": eerst vragen of het zeker is. */
let allesVragen = false;

async function laadAlles() {
  const [c, s, z, i, h, a, b, bu, th, sm] = await Promise.allSettled([haal(deur), haal('api/state'), haal('api/zon'), haal('api/indeling'), haal('api/huis'), haal('api/aansluiting'), haal('api/helpen'), haal('api/buiten'), haal('api/thermisch'), haal('api/stroommeters')]);
  if (c.status === 'fulfilled') comfort = c.value;
  if (s.status === 'fulfilled') state = s.value;
  if (z.status === 'fulfilled') zon = z.value;
  if (i.status === 'fulfilled') indeling = i.value;
  if (h.status === 'fulfilled') huisData = h.value;
  if (a.status === 'fulfilled') verwarming = a.value?.antwoorden?.verwarming ?? null;
  if (b.status === 'fulfilled') helpen = b.value;
  if (bu.status === 'fulfilled') buiten = bu.value?.ruimtes ?? [];
  // Wat de slimme meter zag als een verwarming aanging (besluit 447), voor Meten en regeling.
  if (th.status === 'fulfilled') zorg.vermogens = th.value?.vermogens ?? null;
  // Eigen stroommeters bij elektrische verwarming (besluit 449): wat ze nu meten, en welke er te koppelen zijn.
  if (sm.status === 'fulfilled') zorg.stroommeters = sm.value ?? null;
  naarKamerAdres();
  teken();
}

/* ------------------------------------------------- kamers van de indeling */

/** De kamers van de indeling: de eigen, of het voorstel uit Home Assistant. */
const indelingKamers = () => (indeling?.indeling ?? indeling?.voorstel)?.kamers ?? [];
const binnen = (k) => k.etage !== 'buiten' && !huismodel.isBuiten({ id: k.etage }, k);
/** De ruimte zoals het huis hem toont. */
function ruimteVan(id) {
  for (const e of huisData?.etages ?? []) for (const r of e.ruimtes ?? []) if (r.id === id) return r;
  return null;
}
/** De kamer van de indeling die bij een kamer van Klimaat hoort (zijn regeling). */
function indelingVan(zoneId) {
  const ks = indelingKamers();
  return ks.find((k) => k.regelzone === zoneId && !k.meedoenMet) ?? ks.find((k) => !k.meedoenMet && ruimteVan(k.id)?.zoneId === zoneId) ?? ks.find((k) => k.id === zoneId) ?? null;
}
/** De kamers binnen die geen eigen kamer bij Klimaat zijn: ze doen nog niet mee, of met een andere kamer. */
function andereKamers() {
  if (!comfort) return [];
  const hoofd = new Set(comfort.kamers.map((k) => indelingVan(k.id)?.id).filter(Boolean));
  return indelingKamers().filter((k) => binnen(k) && !hoofd.has(k.id));
}
const ANDER = 'k-';
/** Een zone onder zijn kamer, met de kamer mee (zones als deel van de kamer): `z:kamer:zone`. */
const ZONE = 'z:';
/** De zones van een kamer van Klimaat, uit de indeling. */
const zonesVan = (kamerId) => indelingVan(kamerId)?.zones ?? [];
/** De kamer van Klimaat die een zone met een eigen regeling is: die staat onder zijn kamer, niet als kamer. */
const isZoneKamer = (id) => indelingKamers().some((k) => (k.zones ?? []).some((z) => z.regelzone === id));
/** Wat er in een zone gemeten wordt: van zijn regeling, of het gemiddelde van wat daar meet. */
function zoneTempVan(kamerId, zoneId) {
  const r = ruimteVan(kamerId);
  const reg = (r?.zones ?? []).find((x) => x.id === zoneId)?.regeling?.temperatuurC;
  if (reg != null) return reg;
  const c = (r?.apparaten ?? []).filter((a) => a.zone === zoneId && a.meting?.temperatuurC != null).map((a) => a.meting.temperatuurC);
  return c.length ? c.reduce((s, x) => s + x, 0) / c.length : null;
}

/**
 * Een oude link (`indeling.html#zolder/warmte`, een melding of een knop) wijst
 * naar een kamer van de indeling: open de kamer van Klimaat met zijn regeling,
 * of de kamer bij de andere kamers.
 */
function naarKamerAdres() {
  const id = decodeURIComponent(location.hash.slice(1)).replace(/\/warmte$/, '');
  if (!id || !comfort || comfort.kamers.some((k) => k.id === id) || id.startsWith(ANDER)) return;
  if (buiten.some((r) => r.id === id)) return void history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(BUITEN + id)}`);
  const k = indelingKamers().find((x) => x.id === id);
  if (!k) return;
  const zone = comfort.kamers.find((z) => indelingVan(z.id)?.id === k.id);
  history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(zone ? zone.id : ANDER + k.id)}`);
}

/** Wat er in de kamer verwarmt en koelt, met de indeling erbij (warmte.js). */
function zorgVoor(kamerId) {
  if (zorg.kamer !== kamerId) warm.sluit();
  Object.assign(zorg, { info: indeling, huis: huisData, verwarming, kamer: kamerId });
  const binnenwerk = kamerId ? warm.blad() : '';
  return binnenwerk;
}

/** Bewaren van de indeling (Verwarmen en koelen): daarna het huis opnieuw, want daar staan de rollen. */
async function bewaarIndeling(next, zin) {
  groep.zegBewaard('bezig', t('groep.bewaren'));
  try {
    const uit = await groep.stuur('api/indeling', next);
    if (uit == null) return false;
    if (!uit.ok) {
      groep.zegBewaard('fout', uit.fout);
      return false;
    }
    const [i, h, c, b, sm] = await Promise.allSettled([haal('api/indeling'), haal('api/huis'), haal(deur), haal('api/helpen'), haal('api/stroommeters')]);
    if (sm.status === 'fulfilled') zorg.stroommeters = sm.value ?? null;
    if (i.status === 'fulfilled') indeling = i.value;
    else indeling = { ...indeling, indeling: uit.antwoord };
    if (h.status === 'fulfilled') huisData = h.value;
    if (c.status === 'fulfilled') comfort = c.value;
    if (b.status === 'fulfilled') helpen = b.value;
    groep.zegBewaard('ok', zin || t('groep.bewaard'));
    teken();
    return true;
  } catch {
    groep.zegBewaard('fout', t('groep.geenVerbinding'));
    return false;
  }
}

/* ------------------------------------------------------------ de delen */

function samenvatting(k) {
  const d = k.modi.dag;
  const n = k.modi.nacht;
  const getal = (c) => nl(c, Number.isInteger(c) ? 0 : 1);
  const dag = d.heat != null && d.cool != null ? t('comfort.overdag.van', { van: getal(d.heat), tot: graden(d.cool) }) : d.heat != null ? t('comfort.overdag.graden', { graden: graden(d.heat) }) : d.cool != null ? t('comfort.overdag.tot', { tot: graden(d.cool) }) : t('comfort.overdag.niets');
  return n.heat != null && n.heat !== d.heat ? t('comfort.snachts', { dag, graden: graden(n.heat) }) : dag;
}

function delen() {
  if (!comfort) return [];
  const leeg = (k) => MODI.every((m) => k.modi[m].heat == null && k.modi[m].cool == null);
  const d = comfort.dagdelen;
  // De kamers die (nog) geen eigen regeling hebben: ook daar zie en kies je wat ervoor zorgt (besluit 317).
  const naamVanKamer = (id) => indelingKamers().find((x) => x.id === id)?.naam ?? id;
  const ander = andereKamers().map((k) => ({ id: ANDER + k.id, titel: k.naam, zin: k.meedoenMet ? t('klimaat.doetMee', { naam: naamVanKamer(k.meedoenMet) }) : t('klimaat.nietMee'), stand: 'leeg' }));
  const anderDeel = ander.length ? [{ kop: t('klimaat.andere') }, ...ander] : [];
  // Buiten (besluit 432): geen kamer van het huis, dus alleen of hij op Vandaag staat.
  const buitenDeel = buiten.length ? [{ kop: t('klimaat.buiten') }, ...buiten.map((r) => ({ id: BUITEN + r.id, titel: r.naam, zin: r.temperatuurC == null ? t('klimaat.buiten.geenMeter') : `${t('klimaat.buiten.opVandaag')}: ${t(`klimaat.buiten.${r.opVandaag}`).toLowerCase()}`, stand: r.temperatuurC == null ? 'leeg' : 'goed' }))] : [];
  // Een huis zonder slimme regeling (besluit 194): comfort per kamer kan erbij, meer niet.
  if (!comfort.kamers.length) return [{ id: 'erbij', titel: t('comfort.erbij.titel'), zin: t('comfort.erbij.kort'), stand: 'leeg' }, ...anderDeel, ...buitenDeel];
  const meten = vanHetHuis() ? metenKamers() : [];
  return [
    // Automatisch regelen (besluit 451 en 452) voorop: de kern van de app. Alleen voor wie over het huis gaat.
    // Op de telefoon staat er een kaart boven de lijst, met dezelfde schakelaars.
    ...(vanHetHuis() && wieRegelt.er() ? [{ id: 'regelt', icoon: 'schild', titel: t('regelt.titel'), zin: wieRegelt.zin(), stand: 'goed' }] : []),
    // Eerst wanneer, dan hoe warm (besluit 457): de dagdelen gelden voor elke kamer eronder.
    ...(vanHetHuis() ? [{ id: 'dagdelen', titel: t('instellingen.dagdelen'), zin: t('comfort.dagdelenZin', { dag: klokUur(d.dag), nacht: klokUur(d.nacht) }), stand: 'goed' }] : []),
    { kop: t('comfort.hoeWarmPerKamer') },
    // Een zone staat ingesprongen onder zijn kamer, niet als kamer (schets Wand-Klimaat-Subzone).
    ...comfort.kamers.filter((k) => !isZoneKamer(k.id)).flatMap((k) => {
      const ind = indelingVan(k.id);
      const subs = zonesVan(k.id).map((z) => {
        const eigen = z.regelzone ? comfort.kamers.find((x) => x.id === z.regelzone) : null;
        const temp = zoneTempVan(ind?.id ?? k.id, z.id);
        const tempTekst = temp != null ? `${nl(Math.round(temp * 10) / 10, 1)}°` : '';
        return eigen
          ? { id: eigen.id, titel: z.naam, zin: t('klimaat.zoneEigen', { zin: samenvatting(eigen) }), stand: 'goed', sub: true }
          : { id: `${ZONE}${k.id}:${z.id}`, titel: z.naam, zin: tempTekst ? t('klimaat.zoneZin', { temp: tempTekst }) : t('indeling.zone.metKamer'), stand: 'goed', sub: true };
      });
      return [{ id: k.id, titel: k.naam, zin: samenvatting(k), stand: leeg(k) ? 'leeg' : 'goed' }, ...subs];
    }),
    ...anderDeel,
    ...buitenDeel,
    { kop: t('w.hetHeleHuis') },
    // Helpen bij de cv (besluit 292): alleen als er een airco is die kan helpen. Eerst bij Regeling.
    ...(helpen?.aircos?.length ? [{ id: 'helpen', icoon: 'klimaat', titel: t('regeling.helpen'), zin: helpenZin(), stand: 'goed' }] : []),
    // Meten en regeling (besluit 345): alle kamers op één plek.
    ...(meten.length ? [{ id: 'meten', icoon: 'meters', titel: t('klimaat.meten'), zin: t('klimaat.meten.zin', { eigen: meten.filter((x) => x.soort === 'eigen').length, mee: meten.filter((x) => x.soort === 'mee').length }), stand: 'goed' }] : []),
    // De soort verwarming (besluit 350): stond bij Energie, hoort bij wie bij Klimaat zoekt. Alleen voor de hoofdgebruiker.
    ...(vanHetHuis() ? [{ id: 'verwarming', icoon: 'klimaat', titel: t('energie.verwarming'), zin: soortVerwarming.zin(), stand: soortVerwarming.stand() }] : []),
    ...(vanHetHuis() && (comfort.voorrang?.koelen?.length > 1 || comfort.voorrang?.verwarmen?.length > 1) ? [{ id: 'voorrang', titel: t('comfort.voorrang'), zin: voorrangZin(), stand: 'goed' }] : []),
    { id: 'afwezig', titel: t('comfort.afwezig'), zin: t('comfort.afwezigZin'), stand: 'goed' },
    // Terug naar standaard (besluit 204): alle kamers, en bij de hoofdgebruiker ook de dagdelen.
    { id: 'standaard', titel: t('w.terugNaarStandaard'), zin: comfort.kamers.every(opStandaard) && (!vanHetHuis() || dagdelenStandaard()) ? t('comfort.std.staat') : t('comfort.std.kort'), stand: 'goed' },
  ];
}

/* ------------------------------------------------------ een ruimte buiten */

/** Een ruimte buiten (besluit 432): wanneer hij op Vandaag staat, en waarom dat kan of wat er nog mist. */
function buitenVorm(id) {
  const r = buiten.find((x) => x.id === id);
  if (!r) return '';
  const kan = r.temperatuurC != null;
  const keus = (w) => `<button type="button" data-buiten-keuze="${w}" aria-pressed="${r.opVandaag === w}"${kan ? '' : ' disabled'}><i></i><span><b>${esc(t(`klimaat.buiten.${w}`))}</b><small>${esc(t(`klimaat.buiten.${w}Zin`))}</small></span></button>`;
  const regel = (ok, kop, zin) => `<li class="${ok ? '' : 'mist'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v9M12 18.5v.1'}"/></svg><span><b>${esc(kop)}</b><small>${esc(zin)}</small></span></li>`;
  return `<div class="buiten-vorm" data-buiten-ruimte="${esc(r.id)}">
    <div class="bv-kop"><h2>${esc(r.naam)}</h2>${kan ? `<span>${esc(t('w.nu'))} <b>${esc(graden(Math.round(r.temperatuurC * 10) / 10))}</b></span>` : ''}</div>
    <h3>${esc(t('klimaat.buiten.opVandaag'))}</h3>
    <div class="bv-keuzes" role="group" aria-label="${esc(t('klimaat.buiten.opVandaag'))}">${['gebeurt', 'altijd', 'nooit'].map(keus).join('')}</div>
    <h3>${esc(t(kan ? 'klimaat.buiten.omdat' : 'klimaat.buiten.mist'))}</h3>
    <ul class="bv-ja">${regel(true, t(kan ? 'klimaat.buiten.dicht' : 'klimaat.buiten.isDicht'), t('klimaat.buiten.dichtZin'))}${kan ? regel(true, t('klimaat.buiten.meter'), [r.meter, graden(Math.round(r.temperatuurC * 10) / 10)].filter(Boolean).join(', ')) : regel(false, t('klimaat.buiten.geenMeter'), t('klimaat.buiten.geenMeterZin'))}${regel(true, t(kan ? 'klimaat.buiten.kachel' : 'klimaat.buiten.isKachel'), r.apparaten.map((a) => a.naam).join(', '))}</ul>
    <p class="bv-uitleg">${esc(t('klimaat.buiten.apart'))}</p></div>`;
}
async function kiesBuiten(id, keuze) {
  const r = buiten.find((x) => x.id === id);
  if (!r || r.opVandaag === keuze) return;
  const was = r.opVandaag;
  r.opVandaag = keuze;
  teken();
  groep.zegBewaard('bezig', t('groep.bewaren'));
  try {
    const uit = await groep.stuur('api/buiten', { kamer: id, opVandaag: keuze });
    if (uit?.ok) return void groep.zegBewaard('ok', t('groep.bewaard'));
    if (uit) groep.zegBewaard('fout', uit.fout);
  } catch {
    groep.zegBewaard('fout', t('groep.geenVerbinding'));
  }
  r.opVandaag = was;
  teken();
}
document.addEventListener('click', (e) => {
  const knop = e.target.closest?.('[data-buiten-keuze]');
  if (knop) void kiesBuiten(knop.closest('[data-buiten-ruimte]').dataset.buitenRuimte, knop.dataset.buitenKeuze);
});

/* ------------------------------------------------------------ een kamer */

function wanneer(m) {
  const d = comfort.dagdelen;
  const uren = (a, b) => t('w.tot', { van: klokUur(a), tot: klokUur(b) });
  return { voorverwarmen: uren(d.voorverwarmen, d.dag), dag: uren(d.dag, d.nacht), nacht: uren(d.nacht, d.voorverwarmen), afwezig: t('w.alsNiemandThuisIs'), vakantie: t('comfort.wanneer.vakantie') }[m];
}
const NAAM = Object.fromEntries(MODI.map((m) => [m, t(m === 'voorverwarmen' ? 'motor.stand.voorverwarmen' : `comfort.naam.${m}`)]));

/** Tot waar het op zon mag, per soort, of null (besluit 133). */
function zonGrens(k, m, soort) {
  const p = k.modi[m];
  if (ZONLOOS.has(m) || !(k.opZonC > 0)) return null;
  if (soort === 'heat' && p.heat != null && k.opZon?.verwarmen) return p.heat + k.opZonC;
  if (soort === 'cool' && p.cool != null && k.opZon?.koelen) return p.cool - k.opZonC;
  return null;
}

/** De uren onder de dag; staan voorverwarmen en overdag dicht op elkaar, dan wijken ze uit elkaar. */
function dagUren() {
  const d = comfort.dagdelen;
  const krap = uurPct(d.dag) - uurPct(d.voorverwarmen) < 12;
  return [['voorverwarmen', krap ? ' links' : ''], ['dag', krap ? ' rechts' : ''], ['nacht', '']].map(([m, kant]) => `<span class="uur${kant}" style="left: ${uurPct(d[m]).toFixed(1)}%">${klokUur(d[m])}</span>`).join('');
}

/**
 * De dag van een kamer als trap (besluit 457): per dagdeel tot waar het
 * verwarmt, in de kleur van het dagdeel. Koelen is de blauwe streeplijn, en
 * gestreept geel hoever het op zon door mag (besluit 133).
 */
function trap(k) {
  const d = comfort.dagdelen;
  // Een eigen comfort heeft geen voorverwarmen: dat volgt de dag (besluit 282).
  const vroeg = vanHetHuis() ? 'voorverwarmen' : 'dag';
  const stukken = [[0, d.voorverwarmen, 'nacht'], [d.voorverwarmen, d.dag, vroeg], [d.dag, d.nacht, 'dag'], [d.nacht, 24, 'nacht']]
    .map(([a, b, m]) => ({ a, b, m, warm: k.modi[m].heat, koel: m === 'voorverwarmen' || (m === 'dag' && a === d.voorverwarmen) ? null : k.modi[m].cool, zonWarm: zonGrens(k, m, 'heat'), zonKoel: zonGrens(k, m, 'cool') }));
  const alle = stukken.flatMap((x) => [x.warm, x.koel, x.zonWarm, x.zonKoel]).filter((c) => c != null);
  if (!alle.length) return '';
  const laag = Math.min(...alle) - 3;
  const hoog = Math.max(...alle) + 1;
  const y = (c) => `${(((c - laag) / (hoog - laag)) * 100).toFixed(1)}%`;
  const plek = (x) => `left: ${uurPct(x.a).toFixed(1)}%; width: ${(uurPct(x.b) - uurPct(x.a)).toFixed(1)}%`;
  const zon = (x, van, tot) => `<i class="zon" style="${plek(x)}; bottom: ${y(Math.min(van, tot))}; height: ${((Math.abs(tot - van) / (hoog - laag)) * 100).toFixed(1)}%"></i>`;
  const vlak = (x, i) => [
    x.warm != null ? `<i class="warm" style="${plek(x)}; height: ${y(x.warm)}; background: ${DAGDEEL_KLEUR[x.m]}"></i><i class="lijn" style="${plek(x)}; bottom: ${y(x.warm)}; background: ${DAGDEEL_KLEUR[x.m]}"></i>` : '',
    x.zonWarm != null && x.m === 'dag' ? zon(x, x.warm, x.zonWarm) : '',
    x.zonKoel != null && x.koel != null ? zon(x, x.zonKoel, x.koel) : '',
    x.koel != null ? `<i class="koel" style="${plek(x)}; bottom: ${y(x.koel)}"></i>` : '',
    x.warm != null && i < 3 && uurPct(x.b) - uurPct(x.a) > 9 ? `<b${x.zonWarm != null ? ' class="onder"' : ''} style="left: ${((uurPct(x.a) + uurPct(x.b)) / 2).toFixed(1)}%; bottom: ${y(x.warm)}">${graden(x.warm)}</b>` : '',
    x.koel != null && x.m === 'dag' ? `<span class="koelt" style="right: ${(100 - uurPct(x.b)).toFixed(1)}%; bottom: ${y(x.koel)}">${esc(t('comfort.trap.koelen', { graden: graden(x.koel) }))}</span>` : '',
  ].join('');
  return `<div class="trap" role="img" aria-label="${esc(t('comfort.trap', { naam: k.naam }))}"><div class="trap-veld">${stukken.map(vlak).join('')}</div>${dagUren()}</div>`;
}

/** Boven de dag: wat gestreept geel betekent, de ruimte die de kamer op zon krijgt (besluit 133). Zonder een airco op zon is die er niet. */
function hoeWarmKop(k) {
  const ruimte = ['heat', 'cool'].some((s) => zonGrens(k, 'dag', s) != null);
  return `<div class="trapkop"><h4 class="kolomkop">${esc(t('klimaat.hoeWarm'))}</h4>${ruimte ? `<span class="zonruimte"><i></i>${esc(t('comfort.zonRuimte', { c: k.opZonC === 0.5 ? '½' : nl(k.opZonC, 0) }))}</span>` : ''}</div>`;
}

/** Wanneer verwarmen of koelen aan- en uitgaat, en wat op zon gebeurt (besluit 133): naast de kamer, onder Waarvoor is dit? */
function aanEnUit(k, m, soort) {
  const v = k.modi[m][soort];
  const h = k.hysterese ?? { aan: 0.3, uit: 0.2 };
  const zg = zonGrens(k, m, soort);
  if (soort === 'heat') return v == null ? '' : `${t('comfort.heat.aan', { aan: graden(v - h.aan), uit: graden(v + h.uit) })}${zg != null ? ` ${t('comfort.heat.zon', { graden: graden(zg) })}` : ''}`;
  if (v == null) return t(k.nooitWarmerC != null && !k.koeltVanNet ? 'comfort.cool.zonder' : 'comfort.cool.zonderNet', { graden: graden(k.nooitWarmerC ?? 0) });
  const net = k.koeltVanNet ? t('comfort.cool.aan', { aan: graden(v + h.aan), uit: graden(v - h.uit) }) : k.nooitWarmerC != null ? t('comfort.cool.netBoven', { graden: graden(k.nooitWarmerC) }) : t('comfort.cool.netNiet');
  return [zg != null ? t('comfort.cool.zon', { graden: graden(zg) }) : '', net].filter(Boolean).join(' ');
}
function aanUitLijst(k) {
  const punten = ['dag', 'nacht'].flatMap((m) => [k.kanVerwarmen ? ['w.verwarmen', aanEnUit(k, m, 'heat')] : null, k.kanKoelen && (m === 'dag' || k.modi[m].cool != null) ? ['w.koelen', aanEnUit(k, m, 'cool')] : null]
    .filter((x) => x?.[1]).map(([wat, zin]) => `<span><b>${esc(NAAM[m])}, ${esc(t(wat).toLowerCase())}</b>${esc(zin)}</span>`));
  return punten.length ? `<div class="aanuit">${punten.join('')}</div>` : '';
}

/** Verwarmen of koelen in een dagdeel: − en + om het getal, en een tik op het getal zet het uit. */
function stel(k, m, soort) {
  const v = k.modi[m][soort];
  const wat = t(soort === 'heat' ? 'w.verwarmen' : 'w.koelen');
  const bij = `${wat}, ${NAAM[m].toLowerCase()}`;
  const uit = t('comfort.wordUit', { wat });
  // Bij voorverwarmen niet: dan doet de cv het werk, niet de zon.
  const zg = m === 'voorverwarmen' ? null : zonGrens(k, m, soort);
  if (v == null) return `<button type="button" class="stel niets" data-aan="${soort}" aria-label="${esc(`${uit}, ${NAAM[m].toLowerCase()}. ${t('comfort.zetAan')}`)}">${esc(uit)}</button>`;
  return `<span class="stel ${soort}"><button type="button" data-dagstap="${soort}:-0.5" aria-label="${esc(bij)}, ${esc(t('hand.lager'))}">−</button><button type="button" class="getal" data-uit="${soort}" aria-label="${esc(bij)}, ${graden(v)}. ${esc(t('comfort.zetUit'))}"><b>${graden(v)}</b><small>${esc(wat.toLowerCase())}</small>${zg != null ? `<em>${esc(t(soort === 'heat' ? 'comfort.opZonTot' : 'comfort.opZonVanaf', { graden: graden(zg) }))}</em>` : ''}</button><button type="button" data-dagstap="${soort}:0.5" aria-label="${esc(bij)}, ${esc(t('hand.hoger'))}">+</button></span>`;
}

/** Waarmee het voorverwarmen gaat (besluit 457): alleen te kiezen met een cv en een airco in de kamer. */
function voorMet(k) {
  const cv = [undefined, null, 'cv', 'hybride'].includes(verwarming?.soort);
  const knop = (met, tekst) => `<button type="button" data-voormet="${met}" aria-pressed="${k.voorMetAirco === met}">${esc(t(tekst))}</button>`;
  return `<div class="voormet"><span>${esc(t('comfort.voorMet'))}</span><span class="keuze" role="group" aria-label="${esc(t('comfort.voorMet'))}">${knop(false, cv ? 'comfort.voorMet.cv' : 'comfort.voorMet.verwarming')}${knop(true, cv ? 'comfort.voorMet.cvAirco' : 'comfort.voorMet.verwarmingAirco')}</span></div>`;
}

/** Een dagdeel van een kamer: de kleur uit de trap, de naam met de uren, en wat het doet. */
function dagdeelRij(k, m) {
  const soorten = [k.kanVerwarmen ? 'heat' : null, k.kanKoelen && m !== 'voorverwarmen' ? 'cool' : null].filter(Boolean);
  if (!soorten.length) return '';
  const met = m === 'voorverwarmen' && k.voorMetAirco != null && k.modi[m].heat != null ? voorMet(k) : '';
  return `<div class="ddrij" data-modus="${m}"><i class="kleur" style="background: ${DAGDEEL_KLEUR[m]}"></i><div class="naam"><b>${esc(NAAM[m])}</b><span>${esc(wanneer(m))}</span></div><div class="stellen">${soorten.map((s) => stel(k, m, s)).join('')}</div>${met}</div>`;
}

/** Koelen van het net aan (besluit 417): de knop zegt meteen boven welke temperatuur. */
const plafondVoorstel = (k) => Math.max(comfort.bereik.plafond.min, (k.modi.dag.cool ?? comfort.standaard.koel.dag) + comfort.standaard.plafondBoven);

/** Zon en net, per kamer (besluit 133): hoeveel verder op zon, en of koelen van het net mag. */
function zonEnNet(k) {
  // Op zon staat op één plek (besluit 345): Energie › De zon verdelen. Hier een regel zonder knop, met de plek in de lijst.
  const plek = (comfort.voorrang?.zon ?? []).findIndex((z) => z.soort === 'kamer' && z.id === k.id);
  const zon = k.opZon?.verwarmen || k.opZon?.koelen
    ? `<a class="blok zonregel" href="energie.html#zon"><span class="stip" style="background: var(--zon)"></span><span><b>${esc(t('w.opZon'))}</b> · ${esc(t(k.opZonC > 0 ? 'comfort.zonRegel' : 'comfort.zonRegelNiet', { n: plek + 1, c: k.opZonC === 0.5 ? '½' : nl(k.opZonC, 0) }))}</span><span class="pijl" aria-hidden="true">›</span></a>`
    : '';
  const net = k.kanKoelen && !k.koeltVanNet
    ? `<div class="blok netregel" title="${esc(t(k.nooitWarmerC != null ? 'comfort.netUitleg' : 'comfort.netNooit'))}"><span class="label"><span class="stip" style="background: var(--ijs)"></span>${esc(t('comfort.koelenNet'))}${window.hulp?.vraag('koelen-van-het-net') ?? ''}</span>
        ${k.nooitWarmerC != null
          ? `<span class="stel cool"><button type="button" data-plafond="-0.5" aria-label="${esc(t('hand.lager'))}">−</button><button type="button" class="getal" data-plafond="geen" aria-label="${esc(`${t('comfort.bovenGraden', { graden: graden(k.nooitWarmerC) })}. ${t('comfort.zetUit')}`)}"><b>${esc(t('comfort.bovenGraden', { graden: graden(k.nooitWarmerC) }))}</b></button><button type="button" data-plafond="0.5" aria-label="${esc(t('hand.hoger'))}">+</button></span>`
          : `<div class="keuze" role="group" aria-label="${esc(t('comfort.koelenNet'))}"><button type="button" aria-pressed="true">${esc(t('w.nooit'))}</button><button type="button" data-plafond="aan" aria-pressed="false">${esc(t('comfort.bovenKnop', { graden: graden(plafondVoorstel(k)) }))}</button></div>`}</div>`
    : '';
  return zon || net ? `<div class="zonnet">${zon}${net}</div>` : '';
}

/** De luchtvochtigheid van een kamer achter de temperatuur, als er iets meet. */
const vochtBij = (r) => (r?.vochtPct != null ? ` · ${esc(t('kamer.vocht', { pct: Math.round(r.vochtPct) }))}` : '');

function kamerVorm(k) {
  const pz = state?.explanation?.perZone?.find((z) => z.zoneId === k.id);
  const nu = pz?.temperatureC;
  if (extraOpen && vanHetHuis()) return extraVorm(k);
  // De dag op volgorde (besluit 457); afwezig en vakantie hebben hun eigen deel (besluit 133).
  const rijen = [...(vanHetHuis() ? ['voorverwarmen'] : []), 'dag', 'nacht'].map((m) => dagdeelRij(k, m)).join('');
  const hoeWarm = rijen ? `${trap(k)}<div class="ddrijen">${rijen}</div>${vanHetHuis() ? extraWarm(k) : ''}` : '';
  // Hoe het nu gaat, bovenin het kamervak (besluit 163): daar komt ook wat het huis leerde.
  const kort = state?.bewoner?.kamers?.find((x) => x.zoneId === k.id)?.kort;
  // Terug naar standaard (besluit 204), in de kopregel: alleen als de kamer er niet al op staat.
  const terug = (k.kanVerwarmen || k.kanKoelen) && !opStandaard(k) ? `<button type="button" class="knop stdknop" data-standaard-kamer>${esc(t('comfort.std.kamer'))}</button>` : '';
  const kop = `<div class="bovenrij"><h2 class="kop-2">${esc(k.naam)}</h2>${kort ? `<span class="nukort">${esc(kort)}</span>` : ''}${terug}${nu != null ? `<span class="nu-temp">${esc(t('w.nu'))} <b>${graden(Math.round(nu * 10) / 10)}</b>${vochtBij(ruimteVan(indelingVan(k.id)?.id))}</span>` : ''}</div>`;
  // Wat ervoor zorgt (besluit 317): alleen bij het comfort van het huis; het eigen comfort van een bewoner gaat over hoe warm.
  const ind = vanHetHuis() ? indelingVan(k.id) : null;
  const zorgt = ind ? zorgVoor(ind.id) : vanHetHuis() ? zoneZorgt(k) : '';
  const automatisch = vanHetHuis() ? wieRegelt.inKamer(k.id) : '';
  if (!zorgt) return `${kop}${automatisch}${hoeWarm ? hoeWarmKop(k) : ''}${hoeWarm}${zonEnNet(k)}`;
  return `${kop}${automatisch}
    <div class="kolommen${zonesVan(k.id).length ? ' metzones' : ''}">
      <div class="kolom">${hoeWarmKop(k)}${hoeWarm}${zonEnNet(k)}</div>
      <div class="kolom zorgt" data-zorgt><h4 class="kolomkop">${esc(t('klimaat.zorgt'))}</h4>${zorgt}</div>
    </div>`;
}

/**
 * Een zone met een eigen regeling (besluit 306), zoals de zithoek van de
 * woonkamer: de apparaten van de zone met hun taak (18-11; eerst stond hier
 * "kies je bij de kamer", en daar stond "geregeld door de zone"), en de weg
 * naar de kamer. Geen zone, dan niets.
 */
function zoneZorgt(k) {
  const kamer = indelingKamers().find((x) => (x.zones ?? []).some((z) => z.regelzone === k.id));
  const zone = kamer?.zones.find((z) => z.regelzone === k.id);
  if (!kamer || !zone) return '';
  const naar = comfort.kamers.find((z) => indelingVan(z.id)?.id === kamer.id)?.id ?? ANDER + kamer.id;
  if (zorg.kamer !== kamer.id) warm.sluit();
  Object.assign(zorg, { info: indeling, huis: huisData, verwarming, kamer: kamer.id });
  const taken = warm.zoneTaken(kamer.id, zone.id);
  return `${taken || `<p class="klein geen-marge">${esc(t('klimaat.zoneLeeg', { zone: zone.naam, kamer: kamer.naam }))}</p>`}
    <a class="knop" href="#${encodeURIComponent(naar)}" style="align-self: flex-start">${esc(t('klimaat.naarKamer', { kamer: kamer.naam }))}</a>`;
}

/** Een kamer zonder eigen regeling (besluit 317): alleen wat ervoor zorgt, met de keuze om mee te doen. */
function anderVorm(id) {
  const k = indelingKamers().find((x) => x.id === id);
  if (!k) return '';
  const r = ruimteVan(k.id);
  const nu = r?.temperatuurC;
  return `<div class="bovenrij"><h2 class="kop-2">${esc(k.naam)}</h2>${nu != null ? `<span class="nu-temp">${esc(t('w.nu'))} <b>${graden(Math.round(nu * 10) / 10)}</b>${vochtBij(r)}</span>` : ''}</div>
    <p class="klein geen-marge">${esc(t(k.meedoenMet ? 'klimaat.doetMeeUitleg' : 'klimaat.nietMeeUitleg'))}</p>
    <div class="zorgt" data-zorgt>${zorgVoor(k.id)}</div>`;
}

/* ------------------------------------------------- helpen bij de cv (besluit 292) */

/** "1 uur 26 min", "45 min". */
function duur(min) {
  const u = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return u === 0 ? t('kamer.opening.min', { n: m }) : m === 0 ? t('regeling.helpen.uur', { n: u }) : t('regeling.helpen.uurMin', { u, m });
}
const gradenMin = (c) => `${nl(c, 1).replace('-', '−')}°`;

/** "2 airco's, 1 helpt nu". */
function helpenZin() {
  const aan = helpen.aircos.filter((a) => a.aan);
  if (!aan.length) return t('w.uit');
  const nu = aan.filter((a) => a.stand === 'helpt').length;
  // Kijkt SunArc mee, dan helpt er nog niets echt (besluit 313): "zou nu helpen".
  return [t('regeling.helpen.nAirco', { n: aan.length }), nu ? t(helpen.kijktMee ? 'regeling.helpen.nZouHelpen' : 'regeling.helpen.nHelpt', { n: nu }) : ''].filter(Boolean).join(', ');
}

/** Wat de airco vandaag deed of zou doen, kort. */
function vandaagZin(a) {
  const zou = helpen?.kijktMee === true;
  return a.vandaag.keer ? t(zou ? 'regeling.helpen.zouVandaag' : 'regeling.helpen.vandaag', { n: a.vandaag.keer, duur: duur(a.vandaag.minuten) }) : t('regeling.helpen.nogNiet');
}

/** Onder een airco in het blad van de kamer (schets Wand-Klimaat-Kamer): Helpt ook de cv, met een schakelaar. */
function cvRegel(sleutel) {
  const a = helpen?.aircos?.find((x) => x.id === sleutel);
  if (!a) return '';
  return `<div class="cvregel"><div class="l"><b>${esc(t('klimaat.cv'))}${window.hulp?.vraag('helpt-de-cv') ?? ''}</b><span>${esc(a.aan ? vandaagZin(a) : t('regeling.helpen.uit'))}</span></div><button type="button" class="schakelaar" role="switch" aria-checked="${a.aan}" aria-label="${esc(t('regeling.helpen.van', { naam: a.naam }))}" data-helpen-aan="${esc(a.id)}"></button></div>`;
}

/** Wat warmte nu kost, van de airco en van de ketel: twee balken en wat goedkoper is. */
function kostenBlok() {
  const k = helpen.kosten;
  if (!k) return `<p class="klein geen-marge">${esc(t('regeling.helpen.geenPrijzen'))} <a href="energie.html#prijzen">${esc(t('regeling.helpen.naarPrijzen'))}</a></p>`;
  const max = Math.max(k.airco, k.ketel);
  const balk = (label, w, kleur) => `<div class="kostbalk"><span>${esc(label)}</span><i><b style="width: ${Math.round((w / max) * 100)}%; background: ${kleur}"></b></i><em>${esc(t('regeling.helpen.ct', { ct: nl(w * 100, 0) }))}</em></div>`;
  const goedkoper = k.airco < k.ketel;
  const sub = [t('regeling.helpen.bijBuiten', { graden: gradenMin(k.buitenC) }), k.gelijkBijC != null ? t('regeling.helpen.gelijkBij', { graden: `${nl(Math.round(k.gelijkBijC), 0).replace('-', '−')}°` }) : ''].filter(Boolean).join(' ');
  return `<div class="kost">${balk(t('regeling.helpen.warmteAirco'), k.airco, 'var(--ijs)')}${balk(t('regeling.helpen.warmteKetel'), k.ketel, 'var(--gloed)')}
    <p class="oordeel"><b class="${goedkoper ? 'goed' : ''}">${esc(t(goedkoper ? 'regeling.helpen.aircoGoedkoper' : 'regeling.helpen.ketelGoedkoper'))}</b><span>${esc(sub)}</span></p></div>`;
}

/** Per airco: zijn eigen kamer, of hij helpt, wat hij nu doet en wat hij vandaag deed. */
function helperKaart(a) {
  const kijkt = a.kamer ? t('regeling.helpen.kijkt', { kamer: a.kamer, nu: a.kamerC != null ? gradenMin(a.kamerC) : '–', doel: a.doelC != null ? gradenMin(a.doelC) : '–' }) : '';
  const klok = a.sindsMs ? app.klokVan(a.sindsMs) : '';
  const zou = helpen?.kijktMee === true;
  const stand = {
    // Zolang SunArc meekijkt, schakelt het de airco niet: dan "zou helpen" (0.190.2).
    helpt: t(zou ? 'regeling.helpen.zouHelpt' : 'regeling.helpen.helpt', { klok, doel: a.doelC != null ? gradenMin(a.doelC) : '' }),
    klaar: t(zou ? 'regeling.helpen.zouKlaar' : 'regeling.helpen.klaar', { klok, kamer: (a.kamer ?? '').toLowerCase() }),
    wacht: t('regeling.helpen.wacht'),
    uit: t('regeling.helpen.uit'),
  }[a.stand];
  const kleur = a.stand === 'helpt' ? 'var(--gloed)' : a.stand === 'klaar' ? 'var(--mint)' : 'var(--net)';
  return `<div class="helper${a.aan ? '' : ' uit'}">
    <div class="regelrij"><div class="l"><b>${esc(a.naam)}</b><span>${esc(kijkt)}</span></div><button type="button" class="schakelaar" role="switch" aria-checked="${a.aan}" aria-label="${esc(t('regeling.helpen.van', { naam: a.naam }))}" data-helpen-aan="${esc(a.id)}"></button></div>
    <p class="helpstand"><i style="background: ${kleur}"></i>${esc(stand)}</p>
    ${a.aan ? `<p class="helpdag"><span>${esc(t('w.vandaag'))}</span><b>${esc(vandaagZin(a))}</b></p>` : ''}
  </div>`;
}

function helpenVorm() {
  if (!helpen) return `<p class="klein">${esc(t('algemeen.laden'))}…</p>`;
  const stap = (veld, stapje, label, tekst) => `<div class="bijstap"><span>${esc(label)}</span><button type="button" data-helpen="${veld}:-${stapje}" aria-label="${esc(t('regeling.bij.minder', { wat: label }))}">−</button><b>${esc(tekst)}</b><button type="button" data-helpen="${veld}:${stapje}" aria-label="${esc(t('regeling.bij.meer', { wat: label }))}">+</button></div>`;
  const regel = (kop, zin) => `<div class="regelrij gaat"><div class="l"><b>${esc(kop)}</b><span>${esc(zin)}</span></div></div>`;
  return `<h2 class="kop-2">${esc(t('regeling.helpen'))}</h2>
    <p class="klein geen-marge">${esc(t('regeling.helpen.lead'))}</p>
    ${helpen.kijktMee ? `<p class="klein geen-marge" style="color: var(--ijs-t)">${esc(t('regeling.helpen.kijktMee'))}</p>` : ''}
    ${kostenBlok()}
    <div class="helpers">${helpen.aircos.map(helperKaart).join('')}</div>
    <h3 class="kop-3 geen-marge boven-8">${esc(t('regeling.helpen.zoGaatHet'))}</h3>
    <div>
      ${regel(t('regeling.helpen.begint'), t('regeling.helpen.beginZin', { min: helpen.naMin, graden: gradenMin(helpen.vanafC) }))}
      <div class="regelrij bijgetallen">${tijdschuif.html('helpna', { ...tijdschuif.minuten([[1, 0], [10, 50], [30, 100]], (v) => (v < 10 ? 1 : 5), [1, 5, 10, 20, 30], (v) => t('regeling.bij.minuten', { n: v })), merken: [1, 5, 10, 20, 30].map((v) => ({ v, onder: tijdschuif.duur(v) })), g: [helpen.naMin], vraag: t('regeling.bij.na'), klein: true, op: ([v], klaar) => klaar && helpenZet({ naMin: v }) })}${stap('vanafC', 0.1, t('w.vanaf'), t('regeling.bij.graden', { graden: gradenMin(helpen.vanafC) }))}</div>
      <div class="helpdrie">${regel(t('regeling.helpen.stopt'), t('regeling.helpen.stoptZin'))}${regel(t('regeling.helpen.pomp'), t('regeling.helpen.pompZin', { aan: helpen.minRunMinutes, uit: helpen.minRestMinutes }))}${regel(t('w.stil'), t('regeling.helpen.stilZin'))}</div>
    </div>`;
}

/** Naast Helpen bij de cv: de rekensom (besluit 292); de punten erboven gingen weg in besluit 344. */
function helpenNaast() {
  const k = helpen?.kosten;
  const som = k
    ? `<div class="glas"><h3>${esc(t('regeling.helpen.somKop', { graden: gradenMin(k.buitenC) }))}</h3><p class="mini geen-marge">${esc(k.hoofd === 'warmtenet' ? t('regeling.helpen.somNet', { gj: nl(k.gj, 2), ct: nl(k.ketel * 100, 0) }) : k.hoofd === 'stroom' ? t('regeling.helpen.somStroom', { stroom: nl(k.stroom, 2), ct: nl(k.ketel * 100, 0) }) : t('regeling.helpen.somKetel', { gas: nl(k.gas, 2), ct: nl(k.ketel * 100, 0) }))}</p><p class="mini geen-marge">${esc(t('regeling.helpen.somAirco', { stroom: nl(k.stroom, 2), cop: nl(k.cop, 1), ct: nl(k.airco * 100, 0) }))}</p><p class="mini geen-marge">${esc(t('regeling.helpen.somTabel'))}</p></div>`
    : '';
  return som;
}

// Helpen bij de cv (besluit 292): meteen bewaard, voor het hele huis; ook de schakelaar onder een airco in het blad van de kamer.
document.addEventListener('click', (e) => {
  const knop = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-helpen-aan], [data-helpen]'));
  if (!knop || !helpen) return;
  if (knop.dataset.helpenAan) return helpenZet({ aircos: helpen.aircos.map((a) => (a.id === knop.dataset.helpenAan ? { ...a, aan: !a.aan } : a)) });
  const { min, max } = helpen.bereik.vanafC;
  helpenZet({ vanafC: Math.round(Math.min(max, Math.max(min, helpen.vanafC + Number(knop.dataset.helpen.split(':')[1]))) * 10) / 10 });
});
/** Iets anders bij Helpen bij de cv: meteen zo laten zien, en bewaren. */
function helpenZet(wat) {
  helpen = { ...helpen, ...wat };
  const { naMin, vanafC, aircos } = helpen;
  teken();
  groep.bewaarStraks(async () => {
    const uit = await groep.stuur('api/helpen', { naMin, vanafC, aan: Object.fromEntries(aircos.map((a) => [a.id, a.aan])) });
    if (uit?.ok) {
      helpen = uit.antwoord;
      teken();
    }
    return uit;
  });
}

/** Terug naar standaard voor het hele huis (besluit 204): wat het is, en eerst vragen of het zeker is. */
function standaardVorm() {
  const s = comfort.standaard;
  const warm = comfort.kamers.some((k) => k.kanVerwarmen);
  const koel = comfort.kamers.some((k) => k.kanKoelen);
  const regels = [
    warm ? t(vanHetHuis() ? 'comfort.std.warmVoor' : 'comfort.std.warm', { dag: graden(s.warm.dag), voor: graden(s.warm.voorverwarmen), nacht: graden(s.warm.nacht) }) : '',
    koel ? t('comfort.std.koel', { dag: graden(s.koel.dag) }) : '',
    warm ? t('comfort.std.weg', { weg: graden(s.warm.afwezig), vakantie: graden(s.warm.vakantie) }) : '',
    vanHetHuis() ? t('comfort.std.dagdelen', { voor: klokUur(s.dagdelen.voorverwarmen), dag: klokUur(s.dagdelen.dag), nacht: klokUur(s.dagdelen.nacht) }) : '',
  ].filter(Boolean);
  const al = comfort.kamers.every(opStandaard) && (!vanHetHuis() || dagdelenStandaard());
  const knop = al
    ? `<p class="klein geen-marge" style="color: var(--mint-t)">${esc(t('comfort.std.staat'))}</p>`
    : allesVragen
      ? `<p class="klein geen-marge">${esc(t('comfort.std.zeker'))}</p><div style="display: flex; gap: 8px; flex-wrap: wrap"><button type="button" class="knop knop-licht" data-standaard-alles="ja">${esc(t('comfort.std.ja'))}</button><button type="button" class="knop" data-standaard-alles="nee">${esc(t('comfort.std.nee'))}</button></div>`
      : `<div><button type="button" class="knop" data-standaard-alles="vraag">${esc(t('comfort.std.alles'))}</button></div>`;
  return `<h2 class="kop-2">${esc(t('w.terugNaarStandaard'))}</h2>
    <p class="klein geen-marge">${esc(t('comfort.std.uitleg'))}</p>
    <ul class="klein geen-marge" style="padding-left: 18px; display: grid; gap: 4px">${regels.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    ${knop}`;
}

/** De dag in het blokje ernaast, met dezelfde kleuren en schaal als de schuif bij Dagdelen. */
function dagbalk() {
  const d = comfort.dagdelen;
  const stuk = (van, tot, m) => (tot > van ? `<i style="flex: ${(uurPct(tot) - uurPct(van)).toFixed(1)}; background: ${DAGDEEL_KLEUR[m]}"></i>` : '');
  const naam = (m, tekst) => `<span><i style="background: ${DAGDEEL_KLEUR[m]}"></i>${esc(t(tekst))}</span>`;
  return `<div class="dag" aria-hidden="true">${stuk(0, d.voorverwarmen, 'nacht')}${stuk(d.voorverwarmen, d.dag, 'voorverwarmen')}${stuk(d.dag, d.nacht, 'dag')}${stuk(d.nacht, 24, 'nacht')}</div>
    <div class="dagmaat">${dagUren()}</div>
    <div class="daglegenda">${naam('voorverwarmen', 'comfort.legenda.voorverwarmen')}${naam('dag', 'w.overdag')}${naam('nacht', 'comfort.legenda.nacht')}</div>`;
}

/* ------------------------------------------------- meten en regeling (besluit 345) */

/** De kamer die bij Meten en regeling open is, of null. */
let metenKamer = null;

/**
 * Klimaat › Meten en regeling (schets Wand-Klimaat-Meten): alle kamers met
 * waarmee ze meten en wie ze regelt, de zones ingesprongen. Een tik opent de
 * keuzes van die kamer (warmte.js): op de wand naast een smalle lijst, zodat de
 * wand niet scrolt; op de telefoon onder de kamer.
 */
/** De kamers voor Meten en regeling, met de indeling en het huis van nu (warmte.js). */
function metenKamers() {
  Object.assign(zorg, { info: indeling, huis: huisData, verwarming });
  return warm.metenKamers();
}

function metenVorm() {
  // Eerst wat een eigen regeling heeft, dan wat meedoet, dan de rest; binnen elk de volgorde van de indeling.
  const ORDE = { eigen: 0, mee: 1, geen: 2 };
  const kamers = metenKamers().sort((a, b) => ORDE[a.soort] - ORDE[b.soort]);
  if (metenKamer && !kamers.some((k) => k.id === metenKamer)) metenKamer = null;
  const graad = (c) => (c == null ? '–' : `${nl(Math.round(c * 10) / 10, 1)}°`);
  const tel = (soort) => kamers.filter((k) => k.soort === soort).length;
  const zonder = kamers.filter((k) => !k.gemeten).length;
  const samen = `<div class="mt-samen">${[['eigen', t('klimaat.meten.eigen', { n: tel('eigen') })], ['mee', t('klimaat.meten.mee', { n: tel('mee') })], ['geen', t('klimaat.meten.geen', { n: tel('geen') })]]
    .filter(([s]) => tel(s)).map(([s, x]) => `<span><i class="${s}"></i>${esc(x)}</span>`).join('')}${zonder ? `<span class="let">${esc(t('klimaat.meten.zonder', { n: zonder }))}</span>` : ''}</div>`;
  // De keuzes van de open kamer: dezelfde als eerst achter Meten en regeling in het blad van de kamer.
  if (metenKamer && zorg.kamer !== metenKamer) warm.sluit();
  if (metenKamer) Object.assign(zorg, { info: indeling, huis: huisData, verwarming, kamer: metenKamer, zone: null });
  const keuzes = metenKamer ? `<div class="zorgt mt-keuzes" data-zorgt>${warm.meten()}</div>` : '';
  const open = kamers.find((k) => k.id === metenKamer) ?? null;
  const rij = (k) => {
    const isOpen = k.id === metenKamer;
    // De zones als korte regel in de kamer: als eigen rijen paste de lijst niet op de wand.
    const zones = k.zones.length ? `<small class="mt-zones">${esc(t('klimaat.meten.zones', { namen: new Intl.ListFormat(taal.locale, { type: 'conjunction' }).format(k.zones.map((z) => z.naam)) }))}</small>` : '';
    // Het vermogen van elektrische verwarming (besluit 447): ontbreekt er een, dan zegt de regel dat.
    const mist = k.vermogens.some((v) => !v.zin);
    const vermogens = k.vermogens.length ? `<small class="mt-w${mist ? ' let' : ''}">${esc(mist ? t('klimaat.vermogen.mist') : k.vermogens.map((v) => `${v.naam} · ${v.zin}`).join(', '))}</small>` : '';
    return `<li><button type="button" class="mt-rij${isOpen ? ' open' : ''}" data-meten-kamer="${esc(k.id)}" aria-expanded="${isOpen}">
        <span class="mt-tekst"><b>${esc(k.naam)}</b><small${k.gemeten ? '' : ' class="let"'}>${esc(k.meet)}</small>${vermogens}${zones}</span>
        <span class="mt-temp">${graad(k.temp)}</span>
        <span class="mt-pil ${k.soort}">${esc(k.regel)}</span>
        <span class="mt-pijl" aria-hidden="true">${isOpen ? '⌃' : '›'}</span>
      </button>${isOpen ? `<div class="mt-onder">${keuzes}</div>` : ''}</li>`;
  };
  const lijst = `<ol class="mt-lijst${open ? ' smal' : ''}">${kamers.map(rij).join('')}</ol>`;
  const zij = open ? `<section class="mt-blad"><div class="mt-bladkop"><b>${esc(open.naam)}</b><span class="mt-temp">${graad(open.temp)}</span><button type="button" class="mt-sluit" data-meten-kamer="${esc(open.id)}" aria-label="${esc(t('kz.sluit'))}">×</button></div>${keuzes}</section>` : '';
  return `<h2 class="kop-2">${esc(t('klimaat.meten'))}</h2>
    <p class="klein geen-marge">${esc(t('klimaat.meten.lead'))}</p>
    ${open ? '' : samen}
    ${open ? `<div class="mt-twee">${lijst}${zij}</div>` : lijst}
    ${open ? '' : `<p class="mini geen-marge">${esc(t('klimaat.meten.noot'))}</p>`}`;
}
// Van de verwarming in een kamer naar zijn vermogen (besluit 447): Meten en regeling, met die kamer open.
document.addEventListener('click', (e) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-naar-meten]'));
  if (el) metenKamer = el.dataset.naarMeten ?? null;
});
document.addEventListener('click', (e) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-meten-kamer]'));
  if (!el) return;
  metenKamer = metenKamer === el.dataset.metenKamer ? null : el.dataset.metenKamer ?? null;
  teken();
});

/* ------------------------------------------------------- wie regelt (besluit 451) */

wieRegelt.na = () => teken();
wieRegelt.zetDoel = (id, c) => {
  const k = comfort?.kamers.find((x) => x.id === id);
  if (!k) return;
  zet(k, 'dag', 'heat', c);
  teken();
  bewaar();
  // De dienst rekent met het nieuwe doel; dan klopt ook dit punt.
  setTimeout(() => void wieRegelt.laad(), 1500);
};
/** De namen, iconen en kamers die meedoen, uit de indeling: de dienst kent alleen de regeling. */
function regeltOpties() {
  const naamVanKamer = (id) => indelingKamers().find((x) => x.id === id)?.naam ?? id;
  return {
    volgers: andereKamers().filter((k) => k.meedoenMet).map((k) => ({ naam: k.naam, met: naamVanKamer(k.meedoenMet) })),
    icoon: (id) => groep.icoonVan({ titel: (id && comfort?.kamers.find((k) => k.id === id)?.naam) || '' }),
    meten: (id) => indelingVan(id)?.id ?? id,
    magDoel: (id) => comfort?.van?.magAanpassen !== false && comfort?.kamers.some((k) => k.id === id && k.kanVerwarmen),
  };
}

function dagdelenVorm() {
  const d = comfort.dagdelen;
  // Eén balk van de dag met drie grepen: waar het ene dagdeel ophoudt, begint het andere.
  const schuif = tijdschuif.html('dagdelen', {
    schaal: DAGSCHAAL,
    stap: () => 30,
    afstand: 30,
    hoogst: 1410,
    merken: [0, 360, 480, 720, 1440].map((v) => ({ v, onder: tijdschuif.klokMin(v) })),
    vlakken: ([a, b, c]) => [{ van: 0, tot: a, kleur: DAGDEEL_KLEUR.nacht }, { van: a, tot: b, kleur: DAGDEEL_KLEUR.voorverwarmen }, { van: b, tot: c, kleur: DAGDEEL_KLEUR.dag }, { van: c, tot: 1440, kleur: DAGDEEL_KLEUR.nacht }],
    zegt: (_, v) => tijdschuif.klokMin(v),
    g: [d.voorverwarmen, d.dag, d.nacht].map((u) => u * 60),
    vraag: t('comfort.beginnen'),
    tijden: [t('comfort.legenda.voorverwarmen'), t('w.overdag'), t('comfort.legenda.nacht')],
    op: ([a, b, c], klaar) => {
      comfort.dagdelen = { ...comfort.dagdelen, voorverwarmen: a / 60, dag: b / 60, nacht: c / 60 };
      if (!klaar) return;
      teken();
      bewaar();
    },
  });
  return `<h2 class="kop-2">${esc(t('instellingen.dagdelen'))}</h2>
    <p class="klein geen-marge">${esc(t('comfort.dagdelenUitleg'))}</p>
    ${schuif}
    ${warmPerKamer()}`;
}

/** Onder de dagdelen in één oogopslag hoe warm elke kamer wordt; een tik opent de kamer (besluit 457). */
function warmPerKamer() {
  const kamers = comfort.kamers.filter((k) => k.kanVerwarmen);
  if (!kamers.length) return '';
  const vak = (c) => (c == null ? `<span class="niets">${esc(t('comfort.tabel.niet'))}</span>` : `<span>${graden(c)}</span>`);
  const rij = (k) => `<a class="pk-rij" href="#${encodeURIComponent(k.id)}"><b>${esc(k.naam)}</b>${['voorverwarmen', 'dag', 'nacht'].map((m) => vak(k.modi[m].heat)).join('')}<i aria-hidden="true">›</i></a>`;
  const kop = `<div class="pk-rij kopje" aria-hidden="true"><em></em><span>${esc(t('comfort.tabel.voor'))}</span><span>${esc(t('w.overdag'))}</span><span>${esc(t('comfort.legenda.nacht'))}</span><i></i></div>`;
  // Veel kamers: op de wand in twee kolommen, want die scrolt nooit.
  const helft = kamers.length > 5 ? Math.ceil(kamers.length / 2) : kamers.length;
  const kolommen = [kamers.slice(0, helft), kamers.slice(helft)].filter((x) => x.length);
  return `<h3 class="kop-3 geen-marge boven-8">${esc(t('comfort.hoeWarmPerKamer'))}</h3>
    <div class="pk${kolommen.length > 1 ? ' twee' : ''}">${kolommen.map((x) => `<div>${kop}${x.map(rij).join('')}</div>`).join('')}</div>`;
}

/* ------------------------------------------- extra warm op vaste tijden (besluit 451) */

/** Het tijdvak dat open staat om te kiezen: { kamer, plek (null is nieuw), van, tot, dagen, warmC }. */
let extraOpen = null;
const EXTRA_DAGEN = ['elke', 'doordeweeks', 'weekend'];
const EXTRA_HOOGUIT = 4;

function extraWarm(k) {
  if (!k.kanVerwarmen) return '';
  const tijden = k.extra ?? [];
  const rijen = tijden.map((x, i) => `<li><button type="button" class="xw-rij" data-extra-open="${i}"><span>${esc(t('w.tot', { van: tijdschuif.klokMin(x.van), tot: tijdschuif.klokMin(x.tot) }))}<em data-dagen="${x.dagen}">, ${esc(t(`comfort.extra.${x.dagen}`).toLowerCase())}</em></span><b>${graden(x.warmC)}</b></button></li>`);
  return `<div class="xw"><div class="xw-kop"><span><b>${esc(t('comfort.extra'))}</b>${rijen.length ? `<ul>${rijen.join('')}</ul>` : `<small>${esc(t('comfort.extra.kort'))}</small>`}</span>${tijden.length < EXTRA_HOOGUIT ? `<button type="button" class="knop knop-klein" data-extra-erbij>${esc(t('comfort.extra.erbij'))}</button>` : ''}</div></div>`;
}

function extraVorm(k) {
  const x = extraOpen;
  const keuze = (naam, lijst) => `<div class="keuze" role="group" aria-label="${esc(naam)}">${lijst.join('')}</div>`;
  const schuif = tijdschuif.html('extrawarm', {
    schaal: [[0, 0], [1440, 100]],
    stap: () => 15,
    afstand: 30,
    merken: [0, 360, 720, 1080, 1440].map((v) => ({ v, onder: tijdschuif.klokMin(v) })),
    vlakken: ([a, b]) => [{ van: a, tot: b, kleur: DAGDEEL_KLEUR.dag }],
    zegt: (_, v) => tijdschuif.klokMin(v),
    g: [x.van, x.tot],
    vraag: t('hand.vanTot'),
    tijden: [t('comfort.extra.van'), t('comfort.extra.tot')],
    op: ([van, tot], klaar) => {
      Object.assign(extraOpen, { van, tot });
      if (klaar) teken();
    },
  });
  return `<h2 class="kop-2">${esc(k.naam)}, ${esc(t('comfort.extra').toLowerCase())}</h2>
    <p class="klein geen-marge">${esc(t('comfort.extra.zin'))}</p>
    <div class="xw xw-vorm">
    ${schuif}
    ${keuze(t('comfort.extra.dagen'), EXTRA_DAGEN.map((d) => `<button type="button" data-extra-dagen="${d}" aria-pressed="${d === x.dagen}">${esc(t(`comfort.extra.${d}`))}</button>`))}
    <div class="stapper"><button type="button" data-extra-c="-0.5" aria-label="${esc(t('hand.lager'))}">−</button><b>${graden(x.warmC)}</b><button type="button" data-extra-c="0.5" aria-label="${esc(t('hand.hoger'))}">+</button></div>
    <div class="knoppen"><button type="button" class="knop knop-licht" data-extra-bewaar>${esc(t('comfort.extra.bewaar'))}</button><button type="button" class="knop" data-extra-dicht>${esc(t('comfort.extra.terug'))}</button>${x.plek == null ? '' : `<button type="button" class="knop" data-extra-weg>${esc(t('comfort.extra.weg'))}</button>`}</div></div>`;
}

/** Een nieuw tijdvak: de ochtend, twee graden boven het doel van overdag, binnen wat de apparaten kunnen. */
const extraGrens = (k) => [comfort.bereik.verwarmen.min, Math.min(comfort.bereik.verwarmen.max, k.haalbaar?.verwarmen?.[1] ?? 28)];
const extraNieuw = (k) => ({ kamer: k.id, plek: null, van: 420, tot: 510, dagen: 'elke', warmC: Math.min(extraGrens(k)[1], (k.modi.dag.heat ?? comfort.standaard.warm.dag) + 2) });

document.addEventListener('click', (e) => {
  const el = e.target.closest?.('[data-extra-open], [data-extra-erbij], [data-extra-dagen], [data-extra-c], [data-extra-bewaar], [data-extra-dicht], [data-extra-weg]');
  if (!el || !comfort) return;
  const d = el.dataset;
  const van = (id) => comfort.kamers.find((k) => k.id === id);
  if (d.extraErbij != null) {
    const k = huidig();
    if (k) extraOpen = extraNieuw(k);
  } else if (d.extraOpen != null) {
    const k = huidig();
    const plek = Number(d.extraOpen);
    if (k?.extra?.[plek]) extraOpen = { kamer: k.id, plek, ...k.extra[plek] };
  } else if (!extraOpen) return;
  else if (d.extraDagen != null) extraOpen.dagen = d.extraDagen;
  else if (d.extraC != null) {
    const [lo, hi] = extraGrens(van(extraOpen.kamer));
    extraOpen.warmC = Math.max(lo, Math.min(hi, extraOpen.warmC + Number(d.extraC)));
  } else {
    const k = van(extraOpen.kamer);
    const { kamer: _kamer, plek, ...tijdvak } = extraOpen;
    if (d.extraDicht == null) {
      const rest = (k.extra ?? []).filter((_, i) => i !== plek);
      k.extra = (d.extraWeg != null ? rest : [...rest, tijdvak]).sort((a, b) => a.van - b.van);
      bewaar();
    }
    extraOpen = null;
  }
  teken();
});

/** Zonder slimme regeling (besluit 194): wat comfort per kamer zou doen, en hoe het erbij komt. */
function erbijVorm() {
  return `<h2 class="kop-2">${esc(t('comfort.erbij.titel'))}</h2>
    <p class="klein geen-marge">${esc(t('comfort.erbij.zin'))}</p>
    <div><a class="knop knop-licht" href="huis-kan.html#temperatuur">${esc(t('comfort.erbij.knop'))}</a></div>`;
}

function afwezigVorm() {
  const k = comfort.kamers.find((x) => x.id === afwezigKamer) ?? comfort.kamers[0];
  if (!k) return `<h2 class="kop-2">${esc(t('comfort.afwezig'))}</h2>`;
  afwezigKamer = k.id;
  return `<h2 class="kop-2">${esc(t('comfort.afwezig'))}</h2>
    <p class="klein geen-marge">${esc(t('comfort.afwezigUitleg'))}</p>
    <div class="kamerkeuze" role="group" aria-label="${esc(t('ht.zone.kamer'))}">${comfort.kamers.map((x) => `<button type="button" data-afwezig-kamer="${esc(x.id)}" aria-pressed="${x.id === k.id}">${esc(x.naam)}</button>`).join('')}</div>
    <div class="ddrijen">${dagdeelRij(k, 'afwezig')}${dagdeelRij(k, 'vakantie')}</div>`;
}

/* ------------------------------------------------- voorrang (besluit 134) */

const naamVan = (id) => comfort.kamers.find((k) => k.id === id)?.naam ?? id;
function voorrangZin() {
  const k = comfort.voorrang?.koelen?.[0];
  const w = comfort.voorrang?.verwarmen?.[0];
  return [
    k ? t('comfort.vr.koelen', { naam: naamVan(k).toLowerCase() }) : null,
    w && !k ? t('comfort.vr.verwarmen', { naam: naamVan(w).toLowerCase() }) : null,
  ].filter(Boolean).join(', ');
}
/** Een voorstel om mee te beginnen: koelen hoog in huis eerst, verwarmen laag in huis eerst. */
function voorrangVoorstel() {
  // De kamers staan in de volgorde van het huis, de zolder boven (besluit 131).
  const op = comfort.kamers.map((k) => k.id);
  return {
    koelen: op.filter((id) => comfort.voorrang.koelen.includes(id)),
    verwarmen: [...op].reverse().filter((id) => comfort.voorrang.verwarmen.includes(id)),
  };
}

function voorrangVorm() {
  const v = comfort.voorrang;
  const schuif = (sleutel, naam, i, n) => `<span class="schuif"><button type="button" data-schuif="${sleutel}:-1" aria-label="${esc(t('comfort.naamHoger', { naam }))}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-schuif="${sleutel}:1" aria-label="${esc(t('comfort.naamLager', { naam }))}" ${i === n - 1 ? 'disabled' : ''}>↓</button></span>`;
  const lijst = (richting, titel, kleur) => {
    const ids = v[richting] ?? [];
    const niet = comfort.kamers.filter((k) => !ids.includes(k.id)).map((k) => k.naam);
    return `<div class="rang"><h3><span class="stip" style="background: ${kleur}"></span>${esc(titel)}</h3>
      ${ids.map((id, i) => `<div class="r"><i>${i + 1}</i><b>${esc(naamVan(id))}</b>${schuif(`${richting}:${esc(id)}`, naamVan(id), i, ids.length)}</div>`).join('')}
      ${niet.length ? `<p class="niet">${esc(t(`comfort.kanNiet.${richting}`, { n: niet.length, namen: niet.join(` ${t('tk.en')} `) }))}</p>` : ''}</div>`;
  };
  // Op zon staat sinds besluit 343 bij Energie › De zon verdelen, in één lijst met de laadpaal en de stekkers.
  const voorstel = voorrangVoorstel();
  const anders = JSON.stringify(voorstel) !== JSON.stringify({ koelen: v.koelen, verwarmen: v.verwarmen });
  return `<h2 class="kop-2">${esc(t('comfort.voorrang'))}</h2>
    <p class="klein geen-marge">${esc(t('comfort.voorrangUitleg'))}</p>
    <div class="lijsten">${v.koelen.length ? lijst('koelen', t('comfort.alsKoelt'), 'var(--ijs)') : ''}${v.verwarmen.length ? lijst('verwarmen', t('comfort.alsWarmt'), 'var(--gloed)') : ''}</div>
    ${anders ? `<div class="voorstelrij"><span class="mini">${esc(t('comfort.voorstel'))}</span><button type="button" class="knop" data-voorrang-voorstel>${esc(t('daken.meting.neem'))}</button></div>` : ''}`;
}

function naast(id, k) {
  if (id === 'voorrang') return '';
  // Wat SunArc met de soort verwarming doet, staat in het deel zelf (besluit 397).
  if (id === 'verwarming' || id === 'regelt') return '';
  return `<div class="glas"><h3>${esc(t('comfort.naast.zoKop'))}</h3>
      <p class="geen-marge onder-12">${esc(t('comfort.naast.zo'))}</p>
      ${k ? aanUitLijst(k) : dagbalk()}
    </div>`;
}

/* ------------------------------------------------------------ tekenen */

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  // Pas met de stand van Automatisch regelen: anders springt het eerste deel op de wand.
  if (!comfort || !wieRegelt.klaar()) return;
  tekenWie();
  const nu = groep.tekenDelen(delen());
  const kaart = vanHetHuis() ? wieRegelt.kaart() : '';
  $$('[data-automatisch]').forEach((el) => (el.innerHTML = kaart));
  // Een zone met de kamer mee: het blad van zijn kamer, met die zone gekozen.
  const zoneAdres = nu?.startsWith(ZONE) ? nu.slice(ZONE.length).split(':') : null;
  zorg.zone = zoneAdres?.[1] ?? null;
  const k = comfort.kamers.find((x) => x.id === (zoneAdres ? zoneAdres[0] : nu));
  // Extra warm kiezen hoort bij één kamer: naar iets anders, dan is het weg.
  if (extraOpen && extraOpen.kamer !== k?.id) extraOpen = null;
  const vorm = k ? kamerVorm(k) : nu?.startsWith(ANDER) ? anderVorm(nu.slice(ANDER.length)) : nu?.startsWith(BUITEN) ? buitenVorm(nu.slice(BUITEN.length)) : nu === 'helpen' ? helpenVorm() : nu === 'erbij' ? erbijVorm() : nu === 'dagdelen' ? dagdelenVorm() : nu === 'meten' ? metenVorm() : nu === 'regelt' ? wieRegelt.vorm(regeltOpties()) : nu === 'verwarming' ? soortVerwarming.vorm(helpen?.kosten ?? null) : nu === 'voorrang' ? voorrangVorm() : nu === 'standaard' ? standaardVorm() : afwezigVorm();
  // Een veld waar je in typt, niet onder je vingers vervangen (het vermogen van een bron).
  const typt = document.activeElement?.closest?.('[data-zorgt]') && document.activeElement.matches('input');
  if (typt) return;
  $$('[data-vorm]').forEach((el) => (el.innerHTML = vorm));
  // Hulp op de plek (besluit 325): onder Waarvoor is dit? de stukjes handleiding van dit deel.
  const stukjes = nu === 'helpen' ? ['helpt-de-cv', 'kijkt-mee'] : k || nu?.startsWith(ANDER) ? ['houdt-op-temperatuur', 'helpt-op-zon', 'op-zon-mag-het', 'koelen-van-het-net', 'kijkt-mee'] : nu === 'meten' ? ['meten', 'vermogen', 'airco'] : nu === 'regelt' ? ['wie-regelt', 'vangnet'] : ['klimaat-kamer'];
  $$('[data-naast]').forEach((el) => (el.innerHTML = `${nu === 'helpen' ? helpenNaast() : nu?.startsWith(BUITEN) ? '' : naast(nu, k)}${window.hulp?.naast(stukjes) ?? ''}`));
}

/* ------------------------------------------- wat ervoor zorgt: tikken en kiezen */

/** Eén wijziging tegelijk: een tweede tik wacht tot de eerste bewaard is (zoals bij Kamers en indeling). */
let zorgRij = Promise.resolve();
document.addEventListener('click', (e) => {
  const doel = /** @type {HTMLElement} */ (e.target);
  const el = /** @type {HTMLElement | null} */ (doel.closest?.('[data-zorgt] button, [data-zorgt] [data-bron-open]'));
  if (!el || el.matches('[data-helpen-aan]')) return;
  // Een keuze in een kaart (wat SunArc ermee doet) opent de kaart niet.
  if (el.matches('[data-bron-open]') && doel.closest('select, input, a')) return;
  zorgRij = zorgRij.then(() => warm.klik(el)).catch(() => {});
});
document.addEventListener('change', (e) => {
  const el = /** @type {HTMLInputElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-zorgt] select, [data-zorgt] input'));
  if (!el) return;
  zorgRij = zorgRij.then(() => warm.wissel(el)).catch(() => {});
});

/*
 * Wiens comfort (besluit 147): jouw comfort, of dat van een ander als je de
 * hoofdgebruiker bent. Wie volgt, ziet dat van de hoofdgebruiker; iets
 * veranderen maakt het een eigen comfort.
 */
function tekenWie() {
  const v = comfort?.van;
  if (!v) return;
  const titel = (v.hoofd && !vanBewoner) || (vanBewoner && v.id !== vanBewoner) ? t('groep.comfort') : t('w.comfortVan', { naam: v.naam });
  const lead = !v.magAanpassen
    ? t('comfort.lead.niet', { naam: v.naam })
    : v.hoofd
      ? t('comfort.lead.hoofd')
      : v.volgt
        ? t('comfort.lead.volgt', { naam: v.hoofdNaam })
        : t('comfort.lead.eigen', { naam: v.naam });
  const kies = v.bewoners.length > 1
    ? `<select class="invoer wiekies" data-wie aria-label="${esc(t('comfort.wiens'))}">${v.bewoners.map((b) => `<option value="${esc(b.id)}" ${b.id === v.id ? 'selected' : ''}>${esc(b.id === v.bewoners[0].id ? t('comfort.hoofd', { naam: b.naam }) : b.naam)}</option>`).join('')}</select>`
    : '';
  $$('[data-titel]').forEach((el) => (el.textContent = titel));
  $$('[data-lead]').forEach((el) => (el.textContent = lead));
  $$('[data-wiekies]').forEach((el) => (el.innerHTML = kies));
}
document.addEventListener('change', (e) => {
  const el = e.target.closest?.('[data-wie]');
  if (el) location.href = `comfort.html?bewoner=${encodeURIComponent(el.value)}`;
});

/* ------------------------------------------------------------ bewaren */

/** Het eigen comfort van een bewoner zet voorverwarmen niet zelf; het volgt de dag (besluit 282). */
function zonderVoorverwarmen(modi) {
  const { voorverwarmen: _weg, ...rest } = modi;
  return rest;
}

/** Telt elke wijziging: het antwoord op een eerdere mag een nieuwere niet terugzetten. */
let wijziging = 0;
function bewaar() {
  const nr = ++wijziging;
  const body = {
    kamers: Object.fromEntries(comfort.kamers.map((k) => [k.id, { modi: vanHetHuis() ? k.modi : zonderVoorverwarmen(k.modi), nooitWarmerC: k.nooitWarmerC, voorrang: k.voorrang, opZonC: k.opZonC, ...(vanHetHuis() ? { extra: k.extra ?? [], ...(k.voorMetAirco != null ? { voorMetAirco: k.voorMetAirco } : {}) } : {}) }])),
    dagdelen: comfort.dagdelen,
    ...(comfort.voorrang
      ? {
          voorrang: {
            koelen: comfort.voorrang.koelen,
            verwarmen: comfort.voorrang.verwarmen,
          },
        }
      : {}),
  };
  groep.bewaarStraks(async () => {
    const uit = await groep.stuur(deur, body);
    // Intussen weer getikt: wat op het scherm staat is nieuwer, en wordt zo bewaard.
    if (nr !== wijziging) return uit;
    if (uit?.ok) {
      comfort = uit.antwoord;
      teken();
    } else if (uit && !uit.ok) {
      // Niet aangenomen: terug naar wat de dienst heeft.
      void laadAlles();
    }
    return uit;
  });
}

/** De kamer die nu getoond wordt: de gekozen kamer, of bij Afwezig en vakantie die daar. */
const huidig = () => {
  const nu = groep.actief(delen());
  // Een zone met de kamer mee toont het blad van zijn kamer.
  const id = nu === 'afwezig' ? afwezigKamer : nu?.startsWith(ZONE) ? nu.slice(ZONE.length).split(':')[0] : nu;
  return comfort?.kamers.find((x) => x.id === id);
};

/** Een nieuwe temperatuur, met minstens een graad tussen verwarmen en koelen. */
function zet(k, m, soort, c) {
  const p = { ...k.modi[m] };
  const [lo, hi] = soort === 'heat' ? [comfort.bereik.verwarmen.min, comfort.bereik.verwarmen.max] : [comfort.bereik.koelen.min, comfort.bereik.koelen.max];
  let v = Math.round(Math.max(lo, Math.min(hi, c)) * 2) / 2;
  if (soort === 'heat' && p.cool != null) v = Math.min(v, p.cool - 1);
  if (soort === 'cool' && p.heat != null) v = Math.max(v, p.heat + 1);
  p[soort] = v;
  k.modi = { ...k.modi, [m]: p };
}

document.addEventListener('click', (e) => {
  const knop = e.target.closest('button');
  if (!knop || !comfort) return;
  const k = huidig();
  const rij = knop.closest('[data-modus]');
  // − en +: een halve graad.
  if (knop.dataset.dagstap && rij && k) {
    const [soort, d] = knop.dataset.dagstap.split(':');
    const m = rij.dataset.modus;
    zet(k, m, soort, k.modi[m][soort] + Number(d));
    teken();
    bewaar();
    return;
  }
  if (knop.dataset.afwezigKamer) {
    afwezigKamer = knop.dataset.afwezigKamer;
    return teken();
  }
  // Terug naar standaard (besluit 204): deze kamer, of na "zeker?" alle kamers en de dagdelen.
  if (knop.hasAttribute('data-standaard-kamer') && k) {
    naarStandaard(k);
    bewaar();
    return teken();
  }
  if (knop.dataset.standaardAlles) {
    const wat = knop.dataset.standaardAlles;
    allesVragen = wat === 'vraag';
    if (wat === 'ja') {
      for (const x of comfort.kamers) {
        naarStandaard(x);
      }
      if (vanHetHuis()) comfort.dagdelen = { ...comfort.standaard.dagdelen };
      bewaar();
    }
    return teken();
  }
  if (k && rij && (knop.dataset.aan || knop.dataset.uit)) {
    const m = rij.dataset.modus;
    const soort = knop.dataset.aan ?? knop.dataset.uit;
    const sleutel = `${k.id}:${m}:${soort}`;
    if (knop.dataset.aan) zet(k, m, soort, voorUit.get(sleutel) ?? nieuw(soort, m));
    else {
      voorUit.set(sleutel, k.modi[m][soort]);
      k.modi = { ...k.modi, [m]: { ...k.modi[m], [soort]: null } };
    }
  } else if (k && knop.dataset.voormet) {
    // Voorverwarmen met alleen de cv, of met de airco erbij (besluit 457).
    k.voorMetAirco = knop.dataset.voormet === 'true';
  } else if (k && knop.dataset.plafond) {
    const v = knop.dataset.plafond;
    const { min, max } = comfort.bereik.plafond;
    if (v === 'geen') k.nooitWarmerC = null;
    else if (v === 'aan') k.nooitWarmerC = plafondVoorstel(k);
    else k.nooitWarmerC = Math.max(min, Math.min(max, (k.nooitWarmerC ?? comfort.standaard.koel.dag + comfort.standaard.plafondBoven) + Number(v)));
  } else if (knop.dataset.schuif) {
    // Een kamer hoger of lager in de lijst (besluit 134).
    const [richting, id, stap] = knop.dataset.schuif.split(':');
    const l = [...comfort.voorrang[richting]];
    const i = l.indexOf(id);
    const j = i + Number(stap);
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    comfort.voorrang = { ...comfort.voorrang, [richting]: l };
  } else if (knop.hasAttribute('data-voorrang-voorstel')) {
    comfort.voorrang = { ...comfort.voorrang, ...voorrangVoorstel() };
  } else return;
  teken();
  bewaar();
});

/* ------------------------------------------------------------ starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
// Na bewaren bij Verwarming: ook wat ervoor zorgt (de cv-regel) kent dan de nieuwe soort.
soortVerwarming.na = () => {
  verwarming = soortVerwarming.antwoord() ?? verwarming;
  teken();
};
addEventListener('standwissel', teken);
addEventListener('hashchange', teken);

app.start('instellingen');
void laadAlles();
void wieRegelt.laad();
setInterval(() => {
  if (wieRegelt.er() && !document.hidden) void wieRegelt.laad();
  // De temperatuur van nu bijhouden, niet wat je aan het kiezen bent.
  void haal('api/state').then((s) => {
    state = s;
    teken();
  }).catch(() => {});
}, 60_000);
