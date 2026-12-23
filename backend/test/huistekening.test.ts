/**
 * Je huis tekenen (besluit 308, stap 1): wat de tekentafel bewaart, en de vorm
 * waarop hij tekent. Een kamer die verdwijnt of verhuist, mag het bewaren nooit
 * blokkeren.
 */
import { describe, expect, it } from 'vitest';

import { leesDaken, leesKapellen, type Daken, type DakVlak, type Gebouw, type Xy } from '../src/web/daken.js';
import { bijfuncties, bronVanDaken, bronVorm, metVliering, dakenKopie, dakenMetBron, dakkapellen, DEEL, erfOm, erfRuimteOk, GEBOUW_OP_ERF, gebouwHoort, gebouwVleugel, hoortBinnen, HUIS_OP_ERF, leesOpeningen, verschuifOpeningen, gebouwDak, gebouwErbij, gebouwNieuw, ruimteInVak, schuifMetVak, gebouwSoort, gebouwWeg, gebouwMaat, gebouwBestaatNiet, gebouwTerug, gebouwAfdak, gebouwRand, stratenMetKant, straatKies, voorkantUitStraat, voorkantVan, huisUitTekening, kaartVernieuwd, gebouwKapel, kapelVanBewoner, scheefDak, eenPapier, etageHoogtes, lagenOnderDak, leesEtage, leesPlek, leesTekening, leesZoneLijn, tekenSoort, tekenVorm, verschuif, WONING_MAAT, woningUitKaart, zoneVanPlek, binnenRuimteOk, zoneUitTekening, tekeningOmzetten, vakkenMin, erfNaarHuis, garageUitKamers, opTeNoemen, opruimen, type TekenRuimte } from '../src/web/huistekening.js';
import { tekening as dakTekening } from '../src/web/daken-tekening.js';
import { hoortBijVan } from '../src/web/house.js';
import { validateLayout, type LayoutKnown } from '../src/web/layout.js';

const known: LayoutKnown = {
  deviceIds: new Set(['nest', 'light.sfeerverlichting']),
  zoneIds: new Set(['woonkamer']),
  gevelIds: new Set(),
};

const indeling = (extra: Record<string, unknown> = {}) => ({
  versie: 1,
  etages: {},
  kamers: [
    { id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', zones: [{ id: 'keuken', naam: 'Keuken' }, { id: 'zit', naam: 'Zithoek' }], regelzone: 'woonkamer', haGebied: null },
    { id: 'hal', naam: 'Hal', etage: 'bg', zones: [], regelzone: null, haGebied: null },
    { id: 'slaapkamer', naam: 'Slaapkamer', etage: 'e1', zones: [], regelzone: null, haGebied: null },
  ],
  apparaten: { nest: { kamer: 'woonkamer', zone: null } },
  ...extra,
});

describe('de tekening lezen', () => {
  it('bewaart per ruimte de rechthoeken op 10 cm, met een kamer, een eigen naam of niets', () => {
    const r = leesEtage(
      [
        { kamer: 'woonkamer', vakken: [[0, 0, 6.04, 8.4], [6, 4, 4, 4.4]] },
        { naam: '  Meter   kast ', soort: 'berging', vakken: [[6, 0, 1, 1.2]] },
        { naam: 'Trap', soort: 'raket', vakken: [[7, 0, 1.2, 1.4]] },
        { vakken: [[8.2, 0, 1.8, 4]] },
      ],
      (k) => k === 'woonkamer',
    );
    expect(r).toEqual({
      ruimtes: [
        { kamer: 'woonkamer', vakken: [[0, 0, 6, 8.4], [6, 4, 4, 4.4]] },
        { naam: 'Meter kast', soort: 'berging', vakken: [[6, 0, 1, 1.2]] },
        { naam: 'Trap', vakken: [[7, 0, 1.2, 1.4]] },
        { vakken: [[8.2, 0, 1.8, 4]] },
      ],
    });
  });

  it('laat een kamer die hier niet (meer) staat los, en houdt het vak; twee keer dezelfde kamer: de eerste', () => {
    const r = leesEtage(
      [
        { kamer: 'weg', vakken: [[0, 0, 2, 2]] },
        { kamer: 'hal', vakken: [[2, 0, 2, 2]] },
        { kamer: 'hal', vakken: [[4, 0, 2, 2]] },
      ],
      (k) => k === 'hal',
    );
    expect(r).toEqual({ ruimtes: [{ vakken: [[0, 0, 2, 2]] }, { kamer: 'hal', vakken: [[2, 0, 2, 2]] }, { vakken: [[4, 0, 2, 2]] }] });
  });

  it('houdt een open grens: ruimtes met hetzelfde getal zijn één ruimte, elk met zijn eigen kamer (besluit 372)', () => {
    const r = leesEtage(
      [
        { kamer: 'woonkamer', samen: 1, vakken: [[1.8, 0, 4.2, 6.8]] },
        { kamer: 'eethoek', samen: 1, vakken: [[0, 6.8, 6, 2.9]] },
        { naam: 'Nis', samen: 1, vakken: [[6, 6.8, 1, 1]] },
        { kamer: 'hal', samen: 0, vakken: [[0, 0, 1.8, 2.8]] },
        { kamer: 'keuken', samen: 'x', vakken: [[6, 7.8, 3.1, 1.9]] },
      ],
      () => true,
    );
    expect(r).toEqual({
      ruimtes: [
        { kamer: 'woonkamer', samen: 1, vakken: [[1.8, 0, 4.2, 6.8]] },
        { kamer: 'eethoek', samen: 1, vakken: [[0, 6.8, 6, 2.9]] },
        { naam: 'Nis', samen: 1, vakken: [[6, 6.8, 1, 1]] },
        { kamer: 'hal', vakken: [[0, 0, 1.8, 2.8]] },
        { kamer: 'keuken', vakken: [[6, 7.8, 3.1, 1.9]] },
      ],
    });
  });

  it('weigert wat geen tekening kan zijn', () => {
    for (const fout of ['x', [{ vakken: [] }], [{ vakken: [[0, 0, 2]] }], [{ vakken: [[0, 0, -1, 2]] }], [{ vakken: [[500, 0, 1, 1]] }], Array.from({ length: 81 }, () => ({ vakken: [[0, 0, 1, 1]] }))]) {
      expect('fout' in leesEtage(fout, () => true), JSON.stringify(fout).slice(0, 60)).toBe(true);
    }
    expect('fout' in leesEtage([{ vakken: Array.from({ length: 401 }, () => [0, 0, 1, 1]) }], () => true)).toBe(true);
  });

  it('laat een etage die er niet meer is weg, zonder te weigeren', () => {
    expect(leesTekening({ bg: [{ vakken: [[0, 0, 1, 1]] }], weg: [{ vakken: [[0, 0, 1, 1]] }] }, (e) => e === 'bg', () => false)).toEqual({ tekening: { bg: [{ vakken: [[0, 0, 1, 1]] }] } });
  });

  it('houdt een zonelijn alleen bij twee of meer zones, en een plek alleen op een etage die er is', () => {
    expect(leesZoneLijn({ as: 'u', op: 4.03 }, 2)).toEqual({ as: 'u', op: 4 });
    expect(leesZoneLijn({ as: 'u', op: 4 }, 1)).toBeNull();
    expect(leesZoneLijn({ as: 'x', op: 4 }, 2)).toBeNull();
    expect(leesPlek({ etage: 'bg', u: 1.234, v: 2 }, () => true)).toEqual({ etage: 'bg', u: 1.23, v: 2 });
    expect(leesPlek({ etage: 'weg', u: 1, v: 2 }, (e) => e === 'bg')).toBeNull();
    expect(leesPlek({ etage: 'bg', u: 'een' }, () => true)).toEqual({ fout: expect.any(String) });
    expect(leesPlek(null, () => true)).toBeNull();
  });
});

describe('de tekening in de indeling', () => {
  const tekening = {
    bg: [
      { kamer: 'woonkamer', vakken: [[0, 0, 6, 8]] },
      { kamer: 'hal', vakken: [[6, 0, 2, 8]] },
      { kamer: 'slaapkamer', vakken: [[8, 0, 2, 8]] },
    ],
    e1: [{ kamer: 'slaapkamer', vakken: [[0, 0, 10, 8]] }],
    buiten: [{ vakken: [[0, 0, 1, 1]] }],
  };

  it('bewaart de ruimtes, de zonelijn en de plek', () => {
    const r = validateLayout(indeling({ plattegrond: tekening, kamers: indeling().kamers.map((k) => (k.id === 'woonkamer' ? { ...k, zoneLijn: { as: 'v', op: 4 } } : k)), apparaten: { nest: { kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 0.2, v: 7.8 } } } }), known);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Buiten wordt sinds 19 november 2026 ook getekend; de slaapkamer staat niet op de begane grond, dus daar is het een vak zonder naam.
    expect(r.layout.plattegrond).toEqual({ bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 8]] }, { kamer: 'hal', vakken: [[6, 0, 2, 8]] }, { vakken: [[8, 0, 2, 8]] }], e1: [{ kamer: 'slaapkamer', vakken: [[0, 0, 10, 8]] }], buiten: [{ vakken: [[0, 0, 1, 1]] }] });
    expect(r.layout.kamers.find((k) => k.id === 'woonkamer')?.zoneLijn).toEqual({ as: 'v', op: 4 });
    expect(r.layout.apparaten['nest']?.plek).toEqual({ etage: 'bg', u: 0.2, v: 7.8 });
  });

  it('houdt een radiator uit de tekening, ook verborgen, en laat een onbekend apparaat weg (besluit 333)', () => {
    const r = validateLayout(indeling({ plattegrond: tekening, apparaten: { 'radiator:woonkamer': { kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 1, v: 0.2 } }, 'radiator:woonkamer:2': { kamer: 'woonkamer', zone: null }, 'light.bestaat_niet': { kamer: 'woonkamer', zone: null } }, verborgen: ['radiator:woonkamer:2', 'light.bestaat_niet'] }), known);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.layout.apparaten['radiator:woonkamer']?.plek).toEqual({ etage: 'bg', u: 1, v: 0.2 });
    expect(r.layout.apparaten['radiator:woonkamer:2']?.kamer).toBe('woonkamer');
    expect(r.layout.apparaten['light.bestaat_niet']).toBeUndefined();
    expect(r.layout.verborgen).toEqual(['radiator:woonkamer:2']);
  });

  it('blijft bewaren als een kamer weg is, verhuist, of een zone kwijt is', () => {
    const kamers = indeling()
      .kamers.filter((k) => k.id !== 'hal')
      .map((k) => (k.id === 'woonkamer' ? { ...k, zones: [{ id: 'keuken', naam: 'Keuken' }], zoneLijn: { as: 'u', op: 3 } } : k.id === 'slaapkamer' ? { ...k, etage: 'bg' } : k));
    const r = validateLayout(indeling({ kamers, plattegrond: tekening, apparaten: { nest: { kamer: 'woonkamer', zone: null, plek: { etage: 'e7', u: 1, v: 1 } } } }), known);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.layout.plattegrond).toEqual({ bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 8]] }, { vakken: [[6, 0, 2, 8]] }, { kamer: 'slaapkamer', vakken: [[8, 0, 2, 8]] }], e1: [{ vakken: [[0, 0, 10, 8]] }], buiten: [{ vakken: [[0, 0, 1, 1]] }] });
    expect(r.layout.kamers.find((k) => k.id === 'woonkamer')?.zoneLijn).toBeUndefined();
    expect(r.layout.apparaten['nest']?.plek).toBeUndefined();
  });

  it('weigert een tekening die niet kan, met een reden', () => {
    const r = validateLayout(indeling({ plattegrond: { bg: [{ vakken: [[0, 0, 0, 1]] }] } }), known);
    expect(r).toEqual({ ok: false, reden: expect.stringContaining('plattegrond bg') });
  });
});

/*
 * Buiten als eigen tekening (19 november 2026, schets Wand-Huis-Buiten): het
 * erf om de gebouwen, het huis als vast vak, en een deel van een ruimte buiten
 * als eigen vak (`kamer~zone`).
 */
