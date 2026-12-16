/*
 * Besluit 394 (kwaliteitsronde 3, blok 7e): ramen en deuren met een sensor, en gordijnen, rolluiken en rolgordijnen
 * met hun eigen soort. Alleen kijken en zelf bedienen: de regeling doet er niets mee, het thermisch model telt de
 * kwartieren met een open raam of deur in een zone niet mee.
 */
import { describe, expect, it } from 'vitest';

import { openingSoortVan, zonweringSoortVan } from '../src/web/house-apparaat.js';
import { openingNaarBuiten } from '../src/web/huistekening.js';
import { buildHouse, knownForLayout, proposeLayout } from '../src/web/house.js';
import { validateLayout, type Layout } from '../src/web/layout.js';
import { nuTeDoen, OPEN_NU_MIN } from '../src/web/tedoen.js';
import { nuZinnen } from '../src/web/routes/tedoen.js';
import { leerThermisch, type ThermischMoment } from '../src/web/thermisch.js';
import { registers, snapshot, states } from './house-fixture.js';
import { exampleSite } from './site.js';

const config = exampleSite;
const basis = states.get('cover.screen')!;
const badkamer = registers.areas.find((x) => x.name === 'Badkamer')!.area_id;
const SINDS = '2026-12-10T08:00:00.000Z';

/** Het huis met een raam, een deur en een gordijn in de badkamer, en wat Home Assistant ervan zegt. */
function metRamen(gordijnKlasse = 'curtain', raamOpen = true, gordijnNaam = 'Gordijn badkamer') {
  const reg = {
    ...registers,
    devices: [
      ...registers.devices,
      { id: 'd-raam', area_id: badkamer, name: 'Raam badkamer', name_by_user: null, manufacturer: 'Aqara', model: 'MCCGQ11LM' },
      { id: 'd-deur', area_id: badkamer, name: 'Deur badkamer', name_by_user: null, manufacturer: 'Aqara', model: 'MCCGQ11LM' },
      { id: 'd-gordijn', area_id: badkamer, name: gordijnNaam, name_by_user: null, manufacturer: 'IKEA', model: 'PRAKTLYSING' },
    ],
    entities: [
      ...registers.entities,
      { entity_id: 'binary_sensor.raam_badkamer', device_id: 'd-raam', platform: 'zha', original_device_class: 'window' },
      { entity_id: 'binary_sensor.deur_badkamer', device_id: 'd-deur', platform: 'zha', original_device_class: 'door' },
      // Een sensor met een andere klasse is geen raam.
      { entity_id: 'binary_sensor.raam_badkamer_trilling', device_id: 'd-raam', platform: 'zha', original_device_class: 'vibration' },
      { entity_id: 'cover.gordijn', device_id: 'd-gordijn', platform: 'zha' },
    ],
  };
  const st = new Map(states);
  st.set('binary_sensor.raam_badkamer', { ...basis, entity_id: 'binary_sensor.raam_badkamer', state: raamOpen ? 'on' : 'off', last_changed: SINDS, attributes: { friendly_name: 'Raam badkamer', device_class: 'window' } });
  st.set('binary_sensor.deur_badkamer', { ...basis, entity_id: 'binary_sensor.deur_badkamer', state: 'unavailable', last_changed: SINDS, attributes: { friendly_name: 'Deur badkamer', device_class: 'door' } });
  st.set('binary_sensor.raam_badkamer_trilling', { ...basis, entity_id: 'binary_sensor.raam_badkamer_trilling', state: 'off', attributes: { friendly_name: 'Trilling', device_class: 'vibration' } });
  st.set('cover.gordijn', { ...basis, entity_id: 'cover.gordijn', state: 'open', attributes: { friendly_name: gordijnNaam, device_class: gordijnKlasse, current_position: 40, supported_features: 15 } });
  return { reg, st };
}
const apparaten = (h: ReturnType<typeof buildHouse>) => h.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten);

