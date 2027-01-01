/**
 * Hoe hoog een airco moet staan om een kamer op temperatuur te krijgen
 * (besluit 303 en 454).
 *
 * Een airco meet zijn eigen temperatuur, hoog aan de wand, waar het eerder warm
 * is dan in de kamer. Op het doel van de kamer stopt hij dan te vroeg. Daarom
 * staat hij hoger. Of de kamer op temperatuur is, zegt altijd de meter in de
 * kamer; daarop stopt de regeling hem.
 */

import type { Actuator } from './model.js';
import type { ActuatorState } from './state.js';

/** Hoeveel hoger een airco hooguit staat zolang er niets geleerd of gekozen is (besluit 303). */
export const DOORDRAAI_MAX_C = 2;
/** Zo dicht bij de kamer meet de airco de kamer zelf, en is er geen correctie nodig. */
const ZELFDE_C = 1;
/** Staat hij al hoger, dan zakt hij pas als de twee echt gelijk zijn: anders wisselt de stand bij elke graad. */
const ZELFDE_AAN_C = 0.5;

/**
 * Het verschil tussen de eigen meter van de airco en de kamer, in halve graden,
 * hooguit twee graden. Meet hij de kamer zelf, dan is het verschil nul.
 */
export function doordraaiC(eigenC: number | null, kamerC: number): number {
  if (eigenC == null) return 0;
  return Math.min(DOORDRAAI_MAX_C, Math.max(0, Math.round((eigenC - kamerC) * 2) / 2));
}

/** De stand voor verwarmen: het doel van de kamer, en voor een airco wat er bij moet. Nooit boven wat hij kan. */
export function verwarmStandC(actuator: Pick<Actuator, 'capabilities' | 'heatOffsetC'>, s: ActuatorState | undefined, doelC: number, kamerC: number | null): number {
  if (!actuator.capabilities.canCool || !s || kamerC == null) return doelC;
  const eigenC = s.ownTemperatureC?.ok ? s.ownTemperatureC.value : null;
  const verwarmt = s.action.ok && s.action.value === 'heat';
  const nuBij = verwarmt && s.setpointC.ok ? Math.max(0, s.setpointC.value - doelC) : 0;
  let bij: number;
  if (actuator.heatOffsetC != null) {
    // Regelt de airco al op de meter in de kamer, dan zou de correctie dubbel tellen.
    const zelfde = eigenC != null && eigenC - kamerC <= (nuBij > ZELFDE_C ? ZELFDE_AAN_C : ZELFDE_C);
    bij = zelfde ? 0 : actuator.heatOffsetC;
  } else {
    // Zolang hij verwarmt niet zakken: anders wisselt de stand bij elke halve graad.
    bij = Math.max(doordraaiC(eigenC, kamerC), Math.min(DOORDRAAI_MAX_C, nuBij));
  }
  return bij <= 0 ? doelC : Math.max(doelC, Math.min(doelC + bij, actuator.capabilities.setpointRange[1]));
}
