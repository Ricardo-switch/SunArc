/**
 * Witgoed in het huis, ook als het niet op zon staat (30 november 2026): zo kan
 * een nieuwe wasmachine een kamer krijgen of verborgen worden, net als een
 * slimme stekker (besluit 318).
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { draaitProgramma } from '../src/core/deferrable.js';
import { buildHouse, knownForLayout, proposeLayout } from '../src/web/house.js';
import type { HuisWitgoed } from '../src/web/house-types.js';
import type { Layout } from '../src/web/layout.js';
import { witgoedInHuis } from '../src/web/witgoed-huis.js';
import { registers, snapshot, states } from './house-fixture.js';
import { exampleSite } from './site.js';

const was = (o: Partial<HuisWitgoed> = {}): HuisWitgoed => ({ id: 'wasmachine', naam: 'Wasmachine', remoteStart: 'binary_sensor.was_start', apparaat: 'd-was', gebied: null, draait: null, ...o });
const bouw = (witgoed: readonly HuisWitgoed[], layout: Layout | null = null) =>
  buildHouse(exampleSite, registers, states, snapshot, layout, undefined, undefined, null, undefined, 'nl', [], [], undefined, witgoed);
const inKamers = (huis: ReturnType<typeof bouw>, id: string) => huis.etages.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten.filter((a) => a.id === id).map((a) => ({ kamer: r.naam, ...a }))));
const basis = proposeLayout(exampleSite, registers, states);

describe('witgoed dat niet op zon staat, in het huis', () => {
  it('heeft zonder gebied nog geen kamer, en staat met een gebied in die kamer', () => {
    expect(bouw([was()]).zonderRuimte.find((d) => d.id === 'wasmachine')).toMatchObject({ naam: 'Wasmachine', soort: 'apparaat' });
    const huis = bouw([was({ gebied: 'hal' })]);
    expect(inKamers(huis, 'wasmachine')).toMatchObject([{ kamer: 'Hal', witgoed: true, nietOpZon: true }]);
    expect(huis.zonderRuimte.some((d) => d.id === 'wasmachine')).toBe(false);
  });

  it('krijgt de kamer die de bewoner kiest, en staat nergens als hij het verbergt', () => {
    const hal = basis.kamers.find((k) => k.naam === 'Hal')!;
    const gekozen = bouw([was()], { ...basis, apparaten: { ...basis.apparaten, wasmachine: { kamer: hal.id, zone: null } } });
    expect(inKamers(gekozen, 'wasmachine').map((a) => a.kamer)).toEqual(['Hal']);
    const verborgen = bouw([was({ gebied: 'hal' })], { ...basis, verborgen: [...(basis.verborgen ?? []), 'wasmachine'] });
    expect(inKamers(verborgen, 'wasmachine')).toEqual([]);
    expect(verborgen.verborgen.map((d) => d.id)).toContain('wasmachine');
  });

  it('zegt of het draait, ook zonder op zon', () => {
    const stand = (draait: boolean | null) => inKamers(bouw([was({ gebied: 'hal', draait })]), 'wasmachine')[0]!;
    expect(stand(true)).toMatchObject({ aan: true, standCode: 'draait' });
    expect(stand(false)).toMatchObject({ aan: false, standCode: 'uit' });
    expect(stand(null)).toMatchObject({ aan: false, standCode: 'meldt-niets' });
    for (const op of ['BSH.Common.EnumType.OperationState.Run', 'Loopt', 'running', 'in_use']) expect(draaitProgramma(op)).toBe(true);
    for (const op of ['ready', 'Klaar', 'inactive']) expect(draaitProgramma(op)).toBe(false);
    for (const op of ['unavailable', 'unknown', '', null, undefined]) expect(draaitProgramma(op)).toBeNull();
  });

  it('staat er niet nog eens als het al op zon staat: zelfde id, zelfde sensor of hetzelfde apparaat', () => {
    const d = exampleSite.deferrables![0]!;
    const metSensor = { ...registers, entities: [...registers.entities, { entity_id: d.remoteStart.id, device_id: 'd-droger' }] };
    const huis = buildHouse(exampleSite, metSensor, states, snapshot, null, undefined, undefined, null, undefined, 'nl', [], [], undefined, [
      was({ id: d.id }),
      was({ id: 'anders-1', remoteStart: d.remoteStart.id, apparaat: null }),
      was({ id: 'anders-2', remoteStart: 'binary_sensor.tweede', apparaat: 'd-droger' }),
    ]);
    const ids = [...huis.zonderRuimte.map((x) => x.id), ...huis.etages.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten.map((a) => a.id)))];
    expect(ids.filter((id) => id === d.id)).toHaveLength(1);
    expect(ids).not.toContain('anders-1');
    expect(ids).not.toContain('anders-2');
  });

  it('is bekend bij het bewaren van de indeling, anders ging de kamer stil verloren', () => {
    expect(knownForLayout(exampleSite, registers, states).deviceIds.has('wasmachine')).toBe(false);
    expect(knownForLayout(exampleSite, registers, states, ['wasmachine']).deviceIds.has('wasmachine')).toBe(true);
  });

  it('komt uit wat SunArc vond, met het gebied van de entiteit of anders van het apparaat, en zijn stand', () => {
    const staat = (entity_id: string, state: string): [string, HaEntityState] => [entity_id, { entity_id, state, attributes: {}, last_changed: '', last_updated: '' }];
    const gevonden = [
      { id: 'wasmachine', naam: 'Was', soort: 'wasmachine' as const, remoteStart: 'binary_sensor.was_start', operationState: 'sensor.was_status', estimatedW: 2000 },
      { id: 'droger', naam: 'Droger', soort: 'droger' as const, remoteStart: 'binary_sensor.droger_start', estimatedW: 700 },
      { id: 'oven', naam: 'Oven', soort: 'apparaat' as const, remoteStart: 'binary_sensor.oven_start', estimatedW: 1000 },
    ];
    const entities = [
      { entity_id: 'binary_sensor.was_start', device_id: 'd-was', area_id: 'hal' },
      { entity_id: 'binary_sensor.droger_start', device_id: 'd-droger', area_id: null },
    ];
    const devices = [{ id: 'd-was', area_id: 'berging' }, { id: 'd-droger', area_id: 'berging' }];
    expect(witgoedInHuis(gevonden, new Map([staat('sensor.was_status', 'Run')]), entities, devices)).toEqual([
      { id: 'wasmachine', naam: 'Was', remoteStart: 'binary_sensor.was_start', apparaat: 'd-was', gebied: 'hal', draait: true },
      { id: 'droger', naam: 'Droger', remoteStart: 'binary_sensor.droger_start', apparaat: 'd-droger', gebied: 'berging', draait: null },
    ]);
  });
});