describe('ramen en deuren (besluit 394)', () => {
  it('kent de klassen van Home Assistant', () => {
    expect(['door', 'window', 'opening', 'garage_door', 'motion', undefined].map(openingSoortVan)).toEqual(['deur', 'raam', 'raam', 'garage', null, null]);
  });

  it('zet een raam- of deursensor in de kamer van zijn gebied, open of dicht en sinds wanneer', () => {
    const { reg, st } = metRamen();
    const h = buildHouse(config, reg, st, snapshot);
    const raam = apparaten(h).find((d) => d.id === 'binary_sensor.raam_badkamer')!;
    expect([raam.soort, raam.stand, raam.standCode, raam.aan, raam.opening]).toEqual(['opening', 'open', 'open', true, { soort: 'raam', open: true, sindsMs: Date.parse(SINDS) }]);
    const kamer = h.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.id === 'binary_sensor.raam_badkamer'))!;
    expect(kamer.naam).toBe('Badkamer');
    // Zonder verbinding is hij niet open.
    const deur = apparaten(h).find((d) => d.id === 'binary_sensor.deur_badkamer')!;
    expect([deur.stand, deur.opening?.open, deur.opening?.soort]).toEqual(['geen verbinding', false, 'deur']);
    expect(apparaten(h).some((d) => d.id === 'binary_sensor.raam_badkamer_trilling')).toBe(false);
  });

  it('zet een raam of deur die een half uur openstaat bij Zelf doen, en zegt het de assistent', () => {
    const { reg, st } = metRamen();
    const h = buildHouse(config, reg, st, snapshot);
    const net = nuTeDoen(h, [], Date.parse(SINDS) + (OPEN_NU_MIN - 1) * 60_000, 'Europe/Amsterdam');
    expect(net.filter((x) => x.soort === 'open')).toEqual([]);
    const lang = nuTeDoen(h, [], Date.parse(SINDS) + OPEN_NU_MIN * 60_000, 'Europe/Amsterdam');
    expect(lang.filter((x) => x.soort === 'open').map((x) => [x.naam, x.soort === 'open' && x.kamer])).toEqual([['Raam badkamer', 'Badkamer']]);
    expect(nuZinnen(lang, 'nl')).toContain('Raam badkamer staat al een half uur of langer open.');
    // Dicht: weg.
    const dicht = metRamen('curtain', false);
    expect(nuTeDoen(buildHouse(config, dicht.reg, dicht.st, snapshot), [], Date.parse(SINDS) + 3 * 3_600_000, 'Europe/Amsterdam').filter((x) => x.soort === 'open')).toEqual([]);
  });
});

