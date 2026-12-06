/*
 * Het huis draaien met wat er getekend is (besluit 362): alles blijft in het
 * echt op zijn plek, en de bewoner kiest wat de kamers doen. Met een verzonnen
 * huis: 7 m breed en 8 m diep met de straat in het oosten, rechts een garage
 * die op de kaart achter het huis doorloopt, en achterin een schuurtje.
 */
import { describe, expect, it } from 'vitest';

import type { Daken, Gebouw, Xy } from '../src/web/daken.js';
import { draaiEtage, draaiHuis, draaiKapellen, draaiOpening, draaiPunt, draaiRuimtes, draaiTussen, draaiVak, draaiZoneLijn, opVorm, type Draai, type NieuweVorm } from '../src/web/huisdraai.js';
import { assenVan, bronVorm, dakenMetBron, gebouwBestaatNiet, GEBOUW_OP_ERF, HUIS_OP_ERF, kaderVan, metSchuurtjes, naVoorkant, staatGedraaid, straatKies, stratenMetKant, uitKaart, voorkantVan, type Opening, type Vak } from '../src/web/huistekening.js';
import type { Layout } from '../src/web/layout.js';
import type { Woonmuren } from '../src/web/woonmuren.js';

const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const huis: Gebouw = { id: 'hoofd', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: blok(-4, -3.5, 4, 3.5), dakvorm: 'zadel', nokDeg: 0, dakBron: 'kaart', hoogteGoot: 5, hoogteNok: 7, lagen: 2 };
const laag = (n: number, omtrek: Xy[]): Gebouw => ({ id: `laag-${n}`, soort: 'uitbouw', bron: 'kaart', kaart: 'bag3d', omtrek, dakvorm: 'plat', nokDeg: 0 });
/** Een schuurtje van 3 bij 4 m dat 10 graden schuin staat, met zijn midden hier. */
const schuur = (mx: number, my: number): Xy[] => {
  const [c, s] = [Math.cos(Math.PI / 18), Math.sin(Math.PI / 18)];
  return blok(-2, -1.5, 2, 1.5).map(([x, y]) => [mx + x * c - y * s, my + x * s + y * c]);
};
const woonmuren: Woonmuren = {
  met: 'hoogtes',
  // Het buurhuis staat in het zuiden: van de straat gezien links. In het noorden alleen garage tegen garage.
  muren: [{ a: [-4, -3.5], b: [4, -3.5], buur: 0, verder: true }],
  laag: [{ a: [-4, 6.5], b: [3.5, 6.5] }],
};
/** Zoals het mis ging: de kaart gekozen toen de voorkant nog niet bekend was (dan is het het zuiden). */
const daken = ({ zonderPerceel, ...extra }: Partial<Daken> & { zonderPerceel?: true } = {}): Daken => ({
  vlakken: [],
  voorgevelDeg: null,
  omvormerW: null,
  gebouwen: [huis, laag(1, blok(-7, 3.5, 3.5, 6.5)), laag(2, blok(-7, -3.5, -4, 3.5))],
  omgeving: [blok(-7, -10.5, 4, -3.5), schuur(-19, -1.7), schuur(-19, -12)],
  straten: [{ richtingDeg: 90, afstand: 12, adres: true }],
  straatBevestigd: true,
  ...(zonderPerceel ? {} : { perceel: blok(-22, -3.5, 8, 6.5) }),
  woonmuren,
  ...extra,
});
const kort = (d: Daken) => bronVorm(d, voorkantVan(d), null, 2).blokken.map((b) => [b.id, b.soort, b.u, b.v, b.b, b.d]);
const oppervlakte = (vakken: readonly Vak[]) => Math.round(vakken.reduce((s, [, , b, d]) => s + b * d, 0) * 10) / 10;
const alleVakken = (lijst: readonly { readonly vakken: readonly Vak[] }[]) => lijst.flatMap((r) => r.vakken);

