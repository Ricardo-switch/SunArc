/**
 * De voorstappen van het wekwoord haalt de dienst zelf op bij openWakeWord (besluit 398): alleen met precies de
 * vingerafdruk van de uitgave, en nooit twee keer.
 */

import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { haalVoorstappen, VOORSTAPPEN, voorstappenIn } from '../src/web/wekwoord-voorstappen.js';

const MODELLEN = fileURLToPath(new URL('../wekwoord', import.meta.url));
// De echte bestanden als bron: de eerste keer opgehaald, daarna lokaal.
await haalVoorstappen(MODELLEN);
const mappen: string[] = [];
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});
const leeg = async () => {
  const m = await mkdtemp(join(tmpdir(), 'hems-wekwoord-'));
  mappen.push(m);
  return m;
};

/** Een nagebootste uitgave: geeft per bestand wat `inhoud` zegt, en telt de vragen. */
function uitgave(inhoud: (naam: string) => Uint8Array) {
  const gevraagd: string[] = [];
  const haal = (async (url: string) => {
    const naam = url.split('/').pop()!;
    gevraagd.push(naam);
    return new Response(inhoud(naam));
  }) as typeof fetch;
  return { haal, gevraagd };
}

describe('de voorstappen van het wekwoord (besluit 398)', () => {
  const echt = (naam: string) => new Uint8Array(readFileSync(join(MODELLEN, naam)));

  it('haalt ze op met de goede vingerafdruk, en de tweede keer niet meer', async () => {
    const m = await leeg();
    const u = uitgave(echt);
    expect(await haalVoorstappen(m, u.haal)).toBe(true);
    expect(u.gevraagd.sort()).toEqual(Object.keys(VOORSTAPPEN).sort());
    expect(voorstappenIn(m)).toBe(true);
    expect(await haalVoorstappen(m, u.haal)).toBe(true);
    expect(u.gevraagd).toHaveLength(2);
  });

  it('bewaart niets dat een ander bestand is, en vervangt een kapot bestand', async () => {
    const m = await leeg();
    await expect(haalVoorstappen(m, uitgave(() => new Uint8Array([1, 2, 3])).haal)).rejects.toThrow(/niet het bestand van openWakeWord/);
    expect(Object.keys(VOORSTAPPEN).some((n) => existsSync(join(m, n)))).toBe(false);
    await writeFile(join(m, 'melspectrogram.onnx'), 'kapot');
    expect(voorstappenIn(m)).toBe(false);
    expect(await haalVoorstappen(m, uitgave(echt).haal)).toBe(true);
  });

  it('zegt het als openWakeWord niet antwoordt', async () => {
    const m = await leeg();
    const haal = (async () => new Response('weg', { status: 404 })) as unknown as typeof fetch;
    await expect(haalVoorstappen(m, haal)).rejects.toThrow(/404/);
  });
});
