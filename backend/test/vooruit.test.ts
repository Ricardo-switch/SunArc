import { describe, expect, it } from 'vitest';
import { buitenUit, dagdeelOp, hoofdApparaat, vooruitKijken, zonUit } from '../src/web/vooruit.js';
import type { ThermischApparaat, ThermischRapport, ThermischZone } from '../src/web/thermisch.js';
import type { SiteConfig } from '../src/core/model.js';

/*
 * Vooruit kijken (besluit 405): wat SunArc per kamer zou doen tot morgen
 * 09:00, uit het thermisch model en de comfortstanden per dagdeel.
 */
const schedule = { preheatFromHour: 6, dayFromHour: 7, nightFromHour: 23, eveningExtensionLights: [] };
const apparaat = (id: string, stand: 'verwarmt' | 'koelt', perUur: number | null, kwartieren = 100): ThermischApparaat => ({ id, naam: id, stand, perUur, kwartieren, zeker: 3 });
const zone = (apparaten: ThermischApparaat[], over: Partial<ThermischZone> = {}): ThermischZone => ({
  id: 'woonkamer', naam: 'Woonkamer', k: 0.01, tauUur: 100, rustUren: 500, zonPerKw: 0.2, zonKwartieren: 200, zeker: { afkoelen: 4, zon: 3 }, apparaten, ...over,
});
const rapport = (zones: ThermischZone[]): ThermischRapport => ({ versie: 1, dag: '2026-12-17', sindsMs: 0, dagen: 46, zones, stand: 'werkt' });
const setpoints = { dag: { heat: 20 }, nacht: { heat: 16 }, voorverwarmen: { heat: 20.5 }, afwezig: { heat: 15 }, vakantie: { heat: 12 }, handmatig: {} };
const config = {
  timezone: 'UTC',
  schedule,
  zones: [{ id: 'woonkamer', name: 'Woonkamer', hysteresis: { onDelta: 0.1, offDelta: 0.3 }, setpoints }],
} as unknown as Pick<SiteConfig, 'timezone' | 'schedule' | 'zones'>;
// Woensdag 16 december, 17:00 UTC.
const NU = Date.UTC(2026, 11, 16, 17, 0);
const MORGEN9 = Date.UTC(2026, 11, 17, 9, 0);
const basis = { nuMs: NU, totMs: MORGEN9, config, temps: { woonkamer: 20.4 }, buitenC: () => 5, zonW: () => 0 };

