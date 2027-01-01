/** Wat een airco vraagt en hoeveel hij ernaast meet (besluit 454): leren, bewaren en wat de regeling ermee doet. */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { verwarmStandC } from '../src/core/hoger.js';
import type { ActuatorState } from '../src/core/state.js';
import { AircoLeer, aircosNu, aircosView, controleerAirco, energieSensor, withAircos, type AircoGeleerd, type AircoNu } from '../src/web/airco-leer.js';
import type { Layout } from '../src/web/layout.js';
import { exampleSite } from './site.js';

const mappen: string[] = [];
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});
const T0 = Date.UTC(2027, 0, 1, 12);
const MIN = 60_000;
const nu = (o: Partial<AircoNu> = {}): AircoNu => ({ id: 'a', aan: true, verwarmt: true, eigenC: 27.5, kamerC: 20.4, w: null, kwh: null, ...o });
/** Een poos lang elke minuut een meting. */
async function loop(leer: AircoLeer, vanMin: number, minuten: number, wat: (m: number) => AircoNu): Promise<number> {
  let anders = 0;
  for (let m = 0; m <= minuten; m++) if (await leer.neem([wat(m)], T0 + (vanMin + m) * MIN)) anders++;
  return anders;
}

describe('leren wat een airco meestal vraagt', () => {
  it('uit een stroommeter, per kwartier', async () => {
    const leer = new AircoLeer(null);
    await loop(leer, 0, 60, () => nu({ w: 510 }));
    expect(leer.geleerd('a').w).toBeNull();
    await loop(leer, 61, 60, () => nu({ w: 510 }));
    expect(leer.geleerd('a').w).toBe(510);
  });

  it('uit een teller die alleen per kwart kWh telt', async () => {
    const leer = new AircoLeer(null);
    // 500 W is een kwart kWh per half uur.
    await loop(leer, 0, 300, (m) => nu({ kwh: 100 + Math.floor((m + 12) / 30) * 0.25 }));
    expect(leer.geleerd('a').w).toBe(500);
  });

  it('een stap over een pauze heen telt niet', async () => {
    const leer = new AircoLeer(null);
    for (let i = 0; i < 12; i++) {
      await loop(leer, i * 120, 20, () => nu({ kwh: 100 + i * 0.25 }));
      await loop(leer, i * 120 + 21, 90, () => nu({ aan: false, kwh: 100 + i * 0.25 }));
    }
    expect(leer.geleerd('a').w).toBeNull();
  });

  it('de regeling rekent pas met een ander getal als het echt anders is', async () => {
    const leer = new AircoLeer(null);
    await loop(leer, 0, 200, () => nu({ w: 500 }));
    expect(await loop(leer, 201, 1000, () => nu({ w: 530, eigenC: null }))).toBe(0);
    expect(leer.geleerd('a').w).toBe(500);
    await loop(leer, 1202, 1000, () => nu({ w: 800, eigenC: null }));
    expect(leer.geleerd('a').w).toBeGreaterThan(720);
  });
});

describe('leren hoeveel een airco ernaast meet', () => {
  it('pas na tien minuten verwarmen, in halve graden', async () => {
    const leer = new AircoLeer(null);
    await loop(leer, 0, 50, () => nu());
    expect(leer.geleerd('a').bijC).toBeNull();
    await loop(leer, 51, 30, () => nu());
    expect(leer.geleerd('a').bijC).toBe(7);
  });

  it('koelen telt niet, en meer dan acht graden wordt het nooit', async () => {
    const leer = new AircoLeer(null);
    await loop(leer, 0, 200, () => nu({ verwarmt: false }));
    expect(leer.geleerd('a').bijC).toBeNull();
    await loop(leer, 201, 200, () => nu({ eigenC: 35 }));
    expect(leer.geleerd('a').bijC).toBe(8);
  });

  it('krijgt de airco de meter in de kamer, dan vervalt wat hij leerde', async () => {
    const leer = new AircoLeer(null);
    await loop(leer, 0, 400, () => nu());
    expect(leer.geleerd('a').bijC).toBe(7);
    await loop(leer, 401, 90, () => nu({ eigenC: 20.5 }));
    expect(leer.geleerd('a').bijC ?? 0).toBe(0);
  });

  it('bewaart het voor na een herstart', async () => {
    const map = await mkdtemp(join(tmpdir(), 'airco-'));
    mappen.push(map);
    const leer = new AircoLeer(map);
    await loop(leer, 0, 200, () => nu({ w: 510 }));
    const terug = new AircoLeer(map);
    await terug.laad();
    expect(terug.geleerd('a')).toEqual({ w: 510, bijC: 7 });
  });
});

