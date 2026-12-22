/*
 * Daken en panelen (besluit 254, stap 1): elk dakvlak apart.
 *
 * Een huis heeft niet één dak met twee kanten: een hoofddak met meer vlakken,
 * een uitbouw met een plat dak (oost-west, zoals idee #121), een garage,
 * panelen op de grond. Elk vlak heeft een letter, een plek, een opstelling,
 * een richting, een helling, een aantal panelen en de Wp per paneel, en de
 * meter (omvormer, string of micro-omvormers) die zijn opbrengst meet.
 *
 * Wat de bewoner bewaarde, staat bij de antwoorden (`daken`). Zonder dat
 * volgen de vlakken uit wat er al was: de ligging van het hoofddak (gemeten,
 * bevestigd, de configuratie of een schatting) en de panelen op de garage,
 * carport of het tuinhuis (besluit 187). Die tellen sindsdien mee.
 */
import type { Woonmuren } from './woonmuren.js';
import type { Geometry, GeometrySource, SolarPlane } from '../core/model.js';

export const DAK_PLEKKEN = ['hoofddak', 'dwarskap', 'uitbouw', 'garage', 'carport', 'tuinhuis', 'grond', 'gevel'] as const;
export type DakPlek = (typeof DAK_PLEKKEN)[number];

/**
 * Hoe de panelen liggen: `schuin` op een schuin dak, `rek` op rekken naar één
 * kant (plat dak of de grond), `oostwest` in ruggen met de helft naar elke
 * kant, `plat` plat liggend.
 */
export const OPSTELLINGEN = ['schuin', 'rek', 'oostwest', 'plat'] as const;
export type Opstelling = (typeof OPSTELLINGEN)[number];

/** Waar de richting en de helling vandaan komen; dezelfde woorden als de configuratie. */
export type VlakBron = GeometrySource;
const VLAK_BRONNEN: readonly VlakBron[] = ['bewoner', 'gemeten', 'schatting'];

export interface DakVlak {
  /** A tot Z, vast zolang het vlak bestaat. */
  readonly letter: string;
  readonly plek: DakPlek;
  readonly opstelling: Opstelling;
  /** Waar het vlak naartoe kijkt; bij oost-west de eerste kant, de tweede kijkt er tegenover. */
  readonly azimuthDeg: number;
  /** 0 is plat, 90 staat rechtop. */
  readonly tiltDeg: number;
  /** De panelen op dit vlak; bij oost-west op de eerste kant. */
  readonly aantal: number;
  /** Bij oost-west de panelen op de andere kant. */
  readonly aantal2?: number;
  readonly wpPerPaneel: number;
  /** De sensor die de opbrengst van dit vlak meet, of null als de bewoner het niet weet. */
  readonly meter: string | null;
  readonly bron: VlakBron;
  /**
   * Op welk gebouw en welk dakvlak het ligt (stap 2): het gebouw en de richting
   * van dat dakvlak, null bij een plat dak. Weg: SunArc zoekt het zelf, naar
   * de plek en de richting.
   */
  readonly gebouw?: string;
  readonly kant?: number | null;
  /** Een eigen naam, zoals "Voorkant" of "Garage achter"; weg: de plek, met de richting erbij. */
  readonly naam?: string;
}

/** Wat voor gebouw (stap 2); `grond` is een rek in de tuin. */
export const GEBOUW_SOORTEN = ['hoofdhuis', 'uitbouw', 'garage', 'carport', 'tuinhuis', 'grond', 'anders'] as const;
export type GebouwSoort = (typeof GEBOUW_SOORTEN)[number];
export const DAKVORMEN = ['zadel', 'schild', 'lessenaar', 'plat'] as const;
export type Dakvorm = (typeof DAKVORMEN)[number];

/** Een punt in meters vanaf de plek van het huis in Home Assistant: x naar het oosten, y naar het noorden. */
export type Xy = readonly [number, number];

/**
 * Een gebouw van boven (besluit 254, stap 2): de omtrek, de dakvorm en de nok.
 * Bij een zadel- of schilddak is `nokDeg` de richting van de nok, bij een
 * lessenaar de kant waar het dak naartoe kijkt; bij plat telt hij niet.
 */
