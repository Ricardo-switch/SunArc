/**
 * Een apparaat dat even wegvalt, verandert niets (besluit 446).
 *
 * Een thermostaat in de cloud was in december geregeld vier tot zestien seconden
 * weg. De schaduw wilde dan de verwarming in huis uitzetten. De verbinding is
 * hier nagebootst; de klok staat in de hand.
 */

import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HaClient, type HaEntityState } from '../src/adapters/homeassistant/client.js';
import { ShadowRunner } from '../src/adapters/homeassistant/shadow.js';
import { EntityStore } from '../src/adapters/homeassistant/store.js';
import { VASTHOUDEN_MS, Vasthouder } from '../src/adapters/homeassistant/vasthouden.js';
import type { SiteConfig } from '../src/core/model.js';
import { defaultStrategies } from '../src/index.js';
import { exampleSite } from './site.js';

const T0 = Date.parse('2026-12-14T12:00:00Z');
const MIN = 60_000;
const NEST = 'climate.beneden';
const METER = 'sensor.p1_meter_power';

/** Zoals in een huis waar de thermostaat ook de thermometer van de woonkamer is. */
const config: SiteConfig = {
  ...exampleSite,
  zones: exampleSite.zones.map((z) => (z.id === 'woonkamer' ? { ...z, temperature: { adapter: 'homeassistant', id: NEST, attribute: 'current_temperature' } } : z)),
};

const stand = (id: string, state: string, attributes: Record<string, unknown> = {}, sindsMs = T0 - 60 * MIN): HaEntityState => ({
  entity_id: id,
  state,
  attributes,
  last_changed: new Date(sindsMs).toISOString(),
  last_updated: new Date(sindsMs).toISOString(),
});
const nest = (kamerC: number) => stand(NEST, 'heat', { temperature: 20, current_temperature: kamerC, hvac_action: 'heating' });
const nestWeg = (nowMs = T0) => stand(NEST, 'unavailable', {}, nowMs);

const alles = (nestStand: HaEntityState): HaEntityState[] => [
  stand(METER, '600'),
  stand('sensor.beneden_temperatuur', '18.4'),
  stand('sensor.badkamer_huidige_temperatuur', '16'),
  stand('sensor.hue_motion_sensor_zolder_temperatuur', '16'),
  nestStand,
  stand('climate.thermostaat_badkamer', 'heat', { temperature: 18 }),
  stand('climate.air_conditioning_woonkamer', 'off'),
  stand('climate.air_conditioning_zolder', 'off'),
  stand('sensor.air_conditioning_woonkamer_energy_current', '0'),
  stand('sensor.air_conditioning_zolder_energy_current', '0'),
  stand('person.ricardo_cornelissen', 'home'),
  stand('sun.sun', 'above_horizon'),
];

describe('de vasthouder', () => {
  function maak() {
    const echt = new EntityStore();
    const v = new Vasthouder(config, echt);
    const zet = (s: HaEntityState, nowMs: number) => {
      echt.apply(s);
      v.neem(s, nowMs);
    };
    for (const s of alles(nest(18.4))) zet(s, T0);
    return { echt, v, zet };
  }

  it('geeft tien minuten lang de laatste meting, met alles wat erbij hoort', () => {
    const { echt, v, zet } = maak();
    zet(nestWeg(), T0);
    expect(echt.state(NEST)).toBeNull();
    v.opTijd(T0 + VASTHOUDEN_MS - 1);
    expect(v.state(NEST)).toBe('heat');
    expect(v.attrNumber(NEST, 'current_temperature')).toBe(18.4);
    expect(v.hvacAction(NEST)).toBe('heating');
    expect(v.hvacActionSince(NEST)).toBe(T0 - 60 * MIN);
    expect(v.vast).toEqual([NEST]);
    v.opTijd(T0 + VASTHOUDEN_MS);
    expect(v.state(NEST)).toBeNull();
    expect(v.vast).toEqual([]);
  });

  it('telt vanaf het begin, ook als hij tussendoor "onbekend" meldt', () => {
    const { v, zet } = maak();
    zet(nestWeg(), T0);
    zet(stand(NEST, 'unknown'), T0 + 9 * MIN);
    v.opTijd(T0 + VASTHOUDEN_MS);
    expect(v.state(NEST)).toBeNull();
  });

  it('neemt een nieuwe meting meteen over, en begint daarna opnieuw te tellen', () => {
    const { v, zet } = maak();
    zet(nestWeg(), T0);
    zet(nest(18.9), T0 + 8_000);
    expect(v.vast).toEqual([]);
    expect(v.attrNumber(NEST, 'current_temperature')).toBe(18.9);
    zet(nestWeg(), T0 + 9 * MIN);
    v.opTijd(T0 + 15 * MIN);
    expect(v.attrNumber(NEST, 'current_temperature')).toBe(18.9);
  });

  it('houdt het net nooit vast', () => {
    const { v, zet } = maak();
    zet(stand(METER, 'unavailable'), T0);
    expect(v.state(METER)).toBeNull();
    expect(v.vast).toEqual([]);
  });

  it('verzint niets voor een apparaat dat nog nooit iets zei', () => {
    const echt = new EntityStore();
    const v = new Vasthouder(config, echt);
    echt.apply(nestWeg());
    v.neem(nestWeg(), T0);
    expect(v.state(NEST)).toBeNull();
    expect(v.vast).toEqual([]);
  });

  it('telt na een verbroken verbinding vanaf het laatste bericht', () => {
    const { echt, v } = maak();
    const zonder = alles(nestWeg()).filter((s) => s.entity_id !== NEST);
    v.verbindingWeg(T0);
    echt.replaceAll(zonder);
    v.neemAlles(zonder, T0 + 4 * MIN);
    v.opTijd(T0 + 9 * MIN);
    expect(v.attrNumber(NEST, 'current_temperature')).toBe(18.4);
    v.opTijd(T0 + 10 * MIN);
    expect(v.state(NEST)).toBeNull();
  });

  it('gebruikt niets ouds als de verbinding langer dan tien minuten weg was', () => {
    const { echt, v } = maak();
    v.verbindingWeg(T0);
    echt.replaceAll(alles(nestWeg()));
    v.neemAlles(alles(nestWeg()), T0 + 11 * MIN);
    v.opTijd(T0 + 11 * MIN);
    expect(v.state(NEST)).toBeNull();
  });

  it('laat los als de klok terugspringt', () => {
    const { v, zet } = maak();
    zet(nestWeg(), T0);
    v.opTijd(T0 - MIN);
    expect(v.state(NEST)).toBeNull();
  });
});

