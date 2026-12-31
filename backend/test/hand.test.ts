/*
 * Klimaat met de hand (besluit 235): via de knop van de regeling, de airco op
 * warm ook zelf, een stekker direct, en alles op tijd terug, behalve wat
 * iemand intussen zelf verzette.
 */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isHandCall } from '../src/adapters/homeassistant/client.js';
import type { SiteConfig } from '../src/core/model.js';
import { HAND_KLIMAAT, HAND_KNOPPEN, Handbediening, handVraag } from '../src/web/hand.js';

type Staat = { state: string; attributes: Record<string, unknown> };
const knop = (waarde: number, min = 16, max = 25): Staat => ({ state: String(waarde), attributes: { min, max, step: 0.5 } });

async function huis(extra: Record<string, Staat> = {}) {
  const staten: Record<string, Staat> = {
    'input_number.temp_nest_dag': knop(20),
    'input_number.temp_nest_dag_standaard': knop(20),
    'input_number.temp_airco_zolder': knop(19),
    'input_number.temp_airco_zolder_standaard': knop(19),
    'input_number.temp_airco_zolder_koelen': knop(24),
    'input_number.temp_airco_zolder_koelen_standaard': knop(24),
    'input_select.verwarming_modus': { state: 'automatisch', attributes: {} },
    'input_select.verwarming_modus_actief': { state: 'dag', attributes: {} },
    'input_select.koel_strategie': { state: 'uit', attributes: {} },
    'climate.air_conditioning_zolder': { state: 'off', attributes: { current_temperature: 17.8 } },
    'switch.paneel_keuken': { state: 'off', attributes: {} },
    ...extra,
  };
  const gedaan: string[] = [];
  const nu = { ms: Date.UTC(2026, 10, 1, 14, 10) };
  const h = new Handbediening({
    state: (id) => staten[id],
    zet: async (k, w) => {
      gedaan.push(`${k}=${w}`);
      staten[k] = { ...staten[k]!, state: String(w) };
    },
    kies: async (s, o) => {
      gedaan.push(`${s}=${o}`);
    },
    klimaat: async (id, stand) => {
      gedaan.push(`${id}=${stand === 'uit' ? 'uit' : `warm ${stand.warm}`}`);
      staten[id] = stand === 'uit' ? { state: 'off', attributes: {} } : { state: 'heat', attributes: { temperature: stand.warm } };
    },
    temperatuur: async (id, c) => {
      gedaan.push(`${id}=doel ${c}`);
      staten[id] = { ...staten[id]!, attributes: { ...staten[id]!.attributes, temperature: c } };
    },
    stand: async (id, hvac) => {
      gedaan.push(`${id}=stand ${hvac}`);
      staten[id] = { ...staten[id]!, state: hvac };
    },
    schakel: async (id, aan) => {
      gedaan.push(`${id}=${aan ? 'aan' : 'uit'}`);
      staten[id] = { state: aan ? 'on' : 'off', attributes: {} };
    },
    nu: () => nu.ms,
    map: await mkdtemp(join(tmpdir(), 'hand-')),
  });
  return { h, staten, gedaan, nu };
}

