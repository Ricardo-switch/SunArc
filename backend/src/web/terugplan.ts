/**
 * Het terugplan (besluit 363): wat er per apparaat terug moet als SunArc
 * uitvalt. De integratie in Home Assistant bewaart dit plan en denkt zelf niet
 * na over de regeling.
 *
 * Een zuivere berekening: alles komt binnen als invoer, en er gaat niets naar
 * Home Assistant. Bij elke opdracht staat ook wat SunArc het laatst zette. Wijkt
 * het apparaat daarvan af, dan deed de bewoner iets en blijft het zoals het is.
 *
 * Twee regels gaan boven de rest: de hoofdverwarming gaat nooit uit, en wat
 * gevaarlijk of onbekend is gaat nooit vanzelf aan.
 */

import { createHash } from 'node:crypto';

import type { Action, Actuator, Mode, SiteConfig, Zone } from '../core/model.js';
import { isHandsOff } from '../core/model.js';
import type { Heater } from './aansluiting.js';
import type { HandTerug } from './hand.js';
import type { StekkerTerug } from './stekkerhand.js';

/** Waar de hoofdverwarming bij uitval minstens op staat, in °C; per huis aan te passen. */
export const MINSTENS_C = 18;
/** Een airco als hoofdverwarming die uit stond, gaat alleen weer aan als het buiten kouder is, in °C. */
export const AIRCO_AAN_ONDER_C = 16;

/** Een verwarming voor het hele huis: elke kamer heeft dan een hoofdverwarming. */
const CENTRAAL: ReadonlySet<Heater> = new Set<Heater>(['cv', 'warmtepomp', 'hybride', 'stadsverwarming']);
/** Alleen deze soorten kunnen in het plan staan. */
export const TERUG_ENTITEIT = /^(climate|switch)\.[a-z0-9_]+$/;
/** Alleen hier leest het vangnet de buitentemperatuur. */
export const BUITEN_ENTITEIT = /^(sensor|weather)\.[a-z0-9_]+$/;

/** Alleen deze standen kunnen in het plan staan; koelen nooit. */
export const TERUG_STANDEN = ['off', 'on', 'heat', 'heat_cool', 'auto'] as const;
export type TerugStand = (typeof TERUG_STANDEN)[number];
type VerwarmStand = Extract<TerugStand, 'heat' | 'heat_cool' | 'auto'>;
const VERWARMT: readonly VerwarmStand[] = ['heat', 'heat_cool', 'auto'];
export type TerugWaarom = 'hoofdverwarming' | 'weer-aan' | 'vakantie' | 'elektrisch' | 'airco-uit' | 'met-de-hand' | 'stekker-op-zon';
export type TerugOpenReden =
  | 'soort-onbekend'
  | 'stand-onbekend'
  | 'kan-niet-verwarmen'
  | 'hoofdverwarming-onbekend'
  | 'bron-onbekend'
  | 'knop'
  | 'niet-vanzelf-aan';

export interface TerugDoe {
  /** Weg: de stand blijft, alleen het doel verandert. */
  readonly stand?: TerugStand;
  /** Precies dit doel, in °C. */
  readonly doelC?: number;
  /** Minstens dit doel: staat het hoger, dan blijft het zo. Alleen bij wie al verwarmde. */
  readonly minstensC?: number;
}

/**
 * Alleen doen als het buiten kouder is. De integratie meet dat tijdens de uitval
 * zelf: de temperatuur van het laatste besluit kan dan dagen oud zijn.
 */
export interface TerugBuiten {
  readonly entiteit: string;
  readonly onderC: number;
}