describe('gordijnen, rolluiken en rolgordijnen (besluit 394)', () => {
  it('herkent een gordijn en een rolluik; een screen dat shade of blind heet, blijft een screen', () => {
    expect(['curtain', 'shutter', 'awning', 'shade', 'blind', undefined].map((k) => zonweringSoortVan(k))).toEqual(['gordijn', 'rolluik', 'zonnescherm', 'screen', 'screen', 'screen']);
  });

  it('laat de naam voorgaan: een Somfy io-screen heet shutter, een gordijn of zonnescherm meldt vaak geen klasse', () => {
    // Somfy io (Overkiz): een screen met een rolluikmotor.
    expect(zonweringSoortVan('shutter', 'Screen klein', 'RollerShutter')).toBe('screen');
    expect(zonweringSoortVan('shutter', 'Slaapkamer voor', 'RollerShutter')).toBe('rolluik');
    // Zigbee2MQTT: een gordijnmotor zonder klasse, op naam of op het type.
    expect(zonweringSoortVan(undefined, 'Gordijnrail achter', 'Curtain controller C3 (ZNCLDJ01LM)')).toBe('gordijn');
    expect(zonweringSoortVan(undefined, 'Woonkamer achter', 'Curtain controller C3 (ZNCLDJ01LM)')).toBe('gordijn');
    // Somfy RTS: een zonnescherm zonder klasse.
    expect(zonweringSoortVan(undefined, 'Zonnescherm achter')).toBe('zonnescherm');
    expect(zonweringSoortVan('shutter', 'Markies keuken')).toBe('zonnescherm');
    // Een rolgordijn is geen gordijn; awning blijft altijd een zonnescherm.
    expect(zonweringSoortVan('shade', 'Rolgordijn zolder')).toBe('rolgordijn');
    expect(zonweringSoortVan('awning', 'Screen terras')).toBe('zonnescherm');
    expect(zonweringSoortVan('curtain', 'Rolluik slaapkamer')).toBe('rolluik');
  });

  it('maakt van een zonnescherm op naam een zonnescherm, met uitgevouwen en ingeklapt', () => {
    const { reg, st } = metRamen('', true, 'Zonnescherm achter');
    const z = apparaten(buildHouse(config, reg, st, snapshot)).find((d) => d.id === 'cover.gordijn')!;
    expect([z.scherm?.zonnescherm, z.scherm?.soort, z.stand]).toEqual([true, undefined, '40% uitgevouwen']);
  });

  it('geeft een gordijn zijn soort, dubbel tot je iets anders kiest', () => {
    const { reg, st } = metRamen();
    const gordijn = apparaten(buildHouse(config, reg, st, snapshot)).find((d) => d.id === 'cover.gordijn')!;
    expect([gordijn.soort, gordijn.stand, gordijn.scherm?.soort, gordijn.scherm?.opent, gordijn.scherm?.soortGekozen]).toEqual(['screen', '60% dicht', 'gordijn', 'dubbel', undefined]);
    const shade = metRamen('shade', true, 'Raambekleding badkamer');
    const scherm = apparaten(buildHouse(config, shade.reg, shade.st, snapshot)).find((d) => d.id === 'cover.gordijn')!;
    expect([scherm.scherm?.soort, scherm.scherm?.opent]).toEqual([undefined, undefined]);
  });

  it('neemt de soort en hoe een gordijn opengaat over uit de indeling; een zonnescherm blijft een zonnescherm', () => {
    const { reg, st } = metRamen('shade');
    const voorstel = proposeLayout(config, reg, st);
    const kamer = voorstel.kamers.find((k) => k.naam === 'Badkamer')!;
    const layout: Layout = { ...voorstel, apparaten: { ...voorstel.apparaten, 'cover.gordijn': { kamer: kamer.id, zone: null, zonwering: 'gordijn', opent: 'links' } } };
    const gordijn = apparaten(buildHouse(config, reg, st, snapshot, layout)).find((d) => d.id === 'cover.gordijn')!;
    expect([gordijn.scherm?.soort, gordijn.scherm?.opent, gordijn.scherm?.soortGekozen]).toEqual(['gordijn', 'links', true]);
    // Een rolgordijn gekozen: geen opent.
    const rol = apparaten(buildHouse(config, reg, st, snapshot, { ...layout, apparaten: { ...layout.apparaten, 'cover.gordijn': { kamer: kamer.id, zone: null, zonwering: 'rolgordijn', opent: 'links' } } })).find((d) => d.id === 'cover.gordijn')!;
    expect([rol.scherm?.soort, rol.scherm?.opent]).toEqual(['rolgordijn', undefined]);
    // Een zonnescherm (awning) blijft er een, wat er ook gekozen is.
    const z = new Map(st);
    z.set('cover.gordijn', { ...st.get('cover.gordijn')!, attributes: { ...st.get('cover.gordijn')!.attributes, device_class: 'awning' } });
    const luifel = apparaten(buildHouse(config, reg, z, snapshot, layout)).find((d) => d.id === 'cover.gordijn')!;
    expect([luifel.scherm?.zonnescherm, luifel.scherm?.soort, luifel.scherm?.soortGekozen]).toEqual([true, undefined, undefined]);
  });

  it('bewaart de soort en hoe hij opengaat in de indeling; iets onbekends valt weg, dubbel is de standaard', () => {
    const { reg, st } = metRamen();
    const voorstel = proposeLayout(config, reg, st);
    const kamer = voorstel.kamers.find((k) => k.naam === 'Badkamer')!;
    const known = knownForLayout(config, reg, st);
    const lees = (extra: Record<string, unknown>) => {
      const r = validateLayout({ ...voorstel, apparaten: { 'cover.gordijn': { kamer: kamer.id, zone: null, ...extra } } }, known);
      if (!r.ok) throw new Error(r.reden);
      return r.layout.apparaten['cover.gordijn'];
    };
    expect(lees({ zonwering: 'rolluik', opent: 'rechts' })).toEqual({ kamer: kamer.id, zone: null, zonwering: 'rolluik', opent: 'rechts' });
    expect(lees({ zonwering: 'luik', opent: 'dubbel' })).toEqual({ kamer: kamer.id, zone: null });
  });
});