describe('klimaat met de hand (besluit 235)', () => {
  it('verwarmt de zolder: de knop op het doel, en de airco zelf op verwarmen', async () => {
    const { h, gedaan, nu } = await huis();
    const uit = await h.zet('climate.air_conditioning_zolder', 'verwarmen', 20, nu.ms + 3_600_000);
    expect(uit).toEqual({ ok: true, doelC: 20, totMs: nu.ms + 3_600_000 });
    expect(gedaan).toEqual(['input_number.temp_airco_zolder=20', 'climate.air_conditioning_zolder=warm 20']);
    const zolder = (await h.standen()).find((s) => s.id === 'climate.air_conditioning_zolder')!;
    expect(zolder.actief).toEqual({ modus: 'verwarmen', doelC: 20, totMs: nu.ms + 3_600_000 });
    expect(zolder.modi.find((m) => m.modus === 'verwarmen')).toMatchObject({ via: 'direct', niet: null });
    // Koelen kan niet zolang de koelstrategie uit staat.
    expect(zolder.modi.find((m) => m.modus === 'koelen')?.niet).toBe('koelstrategie');
  });

  it('zet op tijd terug: de knop naar zijn standaard en de airco uit', async () => {
    const { h, gedaan, nu } = await huis();
    await h.zet('climate.air_conditioning_zolder', 'verwarmen', 20, nu.ms + 3_600_000);
    gedaan.length = 0;
    nu.ms += 3_600_000;
    await h.ronde();
    expect(gedaan).toEqual(['input_number.temp_airco_zolder=19', 'climate.air_conditioning_zolder=uit']);
    expect(h.terugzetten).toEqual([]);
  });

  it('laat staan wat iemand intussen zelf verzette', async () => {
    const { h, staten, gedaan, nu } = await huis();
    await h.zet('climate.air_conditioning_zolder', 'verwarmen', 20, nu.ms + 3_600_000);
    staten['input_number.temp_airco_zolder'] = knop(22);
    staten['climate.air_conditioning_zolder'] = { state: 'heat', attributes: { temperature: 22 } };
    gedaan.length = 0;
    nu.ms += 3_600_000;
    await h.ronde();
    expect(gedaan).toEqual([]);
  });

  it('zet de Nest via de dagtemperatuur, en eerst de modus op dag als het nacht is', async () => {
    const { h, gedaan, nu } = await huis({ 'input_select.verwarming_modus_actief': { state: 'nacht', attributes: {} } });
    await h.zet('climate.beneden', 'verwarmen', 21, nu.ms + 3_600_000);
    expect(gedaan).toEqual(['input_select.verwarming_modus=dag', 'input_number.temp_nest_dag=21']);
  });

  it('weigert wat de knop niet kan, of te lang', async () => {
    const { h, nu } = await huis();
    expect(await h.zet('climate.beneden', 'verwarmen', 28, nu.ms + 3_600_000)).toMatchObject({ ok: false });
    expect(await h.zet('climate.beneden', 'verwarmen', 21, nu.ms + 25 * 3_600_000)).toMatchObject({ ok: false });
    // Tot 22:00 om acht uur 's ochtends (23 november 2026): veertien uur, dat moet kunnen.
    expect(await h.zet('climate.air_conditioning_zolder', 'verwarmen', 21, nu.ms + 14 * 3_600_000)).toMatchObject({ ok: true, doelC: 21 });
    expect(await h.zet('climate.air_conditioning_zolder', 'koelen', 22, nu.ms + 3_600_000)).toMatchObject({ ok: false, reden: 'koelen staat in je regeling uit' });
  });

  it('zet een radiatorknop buiten de regeling op zijn eigen doel, en daarna terug naar wat het was', async () => {
    const knop = 'climate.sonoff_thermostaat';
    const { h, gedaan, nu } = await huis({ [knop]: { state: 'heat', attributes: { temperature: 17, current_temperature: 18.4, current_humidity: 56, min_temp: 5, max_temp: 35, target_temp_step: 0.5 } } });
    const standen = await h.standen([knop]);
    expect(standen.find((s) => s.id === knop)).toMatchObject({ soort: 'radiatorknop', modi: [{ doelC: 17, standaardC: 17, via: 'direct' }], nuC: 18.4, vochtPct: 56 });
    expect(await h.zetKnop(knop, 20.2, nu.ms + 3_600_000)).toEqual({ ok: true, doelC: 20, totMs: nu.ms + 3_600_000 });
    expect(gedaan).toEqual([`${knop}=warm 20`]);
    nu.ms += 3_600_000;
    await h.ronde();
    expect(gedaan.at(-1)).toBe(`${knop}=doel 17`);
    expect(await h.zetKnop(knop, 40, nu.ms + 3_600_000)).toMatchObject({ ok: false });
  });

  /** Een kamer van Tado X: een doel geldt een half uur, verwarmen zet het doel vast dat er staat, en `auto` is het schema. */
  const tado = (): Staat => ({ state: 'auto', attributes: { temperature: 18, current_temperature: 17.5, min_temp: 5, max_temp: 25, target_temp_step: 0.1, hvac_modes: ['heat', 'off', 'auto'], manual_control_active: false } });

  it('houdt een doel bij Tado X vast tot de gekozen tijd en gaat dan terug naar het schema (besluit 439)', async () => {
    const id = 'climate.proefkamer';
    const { h, staten, gedaan, nu } = await huis({ [id]: tado() });
    expect((await h.standen([id])).find((s) => s.id === id)).toMatchObject({ soort: 'radiatorknop', schema: true });
    await h.zetKnop(id, 20.2, nu.ms + 4 * 3_600_000);
    // Alleen het doel: eerst verwarmen zou het oude doel vastzetten.
    expect(gedaan).toEqual([`${id}=doel ${20.2}`]);
    // Home Assistant laat het nieuwe doel nog niet zien: wachten.
    expect(await h.ronde()).toEqual([]);
    staten[id] = { state: 'heat', attributes: { ...staten[id]!.attributes, temperature: 20.2, manual_control_active: true } };
    await h.ronde();
    await h.ronde();
    expect(gedaan.filter((g) => g === `${id}=stand heat`)).toHaveLength(1);
    nu.ms += 4 * 3_600_000;
    await h.ronde();
    expect(gedaan.at(-1)).toBe(`${id}=stand auto`);
    expect(h.terugzetten).toEqual([]);
  });

  it('laat Tado X met rust als iemand intussen zelf iets anders koos, en zet buiten de regeling niets uit', async () => {
    const id = 'climate.woonkamer';
    const { h, staten, gedaan, nu } = await huis({ [id]: tado() });
    await h.zetLos(id, 21, null, nu.ms + 2 * 3_600_000);
    staten[id] = { state: 'heat', attributes: { ...staten[id]!.attributes, temperature: 19, manual_control_active: true } };
    await h.ronde();
    nu.ms += 2 * 3_600_000;
    await h.ronde();
    expect(gedaan).toEqual([`${id}=doel 21`]);
    // Zelf eerder klaar: ook dan terug naar het schema, niet uit.
    await h.zetLos(id, 21, null, nu.ms + 600_000);
    expect(await h.terugNu(id)).toBe(true);
    expect(gedaan.at(-1)).toBe(`${id}=stand auto`);
  });

  it('een andere thermostaat die een schema volgde, volgt het daarna weer', async () => {
    const id = 'climate.keuken';
    const { h, gedaan, nu } = await huis({ [id]: { state: 'auto', attributes: { temperature: 18, min_temp: 5, max_temp: 25, target_temp_step: 0.5, hvac_modes: ['heat', 'auto', 'off'] } } });
    await h.zetKnop(id, 20, nu.ms + 3_600_000);
    nu.ms += 3_600_000;
    await h.ronde();
    expect(gedaan).toEqual([`${id}=warm 20`, `${id}=stand auto`]);
  });

  it('terug naar een schema mag alleen bij een thermostaat die de hand zelf zette', () => {
    const doel = { entity_id: 'climate.proefkamer' };
    const mag = { klimaat: ['climate.proefkamer'], schakelaars: [] };
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'auto' }, doel, mag)).toBe(false);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'auto' }, doel, { ...mag, schema: ['climate.proefkamer'] })).toBe(true);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'auto', x: 1 }, doel, { ...mag, schema: ['climate.proefkamer'] })).toBe(false);
  });

  it('tot het doel: terug zodra de zolder warm genoeg is, niet eerder (besluit 238)', async () => {
    const { h, staten, gedaan, nu } = await huis();
    await h.zet('climate.air_conditioning_zolder', 'verwarmen', 20, nu.ms + 6 * 3_600_000, true);
    expect((await h.standen()).find((s) => s.id === 'climate.air_conditioning_zolder')?.actief).toMatchObject({ doelC: 20, totDoel: true });
    gedaan.length = 0;
    staten['climate.air_conditioning_zolder'] = { state: 'heat', attributes: { temperature: 20, current_temperature: 19.4 } };
    expect(await h.ronde()).toEqual([]);
    staten['climate.air_conditioning_zolder'] = { state: 'heat', attributes: { temperature: 20, current_temperature: 20.1 } };
    await h.ronde();
    expect(gedaan).toEqual(['input_number.temp_airco_zolder=19', 'climate.air_conditioning_zolder=uit']);
    expect(h.terugzetten).toEqual([]);
  });

  it('tot het doel: een airco die even 0 graden meldt, is niet koel genoeg (besluit 448)', async () => {
    const { h, staten, gedaan, nu } = await huis({ 'input_select.koel_strategie': { state: 'automatisch', attributes: {} } });
    expect(await h.zet('climate.air_conditioning_zolder', 'koelen', 22, nu.ms + 6 * 3_600_000, true)).toMatchObject({ ok: true });
    gedaan.length = 0;
    staten['climate.air_conditioning_zolder'] = { state: 'cool', attributes: { temperature: 22, current_temperature: 0 } };
    expect(await h.ronde()).toEqual([]);
    expect(gedaan).toEqual([]);
    staten['climate.air_conditioning_zolder'] = { state: 'cool', attributes: { temperature: 22, current_temperature: 21.9 } };
    await h.ronde();
    expect(h.terugzetten).toEqual([]);
    expect(gedaan.length).toBeGreaterThan(0);
  });

  it('zet een stekker aan tot een tijd, en terug met de hand', async () => {
    const { h, gedaan, nu } = await huis();
    await h.schakelAan('switch.paneel_keuken', nu.ms + 2 * 3_600_000);
    expect(h.schakelaarTot('switch.paneel_keuken')).toBe(nu.ms + 2 * 3_600_000);
    expect(await h.terugNu('switch.paneel_keuken')).toBe(true);
    expect(gedaan).toEqual(['switch.paneel_keuken=aan', 'switch.paneel_keuken=uit']);
  });
});

