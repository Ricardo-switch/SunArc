/** Een eigen stroommeter bij een elektrische verwarming (besluit 449): koppelen, leren en wat de regeling ermee doet. */

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { defaultStrategies } from '../src/index.js';
import { GEEN_BEWONERS } from '../src/web/bewoners.js';
import { configUitDeApp } from '../src/web/config-uit-app.js';
import type { Layout } from '../src/web/layout.js';
import { gekoppeldeMeters, StroommeterLeer, stroommetersView, wattVan } from '../src/web/stroommeters.js';
import { controleerBronnen, metGeleerd, withHeatSources, type Warmtebron } from '../src/web/warmte.js';
import { exampleSite, exampleSitePath } from './site.js';

const METER = 'sensor.shelly_badkamer_power';
const T0 = Date.UTC(2026, 11, 31, 8);
const mappen: string[] = [];
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});

const bron = (o: Partial<Warmtebron> = {}): Warmtebron => ({ id: 'b1', soorten: ['vloer-elektrisch', 'paneel'], aan: 'thermostaat', apparaat: 'badkamer', vermogenW: 1150, meter: METER, ...o });
const kamer = (b: Warmtebron[]) => ({ id: 'badkamer', naam: 'Badkamer', etage: 'e1', zones: [], regelzone: 'badkamer', haGebied: 'badkamer', bronnen: b });
const layout = (b: Warmtebron[] = [bron()]) => ({ kamers: [kamer(b)], apparaten: {} }) as unknown as Layout;
const st = (id: string, w: number | string, extra: Record<string, unknown> = {}): HaEntityState => ({ entity_id: id, state: String(w), attributes: { unit_of_measurement: 'W', device_class: 'power', ...extra } }) as unknown as HaEntityState;

/** Een keer aan: elke 15 seconden een meting, en dan uit. */
async function keer(leer: StroommeterLeer, van: number, metingen: (number | null)[]): Promise<{ t: number; anders: boolean }> {
  let t = van;
  let anders = false;
  for (const w of [...metingen, 0]) {
    anders = (await leer.neem(new Map([[METER, w]]), t)) || anders;
    t += 15_000;
  }
  return { t: t + 600_000, anders };
}

describe('wat een eigen stroommeter leert', () => {
  it('weet het na drie keer aan, en het stootje bij het aangaan telt niet', async () => {
    const leer = new StroommeterLeer(null);
    let t = T0;
    for (const n of [1, 2, 3]) {
      const uit = await keer(leer, t, [2400, 1138, 1141, 1139, 1137, 1140]);
      t = uit.t;
      expect(uit.anders).toBe(n === 3);
      expect(leer.geleerd(METER)).toEqual(n === 3 ? { w: 1140, keren: 3 } : null);
    }
  });

  it('telt een halve minuut aan niet mee, en onthoudt het hoogste van de laatste tien keer', async () => {
    const leer = new StroommeterLeer(null);
    let t = T0;
    for (let n = 0; n < 5; n++) ({ t } = await keer(leer, t, [900, 900]));
    expect(leer.geleerd(METER)).toBeNull();
    ({ t } = await keer(leer, t, [1140, 1140, 1140, 1140, 1140, 1140]));
    // Alleen het paneel, zonder de vloer: het hoogste blijft staan, dat is de veilige kant.
    for (let n = 0; n < 9; n++) ({ t } = await keer(leer, t, [600, 600, 600, 600, 600, 600]));
    expect(leer.geleerd(METER)?.w).toBe(1140);
    ({ t } = await keer(leer, t, [600, 600, 600, 600, 600, 600]));
    expect(leer.geleerd(METER)?.w).toBe(600);
  });

  it('houdt een korte uitval vol, en begint na een lange opnieuw', async () => {
    const leer = new StroommeterLeer(null);
    let t = T0;
    for (let n = 0; n < 3; n++) ({ t } = await keer(leer, t, [1140, 1140, null, null, 1140, 1140, 1140]));
    expect(leer.geleerd(METER)).toEqual({ w: 1140, keren: 3 });
    const lang = new StroommeterLeer(null);
    await lang.neem(new Map([[METER, 1140]]), T0);
    await lang.neem(new Map([[METER, 1140]]), T0 + 20 * 60_000);
    await lang.neem(new Map([[METER, 0]]), T0 + 20 * 60_000 + 15_000);
    expect(lang.geleerd(METER)).toBeNull();
  });

  it('weet het nog na een herstart, en vergeet het als de meter los gaat', async () => {
    const map = await mkdtemp(join(tmpdir(), 'hems-meter-'));
    mappen.push(map);
    const leer = new StroommeterLeer(map);
    let t = T0;
    for (let n = 0; n < 3; n++) ({ t } = await keer(leer, t, [1140, 1140, 1140, 1140, 1140, 1140]));
    const later = new StroommeterLeer(map);
    await later.laad();
    expect(later.geleerd(METER)).toEqual({ w: 1140, keren: 3 });
    expect(await later.neem(new Map(), t)).toBe(true);
    expect(later.geleerd(METER)).toBeNull();
    expect(JSON.parse(await readFile(join(map, 'stroommeters.json'), 'utf-8'))).toMatchObject({ keren: {} });
  });
});

