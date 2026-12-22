/*
 * Opbrengst, in ontwerp 2 (besluit 104; schetsen Wand-Opbrengst en Opbrengst).
 * De dienst rekent alles uit (`api/opbrengst`, besluit 102); deze pagina tekent
 * het: wat er van je eigen dak kwam, de kosten, de sankey op schaal, per
 * apparaat en per dag.
 *
 * Eerlijk: "wat SunArc scheelde" staat er pas als het huis zelf
 * schakelt (stap B); in de schaduw valt er niets te schelen. Een lopende
 * periode heet niet "76% minder" dan een volle: de vorige staat er als getal.
 */
'use strict';

const { $$, nl, esc, haal, zet } = app;
// De teksten staan in kit/teksten.*.js (besluit 185). De namen van de periodes komen nog van de dienst.
const { t } = taal;

const keuze = { soort: 'maand', datum: null };
let data = null;
let melding = null;
let zon = null;
/** Per dak (besluit 254, stap 5): de vlakken van deze periode, en of Per dak aan staat. */
let daken = null;
let perDak = false;

const getal = (n) => nl(n, Math.abs(n) >= 100 ? 0 : 1);
/** Een meternaam zoals de bewoner hem zegt: "Airco woonkamer", niet "Airconditioning woonkamer". */
const kort = (naam) => String(naam).replace(/^airconditioning\b/i, t('vandaag.airco')).replace(/\s+(energie|energy|verbruik|kwh)$/i, '');
/** Bij Jaar in hele euro's: met centen paste het bedrag niet in zijn vak. */
const euro = (n) => `${taal.valuta()} ${nl(n, keuze.soort === 'jaar' ? 0 : 2)}`;
/** De kosten als saldo (F5): bij een min wat je terugkreeg, nooit een bedrag met een min ervoor. */
const kostenEuro = (n, d = keuze.soort === 'jaar' ? 0 : 2) => taal.saldo(n, d);
/** Een maand kort voor het kleine blok: "jan.", maar juni en mei blijven heel; een jaar blijft een jaar. */
const kortNaam = (naam) => (/^\d/.test(naam) || naam.length <= 5 ? naam : `${naam.slice(0, 3)}.`);
const ZON = '#F7B548';
const NET = '#9AAABB';
/** Zoveel apparaten met hun naam in het stroombeeld; meer gaan samen onder Overig. */
const MAX_APPARATEN = 6;
const TERUG = '#6EE7B7';
/** De thuisaccu (besluit 272): ijsblauw, zoals de lijn uit de batterij in de tekening. */
const ACCU = '#6FD3FF';
const KLEUREN = ['#6FD3FF', '#8FD9FF', '#FFB088', '#C4BCFF', '#9EE6FF', '#FFD08A'];

/** Het sluipverbruik (besluit 192): een kaart naar zijn eigen scherm, met vannacht erop. */
let sluip = null;
/** Zonder verslag: hoeveel nachten er al gemeten zijn, om af te tellen; null zonder slimme meter. */
let telling = null;
const nogNachten = () => (sluip ? 0 : nogMeten.nog(telling));

/**
 * De laatste 30 nachten als staafjes op de kaart, zoals op het scherm
 * Sluipverbruik: blauw een gewone nacht, oranje 50 W of meer erboven, met de
 * lijn van je gewone nacht. Alleen om te kijken; een tik opent het scherm.
 */
function sluipStaven() {
  const n = (sluip?.nachten ?? []).slice(-30);
  if (n.length < 7 || !sluip.gewoonW) return '';
  const B = 300;
  const H = 64;
  const max = Math.max(...n.map((x) => x.w), sluip.gewoonW + 50) * 1.05;
  const w = B / n.length;
  const y = (v) => H - (v / max) * H;
  const staven = n.map((x, i) => `<rect x="${(i * w + w * 0.16).toFixed(1)}" y="${y(x.w).toFixed(1)}" width="${(w * 0.68).toFixed(1)}" height="${(H - y(x.w)).toFixed(1)}" rx="1.5" fill="${x.hoog ? '#ff7a4d' : 'rgba(111,211,255,0.55)'}"/>`).join('');
  const lijn = `<line x1="0" x2="${B}" y1="${y(sluip.gewoonW).toFixed(1)}" y2="${y(sluip.gewoonW).toFixed(1)}" stroke="#6ee7b7" stroke-width="1.4" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="sluipstaven" viewBox="0 0 ${B} ${H}" preserveAspectRatio="none" aria-hidden="true">${staven}${lijn}</svg>`;
}

const sluipIngang = () => (sluip
  ? `<a class="glas kaart sluipingang" href="sluipverbruik.html"><div style="display: flex; justify-content: space-between; align-items: baseline; gap: 10px"><h2 class="kop-3">${esc(t('w.sluipverbruik'))}</h2><span class="getal" style="font-size: 22px${sluip.hoog ? '; color: var(--gloed-t)' : ''}">${nl(sluip.vannacht.w, 0)} W</span></div><p class="klein geen-marge boven-8">${esc(sluip.hoog ? t('sluip.ingangHoog', { boven: nl(sluip.bovenW, 0) }) : sluip.vaak ? t('sluip.ingangVaak', { n: sluip.vaak.nachten, meer: nl(sluip.vaak.meerW, 0) }) : t('sluip.ingangGewoon', { gewoon: nl(sluip.gewoonW, 0) }))} ›</p>${sluipStaven()}</a>`
  : nogNachten()
    ? `<a class="glas kaart sluipingang" href="sluipverbruik.html" data-nogsluip><div class="nogkop"><h2 class="kop-3">${esc(t('w.sluipverbruik'))}</h2>${nogMeten.label(nogNachten())}</div><p class="klein geen-marge boven-8">${esc(t('nogmeten.sluip'))}</p>${nogMeten.nachten(telling)}</a>`
    : '');

/**
 * De aansluiting (ronde Energie): een kaart naar de pagina Aansluiting met het
 * drukste moment van de laatste 30 dagen. Alleen met een meter per fase.
 */
let pieken = null;
function aanslIngang() {
  const h = pieken?.meters ? pieken.hoogst : null;
  if (!h) return '';
  const zin = pieken.fasen.length === 1 ? t('aansl.ingangEen') : t('aansl.ingang', { fase: h.fase });
  // Een week nodig voor wanneer het druk is: tot dan aftellen, zoals het sluipverbruik.
  const nog = 7 - pieken.dagen.filter((d) => d.a != null).length;
  const straks = nog > 0 ? `<p class="klein geen-marge boven-8" data-nogpieken>${nogMeten.label(nog, 'dagen')}, ${esc(t('nogmeten.druk'))}</p>` : '';
  return `<a class="glas kaart sluipingang" href="aansluiting.html" data-aanslingang><div style="display: flex; justify-content: space-between; align-items: baseline; gap: 10px"><h2 class="kop-3">${esc(t('w.aansluiting'))}</h2><span class="getal" style="font-size: 22px">${nl(h.a, h.a < 10 && h.a % 1 ? 1 : 0)} A</span></div><p class="klein geen-marge boven-8">${esc(zin)} ›</p>${straks}</a>`;
}

/**
 * De auto (ronde Energie): een kaart naar de pagina Auto, met hoe vol hij is en
 * de laadbeurten van de week. Alleen als Home Assistant een auto heeft.
 */
let deAuto = null;
/** Een of meer laadbeurten, zonder of met het deel zon. */
const AUTO_ZIN = [['opbrengst.auto.beurt', 'opbrengst.auto.beurtZon'], ['opbrengst.auto.beurten', 'opbrengst.auto.beurtenZon']];
let autoBeurten = null;
function autoIngang() {
  const a = deAuto;
  if (!a) return '';
  const o = autoBeurten;
  const zon = o && o.kWh > 0 && o.zonKWh != null ? Math.round((o.zonKWh / o.kWh) * 100) : null;
  const zin = o?.beurten?.length
    ? t(AUTO_ZIN[o.beurten.length === 1 ? 0 : 1][zon != null ? 1 : 0], { n: o.beurten.length, zon })
    : a.naam;
  return `<a class="glas kaart sluipingang" href="auto.html#${encodeURIComponent(a.id)}" data-autoingang><div style="display: flex; justify-content: space-between; align-items: baseline; gap: 10px"><h2 class="kop-3">${esc(t('w.deAuto'))}</h2>${a.pct != null ? `<span class="getal" style="font-size: 22px">${nl(a.pct, 0)}%</span>` : ''}</div><p class="klein geen-marge boven-8">${esc(zin)} ›</p></a>`;
}