export interface TerugOpdracht {
  readonly entiteit: string;
  readonly gezet: TerugGezet;
  readonly doe: TerugDoe;
  /** Null is meteen bij uitval; anders pas vanaf dan (epoch-ms). */
  readonly vanafMs: number | null;
  readonly waarom: TerugWaarom;
  /** Weg: altijd doen. */
  readonly buiten?: TerugBuiten;
  /** Alleen met `buiten`: wat er meteen gebeurt zolang het te warm is. Weg: nog niets. */
  readonly anders?: TerugDoe;
  /**
   * Een hoofdverwarming: blijven proberen en op kou blijven wachten, tot SunArc
   * hervat of de bewoner iets verandert. Weg: hooguit een uur proberen, en niet
   * wachten. Zo is het ook in een huis met een oude regeling, want die beslist
   * na het ingrijpen.
   */
  readonly blijf?: true;
  /**
   * De integratie voert deze opdracht echt uit (besluit 451): het apparaat staat
   * in een kamer die SunArc regelt. Weg: alleen meekijken, want dan stuurt de
   * oude regeling of de bewoner.
   */
  readonly echt?: true;
  /**
   * Ook dit telt als "zoals SunArc het zette": de stand van vóór de laatste
   * opdracht. Valt SunArc uit terwijl die opdracht nog onderweg is, dan lijkt het
   * apparaat anders bijgesteld door de bewoner, en bleef het zo staan.
   */
  readonly ook?: TerugGezet;
}

/** Wat SunArc het laatst zette. Een lege lijst standen telt elke stand, dan beslist het doel. */
export interface TerugGezet {
  readonly standen: readonly string[];
  readonly doelC?: number;
}

export interface TerugOpen {
  readonly entiteit: string;
  readonly reden: TerugOpenReden;
  /** Zolang dit open staat, is het plan niet volledig. */
  readonly blokkeert: boolean;
}

export interface Terugplan {
  /** Verandert alleen als de inhoud verandert; daarmee bevestigt de integratie het plan. */
  readonly nr: string;
  readonly opdrachten: readonly TerugOpdracht[];
  readonly open: readonly TerugOpen[];
  readonly volledig: boolean;
}

export interface TerugInvoer {
  readonly config: SiteConfig;
  /** Per apparaat (id uit de configuratie) wat SunArc het laatst zette. */
  readonly laatst: Readonly<Record<string, { readonly action: Action | null; readonly setpointC: number | null }>>;
  /** Apparaten die de bewoner overnam (besluit 74). */
  readonly overgenomen: ReadonlySet<string>;
  readonly modus: Mode;
  /**
   * Waar het vangnet buiten meet, of null als dat nergens kan. Undefined is nog
   * niet bekend, zoals vlak na een start: dan is een plan dat ervan afhangt niet
   * volledig. Nooit de temperatuur zelf: dan verandert het plan steeds.
   */
  readonly buiten: string | null | undefined;
  /** Staat er een oude regeling naast SunArc? Die beslist na het ingrijpen. */
  readonly oudeRegeling: boolean;
  readonly minstensC: number;
  /** De verwarming van het huis (besluit 122), of null als die niet bekend is. */
  readonly verwarming: Heater | null;
  /** Apparaten (id uit de configuratie) die elektrisch verwarmen. */
  readonly elektrisch: ReadonlySet<string>;
  /** De standen die een entiteit kent (`hvac_modes`), of null als dat niet bekend is. */
  readonly modi: (entiteit: string) => readonly string[] | null;
  readonly hand: readonly HandTerug[];
  readonly stekkers: readonly StekkerTerug[];
  /** De schakelaars die SunArc op zon aanzette. */
  readonly opZon: readonly string[];
  /** Mag deze schakelaar vanzelf weer aan? Alleen bij een apparaat waar dat veilig is. */
  readonly magAan: (entiteit: string) => boolean;
  /**
   * De apparaten (id uit de configuratie) die SunArc echt regelt (besluit 451).
   * Leeg of weg: SunArc kijkt mee, en het plan is alleen om te vergelijken.
   */
  readonly geregeld?: ReadonlySet<string>;
  /** Per apparaat (id) de stand van vóór de laatste opdracht, zolang die nog onderweg is. */
  readonly vorig?: Readonly<Record<string, { readonly action: Action | null; readonly setpointC: number | null }>>;
  /** Per entiteit hoe hij stond voor SunArc de kamer ging regelen; telt alleen zonder oude regeling. */
  readonly voor?: Readonly<Record<string, VoorStand>>;
}

