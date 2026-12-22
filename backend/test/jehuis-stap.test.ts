import { describe, expect, it } from 'vitest';
import { allesWeg, metErfKamer } from '../src/web/jehuis-opnieuw.js';
import type { Layout } from '../src/web/layout.js';

const l = {
  versie: 1,
  etages: {},
  kamers: [{ id: 'atelier', naam: 'Atelier', etage: 'buiten', zones: [], regelzone: null, haGebied: 'atelier' }],
  apparaten: {},
  verborgen: [],
  stap: 'erf',
  plattegrond: { buiten: [{ kamer: '@gebouw:laag-2', vakken: [[10, 12, 3, 4]] }, { naam: 'Tuin', vakken: [[0, 10, 9, 9]] }] },
} as unknown as Layout;

describe('Je huis stap voor stap', () => {
  it('maakt van een los gebouw een kamer uit Home Assistant, en weer terug', () => {
    const met = metErfKamer(l, 'laag-2', 'atelier');
    expect(met.erfKamers).toEqual({ 'laag-2': 'atelier' });
    expect(met.plattegrond?.['buiten']?.[0]).toEqual({ kamer: 'atelier', vakken: [[10, 12, 3, 4]] });
    const terug = metErfKamer(met, 'laag-2', null);
    expect(terug.erfKamers).toBeUndefined();
    expect(terug.plattegrond).toEqual(l.plattegrond);
  });

  it('begint na Definitief verwijderen weer zonder stap en zonder kamers op het erf', () => {
    const weg = allesWeg(metErfKamer(l, 'laag-2', 'atelier'));
    expect(weg.stap).toBeUndefined();
    expect(weg.erfKamers).toBeUndefined();
  });
});
