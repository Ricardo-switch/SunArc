/*
 * Vandaag, de mengvorm (besluit 405; schets Wand-Vandaag-Samen). De kamers als
 * warmtelinten van vandaag 06:00 tot morgen 09:00: de kleur is de
 * temperatuur, links van nu gemeten, rechts wat het thermisch model verwacht
 * als SunArc zou doen wat het comfort vraagt. Een tijdschuif loopt erover;
 * Gisteren, Vandaag en Morgen bovenaan zetten hem op zijn plek. Rechts een
 * klein huis in doorsnede met elke kamer in zijn kleur, en het verhaal van de
 * gekozen kamer: hoe hij warmte vasthoudt, wat er verwarmt, en wat er komt.
 *
 * Wat er gebeurde komt uit het logboek (api/vandaag, besluit 71), wat er komt
 * uit api/vooruit. Zolang SunArc meekijkt, zegt de tab "zou".
 */
'use strict';

const { $$, nl, esc, klokVan, haal } = app;
const { t } = taal;

const UUR = 3_600_000;
const KWARTIER = 900_000;

let state = null;
/** Regelt SunArc deze kamer zelf (besluit 451)? Dan is het plan geen "zou" meer. */
const regeltHier = (id) => (state?.bewoner?.regelt ?? []).includes(id);
let huisData = null;
let zon = null;
let weer = null;
let thermisch = null;
let vooruit = null;
const dagen = { vandaag: null, gisteren: null };
/** Wordt een dag nog opgehaald? Dan weet de pagina nog niet of er iets gebeurde. */
const bezig = { vandaag: true, gisteren: false };
let dag = 'vandaag';
/** Waar de schuif staat, in ms; null volgt de klok. */
let gekozenT = null;
/** De gekozen kamer: een zone-id, of null voor de eerste. */
let gekozenKamer = null;

async function laadAlles() {
  const [s, h, z, w, v, th, vo] = await Promise.allSettled([haal('api/state'), haal('api/huis'), haal('api/zon'), haal('api/weer'), haal('api/vandaag'), haal('api/thermisch'), haal('api/vooruit')]);
  if (s.status === 'fulfilled') state = s.value;
  if (h.status === 'fulfilled') huisData = h.value;
  if (z.status === 'fulfilled') zon = z.value;
  if (w.status === 'fulfilled') weer = w.value;
  if (th.status === 'fulfilled') thermisch = th.value;
  if (vo.status === 'fulfilled') vooruit = vo.value;
  if (v.status === 'fulfilled') {
    dagen.vandaag = v.value;
    // Na middernacht is gisteren een andere dag.
    if (gisterenBij != null && gisterenBij !== v.value.vanMs) dagen.gisteren = null;
    gisterenBij = dagen.gisteren ? v.value.vanMs : null;
  }
  bezig.vandaag = false;
  if ((dag === 'gisteren' || isNacht()) && !dagen.gisteren) void laadGisteren().then(teken);
  teken();
}

/** Voor 06:00 begint het venster van vandaag nog niet: dan toont Vandaag de laatste zes uur, met de metingen van gisteren. */
const isNacht = () => dagen.vandaag != null && Date.now() < dagen.vandaag.vanMs + 6 * UUR;

/** Bij welke dag van vandaag `dagen.gisteren` hoort (het begin ervan), of null als dat nog niet bekend is. */
let gisterenBij = null;
/** Het verzoek dat loopt: nog eens tikken vraagt het niet nog eens. */
let gisterenVraag = null;
function laadGisteren() {
  if (dagen.gisteren) return Promise.resolve();
  bezig.gisteren = true;
  gisterenVraag ??= (async () => {
    const bij = dagen.vandaag?.vanMs ?? null;
    try {
      dagen.gisteren = await haal('api/vandaag?dag=gisteren');
      gisterenBij = bij;
    } catch {
      // Dan zegt de pagina dat er niets is, en vraagt hij het bij het verversen opnieuw.
    }
    bezig.gisteren = false;
    gisterenVraag = null;
  })();
  return gisterenVraag;
}

/* ------------------------------------------------------------ namen */

const kamers = () => (huisData?.etages ?? []).flatMap((e) => e.ruimtes ?? []);

/** Het apparaat bij een actuator of id, zoals het huis het noemt. */
function apparaatVan(id) {
  for (const r of kamers()) for (const d of r.apparaten ?? []) if (d.actuatorId === id || d.id === id) return d;
  return null;
}

function naamVan(actuatorId) {
  return apparaatVan(actuatorId)?.naam ?? String(actuatorId).replace(/^ac-/, `${t('vandaag.airco')} `).replace(/[-_]+/g, ' ');
}
const hoofd = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/*
 * Vandaag noemt wat er verwarmt of koelt, niet hoe het apparaat in Home Assistant heet (besluit 444): een
 * thermostaat heet vaak net als zijn kamer, en dan stond er "zonder woonkamer". Null als het geen klimaat is.
 */
const SOORTEN = new Set(['cv', 'warmtepomp', 'hybride', 'stadsverwarming', 'elektrisch']);
function soortVan(id) {
  const d = apparaatVan(id);
  if (d?.soort !== 'klimaat') return null;
  const cv = huisData?.cv;
  if (cv?.ketel?.includes(d.actuatorId) && SOORTEN.has(cv.soort)) return t(`vandaag.soort.${cv.soort}`);
  return t(d.klimaat?.kanKoelen ? 'vandaag.soort.airco' : 'vandaag.deVerwarming');
}
/** De soort, en anders de naam: een wasmachine blijft een wasmachine. */
const soortOfNaam = (id, naam) => soortVan(id) ?? naam;
/** Van welke kamer een moment is, als er meer van deze soort in huis zijn: "Zolder: ". */
function kamerVoor(id) {
  const soort = soortVan(id);
  if (!soort) return '';
  const ids = new Set(kamers().flatMap((r) => (r.apparaten ?? []).filter((d) => d.actuatorId && soortVan(d.id) === soort).map((d) => d.actuatorId)));
  const kamer = ids.size > 1 ? kamers().find((r) => (r.apparaten ?? []).some((d) => d.actuatorId === id || d.id === id)) : null;
  return kamer ? `${kamer.naam}: ` : '';
}
/** Een kop met de soort vooraan: "Zolder: airco ging uit", of "Airco ging uit" als er één is. */
const metKamer = (id, zin) => {
  const voor = kamerVoor(id);
  return voor ? voor + zin : hoofd(zin);
};

/** De regelzone van een kamer: zijn eigen, of die waar hij aan meedoet. */
const zoneVanKamer = (r) => r.zoneId ?? r.meedoenMet?.zoneId ?? null;

/** In welke regelzone een apparaat staat, of null. */
function zoneVanApparaat(id) {
  for (const r of kamers()) if ((r.apparaten ?? []).some((d) => d.actuatorId === id || d.id === id)) return zoneVanKamer(r);
  return null;
}

/** Een kamer met alleen een meter, zonder regelzone (besluit 406), heet bij de dienst `kamer:` + zijn id. */
const KAMER = 'kamer:';
/** De kamer in het huis bij zo'n id. */
const meterKamer = (id) => (String(id).startsWith(KAMER) ? kamers().find((r) => r.id === String(id).slice(KAMER.length)) ?? null : null);
/** Waar een kamer op Vandaag bij hoort: zijn regelzone, of hijzelf als hij alleen een meter heeft. */
const lintVanKamer = (r) => zoneVanKamer(r) ?? KAMER + r.id;

/** De naam van een zone zoals Vandaag hem noemt: die van de kamer in het huis. */
const zoneNaam = (id, anders) => meterKamer(id)?.naam ?? dagen.vandaag?.zones?.find((z) => z.zoneId === id)?.naam ?? anders;

/*
 * Twee kleuren onder de linten, verder niets: wit is wat er gebeurde of gewoonlijk gebeurt, violet is wat SunArc
 * zou doen. De temperatuur heeft de kleuren van de linten; de regel eronder legt het uit.
 */
const WIT = 'rgba(238, 243, 247, 0.85)';
const VIOLET = '#B7B0FF';
/** Verwarmen zoals gewoonlijk, dat SunArc niet stuurt (besluit 406): wit, zachter, want het komt nog. */
const GEWOONLIJK = 'rgba(238, 243, 247, 0.45)';
const GRIJS = '#B8C4CF';

/**
 * Waar een zone in het huis staat: de etage van beneden af. De etages staan
 * in het huis van boven naar beneden; een zone zonder kamer komt achteraan.
 */
function etageVan(zoneId) {
  const etages = huisData?.etages ?? [];
  const i = etages.findIndex((e) => (e.ruimtes ?? []).some((r) => r.zoneId === zoneId || KAMER + r.id === zoneId));
  return i < 0 ? 99 : etages.length - 1 - i;
}

/** Een kamer bij zijn naam met lidwoord, voor in een zin. */
const kamerZin = (naam) => app.metLidwoord(naam);

/* ------------------------------------------------------- de momenten */

/** Wat een apparaat ging doen, op de actie in de opdracht van de dienst (besluit 185: niet op de woorden, die per taal verschillen). */
const DOET = new Set(['koelen', 'verwarmen', 'uit', 'geparkeerd', 'drogen', 'ventileren']);
const ACTIE = { cool: 'koelen', heat: 'verwarmen', off: 'uit', standby: 'geparkeerd' };
const KLEUR = { koelen: 'var(--ijs)', verwarmen: 'var(--gloed)', uit: 'var(--mint)', geparkeerd: 'var(--zon)' };

/**
 * Deed het apparaat echt wat SunArc besloot? Zolang SunArc
 * meekijkt, regelt de oude regeling; dan zegt de tijdlijn alleen "ging
 * verwarmen" als het apparaat rond dat moment ook echt verwarmde (de lijnen
 * van "huidig", sinds 1 november uit wat het apparaat zelf zegt). Onbekend
 * apparaat: dan geen oordeel.
 */
function echtGedaan(r, id, actie, tMs) {
  const a = (r?.apparaten ?? []).find((x) => x.actuatorId === id);
  if (!a || !actie) return true;
  const echt = (a.huidig ?? []).filter((s) => s.vanMs <= tMs + 10 * 60_000 && s.totMs >= tMs - 5 * 60_000);
  if (actie === 'uit' || actie === 'geparkeerd') return !(a.huidig ?? []).some((s) => s.vanMs <= tMs + 3 * 60_000 && s.totMs >= tMs + 3 * 60_000);
  const soort = Object.keys(ACTIE).find((k) => ACTIE[k] === actie);
  return soort ? echt.some((s) => s.actie === soort) : true;
}

/** Acties waarvan de tijdlijn nagaat of ze echt gebeurden. */
const ZOU = new Set(['koelen', 'verwarmen', 'uit']);

/** Een besluit van de dienst als moment: een kop, een zin, een kleur. */
function momentVan(b, r) {
  // De naam van het apparaat staat voor de dubbele punt, in elke taal.
  const [haNaam = '', woord = ''] = (b.wat[0] ?? '').split(': ');
  const eerste = b.opdrachten?.[0];
  const actie = eerste?.kind === 'setAction' ? (ACTIE[eerste.action] ?? woord) : eerste ? '' : woord;
  const sp = (b.opdrachten ?? []).find((o) => o.kind === 'setSetpoint')?.setpointC;
  const doel = sp != null ? `${nl(sp, Number.isInteger(sp) ? 0 : 1)}°` : null;
  const reden = (b.waarom[0] ?? '').split(': ').slice(1).join(': ');
  const actuatorId = b.redenen?.[0]?.actuatorId ?? null;
  const naam = soortOfNaam(actuatorId, haNaam);
  const echt = !ZOU.has(actie) || echtGedaan(r, actuatorId, actie, b.tMs);
  const zonderActie = b.wat[0] && naam !== haNaam ? metKamer(actuatorId, b.wat[0].replace(haNaam, naam)) : hoofd(b.wat[0] ?? t('vandaag.besluit'));
  const kop = actie ? metKamer(actuatorId, `${naam} ${DOET.has(actie) ? t(`vandaag.${echt ? 'doet' : 'zou'}.${actie}`) : actie}`) : zonderActie;
  // Zonder actie noemt de kop het doel al ("Thermostaat badkamer: doel 20°"); dan niet nog eens eronder (besluit 226).
  const zin = [reden ? `${hoofd(reden)}.` : '', doel && actie && actie !== 'uit' ? t('vandaag.doel', { doel }) : ''].filter(Boolean).join(' ');
  // Op zon: alleen als de strategie van de zon het voorstelde, niet omdat iets vaak aan en uit ging.
  const opZon = (b.redenen ?? []).some((x) => x.strategie === 'pv-surplus');
  return { tMs: b.tMs, kop, zin, kleur: echt ? (KLEUR[actie] ?? 'var(--zacht)') : 'var(--zacht)', actuatorId, naam, actie, echt, opZon };
}

