/**
 * Geen besluit zolang Home Assistant nog opstart (besluit 18, aangevuld).
 *
 * Na een herstart had Home Assistant nog maar een paar van zijn entiteiten. De
 * schaduw besloot toen al: de modus viel terug op afwezig, en hij wilde een
 * airco uitzetten. De verbinding is hier nagebootst; de klok staat in de hand.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HaClient, type HaEntityState } from '../src/adapters/homeassistant/client.js';
import { ShadowRunner } from '../src/adapters/homeassistant/shadow.js';
import { defaultStrategies } from '../src/index.js';
import { exampleSite } from './site.js';

const T0 = Date.parse('2026-11-30T13:00:00Z');
const MIN = 60_000;

const stand = (id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState => ({
  entity_id: id,
  state,
  attributes,
  last_changed: new Date(T0 - MIN).toISOString(),
  last_updated: new Date(T0 - MIN).toISOString(),
});
const nest = (temperature: number) => stand('climate.beneden', 'heat', { temperature, current_temperature: 20.3, hvac_action: 'idle' });

const ALLES: readonly HaEntityState[] = [
  stand('sensor.p1_meter_power', '600'),
  stand('sensor.beneden_temperatuur', '20.3'),
  stand('sensor.badkamer_huidige_temperatuur', '18.5'),
  stand('sensor.hue_motion_sensor_zolder_temperatuur', '17.1'),
  nest(20),
  stand('climate.thermostaat_badkamer', 'off', { temperature: 18 }),
  stand('climate.air_conditioning_woonkamer', 'off'),
  stand('climate.air_conditioning_zolder', 'off'),
  stand('sensor.air_conditioning_woonkamer_energy_current', '0'),
  stand('sensor.air_conditioning_zolder_energy_current', '0'),
  stand('person.ricardo_cornelissen', 'home'),
  stand('sun.sun', 'above_horizon'),
];
/** Wat er is als Home Assistant net antwoordt. */
const BEGIN: readonly HaEntityState[] = [stand('sun.sun', 'above_horizon')];

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
});
afterEach(() => {
  vi.useRealTimers();
});

function dienst(opties: { minIntervalSeconds?: number } = {}) {
  const client = new HaClient({ url: 'http://127.0.0.1:9', token: 't' });
  client.connect = () => {};
  const regels: string[] = [];
  const vast: number[] = [];
  const runner = new ShadowRunner({
    config: exampleSite,
    strategies: defaultStrategies(),
    client,
    tickSeconds: 30,
    debounceMs: 1_000,
    minIntervalSeconds: opties.minIntervalSeconds ?? 15,
    watchdogMinutes: 10,
    watchdogCheckMs: 10_000,
    onStall: (minuten) => vast.push(minuten),
    write: (regel) => regels.push(regel),
    now: () => Date.now(),
  });
  runner.start();
  return {
    client,
    vast,
    log: () => regels.join('\n'),
    stop: () => runner.stop(),
    /** Wanneer het laatste besluit viel, in seconden na het begin. */
    laatste: () => (runner.latest ? Math.round((runner.latest.atMs - T0) / 1000) : null),
    besluit: () => runner.latest!.explanation,
  };
}

