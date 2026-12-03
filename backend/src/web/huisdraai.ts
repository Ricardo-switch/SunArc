/**
 * Het huis draaien als er al getekend is (besluit 362).
 *
 * De tekening staat in meters vanaf de linker voorhoek van het hoofdhuis. Een
 * andere voorkant verlegt die hoek, altijd met kwartslagen. Eerst weigerde Je
 * huis dat zodra er iets getekend was, en bleef een huis met de verkeerde
 * voorkant voor altijd gedraaid staan. Nu draait alles mee: het dak, Buiten met
 * de plekken van de apparaten, en binnen wat de bewoner kiest:
 *
 * - `mee`: de kamers draaien mee en houden hun muren op de kaart;
 * - `blijven`: ze houden hun plek ten opzichte van de straat, en vallen op de
 *   nieuwe vorm. Dat past als ze getekend zijn voordat de kaart gekozen werd.
 *
 * Alles hier is zuiver.
 */

import type { Daken, EigenKapel } from './daken.js';
import { assenVan, bronVanDaken, bronVorm, GEBOUW_OP_ERF, hoortBinnen, HUIS_OP_ERF, straatKies, voorkantVan, woningUitMuren, type Blok, type Kader, type Opening, type StraatKant, type TekenRuimte, type TrapRichting, type Vak, type ZoneLijn } from './huistekening.js';
import { vakMin } from './kadaster.js';
import type { Layout } from './layout.js';

export const KAMER_KEUZES = ['blijven', 'mee'] as const;
export type KamerKeuze = (typeof KAMER_KEUZES)[number];

const m1 = (n: number): number => Math.round(n * 10) / 10 + 0;

/** Een draai van de oude naar de nieuwe assen: hoeveel kwartslagen, en de maat van het hoofdhuis ervoor, op ruitjes. */
export interface Draai {
  readonly kwart: 0 | 1 | 2 | 3;
  readonly breed: number;
  readonly diep: number;
}

/** De draai tussen twee voorkanten van hetzelfde hoofdhuis. */
export function draaiTussen(van: Kader, naar: Kader): Draai {
  const in_ = (a: readonly [number, number]) => naar.uAs[0] * a[0] + naar.uAs[1] * a[1];
  const [u, v] = [in_(van.uAs), in_(van.vAs)];
  const kwart = Math.abs(u) >= Math.abs(v) ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3;
  return { kwart, breed: m1(van.breed), diep: m1(van.diep) };
}

/** Een punt in de nieuwe assen. */
export function draaiPunt({ kwart, breed, diep }: Draai, u: number, v: number): [number, number] {
  return kwart === 0 ? [u, v] : kwart === 1 ? [v, breed - u] : kwart === 2 ? [breed - u, diep - v] : [diep - v, u];
}

/** Een richting in de nieuwe assen, zonder de verschuiving. */
const draaiPijl = (d: Draai, u: number, v: number): [number, number] => {
  const [a, b] = [draaiPunt(d, 0, 0), draaiPunt(d, u, v)];
  return [b[0] - a[0] + 0, b[1] - a[1] + 0];
};

export function draaiVak(d: Draai, [u, v, b, h]: Vak): Vak {
  const [p, q] = [draaiPunt(d, u, v), draaiPunt(d, u + b, v + h)];
  return [m1(Math.min(p[0], q[0])), m1(Math.min(p[1], q[1])), m1(Math.abs(p[0] - q[0])), m1(Math.abs(p[1] - q[1]))];
}

const PIJL: Readonly<Record<TrapRichting, readonly [number, number]>> = { n: [0, 1], z: [0, -1], o: [1, 0], w: [-1, 0] };

