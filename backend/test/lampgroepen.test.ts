/**
 * Lampgroepen: zitten lampen in een groep, dan staat de groep in het huis en
 * de losse lampen niet (lampgroepen.ts). Voor elk merk, en zonder dat een keuze
 * van de bewoner verdwijnt.
 */
import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import type { HaRegistryEntity } from '../src/adapters/homeassistant/discovery.js';
import { buildHouse, knownForLayout, lampsFor, proposeLayout, type HouseRegisters, type HouseReport } from '../src/web/house.js';
import type { GroepGeheugen } from '../src/web/lampgroepen.js';
import { validateLayout, type Layout } from '../src/web/layout.js';
import { LightSwitch } from '../src/web/lights.js';
import { Herinneringen } from '../src/web/tedoen.js';
import { exampleSite } from './site.js';

const config = { ...exampleSite, schedule: { ...exampleSite.schedule, eveningExtensionLights: [] } };

const gebied = (area_id: string, name: string) => ({ area_id, name, floor_id: 'bg' });
const GEBIEDEN = [gebied('keuken', 'Keuken'), gebied('overkapping', 'Overkapping'), gebied('woonkamer', 'Woonkamer'), gebied('hal', 'Hal')];

interface Bouw {
  readonly registers: HouseRegisters;
  readonly states: Map<string, HaEntityState>;
  lamp(id: string, area: string | null, extra?: Partial<HaRegistryEntity>): string;
  groep(id: string, naam: string, attributes: Record<string, unknown>, extra?: Partial<HaRegistryEntity>): string;
}
function bouw(areas = GEBIEDEN): Bouw {
  const entities: HaRegistryEntity[] = [];
  const states = new Map<string, HaEntityState>();
  const zet = (entity_id: string, naam: string, attributes: Record<string, unknown>) =>
    states.set(entity_id, { entity_id, state: 'off', attributes: { friendly_name: naam, ...attributes }, last_changed: '2026-11-28T08:00:00Z', last_updated: '2026-11-28T08:00:00Z' });
  return {
    registers: { floors: [{ floor_id: 'bg', name: 'Begane grond', level: 0 }], areas, devices: [], entities },
    states,
    lamp(id, area, extra = {}) {
      entities.push({ entity_id: `light.${id}`, device_id: null, area_id: area, platform: 'hue', ...extra });
      zet(`light.${id}`, id, { supported_color_modes: ['color_temp'] });
      return `light.${id}`;
    },
    groep(id, naam, attributes, extra = {}) {
      entities.push({ entity_id: `light.${id}`, device_id: null, area_id: null, platform: 'hue', ...extra });
      zet(`light.${id}`, naam, attributes);
      return `light.${id}`;
    },
  };
}
const hue = (soort: 'room' | 'zone', leden: readonly string[]) => ({ is_hue_group: true, hue_type: soort, lights: leden.map((x) => x.slice(6)), entity_id: leden });
const huis = (b: Bouw, layout: Layout | null = null, inGebruik: readonly string[] = []): HouseReport =>
  buildHouse(config, b.registers, b.states, null, layout, undefined, undefined, null, undefined, 'nl', [], [], new Set(inGebruik));
const apparaten = (h: HouseReport) => h.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten.map((a) => ({ ...a, kamer: r.id })));
const lampen = (h: HouseReport) => [...apparaten(h), ...h.zonderRuimte].filter((d) => d.soort === 'licht').map((d) => d.id).sort();
/** Zoals Je huis hem bewaart: elk apparaat met zijn kamer, ook als niemand die koos. */
const bewaard = (b: Bouw, extra: Partial<Layout> = {}, apart: Layout['apparaten'] = {}): Layout => {
  const basis = proposeLayout(config, b.registers, b.states);
  const uitHa = Object.fromEntries(b.registers.entities.filter((e) => e.area_id && basis.kamers.some((k) => k.haGebied === e.area_id)).map((e) => [e.entity_id, { kamer: basis.kamers.find((k) => k.haGebied === e.area_id)!.id, zone: null }]));
  return { ...basis, ...extra, apparaten: { ...uitHa, ...apart } };
};
/** Drie keukenspots met een Hue-kamer en een zone om dezelfde lampen, zoals in een proefhuis. */
function keuken(): { b: Bouw; spots: string[] } {
  const b = bouw();
  const spots = [1, 2, 3].map((n) => b.lamp(`spot_${n}`, 'keuken'));
  b.groep('keuken', 'Keuken', hue('room', spots));
  b.groep('spots_keuken', 'Spots keuken', hue('zone', spots));
  return { b, spots };
}