/** Zo heet een reeks in de verleden tijd. */
const DEED = new Set(['koelen', 'verwarmen', 'drogen', 'ventileren']);

/**
 * Een apparaat dat met de zon mee aan en uit gaat, geeft veel losse momenten
 * ("ging verwarmen", "wacht even", "ging verwarmen"). Momenten van hetzelfde
 * apparaat die binnen een half uur op elkaar volgen, worden één moment.
 */
function groepeer(lijst) {
  const uit = [];
  const open = new Map();
  for (const m of lijst) {
    const g = m.actuatorId && m.actie ? open.get(m.actuatorId) : null;
    if (g && m.tMs - g.leden.at(-1).tMs <= 30 * 60_000) {
      g.leden.push(m);
      continue;
    }
    if (m.actuatorId && m.actie) {
      const nieuw = { ...m, leden: [m] };
      open.set(m.actuatorId, nieuw);
      uit.push(nieuw);
    } else uit.push(m);
  }
  return uit.map((g) => {
    if (!g.leden || g.leden.length < 3) return g.leden ? g.leden : [g];
    const werk = g.leden.map((x) => x.actie).find((a) => DEED.has(a));
    const starts = g.leden.filter((x) => DEED.has(x.actie)).length;
    if (!werk || starts < 2) return g.leden;
    const wachtte = g.leden.some((x) => x.actie === 'geparkeerd');
    const eind = g.leden.at(-1);
    // "Met de zon mee" alleen als de zon de reden was (een Nest op de cv-ketel
    // ging na zonsondergang drie keer aan en uit omdat het doel wisselde, en heette zo).
    const opZon = g.leden.some((x) => x.opZon);
    const echt = g.leden.every((x) => x.echt !== false);
    const kop = opZon ? (echt ? 'vandaag.metZonMee' : 'vandaag.zouMetZonMee') : echt ? 'vandaag.aanUit' : 'vandaag.zouAanUit';
    return [{
      tMs: g.tMs,
      kop: metKamer(g.actuatorId, t(kop, { naam: g.naam, deed: t(`vandaag.deed.${werk}`), werk: t(`vandaag.werk.${werk}`) })),
      zin: t(wachtte && opZon ? 'vandaag.gestartGewacht' : 'vandaag.gestart', { van: klokVan(g.tMs), tot: klokVan(eind.tMs), n: starts }),
      kleur: echt ? (KLEUR[werk] ?? 'var(--zacht)') : 'var(--zacht)',
      actuatorId: g.actuatorId,
    }];
  }).flat();
}

const duur = (ms) => {
  const min = Math.round(ms / 60_000);
  const uren = t('vandaag.uur', { n: Math.floor(min / 60) });
  return min >= 60 ? (min % 60 ? t('vandaag.urenEn', { uren, minuten: t('vandaag.minuten', { n: min % 60 }) }) : uren) : t('vandaag.minuten', { n: min });
};

/** De momenten van één dag uit het logboek: de besluiten, en wanneer een uitstelbaar apparaat begon en klaar was. */
function momentenVan(r) {
  /** @type {any[]} */
  const lijst = [...(r?.besluiten ?? [])].reverse().map((b) => momentVan(b, r));
  for (const u of r?.uitstelbaar ?? []) {
    const naam = naamVan(u.id);
    for (const s of u.draaide ?? []) {
      lijst.push({ tMs: s.vanMs, kop: t('vandaag.begon', { naam }), zin: t('vandaag.opApparaat'), kleur: 'var(--zon)', actuatorId: u.id });
      // Klaar alleen na een echte run: een stuk van minder dan twee minuten is een gat in het logboek (een herstart), geen programma.
      if (r.totMs - s.totMs > 5 * 60_000 && s.totMs - s.vanMs >= 2 * 60_000) lijst.push({ tMs: s.totMs, kop: t('vandaag.isKlaar', { naam }), zin: t('vandaag.liep', { duur: duur(s.totMs - s.vanMs) }), kleur: 'var(--mint)', actuatorId: u.id });
    }
  }
  return groepeer(lijst.sort((a, b) => a.tMs - b.tMs));
}

/**
 * Wat er verwacht wordt: per kamer die op zon wacht het eerste kwartier
 * waarin de verwachte zon genoeg is, en wanneer een draaiend apparaat klaar is.
 */
function verwachtingen() {
  const kw = weer?.vandaag?.kwartieren ?? [];
  const huisW = (state?.bewoner?.stromen?.huisKw ?? 0) * 1000;
  const nu = Date.now();
  const uit = [];
  const gezien = new Set();
  for (const r of state?.rejected ?? []) {
    if (r.blockedBy !== 'insufficient_power_budget' || !(r.intent?.budgetW > 0) || gezien.has(r.intent.actuatorId)) continue;
    gezien.add(r.intent.actuatorId);
    const genoeg = kw.filter((q) => q.tMs + KWARTIER > nu && q.verwachtW - huisW >= r.intent.budgetW);
    if (!genoeg.length) continue;
    const kamer = kamers().find((x) => x.zoneId === r.intent.zoneId);
    const zone = hoofd(kamerZin(kamer?.naam ?? String(r.intent.zoneId).replace(/[-_]+/g, ' ')));
    uit.push({ tMs: genoeg[0].tMs, plan: true, actuatorId: r.intent.actuatorId, zone: r.intent.zoneId, kleur: 'var(--violet)', kop: t(r.intent.action === 'heat' ? 'thuis.straks.warm' : 'thuis.straks.koel', { zone, kw: nl(r.intent.budgetW / 1000) }), zin: t('vandaag.rond', { klok: klokVan(genoeg[0].tMs) }) });
  }
  // Een uitstelbaar apparaat dat draait: wanneer het klaar is.
  for (const d of state?.bewoner?.uitstelbaar ?? []) {
    // Klaar met drogen, ook al draait de trommel nog tegen kreuken (besluit 167): niets meer te verwachten.
    if (d.stand !== 'running' || d.klaarSindsMs != null || (!d.duurMin && d.restMin == null)) continue;
    const s = (dagen.vandaag?.uitstelbaar ?? []).find((u) => u.id === d.id)?.draaide?.at(-1);
    if (!s) continue;
    const klaar = d.restMin != null ? nu + d.restMin * 60_000 : s.vanMs + d.duurMin * 60_000;
    if (klaar > nu) uit.push({ tMs: klaar, plan: true, actuatorId: d.id, kleur: 'var(--violet)', kop: t('vandaag.klaarRond', { naam: d.naam, klok: klokVan(klaar) }), zin: t(d.restMin != null ? 'vandaag.uitRest' : 'vandaag.uitDuur') });
  }
  return uit;
}

/** Hele graden zonder komma: "19°". */
const doelTekst = (c) => `${nl(c, Number.isInteger(c) ? 0 : 1)}°`;
/** Een ruimte buiten (besluit 432) aan het begin van een zin: "Het tuinhuis". */
const buitenNaam = (naam) => hoofd(kamerZin(naam));

/** Wanneer het in een ruimte buiten aanging (besluit 432): dat houdt de dienst zelf bij. */
function buitenMomenten(r) {
  return (r?.zones ?? []).flatMap((z) => (z.aan ?? []).filter((a) => a.vanMs >= r.vanMs).map((a) => ({
    tMs: a.vanMs,
    zone: z.zoneId,
    kleur: 'var(--gloed)',
    kop: t('vandaag.buiten.ging', { naam: buitenNaam(z.naam) }),
    zin: a.doelC == null ? '' : a.loopt ? t('vandaag.buiten.gingNu', { doel: doelTekst(a.doelC) }) : t('vandaag.buiten.gingZin', { doel: doelTekst(a.doelC), klok: klokVan(a.totMs) }),
  })));
}

/** Wat SunArc zou doen (api/vooruit): elke keer dat een kamer zijn apparaat aan zou zetten. */
function planMomenten(nu) {
  const uit = [];
  for (const z of vooruit?.zones ?? []) {
    for (const a of z.aan ?? []) {
      if (a.vanMs <= nu + 5 * 60_000) continue;
      // Zoals gewoonlijk (besluit 406): dat doet SunArc niet, dus niet in violet.
      if (a.soort === 'gewoonlijk') {
        uit.push({ tMs: a.vanMs, zone: z.id, kleur: 'var(--zacht)', kop: t('vandaag.plan.gewoonlijk'), zin: t('vandaag.plan.tot', { klok: klokVan(a.totMs) }) });
        continue;
      }
      const apparaat = a.soort === 'verwarmt' ? z.verwarmt : z.koelt;
      if (!apparaat) continue;
      // Buiten staat het klaar (besluit 432): dat gebeurt echt, dus geen "zou".
      if (z.buiten) {
        const { doelC, klaarMs } = z.buiten;
        uit.push({ tMs: a.vanMs, plan: true, zone: z.id, kleur: 'var(--violet)', kop: t('vandaag.buiten.kop', { naam: buitenNaam(z.naam) }), zin: klaarMs != null && doelC != null ? t('vandaag.buiten.voor', { doel: doelTekst(doelC), klok: klokVan(klaarMs) }) : t('vandaag.plan.tot', { klok: klokVan(a.totMs) }) });
        continue;
      }
      const i = Math.round((a.vanMs - vooruit.vanMs) / KWARTIER);
      const doel = z.doel?.[Math.min(z.doel.length - 1, i + 1)];
      uit.push({
        tMs: a.vanMs,
        plan: true,
        zone: z.id,
        kleur: 'var(--violet)',
        kop: a.soort === 'verwarmt'
          ? hoofd(t(regeltHier(z.id) ? 'vandaag.plan.gaatAan' : 'vandaag.plan.verwarmt', { naam: soortOfNaam(apparaat.id, apparaat.naam) }))
          : metKamer(apparaat.id, t(regeltHier(z.id) ? 'vandaag.plan.gaatKoelen' : 'vandaag.plan.koelt', { naam: soortOfNaam(apparaat.id, apparaat.naam) })),
        zin: a.soort === 'verwarmt' && doel != null ? t('vandaag.plan.voor', { doel: nl(doel, Number.isInteger(doel) ? 0 : 1), kamer: kamerZin(zoneNaam(z.id, z.naam)) }) : t('vandaag.plan.tot', { klok: klokVan(a.totMs) }),
      });
    }
  }
  return uit;
}

