/*
 * Verwarmen in een ruimte buiten (besluit 432): Klaar om begint op tijd, een
 * eigen eind los van het dagdeel, de meldingen, wat hij leert, en wanneer de
 * ruimte op Vandaag staat. Met een nagemaakt tuinhuis dat echt warm wordt.
 */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isNotifyCall } from '../src/adapters/homeassistant/client.js';
import { beginVoor, BuitenKlimaat, type BuitenMelding, buitenStukken, dichteRuimtes, GOK, opwarmMs, vooruitBuiten } from '../src/web/buitenklimaat.js';
import { Handbediening } from '../src/web/hand.js';
import { outsideFromNames } from '../src/web/house-indeling.js';
import { alsMelding } from '../src/web/push.js';

const UUR = 3_600_000;
const MIN = 60_000;
const ID = 'climate.tuinhuis';
const ECHT = { perUur: 11, k: 0.4 };

async function tuinhuis(o: { map?: string; begin?: number; huis?: { w: number } } = {}) {
  const map = o.map ?? (await mkdtemp(join(tmpdir(), 'buiten-')));
  const nu = { ms: o.begin ?? Date.UTC(2026, 11, 23, 14, 0) };
  const lucht = { c: 3 };
  let binnen = 6;
  let stand: { state: string; doel: number; preset: string } = { state: 'off', doel: 20, preset: 'Beide' };
  const gedaan: string[] = [];
  const meldingen: BuitenMelding[] = [];
  const stookt = () => stand.state === 'heat' && binnen < stand.doel;
  const staat = () => ({ state: stand.state, attributes: { hvac_modes: ['off', 'heat'], preset_modes: ['Haard', 'Heater', 'Beide'], preset_mode: stand.preset, min_temp: 10, max_temp: 25, target_temp_step: 0.5, temperature: stand.doel, current_temperature: Math.round(binnen * 10) / 10, hvac_action: stookt() ? 'heating' : stand.state === 'heat' ? 'idle' : 'off' } });
  const klok = () => new Date(nu.ms).toISOString().slice(11, 16);
  const hand = new Handbediening({
    state: (id) => (id === ID ? staat() : undefined),
    zet: async () => undefined,
    kies: async () => undefined,
    klimaat: async (_id, s) => {
      gedaan.push(`${klok()} ${s === 'uit' ? 'uit' : `aan ${s.warm}`}`);
      stand = s === 'uit' ? { ...stand, state: 'off' } : { ...stand, state: 'heat', doel: s.warm };
    },
    voorinstelling: async (_id, p) => {
      stand = { ...stand, preset: p };
    },
    temperatuur: async () => undefined,
    schakel: async () => undefined,
    nu: () => nu.ms,
    map,
  });
  const b = new BuitenKlimaat({
    ruimtes: () => [{ id: 'tuinhuis', naam: 'Tuinhuis', soort: 'tuinhuis', temperatuurC: binnen, meter: 'Sensor', klimaat: [{ id: ID, naam: 'Kachels' }] }],
    state: (id) => (id === ID ? staat() : undefined),
    buitenC: () => lucht.c,
    hand,
    kanHand: () => [ID],
    wattVan: () => (stookt() ? 2600 : 0),
    aansluiting: () => (o.huis ? { huisW: o.huis.w + (stookt() ? 2600 : 0), kanW: 8050, margeW: 460, fasen: 1 } : null),
    meld: async (m) => void meldingen.push(m),
    nu: () => nu.ms,
    map,
  });
  await b.klaar();
  /** De minuten lopen: eerst het weer in huis, dan de dienst. */
  async function loop(minuten: number) {
    for (let i = 0; i < minuten; i++) {
      nu.ms += MIN;
      binnen += (((stookt() ? ECHT.perUur : 0) - ECHT.k * (binnen - lucht.c)) * MIN) / UUR;
      await hand.ronde();
      await b.ronde();
    }
  }
  return { b, hand, nu, lucht, loop, gedaan, meldingen, map, warm: () => binnen, zet: (s: Partial<typeof stand>) => (stand = { ...stand, ...s }) };
}