describe('een groep in plaats van zijn losse lampen', () => {
  it('toont het proefhuis met vier groepen en drie losse lampen, in plaats van zestien lampen', () => {
    const b = bouw();
    const spots = [1, 2, 3].map((n) => b.lamp(`spot_${n}`, 'keuken'));
    const terras = [1, 2, 3, 4, 6].map((n) => b.lamp(`terraslamp_${n}`, 'overkapping'));
    terras.push(b.lamp('terraslamp_5', null));
    const sfeer = [1, 2, 3].map((n) => b.lamp(`sfeerlamp_${n}`, 'woonkamer'));
    const kast = b.lamp('ledstrip', 'woonkamer');
    const plafond = b.lamp('plafondlamp', 'woonkamer');
    const gang = b.lamp('gang', 'hal');
    const overloop = b.lamp('overloop', 'hal');
    b.groep('keuken', 'Keuken', hue('room', spots));
    b.groep('spots_keuken', 'Spots keuken', hue('zone', spots));
    b.groep('terras', 'Terras', hue('room', terras));
    b.groep('terras_2', 'Terras', hue('zone', terras));
    b.groep('sfeer', 'Sfeerverlichting', hue('room', [...sfeer, kast]));
    b.groep('sfeer_2', 'Sfeerverlichting', hue('zone', [...sfeer, kast]));
    b.groep('kast', 'Kast woonkamer', hue('zone', [kast]));
    b.groep('woonkamer_hue', 'Woonkamer', hue('room', [plafond]));
    b.groep('gang_hue', 'Gang', hue('room', [gang]));
    b.groep('trap_hue', 'Trap', hue('room', [overloop]));
    b.groep('beneden', 'Beneden', hue('zone', [...sfeer, kast, plafond, gang]));
    const verwacht = ['light.gang', 'light.kast', 'light.overloop', 'light.plafondlamp', 'light.sfeer_2', 'light.spots_keuken', 'light.terras_2'];
    expect(lampen(huis(b))).toEqual(verwacht);

    // Ook met de indeling die er al stond, met een kamer van een gebied dat in Home Assistant weg is.
    const basis = proposeLayout(config, b.registers, b.states);
    const oud = bewaard(b, { kamers: [...basis.kamers, { id: 'terras', naam: 'Terras', etage: 'buiten', zones: [], regelzone: null, haGebied: 'terras' }] }, { 'light.terraslamp_5': { kamer: 'terras', zone: null } });
    const h = huis(b, oud);
    expect(lampen(h)).toEqual(verwacht);
    // De groep staat waar de meeste van zijn lampen stonden.
    expect(apparaten(h).find((d) => d.id === 'light.terras_2')).toMatchObject({ naam: 'Terras', kamer: 'overkapping', leden: terras, lampgroep: { id: 'light.terras_2', los: false, lampen: 6 } });
  });

  it('kiest bij dezelfde lampen de zone, en houdt een groep die al een plek heeft', () => {
    const { b, spots } = keuken();
    expect(lampen(huis(b))).toEqual(['light.spots_keuken']);
    const kamer = bewaard(b).kamers.find((k) => k.haGebied === 'keuken')!.id;
    expect(lampen(huis(b, bewaard(b, {}, { 'light.keuken': { naam: 'Plafond', kamer, zone: null } })))).toEqual(['light.keuken']);
    expect(lampen(huis(b, null, ['light.keuken']))).toEqual(['light.keuken']);
    expect(huis(b).vervangenLampen).toEqual(spots);
  });

  it('laat een Hue-kamer zonder zones zijn lampen vervangen', () => {
    const b = bouw();
    b.groep('woonkamer_hue', 'Woonkamer', hue('room', ['hanglamp', 'staande_lamp', 'tafellamp'].map((x) => b.lamp(x, 'woonkamer'))));
    expect(lampen(huis(b))).toEqual(['light.woonkamer_hue']);
  });

  it('toont van een kamer met een zone de zone, en laat de rest van de kamer los', () => {
    const b = bouw();
    const zone = [1, 2].map((n) => b.lamp(`plafond_${n}`, 'woonkamer'));
    const rest = b.lamp('tafellamp', 'woonkamer');
    b.groep('woonkamer_hue', 'Woonkamer', hue('room', [...zone, rest]));
    b.groep('plafonniere', 'Plafonnière', hue('zone', zone));
    expect(lampen(huis(b))).toEqual(['light.plafonniere', 'light.tafellamp']);
  });

  it('ziet een groep over meer gebieden niet als lamp, ook zonder "alles" in de naam', () => {
    const b = bouw();
    b.groep('avond', 'Avond', { entity_id: [b.lamp('tafellamp', 'woonkamer'), b.lamp('gang', 'hal')] }, { platform: 'group' });
    expect(lampen(huis(b))).toEqual(['light.gang', 'light.tafellamp']);
  });

  it('werkt met een groep van Home Assistant, ZHA en MQTT, op wat ze zelf opsommen', () => {
    for (const [platform, sleutel] of [['group', 'entity_id'], ['zha', 'group_entities'], ['mqtt', 'group_entities'], ['anders', 'entity_id']] as const) {
      const b = bouw();
      // De namen lijken nergens op: alleen de lijst telt.
      const leden = [b.lamp('x1', 'hal'), b.lamp('y2', 'hal')];
      b.lamp('hal_lamp_3', 'hal');
      b.groep('hal_lamp', 'Hal lamp', { [sleutel]: leden }, { platform });
      expect(lampen(huis(b)), platform).toEqual(['light.hal_lamp', 'light.hal_lamp_3']);
    }
  });

  it('houdt een groep van Zigbee2MQTT één lamp, ook als Home Assistant zijn lampen nu zelf noemt, en laat hem los kiezen', () => {
    const b = bouw();
    const spots = [1, 2].map((n) => b.lamp(`spot_${n}`, 'hal', { platform: 'mqtt', unique_id: `0xa${n}_light_zigbee2mqtt` }));
    b.groep('plafonniere', 'Plafonnière', { group_entities: spots }, { platform: 'mqtt', unique_id: '4_light_zigbee2mqtt' });
    // Een spot met een eigen naam hield de groep nooit tegen (besluit 221).
    const kamer = bewaard(b).kamers.find((k) => k.haGebied === 'hal')!.id;
    const layout = bewaard(b, {}, { 'light.spot_1': { naam: 'Links', kamer, zone: null } });
    expect(lampen(huis(b, layout))).toEqual(['light.plafonniere']);
    expect(lampen(huis(b, { ...layout, lampgroepen: { 'light.plafonniere': 'los' } }))).toEqual(spots);
  });
});

