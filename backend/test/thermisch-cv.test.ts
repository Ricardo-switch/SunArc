/*
 * Het thermisch model met wat de apparaten zelf melden (17 december 2026): een
 * thermostaat die wacht verwarmt niet, een Nest die uit staat ook niet, een
 * radiatorknop alleen als de cv brandt (besluit 377), een radiator geeft na het
 * branden nog warmte af, en apparaten die samen draaien worden uit elkaar
 * gerekend. Een kamer die opeens hard zakt, telt niet mee (besluit 394).
 */
import { describe, expect, it } from 'vitest';

import { leerThermisch, openZonesIn, samenUitElkaar, type ThermischMoment, type OpenKamer } from '../src/web/thermisch.js';

const BUITEN = 5;
const K = 0.01;
/** Graden per uur in de kamer als de radiator op zijn warmst is. */
const CV = 1.5;
const AIRCO = 1;
const BAD = 4;
const CV_KENNIS = { ketel: ['nest'], knoppen: ['knop'] };

/**
 * Een kamer en een badkamer, per minuut. De radiator wordt warm en koelt af met
 * een kwartier vertraging. Elke nacht meldt de Nest dat hij verwarmt terwijl hij
 * uit staat, en zet de radiatorknop zijn klep open zonder dat de cv brandt.
 */
function logboek(dagen: number, opts: { raamOpen?: boolean } = {}): ThermischMoment[] {
  const uit: ThermischMoment[] = [];
  let T = 20;
  let Tbad = 19;
  let radiator = 0;
  const start = Date.UTC(2026, 10, 1);
  for (let m = 0; m < dagen * 24 * 60; m++) {
    const dag = Math.floor(m / 1440);
    const min = m % 1440;
    const tussen = (van: number, tot: number) => min >= van * 60 && min < tot * 60;
    const nestBrandt = tussen(7, 7.5) || tussen(18, 19);
    const nestUit = min >= 22 * 60 + 41 || min < 6 * 60;
    const airco = tussen(18, 19) || (dag % 2 === 0 && tussen(13, 13.5));
    const knopOpen = tussen(2, 3) || tussen(5, 5.5);
    const bad = tussen(5, 5.5);
    // Een raam dat even openstaat: de kamer zakt anderhalve graad in een kwartier, zonder dat er iets draait.
    const raam = opts.raamOpen === true && tussen(15, 15.25);
    uit.push({
      tMs: start + m * 60_000,
      zones: [
        { id: 'kamer', temperatureC: Math.round(T * 100) / 100 },
        { id: 'bad', temperatureC: Math.round(Tbad * 100) / 100 },
      ],
      observed: {
        nest: nestUit ? 'off' : 'heat@21',
        knop: 'heat@20',
        airco: airco ? 'heat@24' : 'off',
        badthermostaat: bad ? 'heat_cool@22' : 'heat_cool@10',
      },
      // De Nest blijft 's nachts "verwarmt" melden terwijl hij uit staat; de knop meldt zijn open klep.
      observedAction: { nest: nestBrandt || nestUit ? 'heating' : 'idle', knop: knopOpen ? 'heating' : 'idle' },
      outdoorC: BUITEN,
      solarW: 0,
    });
    radiator += ((nestBrandt ? 1 : 0) - radiator) / (nestBrandt ? 10 : 15);
    T += (-K * (T - BUITEN) + CV * radiator + (airco ? AIRCO : 0) - (raam ? 6 : 0)) / 60;
    Tbad += (-K * (Tbad - BUITEN) + (bad ? BAD : 0)) / 60;
  }
  return uit;
}

const ZONES = [
  {
    id: 'kamer',
    naam: 'Kamer',
    apparaten: [
      { id: 'nest', naam: 'Nest', verwarmen: true, koelen: false },
      { id: 'knop', naam: 'Radiatorknop', verwarmen: true, koelen: false },
      { id: 'airco', naam: 'Airco', verwarmen: true, koelen: true },
    ],
  },
  { id: 'bad', naam: 'Badkamer', apparaten: [{ id: 'badthermostaat', naam: 'Thermostaat badkamer', verwarmen: true, koelen: false }] },
];