/** Alle momenten in het venster, op tijd, elk met zijn kamer. */
function alleMomenten(v) {
  const lijst = [];
  for (const r of [dagen.gisteren, dagen.vandaag]) {
    if (!r) continue;
    for (const m of buitenMomenten(r)) if (m.tMs >= v.van - 10 * 60_000 && m.tMs <= v.tot) lijst.push(m);
    for (const m of momentenVan(r)) if (m.tMs >= v.van - 10 * 60_000 && m.tMs <= v.tot) lijst.push({ ...m, zone: m.actuatorId ? zoneVanApparaat(m.actuatorId) : null });
  }
  if (v.metPlan) {
    /** @type {any[]} */
    const komt = [...planMomenten(v.nu), ...verwachtingen()];
    for (const m of komt) if (m.tMs > v.nu && m.tMs <= v.tot) lijst.push({ ...m, zone: m.zone ?? (m.actuatorId ? zoneVanApparaat(m.actuatorId) : null) });
  }
  return lijst.sort((a, b) => a.tMs - b.tMs);
}

/* -------------------------------------------------- de tijd en de kamers */

/**
 * Het venster: van 06:00 tot 09:00 de volgende ochtend. Bij Vandaag en Morgen
 * vanaf vandaag, bij Gisteren een dag eerder; 's nachts voor 06:00 vanaf zes uur
 * geleden, anders stond er tot de ochtend geen kamer. `nu` scheidt gemeten van verwacht.
 */
function venster() {
  const v = dagen.vandaag;
  if (!v) return null;
  if (dag === 'gisteren') {
    const tot = v.vanMs + 9 * UUR;
    const van = (dagen.gisteren?.vanMs ?? v.vanMs - 24 * UUR) + 6 * UUR;
    return { van, tot, nu: Math.min(Date.now(), tot), middernacht: v.vanMs, metPlan: false };
  }
  const tot = vooruit?.totMs ?? v.vanMs + 33 * UUR;
  const van = isNacht() ? Math.floor((Date.now() - 6 * UUR) / KWARTIER) * KWARTIER : v.vanMs + 6 * UUR;
  return { van, tot, nu: Date.now(), middernacht: v.vanMs + 24 * UUR, metPlan: true };
}

/** De gemeten temperaturen per zone, uit gisteren en vandaag samen. */
function gemeten() {
  const uit = new Map();
  for (const r of [dagen.gisteren, dagen.vandaag]) {
    if (!r) continue;
    for (const z of r.zones ?? []) {
      const lijst = uit.get(z.zoneId) ?? [];
      z.kwartieren.forEach((c, i) => {
        if (c != null) lijst.push([r.vanMs + i * KWARTIER, c]);
      });
      uit.set(z.zoneId, lijst);
    }
  }
  return uit;
}

/** Een waarde op een moment uit punten [tMs, waarde], in rechte lijn ertussen. */
function op(punten, tMs) {
  if (!punten?.length) return null;
  if (tMs <= punten[0][0]) return punten[0][1];
  for (let i = 1; i < punten.length; i++) {
    const [b, vb] = punten[i];
    if (tMs <= b) {
      const [a, va] = punten[i - 1];
      // Een gat van meer dan een uur in het logboek: geen lijn eroverheen.
      if (b - a > UUR) return tMs - a < b - tMs ? va : vb;
      return va + ((vb - va) * (tMs - a)) / (b - a);
    }
  }
  return punten.at(-1)[1];
}

/** Heet het apparaat net als de ruimte, dan is het gewoon de verwarming. */
const toestelNaam = (naam, kamer) => (naam.toLowerCase() === kamer.toLowerCase() ? t('vandaag.deVerwarming') : naam);
/** Wat er over een ruimte buiten geleerd is, in de vorm van het model van een kamer; zonder zon, die telt er niet mee. */
const buitenModel = (b, naam) => (b ? { k: b.k, zeker: { afkoelen: b.k != null ? 2 : 0 }, apparaten: [{ naam: toestelNaam(b.naam, naam), perUur: b.perUur, kwartieren: b.keer }] } : null);

/** Een apparaat uit het model of het plan, met zijn soort als naam (besluit 444). */
const metSoort = (a) => (a ? { ...a, naam: soortOfNaam(a.id, a.naam) } : a);

/** De kamers van de tab: elke zone met metingen, met wat er bekend is en verwacht wordt. */
function kamerLijst(v) {
  const meting = gemeten();
  // Een ruimte buiten staat er alleen op dagen dat er iets gebeurt (besluit 432): bij Gisteren telt die dag.
  const buiten = (dag === 'gisteren' ? dagen.gisteren : dagen.vandaag)?.zones?.filter((z) => z.buiten) ?? [];
  const uit = [];
  for (const z of [...(dagen.vandaag?.zones ?? []).filter((x) => !x.buiten), ...buiten]) {
    const voorbij = (meting.get(z.zoneId) ?? []).filter(([tMs]) => tMs >= v.van - UUR && tMs <= v.nu + KWARTIER);
    if (!voorbij.length) continue;
    const straks = vooruit?.zones?.find((x) => x.id === z.zoneId) ?? null;
    const vz = !v.metPlan || !straks ? null : straks.buiten ? { ...straks, verwarmt: straks.verwarmt && { ...straks.verwarmt, naam: toestelNaam(straks.verwarmt.naam, z.naam) } } : { ...straks, verwarmt: metSoort(straks.verwarmt), koelt: metSoort(straks.koelt) };
    const komt = vz ? vz.reeks.map((c, i) => [vooruit.vanMs + i * KWARTIER, c]).filter(([tMs]) => tMs >= v.nu - KWARTIER) : [];
    const kaal = vz ? vz.kaal.map((c, i) => [vooruit.vanMs + i * KWARTIER, c]).filter(([tMs]) => tMs >= v.nu - KWARTIER) : [];
    const geleerd = z.buiten ? null : thermisch?.zones?.find((x) => x.id === z.zoneId);
    const model = z.buiten ? buitenModel(straks?.buiten, z.naam) : geleerd ? { ...geleerd, apparaten: (geleerd.apparaten ?? []).map(metSoort) } : null;
    const T = (tMs) => (tMs > v.nu && komt.length ? op(komt, tMs) : op(voorbij, tMs));
    uit.push({ id: z.zoneId, naam: zoneNaam(z.zoneId, z.naam), kamer: !!z.kamer && !z.buiten, buiten: !!z.buiten, goed: z.goed, voorbij, komt, kaal, vz, model, T });
  }
  // Buiten onderaan; daarboven van beneden naar boven, zoals in het huis; bij dezelfde etage zoals de dienst ze geeft.
  return uit.map((z, i) => ({ z, i })).sort((a, b) => Number(a.z.buiten) - Number(b.z.buiten) || etageVan(a.z.id) - etageVan(b.z.id) || a.i - b.i).map(({ z }) => z);
}

/* ------------------------------------------------------------ de kleur */

/** De kleur van een temperatuur, langs de avondlucht: koel ijs, violet, roze, behaaglijk amber, warm gloed. */
/** @type {[number, number[]][]} */
const STOPS = [[5, [70, 122, 200]], [12, [84, 160, 226]], [16.8, [111, 211, 255]], [18.4, [143, 134, 255]], [19.6, [214, 140, 214]], [20.8, [247, 181, 72]], [22.5, [255, 122, 77]]];
function kleur(T, a = 1) {
  if (T == null) return `rgba(127, 142, 156, ${a * 0.5})`;
  let c = STOPS[0][1];
  if (T >= STOPS.at(-1)[0]) c = STOPS.at(-1)[1];
  else {
    for (let i = 1; i < STOPS.length; i++) {
      if (T <= STOPS[i][0]) {
        const f = Math.max(0, (T - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]));
        c = STOPS[i - 1][1].map((x, j) => Math.round(x + (STOPS[i][1][j] - x) * f));
        break;
      }
    }
  }
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/* --------------------------------------------------------- de zon */

/** De zon in kW: gemeten tot nu, daarna verwacht. */
function zonPunten(v) {
  const echt = [];
  for (const r of [dagen.gisteren, dagen.vandaag]) for (const q of r?.kwartieren ?? []) if (q.tMs >= v.van - KWARTIER && q.tMs <= v.nu) echt.push([q.tMs, (q.zonW ?? 0) / 1000]);
  const komt = v.metPlan ? [...(weer?.vandaag?.kwartieren ?? []), ...(weer?.dagen?.[0]?.kwartieren ?? [])].filter((q) => q.tMs >= v.nu - KWARTIER && q.tMs <= v.tot).map((q) => [q.tMs, q.verwachtW / 1000]) : [];
  return { echt, komt };
}

/** Is het nacht op een moment? Uit op- en ondergang van vandaag, een dag eerder of later bijna gelijk. */
function nachtStukken(v) {
  const op0 = zon?.dag?.opMs;
  const onder0 = zon?.dag?.onderMs;
  if (op0 == null || onder0 == null) return [];
  const stukken = [];
  for (let d = -2; d <= 1; d++) {
    const a = onder0 + d * 24 * UUR;
    const b = op0 + (d + 1) * 24 * UUR;
    const van = Math.max(a, v.van);
    const tot = Math.min(b, v.tot);
    if (tot > van) stukken.push([van, tot]);
  }
  // Ook de ochtend voor de eerste zonsopkomst.
  for (let d = -1; d <= 1; d++) {
    const b = op0 + d * 24 * UUR;
    if (b > v.van && b - v.van < 6 * UUR && !stukken.some(([x, y]) => x <= v.van && y >= b)) stukken.push([v.van, Math.min(b, v.tot)]);
  }
  return stukken;
}

/* ---------------------------------------------------------- de linten */

/** Op de telefoon (besluit 444): hoe hoog de gekozen kamer is, en elke andere kamer in het vak eronder. */
const TEL = 344;
const LINT = 60;

/** Op de wand: een dichte kamer met naam, graden en "tik voor meer", een korte zonder die regel, en de open kamer. */
const WAND = { vol: 76, kort: 40, open: 190 };

/**
 * Hoe hoog de kamers zijn: de open kamer groot, de rest als lint, alles past.
 * Op de wand wordt een rij kort als er geen plek is voor de hele rij; dan
 * staan naam en graden naast het lint, zonder "tik voor meer".
 */
function hoogtes(n, ruimte, rest = false) {
  if (rest) return { open: 0, dicht: LINT, kort: false };
  if (n < 2) return { open: ruimte, dicht: 0, kort: false };
  const vol = (ruimte - 250) / (n - 1);
  const dicht = vol >= WAND.vol ? Math.min(82, vol) : Math.max(WAND.kort, vol);
  return { open: ruimte - dicht * (n - 1), dicht, kort: dicht < WAND.vol };
}

/** Hoe hoog de tekening op de wand moet zijn: bij veel kamers hoger dan het vak, en dan wat kleiner getekend. */
function wandHoogte(n) {
  const top = 46 + (app.huisSoort()?.zon !== false ? 36 : 0);
  return Math.max(630, Math.ceil(top + 40 + WAND.open + WAND.kort * Math.max(0, n - 1)));
}
/** De streep tussen binnen en buiten, met het woord erbij (besluit 432). */
const BUITEN_KOP = 30;
const buitenKop = (lijst) => (lijst.some((z) => z.buiten) ? BUITEN_KOP : 0);

const pad = (pts) => pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');

/**
 * De linten als SVG. Op de wand de namen links van de linten; op de
 * telefoon erboven, zodat de linten de hele breedte hebben.
 */
