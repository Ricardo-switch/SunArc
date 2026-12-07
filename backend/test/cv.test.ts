/**
 * Een radiatorknop verwarmt pas als de cv brandt, en zones in de kop (besluit 377).
 *
 * Op 7 december 2026 om 05:44 zei Thuis "De woonkamer wordt verwarmd" terwijl de
 * Nest uit stond: de radiatorknop in de keuken stond op 20° bij 19,3° en meldde
 * "verwarmt". Zonder brandende cv blijft zijn radiator koud.
 */
import { describe, expect, it } from 'vitest';
import type { Explanation } from '../src/core/decision.js';
import type { SiteConfig } from '../src/core/model.js';
import type { DecisionView } from '../src/web/assistant.js';
import { CV_UIT, besluitMetCv, cvBrandt, ketelThermostaten, metCv, type CvKennis } from '../src/web/cv.js';
import { buildHouse } from '../src/web/house.js';
import type { HouseReport } from '../src/web/house-types.js';
import { kopPlekken, type KopPlekken } from '../src/web/kop-plekken.js';
import { residentView } from '../src/web/resident.js';
import { registers, snapshot, states } from './house-fixture.js';
import { exampleSite } from './site.js';

const nest = exampleSite.actuators.find((a) => a.id === 'nest')!;
const knop = { ...nest, id: 'knop-keuken', name: 'Radiatorknop keuken', ref: { ...nest.ref, id: 'climate.radiatorknop_keuken' } };
const config: SiteConfig = {
  ...exampleSite,
  actuators: [...exampleSite.actuators, knop],
  zones: exampleSite.zones.map((z) => (z.id === 'woonkamer' ? { ...z, actuatorIds: [...z.actuatorIds, knop.id] } : z)),
};

// 05:44 in Amsterdam, wintertijd.
const AT = Date.parse('2026-12-07T04:44:00Z');

function explanation(over: Partial<Explanation> = {}): Explanation {
  return {
    mode: 'nacht',
    modeSource: 'schedule',
    occupied: true,
    budget: { availableW: 0, allocatedW: 0, surplusW: 0, reclaimableW: 0, gridPowerW: 1300 },
    failsafe: { active: false, unreliable: [] },
    perZone: [
      { zoneId: 'woonkamer', temperatureC: 19.3, humidityPct: 55, targetC: 16, demand: 'none', reason: 'zone_satisfied' },
      { zoneId: 'badkamer', temperatureC: 20, humidityPct: null, targetC: 16, demand: 'none', reason: 'zone_satisfied' },
      { zoneId: 'zolder', temperatureC: 16.6, humidityPct: null, targetC: 16, demand: 'none', reason: 'zone_satisfied' },
    ],
    outdoorTemperatureC: 5,
    solarProductionW: 0,
    ...over,
  };
}

function view(over: Partial<DecisionView> = {}): DecisionView {
  return {
    atMs: AT,
    explanation: explanation(),
    commands: [],
    accepted: [],
    rejected: [],
    observed: { nest: 'off', badkamer: 'heat@20', 'ac-woonkamer': 'off', 'ac-zolder': 'off', 'knop-keuken': 'heat@20' },
    ...over,
  };
}

const CV_UIT_NU: CvKennis = { ketel: ['nest'], brandt: false, knoppen: ['knop-keuken'] };

/** De keuken als zone van de woonkamer, met de knop erin; de Nest verwarmt de hele kamer. */
function plekken(over: Partial<KopPlekken> = {}): KopPlekken {
  return { zones: { woonkamer: [{ naam: 'Keuken', apparaten: ['knop-keuken'], tempC: 19.1 }] }, heleKamer: ['nest'], wachtOpCv: [], ketelKamer: 'Woonkamer', ...over };
}

