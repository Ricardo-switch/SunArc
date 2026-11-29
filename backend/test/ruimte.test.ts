/**
 * Wat een apparaat zonder stroommeter aan ruimte geeft (besluit 364).
 *
 * Een thermostaat die aanstaat, verwarmt niet altijd. Zonder meter telde hij
 * toch met zijn ingevulde vermogen mee, en zo zag de regeling zon die er niet
 * was. Deze tests gaan door de hele keten: van wat Home Assistant zegt tot het
 * besluit.
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { aircosW, buildSystemState } from '../src/adapters/homeassistant/mapping.js';
import { withVerbruik } from '../src/adapters/homeassistant/shadow.js';
import { EntityStore } from '../src/adapters/homeassistant/store.js';
import { ShadowActuators } from '../src/adapters/shadow-actuators.js';
import { decide } from '../src/core/decide.js';
import type { HeatStore, SiteConfig } from '../src/core/model.js';
import type { SystemState } from '../src/core/state.js';
import { unavailable, value } from '../src/core/state.js';
import { terugTeWinnenW, type Verbruik } from '../src/core/vermogen.js';
import { defaultStrategies } from '../src/index.js';
import type { DecisionView } from '../src/web/assistant-types.js';
import { residentFlows } from '../src/web/resident.js';
import { exampleSite } from './site.js';

// Een winterdag in de dagstand: 10:07 UTC is 11:07 in Amsterdam.
const NOW = Date.UTC(2026, 10, 18, 10, 7, 0);
const MINUUT = 60_000;

/** De badkamer mag op zon en heeft geen meter: 1.150 W is ingevuld. */
const huis: SiteConfig = {
  ...exampleSite,
  deferrables: [],
  actuators: exampleSite.actuators.map((a) => (a.id === 'badkamer' ? { ...a, onSurplus: true, power: { ...a.power, estimatedW: 1150 } } : a)),
};

const zonderMeter = (id: string): SiteConfig => ({
  ...huis,
  actuators: huis.actuators.map((a) => (a.id === id ? { ...a, power: { estimatedW: a.power.estimatedW } } : a)),
});

interface Huis {
  readonly net?: number;
  readonly zon?: string;
  readonly zonOp?: boolean;
  /** Wat de thermostaat van de badkamer zegt. */
  readonly badkamer?: { readonly stand?: string; readonly doel?: number; readonly meet?: number; readonly doet?: string };
  readonly zolder?: { readonly stand?: string; readonly doel?: number; readonly meet?: number; readonly doet?: string; readonly watt?: string };
  /** De temperatuur in de badkamer, als die van een andere meter komt. */
  readonly kamer?: number;
}

function entiteiten(h: Huis): HaEntityState[] {
  const stempel = new Date(NOW - 60 * MINUUT).toISOString();
  const e = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState => ({ entity_id, state, attributes, last_changed: stempel, last_updated: stempel });
  const klimaat = (k: { doel?: number; meet?: number; doet?: string }) => ({
    ...(k.doel == null ? {} : { temperature: k.doel }),
    ...(k.meet == null ? {} : { current_temperature: k.meet }),
    ...(k.doet == null ? {} : { hvac_action: k.doet }),
  });
  const bad = { stand: 'heat_cool', doel: 18, meet: 20.5, ...h.badkamer };
  const zolder = { stand: 'off', watt: '0', ...h.zolder };
  return [
    e('sensor.p1_meter_power', String(h.net ?? 144)),
    e('sensor.solaredge_i1_ac_power', h.zon ?? '178'),
    // Warm genoeg: de cv staat stil, en alleen zon kan een airco starten.
    e('sensor.beneden_temperatuur', '20.5'),
    e('sensor.badkamer_huidige_temperatuur', String(h.kamer ?? bad.meet)),
    e('sensor.hue_motion_sensor_zolder_temperatuur', '18.5'),
    e('climate.beneden', 'heat', { temperature: 20, current_temperature: 20.5, hvac_action: 'idle' }),
    e('climate.thermostaat_badkamer', bad.stand, klimaat(bad)),
    e('climate.air_conditioning_woonkamer', 'off', {}),
    e('climate.air_conditioning_zolder', zolder.stand, klimaat(zolder)),
    e('sensor.air_conditioning_woonkamer_energy_current', '0'),
    e('sensor.air_conditioning_zolder_energy_current', zolder.watt),
    e('person.ricardo_cornelissen', 'home'),
    e('sun.sun', h.zonOp === false ? 'below_horizon' : 'above_horizon'),
    e('input_select.verwarming_modus', 'automatisch'),
  ];
}

/** Wat Home Assistant zegt; met `schaduw` heeft SunArc al iets gestuurd, zoals in de schaduwmodus. */
function toestand(h: Huis, config: SiteConfig, schaduw: boolean): SystemState {
  const store = new EntityStore();
  store.replaceAll(entiteiten(h));
  const s = new ShadowActuators();
  // Een stand die niets verandert, zet de schaduw wel aan (besluit 49b).
  if (schaduw) s.apply([{ kind: 'setAction', actuatorId: 'ac-woonkamer', action: 'off' }], NOW - 180 * MINUUT);
  return buildSystemState(config, store, NOW, undefined, s);
}

