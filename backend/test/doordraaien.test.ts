import { describe, expect, it } from 'vitest';
import {
  DOORDRAAI_GELEERD_MAX_C,
  LEER_ELKE_MS,
  LEER_GENOEG,
  geleerdVerschil,
  isAirco,
  leerVerschil,
  verwarmStand,
  type AircoVerschil,
} from '../src/core/doordraaien.js';
import type { ActuatorState, SystemState } from '../src/core/state.js';
import { AircoVerschillen, metAircoVerschil } from '../src/adapters/airco-verschil.js';

const NOW = 1_800_000_000_000;
const ok = <T>(v: T) => ({ ok: true as const, value: v, atMs: NOW });
const airco = { capabilities: { canHeat: true, canCool: true, setpointRange: [16, 30] as [number, number] } };
const nest = { capabilities: { canHeat: true, canCool: false, setpointRange: [9, 32] as [number, number] } };
const stand = (action: 'heat' | 'off', setpointC: number | null, eigenC: number | null): ActuatorState =>
  ({
    action: ok(action),
    setpointC: setpointC == null ? { ok: false, reason: 'missing' } : ok(setpointC),
    ...(eigenC == null ? {} : { ownTemperatureC: ok(eigenC) }),
  }) as unknown as ActuatorState;

describe('doordraaien (besluit 358)', () => {
  it('alleen een airco: een thermostaat als de Nest krijgt het doel', () => {
    expect(isAirco(airco)).toBe(true);
    expect(isAirco(nest)).toBe(false);
    expect(verwarmStand({ actuator: nest, state: stand('heat', 20, 23), geleerdC: 3.5, doelC: 20, kamerC: 19.2 })).toBe(20);
  });

  it('zoals op 28 november: de woonkamer-airco meet 3,5 hoger dan de Nest', () => {
    // Nog niet geleerd: het verschil van nu, hooguit twee graden.
    expect(verwarmStand({ actuator: airco, state: stand('heat', null, 23.5), geleerdC: undefined, doelC: 20, kamerC: 19.2 })).toBe(22);
    // Geleerd: het hele verschil.
    expect(verwarmStand({ actuator: airco, state: stand('heat', null, 23.5), geleerdC: 3.6, doelC: 20, kamerC: 19.2 })).toBe(23.5);
    // Op het doel: terug naar het doel.
    expect(verwarmStand({ actuator: airco, state: stand('heat', 23.5, 24), geleerdC: 3.6, doelC: 20, kamerC: 20.2 })).toBe(20);
  });

  it(`hooguit ${DOORDRAAI_GELEERD_MAX_C}° en nooit boven wat het apparaat kan`, () => {
    expect(verwarmStand({ actuator: airco, state: stand('off', null, null), geleerdC: 9, doelC: 20, kamerC: 18 })).toBe(25);
    const krap = { capabilities: { ...airco.capabilities, setpointRange: [16, 24] as [number, number] } };
    expect(verwarmStand({ actuator: krap, state: stand('off', null, null), geleerdC: 9, doelC: 20, kamerC: 18 })).toBe(24);
  });

  it('leert een gemiddelde, één meting per vijf minuten, en telt na twee uur', () => {
    let v: AircoVerschil | undefined;
    v = leerVerschil(v, 4, NOW);
    v = leerVerschil(v, 2, NOW + 60_000); // te snel: telt niet
    expect(v?.n).toBe(1);
    v = leerVerschil(v, 3, NOW + LEER_ELKE_MS);
    expect(v?.verschilC).toBeCloseTo(3.5);
    expect(geleerdVerschil(v)).toBeUndefined();
    for (let i = 2; i < LEER_GENOEG; i++) v = leerVerschil(v, 3.5, NOW + (i + 1) * LEER_ELKE_MS);
    expect(v?.n).toBe(LEER_GENOEG);
    expect(geleerdVerschil(v)).toBeCloseTo(3.5);
  });

  it('een rare meting telt begrensd mee', () => {
    expect(leerVerschil(undefined, 40, NOW)?.verschilC).toBe(8);
    expect(leerVerschil(undefined, Number.NaN, NOW)).toBeUndefined();
  });
});

describe('leren uit wat de airco echt doet (besluit 358)', () => {
  const site = {
    actuators: [{ id: 'ac', ref: { id: 'climate.ac' }, capabilities: airco.capabilities }],
    zones: [{ id: 'kamer', actuatorIds: ['ac'], temperature: { id: 'sensor.kamer' } }],
  } as unknown as Parameters<AircoVerschillen['zie']>[0];
  const bron = (o: { stand?: string; sinds?: number; eigen?: number; actie?: string | null }) =>
    ({
      state: () => o.stand ?? 'heat',
      changedAt: () => o.sinds ?? NOW - 30 * 60_000,
      attrNumber: () => o.eigen ?? 23.5,
      hvacAction: () => (o.actie === undefined ? null : o.actie),
    }) as unknown as Parameters<AircoVerschillen['zie']>[1];
  const stand = { zones: { kamer: { temperatureC: ok(20) } } } as unknown as SystemState;

  it('meet pas na twintig minuten verwarmen, en niet als hij stilvalt', () => {
    const v = new AircoVerschillen();
    expect(v.zie(site, bron({ sinds: NOW - 10 * 60_000 }), stand, NOW)).toBe(false);
    expect(v.zie(site, bron({ stand: 'off' }), stand, NOW)).toBe(false);
    expect(v.zie(site, bron({ actie: 'idle' }), stand, NOW)).toBe(false);
    expect(v.zie(site, bron({}), stand, NOW)).toBe(true);
    expect(v.snapshot()['ac']?.verschilC).toBeCloseTo(3.5);
    expect(v.geleerd()).toEqual({});
  });

  it('geeft het verschil mee na twee uur, en het blijft bewaard', () => {
    const v = new AircoVerschillen();
    for (let i = 0; i < LEER_GENOEG; i++) v.zie(site, bron({}), stand, NOW + i * LEER_ELKE_MS);
    expect(v.geleerd()['ac']).toBeCloseTo(3.5);
    const terug = new AircoVerschillen();
    terug.restore(v.snapshot());
    expect(metAircoVerschil(stand, terug.geleerd()).aircoVerschilC?.['ac']).toBeCloseTo(3.5);
  });

  it('een kamer die met de airco zelf meet, leert niets', () => {
    const zelf = { ...site, zones: [{ id: 'kamer', actuatorIds: ['ac'], temperature: { id: 'climate.ac' } }] } as unknown as typeof site;
    expect(new AircoVerschillen().zie(zelf, bron({}), stand, NOW)).toBe(false);
  });
});
