/**
 * Rond de regelaar (besluit 451): is een kamer er klaar voor, de weg terug
 * vanuit SunArc zelf, de deur naar Home Assistant, en het scherm *Wie regelt*.
 */

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { afterEach, describe, expect, it } from 'vitest';

import { isRegelCall } from '../src/adapters/homeassistant/client.js';
import type { SiteConfig } from '../src/core/model.js';
import type { Moment } from '../src/divergence/read.js';
import { maakRegelen, type RegelenNodig } from '../src/start/regelen.js';
import type { Diensten, Verzoek } from '../src/web/diensten.js';
import { inSchaduw, kijktOveralMee, meekijkKamers } from '../src/web/meekijken.js';
import { regelenRoutes } from '../src/web/routes/regelen.js';
import { KlaarMeter, KlaarTeller, klaarPunten, vaakBijgesteld, type KlaarInvoer } from '../src/web/regelt-klaar.js';
import { naamVoorTeken } from '../src/web/regelaar.js';
import { NIETS_GEREGELD, RegeltStore } from '../src/web/regelt.js';
import { beoordeelTerug, terugStappen } from '../src/web/terugzetten.js';
import { exampleSite } from './site.js';

const opruimen: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of opruimen.splice(0)) await f();
});
const map = async () => {
  const m = await mkdtemp(join(tmpdir(), 'hems-klaar-'));
  opruimen.push(() => rm(m, { recursive: true, force: true }));
  return m;
};
const UUR = 3_600_000;
const DAG = 24 * UUR;
// 1 januari 2026, middernacht in Amsterdam.
const T0 = Date.parse('2025-12-31T23:00:00Z');
type Punt = Parameters<KlaarTeller['voeg']>[0];
const moment = (tMs: number, c: number, o: Partial<Moment> = {}): Punt =>
  ({ tMs, mode: 'dag', zones: [{ id: 'woonkamer', temperatureC: c }], observed: { nest: 'heat@20' }, observedAction: { nest: 'heating' }, ...o }) as unknown as Punt;