const besluit = (h: Huis, config: SiteConfig = huis, schaduw = true) =>
  decide({ config, state: toestand(h, config, schaduw), strategies: defaultStrategies() });
const terug = (h: Huis, config: SiteConfig = huis, schaduw = true) => besluit(h, config, schaduw).explanation.budget.reclaimableW;

describe.each([true, false])('een thermostaat zonder meter die aanstaat (besluit 364), schaduw: %s', (schaduw) => {
  it('telt niet als hij zijn ingestelde temperatuur al meet', () => {
    expect(terug({}, huis, schaduw)).toBe(0);
    expect(terug({ badkamer: { doel: 19, meet: 19 } }, huis, schaduw)).toBe(0);
  });

  it('telt niet als hij zelf zegt dat hij niets doet, ook onder zijn stand', () => {
    expect(terug({ badkamer: { doel: 20, meet: 19, doet: 'idle' } }, huis, schaduw)).toBe(0);
  });

  it('telt wel als hij echt verwarmt', () => {
    expect(terug({ net: -300, zon: '1700', badkamer: { doel: 20, meet: 19 } }, huis, schaduw)).toBe(1150);
    // Zegt hij het zelf, dan gaat dat voor zijn thermometer.
    expect(terug({ net: -300, zon: '1700', badkamer: { doel: 19, meet: 20, doet: 'heating' } }, huis, schaduw)).toBe(1150);
  });

  it('laat geen airco starten op zon die er niet is', () => {
    // 144 W van het net en 178 W zon: het hele huis vraagt 322 W.
    const d = besluit({}, huis, schaduw);
    expect(d.explanation.budget.availableW).toBe(0);
    expect(d.accepted.filter((i) => i.strategyId === 'pv-surplus')).toEqual([]);
  });

  it('zet in het donker geen boiler aan op zon', () => {
    const boiler: HeatStore = {
      id: 'boiler',
      name: 'Boiler',
      kind: 'boiler',
      control: 'switch',
      actuator: { adapter: 'homeassistant', id: 'switch.boiler' },
      estimatedW: 600,
      minC: 10,
      sunC: 65,
      heatRateCPerHour: 8,
    };
    const config: SiteConfig = { ...huis, heatStores: [boiler] };
    const state: SystemState = {
      ...toestand({ net: 432, zon: '0', zonOp: false }, config, schaduw),
      heatStores: {
        boiler: { temperatureC: unavailable<number>('missing'), powerW: unavailable<number>('missing'), on: value(false, NOW), lastFullMs: NOW, legionellaAtMs: NOW } as NonNullable<SystemState['heatStores']>[string],
      },
    };
    const d = decide({ config, state, strategies: defaultStrategies() });
    expect(d.explanation.heatStores?.[0]).toMatchObject({ state: 'waiting', reason: 'surplus_insufficient' });
  });
});

describe('een airco regelt terug en stopt niet (besluit 359 en 364)', () => {
  it('telt zonder meter ook boven zijn stand', () => {
    expect(terug({ zon: '1500', net: 0, zolder: { stand: 'heat', doel: 20, meet: 22 } }, zonderMeter('ac-zolder'))).toBe(750);
  });

  it('telt zonder meter niet als hij zelf zegt dat hij stilstaat', () => {
    expect(terug({ zon: '1500', net: 0, zolder: { stand: 'heat', doel: 20, meet: 22, doet: 'idle' } }, zonderMeter('ac-zolder'))).toBe(0);
  });

  it('telt met een meter altijd wat de meter zegt', () => {
    expect(terug({ zolder: { stand: 'heat', doel: 20, meet: 22, doet: 'idle', watt: '445' } })).toBe(445);
  });
});

