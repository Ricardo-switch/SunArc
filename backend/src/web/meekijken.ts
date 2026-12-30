/**
 * Of SunArc alleen meekijkt, op één plek (besluit 445). Tot stap B schrijft de dienst niets naar de verwarming en de
 * airco's van de regeling (besluit 15): dan zegt de assistent "zou nu verwarmen". Regelt SunArc zelf, dan is het
 * "verwarmt nu". Iedereen leest deze waarde via `Diensten.meekijken`; niemand vult hem zelf in. Omzetten hoort bij de
 * overstap van de regeling, niet bij de assistent.
 */
export const MEEKIJKEN = true;
