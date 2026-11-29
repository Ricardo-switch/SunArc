/**
 * Het teken van leven (besluit 363): wanneer het telt, hoe lang een vraag open
 * blijft, en wat er met de meekijkgegevens van de integratie gebeurt.
 */

import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Teken, WACHT_MAX_MS, leesTekenVraag, type TekenAntwoord, type TekenVraag } from '../src/web/teken.js';
import type { Terugplan } from '../src/web/terugplan.js';
import { VANGNET_BESTAND, VANGNET_MAX_BYTES, VangnetBoek } from '../src/web/vangnet.js';

const T0 = 1_000_000_000_000;
const PLAN: Terugplan = { nr: 'aaaaaaaaaaaa', opdrachten: [], open: [], volledig: true };
const vraag = (o: Partial<TekenVraag> = {}): TekenVraag => ({ gezien: null, bevestigd: null, wachtMs: WACHT_MAX_MS, meekijken: [], ...o });
const open = () => new AbortController().signal;

const opruimen: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of opruimen.splice(0)) await f();
  vi.useRealTimers();
});

function maak() {
  const stand = { verbonden: true, besluitMs: T0 as number | null, plan: PLAN as Terugplan | null, fout: false };
  const teken = new Teken({
    verbonden: () => stand.verbonden,
    besluitMs: () => stand.besluitMs,
    plan: () => {
      if (stand.fout) throw new Error('kapot');
      return stand.plan;
    },
    boek: null,
    write: () => {},
  });
  opruimen.push(() => teken.sluit());
  return { stand, teken };
}

describe('wanneer een teken telt', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: T0 });
  });

  const redenen = async (zet: (s: ReturnType<typeof maak>['stand']) => void) => {
    const { stand, teken } = maak();
    zet(stand);
    const a = (await teken.vraag(vraag(), open()))!;
    expect(a.goed).toBe(a.redenen.length === 0);
    return a.redenen;
  };

  it('telt alleen als alles klopt', async () => {
    expect(await redenen(() => {})).toEqual([]);
    expect(await redenen((s) => (s.verbonden = false))).toEqual(['geen-verbinding']);
    expect(await redenen((s) => (s.besluitMs = null))).toEqual(['geen-besluit']);
    expect(await redenen((s) => (s.plan = null))).toEqual(['geen-plan']);
    expect(await redenen((s) => (s.plan = { ...PLAN, volledig: false }))).toEqual(['plan-onvolledig']);
    expect(await redenen((s) => (s.fout = true))).toEqual(['geen-plan']);
    expect(await redenen((s) => Object.assign(s, { verbonden: false, besluitMs: null, plan: null }))).toEqual(['geen-verbinding', 'geen-besluit', 'geen-plan']);
  });

  it('vraagt een besluit van minder dan twee minuten oud, en vertrouwt een klok die terugsprong niet', async () => {
    expect(await redenen((s) => (s.besluitMs = T0 - 119_999))).toEqual([]);
    expect(await redenen((s) => (s.besluitMs = T0 - 120_000))).toEqual(['besluit-oud']);
    expect(await redenen((s) => (s.besluitMs = T0 + 10 * 60_000))).toEqual(['besluit-oud']);
  });

  it('geeft na een herstart van SunArc een ander kenmerk, ook bij hetzelfde plan', async () => {
    const een = (await maak().teken.vraag(vraag(), open()))!;
    const twee = (await maak().teken.vraag(vraag(), open()))!;
    expect(twee.plan?.nr).toBe(een.plan?.nr);
    expect(twee.gezien).not.toBe(een.gezien);
  });
});

