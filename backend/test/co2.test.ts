/** CO2 in een kamer: tonen, een vraag aan de assistent, en een melding na een kwartier (issue 176). */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ask } from '../src/web/assistant.js';
import { CO2_NA_MS, Co2Wacht, co2Oordeel } from '../src/web/co2.js';
import { buildHouse } from '../src/web/house.js';
import { MeldingenStore, type MeldingenBron } from '../src/web/meldingen.js';
import { groepVan } from '../src/web/push.js';
import { begrijp } from '../src/web/woordzoeker.js';
import { registers, snapshot, states } from './house-fixture.js';
import { exampleSite } from './site.js';

const T0 = Date.UTC(2026, 11, 22, 10);
const MIN = 60_000;
const badkamer = registers.areas.find((x) => x.name === 'Badkamer')!.area_id;

/** Een Aranet met alles, en een meter die alleen CO2 meet, in dezelfde kamer. */
function metCo2(een: string, twee: string) {
  const reg = {
    ...registers,
    devices: [...registers.devices, { id: 'd-aranet', area_id: badkamer, name: 'Aranet' }, { id: 'd-kaal', area_id: badkamer, name: 'CO2-meter' }],
    entities: [
      ...registers.entities,
      { entity_id: 'sensor.aranet_temperature', device_id: 'd-aranet', platform: 'aranet', original_device_class: 'temperature' },
      { entity_id: 'sensor.aranet_co2', device_id: 'd-aranet', platform: 'aranet', original_device_class: 'carbon_dioxide' },
      { entity_id: 'sensor.kaal_co2', device_id: 'd-kaal', platform: 'mqtt', original_device_class: 'carbon_dioxide' },
    ],
  };
  const st = new Map(states);
  const zet = (id: string, s: string) => st.set(id, { entity_id: id, state: s, attributes: {}, last_changed: '', last_updated: '' });
  zet('sensor.aranet_temperature', '20.4');
  zet('sensor.aranet_co2', een);
  zet('sensor.kaal_co2', twee);
  return buildHouse(exampleSite, reg, st, snapshot);
}
const kamer = (h: ReturnType<typeof metCo2>) => h.etages.flatMap((e) => e.ruimtes).find((r) => r.naam === 'Badkamer')!;

describe('CO2 in een kamer', () => {
  it('staat bij de meter, en de kamer houdt de hoogste', () => {
    const k = kamer(metCo2('629', '712.4'));
    expect(k.co2Ppm).toBe(712);
    const aranet = k.apparaten.find((d) => d.id === 'sensor.aranet_temperature')!;
    expect([aranet.meting?.co2Ppm, aranet.stand]).toEqual([629, '20,4° · 629 ppm CO2']);
    // Alleen CO2 meten is genoeg om een meter te zijn.
    const kaal = k.apparaten.find((d) => d.id === 'sensor.kaal_co2')!;
    expect([kaal.soort, kaal.standCode, kaal.stand]).toEqual(['meter', 'meting', '712 ppm CO2']);
  });

  it('is er niet als niets het meet, of de meter zwijgt', () => {
    expect(kamer(metCo2('unavailable', 'unknown')).co2Ppm).toBeUndefined();
    expect(buildHouse(exampleSite, registers, states, snapshot).etages.flatMap((e) => e.ruimtes).some((r) => r.co2Ppm != null)).toBe(false);
  });

  it('zegt wat een waarde betekent', () => {
    expect([799, 800, 1199, 1200].map(co2Oordeel)).toEqual(['goed', 'ventileren', 'ventileren', 'raam']);
  });
});