function lintenSvg(v, lijst, momenten, kamer, tNu, maat) {
  // `rest`: de andere kamers op de telefoon, zonder de zon en de momenten; die staan bij de gekozen kamer.
  const { W, H, smal, rest = false } = maat;
  const X0 = smal ? 6 : 152;
  const X1 = W - (smal ? 6 : 16);
  const x = (tMs) => X0 + ((Math.max(v.van, Math.min(v.tot, tMs)) - v.van) / (v.tot - v.van)) * (X1 - X0);
  const toek = tNu > v.nu + 60_000;
  const metZon = app.huisSoort()?.zon !== false;
  const ONDER = H - 36;
  const id = (z) => `l-${maat.sleutel}-${String(z.id).replace(/[^a-z0-9]/gi, '')}`;
  let s = '<defs>';
  for (const z of lijst) {
    s += `<linearGradient id="${id(z)}" x1="${X0}" x2="${X1}" y1="0" y2="0" gradientUnits="userSpaceOnUse">`;
    for (let tMs = v.van; tMs <= v.tot + 1; tMs += UUR / 2) s += `<stop offset="${((tMs - v.van) / (v.tot - v.van)).toFixed(4)}" stop-color="${kleur(z.T(tMs))}"/>`;
    s += '</linearGradient>';
  }
  s += `<filter id="zacht-${maat.sleutel}"><feGaussianBlur stdDeviation="8"/></filter></defs>`;
  /*
   * De nacht en de komende uren, achter de strook met de zon en achter de open
   * kamer: precies zo groot als dat vak, met dezelfde ronde hoeken. Er steekt
   * niets tussen de kamers door. Waar een uur staat verandert niet; alleen aan
   * de rand van het vak loopt het door tot de rand.
   */
  const V0 = smal ? 0 : -6;
  const V1 = smal ? W : W + 6;
  const tijdVlak = (sleutel, y, h, r = 14) => {
    const naam = `vak-${maat.sleutel}-${sleutel}`;
    const links = (tMs) => (smal && tMs <= v.van ? V0 : x(tMs));
    const rechts = (tMs) => (tMs >= v.tot ? V1 : x(tMs));
    const stuk = (a, b, vul) => `<rect class="tijdvlak" x="${links(a).toFixed(1)}" y="${y.toFixed(1)}" width="${(rechts(b) - links(a)).toFixed(1)}" height="${h.toFixed(1)}" ${vul}/>`;
    return `<clipPath id="${naam}"><rect x="${V0}" y="${y.toFixed(1)}" width="${V1 - V0}" height="${h.toFixed(1)}" rx="${r}"/></clipPath><g clip-path="url(#${naam})">${nachtStukken(v).map(([a, b]) => stuk(a, b, 'fill="#000" opacity="0.15"')).join('')}${v.nu < v.tot ? stuk(v.nu, v.tot, 'fill="#8F86FF" opacity="0.06"') : ''}</g>`;
  };
  const strookH = (metZon ? 82 : 46) - 10;
  if (!rest) s += `<rect class="tijdkader" x="${V0}" y="4" width="${V1 - V0}" height="${strookH}" rx="14" fill="#fff" opacity="0.03"/>${tijdVlak('zon', 4, strookH)}`;
  if (v.middernacht > v.van && v.middernacht < v.tot) s += `<line x1="${x(v.middernacht).toFixed(1)}" x2="${x(v.middernacht).toFixed(1)}" y1="4" y2="${ONDER}" stroke="#fff" stroke-opacity="0.16"/><text x="${(x(v.middernacht) + 6).toFixed(1)}" y="16" class="zacht-t">${esc(t(dag === 'gisteren' ? 'w.vandaag2' : 'w.morgen'))}</text>`;

  // De zon: gemeten vol, verwacht gestippeld.
  let top = 24;
  if (metZon && !rest) {
    const z = zonPunten(v);
    const max = Math.max(0.5, ...z.echt.map((p) => p[1]), ...z.komt.map((p) => p[1]));
    const zy = (kw) => top + 30 - (kw / max) * 26;
    const echt = z.echt.map(([tMs, kw]) => [x(tMs), zy(kw)]);
    const komt = z.komt.map(([tMs, kw]) => [x(tMs), zy(kw)]);
    const kwNu = tNu > v.nu ? op(z.komt, tNu) : op(z.echt, tNu);
    const label = smal ? '' : `<text x="6" y="${top + 12}" class="zon-t">${esc(t('vandaag.zon'))}</text><text x="6" y="${top + 28}" class="sub">${esc(kwNu > 0.01 ? t('vandaag.zonKw', { kw: nl(kwNu, 2) }) : t('vandaag.zonOnderKort'))}</text>`;
    s += label;
    if (echt.length > 1) s += `<path d="${pad(echt)} L ${echt.at(-1)[0].toFixed(1)} ${zy(0).toFixed(1)} L ${echt[0][0].toFixed(1)} ${zy(0).toFixed(1)} Z" fill="#F7B548" opacity="0.25"/><path d="${pad(echt)}" fill="none" stroke="#F7B548" stroke-width="1.6"/>`;
    if (komt.length > 1) s += `<path d="${pad(komt)}" fill="none" stroke="#F7B548" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.7"/>`;
    top += 36;
  }
  // De momenten op één lijn; die van de gekozen kamer vol.
  for (const m of rest ? [] : momenten) {
    // Gebeurd in grijs, wat SunArc zou doen in violet en hol.
    const c = m.plan ? VIOLET : GRIJS;
    const van = m.zone === kamer;
    s += `<circle cx="${x(m.tMs).toFixed(1)}" cy="${top + 8}" r="${van ? 5.5 : 4}" fill="${m.plan ? '#101b2d' : c}" stroke="${c}" stroke-width="2" opacity="${van || !m.zone ? 1 : 0.45}"/>`;
  }
  top = rest ? 20 : top + 22;

  // De kamers.
  let namen = '';
  const { open: hOpen, dicht: hDicht, kort } = hoogtes(lijst.length, ONDER - top - 4 - buitenKop(lijst), rest);
  const eersteBuiten = lijst.find((z) => z.buiten);
  for (const z of lijst) {
    if (z === eersteBuiten) {
      const kop = `<text x="${smal ? 10 : 6}" y="${(top + 17).toFixed(1)}" class="sub-licht b halo">${esc(t('klimaat.buiten'))}</text>`;
      s += `<line class="buiten-streep" x1="${smal ? 66 : X0}" x2="${smal ? W - 10 : X1}" y1="${(top + 13).toFixed(1)}" y2="${(top + 13).toFixed(1)}" stroke="#fff" stroke-opacity="0.22"/>`;
      if (smal) namen += kop;
      else s += kop;
      top += BUITEN_KOP;
    }
    const open = z.id === kamer;
    const h = open ? hOpen : hDicht;
    const T = z.T(tNu);
    s += `<g class="kamerknop" data-kamer="${esc(z.id)}" role="button" tabindex="0" aria-label="${esc(`${z.naam}, ${T == null ? '' : `${nl(T)}°`}`)}" aria-pressed="${open}">`;
    if (open) s += tijdVlak('kamer', top, h - 8);
    s += `<rect class="${open ? 'tijdkader' : ''}" x="${V0}" y="${top.toFixed(1)}" width="${V1 - V0}" height="${(h - 8).toFixed(1)}" rx="14" fill="${open ? 'rgba(143,134,255,0.06)' : 'rgba(0,0,0,0)'}" stroke="${open ? 'rgba(143,134,255,0.25)' : 'none'}"/>`;
    if (smal) {
      // Op de telefoon boven de schuif, die er anders dwars doorheen loopt.
      namen += `<text x="10" y="${(top + 18).toFixed(1)}" class="naam halo">${esc(z.naam)}</text><text x="${W - 10}" y="${(top + 19).toFixed(1)}" text-anchor="end" class="graad halo" style="font-size: ${open ? 20 : 16}px" fill="${kleur(T)}">${T == null ? '' : `${nl(T)}°`}</text>`;
    } else if (kort && !open) {
      // Kort: naam en graden samen naast het lint, op de hoogte van het lint.
      const c = top + (h - 10) / 2;
      s += `<text x="6" y="${(c - 4).toFixed(1)}" class="naam">${esc(z.naam)}</text><text x="6" y="${(c + 16).toFixed(1)}" class="graad" style="font-size: 18px" fill="${kleur(T)}">${T == null ? '' : `${nl(T)}°`}</text>`;
    } else {
      s += `<text x="6" y="${(top + 26).toFixed(1)}" class="naam">${esc(z.naam)}</text><text x="6" y="${(top + (open ? 66 : 56)).toFixed(1)}" class="graad" style="font-size: ${open ? 38 : 24}px" fill="${kleur(T)}">${T == null ? '' : `${nl(T)}°`}</text>`;
    }
    const allen = [...z.voorbij.filter(([tMs]) => tMs <= v.nu), ...z.komt.filter(([tMs]) => tMs > v.nu)];
    if (!open) {
      // Het lint: de kleur is de temperatuur, het lijntje erin de vorm.
      const lh = smal ? Math.min(24, h - 36) : kort ? Math.min(30, h - 14) : Math.min(36, h - 30);
      const y0 = smal ? top + 26 : kort ? top + (h - 10 - lh) / 2 : top + 18;
      const vals = allen.map((p) => p[1]);
      const lo = Math.min(...vals);
      const hi = Math.max(...vals);
      const ly = (c) => y0 + lh - 5 - ((c - lo) / Math.max(0.6, hi - lo)) * (lh - 10);
      s += `<rect x="${X0}" y="${y0.toFixed(1)}" width="${X1 - X0}" height="${lh}" rx="${lh / 2}" fill="url(#${id(z)})" opacity="0.85"/>`;
      // De komende uren donkerder, binnen de ronde hoeken van het lint.
      if (v.nu < v.tot) s += `<clipPath id="${id(z)}-lint"><rect x="${X0}" y="${y0.toFixed(1)}" width="${X1 - X0}" height="${lh}" rx="${lh / 2}"/></clipPath><rect x="${x(v.nu).toFixed(1)}" y="${y0.toFixed(1)}" width="${(X1 - x(v.nu)).toFixed(1)}" height="${lh}" fill="#0b1424" opacity="0.38" clip-path="url(#${id(z)}-lint)"/>`;
      const was = z.voorbij.filter(([tMs]) => tMs >= v.van && tMs <= v.nu).map(([tMs, c]) => [x(tMs), ly(c)]);
      const komt = z.komt.filter(([tMs]) => tMs >= v.nu - KWARTIER).map(([tMs, c]) => [x(tMs), ly(c)]);
      if (was.length > 1) s += `<path d="${pad(was)}" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="1.4"/>`;
      if (komt.length > 1) s += `<path d="${pad(komt)}" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="1.3" stroke-dasharray="3 3"/>`;
      for (const a of z.vz?.aan ?? []) if (a.totMs > v.nu) s += `<rect x="${x(Math.max(a.vanMs, v.nu)).toFixed(1)}" y="${(y0 + lh + 4).toFixed(1)}" width="${Math.max(4, x(a.totMs) - x(Math.max(a.vanMs, v.nu))).toFixed(1)}" height="4" rx="2" fill="${a.soort === 'gewoonlijk' ? GEWOONLIJK : VIOLET}"/>`;
      if (!smal && !kort) s += `<text x="6" y="${(top + 74).toFixed(1)}" class="sub">${esc(t('vandaag.tikVoorMeer'))}</text>`;
    } else {
      // Open: de lijn groot, met zonder het apparaat ernaast.
      const y0 = top + (smal ? 30 : 14);
      const ch = h - (smal ? 30 : 14) - 44;
      const kaal = z.kaal.filter(([tMs]) => tMs >= v.nu);
      const gewoonlijk = (z.vz?.aan ?? []).some((a) => a.soort === 'gewoonlijk');
      const vals = [...allen.map((p) => p[1]), ...(z.vz?.verwarmt || z.vz?.koelt || gewoonlijk ? kaal.map((p) => p[1]) : []), ...(z.goed?.vanC != null ? [z.goed.vanC] : [])];
      const midden = (Math.min(...vals) + Math.max(...vals)) / 2;
      const half = Math.max(1.6, (Math.max(...vals) - Math.min(...vals)) / 2 + 0.3);
      const ly = (c) => y0 + 8 + (midden + half - c) * ((ch - 16) / (2 * half));
      if (!smal) {
        s += `<text x="6" y="${(top + 88).toFixed(1)}" class="sub-licht">${esc(Math.abs(tNu - v.nu) < 60_000 && dag !== 'gisteren' ? t('w.nu') : t(toek ? 'vandaag.verwachtOm' : 'vandaag.gemetenOm', { klok: klokVan(tNu) }))}</text>`;
        if (z.goed?.vanC != null && z.goed?.totC != null) s += `<text x="6" y="${(top + 120).toFixed(1)}" class="sub">${esc(t('vandaag.goed', { van: nl(z.goed.vanC, 0), tot: nl(z.goed.totC, 0) }))}</text>`;
      }
      s += ladderSvg(z, v, { X0, X1, y0, ch, ly, midden, half, x, smal });
      if (z.goed?.vanC != null) s += `<line x1="${X0}" x2="${X1}" y1="${ly(z.goed.vanC).toFixed(1)}" y2="${ly(z.goed.vanC).toFixed(1)}" stroke="${GRIJS}" stroke-opacity="0.45" stroke-dasharray="2 4"/>${smal ? '' : `<text x="${X0 + 4}" y="${(ly(z.goed.vanC) - 5).toFixed(1)}" class="doel-t">${esc(`${nl(z.goed.vanC, 0)}°`)}</text>`}`;
      const lijn = allen.filter(([tMs]) => tMs >= v.van - KWARTIER).map(([tMs, c]) => [x(tMs), ly(c)]);
      if (lijn.length > 1) {
        s += `<path d="${pad(lijn)} L ${lijn.at(-1)[0].toFixed(1)} ${(y0 + ch).toFixed(1)} L ${lijn[0][0].toFixed(1)} ${(y0 + ch).toFixed(1)} Z" fill="url(#${id(z)})" opacity="0.16"/>`;
        s += `<path d="${pad(lijn)}" fill="none" stroke="url(#${id(z)})" stroke-width="10" stroke-linecap="round" opacity="0.35" filter="url(#zacht-${maat.sleutel})"/>`;
      }
      const apparaat = z.vz?.verwarmt ?? z.vz?.koelt ?? (gewoonlijk ? { naam: t('vandaag.deVerwarming') } : null);
      if (apparaat && kaal.length > 1) {
        s += `<path d="${pad(kaal.map(([tMs, c]) => [x(tMs), ly(c)]))}" fill="none" stroke="#B8C4CF" stroke-opacity="0.5" stroke-width="1.4" stroke-dasharray="3 4"/>`;
        const [lt, lc] = kaal[Math.floor(kaal.length * 0.6)];
        s += `<text x="${x(lt).toFixed(1)}" y="${(ly(lc) + 16).toFixed(1)}" text-anchor="middle" class="sub-licht">${esc(t('vandaag.zonder', { naam: apparaat.naam }))}</text>`;
      }
      const was = z.voorbij.filter(([tMs]) => tMs >= v.van - KWARTIER && tMs <= v.nu).map(([tMs, c]) => [x(tMs), ly(c)]);
      const komt = z.komt.map(([tMs, c]) => [x(tMs), ly(c)]);
      if (was.length > 1) s += `<path d="${pad(was)}" fill="none" stroke="url(#${id(z)})" stroke-width="3.2" stroke-linecap="round"/>`;
      // Verwacht: wit gestippeld, zoals de uitleg eronder zegt; violet is alleen wat SunArc zou doen.
      if (komt.length > 1) s += `<path d="${pad(komt)}" fill="none" stroke="${WIT}" stroke-width="2.4" stroke-dasharray="6 5" stroke-linecap="round"/>`;
      // Wat er in de kamer draaide, en wat SunArc zou doen, onder de lijn.
      const yb = y0 + ch + 18;
      const stroken = apparatenIn(z.id, v);
      s += `<rect x="${X0}" y="${yb.toFixed(1)}" width="${X1 - X0}" height="6" rx="3" fill="#fff" opacity="0.05"/>`;
      if (!smal && (stroken.naam || z.buiten)) s += `<text x="${X0 - 10}" y="${(yb + 6).toFixed(1)}" text-anchor="end" class="sub-licht b">${esc(z.buiten ? hoofd(z.model?.apparaten?.[0]?.naam ?? t('vandaag.deVerwarming')) : stroken.naam)}</text>`;
      for (const a of stroken.stukken) s += `<rect x="${x(a.vanMs).toFixed(1)}" y="${yb.toFixed(1)}" width="${Math.max(5, x(a.totMs) - x(a.vanMs)).toFixed(1)}" height="6" rx="3" fill="${a.kleur}"/>`;
      for (const a of z.vz?.aan ?? []) if (a.totMs > v.nu) s += `<rect x="${x(Math.max(a.vanMs, v.nu)).toFixed(1)}" y="${yb.toFixed(1)}" width="${Math.max(5, x(a.totMs) - x(Math.max(a.vanMs, v.nu))).toFixed(1)}" height="6" rx="3" fill="${a.soort === 'gewoonlijk' ? GEWOONLIJK : VIOLET}"/>`;
      const Tt = z.T(tNu);
      if (Tt != null) s += `<circle cx="${x(tNu).toFixed(1)}" cy="${ly(Tt).toFixed(1)}" r="6.5" fill="${kleur(Tt)}" stroke="#fff" stroke-width="2.2"/>`;
    }
    s += '</g>';
    top += h;
  }
  // De uren, de streep van nu en de schuif.
  const uren = [];
  for (let u = Math.ceil(v.van / (3 * UUR)) * 3 * UUR; u <= v.tot; u += 3 * UUR) uren.push(u);
  // Een uur onder de schuif zou achter het label van de schuif vallen.
  s += `<g class="uren">${uren.filter((u) => Math.abs(x(u) - x(tNu)) > 30).map((u) => `<text x="${x(u).toFixed(1)}" y="${H - 6}" text-anchor="middle">${klokVan(u).slice(0, 2)}</text>`).join('')}</g>`;
  if (v.nu < v.tot) s += `<line x1="${x(v.nu).toFixed(1)}" x2="${x(v.nu).toFixed(1)}" y1="4" y2="${ONDER}" stroke="#fff" stroke-opacity="0.3" stroke-dasharray="2 3"/>`;
  const ophetNu = Math.abs(tNu - v.nu) < 60_000 && dag !== 'gisteren';
  const kleurSchuif = toek ? '#B7B0FF' : '#EEF3F7';
  // Het label van de schuif blijft binnen de rand.
  const pil = Math.max(0, Math.min(W - 52, x(tNu) - 26));
  s += `<g class="greep"><line x1="${x(tNu).toFixed(1)}" x2="${x(tNu).toFixed(1)}" y1="4" y2="${ONDER + 4}" stroke="${kleurSchuif}" stroke-width="2"/>
    <rect x="${pil.toFixed(1)}" y="${ONDER + 2}" width="52" height="24" rx="12" fill="${kleurSchuif}"/>
    <text x="${(pil + 26).toFixed(1)}" y="${ONDER + 18.5}" text-anchor="middle" class="greep-t">${esc(ophetNu ? t('w.nu') : klokVan(tNu))}</text></g>`;
  return s + namen;
}

