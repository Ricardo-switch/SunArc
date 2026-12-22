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

  it('wat de regeling van het huis zet, is niet met de hand; wat jij zet wel, en de kamer reageert', async () => {
    const zolder = async () => ((await vraag('/api/huis')).etages.flatMap((e: { ruimtes: unknown[] }) => e.ruimtes) as { id: string; temperatuurC: number }[]).find((k) => k.id === 'zolder')!.temperatuurC;
    await klok(600, 'zomer', 'zon');
    await klok(780, 'zomer', 'zon');
    const ingrepen = async () => (await vraag('/api/hand')).apparaten.filter((a: { ingreep: unknown }) => a.ingreep != null).map((a: { id: string }) => a.id);
    // De airco op zolder ging in die uren vanzelf aan: dat is de regeling, niet jij.
    expect((await vraag('/api/hand')).apparaten.find((a: { id: string }) => a.id === 'climate.air_conditioning_zolder').hvac).toBe('cool');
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
});
