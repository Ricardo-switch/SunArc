/**
 * Tests op de read-only webweergave.
 *
 * De server draait hier echt en wordt over http benaderd, niet via een
 * nagebootst verzoek. Dat is het verschil tussen "de routering klopt" en "een
 * browser krijgt dit werkelijk te zien" — en juist bij SSE en bij het serveren
 * van bestanden zit het venijn in dat tweede.
 */

import { EIGEN_SERVER } from '../src/web/losse-app.js';
import { DOOR_ROLES, SessionStore, haBeheerders, ingressToegestaan, type Access, type HaAccount, type HaLogin } from '../src/web/auth.js';
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { bewaarRegel, leegLogboek } from '../src/web/logboek.js';
import { BETA_ICOON, WebServer, versionFromEnv, type Version } from '../src/web/server.js';
import { MELDEN_PAUZE, NIEUW, TERUGKIJKEN, VERSIE } from '../src/version.js';
import { DivergenceCache, type DivergenceReport } from '../src/web/divergence.js';
import { Onboarding } from '../src/web/onboarding.js';
import { FeedbackLog } from '../src/web/feedback.js';
import { Teken } from '../src/web/teken.js';
import type { Registers } from '../src/adapters/homeassistant/discovery.js';
import { defaultStrategies } from '../src/index.js';
import type { LiveSnapshot } from '../src/adapters/homeassistant/shadow.js';
import { summarize, type HouseReport } from '../src/web/house.js';
import type { GebiedenNu } from '../src/web/kamers-ha.js';
import { LayoutStore, type Layout } from '../src/web/layout.js';
import { JeHuisStore } from '../src/web/jehuis-bewaard.js';
import { CoverSwitch } from '../src/web/covers.js';
import { LightSwitch } from '../src/web/lights.js';
import { UitstelStore } from '../src/web/uitstel.js';
import { EnergyStore, type EnergySource } from '../src/web/energy.js';
import { ConnectionStore, connectionView, type ConnectionView, type FoundAppliance, type FoundPhase, validateConnection } from '../src/web/aansluiting.js';
import { FunctiesStore, type FunctiesGevonden } from '../src/web/functies.js';
import { comfortView, controleerComfort, type ComfortView } from '../src/web/comfort.js';
import { onUsablePort } from './ports.js';
import { WebSocket as WsClient } from 'ws';
import type { LuisterDeur } from '../src/web/luisterpost.js';
import type { TeDoenDienst } from '../src/web/routes/tedoen.js';
import { Herinneringen } from '../src/web/tedoen.js';
import { exampleSite } from './site.js';

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0)) await fn();
});

function snapshot(over: Partial<LiveSnapshot> = {}): LiveSnapshot {
  return {
    atMs: Date.parse('2026-09-09T13:00:00Z'),
    trigger: 'wijziging',
    changed: true,
    explanation: {
      mode: 'dag',
      modeSource: 'schedule',
      occupied: true,
      budget: {
        availableW: 1200,
        allocatedW: 400,
        surplusW: 1200,
        reclaimableW: 0,
        gridPowerW: -1200,
      },
      failsafe: { active: false, unreliable: [] },
      perZone: [
        {
          zoneId: 'zolder',
          temperatureC: 24.5,
          humidityPct: null,
          targetC: 22.5,
          demand: 'cool',
          reason: 'zone_above_setpoint',
        },
      ],
      outdoorTemperatureC: 18.2,
      solarProductionW: 0,
    },
    commands: [{ kind: 'setAction', actuatorId: 'ac-zolder', action: 'cool' }],
    accepted: [],
    rejected: [],
    observed: { 'ac-zolder': 'off' },
    legacy: 'PV-koelen: Wacht op overschot',
    ...over,
  };
}

/** Start een server op een vrije poort en levert de basis-URL. */
/** Zoals de eigen pagina een deur gebruikt: als JSON. */
const JSON_HEADERS = { 'content-type': 'application/json' };
/** Achter Ingress komt alles van de Supervisor (besluit 379); in een test is dat deze machine zelf. */
const VAN_HIER: readonly string[] = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

async function start(options: {
  latest?: () => LiveSnapshot | null;
  webDir?: string;
  divergence?: () => DivergenceReport | null;
  onboarding?: Onboarding;
  feedback?: FeedbackLog;
  withoutConfig?: boolean;
  version?: Version;
  meldenPauze?: boolean;
  location?: { latDeg: number; lonDeg: number } | null;
  house?: (lang?: 'nl' | 'en') => HouseReport | null;
  layout?: { store: LayoutStore; proposal: () => Layout | null; gebieden?: () => GebiedenNu | null };
  lights?: LightSwitch;
  covers?: CoverSwitch;
  access?: Access;
  uitstel?: UitstelStore;
  energy?: { store: EnergyStore; source: EnergySource };
  connection?: { store: ConnectionStore; view: () => ConnectionView; found: () => { fasen: readonly FoundPhase[]; apparaten: readonly FoundAppliance[] } };
  camera?: { base: string; token: string; ids: () => ReadonlySet<string>; alleenVideo?: (id: string) => boolean; stroom?: (id: string) => Promise<string | null> };
  functies?: { store: FunctiesStore; gevonden: () => FunctiesGevonden | null };
  lichtAan?: () => boolean;
  schermenAan?: () => boolean;
  comfort?: { view: () => ComfortView; save: (body: unknown) => Promise<{ ok: true; view: ComfortView } | { ok: false; status: number; reden: string }> };
  sleutel?: string;
  teken?: Teken;
  luisteren?: LuisterDeur;
  tedoen?: TeDoenDienst;
  praten?: { model: () => ((opdracht: string, velden?: unknown) => Promise<unknown>) | null; proef: (id: string) => (opdracht: string) => Promise<unknown>; bedienen: () => boolean; eigenWoorden?: () => boolean };
  herken?: (account: { userId: string; naam: string }) => Promise<'welkom' | 'vraag' | 'gast' | null>;
  gast?: (userId: string | null) => { gast: boolean; thuis: boolean | null };
  schermBedientAlleen?: (userId: string | null) => boolean;
  logDir?: string;
  historie?: NonNullable<ConstructorParameters<typeof WebServer>[0]['historie']>;
  gegevens?: NonNullable<ConstructorParameters<typeof WebServer>[0]['gegevens']>;
  welkomHuis?: () => HouseReport | null;
  naOnboarding?: () => void;
  wandMeldt?: NonNullable<ConstructorParameters<typeof WebServer>[0]['wandMeldt']>;
  /** De kaart (besluit 254): een nagemaakte plek, OpenStreetMap en 3D BAG; er gaat niets naar buiten. */
  exacteLocatie?: NonNullable<ConstructorParameters<typeof WebServer>[0]['exacteLocatie']>;
  kaartAntwoord?: NonNullable<ConstructorParameters<typeof WebServer>[0]['kaartAntwoord']>;
  percelenVak?: NonNullable<ConstructorParameters<typeof WebServer>[0]['percelenVak']>;
  bagVak?: NonNullable<ConstructorParameters<typeof WebServer>[0]['bagVak']>;
  ingrepen?: NonNullable<ConstructorParameters<typeof WebServer>[0]['ingrepen']>;
}): Promise<{ base: string; server: WebServer }> {
  const webDir = options.webDir ?? (await mkdtemp(join(tmpdir(), 'hems-web-')));
  if (!options.webDir) cleanups.push(() => rm(webDir, { recursive: true, force: true }));

  // Niet zomaar poort 0: zie ports.ts.
  const { server, port } = await onUsablePort(
    async () => {
      const server = new WebServer({
        port: 0,
        host: '127.0.0.1',
        webDir,
        config: options.withoutConfig ? null : exampleSite,
        latest: options.latest ?? (() => null),
        ...(options.divergence ? { divergence: options.divergence } : {}),
        ...(options.onboarding ? { onboarding: options.onboarding } : {}),
        ...(options.welkomHuis ? { welkomHuis: options.welkomHuis } : {}),
        ...(options.naOnboarding ? { naOnboarding: options.naOnboarding } : {}),
        ...(options.wandMeldt ? { wandMeldt: options.wandMeldt } : {}),
        ...(options.feedback ? { feedback: options.feedback } : {}),
        ...(options.version ? { version: options.version } : {}),
        ...(options.meldenPauze != null ? { meldenPauze: options.meldenPauze } : {}),
        ...(options.location !== undefined ? { location: () => options.location ?? null } : {}),
        ...(options.house ? { house: options.house } : {}),
        ...(options.layout ? { layout: options.layout } : {}),
        ...(options.lights ? { lights: options.lights } : {}),
        ...(options.covers ? { covers: options.covers } : {}),
        ...(options.uitstel ? { uitstel: options.uitstel } : {}),
        ...(options.energy ? { energy: options.energy } : {}),
        ...(options.connection ? { connection: options.connection } : {}),
        ...(options.camera ? { camera: options.camera } : {}),
        ...(options.functies ? { functies: options.functies } : {}),
        ...(options.lichtAan ? { lichtAan: options.lichtAan } : {}),
        ...(options.schermenAan ? { schermenAan: options.schermenAan } : {}),
        ...(options.comfort ? { comfort: options.comfort } : {}),
        ...(options.sleutel ? { sleutel: options.sleutel } : {}),
        ...(options.teken ? { teken: options.teken } : {}),
        ...(options.praten ? { praten: options.praten } : {}),
        ...(options.luisteren ? { luisteren: options.luisteren } : {}),
        ...(options.tedoen ? { tedoen: options.tedoen } : {}),
        ...(options.logDir ? { logDir: options.logDir } : {}),
        ...(options.historie ? { historie: options.historie } : {}),
        ...(options.gegevens ? { gegevens: options.gegevens } : {}),
        ...(options.exacteLocatie ? { exacteLocatie: options.exacteLocatie } : {}),
        ...(options.kaartAntwoord ? { kaartAntwoord: options.kaartAntwoord } : {}),
        // Nooit het echte kadaster in een test (besluit 362).
        percelenVak: options.percelenVak ?? (async () => []),
        ...(options.bagVak ? { bagVak: options.bagVak } : {}),
        ...(options.ingrepen ? { ingrepen: options.ingrepen } : {}),
        ...(options.herken ? { bewoners: { view: () => { throw new Error('niet in deze test'); }, actie: async () => ({ ok: false as const, status: 400, reden: 'niet in deze test' }), herken: options.herken, ...(options.gast ? { gast: options.gast } : {}), ...(options.schermBedientAlleen ? { schermBedientAlleen: options.schermBedientAlleen } : {}) } } : {}),
        // Open, zoals vóór besluit 99, tenzij een test de inlog zelf toetst.
        access: options.access ?? { kind: 'open' },
        write: () => {},
      });
      return { server, port: await server.start() };
    },
    (s) => s.port,
    (s) => s.server.stop(),
  );
  cleanups.push(() => server.stop());
  return { base: `http://127.0.0.1:${port}`, server };
}

describe('met de hand in twee richtingen (besluit 367)', () => {
  it('terug naar automatisch heft ook een ingreep aan het apparaat op, zonder deuren en zonder iets naar Home Assistant', async () => {
    const terug: string[] = [];
    const { base } = await start({ ingrepen: { nu: () => ({}), terug: (id) => (terug.push(id), id === 'climate.beneden') } });
    const post = (body: unknown) => fetch(`${base}/api/hand`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const r = await post({ id: 'climate.beneden', terug: true });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(terug).toEqual(['climate.beneden']);
    // Niets met de hand op dit apparaat: niet gevonden.
    expect((await post({ id: 'climate.thermostaat_badkamer', terug: true })).status).toBe(404);
    // Al het andere blijft achter de deuren.
    expect((await post({ id: 'climate.beneden', modus: 'verwarmen', doelC: 21, totMs: Date.now() + 3_600_000 })).status).toBe(503);
  });
});

describe('te doen (besluit 216)', () => {
  function dienst(aan = true) {
    const gedaan: string[] = [];
    const herinneringen = new Herinneringen({ map: null });
    const t: TeDoenDienst = {
      keus: () => ({ aan, boodschappen: 'todo.shopping_list', todo: 'todo.to_do', afval: 'calendar.afval', gezin: 'calendar.gezin' }),
      herinneringen,
      leesLijsten: async () => ({ 'todo.shopping_list': { items: [{ summary: 'Brood', uid: '1', status: 'needs_action' }] }, 'todo.to_do': { items: [] } }),
      leesAgendas: async (_ids, van) => {
        const dag = (n: number) => new Date(van + n * 86_400_000 + 12 * 3_600_000).toISOString().slice(0, 10);
        return { 'calendar.afval': { events: [{ start: dag(1), end: dag(2), summary: 'GFT' }] }, 'calendar.gezin': { events: [] } };
      },
      lijst: async (id, item, actie) => void gedaan.push(`${actie} ${item} op ${id}`),
      agendaVan: () => ({ aan: true, ids: [] }),
      naamVan: () => null,
    };
    return { t, gedaan, herinneringen };
  }

  it('zet iets op de boodschappen en maakt een herinnering, via de assistent en dezelfde deur', async () => {
    const { t, gedaan, herinneringen } = dienst();
    const started = await start({ latest: () => snapshot(), tedoen: t });
    const vraag = async (tekst: string) => (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst })}`)).json()) as { antwoord: string; opdracht?: { pad: string; body: unknown }; keuze?: unknown[] };
    const post = (body: unknown) => fetch(`${started.base}/api/te-doen`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    const melk = await vraag('Zet melk op de boodschappen');
    expect(melk).toMatchObject({ antwoord: 'Melk staat op de boodschappenlijst.', opdracht: { pad: 'api/te-doen', body: { actie: 'toevoegen', lijst: 'boodschappen', item: 'Melk' } } });
    // De vraag zelf verandert niets; de pagina stuurt de opdracht naar de deur.
    expect(gedaan).toEqual([]);
    expect((await post(melk.opdracht!.body)).status).toBe(200);
    expect(gedaan).toEqual(['toevoegen Melk op todo.shopping_list']);
    const oven = await vraag('herinner me over tien minuten aan de oven');
    // Rond middernacht is over tien minuten morgen (de CI faalde om 23:53).
    expect(oven.antwoord).toMatch(/^Goed, ik herinner je (vandaag|morgen) om \d\d:\d\d aan de oven\.$/);
    expect((await post(oven.opdracht!.body)).status).toBe(200);
    expect((await herinneringen.lijst()).map((h) => h.tekst)).toEqual(['De oven']);
    // Zonder tijd: hoe laat, met keuzes.
    expect((await vraag('herinner me aan de container')).keuze).toHaveLength(3);
    // Een vraag: de lijst, en het afval van morgen.
    expect((await vraag('wat staat er op de boodschappenlijst?')).antwoord).toBe('Op de boodschappenlijst staat Brood.');
    expect((await vraag('wanneer komt het gft?')).antwoord).toBe('Morgen komt GFT (de groene bak).');
    // Het overzicht voor de kaart.
    const o = (await (await fetch(`${started.base}/api/te-doen`)).json()) as { lijsten: unknown[]; afspraken: { tekst: string; afval?: string }[]; herinneringen: unknown[] };
    expect(o.lijsten).toHaveLength(2);
    expect(o.afspraken).toEqual([expect.objectContaining({ tekst: 'GFT', afval: 'gft', bron: 'afval' })]);
    expect(o.herinneringen).toHaveLength(1);
    // Iets geks door de deur: nee.
    expect((await post({ actie: 'weg', item: 'Melk' })).status).toBe(400);
    expect((await post({ actie: 'toevoegen', lijst: 'iets', item: 'Melk' })).status).toBe(400);
  });

  it('toont op de wand de eigen agenda van wie thuis is, met de naam erbij, en niet als die weg is (besluit 219)', async () => {
    const { t } = dienst();
    let thuis: { account: string; naam: string }[] = [{ account: 'u-ricardo', naam: 'Ricardo' }];
    const metEigen: TeDoenDienst = {
      ...t,
      agendaVan: (account) => (account === 'u-ricardo' ? { aan: true, ids: ['calendar.ricardo'] } : { aan: true, ids: [] }),
      thuis: () => thuis,
      leesAgendas: async (ids, van) => {
        const dag = (n: number) => new Date(van + n * 86_400_000 + 12 * 3_600_000).toISOString().slice(0, 10);
        return Object.fromEntries(ids.map((id) => [id, { events: id === 'calendar.ricardo' ? [{ start: dag(2), end: dag(3), summary: 'Tandarts' }] : [] }]));
      },
    };
    const started = await start({ latest: () => snapshot(), tedoen: metEigen });
    const afspraken = async () => ((await (await fetch(`${started.base}/api/te-doen`)).json()) as { afspraken: { tekst: string; wie?: string }[] }).afspraken;
    expect((await afspraken()).filter((x) => x.tekst === 'Tandarts')).toEqual([expect.objectContaining({ tekst: 'Tandarts', bron: 'eigen', wie: 'Ricardo' })]);
    // Weg van huis: dan niet op de wand.
    thuis = [];
    const zonder = await start({ latest: () => snapshot(), tedoen: metEigen });
    const weg = ((await (await fetch(`${zonder.base}/api/te-doen`)).json()) as { afspraken: { tekst: string; wie?: string }[] }).afspraken;
    expect(weg.filter((x) => x.wie || x.tekst === 'Tandarts')).toEqual([]);
  });

  it('rekent de zon van vandaag op de eerste dag uit Home Assistant, net als Vandaag (30 oktober 2026)', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-eerste-dag-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    // Een lege map: SunArc draait net. Home Assistant kent wel de hele ochtend, 2 kW zon per vijf minuten.
    const historie = async (van: number, tot: number) => {
      const zon = [];
      for (let t = van; t < Math.min(tot, Date.now()); t += 5 * 60_000) zon.push({ startMs: t, meanW: 2000 });
      return { zon, net: [] };
    };
    const started = await start({ latest: () => snapshot(), logDir, historie });
    const v = (await (await fetch(`${started.base}/api/vandaag`)).json()) as unknown;
    const b = (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst: 'Hoeveel zon was er vandaag?' })}`)).json()) as { antwoord: string };
    // Vandaag en de assistent zeggen hetzelfde: niet "bijna niets".
    expect(b.antwoord).toMatch(/^Je panelen leverden vandaag \d/);
    expect((v as { kwartieren: { zonW: number | null }[] }).kwartieren[0]!.zonW).toBe(2000);
  });

  it('zonder te doen: een nette 404, ook voor wat nu speelt', async () => {
    const started = await start({ latest: () => snapshot() });
    const r = await fetch(`${started.base}/api/te-doen?alleen=nu`, { signal: AbortSignal.timeout(3000) });
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ fout: 'te doen is er hier niet' });
  });

  it('staat het uit bij Functies, dan gaat de zin de gewone weg en weigert de deur', async () => {
    const { t } = dienst(false);
    const started = await start({ latest: () => snapshot(), tedoen: t });
    const b = (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst: 'zet melk op de boodschappen' })}`)).json()) as { opdracht?: unknown };
    expect(b.opdracht).toBeUndefined();
    expect((await fetch(`${started.base}/api/te-doen`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ actie: 'toevoegen', lijst: 'boodschappen', item: 'Melk' }) })).status).toBe(409);
  });
});

describe('"klaar voor" bij de droger (besluit 101)', () => {
  it('zet en wist een eindtijd met een POST, en zegt waarom niet als hij niet klaarstaat', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-uitstel-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    let status: 'waiting' | 'not_ready' = 'waiting';
    const uitstel = new UitstelStore({ logDir, config: exampleSite, status: () => status });
    const { base } = await start({ uitstel });
    const post = (body: unknown) => fetch(`${base}/api/uitstel`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    const ok = await post({ id: 'droger', klaarVoor: '18:00' });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ id: 'droger', klaarVoorMs: expect.any(Number) });
    expect((await post({ id: 'droger', klaarVoor: null })).status).toBe(200);
    status = 'not_ready';
    const no = await post({ id: 'droger', klaarVoor: '18:00' });
    expect(no.status).toBe(409);
    expect(((await no.json()) as { fout: string }).fout).toMatch(/op afstand starten/);
    expect((await fetch(`${base}/api/uitstel`)).status).toBe(405);
  });

  it('bestaat niet zonder de deur, en vraagt een inlog als bewoner', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/uitstel`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
    expect(DOOR_ROLES['/api/uitstel']).toBe('bewoner');
  });
});

describe('Opbrengst: meters, prijzen en terugkijken (besluit 102)', () => {
  const source: EnergySource = {
    prefs: async () => ({ energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.afname', number_energy_price: 0.25 }], flow_to: [] }] }),
    meters: async () => [{ id: 'sensor.afname', naam: 'P1 afname', soort: 'energy' }],
    changes: async (ids, startMs) => Object.fromEntries(ids.map((id) => [id, [{ startMs, change: 2 }]])),
  };

  it('stelt eerst de meters in, met het voorstel uit Home Assistant, en kijkt daarna terug', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-energie-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const store = new EnergyStore(logDir);
    const { base } = await start({ energy: { store, source } });
    const first = await fetch(`${base}/api/opbrengst?soort=dag&datum=2026-09-15`);
    expect(first.status).toBe(409);
    expect(await first.json()).toMatchObject({ instellen: true });

    const info = (await (await fetch(`${base}/api/energie`)).json()) as { instellingen: unknown; voorstel: { net: { afname: string[] } }; meters: unknown[] };
    expect(info.instellingen).toBeNull();
    expect(info.voorstel.net.afname).toEqual(['sensor.afname']);
    expect(info.meters).toHaveLength(1);

    const saved = await fetch(`${base}/api/energie`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(info.voorstel) });
    expect(saved.status).toBe(200);
    const report = await fetch(`${base}/api/opbrengst?soort=dag&datum=2026-09-15`);
    expect(report.status).toBe(200);
    expect(await report.json()).toMatchObject({ periode: { label: 'Dinsdag 15 september' }, stroom: { vanNetKwh: 2 } });
    // De assistent zegt hetzelfde getal over die periode, en rekent een jaar vanaf januari.
    const vraag = async (zin: string) => ((await (await fetch(`${base}/api/vraag?v=vrij&tekst=${encodeURIComponent(zin)}`)).json()) as { vraag: string; antwoord: string });
    expect(await vraag('Hoeveel stroom is er vorige maand gebruikt?')).toMatchObject({ vraag: 'verbruik', antwoord: expect.stringMatching(/^In \w+( \d{4})? gebruikte je huis 2 kWh stroom\./) });
    expect((await vraag('Hoeveel stroom hebben we in 2025 gebruikt')).antwoord).toMatch(/^In 2025 gebruikte je huis 2 kWh stroom\./);
    expect((await fetch(`${base}/api/opbrengst?soort=eeuw`)).status).toBe(400);
    expect((await fetch(`${base}/api/opbrengst?soort=dag&datum=gisteren`)).status).toBe(400);
    const bad = await fetch(`${base}/api/energie`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ zon: ['geen meter'] }) });
    expect(bad.status).toBe(400);
  });

  it('bewaart een periode: elke datum in hetzelfde jaar vindt hem, en bewaren gooit hem weg (besluit 125)', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-energie-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const store = new EnergyStore(logDir);
    let vragen = 0;
    const tellend: EnergySource = { ...source, changes: async (ids, startMs, endMs, period) => (vragen++, source.changes(ids, startMs, endMs, period)) };
    const { base } = await start({ energy: { store, source: tellend } });
    const info = (await (await fetch(`${base}/api/energie`)).json()) as { voorstel: unknown };
    await fetch(`${base}/api/energie`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(info.voorstel) });
    expect((await fetch(`${base}/api/opbrengst?soort=jaar&datum=2025-03-01`)).status).toBe(200);
    // Na de eerste vraag rekent de dienst de periodes van vandaag alvast uit; wachten tot dat klaar is.
    await new Promise((r) => setTimeout(r, 200));
    const na = vragen;
    expect((await fetch(`${base}/api/opbrengst?soort=jaar&datum=2025-11-20`)).status).toBe(200);
    expect(vragen).toBe(na);
    // Nieuwe meters of prijzen: opnieuw uitrekenen.
    await fetch(`${base}/api/energie`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(info.voorstel) });
    expect((await fetch(`${base}/api/opbrengst?soort=jaar&datum=2025-11-20`)).status).toBe(200);
    expect(vragen).toBeGreaterThan(na);
  });

  it('bewaren vraagt een beheerder', () => {
    expect(DOOR_ROLES['/api/energie']).toBe('beheerder');
  });
});