describe('het thermisch model met wat de apparaten zelf melden', () => {
  const r = leerThermisch(logboek(30), ZONES, Date.UTC(2026, 11, 1), undefined, CV_KENNIS);
  const kamer = r.zones.find((z) => z.id === 'kamer')!;
  const bad = r.zones.find((z) => z.id === 'bad')!;
  const van = (z: typeof kamer, id: string, stand = 'verwarmt') => z.apparaten.find((a) => a.id === id && a.stand === stand)!;

  it('leert afkoelen ook in de nacht waarin de Nest uit staat maar "verwarmt" meldt', () => {
    expect(kamer.k).toBeGreaterThan(K * 0.85);
    expect(kamer.k).toBeLessThan(K * 1.15);
    expect(kamer.rustUren).toBeGreaterThan(30 * 5);
  });

  it('leert wat de cv doet als hij brandt, met de warmte van de radiator na het branden', () => {
    const nest = van(kamer, 'nest');
    expect(nest.perUur).toBeGreaterThan(CV * 0.75);
    expect(nest.perUur).toBeLessThan(CV * 1.1);
    // Alleen de kwartieren waarin hij echt brandde: anderhalf uur per dag, niet de nacht.
    expect(nest.kwartieren).toBe(30 * 6);
  });

  it('rekent de airco en de cv uit elkaar als ze samen draaien', () => {
    const airco = van(kamer, 'airco');
    expect(airco.perUur).toBeGreaterThan(AIRCO * 0.8);
    expect(airco.perUur).toBeLessThan(AIRCO * 1.2);
  });

  it('telt een radiatorknop met open klep niet als de cv niet brandt (besluit 377)', () => {
    expect(van(kamer, 'knop').kwartieren).toBe(0);
  });

  it('leert de badkamerthermostaat, ook als in een andere kamer een knop zijn klep open heeft', () => {
    const t = van(bad, 'badthermostaat');
    expect(t.perUur).toBeGreaterThan(BAD * 0.8);
    expect(t.perUur).toBeLessThan(BAD * 1.15);
    expect(t.kwartieren).toBe(30 * 2);
  });

  it('telt zonder kennis van de cv de knop wel, zoals het was', () => {
    const zonder = leerThermisch(logboek(30), ZONES, Date.UTC(2026, 11, 1));
    expect(zonder.zones.find((z) => z.id === 'kamer')!.apparaten.find((a) => a.id === 'knop')!.kwartieren).toBeGreaterThan(0);
  });
});

describe('een kamer die opeens hard zakt (besluit 394)', () => {
  it('telt een raam dat even openstond niet mee bij het afkoelen', () => {
    const r = leerThermisch(logboek(30, { raamOpen: true }), ZONES, Date.UTC(2026, 11, 1), undefined, CV_KENNIS);
    const kamer = r.zones.find((z) => z.id === 'kamer')!;
    expect(kamer.openKwartieren).toBeGreaterThanOrEqual(30 * 5);
    expect(kamer.k).toBeGreaterThan(K * 0.85);
    expect(kamer.k).toBeLessThan(K * 1.15);
    // In de badkamer stond niets open.
    expect(r.zones.find((z) => z.id === 'bad')!.openKwartieren).toBe(0);
  });

  it('ziet het zakken na het uitgaan van een apparaat niet als een open raam', () => {
    const r = leerThermisch(logboek(10), ZONES, Date.UTC(2026, 10, 11), undefined, CV_KENNIS);
    expect(r.zones.find((z) => z.id === 'kamer')!.openKwartieren).toBe(0);
  });
});

describe('apparaten die samen draaiden, uit elkaar', () => {
  it('rekent twee apparaten uit elkaar, en geeft geen getal aan een die nooit los te zien was', () => {
    const keren = [
      { rest: 2, uren: new Map([['a', 1]]) },
      { rest: 5, uren: new Map([['a', 1], ['b', 1]]) },
      { rest: 1, uren: new Map([['a', 0.5]]) },
    ];
    const uit = samenUitElkaar(keren);
    expect(uit.get('a')).toBeCloseTo(2, 5);
    expect(uit.get('b')).toBeCloseTo(3, 5);
    const vast = samenUitElkaar([
      { rest: 4, uren: new Map([['c', 1], ['d', 1]]) },
      { rest: 8, uren: new Map([['c', 2], ['d', 2]]) },
    ]);
    expect(vast.has('c')).toBe(false);
    expect(vast.has('d')).toBe(false);
  });
});