export interface Gebouw {
  readonly id: string;
  readonly soort: GebouwSoort;
  /**
   * `kaart`: de omtrek uit de kaart (ook als de bewoner hem verschoof of
   * draaide); `schatting`: een blok op een gangbare plek; `bewoner`: een blok
   * dat de bewoner zelf neerzette of op maat maakte (stap 2b).
   */
  readonly bron: 'kaart' | 'schatting' | 'bewoner';
  readonly omtrek: readonly Xy[];
  readonly dakvorm: Dakvorm;
  readonly nokDeg: number;
  /** Uit welke kaart de omtrek kwam: 3D BAG of OpenStreetMap, voor de naamsvermelding. */
  readonly kaart?: 'bag3d' | 'osm';
  /**
   * Wie de dakvorm gaf (issue 143): de bewoner, of de kaart (3D BAG meet het
   * dak). Weg: een voorstel, dat de vlakken erop volgt.
   */
  readonly dakBron?: 'bewoner' | 'kaart';
  /**
   * De hoogte (besluit 288, Je huis): tot de goot en tot de nok in meters
   * boven de grond, en het aantal bouwlagen. Uit 3D BAG of van de bewoner;
   * weg: geschat uit de etages.
   */
  readonly hoogteGoot?: number;
  readonly hoogteNok?: number;
  readonly lagen?: number;
  /**
   * De dakkapellen die de bewoner neerzette of aanpaste (stap 4 punt 3, Je
   * huis › Dak). Staat dit er, dan geldt het, ook leeg; anders wat 3D BAG vindt.
   */
  readonly dakkapellen?: readonly EigenKapel[];
  /** Wat de bewoner zei van de dakkapel die 3D BAG vond: ja (hij klopt) of nee (weg). */
  readonly kaartKapel?: 'ja' | 'nee';
  /**
   * De omtrek zoals de kaart hem gaf, als de bewoner het gebouw op maat trok
   * (ronde 2): voor Maat van de kaart. Wat de bewoner trekt,
   * blijft, ook als de kaart iets anders ziet.
   */
  readonly kaartOmtrek?: readonly Xy[];
  /**
   * Het afdak dat 3D BAG voor of achter het hoofdhuis ziet (ronde 2): `nee` als de bewoner zei dat het er niet is,
   * `uitbouw` als het een uitbouw is (dicht, met muren), `afdak` als de bewoner zei dat het een afdak is.
   */
  readonly afdak?: 'nee' | 'uitbouw' | 'afdak';
  /** Hoe diep het afdak of de uitbouw echt is, als de bewoner het aanpaste: de kaart ziet alleen wat buiten het dak uitsteekt. */
  readonly afdakDiep?: number;
  /**
   * Het overstek van het hoofdhuis (besluit 400): per kant hoeveel meter het dak korter wordt omdat de muur er
   * binnen lag (`dakRand`), en hoeveel meter dak er uitsteekt volgens de bewoner (`overstek`). De kaart ziet het dak.
   */
  readonly dakRand?: Readonly<Partial<Record<Kant4, number>>>;
  readonly overstek?: Readonly<Partial<Record<Kant4, number>>>;
  /** Een uitbouw van glas (besluit 371): een serre, die bij binnen hoort zoals elke uitbouw. */
  readonly serre?: true;
  /** Een uitbouw zo hoog als het huis (een vleugel): hetzelfde dak dwars erop, dat aansluit op het dak van het huis. */
  readonly vleugel?: true;
  /** Een hoekje van een ander laag deel, dat geen rechthoek is (het id van dat deel): samen één ruimte. */
  readonly bij?: string;
  /**
   * Waar een garage, tuinhuis of carport bij hoort: `binnen` (de ruimte staat
   * bij Etages en kamers) of `buiten` (een vast vak op het erf). Weg: een
   * garage hoort binnen als er een kamer garage is, de rest buiten.
   */
  readonly hoort?: 'binnen' | 'buiten';
}

/** De gebouwen die binnen of buiten kunnen horen: de garage, het tuinhuis (de schuur) en de carport. */
export const HOORT_SOORTEN = ['garage', 'tuinhuis', 'carport'] as const;

/** Een gebouw van de kaart dat er niet meer staat (ronde 2): het blijft weg, ook als de kaart het nog ziet. */
export interface WegGebouw {
  readonly omtrek: readonly Xy[];
  readonly soort?: GebouwSoort;
}

export interface Daken {
  readonly vlakken: readonly DakVlak[];
  /** Waar de voorkant naartoe kijkt; voor de gevels. Null: zoals de ligging hem vond. */
  readonly voorgevelDeg: number | null;
  /** Wat de omvormer hooguit levert; null als het niet bekend is. */
  readonly omvormerW: number | null;
  /** De gebouwen van boven (stap 2). Weg: SunArc zet ze zelf neer. */
  readonly gebouwen?: readonly Gebouw[];
  /** De gebouwen eromheen uit de kaart, om aan te tikken wat erbij hoort. */
  readonly omgeving?: readonly (readonly Xy[])[];
  /** Wat de bewoner weghaalde omdat het er niet meer staat (ronde 2): tot 20, met Terug. */
  readonly weg?: readonly WegGebouw[];
  /**
   * De straten bij het huis uit de plattegrond (ronde 2 versie 2): alleen de
   * richting vanaf het huis, de afstand en of het de straat van het adres is,
   * geen namen. `straatBevestigd`: de bewoner zei Klopt of koos zelf een kant.
   */
  readonly straten?: readonly { readonly richtingDeg: number; readonly afstand: number; readonly adres: boolean }[];
  readonly straatBevestigd?: boolean;
  /**
   * De voorkant voor de tekening uit de straat (besluit 362), zolang
   * `voorgevelDeg` niet bekend is. Apart bewaard: `voorgevelDeg` telt voor de
   * zon als keuze van de bewoner, en dit niet.
   */
  readonly tekenVoorDeg?: number;
  /** Welke muren van het huis tegen een ander huis staan, uit de kaart (besluit 362). Weg: nog niet gekeken. */
  readonly woonmuren?: Woonmuren;
  /** De grens van het perceel uit het kadaster (besluit 362), in dezelfde meters als de omtrekken; zonder nummer. */
  readonly perceel?: readonly Xy[];
  /** Wat elke omvormer hooguit levert, als de bewoner het invulde (stap 4), in W per sensor. */
  readonly grenzen?: Readonly<Record<string, number>>;
  /** Wat de kaarten over het huis zeiden, de laatste keer dat de bewoner keek. */
  readonly kaartStand?: KaartStand;
  /**
   * De dakvlakken van het hoofdhuis uit 3D BAG, als het huis
   * daaruit getekend is: richting, helling en oppervlak, gemeten met een laser.
   * De pagina zet ze naast de meting, met Neem over.
   */
  readonly kaartDak?: readonly KaartDakvlak[];
}