describe('met de hand via de assistent (besluit 235)', () => {
  const config = {
    timezone: 'Europe/Amsterdam',
    schedule: { preheatFromHour: 6, dayFromHour: 7, nightFromHour: 22, eveningExtensionLights: [] },
    zones: [{ id: 'zolder', name: 'Zolder', actuatorIds: ['ac-zolder'] }, { id: 'hal', name: 'Hal', actuatorIds: [] }],
    actuators: [{ id: 'ac-zolder', name: 'Airco zolder', ref: { id: 'climate.air_conditioning_zolder' } }],
  } as unknown as SiteConfig;

  it('zet de zolder warm met de airco, en zegt tot wanneer', async () => {
    const { h } = await huis();
    const vraag = handVraag(h, config, 'zet de zolder op 21');
    const uit = vraag('verwarmen', 'zolder', 21, 'nl');
    expect(uit).toMatchObject({ ok: true, opdracht: { pad: 'api/hand', body: { id: 'climate.air_conditioning_zolder', modus: 'verwarmen', doelC: 21 } } });
    expect(uit && uit.antwoord).toBe('Ik zet de airco zolder op verwarmen, 21°, tot 22:00.');
  });

  it('zegt eerlijk waarom niet, en laat een kamer zonder apparaat aan de rest', async () => {
    const { h } = await huis();
    expect(handVraag(h, config, null)('koelen', 'zolder', null, 'nl')).toEqual({ ok: false, antwoord: 'Koelen staat in je regeling uit. Zet de koelstrategie aan in Home Assistant, dan kan het.' });
    expect(handVraag(h, config, null)('verwarmen', 'hal', null, 'nl')).toBeNull();
  });
});

