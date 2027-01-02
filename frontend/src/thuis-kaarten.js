/*
 * Deel van thuis.js (opgesplitst op 22 november 2026): kaarten. Een gewoon script dat na
 * thuis.js laadt en zijn bovenste namen deelt met de andere delen van de pagina.
 */
'use strict';
/* global $$, STAND_KLEUR, aansluiting, bijnaOp, esc, getal, haal, huisData:writable, huisModel, klok, klokVan, laadAlles, opmaak, paalNu, state:writable, t, tekenNu, vet, weer, zon */
// eslint-disable-next-line no-unused-vars -- alleen teruggezet; gelezen in een ander deel
/* global bewoners:writable, goedkoop:writable, verbruikDag:writable */
/* exported blad, buitenKeuze, kaartGegevens, openWeer, tegel, teken, tekenBatterijen, tekenBuiten, tekenDag, tekenDeurbel, tekenDoetBlad, tekenFasen, tekenLading, tekenMaand, tekenMorgen, tekenSluip, tekenWeerknop */
/* ---------------------------- de auto, de batterij, de maand, de deurbel */

/*
 * Vier kaarten om te kiezen (besluit 182, schets Thuis-Tel-Kaarten): de auto
 * en de thuisbatterij uit het huis, deze maand uit Opbrengst, en de deurbel
 * met zijn laatste beeld. Wat het huis niet heeft, staat er niet, en wordt
 * ook niet aangeboden bij Kaart toevoegen.
 */
let maand = null;
let maandOp = 0;
/*
 * De kaart Camera's (besluit 201, schets Wand-Cameras): eerst de kaart Deurbel
 * (besluit 182); zijn id blijft `deurbel`, zodat ieders indeling blijft staan.
 * Per camera een plaatje, hooguit elke minuut, en elke tien tellen bij een
 * camera die nu beweging ziet.
 */
let cameras = null;
const camBeeld = new Map();
const camOp = new Map();
/** Alle camera's die het huis toont, de deurbel voorop: zo staat de kaart zonder keuze, en zo begint het kiesblad. */
const camerasAlle = () => [...(cameras?.aan ? cameras.cameras : [])].sort((a, b) => Number(b.deurbel) - Number(a.deurbel));
eigen.metCameras(camerasAlle);
/** Het sluipverbruik (besluit 192): hooguit elk half uur; de dienst haalt het uit Home Assistant. */
let sluip = null;
let sluipOp = 0;
/** Het advies per auto (besluit 259, stap 4): alleen met de kaart van de auto op Thuis. */
let laadAdvies = null;
/** Laden met de hand (besluit 262): of "Laad met 8 A" kan. */
let ladenNu = null;
let verbruikOp = 0;
const staatErin = (id) => $$(`[data-kaart="${id}"]`).some((el) => !el.hasAttribute('data-uit'));
const kw = (w) => `${getal(Math.abs(w) / 1000, 1)} kW`;

/*
 * De tegel van een smalle kaart op de wand (besluit 189, schets Wand-Thuis-3):
 * een kleine kop met het icoon, een groot getal, een zin, en rechtsboven een
 * beeldje. De kaart zelf (.kvol) blijft voor breed en voor de telefoon.
 */
const tegel = ({ id, naam, waarde, zin = '', toon = '', beeld = '', klasse = '' }) =>
  `<div class="ktegel${klasse ? ` ${klasse}` : ''}"><span class="tnaam">${eigen.icoon(id)}<span>${esc(naam)}</span></span>${beeld}<span class="twaarde">${waarde}</span><span class="tzin"${toon ? ` style="color: ${toon}"` : ''}>${esc(zin)}</span></div>`;
const vol = (html) => `<div class="kvol">${html}</div>`;
function ring(pct, kleur) {
  const o = 2 * Math.PI * 17;
  const p = Math.max(0, Math.min(1, (pct ?? 0) / 100));
  return `<svg class="beeld" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" fill="none" stroke="rgb(255 255 255 / 0.1)" stroke-width="5"/><circle cx="22" cy="22" r="17" fill="none" stroke="${kleur}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(p * o).toFixed(1)} ${o.toFixed(1)}" transform="rotate(-90 22 22)"/></svg>`;
}
function staaf(pct, kleur) {
  const p = Math.max(0, Math.min(1, (pct ?? 0) / 100));
  return `<svg class="beeld" width="22" height="46" viewBox="0 0 22 46" aria-hidden="true"><rect x="1" y="3" width="20" height="42" rx="5" fill="none" stroke="rgb(255 255 255 / 0.2)" stroke-width="1.5"/><rect x="7" y="0" width="8" height="3" rx="1" fill="rgb(255 255 255 / 0.3)"/><rect x="4" y="${(42 - 36 * p).toFixed(0)}" width="14" height="${(36 * p).toFixed(0)}" rx="3" fill="${kleur}"/></svg>`;
}
function balkjes(waarden) {
  const max = Math.max(...waarden, 0.001);
  return `<svg class="beeld" style="top: 8px" width="54" height="26" viewBox="0 0 54 26" aria-hidden="true">${waarden.map((w, i) => `<rect x="${i * 6}" y="${(26 - Math.max(2, (w / max) * 24)).toFixed(0)}" width="4" height="${Math.max(2, (w / max) * 24).toFixed(0)}" rx="1.5" fill="${i === waarden.length - 1 ? 'var(--zon)' : 'rgb(255 255 255 / 0.25)'}"/>`).join('')}</svg>`;
}
/** Elk tankje een eigen nummer: op wand en telefoon dezelfde naam liet de telefoon het verloop uit het verborgen deel pakken. */
let tankNr = 0;
function tank(pct, naam) {
  const id = `${naam}-${++tankNr}`;
  const p = Math.max(0.05, Math.min(1, pct));
  return `<svg class="beeld" width="26" height="46" viewBox="0 0 26 46" aria-hidden="true"><defs><linearGradient id="tank-${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4d86c9"/><stop offset="0.6" stop-color="#ff9a6b"/><stop offset="1" stop-color="#ff6a3d"/></linearGradient><clipPath id="tankvorm-${id}"><rect x="1" y="1" width="24" height="44" rx="11"/></clipPath></defs><rect x="1" y="1" width="24" height="44" rx="11" fill="rgb(255 255 255 / 0.08)" stroke="rgb(255 255 255 / 0.2)"/><rect clip-path="url(#tankvorm-${id})" x="1" y="${(45 - 44 * p).toFixed(0)}" width="24" height="44" fill="url(#tank-${id})"/></svg>`;
}
const kaartKop = (id, titel, pijl = true) => `<div class="kaartkop"><span class="ik">${eigen.icoon(id)}</span><h2 class="kop-3">${esc(titel)}</h2>${pijl ? '<span class="pijl" aria-hidden="true">›</span>' : ''}</div>`;
const lading = (pct, kleur, zin, zinKleur) =>
  `<div class="lading"><span class="getal">${pct == null ? '–' : `${getal(pct, 0)}%`}</span><div class="laadbalk"><i style="width: ${Math.max(0, Math.min(100, pct ?? 0))}%; background: ${kleur}"></i></div><small style="color: ${zinKleur}">${esc(zin)}</small></div>`;

async function kaartGegevens() {
  const nu = Date.now();
  // Deze maand: hooguit elke tien minuten; het is een rekensom over de hele maand.
  if (staatErin('maand') && nu - maandOp > 10 * 60_000) {
    maandOp = nu;
    try {
      const res = await fetch('api/opbrengst?soort=maand', { cache: 'no-store', headers: { 'x-taal': taal.code } });
      maand = res.status === 409 ? { meters: false } : res.ok ? await res.json() : null;
    } catch {
      // De volgende keer.
    }
  }
  try {
    cameras = await haal('api/cameras');
  } catch {
    cameras = null;
  }
  if (staatErin('auto')) {
    const [ad, ld] = await Promise.allSettled([haal('api/laadadvies'), haal('api/laden')]);
    if (ad.status === 'fulfilled') laadAdvies = ad.value?.adviezen ?? null;
    if (ld.status === 'fulfilled') ladenNu = ld.value ?? null;
  }
  // Zonder panelen (besluit 196): wat het huis vandaag gebruikte, en de goedkope uren; hooguit elke tien minuten.
  if (app.huisSoort()?.zon === false && staatErin('vandaag') && nu - verbruikOp > 10 * 60_000) {
    verbruikOp = nu;
    const [v, g] = await Promise.allSettled([fetch('api/opbrengst?soort=dag', { cache: 'no-store', headers: { 'x-taal': taal.code } }).then((r) => (r.ok ? r.json() : null)), haal('api/goedkoop')]);
    if (v.status === 'fulfilled') verbruikDag = v.value;
    if (g.status === 'fulfilled') goedkoop = g.value;
  }
  // Ook als de kaart er niet staat: anders weet Kaart toevoegen niet of dit huis hem heeft.
  if (nu - sluipOp > 30 * 60_000) {
    sluipOp = nu;
    try {
      const res = await fetch('api/sluipverbruik', { cache: 'no-store' });
      sluip = res.ok ? await res.json() : null;
    } catch {
      // De volgende keer.
    }
  }
  // De fasekaart (besluit 302): ook als hij er niet staat, anders weet Kaart toevoegen niet of dit huis hem heeft.
  await fasekaart.laad();
  // De plaatjes van de gekozen camera's: hooguit elke minuut, bij beweging elke tien tellen.
  if (cameras?.aan && staatErin('deurbel')) await Promise.all(camerasGekozen().map((c) => camPlaatje(c, nu)));
}