describe('brandt de cv (besluit 377)', () => {
  it('kiest de thermostaten die de ketel aanzetten: geen knop, niets elektrisch, of wat de bewoner koos', () => {
    expect(ketelThermostaten(config, null, new Set(['knop-keuken']))).toEqual(['nest', 'badkamer']);
    const layout = { apparaten: { badkamer: { kamer: 'badkamer', zone: null, warmte: 'elektrisch' as const } }, kamers: [] };
    expect(ketelThermostaten(config, layout, new Set(['knop-keuken']))).toEqual(['nest']);
    const metKeuze = { ...config, cvHelp: { ...(config.cvHelp ?? { helperIds: [], minRestMinutes: 20, minShortfallC: 0.5, minRunMinutes: 30, gasEurPerM3: null, electricityEurPerKwh: null }), boilerIds: ['badkamer'] } } as SiteConfig;
    expect(ketelThermostaten(metKeuze, null, new Set())).toEqual(['badkamer']);
  });

  it('weet het alleen als een thermostaat zegt wat hij doet', () => {
    const doet = (m: Record<string, string>) => (id: string) => m[id];
    expect(cvBrandt(['nest'], doet({ nest: 'idle' }))).toBe(false);
    expect(cvBrandt(['nest'], doet({ nest: 'heating' }))).toBe(true);
    expect(cvBrandt(['nest', 'badkamer'], doet({ badkamer: 'idle', nest: 'heating' }))).toBe(true);
    expect(cvBrandt(['nest'], doet({}))).toBeNull();
  });

  it('een knop met open klep verwarmt niet zolang de cv niet brandt', () => {
    const doet = { nest: 'off', 'knop-keuken': 'heating' };
    expect(metCv(doet, CV_UIT_NU)).toEqual({ nest: 'off', 'knop-keuken': CV_UIT });
    expect(metCv(doet, { ...CV_UIT_NU, brandt: true })).toBe(doet);
    expect(metCv(doet, { ...CV_UIT_NU, brandt: null })).toBe(doet);
  });
});

describe('het huis zegt wat een knop echt doet (besluit 377)', () => {
  const area = registers.areas.find((x) => x.name === 'Badkamer')!.area_id;
  const metKnop = {
    ...registers,
    devices: [...registers.devices, { id: 'd-trv', area_id: area, name: 'Radiator badkamer', name_by_user: null, manufacturer: 'SONOFF', model: 'TRVZB' }],
    entities: [...registers.entities, { entity_id: 'climate.radiator_badkamer', device_id: 'd-trv', platform: 'zha' }],
  };
  const huisMet = (nestDoet: string, lang: 'nl' | 'en' = 'nl'): HouseReport => {
    const basis = states.get('cover.screen')!;
    const metStand = new Map(states);
    metStand.set('climate.radiator_badkamer', { ...basis, entity_id: 'climate.radiator_badkamer', state: 'heat', attributes: { friendly_name: 'Radiator badkamer', hvac_modes: ['off', 'heat'], temperature: 20.5, hvac_action: 'heating' } });
    const nestId = exampleSite.actuators.find((a) => a.id === 'nest')!.ref.id;
    const was = metStand.get(nestId) ?? { ...basis, entity_id: nestId, state: 'heat', attributes: {} };
    metStand.set(nestId, { ...was, attributes: { ...was.attributes, hvac_modes: ['off', 'heat'], hvac_action: nestDoet } });
    return buildHouse(exampleSite, metKnop, metStand, snapshot, null, undefined, undefined, null, undefined, lang);
  };
  const apparaat = (h: HouseReport, id: string) => h.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten).find((a) => a.id === id)!;

  it('klep open, de cv brandt niet: geen verwarmen, ook niet in de tekening', () => {
    const k = apparaat(huisMet('idle'), 'climate.radiator_badkamer');
    expect([k.stand, k.standCode, k.klimaat?.actieCode, k.aan]).toEqual(['klep open, de cv brandt niet, doel 20,5°', 'cv-uit', 'cv-uit', false]);
    expect(apparaat(huisMet('idle', 'en'), 'climate.radiator_badkamer').stand).toBe('valve open, the boiler is not firing, target 20.5°');
    expect(huisMet('idle').cv).toEqual({ ketel: ['nest'], brandt: false, knoppen: ['climate.radiator_badkamer'] });
  });

  it('brandt de cv, dan verwarmt de knop gewoon', () => {
    const k = apparaat(huisMet('heating'), 'climate.radiator_badkamer');
    expect([k.standCode, k.klimaat?.actieCode]).toEqual(['verwarmt', 'verwarmt']);
  });
});

