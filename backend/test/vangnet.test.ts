/**
 * Het vangnet in SunArc (besluit 363): uit wat de dienst weet een plan maken,
 * en bewijzen dat het tot de overstap nergens aan komt.
 */

import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { LiveSnapshot } from '../src/adapters/homeassistant/shadow.js';
import { parseSiteConfig } from '../src/config/schema.js';
import type { SiteConfig } from '../src/core/model.js';
import { defaultStrategies } from '../src/index.js';
import { buitenBron, elektrischeApparaten, maakTeken, type VangnetNodig } from '../src/start/vangnet.js';
import type { BuitenKeuze } from '../src/web/buitenmeting.js';
import { weerEntiteitVan } from '../src/web/weerbron.js';
import type { GevondenSchakelaar, SchakelaarKeuze, SchakelaarWat } from '../src/web/schakelaars.js';
import type { TekenAntwoord } from '../src/web/teken.js';
import { exampleSite } from './site.js';

const opruimen: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of opruimen.splice(0)) await f();
});

const nest = exampleSite.actuators.find((a) => a.id === 'nest')!;
const bad = exampleSite.actuators.find((a) => a.ref.id === 'climate.thermostaat_badkamer')!;
const airco = exampleSite.actuators.find((a) => a.capabilities.canCool)!;

const snapshot = (o: Partial<LiveSnapshot['explanation']> = {}): LiveSnapshot =>
  ({ atMs: Date.now(), explanation: { mode: 'dag', outdoorTemperatureC: 5, ...o } }) as unknown as LiveSnapshot;

async function maak(o: { nodig?: Partial<VangnetNodig>; runner?: Partial<VangnetNodig['runner']> } = {}) {
  const logDir = await mkdtemp(join(tmpdir(), 'hems-vangnet-'));
  opruimen.push(() => rm(logDir, { recursive: true, force: true }));
  const klaar = async () => {};
  const teken = maakTeken({
    runner: { config: exampleSite, latest: snapshot(), verbonden: true, laatstGezet: {}, ...o.runner },
    logDir,
    verwarming: () => 'cv',
    layout: () => null,
    attributen: () => ({ hvac_modes: ['off', 'heat', 'cool'] }),
    buiten: () => 'sensor.buiten',
    hand: null,
    stekkers: { klaar, terugzetten: [] },
    opZon: { klaar, eigen: [] },
    schakelaars: () => ({ gevonden: [], keuzes: { apparaten: {}, geen: [] } as never }),
    write: () => {},
    ...o.nodig,
  });
  opruimen.push(() => teken.sluit());
  // De lijsten lezen gaat op de achtergrond; hier zijn ze er meteen.
  await new Promise((ok) => setTimeout(ok, 0));
  const vraag = async (): Promise<TekenAntwoord> => (await teken.vraag({ gezien: null, bevestigd: null, wachtMs: 0, meekijken: [] }, new AbortController().signal))!;
  return { vraag };
}

