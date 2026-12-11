/**
 * Het blad Vernieuwd (besluit 396, kwaliteitsronde 3 blok 9): de dienst telt wat er sinds 0.178.2 kwam, en de
 * rondleiding wacht op hetzelfde blad, dus kent dezelfde versie.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { NIEUW, VERNIEUWD_SINDS, tellingSinds, type Nieuw } from '../src/version.js';

describe('het blad Vernieuwd (besluit 396)', () => {
  it('telt versies, nieuwe of betere punten en opgeloste fouten tot de versie van sinds', () => {
    const lijst: Nieuw[] = [
      { versie: '0.3.0', datum: '2026-12-03', nieuw: ['a', 'b'], beter: ['c'], opgelost: ['d'] },
      { versie: '0.2.0', datum: '2026-12-02', opgelost: ['e', 'f'] },
      { versie: '0.1.0', datum: '2026-12-01', nieuw: ['telt niet'] },
    ];
    expect(tellingSinds(lijst, '0.1.0')).toEqual({ sinds: '0.1.0', versies: 2, nieuwOfBeter: 3, opgelost: 3 });
  });

  it('telt in de echte lijst sinds 0.178.2, en die versie staat erin', () => {
    expect(NIEUW.some((n) => n.versie === VERNIEUWD_SINDS)).toBe(true);
    const t = tellingSinds(NIEUW, VERNIEUWD_SINDS);
    expect(t.versies).toBe(NIEUW.findIndex((n) => n.versie === VERNIEUWD_SINDS));
    expect(t.nieuwOfBeter).toBeGreaterThan(300);
    expect(t.opgelost).toBeGreaterThan(200);
  });

  it('de rondleiding wacht op dezelfde versie als het blad', () => {
    const js = readFileSync(new URL('../../frontend/src/rondleiding.js', import.meta.url), 'utf-8');
    expect(js).toContain(`const VERNIEUWD_SINDS = '${VERNIEUWD_SINDS}';`);
  });
});