/** Wat er in een zone draaide: de stukken van de apparaten met een regeling, en de uitstelbare. */
function apparatenIn(zoneId, v) {
  const stukken = [];
  const namen = [];
  // Buiten (besluit 432): de dienst houdt zelf bij wanneer het aan was.
  for (const r of [dagen.gisteren, dagen.vandaag]) {
    for (const a of r?.zones?.find((z) => z.zoneId === zoneId)?.aan ?? []) {
      if (a.totMs < v.van || a.vanMs > v.nu) continue;
      stukken.push({ vanMs: Math.max(a.vanMs, v.van), totMs: Math.min(a.totMs, v.nu), kleur: WIT });
    }
  }
  for (const r of [dagen.gisteren, dagen.vandaag]) {
    if (!r) continue;
    for (const a of r.apparaten ?? []) {
      if (zoneVanApparaat(a.actuatorId) !== zoneId) continue;
      for (const s of a.huidig ?? []) {
        if (s.totMs < v.van || s.vanMs > v.nu) continue;
        stukken.push({ vanMs: Math.max(s.vanMs, v.van), totMs: Math.min(s.totMs, v.nu), kleur: WIT });
        namen.push(hoofd(soortOfNaam(a.actuatorId, naamVan(a.actuatorId))));
      }
    }
    for (const u of r.uitstelbaar ?? []) {
      if (zoneVanApparaat(u.id) !== zoneId) continue;
      for (const s of u.draaide ?? []) {
        if (s.totMs < v.van || s.vanMs > v.nu) continue;
        stukken.push({ vanMs: Math.max(s.vanMs, v.van), totMs: Math.min(s.totMs, v.nu), kleur: WIT });
        namen.push(naamVan(u.id));
      }
    }
  }
  const vz = vooruit?.zones?.find((z) => z.id === zoneId);
  const naam = [...new Set(namen)].length === 1 ? namen[0] : hoofd(metSoort(vz?.verwarmt ?? vz?.koelt)?.naam ?? namen[0] ?? '');
  return { stukken, naam };
}

/* --------------------------------------------------------- het huis */

/**
 * Het huis in doorsnede: de etages op elkaar, elke kamer een vak, de kamers
 * met een meter in hun kleur. De etage onder het schuine dak (besluit 111)
 * als driehoek. Een tik op een kamer met een regeling kiest hem.
 */