describe('vooruit kijken (besluit 405)', () => {
  it('kiest het dagdeel zoals de regeling', () => {
    expect(dagdeelOp(3, schedule)).toBe('nacht');
    expect(dagdeelOp(6.5, schedule)).toBe('voorverwarmen');
    expect(dagdeelOp(12, schedule)).toBe('dag');
    expect(dagdeelOp(23, schedule)).toBe('nacht');
    expect(dagdeelOp(12, schedule, false)).toBe('afwezig');
  });

  it('verwarmt met de thermostaat van de ketel, nooit met een radiatorknop', () => {
    const lijst = [apparaat('knop', 'verwarmt', 0.7, 400), apparaat('nest', 'verwarmt', 0.3, 200), apparaat('airco', 'verwarmt', 0.8, 300)];
    expect(hoofdApparaat(lijst, 'verwarmt', { ketel: ['nest'], knoppen: ['knop'] })?.id).toBe('nest');
    // Zonder ketel: het apparaat dat het vaakst verwarmde, behalve de knop.
    expect(hoofdApparaat(lijst, 'verwarmt', { ketel: [], knoppen: ['knop'] })?.id).toBe('airco');
    // Niets geleerd: niets.
    expect(hoofdApparaat([apparaat('nest', 'verwarmt', null)], 'verwarmt', null)).toBeNull();
  });

  it('volgt het hoofdapparaat van de regeling, nooit een helper (besluit 417)', () => {
    const lijst = [apparaat('nest', 'verwarmt', null, 874), apparaat('airco', 'verwarmt', 0.72, 201), apparaat('airco', 'koelt', -0.21, 372)];
    const rollen = new Map([['nest', 'primary'], ['airco', 'assist']] as const);
    // De Nest is hoofdapparaat maar nog niet geleerd: geschat, niet de airco.
    expect(hoofdApparaat(lijst, 'verwarmt', null, rollen)).toEqual({ id: 'nest', naam: 'nest', perUur: 1, geschat: true });
    // Alleen een helper die koelt: geen hoofdapparaat om te koelen.
    expect(hoofdApparaat(lijst, 'koelt', null, rollen)).toBeNull();
    // Een airco als hoofdapparaat verwarmt gewoon, ook bij voorverwarmen.
    expect(hoofdApparaat(lijst, 'verwarmt', null, new Map([['airco', 'primary']] as const))?.id).toBe('airco');
    const actuators = [{ id: 'nest', role: 'primary' }, { id: 'airco', role: 'assist' }];
    const metRollen = { ...config, actuators } as unknown as typeof config;
    const uit = vooruitKijken({ ...basis, config: metRollen, thermisch: rapport([zone(lijst)]) });
    const z = uit.zones[0]!;
    expect(z.verwarmt).toMatchObject({ id: 'nest', geschat: true });
    expect(z.koelt).toBeNull();
    // Om 06:00 gaat de cv aan, niet de airco.
    expect(z.aan.some((x) => x.vanMs === Date.UTC(2026, 11, 17, 6) && x.soort === 'verwarmt')).toBe(true);
    // Met een plafond van Koelen van het net koelt de helper, maar pas boven dat plafond.
    const warm = { ...config, actuators, zones: [{ ...config.zones[0]!, comfortMaxC: 27, setpoints: { ...setpoints, dag: { heat: 20, cool: 22 } } }] } as unknown as typeof config;
    const zomer = vooruitKijken({ ...basis, config: warm, temps: { woonkamer: 24 }, buitenC: () => 30, thermisch: rapport([zone(lijst)]) }).zones[0]!;
    expect(zomer.koelt?.id).toBe('airco');
    // Een kamer met alleen een helper: die verwarmt overdag, nooit bij voorverwarmen of 's nachts.
    const alleenHelper = { ...config, actuators: [{ id: 'airco', role: 'assist' }] } as unknown as typeof config;
    const zolder = vooruitKijken({ ...basis, config: alleenHelper, temps: { woonkamer: 18 }, thermisch: rapport([zone([apparaat('airco', 'verwarmt', 0.7)])]) }).zones[0]!;
    expect(zolder.verwarmt).toMatchObject({ id: 'airco', helpt: true });
    const uurVan = (ms: number) => new Date(ms).getUTCHours();
    expect(zolder.aan.length).toBeGreaterThan(0);
    expect(zolder.aan.every((x) => uurVan(x.vanMs) >= 7 && uurVan(x.vanMs) < 23)).toBe(true);
    expect(zomer.aan.some((x) => x.soort === 'koelt' && x.vanMs < Date.UTC(2026, 11, 16, 18))).toBe(false);
  });

  it('rekent per kwartier tot morgen 09:00, met de cv aan als de kamer onder het doel zakt', () => {
    const uit = vooruitKijken({ ...basis, thermisch: rapport([zone([apparaat('nest', 'verwarmt', 1.5)])]), cv: { ketel: ['nest'], knoppen: [] } });
    expect(uit.vanMs).toBe(NU);
    expect(uit.totMs).toBe(MORGEN9);
    const z = uit.zones[0]!;
    expect(z.reeks).toHaveLength(16 * 4 + 1);
    expect(z.reeks[0]).toBe(20.4);
    expect(z.verwarmt?.id).toBe('nest');
    // Overdag zakt hij onder 20° - 0,1: de cv gaat aan en houdt hem rond het doel.
    const avond = z.aan.filter((a) => a.vanMs < Date.UTC(2026, 11, 16, 23));
    expect(avond.length).toBeGreaterThan(0);
    // 's Nachts (doel 16°) zakt hij niet zo ver: de cv blijft uit tot 06:00.
    expect(z.aan.some((a) => a.vanMs >= Date.UTC(2026, 11, 16, 23, 5) && a.vanMs < Date.UTC(2026, 11, 17, 6))).toBe(false);
    // Om 06:00 voorverwarmen: aan, en om 07:00 is het bijna 20,5°.
    expect(z.aan.some((a) => a.vanMs === Date.UTC(2026, 11, 17, 6))).toBe(true);
    const om = (ms: number) => z.reeks[(ms - uit.vanMs) / 900_000]!;
    expect(om(Date.UTC(2026, 11, 17, 6))).toBeLessThan(19);
    expect(om(Date.UTC(2026, 11, 17, 8))).toBeGreaterThan(19.9);
    // Zonder de cv was het om 08:00 kouder.
    expect(z.kaal[(Date.UTC(2026, 11, 17, 8) - uit.vanMs) / 900_000]!).toBeLessThan(om(Date.UTC(2026, 11, 17, 8)) - 1);
    // Het doel per kwartier volgt het dagdeel.
    expect(z.doel[0]).toBe(20);
    expect(z.doel[(Date.UTC(2026, 11, 17, 2) - uit.vanMs) / 900_000]).toBe(16);
  });

  it('volgt het weer en de zon', () => {
    const koud = vooruitKijken({ ...basis, thermisch: rapport([zone([])]) }).zones[0]!;
    const zon = vooruitKijken({ ...basis, zonW: (t) => (t < NU + 3_600_000 ? 3000 : 0), thermisch: rapport([zone([])]) }).zones[0]!;
    expect(koud.aan).toEqual([]);
    expect(koud.verwarmt).toBeNull();
    // Zonder apparaat: de lijn en zonder-apparaat zijn hetzelfde.
    expect(koud.kaal).toEqual(koud.reeks);
    expect(zon.reeks[4]!).toBeGreaterThan(koud.reeks[4]! + 0.5);
  });

  it('laat een kamer weg zonder temperatuur, zonder afkoelen of zonder buiten', () => {
    expect(vooruitKijken({ ...basis, temps: { woonkamer: null }, thermisch: rapport([zone([])]) }).zones).toEqual([]);
    expect(vooruitKijken({ ...basis, thermisch: rapport([zone([], { k: null })]) }).zones).toEqual([]);
    expect(vooruitKijken({ ...basis, buitenC: () => null, thermisch: rapport([zone([])]) }).zones).toEqual([]);
  });

  it('leest buiten en de zon uit het weer', () => {
    const b = buitenUit([{ tMs: 3_600_000, buitenC: 6 }, { tMs: 7_200_000, buitenC: 8 }, { tMs: 10_800_000, buitenC: null }], 4);
    expect(b(0)).toBe(4);
    expect(b(5_400_000)).toBe(7);
    expect(b(20_000_000)).toBe(8);
    expect(buitenUit([], 3)(0)).toBe(3);
    const z = zonUit([{ tMs: 0, verwachtW: 500 }]);
    expect(z(600_000)).toBe(500);
    expect(z(900_000)).toBe(0);
  });
});