describe('draaien met kwartslagen', () => {
  it('houdt elk punt op zijn plek in het echt, van elke voorkant naar elke andere', () => {
    const pand = { omtrek: blok(-4, -3.5, 4, 3.5), bron: 'kaart' as const };
    const gezien = new Set<number>();
    for (const van of [0, 90, 180, 270]) {
      for (const naar of [0, 90, 180, 270]) {
        const [a, b] = [kaderVan(pand, van), kaderVan(pand, naar)];
        const d = draaiTussen(a, b);
        gezien.add(d.kwart);
        for (const [u, v] of [[0, 0], [2.5, 1], [-3, 9.4]] as const) {
          const echt: Xy = [a.oorsprong[0] + u * a.uAs[0] + v * a.vAs[0], a.oorsprong[1] + u * a.uAs[1] + v * a.vAs[1]];
          const [p, q] = uitKaart(b, echt);
          const [x, y] = draaiPunt(d, u, v);
          expect(x, `${van} naar ${naar}`).toBeCloseTo(p, 6);
          expect(y, `${van} naar ${naar}`).toBeCloseTo(q, 6);
        }
      }
    }
    expect([...gezien].sort()).toEqual([0, 1, 2, 3]);
  });

  const kwart: Draai = { kwart: 1, breed: 8, diep: 7 };
  const terug: Draai = { kwart: 3, breed: 7, diep: 8 };

  it('draait vakken, trappen, deuren, zonelijnen en dakkapellen mee, en met dezelfde draai terug is alles gelijk', () => {
    expect(draaiVak(kwart, [1, 2, 3, 1.5])).toEqual([2, 4, 1.5, 3]);
    // De trap ging naar rechts omhoog (het oosten); de straat ligt daar nu, dus hij gaat naar de straat.
    expect(draaiRuimtes(kwart, [{ naam: 'Trap', soort: 'trap', omhoog: 'o', vakken: [[0, 0, 2, 1]] }])).toEqual([{ naam: 'Trap', soort: 'trap', omhoog: 'z', vakken: [[0, 6, 1, 2]] }]);
    // Een deur in de rechtermuur is nu een deur in de voorgevel; hij draait nog steeds naar buiten.
    const deur: Opening = { id: 'o1', soort: 'voordeur', as: 'u', op: 8, van: 2, tot: 3, scharnier: 'van', kant: 1 };
    expect(draaiOpening(kwart, deur)).toEqual({ ...deur, as: 'v', op: 0, van: 2, tot: 3, scharnier: 'van', kant: -1 });
    // Een raam in de voorgevel staat nu rechtop in een zijmuur: zijn eind ligt dan vooraan.
    const pui: Opening = { id: 'o2', soort: 'schuifpui', as: 'v', op: 0, van: 1, tot: 4, schuift: 'tot' };
    expect(draaiOpening(kwart, pui)).toEqual({ ...pui, as: 'u', op: 0, van: 4, tot: 7, schuift: 'van' });
    // De zone links van de lijn ligt nu achter de lijn: de zones wisselen om.
    expect(draaiZoneLijn(kwart, { as: 'u', op: 3 })).toEqual({ lijn: { as: 'v', op: 5 }, om: true });
    expect(draaiZoneLijn(kwart, { as: 'v', op: 3 })).toEqual({ lijn: { as: 'u', op: 3 }, om: false });
    // Een dakkapel op de rechterkant van het dak (de nok naar achter) ligt nu aan de voorkant.
    const kapel = [{ kant: 1 as const, van: 1, tot: 3, diep: 1.5 }];
    expect(draaiKapellen(kwart, kapel, 'y')).toEqual([{ kant: 0, van: 1, tot: 3, diep: 1.5 }]);

    expect(draaiVak(terug, draaiVak(kwart, [1, 2, 3, 1.5]))).toEqual([1, 2, 3, 1.5]);
    for (const o of [deur, pui]) expect(draaiOpening(terug, draaiOpening(kwart, o))).toEqual(o);
    expect(draaiKapellen(terug, draaiKapellen(kwart, kapel, 'y'), 'x')).toEqual(kapel);
    expect(draaiZoneLijn(terug, draaiZoneLijn(kwart, { as: 'u', op: 3 }).lijn)).toEqual({ lijn: { as: 'u', op: 3 }, om: true });
  });

  it('zet kamers op een andere vorm: wat erbuiten ligt valt weg, wat leeg blijft is een vak zonder naam', () => {
    const uit = opVorm([{ kamer: 'woonkamer', vakken: [[0, 0, 8, 4]] }, { kamer: 'hok', vakken: [[7.5, 0, 1, 1]] }], [[0, 0, 7, 8]]);
    expect(uit).toEqual([{ kamer: 'woonkamer', vakken: [[0, 0, 7, 4]] }, { vakken: [[0, 4, 7, 4]] }]);
  });
});