/** Rekent de dienst nog aan een nieuw getal, dan haalt de pagina het op zodra het klaar is: hooguit vijf keer kijken. */
let bijKlok = null;
function haalBij(keer) {
  clearTimeout(bijKlok);
  if (!data?.bijwerken || keer >= 5) return;
  bijKlok = setTimeout(() => void laad(keer + 1), 2_000 + keer * 2_000);
}

async function laad(keer = 0) {
  clearTimeout(bijKlok);
  // Nu: live, uit de meters van dit moment.
  if (keuze.soort === 'nu') return laadNu();
  const q = new URLSearchParams({ soort: keuze.soort, ...(keuze.datum ? { datum: keuze.datum } : {}) });
  try {
    const res = await fetch(`api/opbrengst?${q}`, { cache: 'no-store', headers: { 'x-taal': taal.code } });
    const body = await res.json();
    if (res.status === 409) {
      data = null;
      melding = 'meters';
    } else if (!res.ok) {
      data = null;
      melding = body.fout ?? body.wachten ?? t('opbrengst.nietBeschikbaar');
    } else {
      data = body;
      melding = null;
    }
  } catch {
    data = null;
    melding = t('kamer.geenVerbinding');
  }
  teken();
  haalBij(keer);
  // Per dak (besluit 254, stap 5): dezelfde periode, los; zonder daken blijft het leeg.
  haal(`api/opbrengst/daken?${q}`).then((x) => {
    daken = x;
    teken();
  }).catch(() => {
    daken = null;
  });
}

/* ------------------------------------------------------------ de delen */

/** Panelen zonder slimme meter (besluit 196): zelf gebruikt en terug zijn geschat. */
const geschatLabel = () => `<span class="geschat">${esc(t('ht.geschat'))}</span>`;

function titel(r) {
  if (r.geschat && r.zon) return t('opbrengst.panelenLeverden', { kwh: getal(r.zon.opgewektKwh) });
  if (r.heeft.zon && r.stroom.eigenZonPct != null) return t('opbrengst.eigenPanelen', { pct: r.stroom.eigenZonPct });
  return t('opbrengst.gebruikte', { kwh: getal(r.stroom.verbruikKwh) });
}

