/**
 * Een nagemaakt huis voor het examen van de assistent (besluit 445): het voorbeeldhuis met lampen, een screen, een
 * verwarmd tuinhuis, een logboek van twee dagen, de echte handleiding, meldingen en prijzen. De klok staat stil op
 * woensdag 23 december 2026, twee uur 's middags. De echte dienst antwoordt, en `zeg` doet wat de pagina doet: de
 * opdracht naar de deur sturen. Niets hiervan komt uit een echt huis.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { LiveSnapshot } from '../src/adapters/homeassistant/shadow.js';
import { BuitenKlimaat } from '../src/web/buitenklimaat.js';
import { CoverSwitch } from '../src/web/covers.js';
import { Handbediening } from '../src/web/hand.js';
import { buildHouse } from '../src/web/house.js';
import { LightSwitch } from '../src/web/lights.js';
import type { WebOptions } from '../src/web/server-opties.js';
import { WebServer } from '../src/web/server.js';
import { Herinneringen } from '../src/web/tedoen.js';
import { volgendeMoment } from '../src/web/gepland.js';
import { registers, states } from './house-fixture.js';
import { onUsablePort } from './ports.js';
import { exampleSite } from './site.js';

export const TZ = 'Europe/Amsterdam';
/** Woensdag 23 december 2026, 14:00 in huis. */
export const NU = Date.UTC(2026, 11, 23, 13, 0);
export const PLEK = { latDeg: 52.1, lonDeg: 5.1 };
export const TUINHUIS = 'climate.tuinhuis';
const MIN = 60_000;

/** Eén minuut in het logboek: 's nachts verwarmt de Nest, gisteren hielp de airco op zolder op zon. */
function regel(t: number, zelf: boolean): string {
  const in_ = (van: string, tot: string) => t >= Date.parse(van) && t < Date.parse(tot);
  // Vannacht van 03:10 tot 04:00 (UTC+1); gisteren van 13:00 tot 14:30 op zolder.
  const nest = in_('2026-12-23T02:10:00Z', '2026-12-23T03:00:00Z');
  const zolder = in_('2026-12-22T12:00:00Z', '2026-12-22T13:30:00Z');
  // Gisteravond van 20:00 tot 22:00 was het tuinhuis warm.
  const tuin = in_('2026-12-22T19:00:00Z', '2026-12-22T21:00:00Z');
  const wilVan = Date.parse(zelf ? '2026-12-23T02:10:00Z' : '2026-12-23T02:20:00Z');
  const wilTot = Date.parse(zelf ? '2026-12-23T03:00:00Z' : '2026-12-23T03:10:00Z');
  const zVan = Date.parse('2026-12-22T12:00:00Z');
  const zTot = Date.parse('2026-12-22T13:30:00Z');
  const besluit = (actuatorId: string, zoneId: string, action: string, reason: string, strategyId = 'comfort') => ({
    changed: true,
    accepted: [{ strategyId, zoneId, actuatorId, action, priority: 20, budgetW: 0, reason }],
    commands: [{ kind: 'setAction', actuatorId, action }],
    rejected: [],
  });
  const extra =
    t === wilVan ? besluit('nest', 'woonkamer', 'heat', 'zone_below_setpoint')
    : t === wilTot ? besluit('nest', 'woonkamer', 'off', 'zone_satisfied')
    : t === zVan ? besluit('ac-zolder', 'zolder', 'heat', 'surplus_available', 'pv-surplus')
    : t === zTot ? besluit('ac-zolder', 'zolder', 'off', 'surplus_insufficient', 'pv-surplus')
    : {};
  return JSON.stringify({
    t,
    changed: false,
    mode: 'nacht',
    budget: { availableW: 0, allocatedW: 0, surplusW: 0, reclaimableW: 0, gridPowerW: 300 },
    zonW: zolder ? 1200 : 0,
    buitenC: zolder ? 7 : 3,
    buitenT: [['th', tuin ? 18 : 6]],
    zonesT: [['woonkamer', nest ? 18.4 : 19.2, nest ? 'heat' : 'none', 60], ['badkamer', 17.5, 'none', 60], ['zolder', 16.5, 'none', 60]],
    obs: { nest: nest ? 'heat@20' : 'off', badkamer: 'off@16', 'ac-woonkamer': 'off', 'ac-zolder': zolder ? 'heat@20' : 'off' },
    ...extra,
  });
}