export interface KaartDakvlak {
  readonly azimuthDeg: number;
  readonly tiltDeg: number;
  readonly m2: number;
  /** Waar het vlak ligt, van boven, in meters vanaf de plek; en het laagste en hoogste punt boven de grond (3D BAG). */
  readonly vorm?: readonly Xy[];
  readonly hoog?: readonly [number, number];
}

function leesKaartDak(x: unknown): KaartDakvlak[] | null {
  if (!Array.isArray(x) || x.length > 24) return null;
  const uit: KaartDakvlak[] = [];
  for (const v of x) {
    const r = (typeof v === 'object' && v != null ? v : {}) as Record<string, unknown>;
    if (!getal(r['azimuthDeg'], 0, 360) || !getal(r['tiltDeg'], 0, 90) || !getal(r['m2'], 0, 5000)) return null;
    const vorm = r['vorm'];
    const vormOk = Array.isArray(vorm) && vorm.length >= 3 && vorm.length <= 16 && vorm.every((p) => Array.isArray(p) && p.length === 2 && getal(p[0], -500, 500) && getal(p[1], -500, 500));
    const hoog = r['hoog'];
    const hoogOk = Array.isArray(hoog) && hoog.length === 2 && getal(hoog[0], -10, 200) && getal(hoog[1], -10, 200);
    uit.push({ azimuthDeg: r['azimuthDeg'] as number, tiltDeg: r['tiltDeg'] as number, m2: r['m2'] as number, ...(vormOk ? { vorm: (vorm as number[][]).map((p) => [p[0]!, p[1]!] as Xy) } : {}), ...(hoogOk ? { hoog: [hoog[0] as number, hoog[1] as number] as const } : {}) });
  }
  return uit;
}

/**
 * Wat kan bij jouw huis: per kaart of hij het huis
 * kent (`huis`), alleen de wijk (`wijk`), niets (`niets`), geen antwoord gaf
 * (`fout`), of daar niet komt (`buiten`: 3D BAG buiten Nederland). Alleen
 * deze woorden en de dag; geen plek en geen vormen.
 */
export const KAART_STANDEN = ['huis', 'wijk', 'niets', 'fout', 'buiten'] as const;
export type KaartStandWoord = (typeof KAART_STANDEN)[number];
export interface KaartStand {
  readonly osm: KaartStandWoord;
  readonly bag3d: KaartStandWoord;
  /** De dag van het kijken, YYYY-MM-DD. */
  readonly datum: string;
}

function leesKaartStand(x: unknown): KaartStand | null {
  if (typeof x !== 'object' || x == null || Array.isArray(x)) return null;
  const r = x as Record<string, unknown>;
  const woord = (v: unknown) => (KAART_STANDEN.includes(v as KaartStandWoord) ? (v as KaartStandWoord) : null);
  const osm = woord(r['osm']);
  const bag3d = woord(r['bag3d']);
  const datum = typeof r['datum'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r['datum']) ? r['datum'] : null;
  return osm && bag3d && datum ? { osm, bag3d, datum } : null;
}

/** Panelen op een ander dak (besluit 187), zoals bij de antwoorden. */
export type EldersAantal = Partial<Record<'garage' | 'carport' | 'tuinhuis', number>>;

export const MAX_VLAKKEN = 26;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const norm = (deg: number) => ((deg % 360) + 360) % 360;
const hoekVerschil = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Wattpiek van een vlak: alle panelen, bij oost-west beide kanten. */
export function piekVan(v: DakVlak): number {
  return (v.aantal + (v.opstelling === 'oostwest' ? (v.aantal2 ?? 0) : 0)) * v.wpPerPaneel;
}

export function panelenVan(v: DakVlak): number {
  return v.aantal + (v.opstelling === 'oostwest' ? (v.aantal2 ?? 0) : 0);
}

/** De vlakken zoals de berekening ze kent; oost-west wordt twee vlakken. */
export function zonnevlakken(d: Daken): SolarPlane[] {
  const uit: SolarPlane[] = [];
  for (const v of d.vlakken) {
    const id = `vlak-${v.letter.toLowerCase()}`;
    const kanten: [number, number, string][] =
      v.opstelling === 'oostwest' ? [[v.azimuthDeg, v.aantal, id], [v.azimuthDeg + 180, v.aantal2 ?? 0, `${id}-2`]] : [[v.azimuthDeg, v.aantal, id]];
    for (const [az, n, kantId] of kanten) {
      const peakW = Math.round(n * v.wpPerPaneel);
      if (peakW > 0) uit.push({ id: kantId, azimuthDeg: Math.round(norm(az)), tiltDeg: Math.round(v.tiltDeg), peakW, source: v.bron, ...(v.meter ? { inverter: v.meter } : {}) });
    }
  }
  return uit;
}

/* ------------------------------------------------------------ lezen */

