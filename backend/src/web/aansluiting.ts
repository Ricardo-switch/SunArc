/**
 * De zon en je aansluiting (besluit 103, schets Onboarding-Zon).
 *
 * Een paar dingen haalt de app niet uit Home Assistant: waar de panelen liggen,
 * hoe zwaar de hoofdzekering is, welk stroomcontract je hebt, en of een
 * apparaat dat op afstand kan starten op zon mag beginnen. Die vraagt de app,
 * en de antwoorden staan in `aansluiting.json` naast de dataset.
 *
 * De regeling leest mee: de zekering wordt met de gevonden stroommeters het
 * stroombudget (78), en een apparaat op zon dat de configuratie niet noemt,
 * wordt uitstelbaar (98). De zekering uit de app gaat voor die uit de
 * configuratie (besluit 117): de app is waar je hem instelt. Dat gebeurt bij
 * het starten van de dienst; een nieuw antwoord gaat in bij de volgende start.
 *
 * De pagina stuurt alleen antwoorden. Welke stroommeters en apparaten erbij
 * horen, zoekt deze kant zelf op in Home Assistant, zoals bij de onboarding
 * (besluit 42): de pagina noemt nooit een entiteit.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';
import type { SiteConfig } from '../core/model.js';
import type { Lang } from './assistant.js';
import { PLUG_MAX_W, heatStoreConfig, type FoundHeatStore } from './buffers-vinden.js';
import { tekening, type Tekening } from './daken-tekening.js';
import { metMeting, nuPerVlak, type Achter, type VlakStand, type Verdeling } from './meten-vlakken.js';
import type { SunPosition } from '../core/sun.js';
import { leesDaken, piekVan, type Daken, type DakVlak, type Gebouw, type KaartDakvlak, type KaartStand } from './daken.js';
import { leesAccu, leesLaden, type AccuKeuze, type AccuView, type LadenKeuze, type LadenView } from './opslag.js';
import { VOORKANT_ZON, aantalVan, dakUitAanpassing, dakUitMeting, dakenNu, liggingView, type Dak, type LiggingView, type Meting, type VoorkantZon } from './ligging.js';
import { perTaal } from '../taal/index.js';
import { komma } from '../taal/getal.js';
import { kies, nieuwErbij, schrijfSamen, vulAan } from './naast.js';

export const CONNECTION_FILE = 'aansluiting.json';

/** Waar de panelen liggen; `geen` is een huis zonder panelen (besluit 158). */
export const PANEL_SIDES = ['voorkant', 'achterkant', 'beide', 'plat', 'weetniet', 'geen'] as const;
export type PanelSide = (typeof PANEL_SIDES)[number];
export const TARIFFS = ['vast', 'dynamisch', 'weetniet'] as const;
export type Tariff = (typeof TARIFFS)[number];
/**
 * Waar de warmte vandaan komt (besluit 122, 397). `airco`: het huis verwarmt alleen met airco's (besluit 342); dan
 * geen ketel en geen cv-onderdelen. `elektrisch`: infraroodpanelen, een elektrische vloer of kachels. "Weet ik niet"
 * is weg (besluit 397): een oud bestand met `weetniet` leest als nog niet gekozen.
 */
export const HEATERS = ['cv', 'warmtepomp', 'hybride', 'stadsverwarming', 'elektrisch', 'airco'] as const;
export type Heater = (typeof HEATERS)[number];
/** Wat er bij elektrisch verwarmen hoort (besluit 397); meer kan. */
export const ELEKTRISCH = ['infrarood', 'vloer', 'kachels'] as const;
export type Elektrisch = (typeof ELEKTRISCH)[number];
/** De prijs van een GJ warmte uit een warmtenet, in euro, zonder vastrecht (besluit 397). */
export const GJ_PRIJS = { min: 1, max: 200 } as const;
/** Onder welke buitentemperatuur een hybride op gas stookt, in °C (besluit 397). */
export const OMSLAG_C = { min: -20, max: 15, standaard: 2 } as const;
/**
 * De verwarming (besluit 122), met de thermostaat die de ketel stuurt (besluit
 * 167), zoals een Nest: daar gaan de radiatoren mee aan. Weg of null: de app
 * stelt er een voor uit Home Assistant; "geen" is: er is er geen.
 */
export interface Verwarming {
  readonly soort: Heater | null;
  readonly aanvoerC: number | null;
  readonly thermostaat?: string | null;
  /** Stadsverwarming: euro per GJ, zonder vastrecht. */
  readonly eurPerGj?: number;
  /** Hybride: onder deze buitentemperatuur stookt de ketel; weg is 2°. */
  readonly omslagC?: number;
  /** Elektrisch: wat er is. */
  readonly elektrisch?: readonly Elektrisch[];
}
/** De aanvoertemperatuur die op een ketel of warmtepomp kan staan, in °C. */
export const SUPPLY_C = { min: 25, max: 90 } as const;

export interface Fuse {
  readonly fasen: 1 | 3;
  readonly ampere: number;
}

export interface FoundPhase {
  readonly id: 'L1' | 'L2' | 'L3';
  /** De stroommeter (A); zonder die het vermogen op de fase (W). Eén van de twee. */
  readonly current?: string;
  readonly power?: string;
  readonly voltage?: string;
}

/** Een meter op één fase om uit te kiezen: stroom in A of vermogen in W. */
export interface FoundPhaseMeter {
  readonly id: string;
  readonly naam: string;
  readonly fase: 1 | 2 | 3;
  readonly eenheid: 'A' | 'W';
  /** Wat hij nu zegt; null als hij niets geeft. */
  readonly waarde: number | null;
}

/** De keuze van de bewoner: per fase welke meter. */
export type FaseKeuze = Partial<Record<FoundPhase['id'], string>>;

export type ApplianceKind = 'droger' | 'wasmachine' | 'vaatwasser' | 'apparaat';

export interface FoundAppliance {
  readonly id: string;
  readonly naam: string;
  readonly soort: ApplianceKind;
  readonly remoteStart: string;
  readonly operationState?: string;
  readonly programDuration?: string;
  /** Hoe lang het programma nog duurt (of de eindtijd), en de voortgang in procent (besluit 167). */
  readonly remainingTime?: string;
  readonly programProgress?: string;
  /** Wat hij ongeveer vraagt als hij verwarmt; een schatting per soort. */
  readonly estimatedW: number;
}

export interface ConnectionAnswers {
  readonly versie: 1;
  /**
   * Bij panelen op beide kanten het aantal per kant; `aantal` is dan de som, als
   * beide bekend zijn. Anders alleen `aantal`.
   */
  readonly panelen: {
    readonly ligging: PanelSide | null;
    readonly aantal: number | null;
    readonly voorkant: number | null;
    readonly achterkant: number | null;
  };
  readonly zekering: Fuse | 'weetniet' | null;
  readonly tarief: Tariff | null;
  /**
   * De verwarming (besluit 122): wat het is, en de aanvoertemperatuur die op de
   * ketel staat, als de bewoner die weet. Voor het thermisch model: een lagere
   * aanvoer verwarmt een kamer langzamer.
   */
  readonly verwarming?: Verwarming;
  /**
   * Hoe de panelen liggen (besluit 157): wanneer de zon op de voorkant schijnt,
   * en wat de bewoner van de meting bevestigde of verbeterde. Weg of null: nog
   * niet bevestigd; dan geldt de configuratie, de meting of een schatting.
   */
  readonly voorkantZon?: VoorkantZon | null;
  readonly dak?: Dak | null;
  /**
   * Panelen op een ander dak dan het huis (besluit 187): de garage, de carport
   * of het tuinhuis, met hun aantal. Voor de tekening en de lijst; de meting
   * van de ligging blijft over het huis gaan.
   */
  readonly elders?: Elders;
  /**
   * Daken en panelen (besluit 254): elk vlak apart. Weg of null: de vlakken
   * volgen uit `panelen`, `dak` en `elders`. Bewaard gaat het daarvoor.
   */
  readonly daken?: Daken | null;
  /** De stroommeters zoals bij het bewaren gevonden, zodat de regeling ze bij het starten kent. */
  readonly fasen: readonly FoundPhase[];
  /** Per fase de meter die de bewoner koos; weg is wat de dienst vond. */
  readonly faseKeuze?: FaseKeuze;
  readonly apparaten: readonly (FoundAppliance & { readonly opZon: boolean })[];
  /**
   * De boiler en de jacuzzi (besluit 186) en de slimme stekkers (besluit 264):
   * gevonden, en of ze op zon mogen. `opgegevenW` is wat de bewoner opgaf bij
   * een stekker zonder eigen meter; `bedienen` of SunArc hem mag schakelen
   * (besluit 265), weg is nee; `minimum` hoe lang hij per dag minstens aan
   * moet, en uiterlijk wanneer (besluit 267), weg is alleen op zon.
   */
  readonly buffers?: readonly (FoundHeatStore & { readonly opZon: boolean; readonly opgegevenW?: number; readonly bedienen?: boolean; readonly minimum?: StekkerMinimum })[];
  /**
   * Apparaten uit de configuratie die de bewoner uitzette (besluit 167): die
   * starten niet meer op zon. Eerst stond daar alleen "Aan".
   */
  readonly opZonUit?: readonly string[];
  /**
   * De netmeter die de bewoner koos (testerronde, november 2026): het vermogen
   * van nu in W of kW, negatief bij teruglevering; of twee sensoren, afname en
   * teruglevering, zoals DSMR ze geeft. Weg of null: wat de configuratie zegt.
   */
  readonly netmeter?: Netmeter | null;
  /** De omvormers die de bewoner koos, opgeteld tot de opbrengst van nu. Weg of leeg: de configuratie. */
  readonly omvormers?: readonly string[];
  /**
   * Auto en laadpaal (besluit 259): wat de bewoner uitzette of zelf koos, en
   * per auto de accu, de laadpaal en de plek. Weg of null: wat de app vond.
   */
  readonly laden?: LadenKeuze | null;
  /**
   * Energie › Thuisaccu (besluit 271): wat de bewoner uitzette of zelf koos,
   * en per accu welke sensor wat is. Weg of null: wat de app vond.
   */
  readonly accu?: AccuKeuze | null;
}

export interface Netmeter {
  readonly afname: string;
  readonly terug: string | null;
}

/** Een sensor met een vermogen van nu, om als netmeter of omvormer te kiezen. */
export interface FoundPower {
  readonly id: string;
  readonly naam: string;
  /** Wat hij nu zegt, in W (ook als de sensor kW geeft); null als hij niets geeft. */
  readonly w: number | null;
  /** Waar hij op lijkt: het net, teruglevering of de panelen. */
  readonly rol: 'net' | 'terug' | 'zon' | null;
  /** Het apparaat in Home Assistant waar hij bij hoort, zoals "Dak · SolarEdge" (ronde Energie). */
  readonly apparaat?: string | null;
  /** De teller in kWh van hetzelfde apparaat: wat de panelen in totaal leverden. */
  readonly teller?: string | null;
}

/** De andere daken met panelen (besluit 187). */
export const ELDERS_PLEKKEN = ['garage', 'carport', 'tuinhuis'] as const;
export type Elders = Partial<Record<(typeof ELDERS_PLEKKEN)[number], number>>;

/* ------------------------------------------------------------ herkennen */

const PHASE = /(?:phase|fase)[ _-]?([123])(?![0-9])|(?:^|[^a-z0-9])l([123])(?:[^a-z0-9]|$)/i;
const GRID_METER = /p1|dsmr|grid|slimme[ _-]?meter|smart[ _-]?meter|homewizard|(?:^|[^a-z0-9])net(?:[^a-z0-9]|$)/i;

function label(s: HaEntityState): string {
  const name = s.attributes['friendly_name'];
  return `${s.entity_id} ${typeof name === 'string' ? name : ''}`;
}