async function logboek(dir: string, zelf: boolean): Promise<void> {
  const bestanden: Record<string, string[]> = {};
  for (let t = Date.parse('2026-12-21T23:00:00Z'); t <= NU; t += MIN) (bestanden[new Date(t).toISOString().slice(0, 10)] ??= []).push(regel(t, zelf));
  for (const [dag, regels] of Object.entries(bestanden)) await writeFile(join(dir, `decisions-${dag}.ndjson`), `${regels.join('\n')}\n`, 'utf-8');
}

export function stand(): LiveSnapshot {
  return {
    atMs: NU,
    trigger: 'wijziging',
    changed: true,
    explanation: {
      mode: 'dag',
      modeSource: 'schedule',
      occupied: true,
      budget: { availableW: 0, allocatedW: 0, surplusW: 0, reclaimableW: 0, gridPowerW: 400 },
      failsafe: { active: false, unreliable: [] },
      perZone: [
        { zoneId: 'woonkamer', temperatureC: 19.1, humidityPct: null, targetC: 20, demand: 'heat', reason: 'zone_below_setpoint' },
        { zoneId: 'zolder', temperatureC: 18.4, humidityPct: null, targetC: 18, demand: 'none', reason: 'zone_satisfied' },
      ],
      outdoorTemperatureC: 4.2,
      solarProductionW: 0,
    },
    commands: [{ kind: 'setAction', actuatorId: 'nest', action: 'heat' }],
    accepted: [{ strategyId: 'comfort', zoneId: 'woonkamer', actuatorId: 'nest', action: 'heat', priority: 50, budgetW: 0, reason: 'zone_below_setpoint' }],
    rejected: [],
    observed: { nest: 'heat', 'ac-zolder': 'off', 'ac-woonkamer': 'off', badkamer: 'off' },
    legacy: null,
  } as unknown as LiveSnapshot;
}

export interface Antwoord {
  readonly vraag: string;
  readonly antwoord: string;
  readonly gesproken?: string;
  readonly bron?: string;
  readonly link?: { readonly href: string; readonly label: string };
  readonly keuze?: readonly { readonly label: string; readonly tekst: string }[];
  readonly opdracht?: { readonly pad: string; readonly body: Record<string, unknown> };
  readonly gepland?: { readonly id: string; readonly ms: number };
  /** Wat de deur zei; null zonder opdracht. */
  readonly door: number | null;
}

export interface TestHuis {
  readonly zeg: (tekst: string, o?: { readonly taal?: 'nl' | 'en'; readonly gesprek?: string; readonly doe?: boolean }) => Promise<Antwoord>;
  readonly buiten: BuitenKlimaat;
  readonly herinneringen: Herinneringen;
  /** Wat het huis te horen kreeg: lampen, screens en de kachel. */
  readonly gedaan: string[];
  readonly stop: () => Promise<void>;
}

/** De echte handleiding, zoals de bouw van de weergave hem schrijft. */
export async function handleiding(): Promise<{ versie: number; nl: { id: string; plek: string; href: string; kop: string; tekst: string }[]; en: { id: string; kop: string; tekst: string }[] }> {
  const pad = new URL('../../frontend/handleiding-gegevens.js', import.meta.url).href;
  return ((await import(pad)) as { maakHandleiding: () => Promise<never> }).maakHandleiding();
}