/** Hoe een apparaat stond voor SunArc begon, in de woorden van Home Assistant. */
export interface VoorStand {
  readonly stand: string;
  readonly doelC: number | null;
}

export function terugplan(i: TerugInvoer): Terugplan {
  const opdrachten = new Map<string, TerugOpdracht>();
  const open = new Map<string, TerugOpen>();
  // Regelt SunArc al ergens, dan telt alleen wat daar bij hoort: een kamer die nog
  // meekijkt en niet volledig is, mag het teken voor de rest niet ongeldig maken.
  const echt = new Set(i.config.actuators.filter((a) => i.geregeld?.has(a.id)).map((a) => a.ref.id));
  const isEcht = (entiteit: string): { readonly echt?: true } => (echt.has(entiteit) ? { echt: true } : {});
  const zetOpen = (entiteit: string, reden: TerugOpenReden, blokkeert: boolean) =>
    open.set(`${entiteit} ${reden}`, { entiteit, reden, blokkeert: blokkeert && (echt.size === 0 || echt.has(entiteit)) });
  /** De eerste opdracht voor een entiteit wint: met de hand staat daarom vóór de regeling. */
  const voegToe = (o: TerugOpdracht) => {
    if (TERUG_ENTITEIT.test(o.entiteit) && !opdrachten.has(o.entiteit)) opdrachten.set(o.entiteit, o);
  };

  // Met de hand, precies zoals hand.ts het zelf terugzet.
  for (const t of i.hand) {
    if (t.knop) zetOpen(t.knop, 'knop', false);
    if (t.thermostaat && t.terug != null) {
      voegToe({ entiteit: t.id, gezet: { standen: [], ...doel(t.gezet) }, doe: { doelC: t.terug }, vanafMs: t.totMs, waarom: 'met-de-hand' });
    }
    if (!t.direct) continue;
    if (t.modus === 'aan') {
      voegToe({ entiteit: t.id, gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: t.totMs, waarom: 'met-de-hand' });
      continue;
    }
    const actuator = i.config.actuators.find((a) => a.ref.id === t.id);
    const warm = t.geregeld && actuator ? (verwarmStand(i, actuator) ?? 'heat') : 'heat';
    const gezet = t.hvac ? { standen: [t.hvac] } : { standen: [t.modus === 'koelen' ? 'cool' : warm], ...doel(t.gezet) };
    const aan = actuator && !isHandsOff(i.modus) ? weerAan(i, actuator) : null;
    if (typeof aan === 'string') zetOpen(t.id, aan, true);
    else {
      voegToe({
        entiteit: t.id,
        gezet,
        doe: aan?.doe ?? { stand: 'off' },
        vanafMs: t.totMs,
        waarom: 'met-de-hand',
        ...(aan?.buiten ? { buiten: aan.buiten, anders: { stand: 'off' } } : {}),
        ...blijf(i, aan != null),
        ...(t.geregeld ? isEcht(t.id) : {}),
      });
    }
  }

  // Stekkers met de hand. Zette SunArc hem eerder op zon aan, dan was hij daarvóór uit.
  const opZon = new Set(i.opZon);
  for (const t of i.stekkers) {
    const zon = opZon.delete(t.actuator);
    const naar = zon ? false : (t.was ?? !t.aan);
    if (naar === t.aan) continue;
    if (naar && !i.magAan(t.actuator)) {
      zetOpen(t.actuator, 'niet-vanzelf-aan', false);
      continue;
    }
    voegToe({
      entiteit: t.actuator,
      gezet: { standen: [t.aan ? 'on' : 'off'] },
      doe: { stand: naar ? 'on' : 'off' },
      vanafMs: t.totMs,
      waarom: zon && t.was !== false ? 'stekker-op-zon' : 'met-de-hand',
    });
  }
  for (const entiteit of opZon) {
    voegToe({ entiteit, gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: null, waarom: 'stekker-op-zon' });
  }

  // Wat de regeling zette.
  for (const a of i.config.actuators) {
    const entiteit = a.ref.id;
    if (!/^climate\.[a-z0-9_]+$/.test(entiteit)) {
      zetOpen(entiteit, 'soort-onbekend', true);
      continue;
    }
    const laatst = i.laatst[a.id];
    if (!laatst || isHandsOff(i.modus) || i.overgenomen.has(a.id) || opdrachten.has(entiteit)) continue;
    if (laatst.action == null) {
      if (laatst.setpointC != null) zetOpen(entiteit, 'stand-onbekend', true);
      continue;
    }
    const terug = klimaat(i, a, laatst.action, laatst.setpointC);
    if (typeof terug === 'string') zetOpen(entiteit, terug, true);
    else if (terug) {
      if (terug.open) zetOpen(entiteit, terug.open, true);
      voegToe({
        entiteit,
        gezet: { standen: standenVan(i, a, laatst.action), ...(laatst.action === 'off' ? {} : doel(laatst.setpointC)) },
        doe: terug.hoofd ? alsVoorheen(i, a, terug.doe) : terug.doe,
        vanafMs: null,
        waarom: terug.waarom,
        ...(terug.buiten ? { buiten: terug.buiten } : {}),
        ...(terug.anders ? { anders: terug.anders } : {}),
        ...blijf(i, terug.hoofd),
        ...isEcht(entiteit),
        ...ookVan(i, a, laatst),
      });
    }
  }

  // Een kamer waarvan de hoofdverwarming niet bekend is, mag SunArc niet regelen.
  if (!centraal(i)) {
    for (const z of i.config.zones) {
      if (!verwarmt(z)) continue;
      const apparaten = i.config.actuators.filter((a) => z.actuatorIds.includes(a.id) && a.capabilities.canHeat);
      if (apparaten.some((a) => a.role === 'primary')) continue;
      for (const a of apparaten) zetOpen(a.ref.id, 'hoofdverwarming-onbekend', true);
    }
  }

  const lijst = [...opdrachten.values()].sort((a, b) => volgorde(a.entiteit, b.entiteit));
  const openLijst = [...open.values()].sort((a, b) => volgorde(`${a.entiteit} ${a.reden}`, `${b.entiteit} ${b.reden}`));
  return {
    nr: createHash('sha256').update(JSON.stringify([lijst, openLijst])).digest('hex').slice(0, 12),
    opdrachten: lijst,
    open: openLijst,
    volledig: !openLijst.some((o) => o.blokkeert),
  };
}

