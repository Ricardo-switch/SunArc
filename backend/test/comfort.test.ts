/**
 * Comfort uit de app (besluit 130): controleren, over de configuratie leggen,
 * en wat de app ervan ziet.
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseSiteConfig } from '../src/config/schema.js';
import { defaultStrategies } from '../src/index.js';
import { bijspringenView, COMFORT_FILE, ComfortStore, comfortView, controleerBijspringen, controleerComfort, houdVanHuis, withComfort, type Comfort } from '../src/web/comfort.js';
import { exampleSite, exampleSitePath } from './site.js';
import { doelenOp } from '../src/core/doelen.js';

const raw = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
const zone = exampleSite.zones[0]!;

describe('comfort uit de app (besluit 130)', () => {
  it('toont per kamer de dagdelen, het plafond en de voorrang zoals ze nu gelden', () => {
    const v = comfortView(exampleSite, null);
    expect(v.kamers.map((k) => k.id)).toEqual(exampleSite.zones.map((z) => z.id));
    const k = v.kamers[0]!;
    expect(k.modi.dag).toEqual({ heat: zone.setpoints.dag.heat ?? null, cool: zone.setpoints.dag.cool ?? null });
    expect(k.uitApp).toBe(false);
    expect(v.dagdelen).toEqual({ voorverwarmen: exampleSite.schedule.preheatFromHour, dag: exampleSite.schedule.dayFromHour, nacht: exampleSite.schedule.nightFromHour });
  });

  it('neemt alleen kamers en waarden aan die de regeling aankan', () => {
    const goed = { kamers: { [zone.id]: { modi: { dag: { heat: 20.5, cool: 23 }, nacht: { heat: 17, cool: null } }, nooitWarmerC: 27, voorrang: 1 } }, dagdelen: { voorverwarmen: 6, dag: 7, nacht: 23 } };
    const c = controleerComfort(goed, exampleSite);
    expect(c.ok).toBe(true);
    for (const fout of [
      null,
      { kamers: { kelder: { modi: {} } } },
      { kamers: { [zone.id]: { modi: { dag: { heat: 20.3, cool: null } } } } },
      { kamers: { [zone.id]: { modi: { dag: { heat: 22, cool: 22.5 } } } } },
      { kamers: { [zone.id]: { modi: { ochtend: { heat: 20 } } } } },
      { kamers: { [zone.id]: { modi: {}, voorrang: 4 } } },
      { kamers: {}, dagdelen: { voorverwarmen: 8, dag: 7, nacht: 23 } },
      { kamers: {}, dagdelen: { voorverwarmen: 6.25, dag: 7, nacht: 23 } },
      { kamers: {}, dagdelen: { voorverwarmen: 6, dag: 7, nacht: 24 } },
      { kamers: { [zone.id]: { modi: {}, voorMetAirco: 'ja' } } },
    ]) {
      expect(controleerComfort(fout, exampleSite).ok, JSON.stringify(fout)).toBe(false);
    }
  });

  it('legt comfort over de configuratie, en dat komt door het schema', () => {
    const c = controleerComfort({ kamers: { [zone.id]: { modi: { dag: { heat: 20.5, cool: 23 }, nacht: { heat: 17, cool: null } }, nooitWarmerC: null, voorrang: 2 } }, dagdelen: { voorverwarmen: 6, dag: 7, nacht: 23 } }, exampleSite);
    if (!c.ok) throw new Error(c.reden);
    const met = withComfort(raw, c.comfort);
    expect(met.toegevoegd).toContain('de dagdelen');
    const checked = parseSiteConfig(met.raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems[0]));
    const z = checked.config.zones.find((x) => x.id === zone.id)!;
    expect(z.setpoints.dag).toMatchObject({ heat: 20.5, cool: 23 });
    // Voorverwarmen volgt de dag.
    expect(z.setpoints.voorverwarmen.heat).toBe(20.5);
    expect(z.setpoints.nacht.cool).toBeUndefined();
    expect(z.comfortMaxC).toBeUndefined();
    expect(z.priority).toBe(2);
    expect(checked.config.schedule).toMatchObject({ preheatFromHour: 6, dayFromHour: 7, nightFromHour: 23 });
    // Andere kamers blijven zoals het bestand zegt.
    const ander = exampleSite.zones[1]!;
    expect(checked.config.zones.find((x) => x.id === ander.id)!.setpoints).toEqual(ander.setpoints);
    expect(comfortView(checked.config, c.comfort).kamers[0]!.uitApp).toBe(true);
  });

  it('bewaart halve uren en voorverwarmen met de airco, en een ander scherm wist ze niet (besluit 457)', () => {
    const extra = [{ van: 420, tot: 510, dagen: 'elke' as const, warmC: 22 }];
    const c = controleerComfort({ kamers: { woonkamer: { modi: {}, voorMetAirco: true, extra } }, dagdelen: { voorverwarmen: 6.5, dag: 7, nacht: 22.5 } }, exampleSite);
    if (!c.ok) throw new Error(c.reden);
    const checked = parseSiteConfig(withComfort(raw, c.comfort).raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems[0]));
    expect(checked.config.schedule).toMatchObject({ preheatFromHour: 6.5, dayFromHour: 7, nightFromHour: 22.5 });
    const v = comfortView(checked.config, c.comfort);
    expect(v.dagdelen).toEqual({ voorverwarmen: 6.5, dag: 7, nacht: 22.5 });
    // Te kiezen waar een cv en een airco staan; de badkamer heeft alleen de cv, de zolder alleen een airco.
    expect(Object.fromEntries(v.kamers.map((k) => [k.id, k.voorMetAirco]))).toEqual({ woonkamer: true, badkamer: null, zolder: null });
    // "Te koud" op Thuis en De zon verdelen sturen die twee niet mee: dan blijven ze staan.
    const tik = controleerComfort({ kamers: { woonkamer: { modi: { dag: { heat: 21, cool: 24 } } } } }, exampleSite);
    if (!tik.ok) throw new Error(tik.reden);
    expect(houdVanHuis(tik.comfort, c.comfort).kamers['woonkamer']).toMatchObject({ modi: { dag: { heat: 21 } }, voorMetAirco: true, extra });
    // Alle tijden weghalen kan wel: een lege lijst is een keuze.
    const leeg = controleerComfort({ kamers: { woonkamer: { modi: {}, extra: [] } } }, exampleSite);
    if (!leeg.ok) throw new Error(leeg.reden);
    expect(houdVanHuis(leeg.comfort, c.comfort).kamers['woonkamer']!.extra).toEqual([]);
  });

  it('geeft voorverwarmen een eigen temperatuur, alleen voor verwarmen (besluit 282)', () => {
    // Het dagdeel staat vóór de dag in het object: de dag mag het niet overschrijven.
    const c = controleerComfort({ kamers: { [zone.id]: { modi: { voorverwarmen: { heat: 19, cool: null }, dag: { heat: 20.5, cool: 23 } } } } }, exampleSite);
    if (!c.ok) throw new Error(c.reden);
    const checked = parseSiteConfig(withComfort(raw, c.comfort).raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems[0]));
    const z = checked.config.zones.find((x) => x.id === zone.id)!;
    expect(z.setpoints.voorverwarmen).toEqual({ heat: 19 });
    expect(z.setpoints.dag).toMatchObject({ heat: 20.5 });
    expect(comfortView(checked.config, c.comfort).kamers[0]!.modi.voorverwarmen).toEqual({ heat: 19, cool: null });
    // Koelen tijdens voorverwarmen bestaat niet.
    expect(controleerComfort({ kamers: { [zone.id]: { modi: { voorverwarmen: { heat: 19, cool: 24 } } } } }, exampleSite).ok).toBe(false);
  });

  it('zet bijspringen per kamer, los van het comfort van de kamer (besluit 283)', () => {
    const v = bijspringenView(exampleSite);
    const z = v.zones[0]!;
    expect(z.apparaten.length).toBeGreaterThan(0);
    expect(z).toMatchObject({ aan: true, naMin: 5, vanafC: 0.5 });
    const c = controleerBijspringen({ zone: z.zoneId, aan: true, naMin: 5, vanafC: 0.3 }, exampleSite);
    if (!c.ok) throw new Error(c.reden);
    const met = withComfort(raw, { versie: 1, kamers: {}, bijspringen: { [c.zone]: c.waarde } });
    const checked = parseSiteConfig(met.raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems[0]));
    expect(checked.config.zones.find((x) => x.id === z.zoneId)!.heatAssist).toEqual({ enabled: true, startDelayMinutes: 5, minShortfallC: 0.3 });
    expect(bijspringenView(checked.config).zones[0]).toMatchObject({ vanafC: 0.3 });
    // Het comfort van de kamer blijft zoals het bestand zegt.
    expect(comfortView(checked.config, null).kamers.find((k) => k.id === z.zoneId)!.uitApp).toBe(false);
    for (const fout of [
      { zone: 'kelder', aan: true, naMin: 5, vanafC: 0.3 },
      { zone: z.zoneId, aan: 'ja', naMin: 5, vanafC: 0.3 },
      { zone: z.zoneId, aan: true, naMin: 0, vanafC: 0.3 },
      { zone: z.zoneId, aan: true, naMin: 5, vanafC: 0.25 },
    ]) {
      expect(controleerBijspringen(fout, exampleSite).ok, JSON.stringify(fout)).toBe(false);
    }
  });

  it('gaat voor de helpers van het oude systeem, alleen voor de kamers uit de app (besluit 143)', () => {
    const helpers = { [zone.id]: { dag: { heat: 'input_number.oud' } }, ander: { dag: { heat: 'input_number.ander' } } };
    const metHelpers = { ...raw, migration: { ...((raw['migration'] as Record<string, unknown>) ?? {}), setpoints: helpers } };
    const c = controleerComfort({ kamers: { [zone.id]: { modi: { dag: { heat: 18, cool: 22.5 } } } } }, exampleSite);
    if (!c.ok) throw new Error(c.reden);
    const met = withComfort(metHelpers, c.comfort);
    expect((met.raw['migration'] as { setpoints: Record<string, unknown> }).setpoints).toEqual({ ander: helpers.ander });
    expect(met.toegevoegd).toContain('comfort uit de app gaat voor de helpers van het oude systeem');
    // Zonder comfort voor die kamer blijven de helpers.
    expect(withComfort(metHelpers, { versie: 1, kamers: {} }).raw['migration']).toEqual(metHelpers.migration);
  });

  describe('bewaren', () => {
    let dir: string | null = null;
    afterEach(async () => {
      if (dir) await rm(dir, { recursive: true, force: true });
      dir = null;
    });

    it('bewaart in een eigen bestand naast de dataset, en leest het terug', async () => {
      dir = await mkdtemp(join(tmpdir(), 'comfort-'));
      const store = new ComfortStore(dir);
      expect(await store.load()).toBeNull();
      const c: Comfort = { versie: 1, kamers: { [zone.id]: { modi: { dag: { heat: 19, cool: null } } } } };
      await store.save(c);
      expect(JSON.parse(await readFile(join(dir, COMFORT_FILE), 'utf-8'))).toEqual(c);
      expect(await new ComfortStore(dir).load()).toEqual(c);
    });
  });
});

/* Zon en net, en wanneer het aan- en uitgaat (besluit 133). */
describe('op zon, en wanneer het aan- en uitgaat', () => {
  const raw = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
  const opties = { knownStrategies: defaultStrategies().ids };

  it('neemt op zon als buffer van de zone, ook uit', () => {
    for (const [v, aan] of [[2, true], [0, false]] as const) {
      const c = controleerComfort({ kamers: { woonkamer: { modi: {}, opZonC: v } } }, exampleSite);
      expect(c.ok).toBe(true);
      if (!c.ok) return;
      const parsed = parseSiteConfig(withComfort(raw, c.comfort).raw, opties);
      expect(parsed.ok && parsed.config.zones.find((z) => z.id === 'woonkamer')?.buffering).toMatchObject({ enabled: aan, bandC: v });
    }
    expect(controleerComfort({ kamers: { woonkamer: { modi: {}, opZonC: 3 } } }, exampleSite).ok).toBe(false);
  });

  it('zegt per kamer wanneer het aan- en uitgaat, en wat er op zon kan', () => {
    const v = comfortView(exampleSite, null).kamers.find((k) => k.id === 'woonkamer')!;
    const z = exampleSite.zones.find((x) => x.id === 'woonkamer')!;
    expect(v.hysterese).toEqual({ aan: z.hysteresis.onDelta, uit: z.hysteresis.offDelta });
    expect(v.opZonC).toBe(z.buffering.enabled ? z.buffering.bandC : 0);
    // De woonkamer heeft een airco die op zon koelt en verwarmt, en een cv die niet koelt.
    expect(v.opZon).toEqual({ verwarmen: true, koelen: true });
    expect(v.koeltVanNet).toBe(false);
  });
});

