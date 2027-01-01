/**
 * Het voorbeeldhuis is af (besluit 424): het hele proces, zoals de dienst het
 * start. Wie het opent, ziet een getekend huis met bewoners, iets te doen, een
 * verleden, en kamers waar SunArc van geleerd heeft.
 */

import { type ChildProcess, fork } from 'node:child_process';
import { dagBegin } from '../src/voorbeeld/dag.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let proces: ChildProcess;
let basis = '';
let gezegd = '';
const vraag = async (pad: string, body?: unknown) => {
  const r = await fetch(basis + pad, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return (await r.json()) as Record<string, any>;
};
const klok = (minuut: number, seizoen: 'zomer' | 'winter', weer = 'vanzelf') =>
  new Promise<void>((ok) => {
    proces.once('message', () => ok());
    proces.send({ klok: { minuut, seizoen, weer } });
  });

beforeAll(async () => {
  proces = fork('src/voorbeeld/start.ts', [], { execArgv: ['--import', 'tsx'], env: { ...process.env, TZ: 'Europe/Amsterdam', HEMS_VOORBEELD_KLOK: '780:winter:zon' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  proces.stderr?.on('data', (d: Buffer) => (gezegd += d.toString()));
  proces.stdout?.on('data', () => undefined);
  basis = await new Promise<string>((ok, fout) => {
    proces.on('message', (b: { klaar?: number }) => b.klaar && ok(`http://127.0.0.1:${b.klaar}`));
    proces.on('exit', () => fout(new Error(`het voorbeeld stopte: ${gezegd}`)));
  });
}, 90_000);
afterAll(() => {
  proces?.removeAllListeners('exit');
  proces?.kill();
});

describe('het voorbeeldhuis is af (besluit 424)', () => {
  it('neemt alles aan: de tekening, de panelen, de bewoners en wat er te doen is', async () => {
    expect(gezegd).not.toContain('niet gelukt');
    const { indeling } = await vraag('/api/indeling');
    expect(Object.keys(indeling.plattegrond).sort()).toEqual(['bg', 'buiten', 'e1', 'e2']);
    expect(indeling.plattegrond.bg.map((r: { kamer?: string; naam?: string }) => r.kamer ?? r.naam)).toEqual(['woonkamer', 'hal', 'Toilet', 'Trap', 'keuken']);
    const { antwoorden } = await vraag('/api/aansluiting');
    expect(antwoorden.daken.vlakken.map((v: { azimuthDeg: number; aantal: number }) => [v.azimuthDeg, v.aantal])).toEqual([[65, 6], [245, 6]]);
    expect((await vraag('/api/bewoners')).bewoners.map((b: { naam: string }) => b.naam)).toEqual(['Sam', 'Noa']);
    const doen = await vraag('/api/te-doen');
    expect([doen.herinneringen.length, doen.gepland.length, doen.lijsten.length]).toEqual([1, 2, 1]);
    expect(doen.afspraken.map((a: { tekst: string }) => a.tekst)).toContain('GFT');
    expect((await vraag('/api/voorkeuren')).wand.favorieten).toHaveLength(4);
  });

  it('heeft een verleden, en SunArc heeft er al van geleerd', async () => {
    const zones = (await vraag('/api/thermisch')).zones as { id: string; k: number | null }[];
    expect(zones.map((z) => z.id).sort()).toEqual(['badkamer', 'kamer:keuken', 'kamer:kinderkamer', 'kamer:slaapkamer', 'woonkamer', 'zolder']);
    expect((await vraag('/api/energie')).instellingen.apparaten).toHaveLength(6);
    const kamers = (await vraag('/api/huis')).etages.flatMap((e: { ruimtes: unknown[] }) => e.ruimtes) as { id: string; co2Ppm?: number }[];
    expect(kamers.filter((k) => (k.co2Ppm ?? 0) > 400).map((k) => k.id).sort()).toEqual(['slaapkamer', 'woonkamer']);
  });

  it('koppelt een stroommeter aan de elektrische vloer, en de regeling leest hem (besluit 449)', async () => {
    const meter = 'sensor.shelly_badkamer_vermogen';
    const { indeling } = await vraag('/api/indeling');
    const met = (bron: object) => ({ ...indeling, kamers: indeling.kamers.map((k: { id: string }) => (k.id === 'badkamer' ? { ...k, bronnen: [{ id: 'vloer', soorten: ['vloer-elektrisch'], aan: 'thermostaat', apparaat: 'badkamer', vermogenW: 1150, ...bron }] } : k)) });
    expect((await vraag('/api/indeling', met({}))).fout).toBeUndefined();
    expect((await vraag('/api/stroommeters')).kamers.badkamer).toEqual([{ id: meter, naam: 'Shelly badkamer' }]);
    expect((await vraag('/api/indeling', met({ meter }))).fout).toBeUndefined();
    const na = await vraag('/api/stroommeters');
    expect(na.kamers.badkamer).toBeUndefined();
    expect(na.gekoppeld[meter]).toMatchObject({ naam: 'Shelly badkamer', geleerd: null });
    expect([0, 1138]).toContain(na.gekoppeld[meter].nuW);
    // De regeling neemt hem meteen over: het apparaat in huis zegt wat de meter zegt.
    const bad = async () => ((await vraag('/api/huis')).etages.flatMap((e: { ruimtes: unknown[] }) => e.ruimtes) as { id: string; apparaten: { actuatorId?: string; klimaat?: { vermogenW?: number | null } }[] }[]).find((k) => k.id === 'badkamer')!.apparaten.find((a) => a.actuatorId === 'badkamer')!.klimaat?.vermogenW;
    await expect.poll(bad, { timeout: 10_000 }).toBe(na.gekoppeld[meter].nuW);
    expect((await vraag('/api/indeling', indeling)).fout).toBeUndefined();
  });

  it('wat de regeling van het huis zet, is niet met de hand; wat jij zet wel, en de kamer reageert', async () => {
    const zolder = async () => ((await vraag('/api/huis')).etages.flatMap((e: { ruimtes: unknown[] }) => e.ruimtes) as { id: string; temperatuurC: number }[]).find((k) => k.id === 'zolder')!.temperatuurC;
    const thermostaat = async () => ((await vraag('/api/regelt')).kamers as { id: string; apparaten: { doelC: number }[] }[]).find((k) => k.id === 'badkamer')!.apparaten[0]!.doelC;
    await klok(300, 'winter');
    await expect.poll(thermostaat, { timeout: 5_000 }).toBe(17);
    await klok(480, 'winter');
    const ingrepen = async () => (await vraag('/api/hand')).apparaten.filter((a: { ingreep: unknown }) => a.ingreep != null).map((a: { id: string }) => a.id);
    // De badkamer, die SunArc hier nog niet regelt, ging in die uren vanzelf omhoog: dat is de regeling van het huis, niet jij.
    await expect.poll(thermostaat, { timeout: 5_000 }).toBe(21);
    await new Promise((r) => setTimeout(r, 1500));
    expect(await ingrepen()).toEqual([]);
    await klok(1080, 'winter', 'bewolkt');
    // De tijd springt terug naar een winteravond: ook de kamers van de regeling gaan mee.
    await expect.poll(zolder, { timeout: 5_000 }).toBeLessThan(18);
    const voor = await zolder();
    const r = await vraag('/api/hand', { id: 'climate.air_conditioning_zolder', modus: 'verwarmen', doelC: 23, totMs: dagBegin('winter', Date.now()) + 22 * 3_600_000 });
    expect(r.fout, JSON.stringify(r)).toBeUndefined();
    await klok(1140, 'winter', 'bewolkt');
    await expect.poll(zolder, { timeout: 5_000 }).toBeGreaterThan(voor + 0.8);
  });

  it('regelt zelf: SunArc zet de apparaten, en de badkamer kan de bezoeker erbij zetten (besluit 451)', async () => {
    const kamers = async () => Object.fromEntries((await vraag('/api/regelt')).kamers.map((k: { id: string }) => [k.id, k])) as Record<string, any>;
    await klok(540, 'winter');
    await expect.poll(async () => (await kamers())['woonkamer'].waarom, { timeout: 10_000 }).toBe('regelt');
    expect((await kamers())['badkamer'].aan).toBe(false);
    // De bezoeker wil het warmer: dan zet SunArc de verwarming zelf hoger.
    expect((await vraag('/api/comfort', { kamers: { woonkamer: { modi: { dag: { heat: 23, cool: 25 } } } } })).fout).toBeUndefined();
    await expect.poll(async () => (await kamers())['woonkamer'].gebeurd.map((g: { soort: string; apparaat: string; doelC: number }) => [g.soort, g.apparaat, g.doelC]), { timeout: 10_000 }).toContainEqual(['zet', 'nest', 23]);
    // Terug in de tijd: dat is geen andere automatisering, en niemand nam iets over.
    await klok(330, 'winter');
    await new Promise((r) => setTimeout(r, 2_500));
    const na = await kamers();
    expect(na['woonkamer'].waarom).toBe('regelt');
    expect(na['woonkamer'].gebeurd.filter((g: { soort: string }) => g.soort === 'ander')).toEqual([]);
    expect(na['woonkamer'].apparaten.every((a: { bijgesteldTotMs: number | null }) => a.bijgesteldTotMs == null)).toBe(true);
    // De proef met het vangnet kan hier ook.
    expect((await vraag('/api/regelt', { kamer: 'badkamer', proef: true })).ok).toBe(true);
    await expect.poll(async () => (await kamers())['badkamer'].punten?.find((p: { id: string }) => p.id === 'vangnet')?.loopt, { timeout: 10_000 }).toBe(false);
    expect((await kamers())['badkamer'].punten.find((p: { id: string }) => p.id === 'vangnet').goed).toBe(true);
  }, 60_000);
});
