/**
 * Welke muren van een huis tegen een ander huis staan (besluit 362, versie 2).
 * Op de kaart is een pand vaak het huis met de garage en de uitbouw samen; aan
 * de omtrek alleen zie je dus niet of er een woning of een garage tegenaan
 * staat. De 3D-kaart kent van elk dakvlak de hoogte. Een muur telt alleen als
 * aan beide kanten het hoofddeel van een woning staat.
 *
 * Zonder dakhoogtes (OpenStreetMap, of buiten Nederland) telt de hele omtrek,
 * en wijst de bewoner zelf zijn garage aan.
 *
 * Alles in meters vanaf de plek (x oost, y noord), los van waar de voorkant
 * is. Zuiver: geen kaart, geen netwerk.
 */
import { binnenOmtrek, dwars, oppervlak } from './daken-tekening.js';
import type { Xy } from './daken.js';

/** Een gebouw om naar te kijken: de omtrek, en van de 3D-kaart de dakvlakken. */
export interface MuurGebouw {
  readonly omtrek: readonly Xy[];
  readonly vlakken?: readonly { readonly m2: number; readonly vorm?: readonly Xy[]; readonly hoog?: readonly [number, number] }[];
}

/** Een stuk muur waar het huis tegen een ander huis staat. */
export interface Woonmuur {
  readonly a: Xy;
  readonly b: Xy;
  /** Tegen welk huis: 0 voor het eerste, 1 voor het tweede, enzovoort. */
  readonly buur: number;
  /** Staat dat huis zelf ook weer tegen een ander huis? Dan staat dit huis in een rij. */
  readonly verder: boolean;
}

/** Vanaf deze hoogte heeft een gebouw een verdieping, en is een lager deel een garage of uitbouw. */
const VERDIEPING = 4.5;
/** Zoveel lager dan de top hoort nog bij het hoofddeel (een dakkapel, een lagere nok). */
const LAGER = 2;
/** Zo lang moet een gedeelde muur zijn. */
const MUUR = 2;
const STAP = 0.25;
/** Zover van de muur kijkt hij welk deel daar staat: de omtrek en de dakvlakken liggen een paar decimeter uit elkaar. */
const ERIN = 0.6;

/**
 * De dakvlakken van het hoofddeel: alles wat tot dicht bij de top van de grote
 * vlakken reikt. Null zonder dakhoogtes, of als het gebouw geen verdieping
 * heeft: dan is de hele omtrek het huis (een bungalow).
 */
export function hoofddeel(g: MuurGebouw): (readonly Xy[])[] | null {
  const met = (g.vlakken ?? []).flatMap((v) => (v.vorm && v.vorm.length >= 3 && v.hoog ? [{ m2: v.m2, vorm: v.vorm, hoog: v.hoog[1] }] : []));
  const grootste = Math.max(0, ...met.map((v) => v.m2));
  const top = Math.max(0, ...met.filter((v) => v.m2 >= 0.2 * grootste).map((v) => v.hoog));
  if (top < VERDIEPING) return null;
  return met.filter((v) => v.hoog >= Math.max(VERDIEPING, top - LAGER)).map((v) => v.vorm);
}

interface Deel {
  readonly omtrek: readonly Xy[];
  readonly hoofd: (readonly Xy[])[] | null;
  readonly woning: boolean;
}

/** Met een hoofddeel is het een woning vanaf 25 m² daarvan, anders vanaf 40 m² omtrek: een schuur of garage is geen buurhuis. */
function deelVan(g: MuurGebouw): Deel {
  const hoofd = hoofddeel(g);
  const woning = hoofd ? hoofd.reduce((n, v) => n + oppervlak(v), 0) >= 25 : oppervlak(g.omtrek) >= 40;
  return { omtrek: g.omtrek, hoofd, woning };
}

const staatEr = (d: Deel, x: number, y: number) => (d.hoofd ? d.hoofd.some((v) => binnenOmtrek([x, y], v)) : binnenOmtrek([x, y], d.omtrek));

function totMuur(x: number, y: number, r: readonly Xy[]): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = [r[i]!, r[(i + 1) % r.length]!];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  }
  return best;
}

