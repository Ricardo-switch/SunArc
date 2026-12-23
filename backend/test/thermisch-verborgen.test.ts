/*
 * Een huis zonder regeling, met alleen meters (besluit 406): kamers met alleen een meter leren mee, en verwarmen dat
 * SunArc niet ziet (een cv met een eigen thermostaat) maakt het afkoelen niet kapot maar wordt een ritme per uur.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { SiteConfig } from '../src/core/model.js';
import { readMoments } from '../src/divergence/read.js';
import { todayReport } from '../src/web/today.js';
import { KAMER, kamersMetAlleenMeter, leerThermisch, meterStap, thermischZones, type ThermischMoment } from '../src/web/thermisch.js';

const BUITEN = 5;
const K = 0.01;
const CV = 0.8;

/**
 * Een hal met alleen een meter, per minuut. Een cv met een eigen thermostaat houdt hem van 6 tot 9 en van 17 tot 22 uur
 * op 20 graden, met een speling van een paar tienden zoals een echte thermostaat; daarbuiten niets. SunArc ziet geen
 * enkel apparaat. De meter meet in stappen van `stap`.
 */
function logboek(dagen: number, stap = 0.1): ThermischMoment[] {
  const uit: ThermischMoment[] = [];
  let T = 18;
  let brandt = false;
  const start = Date.UTC(2026, 10, 1);
  for (let m = 0; m < dagen * 24 * 60; m++) {
    const uur = Math.floor(m / 60) % 24;
    const tijd = (uur >= 6 && uur < 9) || (uur >= 17 && uur < 22);
    brandt = tijd && (T < 19.7 || (brandt && T < 20.3));
    const aan = brandt;
    uit.push({
      tMs: start + m * 60_000,
      zones: [],
      kamers: [{ id: 'hal', temperatureC: Math.round(T / stap) * stap }],
      observed: {},
      outdoorC: BUITEN,
      solarW: 0,
    });
    T += (-K * (T - BUITEN) + (aan ? CV : 0)) / 60;
  }
  return uit;
}

const HAL = [{ id: `${KAMER}hal`, naam: 'Hal', kamer: true as const, apparaten: [] }];

describe('een kamer met alleen een meter, en verwarmen dat SunArc niet ziet (besluit 406)', () => {
  const r = leerThermisch(logboek(30), HAL, Date.UTC(2026, 11, 1));
  const hal = r.zones.find((z) => z.id === `${KAMER}hal`)!;

  it('leert de kamer met alleen een meter, als kamer', () => {
    expect(hal).toBeDefined();
    expect(hal.kamer).toBe(true);
    expect(hal.naam).toBe('Hal');
  });

  it('leert het afkoelen uit de uren waarin de cv meestal uit is', () => {
    expect(hal.k).not.toBeNull();
    expect(hal.k!).toBeGreaterThan(K * 0.75);
    expect(hal.k!).toBeLessThan(K * 1.25);
  });

  it('leert wanneer de cv meestal verwarmt, en hoeveel', () => {
    const v = hal.verborgen!;
    expect(v).not.toBeNull();
    expect(v.uren).toHaveLength(24);
    // 's Ochtends en 's avonds verwarmt hij, 's nachts nooit.
    expect(Math.max(v.uren[6]!, v.uren[7]!)).toBeGreaterThanOrEqual(0.4);
    expect(Math.max(v.uren[17]!, v.uren[18]!)).toBeGreaterThanOrEqual(0.4);
    expect(v.uren[2]).toBeLessThan(0.1);
    expect(v.perUur).toBeGreaterThan(0.3);
    expect(v.perUur).toBeLessThan(1.2);
  });

  it('leert ook met een grove meter (stappen van 0,5) het afkoelen, zonder dat een sprong verwarmen heet', () => {
    const grof = leerThermisch(logboek(30, 0.5), HAL, Date.UTC(2026, 11, 1)).zones[0]!;
    expect(grof.k).not.toBeNull();
    expect(grof.k!).toBeGreaterThan(K * 0.6);
    expect(grof.k!).toBeLessThan(K * 1.4);
    expect(grof.verborgen?.uren[2] ?? 0).toBeLessThan(0.1);
  });

  it('noemt een kamer die een thermostaat de hele dag gelijk houdt niet een kamer die niet afkoelt', () => {
    // Altijd op 20: geen enkel stuk om afkoelen te zien.
    const vast: ThermischMoment[] = [];
    const start = Date.UTC(2026, 10, 1);
    for (let m = 0; m < 20 * 24 * 60; m++) vast.push({ tMs: start + m * 60_000, zones: [], kamers: [{ id: 'hal', temperatureC: 20 }], observed: {}, outdoorC: BUITEN, solarW: 0 });
    expect(leerThermisch(vast, HAL, Date.UTC(2026, 10, 21)).zones).toEqual([]);
  });
});

