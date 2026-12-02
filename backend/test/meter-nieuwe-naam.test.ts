/**
 * Een omvormer met een nieuwe naam (ronde Energie, december 2026).
 *
 * Bij een tester hernoemde Home Assistant het apparaat van de omvormer: de
 * sensor heette daarna `sensor.dak_huis_jansen_current_power` in plaats van
 * `sensor.huis_jansen_current_power`. SunArc las daarna geen opbrengst, de
 * nieuwe sensor stond niet bovenaan (SolarEdge noemt hem gewoon "Current
 * power"), en bewaren lukte niet meer: de oude bleef in de lijst, en bij één
 * omvormer was er geen kruisje.
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { findPowers, herstelMeters, meterOpvolger, validateConnection, type ConnectionAnswers, type FoundPower } from '../src/web/aansluiting.js';
import { kloptMelding, kloptVast } from '../src/web/klopt.js';
import type { SiteConfig } from '../src/core/model.js';

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState => ({
  entity_id,
  state,
  attributes,
  last_changed: '2026-12-02T12:00:00+00:00',
  last_updated: '2026-12-02T12:00:00+00:00',
});
const v = (id: string, rol: FoundPower['rol'] = null): FoundPower => ({ id, naam: id, w: 100, rol });

const OUD = 'sensor.huis_jansen_current_power';
const NIEUW = 'sensor.dak_huis_jansen_current_power';

describe('de koppeling zegt dat het een omvormer is', () => {
  it('een vermogen van SolarEdge lijkt op de panelen, ook zonder zon in de naam', () => {
    const states = [st(NIEUW, '850', { unit_of_measurement: 'W', friendly_name: 'Dak Current power' }), st('sensor.stopcontact_power', '40', { unit_of_measurement: 'W', friendly_name: 'Stopcontact power' })];
    const zonder = findPowers(states);
    expect(zonder.find((x) => x.id === NIEUW)?.rol).toBeNull();
    const met = findPowers(states, (id) => (id === NIEUW ? 'solaredge' : 'shelly'));
    expect(met.find((x) => x.id === NIEUW)?.rol).toBe('zon');
    expect(met.find((x) => x.id === 'sensor.stopcontact_power')?.rol).toBeNull();
    // Bovenaan, voor de rest.
    expect(met[0]!.id).toBe(NIEUW);
  });

  it('een netmeter van dezelfde koppeling blijft het net', () => {
    const states = [st('sensor.solaredge_grid_power', '300', { unit_of_measurement: 'W', friendly_name: 'Grid power', device_class: 'power' })];
    const rol = findPowers(states, () => 'solaredge')[0]!.rol;
    expect(rol === 'net' || rol === 'zon').toBe(true);
    const meter = [st('sensor.electricity_meter_power_consumption', '300', { unit_of_measurement: 'W' })];
    expect(findPowers(meter, () => 'solaredge')[0]!.rol).toBe('net');
  });
});

describe('de opvolger van een meter die er niet meer is', () => {
  const vermogens = [v(NIEUW, 'zon'), v('sensor.stopcontact_power'), v('sensor.dak_lifetime_power')];

  it('vindt de sensor met een woord ervoor', () => {
    expect(meterOpvolger(OUD, vermogens, new Set())).toBe(NIEUW);
  });

  it('vindt hem ook met een woord erachter, of een ander eerste woord', () => {
    expect(meterOpvolger('sensor.omvormer_power', [v('sensor.omvormer_power_2')], new Set())).toBe('sensor.omvormer_power_2');
    expect(meterOpvolger('sensor.dhr_jansen_solar_power', [v('sensor.dak_jansen_solar_power')], new Set())).toBe('sensor.dak_jansen_solar_power');
  });

  it('kiest niet als twee sensoren erop lijken, of als hij al gekozen is', () => {
    expect(meterOpvolger(OUD, [v(NIEUW), v('sensor.garage_huis_jansen_current_power')], new Set())).toBeNull();
    expect(meterOpvolger(OUD, [v(NIEUW)], new Set([NIEUW]))).toBeNull();
  });

  it('een kort stukje na het eerste woord is te weinig', () => {
    expect(meterOpvolger('sensor.dak_power', [v('sensor.zolder_power')], new Set())).toBeNull();
  });
});

describe('SunArc volgt de nieuwe naam', () => {
  const answers = { versie: 1, omvormers: [OUD], netmeter: { afname: 'sensor.net_power', terug: null } } as unknown as ConnectionAnswers;
  const vermogens = [v(NIEUW, 'zon'), v('sensor.net_power', 'net')];
  const bestaat = (id: string) => id !== OUD;

  it('vervangt de omvormer die er niet meer is, en laat de rest staan', () => {
    const na = herstelMeters(answers, vermogens, bestaat);
    expect(na?.omvormers).toEqual([NIEUW]);
    expect(na?.netmeter).toEqual({ afname: 'sensor.net_power', terug: null });
  });

  it('doet niets als alles er is, of als er geen opvolger is', () => {
    expect(herstelMeters(answers, vermogens, () => true)).toBeNull();
    expect(herstelMeters(answers, [v('sensor.net_power', 'net')], bestaat)).toBeNull();
  });
});

describe('bewaren met een omvormer die er niet meer is', () => {
  const found = { fasen: [], apparaten: [], vermogens: [v(NIEUW, 'zon'), v('sensor.net_power', 'net')] };
  const vorige = { versie: 1, panelen: null, zekering: null, tarief: null, apparaten: [], fasen: [], omvormers: [OUD], netmeter: { afname: 'sensor.weg_power', terug: null } } as unknown as ConnectionAnswers;

  it('lukt weer: de oude valt weg en de nieuwe komt erbij', () => {
    const r = validateConnection({ omvormers: [OUD, NIEUW] }, found, vorige);
    if (!r.ok) throw new Error(r.reden);
    expect(r.answers.omvormers).toEqual([NIEUW]);
  });

  it('iets anders bewaren lukt ook, en de netmeter blijft zoals hij was', () => {
    const r = validateConnection({ zekering: { fasen: 1, ampere: 35 } }, found, vorige);
    if (!r.ok) throw new Error(r.reden);
    expect(r.answers.netmeter).toEqual({ afname: 'sensor.weg_power', terug: null });
    expect(r.answers.omvormers).toBeUndefined();
  });

  it('een nieuwe sensor die niet bestaat, blijft geweigerd', () => {
    expect(validateConnection({ omvormers: ['sensor.verzonnen_power'] }, found, vorige).ok).toBe(false);
  });
});

describe('de melding in de bel', () => {
  const config = { actuators: [], zones: [] } as unknown as SiteConfig;
  const vast = (answers: ConnectionAnswers | null, inGebruik: ConnectionAnswers | null, bestaat: ((id: string) => boolean) | null) =>
    kloptVast({ answers, configFasen: 0, regelingNiet: [], config, kamerVanZone: () => null, bestaat, inGebruik });
  const met = (omvormers: string[]) => ({ omvormers }) as unknown as ConnectionAnswers;

  it('zegt dat een omvormer weg is, met een knop naar de omvormers', () => {
    const f = vast(met([OUD]), met([OUD]), (id) => id !== OUD);
    expect(f).toEqual([{ soort: 'meterWeg', id: OUD, rol: 'omvormer', gevolgd: false }]);
    const m = kloptMelding(f[0]!, 'nl', 0);
    expect(m.titel).toBe('Een omvormer is weg');
    expect(m.actie.href).toBe('energie.html#panelen');
    expect(m.tekst).toContain(OUD);
  });

  it('na het volgen: de nieuwe naam telt na een herstart', () => {
    const f = vast(met([NIEUW]), met([OUD]), (id) => id !== OUD);
    expect(f).toEqual([{ soort: 'meterWeg', id: OUD, rol: 'omvormer', gevolgd: true }]);
    expect(kloptMelding(f[0]!, 'nl', 0).tekst).toContain('na een herstart');
    expect(kloptMelding(f[0]!, 'en', 0).titel).toBe('The inverter has a new name');
  });

  it('niets zolang Home Assistant nog niet gelezen is, of als alles er is', () => {
    expect(vast(met([OUD]), met([OUD]), null)).toEqual([]);
    expect(vast(met([NIEUW]), met([NIEUW]), () => true)).toEqual([]);
  });
});