describe('buiten als eigen tekening', () => {
  it('legt het erf om de gebouwen: 3 m opzij, 6 m voor en 12 m achter het huis, en 3 m om een gebouw dat verder staat', () => {
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }])).toEqual({ u: -3, v: -6, b: 16, d: 26 });
    // Een tuinhuis achterin, 20 m van de straat: het erf loopt tot 3 m erachter, niet 12 m.
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }, { soort: 'tuinhuis', u: 2, v: 20, b: 3, d: 2 }])).toEqual({ u: -3, v: -6, b: 16, d: 31 });
    expect(erfOm([])).toBeNull();
    // Een buurhuis tegen de rechtergevel (twee-onder-een-kap): de erfgrens ligt daar tegen het huis; links blijft de strook.
    const buur = [{ punten: [[10, 0], [16, 0], [16, 8], [10, 8]] as [number, number][] }];
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }], buur)).toEqual({ u: -3, v: -6, b: 13, d: 26 });
    // Een garage links en de buur rechts: links tot de garage plus de strook, rechts tegen het huis.
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }, { soort: 'garage', u: -2.5, v: 2, b: 2.5, d: 8 }], buur)).toMatchObject({ u: -5.5, b: 15.5 });
    // Een woning tegen de garage (Ricardo, 20 november 2026): ook daar strak tegen de garage.
    const links = [{ punten: [[-9, 0], [-2.5, 0], [-2.5, 10], [-9, 10]] as [number, number][] }];
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }, { soort: 'garage', u: -2.5, v: 2, b: 2.5, d: 8 }], [...buur, ...links])).toMatchObject({ u: -2.5, b: 12.5 });
    // Een kleine schuur tegen de gevel is geen buurhuis.
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }], [{ punten: [[10, 0], [12.5, 0], [12.5, 8], [10, 8]] }])).toEqual({ u: -3, v: -6, b: 16, d: 26 });
    // Een gebouw verder weg raakt niets.
    expect(erfOm([{ soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }], [{ punten: [[14, 0], [18, 0], [18, 8], [14, 8]] }])).toEqual({ u: -3, v: -6, b: 16, d: 26 });
  });

  it('kent op het erf het huis, een ruimte buiten en een deel ervan', () => {
    const kamers = [{ id: 'tuin', etage: 'buiten', zones: [{ id: 'terras' }, { id: 'border' }] }, { id: 'woonkamer', etage: 'bg', zones: [] }];
    expect(erfRuimteOk(HUIS_OP_ERF, kamers, 'buiten')).toBe(true);
    expect(erfRuimteOk('tuin', kamers, 'buiten')).toBe(true);
    expect(erfRuimteOk(`tuin${DEEL}terras`, kamers, 'buiten')).toBe(true);
    expect(erfRuimteOk(`tuin${DEEL}zwembad`, kamers, 'buiten')).toBe(false);
    expect(erfRuimteOk('woonkamer', kamers, 'buiten')).toBe(false);
    expect(erfRuimteOk(`tuin${DEEL}terras${DEEL}x`, kamers, 'buiten')).toBe(false);
  });

  it('bewaart de tekening van buiten met het huis en de delen, en een plek buiten', () => {
    const buitenKamers = [...indeling().kamers, { id: 'tuin', naam: 'Tuin', etage: 'buiten', zones: [{ id: 'terras', naam: 'Terras' }], regelzone: null, haGebied: null }];
    const plattegrond = { buiten: [{ kamer: HUIS_OP_ERF, vakken: [[3, 6, 10, 8]] }, { kamer: 'tuin', vakken: [[0, 0, 16, 6]] }, { kamer: `tuin${DEEL}terras`, vakken: [[3, 14, 10, 4]] }, { kamer: 'woonkamer', vakken: [[0, 20, 2, 2]] }] };
    const r = validateLayout(indeling({ kamers: buitenKamers, plattegrond, apparaten: { nest: { kamer: 'woonkamer', zone: null }, 'light.sfeerverlichting': { kamer: 'tuin', zone: 'terras', plek: { etage: 'buiten', u: 5, v: 15 } } } }), known);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // De woonkamer hoort niet buiten: daar is het een vak zonder naam.
    expect(r.layout.plattegrond?.['buiten']).toEqual([{ kamer: HUIS_OP_ERF, vakken: [[3, 6, 10, 8]] }, { kamer: 'tuin', vakken: [[0, 0, 16, 6]] }, { kamer: `tuin${DEEL}terras`, vakken: [[3, 14, 10, 4]] }, { vakken: [[0, 20, 2, 2]] }]);
    expect(r.layout.apparaten['light.sfeerverlichting']).toEqual({ kamer: 'tuin', zone: 'terras', plek: { etage: 'buiten', u: 5, v: 15 } });
  });
});

describe('de vorm om op te tekenen', () => {
  // Een huis met de voorgevel op het zuiden: x naar het oosten, y naar het noorden.
  const blok = (id: string, soort: Gebouw['soort'], x0: number, y0: number, x1: number, y1: number): Gebouw => ({
    id,
    soort,
    bron: 'kaart',
    omtrek: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as Xy[],
    dakvorm: 'zadel',
    nokDeg: 90,
  });

  it('zonder gebouwen een rechthoek uit het woningtype', () => {
    expect(tekenVorm([], null, 'rij')).toEqual({ maat: { breed: 5.4, diep: 9 }, blokken: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: 5.4, d: 9, dak: 'zadel', nokLangs: 'x' }], nul: { u: 0, v: 0 }, bron: 'woning', uDeg: null, omgeving: [] });
    expect(tekenVorm([{ ...blok('huis', 'hoofdhuis', -5, -4.5, 5, 4.5), bron: 'schatting' }], 180, null).maat).toEqual({ breed: WONING_MAAT['vrijstaand']![0], diep: WONING_MAAT['vrijstaand']![1] });
  });

  it('het hoofdhuis met een garage links en een uitbouw achter, in de assen van het hoofdhuis', () => {
    const v = tekenVorm(
      [
        blok('huis', 'hoofdhuis', 0, 0, 10, 8.4),
        // De garage staat links (het westen), tegen het huis aan.
        blok('garage', 'garage', -3.4, 1, 0, 7.2),
        // De uitbouw achter (het noorden).
        blok('uitbouw', 'uitbouw', 5.4, 8.4, 10, 11.6),
        // Sinds 0.185.0 telt een tuinhuis van de kaart mee, ook los in de tuin; een geschat tuinhuis niet, en verder dan 30 meter ook niet.
        blok('tuinhuis', 'tuinhuis', 0, 20, 3, 23),
        { ...blok('schuur', 'tuinhuis', 12, 0, 14, 2), bron: 'schatting' },
        blok('ver', 'garage', 50, 0, 54, 6),
      ],
      180,
      null,
    );
    expect(v.bron).toBe('gebouwen');
    expect(v.maat).toEqual({ breed: 13.4, diep: 23 });
    expect(v.nul).toEqual({ u: 3.4, v: 0 });
    // De voorgevel op het zuiden: v loopt naar het noorden, de garage komt links (u = 0).
    expect(v.blokken).toEqual([
      { id: 'hoofd', soort: 'hoofdhuis', u: 3.4, v: 0, b: 10, d: 8.4, dak: 'zadel', nokLangs: 'x' },
      // Van de kaart: wat het is, kiest de bewoner nog (besluit 375).
      { id: 'garage', soort: 'garage', u: 0, v: 1, b: 3.4, d: 6.2, dak: 'zadel', nokLangs: 'x', kies: true },
      { id: 'uitbouw', soort: 'uitbouw', u: 8.8, v: 8.4, b: 4.6, d: 3.2, dak: 'zadel', nokLangs: 'x' },
      { id: 'tuinhuis', soort: 'tuinhuis', u: 3.4, v: 20, b: 3, d: 3, dak: 'zadel', nokLangs: 'x', kies: true },
    ]);
    // De nok loopt naar het oosten, en u ook: langs de voorgevel.
    expect(v.uDeg).toBe(90);
  });

  it('besluit 374: een laag deel heet laag zolang het een uitbouw is; een garage erin heet garage', () => {
    const v = tekenVorm([blok('huis', 'hoofdhuis', 0, 0, 6, 6), blok('laag-1', 'uitbouw', 6, 0, 9, 6), { ...blok('laag-2', 'uitbouw', 0, -3, 9, 0), bron: 'bewoner' }, blok('laag-3', 'garage', -3, 0, 0, 6)], 180, null);
    const laag = Object.fromEntries(v.blokken.map((b) => [b.id, b.laag ?? false]));
    expect(laag).toEqual({ hoofd: false, 'laag-1': true, 'laag-2': true, 'laag-3': false });
  });

  it('geeft de gebouwen eromheen in dezelfde assen, met hun plek in de lijst', () => {
    const v = tekenVorm([blok('huis', 'hoofdhuis', 0, 0, 10, 8.4), blok('garage', 'garage', -3.4, 1, 0, 7.2)], 180, null, [
      [[12, 0], [14, 0], [14, 2], [12, 2]],
      [[1, 1]],
    ]);
    // Het tweede is geen omtrek en valt weg; het eerste houdt zijn plek 0, ook al schuift alles 3,4 m op.
    expect(v.omgeving).toEqual([{ i: 0, punten: [[15.4, 0], [17.4, 0], [17.4, 2], [15.4, 2]] }]);
  });

  it('schuift een tekening van de hoek van het hoofdhuis naar die van het hele huis, en terug', () => {
    const t = { bg: [{ kamer: 'hal', vakken: [[0, 0, 2.4, 8.4]] as const }] };
    const heen = verschuif(t, 3.4, 0);
    expect(heen).toEqual({ bg: [{ kamer: 'hal', vakken: [[3.4, 0, 2.4, 8.4]] }] });
    expect(verschuif(heen, -3.4, 0)).toEqual(t);
  });
});

describe('de apparaten in de tekening (stap 3)', () => {
  it('een klimaatapparaat dat kan koelen is een airco, anders een thermostaat; een stekker zonder soort', () => {
    expect(tekenSoort({ soort: 'klimaat', klimaat: { kanKoelen: true } })).toBe('airco');
    expect(tekenSoort({ soort: 'klimaat', klimaat: { kanKoelen: false } })).toBe('thermostaat');
    expect(tekenSoort({ soort: 'klimaat', klimaat: { kanKoelen: true }, radiatorknop: {} })).toBe('radiator');
    expect(tekenSoort({ soort: 'licht' })).toBe('licht');
    expect(tekenSoort({ soort: 'rookmelder' })).toBe('rookmelder');
    expect(tekenSoort({ soort: 'apparaat', warmte: { soort: 'boiler' } })).toBe('boiler');
    expect(tekenSoort({ soort: 'apparaat', warmte: { soort: 'stekker' } })).toBe('stekker');
    expect(tekenSoort({ soort: 'apparaat' })).toBe('stekker');
    expect(tekenSoort({ soort: 'apparaat', witgoed: true })).toBe('witgoed');
  });

  it('een meter die beweging ziet is een bewegingsmelder; alleen temperatuur blijft een meter', () => {
    expect(tekenSoort({ soort: 'meter', meting: { beweging: { nu: false } } })).toBe('beweging');
    expect(tekenSoort({ soort: 'meter', meting: {} })).toBe('meter');
    expect(tekenSoort({ soort: 'meter' })).toBe('meter');
  });

  it('één apparaat, één bolletje: de camera is het hoofd, twee lampen aan één relais blijven los', () => {
    const entities = [
      { entity_id: 'camera.oprit', device_id: 'reolink' },
      { entity_id: 'light.oprit_schijnwerper', device_id: 'reolink' },
      { entity_id: 'binary_sensor.oprit_beweging', device_id: 'reolink' },
      { entity_id: 'light.relais_1', device_id: 'shelly' },
      { entity_id: 'light.relais_2', device_id: 'shelly' },
      { entity_id: 'light.los', device_id: null },
    ];
    const found = [
      { device: { id: 'light.oprit_schijnwerper', soort: 'licht' as const } },
      { device: { id: 'camera.oprit', soort: 'camera' as const } },
      { device: { id: 'binary_sensor.oprit_beweging', soort: 'meter' as const } },
      { device: { id: 'light.relais_1', soort: 'licht' as const } },
      { device: { id: 'light.relais_2', soort: 'licht' as const } },
      { device: { id: 'light.los', soort: 'licht' as const } },
    ];
    expect(Object.fromEntries(hoortBijVan(found, entities))).toEqual({ 'light.oprit_schijnwerper': 'camera.oprit', 'binary_sensor.oprit_beweging': 'camera.oprit' });
  });

  it('een bijfunctie staat alleen onder zijn hoofd als dat hoofd er is; een verborgen camera laat zijn lamp los', () => {
    expect(Object.fromEntries(bijfuncties([{ id: 'camera.oprit' }, { id: 'light.schijnwerper', hoortBij: 'camera.oprit' }]))).toEqual({ 'light.schijnwerper': 'camera.oprit' });
    expect(bijfuncties([{ id: 'light.schijnwerper', hoortBij: 'camera.oprit' }]).size).toBe(0);
  });

  it('een plek ligt in de zone aan zijn kant van de lijn; zonder lijn, met drie zones of op een andere etage: geen', () => {
    const zones = [{ id: 'keuken' }, { id: 'zit' }];
    const kamer = { etage: 'bg', zones, zoneLijn: { as: 'u' as const, op: 4 } };
    expect(zoneVanPlek(kamer, { etage: 'bg', u: 3.9, v: 2 })).toBe('keuken');
    expect(zoneVanPlek(kamer, { etage: 'bg', u: 4, v: 2 })).toBe('zit');
    expect(zoneVanPlek({ ...kamer, zoneLijn: { as: 'v', op: 5 } }, { etage: 'bg', u: 9, v: 6 })).toBe('zit');
    expect(zoneVanPlek({ etage: 'bg', zones }, { etage: 'bg', u: 1, v: 1 })).toBeNull();
    expect(zoneVanPlek({ ...kamer, zones: [...zones, { id: 'eet' }] }, { etage: 'bg', u: 1, v: 1 })).toBeNull();
    expect(zoneVanPlek(kamer, { etage: 'e1', u: 1, v: 1 })).toBeNull();
  });

  it('besluit 373: een zone is een eigen vak (kamer~zone), alleen bij een kamer met twee zones op die etage', () => {
    const kamers = [{ id: 'woon', etage: 'bg', zones: [{ id: 'zit' }, { id: 'keuken' }] }, { id: 'hal', etage: 'bg', zones: [] }];
    expect(binnenRuimteOk('woon', kamers, 'bg')).toBe(true);
    expect(binnenRuimteOk(`woon${DEEL}keuken`, kamers, 'bg')).toBe(true);
    expect(binnenRuimteOk(`woon${DEEL}eet`, kamers, 'bg')).toBe(false);
    expect(binnenRuimteOk(`woon${DEEL}keuken`, kamers, 'e1')).toBe(false);
    expect(binnenRuimteOk(`hal${DEEL}kamer`, kamers, 'bg')).toBe(false);
    expect(binnenRuimteOk(`woon${DEEL}keuken${DEEL}x`, kamers, 'bg')).toBe(false);
  });

  it('besluit 373: een plek in een zonevak hoort bij die zone; in het vak van de kamer bij de zone zonder vak', () => {
    const kamer = { id: 'woon', zones: [{ id: 'zit' }, { id: 'keuken' }] };
    const tekening = { bg: [{ kamer: 'woon', vakken: [[0, 0, 4, 5]] as const }, { kamer: `woon${DEEL}keuken`, samen: 1, vakken: [[4, 0, 3, 5]] as const }] };
    expect(zoneUitTekening(tekening, kamer, { etage: 'bg', u: 5, v: 2 })).toBe('keuken');
    expect(zoneUitTekening(tekening, kamer, { etage: 'bg', u: 1, v: 2 })).toBe('zit');
    // Zonder zonevakken zegt de tekening niets: dan geldt de oude lijn of de zone van toen.
    expect(zoneUitTekening({ bg: [{ kamer: 'woon', vakken: [[0, 0, 4, 5]] }] }, kamer, { etage: 'bg', u: 1, v: 2 })).toBeUndefined();
    expect(zoneUitTekening(tekening, kamer, { etage: 'e1', u: 5, v: 2 })).toBeUndefined();
  });

  it('besluit 373: een zonelijn wordt bij het lezen twee vakken met een stippellijn; een eigen naam die een kamer is, wordt die kamer', () => {
    const kamers = [
      { id: 'woon', naam: 'Woonkamer', etage: 'bg', zones: [{ id: 'zit', naam: 'Zithoek' }, { id: 'keuken', naam: 'Keuken' }], zoneLijn: { as: 'u' as const, op: 4 } },
      { id: 'bijkeuken', naam: 'Bijkeuken', etage: 'bg', zones: [{ id: 'kamer', naam: 'Bijkeuken' }, { id: 'bijkeuken', naam: 'bijkeuken ' }], zoneLijn: { as: 'u' as const, op: 8 } },
      { id: 'hal', naam: 'Hal', etage: 'bg', zones: [] },
    ];
    const uit = tekeningOmzetten({ bg: [{ kamer: 'woon', vakken: [[0, 0, 7, 5], [0, 5, 3, 2]] }, { naam: 'bijkeuken ', vakken: [[7, 0, 2, 2]] }, { naam: 'Hal', vakken: [[7, 2, 2, 3]] }, { kamer: 'hal', vakken: [[9, 0, 2, 5]] }] }, kamers, 'buiten');
    // De Bijkeuken kreeg zijn vak uit de naam; zijn twee zones heten hetzelfde, dus zijn lijn valt weg zonder te splitsen.
    expect(uit.omgezet).toEqual(['woon', 'bijkeuken']);
    expect(uit.tekening['bg']).toEqual([
      { kamer: `woon${DEEL}zit`, samen: 1, vakken: [[0, 0, 4, 5], [0, 5, 3, 2]] },
      { kamer: `woon${DEEL}keuken`, samen: 1, vakken: [[4, 0, 3, 5]] },
      { kamer: 'bijkeuken', vakken: [[7, 0, 2, 2]] },
      // De Hal heeft al een vak: de eigen naam blijft.
      { naam: 'Hal', vakken: [[7, 2, 2, 3]] },
      { kamer: 'hal', vakken: [[9, 0, 2, 5]] },
    ]);
    // Al omgezet, of de lijn buiten het vak: niets te splitsen.
    expect(tekeningOmzetten(uit.tekening, kamers, 'buiten').tekening['bg']).toEqual(uit.tekening['bg']);
    expect(tekeningOmzetten({ bg: [{ kamer: 'woon', vakken: [[5, 0, 2, 2]] }] }, kamers, 'buiten').tekening['bg']).toEqual([{ kamer: 'woon', vakken: [[5, 0, 2, 2]] }]);
  });

  it('0.281.1: een ruimte met een naam die helemaal onder latere vakken ligt, komt bij het lezen bovenop', () => {
    const garage = { naam: 'Garage', soort: 'garage' as const, vakken: [[0, 6, 5.8, 3.1]] as [number, number, number, number][] };
    const huis = { vakken: [[0, 0, 6.8, 6], [0, 6, 6.2, 3.2]] as [number, number, number, number][] };
    const uit = tekeningOmzetten({ bg: [garage, huis] }, [], 'buiten');
    expect(uit.tekening['bg']).toEqual([huis, garage]);
    // Wat zichtbaar is, of een vak zonder naam, blijft waar het is.
    expect(tekeningOmzetten({ bg: [{ ...garage, vakken: [[7, 0, 3, 3]] }, huis] }, [], 'buiten').tekening['bg']![0]!.naam).toBe('Garage');
    expect(tekeningOmzetten({ bg: [{ vakken: garage.vakken }, huis] }, [], 'buiten').tekening['bg']![1]).toEqual(huis);
  });

  it('besluit 373: de indeling bewaart een zonevak, en laat een zone die de kamer niet heeft vallen', () => {
    const r = validateLayout(indeling({ plattegrond: { bg: [{ kamer: `woonkamer${DEEL}keuken`, vakken: [[0, 0, 3, 3]] }, { kamer: `woonkamer${DEEL}eet`, vakken: [[3, 0, 3, 3]] }, { kamer: `hal${DEEL}keuken`, vakken: [[6, 0, 2, 3]] }] } }), known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout.plattegrond?.['bg']).toEqual([{ kamer: `woonkamer${DEEL}keuken`, vakken: [[0, 0, 3, 3]] }, { vakken: [[3, 0, 3, 3]] }, { vakken: [[6, 0, 2, 3]] }]);
  });
});