/* -------------------------------------------------------------- klimaat */

type WeerAan = { readonly doe: TerugDoe; readonly buiten?: TerugBuiten };
/** Waarom het plan niet volledig is. */
type NietVolledig = Extract<TerugOpenReden, 'kan-niet-verwarmen' | 'bron-onbekend'>;
type KlimaatTerug = WeerAan & {
  readonly waarom: TerugWaarom;
  /** Houdt dit de hoofdverwarming aan? */
  readonly hoofd: boolean;
  readonly anders?: TerugDoe;
  /** Deze opdracht gaat door, maar het plan is niet volledig. */
  readonly open?: NietVolledig;
};

/** De veilige opdracht na wat SunArc het laatst deed; null als er niets terug hoeft. */
function klimaat(i: TerugInvoer, a: Actuator, action: Action, setpointC: number | null): KlimaatTerug | NietVolledig | null {
  if (action === 'cool') return naKoelen(i, a);
  if (!isHoofdverwarming(a)) return action === 'off' ? null : UIT;

  if (i.elektrisch.has(a.id) && andereHoofdverwarming(i, a)) {
    if (action === 'off') return null;
    const nachtC = nachtdoel(i, a);
    if (setpointC != null && setpointC <= nachtC) return null;
    const stand = verwarmStand(i, a);
    return stand ? { doe: { stand, doelC: nachtC }, waarom: 'elektrisch', hoofd: false } : 'kan-niet-verwarmen';
  }

  if (i.modus === 'vakantie' && action === 'heat') return null;
  // Een airco op stand-by is hetzelfde als een airco die uit is.
  if (action === 'off' || (action === 'standby' && (i.modus === 'vakantie' || a.capabilities.canCool))) {
    const aan = weerAan(i, a);
    return aan == null || typeof aan === 'string' ? aan : { ...aan, waarom: i.modus === 'vakantie' ? 'vakantie' : 'weer-aan', hoofd: true };
  }
  const stand = verwarmStand(i, a);
  if (!stand) return 'kan-niet-verwarmen';
  return { doe: { stand, minstensC: binnen(a, i.minstensC) }, waarom: 'hoofdverwarming', hoofd: true };
}