/** De ruimtes van een etage; een trap gaat nog steeds dezelfde kant op omhoog. */
export const draaiRuimtes = (d: Draai, lijst: readonly TekenRuimte[]): TekenRuimte[] =>
  lijst.map((r) => {
    const naar = r.omhoog ? draaiPijl(d, ...PIJL[r.omhoog]) : null;
    const omhoog = naar ? (Object.keys(PIJL) as TrapRichting[]).find((k) => PIJL[k][0] === naar[0] && PIJL[k][1] === naar[1]) : undefined;
    return { ...r, ...(omhoog ? { omhoog } : {}), vakken: r.vakken.map((v) => draaiVak(d, v)) };
  });

/** Een deur of raam: de muurlijn, en aan welk eind het scharnier zit en naar welke kant hij draait. */
export function draaiOpening(d: Draai, o: Opening): Opening {
  const punt = (langs: number) => (o.as === 'u' ? draaiPunt(d, o.op, langs) : draaiPunt(d, langs, o.op));
  const [p, q] = [punt(o.van), punt(o.tot)];
  const as = d.kwart % 2 ? (o.as === 'u' ? 'v' : 'u') : o.as;
  const [vast, langs] = as === 'u' ? ([0, 1] as const) : ([1, 0] as const);
  const om = q[langs] < p[langs];
  const eind = (x: 'van' | 'tot') => (om ? (x === 'van' ? 'tot' : 'van') : x);
  const haaks = o.as === 'u' ? draaiPijl(d, 1, 0) : draaiPijl(d, 0, 1);
  return {
    ...o,
    as,
    op: m1(p[vast]),
    van: m1(Math.min(p[langs], q[langs])),
    tot: m1(Math.max(p[langs], q[langs])),
    ...(o.scharnier ? { scharnier: eind(o.scharnier) } : {}),
    ...(o.schuift ? { schuift: eind(o.schuift) } : {}),
    ...(o.kant ? { kant: haaks[vast] > 0 ? o.kant : ((o.kant * -1) as 1 | -1) } : {}),
  };
}

/** De zonelijn; `om` als de eerste zone (links of voor de lijn) daarna aan de andere kant ligt. */
export function draaiZoneLijn(d: Draai, z: ZoneLijn): { lijn: ZoneLijn; om: boolean } {
  const as = d.kwart % 2 ? (z.as === 'u' ? 'v' : 'u') : z.as;
  const i = as === 'u' ? 0 : 1;
  const [p, pijl] = z.as === 'u' ? [draaiPunt(d, z.op, 0), draaiPijl(d, 1, 0)] : [draaiPunt(d, 0, z.op), draaiPijl(d, 0, 1)];
  return { lijn: { as, op: m1(p[i]) }, om: pijl[i] < 0 };
}

/** De dakkapellen van de bewoner: ze liggen op een kant van het dak, en die kanten heten na de draai anders. */
export function draaiKapellen(d: Draai, lijst: readonly EigenKapel[], nokLangs: 'x' | 'y'): EigenKapel[] {
  return lijst.map((k) => {
    const punt = (a: number) => (nokLangs === 'x' ? draaiPunt(d, a, k.kant ? d.diep : 0) : draaiPunt(d, k.kant ? d.breed : 0, a));
    const [p, q] = [punt(k.van), punt(k.tot)];
    const langsU = (nokLangs === 'x') === (d.kwart % 2 === 0);
    const [langs, dwars] = langsU ? ([0, 1] as const) : ([1, 0] as const);
    return { ...k, kant: p[dwars] > 0.05 ? 1 : 0, van: m1(Math.min(p[langs], q[langs])), tot: m1(Math.max(p[langs], q[langs])) };
  });
}

/** De dakkapellen van het hoofdhuis in de nieuwe assen; `nokLangs` is hoe de nok voor de draai lag. */
export const draaiDakkapellen = (daken: Daken, d: Draai, nokLangs: 'x' | 'y'): Daken =>
  !daken.gebouwen?.some((g) => g.soort === 'hoofdhuis' && g.dakkapellen?.length)
    ? daken
    : { ...daken, gebouwen: daken.gebouwen.map((g) => (g.soort === 'hoofdhuis' && g.dakkapellen ? { ...g, dakkapellen: draaiKapellen(d, g.dakkapellen, nokLangs) } : g)) };

