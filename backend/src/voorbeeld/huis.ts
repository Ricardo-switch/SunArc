/*
 * Het voorbeeldhuis (besluit 237): een verzonnen huis met alles erin, zoals
 * Home Assistant het zou kennen. De registers (etages, ruimtes, apparaten,
 * entiteiten), de configuratie van SunArc, en de standen van alle entiteiten
 * op een moment van de dag (dag.ts), met wat de bezoeker zelf aanzette.
 *
 * De klimaatapparaten dragen dezelfde namen als in het eerste huis, zodat de
 * knoppen van klimaat met de hand (hand.ts, besluit 235) er ook werken. Er
 * staan geen namen van echte mensen in: de bewoners heten Sam en Noa.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaArea, HaDevice, HaFloor, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';
import { type Klok, type Weer, ZON } from './dag.js';
import { AUTO_GRENS, type Ingrepen, type KlimaatStand, type Meter, type Moment, type Verloop, ingreepOp, moment } from './verloop.js';

/* ---- de configuratie van SunArc voor dit huis ---- */

const actuator = (id: string, name: string, ref: string, role: 'primary' | 'assist', heat: boolean, cool: boolean, range: [number, number], power: Record<string, unknown>) => ({
  id,
  name,
  ref,
  role,
  capabilities: { canHeat: heat, canCool: cool, setpointRange: range, ...(role === 'assist' ? { standby: { heat: 18, cool: 25 } } : {}) },
  power,
  timing: role === 'assist' ? { minRunMinutes: 15, minRestMinutes: 5, settleMinutes: 3 } : { minRunMinutes: 10, minRestMinutes: 5, settleMinutes: 2 },
});

/** De configuratie zoals een bewoner hem na Inrichten zou hebben, als ruw bestand. */
export const VOORBEELD_SITE = {
  schemaVersion: 1,
  id: 'voorbeeldhuis',
  timezone: 'Europe/Amsterdam',
  defaultAdapter: 'homeassistant',
  power: { gridPower: 'sensor.p1_vermogen', startSurplusW: 1000, stopImportW: 50, resumeSurplusW: 600, stabilisationMinutes: 5 },
  schedule: { preheatFromHour: 6, dayFromHour: 7, nightFromHour: 22, eveningExtensionLights: ['light.woonkamer_sfeer'] },
  occupancy: [
    { id: 'sam', ref: 'person.sam' },
    { id: 'noa', ref: 'person.noa' },
  ],
  actuators: [
    actuator('nest', 'Warmtepomp', 'climate.beneden', 'primary', true, false, [12, 24], { sensor: 'sensor.warmtepomp_vermogen', estimatedW: 1100 }),
    actuator('badkamer', 'Thermostaat badkamer', 'climate.thermostaat_badkamer', 'primary', true, false, [16, 24], { estimatedW: 0 }),
    actuator('ac-woonkamer', 'Airco woonkamer', 'climate.air_conditioning_woonkamer', 'assist', true, true, [16, 30], { sensor: 'sensor.airco_woonkamer_vermogen', estimatedW: 900 }),
    actuator('ac-zolder', 'Airco zolder', 'climate.air_conditioning_zolder', 'assist', true, true, [16, 30], { sensor: 'sensor.airco_zolder_vermogen', estimatedW: 750 }),
  ],
  zones: [
    {
      id: 'woonkamer',
      name: 'Woonkamer',
      temperature: 'sensor.woonkamer_temperatuur',
      humidity: 'sensor.woonkamer_luchtvochtigheid',
      actuatorIds: ['nest', 'ac-woonkamer'],
      priority: 1,
      thermalMass: 'high',
      hysteresis: { onDelta: 0.3, offDelta: 0.2 },
      comfortMaxC: 26,
      buffering: { enabled: true, bandC: 1 },
      setpoints: { dag: { heat: 20.5, cool: 23 }, nacht: {}, voorverwarmen: { heat: 19.5 }, afwezig: { heat: 16, cool: 24 }, vakantie: { heat: 12 }, handmatig: {} },
    },
    {
      id: 'badkamer',
      name: 'Badkamer',
      temperature: 'sensor.badkamer_temperatuur',
      actuatorIds: ['badkamer'],
      priority: 2,
      thermalMass: 'low',
      hysteresis: { onDelta: 0.3, offDelta: 0.2 },
      buffering: { enabled: false, bandC: 0 },
      setpoints: { dag: { heat: 21 }, nacht: { heat: 17 }, voorverwarmen: { heat: 21 }, afwezig: {}, vakantie: {}, handmatig: {} },
    },
    {
      id: 'zolder',
      name: 'Zolder',
      temperature: 'sensor.zolder_temperatuur',
      actuatorIds: ['ac-zolder'],
      priority: 3,
      thermalMass: 'low',
      hysteresis: { onDelta: 0, offDelta: 0.5 },
      comfortMaxC: 26,
      buffering: { enabled: true, bandC: 1 },
      setpoints: { dag: { heat: 18, cool: 23 }, nacht: {}, voorverwarmen: { heat: 18 }, afwezig: { cool: 24 }, vakantie: {}, handmatig: {} },
    },
  ],
  enabledStrategies: ['comfort', 'heat-assist', 'pv-surplus'],
  criticalInputs: ['climate.beneden', 'climate.air_conditioning_woonkamer', 'climate.air_conditioning_zolder', 'sensor.zolder_temperatuur', 'sensor.p1_vermogen'],
  // Alleen de knoppen die het voorbeeld zelf nadoet.
  migration: {
    setpoints: {
      woonkamer: { dag: { heat: 'input_number.temp_nest_dag', cool: 'input_number.temp_airco_woonkamer_koelen' }, voorverwarmen: { heat: 'input_number.temp_nest_voorwarm' }, afwezig: { heat: 'input_number.temp_nest_eco' } },
      badkamer: { dag: { heat: 'input_number.badkamer_heat_off_temp_dag' }, voorverwarmen: { heat: 'input_number.badkamer_heat_off_temp_dag' } },
      zolder: { dag: { heat: 'input_number.temp_airco_zolder', cool: 'input_number.temp_airco_zolder_koelen' }, voorverwarmen: { heat: 'input_number.temp_airco_zolder' } },
    },
    power: { startSurplusW: 'input_number.pv_klimaat_start_overschot_w', stopImportW: 'input_number.pv_klimaat_stop_import_w' },
  },
  mode: {
    select: 'input_select.verwarming_modus',
    automatic: 'automatisch',
    aliases: { dag: 'dag', nacht: 'nacht', voorverwarmen: 'voorverwarmen', afwezig: 'afwezig', vakantie: 'vakantie', koelen: 'dag', handmatig: 'handmatig' },
    handsOffWhen: [{ ref: 'input_select.koel_strategie', state: 'Handmatig koelen' }],
  },
  timers: { manualOverride: 'timer.verwarming_handmatig' },
  sun: 'sun.sun',
  outdoorTemperature: 'sensor.buiten_temperatuur',
  solarProduction: 'sensor.omvormer_vermogen',
  deferrables: [
    {
      id: 'droger',
      name: 'Droger',
      remoteStart: 'binary_sensor.droger_op_afstand',
      operationState: 'sensor.droger_status',
      estimatedW: 700,
      latestStart: '16:00',
      programDuration: 'sensor.droger_programmaduur',
    },
  ],
  // De ontvochtiger op een slimme stekker, op zon (besluit 264), minstens twee uur per dag (besluit 267).
  heatStores: [{ id: 'stekker-ontvochtiger', name: 'Ontvochtiger', kind: 'stekker', control: 'switch', actuator: 'switch.ontvochtiger', power: 'sensor.ontvochtiger_vermogen', estimatedW: 380, minimum: { minutes: 120, by: '22:00' } }],
  grid: {
    phases: [
      { id: 'L1', current: 'sensor.p1_stroom_fase_1', voltage: 'sensor.p1_spanning_fase_1', maxA: 25 },
      { id: 'L2', current: 'sensor.p1_stroom_fase_2', voltage: 'sensor.p1_spanning_fase_2', maxA: 25 },
      { id: 'L3', current: 'sensor.p1_stroom_fase_3', voltage: 'sensor.p1_spanning_fase_3', maxA: 25 },
    ],
    marginA: 2,
  },
  // De voorgevel net naast het noorden: vanaf de straat gezien gaat de zon van links naar rechts.
  geometry: {
    facades: [
      { id: 'voorgevel', name: 'Voorgevel', azimuthDeg: 335, zoneIds: ['woonkamer'], source: 'schatting' },
      { id: 'achtergevel', name: 'Achtergevel', azimuthDeg: 155, zoneIds: ['woonkamer'], source: 'schatting' },
    ],
    solarPlanes: [
      { id: 'dak-west', azimuthDeg: 245, tiltDeg: 38, peakW: 2400, source: 'schatting' },
      { id: 'dak-oost', azimuthDeg: 65, tiltDeg: 38, peakW: 2400, source: 'schatting' },
    ],
    inverterMaxW: 5000,
  },
  recordOnly: ['cover.screen_slaapkamer', 'cover.screen_woonkamer'],
} as const;

