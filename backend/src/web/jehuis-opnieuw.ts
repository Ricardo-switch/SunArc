/**
 * Je huis, stap 3 (besluit 368, 373): opnieuw beginnen met een deel van Je huis,
 * alles definitief verwijderen, en de vorm opnieuw van de kaart. De vorm en de
 * tekening veranderen; kamers, klimaat, panelen, metingen en dagbestanden niet.
 * De dakvlakken (de panelen) blijven altijd van nu: richting, helling en
 * vermogen veranderen nooit door iets hier.
 */
import type { Daken } from './daken.js';
import { OUTSIDE_FLOOR, type Layout } from './layout.js';
import { vormTerug } from './huistekening.js';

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

/**
 * Definitief verwijderen (besluit 373): de hele tekening, hoe je begon, het erf en wat je over het huis koos (wat voor
 * huis, de muren tegen de buren). Daarna kies je opnieuw hoe je begint. De kamers, welk apparaat waar hoort, klimaat en
 * regeling blijven.
 */
export function allesWeg(l: Layout): Layout {
  const { manier: _m, erf: _e, erfGrens: _g, woning: _w, buren: _b, burenDeel: _d, burenKoud: _k, ...rest } = zonderTekening(l, 'alles');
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