describe('Thuis met een knop en zones (besluit 377)', () => {
  it('zegt niet meer "wordt verwarmd" als alleen een knop open staat zonder cv', () => {
    const v = view({ observedAction: { nest: 'off', 'knop-keuken': 'heating' } });
    // Zoals het was: de knop telde als verwarmen.
    expect(residentView(config, v).kop.titel).toBe('De woonkamer wordt verwarmd');
    const kop = residentView(config, besluitMetCv(v, CV_UIT_NU), 'nl', true, null, null, plekken({ wachtOpCv: [{ plek: 'Keuken', hand: false, tempC: 19.1, doelC: 20 }] })).kop;
    expect(kop.titel).not.toMatch(/verwarmd/);
    expect(kop.zin).toContain('In de keuken staat de radiatorknop open, maar de cv brandt niet.');
  });

  it('noemt de zone in de kop en de zin als die ook verwarmd wordt', () => {
    const v = view({
      explanation: explanation({ mode: 'dag', perZone: [{ zoneId: 'woonkamer', temperatureC: 19.6, humidityPct: 55, targetC: 20.5, demand: 'heat', reason: 'zone_below_setpoint' }, ...explanation().perZone.slice(1)] }),
      observed: { ...view().observed, nest: 'heat@20.5' },
      observedAction: { nest: 'heating', 'knop-keuken': 'heating' },
    });
    const kop = residentView(config, v, 'nl', true, null, null, plekken({ zones: { woonkamer: [{ naam: 'Keuken', apparaten: ['knop-keuken'], tempC: 19.4 }] } })).kop;
    expect(kop.titel).toBe('De woonkamer en de keuken worden verwarmd');
    expect(kop.zin).toBe('Woonkamer 19,6°, het doel is 20,5°. Keuken 19,4°, de radiatorknop staat op 20°.');
    // Alleen de Nest: dan de kamer, zoals het was.
    const alleenNest = residentView(config, { ...v, observedAction: { nest: 'heating', 'knop-keuken': 'idle' } }, 'nl', true, null, null, plekken()).kop;
    expect(alleenNest.titel).toBe('De woonkamer wordt verwarmd');
    expect(residentView(config, v, 'en', true, null, null, plekken()).kop.titel).toBe('The Woonkamer and the Keuken are being heated');
  });

  it('zegt de open klep ook onder de kop als kamers kouder zijn dan je wilt', () => {
    const koud = (zoneId: string, temperatureC: number) => ({ zoneId, temperatureC, humidityPct: null, targetC: 20, demand: 'heat' as const, reason: 'zone_below_setpoint' as const });
    const v = view({ explanation: explanation({ mode: 'dag', perZone: [koud('woonkamer', 19.2), koud('badkamer', 18.5), explanation().perZone[2]!] }), accepted: (['woonkamer:nest', 'badkamer:badkamer'] as const).map((x) => ({ strategyId: 'comfort', zoneId: x.split(':')[0]!, actuatorId: x.split(':')[1]!, action: 'heat' as const, setpointC: 20, priority: 1, budgetW: 0, reason: 'zone_below_setpoint' as const })), observedAction: { nest: 'idle', badkamer: 'idle', 'knop-keuken': 'heating' } });
    const kop = residentView(config, besluitMetCv(v, CV_UIT_NU), 'nl', true, null, null, plekken({ wachtOpCv: [{ plek: 'Keuken', hand: false, tempC: 17.5, doelC: 20 }] })).kop;
    expect(kop.zin).toMatch(/kouder dan je wilt\. In de keuken staat de radiatorknop open, maar de cv brandt niet\.$/);
  });

  it('een knop die je met de hand hoger zette, wacht op de cv', () => {
    const kop = residentView(config, besluitMetCv(view(), CV_UIT_NU), 'nl', true, null, null, plekken({ wachtOpCv: [{ plek: 'Slaapkamer', hand: true, tempC: 18.2, doelC: 21 }] })).kop;
    expect(kop.titel).toBe('De slaapkamer wacht op de cv');
    expect(kop.zin).toBe('Radiatorknop op 21°, het is er 18,2°. In de woonkamer vraagt de thermostaat geen warmte, dus de cv brandt niet.');
  });

  it('het blad zet een zone als eigen regel onder haar kamer', () => {
    const v = besluitMetCv(view({ observedAction: { nest: 'off', 'knop-keuken': 'heating' } }), CV_UIT_NU);
    const d = residentView(config, v, 'nl', true, null, null, plekken()).doet!;
    const i = d.kamers.findIndex((k) => k.naam === 'Woonkamer');
    expect(d.kamers[i]!.echt).not.toContain('Radiatorknop');
    expect(d.kamers[i + 1]).toEqual({ zoneId: 'woonkamer:Keuken', naam: 'Keuken', temperatureC: 19.1, echt: 'Radiatorknop keuken staat op 20°, klep open, de cv brandt niet', zou: 'Met de kamer', gelijk: null, deelVan: 'Woonkamer' });
    expect(d.zin).toBe('Zou nu hetzelfde doen');
  });
});

