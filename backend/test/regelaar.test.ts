/**
 * Kamers die SunArc zelf regelt (besluit 451), in een nagebootst huis: de echte
 * regeling, het echte teken van leven en het echte terugplan, met een Home
 * Assistant die doet wat hem gevraagd wordt en een klok die wij doordraaien.
 */

import { EventEmitter } from 'node:events';
import { writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type HaClient, type HaEntityState, isRegelCall } from '../src/adapters/homeassistant/client.js';
import { type LiveSnapshot, ShadowRunner } from '../src/adapters/homeassistant/shadow.js';
import type { SiteConfig } from '../src/core/model.js';
import { defaultStrategies } from '../src/index.js';
import { maakVangnet } from '../src/start/vangnet.js';
import { Regelaar } from '../src/web/regelaar.js';
import { RegeltStore } from '../src/web/regelt.js';
import type { ProefUitkomst, TekenAntwoord } from '../src/web/teken.js';
import { terugStappen } from '../src/web/terugzetten.js';
import { exampleSite } from './site.js';

// De klok loopt hier veel sneller dan een schijf schrijft: meteen bewaren, dan blijft het op tijd.
vi.mock('../src/adapters/veilig-bewaren.js', () => ({ bewaarVeilig: async (pad: string, tekst: string) => writeFileSync(pad, tekst) }));

// Woensdag 14 januari 2026, 14:00 in Amsterdam: overdag, en de nacht begint om 22:00.
const T0 = Date.parse('2026-01-14T13:00:00Z');
const S = 1_000;
const MIN = 60_000;
const NEST = 'climate.beneden';
const AIRCO = 'climate.air_conditioning_woonkamer';
const BAD = 'climate.thermostaat_badkamer';

const opruimen: (() => unknown)[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], now: T0 });
});
afterEach(async () => {
  for (const f of opruimen.splice(0).reverse()) await f();
  vi.useRealTimers();
});

const ent = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState => {
  const nu = new Date(Date.now()).toISOString();
  return { entity_id, state, attributes, last_changed: nu, last_updated: nu };
};
const THERMOSTAAT = { hvac_modes: ['off', 'heat'], min_temp: 7, max_temp: 30, target_temp_step: 0.5 };

/** Home Assistant: wat er gevraagd wordt, gebeurt, tenzij een apparaat niet luistert. */
class NepHa extends EventEmitter {
  readonly staten = new Map<string, HaEntityState>();
  readonly opdrachten: { tMs: number; id: string; dienst: string; data: Record<string, unknown> }[] = [];
  readonly doof = new Set<string>();
  open = true;

  constructor(begin: readonly HaEntityState[]) {
    super();
    for (const s of begin) this.staten.set(s.entity_id, s);
  }
  connect(): void {
    this.emit('ready', [...this.staten.values()]);
  }
  close(): void {}
  zet(id: string, wat: { state?: string; attributes?: Record<string, unknown> }): void {
    const was = this.staten.get(id)!;
    const s = ent(id, wat.state ?? was.state, { ...was.attributes, ...wat.attributes });
    this.staten.set(id, s);
    if (this.open) this.emit('stateChanged', s);
  }
  async callService(_domein: string, dienst: string, data: Record<string, unknown>, doel: { entity_id: string }): Promise<void> {
    if (!this.open) throw new Error('geen verbinding');
    this.opdrachten.push({ tMs: Date.now(), id: doel.entity_id, dienst, data });
    if (this.doof.has(doel.entity_id)) return;
    if (dienst === 'set_preset_mode') return this.zet(doel.entity_id, { attributes: { preset_mode: data['preset_mode'] } });
    // Zoals een thermostaat op Eco doet: een temperatuur neemt hij niet aan.
    if (dienst === 'set_temperature' && this.staten.get(doel.entity_id)?.attributes['preset_mode'] === 'eco') throw new Error('op Eco');
    this.zet(doel.entity_id, dienst === 'set_hvac_mode' ? { state: data['hvac_mode'] as string } : { attributes: { temperature: data['temperature'] } });
  }
  doet(id: string): string {
    const s = this.staten.get(id)!;
    return s.state === 'off' ? 'off' : `${s.state}@${String(s.attributes['temperature'])}`;
  }
}

