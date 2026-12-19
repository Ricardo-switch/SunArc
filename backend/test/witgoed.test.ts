/*
 * Witgoed starten (besluit 238): SunArc drukt op de startknop van een droger
 * die op zon wacht, als de regeling zegt dat het moment er is of op een tik,
 * en nooit twee keer kort na elkaar (een tweede druk op start/pauze zet hem
 * weer stil).
 */
import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { isStartCall } from '../src/adapters/homeassistant/client.js';
import type { LiveSnapshot } from '../src/adapters/homeassistant/shadow.js';
import type { SiteConfig } from '../src/core/model.js';
import type { HaRegistryEntity } from '../src/adapters/homeassistant/discovery.js';
import { NIET_OPNIEUW_MS, Witgoed } from '../src/web/witgoed.js';
import { startVan } from '../src/web/witgoed-start.js';

const config = {
  deferrables: [{ id: 'droger', name: 'Droger', remoteStart: { id: 'binary_sensor.droger_op_afstand' }, operationState: { id: 'sensor.droger_status' }, estimatedW: 700, latestStart: '15:00' }],
} as unknown as SiteConfig;

const entiteiten = [
  { entity_id: 'binary_sensor.droger_op_afstand', device_id: 'd1' },
  { entity_id: 'sensor.droger_status', device_id: 'd1' },
  { entity_id: 'button.droger_stop', device_id: 'd1' },
  { entity_id: 'button.droger_start_pause', device_id: 'd1' },
  { entity_id: 'button.vaatwasser_start', device_id: 'd2' },
];

function maak(staten: Record<string, string>, aan = true) {
  const gedrukt: string[] = [];
  const gekozen: string[] = [];
  const nu = { ms: Date.UTC(2026, 10, 2, 12) };
  const w = new Witgoed({
    config: () => config,
    entiteiten: () => entiteiten,
    state: (id) => (staten[id] == null ? undefined : ({ entity_id: id, state: staten[id], attributes: {}, last_changed: '', last_updated: '' }) as HaEntityState),
    druk: async (k) => {
      gedrukt.push(k);
    },
    kies: async (l, o) => {
      gekozen.push(`${l}=${o}`);
    },
    aan: () => aan,
    nu: () => nu.ms,
  });
  return { w, gedrukt, gekozen, nu };
}
const besluit = (state: string) => ({ explanation: { deferrables: [{ id: 'droger', state, reason: 'surplus_available' }] } }) as unknown as LiveSnapshot;

