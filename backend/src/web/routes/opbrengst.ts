/**
 * Opbrengst, vandaag, de zon en het weer (besluiten 71, 102, 105 en 125).
 *
 * Geknipt uit server.ts (besluit 180): letterlijk, met de
 * context `d` in plaats van de webserver zelf.
 */

import type { ServerResponse } from 'node:http';
import type { SiteConfig } from '../../core/model.js';
import { todayInLang } from '../today.js';
import { SolarHistory, learnSolar } from '../solar-learn.js';
import { PERIODS, periodRange, yearStartOf, yieldReport, type PeriodKind, type YieldReport } from '../yield.js';
import { accuInPrefs, metTellersUitHA, type AccuMeters } from '../energy.js';
import { partsIn, zonedMidnight, zonedTime } from '../today.js';
import type { AskContext, Lang } from '../assistant.js';
import type { PeriodeCijfers } from '../assistant-types.js';
import { periodeDatum, type Periode } from '../periodevraag.js';
import { sunReport } from '../sun.js';
import { expectedAndActual, expectedTotal, weatherInLang, type ExpectedTotal } from '../weather.js';
import { startOfLocalDay } from '../today.js';
import { readJson, sendJson } from '../http.js';
import { leesReden } from '../sluipverbruik.js';
import { isDal } from '../tarief.js';
import { taalVan, type Diensten, type Verzoek } from '../diensten.js';
import { accuJaar, bewaarAccu, leesAccu } from '../accu.js';
import { KAMER, ThermischLeer, kamersMetAlleenMeter } from '../thermisch.js';
import { buitenUit, vooruitKijken, zonUit } from '../vooruit.js';
import { buitenStukken, vooruitBuiten } from '../buitenklimaat.js';
import { algemeen } from '../../taal/getal.js';