describe('De som van een thuisbatterij: op de achtergrond en bewaard (besluit 230)', () => {
  /** Vijf dagen per uur: overdag naar het net, 's avonds ervan. */
  const uren = (ids: readonly string[], startMs: number) =>
    Object.fromEntries(
      ids.map((id) => [
        id,
        Array.from({ length: 5 * 24 }, (_, i) => {
          const h = i % 24;
          const terug = id === 'sensor.terug' && h >= 10 && h < 15 ? 1.5 : 0;
          const af = id === 'sensor.afname' && h >= 18 && h < 22 ? 1 : 0;
          return { startMs: startMs + i * 3_600_000, change: terug + af };
        }),
      ]),
    );
  const source = (tel: { n: number }): EnergySource => ({
    prefs: async () => ({ energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.afname', number_energy_price: 0.25 }], flow_to: [{ stat_energy_to: 'sensor.terug' }] }] }),
    meters: async () => [
      { id: 'sensor.afname', naam: 'P1 afname', soort: 'energy' },
      { id: 'sensor.terug', naam: 'P1 teruglevering', soort: 'energy' },
    ],
    changes: async (ids, startMs) => (tel.n++, uren(ids, startMs)),
  });

  it('antwoordt eerst met wachten, bewaart de som, en heeft hem na een herstart meteen', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-accu-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const tel = { n: 0 };
    const { base } = await start({ energy: { store: new EnergyStore(logDir), source: source(tel) }, logDir });
    const info = (await (await fetch(`${base}/api/energie`)).json()) as { voorstel: { net: { teruglevering: string[] } } };
    expect(info.voorstel.net.teruglevering).toEqual(['sensor.terug']);
    expect((await fetch(`${base}/api/energie`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(info.voorstel) })).status).toBe(200);

    // De eerste vraag wacht nooit op de som: 202 met wachten (geen fout in de console, F7), en de som loopt op de achtergrond.
    const eerst = await fetch(`${base}/api/accu`);
    expect(eerst.status).toBe(202);
    expect(await eerst.json()).toMatchObject({ wachten: expect.any(String) });
    let som: Response | null = null;
    for (let i = 0; i < 50 && som?.status !== 200; i++) {
      await new Promise((r) => setTimeout(r, 20));
      som = await fetch(`${base}/api/accu`);
    }
    expect(som?.status).toBe(200);
    const eerste = (await som!.json()) as { aanbevolenKwh: number; dagen: number };
    expect(eerste.dagen).toBeGreaterThanOrEqual(5);
    expect(JSON.parse(await readFile(join(logDir, 'accu-som.json'), 'utf-8'))).toMatchObject({ som: { aanbevolenKwh: eerste.aanbevolenKwh } });

    // Een nieuwe dienst met dezelfde map (zoals na een uitrol): meteen de bewaarde som, zonder Home Assistant te vragen.
    const tel2 = { n: 0 };
    const store2 = new EnergyStore(logDir);
    await store2.load();
    const opnieuw = await start({ energy: { store: store2, source: source(tel2) }, logDir });
    const meteen = await fetch(`${opnieuw.base}/api/accu`);
    expect(meteen.status).toBe(200);
    expect(await meteen.json()).toMatchObject({ aanbevolenKwh: eerste.aanbevolenKwh });
    expect(tel2.n).toBe(0);
  });

  it('geeft geen foutantwoord zonder Opbrengst of zonder inrichten, alleen "niets" of "nog niet" (F7)', async () => {
    const { base } = await start({});
    const accu = await fetch(`${base}/api/accu`);
    expect(accu.status).toBe(200);
    expect(await accu.json()).toBeNull();
    const onb = await fetch(`${base}/api/onboarding`);
    expect(onb.status).toBe(202);
    expect(await onb.json()).toMatchObject({ wachten: expect.any(String) });
    // Bewaren zonder inrichten kan echt niet.
    expect((await fetch(`${base}/api/onboarding`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).not.toBe(202);
  });
});

describe('De zon en je aansluiting (besluit 103)', () => {
  const found = {
    fasen: [{ id: 'L1', current: 'sensor.p1_current_l1' }] as FoundPhase[],
    apparaten: [{ id: 'droger', naam: 'Droger', soort: 'droger', remoteStart: 'binary_sensor.droger_remote_start', estimatedW: 700 }] as FoundAppliance[],
  };

  it('bewaart alleen antwoorden, en de pagina krijgt geen entiteiten', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-aansluiting-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const store = new ConnectionStore(logDir);
    const view = () =>
      connectionView({ base: exampleSite, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: store.current, solar: null });
    const { base } = await start({ connection: { store, view, found: () => found } });
    const first = (await (await fetch(`${base}/api/aansluiting`)).json()) as { antwoorden: unknown; gevonden: { apparaten: unknown[] } };
    expect(first.antwoorden).toBeNull();
    expect(first.gevonden.apparaten).toEqual([{ id: 'droger', naam: 'Droger', soort: 'droger' }]);

    const saved = await fetch(`${base}/api/aansluiting`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ zekering: { fasen: 1, ampere: 35 }, opZon: { droger: true } }),
    });
    expect(saved.status).toBe(200);
    const after = (await saved.json()) as { volgendeStart: boolean };
    expect(after.volgendeStart).toBe(true);
    expect(JSON.stringify(after)).not.toMatch(/sensor\./);
    expect(JSON.parse(await readFile(join(logDir, 'aansluiting.json'), 'utf-8'))).toMatchObject({ apparaten: [{ id: 'droger', opZon: true }] });

    // Een apparaat dat er niet meer is, valt stil weg (besluit 397).
    const oud = await fetch(`${base}/api/aansluiting`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ opZon: { tv: true } }) });
    expect(oud.status).toBe(200);
    expect(await readFile(join(logDir, 'aansluiting.json'), 'utf-8')).not.toMatch(/"tv"/);
  });

  it('bestaat niet zonder de deur, en vraagt een beheerder', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/aansluiting`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
    expect(DOOR_ROLES['/api/aansluiting']).toBe('beheerder');
  });
});

describe('camera\u2019s en de deurbel als instelling (besluit 109)', () => {
  const gevonden: FunctiesGevonden = {
    cameras: [{ naam: 'Oprit', beelden: [{ id: 'camera.oprit_sub', naam: 'vloeiend', voorkeur: true }, { id: 'camera.oprit_main', naam: 'scherp', voorkeur: false }] }],
    melders: [{ id: 'binary_sensor.bel', naam: 'Bel', camera: 'camera.oprit_sub', zeker: true }],
  };

  it('geeft het voorstel, bewaart een keuze in een eigen bestand, en weigert wat Home Assistant niet kent', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-functies-web-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const store = new FunctiesStore(logDir);
    const { base } = await start({ functies: { store, gevonden: () => gevonden } });
    const eerst = (await (await fetch(`${base}/api/functies`)).json()) as { instellingen: unknown; voorstel: { deurbel: { melder: string } } };
    expect(eerst.instellingen).toBeNull();
    expect(eerst.voorstel.deurbel.melder).toBe('binary_sensor.bel');

    const keuze = { versie: 1, cameras: { aan: true, lijst: ['camera.oprit_main'] }, deurbel: { aan: true, melder: 'binary_sensor.bel', camera: 'camera.oprit_main', schermAan: false, seconden: 60 } };
    const bewaard = await fetch(`${base}/api/functies`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(keuze) });
    expect(bewaard.status).toBe(200);
    // Weer en licht vult de dienst aan met het voorstel (besluit 111).
    expect(JSON.parse(await readFile(join(logDir, 'functies.json'), 'utf-8'))).toEqual({ ...keuze, weer: { bron: null, uren: true }, licht: { bedienen: true }, schermen: { bedienen: true }, praten: { taalmodel: null, bedienen: true, spraak: null, stem: 'apparaat', verstaan: true }, meldingen: { batterij: 10, filter: 20 } });

    const fout = await fetch(`${base}/api/functies`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ ...keuze, cameras: { aan: true, lijst: ['camera.van_de_buren'] } }) });
    expect(fout.status).toBe(400);
  });

  it('bestaat niet zonder de deur, en vraagt een beheerder', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/functies`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
    expect(DOOR_ROLES['/api/functies']).toBe('beheerder');
  });
});

describe('welke versie er draait (besluit 54)', () => {
  it('staat in /api/health', async () => {
    const { base } = await start({
      version: { nummer: VERSIE, installatie: 'server', commit: '6f029de', gebouwd: '2026-09-30T18:20:00Z', beta: false },
    });
    const health = (await (await fetch(`${base}/api/health`)).json()) as {
      versie: Version;
    };
    expect(health.versie).toEqual({ nummer: VERSIE, installatie: 'server', commit: '6f029de', gebouwd: '2026-09-30T18:20:00Z', beta: false });
  });

  it('zegt eerlijk dat hij het niet weet', async () => {
    // Een image zonder bouwargumenten: dan liever `onbekend` dan een lege
    // regel die op een versie lijkt.
    const { base } = await start({});
    const health = (await (await fetch(`${base}/api/health`)).json()) as {
      versie: Version;
    };
    expect(health.versie).toEqual({ nummer: VERSIE, installatie: 'server', commit: 'onbekend', gebouwd: null, beta: false });
  });

  it('leest de omgeving en behandelt leeg als ontbrekend', () => {
    const zo = { nummer: VERSIE, installatie: 'server', beta: false };
    expect(versionFromEnv({ HEMS_COMMIT: 'abc1234', HEMS_GEBOUWD: '2026-10-01T08:00:00Z' }))
      .toEqual({ ...zo, commit: 'abc1234', gebouwd: '2026-10-01T08:00:00Z' });
    // Zo komt hij uit de Dockerfile wanneer niemand iets meegaf.
    expect(versionFromEnv({ HEMS_COMMIT: 'onbekend', HEMS_GEBOUWD: '' }))
      .toEqual({ ...zo, commit: 'onbekend', gebouwd: null });
    expect(versionFromEnv({})).toEqual({ ...zo, commit: 'onbekend', gebouwd: null });
    // Als add-on krijgt hij een token van de Supervisor mee (besluit 131).
    expect(versionFromEnv({ SUPERVISOR_TOKEN: 'x' }).installatie).toBe('add-on');
    // Het image van de tak beta zegt het zelf (besluit 408).
    expect(versionFromEnv({ SUPERVISOR_TOKEN: 'x', HEMS_KANAAL: 'beta' }).beta).toBe(true);
    expect(versionFromEnv({ SUPERVISOR_TOKEN: 'x', HEMS_KANAAL: 'main' }).beta).toBe(false);
  });

  /* Een versienummer (besluit 131): één bron, en de lijst begint bij de versie van nu. */
  it('heeft één versienummer, en zegt wat er nieuw is', async () => {
    const pakket = async (pad: string) => (JSON.parse(await readFile(new URL(pad, import.meta.url), 'utf-8')) as { version: string }).version;
    expect(VERSIE).toMatch(/^\d+\.\d+\.\d+$/);
    expect(await pakket('../package.json')).toBe(VERSIE);
    expect(await pakket('../../frontend/package.json')).toBe(VERSIE);
    // De add-on: Home Assistant ziet een update aan dit nummer (besluit 153).
    const addon = await readFile(new URL('../../addon/config.yaml', import.meta.url), 'utf-8');
    expect(/^version: (\S+)$/m.exec(addon)?.[1]).toBe(VERSIE);
    // De integratie in Home Assistant (besluit 184) heeft een eigen nummer: een update van de app vraagt geen herstart.
    expect(await pakket('../../custom_components/sunarc/manifest.json')).toMatch(/^\d+\.\d+\.\d+$/);
    expect(NIEUW[0]?.versie).toBe(VERSIE);
    // Elke versie zegt iets, in nieuw, beter of opgelost (besluit 133).
    for (const n of NIEUW) expect([...(n.nieuw ?? []), ...(n.beter ?? []), ...(n.opgelost ?? [])].length).toBeGreaterThan(0);
    expect(new Set(NIEUW.map((n) => n.versie)).size).toBe(NIEUW.length);
    const { base } = await start({ version: versionFromEnv({ HEMS_COMMIT: 'abc1234' }) });
    const v = (await (await fetch(`${base}/api/versie`)).json()) as Version & { nieuw: typeof NIEUW };
    expect(v).toMatchObject({ nummer: VERSIE, commit: 'abc1234' });
    // Melden staat op pauze tot januari (14 november 2026), alleen in de add-on van de testers: op een eigen server blijft het aan.
    const pauzeVan = async (o: Parameters<typeof start>[0]) => ((await (await fetch(`${(await start(o)).base}/api/versie`)).json()) as { meldenPauze?: boolean }).meldenPauze;
    const addOn = { nummer: VERSIE, installatie: 'add-on' as const, commit: 'abc1234', gebouwd: null, beta: false };
    expect((v as { meldenPauze?: boolean }).meldenPauze).toBe(false);
    expect(await pauzeVan({ version: addOn })).toBe(MELDEN_PAUZE);
    expect(await pauzeVan({ version: addOn, meldenPauze: false })).toBe(false);
    expect(v.nieuw[0]?.versie).toBe(VERSIE);
    expect(v.nieuw.length).toBeLessThanOrEqual(10);
    // Woorden die voor elk huis kloppen: geen NAS (dezelfde regel als de paginatest, maar meteen).
    for (const n of NIEUW.slice(0, TERUGKIJKEN)) {
      const tekst = [n.nieuw, n.beter, n.opgelost, n.en?.nieuw, n.en?.beter, n.en?.opgelost].flatMap((x) => x ?? []).join(' ');
      expect(tekst, n.versie).not.toMatch(/NAS/);
    }
    // Wat de app laat zien, staat er ook in het Engels, met evenveel regels (besluit 185).
    for (const n of NIEUW.slice(0, TERUGKIJKEN)) {
      expect(n.en, n.versie).toBeDefined();
      for (const soort of ['nieuw', 'beter', 'opgelost'] as const) expect([n.versie, soort, n.en?.[soort]?.length ?? 0]).toEqual([n.versie, soort, n[soort]?.length ?? 0]);
    }
    const en = (await (await fetch(`${base}/api/versie`, { headers: { 'x-taal': 'en' } })).json()) as Version & { nieuw: typeof NIEUW };
    // Met de uitkomst van meldingen, ook in het Engels.
    const meld = NIEUW[0]!.meldingen?.map(({ tekstEn, ...u }) => ({ ...u, ...(tekstEn ? { tekst: tekstEn } : {}) }));
    expect(en.nieuw[0]).toEqual({ versie: VERSIE, datum: NIEUW[0]!.datum, ...NIEUW[0]!.en, ...(meld?.length ? { meldingen: meld } : {}) });
    expect(v.nieuw.some((n) => 'en' in n)).toBe(false);
  });
});

describe('de weergave leest alleen', () => {
  it('weigert elke methode die zou kunnen schrijven', async () => {
    const { base } = await start({ latest: () => snapshot() });

    // Niet één route uitgezonderd: de controle staat vóór de routering.
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      for (const path of ['/api/state', '/api/site', '/api/events', '/api/vraag', '/']) {
        const res = await fetch(`${base}${path}`, { method });
        expect(res.status, `${method} ${path}`).toBe(405);
        expect(res.headers.get('allow')).toBe('GET, HEAD');
      }
    }
  });

  it('geeft op een eigen server (de beta op de NAS) het beta-icoon, en in de add-on het gewone (23 oktober 2026)', async () => {
    const webDir = await mkdtemp(join(tmpdir(), 'hems-web-'));
    cleanups.push(() => rm(webDir, { recursive: true, force: true }));
    for (const [gewoon, beta] of Object.entries(BETA_ICOON)) {
      await writeFile(join(webDir, gewoon.slice(1)), `gewoon ${gewoon}`, 'utf-8');
      await writeFile(join(webDir, beta), `beta ${gewoon}`, 'utf-8');
    }
    const nas = await start({ webDir, version: { ...versionFromEnv({}), installatie: 'server' } });
    const pi = await start({ webDir, version: { ...versionFromEnv({}), installatie: 'add-on' } });
    for (const pad of Object.keys(BETA_ICOON)) {
      expect(await (await fetch(`${nas.base}${pad}`)).text()).toBe(`beta ${pad}`);
      expect(await (await fetch(`${pi.base}${pad}`)).text()).toBe(`gewoon ${pad}`);
    }
    // De echte bestanden staan er, en het beta-manifest wijst naar de beta-iconen.
    const src = new URL('../../frontend/src/', import.meta.url);
    const manifest = JSON.parse(await readFile(new URL('manifest-beta.webmanifest', src), 'utf-8')) as { name: string; short_name: string; icons: { src: string }[] };
    expect(manifest.name).toBe('SunArc beta');
    // Op het startscherm SunArc beta, niet meer SC beta (15 november 2026); het ?v= laat een geïnstalleerde app de nieuwe iconen ophalen.
    expect(manifest.short_name).toBe('SunArc beta');
    for (const i of manifest.icons) expect(Object.values(BETA_ICOON)).toContain(i.src.split('?')[0]);
    for (const beta of Object.values(BETA_ICOON)) await expect(readFile(new URL(beta, src))).resolves.toBeTruthy();
  });

  it('serveert niets buiten de webmap', async () => {
    const root = await mkdtemp(join(tmpdir(), 'hems-web-'));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    // Het geheim ligt precies één niveau boven de gebouwde frontend.
    await writeFile(join(root, 'geheim.txt'), 'HA_TOKEN=eyJ...', 'utf-8');
    const webDir = join(root, 'web');
    await mkdir(webDir);
    await writeFile(join(webDir, 'thuis.html'), '<h1>hallo</h1>', 'utf-8');

    const { base } = await start({ webDir });

    expect((await fetch(`${base}/`)).status).toBe(200);
    for (const attempt of [
      '/../geheim.txt',
      '/..%2Fgeheim.txt',
      '/%2e%2e/geheim.txt',
      '/web/../../geheim.txt',
    ]) {
      const res = await fetch(`${base}${attempt}`);
      expect(await res.text(), attempt).not.toContain('HA_TOKEN');
    }
  });
});

describe('de stand opvragen', () => {
  it('zegt dat er nog niets is in plaats van een lege stand te tonen', async () => {
    const { base } = await start({ latest: () => null });
    const res = await fetch(`${base}/api/state`);

    // 503 en niet 200-met-null: "nog niet gerekend" is iets anders dan
    // "niets te doen", en de pagina moet dat verschil kunnen tonen.
    expect(res.status).toBe(503);
  });

  it('geeft het besluit onbewerkt door', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const res = await fetch(`${base}/api/state`);
    const body = (await res.json()) as LiveSnapshot;

    expect(res.status).toBe(200);
    // Onbewerkt: wat de kern zei, komt er ongewijzigd uit; het bewonerscontract
    // staat er alleen naast (76, 94).
    const { bewoner, ...core } = body as LiveSnapshot & { bewoner?: { kamers: { zoneId: string; kort: string }[] } };
    expect(core).toEqual(snapshot());
    expect(bewoner?.kamers.map((k) => k.zoneId)).toEqual(exampleSite.zones.map((z) => z.id));
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('levert de namen uit de configuratie los van het besluit', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const site = (await (await fetch(`${base}/api/site`)).json()) as {
      zones: { id: string; name: string }[];
      actuators: { id: string }[];
    };

    expect(site.zones.length).toBe(exampleSite.zones.length);
    expect(site.actuators.length).toBe(exampleSite.actuators.length);
    // Geen token, geen URL, geen configuratiepad: alleen wat de weergave toont.
    expect(JSON.stringify(site)).not.toMatch(/token|HA_URL|password/i);
  });
});

describe('de besluitenstroom', () => {
  /** Leest zoveel SSE-gebeurtenissen als gevraagd en breekt dan af. */
  async function readEvents(url: string, count: number): Promise<unknown[]> {
    const controller = new AbortController();
    const res = await fetch(url, { signal: controller.signal });
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    const out: unknown[] = [];
    let buffer = '';

    try {
      while (out.length < count) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let index = buffer.indexOf('\n\n');
        while (index !== -1) {
          const frame = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          for (const line of frame.split('\n')) {
            if (line.startsWith('data: ')) out.push(JSON.parse(line.slice(6)));
          }
          index = buffer.indexOf('\n\n');
        }
      }
    } finally {
      controller.abort();
    }
    return out;
  }

  it('stuurt de huidige stand meteen mee bij het openen', async () => {
    // Bij een hartslag van dertig seconden is wachten op het volgende besluit
    // lang genoeg om voor een kapotte pagina door te gaan.
    const { base } = await start({ latest: () => snapshot() });
    const events = await readEvents(`${base}/api/events`, 1);

    expect(events).toHaveLength(1);
    // Het besluit onbewerkt, met het bewonerscontract ernaast (94).
    const { bewoner, ...core } = events[0] as LiveSnapshot & { bewoner?: { kamers: unknown[] } };
    expect(core).toEqual(snapshot());
    expect(bewoner?.kamers).toHaveLength(exampleSite.zones.length);
  });

  it('duwt elk volgend besluit door, ook als het niet wijzigde', async () => {
    const { base, server } = await start({ latest: () => snapshot() });

    const events = readEvents(`${base}/api/events`, 2);
    // Even wachten tot de abonnee binnen is; anders publiceren we in het niets.
    while (server.viewers === 0) await new Promise((r) => setTimeout(r, 5));

    // Ongewijzigd besluit, hogere temperatuur. Een dashboard dat pas bijwerkt
    // als de arbiter van gedachten verandert, lijkt vastgelopen.
    server.publish(
      snapshot({
        changed: false,
        explanation: {
          ...snapshot().explanation,
          perZone: [
            {
              zoneId: 'zolder',
              temperatureC: 25.1,
              humidityPct: null,
              targetC: 22.5,
              demand: 'cool',
              reason: 'zone_above_setpoint',
            },
          ],
        },
      }),
    );

    const received = (await events) as LiveSnapshot[];
    expect(received).toHaveLength(2);
    expect(received[1]?.explanation.perZone[0]?.temperatureC).toBe(25.1);
  });

  it('ruimt een kijker op die weggaat', async () => {
    const { base, server } = await start({ latest: () => snapshot() });

    await readEvents(`${base}/api/events`, 1);
    // De verbinding is afgebroken; de server hoort dat te merken.
    const deadline = Date.now() + 2_000;
    while (server.viewers > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(server.viewers).toBe(0);
  });

  it('zegt het als het huis of wie er thuis is veranderde, en niet als er niets veranderde (21 oktober 2026)', async () => {
    let huis = { etages: [{ id: 'bg', ruimtes: [{ id: 'woonkamer', apparaten: [{ id: 'light.plafond', aan: false }] }] }] } as unknown as HouseReport;
    const { base, server } = await start({ latest: () => null, house: () => huis });
    // Zonder kijker doet hij niets.
    server.huisVeranderd(true);

    const controller = new AbortController();
    const reader = (await fetch(`${base}/api/events`, { signal: controller.signal })).body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const volgende = async (): Promise<{ soort: string; data: { v?: string; snel?: boolean } }> => {
      for (;;) {
        const index = buffer.indexOf('\n\n');
        if (index !== -1) {
          const frame = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          const soort = /^event: (.+)$/m.exec(frame)?.[1];
          const data = /^data: (.+)$/m.exec(frame)?.[1];
          if (soort && data) return { soort, data: JSON.parse(data) as { v?: string; snel?: boolean } };
          continue;
        }
        const { value, done } = await reader.read();
        if (done) throw new Error('de stroom sloot');
        buffer += decoder.decode(value, { stream: true });
      }
    };
    try {
      while (server.viewers === 0) await new Promise((r) => setTimeout(r, 5));
      // Een lamp gaat aan: meteen.
      server.huisVeranderd(true);
      const eerst = await volgende();
      expect(eerst.soort).toBe('huis');
      expect(eerst.data.snel).toBe(true);

      // Hetzelfde huis nog eens: geen bericht. Een ander huis, rustig: wel, met een andere vingerafdruk.
      server.huisVeranderd(true);
      await new Promise((r) => setTimeout(r, 500));
      huis = { etages: [{ id: 'bg', ruimtes: [{ id: 'woonkamer', apparaten: [{ id: 'light.plafond', aan: true }] }] }] } as unknown as HouseReport;
      server.huisVeranderd(false);
      const daarna = await volgende();
      expect(daarna.soort).toBe('huis');
      expect(daarna.data.snel).toBe(false);
      expect(daarna.data.v).not.toBe(eerst.data.v);

      server.bewonersVeranderd();
      expect((await volgende()).soort).toBe('bewoners');
    } finally {
      controller.abort();
    }
  });
});

describe('de terugblik op de logboeken', () => {
  const DAY = '2026-11-20';
  const T0 = Date.parse(`${DAY}T09:00:00Z`);

  /** Een logboek met een korte periode waarin de arbiter strenger zou zijn. */
  async function decisionLog(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-div-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));

    const lines: string[] = [];
    for (let i = 0; i < 30; i++) {
      const full = i === 0;
      lines.push(
        JSON.stringify({
          t: T0 + i * 60_000,
          changed: full,
          mode: 'dag',
          budget: {
            availableW: 0,
            allocatedW: 0,
            surplusW: 0,
            reclaimableW: 700,
            gridPowerW: 700,
          },
          obs: { 'ac-zolder': 'cool@21' },
          ...(full
            ? {
                zones: [{ zoneId: 'zolder', temperatureC: 24, demand: 'cool' }],
                commands: [
                  { kind: 'setAction', actuatorId: 'ac-zolder', action: 'off' },
                ],
                accepted: [],
                rejected: [],
                legacy: 'PV-koelen: Gepauzeerd (Import)',
              }
            : { zonesT: [['zolder', 24, 'cool']] }),
        }),
      );
    }
    await writeFile(join(dir, `decisions-${DAY}.ndjson`), lines.join('\n') + '\n', 'utf-8');
    return dir;
  }

  it('zegt dat er nog niets is berekend in plaats van niets te tonen', async () => {
    const { base } = await start({ divergence: () => null });
    const res = await fetch(`${base}/api/divergence`);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ wachten: 'nog niet doorgerekend' });
  });

  it('onderscheidt "staat uit" van "nog niet gerekend"', async () => {
    const { base } = await start({});
    const res = await fetch(`${base}/api/divergence`);
    expect(res.status).toBe(503);
    // De pagina moet iets kunnen verbergen dat uitstaat, en iets kunnen
    // uitleggen dat nog moet komen. Dat zijn twee verschillende dingen.
    expect(await res.json()).toEqual({ wachten: 'geen logboekanalyse ingeschakeld' });
  });

  it('levert tijdlijn, verhoudingen en stroom uit een echt logboek', async () => {
    const cache = new DivergenceCache({ logDir: await decisionLog(), write: () => {} });
    await cache.refresh();

    const { base } = await start({ divergence: () => cache.latest });
    const res = await fetch(`${base}/api/divergence`);
    const r = (await res.json()) as DivergenceReport;

    expect(res.status).toBe(200);
    expect(r.momenten).toBe(30);
    expect(r.bestanden).toBe(1);

    // De tijdlijn is één regel per dag van 96 tekens — compact genoeg om een
    // winter te versturen zonder er tienduizend objecten van te maken.
    expect(r.dagen).toHaveLength(1);
    expect(r.dagen[0]?.states).toHaveLength(96);
    expect(r.dagen[0]?.day).toBe(DAY);

    // Het oude systeem koelde, de arbiter zou hebben afgeschakeld.
    const attic = r.tallies.find((t) => t.actuatorId === 'ac-zolder');
    expect(attic?.stricter).toBeGreaterThan(0);
    expect(r.episodes.length).toBeGreaterThan(0);
    expect(r.episodesTotaal).toBeGreaterThanOrEqual(r.episodes.length);

    // Import boven de tolerantie, dus er valt stroom toe te rekenen.
    expect(r.legacyGridWh).toBeGreaterThan(0);
    expect(r.avoidableGridWh).toBeGreaterThan(0);
  });

  it('houdt het aantal episodes begrensd maar telt ze wel allemaal', async () => {
    const cache = new DivergenceCache({
      logDir: await decisionLog(),
      maxEpisodes: 0,
      write: () => {},
    });
    await cache.refresh();

    expect(cache.latest?.episodes).toHaveLength(0);
    expect(cache.latest?.episodesTotaal).toBeGreaterThan(0);
  });

  it('houdt de vorige uitkomst vast wanneer het opnieuw rekenen mislukt', async () => {
    const dir = await decisionLog();
    const cache = new DivergenceCache({ logDir: dir, write: () => {} });
    await cache.refresh();
    const first = cache.latest;
    expect(first).not.toBeNull();

    // Map weg: de analyse kan niets meer lezen.
    await rm(dir, { recursive: true, force: true });
    await cache.refresh();

    // Geen lege pagina en geen crash; de weergave ziet aan berekendOpMs dat
    // het cijfer veroudert.
    expect(cache.latest).toBe(first);
  });
});

