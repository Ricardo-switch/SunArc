/**
 * De indeling van het huis: etages, kamers, zones en waar elk apparaat staat
 * (besluiten 95 en 96).
 *
 * Home Assistant weet het vaak half: gebieden komen uit allerlei koppelingen, en
 * veel lampen hangen nergens. De bewoner deelt het in de proefomgeving zelf in,
 * en dat komt hier terecht. Het is de derde smalle deur in de muur (na de
 * onboarding en het gevoel, 42 en 84), en daarom net zo smal:
 *
 * - één eigen bestand in de logmap, nooit naar Home Assistant, nooit over de
 *   configuratie van het huis heen;
 * - alleen de vaste etages, apparaten die Home Assistant kent, en zones van de
 *   regeling die bestaan; wat er verder in een verzoek staat, wordt niet bewaard
 *   (een apparaat dat Home Assistant niet meer kent ook niet, zie `carryOver`);
 * - een grens op het tempo, en de grens op de grootte die de server al had.
 *
 * De regeling leest de indeling niet. Hij dient de weergave en de assistent.
 */

import { controleerAirco, type AircoKeuze } from './airco-leer.js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SiteConfig } from '../core/model.js';
import type { Lang } from './assistant.js';
import { binnenRuimteOk, erfRuimteOk, leesOpeningen, leesPlek, leesTekening, leesZoneLijn, VORM_BRONNEN, type Opening, type Plek, type TekenRuimte, type VormBron, type ZoneLijn } from './huistekening.js';
import { controleerRollen, doetMee, type Rol, type Rollen } from './regeling.js';
import { controleerBronnen, type Warmtebron } from './warmte.js';
import { kies, nieuwErbij, schrijfSamen, vulAan } from './naast.js';

export const LAYOUT_FILE = 'indeling.json';

/**
 * De etages (95, vrij sinds 112). Een etage heeft een id en een naam; de vaste
 * etages hieronder zijn het voorstel, van boven naar beneden. Buiten is er
 * altijd, en staat los van de volgorde: het is de grond rond het huis.
 */
export type FloorId = string;
export const OUTSIDE_FLOOR = 'buiten';
/** De kanten van het huis die tegen de buren kunnen staan, van de straat af gezien (voor sinds stap 2 van het nieuwe Je huis). */
export const BUUR_KANTEN = ['links', 'rechts', 'achter', 'voor'] as const;
export type BuurKant = (typeof BUUR_KANTEN)[number];
export const STANDARD_FLOORS: readonly { readonly id: string; readonly naam: string }[] = [
  { id: 'e3', naam: '3e verdieping' },
  { id: 'e2', naam: '2e verdieping' },
  { id: 'e1', naam: '1e verdieping' },
  { id: 'bg', naam: 'Begane grond' },
  { id: 'kelder', naam: 'Kelder' },
];
/** De standaardnamen in het Engels (besluit 185), Brits: de eerste verdieping is de first floor. */
const FLOOR_EN: Readonly<Record<string, string>> = { e3: 'Third floor', e2: 'Second floor', e1: 'First floor', bg: 'Ground floor', kelder: 'Basement', [OUTSIDE_FLOOR]: 'Outside' };

/** De vaste etages met hun naam in de taal van de app. */
export function standardFloors(lang: Lang = 'nl'): { id: string; naam: string }[] {
  return STANDARD_FLOORS.map((f) => ({ id: f.id, naam: floorName(f.id, lang) }));
}
/** Zonder eigen volgorde: de etages van een gewoon huis. */
const DEFAULT_ORDER = ['e2', 'e1', 'bg'];
const MAX_FLOORS = 10;

/** De standaardnaam van een etage in de taal van de app, of het id als het een eigen etage is. */
export function floorName(id: string, lang: Lang = 'nl'): string {
  if (lang === 'en' && FLOOR_EN[id]) return FLOOR_EN[id];
  return id === OUTSIDE_FLOOR ? 'Buiten' : (STANDARD_FLOORS.find((f) => f.id === id)?.naam ?? id);
}

/**
 * De etages binnen van een indeling, van boven naar beneden: de eigen volgorde,
 * of anders de gewone drie met wat de kamers nog meer gebruiken op hun vaste
 * plek. Buiten staat er niet bij.
 */
export function floorOrder(layout: Pick<Layout, 'volgorde' | 'kamers'>): string[] {
  if (layout.volgorde?.length) return [...layout.volgorde];
  const used = new Set([...DEFAULT_ORDER, ...layout.kamers.map((k) => k.etage).filter((e) => e !== OUTSIDE_FLOOR)]);
  const standard = STANDARD_FLOORS.map((f) => f.id).filter((id) => used.has(id));
  const own = [...used].filter((id) => !STANDARD_FLOORS.some((f) => f.id === id));
  return [...standard, ...own];
}

export interface LayoutZone {
  readonly id: string;
  readonly naam: string;
  /** Wat voor deel het is, zoals keuken of zithoek (besluit 145), of buiten een gazon of tuinhuis (167). Weg is: de naam zegt het. */
  readonly soort?: RoomType | OutsideZoneType;
  /**
   * Een eigen regeling voor deze zone (besluit 306): wat de regeling met de
   * klimaatapparaten in de zone doet, zoals bij een kamer (138). Weg is: de
   * zone doet mee met de kamer.
   */
  readonly rollen?: Rollen;
  /** Meten met voor de zone (besluit 123, 306). Weg is: het eerste apparaat van de zone meet. */
  readonly meten?: readonly string[];
  /** Het regelgebied uit de configuratie dat deze zone is, als hij een eigen regeling heeft. */
  readonly regelzone?: string | null;
}

/**
 * Wat een buitenruimte is, voor de tekening van het huis (besluit 109). Een
 * tuinhuis geeft zijn lampen aan het tuinhuis in de tuin (besluit 157); een
 * losse garage aan de garage achter de oprit (besluit 166).
 *
 * De voordeur kwam erbij in besluit 269 (issue 153): geen kamer, wel een plek
 * aan de voorgevel, voor de deurbel, de lamp en de camera.
 */
export const OUTSIDE_KINDS = ['oprit', 'tuin', 'voortuin', 'terras', 'balkon', 'tuinhuis', 'garage', 'zijtuin', 'dakterras', 'carport', 'voordeur', 'overkapping'] as const;
export type OutsideKind = (typeof OUTSIDE_KINDS)[number];
/**
 * Wat een deel van een buitenruimte is (besluit 167): een eigen lijst, zoals
 * binnen een keuken of zithoek. Een tuinhuis als deel van de tuin tekent het
 * huisje in de tuin.
 */
// Het overstek van het tuinhuis is een eigen zone, met zijn eigen lampen (besluit 206).
export const OUTSIDE_ZONE_TYPES = ['gazon', 'border', 'terras', 'tuinhuis', 'overstek', 'moestuin', 'vijver', 'pad', 'speelplek', 'oprit', 'carport'] as const;
export type OutsideZoneType = (typeof OUTSIDE_ZONE_TYPES)[number];

/** Een dak op palen (besluit 362): een dicht dak, een veranda met glas, of een pergola met open latten. */
export const KAP_VORMEN = ['overkapping', 'veranda', 'pergola'] as const;
export type KapVorm = (typeof KAP_VORMEN)[number];
export const KAP_MIN_M = 2;
export const KAP_MAX_M = 4;
export interface Kap {
  readonly vorm: KapVorm;
  readonly dak: 'plat' | 'schuin';
  /** De hoogte bij het huis, of los aan de hoge kant. */
  readonly hoogteM: number;
  /** Los in de tuin, ook als hij het huis raakt. Weg: tegen het huis als hij het raakt. */
  readonly los?: true;
}

export interface LayoutOutside {
  /** Alleen bij een overkapping: hoe hij eruitziet. Weg: zoals de naam het zegt. */
  readonly kap?: Kap;
  readonly soort: OutsideKind;
  /** Een auto op de oprit. */
  readonly auto: boolean;
  /** Een tuinhuis of schuur in de tuin. */
  readonly tuinhuis: boolean;
}

/**
 * Wat er rond het huis is (besluit 157), los van de ruimtes in Home Assistant:
 * zo tekent het huis zijn buitenkant. Een ruimte buiten zegt alleen nog bij
 * welk deel zijn lampen en camera horen.
 */
export const AROUND_PARTS = ['oprit', 'auto', 'voortuin', 'tuin', 'terras', 'balkon', 'tuinhuis', 'garage', 'carport', 'schuur', 'jacuzzi', 'border', 'allebei'] as const;
export type AroundPart = (typeof AROUND_PARTS)[number];
/**
 * Garage en carport kwamen er later bij (besluit 166), het schuurtje (het
 * tuinhuis is een schuur met puntdak) en de jacuzzi in besluit 190, de border
 * en allebei (tuinhuis én schuurtje) op 6 november 2026: een indeling van
 * daarvoor kent ze niet, en heeft ze dan niet. Behalve de border: die stond
 * er toen altijd, dus die heeft hij dan wel.
 */
const AROUND_LATER: readonly AroundPart[] = ['garage', 'carport', 'schuur', 'jacuzzi', 'border', 'allebei'];
const AROUND_STANDAARD_AAN: readonly AroundPart[] = ['border'];

/**
 * Waar de thuisaccu staat (besluit 270, idee 123): aan de gevel, in de garage,
 * of binnen in een kamer. Alleen voor de tekening en de bladen; weg is aan de gevel.
 */
