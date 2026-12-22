/**
 * Wat voor huis het is uit de dakhoogtes (besluit 362, versie 2). Een
 * verzonnen rij: vier huizen met achter een uitbouw, het laatste met een
 * garage ernaast, dan een garage van de buren met hun huis. Op de kaart is
 * elk huis met zijn lage delen één gebouw.
 */
import { describe, expect, it } from 'vitest';

import { leesDaken, type Daken, type Xy } from '../src/web/daken.js';
import { dwars, knipLaag, oppervlak } from '../src/web/daken-tekening.js';
import { bronVorm, dakenMetBron, gebouwBestaatNiet, gebouwHoort, gebouwSoort, kaartVernieuwd, naVoorkant, voorkantVan, woningUitMuren, type KaartHuis } from '../src/web/huistekening.js';
import { validateLayout } from '../src/web/layout.js';
import { hoofddeel, vooraanzicht, woonmuren, type MuurGebouw } from '../src/web/woonmuren.js';

const vak = (x: number, y: number, b: number, d: number): Xy[] => [[x, y], [x + b, y], [x + b, y + d], [x, y + d]];
const dak = (vorm: Xy[], laag: number, hoog: number, tilt = hoog - laag > 1 ? 30 : 1, azimuthDeg = 0) => ({ azimuthDeg, tiltDeg: tilt, m2: oppervlak(vorm), vorm, hoog: [laag, hoog] as const });
/** Een huis van 6 bij 7 m met een zadeldak langs de straat (de straat ligt op y = 0, naar het zuiden), op x. */
const kap = (x: number, y = 0) => [dak(vak(x, y, 6, 3.5), 5, 7, 30, 180), dak(vak(x, y + 3.5, 6, 3.5), 5, 7, 30, 0)];
/** Met achter een uitbouw van 3 m: één gebouw op de kaart. */
const rijhuis = (x: number): MuurGebouw => ({ omtrek: vak(x, 0, 6, 10), vlakken: [...kap(x), dak(vak(x, 7, 6, 3), 3, 3.1)] });

const [een, twee, drie] = [rijhuis(0), rijhuis(6), rijhuis(12)];
/** Het hoekhuis: het huis, rechts een garage van 3 m die iets naar achteren staat, en achter een uitbouw. */
const hoek: MuurGebouw = {
  omtrek: [[18, 0], [24, 0], [24, 0.6], [27, 0.6], [27, 10], [18, 10]],
  vlakken: [
    // De rand van het dak is rafelig: een puntje steekt een meter over de garage uit.
    dak([[18, 0], [24, 0], [24, 3.5], [18, 3.5]], 5, 7, 30, 180),
    dak([[18, 3.5], [24, 3.5], [25, 4.2], [24.9, 4.6], [24, 5], [24, 7], [18, 7]], 5, 7, 30, 0),
    dak([[24, 0.6], [27, 0.6], [27, 10], [18, 10], [18, 7], [24, 7]], 2.8, 3.3),
  ],
};
/** De buren daarnaast: hun garage tegen die van het hoekhuis, en dan hun huis. */
const naast: MuurGebouw = { omtrek: vak(27, 0, 9, 10), vlakken: [dak(vak(27, 0, 3, 10), 2.9, 3.1), ...kap(30)] };
const schuur: MuurGebouw = { omtrek: vak(18, 10, 4, 3), vlakken: [dak(vak(18, 10, 4, 3), 2.2, 2.4)] };
const rij = [een, twee, drie, hoek, naast, schuur];
const anderen = (h: MuurGebouw) => rij.filter((x) => x !== h);
const huizen = (w: ReturnType<typeof woonmuren>) => [...new Set(w.muren.map((m) => m.buur))].map((b) => w.muren.find((m) => m.buur === b)!.verder);
const zonderDak = (g: MuurGebouw): MuurGebouw => ({ omtrek: g.omtrek });