const HUIS = (): HaEntityState[] => [
  ent('sensor.p1_meter_power', '400'),
  ent('sensor.beneden_temperatuur', '18.5'),
  ent('sensor.badkamer_huidige_temperatuur', '19.0'),
  ent('sensor.hue_motion_sensor_zolder_temperatuur', '18.0'),
  ent(NEST, 'heat', { ...THERMOSTAAT, temperature: 17, current_temperature: 18.5, hvac_action: 'idle' }),
  ent(BAD, 'heat', { ...THERMOSTAAT, temperature: 17, current_temperature: 19 }),
  ent(AIRCO, 'off', { hvac_modes: ['off', 'heat', 'cool', 'dry', 'fan_only'], min_temp: 16, max_temp: 30, target_temp_step: 1, temperature: 21, current_temperature: 18.5 }),
  ent('climate.air_conditioning_zolder', 'off', { hvac_modes: ['off', 'heat', 'cool'], min_temp: 16, max_temp: 30, temperature: 21 }),
  ent('sensor.air_conditioning_woonkamer_energy_current', '0'),
  ent('sensor.air_conditioning_zolder_energy_current', '0'),
  ent('person.ricardo_cornelissen', 'home'),
  ent('sun.sun', 'above_horizon'),
  ent('input_select.verwarming_modus', 'automatisch'),
];

/** Zonder oude regeling ernaast, zoals in de meeste huizen. */
const { migration: _weg, ...rest } = exampleSite;
const ALLEEN: SiteConfig = rest;