/* ---- de registers van Home Assistant ---- */

export const ETAGES: readonly HaFloor[] = [
  { floor_id: 'bg', name: 'Begane grond', level: 0 },
  { floor_id: 'e1', name: 'Eerste verdieping', level: 1 },
  { floor_id: 'zolder', name: 'Zolder', level: 2 },
];

export const RUIMTES: readonly HaArea[] = [
  { area_id: 'woonkamer', name: 'Woonkamer', floor_id: 'bg' },
  { area_id: 'keuken', name: 'Keuken', floor_id: 'bg' },
  { area_id: 'hal', name: 'Hal', floor_id: 'bg' },
  { area_id: 'badkamer', name: 'Badkamer', floor_id: 'e1' },
  { area_id: 'slaapkamer', name: 'Slaapkamer', floor_id: 'e1' },
  { area_id: 'kinderkamer', name: 'Kinderkamer', floor_id: 'e1' },
  { area_id: 'zolder', name: 'Zolder', floor_id: 'zolder' },
  { area_id: 'tuin', name: 'Tuin', floor_id: null },
  { area_id: 'oprit', name: 'Oprit', floor_id: null },
];

/** Eén apparaat met zijn entiteiten: [entity_id, wat erbij hoort]. */
interface Toestel {
  readonly id: string;
  readonly naam: string;
  readonly ruimte: string | null;
  readonly merk?: string;
  readonly model?: string;
  readonly platform?: string;
  readonly entiteiten: readonly (readonly [string, Partial<HaRegistryEntity>?])[];
}

const meter = (klasse: string, naam?: string): Partial<HaRegistryEntity> => ({ original_device_class: klasse, ...(naam ? { original_name: naam } : {}) });

