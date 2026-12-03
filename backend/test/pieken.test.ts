/*
 * De pagina Aansluiting: de drukste momenten op de aansluiting uit de
 * statistiek per uur, per dag een jaar eerder en per maand.
 */
import { describe, expect, it } from 'vitest';

import { DAGEN, piekenView, piekVakken, type PiekenInvoer, type PiekVak } from '../src/web/pieken.js';

const TZ = 'Europe/Amsterdam';
// Woensdag 3 december 2026, 20:00 in Amsterdam.
const NU = Date.UTC(2026, 11, 3, 19, 0, 0);
const uur = (dagenTerug: number, lokaalUur: number) => Date.UTC(2026, 11, 3 - dagenTerug, lokaalUur - 1, 0, 0);

function invoer(o: Partial<PiekenInvoer> = {}): PiekenInvoer {
  return { fasen: [{ id: 'L1', maxA: 25 }, { id: 'L2', maxA: 25 }, { id: 'L3', maxA: 25 }], margeA: 2, uren: new Map(), vorigJaar: new Map(), maanden: new Map(), timeZone: TZ, nuMs: NU, ...o };
}

describe('pieken op de aansluiting', () => {
  it('zonder meters per fase: niets', () => {
    expect(piekenView(invoer({ fasen: [] }))).toEqual({ meters: false });
  });

  it('per dag het hoogste op de drukste fase, met het uur, en de dagen zonder meting leeg', () => {
    const L1: PiekVak[] = [{ startMs: uur(0, 7), max: 12.2 }, { startMs: uur(0, 17), max: 18.4 }, { startMs: uur(1, 18), max: 9 }];
    const L2: PiekVak[] = [{ startMs: uur(0, 18), max: 23.04 }, { startMs: uur(1, 8), max: 21 }];
    const v = piekenView(invoer({ uren: new Map([['L1', L1], ['L2', L2]]) }));
    if (!v.meters) throw new Error('meters verwacht');
    expect(v.zekeringA).toBe(25);
    expect(v.grensA).toBe(23);
    expect(v.dagen).toHaveLength(DAGEN);
    expect(v.dagen.at(-1)).toEqual({ dag: '2026-12-03', a: 23, fase: 'L2', ms: uur(0, 18), uur: 18 });
    expect(v.dagen.at(-2)).toEqual({ dag: '2026-12-02', a: 21, fase: 'L2', ms: uur(1, 8), uur: 8 });
    expect(v.dagen[0]).toEqual({ dag: '2026-11-04', a: null, fase: null, ms: null, uur: null });
    expect(v.hoogst).toEqual({ dag: '2026-12-03', a: 23, fase: 'L2', ms: uur(0, 18), uur: 18 });
    // Boven 20 A (80% van 25): beide dagen; een jaar eerder onbekend.
    expect(v.boven).toEqual({ drempelA: 20, dagen: 2, van: 2, vorigJaar: null });
    // Per fase het gemiddelde van het hoogste per dag.
    expect(v.perFase).toEqual([{ id: 'L1', a: 13.7 }, { id: 'L2', a: 22 }, { id: 'L3', a: null }]);
    // Te weinig dagen om iets op te laten vallen.
    expect(v.drukst).toBeNull();
  });

  it('een meter van het vermogen telt als W / 230, ook teruglevering', () => {
    const v = piekenView(invoer({ fasen: [{ id: 'L1', maxA: 35, watt: true }], uren: new Map([['L1', [{ startMs: uur(0, 12), max: -4600 }]]]) }));
    if (!v.meters) throw new Error('meters verwacht');
    expect(v.hoogst?.a).toBe(20);
    expect(v.boven.drempelA).toBe(28);
  });

  it('ziet het blok van twee uur waarin de piek vaak valt, en zwijgt als het verspreid is', () => {
    const vaak = Array.from({ length: 10 }, (_, k) => ({ startMs: uur(k, k % 2 ? 17 : 18), max: 15 + k / 10 }));
    const v = piekenView(invoer({ uren: new Map([['L2', vaak]]) }));
    if (!v.meters) throw new Error('meters verwacht');
    expect(v.drukst).toEqual({ vanUur: 17, totUur: 19, dagen: 10, van: 10, fase: 'L2' });
    const verspreid = Array.from({ length: 12 }, (_, k) => ({ startMs: uur(k, k * 2), max: 15 }));
    const w = piekenView(invoer({ uren: new Map([['L1', verspreid]]) }));
    if (!w.meters) throw new Error('meters verwacht');
    expect(w.drukst).toBeNull();
  });

  it('telt de dagen boven de drempel een jaar eerder, als die er genoeg zijn', () => {
    const jaar = Array.from({ length: 20 }, (_, k) => ({ startMs: uur(365 + k, 0), max: k < 3 ? 21 : 12 }));
    const v = piekenView(invoer({ vorigJaar: new Map([['L3', jaar]]) }));
    if (!v.meters) throw new Error('meters verwacht');
    expect(v.boven.vorigJaar).toBe(3);
  });

  it('per maand het laatste jaar en de hoogste ooit, in de maand van het huis', () => {
    // Home Assistant begint een maand om middernacht lokaal: in UTC de avond ervoor.
    const maand = (j: number, m: number, max: number) => ({ startMs: Date.UTC(j, m, 1) - 3_600_000, max });
    const L1 = [maand(2024, 0, 24.4), ...Array.from({ length: 14 }, (_, k) => maand(2025, k, 10 + k))];
    const v = piekenView(invoer({ maanden: new Map([['L1', L1]]) }));
    if (!v.meters) throw new Error('meters verwacht');
    expect(v.maanden).toHaveLength(12);
    expect(v.maanden[0]).toEqual({ maand: '2025-03', a: 12, fase: 'L1' });
    expect(v.maanden.at(-1)).toEqual({ maand: '2026-02', a: 23, fase: 'L1' });
    expect(v.ooit).toEqual({ a: 24.4, fase: 'L1', maand: '2024-01' });
  });

  it('leest het antwoord van de statistiek', () => {
    const m = piekVakken({ 'sensor.l1': [{ start: 1_000, max: 12 }, { start: '2026-12-03T10:00:00Z', max: 3 }, { start: 2_000, max: null }], x: 'kapot' });
    expect(m.get('sensor.l1')).toEqual([{ startMs: 1_000, max: 12 }, { startMs: Date.parse('2026-12-03T10:00:00Z'), max: 3 }]);
    expect(m.has('x')).toBe(false);
    expect(piekVakken(null).size).toBe(0);
  });
});