/** De routes van dit onderwerp; waar als het verzoek hier is afgehandeld. */
export async function opbrengstRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, url, path } = v;
  const logDir = d.options.logDir;
  if (path === '/api/opbrengst') {
    await opbrengstRoute(d, res, url.searchParams, taalVan(url.searchParams.get('taal') ?? req.headers['x-taal']));
    return true;
  }

  /*
   * Per dak (besluit 254, stap 5): per vlak de kWh van dezelfde periode als
   * Opbrengst, en wat een paneel daar opleverde.
   */
  if (path === '/api/opbrengst/daken') {
    const config = d.config();
    const settings = d.options.energy?.store.current;
    const soort = (url.searchParams.get('soort') ?? 'maand') as PeriodKind;
    if (config == null || d.options.dakenOpbrengst == null || !PERIODS.includes(soort)) {
      sendJson(res, 503, { wachten: 'Per dak staat niet aan' });
      return true;
    }
    const p = partsIn(Date.now(), config.timezone);
    const datum = url.searchParams.get('datum') ?? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
    const range = periodRange(soort, datum, config.timezone, yearStartOf(settings?.prijzen.contractStart ?? null));
    if (range == null) {
      sendJson(res, 400, { fout: 'datum is een dag als "2026-10-07"' });
      return true;
    }
    try {
      const uit = await d.options.dakenOpbrengst(range.startMs, range.endMs);
      sendJson(res, 200, { vlakken: uit?.vlakken ?? [], achter: uit?.achter ?? null });
    } catch {
      sendJson(res, 502, { fout: 'De statistiek van Home Assistant gaf geen antwoord.' });
    }
    return true;
  }

  /*
   * De goedkope uren van vandaag (besluit 196): de daluren van het contract,
   * per uur, met beide prijzen. Leeg zonder daltarief.
   */
  if (path === '/api/goedkoop') {
    const config = d.config();
    if (config == null) {
      sendJson(res, 503, { wachten: 'nog geen configuratie' });
      return true;
    }
    sendJson(res, 200, goedkoopVandaag(config.timezone, d.options.energy?.store.current?.prijzen ?? null, Date.now()));
    return true;
  }

  /*
   * Een thuisbatterij op je eigen uren (besluit 230): het afgelopen jaar per
   * uur nagerekend, welke maat past en wanneer hij bijsprong. Een jaar per uur
   * is zwaar, dus een paar uur bewaard (ook op schijf, voor na een herstart),
   * en op de achtergrond: wie Wat je huis kan opent, wacht er niet op, en de
   * volgende pagina ook niet. Tot de eerste som klaar is: 202 met wachten; een
   * oude som blijft gelden tot de nieuwe er is. Geen 503 (F7, besluit 389): de
   * browser zet elk foutantwoord rood in de console, en dit is geen fout maar
   * "nog niet". Zonder Opbrengst of zonder teruglevering: null, er is niets.
   */
  if (path === '/api/accu') {
    const config = d.config();
    const energy = d.options.energy;
    const settings = energy?.store.current;
    if (config == null || energy == null || settings == null) {
      sendJson(res, 200, null);
      return true;
    }
    // Na een herstart (elke uitrol) eerst de bewaarde som: dan staan de cijfers er meteen, en rekent de nieuwe op de achtergrond.
    d.accuGelezen ??= leesAccu(logDir).then((b) => {
      d.accu ??= b;
    });
    await d.accuGelezen;
    const now = Date.now();
    const sleutel = JSON.stringify(settings.net);
    const zelfde = d.accu?.sleutel === sleutel;
    if ((!zelfde || now - d.accu!.atMs > 6 * 3_600_000) && !d.accuBezig) {
      d.accuBezig = accuJaar(energy.source, settings, config.timezone, now)
        .then(async (som) => {
          d.accu = { sleutel, atMs: Date.now(), som };
          await bewaarAccu(logDir, d.accu).catch(() => undefined);
        })
        .catch(() => {
          // Home Assistant gaf de statistiek niet: de volgende vraag probeert het opnieuw.
        })
        .finally(() => {
          d.accuBezig = null;
        });
    }
    if (d.accu == null || d.accu.sleutel !== sleutel) {
      sendJson(res, 202, { wachten: 'de som van een thuisbatterij loopt nog' });
      return true;
    }
    // Er ging niets naar het net, dus een batterij heeft niets te bewaren.
    sendJson(res, 200, d.accu.som ?? null);
    return true;
  }

  /*
   * Het sluipverbruik (besluit 192): elke nacht, het gemiddelde, wat het kost,
   * en wat opviel. POST bewaart wat de bewoner over een reeks zegt (besluit 88).
   */
  // De laatste nacht als lijn (het blad Sluipverbruik op Thuis): het verbruik per vijf minuten.
  if (path === '/api/sluipverbruik/nacht') {
    const s = d.options.sluipverbruik;
    const n = s ? await s.nacht().catch(() => null) : null;
    if (n) sendJson(res, 200, n);
    else sendJson(res, 503, { wachten: 'nog geen nacht' });
    return true;
  }
  // Hoeveel nachten er al gemeten zijn: Energie telt af tot het eerste verslag. Null zonder slimme meter.
  if (path === '/api/sluipverbruik/nachten') {
    sendJson(res, 200, (await d.options.sluipverbruik?.telling().catch(() => null)) ?? null);
    return true;
  }
  if (path === '/api/sluipverbruik') {
    const s = d.options.sluipverbruik;
    if (s == null) {
      sendJson(res, 503, { wachten: 'zonder slimme meter is er geen sluipverbruik' });
      return true;
    }
    if (v.method === 'POST') {
      let body: unknown;
      try {
        body = await readJson(req);
      } catch (error) {
        sendJson(res, 400, { fout: (error as Error).message });
        return true;
      }
      const t = leesReden(body);
      if (!t.ok) {
        sendJson(res, 400, { fout: t.reden });
        return true;
      }
      await s.zeg(t.dag, t.reden);
    }
    const rapport = await s.rapport().catch(() => null);
    if (rapport == null) {
      sendJson(res, 503, { wachten: 'nog geen week aan nachten van de slimme meter' });
      return true;
    }
    sendJson(res, 200, rapport);
    return true;
  }

  /*
   * Vandaag, voor de bewonersweergave (besluit 71): de zon per kwartier,
   * wanneer elk apparaat draaide en de besluiten van vandaag. Leest het
   * logboek, dus alleen waar er gelogd wordt.
   */
  if (path === '/api/vandaag') {
    const config = d.config();
    if (logDir == null || config == null) {
      sendJson(res, 503, { wachten: 'er wordt niet gelogd, dus er is geen dag om te tonen' });
      return true;
    }
    try {
      // ?dag=gisteren: de hele dag ervoor, in dezelfde vorm. Kwartieren zonder eigen meting uit Home Assistant.
      const rapport = await d.vandaag(url.searchParams.get('dag') === 'gisteren');
      if (rapport == null) throw new Error('geen logboek');
      // Een ruimte buiten (besluit 432) alleen als de bewoner dat wil: als er die dag iets gebeurt, altijd of nooit.
      const b = d.options.buiten;
      await b?.klaar();
      const eindMs = url.searchParams.get('dag') === 'gisteren' ? rapport.totMs : morgenOm(rapport.totMs, config.timezone, 9);
      const zones = rapport.zones.flatMap((z) => {
        if (!z.buiten) return [z];
        const kamer = z.zoneId.slice(KAMER.length);
        const mag = b?.kanOpVandaag().find((r) => r.id === kamer);
        return b && mag && b.tonen(kamer, rapport.vanMs, eindMs) ? [{ ...z, naam: mag.naam, aan: b.beurten(kamer, rapport.vanMs, rapport.totMs) }] : [];
      });
      sendJson(res, 200, todayInLang({ ...rapport, zones }, config, taalVan(url.searchParams.get('taal') ?? req.headers['x-taal'])));
    } catch (error) {
      sendJson(res, 500, { fout: (error as Error).message });
    }
    return true;
  }

  /*
   * Hoe je huis warmte vasthoudt (besluit 231): per zone hoe snel hij afkoelt,
   * wat de zon doet en wat elk apparaat doet, uit het logboek. Elke nacht op de
   * achtergrond uitgerekend; hier meteen wat er bewaard is, of
   * null zolang de eerste berekening nog loopt.
   */
  if (path === '/api/thermisch') {
    const config = d.config();
    if (logDir == null || config == null) {
      sendJson(res, 503, { wachten: 'er wordt niet gelogd, dus er is niets om van te leren' });
      return true;
    }
    d.thermisch ??= new ThermischLeer({ logDir });
    try {
      const bewaard = await d.thermisch.bewaard();
      // Nog nooit uitgerekend: alvast beginnen, zonder erop te wachten.
      if (bewaard == null) {
        const huis = d.options.house?.();
        const cv = huis?.cv ? { ketel: huis.cv.ketel, knoppen: huis.cv.knoppen } : null;
        void d.thermisch.bijwerken(config, cv, kamersMetAlleenMeter(huis?.etages ?? [])).catch(() => undefined);
      }
      sendJson(res, 200, bewaard);
    } catch (error) {
      sendJson(res, 500, { fout: (error as Error).message });
    }
    return true;
  }

  /*
   * Vooruit kijken (besluit 405): wat SunArc per kamer zou doen tot morgen
   * 09:00, en hoe warm het dan wordt, voor Vandaag. Null zolang het model
   * nog niets heeft uitgerekend.
   */
  if (path === '/api/vooruit') {
    const config = d.config();
    if (logDir == null || config == null) {
      sendJson(res, 503, { wachten: 'er wordt niet gelogd, dus er is niets om van te leren' });
      return true;
    }
    d.thermisch ??= new ThermischLeer({ logDir });
    try {
      const thermisch = await d.thermisch.bewaard();
      if (thermisch == null) {
        sendJson(res, 200, null);
        return true;
      }
      const nuMs = Date.now();
      const snap = d.options.latest();
      const weer = await d.weatherNow();
      const temps: Record<string, number | null> = {};
      for (const z of snap?.explanation.perZone ?? []) temps[z.zoneId] = z.temperatureC;
      // Kamers met alleen een meter (besluit 406): de temperatuur uit het huis.
      for (const k of kamersMetAlleenMeter(d.options.house?.()?.etages ?? [])) temps[KAMER + k.id] = k.temperatuurC;
      const nuC = snap?.explanation.outdoorTemperatureC ?? null;
      const metWeer = 'wachten' in weer ? null : weer;
      const cv = d.options.house?.()?.cv ?? null;
      const uit = vooruitKijken({
        nuMs,
        totMs: morgenOm(nuMs, config.timezone, 9),
        config,
        thermisch,
        temps,
        buitenC: buitenUit(metWeer?.vandaag.uren ?? [], nuC ?? metWeer?.vandaag.buitenC ?? null),
        zonW: zonUit([...(metWeer?.vandaag.kwartieren ?? []), ...(metWeer?.dagen[0]?.kwartieren ?? [])]),
        cv: cv ? { ketel: cv.ketel, knoppen: cv.knoppen } : null,
        thuis: snap?.explanation.occupied ?? true,
      });
      // De ruimtes buiten (besluit 432), met hun eigen model: wat loopt en wat klaarstaat.
      const b = d.options.buiten;
      await b?.klaar();
      const buitenC = buitenUit(metWeer?.vandaag.uren ?? [], nuC ?? metWeer?.vandaag.buitenC ?? null);
      const hand = d.options.hand?.hand.terugzetten ?? [];
      const buiten = (b?.kanOpVandaag() ?? []).filter((r) => b!.tonen(r.id, startOfLocalDay(nuMs, config.timezone), uit.totMs)).map((r) => {
        // Meestal staat er één apparaat; staan er meer, dan dat met iets te doen.
        const alle = r.klimaat.map((k) => ({ k, ...buitenStukken(b!, k.id, hand, nuMs) }));
        const kies = alle.find((x) => x.stukken.length) ?? alle[0]!;
        return vooruitBuiten({ id: KAMER + r.id, naam: r.naam, nuC: r.temperatuurC!, vanMs: uit.vanMs, totMs: uit.totMs, buitenC, model: b!.model(r.id, b!.plan(kies.k.id)?.voor ?? null), apparaat: kies.k, stukken: kies.stukken, klaarMs: kies.klaarMs });
      });
      sendJson(res, 200, buiten.length ? { ...uit, zones: [...uit.zones, ...buiten] } : uit);
    } catch (error) {
      sendJson(res, 500, { fout: (error as Error).message });
    }
    return true;
  }

  /*
   * De zoninval (besluit 93): waar de zon staat, op welke gevel hij valt, en
   * wat de panelen bij een heldere lucht zouden leveren.
   */
  if (path === '/api/zon') {
    const config = d.config();
    const location = d.options.location?.() ?? null;
    if (location == null) {
      sendJson(res, 503, { wachten: 'de ligging van het huis komt van Home Assistant zodra die verbonden is' });
      return true;
    }
    // Zonder gevels en panelen nog wel de stand van de zon: anders
    // toonde de app nacht midden op de dag, zoals bij Inrichten vóór de stap Zon.
    if (config?.geometry == null) {
      const now = Date.now();
      const zone = config?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
      sendJson(res, 200, { ...sunReport({ facades: [], solarPlanes: [] }, location, now, startOfLocalDay(now, zone)), zonderLigging: true });
      return true;
    }
    // Wat de panelen werkelijk halen, geleerd uit de afgesloten dagen van het
    // logboek. Zonder logboek, of als dat lezen faalt, blijft het een schatting.
    let learned = null;
    if (logDir != null) {
      d.solar ??= new SolarHistory({ logDir });
      try {
        await d.solar.refresh();
      } catch {
        // Dan met wat er al was.
      }
      learned = learnSolar(d.solar.current, config.geometry, location);
    }
    const now = Date.now();
    sendJson(res, 200, sunReport(config.geometry, location, now, startOfLocalDay(now, config.timezone), learned));
    return true;
  }

  /*
   * Het weer van de komende dagen (besluit 105), met wat de panelen dan
   * ongeveer leveren. Alleen om te tonen; de regeling gebruikt het niet.
   */
  if (path === '/api/weer') {
    const uit = await d.weatherNow();
    if ('wachten' in uit) sendJson(res, 202, uit);
    else sendJson(res, 200, weatherInLang(uit, taalVan(url.searchParams.get('taal') ?? req.headers['x-taal'])));
    return true;
  }

  return false;
}

