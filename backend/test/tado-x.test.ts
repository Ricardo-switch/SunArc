/**
 * Tado X (aanvulling besluit 126 en 377): de integratie geeft per kamer één
 * thermostaat, met de radiatorknoppen, de sensor en de ontvanger van de ketel
 * als aparte apparaten eronder. Een kamer die warmte vraagt, zet zelf de ketel aan.
 */
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

import type { SiteConfig } from '../src/core/model.js';
import { buildHouse, type HouseRegisters } from '../src/web/house.js';
import { registers, snapshot, states } from './house-fixture.js';
import { exampleSite } from './site.js';

const gebied = (naam: string) => registers.areas.find((x) => x.name === naam)!.area_id;
const kamer = (id: string, naam: string) => ({ id, area_id: gebied(naam), name: naam, name_by_user: null, manufacturer: 'Tado', model: 'Tado X Room', via_device_id: 'thuis' });
const onder = (id: string, naam: string, model: string, via: string) => ({ id, area_id: null, name: naam, name_by_user: null, manufacturer: 'Tado', model, via_device_id: via });

/** De badkamer heeft de ontvanger en een sensor, de berging alleen een radiatorknop. */
const metTado: HouseRegisters = {
  ...registers,
  devices: [
    ...registers.devices,
    { id: 'thuis', area_id: null, name: 'Thuis', manufacturer: 'Tado', model: 'Tado X Home' },
    kamer('t-bad', 'Badkamer'),
    kamer('t-berging', 'Berging'),
    onder('t-sensor', 'Sensor badkamer', 'SU05', 't-bad'),
    onder('t-ontvanger', 'Ontvanger badkamer', 'Wireless Receiver X', 't-bad'),
    onder('t-knop', 'Knop berging', 'Radiator Valve X', 't-berging'),
  ],
  entities: [
    ...registers.entities,
    { entity_id: 'climate.tado_badkamer', device_id: 't-bad', platform: 'tado_x' },
    { entity_id: 'climate.tado_berging', device_id: 't-berging', platform: 'tado_x' },
    { entity_id: 'sensor.sensor_badkamer_device_temperature', device_id: 't-sensor', platform: 'tado_x', original_device_class: 'temperature' },
    { entity_id: 'sensor.knop_berging_device_temperature', device_id: 't-knop', platform: 'tado_x', original_device_class: 'temperature' },
    { entity_id: 'binary_sensor.berging_window_open', device_id: 't-berging', platform: 'tado_x', original_device_class: 'window' },
  ],
};

function huis(doet: { badkamer: string; berging: string }, config: SiteConfig = exampleSite, regs: HouseRegisters = metTado) {
  const basis = states.get('cover.screen')!;
  const nu = new Map(states);
  const zet = (entity_id: string, state: string, attributes: Record<string, unknown>) => nu.set(entity_id, { ...basis, entity_id, state, attributes });
  const thermostaat = (id: string, naam: string, hvac_action: string) =>
    zet(id, 'auto', { friendly_name: naam, hvac_modes: ['heat', 'off', 'auto'], min_temp: 5, max_temp: 30, current_temperature: 18.3, temperature: 20, hvac_action });
  thermostaat('climate.tado_badkamer', 'Badkamer', doet.badkamer);
  thermostaat('climate.tado_berging', 'Berging', doet.berging);
  zet('sensor.sensor_badkamer_device_temperature', '18.3', { unit_of_measurement: '°C', device_class: 'temperature' });
  zet('sensor.knop_berging_device_temperature', '31', { unit_of_measurement: '°C', device_class: 'temperature' });
  zet('binary_sensor.berging_window_open', 'off', { device_class: 'window' });
  const h = buildHouse(config, regs, nu, snapshot);
  const alle = h.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten);
  return { h, vind: (id: string) => alle.find((a) => a.id === id), los: h.zonderRuimte.map((a) => a.id) };
}

const cvHelp = (boilerIds: string[]): NonNullable<SiteConfig['cvHelp']> => ({ helperIds: [], startDelayMinutes: 30, minRestMinutes: 20, minShortfallC: 0.5, minRunMinutes: 30, gasEurPerM3: null, electricityEurPerKwh: null, boilerIds }) as never;

/** De thermostaat van het voorbeeldhuis is nu die van Tado X in de badkamer. */
const metTadoKetel: SiteConfig = {
  ...exampleSite,
  actuators: exampleSite.actuators.map((a) => (a.id === 'badkamer' ? { ...a, ref: { ...a.ref, id: 'climate.tado_badkamer' } } : a)),
  cvHelp: cvHelp(['badkamer']),
};

