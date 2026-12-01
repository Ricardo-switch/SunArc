/**
 * Je huis, stap 3 (besluit 368): opnieuw beginnen met alleen Je huis, een
 * bewaarde versie terugzetten en de kaart opnieuw proberen. De vorm en de
 * tekening veranderen; kamers, klimaat, panelen, metingen en dagbestanden niet.
 * De dakvlakken (de panelen) blijven altijd van nu: richting, helling en
 * vermogen veranderen nooit door iets hier.
 */
import type { Daken, Gebouw } from './daken.js';
import { OUTSIDE_FLOOR, type Layout } from './layout.js';
import { vormTerug, type BronVorm } from './huistekening.js';
import type { Versie } from './jehuis-bewaard.js';

/** Wat er opnieuw kan: één etage, het erf, de vorm en het dak, of de hele tekening. */
export type Opnieuw = { readonly etage: string } | 'erf' | 'vorm' | 'alles';

/** Leest wat de pagina vraagt; null als het niets is. */
export function leesOpnieuw(x: unknown): Opnieuw | null {
  if (x === 'erf' || x === 'vorm' || x === 'alles') return x;
  if (typeof x === 'string' && /^etage:[a-z0-9_-]{1,40}$/.test(x)) return { etage: x.slice(6) };
  return null;
}

/**
 * De indeling zonder (een deel van) de tekening: de ruimtes, de deuren en
 * ramen, de zonelijnen en waar elk apparaat staat. De kamers en welk apparaat
 * bij welke kamer hoort, blijven. Bij `alles` gaat ook de bron van de
 * plattegrond weg, zodat Je huis weer begint.
 */
export function zonderTekening(l: Layout, wat: 'alles' | 'erf' | { readonly etage: string }): Layout {
  const e = wat === 'alles' ? null : wat === 'erf' ? OUTSIDE_FLOOR : wat.etage;
  const raakt = (etage: string) => e == null || etage === e;
  const zonder = <T>(r: Readonly<Record<string, T>> | undefined): Record<string, T> => Object.fromEntries(Object.entries(r ?? {}).filter(([x]) => !raakt(x)));
  const kamers = l.kamers.map((k) => {
    if (!raakt(k.etage) || !k.zoneLijn) return k;
    const { zoneLijn: _z, ...rest } = k;
    return rest;
  });
  const apparaten = Object.fromEntries(
    Object.entries(l.apparaten).map(([id, a]) => {
      if (!a.plek || !raakt(a.plek.etage)) return [id, a];
      const { plek: _p, raam: _r, ...rest } = a;
      return [id, rest];
    }),
  );
  const { plattegrond: _p, openingen: _o, plattegrondBron: _b, ...rest } = l;
  const plattegrond = zonder(l.plattegrond);
  const openingen = zonder(l.openingen);
  return {
    ...rest,
    kamers,
    apparaten,
    ...(Object.keys(plattegrond).length ? { plattegrond } : {}),
    ...(Object.keys(openingen).length ? { openingen } : {}),
    ...(e != null && l.plattegrondBron ? { plattegrondBron: l.plattegrondBron } : {}),
  };
}

/** Een versie in het kort, voor de lijst: wanneer, waarom, hoeveel, en een plaatje van de begane grond. */
export interface VersieKort {
  readonly wanneer: number;
  readonly waarom: string;
  readonly ruimtes: number;
  readonly buiten: number;
  readonly openingen: number;
  /** De vakken van de begane grond (of de onderste etage), in meters: [u, v, breed, diep]. */
  readonly plaatje: readonly (readonly [number, number, number, number])[];
}

export function versieKort(v: Versie, beneden: string): VersieKort {
  const p = v.stand.indeling?.plattegrond ?? {};
  const getekend = (l: readonly { readonly vakken?: readonly unknown[] }[] | undefined) => (l ?? []).filter((r) => (r.vakken?.length ?? 0) > 0).length;
  let ruimtes = 0;
  for (const [e, l] of Object.entries(p)) if (e !== OUTSIDE_FLOOR) ruimtes += getekend(l);
  const openingen = Object.values(v.stand.indeling?.openingen ?? {}).reduce((s, l) => s + (Array.isArray(l) ? l.length : 0), 0);
  const onder = p[beneden] ?? Object.entries(p).find(([e]) => e !== OUTSIDE_FLOOR)?.[1] ?? [];
  const plaatje = onder
    .flatMap((r) => (r.vakken ?? []) as readonly (readonly number[])[])
    .filter((x) => x.length === 4 && x.every((n) => Number.isFinite(n)))
    .slice(0, 60)
    .map((x) => [x[0]!, x[1]!, x[2]!, x[3]!] as const);
  return { wanneer: v.wanneer, waarom: v.waarom, ruimtes, buiten: getekend(p[OUTSIDE_FLOOR]), openingen, plaatje };
}

/* ------------------------------------------------- de kaart opnieuw proberen */

export type VerschilWat = 'maat' | 'hoogte' | 'erbij' | 'weg';

/**
 * Wat de proef anders ziet dan je huis van nu, per gebouw: de maat (breed en
 * diep), de hoogte van de nok, of een gebouw dat erbij komt of weg is. Kleiner
 * dan 20 cm telt niet: dat is meten, geen verschil.
 */