describe('de meter in de indeling en de regeling', () => {
  it('bewaart de meter alleen bij elektrische verwarming die vanzelf aangaat', () => {
    expect(controleerBronnen('b', [bron()])).toEqual({ ok: true, bronnen: [bron()] });
    expect(controleerBronnen('b', [bron({ meter: 'switch.x' })]).ok).toBe(false);
    const hand = controleerBronnen('b', [bron({ aan: 'hand' })]);
    expect(hand.ok && hand.bronnen[0]!.meter).toBeUndefined();
    const cv = controleerBronnen('b', [bron({ soorten: ['radiator'] })]);
    expect(cv.ok && cv.bronnen[0]!.meter).toBeUndefined();
  });

  it('rekent met het geleerde vermogen en leest de meter; tot dan met wat er ingevuld is', async () => {
    const base = JSON.parse(await readFile(exampleSitePath, 'utf-8')) as Record<string, unknown>;
    const met = (w: number | null, b = bron()) => {
      const uit = configUitDeApp(base, { aansluiting: null, aansluitingToegevoegd: { toegevoegd: [] }, layout: layout([b]), state: () => undefined, vermogenSensor: () => null, geleerdW: () => w, comfort: null, bewoners: GEEN_BEWONERS, occupancy: exampleSite.occupancy, strategieen: defaultStrategies().ids });
      if (!uit.ok) throw new Error(uit.reden);
      return uit.config.actuators.find((a) => a.id === 'badkamer')!;
    };
    expect(met(1140).power).toMatchObject({ ratedW: 1140, sensor: { id: METER } });
    expect(met(null).power).toMatchObject({ ratedW: 1150, sensor: { id: METER } });
    // Los: precies zoals het was.
    const { meter: _weg, ...los } = bron();
    expect(met(1140, los).power.sensor).toBeUndefined();
    expect(met(1140, los).power.ratedW).toBe(1150);
    // Nooit iets ingevuld: op zon mag pas als de meter het weet.
    const { vermogenW: _leeg, ...leeg } = bron({ opZon: true });
    expect(met(null, leeg).onSurplus).toBeUndefined();
    expect(met(1140, leeg)).toMatchObject({ onSurplus: true, power: { ratedW: 1140, estimatedW: 1140 } });
  });

  it('neemt geen meter als er twee verwarmingen aan hetzelfde apparaat hangen', async () => {
    const base = JSON.parse(await readFile(exampleSitePath, 'utf-8')) as Record<string, unknown>;
    const { meter: _weg, ...tweede } = bron({ id: 'b2', vermogenW: 500 });
    const uit = withHeatSources(base, [{ regelzone: 'badkamer', bronnen: [bron(), tweede] }]);
    const a = (uit.raw['actuators'] as Record<string, unknown>[]).find((x) => x['id'] === 'badkamer')!;
    expect(a['power']).toMatchObject({ ratedW: 1650 });
    expect((a['power'] as Record<string, unknown>)['sensor']).toBeUndefined();
  });

  it('laat kamers zonder meter met rust', () => {
    const k = [{ bronnen: [{ ...bron(), meter: undefined }] as unknown as Warmtebron[] }];
    expect(metGeleerd(k, () => 1)[0]).toBe(k[0]);
  });
});

