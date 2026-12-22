/*
 * Het voorbeeldhuis (besluit 237): een verzonnen huis met alles erin, op een
 * nagemaakt Home Assistant, achter `voorbeeld/` in de app. Dit bewaakt dat het
 * huis een geldige configuratie is, dat het nagemaakte Home Assistant doet wat
 * de dienst vraagt (en alleen in het geheugen), en dat de dienst het voorbeeld
 * doorgeeft met dezelfde controles als elders.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { relevantEntities } from '../src/adapters/homeassistant/mapping.js';
import { parseSiteConfig } from '../src/config/schema.js';
import { defaultStrategies } from '../src/index.js';
import { type Klok, beginKlok, dagBegin, seizoenVan, uurVoorUtc, weerOp } from '../src/voorbeeld/dag.js';
import { VOORBEELD_SITE, staten } from '../src/voorbeeld/huis.js';
import { NepHa } from '../src/voorbeeld/nep-ha.js';
import { type Ingrepen, KAMERS, type Meter, Verloop, moment } from '../src/voorbeeld/verloop.js';
import { laatsteMoment, vulAan } from '../src/voorbeeld/voorloop.js';
import { TodayCache, todayReport } from '../src/web/today.js';
import { WebServer } from '../src/web/server.js';
import type { Voorbeeld } from '../src/web/voorbeeld.js';

const NU = Date.UTC(2026, 6, 15, 10, 40);

describe('het voorbeeldhuis (besluit 237)', () => {
  it('is een geldige configuratie, en elke entiteit die de regeling leest bestaat', () => {
    const uit = parseSiteConfig(JSON.parse(JSON.stringify(VOORBEELD_SITE)), { knownStrategies: defaultStrategies().ids });
    expect(uit.ok, JSON.stringify(uit.ok ? null : uit.problems)).toBe(true);
    if (!uit.ok) return;
    const ids = new Set(staten({ minuut: 760, seizoen: 'zomer' }, new Map(), NU).map((s) => s.entity_id));
    const ontbreekt = [...relevantEntities(uit.config)].filter((id) => !ids.has(id));
    expect(ontbreekt).toEqual([]);
  });

  it('heeft geen namen van echte mensen, en geen adres of sleutel van een huis', () => {
    const tekst = JSON.stringify(VOORBEELD_SITE);
    expect(tekst).not.toMatch(/ricardo|cornelissen|saskia|dini|matts|mylan/i);
    expect(VOORBEELD_SITE.occupancy.map((o) => o.ref)).toEqual(['person.sam', 'person.noa']);
  });

  it('volgt de dag: op zon koelen en laden, \'s avonds voedt de batterij het huis', () => {
    const middag = moment({ minuut: 760, seizoen: 'zomer' });
    expect(middag).toMatchObject({ koelt: true, autoLaadt: true, droger: true });
    expect(middag.zonW).toBeGreaterThan(3500);
    const avond = moment({ minuut: 1340, seizoen: 'zomer' });
    expect(avond.zonW).toBe(0);
    expect(avond.batterijW).toBeLessThan(0);
    const winter = moment({ minuut: 450, seizoen: 'winter' });
    expect(winter).toMatchObject({ verwarmt: true, licht: false, koelt: false });
  });
});

describe('het weer in het voorbeeld (besluit 243)', () => {
  it('wisselt vanzelf met de klok: een bui op een zomermiddag, sneeuw op een winterochtend', () => {
    expect(weerOp({ minuut: 600, seizoen: 'zomer' })).toBe('zon');
    expect(weerOp({ minuut: 930, seizoen: 'zomer' })).toBe('regen');
    expect(weerOp({ minuut: 540, seizoen: 'winter' })).toBe('sneeuw');
    expect(weerOp({ minuut: 800, seizoen: 'winter' })).toBe('zon');
    // Een keuze van de bezoeker geldt de hele dag.
    expect(weerOp({ minuut: 600, seizoen: 'zomer', weer: 'sneeuw' })).toBe('sneeuw');
  });

  it('de panelen, het koelen, de screens en de temperatuur volgen het weer', () => {
    const zon = moment({ minuut: 760, seizoen: 'zomer', weer: 'zon' });
    const regen = moment({ minuut: 760, seizoen: 'zomer', weer: 'regen' });
    expect(regen.zonW).toBeLessThan(zon.zonW / 5);
    expect(regen.buitenC).toBeLessThan(zon.buitenC - 3);
    expect(zon).toMatchObject({ koelt: true, autoLaadt: true, droger: true });
    expect(regen).toMatchObject({ koelt: false, autoLaadt: false, droger: false, screensDicht: false, lampen: true });
    expect(moment({ minuut: 800, seizoen: 'winter', weer: 'sneeuw' }).zonW).toBeLessThan(50);
  });

  it('Home Assistant zegt het weer, en de screens gaan omhoog bij een bui', () => {
    let klok: Klok = { minuut: 840, seizoen: 'zomer', weer: 'zon' };
    const ha = new NepHa({ klok: () => klok, nu: () => NU });
    const stand = (id: string) => ha.standen.find((s) => s.entity_id === id)!;
    expect(stand('weather.thuis').state).toBe('sunny');
    expect(stand('cover.screen_woonkamer').state).toBe('closed');
    klok = { ...klok, weer: 'regen' };
    ha.ververs();
    expect(stand('weather.thuis').state).toBe('rainy');
    expect(stand('cover.screen_woonkamer').state).toBe('open');
    klok = { minuut: 540, seizoen: 'winter' };
    ha.ververs();
    expect(stand('weather.thuis').state).toBe('snowy');
  });

  it('Vandaag rekent opnieuw als de klok terugspringt, van juli naar januari', async () => {
    const strategies = defaultStrategies();
    const uit = parseSiteConfig(JSON.parse(JSON.stringify(VOORBEELD_SITE)), { knownStrategies: strategies.ids });
    if (!uit.ok) throw new Error('geen geldige configuratie');
    const logDir = await mkdtemp(join(tmpdir(), 'terug-test-'));
    let nu = NU;
    const cache = new TodayCache(logDir, uit.config, () => nu);
    const juli = await cache.get();
    nu = Date.UTC(2026, 0, 13, 9, 0);
    expect((await cache.get()).vanMs).toBeLessThan(juli.vanMs);
    await rm(logDir, { recursive: true, force: true });
  });
});

describe('Vandaag van vóór het openen (besluit 242)', () => {
  it('rekent de uren sinds middernacht na, en na een sprong vooruit het stuk ertussen', async () => {
    const strategies = defaultStrategies();
    const uit = parseSiteConfig(JSON.parse(JSON.stringify(VOORBEELD_SITE)), { knownStrategies: strategies.ids });
    if (!uit.ok) throw new Error('geen geldige configuratie');
    const logDir = await mkdtemp(join(tmpdir(), 'voorloop-test-'));
    try {
      const ha = new NepHa({ klok: () => ({ minuut: 760, seizoen: 'zomer' }), nu: () => NU });
      const begin = dagBegin('zomer', NU);
      const n = await vulAan({ config: uit.config, strategies, logDir, standen: (t) => ha.standenOp(t), vanMs: begin, totMs: NU });
      expect(n).toBeGreaterThan(200);

      // Om 12:40 staat de ochtend er al: temperaturen vanaf middernacht, de airco die vanaf elf uur koelt, en besluiten.
      const vandaag = await todayReport(logDir, uit.config, NU);
      const woonkamer = vandaag.zones.find((z) => z.kwartieren.some((k) => k != null))!;
      expect(woonkamer.kwartieren.slice(0, 4).every((k) => k != null)).toBe(true);
      const koelde = vandaag.apparaten.flatMap((a) => a.huidig).filter((s) => s.actie === 'cool');
      expect(koelde.length).toBeGreaterThan(0);
      expect(koelde[0]!.vanMs).toBeLessThan(NU - 60 * 60_000);
      expect(vandaag.besluiten.length).toBeGreaterThan(0);

      // De dagschuif drie uur vooruit: alleen het stuk ertussen komt erbij.
      const laatste = await laatsteMoment(logDir, begin, NU);
      expect(laatste).toBeGreaterThan(NU - 4 * 60_000);
      const later = NU + 3 * 3_600_000;
      expect(await vulAan({ config: uit.config, strategies, logDir, standen: (t) => ha.standenOp(t), vanMs: laatste! + 60_000, totMs: later })).toBe(Math.ceil((later - laatste! - 60_000) / 180_000));
      const middag = await todayReport(logDir, uit.config, later);
      expect(middag.kwartieren.slice(-8).every((q) => q.zonW != null)).toBe(true);
    } finally {
      await rm(logDir, { recursive: true, force: true });
    }
  });
});

describe('het verloop van het voorbeeldhuis (besluit 424)', () => {
  const dag = (seizoen: 'zomer' | 'winter', ingrepen?: Ingrepen) => new Verloop({ seizoen, begin: dagBegin(seizoen, NU), ...(ingrepen ? { ingrepen } : {}) });
  const etmaal = (v: Verloop, meter: Meter, dagen = 1) => Array.from({ length: 288 }, (_, i) => v.meter(meter, v.begin - dagen * 86_400_000 + i * 300_000));

  it('heeft echte zon: overdag elke vijf minuten anders, en geen sprongen als het weer wisselt', () => {
    for (const seizoen of ['zomer', 'winter'] as const) {
      const v = dag(seizoen);
      for (const rij of [etmaal(v, 'zonW', 0), etmaal(v, 'zonW', 1), etmaal(v, 'zonW', 4)]) {
        const top = Math.max(...rij);
        for (let i = 3; i < rij.length; i++) {
          if (rij[i]! > 100) expect(new Set(rij.slice(i - 3, i + 1)).size, `${seizoen} ${i}`).toBeGreaterThan(1);
          expect(Math.abs(rij[i]! - rij[i - 1]!), `${seizoen} ${i}`).toBeLessThan(top * 0.3);
        }
      }
    }
  });

  it('verwarmen en koelen met de hand verandert de kamer, vanaf het moment dat je het doet', () => {
    const warm: Ingrepen = new Map([['climate.air_conditioning_zolder', { state: 'heat', attributes: { temperature: 24 }, vanaf: 1080 }]]);
    const [gewoon, met] = [dag('winter'), dag('winter', warm)];
    expect(met.op(1080).temp.zolder).toBe(gewoon.op(1080).temp.zolder);
    expect(met.op(1170).temp.zolder).toBeGreaterThan(gewoon.op(1170).temp.zolder + 1);
    expect(met.op(1140).huisW).toBeGreaterThan(gewoon.op(1140).huisW + 300);
    // Koelen gaat via de knop van de regeling, zoals in een huis met een eigen automatisering.
    const koel: Ingrepen = new Map([['input_number.temp_airco_woonkamer_koelen', { state: '21', attributes: {}, vanaf: 1080 }]]);
    const [zomer, koeler] = [dag('zomer'), dag('zomer', koel)];
    expect(koeler.op(1085).klimaat.airco).toMatchObject({ stand: 'cool', doel: 21, bezig: true });
    expect(koeler.op(1170).temp.woonkamer).toBeLessThan(zomer.op(1170).temp.woonkamer - 0.8);
  });

  it('loopt door over middernacht, en blijft in een heel jaar binnen gewone grenzen', () => {
    for (const seizoen of ['zomer', 'winter'] as const) {
      const v = dag(seizoen);
      for (const k of KAMERS) expect(Math.abs(v.meter(k, v.begin) - v.meter(k, v.begin - 300_000))).toBeLessThan(0.3);
      for (let t = v.begin - 380 * 86_400_000; t < v.begin; t += 3 * 3_600_000) {
        for (const k of KAMERS) {
          expect(v.meter(k, t), k).toBeGreaterThan(k === 'zolder' ? 9 : 15);
          expect(v.meter(k, t), k).toBeLessThan(k === 'zolder' ? 29 : 27);
        }
      }
    }
  });

  it('de auto laadt ook in de winter, en raakt nooit leeg', () => {
    for (const seizoen of ['zomer', 'winter'] as const) {
      const v = dag(seizoen);
      expect(Array.from({ length: 7 }, (_, d) => etmaal(v, 'autoW', d + 1)).flat().some((w) => w > 1000), seizoen).toBe(true);
      for (let m = 0; m < 1440; m += 5) expect(v.op(m).autoPct, `${seizoen} ${m}`).toBeGreaterThan(35);
    }
  });

  it('de meters van Energie kloppen met elkaar: wat erin gaat, gaat er ook uit', async () => {
    const { TELLERS } = await import('../src/voorbeeld/huis.js');
    const v = dag('zomer');
    const kWh = (id: string) => v.gemiddeld(v.begin - 86_400_000, v.begin, TELLERS[id]!.som) * 24;
    const erin = kWh('sensor.p1_afname_totaal') + kWh('sensor.omvormer_opbrengst_totaal') + kWh('sensor.thuisbatterij_ontladen');
    const eruit = kWh('sensor.p1_teruglevering_totaal') + kWh('sensor.thuisbatterij_geladen') + kWh('sensor.laadpaal_energie') + v.gemiddeld(v.begin - 86_400_000, v.begin, (m) => m('huisW')) * 24;
    expect(Math.abs(erin - eruit)).toBeLessThan(erin * 0.01);
  });
});

describe('het nagemaakte Home Assistant (besluit 237)', () => {
  const klok = { minuut: 760, seizoen: 'zomer' as const };

  it('volgt de klok: andere standen op een ander moment', () => {
    let nu: { minuut: number; seizoen: 'zomer' | 'winter' } = klok;
    const ha = new NepHa({ klok: () => nu, nu: () => NU });
    const stand = (id: string) => ha.standen.find((s) => s.entity_id === id)!;
    expect(stand('climate.air_conditioning_woonkamer').state).toBe('cool');
    expect(Number(stand('sensor.omvormer_vermogen').state)).toBeGreaterThan(3500);
    nu = { minuut: 450, seizoen: 'winter' };
    ha.ververs();
    expect(stand('climate.beneden').attributes['hvac_action']).toBe('heating');
    expect(stand('sensor.omvormer_vermogen').state).toBe('0');
  });

  it('spreekt het protocol: aanmelden, standen, bedienen en meterstanden', async () => {
    const ha = new NepHa({ klok: () => klok, nu: () => NU });
    const poort = await ha.start();
    const ws = new WebSocket(`ws://127.0.0.1:${poort}/api/websocket`);
    const berichten: Record<string, unknown>[] = [];
    const wacht = (f: (b: Record<string, unknown>) => boolean) =>
      new Promise<Record<string, unknown>>((ok) => {
        const kijk = () => {
          const b = berichten.find(f);
          if (b) ok(b);
          else setTimeout(kijk, 10);
        };
        kijk();
      });
    ws.addEventListener('message', (e) => berichten.push(JSON.parse(String(e.data)) as Record<string, unknown>));
    await wacht((b) => b['type'] === 'auth_required');
    ws.send(JSON.stringify({ type: 'auth', access_token: 'x' }));
    await wacht((b) => b['type'] === 'auth_ok');
    ws.send(JSON.stringify({ id: 1, type: 'subscribe_events', event_type: 'state_changed' }));
    ws.send(JSON.stringify({ id: 2, type: 'call_service', domain: 'light', service: 'turn_on', service_data: {}, target: { entity_id: 'light.slaapkamer' } }));
    const event = await wacht((b) => b['type'] === 'event' && (b['event'] as { data?: { entity_id?: string } }).data?.entity_id === 'light.slaapkamer');
    expect((event['event'] as { data: { new_state: { state: string } } }).data.new_state.state).toBe('on');
    ws.send(JSON.stringify({ id: 3, type: 'recorder/statistics_during_period', start_time: new Date(NU - 2 * 86_400_000).toISOString(), end_time: new Date(NU).toISOString(), statistic_ids: ['sensor.omvormer_opbrengst_totaal'], period: 'day', types: ['change'] }));
    const stat = await wacht((b) => b['id'] === 3);
    const dagen = (stat['result'] as Record<string, { change: number }[]>)['sensor.omvormer_opbrengst_totaal']!;
    expect(dagen.length).toBeGreaterThanOrEqual(2);
    expect(dagen[0]!.change).toBeGreaterThan(1);
    ws.send(JSON.stringify({ id: 4, type: 'iets/onbekends' }));
    expect(await wacht((b) => b['id'] === 4)).toMatchObject({ success: false });
    expect(ha.bediend).toEqual(['light.turn_on']);
    ws.close();
    await ha.stop();
  });
});

describe('het voorbeeld in de dienst (besluit 237)', () => {
  async function dienst() {
    const gezien: string[] = [];
    const voorbeeld = {
      verzoek: async (_req: IncomingMessage, res: ServerResponse, pad: string, zoek: string) => {
        gezien.push(pad + zoek);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end('{"ok":true}');
      },
    } as unknown as Voorbeeld;
    const web = new WebServer({ access: { kind: 'open' }, port: 0, host: '127.0.0.1', webDir: '.', config: null, latest: () => null, voorbeeld });
    const poort = await web.start();
    return { web, gezien, basis: `http://127.0.0.1:${poort}` };
  }

  it('geeft alles onder voorbeeld/ door, ook zonder huis', async () => {
    const { web, gezien, basis } = await dienst();
    expect((await fetch(`${basis}/voorbeeld/api/huis?taal=nl`)).status).toBe(200);
    const naar = await fetch(`${basis}/voorbeeld`, { redirect: 'manual' });
    expect(naar.headers.get('location')).toBe('voorbeeld/thuis.html');
    expect(gezien).toEqual(['/api/huis?taal=nl']);
    await web.stop();
  });

  it('met de hand en witgoed mogen schrijven; eerst kreeg met de hand 405 (besluit 238)', async () => {
    type Opties = ConstructorParameters<typeof WebServer>[0];
    const hand = { hand: {}, aan: () => false, schakelaars: () => [], knoppen: () => [] } as unknown as NonNullable<Opties['hand']>;
    const witgoed = { nuStarten: async () => ({ ok: true, knop: 'button.droger_start' }), stand: () => ({ kan: true, reden: null, gestartMs: null }) } as unknown as NonNullable<Opties['witgoed']>;
    const config = { timezone: 'Europe/Amsterdam', zones: [], actuators: [], deferrables: [{ id: 'droger', name: 'Droger' }] } as unknown as NonNullable<Opties['config']>;
    const web = new WebServer({ access: { kind: 'open' }, port: 0, host: '127.0.0.1', webDir: '.', config, latest: () => null, hand, witgoed });
    const basis = `http://127.0.0.1:${await web.start()}`;
    const post = (pad: string, body: unknown) => fetch(basis + pad, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    // De brug staat uit: de deur antwoordt zelf, niet de muur van "leest alleen".
    expect((await post('/api/hand', { id: 'climate.x' })).status).toBe(409);
    expect((await post('/api/witgoed', { id: 'droger', start: true })).status).toBe(200);
    expect((await post('/api/witgoed', { id: 'droger' })).status).toBe(400);
    await web.stop();
  });

  it('een opdracht alleen als JSON, en van de eigen pagina', async () => {
    const { web, gezien, basis } = await dienst();
    expect((await fetch(`${basis}/voorbeeld/api/licht`, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } })).status).toBe(403);
    expect((await fetch(`${basis}/voorbeeld/api/licht`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', origin: 'https://kwaad.example' } })).status).toBe(403);
    expect((await fetch(`${basis}/voorbeeld/api/licht`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })).status).toBe(200);
    expect(gezien).toEqual(['/api/licht']);
    await web.stop();
  });
});

describe('het voorbeeldhuis op de echte dag (kwaliteitsronde 3, blok 8)', () => {
  const amsterdam = (ms: number) => new Date(ms).toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' });

  it('volgt het seizoen van vandaag: april tot en met september zomer, oktober tot en met maart winter', () => {
    expect([Date.UTC(2026, 2, 31, 21, 0), Date.UTC(2026, 2, 31, 22, 30), Date.UTC(2026, 8, 30, 21, 0), Date.UTC(2026, 8, 30, 22, 30), Date.UTC(2026, 11, 11, 5)].map(seizoenVan)).toEqual(['winter', 'zomer', 'zomer', 'winter', 'winter']);
  });

  it('kent de zomertijd zonder Intl, ook op de dagen dat de klok verzet wordt', () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 3_600_000 * 7) {
      const tekst = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Amsterdam', timeZoneName: 'shortOffset' }).formatToParts(t).find((x) => x.type === 'timeZoneName')!.value;
      expect(uurVoorUtc(t), new Date(t).toISOString()).toBe(tekst === 'GMT+2' ? 2 : 1);
    }
  });

  it('begint vandaag om 13:00, en middernacht klopt ook als de klok die nacht verzet wordt', () => {
    const nu = Date.UTC(2026, 11, 11, 4, 56);
    expect(beginKlok(nu)).toEqual({ minuut: 780, seizoen: 'winter' });
    expect(amsterdam(dagBegin('winter', nu) + 780 * 60_000)).toBe('11-12-2026, 13:00');
    // De andere kant van het jaar: 15 juli, zoals eerst.
    expect(amsterdam(dagBegin('zomer', nu))).toBe('15-07-2026, 00:00');
    // 29 maart 2026 gaat de klok vooruit, 25 oktober terug: middernacht blijft middernacht.
    expect(amsterdam(dagBegin('winter', Date.UTC(2026, 2, 29, 12)))).toBe('29-03-2026, 00:00');
    expect(amsterdam(dagBegin('winter', Date.UTC(2026, 9, 25, 12)))).toBe('25-10-2026, 00:00');
    expect(amsterdam(dagBegin('zomer', Date.UTC(2026, 6, 20, 22, 30)))).toBe('21-07-2026, 00:00');
  });

  it('heeft een gewoon sluipverbruik: rond 110 W in de nacht, niet meer 610 W (F6)', () => {
    const uurVan = (v: Verloop, dag: number, uur: number) => v.gemiddeld(v.begin + (dag * 24 + uur) * 3_600_000, v.begin + (dag * 24 + uur + 1) * 3_600_000, (m) => m('huisW'));
    const huizen = (['winter', 'zomer'] as const).map((seizoen) => new Verloop({ seizoen, begin: dagBegin(seizoen, NU) }));
    for (const v of huizen) for (const dag of [-1, -6]) {
      for (const uur of [1, 2, 3, 4]) expect(uurVan(v, dag, uur)).toBeGreaterThanOrEqual(100);
      for (const uur of [1, 2, 3, 4]) expect(uurVan(v, dag, uur)).toBeLessThanOrEqual(125);
      const etmaal = Array.from({ length: 24 }, (_, u) => uurVan(v, dag, u)).reduce((a, b) => a + b, 0);
      // Wat altijd aan staat is een klein deel van de dag, niet 90%.
      expect((110 * 24) / etmaal).toBeLessThan(0.4);
    }
    // Niet elke nacht precies even veel.
    expect(new Set(Array.from({ length: 30 }, (_, d) => Math.round(uurVan(huizen[0]!, -1 - d, 3)))).size).toBeGreaterThan(5);
    // 's Avonds brandt het licht nog wel.
    expect(moment({ minuut: 21 * 60, seizoen: 'winter' }).huisW).toBeGreaterThan(moment({ minuut: 3 * 60, seizoen: 'winter' }).huisW + 300);
  });
});
