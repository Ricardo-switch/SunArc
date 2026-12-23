/*
 * Je huis tekenen (besluit 308, stap 1): wat de tekentafel bewaart, en de vorm
 * waarop hij tekent.
 *
 * Een etage is ruitjespapier van 10 cm; elk ruitje hoort bij één ruimte of
 * ligt buiten (frontend/kit/huistekenen.js). Bewaard wordt per etage een lijst
 * ruimtes, elk met de rechthoeken waaruit hij bestaat, in meters. Een ruimte
 * is een kamer uit de indeling, een eigen naam zonder kamer (hal, toilet,
 * trap), of een vak zonder naam. De boom van lijnen uit besluit 288 vervalt:
 * een muur schuiven verandert alleen de twee ruimtes ernaast.
 *
 * Daarbij per kamer de zonelijn (een stippellijn langs u of v, geen muur) en
 * per apparaat een plek. Alles in meters vanaf de linker voorhoek van het
 * hoofdhuis, zoals je er vanaf de straat naar kijkt: u naar rechts langs de
 * voorgevel, v naar achter. Zo blijft een tekening staan als er links een
 * garage bij komt.
 *
 * Een kamer die verdwijnt of naar een andere etage verhuist, maakt het
 * bewaren nooit onmogelijk: zijn vak blijft, zonder kamer.
 */
import { dakUitVlakken, gootUitVlakken } from './bag3d.js';
import { erfUitPerceel, type Erf } from './kadaster.js';
import { HOORT_SOORTEN, KANTEN4, panelenVan, type Kant4, type DakPlek, type Daken, type Dakvorm, type DakVlak, type EigenKapel, type Gebouw, type GebouwSoort, type KaartDakvlak, type WegGebouw, type Xy } from './daken.js';
import { binnenOmtrek, knipLaag, maatAs, middenVan, oppervlak, rechthoekOm, tekening as dakTekening } from './daken-tekening.js';
import { hoofddeel, vooraanzicht, type AanzichtDeel, type Woonmuren } from './woonmuren.js';
import type { HouseDevice, HouseReport, HouseRoom } from './house-types.js';

export type As = 'u' | 'v';

/** Een rechthoek in meters: [u, v, breed, diep]. */
export type Vak = readonly [u: number, v: number, breed: number, diep: number];

/** Een ruimte op een etage: een kamer, een eigen naam (met een soort), of niets. */
export interface TekenRuimte {
  readonly kamer?: string;
  readonly naam?: string;
  readonly soort?: EigenSoort;
  /** Bij een trap (0.187.0): naar welke kant hij omhoog gaat. n is naar achter, z naar de straat, w links, o rechts. */
  readonly omhoog?: TrapRichting;
  /** Wat onder de trap zit (punt C van Lent): een trapkast, een meterkast, of een kamer (zijn id). Weg: niets. */
  readonly onder?: string;
  /**
   * Eén ruimte zonder muren (aanvulling besluit 372): ruimtes van een etage met
   * hetzelfde getal hebben een open grens. Elk deel blijft zijn eigen kamer met
   * zijn apparaten en regeling; Thuis tekent tussen ze geen muur maar een
   * stippellijn.
   */
  readonly samen?: number;
  readonly vakken: readonly Vak[];
}
export const TRAP_RICHTINGEN = ['n', 'z', 'o', 'w'] as const;

/*
 * Buiten als eigen tekening (stap 3): het erf is een etage
 * (`buiten`). Het huis ligt erop als één vast vak, `HUIS_OP_ERF`. Een deel van
 * een ruimte buiten (het terras in de tuin) is een eigen vak: `kamer~zone`.
 * Zo heeft de tuin zoveel delen als hij zones heeft, elk met zijn eigen vorm.
 */
export const HUIS_OP_ERF = '@huis';
/** Een garage, tuinhuis of carport die buiten hoort, ligt op het erf als vast vak met zijn eigen naam: `@gebouw:<id>`. */
export const GEBOUW_OP_ERF = '@gebouw:';
export const DEEL = '~';
/** Een ruimte op het erf: het huis, een vast gebouw, een ruimte buiten, of een deel ervan (`kamer~zone`). */
export function erfRuimteOk(id: string, kamers: readonly { readonly id: string; readonly etage: string; readonly zones: readonly { readonly id: string }[] }[], buiten: string): boolean {
  if (id === HUIS_OP_ERF) return true;
  if (id.startsWith(GEBOUW_OP_ERF)) return /^[\w-]{1,40}$/.test(id.slice(GEBOUW_OP_ERF.length));
  const [kamer, zone, rest] = id.split(DEEL);
  if (rest !== undefined) return false;
  const k = kamers.find((x) => x.id === kamer && x.etage === buiten);
  return !!k && (zone === undefined || k.zones.some((z) => z.id === zone));
}
/**
 * Een ruimte binnen (besluit 373, stap 5): een kamer van die etage, of een zone
 * ervan als eigen vak (`kamer~zone`), bij een kamer met minstens twee zones.
 */
export function binnenRuimteOk(id: string, kamers: readonly { readonly id: string; readonly etage: string; readonly zones: readonly { readonly id: string }[] }[], etage: string): boolean {
  const [kamer, zone, rest] = id.split(DEEL);
  if (rest !== undefined) return false;
  const k = kamers.find((x) => x.id === kamer && x.etage === etage);
  return !!k && (zone === undefined || (k.zones.length >= 2 && k.zones.some((z) => z.id === zone)));
}
/**
 * Het erf om de gebouwen heen, als er nog niets getekend is: 3 m opzij van
 * alles, 6 m voor het huis naar de straat en 12 m erachter, en altijd 3 m om
 * een gebouw dat al verder staat (een tuinhuis achterin).
 */