const TOESTELLEN: readonly Toestel[] = [
  { id: 'd-warmtepomp', naam: 'Warmtepomp', ruimte: 'woonkamer', merk: 'Daikin', model: 'Altherma', entiteiten: [['climate.beneden'], ['sensor.warmtepomp_vermogen', meter('power', 'Vermogen')], ['sensor.warmtepomp_energie', meter('energy', 'Energie')]] },
  { id: 'd-airco-wk', naam: 'Airco woonkamer', ruimte: 'woonkamer', merk: 'Daikin', entiteiten: [['climate.air_conditioning_woonkamer'], ['sensor.airco_woonkamer_vermogen', meter('power', 'Vermogen')], ['sensor.airco_woonkamer_energie', meter('energy', 'Energie')]] },
  { id: 'd-airco-z', naam: 'Airco zolder', ruimte: 'zolder', merk: 'Daikin', entiteiten: [['climate.air_conditioning_zolder'], ['sensor.airco_zolder_vermogen', meter('power', 'Vermogen')], ['sensor.airco_zolder_energie', meter('energy', 'Energie')]] },
  // Met een kinderslot (besluit 299), zoals een Tuya-thermostaat.
  { id: 'd-bad', naam: 'Thermostaat badkamer', ruimte: 'badkamer', entiteiten: [['climate.thermostaat_badkamer'], ['switch.thermostaat_badkamer_kinderslot']] },
  // Twee radiatorknoppen in de woonkamer (besluit 306): voor een zone met een eigen regeling.
  { id: 'd-knop-zithoek', naam: 'Radiatorknop zithoek', ruimte: 'woonkamer', merk: 'SONOFF', model: 'TRVZB', platform: 'mqtt', entiteiten: [['climate.radiatorknop_zithoek']] },
  { id: 'd-knop-eethoek', naam: 'Radiatorknop eethoek', ruimte: 'woonkamer', merk: 'SONOFF', model: 'TRVZB', platform: 'mqtt', entiteiten: [['climate.radiatorknop_eethoek']] },
  { id: 'd-meter-wk', naam: 'Meter woonkamer', ruimte: 'woonkamer', entiteiten: [['sensor.woonkamer_temperatuur', meter('temperature', 'Temperatuur')], ['sensor.woonkamer_luchtvochtigheid', meter('humidity', 'Luchtvochtigheid')], ['sensor.woonkamer_co2', meter('carbon_dioxide', 'CO2')]] },
  { id: 'd-meter-keuken', naam: 'Meter keuken', ruimte: 'keuken', entiteiten: [['sensor.keuken_temperatuur', meter('temperature', 'Temperatuur')]] },
  // Een stroommeter op de elektrische vloer (besluit 449).
  { id: 'd-shelly-bad', naam: 'Shelly badkamer', ruimte: 'badkamer', merk: 'Shelly', model: '1PM Mini', platform: 'shelly', entiteiten: [['sensor.shelly_badkamer_vermogen', meter('power', 'Vermogen')]] },
  { id: 'd-meter-bad', naam: 'Meter badkamer', ruimte: 'badkamer', entiteiten: [['sensor.badkamer_temperatuur', meter('temperature', 'Temperatuur')]] },
  { id: 'd-meter-sk', naam: 'Meter slaapkamer', ruimte: 'slaapkamer', entiteiten: [['sensor.slaapkamer_temperatuur', meter('temperature', 'Temperatuur')], ['sensor.slaapkamer_co2', meter('carbon_dioxide', 'CO2')]] },
  { id: 'd-meter-kk', naam: 'Meter kinderkamer', ruimte: 'kinderkamer', entiteiten: [['sensor.kinderkamer_temperatuur', meter('temperature', 'Temperatuur')]] },
  { id: 'd-meter-z', naam: 'Meter zolder', ruimte: 'zolder', entiteiten: [['sensor.zolder_temperatuur', meter('temperature', 'Temperatuur')], ['binary_sensor.zolder_beweging', meter('motion', 'Beweging')]] },
  { id: 'd-lamp-wk', naam: 'Plafondlamp woonkamer', ruimte: 'woonkamer', entiteiten: [['light.woonkamer_plafond']] },
  { id: 'd-lamp-sfeer', naam: 'Sfeerlamp', ruimte: 'woonkamer', entiteiten: [['light.woonkamer_sfeer']] },
  { id: 'd-lamp-keuken', naam: 'Keukenlamp', ruimte: 'keuken', entiteiten: [['light.keuken']] },
  { id: 'd-lamp-hal', naam: 'Lamp hal', ruimte: 'hal', entiteiten: [['light.hal']] },
  { id: 'd-lamp-sk', naam: 'Lamp slaapkamer', ruimte: 'slaapkamer', entiteiten: [['light.slaapkamer']] },
  { id: 'd-lamp-kk', naam: 'Lamp kinderkamer', ruimte: 'kinderkamer', entiteiten: [['light.kinderkamer']] },
  { id: 'd-lamp-z', naam: 'Lamp zolder', ruimte: 'zolder', entiteiten: [['light.zolder']] },
  { id: 'd-lamp-tuin', naam: 'Tuinverlichting', ruimte: 'tuin', entiteiten: [['light.tuin']] },
  { id: 'd-lamp-oprit', naam: 'Lamp oprit', ruimte: 'oprit', entiteiten: [['light.oprit']] },
  { id: 'd-screen-wk', naam: 'Screen woonkamer', ruimte: 'woonkamer', entiteiten: [['cover.screen_woonkamer']] },
  { id: 'd-screen-sk', naam: 'Screen slaapkamer', ruimte: 'slaapkamer', entiteiten: [['cover.screen_slaapkamer']] },
  // Een gordijn, een voordeur en een raam met een sensor (besluit 394).
  { id: 'd-gordijn-wk', naam: 'Gordijn woonkamer', ruimte: 'woonkamer', entiteiten: [['cover.gordijn_woonkamer']] },
  { id: 'd-voordeur', naam: 'Voordeur', ruimte: 'hal', entiteiten: [['binary_sensor.voordeur', meter('door')]] },
  { id: 'd-raam-sk', naam: 'Raam slaapkamer', ruimte: 'slaapkamer', entiteiten: [['binary_sensor.raam_slaapkamer', meter('window')]] },
  {
    id: 'd-droger',
    naam: 'Droger',
    ruimte: 'keuken',
    merk: 'Bosch',
    platform: 'home_connect',
    entiteiten: [['binary_sensor.droger_op_afstand', meter('', 'Op afstand starten')], ['sensor.droger_status', meter('', 'Status')], ['sensor.droger_programmaduur', meter('duration', 'Programmaduur')], ['button.droger_start_pauze', meter('', 'Start of pauze')], ['switch.droger_kinderslot', meter('', 'Kinderslot')], ['sensor.droger_vermogen', meter('power', 'Vermogen')], ['sensor.droger_energie', meter('energy', 'Energie')]],
  },
  { id: 'd-accu', naam: 'Thuisbatterij', ruimte: 'hal', merk: 'Sessy', platform: 'sessy', entiteiten: [['sensor.thuisbatterij_lading', meter('battery', 'Lading')], ['sensor.thuisbatterij_vermogen', meter('power', 'Batterij vermogen')], ['sensor.thuisbatterij_geladen', meter('energy', 'Geladen')], ['sensor.thuisbatterij_ontladen', meter('energy', 'Ontladen')]] },
  {
    id: 'd-auto',
    naam: 'Elektrische auto',
    ruimte: 'oprit',
    merk: 'Volkswagen',
    model: 'ID.3',
    platform: 'volkswagen_we_connect_id',
    entiteiten: [['sensor.auto_lading', meter('battery', 'Lading')], ['sensor.auto_bereik', meter('distance', 'Bereik')], ['binary_sensor.auto_laadt', meter('battery_charging', 'Laadt')], ['binary_sensor.auto_stekker', meter('plug', 'Stekker')], ['number.auto_laadgrens', meter('', 'Laadgrens')], ['device_tracker.auto', meter('', 'Plek')]],
  },
  // Een ontvochtiger op een slimme stekker (besluiten 264 en 265): op zon, en met de hand te schakelen.
  { id: 'd-ontvochtiger', naam: 'Ontvochtiger', ruimte: 'zolder', merk: 'Shelly', model: 'Plug S', platform: 'shelly', entiteiten: [['switch.ontvochtiger'], ['sensor.ontvochtiger_vermogen', meter('power', 'Vermogen')], ['sensor.ontvochtiger_energie', meter('energy', 'Energie')]] },
  // Schakelaars (besluit 297): een Shelly 1 mini zonder meter achter de lamp in de tuin, en klik-aan-klik-uit via RFXCOM zonder ruimte.
  { id: 'd-shelly-tuin', naam: 'Shelly 1 mini Gen3', ruimte: 'tuin', merk: 'Shelly', model: 'Shelly 1 Mini Gen3', platform: 'shelly', entiteiten: [['switch.shelly1minig3_tuin']] },
  // Een IR-afstandsbediening met temperatuur voor de kachel in het tuinhuis, en de stekker die de stroom geeft (besluit 300).
  { id: 'd-ir', naam: 'Heater tuinhuis', ruimte: 'tuin', merk: 'HOBEIAN', model: 'Smart IR remote switch', platform: 'mqtt', entiteiten: [['switch.heater_tuinhuis_switch1'], ['switch.heater_tuinhuis_switch2'], ['switch.heater_tuinhuis_switch3'], ['select.heater_tuinhuis_switch1_on'], ['select.heater_tuinhuis_switch2_on'], ['select.heater_tuinhuis_switch3_on'], ['infrared.heater_tuinhuis_ir_emitter'], ['sensor.heater_tuinhuis_temperature', meter('temperature', 'Temperatuur')]] },
  { id: 'd-stekker-kachel', naam: 'Stekker kachel tuinhuis', ruimte: 'tuin', merk: 'SONOFF', model: 'Zigbee smart plug', platform: 'mqtt', entiteiten: [['switch.stekker_kachel_tuinhuis'], ['sensor.stekker_kachel_tuinhuis_vermogen', meter('power', 'Vermogen')]] },
  { id: 'd-kaku', naam: 'AC 0x01a2b3c4:1', ruimte: null, model: 'AC', platform: 'rfxtrx', entiteiten: [['switch.ac_0x01a2b3c4_1']] },
  { id: 'd-laadpaal', naam: 'Laadpaal', ruimte: 'oprit', merk: 'Easee', platform: 'easee', entiteiten: [['sensor.laadpaal_vermogen', meter('power', 'Vermogen')], ['sensor.laadpaal_energie', meter('energy', 'Energie')], ['sensor.laadpaal_status', meter('', 'Status')], ['sensor.laadpaal_stroom_l1', meter('current', 'Stroom L1')], ['number.laadpaal_laadstroom', meter('', 'Laadstroom')], ['switch.laadpaal_laden', meter('', 'Laden')]] },
  {
    id: 'd-p1',
    naam: 'P1-meter',
    ruimte: 'hal',
    merk: 'HomeWizard',
    platform: 'homewizard',
    entiteiten: [
      ['sensor.p1_vermogen', meter('power', 'Vermogen')],
      ['sensor.p1_stroom_fase_1', meter('current', 'Stroom fase 1')],
      ['sensor.p1_stroom_fase_2', meter('current', 'Stroom fase 2')],
      ['sensor.p1_stroom_fase_3', meter('current', 'Stroom fase 3')],
      ['sensor.p1_spanning_fase_1', meter('voltage', 'Spanning fase 1')],
      ['sensor.p1_spanning_fase_2', meter('voltage', 'Spanning fase 2')],
      ['sensor.p1_spanning_fase_3', meter('voltage', 'Spanning fase 3')],
      ['sensor.p1_afname_totaal', meter('energy', 'Afname totaal')],
      ['sensor.p1_teruglevering_totaal', meter('energy', 'Teruglevering totaal')],
    ],
  },
  { id: 'd-omvormer', naam: 'Omvormer', ruimte: null, merk: 'SolarEdge', platform: 'solaredge', entiteiten: [['sensor.omvormer_vermogen', meter('power', 'Vermogen')], ['sensor.omvormer_opbrengst_totaal', meter('energy', 'Opbrengst totaal')]] },
  { id: 'd-deurbel', naam: 'Deurbel', ruimte: 'oprit', merk: 'Reolink', platform: 'reolink', entiteiten: [['camera.deurbel', { platform: 'reolink', translation_key: 'sub' }], ['binary_sensor.deurbel_bezoeker', { ...meter('occupancy', 'Bezoeker'), translation_key: 'visitor' }]] },
];