/** Een vers plaatje van een camera; geeft het beeld niets, dan een ander beeld van dezelfde camera, zoals bij aanbellen. */
async function camPlaatje(c, nu) {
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
}

/**
 * De camera's op de kaart: wat je koos, in jouw volgorde, of anders alle met de
 * deurbel voorop. Wat nu beweging ziet, gaat voor (besluit 201).
 */
function camerasGekozen() {
  const alle = camerasAlle();
  const keuze = eigen.cameras(app.telStand() ? 'tel' : 'wand');
  const lijst = keuze ? keuze.map((id) => alle.find((c) => c.id === id)).filter(Boolean) : alle;
  return [...lijst.filter((c) => c.nu), ...lijst.filter((c) => !c.nu)];
}

function zetKaart(sel, id, maakHtml, hier) {
  $$(sel).forEach((el, i) => {
    // Per plek een eigen stuk (de auto als meter heeft eigen namen per tekening), of overal hetzelfde.
    const html = typeof maakHtml === 'function' ? maakHtml(i) : maakHtml;
    // Wat dit huis niet heeft, bieden we ook niet aan bij Kaart toevoegen.
    el.toggleAttribute('data-niet-hier', !hier);
    el.hidden = !html;
    if (html && el.dataset.html !== html) {
      el.innerHTML = html;
      el.dataset.html = html;
    }
  });
}

/** De auto als meter (besluit 259, stap 2): hij vult zich tot zijn lading, met een streep bij de laadgrens. */
function autoMeter(a, zin, naam) {
  if (typeof autoTekening !== 'function' || a.pct == null) return lading(a.pct, a.laadt ? 'var(--mint)' : 'var(--net)', zin, a.laadt ? 'var(--mint-t)' : 'var(--zacht)');
  const beeld = autoTekening({ pct: a.pct, grens: a.laadgrens, kabel: a.laadt ? 'zon' : 'vrij', paal: false, tekst: { onbekend: '' }, naam });
  return `<div class="lading autometer"><span class="getal">${getal(a.pct, 0)}%</span><svg viewBox="196 62 508 208" aria-hidden="true">${beeld}</svg><small style="color: ${a.laadt ? 'var(--mint-t)' : 'var(--zacht)'}">${esc(zin)}</small></div>`;
}

/** Vannacht, vandaag of morgen, voor het goedkoopste blok. */
function wanneerBlok(ms) {
  const uur = Number(taal.klok(ms).slice(0, 2));
  if (uur < 7 && ms - Date.now() < 18 * 3_600_000) return t('auto.advies.vannacht');
  return new Date(ms).toDateString() === new Date().toDateString() ? t('auto.advies.vandaag') : t('auto.advies.morgen');
}

/**
 * Het advies bij de auto (besluit 259, stap 4; schets Thuis-Tel-Auto-Advies):
 * een eigen kaart boven de kaart van de auto, alleen als het iets zegt. Eerst
 * de zon; anders de goedkoopste uren, als hij die vandaag nodig heeft. Geen
 * eigen keuze bij Kaart toevoegen: hij hoort bij de kaart van de auto.
 */
function adviesHtml() {
  const autos = huisData?.opslag?.autos ?? [];
  const metZon = autos.find((x) => laadAdvies?.[x.id]?.zon);
  const metPrijs = autos.find((x) => laadAdvies?.[x.id]?.goedkoop && !laadAdvies[x.id].goedkoop.nietNodig);
  const a = metZon ?? metPrijs;
  if (!a) return '';
  const href = `auto.html#${encodeURIComponent(a.id)}`;
  const kop = (ik, titel) => `<div class="kaartkop"><span class="ik"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconen.binnen(ik)}</svg></span><h2 class="kop-3">${esc(titel)}</h2><span class="pijl" aria-hidden="true">›</span></div>`;
  if (metZon) {
    const z = laadAdvies[a.id].zon;
    const groot = z.soort === 'minder' ? t('auto.advies.thuis.vanNet', { kw: getal(z.kW, 1) }) : t('auto.advies.thuis.zonOver', { kw: getal(z.kW, 1) });
    const inhoud = `<div class="groot">${esc(groot)}</div><p>${esc(t(`auto.advies.thuis.${z.soort}`, { naam: a.naam, nu: z.nuA ?? '', met: z.metA }))}</p>`;
    // Met één tik (besluit 262): alleen als SunArc de laadpaal mag bedienen, en niet als het al met de hand gaat.
    const s = ladenNu?.aan ? ladenNu.autos?.find((x) => x.auto === a.id) : null;
    if (s?.mag && s.stroom && !s.actief && z.soort !== 'start') {
      return `<div class="laadadvies">${kop('zon', t(`auto.advies.${z.soort}.kop`)).replace('<h2', `<a class="koplink" href="${href}"><h2`).replace('</span></div>', '</span></a></div>')}${inhoud}<div class="knoppen"><button type="button" class="doe" data-laden-snel="${z.metA}" data-auto="${esc(a.id)}">${esc(t('auto.laden.laadMet', { a: z.metA }))}</button><a class="kijk" href="auto.html?laden#${encodeURIComponent(a.id)}">${esc(t('auto.laden.meerKeuzes'))}</a></div></div>`;
    }
    return `<a class="laadadvies" href="${href}">${kop('zon', t(`auto.advies.${z.soort}.kop`))}${inhoud}</a>`;
  }
  const g = laadAdvies[a.id].goedkoop;
  const van = Date.parse(g.van);
  const groot = `${klok(van)} – ${klok(Date.parse(g.tot))} · ${taal.geld(g.prijs)}`;
  const zin = [
    a.pct != null ? t('auto.advies.thuis.staatOp', { naam: a.naam, pct: getal(a.pct, 0) }) : '',
    g.totPct != null && g.kosten != null ? t(g.totPct >= (a.laadgrens ?? 100) ? 'auto.advies.genoeg' : 'auto.advies.komtTot', { pct: g.totPct, uren: g.uren, kosten: taal.geld(g.kosten) }) : '',
    g.prijsNu != null ? t('auto.advies.thuis.prijsNu', { prijs: taal.geld(g.prijsNu) }) : '',
  ].filter(Boolean).join(' ');
  return `<a class="laadadvies paars" href="${href}">${kop('klok', t('auto.advies.thuis.goedkoopKop', { wanneer: wanneerBlok(van) }))}<div class="groot">${esc(groot)}</div><p>${esc(zin)}</p></a>`;
}

/** Laad met 8 A op de advieskaart (besluit 262): tot de kabel eruit gaat, daarna kiest de laadpaal weer zelf. */
document.addEventListener('click', async (e) => {
  const k = e.target.closest?.('[data-laden-snel]');
  if (!k) return;
  k.disabled = true;
  const res = await app.deur('api/laden', { auto: k.dataset.auto, stroomA: Number(k.dataset.ladenSnel), tot: 'kabel' }).catch(() => null);
  if (res?.ok) {
    k.textContent = t('auto.laden.gezet', { a: k.dataset.ladenSnel });
    try {
      ladenNu = await haal('api/laden');
      laadAdvies = (await haal('api/laadadvies')).adviezen ?? null;
    } catch {
      // De volgende keer.
    }
    setTimeout(() => zetAdvies(), 2500);
  } else {
    k.disabled = false;
    k.textContent = (await res?.json().catch(() => null))?.fout ?? t('w.datLukteNiet');
  }
});

/** Het advies staat direct boven de kaart van de auto, en alleen als die er staat. */
function zetAdvies() {
  const html = adviesHtml();
  $$('[data-laadadvies]').forEach((el) => {
    const auto = el.parentElement?.querySelector(':scope > [data-kaart="auto"]');
    const zien = !!html && !!auto && !auto.hidden && !auto.hasAttribute('data-uit') && !document.body.classList.contains('aanpassen');
    if (auto && el.nextElementSibling !== auto) auto.before(el);
    el.hidden = !zien;
    if (zien && el.dataset.html !== html) {
      el.innerHTML = html;
      el.dataset.html = html;
    }
  });
}