describe('een huis dat gedraaid staat', () => {
  it('ziet dat aan de straat, ook als de bewoner eerder Laat zo moest kiezen', () => {
    const d = daken();
    expect(stratenMetKant(d)[0]).toMatchObject({ kant: 'rechts', adres: true });
    expect(staatGedraaid(d)).toBe('rechts');
    // Is de voorkant bekend, door de bewoner of uit de straat, dan vraagt Je huis niets. Zonder kaart ook niet.
    expect(staatGedraaid(daken({ voorgevelDeg: 180 }))).toBeNull();
    expect(staatGedraaid(daken({ tekenVoorDeg: 180 }))).toBeNull();
    expect(staatGedraaid(daken({ straten: [{ richtingDeg: 90, afstand: 12, adres: false }] }))).toBeNull();
    expect(staatGedraaid(daken({ gebouwen: [{ ...huis, bron: 'bewoner' }] }))).toBeNull();
    // Laat zo legt de voorkant vast zoals hij staat: er verandert niets, en de vraag komt niet terug.
    const laat = straatKies(d, 'voor')!;
    expect(laat).toMatchObject({ voorgevelDeg: null, tekenVoorDeg: 180 });
    expect(staatGedraaid(laat)).toBeNull();
    expect(kort(laat)).toEqual(kort(d));
  });

  it('zet na het draaien het lage deel, het deel erachter en het schuurtje op hun plek', () => {
    // Eerst: een kwartslag verkeerd, en de garage loopt door tot achteraan.
    expect(kort(daken())).toEqual([
      ['hoofd', 'hoofdhuis', 0, 0, 8, 7],
      ['laag-1', 'uitbouw', -3, 7, 10.5, 3],
      ['laag-2', 'uitbouw', -3, 0, 3, 7],
    ]);
    const goed = straatKies(daken(), 'rechts')!;
    expect(goed).toMatchObject({ voorgevelDeg: 90, straatBevestigd: true });
    const uit = kort(goed);
    expect(uit.slice(0, 3)).toEqual([
      ['hoofd', 'hoofdhuis', 0, 0, 7, 8],
      // Smal en naast het huis, maar de kaart noemt het geen garage (besluit 375).
      ['laag-1', 'uitbouw', 7, 0.5, 3, 7.5],
      ['laag-2', 'uitbouw', 0, 8, 10, 3],
    ]);
    // Het schuurtje staat ruim 20 m van het huis, recht op het erf. Dat van de buren niet.
    expect(uit).toHaveLength(4);
    expect(uit[3]!.slice(0, 2)).toEqual(['schuur-1', 'tuinhuis']);
    const [u, v, b, diep] = uit[3]!.slice(2) as number[];
    expect([b, diep]).toEqual([3, 4]);
    expect(u).toBeGreaterThanOrEqual(0);
    expect(v! + diep!).toBeLessThanOrEqual(26);
    expect(goed.omgeving).toHaveLength(2);
    expect(bronVorm(goed, 90, null, 2).kadasterErf).toEqual({ u: 0, v: -4, b: 10, d: 30 });
    // Nog een keer verandert er niets.
    expect(naVoorkant(goed)).toEqual(goed);
  });

  it('laat de lage delen met rust als ze niet samen achter het huis liggen, of als de bewoner hun dak koos', () => {
    // Een lang laag deel zonder iets achter het huis blijft een lang laag deel.
    const lang = straatKies(daken({ gebouwen: [huis, laag(1, blok(-7, 3.5, 3.5, 6.5))], zonderPerceel: true }), 'rechts')!;
    expect(kort(lang)[1]).toEqual(['laag-1', 'uitbouw', 7, 0.5, 3, 10.5]);
    const eigen = daken({ gebouwen: [huis, { ...laag(1, blok(-7, 3.5, 3.5, 6.5)), dakvorm: 'zadel', dakBron: 'bewoner' }], zonderPerceel: true });
    expect(straatKies(eigen, 'rechts')!.gebouwen![1]).toEqual(eigen.gebouwen![1]);
  });

  it('zet een schuurtje er alleen bij op je eigen erf, en niet als het er niet meer staat', () => {
    const kaart = { stand: 'huis', hoofdhuis: huis.omtrek, omgeving: daken().omgeving! };
    const gekozen = dakenMetBron(daken({ gebouwen: [], omgeving: [] }), 'osm', kaart)!;
    expect(gekozen.gebouwen!.map((g) => g.id)).toContain('schuur-1');
    // Opnieuw dezelfde kaart geeft er geen tweede bij.
    expect(dakenMetBron(gekozen, 'osm', kaart)!.gebouwen!.filter((g) => g.soort === 'tuinhuis')).toHaveLength(1);
    // Bestaat niet meer: dan blijft het weg.
    const weg = gebouwBestaatNiet(gekozen, { id: 'schuur-1' })!;
    expect(dakenMetBron(weg, 'osm', kaart)!.gebouwen!.some((g) => g.soort === 'tuinhuis')).toBe(false);
    // Is er al getekend, dan verandert er niets aan het erf. Zonder perceel weet SunArc niet van wie het is.
    expect(dakenMetBron(daken({ gebouwen: [], omgeving: [] }), 'osm', kaart, null, false)!.gebouwen!.some((g) => g.soort === 'tuinhuis')).toBe(false);
    expect(metSchuurtjes(daken({ zonderPerceel: true })).gebouwen).toHaveLength(3);
    // Heeft de bewoner daar zelf al een tuinhuis, dan blijft dat het enige.
    const eigen: Gebouw = { id: 'tuinhuis', soort: 'tuinhuis', bron: 'bewoner', omtrek: blok(-22, -3.5, -15, 0), dakvorm: 'plat', nokDeg: 0 };
    expect(metSchuurtjes(daken({ gebouwen: [huis, eigen] })).gebouwen).toEqual([huis, eigen]);
  });
});