/* ------------------------------------------------------------------ de kamers op de nieuwe vorm */

const alsVak = (b: Pick<Blok, 'u' | 'v' | 'b' | 'd'>): Vak => [b.u, b.v, b.b, b.d];

/** Wat van een vak binnen een ander valt, of niets. */
function samen([u, v, b, d]: Vak, [p, q, r, s]: Vak): Vak[] {
  const [a0, b0, a1, b1] = [Math.max(u, p), Math.max(v, q), Math.min(u + b, p + r), Math.min(v + d, q + s)];
  return a1 - a0 >= 0.1 && b1 - b0 >= 0.1 ? [[m1(a0), m1(b0), m1(a1 - a0), m1(b1 - b0)]] : [];
}

const zonder = (vakken: readonly Vak[], weg: readonly Vak[]): Vak[] => weg.reduce<Vak[]>((over, w) => over.flatMap((x) => vakMin(x, w)), [...vakken]);

/** Deze plekken uit de ruimtes; een ruimte die niets overhoudt, valt weg. */
const uitgeknipt = (lijst: readonly TekenRuimte[], weg: readonly Vak[]): TekenRuimte[] =>
  weg.length ? lijst.map((r) => ({ ...r, vakken: zonder(r.vakken, weg) })).filter((r) => r.vakken.length > 0) : [...lijst];

/** De ruimtes op een andere vorm: wat erbuiten ligt valt weg, en wat leeg blijft is een vak zonder naam. */
export function opVorm(lijst: readonly TekenRuimte[], vorm: readonly Vak[]): TekenRuimte[] {
  const geknipt = lijst.map((r) => ({ ...r, vakken: r.vakken.flatMap((x) => vorm.flatMap((w) => samen(x, w))) })).filter((r) => r.vakken.length > 0);
  const leeg = zonder(vorm, geknipt.flatMap((r) => r.vakken));
  return leeg.length ? [...geknipt, { vakken: leeg }] : geknipt;
}

/** Wat er na de draai staat, in meters vanaf de nieuwe hoek van het hoofdhuis. */
export interface NieuweVorm {
  readonly blokken: readonly Blok[];
  /** De gebouwen van voor de draai: wat toen al los op het erf stond, is al getekend. */
  readonly eerder: readonly Blok[];
  /** Hoe een garage en een schuurtje heten die er op Buiten bij komen. */
  readonly namen: { readonly garage: string; readonly schuur: string };
  /** Is er een etage Buiten? Dan ligt wat los in de tuin staat daar, en niet op de begane grond. */
  readonly metErf: boolean;
  /** Is de garage een kamer binnen? Dan hoort hij bij het huis. */
  readonly garageBinnen: boolean;
  readonly beneden: string;
  readonly buiten: string;
  /** De etages boven de begane grond: daar loopt een vleugel (zo hoog als het huis) door, niet in een kelder. */
  readonly erboven?: readonly string[];
}

/** Wat buiten ligt en niet bij het huis hoort, zoals de tekentafel het verdeelt (`losBuiten` in kit/huistekenen.js). */
const isLos = (b: Pick<Blok, 'soort' | 'hoort'>, garageBinnen: boolean): boolean => !hoortBinnen(b, garageBinnen);
/** Een garage, tuinhuis of carport die buiten ligt, is op het erf een vast vak met zijn naam. */
const alsVast = (b: Pick<Blok, 'soort'>): boolean => ['garage', 'tuinhuis', 'carport'].includes(b.soort);

/**
 * De vormen per etage na de draai: de begane grond krijgt het huis met wat
 * eraan zit, de etages erboven het hoofdhuis met een vleugel, een kelder
 * alleen het hoofdhuis. `los` ligt op Buiten.
 */