export const ACCU_PLEKKEN = ['gevel', 'garage', 'binnen'] as const;
export type AccuPlek = (typeof ACCU_PLEKKEN)[number];
export interface LayoutAccu {
  readonly plek: AccuPlek;
  /** Alleen binnen: de kamer waar hij staat. */
  readonly kamer: string | null;
}

/** Wat voor huis het is (besluit 190), voor de tekening. Weg: vrijstaand. */
export const WONINGEN = ['vrijstaand', 'rij', 'hoek', 'tweekap', 'appartement'] as const;
export type Woning = (typeof WONINGEN)[number];
export type LayoutAround = Readonly<Record<AroundPart, boolean>>;

/**
 * Wat voor kamer het is, voor de inrichting in de tekening (besluit 119).
 * Weg is: een voorstel uit de naam. "leeg" tekent niets.
 */
export const ROOM_TYPES = ['woonkamer', 'woonkeuken', 'keuken', 'eetkamer', 'slaapkamer', 'kinderkamer', 'logeerkamer', 'badkamer', 'toilet', 'hal', 'werkkamer', 'wasruimte', 'bijkeuken', 'berging', 'kelder', 'garage', 'leeg'] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export interface LayoutRoom {
  readonly id: string;
  readonly naam: string;
  readonly etage: FloorId;
  /** Alleen binnen: wat voor kamer het is (besluit 119). Weg is: de naam zegt het. */
  readonly soort?: RoomType;
  /**
   * Meten met (besluit 123): de sensoren waarvan het gemiddelde de temperatuur
   * van de kamer is, sensoren en klimaatapparaten uit het huis. Weg is: zoals
   * de configuratie het zegt.
   */
  readonly meten?: readonly string[];
  /** Alleen op de etage buiten: wat voor ruimte het is (besluit 109). Weg is: de naam zegt het. */
  readonly buiten?: LayoutOutside;
  /** Delen van de kamer, als die ze heeft: keuken en zithoek (95). */
  readonly zones: readonly LayoutZone[];
  /**
   * Waar de zones in de tekening op elkaar aansluiten (besluit 308): een
   * stippellijn in de kamer, geen muur. Alleen bij twee of meer zones; weg:
   * de zones staan alleen als lijst.
   */
  readonly zoneLijn?: ZoneLijn;
  /** Alleen binnen: wat er verwarmt en koelt (besluit 132). Weg is: nog niets vastgelegd. */
  readonly bronnen?: readonly Warmtebron[];
  /**
   * Wat de regeling met elk klimaatapparaat in de kamer doet (besluit 138):
   * houdt op temperatuur, helpt op zon, of alleen kijken. Weg is: zoals de
   * configuratie het zegt; een apparaat dat er niet in staat, kijkt alleen.
   */
  readonly rollen?: Rollen;
  /** Het regelgebied uit de configuratie dat deze kamer is, of null. */
  readonly regelzone: string | null;
  /**
   * Doet mee met de regeling van een andere kamer (besluit 142), op het id van
   * die kamer: zoals een slaapkamer op zolder die de airco in de wasruimte
   * warm houdt. Dan heeft deze kamer geen eigen regelzone; een thermometer
   * die hier gekozen is, telt mee in het gemiddelde van die regeling.
   */
  readonly meedoenMet?: string;
  /** Het gebied in Home Assistant waar deze kamer uit kwam; daar komen nieuwe apparaten vandaan. */
  readonly haGebied: string | null;
  /** Wanneer hij vanzelf uit Home Assistant kwam (besluit 362). Weg: de bewoner zag hem. */
  readonly nieuwMs?: number;
}

export interface LayoutDevice {
  /** De naam in de app, die overal gebruikt wordt (95); weg is de naam uit Home Assistant. */
  readonly naam?: string;
  readonly kamer: string;
  /** Het staat op de vliering boven de kamer (besluit 362): wel in zijn lijst, niet in de tekening. */
  readonly vliering?: true;
  readonly zone: string | null;
  /** Alleen bij een scherm: de gevel waar het hangt, op het id uit de configuratie (besluit 145). Weg is: het voorstel uit de naam. */
  readonly gevel?: string;
  /**
   * Een klimaatapparaat (besluit 197): het bereik dat de regeling aanhoudt, als
   * dat van Home Assistant niet kan kloppen (zoals 0° tot 80°). Weg: wat Home
   * Assistant zegt.
   */
  readonly bereik?: readonly [min: number, max: number];
  /** Een airco: wat hij hoogstens vraagt, en hoeveel hoger hij staat bij verwarmen (besluit 454). */
  readonly airco?: AircoKeuze;
  /** Wat een thermostaat verwarmt, als hij het niet zelf zegt (besluit 197). */
  readonly warmte?: ApparaatWarmte;
  /** Waar het staat in de tekening van Je huis (besluit 308). Weg: de tekening kiest een plek die bij de soort past. */
  readonly plek?: Plek;
  /**
   * Een screen voor een raam (0.187.0): het id van het raam op de etage van zijn plek. Een raam- of deursensor
   * (besluit 403): de deur of het raam waar hij op zit, van elke soort.
   */
  readonly raam?: string;
  /**
   * Een lamp van een lampgroep (besluit 373, stap 6): wat voor lamp het is, voor de tekening en Thuis. Aan en uit
   * gaat altijd met de hele groep; de regeling kijkt hier niet naar.
   */
  readonly lamp?: LampSoort;
  /**
   * Een lampgroep (besluit 403): zijn lampen staan elk apart in de tekening en op Thuis. Weg: de groep staat als één
   * lamp, met het aantal lampen erbij.
   */
  readonly lampenApart?: true;
  /** Alleen bij zonwering (besluit 394): de soort, als Home Assistant het niet goed zegt. Weg: wat Home Assistant zegt. */
  readonly zonwering?: ZonweringSoort;
  /** Alleen bij een gordijn (besluit 394): hoe hij opengaat. Weg: dubbel. */
  readonly opent?: GordijnOpening;
}

/**
 * De soort zonwering (besluit 394): een screen of zonnescherm buiten, een rolluik buiten, een gordijn of rolgordijn
 * (ook plissé) binnen het glas. Uit de klasse in Home Assistant, of gekozen bij het apparaat.
 */
export const ZONWERING_SOORTEN = ['screen', 'zonnescherm', 'rolluik', 'gordijn', 'rolgordijn'] as const;
export type ZonweringSoort = (typeof ZONWERING_SOORTEN)[number];

/** Hoe een gordijn opengaat (besluit 394): dubbel (twee helften naar opzij), of het hele doek naar links of rechts. */
export const GORDIJN_OPENINGEN = ['dubbel', 'links', 'rechts'] as const;
export type GordijnOpening = (typeof GORDIJN_OPENINGEN)[number];

/** Wat een thermostaat verwarmt (besluit 197): de cv-ketel, elektrisch, of de bewoner weet het niet. */
export const APPARAAT_WARMTE = ['cv', 'elektrisch', 'weetniet'] as const;
export type ApparaatWarmte = (typeof APPARAAT_WARMTE)[number];
/** Een bereik binnen wat een kamer kan zijn; daarbuiten kan het niet kloppen (besluit 197). */
export const BEREIK_MIN_C = 4;
export const BEREIK_MAX_C = 35;

/** Waar het erf vandaan komt (besluit 362). */
export const ERF_BRONNEN = ['kadaster', 'schatting'] as const;
export type ErfBron = (typeof ERF_BRONNEN)[number];
/** Waar de erfgrens zelf vandaan komt (stap 7): het kadaster, de schatting, een leeg vel (het huis plus 3 m), of zelf gesleept. */
export const GRENS_BRONNEN = ['kadaster', 'schatting', 'leeg', 'eigen'] as const;
export type GrensBron = (typeof GRENS_BRONNEN)[number];
/** De erfgrens (stap 7): een lijn met rechte hoeken om het erf, los van de delen erbinnen, in de meters van de plattegrond. */
export interface ErfGrens {
  readonly bron: GrensBron;
  readonly punten: readonly (readonly [number, number])[];
}

/**
 * Een erfgrens zoals de pagina hem stuurt: vier tot zestig hoeken met rechte randen. `schuif` gaat eraf (de hoek
 * van het hoofdhuis op het papier). Null als het geen goede grens is.
 */