export async function testHuis(meekijken: boolean, extra: Partial<WebOptions> = {}, meldingen: readonly { readonly nl: string; readonly en: string }[] = []): Promise<TestHuis> {
  const webDir = await mkdtemp(join(tmpdir(), 'examen-web-'));
  const logDir = await mkdtemp(join(tmpdir(), 'examen-log-'));
  await writeFile(join(webDir, 'handleiding.json'), JSON.stringify(await handleiding()), 'utf-8');
  await logboek(logDir, !meekijken);
  const gedaan: string[] = [];
  let kachel = { state: 'off', attributes: { hvac_modes: ['off', 'heat'], min_temp: 10, max_temp: 25, temperature: 19, current_temperature: 6 } as Record<string, unknown> };
  const hand = new Handbediening({
    state: (id) => (id === TUINHUIS ? kachel : undefined),
    zet: async () => undefined,
    kies: async () => undefined,
    klimaat: async (_id, k) => {
      gedaan.push(k === 'uit' ? 'kachel uit' : `kachel ${k.warm}`);
      kachel = { state: k === 'uit' ? 'off' : 'heat', attributes: kachel.attributes };
    },
    temperatuur: async (_id, c) => void gedaan.push(`kachel ${c}`),
    schakel: async () => undefined,
    map: null,
  });
  const buiten = new BuitenKlimaat({
    ruimtes: () => [{ id: 'th', naam: 'Tuinhuis', soort: 'tuinhuis', temperatuurC: 6, meter: 'Sensor', klimaat: [{ id: TUINHUIS, naam: 'Kachels' }] }],
    state: (id) => (id === TUINHUIS ? kachel : undefined),
    buitenC: () => 3,
    hand,
    kanHand: () => [TUINHUIS],
    wattVan: () => null,
    meld: async () => undefined,
    map: null,
  });
  const herinneringen = new Herinneringen({ map: null, volgende: (o, van) => volgendeMoment(o.moment!, o.herhaal?.soort === 'een' ? { soort: 'dag' } : o.herhaal!, van, TZ, PLEK) });
  const house = (lang: 'nl' | 'en' = 'nl') => buildHouse(exampleSite, registers, states, stand(), null, undefined, null, undefined, lang);
  const opties: WebOptions = {
    port: 0,
    host: '127.0.0.1',
    webDir,
    logDir,
    config: exampleSite,
    latest: stand,
    meekijken: () => meekijken,
    location: () => PLEK,
    house,
    lights: new LightSwitch({ house, call: async (s, ids) => void gedaan.push(`${s} ${[ids].flat().join(',')}`), perMinute: 999 }),
    covers: new CoverSwitch({ house, call: async (s, id) => void gedaan.push(`${s} ${id}`), perMinute: 999 }),
    buiten,
    hand: { hand, aan: () => true, schakelaars: () => [], knoppen: () => [], los: () => [{ id: TUINHUIS, naam: 'Tuinhuis', kamer: 'Tuinhuis' }] },
    tedoen: { keus: () => ({ aan: true }) as never, herinneringen, leesAgendas: async () => ({}), leesLijsten: async () => ({}), lijst: async () => undefined, agendaVan: () => ({}) as never, naamVan: () => null },
    version: { commit: 'test', kort: 'test', builtAt: null, nummer: '0.330.0' } as never,
    meldingen: { lijst: (_nu: number, taal: 'nl' | 'en') => ({ actief: meldingen.map((titel) => ({ titel: titel[taal], actie: { label: '', href: 'thuis.html#batterijen' } })), eerder: [] }) } as never,
    access: { kind: 'open' },
    write: () => {},
    ...extra,
  };
  const { server, port } = await onUsablePort(
    async () => {
      const server = new WebServer(opties);
      return { server, port: await server.start() };
    },
    (x) => x.port,
    (x) => x.server.stop(),
  );
  const base = `http://127.0.0.1:${port}`;
  let nr = 0;
  const zeg: TestHuis['zeg'] = async (tekst, o = {}) => {
    const q = new URLSearchParams({ v: 'vrij', tekst, taal: o.taal ?? 'nl', gesprek: o.gesprek ?? `examen-${++nr}` });
    const a = (await (await fetch(`${base}/api/vraag?${q}`)).json()) as Omit<Antwoord, 'door'> & { meer?: { pad: string; body: unknown }[] };
    let door: number | null = null;
    if (o.doe !== false) for (const x of [a.opdracht, ...(a.meer ?? [])]) if (x) door = (await fetch(`${base}/${x.pad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x.body) })).status;
    return { ...a, door };
  };
  return {
    zeg,
    buiten,
    herinneringen,
    gedaan,
    stop: async () => {
      await server.stop();
      await rm(webDir, { recursive: true, force: true });
      await rm(logDir, { recursive: true, force: true });
    },
  };
}
