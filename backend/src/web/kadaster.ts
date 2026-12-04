/**
 * Het erf uit het kadaster (besluit 362, versie 5). De Kadastrale Kaart is open
 * data (PDOK, CC BY 4.0): de grens van elk perceel, een aanwijzing en geen
 * meting.
 *
 * Naar PDOK gaat alleen het vak van het raster waar het huis in ligt
 * (`kaartVak`, ongeveer 450 bij 400 meter met een rand), nooit de plek. SunArc
 * zoekt daar zelf het perceel onder het huis in. Bewaard wordt alleen de vorm
 * in meters vanaf de plek: geen perceelnummer, geen grootte, geen andere
 * percelen.
 *
 * Alleen een recht perceel wordt het erf: Je huis tekent op ruitjes, en het
 * erf is daar een rechthoek langs het huis. Past het perceel daar niet op, dan
 * blijft de schatting (`erfOm`).
 */
import type { Xy } from './daken.js';
import { binnenOmtrek, middenVan } from './daken-tekening.js';
import type { TekenRuimte } from './huistekening.js';
import { kaartVak, naarMeters, type Punt } from './kaart.js';

/** Een rechthoek in meters vanaf de linker voorhoek van het hoofdhuis, zoals een vak in de tekening. */
export interface Erf {
  readonly u: number;
  readonly v: number;
  readonly b: number;
  readonly d: number;
}

const HOST = 'https://api.pdok.nl';
const PAD = '/kadaster/brk-kadastrale-kaart/ogc/v1/collections/perceel/items';
/** Zoveel percelen per keer, en zo vaak hooguit: in een binnenstad zijn het er meer dan duizend in een vak. */
const PER_KEER = 1000;
const KEREN = 5;

/** De vraag: de percelen in het vak van de plek, niet de plek zelf. */
export const percelenVraag = (lat: number, lon: number) => {
  const v = kaartVak(lat, lon);
  return `${HOST}${PAD}?bbox=${v.west},${v.zuid},${v.oost},${v.noord}&limit=${PER_KEER}&f=json`;
};