/*
 * Stap 4 (Vorm): de bronnen van de buitenkant. Kiezen doet wat Daken en
 * panelen doet; alle bronnen liggen op één ruitjespapier; de hoogte per etage
 * is een schatting uit goot en nok.
 */
describe('je huis tekenen: de bronnen bij Vorm (stap 4)', () => {
  const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const vlak = (extra: Partial<DakVlak> = {}): DakVlak => ({ letter: 'A', plek: 'hoofddak', opstelling: 'schuin', azimuthDeg: 180, tiltDeg: 40, aantal: 10, wpPerPaneel: 400, meter: null, bron: 'bewoner', ...extra });
  const daken = (gebouwen: Gebouw[], vlakken: DakVlak[] = []): Daken => ({ vlakken, voorgevelDeg: 180, omvormerW: null, gebouwen });
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'schatting', omtrek: blok(-5, -4, 5, 4), dakvorm: 'zadel', nokDeg: 90 };
  const garage: Gebouw = { id: 'garage', soort: 'garage', bron: 'schatting', omtrek: blok(5, -4, 8, 2), dakvorm: 'plat', nokDeg: 0 };
  const schuur: Gebouw = { id: 'schuur', soort: 'tuinhuis', bron: 'bewoner', omtrek: blok(0, 8, 3, 10), dakvorm: 'zadel', nokDeg: 0 };
  const kaart = { stand: 'huis', hoofdhuis: blok(-6, -4, 6, 4), omgeving: [blok(20, 0, 25, 5)], dak: { dakvorm: 'schild' as const, nokDeg: 90, vlakken: [{ azimuthDeg: 180, tiltDeg: 44, m2: 50 }] }, hoogte: { goot: 6.2, nok: 9.7, lagen: 3 } };

  it('zegt welke bron het huis nu tekent', () => {
    expect(bronVanDaken([huis])).toBe('zelf');
    expect(bronVanDaken([{ ...huis, bron: 'kaart', kaart: 'bag3d' }])).toBe('bag3d');
    expect(bronVanDaken([{ ...huis, bron: 'kaart' }])).toBe('osm');
    expect(bronVanDaken([])).toBe('zelf');
  });

  it('kiest een kaart zoals Daken: de omtrek, uit 3D BAG ook het dak en de hoogte, geschatte blokken weg', () => {
    const d = dakenMetBron(daken([huis, garage, schuur], [vlak({ gebouw: 'huis', kant: 180 }), vlak({ letter: 'B', plek: 'garage', gebouw: 'garage', kant: null })]), 'bag3d', kaart)!;
    const h = d.gebouwen!.find((g) => g.soort === 'hoofdhuis')!;
    expect(h).toMatchObject({ id: 'huis', bron: 'kaart', kaart: 'bag3d', dakvorm: 'schild', dakBron: 'kaart', hoogteGoot: 6.2, hoogteNok: 9.7, lagen: 3 });
    expect(h.omtrek).toEqual(kaart.hoofdhuis);
    // De geschatte garage valt weg, het tuinhuis van de bewoner blijft; de vlakken op wat anders ligt raken los.
    expect(d.gebouwen!.map((g) => g.id)).toEqual(['huis', 'schuur']);
    expect(d.vlakken.map((v) => v.gebouw ?? null)).toEqual([null, null]);
    expect(d.omgeving).toHaveLength(1);
    expect(d.kaartDak).toEqual([{ azimuthDeg: 180, tiltDeg: 44, m2: 50 }]);
    // De plattegrond: alleen de omtrek; de hoogte en het dak uit 3D BAG gaan weg.
    const osm = dakenMetBron(d, 'osm', { stand: 'huis', hoofdhuis: blok(-5, -4, 5, 4) })!;
    const h2 = osm.gebouwen!.find((g) => g.soort === 'hoofdhuis')!;
    expect(h2).toMatchObject({ bron: 'kaart', kaart: 'osm' });
    expect(h2.hoogteGoot).toBeUndefined();
    expect(osm.kaartDak).toBeUndefined();
    // Een kaart die het huis niet kent: niets te kiezen.
    expect(dakenMetBron(d, 'osm', { stand: 'wijk' })).toBeNull();
    // De plattegrond met de 3D-kaart erbij (13 november 2026): de omtrek van OpenStreetMap, het dak, de hoogte en de dakvlakken van 3D BAG.
    const samen = dakenMetBron(d, 'osm', { stand: 'huis', hoofdhuis: blok(-5, -4, 5, 4) }, kaart)!;
    const h3 = samen.gebouwen!.find((g) => g.soort === 'hoofdhuis')!;
    expect(h3).toMatchObject({ kaart: 'osm', dakvorm: 'schild', hoogteGoot: 6.2, hoogteNok: 9.7 });
    expect(h3.omtrek).toEqual(blok(-5, -4, 5, 4));
    expect(samen.kaartDak).toEqual([{ azimuthDeg: 180, tiltDeg: 44, m2: 50 }]);
    expect(dakenMetBron(d, 'bag3d', null)).toBeNull();
  });

  it('zonder kaart blijft alleen wat de bewoner zelf neerzette, zoals Zonder kaart bij Daken', () => {
    const d = dakenMetBron(daken([{ ...huis, bron: 'kaart', kaart: 'osm' }, schuur], [vlak({ gebouw: 'huis', kant: 180 })]), 'zelf', null)!;
    expect(d.gebouwen!.map((g) => g.id)).toEqual(['schuur']);
    expect(d.vlakken[0]!.gebouw).toBeUndefined();
    expect(d.omgeving).toEqual([]);
  });

  it('legt alle bronnen en de tekening op één ruitjespapier, met de hoek van het hoofdhuis op dezelfde plek', () => {
    const p = eenPapier(
      { bag3d: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8 }, { id: 'garage', soort: 'garage', u: -3, v: 1, b: 3, d: 6 }], zelf: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 9 }] },
      { bg: [{ kamer: 'woonkamer', vakken: [[0, -0.5, 10, 9.5]] }] },
    );
    expect(p.nul).toEqual({ u: 3, v: 0.5 });
    expect(p.maat).toEqual({ breed: 13, diep: 9.5 });
    expect(p.blokken['bag3d']![1]).toMatchObject({ u: 0, v: 1.5 });
    expect(p.blokken['zelf']![0]).toMatchObject({ u: 3, v: 0.5 });
  });

  it('zet de nok op de hoogte van de vliering, behalve als het dak gemeten is of plat (besluit 362)', () => {
    const v = bronVorm({ vlakken: [], voorgevelDeg: null, omvormerW: null }, 180, null, 2);
    expect([v.goot, v.nok, v.gemeten]).toEqual([5.6, 8.6, false]);
    const laag = metVliering(v, 1.8);
    expect([laag.goot, laag.nok, laag.blokken.find((b) => b.soort === 'hoofdhuis')!.nok]).toEqual([5.6, 7.4, 7.4]);
    expect(metVliering(v, null)).toBe(v);
    for (const vast of [{ ...v, gemeten: true }, { ...v, dakvorm: 'plat' as const }]) expect(metVliering(vast, 1.8)).toBe(vast);
  });

  it('schat de hoogte per etage: de zolder onder het dak, de rest deelt de goot, een kelder 2,5 m', () => {
    const etages = [{ id: 'e2', naam: 'Zolder' }, { id: 'e1', naam: 'Eerste' }, { id: 'bg', naam: 'Begane grond' }, { id: 'kelder', naam: 'Kelder' }];
    expect(lagenOnderDak(etages, etages[0]!.id)).toBe(2);
    expect(etageHoogtes(etages, 6.2, 9.7, etages[0]!.id)).toEqual([3.5, 3.1, 3.1, 2.5]);
    // De keuze telt, niet de naam (besluit 362): met een vliering delen alle etages de goot.
    expect(etageHoogtes(etages, 8.4, 9.7, null)).toEqual([2.8, 2.8, 2.8, 2.5]);
    expect(lagenOnderDak(etages, null)).toBe(3);
    // Zonder zolder: alle etages onder de goot.
    expect(etageHoogtes([{ id: 'e1' }, { id: 'bg' }], 5.6, 5.6, null)).toEqual([2.8, 2.8]);
    expect(etageHoogtes([{ id: 'bg' }], 2.8, 5.8, 'bg')).toEqual([2.8]);
  });
});

/*
 * Stap 5 (Huis in 3D): de nok hoeft niet in het midden. Uit de dakvlakken van
 * 3D BAG volgt waar hij ligt en hoe hoog de goot aan elke kant is.
 */