describe('het plan uit wat de dienst weet', () => {
  it('wacht tot alle lijsten gelezen zijn: daarvoor is er geen plan, en telt het teken niet', async () => {
    let gelezen = () => {};
    const bezig = new Promise<void>((ok) => (gelezen = ok));
    const { vraag } = await maak({ nodig: { stekkers: { klaar: () => bezig, terugzetten: [] } } });
    expect(await vraag()).toMatchObject({ goed: false, redenen: ['geen-plan'], plan: null });
    gelezen();
    await new Promise((ok) => setTimeout(ok, 0));
    expect(await vraag()).toMatchObject({ goed: true, redenen: [], plan: { volledig: true, opdrachten: [] } });
  });

  it('neemt over wat SunArc zette, zonder wat de bewoner overnam', async () => {
    const laatstGezet = { [nest.id]: { action: 'off' as const, setpointC: null }, [airco.id]: { action: 'cool' as const, setpointC: 24 } };
    const alles = await (await maak({ runner: { laatstGezet } })).vraag();
    expect(alles.plan?.opdrachten.map((x) => [x.entiteit, x.doe.stand])).toEqual(
      [[airco.ref.id, 'off'], [nest.ref.id, 'heat']].sort((a, b) => (a[0]! < b[0]! ? -1 : 1)),
    );
    const overgenomen = await (
      await maak({ runner: { laatstGezet, latest: snapshot({ overrides: [{ actuatorId: airco.id, sinceMs: 0, untilMs: null }] }) } })
    ).vraag();
    expect(overgenomen.plan?.opdrachten.map((x) => x.entiteit)).toEqual([nest.ref.id]);
  });

  it('houdt de laatst bekende standen als een apparaat even weg is', async () => {
    let attributen: Record<string, unknown> | undefined = { hvac_modes: ['off', 'heat'] };
    const { vraag } = await maak({ nodig: { attributen: () => attributen }, runner: { laatstGezet: { [nest.id]: { action: 'off', setpointC: null } } } });
    expect((await vraag()).goed).toBe(true);
    attributen = undefined;
    expect((await vraag()).goed).toBe(true);
  });

  it('zet alleen weer aan waar het veilig is, en niets als het apparaat niet bekend is', async () => {
    const terug = { id: 'x', actuator: 'switch.x', aan: false, was: true, totMs: Date.now() + 60_000, sindsMs: 0 };
    const doe = async (wat: SchakelaarWat | null) => {
      const gevonden = wat == null ? [] : [{ id: 'apparaat', knoppen: [{ id: 'switch.x' }] } as unknown as GevondenSchakelaar];
      const keuzes = { apparaten: wat == null ? {} : { apparaat: { wat } as SchakelaarKeuze }, geen: [] } as never;
      const { vraag } = await maak({ nodig: { stekkers: { klaar: async () => {}, terugzetten: [terug] }, schakelaars: () => ({ gevonden, keuzes }) } });
      return (await vraag()).plan!.opdrachten[0]?.doe ?? null;
    };
    for (const wat of ['lamp', 'ventilator', 'fietslader'] as const) expect(await doe(wat)).toEqual({ stand: 'on' });
    for (const wat of ['kachel', 'pomp', 'boiler', 'anders', null] as const) expect(await doe(wat)).toBeNull();
  });
});