function tekenLading() {
  const a = huisData?.opslag?.auto ?? null;
  const autoZin = !a ? '' : a.laadt ? (a.vermogenW ? t('thuis.lading.laadtMet', { kw: kw(a.vermogenW) }) : t('auto.stand.laadt')) : a.aangesloten === true ? t('thuis.lading.aangesloten') : a.aangesloten === false ? t('thuis.lading.nietAangesloten') : '';
  const bereik = a?.bereikKm != null ? `${autoZin ? ' · ' : ''}${getal(a.bereikKm, 0)} km` : '';
  // Elke kaart een eigen naam voor zijn tekening: een verborgen kaart mag de andere niet kleuren.
  zetKaart('[data-auto]', 'auto', (i) => a ? `${vol(`${kaartKop('auto', a.naam)}${autoMeter(a, autoZin + bereik, `thuis-auto-${i}`)}`)}${tegel({ id: 'auto', naam: a.naam, waarde: a.pct == null ? '–' : `${getal(a.pct, 0)}%`, zin: autoZin + bereik, toon: a.laadt ? 'var(--mint-t)' : '', beeld: ring(a.pct, a.laadt ? 'var(--mint)' : 'var(--net)') })}` : '', !!a);
  zetAdvies();
  const b0 = huisData?.opslag?.batterij ?? null;
  // Meer accu's samen (besluit 275): één kaart, met hoeveel het er zijn.
  const n = huisData?.opslag?.batterijen?.length ?? 0;
  const b = b0 && n > 1 ? { ...b0, naam: t('apparaten.accuSamen', { n }) } : b0;
  const st = b?.stand;
  // Met de maat: hoe laat hij vol is, of hoe lang hij het huis nog voedt.
  const bErbij = b?.volOm ? ` · ${t('apparaten.accuVolOm', { tijd: klokVan(Date.parse(b.volOm)) })}` : b?.urenNog != null ? ` · ${t('apparaten.accuUren', { uren: getal(b.urenNog) })}` : '';
  const bZin = (st === 'laadt' ? t('thuis.lading.laadtMet', { kw: kw(b.vermogenW) }) : st === 'levert' ? t('thuis.lading.levert', { kw: kw(b.vermogenW) }) : st === 'rust' ? t('thuis.lading.rust') : '') + (st ? bErbij : '');
  const bKleur = st === 'laadt' ? 'var(--zon)' : st === 'levert' ? 'var(--violet)' : 'var(--net)';
  zetKaart('[data-batterij]', 'batterij', b ? `${vol(`${kaartKop('batterij', b.naam)}${lading(b.pct, bKleur, bZin, app.tekstKleur(st === 'rust' || !st ? 'var(--zacht)' : bKleur))}`)}${tegel({ id: 'batterij', naam: b.naam, waarde: b.pct == null ? '–' : `${getal(b.pct, 0)}%`, zin: bZin, toon: st === 'rust' || !st ? '' : app.tekstKleur(bKleur), beeld: staaf(b.pct, st === 'levert' ? 'var(--violet)' : 'var(--mint)') })}` : '', !!b);
  tekenBoiler();
}

/** De fasekaart (besluit 302): per fase de stroom tegen de zekering; een tik opent het blad (fasekaart.js). */
function tekenFasen() {
  const f = fasekaart;
  if (!f.hier()) return zetKaart('[data-fasen]', 'fasen', '', false);
  const naam = t('w.aansluiting');
  const kop = `<div class="kaartkop"><span class="ik">${eigen.icoon('fasen')}</span><h2 class="kop-3">${esc(naam)}</h2><span class="fs-zek-kort">${esc(f.zekeringKort())}</span><span class="pijl" aria-hidden="true">›</span></div>`;
  const w = f.tegelWaarden();
  zetKaart('[data-fasen]', 'fasen', `${vol(`${kop}${f.balken()}`)}${tegel({ id: 'fasen', naam, waarde: w.waarde, zin: w.zin, toon: w.toon, beeld: f.staafjes() })}`, true);
}

/** Het sluipverbruik (besluit 192): vannacht, hoeveel boven je gewone nacht, en de laatste nachten. */
function tekenSluip() {
  const s = sluip;
  // Zonder slimme meter (besluit 196): het sluipverbruik kan erbij, met een meter.
  // Zonder meter wijst de kaart naar de meters, anders naar het eigen scherm.
  const zonderMeter = !s && app.huisSoort()?.meter === false;
  $$('[data-sluip]').forEach((el) => el.setAttribute('href', zonderMeter ? 'energie.html#meters' : 'sluipverbruik.html'));
  if (zonderMeter) {
    const naam = t('w.sluipverbruik');
    return zetKaart('[data-sluip]', 'sluip', `${vol(`${kaartKop('sluip', naam, false)}<p class="klein geen-marge boven-8 onder-12">${esc(t('thuis.sluip.metMeter'))}</p><span class="pil">${esc(t('opbrengst.meter.knop'))}</span>`)}${tegel({ id: 'sluip', naam, waarde: '–', zin: t('thuis.sluip.kanErbij') })}`, true);
  }
  if (!s) return zetKaart('[data-sluip]', 'sluip', '', false);
  const naam = t('w.sluipverbruik');
  const zin = s.hoog ? t('thuis.sluip.boven', { boven: getal(s.bovenW, 0) }) : t('thuis.sluip.gewoon', { gewoon: getal(s.gewoonW, 0) });
  const toon = s.hoog ? 'var(--gloed-t)' : '';
  const staven = (n, max) => s.nachten.slice(-n).map((x) => `<i class="${x.hoog ? 'hoog' : ''}" style="height: ${Math.max(6, Math.round((x.w / max) * 100))}%"></i>`).join('');
  const max = Math.max(...s.nachten.slice(-30).map((x) => x.w), s.gewoonW + 50);
  const beeld = `<span class="beeld sluipstaven" style="top: 10px; width: 64px; height: 26px; gap: 2px" aria-hidden="true">${staven(14, max)}</span>`;
  zetKaart('[data-sluip]', 'sluip', `${vol(`${kaartKop('sluip', naam)}<div class="sluipnu"><span class="getal" style="font-size: 30px">${getal(s.vannacht.w, 0)} <small>W</small></span><small style="color: ${toon || 'var(--zacht)'}">${esc(zin)} · ${esc(t('thuis.sluip.gemiddeld', { w: getal(s.gemiddeldW, 0) }))}</small></div><div class="sluipstaven" aria-hidden="true">${staven(30, max)}</div>`)}${tegel({ id: 'sluip', naam, waarde: `${getal(s.vannacht.w, 0)} <small>W</small>`, zin, toon, beeld })}`, true);
}

function tekenMaand() {
  const m = maand;
  const naam = taal.datum(Date.now(), { month: 'long' });
  const titel = t('thuis.maand.titel', { maand: `${naam.charAt(0).toUpperCase()}${naam.slice(1)}` });
  let html = '';
  if (m?.meters === false) html = `${vol(`${kaartKop('maand', titel)}<p class="klein geen-marge boven-8">${esc(t('thuis.maand.meters'))}</p>`)}${tegel({ id: 'maand', naam: `${naam.charAt(0).toUpperCase()}${naam.slice(1)}`, waarde: '–', zin: t('thuis.tegel.meters') })}`;
  else if (m?.stroom) {
    const eerste = m.zon ? `<div><b class="zon-t">${getal(m.zon.opgewektKwh, 0)}</b><span>${esc(t('thuis.maand.opgewekt'))}</span></div>` : `<div><b>${getal(m.stroom.verbruikKwh, 0)}</b><span>${esc(t('thuis.maand.gebruikt'))}</span></div>`;
    const tweede = m.zon?.zelfPct != null ? `<div><b>${getal(m.zon.zelfPct, 0)}%</b><span>${esc(t('thuis.maand.zelf'))}</span></div>` : `<div><b>${getal(m.stroom.vanNetKwh, 0)}</b><span>${esc(t('thuis.maand.vanNet'))}</span></div>`;
    const kosten = m.kosten?.totaal;
    const derde = kosten != null
      ? `<div><b>${taal.geld(Math.abs(kosten), 0)}</b><span>${esc(t(kosten < 0 ? (m.kosten.vorige != null ? 'thuis.maand.terugVorige' : 'thuis.maand.terug') : m.kosten.vorige != null ? 'thuis.maand.gekostVorige' : 'thuis.maand.gekost', { vorige: m.periode?.vorigeNaam ?? t('thuis.maand.ervoor'), euro: taal.saldo(m.kosten.vorige ?? 0, 0) }))}</span></div>`
      : `<div><b>–</b><span>${esc(t('thuis.maand.prijzen'))}</span></div>`;
    html = vol(`${kaartKop('maand', titel)}<div class="maanddrie">${eerste}${tweede}${derde}</div>`);
    // De tegel: wat er deze maand opgewekt (of gebruikt) is, met de laatste dagen als balkjes.
    const dagen = (m.perBucket ?? []).slice(-9).map((d) => (m.zon ? d.zonKwh : d.netKwh + d.zonKwh));
    html += tegel({
      id: 'maand',
      naam: `${naam.charAt(0).toUpperCase()}${naam.slice(1)}`,
      waarde: `${getal(m.zon ? m.zon.opgewektKwh : m.stroom.verbruikKwh, 0)} <small>kWh</small>`,
      zin: m.zon?.zelfPct != null ? t('thuis.tegel.zelf', { pct: getal(m.zon.zelfPct, 0) }) : kosten != null ? taal.saldo(kosten, 0) : t(m.zon ? 'thuis.maand.opgewekt' : 'thuis.maand.gebruikt'),
      beeld: dagen.length > 1 ? balkjes(dagen) : '',
    });
  }
  zetKaart('[data-maand]', 'maand', html, true);
}