describe('je huis tekenen: deuren, ramen en de trap (0.187.0)', () => {
  it('leest de deuren en ramen per etage, en weigert wat niet kan', () => {
    const goed = leesOpeningen({ bg: [{ id: 'o1', soort: 'raam', as: 'v', op: 0, van: 1.04, tot: 2.2 }], weg: [{ id: 'o1', soort: 'deur', as: 'u', op: 0, van: 0, tot: 1 }] }, (e) => e === 'bg');
    expect(goed).toEqual({ openingen: { bg: [{ id: 'o1', soort: 'raam', as: 'v', op: 0, van: 1, tot: 2.2 }] } });
    // Precies 30 cm mag, ook waar een computer 5,8 min 5,5 net iets kleiner vindt: anders bewaarde Je huis niets meer.
    expect(leesOpeningen({ bg: [{ id: 'o1', soort: 'raam', as: 'u', op: 0, van: 5.5, tot: 5.8 }, { id: 'o2', soort: 'raam', as: 'u', op: 0, van: 6.8, tot: 7.1 }] }, () => true)).toMatchObject({ openingen: { bg: [{ van: 5.5, tot: 5.8 }, {}] } });
    expect(leesOpeningen({ bg: [{ id: 'o1', soort: 'raam', as: 'u', op: 0, van: 5.5, tot: 5.75 }] }, () => true)).toMatchObject({ fout: expect.any(String) });
    expect(leesOpeningen({ bg: [{ id: 'o1', soort: 'luik', as: 'v', op: 0, van: 0, tot: 1 }] }, () => true)).toMatchObject({ fout: expect.any(String) });
    expect(leesOpeningen({ bg: [{ id: 'o1', soort: 'deur', as: 'v', op: 0, van: 0, tot: 0.1 }] }, () => true)).toMatchObject({ fout: expect.any(String) });
    expect(leesOpeningen({ bg: [{ id: 'o1', soort: 'deur', as: 'v', op: 0, van: 0, tot: 1 }, { id: 'o1', soort: 'deur', as: 'v', op: 0, van: 2, tot: 3 }] }, () => true)).toMatchObject({ fout: expect.any(String) });
  });

  it('schuift ze mee naar de hoek van het hele huis en terug', () => {
    const o = { bg: [{ id: 'o1', soort: 'deur' as const, as: 'u' as const, op: 2, van: 1, tot: 2 }, { id: 'o2', soort: 'raam' as const, as: 'v' as const, op: 0, van: 3, tot: 4.2 }] };
    const heen = verschuifOpeningen(o, 3.4, 1);
    expect(heen).toEqual({ bg: [{ id: 'o1', soort: 'deur', as: 'u', op: 5.4, van: 2, tot: 3 }, { id: 'o2', soort: 'raam', as: 'v', op: 1, van: 6.4, tot: 7.6 }] });
    expect(verschuifOpeningen(heen, -3.4, -1)).toEqual(o);
  });

  it('een trap houdt zijn richting, een andere ruimte niet', () => {
    expect(leesEtage([{ naam: 'Trap', soort: 'trap', omhoog: 'n', vakken: [[0, 0, 1, 3]] }, { naam: 'Hal', soort: 'hal', omhoog: 'n', vakken: [[1, 0, 2, 3]] }], () => false)).toEqual({
      ruimtes: [{ naam: 'Trap', soort: 'trap', omhoog: 'n', vakken: [[0, 0, 1, 3]] }, { naam: 'Hal', soort: 'hal', vakken: [[1, 0, 2, 3]] }],
    });
  });

  it('onder een trap kan een kast of een kamer zitten, onder een andere ruimte niet', () => {
    expect(leesEtage([{ naam: 'Trap', soort: 'trap', onder: 'trapkast', vakken: [[0, 0, 1, 3]] }, { naam: 'Trap', soort: 'trap', onder: 'kast in de hal!', vakken: [[3, 0, 1, 3]] }, { naam: 'Hal', soort: 'hal', onder: 'meterkast', vakken: [[1, 0, 2, 3]] }], () => false)).toEqual({
      ruimtes: [{ naam: 'Trap', soort: 'trap', onder: 'trapkast', vakken: [[0, 0, 1, 3]] }, { naam: 'Trap', soort: 'trap', vakken: [[3, 0, 1, 3]] }, { naam: 'Hal', soort: 'hal', vakken: [[1, 0, 2, 3]] }],
    });
  });
});

describe('je huis tekenen: een dakkapel uit 3D BAG', () => {
  // Het huis van Ricardo, vereenvoudigd: 9,9 m diep van oost naar west, 5,6 m breed, de voorgevel op het oosten.
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: [[0, 0], [9.9, 0], [9.9, 5.6], [0, 5.6]], dakvorm: 'zadel', nokDeg: 0 };
  const v = tekenVorm([huis], 90, null);
  const blok = v.blokken[0]!;
  // Het platte dakje van de dakkapel ligt aan de westkant, 1,5 tot 3,5 m van de achtergevel.
  const kapel = { azimuthDeg: 92, tiltDeg: 5.2, m2: 4.9, vorm: [[1.5, 1.5], [3.5, 1.5], [3.5, 4], [1.5, 4]] as Xy[], hoog: [8, 8.1] as const };

  it('legt hem aan de kant waar het vlak echt ligt, niet waar het naar wijst', () => {
    expect(v.kader).toBeTruthy();
    // Het vlak wijst naar het oosten (92°), maar ligt aan de westkant: achter (kant 1).
    expect(dakkapellen(blok, [kapel], v.kader!)).toEqual([{ kant: 1, van: 1.5, tot: 4, voor: 1.5, achter: 3.5, boven: 8.1 }]);
  });

  it('gokt niet: een vlak zonder plek, een schuin vlak of een plat dak geeft niets', () => {
    const { vorm: _v, ...zonder } = kapel;
    expect(dakkapellen(blok, [zonder], v.kader!)).toEqual([]);
    expect(dakkapellen(blok, [{ ...kapel, tiltDeg: 44 }], v.kader!)).toEqual([]);
    expect(dakkapellen({ ...blok, dak: 'plat' }, [kapel], v.kader!)).toEqual([]);
  });
});

describe('je huis tekenen: een gebouw erbij bij Vorm (0.185.0)', () => {
  const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: blok(-5, -4, 5, 4), dakvorm: 'zadel', nokDeg: 90 };
  const tuinhuisVorm = blok(-2, 7, 1, 10);
  const daken = (extra: Partial<Daken> = {}): Daken => ({ vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [huis], omgeving: [tuinhuisVorm], ...extra });

  it('wijst een gebouw van de kaart aan: het komt erbij en is weg uit de omgeving', () => {
    const uit = gebouwErbij(daken(), 0, 'tuinhuis')!;
    expect(uit.id).toBe('tuinhuis');
    const g = uit.daken.gebouwen!.find((x) => x.id === 'tuinhuis')!;
    // Wat de bewoner aanwijst, is van de bewoner (stap 1 van het nieuwe Je huis), met de maat van de kaart om terug te zetten.
    expect(g).toMatchObject({ soort: 'tuinhuis', bron: 'bewoner', kaart: 'bag3d', dakvorm: 'zadel', kaartOmtrek: tuinhuisVorm });
    expect(g.omtrek).toEqual(tuinhuisVorm);
    expect(uit.daken.omgeving).toEqual([]);
    // Het staat daarna in de vorm om op te tekenen, los achter het huis.
    expect(bronVorm(uit.daken, 180, null, 2).blokken.map((b) => b.soort)).toEqual(['hoofdhuis', 'tuinhuis']);
  });

  it('een tweede van dezelfde soort krijgt een eigen naam; een geschat blok krijgt de omtrek', () => {
    const al: Gebouw = { id: 'tuinhuis', soort: 'tuinhuis', bron: 'bewoner', omtrek: blok(6, 0, 8, 2), dakvorm: 'zadel', nokDeg: 0 };
    expect(gebouwErbij(daken({ gebouwen: [huis, al] }), 0, 'tuinhuis')!.id).toBe('tuinhuis-2');
    const geschat: Gebouw = { id: 'garage', soort: 'garage', bron: 'schatting', omtrek: blok(5, -4, 8, 2), dakvorm: 'plat', nokDeg: 0 };
    const uit = gebouwErbij(daken({ gebouwen: [huis, geschat] }), 0, 'garage')!;
    expect(uit.id).toBe('garage');
    expect(uit.daken.gebouwen!.find((x) => x.id === 'garage')).toMatchObject({ bron: 'bewoner', omtrek: tuinhuisVorm });
  });

  it('weigert wat er niet is', () => {
    expect(gebouwErbij(daken(), 3, 'tuinhuis')).toBeNull();
    expect(gebouwWeg(daken(), 'huis')).toBeNull();
    expect(gebouwWeg(daken(), 'niets')).toBeNull();
  });

  it('haalt een gebouw weer weg: wat van de kaart kwam, staat weer in de omgeving', () => {
    const erbij = gebouwErbij(daken(), 0, 'carport')!;
    const weg = gebouwWeg(erbij.daken, erbij.id) as Daken;
    expect(weg.gebouwen!.map((g) => g.id)).toEqual(['huis']);
    expect(weg.omgeving).toEqual([tuinhuisVorm]);
  });

  it('zet het dak van een gebouw: de dakvorm blijft van de bewoner, de vlakken erop zoekt SunArc opnieuw (stap 4)', () => {
    const vlak = { letter: 'A', gebouw: 'huis', kant: 90 } as unknown as DakVlak;
    const uit = gebouwDak(daken({ vlakken: [vlak] }), 'hoofd', { dakvorm: 'plat' })!;
    expect(uit.gebouwen![0]).toMatchObject({ id: 'huis', dakvorm: 'plat', dakBron: 'bewoner' });
    expect(uit.vlakken[0]).not.toHaveProperty('gebouw');
    // De nok een kwart: een zadeldak blijft onder de 180, een lessenaar draait helemaal rond.
    expect(gebouwDak(daken(), 'hoofd', { nok: true })!.gebouwen![0]!.nokDeg).toBe(0);
    const les = daken({ gebouwen: [{ ...huis, dakvorm: 'lessenaar', nokDeg: 300 }] });
    expect(gebouwDak(les, 'huis', { nok: true })!.gebouwen![0]!.nokDeg).toBe(30);
    expect(gebouwDak(daken(), 'niets', { nok: true })).toBeNull();
  });

  it('maakt bij Zelf tekenen een kopie van de kaartvorm: alles van de bewoner, en de vorm blijft zolang de tekening erin past (stap 5)', () => {
    const kopie = dakenKopie(daken({ gebouwen: [huis, { ...huis, id: 'garage', soort: 'garage', omtrek: [[5, -4], [8, -4], [8, 0], [5, 0]] }] }));
    expect(kopie.gebouwen!.map((g) => [g.id, g.bron])).toEqual([['huis', 'bewoner'], ['garage', 'bewoner']]);
    expect(kopie.gebouwen![0]).not.toHaveProperty('kaart');
    expect(kopie.omgeving).toEqual([]);
    // Een L-vormig huis van de kaart blijft een L, ook na bewaren, zolang de tekening er precies in past.
    const L: Gebouw = { ...kopie.gebouwen![0]!, omtrek: [[-5, -4], [5, -4], [5, 0], [0, 0], [0, 4], [-5, 4]] };
    const metL = daken({ gebouwen: [L] });
    expect(huisUitTekening(metL, { bg: [{ vakken: [[0, 0, 10, 4]] }, { vakken: [[0, 4, 5, 4]] }] }, ['bg'])).toBeNull();
    // Groter getekend: dan de rechthoek om de tekening, zoals altijd bij Zelf tekenen.
    expect(huisUitTekening(metL, { bg: [{ vakken: [[0, 0, 11, 8]] }] }, ['bg'])!.daken.gebouwen![0]!.omtrek).toHaveLength(4);
  });

  it('maakt van een zelf getekend huis het dak: de begane grond is de omtrek, en een andere hoek schuift mee (stap 4)', () => {
    const { kaart: _kaart, ...zonderKaart } = huis;
    const geschat: Gebouw = { ...zonderKaart, bron: 'schatting' };
    const zelf = daken({ gebouwen: [geschat] });
    // De straat in het zuiden: u loopt naar het oosten, v naar het noorden, vanaf de hoek linksvoor.
    const uit = huisUitTekening(zelf, { e1: [{ vakken: [[0, 0, 6, 8]] }], bg: [{ vakken: [[0, 0, 4, 8]] }, { vakken: [[4, 0, 6, 8]] }] }, ['bg', 'e1'])!;
    expect(uit).toMatchObject({ u0: 0, v0: 0 });
    expect(uit.daken.gebouwen![0]).toMatchObject({ id: 'huis', bron: 'bewoner', dakvorm: 'zadel', omtrek: [[-5, -4], [5, -4], [5, 4], [-5, 4]] });
    expect(uit.daken.gebouwen![0]).not.toHaveProperty('kaart');
    // Al zo: niets te doen.
    expect(huisUitTekening(uit.daken, { bg: [{ vakken: [[0, 0, 10, 8]] }] }, ['bg', 'e1'])).toBeNull();
    // De linkermuur een meter naar buiten getrokken: de hoek schuift een meter.
    const breder = huisUitTekening(uit.daken, { bg: [{ vakken: [[-1, 0, 11, 8]] }] }, ['bg', 'e1'])!;
    expect(breder).toMatchObject({ u0: -1, v0: 0 });
    expect(breder.daken.gebouwen![0]!.omtrek[0]).toEqual([-6, -4]);
    // Een huis uit de kaart, of nog niets getekend: niets.
    expect(huisUitTekening(daken(), { bg: [{ vakken: [[0, 0, 10, 8]] }] }, ['bg'])).toBeNull();
    expect(huisUitTekening(zelf, {}, ['bg', 'e1'])).toBeNull();
  });
});

describe('je huis tekenen: het dak voor het huis in 3D (stap 5)', () => {
  // Een huis van 9,8 bij 5,6 m met de straat in het oosten: u loopt naar het noorden, achter is het westen.
  const huis = { id: 'hoofd', soort: 'hoofdhuis' as const, u: 0, v: 0, b: 9.8, d: 5.6, dak: 'zadel' as const, nokLangs: 'x' as const };
  it('legt de nok waar de dakvlakken van boven gezien elkaar raken, met de goot per kant', () => {
    const vlakken = [{ azimuthDeg: 93, tiltDeg: 44, m2: 37.5 * 9.8 / 7.194 }, { azimuthDeg: 272, tiltDeg: 44, m2: 18.5 * 9.8 / 7.194 }];
    expect(scheefDak(huis, vlakken, 0, 9.2, 3.9)).toEqual({ nokVan0: 3.8, goot0: 5.6, goot1: 7.4 });
  });
  it('zegt niets bij een plat dak, zonder vlakken of met maar één kant', () => {
    expect(scheefDak({ ...huis, dak: 'plat' }, [{ azimuthDeg: 93, tiltDeg: 44, m2: 30 }], 0, 9.2, 3.9)).toBeNull();
    expect(scheefDak(huis, [], 0, 9.2, 3.9)).toBeNull();
    expect(scheefDak(huis, [{ azimuthDeg: 93, tiltDeg: 44, m2: 30 }], 0, 9.2, 3.9)).toBeNull();
    expect(scheefDak(huis, [{ azimuthDeg: 93, tiltDeg: 44, m2: 30 }], null, 9.2, 3.9)).toBeNull();
  });
  it('een lessenaar is hoog aan de kant waar hij niet naartoe kijkt', () => {
    expect(scheefDak({ ...huis, dak: 'lessenaar' }, [{ azimuthDeg: 270, tiltDeg: 15, m2: 50 }], 0, 6, 4)).toEqual({ nokVan0: 0, goot0: 6, goot1: 4 });
  });
});