describe('het thermisch model met een open raam (besluit 394)', () => {
  const BUITEN = 5;
  const K = 0.01;
  /** Een kamer die 's nachts afkoelt en overdag zon krijgt; vanaf dag 10 staat 's nachts een raam open en koelt hij veel sneller. */
  function logboek(dagen: number, metOpen: boolean): ThermischMoment[] {
    const uit: ThermischMoment[] = [];
    let T = 20;
    const start = Date.UTC(2026, 9, 1);
    for (let m = 0; m < dagen * 24 * 60; m++) {
      const dag = Math.floor(m / 1440);
      const uur = Math.floor(m / 60) % 24;
      const open = dag >= 10 && uur >= 1 && uur < 5;
      // Overdag zon: dan stijgt de kamer weer, en is elke nacht een rustig stuk om van te leren.
      const zonKw = uur >= 10 && uur < 15 ? 2 : 0;
      uit.push({ tMs: start + m * 60_000, zones: [{ id: 'kamer', temperatureC: Math.round(T * 100) / 100 }], observed: {}, outdoorC: BUITEN, solarW: zonKw * 1000, ...(open && metOpen ? { openZones: ['kamer'] } : {}) });
      T += (-(open ? 10 * K : K) * (T - BUITEN) + 0.3 * zonKw) / 60;
    }
    return uit;
  }
  const ZONES = [{ id: 'kamer', naam: 'Kamer', apparaten: [] }];

  it('telt de kwartieren met een open raam niet mee', () => {
    const zonder = leerThermisch(logboek(20, true), ZONES, Date.UTC(2026, 9, 21)).zones[0]!;
    expect(zonder.k).toBeCloseTo(K, 2);
    // Ziet het logboek het raam niet, dan leert het een huis dat warmte slechter vasthoudt dan het doet.
    const met = leerThermisch(logboek(20, false), ZONES, Date.UTC(2026, 9, 21)).zones[0]!;
    expect(met.k!).toBeGreaterThan(zonder.k! * 1.2);
  });
});

/*
 * Besluit 403: sensoren als eigen soort bij Apparaten, een raam- of deursensor op een deur of raam in Je huis, en
 * alleen een raam of een deur naar buiten telt bij het leren.
 */
