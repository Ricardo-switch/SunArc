/** Het voorstel voor de weerbron: een nieuw huis Open-Meteo, een huis dat al draaide wat het had. */

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WEER_VOORSTEL_FILE, WeerVoorstel } from '../src/web/weer-voorstel.js';

const bronnen = [{ id: 'buienradar' }, { id: 'weather.thuis' }, { id: 'open-meteo' }];
let map: string;
beforeEach(async () => {
  map = await mkdtemp(join(tmpdir(), 'weervoorstel-'));
});
afterEach(async () => {
  await rm(map, { recursive: true, force: true });
});
const bewaard = async () => (JSON.parse(await readFile(join(map, WEER_VOORSTEL_FILE), 'utf-8')) as { bron: string }).bron;

describe('het voorstel voor de weerbron', () => {
  it('is Open-Meteo in een nieuw huis, en blijft dat na het inrichten', async () => {
    const v = new WeerVoorstel(map);
    await v.begin(false);
    expect(v.bron(bronnen)).toBe('open-meteo');
    // De volgende start is het huis ingericht: het voorstel verandert niet meer.
    const later = new WeerVoorstel(map);
    await later.begin(true);
    expect(later.bron(bronnen)).toBe('open-meteo');
  });

  it('houdt in een huis dat al draaide de bron die het had, ook als er later een andere bijkomt', async () => {
    const v = new WeerVoorstel(map);
    await v.begin(true);
    expect(v.bron([{ id: 'weather.thuis' }, { id: 'open-meteo' }])).toBe('weather.thuis');
    expect(v.bron(bronnen)).toBe('weather.thuis');
    await expect.poll(bewaard).toBe('weather.thuis');
    const later = new WeerVoorstel(map);
    await later.begin(true);
    expect(later.bron(bronnen)).toBe('weather.thuis');
  });
});