export function leesErfGrens(x: unknown, schuif: { u: number; v: number } = { u: 0, v: 0 }): ErfGrens | null {
  if (typeof x !== 'object' || x == null || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (!GRENS_BRONNEN.includes(o['bron'] as GrensBron) || !Array.isArray(o['punten'])) return null;
  const lijst = o['punten'] as unknown[];
  if (lijst.length < 4 || lijst.length > 60) return null;
  const getal = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 2000;
  const punten: [number, number][] = [];
  for (const q of lijst) {
    if (!Array.isArray(q) || q.length !== 2 || !getal(q[0]) || !getal(q[1])) return null;
    punten.push([Math.round((q[0] - schuif.u) * 10) / 10, Math.round((q[1] - schuif.v) * 10) / 10]);
  }
  const recht = punten.every((q, i) => {
    const r = punten[(i + 1) % punten.length]!;
    return Math.abs(q[0] - r[0]) < 0.05 || Math.abs(q[1] - r[1]) < 0.05;
  });
  return recht ? { bron: o['bron'] as GrensBron, punten } : null;
}

/** Een lampgroep als één lamp, of zijn losse lampen. */
export const LAMPGROEP_KEUZES = ['samen', 'los'] as const;
export type LampgroepKeuze = (typeof LAMPGROEP_KEUZES)[number];

export interface Layout {
  readonly versie: 1;
  /** Eigen namen voor de etages; een etage zonder naam heet zoals in `floorName`. */
  readonly etages: Readonly<Partial<Record<FloorId, string>>>;
  /** De etages binnen, van boven naar beneden (besluit 112). Weg: zie `floorOrder`. */
  readonly volgorde?: readonly string[];
  readonly kamers: readonly LayoutRoom[];
  /** Per apparaat, op de sleutel die het huis gebruikt (actuator-id of entity-ID). */
  readonly apparaten: Readonly<Record<string, LayoutDevice>>;
  /** Apparaten die de bewoner in de app niet wil zien, zoals een lamp die nergens hoort. */
  readonly verborgen?: readonly string[];
  /** Kamers die de bewoner verborg (besluit 362): niet in het huis, hun lampen wel bij Apparaten. */
  readonly kamersVerborgen?: readonly string[];
  /**
   * De gebieden uit Home Assistant die SunArc kent (besluit 362): alleen een
   * ander gebied komt er vanzelf bij, zie kamers-ha.ts. Weg: nog nooit gekeken.
   */
  readonly haBekend?: readonly string[];
  /**
   * Of de gebieden met alleen een thermometer, bewegingsmelder of raamcontact al één keer als kamer zijn
   * meegekomen (aanvulling besluit 362). Daarna komt zo'n gebied alleen nog als het nieuw is.
   */
  readonly haMelders?: true;
  /**
   * Per groep (op zijn entity-ID) of hij als één lamp in het huis staat of zijn
   * losse lampen. Weg: samen, tenzij een van de lampen al zelf ingesteld is.
   */
  readonly lampgroepen?: Readonly<Record<string, LampgroepKeuze>>;
  /**
   * Wat er onder het dak is (besluit 111 en 362): de etage die eronder ligt
   * (een zolder), `vliering`, `dicht` (het schuine dak ligt op de bovenste
   * etage) of `geen` (een plat dak). Weg: de dienst raadt het.
   */
  readonly dak?: FloorId | 'geen' | 'vliering' | 'dicht';
  /**
   * De vliering (besluit 362): hoe hoog hij in de nok is, voor een huis waar de
   * kaart het dak niet van gemeten heeft, en in welke kamer het luik zit.
   */
  readonly vliering?: { readonly hoogteM?: number; readonly luik?: string };
  /** Een eigen hoogte per etage in meters (besluit 372), 2,2 tot 4; weg: uit de goot en het aantal etages. */
  readonly etageHoogte?: Readonly<Record<string, number>>;
  /** Wat er rond het huis is (besluit 157). Weg: de buitenruimtes zeggen het. */
  readonly rond?: LayoutAround;
  /** Wat voor huis het is (besluit 190). Weg: vrijstaand. */
  readonly woning?: Woning;
  /**
   * Welke muren tegen de buren staan (schets Wand-Huis-Woning, 20 november
   * 2026), van de straat af gezien. Daar komt geen raam of deur. Weg: nog niet
   * gekozen, dan stelt Je huis voor wat de kaart ziet.
   */
  readonly buren?: readonly BuurKant[];
  /**
   * Stap 2 van het nieuwe Je huis: van een muur die maar voor een deel tegen
   * het buurhuis staat, welk deel, in meters vanaf het begin van die muur
   * (links of vooraan). Weg: de hele muur.
   */
  readonly burenDeel?: Readonly<Partial<Record<BuurKant, readonly [number, number]>>>;
  /** Welke gedeelde muren tegen iets kouds van de buren staan, een garage of berging (besluit 371): gedeeld, niet warm. */
  readonly burenKoud?: readonly BuurKant[];
  /**
   * De bewoner zag het voorstel uit de muren tegen de buren (besluit 362) en
   * koos. Weg: zegt de kaart iets anders dan hij eerder koos, dan vraagt Je
   * huis het één keer opnieuw.
   */
  readonly woningGezien?: true;
  /**
   * De bewoner koos de muren tegen de buren terwijl de voorkant bekend was
   * (besluit 365). Een keuze van daarvoor kan aan de verkeerde kant staan: wijkt
   * hij af van de 3D-kaart, dan vraagt Je huis het nog één keer.
   */
  readonly woningGezienStraat?: true;
  /**
   * Opgeruimd (besluit 374): wat bij Vorm een naam kreeg, is opnieuw genoemd bij
   * Etages en kamers, of er was niets op te ruimen. Daarna is een deel met een
   * naam gewoon een kamer in dat deel, en vraagt Je huis het niet meer. 1: zo ver
   * als besluit 374, 2: ook de namen van de kaart (besluit 375). Bewaard als
   * true betekent 1.
   */
  readonly opgeruimd?: 1 | 2;
  /**
   * Hoe de bewoner begint (besluit 370): van de kaart, zelf tekenen, of het
   * Standaardhuis (dan toont Thuis altijd het standaardhuis, en blijft een
   * tekening bewaard). Weg: SunArc leidt het af uit wat er is.
   */
  readonly manier?: Manier;
  /**
   * Je huis stap voor stap: bij welke vraag de bewoner is na het begin. Weg:
   * klaar, of een huis van voor dit bestond.
   */
  readonly stap?: HuisStap;
  /**
   * Welke kamer uit Home Assistant een los gebouw op het erf is: het id van
   * het gebouw, en de kamer op Buiten.
   */
  readonly erfKamers?: Readonly<Record<string, string>>;
  /**
   * Een appartement: op welke verdieping de woning begint
   * (0 is de begane grond) en hoeveel verdiepingen van het gebouw erboven
   * liggen. Met niets erboven is het dak ook van de bewoner. Weg: 1 en 1.
   */
  readonly verdieping?: number;
  readonly erboven?: number;
  /** Waar de thuisaccu staat (besluit 270). Weg: aan de gevel. */
  readonly accu?: LayoutAccu;
  /**
   * Je huis getekend (besluit 308): per etage binnen de ruimtes als
   * rechthoeken in meters vanaf de linker voorhoek van het hoofdhuis. Weg:
   * nog niet getekend.
   */
  readonly plattegrond?: Readonly<Record<FloorId, readonly TekenRuimte[]>>;
  /**
   * Op welke bron de tekening gemaakt is (besluit 308, stap 4). Is de bron bij
   * Daken en panelen dezelfde, dan is de buitenmuur van de tekening de
   * buitenkant (ook als je hem rechttrok); anders vallen de ruimtes op de
   * nieuwe vorm. Weg: dezelfde.
   */
  readonly plattegrondBron?: VormBron;
  /**
   * Waar het erf vandaan komt (besluit 362): de grens van het kadaster, of de
   * schatting om de gebouwen. Weg: het kadaster als Buiten nog niet getekend
   * is, anders de schatting tot de bewoner kiest.
   */
  readonly erf?: ErfBron;
  /** De erfgrens zelf (stap 7). Weg: de rechthoek van `erf`. */
  readonly erfGrens?: ErfGrens;
  /**
   * De tekening ligt op de kaart. Weg: van voor dit bestond; toen bewaarde Je
   * huis zijn eigen beginrechthoek, en kon de tekening scheef op de kaart
   * liggen (`beginStand` kijkt daarnaar).
   */
  readonly opKaart?: true;
  /** De deuren, ramen en de voordeur per etage (0.187.0), in dezelfde meters als de plattegrond. */
  readonly openingen?: Readonly<Record<FloorId, readonly Opening[]>>;
}

export interface LayoutKnown {
  /** De apparaten die het huis nu kent. */
  readonly deviceIds: ReadonlySet<string>;
  /**
   * Wat daarvan door de keuze voor een groep of losse lampen niet in het huis
   * kan staan. Het houdt zijn instellingen, maar is geen reden om een indeling
   * te weigeren: is zijn kamer weg, dan valt het weg.
   */
  readonly rustend?: ReadonlySet<string>;
  /** De regelgebieden uit de configuratie. */
  readonly zoneIds: ReadonlySet<string>;
  /** De gevels uit de configuratie (besluit 145); weg is: geen gevels, dus geen gevel per scherm. */
  readonly gevelIds?: ReadonlySet<string>;
  /**
   * Per lamp die niet meer los in het huis staat (uitgezet of verborgen in Home
   * Assistant), de groep die hem nu als één lamp toont.
   */
  readonly opvolgers?: ReadonlyMap<string, string>;
}

/**
 * De apparaten die het huis nog kent. Een lamp die de bewoner in Home Assistant
 * uitzette, staat niet meer in het huis; zijn plek gaat naar de groep die hem nu
 * toont, als die zelf nog geen plek heeft. Zijn eigen naam niet, want die hoorde
 * bij de losse lamp. Wat het huis helemaal niet meer kent, valt weg: een oude
 * indeling mag het bewaren van een nieuwe nooit blokkeren.
 */
/**
 * Meten met (besluit 123): sensoren die het huis kent, hooguit zes, zonder
 * dubbele. Een sensor die het huis niet meer kent, valt stil weg, net als bij de
 * rollen en de bronnen; een hernoemde gaat naar zijn opvolger als het huis die
 * kent. Op 15 november 2026 heette `climate.sonoff_thermostaat` in Home
 * Assistant intussen anders, en daarna kon niets in de indeling meer bewaard
 * worden. Viel alles weg, dan kiest de app weer zelf (geen lijst): leeg blijft
 * alleen leeg als de bewoner dat koos.
 */
function leesMeten(waarde: unknown, known: Pick<LayoutKnown, 'deviceIds' | 'opvolgers'>): { ok: true; meten: string[] | undefined } | { ok: false } {
  if (!Array.isArray(waarde) || waarde.some((x) => typeof x !== 'string')) return { ok: false };
  const ids = [...new Set((waarde as string[]).map((id) => (known.deviceIds.has(id) ? id : (known.opvolgers?.get(id) ?? id))).filter((id) => known.deviceIds.has(id)))];
  if (ids.length > 6) return { ok: false };
  return { ok: true, meten: ids.length === 0 && waarde.length > 0 ? undefined : ids };
}

/**
 * Wat alleen in de tekening bestaat (besluit 333): een radiator
 * (`radiator:<kamer>` of `radiator:<kamer>:<n>`) en de buitenunit van een airco
 * (`buitenunit:<airco>`). Ze bestaan niet in Home Assistant, maar wel in Je huis,
 * met een plek; daarom vallen ze bij het bewaren niet weg en kun je ze verbergen.
 * De laadpaal (`laadpaal:<apparaat>`, besluit 366) bestaat wel, maar staat als
 * plek in de tekening: Je huis zet hem erbij, en waar je hem neerzet, staat hij op Thuis.
 */
/** Hoe je begint met Je huis (besluit 370). */
export const MANIEREN = ['kaart', 'zelf', 'standaard'] as const;
export type Manier = (typeof MANIEREN)[number];
/** De vragen van Je huis stap voor stap, op volgorde. */
export const HUIS_STAPPEN = ['straat', 'buiten', 'kamers', 'erf'] as const;
export type HuisStap = (typeof HUIS_STAPPEN)[number];

export const EIGEN_ID = /^(?:radiator|buitenunit|laadpaal):[A-Za-z0-9_.-]{1,80}(?::\d{1,3})?$/;

export function carryOver(apparaten: Readonly<Record<string, unknown>>, known: Pick<LayoutKnown, 'deviceIds' | 'opvolgers'>): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  const moved: Record<string, unknown> = {};
  for (const [id, v] of Object.entries(apparaten)) {
    if (known.deviceIds.has(id) || EIGEN_ID.test(id)) {
      kept[id] = v;
      continue;
    }
    const to = known.opvolgers?.get(id);
    if (to == null || !known.deviceIds.has(to) || to in apparaten || to in moved) continue;
    if (typeof v === 'object' && v != null && !Array.isArray(v)) {
      const { naam: _naam, ...rest } = v as Record<string, unknown>;
      moved[to] = rest;
    }
  }
  return { ...moved, ...kept };
}