describe('open ramen en deuren per zone (besluit 394, 403)', () => {
  const voordeur = (open: boolean) => ({ soort: 'opening', sensor: true, opening: { open, bij: { naarBuiten: true } } });
  const kamer = (zoneId: string | null, apparaten: OpenKamer['apparaten'] = [], extra: Partial<OpenKamer> = {}): OpenKamer => ({ zoneId, meedoenMet: null, apparaten, ...extra });

  it('laat de open voordeur van een hal zonder regeling meetellen voor de zones op die etage', () => {
    const etages = [
      { ruimtes: [kamer(null, [voordeur(true)]), kamer('woonkamer'), kamer(null, [], { buiten: { soort: 'tuin' } })] },
      { ruimtes: [kamer('badkamer')] },
    ];
    expect(openZonesIn(etages)).toEqual(['woonkamer']);
    expect(openZonesIn([{ ruimtes: [kamer(null, [voordeur(false)]), kamer('woonkamer')] }])).toEqual([]);
  });

  it('telt een kamer met een eigen regeling of die meedoet alleen voor die zone', () => {
    const etages = [{ ruimtes: [kamer('keuken', [voordeur(true)]), kamer('woonkamer'), kamer(null, [voordeur(true)], { meedoenMet: { zoneId: 'zolder' } })] }];
    expect(openZonesIn(etages).sort()).toEqual(['keuken', 'zolder']);
  });

  it('telt een raam van een buitenruimte, zoals de garage, niet', () => {
    expect(openZonesIn([{ ruimtes: [kamer(null, [voordeur(true)], { buiten: { soort: 'garage' } }), kamer('woonkamer')] }])).toEqual([]);
  });
});

/*
 * De cv in het voorverwarmen (besluit 417): overdag houdt de Nest de kamer op
 * temperatuur en meldt hij urenlang dat hij verwarmt, terwijl de ketel maar af
 * en toe brandt. Samen uit elkaar gerekend lijkt de cv dan bijna niets te doen.
 * In de ochtend gaat de kamer echt omhoog: die ochtenden tellen apart.
 */
describe('de cv leren in het voorverwarmen', () => {
  function vasthouden(dagen: number): ThermischMoment[] {
    const uit: ThermischMoment[] = [];
    let T = 17;
    let radiator = 0;
    const start = Date.UTC(2026, 10, 1);
    for (let m = 0; m < dagen * 24 * 60; m++) {
      const min = m % 1440;
      const tussen = (van: number, tot: number) => min >= van * 60 && min < tot * 60;
      const ochtend = tussen(6, 7.5);
      const dag = tussen(9, 21);
      // Overdag brandt hij een op de tien minuten, maar meldt hij de hele tijd dat hij verwarmt.
      const brandt = ochtend || (dag && min % 10 === 0);
      uit.push({
        tMs: start + m * 60_000,
        zones: [{ id: 'kamer', temperatureC: Math.round(T * 100) / 100 }],
        observed: { nest: 'heat@20' },
        observedAction: { nest: ochtend || dag ? 'heating' : 'idle' },
        outdoorC: BUITEN,
        solarW: 0,
      });
      radiator += ((brandt ? 1 : 0) - radiator) / (brandt ? 10 : 15);
      T += (-K * (T - BUITEN) + CV * radiator) / 60;
    }
    return uit;
  }
  const zones = [{ id: 'kamer', naam: 'Kamer', apparaten: [{ id: 'nest', naam: 'Nest', verwarmen: true, koelen: false }] }];
  const nest = (r: ReturnType<typeof leerThermisch>) => r.zones[0]!.apparaten.find((a) => a.id === 'nest')!;

  it('leert uit de ochtenden wat de cv doet, ook als hij overdag vooral vasthoudt', () => {
    const zonder = nest(leerThermisch(vasthouden(20), zones, Date.UTC(2026, 11, 1), undefined, { ketel: ['nest'], knoppen: [] }));
    const met = nest(leerThermisch(vasthouden(20), zones, Date.UTC(2026, 11, 1), undefined, { ketel: ['nest'], knoppen: [] }, { van: 6, tot: 8 }));
    expect(zonder.perUur ?? 0).toBeLessThan(CV * 0.5);
    expect(met.perUur).toBeGreaterThan(CV * 0.75);
    expect(met.perUur).toBeLessThan(CV * 1.25);
    expect(met.zeker).toBeGreaterThanOrEqual(2);
  });

  it('telt de ochtenden pas apart als er genoeg zijn, en niet als de airco meedraaide', () => {
    const weinig = nest(leerThermisch(vasthouden(3), zones, Date.UTC(2026, 10, 4), undefined, { ketel: ['nest'], knoppen: [] }, { van: 6, tot: 8 }));
    expect(weinig.perUur ?? 0).toBeLessThan(CV * 0.5);
    const metAirco = vasthouden(20).map((m) => ({ ...m, observed: { ...m.observed, airco: 'heat@24' }, observedAction: { ...m.observedAction, airco: m.observedAction?.['nest'] === 'heating' ? 'heating' : 'idle' } }));
    const twee = [...zones[0]!.apparaten, { id: 'airco', naam: 'Airco', verwarmen: true, koelen: true }];
    const r = leerThermisch(metAirco, [{ ...zones[0]!, apparaten: twee }], Date.UTC(2026, 11, 1), undefined, { ketel: ['nest'], knoppen: [] }, { van: 6, tot: 8 });
    expect(nest(r).perUur ?? 0).toBeLessThan(CV * 0.75);
  });
});