/** Wat er onder een beeld staat: wat het nu ziet, bij de deurbel wanneer er werd aangebeld, anders wanneer het laatst. */
function camZin(c) {
  const dag = (ms) => taal.datum(new Date(ms), { weekday: 'long', day: 'numeric', month: 'long' });
  const vandaag = (ms) => new Date().toDateString() === new Date(ms).toDateString();
  if (c.nu) return t('thuis.cam.nu', { wat: t(`thuis.cam.soort.${c.nu}`) });
  if (c.deurbel) return c.aangebeldMs ? (vandaag(c.aangebeldMs) ? t('thuis.deurbel.om', { klok: klokVan(c.aangebeldMs) }) : t('thuis.deurbel.laatst', { dag: dag(c.aangebeldMs) })) : t('thuis.deurbel.nooit');
  if (!c.melders) return '';
  if (!c.laatsteMs) return t('thuis.cam.geen');
  const wat = t(`thuis.cam.soort.${c.laatsteSoort ?? 'beweging'}`);
  return vandaag(c.laatsteMs) ? t('thuis.cam.om', { wat, klok: klokVan(c.laatsteMs) }) : t('thuis.cam.laatst', { wat, dag: dag(c.laatsteMs) });
}
/** Hoe de beelden liggen: één groot, twee naast elkaar, drie met de eerste breed, vier en meer twee aan twee. */
const camSchik = (n) => (n <= 1 ? 'n1' : n === 2 ? 'n2' : n === 3 ? 'n3' : 'n4');
function camVak(c, i) {
  const src = camBeeld.get(c.id);
  const zin = camZin(c);
  return `<button type="button" class="cambeeld${c.nu ? ' nu' : ''}${c.deurbel ? ' bel' : ''}" data-cam="${i}" aria-label="${esc(t('thuis.cam.groot', { naam: c.naam }))}">${src ? `<img alt="" src="${src}">` : ''}<span class="camnaam">${eigen.icoon(c.deurbel ? 'bel' : 'camera')}${esc(c.naam)}</span>${zin ? `<span class="camzin"><i></i>${esc(zin)}</span>` : ''}</button>`;
}
function tekenDeurbel() {
  const lijst = camerasGekozen();
  const hier = !!cameras?.aan;
  let html = '';
  if (hier) {
    const beweegt = lijst.find((c) => c.nu);
    const rechts = beweegt ? `<span class="kaartrechts camnu">${esc(t('thuis.cam.bij', { wat: t(`thuis.cam.soort.${beweegt.nu}`), naam: beweegt.naam }))}</span>` : '';
    const kies = eigen.magKiezen(app.telStand() ? 'tel' : 'wand') ? `<button type="button" class="camkies" data-cam-kies>${esc(t('thuis.cam.kies'))}</button>` : '';
    const vakken = lijst.length ? `<div class="cambeelden ${camSchik(lijst.length)}">${lijst.map(camVak).join('')}</div>` : `<p class="mini">${esc(t('thuis.cam.leeg'))}</p>`;
    html = vol(`<div class="camkop">${kaartKop('deurbel', t('thuis.cam.kop'), false)}${rechts}${kies}</div>${vakken}`);
    // Smal (besluit 201): één beeld, de andere wisselen; wat beweegt blijft staan. Een stipje per camera.
    const eerste = lijst[0];
    const tegels = lijst.map((c, i) => {
      const src = camBeeld.get(c.id);
      return `<div class="camtegel${i === 0 ? ' aan' : ''}" data-camtegel="${i}">${src ? `<img alt="" src="${src}">` : ''}</div>`;
    }).join('');
    if (eerste) html += `<div class="ktegel foto cam" role="button" tabindex="0" aria-label="${esc(t('thuis.cam.groot', { naam: eerste.naam }))}" data-cam="0" data-cam-wissel="${lijst.length > 1 && !eerste.nu ? '1' : '0'}">${tegels}<span class="tnaam" data-camtnaam>${eigen.icoon(eerste.deurbel ? 'bel' : 'camera')}<span>${esc(eerste.naam)}</span></span><span class="tzin" data-camtzin>${esc(camZin(eerste))}</span>${lijst.length > 1 ? `<span class="camstip" aria-hidden="true">${lijst.map((c, i) => `<i class="${i === 0 ? 'aan' : ''}${c.nu ? ' nu' : ''}"></i>`).join('')}</span>` : ''}</div>`;
  }
  zetKaart('[data-deurbelkaart]', 'deurbel', html, hier);
}

// Smal: elke zes tellen het volgende beeld, met zijn naam en zijn regel.
setInterval(() => {
  const lijst = camerasGekozen();
  for (const k of document.querySelectorAll('[data-cam-wissel="1"]')) {
    if (!k.getClientRects().length || lijst.length < 2) continue;
    const i = (Number(k.dataset.cam) + 1) % lijst.length;
    const c = lijst[i];
    k.dataset.cam = String(i);
    k.querySelectorAll('[data-camtegel]').forEach((x) => x.classList.toggle('aan', Number(x.dataset.camtegel) === i));
    k.querySelectorAll('.camstip i').forEach((x, j) => x.classList.toggle('aan', j === i));
    k.querySelector('[data-camtnaam]').innerHTML = `${eigen.icoon(c.deurbel ? 'bel' : 'camera')}<span>${esc(c.naam)}</span>`;
    k.setAttribute('aria-label', t('thuis.cam.groot', { naam: c.naam }));
    k.querySelector('[data-camtzin]').textContent = camZin(c);
  }
}, 6_000);

// Een tik op een beeld: groot en live, met de andere camera's eronder om te wisselen (besluit 201).
document.addEventListener('click', (e) => {
  const vak = e.target.closest('[data-deurbelkaart] [data-cam]');
  if (!vak || document.body.classList.contains('aanpassen') || e.target.closest('[data-cam-kies]')) return;
  const lijst = camerasGekozen();
  const c = lijst[Number(vak.dataset.cam)] ?? lijst[0];
  if (!c) return;
  const andere = lijst.map((x) => ({ camera: x.id, reserve: x.reserve, naam: x.naam, zin: camZin(x), plaatje: camBeeld.get(x.id) ?? null, voorrang: x.deurbel }));
  app.aanbellen({ camera: c.id, reserve: c.reserve, naam: c.naam, zin: camZin(c), titel: t('thuis.cam.kop'), schermAan: false, seconden: 120, voorrang: c.deurbel, andere });
});

/* ------------------------------------------------------------- het weer */

/** De boiler of de jacuzzi (besluit 189): hoe warm, en of hij op zon verwarmt; een tik opent Apparaten. */
function tekenBoiler() {
  // Ook een boiler zonder kamer (besluit 315): die staat in de tekening, dus ook op zijn kaart.
  const water = huismodel.waterVan(huisData);
  const x = water.boiler?.a ?? water.jacuzzi?.a ?? null;
  const w = x?.warmte;
  const vol = !w ? 0 : w.tempC == null ? 0.5 : Math.max(0.05, Math.min(1, (w.tempC - (w.minC - 10)) / Math.max(1, w.zonC - (w.minC - 10))));
  const zin = !w ? '' : w.tempC == null ? t('thuis.boiler.onbekend') : x.aan ? `${t(w.opZon ? 'thuis.boiler.opZon' : 'thuis.boiler.verwarmt')}${w.doelC != null ? `, ${t('thuis.boiler.naar', { doel: w.doelC })}` : ''}` : t('thuis.boiler.rust');
  const waarde = w?.tempC == null ? '–' : `${getal(w.tempC, 0)}°`;
  const toon = x?.aan ? (w.opZon ? 'var(--zon-t)' : 'var(--gloed-t)') : '';
  zetKaart('[data-boiler]', 'boiler', x
    ? `<div class="kvol">${kaartKop('boiler', x.naam)}<div class="lading"><span class="getal">${waarde}</span><div class="laadbalk"><i style="width: ${(vol * 100).toFixed(0)}%; background: linear-gradient(90deg, #4d86c9, #ff9a6b)"></i></div><small style="color: ${toon || 'var(--zacht)'}">${esc(zin)}</small></div></div>${tegel({ id: 'boiler', naam: x.naam, waarde, zin, toon, beeld: tank(vol, 'kaart') })}`
    : '', !!x);
}

/** Het weer van morgen (besluit 162): een kaart om te kiezen; een tik opent het weer. */
function tekenMorgen() {
  const d = weer?.dagen?.[0];
  $$('[data-morgen]').forEach((el) => {
    el.hidden = !d;
    if (!d) return;
    const kort = d.verwachtKwh != null ? t('thuis.tegel.vanPanelen', { kwh: getal(d.verwachtKwh) }) : d.regenkansPct != null ? t('thuis.tegel.regen', { pct: d.regenkansPct }) : '';
    const html = `<div class="kvol morgen">${weerIcoon(d.soort)}<b>${esc(t('thuis.weer.morgen'))}</b><span class="graden">${d.maxC == null ? '–' : `${getal(d.maxC, 0)}°`}${d.minC == null ? '' : `<small> / ${getal(d.minC, 0)}°</small>`}</span><span class="mini">${esc([d.regenkansPct != null ? t('thuis.weer.regen', { pct: d.regenkansPct }) : '', d.verwachtKwh != null ? t('thuis.weer.vanPanelen', { kwh: getal(d.verwachtKwh) }) : ''].filter(Boolean).join(', '))}</span></div>${tegel({ id: 'morgen', naam: t('thuis.weer.morgen'), waarde: `${d.maxC == null ? '–' : `${getal(d.maxC, 0)}°`}${d.minC == null ? '' : ` <small>/ ${getal(d.minC, 0)}°</small>`}`, zin: kort, beeld: `<span class="beeld" style="top: 14px">${weerIcoon(d.soort)}</span>` })}`;
    if (el.dataset.html !== html) {
      el.innerHTML = html;
      el.dataset.html = html;
    }
  });
}

/*
 * Het weer (besluit 105): de knop met de temperatuur opent vandaag en de vijf
 * dagen van Buienradar, met wat de panelen dan leveren. Dat rekent de dienst
 * uit met wat de panelen op heldere dagen haalden; de pagina zet het neer.
 */