describe('opnieuw kijken bij dezelfde kaart (stap 4 punt 3)', () => {
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', dakBron: 'kaart', omtrek: [[0, 0], [10, 0], [10, 8], [0, 8]], dakvorm: 'zadel', nokDeg: 0 };
  // Gekozen vóór 0.186: de dakvlakken zonder vorm en hoogte, geen hoogte van de goot.
  const oud: Daken = { vlakken: [], gebouwen: [huis], kaartDak: [{ azimuthDeg: 92, tiltDeg: 44, m2: 30 }] } as unknown as Daken;
  const vlak = { azimuthDeg: 92, tiltDeg: 44, m2: 30, vorm: [[0, 0], [5, 0], [5, 8], [0, 8]] as Xy[], hoog: [3.9, 9.2] as [number, number] };
  const bag = { stand: 'huis', hoofdhuis: [[0, 0], [10, 0], [10, 8], [0, 8]] as Xy[], dak: { dakvorm: 'zadel' as const, nokDeg: 2, vlakken: [vlak] }, hoogte: { goot: 2.1, nok: 9.1, lagen: 3 } };

  it('vult de dakvlakken en de ontbrekende hoogtes aan', () => {
    const nu = kaartVernieuwd(oud, 'bag3d', { osm: null, bag3d: bag })!;
    expect(nu.kaartDak).toEqual([vlak]);
    expect(nu.gebouwen![0]).toMatchObject({ hoogteGoot: 2.1, hoogteNok: 9.1, lagen: 3, nokDeg: 2, omtrek: huis.omtrek });
  });

  it('laat staan wat de bewoner koos, en een hoogte die er al is', () => {
    const eigen: Daken = { ...oud, gebouwen: [{ ...huis, dakBron: 'bewoner', dakvorm: 'schild', nokDeg: 90, hoogteGoot: 3 }] } as Daken;
    const nu = kaartVernieuwd(eigen, 'bag3d', { osm: null, bag3d: bag })!;
    expect(nu.gebouwen![0]).toMatchObject({ dakvorm: 'schild', nokDeg: 90, hoogteGoot: 3, hoogteNok: 9.1 });
  });

  it('doet niets zonder kaart, zonder 3D BAG of als alles er al is', () => {
    expect(kaartVernieuwd(oud, 'zelf', { osm: null, bag3d: bag })).toBeNull();
    expect(kaartVernieuwd(oud, 'bag3d', { osm: null, bag3d: { stand: 'geen' } })).toBeNull();
    const al = kaartVernieuwd(oud, 'bag3d', { osm: null, bag3d: bag })!;
    expect(kaartVernieuwd(al, 'bag3d', { osm: null, bag3d: bag })).toBeNull();
  });
});

describe('de dakkapellen van de bewoner (stap 4 punt 3, Je huis › Dak)', () => {
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'bewoner', omtrek: [[0, 0], [10, 0], [10, 8], [0, 8]], dakvorm: 'zadel', nokDeg: 0 };
  const d: Daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [huis] };

  it('leest hooguit vier dakkapellen met een kant, van, tot en diep', () => {
    expect(leesKapellen([{ kant: 1, van: 1.04, tot: 4, diep: 2, etage: 'e2' }])).toEqual([{ kant: 1, van: 1, tot: 4, diep: 2, etage: 'e2' }]);
    expect(leesKapellen([{ kant: 2, van: 1, tot: 4, diep: 2 }])).toBeNull();
    expect(leesKapellen([{ kant: 0, van: 1, tot: 1.3, diep: 2 }])).toBeNull();
    expect(leesKapellen(Array.from({ length: 5 }, () => ({ kant: 0, van: 0, tot: 1, diep: 1 })))).toBeNull();
    expect(leesKapellen([])).toEqual([]);
  });

  it('bewaart ze bij het hoofdhuis, en ze komen terug na het lezen', () => {
    const nu = gebouwKapel(d, { dakkapellen: [{ kant: 1, van: 2, tot: 5, diep: 2 }] })!;
    expect(nu.gebouwen![0]!.dakkapellen).toEqual([{ kant: 1, van: 2, tot: 5, diep: 2 }]);
    const terug = leesDaken(JSON.parse(JSON.stringify(nu)));
    expect('daken' in terug && terug.daken?.gebouwen?.[0]?.dakkapellen).toEqual([{ kant: 1, van: 2, tot: 5, diep: 2 }]);
    expect(gebouwKapel(d, { kaartKapel: 'nee' })!.gebouwen![0]!.kaartKapel).toBe('nee');
  });

  it('tekent die van de bewoner op het dak, met de voorkant net achter de goot', () => {
    expect(kapelVanBewoner({ kant: 0, van: 1, tot: 3.5, diep: 2, etage: 'e2' })).toEqual({ kant: 0, van: 1, tot: 3.5, voor: 0.3, achter: 2.3, etage: 'e2' });
    const v = bronVorm(gebouwKapel(d, { dakkapellen: [{ kant: 1, van: 2, tot: 5, diep: 2 }] })!, 180, 'vrijstaand', 2);
    const hoofd = v.blokken.find((b) => b.soort === 'hoofdhuis')!;
    expect(hoofd.dakkapellen).toEqual([{ kant: 1, van: 2, tot: 5, voor: 0.3, achter: 2.3 }]);
    expect(hoofd.kapelBron).toBe('bewoner');
    // Leeg is ook een keus van de bewoner: geen dakkapel.
    const leeg = bronVorm(gebouwKapel(d, { dakkapellen: [] })!, 180, 'vrijstaand', 2).blokken.find((b) => b.soort === 'hoofdhuis')!;
    expect(leeg.dakkapellen).toBeUndefined();
  });
});

describe('wat voor huis volgens de kaart (20 november 2026)', () => {
  const huis = [{ soort: 'hoofdhuis', u: 0, v: 0, b: 5.6, d: 9.9 }];
  const vak = (u: number, v: number, b: number, d: number) => ({ punten: [[u, v], [u + b, v], [u + b, v + d], [u, v + d]] as [number, number][] });

  it('ziet een twee-onder-een-kap, een hoekhuis, een tussenwoning en een vrijstaand huis', () => {
    expect(woningUitKaart(huis, [vak(5.6, 0, 5.6, 9.9)])).toEqual({ soort: 'tweekap', buren: ['rechts'] });
    expect(woningUitKaart(huis, [vak(5.6, 0, 5.6, 9.9), vak(11.2, 0, 5.6, 9.9)])).toEqual({ soort: 'hoek', buren: ['rechts'] });
    expect(woningUitKaart(huis, [vak(-5.6, 0, 5.6, 9.9), vak(5.6, 0, 5.6, 9.9)])).toEqual({ soort: 'rij', buren: ['links', 'rechts'] });
    expect(woningUitKaart(huis, [vak(9, 0, 6, 9)])).toEqual({ soort: 'vrijstaand', buren: [] });
  });

  it('telt een buurhuis dat alleen de achterhoek raakt niet als buur achter, en een schuurtje of geen kaart nergens', () => {
    // Het buurhuis rechts is dieper: zijn hoek ligt bij de achtermuur, maar zijn muur loopt er niet langs.
    expect(woningUitKaart(huis, [vak(5.6, -1, 6, 13)])).toEqual({ soort: 'tweekap', buren: ['rechts'] });
    // Een schuurtje van 6 m² is geen woning.
    expect(woningUitKaart(huis, [vak(5.6, 2, 2, 3)])).toEqual({ soort: 'vrijstaand', buren: [] });
    expect(woningUitKaart(huis, [])).toBeNull();
  });

  it('bewaart de muren tegen de buren in de indeling, en weigert een onbekende kant', () => {
    const goed = validateLayout(indeling({ woning: 'tweekap', buren: ['rechts', 'links', 'rechts'] }), known);
    expect(goed.ok && goed.layout.buren).toEqual(['links', 'rechts']);
    // Sinds stap 2 van het nieuwe Je huis kan ook de voorkant tegen de buren staan.
    expect(validateLayout(indeling({ buren: ['voor'] }), known).ok).toBe(true);
    expect(validateLayout(indeling({ buren: ['boven'] }), known).ok).toBe(false);
  });

  it('bewaart een eigen hoogte per etage, alleen van 2,2 tot 4 m, op 10 cm (besluit 372)', () => {
    const goed = validateLayout(indeling({ etageHoogte: { bg: 2.64, e1: 1.5, e2: 5, 'x y': 3 } }), known);
    expect(goed.ok && goed.layout.etageHoogte).toEqual({ bg: 2.6 });
    const koud = validateLayout(indeling({ woning: 'tweekap', buren: ['links'], burenKoud: ['links', 'rechts'] }), known);
    expect(koud.ok && koud.layout.burenKoud).toEqual(['links']);
  });

  it('bewaart of de muren gekozen zijn met een bekende voorkant (besluit 365)', () => {
    const met = validateLayout(indeling({ woning: 'hoek', buren: ['links'], woningGezien: true, woningGezienStraat: true }), known);
    expect(met.ok && met.layout.woningGezienStraat).toBe(true);
    const zonder = validateLayout(indeling({ woning: 'hoek', buren: ['links'], woningGezien: true, woningGezienStraat: 'ja' }), known);
    expect(zonder.ok && zonder.layout.woningGezienStraat).toBeUndefined();
  });

  it('bewaart bij een appartement de verdieping en wat erboven ligt, als hele getallen', () => {
    const goed = validateLayout(indeling({ woning: 'appartement', buren: ['links', 'rechts'], verdieping: 3, erboven: 0 }), known);
    expect(goed.ok && [goed.layout.verdieping, goed.layout.erboven]).toEqual([3, 0]);
    const zonder = validateLayout(indeling({ woning: 'appartement' }), known);
    expect(zonder.ok && 'verdieping' in zonder.layout).toBe(false);
    expect(validateLayout(indeling({ verdieping: -1 }), known).ok).toBe(false);
    expect(validateLayout(indeling({ erboven: 1.5 }), known).ok).toBe(false);
    expect(validateLayout(indeling({ erboven: '2' }), known).ok).toBe(false);
  });
});

describe('deuren en ramen met richting (20 november 2026)', () => {
  it('bewaart de nieuwe soorten met scharnier, kant en schuifrichting, en laat wat niet klopt weg', () => {
    const uit = leesOpeningen(
      {
        bg: [
          { id: 'o1', soort: 'achterdeur', as: 'v', op: 9.9, van: 1, tot: 2, scharnier: 'tot', kant: -1 },
          { id: 'o2', soort: 'schuifpui', as: 'v', op: 9.9, van: 2.2, tot: 5.4, schuift: 'van' },
          { id: 'o3', soort: 'dubbel', as: 'u', op: 3.6, van: 4, tot: 5.6, kant: 2, scharnier: 'midden' },
        ],
      },
      () => true,
    );
    expect(uit).toEqual({
      openingen: {
        bg: [
          { id: 'o1', soort: 'achterdeur', as: 'v', op: 9.9, van: 1, tot: 2, scharnier: 'tot', kant: -1 },
          { id: 'o2', soort: 'schuifpui', as: 'v', op: 9.9, van: 2.2, tot: 5.4, schuift: 'van' },
          // Een kant van 2 of een scharnier in het midden bestaat niet: dan geldt wat de tekening kiest.
          { id: 'o3', soort: 'dubbel', as: 'u', op: 3.6, van: 4, tot: 5.6 },
        ],
      },
    });
  });
});