const getal = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
/** Een kant van het hoofdhuis, van de straat af gezien. */
export type Kant4 = 'voor' | 'achter' | 'links' | 'rechts';
export const KANTEN4: readonly Kant4[] = ['voor', 'achter', 'links', 'rechts'];
/** Per kant een maat van 0,05 tot 3 m (het overstek); null als er geen is. */
const perKant = (v: unknown): Partial<Record<Kant4, number>> | null => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const uit = Object.fromEntries(KANTEN4.filter((k) => getal(r[k], 0.05, 3)).map((k) => [k, Math.round((r[k] as number) * 100) / 100]));
  return Object.keys(uit).length ? uit : null;
};
const heel = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/**
 * De daken zoals de pagina of het bestand ze geeft. Null of zonder vlakken:
 * niet bewaard, dan volgen ze uit wat er al was.
 */
/** Een omtrek in meters: 3 tot 200 punten, binnen 500 meter van het huis. */
function leesOmtrek(x: unknown): Xy[] | null {
  if (!Array.isArray(x) || x.length < 3 || x.length > 200) return null;
  const uit: Xy[] = [];
  for (const p of x) {
    if (!Array.isArray(p) || p.length !== 2 || !getal(p[0], -500, 500) || !getal(p[1], -500, 500)) return null;
    uit.push([Math.round((p[0] as number) * 100) / 100, Math.round((p[1] as number) * 100) / 100]);
  }
  return uit;
}

function leesGebouwen(x: unknown): Gebouw[] | { fout: string } {
  if (x == null) return [];
  if (!Array.isArray(x) || x.length > 12) return { fout: 'de gebouwen zijn tot 12 stuks' };
  const ids = new Set<string>();
  const uit: Gebouw[] = [];
  for (const g of x) {
    const r = (typeof g === 'object' && g != null && !Array.isArray(g) ? g : {}) as Record<string, unknown>;
    const id = r['id'];
    const omtrek = leesOmtrek(r['omtrek']);
    if (typeof id !== 'string' || !/^[a-z]{2,12}(-\d{1,2})?$/.test(id) || ids.has(id)) return { fout: 'elk gebouw heeft een eigen naam' };
    ids.add(id);
    if (!GEBOUW_SOORTEN.includes(r['soort'] as GebouwSoort) || !DAKVORMEN.includes(r['dakvorm'] as Dakvorm) || !['kaart', 'schatting', 'bewoner'].includes(r['bron'] as string) || !getal(r['nokDeg'], 0, 360) || !omtrek) {
      return { fout: `gebouw ${id}: een soort, een dakvorm, de nok en een omtrek in meters` };
    }
    const kaart = r['kaart'] === 'bag3d' || r['kaart'] === 'osm' ? r['kaart'] : null;
    const dakBron = r['dakBron'] === 'bewoner' || r['dakBron'] === 'kaart' ? r['dakBron'] : null;
    // De hoogte (besluit 288): een goot van 1 tot 40 meter, een nok niet lager dan de goot, 1 tot 20 lagen.
    const goot = r['hoogteGoot'] == null ? null : getal(r['hoogteGoot'], 1, 40) ? Math.round((r['hoogteGoot'] as number) * 10) / 10 : undefined;
    const nok = r['hoogteNok'] == null ? null : getal(r['hoogteNok'], 1, 60) && (goot == null || (r['hoogteNok'] as number) >= goot) ? Math.round((r['hoogteNok'] as number) * 10) / 10 : undefined;
    const lagen = r['lagen'] == null ? null : Number.isInteger(r['lagen']) && getal(r['lagen'], 1, 20) ? (r['lagen'] as number) : undefined;
    if (goot === undefined || nok === undefined || lagen === undefined) return { fout: `gebouw ${id}: de goot is 1 tot 40 meter, de nok niet lager, en 1 tot 20 lagen` };
    const kapellen = r['dakkapellen'] == null ? null : leesKapellen(r['dakkapellen']);
    if (r['dakkapellen'] != null && !kapellen) return { fout: `gebouw ${id}: hooguit vier dakkapellen, elk met een kant, van, tot en diep` };
    const kaartKapel = r['kaartKapel'] === 'ja' || r['kaartKapel'] === 'nee' ? r['kaartKapel'] : null;
    // Op maat getrokken (ronde 2): de omtrek van de kaart ernaast; en of het afdak van de kaart er niet is.
    const kaartOmtrek = r['kaartOmtrek'] == null ? null : leesOmtrek(r['kaartOmtrek']);
    if (r['kaartOmtrek'] != null && !kaartOmtrek) return { fout: `gebouw ${id}: de omtrek van de kaart in meters` };
    const afdak = r['afdak'] === 'nee' || r['afdak'] === 'uitbouw' || r['afdak'] === 'afdak' ? r['afdak'] : null;
    const afdakDiep = getal(r['afdakDiep'], 0.4, 8) ? Math.round((r['afdakDiep'] as number) * 100) / 100 : null;
    const dakRand = r['soort'] === 'hoofdhuis' ? perKant(r['dakRand']) : null;
    const overstek = r['soort'] === 'hoofdhuis' ? perKant(r['overstek']) : null;
    uit.push({ id, soort: r['soort'] as GebouwSoort, bron: r['bron'] as Gebouw['bron'], omtrek, dakvorm: r['dakvorm'] as Dakvorm, nokDeg: r['nokDeg'] as number, ...(kaart && r['bron'] === 'kaart' ? { kaart } : {}), ...(dakBron ? { dakBron } : {}), ...(goot != null ? { hoogteGoot: goot } : {}), ...(nok != null ? { hoogteNok: nok } : {}), ...(lagen != null ? { lagen } : {}), ...(kapellen ? { dakkapellen: kapellen } : {}), ...(kaartKapel ? { kaartKapel } : {}), ...(kaartOmtrek ? { kaartOmtrek } : {}), ...(afdak ? { afdak } : {}), ...(afdakDiep != null ? { afdakDiep } : {}), ...(dakRand ? { dakRand } : {}), ...(overstek ? { overstek } : {}), ...(r['serre'] === true && r['soort'] === 'uitbouw' ? { serre: true as const } : {}), ...(r['vleugel'] === true && r['soort'] === 'uitbouw' && r['serre'] !== true ? { vleugel: true as const } : {}), ...(typeof r['bij'] === 'string' && r['bij'] !== id && x.some((y) => (y as { id?: unknown } | null)?.id === r['bij']) ? { bij: r['bij'] } : {}), ...((r['hoort'] === 'binnen' || r['hoort'] === 'buiten') && (HOORT_SOORTEN as readonly unknown[]).includes(r['soort']) ? { hoort: r['hoort'] as 'binnen' | 'buiten' } : {}) });
  }
  return uit;
}

