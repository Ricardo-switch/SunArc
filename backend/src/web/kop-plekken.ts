/**
 * Zones in de kop en de zin van Thuis, en een knop die op de cv wacht (besluit 377).
 *
 * Een kamer kan zones hebben (besluit 306, 372), zoals een keuken in de
 * woonkamer. Een zone "Met de kamer" heeft geen eigen regeling, maar wel haar
 * eigen apparaten, en een radiatorknop meet er zelf. Thuis noemt dan de zone:
 * "De woonkamer en de keuken worden verwarmd". Een thermostaat die de ketel
 * aanzet, verwarmt de hele kamer, ook als hij in een zone hangt.
 *
 * Alles komt uit het huis van nu (`HouseReport`): de zones per kamer, welk
 * apparaat waar hangt, wat het meet en wat het doet.
 */

import type { HouseReport } from './house-types.js';

/** Een zone van een kamer met haar eigen apparaten. */
export interface PlekDeel {
  readonly naam: string;
  /** De apparaten van de regeling in deze zone, zonder de thermostaat van de ketel. */
  readonly apparaten: readonly string[];
  /** Wat de zone meet: de radiatorknop zelf; null als er niets in de zone meet. */
  readonly tempC: number | null;
}

/** Een radiatorknop met open klep terwijl de cv niet brandt. */
export interface WachtOpCv {
  /** De zone, of anders de kamer, waar hij hangt. */
  readonly plek: string;
  /** Met de hand gezet in de app. */
  readonly hand: boolean;
  readonly tempC: number | null;
  readonly doelC: number | null;
}

export interface KopPlekken {
  /** Per regelzone de zones van haar kamer. */
  readonly zones: Readonly<Record<string, readonly PlekDeel[]>>;
  /** De thermostaten die de ketel aanzetten: zij verwarmen de hele kamer, waar ze ook hangen. */
  readonly heleKamer: readonly string[];
  readonly wachtOpCv: readonly WachtOpCv[];
  /** De kamer met de thermostaat van de ketel, voor de zin waarom de cv niet brandt. */
  readonly ketelKamer: string | null;
}

/** De zones en de wachtende knoppen uit het huis van nu; null zonder huis. */
export function kopPlekken(huis: Pick<HouseReport, 'etages' | 'cv'> | null, handIds: ReadonlySet<string> = new Set()): KopPlekken | null {
  if (!huis) return null;
  const ketel = huis.cv?.ketel ?? [];
  const zones: Record<string, PlekDeel[]> = {};
  const wachtOpCv: WachtOpCv[] = [];
  let ketelKamer: string | null = null;
  for (const r of huis.etages.flatMap((e) => e.ruimtes)) {
    if (ketelKamer == null && r.apparaten.some((a) => a.actuatorId != null && ketel.includes(a.actuatorId))) ketelKamer = r.naam;
    // Alleen zones zonder eigen regeling: die met een eigen regeling zijn voor de regeling een eigen kamer.
    const delen = r.zones.filter((z) => z.regeling == null);
    if (r.zoneId && delen.length > 0) {
      zones[r.zoneId] = delen
        .map((z) => {
          const hier = r.apparaten.filter((a) => a.zone === z.id && a.soort === 'klimaat');
          const meet = hier.find((a) => a.radiatorknop && a.meting?.temperatuurC != null);
          return {
            naam: z.naam,
            apparaten: hier.map((a) => a.actuatorId).filter((id): id is string => id != null && !ketel.includes(id)),
            tempC: meet?.meting?.temperatuurC ?? null,
          };
        })
        .filter((d) => d.apparaten.length > 0);
    }
    for (const a of r.apparaten) {
      if (a.klimaat?.actieCode !== 'cv-uit') continue;
      const zone = a.zone ? r.zones.find((z) => z.id === a.zone) : undefined;
      wachtOpCv.push({
        plek: zone?.naam ?? r.naam,
        hand: handIds.has(a.id),
        tempC: a.meting?.temperatuurC ?? null,
        doelC: a.klimaat.doelC,
      });
    }
  }
  return { zones, heleKamer: ketel, wachtOpCv, ketelKamer };
}
