/**
 * Je huis, stap 3 (besluit 368): wat de proef anders ziet, per punt overnemen,
 * en opnieuw beginnen met een deel van de tekening.
 */
import { describe, expect, it } from 'vitest';
import { leesOpnieuw, neemOver, proefMetKeuzes, verschillen, zonderTekening } from '../src/web/jehuis-opnieuw.js';
import type { BronVorm } from '../src/web/huistekening.js';
import type { Daken } from '../src/web/daken.js';
import type { Layout } from '../src/web/layout.js';

const blok = (id: string, soort: string, b: number, d: number, nok?: number) => ({ id, soort, u: 0, v: 0, b, d, dak: 'plat', nokLangs: 'x', ...(nok != null ? { nok } : {}) });
const vorm = (blokken: ReturnType<typeof blok>[]) => ({ blokken }) as unknown as BronVorm;

describe('de kaart opnieuw proberen', () => {
  it('noemt wat anders is per gebouw, en niet wat binnen 20 cm blijft', () => {
    const nu = vorm([blok('hoofd', 'hoofdhuis', 6, 9.9, 6.9), blok('laag-1', 'garage', 3.1, 6.2, 2.8), blok('schuur-1', 'tuinhuis', 3, 3.7)]);
    const proef = vorm([blok('hoofd', 'hoofdhuis', 6.1, 9.2, 7.2), blok('laag-1', 'garage', 3.1, 6.3, 2.8), blok('laag-3', 'uitbouw', 2, 3)]);
    expect(verschillen(nu, proef)).toEqual([
      { id: 'hoofd:maat', wat: 'maat', blok: 'hoofd', soort: 'hoofdhuis', nu: [6, 9.9], proef: [6.1, 9.2] },
      { id: 'hoofd:hoogte', wat: 'hoogte', blok: 'hoofd', soort: 'hoofdhuis', nu: [6.9], proef: [7.2] },
      { id: 'schuur-1:weg', wat: 'weg', blok: 'schuur-1', soort: 'tuinhuis', nu: [3, 3.7], proef: null },
      { id: 'laag-3:erbij', wat: 'erbij', blok: 'laag-3', soort: 'uitbouw', nu: null, proef: [2, 3] },
    ]);
  });

  it('neemt alleen over wat gekozen is, en laat de dakvlakken van nu staan', () => {
    const vierkant = (b: number, d: number): [number, number][] => [[0, 0], [b, 0], [b, d], [0, d]];
    const vlak = { letter: 'A', azimuthDeg: 180, tiltDeg: 35, panelen: 10, wpPerPaneel: 400, gebouw: 'hoofd' };
    const nu = {
      vlakken: [vlak],
      voorgevelDeg: 180,
      omvormerW: 3000,
      gebouwen: [
        { id: 'hoofd', soort: 'hoofdhuis', bron: 'kaart', omtrek: vierkant(6, 9.9), dakvorm: 'zadel', nokDeg: 90, hoogteNok: 6.9 },
        { id: 'schuur-1', soort: 'tuinhuis', bron: 'bewoner', omtrek: vierkant(3, 3.7), dakvorm: 'zadel', nokDeg: 0, kaartOmtrek: vierkant(3.2, 3.7) },
      ],
    } as unknown as Daken;
    const proef = {
      vlakken: [],
      voorgevelDeg: 200,
      omvormerW: null,
      gebouwen: [
        { id: 'hoofd', soort: 'hoofdhuis', bron: 'kaart', omtrek: vierkant(6, 9.2), dakvorm: 'zadel', nokDeg: 90, hoogteNok: 7.2, hoogteGoot: 5 },
        { id: 'schuur-1', soort: 'tuinhuis', bron: 'kaart', kaart: 'osm', omtrek: vierkant(3.2, 3.7), dakvorm: 'zadel', nokDeg: 0 },
      ],
    } as unknown as Daken;
    const keuze = [
      { id: 'hoofd:hoogte', wat: 'hoogte' as const, blok: 'hoofd', soort: 'hoofdhuis', nu: [6.9], proef: [7.2] },
      { id: 'schuur-1:maat', wat: 'maat' as const, blok: 'schuur-1', soort: 'tuinhuis', nu: [3, 3.7], proef: [3.2, 3.7] },
    ];
    const uit = neemOver(nu, proef, keuze);
    expect(uit.vlakken).toEqual([vlak]);
    expect(uit.voorgevelDeg).toBe(180);
    expect(uit.omvormerW).toBe(3000);
    const [hoofd, schuur] = uit.gebouwen!;
    // De hoogte overgenomen, de maat van het hoofdhuis niet.
    expect(hoofd).toMatchObject({ omtrek: vierkant(6, 9.9), hoogteNok: 7.2, hoogteGoot: 5 });
    // De maat van de kaart: dan is het tuinhuis weer van de kaart.
    expect(schuur).toMatchObject({ omtrek: vierkant(3.2, 3.7), bron: 'kaart', kaart: 'osm' });
    expect(schuur!.kaartOmtrek).toBeUndefined();
  });
});