describe('is een kamer klaar?', () => {
  it('telt dagen met genoeg metingen, dagen dat er verwarmd werd, en wat de kamer haalt', () => {
    const t = new KlaarTeller(exampleSite);
    for (let d = 0; d < 16; d++) {
      for (let u = 0; u < (d === 15 ? 6 : 24); u++) {
        // Acht dagen werkte de verwarming; op zo'n dag haalt de kamer 19,4 graden.
        const aan = d < 8;
        t.voeg(moment(T0 + d * DAG + u * UUR, u === 15 ? 19.4 : 18, { observedAction: { nest: aan ? 'heating' : 'idle' } }));
      }
    }
    const k = t.klaar(T0 + 16 * DAG)['woonkamer']!;
    expect(k).toEqual({ dagen: 15, gewerkt: 8, haaltC: 19.5, bijgesteldPerWeek: 0 });
    // Een thermostaat die op verwarmen staat maar stil is, werkte niet; zegt hij niets, dan telt zijn stand.
    const stil = new KlaarTeller(exampleSite);
    for (let u = 0; u < 24; u++) stil.voeg(moment(T0 + u * UUR, 18, { observedAction: {} }));
    expect(stil.klaar(T0 + DAG)['woonkamer']!.gewerkt).toBe(1);
  });

  it('telt een keer bijstellen één keer, ook al staat het in elk besluit', () => {
    const t = new KlaarTeller(exampleSite);
    for (let u = 0; u < 48; u++) t.voeg(moment(T0 + u * UUR, 19, { ingrepen: u < 5 ? [{ id: 'nest', sindsMs: T0 }] : u > 40 ? [{ id: 'nest', sindsMs: T0 + 40 * UUR }] : [] }));
    expect(t.klaar(T0 + 2 * DAG)['woonkamer']!.bijgesteldPerWeek).toBe(1);
    // Wat langer dan twee weken geleden is, telt niet meer.
    expect(t.klaar(T0 + 30 * DAG)['woonkamer']!.bijgesteldPerWeek).toBe(0);
  });

  it('telt een thermostaat die alleen aan en uit kent, ook als hij niet zegt of hij verwarmt', () => {
    const dagen = (stand: string, c: number) => {
      const t = new KlaarTeller(exampleSite);
      for (let u = 0; u < 24; u++) t.voeg(moment(T0 + u * UUR, c, { zones: [{ id: 'badkamer', temperatureC: c }] as never, observed: { badkamer: stand }, observedAction: {} }));
      return t.klaar(T0 + DAG)['badkamer']!.gewerkt;
    };
    expect(dagen('heat_cool@20', 18)).toBe(1);
    expect(dagen('auto@20', 18)).toBe(1);
    // Hij staat aan, maar de kamer is al warm genoeg: dan verwarmt hij niet.
    expect(dagen('heat_cool@18', 19)).toBe(0);
    expect(dagen('off@20', 18)).toBe(0);
  });

  it('telt niet als bijstellen wat Extra warm nu zelf doet', () => {
    const t = new KlaarTeller(exampleSite);
    // Twee keer om negen uur 's ochtends op 21 graden, een keer 's avonds, en een keer om negen uur juist lager.
    const keren = [[9, 21], [33, 21], [67, 21], [81, 15]] as const;
    for (let u = 0; u < 96; u++) {
      const k = keren.find(([v]) => u >= v && u < v + 3);
      t.voeg(moment(T0 + u * UUR, 19, { observed: { nest: `heat@${k?.[1] ?? 20}` }, ingrepen: k ? [{ id: 'nest', sindsMs: T0 + k[0] * UUR }] : [] }));
    }
    const met = (heat: number): SiteConfig => ({ ...exampleSite, zones: exampleSite.zones.map((z) => (z.id === 'woonkamer' ? { ...z, extraHeat: [{ fromMinute: 510, toMinute: 630, days: 'all' as const, heat }] } : z)) });
    const perWeek = (c: SiteConfig) => t.klaar(T0 + 4 * DAG, c)['woonkamer']!.bijgesteldPerWeek;
    expect(perWeek(exampleSite)).toBe(2);
    expect(perWeek(met(21))).toBe(1);
    // Is Extra warm minder warm dan de bewoner het zette, dan telt het gewoon.
    expect(perWeek(met(20.5))).toBe(2);
  });

  it('leest het logboek op de achtergrond, en zegt zolang dat hij het nog niet weet', async () => {
    const m = await map();
    await writeFile(join(m, 'decisions-2026-01-02.ndjson'), 'geen json\n');
    const meter = new KlaarMeter(m, () => exampleSite);
    expect(meter.nu(T0 + 3 * DAG)).toBeNull();
    await meter.lees(T0 + 3 * DAG);
    expect(meter.nu(T0 + 3 * DAG)).toMatchObject({ woonkamer: { dagen: 0 }, zolder: { dagen: 0 } });
  });

  const zone = exampleSite.zones.find((z) => z.id === 'woonkamer')!;
  const goed: KlaarInvoer = {
    config: exampleSite,
    zone,
    meting: { dagen: 20, gewerkt: 12, haaltC: 19.5, bijgesteldPerWeek: 0.5 },
    elektrisch: new Set(),
    terugweg: true,
    integratie: true,
    proef: { id: 'x', opMs: 1, goed: true, mislukt: [] },
    proefLoopt: false,
  };
  const mist = (o: Partial<KlaarInvoer>) => klaarPunten({ ...goed, ...o }).filter((p) => !p.goed).map((p) => p.id);

  it('zegt per punt wat er nog mist', () => {
    expect(mist({})).toEqual([]);
    expect(mist({ meting: { ...goed.meting!, gewerkt: 6 } })).toEqual(['gemeten']);
    expect(mist({ meting: { ...goed.meting!, haaltC: 19 } })).toEqual(['doel']);
    expect(mist({ proef: null })).toEqual(['vangnet']);
    expect(mist({ integratie: false })).toEqual(['vangnet']);
    expect(mist({ terugweg: false })).toEqual(['terugweg']);
    expect(mist({ meting: null })).toEqual(['gemeten', 'doel']);
  });

  it('houdt een kamer niet dicht omdat de bewoner vaak zelf bijstelt, maar geeft dan een tip', () => {
    const vaak = { ...goed.meting!, bijgesteldPerWeek: 4.5 };
    expect(mist({ meting: vaak })).toEqual([]);
    expect(vaakBijgesteld(vaak)).toBe(4.5);
    expect(vaakBijgesteld({ ...vaak, bijgesteldPerWeek: 1 })).toBeNull();
    expect(vaakBijgesteld(null)).toBeNull();
  });

  it('wil van elektrische verwarming en airco weten wat ze vragen, van een thermostaat op de cv niet', () => {
    const zonder = (id: string): SiteConfig => ({ ...exampleSite, actuators: exampleSite.actuators.map((a) => (a.id === id ? { ...a, power: { estimatedW: 0 } } : a)) });
    const bad = exampleSite.zones.find((z) => z.id === 'badkamer')!;
    expect(mist({ config: zonder('ac-woonkamer') })).toEqual(['vermogen']);
    expect(klaarPunten({ ...goed, zone: bad }).some((p) => p.id === 'vermogen')).toBe(false);
    expect(mist({ zone: bad, elektrisch: new Set(['badkamer']) })).toEqual(['vermogen']);
  });
});