function vormen(n: NieuweVorm): { beneden: Vak[]; hoofd: Vak[]; boven: Vak[]; huis: Vak[]; los: Vak[] } {
  const los = n.blokken.filter((b) => isLos(b, n.garageBinnen));
  const huis = n.blokken.filter((b) => !los.includes(b));
  return {
    beneden: (n.metErf ? huis : n.blokken).map(alsVak),
    hoofd: n.blokken.filter((b) => b.soort === 'hoofdhuis').map(alsVak),
    boven: n.blokken.filter((b) => b.soort === 'hoofdhuis' || b.vleugel).map(alsVak),
    huis: huis.map(alsVak),
    los: los.map(alsVak),
  };
}

/** De vorm van een etage na de draai: de begane grond, een etage erboven (met een vleugel) of een kelder. */
const vormOp = (n: NieuweVorm, v: ReturnType<typeof vormen>, etage: string): Vak[] => (etage === n.beneden ? v.beneden : n.erboven?.includes(etage) ? v.boven : v.hoofd);

/** De ruimtes van een etage na de draai. */
export function draaiEtage(etage: string, lijst: readonly TekenRuimte[], d: Draai, kamers: KamerKeuze, n: NieuweVorm): TekenRuimte[] {
  const v = vormen(n);
  if (etage === n.buiten) {
    /*
     * Het huis is op het erf precies het huis: anders begint Buiten op de
     * tekentafel opnieuw. Een garage, tuinhuis of carport die los staat, is
     * een vast vak met zijn eigen naam, precies het gebouw. Wat er nu pas los
     * op het erf staat en iets anders is, krijgt een vak met de naam schuur.
     * Wat er al los stond, is al getekend en draait gewoon mee.
     */
    const los = n.blokken.filter((b) => isLos(b, n.garageBinnen));
    const vast = los.filter(alsVast);
    const nieuw = los.filter((b) => !alsVast(b) && !n.eerder.some((e) => e.id === b.id && isLos(e, n.garageBinnen)));
    const rest = draaiRuimtes(d, lijst.filter((r) => r.kamer !== HUIS_OP_ERF && !r.kamer?.startsWith(GEBOUW_OP_ERF)));
    return [
      { kamer: HUIS_OP_ERF, vakken: zonder(v.huis, v.los) },
      ...uitgeknipt(rest, [...v.huis, ...[...vast, ...nieuw].map(alsVak)]),
      ...vast.map((b): TekenRuimte => ({ kamer: `${GEBOUW_OP_ERF}${b.id}`, vakken: [alsVak(b)] })),
      ...nieuw.map((b): TekenRuimte => ({ naam: n.namen.schuur, soort: 'berging', vakken: [alsVak(b)] })),
    ];
  }
  const vorm = vormOp(n, v, etage);
  if (kamers === 'blijven') return opVorm(lijst, vorm);
  const gedraaid = draaiRuimtes(d, lijst);
  // Hoort de garage nu bij Buiten, dan ligt hij niet meer op de begane grond: de kamers stoppen dan bij de muren van het huis.
  const opLos = n.metErf && etage === n.beneden && gedraaid.some((r) => r.vakken.some((x) => v.los.some((w) => samen(x, w).length > 0)));
  return opLos ? opVorm(gedraaid, vorm) : gedraaid;
}

/**
 * De hele indeling na de draai. Wat niet van de voorkant afhangt, blijft zoals
 * het is; de muren tegen de buren zet de aanroeper, want die komen van de kaart.
 */