export async function opbrengstRoute(d: Diensten, res: ServerResponse, params: URLSearchParams, lang: Lang): Promise<void> {
  const energy = d.options.energy;
  const config = d.config();
  if (energy == null || config == null) {
    sendJson(res, 503, { wachten: 'Opbrengst staat niet aan' });
    return;
  }
  const settings = energy.store.current;
  if (settings == null) {
    sendJson(res, 409, { fout: 'er zijn nog geen meters ingesteld', instellen: true });
    return;
  }
  const soort = (params.get('soort') ?? 'maand') as PeriodKind;
  if (!PERIODS.includes(soort)) {
    sendJson(res, 400, { fout: `soort is ${PERIODS.join(', ')}` });
    return;
  }
  const now = Date.now();
  const today = partsIn(now, config.timezone);
  const vandaag = `${today.y}-${String(today.m).padStart(2, '0')}-${String(today.d).padStart(2, '0')}`;
  const datum = params.get('datum') ?? vandaag;
  const range = periodRange(soort, datum, config.timezone, yearStartOf(settings.prijzen.contractStart));
  if (range == null) {
    sendJson(res, 400, { fout: 'datum is een dag als "2026-10-07"' });
    return;
  }
  // Per taal (besluit 185): de namen van de periode en de kostenregels staan erin.
  const key = `${soort}:${range.startMs}:${lang}`;
  const hit = d.yieldCache.get(key);
  // Klaar is klaar: uitgerekend na het einde van de periode.
  const fresh = (h: { atMs: number; report: YieldReport }) => h.atMs >= h.report.periode.totMs || now - h.atMs < 120_000;
  // Verwacht naast echt over de dagen van de periode (besluit 137); los van de statistiek.
  const verwacht = await expectedIn(d, range.startMs, range.endMs, config.timezone).catch(() => null);
  if (hit) {
    // Is het bewaarde getal ouder dan twee minuten, dan zegt het antwoord dat er een nieuw aankomt; de pagina haalt dat op.
    const bijwerken = !fresh(hit);
    sendJson(res, 200, { ...hit.report, verwacht, ...(bijwerken ? { bijwerken } : {}) });
    if (bijwerken) void yieldCompute(d, key, soort, datum, now, lang).catch(() => null);
    yieldWarm(d, vandaag, lang);
    return;
  }
  try {
    const report = await yieldCompute(d, key, soort, datum, now, lang);
    if (report == null) {
      sendJson(res, 400, { fout: 'datum is een dag als "2026-10-07"' });
      return;
    }
    sendJson(res, 200, { ...report, verwacht });
    yieldWarm(d, vandaag, lang);
  } catch (error) {
    sendJson(res, 502, { fout: `Home Assistant gaf de statistiek niet: ${(error as Error).message}` });
  }
}