const WOLK = '<path d="M10 25h15a6 6 0 0 0 .6-12A8 8 0 0 0 10.4 15 5 5 0 0 0 10 25z" fill="#B8C4CF"/>';
const WEER_ICOON = {
  zon: '<circle cx="18" cy="18" r="7" fill="#F7B548"/><g stroke="#F7B548" stroke-width="2.2" stroke-linecap="round"><path d="M18 4v3M18 29v3M4 18h3M29 18h3M8 8l2 2M26 26l2 2M8 28l2-2M26 10l2-2"/></g>',
  half: '<circle cx="13" cy="13" r="6" fill="#F7B548"/><g stroke="#F7B548" stroke-width="2" stroke-linecap="round"><path d="M13 3v2M3 13h2M6 6l1.5 1.5M20 6l-1.5 1.5"/></g><path d="M12 29h14a5.5 5.5 0 0 0 .5-11A7.5 7.5 0 0 0 12.4 20 4.5 4.5 0 0 0 12 29z" fill="#B8C4CF"/>',
  bewolkt: WOLK,
  regen: `${WOLK}<g stroke="#6FD3FF" stroke-width="2" stroke-linecap="round"><path d="M13 28l-1.5 4M19 28l-1.5 4M25 28l-1.5 4"/></g>`,
  onweer: `${WOLK}<path d="M19 26l-4 6h4l-2 4 6-7h-4l2-3z" fill="#F7B548"/>`,
  sneeuw: `${WOLK}<g fill="#EEF3F7"><circle cx="13" cy="30" r="1.6"/><circle cx="19" cy="32" r="1.6"/><circle cx="25" cy="30" r="1.6"/></g>`,
  mist: '<g stroke="#B8C4CF" stroke-width="2.2" stroke-linecap="round"><path d="M6 13h24M9 19h22M6 25h20"/></g>',
  // Een heldere nacht (besluit 128): een maan, met een wolk erbij als het half bewolkt is.
  nacht: '<path d="M22 7a10 10 0 1 0 8 15A9 9 0 0 1 22 7z" fill="#DDE6F0"/>',
  nachthalf: '<path d="M18 5a8 8 0 1 0 7 12A7 7 0 0 1 18 5z" fill="#DDE6F0"/><path d="M12 29h14a5.5 5.5 0 0 0 .5-11A7.5 7.5 0 0 0 12.4 20 4.5 4.5 0 0 0 12 29z" fill="#B8C4CF"/>',
};
const weerIcoon = (soort) => `<svg viewBox="0 0 36 36" aria-hidden="true">${WEER_ICOON[soort] ?? WEER_ICOON.bewolkt}</svg>`;
/** Een uur 's nachts: de maan in plaats van de zon. */
const uurIcoon = (u) => weerIcoon(u.nacht && u.soort === 'zon' ? 'nacht' : u.nacht && u.soort === 'half' ? 'nachthalf' : u.soort);
const UUR = opmaak({ hour: '2-digit', minute: '2-digit', hour12: false });

/** De buitentemperatuur: van de eigen sensor, of anders van de weerbron (besluit 128). */
const buitenNu = () => state?.explanation?.outdoorTemperatureC ?? weer?.vandaag?.buitenC ?? null;

function tekenWeerknop() {
  const buitenC = buitenNu();
  const icoon = weer?.vandaag?.soort ? weerIcoon(weer.vandaag.soort) : '';
  for (const knop of $$('[data-buiten]')) {
    const tel = knop.closest('#tel') != null;
    // Zonder temperatuur het weer in woorden, zoals "Zonnig".
    const tekst = buitenC == null ? (weer ? (weer.vandaag?.tekst ?? t('thuis.weer.kop')) : '') : tel ? `${getal(buitenC, 0)}°` : t('thuis.weer.buiten', { graden: getal(buitenC) });
    knop.innerHTML = `${icoon}${esc(tekst)}`;
    knop.hidden = !tekst;
    knop.disabled = weer == null;
    knop.setAttribute('aria-label', weer ? t('thuis.weer.knop', { tekst }) : tekst);
  }
  // Niet opnieuw opbouwen terwijl het open is: dan verspringt de focus.
  if (weer && $$('[data-weer]').every((b) => b.hidden)) tekenWeer();
}

/** Wat het blad nu toont: het weer, de batterijen (besluit 127), buiten, of je dag (besluit 435). */
let blad = 'weer';
/** Welk deel buiten open staat (besluit 206): `{ kamer, zone }`, `{ alles: true }`, of null. */
let buitenKeuze = null;

/**
 * De batterijen in huis (besluit 127): elk klein apparaat met een batterij, de
 * leegste eerst, met een tik naar zijn kamer. Telefoons, een thuisbatterij en
 * een auto staan er niet in; dat doet de dienst.
 */
function tekenBatterijen() {
  blad = 'batterij';
  const lijst = huisData?.batterijen ?? [];
  const rijen = lijst.map((b) => {
    const tag = b.kamerId ? 'a' : 'div';
    const href = b.kamerId ? ` href="kamer.html#${encodeURIComponent(b.kamerId)}"` : '';
    return `<${tag} class="accu${bijnaOp(b.pct, 'batterij', huisData) ? ' leeg' : ''}"${href}>
      <b>${esc(b.naam)}</b><span class="pct">${b.pct}%</span>
      <span>${esc(b.kamer ?? t('thuis.batterijen.geenKamer'))}</span>
      <i><b style="width: ${Math.max(2, Math.min(100, b.pct))}%"></b></i>
    </${tag}>`;
  }).join('');
  for (const el of $$('[data-weer]')) {
    el.setAttribute('aria-label', t('thuis.batterijen.kop'));
    el.innerHTML = `
      <div class="weerkop"><h2 class="kop-3">${esc(t('thuis.batterijen.kop'))}</h2><button class="sluit" type="button" aria-label="${esc(t('kz.sluit'))}">×</button></div>
      ${rijen || `<p class="mini">${esc(t('thuis.batterijen.geen'))}</p>`}
      <p class="mini voet">${esc(huisData?.drempels?.batterij === null ? t('thuis.batterijen.geenMelding') : t('thuis.batterijen.onder', { pct: huisData?.drempels?.batterij ?? 10 }))} <a href="functies.html#meldingen">${esc(t('thuis.batterijen.wanneer'))}</a> ${esc(t('thuis.batterijen.nietBij'))}</p>`;
    el.querySelector('.sluit').addEventListener('click', sluitWeer);
  }
}

const DAGNAAM = opmaak({ weekday: 'long', timeZone: 'UTC' });
const DATUM = opmaak({ day: 'numeric', month: 'short', timeZone: 'UTC' });

function tekenWeer() {
  const v = weer.vandaag;
  // Een huis zonder panelen krijgt alleen het weer, zonder balken.
  const metPanelen = v.heldereLuchtKwh != null;
  const schaal = Math.max(1, v.heldereLuchtKwh ?? 0, ...weer.dagen.map((d) => d.heldereLuchtKwh ?? 0));
  const balk = (kwh) => `<i><b style="width: ${Math.min(100, (kwh / schaal) * 100).toFixed(1)}%"></b></i>`;
  const vandaagKwh = v.verwachtKwh ?? v.opgewektKwh;
  const rijen = [
    `<div class="rij">
      <div class="dag">${esc(t('w.vandaag'))}<span>${esc(v.tekst ?? '')}</span></div>${weerIcoon(v.soort)}
      <div class="temp"><span>${buitenNu() == null ? '' : vet('thuis.weer.nu', { graden: getal(buitenNu()) })}</span><span>${v.zonkansPct == null ? '' : esc(t('thuis.weer.zon', { pct: v.zonkansPct }))}</span></div>
      ${metPanelen ? `<div class="opbrengst">${balk(vandaagKwh)}<span>${v.verwachtKwh != null ? `${getal(v.verwachtKwh)} kWh` : esc(t('thuis.weer.totNu', { kwh: getal(v.opgewektKwh) }))}</span></div>` : ''}
    </div>${urenStrook(v.uren ?? [])}`,
    ...weer.dagen.map((d, i) => {
      const datum = new Date(`${d.datum}T12:00:00Z`);
      const naam = i === 0 ? esc(t('thuis.weer.morgen')) : DAGNAAM.format(datum).replace(/^./, (c) => c.toUpperCase());
      return `<div class="rij">
        <div class="dag">${naam}<span>${DATUM.format(datum)}</span></div>${weerIcoon(d.soort)}
        <div class="temp"><span><b>${d.maxC == null ? '–' : `${getal(d.maxC, 0)}°`}</b> ${d.minC == null ? '' : `/ ${getal(d.minC, 0)}°`}</span><span>${d.regenkansPct == null ? '' : esc(t('thuis.weer.regen', { pct: d.regenkansPct }))}</span></div>
        ${metPanelen ? `<div class="opbrengst">${balk(d.verwachtKwh ?? 0)}<span>${d.verwachtKwh == null ? '' : `${getal(d.verwachtKwh)} kWh`}</span></div>` : ''}
      </div>`;
    }),
  ].join('');
  const g = weer.geleerd ?? { dagen: 0 };
  const geleerd = g.lijn ? ` ${t('thuis.weer.verband', { n: g.dagen })}` : g.dagen ? ` ${t('thuis.weer.bijgesteld', { n: g.dagen })}` : '';
  blad = 'weer';
  for (const blad of $$('[data-weer]')) {
    blad.setAttribute('aria-label', t('thuis.weer.kop'));
    blad.innerHTML = `
      <div class="weerkop"><h2 class="kop-3">${esc(t('thuis.weer.kop'))}</h2><button class="sluit" type="button" aria-label="${esc(t('kz.sluit'))}">×</button></div>
      ${rijen}
      <p class="mini voet">${esc(t(metPanelen ? 'thuis.weer.voet' : 'thuis.weer.voetZonder', { bron: weer.bron ?? 'Buienradar' }))}${esc(geleerd)}</p>`;
    blad.querySelector('.sluit').addEventListener('click', sluitWeer);
  }
}

