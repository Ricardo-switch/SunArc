/**
 * Waar het weer vandaan komt (besluit 111), los uit main.ts (23 oktober 2026).
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import type { HaRegistryEntity } from '../src/adapters/homeassistant/discovery.js';
import { OPEN_METEO } from '../src/web/open-meteo.js';
import type { ForecastDay } from '../src/web/weather.js';
import { verwachtingVan, weerEntiteitVan, weerNaamVan } from '../src/web/weerbron.js';

const weer: HaEntityState = { entity_id: 'weather.knmi', state: 'sunny', attributes: { friendly_name: 'KNMI' }, last_changed: '', last_updated: '' };
const states = new Map([[weer.entity_id, weer]]);
const dag: ForecastDay = { offset: 1, maxC: 18, minC: 9, regenkansPct: 10, zonkansPct: 70, soort: 'zon', tekst: 'Zonnig' };
const basis = { openMeteo: [dag], entities: [], states, entiteit: { entity: null, days: [] }, nu: Date.UTC(2026, 9, 23, 10), zone: 'Europe/Amsterdam' };

describe('de weerbron (weerbron.ts)', () => {
  it('noemt de bron zoals de bewoner hem kent', () => {
    expect(weerNaamVan(OPEN_METEO, states)).toBe('Open-Meteo');
    expect(weerNaamVan('weather.knmi', states)).toBe('KNMI');
    expect(weerNaamVan('weather.weg', states)).toBe('je weerdienst');
    expect(weerNaamVan(null, states)).toBe('Buienradar');
  });

  it('zet de weerdienst erbij als Home Assistant de bron naar het huis noemt', () => {
    const thuis: HaEntityState = { ...weer, entity_id: 'weather.forecast_thuis', attributes: { friendly_name: 'Thuis', temperature: 6.4, temperature_unit: '°C' } };
    const met = { entity_id: 'weather.forecast_thuis', platform: 'met' } as HaRegistryEntity;
    expect(weerNaamVan(thuis.entity_id, new Map([[thuis.entity_id, thuis]]), [met])).toBe('Met.no (Thuis)');
    // Staat de dienst er al in, dan niet dubbel.
    expect(weerNaamVan(weer.entity_id, states, [{ entity_id: weer.entity_id, platform: 'knmi' } as HaRegistryEntity])).toBe('KNMI');
    // De temperatuur van nu komt mee; in Fahrenheit niet.
    const nu = (s: HaEntityState) => verwachtingVan(s.entity_id, { ...basis, states: new Map([[s.entity_id, s]]) }).find((d) => d.offset === 0);
    expect(nu(thuis)?.nuC).toBe(6.4);
    expect(nu({ ...thuis, attributes: { temperature: 44, temperature_unit: '°F' } })?.nuC).toBeUndefined();
  });

  it('geeft de verwachting van de gekozen bron, en niets zonder registers', () => {
    expect(verwachtingVan(OPEN_METEO, basis)).toEqual([dag]);
    expect(verwachtingVan('buienradar', { ...basis, entities: null })).toEqual([]);
    expect(verwachtingVan('buienradar', basis)).toEqual([]);
    expect(verwachtingVan(null, basis)).toEqual([]);
    // Een weerentiteit zonder abonnement op die entiteit: nog niets per dag.
    expect(Array.isArray(verwachtingVan('weather.knmi', basis))).toBe(true);
  });
});

describe('de weerentiteit van het huis in Home Assistant (besluit 363)', () => {
  const e = (entity_id: string, platform: string, o: object = {}) => ({ entity_id, platform, disabled_by: null, device_id: null, area_id: null, name: null, ...o }) as unknown as HaRegistryEntity;
  const met = e('weather.forecast_thuis', 'met');
  const buienradar = e('weather.buienradar', 'buienradar');
  const circuit = e('weather.circuit', 'f1_sensor');
  const van = (bron: string | null, entities: HaRegistryEntity[] | null) =>
    weerEntiteitVan(bron, entities, new Map((entities ?? []).map((x) => [x.entity_id, { entity_id: x.entity_id, state: 'cloudy', attributes: {} } as unknown as HaEntityState])));

  it('is de gekozen weerentiteit, en bij Buienradar die van Buienradar', () => {
    expect(van('weather.forecast_thuis', [buienradar, met])).toBe('weather.forecast_thuis');
    expect(van('buienradar', [met, buienradar])).toBe('weather.buienradar');
  });

  it('is de gekozen weerentiteit ook als zijn stand er nog niet is, maar niet als hij uit staat', () => {
    expect(weerEntiteitVan('weather.forecast_thuis', [circuit, buienradar, met], new Map())).toBe('weather.forecast_thuis');
    // Ook een entiteit die niet van een weerdienst is, als de bewoner die koos.
    expect(weerEntiteitVan('weather.circuit', [circuit, met], new Map())).toBe('weather.circuit');
    expect(weerEntiteitVan('weather.forecast_thuis', [buienradar, e('weather.forecast_thuis', 'met', { disabled_by: 'user' })], new Map())).toBe('weather.buienradar');
  });

  it('is nog niet bekend zonder registers, behalve als de gekozen entiteit er al is', () => {
    expect(van(OPEN_METEO, null)).toBeUndefined();
    expect(van(null, null)).toBeUndefined();
    expect(van('weather.knmi', null)).toBeUndefined();
    expect(weerEntiteitVan('weather.knmi', null, states)).toBe('weather.knmi');
  });

  it('is anders die van een weerdienst, en nooit die van iets anders', () => {
    expect(van(OPEN_METEO, [circuit, met])).toBe('weather.forecast_thuis');
    expect(van('weather.weg', [circuit, met])).toBe('weather.forecast_thuis');
    expect(van('buienradar', [circuit, met])).toBe('weather.forecast_thuis');
    expect(van(null, [circuit])).toBeNull();
    expect(van(null, [e('weather.forecast_thuis', 'met', { disabled_by: 'user' })])).toBeNull();
  });
});