describe('je huis tekenen: wat de kaarten vinden (ronde 2)', () => {
  // Het huis van Ricardo, vereenvoudigd: 9,9 m diep van oost naar west, 5,6 m breed, de voorgevel op het oosten.
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: [[0, 0], [9.9, 0], [9.9, 5.6], [0, 5.6]], dakvorm: 'zadel', nokDeg: 0, hoogteGoot: 4.9, hoogteNok: 9.1 };
  // Het afdak: 0,9 m diep tegen de voorgevel, over de hele breedte, schuin van 2,9 tot 3,6 m.
  const afdakVlak = { azimuthDeg: 92, tiltDeg: 46, m2: 5, vorm: [[9, 0.05], [9.9, 0.05], [9.9, 5.55], [9, 5.55]] as Xy[], hoog: [2.9, 3.6] as const };
  const metAfdak = (extra: Partial<Gebouw> = {}): Daken => ({ vlakken: [], voorgevelDeg: 90, omvormerW: null, gebouwen: [{ ...huis, ...extra }], kaartDak: [afdakVlak] });

  it('ziet het afdak voor het huis als een eigen deel uit de dakdelen', () => {
    const h = bronVorm(metAfdak(), 90, null, 2).blokken.find((b) => b.soort === 'hoofdhuis')!;
    expect(h.afdak).toEqual({ kant: 'voor', diep: 0.9, laag: 2.9, hoog: 3.6, plat: false });
  });

  it('een hoog dakvlak of een smal stukje is geen afdak', () => {
    const hoog = { ...afdakVlak, hoog: [4.5, 5] as const };
    const smal = { ...afdakVlak, vorm: [[9, 0.05], [9.9, 0.05], [9.9, 2], [9, 2]] as Xy[] };
    for (const x of [hoog, smal]) expect(bronVorm({ ...metAfdak(), kaartDak: [x] }, 90, null, 2).blokken[0]!.afdak).toBeUndefined();
  });

  it('zegt de bewoner dat er geen afdak is, dan staat het bij wat weg is, en komt het terug', () => {
    const nee = gebouwAfdak(metAfdak(), 'nee')!;
    expect(nee.gebouwen![0]!.afdak).toBe('nee');
    const v = bronVorm(nee, 90, null, 2);
    expect(v.blokken[0]!.afdak).toBeUndefined();
    expect(v.afdakWeg).toMatchObject({ kant: 'voor', diep: 0.9 });
    expect(gebouwAfdak(nee, 'ja')!.gebouwen![0]!.afdak).toBe('afdak');
    // Het blijft bewaard zoals de bewoner het zei.
    const gelezen = leesDaken(nee);
    expect('daken' in gelezen && gelezen.daken?.gebouwen?.[0]?.afdak).toBe('nee');
  });

  it('een afdak kan een uitbouw zijn, met de diepte van de bewoner; de kaart ziet alleen wat buiten het dak uitsteekt', () => {
    const ub = gebouwAfdak(metAfdak(), 'uitbouw')!;
    expect(bronVorm(ub, 90, null, 2).blokken[0]!.afdak).toEqual({ kant: 'voor', diep: 0.9, laag: 2.9, hoog: 3.6, plat: false, uitbouw: true });
    // Dieper gemaakt: de soort blijft, de kaart staat ernaast.
    const dieper = gebouwAfdak(ub, null, 2.1)!;
    expect(bronVorm(dieper, 90, null, 2).blokken[0]!.afdak).toMatchObject({ diep: 2.1, kaartDiep: 0.9, uitbouw: true });
    // Getypt, op de centimeter.
    expect(bronVorm(gebouwAfdak(ub, null, 2.35)!, 90, null, 2).blokken[0]!.afdak).toMatchObject({ diep: 2.35 });
    // Nooit dieper dan het huis min 2 m.
    expect(bronVorm(gebouwAfdak(ub, null, 8)!, 90, null, 2).blokken[0]!.afdak!.diep).toBe(7.9);
    // Terug naar een afdak houdt de diepte; Er is niets haalt hem weg.
    expect(gebouwAfdak(dieper, 'ja')!.gebouwen![0]).toMatchObject({ afdak: 'afdak', afdakDiep: 2.1 });
    expect(gebouwAfdak(dieper, 'nee')!.gebouwen![0]).not.toHaveProperty('afdakDiep');
    const gelezen = leesDaken(dieper);
    expect('daken' in gelezen && gelezen.daken?.gebouwen?.[0]).toMatchObject({ afdak: 'uitbouw', afdakDiep: 2.1 });
  });

  it('het overstek: het dak blijft, of wordt per kant korter, en dat telt op (besluit 400)', () => {
    const blijft = gebouwRand(metAfdak(), 'links', 0.3, 'blijft')!;
    expect(blijft.gebouwen![0]).toMatchObject({ overstek: { links: 0.3 } });
    expect(blijft.gebouwen![0]).not.toHaveProperty('dakRand');
    const korter = gebouwRand(gebouwRand(blijft, 'links', 0.3, 'korter')!, 'links', 0.2, 'korter')!;
    expect(korter.gebouwen![0]).toMatchObject({ dakRand: { links: 0.5 } });
    expect(korter.gebouwen![0]).not.toHaveProperty('overstek');
    // Het hoofdhuis op Vorm houdt zijn maat; het dak op Thuis wordt korter.
    const b = bronVorm(korter, 90, null, 2).blokken[0]!;
    expect(b).toMatchObject({ soort: 'hoofdhuis', dakRand: { links: 0.5 } });
    expect(b.b).toBe(bronVorm(metAfdak(), 90, null, 2).blokken[0]!.b);
    const gelezen = leesDaken(korter);
    expect('daken' in gelezen && gelezen.daken?.gebouwen?.[0]).toMatchObject({ dakRand: { links: 0.5 } });
    // Met een overstek is de uitbouw zonder eigen diepte zo diep als de kaart plus het overstek.
    const ub = gebouwRand(gebouwAfdak(metAfdak(), 'uitbouw')!, 'links', 0.4, 'blijft')!;
    expect(bronVorm(ub, 90, null, 2).blokken[0]!.afdak).toMatchObject({ diep: 1.3, kaartDiep: 0.9 });
    expect(bronVorm(gebouwAfdak(ub, null, 2)!, 90, null, 2).blokken[0]!.afdak).toMatchObject({ diep: 2 });
    // Geen kant of te veel: niets.
    expect(gebouwRand(metAfdak(), 'boven' as never, 0.3, 'blijft')).toBeNull();
    expect(gebouwRand(metAfdak(), 'voor', 4, 'korter')).toBeNull();
  });

  it('een plat stuk zo hoog als een etage is eerst een uitbouw', () => {
    const plat = { ...afdakVlak, tiltDeg: 2, hoog: [3.3, 3.3] as const };
    const a = bronVorm({ ...metAfdak(), kaartDak: [plat] }, 90, null, 2).blokken[0]!.afdak!;
    expect(a).toMatchObject({ plat: true, uitbouw: true });
    const afdak = gebouwAfdak({ ...metAfdak(), kaartDak: [plat] }, 'ja')!;
    expect(bronVorm(afdak, 90, null, 2).blokken[0]!.afdak).not.toHaveProperty('uitbouw');
  });

  const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const hoofd: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: blok(-5, -4, 5, 4), dakvorm: 'zadel', nokDeg: 90 };
  // Op afstand gesorteerd zoals Daken ze tekent: het tuinhuis het dichtst bij.
  const tuinhuisVorm = blok(-2, 5, 1, 8);
  const schuur = blok(3, 7, 5, 10);
  const daken = (): Daken => ({ vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [hoofd], omgeving: [tuinhuisVorm, schuur] });
  // De plek van een gebouw in de omgeving zoals Daken die tekent.
  const plek = (d: Daken, vorm: Xy[]) => dakTekening(d).omgeving.findIndex((o) => JSON.stringify(o) === JSON.stringify(vorm));

  it('trekt een gebouw van de kaart op maat; de maat van de kaart kan terug', () => {
    const erbij = gebouwErbij(daken(), plek(daken(), tuinhuisVorm), 'tuinhuis')!.daken;
    const th = bronVorm(erbij, 180, null, 2).blokken.find((b) => b.soort === 'tuinhuis')!;
    const groot = gebouwMaat(erbij, 'tuinhuis', { u: th.u - 2, v: th.v, b: 7, d: 3 })!;
    const g = groot.gebouwen!.find((x) => x.id === 'tuinhuis')!;
    expect(g).toMatchObject({ bron: 'bewoner', kaartOmtrek: tuinhuisVorm });
    const nu = bronVorm(groot, 180, null, 2).blokken.find((b) => b.soort === 'tuinhuis')!;
    expect([nu.u, nu.v, nu.b, nu.d]).toEqual([th.u - 2, th.v, 7, 3]);
    expect(nu.kaartMaat).toEqual({ b: 3, d: 3 });
    // Hoort er niet bij: grijs terug met de maat van de kaart.
    expect((gebouwWeg(groot, 'tuinhuis') as Daken).omgeving).toContainEqual(tuinhuisVorm);
    // Wat de bewoner trok, blijft ook als de kaart opnieuw kijkt.
    const vers = dakenMetBron(groot, 'bag3d', { stand: 'huis', hoofdhuis: hoofd.omtrek, omgeving: [tuinhuisVorm, schuur] })!;
    expect(vers.gebouwen!.find((x) => x.id === 'tuinhuis')!.bron).toBe('bewoner');
    // Bewaard en weer gelezen, en terug naar de kaart.
    const gelezen = leesDaken(groot);
    expect('daken' in gelezen && gelezen.daken?.gebouwen?.find((x) => x.id === 'tuinhuis')?.kaartOmtrek).toEqual(tuinhuisVorm);
    const terug = gebouwMaat(groot, 'tuinhuis', null)!.gebouwen!.find((x) => x.id === 'tuinhuis')!;
    expect(terug).toMatchObject({ bron: 'kaart', omtrek: tuinhuisVorm });
    expect(terug).not.toHaveProperty('kaartOmtrek');
    expect(gebouwMaat(erbij, 'huis', { u: 0, v: 0, b: 7, d: 3 })).toBeNull();
    expect(gebouwMaat(erbij, 'tuinhuis', { u: 0, v: 0, b: 0.2, d: 3 })).toBeNull();
  });

  it('trekt op maat in de assen van het huis zoals Je huis het tekent, ook als het gebouw van de kaart de garage meeneemt', () => {
    // Het huis van Ricardo: één gebouw op de kaart, het huis met de garage links ernaast (een L), en een tuinhuis achterin.
    const pand: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: [[0, 0], [5.6, 0], [5.6, 9.9], [0, 9.9], [0, 8.4], [-3, 8.4], [-3, 1.4], [0, 1.4]], dakvorm: 'zadel', nokDeg: 90 };
    const tuin = blok(-1, 18, 0.8, 21.3);
    const d: Daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [pand], omgeving: [tuin] };
    const erbij = gebouwErbij(d, plek(d, tuin), 'tuinhuis')!.daken;
    const voor = bronVorm(erbij, 180, null, 2).blokken.find((x) => x.soort === 'tuinhuis')!;
    const groot = gebouwMaat(erbij, 'tuinhuis', { u: voor.u, v: voor.v, b: 7, d: voor.d })!;
    const na = bronVorm(groot, 180, null, 2).blokken.find((x) => x.soort === 'tuinhuis')!;
    // De linker kant blijft waar hij was; alleen de breedte verandert.
    expect([na.u, na.v, na.b]).toEqual([voor.u, voor.v, 7]);
  });

  it('wat niet meer bestaat, blijft weg, ook als de kaart het nog ziet, en kan terug', () => {
    const weg = gebouwBestaatNiet(daken(), { i: plek(daken(), schuur) })!;
    expect(weg.omgeving).toEqual([tuinhuisVorm]);
    expect(weg.weg).toEqual([{ omtrek: schuur }]);
    const vers = dakenMetBron(weg, 'bag3d', { stand: 'huis', hoofdhuis: hoofd.omtrek, omgeving: [tuinhuisVorm, schuur] })!;
    expect(vers.omgeving).toEqual([tuinhuisVorm]);
    expect(bronVorm(weg, 180, null, 2).weg).toEqual([{ n: 0, soort: null, b: 2, d: 3 }]);
    // Een gebouw dat erbij hoorde, met zijn soort.
    const erbij = gebouwErbij(daken(), plek(daken(), tuinhuisVorm), 'tuinhuis')!.daken;
    const ookWeg = gebouwBestaatNiet(erbij, { id: 'tuinhuis' })!;
    expect(ookWeg.gebouwen!.map((g) => g.id)).toEqual(['huis']);
    expect(ookWeg.weg).toEqual([{ omtrek: tuinhuisVorm, soort: 'tuinhuis' }]);
    const gelezen = leesDaken(ookWeg);
    expect('daken' in gelezen && gelezen.daken?.weg).toEqual([{ omtrek: tuinhuisVorm, soort: 'tuinhuis' }]);
    // Terug: weer grijs om aan te wijzen.
    const terug = gebouwTerug(weg, 0)!;
    expect(terug.weg).toBeUndefined();
    expect(terug.omgeving).toHaveLength(2);
    expect(terug.omgeving).toContainEqual(schuur);
    expect(gebouwTerug(weg, 3)).toBeNull();
    expect(gebouwBestaatNiet(daken(), { id: 'huis' })).toBeNull();
  });
});

describe('je huis tekenen: de plattegrond buiten Nederland en de straat (ronde 2 versie 2)', () => {
  const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const omtrek = blok(-5, -4, 5, 4);
  const hoofd: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'osm', omtrek, dakvorm: 'zadel', nokDeg: 90 };
  const daken = (extra: Partial<Daken> = {}): Daken => ({ vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [hoofd], ...extra });

  it('neemt zonder 3D-kaart de lagen, de hoogte en het dak van de plattegrond over, en zegt wat geschat is', () => {
    const osm = { stand: 'huis', hoofdhuis: omtrek, labels: { lagen: 2, nok: 7.5, goot: null, dak: 'schild' as const } };
    const uit = dakenMetBron(daken({ gebouwen: [] }), 'osm', osm)!;
    expect(uit.gebouwen![0]).toMatchObject({ dakvorm: 'schild', dakBron: 'kaart', hoogteNok: 7.5, lagen: 2, hoogteGoot: 5.6 });
    const v = bronVorm(uit, 180, null, 2);
    expect(v.kaartWeet).toEqual({ lagen: 2, goot: 5.6, nok: 7.5, dak: 'schild' });
    expect(v.gemeten).toBe(true);
    // Met de 3D-kaart erbij telt die, en niet de plattegrond.
    const bag = { stand: 'huis', hoofdhuis: omtrek, dak: { dakvorm: 'zadel' as const, nokDeg: 90, vlakken: [{ azimuthDeg: 180, tiltDeg: 44, m2: 50 }] }, hoogte: { goot: 5, nok: 9, lagen: 2 } };
    const samen = dakenMetBron(daken({ gebouwen: [] }), 'osm', osm, bag)!;
    expect(samen.gebouwen![0]).toMatchObject({ dakvorm: 'zadel', hoogteNok: 9 });
    expect(bronVorm(samen, 180, null, 2).kaartWeet).toBeUndefined();
    // Opnieuw kijken vult alleen aan wat nog niet bekend is.
    const vers = kaartVernieuwd(daken(), 'osm', { osm, bag3d: null })!;
    expect(vers.gebouwen![0]).toMatchObject({ dakvorm: 'schild', hoogteNok: 7.5, lagen: 2 });
  });

  const kaartHuis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'osm', omtrek: [[0, 0], [8, 0], [8, 9], [0, 9]], dakvorm: 'zadel', nokDeg: 90 };

  it('neemt de goot van het hoofddak, ook als er nog die van de garage bewaard staat (besluit 362)', () => {
    const plat: Gebouw = { ...kaartHuis, kaart: 'bag3d', dakvorm: 'plat', hoogteGoot: 2.8, hoogteNok: 6.1, lagen: 2 };
    const kaartDak = [{ azimuthDeg: 0, tiltDeg: 1, m2: 60, hoog: [6, 6.1] as const }, { azimuthDeg: 0, tiltDeg: 1, m2: 20, hoog: [2.7, 2.8] as const }];
    expect(bronVorm(daken({ gebouwen: [plat], kaartDak }), 180, null, 2).goot).toBe(6);
    // Zonder hoogtes bij de dakvlakken blijft het wat er stond.
    expect(bronVorm(daken({ gebouwen: [plat] }), 180, null, 2).goot).toBe(2.8);
  });

  it('neemt zonder voorkant die van de straat, maar alleen bij een vorm van de kaart (besluit 362)', () => {
    const adres = { richtingDeg: 69, afstand: 12, adres: true };
    const ander = { richtingDeg: 345, afstand: 9, adres: false };
    expect(voorkantUitStraat([ander, adres])).toBe(69);
    expect(voorkantUitStraat([ander])).toBe(345);
    // Twee straten en geen van het adres: dan valt er niets te kiezen.
    expect(voorkantUitStraat([ander, { ...ander, richtingDeg: 90 }])).toBeNull();
    expect(voorkantUitStraat(undefined)).toBeNull();

    const kaart = kaartHuis;
    expect(voorkantVan({ voorgevelDeg: null, tekenVoorDeg: 69, gebouwen: [kaart] })).toBe(69);
    // Wat de bewoner of de meting zegt, gaat voor; een zelf getekende rechthoek draait niet.
    expect(voorkantVan({ voorgevelDeg: 180, tekenVoorDeg: 69, gebouwen: [kaart] })).toBe(180);
    expect(voorkantVan({ voorgevelDeg: null, tekenVoorDeg: 69, gebouwen: [{ ...kaartHuis, bron: 'bewoner' }] })).toBeNull();

    // De straat ligt dan voor, en het wordt bewaard zonder dat het de voorkant voor de zon is.
    const d = daken({ voorgevelDeg: null, tekenVoorDeg: 90, gebouwen: [kaart], straten: [{ richtingDeg: 90, afstand: 12, adres: true }] });
    expect(stratenMetKant(d).map((s) => s.kant)).toEqual(['voor']);
    const gelezen = leesDaken(d) as { daken: Daken };
    expect(gelezen.daken).toMatchObject({ voorgevelDeg: null, tekenVoorDeg: 90 });
  });

  it('zegt aan welke kant elke straat ligt, en draait de voorkant naar de straat die je kiest', () => {
    // De voorkant kijkt naar het zuiden: een straat in het oosten ligt rechts, een in het noorden achter.
    const d = daken({ straten: [{ richtingDeg: 90, afstand: 12, adres: true }, { richtingDeg: 0, afstand: 30, adres: false }] });
    expect(stratenMetKant(d)).toEqual([{ kant: 'rechts', afstand: 12, adres: true }, { kant: 'achter', afstand: 30, adres: false }]);
    const gekozen = straatKies(d, 'rechts')!;
    expect(gekozen).toMatchObject({ voorgevelDeg: 90, straatBevestigd: true });
    // Nu kijkt de voorkant naar het oosten: wie op straat staat, heeft het noorden rechts.
    expect(stratenMetKant(gekozen).map((s) => s.kant)).toEqual(['voor', 'rechts']);
    expect(straatKies(d, 'voor')).toMatchObject({ voorgevelDeg: 180, straatBevestigd: true });
    // Bewaard en weer gelezen.
    const gelezen = leesDaken(gekozen);
    expect('daken' in gelezen && gelezen.daken).toMatchObject({ straten: d.straten, straatBevestigd: true });
    expect('fout' in leesDaken({ ...d, straten: [{ richtingDeg: 400, afstand: 1, adres: true }] })).toBe(true);
  });
});