/**
 * Het weer per uur, de komende 24 uur (besluit 128): een strook om opzij te
 * vegen, met de regenkans als die er toe doet.
 */
function urenStrook(uren) {
  if (!uren.length) return '';
  const cellen = uren.map((u, i) => `<div class="uur"><span>${esc(i === 0 ? t('w.nu2') : UUR.format(new Date(u.tMs)))}</span>${uurIcoon(u)}<b>${u.buitenC == null ? '–' : `${getal(u.buitenC, 0)}°`}</b><span class="kans">${u.regenkansPct != null && u.regenkansPct >= 30 ? `${u.regenkansPct}%` : ''}</span></div>`).join('');
  return `<div class="uren" role="list" aria-label="${esc(t('thuis.weer.perUur'))}">${cellen}</div>`;
}

/** Je dag, achter de klok (besluit 435): de datum, de zon en de kalender van twee weken. */
let dagKeuze = null;
function tekenDag() {
  blad = 'dag';
  const inhoud = dagblad.html(dagKeuze, zon);
  for (const el of $$('[data-weer]')) {
    // Niets veranderd: laten staan, dan verspringt de focus niet.
    if (el.dataset.dagInhoud === inhoud && el.querySelector('.db-onder')) continue;
    const had = el.contains(document.activeElement) ? document.activeElement.getAttribute('data-db-dag') : null;
    el.setAttribute('aria-label', t('dag.kop'));
    el.innerHTML = inhoud;
    el.dataset.dagInhoud = inhoud;
    el.querySelector('.sluit').addEventListener('click', sluitWeer);
    if (had) el.querySelector(`[data-db-dag="${had}"]`)?.focus();
  }
}
document.addEventListener('click', (e) => {
  const dag = e.target.closest('[data-db-dag]');
  if (dag) {
    dagKeuze = Number(dag.dataset.dbDag);
    return tekenDag();
  }
  const knop = e.target.closest('[data-klokdag]');
  if (!knop || eigen.bewerkt) return;
  dagKeuze = null;
  openWeer(knop, 'dag');
  // Vers van Te doen: een afspraak van net staat er dan ook in.
  void window.tedoen?.laad().then(() => {
    if (blad === 'dag' && $$('[data-weer]').some((x) => !x.hidden)) tekenDag();
  });
});

function openWeer(knop, soort = 'weer') {
  const blad = document.getElementById(knop.getAttribute('aria-controls'));
  if (!blad || (soort === 'weer' && !weer)) return;
  // Nog eens op de knop: weer dicht.
  if (!blad.hidden) {
    sluitWeer();
    return;
  }
  if (soort === 'batterij') tekenBatterijen();
  else if (soort === 'dag') tekenDag();
  else tekenWeer();
  blad.hidden = false;
  if (blad.id === 'weer-tel') document.querySelector('[data-weer-achter]').hidden = false;
  knop.setAttribute('aria-expanded', 'true');
  blad.querySelector('.sluit')?.focus();
}

function sluitWeer() {
  $$('[data-weer], [data-weer-achter]').forEach((el) => (el.hidden = true));
  $$('[data-buiten], [data-klokdag]').forEach((k) => k.setAttribute('aria-expanded', 'false'));
  // Het deel buiten licht niet meer op.
  if (buitenKeuze) {
    buitenKeuze = null;
    teken();
  }
}

/** Het blad van buiten (besluit 206), op de plek van het weer: op de wand naast het huis, op de telefoon onderin. */
function tekenBuiten() {
  const inhoud = buitenBlad.html(buitenKeuze, huisData);
  if (inhoud == null) return void sluitWeer();
  for (const el of $$('[data-weer]')) {
    el.setAttribute('aria-label', t('buiten.alles'));
    el.innerHTML = inhoud;
    el.querySelector('.sluit').addEventListener('click', sluitWeer);
  }
}
function openBuiten(keuze) {
  const blad0 = document.getElementById(app.telStand() ? 'weer-tel' : 'weer-wand');
  blad = 'buiten';
  buitenKeuze = keuze;
  tekenBuiten();
  if (!buitenKeuze) return;
  blad0.hidden = false;
  if (blad0.id === 'weer-tel') document.querySelector('[data-weer-achter]').hidden = false;
  teken();
}

/* -------------------------------------------------------------- starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);

/*
 * Bovenin op de telefoon altijd één regel: met grote letters
 * schoof de laatste knop naar een tweede regel. Past het niet, dan wordt de klok
 * kleiner (tot drie vijfde). De knoppen houden hun maat.
 */
function pasKopregel() {
  const regel = document.querySelector('#tel .kopregel');
  if (!regel || !app.telStand()) return;
  const tijd = regel.querySelector('.tijd');
  if (!tijd) return;
  tijd.style.fontSize = '';
  // Wat je ziet moet passen. De onzichtbare tikrand van de knoppen (44 px) en het getal op de bel steken er altijd buiten.
  const past = () => {
    const rechts = regel.getBoundingClientRect().right + 1;
    return [...regel.querySelectorAll(':scope > *, .kloklinks > *')].every((x) => !x.getClientRects().length || x.getBoundingClientRect().right <= rechts);
  };
  const groot = parseFloat(getComputedStyle(tijd).fontSize);
  for (let px = groot; !past() && px > groot * 0.6; ) {
    px -= 2;
    tijd.style.fontSize = `${px}px`;
  }
}
if ('ResizeObserver' in window) {
  // De breedte van het scherm, de tijd (10:00 is breder dan 9:59) of het weer verandert: opnieuw passen. Passen geeft dezelfde maat, dus geen lus.
  let bezig = false;
  const kijk = new ResizeObserver(() => {
    if (bezig) return;
    bezig = true;
    pasKopregel();
    requestAnimationFrame(() => (bezig = false));
  });
  for (const el of document.querySelectorAll('#tel .kopregel, #tel .kopregel .tijd, #tel .kopregel .weerknop')) kijk.observe(el);
}
document.fonts?.ready.then(pasKopregel);
// Een andere weergave (besluit 164): opnieuw tekenen, met of zonder getallen op het huis.
addEventListener('weergave', teken);
addEventListener('sc-kleuren', teken);
// Weet de pagina pas na het laden of het huis panelen en een meter heeft (besluit 196): de gegevens erbij en opnieuw.
addEventListener('huissoort', () => void kaartGegevens().then(teken));
// De wand als niemand kijkt (besluit 164): het huis, de stand en het weer van deze pagina.
niemand.bij({ model: () => (state && huisData ? huisModel() : null), state: () => state, huis: () => huisData, weer: () => weer, zon: () => zon });
// Na een keuze of een tik op een favoriet: opnieuw tekenen, en zo nodig het huis opnieuw lezen.
eigen.bij(async (huisOok) => {
  if (huisOok) {
    try {
      huisData = await haal('api/huis');
    } catch {
      // De volgende keer.
    }
  }
  // Net een kaart erbij gezet: meteen zijn gegevens, niet pas over een minuut.
  await kaartGegevens();
  teken();
});

app.start('thuis');
$$('[data-buiten]').forEach((k) => k.addEventListener('click', () => openWeer(k)));

/*
 * De stand van het huis (besluit 167): een tik op "Automatisch" zegt welke
 * standen er zijn, wat ze doen, en wat er nu geldt. Kiezen komt in stap B: de
 * stand stuurt nu via Home Assistant de verwarming, en daar schrijft Smart
 * Climate niet aan.
 */
const STANDEN = ['automatisch', 'voorverwarmen', 'dag', 'nacht', 'afwezig', 'vakantie', 'handmatig'];
/** Wat een stand doet; bij Automatisch met de uren van de dagdelen, als die er zijn. */
const standUitleg = (id, d) => (id === 'automatisch' && d ? t('thuis.standUitleg.automatischUren', { voorverwarmen: app.klokUur(d.voorverwarmen), dag: app.klokUur(d.dag), nacht: app.klokUur(d.nacht) }) : t(`thuis.standUitleg.${id}`));
let dagdelen = null;

/** Iconen bij wat er meespeelt (besluit 286). */
const STAND_IK = {
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.2-2.3L4 14.5a1.5 1.5 0 0 1 2.4-1.8L8 14"/>',
  bijspringen: '<rect x="3" y="5" width="18" height="8" rx="2"/><path d="M7 17c0 1.5 1 2 1 3M12 17c0 1.5 1 2 1 3M17 17c0 1.5 1 2 1 3"/>',
  licht: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  afwezig: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M15 15h-6"/>',
  vakantie: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
};
const STAND_DEEL_KLEUR = { nacht: 'var(--violet)', voorverwarmen: 'var(--zon)', dag: 'var(--ijs)' };

/**
 * Het linkerdeel van het blad (besluit 286): de stand van nu met de dag als
 * balk, en wat er meespeelt. Alles kant-en-klaar uit de dienst (stand-nu.ts).
 */