describe('witgoed starten (besluit 238)', () => {
  it('vindt de startknop van hetzelfde apparaat, niet de stopknop', () => {
    const { w } = maak({});
    expect(w.startVan(config.deferrables![0]!).actie).toEqual({ manier: 'startpauze', entiteit: 'button.droger_start_pause', optie: null });
    expect(w.mag()).toEqual({ knoppen: ['button.droger_start_pause'], keuzes: [] });
    expect(maak({}, false).w.mag()).toEqual({ knoppen: [], keuzes: [] });
  });

  it('drukt als de regeling hem zou starten, één keer, en weer na een programma', async () => {
    const { w, gedrukt, nu } = maak({ 'binary_sensor.droger_op_afstand': 'on', 'sensor.droger_status': 'Ready' });
    expect(await w.opBesluit(besluit('would_start'))).toEqual(['droger']);
    expect(await w.opBesluit(besluit('would_start'))).toEqual([]);
    nu.ms += NIET_OPNIEUW_MS - 60_000;
    expect(await w.opBesluit(besluit('would_start'))).toEqual([]);
    await w.opBesluit(besluit('running'));
    expect(await w.opBesluit(besluit('would_start'))).toEqual(['droger']);
    expect(gedrukt).toEqual(['button.droger_start_pause', 'button.droger_start_pause']);
  });

  it('drukt niet zonder op afstand starten, of als het programma al loopt', async () => {
    expect(await maak({ 'binary_sensor.droger_op_afstand': 'off', 'sensor.droger_status': 'Ready' }).w.opBesluit(besluit('would_start'))).toEqual([]);
    const loopt = maak({ 'binary_sensor.droger_op_afstand': 'on', 'sensor.droger_status': 'Run' });
    expect(await loopt.w.opBesluit(besluit('would_start'))).toEqual([]);
    expect(await loopt.w.nuStarten('droger')).toEqual({ ok: false, reden: 'het programma loopt al' });
    expect(await maak({ 'binary_sensor.droger_op_afstand': 'on' }).w.opBesluit(besluit('waiting'))).toEqual([]);
  });

  it('Nu starten op een tik', async () => {
    const { w, gedrukt } = maak({ 'binary_sensor.droger_op_afstand': 'on', 'sensor.droger_status': 'Ready' });
    expect(await w.nuStarten('droger')).toMatchObject({ ok: true, knop: 'button.droger_start_pause' });
    expect(w.stand('droger')).toMatchObject({ kan: false, reden: 'net al gestart; even wachten tot hij draait' });
    expect(gedrukt).toEqual(['button.droger_start_pause']);
  });

  it('de smalle deur: alleen button.press op een knop uit de lijst, zonder iets erbij', () => {
    const mag = { knoppen: ['button.droger_start_pause'], keuzes: [{ entiteit: 'select.droger_actieve_programma', optie: 'laundry_care_dryer_program_cotton' }] };
    expect(isStartCall('button', 'press', {}, { entity_id: 'button.droger_start_pause' }, mag)).toBe(true);
    expect(isStartCall('button', 'press', {}, { entity_id: 'button.droger_stop' }, mag)).toBe(false);
    expect(isStartCall('button', 'press', { x: 1 }, { entity_id: 'button.droger_start_pause' }, mag)).toBe(false);
    expect(isStartCall('button', 'press', {}, { entity_id: 'button.droger_start_pause', device_id: 'd1' }, mag)).toBe(false);
    expect(isStartCall('switch', 'turn_on', {}, { entity_id: 'button.droger_start_pause' }, mag)).toBe(false);
    // Een keuzelijst die start (besluit 415): alleen die lijst, alleen de ene stand, niets erbij.
    expect(isStartCall('select', 'select_option', { option: 'laundry_care_dryer_program_cotton' }, { entity_id: 'select.droger_actieve_programma' }, mag)).toBe(true);
    expect(isStartCall('select', 'select_option', { option: 'laundry_care_dryer_program_mix' }, { entity_id: 'select.droger_actieve_programma' }, mag)).toBe(false);
    expect(isStartCall('select', 'select_option', { option: 'laundry_care_dryer_program_cotton' }, { entity_id: 'select.droger_geselecteerd_programma' }, mag)).toBe(false);
    expect(isStartCall('select', 'select_option', { option: 'laundry_care_dryer_program_cotton', x: 1 }, { entity_id: 'select.droger_actieve_programma' }, mag)).toBe(false);
    expect(isStartCall('select', 'select_option', { option: 'laundry_care_dryer_program_cotton' }, { entity_id: 'select.droger_actieve_programma', area_id: 'zolder' }, mag)).toBe(false);
  });

  it('start via een keuzelijst als de koppeling zo werkt, en geeft de deur alleen die ene stand', async () => {
    const hc = [
      { entity_id: 'binary_sensor.droger_op_afstand', device_id: 'd1', platform: 'home_connect', translation_key: 'remote_start' },
      { entity_id: 'sensor.droger_status', device_id: 'd1', platform: 'home_connect', translation_key: 'operation_state' },
      { entity_id: 'select.droger_actieve_programma', device_id: 'd1', platform: 'home_connect', translation_key: 'active_program' },
      { entity_id: 'select.droger_geselecteerd_programma', device_id: 'd1', platform: 'home_connect', translation_key: 'selected_program' },
    ];
    const programmas = ['laundry_care_dryer_program_cotton', 'laundry_care_dryer_program_mix'];
    const staten: Record<string, HaEntityState> = {
      'binary_sensor.droger_op_afstand': { entity_id: '', state: 'on', attributes: {}, last_changed: '', last_updated: '' },
      'sensor.droger_status': { entity_id: '', state: 'ready', attributes: {}, last_changed: '', last_updated: '' },
      'select.droger_actieve_programma': { entity_id: '', state: 'unknown', attributes: { options: programmas }, last_changed: '', last_updated: '' },
      'select.droger_geselecteerd_programma': { entity_id: '', state: 'laundry_care_dryer_program_mix', attributes: { options: programmas }, last_changed: '', last_updated: '' },
    };
    const gekozen: string[] = [];
    const w = new Witgoed({ config: () => config, entiteiten: () => hc, state: (id) => staten[id], druk: async () => {}, kies: async (l, o) => void gekozen.push(`${l}=${o}`), aan: () => true });
    expect(w.mag()).toEqual({ knoppen: [], keuzes: [{ entiteit: 'select.droger_actieve_programma', optie: 'laundry_care_dryer_program_mix' }] });
    expect(await w.nuStarten('droger')).toMatchObject({ ok: true });
    expect(gekozen).toEqual(['select.droger_actieve_programma=laundry_care_dryer_program_mix']);
    expect(w.stand('droger').manier).toBe('actief');
  });
});