describe('welke buitenmeting het vangnet volgt', () => {
  const meter = { id: 'sensor.unit_boven', naam: 'Boven' };
  const keuze = (o: Partial<BuitenKeuze>): BuitenKeuze => ({ c: 5, bron: 'meter', meter, afwijkend: null, ...o });
  const opWeer = keuze({ bron: 'weer', afwijkend: { naam: 'Boven', sindsMs: 0 } });
  const weg = keuze({ bron: 'weer', meter: null });
  const bron = (o: Partial<Parameters<typeof buitenBron>[0]>) => buitenBron({ gekozen: 'sensor.unit_beneden', keuze: keuze({}), weer: 'weather.huis', ...o });

  it('is de meter die SunArc echt gebruikt, niet altijd die uit de configuratie', () => {
    expect(bron({})).toBe('sensor.unit_boven');
    // Nog niets gemeten.
    expect(bron({ keuze: null })).toBe('sensor.unit_beneden');
  });

  it('is het weer uit Home Assistant als SunArc de meter niet gebruikt, of er geen is', () => {
    expect(bron({ keuze: opWeer })).toBe('weather.huis');
    expect(bron({ keuze: weg })).toBe('weather.huis');
    expect(bron({ gekozen: null, keuze: null })).toBe('weather.huis');
  });

  it('wacht zonder dat weer op de meter die weg is, en vertrouwt een meter die te ver afwijkt niet', () => {
    expect(bron({ keuze: weg, weer: null })).toBe('sensor.unit_beneden');
    expect(bron({ keuze: keuze({ c: null, bron: null, meter: null }), weer: null })).toBe('sensor.unit_beneden');
    expect(bron({ keuze: opWeer, weer: null })).toBeNull();
    expect(bron({ gekozen: null, keuze: null, weer: null })).toBeNull();
  });

  it('is nog niet bekend zolang niet bekend is of er een weerentiteit is, alleen als die nodig is', () => {
    expect(bron({ weer: undefined })).toBe('sensor.unit_boven');
    expect(bron({ keuze: null, weer: undefined })).toBe('sensor.unit_beneden');
    for (const o of [{ keuze: opWeer }, { keuze: weg }, { gekozen: null, keuze: null }, { gekozen: 'input_number.buiten', keuze: null }]) {
      expect(bron({ ...o, weer: undefined })).toBeUndefined();
    }
  });

  it('geeft vlak na een start van SunArc geen plan dat de airco altijd aanzet', async () => {
    // De registers komen pas na de verbinding. Zonder buitenmeter is tot dan niet bekend waar er gemeten wordt.
    const alsHoofd: SiteConfig = { ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === airco.id ? { ...a, role: 'primary' } : a)) };
    let registers: Parameters<typeof weerEntiteitVan>[1] = null;
    const weer = { entity_id: 'weather.huis', platform: 'met', disabled_by: null } as unknown as NonNullable<typeof registers>[number];
    const buiten = () => buitenBron({ gekozen: null, keuze: null, weer: weerEntiteitVan(null, registers, new Map()) });
    const { vraag } = await maak({ nodig: { buiten }, runner: { config: alsHoofd, laatstGezet: { [airco.id]: { action: 'off', setpointC: null } } } });
    expect(await vraag()).toMatchObject({ goed: false, redenen: ['plan-onvolledig'], plan: { opdrachten: [], volledig: false } });
    registers = [weer];
    const daarna = await vraag();
    expect(daarna.goed).toBe(true);
    expect(daarna.plan!.opdrachten[0]).toMatchObject({ entiteit: airco.ref.id, buiten: { entiteit: 'weather.huis' } });
    // Een huis waar niets van buiten afhangt, wacht er niet op.
    registers = null;
    expect((await (await maak({ nodig: { buiten }, runner: { laatstGezet: { [nest.id]: { action: 'off', setpointC: null } } } })).vraag()).goed).toBe(true);
  });

  it('is alleen een sensor of weerentiteit', () => {
    for (const raar of ['input_number.buiten', 'sensor.', 'climate.airco', 'sensor.x\nswitch.y']) {
      expect(bron({ gekozen: raar, keuze: null })).toBe('weather.huis');
      expect(bron({ gekozen: raar, keuze: null, weer: raar })).toBeNull();
    }
  });

  it('komt in het plan, en het plan blijft gelijk als alleen de temperatuur verandert', async () => {
    const config: SiteConfig = {
      ...exampleSite,
      actuators: exampleSite.actuators.map((a) => (a.id === airco.id ? { ...a, role: 'primary' } : a)),
    };
    const van = async (buitenC: number | null, buiten: string | null) => {
      const { vraag } = await maak({
        nodig: { buiten: () => buiten },
        runner: { config, laatstGezet: { [airco.id]: { action: 'off', setpointC: null } }, latest: snapshot({ outdoorTemperatureC: buitenC }) },
      });
      return (await vraag()).plan!;
    };
    const koud = await van(-5, 'sensor.buiten');
    expect(koud.opdrachten.find((x) => x.entiteit === airco.ref.id)).toMatchObject({ doe: { stand: 'heat', doelC: 18 }, buiten: { entiteit: 'sensor.buiten', onderC: 16 } });
    expect(await van(30, 'sensor.buiten')).toEqual(koud);
    expect(await van(null, 'sensor.buiten')).toEqual(koud);
    const zonder = await van(30, null);
    expect(zonder.opdrachten.find((x) => x.entiteit === airco.ref.id)).not.toHaveProperty('buiten');
    expect(zonder.nr).not.toBe(koud.nr);
  });
});