export type LayoutResult =
  | { readonly ok: true; readonly layout: Layout }
  | { readonly ok: false; readonly status: 400 | 429 | 503; readonly reden: string };

const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
export const MAX_ROOMS = 60;
/** Wat er onder het dak kan zijn als er geen etage onder ligt. */
const GEEN_ZOLDER = ['geen', 'vliering', 'dicht'];
/** Wat voor lamp (besluit 373): een plafonnière, een plafondspot, een staande lamp of een wandlamp. */
export const LAMP_SOORTEN = ['plafonniere', 'spot', 'staand', 'wand'] as const;
export type LampSoort = (typeof LAMP_SOORTEN)[number];
/** Hoe hoog een vliering in de nok kan zijn. */
export const VLIERING_MIN_M = 0.5;
export const VLIERING_MAX_M = 3;
/** Hoeveel gebieden uit Home Assistant SunArc onthoudt. */
export const MAX_GEBIEDEN = 500;
const MAX_ZONES = 8;
const MAX_DEVICES = 600;

function name(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  return t.length >= 1 && t.length <= max ? t : null;
}

/**
 * Toetst een indeling en geeft alleen de bekende velden terug, of een reden.
 * Zuiver, zodat de tests elke regel los kunnen raken.
 */
/**
 * Het herstel (besluit 142). "Geregeld als" verhuisde eerst de regeling van
 * een kamer naar een andere, in plaats van ze te delen. De kamer met de
 * apparaten kreeg toen een nieuwe zone (`zolder-2`), en de andere hield een
 * zone vast die niet meer bestond. Zo'n kamer doet voortaan mee met de kamer
 * die zijn zone kreeg, en die krijgt de oude zone terug, met het comfort dat
 * erbij hoorde. `weg` zegt welke kamer welke verdwenen zone had; zonder is
 * het elke kamer zonder eigen apparaten die zo'n zone vasthoudt.
 */
export function herstelMeedoen(kamers: readonly LayoutRoom[], weg?: ReadonlyMap<string, string>): LayoutRoom[] {
  const uit = [...kamers];
  const kandidaten = weg ?? new Map(kamers.filter((k) => k.regelzone != null && k.meedoenMet == null && !doetMee(k.rollen)).map((k) => [k.id, k.regelzone!] as const));
  for (const [kid, oud] of kandidaten) {
    const i = uit.findIndex((x) => x.id === kid);
    const kamer = uit[i];
    if (!kamer || kamer.meedoenMet != null) continue;
    const afgeleid = (z: string | null) => z != null && z.startsWith(`${oud}-`) && /^\d+$/.test(z.slice(oud.length + 1));
    const j = uit.findIndex((x) => x.id !== kid && afgeleid(x.regelzone) && doetMee(x.rollen));
    if (j < 0 || uit.some((x, n) => n !== i && x.regelzone === oud)) continue;
    const eigenaar = uit[j]!;
    uit[j] = { ...eigenaar, regelzone: oud };
    uit[i] = { ...kamer, regelzone: null, meedoenMet: eigenaar.id };
  }
  return uit;
}

/** Hoe een overkapping eruitziet; wat niet klopt, valt weg. */
function leesKap(x: unknown): Kap | undefined {
  if (typeof x !== 'object' || x == null || Array.isArray(x)) return undefined;
  const { vorm, dak, hoogteM, los } = x as Record<string, unknown>;
  if (!KAP_VORMEN.includes(vorm as KapVorm) || (dak !== 'plat' && dak !== 'schuin') || typeof hoogteM !== 'number' || !(hoogteM >= KAP_MIN_M && hoogteM <= KAP_MAX_M)) return undefined;
  return { vorm: vorm as KapVorm, dak, hoogteM: Math.round(hoogteM * 10) / 10, ...(los === true ? { los: true as const } : {}) };
}

/**
 * Hoort de kamer bij de verwarming: regelt hij, doet hij met een andere kamer
 * mee, of een andere met hem? Zijn regelgebied bestaat ook zonder de kamer
 * verder, dus verbergen, weghalen en naar buiten kan dan niet (besluit 362).
 */
export function hoortBijVerwarming(kamers: readonly LayoutRoom[], k: LayoutRoom): boolean {
  return k.regelzone != null || k.meedoenMet != null || k.zones.some((z) => z.regelzone != null) || kamers.some((x) => x.meedoenMet === k.id);
}

