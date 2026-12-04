/**
 * Je huis, stap 3 (besluit 368, 373): de vorm opnieuw van de kaart met de keuzes van de bewoner,
 * opnieuw beginnen met een deel van de tekening, en alles definitief verwijderen.
 */
import { describe, expect, it } from 'vitest';
import { allesWeg, leesOpnieuw, proefMetKeuzes, vormWeg, zonderTekening } from '../src/web/jehuis-opnieuw.js';
import type { Daken } from '../src/web/daken.js';
import type { Layout } from '../src/web/layout.js';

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

  it('definitief verwijderen: ook hoe je begon, het erf en wat je over het huis koos; de kamers en apparaten blijven (besluit 373)', () => {
    const met = { ...l, manier: 'kaart', erf: { u: 0, v: 0, b: 10, d: 20 }, erfGrens: { bron: 'eigen', punten: [] }, woning: 'hoek', buren: ['links'], burenDeel: {}, burenKoud: true } as unknown as Layout;
    const uit = allesWeg(met);
    for (const k of ['manier', 'erf', 'erfGrens', 'woning', 'buren', 'burenDeel', 'burenKoud', 'plattegrond', 'openingen', 'plattegrondBron']) expect(uit, k).not.toHaveProperty(k);
    expect(uit.kamers.map((k) => k.id)).toEqual(['woonkamer', 'slaap']);
    expect(uit.apparaten['lamp']).toEqual({ kamer: 'woonkamer', zone: null });
  });

  it('de vorm weg: geen gebouwen en geen voorkant; de panelen blijven, zonder gebouw (besluit 373)', () => {
    const d = {
      vlakken: [{ letter: 'A', azimuthDeg: 180, tiltDeg: 35, panelen: 10, wpPerPaneel: 400, gebouw: 'hoofd', kant: 'voor' }],
      voorgevelDeg: 200,
      straatBevestigd: true,
      omvormerW: 3000,
      gebouwen: [{ id: 'hoofd', soort: 'hoofdhuis', bron: 'kaart' }],
      omgeving: [{ id: 'buur' }],
    } as unknown as Daken;
    expect(vormWeg(d)).toEqual({ vlakken: [{ letter: 'A', azimuthDeg: 180, tiltDeg: 35, panelen: 10, wpPerPaneel: 400 }], voorgevelDeg: null, omvormerW: 3000 });
  });
});