describe('de hele indeling draait mee', () => {
  const n = { metErf: true, garageBinnen: false, beneden: 'bg', buiten: 'buiten', namen: { garage: 'Garage', schuur: 'Schuur' } };
  const kamer = (id: string, etage: string) => ({ id, naam: id, etage, zones: [], regelzone: null, haGebied: null });
  /** De kamers passen bij de straat (de hal loopt van voor naar achter), Buiten is op de kaart getekend. */
  const layout = {
    versie: 1,
    etages: {},
    kamers: [
      { ...kamer('woonkamer', 'bg'), zones: [{ id: 'zit', naam: 'Zit' }, { id: 'eet', naam: 'Eet' }], zoneLijn: { as: 'v', op: 3 } },
      kamer('hal', 'bg'),
      kamer('slaapkamer', 'e1'),
      kamer('overkapping', 'buiten'),
    ],
    apparaten: {
      lamp: { kamer: 'woonkamer', zone: 'zit', plek: { etage: 'bg', u: 1, v: 2 } },
      rand: { kamer: 'hal', zone: null, plek: { etage: 'bg', u: 7.6, v: 1 } },
      buitenlamp: { kamer: 'overkapping', zone: null, plek: { etage: 'buiten', u: -10, v: 2 } },
    },
    plattegrond: {
      bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5, 7]] }, { kamer: 'hal', vakken: [[5, 0, 3, 10]] }],
      e1: [{ kamer: 'slaapkamer', vakken: [[0, 0, 8, 7]] }],
      buiten: [{ kamer: HUIS_OP_ERF, vakken: [[-3, 0, 11, 7], [-3, 7, 10.5, 3]] }, { kamer: 'overkapping', vakken: [[-12, 0, 5, 4]] }, { vakken: [[-18, 0, 6, 10], [-12, 4, 9, 6], [-7, 0, 4, 4]] }],
    },
    woning: 'vrijstaand',
    buren: [],
    woningGezien: true,
    erf: 'kadaster',
  } as unknown as Layout;

  it('zet het huis in een keer goed: de muur met de buren, Buiten en de plekken', () => {
    const uit = draaiHuis(daken(), layout, 'rechts', 'blijven', n, 2)!;
    // De dakhoogtes zeggen hoekhuis met de buren links; vrijstaand hoorde bij de verkeerde voorkant.
    expect(uit.layout).toMatchObject({ woning: 'hoek', buren: ['links'], woningGezien: true, woningGezienStraat: true, erf: 'kadaster' });
    const buiten = uit.layout.plattegrond!['buiten']!;
    // Het huis op het erf is precies het huis en zijn lage delen, anders begint Buiten op de tekentafel opnieuw.
    expect(buiten[0]).toEqual({ kamer: HUIS_OP_ERF, vakken: [[0, 0, 7, 8], [7, 0.5, 3, 7.5], [0, 8, 10, 3]] });
    // De overkapping ligt in het echt op dezelfde plek, en wat er hing ook.
    expect(buiten.find((r) => r.kamer === 'overkapping')).toEqual({ kamer: 'overkapping', vakken: [[0, 15, 4, 5]] });
    expect(uit.layout.apparaten['buitenlamp']!.plek).toEqual({ etage: 'buiten', u: 2, v: 18 });
    // Het lage deel hoort bij het huis (besluit 375), het schuurtje is nieuw: een vast vak, precies het gebouw.
    expect(buiten.filter((r) => r.kamer?.startsWith(GEBOUW_OP_ERF)).map((r) => [r.kamer, r.vakken.length])).toEqual([[`${GEBOUW_OP_ERF}schuur-1`, 1]]);
    expect(buiten.some((r) => r.naam)).toBe(false);
    // Er is niets weg, en niets ligt dubbel.
    const over = alleVakken(buiten);
    expect(oppervlakte(over)).toBeCloseTo(oppervlakte(alleVakken(layout.plattegrond!['buiten']!)), 1);
    for (const [i, [u, v, b, d]] of over.entries()) expect(over.slice(i + 1).some(([p, q, r, s]) => Math.min(u + b, p + r) - Math.max(u, p) > 0.01 && Math.min(v + d, q + s) - Math.max(v, q) > 0.01)).toBe(false);
  });

  it('maakt van een garage die je al bij Buiten tekende een vast vak, en draait de rest mee', () => {
    const garage = laag(1, blok(-4, 3.5, 3.5, 6.5));
    const met = daken({ gebouwen: [huis, { ...garage, id: 'garage', soort: 'garage' }], omgeving: [] });
    const getekend = { ...layout, plattegrond: { buiten: [{ kamer: HUIS_OP_ERF, vakken: [[0, 0, 8, 7]] }, { kamer: 'overkapping', vakken: [[0, 7, 7.5, 3]] }] } } as unknown as Layout;
    const uit = draaiHuis(met, getekend, 'rechts', 'mee', n, 2)!.layout.plattegrond!['buiten'];
    expect(uit).toEqual([{ kamer: HUIS_OP_ERF, vakken: [[0, 0, 7, 8]] }, { kamer: `${GEBOUW_OP_ERF}garage`, vakken: [[7, 0.5, 3, 7.5]] }]);
    // Koos de bewoner dat de garage binnen hoort, dan hoort hij bij het huis op het erf.
    const binnen = daken({ gebouwen: [huis, { ...garage, id: 'garage', soort: 'garage', hoort: 'binnen' }], omgeving: [] });
    const metBinnen = draaiHuis(binnen, getekend, 'rechts', 'mee', n, 2)!.layout.plattegrond!['buiten']!;
    expect(metBinnen.some((r) => r.kamer?.startsWith(GEBOUW_OP_ERF))).toBe(false);
    expect(oppervlakte(metBinnen[0]!.vakken)).toBeCloseTo(7 * 8 + 3 * 7.5, 1);
  });

  it('laat de kamers staan ten opzichte van de straat, op de nieuwe vorm', () => {
    const { layout: uit } = draaiHuis(daken(), layout, 'rechts', 'blijven', n, 2)!;
    const bg = uit.plattegrond!['bg']!;
    expect(bg[0]).toEqual({ kamer: 'woonkamer', vakken: [[0, 0, 5, 7]] });
    // De hal was 3 m breed en liep tot 10 m: hij stopt bij de muren van nu, en loopt door in het lage deel.
    expect(oppervlakte(bg[1]!.vakken)).toBe(29.5);
    expect(oppervlakte(alleVakken(bg))).toBe(7 * 8 + 10 * 3 + 3 * 7.5);
    expect(oppervlakte(alleVakken(uit.plattegrond!['e1']!))).toBe(56);
    expect(uit.kamers[0]).toMatchObject({ zoneLijn: { as: 'v', op: 3 }, zones: [{ id: 'zit' }, { id: 'eet' }] });
    expect(uit.apparaten['lamp']!.plek).toEqual({ etage: 'bg', u: 1, v: 2 });
    // In het lage deel, dat bij het huis hoort (besluit 375), houdt een apparaat zijn plek.
    expect(uit.apparaten['rand']!.plek).toEqual({ etage: 'bg', u: 7.6, v: 1 });
    // Wat nu buiten de muren zou hangen, krijgt weer een gewone plek in zijn kamer.
    const buitenMuren = { ...layout, apparaten: { ...layout.apparaten, rand: { kamer: 'hal', zone: null, plek: { etage: 'bg', u: 7.6, v: 12 } } } } as unknown as Layout;
    expect(draaiHuis(daken(), buitenMuren, 'rechts', 'blijven', n, 2)!.layout.apparaten['rand']).toEqual({ kamer: 'hal', zone: null });
  });

  it('of draait de kamers mee, met hun zones en apparaten', () => {
    const { layout: uit } = draaiHuis(daken(), layout, 'rechts', 'mee', n, 2)!;
    expect(uit.plattegrond!['bg']![0]).toEqual({ kamer: 'woonkamer', vakken: [[0, 3, 7, 5]] });
    expect(uit.plattegrond!['e1']).toEqual([{ kamer: 'slaapkamer', vakken: [[0, 0, 7, 8]] }]);
    // Het lage deel hoort bij het huis (besluit 375): de hal loopt erin door.
    expect(uit.plattegrond!['bg']![1]).toEqual({ kamer: 'hal', vakken: [[0, 0, 10, 3]] });
    expect(uit.kamers[0]).toMatchObject({ zoneLijn: { as: 'u', op: 3 }, zones: [{ id: 'zit' }, { id: 'eet' }] });
    expect(uit.apparaten['lamp']!.plek).toEqual({ etage: 'bg', u: 2, v: 7 });
  });

  it('houdt een laag deel van de kaart bij het huis, ook zonder kamer Garage (besluit 375)', () => {
    const blokken = draaiHuis(daken(), layout, 'rechts', 'blijven', n, 2)!.blokken;
    const bij = (x: Partial<NieuweVorm>) => oppervlakte(alleVakken(draaiEtage('bg', [{ kamer: 'hal', vakken: [[0, 0, 20, 12]] }], { kwart: 1, breed: 8, diep: 7 }, 'blijven', { ...n, blokken, eerder: [], ...x })));
    expect(bij({})).toBe(86 + 22.5);
    expect(bij({ garageBinnen: true })).toBe(86 + 22.5);
  });

  it('houdt een vleugel op de etages erboven, niet in een kelder', () => {
    const blokken = [
      { id: 'hoofd', soort: 'hoofdhuis' as const, u: 0, v: 0, b: 8, d: 7, dak: 'zadel' as const, nokLangs: 'x' as const },
      { id: 'uit-1', soort: 'uitbouw' as const, u: 8, v: 0, b: 4, d: 4, dak: 'zadel' as const, nokLangs: 'y' as const, vleugel: true as const },
    ];
    const etage = (id: string) => oppervlakte(alleVakken(draaiEtage(id, [{ kamer: 'slaap', vakken: [[0, 0, 12, 7]] }], { kwart: 0, breed: 12, diep: 7 }, 'blijven', { ...n, blokken, eerder: [], erboven: ['1e'] })));
    expect(etage('1e')).toBe(56 + 16);
    expect(etage('kelder')).toBe(56);
  });

  it('draait een huis zonder kaart niet, en stelt zonder dakhoogtes de buren opnieuw voor', () => {
    expect(draaiHuis(daken({ gebouwen: [{ ...huis, bron: 'bewoner' }] }), layout, 'rechts', 'mee', n, 2)).toBeNull();
    const omtrek = draaiHuis(daken({ woonmuren: { ...woonmuren, met: 'omtrek' } }), layout, 'rechts', 'mee', n, 2)!.layout;
    expect(omtrek.woning).toBe('vrijstaand');
    expect(omtrek.buren).toBeUndefined();
    expect(omtrek.woningGezien).toBeUndefined();
    // Een appartement houdt wat de bewoner koos.
    const flat = draaiHuis(daken(), { ...layout, woning: 'appartement', buren: ['achter'] }, 'rechts', 'mee', n, 2)!.layout;
    expect(flat).toMatchObject({ woning: 'appartement', buren: ['achter'] });
  });

  it('gebruikt dezelfde assen als de tekening', () => {
    const goed = straatKies(daken(), 'rechts')!;
    expect(draaiTussen(assenVan(daken())!, assenVan(goed)!)).toEqual({ kwart: 1, breed: 8, diep: 7 });
  });
});