/*
 * Het voorbeeldhuis in het Engels: voor de Engelse beelden op
 * GitHub. Alleen de namen; met HEMS_VOORBEELD_TAAL=en. De ids blijven, dus de
 * regeling en de standen zijn dezelfde.
 */
const ENGELS: Readonly<Record<string, string>> = {
  'Begane grond': 'Ground floor', 'Eerste verdieping': 'First floor', Zolder: 'Attic',
  Woonkamer: 'Living room', Keuken: 'Kitchen', Hal: 'Hallway', Badkamer: 'Bathroom', Slaapkamer: 'Bedroom', Kinderkamer: 'Kids room', Tuin: 'Garden', Oprit: 'Driveway',
  'Airco woonkamer': 'Living room AC', 'Airco zolder': 'Attic AC', Deurbel: 'Doorbell', Droger: 'Dryer', 'Elektrische auto': 'Electric car', Keukenlamp: 'Kitchen light',
  Laadpaal: 'Charger', 'Lamp hal': 'Hallway light', 'Lamp kinderkamer': 'Kids room light', 'Lamp oprit': 'Driveway light', 'Lamp slaapkamer': 'Bedroom light', 'Lamp zolder': 'Attic light',
  'Shelly badkamer': 'Shelly bathroom', 'Meter badkamer': 'Bathroom sensor', 'Meter keuken': 'Kitchen sensor', 'Meter kinderkamer': 'Kids room sensor', 'Meter slaapkamer': 'Bedroom sensor', 'Meter woonkamer': 'Living room sensor', 'Meter zolder': 'Attic sensor',
  Omvormer: 'Inverter', 'P1-meter': 'Smart meter', 'Plafondlamp woonkamer': 'Living room ceiling light', 'Screen slaapkamer': 'Bedroom screen', 'Screen woonkamer': 'Living room screen',
  Sfeerlamp: 'Mood light', 'Thermostaat badkamer': 'Bathroom thermostat', Thuisbatterij: 'Home battery', Tuinverlichting: 'Garden lights', Warmtepomp: 'Heat pump',
  'Op afstand starten': 'Remote start', 'Start of pauze': 'Start or pause', Status: 'Status', Lading: 'Charge', Laadt: 'Charging', 'Stroom fase 1': 'Current phase 1', 'Stroom fase 2': 'Current phase 2', 'Stroom fase 3': 'Current phase 3',
  Bereik: 'Range', Programmaduur: 'Programme duration', 'Afname totaal': 'Import total', 'Opbrengst totaal': 'Production total', 'Teruglevering totaal': 'Export total', Luchtvochtigheid: 'Humidity',
  Tuinhuis: 'Summer house', Toilet: 'Toilet', Trap: 'Stairs', Overloop: 'Landing', Berging: 'Storage', Afvalkalender: 'Waste calendar', Gezin: 'Family', GFT: 'Organic waste', 'Oud papier': 'Paper', Restafval: 'General waste', Zwemles: 'Swimming lesson', Tandarts: 'Dentist', 'Eten bij oma': 'Dinner at grandma’s', 'Fietsen met vrienden': 'Cycling with friends', 'Screens dicht': 'Close the screens', 'Lamp op de oprit aan': 'Driveway light on', 'Planten water geven': 'Water the plants',
  Laadstroom: 'Charging current', Laden: 'Charging', Ontvochtiger: 'Dehumidifier', Energie: 'Energy', Geladen: 'Charged', Ontladen: 'Discharged', CO2: 'CO2',
  Beweging: 'Motion', Bezoeker: 'Visitor', Stekker: 'Plug', 'Stekker kachel tuinhuis': 'Summer house heater plug', 'Radiatorknop zithoek': 'Sitting area radiator', 'Radiatorknop eethoek': 'Dining area radiator', Voorgevel: 'Front', Achtergevel: 'Back', 'Batterij vermogen': 'Battery power', Vermogen: 'Power', Temperatuur: 'Temperature', 'Spanning fase 1': 'Voltage phase 1', 'Spanning fase 2': 'Voltage phase 2', 'Spanning fase 3': 'Voltage phase 3',
  'Temperatuur buiten': 'Outdoor temperature', Thuis: 'Home', Boodschappen: 'Shopping', Melk: 'Milk', Brood: 'Bread', Appels: 'Apples', 'To-do': 'To-do', 'Woonkamer Avond': 'Living room Evening', 'Woonkamer Helder': 'Living room Bright',
};
const IN_ENGELS = process.env['HEMS_VOORBEELD_TAAL'] === 'en';
/** Een naam in de taal van het voorbeeld; wat niet in de lijst staat, blijft. */
export const naamIn = (s: string): string => (IN_ENGELS ? (ENGELS[s] ?? s) : s);
if (IN_ENGELS) {
  // Een keer bij het laden, vóór iets anders de namen leest.
  for (const z of VOORBEELD_SITE.zones as unknown as { name: string }[]) z.name = naamIn(z.name);
  for (const a of VOORBEELD_SITE.actuators as unknown as { name?: string }[]) if (a.name) a.name = naamIn(a.name);
  for (const d of [...VOORBEELD_SITE.deferrables, ...VOORBEELD_SITE.heatStores] as unknown as { name: string }[]) d.name = naamIn(d.name);
  for (const g of VOORBEELD_SITE.geometry.facades as unknown as { name: string }[]) g.name = naamIn(g.name);
  for (const e of ETAGES as unknown as { name: string }[]) e.name = naamIn(e.name);
  for (const r of RUIMTES as unknown as { name: string }[]) r.name = naamIn(r.name);
  for (const d of TOESTELLEN as unknown as { naam: string; entiteiten: readonly (readonly [string, Partial<HaRegistryEntity>?])[] }[]) {
    d.naam = naamIn(d.naam);
    for (const [, extra] of d.entiteiten) if (extra?.original_name) (extra as { original_name: string }).original_name = naamIn(extra.original_name);
  }
}