describe('het verbruik van het hele huis begrenst wat geen meter heeft (besluit 364)', () => {
  const v = (w: number, o: Partial<Verbruik> = {}): Verbruik => ({ w, geschat: true, regeltTerug: false, telt: true, ...o });

  it('telt een verwarming niet als hij niet voor de helft in het verbruik past', () => {
    expect(terugTeWinnenW([v(1150)], 432)).toBe(0);
    expect(terugTeWinnenW([v(1150)], 574)).toBe(0);
  });

  it('telt anders hooguit wat het huis vraagt, en nooit meer dan ingevuld is', () => {
    expect(terugTeWinnenW([v(1150)], 900)).toBe(900);
    expect(terugTeWinnenW([v(1150)], 2400)).toBe(1150);
    // Te hoog ingevuld: wat echt 1.500 W vraagt, telt nog mee.
    expect(terugTeWinnenW([v(2000)], 1600)).toBe(1600);
  });

  it('trekt eerst af wat wel gemeten is, ook als dat zelf niet telt', () => {
    expect(terugTeWinnenW([v(1150), v(956, { geschat: false })], 1500)).toBe(956);
    expect(terugTeWinnenW([v(1150), v(956, { geschat: false, telt: false })], 1500)).toBe(0);
    expect(terugTeWinnenW([v(1150), v(400, { geschat: false })], 1500)).toBe(1500);
  });

  it('laat een meting zoals ze is, ook als het huis even minder lijkt te vragen', () => {
    expect(terugTeWinnenW([v(956, { geschat: false })], 300)).toBe(956);
  });

  it('houdt een airco zonder meter in de telling als hij heeft teruggeregeld', () => {
    expect(terugTeWinnenW([v(900, { regeltTerug: true })], 300)).toBe(300);
  });

  it('telt wat comfort aanhoudt niet mee, en rekent zonder verbruik met wat ingevuld is', () => {
    expect(terugTeWinnenW([v(1150, { telt: false })], 3000)).toBe(0);
    expect(terugTeWinnenW([v(1150), v(900, { regeltTerug: true })], null)).toBe(2050);
  });

  it('geeft met schattingen nooit meer ruimte dan de zon en de tolerantie', () => {
    const stop = huis.power.stopImportW;
    for (const zon of [0, 178, 866, 2500]) {
      for (const net of [-2000, -489, 0, 144, 2394]) {
        for (const accu of [null, -1500, 0, 800]) {
          const basis = toestand({ net, zon: String(zon), badkamer: { doel: 22, meet: 19 } }, huis, true);
          const state = withVerbruik(basis, accu);
          const b = decide({ config: huis, state, strategies: defaultStrategies() }).explanation.budget;
          // Teruglevering is ruimte zonder schatting; daarboven alleen wat de zon kan geven.
          expect(b.availableW, JSON.stringify({ zon, net, accu })).toBeLessThanOrEqual(Math.max(-net, zon) + stop);
        }
      }
    }
  });
});

describe('wat het huis nu vraagt (besluit 364)', () => {
  const vraagt = (h: Huis, accuW: number | null = null): number | undefined => withVerbruik(toestand(h, huis, true), accuW).power.houseDrawW;

  it('is de zon plus het net', () => {
    expect(vraagt({ net: 144, zon: '178' })).toBe(322);
    expect(vraagt({ net: -489, zon: '871' })).toBe(382);
  });

  it('is zonder wat de thuisaccu laadt, en zonder wat hij levert', () => {
    expect(vraagt({ net: -500, zon: '3000' }, 1500)).toBe(1000);
    expect(vraagt({ net: 0, zon: '0', zonOp: false }, -1200)).toBe(0);
  });

  it('kent in het donker geen zon, ook als de omvormer niets geeft of blijft hangen', () => {
    expect(vraagt({ net: 432, zon: 'unavailable', zonOp: false })).toBe(432);
    expect(vraagt({ net: 432, zon: '800', zonOp: false })).toBe(432);
  });

  it('is overdag zonder zonmeting onbekend, en nooit onder nul', () => {
    expect(vraagt({ net: 144, zon: 'unavailable' })).toBeUndefined();
    expect(vraagt({ net: -900, zon: '300' })).toBe(0);
  });
});

describe('De airco\'s op het scherm (besluit 364)', () => {
  const watt = (h: Huis, config: SiteConfig = huis): number => {
    const store = new EntityStore();
    store.replaceAll(entiteiten(h));
    return aircosW(config, store);
  };

  it('is alleen wat de airco\'s meten, en niet de badkamer', () => {
    expect(watt({})).toBe(0);
    expect(watt({ badkamer: { doel: 22, meet: 19 }, zolder: { stand: 'heat', doel: 20, watt: '445' } })).toBe(445);
    // Een airco die uitstaat en 5 W vraagt: ook dat is gemeten.
    expect(watt({ zolder: { watt: '5' } })).toBe(5);
  });

  it('is zonder meter het ingevulde vermogen, alleen als hij draait', () => {
    const z = zonderMeter('ac-zolder');
    expect(watt({ zolder: { stand: 'heat', doel: 20 } }, z)).toBe(750);
    expect(watt({ zolder: { stand: 'heat', doel: 20, doet: 'idle' } }, z)).toBe(0);
    expect(watt({}, z)).toBe(0);
  });

  it('gebruikt niet de ruimte van het besluit', () => {
    const snap = { atMs: 0, explanation: { solarProductionW: 0, budget: { gridPowerW: 2300, reclaimableW: 1150, allocatedW: 0 } }, commands: [], accepted: [], rejected: [], observed: {}, aircoW: 10 } as unknown as DecisionView;
    expect(residentFlows(snap)).toMatchObject({ verbruikKw: 2.3, aircoKw: 0, huisKw: 2.3 });
    expect(residentFlows({ ...snap, aircoW: 1040 })).toMatchObject({ aircoKw: 1, huisKw: 1.3 });
  });
});
