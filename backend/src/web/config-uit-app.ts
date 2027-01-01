/**
 * De configuratie met alles wat de app erover legt: de aansluiting (besluit
 * 103), de regeling per kamer (138), meten met (123), wat er per kamer verwarmt
 * (132), comfort (130) en comfort per bewoner (147). Bij het starten, en
 * meteen als de bewoner iets verandert: dan neemt de regeling het over zonder
 * herstart.
 *
 * Stond in main.ts (besluit 180, verder geknipt op 23 oktober 2026); hier
 * zuiver: het bestand lezen en de stand van nu geeft main mee.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import { parseSiteConfig } from '../config/schema.js';
import type { Problemen } from '../config/load.js';
import type { OccupancySource, SiteConfig } from '../core/model.js';
import { withAircos, type AircoGeleerd } from './airco-leer.js';
import { withConnection, type Applied, type ConnectionAnswers } from './aansluiting.js';
import { bronnenVanBewoners, profielenVoor, type Bewoners } from './bewoners.js';
import { withComfort, type Comfort } from './comfort.js';
import { helpenNu, withCvHelp, type HelpenKeuze } from './helpen.js';
import { regelKamers, zoneKamerId, type Layout } from './layout.js';
import { withMeasurement } from './meten.js';
import { doelenBinnenBereik, withBereik, withRegeling, type RegelingNiet } from './regeling.js';
import { metGeleerd, withHeatSources } from './warmte.js';

export interface UitDeApp {
  /** De antwoorden over de aansluiting bij het starten, en wat die toevoegden. */
  readonly aansluiting: ConnectionAnswers | null;
  readonly aansluitingToegevoegd: Pick<Applied, 'toegevoegd'>;
  /** De indeling van nu. */
  readonly layout: Layout | null;
  readonly state: (id: string) => HaEntityState | undefined;
  readonly vermogenSensor: (entityId: string) => string | null;
  /** Wat een eigen stroommeter leerde, in W (besluit 449). */
  readonly geleerdW?: (meter: string) => number | null;
  /** Wat een airco vraagt en hoeveel hij ernaast meet, zoals geleerd (besluit 454). */
  readonly aircoGeleerd?: (id: string) => AircoGeleerd;
  readonly comfort: Comfort | null;
  readonly bewoners: Bewoners;
  readonly occupancy: readonly OccupancySource[];
  readonly strategieen: readonly string[];
  /** Helpen bij de cv (besluit 292): de ketel en de prijzen; weg is: niet. */
  readonly helpen?: HelpenKeuze;
  /** Voor wat er niet over te nemen viel, zoals een regeling die een apparaat mist. */
  readonly waarschuw?: (tekst: string) => void;
  /** Hetzelfde als gegevens, voor de melding in de bel (besluit 314): elke keer de hele lijst van nu. */
  readonly niet?: (lijst: readonly RegelingNiet[]) => void;
}