export const APPARATEN: readonly HaDevice[] = TOESTELLEN.map((t) => ({ id: t.id, name: t.naam, area_id: t.ruimte, ...(t.merk ? { manufacturer: t.merk } : {}), ...(t.model ? { model: t.model } : {}) }));

export const ENTITEITEN: readonly HaRegistryEntity[] = [
  ...TOESTELLEN.flatMap((t) => t.entiteiten.map(([id, extra]) => ({ entity_id: id, device_id: t.id, ...(t.platform ? { platform: t.platform } : {}), ...(extra ?? {}) }))),
  { entity_id: 'sensor.buiten_temperatuur', device_id: null, platform: 'buienradar', original_device_class: 'temperature' },
  { entity_id: 'weather.thuis', device_id: null, platform: 'buienradar' },
  { entity_id: 'calendar.afval', device_id: null, platform: 'waste_collection_schedule' },
  { entity_id: 'calendar.gezin', device_id: null, platform: 'google' },
  // Een laadpaal via Modbus (besluit 301, issue 160): losse sensoren zonder apparaat.
  ...['power', 'current_l1', 'current_l2', 'current_l3', 'energy_total', 'charging_state'].map((x) => ({ entity_id: `sensor.nexblue_${x}`, device_id: null, platform: 'modbus' })),
  { entity_id: 'scene.woonkamer_avond', device_id: null, area_id: 'woonkamer' },
  { entity_id: 'scene.woonkamer_helder', device_id: null, area_id: 'woonkamer' },
];

/* ---- de meters ---- */

type Som = (m: (naam: Meter) => number) => number;
const net: Som = (m) => m('huisW') + m('autoW') + m('batterijW') - m('zonW');
/** De tellers in kWh: hun stand om middernacht, en waar ze in watt uit bestaan. */
export const TELLERS: Readonly<Record<string, { readonly stand: number; readonly som: Som }>> = {
  'sensor.p1_afname_totaal': { stand: 18234.5, som: (m) => Math.max(0, net(m)) },
  'sensor.p1_teruglevering_totaal': { stand: 9876.1, som: (m) => Math.max(0, -net(m)) },
  'sensor.omvormer_opbrengst_totaal': { stand: 21543.2, som: (m) => m('zonW') },
  'sensor.thuisbatterij_geladen': { stand: 1822.4, som: (m) => Math.max(0, m('batterijW')) },
  'sensor.thuisbatterij_ontladen': { stand: 1701.9, som: (m) => Math.max(0, -m('batterijW')) },
  'sensor.warmtepomp_energie': { stand: 3120.6, som: (m) => m('warmtepompW') },
  'sensor.airco_woonkamer_energie': { stand: 412.3, som: (m) => m('aircoW') },
  'sensor.airco_zolder_energie': { stand: 268.8, som: (m) => m('aircoZolderW') },
  'sensor.droger_energie': { stand: 355.1, som: (m) => m('drogerW') },
  'sensor.laadpaal_energie': { stand: 4488.7, som: (m) => m('autoW') },
  'sensor.ontvochtiger_energie': { stand: 41.2, som: (m) => m('ontvochtigerW') },
};
/** De apparaten met een eigen teller, voor het energiedashboard. */
export const APPARAATTELLERS = ['sensor.warmtepomp_energie', 'sensor.airco_woonkamer_energie', 'sensor.airco_zolder_energie', 'sensor.droger_energie', 'sensor.laadpaal_energie', 'sensor.ontvochtiger_energie'] as const;
/** Wat een meter op een moment aangeeft: vermogen, temperatuur en lucht. */
export const METINGEN: Readonly<Record<string, Som>> = {
  'sensor.p1_vermogen': net,
  'sensor.omvormer_vermogen': (m) => m('zonW'),
  'sensor.thuisbatterij_vermogen': (m) => m('batterijW'),
  'sensor.laadpaal_vermogen': (m) => m('autoW'),
  'sensor.warmtepomp_vermogen': (m) => m('warmtepompW'),
  'sensor.airco_woonkamer_vermogen': (m) => m('aircoW') || 4,
  'sensor.airco_zolder_vermogen': (m) => m('aircoZolderW') || 3,
  'sensor.droger_vermogen': (m) => m('drogerW'),
  'sensor.ontvochtiger_vermogen': (m) => m('ontvochtigerW'),
  'sensor.buiten_temperatuur': (m) => m('buitenC'),
  'sensor.woonkamer_temperatuur': (m) => m('woonkamer'),
  'sensor.keuken_temperatuur': (m) => m('keuken'),
  'sensor.badkamer_temperatuur': (m) => m('badkamer'),
  'sensor.slaapkamer_temperatuur': (m) => m('slaapkamer'),
  'sensor.kinderkamer_temperatuur': (m) => m('kinderkamer'),
  'sensor.zolder_temperatuur': (m) => m('zolder'),
  'sensor.woonkamer_co2': (m) => m('co2Woonkamer'),
  'sensor.slaapkamer_co2': (m) => m('co2Slaapkamer'),
};
/** De kamers met alleen een meter, zonder eigen regeling. */
export const METERKAMERS = [
  { id: 'keuken', naam: naamIn('Keuken'), meter: 'sensor.keuken_temperatuur' },
  { id: 'slaapkamer', naam: naamIn('Slaapkamer'), meter: 'sensor.slaapkamer_temperatuur' },
  { id: 'kinderkamer', naam: naamIn('Kinderkamer'), meter: 'sensor.kinderkamer_temperatuur' },
] as const;
/** Wanneer er iemand aanbelt. */
const BEZOEK: Readonly<Record<Klok['seizoen'], number>> = { zomer: 1000, winter: 885 };

/* ---- de standen op een moment ---- */

