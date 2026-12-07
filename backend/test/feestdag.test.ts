/**
 * De feestdagen in het huis (besluit 198, bijgesteld in 380): wanneer welke, en de kerst van 24, 25 en 26 december met
 * de kerstboom en de arreslee (kit/huis-kerst.js).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

const FRONTEND = fileURLToPath(new URL('../../frontend/', import.meta.url));
const lees = (pad: string) => readFileSync(FRONTEND + pad, 'utf-8');

type Basis = { feestdagVan: (ms: number) => string | null };
type Kerst = {
  boom: (x: number, voet: number, h: number, o?: { avond?: boolean }) => string;
  slee: (o: { baan: number[][]; avond?: boolean; maat?: number; zon?: number[] | null; reserve?: number[][] | null }) => string;
};

function laad() {
  const window: Record<string, unknown> = {};
  // huis-basis.js leest de pictogrammen van kit/iconen.js.
  runInNewContext(lees('kit/iconen.js'), { window });
  runInNewContext(lees('kit/huis-basis.js'), { window, iconen: window.iconen });
  runInNewContext(lees('kit/huis-kerst.js'), { window });
  return { basis: window.huisBasis as Basis, kerst: window.huisKerst as Kerst };
}

const op = (j: number, m: number, d: number, u = 12, min = 0) => new Date(j, m - 1, d, u, min).getTime();

describe('feestdagen in het huis', () => {
  const { basis, kerst } = laad();

  it('kerst alleen op 24, 25 en 26 december (besluit 380)', () => {
    expect(basis.feestdagVan(op(2026, 12, 23, 23, 59))).toBeNull();
    expect(basis.feestdagVan(op(2026, 12, 24, 0, 0))).toBe('kerst');
    expect(basis.feestdagVan(op(2026, 12, 25))).toBe('kerst');
    expect(basis.feestdagVan(op(2026, 12, 26, 23, 59))).toBe('kerst');
    expect(basis.feestdagVan(op(2026, 12, 27, 0, 0))).toBeNull();
    // Eerst vanaf 6 december en tot en met 6 januari: nu gewone dagen.
    expect(basis.feestdagVan(op(2026, 12, 6))).toBeNull();
    expect(basis.feestdagVan(op(2026, 12, 7))).toBeNull();
    expect(basis.feestdagVan(op(2027, 1, 2))).toBeNull();
    expect(basis.feestdagVan(op(2027, 1, 6))).toBeNull();
  });

  it('Oud en Nieuw van 31 december 18:00 tot 1 januari 03:00, daarna niets', () => {
    expect(basis.feestdagVan(op(2026, 12, 31, 17, 59))).toBeNull();
    expect(basis.feestdagVan(op(2026, 12, 31, 18, 0))).toBe('oudnieuw');
    expect(basis.feestdagVan(op(2027, 1, 1, 2, 59))).toBe('oudnieuw');
    expect(basis.feestdagVan(op(2027, 1, 1, 3, 0))).toBeNull();
  });

  it('Halloween en Pasen blijven zoals ze waren', () => {
    expect(basis.feestdagVan(op(2026, 10, 23))).toBeNull();
    expect(basis.feestdagVan(op(2026, 10, 24))).toBe('halloween');
    expect(basis.feestdagVan(op(2026, 11, 1))).toBe('halloween');
    expect(basis.feestdagVan(op(2026, 11, 2))).toBeNull();
    // Pasen 2027: eerste paasdag 28 maart; Goede Vrijdag 26 maart tot tweede paasdag 29 maart.
    expect(basis.feestdagVan(op(2027, 3, 25))).toBeNull();
    expect(basis.feestdagVan(op(2027, 3, 26))).toBe('pasen');
    expect(basis.feestdagVan(op(2027, 3, 29))).toBe('pasen');
    expect(basis.feestdagVan(op(2027, 3, 30))).toBeNull();
  });

  it('de kerstboom: ster en ballen, en alleen s avonds een gloed', () => {
    const dag = kerst.boom(100, 200, 86);
    const avond = kerst.boom(100, 200, 86, { avond: true });
    expect(dag).toContain('sc-kerstboom');
    expect(dag).toContain('#ffd27a');
    // Overdag sneeuw op de takken, 's avonds niet; 's avonds meer kringen voor de gloed.
    expect(dag).toContain('#f4f7fa');
    expect(avond.match(/<circle/g)!.length).toBeGreaterThan(dag.match(/<circle/g)!.length);
    // Geen kleurverloop of filter: een oude tablet tekent het zonder moeite (besluit 195).
    expect(dag + avond).not.toMatch(/url\(#|filter=/);
  });

  it('de arreslee staat stil op de boog, met de baan en een reserve om te vliegen', () => {
    const baan: [number, number][] = Array.from({ length: 21 }, (_, i) => [100 + i * 20, 300 - Math.sin((Math.PI * i) / 20) * 150]);
    const s = kerst.slee({ baan, maat: 0.6, reserve: baan.map(([x, y]) => [x, y - 20]) });
    expect(s).toContain('data-kerst-slee');
    expect(s).toMatch(/data-kerst-rust="0\.76"/);
    expect(s).toContain('data-kerst-baan="100,300 ');
    expect(s).toContain('data-kerst-reserve="100,280 ');
    // Geen beweging in de tekening zelf: vliegen doet het script, één keer.
    expect(s).not.toMatch(/<animate|animation/);
    // Staat de zon op driekwart, dan op een kwart.
    const [px, py] = baan[15]!;
    expect(kerst.slee({ baan, maat: 0.6, zon: [px, py] })).toMatch(/data-kerst-rust="0\.24"/);
    // Zonder boog geen slee.
    expect(kerst.slee({ baan: [[0, 0]] })).toBe('');
    expect(kerst.slee({ baan: [[0, 0], [10, 0]] })).toBe('');
  });
});