describe('sensoren (besluit 403)', () => {
  /** De voordeur van Ricardo: een SONOFF zonder gebied, met de klasse alleen van de fabrikant. */
  function metVoordeur() {
    const { reg, st } = metRamen();
    const r = {
      ...reg,
      devices: [...reg.devices, { id: 'd-vd', area_id: null, name: 'Sensor voordeur', name_by_user: null, manufacturer: 'SONOFF', model: 'Contact sensor' }],
      entities: [...reg.entities, { entity_id: 'binary_sensor.sensor_voordeur_contact', device_id: 'd-vd', platform: 'mqtt', area_id: null, device_class: null, original_device_class: 'door' }],
    };
    const s = new Map(st);
    s.set('binary_sensor.sensor_voordeur_contact', { ...basis, entity_id: 'binary_sensor.sensor_voordeur_contact', state: 'off', attributes: { friendly_name: 'Sensor voordeur Deur', device_class: 'door' } });
    return { reg: r, st: s };
  }

  it('zet een deursensor zonder gebied bij nog zonder kamer, als sensor met zijn stand', () => {
    const { reg, st } = metVoordeur();
    const h = buildHouse(config, reg, st, snapshot);
    const vd = h.zonderRuimte.find((d) => d.id === 'binary_sensor.sensor_voordeur_contact')!;
    expect([vd.soort, vd.sensor, vd.opening?.soort, vd.opening?.open]).toEqual(['opening', true, 'deur', false]);
    // Een raamsensor in een kamer is ook een sensor.
    expect(apparaten(h).find((d) => d.id === 'binary_sensor.raam_badkamer')?.sensor).toBe(true);
  });

  it('noemt een meter in een apparaat dat iets bedient geen sensor', () => {
    const { reg, st } = metRamen();
    const r = {
      ...reg,
      devices: [...reg.devices, { id: 'd-shelly', area_id: badkamer, name: 'Schakelaar screen', name_by_user: null, manufacturer: 'Shelly', model: '2PM' }],
      entities: [...reg.entities, { entity_id: 'switch.schakelaar_screen', device_id: 'd-shelly', platform: 'shelly' }, { entity_id: 'sensor.schakelaar_screen_temperatuur', device_id: 'd-shelly', platform: 'shelly', original_device_class: 'temperature' }],
    };
    const s = new Map(st);
    s.set('sensor.schakelaar_screen_temperatuur', { ...basis, entity_id: 'sensor.schakelaar_screen_temperatuur', state: '31.2', attributes: { device_class: 'temperature' } });
    const d = apparaten(buildHouse(config, r, s, snapshot)).find((x) => x.id === 'sensor.schakelaar_screen_temperatuur');
    expect(d?.soort).toBe('meter');
    expect(d?.sensor).toBeUndefined();
    // Een afstandsbediening met een thermometer ook niet; een led als instelling maakt een bewegingssensor niets anders.
    const r2 = {
      ...reg,
      devices: [...reg.devices, { id: 'd-somfy', area_id: badkamer, name: 'Schakelaar screen', name_by_user: null, manufacturer: 'Somfy', model: 'RemoteController' }, { id: 'd-hue', area_id: badkamer, name: 'Bewegingssensor', name_by_user: null, manufacturer: 'Philips', model: 'Hue motion sensor' }],
      entities: [...reg.entities, { entity_id: 'sensor.somfy_temperatuur', device_id: 'd-somfy', platform: 'mqtt', original_device_class: 'temperature' }, { entity_id: 'sensor.hue_temperatuur', device_id: 'd-hue', platform: 'mqtt', original_device_class: 'temperature' }, { entity_id: 'switch.hue_led', device_id: 'd-hue', platform: 'mqtt', entity_category: 'config' }],
    };
    const s2 = new Map(st);
    for (const id of ['sensor.somfy_temperatuur', 'sensor.hue_temperatuur']) s2.set(id, { ...basis, entity_id: id, state: '20.5', attributes: { device_class: 'temperature' } });
    const h2 = apparaten(buildHouse(config, r2, s2, snapshot));
    expect([h2.find((x) => x.id === 'sensor.somfy_temperatuur')?.sensor, h2.find((x) => x.id === 'sensor.hue_temperatuur')?.sensor]).toEqual([undefined, true]);
  });

  it('zet de deur van een droger niet als deur in de kamer', () => {
    const { reg, st } = metRamen();
    // De Bosch-droger van Ricardo via Home Connect: een deur met de klasse door, naast een schakelaar.
    const r = {
      ...reg,
      devices: [...reg.devices, { id: 'd-droger', area_id: badkamer, name: 'Wasdroger', name_by_user: null, manufacturer: 'BSH', model: 'WTX87MWIN' }, { id: 'd-vaat', area_id: badkamer, name: 'Vaatwasser', name_by_user: null, manufacturer: 'BSH', model: 'SMV' }],
      entities: [
        ...reg.entities,
        { entity_id: 'switch.wasdroger_aan', device_id: 'd-droger', platform: 'home_connect' },
        { entity_id: 'binary_sensor.wasdroger_deur', device_id: 'd-droger', platform: 'home_connect', original_device_class: 'door' },
        // Ook zonder iets om te bedienen: Home Connect is witgoed.
        { entity_id: 'binary_sensor.vaatwasser_deur', device_id: 'd-vaat', platform: 'home_connect', original_device_class: 'door' },
      ],
    };
    const s = new Map(st);
    for (const id of ['binary_sensor.wasdroger_deur', 'binary_sensor.vaatwasser_deur']) s.set(id, { ...basis, entity_id: id, state: 'off', attributes: { device_class: 'door' } });
    const h = buildHouse(config, r, s, snapshot);
    const ids = [...apparaten(h), ...h.zonderRuimte].map((d) => d.id);
    expect(ids).not.toContain('binary_sensor.wasdroger_deur');
    expect(ids).not.toContain('binary_sensor.vaatwasser_deur');
    // De raamsensor in dezelfde kamer blijft.
    expect(ids).toContain('binary_sensor.raam_badkamer');
  });

  it('weet of een deur naar buiten gaat', () => {
    // Twee kamers naast elkaar: 0-4 en 4-8 meter, 5 meter diep.
    const ruimtes = [{ kamer: 'a', vakken: [[0, 0, 4, 5] as const] }, { kamer: 'b', vakken: [[4, 0, 4, 5] as const] }];
    expect(openingNaarBuiten(ruimtes, { soort: 'deur', as: 'u', op: 4, van: 1, tot: 2 })).toBe(false);
    expect(openingNaarBuiten(ruimtes, { soort: 'deur', as: 'v', op: 0, van: 1, tot: 2 })).toBe(true);
    expect(openingNaarBuiten(ruimtes, { soort: 'schuifpui', as: 'u', op: 8, van: 1, tot: 3 })).toBe(true);
    // Een raam en de voordeur altijd; zonder tekening ook.
    expect(openingNaarBuiten(ruimtes, { soort: 'raam', as: 'u', op: 4, van: 1, tot: 2 })).toBe(true);
    expect(openingNaarBuiten(undefined, { soort: 'deur', as: 'u', op: 4, van: 1, tot: 2 })).toBe(true);
  });

  it('bewaart een sensor op een deur en zegt of die naar buiten gaat', () => {
    const { reg, st } = metVoordeur();
    const voorstel = proposeLayout(config, reg, st);
    const kamer = voorstel.kamers.find((k) => k.naam === 'Badkamer')!;
    const etage = kamer.etage;
    const known = knownForLayout(config, reg, st);
    const plattegrond = { [etage]: [{ kamer: kamer.id, vakken: [[0, 0, 4, 5]] }, { naam: 'Gang', vakken: [[4, 0, 2, 5]] }] };
    const openingen = { [etage]: [{ id: 'o1', soort: 'voordeur', as: 'v', op: 0, van: 1, tot: 2 }, { id: 'o2', soort: 'deur', as: 'u', op: 4, van: 1, tot: 2 }] };
    const sensor = (raam: string) => ({ kamer: kamer.id, zone: null, plek: { etage, u: 1.5, v: 0.2 }, raam });
    const r = validateLayout({ ...voorstel, plattegrond, openingen, apparaten: { ...voorstel.apparaten, 'binary_sensor.sensor_voordeur_contact': sensor('o1') } }, known);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.layout.apparaten['binary_sensor.sensor_voordeur_contact']?.raam).toBe('o1');
    const vd = apparaten(buildHouse(config, reg, st, snapshot, r.layout)).find((d) => d.id === 'binary_sensor.sensor_voordeur_contact')!;
    expect(vd.opening?.bij).toEqual({ id: 'o1', soort: 'voordeur', naarBuiten: true });
    // Op de deur naar de gang: een binnendeur.
    const binnen = validateLayout({ ...r.layout, apparaten: { ...r.layout.apparaten, 'binary_sensor.sensor_voordeur_contact': sensor('o2') } }, known);
    expect(binnen.ok && apparaten(buildHouse(config, reg, st, snapshot, binnen.layout)).find((d) => d.id === 'binary_sensor.sensor_voordeur_contact')?.opening?.bij?.naarBuiten).toBe(false);
    // Een deur die er niet is, valt weg.
    const weg = validateLayout({ ...r.layout, apparaten: { ...r.layout.apparaten, 'binary_sensor.sensor_voordeur_contact': sensor('o9') } }, known);
    expect(weg.ok && weg.layout.apparaten['binary_sensor.sensor_voordeur_contact']?.raam).toBeUndefined();
  });
});
