/**
 * Bewoners (besluit 147): wie hier woont, op volgorde, met een eigen naam en
 * een eigen comfort. De eerste op de lijst is de hoofdgebruiker; de eerste die
 * thuis is, bepaalt het comfort. Dat kiest de kern zelf (`chooseProfile`); dit
 * bestand houdt bij wie er is en maakt er profielen van voor de configuratie.
 *
 * Een bewoner komt erbij door één keer in te loggen, niet doordat de app
 * iedereen uit Home Assistant haalt. Heeft het account een persoon in Home
 * Assistant, dan weet het huis meteen wie het is en of die thuis is. Zonder
 * persoon is het een gast (besluit 151): die kijkt mee, en alleen de
 * hoofdgebruiker maakt er een bewoner van. Zelf kiezen kan alleen "dit is een
 * scherm", zoals de wand; een scherm is geen bewoner en begroet wie er thuis
 * is. Het allereerste account kiest zelf, want er is nog geen hoofdgebruiker.
 *
 * Er gaat niets naar Home Assistant: de naam in de app verandert niets daar.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaAccount } from './auth.js';
import type { ComfortProfile, OccupancySource, ProfileHold, ProfileZone, SetpointPair } from '../core/model.js';
import type { SiteConfig } from '../core/model.js';
import { comfortView, comfortViewVoorProfiel, doelenVanKamer, type Comfort, type ComfortRoom, type ComfortView } from './comfort.js';

export const BEWONERS_FILE = 'bewoners.json';

export interface Bewoner {
  readonly id: string;
  /** Het account in Home Assistant; null bij een gast met alleen een tracker (besluit 351). */
  readonly haUser: string | null;
  /** De naam van dat account in Home Assistant, zoals hij binnenkwam; leeg zonder account. */
  readonly haNaam: string;
  /**
   * Een entiteit in Home Assistant die de configuratie niet als aanwezigheid
   * noemt (besluit 351), zoals een `device_tracker`: dan legt de app hem er zelf
   * bij, als `bron-<id>`, zodat hij ook meetelt voor "iemand thuis".
   */
  readonly bron?: string;
  /** Zo noemt het huis je; in de app te veranderen. */
  readonly naam: string;
  /** De aanwezigheidsbron (`occupancy[].id`), of null als het huis het niet weet. */
  readonly aanwezigheid: string | null;
  /** Een eigen comfort, of dat van de hoofdgebruiker volgen. */
  readonly comfort: 'volgt' | 'eigen';
  readonly sindsMs: number;
  /**
   * Een gast (besluit 147): kijkt mee, en bedient licht en screens alleen als
   * hij thuis is. Staat niet in de volgorde, heeft geen comfort, en van hem
   * wordt niets bewaard.
   */
  readonly gast?: boolean;
}

export interface Scherm {
  readonly haUser: string;
  /** Zo heet het scherm in de app; in de app te veranderen (besluit 149). */
  readonly naam: string;
  /** De naam van het account in Home Assistant, als de naam in de app anders werd. */
  readonly haNaam?: string;
  readonly sindsMs: number;
  /**
   * Hoe dit scherm werkt (besluit 166), in te stellen vanaf elk apparaat: het
   * hele scherm, en luisteren naar "Hé huis". Weg is: zoals het scherm het zelf
   * koos, in zijn browser.
   */
  readonly opties?: SchermOpties;
}

export interface SchermOpties {
  readonly volledig?: boolean;
  readonly luisteren?: boolean;
}

export interface Bewoners {
  readonly versie: 1;
  /** De volgorde; de eerste is de hoofdgebruiker. */
  readonly volgorde: readonly string[];
  readonly bewoners: Readonly<Record<string, Bewoner>>;
  /** Schermen zoals de wand, op account. */
  readonly schermen: Readonly<Record<string, Scherm>>;
  /** "Toch die van": dit comfort zolang precies deze bewoners thuis zijn; sindsMs om het op te ruimen. */
  readonly vasthouden?: ProfileHold & { readonly sindsMs?: number };
}

export const GEEN_BEWONERS: Bewoners = { versie: 1, volgorde: [], bewoners: {}, schermen: {} };

/** Zonder "toch die van": na een wissel die het niet meer waar maakt. */
function zonderVasthouden(b: Bewoners): Bewoners {
  const { vasthouden: _v, ...rest } = b;
  return rest;
}

/**
 * Is "toch die van" voorbij? Zodra de kern na het kiezen een besluit nam
 * zonder hem, is er iemand thuisgekomen of weggegaan: dan weg ermee, zodat hij
 * niet terugkomt als later dezelfde mensen weer thuis zijn.
 */
export function vasthoudenVoorbij(b: Bewoners, laatste: { readonly atMs: number; readonly reden: string | null } | null): boolean {
  const h = b.vasthouden;
  if (h == null || laatste == null) return false;
  return laatste.atMs > (h.sindsMs ?? 0) + 5_000 && laatste.reden !== 'gekozen';
}

export function zonderVasthoudenVan(b: Bewoners): Bewoners {
  return zonderVasthouden(b);
}

/** De hoofdgebruiker, of null zonder bewoners. */
/**
 * De bewoners voor het profiel (besluit 181): op volgorde met hun account,
 * het account van wiens comfort geldt (het profiel uit het laatste besluit),
 * en of wie kijkt een scherm is.
 */
export function profielenVan(b: Bewoners, geldt: string | null, userId: string | null): { profielen: { volgorde: { id: string; account: string; naam: string }[]; geldt: string | null }; scherm: boolean } {
  // Een bewoner heeft altijd een account; zonder account is iemand gast (besluit 351), en die staat niet in de volgorde.
  const volgorde = b.volgorde.flatMap((id) => { const x = b.bewoners[id]; return x?.haUser != null ? [{ id, account: x.haUser, naam: x.naam }] : []; });
  return { profielen: { volgorde, geldt: geldt == null ? null : (b.bewoners[geldt]?.haUser ?? null) }, scherm: userId != null && b.schermen[userId] != null };
}

export const hoofdVan = (b: Bewoners): Bewoner | null => (b.volgorde[0] != null ? (b.bewoners[b.volgorde[0]] ?? null) : null);

/** Een persoon in Home Assistant, met het account dat erbij hoort. */
export interface Persoon {
  readonly entityId: string;
  readonly userId: string | null;
  readonly naam: string;
}

export function personenUit(states: Iterable<HaEntityState>): Persoon[] {
  const uit: Persoon[] = [];
  for (const s of states) {
    if (!s.entity_id.startsWith('person.')) continue;
    const userId = s.attributes['user_id'];
    const naam = s.attributes['friendly_name'];
    uit.push({ entityId: s.entity_id, userId: typeof userId === 'string' && userId !== '' ? userId : null, naam: typeof naam === 'string' && naam.trim() !== '' ? naam.trim() : s.entity_id.slice('person.'.length) });
  }
  return uit;
}

/** Zo noemt het huis je: de voornaam uit de naam in Home Assistant ("Noor Cornelissen" wordt "Noor"). */
export function roepnaam(haNaam: string): string {
  const eerste = haNaam.trim().split(/\s+/)[0] ?? '';
  return (eerste || haNaam.trim() || 'Bewoner').slice(0, 40);
}

function nieuwId(b: Bewoners, naam: string): string {
  const basis = naam.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'bewoner';
  let id = basis;
  for (let n = 2; b.bewoners[id] != null; n++) id = `${basis}-${n}`;
  return id;
}

export interface Account {
  readonly userId: string;
  readonly naam: string;
}

export type Herkenning =
  | { readonly soort: 'bewoner'; readonly bewoner: Bewoner; readonly nieuw: boolean; readonly bewoners: Bewoners }
  | { readonly soort: 'scherm' }
  /** Geen persoon in Home Assistant, en er woont al iemand: een gast (besluit 151). */
  | { readonly soort: 'gast'; readonly bewoners: Bewoners }
  | { readonly soort: 'vraag' };