export function draaiIndeling(l: Layout, d: Draai, kamers: KamerKeuze, n: NieuweVorm): Layout {
  const draait = (etage: string) => etage === n.buiten || kamers === 'mee';
  const v0 = vormen(n);
  const opVloer = (etage: string, u: number, v: number) => etage === n.buiten || vormOp(n, v0, etage).some((x) => u >= x[0] && v >= x[1] && u <= x[0] + x[2] && v <= x[1] + x[3]);
  const apparaten = Object.fromEntries(
    Object.entries(l.apparaten).map(([id, a]) => {
      if (!a.plek) return [id, a];
      const [u, v] = draait(a.plek.etage) ? draaiPunt(d, a.plek.u, a.plek.v) : [a.plek.u, a.plek.v];
      // Valt hij nu buiten het huis, dan kiest de tekening weer een plek in zijn kamer.
      if (!draait(a.plek.etage) && !opVloer(a.plek.etage, u, v)) {
        const { plek: _plek, raam: _raam, ...rest } = a;
        return [id, rest];
      }
      return [id, { ...a, plek: { etage: a.plek.etage, u: Math.round(u * 100) / 100 + 0, v: Math.round(v * 100) / 100 + 0 } }];
    }),
  );
  return {
    ...l,
    apparaten,
    kamers: l.kamers.map((k) => {
      if (!k.zoneLijn || !draait(k.etage)) return k;
      const { lijn, om } = draaiZoneLijn(d, k.zoneLijn);
      return { ...k, zoneLijn: lijn, ...(om ? { zones: [...k.zones].reverse() } : {}) };
    }),
    ...(l.plattegrond ? { plattegrond: Object.fromEntries(Object.entries(l.plattegrond).map(([e, lijst]) => [e, lijst.length ? draaiEtage(e, lijst, d, kamers, n) : lijst])) } : {}),
    ...(l.openingen ? { openingen: Object.fromEntries(Object.entries(l.openingen).map(([e, lijst]) => [e, draait(e) ? lijst.map((o) => draaiOpening(d, o)) : lijst])) } : {}),
  };
}

/** Wat er uit een draai komt: de daken en de indeling om te bewaren, en de gebouwen van de nieuwe vorm. */
export interface Gedraaid {
  readonly daken: Daken;
  readonly layout: Layout;
  readonly blokken: readonly Blok[];
}

/**
 * Het huis met de straat aan `kant` onderaan, en alles wat getekend is mee.
 * Kent de 3D-kaart de dakhoogtes, dan komen de soort en de muren tegen de
 * buren daarvandaan: wat er stond, hoorde bij de verkeerde voorkant. Anders
 * stelt Je huis ze opnieuw voor. Null bij een huis dat niet van de kaart komt.
 */
export function draaiHuis(daken: Daken, layout: Layout, kant: Exclude<StraatKant, 'voor'>, kamers: KamerKeuze, n: Omit<NieuweVorm, 'blokken' | 'eerder'>, lagen: number): Gedraaid | null {
  const van = assenVan(daken);
  const gekozen = bronVanDaken(daken.gebouwen ?? []) === 'zelf' ? null : straatKies(daken, kant);
  const naar = gekozen ? assenVan(gekozen) : null;
  if (!van || !gekozen || !naar) return null;
  const d = draaiTussen(van, naar);
  const eerder = bronVorm(daken, voorkantVan(daken), layout.woning, lagen).blokken;
  const nok = eerder.find((b) => b.soort === 'hoofdhuis')?.nokLangs ?? 'x';
  const nieuw = draaiDakkapellen(gekozen, d, nok);
  const blokken = bronVorm(nieuw, voorkantVan(nieuw), layout.woning, lagen).blokken;
  const gedraaid = draaiIndeling(layout, d, kamers, { ...n, blokken, eerder });
  if (layout.woning === 'appartement') return { daken: nieuw, layout: gedraaid, blokken };
  const kaart = woningUitMuren(nieuw);
  const { buren: _buren, burenDeel: _deel, burenKoud: _koud, woningGezien: _gezien, woningGezienStraat: _straat, ...rest } = gedraaid;
  return { daken: nieuw, layout: kaart?.met === 'hoogtes' ? { ...rest, woning: kaart.soort, buren: kaart.buren, woningGezien: true, woningGezienStraat: true } : rest, blokken };
}
