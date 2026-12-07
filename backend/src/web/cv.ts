/**
 * Een radiatorknop verwarmt pas als de cv brandt (besluit 377).
 *
 * Een slimme radiatorknop zet zijn klep open als het in zijn kamer onder zijn
 * doel is, en zegt dan in Home Assistant dat hij verwarmt (`hvac_action`). Maar
 * een knop maakt geen warmte: brandt de cv niet, dan blijft de radiator koud. Of
 * de cv brandt, zegt de thermostaat die de ketel aanzet, zoals de Nest.
 *
 * Dit is alleen wat het huis en Thuis zeggen. Het logboek bewaart wat de
 * apparaten zelf meldden, en de regeling verandert niet.
 */

import type { SiteConfig } from '../core/model.js';
import type { Layout } from './layout.js';
import { ELEKTRISCH, type BronSoort } from './warmte.js';

/** Wat een radiatorknop doet als zijn klep open staat maar de cv niet brandt. */
export const CV_UIT = 'cv-uit';

/** Wat er van de cv bekend is, voor het huis en voor Thuis. */
export interface CvKennis {
  /** De thermostaten die de ketel aanzetten (apparaten van de regeling). */
  readonly ketel: readonly string[];
  /** Brandt de cv: ja, nee, of null als geen van die thermostaten het zegt. */
  readonly brandt: boolean | null;
  /** De radiatorknoppen: apparaten van de regeling en entiteiten in Home Assistant. */
  readonly knoppen: readonly string[];
}

/** Hangt dit apparaat aan iets elektrisch, zoals een badkamer met vloer en paneel? Dan zet het geen ketel aan. */
function elektrisch(layout: Pick<Layout, 'apparaten' | 'kamers'> | null, ids: readonly string[]): boolean {
  if (!layout) return false;
  if (ids.some((id) => layout.apparaten[id]?.warmte === 'elektrisch')) return true;
  if (ids.some((id) => layout.apparaten[id]?.warmte === 'cv')) return false;
  const bronnen = layout.kamers.flatMap((k) => k.bronnen ?? []).filter((b) => b.apparaat != null && ids.includes(b.apparaat));
  return bronnen.length > 0 && bronnen.every((b) => b.soorten.every((s: BronSoort) => ELEKTRISCH.has(s)));
}

/**
 * De thermostaten die de ketel aanzetten. Gekozen bij Energie › Verwarming
 * (helpen bij de cv, besluit 292), en anders elke thermostaat van de regeling
 * die alleen kan verwarmen, geen radiatorknop is en niet elektrisch verwarmt.
 */
export function ketelThermostaten(config: SiteConfig, layout: Pick<Layout, 'apparaten' | 'kamers'> | null, knoppen: ReadonlySet<string>): string[] {
  const gekozen = config.cvHelp?.boilerIds ?? [];
  if (gekozen.length > 0) return [...gekozen];
  return config.actuators
    .filter((a) => a.role === 'primary' && a.capabilities.canHeat && !a.capabilities.canCool)
    .filter((a) => !knoppen.has(a.id) && !knoppen.has(a.ref.id))
    .filter((a) => !elektrisch(layout, [a.id, a.ref.id]))
    .map((a) => a.id);
}

/**
 * Brandt de cv? Ja als een van de thermostaten zegt dat hij verwarmt, nee als
 * ze het zeggen en geen verwarmt, en null als geen het zegt: dan is het niet te weten.
 */
export function cvBrandt(ketel: readonly string[], actie: (actuatorId: string) => unknown): boolean | null {
  const gezegd = ketel.map(actie).filter((a): a is string => typeof a === 'string');
  if (gezegd.length === 0) return null;
  return gezegd.some((a) => a === 'heating' || a === 'preheating');
}

/** Wat een apparaat nu echt doet: bij een knop met open klep zonder brandende cv `cv-uit`. */
export function actieMetCv(actie: unknown, knop: boolean, brandt: boolean | null): unknown {
  return knop && brandt === false && actie === 'heating' ? CV_UIT : actie;
}

/** Wat de apparaten melden dat ze doen, met de cv erbij; zonder kennis van de cv zoals het was. */
export function metCv(observedAction: Readonly<Record<string, string>> | undefined, cv: CvKennis | null | undefined): Readonly<Record<string, string>> | undefined {
  if (!observedAction || !cv || cv.brandt !== false || cv.knoppen.length === 0) return observedAction;
  const knoppen = new Set(cv.knoppen);
  let anders = false;
  const uit: Record<string, string> = {};
  for (const [id, a] of Object.entries(observedAction)) {
    const nu = actieMetCv(a, knoppen.has(id), cv.brandt);
    if (nu !== a) anders = true;
    uit[id] = String(nu);
  }
  return anders ? uit : observedAction;
}

/** Een besluit met de cv erbij: zelfde vorm, alleen wat de apparaten doen kan anders zijn. */
export function besluitMetCv<T extends { readonly observedAction?: Readonly<Record<string, string>> }>(snap: T, cv: CvKennis | null | undefined): T {
  const doet = metCv(snap.observedAction, cv);
  return doet === snap.observedAction || doet === undefined ? snap : { ...snap, observedAction: doet };
}