/**
 * Wat de dag ervoor werd verwacht en wat de panelen leverden, opgeteld over
 * de afgesloten dagen tussen twee momenten (besluit 137). Null zonder weer of
 * zonder zulke dagen.
 */
export async function expectedIn(d: Diensten, vanMs: number, totMs: number, timeZone: string): Promise<ExpectedTotal | null> {
  const weather = d.options.weather;
  const logDir = d.options.logDir;
  if (weather == null || logDir == null) return null;
  await weather.log.load();
  if (Object.keys(weather.log.expected).length === 0) return null;
  d.solar ??= new SolarHistory({ logDir });
  if (Object.keys(d.solar.current).length === 0) await d.solar.refresh().catch(() => undefined);
  const p = partsIn(Date.now(), timeZone);
  const today = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  const binnen = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    const middag = zonedMidnight(y!, m!, d!, timeZone) + 12 * 3_600_000;
    return day < today && middag >= vanMs && middag < totMs;
  };
  return expectedTotal(expectedAndActual(weather.log.expected, weather.log.current, d.solar.current, binnen));
}

/**
 * De tellers van de thuisaccu voor Opbrengst (besluit 272): eerst de accu in
 * het Energie-dashboard van Home Assistant, anders wat Energie › Thuisaccu
 * zegt. Leeg zonder accu.
 */