describe('de pagina veroudert niet stilletjes', () => {
  /** Een webmap met een pagina en een script erin. */
  async function webDirFixture(content: string): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-cache-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    await writeFile(join(dir, 'thuis.html'), '<h1>hallo</h1>', 'utf-8');
    await writeFile(join(dir, 'app.js'), content, 'utf-8');
    return dir;
  }

  it('laat een browser nooit een oud script vasthouden', async () => {
    const { base } = await start({ webDir: await webDirFixture('const versie = 1;') });

    for (const path of ['/', '/app.js']) {
      const res = await fetch(`${base}${path}`);
      // `max-age` zou hier fataal zijn: de bestandsnamen dragen geen hash, dus
      // na een uitrol krijgt de bezoeker nieuwe HTML met oude JS. Dat mislukt
      // op de lastigst vindbare manier — een pagina die half werkt.
      expect(res.headers.get('cache-control'), path).toBe('no-cache');
    }
  });

  it('geeft 304 zolang het bestand niet wijzigde', async () => {
    const { base } = await start({ webDir: await webDirFixture('const versie = 1;') });

    const first = await fetch(`${base}/app.js`);
    const changed = first.headers.get('last-modified');
    expect(changed).not.toBeNull();

    const second = await fetch(`${base}/app.js`, {
      headers: { 'if-modified-since': changed! },
    });
    // Navragen mag; opnieuw versturen hoeft niet.
    expect(second.status).toBe(304);
    expect(await second.text()).toBe('');
  });

  it('stuurt de nieuwe versie zodra het bestand wel wijzigde', async () => {
    const dir = await webDirFixture('const versie = 1;');
    const { base } = await start({ webDir: dir });

    const first = await fetch(`${base}/app.js`);
    const changed = first.headers.get('last-modified')!;

    // Een uitrol, een seconde later: `last-modified` heeft secondeprecisie.
    await new Promise((r) => setTimeout(r, 1100));
    await writeFile(join(dir, 'app.js'), 'const versie = 2;', 'utf-8');

    const second = await fetch(`${base}/app.js`, {
      headers: { 'if-modified-since': changed },
    });
    expect(second.status).toBe(200);
    expect(await second.text()).toContain('versie = 2');
  });

  it('laat een script met een versiestempel bewaren, en een pagina niet (21 oktober 2026)', async () => {
    const { base } = await start({ webDir: await webDirFixture('const versie = 1;') });

    // Het stempel verandert als het bestand verandert, dus navragen is niet nodig.
    expect((await fetch(`${base}/app.js?v=1a2b3c4d`)).headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    // Een pagina blijft navragen, ook met iets achter het adres.
    expect((await fetch(`${base}/thuis.html?v=1a2b3c4d`)).headers.get('cache-control')).toBe('no-cache');
  });

  it('pakt een groot script in, maar niet achter Ingress (21 oktober 2026)', async () => {
    const script = `const lijst = ${JSON.stringify(Array.from({ length: 400 }, (_, i) => `kamer ${i}`))};`;
    const dir = await webDirFixture(script);
    const buiten = await start({ webDir: dir });
    const res = await fetch(`${buiten.base}/app.js`, { headers: { 'accept-encoding': 'br' } });
    expect(res.headers.get('content-encoding')).toBe('br');
    expect(Number(res.headers.get('content-length'))).toBeLessThan(script.length / 3);
    expect(await res.text()).toBe(script);
    // Zonder br: gzip.
    expect((await fetch(`${buiten.base}/app.js`, { headers: { 'accept-encoding': 'gzip' } })).headers.get('content-encoding')).toBe('gzip');

    // Achter Ingress pakt Home Assistant zelf in.
    const binnen = await start({ webDir: dir, access: { kind: 'ingress', supervisor: VAN_HIER } });
    const viaHa = await fetch(`${binnen.base}/app.js`, { headers: { 'accept-encoding': 'br' } });
    expect(viaHa.headers.get('content-encoding')).toBeNull();
    expect(await viaHa.text()).toBe(script);
  });
});

describe('de onboarding', () => {
  /*
   * De deur in de muur uit besluit 42. Wat hier getoetst wordt is niet dat hij
   * werkt, maar dat hij er niet is zolang hij er niet hoort te zijn.
   */
  const registers: Registers = {
    config: { time_zone: 'Europe/Amsterdam' },
    areas: [{ area_id: 'woonkamer', name: 'Woonkamer' }],
    devices: [{ id: 'dev', area_id: 'woonkamer' }],
    entities: [
      { entity_id: 'climate.ketel', device_id: 'dev' },
      { entity_id: 'sensor.woonkamer_temp', device_id: 'dev', original_device_class: 'temperature' },
    ],
    states: [
      {
        entity_id: 'climate.ketel',
        state: 'off',
        attributes: { hvac_modes: ['off', 'heat'], min_temp: 10, max_temp: 30 },
        last_changed: '2026-09-10T12:00:00+00:00',
        last_updated: '2026-09-10T12:00:00+00:00',
      },
      {
        entity_id: 'sensor.woonkamer_temp',
        state: '19.0',
        attributes: { device_class: 'temperature' },
        last_changed: '2026-09-10T12:00:00+00:00',
        last_updated: '2026-09-10T12:00:00+00:00',
      },
    ],
  };

  async function createOnboarding(): Promise<{ onboarding: Onboarding; dir: string }> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-sites-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    return {
      onboarding: new Onboarding({
        registers: () => Promise.resolve(registers),
        sitesDir: dir,
        knownStrategies: defaultStrategies().ids,
      }),
      dir,
    };
  }

  it('bestaat niet wanneer hij niet is meegegeven', async () => {
    const { base } = await start({});
    const res = await fetch(`${base}/api/onboarding`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ antwoorden: {} }),
    });
    // Niet 503 en niet 404: de muur staat er nog, en die antwoordt met 405.
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('GET, HEAD');
  });

  it('houdt de muur overeind voor elke andere route, ook mét onboarding', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding });
    for (const path of ['/api/state', '/api/site', '/api/events', '/']) {
      const res = await fetch(`${base}${path}`, { method: 'POST' });
      expect(res.status, path).toBe(405);
    }
    // En elke andere methode blijft ook op het onboarding-pad geweigerd.
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const res = await fetch(`${base}/api/onboarding`, { method });
      expect(res.status, method).toBe(405);
      expect(res.headers.get('allow')).toBe('GET, HEAD, POST');
    }
  });

  it('geeft een voorstel met de gevonden zones en de open keuzes', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding });
    const res = await fetch(`${base}/api/onboarding`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { config: Record<string, unknown>; bevindingen: unknown[] };
    expect(body.config['zones']).toHaveLength(1);
    expect(body.bevindingen.length).toBeGreaterThan(0);
  });

  it('schrijft pas na het ophalen van een voorstel', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding });
    const res = await fetch(`${base}/api/onboarding`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ antwoorden: {} }),
    });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('nog geen voorstel');
    // In de taal van de app (besluit 185).
    const en = await fetch(`${base}/api/onboarding`, { method: 'POST', headers: { ...JSON_HEADERS, 'x-taal': 'en' }, body: JSON.stringify({ antwoorden: {} }) });
    expect(((await en.json()) as { reden: string }).reden).toBe('No proposal has been fetched yet to save.');
  });

  it('schrijft het bestand weg en laat het door de eigen controle komen', async () => {
    const { onboarding, dir } = await createOnboarding();
    const { base } = await start({ onboarding });
    await fetch(`${base}/api/onboarding`);
    const res = await fetch(`${base}/api/onboarding`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ antwoorden: {} }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; pad: string };
    expect(body.ok).toBe(true);
    expect(body.pad).toContain(dir);

    // En wat er staat is te lezen door de gewone lader.
    const written = JSON.parse(await readFile(body.pad, 'utf-8')) as Record<string, unknown>;
    expect(written['timezone']).toBe('Europe/Amsterdam');
  });

  it('schrijft nooit over een bestaande configuratie heen', async () => {
    const { onboarding, dir } = await createOnboarding();
    const { base } = await start({ onboarding });
    await writeFile(join(dir, 'mijn-huis.json'), '{"eigen":"werk"}', 'utf-8');

    await fetch(`${base}/api/onboarding`);
    const res = await fetch(`${base}/api/onboarding`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ antwoorden: {} }),
    });
    expect(res.status).toBe(422);
    // Het bestaande bestand is niet aangeraakt.
    expect(await readFile(join(dir, 'mijn-huis.json'), 'utf-8')).toBe('{"eigen":"werk"}');
  });

  it('legt er ook geen tweede naast, hoe anders hij ook heet', async () => {
    /*
     * Dit ging op 11 september 2026 mis op de echte add-on. Het slot keek
     * alleen of het bestand dat wíj zouden schrijven al bestond; naast
     * `huis-cornelissen.json` verscheen `mijn-huis.json`, de lader wist niet
     * meer welke gold, en de dienst startte niet meer op.
     */
    const { onboarding, dir } = await createOnboarding();
    const { base } = await start({ onboarding });
    await writeFile(join(dir, 'huis-van-iemand-anders.json'), '{"eigen":"werk"}', 'utf-8');

    await fetch(`${base}/api/onboarding`);
    const res = await fetch(`${base}/api/onboarding`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ antwoorden: {} }),
    });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('staat al een configuratie');

    // En er is niets bijgekomen.
    expect((await readdir(dir)).sort()).toEqual(['huis-van-iemand-anders.json']);
  });

  it('zegt in het voorstel al welke configuraties er staan', async () => {
    const { onboarding, dir } = await createOnboarding();
    const { base } = await start({ onboarding });
    await writeFile(join(dir, 'al-ingesteld.json'), '{}', 'utf-8');

    const body = (await (await fetch(`${base}/api/onboarding`)).json()) as {
      bestaande: string[];
    };
    expect(body.bestaande).toEqual(['al-ingesteld.json']);
  });

  it('weigert een verzoek dat geen antwoorden bevat', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding });
    for (const body of ['geen json', '{"iets":1}', '[]']) {
      const res = await fetch(`${base}/api/onboarding`, { method: 'POST', headers: JSON_HEADERS, body });
      expect(res.status, body).toBe(400);
    }
  });

  it('zegt dat er nog niets is ingesteld in plaats van te doen alsof', async () => {
    const { base } = await start({ withoutConfig: true });
    const res = await fetch(`${base}/api/site`);
    expect(res.status).toBe(503);
    expect(await res.text()).toContain('nog geen installatie');
  });

  /* Het welkom in een leeg huis (besluit 154). */
  async function paginas(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    for (const naam of ['motor.html', 'thuis.html', 'begin.html', 'welkom.html', 'inrichten.html']) await writeFile(join(dir, naam), `<title>${naam}</title>`, 'utf-8');
    return dir;
  }

  it('opent in de add-on zonder configuratie het welkom, en elke pagina van de app gaat erheen', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding, withoutConfig: true, webDir: await paginas() });
    expect(await (await fetch(`${base}/`)).text()).toContain('begin.html');
    for (const pagina of ['thuis.html', 'inrichten.html', 'welkom.html']) {
      const res = await fetch(`${base}/${pagina}`, { redirect: 'manual' });
      expect(res.status, pagina).toBe(302);
      // Relatief: achter Ingress staat de app onder een pad van Home Assistant.
      expect(res.headers.get('location'), pagina).toBe('begin.html');
    }
    // De oude schaduwpagina is De motor geworden (besluit 337): een oude bladwijzer komt daar.
    const oud = await fetch(`${base}/index.html`, { redirect: 'manual' });
    expect(oud.status).toBe(302);
    expect(oud.headers.get('location')).toBe('motor.html');
  });

  it('opent in de add-on met een configuratie de app, en het welkom is dan voorbij', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding, webDir: await paginas() });
    expect(await (await fetch(`${base}/`)).text()).toContain('thuis.html');
    const res = await fetch(`${base}/begin.html`, { redirect: 'manual' });
    expect(res.headers.get('location')).toBe('thuis.html');
  });

  it('opent op de NAS de app, en de oude schaduwpagina gaat naar De motor (besluit 337)', async () => {
    const { base } = await start({ webDir: await paginas() });
    expect(await (await fetch(`${base}/`)).text()).toContain('thuis.html');
    expect((await fetch(`${base}/index.html`, { redirect: 'manual' })).headers.get('location')).toBe('motor.html');
    expect((await fetch(`${base}/begin.html`, { redirect: 'manual' })).status).toBe(200);
  });

  it('vraagt achter Ingress wie je bent bij je eerste bezoek, met een relatieve weg terug', async () => {
    const { onboarding } = await createOnboarding();
    const { base } = await start({ onboarding, webDir: await paginas(), access: { kind: 'ingress', supervisor: VAN_HIER }, herken: async () => 'welkom' });
    const res = await fetch(`${base}/`, { redirect: 'manual', headers: { 'x-remote-user-id': 'u-1', 'x-remote-user-name': 'ricardo' } });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('welkom.html?terug=thuis.html#welkom');
    // Welkom zelf niet, anders kom je er nooit.
    expect((await fetch(`${base}/welkom.html`, { redirect: 'manual', headers: { 'x-remote-user-id': 'u-1' } })).status).toBe(200);
  });

  it('vraagt de dienst altijd naast de pagina, ook de microfoon, zodat het achter Ingress werkt', async () => {
    // Achter Ingress staat de app onder /api/hassio_ingress/…; een pad met een / vooraan gaat
    // naar Home Assistant zelf. Zo sloot Home Assistant de microfoon meteen (versie 0.34.1).
    const map = new URL('../../frontend/src/', import.meta.url);
    const fout: string[] = [];
    for (const naam of (await readdir(map)).filter((n) => n.endsWith('.js'))) {
      const tekst = await readFile(new URL(naam, map), 'utf-8');
      for (const [i, regel] of tekst.split('\n').entries()) {
        if (/^\s*(\*|\/\/)/.test(regel)) continue;
        if (/['"`]\/(api|auth)\/|location\.host\}?\//.test(regel)) fout.push(`${naam}:${i + 1}`);
      }
    }
    expect(fout).toEqual([]);
  });

  it('geeft bij het voorstel het huis uit Home Assistant, en start na het opslaan opnieuw', async () => {
    const { onboarding, dir } = await createOnboarding();
    const huis = { etages: [] } as unknown as HouseReport;
    let herstart = 0;
    const { base } = await start({ onboarding, withoutConfig: true, welkomHuis: () => huis, naOnboarding: () => (herstart += 1) });
    const voorstel = (await (await fetch(`${base}/api/onboarding`)).json()) as { huis: unknown };
    expect(voorstel.huis).toEqual(huis);
    const post = () => fetch(`${base}/api/onboarding`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ antwoorden: {} }) });
    // Geweigerd (er staat al iets): niet opnieuw starten.
    await writeFile(join(dir, 'al-iets.json'), '{}', 'utf-8');
    expect((await post()).status).toBe(422);
    expect(herstart).toBe(0);
    await rm(join(dir, 'al-iets.json'));
    expect((await post()).status).toBe(200);
    expect(herstart).toBe(1);
  });
});

describe('gevoel en toelichting, de tweede deur (besluit 84)', () => {
  async function feedbackDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-gevoel-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    return dir;
  }

  it('bestaat niet wanneer hij niet is meegegeven', async () => {
    const { base } = await start({});
    const res = await fetch(`${base}/api/gevoel`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ zoneId: 'woonkamer', gevoel: 'goed' }),
    });
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('GET, HEAD');
  });

  it('legt een gevoel vast en geeft het terug', async () => {
    const dir = await feedbackDir();
    const feedback = new FeedbackLog({ logDir: dir, zoneIds: exampleSite.zones.map((z) => z.id) });
    const { base } = await start({ feedback });

    const res = await fetch(`${base}/api/gevoel`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ zoneId: 'woonkamer', gevoel: 'te_warm' }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ zoneId: 'woonkamer', gevoel: 'te_warm' });

    const list = (await (await fetch(`${base}/api/gevoel`)).json()) as { gevoel?: string }[];
    expect(list.map((r) => r.gevoel)).toEqual(['te_warm']);
    expect(await readFile(join(dir, 'gevoel.ndjson'), 'utf-8')).toContain('"te_warm"');
  });

  it('weigert wat niet in de lijst staat, met een reden', async () => {
    const dir = await feedbackDir();
    const feedback = new FeedbackLog({ logDir: dir, zoneIds: ['woonkamer'] });
    const { base } = await start({ feedback });
    for (const body of [
      { zoneId: 'kelder', gevoel: 'goed' },
      { zoneId: 'woonkamer', gevoel: 'heerlijk' },
      { zoneId: 'woonkamer', toelichting: '<script>' },
      { zoneId: 'woonkamer', gevoel: 'goed', toelichting: 'koken' },
      { zoneId: 'woonkamer' },
    ]) {
      const res = await fetch(`${base}/api/gevoel`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('houdt de muur overeind voor elke andere route en methode', async () => {
    const dir = await feedbackDir();
    const feedback = new FeedbackLog({ logDir: dir, zoneIds: ['woonkamer'] });
    const { base } = await start({ feedback });
    for (const path of ['/api/state', '/api/site', '/api/onboarding', '/']) {
      const res = await fetch(`${base}${path}`, { method: 'POST' });
      expect(res.status, path).toBe(405);
    }
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const res = await fetch(`${base}/api/gevoel`, { method });
      expect(res.status, method).toBe(405);
      expect(res.headers.get('allow')).toBe('GET, HEAD, POST');
    }
  });
});

describe('de assistent die uitlegt (ONTWERP §7, fase 1)', () => {
  it('beantwoordt een vaste vraag uit het laatste besluit', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const res = await fetch(`${base}/api/vraag?v=waarom&kamer=zolder`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { vraag: string; kamer: string; antwoord: string; gesproken: string };
    expect(body.vraag).toBe('waarom');
    expect(body.kamer).toBe('zolder');
    expect(body.antwoord).toContain('24,5°');
    // Hoe het klinkt, voor de stem van het apparaat (besluit 142).
    expect(body.gesproken).toContain('24 komma 5 graden');
    expect(body.gesproken).not.toContain('°');
  });

  it('spreekt Engels als dat gevraagd wordt', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const body = (await (await fetch(`${base}/api/vraag?v=nu&taal=en`)).json()) as { antwoord: string };
    expect(body.antwoord).toContain('I do not switch anything myself yet');
  });

  it('weigert een vraag die hij niet kent, met een reden', async () => {
    const { base } = await start({ latest: () => snapshot() });
    for (const q of ['', 'v=hoi', 'v=waarom', 'v=doe&kamer=zolder', 'v=nu&taal=fr']) {
      const res = await fetch(`${base}/api/vraag?${q}`);
      expect(res.status, q).toBe(400);
      expect(((await res.json()) as { fout: string }).fout, q).not.toBe('');
    }
  });

  it('schakelt niets, ook niet bij een opdracht', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const res = await fetch(`${base}/api/vraag?v=doe&kamer=zolder&wens=koelen&temperatuur=21`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { antwoord: string }).antwoord).toContain('Schakelen mag ik nog niet');
    const post = await fetch(`${base}/api/vraag?v=doe&kamer=zolder&wens=koelen`, { method: 'POST' });
    expect(post.status).toBe(405);
  });

  it('begrijpt een vraag in eigen woorden (besluit 115)', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const vraag = async (tekst: string) => {
      const res = await fetch(`${base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst })}`);
      return { status: res.status, body: (await res.json()) as { vraag: string; kamer: string | null; antwoord: string; link?: { href: string }; voorbeelden?: string[] } };
    };
    // Over het huis: dezelfde antwoorden als de vaste vragen.
    const huis = await vraag('Waarom koelt de zolder?');
    expect(huis.body.vraag).toBe('waarom');
    expect(huis.body.kamer).toBe('zolder');
    expect(huis.body.antwoord).toContain('24,5°');
    // Over de app: een antwoord met een knop.
    const app = await vraag('Waar vul ik de prijzen in?');
    expect(app.body.vraag).toBe('app');
    expect(app.body.link?.href).toBe('energie.html#prijzen');
    // Niets herkend: voorbeelden.
    expect((await vraag('banaan')).body.voorbeelden?.length).toBeGreaterThan(0);
    // Leeg of te lang wordt geweigerd.
    expect((await vraag('')).status).toBe(400);
    expect((await vraag('x'.repeat(201))).status).toBe(400);
  });
});

