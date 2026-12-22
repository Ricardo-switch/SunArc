/**
 * Je huis, stap 3 (besluit 368, 373): opnieuw beginnen met een deel van Je huis,
 * alles definitief verwijderen, en de vorm opnieuw van de kaart. De vorm en de
 * tekening veranderen; kamers, klimaat, panelen, metingen en dagbestanden niet.
 * De dakvlakken (de panelen) blijven altijd van nu: richting, helling en
 * vermogen veranderen nooit door iets hier.
 */
import type { Daken } from './daken.js';
import { OUTSIDE_FLOOR, type Layout } from './layout.js';
import { GEBOUW_OP_ERF, vormTerug, type TekenRuimte, type Vak } from './huistekening.js';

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
  const { plattegrond: _p, openingen: _o, plattegrondBron: _b, opKaart: _k, erfKamers, ...rest } = l;
  const plattegrond = zonder(l.plattegrond);
  const openingen = zonder(l.openingen);
  return {
    ...rest,
    kamers,
    apparaten,
    ...(Object.keys(plattegrond).length ? { plattegrond } : {}),
    ...(Object.keys(openingen).length ? { openingen } : {}),
    ...(e != null && l.plattegrondBron ? { plattegrondBron: l.plattegrondBron } : {}),
    ...(e != null && l.opKaart ? { opKaart: true as const } : {}),
    // Een los gebouw dat een kamer is, hoort bij het erf.
    ...(e != null && e !== OUTSIDE_FLOOR && erfKamers ? { erfKamers } : {}),
  };
}

/** De hele tekening weg, met het erf erbij: Je huis begint opnieuw op de kaart. */
export function opnieuwOpKaart(l: Layout): Layout {
  const { erf: _e, erfGrens: _g, ...rest } = zonderTekening(l, 'alles');
  return rest;
}

/** Wat Je huis zelf op het erf zet: het huis en de gebouwen van de kaart. */
const VANZELF_OP_ERF = /^@/;

/**
 * Of de bewoner zelf iets tekende of noemde. Vakken zonder naam zijn van het begin, en op het erf ook het huis, de
 * gebouwen en één ruimte: de tuin zette Je huis er zelf neer.
 */
export function zelfGetekend(l: Pick<Layout, 'plattegrond' | 'openingen' | 'kamers' | 'apparaten'>): boolean {
  if (Object.values(l.openingen ?? {}).some((x) => x.length > 0)) return true;
  if (l.kamers.some((k) => k.zoneLijn) || Object.values(l.apparaten).some((a) => a.plek)) return true;
  return Object.entries(l.plattegrond ?? {}).some(([etage, lijst]) => {
    const met = lijst.filter((r) => r.vakken.length > 0 && (r.kamer || r.naam) && !VANZELF_OP_ERF.test(r.kamer ?? ''));
    return met.length > (etage === OUTSIDE_FLOOR ? 1 : 0);
  });
}

const m2 = (r: Pick<TekenRuimte, 'vakken'>) => r.vakken.reduce((n, [, , b, d]) => n + b * d, 0);

/**
 * Een tekening van voor `opKaart`. Je huis paste toen zijn beginrechthoek op de kaart en bewaarde dat: losse vakken in
 * het huis en een geschat erf. `stil`: de bewoner tekende niets, dus Je huis begint gewoon opnieuw op de kaart.
 * `vraag`: er zijn namen, en er is te zien dat het begin scheef lag; dan kiest de bewoner. Anders null.
 */
export function beginStand(l: Layout): 'stil' | 'vraag' | null {
  const er = Object.values(l.plattegrond ?? {}).some((x) => x.some((r) => r.vakken.length > 0));
  if (l.opKaart || !er || (l.plattegrondBron ?? 'zelf') === 'zelf') return null;
  if (!zelfGetekend(l)) return 'stil';
  const leeg = Object.entries(l.plattegrond ?? {}).some(([etage, x]) => etage !== OUTSIDE_FLOOR && x.some((r) => !r.kamer && !r.naam && m2(r) >= 2));
  return leeg && l.erf === 'schatting' && l.erfGrens?.bron === 'eigen' ? 'vraag' : null;
}

/**
 * De tekening opnieuw op de kaart: de kamers en alles met een naam blijven waar ze zijn. Het erf begint opnieuw, en de
 * vakken zonder naam in hetzelfde deel van het huis worden er weer één. `delen`: het huis en de lage delen, in de
 * meters van de tekening.
 */