describe('de muren tegen de buren', () => {
  it('telt alleen een muur waar huis tegen huis staat, geen garage tegen een garage', () => {
    const w = woonmuren(hoek, anderen(hoek));
    expect(w.met).toBe('hoogtes');
    // Eén buurhuis, dat zelf weer tegen een huis staat; de muur is zo lang als het hoge huis diep is.
    expect(huizen(w)).toEqual([true]);
    const lang = w.muren.reduce((n, m) => n + Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), 0);
    expect(lang).toBeGreaterThan(6);
    expect(lang).toBeLessThan(7.6);
    expect(w.muren.every((m) => Math.abs(m.a[0] - 18) < 0.01)).toBe(true);
    // Aan de andere kant raakt alleen de garage de buren.
    expect(w.laag.length).toBeGreaterThan(0);
    expect(w.laag.every((m) => Math.abs(m.a[0] - 27) < 0.01)).toBe(true);
    expect(huizen(woonmuren(twee, anderen(twee)))).toHaveLength(2);
    expect(huizen(woonmuren(een, anderen(een)))).toEqual([true]);
  });

  it('ziet zonder dakhoogtes de garage niet, en laat een schuur nooit meetellen', () => {
    const w = woonmuren(zonderDak(hoek), anderen(hoek).map(zonderDak));
    expect(w).toMatchObject({ met: 'omtrek', laag: [] });
    expect(w.rij).toBeUndefined();
    expect(huizen(w)).toHaveLength(2);
    // De schuur ligt ertegenaan, maar is geen woning.
    expect(woonmuren(zonderDak(hoek), [zonderDak(schuur)]).muren).toEqual([]);
    expect(woonmuren(hoek, [schuur]).muren).toEqual([]);
  });

  it('kijkt bij een bungalow naar het hele gebouw', () => {
    const laag = (x: number): MuurGebouw => ({ omtrek: vak(x, 0, 8, 10), vlakken: [dak(vak(x, 0, 8, 10), 2.6, 4.1, 15)] });
    expect(hoofddeel(laag(0))).toBeNull();
    expect(huizen(woonmuren(laag(0), [laag(8)]))).toEqual([false]);
    expect(woonmuren(laag(0), [laag(8.8)]).muren).toEqual([]);
  });

  it('weet hoe lang een vorm op een lijn is, ook met een hap eruit', () => {
    expect(dwars(vak(0, 0, 6, 10), 0, 3)).toBeCloseTo(10);
    expect(dwars(vak(0, 0, 6, 10), 1, 3)).toBeCloseTo(6);
    expect(dwars([[0, 0], [9, 0], [9, 3], [6, 3], [6, 1], [3, 1], [3, 3], [0, 3]], 1, 2)).toBeCloseTo(6);
    expect(dwars(vak(0, 0, 6, 10), 0, 7)).toBe(0);
  });
});

describe('het hoge en de lage delen van een pand', () => {
  const maten = (o: readonly Xy[]) => [0, 1].map((as) => Math.round((Math.max(...o.map((p) => p[as]!)) - Math.min(...o.map((p) => p[as]!))) * 10) / 10);

  it('knipt het huis los van de garage en de uitbouw, met een rafelige dakrand', () => {
    const k = knipLaag(hoek.omtrek, hoofddeel(hoek)!)!;
    expect(maten(k.hoofd)).toEqual([6, 7]);
    expect(k.rest.map(maten)).toEqual(expect.arrayContaining([[3, 9.4], [6, 3]]));
    expect(k.rest).toHaveLength(2);
    expect(maten(knipLaag(twee.omtrek, hoofddeel(twee)!)!.hoofd)).toEqual([6, 7]);
  });

  it('laat een pand heel zonder lage delen, of als het hoge deel geen rechthoek is', () => {
    expect(knipLaag(vak(0, 0, 6, 7), [vak(0, 0, 6, 3.5), vak(0, 3.5, 6, 3.5)])).toBeNull();
    // Een L van twee verdiepingen met een laag stuk in de hoek.
    expect(knipLaag(vak(0, 0, 10, 10), [vak(0, 0, 10, 4), vak(0, 4, 4, 6)])).toBeNull();
    expect(knipLaag(vak(0, 0, 10, 10), [])).toBeNull();
  });

  it('houdt het hoekje van een laag deel dat achter het huis langs loopt', () => {
    // Het lage deel links loopt achter het huis nog 3 bij 1,5 m door.
    const pand: Xy[] = [[0, 0], [11, 0], [11, 8], [8, 8], [8, 9.5], [0, 9.5]];
    const k = knipLaag(pand, [vak(5, 0, 6, 8)])!;
    expect(k.rest.map(maten)).toEqual([[5, 9.5]]);
    expect(k.hoekjes.map((h) => [maten(h.omtrek), h.bij])).toEqual([[[3, 1.5], 0]]);
    // Een smal randje is geen ruimte.
    expect(knipLaag([[0, 0], [11, 0], [11, 8], [8, 8], [8, 8.9], [0, 8.9]], [vak(5, 0, 6, 8)])!.hoekjes).toEqual([]);
  });
});