export function erfOm(
  blokken: readonly { readonly soort: string; readonly u: number; readonly v: number; readonly b: number; readonly d: number }[],
  omgeving: readonly { readonly punten: readonly (readonly [number, number])[] }[] = [],
): { u: number; v: number; b: number; d: number } | null {
  if (!blokken.length) return null;
  const huis = blokken.filter((x) => x.soort === 'hoofdhuis');
  const kern = huis.length ? huis : blokken;
  let u0 = Math.min(...blokken.map((x) => x.u)) - 3;
  const v0 = Math.min(Math.min(...kern.map((x) => x.v)) - 6, Math.min(...blokken.map((x) => x.v)) - 3);
  let u1 = Math.max(...blokken.map((x) => x.u + x.b)) + 3;
  /*
   * Een buurhuis vast aan het huis (Ricardo: een
   * twee-onder-een-kap staat tegen de erfgrens): staat een gebouw van de kaart
   * tegen het buitenste gebouw aan een kant (het huis, of de garage ernaast:
   * Ricardo, ook links tegen de garage), dan ligt de erfgrens daar strak
   * tegenaan, zonder strook ertussen. Alleen een woning (vanaf 40 m²) telt:
   * een grijze garage of schuur is geen buur.
   */
  const opp = (pp: readonly (readonly [number, number])[]) => Math.abs(pp.reduce((t, p, i) => { const q = pp[(i + 1) % pp.length]!; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const [links, rechts] = [Math.min(...blokken.map((x) => x.u)), Math.max(...blokken.map((x) => x.u + x.b))];
  const tegen = (b: (typeof blokken)[number], kant: 1 | -1) => {
    const rand = kant === 1 ? b.u + b.b : b.u;
    return omgeving.some((o) => opp(o.punten) >= 40 && o.punten.some(([u, v]) => Math.abs(u - rand) <= 0.8 && v >= b.v - 0.5 && v <= b.v + b.d + 0.5) && o.punten.some(([u]) => (u - rand) * kant > 1));
  };
  if (blokken.some((b) => b.u + b.b >= rechts - 0.1 && tegen(b, 1))) u1 = rechts;
  if (blokken.some((b) => b.u <= links + 0.1 && tegen(b, -1))) u0 = links;
  const v1 = Math.max(Math.max(...kern.map((x) => x.v + x.d)) + 12, Math.max(...blokken.map((x) => x.v + x.d)) + 3);
  return { u: m1(u0), v: m1(v0), b: m1(u1 - u0), d: m1(v1 - v0) };
}

/** Een kant van het huis, van de straat af gezien. */
export const BUUR_KANTEN = ['links', 'rechts', 'achter'] as const;
export type BuurKant = (typeof BUUR_KANTEN)[number];

/**
 * Wat voor huis het volgens de kaart is (schets Wand-Huis-Woning, 20 november
 * 2026): welke muren van het hoofdhuis tegen een buurhuis staan, met dezelfde
 * regel als de erfgrens (een woning vanaf 40 m², binnen 0,8 m van de muur).
 * Een muur links of rechts maakt een twee-onder-een-kap, of een hoekhuis als
 * het buurhuis aan zijn andere kant zelf weer tegen een huis staat; twee een
 * tussenwoning. Een garage tegen een buurhuis telt niet: hij is geen woning.
 * Null zonder gebouwen eromheen (geen kaart): dan valt er niets voor te stellen.
 */
export function woningUitKaart(
  blokken: readonly { readonly soort: string; readonly u: number; readonly v: number; readonly b: number; readonly d: number }[],
  omgeving: readonly { readonly punten: readonly (readonly [number, number])[] }[] = [],
): { soort: 'vrijstaand' | 'tweekap' | 'hoek' | 'rij'; buren: BuurKant[] } | null {
  const huis = blokken.filter((x) => x.soort === 'hoofdhuis');
  if (!huis.length || !omgeving.length) return null;
  const u0 = Math.min(...huis.map((x) => x.u));
  const u1 = Math.max(...huis.map((x) => x.u + x.b));
  const v0 = Math.min(...huis.map((x) => x.v));
  const v1 = Math.max(...huis.map((x) => x.v + x.d));
  const opp = (pp: readonly (readonly [number, number])[]) => Math.abs(pp.reduce((t, p, i) => { const q = pp[(i + 1) % pp.length]!; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const woningen = omgeving.filter((o) => opp(o.punten) >= 40);
  /*
   * Een muur van het buurhuis langs de muur van het huis, over minstens een
   * meter: een hoek die net de achterkant raakt (een buurhuis dat dieper is)
   * telt niet. `as` 0 is een muur op u = rand (links of rechts), 1 op v = rand.
   */
  const langs = (o: (typeof woningen)[number], as: 0 | 1, rand: number, a: number, b: number) =>
    o.punten.some((p, i) => {
      const q = o.punten[(i + 1) % o.punten.length]!;
      if (Math.abs(p[as] - rand) > 0.8 || Math.abs(q[as] - rand) > 0.8) return false;
      const lo = Math.max(Math.min(p[1 - as]!, q[1 - as]!), a);
      const hi = Math.min(Math.max(p[1 - as]!, q[1 - as]!), b);
      return hi - lo >= 1;
    });
  /** Het buurhuis dat tegen een muur staat, en verder dan een meter erbuiten ligt. */
  const tegenU = (lijst: typeof woningen, rand: number, kant: 1 | -1, va: number, vb: number) => lijst.find((o) => langs(o, 0, rand, va, vb) && o.punten.some(([u]) => (u - rand) * kant > 1));
  const links = tegenU(woningen, u0, -1, v0, v1);
  const rechts = tegenU(woningen, u1, 1, v0, v1);
  const achter = woningen.some((o) => langs(o, 1, v1, u0, u1) && o.punten.some(([, v]) => v - v1 > 1));
  const buren: BuurKant[] = [...(links ? ['links' as const] : []), ...(rechts ? ['rechts' as const] : []), ...(achter ? ['achter' as const] : [])];
  if (links && rechts) return { soort: 'rij', buren };
  const buur = links ?? rechts;
  if (!buur) return { soort: 'vrijstaand', buren };
  // Staat het buurhuis aan zijn andere kant zelf weer tegen een huis, dan is dit het eind van een rij.
  const bu = buur.punten.map(([u]) => u);
  const bv = buur.punten.map(([, v]) => v);
  const verder = links ? tegenU(woningen.filter((o) => o !== buur), Math.min(...bu), -1, Math.min(...bv), Math.max(...bv)) : tegenU(woningen.filter((o) => o !== buur), Math.max(...bu), 1, Math.min(...bv), Math.max(...bv));
  return { soort: verder ? 'hoek' : 'tweekap', buren };
}
/** Wat voor huis het is volgens de kaart, met wat Je huis erbij laat zien (besluit 362). */
export interface WoningKaart {
  readonly soort: 'vrijstaand' | 'tweekap' | 'hoek' | 'rij';
  readonly buren: readonly BuurKant[];
  /** Uit de dakhoogtes van de 3D-kaart, of alleen uit de omtrek. Weg: van voor besluit 362. */
  readonly met?: 'hoogtes' | 'omtrek';
  /** De kanten waar alleen een laag deel (een garage) tegen de buren staat. */
  readonly laag?: readonly BuurKant[];
  /** Zonder dakhoogtes en met buren links en rechts: wat het huis is als aan die kant de garage staat. */
  readonly garage?: { readonly links: 'tweekap' | 'hoek'; readonly rechts: 'tweekap' | 'hoek' };
  /** De rij van voren, van links naar rechts. */
  readonly aanzicht?: readonly AanzichtDeel[];
}

/**
 * Wat voor huis het is uit de muren tegen andere huizen (besluit 362), los van
 * waar de voorkant is: geen is vrijstaand, twee tegenover elkaar een
 * tussenwoning, en anders een hoekhuis als het buurhuis zelf weer tegen een
 * huis staat, of een twee-onder-een-kap. De voorkant zegt alleen aan welke kant
 * de muur ligt. Null zonder hoofdhuis van de kaart of als er nog niet gekeken is.
 */
export function woningUitMuren(d: Daken): WoningKaart | null {
  const w = d.woonmuren;
  const k = w && bronVanDaken(d.gebouwen ?? []) !== 'zelf' ? assenVan(d) : null;
  if (!w || !k) return null;
  type Kant = BuurKant | 'voor';
  /** Aan welke kant de meeste meters liggen. */
  const kantVanMuren = (stukken: readonly { readonly a: Xy; readonly b: Xy }[]): Kant => {
    const per = new Map<Kant, number>();
    for (const s of stukken) {
      const [a, b] = [uitKaart(k, s.a), uitKaart(k, s.b)];
      const [du, dv] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
      const [mu, mv] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const kant: Kant = dv >= du ? (mu < k.breed / 2 ? 'links' : 'rechts') : mv < k.diep / 2 ? 'voor' : 'achter';
      per.set(kant, (per.get(kant) ?? 0) + Math.hypot(du, dv));
    }
    return [...per].sort((a, b) => b[1] - a[1])[0]![0];
  };
  const nummers = [...new Set(w.muren.map((m) => m.buur))];
  const huizen = nummers.map((n) => {
    const eigen = w.muren.filter((m) => m.buur === n);
    return { kant: kantVanMuren(eigen), verder: eigen[0]!.verder };
  });
  const kanten = new Set(huizen.map((h) => h.kant));
  const tussen = (kanten.has('links') && kanten.has('rechts')) || (kanten.has('voor') && kanten.has('achter'));
  const soortVan = (lijst: typeof huizen): 'tweekap' | 'hoek' => (lijst.some((h) => h.verder) ? 'hoek' : 'tweekap');
  const soort = !huizen.length ? 'vrijstaand' : tussen ? 'rij' : soortVan(huizen);
  const buren = BUUR_KANTEN.filter((x) => kanten.has(x));
  const laagKanten = new Set(w.laag.map((s) => kantVanMuren([s])));
  const laag = BUUR_KANTEN.filter((x) => laagKanten.has(x) && !kanten.has(x));
  const zonder = (kant: BuurKant) => soortVan(huizen.filter((h) => h.kant !== kant));
  const aanzicht = vooraanzicht(w.rij ?? [], (p) => uitKaart(k, p));
  return {
    soort,
    buren,
    met: w.met,
    ...(laag.length ? { laag } : {}),
    ...(w.met === 'omtrek' && kanten.has('links') && kanten.has('rechts') ? { garage: { links: zonder('links'), rechts: zonder('rechts') } } : {}),
    ...(aanzicht.length > 1 ? { aanzicht } : {}),
  };
}
export type TrapRichting = (typeof TRAP_RICHTINGEN)[number];

/**
 * Een deur, raam of de voordeur (0.187.0, keuze Ricardo: op de muur bij
 * Kamers). Hij ligt op een muurlijn: bij `as` u op u = `op`, van..tot langs
 * v; bij `as` v op v = `op`, van..tot langs u. In meters vanaf de linker
 * voorhoek van het hoofdhuis, zoals de vakken. Het id is per etage.
 */
export interface Opening {
  readonly id: string;
  readonly soort: OpeningSoort;
  readonly as: As;
  readonly op: number;
  readonly van: number;
  readonly tot: number;
  /**
   * Deuren en ramen (schets Wand-Huis-Deuren): bij een deur
   * aan welk eind het scharnier zit (weg: van), naar welke kant hij draait (1
   * naar een hogere u of v, -1 naar een lagere; weg: de kamer in), en bij een
   * schuifpui naar welk eind hij schuift (weg: van).
   */
  readonly scharnier?: 'van' | 'tot';
  readonly kant?: 1 | -1;
  readonly schuift?: 'van' | 'tot';
}
/**
 * Of een deur of raam naar buiten gaat (besluit 403): een raam, de voordeur en de achterdeur altijd; een deur,
 * openslaande deuren of een schuifpui als er aan één kant geen ruimte getekend is. Zonder tekening: naar buiten.
 * Alleen een raam- of deursensor op een opening naar buiten telt bij het leren van het thermisch model.
 */
export function openingNaarBuiten(ruimtes: readonly TekenRuimte[] | undefined, o: Pick<Opening, 'soort' | 'as' | 'op' | 'van' | 'tot'>): boolean {
  if (o.soort === 'raam' || o.soort === 'voordeur' || o.soort === 'achterdeur' || !ruimtes?.length) return true;
  const mid = (o.van + o.tot) / 2;
  const d = 0.05;
  const binnen = ([u, v]: readonly [number, number]) => ruimtes.some((r) => r.vakken.some(([a, b, w, h]) => u >= a && u <= a + w && v >= b && v <= b + h));
  const kanten: readonly [readonly [number, number], readonly [number, number]] = o.as === 'u' ? [[o.op - d, mid], [o.op + d, mid]] : [[mid, o.op - d], [mid, o.op + d]];
  return !(binnen(kanten[0]) && binnen(kanten[1]));
}
/** Sinds 20 november 2026 ook de achterdeur, openslaande deuren (dubbel) en de schuifpui. */
export const OPENING_SOORTEN = ['deur', 'raam', 'voordeur', 'achterdeur', 'dubbel', 'schuifpui'] as const;
export type OpeningSoort = (typeof OPENING_SOORTEN)[number];
const MAX_OPENINGEN = 60;

/** Van 30 cm tot 6 m, op de centimeter: 5,8 min 5,5 is voor een computer net geen 0,3, en dan bewaarde Je huis niets meer. */
const breedteOk = (van: number, tot: number): boolean => {
  const cm = Math.round((tot - van) * 100);
  return cm >= 30 && cm <= 600;
};

/** De deuren en ramen per etage; wat niet klopt, laat het bewaren mislukken; een etage die er niet meer is valt weg. */
export function leesOpeningen(x: unknown, etageOk: (id: string) => boolean): { openingen: Record<string, Opening[]> } | { fout: string } {
  if (!obj(x)) return { fout: 'openingen is een object per etage' };
  const uit: Record<string, Opening[]> = {};
  for (const [etage, lijst] of Object.entries(x)) {
    if (!etageOk(etage)) continue;
    if (!Array.isArray(lijst) || lijst.length > MAX_OPENINGEN) return { fout: `openingen ${etage}: een lijst van hooguit ${MAX_OPENINGEN}` };
    const gehad = new Set<string>();
    const e: Opening[] = [];
    for (const o of lijst) {
      if (!obj(o) || typeof o['id'] !== 'string' || !/^o\d{1,4}$/.test(o['id']) || gehad.has(o['id'])) return { fout: `openingen ${etage}: elk een eigen id (o1, o2, …)` };
      if (!OPENING_SOORTEN.includes(o['soort'] as OpeningSoort) || (o['as'] !== 'u' && o['as'] !== 'v')) return { fout: `openingen ${etage}: een ${OPENING_SOORTEN.join(', ')} op as u of v` };
      if (!getal(o['op'], -MAX_M, MAX_M) || !getal(o['van'], -MAX_M, MAX_M) || !getal(o['tot'], -MAX_M, MAX_M) || !breedteOk(o['van'] as number, o['tot'] as number)) return { fout: `openingen ${etage}: op, van en tot in meters, tussen 30 cm en 6 m breed` };
      gehad.add(o['id']);
      const eind = (w: unknown) => (w === 'van' || w === 'tot' ? w : undefined);
      const scharnier = eind(o['scharnier']);
      const schuift = eind(o['schuift']);
      const kant = o['kant'] === 1 || o['kant'] === -1 ? o['kant'] : undefined;
      e.push({ id: o['id'], soort: o['soort'] as OpeningSoort, as: o['as'], op: ruitje(o['op']), van: ruitje(o['van']), tot: ruitje(o['tot']), ...(scharnier ? { scharnier } : {}), ...(kant ? { kant } : {}), ...(schuift ? { schuift } : {}) });
    }
    if (e.length) uit[etage] = e;
  }
  return { openingen: uit };
}

/** De openingen van de hoek van het hoofdhuis naar die van het hele huis (`du`, `dv`), of terug. */
export function verschuifOpeningen(o: Readonly<Record<string, readonly Opening[]>>, du: number, dv: number): Record<string, Opening[]> {
  return Object.fromEntries(Object.entries(o).map(([e, lijst]) => [e, lijst.map((x) => (x.as === 'u' ? { ...x, op: ruitje(x.op + du), van: ruitje(x.van + dv), tot: ruitje(x.tot + dv) } : { ...x, op: ruitje(x.op + dv), van: ruitje(x.van + du), tot: ruitje(x.tot + du) }))]));
}

/** De soorten van een ruimte zonder kamer: wat de tekentafel aanbiedt, en wat een kamer kan zijn. */
export const EIGEN_SOORTEN = ['hal', 'toilet', 'overloop', 'trap', 'berging', 'badkamer', 'wasruimte', 'garage', 'kelder', 'keuken', 'bijkeuken'] as const;
export type EigenSoort = (typeof EIGEN_SOORTEN)[number];

/** De zonelijn van een kamer: waar zijn zones op elkaar aansluiten. */
export interface ZoneLijn {
  readonly as: As;
  readonly op: number;
}

/** Waar een apparaat staat: op welke etage, in meters. Weg: de tekening kiest een plek. */
export interface Plek {
  readonly etage: string;
  readonly u: number;
  readonly v: number;
}

/**
 * Wat een apparaat in de tekening is (stap 3): het icoon, en waar het staat
 * zolang het geen eigen plek heeft (een airco aan de achterwand, een lamp in
 * het midden). Een klimaatapparaat dat kan koelen is een airco, anders een
 * thermostaat.
 */
export type TekenSoort = 'airco' | 'thermostaat' | 'licht' | 'screen' | 'meter' | 'beweging' | 'camera' | 'rookmelder' | 'boiler' | 'jacuzzi' | 'witgoed' | 'radiator' | 'buitenunit' | 'laadpaal' | 'stekker' | 'opening';

/**
 * Een meter die beweging ziet, is in de tekening een bewegingsmelder (20
 * november 2026): de temperatuur die hij ook meet, is een bijfunctie in zijn
 * blad. Geen thermometer meer voor de melder in de hal.
 */
export function tekenSoort(a: { readonly soort: string; readonly witgoed?: true; readonly klimaat?: { readonly kanKoelen: boolean } | null; readonly warmte?: { readonly soort: string }; readonly radiatorknop?: unknown; readonly meting?: { readonly beweging?: unknown } | null }): TekenSoort {
  // Een radiatorknop is in de tekening een radiator met de knop eraan (besluit 333).
  if (a.radiatorknop) return 'radiator';
  if (a.soort === 'klimaat') return a.klimaat?.kanKoelen ? 'airco' : 'thermostaat';
  if (a.soort === 'meter' && a.meting?.beweging) return 'beweging';
  if (a.soort === 'licht' || a.soort === 'screen' || a.soort === 'meter' || a.soort === 'camera' || a.soort === 'rookmelder') return a.soort;
  // Een raam- of deursensor (besluit 394): een sensortje aan de wand.
  if (a.soort === 'opening') return 'opening';
  if (a.warmte?.soort === 'boiler' || a.warmte?.soort === 'jacuzzi') return a.warmte.soort;
  // De droger en ander witgoed: geen stekker, en geen klimaat.
  if (a.witgoed) return 'witgoed';
  return 'stekker';
}

/**
 * Eén apparaat, één bolletje: per bijfunctie het hoofd,
 * alleen als dat hoofd zelf in de tekening staat. Is de camera verborgen, dan
 * staat zijn schijnwerper weer los.
 */
export function bijfuncties(apparaten: readonly { readonly id: string; readonly hoortBij?: string | undefined }[]): Map<string, string> {
  const ids = new Set(apparaten.map((a) => a.id));
  const hoofden = new Set(apparaten.filter((a) => !a.hoortBij || !ids.has(a.hoortBij)).map((a) => a.id));
  return new Map(apparaten.filter((a) => a.hoortBij && hoofden.has(a.hoortBij)).map((a) => [a.id, a.hoortBij as string]));
}

/**
 * Wat de tekening van Je huis uit het huis haalt, zonder wat er nu gemeten wordt of aan staat (besluit 390): verandert
 * dit niet, dan geeft de tekening hetzelfde antwoord. Op de NAS verandert het huis om de paar tellen door een meting;
 * de tekening opnieuw uitrekenen kostte daar telkens een paar honderd milliseconden.
 */
export function tekenVingerafdruk(huis: HouseReport): string {
  const apparaat = (a: HouseDevice) => [
    a.id, a.naam, a.soort, a.hoortBij ?? null, a.actuatorId ?? null, a.radiatorknop ? 1 : 0, a.witgoed ? 1 : 0, a.warmte?.soort ?? null, a.leden ?? null,
    a.klimaat ? [a.klimaat.kanKoelen ? 1 : 0, a.klimaat.kanVerwarmen ? 1 : 0, a.klimaat.rol ?? null] : null,
    a.meting ? [a.meting.temperatuurC != null ? 1 : 0, a.meting.beweging ? 1 : 0] : null,
  ];
  // Op id: een lamp die aangaat, schuift in het huis naar voren; voor de tekening is dat geen verandering.
  const opId = <T extends { readonly id: string }>(l: readonly T[]): T[] => [...l].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const ruimte = (r: HouseRoom) => [r.id, r.naam, r.soort ?? null, r.buiten ?? null, r.zones.map((z) => [z.id, z.naam, z.soort ?? null]), r.bronnen ?? null, opId(r.apparaten).map(apparaat)];
  return JSON.stringify([
    huis.woning,
    huis.dakEtage,
    huis.opslag?.batterij?.naam ?? null,
    huis.etages.map((e) => [e.id, e.naam, e.ruimtes.map(ruimte)]),
    (huis.verborgenKamers ?? []).map(ruimte),
    opId(huis.zonderRuimte).map((a) => [a.id, a.naam, a.soort, a.voorstel, a.voorstelKamer, a.hoortBij ?? null, a.warmte?.soort ?? null]),
    opId(huis.verborgen).map((a) => [a.id, a.naam, a.soort]),
  ]);
}

/**
 * In welke zone een plek ligt: aan welke kant van de stippellijn (besluit
 * 308). De eerste zone ligt links of voor de lijn. Null zonder lijn, met meer
 * dan twee zones, of op een andere etage.
 */
export function zoneVanPlek(kamer: { readonly etage: string; readonly zones: readonly { readonly id: string }[]; readonly zoneLijn?: ZoneLijn }, plek: Plek): string | null {
  const lijn = kamer.zoneLijn;
  if (!lijn || kamer.zones.length !== 2 || plek.etage !== kamer.etage) return null;
  return kamer.zones[(lijn.as === 'u' ? plek.u : plek.v) < lijn.op ? 0 : 1]!.id;
}

/**
 * In welke zone een plek ligt, als de zones eigen vakken zijn (besluit 373,
 * stap 5): de zone van het vak `kamer~zone` waar de plek in valt. In het vak
 * van de kamer zelf: de eerste zone zonder eigen vak. Undefined als de
 * tekening er niets over zegt (geen zonevakken van deze kamer op die etage).
 */
export function zoneUitTekening(tekening: Readonly<Record<string, readonly TekenRuimte[]>> | undefined, kamer: { readonly id: string; readonly zones: readonly { readonly id: string }[] }, plek: Plek): string | null | undefined {
  const lijst = tekening?.[plek.etage] ?? [];
  const voor = `${kamer.id}${DEEL}`;
  const delen = lijst.filter((r) => r.kamer?.startsWith(voor));
  if (!delen.length) return undefined;
  const erin = (r: TekenRuimte) => r.vakken.some(([u, v, b, d]) => plek.u >= u && plek.u <= u + b && plek.v >= v && plek.v <= v + d);
  const hier = delen.find(erin);
  if (hier) {
    const z = hier.kamer!.slice(voor.length);
    return kamer.zones.some((x) => x.id === z) ? z : null;
  }
  const getekend = new Set(delen.map((r) => r.kamer!.slice(voor.length)));
  return lijst.some((r) => r.kamer === kamer.id && erin(r)) ? (kamer.zones.find((z) => !getekend.has(z.id))?.id ?? null) : undefined;
}

/** Een vak in tweeën langs een lijn: wat ervoor ligt (links of voor) en wat erna. Stukjes kleiner dan een ruitje vallen weg. */
function splitsVakken(vakken: readonly Vak[], lijn: ZoneLijn): [Vak[], Vak[]] {
  const voor: Vak[] = [];
  const na: Vak[] = [];
  for (const [u, v, b, d] of vakken) {
    const [van, maat] = lijn.as === 'u' ? [u, b] : [v, d];
    const a = Math.round(Math.min(maat, Math.max(0, lijn.op - van)) * 10) / 10;
    const rest = Math.round((maat - a) * 10) / 10;
    if (a >= 0.1) voor.push(lijn.as === 'u' ? [u, v, a, d] : [u, v, b, a]);
    if (rest >= 0.1) na.push(lijn.as === 'u' ? [ruitje(u + a), v, rest, d] : [u, ruitje(v + a), b, rest]);
  }
  return [voor, na];
}

/** Vakken min een rechthoek: wat links, rechts, voor en achter overblijft. Stukjes kleiner dan een ruitje vallen weg. */
export function vakkenMin(vakken: readonly Vak[], [mu, mv, mb, md]: Vak): Vak[] {
  const uit: Vak[] = [];
  const zet = (u: number, v: number, b: number, d: number) => {
    if (b >= 0.1 - 1e-9 && d >= 0.1 - 1e-9) uit.push([ruitje(u), ruitje(v), ruitje(b), ruitje(d)]);
  };
  for (const vak of vakken) {
    const [u, v, b, d] = vak;
    const [u0, v0, u1, v1] = [Math.max(u, mu), Math.max(v, mv), Math.min(u + b, mu + mb), Math.min(v + d, mv + md)];
    if (u1 - u0 < 0.05 || v1 - v0 < 0.05) {
      uit.push(vak);
      continue;
    }
    zet(u, v, u0 - u, d);
    zet(u1, v, u + b - u1, d);
    zet(u0, v, u1 - u0, v0 - v);
    zet(u0, v1, u1 - u0, v + d - v1);
  }
  return uit;
}
const vakOppervlak = (vakken: readonly Vak[]) => vakken.reduce((s, [, , b, d]) => s + b * d, 0);

/**
 * Oude tekeningen omzetten (besluit 373, stap 5), alleen bij het lezen; wat
 * de bewoner daarna bewaart, is de nieuwe vorm. Een kamer met een zonelijn
 * wordt twee vakken `kamer~zone`, met een open grens (stippellijn). Een vak
 * met een eigen naam die gelijk is aan een kamer uit Home Assistant zonder
 * vak, wordt die kamer (Keuken wordt de echte Keuken). `omgezet`: de kamers
 * waarvan de zonelijn wegvalt (nu vakken, of een lijn die niets splitst).
 */
export function tekeningOmzetten(
  tekening: Readonly<Record<string, readonly TekenRuimte[]>>,
  kamers: readonly { readonly id: string; readonly naam: string; readonly etage: string; readonly zones: readonly { readonly id: string; readonly naam: string }[]; readonly zoneLijn?: ZoneLijn }[],
  buiten: string,
): { tekening: Record<string, TekenRuimte[]>; omgezet: string[] } {
  const uit: Record<string, TekenRuimte[]> = Object.fromEntries(Object.entries(tekening).map(([e, lijst]) => [e, [...lijst]]));
  const omgezet: string[] = [];
  const vanKamer = (k: string | undefined) => k?.split(DEEL)[0];
  // Eerst de namen: een vak Keuken wordt de Keuken uit Home Assistant, als die nog geen vak heeft.
  const getekend = new Set(Object.values(uit).flatMap((lijst) => lijst.map((r) => vanKamer(r.kamer))));
  for (const [etage, lijst] of Object.entries(uit)) {
    if (etage === buiten) continue;
    for (let i = 0; i < lijst.length; i++) {
      const r = lijst[i]!;
      if (r.kamer || !r.naam) continue;
      const k = kamers.find((x) => x.etage === etage && !getekend.has(x.id) && x.naam.trim().toLowerCase() === r.naam!.trim().toLowerCase());
      if (!k) continue;
      getekend.add(k.id);
      lijst[i] = { kamer: k.id, ...(r.samen ? { samen: r.samen } : {}), vakken: r.vakken };
    }
  }
  // Dan de zonelijnen. Twee zones met dezelfde naam (een Keuken in de Keuken) zijn geen twee plekken: de lijn valt weg.
  for (const k of kamers) {
    const lijst = uit[k.etage];
    if (!k.zoneLijn || k.zones.length !== 2 || k.etage === buiten || !lijst) continue;
    if (lijst.some((r) => r.kamer?.startsWith(`${k.id}${DEEL}`))) continue;
    const i = lijst.findIndex((r) => r.kamer === k.id);
    if (i < 0) continue;
    const r = lijst[i]!;
    const [voor, na] = splitsVakken(r.vakken, k.zoneLijn);
    omgezet.push(k.id);
    if (!voor.length || !na.length || new Set(k.zones.map((z) => z.naam.trim().toLowerCase())).size < 2) continue;
    const samen = r.samen ?? Math.max(0, ...lijst.map((x) => x.samen ?? 0)) + 1;
    lijst.splice(i, 1, { kamer: `${k.id}${DEEL}${k.zones[0]!.id}`, samen, vakken: voor }, { kamer: `${k.id}${DEEL}${k.zones[1]!.id}`, samen, vakken: na });
  }
  // Een ruimte met een naam of kamer die helemaal onder latere vakken ligt (een garage die bij Vorm over een uitbouw van
  // de kaart getekend werd, 0.281.1), was nergens te zien: hij komt bovenop.
  for (const [etage, lijst] of Object.entries(uit)) {
    if (etage === buiten) continue;
    for (let i = lijst.length - 2; i >= 0; i--) {
      const r = lijst[i]!;
      if (!r.kamer && !r.naam) continue;
      let zichtbaar: Vak[] = [...r.vakken];
      for (const x of lijst.slice(i + 1)) for (const vak of x.vakken) zichtbaar = vakkenMin(zichtbaar, vak);
      if (vakOppervlak(r.vakken) > 0 && vakOppervlak(zichtbaar) < 0.05 * vakOppervlak(r.vakken)) lijst.push(...lijst.splice(i, 1));
    }
  }
  return { tekening: uit, omgezet };
}

const MAX_RUIMTES = 80;
const MAX_VAKKEN = 400;
/** Verder dan dit van de hoek van het hoofdhuis tekent niemand een huis. */
const MAX_M = 120;

/** Op 10 cm: de maat van een ruitje. Zonder min-nul. */
const ruitje = (n: number) => Math.round(n * 10) / 10 + 0;
const getal = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x);

function naamVan(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  return t.length >= 1 && t.length <= 30 ? t : null;
}

function leesVak(x: unknown): Vak | null {
  if (!Array.isArray(x) || x.length !== 4) return null;
  const [u, v, b, d] = x as unknown[];
  if (!getal(u, -MAX_M, MAX_M) || !getal(v, -MAX_M, MAX_M) || !getal(b, 0.05, MAX_M) || !getal(d, 0.05, MAX_M)) return null;
  return [ruitje(u), ruitje(v), ruitje(b), ruitje(d)];
}

/**
 * De ruimtes van één etage. `kamerOp(kamer)` zegt of die kamer op deze etage
 * staat; anders valt de kamer weg en blijft het vak. Staat een kamer twee keer
 * op de etage, dan houdt de eerste hem.
 */
export function leesEtage(x: unknown, kamerOp: (kamer: string) => boolean): { ruimtes: TekenRuimte[] } | { fout: string } {
  if (!Array.isArray(x) || x.length > MAX_RUIMTES) return { fout: `een etage is een lijst van hooguit ${MAX_RUIMTES} ruimtes` };
  const uit: TekenRuimte[] = [];
  const gehad = new Set<string>();
  let n = 0;
  for (const r of x) {
    if (!obj(r) || !Array.isArray(r['vakken']) || r['vakken'].length === 0) return { fout: 'een ruimte heeft een lijst vakken' };
    n += r['vakken'].length;
    if (n > MAX_VAKKEN) return { fout: `hooguit ${MAX_VAKKEN} vakken per etage` };
    const vakken: Vak[] = [];
    for (const v of r['vakken']) {
      const vak = leesVak(v);
      if (!vak) return { fout: `een vak is [u, v, breed, diep] in meters, tot ${MAX_M} meter` };
      vakken.push(vak);
    }
    const samen = Number.isInteger(r['samen']) && (r['samen'] as number) >= 1 && (r['samen'] as number) <= MAX_RUIMTES ? { samen: r['samen'] as number } : {};
    const kamer = typeof r['kamer'] === 'string' && kamerOp(r['kamer']) && !gehad.has(r['kamer']) ? r['kamer'] : null;
    if (kamer) {
      gehad.add(kamer);
      uit.push({ kamer, ...samen, vakken });
      continue;
    }
    const naam = naamVan(r['naam']);
    const soort = EIGEN_SOORTEN.includes(r['soort'] as EigenSoort) ? (r['soort'] as EigenSoort) : null;
    // Een trap houdt zijn richting.
    const omhoog = soort === 'trap' && TRAP_RICHTINGEN.includes(r['omhoog'] as TrapRichting) ? (r['omhoog'] as TrapRichting) : null;
    // En wat eronder zit: een trapkast, een meterkast of een kamer.
    const onder = soort === 'trap' && typeof r['onder'] === 'string' && /^[\w~-]{1,80}$/.test(r['onder']) ? r['onder'] : null;
    uit.push({ ...(naam ? { naam, ...(soort ? { soort } : {}), ...(omhoog ? { omhoog } : {}), ...(onder ? { onder } : {}) } : {}), ...samen, vakken });
  }
  return { ruimtes: uit };
}

/**
 * De tekening van alle etages. `etageOk` zegt of een etage binnen bestaat;
 * een etage die er niet meer is, valt weg (net als een kamer).
 */
export function leesTekening(x: unknown, etageOk: (id: string) => boolean, kamerOp: (etage: string, kamer: string) => boolean): { tekening: Record<string, TekenRuimte[]> } | { fout: string } {
  if (!obj(x)) return { fout: 'plattegrond is een object per etage' };
  const uit: Record<string, TekenRuimte[]> = {};
  for (const [etage, lijst] of Object.entries(x)) {
    if (!etageOk(etage)) continue;
    const e = leesEtage(lijst, (k) => kamerOp(etage, k));
    if ('fout' in e) return { fout: `plattegrond ${etage}: ${e.fout}` };
    if (e.ruimtes.length) uit[etage] = e.ruimtes;
  }
  return { tekening: uit };
}

/** De zonelijn van een kamer met minstens twee zones; wat niet klopt, valt weg. */
export function leesZoneLijn(x: unknown, zones: number): ZoneLijn | null {
  if (zones < 2 || !obj(x) || (x['as'] !== 'u' && x['as'] !== 'v') || !getal(x['op'], -MAX_M, MAX_M)) return null;
  return { as: x['as'], op: ruitje(x['op']) };
}

/** De plek van een apparaat; op een etage die er niet meer is valt hij weg (null). */
export function leesPlek(x: unknown, etageOk: (id: string) => boolean): Plek | null | { fout: string } {
  if (x == null) return null;
  if (!obj(x) || typeof x['etage'] !== 'string' || !getal(x['u'], -MAX_M, MAX_M) || !getal(x['v'], -MAX_M, MAX_M)) return { fout: 'een plek is een etage met u en v in meters' };
  if (!etageOk(x['etage'])) return null;
  return { etage: x['etage'], u: Math.round(x['u'] * 100) / 100 + 0, v: Math.round(x['v'] * 100) / 100 + 0 };
}

/* ------------------------------------------------------------------ de vorm om op te tekenen */

/** Wat een blok kan zijn: het hoofdhuis, wat ertegenaan staat, en wat de bewoner op de kaart aanwees (ook los in de tuin). */
export const BLOK_SOORTEN = ['hoofdhuis', 'uitbouw', 'garage', 'carport', 'tuinhuis', 'anders'] as const;
export type BlokSoort = (typeof BLOK_SOORTEN)[number];
/** Wat je bij Je huis › Vorm op de kaart kunt aanwijzen (0.185.0), net als bij Daken en panelen. */
export const ERBIJ_SOORTEN = ['uitbouw', 'garage', 'carport', 'tuinhuis', 'anders'] as const;
export type ErbijSoort = (typeof ERBIJ_SOORTEN)[number];
/** Wat een gebouw kan worden bij Een andere soort (besluit 371): ook een serre, een uitbouw van glas. */
export const SOORT_KEUZES = [...ERBIJ_SOORTEN, 'serre'] as const;
export type SoortKeuze = (typeof SOORT_KEUZES)[number];

/** Een gebouw van de kaart dat er nog niet bij hoort: grijs om het huis, om aan te tikken. `i` is zijn plek in de omgeving zoals Daken die tekent. */
export interface OmgevingVorm {
  readonly i: number;
  readonly punten: readonly (readonly [number, number])[];
}

/** Een gebouw als rechthoek in de assen van het hoofdhuis, in meters vanaf de linker voorhoek van het hele huis. */
export interface Blok {
  readonly id: string;
  readonly soort: BlokSoort;
  readonly u: number;
  readonly v: number;
  readonly b: number;
  readonly d: number;
  /**
   * Het dak (stap 5, het huis in 3D): de vorm, en of de nok langs u (`x`, langs
   * de voorgevel) of langs v (`y`, naar achter) loopt. Bij een lessenaar loopt
   * de bovenkant zo.
   */
  readonly dak?: Dakvorm;
  readonly nokLangs?: 'x' | 'y';
  /** Hoeveel panelen erop liggen (besluit 373), voor de vraag bij Weghalen. Weg: geen. */
  readonly panelen?: number;
  /**
   * Hoe hoog: de nok, en de goot aan de lage kant van de dwarsas (`goot0`: voor
   * of links) en de hoge kant (`goot1`: achter of rechts), en waar de nok ligt,
   * gemeten vanaf kant 0. Weg: de nok in het midden, de goot van het huis.
   */
  readonly nok?: number;
  readonly goot0?: number;
  readonly goot1?: number;
  readonly nokVan0?: number;
  /**
   * Dakkapellen (Ricardo: "er is een dakkapel op de kaart"):
   * per stuk de kant van het dak (0: voor of links, 1: achter of rechts) en
   * hoe breed hij is. Uit 3D BAG: een klein, bijna plat dakvlak dat dezelfde
   * kant op kijkt als een schuine kant van het dak.
   */
  readonly dakkapellen?: readonly Dakkapel[];
  /** Van wie de dakkapellen zijn (stap 4 punt 3): de bewoner, of 3D BAG; met `kapelVraag` vraagt Je huis of die van de kaart klopt. */
  readonly kapelBron?: 'bewoner' | 'kaart';
  readonly kapelVraag?: boolean;
  /** Een afdak voor of achter het hoofdhuis (ronde 2), uit de dakdelen van 3D BAG; alleen bij het hoofdhuis. */
  readonly afdak?: Afdak;
  /** Het overstek (besluit 400): per kant hoeveel korter het dak is dan de kaart, en hoeveel de bewoner zei dat er uitsteekt. */
  readonly dakRand?: Readonly<Partial<Record<Kant4, number>>>;
  readonly overstek?: Readonly<Partial<Record<Kant4, number>>>;
  /** Op maat getrokken (ronde 2): de maat zoals de kaart hem zag, langs de assen van het huis. */
  readonly kaartMaat?: { readonly b: number; readonly d: number };
  /** Een uitbouw van glas (besluit 371). */
  readonly serre?: true;
  /** Zo hoog als het huis, met hetzelfde dak dwars (dak en nok volgen het hoofdhuis). */
  readonly vleugel?: true;
  /** Een hoekje van een ander deel (zie `Gebouw.bij`): samen één ruimte. */
  readonly bij?: string;
  /** Waar een garage, tuinhuis of carport bij hoort, als de bewoner het koos (zie `Gebouw.hoort`). */
  readonly hoort?: 'binnen' | 'buiten';
  /**
   * Een laag deel van het pand zoals de kaart het gaf (besluit 374): lager dan het huis, maar wat het is weet de
   * kaart niet. Je huis noemt het Laag deel en vraagt het de bewoner; zodra die het noemt of op maat trekt, is het weg.
   */
  readonly laag?: true;
  /**
   * Een garage, schuur of carport die alleen de kaart zo noemde (besluit 375): wat het is, kiest de bewoner nog. Je
   * huis zet er geen naam bij, en vraagt het bij Erf of bij Etages en kamers.
   */
  readonly kies?: true;
}

/**
 * Een afdak (ronde 2, 20 november 2026, het afdak van Ricardo): een lager
 * dakdeel over (bijna) de hele breedte van het hoofdhuis, voor of achter, op
 * de begane grond. `diep` vanaf de gevel in meters, `laag` en `hoog` de
 * hoogte aan de buitenkant en tegen het huis; `plat` als het niet schuin ligt.
 */
export interface Afdak {
  readonly kant: 'voor' | 'achter';
  readonly diep: number;
  readonly laag: number;
  readonly hoog: number;
  readonly plat: boolean;
  /** Een uitbouw (dicht, met muren), als de bewoner dat koos; anders een afdak. */
  readonly uitbouw?: true;
  /** Wat de kaart zag, als de bewoner de diepte aanpaste. */
  readonly kaartDiep?: number;
}

/**
 * Het afdak uit de dakvlakken van 3D BAG: een vlak dat 0,4 tot 3,5 m diep
 * tegen de voor- of achtergevel ligt, minstens 60% van de breedte, en lager dan
 * de goot aan die kant. Meer stukken aan dezelfde kant tellen samen. `b` is het
 * hoofdhuis op nul, `kader` zijn assen op de kaart. Null: geen afdak.
 */
export function afdakUitKaart(b: Blok, vlakken: readonly KaartDakvlak[], kader: Kader): Afdak | null {
  const kanten: Record<'voor' | 'achter', { v0: number; v1: number; laag: number; hoog: number; plat: boolean }[]> = { voor: [], achter: [] };
  for (const x of vlakken) {
    if (!x.vorm || x.vorm.length < 3 || !x.hoog) continue;
    const pp = x.vorm.map((p) => uitKaart(kader, p));
    const [us, vs] = [pp.map((p) => p[0]), pp.map((p) => p[1])];
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const um = (u0 + u1) / 2;
    if (um < b.u || um > b.u + b.b || u1 - u0 < 0.6 * b.b || v1 - v0 < 0.4 || v1 - v0 > 3.5) continue;
    const voor = v0 < b.v + 0.5 && v1 < b.v + b.d / 2;
    const achter = v1 > b.v + b.d - 0.5 && v0 > b.v + b.d / 2;
    if (!voor && !achter) continue;
    // Lager dan de goot aan die kant: anders is het het dak van het huis zelf.
    const langs = b.nokLangs !== 'y';
    const goot = langs ? (voor ? b.goot0 : b.goot1) : Math.min(b.goot0 ?? 99, b.goot1 ?? 99);
    if (goot == null || x.hoog[1] > goot - 0.8) continue;
    kanten[voor ? 'voor' : 'achter'].push({ v0, v1, laag: x.hoog[0], hoog: x.hoog[1], plat: x.tiltDeg < 5 });
  }
  const kant = kanten.voor.length ? 'voor' : kanten.achter.length ? 'achter' : null;
  if (!kant) return null;
  const delen = kanten[kant];
  const diep = kant === 'voor' ? Math.max(...delen.map((x) => x.v1)) - b.v : b.v + b.d - Math.min(...delen.map((x) => x.v0));
  return { kant, diep: m1(Math.min(3.5, Math.max(0.4, diep))), laag: m1(Math.min(...delen.map((x) => x.laag))), hoog: m1(Math.max(...delen.map((x) => x.hoog))), plat: delen.every((x) => x.plat) };
}

export interface TekenVorm {
  /** De rechthoek om het hele huis. */
  readonly maat: { readonly breed: number; readonly diep: number };
  readonly blokken: readonly Blok[];
  /** Waar de linker voorhoek van het hoofdhuis ligt, in de maat: de tekening wordt daarvandaan bewaard. */
  readonly nul: { readonly u: number; readonly v: number };
  /** Waar de vorm vandaan komt: de gebouwen van Daken en panelen, of een rechthoek uit het woningtype. */
  readonly bron: 'gebouwen' | 'woning';
  /** De richting van u op de kaart (0 is het noorden); null zonder gebouwen. */
  readonly uDeg: number | null;
  /** De gebouwen van de kaart eromheen die er nog niet bij horen, in dezelfde assen als de blokken. */
  readonly omgeving: readonly OmgevingVorm[];
  /** Van de kaart naar de assen van het hoofdhuis (zijn linker voorhoek is nul); null zonder kaart. */
  readonly kader?: Kader | null;
}

/** De maat van een basishuis per woningtype, breed langs de straat bij diep: gangbare maten, geschat. */
export const WONING_MAAT: Readonly<Record<string, readonly [number, number]>> = {
  vrijstaand: [10, 9],
  tweekap: [7, 9],
  hoek: [6, 9],
  rij: [5.4, 9],
  appartement: [8, 10],
};

const RAD = Math.PI / 180;
const richting = (deg: number): Xy => [Math.sin(deg * RAD), Math.cos(deg * RAD)];

/** De assen van een gebouw op de kaart: de linker voorhoek, de richting van u en v, en de maat. */
export interface Kader {
  readonly oorsprong: Xy;
  readonly uAs: Xy;
  readonly vAs: Xy;
  readonly breed: number;
  readonly diep: number;
}

/**
 * De assen van een gebouw, op de rechthoek om zijn omtrek (uit de branch
 * je-huis, besluit 288). De voorgevel kijkt naar `voorgevelDeg` (0 is het
 * noorden); wie op straat naar het huis kijkt, kijkt de andere kant op, en u
 * loopt dan naar rechts. Zonder voorgevel: het zuiden.
 */
export function kaderVan(g: Pick<Gebouw, 'omtrek' | 'bron'>, voorgevelDeg: number | null): Kader {
  const r = rechthoekOm(g.omtrek, maatAs(g));
  const kijk = ((voorgevelDeg ?? 180) + 180) % 360;
  const rechts = (kijk + 90) % 360;
  const verschil = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  const kandidaten = [r.asDeg, r.asDeg + 90, r.asDeg + 180, r.asDeg + 270];
  const uDeg = kandidaten.reduce((best, a) => (verschil(a, rechts) < verschil(best, rechts) ? a : best));
  const langs = (((uDeg - r.asDeg) % 180) + 180) % 180 < 1;
  const breed = langs ? r.lengte : r.breedte;
  const diep = langs ? r.breedte : r.lengte;
  const uAs = richting(uDeg);
  const vAs = richting(uDeg - 90);
  const oorsprong: Xy = [r.midden[0] - (uAs[0] * breed) / 2 - (vAs[0] * diep) / 2, r.midden[1] - (uAs[1] * breed) / 2 - (vAs[1] * diep) / 2];
  return { oorsprong, uAs, vAs, breed, diep };
}

/** Een punt op de kaart in de assen van een gebouw. */
export function uitKaart(k: Kader, p: Xy): [number, number] {
  const dx = p[0] - k.oorsprong[0];
  const dy = p[1] - k.oorsprong[1];
  return [dx * k.uAs[0] + dy * k.uAs[1], dx * k.vAs[0] + dy * k.vAs[1]];
}

/** Een rechthoek in de assen van een gebouw, als omtrek op de kaart. */
function opKaart(k: Kader, u0: number, v0: number, u1: number, v1: number): Xy[] {
  const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
  const P = (u: number, v: number): Xy => [r2(k.oorsprong[0] + u * k.uAs[0] + v * k.vAs[0]), r2(k.oorsprong[1] + u * k.uAs[1] + v * k.vAs[1])];
  return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
}

/** Hoe ver twee rechthoeken van elkaar liggen, in meters; 0 als ze raken of overlappen. */
const afstand = (a: { u: number; v: number; b: number; d: number }, b: { u: number; v: number; b: number; d: number }) =>
  Math.hypot(Math.max(0, a.u - (b.u + b.b), b.u - (a.u + a.b)), Math.max(0, a.v - (b.v + b.d), b.v - (a.v + a.d)));

/**
 * De vorm om op te tekenen (besluit 308): het hoofdhuis uit Daken en panelen,
 * met een uitbouw of garage die ertegenaan staat (hooguit een meter ertussen),
 * elk als rechthoek in de assen van het hoofdhuis. Een gebouw dat schuin staat
 * wordt de rechthoek eromheen (nog niet in de schets). Een carport, tuinhuis
 * of rek staat buiten en telt niet mee. Is het hoofdhuis zelf nog een
 * schatting, dan een rechthoek uit het woningtype.
 */
export function tekenVorm(gebouwen: readonly Gebouw[], voorgevelDeg: number | null, woning: string | null | undefined, omgeving: readonly (readonly Xy[])[] = []): TekenVorm {
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (!hoofd || hoofd.bron === 'schatting' || hoofd.omtrek.length < 3) {
    const [b, d] = WONING_MAAT[woning ?? 'vrijstaand'] ?? WONING_MAAT['vrijstaand']!;
    return { maat: { breed: b, diep: d }, blokken: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b, d, dak: 'zadel', nokLangs: 'x' }], nul: { u: 0, v: 0 }, bron: 'woning', uDeg: null, omgeving: [] };
  }
  const k = kaderVan(hoofd, voorgevelDeg);
  const uDeg = ((Math.atan2(k.uAs[0], k.uAs[1]) / RAD) % 360 + 360) % 360;
  // Langs de voorgevel of naar achter: bij een zadel- of schilddak de nok, bij een lessenaar de bovenkant (haaks op waar hij naartoe kijkt).
  const verschil = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  const langs = (g: Gebouw): 'x' | 'y' => {
    const r = g.dakvorm === 'lessenaar' ? g.nokDeg + 90 : g.nokDeg;
    return Math.min(verschil(r, uDeg), verschil(r, uDeg + 180)) <= 45 ? 'x' : 'y';
  };
  const ruw: { id: string; soort: BlokSoort; u: number; v: number; b: number; d: number; dak: Dakvorm; nokLangs: 'x' | 'y'; kaartMaat?: { b: number; d: number }; serre?: true; vleugel?: true; bij?: string; hoort?: 'binnen' | 'buiten'; laag?: true; kies?: true }[] = [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: k.breed, d: k.diep, dak: hoofd.dakvorm, nokLangs: langs(hoofd) }];
  for (const g of gebouwen) {
    // Een uitbouw of garage, en sinds 0.185.0 alles wat de bewoner op de kaart aanwees: ook een carport of tuinhuis los in de tuin.
    if (g === hoofd || !(ERBIJ_SOORTEN as readonly string[]).includes(g.soort) || g.omtrek.length < 3) continue;
    if (g.soort !== 'uitbouw' && g.soort !== 'garage' && g.bron === 'schatting') continue;
    const punten = g.omtrek.map((p) => uitKaart(k, p));
    const u0 = Math.min(...punten.map((p) => p[0]));
    const v0 = Math.min(...punten.map((p) => p[1]));
    // Op maat getrokken (ronde 2): de maat van de kaart gaat mee, voor de min en plus en Maat van de kaart.
    const km = g.kaartOmtrek?.map((p) => uitKaart(k, p));
    const kaartMaat = km ? { b: ruitje(Math.max(...km.map((p) => p[0])) - Math.min(...km.map((p) => p[0]))), d: ruitje(Math.max(...km.map((p) => p[1])) - Math.min(...km.map((p) => p[1]))) } : undefined;
    const blok = { id: g.id === 'hoofd' ? `${g.id}-2` : g.id, soort: g.soort as BlokSoort, u: u0, v: v0, b: Math.max(...punten.map((p) => p[0])) - u0, d: Math.max(...punten.map((p) => p[1])) - v0, ...(g.vleugel ? vleugelDak(hoofd.dakvorm, langs(hoofd)) : { dak: g.dakvorm, nokLangs: langs(g) }), ...(kaartMaat ? { kaartMaat } : {}), ...(g.serre ? { serre: true as const } : {}), ...(g.vleugel ? { vleugel: true as const } : {}), ...(g.bij ? { bij: g.bij } : {}), ...(g.hoort ? { hoort: g.hoort } : {}), ...(LAAG_ID.test(g.id) && g.soort === 'uitbouw' && !g.serre ? { laag: true as const } : {}), ...(g.bron === 'kaart' && (HOORT_SOORTEN as readonly string[]).includes(g.soort) ? { kies: true as const } : {}) };
    if (blok.b < 1 || blok.d < 1) continue;
    // Een geschat blok alleen tegen het huis; wat van de kaart komt of de bewoner neerzette tot 30 meter verderop.
    if (afstand(blok, ruw[0]!) > (g.bron === 'schatting' ? 1 : 30)) continue;
    ruw.push(blok);
  }
  // Alles op ruitjes, met de linker voorhoek van het hele huis op nul.
  const u0 = Math.min(...ruw.map((r) => r.u));
  const v0 = Math.min(...ruw.map((r) => r.v));
  const blokken = ruw.map((r) => ({ id: r.id, soort: r.soort, u: ruitje(r.u - u0), v: ruitje(r.v - v0), b: ruitje(r.b), d: ruitje(r.d), dak: r.dak, nokLangs: r.nokLangs, ...(r.kaartMaat ? { kaartMaat: r.kaartMaat } : {}), ...(r.serre ? { serre: r.serre } : {}), ...(r.vleugel ? { vleugel: r.vleugel } : {}), ...(r.bij ? { bij: r.bij } : {}), ...(r.hoort ? { hoort: r.hoort } : {}), ...(r.laag ? { laag: r.laag } : {}), ...(r.kies ? { kies: r.kies } : {}) }));
  // De gebouwen eromheen in dezelfde assen, met hun plek in de lijst (die gaat mee als je er een aanwijst).
  const om = omgeving.flatMap((o, i) => (o.length < 3 ? [] : [{ i, punten: o.map((p) => uitKaart(k, p)).map(([u, v]) => [ruitje(u - u0), ruitje(v - v0)] as const) }]));
  return {
    maat: { breed: Math.max(...blokken.map((r) => ruitje(r.u + r.b))), diep: Math.max(...blokken.map((r) => ruitje(r.v + r.d))) },
    blokken,
    nul: { u: ruitje(-u0), v: ruitje(-v0) },
    bron: 'gebouwen',
    uDeg,
    omgeving: om,
    kader: k,
  };
}

/** De tekening van de hoek van het hoofdhuis naar die van het hele huis (`teken`), of terug (`bewaar`). */
export function verschuif(t: Readonly<Record<string, readonly TekenRuimte[]>>, du: number, dv: number): Record<string, TekenRuimte[]> {
  return Object.fromEntries(Object.entries(t).map(([e, lijst]) => [e, lijst.map((r) => ({ ...r, vakken: r.vakken.map(([u, v, b, d]) => [ruitje(u + du), ruitje(v + dv), b, d] as const) }))]));
}

/* ------------------------------------------------------------------ de bronnen bij Vorm (stap 4) */

/**
 * Waar de buitenkant vandaan komt, zoals bij Daken en panelen (besluit 261):
 * de 3D-kaart van Nederland, OpenStreetMap, of zonder kaart (`zelf`: een
 * rechthoek uit het woningtype, of wat de bewoner bij Daken zelf tekende).
 */
export type VormBron = 'bag3d' | 'osm' | 'zelf';
export const VORM_BRONNEN: readonly VormBron[] = ['bag3d', 'osm', 'zelf'];

/** Wat een kaart over het huis zei, zoals `kaartBronnen` het geeft. */
export interface KaartHuis {
  readonly stand: string;
  readonly hoofdhuis?: readonly (readonly [number, number])[];
  readonly omgeving?: readonly (readonly (readonly [number, number])[])[];
  readonly dak?: { readonly dakvorm: Dakvorm; readonly nokDeg: number; readonly vlakken: readonly KaartDakvlak[] };
  readonly hoogte?: { readonly goot: number | null; readonly nok: number | null; readonly lagen: number | null };
  /** Uit OpenStreetMap (ronde 2 versie 2): wat het gebouw zelf zegt, voor een huis zonder 3D-kaart; en de straten erbij. */
  readonly labels?: { readonly lagen: number | null; readonly nok: number | null; readonly goot: number | null; readonly dak: Dakvorm | null };
  readonly straten?: readonly { readonly richtingDeg: number; readonly afstand: number; readonly adres: boolean }[];
  /** Welke muren tegen een ander huis staan (besluit 362). */
  readonly woonmuren?: Woonmuren;
}

/** Een laag deel van het pand dat bij het kiezen van de kaart vanzelf meekwam. */
const LAAG_ID = /^laag-\d{1,2}$/;
/** Alles wat bij het kiezen van de kaart vanzelf meekwam: de lage delen, en een schuurtje op het erf. */
const VANZELF_ID = /^(?:laag|schuur)-\d{1,2}$/;

/**
 * Een strook naast het huis die achter het huis doorloopt, met daarnaast een
 * laag deel dat even ver naar achter komt: de strook stopt bij de achtergevel,
 * en het deel erachter wordt zo breed als beide samen (schets
 * `Wand-Huis-Woning #hoogte`). Anders blijft alles zoals het is.
 */
function naastEnAchter(k: Kader, rest: readonly (readonly Xy[])[]): Xy[][] {
  const delen = rest.map((o) => {
    const pp = o.map((p) => uitKaart(k, p));
    const [us, vs] = [pp.map((p) => p[0]), pp.map((p) => p[1])];
    return { o: o.map((p) => [p[0], p[1]] as Xy), u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), anders: false };
  });
  for (const a of delen) {
    const naast = a.u1 <= 0.5 || a.u0 >= k.breed - 0.5;
    if (!naast || k.diep - a.v0 < 4.5 || a.v1 < k.diep + 0.5) continue;
    const achter = delen.find((b) => b !== a && b.v0 >= k.diep - 0.5 && Math.abs(b.v1 - a.v1) <= 0.6 && Math.min(Math.abs(b.u1 - a.u0), Math.abs(b.u0 - a.u1)) <= 0.5);
    if (!achter) continue;
    Object.assign(achter, { u0: Math.min(achter.u0, a.u0), u1: Math.max(achter.u1, a.u1), anders: true });
    Object.assign(a, { v1: k.diep, anders: true });
  }
  return delen.map((x) => (x.anders ? opKaart(k, x.u0, x.v0, x.u1, x.v1) : x.o));
}

/**
 * Het dak van een laag deel uit de dakvlakken die erboven liggen: een garage met twee schuine vlakken heeft een zadeldak.
 * Weet de kaart er te weinig van, dan blijft het plat.
 */
function dakVanDeel(omtrek: readonly Xy[], vlakken: readonly KaartDakvlak[]): Pick<Gebouw, 'dakvorm' | 'nokDeg' | 'dakBron'> {
  const erop = vlakken.filter((v) => v.vorm && v.vorm.length >= 3 && binnenOmtrek(middenVan(v.vorm), omtrek));
  const dak = erop.reduce((n, v) => n + v.m2, 0) >= 0.5 * oppervlak(omtrek) ? dakUitVlakken(erop) : null;
  return dak && dak.dakvorm !== 'plat' ? { dakvorm: dak.dakvorm, nokDeg: dak.nokDeg, dakBron: 'kaart' } : { dakvorm: 'plat', nokDeg: 0 };
}

/**
 * De lage delen van het pand als eigen gebouwen (besluit 362). Wat ze zijn, weet
 * de kaart niet (besluit 375): elk deel is een laag deel, en de bewoner noemt het
 * bij Etages en kamers, ook een garage.
 */
function lageDelen(huis: Gebouw, rest: readonly (readonly Xy[])[], voor: number | null, kaart: 'osm' | 'bag3d', bezet: ReadonlySet<string> = new Set(), oud: readonly string[] = [], vlakken: readonly KaartDakvlak[] = []): Gebouw[] {
  const k = voor == null ? null : kaderVan(huis, voor);
  // Elk deel houdt zijn naam als dat kan, en krijgt nooit de naam van een ander gebouw (een garage die de bewoner op maat trok, heet nog laag-1).
  const genomen = new Set(bezet);
  const naam = (i: number) => {
    const eigen = oud[i];
    if (eigen && !genomen.has(eigen)) return eigen;
    let n = 1;
    while (genomen.has(`laag-${n}`)) n++;
    return `laag-${n}`;
  };
  return (k ? naastEnAchter(k, rest) : rest).map((o, i) => {
    const id = naam(i);
    genomen.add(id);
    return { id, soort: 'uitbouw', bron: 'kaart', kaart, omtrek: o.map((p) => [p[0], p[1]] as Xy), ...dakVanDeel(o, vlakken) };
  });
}

/** Een schuurtje op de kaart is zo groot, in m²; vanaf 40 m² telt een gebouw als woning. */
const SCHUUR_M2 = [4, 30] as const;

/**
 * De schuurtjes van de kaart die op het eigen erf staan (schets
 * `Wand-Huis-Woning #tuin`): alleen met een recht perceel, en met het midden
 * erbinnen. De kaart toont anders alleen wat binnen 12 m van het huis staat,
 * en een schuurtje staat vaak achterin. Een schuurtje dat een beetje schuin
 * staat, wordt recht getekend met zijn eigen maat, binnen de erfgrens. Wat de
 * bewoner weghaalde of al heeft, komt er niet bij.
 */
export function metSchuurtjes(d: Daken): Daken {
  const gebouwen = d.gebouwen ?? [];
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  const k = assenVan(d);
  if (hoofd?.bron !== 'kaart' || !k || !d.perceel || !d.omgeving?.length) return d;
  const erf = bronVorm(d, voorkantVan(d), null, 1).kadasterErf;
  if (!erf) return d;
  const heeft = (o: readonly Xy[]) => gebouwen.some((g) => [g.omtrek, g.kaartOmtrek ?? []].some((x) => x.length > 2 && (binnenOmtrek(middenVan(o), x) || binnenOmtrek(middenVan(x), o))));
  const kaart = d.omgeving.filter((o) => {
    const m2 = oppervlak(o);
    return m2 >= SCHUUR_M2[0] && m2 <= SCHUUR_M2[1] && binnenOmtrek(middenVan(o), d.perceel!) && !isWeg(d, o) && !heeft(o);
  }).slice(0, 3);
  if (!kaart.length) return d;
  const uDeg = Math.atan2(k.uAs[0], k.uAs[1]) / RAD;
  const klem = (x: number, van: number, tot: number) => Math.max(van, Math.min(tot, x));
  const gehad = new Set(gebouwen.map((g) => g.id));
  const nieuw = kaart.map((o): Gebouw => {
    const r = rechthoekOm(o);
    const af = (((r.asDeg - uDeg) % 180) + 180) % 180;
    const [b, diep] = Math.min(af, 180 - af) <= 45 ? [r.lengte, r.breedte] : [r.breedte, r.lengte];
    const [mu, mv] = uitKaart(k, r.midden);
    const u0 = klem(mu - b / 2, erf.u, Math.max(erf.u, erf.u + erf.b - b));
    const v0 = klem(mv - diep / 2, erf.v, Math.max(erf.v, erf.v + erf.d - diep));
    let n = 1;
    while (gehad.has(`schuur-${n}`)) n++;
    gehad.add(`schuur-${n}`);
    return { id: `schuur-${n}`, soort: 'tuinhuis', bron: 'kaart', ...(hoofd.kaart ? { kaart: hoofd.kaart } : {}), omtrek: opKaart(k, u0, v0, u0 + b, v0 + diep), dakvorm: 'zadel', nokDeg: 0 };
  });
  return { ...d, gebouwen: [...gebouwen, ...nieuw], omgeving: d.omgeving.filter((o) => !kaart.includes(o)) };
}

/**
 * Na een andere voorkant: wat naast het huis staat is nu een garage of juist
 * niet, en een schuurtje op het erf komt erbij. Koos de bewoner zelf het dak
 * van een laag deel, dan blijven de lage delen zoals ze zijn.
 */
export function naVoorkant(d: Daken): Daken {
  const gebouwen = d.gebouwen ?? [];
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (hoofd?.bron !== 'kaart') return d;
  // Een hoekje bij een laag deel blijft wat het is: het hoort bij dat deel.
  const laag = gebouwen.filter((g) => g.bron === 'kaart' && LAAG_ID.test(g.id) && !g.bij);
  if (!laag.length || laag.some((g) => g.dakBron === 'bewoner')) return metSchuurtjes(d);
  const nieuw = lageDelen(hoofd, laag.map((g) => g.omtrek), voorkantVan(d), hoofd.kaart ?? 'osm', new Set(gebouwen.filter((g) => !laag.includes(g)).map((g) => g.id)), laag.map((g) => g.id), d.kaartDak);
  const anders = JSON.stringify(nieuw.map((g) => g.omtrek)) !== JSON.stringify(laag.map((g) => g.omtrek));
  return metSchuurtjes({ ...d, ...(anders ? { vlakken: losVan(d.vlakken, laag.map((g) => g.id)) } : {}), gebouwen: gebouwen.flatMap((g) => (g === laag[0] ? nieuw : laag.includes(g) ? [] : [g])) });
}

/** Welke bron het huis bij Daken en panelen nu tekent. */
export function bronVanDaken(gebouwen: readonly Gebouw[]): VormBron {
  const h = gebouwen.find((g) => g.soort === 'hoofdhuis');
  return h?.bron === 'kaart' ? (h.kaart ?? 'osm') : 'zelf';
}

/**
 * De voorkant voor de tekening (besluit 362): die van de bewoner of de meting,
 * en bij een vorm van de kaart anders de straat. Wie zonder kaart tekent, heeft
 * een rechthoek die nergens naartoe wijst; die draait niet mee.
 */
export const voorkantVan = (d: Pick<Daken, 'voorgevelDeg' | 'tekenVoorDeg' | 'gebouwen'>): number | null =>
  d.voorgevelDeg ?? (bronVanDaken(d.gebouwen ?? []) === 'zelf' ? null : (d.tekenVoorDeg ?? null));

/** De voorkant uit de straten: die van het adres, of de enige straat die er is. Null als het niet te zeggen is. */
export function voorkantUitStraat(straten: Daken['straten']): number | null {
  const s = straten?.find((x) => x.adres) ?? (straten?.length === 1 ? straten[0] : undefined);
  return s ? s.richtingDeg : null;
}

/** Alleen wat een gebouw is, zonder wat de tekening erbij rekende (maat, dakvlakken). */
export const kaalGebouw = (g: Gebouw): Gebouw => {
  const { id, soort, bron, omtrek, dakvorm, nokDeg, kaart, dakBron, hoogteGoot, hoogteNok, lagen, dakkapellen, kaartKapel, kaartOmtrek, afdak, serre, vleugel, bij, hoort } = g;
  return { id, soort, bron, omtrek, dakvorm, nokDeg, ...(kaart ? { kaart } : {}), ...(dakBron ? { dakBron } : {}), ...(hoogteGoot != null ? { hoogteGoot } : {}), ...(hoogteNok != null ? { hoogteNok } : {}), ...(lagen != null ? { lagen } : {}), ...(dakkapellen ? { dakkapellen } : {}), ...(kaartKapel ? { kaartKapel } : {}), ...(kaartOmtrek ? { kaartOmtrek } : {}), ...(afdak ? { afdak } : {}), ...(serre ? { serre } : {}), ...(vleugel ? { vleugel } : {}), ...(bij ? { bij } : {}), ...(hoort ? { hoort } : {}) };
};

/**
 * De gebouwen zoals bewaard, met wat SunArc er nog bij schat (besluit 373): een vlak met panelen op de uitbouw
 * zonder uitbouw geeft een geschatte uitbouw. Ook die kun je weghalen, op maat trekken of een dak geven.
 */
export function metGeschat(d: Daken, dt: { readonly gebouwen: readonly Gebouw[] } = dakTekening(d)): Gebouw[] {
  if (!d.gebouwen) return dt.gebouwen.map(kaalGebouw);
  const ids = new Set(d.gebouwen.map((g) => g.id));
  return [...d.gebouwen, ...dt.gebouwen.filter((g) => g.bron === 'schatting' && g.soort !== 'hoofdhuis' && !ids.has(g.id)).map(kaalGebouw)];
}

/** Weg met de verwijzing naar een gebouw dat er niet meer is of anders ligt, zoals bij Daken. */
const losVan = (vlakken: readonly DakVlak[], ids: readonly string[]): DakVlak[] =>
  vlakken.map((v) => {
    if (!v.gebouw || !ids.includes(v.gebouw)) return v;
    const { gebouw: _g, kant: _k, ...rest } = v;
    return rest;
  });

/**
 * De daken met een andere bron voor de buitenkant (besluit 308: kiezen kan bij
 * Daken en panelen en bij Je huis, en geldt op allebei). Precies wat Daken
 * doet: een kaart geeft het hoofdhuis zijn omtrek (uit 3D BAG ook het dak en de
 * hoogte), geschatte blokken ernaast vallen weg, en de vlakken op wat anders
 * ligt raken los van hun gebouw. Zonder kaart blijft alleen wat de bewoner
 * zelf neerzette. Null als de kaart het huis niet (meer) kent.
 *
 * Kent de 3D-kaart de dakhoogtes, dan is het hoofdhuis het hoge deel en komen
 * de lage delen (een garage, een uitbouw) er los bij (besluit 362). Met `knip`
 * uit blijft het pand heel: op deze kaart is al getekend, en die tekening staat
 * ten opzichte van de hoek van het hoofdhuis.
 */
/**
 * Zelf tekenen met een kopie van de kaartvorm (stap 5, schets G): alle gebouwen zoals ze nu staan, maar van de
 * bewoner, zodat een nieuwe kaart ze niet meer aanpast. De dakvlakken blijven bij hun gebouw; de grijze buren vallen weg.
 */
export function dakenKopie(d: Daken): Daken {
  const { kaartDak: _k, woonmuren: _w, ...rest } = d;
  const gebouwen = (d.gebouwen ?? dakTekening(d).gebouwen.map(kaalGebouw)).map((g) => {
    const { kaart: _kaart, ...zonder } = g;
    return { ...zonder, bron: 'bewoner' as const };
  });
  return { ...rest, gebouwen, omgeving: [] };
}

export function dakenMetBron(d: Daken, bron: VormBron, kaart: KaartHuis | null, bag: KaartHuis | null = null, knip = true): Daken | null {
  const oud = (d.gebouwen ?? []).filter((g) => !(g.bron === 'kaart' && VANZELF_ID.test(g.id)));
  const weggevallen = (d.gebouwen ?? []).filter((g) => !oud.includes(g)).map((g) => g.id);
  const { kaartDak: _k, woonmuren: _w, ...rest } = d;
  if (bron === 'zelf') {
    return { ...rest, vlakken: losVan(d.vlakken, oud.filter((g) => g.bron !== 'bewoner').map((g) => g.id)), gebouwen: oud.filter((g) => g.bron === 'bewoner'), omgeving: [] };
  }
  const omtrek = kaart?.stand === 'huis' ? kaart.hoofdhuis : undefined;
  if (!kaart || !omtrek || omtrek.length < 3) return null;
  const weg = oud.filter((g) => g.soort !== 'hoofdhuis' && g.bron === 'schatting').map((g) => g.id);
  // De plattegrond met de 3D-kaart erbij (combineren in plaats van gokken): de omtrek
  // van OpenStreetMap, het dak, de hoogte en de dakvlakken van 3D BAG als die het huis ook kent.
  const metDak = bron === 'bag3d' ? kaart : bron === 'osm' && bag?.stand === 'huis' ? bag : null;
  // Buiten Nederland (ronde 2 versie 2): zonder 3D-kaart wat de plattegrond zelf van het huis zegt.
  const lab = !metDak && bron === 'osm' ? kaart.labels : undefined;
  const hoog = knip && metDak?.dak ? hoofddeel({ omtrek, vlakken: metDak.dak.vlakken }) : null;
  const delen = hoog ? knipLaag(omtrek, hoog) : null;
  // Heeft het pand lage delen, dan telt voor het hoofddak alleen wat boven het hoge deel ligt: de garage maakte er een schilddak van.
  const hoogDak = delen && hoog && metDak?.dak ? dakUitVlakken(metDak.dak.vlakken.filter((v) => v.vorm && hoog.includes(v.vorm))) : metDak?.dak;
  const dak = hoogDak ? { dakvorm: hoogDak.dakvorm, nokDeg: hoogDak.nokDeg, dakBron: 'kaart' as const } : lab?.dak ? { dakvorm: lab.dak, dakBron: 'kaart' as const } : {};
  const h = metDak?.hoogte ?? (lab ? { goot: lab.goot ?? (lab.nok != null && lab.lagen != null ? Math.min(lab.nok - 0.5, Math.round(lab.lagen * 28) / 10) : null), nok: lab.nok, lagen: lab.lagen } : undefined);
  const hoogte = { ...(h?.goot != null ? { hoogteGoot: h.goot } : {}), ...(h?.nok != null ? { hoogteNok: h.nok } : {}), ...(h?.lagen != null ? { lagen: h.lagen } : {}) };
  const huisId = oud.find((g) => g.soort === 'hoofdhuis')?.id ?? 'huis';
  const huisOmtrek = delen?.hoofd ?? omtrek;
  const nieuwHuis = (g: Gebouw | null): Gebouw => {
    const basis: Gebouw = g ?? { id: huisId, soort: 'hoofdhuis', bron: 'kaart', omtrek: [], dakvorm: 'zadel', nokDeg: 0 };
    const { hoogteGoot: _g, hoogteNok: _n, lagen: _l, ...zonder } = basis;
    return { ...zonder, ...dak, ...hoogte, omtrek: huisOmtrek.map((p) => [p[0], p[1]] as Xy), bron: 'kaart', kaart: bron };
  };
  const zonderWeg = oud.filter((g) => !weg.includes(g.id));
  const metHuis = zonderWeg.some((g) => g.soort === 'hoofdhuis') ? zonderWeg.map((g) => (g.soort === 'hoofdhuis' ? nieuwHuis(g) : g)) : [nieuwHuis(null), ...zonderWeg];
  // De lage delen erbij, behalve wat de bewoner weghaalde of al als eigen gebouw heeft.
  const huisNu = metHuis.find((g) => g.soort === 'hoofdhuis')!;
  const staatAl = (o: readonly Xy[]) => metHuis.some((g) => g !== huisNu && (binnenOmtrek(middenVan(o), g.omtrek) || binnenOmtrek(middenVan(g.omtrek), o)));
  const los = (delen?.rest ?? []).filter((o) => !isWeg(d, o) && !staatAl(o));
  const laag = lageDelen(huisNu, los, voorkantVan({ ...d, gebouwen: metHuis }), bron, new Set(metHuis.map((g) => g.id)), [], metDak?.dak?.vlakken);
  // De hoekjes: bij het deel waar ze tegenaan liggen, als dat er staat en er nog niets anders op ligt.
  const bezet = new Set([...metHuis, ...laag].map((g) => g.id));
  const hoekjes = (delen?.hoekjes ?? []).flatMap(({ omtrek: o, bij }) => {
    const deel = laag[los.indexOf(delen!.rest[bij]!)];
    if (!deel || isWeg(d, o) || staatAl(o) || laag.some((g) => binnenOmtrek(middenVan(o), g.omtrek))) return [];
    let n = 1;
    while (bezet.has(`laag-${n}`)) n++;
    bezet.add(`laag-${n}`);
    return [{ ...deel, id: `laag-${n}`, bij: deel.id, omtrek: o, dakvorm: 'plat' as const, nokDeg: 0 }];
  });
  const gebouwen = [...metHuis, ...laag, ...hoekjes];
  const muren = metDak?.woonmuren ?? kaart.woonmuren;
  const kaartDak = kaartDakVan(metDak);
  // Wat de bewoner weghaalde omdat het er niet meer staat, komt ook van een verse kaart niet terug (ronde 2).
  const omgeving = (kaart.omgeving ?? []).map((o) => o.map((p) => [p[0], p[1]] as Xy)).filter((o) => !isWeg(d, o));
  const uit: Daken = { ...rest, vlakken: losVan(d.vlakken, [...weg, ...weggevallen, ...(metDak?.dak ? [huisId] : [])]), gebouwen, omgeving, ...kaartDak, ...(muren ? { woonmuren: muren } : {}) };
  // Niet als er al getekend is: dan verandert er niets aan wat er op het erf staat.
  return knip ? metSchuurtjes(uit) : uit;
}

/**
 * De vorm van een bewaarde bron terug (stap 1): de gebouwen, wat eromheen staat
 * en wat de kaart over het dak en de buren zei. De dakvlakken, de voorkant en
 * de rest blijven van nu; een vlak op een gebouw dat er dan niet is, raakt los.
 */
export function vormTerug(nu: Daken, oud: Daken): Daken {
  const { kaartDak: _k, woonmuren: _w, gebouwen: _g, omgeving: _o, ...rest } = nu;
  const ids = new Set((oud.gebouwen ?? []).map((g) => g.id));
  const weg = (nu.gebouwen ?? []).map((g) => g.id).filter((id) => !ids.has(id));
  // Een vlak dat bij het wisselen los raakte van zijn gebouw, ligt weer op dat gebouw (zelfde letter, gebouw er weer).
  const toen = new Map(oud.vlakken.filter((v) => v.gebouw && ids.has(v.gebouw)).map((v) => [v.letter, v]));
  const vlakken = losVan(nu.vlakken, weg).map((v) => {
    const o = v.gebouw ? undefined : toen.get(v.letter);
    return o ? { ...v, gebouw: o.gebouw!, ...(o.kant !== undefined ? { kant: o.kant } : {}) } : v;
  });
  return {
    ...rest,
    vlakken,
    ...(oud.gebouwen ? { gebouwen: oud.gebouwen } : {}),
    ...(oud.omgeving ? { omgeving: oud.omgeving } : {}),
    ...(oud.kaartDak ? { kaartDak: oud.kaartDak } : {}),
    ...(oud.woonmuren ? { woonmuren: oud.woonmuren } : {}),
  };
}

/** De dakvlakken van 3D BAG zoals ze bewaard worden: hooguit 24, elk met zijn vorm en hoogtes. */
function kaartDakVan(metDak: KaartHuis | null): { kaartDak?: KaartDakvlak[] } {
  return metDak?.dak?.vlakken.length ? { kaartDak: metDak.dak.vlakken.slice(0, 24).map(({ azimuthDeg, tiltDeg, m2, vorm, hoog }) => ({ azimuthDeg, tiltDeg, m2, ...(vorm ? { vorm: vorm.slice(0, 16).map((p) => [p[0], p[1]] as Xy) } : {}), ...(hoog ? { hoog } : {}) })) } : {};
}

/**
 * Opnieuw kijken bij dezelfde kaart (stap 4 punt 3): een
 * huis dat zijn kaart koos vóór 0.186 had dakvlakken zonder vorm en hoogte, en
 * geen hoogte van de goot; daardoor geen scheef dak en geen dakkapel. Opnieuw
 * kijken vult dat aan uit 3D BAG: de dakvlakken, en de hoogtes van het
 * hoofdhuis die nog ontbreken. Wat de bewoner koos (de omtrek, een dakvorm of
 * nok die hij zelf zette) blijft. Null als er niets te vernieuwen is.
 */
export function kaartVernieuwd(d: Daken, bron: VormBron, kaarten: { readonly osm: KaartHuis | null; readonly bag3d: KaartHuis | null }): Daken | null {
  if (bron === 'zelf') return null;
  const vers = kaartVers(d, bron, kaarten);
  // Ook de muren tegen de buren (besluit 362): met de dakhoogtes als die er zijn, anders uit de omtrek.
  const muren = (kaarten.bag3d?.stand === 'huis' ? kaarten.bag3d.woonmuren : undefined) ?? (kaarten[bron]?.stand === 'huis' ? kaarten[bron].woonmuren : undefined);
  // Ging de 3D-kaart nu mis, dan blijft wat er met hoogtes bekend was.
  if (!muren || (muren.met === 'omtrek' && d.woonmuren?.met === 'hoogtes') || JSON.stringify(muren) === JSON.stringify(d.woonmuren)) return vers;
  return { ...(vers ?? d), woonmuren: muren };
}

/** De dakvlakken, hoogtes en labels van dezelfde kaart; null als er niets te vernieuwen is. */
function kaartVers(d: Daken, bron: VormBron, kaarten: { readonly osm: KaartHuis | null; readonly bag3d: KaartHuis | null }): Daken | null {
  const bag = kaarten.bag3d?.stand === 'huis' ? kaarten.bag3d : null;
  if (!bag) return bron === 'osm' ? labelsVernieuwd(d, kaarten.osm) : null;
  const huis = (d.gebouwen ?? []).find((g) => g.soort === 'hoofdhuis' && g.bron === 'kaart');
  if (!huis) return null;
  const { kaartDak } = kaartDakVan(bag);
  const h = bag.hoogte;
  const dak = huis.dakBron === 'bewoner' || !bag.dak ? {} : { dakvorm: bag.dak.dakvorm, nokDeg: bag.dak.nokDeg, dakBron: 'kaart' as const };
  const nieuwHuis: Gebouw = {
    ...huis,
    ...dak,
    ...(huis.hoogteGoot == null && h?.goot != null ? { hoogteGoot: h.goot } : {}),
    ...(huis.hoogteNok == null && h?.nok != null ? { hoogteNok: h.nok } : {}),
    ...(huis.lagen == null && h?.lagen != null ? { lagen: h.lagen } : {}),
  };
  const nieuw: Daken = { ...d, gebouwen: (d.gebouwen ?? []).map((g) => (g === huis ? nieuwHuis : g)), ...(kaartDak ? { kaartDak } : {}) };
  return JSON.stringify(nieuw) === JSON.stringify(d) ? null : nieuw;
}

/** Wat een bron van het huis maakt: de gebouwen in de assen van het hoofdhuis, en de hoogte. */
export interface BronVorm {
  /** In meters vanaf de linker voorhoek van het hoofdhuis. */
  readonly blokken: readonly Blok[];
  /** Goot en nok in meters boven de grond; gemeten uit 3D BAG, anders geschat uit de etages. */
  readonly goot: number;
  /** De goot aan de lage kant, als het dak scheef ligt; daar lopen de dichte muren tot. */
  readonly gootLaag?: number;
  readonly nok: number;
  readonly gemeten: boolean;
  readonly dakvorm: Dakvorm;
  /** Zonder kaart: was het hoofdhuis door de bewoner getekend (en geen rechthoek uit het woningtype)? */
  readonly zelfGetekend: boolean;
  /** De gebouwen van de kaart eromheen, nog niet aangewezen; in dezelfde assen als de blokken. */
  readonly omgeving: readonly OmgevingVorm[];
  /** Wat de bewoner weghaalde omdat het er niet meer staat (ronde 2): de plek in de lijst, de soort en de maat, voor Terug. */
  readonly weg?: readonly { readonly n: number; readonly soort: GebouwSoort | null; readonly b: number; readonly d: number }[];
  /** Het afdak dat 3D BAG ziet, maar dat er volgens de bewoner niet is (ronde 2): voor Terug. */
  readonly afdakWeg?: Afdak;
  /** Het erf volgens het kadaster (besluit 362), als het perceel recht langs het huis ligt. */
  readonly kadasterErf?: Erf;
  /** Een huis uit de plattegrond zonder 3D-kaart (ronde 2 versie 2): wat de plattegrond weet; null is geschat. */
  readonly kaartWeet?: { readonly lagen: number | null; readonly goot: number | null; readonly nok: number | null; readonly dak: Dakvorm | null };
}

const m1 = (n: number) => Math.round(n * 10) / 10 + 0;

/**
 * De vorm van één bron: de gebouwen zoals Daken ze dan tekent, als blokken in
 * de assen van het hoofdhuis. `lagen`: hoeveel etages onder het dak, om de
 * hoogte te schatten als 3D BAG hem niet geeft (2,8 m per etage, de nok 3 m
 * hoger, bij een plat dak even hoog).
 */
export function bronVorm(d: Daken, voorgevelDeg: number | null, woning: string | null | undefined, lagen: number): BronVorm {
  const dt = dakTekening(d);
  const gebouwen = dt.gebouwen;
  const v = tekenVorm(gebouwen, voorgevelDeg, woning, dt.omgeving);
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  const dakvorm = hoofd?.dakvorm ?? 'zadel';
  const uitBag = hoofd?.bron === 'kaart' && hoofd.hoogteGoot != null;
  // De goot van het hoofddak, ook bij een huis dat de kaart koos toen dat nog de garage kon zijn (besluit 362).
  const kaartGoot = uitBag ? (gootUitVlakken(d.kaartDak ?? [], hoofd.hoogteNok) ?? hoofd.hoogteGoot!) : 0;
  const geschat = m1(2.8 * Math.max(1, lagen));
  const nok = uitBag && hoofd.hoogteNok != null ? hoofd.hoogteNok : dakvorm === 'plat' ? geschat : m1(geschat + 3);
  // Het dak van het hoofdhuis: uit de dakvlakken van 3D BAG ligt de nok soms niet in het midden, met de goot aan de ene kant lager.
  // Het overstek van de bewoner (besluit 400) gaat mee met het hoofdhuis; Thuis maakt het dak daarmee korter.
  const dak = (b: Blok): Blok => {
    const r = dakZonderRand(b);
    return r.soort === 'hoofdhuis' && (hoofd?.dakRand || hoofd?.overstek) ? { ...r, ...(hoofd.dakRand ? { dakRand: hoofd.dakRand } : {}), ...(hoofd.overstek ? { overstek: hoofd.overstek } : {}) } : r;
  };
  const dakZonderRand = (b: Blok): Blok => {
    if (b.soort !== 'hoofdhuis') return { ...b, ...bijDak(b, 2.8) };
    const scheef = uitBag ? scheefDak(b, d.kaartDak ?? [], v.uDeg, nok, kaartGoot) : null;
    // De dakkapellen (stap 4 punt 3): die van de bewoner gelden; anders wat 3D BAG vindt, tenzij de bewoner zei dat die niet klopt.
    const uitKaart = uitBag && v.kader ? dakkapellen({ ...b, ...(scheef ?? {}) }, d.kaartDak ?? [], v.kader) : [];
    const eigen = hoofd?.dakkapellen;
    const kapellen = eigen ? eigen.map(kapelVanBewoner) : hoofd?.kaartKapel === 'nee' ? [] : uitKaart;
    const wie = eigen ? { kapelBron: 'bewoner' as const } : kapellen.length ? { kapelBron: 'kaart' as const, ...(hoofd?.kaartKapel !== 'ja' ? { kapelVraag: true } : {}) } : {};
    const metDak: Blok = { ...b, nok, ...(scheef ?? { goot0: uitBag ? kaartGoot : geschat, goot1: uitBag ? kaartGoot : geschat }), ...(kapellen.length ? { dakkapellen: kapellen } : {}), ...wie };
    // Het afdak voor of achter (ronde 2): een eigen stuk met zijn eigen dak, tenzij de bewoner zei dat het er niet is.
    const afdak = uitBag && v.kader ? afdakUitKaart(metDak, d.kaartDak ?? [], v.kader) : null;
    if (afdak && hoofd?.afdak === 'nee') afdakWeg = afdak;
    if (!afdak || hoofd?.afdak === 'nee') return metDak;
    // De diepte van de bewoner (de kaart ziet alleen wat buiten het dak uitsteekt), met minstens 2 m huis ervoor.
    // Zonder eigen diepte: wat de kaart ziet plus het overstek (besluit 400), aan die kant of anders aan een andere kant.
    const over = hoofd?.overstek ? (hoofd.overstek[afdak.kant] ?? Object.values(hoofd.overstek)[0] ?? 0) : 0;
    const eigenDiep = hoofd?.afdakDiep ?? (over > 0 ? afdak.diep + over : null);
    const diep = eigenDiep != null ? Math.round(Math.max(0.4, Math.min(b.d - 2, eigenDiep)) * 100) / 100 : null;
    // Plat en zo hoog als een etage: eerst een uitbouw, tot de bewoner zegt dat het een afdak is.
    const uitbouw = hoofd?.afdak === 'uitbouw' || (hoofd?.afdak !== 'afdak' && afdak.plat && afdak.hoog >= 2.6);
    return { ...metDak, afdak: { ...afdak, ...(uitbouw ? { uitbouw: true as const } : {}), ...(diep != null && diep !== afdak.diep ? { diep, kaartDiep: afdak.diep } : {}) } };
  };
  let afdakWeg: Afdak | null = null;
  // Hoeveel panelen op elk blok liggen (besluit 373): wie het weghaalt, krijgt eerst de vraag waar ze dan liggen.
  const opBlok = (b: Blok): number => d.vlakken.filter((x) => dt.plaats[x.letter]?.gebouw === (b.soort === 'hoofdhuis' ? hoofd?.id : b.id)).reduce((n, x) => n + panelenVan(x), 0);
  const blokken = v.blokken.map((b) => dak({ ...b, u: m1(b.u - v.nul.u), v: m1(b.v - v.nul.v) })).map((b) => (opBlok(b) ? { ...b, panelen: opBlok(b) } : b));
  const h = blokken.find((b) => b.soort === 'hoofdhuis');
  // De goot voor de etages is de hoge kant: daaronder liggen de etages heel.
  const goot = h?.goot0 != null && h.goot1 != null ? Math.max(h.goot0, h.goot1) : uitBag ? kaartGoot : geschat;
  // Alleen bij een huis van de kaart: alleen dan ligt het perceel echt om dit huis.
  const kadasterErf = hoofd?.bron === 'kaart' && v.kader && d.perceel ? erfUitPerceel(d.perceel.map((p) => uitKaart(v.kader!, p)), blokken) : null;
  return {
    blokken,
    goot,
    ...(h?.goot0 != null && h.goot1 != null && h.goot0 !== h.goot1 ? { gootLaag: Math.min(h.goot0, h.goot1) } : {}),
    nok,
    gemeten: uitBag,
    dakvorm,
    zelfGetekend: v.bron === 'gebouwen' && hoofd?.bron === 'bewoner',
    omgeving: v.omgeving.map((o) => ({ i: o.i, punten: o.punten.map(([u, w]) => [m1(u - v.nul.u), m1(w - v.nul.v)] as const) })),
    ...(d.weg?.length ? { weg: d.weg.map((w, n) => ({ n, soort: w.soort ?? null, ...wegMaat(w, v.kader ?? null) })) } : {}),
    ...(afdakWeg ? { afdakWeg } : {}),
    ...(kadasterErf ? { kadasterErf } : {}),
    ...(hoofd?.bron === 'kaart' && hoofd.kaart === 'osm' && !d.kaartDak?.length ? { kaartWeet: { lagen: hoofd.lagen ?? null, goot: hoofd.hoogteGoot ?? null, nok: hoofd.hoogteNok ?? null, dak: hoofd.dakBron === 'kaart' ? hoofd.dakvorm : null } } : {}),
  };
}

/** De maat van wat weg is, langs de assen van het huis (of van de kaart, zonder huis). */
function wegMaat(w: WegGebouw, k: Kader | null): { b: number; d: number } {
  const pp = k ? w.omtrek.map((p) => uitKaart(k, p)) : w.omtrek;
  const [us, vs] = [pp.map((p) => p[0]), pp.map((p) => p[1])];
  return { b: m1(Math.max(...us) - Math.min(...us)), d: m1(Math.max(...vs) - Math.min(...vs)) };
}

/* ------------------------------------------------------------------ op maat en weg (ronde 2) */

/** Ligt deze omtrek op de plek van iets dat de bewoner weghaalde? Het midden binnen 1,5 m. */
export function isWeg(d: Daken, o: readonly Xy[]): boolean {
  const m = middenVan(o);
  return (d.weg ?? []).some((w) => {
    const n = middenVan(w.omtrek);
    return Math.hypot(n[0] - m[0], n[1] - m[1]) <= 1.5;
  });
}

/**
 * Een gebouw op maat (keuze Ricardo 20 november 2026: het tuinhuis van de kaart
 * is 1,8 x 3,3 m, het echte 7 x 3 m). `vak` is de rechthoek in meters vanaf de
 * linker voorhoek van het hoofdhuis; null zet de maat van de kaart terug. Wat
 * de bewoner trekt, blijft: het gebouw is daarna van de bewoner, met de omtrek
 * van de kaart ernaast. Null als het gebouw er niet is.
 */
export function gebouwMaat(d: Daken, id: string, vak: { readonly u: number; readonly v: number; readonly b: number; readonly d: number } | null): Daken | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  // De assen van het hoofdhuis zoals Je huis het tekent: opgeknipt uit het gebouw van de kaart (zonder de garage ernaast).
  const hoofd = dt.gebouwen.find((g) => g.soort === 'hoofdhuis');
  const g = gebouwen.find((x) => x.id === id);
  if (!hoofd || !g || g.soort === 'hoofdhuis' || hoofd.omtrek.length < 3) return null;
  let nieuw: Gebouw;
  if (vak == null) {
    if (!g.kaartOmtrek) return null;
    const { kaartOmtrek, ...rest } = g;
    const kaart = gebouwen.find((x) => x.soort === 'hoofdhuis')?.kaart;
    // Een laag deel dat de bewoner noemde (besluit 374) krijgt de maat van de kaart terug, maar blijft van de
    // bewoner: van de kaart heette het weer Laag deel, en knipte Zoek opnieuw het opnieuw op.
    nieuw = LAAG_ID.test(g.id) ? { ...g, omtrek: kaartOmtrek } : { ...rest, omtrek: kaartOmtrek, bron: 'kaart', ...(kaart ? { kaart } : {}) };
  } else {
    if (![vak.u, vak.v, vak.b, vak.d].every((n) => Number.isFinite(n)) || vak.b < 1 || vak.d < 1 || vak.b > 40 || vak.d > 40 || Math.abs(vak.u) > 60 || Math.abs(vak.v) > 60) return null;
    const k = kaderVan(hoofd, voorkantVan(d));
    const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
    const P = (u: number, v: number): Xy => [r2(k.oorsprong[0] + u * k.uAs[0] + v * k.vAs[0]), r2(k.oorsprong[1] + u * k.uAs[1] + v * k.vAs[1])];
    const { kaart: _k, ...rest } = g;
    nieuw = { ...rest, bron: 'bewoner', omtrek: [P(vak.u, vak.v), P(vak.u + vak.b, vak.v), P(vak.u + vak.b, vak.v + vak.d), P(vak.u, vak.v + vak.d)], ...(g.kaartOmtrek || g.bron !== 'kaart' ? {} : { kaartOmtrek: g.omtrek }) };
  }
  return { ...d, vlakken: losVan(d.vlakken, [id]), gebouwen: gebouwen.map((x) => (x === g ? nieuw : x)) };
}