async function accuMetersVan(d: Diensten): Promise<{ accu?: AccuMeters }> {
  const energy = d.options.energy;
  const uitHA = energy ? accuInPrefs(await energy.source.prefs().catch(() => null)) : null;
  if (uitHA) return { accu: uitHA };
  const m = d.options.accu?.meters();
  return m && (m.geladen.length || m.geleverd.length) ? { accu: { geladen: m.geladen, geleverd: m.geleverd, bron: 'sensoren' } } : {};
}

/** Rekent één periode uit, één keer tegelijk per periode, en bewaart hem. */
export function yieldCompute(d: Diensten, key: string, soort: PeriodKind, datum: string, now: number, lang: Lang = 'nl', kalenderjaar = false): Promise<YieldReport | null> {
  const busy = d.yieldBusy.get(key);
  if (busy) return busy;
  const energy = d.options.energy!;
  const config = d.config()!;
  const ingesteld = energy.store.current!;
  const settings = kalenderjaar ? { ...ingesteld, prijzen: { ...ingesteld.prijzen, contractStart: null } } : ingesteld;
  // Bij een prijs per uur de kostentellers zoals Home Assistant ze nu heeft (issue 128).
  // De thuisaccu (besluit 272): uit het Energie-dashboard, anders de sensoren bij Energie › Thuisaccu.
  const job = metTellersUitHA(energy.source, settings)
    .then(async (s) => ({ ...s, ...(await accuMetersVan(d)) }))
    .then((s) => yieldReport(energy.source, s, soort, datum, config.timezone, now, lang))
    .then((report) => {
      if (report != null) {
        // Hooguit honderd periodes; de oudste eruit.
        if (d.yieldCache.size >= 100) d.yieldCache.delete(d.yieldCache.keys().next().value!);
        d.yieldCache.delete(key);
        d.yieldCache.set(key, { atMs: now, report });
      }
      return report;
    })
    .finally(() => d.yieldBusy.delete(key));
  d.yieldBusy.set(key, job);
  return job;
}