/** "2025-02-05" wordt "5 februari 2025", in de taal van de app. */
const datumNl = (iso) => taal.datum(new Date(`${iso}T12:00:00Z`), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function periode(r) {
  const p = r.periode;
  // Begint de meting later dan de periode, dan zegt de regel dat eerst.
  const vorige = r.dekking
    ? `<span class="mini links-8" data-dekking>${esc(t('opbrengst.gemetenVanaf', { datum: datumNl(r.dekking.vanaf), dagen: r.dekking.dagen, van: r.dekking.vanDagen }))}</span>`
    : r.geschat ? `<span class="mini links-8">${esc(t('opbrengst.zelfGeschat'))}</span>`
    : r.stroom.vorigeKwh != null ? `<span class="mini links-8">${esc(t('opbrengst.vorigeGebruikt', { naam: p.vorigeNaam, kwh: getal(r.stroom.vorigeKwh) }))}</span>` : '';
  return `<button type="button" aria-label="${esc(t('vandaag.eerder'))}" data-naar="${esc(p.vorige)}">‹</button><span class="kop-3" style="font-size: 17px">${esc(p.label)}</span><button type="button" aria-label="${esc(t('vandaag.later'))}" ${p.volgende ? `data-naar="${esc(p.volgende)}"` : 'disabled'}>›</button>${vorige}`;
}

/** Panelen zonder slimme meter (besluit 196): opgewekt is gemeten, zelf gebruikt en bespaard geschat. */
function cijfersGeschat(r, klein) {
  const z = r.zon;
  const bespaard = z.bespaardEuro == null ? null : `± ${euro(z.bespaardEuro)}`;
  const gas = r.gas ? `<div class="cijfer"><div class="mini">${esc(t('opbrengst.gas'))}</div><div class="getal">${getal(r.gas.m3)}<small>m³</small></div></div>` : '';
  if (klein) {
    const blok = (naam, waarde, onder) => `<div class="glas-klein"><span class="mini">${naam}</span><span class="getal">${waarde}</span><span class="mini">${onder}</span></div>`;
    return `<div class="drie">${blok(esc(t('opbrengst.opgewekt')), getal(z.opgewektKwh), 'kWh')}${blok(esc(t('opbrengst.zelfGebruikt')), `± ${getal(z.zelfKwh)}`, `kWh, ${esc(t('ht.geschat'))}`)}${bespaard ? blok(esc(t('opbrengst.bespaard')), `± ${taal.valuta()} ${nl(z.bespaardEuro, 0)}`, esc(t('ht.geschat'))) : ''}</div>`;
  }
  return `<div class="cijfer"><div class="mini">${esc(t('opbrengst.opgewekt'))}</div><div class="getal">${getal(z.opgewektKwh)}<small>kWh</small></div><div class="klein">${esc(t('opbrengst.gemetenOmvormer'))}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('opbrengst.zelfGebruikt'))}</div><div class="getal">± ${getal(z.zelfKwh)}<small>kWh</small></div><div class="klein">${geschatLabel()}</div></div>
    ${bespaard ? `<div class="cijfer"><div class="mini">${esc(t('opbrengst.bespaard'))}</div><div class="getal">${bespaard}</div><div class="klein">${esc(t('opbrengst.bespaardOnder'))}</div></div>` : ''}${gas}`;
}

/** Een kaart die een slimme meter aanraadt, of panelen (besluit 196). */
function erbijKaart(r) {
  if (r.geschat) return `<section class="glas kaart meterkaart"><h2 class="kop-3">${esc(t('opbrengst.meter.titel'))}</h2><p class="klein geen-marge boven-8 onder-12">${esc(t('opbrengst.meter.zin'))}</p><a class="pil" href="energie.html#meters">${esc(t('opbrengst.meter.knop'))}</a></section>`;
  if (!r.heeft.zon) return `<section class="glas kaart"><h2 class="kop-3">${esc(t('opbrengst.panelenErbij.titel'))}</h2><p class="klein geen-marge boven-8 onder-12">${esc(t('opbrengst.panelenErbij.zin'))}</p><a class="pil" href="huis-kan.html">${esc(t('w.watJeHuisKan'))}</a></section>`;
  return '';
}

function cijfers(r, klein = false) {
  if (r.geschat && r.zon) return cijfersGeschat(r, klein);
  const s = r.stroom;
  const k = r.kosten;
  const stroom = `<div class="cijfer"><div class="mini">${esc(t('opbrengst.stroomGebruikt'))}</div><div class="getal">${getal(s.verbruikKwh)}<small>kWh</small></div><div class="klein">${esc(r.heeft.zon ? t('opbrengst.vanNetRest', { kwh: getal(s.vanNetKwh) }) : t('w.vanHetNet'))}</div></div>`;
  const vast = k.regels.find((x) => x.soort === 'vast');
  // Wat zonder prijs als nul telt, staat erbij (issue 128): eerst stroom, teruglevering en gas, dan de vaste kosten.
  // Telde Home Assistant de kosten een deel van de tijd niet, dan is dat deel geschat (issue 128).
  const zonder = [...(k.geschat?.length ? [t('opbrengst.deelsGeschat')] : []), ...(k.zonderPrijs ?? []).map((x) => t(`opbrengst.zonder.${x}`)), ...(vast?.euro == null ? [t('opbrengst.zonderVast')] : [])];
  const kostenOnder = [r.dekking ? t('opbrengst.gemetenDagen', { n: r.dekking.dagen }) : k.vorige != null ? `${r.periode.vorigeNaam} ${kostenEuro(k.vorige)}` : '', ...zonder].filter(Boolean).join(', ');
  // Zonder prijzen geen leeg vak, maar waar je ze invult.
  const vraagPrijzen = !r.heeft.prijzen && r.heeft.net;
  const kosten = vraagPrijzen
    ? `<a class="cijfer vraagt" href="energie.html#prijzen" data-vulprijzen><div class="mini">${esc(t('opbrengst.kosten'))}</div><div class="doe">${esc(t('nogmeten.prijzen'))} ›</div></a>`
    : k.totaal == null ? '' : `<div class="cijfer"><div class="mini">${esc(t('opbrengst.kosten'))}</div><div class="getal">${esc(kostenEuro(k.totaal))}</div><div class="klein">${esc(kostenOnder)}</div></div>`;
  const gas = r.gas ? `<div class="cijfer"><div class="mini">${esc(t('opbrengst.gas'))}</div><div class="getal">${getal(r.gas.m3)}<small>m³</small></div><div class="klein">${r.gas.vorigeM3 != null ? `${esc(r.periode.vorigeNaam)} ${getal(r.gas.vorigeM3)} m³` : ''}</div></div>` : '';
  if (klein) {
    const blok = (naam, waarde, onder) => `<div class="glas-klein"><span class="mini">${naam}</span><span class="getal">${waarde}</span><span class="mini">${onder}</span></div>`;
    return `<div class="drie">${blok(esc(t('opbrengst.stroom')), getal(s.verbruikKwh), 'kWh')}${vraagPrijzen ? `<a class="glas-klein vraagt" href="energie.html#prijzen" data-vulprijzen><span class="mini">${esc(t('opbrengst.kosten'))}</span><span class="doe">${esc(t('nogmeten.prijzen'))} ›</span></a>` : k.totaal == null ? '' : blok(esc(t('opbrengst.kosten')), esc(kostenEuro(k.totaal, 0)), k.vorige != null ? esc(`${kortNaam(r.periode.vorigeNaam)} ${kostenEuro(k.vorige, 0)}`) : '')}${r.gas ? blok(esc(t('opbrengst.gas')), getal(r.gas.m3), 'm³') : ''}</div>`;
  }
  return `${stroom}${kosten}${gas}`;
}

/**
 * De naam van een dakvlak, zoals bij Daken en
 * panelen: de eigen naam, of de plek; met meer vlakken op dezelfde plek de
 * richting erbij ("Hoofddak oost").
 */
const RICHTINGEN = ['n', 'no', 'o', 'zo', 'z', 'zw', 'w', 'nw'];
function dakNaam(v, alle) {
  if (v.naam) return v.naam;
  const plek = t(`daken.plek.${v.plek}`);
  if (v.azimuthDeg == null || !alle.some((x) => x.letter !== v.letter && x.plek === v.plek && !x.naam)) return plek;
  const kort = (d) => t(`panelen3.kort.${RICHTINGEN[Math.round((((d % 360) + 360) % 360) / 45) % 8]}`);
  const richting = v.opstelling === 'plat' ? t('daken.opstelling.plat') : v.opstelling === 'oostwest' ? `${kort(v.azimuthDeg)}-${kort(v.azimuthDeg + 180)}` : kort(v.azimuthDeg);
  return `${plek} ${richting.toLowerCase()}`;
}

/** De thuisaccu in deze periode (besluit 272): wat hij laadde, waarvan uit de zon, en wat hij leverde. */
function accuRegel(a) {
  if (!a || (a.geladenKwh < 0.1 && a.geleverdKwh < 0.1)) return '';
  return `<p class="mini accuregel geen-marge boven-8"><i style="background: ${ACCU}"></i>${esc(t('opbrengst.accu.regel', { geladen: getal(a.geladenKwh), zon: getal(a.uitZonKwh), geleverd: getal(a.geleverdKwh) }))}</p>`;
}

function panelen(r) {
  if (!r.zon || r.geschat) return '';
  const z = r.zon;
  const zelf = z.opgewektKwh > 0 ? (z.zelfKwh / z.opgewektKwh) * 100 : 0;
  // Samen of per dak (besluit 254, stap 5): bij meer dakvlakken.
  const vlakken = daken?.vlakken ?? [];
  const wissel = vlakken.length > 1 ? `<div class="blik boven-8" role="group" aria-label="${esc(t('opbrengst.daken.wissel'))}"><button type="button" data-perdak="0" aria-pressed="${!perDak}">${esc(t('daken.samen'))}</button><button type="button" data-perdak="1" aria-pressed="${perDak}">${esc(t('opbrengst.daken.perDak'))}</button></div>` : '';
  if (perDak && vlakken.length > 1) {
    const top = Math.max(1, ...vlakken.map((v) => v.kWh));
    const achter = daken.achter?.letter;
    const rij = (v) => `<div class="dakrij"><span class="dakletter" style="background: ${achter === v.letter ? '#ff8a6b' : 'var(--zon)'}">${esc(v.letter)}</span><span class="daknaam">${esc(dakNaam(v, vlakken))}<span class="dakstaaf"><i style="width: ${((v.kWh / top) * 100).toFixed(1)}%; background: ${achter === v.letter ? '#ff8a6b' : 'var(--zon)'}"></i></span></span><b>${getal(v.kWh)} kWh<small>${esc(t('opbrengst.daken.perPaneel', { kwh: nl(v.aantal ? v.kWh / v.aantal : 0, 1) }))}</small></b></div>`;
    return `<section class="glas kaart">
    <div style="display: flex; justify-content: space-between; align-items: baseline"><h2 class="kop-3">${esc(t('opbrengst.panelen'))}</h2><span class="getal zon-t" style="font-size: 22px">${getal(z.opgewektKwh)} kWh</span></div>
    ${wissel}
    <div class="dakrijen">${vlakken.map(rij).join('')}</div>
    <p class="mini geen-marge boven-8">${esc(t('opbrengst.daken.uitleg'))}</p>
    ${daken.achter ? `<p class="dakopval">${esc(dakvlakken.achterZin(daken.achter))}</p>` : ''}
  </section>`;
  }
  return `<section class="glas kaart">
    <div style="display: flex; justify-content: space-between; align-items: baseline"><h2 class="kop-3">${esc(t('opbrengst.panelen'))}</h2><span class="getal zon-t" style="font-size: 22px">${getal(z.opgewektKwh)} kWh</span></div>
    ${wissel}
    <div class="verdeel boven-12" style="height: 10px"><i style="width: ${zelf.toFixed(1)}%; background: var(--zon)"></i><i style="width: ${(100 - zelf).toFixed(1)}%; background: var(--mint)"></i></div>
    <div class="klein boven-8" style="display: flex; justify-content: space-between"><span>${z.opgewektKwh > 0 ? taal.html('opbrengst.zelfPct', { kwh: getal(z.zelfKwh), pct: Math.round(zelf) }) : esc(t('opbrengst.zelf', { kwh: getal(z.zelfKwh) }))}</span><span>${esc(t('opbrengst.naarNet', { kwh: getal(z.terugKwh) }))}</span></div>
    ${z.besteDag ? `<p class="mini geen-marge boven-8">${esc(t('opbrengst.besteDag', { dag: z.besteDag.label, kwh: getal(z.besteDag.kwh) }))}</p>` : ''}
    ${accuRegel(r.accu)}
    ${verwachtRegel(r.verwacht, r.periode.soort)}
  </section>`;
}

/**
 * Verwacht naast echt (besluit 137): wat de dag ervoor werd verwacht, opgeteld
 * over de dagen van de periode waarvan het bewaard is.
 */
function verwachtRegel(v, soort) {
  if (!v || !(v.verwachtKwh > 0)) return '';
  const p = Math.round(((v.werkelijkKwh - v.verwachtKwh) / v.verwachtKwh) * 100);
  const af = p > 0 ? `+${p}%` : p < 0 ? `−${-p}%` : t('opbrengst.precies');
  const zin = t(soort === 'dag' ? 'opbrengst.verwachtDag' : 'opbrengst.verwachtDagen', { verwacht: getal(v.verwachtKwh), echt: getal(v.werkelijkKwh), af, n: v.dagen });
  return `<button type="button" class="klopte-knop boven-8" data-klopte-open><span>${esc(zin)}</span><b>${esc(t('opbrengst.klopte.kop'))} ›</b></button>`;
}

/*
 * Zo klopte de verwachting (besluit 137, sinds besluit 405 bij Energie): een
 * blad met per dag van de afgelopen twee weken een paar balken, gestippeld wat
 * de dag ervoor werd verwacht en vol wat er kwam, oudste links.
 */
let weerTerug = null;
let klopteOpen = false;
const KORTE_DAG = taal.opmaak({ weekday: 'short', day: 'numeric', timeZone: 'UTC' });

function klopteBlad() {
  const lijst = [...(weerTerug?.terugblik ?? [])].reverse();
  const sluit = `<button type="button" class="sluit" data-klopte-sluit aria-label="${esc(t('kz.sluit'))}">×</button>`;
  const kop = `<div class="hand-boven"><div><h2>${esc(t('opbrengst.klopte.kop'))}</h2><p class="nu">${lijst.length ? esc(t('vandaag.dagen', { n: lijst.length })) : ''}</p></div><span class="bknoppen">${sluit}</span></div>`;
  if (!lijst.length) return `${kop}<p class="mini">${esc(t('opbrengst.klopte.leeg'))}</p>`;
  const max = Math.max(1, ...lijst.map((d) => Math.max(d.verwachtKwh, d.werkelijkKwh)));
  const h = (kwh) => `${Math.max(2, (kwh / max) * 100).toFixed(1)}%`;
  const balken = lijst
    .map((d) => {
      const label = KORTE_DAG.format(new Date(`${d.datum}T12:00:00Z`)).replace('.', '');
      return `<div class="dag" role="listitem" aria-label="${esc(t('opbrengst.klopte.dag', { dag: label, verwacht: nl(d.verwachtKwh), echt: nl(d.werkelijkKwh) }))}"><b>${nl(d.werkelijkKwh)}</b><div class="paar"><i class="v" style="height: ${h(d.verwachtKwh)}"></i><i class="e" style="height: ${h(d.werkelijkKwh)}"></i></div><span>${esc(label)}</span></div>`;
    })
    .join('');
  const ernaast = lijst.reduce((som, d) => som + Math.abs(d.werkelijkKwh - d.verwachtKwh), 0) / lijst.length;
  const f = weerTerug?.geleerd;
  const bij = f && f.dagen > 0 ? ` ${Math.abs(f.factor - 1) < 0.02 ? t('opbrengst.klopte.houdt') : t(f.factor > 1 ? 'opbrengst.klopte.hoger' : 'opbrengst.klopte.lager', { pct: Math.round(Math.abs(f.factor - 1) * 100) })}` : '';
  const legenda = `<span class="legenda"><span><i class="v"></i>${esc(t('vandaag.verwacht'))}</span><span><i class="e"></i>${esc(t('vandaag.opgewekt'))}</span></span>`;
  return `${kop}<div class="klopte" role="list" style="--dagen: ${lijst.length}; --rij: ${Math.min(7, lijst.length)}">${balken}</div>
    <div class="boven-12">${legenda}</div>
    <p class="mini geen-marge boven-8">${esc(`${t('opbrengst.klopte.ernaast', { kwh: nl(ernaast) })}${bij}`)}</p>`;
}

function tekenKlopte() {
  let laag = document.querySelector('[data-klopteblad]');
  if (!klopteOpen) {
    laag?.remove();
    return;
  }
  const tel = app.telStand();
  if (!laag) {
    laag = document.createElement('div');
    laag.className = 'hand-laag kolom-blad';
    laag.setAttribute('data-klopteblad', '');
    laag.setAttribute('role', 'dialog');
    laag.setAttribute('aria-modal', 'true');
    laag.setAttribute('aria-label', t('opbrengst.klopte.kop'));
    (tel ? document.body : (document.getElementById('wand') ?? document.body)).append(laag);
    laag.innerHTML = '<div class="hand-achter" data-klopte-sluit></div><div class="hand-vel"><section class="glas hand-blad klopte-blad"></section></div>';
  }
  laag.classList.toggle('op-tel', tel);
  laag.querySelector('.klopte-blad').innerHTML = klopteBlad();
}

async function openKlopte() {
  klopteOpen = true;
  tekenKlopte();
  try {
    weerTerug = await haal('api/weer');
  } catch {
    weerTerug = null;
  }
  tekenKlopte();
  document.querySelector('[data-klopteblad] .sluit')?.focus();
}

/** De kleuren van de dakvlakken, zoals bij Per dak. */
const DAKKLEUR = ['#F7B548', '#F3D48A', '#D98C3A', '#FFC970'];

/** Wat een paar kostenregels samen zijn, of null zonder prijs. */
function kostenVan(r, soorten) {
  const l = r.kosten.regels.filter((x) => soorten.includes(x.soort) && x.euro != null);
  return l.length ? l.reduce((s, x) => s + x.euro, 0) : null;
}

/**
 * Altijd aan (sluipverbruik, besluit 192): het gewone verbruik 's nachts over
 * de uren van de periode, uit de rest van het huis. Een schatting: hooguit 90%
 * van de rest.
 */
function altijdAan(r) {
  const rest = r.apparaten.find((a) => a.rest);
  if (!sluip?.gewoonW || !rest || rest.kwh <= 0 || r.geschat) return null;
  // Begon de meting later dan de periode, dan tellen alleen de gemeten dagen.
  const vanMs = Math.max(r.periode.vanMs, r.dekking ? Date.parse(`${r.dekking.vanaf}T00:00:00`) : 0);
  const uren = Math.max(0, (Math.min(r.periode.totMs, Date.now()) - vanMs) / 3_600_000);
  const kwh = Math.min(rest.kwh * 0.9, (sluip.gewoonW * uren) / 1000);
  return kwh > 0.05 ? { kwh, deel: kwh / rest.kwh } : null;
}

/**
 * Het stroombeeld (schets Wand-Opbrengst-Stromen): de zon per
 * dakvlak als die er zijn, het net met wat het kostte; rechts de apparaten, de
 * rest van het huis, Altijd aan en terug met wat het opbracht. Meer dan zes
 * apparaten: de kleinste samen onder Overig.
 */
function stroomModel(r) {
  let stroom = r.stromen.filter((s) => s.van !== 'gas' && s.kwh > 0.05);
  if (!stroom.length) return null;
  const altijd = altijdAan(r);
  if (altijd) stroom = stroom.flatMap((s) => (s.naar === 'rest' ? [{ ...s, kwh: s.kwh * (1 - altijd.deel) }, { ...s, naar: 'altijd', kwh: s.kwh * altijd.deel }] : [s]));
  const perDoel = new Map();
  for (const s of stroom) perDoel.set(s.naar, (perDoel.get(s.naar) ?? 0) + s.kwh);
  /*
   * Een apparaat met een eigen meter staat er met zijn naam, ook als het in
   * deze periode weinig gebruikte (de airco's en
   * stekkers stonden alleen bij Jaar; op een dag vielen ze onder de 2%). Pas
   * boven de zes gaan de kleinste samen onder Overig, zodat het leesbaar blijft.
   */
  const apparaten = [...perDoel].filter(([id]) => !['terug', 'rest', 'altijd', 'naarAccu'].includes(id)).sort((a, b) => b[1] - a[1]);
  const klein = new Set(apparaten.length > MAX_APPARATEN ? apparaten.slice(MAX_APPARATEN - 1).map(([id]) => id) : []);
  stroom = stroom.map((s) => (klein.has(s.naar) ? { ...s, naar: 'overig' } : s));
  // Het deel zon in wat uit de accu kwam (besluit 272): het deel zon in wat erin ging.
  const accuZon = r.accu?.geladenKwh > 0 ? r.accu.uitZonKwh / r.accu.geladenKwh : 1;
  // De zon per dakvlak, naar hun aandeel in deze periode (besluit 254).
  const vlakken = (daken?.vlakken ?? []).filter((v) => v.kWh > 0);
  const dakSom = vlakken.reduce((t, v) => t + v.kWh, 0);
  const zonDelen = vlakken.length > 1 && dakSom > 0 && !r.geschat
    ? vlakken.map((v, i) => ({ id: `dak-${v.letter}`, naam: `${v.letter} · ${dakNaam(v, daken?.vlakken ?? [])}`, deel: v.kWh / dakSom, kleur: DAKKLEUR[i % DAKKLEUR.length] }))
    : [{ id: 'zon', naam: t('vandaag.zon'), deel: 1, kleur: ZON }];
  const st = stroom.flatMap((s) => (s.van === 'zon' ? zonDelen.map((z) => ({ van: z.id, naar: s.naar, kwh: s.kwh * z.deel })) : [s]));
  const van = (id, kant) => st.filter((s) => s[kant] === id).reduce((t, s) => t + s.kwh, 0);
  const zonIn = (id) => st.filter((s) => s.naar === id && s.van !== 'net').reduce((t, s) => t + s.kwh * (s.van === 'accu' ? accuZon : 1), 0);
  const netEuro = kostenVan(r, ['stroom', 'normaal', 'dal']);
  const terugEuro = kostenVan(r, ['terug', 'terug-na']);
  const bronnen = [
    ...zonDelen.map((z) => ({ ...z, regels: [{ t: `${getal(van(z.id, 'van'))} kWh` }] })),
    { id: 'net', naam: t('w.net'), kleur: NET, regels: [{ t: `${getal(van('net', 'van'))} kWh` }, ...(netEuro != null ? [{ t: euro(netEuro), vet: true }] : [])] },
    // Uit de thuisaccu (besluit 272), als hij iets leverde.
    ...(van('accu', 'van') > 0.05 ? [{ id: 'accu', naam: t('opbrengst.accu.uit'), kleur: ACCU, regels: [{ t: `${getal(van('accu', 'van'))} kWh` }] }] : []),
  ];
  const namen = new Map(r.apparaten.map((a) => [a.id, a.rest ? t('opbrengst.rest') : kort(a.naam)]));
  const zonRegel = (id) => {
    const k = van(id, 'naar');
    const pct = k > 0 ? Math.round((zonIn(id) / k) * 100) : 0;
    return [{ t: r.heeft.zon && !r.geschat ? t('opbrengst.stromen.kwhZon', { kwh: getal(k), pct }) : `${getal(k)} kWh` }];
  };
  const ids = [...new Set(st.map((s) => s.naar))];
  const volgorde = (id) => (id === 'terug' ? 5 : id === 'naarAccu' ? 4 : id === 'altijd' ? 3 : id === 'rest' ? 2 : id === 'overig' ? 1 : 0);
  ids.sort((a, b) => volgorde(a) - volgorde(b) || van(b, 'naar') - van(a, 'naar'));
  const doelen = ids.map((id, i) => {
    if (id === 'terug') {
      return { id, naam: r.geschat ? t('opbrengst.naarHetNetGeschat') : t('opbrengst.nu.terug'), kleur: TERUG, regels: [{ t: `${getal(van(id, 'naar'))} kWh` }, ...(terugEuro != null && terugEuro < 0 ? [{ t: `+ ${euro(-terugEuro)}`, vet: true, kleur: 'var(--mint-t)' }] : [])] };
    }
    if (id === 'altijd') return { id, naam: t('opbrengst.stromen.altijd'), kleur: '#FFB39F', regels: zonRegel(id) };
    if (id === 'naarAccu') return { id, naam: t('opbrengst.accu.naar'), kleur: ACCU, regels: zonRegel(id) };
    if (id === 'overig') return { id, naam: t('tk.overig'), kleur: 'rgba(233,239,246,0.55)', regels: zonRegel(id) };
    return { id, naam: namen.get(id) ?? id, kleur: id === 'rest' ? NET : KLEUREN[i % KLEUREN.length], regels: zonRegel(id) };
  });
  return { bronnen, doelen, stromen: st };
}

/** Altijd aan komt uit het sluipverbruik: tot dat er is, telt het af op zijn plek. */
const komtAltijd = (r) => !r.geschat && nogNachten() > 0 && r.apparaten.some((a) => a.rest && a.kwh > 0);

function sankeyVan(r, breedte, hoogte, links = 104, rechts = 136) {
  const m = stroomModel(r);
  if (!m) return `<p class="klein">${esc(t('opbrengst.nietsGemeten'))}</p>`;
  const schema = stromen.svg({ breedte, hoogte, links, rechts, id: `st${breedte}`, beschrijving: t('opbrengst.sankey'), ...m, ...(komtAltijd(r) ? { komt: { naam: t('opbrengst.stromen.altijd'), tekst: t('nogmeten.nachten', { n: nogNachten() }) } } : {}) });
  // Zonder meter (besluit 196): zeggen hoe het geschat is.
  return r.geschat ? `${schema}<p class="mini geen-marge boven-16">${esc(t('opbrengst.geschatUitleg'))}</p>` : schema;
}

/** Gas apart onder het stroombeeld: op dezelfde schaal zou het alles wegdrukken. */
function gasRegel(r) {
  if (!r.gas || !(r.gas.m3 > 0)) return '';
  const e = kostenVan(r, ['gas']);
  return `<div class="gasregel"><svg viewBox="0 0 24 24" fill="none" stroke="#ff8a6b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 1 1 1.5 2 1.5 3 1.5-1.5 1.5-5 1.5-8z"/></svg><span>${taal.html('opbrengst.stromen.gas')}<small>${esc(t('opbrengst.stromen.gasZin'))}</small></span><b>${getal(r.gas.m3)} m³${e != null ? `<small>${euro(e)}</small>` : ''}</b></div>`;
}

/** Geen enkel apparaat met een eigen meter: zeggen wat een slimme stekker hier laat zien. */
const vraagMeter = (r) => (r.geschat || r.apparaten.some((a) => !a.rest)
  ? ''
  : `<div class="meervraag" data-vraagmeter><span>${esc(t('nogmeten.stekker'))}</span><a class="pil" href="energie.html#meters">${esc(t('nogmeten.meterKiezen'))}</a></div>`);

function perApparaat(r) {
  // Zonder meter (besluit 196) is van de rest van het huis alleen de zon bekend: die staat in het schema, niet hier.
  const altijd = altijdAan(r);
  const lijst = r.apparaten
    .filter((a) => (a.kwh >= 0.05 || a.rest) && !(a.rest && r.geschat))
    .flatMap((a) => (a.rest && altijd
      ? [
          { ...a, kwh: a.kwh - altijd.kwh, zonKwh: a.zonKwh * (1 - altijd.deel), netKwh: a.netKwh * (1 - altijd.deel), kosten: a.kosten == null ? null : a.kosten * (1 - altijd.deel) },
          { ...a, id: 'altijd', naam: t('opbrengst.stromen.altijd'), rest: false, kwh: altijd.kwh, zonKwh: a.zonKwh * altijd.deel, netKwh: a.netKwh * altijd.deel, kosten: a.kosten == null ? null : a.kosten * altijd.deel },
        ]
      : [a]))
    .sort((x, y) => y.kwh - x.kwh);
  if (!lijst.length) return `<h2 class="kop-3">${esc(t('motor.eens.per'))}</h2><p class="mini geen-marge boven-8">${esc(t('opbrengst.geenMeters'))}</p>`;
  const rij = (a) => {
    const zonPct = a.kwh > 0 ? (a.zonKwh / a.kwh) * 100 : 0;
    return `<div class="rij"><div class="boven"><b>${esc(a.rest ? t('opbrengst.rest') : a.id === 'altijd' ? a.naam : kort(a.naam))}</b><span>${getal(a.kwh)} kWh${a.kosten != null ? `, ${euro(a.kosten)}` : ''}</span></div><div class="verdeel"><i style="width: ${zonPct.toFixed(1)}%; background: var(--zon)"></i><i style="width: ${(100 - zonPct).toFixed(1)}%; background: ${NET}"></i></div></div>`;
  };
  // Zon en net naast de titel: onder de lijst viel het op de wand buiten de kaart.
  return `<div class="kaartkop onder-4"><h2 class="kop-3">${esc(t('motor.eens.per'))}</h2><span class="mini legenda">${legendaZonNet(r)}</span></div>${lijst.map(rij).join('')}${komtAltijd(r) ? `<div class="rij" data-nogaltijd><div class="boven"><b>${esc(t('opbrengst.stromen.altijd'))}</b>${nogMeten.label(nogNachten())}</div><div class="verdeel leeg"></div></div>` : ''}${vraagMeter(r)}`;
}

/*
 * De grafiek: deze periode (per uur, dag of maand), of vergelijken met de
 * periodes ervoor en hetzelfde een jaar eerder. Een tik op een staaf zegt
 * wat erin zit.
 */
const grafiek = { blik: 'periode', maat: 'stroom', gekozen: null };
/** Wat je vergelijkt, met zijn eenheid; de naam in teksten.*.js (opbrengst.maat.*). */
const MATEN = { stroom: 'kWh', zon: 'kWh', gas: 'm³', kosten: '€' };
/** Zonder panelen (besluit 196) alleen het net. */
const legendaZonNet = (r) => `${r?.heeft?.zon === false ? '' : `<span><span class="stip" style="background: var(--zon)"></span>${esc(t('stroom.leg.zon'))}</span>`}<span><span class="stip" style="background: ${NET}"></span>${esc(t('stroom.leg.net'))}</span>`;
const waarde = (n, eenheid) => (n == null ? '–' : eenheid === '€' ? euro(n) : `${getal(n)} ${eenheid}`);

function staven(r) {
  if (grafiek.blik === 'periode') {
    const b = r.perBucket;
    const max = Math.max(0.1, ...b.map((x) => x.zonKwh + x.netKwh));
    return {
      titel: t(`opbrengst.per.${r.periode.soort}`),
      as: b.map((x) => x.label),
      html: b.map((x, i) => `<button type="button" class="staaf" data-staaf="${i}" aria-pressed="${grafiek.gekozen === i}" aria-label="${esc(t('opbrengst.staaf', { label: x.label, zon: getal(x.zonKwh), net: getal(x.netKwh) }))}"><i class="net" style="height: ${((x.netKwh / max) * 100).toFixed(1)}%"></i><i class="zon" style="height: ${((x.zonKwh / max) * 100).toFixed(1)}%"></i></button>`),
      detail: (i) => t('opbrengst.staafDetail', { label: b[i].label, zon: getal(b[i].zonKwh), net: getal(b[i].netKwh) }),
      legenda: legendaZonNet(r),
    };
  }
  const reeks = r.vergelijk[grafiek.maat] ?? [];
  const naam = t(`opbrengst.maat.${grafiek.maat}`);
  const eenheid = MATEN[grafiek.maat];
  const metEerder = (p) => (p.jaarEerder != null ? t('opbrengst.metEerder', { label: p.label, nu: waarde(p.nu, eenheid), eerder: waarde(p.jaarEerder, eenheid) }) : `${p.label}: ${waarde(p.nu, eenheid)}`);
  const max = Math.max(0.1, ...reeks.map((p) => Math.max(p.nu ?? 0, p.jaarEerder ?? 0)));
  const kleur = { stroom: '#6FD3FF', zon: ZON, gas: '#FF8A4C', kosten: '#C4BCFF' }[grafiek.maat];
  return {
    titel: t('opbrengst.vergeleken', { naam }),
    as: reeks.map((p) => p.label),
    html: reeks.map((p, i) => `<button type="button" class="staaf" data-staaf="${i}" aria-pressed="${grafiek.gekozen === i}" aria-label="${esc(metEerder(p))}">${p.jaarEerder != null ? `<i class="eerder" style="height: ${((p.jaarEerder / max) * 100).toFixed(1)}%"></i>` : ''}<i style="height: ${(((p.nu ?? 0) / max) * 100).toFixed(1)}%; background: ${kleur}"></i></button>`),
    detail: (i) => metEerder(reeks[i]),
    legenda: `<span><span class="stip" style="background: ${kleur}"></span>${esc(t(r.periode.soort === 'jaar' ? 'opbrengst.perJaar' : 'opbrengst.dezePeriodes'))}</span>${reeks.some((p) => p.jaarEerder != null) ? `<span><span class="stip" style="background: rgb(var(--wit) / 0.25)"></span>${esc(t('opbrengst.jaarEerder'))}</span>` : ''}`,
  };
}

/**
 * Vergelijken zonder iets om naast te leggen: geen bijna lege grafiek, maar
 * wanneer het wel kan. Bij de lopende periode tellen de dagen tot de volgende.
 */
function nogVergelijken(r) {
  if (grafiek.blik !== 'vergelijk') return null;
  const reeks = r.vergelijk[grafiek.maat] ?? [];
  if (reeks.filter((p) => p.nu != null).length > 1 || reeks.some((p) => p.jaarEerder != null)) return null;
  const dagen = Math.ceil((r.periode.totMs - Date.now()) / 86_400_000);
  const zin = dagen > 0 ? `${nogMeten.label(dagen, 'dagen')}, ${esc(t(`nogmeten.vergelijk.${r.periode.soort}`))}` : esc(t('nogmeten.nietsErvoor'));
  return `<div class="nogparen" aria-hidden="true">${[52, 74, 61, 80].map((h) => `<span><i style="height: ${h}%"></i><i style="height: ${Math.round(h * 0.86)}%"></i></span>`).join('')}</div><p class="klein geen-marge boven-8" data-nogvergelijken>${zin}</p>`;
}

function perDag(r) {
  const g = staven(r);
  if (!g.as.length) return '';
  const nogNiet = nogVergelijken(r);
  const as = [g.as[0], g.as[Math.floor(g.as.length / 2)], g.as[g.as.length - 1]];
  const gekozen = grafiek.gekozen != null && grafiek.gekozen < g.as.length ? grafiek.gekozen : null;
  const maten = grafiek.blik === 'vergelijk'
    ? `<div class="maten" role="group" aria-label="${esc(t('opbrengst.watVergelijken'))}">${Object.keys(MATEN)
        .filter((k) => (k !== 'gas' || r.heeft.gas) && (k !== 'zon' || r.heeft.zon) && (k !== 'kosten' || r.heeft.prijzen))
        .map((k) => `<button type="button" data-maat="${k}" aria-pressed="${k === grafiek.maat}">${esc(t(`opbrengst.maat.${k}`))}</button>`)
        .join('')}</div>`
    : '';
  return `<div class="grafiekkop"><h2 class="kop-3">${esc(g.titel)}</h2><div class="blik" role="group" aria-label="${esc(t('opbrengst.grafiek'))}"><button type="button" data-blik="periode" aria-pressed="${grafiek.blik === 'periode'}">${esc(t('opbrengst.dezePeriode'))}</button><button type="button" data-blik="vergelijk" aria-pressed="${grafiek.blik === 'vergelijk'}">${esc(t('opbrengst.vergelijken'))}</button></div></div>
    ${maten}
    ${nogNiet ?? `<div class="staven">${g.html.join('')}</div>
    <div class="asje"><span>${esc(as[0])}</span><span>${esc(as[1])}</span><span>${esc(as[2])}</span></div>
    <div class="onderregel"><p class="mini detail" aria-live="polite">${esc(gekozen != null ? g.detail(gekozen) : t('opbrengst.tikStaaf'))}</p><p class="mini legenda">${g.legenda}</p></div>`}`;
}

/* ------------------------------------------------------------ nu */

/*
 * Nu: naast dag, week, maand en jaar het huis van
 * dit moment, live. Links de zon, het huis en het net in kW en per dakvlak
 * wat het nu levert; in het midden het stroombeeld van nu: de zon per dakvlak
 * en het net naar de apparaten die nu stroom vragen, de rest van het huis,
 * Altijd aan en terug; rechts wat er nu aan staat. Elke vijf tellen opnieuw,
 * de dakvlakken elke halve minuut.
 */
let live = null;
let liveKlok = null;
let liveDaken = null;
const kw = (w) => nl(w / 1000, w >= 10_000 ? 0 : w >= 1000 ? 1 : 2);

async function laadNu() {
  // De rekensom staat in stroomnu.js, samen met het blad op Thuis (idee 135).
  const r = await stroomNu.laad();
  liveDaken = { daken: r.daken };
  live = r.live;
  if (!live) melding = r.fout ? t('kamer.geenVerbinding') : t('opbrengst.nu.wachten');
  teken();
}

function startNu() {
  stopNu();
  liveKlok = setInterval(() => document.visibilityState === 'visible' && void laadNu(), 5_000);
}
function stopNu() {
  if (liveKlok) clearInterval(liveKlok);
  liveKlok = null;
}

/** Wat er nu stroomt, in W: bronnen, doelen en de stromen ertussen, zoals het stroombeeld ze tekent. */
function nuModel() {
  const { zonW, vanNet, terug, laden, verbruik, ladenZon, zonHuis, uitAccu, apps, rest, altijd, zonDeel, accuDeel } = stroomNu.verdeling(live, { sluipW: sluip?.gewoonW ?? 0 });
  const doelen = [
    ...apps.map((d, i) => ({ id: `app-${d.id}`, naam: kort(d.naam), w: d.w, kleur: KLEUREN[i % KLEUREN.length] })),
    ...(rest - altijd >= 30 ? [{ id: 'rest', naam: t('opbrengst.rest'), w: rest - altijd, kleur: NET }] : []),
    ...(altijd >= 30 ? [{ id: 'altijd', naam: t('opbrengst.stromen.altijd'), w: altijd, kleur: '#FFB39F' }] : []),
  ];
  // De zon per dakvlak, naar wat elk vlak nu levert (besluit 254).
  const dk = liveDaken?.daken;
  const nu = dk?.nu ?? {};
  const vlakken = (dk?.vlakken ?? []).filter((v) => (nu[v.letter]?.w ?? 0) > 0);
  const dakSom = vlakken.reduce((s, v) => s + nu[v.letter].w, 0);
  const zonDelen = vlakken.length > 1 && dakSom > 0
    ? vlakken.map((v, i) => ({ id: `dak-${v.letter}`, naam: `${v.letter} · ${dakNaam(v, dk.vlakken)}`, deel: nu[v.letter].w / dakSom, kleur: DAKKLEUR[i % DAKKLEUR.length] }))
    : [{ id: 'zon', naam: t('vandaag.zon'), deel: 1, kleur: ZON }];
  const stromen = [];
  for (const d of doelen) {
    for (const z of zonDelen) if (zonDeel > 0) stromen.push({ van: z.id, naar: d.id, kwh: d.w * zonDeel * z.deel });
    if (accuDeel > 0) stromen.push({ van: 'accu', naar: d.id, kwh: d.w * accuDeel });
    if (zonDeel + accuDeel < 1) stromen.push({ van: 'net', naar: d.id, kwh: d.w * (1 - zonDeel - accuDeel) });
  }
  // Naar de accu: uit de zon, de rest van het net.
  if (laden >= 30) {
    for (const z of zonDelen) if (ladenZon > 0) stromen.push({ van: z.id, naar: 'naarAccu', kwh: ladenZon * z.deel });
    if (laden - ladenZon >= 30) stromen.push({ van: 'net', naar: 'naarAccu', kwh: laden - ladenZon });
  }
  if (terug >= 30) for (const z of zonDelen) stromen.push({ van: z.id, naar: 'terug', kwh: terug * z.deel });
  const van = (id) => stromen.filter((s) => s.van === id).reduce((t, s) => t + s.kwh, 0);
  const naar = (id) => stromen.filter((s) => s.naar === id).reduce((t, s) => t + s.kwh, 0);
  const zonNaar = (id) => stromen.filter((s) => s.naar === id && s.van !== 'net' && s.van !== 'accu').reduce((t, s) => t + s.kwh, 0);
  return {
    zonW, vanNet, terug, verbruik, zonHuis, apps,
    bronnen: [
      ...zonDelen.map((z) => ({ ...z, regels: [{ t: `${kw(van(z.id))} kW` }] })),
      { id: 'net', naam: t('w.net'), kleur: NET, regels: [{ t: `${kw(van('net'))} kW` }] },
      ...(uitAccu >= 30 ? [{ id: 'accu', naam: t('opbrengst.accu.uit'), kleur: ACCU, regels: [{ t: `${kw(uitAccu)} kW` }] }] : []),
    ],
    doelen: [
      ...doelen.map((d) => ({ id: d.id, naam: d.naam, kleur: d.kleur, regels: [{ t: zonW > 0 ? t('opbrengst.nu.kwZon', { kw: kw(naar(d.id)), pct: naar(d.id) > 0 ? Math.round((zonNaar(d.id) / naar(d.id)) * 100) : 0 }) : `${kw(naar(d.id))} kW` }] })),
      ...(laden >= 30 ? [{ id: 'naarAccu', naam: t('opbrengst.accu.naar'), kleur: ACCU, regels: [{ t: `${kw(laden)} kW` }] }] : []),
      ...(terug >= 30 ? [{ id: 'terug', naam: t('opbrengst.nu.terug'), kleur: TERUG, regels: [{ t: `${kw(terug)} kW` }] }] : []),
    ],
    stromen,
  };
}

function nuCijfers(m, klein = false) {
  const pct = m.verbruik > 0 ? Math.round((m.zonHuis / m.verbruik) * 100) : 0;
  const net = m.terug >= 30 ? { naam: t('opbrengst.nu.terug'), w: m.terug, kleur: 'var(--mint-t)' } : { naam: t('w.vanHetNet2'), w: m.vanNet, kleur: '' };
  const dk = liveDaken?.daken;
  const helder = Object.values(dk?.nu ?? {}).reduce((s, n) => s + (n?.helderW ?? 0), 0);
  if (klein) {
    const blok = (naam, waarde, onder) => `<div class="glas-klein"><span class="mini">${esc(naam)}</span><span class="getal">${waarde}</span><span class="mini">${esc(onder)}</span></div>`;
    return `<div class="drie">${blok(t('opbrengst.nu.zon'), kw(m.zonW), 'kW')}${blok(t('opbrengst.nu.huis'), kw(m.verbruik), 'kW')}${blok(net.naam, kw(net.w), 'kW')}</div>`;
  }
  return `<div class="cijfer"><div class="mini">${esc(t('opbrengst.nu.zon'))}</div><div class="getal zon-t">${kw(m.zonW)}<small>kW</small></div><div class="klein">${helder > 0 ? esc(t('opbrengst.nu.helder', { kw: kw(helder) })) : ''}</div></div>
    <div class="cijfer"><div class="mini">${esc(t('opbrengst.nu.huis'))}</div><div class="getal">${kw(m.verbruik)}<small>kW</small></div><div class="klein">${m.zonW > 0 ? esc(t('opbrengst.nu.uitZon', { pct })) : ''}</div></div>
    <div class="cijfer"><div class="mini">${esc(net.naam)}</div><div class="getal"${net.kleur ? ` style="color: ${net.kleur}"` : ''}>${kw(net.w)}<small>kW</small></div><div class="klein"></div></div>`;
}

/** Per dakvlak wat het nu levert, met een streepje voor de heldere lucht, zoals De zon op je daken op Thuis. */
function nuPanelen() {
  const dk = liveDaken?.daken;
  const vlakken = dk?.vlakken ?? [];
  const nu = dk?.nu ?? {};
  if (vlakken.length < 2 || !Object.keys(nu).length) return '';
  const top = Math.max(1, ...vlakken.map((v) => Math.max(nu[v.letter]?.w ?? 0, nu[v.letter]?.helderW ?? 0)));
  const achter = dk.achter?.letter;
  const rij = (v) => {
    const n = nu[v.letter] ?? { w: null, helderW: 0 };
    const kleur = achter === v.letter ? '#ff8a6b' : 'var(--zon)';
    return `<div class="dakrij"><span class="dakletter" style="background: ${kleur}">${esc(v.letter)}</span><span class="daknaam">${esc(dakNaam(v, vlakken))}<span class="dakstaaf"><i style="width: ${(((n.w ?? 0) / top) * 100).toFixed(1)}%; background: ${kleur}"></i><em style="left: ${((n.helderW / top) * 100).toFixed(1)}%"></em></span></span><b>${n.w == null ? '–' : `${kw(n.w)} kW`}</b></div>`;
  };
  return `<section class="glas kaart"><h2 class="kop-3">${esc(t('opbrengst.nu.panelen'))}</h2><div class="dakrijen">${vlakken.map(rij).join('')}</div><p class="mini geen-marge boven-8">${esc(t('daken.nu.streep'))}</p></section>`;
}

/** Wat er nu aan staat, met zijn deel zon. */
function nuApparaten(m) {
  if (!m.apps.length) return `<h2 class="kop-3">${esc(t('opbrengst.nu.apparaten'))}</h2><p class="mini geen-marge boven-8">${esc(t('opbrengst.nu.geenApparaten'))}</p>`;
  const zonDeel = m.verbruik > 0 ? m.zonHuis / m.verbruik : 0;
  const rij = (a) => `<div class="rij"><div class="boven"><b>${esc(kort(a.naam))}</b><span>${kw(a.w)} kW</span></div><div class="verdeel"><i style="width: ${(zonDeel * 100).toFixed(1)}%; background: var(--zon)"></i><i style="width: ${((1 - zonDeel) * 100).toFixed(1)}%; background: ${NET}"></i></div></div>`;
  return `<h2 class="kop-3 onder-4">${esc(t('opbrengst.nu.apparaten'))}</h2>${m.apps.map(rij).join('')}<p class="mini legenda">${legendaZonNet(null)}</p>`;
}

function tekenLive() {
  if (!live) {
    const tekst = `<p class="klein">${esc(melding ?? t('opbrengst.nu.wachten'))}</p>`;
    $$('[data-titel]').forEach((el) => (el.textContent = t('opbrengst.soort.nu')));
    document.querySelector('[data-links]').innerHTML = tekst;
    document.querySelector('[data-telinhoud]').innerHTML = tekst;
    ['[data-sankey]', '[data-gas]', '[data-apparaten]', '[data-perdag]'].forEach((s) => (document.querySelector(s).innerHTML = ''));
    $$('[data-periode]').forEach((el) => (el.innerHTML = ''));
    return;
  }
  const m = nuModel();
  const titelNu = m.zonW >= 50 ? t('opbrengst.nu.titelZon', { kw: kw(m.zonW) }) : t('opbrengst.nu.titel', { kw: kw(m.verbruik) });
  $$('[data-titel]').forEach((el) => (el.textContent = titelNu));
  const klok = taal.tijd ? taal.tijd(live.at) : new Date(live.at).toLocaleTimeString(taal.locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  $$('[data-periode]').forEach((el) => (el.innerHTML = `<span class="livelabel"><i aria-hidden="true"></i>${esc(t('opbrengst.nu.live', { tijd: klok }))}</span>`));
  const beeld = (b, h, l, r) => (m.stromen.length ? stromen.svg({ breedte: b, hoogte: h, links: l, rechts: r, id: `nu${b}`, beschrijving: t('opbrengst.sankey'), bronnen: m.bronnen, doelen: m.doelen, stromen: m.stromen }) : `<p class="klein">${esc(t('opbrengst.nietsGemeten'))}</p>`);
  document.querySelector('[data-links]').innerHTML = `<div class="cijfers">${nuCijfers(m)}</div>${nuPanelen()}${sluipIngang()}${aanslIngang()}`;
  document.querySelector('[data-sankey]').innerHTML = beeld(380, 470, 104, 136);
  document.querySelector('[data-gas]').innerHTML = '';
  zet('[data-waarheen]', t('opbrengst.nu.waarHeen'));
  document.querySelector('[data-apparaten]').innerHTML = nuApparaten(m);
  document.querySelector('[data-perdag]').innerHTML = '';
  zetAuto();
  document.querySelector('[data-telinhoud]').innerHTML = `${nuCijfers(m, true)}
    <section class="glas kaart"><h2 class="kop-3">${esc(t('opbrengst.nu.waarHeen'))}</h2><div class="telstromen">${beeld(358, 400, 96, 128)}</div></section>
    ${nuPanelen()}
    <section class="glas kaart">${nuApparaten(m)}</section>${sluipIngang()}${aanslIngang()}${autoIngang()}`;
}

/** Op de wand staat de auto in de rechterkolom, onder Per dag. */
function zetAuto() {
  const plek = document.querySelector('[data-autoplek]');
  if (plek) plek.outerHTML = `<div data-autoplek style="display: contents">${autoIngang()}</div>`;
}

/* ------------------------------------------------------------ tekenen */

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, 0);
  const soorten = ['nu', 'dag', 'week', 'maand', 'jaar'];
  $$('[data-wissel]').forEach((el) => (el.innerHTML = soorten.map((k) => `<button type="button" data-soort="${k}" aria-pressed="${k === keuze.soort}">${esc(t(`opbrengst.soort.${k}`))}</button>`).join('')));
  // Bij Nu is er geen Per dag: die kaart weg, zodat er geen lege staat.
  document.querySelector('[data-perdag]').hidden = keuze.soort === 'nu';
  if (keuze.soort === 'nu') return tekenLive();

  if (!data) {
    const tekst = melding === 'meters'
      ? `<section class="glas kaart"><h2 class="kop-3">${esc(t('opbrengst.eerstMeters'))}</h2><p class="klein geen-marge boven-8 onder-12">${esc(t('opbrengst.metersUitleg'))}</p><a class="pil" href="energie.html#meters">${esc(t('opbrengst.metersInstellen'))}</a></section>`
      : `<p class="klein">${esc(melding ?? t('algemeen.laden'))}</p>`;
    // Op de telefoon staat de naam van de tab er al boven.
    $$('[data-titel]').forEach((el) => (el.textContent = melding ? (el.closest('#tel') ? '' : t('nav.opbrengst')) : t('algemeen.laden')));
    document.querySelector('[data-links]').innerHTML = tekst + sluipIngang() + aanslIngang();
    document.querySelector('[data-telinhoud]').innerHTML = tekst + sluipIngang() + aanslIngang() + autoIngang();
    zetAuto();
    ['[data-sankey]', '[data-gas]', '[data-apparaten]', '[data-perdag]'].forEach((s) => (document.querySelector(s).innerHTML = ''));
    $$('[data-periode]').forEach((el) => (el.innerHTML = ''));
    return;
  }
  const r = data;
  $$('[data-titel]').forEach((el) => (el.textContent = titel(r)));
  $$('[data-periode]').forEach((el) => (el.innerHTML = periode(r)));
  document.querySelector('[data-links]').innerHTML = `<div class="cijfers">${cijfers(r)}</div>${panelen(r)}${sluipIngang()}${aanslIngang()}${erbijKaart(r)}`;
  document.querySelector('[data-sankey]').innerHTML = sankeyVan(r, 380, 470);
  document.querySelector('[data-gas]').innerHTML = gasRegel(r);
  zet('[data-waarheen]', t(r.geschat ? 'opbrengst.waarHeenZon' : 'opbrengst.waarHeen'));
  document.querySelector('[data-apparaten]').innerHTML = perApparaat(r);
  document.querySelector('[data-perdag]').innerHTML = perDag(r);
  zetAuto();
  document.querySelector('[data-telinhoud]').innerHTML = `${cijfers(r, true)}
    <section class="glas kaart"><h2 class="kop-3">${esc(t(r.geschat ? 'opbrengst.waarHeenZon' : 'opbrengst.waarHeen'))}</h2><div class="telstromen">${sankeyVan(r, 358, 400, 96, 128)}</div>${gasRegel(r)}</section>
    ${panelen(r)}${nogNachten() ? '' : sluipIngang()}${aanslIngang()}${autoIngang()}
    <section class="glas kaart">${perApparaat(r)}</section>
    <section class="glas kaart">${perDag(r)}</section>${nogNachten() ? sluipIngang() : ''}${erbijKaart(r)}`;
}