async function huis(o: { config?: SiteConfig; map?: string; ha?: NepHa } = {}) {
  const config = o.config ?? ALLEEN;
  const map = o.map ?? (await mkdtemp(join(tmpdir(), 'hems-regelt-')));
  if (!o.map) opruimen.push(() => rm(map, { recursive: true, force: true, maxRetries: 5 }));
  const ha = o.ha ?? new NepHa(HUIS());
  const store = new RegeltStore(map);
  await store.load();
  const meld: string[] = [];
  const mislukt: string[] = [];
  let runner: ShadowRunner | null = null;
  let vangnet: ReturnType<typeof maakVangnet> | null = null;
  const regelaar = new Regelaar({
    store,
    runner: () => runner,
    teken: () => vangnet?.teken ?? null,
    plan: () => vangnet?.plan() ?? null,
    staat: (id) => ha.staten.get(id),
    zet: (id, dienst, data) => ha.callService('climate', dienst, { ...data }, { entity_id: id }),
    meld: (r) => meld.push(r),
    mislukt: (a) => mislukt.push(a.id),
  });
  runner = new ShadowRunner({
    config,
    strategies: defaultStrategies(),
    client: ha as unknown as HaClient,
    tickSeconds: 30,
    debounceMs: 500,
    minIntervalSeconds: 5,
    watchdogMinutes: 0,
    stuur: regelaar,
    write: () => {},
    onDecision: (s: LiveSnapshot) => {
      regelaar.opBesluit(s);
      vangnet?.teken.kijk();
    },
  });
  const klaar = async () => {};
  vangnet = maakVangnet({
    runner,
    regelt: regelaar,
    naVraag: () => void regelaar.ronde(),
    logDir: map,
    verwarming: () => 'cv',
    layout: () => null,
    attributen: (id: string) => ha.staten.get(id)?.attributes,
    buiten: () => 'sensor.buiten',
    hand: null,
    stekkers: { klaar, terugzetten: [] },
    opZon: { klaar, eigen: [] },
    schakelaars: () => ({ gevonden: [], keuzes: { apparaten: {}, geen: [] } as never }),
    write: () => {},
  });
  const { teken } = vangnet;
  const waak = setInterval(() => void regelaar.waak(), 30 * S);
  runner.start();

  /** De integratie in Home Assistant: vraagt, bewaart het plan, bevestigt en meldt wie er regelt. */
  const integratie = {
    leeft: true,
    kan: true,
    vangnet: 'goed' as 'goed' | 'ingegrepen' | 'wacht',
    stop: false,
    bevestigt: true,
    proef: null as ProefUitkomst | null,
    laatst: null as TekenAntwoord | null,
  };
  const vraag = async () => {
    if (!integratie.leeft || !ha.open) return;
    const a = integratie.laatst;
    const bewaard = integratie.bevestigt && a?.goed ? a.plan!.nr : null;
    integratie.laatst = await teken.vraag(
      {
        gezien: a?.gezien ?? null,
        bevestigd: bewaard,
        wachtMs: 0,
        meekijken: [],
        ...(integratie.kan ? { integratie: { vangnet: integratie.vangnet, stop: integratie.stop, regelt: integratie.vangnet === 'goed' && !integratie.stop && bewaard ? (a!.regelen?.kamers ?? []).filter((k) => k.aan).map((k) => k.id) : [], proef: integratie.proef } } : {}),
      },
      new AbortController().signal,
    );
  };
  /** Laat de klok lopen; tussendoor krijgt het schrijven naar schijf de tijd. */
  const loop = async (ms: number, stapMs = S) => {
    for (let t = 0; t < ms; t += stapMs) {
      await vi.advanceTimersByTimeAsync(stapMs);
      await vraag();
      for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
    }
  };
  const stop = () => {
    clearInterval(waak);
    runner!.stop();
    teken.sluit();
  };
  opruimen.push(stop);
  await loop(20 * S);
  const sinds = (ms: number, id?: string) => ha.opdrachten.filter((x) => x.tMs >= ms && (id == null || x.id === id));
  return { ha, map, store, regelaar, runner, teken, integratie, loop, stop, sinds, meld, mislukt, plan: () => vangnet!.plan()! };
}

const gebeurd = (h: Awaited<ReturnType<typeof huis>>) => h.store.current.gebeurd.map((g) => g.soort);