describe('er verdwijnt nooit een lamp zonder dat zijn groep er staat', () => {
  it('laat de lampen staan als de groep zijn lampen niet noemt, of alleen bij naam', () => {
    for (const attributes of [{}, { is_deconz_group: true }, { is_hue_group: true }, { is_hue_group: true, lights: ['a', 'b'] }, { entity_id: [] }, { entity_id: ['light.weg_1', 'light.weg_2'] }]) {
      const b = bouw();
      const los = [b.lamp('a', 'hal'), b.lamp('b', 'hal')];
      b.groep('g', 'Hal', attributes);
      expect(lampen(huis(b)), JSON.stringify(attributes)).toEqual(expect.arrayContaining(los));
    }
  });

  it('laat de lampen staan als de groep zelf verborgen of uitgezet is', () => {
    for (const extra of [{ hidden_by: 'user' }, { disabled_by: 'user' }]) {
      const b = bouw();
      const los = [b.lamp('a', 'hal'), b.lamp('b', 'hal')];
      b.groep('g', 'Hal', hue('zone', los), extra);
      expect(lampen(huis(b))).toEqual(los);
    }
  });

  it('houdt de groep zonder verbinding, met de lampen die hij eerder noemde', () => {
    const { b, spots } = keuken();
    const groepGeheugen: GroepGeheugen = new Map();
    const met = { ...b, registers: { ...b.registers, groepGeheugen } };
    const weg = () => {
      for (const id of ['light.keuken', 'light.spots_keuken']) b.states.set(id, { ...b.states.get(id)!, state: 'unavailable', attributes: { friendly_name: id } });
    };
    expect(lampen(huis(met))).toEqual(['light.spots_keuken']);
    weg();
    expect(lampen(huis(met))).toEqual(['light.spots_keuken']);
    // Nog nooit gezien: dan blijven de lampen staan.
    expect(lampen(huis(b))).toEqual(expect.arrayContaining(spots));
  });
});