export function validateLayout(body: unknown, known: LayoutKnown): { ok: true; layout: Layout } | { ok: false; reden: string } {
  if (typeof body !== 'object' || body == null || Array.isArray(body)) return { ok: false, reden: 'verwacht een object' };
  const b = body as Record<string, unknown>;
  if (b['versie'] !== 1) return { ok: false, reden: 'versie moet 1 zijn' };

  // De volgorde van de etages binnen (besluit 112): eigen ids mogen, buiten niet.
  const volgordeIn = b['volgorde'];
  let volgorde: string[] | undefined;
  if (volgordeIn !== undefined) {
    if (!Array.isArray(volgordeIn) || volgordeIn.length === 0 || volgordeIn.length > MAX_FLOORS) return { ok: false, reden: `volgorde is een lijst van 1 tot ${MAX_FLOORS} etages` };
    volgorde = [];
    for (const id of volgordeIn) {
      if (typeof id !== 'string' || !ID.test(id) || id === OUTSIDE_FLOOR || volgorde.includes(id)) return { ok: false, reden: 'volgorde heeft een ongeldige of dubbele etage' };
      volgorde.push(id);
    }
  }
  const bekend = (id: string) => id === OUTSIDE_FLOOR || (volgorde ? volgorde.includes(id) : STANDARD_FLOORS.some((f) => f.id === id));
  /** Een etage binnen die bestaat: daar kan getekend worden (besluit 308). */
  const binnenEtage = (id: string) => id !== OUTSIDE_FLOOR && bekend(id);

  const etagesIn = b['etages'] ?? {};
  if (typeof etagesIn !== 'object' || etagesIn == null || Array.isArray(etagesIn)) return { ok: false, reden: 'etages is een object' };
  const etages: Partial<Record<FloorId, string>> = {};
  for (const [k, v] of Object.entries(etagesIn as Record<string, unknown>)) {
    if (!bekend(k)) return { ok: false, reden: `onbekende etage "${k}"` };
    const n = name(v, 40);
    if (n == null) return { ok: false, reden: `de naam van etage ${k} is leeg of te lang` };
    etages[k] = n;
  }

  const kamersIn = b['kamers'];
  if (!Array.isArray(kamersIn)) return { ok: false, reden: 'kamers is een lijst' };
  if (kamersIn.length > MAX_ROOMS) return { ok: false, reden: `hooguit ${MAX_ROOMS} kamers` };
  const kamers: LayoutRoom[] = [];
  const roomIds = new Set<string>();
  const regelzones = new Set<string>();
  /** Kamers met een zone die er niet meer is, met die zone (besluit 142). */
  const weg = new Map<string, string>();
  for (const [i, r] of kamersIn.entries()) {
    if (typeof r !== 'object' || r == null || Array.isArray(r)) return { ok: false, reden: `kamer ${i} is geen object` };
    const k = r as Record<string, unknown>;
    const id = k['id'];
    if (typeof id !== 'string' || !ID.test(id) || roomIds.has(id)) return { ok: false, reden: `kamer ${i} heeft geen geldig of een dubbel id` };
    roomIds.add(id);
    const naam = name(k['naam'], 40);
    if (naam == null) return { ok: false, reden: `de naam van kamer ${id} is leeg of te lang` };
    const etage = k['etage'];
    if (typeof etage !== 'string' || !bekend(etage)) return { ok: false, reden: `kamer ${id} staat op een onbekende etage` };
    const zonesIn = k['zones'] ?? [];
    if (!Array.isArray(zonesIn) || zonesIn.length > MAX_ZONES) return { ok: false, reden: `kamer ${id}: zones is een lijst van hooguit ${MAX_ZONES}` };
    const zones: LayoutZone[] = [];
    const zoneIds = new Set<string>();
    for (const z of zonesIn) {
      const zz = (typeof z === 'object' && z != null ? z : {}) as Record<string, unknown>;
      const zid = zz['id'];
      const zn = name(zz['naam'], 40);
      if (typeof zid !== 'string' || !ID.test(zid) || zoneIds.has(zid) || zn == null) return { ok: false, reden: `kamer ${id} heeft een ongeldige zone` };
      zoneIds.add(zid);
      const zs = zz['soort'];
      // Binnen de soorten van een kamer, buiten die van een buitenruimte (besluit 167).
      const soorten: readonly string[] = etage === OUTSIDE_FLOOR ? OUTSIDE_ZONE_TYPES : ROOM_TYPES;
      if (zs !== undefined && zs !== null && !soorten.includes(zs as string)) return { ok: false, reden: `zone ${zid}: soort is ${soorten.join(', ')}` };
      // Een eigen regeling voor de zone (besluit 306): binnen, met rollen, meten en een regelgebied.
      let zRollen: Record<string, Rol> | undefined;
      let zMeten: string[] | undefined;
      let zRz: string | null = null;
      if (etage !== OUTSIDE_FLOOR && zz['rollen'] !== undefined && zz['rollen'] !== null) {
        const c = controleerRollen(`${id}/${zid}`, zz['rollen'], known.deviceIds);
        if (!c.ok) return { ok: false, reden: c.reden };
        zRollen = c.rollen;
        const zm = zz['meten'];
        if (zm !== undefined && zm !== null) {
          const m = leesMeten(zm, known);
          if (!m.ok) return { ok: false, reden: `zone ${zid}: meten is een lijst van hooguit zes sensoren` };
          zMeten = m.meten;
        }
        const r = zz['regelzone'];
        if (typeof r === 'string' && ID.test(r)) zRz = r;
      }
      zones.push({ id: zid, naam: zn, ...(zs != null ? { soort: zs as RoomType | OutsideZoneType } : {}), ...(zRollen ? { rollen: zRollen, regelzone: zRz } : {}), ...(zMeten ? { meten: zMeten } : {}) });
    }
    // De regeling per kamer (besluit 138); buiten valt het weg.
    let rollen: Record<string, Rol> | undefined;
    if (k['rollen'] !== undefined && k['rollen'] !== null && etage !== OUTSIDE_FLOOR) {
      const c = controleerRollen(id, k['rollen'], known.deviceIds);
      if (!c.ok) return { ok: false, reden: c.reden };
      rollen = c.rollen;
    }
    let rz = k['regelzone'] ?? null;
    if (rz !== null) {
      if (typeof rz !== 'string' || !ID.test(rz)) return { ok: false, reden: `kamer ${id} regelt een onbekende zone` };
      // Een kamer met rollen mag een eigen zone hebben, ook als de configuratie hem (nog) niet kent.
      if (!(known.zoneIds.has(rz) || rollen !== undefined)) {
        // Een zone die er niet meer is (besluit 142): niet weigeren, want dan kan
        // de bewoner niets meer bewaren; hieronder komt het goed.
        weg.set(id, rz);
        rz = null;
      } else {
        if (regelzones.has(rz)) return { ok: false, reden: `zone ${rz} hoort al bij een andere kamer` };
        regelzones.add(rz);
      }
    }
    // Meedoen met een andere kamer (besluit 142); wie dat is, staat hieronder vast als alle kamers er zijn.
    const md = k['meedoenMet'];
    if (md !== undefined && md !== null && (typeof md !== 'string' || !ID.test(md) || md === id)) return { ok: false, reden: `kamer ${id} doet mee met een onbekende kamer` };
    const meedoenMet = typeof md === 'string' && etage !== OUTSIDE_FLOOR ? md : undefined;
    const ha = k['haGebied'] ?? null;
    if (ha !== null && (typeof ha !== 'string' || ha.length > 80)) return { ok: false, reden: `kamer ${id} heeft een ongeldig gebied` };
    // Wat een buitenruimte is (besluit 109); op een andere etage valt het weg.
    const bi = k['buiten'];
    let buiten: LayoutOutside | undefined;
    if (bi !== undefined && bi !== null && etage === 'buiten') {
      const o = (typeof bi === 'object' && !Array.isArray(bi) ? bi : {}) as Record<string, unknown>;
      if (!(OUTSIDE_KINDS as readonly unknown[]).includes(o['soort']) || typeof o['auto'] !== 'boolean' || typeof o['tuinhuis'] !== 'boolean') {
        return { ok: false, reden: `buitenruimte ${id}: soort is ${OUTSIDE_KINDS.join(', ')}, met auto en tuinhuis als ja of nee` };
      }
      const kap = o['soort'] === 'overkapping' ? leesKap(o['kap']) : undefined;
      buiten = { soort: o['soort'] as OutsideKind, auto: o['auto'], tuinhuis: o['tuinhuis'], ...(kap ? { kap } : {}) };
    }
    // Wat voor kamer het is (besluit 119); buiten valt het weg.
    const so = k['soort'];
    if (so !== undefined && so !== null && !(ROOM_TYPES as readonly unknown[]).includes(so)) return { ok: false, reden: `kamer ${id}: soort is ${ROOM_TYPES.join(', ')}` };
    const soort = so != null && etage !== OUTSIDE_FLOOR ? (so as RoomType) : undefined;
    // Meten met (besluit 123): zie leesMeten. Leeg is een keuze (issue 133/134): geen meter in deze kamer, niet "laat de app kiezen".
    const me = k['meten'];
    let meten: string[] | undefined;
    if (me !== undefined && me !== null) {
      const m = leesMeten(me, known);
      if (!m.ok) return { ok: false, reden: `kamer ${id}: meten is een lijst van hooguit zes sensoren` };
      meten = m.meten;
    }
    // Wat er verwarmt en koelt (besluit 132); buiten valt het weg. Een apparaat dat
    // het huis niet meer kent, valt weg, en daarmee op zon: anders kan de
    // bewoner niets meer bewaren als er iets uit Home Assistant verdwijnt.
    let bronnen: Warmtebron[] | undefined;
    if (k['bronnen'] !== undefined && k['bronnen'] !== null && etage !== OUTSIDE_FLOOR) {
      const c = controleerBronnen(id, k['bronnen']);
      if (!c.ok) return { ok: false, reden: c.reden };
      bronnen = c.bronnen.map((b) => (b.apparaat && !known.deviceIds.has(b.apparaat) ? (({ apparaat: _a, opZon: _z, ...rest }) => rest)(b) : b));
      // Een zone die de kamer niet (meer) heeft: dan hangt hij in de hele kamer.
      bronnen = bronnen.map((b) => (b.zone && !zones.some((z) => z.id === b.zone) ? (({ zone: _z, ...rest }) => rest)(b) : b));
      if (bronnen.length === 0) bronnen = undefined;
    }
    // De zonelijn in de tekening (besluit 308): klopt hij niet meer, dan valt hij weg.
    const zoneLijn = etage === OUTSIDE_FLOOR ? null : leesZoneLijn(k['zoneLijn'], zones.length);
    kamers.push({ id, naam, etage, zones, ...(zoneLijn ? { zoneLijn } : {}), regelzone: meedoenMet ? null : (rz as string | null), haGebied: ha as string | null, ...(typeof k['nieuwMs'] === 'number' && Number.isFinite(k['nieuwMs']) && k['nieuwMs'] > 0 ? { nieuwMs: k['nieuwMs'] } : {}), ...(buiten ? { buiten } : {}), ...(soort ? { soort } : {}), ...(meten ? { meten } : {}), ...(bronnen ? { bronnen } : {}), ...(rollen ? { rollen } : {}), ...(meedoenMet ? { meedoenMet } : {}) });
    if (meedoenMet && rz) regelzones.delete(rz);
  }
  // Wie meedoet, doet mee met een kamer die er is en zelf niet meedoet met een ander.
  for (const k of kamers) {
    if (k.meedoenMet == null) continue;
    const doel = kamers.find((x) => x.id === k.meedoenMet);
    if (!doel || doel.meedoenMet != null || doel.etage === OUTSIDE_FLOOR) return { ok: false, reden: `kamer ${k.id} doet mee met een kamer die zelf geen regeling heeft` };
  }
  // Het herstel van "Geregeld als" (besluit 142).
  for (const [i, k] of herstelMeedoen(kamers, weg).entries()) kamers[i] = k;
  regelzones.clear();
  for (const k of kamers) if (k.regelzone != null) regelzones.add(k.regelzone);
  // De zones met een eigen regeling (besluit 306): elk een eigen regelgebied, nooit dat van een ander.
  for (const [i, k] of kamers.entries()) {
    if (!k.zones.some((z) => z.rollen)) continue;
    const zones = k.zones.map((z) => {
      if (!z.rollen) return z;
      if (!doetMee(z.rollen)) return { ...z, regelzone: null };
      let zid = z.regelzone ?? null;
      if (zid == null || regelzones.has(zid)) {
        zid = `${k.id}-${z.id}`;
        for (let n = 2; regelzones.has(zid) || known.zoneIds.has(zid); n++) zid = `${k.id}-${z.id}-${n}`;
      }
      regelzones.add(zid);
      return { ...z, regelzone: zid };
    });
    kamers[i] = { ...k, zones };
  }
  // Een kamer die voor het eerst meedoet, krijgt een eigen zone, met haar eigen id als dat vrij is.
  for (const [i, k] of kamers.entries()) {
    if (k.regelzone != null || !doetMee(k.rollen)) continue;
    let zid = k.id;
    for (let n = 2; regelzones.has(zid) || known.zoneIds.has(zid); n++) zid = `${k.id}-${n}`;
    regelzones.add(zid);
    kamers[i] = { ...k, regelzone: zid };
  }

  const appIn = b['apparaten'] ?? {};
  if (typeof appIn !== 'object' || appIn == null || Array.isArray(appIn)) return { ok: false, reden: 'apparaten is een object' };
  if (Object.keys(appIn).length > MAX_DEVICES) return { ok: false, reden: `hooguit ${MAX_DEVICES} apparaten` };
  const entries = Object.entries(carryOver(appIn as Record<string, unknown>, known));
  const apparaten: Record<string, LayoutDevice> = {};
  for (const [id, v] of entries) {
    const d = (typeof v === 'object' && v != null && !Array.isArray(v) ? v : null) as Record<string, unknown> | null;
    if (d == null) return { ok: false, reden: `apparaat ${id} is geen object` };
    const kamer = d['kamer'];
    const room = kamers.find((r) => r.id === kamer);
    const rust = known.rustend?.has(id) === true;
    if (!room && rust) continue;
    if (!room) return { ok: false, reden: `apparaat ${id} staat in een onbekende kamer` };
    const zoneIn = d['zone'] ?? null;
    const zone = rust && !room.zones.some((z) => z.id === zoneIn) ? null : zoneIn;
    if (zone !== null && !room.zones.some((z) => z.id === zone)) return { ok: false, reden: `apparaat ${id} staat in een zone die de kamer niet heeft` };
    const hasName = d['naam'] !== undefined && d['naam'] !== null && d['naam'] !== '';
    const naam = hasName ? name(d['naam'], 60) : null;
    if (hasName && naam == null) return { ok: false, reden: `de naam van apparaat ${id} is te lang` };
    const gevel = d['gevel'] ?? null;
    if (gevel !== null && (typeof gevel !== 'string' || !(known.gevelIds ?? new Set()).has(gevel))) return { ok: false, reden: `apparaat ${id} hangt aan een gevel die het huis niet kent` };
    // Wat elk apparaat kan (besluit 197): een eigen bereik, en wat een thermostaat verwarmt.
    const bereikIn = d['bereik'] ?? null;
    let bereik: [number, number] | null = null;
    if (bereikIn !== null) {
      const ok = Array.isArray(bereikIn) && bereikIn.length === 2 && bereikIn.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= BEREIK_MIN_C && x <= BEREIK_MAX_C) && (bereikIn[0] as number) < (bereikIn[1] as number);
      if (!ok) return { ok: false, reden: `het bereik van apparaat ${id} is twee temperaturen van ${BEREIK_MIN_C}° tot ${BEREIK_MAX_C}°, de laagste eerst` };
      bereik = [Math.round((bereikIn[0] as number) * 2) / 2, Math.round((bereikIn[1] as number) * 2) / 2];
    }
    const warmte = d['warmte'] ?? null;
    if (warmte !== null && !APPARAAT_WARMTE.includes(warmte as ApparaatWarmte)) return { ok: false, reden: `wat apparaat ${id} verwarmt is ${APPARAAT_WARMTE.join(', ')}` };
    const airco = controleerAirco(d['airco']);
    if (airco != null && 'fout' in airco) return { ok: false, reden: `apparaat ${id}: ${airco.fout}` };
    // Waar het staat in de tekening (besluit 308); op een etage die er niet meer is, valt het weg.
    // Ook buiten: het erf is een eigen tekening.
    // Op de vliering (besluit 362) heeft het geen plek in een kamer.
    const opVliering = d['vliering'] === true && room.etage !== OUTSIDE_FLOOR;
    const plek = opVliering ? null : leesPlek(d['plek'], (e) => e === OUTSIDE_FLOOR || binnenEtage(e));
    if (plek != null && 'fout' in plek) return { ok: false, reden: `apparaat ${id}: ${plek.fout}` };
    // Een screen voor een raam: alleen met een plek; of dat raam er is, zie onder.
    const raam = plek && typeof d['raam'] === 'string' && /^o\d{1,4}$/.test(d['raam']) ? d['raam'] : null;
    const lamp = LAMP_SOORTEN.includes(d['lamp'] as LampSoort) ? (d['lamp'] as LampSoort) : null;
    const apart = d['lampenApart'] === true;
    // Zonwering (besluit 394): de soort en hoe een gordijn opengaat; iets onbekends valt weg.
    const zonwering = ZONWERING_SOORTEN.includes(d['zonwering'] as ZonweringSoort) ? (d['zonwering'] as ZonweringSoort) : null;
    const opent = GORDIJN_OPENINGEN.includes(d['opent'] as GordijnOpening) && d['opent'] !== 'dubbel' ? (d['opent'] as GordijnOpening) : null;
    apparaten[id] = { ...(naam ? { naam } : {}), kamer: room.id, zone: zone as string | null, ...(gevel ? { gevel } : {}), ...(bereik ? { bereik } : {}), ...(airco ? { airco } : {}), ...(warmte ? { warmte: warmte as ApparaatWarmte } : {}), ...(opVliering ? { vliering: true as const } : {}), ...(plek ? { plek } : {}), ...(raam ? { raam } : {}), ...(lamp ? { lamp } : {}), ...(apart ? { lampenApart: true as const } : {}), ...(zonwering ? { zonwering } : {}), ...(opent ? { opent } : {}) };
  }

  // Verbergen kan alleen wat het huis kent; wat het niet meer kent, valt weg, net als hierboven.
  const verborgenIn = b['verborgen'] ?? [];
  if (!Array.isArray(verborgenIn) || verborgenIn.length > MAX_DEVICES) return { ok: false, reden: `verborgen is een lijst van hooguit ${MAX_DEVICES} apparaten` };
  const verborgen = [...new Set(verborgenIn.filter((id): id is string => typeof id === 'string' && (known.deviceIds.has(id) || EIGEN_ID.test(id))))];

  // Verborgen kamers (besluit 362): wat er niet meer is, of bij de verwarming hoort, valt weg.
  const lijstVan = (x: unknown, max: number): string[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === 'string' && y !== '' && y.length <= 80))].slice(0, max) : []);
  const kamersVerborgen = lijstVan(b['kamersVerborgen'], MAX_ROOMS).filter((id) => kamers.some((k) => k.id === id && !hoortBijVerwarming(kamers, k)));
  const haBekend = Array.isArray(b['haBekend']) ? lijstVan(b['haBekend'], MAX_GEBIEDEN) : undefined;
  const haMelders = b['haMelders'] === true;

  // Een groep als één lamp of losse lampen. Ook van een groep die er even niet is: die keuze blijft.
  const groepenIn = b['lampgroepen'] ?? {};
  const groepLijst = typeof groepenIn === 'object' && !Array.isArray(groepenIn) ? Object.entries(groepenIn as Record<string, unknown>) : null;
  if (groepLijst == null || groepLijst.length > 200 || groepLijst.some(([id, v]) => !/^light\.[a-z0-9_]{1,200}$/.test(id) || !LAMPGROEP_KEUZES.includes(v as LampgroepKeuze))) {
    return { ok: false, reden: `lampgroepen zegt per groep ${LAMPGROEP_KEUZES.join(' of ')}, voor hooguit 200 groepen` };
  }
  const lampgroepen = groepLijst.length ? (Object.fromEntries(groepLijst) as Record<string, LampgroepKeuze>) : undefined;

  const dak = b['dak'];
  if (dak !== undefined && (typeof dak !== 'string' || (!GEEN_ZOLDER.includes(dak) && !binnenEtage(dak)))) return { ok: false, reden: `dak is een etage binnen, of ${GEEN_ZOLDER.join(', ')}` };
  // De vliering (besluit 362): wat niet klopt, valt weg; een luik alleen in een kamer binnen.
  const vl = (typeof b['vliering'] === 'object' && b['vliering'] != null ? b['vliering'] : {}) as Record<string, unknown>;
  const hoogteM = typeof vl['hoogteM'] === 'number' && vl['hoogteM'] >= VLIERING_MIN_M && vl['hoogteM'] <= VLIERING_MAX_M ? Math.round(vl['hoogteM'] * 10) / 10 : null;
  const luik = kamers.find((k) => k.id === vl['luik'] && k.etage !== OUTSIDE_FLOOR)?.id;
  const vliering = hoogteM != null || luik ? { ...(hoogteM != null ? { hoogteM } : {}), ...(luik ? { luik } : {}) } : undefined;
  // Een eigen hoogte per etage (besluit 372): alleen een etage-id met een hoogte van 2,2 tot 4 m, op 10 cm.
  const ehIn = b['etageHoogte'];
  const etageHoogte: Record<string, number> = {};
  if (ehIn && typeof ehIn === 'object' && !Array.isArray(ehIn)) {
    for (const [e, h] of Object.entries(ehIn as Record<string, unknown>)) if (ID.test(e) && typeof h === 'number' && Number.isFinite(h) && h >= 2.2 && h <= 4) etageHoogte[e] = Math.round(h * 10) / 10;
  }
  // Wat er rond het huis is (besluit 157): elk deel ja of nee.
  const rondIn = b['rond'] ?? null;
  let rond: LayoutAround | undefined;
  if (rondIn !== null) {
    const r = (typeof rondIn === 'object' && !Array.isArray(rondIn) ? rondIn : {}) as Record<string, unknown>;
    if (AROUND_PARTS.some((x) => typeof r[x] !== 'boolean' && !(AROUND_LATER.includes(x) && r[x] === undefined))) return { ok: false, reden: `rond zegt per deel ja of nee: ${AROUND_PARTS.join(', ')}` };
    rond = Object.fromEntries(AROUND_PARTS.map((x) => [x, r[x] === true || (r[x] === undefined && AROUND_STANDAARD_AAN.includes(x))])) as LayoutAround;
  }
  // Wat voor huis het is (besluit 190).
  const woning = b['woning'];
  if (woning !== undefined && !WONINGEN.includes(woning as Woning)) return { ok: false, reden: `woning is ${WONINGEN.join(', ')}` };
  // Welke muren tegen de buren staan: een lijst met links, rechts, achter en (sinds stap 2) voor.
  const burenIn = b['buren'];
  const KANTEN = BUUR_KANTEN;
  if (burenIn !== undefined && (!Array.isArray(burenIn) || burenIn.some((x) => !KANTEN.includes(x)))) return { ok: false, reden: 'buren is een lijst met links, rechts, achter en voor' };
  const buren = burenIn === undefined ? undefined : KANTEN.filter((k) => (burenIn as unknown[]).includes(k));
  // Een deel van een muur (stap 2): per kant van en tot in meters; alleen voor een kant die tegen de buren staat.
  const deelIn = b['burenDeel'];
  let burenDeel: Partial<Record<BuurKant, readonly [number, number]>> | undefined;
  if (deelIn !== undefined && deelIn !== null) {
    if (typeof deelIn !== 'object' || Array.isArray(deelIn)) return { ok: false, reden: 'burenDeel is per kant [van, tot] in meters' };
    const uit: Partial<Record<BuurKant, readonly [number, number]>> = {};
    for (const [k, v] of Object.entries(deelIn as Record<string, unknown>)) {
      const goed = Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100) && (v[0] as number) < (v[1] as number);
      if (!KANTEN.includes(k as BuurKant) || !goed) return { ok: false, reden: 'burenDeel is per kant [van, tot] in meters' };
      if (buren?.includes(k as BuurKant)) uit[k as BuurKant] = [Math.round((v as number[])[0]! * 10) / 10, Math.round((v as number[])[1]! * 10) / 10];
    }
    if (Object.keys(uit).length) burenDeel = uit;
  }
  // Gedeeld maar koud (besluit 371): alleen een kant die tegen de buren staat.
  const koudIn = b['burenKoud'];
  const burenKoud = Array.isArray(koudIn) && buren ? KANTEN.filter((k) => buren.includes(k) && (koudIn as unknown[]).includes(k)) : [];
  // Een appartement: de verdieping en de verdiepingen erboven, hele getallen van 0 tot 99.
  const telIn = (x: unknown) => x === undefined || (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 99);
  if (!telIn(b['verdieping'])) return { ok: false, reden: 'verdieping is een heel getal van 0 tot 99' };
  if (!telIn(b['erboven'])) return { ok: false, reden: 'erboven is een heel getal van 0 tot 99' };
  const verdieping = b['verdieping'] as number | undefined;
  const erboven = b['erboven'] as number | undefined;
  // Waar de thuisaccu staat (besluit 270): binnen in een kamer die bestaat.
  const accuIn = b['accu'];
  let accu: LayoutAccu | undefined;
  if (accuIn !== undefined && accuIn !== null) {
    const a = (typeof accuIn === 'object' && !Array.isArray(accuIn) ? accuIn : {}) as Record<string, unknown>;
    const plekA = a['plek'];
    if (!ACCU_PLEKKEN.includes(plekA as AccuPlek)) return { ok: false, reden: `de thuisaccu staat ${ACCU_PLEKKEN.join(', ')}` };
    const kamerA = a['kamer'] ?? null;
    if (plekA === 'binnen' && (typeof kamerA !== 'string' || !kamers.some((k) => k.id === kamerA && k.etage !== OUTSIDE_FLOOR))) return { ok: false, reden: 'binnen staat de thuisaccu in een kamer binnen' };
    accu = { plek: plekA as AccuPlek, kamer: plekA === 'binnen' ? (kamerA as string) : null };
  }
  // Je huis getekend (besluit 308). Een kamer die weg is of verhuisde, laat een vak zonder naam achter.
  let plattegrond: Record<FloorId, TekenRuimte[]> | undefined;
  if (b['plattegrond'] !== undefined && b['plattegrond'] !== null) {
    // Een verborgen kamer heeft geen vak, ook niet als een oude pagina het nog stuurt (besluit 362).
    const inTekening = kamers.filter((k) => !kamersVerborgen.includes(k.id));
    // Buiten: het huis op het erf, een ruimte buiten of een deel ervan (`kamer~zone`). Binnen: een kamer of een zone ervan (besluit 373).
    const p = leesTekening(b['plattegrond'], (e) => e === OUTSIDE_FLOOR || binnenEtage(e), (e, kid) => (e === OUTSIDE_FLOOR ? erfRuimteOk(kid, inTekening, OUTSIDE_FLOOR) : binnenRuimteOk(kid, inTekening, e)));
    if ('fout' in p) return { ok: false, reden: p.fout };
    if (Object.keys(p.tekening).length) plattegrond = p.tekening;
  }
  const plattegrondBron = plattegrond && VORM_BRONNEN.includes(b['plattegrondBron'] as VormBron) ? (b['plattegrondBron'] as VormBron) : undefined;
  // Een los gebouw dat een kamer is: alleen een kamer die er nog is, en die buiten staat; elke kamer hooguit één keer.
  const erfKamers: Record<string, string> = {};
  if (typeof b['erfKamers'] === 'object' && b['erfKamers'] != null && !Array.isArray(b['erfKamers'])) {
    for (const [gebouw, kamer] of Object.entries(b['erfKamers']).slice(0, 20)) {
      if (!/^[\w-]{1,40}$/.test(gebouw) || typeof kamer !== 'string' || Object.values(erfKamers).includes(kamer)) continue;
      if (kamers.some((k) => k.id === kamer && k.etage === OUTSIDE_FLOOR)) erfKamers[gebouw] = kamer;
    }
  }
  // De erfgrens (stap 7); een grens die niet klopt, valt weg (dan geldt de rechthoek van het erf).
  const erfGrens = b['erfGrens'] != null ? (leesErfGrens(b['erfGrens']) ?? undefined) : undefined;
  // De deuren en ramen (0.187.0); een screen of sensor hangt alleen aan een raam of deur die er op zijn etage is.
  let openingen: Record<FloorId, Opening[]> | undefined;
  if (b['openingen'] !== undefined && b['openingen'] !== null) {
    const o = leesOpeningen(b['openingen'], binnenEtage);
    if ('fout' in o) return { ok: false, reden: o.fout };
    if (Object.keys(o.openingen).length) openingen = o.openingen;
  }
  for (const [id, a] of Object.entries(apparaten)) {
    if (!a.raam) continue;
    // Een screen hangt voor een raam; een sensor kan ook op een deur (besluit 403). De pagina laat alleen dat toe.
    if (!openingen?.[a.plek!.etage]?.some((o) => o.id === a.raam)) {
      const { raam: _weg, ...zonder } = a;
      apparaten[id] = zonder;
    }
  }
  return {
    ok: true,
    layout: {
      versie: 1,
      etages,
      ...(volgorde ? { volgorde } : {}),
      kamers,
      apparaten,
      verborgen,
      ...(kamersVerborgen.length ? { kamersVerborgen } : {}),
      ...(haBekend ? { haBekend } : {}),
      ...(haMelders ? { haMelders: true as const } : {}),
      ...(lampgroepen ? { lampgroepen } : {}),
      ...(dak !== undefined ? { dak: dak as NonNullable<Layout['dak']> } : {}),
      ...(vliering ? { vliering } : {}),
      ...(Object.keys(etageHoogte).length ? { etageHoogte } : {}),
      ...(rond ? { rond } : {}),
      ...(woning !== undefined ? { woning: woning as Woning } : {}),
      ...(buren !== undefined ? { buren } : {}),
      ...(burenDeel ? { burenDeel } : {}),
      ...(burenKoud.length ? { burenKoud } : {}),
      ...(b['woningGezien'] === true ? { woningGezien: true as const } : {}),
      ...(b['woningGezienStraat'] === true ? { woningGezienStraat: true as const } : {}),
      ...(b['opgeruimd'] === true || b['opgeruimd'] === 1 ? { opgeruimd: 1 as const } : b['opgeruimd'] === 2 ? { opgeruimd: 2 as const } : {}),
      ...(b['opKaart'] === true ? { opKaart: true as const } : {}),
      ...(MANIEREN.includes(b['manier'] as Manier) ? { manier: b['manier'] as Manier } : {}),
      ...(HUIS_STAPPEN.includes(b['stap'] as HuisStap) ? { stap: b['stap'] as HuisStap } : {}),
      ...(Object.keys(erfKamers).length ? { erfKamers } : {}),
      ...(verdieping !== undefined ? { verdieping } : {}),
      ...(erboven !== undefined ? { erboven } : {}),
      ...(accu ? { accu } : {}),
      ...(plattegrond ? { plattegrond } : {}),
      ...(plattegrondBron ? { plattegrondBron } : {}),
      ...(ERF_BRONNEN.includes(b['erf'] as ErfBron) ? { erf: b['erf'] as ErfBron } : {}),
      ...(erfGrens ? { erfGrens } : {}),
      ...(openingen ? { openingen } : {}),
    },
  };
}