describe('een ruimte buiten verwarmen (besluit 432)', () => {
  it('rekent hoe lang het duurt, en zegt eerlijk dat het niet lukt', () => {
    // Gemeten in een echt tuinhuis: van 6,3 naar 18,3 graden in een uur en drie kwartier.
    expect(opwarmMs(6.3, 18.3, 2.5, GOK)! / MIN).toBeGreaterThan(80);
    expect(opwarmMs(6.3, 18.3, 2.5, GOK)! / MIN).toBeLessThan(120);
    expect(opwarmMs(20, 19, 2, GOK)).toBe(0);
    // Twee kilowatt minder: hoger dan 12 graden wordt het niet.
    expect(opwarmMs(6, 19, 2, { perUur: 4, k: 0.4 })).toBeNull();
    const nuMs = 0;
    expect(beginVoor({ nuMs, klaarMs: 6 * UUR, doelC: 19, nuC: 6, buitenC: 2, model: { perUur: 4, k: 0.4 }, geleerd: true })).toEqual({ beginMs: 2 * UUR, haalt: false });
    // Te kort dag: nu beginnen, en niet doen alsof het lukt.
    expect(beginVoor({ nuMs, klaarMs: 30 * MIN, doelC: 19, nuC: 6, buitenC: 2, model: GOK, geleerd: true })).toEqual({ beginMs: 0, haalt: false });
  });

  it('is klaar om acht uur, en om elf uur uit', async () => {
    const h = await tuinhuis();
    const klaar = h.nu.ms + 6 * UUR;
    expect(await h.b.klaarOm(ID, 19, 'Beide', klaar, klaar + 3 * UUR, 'u1')).toMatchObject({ ok: true });
    await h.loop(3 * 60);
    expect(h.gedaan).toEqual([]);
    await h.loop(3 * 60);
    expect(h.gedaan).toHaveLength(1);
    expect(h.warm()).toBeGreaterThan(18.4);
    // De bewoner hoort dat de kachels aangingen: er is misschien niemand bij.
    expect(h.meldingen).toMatchObject([{ soort: 'aan', kamer: 'Tuinhuis', doelC: 19, klaarMs: klaar, door: 'u1' }]);
    expect(h.b.plan(ID)?.begonnenMs).toBeDefined();
    await h.loop(3 * 60);
    expect(h.gedaan.at(-1)).toBe('23:00 uit');
    expect(h.meldingen[1]).toMatchObject({ soort: 'eind', uitMs: klaar + 3 * UUR, langer: true, door: 'u1' });
    expect(h.b.plan(ID)).toBeNull();
    // Een beurt voor Vandaag, met begin en eind.
    expect(h.b.beurten('tuinhuis', h.nu.ms - 12 * UUR, h.nu.ms)).toMatchObject([{ loopt: false, doelC: 19 }]);
  });

  it('gaat niet om tien uur uit als je tot half twaalf koos, en meldt het een kwartier van tevoren', async () => {
    const h = await tuinhuis({ begin: Date.UTC(2026, 11, 23, 21, 0) });
    await h.b.aan(ID, 20, 'Beide', h.nu.ms + 150 * MIN, 'u1');
    await h.loop(134);
    expect(h.meldingen).toEqual([]);
    expect(h.gedaan).toEqual(['21:00 aan 20']);
    await h.loop(1);
    expect(h.meldingen).toHaveLength(1);
    expect(h.meldingen[0]).toMatchObject({ soort: 'eind', langer: true });
    // Nog een uur: het eind schuift, en een kwartier daarvoor komt er weer een.
    expect(await h.b.knop('langer', ID)).toBe(true);
    await h.loop(59);
    expect(h.meldingen).toHaveLength(1);
    await h.loop(1);
    expect(h.meldingen).toHaveLength(2);
    expect(await h.b.knop('uit', ID)).toBe(true);
    expect(h.gedaan.at(-1)).toMatch(/uit$/);
    expect(h.hand.terugzetten).toEqual([]);
    // Een tik op een oude melding doet niets meer.
    expect(await h.b.knop('langer', ID)).toBe(false);
  });

  it('blijft hooguit zes uur aan, ook met Nog een uur', async () => {
    const h = await tuinhuis();
    const begin = h.nu.ms;
    const r = await h.b.aan(ID, 20, null, begin + 10 * UUR, null);
    expect(r).toMatchObject({ ok: true, totMs: begin + 6 * UUR });
    await h.loop(5 * 60 + 50);
    expect(h.meldingen).toMatchObject([{ soort: 'eind', langer: false }]);
    expect(await h.b.knop('langer', ID)).toBe(false);
    await h.loop(12);
    expect(h.gedaan.at(-1)).toBe('20:00 uit');
  });

  it('leert van het verwarmen en het afkoelen, en onthoudt dat na een herstart', async () => {
    const h = await tuinhuis();
    expect(h.b.model('tuinhuis', 'Beide').geleerd).toBe(false);
    await h.b.aan(ID, 22, 'Beide', h.nu.ms + 3 * UUR, null);
    await h.loop(8 * 60);
    const m = h.b.model('tuinhuis', 'Beide');
    expect(m.geleerd).toBe(true);
    expect(m.k).toBeCloseTo(ECHT.k, 1);
    expect(Math.abs(m.perUur - ECHT.perUur)).toBeLessThan(1.5);
    expect(m.watt).toBeCloseTo(2600, -2);
    // Alleen voor deze keuze: over de haard alleen weet hij nog niets.
    expect(h.b.model('tuinhuis', 'Haard').geleerd).toBe(false);
    const s = await h.b.schat(ID, 19, 'Beide', h.nu.ms + 5 * UUR, h.nu.ms + 3 * UUR);
    expect(s).toMatchObject({ haalt: true, geleerd: true, ingekort: false });
    expect(s!.kwh).toBeGreaterThan(3);
    const weer = await tuinhuis({ map: h.map, begin: h.nu.ms });
    expect(weer.b.model('tuinhuis', 'Beide').geleerd).toBe(true);
  });

  it('zegt wat de kachels vragen, en of de hoofdzekering dat erbij kan (besluit 450)', async () => {
    const huis = { w: 1000 };
    const t = await tuinhuis({ huis });
    // Nog nooit aan geweest: het vermogen is onbekend, en dan waarschuwt SunArc ook niet.
    expect(t.b.stroom(ID, 'Beide')).toMatchObject({ nuW: null, vraagtW: null, past: null });
    await t.b.aan(ID, 25, 'Beide', t.nu.ms + 2 * UUR, null);
    await t.loop(40);
    expect(t.b.stroom(ID, 'Beide')).toMatchObject({ nuW: 2600, vraagtW: 2600, past: null });
    // Een andere stand terwijl hij aan is: die kent hij nog niet.
    expect(t.b.stroom(ID, 'Haard')).toMatchObject({ nuW: null, vraagtW: null });
    await t.b.uit(ID);
    expect(t.b.stroom(ID, 'Beide')).toMatchObject({ nuW: null, vraagtW: 2600, past: true, huisW: 1000, straksW: 3600, kanW: 8050 });
    huis.w = 5600;
    expect(t.b.stroom(ID, null)).toMatchObject({ past: false, straksW: 8200 });
    // Net eronder: met de hand mag het, zelf blijft SunArc verder van de zekering.
    huis.w = 5200;
    expect([t.b.stroom(ID, 'Beide')!.past, t.b.stroom(ID, 'Beide', true)!.past]).toEqual([true, false]);
    // Er gaat stroom terug het net op: dan past het juist.
    huis.w = -3000;
    expect(t.b.stroom(ID, 'Beide')).toMatchObject({ past: true, huisW: -3000, straksW: -400 });
  });

  it('wacht met Klaar om tot het past, met één melding (besluit 450)', async () => {
    const huis = { w: 500 };
    const t = await tuinhuis({ huis });
    await t.b.aan(ID, 25, 'Beide', t.nu.ms + UUR, null);
    await t.loop(70);
    t.meldingen.length = 0;
    t.gedaan.length = 0;
    huis.w = 6000;
    const klaar = t.nu.ms + 3 * UUR;
    expect((await t.b.klaarOm(ID, 19, 'Beide', klaar, klaar + 3 * UUR, 'ik')).ok).toBe(true);
    await t.loop(3 * 60);
    expect(t.gedaan).toEqual([]);
    expect(t.meldingen).toEqual([expect.objectContaining({ soort: 'wacht', kamer: 'Tuinhuis', huisW: 6000, straksW: 8600, kanW: 8050, door: 'ik' })]);
    expect(t.b.plan(ID)?.wachtMs).toBeGreaterThan(0);
    // De auto is klaar: nu past het, en hij zegt eerlijk dat het later warm is.
    huis.w = 900;
    await t.loop(1);
    expect(t.gedaan).toHaveLength(1);
    expect(t.meldingen[1]).toMatchObject({ soort: 'aan', laat: true, uitMs: klaar + 3 * UUR });
    await t.loop(5);
    expect(t.meldingen).toHaveLength(2);
    expect(t.b.plan(ID)?.wachtMs).toBeUndefined();
  });

  it('bewaart wat klaarstaat over een herstart, en laat het weg als je het zegt', async () => {
    const h = await tuinhuis();
    const klaar = h.nu.ms + 5 * UUR;
    await h.b.klaarOm(ID, 19, 'Haard', klaar, klaar + UUR, null);
    const weer = await tuinhuis({ map: h.map, begin: h.nu.ms });
    expect(weer.b.plan(ID)).toMatchObject({ klaarMs: klaar, voor: 'Haard' });
    expect(await weer.b.planWeg(ID)).toBe(true);
    await weer.loop(5 * 60);
    expect(weer.gedaan).toEqual([]);
  });

  it('weigert wat niet kan', async () => {
    const h = await tuinhuis();
    const nu = h.nu.ms;
    expect(await h.b.klaarOm(ID, 19, null, nu - 1, nu + UUR, null)).toMatchObject({ ok: false });
    expect(await h.b.klaarOm(ID, 19, null, nu + UUR, nu + 8 * UUR, null)).toMatchObject({ ok: false });
    expect(await h.b.klaarOm(ID, 40, null, nu + UUR, nu + 2 * UUR, null)).toMatchObject({ ok: false });
    expect(await h.b.klaarOm(ID, 19, 'Kampvuur', nu + UUR, nu + 2 * UUR, null)).toMatchObject({ ok: false });
    expect(await h.b.klaarOm('climate.anders', 19, null, nu + UUR, nu + 2 * UUR, null)).toMatchObject({ ok: false });
  });

  it('staat op Vandaag als er iets gebeurt, altijd of nooit', async () => {
    const h = await tuinhuis();
    const dag = [h.nu.ms - 14 * UUR, h.nu.ms + 10 * UUR] as const;
    expect(h.b.tonen('tuinhuis', ...dag)).toBe(false);
    await h.b.klaarOm(ID, 19, null, h.nu.ms + 6 * UUR, h.nu.ms + 8 * UUR, null);
    expect(h.b.tonen('tuinhuis', ...dag)).toBe(true);
    // Wat morgenavond klaarstaat, is vandaag nog niets.
    await h.b.klaarOm(ID, 19, null, h.nu.ms + 30 * UUR, h.nu.ms + 32 * UUR, null);
    expect(h.b.tonen('tuinhuis', ...dag)).toBe(false);
    // In Home Assistant zelf aangezet telt ook.
    h.zet({ state: 'heat' });
    await h.loop(1);
    expect(h.b.tonen('tuinhuis', ...dag)).toBe(true);
    await h.b.kiesOpVandaag('tuinhuis', 'nooit');
    expect(h.b.tonen('tuinhuis', ...dag)).toBe(false);
    await h.b.kiesOpVandaag('tuinhuis', 'altijd');
    expect(h.b.tonen('tuinhuis', 0, 1)).toBe(true);
    expect(await h.b.kiesOpVandaag('kelder', 'altijd')).toBe(false);
  });

  it('zegt overal hetzelfde eind: hooguit zes uur na het begin', async () => {
    const h = await tuinhuis();
    const klaarMs = h.nu.ms + 8 * UUR;
    await h.b.klaarOm(ID, 19, null, klaarMs, klaarMs + 5.5 * UUR, null);
    const p = h.b.plan(ID)!;
    const uit = h.b.uitVan(p);
    expect(uit).toBe(h.b.beginVan(p)!.beginMs + 6 * UUR);
    expect(uit).toBeLessThan(p.uitMs);
    expect(buitenStukken(h.b, ID, h.hand.terugzetten, h.nu.ms).stukken.at(-1)!.totMs).toBe(uit);
    await h.b.klaarOm(ID, 19, null, klaarMs, klaarMs + UUR, null);
    expect(h.b.uitVan(h.b.plan(ID)!)).toBe(klaarMs + UUR);
  });

  it('kijkt vooruit met wat klaarstaat: warm op tijd, en daarna koelt het af', async () => {
    const h = await tuinhuis();
    const klaarMs = h.nu.ms + 4 * UUR;
    await h.b.klaarOm(ID, 19, null, klaarMs, klaarMs + 2 * UUR, null);
    const { stukken, klaarMs: k } = buitenStukken(h.b, ID, h.hand.terugzetten, h.nu.ms);
    expect(k).toBe(klaarMs);
    const v = vooruitBuiten({ id: 'kamer:tuinhuis', naam: 'Tuinhuis', nuC: 6, vanMs: h.nu.ms, totMs: h.nu.ms + 12 * UUR, buitenC: () => 3, model: h.b.model('tuinhuis', null), apparaat: { id: ID, naam: 'Kachels' }, stukken, klaarMs: k });
    expect(v.reeks).toHaveLength(49);
    expect(v.reeks[16]).toBeGreaterThan(18.5);
    expect(Math.max(...v.reeks)).toBeLessThanOrEqual(19);
    expect(v.reeks.at(-1)).toBeLessThan(10);
    expect(Math.max(...v.kaal)).toBeLessThanOrEqual(6);
    expect(v.aan).toHaveLength(1);
    expect(v.buiten).toMatchObject({ doelC: 19, klaarMs });
  });

  it('kiest alleen dichte ruimtes buiten waar iets verwarmt of koelt; een tuinkamer hoort daarbij', () => {
    const kachel = { id: 'climate.kachel', naam: 'Kachel', soort: 'klimaat' };
    const kamer = (naam: string, apparaten = [kachel]) => ({ id: naam.toLowerCase(), naam, buiten: outsideFromNames({ naam, zones: [] }, []), temperatuurC: 8, apparaten });
    const namen = (r: ReturnType<typeof kamer>[]) => dichteRuimtes([{ ruimtes: r }]).map((x) => x.naam);
    expect(namen([kamer('Tuinhuis'), kamer('Tuinkamer'), kamer('Schuur'), kamer('Blokhut'), kamer('Garage'), kamer('Garden room')])).toEqual(['Tuinhuis', 'Tuinkamer', 'Schuur', 'Blokhut', 'Garage', 'Garden room']);
    expect(namen([kamer('Achtertuin'), kamer('Terras'), kamer('Overkapping'), kamer('Balkon'), kamer('Oprit')])).toEqual([]);
    expect(namen([kamer('Tuinhuis', [])])).toEqual([]);
    // Een kamer binnen nooit, hoe hij ook heet.
    expect(dichteRuimtes([{ ruimtes: [{ ...kamer('Tuinkamer'), buiten: null }] }])).toEqual([]);
  });

  it('zet alleen zijn eigen twee knoppen onder een melding', () => {
    const met = (knoppen: { action: string; title: string }[]) => {
      const m = alsMelding({ dienst: 'mobile_app_x', titel: 'Tuinhuis', tekst: 'uit', tag: 'x', dringend: true, stil: false, knoppen }, null);
      return isNotifyCall('notify', 'mobile_app_x', m, {});
    };
    expect(met([{ action: `SUNARC_LANGER|${ID}`, title: 'Nog een uur' }, { action: `SUNARC_UIT|${ID}`, title: 'Nu uit' }])).toBe(true);
    expect(met([{ action: 'IETS_ANDERS', title: 'Nu uit' }])).toBe(false);
    expect(met([{ action: `SUNARC_UIT|${ID}`, title: 'x'.repeat(60) }])).toBe(false);
  });
});