/**
 * Waar gebouw `id` ligt, in meters vanaf de linker voorhoek van het hoofdhuis, zoals Je huis en de indeling rekenen.
 * Null als het er niet is.
 */
export function blokVak(d: Daken, id: string, woning: string | null | undefined): VakMaat | null {
  const dt = dakTekening(d);
  const v = tekenVorm(dt.gebouwen, voorkantVan(d), woning, dt.omgeving);
  const h = v.blokken.find((b) => b.soort === 'hoofdhuis');
  const b = v.blokken.find((x) => x.id === id);
  return h && b ? { u: m1(b.u - h.u), v: m1(b.v - h.v), b: m1(b.b), d: m1(b.d) } : null;
}

/**
 * Een gebouw op maat getrokken (besluit 374): de ruimtes die erin lagen, rekken mee. Een rand van een vak die op
 * een muur van het oude gebouw lag, gaat mee naar de nieuwe muur; wat buiten het nieuwe gebouw valt, gaat eraf. Andere
 * ruimtes op die etage maken plaats voor wat erbij kwam. Buiten blijft zoals het is.
 */
export function rekMetVak<L extends { readonly plattegrond?: Readonly<Record<string, readonly TekenRuimte[]>> }>(l: L, van: VakMaat, naar: VakMaat, buiten: string): L {
  if (!l.plattegrond) return l;
  const r = 0.15;
  const inU = (u: number) => u >= van.u - r && u <= van.u + van.b + r;
  const inV = (v: number) => v >= van.v - r && v <= van.v + van.d + r;
  const erin = (x: TekenRuimte) => x.vakken.length > 0 && x.vakken.every(([u, v, b, d]) => inU(u) && inU(u + b) && inV(v) && inV(v + d));
  const naarRand = (n: number, oud0: number, oud1: number, nieuw0: number, nieuw1: number) => (Math.abs(n - oud0) <= r ? nieuw0 : Math.abs(n - oud1) <= r ? nieuw1 : n);
  const rek = ([u, v, b, d]: Vak): Vak | null => {
    const u0 = Math.max(naar.u, naarRand(u, van.u, van.u + van.b, naar.u, naar.u + naar.b));
    const u1 = Math.min(naar.u + naar.b, naarRand(u + b, van.u, van.u + van.b, naar.u, naar.u + naar.b));
    const v0 = Math.max(naar.v, naarRand(v, van.v, van.v + van.d, naar.v, naar.v + naar.d));
    const v1 = Math.min(naar.v + naar.d, naarRand(v + d, van.v, van.v + van.d, naar.v, naar.v + naar.d));
    return u1 - u0 >= 0.3 && v1 - v0 >= 0.3 ? [ruitje(u0), ruitje(v0), ruitje(u1 - u0), ruitje(v1 - v0)] : null;
  };
  const erbij = vakkenMin([[ruitje(naar.u), ruitje(naar.v), ruitje(naar.b), ruitje(naar.d)]], [ruitje(van.u), ruitje(van.v), ruitje(van.b), ruitje(van.d)]);
  const plattegrond = Object.fromEntries(
    Object.entries(l.plattegrond).map(([e, lijst]) => {
      if (e === buiten || !lijst.some(erin)) return [e, lijst];
      const nieuw = lijst.map((x) => (erin(x) ? { ...x, vakken: x.vakken.map(rek).filter((q): q is Vak => q != null) } : { ...x, vakken: erbij.reduce<Vak[]>((vk, m) => vk.flatMap((q) => vakkenMin([q], m)), [...x.vakken]) }));
      return [e, nieuw.filter((x) => x.vakken.length > 0)];
    }),
  );
  return { ...l, plattegrond };
}