describe('hoe grof een meter is', () => {
  it('neemt de stap die het vaakst voorkomt', () => {
    const kw = (...w: number[]) => new Map(w.map((x) => [x, 1]));
    expect(meterStap([kw(18.5), kw(19), kw(18.5), kw(18.5, 19)])).toBe(0.5);
    expect(meterStap([kw(18.1), kw(18.2), kw(18.3), kw(18.1)])).toBe(0.1);
    expect(meterStap([kw(18), undefined, kw(18)])).toBe(0.1);
  });
});

describe('welke kamers alleen een meter hebben', () => {
  it('neemt een kamer binnen zonder zone die nergens aan meedoet, met een temperatuur', () => {
    const kamer = (id: string, extra: object) => ({ id, naam: id, zoneId: null, temperatuurC: 19, ...extra });
    const etages = [
      {
        ruimtes: [
          kamer('hal', {}),
          kamer('woonkamer', { zoneId: 'woonkamer' }),
          kamer('slaapkamer', { meedoenMet: { zoneId: 'zolder' } }),
          kamer('tuinhuis', { buiten: { soort: 'tuinhuis' } }),
          kamer('hobby', { temperatuurC: null }),
        ],
      },
    ];
    expect(kamersMetAlleenMeter(etages)).toEqual([{ id: 'hal', naam: 'hal', temperatuurC: 19 }]);
  });

  it('zet ze na de zones van de regeling, zonder apparaten', () => {
    const config = { zones: [{ id: 'woonkamer', name: 'Woonkamer', actuatorIds: [] }], actuators: [] } as unknown as SiteConfig;
    expect(thermischZones(config, [{ id: 'hal', naam: 'Hal' }])).toEqual([
      { id: 'woonkamer', naam: 'Woonkamer', apparaten: [] },
      { id: `${KAMER}hal`, naam: 'Hal', kamer: true, apparaten: [] },
    ]);
  });
});

describe('het logboek met kamers met alleen een meter', () => {
  it('houdt een ruimte buiten apart: wel op Vandaag, niet bij wat het huis leert (besluit 432)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'buitent-'));
    try {
      const t = Date.UTC(2026, 11, 1, 12);
      const f = join(dir, 'decisions-2026-12-01.ndjson');
      await writeFile(f, `${JSON.stringify({ t, changed: false, mode: 'dag', budget: {}, buitenC: 5, zonW: 0, zonesT: [], obs: {}, kamersT: [['hal', 18.4]], buitenT: [['tuinhuis', 6.2], ['schuur', null]] })}\n`);
      const momenten = [];
      for await (const m of readMoments([f])) momenten.push(m);
      expect(momenten[0]!.buiten).toEqual([{ id: 'tuinhuis', temperatureC: 6.2 }]);
      expect(momenten[0]!.kamers).toEqual([{ id: 'hal', temperatureC: 18.4 }]);
      const r = await todayReport(dir, { timezone: 'UTC', zones: [], actuators: [] } as unknown as SiteConfig, t + 3_600_000);
      expect(r.zones.map((z) => [z.zoneId, z.buiten ?? false])).toEqual([['kamer:hal', false], ['kamer:tuinhuis', true]]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('leest kamersT terug als kamers van het moment, en slaat wat niet klopt over', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'kamerst-'));
    try {
      const f = join(dir, 'decisions-2026-12-01.ndjson');
      const regel = (t: number, kamersT: unknown) => JSON.stringify({ t, changed: false, mode: 'dag', budget: {}, buitenC: 5, zonW: 0, zonesT: [], obs: {}, ...(kamersT ? { kamersT } : {}) });
      await writeFile(f, `${regel(1, [['hal', 18.4], ['zolder', 'x']])}\n${regel(2, null)}\n`);
      const momenten = [];
      for await (const m of readMoments([f])) momenten.push(m);
      expect(momenten[0]!.kamers).toEqual([{ id: 'hal', temperatureC: 18.4 }]);
      expect(momenten[1]!.kamers).toBeUndefined();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