export interface Verschil {
  readonly id: string;
  readonly wat: VerschilWat;
  /** Het blok zoals Je huis het tekent (`hoofd` is het hoofdhuis). */
  readonly blok: string;
  readonly soort: string;
  readonly nu: readonly number[] | null;
  readonly proef: readonly number[] | null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const DREMPEL = 0.2;

export function verschillen(nu: BronVorm, proef: BronVorm): Verschil[] {
  const uit: Verschil[] = [];
  const inProef = new Map(proef.blokken.map((b) => [b.id, b]));
  const inNu = new Set(nu.blokken.map((b) => b.id));
  for (const b of nu.blokken) {
    const q = inProef.get(b.id);
    if (!q) {
      uit.push({ id: `${b.id}:weg`, wat: 'weg', blok: b.id, soort: b.soort, nu: [r1(b.b), r1(b.d)], proef: null });
      continue;
    }
    if (Math.abs(b.b - q.b) >= DREMPEL || Math.abs(b.d - q.d) >= DREMPEL) uit.push({ id: `${b.id}:maat`, wat: 'maat', blok: b.id, soort: b.soort, nu: [r1(b.b), r1(b.d)], proef: [r1(q.b), r1(q.d)] });
    if (b.nok != null && q.nok != null && Math.abs(b.nok - q.nok) >= DREMPEL) uit.push({ id: `${b.id}:hoogte`, wat: 'hoogte', blok: b.id, soort: b.soort, nu: [r1(b.nok)], proef: [r1(q.nok)] });
  }
  for (const q of proef.blokken) if (!inNu.has(q.id)) uit.push({ id: `${q.id}:erbij`, wat: 'erbij', blok: q.id, soort: q.soort, nu: null, proef: [r1(q.b), r1(q.d)] });
  return uit;
}

/** Het gebouw achter een blok van Je huis: `hoofd` is het hoofdhuis, `hoofd-2` een ander gebouw dat 'hoofd' heet. */
function gebouwVan(lijst: readonly Gebouw[], blok: string): Gebouw | undefined {
  if (blok === 'hoofd') return lijst.find((g) => g.soort === 'hoofdhuis');
  return lijst.find((g) => g.id === blok) ?? (blok === 'hoofd-2' ? lijst.find((g) => g.id === 'hoofd') : undefined);
}

/**
 * Per punt overnemen: alleen wat gekozen is, komt uit de proef. Een maat
 * neemt de omtrek van de kaart over (dan is het gebouw weer van de kaart), een
 * hoogte de goot en de nok. De dakvlakken blijven van nu.
 */
export function neemOver(nu: Daken, proef: Daken, gekozen: readonly Verschil[]): Daken {
  let gebouwen = [...(nu.gebouwen ?? [])];
  const vanProef = proef.gebouwen ?? [];
  for (const v of gekozen) {
    const g = gebouwVan(gebouwen, v.blok);
    const q = gebouwVan(vanProef, v.blok);
    if (v.wat === 'weg' && g) gebouwen = gebouwen.filter((x) => x !== g);
    else if (v.wat === 'erbij' && q && !g) gebouwen.push(q);
    else if (v.wat === 'maat' && q && g) {
      const { kaartOmtrek: _k, ...zonder } = g;
      gebouwen = gebouwen.map((x) => (x === g ? { ...zonder, omtrek: q.omtrek, bron: q.bron, ...(q.kaart ? { kaart: q.kaart } : {}) } : x));
    } else if (v.wat === 'hoogte' && q && g) {
      gebouwen = gebouwen.map((x) => (x === g ? { ...g, ...(q.hoogteGoot != null ? { hoogteGoot: q.hoogteGoot } : {}), ...(q.hoogteNok != null ? { hoogteNok: q.hoogteNok } : {}) } : x));
    }
  }
  return vormTerug(nu, { ...nu, gebouwen });
}

/**
 * Wat de bewoner koos, blijft ook in de proef (anders ging een eigen dak verloren): een dakvorm
 * en nok die hij zelf koos, zijn dakkapellen, wat hij zei van de dakkapel en het afdak van de kaart. De
 * gebouwen eromheen blijven die van nu: een verse kaart geeft er soms veel meer, en die staan dan op Thuis.
 */
export function proefMetKeuzes(nu: Daken, proef: Daken): Daken {
  const vanNu = nu.gebouwen ?? [];
  const gebouwen = (proef.gebouwen ?? []).map((q) => {
    const g = vanNu.find((x) => x.id === q.id) ?? (q.soort === 'hoofdhuis' ? vanNu.find((x) => x.soort === 'hoofdhuis') : undefined);
    if (!g) return q;
    return {
      ...q,
      ...(g.dakBron === 'bewoner' ? { dakvorm: g.dakvorm, nokDeg: g.nokDeg, dakBron: 'bewoner' as const } : {}),
      ...(g.dakkapellen ? { dakkapellen: g.dakkapellen } : {}),
      ...(g.kaartKapel ? { kaartKapel: g.kaartKapel } : {}),
      ...(g.afdak ? { afdak: g.afdak } : {}),
    };
  });
  return { ...proef, gebouwen, ...(nu.omgeving ? { omgeving: nu.omgeving } : {}) };
}

/** De hele proef gebruiken: de gebouwen, de omgeving en wat de kaart van het dak weet uit de proef; de dakvlakken van nu. */
export function gebruikProef(nu: Daken, proef: Daken): Daken {
  return vormTerug(nu, proef);
}
