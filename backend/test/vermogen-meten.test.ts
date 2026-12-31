import { describe, expect, it } from 'vitest';

import { Sprongen, type SprongMoment } from '../src/web/vermogen-meten.js';

/** Eén keer aangaan om `t`: twee minuten ervoor en erna, elke tien seconden een moment. */
function keer(t: number, o: { sprong: number; basis?: number; van?: string; naar?: string; zon?: (s: number) => number; ruis?: (s: number) => number; ander?: (s: number) => string; zegt?: (s: number) => string }): SprongMoment[] {
  const uit: SprongMoment[] = [];
  for (let s = -120; s <= 120; s += 10) {
    const zon = o.zon?.(s) ?? 0;
    uit.push({
      tMs: t + s * 1000,
      budget: { gridPowerW: (o.basis ?? 300) + (s >= 0 ? o.sprong : 0) + (o.ruis?.(s) ?? 0) - zon },
      solarW: zon,
      observed: { badkamer: s >= 0 ? (o.naar ?? 'heat_cool@20') : (o.van ?? 'off@18'), ander: o.ander?.(s) ?? 'off' },
      ...(o.zegt ? { observedAction: { badkamer: o.zegt(s) } } : {}),
    });
  }
  return uit;
}
const UUR = 3_600_000;
const T0 = Date.UTC(2026, 11, 1, 5);
function meet(keren: readonly Parameters<typeof keer>[1][], zonderStroom: string[] = []) {
  const s = new Sprongen(zonderStroom);
  keren.forEach((k, i) => keer(T0 + i * UUR, k).forEach((m) => s.voeg(m)));
  return s.uit();
}

describe('het vermogen van een verwarming uit de slimme meter (besluit 447)', () => {
  it('leest de sprong als hij aangaat, afgerond op tientallen', () => {
    expect(meet([{ sprong: 1138 }, { sprong: 1142 }, { sprong: 1163 }])).toEqual({ badkamer: { w: 1140, keren: 3 } });
  });

  it('zegt niets na een of twee keer', () => {
    expect(meet([{ sprong: 1138 }, { sprong: 1142 }])).toEqual({});
  });

  it('telt aangaan in een warme kamer niet mee: dan vraagt hij niets', () => {
    expect(meet([{ sprong: 1140 }, { sprong: 0 }, { sprong: 1150 }, { sprong: -5 }, { sprong: 1130 }, { sprong: 12 }])).toEqual({ badkamer: { w: 1140, keren: 3 } });
  });

  it('rekent met wat de panelen leveren, dus een wolk verandert het getal niet', () => {
    expect(meet([1, 2, 3].map((n) => ({ sprong: 1140, zon: (s: number) => 800 + s * n })))).toEqual({ badkamer: { w: 1140, keren: 3 } });
  });

  it('slaat een keer over als het huis niet rustig was of er iets anders aanging', () => {
    const goed = [{ sprong: 1140 }, { sprong: 1140 }];
    expect(meet([...goed, { sprong: 1140, ruis: (s) => (s % 20 === 0 ? 900 : 0) }])).toEqual({});
    expect(meet([...goed, { sprong: 1140, ander: (s) => (s >= 0 ? 'cool@22' : 'off') }])).toEqual({});
    // De thermostaat van de cv-ketel mag wel tegelijk aangaan: die vraagt zelf geen stroom.
    expect(meet([...goed, { sprong: 1140, ander: (s) => (s >= 0 ? 'heat@20' : 'off') }], ['ander'])).toEqual({ badkamer: { w: 1140, keren: 3 } });
  });

  it('zegt niets als de sprongen elk iets anders zeggen', () => {
    expect(meet([{ sprong: 300 }, { sprong: 900 }, { sprong: 1500 }, { sprong: 2400 }, { sprong: 600 }])).toEqual({});
  });

  it('gaat af op wat de thermostaat zelf meldt, als hij dat doet', () => {
    const zegt = (s: number): string => (s >= 0 ? 'heating' : 'idle');
    expect(meet([1, 2, 3].map(() => ({ sprong: 800, van: 'heat@20', naar: 'heat@20', zegt })))).toEqual({ badkamer: { w: 800, keren: 3 } });
  });

  it('volgt een nieuwe kachel, en slaat momenten zonder meting over', () => {
    expect(meet([...Array.from({ length: 10 }, () => ({ sprong: 1140 })), ...Array.from({ length: 30 }, () => ({ sprong: 700 }))])).toEqual({ badkamer: { w: 700, keren: 30 } });
    const s = new Sprongen();
    for (let i = 0; i < 4; i++) for (const m of keer(T0 + i * UUR, { sprong: 1140 })) s.voeg({ ...m, budget: { gridPowerW: 0 } });
    expect(s.uit()).toEqual({});
  });
});