describe('de weg terug vanuit SunArc zelf', () => {
  const t = (state: string, temperature: number | null, hvac_modes = ['off', 'heat']) => ({ state, attributes: { ...(temperature == null ? {} : { temperature }), hvac_modes } });
  const o = { gezet: { standen: ['heat'], doelC: 21 }, doe: { stand: 'heat' as const, minstensC: 18 } };

  it('laat staan wat de bewoner veranderde, en wat al goed is', () => {
    expect(beoordeelTerug({ ...o, doe: { stand: 'heat', doelC: 18 } }, t('heat', 21))).toBe('zou-doen');
    expect(beoordeelTerug({ ...o, doe: { stand: 'heat', doelC: 18 } }, t('heat', 23))).toBe('bewoner');
    expect(beoordeelTerug(o, t('heat', 21))).toBe('al-goed');
    expect(beoordeelTerug({ ...o, doe: { stand: 'auto' } }, t('heat', 21))).toBe('geweigerd');
    expect(beoordeelTerug(o, undefined)).toBe('onbereikbaar');
    expect(beoordeelTerug(o, t('unavailable', null))).toBe('onbereikbaar');
  });

  it('herkent ook de stand van vlak voor een opdracht die nog onderweg was', () => {
    const p = { gezet: { standen: ['heat'], doelC: 21 }, doe: { stand: 'off' as const }, ook: { standen: ['heat'], doelC: 17 } };
    expect(beoordeelTerug(p, t('heat', 17))).toBe('zou-doen');
    expect(beoordeelTerug(p, t('heat', 19))).toBe('bewoner');
  });

  it('vraagt alleen wat nog anders staat', () => {
    expect(terugStappen({ stand: 'heat', minstensC: 18 }, t('heat', 21))).toEqual([]);
    expect(terugStappen({ stand: 'heat', minstensC: 18 }, t('off', 7))).toEqual([
      { dienst: 'set_hvac_mode', data: { hvac_mode: 'heat' } },
      { dienst: 'set_temperature', data: { temperature: 18 } },
    ]);
    expect(terugStappen({ stand: 'off' }, t('heat', 21))).toEqual([{ dienst: 'set_hvac_mode', data: { hvac_mode: 'off' } }]);
  });
});

