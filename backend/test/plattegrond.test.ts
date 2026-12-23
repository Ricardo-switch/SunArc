/** Een plattegrond onder je tekening: bewaren, neerleggen en weghalen, en nergens anders heen. */
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { beginOpnieuw, maakBackup } from '../src/web/gegevens.js';
import { MAX_BEELD, PLATTEGROND_MAP, PlattegrondStore } from '../src/web/plattegrond.js';

const mappen: string[] = [];
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});
async function begin() {
  const log = await mkdtemp(join(tmpdir(), 'hems-plattegrond-'));
  mappen.push(log);
  return { log, store: new PlattegrondStore(log, () => 1000) };
}
const ETAGES = ['bg', 'eerste'];
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const beeld = (etage: string, extra: object = {}) => ({ etage, soort: 'foto', b: 1000, h: 800, beeld: JPEG.toString('base64'), ...extra });
const PUNTEN = [[100, 700], [900, 700], [900, 100], [100, 100]];
const HOEKEN = [[0, 0], [10, 0], [10, 7.6], [0, 7.6]];

describe('de plattegrond onder je tekening', () => {
  it('bewaart per etage een plaatje, en leest het na een herstart weer', async () => {
    const { log, store } = await begin();
    expect(await store.lijst()).toEqual({});
    expect(await store.doe(beeld('bg'), ETAGES)).toMatchObject({ ok: true, etages: { bg: { b: 1000, punten: null } } });
    expect(await store.doe({ etage: 'bg', punten: PUNTEN, hoeken: HOEKEN }, ETAGES)).toMatchObject({ ok: true });
    const later = new PlattegrondStore(log);
    expect(await later.lijst()).toEqual({ bg: { soort: 'foto', b: 1000, h: 800, ms: 1000, punten: PUNTEN, hoeken: HOEKEN } });
    expect(await later.beeld('bg')).toEqual(JPEG);
    expect(await later.beeld('eerste')).toBeNull();
    expect(await later.beeld('__proto__')).toBeNull();
  });

  it('houdt bladzijden die vlak na elkaar komen allebei', async () => {
    const { store } = await begin();
    await Promise.all(ETAGES.map((e) => store.doe(beeld(e, { soort: 'pdf' }), ETAGES)));
    expect(Object.keys(await store.lijst()).sort()).toEqual(ETAGES);
  });

  it('geeft een nieuw plaatje een nieuw stempel, en legt het opnieuw neer', async () => {
    const { store } = await begin();
    await store.doe(beeld('bg'), ETAGES);
    await store.doe({ etage: 'bg', punten: PUNTEN, hoeken: HOEKEN }, ETAGES);
    await store.doe(beeld('bg'), ETAGES);
    expect((await store.lijst())['bg']).toMatchObject({ ms: 1001, punten: null, hoeken: null });
  });

  it('weigert wat er geen is', async () => {
    const { log, store } = await begin();
    await store.doe(beeld('bg'), ETAGES);
    const fout = async (x: unknown) => (await store.doe(x, ETAGES)).ok;
    for (const x of [
      null,
      beeld('../../weg'),
      beeld('buiten'),
      beeld('bg', { beeld: Buffer.from('<svg/>').toString('base64') }),
      beeld('bg', { beeld: Buffer.concat([JPEG, Buffer.alloc(MAX_BEELD)]).toString('base64') }),
      beeld('bg', { b: 1e6 }),
      beeld('bg', { soort: 'exe' }),
      { etage: 'eerste', punten: PUNTEN, hoeken: HOEKEN },
      { etage: 'bg', punten: PUNTEN.slice(1), hoeken: HOEKEN },
      { etage: 'bg', punten: PUNTEN, hoeken: [[0, 0], [5, 0], [10, 0], [0, 7]] },
      { etage: 'bg', punten: [PUNTEN[0], PUNTEN[2], PUNTEN[1], PUNTEN[3]], hoeken: HOEKEN },
      { etage: 'bg', punten: [[NaN, 1], ...PUNTEN.slice(1)], hoeken: HOEKEN },
    ]) expect(await fout(x), JSON.stringify(x)?.slice(0, 80)).toBe(false);
    expect((await readdir(join(log, PLATTEGROND_MAP))).length).toBe(2);
  });

  it('haalt een plattegrond weg, ook van een etage die er niet meer is', async () => {
    const { log, store } = await begin();
    await store.doe(beeld('bg'), ETAGES);
    expect(await store.doe({ etage: 'bg', weg: true }, [])).toEqual({ ok: true, etages: {} });
    expect(await readdir(join(log, PLATTEGROND_MAP))).toEqual(['lijst.json']);
  });

  it('gaat niet mee in de back-up, en is weg na opnieuw beginnen', async () => {
    const { log, store } = await begin();
    await writeFile(join(log, 'indeling.json'), '{}', 'utf-8');
    await store.doe(beeld('bg'), ETAGES);
    expect(Object.keys((await maakBackup(log, null, 'test')).bestanden)).toEqual(['indeling.json']);
    await beginOpnieuw(log, { configPad: null, configWeg: false });
    expect(await readdir(log)).toEqual([]);
  });

  it('leest een kapotte lijst als geen plattegrond', async () => {
    const { log, store } = await begin();
    await store.doe(beeld('bg'), ETAGES);
    const pad = join(log, PLATTEGROND_MAP, 'lijst.json');
    await writeFile(pad, (await readFile(pad, 'utf-8')).slice(0, 20), 'utf-8');
    const later = new PlattegrondStore(log);
    expect(await later.lijst()).toEqual({});
    expect(await later.doe(beeld('bg'), ETAGES)).toMatchObject({ ok: true });
  });
});
