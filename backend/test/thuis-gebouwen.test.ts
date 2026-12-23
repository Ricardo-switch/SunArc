/**
 * De gebouwen en camera's op Thuis: elk gebouw op het erf apart, ook twee
 * schuurtjes van de kaart, en een deurbel aan de muur waar hij in Je huis
 * hangt, ook aan een laag deel van het huis.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

interface Uit { buiten: { gebouwen: { soort: string; naam: string; x: number; y: number }[]; apparaten: { id: string; soort: string; x: number; y: number; n: number[] }[] } }
type Opties = (tk: unknown, model: unknown, huis: unknown) => Uit;

const CEL = 0.5;
const MARGE = 2;
const W = 60;
const H = 60;
const t = (k: string) => k;
const window: Record<string, unknown> & { huisOpties?: { opties: Opties }; huisVoor?: { erfGebouwSoort: (d: unknown, id: string, blokken: unknown) => string | null }; htVloer?: unknown } = { huistekenen: { MARGE, CEL, BUITEN: 0, isSchuur: (b: { id: string }) => /^schuur-\d+$/.test(b.id), kapDozen: () => [] }, htVloer: { isSchuur: (b: { id: string }) => /^schuur-\d+$/.test(b.id) } };
for (const f of ['huisthuis-opties', 'huisvoor']) runInNewContext(readFileSync(new URL(`../../frontend/src/${f}.js`, import.meta.url), 'utf8'), { window, console, t });

/** Een huis van 7 bij 8 met links een laag deel van 4 bij 6, en achterin twee huisjes. */
function huis(apparaten: object[]) {
  const cel = new Array<number>(W * H).fill(0);
  const vak = (id: number, u: number, v: number, b: number, d: number) => {
    for (let y = v / CEL; y < (v + d) / CEL; y++) for (let x = u / CEL; x < (u + b) / CEL; x++) cel[(y + MARGE) * W + x + MARGE] = id;
  };
  vak(1, 0, 20, 4, 4);
  vak(2, 9, 21, 3, 3);
  const kamers = [{ id: 'schuur', naam: 'Schuur', soort: 'schuur' }, { id: 'hok', naam: 'Fietsenhok', soort: 'schuur' }];
  return {
    huis: {
      beneden: 'bg', kamers, erf: { u: 0, v: 0, b: 14, d: 25 },
      etages: [{ id: 'bg', naam: 'bg', hoogte: 2.6, blokken: [{ id: 'hoofd', soort: 'hoofdhuis', u: 5, v: 4, b: 7, d: 8 }, { id: 'laag-1', soort: 'uitbouw', u: 1, v: 8, b: 4, d: 6, dak: 'plat' }] }, { id: 'buiten', naam: 'Buiten', buiten: true, blokken: [] }],
    },
    st: { apparaten, vloeren: { bg: { W, H, cel: new Array<number>(W * H).fill(0), ruimtes: {}, openingen: [] }, buiten: { W, H, cel, ruimtes: { 1: { kamer: 'schuur' }, 2: { kamer: 'hok' } }, openingen: [] } } },
  };
}
const plek = (u: number, v: number) => ({ etage: 'buiten', x: u / CEL + MARGE, y: v / CEL + MARGE });

describe('de gebouwen en camera’s op Thuis', () => {
  it('tekent twee gebouwen van dezelfde soort allebei', () => {
    const { gebouwen } = window.huisOpties!.opties(huis([]), {}, null).buiten;
    expect(gebouwen.map((g) => [g.soort, g.naam, g.x, g.y])).toEqual([['schuur', 'Schuur', 0, 20], ['schuur', 'Fietsenhok', 9, 21]]);
  });

  it('hangt een deurbel aan het lage deel als hij daar hangt, en nooit aan een muur binnen', () => {
    const { apparaten } = window.huisOpties!.opties(huis([
      { id: 'camera.a', naam: 'Atelier', soort: 'camera', deurbel: true, plek: plek(2, 7.8) },
      { id: 'camera.b', naam: 'Voor', soort: 'camera', deurbel: true, plek: plek(4.8, 6) },
      { id: 'camera.c', naam: 'Tuin', soort: 'camera', plek: plek(4.5, 9) },
    ]), {}, null).buiten;
    expect(apparaten.map((a) => [a.soort, a.x, a.y, ...a.n])).toEqual([['deurbel', 2, 8, 0, -1], ['deurbel', 5, 6, -1, 0], ['camera', 4.5, 8, 0, -1]]);
  });

  it('noemt een huisje van de kaart dat bij het tuinhuis hoort een tuinhuis, en een ander een schuur', () => {
    const d = { erfKamers: { 'schuur-1': 'a', 'schuur-2': 'b' }, kamers: [{ id: 'a', naam: 'Tuinhuis' }, { id: 'b', naam: 'Schuur' }] };
    const blokken = [{ id: 'schuur-1', soort: 'tuinhuis' }, { id: 'schuur-2', soort: 'tuinhuis' }];
    expect(['a', 'b'].map((id) => window.huisVoor!.erfGebouwSoort(d, id, blokken))).toEqual(['tuinhuis', 'schuur']);
  });
});
