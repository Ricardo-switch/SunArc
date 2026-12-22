/**
 * Energie: meters en prijzen, de aansluiting en de gevels op de kaart (besluiten 102 en 103).
 *
 * Geknipt uit server.ts (besluit 180): letterlijk, met de
 * context `d` in plaats van de webserver zelf.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { validateConnection } from '../aansluiting.js';
import { importFromPrefs, omvormersInPrefs, pricesInPrefs, type DashboardPrice, type MeterOption } from '../energy.js';
import { alBinnen, bagHuisEnOmgeving, haalBagVak, inNederland, naarRd, type BagDak, type BagDakvlak, type BagHoogte } from '../bag3d.js';
import type { Dakvorm, KaartStandWoord, Xy } from '../daken.js';
import { haalPercelen, middenHuis, perceelVan } from '../kadaster.js';
import { woonmuren, type Woonmuren } from '../woonmuren.js';
import { haalKaart, haalOmtrek } from '../kaart-haal.js';
import { gevelsUitOmtrek, heeftGebouwen, huisEnOmgeving, kaartVak, labelsVan, stratenBij, voorkantUitKaart, type OsmLabels, type Punt, type StraatBij } from '../kaart.js';
import { readJson, sendJson } from '../http.js';
import { taalVan, type Diensten, type Verzoek } from '../diensten.js';
import { aircosHouden } from '../alleen-airco.js';

/** De routes van dit onderwerp; waar als het verzoek hier is afgehandeld. */
export async function energieRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, path, method } = v;
  if (path === '/api/energie') {
    await energieRoute(d, req, res, method);
    return true;
  }

  // De laadbeurten van een auto (besluit 259, stap 3): alleen lezen, uit de statistiek.
  if (path === '/api/laadbeurten') {
    const auto = v.url.searchParams.get('auto') ?? '';
    const lees = d.options.laadbeurten;
    if (!lees || !/^[A-Za-z0-9_.:-]{1,64}$/.test(auto)) {
      sendJson(res, lees ? 400 : 503, lees ? { fout: 'auto is het id van een auto' } : { wachten: 'laadbeurten komen van Home Assistant zodra die verbonden is' });
      return true;
    }
    const uit = await lees(auto).catch(() => null);
    sendJson(res, 200, { beurten: uit });
    return true;
  }

  // Het advies per auto (besluit 259, stap 4): alleen lezen, uit het net, de fasen en de prijzen van nu.
  if (path === '/api/laadadvies') {
    const lees = d.options.laadadvies;
    if (!lees) {
      sendJson(res, 503, { wachten: 'het advies komt van Home Assistant zodra die verbonden is' });
      return true;
    }
    sendJson(res, 200, { adviezen: lees() });
    return true;
  }

  // De fasekaart (besluit 302): alleen lezen.
  if (path === '/api/fasen') {
    const lees = d.options.fasen;
    if (!lees) {
      sendJson(res, 503, { wachten: 'de fasen komen van Home Assistant zodra die verbonden is' });
      return true;
    }
    sendJson(res, 200, await lees());
    return true;
  }

  // De pagina Aansluiting (ronde Energie): alleen lezen.
  if (path === '/api/fasen/pieken') {
    const lees = d.options.pieken;
    if (!lees) {
      sendJson(res, 503, { wachten: 'de pieken komen van Home Assistant zodra die verbonden is' });
      return true;
    }
    sendJson(res, 200, await lees());
    return true;
  }

  // Laden met de hand (besluit 262): de stand per auto, of een stroom, pauze of terug.
  if (path === '/api/laden') {
    await ladenRoute(d, req, res, method);
    return true;
  }

  // Een slimme stekker met de hand (besluit 265): de stand, of aan of uit tot een tijd, of terug.
  if (path === '/api/stekker') {
    await stekkerRoute(d, req, res, method);
    return true;
  }

  // Een laadpaal uit losse sensoren (besluit 301): de lijst, en bewaren of weghalen.
  if (path === '/api/losse-laadpaal' && d.options.losseLaadpalen) {
    const l = d.options.losseLaadpalen;
    if (method !== 'POST') {
      sendJson(res, 200, l.lijst());
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const uit = await l.bewaar(body);
    sendJson(res, uit.ok ? 200 : 400, uit.ok ? { ok: true, ...l.lijst() } : { fout: uit.reden });
    return true;
  }

  // Het kinderslot (besluit 299): per apparaat, en aan of uit.
  if (path === '/api/kinderslot' && d.options.kinderslot) {
    const k = d.options.kinderslot;
    if (method !== 'POST') {
      sendJson(res, 200, { sloten: k.lijst(), bedienen: k.zet != null });
      return true;
    }
    if (!k.zet) {
      sendJson(res, 503, { fout: 'Een kinderslot zetten kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
      return true;
    }
    let body: Record<string, unknown>;
    try {
      body = (await readJson(req)) as Record<string, unknown>;
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const slot = body?.['slot'];
    if (typeof slot !== 'string' || !/^switch\.[a-z0-9_]+$/.test(slot) || typeof body['aan'] !== 'boolean') {
      sendJson(res, 400, { fout: 'verwacht { slot: "switch.…", aan }' });
      return true;
    }
    const uit = await k.zet(slot, body['aan']);
    sendJson(res, uit.ok ? 200 : 409, uit.ok ? uit : { fout: uit.reden });
    return true;
  }

  // Schakelaars (besluit 297): de lijst en de keuzes, en met de hand aan of uit.
  if (path === '/api/schakelaars' && d.options.schakelaars) {
    const s = d.options.schakelaars;
    if (method !== 'POST') {
      sendJson(res, 200, { schakelaars: s.lijst(), bedienen: s.zet != null, verborgen: s.verborgen?.() ?? [] });
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const uit = await s.bewaar(body);
    sendJson(res, uit.ok ? 200 : 400, uit.ok ? { ok: true, schakelaars: s.lijst() } : { fout: uit.reden });
    return true;
  }
  if (path === '/api/schakelaar' && d.options.schakelaars) {
    const zet = d.options.schakelaars.zet;
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'een schakelaar zet je met een POST' });
      return true;
    }
    if (!zet) {
      sendJson(res, 503, { fout: 'Een schakelaar bedienen kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
      return true;
    }
    let body: Record<string, unknown>;
    try {
      body = (await readJson(req)) as Record<string, unknown>;
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const knop = body?.['knop'];
    if (typeof knop !== 'string' || !/^switch\.[a-z0-9_]+$/.test(knop) || typeof body['aan'] !== 'boolean') {
      sendJson(res, 400, { fout: 'verwacht { knop: "switch.…", aan }' });
      return true;
    }
    const uit = await zet(knop, body['aan']);
    sendJson(res, uit.ok ? 200 : 409, uit.ok ? uit : { fout: uit.reden });
    return true;
  }

  if (path === '/api/aansluiting') {
    await aansluitingRoute(d, req, res, method);
    return true;
  }

  // De zon verdelen (besluit 343): één lijst voor wie de zon krijgt die over is.
  if (path === '/api/zon-verdelen') {
    const zv = d.options.zonVerdelen;
    if (zv == null) {
      sendJson(res, 503, { wachten: 'de zon verdelen kan pas met een configuratie en een logmap' });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 200, zv.view());
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const uit = await zv.save(body);
    if (uit.ok) sendJson(res, 200, uit.view);
    else sendJson(res, uit.status, { fout: uit.reden });
    return true;
  }

  if (path === '/api/gevel-kaart' && method === 'POST') {
    await gevelKaartRoute(d, req, res);
    return true;
  }

  if (path === '/api/daken-kaart' && method === 'POST') {
    await dakenKaartRoute(d, res);
    return true;
  }

  return false;
}

export async function energieRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, method: string): Promise<void> {
  const energy = d.options.energy;
  if (energy == null) {
    sendJson(res, 503, { wachten: 'Opbrengst staat niet aan' });
    return;
  }
  if (method === 'POST') {
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return;
    }
    const result = await energy.store.save(body);
    d.yieldCache.clear();
    if (result.ok) await energy.naBewaren?.();
    if (result.ok) sendJson(res, 200, result.settings);
    else sendJson(res, result.status, { fout: result.reden });
    return;
  }
  // Wat er staat, wat Home Assistant voorstelt, en de meters om uit te kiezen.
  let voorstel = null;
  let dashboardPrijzen: readonly DashboardPrice[] = [];
  let dashboard: unknown = null;
  let omvormersUitHa: string[] = [];
  let meters: readonly MeterOption[] = [];
  let fout: string | null = null;
  try {
    meters = await energy.source.meters();
    const prefs = await energy.source.prefs();
    // Met de kostentellers zoals Home Assistant ze noemt (issue 128).
    const kosten = await (energy.source.kostenTellers?.() ?? Promise.resolve(null)).catch(() => null);
    voorstel = importFromPrefs(prefs, meters, (id) => energy.source.entityNumber?.(id) ?? null, kosten);
    dashboardPrijzen = pricesInPrefs(prefs);
    omvormersUitHa = omvormersInPrefs(prefs);
    // Het dashboard zoals Home Assistant het geeft: entiteiten en prijzen, om
    // na te gaan wat het overnemen ervan maakte.
    dashboard = prefs;
  } catch (error) {
    fout = `Home Assistant gaf de meters niet: ${(error as Error).message}`;
  }
  // De prijs van nu bij een dynamisch contract (testerronde, november 2026): live uit de entiteit.
  const dyn = energy.store.current?.prijzen.dynamisch ?? voorstel?.prijzen.dynamisch ?? null;
  const prijsNu = dyn?.prijsEntiteit ? (energy.source.entityNumber?.(dyn.prijsEntiteit) ?? null) : null;
  // Kent Home Assistant geen prijs per uur, dan de sensoren die er een geven (issue 119): die kun je in Home Assistant bij Energie zetten.
  const prijsSensoren = dyn ? [] : (energy.source.prijsSensoren?.() ?? []);
  sendJson(res, 200, { instellingen: energy.store.current, voorstel, dashboardPrijzen, dashboard, omvormersUitHa, meters, prijsNu, prijsSensoren, ...(fout ? { fout } : {}) });
}

/**
 * Laden met de hand (besluit 262). GET: per auto wat kan en wat er loopt.
 * POST `{ auto, stroomA | pauze, tot, totMs?, pct? }`, of `{ auto, terug: true }`.
 * Zonder de deur (de NAS) zegt GET `aan: false`, en kan er niets.
 */
async function ladenRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, method: string): Promise<void> {
  const laden = d.options.laden;
  if (method !== 'POST') {
    sendJson(res, 200, laden ? { aan: true, autos: await laden.standen() } : { aan: false, autos: [] });
    return;
  }
  if (!laden) {
    sendJson(res, 503, { fout: 'Laden met de hand kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
    return;
  }
  let body: Record<string, unknown>;
  try {
    body = (await readJson(req)) as Record<string, unknown>;
  } catch (error) {
    sendJson(res, 400, { fout: (error as Error).message });
    return;
  }
  const auto = body?.['auto'];
  if (typeof auto !== 'string' || !/^[A-Za-z0-9_.:-]{1,64}$/.test(auto)) {
    sendJson(res, 400, { fout: 'auto is het id van een auto' });
    return;
  }
  if (body['terug'] === true) {
    sendJson(res, 200, { ok: await laden.terug(auto) });
    return;
  }
  const tot = body['tot'];
  if (tot !== 'uur' && tot !== 'tijd' && tot !== 'pct' && tot !== 'kabel') {
    sendJson(res, 400, { fout: 'tot is uur, tijd, pct of kabel' });
    return;
  }
  const getal = (k: string) => (typeof body[k] === 'number' ? (body[k] as number) : undefined);
  const uit = await laden.zet(auto, {
    tot,
    ...(body['pauze'] === true ? { pauze: true } : {}),
    ...(typeof body['stand'] === 'string' ? { stand: body['stand'] } : {}),
    ...(getal('stroomA') != null ? { stroomA: getal('stroomA')! } : {}),
    ...(getal('totMs') != null ? { totMs: getal('totMs')! } : {}),
    ...(getal('pct') != null ? { pct: getal('pct')! } : {}),
  }).catch((e: Error) => ({ ok: false as const, reden: `Home Assistant nam het niet aan: ${e.message}` }));
  sendJson(res, uit.ok ? 200 : 409, uit.ok ? uit : { fout: uit.reden });
}

/**
 * Een slimme stekker met de hand (besluit 265). GET: de stand per stekker, met
 * `aan` of hier geschakeld kan worden. POST `{ id, aan }` met `duurMin`, `klok`
 * ("22:00") of `totMs`, of `{ id, terug: true }`.
 */
async function stekkerRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, method: string): Promise<void> {
  const s = d.options.stekkers;
  if (method !== 'POST') {
    sendJson(res, 200, { aan: s?.zet != null, stekkers: s ? await s.standen() : [] });
    return;
  }
  if (!s?.zet || !s.terug) {
    sendJson(res, 503, { fout: 'Een stekker schakelen kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
    return;
  }
  let body: Record<string, unknown>;
  try {
    body = (await readJson(req)) as Record<string, unknown>;
  } catch (error) {
    sendJson(res, 400, { fout: (error as Error).message });
    return;
  }
  const id = body?.['id'];
  if (typeof id !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(id)) {
    sendJson(res, 400, { fout: 'id is het id van een stekker' });
    return;
  }
  if (body['terug'] === true) {
    sendJson(res, 200, { ok: await s.terug(id).catch(() => false) });
    return;
  }
  // Uit, meteen en zonder eind.
  if (body['aan'] === false && body['meteen'] === true && s.uit) {
    const uit = await s.uit(id).catch((e: Error) => ({ ok: false as const, reden: `Home Assistant nam het niet aan: ${e.message}` }));
    sendJson(res, uit.ok ? 200 : 409, uit.ok ? uit : { fout: uit.reden });
    return;
  }
  const tot = typeof body['duurMin'] === 'number' ? { duurMin: body['duurMin'] } : typeof body['klok'] === 'string' ? { klok: body['klok'] } : typeof body['totMs'] === 'number' ? { totMs: body['totMs'] } : null;
  if (typeof body['aan'] !== 'boolean' || tot == null) {
    sendJson(res, 400, { fout: 'verwacht { id, aan } met duurMin, klok of totMs' });
    return;
  }
  const uit = await s.zet(id, body['aan'], tot).catch((e: Error) => ({ ok: false as const, reden: `Home Assistant nam het niet aan: ${e.message}` }));
  sendJson(res, uit.ok ? 200 : 409, uit.ok ? uit : { fout: uit.reden });
}

/** De zon en je aansluiting (besluit 103): wat er staat, of de antwoorden bewaren. */
export async function aansluitingRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, method: string): Promise<void> {
  const connection = d.options.connection;
  if (connection == null) {
    sendJson(res, 503, { wachten: 'De aansluiting staat niet aan' });
    return;
  }
  if (method === 'POST') {
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return;
    }
    const checked = validateConnection(body, connection.found(), connection.store.current);
    if (!checked.ok) {
      sendJson(res, 400, { fout: checked.reden });
      return;
    }
    const was = connection.store.current?.verwarming?.soort ?? null;
    await connection.store.save(checked.answers);
    // Alleen airco's (besluit 342): eenmalig bij het kiezen houdt in elke kamer zonder iets dat houdt een airco de kamer.
    if (checked.answers.verwarming?.soort === 'airco' && was !== 'airco' && d.options.layout) {
      const door = d.options.layout;
      const next = aircosHouden(door.store.current ?? door.proposal(), d.options.house?.('nl') ?? null);
      if (next) await door.store.save(next);
    }
    // Op zon aan of uit gaat meteen in (besluit 290), zonder herstart.
    await connection.naBewaren?.();
  }
  sendJson(res, 200, connection.view(taalVan(new URL(req.url ?? '/', 'http://localhost').searchParams.get('taal') ?? req.headers['x-taal'])));
}

/**
 * De gevels opmeten op de kaart: de omtrek van het huis in
 * OpenStreetMap, en daaruit de voorkant die het dichtst bij `nuDeg` ligt.
 * Alleen na een tik van de beheerder; niets bewaard behalve een dag de omtrek.
 */
export async function gevelKaartRoute(d: Diensten, req: IncomingMessage, res: ServerResponse): Promise<void> {
  // De precieze plek (besluit 254): de ligging voor de zon is afgerond op 0,1° en wijst geen huis aan.
  const loc = (await d.options.exacteLocatie?.().catch(() => null)) ?? d.options.location?.() ?? null;
  if (loc == null) {
    sendJson(res, 503, { wachten: 'de ligging van het huis komt van Home Assistant zodra die verbonden is' });
    return;
  }
  let body: unknown;
  try {
    body = await readJson(req);
  } catch (error) {
    sendJson(res, 400, { fout: (error as Error).message });
    return;
  }
  const nu = Number((body as { nuDeg?: unknown } | null)?.nuDeg);
  if (!Number.isFinite(nu) || nu < 0 || nu >= 360) {
    sendJson(res, 400, { fout: 'nuDeg is een richting van 0 tot 360' });
    return;
  }
  const sleutel = `${loc.latDeg.toFixed(5)},${loc.lonDeg.toFixed(5)}`;
  let bewaard = d.kaart.get(sleutel);
  if (bewaard == null || Date.now() - bewaard.at > 86_400_000) {
    try {
      bewaard = { at: Date.now(), omtrek: await (d.options.omtrek ?? haalOmtrek)(loc.latDeg, loc.lonDeg) };
    } catch {
      sendJson(res, 502, { fout: 'De kaart gaf geen antwoord. Probeer het straks nog eens.' });
      return;
    }
    d.kaart.set(sleutel, bewaard);
  }
  const gevels = bewaard.omtrek ? gevelsUitOmtrek(bewaard.omtrek) : null;
  if (gevels == null) {
    sendJson(res, 404, { fout: 'Op de kaart staat op deze plek geen huis.' });
    return;
  }
  sendJson(res, 200, { voorkantDeg: voorkantUitKaart(gevels, nu), as: gevels.as, bron: 'OpenStreetMap' });
}

/** De antwoorden van OpenStreetMap per vak van het raster, een dag. */
const kaartVakken = new Map<string, { at: number; antwoord: unknown }>();
/** Wat 3D BAG over het huis zei, een dag; alleen het uitgerekende, niet het hele vak. */
let bagBewaard: { at: number; sleutel: string; vak: boolean; uit: ReturnType<typeof bagHuisEnOmgeving> } | null = null;

/** Wat een kaart over het huis zei: de stand, en bij `huis` de vormen in meters. */
export interface UitKaart {
  readonly stand: KaartStandWoord;
  readonly hoofdhuis?: readonly (readonly [number, number])[];
  readonly omgeving?: readonly (readonly (readonly [number, number])[])[];
  readonly dak?: { readonly dakvorm: Dakvorm; readonly nokDeg: number; readonly hellingDeg: number | null; readonly vlakken: readonly BagDakvlak[] };
  /** Uit 3D BAG ook de hoogte (besluit 308, Je huis): goot, nok en bouwlagen. */
  readonly hoogte?: BagHoogte;
  /** Uit OpenStreetMap (ronde 2): wat het gebouw zelf zegt (lagen, hoogte, dak), en de straten erbij. */
  readonly labels?: OsmLabels;
  readonly straten?: readonly StraatBij[];
  /** Welke muren tegen een ander huis staan (besluit 362). */
  readonly woonmuren?: Woonmuren;
}

/** De muren per antwoord van 3D BAG: zolang dat een dag bewaard blijft, één keer rekenen. */
const murenVanBag = new WeakMap<object, Woonmuren>();
function bagMuren(uit: NonNullable<ReturnType<typeof bagHuisEnOmgeving>>): Woonmuren {
  const al = murenVanBag.get(uit);
  if (al) return al;
  const van = (g: typeof uit.huis) => ({ omtrek: g.omtrek, vlakken: g.dak.vlakken });
  const nieuw = woonmuren(van(uit.huis), uit.omgeving.map(van));
  murenVanBag.set(uit, nieuw);
  return nieuw;
}

/** De labels van het huis en de straten erbij uit OpenStreetMap (ronde 2), als ze er zijn. */
function osmErbij(antwoord: unknown, p: { lat: number; lon: number }): { labels?: OsmLabels; straten?: StraatBij[] } {
  const labels = labelsVan(antwoord, p);
  const straten = stratenBij(antwoord, p);
  const iets = labels && (labels.lagen != null || labels.nok != null || labels.dak != null);
  return { ...(iets ? { labels } : {}), ...(straten.length ? { straten } : {}) };
}

/** Wat beide kaarten zeiden; null: die kaart is (nog) niet gevraagd. */
export interface KaartBronnen {
  readonly osm: UitKaart | null;
  readonly bag3d: UitKaart | null;
  /** Het perceel uit het kadaster (besluit 362), in meters vanaf de plek; alleen in Nederland, en alleen voor Je huis. */
  readonly kadaster: { readonly stand: KaartStandWoord; readonly perceel?: readonly Xy[] } | null;
}

/** Waarom een kaart niet antwoordde, kort en zonder getallen die een plek kunnen zijn. */
export function kaartReden(e: unknown): string {
  const fout = e as { name?: string; message?: string } | null;
  if (fout?.name === 'TimeoutError' || fout?.name === 'AbortError') return 'te lang geen antwoord';
  return String(fout?.message ?? e ?? 'onbekend').replace(/-?\d+\.\d{3,}/g, '…').slice(0, 120);
}

/** Het perceel van vandaag: alleen de vorm onder het huis, niet de wijk. */
let perceelBewaard: { at: number; sleutel: string; perceel: readonly Xy[] | null } | null = null;

/** Het perceel onder het huis uit het kadaster (besluit 362); een dag bewaard. */
async function perceelVak(d: Diensten, p: Punt, huis: readonly Xy[] | undefined): Promise<KaartBronnen['kadaster']> {
  if (!inNederland(p.lat, p.lon)) return { stand: 'buiten' };
  const midden = middenHuis(huis);
  const sleutel = `${p.lat.toFixed(5)},${p.lon.toFixed(5)},${midden.map((n) => Math.round(n)).join(',')}`;
  if (perceelBewaard?.sleutel !== sleutel || Date.now() - perceelBewaard.at >= 86_400_000) {
    try {
      perceelBewaard = { at: Date.now(), sleutel, perceel: perceelVan(await (d.options.percelenVak ?? haalPercelen)(p.lat, p.lon), p, midden) };
    } catch (e) {
      console.log(`Je huis: het kadaster gaf geen antwoord (${kaartReden(e)})`);
      return { stand: 'fout' };
    }
  }
  return perceelBewaard.perceel ? { stand: 'huis', perceel: perceelBewaard.perceel } : { stand: 'niets' };
}

/**
 * Beide kaarten over het huis (besluit 254, 256 en 308): Daken en panelen en
 * Je huis doen dezelfde zoekactie. Met `ophalen` vraagt hij de kaarten (na
 * een tik en de melding); zonder alleen wat er nog van vandaag bewaard is,
 * zonder iets naar buiten te sturen. Null zonder plek uit Home Assistant.
 */
export async function kaartBronnen(d: Diensten, ophalen: boolean, alleen: 'bag3d' | 'osm' | null = null, metKadaster = false): Promise<KaartBronnen | null> {
  const loc = await (d.options.exacteLocatie?.() ?? Promise.resolve(null)).catch(() => null);
  if (loc == null) return null;
  const nl = inNederland(loc.latDeg, loc.lonDeg);
  const p = { lat: loc.latDeg, lon: loc.lonDeg };
  // In Nederland ook 3D BAG: de omtrek en het dak per gebouw; OpenStreetMap vult aan wat er niet in staat, zoals een tuinhuis.
  // Eén kaart tegelijk (ronde 2): Je huis vinkt ze dan een voor een af; de andere zoals hij vandaag al bewaard is.
  const [osm, bag] = ophalen && alleen == null
    ? await Promise.allSettled([osmVak(d, loc.latDeg, loc.lonDeg), nl ? bagVak(d, loc.latDeg, loc.lonDeg) : Promise.resolve(null)])
    : ophalen
      ? ([
          alleen === 'osm' ? (await Promise.allSettled([osmVak(d, loc.latDeg, loc.lonDeg)]))[0] : bewaardOsm(loc.latDeg, loc.lonDeg),
          !nl ? { status: 'fulfilled' as const, value: null } : alleen === 'bag3d' ? (await Promise.allSettled([bagVak(d, loc.latDeg, loc.lonDeg)]))[0] : bewaardBag(loc.latDeg, loc.lonDeg),
        ] as const)
      : ([bewaardOsm(loc.latDeg, loc.lonDeg), nl ? bewaardBag(loc.latDeg, loc.lonDeg) : { status: 'fulfilled' as const, value: null }] as const);
  // Waarom een kaart geen antwoord gaf, in het logboek, zonder plek of adres (stap 2 van het nieuwe Je huis).
  for (const [naam, r] of [['OpenStreetMap', osm], ['3D BAG', bag]] as const) if (r?.status === 'rejected') console.log(`Je huis: ${naam} gaf geen antwoord (${kaartReden(r.reason)})`);
  const uitOsm = osm?.status === 'fulfilled' ? huisEnOmgeving(osm.value, p) : null;
  const uitBag = bag?.status === 'fulfilled' ? bag.value?.uit ?? null : null;
  const kaartOsm: UitKaart | null =
    osm == null ? null : osm.status === 'rejected' ? { stand: 'fout' } : uitOsm ? { stand: 'huis', hoofdhuis: uitOsm.huis, omgeving: uitOsm.omgeving, woonmuren: woonmuren({ omtrek: uitOsm.huis }, uitOsm.omgeving.map((omtrek) => ({ omtrek }))), ...osmErbij(osm.value, p) } : { stand: heeftGebouwen(osm.value) ? 'wijk' : 'niets' };
  let kaartBag: UitKaart | null;
  if (!nl) kaartBag = { stand: 'buiten' };
  else if (bag == null) kaartBag = null;
  else if (bag.status === 'rejected') kaartBag = { stand: 'fout' };
  else if (!uitBag) kaartBag = { stand: bag.value?.vak ? 'wijk' : 'niets' };
  else {
    const bagOmtrekken = [uitBag.huis.omtrek, ...uitBag.omgeving.map((g) => g.omtrek)];
    const erbij = [...(uitOsm ? [uitOsm.huis] : []), ...(uitOsm?.omgeving ?? [])].filter((o) => !alBinnen(o, bagOmtrekken));
    const dak: BagDak = uitBag.huis.dak;
    kaartBag = {
      stand: 'huis',
      hoofdhuis: uitBag.huis.omtrek,
      omgeving: [...uitBag.omgeving.map((g) => g.omtrek), ...erbij].slice(0, 20),
      dak: { dakvorm: dak.dakvorm, nokDeg: dak.nokDeg, hellingDeg: dak.hellingDeg, vlakken: dak.vlakken },
      ...(uitBag.huis.hoogte ? { hoogte: uitBag.huis.hoogte } : {}),
      woonmuren: bagMuren(uitBag),
    };
  }
  // Het kadaster als laatste: het zoekt het perceel onder het huis van de kaart (besluit 362).
  const kadaster = metKadaster && ophalen && alleen == null ? await perceelVak(d, p, uitBag?.huis.omtrek ?? uitOsm?.huis) : null;
  return { osm: kaartOsm, bag3d: kaartBag, kadaster };
}

/**
 * Het huis van boven uit de kaart (besluit 254, stap 2a): het gebouw waar de
 * plek uit Home Assistant in ligt en de gebouwen eromheen, in meters vanaf die
 * plek. Naar OpenStreetMap gaat alleen het vak van het raster; de plek zelf
 * blijft in huis en wordt niet bewaard. Alleen na een tik van de beheerder.
 *
 * Wat kan bij jouw huis: per kaart wat hij vond,
 * zodat de bewoner ziet wat er is en zelf kiest (`bronnen`). Bovenaan staat
 * nog de beste, zoals eerst: 3D BAG met wat OpenStreetMap erbij heeft, anders
 * OpenStreetMap.
 */
export async function dakenKaartRoute(d: Diensten, res: ServerResponse): Promise<void> {
  const gevonden = await kaartBronnen(d, true);
  if (gevonden == null) {
    sendJson(res, 503, { wachten: 'de plek van het huis komt van Home Assistant zodra die verbonden is' });
    return;
  }
  // Met ophalen geeft elke kaart een antwoord.
  const kaartOsm = gevonden.osm!;
  const kaartBag = gevonden.bag3d!;
  const bronnen = { osm: kaartOsm, bag3d: kaartBag };
  if (kaartBag.stand === 'huis') {
    sendJson(res, 200, { hoofdhuis: kaartBag.hoofdhuis, omgeving: kaartBag.omgeving, bron: 'bag3d', dak: kaartBag.dak, bronnen });
    return;
  }
  if (kaartOsm.stand === 'huis') {
    sendJson(res, 200, { hoofdhuis: kaartOsm.hoofdhuis, omgeving: kaartOsm.omgeving, bron: 'osm', bronnen });
    return;
  }
  if (kaartOsm.stand === 'fout' && (kaartBag.stand === 'fout' || kaartBag.stand === 'buiten')) {
    sendJson(res, 502, { fout: 'De kaart gaf geen antwoord. Probeer het straks nog eens.', bronnen });
    return;
  }
  // Geen huis: wel zeggen wat de kaarten zagen, zodat de pagina het kan tonen.
  sendJson(res, 404, { fout: 'Op de kaart staat op deze plek geen huis.', bronnen });
}

/** OpenStreetMap: het vak van het raster, een dag bewaard. */
async function osmVak(d: Diensten, lat: number, lon: number): Promise<unknown> {
  const vak = kaartVak(lat, lon).sleutel;
  let bewaard = kaartVakken.get(vak);
  if (bewaard == null || Date.now() - bewaard.at > 86_400_000) {
    bewaard = { at: Date.now(), antwoord: await (d.options.kaartAntwoord ?? haalKaart)(lat, lon) };
    kaartVakken.set(vak, bewaard);
  }
  return bewaard.antwoord;
}

/** Wat er van vandaag nog van OpenStreetMap bewaard is, zonder te vragen; null als er niets is. */
function bewaardOsm(lat: number, lon: number): PromiseSettledResult<unknown> | null {
  const b = kaartVakken.get(kaartVak(lat, lon).sleutel);
  return b != null && Date.now() - b.at <= 86_400_000 ? { status: 'fulfilled', value: b.antwoord } : null;
}

/** Wat er van vandaag nog van 3D BAG bewaard is, zonder te vragen. */
function bewaardBag(lat: number, lon: number): PromiseSettledResult<{ vak: boolean; uit: ReturnType<typeof bagHuisEnOmgeving> }> | null {
  const [x, y] = naarRd(lat, lon);
  const sleutel = `${Math.round(x)},${Math.round(y)}`;
  return bagBewaard?.sleutel === sleutel && Date.now() - bagBewaard.at < 86_400_000 ? { status: 'fulfilled', value: bagBewaard } : null;
}

/** 3D BAG: het kaartvak van de plek, en daaruit het huis en de buren; een dag bewaard. `vak`: was er een kaartvak? */
async function bagVak(d: Diensten, lat: number, lon: number): Promise<{ vak: boolean; uit: ReturnType<typeof bagHuisEnOmgeving> }> {
  const [x, y] = naarRd(lat, lon);
  const sleutel = `${Math.round(x)},${Math.round(y)}`;
  if (bagBewaard?.sleutel === sleutel && Date.now() - bagBewaard.at < 86_400_000) return bagBewaard;
  const cj = await (d.options.bagVak ?? haalBagVak)(lat, lon);
  const uit = cj ? bagHuisEnOmgeving(cj, x, y) : null;
  bagBewaard = { at: Date.now(), sleutel, vak: cj != null, uit };
  return bagBewaard;
}