/** Wat er in de agenda's staat: over `dag` dagen, hoe laat (null is de hele dag) en wat. */
export const AFSPRAKEN: Readonly<Record<string, readonly { readonly dag: number; readonly uur: number | null; readonly tekst: string }[]>> = {
  'calendar.afval': [
    { dag: 1, uur: null, tekst: 'GFT' },
    { dag: 4, uur: null, tekst: 'Oud papier' },
    { dag: 8, uur: null, tekst: 'Restafval' },
  ],
  'calendar.gezin': [
    { dag: 0, uur: 19.5, tekst: 'Zwemles' },
    { dag: 1, uur: 15, tekst: 'Tandarts' },
    { dag: 3, uur: 18, tekst: 'Eten bij oma' },
    { dag: 6, uur: 10, tekst: 'Fietsen met vrienden' },
  ],
};

const LAMPEN = ['light.woonkamer_plafond', 'light.woonkamer_sfeer', 'light.keuken', 'light.hal', 'light.slaapkamer', 'light.kinderkamer', 'light.zolder', 'light.tuin', 'light.oprit'];
const NAMEN: Readonly<Record<string, string>> = Object.fromEntries([
  ...TOESTELLEN.flatMap((t) => t.entiteiten.map(([id, extra]) => [id, id.startsWith('light.') || id.startsWith('cover.') || id.startsWith('climate.') ? t.naam : `${t.naam} ${(extra?.original_name ?? '').toLowerCase()}`.trim()])),
  ['sensor.buiten_temperatuur', naamIn('Temperatuur buiten')],
  ['weather.thuis', naamIn('Thuis')],
  ['calendar.afval', naamIn('Afvalkalender')],
  ['calendar.gezin', naamIn('Gezin')],
  ['scene.woonkamer_avond', naamIn('Woonkamer Avond')],
  ['scene.woonkamer_helder', naamIn('Woonkamer Helder')],
]);

/** Hoe een entiteit heet. */
export const naamVan = (id: string): string => NAMEN[id] ?? id;

/** Een knop van de oude regeling, met zijn standaard ernaast (hand.ts kijkt daarnaar). */
const KNOPPEN: readonly (readonly [string, number, number, number])[] = [
  ['input_number.temp_nest_dag', 20.5, 12, 24],
  ['input_number.temp_nest_voorwarm', 19.5, 12, 24],
  ['input_number.temp_nest_eco', 16, 12, 24],
  ['input_number.temp_airco_woonkamer', 21, 16, 30],
  ['input_number.temp_airco_woonkamer_koelen', 23, 16, 30],
  ['input_number.temp_airco_zolder', 18, 16, 30],
  ['input_number.temp_airco_zolder_koelen', 23, 16, 30],
  ['input_number.badkamer_heat_off_temp_dag', 21, 16, 24],
  ['input_number.pv_klimaat_start_overschot_w', 1000, 0, 5000],
  ['input_number.pv_klimaat_stop_import_w', 50, 0, 2000],
];

/** Het weer als toestand van een weerentiteit; zon hangt van dag of nacht af. */
const WEER_TOESTAND: Readonly<Partial<Record<Weer, string>>> = { bewolkt: 'cloudy', regen: 'rainy', sneeuw: 'snowy' };

/**
 * De stroom op een fase (de fasekaart, besluit 302): het huis ongelijk over de
 * drie fasen, de auto op L1 (hij laadt op één fase), de zon gelijk verdeeld.
 */
export function faseStroom(fase: 1 | 2 | 3, huisW: number, autoW: number, zonW: number): number {
  const deel = fase === 1 ? 0.4 : fase === 2 ? 0.35 : 0.25;
  return Math.abs(huisW * deel + (fase === 1 ? autoW : 0) - zonW / 3) / 230;
}