/* -------------------------------------------------------------- starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', () => (teken(), klopteOpen && tekenKlopte()));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && klopteOpen) {
    klopteOpen = false;
    tekenKlopte();
  }
});

app.start('opbrengst');
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-klopte-open]')) {
    void openKlopte();
    return;
  }
  if (e.target.closest('[data-klopte-sluit]')) {
    klopteOpen = false;
    tekenKlopte();
    return;
  }
  const staaf = e.target.closest('[data-staaf]');
  if (staaf) {
    grafiek.gekozen = Number(staaf.dataset.staaf);
    teken();
    return;
  }
  const pd = e.target.closest('[data-perdak]');
  if (pd) {
    perDak = pd.dataset.perdak === '1';
    teken();
    return;
  }
  const blik = e.target.closest('[data-blik]');
  if (blik) {
    grafiek.blik = blik.dataset.blik;
    grafiek.gekozen = null;
    teken();
    return;
  }
  const maat = e.target.closest('[data-maat]');
  if (maat) {
    grafiek.maat = maat.dataset.maat;
    grafiek.gekozen = null;
    teken();
    return;
  }
  const soort = e.target.closest('[data-soort]');
  if (soort) {
    keuze.soort = soort.dataset.soort;
    keuze.datum = null;
    grafiek.gekozen = null;
    // Nu ververst zichzelf; de andere periodes niet.
    if (keuze.soort === 'nu') startNu();
    else stopNu();
    void laad();
    return;
  }
  const naar = e.target.closest('[data-naar]');
  if (naar) {
    keuze.datum = naar.dataset.naar;
    void laad();
  }
});
// Van het blad Stroom nu op Thuis (idee 135): meteen naar Nu.
if (location.hash === '#nu') {
  keuze.soort = 'nu';
  startNu();
}
void laad();
haal('api/zon').then((z) => ((zon = z), teken())).catch(() => {});
haal('api/sluipverbruik').then((s) => ((sluip = s), teken())).catch(async () => {
  // Nog geen week aan nachten: hoeveel zijn het er al?
  telling = await haal('api/sluipverbruik/nachten').catch(() => null);
  teken();
});
haal('api/fasen/pieken').then((p) => ((pieken = p), teken())).catch(() => {});
haal('api/huis')
  .then((h) => {
    deAuto = h?.opslag?.autos?.[0] ?? null;
    teken();
    if (deAuto) return haal(`api/laadbeurten?auto=${encodeURIComponent(deAuto.id)}`).then((b) => ((autoBeurten = b?.beurten ?? null), teken()));
  })
  .catch(() => {});
setInterval(() => keuze.soort !== 'nu' && void laad(), 5 * 60_000);
