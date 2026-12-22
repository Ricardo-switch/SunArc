/**
 * De tuin op Thuis (besluit 423): op schaal, en alleen een heel diepe tuin
 * korter, zodat het huis groot blijft.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

interface Doos { x: number; y: number; b: number; d: number }
interface Opties { buiten: { erf: Doos; gebouwen: Doos[] }; huisDoos: Doos }

const window: { huisOpties?: { tuinKorter: (o: Opties, huis: Doos) => Opties } } = {};
runInNewContext(readFileSync(new URL('../../frontend/src/huisthuis-opties.js', import.meta.url), 'utf8'), { window, console });
const korter = window.huisOpties!.tuinKorter;

const huis: Doos = { x: 0, y: 0, b: 8, d: 10 };
/** Vijf meter voortuin, en een schuur van 3 bij 4 op `ver` meter achter het huis, tegen de achterkant van het erf. */
const tuin = (ver: number) => korter({ huisDoos: huis, buiten: { erf: { x: -1, y: -5, b: 12, d: 15 + ver + 4 }, gebouwen: [{ x: 0, y: 10 + ver, b: 3, d: 4 }] } }, huis).buiten;

describe('de tuin op Thuis', () => {
  it('staat op schaal bij een gewone tuin', () => {
    const { erf, gebouwen } = tuin(7.5);
    expect(gebouwen[0]).toMatchObject({ x: 0, y: 17.5, b: 3, d: 4 });
    expect(erf).toMatchObject({ x: -1, y: -5, b: 12, d: 26.5 });
  });

  it('wordt bij een heel diepe tuin korter, voor en achter naar verhouding, en de schuur houdt zijn maat', () => {
    const { erf, gebouwen } = tuin(23);
    // Samen 28 meter leeg, er past 14: alles de helft.
    expect(gebouwen[0]!.y).toBeCloseTo(21.5);
    expect(gebouwen[0]).toMatchObject({ b: 3, d: 4 });
    expect(erf.y).toBeCloseTo(-2.5);
    expect(erf.y + erf.d).toBeCloseTo(25.5);
  });

  it('houdt altijd ruimte tussen het huis en een gebouw, en een diepere tuin blijft dieper of gelijk', () => {
    const afstand = [1, 3, 6, 9, 12, 20, 40].map((v) => tuin(v).gebouwen[0]!.y - 10);
    expect(afstand[0]).toBeCloseTo(1);
    for (let i = 1; i < afstand.length; i++) expect(afstand[i]).toBeGreaterThanOrEqual(afstand[i - 1]!);
    expect(afstand[1]).toBeCloseTo(3);
  });
});