function huisSvg(lijst, kamer, tNu) {
  const binnen = (huisData?.etages ?? []).map((e) => ({ ...e, ruimtes: (e.ruimtes ?? []).filter((r) => !r.buiten) })).filter((e) => e.ruimtes.length);
  if (!binnen.length) return '';
  // Van beneden naar boven: de etages staan in het huis van boven naar beneden.
  const etages = [...binnen].reverse();
  const dakId = huisData?.dakEtage ?? null;
  const onderDak = dakId && etages.at(-1)?.id === dakId && etages.length > 1 ? etages.at(-1) : null;
  const romp = onderDak ? etages.slice(0, -1) : etages;
  const X0 = 40;
  const X1 = 380;
  const GROND = 400;
  const EH = Math.min(90, (onderDak ? 250 : 320) / Math.max(1, romp.length));
  const NOK = 110;
  const tops = romp.map((_, i) => GROND - (i + 1) * EH);
  const dakVoet = tops.at(-1) ?? GROND;
  const f = zon?.dag?.fractie;
  let s = '';
  // De zon op zijn boog, of de maan.
  s += `<path d="M0 ${GROND} A 210 340 0 0 1 420 ${GROND}" fill="none" stroke="#fff" stroke-opacity="0.07" stroke-dasharray="2 6"/>`;
  const zonKw = (state?.bewoner?.stromen?.zonKw ?? 0);
  if (f != null && Math.abs(tNu - Date.now()) < 30 * 60_000) {
    const a = Math.PI * (1 - f);
    const zx = 210 + 200 * Math.cos(a);
    const zy = GROND - 320 * Math.sin(a);
    s += `<circle cx="${zx.toFixed(1)}" cy="${zy.toFixed(1)}" r="40" fill="url(#hz)"/><circle cx="${zx.toFixed(1)}" cy="${zy.toFixed(1)}" r="11" fill="#F7B548"/>`;
  } else if (f == null) {
    s += '<g opacity="0.7"><circle cx="380" cy="60" r="10" fill="#cfd8e6"/><circle cx="386" cy="56" r="9" fill="#14203a"/></g>';
  }
  s += `<line x1="0" y1="${GROND}" x2="420" y2="${GROND}" stroke="#fff" stroke-opacity="0.12"/>`;
  // Het dak.
  if (onderDak || huisData?.ligging?.dak !== 'plat') s += `<path d="M${X0 - 14} ${dakVoet + 4} L210 ${NOK} L${X1 + 14} ${dakVoet + 4}" fill="none" stroke="#EEF3F7" stroke-opacity="0.55" stroke-width="2" stroke-linejoin="round"/>`;
  else s += `<line x1="${X0 - 6}" y1="${dakVoet}" x2="${X1 + 6}" y2="${dakVoet}" stroke="#EEF3F7" stroke-opacity="0.55" stroke-width="2"/>`;
  // De zonnepanelen (besluit 420): plat op de rechterhelling, met vakjes, en hoe meer zon hoe voller; zonder zon zacht.
  if (app.huisSoort()?.zon !== false && (onderDak || huisData?.ligging?.dak !== 'plat')) {
    const [ax, ay, bx, by] = [210, NOK, X1 + 14, dakVoet + 4];
    const lang = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / lang, (by - ay) / lang];
    const p = (tt, o) => `${(ax + ux * lang * tt + uy * o).toFixed(1)} ${(ay + uy * lang * tt - ux * o).toFixed(1)}`;
    const [t0, t1, o0, o1] = [0.2, 0.62, 3, 13];
    const vol = zonKw > 0.02 ? Math.min(0.9, 0.3 + zonKw * 0.3) : 0.12;
    const vakjes = [1, 2, 3].map((i) => `M${p(t0 + ((t1 - t0) * i) / 4, o0)} L${p(t0 + ((t1 - t0) * i) / 4, o1)}`).join(' ');
    s += `<g class="huis-panelen"><title>${esc(`${t('vandaag.zon')}${zonKw > 0.02 ? ` · ${t('vandaag.zonKw', { kw: nl(zonKw, 1) })}` : ''}`)}</title><path d="M${p(t0, o0)} L${p(t1, o0)} L${p(t1, o1)} L${p(t0, o1)} Z" fill="rgba(247,181,72,${vol.toFixed(2)})" stroke="#F7B548" stroke-opacity="${zonKw > 0.02 ? 0.85 : 0.35}" stroke-linejoin="round"/><path d="${vakjes}" stroke="#14203a" stroke-opacity="0.45" stroke-width="1"/></g>`;
  }
  const vak = (r, d, label) => {
    const zid = lintVanKamer(r);
    const z = lijst.find((k) => k.id === zid) ?? null;
    const T = z ? z.T(tNu) : null;
    const aan = z && z.id === kamer;
    const vulling = z ? kleur(T, aan ? 0.55 : 0.36) : 'rgba(255,255,255,0.025)';
    const rand = aan ? '#fff' : z ? kleur(T, 0.7) : 'rgba(238,243,247,0.18)';
    return `<g${z ? ` class="kamerknop" data-kamer="${esc(z.id)}" role="button" tabindex="0" aria-label="${esc(`${r.naam}${T != null ? `, ${nl(T)}°` : ''}`)}"` : ''}><path d="${d}" fill="${vulling}" stroke="${rand}" stroke-width="${aan ? 2.5 : 1.2}" stroke-linejoin="round"/>${z && T != null ? `<text x="${label[0].toFixed(1)}" y="${label[1].toFixed(1)}" text-anchor="middle" class="huis-graad" style="font-size: ${label[2]}px">${esc(`${nl(T)}°`)}</text>` : ''}</g>`;
  };
  romp.forEach((e, i) => {
    const top = tops[i];
    const n = e.ruimtes.length;
    const b = (X1 - X0) / n;
    const groot = Math.max(14, Math.min(30, Math.min(b / 3.4, EH / 2.4)));
    e.ruimtes.forEach((r, k) => {
      const a = X0 + k * b;
      s += vak(r, `M${(a + 2).toFixed(1)} ${top + 2} H${(a + b - 2).toFixed(1)} V${top + EH - 2} H${(a + 2).toFixed(1)} Z`, [a + b / 2, top + EH / 2 + groot / 3, groot]);
    });
  });
  if (onderDak) {
    // De kamers onder het dak naast elkaar in de driehoek, elk tot de schuine kant.
    const n = onderDak.ruimtes.length;
    const voet = dakVoet - 2;
    const hoog = voet - NOK - 8;
    const breed = X1 - X0 - 20;
    onderDak.ruimtes.forEach((r, k) => {
      const a = X0 + 10 + (k * breed) / n;
      const b = X0 + 10 + ((k + 1) * breed) / n;
      const hoogte = (px) => voet - hoog * (1 - Math.abs(px - 210) / (breed / 2 + 10));
      const d = `M${a.toFixed(1)} ${voet} L${a.toFixed(1)} ${hoogte(a).toFixed(1)}${a < 210 && b > 210 ? ` L210 ${(NOK + 8).toFixed(1)}` : ''} L${b.toFixed(1)} ${hoogte(b).toFixed(1)} L${b.toFixed(1)} ${voet} Z`;
      const groot = Math.max(14, Math.min(28, (b - a) / 3.6));
      s += vak(r, d, [(a + b) / 2, voet - 18, groot]);
    });
  }
  // Buiten (besluit 432): naast het huis, op de grond, klein en met een plat dak. Eén aan elke kant past.
  lijst.filter((z) => z.buiten).slice(0, 2).forEach((z, i) => {
    const T = z.T(tNu);
    const aan = z.id === kamer;
    const dx = i ? -480 : 0;
    s += `<g class="kamerknop" data-kamer="${esc(z.id)}" role="button" tabindex="0" aria-label="${esc(`${z.naam}${T != null ? `, ${nl(T)}°` : ''}`)}"><path d="M${408 + dx} 334 H${492 + dx}" stroke="#EEF3F7" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/><path d="M${413 + dx} 338 H${487 + dx} V398 H${413 + dx} Z" fill="${kleur(T, aan ? 0.55 : 0.36)}" stroke="${aan ? '#fff' : kleur(T, 0.7)}" stroke-width="${aan ? 2.5 : 1.2}" stroke-linejoin="round"/>${T != null ? `<text x="${450 + dx}" y="376" text-anchor="middle" class="huis-graad" style="font-size: 24px">${esc(`${nl(T)}°`)}</text>` : ''}</g>`;
  });
  return `<defs><radialGradient id="hz"><stop offset="0" stop-color="#F7B548" stop-opacity="0.55"/><stop offset="1" stop-color="#F7B548" stop-opacity="0"/></radialGradient></defs>${s}`;
}

/* --------------------------------------------------------- het verhaal */

/** Hoe lang een kamer warmte vasthoudt: tot het verschil met buiten half is, in dagen. */
const halfDagen = (k) => Math.log(2) / k / 24;
/**
 * Een kamer die er langer over doet om halverwege naar buiten te zakken, ligt vrijwel zeker tussen verwarmde kamers
 * (besluit 418): het model rekent alleen met buiten, dus een aantal dagen naar buiten zegt dan niets.
 */
const BINNEN_DAGEN = 5;
/** Hoe weet SunArc dit (besluit 418): blijft open als de pagina de kaart opnieuw tekent. */
let hoeOpen = false;
document.addEventListener('toggle', (e) => {
  if (e.target instanceof HTMLDetailsElement && e.target.matches('[data-hoe]')) hoeOpen = e.target.open;
}, true);

/** Een ruimte buiten (besluit 432): niet hoe hij warmte vasthoudt, maar wat er klaarstaat. */
function karakterBuiten(z, v) {
  const b = z.vz?.buiten;
  if (b?.klaarMs != null && b.doelC != null) return t('vandaag.buiten.klaar', { klok: klokVan(b.klaarMs), doel: doelTekst(b.doelC) });
  if (b?.uitMs != null && b.beginMs <= v.nu + 5 * 60_000) return t('vandaag.buiten.nu', { klok: klokVan(b.uitMs) });
  if (apparatenIn(z.id, v).stukken.length) return t('vandaag.buiten.was');
  return t(dag === 'gisteren' ? 'vandaag.buiten.uit' : 'vandaag.buiten.niets');
}
function uitlegBuiten(z, v) {
  const b = z.vz?.buiten;
  if (b?.uitMs == null) return t('vandaag.buiten.koud', { c: `${nl(z.T(v.nu))}°` });
  const naam = buitenNaam(z.naam);
  const zinnen = [b.beginMs > v.nu + 5 * 60_000 ? t('vandaag.buiten.gaat', { naam, begin: klokVan(b.beginMs), uit: klokVan(b.uitMs) }) : t('vandaag.buiten.gaatUit', { naam, uit: klokVan(b.uitMs) })];
  if (b.uitMs + UUR <= v.tot) zinnen.push(t('vandaag.buiten.koelt', { c: `${nl(z.T(b.uitMs + UUR), 0)}°` }));
  return zinnen.join(' ');
}

function karakter(z, lijst) {
  const k = z.model?.k;
  if (k == null) return t('vandaag.karakter.leert');
  const ks = lijst.filter((x) => !x.buiten).map((x) => x.model?.k).filter((x) => x != null);
  if (ks.length >= 2 && k === Math.min(...ks)) return t('vandaag.karakter.langst');
  if (ks.length >= 2 && k === Math.max(...ks)) return t('vandaag.karakter.snelst');
  return t('vandaag.karakter.goed');
}

/** De uitleg onder het karakter: wat er morgenochtend is, en wat het apparaat doet. */
function uitleg(z, v) {
  if (dag === 'gisteren') {
    const vals = z.voorbij.filter(([tMs]) => tMs >= v.van && tMs <= v.tot).map(([, c]) => c);
    return vals.length ? t('vandaag.uitleg.gisteren', { min: nl(Math.min(...vals)), max: nl(Math.max(...vals)) }) : '';
  }
  if (z.buiten && z.vz) return uitlegBuiten(z, v);
  if (!z.vz) return t(vooruit == null ? 'vandaag.uitleg.geenModel' : 'vandaag.uitleg.geenVooruit');
  const ochtend = v.middernacht + 7.5 * UUR;
  const zinnen = [t('vandaag.uitleg.ochtend', { klok: klokVan(ochtend), c: nl(z.T(ochtend)) })];
  const apparaat = z.vz.verwarmt ?? z.vz.koelt;
  if (apparaat) {
    const kaal = op(z.kaal, ochtend);
    if (kaal != null && Math.abs(kaal - z.T(ochtend)) >= 0.2) zinnen.push(t('vandaag.uitleg.zonder', { naam: apparaat.naam, c: nl(kaal) }));
    const nuAan = (z.vz.aan ?? []).find((a) => a.vanMs <= v.nu + 5 * 60_000 && a.totMs > v.nu);
    const volgende = (z.vz.aan ?? []).find((a) => a.vanMs > v.nu + 5 * 60_000);
    if (nuAan) zinnen.push(t(regeltHier(z.id) ? 'vandaag.uitleg.nuAan' : 'vandaag.uitleg.zouNuAan', { naam: apparaat.naam, klok: klokVan(nuAan.totMs) }));
    else if (volgende) zinnen.push(t(regeltHier(z.id) ? 'vandaag.uitleg.gaatAan' : 'vandaag.uitleg.zouAan', { naam: apparaat.naam, klok: klokVan(volgende.vanMs) }));
  } else if ((z.vz.aan ?? []).some((a) => a.soort === 'gewoonlijk')) {
    // Verwarmen dat SunArc niet ziet, zoals gewoonlijk (besluit 406).
    const kaal = op(z.kaal, ochtend);
    if (kaal != null && Math.abs(kaal - z.T(ochtend)) >= 0.2) zinnen.push(t('vandaag.uitleg.zonder', { naam: t('vandaag.deVerwarming'), c: nl(kaal) }));
    const nuAan = z.vz.aan.find((a) => a.vanMs <= v.nu + 5 * 60_000 && a.totMs > v.nu);
    const volgende = z.vz.aan.find((a) => a.vanMs > v.nu + 5 * 60_000);
    if (nuAan) zinnen.push(t('vandaag.uitleg.gewoonlijkNu', { klok: klokVan(nuAan.totMs) }));
    else if (volgende) zinnen.push(t('vandaag.uitleg.gewoonlijk', { klok: klokVan(volgende.vanMs) }));
  } else zinnen.push(t('vandaag.uitleg.niets'));
  if (z.kamer) zinnen.push(t('vandaag.uitleg.alleenMeter'));
  return zinnen.join(' ');
}