describe('het logboek om te delen (4 november 2026)', () => {
  it('geeft de laatste waarschuwingen en fouten, opgeschoond', async () => {
    leegLogboek();
    bewaarRegel('waarschuwing', ['Eerste start niet opgeslagen: De configuratie is zo niet bruikbaar.\n  zones.0: kapot, via 192.168.1.20']);
    const { base } = await start({ latest: () => snapshot() });
    const res = await fetch(`${base}/api/logboek`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { regels: { niveau: string; tekst: string }[] };
    expect(body.regels.at(-1)!.tekst).toContain('zones.0: kapot, via [ip]');
    leegLogboek();
  });
});

describe('de zoninval (besluit 93)', () => {
  it('wacht op de ligging van het huis in plaats van te gokken', async () => {
    const { base } = await start({ latest: () => snapshot(), location: null });
    const res = await fetch(`${base}/api/zon`);
    expect(res.status).toBe(503);
    expect(((await res.json()) as { wachten: string }).wachten).toContain('Home Assistant');
  });

  // Zonder gevels en panelen toch de stand van de zon: anders was het in de app nacht, ook overdag.
  it('zegt zonder gevels en panelen toch waar de zon staat', async () => {
    const { base } = await start({ latest: () => snapshot(), withoutConfig: true, location: { latDeg: 52.1, lonDeg: 5.1 } });
    const res = await fetch(`${base}/api/zon`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { zon: { boven: boolean }; dag: { opMs: number | null; onderMs: number | null }; gevels: unknown[]; panelen: unknown[]; heldereLuchtW: number; zonderLigging: boolean };
    expect(typeof body.zon.boven).toBe('boolean');
    expect(body.dag.opMs).not.toBeNull();
    expect(body.gevels).toEqual([]);
    expect(body.panelen).toEqual([]);
    expect(body.heldereLuchtW).toBe(0);
    expect(body.zonderLigging).toBe(true);
  });

  it('zegt waar de zon staat, op welke gevel hij valt en wat de panelen bij een heldere lucht leveren', async () => {
    const { base } = await start({ latest: () => snapshot(), location: { latDeg: 52.1, lonDeg: 5.1 } });
    const res = await fetch(`${base}/api/zon`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      zon: { boven: boolean };
      gevels: { id: string; inDeZon: boolean }[];
      panelen: unknown[];
      kwartieren: unknown[];
      heldereLucht: { bron: string; dagen: number; factor: number };
    };
    expect(body.gevels.map((g) => g.id)).toEqual(['voorgevel', 'achtergevel']);
    // Geleerd of geschat, en dat staat erbij (besluit 93).
    expect(['geleerd', 'geschat']).toContain(body.heldereLucht.bron);
    expect(body.heldereLucht.factor).toBeGreaterThan(0);
    expect(body.panelen).toHaveLength(2);
    expect(body.kwartieren.length).toBeGreaterThanOrEqual(92);
    // Nooit allebei in de zon: ze kijken tegenovergesteld.
    expect(body.gevels.filter((g) => g.inDeZon).length).toBeLessThanOrEqual(1);
  });
});

describe('het huis als navigatie (ONTWERP §4)', () => {
  it('wacht op de registers van Home Assistant in plaats van een leeg huis te tonen', async () => {
    const { base } = await start({ latest: () => snapshot(), house: () => null });
    expect((await fetch(`${base}/api/huis`)).status).toBe(503);
  });

  it('geeft het huis door zoals de dienst het opbouwde, en leest alleen', async () => {
    const house: HouseReport = {
      indeling: 'voorstel',
      dakEtage: null,
      rond: null,
      accu: null,
      woning: 'vrijstaand',
      gebouw: null,
      ligging: null,
      etages: [{ id: 'bg', naam: 'Begane grond', lampenAan: 0, samenvatting: summarize([]), ruimtes: [] }],
      lampenAan: 0,
      samenvatting: summarize([]),
      zonderRuimte: [],
      lampgroepen: [],
      verborgen: [],
      onvindbaar: [],
      batterijen: [],
      filters: [],
      toegang: [],
      drempels: { batterij: 10, filter: 10 },
      opslag: { batterij: null, auto: null, autos: [] },
    };
    const { base } = await start({ latest: () => snapshot(), house: () => house });
    const res = await fetch(`${base}/api/huis`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ...house, lichtBedienen: false, schermenBedienen: false });
    expect((await fetch(`${base}/api/huis`, { method: 'POST' })).status).toBe(405);
  });
});

describe('licht bedienen (besluit 97)', () => {
  const lamp = (id: string, aan: boolean) => ({
    id,
    naam: id,
    haNaam: id,
    soort: 'licht' as const,
    stand: aan ? 'aan' : 'uit',
    standCode: aan ? ('aan' as const) : ('uit' as const),
    aan,
    helderheidPct: null,
    positiePct: null,
    actuatorId: null,
    zone: null,
    groepen: [],
    dimbaar: true,
    kleurtemp: false,
    meting: null,
    klimaat: null,
    meetKamer: false,
  });
  const room = (id: string, apparaten: ReturnType<typeof lamp>[]) => ({
    id,
    naam: id,
    zoneId: null,
    meedoenMet: null,
    zones: [],
    temperatuurC: null,
    vochtPct: null,
    gemetenDoor: null,
    meetMet: [],
    status: null,
    lampenAan: apparaten.filter((d) => d.aan).length,
    samenvatting: summarize(apparaten),
    apparaten,
    scenes: id === 'hal' ? [{ id: 'scene.hal_avond', naam: 'Avond', actief: false, groep: 'Hal', gebruiktMs: null, kleuren: [], wit: false }] : [],
    buiten: null,
    soort: null,
    soortGekozen: false,
    bronnen: [],
  });
  const house: HouseReport = {
    indeling: 'eigen',
    dakEtage: null,
    rond: null,
    accu: null,
    woning: 'vrijstaand',
    gebouw: null,
    ligging: null,
    etages: [
      { id: 'e2', naam: 'Zolder', lampenAan: 1, samenvatting: summarize([]), ruimtes: [room('zolder', [lamp('light.zolder', true)])] },
      { id: 'bg', naam: 'Beneden', lampenAan: 1, samenvatting: summarize([]), ruimtes: [room('hal', [lamp('light.hal', true), lamp('light.trap', false)])] },
    ],
    lampenAan: 2,
    samenvatting: summarize([]),
    zonderRuimte: [],
    lampgroepen: [],
    verborgen: [],
    onvindbaar: [],
    batterijen: [],
    filters: [],
    toegang: [],
    drempels: { batterij: 10, filter: 10 },
    opslag: { batterij: null, auto: null, autos: [] },
  };

  async function withLights() {
    const calls: { service: string; ids: readonly string[]; data: Record<string, unknown> }[] = [];
    const lights = new LightSwitch({
      house: () => house,
      call: async (service, ids, data) => {
        calls.push({ service, ids, data });
      },
    });
    const started = await start({ latest: () => snapshot(), house: () => house, lights });
    const post = (body: unknown) => fetch(`${started.base}/api/licht`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    return { ...started, calls, post };
  }

  it('vraagt het huis in de taal van de app (besluit 185)', async () => {
    const talen: (string | undefined)[] = [];
    const { base } = await start({ house: (lang) => (talen.push(lang), house) });
    await fetch(`${base}/api/huis`, { headers: { 'x-taal': 'en' } });
    await fetch(`${base}/api/huis`);
    // Een taal die de app niet kent, wordt Nederlands.
    await fetch(`${base}/api/huis?taal=fr`);
    expect(talen).toEqual(['en', 'nl', 'nl']);
  });

  it('bestaat niet wanneer het niet is meegegeven', async () => {
    const { base } = await start({ latest: () => snapshot(), house: () => house });
    expect((await fetch(`${base}/api/licht`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
  });

  it('zet een scène van een eigen ruimte aan, en weigert een andere (besluit 100)', async () => {
    const scenes: string[] = [];
    const lights = new LightSwitch({ house: () => house, call: async () => {}, callScene: async (id) => void scenes.push(id) });
    const started = await start({ house: () => house, lights });
    const post = (body: unknown) => fetch(`${started.base}/api/scene`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    expect((await post({ id: 'scene.hal_avond' })).status).toBe(200);
    expect(scenes).toEqual(['scene.hal_avond']);
    expect((await post({ id: 'scene.garage_feest' })).status).toBe(404);
    expect((await post({ id: 'light.hal' })).status).toBe(400);
    expect(scenes).toEqual(['scene.hal_avond']);
  });

  it('schakelt niets als licht bedienen in de app uit staat, en zegt dat (besluit 111)', async () => {
    let aan = false;
    const calls: string[] = [];
    const lights = new LightSwitch({ house: () => house, call: async (service) => void calls.push(service), callScene: async (id) => void calls.push(id) });
    const started = await start({ house: () => house, lights, lichtAan: () => aan });
    const post = (pad: string, body: unknown) => fetch(`${started.base}${pad}`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    expect((await post('/api/licht', { doel: 'lamp', id: 'light.hal', aan: true })).status).toBe(503);
    expect((await post('/api/scene', { id: 'scene.hal_avond' })).status).toBe(503);
    expect(((await (await fetch(`${started.base}/api/huis`)).json()) as { lichtBedienen: boolean }).lichtBedienen).toBe(false);
    expect(calls).toEqual([]);
    // Weer aan: dan schakelt het, binnen de grens van de installatie.
    aan = true;
    expect((await post('/api/licht', { doel: 'lamp', id: 'light.hal', aan: true })).status).toBe(200);
    expect(calls.length).toBe(1);
  });

  it('bedient een scherm alleen als het mag, en geeft een RTS-scherm geen stand (besluit 121)', async () => {
    const scherm = (id: string, terugmelding: boolean) => ({ id, naam: id, haNaam: id, soort: 'screen' as const, stand: 'open', standCode: 'open' as const, aan: false, helderheidPct: null, positiePct: terugmelding ? 100 : null, actuatorId: null, zone: null, groepen: [], dimbaar: false, kleurtemp: false, meting: null, klimaat: null, meetKamer: false, scherm: { terugmelding, standKiezen: terugmelding } });
    const metSchermen = { ...house, etages: house.etages.map((e, i) => (i === 0 ? { ...e, ruimtes: e.ruimtes.map((r, j) => (j === 0 ? { ...r, apparaten: [...r.apparaten, scherm('cover.screen', true), scherm('cover.zonnescherm', false)] } : r)) } : e)) };
    let aan = false;
    const calls: [string, string, Record<string, unknown>][] = [];
    const covers = new CoverSwitch({ house: () => metSchermen, call: async (service, id, data) => void calls.push([service, id, data]) });
    const started = await start({ house: () => metSchermen, covers, schermenAan: () => aan });
    const post = (body: unknown) => fetch(`${started.base}/api/scherm`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    expect((await post({ id: 'cover.screen', actie: 'dicht' })).status).toBe(503);
    expect(((await (await fetch(`${started.base}/api/huis`)).json()) as { schermenBedienen: boolean }).schermenBedienen).toBe(false);
    aan = true;
    expect((await post({ id: 'cover.screen', actie: 'stand', standPct: 40 })).status).toBe(200);
    expect((await post({ id: 'cover.zonnescherm', actie: 'stand', standPct: 40 })).status).toBe(400);
    expect((await post({ id: 'cover.zonnescherm', actie: 'open' })).status).toBe(200);
    expect((await post({ id: 'cover.garagedeur', actie: 'open' })).status).toBe(404);
    expect(calls).toEqual([['set_cover_position', 'cover.screen', { position: 40 }], ['open_cover', 'cover.zonnescherm', {}]]);
    expect((await fetch(`${started.base}/api/scherm`)).status).toBe(405);
    // Zonder schermbediening bestaat de deur niet.
    const zonder = await start({ house: () => metSchermen });
    expect((await fetch(`${zonder.base}/api/scherm`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
  });

  it('bedient met een zin via dezelfde deur, en zegt het in eigen woorden (besluit 148)', async () => {
    const calls: { service: string; ids: readonly string[]; data: Record<string, unknown> }[] = [];
    const lights = new LightSwitch({ house: () => house, call: async (service, ids, data) => void calls.push({ service, ids, data }) });
    let antwoordModel: unknown = 'Klaar, het licht in de hal is uit.';
    const model = async () => antwoordModel;
    const started = await start({ latest: () => snapshot(), house: () => house, lights, praten: { model: () => model, proef: () => model, bedienen: () => true } });
    const vraag = async (tekst: string) =>
      (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst })}`)).json()) as { vraag: string; antwoord: string; eigen?: boolean; ruimte?: string; opdracht?: { pad: string; body: unknown } };
    const b = await vraag('licht hal uit');
    expect(b).toMatchObject({ vraag: 'bedien', opdracht: { pad: 'api/licht', body: { doel: 'kamer', id: 'hal', aan: false } }, antwoord: 'Klaar, het licht in de hal is uit.', eigen: true, ruimte: 'hal' });
    // De vraag zelf schakelt niets: de pagina stuurt de opdracht naar de deur.
    expect(calls).toEqual([]);
    expect((await fetch(`${started.base}/${b.opdracht!.pad}`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(b.opdracht!.body) })).status).toBe(200);
    expect(calls).toEqual([{ service: 'turn_off', ids: ['light.hal', 'light.trap'], data: {} }]);
    // Een getal dat er niet stond: het vaste antwoord.
    antwoordModel = 'Het licht in de hal is uit, 3 lampen.';
    expect(await vraag('licht hal uit')).toMatchObject({ antwoord: 'Het licht in de hal is uit.', eigen: false });
    // Wat de woordzoeker niet begrijpt, kiest het model uit de lijst, als plan (besluit 213).
    antwoordModel = { soort: 'doen', stappen: JSON.stringify([{ soort: 'licht', id: 'light.trap', actie: 'aan' }]) };
    // Met licht dat bij het moment past (besluit 209), want de lamp was uit.
    expect((await vraag('het is te donker op de trap')).opdracht?.body).toMatchObject({ doel: 'lamp', id: 'light.trap', aan: true });
    // Iets buiten de lijst wordt niets.
    antwoordModel = { soort: 'doen', stappen: [{ soort: 'scherm', id: 'cover.garagedeur', actie: 'open' }] };
    expect((await vraag('doe de garage open')).opdracht).toBeUndefined();
    // Is het model te traag (de teller), dan meteen het vaste antwoord, zonder het te vragen.
    let gevraagd = 0;
    const telModel = async () => (gevraagd++, 'Klaar, het licht in de hal is uit.');
    const traag = await start({ latest: () => snapshot(), house: () => house, lights, praten: { model: () => telModel, proef: () => telModel, bedienen: () => true, eigenWoorden: () => false } });
    const t = (await (await fetch(`${traag.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst: 'licht hal uit' })}`)).json()) as { antwoord: string; eigen: boolean };
    expect(t).toMatchObject({ antwoord: 'Het licht in de hal is uit.', eigen: false });
    expect(gevraagd).toBe(0);
    // Zonder bedienen bij Functies: alleen praten.
    const zonder = await start({ latest: () => snapshot(), house: () => house, lights, praten: { model: () => null, proef: () => model, bedienen: () => false } });
    expect(((await (await fetch(`${zonder.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst: 'licht hal uit' })}`)).json()) as { opdracht?: unknown }).opdracht).toBeUndefined();
  });

  it('plant een opdracht voor later in plaats van hem meteen te doen, zegt wat er gepland staat, en annuleert (besluit 218)', async () => {
    const calls: string[] = [];
    const lights = new LightSwitch({ house: () => house, call: async (service) => void calls.push(service) });
    const herinneringen = new Herinneringen({ map: null });
    const tedoen: TeDoenDienst = {
      keus: () => ({ aan: true, boodschappen: null, todo: null, afval: null, gezin: null }),
      herinneringen,
      leesLijsten: async () => ({}),
      leesAgendas: async () => ({}),
      lijst: async () => {},
      agendaVan: () => ({ aan: true, ids: [] }),
      naamVan: () => null,
    };
    const started = await start({ latest: () => snapshot(), house: () => house, lights, tedoen, praten: { model: () => null, proef: () => async () => null, bedienen: () => true } });
    const vraag = async (tekst: string) => (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst })}`)).json()) as { vraag: string; antwoord: string; opdracht?: unknown };
    const b = await vraag('Zet over 5 minuten het licht in de hal uit');
    expect(b.vraag).toBe('tedoen');
    // Vlak voor middernacht staat er "morgen om": dat hoort zo.
    expect(b.antwoord).toMatch(/^Goed, (morgen )?om \d\d:\d\d doe ik dit: zet het licht in de hal uit\.$/);
    // Er gaat nu niets naar de deur: de dienst doet het straks zelf.
    expect(b.opdracht).toBeUndefined();
    expect(calls).toEqual([]);
    const g = await herinneringen.gepland();
    expect(g).toHaveLength(1);
    expect(g[0]!.opdracht?.stappen).toEqual([{ pad: 'api/licht', body: expect.objectContaining({ doel: 'kamer', id: 'hal', aan: false }) }]);
    expect((await vraag('Wat staat er gepland?')).antwoord).toMatch(/^Gepland: (morgen )?om \d\d:\d\d: zet het licht in de hal uit\.$/);
    // Weghalen gaat door de deur, zoals elke opdracht (besluit 445): zo kan "doe maar terug" hem terugzetten.
    const weg = await vraag('Annuleer');
    expect(weg.antwoord).toMatch(/^Goed, dit is weggehaald\. (Morgen om|Om) \d\d:\d\d: zet het licht in de hal uit\.$/);
    expect(weg.opdracht).toEqual({ pad: 'api/te-doen', body: { actie: 'annuleer', id: g[0]!.id } });
    expect((await fetch(`${started.base}/api/te-doen`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actie: 'annuleer', id: g[0]!.id }) })).status).toBe(200);
    expect(await herinneringen.gepland()).toEqual([]);
    // Zonder tijd gewoon nu, zoals altijd.
    expect((await vraag('licht hal uit')).opdracht).toMatchObject({ pad: 'api/licht' });
  });

  it('onthoudt het gesprek: "doe maar terug" zet het licht zoals het was, ook na twee opdrachten in één zin (besluit 213)', async () => {
    const lights = new LightSwitch({ house: () => house, call: async () => {} });
    const started = await start({ latest: () => snapshot(), house: () => house, lights, praten: { model: () => null, proef: () => async () => '', bedienen: () => true } });
    const vraag = async (tekst: string, gesprek = 'wand-1234') =>
      (await (await fetch(`${started.base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst, gesprek })}`)).json()) as { antwoord: string; opdracht?: { pad: string; body: Record<string, unknown> }; meer?: unknown[] };
    // Een ander gesprek heeft niets om terug te zetten.
    expect((await vraag('doe maar terug')).antwoord).toBe('Er is niets om terug te zetten.');
    const b = await vraag('licht hal uit');
    expect(b.opdracht?.body).toMatchObject({ doel: 'kamer', id: 'hal', aan: false });
    expect((await vraag('doe maar terug', 'telefoon-99')).opdracht).toBeUndefined();
    const terug = await vraag('doe maar terug');
    expect(terug.antwoord).toBe('Ik heb het teruggezet zoals het was.');
    expect(terug.opdracht?.pad).toBe('api/licht');
    expect(terug.opdracht?.body).toMatchObject({ doel: 'lamp' });
    // Eén keer: daarna is er niets meer.
    expect((await vraag('doe maar terug')).opdracht).toBeUndefined();
  });

  it('heeft geen scènedeur zonder scènes', async () => {
    const lights = new LightSwitch({ house: () => house, call: async () => {} });
    const started = await start({ house: () => house, lights });
    expect((await fetch(`${started.base}/api/scene`, { method: 'POST', headers: JSON_HEADERS, body: '{"id":"scene.hal_avond"}' })).status).toBe(405);
  });

  it('zet wit in kelvin binnen het bereik van de lamp, en kleur alleen op een lamp die het kan (besluit 100)', async () => {
    const calls: { ids: readonly string[]; data: Record<string, unknown> }[] = [];
    const colourHouse: HouseReport = {
      ...house,
      etages: house.etages.map((f) => ({
        ...f,
        ruimtes: f.ruimtes.map((r) => ({
          ...r,
          apparaten: r.apparaten.map((d) => (d.id === 'light.hal' ? { ...d, licht: { wit: { minK: 2200, maxK: 4000 }, kleur: false, kelvin: null, tint: null } } : d)),
        })),
      })),
    };
    const lights = new LightSwitch({ house: () => colourHouse, call: async (_s, ids, data) => void calls.push({ ids, data }) });
    const started = await start({ house: () => colourHouse, lights });
    const post = (body: unknown) => fetch(`${started.base}/api/licht`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: true, kelvin: 6500 })).status).toBe(200);
    expect(calls.at(-1)!.data).toEqual({ color_temp_kelvin: 4000 });
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: true, tint: [200, 80] })).status).toBe(400);
    expect((await post({ doel: 'kamer', id: 'hal', aan: true, tint: [200, 80] })).status).toBe(400);
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: true, kelvin: 3000, kleur: 'warm' })).status).toBe(400);
  });

  it('zet een etage, een kamer of het huis uit, met alleen de lampen die het huis toont', async () => {
    const { post, calls, base } = await withLights();
    expect((await (await fetch(`${base}/api/huis`)).json()) as { lichtBedienen: boolean }).toMatchObject({ lichtBedienen: true });
    expect(await (await post({ doel: 'etage', id: 'bg', aan: false })).json()).toEqual({ lampen: 2 });
    expect((await post({ doel: 'huis', aan: false })).status).toBe(200);
    expect((await post({ doel: 'lamp', id: 'light.zolder', aan: true, helderheidPct: 40 })).status).toBe(200);
    expect((await post({ doel: 'lamp', id: 'light.zolder', aan: true, kleur: 'warm' })).status).toBe(200);
    expect(calls).toEqual([
      { service: 'turn_off', ids: ['light.hal', 'light.trap'], data: {} },
      { service: 'turn_off', ids: ['light.zolder', 'light.hal', 'light.trap'], data: {} },
      { service: 'turn_on', ids: ['light.zolder'], data: { brightness_pct: 40 } },
      { service: 'turn_on', ids: ['light.zolder'], data: { color_temp_kelvin: 2700 } },
    ]);
  });

  it('weigert wat niet klopt, en zet nooit een hele etage of het huis aan', async () => {
    const { post, calls } = await withLights();
    expect((await post({ doel: 'huis', aan: true })).status).toBe(400);
    expect((await post({ doel: 'etage', id: 'bg', aan: true })).status).toBe(400);
    expect((await post({ doel: 'lamp', id: 'climate.beneden', aan: false })).status).toBe(404);
    expect((await post({ doel: 'kamer', id: 'kelder', aan: false })).status).toBe(404);
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: false, helderheidPct: 50 })).status).toBe(400);
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: false, kleur: 'warm' })).status).toBe(400);
    expect((await post({ doel: 'lamp', id: 'light.hal', aan: true, kleur: 'paars' })).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it('houdt de muur overeind voor elke andere route en methode', async () => {
    const { base } = await withLights();
    for (const path of ['/api/state', '/api/huis', '/api/indeling', '/']) {
      expect((await fetch(`${base}${path}`, { method: 'POST' })).status, path).toBe(405);
    }
    for (const method of ['PUT', 'DELETE']) {
      expect((await fetch(`${base}/api/licht`, { method })).status, method).toBe(405);
    }
  });
});