/**
 * Wie logt er in? Een bekende bewoner, gast of scherm blijft wat het was. Een
 * account met een persoon in Home Assistant wordt meteen bewoner, met die
 * persoon als aanwezigheid als de configuratie hem volgt. Zonder persoon een
 * gast (besluit 151), behalve als er nog niemand woont: dan de vraag.
 */
export function herken(b: Bewoners, account: Account, personen: readonly Persoon[], occupancy: readonly OccupancySource[], nowMs: number): Herkenning {
  const bekend = Object.values(b.bewoners).find((x) => x.haUser === account.userId);
  if (bekend) return { soort: 'bewoner', bewoner: bekend, nieuw: false, bewoners: b };
  if (b.schermen[account.userId] != null) return { soort: 'scherm' };
  const persoon = personen.find((p) => p.userId === account.userId);
  // Een gast met alleen een tracker, wiens persoon nu een account heeft (besluit 351): dat account hoort bij hem, en hij blijft gast.
  const tracker = persoon == null ? undefined : Object.values(b.bewoners).find((x) => x.haUser == null && (x.bron === persoon.entityId || occupancy.find((o) => o.id === x.aanwezigheid)?.ref.id === persoon.entityId));
  if (tracker) return { soort: 'gast', bewoners: { ...b, bewoners: { ...b.bewoners, [tracker.id]: { ...tracker, haUser: account.userId, haNaam: account.naam } } } };
  if (persoon == null) return b.volgorde.length === 0 ? { soort: 'vraag' } : { soort: 'gast', bewoners: alsGast(b, account, nowMs) };
  const bron = occupancy.find((o) => o.ref.id === persoon.entityId)?.id ?? null;
  const bewoners = voegToe(b, account, bron, nowMs);
  return { soort: 'bewoner', bewoner: bewoners.bewoners[bewoners.volgorde.at(-1)!]!, nieuw: true, bewoners };
}

/** Een nieuwe bewoner achteraan; de eerste wordt hoofdgebruiker. Comfort: dat van de hoofdgebruiker volgen. */
export function voegToe(b: Bewoners, account: Account, aanwezigheid: string | null, nowMs: number): Bewoners {
  const naam = roepnaam(account.naam);
  const id = nieuwId(b, naam);
  const vrij = aanwezigheid != null && !Object.values(b.bewoners).some((x) => x.aanwezigheid === aanwezigheid) ? aanwezigheid : null;
  const bewoner: Bewoner = { id, haUser: account.userId, haNaam: account.naam, naam, aanwezigheid: vrij, comfort: 'volgt', sindsMs: nowMs };
  const { [account.userId]: _scherm, ...schermen } = b.schermen;
  return { ...b, volgorde: [...b.volgorde, id], bewoners: { ...b.bewoners, [id]: bewoner }, schermen };
}

/** Een nieuwe gast (besluit 151): niet in de volgorde, zonder comfort en zonder aanwezigheid. */
export function alsGast(b: Bewoners, account: Account, nowMs: number): Bewoners {
  const naam = roepnaam(account.naam);
  const id = nieuwId(b, naam);
  const gast: Bewoner = { id, haUser: account.userId, haNaam: account.naam, naam, aanwezigheid: null, comfort: 'volgt', sindsMs: nowMs, gast: true };
  return { ...b, bewoners: { ...b.bewoners, [id]: gast } };
}

/** De aanwezigheid die de app er zelf bij legt voor een bron uit Home Assistant (besluit 351). */
export const bronId = (bewonerId: string): string => `bron-${bewonerId}`;

/**
 * De aanwezigheid die de app er zelf bij legt (besluit 351): per bewoner of
 * gast met een eigen `bron`, als de configuratie die entiteit niet al noemt.
 */
export function bronnenVanBewoners(b: Bewoners, bekend: ReadonlySet<string>): { id: string; ref: string }[] {
  return Object.values(b.bewoners).flatMap((x) => (x.bron != null && !bekend.has(x.bron) ? [{ id: bronId(x.id), ref: x.bron }] : []));
}

/**
 * Waaraan Home Assistant ziet dat een telefoon thuis is (besluit 441): de app
 * van Home Assistant (`gps`), de router (`router`), of iets anders.
 */
export type BronVia = 'app' | 'wifi' | 'anders';
function viaVan(s: HaEntityState | undefined): BronVia {
  if (s == null || !s.entity_id.startsWith('device_tracker.')) return 'anders';
  const soort = s.attributes['source_type'];
  return soort === 'gps' ? 'app' : soort === 'router' ? 'wifi' : 'anders';
}

/**
 * Wat Home Assistant als tracker kent en de configuratie niet noemt (besluit
 * 351): een persoon zonder account, of een `device_tracker`. Wat al bij iemand
 * hoort, staat er niet bij.
 */
export function trackersUit(states: Iterable<HaEntityState>, occupancy: readonly OccupancySource[], b: Bewoners): Bron[] {
  // Zonder aanwezigheid in de configuratie is het huis altijd bewoond (besluit 40); een tracker erbij zou dat omdraaien.
  if (occupancy.length === 0) return [];
  const genoemd = new Set(occupancy.map((o) => o.ref.id));
  const bezet = new Set(Object.values(b.bewoners).flatMap((x) => (x.bron ? [x.bron] : [])));
  const uit: Bron[] = [];
  for (const s of states) {
    const persoon = s.entity_id.startsWith('person.');
    if (!persoon && !s.entity_id.startsWith('device_tracker.')) continue;
    if (genoemd.has(s.entity_id) || bezet.has(s.entity_id)) continue;
    const u = s.attributes['user_id'];
    if (persoon && typeof u === 'string' && u !== '') continue;
    uit.push({ id: s.entity_id, naam: naamVan(s, s.entity_id), soort: persoon ? 'persoon' : 'sensor', thuis: thuisVan(s), via: viaVan(s) });
  }
  return uit.sort((x, y) => x.naam.localeCompare(y.naam));
}

/** Een nieuwe gast met alleen een tracker (besluit 351): zonder account, dus nooit een bewoner. */
export function alsTrackerGast(b: Bewoners, naam: string, bron: { readonly aanwezigheid: string } | { readonly entiteit: string }, nowMs: number): Bewoners {
  const id = nieuwId(b, naam);
  const waar = 'entiteit' in bron ? { aanwezigheid: bronId(id), bron: bron.entiteit } : { aanwezigheid: bron.aanwezigheid };
  const gast: Bewoner = { id, haUser: null, haNaam: '', naam, ...waar, comfort: 'volgt', sindsMs: nowMs, gast: true };
  return { ...b, bewoners: { ...b.bewoners, [id]: gast } };
}

/** Een account in Home Assistant dat SunArc nog niet kent (besluit 402): meteen als scherm te kiezen. */
export interface VrijAccount {
  readonly id: string;
  readonly naam: string;
  /** Mag alleen inloggen vanaf het thuisnet. */
  readonly lokaal: boolean;
}

/**
 * De accounts uit Home Assistant die nog geen bewoner, gast of scherm zijn:
 * actief en niet van Home Assistant zelf. Wie alleen lokaal mag inloggen, vaak
 * een tablet, staat bovenaan.
 */
export function vrijeAccounts(b: Bewoners, accounts: readonly HaAccount[]): VrijAccount[] {
  const bekend = new Set<string>([...Object.keys(b.schermen)]);
  for (const x of Object.values(b.bewoners)) if (x.haUser != null) bekend.add(x.haUser);
  return accounts
    .filter((a) => typeof a.id === 'string' && a.id !== '' && a.is_active !== false && a.system_generated !== true && !bekend.has(a.id))
    .map((a) => ({ id: a.id, naam: (a.name ?? '').trim() || (a.username ?? '').trim() || a.id, lokaal: a.local_only === true }))
    .sort((x, y) => Number(y.lokaal) - Number(x.lokaal) || x.naam.localeCompare(y.naam));
}