describe('de zones uit het huis (besluit 377)', () => {
  it('neemt de zones zonder eigen regeling, zonder de thermostaat van de ketel, en de knoppen die wachten', () => {
    const app = (id: string, zone: string | null, extra: Record<string, unknown> = {}) => ({ id, actuatorId: id.startsWith('climate.') ? id : id, zone, soort: 'klimaat', ...extra });
    const huis = {
      cv: CV_UIT_NU,
      etages: [
        {
          ruimtes: [
            {
              naam: 'Woonkamer',
              zoneId: 'woonkamer',
              zones: [{ id: 'zithoek', naam: 'Zithoek' }, { id: 'keuken', naam: 'Keuken' }],
              apparaten: [
                app('nest', 'keuken', { klimaat: { actieCode: 'uit', doelC: null } }),
                app('knop-keuken', 'keuken', { radiatorknop: { koppeling: 'zigbee2mqtt', klepPct: null }, meting: { temperatuurC: 19.1 }, klimaat: { actieCode: 'cv-uit', doelC: 20 } }),
                app('ac-woonkamer', 'zithoek', { klimaat: { actieCode: null, doelC: null } }),
              ],
            },
            {
              naam: 'Slaapkamer',
              zoneId: null,
              zones: [],
              apparaten: [{ id: 'climate.knop_slaapkamer', actuatorId: null, zone: null, soort: 'klimaat', meting: { temperatuurC: 18.2 }, klimaat: { actieCode: 'cv-uit', doelC: 21 } }],
            },
          ],
        },
      ],
    } as unknown as HouseReport;
    expect(kopPlekken(huis, new Set(['climate.knop_slaapkamer']))).toEqual({
      zones: { woonkamer: [{ naam: 'Zithoek', apparaten: ['ac-woonkamer'], tempC: null }, { naam: 'Keuken', apparaten: ['knop-keuken'], tempC: 19.1 }] },
      heleKamer: ['nest'],
      wachtOpCv: [
        { plek: 'Keuken', hand: false, tempC: 19.1, doelC: 20 },
        { plek: 'Slaapkamer', hand: true, tempC: 18.2, doelC: 21 },
      ],
      ketelKamer: 'Woonkamer',
    });
  });
});