describe('de indeling (besluit 96)', () => {
  const known = { deviceIds: new Set(['nest']), zoneIds: new Set(exampleSite.zones.map((z) => z.id)) };
  const layout: Layout = {
    versie: 1,
    etages: { bg: 'Beneden' },
    kamers: [{ id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', zones: [], regelzone: 'woonkamer', haGebied: null }],
    apparaten: { nest: { naam: 'Thermostaat', kamer: 'woonkamer', zone: null } },
  };

  async function withLayout() {
    const dir = await mkdtemp(join(tmpdir(), 'hems-indeling-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    return start({ latest: () => snapshot(), layout: { store, proposal: () => layout } });
  }

  it('bestaat niet wanneer hij niet is meegegeven', async () => {
    const { base } = await start({ latest: () => snapshot() });
    const res = await fetch(`${base}/api/indeling`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(layout) });
    expect(res.status).toBe(405);
  });

  it('geeft het voorstel, de vaste etages en de regelgebieden, en bewaart een indeling', async () => {
    const { base } = await withLayout();
    const before = (await (await fetch(`${base}/api/indeling`)).json()) as {
      indeling: unknown;
      voorstel: Layout;
      etages: { id: string }[];
      regelzones: { id: string }[];
    };
    expect(before.indeling).toBeNull();
    expect(before.voorstel.kamers).toHaveLength(1);
    expect(before.etages.map((e) => e.id)).toEqual(['e2', 'e1', 'bg', 'buiten']);
    expect(before.regelzones.map((z) => z.id)).toEqual(exampleSite.zones.map((z) => z.id));

    const saved = await fetch(`${base}/api/indeling`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(layout) });
    expect(saved.status).toBe(200);
    const after = (await (await fetch(`${base}/api/indeling`)).json()) as { indeling: Layout };
    expect(after.indeling.apparaten['nest']!.naam).toBe('Thermostaat');
  });

  /*
   * De kamers volgen Home Assistant (besluit 362): een actie met een kamer
   * gaat op de indeling van nu, en de tekentafel zegt wat er nieuw, weg en
   * verborgen is.
   */
  it('verbergt en verplaatst een kamer op de indeling van nu, en zegt wat er in Home Assistant veranderde', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-kamers-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const kamer = (id: string, extra = {}) => ({ id, naam: id, etage: 'bg', zones: [], regelzone: null, haGebied: id, ...extra });
    const basis: Layout = { ...layout, kamers: [...layout.kamers, kamer('serre', { nieuwMs: Date.now() }), kamer('hok'), kamer('terras')], haBekend: ['serre', 'hok', 'terras'] };
    expect((await store.save(basis)).ok).toBe(true);
    const registers = {
      floors: [],
      areas: ['serre', 'hok', 'gang'].map((id) => ({ area_id: id, name: id })),
      devices: [],
      entities: [{ entity_id: 'light.gang', device_id: null, area_id: 'gang' }],
    };
    const gebieden = { registers, apparaten: new Map(), buiten: () => false, bestaat: () => true, kamerVan: (id: string) => kamer(id) } as unknown as GebiedenNu;
    const ruimte = (id: string) => ({ id, naam: id, soort: null, apparaten: [], zones: [] });
    const house = () => {
      const weg = new Set(store.current?.kamersVerborgen ?? []);
      const alle = (store.current?.kamers ?? []).map((k) => ruimte(k.id));
      return { woning: 'rij', zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: alle.filter((r) => !weg.has(r.id)) }], verborgenKamers: alle.filter((r) => weg.has(r.id)) } as unknown as HouseReport;
    };
    let klaar = true;
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => layout, gebieden: () => (klaar ? gebieden : null) } });
    const doe = (x: object) => fetch(`${base}/api/indeling`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { kamers: { id: string; nieuw?: boolean }[]; kamersHa: Record<string, unknown> };

    const eerst = await lees();
    expect(eerst.kamers.filter((k) => k.nieuw).map((k) => k.id)).toEqual(['serre']);
    expect(eerst.kamersHa).toEqual({
      weg: [{ id: 'terras', naam: 'terras', etage: 'bg', apparaten: 0, verwarming: false }],
      ook: [{ id: 'gang', naam: 'gang', etage: 'bg' }],
      verborgen: [],
      verwarming: ['woonkamer'],
    });

    expect((await doe({ actie: 'verbergen', kamer: 'hok' })).status).toBe(200);
    expect((await lees()).kamersHa).toMatchObject({ verborgen: [{ id: 'hok', naam: 'hok', soort: null, apparaten: 0 }] });
    expect((await doe({ actie: 'houden', kamer: 'terras' })).status).toBe(200);
    expect((await doe({ actie: 'toevoegen', gebied: 'gang' })).status).toBe(200);
    expect((await lees()).kamersHa).toMatchObject({ weg: [], ook: [] });
    // Wat niet mag, verandert niets.
    expect((await doe({ actie: 'weghalen', kamer: 'woonkamer' })).status).toBe(409);
    expect((await doe({ actie: 'weghalen', kamer: 'nergens' })).status).toBe(404);
    klaar = false;
    expect((await doe({ actie: 'weghalen', kamer: 'hok' })).status).toBe(503);
    expect(store.current!.kamers.map((k) => k.id)).toEqual(['woonkamer', 'serre', 'hok', 'terras', 'gang']);
  });

  /*
   * De add-on (besluit 362): Node kent daar alleen Engels, en schreef de dag
   * van het kijken als 11/29/2026. Dan werd niets bewaard wat de kaarten
   * vonden, en kreeg het huis de verkeerde voorkant. Zonder kaart, opnieuw
   * kijken en dan de kaart kiezen zet dat recht, ook als er al getekend is.
   */
  it('bewaart wat de kaarten vonden ook waar Node alleen Engels kent, en zet daarna de voorkant recht', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-addon-datum-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    // Een huis waarvan de voorkant niet bekend is, zoals bij de meeste nieuwe huizen.
    const { geometry: _g, ...zonderVoorkant } = exampleSite;
    const view = () => connectionView({ base: zonderVoorkant, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    // Een verzonnen plek in het water: een huis van 6 (noord-zuid) bij 10 meter, met de straat van het adres 12 m ten oosten.
    const [lat, lon] = [52.7011, 5.3123];
    const punt = (n: number, o: number) => ({ lat: lat + n / 110_540, lon: lon + o / (111_320 * Math.cos((lat * Math.PI) / 180)) });
    const huis = { geometry: [punt(-3, -5), punt(-3, 5), punt(3, 5), punt(3, -5), punt(-3, -5)] };
    const straat = { type: 'way', tags: { highway: 'residential', name: 'Proefstraat' }, geometry: [punt(-60, 17), punt(60, 17)] };
    const adres = { type: 'node', ...punt(0, 0), tags: { 'addr:street': 'Proefstraat' } };
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: lat, lonDeg: lon }),
      kaartAntwoord: async () => ({ elements: [huis, straat, adres] }),
      bagVak: async () => null,
    });
    const stuur = async (x: object) => {
      const res = await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
      expect(res.status, await res.clone().text()).toBe(200);
    };
    type Antwoord = { bron: string; nul: { u: number; v: number }; tekening: Record<string, { vakken: number[][] }[]>; bronnen: Record<string, { blokken: { soort: string; b: number; d: number }[] }> };
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as Antwoord;
    const maat = async () => {
      const { b, d } = (await lees()).bronnen['osm']!.blokken.find((x) => x.soort === 'hoofdhuis')!;
      return [Math.round(b), Math.round(d)];
    };
    const kies = async (bron: string) => {
      const nu = await lees();
      await stuur({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[nu.nul.u, nu.nul.v, 5, 5]] }] }, zones: {}, bron, nul: nu.nul });
    };
    // De opmaak zoals in de add-on, in elke taal.
    const engels = vi.spyOn(Date.prototype, 'toLocaleDateString').mockReturnValue('11/29/2026');
    cleanups.push(async () => void engels.mockRestore());

    // Zoals het mis ging: de kaart gekozen zonder wat het kijken vond. De voorkant ligt dan aan de lange kant.
    await stuur({ kijk: true });
    await kies('osm');
    const { straten: _s, tekenVoorDeg: _t, kaartStand: _k, ...kaal } = conn.current!.daken!;
    await conn.save({ ...conn.current!, daken: kaal });
    expect(await maat()).toEqual([10, 6]);

    // Opnieuw kijken bewaart de straat weer, maar een getekende kaart draait niet.
    await stuur({ kijk: true });
    expect(conn.current?.daken?.kaartStand?.datum).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(conn.current?.daken?.straten?.[0]).toMatchObject({ adres: true });
    expect(await maat()).toEqual([10, 6]);

    // Zonder kaart, kijken en dan de kaart: de voorkant ligt aan de straat, en de tekening is er nog.
    await kies('zelf');
    await stuur({ kijk: true });
    expect(conn.current?.daken?.tekenVoorDeg).toBe(90);
    await kies('osm');
    expect(await maat()).toEqual([6, 10]);
    expect((await lees()).tekening['bg']![0]!.vakken[0]!.slice(2)).toEqual([5, 5]);
  });

  /*
   * Een getekend huis dat gedraaid staat (besluit 362, 29 november 2026): eerst
   * kon het huis niet draaien en was Laat zo de enige keuze. Draaien bewaart
   * het dak en de tekening samen, of allebei niet.
   */
  it('draait een getekend huis met alles mee, en bewaart het dak en de tekening samen', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-draai-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const { geometry: _g, ...zonderVoorkant } = exampleSite;
    const view = () => connectionView({ base: zonderVoorkant, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    // Een huis van 6 m (noord-zuid) bij 10 m, met de straat in het oosten. Eerder koos de bewoner Laat zo.
    const omtrek: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
    const daken = { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [{ id: 'hoofd', soort: 'hoofdhuis' as const, bron: 'kaart' as const, kaart: 'osm' as const, omtrek, dakvorm: 'zadel' as const, nokDeg: 90 }], straten: [{ richtingDeg: 90, afstand: 12, adres: true }], straatBevestigd: true };
    const eerste = validateConnection({ daken }, found, null);
    if (!eerste.ok) throw new Error(eerste.reden);
    await conn.save(eerste.answers);
    expect((await store.save({ ...layout, plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 4, 6]] }, { vakken: [[4, 0, 6, 6]] }] }, plattegrondBron: 'osm', woning: 'vrijstaand', buren: ['achter'], woningGezien: true })).ok).toBe(true);
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => layout }, connection: { store: conn, view, found: () => found } });
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
    type Voorbeeld = { ruimtes: { naam: string | null; vakken: number[][] }[] };
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { draai: { vraag: string | null; kanten: string[]; voorbeeld: { blijven: Voorbeeld; mee: Voorbeeld } | null }; tekening: Record<string, { kamer?: string; vakken: number[][] }[]>; nul: { u: number; v: number }; straten: { kant: string }[] };

    const voor = await lees();
    expect(voor.draai.vraag).toBe('rechts');
    expect(voor.draai.kanten).toEqual(['links', 'rechts', 'achter']);
    // Een andere kant komt pas als de pagina erom vraagt.
    const kant = (x: string) => fetch(`${base}/api/huistekening?draai=${x}`);
    expect(await (await kant('rechts')).json()).toEqual(voor.draai.voorbeeld);
    expect(Object.keys((await (await kant('achter')).json()) as object)).toEqual(['blijven', 'mee']);
    expect((await kant('voor')).status).toBe(409);
    // Een verkeerde vraag, en alleen een andere kant zonder keuze voor de kamers: dan verandert er niets.
    const toen = JSON.stringify([store.current, conn.current]);
    for (const [x, status] of [[{ draai: null }, 400], [{ draai: { kant: 'voor', kamers: 'mee' } }, 400], [{ draai: { kant: 'rechts' } }, 400]] as const) {
      expect((await stuur(x)).status, JSON.stringify(x)).toBe(status);
    }
    expect(JSON.stringify([store.current, conn.current])).toBe(toen);

    // Lukt de tekening niet, dan blijft ook het dak zoals het was.
    const mislukt = vi.spyOn(store, 'save').mockResolvedValueOnce({ ok: false, status: 429, reden: 'even te veel achter elkaar' });
    expect((await stuur({ draai: { kant: 'rechts', kamers: 'mee' } })).status).toBe(429);
    mislukt.mockRestore();
    expect(conn.current?.daken?.voorgevelDeg).toBeNull();
    expect((await lees()).draai.vraag).toBe('rechts');

    // Het voorbeeld is precies wat er bewaard wordt. Waar is de straat? › Rechts doet hetzelfde als draaien met alles
    // mee (besluit 373; eerst gaf dit 409 omdat de vakken van de kaart als getekend telden).
    expect((await stuur({ straat: { kant: 'rechts' } })).status).toBe(200);
    expect(conn.current?.daken).toMatchObject({ voorgevelDeg: 90, straatBevestigd: true });
    expect(store.current?.plattegrond?.['bg']).toEqual([{ kamer: 'woonkamer', vakken: [[0, 6, 6, 4]] }, { vakken: [[0, 0, 6, 6]] }]);
    expect(store.current!.plattegrond!['bg']!.map((r) => r.vakken)).toEqual(voor.draai.voorbeeld!.mee.ruimtes.map((r) => r.vakken));
    expect(voor.draai.voorbeeld!.mee.ruimtes[0]!.naam).toBe('Woonkamer');
    // De muren tegen de buren hoorden bij de oude voorkant: zonder dakhoogtes stelt Je huis ze opnieuw voor.
    expect(store.current?.buren).toBeUndefined();
    const na = await lees();
    expect(na.draai).toMatchObject({ vraag: null, voorbeeld: null });
    expect(na.straten[0]!.kant).toBe('voor');
  });

  /*
   * Stap 1 van het nieuwe Je huis: niets gaat meer verloren. Van de 3D-kaart
   * naar zonder kaart en terug, met de kaart niet meer in het geheugen (na een
   * herstart): de vorm, de ruimtes en de deuren en ramen komen terug. Lukt de
   * tekening niet, dan blijft ook de vorm zoals hij was.
   */
  it('wisselt van bron en terug zonder iets kwijt te raken, ook zonder kaart in het geheugen', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-bron-terug-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const view = () => connectionView({ base: exampleSite, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    const omtrek: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
    const daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [{ id: 'hoofd', soort: 'hoofdhuis' as const, bron: 'kaart' as const, kaart: 'bag3d' as const, omtrek, dakvorm: 'zadel' as const, nokDeg: 90 }] };
    const eerste = validateConnection({ daken }, found, null);
    if (!eerste.ok) throw new Error(eerste.reden);
    await conn.save(eerste.answers);
    const getekend = {
      ...layout,
      plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 6]] }, { naam: 'Hal', vakken: [[6, 0, 4, 6]] }] },
      plattegrondBron: 'bag3d' as const,
      openingen: { bg: [{ id: 'o1', soort: 'voordeur' as const, as: 'v' as const, op: 0, van: 7, tot: 8, scharnier: 'van' as const, kant: 1 as const }, { id: 'o2', soort: 'raam' as const, as: 'v' as const, op: 0, van: 1, tot: 3 }, { id: 'o3', soort: 'raam' as const, as: 'v' as const, op: 6, van: 1, tot: 3 }] },
    };
    expect((await store.save(getekend)).ok).toBe(true);
    // Een plek waar de kaart van vandaag niet bekend is: zoals na een herstart. Er gaat niets naar buiten.
    let naarBuiten = 0;
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: 52.6911, lonDeg: 5.3311 }),
      kaartAntwoord: async () => {
        naarBuiten++;
        return { elements: [] };
      },
      bagVak: async () => {
        naarBuiten++;
        return null;
      },
    });
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { bron: string; nul: { u: number; v: number } };
    const toen = { daken: JSON.stringify(conn.current!.daken), indeling: JSON.stringify(store.current) };

    // Naar zonder kaart, zoals de pagina het stuurt: de ruimtes op de nieuwe vorm, de deuren en ramen kwijt.
    const nul = (await lees()).nul;
    expect((await stuur({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[nul.u, nul.v, 4, 4]] }] }, zones: {}, bron: 'zelf', nul, openingen: {} })).status).toBe(200);
    expect((await lees()).bron).toBe('zelf');
    expect(store.current?.openingen?.['bg'] ?? []).toEqual([]);

    // Terug lukt niet als de tekening niet bewaard kan worden: dan blijft ook de vorm zonder kaart.
    const mislukt = vi.spyOn(store, 'save').mockResolvedValueOnce({ ok: false, status: 429, reden: 'even te veel achter elkaar' });
    expect((await stuur({ tekening: {}, zones: {}, bron: 'bag3d', nul })).status).toBe(429);
    mislukt.mockRestore();
    expect((await lees()).bron).toBe('zelf');

    // Terug naar de 3D-kaart: alles is er weer, zonder de kaart opnieuw te vragen.
    const terug = await stuur({ tekening: {}, zones: {}, bron: 'bag3d', nul });
    expect(terug.status).toBe(200);
    expect(await terug.json()).toEqual({ bewaard: true, herladen: true });
    expect(JSON.stringify(conn.current!.daken)).toBe(toen.daken);
    expect(JSON.stringify(store.current)).toBe(toen.indeling);
    expect(naarBuiten).toBe(0);

    // De wissels staan als versie in jehuis.json (de eerste haalde ook drie deuren en ramen weg), en de bron zonder kaart is ook bewaard.
    const bestand = JSON.parse(await readFile(join(dir, 'jehuis.json'), 'utf-8')) as { perBron: Record<string, unknown>; versies: { waarom: string }[] };
    expect(Object.keys(bestand.perBron).sort()).toEqual(['bag3d', 'zelf']);
    expect(bestand.versies.map((v) => v.waarom)).toContain('bron');
    expect(bestand.versies.at(-1)!.waarom).toBe('bron');
  });

  /*
   * Stap 3 (besluit 368, 373): opnieuw beginnen met een deel van Je huis, een versie terugzetten (alleen nog met de
   * hand) en definitief verwijderen. Eerst altijd stil een versie; terugzetten zet alles precies terug; verwijderen
   * maakt alles leeg, ook de vorm, en de panelen blijven.
   */
  it('begint opnieuw met een deel van Je huis, zet een versie terug en verwijdert definitief (besluit 368, 373)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-opnieuw-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const view = () => connectionView({ base: exampleSite, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    const omtrek: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
    const daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [{ id: 'hoofd', soort: 'hoofdhuis' as const, bron: 'kaart' as const, kaart: 'bag3d' as const, omtrek, dakvorm: 'zadel' as const, nokDeg: 90 }] };
    const eerste = validateConnection({ daken }, found, null);
    if (!eerste.ok) throw new Error(eerste.reden);
    await conn.save(eerste.answers);
    const getekend = {
      ...layout,
      plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 6]] }, { naam: 'Hal', vakken: [[6, 0, 4, 6]] }] },
      plattegrondBron: 'bag3d' as const,
      openingen: { bg: [{ id: 'o1', soort: 'voordeur' as const, as: 'v' as const, op: 0, van: 7, tot: 8, scharnier: 'van' as const, kant: 1 as const }] },
    };
    expect((await store.save(getekend)).ok).toBe(true);
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: 52.6911, lonDeg: 5.3311 }),
      kaartAntwoord: async () => ({ elements: [] }),
      bagVak: async () => null,
    });
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
    // De versies staan alleen nog in jehuis.json; de pagina krijgt geen lijst meer (besluit 373).
    const versies = async () => {
      try {
        return (JSON.parse(await readFile(join(dir, 'jehuis.json'), 'utf-8')) as { versies: { wanneer: number; waarom: string; stand: { indeling: Layout } }[] }).versies;
      } catch {
        return [];
      }
    };
    const toen = { daken: JSON.stringify(conn.current!.daken), indeling: JSON.stringify(store.current) };
    expect(await versies()).toEqual([]);
    const pagina = (await (await fetch(`${base}/api/huistekening`)).json()) as Record<string, unknown>;
    expect(pagina['versies']).toBeUndefined();
    expect(pagina['proefKan']).toBeUndefined();
    expect(pagina['begin']).toBe(false);

    // Stap 5 (besluit 370): hoe je begint. Met een kaart afgeleid Van de kaart; een keuze wordt bewaard, zonder iets te wissen.
    const manier = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { manier: string; manierGekozen: boolean };
    expect(await manier()).toMatchObject({ manier: 'kaart', manierGekozen: false });
    expect((await stuur({ manier: 'ergens' })).status).toBe(400);
    expect((await stuur({ manier: 'standaard' })).status).toBe(200);
    expect(await manier()).toMatchObject({ manier: 'standaard', manierGekozen: true });
    expect(store.current?.plattegrond).toEqual(getekend.plattegrond);
    expect((await stuur({ manier: 'kaart' })).status).toBe(200);
    const { manier: _m, ...zonderManier } = store.current!;
    expect(JSON.stringify(zonderManier)).toBe(toen.indeling);
    // Vanaf hier hoort de gekozen manier bij de stand van toen.
    toen.indeling = JSON.stringify(store.current);

    // Een onbekende etage of iets anders: niets.
    expect((await stuur({ opnieuw: 'etage:zolder' })).status).toBe(400);
    expect((await stuur({ opnieuw: 'alles behalve' })).status).toBe(400);
    // Opnieuw met de begane grond: de ruimtes en deuren weg, de kamers blijven, en eerst een versie.
    const r1 = await stuur({ opnieuw: 'etage:bg' });
    expect(await r1.json()).toEqual({ bewaard: true, herladen: true });
    expect(store.current?.plattegrond?.['bg']).toBeUndefined();
    expect(store.current?.openingen?.['bg']).toBeUndefined();
    expect(store.current?.kamers.map((k) => k.id)).toEqual(getekend.kamers.map((k) => k.id));
    const v1 = await versies();
    expect(v1).toHaveLength(1);
    expect(v1[0]!.waarom).toBe('opnieuw');
    expect(v1[0]!.stand.indeling.plattegrond?.['bg']).toHaveLength(2);

    // Zet terug: precies zoals het was, en de stand van daarvoor is ook een versie.
    const r2 = await stuur({ zetTerug: v1[0]!.wanneer });
    expect(await r2.json()).toEqual({ bewaard: true, herladen: true });
    expect(JSON.stringify(store.current)).toBe(toen.indeling);
    expect(JSON.stringify(conn.current!.daken)).toBe(toen.daken);
    expect((await versies()).map((v) => v.waarom)).toEqual(['terug', 'opnieuw']);
    expect((await stuur({ zetTerug: 12345 })).status).toBe(409);
    // De kaartproef is weg (besluit 373): niets gebeurt.
    expect((await stuur({ proef: 'maak' })).status).not.toBe(200);
    expect(JSON.stringify(store.current)).toBe(toen.indeling);

    // Definitief verwijderen (besluit 373): de tekening, de keuze, de vorm en alle versies weg; daarna Hoe wil je beginnen?.
    const r3 = await stuur({ verwijder: true });
    expect(await r3.json()).toEqual({ bewaard: true, herladen: true });
    expect(store.current?.plattegrond).toBeUndefined();
    expect(store.current?.openingen).toBeUndefined();
    expect(store.current?.manier).toBeUndefined();
    expect(store.current?.kamers.map((k) => k.id)).toEqual(getekend.kamers.map((k) => k.id));
    expect(conn.current!.daken?.gebouwen ?? []).toEqual([]);
    expect(conn.current!.daken?.voorgevelDeg ?? null).toBeNull();
    expect(await versies()).toEqual([]);
    expect(((await (await fetch(`${base}/api/huistekening`)).json()) as { begin: boolean }).begin).toBe(true);
  });

  it('bewaart een versie voordat een etage met ruimtes weggaat, en laat niets weg als dat niet lukt', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-etage-weg-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const met = { ...layout, volgorde: ['e1', 'bg'], etages: { bg: 'Beneden', e1: 'Boven' }, plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 4, 4]] }], e1: [{ naam: 'Toilet', vakken: [[0, 0, 1, 2]] }, { naam: 'Trap', soort: 'trap' as const, vakken: [[1, 0, 1, 2]] }] } };
    expect((await store.save(met)).ok).toBe(true);
    const { base } = await start({ latest: () => snapshot(), layout: { store, proposal: () => layout } });
    const zonder = { ...met, volgorde: ['bg'], etages: { bg: 'Beneden' } };
    const post = (x: object) => fetch(`${base}/api/indeling`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });

    // Kan de versie niet weg naar schijf, dan blijft de etage staan.
    const kapot = vi.spyOn(JeHuisStore.prototype, 'versie').mockRejectedValueOnce(new Error('schijf vol'));
    expect((await post(zonder)).status).toBe(500);
    kapot.mockRestore();
    expect(store.current?.plattegrond?.['e1']).toHaveLength(2);

    expect((await post(zonder)).status).toBe(200);
    expect(store.current?.plattegrond?.['e1']).toBeUndefined();
    const bestand = JSON.parse(await readFile(join(dir, 'jehuis.json'), 'utf-8')) as { versies: { waarom: string; stand: { indeling: Layout } }[] };
    expect(bestand.versies[0]!.waarom).toBe('etage');
    expect(bestand.versies[0]!.stand.indeling.plattegrond?.['e1']).toHaveLength(2);
  });

  /*
   * Stap 2: geeft OpenStreetMap geen antwoord, dan zegt het logboek waarom,
   * zonder de plek; Je huis ziet dat de voorkant onbekend is en dat de kaart
   * een fout gaf, ook na opnieuw laden.
   */
  it('zegt waarom de kaart faalde zonder de plek, en geeft de pagina de onbekende voorkant en de fout mee', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-osm-fout-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const { geometry: _g, ...zonderVoorkant } = exampleSite;
    const view = () => connectionView({ base: zonderVoorkant, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    const omtrek: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
    const eerste = validateConnection({ daken: { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [{ id: 'hoofd', soort: 'hoofdhuis' as const, bron: 'kaart' as const, kaart: 'osm' as const, omtrek, dakvorm: 'zadel' as const, nokDeg: 90 }] } }, found, null);
    if (!eerste.ok) throw new Error(eerste.reden);
    await conn.save(eerste.answers);
    const [lat, lon] = [52.6833, 5.3377];
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: lat, lonDeg: lon }),
      kaartAntwoord: async () => {
        throw new Error(`Overpass 502 bij ${lat.toFixed(6)},${lon.toFixed(6)}`);
      },
      bagVak: async () => null,
    });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    cleanups.push(async () => void log.mockRestore());
    const res = await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ kijk: true, kaart: 'osm' }) });
    expect(res.status).toBe(200);
    const regels = log.mock.calls.map((c) => String(c[0])).filter((x) => x.startsWith('Je huis: OpenStreetMap'));
    expect(regels).toEqual(['Je huis: OpenStreetMap gaf geen antwoord (Overpass 502 bij …,…)']);
    const lees = (await (await fetch(`${base}/api/huistekening`)).json()) as { voorkantBekend: boolean; kaartStand: { osm: string } | null };
    expect(lees.voorkantBekend).toBe(false);
    expect(lees.kaartStand?.osm).toBe('fout');
  });

  /*
   * Het erf uit het kadaster (besluit 362): alleen gevraagd na Kijk wat de
   * kaarten vinden, en alleen de vorm bewaard. Wie Buiten al tekende, houdt
   * zijn erf tot hij kiest.
   */
  it('neemt het erf van het kadaster als Buiten nog leeg is, en verandert een getekend erf alleen na een keuze', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-kadaster-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const tuin = { id: 'tuin', naam: 'Tuin', etage: 'buiten', zones: [], regelzone: null, haGebied: null };
    const basis: Layout = { ...layout, kamers: [...layout.kamers, tuin] };
    expect((await store.save(basis)).ok).toBe(true);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const view = () => connectionView({ base: exampleSite, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const house = () => ({ woning: 'vrijstaand', dakEtage: null, zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: null, apparaten: [], zones: [] }] }, { id: 'buiten', naam: 'Buiten', ruimtes: [{ id: 'tuin', naam: 'Tuin', soort: null, buiten: { soort: 'tuin' }, apparaten: [], zones: [] }] }] }) as unknown as HouseReport;
    // Een verzonnen plek in het water, met een huis van 10 bij 8 meter en een perceel van 14 bij 30.
    const [lat, lon] = [52.6987, 5.3021];
    const punt = (n: number, o: number) => ({ lat: lat + n / 110_540, lon: lon + o / (111_320 * Math.cos((lat * Math.PI) / 180)) });
    let gevraagd = 0;
    let stuk = false;
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: lat, lonDeg: lon }),
      kaartAntwoord: async () => ({ elements: [{ geometry: [punt(-4, -5), punt(-4, 5), punt(4, 5), punt(4, -5), punt(-4, -5)] }] }),
      bagVak: async () => null,
      percelenVak: async () => {
        gevraagd++;
        if (stuk) throw new Error('dicht');
        return [[punt(-40, 20), punt(-40, 30), punt(0, 30), punt(-40, 20)], [punt(-10, -7), punt(-10, 7), punt(20, 7), punt(20, -7), punt(-10, -7)]];
      },
    });
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });
    type Antwoord = { erven: { nu: string; kadaster: { b: number; d: number } | null; schatting: { b: number; d: number }; gekozen: boolean }; buiten: { erf: { u: number; v: number; b: number; d: number } }; nul: { u: number; v: number }; bronnen: Record<string, Record<string, unknown>> };
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as Antwoord;

    // Zonder kijken gaat er niets naar het kadaster, en bij één kaart ook niet. Mislukt het, dan gaat de rest door.
    expect((await lees()).erven).toMatchObject({ nu: 'schatting', kadaster: null, gekozen: false });
    expect((await stuur({ kijk: true, kaart: 'osm' })).status).toBe(200);
    expect(gevraagd).toBe(0);
    stuk = true;
    expect(await (await stuur({ kijk: true })).json()).toMatchObject({ kaarten: { osm: 'huis', kadaster: 'fout' } });
    expect(conn.current?.daken?.perceel).toBeUndefined();
    stuk = false;
    expect(await (await stuur({ kijk: true })).json()).toMatchObject({ kaarten: { osm: 'huis', kadaster: 'huis' } });
    expect(gevraagd).toBe(2);
    expect(conn.current?.daken?.perceel).toHaveLength(4);
    // Nog eens kijken vraagt het die dag niet opnieuw.
    await stuur({ kijk: true });
    expect(gevraagd).toBe(2);
    // Zonder huis van de kaart ligt het perceel nergens omheen.
    expect((await lees()).erven.kadaster).toBeNull();

    // Een kaart kiezen: het perceel is nu het erf, want Buiten is nog leeg. Wie dan tekent, houdt dat erf.
    const voor = await lees();
    expect((await stuur({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[voor.nul.u, voor.nul.v, 10, 8]] }] }, zones: {}, bron: 'osm', nul: voor.nul })).status).toBe(200);
    const met = await lees();
    expect(met.erven).toMatchObject({ nu: 'kadaster', gekozen: false });
    const maat = met.erven.kadaster!;
    expect([maat.b, maat.d].sort((a, b) => a - b)).toEqual([14, 30]);
    expect([met.buiten.erf.b, met.buiten.erf.d]).toEqual([maat.b, maat.d]);
    expect(JSON.stringify(met.bronnen)).not.toContain('kadasterErf');
    const e = met.buiten.erf;
    expect((await stuur({ tekening: { buiten: [{ kamer: 'tuin', vakken: [[e.u, e.v, e.b, e.d]] }] }, zones: {}, nul: met.nul })).status).toBe(200);
    expect(store.current!.erf).toBe('kadaster');
    expect((await lees()).erven).toMatchObject({ nu: 'kadaster', gekozen: true });

    // Naar de schatting (stap 7): er gaat niets weg; wat binnen de nieuwe grens nog leeg is, wordt tuin.
    const opp = () => store.current!.plattegrond!['buiten']!.flatMap((r) => r.vakken).reduce((t, [, , b, d]) => t + b * d, 0);
    const getekend = opp();
    expect((await stuur({ erf: 'schatting' })).status).toBe(200);
    const s = (await lees()).erven.schatting;
    expect(store.current!.erf).toBe('schatting');
    expect(store.current!.erfGrens?.bron).toBe('schatting');
    expect(opp()).toBeGreaterThanOrEqual(Math.max(getekend, s.b * s.d) - 0.5);
    expect(store.current!.plattegrond!['buiten']!.map((r) => r.kamer)).toEqual(['tuin']);
    const metSchatting = opp();

    // Wie al tekende en nooit koos, houdt de schatting tot hij kiest.
    const { erf: _erf, ...zonderKeuze } = store.current!;
    expect((await store.save(zonderKeuze)).ok).toBe(true);
    const vroeger = JSON.stringify(store.current!.plattegrond);
    expect((await lees()).erven).toMatchObject({ nu: 'schatting', gekozen: false });
    expect(JSON.stringify(store.current!.plattegrond)).toBe(vroeger);
    expect((await stuur({ erf: 'schatting' })).status).toBe(200);
    expect(JSON.stringify(store.current!.plattegrond)).toBe(vroeger);
    expect((await lees()).erven.gekozen).toBe(true);
    expect((await stuur({ erf: 'kadaster' })).status).toBe(200);
    // Terug naar het kadaster: wat erbuiten valt, blijft staan.
    expect(opp()).toBeCloseTo(metSchatting, 0);
    expect(store.current!.erfGrens?.bron).toBe('kadaster');

    // Wat niet kan, verandert niets.
    expect((await stuur({ erf: 'zelf' })).status).toBe(400);
    const { perceel: _p, ...zonderPerceel } = conn.current!.daken!;
    await conn.save({ ...conn.current!, daken: zonderPerceel });
    expect((await stuur({ erf: 'kadaster' })).status).toBe(409);
    expect((await lees()).erven).toMatchObject({ nu: 'schatting', kadaster: null });
  });

  /*
   * Onder het dak (besluit 362): wat er is, hoe hoog, en welk apparaat op de
   * vliering staat. De pagina stuurt bij het bewaren wat er nog staat.
   */
  it('zegt wat er onder het dak is, en houdt bij wat er op de vliering staat', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-vliering-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const bewaar = async (x: Partial<Layout>) => expect((await store.save({ ...layout, ...x })).ok).toBe(true);
    const ruimte = { id: 'woonkamer', naam: 'Woonkamer', soort: null, zones: [], apparaten: [{ id: 'nest', naam: 'Nest', soort: 'klimaat', klimaat: null, meting: null }] };
    let dakEtage: string | null = null;
    const house = () => ({ woning: 'rij', dakEtage, zonderRuimte: [], verborgen: [], etages: [{ id: 'e1', naam: 'Boven', ruimtes: [] }, { id: 'bg', naam: 'Beneden', ruimtes: [ruimte] }] }) as unknown as HouseReport;
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => layout } });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { onderDak: Record<string, unknown>; bronnen: Record<string, { nok: number }>; apparaten: { id: string; vliering?: boolean }[]; etages: { hoogte: number }[] };
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: {}, zones: {}, ...x }) });
    const boven = { nest: { naam: 'Thermostaat', kamer: 'woonkamer', zone: null, vliering: true as const } };

    // Zonder keuze een vliering, met de geschatte hoogte; die van de bewoner telt.
    await bewaar({ apparaten: boven });
    expect((await lees()).onderDak).toEqual({ soort: 'vliering', hoogteM: 3, gemeten: false, luik: null });
    await bewaar({ apparaten: boven, dak: 'vliering', vliering: { hoogteM: 1.5, luik: 'woonkamer' } });
    const met = await lees();
    expect(met.onderDak).toEqual({ soort: 'vliering', hoogteM: 1.5, gemeten: false, luik: 'woonkamer' });
    expect(met.bronnen['zelf']!.nok).toBe(7.1);
    expect(met.apparaten.find((a) => a.id === 'nest')?.vliering).toBe(true);

    // Bewaren zonder lijst laat hem staan; met een lege lijst is hij eraf.
    expect((await stuur({ plekken: {}, apparaten: { nest: 'woonkamer' } })).status).toBe(200);
    expect(store.current!.apparaten['nest']!.vliering).toBe(true);
    expect((await stuur({ plekken: {}, apparaten: { nest: 'woonkamer' }, vliering: [] })).status).toBe(200);
    expect(store.current!.apparaten['nest']).toEqual({ naam: 'Thermostaat', kamer: 'woonkamer', zone: null });

    // Niets eronder en een plat dak zijn iets anders; een zolder heeft geen vliering.
    await bewaar({ apparaten: boven, dak: 'dicht', vliering: { hoogteM: 1.5 } });
    expect((await lees()).onderDak).toMatchObject({ soort: 'dicht', hoogteM: 3 });
    await bewaar({ dak: 'geen' });
    expect((await lees()).onderDak).toMatchObject({ soort: 'plat' });
    await bewaar({ apparaten: boven, dak: 'e1' });
    dakEtage = 'e1';
    const zolder = await lees();
    expect(zolder.onderDak).toMatchObject({ soort: 'zolder' });
    expect(zolder.apparaten.find((a) => a.id === 'nest')?.vliering).toBeUndefined();
    expect(zolder.etages.map((e) => e.hoogte)).toEqual([3, 2.8]);
  });

  /*
   * Je huis tekenen (besluit 308): de tekentafel leest en bewaart via een
   * eigen deur, in de indeling. Zonder gebouwen tekent hij op een rechthoek
   * uit het woningtype; de rest van de indeling blijft staan.
   */
  it('geeft de tekentafel zijn vorm en kamers, en bewaart alleen de tekening in de indeling', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-web-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const house = () => ({ woning: 'rij', zonderRuimte: [], verborgen: [], etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', apparaten: [], zones: [{ id: 'a', naam: 'Keuken' }, { id: 'b', naam: 'Zithoek' }] }] }, { id: 'buiten', naam: 'Buiten', ruimtes: [] }] }) as unknown as HouseReport;
    const tweeZones: Layout = { ...layout, kamers: [{ ...layout.kamers[0]!, zones: [{ id: 'a', naam: 'Keuken' }, { id: 'b', naam: 'Zithoek' }] }] };
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => tweeZones } });
    const leeg = (await (await fetch(`${base}/api/huistekening`)).json()) as Record<string, unknown>;
    // Het erf om het huis (19 november 2026): 3 m opzij, 6 m voor en 12 m erachter; het ruitjespapier schuift mee,
    // met rondom 10 m ruimte om de erfgrens groter te slepen (stap 7).
    expect(leeg).toMatchObject({ eigen: false, vorm: { maat: { breed: 31.4, diep: 47 }, bron: 'zelf' }, bron: 'zelf', nul: { u: 13, v: 16 }, kaarten: null, etages: [{ id: 'bg', naam: 'Beneden', hoogte: 2.8 }], kamers: [{ id: 'woonkamer', etage: 'bg', zones: ['Keuken', 'Zithoek'] }], tekening: {}, zones: {}, buiten: { naam: 'Buiten', erf: { u: 10, v: 10, b: 11.4, d: 27 }, grens: { bron: 'schatting', punten: [[10, 10], [21.4, 10], [21.4, 37], [10, 37]] } } });

    // Bewaard vanaf de hoek van het hoofdhuis: met de hoek die de pagina kreeg.
    const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 4, 9]] }, { naam: 'Hal', soort: 'hal', vakken: [[4, 0, 1.4, 9]] }] };
    const opPapier = { bg: tekening.bg.map((r) => ({ ...r, vakken: r.vakken.map(([u, v, b, d]) => [u! + 13, v! + 16, b, d]) })) };
    const res = await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: opPapier, zones: { woonkamer: { as: 'v', op: 10.5 } }, nul: { u: 13, v: 16 } }) });
    expect(res.status).toBe(200);
    expect(store.current?.plattegrond).toEqual(tekening);
    expect(store.current?.apparaten['nest']?.naam).toBe('Thermostaat');
    const terug = (await (await fetch(`${base}/api/huistekening`)).json()) as Record<string, unknown>;
    // Besluit 373: een zonelijn wordt bij het lezen vakken per zone; deze lag buiten de kamer, dus er is niets te splitsen.
    expect(terug).toMatchObject({ eigen: true, tekening: opPapier, zones: {} });
    expect(store.current?.kamers[0]?.zoneLijn).toEqual({ as: 'v', op: -5.5 });

    // Een lijn door de kamer: twee vakken met een open grens, de Keuken voor de lijn. Bewaard wordt pas wat de pagina terugstuurt.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: opPapier, zones: { woonkamer: { as: 'v', op: 19 } }, nul: { u: 13, v: 16 } }) })).status).toBe(200);
    const gesplitst = (await (await fetch(`${base}/api/huistekening`)).json()) as { tekening: { bg: unknown[] }; zones: object; kamers: { id: string; delen?: unknown }[] };
    expect(gesplitst.zones).toEqual({});
    expect(gesplitst.tekening.bg).toEqual([{ kamer: 'woonkamer~a', samen: 1, vakken: [[13, 16, 4, 3]] }, { kamer: 'woonkamer~b', samen: 1, vakken: [[13, 19, 4, 6]] }, opPapier.bg[1]]);
    expect(gesplitst.kamers.find((k) => k.id === 'woonkamer')?.delen).toEqual([{ id: 'a', naam: 'Keuken' }, { id: 'b', naam: 'Zithoek' }]);
    expect(store.current?.plattegrond).toEqual(tekening);
    // De pagina stuurt de vakken terug zonder lijn: zo staat het voortaan in de indeling.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: gesplitst.tekening, zones: {}, nul: { u: 13, v: 16 } }) })).status).toBe(200);
    expect(store.current?.kamers[0]?.zoneLijn).toBeUndefined();
    expect(store.current?.plattegrond?.['bg']?.slice(0, 2)).toEqual([{ kamer: 'woonkamer~a', samen: 1, vakken: [[0, 0, 4, 3]] }, { kamer: 'woonkamer~b', samen: 1, vakken: [[0, 3, 4, 6]] }]);
    // Een apparaat in het vak van de Zithoek hoort bij die zone.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: gesplitst.tekening, zones: {}, nul: { u: 13, v: 16 }, plekken: { nest: { etage: 'bg', u: 15, v: 23 } }, apparaten: { nest: 'woonkamer' } }) })).status).toBe(200);
    expect(store.current?.apparaten['nest']).toMatchObject({ kamer: 'woonkamer', zone: 'b' });
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: gesplitst.tekening, zones: {}, nul: { u: 13, v: 16 }, plekken: { nest: { etage: 'bg', u: 15, v: 17 } }, apparaten: { nest: 'woonkamer~a' } }) })).status).toBe(200);
    expect(store.current?.apparaten['nest']).toMatchObject({ kamer: 'woonkamer', zone: 'a' });
    // De rest van de proef gaat verder met de tekening van hierboven.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: opPapier, zones: {}, nul: { u: 13, v: 16 } }) })).status).toBe(200);

    // Wat niet kan, weigert met een reden; wat er stond, blijft.
    const fout = await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: { bg: [{ vakken: [[0, 0, 0, 1]] }] }, zones: {} }) });
    expect(fout.status).toBe(400);
    expect(store.current?.plattegrond).toEqual(tekening);
  });

  /*
   * Je huis, stap 3 (Apparaten): de tekentafel krijgt de apparaten binnen, ook
   * wat nog geen kamer heeft (met de kamer uit Home Assistant als tip), en
   * bewaart per apparaat de kamer en de plek. Een plek naast de zonelijn zet
   * de zone aan zijn kant van de lijn.
   */
  /*
   * De laadpaal (besluit 366): Je huis zet hem erbij; eenmaal bewaard staat hij in de tekening met zijn plek, zodat
   * Thuis hem daar tekent. Een kamer die er niet is, bewaart niets.
   */
  it('zet een bewaarde laadpaal in de tekening, met zijn plek (besluit 366)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-paal-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => ({ ...known, deviceIds: new Set(['nest']) }) });
    const house = () =>
      ({
        woning: 'rij',
        zonderRuimte: [],
        verborgen: [],
        etages: [
          { id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', zones: [], apparaten: [] }] },
          { id: 'buiten', naam: 'Buiten', ruimtes: [] },
        ],
      }) as unknown as HouseReport;
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => layout } });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { apparaten: { id: string }[]; plekken: Record<string, unknown> };
    expect((await lees()).apparaten.some((a) => a.id.startsWith('laadpaal:'))).toBe(false);
    const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5.4, 9]] }] };
    const bewaar = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening, zones: {}, nul: { u: 0, v: 0 }, ...x }) });
    expect((await bewaar({ plekken: { 'laadpaal:paal1': { etage: 'bg', u: 1, v: 2 } }, apparaten: { 'laadpaal:paal1': 'woonkamer', 'laadpaal:paal2': 'nergens' } })).status).toBe(200);
    expect(store.current?.apparaten['laadpaal:paal1']).toMatchObject({ kamer: 'woonkamer', plek: { etage: 'bg', u: 1, v: 2 } });
    expect(store.current?.apparaten['laadpaal:paal2']).toBeUndefined();
    const na = await lees();
    expect(na.apparaten.filter((a) => a.id.startsWith('laadpaal:'))).toEqual([{ id: 'laadpaal:paal1', naam: 'Laadpaal', soort: 'laadpaal', kamer: 'woonkamer' }]);
    expect(na.plekken['laadpaal:paal1']).toBeTruthy();
  });

  it('geeft de tekentafel de apparaten, en bewaart hun kamer, plek en zone', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-app-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => ({ ...known, deviceIds: new Set(['nest', 'lamp']) }) });
    const zones = [{ id: 'a', naam: 'Keuken' }, { id: 'b', naam: 'Zithoek' }];
    const house = () =>
      ({
        woning: 'rij',
        zonderRuimte: [{ id: 'lamp', naam: 'Lamp', soort: 'licht', voorstel: 'woonkamer', voorstelKamer: null, groepen: [] }],
        verborgen: [{ id: 'x', naam: 'Weg', soort: 'licht' }],
        etages: [
          { id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', zones, apparaten: [{ id: 'nest', naam: 'Thermostaat', soort: 'klimaat', klimaat: { kanKoelen: false } }] }] },
          { id: 'buiten', naam: 'Buiten', ruimtes: [] },
        ],
      }) as unknown as HouseReport;
    const tweeZones: Layout = { ...layout, kamers: [{ ...layout.kamers[0]!, zones }] };
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => tweeZones } });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as Record<string, unknown>;
    expect(await lees()).toMatchObject({
      apparaten: [
        { id: 'nest', naam: 'Thermostaat', soort: 'thermostaat', kamer: 'woonkamer' },
        { id: 'lamp', naam: 'Lamp', soort: 'licht', kamer: null, ha: 'woonkamer' },
        // Een kamer met een thermostaat zonder radiatorknop krijgt vanzelf een radiator (besluit 333).
        { id: 'radiator:woonkamer', naam: 'Radiator', soort: 'radiator', kamer: 'woonkamer' },
      ],
      verborgen: 1,
    });

    // De thermostaat achter de zonelijn (zone Zithoek), de lamp uit de strook de kamer in, zonder plek.
    const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5.4, 9]] }] };
    // Met de hoek van nul (19 november 2026: het erf schuift het papier): zo is wat bewaard wordt gelijk aan wat de test stuurt.
    const bewaar = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening, zones: { woonkamer: { as: 'v', op: 4.5 } }, nul: { u: 0, v: 0 }, ...x }) });
    const nul0 = (await lees())['nul'] as { u: number; v: number };
    expect((await bewaar({ plekken: { nest: { etage: 'bg', u: 2, v: 6 } }, apparaten: { nest: 'woonkamer', lamp: 'woonkamer' } })).status).toBe(200);
    expect(store.current?.apparaten['nest']).toEqual({ naam: 'Thermostaat', kamer: 'woonkamer', zone: 'b', plek: { etage: 'bg', u: 2, v: 6 } });
    expect(store.current?.apparaten['lamp']).toEqual({ kamer: 'woonkamer', zone: null });
    expect(await lees()).toMatchObject({ plekken: { nest: { etage: 'bg', u: 2 + nul0.u, v: 6 + nul0.v } } });

    // Naar de andere kant van de lijn: de zone gaat mee. Een kamer die er niet is, verandert niets.
    expect((await bewaar({ plekken: { nest: { etage: 'bg', u: 2, v: 1 } }, apparaten: { nest: 'zolder' } })).status).toBe(200);
    expect(store.current?.apparaten['nest']).toMatchObject({ kamer: 'woonkamer', zone: 'a', plek: { etage: 'bg', u: 2, v: 1 } });
    // Zonder plekken en apparaten (zoals stap 2 bewaarde) blijven plek en zone staan.
    expect((await bewaar({})).status).toBe(200);
    expect(store.current?.apparaten['nest']).toMatchObject({ zone: 'a', plek: { etage: 'bg', u: 2, v: 1 } });

    // Deuren en ramen (0.187.0): een raam in de voorgevel met een screen ervoor, en een deur; de trap houdt zijn richting.
    const nul = (await lees())['nul'] as { u: number; v: number };
    const met = { bg: [{ kamer: 'woonkamer', vakken: [[nul.u, nul.v, 5.4, 6]] }, { naam: 'Trap', soort: 'trap', omhoog: 'z', vakken: [[nul.u, nul.v + 6, 5.4, 3]] }] };
    const openingen = { bg: [{ id: 'o1', soort: 'raam', as: 'v', op: nul.v, van: nul.u + 1, tot: nul.u + 2.2 }, { id: 'o2', soort: 'deur', as: 'v', op: nul.v + 6, van: nul.u + 2, tot: nul.u + 2.9 }] };
    const r1 = await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: met, zones: {}, nul, openingen, ramen: { nest: 'o1' }, plekken: { nest: { etage: 'bg', u: nul.u + 1.6, v: nul.v + 0.3 } } }) });
    expect(r1.status).toBe(200);
    // Bewaard vanaf de hoek van het hoofdhuis, zoals de vakken.
    expect(store.current?.openingen).toEqual({ bg: [{ id: 'o1', soort: 'raam', as: 'v', op: 0, van: 1, tot: 2.2 }, { id: 'o2', soort: 'deur', as: 'v', op: 6, van: 2, tot: 2.9 }] });
    expect(store.current?.apparaten['nest']).toMatchObject({ raam: 'o1' });
    expect(store.current?.plattegrond?.['bg']?.[1]).toEqual({ naam: 'Trap', soort: 'trap', omhoog: 'z', vakken: [[0, 6, 5.4, 3]] });
    const weer = await lees();
    expect(weer).toMatchObject({ openingen, ramen: { nest: 'o1' } });
    // Zonder openingen in het verzoek blijven ze staan; een screen voor een raam dat er niet is, hangt nergens voor.
    expect((await bewaar({ nul })).status).toBe(200);
    expect(store.current?.openingen?.['bg']).toHaveLength(2);
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: met, zones: {}, nul, openingen: { bg: [] }, ramen: { nest: 'o1' } }) })).status).toBe(200);
    expect(store.current?.openingen).toBeUndefined();
    expect(store.current?.apparaten['nest']?.raam).toBeUndefined();
    // Wat niet klopt, wordt geweigerd.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: met, zones: {}, nul, openingen: { bg: [{ id: 'x', soort: 'luik', as: 'u', op: 0, van: 0, tot: 1 }] } }) })).status).toBe(400);
  });

  it('laat de plek en het raam van een lamp achter een groep staan als Je huis bewaart', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-groep-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => ({ ...known, deviceIds: new Set(['nest', 'light.spot', 'light.groep']), rustend: new Set(['light.spot']) }) });
    const house = () =>
      ({
        woning: 'rij',
        zonderRuimte: [],
        verborgen: [],
        rustend: ['light.spot'],
        etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', zones: [], apparaten: [{ id: 'light.groep', naam: 'Spots', soort: 'licht' }] }] }],
      }) as unknown as HouseReport;
    const spot = { naam: 'Boven de bank', kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 2, v: 6 } };
    const basis: Layout = { ...layout, apparaten: { 'light.spot': spot }, lampgroepen: { 'light.groep': 'samen' } };
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => basis } });
    const res = await fetch(`${base}/api/huistekening`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5.4, 9]] }] }, zones: {}, nul: { u: 0, v: 0 }, plekken: { 'light.groep': { etage: 'bg', u: 1, v: 1 } }, apparaten: { 'light.groep': 'woonkamer' }, ramen: {} }),
    });
    expect(res.status).toBe(200);
    expect(store.current?.apparaten['light.spot']).toEqual(spot);
    expect(store.current?.apparaten['light.groep']).toMatchObject({ kamer: 'woonkamer', plek: { etage: 'bg', u: 1, v: 1 } });
    expect(store.current?.lampgroepen).toEqual({ 'light.groep': 'samen' });
  });

  /*
   * Besluit 373 (stap 6): de lampen van een groep staan elk in de tekening, met een eigen plek en een soort. De groep
   * zelf staat in de lijst met zijn lampen; aan en uit blijft de groep.
   */
  it('zet bij Je huis elke lamp van een groep op een eigen plek, met een soort', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-lampen-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => ({ ...known, deviceIds: new Set(['nest', 'light.groep', 'light.a', 'light.b']), rustend: new Set(['light.a', 'light.b']) }) });
    const house = () =>
      ({
        woning: 'rij',
        zonderRuimte: [],
        verborgen: [],
        rustend: ['light.a', 'light.b'],
        etages: [{ id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', zones: [], apparaten: [{ id: 'light.groep', naam: 'Sfeer', soort: 'licht', leden: ['light.a', 'light.b'] }] }] }],
      }) as unknown as HouseReport;
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => ({ ...layout, apparaten: {} }) } });
    const lees = async () => ((await (await fetch(`${base}/api/huistekening`)).json()) as { apparaten: { id: string; kamer: string | null; groep?: string; leden?: string[]; lamp?: string; naam: string }[] }).apparaten;
    const eerst = await lees();
    expect(eerst.find((x) => x.id === 'light.groep')).toMatchObject({ kamer: 'woonkamer', leden: ['light.a', 'light.b'] });
    expect(eerst.filter((x) => x.groep === 'light.groep').map((x) => [x.id, x.kamer, x.naam])).toEqual([['light.a', 'woonkamer', 'Sfeer 1'], ['light.b', 'woonkamer', 'Sfeer 2']]);
    const res = await fetch(`${base}/api/huistekening`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5.4, 9]] }] }, zones: {}, nul: { u: 0, v: 0 }, plekken: { 'light.a': { etage: 'bg', u: 1, v: 1 } }, apparaten: { 'light.groep': 'woonkamer', 'light.a': 'woonkamer', 'light.b': 'woonkamer' }, lampen: { 'light.a': 'staand', 'light.b': 'kroonluchter' } }),
    });
    expect(res.status).toBe(200);
    expect(store.current?.apparaten['light.a']).toEqual({ kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 1, v: 1 }, lamp: 'staand' });
    expect(store.current?.apparaten['light.b']).toEqual({ kamer: 'woonkamer', zone: null });
    expect((await lees()).find((x) => x.id === 'light.a')).toMatchObject({ groep: 'light.groep', lamp: 'staand' });
    // Zonder lampen in het verzoek blijft de soort staan.
    expect((await fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5.4, 9]] }] }, zones: {}, nul: { u: 0, v: 0 } }) })).status).toBe(200);
    expect(store.current?.apparaten['light.a']?.lamp).toBe('staand');
  });

  /*
   * Buiten als eigen tekening (19 november 2026): de tekentafel krijgt de
   * ruimtes buiten met hun delen en de apparaten buiten (`kamer~zone`), en
   * bewaart het erf met het huis als vast vak. Een apparaat in een deel krijgt
   * die zone; in de ruimte zelf geen zone.
   */
  it('tekent buiten met de delen van de tuin, en zet een apparaat in een deel', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-buiten-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => ({ ...known, deviceIds: new Set(['nest', 'lamp']) }) });
    const house = () =>
      ({
        woning: 'rij',
        zonderRuimte: [],
        verborgen: [],
        etages: [
          { id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', zones: [], apparaten: [{ id: 'nest', naam: 'Thermostaat', soort: 'klimaat', klimaat: { kanKoelen: false } }] }] },
          { id: 'buiten', naam: 'Buiten', ruimtes: [{ id: 'tuin', naam: 'Tuin', soort: null, buiten: { soort: 'tuin', auto: false, tuinhuis: false }, zones: [{ id: 'terras', naam: 'Terras' }, { id: 'border', naam: 'Border' }], apparaten: [{ id: 'lamp', naam: 'Lamp border', soort: 'licht' }] }] },
        ],
      }) as unknown as HouseReport;
    const metTuin: Layout = {
      ...layout,
      kamers: [...layout.kamers, { id: 'tuin', naam: 'Tuin', etage: 'buiten', zones: [{ id: 'terras', naam: 'Terras' }, { id: 'border', naam: 'Border' }], regelzone: null, haGebied: null }],
      apparaten: { ...layout.apparaten, lamp: { kamer: 'tuin', zone: 'border' } },
    };
    const { base } = await start({ latest: () => snapshot(), house, layout: { store, proposal: () => metTuin } });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as Record<string, unknown>;
    const d = await lees();
    expect(d).toMatchObject({ buiten: { naam: 'Buiten', erf: { u: 10, v: 10 } } });
    expect(d['kamers']).toContainEqual({ id: 'tuin', naam: 'Tuin', soort: 'tuin', tuin: true, etage: 'buiten', zones: ['Terras', 'Border'], delen: [{ id: 'terras', naam: 'Terras', soort: null }, { id: 'border', naam: 'Border', soort: null }] });
    expect(d['apparaten']).toContainEqual({ id: 'lamp', naam: 'Lamp border', soort: 'licht', kamer: 'tuin~border' });

    // Het erf getekend, met het huis vast en het terras als eigen vak; de lamp naar het terras.
    const nul = d['nul'] as { u: number; v: number };
    const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[nul.u, nul.v, 5.4, 9]] }], buiten: [{ kamer: '@huis', vakken: [[nul.u, nul.v, 5.4, 9]] }, { kamer: 'tuin', vakken: [[0, 0, 11.4, nul.v]] }, { kamer: 'tuin~terras', vakken: [[0, nul.v + 9, 11.4, 4]] }] };
    const bewaar = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ tekening, zones: {}, nul, ...x }) });
    expect((await bewaar({ apparaten: { nest: 'woonkamer', lamp: 'tuin~terras' }, plekken: { lamp: { etage: 'buiten', u: 2, v: nul.v + 10 } } })).status).toBe(200);
    expect(store.current?.plattegrond?.['buiten']).toEqual([{ kamer: '@huis', vakken: [[0, 0, 5.4, 9]] }, { kamer: 'tuin', vakken: [[-nul.u, -nul.v, 11.4, nul.v]] }, { kamer: 'tuin~terras', vakken: [[-nul.u, 9, 11.4, 4]] }]);
    expect(store.current?.apparaten['lamp']).toEqual({ kamer: 'tuin', zone: 'terras', plek: { etage: 'buiten', u: 2 - nul.u, v: 10 } });
    // In de tuin zelf: geen zone meer.
    expect((await bewaar({ apparaten: { nest: 'woonkamer', lamp: 'tuin' }, plekken: { lamp: { etage: 'buiten', u: 2, v: 1 } } })).status).toBe(200);
    expect(store.current?.apparaten['lamp']).toMatchObject({ kamer: 'tuin', zone: null });
    // Een deel dat er niet is, verandert niets aan de ruimte, en geeft geen zone.
    expect((await bewaar({ apparaten: { nest: 'woonkamer', lamp: 'tuin~zwembad' } })).status).toBe(200);
    expect(store.current?.apparaten['lamp']).toMatchObject({ kamer: 'tuin', zone: null });
  });

  /*
   * Je huis, stap 4 (Vorm): wat elke bron van het huis vindt, met de hoogte.
   * De kaarten pas na Kijk (dezelfde zoekactie als Daken en panelen); een
   * andere bron kiezen geldt ook bij Daken en panelen, en de tekening onthoudt
   * op welke bron hij gemaakt is.
   */
  it('geeft de tekentafel de bronnen van de vorm, en een gekozen bron geldt ook bij Daken (besluit 308)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-huistekening-vorm-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new LayoutStore({ logDir: dir, known: () => known });
    const conn = new ConnectionStore(dir);
    const found = { fasen: [] as FoundPhase[], apparaten: [] as FoundAppliance[] };
    const view = () => connectionView({ base: exampleSite, found, applied: { toegevoegd: [], overgeslagen: [] }, answersAtStart: null, answers: conn.current, solar: null });
    const etages = [
      { id: 'zolder', naam: 'Zolder', ruimtes: [] },
      { id: 'e1', naam: 'Eerste', ruimtes: [] },
      { id: 'bg', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', apparaten: [], zones: [] }] },
      { id: 'buiten', naam: 'Buiten', ruimtes: [] },
    ];
    const house = () => ({ woning: 'vrijstaand', dakEtage: 'zolder', zonderRuimte: [], verborgen: [], etages }) as unknown as HouseReport;
    // Een plek in Nederland met een huis van 10 bij 8 meter eromheen in OpenStreetMap; 3D BAG heeft hier geen kaartvak.
    const [lat, lon] = [52.0123, 5.6789];
    const punt = (n: number, o: number) => ({ lat: lat + n / 110_540, lon: lon + o / (111_320 * Math.cos((lat * Math.PI) / 180)) });
    let gevraagd = 0;
    const kaartAntwoord = async () => {
      gevraagd++;
      return { elements: [{ geometry: [punt(-4, -5), punt(-4, 5), punt(4, 5), punt(4, -5), punt(-4, -5)] }] };
    };
    const { base } = await start({
      latest: () => snapshot(),
      house,
      layout: { store, proposal: () => layout },
      connection: { store: conn, view, found: () => found },
      exacteLocatie: async () => ({ latDeg: lat, lonDeg: lon }),
      kaartAntwoord,
      bagVak: async () => null,
    });
    const lees = async () => (await (await fetch(`${base}/api/huistekening`)).json()) as { bron: string; bronnen: Record<string, { blokken: { b: number; d: number }[]; goot: number; nok: number; gemeten: boolean }>; kaarten: unknown; nul: { u: number; v: number }; etages: { id: string; hoogte: number }[]; tekeningBron: string };
    const stuur = (x: object) => fetch(`${base}/api/huistekening`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(x) });

    // Zonder kijken: alleen zonder kaart, en er ging niets naar buiten. De hoogte geschat: twee etages onder het dak, de zolder erboven.
    const eerst = await lees();
    expect(eerst.bron).toBe('zelf');
    expect(Object.keys(eerst.bronnen)).toEqual(['zelf']);
    expect(eerst.bronnen['zelf']).toMatchObject({ blokken: [{ b: 10, d: 9 }], goot: 5.6, nok: 8.6, gemeten: false });
    expect(eerst.kaarten).toEqual({ osm: null, bag3d: null });
    expect(eerst.etages.map((e) => [e.id, e.hoogte])).toEqual([['zolder', 3], ['e1', 2.8], ['bg', 2.8]]);
    expect(gevraagd).toBe(0);

    // Kijk: de plattegrond kent het huis, 3D BAG niet; Daken onthoudt wat ze zeiden.
    const kijk = await stuur({ kijk: true });
    expect(kijk.status).toBe(200);
    expect(await kijk.json()).toMatchObject({ kaarten: { osm: 'huis', bag3d: 'niets' } });
    expect(conn.current?.daken?.kaartStand).toMatchObject({ osm: 'huis', bag3d: 'niets' });
    const na = await lees();
    expect(Object.keys(na.bronnen)).toEqual(['osm', 'zelf']);
    // 10 bij 8 meter; welke kant breed is, hangt van de voorgevel af.
    expect(na.bronnen['osm']!.blokken.map((b) => [b.b, b.d].sort((x, y) => x - y))).toEqual([[8, 10]]);
    expect(na.kaarten).toEqual({ osm: 'huis', bag3d: 'niets' });

    // De plattegrond kiezen: bij Daken is het hoofdhuis nu uit OpenStreetMap, en de tekening onthoudt de bron.
    const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[na.nul.u, na.nul.v, 10, 8]] }] };
    expect((await stuur({ tekening, zones: {}, bron: 'osm', nul: na.nul })).status).toBe(200);
    expect(conn.current?.daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis')).toMatchObject({ bron: 'kaart', kaart: 'osm' });
    expect(store.current?.plattegrondBron).toBe('osm');
    expect(store.current?.plattegrond?.['bg']?.[0]?.vakken).toEqual([[0, 0, 10, 8]]);
    expect(await lees()).toMatchObject({ bron: 'osm', tekeningBron: 'osm' });

    // Een kaart die het huis niet kent, kan niet; zonder kaart weer wel.
    expect((await stuur({ tekening, zones: {}, bron: 'bag3d' })).status).toBe(409);
    expect((await stuur({ tekening, zones: {}, bron: 'zelf' })).status).toBe(200);
    // Zonder vlakken en zonder eigen gebouwen bewaart Daken dan niets meer, zoals Zonder kaart daar.
    expect(conn.current?.daken ?? null).toBeNull();
    expect((await lees()).bron).toBe('zelf');
    expect(gevraagd).toBe(1);
  });

  it('weigert een indeling die niet deugt, met een reden', async () => {
    const { base } = await withLayout();
    const res = await fetch(`${base}/api/indeling`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ ...layout, etages: { vliering: 'x' } }) });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { fout: string }).fout).toContain('vliering');
  });

  it('houdt de muur overeind voor elke andere route en methode', async () => {
    const { base } = await withLayout();
    for (const path of ['/api/state', '/api/huis', '/api/gevoel', '/']) {
      expect((await fetch(`${base}${path}`, { method: 'POST' })).status, path).toBe(405);
    }
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      expect((await fetch(`${base}/api/indeling`, { method })).status, method).toBe(405);
    }
  });
});