export function alsScherm(b: Bewoners, account: Account, nowMs: number): Bewoners {
  return { ...b, schermen: { ...b.schermen, [account.userId]: { haUser: account.userId, naam: account.naam, sindsMs: nowMs } } };
}

/* ----------------------------------------------------------- comfort */

/**
 * De doelen van een eigen comfort, zoals de kern ze per zone wil. Net als bij
 * het comfort van het huis volgt voorverwarmen de dag, tenzij het een eigen
 * temperatuur heeft (besluit 282).
 */
export function profielZones(kamers: Readonly<Record<string, ComfortRoom>>, zones?: ReadonlySet<string>): Record<string, ProfileZone> {
  const uit: Record<string, ProfileZone> = {};
  for (const [zone, kamer] of Object.entries(kamers)) {
    // Een kamer die niet meer meedoet in de regeling (besluit 138): overslaan, maar bewaard houden voor als hij terugkomt.
    if (zones != null && !zones.has(zone)) continue;
    const setpoints = doelenVanKamer(kamer.modi, {}) as Record<string, SetpointPair>;
    uit[zone] = { setpoints, ...(kamer.nooitWarmerC !== undefined ? { comfortMaxC: kamer.nooitWarmerC } : {}) };
  }
  return uit;
}

/**
 * De profielen voor de configuratie, op volgorde. De hoofdgebruiker heeft het
 * comfort van het huis zelf (de zones); wie volgt ook. Een eigen comfort komt
 * als eigen doelen per zone, alleen voor zones die de regeling nu heeft
 * (`zones`): een eigen comfort is een kopie van dat van het huis, en daar kan
 * een kamer in staan die sindsdien niet meer meedoet.
 */
export function profielenVoor(b: Bewoners, comfort: Comfort | null, occupancy: readonly OccupancySource[], zones?: ReadonlySet<string>): ComfortProfile[] {
  const bekend = new Set(occupancy.map((o) => o.id));
  return b.volgorde.flatMap((id, i) => {
    const x = b.bewoners[id];
    if (x == null) return [];
    const eigen = i > 0 && x.comfort === 'eigen' ? comfort?.profielen?.[id] : undefined;
    return [{ id, name: x.naam, occupancyIds: x.aanwezigheid != null && bekend.has(x.aanwezigheid) ? [x.aanwezigheid] : [], zones: eigen ? profielZones(eigen, zones) : {} }];
  });
}

/**
 * Een andere hoofdgebruiker. Het comfort van het huis is van de hoofdgebruiker:
 * de oude neemt het zijne mee als eigen comfort, en de nieuwe brengt het zijne
 * in, als hij er een had.
 */
export function wisselHoofd(b: Bewoners, comfort: Comfort | null, nieuw: string): { bewoners: Bewoners; comfort: Comfort | null } {
  const oud = hoofdVan(b);
  const n = b.bewoners[nieuw];
  if (n == null || oud == null || oud.id === nieuw) return { bewoners: b, comfort };
  const volgorde = [nieuw, ...b.volgorde.filter((x) => x !== nieuw)];
  const bewoners = { ...b.bewoners, [oud.id]: { ...oud, comfort: 'eigen' as const }, [nieuw]: { ...n, comfort: 'eigen' as const } };
  if (comfort == null) return { bewoners: { ...b, volgorde, bewoners }, comfort };
  const { [nieuw]: zijn, ...rest } = comfort.profielen ?? {};
  const profielen = { ...rest, [oud.id]: comfort.kamers };
  return {
    bewoners: zonderVasthouden({ ...b, volgorde, bewoners }),
    comfort: { ...comfort, kamers: n.comfort === 'eigen' && zijn ? zijn : comfort.kamers, profielen },
  };
}

/** Een bewoner weg, met zijn eigen comfort. De hoofdgebruiker gaat niet weg zolang er anderen zijn. */
export function haalWeg(b: Bewoners, comfort: Comfort | null, id: string): { bewoners: Bewoners; comfort: Comfort | null } | null {
  if (b.bewoners[id] == null) return null;
  if (b.volgorde[0] === id && b.volgorde.length > 1) return null;
  const { [id]: _weg, ...bewoners } = b.bewoners;
  const { [id]: _comfort, ...profielen } = comfort?.profielen ?? {};
  const zonder: Bewoners = { ...b, volgorde: b.volgorde.filter((x) => x !== id), bewoners };
  return {
    bewoners: b.vasthouden?.id === id ? zonderVasthouden(zonder) : zonder,
    comfort: comfort ? { ...comfort, profielen } : null,
  };
}

/**
 * Wiens comfort (besluit 147): dat van de gevraagde bewoner, anders van wie er
 * kijkt, anders van de hoofdgebruiker. Wie volgt, ziet dat van de
 * hoofdgebruiker; aanpassen maakt het een eigen comfort. Een ander bekijken
 * mag iedereen; aanpassen alleen jezelf, of als hoofdgebruiker of beheerder.
 */
export function comfortVanBewoner(config: SiteConfig, huis: Comfort | null, b: Bewoners, wie: { readonly userId: string | null; readonly beheerder: boolean }, gevraagd: string | null): { id: string | null; view: ComfortView } {
  const hoofd = hoofdVan(b);
  if (hoofd == null) return { id: null, view: comfortView(config, huis) };
  const ik = Object.values(b.bewoners).find((x) => wie.userId != null && x.haUser === wie.userId) ?? null;
  const beheert = !ik?.gast && (wie.beheerder || ik?.id === hoofd.id);
  // Een gast heeft geen comfort: hij ziet dat van de hoofdgebruiker, alleen om te kijken.
  const doel = (gevraagd != null ? b.bewoners[gevraagd] : null) ?? (ik?.gast ? null : ik) ?? hoofd;
  const eigen = doel.id !== hoofd.id && doel.comfort === 'eigen' ? huis?.profielen?.[doel.id] : undefined;
  const view = eigen ? comfortViewVoorProfiel(config, eigen) : comfortView(config, huis);
  return {
    id: doel.id,
    view: {
      ...view,
      van: {
        id: doel.id,
        naam: doel.naam,
        hoofd: doel.id === hoofd.id,
        volgt: doel.id !== hoofd.id && eigen == null,
        hoofdNaam: hoofd.naam,
        magAanpassen: beheert || (!ik?.gast && ik?.id === doel.id),
        bewoners: beheert ? b.volgorde.flatMap((id) => (b.bewoners[id] ? [{ id, naam: b.bewoners[id].naam }] : [])) : [],
      },
    },
  };
}

/**
 * Is dit account een gast, en is hij thuis (besluit 147)? Thuis volgens zijn
 * aanwezigheid in Home Assistant; zonder aanwezigheid weet het huis het niet.
 */
export function gastStand(b: Bewoners, userId: string | null, occupancy: readonly OccupancySource[], state: (entityId: string) => HaEntityState | undefined): { readonly gast: boolean; readonly thuis: boolean | null } {
  const x = Object.values(b.bewoners).find((y) => userId != null && y.haUser === userId);
  if (!x?.gast) return { gast: false, thuis: null };
  const o = x.aanwezigheid != null ? occupancy.find((y) => y.id === x.aanwezigheid) : undefined;
  return { gast: true, thuis: o ? thuisVan(state(o.ref.id)) : null };
}

