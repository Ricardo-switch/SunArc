/**
 * Een meting die wegvalt, raakt alleen haar eigen kamer (besluit 446).
 */

import { describe, expect, it } from 'vitest';

import { decide, defaultStrategies } from '../src/index.js';
import type { Action, SiteConfig } from '../src/core/model.js';
import type { ActuatorState, SystemState } from '../src/core/state.js';
import { unavailable, value } from '../src/core/state.js';
import { exampleSite } from './site.js';

/** Een winterdag om 13:00. */
const NU = Date.UTC(2026, 11, 14, 12, 0, 0);
const METER = 'sensor.p1_meter_power';

const apparaat = (action: Action, setpointC: number | null = null, producing = false): ActuatorState => ({
  action: value(action, NU),
  setpointC: setpointC == null ? unavailable<number>() : value(setpointC, NU),
  powerW: value(0, NU),
  lastChangeMs: NU - 60 * 60_000,
  producing: value(producing, NU),
  producingSinceMs: producing ? NU - 60 * 60_000 : null,
});

interface Huis {
  weg?: readonly string[];
  woonkamerC?: number | null;
  zolderC?: number | null;
  modus?: 'handmatig' | null;
  apparaten?: Record<string, ActuatorState>;
}
function huis(o: Huis = {}): SystemState {
  const c = (v: number | null) => (v == null ? unavailable<number>() : value(v, NU));
  return {
    nowMs: NU,
    modeOverride: o.modus ?? null,
    outdoorTemperatureC: value(2, NU),
    solarProductionW: value(0, NU),
    occupancy: { ricardo: value(true, NU) },
    zones: {
      woonkamer: { temperatureC: c(o.woonkamerC === undefined ? 19 : o.woonkamerC) },
      badkamer: { temperatureC: c(16) },
      zolder: { temperatureC: c(o.zolderC === undefined ? 16 : o.zolderC) },
    },
    actuators: {
      nest: apparaat('heat', 20, true),
      badkamer: apparaat('heat', 18),
      'ac-woonkamer': apparaat('heat', 21),
      'ac-zolder': apparaat('heat', 20),
      ...o.apparaten,
    },
    power: { gridPowerW: value(500, NU) },
    timers: { stabilisation: { endsAtMs: null }, manualOverride: { endsAtMs: null } },
    lights: {},
    sunAboveHorizon: value(true, NU),
    inputHealth: Object.fromEntries(exampleSite.criticalInputs.map((r) => [r.id, !(o.weg ?? []).includes(r.id)])),
  };
}
const besluit = (s: SystemState, config: SiteConfig = exampleSite) => decide({ config, state: s, strategies: defaultStrategies() });
const uit = (s: SystemState, config?: SiteConfig) =>
  besluit(s, config)
    .commands.flatMap((c) => (c.kind === 'setAction' && c.action === 'off' ? [c.actuatorId] : []))
    .sort();