/**
 * Zonder oude regeling gaat een thermostaat terug naar hoe hij stond voor SunArc
 * begon: zijn eigen schema, of zijn doel. Nooit lager dan de ondergrens. Bij
 * vakantie geldt het vakantiedoel, en een airco volgt zijn eigen regels.
 */
function alsVoorheen(i: TerugInvoer, a: Actuator, doe: TerugDoe): TerugDoe {
  const was = i.voor?.[a.ref.id];
  if (!was || i.oudeRegeling || i.modus === 'vakantie' || a.capabilities.canCool) return doe;
  if (was.stand === 'auto' && (i.modi(a.ref.id) ?? []).includes('auto')) return { stand: 'auto' };
  if (!(VERWARMT as readonly string[]).includes(was.stand) || was.doelC == null || doe.stand == null) return doe;
  return { stand: doe.stand, doelC: binnen(a, Math.max(was.doelC, i.minstensC)) };
}

/** De stand van vóór een opdracht die nog onderweg is (besluit 451), alleen als die anders is. */
function ookVan(i: TerugInvoer, a: Actuator, laatst: { readonly action: Action | null; readonly setpointC: number | null }): { readonly ook?: TerugGezet } {
  const v = i.geregeld?.has(a.id) ? i.vorig?.[a.id] : undefined;
  if (!v?.action || (v.action === laatst.action && v.setpointC === laatst.setpointC)) return {};
  return { ook: { standen: standenVan(i, a, v.action), ...(v.action === 'off' ? {} : doel(v.setpointC)) } };
}

const UIT: KlimaatTerug = { doe: { stand: 'off' }, waarom: 'airco-uit', hoofd: false };

/**
 * Wie koelde, gaat uit. Is hij de hoofdverwarming, met een verwarmingsdoel, dan
 * gelden daarna de regels voor kou. Kan dat niet, dan gaat hij nog steeds uit.
 */
function naKoelen(i: TerugInvoer, a: Actuator): KlimaatTerug {
  const aan = weerAan(i, a);
  if (aan == null) return UIT;
  if (typeof aan === 'string') return { ...UIT, open: aan };
  return { ...aan, ...(aan.buiten ? { anders: UIT.doe } : {}), waarom: 'airco-uit', hoofd: true };
}

/** Alleen een hoofdverwarming blijft het vangnet proberen, en niet als een oude regeling daarover gaat. */
const blijf = (i: TerugInvoer, hoofd: boolean): { readonly blijf?: true } => (hoofd && !i.oudeRegeling ? { blijf: true } : {});

/**
 * Hoe de hoofdverwarming weer aan gaat, of null als dat niet hoeft. Een airco
 * pas als het vangnet buiten kou meet. Kan het nergens meten, dan gaat hij wel
 * aan: een koud huis is erger dan even verwarmen.
 */
function weerAan(i: TerugInvoer, a: Actuator): WeerAan | NietVolledig | null {
  if (!isHoofdverwarming(a)) return null;
  if (i.elektrisch.has(a.id) && andereHoofdverwarming(i, a)) return null;
  if (a.capabilities.canCool && !zonesVan(i, a).some((z) => doelTelt(z, i.modus))) return null;
  const stand = verwarmStand(i, a);
  if (!stand) return 'kan-niet-verwarmen';
  if (a.capabilities.canCool && i.buiten === undefined) return 'bron-onbekend';
  const buiten = a.capabilities.canCool && i.buiten != null ? { buiten: { entiteit: i.buiten, onderC: AIRCO_AAN_ONDER_C } } : {};
  if (i.modus !== 'vakantie') return { doe: aanOp(i, a, stand), ...buiten };
  const doelen = zonesVan(i, a).flatMap((z) => z.setpoints.vakantie.heat ?? []);
  return { doe: { stand, doelC: binnen(a, doelen.length ? Math.max(...doelen) : a.capabilities.setpointRange[0]) }, ...buiten };
}

