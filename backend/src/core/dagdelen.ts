/**
 * De dagdelen (besluit 457): voorverwarmen, dag en nacht beginnen op een heel
 * of een half uur. In de configuratie is dat een getal: 6,5 is half zeven.
 *
 * En wie er voorverwarmt: in een kamer met een cv én een airco doet de cv het
 * alleen, tenzij de bewoner de airco erbij wil. Een airco maakt geluid in
 * slaaptijd (besluit 281); dat geldt net zo goed als hij zelf de kamer op
 * temperatuur houdt.
 */

import type { Actuator, Mode, SiteConfig, Zone } from './model.js';

/** De laatste begintijd van een dagdeel. */
export const LAATSTE_BEGIN_UUR = 23.5;

/** Een geldig begin van een dagdeel: een heel of een half uur. */
export const isBeginUur = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v * 2) && v >= 0 && v <= LAATSTE_BEGIN_UUR;

/** 6,5 wordt "06:30". */
export function klokVanUur(uur: number): string {
  const m = Math.round(uur * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const isAirco = (a: Actuator): boolean => a.capabilities.canHeat && a.capabilities.canCool;

/** De cv van een kamer: wat haar op temperatuur houdt en alleen verwarmt. */
export function cvVan(config: Pick<SiteConfig, 'actuators'>, zone: Pick<Zone, 'actuatorIds'>): readonly Actuator[] {
  return config.actuators.filter((a) => zone.actuatorIds.includes(a.id) && a.role === 'primary' && a.capabilities.canHeat && !a.capabilities.canCool);
}

/** De airco's van een kamer die kunnen verwarmen. */
export function aircosVan(config: Pick<SiteConfig, 'actuators'>, zone: Pick<Zone, 'actuatorIds'>): readonly Actuator[] {
  return config.actuators.filter((a) => zone.actuatorIds.includes(a.id) && isAirco(a));
}

/**
 * Of deze airco stil blijft omdat de cv alleen voorverwarmt. `werkt` zegt of
 * een apparaat te bereiken is: is de cv dat niet, dan verwarmt de airco wel,
 * anders wordt de kamer niet warm.
 */
export function stilBijVoorverwarmen(config: Pick<SiteConfig, 'actuators'>, zone: Zone, actuator: Actuator, mode: Mode, werkt: (id: string) => boolean): boolean {
  return mode === 'voorverwarmen' && zone.preheatWithAirco !== true && isAirco(actuator) && cvVan(config, zone).some((a) => werkt(a.id));
}