/**
 * Een dakkapel van de bewoner (stap 4 punt 3): `kant` 0 is voor of links, 1
 * achter of rechts (de kanten van het schuine dak); `van`..`tot` langs de nok
 * vanaf het begin van het dak, `diep` vanaf de goot naar de nok, alles in
 * meters; en de etage waar hij op staat.
 */
export interface EigenKapel {
  readonly kant: 0 | 1;
  readonly van: number;
  readonly tot: number;
  readonly diep: number;
  readonly etage?: string;
}
/** Hooguit vier dakkapellen, elk minstens 0,6 m breed en 0,5 tot 8 m diep. */
export function leesKapellen(x: unknown): EigenKapel[] | null {
  if (!Array.isArray(x) || x.length > 4) return null;
  const uit: EigenKapel[] = [];
  for (const k of x) {
    const r = (typeof k === 'object' && k != null && !Array.isArray(k) ? k : {}) as Record<string, unknown>;
    const { kant, van, tot, diep, etage } = r;
    if ((kant !== 0 && kant !== 1) || !getal(van, 0, 60) || !getal(tot, 0, 60) || !getal(diep, 0.5, 8) || (tot as number) - (van as number) < 0.6) return null;
    if (etage != null && (typeof etage !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(etage))) return null;
    const m = (n: unknown) => Math.round((n as number) * 10) / 10;
    uit.push({ kant, van: m(van), tot: m(tot), diep: m(diep), ...(typeof etage === 'string' ? { etage } : {}) });
  }
  return uit;
}

/** De muren tegen de buren zoals ze bewaard zijn; wat niet klopt, telt als niet gekeken. */
export function leesWoonmuren(x: unknown): Woonmuren | undefined {
  if (typeof x !== 'object' || x == null || Array.isArray(x)) return undefined;
  const r = x as Record<string, unknown>;
  const punt = (p: unknown): p is Xy => Array.isArray(p) && p.length === 2 && p.every((n) => getal(n, -200, 200));
  const lijst = (l: unknown, max: number) => (Array.isArray(l) && l.length <= max ? (l as Record<string, unknown>[]) : null);
  const [muren, laag] = [lijst(r['muren'], 24), lijst(r['laag'], 24)];
  if ((r['met'] !== 'hoogtes' && r['met'] !== 'omtrek') || !muren || !laag) return undefined;
  if (![...muren, ...laag].every((m) => punt(m?.['a']) && punt(m['b']))) return undefined;
  if (!muren.every((m) => Number.isInteger(m['buur']) && getal(m['buur'], 0, 20) && typeof m['verder'] === 'boolean')) return undefined;
  const rij = r['rij'] === undefined ? [] : lijst(r['rij'], 24);
  if (!rij?.every((d) => Number.isInteger(d?.['wie']) && getal(d['wie'], 0, 8) && getal(d['laag'], -5, 80) && getal(d['hoog'], -5, 80) && typeof d['hoofd'] === 'boolean' && Array.isArray(d['vorm']) && d['vorm'].length >= 3 && d['vorm'].length <= 16 && d['vorm'].every(punt))) return undefined;
  const xy = (p: unknown): Xy => [(p as Xy)[0], (p as Xy)[1]];
  return {
    met: r['met'],
    muren: muren.map((m) => ({ a: xy(m['a']), b: xy(m['b']), buur: m['buur'] as number, verder: m['verder'] as boolean })),
    laag: laag.map((m) => ({ a: xy(m['a']), b: xy(m['b']) })),
    ...(rij.length ? { rij: rij.map((d) => ({ wie: d['wie'] as number, vorm: (d['vorm'] as unknown[]).map(xy), laag: d['laag'] as number, hoog: d['hoog'] as number, hoofd: d['hoofd'] as boolean })) } : {}),
  };
}