/* Voorrang per richting (besluit 134). */
describe('voorrang bij koelen en bij verwarmen', () => {
  const raw = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
  const opties = { knownStrategies: defaultStrategies().ids };

  it('geeft per richting alleen de kamers die het kunnen, op volgorde', () => {
    const v = comfortView(exampleSite, null).voorrang;
    expect(v.koelen).toEqual(['woonkamer', 'zolder']);
    expect(v.verwarmen).toEqual(['woonkamer', 'badkamer', 'zolder']);
  });

  it('maakt van de plek in de lijst de voorrang', () => {
    const c = controleerComfort({ kamers: {}, voorrang: { koelen: ['zolder', 'woonkamer'], verwarmen: ['woonkamer', 'badkamer', 'zolder'] } }, exampleSite);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    const parsed = parseSiteConfig(withComfort(raw, c.comfort).raw, opties);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.config.zones.find((z) => z.id === 'zolder')?.priorityByAction).toEqual({ heat: 3, cool: 1 });
    expect(comfortView(parsed.config, c.comfort).voorrang.koelen).toEqual(['zolder', 'woonkamer']);
  });

  it('weigert een onbekende of dubbele kamer', () => {
    expect(controleerComfort({ kamers: {}, voorrang: { koelen: ['kelder'], verwarmen: [] } }, exampleSite).ok).toBe(false);
    expect(controleerComfort({ kamers: {}, voorrang: { koelen: ['zolder', 'zolder'], verwarmen: [] } }, exampleSite).ok).toBe(false);
  });
});