/** Een deel naast het hoofdhuis zoals Je huis het tekent, in meters vanaf de linker voorhoek van het hoofdhuis. */
interface DeelVak extends VakMaat {
  readonly id: string;
  readonly soort: BlokSoort;
  readonly hoort?: 'binnen' | 'buiten';
  readonly bron: Gebouw['bron'];
}

/** Het hoofdhuis en de delen ernaast, in meters vanaf de linker voorhoek van het hoofdhuis. Null zonder hoofdhuis. */
function delenVan(d: Daken, woning: string | null | undefined): { hoofd: VakMaat; delen: DeelVak[] } | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const v = tekenVorm(dt.gebouwen, voorkantVan(d), woning, dt.omgeving);
  const h = v.blokken.find((b) => b.soort === 'hoofdhuis');
  if (!h) return null;
  const delen = v.blokken
    .filter((b) => b.soort !== 'hoofdhuis')
    .map((b) => ({ id: b.id, soort: b.soort, ...(b.hoort ? { hoort: b.hoort } : {}), bron: gebouwen.find((g) => g.id === b.id)?.bron ?? 'kaart', u: m1(b.u - h.u), v: m1(b.v - h.v), b: m1(b.b), d: m1(b.d) }));
  return { hoofd: { u: 0, v: 0, b: m1(h.b), d: m1(h.d) }, delen };
}