function phaseOf(s: HaEntityState): 1 | 2 | 3 | null {
  const m = PHASE.exec(label(s));
  const n = Number(m?.[1] ?? m?.[2]);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

const isUnit = (s: HaEntityState, deviceClass: string, unit: string) =>
  s.entity_id.startsWith('sensor.') && (s.attributes['device_class'] === deviceClass || s.attributes['unit_of_measurement'] === unit);

/**
 * De stroom (en spanning) per fase van de slimme meter.
 *
 * Een fase telt alleen als er één duidelijke kandidaat is: liever een meter van
 * het net (P1, DSMR), en anders alleen als er maar één is. Een verkeerde meter
 * kost meer dan geen meter (besluit 41).
 */
export function findPhases(states: Iterable<HaEntityState>): FoundPhase[] {
  const list = [...states];
  const pick = (deviceClass: string, unit: string, phase: number): string | null => {
    const all = list.filter((s) => isUnit(s, deviceClass, unit) && phaseOf(s) === phase && !/sag|swell|max|min|gemiddeld|average/i.test(s.entity_id));
    const meters = all.filter((s) => GRID_METER.test(label(s)));
    const pool = meters.length > 0 ? meters : all;
    return pool.length === 1 ? pool[0]!.entity_id : null;
  };
  /*
   * Zonder stroommeter het vermogen op die fase: een
   * HomeWizard P1 zet zijn stroom per fase in Home Assistant standaard uit, het
   * vermogen per fase niet. Alleen van de netmeter zelf: het vermogen per fase
   * van een laadpaal zegt niets over de aansluiting.
   */
  const pickPower = (phase: number): string | null => {
    const meters = list.filter((s) => isUnit(s, 'power', 'W') && phaseOf(s) === phase && GRID_METER.test(label(s)) && !/sag|swell|max|min|gemiddeld|average|battery|batterij/i.test(s.entity_id));
    return meters.length === 1 ? meters[0]!.entity_id : null;
  };
  const out: FoundPhase[] = [];
  for (const n of [1, 2, 3] as const) {
    const current = pick('current', 'A', n);
    const power = current ? null : pickPower(n);
    if (!current && !power) continue;
    const voltage = pick('voltage', 'V', n);
    out.push({ id: `L${n}`, ...(current ? { current } : { power: power! }), ...(voltage ? { voltage } : {}) });
  }
  return out;
}

/**
 * Elke meter op één fase om uit te kiezen: de stroom in A en
 * het vermogen in W, eerst die van de netmeter. Voor de keuze per fase bij
 * Energie › Aansluiting.
 */
export function findPhaseMeters(states: Iterable<HaEntityState>): FoundPhaseMeter[] {
  const uit: (FoundPhaseMeter & { net: boolean })[] = [];
  for (const s of states) {
    const fase = phaseOf(s);
    const eenheid = isUnit(s, 'current', 'A') ? 'A' : isUnit(s, 'power', 'W') ? 'W' : null;
    if (!fase || !eenheid || /sag|swell|max|min|gemiddeld|average/i.test(s.entity_id)) continue;
    const n = Number(s.state);
    const naam = s.attributes['friendly_name'];
    uit.push({ id: s.entity_id, naam: typeof naam === 'string' && naam.trim() ? naam.trim() : s.entity_id, fase, eenheid, waarde: Number.isFinite(n) && s.state !== '' ? n : null, net: GRID_METER.test(label(s)) });
  }
  return uit
    .sort((a, b) => a.fase - b.fase || Number(b.net) - Number(a.net) || (a.eenheid === b.eenheid ? 0 : a.eenheid === 'A' ? -1 : 1) || a.naam.localeCompare(b.naam, 'nl'))
    .map(({ net: _net, ...m }) => m);
}

/**
 * De fasen zoals ze gaan gelden: per fase de keuze van de bewoner, als die
 * meter er nog is; anders wat de dienst vond. De spanning komt van wat er
 * gevonden is.
 */
export function fasenMetKeuze(gevonden: readonly FoundPhase[], keuze: FaseKeuze | undefined, meters: readonly FoundPhaseMeter[]): FoundPhase[] {
  const uit: FoundPhase[] = [];
  for (const n of [1, 2, 3] as const) {
    const id = `L${n}` as const;
    const vond = gevonden.find((f) => f.id === id);
    const m = keuze?.[id] ? meters.find((x) => x.id === keuze[id]) : undefined;
    if (m) uit.push({ id, ...(m.eenheid === 'A' ? { current: m.id } : { power: m.id }), ...(vond?.voltage ? { voltage: vond.voltage } : {}) });
    else if (vond) uit.push(vond);
  }
  return uit;
}

/*
 * De sensoren met een vermogen van nu (testerronde, november 2026): alles in W
 * of kW, ook een template of een Homey-dongle zonder device_class. Wat op het
 * net, teruglevering of de panelen lijkt, staat voorop; de bewoner kiest.
 */
const TERUG = /production|teruglever|levering|export|return|injectie|injection|delivered|geleverd/i;
const NET_OOK = /electricity[ _-]?meter|elektriciteitsmeter|homey|energy[ _-]?dongle|power[ _-]?consumption|stroommeter/i;
const ZON = /solar|zonne|(?:^|[^a-z0-9])pv(?:[^a-z0-9]|$)|photovolta|omvormer|inverter|opbrengst/i;
const STROOMDING = /phase|fase|(?:^|[^a-z0-9])l[123](?:[^a-z0-9]|$)|max|min|gemiddeld|average|peak|piek/i;
/*
 * De koppeling van een omvormer (ronde Energie, december 2026): SolarEdge noemt
 * zijn vermogen gewoon "Current power", zonder zon in de naam. Een sensor van
 * zo'n koppeling lijkt op de panelen, tenzij hij op het net lijkt.
 */
const ZON_KOPPELING = /solar|envoy|enphase|fronius|(?:^|_)sma(?:_|$)|growatt|solax|goodwe|sungrow|huawei|apsystems|solarman|solis|hoymiles|opendtu|ahoy|foxess|deye|sofar|victron|zonneplan|omvormer|inverter/i;

/** `koppeling`: de koppeling van een entiteit in Home Assistant, als het register gelezen is. */
export function findPowers(states: Iterable<HaEntityState>, koppeling?: (id: string) => string | undefined): FoundPower[] {
  const uit: FoundPower[] = [];
  for (const s of states) {
    if (!s.entity_id.startsWith('sensor.')) continue;
    const unit = String(s.attributes['unit_of_measurement'] ?? '').toLowerCase();
    if (unit !== 'w' && unit !== 'kw') continue;
    const tekst = label(s);
    const n = Number(s.state);
    const w = Number.isFinite(n) && s.state !== '' ? Math.round(unit === 'kw' ? n * 1000 : n) : null;
    const netAchtig = GRID_METER.test(tekst) || NET_OOK.test(tekst);
    const zonKoppeling = ZON_KOPPELING.test(koppeling?.(s.entity_id) ?? '');
    const rol = STROOMDING.test(s.entity_id) ? null : netAchtig && TERUG.test(tekst) ? 'terug' : netAchtig ? 'net' : ZON.test(tekst) || zonKoppeling ? 'zon' : null;
    const naam = s.attributes['friendly_name'];
    uit.push({ id: s.entity_id, naam: typeof naam === 'string' && naam.trim() ? naam.trim() : s.entity_id, w, rol });
  }
  const volgorde = { net: 0, terug: 1, zon: 2 } as const;
  return uit.sort((a, b) => (a.rol ? volgorde[a.rol] : 3) - (b.rol ? volgorde[b.rol] : 3) || a.naam.localeCompare(b.naam, 'nl'));
}

/*
 * Het apparaat achter een vermogen (ronde Energie, december 2026): de bewoner
 * kiest de omvormer als apparaat, en SunArc zoekt er de teller bij, zoals
 * "Lifetime production" naast "Current power" bij SolarEdge. Een teller van
 * vandaag, de maand of het jaar, of van het net, de accu en het verbruik, telt
 * de opbrengst niet.
 */
const TELLER_NIET = /today|vandaag|daily|(?:^|_)(?:dag|day|week|month|maand|year|jaar|net|grid)(?:_|$)|import|export|consum|verbruik|self|storage|battery|accu|charg|ontla/i;
const TELLER_JA = /lifetime|total|totaal|production|productie|opbrengst|yield|generat|energy|energie/i;
const KWH = new Set(['kwh', 'wh', 'mwh']);

export function metApparaat(
  vermogens: readonly FoundPower[],
  register: { readonly entities: readonly HaRegistryEntity[]; readonly devices: readonly HaDevice[] } | null,
  stand: ReadonlyMap<string, HaEntityState>,
): FoundPower[] {
  if (!register) return [...vermogens];
  const toestel = new Map(register.devices.map((d) => [d.id, d]));
  const opToestel = new Map<string, HaRegistryEntity[]>();
  const toestelVan = new Map<string, string>();
  for (const e of register.entities) {
    if (!e.device_id || e.disabled_by) continue;
    toestelVan.set(e.entity_id, e.device_id);
    const l = opToestel.get(e.device_id);
    if (l) l.push(e);
    else opToestel.set(e.device_id, [e]);
  }
  const tellerVan = (devId: string): string | null => {
    let beste: { id: string; punt: number } | null = null;
    for (const e of opToestel.get(devId) ?? []) {
      if (!e.entity_id.startsWith('sensor.')) continue;
      const s = stand.get(e.entity_id);
      const unit = String(s?.attributes['unit_of_measurement'] ?? '').toLowerCase();
      if (!KWH.has(unit) && (e.original_device_class ?? e.device_class) !== 'energy') continue;
      const tekst = `${e.entity_id} ${String(s?.attributes['friendly_name'] ?? '')}`.replace(/\s+/g, '_');
      if (TELLER_NIET.test(tekst)) continue;
      const punt = (TELLER_JA.test(tekst) ? 2 : 0) + (s?.attributes['state_class'] === 'total_increasing' ? 1 : 0);
      if (!beste || punt > beste.punt) beste = { id: e.entity_id, punt };
    }
    return beste?.id ?? null;
  };
  return vermogens.map((v) => {
    const devId = toestelVan.get(v.id);
    const d = devId ? toestel.get(devId) : undefined;
    if (!devId || !d) return v;
    const naam = (d.name_by_user ?? d.name ?? '').trim();
    const merk = (d.manufacturer ?? '').trim();
    const apparaat = naam ? (merk && !naam.toLowerCase().includes(merk.toLowerCase()) ? `${naam} · ${merk}` : naam) : merk || null;
    return { ...v, apparaat, teller: tellerVan(devId) };
  });
}

/*
 * Meer merken dan Home Connect (besluit 178), met de namen van hun koppeling in
 * Home Assistant: LG ThinQ (`remote_control_enabled`, `current_status`,
 * `remaining_time`), SmartThings van Samsung (`remote_control`,
 * `..._machine_state`, `completion_time`) en Miele (`mobile_start`, `status`,
 * `remaining_time`). Samsung kan ook lokaal via LocalThings (besluit 412): de
 * sensor heet daar in elke taal "Smart Control", met de sleutels
 * `remote_control`, `machine_state` en `completion_minutes`.
 */
const REMOTE_START = /remote_?(?:control_?)?start_?allowed|remotecontrolstartallowed|remote_?start|remote_?control_?enabled|mobile_?start|_remote_?control$/i;
const OPERATION = /operation_?state|operationstate|programma_?status|program_?state|machine_?state|current_?status/i;
/** Miele noemt hem gewoon `status`; alleen als niets anders past, en nooit de deur of de batterij. */
const OPERATION_KAAL = /^sensor\.[a-z0-9_]*(?<!door|deur|battery|batterij|wifi|connection)_status$/i;
const DURATION = /estimated_?total_?program_?time|estimatedtotalprogramtime|program_?duration|total_?time/i;
const REMAINING = /remaining_?program_?time|remainingprogramtime|program_?finish_?time|programma_?eindtijd|remain(?:ing)?_?time|completion_?(?:time|minutes)/i;
const PROGRESS = /program_?progress|programprogress|programma_?voortgang/i;

/*
 * In een andere taal heet de entiteit anders: in een Nederlands Home Assistant
 * is het `binary_sensor.wasdroger_start_op_afstand`. De sleutel van de
 * koppeling (`translation_key`) en zijn vaste `unique_id` zijn in elke taal
 * gelijk, ook als de bewoner de entiteit hernoemt. Bij Home Connect is
 * `remote_control` alleen de afstandsbediening, niet het starten.
 */
const START_SLEUTEL: Readonly<Record<string, string>> = {
  home_connect: 'remote_start',
  miele: 'mobile_start',
  lg_thinq: 'remote_control_enabled',
  smartthings: 'remote_control',
  localthings: 'remote_control',
};
const START_VAST = /remote_?control_?start_?allowed/i;
const isStartSleutel = (e: HaRegistryEntity): boolean =>
  (e.translation_key != null && START_SLEUTEL[e.platform ?? ''] === e.translation_key) || START_VAST.test((e.unique_id ?? '').replace(/\./g, '_'));

/**
 * Alleen de afstandsbediening van Home Connect: in het Engels past die naam ook
 * (`dryer_remote_control`), maar hij zegt niet of starten op afstand mag.
 */
const alleenBediening = (e: HaRegistryEntity): boolean => e.platform === 'home_connect' && /_remote_?control$/i.test(e.entity_id) && !isStartSleutel(e);

/**
 * Hetzelfde apparaat via twee koppelingen, zoals Home Connect en Home Connect
 * Alt. Noemen ze allebei het nummer van het apparaat (het begin van de
 * `unique_id`), dan zegt dat het. Anders hetzelfde model. Via één koppeling zijn
 * twee dezelfde machines altijd twee apparaten.
 */
function zelfdeMachine(a: HaRegistryEntity, b: HaRegistryEntity, devices: readonly HaDevice[]): boolean {
  if (a.platform === b.platform) return false;
  const nummer = (e: HaRegistryEntity) => /^(.*?)bshcommonstatusremotecontrolstartallowed$/.exec((e.unique_id ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''))?.[1] ?? '';
  if (nummer(a) && nummer(b)) return nummer(a) === nummer(b);
  const model = (e: HaRegistryEntity) => (devices.find((d) => d.id === e.device_id)?.model ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return model(a).length >= 4 && /\d/.test(model(a)) && model(a) === model(b);
}

/*
 * Soort, naam en wat hij ongeveer vraagt. Naast de woorden de modelcodes van
 * Bosch en Siemens (Home Connect): WT is een droger, WA of WG een wasmachine.
 */
const KINDS: readonly [RegExp, ApplianceKind, string, number][] = [
  [/dryer|droger|tumble|(?:^|[^a-z0-9])wt[a-z]{0,2}\d{2}/i, 'droger', 'Droger', 700],
  [/dish|vaat/i, 'vaatwasser', 'Vaatwasser', 1800],
  [/wash|wasma|(?:^|[^a-z0-9])w[ag][a-z]{0,2}\d{2}/i, 'wasmachine', 'Wasmachine', 2000],
];

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Apparaten die op afstand kunnen starten, zoals een droger van Home Connect.
 *
 * Herkend aan een sensor "op afstand starten toegestaan"; de bedrijfsstatus en
 * de duur van het programma komen van hetzelfde apparaat in Home Assistant.
 *
 * Eerst op de naam van de entiteit, zoals altijd. Daarna, voor apparaten die dan
 * nog niet gevonden zijn, op de sleutel van de koppeling: die komen achteraan,
 * zodat een apparaat dat al op zon staat zijn id houdt. Zo alleen een wasmachine,
 * droger of vaatwasser; een koffiemachine of oven start je niet op zon.
 *
 * Passen er meer namen bij één machine, dan telt hij één keer, met de sensor die
 * zegt of starten mag. Het nummer van wat wegvalt (droger-2) blijft leeg: schoof
 * een andere machine op, dan kreeg die de keuze van de bewoner voor de eerste.
 */
export function findAppliances(
  states: ReadonlyMap<string, HaEntityState>,
  entities: readonly HaRegistryEntity[],
  devices: readonly HaDevice[],
): FoundAppliance[] {
  const out: FoundAppliance[] = [];
  const used = new Set<string>();
  const kan = (e: HaRegistryEntity) => e.entity_id.startsWith('binary_sensor.') && !e.disabled_by && e.device_id != null && states.has(e.entity_id);
  const opNaam = entities.filter((e) => kan(e) && REMOTE_START.test(e.entity_id));
  const gehad = new Set(opNaam.map((e) => e.device_id));
  const opSleutel = entities.filter((e) => kan(e) && !gehad.has(e.device_id) && isStartSleutel(e));
  // Op de naam: per machine de eerste, met de beste startsensor van dat apparaat; de rest is dezelfde machine nog eens.
  const start = new Map<HaRegistryEntity, HaRegistryEntity>();
  for (const e of opNaam) {
    if ([...start.keys()].some((x) => x.device_id === e.device_id || zelfdeMachine(x, e, devices))) continue;
    // Ook een hernoemde: die past niet meer op de naam, wel op de sleutel.
    const beste =
      entities.find((x) => kan(x) && x.device_id === e.device_id && isStartSleutel(x)) ??
      opNaam.find((x) => x.device_id === e.device_id && !alleenBediening(x));
    if (beste) start.set(e, beste);
  }
  // Eén keer per apparaat: niet per entiteit, en niet nog eens via een tweede koppeling.
  const extra: HaRegistryEntity[] = [];
  for (const e of opSleutel) if (![...opNaam, ...extra].some((x) => x.device_id === e.device_id || zelfdeMachine(x, e, devices))) extra.push(e);
  for (const e of [...opNaam, ...extra]) {
    const sleutel = !opNaam.includes(e);
    const mine = entities.filter((x) => x.device_id === e.device_id && !x.disabled_by && states.has(x.entity_id));
    const sensor = mine.filter((x) => x.entity_id.startsWith('sensor.'));
    // Op de naam, en anders op de sleutel van de koppeling.
    const vind = (re: RegExp) => sensor.find((x) => re.test(x.entity_id)) ?? sensor.find((x) => re.test(x.translation_key ?? ''));
    const operation = vind(OPERATION) ?? mine.find((x) => OPERATION_KAAL.test(x.entity_id)) ?? sensor.find((x) => x.translation_key === 'status');
    const duration = vind(DURATION);
    const remaining = vind(REMAINING);
    const progress = vind(PROGRESS);
    const device = devices.find((d) => d.id === e.device_id);
    const deviceName = device?.name_by_user ?? device?.name ?? '';
    const hint = `${deviceName} ${mine.map((x) => x.entity_id).join(' ')}`;
    // In een andere taal zegt de naam de soort niet: dan het model, of de vaste sleutels ("LaundryCare.Dryer…", "washer_machine_state").
    const vasteHint = () => `${device?.model ?? ''} ${entities.filter((x) => x.device_id === e.device_id).map((x) => `${x.translation_key ?? ''} ${x.unique_id ?? ''}`).join(' ')}`;
    const soortVan = (tekst: string) => KINDS.find(([re]) => re.test(tekst));
    const gevonden = soortVan(hint) ?? (sleutel ? soortVan(vasteHint()) : undefined);
    if (sleutel && !gevonden) continue;
    const [, soort, standaard, watt] = gevonden ?? [null, 'apparaat' as const, 'Apparaat', 1000];
    const naam = device?.name_by_user?.trim() || standaard;
    let id = slug(soort === 'apparaat' ? naam : soort) || 'apparaat';
    for (let i = 2; used.has(id); i++) id = `${slug(soort)}-${i}`;
    used.add(id);
    const startSensor = sleutel ? e : start.get(e);
    if (!startSensor) continue;
    out.push({
      id,
      naam,
      soort,
      remoteStart: startSensor.entity_id,
      ...(operation ? { operationState: operation.entity_id } : {}),
      ...(duration ? { programDuration: duration.entity_id } : {}),
      ...(remaining ? { remainingTime: remaining.entity_id } : {}),
      ...(progress ? { programProgress: progress.entity_id } : {}),
      estimatedW: watt,
    });
  }
  return out;
}

/**
 * Een eerdere keuze voor op zon bij dezelfde machine houden, of null als er
 * niets te herstellen is. Een machine die dubbel stond, kon op zon staan onder
 * een nummer dat er niet meer is (droger-2), of met de sensor die alleen over
 * bedienen gaat.
 *
 * Alleen in die twee gevallen, en pas als elke startsensor uit het register
 * geladen is. Na een herstart laadt Home Assistant niet alles tegelijk: is
 * alleen de tweede droger er, dan heet die even droger. Zijn keuze zou dan op de
 * plek van de eerste komen, en SunArc kon de verkeerde machine starten.
 */
export function herstelMachines(
  answers: ConnectionAnswers,
  found: readonly FoundAppliance[],
  states: ReadonlyMap<string, HaEntityState>,
  entities: readonly HaRegistryEntity[],
  devices: readonly HaDevice[],
): ConnectionAnswers | null {
  const startsensor = (e: HaRegistryEntity) => e.entity_id.startsWith('binary_sensor.') && !e.disabled_by && e.device_id != null && (REMOTE_START.test(e.entity_id) || isStartSleutel(e));
  if (!entities.filter(startsensor).every((e) => states.has(e.entity_id))) return null;
  const entiteit = (id: string) => entities.find((e) => e.entity_id === id);
  const zelfde = (x: HaRegistryEntity | undefined, y: HaRegistryEntity) => x != null && (x.device_id === y.device_id || zelfdeMachine(x, y, devices));
  const gevonden = new Set(found.map((f) => f.id));
  let apparaten = [...answers.apparaten];
  let anders = false;
  for (const oud of answers.apparaten) {
    const e = entiteit(oud.remoteStart);
    if (!oud.opZon || !e?.device_id) continue;
    const verkeerd = alleenBediening(e);
    const vervallen = !gevonden.has(oud.id) && states.has(oud.remoteStart);
    if (!verkeerd && !vervallen) continue;
    const nieuw = found.find((f) => zelfde(entiteit(f.remoteStart), e));
    // Onder hetzelfde nummer, of vanaf een nummer dat er niet meer is; nooit over de keuze van een andere machine heen.
    if (!nieuw || (nieuw.id !== oud.id && gevonden.has(oud.id))) continue;
    const daar = apparaten.find((a) => a.id === nieuw.id && a.opZon);
    if (daar && !zelfde(entiteit(daar.remoteStart), e)) continue;
    apparaten = [...apparaten.filter((a) => a.id !== oud.id && a.id !== nieuw.id), { ...nieuw, opZon: true }];
    anders = true;
  }
  return anders ? { ...answers, apparaten } : null;
}

/*
 * Een meter met een nieuwe naam (ronde Energie, december 2026). Hernoemt de
 * bewoner een apparaat in Home Assistant, dan krijgen zijn entiteiten vaak een
 * nieuwe naam: `sensor.dak_omvormer_current_power` in plaats van
 * `sensor.omvormer_current_power`. De oude bestaat dan niet meer en SunArc las
 * geen opbrengst; bewaren lukte ook niet meer, omdat de oude in de lijst bleef.
 *
 * De opvolger is een vermogenssensor die de oude naam bevat, met een woord
 * ervoor of erachter, of die na het eerste woord gelijk is (minstens drie
 * woorden). Alleen als er precies één zo is, en die nog niet gekozen is.
 */
export function meterOpvolger(oud: string, vermogens: readonly FoundPower[], bezet: ReadonlySet<string>): string | null {
  const kaal = (id: string) => id.replace(/^sensor\./, '');
  const o = kaal(oud);
  const zonderEerste = (x: string) => x.slice(x.indexOf('_') + 1);
  const lijkt = (n: string) =>
    n !== o && (n.endsWith(`_${o}`) || o.endsWith(`_${n}`) || n.startsWith(`${o}_`) || (n.includes('_') && o.includes('_') && zonderEerste(n) === zonderEerste(o) && zonderEerste(o).split('_').length >= 3));
  const kandidaten = vermogens.filter((v) => !bezet.has(v.id) && lijkt(kaal(v.id)));
  return kandidaten.length === 1 ? kandidaten[0]!.id : null;
}

/**
 * De netmeter en de omvormers die er niet meer zijn, vervangen door hun
 * opvolger. Alleen wat Home Assistant echt niet meer kent (`bestaat`); een
 * meter die even niets zegt, blijft staan. Null als er niets te doen is.
 */
export function herstelMeters(answers: ConnectionAnswers, vermogens: readonly FoundPower[], bestaat: (id: string) => boolean): ConnectionAnswers | null {
  const bezet = new Set([...(answers.omvormers ?? []), answers.netmeter?.afname, answers.netmeter?.terug].filter((x): x is string => x != null));
  const vervang = (id: string): string => {
    if (bestaat(id)) return id;
    const nieuw = meterOpvolger(id, vermogens, bezet);
    if (nieuw) bezet.add(nieuw);
    return nieuw ?? id;
  };
  const omvormers = answers.omvormers?.map(vervang);
  const net = answers.netmeter ? { afname: vervang(answers.netmeter.afname), terug: answers.netmeter.terug ? vervang(answers.netmeter.terug) : null } : answers.netmeter;
  // De dakvlakken en wat elke omvormer hooguit levert, gaan mee met de nieuwe naam: anders hoorde een vlak bij een omvormer die er niet meer is.
  const nieuwVan = new Map((answers.omvormers ?? []).map((id, i) => [id, omvormers![i]!] as const).filter(([a, b]) => a !== b));
  const volg = (id: string) => nieuwVan.get(id) ?? id;
  const d = answers.daken;
  const daken = d && nieuwVan.size
    ? {
        ...d,
        vlakken: d.vlakken.map((v) => (v.meter && nieuwVan.has(v.meter) ? { ...v, meter: volg(v.meter) } : v)),
        ...(d.grenzen ? { grenzen: Object.fromEntries(Object.entries(d.grenzen).map(([k, w]) => [volg(k), w])) } : {}),
      }
    : d;
  const anders = JSON.stringify(omvormers) !== JSON.stringify(answers.omvormers) || JSON.stringify(net) !== JSON.stringify(answers.netmeter);
  return anders ? { ...answers, ...(omvormers ? { omvormers } : {}), ...(net !== undefined ? { netmeter: net } : {}), ...(daken ? { daken } : {}) } : null;
}

/* ---------------------------------------------------------- de zonnesensor */

/** Hoe vaak de zonnesensor een nieuwe waarde geeft, gemeten overdag (besluit 89). */
export class SensorPace {
  readonly #times: number[] = [];

  /** Een nieuwe waarde; alleen als er zon is, want 's nachts staat hij op 0. */
  note(atMs: number, value: number): void {
    if (!Number.isFinite(value) || value <= 0) return;
    const last = this.#times.at(-1);
    if (last != null && atMs <= last) return;
    // Na een lange stilte (de nacht, een herstart) begint het tellen opnieuw.
    if (last != null && atMs - last > 60 * 60_000) this.#times.length = 0;
    this.#times.push(atMs);
    if (this.#times.length > 41) this.#times.shift();
  }

  /** De mediaan tussen twee waarden, in seconden, of null met te weinig metingen. */
  get intervalS(): number | null {
    if (this.#times.length < 6) return null;
    const gaps = this.#times.slice(1).map((t, i) => t - this.#times[i]!).sort((a, b) => a - b);
    return Math.round(gaps[Math.floor(gaps.length / 2)]! / 1000);
  }
}

/** Merk en weg naar lokaal, uit de integratie van de sensor (besluit 89). */
export function solarBrand(platform: string | null, lang: Lang = 'nl'): { merk: string | null; lokaal: boolean | null; weg: string } {
  const p = (platform ?? '').toLowerCase();
  const w = WEG[lang];
  if (p === 'solaredge_modbus_multi' || p === 'solaredge_modbus') return { merk: 'SolarEdge', lokaal: true, weg: '' };
  if (p === 'solaredge') return { merk: 'SolarEdge', lokaal: false, weg: w.solaredge };
  if (p.startsWith('growatt')) return { merk: 'Growatt', lokaal: p !== 'growatt_server', weg: w.growatt };
  return { merk: null, lokaal: null, weg: w.kwh };
}

/** Hoe de zon sneller te meten is, per taal (besluit 185). */
const WEG = perTaal('aansluiting');

/* --------------------------------------------------------- de regeling */

/** Het id van een verwijzing in de configuratie: een tekst, of een object met `id`. */
function idVan(v: unknown): string | null {
  if (typeof v === 'string') return v;
  const id = typeof v === 'object' && v != null ? (v as Record<string, unknown>)['id'] : null;
  return typeof id === 'string' ? id : null;
}

export interface Applied {
  /** De configuratie zoals de regeling hem leest. */
  readonly raw: Record<string, unknown>;
  /** Wat de antwoorden toevoegden, in gewone woorden. */
  readonly toegevoegd: readonly string[];
  /** Wat niet kon, en waarom. */
  readonly overgeslagen: readonly string[];
}

/**
 * Vult de configuratie aan met de antwoorden. De zekering uit de app gaat voor
 * (besluit 117); apparaten op zon alleen waar de configuratie zwijgt.
 *
 * Zuiver: het resultaat gaat daarna door het eigen schema, en deugt het niet,
 * dan start de dienst met de configuratie zoals hij was.
 */
export function withConnection(raw: Record<string, unknown>, answers: ConnectionAnswers | null): Applied {
  if (answers == null) return { raw, toegevoegd: [], overgeslagen: [] };
  const out: Record<string, unknown> = { ...raw };
  const toegevoegd: string[] = [];
  const overgeslagen: string[] = [];

  const fuse = answers.zekering;
  if (fuse != null && fuse !== 'weetniet') {
    const grid = typeof raw['grid'] === 'object' && raw['grid'] != null ? (raw['grid'] as Record<string, unknown>) : null;
    const configPhases = Array.isArray(grid?.['phases']) ? (grid['phases'] as Record<string, unknown>[]) : [];
    const phases = answers.fasen.slice(0, fuse.fasen);
    if (configPhases.length === fuse.fasen) {
      // De configuratie noemt de meters al: alleen de zekering komt uit de app.
      if (configPhases.some((ph) => ph['maxA'] !== fuse.ampere)) {
        out['grid'] = { ...grid, phases: configPhases.map((ph) => ({ ...ph, maxA: fuse.ampere })) };
        toegevoegd.push(`de hoofdzekering: ${fuse.fasen} × ${fuse.ampere} A`);
      }
    } else if (phases.length === fuse.fasen) {
      out['grid'] = { phases: phases.map((ph) => ({ ...ph, maxA: fuse.ampere })), marginA: typeof grid?.['marginA'] === 'number' ? grid['marginA'] : 2 };
      toegevoegd.push(`het stroombudget: ${fuse.fasen} × ${fuse.ampere} A`);
    } else {
      overgeslagen.push(`${fuse.fasen} × ${fuse.ampere} A, maar ${answers.fasen.length === 1 ? 'één stroommeter' : `${answers.fasen.length} stroommeters`} per fase gevonden`);
    }
  }

  // De netmeter en de omvormers uit de app (testerronde, november 2026): de keuze van de bewoner gaat voor.
  const net = answers.netmeter;
  if (net) {
    const power = typeof raw['power'] === 'object' && raw['power'] != null ? (raw['power'] as Record<string, unknown>) : {};
    if (idVan(power['gridPower']) !== net.afname || idVan(power['gridExport']) !== net.terug) {
      const rest = { ...power };
      delete rest['gridExport'];
      out['power'] = { ...rest, gridPower: net.afname, ...(net.terug ? { gridExport: net.terug } : {}) };
      toegevoegd.push(net.terug ? `de netmeter: ${net.afname} min ${net.terug}` : `de netmeter: ${net.afname}`);
    }
  }
  const omvormers = answers.omvormers ?? [];
  if (omvormers.length) {
    const nu = [idVan(raw['solarProduction']), ...(Array.isArray(raw['solarExtra']) ? (raw['solarExtra'] as unknown[]).map(idVan) : [])].filter((x) => x != null);
    if (nu.join(',') !== omvormers.join(',')) {
      delete out['solarExtra'];
      out['solarProduction'] = omvormers[0];
      if (omvormers.length > 1) out['solarExtra'] = omvormers.slice(1);
      toegevoegd.push(omvormers.length > 1 ? `${omvormers.length} omvormers, opgeteld` : `de omvormer: ${omvormers[0]}`);
    }
  }

  const alles = Array.isArray(raw['deferrables']) ? (raw['deferrables'] as Record<string, unknown>[]) : [];
  // Wat de bewoner uitzette, gaat eruit (besluit 167).
  const uit = new Set(answers.opZonUit ?? []);
  const existing = alles.filter((d) => !uit.has(String(d['id'])));
  for (const d of alles) if (uit.has(String(d['id']))) toegevoegd.push(`${String(d['name'] ?? d['id'])} niet meer op zon`);
  if (existing.length !== alles.length) {
    if (existing.length) out['deferrables'] = existing;
    else delete out['deferrables'];
  }
  const known = new Set(alles.flatMap((d) => [String(d['id']), String(d['remoteStart'])]));
  const added = answers.apparaten
    .filter((a) => a.opZon && !known.has(a.id) && !known.has(a.remoteStart))
    .map((a) => ({
      id: a.id,
      name: a.naam,
      remoteStart: a.remoteStart,
      ...(a.operationState ? { operationState: a.operationState } : {}),
      ...(a.programDuration ? { programDuration: a.programDuration } : {}),
      ...(a.remainingTime ? { remainingTime: a.remainingTime } : {}),
      ...(a.programProgress ? { programProgress: a.programProgress } : {}),
      estimatedW: a.estimatedW,
      latestStart: '15:00',
    }));
  if (added.length > 0) {
    out['deferrables'] = [...existing, ...added];
    for (const a of added) toegevoegd.push(`${a.name} op zon`);
  }

  // De boiler en de jacuzzi (besluit 186), op dezelfde manier: uit wat de bewoner uitzette, erbij wat aan staat.
  const buffers = Array.isArray(raw['heatStores']) ? (raw['heatStores'] as Record<string, unknown>[]) : [];
  const blijven = buffers.filter((h) => !uit.has(String(h['id'])));
  for (const h of buffers) if (uit.has(String(h['id']))) toegevoegd.push(`${String(h['name'] ?? h['id'])} niet meer op zon`);
  if (blijven.length !== buffers.length) {
    if (blijven.length) out['heatStores'] = blijven;
    else delete out['heatStores'];
  }
  const bekend = new Set(buffers.flatMap((h) => [String(h['id']), typeof h['actuator'] === 'string' ? h['actuator'] : String((h['actuator'] as { id?: unknown } | undefined)?.id)]));
  const nieuw = (answers.buffers ?? []).filter((b) => b.opZon && !bekend.has(b.id) && !bekend.has(b.actuator)).map((b): Record<string, unknown> => ({
    ...heatStoreConfig(b.opgegevenW != null ? { ...b, estimatedW: b.opgegevenW } : b),
    ...(b.soort === 'stekker' && b.minimum ? { minimum: { minutes: b.minimum.minuten, by: b.minimum.klok } } : {}),
  }));
  if (nieuw.length > 0) {
    out['heatStores'] = [...blijven, ...nieuw];
    for (const b of nieuw) toegevoegd.push(`${String(b['name'])} op zon`);
  }
  return { raw: out, toegevoegd, overgeslagen };
}

/**
 * Op zon gaat meteen in (besluit 290): de antwoorden waarmee de dienst draait,
 * met wat er op zon staat van nu. De zekering, de stroommeters, de netmeter en
 * de omvormers blijven zoals bij het starten; die gaan pas in na een herstart.
 */
export function metOpZonVanNu(inGebruik: ConnectionAnswers | null, nu: ConnectionAnswers): ConnectionAnswers {
  const basis: ConnectionAnswers = inGebruik ?? { ...nu, zekering: null, netmeter: null, omvormers: [] };
  const { buffers: _buffers, opZonUit: _uit, ...rest } = basis;
  return { ...rest, apparaten: nu.apparaten, ...(nu.buffers ? { buffers: nu.buffers } : {}), ...(nu.opZonUit ? { opZonUit: nu.opZonUit } : {}) };
}

/* ------------------------------------------------------------ bewaren */

/** Hoe lang een stekker per dag minstens aan moet, en uiterlijk wanneer (besluit 267). */
export interface StekkerMinimum {
  readonly minuten: number;
  readonly klok: string;
}

const isMinimum = (v: unknown): v is StekkerMinimum =>
  typeof v === 'object' && v != null && Number.isInteger((v as StekkerMinimum).minuten) && (v as StekkerMinimum).minuten >= 15 && (v as StekkerMinimum).minuten <= 720 && (v as StekkerMinimum).minuten % 15 === 0 && typeof (v as StekkerMinimum).klok === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test((v as StekkerMinimum).klok);

export type ConnectionCheck = { ok: true; answers: ConnectionAnswers } | { ok: false; reden: string };

/**
 * Leest wat de pagina stuurde: alleen antwoorden. De stroommeters en apparaten
 * komen van deze kant (`found`), en alleen een apparaat dat daar bij staat,
 * kan op zon.
 */
export function validateConnection(
  body: unknown,
  found: { fasen: readonly FoundPhase[]; apparaten: readonly FoundAppliance[]; buffers?: readonly FoundHeatStore[]; meting?: Meting | null; omvormerGevonden?: number | null; vermogens?: readonly FoundPower[]; faseMeters?: readonly FoundPhaseMeter[] },
  /** De antwoorden van nu: wat de pagina niet meestuurt, blijft zoals het was. */
  vorige: ConnectionAnswers | null = null,
): ConnectionCheck {
  if (typeof body !== 'object' || body == null || Array.isArray(body)) return { ok: false, reden: 'verwacht een object' };
  const b = body as Record<string, unknown>;
  const p = (typeof b['panelen'] === 'object' && b['panelen'] != null ? b['panelen'] : {}) as Record<string, unknown>;

  const ligging = p['ligging'] ?? null;
  if (ligging !== null && !PANEL_SIDES.includes(ligging as PanelSide)) return { ok: false, reden: 'onbekende ligging van de panelen' };
  const count = (v: unknown): number | null | false =>
    v == null ? null : Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 200 ? (v as number) : false;
  const both = ligging === 'beide';
  const voorkant = both ? count(p['voorkant']) : null;
  const achterkant = both ? count(p['achterkant']) : null;
  // Zonder panelen geen aantal (besluit 158).
  const given = ligging === 'geen' ? null : count(p['aantal']);
  if (voorkant === false || achterkant === false || given === false) {
    return { ok: false, reden: 'het aantal panelen is een heel getal van 1 tot 200' };
  }
  // Bij beide kanten telt het aantal per kant; het totaal volgt daaruit.
  const aantal = both && voorkant != null && achterkant != null ? voorkant + achterkant : given;

  let zekering: Fuse | 'weetniet' | null = null;
  const z = b['zekering'] ?? null;
  if (z === 'weetniet') zekering = 'weetniet';
  else if (z !== null) {
    const zz = z as Record<string, unknown>;
    const fasen = zz['fasen'];
    const ampere = zz['ampere'];
    if ((fasen !== 1 && fasen !== 3) || !Number.isInteger(ampere) || (ampere as number) < 6 || (ampere as number) > 250) {
      return { ok: false, reden: 'een zekering is 1 of 3 fasen, van 6 tot 250 A' };
    }
    zekering = { fasen, ampere: ampere as number };
  }

  const tarief = b['tarief'] ?? null;
  if (tarief !== null && !TARIFFS.includes(tarief as Tariff)) return { ok: false, reden: 'onbekend stroomcontract' };

  // De verwarming (besluit 122): wat het is en de aanvoertemperatuur; allebei mag leeg.
  const vw = (typeof b['verwarming'] === 'object' && b['verwarming'] != null ? b['verwarming'] : {}) as Record<string, unknown>;
  // "Weet ik niet" is weg (besluit 397): wie het koos, ziet de vraag weer open.
  const soort = vw['soort'] === 'weetniet' ? null : (vw['soort'] ?? null);
  if (soort !== null && !HEATERS.includes(soort as Heater)) return { ok: false, reden: 'onbekende verwarming' };
  const gj = vw['eurPerGj'] ?? null;
  if (gj !== null && !getal(gj, GJ_PRIJS.min, GJ_PRIJS.max)) return { ok: false, reden: `de prijs per GJ is een bedrag van ${GJ_PRIJS.min} tot ${GJ_PRIJS.max} euro` };
  const omslag = vw['omslagC'] ?? null;
  if (omslag !== null && (!Number.isInteger(omslag) || !getal(omslag, OMSLAG_C.min, OMSLAG_C.max))) return { ok: false, reden: `de omslag is een hele graad van ${OMSLAG_C.min} tot ${OMSLAG_C.max} °C` };
  const elek = vw['elektrisch'] ?? null;
  if (elek !== null && (!Array.isArray(elek) || elek.some((x) => !ELEKTRISCH.includes(x as Elektrisch)))) return { ok: false, reden: 'onbekende elektrische verwarming' };
  const aanvoer = vw['aanvoerC'] ?? null;
  if (aanvoer !== null && (typeof aanvoer !== 'number' || !Number.isInteger(aanvoer) || aanvoer < SUPPLY_C.min || aanvoer > SUPPLY_C.max)) {
    return { ok: false, reden: `de aanvoertemperatuur is een heel getal van ${SUPPLY_C.min} tot ${SUPPLY_C.max} °C` };
  }

  // Wanneer de zon op de voorkant schijnt, en het dak (besluit 157).
  const voorkantZon = b['voorkantZon'] ?? null;
  if (voorkantZon !== null && !VOORKANT_ZON.includes(voorkantZon as VoorkantZon)) return { ok: false, reden: 'onbekend antwoord bij de voorkant' };
  const panelen = { ligging: ligging as PanelSide | null, aantal, voorkant, achterkant };
  const dak = readDak(b['dak'] ?? null, panelen, voorkantZon as VoorkantZon | null, found);
  if (dak !== null && 'fout' in dak) return { ok: false, reden: dak.fout };

  const opZonRaw = (typeof b['opZon'] === 'object' && b['opZon'] != null ? b['opZon'] : {}) as Record<string, unknown>;
  for (const [id, v] of Object.entries(opZonRaw)) {
    if (typeof v !== 'boolean') return { ok: false, reden: `"op zon" is ja of nee (${id})` };
    // Een apparaat dat er niet meer is, valt stil weg (besluit 397): de pagina stuurt terug wat bewaard was.
  }
  // Het vermogen van een stekker zonder eigen meter (besluit 264): wat de bewoner opgaf, of null.
  const vermogenRaw = (typeof b['vermogen'] === 'object' && b['vermogen'] != null && !Array.isArray(b['vermogen']) ? b['vermogen'] : {}) as Record<string, unknown>;
  for (const [id, v] of Object.entries(vermogenRaw)) {
    if (!(found.buffers ?? []).some((x) => x.id === id) && !found.apparaten.some((a) => a.id === id)) continue;
    if (!(found.buffers ?? []).some((x) => x.id === id && x.soort === 'stekker')) return { ok: false, reden: `geen stekker: ${id}` };
    if (v !== null && !(Number.isInteger(v) && (v as number) >= 50 && (v as number) <= PLUG_MAX_W)) return { ok: false, reden: `het vermogen van een stekker is een heel getal van 50 tot ${PLUG_MAX_W} W` };
  }
  // Mag SunArc de stekker schakelen (besluit 265): ja of nee; wat de pagina niet stuurt, blijft.
  const bedienenRaw = (typeof b['bedienen'] === 'object' && b['bedienen'] != null && !Array.isArray(b['bedienen']) ? b['bedienen'] : {}) as Record<string, unknown>;
  for (const [id, v] of Object.entries(bedienenRaw)) {
    if (!(found.buffers ?? []).some((x) => x.id === id) && !found.apparaten.some((a) => a.id === id)) continue;
    if (!(found.buffers ?? []).some((x) => x.id === id && x.soort === 'stekker')) return { ok: false, reden: `geen stekker: ${id}` };
    if (typeof v !== 'boolean') return { ok: false, reden: `bedienen is ja of nee (${id})` };
  }
  // Een minimum per dag (besluit 267): minuten en een klok, of null; wat de pagina niet stuurt, blijft.
  const minimumRaw = (typeof b['minimum'] === 'object' && b['minimum'] != null && !Array.isArray(b['minimum']) ? b['minimum'] : {}) as Record<string, unknown>;
  for (const [id, v] of Object.entries(minimumRaw)) {
    if (!(found.buffers ?? []).some((x) => x.id === id) && !found.apparaten.some((a) => a.id === id)) continue;
    if (!(found.buffers ?? []).some((x) => x.id === id && x.soort === 'stekker')) return { ok: false, reden: `geen stekker: ${id}` };
    if (v !== null && !isMinimum(v)) return { ok: false, reden: 'een minimum is een kwartier tot twaalf uur (in minuten, per kwartier) en een tijd als "22:00"' };
  }
  const minimum = (id: string): StekkerMinimum | undefined => {
    const v = id in minimumRaw ? minimumRaw[id] : vorige?.buffers?.find((x) => x.id === id)?.minimum;
    return isMinimum(v) ? { minuten: v.minuten, klok: v.klok } : undefined;
  };
  const bedienen = (id: string): boolean => (id in bedienenRaw ? bedienenRaw[id] === true : vorige?.buffers?.find((x) => x.id === id)?.bedienen === true);
  const opgegeven = (id: string): number | undefined => {
    const v = id in vermogenRaw ? vermogenRaw[id] : vorige?.buffers?.find((x) => x.id === id)?.opgegevenW;
    return typeof v === 'number' ? v : undefined;
  };

  // Apparaten uit de configuratie die uit moeten (besluit 167): een lijst namen.
  const uitRaw = b['opZonUit'] ?? [];
  if (!Array.isArray(uitRaw) || uitRaw.length > 20 || uitRaw.some((x) => typeof x !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(x))) return { ok: false, reden: 'opZonUit is een lijst apparaten' };

  // Panelen op de garage, carport of het tuinhuis (besluit 187): per plek een aantal.
  const eldersRaw = b['elders'] ?? null;
  const elders: Elders = {};
  if (eldersRaw !== null) {
    if (typeof eldersRaw !== 'object' || Array.isArray(eldersRaw)) return { ok: false, reden: 'elders is per plek een aantal panelen' };
    for (const [plek, n] of Object.entries(eldersRaw as Record<string, unknown>)) {
      if (!ELDERS_PLEKKEN.includes(plek as (typeof ELDERS_PLEKKEN)[number])) return { ok: false, reden: `onbekende plek voor panelen: ${plek}` };
      if (n == null || n === 0) continue;
      if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > 200) return { ok: false, reden: 'het aantal panelen is een heel getal van 1 tot 200' };
      elders[plek as (typeof ELDERS_PLEKKEN)[number]] = n as number;
    }
  }

  // De thermostaat van de ketel (besluit 167): een klimaatapparaat uit de app, "geen", of leeg.
  const thermostaat = vw['thermostaat'] ?? null;
  if (thermostaat !== null && (typeof thermostaat !== 'string' || !/^[a-z0-9_.:-]{1,160}$/i.test(thermostaat))) return { ok: false, reden: 'de thermostaat is een apparaat uit Home Assistant' };

  // De netmeter en de omvormers (testerronde, november 2026): sensoren die er zijn, of wat er al stond.
  const bekend = (id: unknown) => typeof id === 'string' && /^sensor\.[a-z0-9_]{1,160}$/.test(id) && (found.vermogens == null || found.vermogens.some((v) => v.id === id));
  const netRaw = b['netmeter'] === undefined ? (vorige?.netmeter ?? null) : b['netmeter'];
  let netmeter: Netmeter | null = null;
  // Niet meegestuurd blijft zoals het was, ook als Home Assistant hem niet meer kent: anders lukte niets anders bewaren meer (ronde Energie).
  if (b['netmeter'] === undefined && vorige?.netmeter) netmeter = vorige.netmeter;
  else if (netRaw !== null) {
    const n = (typeof netRaw === 'object' && !Array.isArray(netRaw) ? netRaw : {}) as Record<string, unknown>;
    const terug = n['terug'] ?? null;
    if (!bekend(n['afname']) || (terug !== null && (!bekend(terug) || terug === n['afname']))) return { ok: false, reden: 'de netmeter is een sensor met een vermogen in W of kW' };
    netmeter = { afname: n['afname'] as string, terug: terug as string | null };
  }
  // Een omvormer die al gekozen was en die Home Assistant niet meer kent, valt weg (ronde Energie): anders bleef hij
  // in de lijst, was er bij één omvormer geen kruisje, en lukte bewaren niet meer.
  const omvMee = b['omvormers'] === undefined ? (vorige?.omvormers ?? []) : b['omvormers'];
  const omvRaw = Array.isArray(omvMee) ? omvMee.filter((x) => bekend(x) || !(vorige?.omvormers ?? []).includes(x as string)) : omvMee;
  if (!Array.isArray(omvRaw) || omvRaw.length > 8 || omvRaw.some((x) => !bekend(x)) || new Set(omvRaw).size !== omvRaw.length) {
    return { ok: false, reden: 'de omvormers zijn tot acht verschillende sensoren met een vermogen' };
  }
  // Per fase een meter: een stroom- of vermogensmeter op die fase; leeg is wat de dienst vindt.
  const keuzeRaw = b['faseKeuze'] === undefined ? (vorige?.faseKeuze ?? {}) : (b['faseKeuze'] ?? {});
  if (typeof keuzeRaw !== 'object' || Array.isArray(keuzeRaw)) return { ok: false, reden: 'de keuze per fase is een object met L1, L2 en L3' };
  const faseKeuze: FaseKeuze = {};
  for (const [fase, id] of Object.entries(keuzeRaw as Record<string, unknown>)) {
    if (id == null || id === '') continue;
    const n = /^L([123])$/.exec(fase)?.[1];
    const meter = found.faseMeters?.find((m) => m.id === id);
    if (!n || typeof id !== 'string' || !/^sensor\.[a-z0-9_]{1,160}$/.test(id) || (found.faseMeters != null && meter?.fase !== Number(n))) {
      return { ok: false, reden: 'per fase een meter in A of W die op die fase meet' };
    }
    faseKeuze[fase as FoundPhase['id']] = id;
  }
  const fasen = found.faseMeters != null ? fasenMetKeuze(found.fasen, faseKeuze, found.faseMeters) : [...found.fasen];

  // Daken en panelen (besluit 254): niet meegestuurd blijft zoals het was.
  // Wat alleen Je huis kent (de straten, de voorkant daaruit, de muren tegen de buren en wat weg is), stuurt Daken niet terug: dat blijft (besluit 362).
  const vanJeHuis = vorige?.daken ?? {};
  const dakenMee = typeof b['daken'] === 'object' && b['daken'] != null && !Array.isArray(b['daken'])
    ? metGebouwVanJeHuis({ ...Object.fromEntries(Object.entries(vanJeHuis).filter(([k]) => ['straten', 'straatBevestigd', 'tekenVoorDeg', 'woonmuren', 'perceel', 'weg'].includes(k))), ...b['daken'] }, vorige?.daken?.gebouwen ?? [])
    : b['daken'];
  // Zonder panelen stuurt Energie de daken leeg terug: alleen de vlakken gaan dan weg. Wat Je huis van het huis weet (de
  // gebouwen, de voorkant, de straat, het perceel) blijft staan.
  const zonderVlakken = vorige?.daken?.gebouwen?.length ? { ...vorige.daken, vlakken: [], omvormerW: null, grenzen: undefined } : null;
  const dakenRaw = b['daken'] === undefined ? (vorige?.daken ?? null) : b['daken'] === null ? zonderVlakken : dakenMee;
  const gelezen = leesDaken(dakenRaw);
  if ('fout' in gelezen) return { ok: false, reden: gelezen.fout };
  // Viel een omvormer weg die Home Assistant niet meer kent en kwam er één bij, dan gaan zijn dakvlakken mee (ronde Energie).
  const weg = (vorige?.omvormers ?? []).filter((id) => !bekend(id) && !(omvRaw as string[]).includes(id));
  const erbij = (omvRaw as string[]).filter((id) => !(vorige?.omvormers ?? []).includes(id));
  const opvolger = erbij.length === 1 ? erbij[0]! : (omvRaw as string[]).length === 1 ? (omvRaw as string[])[0]! : null;
  const daken = gelezen.daken && weg.length && opvolger
    ? {
        daken: {
          ...gelezen.daken,
          vlakken: gelezen.daken.vlakken.map((v) => (v.meter && weg.includes(v.meter) ? { ...v, meter: opvolger } : v)),
          ...(gelezen.daken.grenzen ? { grenzen: Object.fromEntries(Object.entries(gelezen.daken.grenzen).map(([k, w]) => [weg.includes(k) ? opvolger : k, w])) } : {}),
        },
      }
    : gelezen;

  // Auto en laadpaal (besluit 259): niet meegestuurd blijft zoals het was.
  const laden = leesLaden(b['laden'] === undefined ? (vorige?.laden ?? null) : b['laden']);
  if ('fout' in laden) return { ok: false, reden: laden.fout };

  // Energie › Thuisaccu (besluit 271): niet meegestuurd blijft zoals het was.
  const accu = leesAccu(b['accu'] === undefined ? (vorige?.accu ?? null) : b['accu']);
  if ('fout' in accu) return { ok: false, reden: accu.fout };

  return {
    ok: true,
    answers: {
      versie: 1,
      panelen,
      zekering,
      tarief: tarief as Tariff | null,
      verwarming: {
        soort: soort as Heater | null,
        aanvoerC: aanvoer as number | null,
        ...(thermostaat ? { thermostaat: thermostaat as string } : {}),
        ...(gj !== null ? { eurPerGj: Math.round((gj as number) * 100) / 100 } : {}),
        ...(omslag !== null ? { omslagC: omslag as number } : {}),
        ...(elek !== null && (elek as unknown[]).length ? { elektrisch: [...new Set(elek as Elektrisch[])] } : {}),
      },
      voorkantZon: voorkantZon as VoorkantZon | null,
      dak,
      ...(Object.keys(elders).length ? { elders } : {}),
      ...(daken.daken ? { daken: daken.daken } : {}),
      fasen,
      ...(Object.keys(faseKeuze).length ? { faseKeuze } : {}),
      apparaten: found.apparaten.map((a) => ({ ...a, opZon: opZonRaw[a.id] === true })),
      ...((found.buffers ?? []).length
        ? {
            buffers: found.buffers!.map((b) => {
              const w = b.soort === 'stekker' ? opgegeven(b.id) : undefined;
              const mag = b.soort === 'stekker' && bedienen(b.id);
              const min = b.soort === 'stekker' ? minimum(b.id) : undefined;
              return { ...b, opZon: opZonRaw[b.id] === true, ...(w != null ? { opgegevenW: w } : {}), ...(mag ? { bedienen: true } : {}), ...(min ? { minimum: min } : {}) };
            }),
          }
        : {}),
      ...(uitRaw.length ? { opZonUit: [...new Set(uitRaw as string[])] } : {}),
      ...(netmeter ? { netmeter } : {}),
      ...(omvRaw.length ? { omvormers: [...(omvRaw as string[])] } : {}),
      ...(laden.keuze ? { laden: laden.keuze } : {}),
      ...(accu.keuze ? { accu: accu.keuze } : {}),
    },
  };
}

const getal = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/**
 * Het dak zoals de pagina het stuurt (besluit 157): `"voorstel"` (klopt, de
 * meting van nu), `{ aanpassen: … }` (verbeterd), het bewaarde dak terug, of
 * null. Een bewaard dak dat niet meer bij de kant van het dak past, vervalt.
 */
function readDak(
  raw: unknown,
  panelen: ConnectionAnswers['panelen'],
  zon: VoorkantZon | null,
  found: { meting?: Meting | null; omvormerGevonden?: number | null },
): Dak | { fout: string } | null {
  if (raw == null) return null;
  if (raw === 'voorstel') {
    if (found.meting == null) return { fout: 'er is nog geen meting om te bevestigen' };
    return dakUitMeting(found.meting, panelen, zon, found.omvormerGevonden ?? null);
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return { fout: 'onbekend dak' };
  const r = raw as Record<string, unknown>;
  const omvormer = (v: unknown) => (v == null ? null : getal(v, 100, 100_000) ? Math.round(v as number) : false);
  if (typeof r['aanpassen'] === 'object' && r['aanpassen'] != null) {
    const a = r['aanpassen'] as Record<string, unknown>;
    const omvormerW = omvormer(a['omvormerW']);
    if (!getal(a['voorgevelDeg'], 0, 360) || !getal(a['hellingDeg'], 0, 90) || !getal(a['wpPerPaneel'], 50, 1000) || omvormerW === false) {
      return { fout: 'de voorkant is 0 tot 360°, de helling 0 tot 90°, een paneel 50 tot 1000 Wp' };
    }
    // Hoe de nok loopt (besluit 205): langs of haaks op de straat; weg is langs.
    const nok = a['nok'];
    if (nok != null && nok !== 'langs' && nok !== 'haaks') return { fout: 'de nok loopt langs of haaks op de straat' };
    return dakUitAanpassing({ voorgevelDeg: a['voorgevelDeg'] as number, hellingDeg: a['hellingDeg'] as number, wpPerPaneel: a['wpPerPaneel'] as number, omvormerW, ...(nok ? { nok } : {}) }, panelen, found.meting ?? null);
  }
  const vlakken = Array.isArray(r['vlakken']) ? (r['vlakken'] as Record<string, unknown>[]) : [];
  const omvormerW = omvormer(r['omvormerW']);
  const ok =
    (r['voorgevelDeg'] == null || getal(r['voorgevelDeg'], 0, 360)) &&
    vlakken.length >= 1 &&
    vlakken.length <= 4 &&
    vlakken.every((v) => typeof v === 'object' && v != null && getal(v['azimuthDeg'], 0, 360) && getal(v['tiltDeg'], 0, 90) && getal(v['peakW'], 1, 100_000)) &&
    omvormerW !== false &&
    (r['bron'] === 'gemeten' || r['bron'] === 'bewoner');
  if (!ok) return { fout: 'onbekend dak' };
  // Een andere kant van het dak of een ander aantal dan bij het bevestigen: dan klopt het niet meer.
  if ((r['kant'] ?? null) !== panelen.ligging || (r['aantal'] ?? null) !== (aantalVan(panelen)?.totaal ?? null)) return null;
  return {
    voorgevelDeg: r['voorgevelDeg'] == null ? null : (r['voorgevelDeg'] as number),
    vlakken: vlakken.map((v) => ({ azimuthDeg: v['azimuthDeg'] as number, tiltDeg: v['tiltDeg'] as number, peakW: v['peakW'] as number })),
    omvormerW,
    bron: r['bron'] as Dak['bron'],
    kant: panelen.ligging,
    aantal: aantalVan(panelen)?.totaal ?? null,
    // Hoe de nok loopt (besluit 205), als de bewoner het koos.
    ...(r['nok'] === 'langs' || r['nok'] === 'haaks' ? { nok: r['nok'] } : {}),
  };
}

/** Een bewaard bestand terug; wat niet klopt, telt als niet beantwoord. */
function readAnswers(raw: unknown): ConnectionAnswers | null {
  if (typeof raw !== 'object' || raw == null || (raw as { versie?: unknown }).versie !== 1) return null;
  const r = raw as Record<string, unknown>;
  const fasen = Array.isArray(r['fasen']) ? (r['fasen'] as FoundPhase[]).filter((f) => /^L[123]$/.test(String(f?.id)) && (typeof f.current === 'string') !== (typeof f.power === 'string')) : [];
  const apparaten = Array.isArray(r['apparaten'])
    ? (r['apparaten'] as (FoundAppliance & { opZon: boolean })[]).filter(
        (a) => typeof a?.id === 'string' && typeof a.naam === 'string' && typeof a.remoteStart === 'string' && typeof a.estimatedW === 'number',
      )
    : [];
  // De boiler en de jacuzzi (besluit 186): alleen wat compleet is.
  const buffers = Array.isArray(r['buffers'])
    ? (r['buffers'] as (FoundHeatStore & { opZon: boolean; opgegevenW?: number; bedienen?: boolean; minimum?: StekkerMinimum })[]).filter(
        (b) => typeof b?.id === 'string' && typeof b.naam === 'string' && typeof b.actuator === 'string' && (b.soort === 'boiler' || b.soort === 'jacuzzi' || b.soort === 'stekker') && ['switch', 'setpoint', 'diverter'].includes(b.control) && typeof b.estimatedW === 'number',
      )
    : [];
  const checked = validateConnection(
    {
      ...r,
      opZon: Object.fromEntries([...apparaten, ...buffers].map((a) => [a.id, a.opZon === true])),
      opZonUit: Array.isArray(r['opZonUit']) ? r['opZonUit'] : [],
      vermogen: Object.fromEntries(buffers.flatMap((b) => (b.soort === 'stekker' && typeof b.opgegevenW === 'number' ? [[b.id, b.opgegevenW]] : []))),
      bedienen: Object.fromEntries(buffers.flatMap((b) => (b.soort === 'stekker' && b.bedienen === true ? [[b.id, true]] : []))),
      minimum: Object.fromEntries(buffers.flatMap((b) => (b.soort === 'stekker' && isMinimum(b.minimum) ? [[b.id, b.minimum]] : []))),
    },
    { fasen, apparaten, buffers },
  );
  return checked.ok ? checked.answers : null;
}

/**
 * Wat een versie van vóór het nieuwe Je huis (0.265 en ouder) bij een gebouw niet kent en bij bewaren weglaat (rapport
 * 5.6). Het staat per gebouw ook in het bestand ernaast en komt na een oudere versie daaruit terug (src/web/naast.ts).
 */
export const NIEUW_IN_GEBOUW = ['hoort', 'serre', 'vleugel'] as const;

/**
 * Wat alleen Je huis bij een gebouw zet. Daken en panelen stuurt de gebouwen terug zoals het ze tekent, zonder deze
 * velden; per gebouw (zelfde id en soort) blijven ze dan staan. Wat niet meer past, valt bij het lezen weg.
 */
const ALLEEN_JE_HUIS = ['dakkapellen', 'kaartKapel', 'kaartOmtrek', 'afdak', 'serre', 'vleugel', 'hoort'] as const;

function metGebouwVanJeHuis(daken: Record<string, unknown>, was: readonly Gebouw[]): Record<string, unknown> {
  if (!Array.isArray(daken['gebouwen']) || !was.length) return daken;
  const gebouwen = (daken['gebouwen'] as unknown[]).map((g) => {
    const o = alsObject(g);
    const oud = o ? was.find((x) => x.id === o['id'] && x.soort === o['soort']) : undefined;
    if (!o || !oud) return g;
    const erbij = Object.fromEntries(ALLEEN_JE_HUIS.filter((k) => o[k] === undefined && oud[k] !== undefined).map((k) => [k, oud[k]]));
    // Een vleugel krijgt bij het tekenen het dak van het huis dwars; zijn eigen dak blijft voor als hij weer één laag wordt.
    const dak = oud.vleugel && o['vleugel'] !== false ? { dakvorm: oud.dakvorm, nokDeg: oud.nokDeg } : {};
    return { ...o, ...erbij, ...dak };
  });
  return { ...daken, gebouwen };
}

const alsObject = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x != null && !Array.isArray(x) ? (x as Record<string, unknown>) : null);

/** De nieuwe velden per gebouw, voor het bestand ernaast. */
function gebouwVelden(a: ConnectionAnswers): Record<string, unknown> {
  const per = (a.daken?.gebouwen ?? []).map((g) => [g.id, kies(g as unknown as Record<string, unknown>, NIEUW_IN_GEBOUW)] as const).filter(([, v]) => Object.keys(v).length > 0);
  return { gebouwen: Object.fromEntries(per) };
}

/** De gebouwen zoals bewaard, met wat er ontbreekt uit het bestand ernaast; wat niet (meer) past, valt bij het lezen weg. */
function metGebouwVelden(raw: unknown, velden: Readonly<Record<string, unknown>>): unknown {
  const r = alsObject(raw);
  const daken = alsObject(r?.['daken']);
  const per = alsObject(velden['gebouwen']);
  if (!r || !daken || !per || !Array.isArray(daken['gebouwen'])) return raw;
  const gebouwen = (daken['gebouwen'] as unknown[]).map((g) => {
    const o = alsObject(g);
    const erbij = o && typeof o['id'] === 'string' ? alsObject(per[o['id']]) : null;
    return o && erbij ? vulAan(o, erbij, NIEUW_IN_GEBOUW) : g;
  });
  return { ...r, daken: { ...daken, gebouwen } };
}

export class ConnectionStore {
  readonly #path: string;
  #current: ConnectionAnswers | null = null;
  #writing: Promise<void> = Promise.resolve();

  constructor(logDir: string) {
    this.#path = join(logDir, CONNECTION_FILE);
  }

  async load(): Promise<ConnectionAnswers | null> {
    try {
      const tekst = await readFile(this.#path, 'utf-8');
      const raw: unknown = JSON.parse(tekst);
      // Schreef een oudere versie het bestand intussen, dan komt wat hij bij een gebouw niet kende terug.
      const erbij = await nieuwErbij(this.#path, tekst);
      this.#current = readAnswers(erbij ? metGebouwVelden(raw, erbij) : raw);
    } catch {
      this.#current = null;
    }
    return this.#current;
  }

  get current(): ConnectionAnswers | null {
    return this.#current;
  }

  async save(answers: ConnectionAnswers): Promise<void> {
    this.#current = answers;
    const text = `${JSON.stringify(answers, null, 2)}\n`;
    // Eerst naast het bestand, dan omwisselen; na elkaar, nooit door elkaar. De nieuwe velden van de gebouwen samen ernaast.
    this.#writing = this.#writing.catch(() => {}).then(() => schrijfSamen(this.#path, text, gebouwVelden(answers)));
    await this.#writing;
  }
}

/* ------------------------------------------------------------ de pagina */

const COMPASS: Readonly<Record<Lang, readonly string[]>> = {
  nl: ['op het noorden', 'op het noordoosten', 'op het oosten', 'op het zuidoosten', 'op het zuiden', 'op het zuidwesten', 'op het westen', 'op het noordwesten'],
  en: ['facing north', 'facing north-east', 'facing east', 'facing south-east', 'facing south', 'facing south-west', 'facing west', 'facing north-west'],
};
const compass = (deg: number, lang: Lang) => COMPASS[lang][Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;

export interface ConnectionView {
  /** Wat de bewoner antwoordde, zonder de entiteiten die de dienst erbij zocht. */
  readonly antwoorden: {
    readonly panelen: ConnectionAnswers['panelen'];
    readonly zekering: ConnectionAnswers['zekering'];
    readonly tarief: Tariff | null;
    readonly verwarming: Verwarming;
    readonly voorkantZon: VoorkantZon | null;
    readonly dak: Dak | null;
    /** Panelen op de garage, carport of het tuinhuis (besluit 187). */
    readonly elders: Elders;
    readonly opZon: Readonly<Record<string, boolean>>;
    readonly opZonUit: readonly string[];
    /** Wat de bewoner opgaf bij een stekker zonder eigen meter (besluit 264), in W. */
    readonly vermogen: Readonly<Record<string, number>>;
    /** De stekkers die SunArc mag schakelen (besluit 265). */
    readonly bedienen: readonly string[];
    /** Het minimum per dag van een stekker (besluit 267). */
    readonly minimum: Readonly<Record<string, StekkerMinimum>>;
    /** De netmeter en de omvormers die de bewoner koos (testerronde, november 2026). */
    readonly netmeter: Netmeter | null;
    readonly omvormers: readonly string[];
    /** Daken en panelen zoals de bewoner ze bewaarde (besluit 254), of null. */
    readonly daken: Daken | null;
    /** Auto en laadpaal (besluit 259), zoals bewaard, of null. */
    readonly laden: LadenKeuze | null;
    /** Energie › Thuisaccu (besluit 271), zoals bewaard, of null. */
    readonly accu: AccuKeuze | null;
  } | null;
  /** Auto en laadpaal (besluit 259): wat de app vond en wat er te kiezen is; null zonder Home Assistant. */
  readonly laden: LadenView | null;
  /** Energie › Thuisaccu (besluit 271): de accu's en wat er te kiezen is; null zonder Home Assistant. */
  readonly accu: AccuView | null;
  /**
   * Daken en panelen (besluit 254): elk vlak, bewaard of uit wat er al was,
   * met wat de meting over het hoofddak zegt en de meters om uit te kiezen.
   */
  readonly daken: DakenView;
  /**
   * De sensoren met een vermogen van nu, om uit te kiezen, met wat ze nu zeggen;
   * en welke de regeling bij de laatste start gebruikte.
   */
  readonly vermogens: readonly FoundPower[];
  readonly inGebruik: { readonly netmeter: Netmeter | null; readonly omvormers: readonly string[] };
  /** Hoe de panelen liggen (besluit 157): wat geldt, het voorstel uit de meting, en de dag erbij. */
  readonly ligging: LiggingView;
  /**
   * Per fase de meters om uit te kiezen, en de meter die nu geldt (23 november
   * 2026). Zoals `vermogens` met de sensoren erbij: daaruit kiest de bewoner.
   */
  readonly faseMeters: readonly FoundPhaseMeter[];
  readonly faseMeter: Partial<Record<FoundPhase['id'], { readonly id: string; readonly eenheid: 'A' | 'W'; readonly gekozen: boolean }>>;
  readonly gevonden: {
    readonly fasen: readonly FoundPhase['id'][];
    readonly apparaten: readonly { id: string; naam: string; soort: ApplianceKind | FoundHeatStore['soort']; meet?: boolean }[] };
  /** Wat de configuratie van het huis al vastlegt; dat gaat voor. */
  readonly configuratie: {
    readonly zekering: Fuse | null;
    readonly apparaten: readonly { id: string; naam: string }[];
    readonly panelen: readonly string[];
  };
  readonly zonnesensor: {
    readonly naam: string;
    readonly intervalS: number | null;
    readonly snelGenoeg: boolean | null;
    readonly merk: string | null;
    readonly weg: string;
  } | null;
  /** Wat de antwoorden bij de laatste start aan de regeling toevoegden. */
  readonly inDeRegeling: { readonly toegevoegd: readonly string[]; readonly overgeslagen: readonly string[] };
  /** Is er sinds de start iets veranderd dat pas bij de volgende start meetelt? */
  readonly volgendeStart: boolean;
}

/** Daken en panelen op de pagina (besluit 254). */
export interface DakenView {
  /** Bewaard door de bewoner, of nog uit wat er al was. */
  readonly bewaard: boolean;
  readonly vlakken: readonly (DakVlak & { readonly peakW: number })[];
  readonly voorgevelDeg: number | null;
  readonly omvormerW: number | null;
  /** Wat de meting over het hoofddak zegt (besluit 157), om per vlak naast te leggen. */
  readonly meting: readonly { readonly azimuthDeg: number; readonly tiltDeg: number; readonly peakW: number }[] | null;
  /** De meters om uit te kiezen: alleen de omvormers die bij Omvormers en meters
   * gekozen zijn, met hun naam en wat ze hooguit
   * leveren (stap 4): zelf ingevuld, uit het typenummer, of onbekend.
   */
  readonly meters: readonly { readonly id: string; readonly naam: string; readonly grensW: number | null; readonly grensBron: 'zelf' | 'type' | null }[];
  /** Wat de meting per vlak vond (stap 4), voor het voorstel bij een vlak dat de bewoner zelf instelde. */
  readonly vlakMeting: Readonly<Record<string, VlakStand>>;
  /** Per meter de laatste hele dag, verdeeld per vlak. */
  readonly verdeling: Readonly<Record<string, Verdeling>>;
  /** Wat elk vlak nu levert en bij heldere lucht zou leveren, in W (stap 5). */
  readonly nu: Readonly<Record<string, { readonly w: number | null; readonly helderW: number }>>;
  /** Een vlak dat achterblijft (stap 5), of null. */
  readonly achter: Achter | null;
  /** Het huis van boven (stap 2a): de gebouwen, hun dakvlakken en waar elk vlak ligt. */
  readonly tekening: Tekening;
  /** Kan SunArc de omtrek uit de kaart halen (is de plek van het huis bekend)? */
  readonly kaart: boolean;
  /** Ligt het huis in Nederland (3D BAG)? In huis nagegaan, zonder iets te vragen. */
  readonly nederland: boolean;
  /** Wat de kaarten zeiden, de laatste keer dat de bewoner keek; null als hij nog niet keek. */
  readonly kaartStand: KaartStand | null;
  /** De dakvlakken van het hoofdhuis uit 3D BAG, naast de meting; null zonder. */
  readonly kaartDak: readonly KaartDakvlak[] | null;
}

function dakenView(i: Parameters<typeof dakenNu>[0], c: ConnectionContext): DakenView {
  const { daken, bewaard } = dakenNu(i);
  const ids = c.answers?.omvormers?.length ? c.answers.omvormers : (c.inGebruik?.omvormers ?? []);
  // Een omvormer heet naar zijn apparaat (ronde Energie), tenzij twee gekozen sensoren van hetzelfde apparaat zijn.
  const vind = (id: string) => c.found.vermogens?.find((v) => v.id === id);
  const naam = (id: string) => {
    const v = vind(id);
    if (!v) return id;
    return v.apparaat && ids.filter((x) => vind(x)?.apparaat === v.apparaat).length === 1 ? v.apparaat : v.naam;
  };
  // Leest SunArc één omvormer, dan meet die alles wat nog niet bewaard is.
  const vanzelf = !bewaard && ids.length === 1 ? ids[0]! : null;
  return {
    bewaard,
    vlakken: daken.vlakken.map((v) => ({ ...v, meter: v.meter ?? vanzelf, peakW: Math.round(piekVan(v)) })),
    voorgevelDeg: daken.voorgevelDeg,
    omvormerW: daken.omvormerW,
    meting: c.meting ? c.meting.vlakken.map((v) => ({ azimuthDeg: Math.round(v.azimuthDeg) % 360, tiltDeg: Math.round(v.tiltDeg), peakW: v.peakW })) : null,
    meters: ids.map((id) => {
      const zelf = daken.grenzen?.[id];
      const type = c.grenzen?.[id] ?? (ids.length === 1 ? (daken.omvormerW ?? c.omvormerGevonden ?? null) : null);
      return { id, naam: naam(id), grensW: zelf ?? type ?? null, grensBron: zelf != null ? ('zelf' as const) : type != null ? ('type' as const) : null };
    }),
    vlakMeting: c.vlakMeting?.perLetter ?? {},
    verdeling: c.vlakMeting?.verdeling ?? {},
    // Per meter wat hij nu meet, verdeeld over zijn vlakken (stap 5).
    nu: (() => {
      if (!c.zonNu) return {};
      const w = (id: string) => c.found.vermogens?.find((x) => x.id === id)?.w ?? null;
      const groepen = new Map<string, DakVlak[]>();
      for (const v of daken.vlakken) {
        const id = v.meter ?? (ids.length === 1 ? ids[0]! : '');
        groepen.set(id, [...(groepen.get(id) ?? []), v]);
      }
      const somW = ids.map(w).some((x) => x == null) ? null : ids.reduce((s, id) => s + (w(id) ?? 0), 0);
      return nuPerVlak([...groepen].map(([id, vlakken]) => ({ vlakken, meterW: id ? w(id) : somW })), c.zonNu);
    })(),
    achter: c.vlakMeting?.achter ?? null,
    tekening: tekening(daken, c.huisPlat ? { huisPlat: true } : {}),
    kaart: c.kaart ?? false,
    nederland: c.nederland ?? false,
    kaartStand: daken.kaartStand ?? null,
    kaartDak: daken.kaartDak ?? null,
  };
}

export interface ConnectionContext {
  /** De configuratie zoals in het bestand, zonder de antwoorden. */
  readonly base: SiteConfig;
  readonly found: { readonly fasen: readonly FoundPhase[]; readonly apparaten: readonly FoundAppliance[]; readonly buffers?: readonly FoundHeatStore[]; readonly vermogens?: readonly FoundPower[]; readonly faseMeters?: readonly FoundPhaseMeter[] };
  readonly applied: Pick<Applied, 'toegevoegd' | 'overgeslagen'>;
  /** Zei de bewoner bij Inrichten dat het huis een plat dak heeft (issue 143)? */
  readonly huisPlat?: boolean;
  /** Ligt het huis in Nederland, voor 3D BAG? */
  readonly nederland?: boolean;
  /** De netmeter en de omvormers in de configuratie waarmee de regeling draait. */
  readonly inGebruik?: { readonly netmeter: Netmeter | null; readonly omvormers: readonly string[] };
  /** De antwoorden bij de start, om te zien of er iets veranderde. */
  readonly answersAtStart: ConnectionAnswers | null;
  readonly answers: ConnectionAnswers | null;
  readonly solar: { readonly naam: string; readonly intervalS: number | null; readonly platform: string | null } | null;
  /** De ligging gemeten uit de opbrengst, of null (besluit 157). */
  readonly meting?: Meting | null;
  /** De omvormer uit zijn typenummer in Home Assistant. */
  readonly omvormerGevonden?: number | null;
  /** Kan de omtrek uit de kaart komen (besluit 254)? */
  readonly kaart?: boolean;
  /** De meting per dakvlak en wat elke meter gisteren mat, verdeeld per vlak (stap 4). */
  readonly vlakMeting?: { readonly perLetter: Readonly<Record<string, VlakStand>>; readonly verdeling: Readonly<Record<string, Verdeling>>; readonly achter?: Achter | null } | null;
  /** De zon van nu, voor wat elk vlak nu levert (stap 5). */
  readonly zonNu?: SunPosition | null;
  /** Wat elke omvormer hooguit levert, uit zijn typenummer, per sensor. */
  readonly grenzen?: Readonly<Record<string, number>>;
  /** Auto en laadpaal (besluit 259), uit Home Assistant met de keuzes van nu. */
  readonly laden?: LadenView | null;
  /** Energie › Thuisaccu (besluit 271), uit Home Assistant met de keuzes van nu. */
  readonly accu?: AccuView | null;
}

export function connectionView(c: ConnectionContext, lang: Lang = 'nl'): ConnectionView {
  const grid = c.base.grid;
  // De fasen zoals ze bij bewaren gaan gelden: de keuze van de bewoner, anders wat de dienst vond.
  const fasenNu = fasenMetKeuze(c.found.fasen, c.answers?.faseKeuze, c.found.faseMeters ?? []);
  const liggingIn = {
    configuratie: c.base.geometry,
    dak: c.answers?.dak ?? null,
    meting: c.meting ?? null,
    panelen: c.answers?.panelen ?? null,
    voorkantZon: c.answers?.voorkantZon ?? null,
    omvormerGevonden: c.omvormerGevonden ?? null,
    // Gemeten volgt vanzelf (stap 4): de pagina laat zien waar de berekening mee rekent.
    daken: c.answers?.daken ? metMeting(c.answers.daken, c.vlakMeting?.perLetter ?? {}) : null,
    elders: c.answers?.elders ?? null,
    grenzen: c.grenzen ?? null,
  };
  const planes = c.base.geometry?.solarPlanes ?? [];
  const brand = c.solar ? solarBrand(c.solar.platform, lang) : null;
  const relevant = (a: ConnectionAnswers | null) =>
    JSON.stringify(a ? [a.zekering, a.fasen, a.apparaten.filter((x) => x.opZon).map((x) => x.id), (a.buffers ?? []).filter((x) => x.opZon).map((x) => `${x.id}:${x.opgegevenW ?? ''}:${x.minimum ? `${x.minimum.minuten}@${x.minimum.klok}` : ''}`), [...(a.opZonUit ?? [])].sort(), a.netmeter ?? null, a.omvormers ?? []] : null);
  return {
    antwoorden: c.answers
      ? {
          panelen: c.answers.panelen,
          zekering: c.answers.zekering,
          tarief: c.answers.tarief,
          verwarming: c.answers.verwarming ?? { soort: null, aanvoerC: null },
          voorkantZon: c.answers.voorkantZon ?? null,
          dak: c.answers.dak ?? null,
          elders: c.answers.elders ?? {},
          opZon: Object.fromEntries([...c.answers.apparaten, ...(c.answers.buffers ?? [])].map((a) => [a.id, a.opZon])),
          opZonUit: c.answers.opZonUit ?? [],
          vermogen: Object.fromEntries((c.answers.buffers ?? []).flatMap((b) => (b.opgegevenW != null ? [[b.id, b.opgegevenW]] : []))),
          bedienen: (c.answers.buffers ?? []).filter((b) => b.bedienen === true).map((b) => b.id),
          minimum: Object.fromEntries((c.answers.buffers ?? []).flatMap((b) => (b.minimum ? [[b.id, b.minimum]] : []))),
          netmeter: c.answers.netmeter ?? null,
          omvormers: c.answers.omvormers ?? [],
          daken: c.answers.daken ?? null,
          laden: c.answers.laden ?? null,
          accu: c.answers.accu ?? null,
        }
      : null,
    laden: c.laden ?? null,
    accu: c.accu ?? null,
    vermogens: c.found.vermogens ?? [],
    faseMeters: c.found.faseMeters ?? [],
    faseMeter: c.found.faseMeters ? Object.fromEntries(fasenNu.map((f) => [f.id, { id: (f.current ?? f.power)!, eenheid: f.current ? 'A' : 'W', gekozen: c.answers?.faseKeuze?.[f.id] === (f.current ?? f.power) }])) : {},
    inGebruik: c.inGebruik ?? { netmeter: null, omvormers: [] },
    ligging: liggingView(liggingIn, lang),
    daken: dakenView(liggingIn, c),
    gevonden: {
      fasen: fasenNu.map((f) => f.id),
      // Bij een stekker of hij zijn vermogen zelf meet (besluit 264): anders vraagt de pagina het.
      apparaten: [...c.found.apparaten.map(({ id, naam, soort }) => ({ id, naam, soort })), ...(c.found.buffers ?? []).map(({ id, naam, soort, power }) => ({ id, naam, soort, ...(soort === 'stekker' ? { meet: power != null } : {}) }))],
    },
    configuratie: {
      zekering: grid && grid.phases.length > 0 ? { fasen: grid.phases.length === 3 ? 3 : 1, ampere: grid.phases[0]!.maxA } : null,
      apparaten: [...(c.base.deferrables ?? []), ...(c.base.heatStores ?? [])].map((d) => ({ id: d.id, naam: d.name })),
      // Met de hand een komma: Node in de add-on kent alleen Engelse getallen.
      panelen: planes.map((pl) => `${komma(String(Math.round(pl.peakW / 100) / 10), lang)} kWp ${compass(pl.azimuthDeg, lang)}, ${Math.round(pl.tiltDeg)}°`),
    },
    zonnesensor: c.solar
      ? {
          naam: c.solar.naam,
          intervalS: c.solar.intervalS,
          // Eens per twee minuten of vaker is snel genoeg (besluit 89).
          snelGenoeg: c.solar.intervalS == null ? null : c.solar.intervalS <= 120,
          merk: brand?.merk ?? null,
          weg: brand?.weg ?? '',
        }
      : null,
    // Alleen de twee lijsten: `withConnection` geeft ook de hele configuratie
    // terug (`raw`), met entiteiten, en die hoort niet op de pagina (besluit 45).
    inDeRegeling: { toegevoegd: c.applied.toegevoegd, overgeslagen: c.applied.overgeslagen },
    volgendeStart: relevant(c.answers) !== relevant(c.answersAtStart),
  };
}