describe('de dienst bij een uitval', () => {
  let map: string;
  beforeEach(async () => {
    map = await mkdtemp(join(tmpdir(), 'sunarc-vast-'));
    vi.useFakeTimers({ now: T0, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  });
  afterEach(async () => {
    vi.useRealTimers();
    await rm(map, { recursive: true, force: true });
  });

  async function dienst(logDir: string | null = null) {
    const client = new HaClient({ url: 'http://127.0.0.1:9', token: 't' });
    client.connect = () => {};
    const regels: string[] = [];
    const uit: string[] = [];
    const runner = new ShadowRunner({
      config,
      strategies: defaultStrategies(),
      client,
      tickSeconds: 30,
      debounceMs: 1_000,
      minIntervalSeconds: 5,
      ...(logDir ? { logDir } : {}),
      write: (r) => regels.push(r),
      now: () => Date.now(),
      onDecision: (s) => {
        for (const c of s.commands) if (c.kind === 'setAction' && c.action === 'off') uit.push(c.actuatorId);
      },
    });
    runner.start();
    client.emit('ready', alles(nest(18.4)), false);
    await vi.advanceTimersByTimeAsync(20 * MIN);
    uit.length = 0;
    return { client, uit, log: () => regels.join('\n'), stop: () => runner.stop(), nu: () => runner.latest!, besluit: () => runner.latest!.explanation };
  }

  it('merkt niets van een uitval van vier, acht of zestien seconden', async () => {
    const d = await dienst();
    for (const s of [4, 8, 16]) {
      d.client.emit('stateChanged', nestWeg(Date.now()));
      await vi.advanceTimersByTimeAsync(s * 1000);
      d.client.emit('stateChanged', nest(18.4));
      await vi.advanceTimersByTimeAsync(5 * MIN);
    }
    expect(d.uit).toEqual([]);
    expect(d.besluit().failsafe).toEqual({ active: false, unreliable: [] });
    expect(d.log().match(/even geen meting van climate\.beneden/g)?.length).toBeGreaterThan(0);
    d.stop();
  });

  it('raakt na tien minuten alleen de woonkamer, en laat de thermostaat staan', async () => {
    const d = await dienst();
    d.client.emit('stateChanged', nestWeg(Date.now()));
    await vi.advanceTimersByTimeAsync(9 * MIN);
    expect(d.besluit().failsafe.unreliable).toEqual([]);
    expect(d.besluit().perZone.find((z) => z.zoneId === 'woonkamer')?.temperatureC).toBe(18.4);
    await vi.advanceTimersByTimeAsync(2 * MIN);
    expect(d.besluit().failsafe).toEqual({ active: false, unreliable: [NEST], zones: ['woonkamer'] });
    await vi.advanceTimersByTimeAsync(20 * MIN);
    expect(d.uit.filter((id) => id !== 'ac-woonkamer' && id !== 'ac-zolder')).toEqual([]);
    d.client.emit('stateChanged', nest(18.2));
    await vi.advanceTimersByTimeAsync(1 * MIN);
    expect(d.besluit().failsafe).toEqual({ active: false, unreliable: [] });
    d.stop();
  });

  it('wacht niet bij de slimme meter: dan geldt het meteen, voor het hele huis', async () => {
    const d = await dienst();
    d.client.emit('stateChanged', stand(METER, 'unavailable', {}, Date.now()));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(d.besluit().failsafe).toEqual({ active: true, unreliable: [METER] });
    d.stop();
  });

  it('schrijft in het logboek de echte stand, met erbij wat er vastgehouden werd', async () => {
    const d = await dienst(map);
    d.client.emit('stateChanged', nestWeg(Date.now()));
    await vi.advanceTimersByTimeAsync(2 * MIN);
    d.stop();
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 200));
    const bestand = (await readdir(map)).find((f) => f.startsWith('decisions-') && f.endsWith('.ndjson'))!;
    const records = (await readFile(join(map, bestand), 'utf-8')).trim().split('\n').map((r) => JSON.parse(r) as { obs: Record<string, unknown>; vast?: string[] });
    const laatste = records.at(-1)!;
    expect(laatste.vast).toEqual([NEST]);
    expect(records[0]!.vast).toBeUndefined();
    expect(laatste.obs['nest']).not.toEqual(records[0]!.obs['nest']);
  });
});