describe('de vraag blijft open', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: T0 });
  });

  /** Stelt een vraag die blijft wachten, met wat er al binnen is. */
  function wacht(teken: Teken, v: TekenVraag, signaal = open()) {
    const uit: { klaar: boolean; a: TekenAntwoord | null } = { klaar: false, a: null };
    void teken.vraag(v, signaal).then((a) => Object.assign(uit, { klaar: true, a }));
    return uit;
  }

  it('hooguit 30 seconden, en dan met hoe het op dat moment is', async () => {
    const { stand, teken } = maak();
    const eerst = (await teken.vraag(vraag(), open()))!;
    const u = wacht(teken, vraag({ gezien: eerst.gezien, wachtMs: 999_999 }));
    stand.besluitMs = T0 + 20_000;
    await vi.advanceTimersByTimeAsync(WACHT_MAX_MS - 1);
    expect(u.klaar).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(u.a).toMatchObject({ goed: true, besluitOudS: 10 });
    expect(teken.wachtend).toBe(0);
  });

  it('antwoordt binnen een seconde als het plan verandert, en meteen na een besluit', async () => {
    const { stand, teken } = maak();
    const eerst = (await teken.vraag(vraag(), open()))!;
    const u = wacht(teken, vraag({ gezien: eerst.gezien }));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(u.klaar).toBe(false);
    stand.plan = { ...PLAN, nr: 'bbbbbbbbbbbb' };
    await vi.advanceTimersByTimeAsync(1_000);
    expect(u.a?.plan?.nr).toBe('bbbbbbbbbbbb');

    const u2 = wacht(teken, vraag({ gezien: u.a!.gezien }));
    stand.plan = PLAN;
    teken.kijk();
    await vi.advanceTimersByTimeAsync(0);
    expect(u2.a?.plan?.nr).toBe('aaaaaaaaaaaa');
  });

  it('antwoordt ook als het teken niet meer telt doordat er geen besluiten meer komen', async () => {
    const { teken } = maak();
    const eerst = (await teken.vraag(vraag(), open()))!;
    await vi.advanceTimersByTimeAsync(100_000);
    const u = wacht(teken, vraag({ gezien: eerst.gezien }));
    await vi.advanceTimersByTimeAsync(19_000);
    expect(u.klaar).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(u.a).toMatchObject({ goed: false, redenen: ['besluit-oud'] });
  });

  it('onthoudt welk plan de integratie bevestigde, en vergeet het als zij het niet meer heeft', async () => {
    const { teken } = maak();
    expect(teken.bevestigd).toBeNull();
    const a = (await teken.vraag(vraag({ bevestigd: 'aaaaaaaaaaaa' }), open()))!;
    expect([teken.bevestigd, a.bevestigd]).toEqual(['aaaaaaaaaaaa', 'aaaaaaaaaaaa']);
    await teken.vraag(vraag(), open());
    expect(teken.bevestigd).toBeNull();
  });

  it('houdt hooguit vier vragen open, ruimt op als de vrager weggaat, en stopt met SunArc', async () => {
    const { teken } = maak();
    const { gezien } = (await teken.vraag(vraag(), open()))!;
    const weg = new AbortController();
    const een = wacht(teken, vraag({ gezien }));
    const rest = [weg.signal, open(), open(), open()].map((s) => wacht(teken, vraag({ gezien }), s));
    await vi.advanceTimersByTimeAsync(0);
    expect(een.klaar).toBe(true);
    expect(teken.wachtend).toBe(4);
    weg.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(rest[0]).toEqual({ klaar: true, a: null });
    expect(teken.wachtend).toBe(3);
    teken.sluit();
    await vi.advanceTimersByTimeAsync(0);
    expect(rest.every((u) => u.klaar && u.a === null)).toBe(true);
    expect(teken.wachtend).toBe(0);
    expect(await teken.vraag(vraag(), open())).toBeNull();
  });
});

describe('de vraag nalezen', () => {
  it('neemt alleen over wat klopt, en wacht nooit langer dan 30 seconden', () => {
    expect(leesTekenVraag({})).toEqual(vraag());
    expect(leesTekenVraag({ gezien: 'x', bevestigd: 'aaaaaaaaaaaa', wachtS: 5, extra: 1 })).toEqual(vraag({ gezien: 'x', bevestigd: 'aaaaaaaaaaaa', wachtMs: 5_000 }));
    expect(leesTekenVraag({ wachtS: 9_999 })?.wachtMs).toBe(WACHT_MAX_MS);
    for (const fout of [null, [], 'x', { gezien: 5 }, { gezien: 'x'.repeat(200) }, { bevestigd: 'nee' }, { wachtS: -1 }, { wachtS: 'x' }, { meekijken: {} }, { meekijken: new Array(21).fill({}) }]) {
      expect(leesTekenVraag(fout)).toBeNull();
    }
  });
});