describe('het huis van de kaart met zijn buren', () => {
  const kaartVan = (h: MuurGebouw, metHoogtes = true): KaartHuis => ({
    stand: 'huis',
    hoofdhuis: h.omtrek,
    omgeving: anderen(h).map((g) => g.omtrek),
    ...(metHoogtes ? { dak: { dakvorm: 'zadel' as const, nokDeg: 90, vlakken: h.vlakken as never }, hoogte: { goot: 5, nok: 7, lagen: 2 } } : {}),
    woonmuren: metHoogtes ? woonmuren(h, anderen(h)) : woonmuren(zonderDak(h), anderen(h).map(zonderDak)),
  });
  const leeg = (extra: Partial<Daken> = {}): Daken => ({ vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [], ...extra });
  const gelezen = (d: Daken): Daken => {
    const r = leesDaken(d);
    if ('fout' in r || !r.daken) throw new Error('fout' in r ? r.fout : 'geen daken');
    return r.daken;
  };

  it('is een hoekhuis met de muur links, het lage deel rechts en de uitbouw achter', () => {
    // Bewaard en weer gelezen: alles wat ervoor nodig is, blijft.
    const d = gelezen(dakenMetBron(leeg(), 'bag3d', kaartVan(hoek))!);
    expect(woningUitMuren(d)).toMatchObject({ soort: 'hoek', buren: ['links'], laag: ['rechts'], met: 'hoogtes' });
    // Wat de lage delen zijn, zegt de kaart niet (besluit 375): ook het smalle deel naast het huis is geen garage.
    expect(d.gebouwen!.map((g) => [g.id.replace(/-\d+$/, ''), g.soort]).sort()).toEqual([['huis', 'hoofdhuis'], ['laag', 'uitbouw'], ['laag', 'uitbouw']]);
    const v = bronVorm(d, voorkantVan(d), null, 2);
    expect(v.blokken.find((b) => b.soort === 'hoofdhuis')).toMatchObject({ u: 0, v: 0, b: 6, d: 7 });
    expect(v.blokken.find((b) => b.laag && b.u === 6)).toMatchObject({ u: 6, b: 3 });
    // Het dak ligt nu alleen over het huis, dus klopt de goot: 3,5 m diep onder 30° vanaf 7 m.
    expect(v.goot).toBeCloseTo(5, 1);
    expect(woningUitMuren(gelezen(dakenMetBron(leeg(), 'bag3d', kaartVan(twee))!))).toMatchObject({ soort: 'rij', buren: ['links', 'rechts'] });
  });

  it('geeft elk deel zijn eigen dak, en het hoekje blijft bij zijn deel', () => {
    // Links van het huis een laag deel met een zadeldak, dat achter het huis langs loopt.
    const h: MuurGebouw = {
      omtrek: [[0, 0], [11, 0], [11, 8], [8, 8], [8, 9.5], [0, 9.5]],
      vlakken: [dak(vak(5, 0, 6, 4), 5, 7, 30, 180), dak(vak(5, 4, 6, 4), 5, 7, 30, 0), dak(vak(0, 0, 2.5, 9.5), 2.5, 4.2, 35, 270), dak(vak(2.5, 0, 2.5, 9.5), 2.5, 4.2, 35, 90)],
    };
    // De kaart maakt van alle vlakken samen een schilddak.
    const kaart = { ...kaartVan(h), dak: { dakvorm: 'schild' as const, nokDeg: 90, vlakken: h.vlakken as never } };
    const d = gelezen(dakenMetBron(leeg(), 'bag3d', kaart)!);
    expect(d.gebouwen!.map((g) => [g.id, g.dakvorm, g.nokDeg, g.bij ?? null])).toEqual([['huis', 'zadel', 90, null], ['laag-1', 'zadel', 0, null], ['laag-2', 'plat', 0, 'laag-1']]);
    // Een andere voorkant verandert daar niets aan.
    expect(naVoorkant(d).gebouwen!.map((g) => [g.id, g.dakvorm, g.bij ?? null])).toEqual(d.gebouwen!.map((g) => [g.id, g.dakvorm, g.bij ?? null]));
    // Wat de bewoner met het deel doet, geldt ook voor het hoekje.
    expect(gebouwSoort(d, 'laag-1', 'garage')!.gebouwen!.map((g) => g.soort)).toEqual(['hoofdhuis', 'garage', 'garage']);
    expect(gebouwHoort(gebouwSoort(d, 'laag-1', 'garage')!, 'laag-1', 'binnen')!.gebouwen!.map((g) => g.hoort ?? null)).toEqual([null, 'binnen', 'binnen']);
    expect(gebouwBestaatNiet(d, { id: 'laag-1' })!.gebouwen!.map((g) => g.id)).toEqual(['huis']);
  });

  it('hangt niet af van de voorkant: alleen de kant verandert', () => {
    for (const voor of [0, 90, 180, 270, null]) {
      const d = dakenMetBron(leeg({ voorgevelDeg: voor }), 'bag3d', kaartVan(hoek))!;
      expect(woningUitMuren(d)!.soort, String(voor)).toBe('hoek');
      expect(woningUitMuren(dakenMetBron(leeg({ voorgevelDeg: voor }), 'bag3d', kaartVan(twee))!)!.soort, String(voor)).toBe('rij');
    }
    expect(woningUitMuren(dakenMetBron(leeg({ voorgevelDeg: 0 }), 'bag3d', kaartVan(hoek))!)!.buren).toEqual(['rechts']);
    // Zonder voorkant is links of rechts niet te zeggen: dan geen garage, maar een uitbouw.
    const zonder = dakenMetBron(leeg({ voorgevelDeg: null }), 'bag3d', kaartVan(hoek))!;
    expect(zonder.gebouwen!.filter((g) => g.soort === 'garage')).toEqual([]);
  });

  it('is vrijstaand zonder buren, en een twee-onder-een-kap met één buurhuis dat verder los staat', () => {
    const los: KaartHuis = { ...kaartVan(een), woonmuren: woonmuren(een, []) };
    expect(woningUitMuren(gelezen(dakenMetBron(leeg(), 'bag3d', los)!))).toMatchObject({ soort: 'vrijstaand', buren: [] });
    const kapje: KaartHuis = { ...kaartVan(een), woonmuren: woonmuren(een, [twee]) };
    expect(woningUitMuren(dakenMetBron(leeg(), 'bag3d', kapje)!)).toMatchObject({ soort: 'tweekap', buren: ['rechts'] });
    // Nog niet gekeken, of zonder kaart: niets te zeggen.
    expect(woningUitMuren(leeg())).toBeNull();
    const { woonmuren: _w, ...oud } = dakenMetBron(leeg(), 'bag3d', kaartVan(een))!;
    expect(woningUitMuren(oud)).toBeNull();
  });

  it('laat zonder dakhoogtes de bewoner zijn garage aanwijzen, en knipt dan niets', () => {
    const d = dakenMetBron(leeg(), 'osm', kaartVan(hoek, false))!;
    expect(d.gebouwen!.map((g) => g.soort)).toEqual(['hoofdhuis']);
    // Staat de garage rechts, dan is het een hoekhuis (links een rij); staat hij links, dan een twee-onder-een-kap.
    expect(woningUitMuren(d)).toMatchObject({ soort: 'rij', met: 'omtrek', garage: { rechts: 'hoek', links: 'tweekap' } });
    expect(woningUitMuren(dakenMetBron(leeg(), 'bag3d', kaartVan(hoek))!)).not.toHaveProperty('garage');
  });

  it('knipt niet als er al op de kaart getekend is, en ruimt de lage delen op bij een andere bron', () => {
    const heel = dakenMetBron(leeg(), 'bag3d', kaartVan(hoek), null, false)!;
    expect(heel.gebouwen).toHaveLength(1);
    expect(heel.gebouwen![0]!.omtrek).toHaveLength(6);
    expect(woningUitMuren(heel)!.soort).toBe('hoek');
    const geknipt = dakenMetBron(leeg(), 'bag3d', kaartVan(hoek))!;
    const osm = dakenMetBron(geknipt, 'osm', kaartVan(hoek, false))!;
    expect(osm.gebouwen!.map((g) => g.id)).toEqual(['huis']);
    expect(dakenMetBron(geknipt, 'zelf', null)).not.toHaveProperty('woonmuren');
    // Opnieuw dezelfde kaart geeft ze niet dubbel, en niet waar de bewoner al een eigen garage heeft.
    expect(dakenMetBron(geknipt, 'bag3d', kaartVan(hoek))!.gebouwen).toHaveLength(3);
    const eigen = { id: 'garage', soort: 'garage' as const, bron: 'bewoner' as const, omtrek: vak(24, 1, 3, 8), dakvorm: 'plat' as const, nokDeg: 0 };
    const met = dakenMetBron(leeg({ gebouwen: [eigen] }), 'bag3d', kaartVan(hoek))!;
    expect(met.gebouwen!.filter((g) => g.soort === 'garage')).toEqual([eigen]);
  });

  it('kijkt bij dezelfde kaart opnieuw naar de buren, maar ruilt hoogtes niet voor een omtrek', () => {
    const { woonmuren: _w, ...oud } = dakenMetBron(leeg(), 'bag3d', kaartVan(hoek))!;
    const vers = kaartVernieuwd(oud, 'bag3d', { osm: null, bag3d: kaartVan(hoek) })!;
    expect(vers.woonmuren!.met).toBe('hoogtes');
    expect(kaartVernieuwd(vers, 'bag3d', { osm: null, bag3d: kaartVan(hoek) })).toBeNull();
    const opOsm = dakenMetBron(leeg(), 'osm', kaartVan(hoek, false), kaartVan(hoek))!;
    expect(opOsm.woonmuren!.met).toBe('hoogtes');
    expect(kaartVernieuwd(opOsm, 'osm', { osm: kaartVan(hoek, false), bag3d: { stand: 'fout' } })?.woonmuren?.met ?? 'hoogtes').toBe('hoogtes');
  });

  it('tekent de rij van voren, met de hoogtes en de gestreepte muur', () => {
    const w = woonmuren(hoek, anderen(hoek));
    const delen = vooraanzicht(w.rij!, ([x, y]) => [x, y]);
    expect(delen.map((d) => [d.eigen, d.hoofd])).toEqual([[false, true], [true, true], [true, false], [false, false], [false, true]]);
    expect(delen.map((d) => d.muur ?? false)).toEqual([true, false, false, false, false]);
    expect(delen[1]).toMatchObject({ goot: 5, nok: 7 });
    expect(delen[2]!.nok).toBe(3.3);
    expect(delen[1]!.breed).toBeCloseTo(6, 0);
    expect(vooraanzicht([], ([x, y]) => [x, y])).toEqual([]);
  });

  it('negeert bewaarde muren die niet kloppen, en houdt de rest', () => {
    const d = dakenMetBron(leeg(), 'bag3d', kaartVan(hoek))!;
    const kapot = { ...d, woonmuren: { ...d.woonmuren!, muren: [{ a: [0, 'x'], b: [0, 0], buur: 0, verder: true }] } };
    const r = leesDaken(kapot);
    expect('daken' in r && r.daken).not.toHaveProperty('woonmuren');
    expect('daken' in r && r.daken!.gebouwen).toHaveLength(3);
  });
});

describe('het voorstel één keer opnieuw', () => {
  it('onthoudt dat de bewoner het zag', () => {
    const known = { zoneIds: new Set<string>(), deviceIds: new Set<string>(), opvolgers: new Map<string, string>() } as never;
    const basis = { versie: 1, etages: {}, kamers: [], apparaten: {}, woning: 'hoek', buren: ['links'] };
    const met = validateLayout({ ...basis, woningGezien: true }, known);
    expect(met.ok && met.layout.woningGezien).toBe(true);
    const zonder = validateLayout({ ...basis, woningGezien: 'ja' }, known);
    expect(zonder.ok && 'woningGezien' in zonder.layout).toBe(false);
  });
});