describe('welk apparaat elektrisch verwarmt', () => {
  const kamers = (bronnen: object[]) => ({ kamers: [{ id: 'k', bronnen }] }) as unknown as Parameters<typeof elektrischeApparaten>[1];
  const bron = (apparaat: string, soorten: string[], aan = 'thermostaat') => ({ id: 'b', apparaat, soorten, aan });
  const ids = (b: object[], config: SiteConfig = exampleSite) => [...elektrischeApparaten(config, kamers(b))];

  it('kijkt naar wat de bewoner invulde, op het id van de regeling of van Home Assistant', () => {
    expect(ids([bron(bad.id, ['vloer-elektrisch', 'paneel'])])).toEqual([bad.id]);
    expect(ids([bron(bad.ref.id, ['vloer-elektrisch'])])).toEqual([bad.id]);
    expect([...elektrischeApparaten(exampleSite, null)]).toEqual([]);
  });

  it('is bij twijfel de hoofdverwarming: die blijft op minstens 18 graden', () => {
    expect(ids([bron(bad.id, ['radiator', 'paneel'])])).toEqual([]);
    expect(ids([bron(bad.id, ['paneel']), bron(bad.ref.id, ['radiator'])])).toEqual([]);
    expect(ids([bron(bad.id, ['paneel'], 'hand')])).toEqual([]);
    expect(ids([bron(airco.id, ['paneel'])])).toEqual([]);
  });
});

describe('het vangnet kan niets schakelen en de regeling leest het niet', () => {
  const src = join(import.meta.dirname, '..', 'src');
  const VANGNET = ['start/vangnet.ts', 'web/routes/teken.ts', 'web/teken.ts', 'web/terugplan.ts', 'web/vangnet.ts'];

  it('krijgt nergens een verbinding met Home Assistant of een knop van de bediening', async () => {
    for (const bestand of VANGNET) {
      const tekst = await readFile(join(src, bestand), 'utf8');
      // Van een ander bestand alleen typen, of een lijst die niets schakelt.
      expect(tekst, bestand).not.toMatch(/callService|HaClient|\.schakel\(|\.zet\(|\.ronde\(|\.terugNu\(|\.opBesluit\(|fetch\(|WebSocket/);
      const gewoon = [...tekst.matchAll(/^import (?!type )[^;]*from '([^']+)'/gm)].map((m) => m[1]!).filter((x) => !x.startsWith('node:'));
      const mag = ['../core/model.js', '../web/teken.js', '../web/terugplan.js', '../web/vangnet.js', '../web/warmte.js', '../http.js', '../teken.js', './terugplan.js', './vangnet.js'];
      expect(gewoon.filter((x) => !mag.includes(x)), bestand).toEqual([]);
    }
  });

  it('wordt door de regeling en de logboeken niet gebruikt', async () => {
    for (const map of ['core', 'adapters', 'replay', 'divergence', 'config']) {
      for (const naam of await readdir(join(src, map), { recursive: true })) {
        if (!naam.endsWith('.ts')) continue;
        expect(await readFile(join(src, map, naam), 'utf8'), `${map}/${naam}`).not.toMatch(/from '[^']*\/(teken|terugplan|vangnet)\.js'|vangnet\.ndjson/);
      }
    }
  });
});

describe('een huis dat nog een blok van een andere regeling heeft (besluit 452)', () => {
  const huis = JSON.parse(readFileSync(new URL('./fixtures/voorbeeld-huis.json', import.meta.url), 'utf8')) as Record<string, Record<string, unknown>>;
  it('gebruikt de stand, temperaturen en timers van die regeling niet', () => {
    const lees = (x: unknown) => {
      const uit = parseSiteConfig(x, { knownStrategies: defaultStrategies().ids });
      if (!uit.ok) throw new Error(JSON.stringify(uit));
      return uit.config;
    };
    const met = lees({ ...huis, migration: { ...huis['migration'], legacyExplanation: 'sensor.reden' } });
    expect(met.migration).toBeUndefined();
    expect(met.mode).toBeUndefined();
    expect(met.timers).toBeUndefined();
    // Verder verandert er niets: dezelfde kamers en apparaten.
    expect(met.zones.map((z) => z.id)).toEqual(exampleSite.zones.map((z) => z.id));
    expect(lees(huis).migration).toBeDefined();
  });
});