describe('de smalle deur voor met de hand (besluit 235)', () => {
  const MAG = { klimaat: HAND_KLIMAAT, schakelaars: ['switch.paneel_keuken'] };
  it('laat alleen warm, een temperatuur of uit door, op de airco\'s van de lijst', () => {
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'heat' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_temperature', { temperature: 20 }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'turn_off', {}, { entity_id: 'climate.air_conditioning_woonkamer' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'cool' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(false);
    expect(isHandCall('climate', 'set_temperature', { temperature: 35 }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(false);
    expect(isHandCall('climate', 'set_temperature', { temperature: 4 }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(false);
    expect(isHandCall('climate', 'set_temperature', { temperature: 20, hvac_mode: 'heat' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(false);
    // De Nest zelf nooit: die gaat via zijn knop.
    expect(isHandCall('climate', 'set_temperature', { temperature: 21 }, { entity_id: 'climate.beneden' }, MAG)).toBe(false);
  });

  it('laat alleen de stekkers van de lijst aan en uit', () => {
    expect(isHandCall('switch', 'turn_on', {}, { entity_id: 'switch.paneel_keuken' }, MAG)).toBe(true);
    expect(isHandCall('switch', 'turn_on', {}, { entity_id: 'switch.wasmachine' }, MAG)).toBe(false);
    expect(isHandCall('switch', 'toggle', {}, { entity_id: 'switch.paneel_keuken' }, MAG)).toBe(false);
    expect(isHandCall('switch', 'turn_on', {}, { entity_id: 'switch.paneel_keuken', device_id: 'x' }, MAG)).toBe(false);
  });

  it('kent de knoppen en airco\'s van dit huis', () => {
    expect(HAND_KNOPPEN).toContain('input_number.temp_airco_zolder');
    expect(HAND_KNOPPEN).toContain('input_number.badkamer_heat_off_temp_dag');
    expect(HAND_KLIMAAT).toEqual(['climate.air_conditioning_woonkamer', 'climate.air_conditioning_zolder']);
  });
});

/*
 * Besluit 319: drogen en ventileren met een airco, en klimaat buiten de
 * regeling (het tuinhuis) met de hand. Direct, met een eind, en alleen wat in de
 * lijsten staat.
 */
async function huis319(extra: Record<string, Staat> = {}) {
  const staten: Record<string, Staat> = {
    'input_number.temp_airco_zolder': knop(19),
    'input_number.temp_airco_zolder_standaard': knop(19),
    'input_select.verwarming_modus': { state: 'automatisch', attributes: {} },
    'input_select.verwarming_modus_actief': { state: 'dag', attributes: {} },
    'input_select.koel_strategie': { state: 'uit', attributes: {} },
    'climate.air_conditioning_zolder': { state: 'off', attributes: { current_temperature: 17.8, hvac_modes: ['off', 'heat', 'cool', 'dry', 'fan_only', 'auto'] } },
    'climate.tuinhuis': { state: 'off', attributes: { hvac_modes: ['off', 'heat'], preset_modes: ['Haard', 'Heater', 'Beide'], preset_mode: 'Heater', min_temp: 10, max_temp: 25, temperature: 20, current_temperature: 9.7 } },
    ...extra,
  };
  const gedaan: string[] = [];
  const nu = { ms: Date.UTC(2026, 10, 18, 14, 10) };
  const zet = (id: string, state: string, attr: Record<string, unknown> = {}) => (staten[id] = { state, attributes: { ...staten[id]!.attributes, ...attr } });
  const h = new Handbediening({
    state: (id) => staten[id],
    zet: async (k, w) => {
      gedaan.push(`${k}=${w}`);
      staten[k] = { ...staten[k]!, state: String(w) };
    },
    kies: async () => {},
    klimaat: async (id, stand) => {
      gedaan.push(`${id}=${stand === 'uit' ? 'uit' : `warm ${stand.warm}`}`);
      if (stand === 'uit') zet(id, 'off');
      else zet(id, 'heat', { temperature: stand.warm });
    },
    temperatuur: async () => {},
    schakel: async () => {},
    stand: async (id, hvac) => {
      gedaan.push(`${id}=${hvac}`);
      zet(id, hvac);
    },
    voorinstelling: async (id, p) => {
      gedaan.push(`${id}=${p}`);
      zet(id, staten[id]!.state, { preset_mode: p });
    },
    nu: () => nu.ms,
    map: await mkdtemp(join(tmpdir(), 'hand319-')),
  });
  return { h, staten, gedaan, nu, zet };
}

describe('drogen, ventileren en het tuinhuis met de hand (besluit 319)', () => {
  it('zet een airco op drogen tot een tijd, en daarna uit', async () => {
    const { h, gedaan, nu } = await huis319();
    const stand = (await h.standen()).find((s) => s.id === 'climate.air_conditioning_zolder');
    expect(stand?.standen).toEqual(['drogen', 'ventilator']);
    expect(await h.zetStand('climate.air_conditioning_zolder', 'drogen', nu.ms + 3_600_000)).toMatchObject({ ok: true });
    expect(gedaan).toEqual(['climate.air_conditioning_zolder=dry']);
    nu.ms += 3_600_000;
    expect(await h.ronde()).toEqual(['climate.air_conditioning_zolder uit']);
    expect(h.terugzetten).toEqual([]);
  });

  it('laat hem staan als iemand hem intussen anders zette', async () => {
    const { h, gedaan, nu, zet } = await huis319();
    await h.zetStand('climate.air_conditioning_zolder', 'ventilator', nu.ms + 3_600_000);
    zet('climate.air_conditioning_zolder', 'cool');
    nu.ms += 3_600_000;
    expect(await h.ronde()).toEqual([]);
    expect(gedaan).toEqual(['climate.air_conditioning_zolder=fan_only']);
  });

  it('weigert drogen bij een airco die het niet kent, of later dan een dag', async () => {
    const { h, nu } = await huis319({ 'climate.air_conditioning_zolder': { state: 'off', attributes: { hvac_modes: ['off', 'heat', 'cool'] } } });
    expect(await h.zetStand('climate.air_conditioning_zolder', 'drogen', nu.ms + 3_600_000)).toMatchObject({ ok: false });
    expect(await h.zetStand('climate.air_conditioning_zolder', 'ventilator', nu.ms + 25 * 3_600_000)).toMatchObject({ ok: false });
    expect(await h.zetStand('climate.thermostaat_badkamer', 'drogen', nu.ms + 3_600_000)).toMatchObject({ ok: false });
  });

  it('zet het tuinhuis op verwarmen met een kachel tot een tijd, en daarna uit', async () => {
    const { h, gedaan, nu } = await huis319();
    const tuin = (await h.standen([], ['climate.tuinhuis'])).find((s) => s.id === 'climate.tuinhuis');
    expect(tuin).toMatchObject({ soort: 'los', voorinstellingen: ['Haard', 'Heater', 'Beide'], voorinstelling: 'Heater', modi: [{ modus: 'verwarmen', min: 10, max: 25 }], vochtPct: null });
    expect(await h.zetLos('climate.tuinhuis', 21, 'Beide', nu.ms + 2 * 3_600_000)).toMatchObject({ ok: true, doelC: 21 });
    expect(gedaan).toEqual(['climate.tuinhuis=Beide', 'climate.tuinhuis=warm 21']);
    nu.ms += 2 * 3_600_000;
    expect(await h.ronde()).toEqual(['climate.tuinhuis uit']);
  });

  it('weigert een kachel of doel die het tuinhuis niet kent, en zet hem meteen uit', async () => {
    const { h, gedaan, nu } = await huis319();
    expect(await h.zetLos('climate.tuinhuis', 21, 'Kampvuur', nu.ms + 3_600_000)).toMatchObject({ ok: false });
    expect(await h.zetLos('climate.tuinhuis', 28, null, nu.ms + 3_600_000)).toMatchObject({ ok: false });
    await h.zetLos('climate.tuinhuis', 18, null, nu.ms + 3_600_000);
    await h.uitLos('climate.tuinhuis');
    expect(gedaan).toEqual(['climate.tuinhuis=warm 18', 'climate.tuinhuis=uit']);
    expect(h.terugzetten).toEqual([]);
  });

  it('laat door de deur alleen drogen en ventileren op de airco\'s van de lijst, en het tuinhuis met zijn eigen keuzes', () => {
    const MAG = { klimaat: HAND_KLIMAAT, schakelaars: [], standen: ['climate.air_conditioning_zolder'], los: { 'climate.tuinhuis': ['Haard', 'Heater', 'Beide'] } };
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'dry' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'fan_only' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(true);
    // Niet op de lijst van standen: alleen warm of uit.
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'dry' }, { entity_id: 'climate.air_conditioning_woonkamer' }, MAG)).toBe(false);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'cool' }, { entity_id: 'climate.air_conditioning_zolder' }, MAG)).toBe(false);
    // Het tuinhuis: warm of uit, een temperatuur, zijn eigen voorinstellingen.
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'heat' }, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_temperature', { temperature: 21 }, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_preset_mode', { preset_mode: 'Haard' }, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'turn_off', {}, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(true);
    expect(isHandCall('climate', 'set_preset_mode', { preset_mode: 'Kampvuur' }, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(false);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'dry' }, { entity_id: 'climate.tuinhuis' }, MAG)).toBe(false);
    // Zonder lijsten (zoals voor besluit 319) blijft alles dicht.
    expect(isHandCall('climate', 'set_preset_mode', { preset_mode: 'Haard' }, { entity_id: 'climate.tuinhuis' }, { klimaat: HAND_KLIMAAT, schakelaars: [] })).toBe(false);
    expect(isHandCall('climate', 'set_hvac_mode', { hvac_mode: 'dry' }, { entity_id: 'climate.air_conditioning_zolder' }, { klimaat: HAND_KLIMAAT, schakelaars: [] })).toBe(false);
  });
});