describe('geen besluit zolang Home Assistant nog opstart (besluit 18)', () => {
  it('wacht tot hij klaar is, en besluit dan meteen op alle standen', async () => {
    const d = dienst();
    d.client.emit('ready', [...ALLES], false);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(0);

    d.client.emit('disconnected', 'socket gesloten');
    await vi.advanceTimersByTimeAsync(20_000);
    d.client.emit('ready', [...BEGIN], true);
    // De apparaten komen één voor één, en de hartslag loopt door.
    for (const s of ALLES.slice(0, 5)) {
      d.client.emit('stateChanged', s);
      await vi.advanceTimersByTimeAsync(15_000);
    }
    expect(d.laatste()).toBe(0);
    expect(d.log()).toContain('Home Assistant start nog');

    d.client.emit('gestart', [...ALLES]);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(95);
    expect(d.besluit().failsafe.active).toBe(false);
    expect(d.besluit().perZone.every((z) => z.temperatureC != null)).toBe(true);
    expect(d.log()).not.toContain('FAILSAFE');
    // Daarna gaat alles gewoon door.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(d.laatste()).toBeGreaterThan(95);
    d.stop();
  });

  it('besluit meteen bij een Home Assistant die al draait', async () => {
    const d = dienst();
    await vi.advanceTimersByTimeAsync(7_000);
    d.client.emit('ready', [...ALLES], false);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(7);
    d.stop();
  });

  it('laat een besluit dat nog klaarstond niet tussendoor komen', async () => {
    const d = dienst({ minIntervalSeconds: 60 });
    d.client.emit('ready', [...ALLES], false);
    await vi.advanceTimersByTimeAsync(5_000);
    // Een wijziging: het besluit moet wachten op de ondergrens van een minuut.
    d.client.emit('stateChanged', stand('sensor.beneden_temperatuur', '19.1'));
    await vi.advanceTimersByTimeAsync(2_000);
    // Nog een, die nog op zijn rust wacht.
    d.client.emit('stateChanged', stand('sensor.beneden_temperatuur', '19.0'));
    d.client.emit('disconnected', 'socket gesloten');
    await vi.advanceTimersByTimeAsync(3_000);
    d.client.emit('ready', [...BEGIN], true);
    await vi.advanceTimersByTimeAsync(2 * MIN);
    expect(d.laatste()).toBe(0);
    d.client.emit('gestart', [...ALLES]);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(130);
    d.stop();
  });

  it('wacht hooguit vijf minuten, en besluit opnieuw als hij daarna toch klaar is', async () => {
    const d = dienst();
    d.client.emit('ready', [...BEGIN], true);
    await vi.advanceTimersByTimeAsync(5 * MIN - 1_000);
    expect(d.laatste()).toBeNull();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(d.laatste()).toBe(300);
    expect(d.besluit().failsafe.active).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);
    d.client.emit('gestart', [...ALLES]);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(305);
    expect(d.besluit().failsafe.active).toBe(false);
    d.stop();
  });

  it('besluit eerder als de bewaking anders de dienst opnieuw start', async () => {
    const d = dienst();
    d.client.emit('ready', [...ALLES], false);
    await vi.advanceTimersByTimeAsync(0);
    d.client.emit('disconnected', 'socket gesloten');
    // Home Assistant is zeven minuten weg, en start dan nog.
    await vi.advanceTimersByTimeAsync(7 * MIN);
    d.client.emit('ready', [...BEGIN], true);
    await vi.advanceTimersByTimeAsync(59_000);
    expect(d.laatste()).toBe(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(d.laatste()).toBe(8 * 60);
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(d.vast).toEqual([]);
    d.stop();
  });

  it('stopt met wachten als de verbinding weer weg is, en begint dan opnieuw', async () => {
    const d = dienst();
    d.client.emit('ready', [...BEGIN], true);
    await vi.advanceTimersByTimeAsync(4 * MIN);
    d.client.emit('disconnected', 'socket gesloten');
    await vi.advanceTimersByTimeAsync(2 * MIN);
    expect(d.laatste()).toBeNull();
    d.client.emit('ready', [...BEGIN], true);
    await vi.advanceTimersByTimeAsync(4 * MIN);
    expect(d.laatste()).toBeNull();
    d.client.emit('gestart', [...ALLES]);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.laatste()).toBe(600);
    d.stop();
  });

  it('ziet een stand die tijdens het opstarten verandert niet als zelf bijstellen (besluit 355)', async () => {
    const d = dienst();
    d.client.emit('ready', [...ALLES], false);
    await vi.advanceTimersByTimeAsync(MIN);
    d.client.emit('disconnected', 'socket gesloten');
    d.client.emit('ready', [nest(20), ...BEGIN], true);
    await vi.advanceTimersByTimeAsync(5_000);
    d.client.emit('stateChanged', nest(21.5));
    await vi.advanceTimersByTimeAsync(5_000);
    d.client.emit('gestart', ALLES.map((s) => (s.entity_id === 'climate.beneden' ? nest(22) : s)));
    await vi.advanceTimersByTimeAsync(MIN);
    expect(d.log()).not.toContain('zelf bijgesteld');
    // Daarna telt het weer wel.
    d.client.emit('stateChanged', nest(19));
    await vi.advanceTimersByTimeAsync(0);
    expect(d.log()).toContain('zelf bijgesteld');
    d.stop();
  });
});