describe('comfort instellen (besluit 130)', () => {
  it('geeft wat er geldt, en neemt alleen goede waarden aan', async () => {
    const zone = exampleSite.zones[0]!;
    let bewaard: unknown = null;
    const { base } = await start({
      comfort: {
        view: () => comfortView(exampleSite, null),
        save: async (body) => {
          const c = controleerComfort(body, exampleSite);
          if (!c.ok) return { ok: false, status: 400, reden: c.reden };
          bewaard = c.comfort;
          return { ok: true, view: comfortView(exampleSite, c.comfort) };
        },
      },
    });
    const v = (await (await fetch(`${base}/api/comfort`)).json()) as ComfortView;
    expect(v.kamers[0]!.id).toBe(zone.id);
    const goed = await fetch(`${base}/api/comfort`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ kamers: { [zone.id]: { modi: { dag: { heat: 20.5, cool: 23 } } } } }) });
    expect(goed.status).toBe(200);
    expect(bewaard).toMatchObject({ kamers: { [zone.id]: { modi: { dag: { heat: 20.5, cool: 23 } } } } });
    const fout = await fetch(`${base}/api/comfort`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ kamers: { kelder: { modi: {} } } }) });
    expect(fout.status).toBe(400);
  });

  it('bestaat niet zonder configuratie en logmap', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/comfort`)).status).toBe(503);
  });
});

describe('alleen de eigen pagina door de deuren (CSRF)', () => {
  async function withFeedback(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-csrf-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const { base } = await start({ feedback: new FeedbackLog({ logDir: dir, zoneIds: ['woonkamer'] }) });
    return base;
  }
  const body = JSON.stringify({ zoneId: 'woonkamer', gevoel: 'goed' });

  it('weigert gewone tekst: zo stuurt een vreemde website zonder iets te vragen', async () => {
    const base = await withFeedback();
    const res = await fetch(`${base}/api/gevoel`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body });
    expect(res.status).toBe(415);
    // Zonder type stuurt fetch het ook als tekst.
    expect((await fetch(`${base}/api/gevoel`, { method: 'POST', body })).status).toBe(415);
  });

  it('weigert een verzoek van een andere herkomst, ook als JSON', async () => {
    const base = await withFeedback();
    const res = await fetch(`${base}/api/gevoel`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, origin: 'https://vreemd.example' },
      body,
    });
    expect(res.status).toBe(403);
  });

  it('laat de eigen pagina door, en een verzoek zonder browser', async () => {
    const base = await withFeedback();
    const own = await fetch(`${base}/api/gevoel`, { method: 'POST', headers: { ...JSON_HEADERS, origin: base }, body });
    expect(own.status).toBe(200);
    const script = await fetch(`${base}/api/gevoel`, { method: 'POST', headers: JSON_HEADERS, body });
    expect(script.status).toBe(200);
  });
});

describe('bedienen vraagt een inlog via Home Assistant (besluit 99)', () => {
  /** Een nep-Home Assistant: elke code hoort bij één gebruiker. */
  function fakeLogin(user: { userId: string; naam: string; isAdmin: boolean }): HaLogin & { codes: string[] } {
    const codes: string[] = [];
    return {
      codes,
      authorizeUrl: (origin, state) => `http://ha.local:8123/auth/authorize?client_id=${encodeURIComponent(`${origin}/`)}&state=${state}`,
      identify: async (code) => {
        codes.push(code);
        return user;
      },
    };
  }

  async function withLogin(isAdmin: boolean, extra: { sleutel?: string; teken?: Teken; herken?: (account: { userId: string; naam: string }) => Promise<'welkom' | 'vraag' | 'gast' | null>; logDir?: string; gegevens?: NonNullable<ConstructorParameters<typeof WebServer>[0]['gegevens']> } = {}) {
    const dir = await mkdtemp(join(tmpdir(), 'hems-inlog-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const login = fakeLogin({ userId: 'u1', naam: 'Ricardo', isAdmin });
    const access: Access = { kind: 'sessions', store: new SessionStore({ logDir: dir }), login };
    const feedback = new FeedbackLog({ logDir: dir, zoneIds: ['woonkamer'] });
    // Comfort als deur die een bewoner vraagt; gevoel mag zonder inlog (besluit 134).
    const comfort = { view: () => comfortView(exampleSite, null), save: async () => ({ ok: true as const, view: comfortView(exampleSite, null) }) };
    const started = await start({ feedback, access, comfort, ...extra });
    return { ...started, login, dir };
  }

  /**
   * Waar de pagina na het inloggen heen gaat. Geen doorverwijzing maar een
   * kleine pagina die zelf verder gaat: vanaf Home Assistant, een andere site,
   * gaat een cookie met SameSite=Strict bij een doorverwijzing niet mee.
   */
  async function verderNaar(res: Response): Promise<string | null> {
    if (res.status !== 200) return null;
    const m = /location\.replace\("([^"]*)"\)/.exec(await res.text());
    return m ? m[1]! : null;
  }

  /** Loopt de inlog door zoals een browser: naar Home Assistant en terug. */
  async function logIn(base: string): Promise<string> {
    const go = await fetch(`${base}/auth/login?terug=/kamer.html%23woonkamer`, { redirect: 'manual' });
    expect(go.status).toBe(302);
    const state = new URL(go.headers.get('location')!).searchParams.get('state')!;
    const back = await fetch(`${base}/auth/callback?code=abc&state=${state}`, { redirect: 'manual' });
    expect(back.status).toBe(200);
    expect(back.headers.get('location')).toBeNull();
    const cookie = back.headers.get('set-cookie')!;
    expect(await verderNaar(back)).toBe('/kamer.html#woonkamer');
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    return cookie.split(';')[0]!;
  }

  const gevoel = JSON.stringify({ zoneId: 'woonkamer', gevoel: 'goed' });
  const comfortBody = JSON.stringify({ kamers: {} });

  /** Een verzoek zoals Tailscale serve het doorgeeft: met de naam in het tailnet en https erbij. */
  function viaTailscale(base: string, path: string): Promise<{ status: number; location: string; cookie: string }> {
    return new Promise((ok, fail) => {
      const u = new URL(base);
      const req = httpRequest({ host: u.hostname, port: u.port, path, headers: { host: 'nas.tail1234.ts.net', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'nas.tail1234.ts.net' } }, (res) => {
        let tekst = '';
        res.setEncoding('utf8');
        res.on('data', (d: string) => (tekst += d));
        res.on('end', () => {
          // Na het inloggen: de pagina die zelf verder gaat, in plaats van een doorverwijzing.
          const verder = /location\.replace\("([^"]*)"\)/.exec(tekst)?.[1];
          ok({ status: res.statusCode ?? 0, location: String(res.headers.location ?? verder ?? ''), cookie: String(res.headers['set-cookie'] ?? '') });
        });
      });
      req.on('error', fail);
      req.end();
    });
  }

  it('logt in via het https-adres in het tailnet (besluit 108)', async () => {
    const { base } = await withLogin(true);
    const go = await viaTailscale(base, '/auth/login?terug=/thuis.html');
    expect(go.status).toBe(302);
    // Home Assistant krijgt het https-adres als app, en stuurt daarheen terug.
    const naar = new URL(go.location);
    expect(naar.searchParams.get('client_id')).toBe('https://nas.tail1234.ts.net/');
    const back = await viaTailscale(base, `/auth/callback?code=abc&state=${naar.searchParams.get('state')}`);
    expect(back.status).toBe(200);
    expect(back.location).toBe('/thuis.html');
    // Over https krijgt het cookie Secure.
    expect(back.cookie).toMatch(/Secure/);
  });

  it('laat een camera alleen zien na het inloggen, en alleen een camera van het huis (besluit 106)', async () => {
    // Een nep-Home Assistant die het plaatje geeft, en onthoudt met welk token.
    const gezien: string[] = [];
    const ha = createServer((req, res) => {
      gezien.push(`${req.url} ${req.headers.authorization}`);
      res.writeHead(200, { 'content-type': 'image/jpeg' });
      res.end(Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    });
    await new Promise<void>((r) => ha.listen(0, '127.0.0.1', () => r()));
    cleanups.push(() => new Promise<void>((r) => ha.close(() => r())));
    const haPort = (ha.address() as { port: number }).port;
    const dir = await mkdtemp(join(tmpdir(), 'hems-camera-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const login = fakeLogin({ userId: 'u1', naam: 'Ricardo', isAdmin: false });
    const access: Access = { kind: 'sessions', store: new SessionStore({ logDir: dir }), login };
    const { base } = await start({ access, camera: { base: `http://127.0.0.1:${haPort}`, token: 'geheim', ids: () => new Set(['camera.oprit_vloeiend']) } });

    const zonder = await fetch(`${base}/api/camera?id=camera.oprit_vloeiend`);
    expect(zonder.status).toBe(401);
    expect(gezien).toEqual([]);

    const cookie = await logIn(base);
    const onbekend = await fetch(`${base}/api/camera?id=camera.iets_anders`, { headers: { cookie } });
    expect(onbekend.status).toBe(404);
    const plaatje = await fetch(`${base}/api/camera?id=camera.oprit_vloeiend`, { headers: { cookie } });
    expect(plaatje.status).toBe(200);
    expect(plaatje.headers.get('content-type')).toBe('image/jpeg');
    expect([...new Uint8Array(await plaatje.arrayBuffer())]).toEqual([0xff, 0xd8, 0xff, 0xd9]);
    // Alleen lezen, met het token van de dienst; het token komt nooit bij de pagina.
    expect(gezien).toEqual(['/api/camera_proxy/camera.oprit_vloeiend Bearer geheim']);
  });

  it('geeft de videostroom van een Eufy-camera alleen na het inloggen, en de sleutel komt niet bij de pagina (besluit 422)', async () => {
    const gezien: string[] = [];
    const ha = createServer((req, res) => {
      gezien.push(`${req.url} ${req.headers.authorization}`);
      res.writeHead(200, { 'content-type': 'application/vnd.apple.mpegurl' });
      res.end('#EXTM3U\nplaylist.m3u8\n');
    });
    await new Promise<void>((r) => ha.listen(0, '127.0.0.1', () => r()));
    cleanups.push(() => new Promise<void>((r) => ha.close(() => r())));
    const haPort = (ha.address() as { port: number }).port;
    const dir = await mkdtemp(join(tmpdir(), 'hems-hls-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const access: Access = { kind: 'sessions', store: new SessionStore({ logDir: dir }), login: fakeLogin({ userId: 'u1', naam: 'Ricardo', isAdmin: false }) };
    const vragen: string[] = [];
    const { base } = await start({
      access,
      camera: {
        base: `http://127.0.0.1:${haPort}`,
        token: 'geheim',
        ids: () => new Set(['camera.voordeur']),
        alleenVideo: () => true,
        stroom: async (id) => {
          vragen.push(id);
          return '/api/hls/sleutel123/master_playlist.m3u8';
        },
      },
    });
    const zonder = await fetch(`${base}/api/camera/hls/camera.voordeur/master_playlist.m3u8`);
    expect(zonder.status).toBe(401);
    expect(vragen).toEqual([]);
    const cookie = await logIn(base);
    const met = await fetch(`${base}/api/camera/hls/camera.voordeur/master_playlist.m3u8`, { headers: { cookie } });
    expect(met.status).toBe(200);
    const tekst = await met.text();
    expect(tekst).not.toContain('sleutel123');
    expect(vragen).toEqual(['camera.voordeur']);
    expect(gezien).toEqual(['/api/hls/sleutel123/master_playlist.m3u8 Bearer geheim']);
  });

  it('laat geen live beeld openstaan als de kijker ophangt terwijl de inlog nog wordt bekeken', async () => {
    // Een nep-Home Assistant met een stroom van plaatjes, die telt hoeveel er openstaan.
    let open = 0;
    const ha = createServer((_req, res) => {
      open += 1;
      res.writeHead(200, { 'content-type': 'multipart/x-mixed-replace; boundary=frame' });
      const tik = setInterval(() => res.write('--frame\r\n\r\n'), 20);
      res.on('close', () => {
        clearInterval(tik);
        open -= 1;
      });
    });
    await new Promise<void>((r) => ha.listen(0, '127.0.0.1', () => r()));
    cleanups.push(
      () =>
        new Promise<void>((r) => {
          ha.closeAllConnections();
          ha.close(() => r());
        }),
    );
    const haPort = (ha.address() as { port: number }).port;
    const dir = await mkdtemp(join(tmpdir(), 'hems-camera-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    // De inlog bekijken duurt even, zolang de test dat wil.
    let traag = false;
    let verder: (() => void) | null = null;
    class TrageSessies extends SessionStore {
      override async visitor(id: string | null) {
        if (traag) await new Promise<void>((r) => (verder = r));
        return super.visitor(id);
      }
    }
    const login = fakeLogin({ userId: 'u1', naam: 'Ricardo', isAdmin: false });
    const access: Access = { kind: 'sessions', store: new TrageSessies({ logDir: dir }), login };
    const { base } = await start({ access, camera: { base: `http://127.0.0.1:${haPort}`, token: 'geheim', ids: () => new Set(['camera.oprit_vloeiend']) } });
    const cookie = await logIn(base);
    const u = new URL(base);
    const kijk = (cb?: (status: number) => void) => {
      const req = httpRequest({ host: u.hostname, port: u.port, path: '/api/camera?id=camera.oprit_vloeiend&live=1', headers: { cookie } }, (res) => cb?.(res.statusCode ?? 0));
      req.on('error', () => {});
      req.end();
      return req;
    };

    // Vijf keer: de kijker hangt op terwijl de dienst nog wacht, daarna pas gaat het verder.
    traag = true;
    for (let i = 0; i < 5; i++) {
      verder = null;
      const req = kijk();
      await expect.poll(() => verder).not.toBeNull();
      req.destroy();
      await new Promise((r) => setTimeout(r, 30));
      verder!();
      await new Promise((r) => setTimeout(r, 100));
    }
    traag = false;
    expect(open).toBe(0);

    // En wie daarna gewoon kijkt, krijgt beeld: de teller van vier kijkers liep niet vol.
    let status = 0;
    const req = kijk((s) => (status = s));
    await expect.poll(() => status).toBe(200);
    expect(open).toBe(1);
    req.destroy();
    await expect.poll(() => open).toBe(0);
  });

  it('weigert een deur zonder inlog, en wijst de weg naar binnen', async () => {
    const { base } = await withLogin(false);
    const res = await fetch(`${base}/api/comfort`, { method: 'POST', headers: JSON_HEADERS, body: comfortBody });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ inlog: '/auth/login' });
    // Kijken vraagt sinds besluit 147 ook een inlog, en zeggen hoe het voelt dus ook.
    expect((await fetch(`${base}/api/comfort`)).status).toBe(401);
    expect((await fetch(`${base}/api/gevoel`, { method: 'POST', headers: JSON_HEADERS, body: gevoel })).status).toBe(401);
  });

  it('laat met lezen van binnenuit een GET van de server zelf toe, en nooit bedienen (besluit 311)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-lokaal-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const login = fakeLogin({ userId: 'u1', naam: 'Ricardo', isAdmin: true });
    const comfort = { view: () => comfortView(exampleSite, null), save: async () => ({ ok: true as const, view: comfortView(exampleSite, null) }) };
    // De test praat met 127.0.0.1: precies zoals docker exec binnen de container.
    const { base } = await start({ comfort, access: { kind: 'sessions', store: new SessionStore({ logDir: dir }), login, lokaalLezen: true } });
    expect((await fetch(`${base}/api/comfort`)).status).toBe(200);
    expect((await fetch(`${base}/api/versie`)).status).toBe(200);
    // Bedienen of iets veranderen vraagt nog steeds een inlog.
    expect((await fetch(`${base}/api/comfort`, { method: 'POST', headers: JSON_HEADERS, body: comfortBody })).status).toBe(401);
    expect((await fetch(`${base}/api/gevoel`, { method: 'POST', headers: JSON_HEADERS, body: gevoel })).status).toBe(401);
    // Zonder de instelling blijft lezen dicht, ook van de server zelf.
    const dicht = await start({ comfort, access: { kind: 'sessions', store: new SessionStore({ logDir: dir }), login } });
    expect((await fetch(`${dicht.base}/api/comfort`)).status).toBe(401);
  });

  it('vraagt een inlog voor de hele app, en laat alleen het inloggen, de gezondheid en opmaak open (besluit 147)', async () => {
    const { base } = await withLogin(false, { sleutel: 'een-lange-sleutel-voor-de-assistent' });
    // Een pagina gaat naar het inloggen, met de weg terug.
    const pagina = await fetch(`${base}/vandaag.html`, { redirect: 'manual' });
    expect(pagina.status).toBe(302);
    expect(pagina.headers.get('location')).toBe('/inloggen.html?terug=%2Fvandaag.html');
    expect((await fetch(`${base}/`, { redirect: 'manual' })).headers.get('location')).toBe('/inloggen.html?terug=%2Fthuis.html');
    // Een vraag aan de dienst krijgt 401.
    expect((await fetch(`${base}/api/huis`)).status).toBe(401);
    // Open: het inloggen, de gezondheid en wie er ingelogd is.
    expect((await fetch(`${base}/api/health`)).status).toBe(200);
    expect((await fetch(`${base}/api/sessie`)).status).toBe(200);
    expect((await fetch(`${base}/auth/login`, { redirect: 'manual' })).status).toBe(302);
    // De assistent van Home Assistant met de sleutel: wel door de poort; zonder, of met een verkeerde, niet.
    expect((await fetch(`${base}/api/vraag?v=nu`)).status).toBe(401);
    expect((await fetch(`${base}/api/vraag?v=nu`, { headers: { authorization: 'Bearer fout-fout-fout-fout-fout-fout-fout-12' } })).status).toBe(401);
    expect((await fetch(`${base}/api/vraag?v=nu`, { headers: { authorization: 'Bearer een-lange-sleutel-voor-de-assistent' } })).status).not.toBe(401);
    // De kamers voor de zinnen van de integratie (besluit 184): ook met de sleutel, en niets anders.
    expect((await fetch(`${base}/api/assist`)).status).toBe(401);
    const assist = await fetch(`${base}/api/assist`, { headers: { authorization: 'Bearer een-lange-sleutel-voor-de-assistent' } });
    expect(assist.status).toBe(200);
    expect(((await assist.json()) as { kamers: unknown[] }).kamers.length).toBeGreaterThan(0);
    expect((await fetch(`${base}/api/huis`, { headers: { authorization: 'Bearer een-lange-sleutel-voor-de-assistent' } })).status).toBe(401);
    // Ingelogd mag alles weer.
    const cookie = await logIn(base);
    expect((await fetch(`${base}/api/comfort`, { headers: { cookie } })).status).toBe(200);
  });

  describe('het teken van leven (besluit 363)', () => {
    const SLEUTEL = 'een-lange-sleutel-voor-de-assistent';
    const maakTeken = () => new Teken({ verbonden: () => true, besluitMs: () => Date.now(), plan: () => ({ nr: 'aaaaaaaaaaaa', opdrachten: [], open: [], volledig: true }), boek: null, write: () => {} });
    const kop = { ...JSON_HEADERS, authorization: `Bearer ${SLEUTEL}` };
    const stuur = (base: string, headers: Record<string, string> = kop, body: unknown = {}, pad = '/api/teken') => fetch(`${base}${pad}`, { method: 'POST', headers, body: JSON.stringify(body) });

    it('antwoordt alleen met de sleutel in de kop, ook aan wie is ingelogd, achter Home Assistant of zonder inlog', async () => {
      const { base } = await withLogin(true, { sleutel: SLEUTEL, teken: maakTeken() });
      const cookie = await logIn(base);
      const dicht: Record<string, string>[] = [
        JSON_HEADERS,
        { ...JSON_HEADERS, cookie },
        { ...JSON_HEADERS, authorization: SLEUTEL },
        { ...JSON_HEADERS, authorization: 'Bearer fout' },
        { ...JSON_HEADERS, authorization: `Bearer ${SLEUTEL}x` },
        // Evenveel tekens maar meer bytes: geen fout, gewoon geen toegang.
        { ...JSON_HEADERS, authorization: `Bearer ${SLEUTEL.slice(0, -1)}\u00e9` },
      ];
      for (const headers of dicht) expect((await stuur(base, headers)).status).toBe(401);
      expect((await stuur(base, JSON_HEADERS, {}, `/api/teken?sleutel=${SLEUTEL}`)).status).toBe(401);
      const goed = await stuur(base);
      expect(goed.status).toBe(200);
      expect(await goed.json()).toMatchObject({ versie: 1, goed: true, redenen: [], plan: { nr: 'aaaaaaaaaaaa' }, bevestigd: null });

      for (const access of [{ kind: 'open' }, { kind: 'ingress', supervisor: VAN_HIER }] as Access[]) {
        const s = await start({ sleutel: SLEUTEL, teken: maakTeken(), access });
        expect((await stuur(s.base, JSON_HEADERS)).status).toBe(401);
        expect((await stuur(s.base)).status).toBe(200);
      }
    });

    it('bestaat niet zonder sleutel of zonder regeling, en weigert wat niet klopt', async () => {
      expect((await stuur((await start({ teken: maakTeken() })).base)).status).toBe(404);
      expect((await stuur((await start({ sleutel: SLEUTEL })).base)).status).toBe(404);
      const teken = maakTeken();
      const { base } = await start({ sleutel: SLEUTEL, teken });
      expect((await fetch(`${base}/api/teken`, { headers: kop })).status).toBe(405);
      expect((await stuur(base, { ...kop, 'content-type': 'text/plain' })).status).toBe(415);
      expect((await stuur(base, { ...kop, origin: 'https://vreemd.example' })).status).toBe(403);
      expect((await stuur(base, kop, { bevestigd: 'nee' })).status).toBe(400);
      expect((await stuur(base, kop, { gezien: 'x'.repeat(600_000) })).status).toBe(400);
      expect(teken.bevestigd).toBeNull();
      // De sleutel opent hiermee verder niets.
      const ingelogd = await withLogin(true, { sleutel: SLEUTEL, teken: maakTeken() });
      expect((await fetch(`${ingelogd.base}/api/huis`, { headers: kop })).status).toBe(401);
      expect((await stuur(ingelogd.base, kop, {}, '/api/comfort')).status).toBe(401);
    });

    it('ruimt een open vraag op als de integratie weggaat, en laat SunArc meteen stoppen', async () => {
      const teken = maakTeken();
      const { base, server } = await start({ sleutel: SLEUTEL, teken });
      const { gezien } = (await (await stuur(base)).json()) as { gezien: string };
      const wachtend = (n: number) => vi.waitFor(() => expect(teken.wachtend).toBe(n));
      const weg = new AbortController();
      const een = fetch(`${base}/api/teken`, { method: 'POST', headers: kop, body: JSON.stringify({ gezien }), signal: weg.signal }).catch(() => null);
      await wachtend(1);
      weg.abort();
      await een;
      await wachtend(0);

      const twee = stuur(base, kop, { gezien });
      await wachtend(1);
      const t0 = Date.now();
      const gestopt = server.stop();
      expect((await twee).status).toBe(503);
      await gestopt;
      expect(Date.now() - t0).toBeLessThan(5_000);
    });
  });

  it('geeft de beheerder de sleutel met het adres waar Home Assistant zijn vraag stelt (besluit 177)', async () => {
    const { base } = await withLogin(true, { sleutel: 'een-lange-sleutel-voor-de-assistent' });
    const cookie = await logIn(base);
    const antwoord = (await (await fetch(`${base}/api/sleutel`, { headers: { cookie } })).json()) as { sleutel: string; adres: string };
    expect(antwoord.sleutel).toBe('een-lange-sleutel-voor-de-assistent');
    // Zonder eigen adres: zoals de beheerder de app nu opent.
    expect(antwoord.adres).toBe(`${base}/api/vraag`);
  });

  it('stuurt een nieuwe bewoner na het inloggen naar het welkom, en een account zonder persoon naar de vraag (besluit 147)', async () => {
    let antwoord: 'welkom' | 'vraag' | null = 'welkom';
    const { base } = await withLogin(false, { herken: async () => antwoord });
    const naar = async () => {
      const go = await fetch(`${base}/auth/login?terug=/thuis.html`, { redirect: 'manual' });
      const state = new URL(go.headers.get('location')!).searchParams.get('state')!;
      return verderNaar(await fetch(`${base}/auth/callback?code=abc&state=${state}`, { redirect: 'manual' }));
    };
    expect(await naar()).toBe('/welkom.html?terug=%2Fthuis.html#welkom');
    antwoord = 'vraag';
    expect(await naar()).toBe('/welkom.html?terug=%2Fthuis.html#vraag');
    antwoord = null;
    expect(await naar()).toBe('/thuis.html');
  });

  it('vraagt wie al ingelogd was maar nog niet koos eerst "wie ben je?" (besluit 147)', async () => {
    const { base } = await withLogin(false, { herken: async () => 'vraag' });
    const go = await fetch(`${base}/auth/login?terug=/thuis.html`, { redirect: 'manual' });
    const state = new URL(go.headers.get('location')!).searchParams.get('state')!;
    const back = await fetch(`${base}/auth/callback?code=abc&state=${state}`, { redirect: 'manual' });
    const cookie = back.headers.get('set-cookie')!.split(';')[0]!;
    const pagina = await fetch(`${base}/vandaag.html`, { redirect: 'manual', headers: { cookie } });
    expect(pagina.status).toBe(302);
    expect(pagina.headers.get('location')).toBe('/welkom.html?terug=%2Fvandaag.html#vraag');
    // Het welkom zelf, en vragen aan de dienst, gaan gewoon door.
    expect((await fetch(`${base}/welkom.html`, { redirect: 'manual', headers: { cookie } })).status).not.toBe(302);
    expect((await fetch(`${base}/api/comfort`, { headers: { cookie } })).status).toBe(200);
  });

  it('laat een bewoner na het inloggen door, en zegt wie hij is', async () => {
    const { base, login, dir } = await withLogin(false);
    const cookie = await logIn(base);
    expect(login.codes).toEqual(['abc']);
    const res = await fetch(`${base}/api/gevoel`, { method: 'POST', headers: { ...JSON_HEADERS, cookie }, body: gevoel });
    expect(res.status).toBe(200);
    const me = (await (await fetch(`${base}/api/sessie`, { headers: { cookie } })).json()) as { ingelogd: boolean; naam: string; rol: string };
    expect(me).toMatchObject({ ingelogd: true, naam: 'Ricardo', rol: 'bewoner' });
    // In het bestand staat de sessie zelf niet, alleen een vingerafdruk.
    const saved = await readFile(join(dir, 'sessies.json'), 'utf-8');
    expect(saved).not.toContain(cookie.split('=')[1]!);
  });

  it('houdt de indeling voor de beheerder', async () => {
    const { base } = await withLogin(false);
    const cookie = await logIn(base);
    // Zonder indeling-deur in deze opstelling is het de muur; met de deur zou een bewoner 403 krijgen.
    const { DOOR_ROLES } = await import('../src/web/auth.js');
    expect(DOOR_ROLES['/api/indeling']).toBe('beheerder');
    expect(DOOR_ROLES['/api/licht']).toBe('bewoner');
    expect(DOOR_ROLES['/api/scherm']).toBe('bewoner');
    expect((await fetch(`${base}/api/indeling`, { method: 'POST', headers: { ...JSON_HEADERS, cookie }, body: '{}' })).status).toBe(405);
  });

  it('weigert een terugkeer die niet van hier komt, en een terugweg naar een andere site', async () => {
    const { base } = await withLogin(false);
    const bad = await fetch(`${base}/auth/callback?code=abc&state=verzonnen`, { redirect: 'manual' });
    expect(bad.status).toBe(400);
    const go = await fetch(`${base}/auth/login?terug=//vreemd.example/x`, { redirect: 'manual' });
    const state = new URL(go.headers.get('location')!).searchParams.get('state')!;
    const back = await fetch(`${base}/auth/callback?code=abc&state=${state}`, { redirect: 'manual' });
    expect(await verderNaar(back)).toBe('/thuis.html');
  });

  it('logt uit: daarna is de sessie weg', async () => {
    const { base } = await withLogin(false);
    const cookie = await logIn(base);
    const out = await fetch(`${base}/auth/logout`, { method: 'POST', headers: { ...JSON_HEADERS, cookie, origin: base }, body: '{}' });
    expect(out.status).toBe(200);
    const res = await fetch(`${base}/api/comfort`, { method: 'POST', headers: { ...JSON_HEADERS, cookie }, body: comfortBody });
    expect(res.status).toBe(401);
  });

  it('antwoordt niet op een onbekende hostnaam (DNS-rebinding)', async () => {
    const { base } = await withLogin(false);
    const { request } = await import('node:http');
    const status = await new Promise<number>((resolveStatus, reject) => {
      const u = new URL(`${base}/api/state`);
      const r = request({ host: u.hostname, port: u.port, path: u.pathname, headers: { host: 'nas.vreemd.example' } }, (res) => {
        res.resume();
        resolveStatus(res.statusCode ?? 0);
      });
      r.on('error', reject);
      r.end();
    });
    expect(status).toBe(421);
  });

  it('een back-up, opnieuw beginnen en het logboek downloaden: alleen de hoofdgebruiker (besluit 151)', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-log-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    await writeFile(join(logDir, 'decisions-2026-10-16.ndjson'), '{"t":1}\n', 'utf-8');
    let hoofd = 'u2';
    const g = gegevensStub(() => hoofd);
    const { base } = await withLogin(true, { logDir, gegevens: g.gegevens });
    const cookie = await logIn(base);
    // Ricardo (u1) is beheerder in Home Assistant, maar niet de hoofdgebruiker.
    expect(await (await fetch(`${base}/api/gegevens`, { headers: { cookie } })).json()).toMatchObject({ hoofd: false, backups: [] });
    expect((await fetch(`${base}/api/back-up`, { headers: { cookie } })).status).toBe(403);
    expect((await fetch(`${base}/api/export`, { headers: { cookie } })).status).toBe(403);
    expect((await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: { ...JSON_HEADERS, cookie }, body: '{"zeker":true}' })).status).toBe(403);
    expect((await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: JSON_HEADERS, body: '{"zeker":true}' })).status).toBe(401);
    expect(g.opnieuw).toBe(0);
    hoofd = 'u1';
    expect((await fetch(`${base}/api/back-up`, { headers: { cookie } })).status).toBe(200);
    const exp = await fetch(`${base}/api/export`, { headers: { cookie } });
    expect(exp.status).toBe(200);
    await exp.arrayBuffer();
  });
});