const oppVan = (x: VakMaat): number => x.b * x.d;
/** Hoeveel van vak `a` over vak `b` ligt, in m². */
function overlap(a: VakMaat, b: VakMaat): number {
  const w = Math.min(a.u + a.b, b.u + b.b) - Math.max(a.u, b.u);
  const h = Math.min(a.v + a.d, b.v + b.d) - Math.max(a.v, b.v);
  return w > 0 && h > 0 ? w * h : 0;
}
/** Of vak `a` binnen vak `b` ligt, met `r` meter speling. */
const ligtIn = (a: VakMaat, b: VakMaat, r = 0.3): boolean => a.u >= b.u - r && a.v >= b.v - r && a.u + a.b <= b.u + b.b + r && a.v + a.d <= b.v + b.d + r;
/** Of twee vakken (bijna) gelijk zijn. */
const zelfdeVak = (a: VakMaat, b: VakMaat, r = 0.3): boolean => ligtIn(a, b, r) && ligtIn(b, a, r);

/** De rechthoek om de vakken van een ruimte, met zijn echte oppervlak; null zonder vakken. */
function ruimteVak(r: TekenRuimte): (VakMaat & { readonly opp: number }) | null {
  if (!r.vakken.length) return null;
  const u0 = Math.min(...r.vakken.map((x) => x[0]));
  const v0 = Math.min(...r.vakken.map((x) => x[1]));
  const u1 = Math.max(...r.vakken.map((x) => x[0] + x[2]));
  const v1 = Math.max(...r.vakken.map((x) => x[1] + x[3]));
  return { u: m1(u0), v: m1(v0), b: m1(u1 - u0), d: m1(v1 - v0), opp: r.vakken.reduce((n, x) => n + x[2] * x[3], 0) };
}