/*
 * Per koppeling de manier van starten (besluit 415), met de registers zoals ze
 * in Home Assistant staan: de droger van Ricardo via Home Connect en via Home
 * Connect Alt, en de Samsung van een tester via LocalThings, met naast
 * Starten ook Diagnose starten.
 */
describe('hoe een wasmachine of droger start, per koppeling (besluit 415)', () => {
  const reg = (platform: string, lijst: [string, (string | undefined)?, string?][]): HaRegistryEntity[] => lijst.map(([entity_id, translation_key, disabled_by]) => ({ entity_id, device_id: 'd', platform, translation_key: translation_key ?? null, unique_id: entity_id.split('.')[1]!, disabled_by: disabled_by ?? null }));
  const staat = (s: Record<string, [string, string[]?]>) => (id: string): HaEntityState | undefined => (s[id] ? { entity_id: id, state: s[id]![0], attributes: s[id]![1] ? { options: s[id]![1] } : {}, last_changed: '', last_updated: '' } : undefined);

  it('Home Connect Alt: de knop Start/pauze', () => {
    const r = reg('home_connect_alt', [
      ['binary_sensor.bosch_wtx87mwin_68a40e64ae22_bsh_common_status_remotecontrolstartallowed'],
      ['button.bosch_wtx87mwin_68a40e64ae22_start_pause', 'start_program'],
      ['button.bosch_wtx87mwin_68a40e64ae22_stop', 'stop_program'],
    ]);
    expect(startVan('binary_sensor.bosch_wtx87mwin_68a40e64ae22_bsh_common_status_remotecontrolstartallowed', r, staat({}))).toEqual({
      koppeling: 'home_connect_alt',
      actie: { manier: 'startpauze', entiteit: 'button.bosch_wtx87mwin_68a40e64ae22_start_pause', optie: null },
      mist: null,
    });
  });

  it('Home Connect: het gekozen programma op actief, en zonder programma eerst kiezen', () => {
    const r = reg('home_connect', [
      ['binary_sensor.droger_start_op_afstand', 'remote_start'],
      ['button.droger_stop_programma', 'stop_program'],
      ['button.droger_vervolg_programma', 'resume_program'],
      ['select.droger_actieve_programma', 'active_program'],
      ['select.droger_geselecteerd_programma', 'selected_program'],
    ]);
    const p = ['laundry_care_dryer_program_cotton', 'laundry_care_dryer_program_synthetic'];
    expect(startVan('binary_sensor.droger_start_op_afstand', r, staat({ 'select.droger_actieve_programma': ['unknown', p], 'select.droger_geselecteerd_programma': ['laundry_care_dryer_program_cotton', p] })).actie).toEqual({
      manier: 'actief',
      entiteit: 'select.droger_actieve_programma',
      optie: 'laundry_care_dryer_program_cotton',
    });
    expect(startVan('binary_sensor.droger_start_op_afstand', r, staat({ 'select.droger_actieve_programma': ['unknown', p], 'select.droger_geselecteerd_programma': ['unavailable', p] }))).toEqual({ koppeling: 'home_connect', actie: null, mist: 'kies_programma' });
  });

  it('LocalThings: Starten, nooit Diagnose starten of Pauzeren, in welke volgorde ze ook staan', () => {
    const ids: [string, string?][] = [
      ['binary_sensor.voorzolder_samsung_washer_da_wm_tp2_20_common_smart_control', 'remote_control'],
      ['button.voorzolder_samsung_washer_da_wm_tp2_20_common_diagnose_starten'],
      ['button.voorzolder_samsung_washer_da_wm_tp2_20_common_pauzeren'],
      ['button.voorzolder_samsung_washer_da_wm_tp2_20_common_starten'],
      ['button.voorzolder_samsung_washer_da_wm_tp2_20_common_stoppen'],
      ['select.voorzolder_samsung_washer_da_wm_tp2_20_common_programma'],
    ];
    // Zonder sleutels, op de naam; en met de sleutels van LocalThings.
    for (const lijst of [reg('localthings', ids), reg('localthings', ids.map(([id]) => [id, /diagnose/.test(id) ? 'selfcheck_start' : /pauzeren/.test(id) ? 'pause' : /_starten$/.test(id) ? 'start' : /stoppen/.test(id) ? 'stop' : undefined]))]) {
      for (const volgorde of [lijst, [...lijst].reverse()]) {
        expect(startVan('binary_sensor.voorzolder_samsung_washer_da_wm_tp2_20_common_smart_control', volgorde, staat({})).actie).toEqual({ manier: 'knop', entiteit: 'button.voorzolder_samsung_washer_da_wm_tp2_20_common_starten', optie: null });
      }
    }
  });

  it('SmartThings en LG: een keuzelijst op draaien of start', () => {
    const st = reg('smartthings', [['binary_sensor.wasmachine_afstandsbediening', 'remote_control'], ['select.wasmachine_bedrijfsstand', 'operating_state']]);
    expect(startVan('binary_sensor.wasmachine_afstandsbediening', st, staat({ 'select.wasmachine_bedrijfsstand': ['stop', ['run', 'pause', 'stop']] })).actie).toEqual({ manier: 'draaien', entiteit: 'select.wasmachine_bedrijfsstand', optie: 'run' });
    const lg = reg('lg_thinq', [['binary_sensor.wasmachine_op_afstand', 'remote_control_enabled'], ['select.wasmachine_werking', 'operation_mode']]);
    expect(startVan('binary_sensor.wasmachine_op_afstand', lg, staat({ 'select.wasmachine_werking': ['unknown', ['power_off', 'start', 'stop']] })).actie).toEqual({ manier: 'werking', entiteit: 'select.wasmachine_werking', optie: 'start' });
    // Zonder de stand die start: niets.
    expect(startVan('binary_sensor.wasmachine_op_afstand', lg, staat({ 'select.wasmachine_werking': ['unknown', ['power_off']] })).actie).toBeNull();
  });

  it('Miele: de knop Start, en zegt het als die in Home Assistant uit staat', () => {
    const aan = reg('miele', [['sensor.droger_status', 'status'], ['button.droger_start', 'start'], ['button.droger_pauze', 'pause'], ['button.droger_stop', 'stop']]);
    expect(startVan('sensor.droger_status', aan, staat({})).actie).toEqual({ manier: 'knop', entiteit: 'button.droger_start', optie: null });
    const uit = reg('miele', [['sensor.droger_status', 'status'], ['button.droger_start', 'start', 'integration']]);
    expect(startVan('sensor.droger_status', uit, staat({}))).toEqual({ koppeling: 'miele', actie: null, mist: 'knop_uit' });
  });

  it('niets op een ander apparaat, en zonder startmanier geen actie', () => {
    const r = [...reg('x', [['binary_sensor.a_op_afstand'], ['button.a_stop']]), { entity_id: 'button.b_start', device_id: 'ander', platform: 'x' }];
    expect(startVan('binary_sensor.a_op_afstand', r, staat({}))).toEqual({ koppeling: 'x', actie: null, mist: null });
  });
});