/** Een stub voor back-up en herstel; `hoofd` zegt welk account de hoofdgebruiker is. */
function gegevensStub(hoofd: () => string | null = () => null) {
  const teller = { herstel: 0, opnieuw: 0, herstart: 0, logboeken: [] as boolean[] };
  const gegevens = {
    hoofd: (wie: { userId: string | null; beheerder: boolean }) => wie.userId != null && wie.userId === hoofd(),
    backup: async () => ({ soort: 'smart-climate-back-up' as const, versie: 1 as const, app: VERSIE, gemaakt: '2026-10-17T08:00:00.000Z', configuratie: null, bestanden: { 'comfort.json': { versie: 1 } } }),
    herstel: async (body: unknown) => {
      teller.herstel += 1;
      return (body as { soort?: string }).soort === 'smart-climate-back-up' ? { ok: true as const, bestanden: ['comfort.json'], configuratie: 'bleef' } : { ok: false as const, status: 400, reden: 'dit is geen back-up van SunArc' };
    },
    opnieuw: async (logboeken: boolean) => {
      teller.opnieuw += 1;
      teller.logboeken.push(logboeken);
      return { ok: true as const, backup: 'smart-climate-back-up-x.json', weg: ['comfort.json'] };
    },
    configWeg: false,
    bewaard: async () => ['smart-climate-back-up-x.json'],
    analyse: async () => ({ bestanden: { 'LEESMIJ.md': 'leesmij' }, vervang: [] }),
    herstart: () => {
      teller.herstart += 1;
    },
  };
  return Object.assign(teller, { gegevens });
}