/**
 * Een garage is een garage omdat de ruimte zo heet (besluit 374, gescheiden): noemt de bewoner bij Etages en kamers een
 * ruimte op de begane grond Garage, dan wordt het deel waar hij in ligt een garage. Ligt hij in een groter deel (een
 * garage in het lage deel), dan komt er een garage over dat deel heen. Heet een ruimte geen Garage meer, dan wordt
 * het deel weer een uitbouw, of gaat de garage over het grotere deel weer weg. Alleen wat veranderde telt: een
 * garage zonder ruimte die er al was, blijft. `was` en `nu` zijn de ruimtes van de begane grond vóór en na,
 * `isGarage` zegt of een ruimte een garage is. Null als er niets verandert.
 */
export function garageUitKamers(d: Daken, was: readonly TekenRuimte[], nu: readonly TekenRuimte[], woning: string | null | undefined, isGarage: (r: TekenRuimte) => boolean): Daken | null {
  const rechthoeken = (lijst: readonly TekenRuimte[]) => lijst.filter(isGarage).map(ruimteVak).filter((x): x is NonNullable<typeof x> => x != null);
  const [oud, nieuw] = [rechthoeken(was), rechthoeken(nu)];
  const erbij = nieuw.filter((g) => !oud.some((o) => zelfdeVak(o, g, 0.05)));
  const eraf = oud.filter((o) => !nieuw.some((g) => zelfdeVak(o, g, 0.05)));
  if (!erbij.length && !eraf.length) return null;
  let uit = d;
  let anders = false;
  // Eerst wat geen garage meer is, dan wat het wordt: een garage die verschoof, is zo één keer weg en één keer erbij.
  for (const o of eraf) {
    const st = delenVan(uit, woning);
    if (!st) return null;
    for (const x of st.delen.filter((q) => q.soort === 'garage' && q.bron === 'bewoner' && q.hoort !== 'buiten' && overlap(q, o) >= 0.5 * oppVan(q) && !nieuw.some((g) => overlap(q, g) >= 0.5 * oppVan(q)))) {
      const groter = st.delen.some((q) => q.id !== x.id && q.soort !== 'garage' && oppVan(q) > oppVan(x) && ligtIn(x, q));
      const na = groter ? gebouwWeg(uit, x.id) : gebouwSoort(uit, x.id, 'uitbouw');
      if (na && !('vraag' in na)) {
        uit = na;
        anders = true;
      }
    }
  }
  for (const g of erbij) {
    const st = delenVan(uit, woning);
    if (!st) return null;
    const binnen = st.delen.filter((q) => q.hoort !== 'buiten' && hoortBinnen(q, true));
    if (binnen.some((q) => q.soort === 'garage' && zelfdeVak(q, g))) continue;
    // De delen waar de ruimte precies in past: die worden de garage.
    const erin = binnen.filter((q) => ligtIn(q, g));
    const opp = erin.reduce((n, q) => n + oppVan(q), 0);
    if (erin.length && opp >= 0.85 * g.opp && opp <= 1.2 * oppVan(g)) {
      for (const q of erin) {
        if (q.soort === 'garage') continue;
        const na = gebouwSoort(uit, q.id, 'garage');
        if (!na) continue;
        uit = gebouwHoort(na, q.id, 'binnen') ?? na;
        anders = true;
      }
      continue;
    }
    // Een garage in het huis zelf (inpandig) is geen eigen deel.
    if (overlap(g, st.hoofd) >= 0.5 * oppVan(g)) continue;
    const na = gebouwNieuw(uit, 'garage', { u: g.u, v: g.v, b: g.b, d: g.d });
    if (na) {
      uit = na.daken;
      anders = true;
    }
  }
  return anders ? uit : null;
}

/** Wat bij Vorm een naam kreeg (besluit 373) en nu opnieuw genoemd wordt (besluit 374). */
export interface OpTeNoemen {
  /** De ruimtes op de begane grond (hun plek in de lijst) die hun naam kwijtraken. */
  readonly ruimtes: readonly number[];
  /** Hun namen of kamers, voor de melding. */
  readonly namen: readonly { readonly kamer?: string; readonly naam?: string }[];
  /** Schuren en tuinhuizen die bij Vorm bij het huis gingen horen: die staan voortaan op het erf. */
  readonly schuren: readonly string[];
  /** Garages die alleen de kaart zo noemde (besluit 375): die worden een laag deel, tenzij er een ruimte Garage in ligt. */
  readonly garages: readonly string[];
  /** Hoeveel gebouwen alleen de kaart een naam gaf, voor de melding: de garages en wat op het erf staat. */
  readonly kaart: number;
}

/**
 * Vorm en kamers gescheiden (besluit 374): wat eerder bij Vorm een naam kreeg, is een deel dat de bewoner zelf
 * neerzette, met een ruimte die precies dat deel vult. Die ruimte verliest zijn naam en wordt een leeg deel, dat je
 * bij Etages en kamers opnieuw noemt. Een schuur of tuinhuis die zo bij het huis kwam, gaat naar het erf.
 * Geen namen van de kaart (besluit 375): een garage die alleen de kaart zo noemde, wordt een laag deel, en een
 * schuur van de kaart vraagt bij Erf wat hij is. `stand` is hoe ver er al opgeruimd is (1: besluit 374, 2: ook 375);
 * zonder `metKaart` telt alleen wat bij Vorm een naam kreeg (een nieuw huis krijgt geen melding over de kaart).
 * Null als er niets is.
 */
export function opTeNoemen(d: Daken, beneden: readonly TekenRuimte[], woning: string | null | undefined, stand: 0 | 1 | 2 = 0, metKaart = true): OpTeNoemen | null {
  if (stand >= 2) return null;
  const st = delenVan(d, woning);
  if (!st) return null;
  const gebouwen = metGeschat(d);
  const zelf = stand >= 1 ? [] : st.delen.filter((q) => q.bron === 'bewoner' && hoortBinnen(q, true) && q.hoort !== 'buiten');
  const ruimtes: number[] = [];
  beneden.forEach((r, i) => {
    const rv = (r.kamer || r.naam) && ruimteVak(r);
    if (rv && zelf.some((q) => zelfdeVak(q, rv, 0.15))) ruimtes.push(i);
  });
  const schuren = stand >= 1 ? [] : gebouwen.filter((g) => g.soort === 'tuinhuis' && g.hoort === 'binnen' && g.bron === 'bewoner').map((g) => g.id);
  const garages = metKaart ? gebouwen.filter((g) => g.soort === 'garage' && g.bron === 'kaart').map((g) => g.id) : [];
  const kaart = metKaart ? gebouwen.filter((g) => g.bron === 'kaart' && (HOORT_SOORTEN as readonly string[]).includes(g.soort)).length : 0;
  if (!ruimtes.length && !schuren.length && !kaart) return null;
  return { ruimtes, namen: ruimtes.map((i) => (beneden[i]!.kamer ? { kamer: beneden[i]!.kamer! } : { naam: beneden[i]!.naam! })), schuren, garages, kaart };
}

/**
 * Opnieuw noemen (besluit 374): de ruimtes zonder naam, de schuren op het erf. Een garage van de kaart (besluit 375)
 * blijft een garage als er een ruimte Garage in ligt (`isGarage`), en wordt anders een laag deel.
 */
export function opruimen<L extends { readonly plattegrond?: Readonly<Record<string, readonly TekenRuimte[]>> }>(d: Daken, l: L, beneden: string, wat: OpTeNoemen, isGarage: (r: TekenRuimte) => boolean = () => false): { daken: Daken; indeling: L } {
  let daken = d;
  for (const id of wat.schuren) daken = gebouwHoort(daken, id, null) ?? daken;
  if (wat.garages.length) {
    const vakken = (l.plattegrond?.[beneden] ?? []).filter(isGarage).map(ruimteVak).filter((x): x is NonNullable<typeof x> => x != null);
    const st = delenVan(daken, null);
    const gebouwen = metGeschat(daken);
    daken = {
      ...daken,
      gebouwen: gebouwen.map((g) => {
        if (!wat.garages.includes(g.id) || g.soort !== 'garage' || g.bron !== 'kaart') return g;
        const deel = st?.delen.find((q) => q.id === g.id);
        if (deel && vakken.some((rv) => overlap(rv, deel) >= 0.5 * oppVan(rv))) return { ...g, bron: 'bewoner' as const, ...(g.kaartOmtrek ? {} : { kaartOmtrek: g.omtrek }) };
        const { hoort: _h, ...zonder } = g;
        return { ...zonder, soort: 'uitbouw' as const };
      }),
    };
  }
  const lijst = l.plattegrond?.[beneden] ?? [];
  const nieuw = lijst.map((r, i) => {
    if (!wat.ruimtes.includes(i)) return r;
    const { kamer: _k, naam: _n, soort: _s, ...rest } = r;
    return rest;
  });
  return { daken, indeling: { ...l, plattegrond: { ...(l.plattegrond ?? {}), [beneden]: nieuw } } };
}

/**
 * Bestaat niet meer (keuze Ricardo 20 november 2026): een gebouw dat erbij
 * hoorde (`id`) of een grijs gebouw van de kaart (`i`, zijn plek in de
 * omgeving) gaat weg en blijft weg, ook als de kaart het nog ziet. Onder
 * Weggehaald staat het met Terug. Null als het er niet is.
 */
export function gebouwBestaatNiet(d: Daken, wat: { readonly id: string } | { readonly i: number }): Daken | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const omgeving = dt.omgeving.map((o) => o.map((p) => [p[0], p[1]] as Xy));
  let weg: WegGebouw;
  let nieuw: Daken;
  if ('id' in wat) {
    const g = gebouwen.find((x) => x.id === wat.id);
    if (!g || g.soort === 'hoofdhuis') return null;
    weg = { omtrek: g.kaartOmtrek ?? g.omtrek, soort: g.soort };
    // Een hoekje van dit deel gaat mee weg.
    const mee = gebouwen.filter((x) => x === g || x.bij === g.id);
    nieuw = { ...d, vlakken: losVan(d.vlakken, mee.map((x) => x.id)), gebouwen: gebouwen.filter((x) => !mee.includes(x)), omgeving };
  } else {
    const o = omgeving[wat.i];
    if (!Number.isInteger(wat.i) || !o || o.length < 3) return null;
    weg = { omtrek: o };
    nieuw = { ...d, gebouwen, omgeving: omgeving.filter((_x, n) => n !== wat.i) };
  }
  return { ...nieuw, weg: [...(d.weg ?? []), weg].slice(-20) };
}

/** Terug wat weg was (`n`: de plek in de lijst Weggehaald): grijs op de kaart, om opnieuw aan te wijzen. Null als het er niet is. */
export function gebouwTerug(d: Daken, n: number): Daken | null {
  const w = d.weg?.[n];
  if (!Number.isInteger(n) || !w) return null;
  const dt = dakTekening(d);
  const weg = d.weg!.filter((_x, i) => i !== n);
  const { weg: _w, ...rest } = d;
  return { ...rest, ...(weg.length ? { weg } : {}), omgeving: [...dt.omgeving.map((o) => o.map((p) => [p[0], p[1]] as Xy)), w.omtrek.map((p) => [p[0], p[1]] as Xy)].slice(0, 20) };
}

/** Het afdak van de kaart: `nee` als het er niet is, `ja` een afdak, `uitbouw` een uitbouw; `diep` de echte diepte. Null zonder hoofdhuis. */
export function gebouwAfdak(d: Daken, keuze: 'ja' | 'nee' | 'uitbouw' | null, diep: number | null = null): Daken | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (!hoofd) return null;
  const { afdak: _a, afdakDiep: _d, ...zonder } = hoofd;
  // Zonder keuze blijft de soort; `diep` zet de diepte (null: die van de kaart).
  const soort = keuze == null ? hoofd.afdak : keuze === 'ja' ? 'afdak' : keuze;
  // Op de centimeter (punt 9 van Lent): de diepte is getypt.
  const metDiep = keuze === 'nee' ? null : diep != null ? Math.round(diep * 100) / 100 : keuze == null ? null : (hoofd.afdakDiep ?? null);
  const nieuw: Gebouw = { ...zonder, ...(soort ? { afdak: soort } : {}), ...(metDiep != null ? { afdakDiep: metDiep } : {}) };
  return { ...d, gebouwen: gebouwen.map((g) => (g === hoofd ? nieuw : g)) };
}

/**
 * Het overstek (besluit 400): na een buitenmuur die binnen het dak kwam te liggen. `blijft`: het dak steekt `m` meter
 * uit, het blijft zoals de kaart het ziet. `korter`: het dak wordt aan die kant `m` meter korter, bovenop wat het al was.
 * Null zonder hoofdhuis.
 */
export function gebouwRand(d: Daken, kant: Kant4, m: number, keuze: 'blijft' | 'korter'): Daken | null {
  if (!KANTEN4.includes(kant) || !Number.isFinite(m) || m < 0.05 || m > 3) return null;
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (!hoofd) return null;
  const r2 = (n: number): number => Math.round(n * 100) / 100;
  const rand: Partial<Record<Kant4, number>> = { ...(hoofd.dakRand ?? {}) };
  const over: Partial<Record<Kant4, number>> = { ...(hoofd.overstek ?? {}) };
  if (keuze === 'korter') {
    rand[kant] = r2(Math.min(3, (rand[kant] ?? 0) + m));
    delete over[kant];
  } else over[kant] = r2(m);
  const { dakRand: _r, overstek: _o, ...zonder } = hoofd;
  const nieuw: Gebouw = { ...zonder, ...(Object.keys(rand).length ? { dakRand: rand } : {}), ...(Object.keys(over).length ? { overstek: over } : {}) };
  return { ...d, gebouwen: gebouwen.map((g) => (g === hoofd ? nieuw : g)) };
}

/** Een garage of uitbouw: de goot op de hoogte van de begane grond, een schuin dak op 35°. */
function bijDak(b: Blok, goot: number): Pick<Blok, 'nok' | 'goot0' | 'goot1'> {
  const breed = b.nokLangs === 'y' ? b.b : b.d;
  const nok = b.dak === 'plat' ? goot : b.dak === 'lessenaar' ? m1(goot + 1) : m1(goot + (breed / 2) * Math.tan(35 * (Math.PI / 180)));
  return { nok, goot0: goot, goot1: goot };
}

/**
 * Waar de nok ligt en hoe hoog de goot aan elke kant is, uit de dakvlakken
 * van 3D BAG: van boven gezien is elk dakvlak zo breed als zijn oppervlak maal
 * de cosinus van de helling, dus de verhouding tussen de twee kanten zegt waar
 * de nok ligt; de helling zegt dan hoe ver de goot onder de nok ligt. Null
 * als het dak dat niet zegt (plat, of geen vlakken aan beide kanten).
 */
export function scheefDak(b: Blok, vlakken: readonly { readonly azimuthDeg: number; readonly tiltDeg: number; readonly m2: number }[], uDeg: number | null, nok: number, gootMin: number): Pick<Blok, 'goot0' | 'goot1' | 'nokVan0'> | null {
  if (uDeg == null || b.dak === 'plat' || !vlakken.length) return null;
  // Kant 1 ligt achter (nok langs u) of rechts (nok naar achter); kant 0 er tegenover.
  const richting1 = b.nokLangs === 'y' ? uDeg : uDeg - 90;
  const verschil = (a: number, c: number) => Math.abs(((a - c + 540) % 360) - 180);
  const breed = b.nokLangs === 'y' ? b.b : b.d;
  const kant = [{ w: 0, tan: 0, n: 0 }, { w: 0, tan: 0, n: 0 }];
  for (const x of vlakken) {
    const i = verschil(x.azimuthDeg, richting1) <= 45 ? 1 : verschil(x.azimuthDeg, richting1 + 180) <= 45 ? 0 : -1;
    if (i < 0 || x.tiltDeg < 15) continue;
    const t = x.tiltDeg * (Math.PI / 180);
    const w = x.m2 * Math.cos(t);
    kant[i]!.w += w;
    kant[i]!.tan += w * Math.tan(t);
    kant[i]!.n += w;
  }
  const [k0, k1] = kant as [{ w: number; tan: number; n: number }, { w: number; tan: number; n: number }];
  if (b.dak === 'lessenaar') {
    // Eén vlak: de hoge kant is waar hij niet naartoe kijkt.
    if (!k0.w && !k1.w) return null;
    return k1.w >= k0.w ? { nokVan0: 0, goot0: nok, goot1: m1(Math.max(1.5, gootMin)) } : { nokVan0: m1(breed), goot0: m1(Math.max(1.5, gootMin)), goot1: nok };
  }
  if (!k0.w || !k1.w) return null;
  const van0 = (breed * k0.w) / (k0.w + k1.w);
  const goot = (afstand: number, k: { tan: number; n: number }) => m1(Math.min(nok, Math.max(1.5, nok - afstand * (k.tan / k.n))));
  return { nokVan0: m1(van0), goot0: goot(van0, k0), goot1: goot(breed - van0, k1) };
}