function standNuHtml(st) {
  const kleur = st.soort ? STAND_KLEUR[st.soort] : 'rgb(var(--wit) / 0.35)';
  const pct = (u) => `${(u / 24) * 100}%`;
  const b = st.balk;
  let delen;
  if (b.plat) delen = `<div class="sb-deel plat" style="left: 0; width: 100%; --k: ${kleur}"><b>${esc(b.plat.naam)}</b>${b.plat.temp ? `<span>${esc(b.plat.temp)}</span>` : ''}</div>`;
  else {
    // Een naam alleen waar hij past: niet in een dagdeel korter dan vier uur.
    delen = b.delen.map((d) => `<div class="sb-deel" style="left: ${pct(d.van)}; width: ${pct(d.tot - d.van)}; --k: ${STAND_DEEL_KLEUR[d.stand]}"${d.tot - d.van < 4 ? ` title="${esc(`${d.naam} ${d.temp}`)}"` : ''}>${d.tot - d.van >= 4 ? `<b>${esc(d.naam)}</b><span>${esc(d.temp)}</span>` : ''}</div>`).join('');
    // Er brandt nog licht: de dag loopt gestreept door, van het begin van de nacht tot nu.
    const nachtVan = b.delen.find((d) => d.stand === 'nacht' && d.van > 12)?.van ?? null;
    if (b.verlengdTot != null && nachtVan != null) delen += `<div class="sb-deel verlengd" style="left: ${pct(nachtVan)}; width: ${pct(Math.max(0, b.verlengdTot - nachtVan))}; --k: var(--ijs)"></div>`;
  }
  const uren = [0, 6, 12, 18, 24].map((u) => `<i style="left: ${pct(u)}">${String(u).padStart(2, '0')}:00</i>`).join('');
  const balk = `<div class="sb-balk"><div class="sb-delen">${delen}</div><div class="sb-nu" style="left: ${pct(b.nu)}"><em>${esc(t('w.nu'))}</em></div><div class="sb-uren">${uren}</div></div><p class="sb-bij">${esc(b.uitleg)}</p>`;
  // Met de hand (besluit 367): de weg naar het apparaat, en terug naar automatisch.
  const doen = (m) => (m.id ? `<span class="sb-doen"><a href="apparaten.html#klimaat-${encodeURIComponent(m.id)}">${esc(t('thuis.modus.naarApparaat'))}</a>${m.terug ? `<button type="button" class="knop knop-klein" data-stand-terug="${esc(m.id)}">${esc(t('thuis.modus.terugAuto'))}</button>` : ''}</span>` : '');
  const mee = st.meldingen.map((m) => `<div class="sb-mee" style="--k: ${STAND_KLEUR[m.soort]}"><span class="ik"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${STAND_IK[m.soort]}</svg></span><span><b>${esc(m.wat)}</b><small>${esc(m.hoe)}</small>${doen(m)}</span><span class="waarde">${esc(m.waarde)}</span></div>`).join('');
  return `<div class="sb-held"><span class="standstip" style="--k: ${kleur}"></span><b>${esc(st.naam)}</b><span>${esc(st.onder)}</span></div>
    ${balk}
    ${mee ? `<h3>${esc(t('thuis.modus.mee'))}</h3>${mee}` : ''}
    ${st.noot ? `<p class="sb-noot">${esc(st.noot)}</p>` : ''}`;
}

async function openModus() {
  const el = document.querySelector('[data-kiesblad]');
  if (!el || !state) return;
  if (!dagdelen) dagdelen = (await haal('api/comfort').catch(() => null))?.dagdelen ?? null;
  const e = state.explanation ?? {};
  const auto = e.modeSource === 'schedule';
  const nu = auto ? 'automatisch' : e.mode;
  const naam = (id) => (STANDEN.includes(id) ? t(`thuis.stand.${id}`) : id);
  // Wat er nu geldt, en wanneer de klok de stand verandert.
  const uur = new Date().getHours() + new Date().getMinutes() / 60;
  const volgende = dagdelen && auto ? [['voorverwarmen', dagdelen.voorverwarmen], ['dag', dagdelen.dag], ['nacht', dagdelen.nacht]].sort((a, b) => ((a[1] - uur + 24) % 24 || 24) - ((b[1] - uur + 24) % 24 || 24))[0] : null;
  const zin = auto
    ? `${vet('thuis.modus.nuAuto', { stand: naam(e.mode) })}${volgende && e.mode !== 'afwezig' ? ` ${esc(t('thuis.modus.om', { uur: app.klokUur(volgende[1]), stand: naam(volgende[0]).toLowerCase() }))}` : ''}`
    : vet('thuis.modus.nuHA', { stand: naam(e.mode) });
  el.dataset.blad = 'modus';
  el.setAttribute('aria-label', t('thuis.modus.kop'));
  const kop = `<div class="bladkop"><h2 class="kop-2">${esc(t('thuis.modus.kop'))}</h2><button type="button" class="knop knop-licht" data-blad-dicht>${esc(t('algemeen.klaar'))}</button></div>`;
  const lijst = STANDEN.map((id) => `<div class="modusrij${id === nu ? ' nu' : ''}" ${id === nu ? 'aria-current="true"' : ''}><b>${esc(naam(id))}${id === nu ? `<span class="mini"> · ${esc(t('w.nu'))}</span>` : ''}</b><span>${esc(standUitleg(id, dagdelen))}</span></div>`).join('');
  const nogNiet = `<p class="mini geen-marge boven-12">${esc(t('thuis.modus.nogNiet'))}</p>`;
  const st = state.bewoner?.stand;
  el.classList.toggle('standblad', !!st);
  el.innerHTML = st
    ? `${kop}<div class="sb-kolommen"><div>${standNuHtml(st)}</div><div><h3>${esc(t('thuis.modus.standen'))}</h3>${lijst}${nogNiet}</div></div>`
    : `${kop}<p class="klein geen-marge onder-4">${zin}</p>${lijst}${nogNiet}`;
  document.querySelector('[data-kies-achter]').hidden = false;
  el.hidden = false;
  el.querySelector('button')?.focus();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-modus]') && !eigen.bewerkt) void openModus();
});
// Terug naar automatisch (besluit 367): ook wat iemand aan het apparaat zelf bijstelde.
document.addEventListener('click', async (e) => {
  const k = /** @type {HTMLButtonElement | null} */ (e.target.closest('[data-stand-terug]'));
  if (!k) return;
  k.disabled = true;
  const res = await app.deur('api/hand', { id: k.dataset.standTerug, terug: true }).catch(() => null);
  if (!res?.ok) {
    k.disabled = false;
    return;
  }
  await laadAlles();
  if (document.querySelector('[data-kiesblad]')?.dataset.blad === 'modus') void openModus();
});

/* --------------------------------------- wat SunArc doet (besluit 313) */

/** Sinds wanneer SunArc meekijkt: pas opgehaald als het blad opent. `undefined` is nog niet gevraagd. */
let doetSinds;
/** Wat er per kamer nog nodig is om hem te laten regelen (api/regelt), of null: niet opgehaald, of niet voor deze kijker. */
let doetRegelt = null;
/** Boven dit aantal kamers staan alleen de kamers die anders zijn in het blad, zodat de wand niet schuift. */
const DOET_MAX_KAMERS = 7;
/** Boven dit aantal staan nu en zou op de wand naast elkaar. */
const DOET_RUIM = 3;

/** Wat er aan een punt van Automatisch regelen nog te doen is, in een paar woorden. */
function doetMist(p) {
  if (p.id === 'gemeten') return t('thuis.doet.mist.meten', { n: Math.max(14 - p.dagen, 7 - p.gewerkt, 1) });
  if (p.id === 'doel') return t(p.haaltC == null ? 'thuis.doet.mist.haalt' : 'thuis.doet.mist.doel');
  if (p.id === 'vangnet') return t(p.kan ? 'thuis.doet.mist.vangnet' : 'thuis.doet.mist.link');
  return t(p.id === 'vermogen' ? 'thuis.doet.mist.vermogen' : 'thuis.doet.mist.terugweg');
}

/**
 * Het blad Wat SunArc doet (besluit 455): Automatisch regelen voorop, met per kamer wat er nu in huis gebeurt, wat
 * SunArc zou doen en wat er nog nodig is om het te laten regelen. Een tik op een kamer gaat naar die kamer bij Klimaat ›
 * Automatisch regelen. Daarnaast de apparaten op zon. Geen teller van winterdagen (besluit 312).
 */
