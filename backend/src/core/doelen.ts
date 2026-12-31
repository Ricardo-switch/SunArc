/**
 * Het doel van een kamer op een moment (besluit 451): dat van het dagdeel, en in een tijdvak met Extra warm het hogere.
 *
 * Extra warm geldt alleen als er iemand is: overdag, 's nachts en bij het voorverwarmen. Bij afwezig en vakantie niet,
 * want dan is er niemand voor wie het warm moet zijn. Het maakt nooit kouder dan het dagdeel.
 */

import type { Mode, SetpointPair, Zone, ZoneExtra } from './model.js';
import { opmaak } from './opmaak.js';

const THUIS: ReadonlySet<Mode> = new Set<Mode>(['dag', 'nacht', 'voorverwarmen']);
/** Tussen verwarmen en koelen blijft minstens een graad. */
const RUIMTE_C = 1;

/** Welk tijdvak nu loopt, of null. Lopen er twee, dan het warmste. */
export function extraNu(zone: Pick<Zone, 'extraHeat'>, atMs: number, timezone: string): ZoneExtra | null {
  if (!zone.extraHeat?.length) return null;
  const delen = opmaak('en-GB', { timeZone: timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(atMs));
  const deel = (type: string) => delen.find((d) => d.type === type)?.value ?? '';
  const minuut = Number(deel('hour')) * 60 + Number(deel('minute'));
  const weekend = ['Sat', 'Sun'].includes(deel('weekday'));
  const lopend = zone.extraHeat.filter((x) => minuut >= x.fromMinute && minuut < x.toMinute && (x.days === 'all' || (x.days === 'weekend') === weekend));
  return lopend.reduce<ZoneExtra | null>((m, x) => (m == null || x.heat > m.heat ? x : m), null);
}

export function doelenOp(zone: Pick<Zone, 'extraHeat' | 'setpoints'>, mode: Mode, atMs: number, timezone: string): SetpointPair {
  const pair = zone.setpoints[mode];
  const extra = THUIS.has(mode) ? extraNu(zone, atMs, timezone) : null;
  if (extra == null) return pair;
  const heat = pair.cool == null ? extra.heat : Math.min(extra.heat, pair.cool - RUIMTE_C);
  return pair.heat != null && pair.heat >= heat ? pair : { ...pair, heat };
}