describe('wat de bewoner koos, blijft', () => {
  it('laat de groep los als een van de lampen al zelf ingesteld is', () => {
    const { b, spots } = keuken();
    const basis = bewaard(b);
    const kamer = basis.kamers.find((k) => k.haGebied === 'keuken')!.id;
    const spot = spots[0]!;
    const zelf: Record<string, Layout> = {
      naam: bewaard(b, {}, { [spot]: { naam: 'Boven het fornuis', kamer, zone: null } }),
      zone: bewaard(b, {}, { [spot]: { kamer, zone: 'aanrecht' } }),
      plek: bewaard(b, {}, { [spot]: { kamer, zone: null, plek: { etage: 'bg', u: 1, v: 1 } } }),
      verborgen: bewaard(b, { verborgen: [spot] }),
      'eigen kamer': bewaard(b, { kamers: [...basis.kamers, { id: 'bar', naam: 'Bar', etage: 'bg', zones: [], regelzone: null, haGebied: null }] }, { [spot]: { kamer: 'bar', zone: null } }),
    };
    for (const [wat, layout] of Object.entries(zelf)) {
      const h = huis(b, layout);
      expect(lampen(h), wat).toEqual(wat === 'verborgen' ? spots.slice(1) : spots);
      expect(apparaten(h).find((d) => d.id === spots[1])!.lampgroep, wat).toMatchObject({ id: 'light.spots_keuken', los: true });
      // Kiest hij de groep, dan staat die er.
      expect(lampen(huis(b, { ...layout, lampgroepen: { 'light.spots_keuken': 'samen' } })), wat).toEqual(['light.spots_keuken']);
    }
    // Een favoriet of geplande taak, en de lamp voor de nacht.
    expect(lampen(huis(b, basis, [spot]))).toEqual(spots);
    const nacht = { ...config, schedule: { ...config.schedule, eveningExtensionLights: [{ adapter: 'homeassistant' as const, id: spot }] } };
    expect(lampen(buildHouse(nacht, b.registers, b.states, null, basis))).toEqual(spots);
    // Alleen een bewaarde kamer is geen keuze.
    expect(lampen(huis(b, basis))).toEqual(['light.spots_keuken']);
  });

  it('toont de losse lampen als de bewoner dat kiest, en dan niet de andere groep met dezelfde lampen', () => {
    const { b, spots } = keuken();
    const h = huis(b, bewaard(b, { lampgroepen: { 'light.spots_keuken': 'los' } }));
    expect(lampen(h)).toEqual(spots);
    expect(h.vervangenLampen).toEqual([]);
    expect(h.rustend).toEqual(expect.arrayContaining(['light.keuken', 'light.spots_keuken']));
  });

  it('zegt het als de groep er ook staat terwijl zijn andere lampen los zijn, ook als zo een lamp in SunArc verborgen is', () => {
    const b = bouw();
    const peer = b.lamp('sfeerlamp', 'woonkamer', { hidden_by: 'user' });
    const spot = b.lamp('plafondspot', 'woonkamer');
    const groep = b.groep('sfeer', 'Sfeerverlichting', hue('zone', [peer, spot]));
    const keuzeBij = (h: HouseReport, id: string) => apparaten(h).find((d) => d.id === id)?.lampgroep;
    // De groep staat er door de peer die in Home Assistant verborgen is (besluit 96).
    const verborgen = huis(b, bewaard(b, { verborgen: [spot] }));
    expect(lampen(verborgen)).toEqual([groep]);
    expect(keuzeBij(verborgen, groep)).toMatchObject({ los: true, staatEr: true });
    // Niet verborgen: de spot staat ernaast, met dezelfde uitleg.
    const los = huis(b, bewaard(b, { lampgroepen: { [groep]: 'los' } }));
    expect(lampen(los)).toEqual([spot, groep]);
    expect(keuzeBij(los, spot)).toMatchObject({ los: true, staatEr: true });
    // Samen, of een groep die er bij los niet staat: geen extra uitleg.
    expect(keuzeBij(huis(b, bewaard(b, { verborgen: [spot], lampgroepen: { [groep]: 'samen' } })), groep)).toEqual({ id: groep, naam: 'Sfeerverlichting', los: false, lampen: 1 });
    const k = keuken();
    expect(keuzeBij(huis(k.b, bewaard(k.b, { verborgen: [k.spots[0]!] })), k.spots[1]!)).toEqual({ id: 'light.spots_keuken', naam: 'Spots keuken', los: true, lampen: 3 });
  });

  it('bewaart bij het opslaan de keuze en de instellingen van beide kanten', () => {
    const { b, spots } = keuken();
    const basis = bewaard(b);
    const kamer = basis.kamers.find((k) => k.haGebied === 'keuken')!.id;
    const known = knownForLayout(config, b.registers, b.states);
    const apart = { [spots[0]!]: { naam: 'Boven het fornuis', kamer, zone: null }, 'light.spots_keuken': { naam: 'Plafond', kamer, zone: null } };
    const body = bewaard(b, { verborgen: [spots[1]!], lampgroepen: { 'light.spots_keuken': 'samen', 'light.even_weg': 'los' } }, apart);
    const uit = validateLayout(body, known);
    expect(uit).toMatchObject({ ok: true, layout: { verborgen: [spots[1]], lampgroepen: { 'light.spots_keuken': 'samen', 'light.even_weg': 'los' }, apparaten: apart } });
    const layout = (uit as { layout: Layout }).layout;
    expect(apparaten(huis(b, layout)).filter((d) => d.soort === 'licht').map((d) => d.naam)).toEqual(['Plafond']);
    const los = huis(b, { ...layout, lampgroepen: { 'light.spots_keuken': 'los' } });
    expect(apparaten(los).map((d) => d.naam)).toContain('Boven het fornuis');
    // Een weggehaalde kamer of zone van een lamp die er nu niet staat, houdt het bewaren niet tegen.
    const zonderKamer = { ...body, apparaten: { ...body.apparaten, [spots[0]!]: { kamer: 'weg', zone: null }, [spots[2]!]: { kamer, zone: 'weg' } } };
    const tweede = validateLayout(zonderKamer, known);
    expect(tweede.ok && [tweede.layout.apparaten[spots[0]!], tweede.layout.apparaten[spots[2]!]]).toEqual([undefined, { kamer, zone: null }]);
  });

  it('weigert een keuze die niet bestaat', () => {
    const { b } = keuken();
    const known = knownForLayout(config, b.registers, b.states);
    for (const lampgroepen of [[], 'los', { 'light.keuken': 'soms' }, { 'switch.x': 'los' }]) {
      expect(validateLayout({ ...bewaard(b), lampgroepen }, known), JSON.stringify(lampgroepen)).toMatchObject({ ok: false });
    }
    expect(validateLayout(bewaard(b), known)).toMatchObject({ ok: true });
  });

  it('geeft bij de groep elke lamp met zijn stand, om hem apart te bedienen, zonder een verborgen lamp (kwaliteitsronde 3, 4b)', () => {
    const { b, spots } = keuken();
    b.states.set(spots[0]!, { ...b.states.get(spots[0]!)!, state: 'on', attributes: { ...b.states.get(spots[0]!)!.attributes, brightness: 128 } });
    const samen = { 'light.spots_keuken': 'samen' as const };
    const groep = (h: HouseReport) => apparaten(h).find((d) => d.id === 'light.spots_keuken')!;
    expect(groep(huis(b, bewaard(b, { lampgroepen: samen }))).ledenNu).toEqual([
      { id: spots[0], naam: 'spot_1', aan: true, helderheidPct: 50, dimbaar: true },
      { id: spots[1], naam: 'spot_2', aan: false, helderheidPct: null, dimbaar: true },
      { id: spots[2], naam: 'spot_3', aan: false, helderheidPct: null, dimbaar: true },
    ]);
    // Verborgen in SunArc: die schakelt de app niet, dus hij staat ook niet onder de groep.
    expect(groep(huis(b, bewaard(b, { verborgen: [spots[1]!], lampgroepen: samen }))).ledenNu!.map((l) => l.id)).toEqual([spots[0], spots[2]]);
  });

  it('schakelt een lamp achter de groep nog steeds in een geplande taak, maar niet als hij verborgen is', async () => {
    const { b, spots } = keuken();
    const samen = { 'light.spots_keuken': 'samen' as const };
    const h = huis(b, bewaard(b, { verborgen: [spots[1]!], lampgroepen: samen }));
    expect(lampsFor(h, { soort: 'lamp', id: spots[0]! })).toEqual([spots[0]]);
    expect(lampsFor(h, { soort: 'lamp', id: spots[1]! })).toBeNull();
    // Een kamer schakelt de groep, niet ook nog eens de lampen.
    expect(lampsFor(h, { soort: 'huis', id: null })).toEqual(['light.spots_keuken']);
    b.states.set('light.spots_keuken', { ...b.states.get('light.spots_keuken')!, attributes: { ...b.states.get('light.spots_keuken')!.attributes, supported_color_modes: ['color_temp'] } });
    const gedaan: (readonly string[])[] = [];
    const schakelaar = new LightSwitch({ house: () => huis(b, bewaard(b, { lampgroepen: samen })), call: async (_s, ids) => void gedaan.push(ids) });
    expect(await schakelaar.switch({ doel: 'lamp', id: spots[0], aan: true, kelvin: 2700 })).toMatchObject({ ok: true });
    expect(gedaan).toEqual([[spots[0]]]);
  });

  it('kent de lampen uit geplande taken, ook gepauzeerd, en niet uit een gewone herinnering', async () => {
    const lijst = new Herinneringen({ map: null });
    const stap = (body: Record<string, unknown>) => ({ stappen: [{ pad: 'api/licht', body }], zon: null, aan: false });
    await lijst.voeg({ tekst: 'spot', ms: Date.now() + 60_000, voor: null, naam: null, opdracht: stap({ doel: 'lamp', id: 'light.spot_1', aan: true }) });
    await lijst.voeg({ tekst: 'kamer', ms: Date.now() + 60_000, voor: null, naam: null, opdracht: stap({ doel: 'kamer', id: 'keuken', aan: false }) });
    await lijst.voeg({ tekst: 'melk', ms: Date.now() + 60_000, voor: null, naam: null });
    expect(lijst.lampen()).toEqual(['light.spot_1']);
  });
});