describe('op zon: kamers en apparaten in één volgorde (besluit 176)', () => {
  const opties = { knownStrategies: defaultStrategies().ids };

  it('zet eerst de kamers die op zon iets doen, dan de apparaten, zolang er niets gekozen is', () => {
    const v = comfortView(exampleSite, null);
    expect(v.voorrang.zon).toEqual([
      { soort: 'kamer', id: 'woonkamer' },
      { soort: 'kamer', id: 'zolder' },
      { soort: 'apparaat', id: 'droger' },
    ]);
    expect(v.apparatenOpZon).toEqual([{ id: 'droger', naam: 'Droger' }]);
  });

  it('bewaart de gekozen volgorde, en de regeling krijgt hem als sunOrder', () => {
    const zon = [{ soort: 'apparaat', id: 'droger' }, { soort: 'kamer', id: 'zolder' }, { soort: 'kamer', id: 'woonkamer' }];
    const c = controleerComfort({ kamers: {}, voorrang: { koelen: ['zolder', 'woonkamer'], verwarmen: ['woonkamer', 'zolder'], zon } }, exampleSite);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    const { raw: nieuw, toegevoegd } = withComfort(raw, c.comfort);
    expect(toegevoegd).toContain('de volgorde op zon');
    const parsed = parseSiteConfig(nieuw, opties);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.config.sunOrder).toEqual([{ kind: 'deferrable', id: 'droger' }, { kind: 'zone', id: 'zolder' }, { kind: 'zone', id: 'woonkamer' }]);
    expect(comfortView(parsed.config, c.comfort).voorrang.zon).toEqual(zon);
  });

  it('laat een kamer die er niet meer is uit de volgorde op zon, zodat de indeling toch overgaat (18-11)', () => {
    // Zoals bij Ricardo: de zithoek stond als eigen zone op zon, en ging weer met de woonkamer mee.
    const zon = [{ soort: 'kamer', id: 'zolder' }, { soort: 'kamer', id: 'beneden-zithoek' }];
    const { raw: nieuw } = withComfort(raw, { kamers: {}, voorrang: { koelen: [], verwarmen: [], zon } } as unknown as Parameters<typeof withComfort>[1]);
    const parsed = parseSiteConfig(nieuw, opties);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.config.sunOrder).toEqual([{ kind: 'zone', id: 'zolder' }]);
  });

  it('weigert een onbekend of dubbel apparaat', () => {
    const met = (zon: unknown) => controleerComfort({ kamers: {}, voorrang: { koelen: [], verwarmen: [], zon } }, exampleSite).ok;
    expect(met([{ soort: 'apparaat', id: 'wasmachine' }])).toBe(false);
    expect(met([{ soort: 'apparaat', id: 'droger' }, { soort: 'apparaat', id: 'droger' }])).toBe(false);
    expect(met([{ soort: 'lamp', id: 'droger' }])).toBe(false);
  });
});