export function leesDaken(raw: unknown): { daken: Daken | null } | { fout: string } {
  if (raw == null) return { daken: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { fout: 'onbekende daken' };
  const r = raw as Record<string, unknown>;
  const lijst = r['vlakken'];
  if (!Array.isArray(lijst) || lijst.length > MAX_VLAKKEN) return { fout: `de daken zijn tot ${MAX_VLAKKEN} vlakken` };
  const gebouwen = leesGebouwen(r['gebouwen']);
  if ('fout' in gebouwen) return gebouwen;
  const omgevingRaw = r['omgeving'] ?? [];
  const omgeving = Array.isArray(omgevingRaw) && omgevingRaw.length <= 20 ? omgevingRaw.map(leesOmtrek) : null;
  if (!omgeving || omgeving.some((o) => o == null)) return { fout: 'de omgeving is tot 20 gebouwen met een omtrek in meters' };
  // Wat er niet meer staat (ronde 2): tot 20 omtrekken, met de soort als die bekend was.
  const wegRaw = r['weg'] ?? [];
  const weg = Array.isArray(wegRaw) && wegRaw.length <= 20
    ? wegRaw.map((w) => {
        const o = (typeof w === 'object' && w != null && !Array.isArray(w) ? w : {}) as Record<string, unknown>;
        const omtrek = leesOmtrek(o['omtrek']);
        return omtrek ? { omtrek, ...(GEBOUW_SOORTEN.includes(o['soort'] as GebouwSoort) ? { soort: o['soort'] as GebouwSoort } : {}) } : null;
      })
    : null;
  if (!weg || weg.some((w) => w == null)) return { fout: 'wat weg is: tot 20 gebouwen met een omtrek in meters' };
  // De straten bij het huis (ronde 2): tot vier, met een richting, een afstand en of het die van het adres is.
  const stratenRaw = r['straten'] ?? [];
  const straten = Array.isArray(stratenRaw) && stratenRaw.length <= 4
    ? stratenRaw.map((x) => {
        const o = (typeof x === 'object' && x != null && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
        return getal(o['richtingDeg'], 0, 360) && getal(o['afstand'], 0, 200) && typeof o['adres'] === 'boolean' ? { richtingDeg: o['richtingDeg'] as number, afstand: o['afstand'] as number, adres: o['adres'] as boolean } : null;
      })
    : null;
  if (!straten || straten.some((x) => x == null)) return { fout: 'de straten: tot vier, met een richting, een afstand en adres ja of nee' };
  if (lijst.length === 0 && gebouwen.length === 0) return { daken: null };
  const grenzenRaw = r['grenzen'] ?? {};
  if (typeof grenzenRaw !== 'object' || Array.isArray(grenzenRaw) || Object.entries(grenzenRaw as object).some(([k, w]) => !/^sensor\.[a-z0-9_]{1,160}$/.test(k) || !getal(w, 100, 100_000))) {
    return { fout: 'de grens per omvormer is 100 tot 100.000 W' };
  }
  const grenzen = grenzenRaw as Record<string, number>;
  const kaartStand = r['kaartStand'] == null ? null : leesKaartStand(r['kaartStand']);
  if (r['kaartStand'] != null && !kaartStand) return { fout: 'wat de kaarten zeiden: osm en bag3d met een stand, en de dag' };
  const woonmuren = leesWoonmuren(r['woonmuren']);
  // Klopt het perceel niet, dan valt het weg: dan geldt de schatting van het erf weer.
  const perceelIn = r['perceel'];
  const perceel =
    Array.isArray(perceelIn) && perceelIn.length >= 3 && perceelIn.length <= 60 && perceelIn.every((x) => Array.isArray(x) && x.length === 2 && x.every((n) => getal(n, -200, 200)))
      ? (perceelIn as Xy[]).map((x): Xy => [Math.round(x[0] * 100) / 100, Math.round(x[1] * 100) / 100])
      : undefined;
  const kaartDak = r['kaartDak'] == null ? null : leesKaartDak(r['kaartDak']);
  if (r['kaartDak'] != null && !kaartDak) return { fout: 'het dak uit de kaart: tot 24 vlakken met richting, helling en oppervlak' };
  const voorgevel = r['voorgevelDeg'] ?? null;
  if (voorgevel !== null && !getal(voorgevel, 0, 360)) return { fout: 'de voorkant is 0 tot 360°' };
  const omvormerW = r['omvormerW'] ?? null;
  if (omvormerW !== null && !getal(omvormerW, 100, 100_000)) return { fout: 'de omvormer is 100 tot 100.000 W' };
  const letters = new Set<string>();
  const vlakken: DakVlak[] = [];
  for (const x of lijst) {
    if (typeof x !== 'object' || x == null || Array.isArray(x)) return { fout: 'een vlak is een object' };
    const v = x as Record<string, unknown>;
    const letter = v['letter'];
    if (typeof letter !== 'string' || letter.length !== 1 || !LETTERS.includes(letter) || letters.has(letter)) return { fout: 'elk vlak heeft een eigen letter van A tot Z' };
    letters.add(letter);
    if (!DAK_PLEKKEN.includes(v['plek'] as DakPlek)) return { fout: `onbekende plek voor vlak ${letter}` };
    if (!OPSTELLINGEN.includes(v['opstelling'] as Opstelling)) return { fout: `onbekende opstelling voor vlak ${letter}` };
    if (!getal(v['azimuthDeg'], 0, 360) || !getal(v['tiltDeg'], 0, 90)) return { fout: `vlak ${letter}: de richting is 0 tot 360°, de helling 0 tot 90°` };
    const ow = v['opstelling'] === 'oostwest';
    const aantal2 = ow ? (v['aantal2'] ?? 0) : null;
    if (!heel(v['aantal'], ow ? 0 : 1, 200) || (ow && !heel(aantal2, 0, 200)) || (ow && (v['aantal'] as number) + (aantal2 as number) < 1)) {
      return { fout: `vlak ${letter}: het aantal panelen is een heel getal van 1 tot 200` };
    }
    if (!getal(v['wpPerPaneel'], 50, 1000)) return { fout: `vlak ${letter}: een paneel is 50 tot 1000 Wp` };
    const meter = v['meter'] ?? null;
    if (meter !== null && (typeof meter !== 'string' || !/^sensor\.[a-z0-9_]{1,160}$/.test(meter))) return { fout: `vlak ${letter}: de meter is een sensor uit Home Assistant` };
    const bron = v['bron'] ?? 'bewoner';
    if (!VLAK_BRONNEN.includes(bron as VlakBron)) return { fout: `vlak ${letter}: onbekende bron` };
    const gebouw = v['gebouw'];
    const kant = v['kant'];
    if (gebouw != null && (typeof gebouw !== 'string' || !gebouwen.some((g) => g.id === gebouw))) return { fout: `vlak ${letter}: onbekend gebouw` };
    if (kant != null && !getal(kant, 0, 360)) return { fout: `vlak ${letter}: de kant is 0 tot 360°` };
    const naamRaw = v['naam'] ?? null;
    if (naamRaw !== null && (typeof naamRaw !== 'string' || naamRaw.trim().length > 30)) return { fout: `vlak ${letter}: de naam is hooguit 30 tekens` };
    const naam = typeof naamRaw === 'string' ? naamRaw.trim().replace(/\s+/g, ' ') : '';
    vlakken.push({
      letter,
      plek: v['plek'] as DakPlek,
      opstelling: v['opstelling'] as Opstelling,
      azimuthDeg: norm(v['azimuthDeg'] as number),
      tiltDeg: v['tiltDeg'] as number,
      aantal: v['aantal'] as number,
      ...(ow ? { aantal2: aantal2 as number } : {}),
      wpPerPaneel: v['wpPerPaneel'] as number,
      meter: meter as string | null,
      bron: bron as VlakBron,
      ...(typeof gebouw === 'string' ? { gebouw, kant: (kant as number | null | undefined) ?? null } : {}),
      ...(naam ? { naam } : {}),
    });
  }
  return {
    daken: {
      vlakken,
      voorgevelDeg: voorgevel as number | null,
      omvormerW: omvormerW as number | null,
      ...(gebouwen.length ? { gebouwen } : {}),
      ...(omgeving.length ? { omgeving: omgeving as Xy[][] } : {}),
      ...(weg.length ? { weg: weg as WegGebouw[] } : {}),
      ...(straten.length ? { straten: straten as { richtingDeg: number; afstand: number; adres: boolean }[] } : {}),
      ...(r['straatBevestigd'] === true ? { straatBevestigd: true } : {}),
      ...(getal(r['tekenVoorDeg'], 0, 360) ? { tekenVoorDeg: Math.round(r['tekenVoorDeg'] as number) % 360 } : {}),
      ...(woonmuren ? { woonmuren } : {}),
      ...(perceel ? { perceel } : {}),
      ...(Object.keys(grenzen).length ? { grenzen: { ...grenzen } } : {}),
      ...(kaartStand ? { kaartStand } : {}),
      ...(kaartDak?.length ? { kaartDak } : {}),
    },
  };
}

/* ------------------------------------------------------------ uit wat er al was */

/** Waar panelen op een ander dak liggen, zolang de bewoner het niet zei. */
const ELDERS: Record<keyof EldersAantal, { opstelling: Opstelling; tiltDeg: number }> = {
  garage: { opstelling: 'rek', tiltDeg: 15 },
  carport: { opstelling: 'schuin', tiltDeg: 10 },
  tuinhuis: { opstelling: 'schuin', tiltDeg: 25 },
};

export interface OudeDaken {
  /** De ligging van het hoofddak zoals hij nu geldt, of null. */
  readonly geometry: Geometry | null;
  /** Het aantal panelen op het huis, als de bewoner het zei. */
  readonly aantal: number | null;
  /** Lag het dak plat (de kant "plat" in Inrichten)? */
  readonly plat: boolean;
  readonly elders: EldersAantal | null;
  /**
   * De wattpiek van het hoofddak komt uit de meting van alle panelen samen
   * (ook die op de garage): dan gaat het deel van de andere daken eraf.
   */
  readonly gemetenTotaal: boolean;
}

/** Een aantal over de vlakken verdeeld naar hun wattpiek, elk minstens één. */
function verdeel(totaal: number, delen: readonly number[]): number[] {
  const som = delen.reduce((s, d) => s + d, 0) || 1;
  const ruw = delen.map((d) => (totaal * d) / som);
  const uit = ruw.map((x) => Math.max(1, Math.floor(x)));
  let rest = totaal - uit.reduce((s, n) => s + n, 0);
  const volgorde = ruw.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && volgorde.length; k++, rest--) uit[volgorde[k % volgorde.length]![1]]! += 1;
  return uit;
}

/**
 * De vlakken uit wat er al was (besluit 254: vanzelf vlakken). Het hoofddak
 * krijgt de vlakken van de ligging; twee bijna platte vlakken tegenover
 * elkaar zijn één vlak oost-west. De garage, de carport en het tuinhuis
 * krijgen een eigen vlak, gericht als het zonnigste vlak van het huis.
 */
export function dakenUitOud(o: OudeDaken): Daken {
  const planes = o.geometry?.solarPlanes.filter((p) => p.peakW > 0) ?? [];
  const elders = (Object.keys(ELDERS) as (keyof EldersAantal)[]).filter((p) => (o.elders?.[p] ?? 0) > 0);
  const eldersN = elders.reduce((s, p) => s + (o.elders?.[p] ?? 0), 0);
  const schaal = o.gemetenTotaal && o.aantal && eldersN ? o.aantal / (o.aantal + eldersN) : 1;

  // Twee bijna platte vlakken tegenover elkaar: één vlak oost-west.
  type Groep = { planes: SolarPlane[]; ow: boolean };
  const groepen: Groep[] =
    planes.length === 2 && planes.every((p) => p.tiltDeg < 20) && hoekVerschil(planes[0]!.azimuthDeg, planes[1]!.azimuthDeg + 180) <= 15
      ? [{ planes: [...planes], ow: true }]
      : planes.map((p) => ({ planes: [p], ow: false }));
  const aantallen = o.aantal ? verdeel(o.aantal, planes.map((p) => p.peakW)) : planes.map((p) => Math.max(1, Math.round(p.peakW / 400)));
  const nVan = (p: SolarPlane) => aantallen[planes.indexOf(p)]!;
  const totaalPiek = planes.reduce((s, p) => s + p.peakW, 0) * schaal;
  const totaalN = planes.reduce((s, p) => s + nVan(p), 0);
  const gemWp = totaalN ? totaalPiek / totaalN : 400;

  const vlakken: DakVlak[] = [];
  const letter = () => LETTERS[vlakken.length]!;
  for (const g of groepen) {
    const [a, b] = g.planes;
    const n = nVan(a!);
    const n2 = b ? nVan(b) : 0;
    const piek = g.planes.reduce((s, p) => s + p.peakW, 0) * schaal;
    vlakken.push({
      letter: letter(),
      plek: 'hoofddak',
      opstelling: g.ow ? 'oostwest' : o.plat || a!.tiltDeg < 10 ? 'rek' : 'schuin',
      azimuthDeg: norm(a!.azimuthDeg),
      tiltDeg: a!.tiltDeg,
      aantal: n,
      ...(g.ow ? { aantal2: n2 } : {}),
      wpPerPaneel: piek / (n + n2),
      meter: null,
      bron: a!.source,
    });
  }
  // Het zonnigste vlak: het dichtst bij het zuiden.
  const zuid = [...planes].sort((x, y) => hoekVerschil(x.azimuthDeg, 180) - hoekVerschil(y.azimuthDeg, 180))[0];
  for (const p of elders) {
    vlakken.push({
      letter: letter(),
      plek: p,
      opstelling: ELDERS[p].opstelling,
      azimuthDeg: norm(zuid?.azimuthDeg ?? 180),
      tiltDeg: ELDERS[p].tiltDeg,
      aantal: o.elders![p]!,
      wpPerPaneel: gemWp,
      meter: null,
      bron: 'schatting',
    });
  }
  return {
    vlakken,
    voorgevelDeg: o.geometry?.facades.find((f) => f.id === 'voorgevel')?.azimuthDeg ?? null,
    omvormerW: o.geometry?.inverterMaxW ?? null,
  };
}

/**
 * Heeft het hoofdhuis een plat dak (issue 131)? Zoals de bewoner het opgaf: de
 * dakvorm van het hoofdhuis als de bewoner of 3D BAG hem gaf, anders de
 * vlakken van het hoofddak (allemaal op rekken, oost-west of plat), anders de
 * voorgestelde dakvorm, het antwoord "plat dak" bij Inrichten of het oude
 * antwoord. Een voorgestelde dakvorm bleef eerst staan als de vlakken
 * veranderden (issue 143): dan bleef Thuis een puntdak tonen. Liggen alle
 * panelen op het hoofddak op rekken, oost-west of plat, dan gaan die voor een
 * puntdak uit 3D BAG (issue 150): zo liggen panelen alleen op een plat dak.
 * Koos de bewoner bij Inrichten of Kamers en indeling "plat dak", dan gaat
 * dat voor alles (het bleef een puntdak).
 */
export function hoofddakPlat(daken: Daken | null | undefined, ligging: string | null | undefined, inrichtenPlat = false): boolean {
  const huis = daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis');
  const hoofd = (daken?.vlakken ?? []).filter((v) => v.plek === 'hoofddak');
  const allesPlat = hoofd.length > 0 && hoofd.every((v) => v.opstelling !== 'schuin');
  if (inrichtenPlat) return true;
  if (huis?.dakBron === 'kaart' && allesPlat) return true;
  if (huis?.dakBron) return huis.dakvorm === 'plat';
  if (hoofd.length) return allesPlat;
  if (huis) return huis.dakvorm === 'plat';
  return ligging === 'plat';
}

export const heeftElders = (e: EldersAantal | null | undefined) => Object.values(e ?? {}).some((n) => (n ?? 0) > 0);