/**
 * Zijn er alleen gasten thuis (besluit 351)? Geen bewoner thuis, en wel een
 * gast. Een bewoner zonder aanwezigheid, of met een aanwezigheid die het huis
 * nu niet weet, kan thuis zijn: dan niet. Is er niemand thuis, ook niet: dan kan
 * er een gast zonder tracker staan, en blijft de wand zoals hij was.
 */
export function alleenGastenThuis(b: Bewoners, occupancy: readonly OccupancySource[], state: (entityId: string) => HaEntityState | undefined): boolean {
  const thuis = (x: Bewoner): boolean | null => {
    const o = x.aanwezigheid != null ? occupancy.find((y) => y.id === x.aanwezigheid) : undefined;
    return o ? thuisVan(state(o.ref.id)) : null;
  };
  const bewoners = b.volgorde.flatMap((id) => (b.bewoners[id] ? [b.bewoners[id]] : []));
  if (bewoners.some((x) => thuis(x) !== false)) return false;
  return Object.values(b.bewoners).some((x) => x.gast === true && thuis(x) === true);
}

/** Wat de wand mag (besluit 351): zijn er alleen gasten thuis, dan alleen bedienen. */
export function schermBedientAlleen(b: Bewoners, userId: string | null, occupancy: readonly OccupancySource[], state: (entityId: string) => HaEntityState | undefined): boolean {
  return userId != null && b.schermen[userId] != null && alleenGastenThuis(b, occupancy, state);
}

/* ------------------------------------------------------------- bewaren */

export class BewonersStore {
  readonly #path: string;
  #current: Bewoners = GEEN_BEWONERS;
  #writing: Promise<void> = Promise.resolve();

  constructor(logDir: string) {
    this.#path = join(logDir, BEWONERS_FILE);
  }