/* Extra warm op vaste tijden (besluit 451). */
describe('extra warm op vaste tijden', () => {
  const raw = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
  const TZ = 'Europe/Amsterdam';
  const zone = (extraHeat: { fromMinute: number; toMinute: number; days: 'all' | 'weekdays' | 'weekend'; heat: number }[]) => ({ extraHeat, setpoints: { dag: { heat: 18, cool: 20 }, nacht: {}, voorverwarmen: { heat: 18 }, afwezig: { heat: 15 }, vakantie: { heat: 12 }, handmatig: {} } });
  const douche = { fromMinute: 420, toMinute: 510, days: 'weekdays' as const, heat: 19 };

  it('geldt in het tijdvak, op de goede dagen en in de tijd van het huis', () => {
    const z = zone([douche]);
    // Vrijdag 1 januari 2027, 07:00 in Amsterdam is 06:00 UTC.
    expect(doelenOp(z, 'dag', Date.parse('2027-01-01T06:00:00Z'), TZ)).toEqual({ heat: 19, cool: 20 });
    expect(doelenOp(z, 'dag', Date.parse('2027-01-01T05:59:00Z'), TZ).heat).toBe(18);
    expect(doelenOp(z, 'dag', Date.parse('2027-01-01T07:30:00Z'), TZ).heat).toBe(18);
    // In de zomer is het een uur eerder UTC, en op zaterdag niet.
    expect(doelenOp(z, 'dag', Date.parse('2027-07-01T05:00:00Z'), TZ).heat).toBe(19);
    expect(doelenOp(z, 'dag', Date.parse('2027-01-02T06:30:00Z'), TZ).heat).toBe(18);
  });

  it('geldt ook in de nacht, niet bij afwezig of vakantie, en maakt nooit kouder', () => {
    const nu = Date.parse('2027-01-01T06:30:00Z');
    expect(doelenOp(zone([douche]), 'nacht', nu, TZ)).toEqual({ heat: 19 });
    expect(doelenOp(zone([douche]), 'afwezig', nu, TZ)).toEqual({ heat: 15 });
    expect(doelenOp(zone([douche]), 'vakantie', nu, TZ)).toEqual({ heat: 12 });
    expect(doelenOp(zone([{ ...douche, heat: 16 }]), 'dag', nu, TZ).heat).toBe(18);
    // Een graad onder het koelen, en bij twee tijdvakken het warmste.
    expect(doelenOp(zone([douche, { ...douche, heat: 24 }]), 'dag', nu, TZ)).toEqual({ heat: 19, cool: 20 });
    expect(doelenOp(zone([douche, { ...douche, heat: 24 }]), 'nacht', nu, TZ)).toEqual({ heat: 24 });
  });

  it('gaat van de app door het schema naar de regeling en terug', () => {
    const extra = [{ van: 1200, tot: 1290, dagen: 'weekend', warmC: 21 }, { van: 420, tot: 510, dagen: 'elke', warmC: 20.5 }];
    const c = controleerComfort({ kamers: { badkamer: { modi: {}, extra } } }, exampleSite);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    const parsed = parseSiteConfig(withComfort(raw, c.comfort).raw, { knownStrategies: defaultStrategies().ids });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.config.zones.find((z) => z.id === 'badkamer')?.extraHeat).toEqual([{ fromMinute: 420, toMinute: 510, days: 'all', heat: 20.5 }, { fromMinute: 1200, toMinute: 1290, days: 'weekend', heat: 21 }]);
    expect(comfortView(parsed.config, c.comfort).kamers.find((k) => k.id === 'badkamer')?.extra).toEqual([extra[1], extra[0]]);
    expect(comfortView(parsed.config, c.comfort).kamers.find((k) => k.id === 'zolder')?.extra).toEqual([]);
  });

  it.each([
    [{ van: 1380, tot: 60, dagen: 'elke', warmC: 20 }, 'minstens 30 minuten'],
    [{ van: 420, tot: 435, dagen: 'elke', warmC: 20 }, 'minstens 30 minuten'],
    [{ van: 421, tot: 500, dagen: 'elke', warmC: 20 }, 'hele kwartieren'],
    [{ van: 420, tot: 510, dagen: 'maandag', warmC: 20 }, 'doordeweeks'],
    [{ van: 420, tot: 510, dagen: 'elke', warmC: 40 }, 'halve graden'],
  ])('weigert %j', (x, reden) => {
    const c = controleerComfort({ kamers: { badkamer: { modi: {}, extra: [x] } } }, exampleSite);
    expect(c.ok ? '' : c.reden).toContain(reden);
  });
});