/**
 * Eén naam per kamer (besluit 131): wat de app laat zien, heet zoals in de
 * indeling. Een zone krijgt de naam van de kamer die hem regelt, een apparaat
 * de naam die de bewoner het in de app gaf, en de zones staan in de volgorde
 * van het huis. Alleen voor wat de app laat zien; de regeling zelf rekent met
 * de id's.
 */
export function withLayoutNames(config: SiteConfig, layoutIn: Pick<Layout, 'kamers' | 'apparaten' | 'volgorde'> | null): SiteConfig {
  if (layoutIn == null) return config;
  // Met de zones die een eigen regeling hebben (besluit 306), als kamer "Woonkamer · Keuken".
  const layout = { ...layoutIn, kamers: regelKamers(layoutIn.kamers) };
  let anders = false;
  // In de volgorde van het huis, de zolder boven: zo staan ze ook in lijsten onder elkaar.
  const etages = floorOrder(layout);
  const plek = (zoneId: string) => {
    const kamer = layout.kamers.find((k) => k.regelzone === zoneId);
    if (!kamer) return Number.MAX_SAFE_INTEGER;
    const e = etages.indexOf(kamer.etage);
    return (e === -1 ? etages.length : e) * 1000 + layout.kamers.indexOf(kamer);
  };
  const volgorde = [...config.zones].sort((a, b) => plek(a.id) - plek(b.id));
  if (volgorde.some((z, i) => z !== config.zones[i])) anders = true;
  const zones = volgorde.map((z) => {
    const naam = layout.kamers.find((k) => k.regelzone === z.id)?.naam.trim();
    if (!naam || naam === z.name) return z;
    anders = true;
    return { ...z, name: naam };
  });
  const actuators = config.actuators.map((a) => {
    const naam = layout.apparaten[a.id]?.naam?.trim();
    if (!naam || naam === a.name) return a;
    anders = true;
    return { ...a, name: naam };
  });
  return anders ? { ...config, zones, actuators } : config;
}