describe('Tado X in het huis', () => {
  it('een kamer met alleen een knop is een radiatorknop, een kamer met de ontvanger niet', () => {
    const { vind } = huis({ badkamer: 'idle', berging: 'heating' });
    const berging = vind('climate.tado_berging')!;
    expect(berging.radiatorknop).toEqual({ koppeling: 'anders', klepPct: null });
    const badkamer = vind('climate.tado_badkamer')!;
    expect(badkamer.radiatorknop).toBeUndefined();
    expect(badkamer.klimaat).toMatchObject({ kanVerwarmen: true, kanKoelen: false, ha: { koppeling: 'tado_x' } });
  });

  it('ook een kamer met een vaste thermostaat naast de knoppen is geen knop', () => {
    const vast = { ...metTado, devices: [...metTado.devices, onder('t-vast', 'Thermostaat berging', 'Thermostat', 't-berging')] };
    expect(huis({ badkamer: 'idle', berging: 'idle' }, exampleSite, vast).vind('climate.tado_berging')!.radiatorknop).toBeUndefined();
  });

  it('de sensor en de knop eronder zijn geen losse meters, en een vermoeden van een open raam geen raam', () => {
    const { vind, los } = huis({ badkamer: 'idle', berging: 'idle' });
    expect(los.filter((id) => /device_temperature|window_open/.test(id))).toEqual([]);
    expect(vind('sensor.sensor_badkamer_device_temperature')).toBeUndefined();
    expect(vind('sensor.knop_berging_device_temperature')).toBeUndefined();
    expect(vind('binary_sensor.berging_window_open')).toBeUndefined();
  });

  it('een knop die warmte vraagt, zet de ketel aan, ook als de kamer met de ontvanger klaar is', () => {
    const { h, vind } = huis({ badkamer: 'idle', berging: 'heating' }, metTadoKetel);
    expect(h.cv).toMatchObject({ ketel: ['badkamer'], brandt: true });
    expect(vind('climate.tado_berging')).toMatchObject({ standCode: 'verwarmt', aan: true });
    expect(huis({ badkamer: 'idle', berging: 'idle' }, metTadoKetel).h.cv?.brandt).toBe(false);
  });

  it('bij een andere thermostaat op de ketel zegt Tado X niets over de ketel', () => {
    const andere: SiteConfig = { ...metTadoKetel, cvHelp: cvHelp(['nest']) };
    const nest = exampleSite.actuators.find((a) => a.id === 'nest')!.ref.id;
    states.set(nest, { ...states.get('cover.screen')!, entity_id: nest, state: 'heat', attributes: { hvac_modes: ['off', 'heat'], hvac_action: 'idle' } });
    try {
      expect(huis({ badkamer: 'idle', berging: 'heating' }, andere).h.cv?.brandt).toBe(false);
    } finally {
      states.delete(nest);
    }
  });

  it('een airco met de naam van de kamer blijft naast Tado X staan', () => {
    const airco = { ...metTado, devices: [...metTado.devices, { id: 'd-airco', area_id: gebied('Berging'), name: 'Berging', manufacturer: 'LG', model: 'RAC_1' }], entities: [...metTado.entities, { entity_id: 'climate.airco_berging', device_id: 'd-airco', platform: 'lg_thinq' }] };
    const config: SiteConfig = { ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === 'ac-zolder' ? { ...a, ref: { ...a.ref, id: 'climate.airco_berging' } } : a)) };
    expect(huis({ badkamer: 'idle', berging: 'idle' }, config, airco).vind('climate.tado_berging')).toBeDefined();
  });
});

describe('Tado X in de app', () => {
  it('de thermostaat van de ketel is het voorstel, niet de radiatorknop en niet een losse thermostaat', async () => {
    const window: Record<string, unknown> = { taal: { getal: String, t: (k: string) => k } };
    runInNewContext(await readFile(new URL('../../frontend/src/huismodel.js', import.meta.url), 'utf-8'), { window, t: (k: string) => k });
    const model = window['huismodel'] as { cvThermostaat: (huis: unknown, verwarming: unknown) => { sleutel: string } | null; kanOpZon: (a: unknown, huis: unknown, v: unknown) => boolean };
    const app = (id: string, koppeling: string, extra: object = {}) => ({ id, naam: id, soort: 'klimaat', klimaat: { kanVerwarmen: true, kanKoelen: false, ha: { koppeling } }, ...extra });
    const knop = app('climate.salon', 'tado_x', { radiatorknop: { koppeling: 'anders', klepPct: null } });
    const huis = { etages: [{ ruimtes: [{ naam: 'Salon', apparaten: [knop, app('climate.los', 'generic_thermostat')] }, { naam: 'Woonkamer', apparaten: [app('climate.woonkamer', 'tado_x')] }] }] };
    expect(model.cvThermostaat(huis, null)?.sleutel).toBe('climate.woonkamer');
    expect(model.kanOpZon(knop, huis, null)).toBe(false);
  });
});