describe('welke meters je kunt koppelen', () => {
  const apparaat = (id: string, naam: string, area_id: string | null) => ({ id, name: naam, name_by_user: null, area_id }) as never;
  const ent = (entity_id: string, device_id: string | null, o: Record<string, unknown> = {}) => ({ entity_id, device_id, area_id: null, platform: 'shelly', disabled_by: null, hidden_by: null, ...o }) as never;
  const registers = {
    devices: [apparaat('d1', 'Shelly badkamer', 'badkamer'), apparaat('d2', 'Shelly meterkast', 'hal'), apparaat('d3', 'Ventilator badkamer', 'badkamer'), apparaat('d4', 'Wasmachine', 'hal'), apparaat('d5', 'Airco', 'badkamer')],
    entities: [ent(METER, 'd1'), ent('sensor.kast_a_power', 'd2'), ent('sensor.kast_b_power', 'd2'), ent('sensor.uit_power', 'd3', { disabled_by: 'user' }), ent('sensor.was_power', 'd4'), ent('sensor.airco_power', 'd5'), ent('climate.airco_x', 'd5')],
  };
  const states = new Map(
    [st(METER, 1138), st('sensor.kast_a_power', 5, { friendly_name: 'Groep badkamer' }), st('sensor.kast_b_power', 9, { friendly_name: 'Groep keuken' }), st('sensor.uit_power', 3), st('sensor.was_power', 0), st('sensor.airco_power', 300), st('sensor.badkamer_net_import', 10, { friendly_name: 'P1 badkamer import' })].map((s) => [s.entity_id, s]),
  );
  const leer = { geleerd: () => ({ w: 1140, keren: 4 }) };
  const zicht = (l: Layout) => stroommetersView({ config: exampleSite, layout: l, registers, states, leer });
  const { meter: _weg, ...los } = bron();

  it('noemt wat in de kamer hangt of zo heet, en niet wat ergens anders bij hoort', () => {
    expect(zicht(layout([los])).kamers).toEqual({ badkamer: [{ id: 'sensor.kast_a_power', naam: 'Groep badkamer' }, { id: METER, naam: 'Shelly badkamer' }].sort((a, b) => (a.id === METER ? 1 : b.id === METER ? -1 : 0)) });
  });

  it('volgt de plek die de bewoner in de app koos', () => {
    const l = { ...layout([los]), apparaten: { [METER]: { kamer: 'zolder', zone: null } } } as unknown as Layout;
    expect(zicht({ ...l, kamers: [{ ...l.kamers[0]!, naam: 'Douche' }] }).kamers).toEqual({});
  });

  it('zegt van een gekoppelde meter wat hij nu meet, en biedt hem niet nog eens aan', () => {
    const v = zicht(layout());
    expect(v.gekoppeld[METER]).toEqual({ naam: 'Shelly badkamer', nuW: 1138, aan: true, geleerd: { w: 1140, keren: 4 } });
    expect(v.kamers['badkamer']?.map((m) => m.id)).toEqual(['sensor.kast_a_power']);
  });

  it('leest ook kilowatt, en maakt van niets geen nul', () => {
    expect(wattVan(st('sensor.x', 1.14, { unit_of_measurement: 'kW' }))).toBeCloseTo(1140);
    expect(wattVan(st('sensor.x', 'unavailable'))).toBeNull();
    expect([...gekoppeldeMeters(layout(), () => undefined)]).toEqual([[METER, null]]);
  });
});
