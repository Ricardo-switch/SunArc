/**
 * De zon en je aansluiting (besluit 103): herkennen, bewaren, en wat de regeling
 * ervan overneemt.
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { afterEach, describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../src/adapters/homeassistant/discovery.js';
import {
  ConnectionStore,
  SensorPace,
  connectionView,
  findAppliances,
  herstelMachines,
  findPhases,
  solarBrand,
  validateConnection,
  withConnection,
  type ConnectionAnswers,
} from '../src/web/aansluiting.js';
import { parseSiteConfig } from '../src/config/schema.js';
import { defaultStrategies } from '../src/index.js';

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0)) await fn();
});

function st(entity_id: string, state: string, attributes: Record<string, unknown> = {}): HaEntityState {
  return { entity_id, state, attributes, last_changed: '', last_updated: '' };
}

const P1 = [
  st('sensor.p1_meter_current_phase_1', '3.2', { device_class: 'current', unit_of_measurement: 'A' }),
  st('sensor.p1_meter_voltage_phase_1', '231', { device_class: 'voltage', unit_of_measurement: 'V' }),
  st('sensor.p1_meter_voltage_sags_detected_phase_1', '0', {}),
  st('sensor.p1_meter_power_phase_1', '700', { device_class: 'power', unit_of_measurement: 'W' }),
];

const DRYER = 'bosch_wtx87mwin_68a40e64ae22';
const entities: HaRegistryEntity[] = [
  { entity_id: `binary_sensor.${DRYER}_bsh_common_status_remotecontrolstartallowed`, device_id: 'dev-droger' },
  { entity_id: `sensor.${DRYER}_bsh_common_status_operationstate`, device_id: 'dev-droger' },
  { entity_id: `sensor.${DRYER}_bsh_common_option_estimatedtotalprogramtime`, device_id: 'dev-droger' },
  { entity_id: `sensor.${DRYER}_laundrycare_common_option_processphase`, device_id: 'dev-droger' },
  { entity_id: 'binary_sensor.vaatwasser_remote_start', device_id: 'dev-vaat' },
  { entity_id: 'binary_sensor.uitgezet_remote_start', device_id: 'dev-uit', disabled_by: 'user' },
];
const devices: HaDevice[] = [
  { id: 'dev-droger', area_id: null, name: 'WTX87MWIN' },
  { id: 'dev-vaat', area_id: null, name: 'Dishwasher', name_by_user: 'Vaatwasser keuken' },
];
const states = new Map(
  [
    st(`binary_sensor.${DRYER}_bsh_common_status_remotecontrolstartallowed`, 'off'),
    st(`sensor.${DRYER}_bsh_common_status_operationstate`, 'Ready'),
    st(`sensor.${DRYER}_bsh_common_option_estimatedtotalprogramtime`, '2:48'),
    st(`sensor.${DRYER}_laundrycare_common_option_processphase`, 'none'),
    st('binary_sensor.vaatwasser_remote_start', 'on'),
  ].map((s) => [s.entity_id, s]),
);

describe('herkennen in Home Assistant', () => {
  it('vindt de stroom en spanning per fase van de P1-meter, en niet de dalen of het vermogen', () => {
    expect(findPhases(P1)).toEqual([{ id: 'L1', current: 'sensor.p1_meter_current_phase_1', voltage: 'sensor.p1_meter_voltage_phase_1' }]);
  });

  it('kiest geen fase als twee meters even goed passen', () => {
    const twee = [
      st('sensor.groep_a_current_l1', '1', { unit_of_measurement: 'A' }),
      st('sensor.groep_b_current_l1', '1', { unit_of_measurement: 'A' }),
    ];
    expect(findPhases(twee)).toEqual([]);
    // Met een meter van het net erbij wint die.
    expect(findPhases([...twee, st('sensor.dsmr_current_l1', '2', { unit_of_measurement: 'A' })]).map((f) => f.current)).toEqual(['sensor.dsmr_current_l1']);
  });

  it('vindt drie fasen als de meter ze heeft', () => {
    const drie = [1, 2, 3].map((n) => st(`sensor.p1_meter_current_phase_${n}`, '1', { device_class: 'current' }));
    expect(findPhases(drie).map((f) => f.id)).toEqual(['L1', 'L2', 'L3']);
  });

  it('vindt de droger van Home Connect met zijn status en duur, en een vaatwasser bij zijn eigen naam', () => {
    const found = findAppliances(states, entities, devices);
    expect(found).toEqual([
      {
        id: 'droger',
        naam: 'Droger',
        soort: 'droger',
        remoteStart: `binary_sensor.${DRYER}_bsh_common_status_remotecontrolstartallowed`,
        operationState: `sensor.${DRYER}_bsh_common_status_operationstate`,
        programDuration: `sensor.${DRYER}_bsh_common_option_estimatedtotalprogramtime`,
        estimatedW: 700,
      },
      {
        id: 'vaatwasser',
        naam: 'Vaatwasser keuken',
        soort: 'vaatwasser',
        remoteStart: 'binary_sensor.vaatwasser_remote_start',
        estimatedW: 1800,
      },
    ]);
  });

  it('vindt ook LG ThinQ, SmartThings en Miele, met hun eigen namen (besluit 178)', () => {
    const merk = (dev: string, naam: string, ids: [string, string][]) => ({
      entities: ids.map(([id]) => ({ entity_id: id, device_id: dev })),
      states: ids.map(([id, s]) => st(id, s)),
      device: { id: dev, area_id: null, name: naam } as HaDevice,
    });
    const lg = merk('dev-lg', 'LG Washer', [['binary_sensor.wasmachine_remote_control_enabled', 'on'], ['sensor.wasmachine_current_status', 'initial'], ['sensor.wasmachine_remaining_time', '0'], ['sensor.wasmachine_total_time', '0']]);
    const sam = merk('dev-sam', 'Samsung Dryer', [['binary_sensor.droger_remote_control', 'on'], ['sensor.droger_dryer_machine_state', 'stop'], ['sensor.droger_completion_time', '2026-10-21T18:00:00Z']]);
    const miele = merk('dev-miele', 'Miele vaatwasser', [['binary_sensor.vaatwasser_mobile_start', 'on'], ['sensor.vaatwasser_door_status', 'closed'], ['sensor.vaatwasser_status', 'programmed'], ['sensor.vaatwasser_remaining_time', '120']]);
    const alle = [lg, sam, miele];
    const gevonden = findAppliances(new Map(alle.flatMap((m) => m.states).map((s) => [s.entity_id, s])), alle.flatMap((m) => m.entities), alle.map((m) => m.device));
    expect(gevonden.map((a) => [a.soort, a.remoteStart, a.operationState, a.remainingTime])).toEqual([
      ['wasmachine', 'binary_sensor.wasmachine_remote_control_enabled', 'sensor.wasmachine_current_status', 'sensor.wasmachine_remaining_time'],
      ['droger', 'binary_sensor.droger_remote_control', 'sensor.droger_dryer_machine_state', 'sensor.droger_completion_time'],
      // De deur telt niet als status.
      ['vaatwasser', 'binary_sensor.vaatwasser_mobile_start', 'sensor.vaatwasser_status', 'sensor.vaatwasser_remaining_time'],
    ]);
  });
});

describe('witgoed in een andere taal dan het Engels', () => {
  type Regel = readonly [id: string, sleutel: string | null, uniek?: string | undefined, extra?: Partial<HaRegistryEntity>];
  const apparaat = (id: string, platform: string, device: Partial<HaDevice>, regels: readonly Regel[]) => ({
    device: { id, area_id: null, ...device } as HaDevice,
    entities: regels.map(([entity_id, translation_key, unique_id, extra]): HaRegistryEntity => ({ entity_id, device_id: id, platform, translation_key, unique_id: unique_id ?? null, ...extra })),
  });
  type Apparaat = ReturnType<typeof apparaat>;
  // Niet verbonden is nog steeds een apparaat: Home Assistant houdt de entiteit, zonder stand.
  const zoek = (lijst: readonly Apparaat[], stand = 'unavailable') => {
    const entities = lijst.flatMap((x) => x.entities);
    return findAppliances(new Map(entities.filter((e) => !e.disabled_by).map((e) => [e.entity_id, st(e.entity_id, stand)])), entities, lijst.map((x) => x.device));
  };
  const droger = apparaat('d-droger', 'home_connect', { name: 'Droger', name_by_user: 'Wasdroger', model: 'WTXH8M90NL' }, [
    ['binary_sensor.bijkeuken_wasdroger_afstandsbediening', 'remote_control'],
    ['binary_sensor.bijkeuken_wasdroger_start_op_afstand', 'remote_start'],
    ['sensor.bijkeuken_wasdroger_deur', 'door'],
    ['sensor.bijkeuken_wasdroger_status', 'operation_state'],
    ['sensor.wasdroger_programma_eindtijd', 'program_finish_time'],
    ['sensor.wasdroger_programma_voortgang', 'program_progress'],
    ['switch.bijkeuken_wasdroger_kinderslot', 'child_lock'],
  ]);
  const wasmachine = apparaat('d-was', 'home_connect', { name: 'Wasmachine', model: 'WAU28PH7NL' }, [
    ['binary_sensor.bijkeuken_wasmachine_start_op_afstand', 'remote_start'],
    ['sensor.bijkeuken_wasmachine_status', 'operation_state'],
  ]);
  const koffie = apparaat('d-koffie', 'home_connect', { name: 'Espresso Volautomaat', model: 'TP715R01' }, [
    ['binary_sensor.keuken_espresso_volautomaat_start_op_afstand', 'remote_start'],
    ['sensor.keuken_espresso_volautomaat_status', 'operation_state'],
  ]);

  it('vindt de droger en wasmachine van de Nederlandse Home Connect, ook zonder verbinding, en de koffiemachine niet', () => {
    expect(zoek([koffie, droger, wasmachine])).toEqual([
      {
        id: 'droger',
        naam: 'Wasdroger',
        soort: 'droger',
        remoteStart: 'binary_sensor.bijkeuken_wasdroger_start_op_afstand',
        operationState: 'sensor.bijkeuken_wasdroger_status',
        remainingTime: 'sensor.wasdroger_programma_eindtijd',
        programProgress: 'sensor.wasdroger_programma_voortgang',
        estimatedW: 700,
      },
      { id: 'wasmachine', naam: 'Wasmachine', soort: 'wasmachine', remoteStart: 'binary_sensor.bijkeuken_wasmachine_start_op_afstand', operationState: 'sensor.bijkeuken_wasmachine_status', estimatedW: 2000 },
    ]);
  });

  it('kijkt naar de vaste sleutels als de namen niets zeggen, bij elke koppeling', () => {
    const alle = [
      // Duits, hernoemd en zonder model: de unique_id zegt wat het is.
      apparaat('a', 'home_connect', { name: 'Geschirrspüler' }, [['binary_sensor.kueche_fernstart', 'remote_start', 'X-BSH.Common.Status.RemoteControlStartAllowed'], ['sensor.kueche_zustand', 'operation_state'], ['sensor.kueche_klarspueler', null, 'X-Dishcare.Dishwasher.Event.RinseAidNearlyEmpty', { disabled_by: 'integration' }]]),
      // Home Connect Alt, door de bewoner hernoemd.
      apparaat('b', 'home_connect_alt', { name: 'Trockner', model: 'WTX87M90NL' }, [['binary_sensor.mag_starten', null, 'y_bsh_common_status_remotecontrolstartallowed']]),
      apparaat('c', 'smartthings', { name: 'Wasch' }, [['binary_sensor.wm_fernsteuerung', 'remote_control'], ['sensor.wm_zustand', 'washer_machine_state'], ['sensor.wm_fertig', 'completion_time']]),
      apparaat('d', 'miele', { name: 'Miele vaatwasser' }, [['binary_sensor.keuken_mobiel_starten', 'mobile_start'], ['sensor.keuken_deurstand', 'door'], ['sensor.keuken_toestand', 'status']]),
      apparaat('e', 'lg_thinq', { name: 'LG droger' }, [['binary_sensor.zolder_afstandsbediening', 'remote_control_enabled']]),
    ];
    expect(zoek(alle, 'on').map((x) => [x.id, x.remoteStart, x.operationState, x.remainingTime])).toEqual([
      ['vaatwasser', 'binary_sensor.kueche_fernstart', 'sensor.kueche_zustand', undefined],
      ['droger', 'binary_sensor.mag_starten', undefined, undefined],
      ['wasmachine', 'binary_sensor.wm_fernsteuerung', 'sensor.wm_zustand', 'sensor.wm_fertig'],
      ['vaatwasser-2', 'binary_sensor.keuken_mobiel_starten', 'sensor.keuken_toestand', undefined],
      ['droger-2', 'binary_sensor.zolder_afstandsbediening', undefined, undefined],
    ]);
  });

  it('vindt Samsung via LocalThings in elke taal: Smart Control is het starten op afstand (besluit 412)', () => {
    // LocalThings noemt de sensor "Smart Control", ook in het Nederlands; de sleutels zijn overal gelijk.
    const was = apparaat('lt-was', 'localthings', { name: 'Samsung', model: 'WW90T554DAW' }, [
      ['binary_sensor.samsung_smart_control', 'remote_control', 'localthings_abc_remote_control'],
      ['sensor.samsung_machinestatus', 'machine_state'],
      ['sensor.samsung_resterende_tijd', 'completion_minutes'],
      ['sensor.samsung_geschatte_eindtijd', 'finish_time'],
      ['select.samsung_programma', 'washer_cycle'],
    ]);
    const droog = apparaat('lt-droog', 'localthings', { name: 'Samsung' }, [
      ['binary_sensor.samsung_2_smart_control', 'remote_control'],
      ['sensor.samsung_2_machinestatus', 'machine_state'],
      ['select.samsung_2_programma', 'dryer_cycle'],
    ]);
    expect(zoek([was, droog], 'on').map((x) => [x.id, x.soort, x.remoteStart, x.operationState, x.remainingTime])).toEqual([
      ['wasmachine', 'wasmachine', 'binary_sensor.samsung_smart_control', 'sensor.samsung_machinestatus', 'sensor.samsung_resterende_tijd'],
      ['droger', 'droger', 'binary_sensor.samsung_2_smart_control', 'sensor.samsung_2_machinestatus', undefined],
    ]);
  });

  it('laat een apparaat dat al gevonden werd zijn id houden, ook als het nieuwe eerder in de lijst staat', () => {
    const eerder = apparaat('d-oud', 'home_connect_alt', { name: 'Droger boven' }, [['binary_sensor.droger_boven_remote_start', null]]);
    expect(zoek([droger, eerder]).map((x) => [x.id, x.remoteStart])).toEqual([
      ['droger', 'binary_sensor.droger_boven_remote_start'],
      ['droger-2', 'binary_sensor.bijkeuken_wasdroger_start_op_afstand'],
    ]);
  });

  it('vindt een machine die via twee koppelingen binnenkomt één keer, met de koppeling die er al was', () => {
    const START = 'BSH.Common.Status.RemoteControlStartAllowed';
    const officieel = (id: string, nummer: string) => apparaat(id, 'home_connect', { name: 'Droger', model: 'WTX87M00NL' }, [[`binary_sensor.${id}_start_op_afstand`, 'remote_start', `BOSCH-WTX87M00NL-${nummer}-${START}`]]);
    const alt = apparaat('d-alt', 'home_connect_alt', { name: 'Droger', name_by_user: 'Wasdroger', model: 'WTX87M00NL' }, [['binary_sensor.bosch_a1b2_bsh_common_status_remotecontrolstartallowed', null, 'bosch_wtx87m00nl_a1b2_bsh_common_status_remotecontrolstartallowed']]);
    const start = (lijst: readonly Apparaat[]) => zoek(lijst).map((x) => [x.id, x.remoteStart]);
    const eerste = ['droger', 'binary_sensor.bosch_a1b2_bsh_common_status_remotecontrolstartallowed'];
    expect(start([officieel('zelfde', 'A1B2'), alt])).toEqual([eerste]);
    // Een ander nummer is een andere droger, ook met hetzelfde model.
    expect(start([alt, officieel('ander', 'C3D4')])).toEqual([eerste, ['droger-2', 'binary_sensor.ander_start_op_afstand']]);
    // Via één koppeling zijn twee dezelfde machines er twee.
    expect(start([officieel('een', 'A1B2'), officieel('twee', 'C3D4')]).length).toBe(2);
    // Zonder nummer zegt het model het, ook als beide alleen op de sleutel gevonden worden.
    const lg = (id: string, platform: string, sleutel: string, model: string) => apparaat(id, platform, { name: 'Droger', model }, [[`binary_sensor.${id}_start`, sleutel]]);
    expect(start([lg('a', 'lg_thinq', 'remote_control_enabled', 'RC90V9'), lg('b', 'smartthings', 'remote_control', 'RC90V9')]).length).toBe(1);
    expect(start([lg('a', 'lg_thinq', 'remote_control_enabled', 'RC90V9'), lg('b', 'smartthings', 'remote_control', 'DV90T')]).length).toBe(2);
    // Een algemeen woord als model is geen bewijs.
    expect(start([lg('a', 'lg_thinq', 'remote_control_enabled', 'Dryer'), lg('b', 'smartthings', 'remote_control', 'Dryer')]).length).toBe(2);
  });

  describe('een Engels Home Assistant, waar ook remote_control op de naam past (30 november 2026)', () => {
    const start = (lijst: readonly Apparaat[]) => zoek(lijst).map((x) => [x.id, x.remoteStart]);
    const engels = (id: string, naam: string, model: string, eerst: 'remote_control' | 'remote_start' = 'remote_control') => {
      const twee: [string, string][] = [[`binary_sensor.${id}_remote_control`, 'remote_control'], [`binary_sensor.${id}_remote_start`, 'remote_start']];
      return apparaat(id, 'home_connect', { name: naam, model }, eerst === 'remote_control' ? twee : [...twee].reverse());
    };

    it('vindt een machine van Home Connect één keer, met de sensor voor starten, in elke volgorde', () => {
      for (const eerst of ['remote_control', 'remote_start'] as const) {
        expect(start([engels('dryer', 'Dryer', 'WTX87M00NL', eerst)])).toEqual([['droger', 'binary_sensor.dryer_remote_start']]);
      }
    });

    it('houdt de naam van elke andere machine, zodat een keuze nooit bij een andere machine terechtkomt', () => {
      // Eerst waren dit droger, droger-2 (dezelfde machine), droger-3 en droger-4. De tweede droger blijft droger-3.
      expect(start([engels('dryer_a', 'Dryer A', 'WTX87M00NL'), engels('dryer_b', 'Dryer B', 'WTX87M00NL'), engels('washer', 'Washer', 'WAU28PH7NL')])).toEqual([
        ['droger', 'binary_sensor.dryer_a_remote_start'],
        ['droger-3', 'binary_sensor.dryer_b_remote_start'],
        ['wasmachine', 'binary_sensor.washer_remote_start'],
      ]);
    });

    it('telt dezelfde machine via Home Connect en Home Connect Alt één keer, ook als beide op de naam passen', () => {
      const START = 'BSH.Common.Status.RemoteControlStartAllowed';
      const officieel = (nummer: string) => apparaat('dryer', 'home_connect', { name: 'Dryer', model: 'WTX87M00NL' }, [['binary_sensor.dryer_remote_start', 'remote_start', `BOSCH-WTX87M00NL-${nummer}-${START}`]]);
      const alt = apparaat('alt', 'home_connect_alt', { name: 'Dryer', model: 'WTX87M00NL' }, [['binary_sensor.bosch_a1b2_bsh_common_status_remotecontrolstartallowed', null, `bosch_wtx87m00nl_a1b2_${START.toLowerCase().replace(/\./g, '_')}`]]);
      expect(start([officieel('A1B2'), alt])).toEqual([['droger', 'binary_sensor.dryer_remote_start']]);
      // Een ander nummer is een andere droger.
      expect(start([officieel('C3D4'), alt]).length).toBe(2);
    });

    it('vindt de startsensor ook als de bewoner hem hernoemde, en niets als alleen bedienen overblijft', () => {
      const bediening: Regel = ['binary_sensor.dryer_remote_control', 'remote_control'];
      const hernoemd = apparaat('a', 'home_connect', { name: 'Dryer', model: 'WTX87M00NL' }, [bediening, ['binary_sensor.droger_mag_starten', 'remote_start']]);
      expect(start([hernoemd])).toEqual([['droger', 'binary_sensor.droger_mag_starten']]);
      const uitgezet = apparaat('b', 'home_connect', { name: 'Dryer', model: 'WTX87M00NL' }, [bediening, ['binary_sensor.dryer_remote_start', 'remote_start', undefined, { disabled_by: 'user' }]]);
      expect(start([uitgezet])).toEqual([]);
    });

    describe('een eerdere keuze voor op zon', () => {
      const a = engels('dryer_a', 'Dryer A', 'WTX87M00NL');
      const b = engels('dryer_b', 'Dryer B', 'WTX87M00NL');
      const keuze = (id: string, remoteStart: string, opZon = true) => ({ id, naam: 'Droger', soort: 'droger' as const, remoteStart, estimatedW: 700, opZon });
      const herstel = (lijst: readonly Apparaat[], apparaten: readonly ReturnType<typeof keuze>[], geladen = lijst) => {
        const entities = lijst.flatMap((x) => x.entities);
        const er = new Map(geladen.flatMap((x) => x.entities).map((e) => [e.entity_id, st(e.entity_id, 'on')]));
        const devices = lijst.map((x) => x.device);
        const uit = herstelMachines({ apparaten } as unknown as ConnectionAnswers, findAppliances(er, entities, devices), er, entities, devices);
        return uit?.apparaten.map((x) => [x.id, x.remoteStart, x.opZon]) ?? null;
      };

      it('krijgt de sensor voor starten, onder hetzelfde nummer', () => {
        expect(herstel([a], [keuze('droger', 'binary_sensor.dryer_a_remote_control')])).toEqual([['droger', 'binary_sensor.dryer_a_remote_start', true]]);
      });

      it('gaat mee van het nummer dat er niet meer is, en blijft bij dezelfde machine', () => {
        expect(herstel([a, b], [keuze('droger', 'binary_sensor.dryer_a_remote_control', false), keuze('droger-2', 'binary_sensor.dryer_a_remote_start')])).toEqual([['droger', 'binary_sensor.dryer_a_remote_start', true]]);
        // De keuze voor de tweede droger blijft zoals hij was.
        expect(herstel([a, b], [keuze('droger-2', 'binary_sensor.dryer_a_remote_start'), keuze('droger-3', 'binary_sensor.dryer_b_remote_start')])).toEqual([
          ['droger-3', 'binary_sensor.dryer_b_remote_start', true],
          ['droger', 'binary_sensor.dryer_a_remote_start', true],
        ]);
      });

      it('blijft gelijk als het al klopt, niet op zon staat, of nog niet alles geladen is', () => {
        expect(herstel([a], [keuze('droger', 'binary_sensor.dryer_a_remote_start')])).toBeNull();
        expect(herstel([a], [keuze('droger', 'binary_sensor.dryer_a_remote_control', false)])).toBeNull();
        expect(herstel([a, b], [keuze('droger-2', 'binary_sensor.dryer_a_remote_start')], [b])).toBeNull();
        expect(herstel([a], [keuze('droger', 'binary_sensor.weg_remote_start')])).toBeNull();
      });

      it('verhuist geen keuze zolang een andere machine nog niet geladen is, en nooit over een andere keuze heen', () => {
        // Alleen de tweede droger is geladen: die heet dan even droger, en dat is de plek van de eerste.
        const keuzes = [keuze('droger', 'binary_sensor.dryer_a_remote_start'), keuze('droger-3', 'binary_sensor.dryer_b_remote_start')];
        expect(herstel([a, b], keuzes, [b])).toBeNull();
        expect(herstel([a, b], [keuzes[1]!], [b])).toBeNull();
        expect(herstel([a, b], [keuze('droger-2', 'binary_sensor.dryer_b_remote_control')], [b])).toBeNull();
        // Alles geladen, maar op die plek staat een keuze voor een andere machine: dan blijft het zoals het is.
        expect(herstel([a, b], [keuze('droger', 'binary_sensor.dryer_b_remote_start'), keuze('droger-2', 'binary_sensor.dryer_a_remote_start')])).toBeNull();
      });
    });

    it('blijft SmartThings vinden, waar remote_control wel het starten is', () => {
      expect(start([apparaat('st', 'smartthings', { name: 'Dryer', model: 'DV90T' }, [['binary_sensor.dryer_remote_control', 'remote_control']])])).toEqual([['droger', 'binary_sensor.dryer_remote_control']]);
    });
  });

  it('telt alleen afstandsbediening niet als op afstand starten, en een uitgezette entiteit ook niet', () => {
    const alleen = apparaat('x', 'home_connect', { name: 'Droger' }, [['binary_sensor.droger_afstandsbediening', 'remote_control']]);
    const uitgezet = apparaat('y', 'home_connect', { name: 'Droger' }, [['binary_sensor.droger_start_op_afstand', 'remote_start', undefined, { disabled_by: 'user' }]]);
    const anders = apparaat('z', 'anders', { name: 'Droger' }, [['binary_sensor.droger_starten', 'remote_start']]);
    expect(zoek([alleen, uitgezet, anders])).toEqual([]);
  });
});

describe('hoe snel de zonnesensor is (besluit 89)', () => {
  it('geeft de mediaan tussen twee waarden, pas na genoeg metingen, en telt de nacht niet', () => {
    const pace = new SensorPace();
    const t0 = Date.parse('2026-10-07T10:00:00Z');
    for (let i = 0; i < 5; i++) pace.note(t0 + i * 61_000, 800);
    expect(pace.intervalS).toBeNull();
    pace.note(t0 + 5 * 61_000, 820);
    expect(pace.intervalS).toBe(61);
    pace.note(t0 + 6 * 61_000, 0);
    expect(pace.intervalS).toBe(61);
    // Na een nacht begint het opnieuw.
    pace.note(t0 + 14 * 3_600_000, 50);
    expect(pace.intervalS).toBeNull();
  });

  it('kent de lokale weg per merk', () => {
    expect(solarBrand('solaredge_modbus_multi')).toMatchObject({ merk: 'SolarEdge', lokaal: true });
    expect(solarBrand('solaredge')).toMatchObject({ merk: 'SolarEdge', lokaal: false, weg: expect.stringMatching(/Modbus/) });
    expect(solarBrand('iets')).toMatchObject({ merk: null, weg: expect.stringMatching(/kWh-meter/) });
  });
});

const found = { fasen: findPhases(P1), apparaten: findAppliances(states, entities, devices) };

describe('bewaren', () => {
  it('neemt alleen antwoorden aan; de meters en apparaten komen van de dienst', () => {
    const ok = validateConnection(
      { panelen: { ligging: 'beide', aantal: 12 }, zekering: { fasen: 1, ampere: 35 }, tarief: 'vast', opZon: { droger: true } },
      found,
    );
    expect(ok.ok && ok.answers).toMatchObject({
      panelen: { ligging: 'beide', aantal: 12 },
      zekering: { fasen: 1, ampere: 35 },
      fasen: [{ id: 'L1' }],
      apparaten: [{ id: 'droger', opZon: true }, { id: 'vaatwasser', opZon: false }],
    });
    expect(validateConnection({ zekering: 'weetniet' }, found)).toMatchObject({ ok: true, answers: { zekering: 'weetniet', panelen: { ligging: null } } });
  });

  it('houdt wat alleen Je huis van de daken weet als Daken en panelen bewaart (besluit 362)', () => {
    const daken = { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [{ id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'osm', omtrek: [[0, 0], [8, 0], [8, 9], [0, 9]], dakvorm: 'zadel', nokDeg: 90 }] };
    const straten = [{ richtingDeg: 69, afstand: 12, adres: true }];
    const eerst = validateConnection({ daken: { ...daken, straten, straatBevestigd: true, tekenVoorDeg: 69 } }, found);
    if (!eerst.ok) throw new Error(eerst.reden);
    // Daken en panelen stuurt de straten en de voorkant eruit niet terug.
    const daarna = validateConnection({ daken: { ...daken, omvormerW: 3000 } }, found, eerst.answers);
    expect(daarna).toMatchObject({ ok: true, answers: { daken: { omvormerW: 3000, straten, straatBevestigd: true, tekenVoorDeg: 69 } } });
  });

  it('houdt per gebouw wat alleen Je huis kent (vleugel, serre, dakkapellen, afdak) als Daken en panelen bewaart', () => {
    const huis = { id: 'huis', soort: 'hoofdhuis', bron: 'kaart', kaart: 'osm', omtrek: [[0, 0], [8, 0], [8, 9], [0, 9]], dakvorm: 'zadel', nokDeg: 90 };
    const vleugel = { id: 'uit-1', soort: 'uitbouw', bron: 'bewoner', omtrek: [[8, 2], [13, 2], [13, 7], [8, 7]], dakvorm: 'plat', nokDeg: 0 };
    const serre = { id: 'uit-2', soort: 'uitbouw', bron: 'bewoner', omtrek: [[0, 9], [4, 9], [4, 12], [0, 12]], dakvorm: 'plat', nokDeg: 0 };
    const eerst = validateConnection({ daken: { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [{ ...huis, afdak: 'nee', kaartKapel: 'nee' }, { ...vleugel, vleugel: true }, { ...serre, serre: true }] } }, found);
    if (!eerst.ok) throw new Error(eerst.reden);
    // Zonnepanelen stuurt de gebouwen terug zoals het ze tekent: zonder wat alleen Je huis kent.
    // De vleugel komt terug met het dak dat Zonnepanelen hem tekende (dat van het huis, dwars).
    const daarna = validateConnection({ daken: { vlakken: [], voorgevelDeg: null, omvormerW: 3000, gebouwen: [huis, { ...vleugel, dakvorm: 'zadel', nokDeg: 0 }, serre] } }, found, eerst.answers);
    if (!daarna.ok) throw new Error(daarna.reden);
    const g = Object.fromEntries((daarna.answers.daken?.gebouwen ?? []).map((x) => [x.id, x]));
    expect(g['huis']).toMatchObject({ afdak: 'nee', kaartKapel: 'nee' });
    expect(g['uit-1']).toMatchObject({ vleugel: true, dakvorm: 'plat' });
    expect(g['uit-2']).toMatchObject({ serre: true });
    // Wordt de uitbouw een garage, dan is hij geen vleugel meer.
    const garage = validateConnection({ daken: { vlakken: [], voorgevelDeg: null, omvormerW: 3000, gebouwen: [huis, { ...vleugel, soort: 'garage' }] } }, found, eerst.answers);
    if (!garage.ok) throw new Error(garage.reden);
    expect(garage.answers.daken?.gebouwen?.find((x) => x.id === 'uit-1')?.vleugel).toBeUndefined();
  });

  it('telt bij beide kanten per kant, en het totaal volgt daaruit', () => {
    const both = validateConnection({ panelen: { ligging: 'beide', voorkant: 6, achterkant: 6 } }, found);
    expect(both.ok && both.answers.panelen).toEqual({ ligging: 'beide', aantal: 12, voorkant: 6, achterkant: 6 });
    // Bij één kant telt alleen het aantal; een aantal per kant valt weg.
    const one = validateConnection({ panelen: { ligging: 'voorkant', aantal: 8, voorkant: 3 } }, found);
    expect(one.ok && one.answers.panelen).toEqual({ ligging: 'voorkant', aantal: 8, voorkant: null, achterkant: null });
    expect(validateConnection({ panelen: { ligging: 'beide', voorkant: 0 } }, found).ok).toBe(false);
  });

  it('kent een huis zonder panelen, en dan geen aantal (besluit 158)', () => {
    const geen = validateConnection({ panelen: { ligging: 'geen', aantal: 12 }, verwarming: { soort: 'hybride' } }, found);
    expect(geen.ok && geen.answers.panelen).toEqual({ ligging: 'geen', aantal: null, voorkant: null, achterkant: null });
    expect(geen.ok && geen.answers.verwarming).toEqual({ soort: 'hybride', aanvoerC: null });
  });

  it('bewaart panelen op de garage, carport of het tuinhuis, en laat een lege plek weg (besluit 187)', () => {
    const c = validateConnection({ panelen: { ligging: 'beide', voorkant: 6, achterkant: 6 }, elders: { garage: 6, tuinhuis: 0 } }, found);
    expect(c.ok && c.answers.elders).toEqual({ garage: 6 });
    expect(validateConnection({ elders: { schuur: 2 } }, found).ok).toBe(false);
    expect(validateConnection({ elders: { carport: 1.5 } }, found).ok).toBe(false);
    const zonder = validateConnection({ elders: {} }, found);
    expect(zonder.ok && 'elders' in zonder.answers).toBe(false);
  });

  it('bewaart auto en laadpaal, en houdt ze als de pagina ze niet meestuurt (besluit 259)', () => {
    const laden = { aan: { kia: false }, rol: {}, instelling: { tesla: { accuKWh: 75, laadpaal: 'easee', plek: 'garage' } } };
    const eerst = validateConnection({ laden }, found);
    expect(eerst).toMatchObject({ ok: true, answers: { laden } });
    const daarna = validateConnection({ zekering: 'weetniet' }, found, eerst.ok ? eerst.answers : null);
    expect(daarna).toMatchObject({ ok: true, answers: { laden } });
    expect(validateConnection({ laden: { instelling: { tesla: { plek: 'dak' } } } }, found).ok).toBe(false);
  });

  it('weigert wat niet kan', () => {
    expect(validateConnection({ panelen: { ligging: 'zuid' } }, found).ok).toBe(false);
    expect(validateConnection({ panelen: { aantal: 0 } }, found).ok).toBe(false);
    expect(validateConnection({ zekering: { fasen: 2, ampere: 25 } }, found).ok).toBe(false);
    expect(validateConnection({ zekering: { fasen: 1, ampere: 3 } }, found).ok).toBe(false);
    expect(validateConnection({ tarief: 'gratis' }, found).ok).toBe(false);
    // Een apparaat dat er niet meer is, valt stil weg (besluit 397): anders bewaart de hele pagina niets meer.
    const oud = validateConnection({ opZon: { wasmachine: true } }, found);
    expect(oud.ok && JSON.stringify(oud.answers)).not.toContain('wasmachine');
    expect(validateConnection({ opZon: { droger: 'ja' } }, found).ok).toBe(false);
    expect(validateConnection([], found).ok).toBe(false);
  });

  it('bewaart in aansluiting.json en leest het terug', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-aansluiting-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const store = new ConnectionStore(dir);
    expect(await store.load()).toBeNull();
    const checked = validateConnection({ zekering: { fasen: 1, ampere: 35 }, opZon: { droger: true } }, found);
    if (!checked.ok) throw new Error(checked.reden);
    await store.save(checked.answers);
    expect(JSON.parse(await readFile(join(dir, 'aansluiting.json'), 'utf-8'))).toMatchObject({ versie: 1, zekering: { ampere: 35 } });
    expect(await new ConnectionStore(dir).load()).toEqual(checked.answers);
  });
});

describe('de verwarming (besluit 122)', () => {
  it('bewaart wat het is en de aanvoertemperatuur, en weigert onzin', () => {
    const goed = validateConnection({ verwarming: { soort: 'cv', aanvoerC: 60 } }, found);
    expect(goed.ok && goed.answers.verwarming).toEqual({ soort: 'cv', aanvoerC: 60 });
    const leeg = validateConnection({}, found);
    expect(leeg.ok && leeg.answers.verwarming).toEqual({ soort: null, aanvoerC: null });
    for (const v of [{ soort: 'kachel' }, { aanvoerC: 10 }, { aanvoerC: 95 }, { aanvoerC: 55.5 }, { aanvoerC: '60' }]) {
      expect(validateConnection({ verwarming: v }, found).ok, JSON.stringify(v)).toBe(false);
    }
  });
});

describe('wat de regeling overneemt', () => {
  const answers = (over: Partial<ConnectionAnswers> = {}): ConnectionAnswers => {
    const checked = validateConnection({ zekering: { fasen: 1, ampere: 35 }, opZon: { droger: true, vaatwasser: false } }, found);
    if (!checked.ok) throw new Error(checked.reden);
    return { ...checked.answers, ...over };
  };

  it('vult de zekering en de droger aan als de configuratie ze niet noemt, en dat past in het schema', async () => {
    const real = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'voorbeeld-huis.json'), 'utf-8')) as Record<string, unknown>;
    const bare = { ...real };
    delete bare['grid'];
    delete bare['deferrables'];
    const applied = withConnection(bare, answers());
    expect(applied.toegevoegd).toEqual(['het stroombudget: 1 × 35 A', 'Droger op zon']);
    const parsed = parseSiteConfig(applied.raw, { knownStrategies: defaultStrategies().ids });
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.problems));
    expect(parsed.config.grid?.phases).toEqual([
      { id: 'L1', current: { adapter: 'homeassistant', id: 'sensor.p1_meter_current_phase_1' }, voltage: { adapter: 'homeassistant', id: 'sensor.p1_meter_voltage_phase_1' }, maxA: 35 },
    ]);
    expect(parsed.config.deferrables?.map((d) => [d.id, d.estimatedW, d.latestStart])).toEqual([['droger', 700, '15:00']]);
  });

  it('laat de zekering uit de app voorgaan, met de meters uit de configuratie (besluit 117)', async () => {
    const real = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'voorbeeld-huis.json'), 'utf-8')) as Record<string, unknown>;
    const applied = withConnection(real, answers({ zekering: { fasen: 1, ampere: 25 }, apparaten: [] }));
    expect(applied.toegevoegd).toEqual(['de hoofdzekering: 1 × 25 A']);
    const grid = applied.raw['grid'] as { phases: { current: unknown; maxA: number }[]; marginA: number };
    const was = real['grid'] as typeof grid;
    expect(grid.phases.map((p) => p.maxA)).toEqual([25]);
    expect(grid.phases[0]!.current).toEqual(was.phases[0]!.current);
    expect(grid.marginA).toBe(was.marginA);
    expect(parseSiteConfig(applied.raw, { knownStrategies: defaultStrategies().ids }).ok).toBe(true);
    // Dezelfde zekering als de configuratie: niets te doen.
    expect(withConnection(real, answers({ zekering: { fasen: 1, ampere: 35 }, apparaten: [] })).raw).toEqual(real);
  });

  it('haalt een apparaat uit de configuratie van zon als de bewoner het uitzet (besluit 167)', async () => {
    const real = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'voorbeeld-huis.json'), 'utf-8')) as Record<string, unknown>;
    const applied = withConnection(real, answers({ zekering: { fasen: 1, ampere: 35 }, apparaten: [], opZonUit: ['droger'] }));
    expect(applied.toegevoegd).toEqual(['Droger niet meer op zon']);
    expect(applied.raw['deferrables']).toBeUndefined();
    expect(parseSiteConfig(applied.raw, { knownStrategies: defaultStrategies().ids }).ok).toBe(true);
    // Weer aan: dan zoals de configuratie zegt.
    expect(withConnection(real, answers({ zekering: { fasen: 1, ampere: 35 }, apparaten: [], opZonUit: [] })).raw).toEqual(real);
  });

  it('kent bij Home Connect Alt vanzelf de resterende tijd en de voortgang (besluit 167)', async () => {
    const real = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'voorbeeld-huis.json'), 'utf-8')) as Record<string, unknown>;
    const parsed = parseSiteConfig(real, { knownStrategies: defaultStrategies().ids });
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.problems));
    const d = parsed.config.deferrables?.[0];
    expect(d?.remainingTime?.id).toMatch(/_bsh_common_option_remainingprogramtime$/);
    expect(d?.programProgress?.id).toMatch(/_bsh_common_option_programprogress$/);
  });

  it('zegt het als er voor drie fasen te weinig meters zijn', () => {
    const applied = withConnection({}, answers({ zekering: { fasen: 3, ampere: 25 } }));
    expect(applied.raw['grid']).toBeUndefined();
    expect(applied.overgeslagen).toEqual(['3 × 25 A, maar één stroommeter per fase gevonden']);
  });

  it('doet niets zonder antwoorden of met "weet ik niet"', () => {
    expect(withConnection({ id: 'x' }, null)).toEqual({ raw: { id: 'x' }, toegevoegd: [], overgeslagen: [] });
    expect(withConnection({ id: 'x' }, answers({ zekering: 'weetniet', apparaten: [] })).toegevoegd).toEqual([]);
  });
});

describe('wat de pagina krijgt', () => {
  it('toont wat de configuratie vastlegt, de zonnesensor, en of een nieuw antwoord op de volgende start wacht', async () => {
    const real = JSON.parse(await readFile(join(import.meta.dirname, 'fixtures', 'voorbeeld-huis.json'), 'utf-8')) as unknown;
    const parsed = parseSiteConfig(real, { knownStrategies: defaultStrategies().ids });
    if (!parsed.ok) throw new Error('configuratie');
    const checked = validateConnection({ zekering: { fasen: 3, ampere: 25 } }, found);
    if (!checked.ok) throw new Error(checked.reden);
    const view = connectionView({
      base: parsed.config,
      found,
      // Zoals main.ts het doorgeeft: het hele resultaat, met de configuratie erin.
      applied: { toegevoegd: [], overgeslagen: [], raw: real } as never,
      answersAtStart: null,
      answers: checked.answers,
      solar: { naam: 'SolarEdge AC-vermogen', intervalS: 61, platform: 'solaredge_modbus_multi' },
    });
    expect(view.configuratie).toEqual({
      zekering: { fasen: 1, ampere: 35 },
      apparaten: [{ id: 'droger', naam: 'Droger' }],
      panelen: ['2,3 kWp op het oosten, 47°', '2,3 kWp op het westen, 47°'],
    });
    expect(view.zonnesensor).toMatchObject({ intervalS: 61, snelGenoeg: true, merk: 'SolarEdge' });
    expect(view.gevonden.apparaten.map((a) => a.id)).toEqual(['droger', 'vaatwasser']);
    // De pagina krijgt nooit een entiteit (besluit 45), ook niet bij de antwoorden.
    expect(view.gevonden.fasen).toEqual(['L1']);
    expect(JSON.stringify(view.gevonden)).not.toMatch(/sensor\./);
    expect(view.inDeRegeling).toEqual({ toegevoegd: [], overgeslagen: [] });
    expect(JSON.stringify(view)).not.toMatch(/sensor\.|binary_sensor\.|climate\./);
    expect(view.volgendeStart).toBe(true);
  });
});
