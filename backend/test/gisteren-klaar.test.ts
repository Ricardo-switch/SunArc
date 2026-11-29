/**
 * Gisteren op de achtergrond klaarzetten (30 november 2026): het logboek van een
 * hele dag van de schijf lezen duurde op de NAS 13 seconden.
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { houdGisterenKlaar } from '../src/web/gisteren-klaar.js';
import { TodayCache } from '../src/web/today.js';
import { exampleSite } from './site.js';

const MIN = 60_000;
const at = (iso: string) => Date.parse(iso);

describe('gisteren op de achtergrond klaarzetten', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Start op een moment in Amsterdam; geeft wanneer er klaargezet werd. */
  function start(iso: string, uitkomst: () => Promise<unknown> = async () => ({})) {
    vi.setSystemTime(at(iso));
    const keren: string[] = [];
    const stop = houdGisterenKlaar({
      tijdzone: () => 'Europe/Amsterdam',
      maak: () => {
        keren.push(new Date().toISOString().slice(0, 16));
        return uitkomst();
      },
      meld: () => {},
    });
    return { keren, stop };
  }

  it('doet dat een minuut na de start, en daarna niet nog eens op dezelfde dag', async () => {
    const { keren, stop } = start('2026-12-04T09:00:00Z');
    await vi.advanceTimersByTimeAsync(59_000);
    expect(keren).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(keren).toEqual(['2026-12-04T09:01']);
    await vi.advanceTimersByTimeAsync(6 * 60 * MIN);
    expect(keren).toHaveLength(1);
    stop();
  });

  it('doet dat na middernacht in het huis opnieuw, maar pas na tien minuten: een late regel hoort er nog bij', async () => {
    // 23:30 in Amsterdam; middernacht is 23:00 UTC.
    const { keren, stop } = start('2026-12-04T22:30:00Z');
    await vi.advanceTimersByTimeAsync(2 * MIN);
    expect(keren).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(37 * MIN);
    expect(keren).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(7 * MIN);
    expect(keren).toHaveLength(2);
    expect(keren[1]! >= '2026-12-04T23:10').toBe(true);
    stop();
  });

  it('probeert het opnieuw als het mislukt of er nog geen huis is', async () => {
    const uitkomsten: (() => Promise<unknown>)[] = [() => Promise.reject(new Error('schijf')), async () => null, async () => ({})];
    const { keren, stop } = start('2026-12-04T09:00:00Z', () => uitkomsten.shift()!());
    await vi.advanceTimersByTimeAsync(30 * MIN);
    expect(keren).toHaveLength(3);
    stop();
  });

  it('begint niet nog eens zolang het nog bezig is, en stopt als dat gevraagd wordt', async () => {
    const { keren, stop } = start('2026-12-04T09:00:00Z', () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(30 * MIN);
    expect(keren).toHaveLength(1);
    stop();
    const tweede = start('2026-12-05T09:00:00Z');
    tweede.stop();
    await vi.advanceTimersByTimeAsync(30 * MIN);
    expect(tweede.keren).toEqual([]);
  });
});

describe('wie gisteren vraagt', () => {
  it('krijgt wat er al klaarstaat, en na middernacht de nieuwe dag', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-gisteren-'));
    try {
      let nu = at('2026-12-04T09:00:00Z');
      const cache = new TodayCache(dir, exampleSite, () => nu);
      const klaar = cache.yesterday();
      expect(cache.yesterday()).toBe(klaar);
      expect((await klaar).totMs).toBe(at('2026-12-03T23:00:00Z'));
      nu = at('2026-12-04T23:10:00Z');
      expect(cache.yesterday()).not.toBe(klaar);
      expect((await cache.yesterday()).totMs).toBe(at('2026-12-04T23:00:00Z'));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
