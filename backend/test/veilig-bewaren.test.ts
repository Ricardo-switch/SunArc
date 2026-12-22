/**
 * Veilig bewaren: eerst naast het bestand, vastzetten op de schijf, dan omwisselen. En de dienst schrijft zijn
 * bestanden nergens anders zelf weg, zodat een stroomstoring nooit een half of leeg bestand achterlaat.
 */

import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bewaarVeilig } from '../src/adapters/veilig-bewaren.js';

describe('veilig bewaren', () => {
  let map: string;
  beforeEach(async () => {
    map = await mkdtemp(join(tmpdir(), 'veilig-'));
  });
  afterEach(async () => {
    await rm(map, { recursive: true, force: true });
  });

  it('schrijft een nieuw bestand en laat niets ernaast achter', async () => {
    const pad = join(map, 'functies.json');
    await bewaarVeilig(pad, '{"a":1}\n');
    expect(await readFile(pad, 'utf-8')).toBe('{"a":1}\n');
    expect(await readdir(map)).toEqual(['functies.json']);
  });

  it('vervangt een bestaand bestand, ook met een eigen naam ernaast en met bytes', async () => {
    const pad = join(map, 'stem.bin');
    await writeFile(pad, 'oud');
    await bewaarVeilig(pad, new Uint8Array([1, 2, 3]), `${pad}.tmp`);
    expect([...(await readFile(pad))]).toEqual([1, 2, 3]);
    expect(await readdir(map)).toEqual(['stem.bin']);
  });

  it('laat het oude bestand staan als het schrijven niet lukt', async () => {
    const pad = join(map, 'comfort.json');
    await writeFile(pad, 'oud');
    // De naam ernaast is een map: daar kan geen bestand komen.
    await mkdir(`${pad}.nieuw`);
    await expect(bewaarVeilig(pad, 'nieuw')).rejects.toThrow();
    expect(await readFile(pad, 'utf-8')).toBe('oud');
  });
});

describe('de dienst schrijft zijn bestanden alleen veilig weg', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url));
  /** Bewust zonder: een hulpje op de opdrachtregel, het voorbeeldhuis in een tijdelijke map (en bij het bouwen naast de code), en de sleutel die één keer gemaakt wordt met eigen rechten. */
  const MAG = new Set(['adapters/homeassistant/discoverCli.ts', 'voorbeeld/start.ts', 'voorbeeld/verleden.ts', 'voorbeeld/verleden-bouwen.ts', 'web/auth.ts', 'adapters/veilig-bewaren.ts']);
  const alle = (map: string): string[] =>
    readdirSync(map).flatMap((n) => {
      const p = join(map, n);
      return statSync(p).isDirectory() ? alle(p) : p.endsWith('.ts') ? [p] : [];
    });

  it('gebruikt nergens writeFile, behalve op de plekken die het mogen', () => {
    const fout = alle(src)
      .map((p) => relative(src, p).replace(/\\/g, '/'))
      .filter((r) => !MAG.has(r) && /\bwriteFile(Sync)?\(/.test(readFileSync(join(src, r), 'utf-8')));
    expect(fout).toEqual([]);
  });
});
