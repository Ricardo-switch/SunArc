/**
 * Of SunArc alleen meekijkt, op één plek (besluit 445), en sinds besluit 451 per
 * kamer: de bewoner zet een kamer aan bij *Automatisch regelen*. Kijkt SunArc mee, dan zegt
 * de assistent "zou nu verwarmen"; regelt het de kamer, dan is het "verwarmt nu".
 * Iedereen leest deze waarde via `Diensten.meekijken`; niemand vult hem zelf in.
 */
export const MEEKIJKEN = true;

/**
 * Waar SunArc meekijkt: overal (`true`), nergens (`false`), of overal behalve in
 * deze kamers, met sinds wanneer SunArc ze regelt.
 */
export type Schaduw = boolean | ReadonlyMap<string, number>;

/** Kijkt SunArc in deze kamer alleen mee? Met een tijdstip: keek het toen mee? */
export function inSchaduw(s: Schaduw, zoneId: string, opMs?: number): boolean {
  if (typeof s === 'boolean') return s;
  const sinds = s.get(zoneId);
  return sinds == null || (opMs != null && opMs < sinds);
}

/** De kamers waar SunArc alleen meekijkt. */
export const meekijkKamers = <Z extends { readonly id: string }>(s: Schaduw, zones: readonly Z[]): Z[] => zones.filter((z) => inSchaduw(s, z.id));

/** Regelt SunArc in dit huis nog helemaal niets? */
export const kijktOveralMee = (s: Schaduw): boolean => (typeof s === 'boolean' ? s : s.size === 0);