describe('back-up, herstel en opnieuw beginnen (besluit 151)', () => {
  async function metGegevens() {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-log-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const g = gegevensStub();
    const { base } = await start({ logDir, gegevens: g.gegevens });
    return { base, g };
  }

  it('geeft de back-up als download, met de omvang van het logboek ernaast', async () => {
    const { base } = await metGegevens();
    expect(await (await fetch(`${base}/api/gegevens`)).json()).toEqual({ hoofd: true, configWeg: false, logboek: { bestanden: 0, bytes: 0, eerste: null, laatste: null }, backups: ['smart-climate-back-up-x.json'] });
    const res = await fetch(`${base}/api/back-up`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="smart-climate-back-up-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.json"$/);
    expect(await res.json()).toMatchObject({ soort: 'smart-climate-back-up', bestanden: { 'comfort.json': { versie: 1 } } });
  });

  it('zet een back-up terug en start daarna opnieuw; wat geen back-up is, verandert niets', async () => {
    const { base, g } = await metGegevens();
    const fout = await fetch(`${base}/api/back-up`, { method: 'POST', headers: JSON_HEADERS, body: '{"soort":"iets"}' });
    expect(fout.status).toBe(400);
    expect(g.herstart).toBe(0);
    // Groter dan een gewoon verzoek mag het wel zijn.
    const groot = { soort: 'smart-climate-back-up', versie: 1, bestanden: { 'indeling.json': { tekst: 'x'.repeat(200_000) } } };
    const res = await fetch(`${base}/api/back-up`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(groot) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, bestanden: ['comfort.json'], configuratie: 'bleef', herstart: true });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(g.herstart).toBe(1);
  });

  it('begint pas opnieuw na een bevestiging', async () => {
    const { base, g } = await metGegevens();
    expect((await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(400);
    expect(g.opnieuw).toBe(0);
    const res = await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: JSON_HEADERS, body: '{"zeker":true}' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, backup: 'smart-climate-back-up-x.json', herstart: true });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(g.herstart).toBe(1);
    // Het logboek blijft, tenzij erbij staat dat het ook weg mag.
    await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: JSON_HEADERS, body: '{"zeker":true,"logboeken":true}' });
    expect(g.logboeken).toEqual([false, true]);
  });

  it('bestaat niet zonder logmap: dan is er ook niets om te bewaren', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/gegevens`)).status).toBe(503);
    expect((await fetch(`${base}/api/opnieuw`, { method: 'POST', headers: JSON_HEADERS, body: '{"zeker":true}' })).status).toBe(405);
  });
});

describe('praten met je stem (besluit 150)', () => {
  /** Een websocket zoals de pagina hem opent; het antwoord op de handdruk, of de open verbinding. */
  function verbind(url: string, origin?: string): Promise<{ status: number; ws?: WsClient; berichten: unknown[] }> {
    return new Promise((ok) => {
      const ws = new WsClient(url, origin ? { origin } : {});
      // Vanaf het begin opvangen: een bericht kan meteen na de handdruk komen.
      const berichten: unknown[] = [];
      ws.on('message', (d) => berichten.push(JSON.parse(String(d))));
      ws.on('open', () => ok({ status: 101, ws, berichten }));
      ws.on('unexpected-response', (_req, res) => ok({ status: res.statusCode ?? 0, berichten }));
      ws.on('error', () => {});
    });
  }

  it('geeft geluid door aan Home Assistant en vertaalt wat het zegt, alleen vanaf de eigen pagina', async () => {
    let onEvent: ((e: { type: string; data: Record<string, unknown> }) => void) | null = null;
    const geluid: number[][] = [];
    let begin: string | null = null;
    let klaar = false;
    let gestopt = false;
    const deur: LuisterDeur = {
      start: async (o) => {
        onEvent = o.onEvent;
        begin = `${o.start}:${o.pipeline}`;
        return { send: (b) => void geluid.push([...b]), end: () => void (klaar = true), stop: () => void (gestopt = true) };
      },
      pipeline: () => 'smart_climate',
    };
    const { base } = await start({ luisteren: deur });
    const url = `${base.replace('http', 'ws')}/api/luister?start=spraak`;
    // Een browser stuurt altijd een Origin; zonder, of van een andere site: dicht.
    expect((await verbind(url)).status).toBe(403);
    expect((await verbind(url, 'http://vreemde-site.example')).status).toBe(403);
    expect((await verbind(`${base.replace('http', 'ws')}/api/iets-anders`, base)).status).toBe(404);

    const { ws, berichten } = await verbind(url, base);
    const dicht = new Promise((ok) => ws!.on('close', ok));
    ws!.send(Buffer.from([1, 0, 2, 0]));
    ws!.send('klaar');
    await expect.poll(() => klaar).toBe(true);
    expect(begin).toBe('stt:smart_climate');
    expect(geluid).toEqual([[1, 0, 2, 0]]);
    onEvent!({ type: 'run-start', data: {} });
    onEvent!({ type: 'stt-vad-start', data: {} });
    onEvent!({ type: 'stt-end', data: { stt_output: { text: '  doe het licht aan ' } } });
    onEvent!({ type: 'run-end', data: {} });
    await dicht;
    expect(berichten).toEqual([{ soort: 'klaar' }, { soort: 'praat' }, { soort: 'tekst', tekst: 'doe het licht aan' }, { soort: 'einde' }]);
    expect(gestopt).toBe(true);
  });

  it('zegt in gewone woorden waarom het niet lukt, en bestaat niet zonder luisteren', async () => {
    const deur: LuisterDeur = { start: async () => { throw new Error('Pipeline not found: id=weg'); }, pipeline: () => 'weg' };
    const { base } = await start({ luisteren: deur });
    const { berichten } = await verbind(`${base.replace('http', 'ws')}/api/luister`, base);
    await expect.poll(() => berichten).toEqual([{ soort: 'fout', reden: expect.stringContaining('bestaat niet meer') }]);
    const zonder = await start({});
    expect((await verbind(`${zonder.base.replace('http', 'ws')}/api/luister`, zonder.base)).status).toBe(404);
  });
});

describe('de eigen poort van de add-on (besluit 160)', () => {
  const TAILNET = { host: 'smartclimate.tail1234.ts.net', 'x-forwarded-proto': 'https' };
  /** Wat Ingress van Home Assistant meegeeft: op de eigen poort telt dat niet. */
  const INGRESS = { 'x-remote-user-id': 'u1', 'x-remote-user-name': 'ricardo', 'x-remote-user-display-name': 'Ricardo' };

  /** Een verzoek met eigen koppen; via node:http, want fetch staat sommige poorten niet toe. */
  function vraag(port: number, path: string, headers: Record<string, string> = {}): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; tekst: string }> {
    return new Promise((ok, fail) => {
      const req = httpRequest({ host: '127.0.0.1', port, path, headers }, (res) => {
        let tekst = '';
        res.setEncoding('utf8');
        res.on('data', (d: string) => (tekst += d));
        res.on('end', () => ok({ status: res.statusCode ?? 0, headers: res.headers, tekst }));
      });
      req.on('error', fail);
      req.end();
    });
  }

  async function beide(): Promise<{ ingress: number; eigen: number }> {
    const dir = await mkdtemp(join(tmpdir(), 'hems-eigen-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const login: HaLogin = {
      authorizeUrl: (origin, state) => `https://homeassistant.tail1234.ts.net/auth/authorize?client_id=${encodeURIComponent(`${origin}/`)}&state=${state}`,
      identify: async () => ({ userId: 'u1', naam: 'Ricardo', isAdmin: true }),
    };
    const server = new WebServer({
      port: 0,
      host: '127.0.0.1',
      webDir: dir,
      config: exampleSite,
      latest: () => null,
      access: { kind: 'ingress', supervisor: VAN_HIER },
      eigenPoort: { port: 0, access: { kind: 'sessions', store: new SessionStore({ logDir: dir }), login } },
      losseApp: { stand: async () => ({ ...EIGEN_SERVER, soort: 'ha', klaar: true, url: null }), bewaar: async () => {}, toets: async () => 'goed' },
      write: () => {},
    });
    const ingress = await server.start();
    cleanups.push(() => server.stop());
    return { ingress, eigen: server.eigenPoort! };
  }

  it('luistert naast Ingress, dat blijft zoals het was', async () => {
    const { ingress, eigen } = await beide();
    expect(eigen).not.toBe(ingress);
    const sessie = JSON.parse((await vraag(ingress, '/api/sessie', INGRESS)).tekst) as { toegang: string; ingelogd: boolean };
    expect(sessie).toMatchObject({ toegang: 'ingress', ingelogd: true });
    expect((await vraag(ingress, '/auth/login')).status).toBe(404);
  });

  it('antwoordt alleen op wat via Tailscale over https komt', async () => {
    const { eigen } = await beide();
    expect((await vraag(eigen, '/thuis.html', { host: '192.168.67.60:8100' })).status).toBe(421);
    expect((await vraag(eigen, '/api/health', { host: 'smartclimate.tail1234.ts.net' })).status).toBe(421);
    // De microfoon ook niet.
    const upgrade = await vraag(eigen, '/api/luister', { host: '192.168.67.60:8100', connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' });
    expect(upgrade.status).toBe(421);
  });

  it('vraagt een eigen inlog, en vertrouwt de koppen van Ingress daar niet', async () => {
    const { eigen } = await beide();
    const pagina = await vraag(eigen, '/thuis.html', { ...TAILNET, ...INGRESS });
    expect(pagina.status).toBe(302);
    expect(pagina.headers.location).toBe('/inloggen.html?terug=%2Fthuis.html');
    const sessie = JSON.parse((await vraag(eigen, '/api/sessie', { ...TAILNET, ...INGRESS })).tekst) as { toegang: string; ingelogd: boolean };
    expect(sessie).toMatchObject({ toegang: 'sessions', ingelogd: false });
  });

  it('logt in via Home Assistant op het https-adres van de app', async () => {
    const { eigen } = await beide();
    const go = await vraag(eigen, '/auth/login?terug=/thuis.html', TAILNET);
    expect(go.status).toBe(302);
    const naar = new URL(String(go.headers.location));
    expect(naar.searchParams.get('client_id')).toBe('https://smartclimate.tail1234.ts.net/');
    const terug = await vraag(eigen, `/auth/callback?code=abc&state=${naar.searchParams.get('state')}`, TAILNET);
    expect(terug.status).toBe(200);
    const cookie = String(terug.headers['set-cookie']);
    expect(cookie).toMatch(/Secure/);
    const sessie = JSON.parse((await vraag(eigen, '/api/sessie', { ...TAILNET, cookie: cookie.split(';')[0]! })).tekst) as { ingelogd: boolean; naam: string };
    expect(sessie).toMatchObject({ ingelogd: true, naam: 'Ricardo' });
  });

  it('komt alleen van een ingelogde beheerder, niet van wie de koppen zelf meestuurt', async () => {
    const { ingress, eigen } = await beide();
    const url = async () => (JSON.parse((await vraag(ingress, '/api/losse-app', INGRESS)).tekst) as { url: string | null }).url;
    const vals = { host: 'vals.tail6666.ts.net', 'x-forwarded-proto': 'https' };
    for (const pad of ['/thuis.html', '/api/sessie', '/inloggen.html', '/api/losse-app']) await vraag(eigen, pad, vals);
    expect(await url()).toBeNull();
    const naar = new URL(String((await vraag(eigen, '/auth/login?terug=/thuis.html', TAILNET)).headers.location));
    const cookie = String((await vraag(eigen, `/auth/callback?code=abc&state=${naar.searchParams.get('state')}`, TAILNET)).headers['set-cookie']).split(';')[0]!;
    await vraag(eigen, '/api/losse-app', { ...TAILNET, cookie });
    expect(await url()).toBe('https://smartclimate.tail1234.ts.net');
    await vraag(eigen, '/thuis.html', vals);
    expect(await url()).toBe('https://smartclimate.tail1234.ts.net');
  });
});

describe('achter Ingress de rol uit Home Assistant (besluit 161)', () => {
  const ACCOUNTS: HaAccount[] = [
    { id: 'u1', is_owner: true, is_active: true, group_ids: ['system-admin'] },
    { id: 'u2', is_owner: false, is_active: true, group_ids: ['system-users'] },
    { id: 'u3', is_owner: false, is_active: true, group_ids: ['system-users'] },
    { id: 'u4', is_owner: false, is_active: false, group_ids: ['system-admin'] },
  ];
  const als = (id: string, naam = id) => ({ 'x-remote-user-id': id, 'x-remote-user-name': naam });

  async function achterIngress(lijst: () => Promise<readonly HaAccount[]>) {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-ingress-rol-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const comfort = { view: () => comfortView(exampleSite, null), save: async () => ({ ok: true as const, view: comfortView(exampleSite, null) }) };
    return start({
      access: { kind: 'ingress', supervisor: VAN_HIER, beheerders: haBeheerders(lijst) },
      functies: { store: new FunctiesStore(logDir), gevonden: () => ({ cameras: [], melders: [] }) },
      comfort,
      herken: async () => null,
      // u3 is een gast, en niet thuis.
      gast: (userId) => ({ gast: userId === 'u3', thuis: false }),
    });
  }

  const functies = JSON.stringify({ versie: 1, cameras: { aan: false, lijst: [] }, deurbel: { aan: false, melder: null, camera: null, schermAan: false, seconden: 60 } });

  it('geeft een beheerder in Home Assistant de beheerdersdeuren, en een bewoner niet', async () => {
    let vragen = 0;
    const { base } = await achterIngress(async () => {
      vragen++;
      return ACCOUNTS;
    });
    const sessie = async (id: string) => (await (await fetch(`${base}/api/sessie`, { headers: als(id) })).json()) as { toegang: string; ingelogd: boolean; rol: string };
    expect(await sessie('u1')).toMatchObject({ toegang: 'ingress', ingelogd: true, rol: 'beheerder' });
    expect(await sessie('u2')).toMatchObject({ rol: 'bewoner' });
    // Uitgeschakeld telt niet, ook niet in de groep beheerders.
    expect(await sessie('u4')).toMatchObject({ rol: 'bewoner' });
    // Eén keer gevraagd; de lijst blijft even bewaard.
    expect(vragen).toBe(1);

    const post = (id: string, path: string, body: string) => fetch(`${base}${path}`, { method: 'POST', headers: { ...JSON_HEADERS, ...als(id) }, body });
    expect((await post('u2', '/api/functies', functies)).status).toBe(403);
    expect((await post('u1', '/api/functies', functies)).status).toBe(200);
    // Comfort is voor elke bewoner.
    expect((await post('u2', '/api/comfort', '{}')).status).toBe(200);
  });

  it('houdt een gast ook achter Ingress bij kijken', async () => {
    const { base } = await achterIngress(async () => ACCOUNTS);
    const res = await fetch(`${base}/api/comfort`, { method: 'POST', headers: { ...JSON_HEADERS, ...als('u3') }, body: '{}' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ fout: expect.stringContaining('gast') });
  });

  it('laat de hoofdgebruiker instellingen veranderen, en een gast thuis alles met een knop bedienen (besluit 351)', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-rollen-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const comfort = { view: () => comfortView(exampleSite, null), save: async () => ({ ok: true as const, view: comfortView(exampleSite, null) }) };
    const niet = async () => ({ ok: false as const, status: 400, reden: 'niet in deze proef' });
    const { base } = await start({
      access: { kind: 'ingress', supervisor: VAN_HIER, beheerders: haBeheerders(async () => ACCOUNTS) },
      functies: { store: new FunctiesStore(logDir), gevonden: () => ({ cameras: [], melders: [] }) },
      comfort,
      herken: async () => null,
      // u2 is de hoofdgebruiker, maar geen beheerder in Home Assistant; u3 is een gast, en thuis.
      gast: (userId) => ({ gast: userId === 'u3', thuis: userId === 'u3' }),
      gegevens: { hoofd: (wie: { userId: string | null }) => wie.userId === 'u2', backup: async () => { throw new Error('niet in deze proef'); }, herstel: niet, opnieuw: niet, configWeg: () => false } as unknown as NonNullable<ConstructorParameters<typeof WebServer>[0]['gegevens']>,
    });
    const post = (id: string, path: string, body: string) => fetch(`${base}${path}`, { method: 'POST', headers: { ...JSON_HEADERS, ...als(id) }, body });
    expect((await post('u2', '/api/functies', functies)).status).toBe(200);
    // Een gast thuis bedient: de dienst laat hem door (zonder klimaat met de hand in deze proef is het 503, geen 403).
    expect((await post('u3', '/api/hand', '{}')).status).not.toBe(403);
    expect((await post('u3', '/api/stekker', '{}')).status).not.toBe(403);
    // Een instelling niet, ook niet zijn eigen comfort.
    expect((await post('u3', '/api/comfort', '{}')).status).toBe(403);
  });

  it('laat de wand alleen bedienen als er alleen gasten thuis zijn (besluit 351)', async () => {
    const logDir = await mkdtemp(join(tmpdir(), 'hems-wand-gasten-'));
    cleanups.push(() => rm(logDir, { recursive: true, force: true }));
    const comfort = { view: () => comfortView(exampleSite, null), save: async () => ({ ok: true as const, view: comfortView(exampleSite, null) }) };
    let alleenGasten = true;
    const { base } = await start({
      access: { kind: 'ingress', supervisor: VAN_HIER, beheerders: haBeheerders(async () => ACCOUNTS) },
      functies: { store: new FunctiesStore(logDir), gevonden: () => ({ cameras: [], melders: [] }) },
      comfort,
      herken: async () => null,
      // u1 is de wand, en beheerder in Home Assistant.
      schermBedientAlleen: (userId) => userId === 'u1' && alleenGasten,
    });
    const post = (path: string, body: string) => fetch(`${base}${path}`, { method: 'POST', headers: { ...JSON_HEADERS, ...als('u1') }, body });
    const geweigerd = await post('/api/functies', functies);
    expect(geweigerd.status).toBe(403);
    expect(await geweigerd.json()).toMatchObject({ fout: expect.stringContaining('alleen gasten') });
    expect((await post('/api/comfort', '{}')).status).toBe(403);
    // Bedienen wel: zonder klimaat met de hand in deze proef is het 503, geen 403.
    expect((await post('/api/hand', '{}')).status).not.toBe(403);
    // Komt er een bewoner thuis, of is er niemand, dan weer zoals het was.
    alleenGasten = false;
    expect((await post('/api/functies', functies)).status).toBe(200);
  });

  it('maakt niemand beheerder als Home Assistant niet antwoordt', async () => {
    const { base } = await achterIngress(async () => {
      throw new Error('geen verbinding met Home Assistant');
    });
    const sessie = (await (await fetch(`${base}/api/sessie`, { headers: als('u1') })).json()) as { rol: string };
    expect(sessie.rol).toBe('bewoner');
    expect((await fetch(`${base}/api/functies`, { method: 'POST', headers: { ...JSON_HEADERS, ...als('u1') }, body: functies })).status).toBe(403);
  });

  it('laat geen pagina wachten op een nieuwe lijst als er al een is, ook als Home Assistant niet antwoordt (22 oktober 2026)', async () => {
    let nu = 0;
    let hangt = false;
    const b = haBeheerders(async () => (hangt ? new Promise<readonly HaAccount[]>(() => {}) : ACCOUNTS), { nowFn: () => nu });
    expect(await b.isBeheerder('u1')).toBe(true);
    // Na een minuut blijft het verversen hangen: de vorige lijst geldt, en het antwoord komt meteen.
    hangt = true;
    nu = 61_000;
    const snel = await Promise.race([b.isBeheerder('u1'), new Promise((r) => setTimeout(() => r('hangt'), 100))]);
    expect(snel).toBe(true);
  });

  it('vraagt het na een minuut opnieuw, en na een fout eerder', async () => {
    let nu = 0;
    let fout = true;
    let vragen = 0;
    const b = haBeheerders(
      async () => {
        vragen++;
        if (fout) throw new Error('weg');
        return ACCOUNTS;
      },
      { nowFn: () => nu },
    );
    expect(await b.isBeheerder('u1')).toBe(false);
    fout = false;
    nu = 10_000;
    expect(await b.isBeheerder('u1')).toBe(false);
    nu = 15_000;
    expect(await b.isBeheerder('u1')).toBe(true);
    nu = 74_000;
    expect(await b.isBeheerder('u1')).toBe(true);
    expect(vragen).toBe(2);
    nu = 75_000;
    expect(await b.isBeheerder('u2')).toBe(false);
    expect(vragen).toBe(3);
  });
});

describe('de wand meldt hoe Fully Kiosk staat (besluit 246)', () => {
  it('neemt drie keer ja of nee aan, en verder niets', async () => {
    const gemeld: unknown[] = [];
    const { base } = await start({ wandMeldt: (m) => gemeld.push(m) });
    const post = (body: unknown) => fetch(`${base}/api/wand`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    expect((await post({ fully: true, js: false, camera: null })).status).toBe(200);
    expect((await post({ fully: 'ja', js: false, camera: null })).status).toBe(400);
    expect(gemeld).toEqual([{ fully: true, js: false, camera: null }]);
    expect(DOOR_ROLES['/api/wand']).toBe('bewoner');
  });

  it('bestaat niet zonder de deur', async () => {
    const { base } = await start({});
    expect((await fetch(`${base}/api/wand`, { method: 'POST', headers: JSON_HEADERS, body: '{}' })).status).toBe(405);
  });
});

describe('achter Ingress alleen de Supervisor (besluit 379)', () => {
  it('neemt alleen aan wat van de Supervisor komt, plus gezondheid, de sleutel en lezen van binnen', () => {
    // Via Ingress: alles, ook bedienen.
    expect(ingressToegestaan('172.30.32.2', 'POST', '/api/licht', false)).toBe(true);
    expect(ingressToegestaan('::ffff:172.30.32.2', 'POST', '/api/licht', false)).toBe(true);
    // Een andere add-on op het interne netwerk: niets lezen, niets bedienen.
    expect(ingressToegestaan('172.30.32.5', 'POST', '/api/licht', false)).toBe(false);
    expect(ingressToegestaan('172.30.33.7', 'GET', '/api/state', false)).toBe(false);
    expect(ingressToegestaan('172.30.33.7', 'GET', '/thuis.html', false)).toBe(false);
    // Of de dienst draait, en de assistent met zijn sleutel, wel.
    expect(ingressToegestaan('172.30.32.1', 'GET', '/api/health', false)).toBe(true);
    expect(ingressToegestaan('172.30.32.1', 'GET', '/api/vraag', true)).toBe(true);
    // Binnen de add-on zelf (docker exec): lezen wel, bedienen niet.
    expect(ingressToegestaan('127.0.0.1', 'GET', '/api/state', false)).toBe(true);
    expect(ingressToegestaan('::1', 'HEAD', '/api/state', false)).toBe(true);
    expect(ingressToegestaan('127.0.0.1', 'POST', '/api/licht', false)).toBe(false);
  });

  it('een kop met een account-id helpt niet als het verzoek niet van de Supervisor komt', async () => {
    const { base } = await start({ access: { kind: 'ingress' } });
    const kop = { ...JSON_HEADERS, 'x-remote-user-id': 'u1', 'x-remote-user-name': 'Ricardo' };
    const r = await fetch(`${base}/api/licht`, { method: 'POST', headers: kop, body: JSON.stringify({ doel: 'lamp', id: 'light.hal', aan: false }) });
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ fout: 'alleen via Home Assistant' });
    // Lezen van binnen, en of de dienst draait, blijven.
    expect((await fetch(`${base}/api/sessie`)).status).toBe(200);
    expect((await fetch(`${base}/api/health`)).status).toBe(200);
  });

  it('via de Supervisor komt het verzoek gewoon bij de deur', async () => {
    const { base } = await start({ access: { kind: 'ingress', supervisor: VAN_HIER } });
    const r = await fetch(`${base}/api/licht`, { method: 'POST', headers: { ...JSON_HEADERS, 'x-remote-user-id': 'u1' }, body: '{}' });
    // Geen 403 van de poort; zonder lampen kent de dienst de deur niet.
    expect(r.status).toBe(405);
  });
});

describe('de start van de dienst (F14, kwaliteitsrapport 3)', () => {
  it('zet de standen klaar vóór het eerste inlezen van het comfort uit de app', async () => {
    // configWithComfort leest via de regeling uit de app al standen; stond de kaart later, dan liep elke start vast.
    const main = await readFile(join(import.meta.dirname, '../src/main.ts'), 'utf-8');
    const kaart = main.indexOf('const allStates = new Map');
    const eerste = main.indexOf('await configWithComfort(');
    expect(kaart).toBeGreaterThan(0);
    expect(eerste).toBeGreaterThan(kaart);
  });
});
