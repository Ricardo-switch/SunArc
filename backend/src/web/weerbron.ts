/**
 * Waar het weer vandaan komt (besluit 111): Buienradar, een weerentiteit van
 * Home Assistant, of Open-Meteo (besluit 127). De naam voor onder het blad,
 * en de dagverwachting van die bron.
 *
 * Stond in main.ts (besluit 180, verder geknipt op 23 oktober 2026); hier
 * zuiver en daardoor te toetsen. Welke bron gekozen is en het ophalen zelf
 * blijven in main.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaRegistryEntity } from '../adapters/homeassistant/discovery.js';
import { OPEN_METEO } from './open-meteo.js';
import { forecastFromEntity, metDienst, readForecast, weatherSources, type EntityForecast, type ForecastDay } from './weather.js';

/** De naam van de weerbron, voor onder het blad. */
export function weerNaamVan(bron: string | null, states: ReadonlyMap<string, HaEntityState>, entities: readonly HaRegistryEntity[] | null = null): string {
  if (bron === OPEN_METEO) return 'Open-Meteo';
  if (bron?.startsWith('weather.')) return metDienst(String(states.get(bron)?.attributes['friendly_name'] ?? 'je weerdienst'), entities?.find((e) => e.entity_id === bron)?.platform);
  return 'Buienradar';
}

/** De dagverwachting van de gekozen bron; leeg als er nog niets is. */
export function verwachtingVan(
  bron: string | null,
  i: {
    readonly openMeteo: readonly ForecastDay[] | null;
    readonly entities: readonly HaRegistryEntity[] | null;
    readonly states: ReadonlyMap<string, HaEntityState>;
    /** De dagverwachting van een weerentiteit, uit het abonnement. */
    readonly entiteit: { readonly entity: string | null; readonly days: readonly EntityForecast[] };
    readonly nu: number;
    readonly zone: string;
  },
): ForecastDay[] {
  if (bron === OPEN_METEO) return [...(i.openMeteo ?? [])];
  if (!i.entities) return [];
  if (bron === 'buienradar') return readForecast(i.entities, i.states);
  if (bron?.startsWith('weather.')) {
    return forecastFromEntity(i.states.get(bron), i.entiteit.entity === bron ? [...i.entiteit.days] : [], i.nu, i.zone);
  }
  return [];
}

/**
 * De weerentiteit van het huis in Home Assistant (besluit 363), ook als de
 * gekozen bron er geen is: het vangnet kan alleen daar meten. De gekozen
 * weerentiteit, bij Buienradar die van Buienradar, en anders de eerste van een
 * weerdienst. Nooit een weerentiteit van iets anders, want die kan ver weg zijn.
 * De stand kan ontbreken, zoals bij een Home Assistant die nog opstart: dan is
 * hij er als hij in de registers staat. Undefined is nog niet bekend, want de
 * registers zijn er nog niet.
 */
export function weerEntiteitVan(
  bron: string | null,
  entities: readonly HaRegistryEntity[] | null,
  states: ReadonlyMap<string, HaEntityState>,
): string | null | undefined {
  if (bron?.startsWith('weather.') && (states.has(bron) || entities?.some((e) => e.entity_id === bron && e.disabled_by == null))) return bron;
  if (entities == null) return undefined;
  const buienradar = entities.find((e) => e.platform === 'buienradar' && e.disabled_by == null && e.entity_id.startsWith('weather.'))?.entity_id ?? null;
  if (bron === 'buienradar' && buienradar) return buienradar;
  return weatherSources(entities, states).find((w) => w.id.startsWith('weather.'))?.id ?? buienradar;
}