/**
 * De ladder bij de open kamer (besluit 414): links een smalle schaal in de kleuren van de temperatuur met de hele
 * graden, en in de lijn een stip bij de laagste en de hoogste stand van de dag, met de tijd erbij.
 */
function ladderSvg(z, v, m) {
  const { X0, X1, y0, ch, ly, midden, half, x, smal } = m;
  const lo = midden - half;
  const hi = midden + half;
  const boven = y0 + 4;
  const onder = y0 + ch - 2;
  // Van 6 tot 19 graden is te veel voor een streep per graad: dan elke vijf.
  const graden = [];
  for (let c = Math.ceil(lo); c <= Math.floor(hi); c++) if ((hi - lo < 9 || c % 5 === 0) && ly(c) >= boven && ly(c) <= onder) graden.push(c);
  let s = '';
  for (const c of graden) s += `<line x1="${X0}" x2="${X1}" y1="${ly(c).toFixed(1)}" y2="${ly(c).toFixed(1)}" stroke="#fff" stroke-opacity="0.06"/>`;
  // Op de telefoon staat de grafiek tegen de rand: de schaal en de getallen dan binnen het vak.
  const bx = smal ? X0 + 2 : X0 - 16;
  const gid = `ladder-${String(z.id).replace(/[^a-z0-9]/gi, '')}`;
  s += `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="${ly(hi).toFixed(1)}" y2="${ly(lo).toFixed(1)}" gradientUnits="userSpaceOnUse">${[0, 0.25, 0.5, 0.75, 1].map((f) => `<stop offset="${f}" stop-color="${kleur(hi - f * (hi - lo))}"/>`).join('')}</linearGradient></defs>`;
  s += `<rect x="${bx}" y="${Math.max(boven, ly(hi)).toFixed(1)}" width="5" height="${(Math.min(onder, ly(lo)) - Math.max(boven, ly(hi))).toFixed(1)}" rx="2.5" fill="url(#${gid})"/>`;
  for (const c of graden) s += `<text x="${smal ? bx + 10 : bx - 5}" y="${(ly(c) + 4).toFixed(1)}" text-anchor="${smal ? 'start' : 'end'}" class="doel-t${smal ? ' halo' : ''}">${esc(`${nl(c || 0, 0)}°`)}</text>`;
  const gemeten = z.voorbij.filter(([tMs, c]) => tMs >= v.van && tMs <= v.nu && c != null);
  if (gemeten.length > 2) {
    const hoog = gemeten.reduce((a, b) => (b[1] > a[1] ? b : a));
    const laag = gemeten.reduce((a, b) => (b[1] < a[1] ? b : a));
    if (hoog[1] - laag[1] >= 0.3) {
      const stip = ([tMs, c], erboven) => {
        const px = x(tMs);
        const py = ly(c);
        const anker = px < X0 + 60 ? 'start' : px > X1 - 60 ? 'end' : 'middle';
        // Op de telefoon staan links de graden van de schaal: daar voorbij.
        const tx = anker === 'start' ? Math.max(px + 6, smal ? X0 + 34 : 0) : anker === 'end' ? px - 6 : px;
        return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#fff"/><text x="${tx.toFixed(1)}" y="${(erboven ? py - 10 : py + 18).toFixed(1)}" text-anchor="${anker}" class="sub-licht b halo">${esc(`${nl(c)}° ${klokVan(tMs)}`)}</text>`;
      };
      s += stip(hoog, true) + stip(laag, ly(laag[1]) + 22 > onder);
    }
  }
  return s;
}

function stats(z) {
  const m = z.model;
  const uit = [];
  // Hoe snel de kamer nu zakt zonder iets aan (besluit 414): per uur, net als de apparaten ernaast.
  const nu = Date.now();
  const T = z.T(nu);
  const buiten = buitenOp(nu, { nu });
  if (m?.k != null && T != null && buiten != null) {
    const perUur = m.k * (T - buiten);
    uit.push([`${perUur >= 0 ? '−' : '+'}${nl(Math.abs(perUur), 2)}°`, t('vandaag.stat.zonder', { wat: t(perUur >= 0 ? 'vandaag.deVerwarming' : 'motor.dag.leg.koel'), c: nl(buiten) })]);
  } else uit.push(['–', t('vandaag.stat.vastLeert')]);
  const apparaat = z.vz?.verwarmt ?? z.vz?.koelt ?? (m?.apparaten ?? []).filter((a) => a.perUur != null).sort((a, b) => b.kwartieren - a.kwartieren)[0];
  const verborgen = m?.verborgen;
  // Nog niet geleerd (besluit 417): vooruit rekent met een schatting, hier staat dat hij nog leert.
  if (apparaat?.geschat) uit.push(['–', t('vandaag.stat.leertNog', { naam: apparaat.naam })]);
  else if (apparaat?.perUur != null) uit.push([`${apparaat.perUur > 0 ? '+' : '−'}${nl(Math.abs(apparaat.perUur))}°`, t('vandaag.stat.perUur', { naam: apparaat.naam })]);
  else if (verborgen) uit.push([`+${nl(verborgen.perUur)}°`, t('vandaag.stat.perUur', { naam: t('vandaag.deVerwarming') })]);
  else uit.push(['–', z.buiten && m?.apparaten?.[0] ? t('vandaag.stat.leertNog', { naam: m.apparaten[0].naam }) : t('vandaag.stat.geenApparaat')]);
  // Buiten telt de zon niet mee in wat hij leert.
  if (z.buiten) return uit;
  uit.push(m?.zonPerKw != null && m.zonPerKw > 0 && m.zeker?.zon >= 2 ? [`+${nl(m.zonPerKw, 2)}°`, t('vandaag.stat.zon')] : ['–', t('vandaag.stat.zonLeert')]);
  return uit;
}

function verhaalHtml(z, lijst, v, tNu, momenten) {
  if (!z) return `<p class="klein">${esc(t(bezig.vandaag ? 'algemeen.laden' : 'vandaag.geenKamers'))}</p>`;
  const werkt = z.model?.zeker?.afkoelen >= 2 && ((z.model?.apparaten ?? []).some((a) => a.perUur != null) || z.model?.verborgen != null);
  const sinds = thermisch?.sindsMs ? taal.datum(new Date(thermisch.sindsMs), { day: 'numeric', month: 'long' }) : null;
  const morgenZin = (() => {
    const m = weer?.dagen?.[0];
    return dag === 'morgen' && m?.verwachtKwh != null && app.huisSoort()?.zon !== false ? t(m.tekst ? 'vandaag.morgenVerwachtTekst' : 'vandaag.morgenVerwacht', { kwh: nl(m.verwachtKwh), tekst: m.tekst?.toLowerCase() }) : '';
  })();
  // Wat er komt na de schuif, of anders wat er daarvoor gebeurde.
  let komt = momenten.filter((m) => m.tMs > tNu + 30_000).slice(0, 3);
  let kop = t('vandaag.watErKomt');
  if (!komt.length) {
    komt = momenten.filter((m) => m.tMs <= tNu).slice(-3).reverse();
    kop = t('vandaag.daarvoor');
  }
  return `<div class="vh-kop"><span class="vh-naam">${esc(z.naam)}</span>${z.buiten && !z.model ? '' : `<span class="vh-stand${werkt ? ' werkt' : ''}"><i></i>${esc(t(werkt ? 'vandaag.werkt' : 'kan.stand.leert'))}</span>`}</div>
    <h2 class="vh-zin">${esc(z.buiten ? karakterBuiten(z, v) : karakter(z, lijst))}</h2>
    <p class="vh-uitleg">${esc([uitleg(z, v), morgenZin].filter(Boolean).join(' '))}</p>
    ${z.buiten && !z.model ? '' : `<div class="vh-stats">${stats(z).map(([g, s]) => `<div><b>${esc(g)}</b><span>${esc(s)}</span></div>`).join('')}</div>`}
    ${z.model?.rustUren && sinds ? `<details class="vh-hoe" data-hoe${hoeOpen ? ' open' : ''}><summary>${esc(t('vandaag.hoe'))}</summary><p>${esc(t('vandaag.hoeUitleg', { uren: Math.round(z.model.rustUren), datum: sinds }))}${z.model.k != null ? ` ${esc(halfDagen(z.model.k) > BINNEN_DAGEN ? t('vandaag.hoeBinnen') : t('vandaag.hoeHalf', { n: nl(halfDagen(z.model.k)) }))}` : ''}</p></details>` : ''}
    ${komt.length ? `<div class="komt"><h3>${esc(kop)}</h3><ul>${komt.map((m) => `<li class="${m.plan ? 'plan' : ''}"><time>${esc(klokVan(m.tMs))}</time><div>${esc(m.kop)}<span>${esc(m.zin)}</span></div></li>`).join('')}</ul></div>` : ''}`;
}

/* ------------------------------------------------------------ tekenen */

/** Het moment bij de schuif: het dichtstbij binnen 25 minuten, of op nu het laatste. */
function momentBij(momenten, tNu, v) {
  let best = null;
  for (const m of momenten) if (Math.abs(m.tMs - tNu) < 25 * 60_000 && (!best || Math.abs(m.tMs - tNu) < Math.abs(best.tMs - tNu))) best = m;
  if (!best && Math.abs(tNu - v.nu) < 60_000) best = momenten.filter((m) => m.tMs <= v.nu).at(-1) ?? null;
  return best;
}

