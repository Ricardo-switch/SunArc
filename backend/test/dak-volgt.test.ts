/**
 * Het dak volgt de getekende buitenmuren (besluit 444): wie een muur verzet, houdt geen dak over dat ernaast zweeft.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

interface Blok { id: string; soort: string; u: number; v: number; b: number; d: number; nokVan0?: number; dakRand?: Record<string, number> }
const CEL = 0.1;
const MARGE = 20;
const BUITEN = 0;
const W = 200;
const H = 200;
const window: Record<string, unknown> & { htKaart?: (kern: unknown) => { dakBlok: (b: Blok) => Blok } } = { htVloer: { CEL, MARGE, BUITEN } };
runInNewContext(readFileSync(new URL('../../frontend/kit/huistekenen-kaart.js', import.meta.url), 'utf8'), { window, console });

/** Een vloer waarvan het binnen dit vak in meters loopt. */
const vloer = (...vakken: [number, number, number, number][]) => {
  const cel = new Array<number>(W * H).fill(BUITEN);
  const m = (x: number) => Math.round(MARGE + x / CEL);
  for (const [u0, v0, u1, v1] of vakken) for (let y = m(v0); y < m(v1); y++) for (let x = m(u0); x < m(u1); x++) cel[y * W + x] = 1;
  return { W, H, cel };
};
const hoofd: Blok = { id: 'hoofd', soort: 'hoofdhuis', u: 2, v: 2, b: 6, d: 8, nokVan0: 4 };
/** Het dak bij deze muren, op de begane grond en de verdieping. */
function dak(boven: ReturnType<typeof vloer>, beneden = boven, blok = hoofd, erbij: Blok[] = []) {
  const etages = [{ id: 'v1', blokken: [blok] }, { id: 'bg', blokken: [blok] }];
  const kern = { huis: { beneden: 'bg', etages, bronnen: { kaart: { blokken: [blok, ...erbij] } } }, st: { bron: 'kaart', vloeren: { v1: boven, bg: beneden } }, etageVan: (id: string) => etages.find((e) => e.id === id), hoofdBlok: () => blok };
  const q = window.htKaart!(kern).dakBlok(blok);
  return [q.u, q.v, q.b, q.d, q.nokVan0].map((x) => Math.round(x! * 100) / 100);
}

describe('het dak volgt de buitenmuren (besluit 444)', () => {
  it('blijft wat het was zolang de muren op de lijn van de kaart staan', () => {
    expect(dak(vloer([2, 2, 8, 10]))).toEqual([2, 2, 6, 8, 4]);
  });

  it('wordt korter of langer met de muur mee, en de nok schuift mee', () => {
    expect(dak(vloer([2, 2, 7, 10]))).toEqual([2, 2, 5, 8, 4]);
    expect(dak(vloer([2, 2, 9.5, 10]))).toEqual([2, 2, 7.5, 8, 4]);
    expect(dak(vloer([2, 4, 8, 10]))).toEqual([2, 4, 6, 6, 3]);
  });

  it('volgt de etages boven: een uitgebouwde begane grond trekt het dak niet mee', () => {
    expect(dak(vloer([2, 2, 8, 10]), vloer([2, 2, 8, 13]))).toEqual([2, 2, 6, 8, 4]);
  });

  it('gaat niet mee met een erker of een garage ernaast', () => {
    expect(dak(vloer([2, 2, 8, 10], [8, 4, 9, 6]))).toEqual([2, 2, 6, 8, 4]);
    expect(dak(vloer([2, 2, 11, 10]), undefined, hoofd, [{ id: 'g', soort: 'garage', u: 8, v: 2, b: 3, d: 8 }])).toEqual([2, 2, 6, 8, 4]);
  });
});
