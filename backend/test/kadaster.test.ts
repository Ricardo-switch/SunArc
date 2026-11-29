/**
 * Het erf uit het kadaster (besluit 362, versie 5). Alle percelen zijn
 * verzonnen; er gaat niets naar buiten.
 */

import { describe, expect, it } from 'vitest';

import { leesDaken, type Daken, type Xy } from '../src/web/daken.js';
import { bronVorm, voorkantVan, type TekenRuimte } from '../src/web/huistekening.js';
import { erfUitPerceel, haalPercelen, middenHuis, pasErf, perceelVan, percelenVraag, randen, type Erf } from '../src/web/kadaster.js';
import { kaartVak } from '../src/web/kaart.js';

// Een verzonnen plek in het water.
const P = { lat: 52.7, lon: 5.3 };
const graden = ([x, y]: Xy): [number, number] => [P.lon + x / (111_320 * Math.cos((P.lat * Math.PI) / 180)), P.lat + y / 110_540];
const vak = (x: number, y: number, b: number, d: number): Xy[] => [[x, y], [x + b, y], [x + b, y + d], [x, y + d]];
const feature = (rand: Xy[], type: 'Polygon' | 'MultiPolygon' = 'MultiPolygon') => {
  const ring = [...rand, rand[0]!].map(graden);
  return { properties: { perceelnummer: 1234 }, geometry: { type, coordinates: type === 'Polygon' ? [ring] : [[ring]] } };
};
const antwoord = (features: unknown[], links: unknown[] = []) => new Response(JSON.stringify({ type: 'FeatureCollection', features, links }), { status: 200 });