/**
 * De dakkapellen van een schuin dak uit de dakvlakken van 3D BAG: een vlak
 * van 1,5 tot 15 m² met een helling onder 15° dat dezelfde kant op kijkt als
 * een kant van het dak. Zo breed als zijn oppervlak gedeeld door twee meter
 * diepte, tussen 1,2 m en de breedte van het dak min een meter.
 */
export function dakkapellen(b: Blok, vlakken: readonly KaartDakvlak[], kader: Kader): Dakkapel[] {
  if (b.dak === 'plat' || b.dak === 'lessenaar') return [];
  const haaks = b.nokLangs === 'y';
  // a langs de nok, c er dwars op; kant 0 is de kant met de kleinste c (voor of links).
  const [a0, a1, c0, c1] = haaks ? [b.v, b.v + b.d, b.u, b.u + b.b] : [b.u, b.u + b.b, b.v, b.v + b.d];
  const cr = c0 + (b.nokVan0 ?? (c1 - c0) / 2);
  const uit: Dakkapel[] = [];
  for (const x of vlakken) {
    if (x.tiltDeg >= 15 || x.m2 < 1.5 || x.m2 > 15 || !x.vorm || x.vorm.length < 3) continue;
    const pp = x.vorm.map((p) => uitKaart(kader, p)).map(([u, v]) => (haaks ? [v, u] : [u, v]) as [number, number]);
    const [as, cs] = [pp.map((p) => p[0]), pp.map((p) => p[1])];
    const [amin, amax, cmin, cmax] = [Math.min(...as), Math.max(...as), Math.min(...cs), Math.max(...cs)];
    const cm = (cmin + cmax) / 2;
    // Alleen wat op dit dak ligt, en niet over de nok heen.
    if ((amin + amax) / 2 < a0 || (amin + amax) / 2 > a1 || cm < c0 || cm > c1) continue;
    const kant: 0 | 1 = cm < cr ? 0 : 1;
    // De voorkant van de dakkapel is de kant van de goot, de achterkant raakt het dak richting de nok.
    const [voor, achter] = kant === 0 ? [cmin, cmax] : [cmax, cmin];
    uit.push({ kant, van: m1(Math.max(0, amin - a0)), tot: m1(Math.min(a1 - a0, amax - a0)), voor: m1(Math.abs(voor - (kant === 0 ? c0 : c1))), achter: m1(Math.abs(achter - (kant === 0 ? c0 : c1))), ...(x.hoog ? { boven: x.hoog[1] } : {}) });
  }
  return uit.slice(0, 4);
}

/**
 * Een dakkapel op een kant van het dak (0 voor of links, 1 achter of rechts):
 * van..tot langs de nok vanaf het begin van het dak, en hoe ver de voorkant
 * en de achterkant van de goot af liggen; `boven` is de hoogte van zijn
 * dakje boven de grond. Alles in meters, uit waar 3D BAG het vlak legt.
 */
export interface Dakkapel {
  readonly kant: 0 | 1;
  readonly van: number;
  readonly tot: number;
  readonly voor: number;
  readonly achter: number;
  readonly boven?: number;
  /** De etage waar hij op staat, als de bewoner hem neerzette. */
  readonly etage?: string;
}

/** Een dakkapel van de bewoner als dakkapel van het blok: de voorkant 0,3 m achter de goot. */
export const kapelVanBewoner = (k: EigenKapel): Dakkapel => ({ kant: k.kant, van: k.van, tot: k.tot, voor: 0.3, achter: m1(0.3 + k.diep), ...(k.etage ? { etage: k.etage } : {}) });

/**
 * De dakkapellen van het hoofdhuis zetten (stap 4 punt 3, Je huis › Dak):
 * `dakkapellen` is de hele lijst van de bewoner (ook leeg: geen); `kaartKapel`
 * is ja of nee op de dakkapel die 3D BAG vond. Null als er geen hoofdhuis is.
 */
export function gebouwKapel(d: Daken, wat: { readonly dakkapellen?: readonly EigenKapel[]; readonly kaartKapel?: 'ja' | 'nee' }): Daken | null {
  const gebouwen = metGeschat(d);
  const g = gebouwen.find((x) => x.soort === 'hoofdhuis');
  if (!g) return null;
  const nieuw: Gebouw = { ...g, ...(wat.dakkapellen ? { dakkapellen: wat.dakkapellen } : {}), ...(wat.kaartKapel ? { kaartKapel: wat.kaartKapel } : {}) };
  return { ...d, gebouwen: gebouwen.map((x) => (x === g ? nieuw : x)) };
}

/**
 * Alle bronnen op één ruitjespapier (de tekentafel wisselt van bron zonder dat
 * een kamer verschuift): de hoek van het hoofdhuis ligt bij elke bron op
 * dezelfde plek, `nul`, en de maat is wat alle bronnen en de tekening samen
 * nodig hebben.
 */
export function eenPapier(
  vormen: Readonly<Record<string, readonly Blok[]>>,
  tekening: Readonly<Record<string, readonly TekenRuimte[]>>,
): { nul: { u: number; v: number }; maat: { breed: number; diep: number }; blokken: Record<string, Blok[]> } {
  const rechthoeken = [...Object.values(vormen).flatMap((l) => l.map((b) => [b.u, b.v, b.b, b.d] as const)), ...Object.values(tekening).flatMap((l) => l.flatMap((r) => r.vakken))];
  if (!rechthoeken.length) return { nul: { u: 0, v: 0 }, maat: { breed: 1, diep: 1 }, blokken: {} };
  const u0 = Math.min(...rechthoeken.map((r) => r[0]));
  const v0 = Math.min(...rechthoeken.map((r) => r[1]));
  return {
    nul: { u: m1(-u0), v: m1(-v0) },
    maat: { breed: m1(Math.max(...rechthoeken.map((r) => r[0] + r[2])) - u0), diep: m1(Math.max(...rechthoeken.map((r) => r[1] + r[3])) - v0) },
    blokken: Object.fromEntries(Object.entries(vormen).map(([id, l]) => [id, l.map((b) => ({ ...b, u: m1(b.u - u0), v: m1(b.v - v0) }))])),
  };
}

/**
 * Is de bovenste etage een zolder: ligt hij onder het schuine dak (`dakEtage`
 * van het huis, besluit 362)? Eerst zei alleen de naam dat. Van boven naar beneden.
 */
export function heeftZolder(etages: readonly { readonly id: string }[], dakEtage: string | null): boolean {
  const top = etages[0];
  return etages.length >= 2 && top != null && top.id !== 'bg' && top.id === dakEtage;
}

/** Hoeveel etages onder het dak boven de grond liggen: om de goot te schatten. */
export function lagenOnderDak(etages: readonly { readonly id: string }[], dakEtage: string | null): number {
  const bg = etages.findIndex((e) => e.id === 'bg');
  const boven = bg >= 0 ? bg + 1 : etages.length;
  return Math.max(1, boven - (heeftZolder(etages, dakEtage) ? 1 : 0));
}

/**
 * De hoogte per etage, geschat uit de goot en de nok van het hoofdhuis: een
 * zolder bovenin is nok min goot, de etages daaronder delen de goot, en een
 * kelder is 2,5 m. Van boven naar beneden.
 */
export function etageHoogtes(etages: readonly { readonly id: string }[], goot: number, nok: number, dakEtage: string | null): number[] {
  const bg = etages.findIndex((e) => e.id === 'bg');
  const onderGrond = (i: number) => bg >= 0 && i > bg;
  const zolder = heeftZolder(etages, dakEtage);
  const per = m1(Math.min(4, Math.max(2.2, goot / lagenOnderDak(etages, dakEtage))));
  return etages.map((_, i) => (onderGrond(i) ? 2.5 : zolder && i === 0 ? m1(Math.min(8, Math.max(1.5, nok - goot))) : per));
}

/**
 * De vorm met de hoogte van de vliering die de bewoner opgaf (besluit 362):
 * dan ligt de nok zo hoog boven de goot. Is het dak gemeten, dan geldt de kaart.
 */
export function metVliering(v: BronVorm, hoogteM: number | null): BronVorm {
  if (hoogteM == null || v.gemeten || v.dakvorm === 'plat') return v;
  const nok = m1(v.goot + hoogteM);
  return { ...v, nok, blokken: v.blokken.map((b) => (b.soort === 'hoofdhuis' ? { ...b, nok } : b)) };
}

/* ------------------------------------------------------------------ een gebouw erbij of weg (0.185.0) */

/**
 * Een gebouw van de kaart erbij, zoals bij Daken en panelen (Ricardo, 13
 * november 2026: ook bij Je huis › Vorm, en het geldt op allebei). `i` is de
 * plek in de omgeving zoals Daken die tekent. Een geschat blok van dezelfde
 * soort krijgt die omtrek; anders komt er een gebouw bij. Null als het gebouw
 * er niet (meer) is.
 */
/**
 * Een gebouw erbij zonder kaart (besluit 372): op een vaste plek bij het huis, gezien vanaf de straat. Een uitbouw of
 * serre erachter, een garage of carport rechts ernaast, een tuinhuis achter in de tuin, iets anders rechtsachter. De
 * bewoner schuift of trekt het daarna op maat. Het is van de bewoner: het blijft bij een andere bron.
 */
export function gebouwNieuw(d: Daken, soort: SoortKeuze, vak?: VakMaat, los = false): { daken: Daken; id: string } | null {
  const dt = dakTekening(d);
  const gebouwen: Gebouw[] = (metGeschat(d, dt)).map((g) => ({ ...g }));
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (!hoofd || !(SOORT_KEUZES as readonly string[]).includes(soort)) return null;
  if (vak && !vakGoed(vak)) return null;
  // Getekend bij Vorm (besluit 373): op de plek van het vak, in de assen van het hoofdhuis zoals Je huis het tekent.
  const k = kaderVan(vak ? (dt.gebouwen.find((g) => g.soort === 'hoofdhuis') ?? hoofd) : hoofd, voorkantVan(d));
  const [b, dd] = [k.breed, k.diep];
  const plek: [number, number, number, number] = vak
    ? [vak.u, vak.v, vak.u + vak.b, vak.v + vak.d]
    : soort === 'uitbouw' || soort === 'serre' ? [0, dd, Math.min(b, 4), dd + 3] : soort === 'garage' || soort === 'carport' ? [b, 0, b + 3, 6] : soort === 'tuinhuis' ? [0, dd + 8, 3, dd + 11] : [b, dd, b + 3, dd + 3];
  const echt = soort === 'serre' ? 'uitbouw' : soort;
  let id: string = soort;
  for (let n = 2; gebouwen.some((g) => g.id === id); n++) id = `${soort}-${n}`;
  // Wat je bij Vorm tekent, hoort bij de begane grond, ook een garage, schuur of carport.
  // Los op het erf (besluit 374): een schuur of carport die niet aan het huis vastzit.
  const binnen = vak && (HOORT_SOORTEN as readonly string[]).includes(echt) ? { hoort: los ? ('buiten' as const) : ('binnen' as const) } : {};
  gebouwen.push({ id, soort: echt, bron: 'bewoner', omtrek: opKaart(k, ...plek), dakvorm: echt === 'tuinhuis' || echt === 'anders' ? 'zadel' : 'plat', nokDeg: 0, ...(soort === 'serre' ? { serre: true as const } : {}), ...binnen });
  return { daken: { ...d, gebouwen }, id };
}

/** Een rechthoek in meters vanaf de linker voorhoek van het hoofdhuis. */
export interface VakMaat {
  readonly u: number;
  readonly v: number;
  readonly b: number;
  readonly d: number;
}
const vakGoed = (vak: VakMaat): boolean => [vak.u, vak.v, vak.b, vak.d].every((n) => Number.isFinite(n)) && vak.b >= 1 && vak.d >= 1 && vak.b <= 40 && vak.d <= 40 && Math.abs(vak.u) <= 60 && Math.abs(vak.v) <= 60;

/**
 * Wat is dit? bij Vorm (besluit 373): de ruimte in het nieuwe gebouw, op de begane grond (`etage`), vooraan zodat wat
 * er al getekend is voorgaat waar het vak het huis raakt. Een kamer staat maar op één plek: waar hij eerst stond, blijft
 * een vak zonder naam. Buiten het hoofdhuis (`hoofd`, vanaf zijn hoek) neemt het nieuwe vak zijn plek in (0.281.1): een
 * garage over een uitbouw van de kaart verdween anders helemaal onder wat daar al getekend was.
 */
export function ruimteInVak<L extends { readonly plattegrond?: Readonly<Record<string, readonly TekenRuimte[]>> }>(l: L, etage: string, vak: VakMaat | readonly VakMaat[], ruimte: { readonly kamer: string } | { readonly naam: string; readonly soort?: EigenSoort }, hoofd: { readonly u: number; readonly v: number; readonly b: number; readonly d: number } | null = null): L & { readonly plattegrond: Readonly<Record<string, readonly TekenRuimte[]>> } {
  // Een laag deel van de kaart kan uit meer stukken bestaan (een L om het huis): de ruimte krijgt ze allemaal.
  const nieuweVakken: Vak[] = (Array.isArray(vak) ? (vak as readonly VakMaat[]) : [vak as VakMaat]).map((x) => [ruitje(x.u), ruitje(x.v), ruitje(x.b), ruitje(x.d)] as const);
  // Het stuk van het nieuwe vak buiten het hoofdhuis.
  const buitenHoofd = hoofd ? nieuweVakken.flatMap((x) => vakkenMin([x], [ruitje(hoofd.u), ruitje(hoofd.v), ruitje(hoofd.b), ruitje(hoofd.d)])) : [];
  const zonder = Object.fromEntries(
    Object.entries(l.plattegrond ?? {}).map(([e, lijst]) => [
      e,
      lijst
        .map((x) => {
          let y = x;
          if ('kamer' in ruimte && x.kamer === ruimte.kamer) {
            const { kamer: _k, ...rest } = x;
            y = rest;
          }
          if (e !== etage || !buitenHoofd.length) return y;
          let vakken: Vak[] = [...y.vakken];
          for (const s of buitenHoofd) vakken = vakkenMin(vakken, s);
          return { ...y, vakken };
        })
        .filter((x) => x.vakken.length),
    ]),
  );
  const nieuw: TekenRuimte = { ...ruimte, vakken: nieuweVakken };
  return { ...l, plattegrond: { ...zonder, [etage]: [nieuw, ...(zonder[etage] ?? [])] } };
}

/**
 * Een serre of berging van het erf wordt deel van het huis (besluit 376): op het erf (`buiten`) gaat het vak naar het
 * huis op het erf, en wat er verder lag, wordt kleiner. Een ruimte waar minder dan 1 m² van overblijft, gaat er
 * helemaal in op: anders bleef er een reepje Serre over naast de nieuwe serre.
 */
export function erfNaarHuis<L extends { readonly plattegrond?: Readonly<Record<string, readonly TekenRuimte[]>> }>(l: L, vak: VakMaat, buiten: string): L {
  const lijst = l.plattegrond?.[buiten];
  if (!lijst) return l;
  const s: Vak = [ruitje(vak.u), ruitje(vak.v), ruitje(vak.b), ruitje(vak.d)];
  const opp = (vs: readonly Vak[]): number => vs.reduce((n, x) => n + x[2] * x[3], 0);
  const erbij: Vak[] = [s];
  const rest = lijst
    .filter((x) => x.kamer !== HUIS_OP_ERF)
    .map((x) => {
      const over = vakkenMin(x.vakken, s);
      if (opp(over) >= opp(x.vakken) - 0.01 || opp(over) >= 1) return { ...x, vakken: over };
      erbij.push(...over);
      return { ...x, vakken: [] };
    })
    .filter((x) => x.vakken.length);
  const huis = lijst.find((x) => x.kamer === HUIS_OP_ERF);
  const huisNu: TekenRuimte = huis ? { ...huis, vakken: [...huis.vakken, ...erbij] } : { kamer: HUIS_OP_ERF, vakken: erbij };
  return { ...l, plattegrond: { ...l.plattegrond, [buiten]: [huisNu, ...rest] } };
}

/**
 * Een gebouw verplaatst (besluit 373): wat er helemaal in zijn oude vak getekend was, schuift mee, met de deuren,
 * ramen en apparaten erin. `van` is het oude vak, `du` en `dv` hoe ver, in meters vanaf de hoek van het hoofdhuis,
 * zoals de indeling ze bewaart. Buiten (het erf) blijft staan; `opErf` (stap 4: een schuur of carport die buiten
 * hoort, versleept bij Erf, met de naam van zijn vaste vak) doet het andersom: alleen buiten schuift mee, ook zijn
 * vaste vak als dat iets groter is, en wat meeschuift gaat voor wat er al lag.
 */
export function schuifMetVak<L extends { readonly plattegrond?: Readonly<Record<string, readonly TekenRuimte[]>>; readonly openingen?: Readonly<Record<string, readonly Opening[]>>; readonly apparaten: Readonly<Record<string, { readonly plek?: { readonly etage: string; readonly u: number; readonly v: number } }>> }>(l: L, van: VakMaat, du: number, dv: number, buiten: string, opErf: string | null = null): L {
  const r = 0.15;
  const inU = (u: number) => u >= van.u - r && u <= van.u + van.b + r;
  const inV = (v: number) => v >= van.v - r && v <= van.v + van.d + r;
  const blijft = (e: string) => (e === buiten) !== (opErf != null);
  const erin = (x: TekenRuimte) => (opErf != null && x.kamer === opErf) || (x.vakken.length > 0 && x.vakken.every(([u, v, b, d]) => inU(u) && inU(u + b) && inV(v) && inV(v + d)));
  const schuif = (x: TekenRuimte): TekenRuimte => ({ ...x, vakken: x.vakken.map(([u, v, b, d]) => [ruitje(u + du), ruitje(v + dv), b, d] as const) });
  const plattegrond = Object.fromEntries(
    Object.entries(l.plattegrond ?? {}).map(([e, lijst]) => [
      e,
      // Wat later in de lijst staat, gaat voor: op het erf komt wat meeschuift achteraan, over de tuin heen.
      blijft(e) ? lijst : opErf ? [...lijst.filter((x) => !erin(x)), ...lijst.filter(erin).map(schuif)] : lijst.map((x) => (erin(x) ? schuif(x) : x)),
    ]),
  );
  const openingen = Object.fromEntries(
    Object.entries(l.openingen ?? {}).map(([e, lijst]) => [
      e,
      blijft(e) ? lijst : lijst.map((o) => ((o.as === 'u' ? inU(o.op) && inV(o.van) && inV(o.tot) : inV(o.op) && inU(o.van) && inU(o.tot)) ? (o.as === 'u' ? { ...o, op: ruitje(o.op + du), van: ruitje(o.van + dv), tot: ruitje(o.tot + dv) } : { ...o, op: ruitje(o.op + dv), van: ruitje(o.van + du), tot: ruitje(o.tot + du) }) : o)),
    ]),
  );
  const apparaten = Object.fromEntries(Object.entries(l.apparaten).map(([id, a]) => [id, a.plek && !blijft(a.plek.etage) && inU(a.plek.u) && inV(a.plek.v) ? { ...a, plek: { ...a.plek, u: Math.round((a.plek.u + du) * 100) / 100, v: Math.round((a.plek.v + dv) * 100) / 100 } } : a]));
  return { ...l, ...(l.plattegrond ? { plattegrond } : {}), ...(l.openingen ? { openingen } : {}), apparaten };
}