describe('de deur naar een geregelde kamer', () => {
  const mag = [{ id: 'climate.kamer', standen: ['off', 'heat', 'eigen'], min: 7, max: 25 }];
  const kan = (service: string, data: Record<string, unknown>, target: Record<string, unknown> = { entity_id: 'climate.kamer' }, domain = 'climate') => isRegelCall(domain, service, data, target, mag);

  it('laat alleen een stand of een doel door, op een apparaat uit de lijst', () => {
    expect(kan('set_hvac_mode', { hvac_mode: 'heat' })).toBe(true);
    expect(kan('set_temperature', { temperature: 21 })).toBe(true);
    expect(isRegelCall('climate', 'set_temperature', { temperature: 21 }, { entity_id: 'climate.kamer' }, [])).toBe(false);
    expect(kan('set_hvac_mode', { hvac_mode: 'cool' })).toBe(false);
    expect(kan('set_hvac_mode', { hvac_mode: 'eigen' })).toBe(false);
    expect(kan('set_temperature', { temperature: 26 })).toBe(false);
    expect(kan('set_temperature', { temperature: 21, hvac_mode: 'heat' })).toBe(false);
    expect(kan('set_temperature', { temperature: 21 }, { entity_id: 'climate.ander' })).toBe(false);
    expect(kan('set_temperature', { temperature: 21 }, { entity_id: ['climate.kamer', 'climate.ander'] })).toBe(false);
    expect(kan('set_temperature', { temperature: 21 }, { entity_id: 'climate.kamer', area_id: 'zolder' })).toBe(false);
    expect(kan('turn_off', {})).toBe(false);
    expect(kan('set_hvac_mode', { hvac_mode: 'heat' }, { entity_id: 'climate.kamer' }, 'switch')).toBe(false);
  });
});

describe('waar SunArc meekijkt', () => {
  it('weet het per kamer, en vanaf wanneer', () => {
    const s = new Map([['woonkamer', 1000]]);
    expect(inSchaduw(true, 'woonkamer')).toBe(true);
    expect(inSchaduw(s, 'woonkamer')).toBe(false);
    expect(inSchaduw(s, 'woonkamer', 500)).toBe(true);
    expect(meekijkKamers(s, exampleSite.zones).map((z) => z.id)).toEqual(['badkamer', 'zolder']);
    expect([kijktOveralMee(s), kijktOveralMee(new Map()), kijktOveralMee(true), kijktOveralMee(false)]).toEqual([false, true, true, false]);
  });
});

describe('wat bewaard blijft', () => {
  it('leest een kapot bestand als niets: dan regelt SunArc nergens', async () => {
    const m = await map();
    await writeFile(join(m, 'regelt.json'), '{"versie":1,"kamers":');
    expect(await new RegeltStore(m).load()).toEqual(NIETS_GEREGELD);
    await writeFile(join(m, 'regelt.json'), JSON.stringify({ versie: 1, kamers: { a: true, b: { sindsMs: 1, voor: {} } } }));
    expect(Object.keys((await new RegeltStore(m).load()).kamers)).toEqual(['b']);
  });
});

describe('het blad Automatisch regelen', () => {
  it('noemt een kamer en een apparaat zoals ze in de app heten, niet zoals in Home Assistant (1 januari 2027)', async () => {
    const zone = exampleSite.zones[0]!;
    const apparaat = zone.actuatorIds[0]!;
    const layout = { kamers: [{ id: 'k', naam: 'Kamer van Noa', etage: 'begane', regelzone: zone.id, zones: [], rollen: [], bronnen: [] }], apparaten: { [apparaat]: { naam: 'Radiator Noa', kamer: 'k', zone: null } } };
    const maak = async (l: unknown) =>
      (await maakRegelen({
        logDir: await map(), client: {}, allStates: new Map(), klopt: {}, teken: () => null, plan: () => null, telefoons: () => [], taal: () => 'nl',
        runner: () => ({ config: exampleSite, latest: null, ingrepenNu: () => ({}), actueel: () => null }),
        layout: () => l,
      } as unknown as RegelenNodig));
    const r = await maak(layout);
    const k = r.blad()!.kamers.find((x) => x.id === zone.id)!;
    expect([k.naam, k.apparaten.find((a) => a.id === apparaat)!.naam]).toEqual(['Kamer van Noa', 'Radiator Noa']);
    // Het vangnet in Home Assistant noemt de kamer in zijn melding net zo.
    expect(r.regelaar.voorTeken()!.kamers.find((x) => x.id === zone.id)!.naam).toBe('Kamer van Noa');
    // Een lange naam of een stuurteken mag het vangnet niet uitzetten: SunArc Link neemt 1 tot 80 tekens aan.
    const lang = await maak({ ...layout, kamers: [{ ...layout.kamers[0]!, naam: `${'a'.repeat(40)} ·\n${'b'.repeat(40)}` }] });
    const gestuurd = lang.regelaar.voorTeken()!.kamers.find((x) => x.id === zone.id)!.naam;
    expect(gestuurd).toMatch(/^[^\x00-\x1f]{1,80}$/u);
    expect([naamVoorTeken('\n\t', 'Zolder'), naamVoorTeken(undefined, ''), [...naamVoorTeken('🏠'.repeat(90))].length]).toEqual(['Zolder', '-', 80]);
    // Zonder eigen indeling: de naam uit de configuratie.
    expect((await maak(null)).blad()!.kamers.find((x) => x.id === zone.id)!.naam).toBe(zone.name);
  });
});