  async load(): Promise<Bewoners> {
    try {
      const raw = JSON.parse(await readFile(this.#path, 'utf-8')) as { versie?: unknown };
      this.#current = raw?.versie === 1 ? (raw as Bewoners) : GEEN_BEWONERS;
    } catch {
      this.#current = GEEN_BEWONERS;
    }
    return this.#current;
  }

  get current(): Bewoners {
    return this.#current;
  }

  async save(b: Bewoners): Promise<void> {
    this.#current = b;
    const text = `${JSON.stringify(b, null, 2)}\n`;
    const tmp = `${this.#path}.nieuw`;
    this.#writing = this.#writing.catch(() => {}).then(async () => {
      await bewaarVeilig(this.#path, text, tmp);
    });
    await this.#writing;
  }
}

/* ------------------------------------------------------------- de weergave */

export interface BewonerView {
  readonly id: string;
  readonly naam: string;
  readonly haNaam: string;
  readonly plek: number;
  readonly hoofd: boolean;
  readonly aanwezigheid: string | null;
  readonly aanwezigheidNaam: string | null;
  /** Nu thuis volgens Home Assistant, of null als het huis het niet weet. */
  readonly thuis: boolean | null;
  readonly thuisSindsMs: number | null;
  readonly comfort: 'volgt' | 'eigen';
  readonly geldt: boolean;
  readonly ik: boolean;
  readonly sindsMs: number;
  readonly gast: boolean;
  /** Heeft een account in Home Assistant; een gast met alleen een tracker niet (besluit 351). */
  readonly account: boolean;
  /** Volgt zijn eigen persoon in Home Assistant, die aan zijn account hangt: dan valt er niets te kiezen. */
  readonly gekoppeld: boolean;
  /** Wat deze bewoner als aanwezigheid kan kiezen. */
  readonly kiesbaar: readonly Bron[];
}

/**
 * Een aanwezigheidsbron om te kiezen: een persoon in Home Assistant of een
 * sensor, zoals wifi. Een persoon die aan het account van een ander hangt, en
 * een bron die al bij een andere bewoner hoort, staat er niet bij.
 */
export interface Bron {
  readonly id: string;
  readonly naam: string;
  readonly soort: 'persoon' | 'sensor';
  readonly thuis: boolean | null;
  /** Waaraan het huis het ziet (besluit 441): de app, de wifi of iets anders. */
  readonly via: BronVia;
}

export interface BewonersView {
  readonly ik: {
    readonly soort: 'bewoner' | 'gast' | 'scherm' | 'onbekend';
    readonly id: string | null;
    readonly naam: string | null;
    readonly magBeheren: boolean;
    /** De hoofdgebruiker zelf (besluit 151): alleen die maakt een gast bewoner, en begint opnieuw. */
    readonly hoofd: boolean;
    /** Een scherm terwijl er alleen gasten thuis zijn (besluit 351): dan alleen bedienen. */
    readonly alleenBedienen: boolean;
  };
  readonly bewoners: readonly BewonerView[];
  /** Gasten: ingelogd in de app, maar zonder plek in de volgorde. */
  readonly gasten: readonly BewonerView[];
  /** Schermen zoals de wand (besluit 149): op account, met een naam die je kunt veranderen. */
  readonly schermen: readonly { readonly id: string; readonly naam: string; readonly haNaam: string; readonly sindsMs: number; readonly ik: boolean; readonly opties: { readonly volledig: boolean | null; readonly luisteren: boolean | null } }[];
  /** Wat wie er kijkt als aanwezigheid kan kiezen, bij de eerste inlog. */
  readonly kiesbaarVoorMij: readonly Bron[];
  /** Voor de hoofdgebruiker: wat een nieuwe gast met alleen een tracker kan volgen (besluit 351). */
  readonly trackers: readonly Bron[];
  /** Voor de hoofdgebruiker: accounts uit Home Assistant die SunArc nog niet kent, om als scherm te kiezen (besluit 402). */
  readonly accounts: readonly (VrijAccount & {
    /** Heeft een persoon in Home Assistant: dan is het vrijwel zeker iemand die er woont. */
    readonly persoon: boolean;
  })[];
  readonly geldt: { readonly id: string; readonly naam: string; readonly waarom: 'thuis' | 'niemand' | 'gekozen'; readonly thuis: readonly string[] } | null;
}

export interface Wie {
  readonly userId: string | null;
  readonly beheerder: boolean;
  /** Een gast die nu thuis is (besluit 351): die bedient, en kiest ook "Toch die van". */
  readonly gastThuis?: boolean;
  /** Een scherm terwijl er alleen gasten thuis zijn (besluit 351): alleen bedienen. */
  readonly alleenBedienen?: boolean;
}

const thuisVan = (s: HaEntityState | undefined): boolean | null => (s == null || s.state === 'unavailable' || s.state === 'unknown' ? null : s.state === 'on' || s.state === 'home');
const naamVan = (s: HaEntityState | undefined, id: string): string => {
  const n = s?.attributes['friendly_name'];
  return typeof n === 'string' && n.trim() !== '' ? n.trim() : id;
};

/** Het account in Home Assistant achter een bron: alleen bij een persoon die aan een account hangt. */
export function persoonsAccount(o: OccupancySource, state: (entityId: string) => HaEntityState | undefined): string | null {
  if (!o.ref.id.startsWith('person.')) return null;
  const u = state(o.ref.id)?.attributes['user_id'];
  return typeof u === 'string' && u !== '' ? u : null;
}

export type ProfielNu = { readonly id: string; readonly name: string; readonly reason: 'thuis' | 'niemand' | 'gekozen'; readonly home: readonly string[] };

export function bewonersView(
  b: Bewoners,
  wie: Wie,
  occupancy: readonly OccupancySource[],
  state: (entityId: string) => HaEntityState | undefined,
  profile: ProfielNu | null,
  /** Alles uit Home Assistant, voor trackers die de configuratie niet noemt (besluit 351). */
  alle: Iterable<HaEntityState> = [],
  /** De accounts in Home Assistant (besluit 402): wat er nog vrij is, kan de hoofdgebruiker als scherm kiezen. */
  accounts: readonly HaAccount[] = [],
): BewonersView {
  const ikB = Object.values(b.bewoners).find((x) => wie.userId != null && x.haUser === wie.userId) ?? null;
  const ikScherm = wie.userId != null && b.schermen[wie.userId] != null;
  const hoofd = hoofdVan(b);
  const bron = (id: string | null) => (id == null ? undefined : occupancy.find((o) => o.id === id));
  const accountVan = (o: OccupancySource) => persoonsAccount(o, state);
  /** Wat iemand met dit account kan kiezen; de bron die hij al heeft, telt mee. */
  const kiesbaarVoor = (haUser: string | null, eigen: string | null): Bron[] =>
    occupancy
      .filter((o) => o.id === eigen || !Object.values(b.bewoners).some((y) => y.aanwezigheid === o.id))
      .filter((o) => { const a = accountVan(o); return a == null || a === haUser; })
      .map((o) => ({ id: o.id, naam: naamVan(state(o.ref.id), o.id), soort: o.ref.id.startsWith('person.') ? 'persoon' : 'sensor', thuis: thuisVan(state(o.ref.id)), via: viaVan(state(o.ref.id)) }));
  // Een Map geeft zijn waarden maar één keer; hier zijn ze twee keer nodig.
  const states = [...alle];
  const losse = trackersUit(states, occupancy, b);
  const metPersoon = new Set(personenUit(states).flatMap((p) => (p.userId != null ? [p.userId] : [])));
  const view = (x: Bewoner, i: number): BewonerView => {
    const o = bron(x.aanwezigheid);
    const s = o ? state(o.ref.id) : undefined;
    const sinds = s ? Date.parse(s.last_changed) : NaN;
    return {
      id: x.id, naam: x.naam, haNaam: x.haNaam, plek: i + 1, hoofd: !x.gast && i === 0,
      aanwezigheid: o ? o.id : null, aanwezigheidNaam: o ? naamVan(s, o.id) : null,
      thuis: o ? thuisVan(s) : null, thuisSindsMs: Number.isFinite(sinds) ? sinds : null,
      comfort: i === 0 ? 'eigen' : x.comfort, geldt: profile?.id === x.id, ik: ikB?.id === x.id, sindsMs: x.sindsMs, gast: x.gast === true,
      account: x.haUser != null,
      gekoppeld: o != null && x.haUser != null && accountVan(o) === x.haUser,
      kiesbaar: [...kiesbaarVoor(x.haUser, x.aanwezigheid), ...losse],
    };
  };
  const bewoners = b.volgorde.flatMap((id, i): BewonerView[] => (b.bewoners[id] && !b.bewoners[id].gast ? [view(b.bewoners[id], i)] : []));
  const gasten = Object.values(b.bewoners).filter((x) => x.gast).map((x) => view(x, -1));
  return {
    ik: {
      soort: ikB ? (ikB.gast ? 'gast' : 'bewoner') : ikScherm ? 'scherm' : 'onbekend',
      id: ikB?.id ?? null,
      naam: ikB?.naam ?? null,
      // Een gast beheert nooit, ook niet als hij in Home Assistant beheerder is.
      magBeheren: !ikB?.gast && !(ikScherm && alleenGastenThuis(b, occupancy, state)) && (wie.beheerder || (hoofd != null && ikB?.id === hoofd.id) || b.volgorde.length === 0),
      hoofd: hoofd != null && ikB?.id === hoofd.id,
      alleenBedienen: ikScherm && alleenGastenThuis(b, occupancy, state),
    },
    bewoners,
    gasten,
    schermen: Object.values(b.schermen).map((s) => ({ id: s.haUser, naam: s.naam, haNaam: s.haNaam ?? s.naam, sindsMs: s.sindsMs, ik: wie.userId === s.haUser, opties: { volledig: s.opties?.volledig ?? null, luisteren: s.opties?.luisteren ?? null } })),
    kiesbaarVoorMij: kiesbaarVoor(wie.userId, ikB?.aanwezigheid ?? null),
    trackers: hoofd != null && ikB?.id === hoofd.id ? [...kiesbaarVoor(null, null), ...losse] : [],
    accounts: hoofd != null && ikB?.id === hoofd.id ? vrijeAccounts(b, accounts).map((a) => ({ ...a, persoon: metPersoon.has(a.id) })) : [],
    geldt: profile ? { id: profile.id, naam: profile.name, waarom: profile.reason, thuis: profile.home } : null,
  };
}

/* ---------------------------------------------------------------- de deur */

export type Actie =
  | { readonly actie: 'ik'; readonly soort: 'bewoner' | 'scherm'; readonly aanwezigheid: string | null }
  | { readonly actie: 'naam'; readonly id: string; readonly naam: string }
  | { readonly actie: 'aanwezigheid'; readonly id: string; readonly bron: string | null }
  | { readonly actie: 'comfort'; readonly id: string; readonly comfort: 'volgt' | 'eigen' }
  | { readonly actie: 'volgorde'; readonly volgorde: readonly string[] }
  | { readonly actie: 'hoofd'; readonly id: string }
  | { readonly actie: 'weg'; readonly id: string }
  | { readonly actie: 'vasthouden'; readonly id: string | null }
  /** Een scherm een andere naam geven, of weghalen (besluit 149); het id is het account. */
  | { readonly actie: 'schermNaam'; readonly id: string; readonly naam: string }
  | { readonly actie: 'schermWeg'; readonly id: string }
  /** Hoe een scherm werkt (besluit 166): het hele scherm, luisteren naar "Hé huis". */
  | { readonly actie: 'schermOpties'; readonly id: string; readonly opties: SchermOpties }
  /** Dit account is een scherm, ook als het een persoon in Home Assistant heeft (zoals een tablet). */
  | { readonly actie: 'scherm' }
  /** De hoofdgebruiker maakt een ingelogde gast een scherm (besluit 401): een tablet die als gast binnenkwam. */
  | { readonly actie: 'gastScherm'; readonly id: string }
  /** De hoofdgebruiker kiest een account uit Home Assistant dat SunArc nog niet kent als scherm (besluit 402). */
  | { readonly actie: 'accountScherm'; readonly account: string }
  /** Wat een profiel is: bewoner, gast of scherm (besluit 433). Het id is een bewoner of gast, of het account van een scherm of van wie nog nooit inlogde. */
  | { readonly actie: 'wat'; readonly id: string; readonly soort: 'bewoner' | 'gast' | 'scherm' }
  /** Een gast of weer een bewoner (besluit 147). */
  | { readonly actie: 'gast'; readonly id: string; readonly gast: boolean }
  /** Een gast met alleen een tracker (besluit 351): een aanwezigheid of een entiteit uit Home Assistant, en een naam. */
  | { readonly actie: 'tracker'; readonly bron: string; readonly naam: string }
  /** Een ingelogde gast hoort bij een gast met alleen een tracker (besluit 351): samen één gast, met dat account. */
  | { readonly actie: 'samen'; readonly id: string; readonly met: string };

export type Uitkomst =
  | { readonly ok: true; readonly bewoners: Bewoners; readonly comfort?: Comfort | null }
  | { readonly ok: false; readonly status: 400 | 403 | 404; readonly reden: string };

/** Alleen bekende velden, en alleen wat bij de actie hoort. */
export function leesActie(body: unknown): Actie | null {
  if (typeof body !== 'object' || body == null) return null;
  const x = body as Record<string, unknown>;
  const id = typeof x['id'] === 'string' ? x['id'] : null;
  switch (x['actie']) {
    case 'ik':
      return x['soort'] === 'bewoner' || x['soort'] === 'scherm' ? { actie: 'ik', soort: x['soort'], aanwezigheid: typeof x['aanwezigheid'] === 'string' ? x['aanwezigheid'] : null } : null;
    case 'naam':
      return id && typeof x['naam'] === 'string' ? { actie: 'naam', id, naam: x['naam'] } : null;
    case 'aanwezigheid':
      return id ? { actie: 'aanwezigheid', id, bron: typeof x['bron'] === 'string' ? x['bron'] : null } : null;
    case 'comfort':
      return id && (x['comfort'] === 'volgt' || x['comfort'] === 'eigen') ? { actie: 'comfort', id, comfort: x['comfort'] } : null;
    case 'volgorde':
      return Array.isArray(x['volgorde']) && x['volgorde'].every((v) => typeof v === 'string') ? { actie: 'volgorde', volgorde: x['volgorde'] as string[] } : null;
    case 'hoofd':
      return id ? { actie: 'hoofd', id } : null;
    case 'weg':
      return id ? { actie: 'weg', id } : null;
    case 'vasthouden':
      return { actie: 'vasthouden', id };
    case 'scherm':
      return { actie: 'scherm' };
    case 'gastScherm':
      return id ? { actie: 'gastScherm', id } : null;
    case 'accountScherm':
      return typeof x['account'] === 'string' && x['account'] !== '' ? { actie: 'accountScherm', account: x['account'] } : null;
    case 'wat':
      return id && (x['soort'] === 'bewoner' || x['soort'] === 'gast' || x['soort'] === 'scherm') ? { actie: 'wat', id, soort: x['soort'] } : null;
    case 'schermNaam':
      return id && typeof x['naam'] === 'string' ? { actie: 'schermNaam', id, naam: x['naam'] } : null;
    case 'schermWeg':
      return id ? { actie: 'schermWeg', id } : null;
    case 'schermOpties': {
      const o = typeof x['opties'] === 'object' && x['opties'] != null ? (x['opties'] as Record<string, unknown>) : null;
      if (!id || o == null) return null;
      const opties: { volledig?: boolean; luisteren?: boolean } = {};
      for (const k of ['volledig', 'luisteren'] as const) {
        if (o[k] === undefined) continue;
        if (typeof o[k] !== 'boolean') return null;
        opties[k] = o[k];
      }
      return Object.keys(opties).length ? { actie: 'schermOpties', id, opties } : null;
    }
    case 'gast':
      return id && typeof x['gast'] === 'boolean' ? { actie: 'gast', id, gast: x['gast'] } : null;
    case 'tracker':
      return typeof x['bron'] === 'string' && typeof x['naam'] === 'string' ? { actie: 'tracker', bron: x['bron'], naam: x['naam'] } : null;
    case 'samen':
      return id && typeof x['met'] === 'string' ? { actie: 'samen', id, met: x['met'] } : null;
    default:
      return null;
  }
}

/**
 * Wat een actie doet. Aan jezelf mag je alles; de hoofdgebruiker en een
 * beheerder ook aan een ander. "Toch die van" mag iedereen die ingelogd is,
 * ook de wand; thuis zijn de bewoners die nu thuis zijn, uit de kern.
 */
export function voerUit(
  b: Bewoners,
  comfort: Comfort | null,
  a: Actie,
  wie: Wie & { readonly naam: string },
  occupancy: readonly OccupancySource[],
  thuis: readonly string[],
  nowMs: number,
  /** Het account achter een bron, als het een persoon met een account is: die is alleen voor dat account. */
  accountVan: (bronId: string) => string | null = () => null,
  /** Entiteiten in Home Assistant die als tracker mogen, buiten de configuratie om (besluit 351, `trackersUit`). */
  losse: readonly string[] = [],
  /** Accounts uit Home Assistant die SunArc nog niet kent (besluit 402), om als scherm te kiezen. */
  vrij: readonly VrijAccount[] = [],
): Uitkomst {
  const vanEenAnder = (bronId: string | null, haUser: string | null) => { const acc = bronId == null ? null : accountVan(bronId); return acc != null && acc !== haUser; };
  const ik = Object.values(b.bewoners).find((x) => wie.userId != null && x.haUser === wie.userId) ?? null;
  // Een gast kijkt alleen: van hem wordt niets bewaard, en hij verandert niets. Wel kan hij zeggen dat hij een scherm is (besluit 151).
  // Thuis bedient hij, en "Toch die van" is bedienen (besluit 351).
  const wordtScherm = a.actie === 'scherm' || (a.actie === 'ik' && a.soort === 'scherm');
  // Een scherm met alleen gasten thuis (besluit 351): alleen "Toch die van", dat is bedienen.
  if (wie.alleenBedienen === true && a.actie !== 'vasthouden') return { ok: false, status: 403, reden: 'met alleen gasten thuis bedient dit scherm alleen' };
  if (ik?.gast && !wordtScherm && !(a.actie === 'vasthouden' && wie.gastThuis === true)) return { ok: false, status: 403, reden: ik.gast && a.actie === 'vasthouden' ? 'als gast kies je dit alleen als je thuis bent' : 'een gast kan alleen kijken' };
  const hoofd = hoofdVan(b);
  const beheert = wie.beheerder || (hoofd != null && ik?.id === hoofd.id);
  const mag = (id: string) => beheert || ik?.id === id;
  const bewoner = (id: string) => b.bewoners[id];
  const isHoofd = hoofd != null && ik?.id === hoofd.id;
  const schoon = (naam: string) => naam.trim().replace(/\s+/g, ' ');
  /** Waar een bron heen wijst: een aanwezigheid uit de configuratie, of een entiteit die de app erbij legt (besluit 351). */
  const bronVan = (bron: string, haUser: string | null, voor: string | null): { aanwezigheid: string } | { entiteit: string } | { fout: string } => {
    if (occupancy.some((o) => o.id === bron)) {
      if (Object.values(b.bewoners).some((y) => y.id !== voor && y.aanwezigheid === bron)) return { fout: 'die hoort al bij een andere bewoner' };
      if (vanEenAnder(bron, haUser)) return { fout: 'die persoon hoort bij een ander account' };
      return { aanwezigheid: bron };
    }
    if (losse.includes(bron)) return { entiteit: bron };
    return { fout: 'die aanwezigheid kent het huis niet' };
  };
  switch (a.actie) {
    case 'ik': {
      if (wie.userId == null) return { ok: false, status: 403, reden: 'log eerst in' };
      if (ik && !ik.gast) return { ok: true, bewoners: b };
      if (a.soort === 'scherm') return { ok: true, bewoners: alsScherm(ik ? haalWeg(b, comfort, ik.id)!.bewoners : b, { userId: wie.userId, naam: wie.naam }, nowMs) };
      // Zelf bewoner worden kan alleen het eerste account; daarna maakt de hoofdgebruiker een gast bewoner (besluit 151).
      if (b.volgorde.length > 0) return { ok: false, status: 403, reden: 'de hoofdgebruiker maakt je bewoner' };
      if (a.aanwezigheid != null && !occupancy.some((o) => o.id === a.aanwezigheid)) return { ok: false, status: 400, reden: 'die aanwezigheid kent het huis niet' };
      if (vanEenAnder(a.aanwezigheid, wie.userId)) return { ok: false, status: 400, reden: 'die persoon hoort bij een ander account' };
      return { ok: true, bewoners: voegToe(b, { userId: wie.userId, naam: wie.naam }, a.aanwezigheid, nowMs) };
    }
    case 'naam': {
      const x = bewoner(a.id);
      if (x == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      if (!mag(a.id)) return { ok: false, status: 403, reden: 'alleen je eigen naam, of als hoofdgebruiker' };
      const naam = a.naam.trim().replace(/\s+/g, ' ');
      if (naam === '' || naam.length > 40) return { ok: false, status: 400, reden: 'een naam van 1 tot 40 tekens' };
      return { ok: true, bewoners: { ...b, bewoners: { ...b.bewoners, [a.id]: { ...x, naam } } } };
    }
    case 'aanwezigheid': {
      const x = bewoner(a.id);
      if (x == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      if (!mag(a.id)) return { ok: false, status: 403, reden: 'alleen je eigen, of als hoofdgebruiker' };
      const { bron: _oud, ...zonderBron } = x;
      if (a.bron == null || a.bron === x.aanwezigheid) return { ok: true, bewoners: { ...b, bewoners: { ...b.bewoners, [a.id]: a.bron == null ? { ...zonderBron, aanwezigheid: null } : x } } };
      const waar = bronVan(a.bron, x.haUser, x.id);
      if ('fout' in waar) return { ok: false, status: 400, reden: waar.fout };
      const nieuw: Bewoner = 'entiteit' in waar ? { ...x, aanwezigheid: bronId(x.id), bron: waar.entiteit } : { ...zonderBron, aanwezigheid: waar.aanwezigheid };
      return { ok: true, bewoners: { ...b, bewoners: { ...b.bewoners, [a.id]: nieuw } } };
    }
    case 'comfort': {
      const x = bewoner(a.id);
      if (x == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      if (!mag(a.id)) return { ok: false, status: 403, reden: 'alleen je eigen comfort, of als hoofdgebruiker' };
      if (hoofd?.id === a.id) return { ok: false, status: 400, reden: 'de hoofdgebruiker heeft altijd zijn eigen comfort' };
      const bewoners = { ...b, bewoners: { ...b.bewoners, [a.id]: { ...x, comfort: a.comfort } } };
      // Eigen, voor het eerst: begint als een kopie van de hoofdgebruiker.
      if (a.comfort === 'eigen' && comfort != null && comfort.profielen?.[a.id] == null) return { ok: true, bewoners, comfort: { ...comfort, profielen: { ...comfort.profielen, [a.id]: comfort.kamers } } };
      return { ok: true, bewoners };
    }
    case 'volgorde': {
      if (!beheert) return { ok: false, status: 403, reden: 'de volgorde zet de hoofdgebruiker' };
      if (a.volgorde.length !== b.volgorde.length || !a.volgorde.every((id) => b.bewoners[id] != null) || new Set(a.volgorde).size !== a.volgorde.length) return { ok: false, status: 400, reden: 'de volgorde noemt elke bewoner één keer' };
      // Een andere bovenaan is een andere hoofdgebruiker: dan gaat het comfort mee.
      if (a.volgorde[0] !== b.volgorde[0]) {
        const w = wisselHoofd(b, comfort, a.volgorde[0]!);
        return { ok: true, bewoners: { ...w.bewoners, volgorde: a.volgorde }, comfort: w.comfort };
      }
      return { ok: true, bewoners: { ...b, volgorde: a.volgorde } };
    }
    case 'hoofd': {
      if (!beheert) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      if (bewoner(a.id) == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      const w = wisselHoofd(b, comfort, a.id);
      return { ok: true, bewoners: w.bewoners, comfort: w.comfort };
    }
    case 'weg': {
      if (!mag(a.id)) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const w = haalWeg(b, comfort, a.id);
      if (w == null) return { ok: false, status: 400, reden: 'maak eerst een ander hoofdgebruiker' };
      return { ok: true, bewoners: w.bewoners, comfort: w.comfort };
    }
    case 'gast': {
      const x = bewoner(a.id);
      if (x == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      // Alleen de hoofdgebruiker zelf, ook niet een beheerder in Home Assistant (besluit 151).
      if (hoofd == null || ik?.id !== hoofd.id) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      if (a.gast && hoofd.id === a.id) return { ok: false, status: 400, reden: 'de hoofdgebruiker kan geen gast zijn' };
      // Zonder account geen bewoner (besluit 351): die kan niet inloggen, en heeft dus geen profiel.
      if (!a.gast && x.haUser == null) return { ok: false, status: 400, reden: 'zonder account kan iemand alleen gast zijn' };
      if (a.gast === (x.gast === true)) return { ok: true, bewoners: b };
      if (a.gast) {
        // Gast: uit de volgorde, en zonder eigen comfort; er blijft niets van hem bewaard.
        const { [a.id]: _eigen, ...profielen } = comfort?.profielen ?? {};
        const zonder: Bewoners = { ...b, volgorde: b.volgorde.filter((id) => id !== a.id), bewoners: { ...b.bewoners, [a.id]: { ...x, gast: true, comfort: 'volgt' } } };
        return { ok: true, bewoners: b.vasthouden?.id === a.id ? zonderVasthouden(zonder) : zonder, comfort: comfort ? { ...comfort, profielen } : null };
      }
      const { gast: _g, ...weerBewoner } = x;
      return { ok: true, bewoners: { ...b, volgorde: [...b.volgorde, a.id], bewoners: { ...b.bewoners, [a.id]: weerBewoner } } };
    }
    case 'tracker': {
      // Alleen de hoofdgebruiker zelf, zoals een gast bewoner maken (besluit 151 en 351).
      if (!isHoofd) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const naam = schoon(a.naam);
      if (naam === '' || naam.length > 40) return { ok: false, status: 400, reden: 'een naam van 1 tot 40 tekens' };
      const waar = bronVan(a.bron, null, null);
      if ('fout' in waar) return { ok: false, status: 400, reden: waar.fout };
      return { ok: true, bewoners: alsTrackerGast(b, naam, waar, nowMs) };
    }
    case 'samen': {
      if (!isHoofd) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const x = bewoner(a.id);
      const t = bewoner(a.met);
      if (x == null || t == null || x.id === t.id) return { ok: false, status: 404, reden: 'die gast is er niet' };
      if (!x.gast || x.haUser == null || !t.gast || t.haUser != null) return { ok: false, status: 400, reden: 'alleen een ingelogde gast met een gast die alleen een tracker heeft' };
      const { [x.id]: _weg, ...rest } = b.bewoners;
      return { ok: true, bewoners: { ...b, bewoners: { ...rest, [t.id]: { ...t, haUser: x.haUser, haNaam: x.haNaam } } } };
    }
    case 'scherm': {
      if (wie.userId == null) return { ok: false, status: 403, reden: 'log eerst in' };
      // Een tablet met een persoon in Home Assistant: geen bewoner, maar een scherm, en dat blijft het.
      const weg = ik ? haalWeg(b, comfort, ik.id) : { bewoners: b, comfort };
      if (weg == null) return { ok: false, status: 400, reden: 'maak eerst een ander hoofdgebruiker' };
      return { ok: true, bewoners: alsScherm(weg.bewoners, { userId: wie.userId, naam: wie.naam }, nowMs), comfort: weg.comfort };
    }
    case 'gastScherm': {
      // Alleen de hoofdgebruiker zelf, zoals een gast bewoner maken (besluit 151 en 401).
      if (!isHoofd) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const x = bewoner(a.id);
      if (x == null || !x.gast) return { ok: false, status: 404, reden: 'die gast is er niet' };
      // Een scherm is een account: wie alleen een tracker heeft, kan er geen zijn.
      if (x.haUser == null) return { ok: false, status: 400, reden: 'zonder account kan iemand geen scherm zijn' };
      const weg = haalWeg(b, comfort, x.id);
      if (weg == null) return { ok: false, status: 400, reden: 'die gast is er niet' };
      const scherm = alsScherm(weg.bewoners, { userId: x.haUser, naam: x.naam }, nowMs);
      // De naam die de hoofdgebruiker gaf blijft; die uit Home Assistant staat ernaast.
      const sc = scherm.schermen[x.haUser]!;
      return { ok: true, bewoners: { ...scherm, schermen: { ...scherm.schermen, [x.haUser]: { ...sc, ...(x.haNaam && x.haNaam !== x.naam ? { haNaam: x.haNaam } : {}) } } }, comfort: weg.comfort };
    }
    case 'accountScherm': {
      // Alleen de hoofdgebruiker zelf, en alleen een account dat Home Assistant nu kent en SunArc nog niet (besluit 402).
      if (!isHoofd) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const acc = vrij.find((v) => v.id === a.account);
      const bezet = acc != null && (b.schermen[acc.id] != null || Object.values(b.bewoners).some((y) => y.haUser === acc.id));
      if (acc == null || bezet) return { ok: false, status: 400, reden: 'dat account is er niet, of hoort al bij iemand' };
      return { ok: true, bewoners: alsScherm(b, { userId: acc.id, naam: acc.naam }, nowMs) };
    }
    case 'wat': {
      // Alleen de hoofdgebruiker zelf (besluit 151): die zegt vooraf of achteraf wat een profiel is (besluit 433).
      if (!isHoofd) return { ok: false, status: 403, reden: 'dat kan alleen de hoofdgebruiker' };
      const x = bewoner(a.id);
      if (x != null) {
        const nu = x.gast ? 'gast' : 'bewoner';
        if (a.soort === nu) return { ok: true, bewoners: b };
        if (x.id === hoofd.id) return { ok: false, status: 400, reden: 'maak eerst een ander hoofdgebruiker' };
        if (a.soort !== 'scherm') return voerUit(b, comfort, { actie: 'gast', id: x.id, gast: a.soort === 'gast' }, wie, occupancy, thuis, nowMs, accountVan, losse, vrij);
        // Een scherm loopt altijd langs gast: dan gaat ook een eigen comfort mee weg.
        const eerst = x.gast ? { ok: true as const, bewoners: b, comfort } : voerUit(b, comfort, { actie: 'gast', id: x.id, gast: true }, wie, occupancy, thuis, nowMs, accountVan, losse, vrij);
        if (!eerst.ok) return eerst;
        return voerUit(eerst.bewoners, eerst.comfort ?? comfort, { actie: 'gastScherm', id: x.id }, wie, occupancy, thuis, nowMs, accountVan, losse, vrij);
      }
      const sc = b.schermen[a.id];
      if (sc != null && a.soort === 'scherm') return { ok: true, bewoners: b };
      const acc = sc ? { userId: sc.haUser, naam: sc.haNaam ?? sc.naam } : vrij.filter((v) => v.id === a.id).map((v) => ({ userId: v.id, naam: v.naam }))[0];
      if (acc == null) return { ok: false, status: 400, reden: 'dat account is er niet, of hoort al bij iemand' };
      if (a.soort === 'scherm') return { ok: true, bewoners: alsScherm(b, acc, nowMs) };
      const { [acc.userId]: _was, ...schermen } = b.schermen;
      const zonder: Bewoners = { ...b, schermen };
      if (a.soort === 'gast') return { ok: true, bewoners: alsGast(zonder, acc, nowMs) };
      // Een bewoner met een eigen persoon in Home Assistant: het huis weet dan meteen of die thuis is.
      return { ok: true, bewoners: voegToe(zonder, acc, occupancy.find((o) => accountVan(o.id) === acc.userId)?.id ?? null, nowMs) };
    }
    /*
     * Een scherm beheren (besluit 149): de hoofdgebruiker, een beheerder, of het
     * scherm zelf. Weghalen maakt er geen bewoner van: bij de volgende pagina
     * vraagt dat account opnieuw wat het is.
     */
    case 'schermNaam': {
      const sc = b.schermen[a.id];
      if (sc == null) return { ok: false, status: 404, reden: 'dat scherm is er niet' };
      if (!beheert && wie.userId !== a.id) return { ok: false, status: 403, reden: 'een scherm beheert de hoofdgebruiker' };
      const naam = a.naam.trim().replace(/\s+/g, ' ');
      if (naam === '' || naam.length > 40) return { ok: false, status: 400, reden: 'een naam van 1 tot 40 tekens' };
      return { ok: true, bewoners: { ...b, schermen: { ...b.schermen, [a.id]: { ...sc, naam, haNaam: sc.haNaam ?? sc.naam } } } };
    }
    case 'schermOpties': {
      const sc = b.schermen[a.id];
      if (sc == null) return { ok: false, status: 404, reden: 'dat scherm is er niet' };
      if (!beheert && wie.userId !== a.id) return { ok: false, status: 403, reden: 'een scherm beheert de hoofdgebruiker' };
      return { ok: true, bewoners: { ...b, schermen: { ...b.schermen, [a.id]: { ...sc, opties: { ...sc.opties, ...a.opties } } } } };
    }
    case 'schermWeg': {
      if (b.schermen[a.id] == null) return { ok: false, status: 404, reden: 'dat scherm is er niet' };
      if (!beheert && wie.userId !== a.id) return { ok: false, status: 403, reden: 'een scherm beheert de hoofdgebruiker' };
      const { [a.id]: _weg, ...schermen } = b.schermen;
      return { ok: true, bewoners: { ...b, schermen } };
    }
    case 'vasthouden': {
      if (wie.userId == null) return { ok: false, status: 403, reden: 'log eerst in' };
      // Iedere bewoner en de wand kiezen wiens comfort geldt (besluit 169); een gast alleen als hij thuis is (besluit 351).
      if (ik?.gast && wie.gastThuis !== true) return { ok: false, status: 403, reden: 'als gast kies je dit alleen als je thuis bent' };
      if (a.id == null) return { ok: true, bewoners: zonderVasthouden(b) };
      if (bewoner(a.id) == null) return { ok: false, status: 404, reden: 'die bewoner is er niet' };
      return { ok: true, bewoners: { ...b, vasthouden: { id: a.id, home: [...thuis], sindsMs: nowMs } } };
    }
  }
}

/* ------------------------------------------------------ de export (151) */

/** Een naam zoals hij in een entiteit staat: "Noor" wordt "noor", "José" wordt "jose". */
function alsId(naam: string): string {
  return naam.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

/**
 * Welke namen er uit de export moeten (besluit 151), en waarmee: bewoners en
 * gasten op volgorde "Bewoner 1", "Bewoner 2", dan personen in Home Assistant
 * die geen bewoner zijn. Een naam ook zoals hij in een entiteit of een id
 * staat ("person.noor" wordt "person.bewoner_2"), zodat het logboek dezelfde
 * persoon dezelfde naam houdt.
 */
export function namenVoorExport(b: Bewoners, personen: readonly Persoon[]): [string, string][] {
  const paren = new Map<string, string>();
  let n = 0;
  const voeg = (namen: readonly string[], ids: readonly string[]) => {
    n += 1;
    for (const naam of namen) if (naam.trim() !== '' && !paren.has(naam.trim())) paren.set(naam.trim(), `Bewoner ${n}`);
    for (const id of ids) if (id !== '' && !paren.has(id)) paren.set(id, `bewoner_${n}`);
  };
  const volgorde = [...b.volgorde.map((id) => b.bewoners[id]).filter((x): x is Bewoner => x != null), ...Object.values(b.bewoners).filter((x) => !b.volgorde.includes(x.id))];
  const gehad = new Set<string>();
  for (const x of volgorde) {
    const p = personen.find((q) => q.userId != null && q.userId === x.haUser);
    if (p) gehad.add(p.entityId);
    const namen = [x.naam, ...(x.haNaam ? [x.haNaam, roepnaam(x.haNaam)] : []), ...(p ? [p.naam, roepnaam(p.naam)] : [])];
    voeg(namen, [x.id, ...namen.map(alsId), ...(p ? [p.entityId.slice('person.'.length)] : [])]);
  }
  for (const p of personen) {
    if (gehad.has(p.entityId)) continue;
    voeg([p.naam, roepnaam(p.naam)], [p.entityId.slice('person.'.length), alsId(p.naam), alsId(roepnaam(p.naam))]);
  }
  return [...paren];
}
