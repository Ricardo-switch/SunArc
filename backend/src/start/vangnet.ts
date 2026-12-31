/**
 * Het vangnet aan de kant van SunArc (besluit 363): het terugplan uit wat de
 * dienst al weet, en het teken van leven voor de integratie.
 *
 * Dit leest alleen. Er komt geen verbinding met Home Assistant binnen, dus van
 * hieruit kan er niets geschakeld worden, en de regeling weet hier niets van.
 */

import type { SiteConfig } from '../core/model.js';
import type { LiveSnapshot } from '../adapters/homeassistant/shadow.js';
import type { Heater } from '../web/aansluiting.js';
import type { BuitenKeuze } from '../web/buitenmeting.js';
import type { HandTerug } from '../web/hand.js';
import type { Layout } from '../web/layout.js';
import type { GevondenSchakelaar, SchakelaarKeuzes, SchakelaarWat } from '../web/schakelaars.js';
import type { StekkerTerug } from '../web/stekkerhand.js';
import { Teken, type TekenKamers } from '../web/teken.js';
import { BUITEN_ENTITEIT, MINSTENS_C, terugplan, type Terugplan, type TerugInvoer } from '../web/terugplan.js';
import { VangnetBoek } from '../web/vangnet.js';
import { ELEKTRISCH, type BronSoort } from '../web/warmte.js';

/** Wat vanzelf weer aan mag. Een kachel, boiler, pomp of onbekend apparaat nooit. */
const MAG_AAN: ReadonlySet<SchakelaarWat> = new Set<SchakelaarWat>(['lamp', 'ventilator', 'fietslader']);

/** De regeling, alleen om te lezen. */
export interface LeesRunner {
  readonly config: SiteConfig;
  readonly latest: LiveSnapshot | null;
  readonly verbonden: boolean;
  readonly laatstGezet: TerugInvoer['laatst'];
}

/** Een lijst met wat terug moet, die na een herstart eerst gelezen wordt. */
interface Lijst {
  readonly klaar: () => Promise<void>;
}

export interface VangnetNodig {
  readonly runner: LeesRunner;
  readonly logDir: string;
  readonly verwarming: () => Heater | null;
  readonly layout: () => Pick<Layout, 'kamers'> | null;
  readonly attributen: (entiteit: string) => Readonly<Record<string, unknown>> | undefined;
  /** Waar het vangnet buiten meet (zie `buitenBron`): null is nergens, undefined nog niet bekend. */
  readonly buiten: () => string | null | undefined;
  readonly hand: (Lijst & { readonly terugzetten: readonly HandTerug[] }) | null;
  readonly stekkers: Lijst & { readonly terugzetten: readonly StekkerTerug[] };
  readonly opZon: Lijst & { readonly eigen: readonly string[] };
  readonly schakelaars: () => { readonly gevonden: readonly GevondenSchakelaar[]; readonly keuzes: SchakelaarKeuzes };
  readonly write?: (regel: string) => void;
  /** Welke kamers SunArc zelf regelt (besluit 451), alleen om te lezen; null in een huis waar hij alleen meekijkt. */
  readonly regelt?: VangnetRegelt | null;
  /** Na elke vraag van Home Assistant; het sturen zelf hoort niet hier. */
  readonly naVraag?: () => void;
}

/** Wat het terugplan over de geregelde kamers moet weten. Hier zit geen knop bij. */
export interface VangnetRegelt {
  readonly geregeld: ReadonlySet<string>;
  readonly vorig: NonNullable<TerugInvoer['vorig']>;
  readonly voor: NonNullable<TerugInvoer['voor']>;
  readonly handTerug: TerugInvoer['hand'];
  voorTeken(): TekenKamers | null;
}

export const maakTeken = (n: VangnetNodig): Teken => maakVangnet(n).teken;

/** Het teken van leven, en het terugplan van nu voor wie het zelf moet uitvoeren (besluit 451). */
export function maakVangnet(n: VangnetNodig): { readonly teken: Teken; readonly plan: (alsof?: ReadonlySet<string>) => Terugplan | null } {
  // Pas een plan als alle lijsten zijn gelezen: anders mist het wat nog aan staat, en lijkt het toch volledig.
  let gelezen = false;
  void Promise.all([n.hand?.klaar(), n.stekkers.klaar(), n.opZon.klaar()]).then(() => {
    gelezen = true;
  });
  const modi = modiLezer(n.attributen);
  const plan = (alsof?: ReadonlySet<string>) => (gelezen ? planVan(n, modi, alsof) : null);
  const { regelt } = n;
  const teken = new Teken({
    verbonden: () => n.runner.verbonden,
    besluitMs: () => n.runner.latest?.atMs ?? null,
    plan: () => plan(),
    boek: new VangnetBoek(n.logDir),
    ...(regelt ? { regelen: () => regelt.voorTeken() } : {}),
    ...(n.naVraag ? { naVraag: n.naVraag } : {}),
    ...(n.write ? { write: n.write } : {}),
  });
  return { teken, plan };
}