/** De stukken muur waar het hoofddeel van `a` tegen dat van `b` staat. */
function gedeeld(a: Deel, b: Deel): { a: Xy; b: Xy }[] {
  const uit: { a: Xy; b: Xy }[] = [];
  // Staan ze meer dan een meter uit elkaar, dan is er niets te meten.
  for (const as of [0, 1] as const) {
    const [pa, pb] = [a.omtrek.map((q) => q[as]), b.omtrek.map((q) => q[as])];
    if (Math.min(...pa) > Math.max(...pb) + 1 || Math.min(...pb) > Math.max(...pa) + 1) return uit;
  }
  const r = a.omtrek;
  for (let i = 0; i < r.length; i++) {
    const [p, q] = [r[i]!, r[(i + 1) % r.length]!];
    const lengte = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (lengte < 0.1) continue;
    const [tx, ty] = [(q[0] - p[0]) / lengte, (q[1] - p[1]) / lengte];
    const n = Math.max(1, Math.ceil(lengte / STAP));
    // De loodlijn naar buiten: de kant waar je niet in de omtrek staat.
    const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const s = binnenOmtrek([mx + ty * 0.05, my - tx * 0.05], r) ? -1 : 1;
    const [nx, ny] = [ty * s, -tx * s];
    let van: number | null = null;
    let tot = 0;
    const klaar = () => {
      if (van != null) uit.push({ a: [p[0] + tx * van, p[1] + ty * van], b: [p[0] + tx * tot, p[1] + ty * tot] });
      van = null;
    };
    for (let k = 0; k < n; k++) {
      const op = ((k + 0.5) / n) * lengte;
      const [x, y] = [p[0] + tx * op, p[1] + ty * op];
      const af = totMuur(x, y, b.omtrek);
      const raak = af <= 0.5 && staatEr(a, x - nx * ERIN, y - ny * ERIN) && staatEr(b, x + nx * (ERIN + af), y + ny * (ERIN + af));
      if (!raak) {
        klaar();
        continue;
      }
      if (van == null) van = (k / n) * lengte;
      tot = ((k + 1) / n) * lengte;
    }
    klaar();
  }
  return uit;
}

const lang = (s: readonly { a: Xy; b: Xy }[]) => s.reduce((n, x) => n + Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]), 0);
const rond = (p: Xy): Xy => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];

/** Een dakvlak van het huis of een gebouw dat ertegenaan staat, voor het vooraanzicht. */
export interface RijDeel {
  /** Van jou (0), of van een gebouw ernaast (1, 2, …). */
  readonly wie: number;
  readonly vorm: readonly Xy[];
  readonly laag: number;
  readonly hoog: number;
  /** Hoort het bij het hoofddeel (het huis), of is het een lage garage of uitbouw? */
  readonly hoofd: boolean;
}

/** Wat de kaart van de buren zegt (besluit 362): bewaard bij de daken, in meters, zonder namen. */
export interface Woonmuren {
  /** Uit de dakhoogtes van de 3D-kaart, of alleen uit de omtrek. */
  readonly met: 'hoogtes' | 'omtrek';
  /** De muren tegen een ander huis; leeg: het huis staat los. */
  readonly muren: readonly Woonmuur[];
  /** Waar het pand een ander huis raakt, maar niet met het huis zelf: een garage of uitbouw. */
  readonly laag: readonly { readonly a: Xy; readonly b: Xy }[];
  /** De daken van de rij, voor het vooraanzicht. Alleen met hoogtes. */
  readonly rij?: readonly RijDeel[];
}

/** Hooguit zoveel stukken muur en dakvlakken bewaren. */
export const MAX_MUREN = 24;
export const MAX_RIJ = 24;

/**
 * De muren van het huis tegen andere huizen, elk buurhuis vanaf twee meter
 * muur, en waar alleen een laag deel een ander huis raakt. Met dakhoogtes van
 * het huis zelf ook de daken van de rij.
 */
export function woonmuren(huis: MuurGebouw, omgeving: readonly MuurGebouw[]): Woonmuren {
  const eigen = deelVan(huis);
  const alle = omgeving.filter((g) => g.omtrek.length >= 3);
  const anderen = alle.map((g) => ({ g, d: deelVan(g) })).filter((x) => x.d.woning);
  const heel = (d: Deel): Deel => ({ ...d, hoofd: null });
  const muren: Woonmuur[] = [];
  const laag: { a: Xy; b: Xy }[] = [];
  let buur = 0;
  for (const { d } of anderen) {
    const stukken = gedeeld(eigen, d);
    if (lang(stukken) >= MUUR) {
      const verder = anderen.some((x) => x.d !== d && lang(gedeeld(d, x.d)) >= MUUR);
      for (const s of stukken) muren.push({ a: rond(s.a), b: rond(s.b), buur, verder });
      buur++;
    } else {
      const raak = gedeeld(heel(eigen), heel(d));
      if (lang(raak) >= MUUR) for (const s of raak) laag.push({ a: rond(s.a), b: rond(s.b) });
    }
  }
  const metHoogtes = (huis.vlakken ?? []).some((v) => v.vorm && v.hoog);
  const uit = { met: metHoogtes ? ('hoogtes' as const) : ('omtrek' as const), muren: muren.slice(0, MAX_MUREN), laag: laag.slice(0, MAX_MUREN) };
  if (!metHoogtes) return uit;
  // Voor het vooraanzicht: het huis en elk gebouw dat het pand raakt (ook een garage), de grootste dakvlakken.
  const tegen = alle.filter((g) => lang(gedeeld(heel(eigen), heel(deelVan(g)))) >= 1).slice(0, 4);
  const delen = [huis, ...tegen].flatMap((g, wie): (RijDeel & { m2: number })[] => {
    const hoofd = hoofddeel(g);
    return (g.vlakken ?? []).flatMap((v) => (v.vorm && v.vorm.length >= 3 && v.hoog && v.m2 >= 3 ? [{ wie, vorm: v.vorm.map(rond), laag: v.hoog[0], hoog: v.hoog[1], hoofd: !hoofd || hoofd.includes(v.vorm), m2: v.m2 }] : []));
  });
  const rij = delen.sort((a, b) => a.wie - b.wie || b.m2 - a.m2).slice(0, MAX_RIJ).map(({ m2: _m, ...x }) => x);
  return { ...uit, ...(rij.length ? { rij } : {}) };
}