describe('vangnet.ndjson', () => {
  const map = async () => {
    const m = await mkdtemp(join(tmpdir(), 'hems-vangnet-'));
    opruimen.push(() => rm(m, { recursive: true, force: true }));
    return m;
  };
  const opdracht = { entiteit: 'climate.airco', doe: { stand: 'off' }, uitkomst: 'zou-doen', stand: 'cool', doelC: 24 };
  const regel = (id: string, o: object = {}) => ({ id, soort: 'ingrijpen', opMs: T0, laatstGoedMs: T0 - 900_000, reden: 'geen-antwoord', plan: 'aaaaaaaaaaaa', opdrachten: [opdracht], ...o });
  const regels = async (m: string) => (await readFile(join(m, VANGNET_BESTAND), 'utf8')).trimEnd().split('\n').map((r) => JSON.parse(r) as Record<string, unknown>);

  it('bewaart alleen de bekende velden, en bevestigt pas daarna', async () => {
    const m = await map();
    const boek = new VangnetBoek(m, () => T0 + 5);
    const uit = await boek.neem([{ ...regel('regel-0001'), geheim: 'x', opdrachten: [{ ...opdracht, geheim: 'x', doe: { stand: 'off', service: 'script.x' } }] }]);
    expect(uit).toEqual({ ontvangen: ['regel-0001'], geweigerd: [] });
    expect(await regels(m)).toEqual([{ t: T0 + 5, ...regel('regel-0001') }]);
  });

  it('schrijft elke regel één keer, ook tegelijk, en ook na een herstart', async () => {
    const m = await map();
    const boek = new VangnetBoek(m);
    const twee = await Promise.all([boek.neem([regel('regel-0001')]), boek.neem([regel('regel-0001'), regel('regel-0002')])]);
    expect(twee.map((u) => u.ontvangen)).toEqual([['regel-0001'], ['regel-0001', 'regel-0002']]);
    expect((await new VangnetBoek(m).neem([regel('regel-0002'), regel('regel-0003'), regel('regel-0003')])).ontvangen).toEqual(['regel-0002', 'regel-0003', 'regel-0003']);
    expect((await regels(m)).map((r) => r['id'])).toEqual(['regel-0001', 'regel-0002', 'regel-0003']);
  });

  it('neemt ook aan dat een airco op kou wacht, en wanneer en waarom hij aan zou gaan', async () => {
    const m = await map();
    const aan = { entiteit: 'climate.airco', doe: { stand: 'heat', doelC: 18 }, stand: 'off', doelC: null };
    const lijst = [
      regel('regel-0001', { opdrachten: [{ ...aan, uitkomst: 'wacht', buiten: { c: 19.5, waarom: 'wacht' } }] }),
      regel('regel-0002', { soort: 'later', opdrachten: [{ ...aan, uitkomst: 'zou-doen', buiten: { c: 12, waarom: 'koud' } }] }),
      regel('regel-0003', { soort: 'later', opdrachten: [{ ...aan, uitkomst: 'bewoner', buiten: { c: 19.5, waarom: 'wacht' } }] }),
      regel('regel-0004', { soort: 'later', opdrachten: [{ ...aan, uitkomst: 'zou-doen', buiten: { c: 21, waarom: 'meting-weg' } }] }),
      regel('regel-0005', { opdrachten: [{ ...aan, uitkomst: 'zou-doen', buiten: { c: null, waarom: 'onbekend' } }] }),
      regel('regel-0006', { opdrachten: [{ ...aan, uitkomst: 'niet-koud', buiten: { c: 19.5, waarom: 'wacht' } }] }),
    ];
    const metExtra = lijst.map((r) => ({ ...r, opdrachten: r.opdrachten.map((o) => ({ ...o, buiten: { ...(o as unknown as { buiten: object }).buiten, plek: 'x' } })) }));
    expect((await new VangnetBoek(m, () => T0).neem(metExtra)).geweigerd).toEqual([]);
    expect(await regels(m)).toEqual(lijst.map((r) => ({ t: T0, ...r })));
  });

  it('weigert een reden of temperatuur die niet klopt', async () => {
    const m = await map();
    const fout = [{ c: 5, waarom: 'zomaar' }, { c: '5', waarom: 'koud' }, { waarom: 5 }, 'koud', 5, []].map((buiten, n) => regel(`regel-100${n}`, { opdrachten: [{ ...opdracht, buiten }] }));
    expect(await new VangnetBoek(m).neem(fout)).toEqual({ ontvangen: [], geweigerd: [0, 1, 2, 3, 4, 5] });
    expect(await new VangnetBoek(m).neem([regel('regel-2000', { soort: 'buiten' })])).toEqual({ ontvangen: [], geweigerd: [0] });
  });

  it('weigert wat niet klopt, zodat de integratie het niet blijft sturen', async () => {
    const m = await map();
    const fout: unknown[] = [
      regel('regel-0001', { soort: 'schakel' }),
      regel('regel-0002', { opMs: 'nu' }),
      regel('regel-0003', { opdrachten: [{ ...opdracht, entiteit: 'script.alles_uit' }] }),
      regel('regel-0004', { opdrachten: [{ ...opdracht, doe: { stand: 'cool' } }] }),
      regel('regel-0005', { opdrachten: new Array(101).fill(opdracht) }),
      regel('regel-0006', { plan: 'nee' }),
      null,
      regel('../weg'),
    ];
    const uit = await new VangnetBoek(m).neem(fout);
    expect(uit).toEqual({ ontvangen: [], geweigerd: [0, 1, 2, 3, 4, 5, 6, 7] });
    await expect(readFile(join(m, VANGNET_BESTAND))).rejects.toThrow();
  });

  it('bevestigt niets als de schijf niet wil, en redt het de volgende keer', async () => {
    const m = await map();
    const pad = join(m, VANGNET_BESTAND);
    await mkdir(pad);
    const boek = new VangnetBoek(m);
    await expect(boek.neem([regel('regel-0001')])).rejects.toThrow();
    await rm(pad, { recursive: true });
    expect((await boek.neem([regel('regel-0001')])).ontvangen).toEqual(['regel-0001']);
    expect(await regels(m)).toHaveLength(1);
  });

  it('begint na een halve regel op een nieuwe, en groeit niet eindeloos', async () => {
    const m = await map();
    const pad = join(m, VANGNET_BESTAND);
    await writeFile(pad, `${JSON.stringify({ t: 1, ...regel('regel-0001') })}\n{"t":2,"id":"rege`);
    expect((await new VangnetBoek(m).neem([regel('regel-0002')])).ontvangen).toEqual(['regel-0002']);
    expect(JSON.parse((await readFile(pad, 'utf8')).trimEnd().split('\n').at(-1)!)).toMatchObject({ id: 'regel-0002' });
    await writeFile(pad, 'x'.repeat(VANGNET_MAX_BYTES));
    await expect(new VangnetBoek(m).neem([regel('regel-0009')])).rejects.toThrow(/vol/);
  });

  it('geeft via het teken meteen antwoord, ook als bewaren niet lukt', async () => {
    const stuk = { neem: async () => Promise.reject(new Error('schijf vol')) } as unknown as VangnetBoek;
    const m = await map();
    for (const [boek, ontvangen] of [[new VangnetBoek(m), ['regel-0001']], [stuk, []], [null, []]] as const) {
      const teken = new Teken({ verbonden: () => true, besluitMs: () => Date.now(), plan: () => PLAN, boek, write: () => {} });
      opruimen.push(() => teken.sluit());
      const { gezien } = (await teken.vraag(vraag(), open()))!;
      const a = await teken.vraag(vraag({ gezien, meekijken: [regel('regel-0001')] }), open());
      expect(a).toMatchObject({ goed: true, ontvangen, geweigerd: [] });
    }
  });
});