/** Het terugplan bij het laatste besluit, of null zonder besluit. */
function planVan(n: VangnetNodig, modi: TerugInvoer['modi'], alsof?: ReadonlySet<string>): Terugplan | null {
  const uitleg = n.runner.latest?.explanation;
  if (!uitleg) return null;
  return terugplan({
    config: n.runner.config,
    laatst: n.runner.laatstGezet,
    overgenomen: new Set((uitleg.overrides ?? []).map((o) => o.actuatorId)),
    modus: uitleg.mode,
    buiten: n.buiten(),
    // De bewoner stelt dit zelf in; andere automatiseringen ziet SunArc niet (besluit 312).
    oudeRegeling: n.runner.config.migration?.legacyExplanation != null,
    minstensC: MINSTENS_C,
    verwarming: n.verwarming(),
    elektrisch: elektrischeApparaten(n.runner.config, n.layout()),
    modi,
    hand: [...(n.hand?.terugzetten ?? []), ...(n.regelt?.handTerug ?? [])],
    geregeld: alsof ?? n.regelt?.geregeld ?? new Set(),
    vorig: n.regelt?.vorig ?? {},
    voor: n.regelt?.voor ?? {},
    stekkers: n.stekkers.terugzetten,
    opZon: n.opZon.eigen,
    magAan: (entiteit) => {
      const { gevonden, keuzes } = n.schakelaars();
      const wat = gevonden.filter((g) => g.knoppen.some((k) => k.id === entiteit)).map((g) => keuzes.apparaten[g.id]?.wat);
      return wat.length > 0 && wat.every((w) => w != null && MAG_AAN.has(w));
    },
  });
}

/**
 * Waar het vangnet buiten meet: de meter die SunArc echt gebruikt (besluit 354).
 * Gebruikt SunArc het weer, of heeft het huis geen buitenmeter, dan de
 * weerentiteit in Home Assistant. Is die er niet, dan kan een meter die weg is
 * nog terugkomen. Een meter die te ver van het weer zit niet: liever geen meting.
 */
export function buitenBron(b: {
  /** De buitenmeter uit de configuratie. */
  readonly gekozen: string | null;
  /** Wat SunArc er het laatst van maakte, of null als het nog niet mat. */
  readonly keuze: BuitenKeuze | null;
  /** De weerentiteit van het huis: null is er geen, undefined nog niet bekend. */
  readonly weer: string | null | undefined;
}): string | null | undefined {
  const mag = (id: string | null | undefined): string | null => (id != null && BUITEN_ENTITEIT.test(id) ? id : null);
  const gekozen = mag(b.gekozen);
  const weer = b.weer === undefined ? undefined : mag(b.weer);
  if (b.gekozen == null) return weer;
  if (b.keuze == null) return gekozen ?? weer;
  if (b.keuze.bron === 'meter') return mag(b.keuze.meter?.id) ?? weer;
  return weer === undefined ? undefined : (weer ?? (b.keuze.afwijkend ? null : gekozen));
}

/**
 * Welke apparaten van de regeling elektrisch verwarmen, volgens wat de bewoner
 * per kamer invulde. Alleen als alles wat het apparaat aanzet elektrisch is:
 * bij twijfel geldt het als hoofdverwarming, en die blijft op minstens 18°. Een
 * apparaat dat ook koelt is een airco, en hoort hier niet bij.
 */
export function elektrischeApparaten(config: SiteConfig, layout: Pick<Layout, 'kamers'> | null): ReadonlySet<string> {
  const soorten = new Map<string, BronSoort[]>();
  for (const b of (layout?.kamers ?? []).flatMap((k) => k.bronnen ?? [])) {
    if (b.apparaat && b.aan !== 'hand') soorten.set(b.apparaat, [...(soorten.get(b.apparaat) ?? []), ...b.soorten]);
  }
  return new Set(
    config.actuators
      .filter((a) => {
        const s = [...(soorten.get(a.id) ?? []), ...(a.id === a.ref.id ? [] : (soorten.get(a.ref.id) ?? []))];
        return !a.capabilities.canCool && s.length > 0 && s.every((x) => ELEKTRISCH.has(x));
      })
      .map((a) => a.id),
  );
}

/**
 * De standen die een apparaat kent. Is het even niet bereikbaar, dan gelden de
 * laatst bekende: een thermostaat met een lege batterij mag het teken van leven
 * van het hele huis niet stoppen.
 */
function modiLezer(attributen: VangnetNodig['attributen']): TerugInvoer['modi'] {
  const bekend = new Map<string, readonly string[]>();
  return (entiteit) => {
    const m = attributen(entiteit)?.['hvac_modes'];
    if (Array.isArray(m) && m.length > 0) bekend.set(entiteit, m.filter((x): x is string => typeof x === 'string'));
    return bekend.get(entiteit) ?? null;
  };
}