/** Van elk perceel in het vak alleen de buitenrand, in graden. */
export async function haalPercelen(lat: number, lon: number, doe: typeof fetch = fetch): Promise<Punt[][]> {
  const uit: Punt[][] = [];
  let adres: string | null = percelenVraag(lat, lon);
  for (let i = 0; adres != null && i < KEREN; i++) {
    const res: Response = await doe(adres, { headers: { 'user-agent': 'SunArc (github.com/Ricardo-switch/SunArc)' }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`Kadaster ${res.status}`);
    const antwoord = (await res.json()) as unknown;
    uit.push(...randen(antwoord));
    adres = volgende(antwoord);
  }
  return uit;
}

/** De volgende pagina, alleen als die bij dezelfde dienst hoort. */
function volgende(antwoord: unknown): string | null {
  const links = (antwoord as { links?: unknown } | null)?.links;
  const href = Array.isArray(links) ? (links as { rel?: unknown; href?: unknown }[]).find((l) => l?.rel === 'next')?.href : null;
  return typeof href === 'string' && href.startsWith(`${HOST}${PAD}?`) ? href : null;
}

/** De buitenranden uit GeoJSON (Polygon of MultiPolygon); wat geen rand is, valt weg. */
export function randen(antwoord: unknown): Punt[][] {
  const features = (antwoord as { features?: unknown } | null)?.features;
  if (!Array.isArray(features)) return [];
  const uit: Punt[][] = [];
  for (const f of features as { geometry?: { type?: unknown; coordinates?: unknown } | null }[]) {
    const c = f?.geometry?.coordinates;
    const vormen = f?.geometry?.type === 'Polygon' ? [c] : f?.geometry?.type === 'MultiPolygon' && Array.isArray(c) ? c : [];
    for (const vorm of vormen as unknown[]) {
      const rand = Array.isArray(vorm) ? (vorm[0] as unknown) : null;
      if (!Array.isArray(rand) || rand.length < 4) continue;
      if (!rand.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
      uit.push((rand as [number, number][]).map(([lon, lat]) => ({ lat, lon })));
    }
  }
  return uit;
}

/** Zoveel hoeken mag een perceel hebben om bewaard te worden; meer is geen recht erf. */
export const PERCEEL_HOEKEN = 60;
/** Verder dan dit vanaf de plek hoort een perceel niet bij het huis. */
export const PERCEEL_VER_M = 200;

/**
 * Het perceel onder het huis, in meters vanaf de plek: waar het midden van het
 * huis in ligt. Null als er geen is, of als het te groot is om een erf te zijn.
 */
export function perceelVan(percelen: readonly (readonly Punt[])[], p: Punt, midden: Xy): Xy[] | null {
  for (const rand of percelen) {
    // Eerst grof, zodat niet elk perceel in de wijk omgerekend wordt.
    if (!rand.some((q) => Math.abs(q.lat - p.lat) < 0.003 && Math.abs(q.lon - p.lon) < 0.004)) continue;
    const m = naarMeters(rand, p);
    if (!binnenOmtrek(midden, m)) continue;
    return m.length >= 3 && m.length <= PERCEEL_HOEKEN && m.every(([x, y]) => Math.abs(x) <= PERCEEL_VER_M && Math.abs(y) <= PERCEEL_VER_M) ? m : null;
  }
  return null;
}

/** Het midden van het huis volgens de kaart, anders de plek zelf. */
export const middenHuis = (omtrek: readonly Xy[] | undefined): Xy => (omtrek && omtrek.length >= 3 ? middenVan(omtrek) : [0, 0]);

/** Om de zoveel meter kijkt SunArc waar de grens ligt. */
const STAP = 0.25;
/** Zo groot mag een zijde van het erf zijn, en zoveel van het perceel en de rechthoek moeten samenvallen. */
const ERF_MAX_M = 80;
const RECHT = 0.9;
/** Zoveel mag een gebouw over de grens steken: de grens en de muur zijn allebei niet op de decimeter. */
const OVER_M = 1;

const m1 = (n: number) => Math.round(n * 10) / 10 + 0;
const mediaan = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

/** De lijnen waarop SunArc het perceel bekijkt, elk midden in zijn stap. */
const lijnen = (van: number, tot: number) => Array.from({ length: Math.ceil((tot - van) / STAP) }, (_, i) => van + (i + 0.5) * STAP).filter((x) => x < tot);

/** Waar de grens een lijn kruist, oplopend: op hoogte `c` van as `as` (0 is u, 1 is v), de plekken langs de andere as. */
function snijpunten(pp: readonly Xy[], c: number, as: 0 | 1): number[] {
  const ander = as === 0 ? 1 : 0;
  const uit: number[] = [];
  for (const [i, p] of pp.entries()) {
    const q = pp[(i + 1) % pp.length]!;
    if (p[as] > c !== q[as] > c) uit.push(p[ander] + ((q[ander] - p[ander]) * (c - p[as])) / (q[as] - p[as]));
  }
  return uit.sort((a, b) => a - b);
}

/**
 * Het erf uit het perceel, allebei in de assen van het huis: de rechthoek met
 * aan elke kant de plek waar de grens meestal ligt. Een schuin hoekje of een
 * knik maakt zo niet uit. Null als het perceel niet recht langs het huis ligt
 * (minder dan 90% valt samen), te groot is, of een gebouw van het huis er
 * meer dan een meter buiten staat.
 */
export function erfUitPerceel(perceel: readonly Xy[], blokken: readonly Erf[]): Erf | null {
  if (perceel.length < 3 || !blokken.length) return null;
  const us = perceel.map((p) => p[0]);
  const vs = perceel.map((p) => p[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  if (u1 - u0 > ERF_MAX_M * 1.2 || v1 - v0 > ERF_MAX_M * 1.2) return null;
  // Per rij van links naar rechts en per kolom van voor naar achter: waar de grens begint en eindigt. Het midden van die lijst is waar hij meestal ligt.
  const rijen = lijnen(v0, v1).map((v) => ({ v, x: snijpunten(perceel, v, 1) })).filter((r) => r.x.length > 1);
  const kolommen = lijnen(u0, u1).map((u) => snijpunten(perceel, u, 0)).filter((x) => x.length > 1);
  if (!rijen.length || !kolommen.length) return null;
  const r = { u0: mediaan(rijen.map((x) => x.x[0]!)), u1: mediaan(rijen.map((x) => x.x.at(-1)!)), v0: mediaan(kolommen.map((x) => x[0]!)), v1: mediaan(kolommen.map((x) => x.at(-1)!)) };
  // Hoeveel valt samen: de overlap, gedeeld door wat ze samen beslaan.
  let opp = 0;
  let samen = 0;
  for (const { v, x } of rijen) {
    for (let n = 0; n + 1 < x.length; n += 2) {
      opp += (x[n + 1]! - x[n]!) * STAP;
      if (v > r.v0 && v < r.v1) samen += Math.max(0, Math.min(x[n + 1]!, r.u1) - Math.max(x[n]!, r.u0)) * STAP;
    }
  }
  if (samen / (opp + (r.u1 - r.u0) * (r.v1 - r.v0) - samen) < RECHT) return null;
  // Een muur op de grens: het erf loopt dan tot en met de muur.
  const om = { u0: Math.min(...blokken.map((b) => b.u)), u1: Math.max(...blokken.map((b) => b.u + b.b)), v0: Math.min(...blokken.map((b) => b.v)), v1: Math.max(...blokken.map((b) => b.v + b.d)) };
  if (om.u0 < r.u0 - OVER_M || om.u1 > r.u1 + OVER_M || om.v0 < r.v0 - OVER_M || om.v1 > r.v1 + OVER_M) return null;
  const tot = (grens: number, muur: number) => (Math.abs(grens - muur) <= 0.4 ? muur : grens);
  const e = { u0: Math.min(tot(r.u0, om.u0), om.u0), u1: Math.max(tot(r.u1, om.u1), om.u1), v0: Math.min(tot(r.v0, om.v0), om.v0), v1: Math.max(tot(r.v1, om.v1), om.v1) };
  if (e.u1 - e.u0 > ERF_MAX_M || e.v1 - e.v0 > ERF_MAX_M) return null;
  return { u: m1(e.u0), v: m1(e.v0), b: m1(e.u1 - e.u0), d: m1(e.v1 - e.v0) };
}

type Vak = TekenRuimte['vakken'][number];

/**
 * Een getekend erf op een andere grens: wat erbuiten ligt valt weg, en wat er
 * nieuw bij komt, hoort bij de tuin (`tuin`, de kamer die het erf begint).
 * Zonder tuin komt het erbij als vak zonder naam.
 */
export function pasErf(ruimtes: readonly TekenRuimte[], erf: Erf, tuin: string | null): TekenRuimte[] {
  const [e0, f0, e1, f1] = [erf.u, erf.v, erf.u + erf.b, erf.v + erf.d];
  const geknipt = ruimtes
    .map((r) => ({
      ...r,
      vakken: r.vakken.flatMap(([u, v, b, d]): Vak[] => {
        const [a0, b0, a1, b1] = [Math.max(u, e0), Math.max(v, f0), Math.min(u + b, e1), Math.min(v + d, f1)];
        return a1 - a0 >= 0.1 && b1 - b0 >= 0.1 ? [[m1(a0), m1(b0), m1(a1 - a0), m1(b1 - b0)]] : [];
      }),
    }))
    .filter((r) => r.vakken.length > 0);
  // Wat er nog niet getekend is: het hele erf, min elk vak.
  let vrij: Vak[] = [[erf.u, erf.v, erf.b, erf.d]];
  for (const r of geknipt) for (const w of r.vakken) vrij = vrij.flatMap((x) => vakMin(x, w));
  if (!vrij.length) return geknipt;
  const i = tuin == null ? -1 : geknipt.findIndex((r) => r.kamer === tuin);
  if (i >= 0) return geknipt.map((r, n) => (n === i ? { ...r, vakken: [...r.vakken, ...vrij] } : r));
  return [...geknipt, { ...(tuin == null ? {} : { kamer: tuin }), vakken: vrij }];
}

/**
 * Een erfgrens met rechte hoeken als rechthoeken (stap 7): per strook tussen twee hoogtes de stukken binnen de
 * grens. Samen precies het erf.
 */
export function grensVakken(punten: readonly (readonly [number, number])[]): Vak[] {
  const vs = [...new Set(punten.map((q) => m1(q[1])))].sort((a, b) => a - b);
  const uit: Vak[] = [];
  for (let k = 0; k + 1 < vs.length; k++) {
    const v0 = vs[k]!;
    const v1 = vs[k + 1]!;
    const mid = (v0 + v1) / 2;
    const xs: number[] = [];
    for (let i = 0; i < punten.length; i++) {
      const a = punten[i]!;
      const b = punten[(i + 1) % punten.length]!;
      if (Math.abs(a[0] - b[0]) < 0.05 && (a[1] > mid) !== (b[1] > mid)) xs.push(a[0]);
    }
    xs.sort((a, b) => a - b);
    for (let j = 0; j + 1 < xs.length; j += 2) if (xs[j + 1]! - xs[j]! >= 0.1) uit.push([m1(xs[j]!), m1(v0), m1(xs[j + 1]! - xs[j]!), m1(v1 - v0)]);
  }
  return uit;
}

/**
 * Een andere erfgrens wist niets (stap 7): wat buiten de grens valt, blijft staan. Wat binnen de grens nog niet
 * getekend is, gaat bij de tuin (of een vak zonder naam als er geen tuin is).
 */
export function vulGrens(ruimtes: readonly TekenRuimte[], punten: readonly (readonly [number, number])[], tuin: string | null): TekenRuimte[] {
  let vrij = grensVakken(punten);
  for (const r of ruimtes) for (const w of r.vakken) vrij = vrij.flatMap((x) => vakMin(x, w));
  if (!vrij.length) return [...ruimtes];
  const i = tuin == null ? -1 : ruimtes.findIndex((r) => r.kamer === tuin);
  if (i >= 0) return ruimtes.map((r, n) => (n === i ? { ...r, vakken: [...r.vakken, ...vrij] } : r));
  return [...ruimtes, { ...(tuin == null ? {} : { kamer: tuin }), vakken: vrij }];
}

/**
 * Geen restvak buiten de grens (besluit 373): van een vak zonder naam op het erf blijft alleen wat binnen de grens
 * ligt; wat helemaal erbuiten lag (de rest van een geschat erf, na een andere grens of draaien), gaat weg. Wat een
 * naam heeft (de tuin, de oprit, een schuur), blijft staan, ook buiten de grens.
 */
export function zonderRestBuiten(ruimtes: readonly TekenRuimte[], punten: readonly (readonly [number, number])[]): TekenRuimte[] {
  const grens = grensVakken(punten);
  if (!grens.length) return [...ruimtes];
  const snij = ([u, v, b, d]: Vak, [p, q, r, s]: Vak): Vak | null => {
    const [a0, a1, b0, b1] = [Math.max(u, p), Math.min(u + b, p + r), Math.max(v, q), Math.min(v + d, q + s)];
    return a1 - a0 < 0.05 || b1 - b0 < 0.05 ? null : [m1(a0), m1(b0), m1(a1 - a0), m1(b1 - b0)];
  };
  return ruimtes.flatMap((r) => {
    if (r.kamer || r.naam) return [r];
    const vakken = r.vakken.flatMap((w) => grens.map((g) => snij(w, g)).filter((x): x is Vak => x != null));
    return vakken.length ? [{ ...r, vakken }] : [];
  });
}

/** Een rechthoek min een andere: hooguit vier stukken eromheen. */
export function vakMin([u, v, b, d]: Vak, [p, q, r, s]: Vak): Vak[] {
  const [a0, a1, b0, b1] = [Math.max(u, p), Math.min(u + b, p + r), Math.max(v, q), Math.min(v + d, q + s)];
  if (a1 - a0 < 0.05 || b1 - b0 < 0.05) return [[u, v, b, d]];
  const stukken: Vak[] = [
    [u, v, b, b0 - v],
    [u, b1, b, v + d - b1],
    [u, b0, a0 - u, b1 - b0],
    [a1, b0, u + b - a1, b1 - b0],
  ];
  return stukken.filter((x) => x[2] >= 0.05 && x[3] >= 0.05).map((x) => [m1(x[0]), m1(x[1]), m1(x[2]), m1(x[3])] as const);
}