function tekenNu() {
  app.schaal();
  app.luchtVan(zon, state?.bewoner?.stromen?.zonKw ?? 0);
  const v = venster();
  const blok = app.telStand() ? '#tel' : '#wand';
  const doos = document.querySelector(blok);
  // De knoppen: welke aan staat, volgt de schuif.
  const tNu = v ? Math.max(v.van, Math.min(v.tot, gekozenT ?? v.nu)) : null;
  // Vanaf middernacht Morgen, net als de kop erboven (besluit 418).
  const welk = dag === 'gisteren' ? 'gisteren' : v && tNu >= v.middernacht ? 'morgen' : 'vandaag';
  $$('[data-wissel]').forEach((el) => (el.innerHTML = ['gisteren', 'vandaag', 'morgen'].map((k) => `<button type="button" data-dag="${k}" aria-pressed="${k === welk}">${esc(t(`vandaag.${k}`))}</button>`).join('')));
  const linten = doos.querySelector('[data-linten]');
  const verhaal = doos.querySelector('[data-verhaal]');
  const moment = doos.querySelector('[data-moment]');
  const laadt = !v || (dag === 'gisteren' && !dagen.gisteren && bezig.gisteren);
  if (laadt) {
    linten.innerHTML = `<text x="16" y="40" class="sub-licht">${esc(t(bezig[dag === 'gisteren' ? 'gisteren' : 'vandaag'] || !v ? 'algemeen.laden' : 'vandaag.nietsGelogd'))}</text>`;
    moment.textContent = t(bezig.vandaag || bezig.gisteren ? 'algemeen.laden' : 'vandaag.nietsGelogd');
    verhaal.innerHTML = '';
    doos.querySelector('[data-wanneer]').textContent = '';
    doos.querySelector('[data-bij]').textContent = '';
    return;
  }
  const lijst = kamerLijst(v);
  const kamer = lijst.some((z) => z.id === gekozenKamer) ? gekozenKamer : lijst[0]?.id ?? null;
  const momenten = alleMomenten(v);
  const toek = tNu > v.nu + 60_000;

  // De kop: waar de schuif staat, en buiten.
  const opNu = Math.abs(tNu - v.nu) < 60_000 && dag !== 'gisteren';
  const wanneer = doos.querySelector('[data-wanneer]');
  wanneer.textContent = opNu ? t('vandaag.nuKlok', { klok: klokVan(tNu) }) : tNu >= v.middernacht && dag !== 'gisteren' ? t('vandaag.morgenKlok', { klok: klokVan(tNu) }) : tNu < v.middernacht && dag === 'gisteren' ? t('vandaag.gisterenKlok', { klok: klokVan(tNu) }) : klokVan(tNu);
  wanneer.classList.toggle('toekomst', toek);
  const buitenC = buitenOp(tNu, v);
  // Op de telefoon past het label van de zon niet in de strook: daar staat de zon in de kop (besluit 418).
  const zp = app.telStand() && app.huisSoort()?.zon !== false ? zonPunten(v) : null;
  const zonKw = zp ? (toek ? op(zp.komt, tNu) : op(zp.echt, tNu)) : null;
  const metKw = zonKw != null && zonKw > 0.01;
  doos.querySelector('[data-bij]').textContent = buitenC == null
    ? ''
    : t(toek ? (metKw ? 'vandaag.buitenZonVerwacht' : 'vandaag.buitenVerwacht') : metKw ? 'vandaag.buitenZonGemeten' : 'vandaag.buitenGemeten', { c: nl(buitenC), kw: metKw ? nl(zonKw, 2) : '' });
  const terug = doos.querySelector('[data-terug]');
  if (terug) terug.hidden = opNu || dag === 'gisteren';

  // Het moment bij de schuif.
  const m = momentBij(momenten, tNu, v);
  moment.className = `moment${m?.plan ? ' plan' : ''}${m ? '' : ' leeg'}`;
  moment.innerHTML = m
    ? `<time>${esc(klokVan(m.tMs))}</time><i style="--kleur: ${m.plan ? VIOLET : GRIJS}"></i><b>${esc(m.kop)}</b><span>${esc(m.zin)}</span>`
    : esc(lijst.length ? t(app.telStand() ? 'vandaag.veeg' : 'vandaag.sleep') : t('vandaag.nogNietsPunt'));

  // De linten, zo groot als het vak: op de wand vult de tekening de hoogte, op de telefoon de breedte.
  const smal = app.telStand();
  const vak = linten.getBoundingClientRect();
  const H = smal ? TEL : wandHoogte(lijst.length) + (lijst.length > 6 ? buitenKop(lijst) : 0);
  const W = smal ? 360 : Math.max(Math.round((640 * H) / 630), Math.round((H * (vak.width || 760)) / (vak.height || 630)));
  linten.setAttribute('viewBox', `0 0 ${W} ${H}`);
  linten.setAttribute('aria-valuetext', wanneer.textContent);
  linten.innerHTML = lijst.length ? lintenSvg(v, smal ? lijst.filter((z) => z.id === kamer) : lijst, momenten, kamer, tNu, { W, H, smal, sleutel: smal ? 't' : 'w' }) : `<text x="16" y="40" class="sub-licht">${esc(t('vandaag.geenKamers'))}</text>`;
  // De andere kamers op de telefoon: een eigen vak onder het verhaal; een tik opent er een.
  const vakAndere = doos.querySelector('[data-anderevak]');
  if (vakAndere) {
    const andere = lijst.filter((z) => z.id !== kamer);
    vakAndere.hidden = !andere.length;
    const hoog = 60 + andere.length * LINT + buitenKop(andere);
    const svg = vakAndere.querySelector('[data-andere]');
    svg.setAttribute('viewBox', `0 0 360 ${hoog}`);
    svg.innerHTML = andere.length ? lintenSvg(v, andere, momenten, kamer, tNu, { W: 360, H: hoog, smal, rest: true, sleutel: 'a' }) : '';
  }
  lintMaat = { W, smal, van: v.van, tot: v.tot, nu: v.nu };
  const legenda = doos.querySelector('[data-legenda]');
  if (legenda) legenda.innerHTML = lijst.length ? legendaHtml(lijst, v) : '';

  // Het kleine huis (alleen op de wand) en het verhaal.
  const huis = doos.querySelector('[data-huis]');
  if (huis) {
    huis.innerHTML = huisSvg(lijst, kamer, tNu);
    const b = doos.querySelector('[data-buiten]');
    if (b) b.textContent = buitenC == null ? '' : t('vandaag.buiten', { c: nl(buitenC) });
  }
  verhaal.innerHTML = verhaalHtml(lijst.find((z) => z.id === kamer), lijst, v, tNu, momenten);
}

/** Wat de kleuren en lijnen zijn, in één regel onder de linten. */
function legendaHtml(lijst, v) {
  const gewoonlijk = v.metPlan && lijst.some((z) => (z.vz?.aan ?? []).some((a) => a.soort === 'gewoonlijk'));
  // De schaal begint bij de kou van buiten als er zo'n ruimte bij staat, anders bij de kamers.
  const buiten = lijst.some((z) => z.buiten);
  const lo = STOPS[buiten ? 0 : 2][0];
  const hi = STOPS.at(-1)[0];
  const deel = (cls, tekst) => `<span><i class="${cls}"></i>${esc(tekst)}</span>`;
  return [
    `<span><b>${esc(`${nl(Math.round(lo), 0)}°`)}</b><i class="lg-schaal${buiten ? ' lg-koud' : ''}"></i><b>${esc(`${nl(Math.round(hi), 0)}°`)}</b></span>`,
    deel('lg-lijn', t('ht.gemeten')),
    ...(v.metPlan ? [deel('lg-lijn lg-stip', t('vandaag.verwacht'))] : []),
    deel('lg-strook', t('vandaag.legenda.draaide')),
    ...(gewoonlijk ? [deel('lg-strook lg-gewoon', t('vandaag.legenda.gewoonlijk'))] : []),
    ...(v.metPlan ? [deel('lg-strook lg-zou', t(state?.bewoner?.regelt?.length ? 'vandaag.legenda.plan' : 'vandaag.legenda.zou'))] : []),
  ].join('');
}

/** Buiten op een moment: gemeten uit het weer per uur, of de buitentemperatuur van nu. */
function buitenOp(tMs, v) {
  const uren = (weer?.vandaag?.uren ?? []).filter((u) => u.buitenC != null).map((u) => [u.tMs, u.buitenC]);
  const nuC = state?.buitenC ?? state?.explanation?.outdoorTemperatureC ?? weer?.vandaag?.buitenC ?? null;
  if (Math.abs(tMs - v.nu) < 30 * 60_000 || !uren.length) return nuC;
  if (tMs < v.nu) return tMs < uren[0][0] - UUR ? null : op(uren, tMs);
  return op(uren, tMs);
}

/* ------------------------------------------------------- de schuif */

/** Hoe de linten nu getekend zijn, om een vinger naar een tijd te vertalen. */
let lintMaat = null;

function tijdBij(svg, clientX) {
  if (!lintMaat) return null;
  const r = svg.getBoundingClientRect();
  const px = ((clientX - r.left) / r.width) * lintMaat.W;
  const X0 = lintMaat.smal ? 6 : 152;
  const X1 = lintMaat.W - (lintMaat.smal ? 6 : 16);
  if (px < X0 - 10) return null;
  const tMs = lintMaat.van + ((px - X0) / (X1 - X0)) * (lintMaat.tot - lintMaat.van);
  const geknipt = Math.max(lintMaat.van, Math.min(lintMaat.tot, tMs));
  // Dicht bij nu: op nu, zodat de schuif de klok weer volgt.
  if (Math.abs(geknipt - lintMaat.nu) < 9 * 60_000 && dag !== 'gisteren') return null;
  return Math.round(geknipt / (5 * 60_000)) * 5 * 60_000;
}

/* -------------------------------------------------------------- starten */

/** Gebundeld: hooguit één keer per beeld (basis.js). */
const teken = app.gebundeld(tekenNu);
addEventListener('standwissel', teken);
addEventListener('resize', teken);

app.start('vandaag');

/** Een kamer uit "Andere kamers": hij staat dan bovenaan, en het beeld gaat erheen. */
function opent(kamer) {
  gekozenKamer = kamer;
  teken();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const vak = document.querySelector('#tel .linten');
    scrollTo({ top: Math.max(0, vak.getBoundingClientRect().top + scrollY - 12), behavior: 'smooth' });
  }));
}

let greep = null;
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest?.('[data-linten]');
  if (!svg) return;
  greep = { svg, x: e.clientX, y: e.clientY, kamer: e.target.closest('[data-kamer]')?.dataset.kamer ?? null, sleept: false, id: e.pointerId };
  try {
    // Op de telefoon niet vastpakken: gaat de vinger op of neer, dan schuift de pagina.
    if (!app.telStand()) svg.setPointerCapture(e.pointerId);
  } catch {
    // Een nagebootste vinger zonder vastpakken: dan gewoon volgen.
  }
});
document.addEventListener('pointermove', (e) => {
  if (!greep || e.pointerId !== greep.id) return;
  const opzij = Math.abs(e.clientX - greep.x);
  if (!greep.sleept && opzij > 6 && (!app.telStand() || opzij > Math.abs(e.clientY - greep.y))) greep.sleept = true;
  if (greep.sleept) {
    gekozenT = tijdBij(greep.svg, e.clientX);
    teken();
  }
});
document.addEventListener('pointerup', (e) => {
  if (!greep || e.pointerId !== greep.id) return;
  const g = greep;
  greep = null;
  if (g.sleept) return;
  // Een korte tik: op een andere kamer kiest hem, anders de schuif erheen.
  if (app.telStand()) {
    if (Math.abs(e.clientY - g.y) > 8) return;
    if (g.svg.matches('[data-andere]')) {
      if (g.kamer) opent(g.kamer);
      return;
    }
    gekozenT = tijdBij(g.svg, e.clientX);
  } else if (g.kamer && g.kamer !== gekozenKamer) gekozenKamer = g.kamer;
  else gekozenT = tijdBij(g.svg, e.clientX);
  teken();
});
document.addEventListener('pointercancel', () => (greep = null));

document.addEventListener('click', async (e) => {
  const knop = e.target.closest('[data-dag]');
  if (knop) {
    const naar = knop.dataset.dag;
    const v0 = dagen.vandaag;
    if (naar === 'gisteren') {
      dag = 'gisteren';
      gekozenT = v0 ? v0.vanMs - 6 * UUR : null;
    } else {
      dag = 'vandaag';
      // Morgen: de schuif op de ochtend; Vandaag: op nu.
      gekozenT = naar === 'morgen' && v0 ? v0.vanMs + 31.5 * UUR : null;
    }
    // Eerst de dag laten zien, dan pas ophalen: het lezen van een hele dag kan even duren.
    const klaar = dag === 'gisteren' ? laadGisteren() : null;
    teken();
    if (klaar) await klaar.then(teken);
    return;
  }
  if (e.target.closest('[data-terug]')) {
    gekozenT = null;
    teken();
    return;
  }
  // Een kamer in het kleine huis.
  const k = e.target.closest('[data-huis] [data-kamer]');
  if (k) {
    gekozenKamer = k.dataset.kamer;
    teken();
  }
});
document.addEventListener('keydown', (e) => {
  const svg = e.target.closest?.('[data-linten]');
  const kamer = e.target.closest?.('[data-kamer]');
  if (kamer && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    if (kamer.closest('[data-andere]')) return opent(kamer.dataset.kamer);
    gekozenKamer = kamer.dataset.kamer;
    teken();
    return;
  }
  if (svg && lintMaat && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    const nu = gekozenT ?? lintMaat.nu;
    const stap = (e.key === 'ArrowRight' ? 1 : -1) * KWARTIER;
    gekozenT = Math.max(lintMaat.van, Math.min(lintMaat.tot, Math.round((nu + stap) / KWARTIER) * KWARTIER));
    teken();
  }
});
void laadAlles();
setInterval(() => void laadAlles(), 60_000);
// In het voorbeeldhuis verschuift de klok (besluit 237): dan meteen vers.
addEventListener('voorbeeldklok', () => void laadAlles());
app.live((nieuw) => {
  state = nieuw;
  teken();
});