/** Alle entiteiten van het voorbeeldhuis op het moment van `klok`, op tijdstip `nuMs`. Zonder `verloop`: een gewone dag. */
export function staten(klok: Klok, gezet: Ingrepen, nuMs: number, verloop?: Pick<Verloop, 'op' | 'begin' | 'gemiddeld'>): HaEntityState[] {
  const m: Moment = verloop ? verloop.op(klok.minuut) : moment(klok);
  // Wat de bezoeker zette geldt vanaf het moment dat hij het deed: schuif je de tijd terug, dan is het er nog niet.
  const ingrepen = { get: (id: string) => ingreepOp(gezet, id, klok.minuut) };
  const tijd = new Date(nuMs).toISOString();
  const lijst: HaEntityState[] = [];
  const zet = (entity_id: string, state: string | number, attributes: Record<string, unknown> = {}, sinds = tijd) => {
    const eigen = ingrepen.get(entity_id);
    lijst.push({
      entity_id,
      state: eigen?.state ?? String(state),
      attributes: { friendly_name: NAMEN[entity_id] ?? entity_id, ...attributes, ...(eigen?.attributes ?? {}) },
      last_changed: sinds,
      last_updated: tijd,
    });
  };
  /** Het tijdstip van minuut `min` van vandaag, of van gisteren als die nog moet komen. */
  const om = (min: number) => new Date(nuMs - (((klok.minuut - min) % 1440) + 1440) % 1440 * 60_000).toISOString();
  const winter = klok.seizoen === 'winter';
  const [op, onder] = ZON[klok.seizoen];

  // Klimaat: de standen komen uit het verloop, daar zit wat de bezoeker zette al in.
  const klimaat = (id: string, k: KlimaatStand, huidig: number, modes: string[]) => {
    const { temperature: _t, hvac_action: _a, ...eigen } = ingrepen.get(id)?.attributes ?? {};
    lijst.push({
      entity_id: id,
      state: k.stand,
      attributes: { friendly_name: NAMEN[id] ?? id, hvac_modes: modes, hvac_action: k.stand === 'off' ? 'off' : !k.bezig ? 'idle' : k.stand === 'heat' ? 'heating' : 'cooling', temperature: k.doel, current_temperature: Math.round(huidig * 10) / 10, min_temp: 7, max_temp: 30, target_temp_step: 0.5, ...eigen },
      last_changed: tijd,
      last_updated: tijd,
    });
  };
  /** Een radiatorknop: open zolang de kamer onder zijn doel is. */
  const radiator = (id: string, standaard: number, huidig: number) => {
    const i = ingrepen.get(id);
    const doel = Number(i?.attributes['temperature'] ?? standaard) || standaard;
    const uit = i?.state === 'off';
    klimaat(id, { stand: uit ? 'off' : 'heat', doel, bezig: !uit && m.verwarmt && huidig < doel }, huidig, ['off', 'heat']);
  };
  klimaat('climate.beneden', m.klimaat.warmtepomp, m.temp.woonkamer, ['off', 'heat']);
  klimaat('climate.air_conditioning_woonkamer', m.klimaat.airco, m.temp.woonkamer, ['off', 'heat', 'cool']);
  klimaat('climate.air_conditioning_zolder', m.klimaat.aircoZolder, m.temp.zolder, ['off', 'heat', 'cool']);
  radiator('climate.radiatorknop_zithoek', 21, m.temp.woonkamer - 0.3);
  radiator('climate.radiatorknop_eethoek', 19, m.temp.woonkamer - 1.4);
  klimaat('climate.thermostaat_badkamer', m.klimaat.badkamer, m.temp.badkamer, ['off', 'heat']);
  const watt = (id: string, w: number) => zet(id, w, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' });
  watt('sensor.warmtepomp_vermogen', m.warmtepompW);
  watt('sensor.airco_woonkamer_vermogen', m.aircoW || 4);
  watt('sensor.airco_zolder_vermogen', m.aircoZolderW || 3);
  watt('sensor.droger_vermogen', m.drogerW);
  watt('sensor.shelly_badkamer_vermogen', m.klimaat.badkamer.bezig ? 1138 : 0);
  // De tellers: hun stand hoort bij de meters van Energie.
  for (const [id, som] of Object.entries(TELLERS)) {
    const erbij = verloop ? (verloop.gemiddeld(verloop.begin, verloop.begin + klok.minuut * 60_000, som.som) * klok.minuut) / 60_000 : 0;
    zet(id, (som.stand + erbij).toFixed(2), { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing' });
  }

  // Meters per kamer.
  const temp = (id: string, c: number) => zet(id, c.toFixed(1), { unit_of_measurement: '°C', device_class: 'temperature', state_class: 'measurement' });
  const kachelAan = ingrepen.get('switch.stekker_kachel_tuinhuis')?.state === 'on';
  temp('sensor.woonkamer_temperatuur', m.temp.woonkamer);
  zet('sensor.woonkamer_luchtvochtigheid', winter ? 44 : 55, { unit_of_measurement: '%', device_class: 'humidity' });
  temp('sensor.keuken_temperatuur', m.temp.keuken);
  temp('sensor.badkamer_temperatuur', m.temp.badkamer);
  temp('sensor.slaapkamer_temperatuur', m.temp.slaapkamer);
  temp('sensor.kinderkamer_temperatuur', m.temp.kinderkamer);
  temp('sensor.zolder_temperatuur', m.temp.zolder);
  temp('sensor.buiten_temperatuur', m.buitenC);
  // In het tuinhuis blijft het 's nachts iets milder dan buiten.
  temp('sensor.heater_tuinhuis_temperature', m.buitenC + (kachelAan ? 9 : 1.4));
  const co2 = (id: string, ppm: number) => zet(id, ppm, { unit_of_measurement: 'ppm', device_class: 'carbon_dioxide', state_class: 'measurement' });
  co2('sensor.woonkamer_co2', m.co2.woonkamer);
  co2('sensor.slaapkamer_co2', m.co2.slaapkamer);
  zet('binary_sensor.zolder_beweging', 'off', { device_class: 'motion' });

  // Licht: 's avonds de woonkamer, de keuken en de tuin.
  const lampAan: Readonly<Record<string, boolean>> = {
    'light.woonkamer_plafond': m.lampen && klok.minuut < 1380,
    'light.woonkamer_sfeer': m.lampen && klok.minuut < 1380,
    'light.keuken': m.lampen && klok.minuut < 1320,
    'light.tuin': m.avond && klok.minuut > onder && klok.minuut < 1380,
    'light.oprit': !m.licht && (klok.minuut > onder || klok.minuut < op - 30),
  };
  for (const id of LAMPEN) {
    const aan = lampAan[id] ?? false;
    zet(id, aan ? 'on' : 'off', { supported_color_modes: ['color_temp', 'hs'], color_mode: 'color_temp', ...(aan ? { brightness: 190, color_temp_kelvin: 2700 } : {}), min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500 });
  }
  zet('scene.woonkamer_avond', '2026-01-01T19:00:00+00:00', { entity_id: ['light.woonkamer_plafond', 'light.woonkamer_sfeer'] });
  zet('scene.woonkamer_helder', '2026-01-01T07:00:00+00:00', { entity_id: ['light.woonkamer_plafond', 'light.woonkamer_sfeer', 'light.keuken'] });

  // Screens: dicht tegen de middagzon en 's avonds, omhoog bij een bui.
  for (const id of ['cover.screen_woonkamer', 'cover.screen_slaapkamer']) {
    const dicht = id === 'cover.screen_slaapkamer' ? m.screensDicht : !winter && m.weer === 'zon' && klok.minuut > 780 && klok.minuut < 1020;
    zet(id, dicht ? 'closed' : 'open', { current_position: dicht ? 0 : 100, supported_features: 15, device_class: 'shade' });
  }
  // Het gordijn: 's avonds en 's nachts dicht, overdag open (besluit 394).
  {
    const dicht = klok.minuut >= 1320 || klok.minuut < 420;
    zet('cover.gordijn_woonkamer', dicht ? 'closed' : 'open', { current_position: dicht ? 0 : 100, supported_features: 15, device_class: 'curtain' }, om(dicht ? 1320 : 420));
  }
  // De voordeur: even open als iemand thuiskomt; het raam van de slaapkamer 's ochtends een uur open om te luchten.
  {
    const deurOpen = klok.minuut >= 1060 && klok.minuut < 1067;
    zet('binary_sensor.voordeur', deurOpen ? 'on' : 'off', { device_class: 'door' }, om(deurOpen ? 1060 : 1067));
    const raamOpen = klok.minuut >= 450 && klok.minuut < 510;
    zet('binary_sensor.raam_slaapkamer', raamOpen ? 'on' : 'off', { device_class: 'window' }, om(raamOpen ? 450 : 510));
  }

  // De droger, op zon.
  // Hij staat klaar tot hij draait; daarna is hij klaar.
  const drogerGedaan = m.drogerKlaar;
  zet('binary_sensor.droger_op_afstand', !m.droger && !drogerGedaan ? 'on' : 'off', { device_class: 'running' });
  lijst.push({ entity_id: 'sensor.droger_status', state: m.droger ? 'Run' : drogerGedaan ? 'Finished' : 'Ready', attributes: { friendly_name: NAMEN['sensor.droger_status'] }, last_changed: tijd, last_updated: tijd });
  zet('sensor.droger_programmaduur', 168, { unit_of_measurement: 'min', device_class: 'duration' });
  zet('button.droger_start_pauze', 'unknown', {});
  // De kinderslotten (besluit 299): aan op de thermostaat, uit op de droger, tot iemand ze omzet.
  zet('switch.thermostaat_badkamer_kinderslot', ingrepen.get('switch.thermostaat_badkamer_kinderslot')?.state ?? 'on', {});
  zet('switch.droger_kinderslot', ingrepen.get('switch.droger_kinderslot')?.state ?? 'off', {});

  // Thuisbatterij, auto en laadpaal.
  zet('sensor.thuisbatterij_lading', m.batterijPct, { unit_of_measurement: '%', device_class: 'battery' });
  zet('sensor.thuisbatterij_vermogen', m.batterijW, { unit_of_measurement: 'W', device_class: 'power' });
  zet('sensor.auto_lading', m.autoPct, { unit_of_measurement: '%', device_class: 'battery' });
  zet('sensor.auto_bereik', Math.round(m.autoPct * 3.9), { unit_of_measurement: 'km', device_class: 'distance' });
  // 's Avonds is de auto even weg; om negen uur gaat de kabel er weer in.
  zet('binary_sensor.auto_stekker', m.autoWeg ? 'off' : 'on', { device_class: 'plug' }, m.autoWeg ? om(1110) : om(1260));
  zet('number.auto_laadgrens', AUTO_GRENS, { unit_of_measurement: '%', min: 50, max: 100, step: 5 });
  zet('device_tracker.auto', m.autoWeg ? 'not_home' : 'home', { source_type: 'gps' }, m.autoWeg ? om(1110) : om(1260));
  // Met de hand (besluit 262): de laadstroom en de schakelaar van de laadpaal zitten in het verloop.
  const laadA = m.autoA;
  const laadtNu = m.autoLaadt;
  const autoW = m.autoW;
  zet('number.laadpaal_laadstroom', laadA, { unit_of_measurement: 'A', min: 6, max: 16, step: 1, mode: 'slider' });
  zet('switch.laadpaal_laden', 'on', {});
  // De schakelaars (besluit 297): uit, tot iemand ze aanzet; klik-aan-klik-uit zegt zijn stand niet terug.
  for (const n of [1, 2, 3]) zet(`switch.heater_tuinhuis_switch${n}`, ingrepen.get(`switch.heater_tuinhuis_switch${n}`)?.state === 'on' ? 'on' : 'off', { assumed_state: true });
  for (const n of [1, 2, 3]) zet(`select.heater_tuinhuis_switch${n}_on`, n <= 2 ? 'registered' : 'unregistered', {});
  zet('sensor.nexblue_power', 0, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: 'NexBlue vermogen' });
  for (const l of [1, 2, 3]) zet(`sensor.nexblue_current_l${l}`, 0, { unit_of_measurement: 'A', device_class: 'current', state_class: 'measurement', friendly_name: `NexBlue stroom L${l}` });
  zet('sensor.nexblue_energy_total', 1284, { unit_of_measurement: 'kWh', device_class: 'energy', state_class: 'total_increasing', friendly_name: 'NexBlue totaal' });
  zet('sensor.nexblue_charging_state', 'Idle', { friendly_name: 'NexBlue stand' });
  zet('switch.stekker_kachel_tuinhuis', kachelAan ? 'on' : 'off', {});
  zet('sensor.stekker_kachel_tuinhuis_vermogen', kachelAan ? 1850 : 0, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' });
  zet('switch.shelly1minig3_tuin', ingrepen.get('switch.shelly1minig3_tuin')?.state === 'on' ? 'on' : 'off', {});
  zet('switch.ac_0x01a2b3c4_1', ingrepen.get('switch.ac_0x01a2b3c4_1')?.state === 'on' ? 'on' : 'off', { assumed_state: true });
  // De ontvochtiger op een slimme stekker: uit, tot iemand hem aanzet (met de hand, besluit 265).
  const ontvochtigerAan = ingrepen.get('switch.ontvochtiger')?.state === 'on';
  zet('switch.ontvochtiger', 'off', {});
  zet('sensor.ontvochtiger_vermogen', ontvochtigerAan ? 380 : 0, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' });
  zet('binary_sensor.auto_laadt', laadtNu ? 'on' : 'off', { device_class: 'battery_charging' });
  zet('sensor.laadpaal_vermogen', autoW, { unit_of_measurement: 'W', device_class: 'power' });
  zet('sensor.laadpaal_stroom_l1', laadtNu ? laadA + 0.1 : 0, { unit_of_measurement: 'A', device_class: 'current' });
  zet('sensor.laadpaal_status', laadtNu ? 'charging' : m.autoWeg ? 'disconnected' : m.autoPct >= AUTO_GRENS ? 'completed' : ingrepen.get('switch.laadpaal_laden')?.state === 'off' ? 'paused' : 'connected', {});

  // Het net: wat het huis vraagt, min de zon, min de batterij.
  const netW = Math.round(m.huisW + autoW + m.batterijW - m.zonW);
  zet('sensor.p1_vermogen', netW, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' });
  for (const f of [1, 2, 3] as const) {
    zet(`sensor.p1_stroom_fase_${f}`, faseStroom(f, m.huisW + m.batterijW, autoW, m.zonW).toFixed(1), { unit_of_measurement: 'A', device_class: 'current' });
    zet(`sensor.p1_spanning_fase_${f}`, 231, { unit_of_measurement: 'V', device_class: 'voltage' });
  }
  zet('sensor.omvormer_vermogen', m.zonW, { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' });

  // De zon, het weer, de deurbel.
  const elevatie = Math.round(m.zonHoogte * (winter ? 18 : 60));
  zet('sun.sun', m.licht ? 'above_horizon' : 'below_horizon', { elevation: elevatie, azimuth: Math.round(90 + 180 * m.zonStand), rising: m.zonStand < 0.5 });
  const nat = m.weer === 'regen' || m.weer === 'sneeuw';
  zet('calendar.afval', 'off');
  zet('calendar.gezin', 'off');
  zet('weather.thuis', WEER_TOESTAND[m.weer] ?? (m.licht ? 'sunny' : 'clear-night'), {
    temperature: m.buitenC,
    humidity: nat ? 93 : winter ? 85 : 60,
    wind_speed: nat ? 24 : 12,
    cloud_coverage: m.weer === 'zon' ? 10 : m.weer === 'bewolkt' ? 85 : 100,
    precipitation: m.weer === 'regen' ? 2.4 : m.weer === 'sneeuw' ? 1.2 : 0,
  });
  zet('camera.deurbel', 'idle', { access_token: 'voorbeeld', entity_picture: '/api/camera_proxy/camera.deurbel' });
  // Eén keer per dag belt er iemand aan, een minuut lang.
  zet('binary_sensor.deurbel_bezoeker', klok.minuut === BEZOEK[klok.seizoen] ? 'on' : 'off', { device_class: 'occupancy' });

  // De bewoners, de modus en de knoppen van de oude regeling.
  zet('person.sam', 'home', { user_id: 'voorbeeld-sam', device_trackers: ['device_tracker.telefoon_sam'] });
  zet('person.noa', klok.minuut > 510 && klok.minuut < 1050 && !winter ? 'not_home' : 'home', { user_id: 'voorbeeld-noa', device_trackers: ['device_tracker.telefoon_noa'] });
  zet('input_select.verwarming_modus', 'automatisch', { options: ['automatisch', 'dag', 'nacht', 'voorverwarmen', 'afwezig', 'vakantie', 'handmatig'] });
  zet('input_select.verwarming_modus_actief', klok.minuut >= 1320 || klok.minuut < 360 ? 'nacht' : klok.minuut < 420 ? 'voorverwarmen' : 'dag', {});
  zet('input_select.koel_strategie', winter ? 'uit' : 'automatisch', { options: ['uit', 'automatisch', 'Handmatig koelen'] });
  zet('timer.verwarming_handmatig', 'idle', {});
  zet('sensor.airco_assist_reden', m.koelt ? 'koelen op zon' : 'geen', {});
  for (const [id, waarde, min, max] of KNOPPEN) {
    zet(id, waarde, { min, max, step: id.includes('_w') && !id.includes('woonkamer') ? 50 : 0.5 });
    zet(`${id}_standaard`, waarde, { min, max, step: 0.5 });
  }
  return lijst;
}