/**
 * Aanzetten wat niet verwarmde. Kan het apparaat ook koelen, dan kan het nog een
 * hoog koeldoel onthouden: dan precies de ondergrens, nooit "stond het hoger,
 * dan blijft het zo".
 */
const aanOp = (i: TerugInvoer, a: Actuator, stand: VerwarmStand): TerugDoe =>
  a.capabilities.canCool ? { stand, doelC: binnen(a, i.minstensC) } : { stand, minstensC: binnen(a, i.minstensC) };

/** Verwarmen in de stand die het apparaat kent. Kan het koelen, dan alleen `heat`: de rest kan ook gaan koelen. */
export function verwarmStand(i: Pick<TerugInvoer, 'modi'>, a: Actuator): VerwarmStand | null {
  const modi = i.modi(a.ref.id) ?? [];
  const kan: readonly VerwarmStand[] = a.capabilities.canCool ? ['heat'] : ['heat', 'heat_cool', 'auto'];
  return kan.find((s) => modi.includes(s)) ?? null;
}

/** De standen waarin Home Assistant het apparaat laat zien na deze actie van SunArc. */
function standenVan(i: TerugInvoer, a: Actuator, action: Action): readonly string[] {
  if (action === 'off' || action === 'cool') return [action];
  const heat = verwarmStand(i, a) ?? 'heat';
  if (action === 'heat') return [heat];
  return [...(a.capabilities.canHeat ? [heat] : []), ...(a.capabilities.canCool ? ['cool'] : [])];
}

const isHoofdverwarming = (a: Actuator): boolean => a.role === 'primary' && a.capabilities.canHeat;
const zonesVan = (i: TerugInvoer, a: Actuator): readonly Zone[] => i.config.zones.filter((z) => z.actuatorIds.includes(a.id));
/** Heeft deze kamer ergens een verwarmingsdoel, in welk dagdeel dan ook? */
const verwarmt = (z: Zone): boolean => Object.values(z.setpoints).some((s) => s.heat != null);
/** Een verwarmingsdoel waarvoor een airco weer aan mag: elk gewoon dagdeel telt, dat van vakantie alleen bij vakantie. */
const doelTelt = (z: Zone, modus: Mode): boolean =>
  Object.entries(z.setpoints).some(([dagdeel, s]) => s.heat != null && (dagdeel !== 'vakantie' || modus === 'vakantie'));

/** Een verwarming voor het hele huis: opgegeven door de bewoner, of een thermostaat of radiatorknop die alleen verwarmt. */
const centraal = (i: TerugInvoer): boolean =>
  (i.verwarming != null && CENTRAAL.has(i.verwarming)) ||
  i.config.actuators.some((a) => isHoofdverwarming(a) && !a.capabilities.canCool && !i.elektrisch.has(a.id));

const andereHoofdverwarming = (i: TerugInvoer, a: Actuator): boolean =>
  centraal(i) || i.verwarming === 'airco' || i.config.actuators.some((b) => b.id !== a.id && isHoofdverwarming(b) && !i.elektrisch.has(b.id));

function nachtdoel(i: TerugInvoer, a: Actuator): number {
  const doelen = zonesVan(i, a).flatMap((z) => z.setpoints.nacht.heat ?? z.setpoints.afwezig.heat ?? []);
  return binnen(a, doelen.length ? Math.max(...doelen) : a.capabilities.setpointRange[0]);
}

function binnen(a: Actuator, c: number): number {
  const [min, max] = a.capabilities.setpointRange;
  return Math.min(max, Math.max(min, c));
}

const doel = (c: number | null | undefined): { readonly doelC?: number } => (c == null ? {} : { doelC: c });
/** Vaste volgorde op teken, zodat het nummer niet van de taal van de computer afhangt. */
const volgorde = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