function tekenDoetBlad() {
  const el = document.querySelector('[data-kiesblad]');
  const d = state?.bewoner?.doet;
  if (!el || !d) return;
  const temp = (k) => (k.temperatureC == null ? '' : `<small>${esc(getal(k.temperatureC, 1))}°</small>`);
  // Veel kamers: alleen wat anders is of niet meetelt, en de rest als één regel.
  const veel = d.kamers.length > DOET_MAX_KAMERS;
  const lijst = veel ? d.kamers.filter((k) => k.gelijk !== true) : d.kamers;
  const rest = veel ? d.kamers.length - lijst.length : 0;
  const rij = (k) => {
    const r = doetRegelt?.kamers.find((x) => x.id === k.zoneId);
    const regels = `<span class="dt-regels"><span>${esc(t('thuis.doet.inHuis'))}</span><span class="dt-echt">${esc(k.echt)}</span><span>${esc(t('thuis.doet.zou'))}</span><span class="dt-zou">${esc(k.zou)}</span></span>`;
    const naam = `<span class="dt-naam"><b>${esc(k.naam)}</b>${temp(k)}</span>`;
    // Een zone die met haar kamer meedoet staat ingesprongen onder die kamer (besluit 377); die schakelt niet apart.
    if (!r) return `<div class="dt-kamer${k.deelVan ? ' dt-deel' : ''}">${naam}${regels}</div>`;
    const mist = (r.punten ?? []).filter((p) => !p.goed).map(doetMist);
    const nog = r.klaar ? t('regelt.klaar') : mist.length ? t('thuis.doet.nogNodig', { wat: mist.join(', ') }) : t('regelt.kijkt');
    return `<a class="dt-kamer" href="comfort.html?regel=${encodeURIComponent(r.id)}#regelt">${naam}<span class="kr-schuif${r.klaar ? '' : ' is-dicht'}" aria-hidden="true"><i></i></span>${regels}<span class="dt-nog${r.klaar ? ' is-klaar' : ''}"><span>${esc(nog)}</span><span aria-hidden="true">›</span></span></a>`;
  };
  const regelen = `<section class="ar"><div class="ar-kop"><span class="ar-ik">${iconen.svg('schild')}</span><b>${esc(t('regelt.titel'))}</b><small>${esc(t('thuis.doet.uit'))}</small></div>
      <div class="dt-kamers${d.kamers.length > DOET_RUIM ? ' dt-krap' : ''}">${lijst.map(rij).join('')}</div>${rest > 0 ? `<p class="dt-bij">${esc(t('thuis.doet.rest', { n: rest }))}</p>` : ''}
      ${doetRegelt?.kamers.length ? `<a class="knop dt-groot" href="comfort.html#regelt">${esc(t('thuis.doet.naarRegelen'))}</a>` : ''}</section>`;
  // Wat op zon gaat: de boiler, de stekkers en het witgoed, met hun stand van nu.
  const opZon = [...(state.bewoner.warmtebuffers ?? []), ...(state.bewoner.uitstelbaar ?? [])];
  const verdelen = zonVerdelen.data?.lijst?.length ? `<a class="dt-link" href="energie.html#zon">${esc(t('zv.titel'))} ›</a>` : '';
  const zon = opZon.length || verdelen ? `<div class="dt-deelkop"><h3>${esc(t('thuis.doet.zelf'))}</h3>${verdelen}</div>${opZon.map((x) => `<div class="dt-wel"><b>${esc(x.naam)}</b><span class="dt-waarde">${esc(x.kop)}</span></div>`).join('')}` : '';
  const sinds = doetSinds ? `${esc(t('thuis.doet.sinds', { datum: doetSinds }))} ` : '';
  el.innerHTML = `<div class="bladkop"><h2 class="kop-2">${esc(t('thuis.doet.kop'))}</h2><button type="button" class="knop knop-licht" data-blad-dicht>${esc(t('algemeen.klaar'))}</button></div>
    <div class="sb-kolommen"><div>${regelen}</div><div>${zon}<p class="dt-onder">${sinds}<a class="dt-link" href="vandaag.html">${esc(t('thuis.doet.naarVandaag'))} ›</a></p></div></div>`;
}

async function openDoet() {
  const el = document.querySelector('[data-kiesblad]');
  if (!el || !state?.bewoner?.doet) return;
  el.dataset.blad = 'doet';
  el.classList.remove('standblad');
  el.setAttribute('aria-label', t('thuis.doet.kop'));
  tekenDoetBlad();
  document.querySelector('[data-kies-achter]').hidden = false;
  el.hidden = false;
  el.querySelector('button')?.focus();
  const opnieuw = () => {
    if (!el.hidden && el.dataset.blad === 'doet') tekenDoetBlad();
  };
  // Elke keer vers: een punt kan net gehaald zijn. Wie niet mag kiezen, krijgt niets, en ziet alleen wat SunArc zou doen.
  void haal('api/regelt').catch(() => null).then((r) => {
    doetRegelt = r;
    opnieuw();
  });
  if (doetSinds !== undefined) return;
  // Sinds wanneer SunArc meekijkt, komt uit de terugblik: pas ophalen als iemand het blad opent.
  doetSinds = null;
  const terug = await haal('api/divergence').catch(() => null);
  const van = terug?.dataset?.vanMs ?? terug?.vanMs;
  if (van) doetSinds = taal.datum(van, { day: 'numeric', month: 'long' });
  if (doetSinds) opnieuw();
}
document.addEventListener('click', (e) => {
  const strook = e.target.closest('[data-doet]');
  if (!strook || eigen.bewerkt) return;
  if (strook.dataset.naar) location.href = strook.dataset.naar;
  else void openDoet();
});

document.querySelector('[data-weer-achter]').addEventListener('click', sluitWeer);
// Het weer van morgen opent het weer, behalve tijdens het aanpassen.
document.addEventListener('click', (e) => {
  const kaart = e.target.closest('[data-morgen]');
  if (kaart && !eigen.bewerkt) openWeer(document.querySelector(`${app.zicht()} [data-buiten]`));
});
// Tikken naast het blad sluit het ook, net als Escape.
document.addEventListener('pointerdown', (e) => {
  const open = $$('[data-weer]').some((b) => !b.hidden);
  // Een tik op een ander deel buiten opent dat deel, dus niet eerst dicht.
  if (open && !e.target.closest('[data-weer], [data-buiten], [data-klokdag], .podium .sc-tik')) sluitWeer();
});
// Op de telefoon: het blad naar beneden vegen.
const telBlad = document.getElementById('weer-tel');
let veegVan = null;
telBlad.addEventListener('touchstart', (e) => (veegVan = telBlad.scrollTop <= 0 ? e.touches[0].clientY : null), { passive: true });
telBlad.addEventListener('touchmove', (e) => {
  if (veegVan == null) return;
  const dy = Math.max(0, e.touches[0].clientY - veegVan);
  telBlad.style.transform = `translateY(${dy}px)`;
}, { passive: true });
telBlad.addEventListener('touchend', (e) => {
  const dy = veegVan == null ? 0 : e.changedTouches[0].clientY - veegVan;
  telBlad.style.transform = '';
  veegVan = null;
  if (dy > 70) sluitWeer();
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  sluitWeer();
});
// De rondleiding (besluit 139): de eerste keer vanzelf (rondleiding.js), daarna achter het vraagteken.
$$('[data-uitleg]').forEach((b) => b.addEventListener('click', () => rondleiding.start()));
// Een tik op een kamer in het huis opent die kamer.
// Een deel buiten opent zijn blad, en je blijft op Thuis (besluit 206).
const openKamer = (e) => {
  const k = e.target.closest('[data-kamer]');
  if (!k) return;
  if (buitenBlad.isBuiten(huisData, k.dataset.kamer)) openBuiten({ kamer: k.dataset.kamer, zone: k.dataset.zone ?? null });
  else location.href = `kamer.html#${encodeURIComponent(k.dataset.kamer)}`;
};
// In het blad: een lamp, een zone of een deel schakelen, of een ander deel openen.
document.addEventListener('click', async (e) => {
  const knop = e.target.closest('[data-weer] [data-bb-open], [data-weer] [data-bb-lamp], [data-weer] [data-bb-zone], [data-weer] [data-bb-kamer], [data-weer] [data-bb-buiten]');
  if (!knop || blad !== 'buiten') return;
  const uit = await buitenBlad.tik(
    knop,
    huisData,
    async () => {
      try {
        huisData = await haal('api/huis');
      } catch {
        // De volgende keer.
      }
      teken();
    },
    () => {
      tekenBuiten();
      teken();
    },
  );
  if (uit && uit !== true) openBuiten(uit);
});
for (const podium of [document.getElementById('podium-wand'), document.getElementById('podium-tel')]) {
  podium.addEventListener('click', openKamer);
  podium.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openKamer(e)));
}
void laadAlles();
setInterval(() => void laadAlles(), 60_000);
// In het voorbeeldhuis verschuift de klok (besluit 237): dan meteen vers.
addEventListener('voorbeeldklok', () => void laadAlles());
// Beweging en lampen in het huis en wie er thuis is: live, zodra
// de dienst zegt dat er iets veranderde.
app.bijVerandering('huis', async () => {
  huisData = await haal('api/huis');
  teken();
});
app.bijVerandering('bewoners', async () => {
  bewoners = await haal('api/bewoners');
  teken();
});
app.live((nieuw) => {
  state = nieuw;
  teken();
});

/* De zon op je daken (besluit 254, stap 5): een tik op de panelen geeft per vlak wat het nu levert. */
function openDaken() {
  const d = aansluiting?.daken;
  if (!d?.vlakken?.length) return;
  document.querySelector('[data-dakblad]')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="dk-bladachter" data-dakblad><section class="glas dk-blad" role="dialog" aria-modal="true" aria-label="${app.esc(t('daken.nu.kop'))}">${dakvlakken.nuBlad(d)}</section></div>`);
  document.querySelector('[data-dakblad-sluit]')?.focus();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-tik="daken"]')) return void openDaken();
  // Stroom nu (idee 135): bij de zon, het huis, het net of de accu.
  const stroom = e.target.closest('[data-tik^="stroom:"]');
  if (stroom) return void stroomblad.openen(stroom.dataset.tik.slice(7));
  // De laadpaal (issue 164): het blad met wat hij nu doet.
  if (e.target.closest('[data-tik="laadpaal"]') && paalNu) return void paalblad.openen(paalNu);
  const blad = document.querySelector('[data-dakblad]');
  if (blad && (e.target.closest('[data-dakblad-sluit]') || e.target === blad)) blad.remove();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelector('[data-dakblad]')?.remove();
  const stroom = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-tik^="stroom:"]');
  if (stroom) {
    e.preventDefault();
    stroomblad.openen(stroom.dataset.tik.slice(7));
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-tik="laadpaal"]') && paalNu) {
    e.preventDefault();
    paalblad.openen(paalNu);
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-tik="daken"]')) {
    e.preventDefault();
    openDaken();
  }
});