describe('de melding bij te veel CO2', () => {
  const ronde = (w: Co2Wacht, ppm: number | null, min: number, uur = 12, speelt: string[] = []) => w.ronde([{ id: 'salon', naam: 'Salon', ppm }], T0 + min * MIN, uur, new Set(speelt)).map((x) => x.ppm);

  it('komt na een kwartier, en gaat pas weg onder de 1000', () => {
    const w = new Co2Wacht();
    expect(ronde(w, 1250, 0)).toEqual([]);
    expect(ronde(w, 1300, 14)).toEqual([]);
    expect(ronde(w, 1300, CO2_NA_MS / MIN)).toEqual([1300]);
    expect(ronde(w, 1050, 20)).toEqual([1050]);
    expect(ronde(w, 999, 21)).toEqual([]);
    // Daarna begint het kwartier opnieuw.
    expect(ronde(w, 1300, 22)).toEqual([]);
  });

  it('begint opnieuw als het tussendoor lager was', () => {
    const w = new Co2Wacht();
    ronde(w, 1250, 0);
    ronde(w, 1190, 10);
    expect(ronde(w, 1250, 16)).toEqual([]);
  });

  it('komt niet s nachts, wel als het in de ochtend nog zo is; wat er al stond, blijft', () => {
    const w = new Co2Wacht();
    ronde(w, 1500, 0, 2);
    expect(ronde(w, 1500, 60, 3)).toEqual([]);
    expect(ronde(w, 1500, 300, 7)).toEqual([1500]);
    expect(ronde(w, 1500, 900, 23)).toEqual([1500]);
  });

  it('loopt door na een herstart, en houdt een uur vast als de meter zwijgt', () => {
    const w = new Co2Wacht();
    expect(ronde(w, 1100, 0, 12, ['salon'])).toEqual([1100]);
    expect(ronde(w, null, 30)).toEqual([1100]);
    expect(ronde(w, null, 70)).toEqual([]);
  });

  it('staat in de bel met een weg naar de kamer, is uit te zetten, en gaat niet naar de telefoon', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-co2-'));
    try {
      let uit: string[] = [];
      const s = new MeldingenStore({ logDir: dir, uit: () => uit });
      const bron = (o: Partial<MeldingenBron>): MeldingenBron => ({ nu: T0, zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null, ...o });
      const co2 = [{ id: 'woonkamer', naam: 'Woonkamer', ppm: 1350, hoogste: 1420, sindsMs: T0 - 20 * MIN }];
      s.bij(bron({ co2 }));
      const m = s.lijst(T0).actief[0]!;
      expect([m.titel, m.tekst, m.actie?.href]).toEqual(['Veel CO2 in de woonkamer', '1350 ppm. Zet een raam open of ventileer meer.', 'kamer.html#woonkamer']);
      expect(s.lijst(T0, 'en').actief[0]!.titel).toMatch(/^High CO2 in /);
      expect(s.speelt('co2')).toEqual(new Set(['woonkamer']));
      expect(groepVan('co2')).toBeNull();
      uit = ['co2'];
      expect(s.lijst(T0).actief).toEqual([]);
      uit = [];
      // Weet de dienst het nog niet (net gestart), dan blijft hij staan; is het voorbij, dan staat hij bij Eerder.
      s.bij(bron({}));
      expect(s.lijst(T0).actief).toHaveLength(1);
      s.bij(bron({ co2: [] }));
      expect(s.lijst(T0).actief).toEqual([]);
      expect(s.lijst(T0).eerder[0]!.titel).toBe('Er was veel CO2 in de woonkamer');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('een vraag over CO2', () => {
  const vraag = (tekst: string, lang: 'nl' | 'en' = 'nl') => {
    const b = begrijp(tekst, exampleSite, lang);
    return b.soort === 'huis' ? b.vraag : b.soort;
  };
  const kamers = [
    { naam: 'Woonkamer', temperatuurC: 21, geregeld: true, co2Ppm: 629 },
    { naam: 'Salon', temperatuurC: 20, geregeld: false, co2Ppm: 1250 },
    { naam: 'Hal', temperatuurC: null, geregeld: false },
  ];
  const zeg = (tekst: string, k: typeof kamers = kamers, lang: 'nl' | 'en' = 'nl') => {
    const q = vraag(tekst, lang);
    if (typeof q === 'string') return q;
    return ask(q, { config: exampleSite, snapshot, today: null, nowMs: T0, shadow: true, lang, kamers: k }).antwoord;
  };

  it('verstaat hem, met en zonder kamer', () => {
    expect(vraag('Hoeveel CO2 is er in de salon?')).toEqual({ kind: 'lucht', kamer: 'salon' });
    expect(vraag('Hoeveel CO2 is er in huis?')).toMatchObject({ kind: 'lucht' });
    expect(vraag('What is the CO2 level?', 'en')).toEqual({ kind: 'lucht' });
  });

  it('geeft de waarde met wat hij betekent', () => {
    expect(zeg('Hoeveel CO2 is er in de woonkamer?')).toBe('In de woonkamer is het 629 ppm CO2. Dat is goed.');
    expect(zeg('Hoeveel CO2 is er in de salon?')).toBe('In de salon is het 1250 ppm CO2. Zet een raam open.');
    expect(zeg('Hoeveel CO2 is er in de hal?')).toBe('In de hal staat geen CO2-meter.');
    expect(zeg('Hoeveel CO2 is er?')).toMatch(/629 ppm.*1250 ppm/);
    expect(zeg('Hoeveel CO2 is er?', kamers.slice(2))).toBe('Er is geen CO2-meter in huis.');
  });
});