describe('alleen een kamer die de bewoner aanzette (besluit 451)', () => {
  it('stuurt niets zolang er geen kamer aan staat, en de deur staat dicht', async () => {
    const h = await huis();
    await h.loop(3 * MIN);
    expect(h.ha.opdrachten).toEqual([]);
    expect(h.regelaar.mag()).toEqual([]);
    expect(h.regelaar.waarom('woonkamer')).toBeNull();
    expect(h.plan().opdrachten.some((o) => o.echt)).toBe(false);
  });

  it('zet na aanzetten de apparaten van die kamer, en van geen andere', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(2 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('regelt');
    expect(h.ha.doet(NEST)).toBe('heat@20');
    expect(new Set(h.ha.opdrachten.map((o) => o.id)).has(BAD)).toBe(false);
    expect(h.regelaar.mag().map((m) => m.id)).toEqual([NEST, AIRCO]);
    expect(h.plan().opdrachten.filter((o) => o.echt).map((o) => o.entiteit)).toContain(NEST);
    expect(gebeurd(h)).toContain('zet');
    // Wat al goed staat, krijgt geen nieuwe opdracht.
    const nu = Date.now();
    await h.loop(5 * MIN);
    expect(h.sinds(nu, NEST)).toEqual([]);
  });

  it('wacht tot Home Assistant de weg terug heeft bewaard', async () => {
    const h = await huis();
    h.integratie.bevestigt = false;
    await h.regelaar.zetAan('woonkamer');
    await h.loop(2 * MIN);
    expect(h.ha.opdrachten).toEqual([]);
    h.integratie.bevestigt = true;
    await h.loop(MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
  });

  it('stuurt niets naar een integratie die nog niet kan ingrijpen', async () => {
    const h = await huis();
    h.integratie.kan = false;
    await h.regelaar.zetAan('woonkamer');
    await h.loop(3 * MIN);
    expect(h.ha.opdrachten).toEqual([]);
    expect(h.regelaar.waarom('woonkamer')).toBe('wacht-op-vangnet');
  });

  it('stopt meteen als de schakelaar in Home Assistant uit gaat', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(2 * MIN);
    h.integratie.stop = true;
    await h.loop(5 * S);
    const nu = Date.now();
    h.ha.zet('sensor.beneden_temperatuur', { state: '24' });
    await h.loop(5 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('uit-in-ha');
    expect(h.sinds(nu)).toEqual([]);
  });
});

describe('de bewoner gaat voor', () => {
  it('laat een thermostaat met rust die iemand zelf verzet, tot het volgende dagdeel', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.ha.zet(NEST, { attributes: { temperature: 22 } });
    const nu = Date.now();
    await h.loop(10 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@22');
    expect(h.sinds(nu, NEST)).toEqual([]);
    expect(gebeurd(h)).toContain('bewoner');
    expect(h.runner.ingrepenNu()['nest']?.untilMs).toBe(Date.parse('2026-01-14T21:00:00Z'));
    // Weer automatisch: dan regelt SunArc hem meteen.
    expect(await h.regelaar.handKlaar(NEST)).toBe(true);
    await h.loop(MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
  });

  it('geeft een hele kamer terug, alleen wat bijgesteld is, en schrijft het op (besluit 457)', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    expect(await h.regelaar.kamerKlaar('woonkamer')).toBe(false);
    // Zoals een thermostaat met nog een eigen schema: hij zet zichzelf lager.
    h.ha.zet(NEST, { attributes: { temperature: 19 } });
    await h.loop(2 * MIN);
    expect(h.runner.ingrepenNu()['nest']).toBeDefined();
    expect(await h.regelaar.kamerKlaar('zolder')).toBe(false);
    expect(await h.regelaar.kamerKlaar('woonkamer')).toBe(true);
    expect(h.runner.ingrepenNu()).toEqual({});
    await h.loop(MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
    expect(gebeurd(h)).toContain('weer');
  });

  it('laat ook los als het volgende dagdeel hetzelfde doel heeft', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(2 * MIN);
    h.runner.neemOver('nest', { action: 'heat', setpointC: 22 }, Date.now() + 5 * MIN);
    h.ha.zet(NEST, { attributes: { temperature: 22 } });
    await h.loop(4 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@22');
    await h.loop(3 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
    expect(h.runner.ingrepenNu()).toEqual({});
  });

  it('merkt ook dat iemand hem uitzette', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.ha.zet(NEST, { state: 'off' });
    await h.loop(5 * MIN);
    expect(h.ha.doet(NEST)).toBe('off');
    expect(gebeurd(h)).toContain('bewoner');
  });

  it('gaat met de hand direct, zonder op het vangnet te wachten, en regelt daarna weer', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.integratie.leeft = false;
    await h.loop(6 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('geen-contact');
    const uit = await h.regelaar.hand(NEST, { modus: 'verwarmen', doelC: 21.5 }, Date.now() + 30 * MIN);
    expect(uit.ok).toBe(true);
    expect(h.ha.doet(NEST)).toBe('heat@21.5');
    h.integratie.leeft = true;
    await h.loop(5 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@21.5');
    expect(h.plan().opdrachten.find((o) => o.entiteit === NEST)).toMatchObject({ waarom: 'met-de-hand', echt: true });
    await h.loop(26 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
  });

  it('stopt halverwege een opdracht als de bewoner er net tussendoor komt', async () => {
    const h = await huis();
    // De thermostaat staat uit op een lager doel: SunArc stuurt eerst de stand, en daarna het doel.
    h.ha.zet(NEST, { state: 'off' });
    const echt = h.ha.callService.bind(h.ha);
    const gezet: Promise<unknown>[] = [];
    h.ha.callService = async (...a: Parameters<typeof echt>) => {
      await echt(...a);
      if (gezet.length === 0 && a[1] === 'set_hvac_mode' && a[2]['hvac_mode'] === 'heat' && a[3].entity_id === NEST) {
        gezet.push(h.regelaar.hand(NEST, { modus: 'uit' }, Date.now() + 60 * MIN));
        for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
      }
    };
    await h.regelaar.zetAan('woonkamer');
    // Net uit: eerst de gewone pauze.
    await h.loop(20 * MIN);
    expect(await Promise.all(gezet)).toMatchObject([{ ok: true }]);
    expect(h.ha.doet(NEST)).toBe('off');
    expect(h.ha.opdrachten.filter((o) => o.id === NEST).at(-1)!.data).toEqual({ hvac_mode: 'off' });
  });

  it('geeft een apparaat terug dat zijn doel met de hand haalde', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(2 * MIN);
    await h.regelaar.hand(NEST, { modus: 'verwarmen', doelC: 21.5, totDoel: true }, Date.now() + 180 * MIN);
    await h.loop(2 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@21.5');
    h.ha.zet(NEST, { attributes: { current_temperature: 21.5 } });
    await h.loop(MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
  });

  it('ziet een andere automatisering die ertussen komt als overgenomen, en niet als van zichzelf', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.ha.emit('klimaatOpdracht', { doorAutomatisering: true, entiteiten: [NEST] });
    h.ha.zet(NEST, { attributes: { temperature: 16 } });
    await h.loop(3 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@16');
    expect(gebeurd(h)).toContain('ander');
  });
});

describe('als er iets uitvalt', () => {
  it('stuurt na vijf minuten zonder vangnet niets meer, en zet na een kwartier zelf terug', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
    h.integratie.leeft = false;
    await h.loop(6 * MIN);
    const nu = Date.now();
    h.ha.zet('sensor.beneden_temperatuur', { state: '24' });
    await h.loop(8 * MIN);
    expect(h.sinds(nu)).toEqual([]);
    await h.loop(3 * MIN);
    // Terug naar hoe hij stond (17°), maar nooit onder de ondergrens van 18°.
    expect(h.ha.doet(NEST)).toBe('heat@18');
    expect(h.store.current.uitval).toMatchObject({ door: 'sunarc', zones: ['woonkamer'] });
    expect(h.regelaar.waarom('woonkamer')).toBe('teruggezet');
    expect(gebeurd(h)).toContain('vangnet');
    // Het contact is terug: na tien goede minuten gaat het vanzelf verder, niet eerder.
    h.ha.zet('sensor.beneden_temperatuur', { state: '18.5' });
    h.integratie.leeft = true;
    await h.loop(8 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@18');
    await h.loop(5 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('regelt');
    expect(h.ha.doet(NEST)).toBe('heat@20');
    expect(gebeurd(h).at(-1)).toBe('zet');
  }, 30_000);

  it('gaat hooguit twee keer per dag vanzelf verder; daarna kiest de bewoner', async () => {
    const h = await huis();
    await h.store.zet({ hervat: { dag: '2026-01-14', keer: 2 } });
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.integratie.leeft = false;
    await h.loop(17 * MIN);
    h.integratie.leeft = true;
    await h.loop(20 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('wacht-op-bewoner');
    expect(h.ha.doet(NEST)).toBe('heat@18');
    await h.regelaar.verder();
    await h.loop(2 * MIN);
    expect(h.regelaar.waarom('woonkamer')).toBe('regelt');
    expect(h.ha.doet(NEST)).toBe('heat@20');
  }, 30_000);

  it('zet niets terug als Home Assistant zelf even weg was', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    const nu = Date.now();
    h.ha.open = false;
    h.ha.emit('disconnected', 'herstart');
    await h.loop(20 * MIN);
    h.ha.open = true;
    h.ha.connect();
    await h.loop(2 * MIN);
    expect(h.store.current.uitval).toBeNull();
    expect(h.sinds(nu, NEST)).toEqual([]);
    expect(h.regelaar.waarom('woonkamer')).toBe('regelt');
    // En verzette iemand hem intussen, dan blijft dat staan.
    h.ha.open = false;
    h.ha.emit('disconnected', 'herstart');
    await h.loop(3 * MIN);
    h.ha.zet(NEST, { attributes: { temperature: 21 } });
    h.ha.open = true;
    h.ha.connect();
    await h.loop(3 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@21');
    expect(gebeurd(h)).toContain('bewoner');
  }, 30_000);

  it('volgt het vangnet in Home Assistant: ingegrepen, en later weer verder', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(3 * MIN);
    h.integratie.vangnet = 'ingegrepen';
    await h.loop(2 * S);
    h.ha.emit('klimaatOpdracht', { doorAutomatisering: true, entiteiten: [NEST] });
    h.ha.zet(NEST, { attributes: { temperature: 18 } });
    await h.loop(MIN);
    expect(h.store.current.uitval).toMatchObject({ door: 'home-assistant', zones: ['woonkamer'] });
    expect(h.ha.doet(NEST)).toBe('heat@18');
    h.integratie.vangnet = 'goed';
    await h.loop(2 * MIN);
    expect(h.store.current.uitval).toBeNull();
    expect(h.ha.doet(NEST)).toBe('heat@20');
  });

  it('weet na een herstart nog wat er aan stond, en wat de bewoner intussen deed', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(5 * MIN);
    h.stop();
    h.ha.removeAllListeners();
    h.ha.zet(NEST, { attributes: { temperature: 21 } });
    const later = await huis({ map: h.map, ha: h.ha });
    await later.loop(3 * MIN);
    expect(later.regelaar.waarom('woonkamer')).toBe('regelt');
    expect(h.ha.doet(NEST)).toBe('heat@21');
    expect(gebeurd(later)).toContain('bewoner');
  });

  it('blijft een apparaat dat niet luistert vragen, steeds minder vaak, en zegt het', async () => {
    const h = await huis();
    h.ha.doof.add(NEST);
    await h.regelaar.zetAan('woonkamer');
    await h.loop(30 * MIN, 5 * S);
    const n = h.sinds(T0, NEST).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(5);
    expect(h.mislukt).toContain('nest');
  }, 30_000);
});

describe('naast een oude regeling', () => {
  it('ziet de laatste opdracht van de oude regeling vlak na het aanzetten niet als de bewoner', async () => {
    const h = await huis({ config: exampleSite });
    await h.regelaar.zetAan('woonkamer');
    await h.loop(MIN);
    h.ha.emit('klimaatOpdracht', { doorAutomatisering: true, entiteiten: [NEST] });
    h.ha.zet(NEST, { attributes: { temperature: 19 } });
    await h.loop(2 * MIN);
    expect(h.ha.doet(NEST)).toBe('heat@20');
    expect(gebeurd(h)).not.toContain('bewoner');
  });
});

describe('stoppen', () => {
  it('zet eerst terug en laat dan los', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(3 * MIN);
    expect(await h.regelaar.zetUit()).toEqual([]);
    expect(h.ha.doet(NEST)).toBe('heat@18');
    expect(h.store.current.kamers).toEqual({});
    const nu = Date.now() + 1;
    await h.loop(5 * MIN);
    expect(h.sinds(nu)).toEqual([]);
    expect(h.regelaar.mag()).toEqual([]);
  });

  it('laat een ronde die er net tussendoor komt, een losgelaten apparaat niet opnieuw zetten', async () => {
    const h = await huis();
    await h.regelaar.zetAan('woonkamer');
    await h.loop(3 * MIN);
    const was = h.ha.doet(NEST);
    // Een trage koppeling: het apparaat staat al goed, maar het antwoord komt later, en intussen is er een ronde.
    const echt = h.ha.callService.bind(h.ha);
    h.ha.callService = async (...a: Parameters<typeof echt>) => {
      await echt(...a);
      void h.regelaar.ronde();
      for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
    };
    await h.regelaar.zetUit();
    expect(h.ha.doet(NEST)).toBe('heat@18');
    expect(was).not.toBe('heat@18');
    expect(h.ha.opdrachten.filter((o) => o.id === NEST).at(-1)!.data).toEqual({ temperature: 18 });
  });
});

describe('de proef met het vangnet', () => {
  it('vraagt een halve graad, en telt alleen als Home Assistant hem goed afrondt', async () => {
    const h = await huis();
    expect(h.regelaar.begeleidProef('badkamer')).toBe('begonnen');
    expect(h.regelaar.begeleidProef('woonkamer')).toBe('bezig');
    await h.loop(2 * S);
    const p = h.integratie.laatst!.regelen!.proef!;
    expect(p.apparaten).toEqual([{ entiteit: BAD, doe: { doelC: 16.5 } }]);
    h.integratie.proef = { id: p.id, goed: true, mislukt: [] };
    await h.loop(3 * S);
    expect(h.store.current.proeven['badkamer']).toMatchObject({ goed: true, mislukt: [] });
    // Geen antwoord is niet goed.
    h.regelaar.begeleidProef('badkamer');
    await h.loop(3 * MIN);
    expect(h.store.current.proeven['badkamer']).toMatchObject({ goed: false, mislukt: [BAD] });
  });

  it('vraagt op Eco geen temperatuur, want die neemt een thermostaat dan niet aan (besluit 452)', async () => {
    const h = await huis();
    h.ha.zet(BAD, { state: 'heat', attributes: { preset_mode: 'eco', preset_modes: ['none', 'eco'] } });
    expect(h.regelaar.begeleidProef('badkamer')).toBe('begonnen');
    await h.loop(2 * S);
    expect(h.integratie.laatst!.regelen!.proef!.apparaten).toEqual([{ entiteit: BAD, doe: { stand: 'heat' } }]);
  });
});

describe('een thermostaat op Eco (besluit 452)', () => {
  const eco = { preset_mode: 'eco', preset_modes: ['none', 'eco'], temperature: 15 };
  it('gaat eerst van Eco af als er een temperatuur nodig is, en anders niet', () => {
    expect(terugStappen({ stand: 'heat', doelC: 20 }, { state: 'heat', attributes: eco })).toEqual([
      { dienst: 'set_preset_mode', data: { preset_mode: 'none' } },
      { dienst: 'set_temperature', data: { temperature: 20 } },
    ]);
    expect(terugStappen({ stand: 'off' }, { state: 'heat', attributes: eco })).toEqual([{ dienst: 'set_hvac_mode', data: { hvac_mode: 'off' } }]);
    expect(terugStappen({ doelC: 20 }, { state: 'heat', attributes: { ...eco, preset_modes: ['eco'] } }).map((x) => x.dienst)).toEqual(['set_temperature']);
  });
  it('mag alleen van een voorinstelling af, nooit erop', () => {
    const mag = [{ id: NEST, standen: ['heat', 'off'], min: 9, max: 32 }];
    expect(isRegelCall('climate', 'set_preset_mode', { preset_mode: 'none' }, { entity_id: NEST }, mag)).toBe(true);
    expect(isRegelCall('climate', 'set_preset_mode', { preset_mode: 'eco' }, { entity_id: NEST }, mag)).toBe(false);
    expect(isRegelCall('climate', 'set_preset_mode', { preset_mode: 'none' }, { entity_id: 'climate.anders' }, mag)).toBe(false);
  });
});
