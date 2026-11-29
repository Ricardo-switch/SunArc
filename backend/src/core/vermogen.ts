/**
 * Wat een apparaat trekt, en of het terug te winnen is (besluit 178).
 */

import type { Actuator } from './model.js';

/** Wat een start van dit apparaat aan stroom trekt: het typeplaatje, anders de schatting (besluit 178). */
export function trekW(actuator: Pick<Actuator, 'power'>): number {
  return actuator.power.ratedW ?? actuator.power.estimatedW;
}

/**
 * Schakelt de regeling dit apparaat terug als de zon wegvalt (besluit 178)? Een
 * bijspringer, of een apparaat dat op zon mag; comfort laat de regeling aan.
 * Alleen hun verbruik is ruimte die terug te winnen is.
 */
export function terugschakelbaar(actuator: Pick<Actuator, 'role' | 'onSurplus'>): boolean {
  return actuator.role === 'assist' || actuator.onSurplus === true;
}

/** Wat een apparaat zelf over nu zegt; null is onbekend. */
export interface ApparaatNu {
  /** Of het zegt dat het verwarmt of koelt (`hvac_action`). */
  readonly producing: boolean | null;
  readonly setpointC: number | null;
  /** De temperatuur die het apparaat zelf meet. */
  readonly ownTemperatureC: number | null;
}

/**
 * Staat een apparaat aan zonder dat het iets vraagt (besluit 364)? Dat telt
 * alleen zonder stroommeter. Wat het apparaat zelf zegt, gaat voor. Zegt het
 * niets, dan vraagt een thermostaat die alleen kan verwarmen niets zodra hij
 * zijn ingestelde temperatuur meet. Voor een airco geldt dat niet: die regelt
 * terug, maar stopt niet (besluit 359).
 */
export function vraagtNiets(actuator: Pick<Actuator, 'capabilities'>, nu: ApparaatNu): boolean {
  if (nu.producing != null) return !nu.producing;
  if (actuator.capabilities.canCool || nu.setpointC == null || nu.ownTemperatureC == null) return false;
  return nu.ownTemperatureC >= nu.setpointC;
}

/** Het verbruik van één apparaat dat de regeling misschien terug kan schakelen. */
export interface Verbruik {
  readonly w: number;
  /** Zonder meting: `w` is het ingevulde vermogen. */
  readonly geschat: boolean;
  /** Regelt het apparaat zelf terug, zoals een airco? Dan kan het veel minder vragen dan `w`. */
  readonly regeltTerug: boolean;
  /** Komt het vrij als de zon wegvalt? */
  readonly telt: boolean;
}

/**
 * Hoeveel van het ingevulde vermogen er minstens in het verbruik van het huis
 * moet passen. Niet alles: wat een bewoner invult, is vaak wat te hoog, en dan
 * zou een apparaat dat echt verwarmt ten onrechte niet tellen.
 */
const PAST_DEEL = 0.5;

/**
 * Wat er vrijkomt door apparaten terug te schakelen (besluit 178 en 364).
 *
 * Een meting telt zoals ze is. Schattingen samen tellen nooit meer dan het huis
 * vraagt naast wat gemeten is: zo geven ze nooit meer ruimte dan er zon is, plus
 * de tolerantie. Past een apparaat dat alleen aan of uit kan er niet voor de
 * helft in, dan staat het stil. Is het verbruik van het huis onbekend (null),
 * dan tellen de schattingen zoals ze zijn.
 */
export function terugTeWinnenW(lijst: readonly Verbruik[], houseDrawW: number | null): number {
  const som = (xs: readonly Verbruik[]): number => xs.reduce((n, v) => n + v.w, 0);
  const gemeten = lijst.filter((v) => !v.geschat);
  const geschat = lijst.filter((v) => v.geschat && v.telt);
  const zeker = som(gemeten.filter((v) => v.telt));
  if (houseDrawW == null) return zeker + som(geschat);
  const over = Math.max(0, Math.floor(houseDrawW - som(gemeten)));
  return zeker + Math.min(over, som(geschat.filter((v) => v.regeltTerug || over >= v.w * PAST_DEEL)));
}

/** Wat `comfortHoudtAan` van een zone nodig heeft. */
export interface ZoneVraag {
  readonly zone: { readonly actuatorIds: readonly string[] };
  readonly demand: 'heat' | 'cool' | 'none';
  readonly heatTargetC: number | null;
  readonly coolTargetC: number | null;
}

/**
 * Houdt comfort dit apparaat nu aan (besluit 357)? Een hoofdapparaat dat ook op
 * zon mag, zoals een badkamer, verwarmt vaak gewoon omdat de kamer te koud is.
 * Dan schakelt de regeling het niet terug als de zon wegvalt, dus is zijn
 * verbruik geen ruimte voor een ander. Dezelfde regel als in comfort.
 */
export function comfortHoudtAan(
  actuator: Pick<Actuator, 'id' | 'role' | 'capabilities'>,
  zones: readonly ZoneVraag[],
): boolean {
  if (actuator.role !== 'primary') return false;
  return zones.some(
    (z) =>
      z.zone.actuatorIds.includes(actuator.id) &&
      ((z.demand === 'heat' && actuator.capabilities.canHeat && z.heatTargetC != null) ||
        (z.demand === 'cool' && actuator.capabilities.canCool && z.coolTargetC != null)),
  );
}