describe('een meting van één kamer (besluit 446)', () => {
  it('gaat niets uit zolang alles te lezen is', () => {
    expect(uit(huis())).toEqual([]);
    expect(besluit(huis()).explanation.failsafe).toEqual({ active: false, unreliable: [] });
  });

  it('valt de thermostaat van de woonkamer weg, dan gaat alleen de airco daar uit', () => {
    const s = huis({ weg: ['climate.beneden'], woonkamerC: null });
    expect(uit(s)).toEqual(['ac-woonkamer']);
    expect(besluit(s).explanation.failsafe).toEqual({ active: false, unreliable: ['climate.beneden'], zones: ['woonkamer'] });
  });

  it('valt de meter van de zolder weg, dan gaat alleen de airco daar uit', () => {
    expect(uit(huis({ weg: ['sensor.hue_motion_sensor_zolder_temperatuur'], zolderC: null }))).toEqual(['ac-zolder']);
  });

  it('blijft de hoofdverwarming op temperatuur houden als alleen de airco van die kamer weg is', () => {
    const koud = huis({ weg: ['climate.air_conditioning_woonkamer'], apparaten: { nest: apparaat('off') } });
    expect(besluit(koud).commands).toContainEqual({ kind: 'setAction', actuatorId: 'nest', action: 'heat' });
    // En hij stopt ook gewoon als het er warm genoeg is.
    expect(uit(huis({ weg: ['climate.air_conditioning_woonkamer'], woonkamerC: 23 }))).toContain('nest');
  });

  it('krijgt de thermostaat geen opdracht zolang de kamer geen temperatuur heeft', () => {
    const c = besluit(huis({ weg: ['climate.beneden'], woonkamerC: null })).commands;
    expect(c.filter((x) => 'actuatorId' in x && x.actuatorId === 'nest')).toEqual([]);
  });

  it('kent een kamer die uit meer meters het gemiddelde neemt', () => {
    const config: SiteConfig = {
      ...exampleSite,
      zones: exampleSite.zones.map((z) => (z.id === 'zolder' ? { ...z, temperatures: [z.temperature, { adapter: 'homeassistant', id: 'sensor.tweede' }] } : z)),
      criticalInputs: [{ adapter: 'homeassistant', id: 'sensor.tweede' }],
    };
    expect(besluit(huis(), config).explanation.failsafe.zones).toEqual(['zolder']);
  });

  it('zet in handmatig alleen de airco van die kamer uit', () => {
    const s = huis({ weg: ['climate.beneden'], woonkamerC: null, modus: 'handmatig' });
    expect(besluit(s).commands).toEqual([{ kind: 'setAction', actuatorId: 'ac-woonkamer', action: 'off' }]);
  });
});

describe('een meting van het hele huis (besluiten 7 en 446)', () => {
  it('zet alle airco\'s uit en laat de hoofdverwarming die nodig is aan', () => {
    const s = huis({ weg: [METER] });
    expect(uit(s)).toEqual(['ac-woonkamer', 'ac-zolder']);
    expect(besluit(s).commands.filter((c) => 'actuatorId' in c && ['nest', 'badkamer'].includes(c.actuatorId))).toEqual([]);
    expect(besluit(s).explanation.failsafe.active).toBe(true);
  });

  /** Ook geen stroom per fase en geen netvermogen: de slimme meter is helemaal weg. */
  const zonderMeter = (o: Huis): SystemState => ({ ...huis({ ...o, weg: [METER] }), power: { gridPowerW: unavailable<number>() } });

  it('regelt de hoofdverwarming door: aan als het koud is, uit als het warm genoeg is', () => {
    expect(besluit(zonderMeter({ woonkamerC: 18, apparaten: { nest: apparaat('off') } })).commands).toContainEqual({ kind: 'setAction', actuatorId: 'nest', action: 'heat' });
    expect(uit(zonderMeter({ woonkamerC: 23 }))).toContain('nest');
  });

  it('blijft van de hoofdverwarming af als ook de temperatuur mist', () => {
    const c = besluit(zonderMeter({ woonkamerC: null })).commands;
    expect(c.filter((x) => 'actuatorId' in x && x.actuatorId === 'nest')).toEqual([]);
  });

  it('start geen hoofdverwarming die wel stroom vraagt zolang de stroom niet te meten is (besluit 78)', () => {
    const elektrisch: SiteConfig = { ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === 'nest' ? { ...a, power: { ...a.power, estimatedW: 2000 } } : a)) };
    const d = besluit(zonderMeter({ woonkamerC: 18, apparaten: { nest: apparaat('off') } }), elektrisch);
    expect(d.commands.filter((x) => 'actuatorId' in x && x.actuatorId === 'nest' && x.kind === 'setAction')).toEqual([]);
    expect(d.rejected.some((r) => r.intent.actuatorId === 'nest' && r.blockedBy === 'insufficient_current_budget')).toBe(true);
  });
});