/* ------------------------------------------------------------ van voren */

/** Een stuk van de rij van voren: van links naar rechts, met de goot en de nok. */
export interface AanzichtDeel {
  readonly eigen: boolean;
  readonly hoofd: boolean;
  readonly breed: number;
  readonly goot: number;
  readonly nok: number;
  /** Staat hier een huis tegen een huis, met het volgende stuk? */
  readonly muur?: true;
}

/**
 * De rij van voren, zoals je hem vanaf de straat ziet. Elke kwart meter langs
 * de voorgevel: van wie staat daar het hoogste dak. Het hoofddeel telt waar het
 * over minstens de helft van zijn diepte ligt, zoals bij `knipLaag`. `naar` zet een punt van de
 * kaart om naar u (langs de voorgevel) en v (naar achteren). Van een gebouw ernaast hooguit `BUUR_BREED`
 * meter. Leeg zonder daken.
 */
export function vooraanzicht(rij: readonly RijDeel[], naar: (p: Xy) => readonly [number, number]): AanzichtDeel[] {
  const delen = rij.map((r) => ({ ...r, uv: r.vorm.map(naar) })).map((r) => ({ ...r, van: Math.min(...r.uv.map((p) => p[0])), tot: Math.max(...r.uv.map((p) => p[0])) }));
  const diepte = (wie: number, u: number) => delen.reduce((n, r) => (r.wie === wie && r.hoofd ? n + dwars(r.uv, 0, u) : n), 0);
  const diepst = new Map<number, number>();
  for (const r of delen) if (r.hoofd) for (let u = r.van + STAP / 2; u < r.tot; u += STAP) diepst.set(r.wie, Math.max(diepst.get(r.wie) ?? 0, diepte(r.wie, u)));
  const eigen = delen.filter((r) => r.wie === 0);
  if (!eigen.length) return [];
  const BUUR_BREED = 10;
  const [e0, e1] = [Math.min(...eigen.map((r) => r.van)), Math.max(...eigen.map((r) => r.tot))];
  const [van, tot] = [Math.max(e0 - BUUR_BREED, Math.min(...delen.map((r) => r.van))), Math.min(e1 + BUUR_BREED, Math.max(...delen.map((r) => r.tot)))];
  const stukken: { wie: number; hoofd: boolean; n: number; goten: number[]; noks: number[] }[] = [];
  for (let u = van + STAP / 2; u < tot; u += STAP) {
    const hier = delen.filter((r) => u >= r.van && u <= r.tot && (!r.hoofd || diepte(r.wie, u) >= (diepst.get(r.wie) ?? 0) / 2));
    // Binnen je eigen pand telt alleen je eigen dak; een gebouw erachter hoort niet in het aanzicht.
    const van0 = u >= e0 && u <= e1 ? hier.filter((r) => r.wie === 0) : hier;
    const top = [...van0].sort((a, b) => Number(b.hoofd) - Number(a.hoofd) || b.hoog - a.hoog)[0];
    if (!top) continue;
    const laatste = stukken.at(-1);
    if (laatste && laatste.wie === top.wie && laatste.hoofd === top.hoofd) {
      laatste.n++;
      laatste.goten.push(top.laag);
      laatste.noks.push(top.hoog);
    } else stukken.push({ wie: top.wie, hoofd: top.hoofd, n: 1, goten: [top.laag], noks: [top.hoog] });
  }
  const m1 = (n: number) => Math.round(n * 10) / 10;
  const breed = stukken.filter((s) => s.n * STAP >= 1);
  return breed.map((s, i) => {
    const v = breed[i + 1];
    return {
      eigen: s.wie === 0,
      hoofd: s.hoofd,
      breed: m1(s.n * STAP),
      goot: m1(Math.min(...s.goten)),
      nok: m1(Math.max(...s.noks)),
      ...(v && v.wie !== s.wie && v.hoofd && s.hoofd && (s.wie === 0 || v.wie === 0) ? { muur: true as const } : {}),
    };
  });
}