/** Wat de apparaten met een eigen meter en het hele huis deze maand kostten, voor de assistent (besluit 142). */
export async function kostenDezeMaand(d: Diensten, config: SiteConfig, lang: Lang = 'nl'): Promise<NonNullable<AskContext['kosten']> | null> {
  const settings = d.options.energy?.store.current;
  if (settings == null) return null;
  const now = Date.now();
  const p = partsIn(now, config.timezone);
  const datum = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  const range = periodRange('maand', datum, config.timezone, yearStartOf(settings.prijzen.contractStart));
  if (range == null) return null;
  // De naam van de maand komt uit het rapport, in de taal van de vraag.
  const key = `maand:${range.startMs}:${lang}`;
  const hit = d.yieldCache.get(key);
  const report = hit && now - hit.atMs < 600_000 ? hit.report : await yieldCompute(d, key, 'maand', datum, now, lang);
  if (report == null) return null;
  const eerste = report.periode.label.split(' ')[0]!;
  // Een maand midden in een zin: in het Nederlands klein, in het Engels met een hoofdletter.
  const maand = algemeen(lang).maandInZin(eerste);
  // Een apparaat heet zoals in de app, niet zoals zijn meter (het klimaatapparaat bij die meter).
  const apparaten = (d.options.house?.()?.etages ?? []).flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten);
  const naamVan = (meter: string, terug: string) => apparaten.find((d) => d.klimaat?.energieMeter === meter)?.naam ?? terug;
  // Het hele huis: stroom met de teruglevering ervan af, en gas, uit de regels van Opbrengst.
  const som = (soorten: readonly string[]) => {
    const r = report.kosten.regels.filter((x) => soorten.includes(x.soort));
    return r.length === 0 || r.some((x) => x.euro == null && x.soort !== 'terug') ? null : Math.round(r.reduce((t, x) => t + (x.euro ?? 0), 0) * 100) / 100;
  };
  const huis = report.heeft.net
    ? { stroomEuro: som(['stroom', 'normaal', 'dal', 'terug', 'terug-na']), gasEuro: report.heeft.gas ? som(['gas']) : null, totaalEuro: report.kosten.totaal, vanNetKwh: report.stroom.vanNetKwh, terugKwh: report.stroom.terugKwh }
    : undefined;
  return { maand, apparaten: report.apparaten.filter((a) => !a.rest).map((a) => ({ id: a.id, naam: naamVan(a.id, a.naam), kwh: a.kwh, zonKwh: a.zonKwh, euro: a.kosten })), ...(huis ? { huis } : {}) };
}