describe('api/regelt', () => {
  const doe = async (body: unknown, o: { rol?: string; hoofd?: boolean; regelen?: unknown } = {}) => {
    const gedaan: unknown[] = [];
    const regelen = 'regelen' in o ? o.regelen : {
      blad: () => ({ kamers: [] }),
      zetAan: async (k: string) => (gedaan.push(['aan', k]), k === 'zolder' ? { ok: false, reden: 'nog niet klaar' } : { ok: true }),
      regelaar: {
        zetUit: async (k?: string[]) => (gedaan.push(['uit', k]), []),
        kamerKlaar: async (k: string) => (gedaan.push(['weer', k]), k !== 'zolder'),
        verder: async () => void gedaan.push(['verder']),
        begeleidProef: (k: string) => (gedaan.push(['proef', k]), k === 'zolder' ? 'geen-vangnet' : 'begonnen'),
      },
    };
    const uit = { status: 0, body: null as Record<string, unknown> | null };
    const res = { writeHead: (s: number) => void (uit.status = s), setHeader: () => {}, end: (t: string) => void (uit.body = JSON.parse(t)) };
    const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), { headers: { 'content-type': 'application/json' } });
    const d = { options: { regelen }, bezoeker: async () => ({ rol: o.rol ?? 'bewoner' }), hoofd: async () => o.hoofd ?? false } as unknown as Diensten;
    await regelenRoutes(d, { req, res, path: '/api/regelt', method: body === undefined ? 'GET' : 'POST', access: { kind: 'token' } } as unknown as Verzoek);
    return { ...uit, gedaan };
  };

  it('laat iedere bewoner stoppen, maar alleen de hoofdgebruiker of beheerder aanzetten', async () => {
    expect(await doe({ stop: true })).toMatchObject({ status: 200, gedaan: [['uit', undefined]] });
    expect(await doe({ kamer: 'badkamer', aan: false })).toMatchObject({ status: 200, gedaan: [['uit', ['badkamer']]] });
    // Een eigen bijstelling teruggeven (besluit 457) mag ook elke bewoner.
    expect(await doe({ kamer: 'badkamer', weer: true })).toMatchObject({ status: 200, gedaan: [['weer', 'badkamer']] });
    expect((await doe({ kamer: 'zolder', weer: true })).status).toBe(409);
    for (const b of [{ kamer: 'badkamer', aan: true }, { kamer: 'badkamer', proef: true }, { verder: true }]) {
      expect(await doe(b)).toMatchObject({ status: 403, gedaan: [] });
      expect((await doe(b, { hoofd: true })).status).toBe(200);
      expect((await doe(b, { rol: 'beheerder' })).status).toBe(200);
    }
  });

  it('zegt waarom iets niet kan', async () => {
    expect(await doe({ kamer: 'zolder', aan: true }, { hoofd: true })).toMatchObject({ status: 409, body: { fout: 'nog niet klaar' } });
    expect((await doe({ kamer: 'zolder', proef: true }, { hoofd: true })).status).toBe(409);
    expect((await doe({ aan: true }, { hoofd: true })).status).toBe(400);
    expect((await doe(undefined, { regelen: undefined })).status).toBe(503);
    expect((await doe(undefined)).status).toBe(200);
  });
});