describe('een gebouw zonder kaart en een serre (besluit 371 en 372)', () => {
  const daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [{ id: 'huis', soort: 'hoofdhuis' as const, bron: 'schatting' as const, omtrek: [[0, 0], [6, 0], [6, 9], [0, 9]] as [number, number][], dakvorm: 'zadel' as const, nokDeg: 0 }] };
  it('zet een gebouw van de bewoner bij het huis, met een eigen naam, en een serre als uitbouw van glas', () => {
    const a = gebouwNieuw(daken, 'garage')!;
    expect(a.id).toBe('garage');
    expect(a.daken.gebouwen!.at(-1)).toMatchObject({ id: 'garage', soort: 'garage', bron: 'bewoner', dakvorm: 'plat' });
    expect(a.daken.gebouwen!.at(-1)!.omtrek).toHaveLength(4);
    const b = gebouwNieuw(a.daken, 'garage')!;
    expect(b.id).toBe('garage-2');
    const s = gebouwNieuw(daken, 'serre')!;
    expect(s.daken.gebouwen!.at(-1)).toMatchObject({ soort: 'uitbouw', serre: true });
    // Een serre weer een gewone uitbouw: het kenmerk gaat weg.
    const terug = gebouwSoort(s.daken, s.id, 'uitbouw')!;
    expect(terug.gebouwen!.at(-1)!.serre).toBeUndefined();
    expect(gebouwNieuw({ ...daken, gebouwen: [] }, 'garage')).toBeNull();
  });

  it('geeft een serre en binnen of buiten mee aan de vorm die de pagina tekent', () => {
    const vanKaart = { ...daken, gebouwen: [{ ...daken.gebouwen[0]!, bron: 'kaart' as const, kaart: 'bag3d' as const }] };
    const s = gebouwNieuw(vanKaart, 'serre')!;
    const g = gebouwNieuw(s.daken, 'tuinhuis')!;
    const binnen = gebouwHoort(g.daken, g.id, 'binnen')!;
    const blokken = bronVorm(binnen, voorkantVan(binnen), 'vrijstaand', 2).blokken;
    expect(blokken.find((b) => b.id === s.id)).toMatchObject({ soort: 'uitbouw', serre: true });
    expect(blokken.find((b) => b.id === g.id)).toMatchObject({ soort: 'tuinhuis', hoort: 'binnen' });
    // Bewaard en weer gelezen; terug op vanzelf haalt het weg; een uitbouw kan niet binnen of buiten horen.
    const gelezen = leesDaken(binnen);
    expect('daken' in gelezen && gelezen.daken?.gebouwen!.find((x) => x.id === g.id)!.hoort).toBe('binnen');
    expect(gebouwHoort(binnen, g.id, null)!.gebouwen!.find((x) => x.id === g.id)!.hoort).toBeUndefined();
    expect(gebouwHoort(binnen, s.id, 'buiten')).toBeNull();
    // Een andere soort die niet binnen of buiten kan horen, verliest de keuze; een garage houdt hem.
    expect(gebouwSoort(binnen, g.id, 'uitbouw')!.gebouwen!.find((x) => x.id === g.id)!.hoort).toBeUndefined();
    expect(gebouwSoort(binnen, g.id, 'garage')!.gebouwen!.find((x) => x.id === g.id)!.hoort).toBe('binnen');
    // Hoort binnen: de keuze telt voor de regel van vanzelf.
    expect(hoortBinnen({ soort: 'garage' }, true)).toBe(true);
    expect(hoortBinnen({ soort: 'garage', hoort: 'buiten' }, true)).toBe(false);
    expect(hoortBinnen({ soort: 'tuinhuis' }, true)).toBe(false);
    expect(hoortBinnen({ soort: 'carport', hoort: 'binnen' }, false)).toBe(true);
    expect(hoortBinnen({ soort: 'anders', hoort: 'binnen' }, false)).toBe(false);
    // Een vast gebouw op het erf is een geldige ruimte buiten.
    expect(erfRuimteOk(`${GEBOUW_OP_ERF}schuur-1`, [], 'buiten')).toBe(true);
    expect(erfRuimteOk(`${GEBOUW_OP_ERF}`, [], 'buiten')).toBe(false);
  });

  it('maakt een uitbouw zo hoog als het huis, met het dak van het huis dwars erop', () => {
    const vanKaart = { ...daken, gebouwen: [{ ...daken.gebouwen[0]!, bron: 'kaart' as const, kaart: 'bag3d' as const }] };
    const u = gebouwNieuw(vanKaart, 'uitbouw')!;
    const hoog = gebouwVleugel(u.daken, u.id, true)!;
    const vorm = bronVorm(hoog, voorkantVan(hoog), 'vrijstaand', 2);
    const hoofd = vorm.blokken.find((b) => b.soort === 'hoofdhuis')!;
    const blok = vorm.blokken.find((b) => b.id === u.id)!;
    // Het dak van het huis als het schuin is, met de nok dwars; zijn eigen platte dak blijft bewaard voor Eén laag.
    expect(blok).toMatchObject({ soort: 'uitbouw', vleugel: true, dak: hoofd.dak === 'schild' ? 'schild' : 'zadel', nokLangs: hoofd.nokLangs === 'x' ? 'y' : 'x' });
    expect(hoog.gebouwen!.find((x) => x.id === u.id)!.dakvorm).toBe('plat');
    // Bewaard en weer gelezen; Eén laag haalt het weg.
    const gelezen = leesDaken(hoog);
    expect('daken' in gelezen && gelezen.daken?.gebouwen!.find((x) => x.id === u.id)!.vleugel).toBe(true);
    const laag = gebouwVleugel(hoog, u.id, false)!;
    expect(laag.gebouwen!.find((x) => x.id === u.id)!.vleugel).toBeUndefined();
    expect(bronVorm(laag, voorkantVan(laag), 'vrijstaand', 2).blokken.find((b) => b.id === u.id)).toMatchObject({ dak: 'plat' });
    // Een serre of een garage kan dat niet; een andere soort verliest het.
    const s = gebouwNieuw(vanKaart, 'serre')!;
    expect(gebouwVleugel(s.daken, s.id, true)).toBeNull();
    expect(gebouwSoort(hoog, u.id, 'garage')!.gebouwen!.find((x) => x.id === u.id)!.vleugel).toBeUndefined();
  });
});

/**
 * Besluit 373 (Je huis na de tekentafel, versie 1): Weghalen werkt altijd, ook bij een gebouw dat SunArc schatte
 * voor panelen. Liggen er panelen op, dan eerst de vraag waar ze dan liggen; er komt geen nieuw geschat gebouw.
 */