/** De cijfers van Energie over de periode uit een vraag, zoals vorige maand. Een jaar is hier van januari tot en met december, ook bij een contractjaar. */
export async function periodeCijfers(d: Diensten, config: SiteConfig, periode: Periode, lang: Lang = 'nl'): Promise<PeriodeCijfers | 'toekomst' | null> {
  const settings = d.options.energy?.store.current;
  if (settings == null) return null;
  const now = Date.now();
  const nu = partsIn(now, config.timezone);
  const p = periodeDatum(periode, nu);
  if (p == null) return 'toekomst';
  const range = periodRange(p.soort, p.datum, config.timezone);
  if (range == null) return null;
  const jaar = p.soort === 'jaar';
  const key = `${jaar ? 'kalenderjaar' : p.soort}:${range.startMs}:${lang}`;
  const hit = d.yieldCache.get(key);
  const rapport = hit && now - hit.atMs < 600_000 ? hit.report : await yieldCompute(d, key, p.soort, p.datum, now, lang, jaar);
  return rapport == null ? null : { rapport, datum: p.datum, ditJaar: nu.y, loopt: range.endMs > now };
}

/** Wat een kWh van het net nu kost: de prijs van dit uur bij een dynamisch contract, anders normaal of dal. */
export function prijsVanNu(d: Diensten, config: SiteConfig, nuMs: number = Date.now()): NonNullable<AskContext['prijsNu']> | null {
  const energy = d.options.energy;
  const p = energy?.store.current?.prijzen;
  if (energy == null || p == null) return null;
  const entiteit = p.dynamisch?.prijsEntiteit;
  const dyn = entiteit ? (energy.source.entityNumber?.(entiteit) ?? null) : null;
  if (dyn != null && Number.isFinite(dyn)) return { euroPerKwh: dyn, soort: 'dynamisch' };
  if (p.stroom == null) return null;
  if (p.stroomDal == null) return { euroPerKwh: p.stroom, soort: 'enkel' };
  const dal = isDal(nuMs, config.timezone, p.dalUren ?? 'nl', p.dalEigen ?? null);
  return { euroPerKwh: dal ? p.stroomDal : p.stroom, soort: dal ? 'dal' : 'normaal' };
}

/** Na een vraag: de andere periodes van vandaag alvast uitrekenen, op de achtergrond. */
export function yieldWarm(d: Diensten, vandaag: string, lang: Lang): void {
  const config = d.config();
  const settings = d.options.energy?.store.current;
  if (config == null || settings == null) return;
  const now = Date.now();
  for (const soort of PERIODS) {
    const range = periodRange(soort, vandaag, config.timezone, yearStartOf(settings.prijzen.contractStart));
    if (range == null) continue;
    const key = `${soort}:${range.startMs}:${lang}`;
    const hit = d.yieldCache.get(key);
    if (hit && (hit.atMs >= hit.report.periode.totMs || now - hit.atMs < 120_000)) continue;
    void yieldCompute(d, key, soort, vandaag, now, lang).catch(() => null);
  }
}

/** De daluren van vandaag, per uur (besluit 196); `dal` is leeg zonder daltarief. */
export function goedkoopVandaag(
  timeZone: string,
  prijzen: { readonly stroom?: number | null; readonly stroomDal?: number | null; readonly dalUren?: Parameters<typeof isDal>[2]; readonly dalEigen?: Parameters<typeof isDal>[3] } | null,
  nowMs: number,
): { dagStartMs: number; dal: boolean[]; normaal: number | null; dalPrijs: number | null } {
  const p = partsIn(nowMs, timeZone);
  const start = zonedMidnight(p.y, p.m, p.d, timeZone);
  const dalPrijs = prijzen?.stroomDal ?? null;
  // Een dag met de klokwissel heeft 23 of 25 uur; per uur vanaf middernacht tot de volgende.
  const eind = zonedMidnight(...(() => { const q = partsIn(start + 30 * 3_600_000, timeZone); return [q.y, q.m, q.d] as const; })(), timeZone);
  const dal: boolean[] = [];
  if (dalPrijs != null) for (let t = start; t < eind; t += 3_600_000) dal.push(isDal(t, timeZone, prijzen?.dalUren ?? 'nl', prijzen?.dalEigen ?? null));
  return { dagStartMs: start, dal, normaal: prijzen?.stroom ?? null, dalPrijs };
}

/** Morgen om dit uur, in de tijdzone van het huis. */
function morgenOm(nuMs: number, tijdzone: string, uur: number): number {
  const p = partsIn(nuMs, tijdzone);
  return zonedTime(p.y, p.m, p.d + 1, uur, 0, tijdzone);
}