describe('verwarmen zoals gewoonlijk (besluit 406)', () => {
  // Een cv met een eigen thermostaat: van 6 tot 9 en van 17 tot 22 uur meestal aan, met 0,8° per uur.
  const uren = Array.from({ length: 24 }, (_, h) => ((h >= 6 && h < 9) || (h >= 17 && h < 22) ? 0.8 : h === 16 ? 0.3 : 0));
  const verborgen = { perUur: 0.8, uren, kwartieren: 900 };

  it('laat een kamer met alleen een meter verwarmen in de uren waarin dat gewoonlijk zo is', () => {
    const hal = zone([], { id: 'kamer:hal', naam: 'Hal', kamer: true, verborgen });
    const uit = vooruitKijken({ ...basis, temps: { 'kamer:hal': 18 }, thermisch: rapport([hal]) });
    const z = uit.zones[0]!;
    expect(z.kamer).toBe(true);
    expect(z.verwarmt).toBeNull();
    // Geen doel: SunArc regelt hier niets.
    expect(z.doel.every((d) => d == null)).toBe(true);
    // Gewoonlijk van 17 tot 22 en van 6 tot 9; 16 uur telt niet (te weinig).
    expect(z.aan.every((a) => a.soort === 'gewoonlijk')).toBe(true);
    expect(z.aan.map((a) => [new Date(a.vanMs).getUTCHours(), new Date(a.totMs).getUTCHours()])).toEqual([
      [17, 22],
      [6, 9],
    ]);
    // Het verwarmen telt naar hoe vaak: om 22:00 warmer dan zonder.
    const om = (ms: number) => (ms - uit.vanMs) / 900_000;
    const tien = om(Date.UTC(2026, 11, 16, 22));
    expect(z.reeks[tien]!).toBeGreaterThan(z.kaal[tien]! + 2);
  });

  it('volgt het ritme niet als SunArc het apparaat kent dat verwarmt', () => {
    const uit = vooruitKijken({ ...basis, thermisch: rapport([zone([apparaat('nest', 'verwarmt', 1.5)], { verborgen })]), cv: { ketel: ['nest'], knoppen: [] } });
    expect(uit.zones[0]!.aan.some((a) => a.soort === 'gewoonlijk')).toBe(false);
  });

  it('volgt het ritme ook in een zone met regeling zonder bekend apparaat', () => {
    const uit = vooruitKijken({ ...basis, thermisch: rapport([zone([], { verborgen })]) });
    const z = uit.zones[0]!;
    expect(z.aan.some((a) => a.soort === 'gewoonlijk')).toBe(true);
    expect(z.doel[0]).toBe(20);
  });
});