export interface LayoutStoreOptions {
  readonly logDir: string;
  /** Wat het huis nu kent, of null zolang de registers niet gelezen zijn. */
  readonly known: () => LayoutKnown | null;
  readonly now?: () => number;
  /** Zoveel keer opslaan per tien minuten. */
  readonly perTenMinutes?: number;
  /** Na het bewaren, bijvoorbeeld om de regeling bij te werken (besluit 132). */
  readonly onSaved?: (layout: Layout) => void;
}

const WINDOW_MS = 10 * 60_000;

/**
 * Wat een versie van vóór het nieuwe Je huis (0.265 en ouder) niet kent en bij bewaren weglaat (rapport 5.6). Deze
 * velden staan ook in het bestand ernaast; na een oudere versie komen ze daaruit terug (src/web/naast.ts).
 */
export const NIEUW_IN_INDELING = ['burenDeel', 'burenKoud', 'erfGrens', 'erfKamers', 'etageHoogte', 'manier', 'stap', 'woningGezienStraat'] as const;

export class LayoutStore {
  readonly #onSaved: ((layout: Layout) => void) | undefined;
  readonly #path: string;
  /** De map met de indeling; daar staat ook wat Je huis bewaart (`jehuis.json`). */
  readonly logDir: string;
  readonly #known: () => LayoutKnown | null;
  readonly #now: () => number;
  readonly #limit: number;
  #recent: number[] = [];
  #current: Layout | null = null;
  #loaded = false;