describe('het kadaster vragen', () => {
  it('vraagt alleen het vak van het raster, nooit de plek', () => {
    const vraag = percelenVraag(P.lat + 0.00123, P.lon + 0.00234);
    expect(vraag).toBe(percelenVraag(P.lat + 0.00211, P.lon + 0.00301));
    const v = kaartVak(P.lat + 0.00123, P.lon + 0.00234);
    expect(new URL(vraag).searchParams.get('bbox')).toBe(`${v.west},${v.zuid},${v.oost},${v.noord}`);
    expect(vraag).not.toContain('52.70123');
  });

  it('leest alle pagina’s, maar alleen van dezelfde dienst, en houdt alleen de randen', async () => {
    const adressen: string[] = [];
    const volgende = `${percelenVraag(P.lat, P.lon)}&cursor=abc`;
    const doe = (async (adres: string) => {
      adressen.push(adres);
      return adres === volgende
        ? antwoord([feature(vak(20, 0, 5, 5), 'Polygon')], [{ rel: 'next', href: 'https://voorbeeld.nl/kwaad' }])
        : antwoord([feature(vak(0, 0, 10, 20)), { geometry: null }, { geometry: { type: 'Point', coordinates: [5, 52] } }], [{ rel: 'self', href: 'x' }, { rel: 'next', href: volgende }]);
    }) as unknown as typeof fetch;
    const uit = await haalPercelen(P.lat, P.lon, doe);
    expect(adressen).toEqual([percelenVraag(P.lat, P.lon), volgende]);
    expect(uit).toHaveLength(2);
    expect(JSON.stringify(uit)).not.toContain('1234');
  });

  it('stopt na vijf pagina’s, en zegt het als de dienst niet wil', async () => {
    let keer = 0;
    const door = (async () => antwoord([], [{ rel: 'next', href: `${percelenVraag(P.lat, P.lon)}&cursor=${++keer}` }])) as unknown as typeof fetch;
    await haalPercelen(P.lat, P.lon, door);
    expect(keer).toBe(5);
    await expect(haalPercelen(P.lat, P.lon, (async () => new Response('', { status: 503 })) as unknown as typeof fetch)).rejects.toThrow('Kadaster 503');
    for (const x of [null, {}, { features: 'x' }, { features: [null, { geometry: { type: 'Polygon', coordinates: [[['a', 1]]] } }] }]) expect(randen(x)).toEqual([]);
  });

  it('kiest het perceel onder het huis, in meters, en niets als het te ver of te grillig is', () => {
    const percelen = randen({ features: [feature(vak(-20, -5, 10, 30)), feature(vak(-5, -5, 10, 30))] });
    const uit = perceelVan(percelen, P, middenHuis(vak(-3, 0, 6, 8)))!;
    expect(uit.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual(vak(-5, -5, 10, 30));
    expect(middenHuis(undefined)).toEqual([0, 0]);
    expect(perceelVan(percelen, P, [40, 40])).toBeNull();
    expect(perceelVan(randen({ features: [feature(vak(-5, -5, 10, 230))] }), P, [0, 0])).toBeNull();
    const rond = Array.from({ length: 80 }, (_, i): Xy => [10 * Math.cos((i / 40) * Math.PI), 10 * Math.sin((i / 40) * Math.PI)]);
    expect(perceelVan(randen({ features: [feature(rond)] }), P, [0, 0])).toBeNull();
  });
});

describe('het erf uit het perceel', () => {
  const huis: Erf[] = [{ u: 0, v: 0, b: 6, d: 8 }];
  const draai = (pp: Xy[], graad: number): Xy[] => {
    const [c, s] = [Math.cos((graad * Math.PI) / 180), Math.sin((graad * Math.PI) / 180)];
    return pp.map(([x, y]): Xy => [x * c - y * s, x * s + y * c]);
  };

  it('is het perceel als dat recht langs het huis ligt, tot de muur op de grens', () => {
    expect(erfUitPerceel(vak(0, -4, 9, 28), huis)).toEqual({ u: 0, v: -4, b: 9, d: 28 });
    // De grens ligt volgens het kadaster 30 cm in de muur, en de muur telt.
    expect(erfUitPerceel(vak(0.3, -4, 8.7, 28), huis)).toEqual({ u: 0, v: -4, b: 9, d: 28 });
    // Een knik of een afgesneden hoek maakt niet uit: de grens ligt waar hij meestal ligt.
    const knik: Xy[] = [[0, -4], [9, -4], [9, 22], [8, 24], [0, 24]];
    expect(erfUitPerceel(knik, huis)).toEqual({ u: 0, v: -4, b: 9, d: 28 });
  });

  it('blijft de schatting als het perceel schuin ligt, een L is, of te groot is', () => {
    expect(erfUitPerceel(draai(vak(0, -4, 9, 28), 2), huis)).not.toBeNull();
    expect(erfUitPerceel(draai(vak(-1, -4, 11, 28), 20), huis)).toBeNull();
    expect(erfUitPerceel([[0, -4], [9, -4], [9, 10], [20, 10], [20, 24], [0, 24]], huis)).toBeNull();
    expect(erfUitPerceel(vak(-10, -10, 90, 60), huis)).toBeNull();
    expect(erfUitPerceel([[0, 0], [1, 1]], huis)).toBeNull();
    expect(erfUitPerceel(vak(0, -4, 9, 28), [])).toBeNull();
  });

  it('gaat tot een meter mee met een gebouw over de grens, en verder niet', () => {
    expect(erfUitPerceel(vak(0, -4, 9, 28), [...huis, { u: 6, v: 0, b: 3.8, d: 6 }])).toEqual({ u: 0, v: -4, b: 9.8, d: 28 });
    expect(erfUitPerceel(vak(0, -4, 9, 28), [...huis, { u: 6, v: 0, b: 4.2, d: 6 }])).toBeNull();
  });
});

describe('een getekend erf naar een andere grens', () => {
  const opp = (l: readonly TekenRuimte[]) => Math.round(l.flatMap((r) => r.vakken).reduce((s, [, , b, d]) => s + b * d, 0) * 10) / 10;
  const getekend: TekenRuimte[] = [
    { kamer: 'tuin', vakken: [[-3, 8, 12, 12], [6, 0, 3, 8], [-3, 0, 3, 8]] },
    { kamer: '@huis', vakken: [[0, 0, 6, 8]] },
    { kamer: 'oprit', vakken: [[-3, -6, 12, 6]] },
    { naam: 'Kas', soort: 'berging', vakken: [[-3, 18, 2, 2]] },
  ];

  it('knipt af wat erbuiten ligt, en vult wat erbij komt met de tuin', () => {
    const erf: Erf = { u: 0, v: -4, b: 9, d: 28 };
    const na = pasErf(getekend, erf, 'tuin');
    // Precies het erf, zonder gat of overlap, met het huis heel.
    expect(opp(na)).toBe(252);
    expect(na.find((r) => r.kamer === '@huis')!.vakken).toEqual([[0, 0, 6, 8]]);
    expect(na.find((r) => r.kamer === 'oprit')!.vakken).toEqual([[0, -4, 9, 4]]);
    expect(na.find((r) => r.naam === 'Kas')).toBeUndefined();
    for (const [u, v, b, d] of na.flatMap((r) => r.vakken)) {
      expect(u).toBeGreaterThanOrEqual(0);
      expect(v).toBeGreaterThanOrEqual(-4);
      expect(u + b).toBeLessThanOrEqual(9);
      expect(v + d).toBeLessThanOrEqual(24);
    }
    const vakken = na.flatMap((r) => r.vakken);
    for (const [i, a] of vakken.entries()) {
      for (const z of vakken.slice(i + 1)) {
        const overlap = Math.min(a[0] + a[2], z[0] + z[2]) - Math.max(a[0], z[0]) > 0.01 && Math.min(a[1] + a[3], z[1] + z[3]) - Math.max(a[1], z[1]) > 0.01;
        expect(overlap, JSON.stringify([a, z])).toBe(false);
      }
    }
  });

  it('laat het staan als het al past, en maakt zonder tuin een vak zonder naam', () => {
    const erf: Erf = { u: 0, v: 0, b: 6, d: 8 };
    const klein: TekenRuimte[] = [{ kamer: '@huis', vakken: [[0, 0, 6, 8]] }];
    expect(pasErf(klein, erf, 'tuin')).toEqual(klein);
    expect(pasErf(klein, { ...erf, d: 10 }, null)).toEqual([...klein, { vakken: [[0, 8, 6, 2]] }]);
    expect(pasErf(klein, { ...erf, d: 10 }, 'tuin')).toEqual([...klein, { kamer: 'tuin', vakken: [[0, 8, 6, 2]] }]);
  });
});

describe('het perceel bij het huis', () => {
  const daken = (extra: Partial<Daken> = {}): Daken => ({
    vlakken: [],
    voorgevelDeg: 180,
    omvormerW: null,
    gebouwen: [{ id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: vak(-3, -4, 6, 8), dakvorm: 'zadel', nokDeg: 90 }],
    perceel: vak(-3, -8, 9, 28),
    ...extra,
  });
  const erf = (d: Daken) => bronVorm(d, voorkantVan(d), null, 2).kadasterErf;

  it('wordt het erf in de assen van het huis, vanaf de linker voorhoek', () => {
    expect(erf(daken())).toEqual({ u: 0, v: -4, b: 9, d: 28 });
    // Van de andere kant gezien ligt de grens links en verder naar voren.
    expect(erf(daken({ voorgevelDeg: 0 }))).toEqual({ u: -3, v: -16, b: 9, d: 28 });
  });

  it('geldt alleen bij een huis van de kaart', () => {
    const huis = daken().gebouwen![0]!;
    const { kaart: _k, ...zonder } = huis;
    expect(erf(daken({ gebouwen: [{ ...zonder, bron: 'bewoner' }] }))).toBeUndefined();
    const { perceel: _p, ...geen } = daken();
    expect(erf(geen)).toBeUndefined();
  });

  it('bewaart alleen een geldige vorm, in centimeters', () => {
    const lees = (perceel: unknown) => {
      const uit = leesDaken({ ...daken(), perceel });
      return 'fout' in uit ? uit.fout : uit.daken?.perceel;
    };
    expect(lees([[0.1234, 1], [5, 1], [5, 9.999]])).toEqual([[0.12, 1], [5, 1], [5, 10]]);
    for (const x of ['x', [[0, 0], [1, 1]], [[0, 0], [1, 1], [900, 2]], [[0, 0], [1, 1], ['a', 2]], Array.from({ length: 61 }, () => [1, 1])]) expect(lees(x)).toBeUndefined();
  });
});
