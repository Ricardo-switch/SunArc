/**
 * Doordraaien: een verwarmende airco hoger zetten dan het doel (besluit 303, 358).
 *
 * Een airco hangt hoog aan de wand en meet daar zijn eigen warme lucht. Op 28
 * november 2026 mat de airco in de woonkamer 23,5 tot 24° terwijl de Nest 20,2°
 * gaf; op zolder 21° tegen 17,9° van de Hue. Zet je hem op het doel van de
 * kamer, dan denkt hij al warm genoeg te zijn en blaast hij alleen nog lucht
 * rond, terwijl de kamer koud blijft. Aan en uit beslist SunArc daarom met de
 * meter van de kamer; de stand op de airco is alleen wat hem laat doordraaien.
 *
 * - **Hoeveel hoger:** wat hij per airco geleerd heeft, het gewone verschil
 *   tussen zijn eigen meter en de kamer als hij draait, hooguit 5°. Tot hij dat
 *   weet het verschil van nu, hooguit 2°, zoals in besluit 303.
 * - **Op temperatuur:** de stand terug naar het doel. Hij meet zelf al warmer,
 *   dus hij valt vanzelf stil zonder uit en weer aan te gaan.
 * - **Voor elke airco** (verwarmen én koelen kunnen): bij helpen bij de cv,
 *   bijspringen, verwarmen op zon en als hoofdverwarming van een kamer. Een
 *   thermostaat als de Nest meet de kamer zelf en krijgt het kale doel.
 *
 * Ook het leren staat hier, zuiver: één meting erbij, een nieuw gemiddelde
 * eruit. Wanneer er gemeten wordt en waar het bewaard blijft, doet de adapter.
 */

import type { Actuator } from './model.js';
import type { ActuatorState } from './state.js';

/** Hoeveel hoger zolang het verschil van een airco nog niet geleerd is (besluit 303). */
export const DOORDRAAI_MAX_C = 2;
/** Hoeveel hoger hooguit met een geleerd verschil (besluit 358). */
export const DOORDRAAI_GELEERD_MAX_C = 5;
/** Zo ver mag de kamer boven het doel komen voordat helpen bij de cv de airco uitzet (besluit 358). */
export const DOORDRAAI_MARGE_C = 0.5;

/** Een airco: hij kan verwarmen én koelen, en meet zijn eigen lucht. */
export function isAirco(actuator: Pick<Actuator, 'capabilities'>): boolean {
  return actuator.capabilities.canHeat && actuator.capabilities.canCool;
}

const opHalf = (c: number): number => Math.round(c * 2) / 2;

/**
 * Het verschil van nu tussen zijn eigen meter en de kamer, in halve graden,
 * tussen 0 en `maxC`. Meet hij de kamer zelf, of niets, dan nul.
 */
export function doordraaiC(eigenC: number | null, kamerC: number, maxC = DOORDRAAI_MAX_C): number {
  if (eigenC == null) return 0;
  return Math.min(maxC, Math.max(0, opHalf(eigenC - kamerC)));
}

export interface VerwarmStandIn {
  readonly actuator: Pick<Actuator, 'capabilities'>;
  readonly state: ActuatorState | undefined;
  /** Het geleerde verschil van deze airco, of undefined zolang hij het niet weet. */
  readonly geleerdC: number | undefined;
  readonly doelC: number;
  readonly kamerC: number;
}

/**
 * De stand voor een verwarmende airco: het doel plus wat hem laat doordraaien,
 * en het doel zelf zodra de kamer erop is. Nooit boven wat het apparaat kan.
 */
export function verwarmStand(i: VerwarmStandIn): number {
  const { actuator, state, geleerdC, doelC, kamerC } = i;
  if (!isAirco(actuator) || kamerC >= doelC) return doelC;
  const grens = geleerdC == null ? DOORDRAAI_MAX_C : DOORDRAAI_GELEERD_MAX_C;
  const eigenC = state?.ownTemperatureC?.ok ? state.ownTemperatureC.value : null;
  // Geleerd telt het gewone verschil, niet dat van dit moment: zo kruipt de stand niet naar de grens.
  let bij = geleerdC != null ? Math.min(grens, Math.max(0, opHalf(geleerdC))) : doordraaiC(eigenC, kamerC, grens);
  // Zolang hij verwarmt niet zakken: anders wisselt de stand bij elke halve graad.
  const verwarmt = state?.action.ok && state.action.value === 'heat';
  if (verwarmt && state.setpointC.ok) bij = Math.max(bij, Math.min(grens, Math.max(0, state.setpointC.value - doelC)));
  const maxC = actuator.capabilities.setpointRange[1];
  return Math.min(maxC, doelC + bij);
}

/* ------------------------------------------------------------ leren */

/** Wat er per airco geleerd is. */
export interface AircoVerschil {
  /** Het gewone verschil tussen zijn eigen meter en de kamer als hij verwarmt, in °C. */
  readonly verschilC: number;
  /** Hoeveel metingen erin zitten. */
  readonly n: number;
  /** Wanneer de laatste meting erbij kwam. */
  readonly laatsteMs: number;
}

/** Eén meting per vijf minuten: zo telt een lange beurt niet zwaarder dan hij is. */
export const LEER_ELKE_MS = 5 * 60_000;
/** Zoveel metingen, twee uur verwarmen, voordat het verschil telt. */
export const LEER_GENOEG = 24;
/** Pas meten als hij zo lang verwarmt: eerst moet de warme lucht omhoog. */
export const LEER_NA_MIN = 20;
/** Na veel metingen telt een nieuwe voor zoveel mee: het verschil volgt langzaam het seizoen. */
const LEER_GEWICHT_MIN = 0.05;

/**
 * Neemt één meting (eigen meter min kamer) mee in het gemiddelde. Eerst een
 * gewoon gemiddelde, daarna telt een nieuwe meting voor 5%. Een meting binnen
 * vijf minuten na de vorige telt niet; een rare waarde wordt begrensd.
 */
export function leerVerschil(vorig: AircoVerschil | undefined, metingC: number, nowMs: number): AircoVerschil | undefined {
  if (!Number.isFinite(metingC)) return vorig;
  if (vorig && nowMs - vorig.laatsteMs < LEER_ELKE_MS) return vorig;
  const m = Math.min(8, Math.max(-3, metingC));
  if (!vorig) return { verschilC: m, n: 1, laatsteMs: nowMs };
  const gewicht = Math.max(LEER_GEWICHT_MIN, 1 / (vorig.n + 1));
  return { verschilC: vorig.verschilC + (m - vorig.verschilC) * gewicht, n: vorig.n + 1, laatsteMs: nowMs };
}

/** Het geleerde verschil als het genoeg metingen heeft, anders undefined. */
export function geleerdVerschil(v: AircoVerschil | undefined): number | undefined {
  return v != null && v.n >= LEER_GENOEG ? v.verschilC : undefined;
}