describe('de stand die een airco krijgt', () => {
  const airco = { capabilities: { canHeat: true, canCool: true, setpointRange: [16, 30] as const } };
  const s = (eigenC: number | null, o: { heat?: boolean; op?: number } = {}): ActuatorState =>
    ({
      action: { ok: true, value: o.heat ? 'heat' : 'off', atMs: T0 },
      setpointC: { ok: true, value: o.op ?? 20, atMs: T0 },
      ownTemperatureC: eigenC == null ? { ok: false, reason: 'unavailable' } : { ok: true, value: eigenC, atMs: T0 },
    }) as unknown as ActuatorState;

  it('hoger met wat geleerd of gekozen is', () => {
    expect(verwarmStandC({ ...airco, heatOffsetC: 7 }, s(27.5, { heat: true }), 20, 20.1)).toBe(27);
  });
  it('niet dubbel als hij al op de kamer regelt', () => {
    expect(verwarmStandC({ ...airco, heatOffsetC: 7 }, s(20.5), 20, 20.2)).toBe(20);
  });
  it('zakt niet heen en weer zolang hij verwarmt', () => {
    expect(verwarmStandC({ ...airco, heatOffsetC: 7 }, s(20.9, { heat: true, op: 27 }), 20, 20.1)).toBe(27);
    expect(verwarmStandC({ ...airco, heatOffsetC: 7 }, s(20.9), 20, 20.1)).toBe(20);
  });
  it('zolang niets geleerd is hooguit twee graden', () => {
    expect(verwarmStandC(airco, s(28), 20, 20)).toBe(22);
  });
  it('nooit boven wat de airco kan, en een thermostaat blijft op het doel', () => {
    expect(verwarmStandC({ ...airco, heatOffsetC: 8 }, s(30, { heat: true }), 24, 20)).toBe(30);
    expect(verwarmStandC({ capabilities: { ...airco.capabilities, canCool: false }, heatOffsetC: 8 }, s(30), 20, 18)).toBe(20);
  });
});

describe('over de configuratie', () => {
  const raw = (power: Record<string, unknown>) => ({ actuators: [{ id: 'a', name: 'Airco', ref: 'climate.a', capabilities: { canHeat: true, canCool: true }, power }, { id: 'cv', ref: 'climate.cv', capabilities: { canHeat: true, canCool: false }, power: {} }] });
  const layout = (airco?: object) => ({ apparaten: airco ? { 'climate.a': { kamer: 'w', zone: null, airco } } : {} }) as unknown as Layout;
  const leer = (w: number | null, bijC: number | null = null) => (): AircoGeleerd => ({ w, bijC });
  const uit = (p: Record<string, unknown>, k: object | undefined, g: () => AircoGeleerd) => (withAircos(raw(p), layout(k), g).raw['actuators'] as Record<string, unknown>[])[0]!;

  it('het hoogste voor de zekering, het gewone voor de zon', () => {
    expect(uit({}, { maxW: 3300 }, leer(510, 7))).toMatchObject({ power: { ratedW: 3300, estimatedW: 510 }, heatOffsetC: 7 });
    expect(uit({}, { maxW: 2000 }, leer(null))['power']).toEqual({ ratedW: 2000, estimatedW: 900 });
  });
  it('zonder hoogste vermogen telt het geleerde niet voor de zekering', () => {
    expect(uit({}, undefined, leer(510))['power']).toEqual({});
    expect(uit({ estimatedW: 1000 }, undefined, leer(510))['power']).toEqual({ estimatedW: 510, ratedW: 1000 });
  });
  it('wat de bewoner kiest, gaat voor wat geleerd is, ook nul', () => {
    expect(uit({}, { bijC: 0 }, leer(null, 7))['heatOffsetC']).toBe(0);
  });
  it('alleen redelijke getallen', () => {
    expect(controleerAirco({ maxW: 3300, bijC: 6.7 })).toEqual({ maxW: 3300, bijC: 6.5 });
    expect(controleerAirco({})).toBeNull();
    for (const fout of [{ maxW: 50 }, { maxW: 2.5 }, { bijC: 9 }, { bijC: -1 }, [], 'x']) expect(controleerAirco(fout)).toHaveProperty('fout');
  });
});

describe('uit Home Assistant', () => {
  const st = (id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState => ({ entity_id: id, state, attributes }) as unknown as HaEntityState;
  it('kiest de teller met het totaal, niet die van deze beurt', () => {
    const e = (entity_id: string, disabled_by: string | null = null) => ({ entity_id, device_id: 'd', disabled_by });
    const registers = { entities: [e('climate.a'), e('sensor.a_huidige_cyclus'), e('sensor.a_oud_totaal', 'user'), e('sensor.a_totaal')] } as never;
    const states = new Map(['sensor.a_huidige_cyclus', 'sensor.a_oud_totaal', 'sensor.a_totaal'].map((id) => [id, st(id, '1', { device_class: 'energy' })]));
    expect(energieSensor('climate.a', registers, states)).toBe('sensor.a_totaal');
  });
  it('het blad zegt wat er geldt, per airco van de regeling', () => {
    const config = exampleSite;
    const airco = config.actuators.find((a) => a.capabilities.canCool && a.capabilities.canHeat)!;
    const states = new Map([[airco.ref.id, st(airco.ref.id, 'heat', { hvac_action: 'heating', current_temperature: 27.5 })]]);
    const nodig = { config, registers: null, states, kamerC: () => 20.5 };
    expect(aircosNu(nodig).find((a) => a.id === airco.id)).toMatchObject({ aan: true, verwarmt: true, eigenC: 27.5, kamerC: 20.5 });
    const v = aircosView({ ...nodig, layout: null, leer: { geleerd: () => ({ w: null, bijC: 7 }) } }).find((a) => a.sleutel === airco.id)!;
    expect(v).toMatchObject({ kamersensor: false, bijC: 7, bijBron: 'geleerd', maxW: null });
    states.set(airco.ref.id, st(airco.ref.id, 'heat', { hvac_action: 'heating', current_temperature: 20.5 }));
    expect(aircosView({ ...nodig, layout: null, leer: { geleerd: () => ({ w: null, bijC: 7 }) } }).find((a) => a.sleutel === airco.id)!.kamersensor).toBe(true);
  });
});