/** De ruwe configuratie met alles wat de app erover legt, getoetst. */
export function configUitDeApp(base: Record<string, unknown>, i: UitDeApp): { ok: true; config: SiteConfig; toegevoegd: string[]; problemen: Problemen } | { ok: false; reden: string } {
  const metAansluiting = i.aansluiting && i.aansluitingToegevoegd.toegevoegd.length ? withConnection(base, i.aansluiting).raw : base;
  const layout = i.layout ? { ...i.layout, kamers: metGeleerd(i.layout.kamers, i.geleerdW ?? (() => null)) } : null;
  // De regeling per kamer uit de app (besluit 138): welke apparaten een kamer regelen, en hoe.
  // Een zone met een eigen regeling (besluit 306) is voor de regeling een eigen kamer.
  const kamers = layout ? regelKamers(layout.kamers) : null;
  const zoneVan = (id: string) => {
    for (const k of layout?.kamers ?? []) for (const z of k.zones) if (z.rollen?.[id] != null && z.rollen[id] !== 'kijken') return zoneKamerId(k.id, z.id);
    return null;
  };
  const metRegeling = withRegeling(metAansluiting, kamers, {
    state: i.state,
    vermogenSensor: i.vermogenSensor,
    kamerVan: (id) => zoneVan(id) ?? layout?.apparaten[id]?.kamer ?? null,
  });
  for (const t of metRegeling.overgeslagen) i.waarschuw?.(`Regeling uit de app: ${t}`);
  i.niet?.(metRegeling.niet ?? []);
  // Het bereik per apparaat (besluit 197), als de bewoner een ander koos dan Home Assistant opgeeft.
  const metBereik = withBereik(metRegeling.raw, layout?.apparaten ?? null);
  // De airco's (besluit 454): hoogstens en meestal, en hoeveel hoger bij verwarmen.
  const metAircos = withAircos(metBereik.raw, layout, i.aircoGeleerd ?? (() => ({ w: null, bijC: null })));
  // Meten met (besluit 123) uit de indeling van nu: de regeling neemt een andere sensor meteen over (138).
  const metMeten = withMeasurement(metAircos.raw, kamers ? { kamers } : null).raw;
  // De bronnen per kamer (besluit 132): uit de indeling van nu, want op zon gaat meteen in.
  const metBronnen = withHeatSources(metMeten, layout?.kamers ?? null);
  const metComfort = withComfort(metBronnen.raw, i.comfort);
  /*
   * Trackers uit de app (besluit 351): een gast met alleen een tracker die de
   * configuratie niet noemt, telt ook als iemand thuis. De app legt hem erbij
   * als `bron-<id>`; wat de configuratie al noemt, blijft zoals het is.
   */
  const occRaw = Array.isArray(metComfort.raw['occupancy']) ? (metComfort.raw['occupancy'] as unknown[]) : [];
  const occRef = (v: unknown): string => { const r = (v as Record<string, unknown> | null)?.['ref']; return typeof r === 'string' ? r : String((r as Record<string, unknown> | null)?.['id'] ?? ''); };
  // Zonder aanwezigheid in de configuratie is het huis altijd bewoond (besluit 40): één tracker erbij zou dat omdraaien.
  const extra = occRaw.length ? bronnenVanBewoners(i.bewoners, new Set(occRaw.map(occRef))) : [];
  if (extra.length) {
    metComfort.raw = { ...metComfort.raw, occupancy: [...occRaw, ...extra] };
    metComfort.toegevoegd.push(`trackers uit de app: ${extra.map((x) => x.ref).join(', ')}`);
  }
  const occupancy = [...i.occupancy.filter((o) => !extra.some((x) => x.id === o.id)), ...extra.map((x) => ({ id: x.id, ref: { adapter: 'homeassistant', id: x.ref } }))];
  // Comfort per bewoner (besluit 147): de profielen op volgorde, en "toch die van" als iemand dat koos.
  const zoneIds = new Set((Array.isArray(metComfort.raw['zones']) ? (metComfort.raw['zones'] as Record<string, unknown>[]) : []).map((z) => String(z['id'])));
  const profiles = profielenVoor(i.bewoners, i.comfort, occupancy, zoneIds);
  if (profiles.length > 0) {
    metComfort.raw = { ...metComfort.raw, profiles, ...(i.bewoners.vasthouden ? { profileHold: { id: i.bewoners.vasthouden.id, home: i.bewoners.vasthouden.home } } : {}) };
    metComfort.toegevoegd.push(`comfort per bewoner: ${profiles.map((x) => x.name).join(', ')}`);
  }
  // Helpen bij de cv (besluit 292): voor het hele huis, met de ketel en de prijzen van nu.
  if (i.helpen) {
    const metHelpen = withCvHelp(metComfort.raw, helpenNu(i.comfort?.helpen, i.comfort?.bijspringen, metComfort.raw), i.helpen);
    metComfort.raw = metHelpen.raw;
    metComfort.toegevoegd.push(...metHelpen.toegevoegd);
  }
  // Een kamer die een apparaat kwijtraakte (besluit 138): doelen binnen wat de apparaten kunnen.
  const checked = parseSiteConfig(metRegeling.toegevoegd.length || metBereik.toegevoegd.length || (layout?.kamers ?? []).some((k) => k.rollen) ? doelenBinnenBereik(metComfort.raw) : metComfort.raw, { knownStrategies: i.strategieen });
  if (!checked.ok) return { ok: false, reden: `${checked.problems[0]?.path ?? ''} ${checked.problems[0]?.message ?? 'past niet'}`.trim() };
  // De waarschuwingen over wat er nu geldt, met alles uit de app erbij (besluit 389): niet die over het kale bestand.
  return { ok: true, config: checked.config, toegevoegd: [...metRegeling.toegevoegd, ...metBereik.toegevoegd, ...metAircos.toegevoegd, ...metBronnen.toegevoegd, ...metComfort.toegevoegd], problemen: { warnings: checked.warnings, notices: checked.notices } };
}
