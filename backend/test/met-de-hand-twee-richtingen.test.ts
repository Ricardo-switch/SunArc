/**
 * Met de hand werkt in twee richtingen (besluit 367): een aanpassing aan het
 * apparaat is net zo goed met de hand als een tik in SunArc, en SunArc kan
 * elke vorm terugzetten naar automatisch.
 */

import { describe, expect, it } from 'vitest';

import { SchaduwIngrepen } from '../src/adapters/schaduw-ingrepen.js';
import { parseSavedState } from '../src/adapters/state-file.js';
import { exampleSite } from './site.js';

const at = (iso: string) => Date.parse(iso);
// Zaterdag 3 oktober 2026, 14:00 in Amsterdam; de nacht begint om 22:00 (20:00 UTC).
const T0 = at('2026-10-03T12:00:00Z');
const NACHT = at('2026-10-03T20:00:00Z');
const MIN = 60_000;

const heat = (c: number) => ({ action: 'heat' as const, setpointC: c });
const cool = (c: number) => ({ action: 'cool' as const, setpointC: c });
const off = { action: 'off' as const, setpointC: null };

function nieuw(): SchaduwIngrepen {
  return new SchaduwIngrepen(() => exampleSite);
}

describe('met de hand in twee richtingen (besluit 367)', () => {
  it('terug op wat SunArc zou kiezen is weer automatisch, ook als de oude regeling hem terugzet', () => {
    // Een badkamer van 18 naar 20 in een andere app, en later door de oude regeling terug op 18.
    const i = nieuw();
    i.automatisch('badkamer', { stand: heat(18), warmC: 18 });
    i.zie('badkamer', heat(18), T0);
    expect(i.zie('badkamer', heat(20), T0 + MIN)?.soort).toBe('begint');
    i.opdracht('badkamer', T0 + 60 * MIN);
    expect(i.zie('badkamer', heat(18), T0 + 60 * MIN + 3_000)).toEqual({ soort: 'automatisch' });
    expect(i.overrides(T0 + 61 * MIN)).toEqual({});
  });

  it('de bewoner zet hem zelf terug op het doel van SunArc: weer automatisch', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: off, warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(21), T0 + MIN);
    expect(i.zie('nest', heat(20), T0 + 10 * MIN)).toEqual({ soort: 'automatisch' });
    expect(i.ingreep('nest', T0 + 11 * MIN)).toBeNull();
  });

  it('meteen op wat SunArc zou kiezen is geen met de hand', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(19), T0);
    expect(i.zie('nest', heat(20), T0 + MIN)).toBeNull();
    expect(i.overrides(T0 + MIN)).toEqual({});
  });

  it('hoger gezet: tot het doel er is, uiterlijk het volgende dagdeel', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    const u = i.zie('nest', heat(21), T0 + MIN);
    expect(u).toEqual({ soort: 'begint', ingreep: { sinceMs: T0 + MIN, untilMs: NACHT, stand: heat(21), was: heat(20), tot: 'doel' } });
    expect(i.opBesluit(T0 + 5 * MIN, () => 20.6)).toEqual([]);
    expect(i.opBesluit(T0 + 30 * MIN, () => 21)).toEqual([{ id: 'nest', soort: 'doel' }]);
    expect(i.overrides(T0 + 31 * MIN)).toEqual({});
  });

  it('hoger gezet en het doel komt niet: op het volgende dagdeel voorbij', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(23), T0 + MIN);
    expect(i.opBesluit(NACHT - MIN, () => 21)).toEqual([]);
    expect(i.overrides(NACHT)).toEqual({});
  });

  it('lager gezet: tot het volgende dagdeel, ook als het in de kamer al zo koud is', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    expect(i.zie('nest', heat(18), T0 + MIN)).toMatchObject({ soort: 'begint', ingreep: { tot: 'dagdeel', untilMs: NACHT } });
    expect(i.opBesluit(T0 + 10 * MIN, () => 17)).toEqual([]);
    expect(i.ingreep('nest', T0 + 10 * MIN)?.tot).toBe('dagdeel');
  });

  it('een airco die SunArc uit zou laten, zelf aangezet: tot het doel', () => {
    const i = nieuw();
    i.automatisch('airco', { stand: off });
    i.zie('airco', off, T0);
    expect(i.zie('airco', heat(22), T0 + MIN)).toMatchObject({ ingreep: { tot: 'doel', was: off } });
  });

  it('weet SunArc niet wat hij zou kiezen, dan telt de stand van daarvoor', () => {
    const i = nieuw();
    i.zie('nest', heat(20), T0);
    expect(i.zie('nest', heat(21), T0 + MIN)).toMatchObject({ ingreep: { tot: 'doel' } });
    const j = nieuw();
    j.zie('nest', heat(20), T0);
    expect(j.zie('nest', heat(19), T0 + MIN)).toMatchObject({ ingreep: { tot: 'dagdeel' } });
  });

  it('koelen: lager gezet is tot het doel', () => {
    const i = nieuw();
    i.automatisch('airco', { stand: off, koelC: 25 });
    i.zie('airco', off, T0);
    expect(i.zie('airco', cool(22), T0 + MIN)).toMatchObject({ ingreep: { tot: 'doel' } });
    expect(i.opBesluit(T0 + 20 * MIN, () => 22)).toEqual([{ id: 'airco', soort: 'doel' }]);
  });

  it('wordt wat SunArc kiest later gelijk aan de stand van het apparaat, dan is het weer automatisch', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(18), T0 + MIN);
    i.automatisch('nest', { stand: heat(18), warmC: 18 });
    expect(i.opBesluit(T0 + 2 * MIN, () => 19)).toEqual([{ id: 'nest', soort: 'automatisch' }]);
    expect(i.overrides(T0 + 3 * MIN)).toEqual({});
  });

  it('nog een keer bijgesteld: onthoudt wanneer, en gaat mee over een herstart', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(21), T0 + MIN);
    expect(i.ingreep('nest', T0 + 2 * MIN)?.gezetMs).toBeUndefined();
    expect(i.zie('nest', heat(21.5), T0 + 40 * MIN)).toMatchObject({ soort: 'bijgesteld', ingreep: { sinceMs: T0 + MIN, gezetMs: T0 + 40 * MIN, was: heat(20) } });
    const basis = { version: 1, savedAtMs: T0, mode: null, timers: { stabilisation: { endsAtMs: null }, manualOverride: { endsAtMs: null } }, actuators: {} };
    const terug = parseSavedState(JSON.stringify({ ...basis, ingrepen: i.snapshot() }));
    if (typeof terug === 'string') throw new Error(terug);
    expect(terug.ingrepen?.['nest']?.gezetMs).toBe(T0 + 40 * MIN);
  });

  it('terug naar automatisch vanuit SunArc', () => {
    const i = nieuw();
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(21), T0 + MIN);
    expect(i.geefTerug('nest')).toBe(true);
    expect(i.overrides(T0 + 2 * MIN)).toEqual({});
    expect(i.geefTerug('nest')).toBe(false);
  });

  it('uit blijft uit: zelf uitzetten beëindigt de ingreep, ook als SunArc hem aan zou houden', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(21), T0 + MIN);
    expect(i.zie('nest', off, T0 + 5 * MIN)).toEqual({ soort: 'uitgezet' });
    expect(i.overrides(T0 + 6 * MIN)).toEqual({});
  });

  it('hoe hij eindigt en wat er was, gaan mee over een herstart', () => {
    const i = nieuw();
    i.automatisch('nest', { stand: heat(20), warmC: 20 });
    i.zie('nest', heat(20), T0);
    i.zie('nest', heat(21), T0 + MIN);
    const basis = { version: 1, savedAtMs: T0, mode: null, timers: { stabilisation: { endsAtMs: null }, manualOverride: { endsAtMs: null } }, actuators: {} };
    const terug = parseSavedState(JSON.stringify({ ...basis, ingrepen: i.snapshot() }));
    if (typeof terug === 'string') throw new Error(terug);
    expect(terug.ingrepen?.['nest']).toEqual({ sinceMs: T0 + MIN, untilMs: NACHT, stand: heat(21), was: heat(20), tot: 'doel' });
  });
});