describe('wat bij een groep hoort', () => {
  it('houdt de scènes bij de kamer, op de lampen en op de naam van de Hue-kamer eromheen', () => {
    const { b, spots } = keuken();
    const scene = (id: string, attributes: Record<string, unknown>) =>
      b.states.set(id, { entity_id: id, state: '2026-11-28T07:00:00+00:00', attributes, last_changed: '2026-11-28T07:00:00Z', last_updated: '2026-11-28T07:00:00Z' });
    scene('scene.koken', { friendly_name: 'Koken', entity_id: spots });
    scene('scene.helder', { friendly_name: 'Keuken Helder', group_name: 'Keuken', name: 'Helder' });
    const h = huis(b, bewaard(b));
    const ruimte = h.etages.flatMap((e) => e.ruimtes).find((r) => r.naam === 'Keuken')!;
    expect(ruimte.scenes.map((s) => s.naam).sort()).toEqual(['Helder', 'Koken']);
    expect(ruimte.apparaten.find((d) => d.id === 'light.spots_keuken')!.groepen).toContain('Keuken');
  });

  it('houdt een kamer met alleen een lamp die achter de groep staat', () => {
    const b = bouw();
    b.groep('terras', 'Terras', hue('zone', [b.lamp('a', 'overkapping'), b.lamp('b', 'overkapping'), b.lamp('c', 'hal')]));
    expect(lampen(huis(b))).toEqual(['light.terras']);
    expect(proposeLayout(config, b.registers, b.states).kamers.map((k) => k.naam)).toContain('Hal');
  });
});