describe('je huis: weghalen werkt altijd (besluit 373)', () => {
  const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const vlak = (extra: Partial<DakVlak> = {}): DakVlak => ({ letter: 'C', plek: 'uitbouw', opstelling: 'schuin', azimuthDeg: 180, tiltDeg: 10, aantal: 3, wpPerPaneel: 400, meter: null, bron: 'bewoner', ...extra });
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', omtrek: blok(-3, -3.4, 3, 3.4), dakvorm: 'zadel', nokDeg: 90 };
  const garage: Gebouw = { id: 'garage', soort: 'garage', bron: 'bewoner', omtrek: blok(3, -3.4, 6.1, 3.4), dakvorm: 'plat', nokDeg: 0 };
  const daken = (vlakken: DakVlak[]): Daken => ({ vlakken, voorgevelDeg: 180, omvormerW: null, gebouwen: [huis, garage] });

  it('een geschatte uitbouw voor panelen is weg te halen, na de vraag waar de panelen dan liggen', () => {
    const d = daken([vlak()]);
    // SunArc schat een uitbouw voor vlak C; die staat niet bij de bewaarde gebouwen.
    expect(dakTekening(d).gebouwen.map((g) => g.id)).toContain('uitbouw');
    // De pagina weet hoeveel panelen er op het blok liggen, en vraagt het meteen bij Weghalen.
    expect(bronVorm(d, 180, null, 2).blokken.find((b) => b.id === 'uitbouw')?.panelen).toBe(3);
    const vraag = gebouwWeg(d, 'uitbouw');
    expect(vraag).toEqual({ vraag: 'panelen', letters: ['C'], panelen: 3, naar: ['hoofd', 'garage'] });
    const op = gebouwWeg(d, 'uitbouw', 'garage') as Daken;
    expect(op.vlakken).toEqual([{ ...vlak(), plek: 'garage', gebouw: 'garage' }]);
    // Geen nieuwe schatting: de uitbouw is echt weg, de panelen liggen op de garage.
    expect(dakTekening(op).gebouwen.map((g) => g.id)).toEqual(['huis', 'garage']);
    expect(dakTekening(op).plaats['C']?.gebouw).toBe('garage');
    const opHuis = gebouwWeg(d, 'uitbouw', 'hoofd') as Daken;
    expect(opHuis.vlakken[0]).toMatchObject({ plek: 'hoofddak', gebouw: 'huis' });
    expect(gebouwWeg(d, 'uitbouw', 'nergens')).toBeNull();
  });

  it('zonder panelen gaat het meteen weg, en een geschat gebouw is ook op maat te trekken', () => {
    expect((gebouwWeg(daken([]), 'garage') as Daken).gebouwen!.map((g) => g.id)).toEqual(['huis']);
    const maat = gebouwMaat(daken([vlak()]), 'uitbouw', { u: 0, v: 6.8, b: 6, d: 2.9 })!;
    expect(maat.gebouwen!.find((g) => g.id === 'uitbouw')).toMatchObject({ soort: 'uitbouw', bron: 'bewoner' });
  });

  it('een vak getekend bij Vorm wordt een gebouw op die plek, dat bij de begane grond hoort', () => {
    const d = daken([]);
    const uit = gebouwNieuw(d, 'carport', { u: 6.5, v: 0.5, b: 2.5, d: 3 })!;
    const g = uit.daken.gebouwen!.find((x) => x.id === uit.id)!;
    expect(g).toMatchObject({ soort: 'carport', bron: 'bewoner', hoort: 'binnen', dakvorm: 'plat' });
    // In de assen van Je huis: 2,5 bij 3 m, een halve meter rechts van het huis van 6 m breed.
    const b = bronVorm(uit.daken, 180, null, 2).blokken;
    const h = b.find((x) => x.soort === 'hoofdhuis')!;
    const c = b.find((x) => x.id === uit.id)!;
    expect([c.u - h.u, c.v - h.v, c.b, c.d]).toEqual([6.5, 0.5, 2.5, 3]);
    // Een serre is een uitbouw van glas; een te klein of te groot vak gaat niet.
    expect(gebouwNieuw(d, 'serre', { u: 0, v: 6.8, b: 3, d: 2 })!.daken.gebouwen!.at(-1)).toMatchObject({ soort: 'uitbouw', serre: true });
    expect(gebouwNieuw(d, 'uitbouw', { u: 0, v: 6.8, b: 0.5, d: 2 })).toBeNull();
    expect(gebouwNieuw(d, 'uitbouw', { u: 0, v: 6.8, b: 41, d: 2 })).toBeNull();
  });

  it('de ruimte komt vooraan in de tekening; een kamer staat maar op één plek', () => {
    const l = { plattegrond: { bg: [{ kamer: 'keuken', vakken: [[0, 0, 4, 4]] as const }, { kamer: 'woonkamer', vakken: [[4, 0, 2, 4]] as const }] } };
    const uit = ruimteInVak(l, 'bg', { u: 6.5, v: 0.5, b: 2.5, d: 3 }, { kamer: 'keuken' });
    expect(uit.plattegrond.bg).toEqual([{ kamer: 'keuken', vakken: [[6.5, 0.5, 2.5, 3]] }, { vakken: [[0, 0, 4, 4]] }, { kamer: 'woonkamer', vakken: [[4, 0, 2, 4]] }]);
    expect(ruimteInVak({}, 'bg', { u: 0, v: 7, b: 3, d: 2 }, { naam: 'Berging', soort: 'berging' }).plattegrond).toEqual({ bg: [{ naam: 'Berging', soort: 'berging', vakken: [[0, 7, 3, 2]] }] });
  });

  it('een serre van het erf wordt deel van het huis: het vak gaat naar het huis op het erf, een reepje gaat mee (besluit 376)', () => {
    const l = {
      plattegrond: {
        buiten: [
          { kamer: HUIS_OP_ERF, vakken: [[0, 0, 9, 9.7]] as const },
          { naam: 'Serre', vakken: [[0, 9.7, 6.5, 3]] as const },
          { naam: 'Berging', soort: 'berging' as const, vakken: [[6.5, 9.7, 2.5, 3]] as const },
          { kamer: 'achtertuin', vakken: [[0, 12.7, 9, 8]] as const },
        ],
      },
    };
    const uit = erfNaarHuis(l, { u: 0, v: 9.7, b: 6.4, d: 3 }, 'buiten');
    // Van de Serre bleef 0,3 m² over: dat gaat mee naar het huis. De berging en de tuin blijven.
    expect(uit.plattegrond.buiten).toEqual([
      { kamer: HUIS_OP_ERF, vakken: [[0, 0, 9, 9.7], [0, 9.7, 6.4, 3], [6.4, 9.7, 0.1, 3]] },
      { naam: 'Berging', soort: 'berging', vakken: [[6.5, 9.7, 2.5, 3]] },
      { kamer: 'achtertuin', vakken: [[0, 12.7, 9, 8]] },
    ]);
    // Zonder erf verandert er niets.
    expect(erfNaarHuis({ plattegrond: { bg: [] } }, { u: 0, v: 9.7, b: 6.4, d: 3 }, 'buiten')).toEqual({ plattegrond: { bg: [] } });
  });

  it('0.281.1: buiten het hoofdhuis neemt het nieuwe vak zijn plek in, binnen het hoofdhuis gaat voor wat er al is', () => {
    // Het huis 6 × 6 met een strook erachter (zoals een uitbouw van de kaart), en een garage die over het huis en de strook valt.
    const l = { plattegrond: { bg: [{ vakken: [[0, 0, 6, 6], [0, 6, 6, 3]] as const }, { kamer: 'hal', vakken: [[6, 0, 2, 9]] as const }] } };
    const uit = ruimteInVak(l, 'bg', { u: 0, v: 5, b: 5, d: 4 }, { naam: 'Garage', soort: 'garage' }, { u: 0, v: 0, b: 6, d: 6 });
    expect(uit.plattegrond.bg).toEqual([
      { naam: 'Garage', soort: 'garage', vakken: [[0, 5, 5, 4]] },
      // Het huis houdt zijn vak; van de strook blijft het stuk naast de garage.
      { vakken: [[0, 0, 6, 6], [5, 6, 1, 3]] },
      { kamer: 'hal', vakken: [[6, 0, 2, 9]] },
    ]);
  });

  it('besluit 374: een laag deel als L krijgt één ruimte met al zijn stukken', () => {
    const l = { plattegrond: { bg: [{ vakken: [[0, 0, 6, 6], [6, 0, 3, 6], [0, 6, 9, 3]] as const }] } };
    const uit = ruimteInVak(l, 'bg', [{ u: 6, v: 0, b: 3, d: 6 }, { u: 0, v: 6, b: 9, d: 3 }], { naam: 'Bijkeuken' }, { u: 0, v: 0, b: 6, d: 6 });
    expect(uit.plattegrond.bg).toEqual([{ naam: 'Bijkeuken', vakken: [[6, 0, 3, 6], [0, 6, 9, 3]] }, { vakken: [[0, 0, 6, 6]] }]);
  });

  it('0.281.1: vakken min een rechthoek', () => {
    expect(vakkenMin([[0, 0, 4, 4]], [1, 1, 2, 2])).toEqual([[0, 0, 1, 4], [3, 0, 1, 4], [1, 0, 2, 1], [1, 3, 2, 1]]);
    expect(vakkenMin([[0, 0, 4, 4]], [5, 5, 1, 1])).toEqual([[0, 0, 4, 4]]);
    expect(vakkenMin([[0, 0, 4, 4]], [-1, -1, 6, 6])).toEqual([]);
  });

  it('een verplaatst gebouw neemt mee wat erin getekend is, de deuren en de apparaten; het huis en buiten blijven', () => {
    const van = { u: 6.5, v: 0.5, b: 2.5, d: 3 };
    const l = {
      plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 6.8]] as const }, { naam: 'Carport', vakken: [[6.5, 0.5, 2.5, 3]] as const }], buiten: [{ kamer: 'tuin', vakken: [[6.5, 0.5, 2.5, 3]] as const }] },
      openingen: { bg: [{ id: 'd1', soort: 'deur' as const, as: 'v' as const, op: 0.5, van: 7, tot: 8 }, { id: 'd2', soort: 'deur' as const, as: 'u' as const, op: 3, van: 1, tot: 2 }] },
      apparaten: { lamp: { plek: { etage: 'bg', u: 7, v: 1 } }, tv: { plek: { etage: 'bg', u: 2, v: 2 } } },
    };
    const uit = schuifMetVak(l, van, 1, -0.5, 'buiten');
    expect(uit.plattegrond!.bg[1]!.vakken).toEqual([[7.5, 0, 2.5, 3]]);
    expect(uit.plattegrond!.bg[0]).toBe(l.plattegrond.bg[0]);
    expect(uit.plattegrond!.buiten).toBe(l.plattegrond.buiten);
    expect(uit.openingen!.bg.map((o) => [o.op, o.van, o.tot])).toEqual([[0, 8, 9], [3, 1, 2]]);
    expect(uit.apparaten).toEqual({ lamp: { plek: { etage: 'bg', u: 8, v: 0.5 } }, tv: { plek: { etage: 'bg', u: 2, v: 2 } } });
  });

  it('een schuur versleept bij Erf neemt alleen buiten mee: zijn vaste vak, ook als dat iets groter is, gaat voor de tuin (stap 4)', () => {
    const van = { u: 0.6, v: 10, b: 3, d: 2.6 };
    const schuur = `${GEBOUW_OP_ERF}schuur-1`;
    const l = {
      plattegrond: {
        bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 6, 8]] as const }],
        buiten: [{ kamer: schuur, vakken: [[0.5, 10, 3.4, 2.6]] as const }, { kamer: 'tuin', vakken: [[0, 8, 10, 20]] as const }, { naam: 'Bank', vakken: [[1, 11, 1, 1]] as const }],
      },
      apparaten: { lamp: { plek: { etage: 'buiten', u: 2, v: 11 } }, tv: { plek: { etage: 'bg', u: 2, v: 2 } } },
    };
    const uit = schuifMetVak(l, van, 0, 11, 'buiten', schuur);
    expect(uit.plattegrond!.bg).toBe(l.plattegrond.bg);
    expect(uit.plattegrond!.buiten).toEqual([{ kamer: 'tuin', vakken: [[0, 8, 10, 20]] }, { kamer: schuur, vakken: [[0.5, 21, 3.4, 2.6]] }, { naam: 'Bank', vakken: [[1, 22, 1, 1]] }]);
    expect(uit.apparaten).toEqual({ lamp: { plek: { etage: 'buiten', u: 2, v: 22 } }, tv: { plek: { etage: 'bg', u: 2, v: 2 } } });
  });
});

describe('Vorm en kamers gescheiden (besluit 374)', () => {
  const rh = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const huis: Gebouw = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: rh(-5, -4, 5, 4), dakvorm: 'zadel', nokDeg: 90 };
  const deel = (extra: Partial<Gebouw> = {}): Gebouw => ({ id: 'uitbouw', soort: 'uitbouw', bron: 'bewoner', omtrek: rh(5, -4, 8, 4), dakvorm: 'plat', nokDeg: 0, ...extra });
  const daken = (...gebouwen: Gebouw[]): Daken => ({ vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [huis, ...gebouwen], omgeving: [] });
  const isGarage = (r: TekenRuimte) => r.soort === 'garage' || /garage/i.test(r.naam ?? '');
  /** Het vak van een deel in de tekening, vanaf de hoek van het hoofdhuis, zoals de indeling het bewaart. */
  const vakVan = (d: Daken, id: string): [number, number, number, number] => {
    const v = bronVorm(d, 180, null, 2).blokken;
    const h = v.find((b) => b.soort === 'hoofdhuis')!;
    const b = v.find((x) => x.id === id)!;
    const r = (x: number) => Math.round(x * 10) / 10;
    return [r(b.u - h.u), r(b.v - h.v), r(b.b), r(b.d)];
  };
  const soortVan = (d: Daken | null, id: string) => d?.gebouwen?.find((g) => g.id === id)?.soort;

  it('een ruimte die bij Etages en kamers Garage heet, maakt van zijn deel een garage, en weer terug', () => {
    for (const bron of ['bewoner', 'kaart'] as const) {
      const d = daken(deel({ bron }));
      const vak = vakVan(d, 'uitbouw');
      const garage = garageUitKamers(d, [{ vakken: [vak] }], [{ naam: 'Garage', soort: 'garage', vakken: [vak] }], null, isGarage);
      expect(soortVan(garage, 'uitbouw')).toBe('garage');
      expect(garage!.gebouwen!.find((g) => g.id === 'uitbouw')!.hoort).toBe('binnen');
      // Heet hij daarna Berging, dan is het deel weer een uitbouw.
      const terug = garageUitKamers(garage!, [{ naam: 'Garage', soort: 'garage', vakken: [vak] }], [{ naam: 'Berging', vakken: [vak] }], null, isGarage);
      expect(soortVan(terug, 'uitbouw')).toBe('uitbouw');
    }
  });

  it('een garage in het huis zelf is geen deel, en zonder verandering gebeurt er niets', () => {
    const d = daken(deel());
    expect(garageUitKamers(d, [], [{ naam: 'Garage', soort: 'garage', vakken: [[0, 0, 3, 3]] }], null, isGarage)).toBeNull();
    const vak = vakVan(d, 'uitbouw');
    const zelfde: TekenRuimte[] = [{ naam: 'Garage', soort: 'garage', vakken: [vak] }];
    expect(garageUitKamers(d, zelfde, zelfde, null, isGarage)).toBeNull();
  });

  it('wat bij Vorm een naam kreeg, wordt een leeg deel; een schuur bij het huis gaat naar het erf', () => {
    const schuur: Gebouw = { id: 'tuinhuis', soort: 'tuinhuis', bron: 'bewoner', hoort: 'binnen', omtrek: rh(-2, 7, 1, 10), dakvorm: 'zadel', nokDeg: 0 };
    const d = daken(deel({ soort: 'garage', hoort: 'binnen' }), schuur);
    const vak = vakVan(d, 'uitbouw');
    const beneden: TekenRuimte[] = [{ kamer: 'woonkamer', vakken: [[0, 0, 10, 8]] }, { naam: 'Garage', soort: 'garage', vakken: [vak] }];
    const wat = opTeNoemen(d, beneden, null)!;
    expect(wat).toEqual({ ruimtes: [1], namen: [{ naam: 'Garage' }], schuren: ['tuinhuis'], garages: [], kaart: 0 });
    const uit = opruimen(d, { plattegrond: { bg: beneden } }, 'bg', wat);
    expect(uit.indeling.plattegrond.bg).toEqual([beneden[0], { vakken: [vak] }]);
    expect(uit.daken.gebouwen!.find((g) => g.id === 'tuinhuis')!.hoort).toBeUndefined();
  });

  it('de indeling onthoudt hoe ver er opgeruimd is: true van vroeger is 1, en 2 blijft 2', () => {
    const r = validateLayout(indeling({ opgeruimd: true }), known);
    expect(r.ok && r.layout.opgeruimd).toBe(1);
    const t = validateLayout(indeling({ opgeruimd: 2 }), known);
    expect(t.ok && t.layout.opgeruimd).toBe(2);
    const n = validateLayout(indeling({ opgeruimd: 'ja' }), known);
    expect(n.ok && 'opgeruimd' in n.layout).toBe(false);
  });

  it('een garage en een schuur die alleen de kaart zo noemde, kiest de bewoner opnieuw (besluit 375)', () => {
    const schuur: Gebouw = { id: 'schuur-1', soort: 'tuinhuis', bron: 'kaart', omtrek: rh(-2, 12, 1, 15), dakvorm: 'zadel', nokDeg: 0 };
    const d = daken(deel({ id: 'laag-1', soort: 'garage', bron: 'kaart', hoort: 'binnen' }), schuur);
    // Al opgeruimd volgens besluit 374: alleen de kaart telt nog.
    const wat = opTeNoemen(d, [], null, 1)!;
    expect(wat).toEqual({ ruimtes: [], namen: [], schuren: [], garages: ['laag-1'], kaart: 2 });
    expect(opTeNoemen(d, [], null, 2)).toBeNull();
    // Een nieuw huis krijgt geen melding over de kaart.
    expect(opTeNoemen(d, [], null, 0, false)).toBeNull();
    // Zonder ruimte Garage erin wordt de garage een laag deel; de schuur blijft wat hij is tot de bewoner kiest.
    const leeg = opruimen(d, { plattegrond: { bg: [] } }, 'bg', wat, isGarage).daken;
    const g = leeg.gebouwen!.find((x) => x.id === 'laag-1')!;
    expect([g.soort, g.bron, g.hoort]).toEqual(['uitbouw', 'kaart', undefined]);
    expect(bronVorm(leeg, 180, null, 2).blokken.find((b) => b.id === 'laag-1')!.laag).toBe(true);
    expect(bronVorm(leeg, 180, null, 2).blokken.find((b) => b.id === 'schuur-1')!.kies).toBe(true);
    // Met een ruimte Garage erin blijft het een garage, nu gekozen door de bewoner.
    const vak = vakVan(d, 'laag-1');
    const vol = opruimen(d, { plattegrond: { bg: [{ naam: 'Garage', vakken: [vak] }] } }, 'bg', wat, isGarage).daken;
    const h = vol.gebouwen!.find((x) => x.id === 'laag-1')!;
    expect([h.soort, h.bron, h.hoort]).toEqual(['garage', 'bewoner', 'binnen']);
    expect(bronVorm(vol, 180, null, 2).blokken.find((b) => b.id === 'laag-1')!.kies).toBeUndefined();
  });

  it('een deel van de kaart met een kamer erin, of een kamer die niet het hele deel vult, is niets om op te ruimen', () => {
    const kaart = daken(deel({ bron: 'kaart' }));
    expect(opTeNoemen(kaart, [{ naam: 'Bijkeuken', vakken: [vakVan(kaart, 'uitbouw')] }], null)).toBeNull();
    const zelf = daken(deel());
    const [u, v, , d] = vakVan(zelf, 'uitbouw');
    expect(opTeNoemen(zelf, [{ naam: 'Bijkeuken', vakken: [[u, v, 1.5, d]] }], null)).toBeNull();
  });
});