  constructor(options: LayoutStoreOptions) {
    this.#onSaved = options.onSaved;
    this.#path = join(options.logDir, LAYOUT_FILE);
    this.logDir = options.logDir;
    this.#known = options.known;
    this.#now = options.now ?? Date.now;
    this.#limit = options.perTenMinutes ?? 120;
  }

  /** Leest het bestand één keer; daarna houdt het de laatste stand in het geheugen. */
  async load(): Promise<Layout | null> {
    if (this.#loaded) return this.#current;
    this.#loaded = true;
    try {
      const tekst = await readFile(this.#path, 'utf-8');
      const parsed = JSON.parse(tekst) as Layout;
      // Schreef een oudere versie het bestand intussen, dan komt wat hij niet kende terug uit het bestand ernaast.
      const erbij = parsed?.versie === 1 ? await nieuwErbij(this.#path, tekst) : null;
      this.#current = parsed?.versie !== 1 ? null : erbij ? (vulAan(parsed as unknown as Record<string, unknown>, erbij, NIEUW_IN_INDELING) as unknown as Layout) : parsed;
    } catch {
      this.#current = null;
    }
    return this.#current;
  }

  /** De indeling zoals hij nu is, zonder te wachten; null zolang er geen is. */
  get current(): Layout | null {
    return this.#current;
  }

  /**
   * Een overstap door de dienst zelf, zoals de rollen uit het bestand (besluit
   * 138): zonder de toets van de bewoner, want het komt niet van een pagina.
   * Schrijft alleen als er iets verandert; geeft de nieuwe indeling, of null.
   */
  async overnemen(fn: (layout: Layout) => Layout): Promise<Layout | null> {
    const nu = await this.load();
    if (nu == null) return null;
    const next = fn(nu);
    if (JSON.stringify(next) === JSON.stringify(nu)) return null;
    await this.#schrijf(next);
    this.#current = next;
    this.#onSaved?.(next);
    return next;
  }

  /**
   * Eerst naast het bestand schrijven, dan omwisselen: een stroomstoring laat nooit een half bestand achter. De velden
   * die een oudere versie niet kent, gaan samen mee in het bestand ernaast (rapport 5.6).
   */
  async #schrijf(layout: Layout): Promise<void> {
    await schrijfSamen(this.#path, `${JSON.stringify(layout, null, 2)}\n`, kies(layout as unknown as Record<string, unknown>, NIEUW_IN_INDELING));
  }

  async save(body: unknown): Promise<LayoutResult> {
    const known = this.#known();
    if (known == null) return { ok: false, status: 503, reden: 'het huis is nog niet gelezen uit Home Assistant' };
    const checked = validateLayout(body, known);
    if (!checked.ok) return { ok: false, status: 400, reden: checked.reden };

    const t = this.#now();
    this.#recent = this.#recent.filter((x) => t - x < WINDOW_MS);
    if (this.#recent.length >= this.#limit) {
      return { ok: false, status: 429, reden: 'even te veel achter elkaar; probeer het zo weer' };
    }
    this.#recent.push(t);

    await this.#schrijf(checked.layout);
    this.#current = checked.layout;
    this.#loaded = true;
    this.#onSaved?.(checked.layout);
    return { ok: true, layout: checked.layout };
  }
}

/**
 * De kamers zoals de regeling ze ziet (besluit 306): een zone met een eigen
 * regeling wordt een eigen kamer, "Woonkamer · Keuken", met haar apparaten,
 * haar meten en haar regelgebied. Haar apparaten tellen dan niet meer bij de
 * kamer zelf. Het id is dat van de kamer en de zone, met een ~ ertussen.
 */
export function regelKamers(kamers: readonly LayoutRoom[]): LayoutRoom[] {
  const uit: LayoutRoom[] = [];
  for (const k of kamers) {
    const eigen = k.zones.filter((z) => z.rollen && doetMee(z.rollen));
    const inZone = new Set(eigen.flatMap((z) => Object.keys(z.rollen ?? {})));
    uit.push(inZone.size && k.rollen ? { ...k, rollen: Object.fromEntries(Object.entries(k.rollen).filter(([id]) => !inZone.has(id))) } : k);
    for (const z of eigen) {
      uit.push({
        id: zoneKamerId(k.id, z.id),
        naam: `${k.naam} · ${z.naam}`,
        etage: k.etage,
        zones: [],
        regelzone: z.regelzone ?? null,
        haGebied: null,
        rollen: z.rollen!,
        ...(z.meten ? { meten: z.meten } : {}),
        ...(k.bronnen ? { bronnen: k.bronnen.filter((b) => b.apparaat != null && z.rollen![b.apparaat] != null) } : {}),
      });
    }
  }
  return uit;
}

/** Het id van een zone als kamer van de regeling (besluit 306). */
export const zoneKamerId = (kamer: string, zone: string): string => `${kamer}~${zone}`;