describe('de keuzes van de bewoner in de proef', () => {
  it('houdt een eigen dak, de dakkapellen en de gebouwen eromheen; de rest komt van de kaart', () => {
    const kapel = { kant: 'voor', breed: 2, van: 1 };
    const nu = {
      vlakken: [],
      voorgevelDeg: 97,
      omvormerW: null,
      omgeving: [[[0, 0], [1, 0], [1, 1]]],
      gebouwen: [
        { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', omtrek: [], dakvorm: 'zadel', nokDeg: 2, dakBron: 'bewoner', dakkapellen: [kapel], hoogteGoot: 2.1 },
        { id: 'garage', soort: 'garage', bron: 'kaart', omtrek: [], dakvorm: 'plat', nokDeg: 0, dakBron: 'kaart' },
      ],
    } as unknown as Daken;
    const proef = {
      vlakken: [],
      voorgevelDeg: 97,
      omvormerW: null,
      omgeving: [[[5, 5], [6, 5], [6, 6]], [[7, 7], [8, 7], [8, 8]]],
      gebouwen: [
        { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', omtrek: [[0, 0]], dakvorm: 'schild', nokDeg: 90, dakBron: 'kaart', hoogteGoot: 3.9 },
        { id: 'garage', soort: 'garage', bron: 'kaart', omtrek: [[1, 1]], dakvorm: 'zadel', nokDeg: 0, dakBron: 'kaart' },
      ],
    } as unknown as Daken;
    const uit = proefMetKeuzes(nu, proef);
    expect(uit.gebouwen![0]).toMatchObject({ omtrek: [[0, 0]], dakvorm: 'zadel', nokDeg: 2, dakBron: 'bewoner', dakkapellen: [kapel], hoogteGoot: 3.9 });
    // Een dak dat de kaart gaf, mag de proef wel veranderen.
    expect(uit.gebouwen![1]).toMatchObject({ omtrek: [[1, 1]], dakvorm: 'zadel' });
    expect(uit.omgeving).toEqual(nu.omgeving);
  });
});

describe('opnieuw beginnen', () => {
  const l = {
    versie: 1,
    kamers: [
      { id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', zones: [], zoneLijn: { as: 'v', op: 3 } },
      { id: 'slaap', naam: 'Slaap', etage: 'e1', zones: [] },
    ],
    apparaten: { lamp: { kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 1, v: 1 }, raam: 'o1' }, boven: { kamer: 'slaap', zone: null, plek: { etage: 'e1', u: 1, v: 1 } } },
    plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 6]] }], e1: [{ kamer: 'slaap', vakken: [[0, 0, 6, 6]] }], buiten: [{ vakken: [[0, 0, 9, 20]] }] },
    plattegrondBron: 'bag3d',
    openingen: { bg: [{ id: 'o1' }], e1: [{ id: 'o2' }] },
  } as unknown as Layout;

  it('leest alleen wat kan', () => {
    expect(leesOpnieuw('etage:bg')).toEqual({ etage: 'bg' });
    expect(leesOpnieuw('alles')).toBe('alles');
    expect(leesOpnieuw('etage:../x')).toBeNull();
    expect(leesOpnieuw(3)).toBeNull();
  });

  it('haalt één etage weg, met zijn deuren, zonelijnen en plekken; de rest en de kamers blijven', () => {
    const uit = zonderTekening(l, { etage: 'bg' });
    expect(Object.keys(uit.plattegrond!).sort()).toEqual(['buiten', 'e1']);
    expect(Object.keys(uit.openingen!)).toEqual(['e1']);
    expect(uit.plattegrondBron).toBe('bag3d');
    expect(uit.kamers.map((k) => k.id)).toEqual(['woonkamer', 'slaap']);
    expect(uit.kamers[0]!.zoneLijn).toBeUndefined();
    expect(uit.apparaten['lamp']).toEqual({ kamer: 'woonkamer', zone: null });
    expect(uit.apparaten['boven']!.plek).toEqual({ etage: 'e1', u: 1, v: 1 });
  });

  it('het erf alleen, of alles', () => {
    expect(Object.keys(zonderTekening(l, 'erf').plattegrond!).sort()).toEqual(['bg', 'e1']);
    const alles = zonderTekening(l, 'alles');
    expect(alles.plattegrond).toBeUndefined();
    expect(alles.openingen).toBeUndefined();
    expect(alles.plattegrondBron).toBeUndefined();
    expect(Object.values(alles.apparaten).every((a) => !a.plek)).toBe(true);
  });
});