export function gebouwErbij(d: Daken, i: number, soort: ErbijSoort, binnen = false): { daken: Daken; id: string } | null {
  const dt = dakTekening(d);
  const omtrek = dt.omgeving[i];
  if (!Number.isInteger(i) || !omtrek || omtrek.length < 3) return null;
  const gebouwen: Gebouw[] = (metGeschat(d, dt)).map((g) => ({ ...g }));
  const geschat = gebouwen.findIndex((g) => g.soort === soort && g.bron === 'schatting');
  const kaart = gebouwen.find((g) => g.soort === 'hoofdhuis')?.kaart;
  const vorm = omtrek.map((p) => [p[0], p[1]] as Xy);
  // Aangetikt bij Vorm met Wat is dit? (besluit 373): het hoort bij de begane grond, ook een garage, schuur of carport.
  const hoort = binnen && (HOORT_SOORTEN as readonly string[]).includes(soort) ? { hoort: 'binnen' as const } : {};
  let id: string;
  // Wat de bewoner aanwijst, is van de bewoner (stap 1): het blijft staan bij een andere bron, en Maat van de kaart zet het terug.
  if (geschat >= 0) {
    id = gebouwen[geschat]!.id;
    gebouwen[geschat] = { ...gebouwen[geschat]!, omtrek: vorm, bron: 'bewoner', kaartOmtrek: vorm, ...(kaart ? { kaart } : {}), ...hoort };
  } else {
    id = soort;
    for (let n = 2; gebouwen.some((g) => g.id === id); n++) id = `${soort}-${n}`;
    gebouwen.push({ id, soort, bron: 'bewoner', kaartOmtrek: vorm, omtrek: vorm, dakvorm: soort === 'tuinhuis' || soort === 'anders' ? 'zadel' : 'plat', nokDeg: 0, ...(kaart ? { kaart } : {}), ...hoort });
  }
  const omgeving = dt.omgeving.filter((_o, n) => n !== i).map((o) => o.map((p) => [p[0], p[1]] as Xy));
  return { daken: { ...d, vlakken: losVan(d.vlakken, geschat >= 0 ? [id] : []), gebouwen, omgeving }, id };
}

/**
 * De dakvorm van een gebouw, of de nok een kwart gedraaid (stap 4, keuze
 * Ricardo 19 november 2026: het dak teken je in Je huis, Zonnepanelen legt de
 * panelen erop). `id` is het blok zoals Je huis het tekent: `hoofd` is het
 * hoofdhuis. Wat de bewoner kiest, blijft (issue 143); de vlakken die erop
 * lagen, zoekt SunArc opnieuw. Null als het gebouw er niet is.
 */
export function gebouwDak(d: Daken, id: string, wat: { readonly dakvorm?: Dakvorm; readonly nok?: boolean }): Daken | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  // Een ander gebouw dat 'hoofd' heet, tekent Je huis als 'hoofd-2'.
  const g = id === 'hoofd' ? gebouwen.find((x) => x.soort === 'hoofdhuis') : (gebouwen.find((x) => x.id === id) ?? (id === 'hoofd-2' ? gebouwen.find((x) => x.id === 'hoofd') : undefined));
  if (!g) return null;
  const norm = (n: number): number => ((Math.round(n) % 360) + 360) % 360;
  const nieuw: Gebouw = wat.dakvorm
    ? { ...g, dakvorm: wat.dakvorm, dakBron: 'bewoner' }
    : { ...g, nokDeg: g.dakvorm === 'lessenaar' ? norm(g.nokDeg + 90) : (g.nokDeg + 90) % 180, dakBron: g.dakBron ?? 'bewoner' };
  return { ...d, vlakken: losVan(d.vlakken, [g.id]), gebouwen: gebouwen.map((x) => (x === g ? nieuw : x)) };
}

/**
 * Het dak bij een zelf getekend huis (stap 4, keuze Ricardo 19 november 2026:
 * Zonnepanelen legt de panelen op het dak uit Je huis). Zonder kaart is de
 * buitenkant zoals Vorm hem toont, die van de begane grond, de omtrek van het
 * hoofdhuis, van de bewoner. `tekening` is per etage in meters vanaf de hoek
 * van het hoofdhuis van nu; `etages` in de volgorde om te zoeken (de begane
 * grond eerst, dan wat er wel getekend is). Ligt de nieuwe hoek
 * ergens anders, dan zegt `u0`/`v0` hoeveel: de tekening schuift dan mee.
 * Null als er niets te doen is (een huis uit de kaart, nog niets getekend, of
 * het klopt al).
 */
export function huisUitTekening(d: Daken, tekening: unknown, etages: readonly string[]): { daken: Daken; u0: number; v0: number } | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const hoofd = gebouwen.find((g) => g.soort === 'hoofdhuis');
  if (!hoofd || hoofd.bron === 'kaart' || tekening == null || typeof tekening !== 'object') return null;
  const vakVan = (x: unknown): number[] | null => (Array.isArray(x) && x.length === 4 && x.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (x as number[]) : null);
  const vakkenVan = (lijst: unknown): number[][] => (Array.isArray(lijst) ? lijst.flatMap((r) => (r && typeof r === 'object' && Array.isArray((r as { vakken?: unknown }).vakken) ? ((r as { vakken: unknown[] }).vakken.map(vakVan).filter((v) => v != null) as number[][]) : [])) : []);
  // Wat in een ander deel ligt (een uitbouw, of een stuk dat de bewoner bij Vorm afknipte, besluit 374), hoort niet bij
  // het hoofdhuis: anders groeide het huis over elk deel heen dat erbij kwam.
  const delen = (delenVan(d, null)?.delen ?? []).map((x) => [ruitje(x.u), ruitje(x.v), ruitje(x.b), ruitje(x.d)] as const);
  const zonderDelen = (l: number[][]): number[][] => l.flatMap((x) => delen.reduce<Vak[]>((vk, m) => vk.flatMap((q) => vakkenMin([q], m)), [[ruitje(x[0]!), ruitje(x[1]!), ruitje(x[2]!), ruitje(x[3]!)]])).map((q) => [...q]);
  const vakken = etages.map((e) => zonderDelen(vakkenVan((tekening as Record<string, unknown>)[e]))).find((l) => l.length);
  if (!vakken) return null;
  const u0 = ruitje(Math.min(...vakken.map((v) => v[0]!)));
  const v0 = ruitje(Math.min(...vakken.map((v) => v[1]!)));
  const u1 = ruitje(Math.max(...vakken.map((v) => v[0]! + v[2]!)));
  const v1 = ruitje(Math.max(...vakken.map((v) => v[1]! + v[3]!)));
  if (u1 - u0 < 2 || v1 - v0 < 2) return null;
  const k = kaderVan(hoofd, voorkantVan(d));
  // Past de tekening nog precies om het hoofdhuis (ook een kopie van de kaartvorm, die geen rechthoek hoeft te zijn), dan blijft het zo, met zijn dakvlakken.
  const ruim = hoofd.omtrek.length === 4 ? 0.06 : 0.15;
  if (hoofd.bron === 'bewoner' && Math.abs(u0) <= ruim && Math.abs(v0) <= ruim && Math.abs(u1 - k.breed) <= ruim && Math.abs(v1 - k.diep) <= ruim) return null;
  const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
  const P = (u: number, v: number): Xy => [r2(k.oorsprong[0] + u * k.uAs[0] + v * k.vAs[0]), r2(k.oorsprong[1] + u * k.uAs[1] + v * k.vAs[1])];
  const omtrek = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  const zelfde = hoofd.bron === 'bewoner' && hoofd.omtrek.length === 4 && omtrek.every((p, i) => Math.hypot(p[0] - hoofd.omtrek[i]![0], p[1] - hoofd.omtrek[i]![1]) < 0.05);
  if (zelfde) return null;
  const { kaart: _kaart, ...rest } = hoofd;
  const nieuw: Gebouw = { ...rest, bron: 'bewoner', omtrek };
  return { daken: { ...d, vlakken: losVan(d.vlakken, [hoofd.id]), gebouwen: gebouwen.map((g) => (g === hoofd ? nieuw : g)) }, u0, v0 };
}

/** Op welke plek van Daken en panelen de panelen liggen als ze naar een gebouw van deze soort gaan. */
const PLEK_VAN_SOORT: Readonly<Record<GebouwSoort, DakPlek | null>> = { hoofdhuis: 'hoofddak', uitbouw: 'uitbouw', garage: 'garage', carport: 'carport', tuinhuis: 'tuinhuis', grond: 'grond', anders: null };

/** Er liggen panelen op het gebouw dat weg moet: waar liggen ze dan? `naar` zijn de andere gebouwen, het hoofdhuis als `hoofd`. */
export interface WegVraag {
  readonly vraag: 'panelen';
  readonly letters: readonly string[];
  readonly panelen: number;
  readonly naar: readonly string[];
}

/**
 * Een gebouw weer weg (niet het hoofdhuis). Wat van de kaart kwam, staat daarna weer grijs om het huis. Liggen er
 * panelen op, dan eerst de vraag waar ze dan liggen (besluit 373): `panelen` is het gebouw waar ze naartoe gaan
 * (`hoofd` voor het huis). SunArc zet er geen geschat gebouw meer voor neer. Null als het er niet is.
 */
export function gebouwWeg(d: Daken, id: string, panelen?: string): Daken | WegVraag | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const g = gebouwen.find((x) => x.id === id);
  if (!g || g.soort === 'hoofdhuis') return null;
  let vlakken = losVan(d.vlakken, [id]);
  const op = d.vlakken.filter((v) => v.gebouw === id || dt.plaats[v.letter]?.gebouw === id);
  if (op.length) {
    const naarId = (x: Gebouw) => (x.soort === 'hoofdhuis' ? 'hoofd' : x.id);
    const anderen = gebouwen.filter((x) => x !== g);
    if (panelen === undefined) return { vraag: 'panelen', letters: op.map((v) => v.letter), panelen: op.reduce((n, v) => n + panelenVan(v), 0), naar: anderen.map(naarId) };
    const doel = anderen.find((x) => naarId(x) === panelen);
    if (!doel) return null;
    const plek = PLEK_VAN_SOORT[doel.soort];
    vlakken = d.vlakken.map((v) => {
      if (!op.includes(v)) return v;
      const { kant: _k, ...rest } = v;
      return { ...rest, gebouw: doel.id, ...(plek ? { plek } : {}) };
    });
  }
  // Ook een gebouw dat de bewoner op maat trok, komt met de maat van de kaart terug in het grijs (ronde 2).
  const terug = g.kaartOmtrek ? [g.kaartOmtrek.map((p) => [p[0], p[1]] as Xy)] : g.bron === 'kaart' ? [g.omtrek.map((p) => [p[0], p[1]] as Xy)] : [];
  return { ...d, vlakken, gebouwen: gebouwen.filter((x) => x.id !== id && x.bij !== id), omgeving: [...dt.omgeving.map((o) => o.map((p) => [p[0], p[1]] as Xy)), ...terug].slice(0, 20) };
}

/**
 * Een gebouw een andere soort geven (stap 2 van het nieuwe Je huis), zoals een
 * uitbouw die eigenlijk de garage is. Het houdt zijn naam, omtrek en dak, dus
 * wat erin getekend is blijft staan. Daarna is het van de bewoner: een andere
 * voorkant of een verse kaart maakt er niet weer iets anders van. Null als het
 * gebouw er niet is, of het hoofdhuis is.
 */
export function gebouwSoort(d: Daken, id: string, wordt: SoortKeuze): Daken | null {
  const dt = dakTekening(d);
  const gebouwen = metGeschat(d, dt);
  const g = gebouwen.find((x) => x.id === id);
  if (!g || g.soort === 'hoofdhuis' || !(SOORT_KEUZES as readonly string[]).includes(wordt)) return null;
  // Een serre is een uitbouw van glas: zo hoort hij overal bij binnen, ook bij de regeling en de panelen.
  const { serre: _s, vleugel: _v, hoort, ...zonder } = g;
  // Binnen of buiten blijft alleen bij een garage, tuinhuis of carport.
  const blijft = hoort && (HOORT_SOORTEN as readonly string[]).includes(wordt);
  const nieuw: Gebouw = { ...zonder, soort: wordt === 'serre' ? 'uitbouw' : wordt, ...(wordt === 'serre' ? { serre: true as const } : {}), ...(blijft ? { hoort } : {}), bron: 'bewoner', ...(g.kaartOmtrek || g.bron !== 'kaart' ? {} : { kaartOmtrek: g.omtrek }) };
  // Een hoekje van dit deel wordt hetzelfde.
  return { ...d, gebouwen: gebouwen.map((x) => (x === g ? nieuw : x.bij === g.id ? { ...x, soort: nieuw.soort } : x)) };
}

/**
 * Hoort een garage, tuinhuis of carport binnen of buiten (Je huis › Vorm)?
 * Binnen: de ruimte staat bij Etages en kamers. Buiten: een vast vak op het
 * erf. Null zet het terug op vanzelf. Null terug als het gebouw er niet is of
 * een andere soort heeft.
 */
export function gebouwHoort(d: Daken, id: string, hoort: 'binnen' | 'buiten' | null): Daken | null {
  const gebouwen = metGeschat(d);
  const g = gebouwen.find((x) => x.id === id);
  if (!g || !(HOORT_SOORTEN as readonly string[]).includes(g.soort)) return null;
  const { hoort: _h, ...zonder } = g;
  const nieuw: Gebouw = hoort ? { ...zonder, hoort } : zonder;
  const mee = (x: Gebouw): Gebouw => {
    const { hoort: _w, ...rest } = x;
    return hoort ? { ...rest, hoort } : rest;
  };
  return { ...d, gebouwen: gebouwen.map((x) => (x === g ? nieuw : x.bij === g.id ? mee(x) : x)) };
}

/**
 * Is een uitbouw zo hoog als het huis (een vleugel, Je huis › Vorm › Hoogte)? Dan loopt hij door op de etages
 * erboven, en krijgt hij het dak van het huis dwars, dat erop aansluit. Null terug als het gebouw er niet is,
 * geen uitbouw is of een serre (glas, één laag).
 */
export function gebouwVleugel(d: Daken, id: string, aan: boolean): Daken | null {
  const gebouwen = metGeschat(d);
  const g = gebouwen.find((x) => x.id === id);
  if (!g || g.soort !== 'uitbouw' || g.serre) return null;
  const { vleugel: _v, ...zonder } = g;
  const nieuw: Gebouw = aan ? { ...zonder, vleugel: true, bron: 'bewoner' } : { ...zonder, bron: 'bewoner' };
  return { ...d, gebouwen: gebouwen.map((x) => (x === g ? nieuw : x)) };
}

/** Het dak van een vleugel: dat van het huis als het schuin is (anders een zadeldak), met de nok dwars op die van het huis. */
export function vleugelDak(dakHuis: Dakvorm, langsHuis: 'x' | 'y'): { dak: Dakvorm; nokLangs: 'x' | 'y' } {
  return { dak: dakHuis === 'schild' || dakHuis === 'zadel' ? dakHuis : 'zadel', nokLangs: langsHuis === 'x' ? 'y' : 'x' };
}

/** Of een gebouw bij het huis hoort (het vaste vak Huis op het erf, en kamers op de begane grond) of los buiten ligt. */
export function hoortBinnen(b: { readonly soort: string; readonly hoort?: 'binnen' | 'buiten' }, garageBinnen: boolean): boolean {
  if (b.hoort && (HOORT_SOORTEN as readonly string[]).includes(b.soort)) return b.hoort === 'binnen';
  if (['tuinhuis', 'carport', 'anders'].includes(b.soort)) return false;
  return b.soort !== 'garage' || garageBinnen;
}

/* ------------------------------------------------------------------ ronde 2 versie 2: de plattegrond buiten Nederland, en de straat */

/** Opnieuw kijken bij de plattegrond zonder 3D-kaart: wat het gebouw zegt, alleen waar nog niets stond; een dak van de bewoner blijft. */
function labelsVernieuwd(d: Daken, osm: KaartHuis | null): Daken | null {
  const lab = osm?.stand === 'huis' ? osm.labels : undefined;
  const huis = (d.gebouwen ?? []).find((g) => g.soort === 'hoofdhuis' && g.bron === 'kaart');
  if (!lab || !huis) return null;
  const nieuwHuis: Gebouw = {
    ...huis,
    ...(lab.dak && huis.dakBron !== 'bewoner' ? { dakvorm: lab.dak, dakBron: 'kaart' as const } : {}),
    ...(huis.hoogteNok == null && lab.nok != null ? { hoogteNok: lab.nok } : {}),
    ...(huis.hoogteGoot == null && lab.goot != null ? { hoogteGoot: lab.goot } : {}),
    ...(huis.lagen == null && lab.lagen != null ? { lagen: lab.lagen } : {}),
  };
  const nieuw: Daken = { ...d, gebouwen: (d.gebouwen ?? []).map((g) => (g === huis ? nieuwHuis : g)) };
  return JSON.stringify(nieuw) === JSON.stringify(d) ? null : nieuw;
}

export type StraatKant = 'voor' | 'links' | 'rechts' | 'achter';

/** De assen van het hoofdhuis zoals Je huis ze tekent; null zonder hoofdhuis met een omtrek. */
export function assenVan(d: Daken): Kader | null {
  // Zoals Je huis tekent: het hoofdhuis opgeknipt uit het gebouw van de kaart.
  const hoofd = dakTekening(d).gebouwen.find((g) => g.soort === 'hoofdhuis');
  return hoofd && hoofd.omtrek.length >= 3 ? kaderVan(hoofd, voorkantVan(d)) : null;
}

/** Aan welke kant van het huis een richting ligt, zoals de tekening hem nu toont: de straat staat onder (voor). */
export function kantVan(k: Kader, richtingDeg: number): StraatKant {
  const r = richting(richtingDeg);
  const u = r[0] * k.uAs[0] + r[1] * k.uAs[1];
  const v = r[0] * k.vAs[0] + r[1] * k.vAs[1];
  return Math.abs(u) > Math.abs(v) ? (u > 0 ? 'rechts' : 'links') : v > 0 ? 'achter' : 'voor';
}

/** De straten bij het huis met de kant waar ze nu liggen. Leeg zonder straten of hoofdhuis. */
export function stratenMetKant(d: Daken): { kant: StraatKant; afstand: number; adres: boolean }[] {
  const k = assenVan(d);
  return k ? (d.straten ?? []).map((s) => ({ kant: kantVan(k, s.richtingDeg), afstand: s.afstand, adres: s.adres })) : [];
}

/**
 * Staat een getekend huis gedraaid (besluit 362)? Dan ligt de straat van het
 * adres aan een andere kant dan de voorkant, terwijl de voorkant nooit bekend
 * was. Ook wie eerder Laat zo koos: toen kon het huis niet draaien. Alleen
 * bij een huis van de kaart. Anders null.
 */
export function staatGedraaid(d: Daken): Exclude<StraatKant, 'voor'> | null {
  if (voorkantVan(d) != null || bronVanDaken(d.gebouwen ?? []) === 'zelf') return null;
  const adres = stratenMetKant(d).find((s) => s.adres);
  return adres && adres.kant !== 'voor' ? adres.kant : null;
}

/**
 * De straat aan een kant van het huis zetten (ronde 2 versie 2, keuze Ricardo
 * 20 november 2026: de straat van het adres onder, met Klopt dit?). `voor`
 * bevestigt wat er staat, en legt die voorkant vast als hij nog niet bekend
 * was: dan vraagt Je huis niet opnieuw om te draaien. Een andere kant draait
 * de voorkant daarheen: de voorgevel kijkt dan die kant op, en de garage en
 * het schuurtje worden opnieuw bepaald (`naVoorkant`). Null zonder hoofdhuis.
 */
export function straatKies(d: Daken, kant: StraatKant): Daken | null {
  const k = assenVan(d);
  if (!k) return null;
  const naar = (as: Xy): number => Math.round(((Math.atan2(as[0], as[1]) / RAD) % 360 + 360) % 360) % 360;
  if (kant === 'voor') return { ...d, straatBevestigd: true, ...(d.voorgevelDeg == null && voorkantVan(d) == null && bronVanDaken(d.gebouwen ?? []) !== 'zelf' ? { tekenVoorDeg: naar([-k.vAs[0], -k.vAs[1]]) } : {}) };
  // De voorgevel kijkt van het huis af: voor is -v, achter +v, links -u, rechts +u.
  const as: Xy = kant === 'achter' ? k.vAs : kant === 'rechts' ? k.uAs : kant === 'links' ? [-k.uAs[0], -k.uAs[1]] : [-k.vAs[0], -k.vAs[1]];
  return naVoorkant({ ...d, voorgevelDeg: naar(as), straatBevestigd: true });
}