export function opDeKaart(l: Layout, delen: readonly { readonly id?: string; readonly bij?: string; readonly u: number; readonly v: number; readonly b: number; readonly d: number }[]): Layout {
  const { erf: _e, erfGrens: _g, ...rest } = zonderTekening(l, 'erf');
  const deelVan = ([u, v, b, d]: Vak) => {
    const i = delen.findIndex((x) => u + b / 2 >= x.u && u + b / 2 <= x.u + x.b && v + d / 2 >= x.v && v + d / 2 <= x.v + x.d);
    // Een hoekje hoort bij zijn deel.
    const bij = delen[i]?.bij;
    const heel = bij ? delen.findIndex((x) => x.id === bij) : -1;
    return heel >= 0 ? heel : i;
  };
  const plattegrond = Object.fromEntries(
    Object.entries(rest.plattegrond ?? {}).map(([etage, lijst]) => {
      const los = new Map<number, Vak[]>();
      for (const r of lijst) if (!r.kamer && !r.naam) for (const vak of r.vakken) los.set(deelVan(vak), [...(los.get(deelVan(vak)) ?? []), vak]);
      // Een hoekje dat de kaart er nu bij geeft, hoort bij het losse vak van zijn deel.
      for (const x of delen) {
        const heel = x.bij ? los.get(delen.findIndex((y) => y.id === x.bij)) : undefined;
        const [mu, mv] = [x.u + x.b / 2, x.v + x.d / 2];
        if (heel && !lijst.some((r) => r.vakken.some(([u, v, b, d]) => mu > u && mu < u + b && mv > v && mv < v + d))) heel.push([x.u, x.v, x.b, x.d]);
      }
      return [etage, [...lijst.filter((r) => r.kamer || r.naam), ...[...los.values()].map((vakken) => ({ vakken }))]];
    }),
  );
  return { ...rest, plattegrond, opKaart: true };
}

/**
 * Een los gebouw op het erf is een kamer uit Home Assistant (`kamer`), of weer gewoon een gebouw (null). Het vak van het
 * gebouw krijgt die kamer; stond de kamer al ergens anders op het erf, dan blijft daar een vak zonder naam.
 */
export function metErfKamer(l: Layout, gebouw: string, kamer: string | null): Layout {
  const { erfKamers: was = {}, ...rest } = l;
  const vast = `${GEBOUW_OP_ERF}${gebouw}`;
  const eerder = was[gebouw];
  const erfKamers = Object.fromEntries(Object.entries(was).filter(([g, k]) => g !== gebouw && k !== kamer));
  if (kamer) erfKamers[gebouw] = kamer;
  const lijst = l.plattegrond?.[OUTSIDE_FLOOR];
  const buiten = lijst?.map((r) => {
    if (r.kamer === vast || (eerder && r.kamer === eerder)) return { ...r, kamer: kamer ?? vast };
    if (!kamer || r.kamer !== kamer) return r;
    const { kamer: _k, ...zonder } = r;
    return zonder;
  });
  return { ...rest, ...(buiten ? { plattegrond: { ...l.plattegrond, [OUTSIDE_FLOOR]: buiten } } : {}), ...(Object.keys(erfKamers).length ? { erfKamers } : {}) };
}

/**
 * Definitief verwijderen (besluit 373): de hele tekening, hoe je begon, het erf en wat je over het huis koos (wat voor
 * huis, de muren tegen de buren). Daarna kies je opnieuw hoe je begint. De kamers, welk apparaat waar hoort, klimaat en
 * regeling blijven.
 */
export function allesWeg(l: Layout): Layout {
  const { manier: _m, stap: _s, erf: _e, erfGrens: _g, woning: _w, buren: _b, burenDeel: _d, burenKoud: _k, ...rest } = zonderTekening(l, 'alles');
  return rest;
}

/**
 * De vorm weg (besluit 373): geen gebouwen, geen kaart, geen straat of voorkant meer. De dakvlakken met de panelen
 * blijven, zonder gebouw; waar ze liggen, zegt de nieuwe vorm. Wat de omvormer levert, blijft ook.
 */
export function vormWeg(d: Daken): Daken {
  return { vlakken: d.vlakken.map(({ gebouw: _g, kant: _k, ...v }) => v), voorgevelDeg: null, omvormerW: d.omvormerW, ...(d.grenzen ? { grenzen: d.grenzen } : {}) };
}

/* ------------------------------------------------- de kaart opnieuw (Zoek opnieuw op de kaart) */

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
      ...(g.afdakDiep != null ? { afdakDiep: g.afdakDiep } : {}),
      ...(g.dakRand ? { dakRand: g.dakRand } : {}),
      ...(g.overstek ? { overstek: g.overstek } : {}),
    };
  });
  return { ...proef, gebouwen, ...(nu.omgeving ? { omgeving: nu.omgeving } : {}) };
}

/** De hele proef gebruiken: de gebouwen, de omgeving en wat de kaart van het dak weet uit de proef; de dakvlakken van nu. */
export function gebruikProef(nu: Daken, proef: Daken): Daken {
  return vormTerug(nu, proef);
}
