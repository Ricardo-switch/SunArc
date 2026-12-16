/**
 * De twee voorstappen van het wekwoord (besluit 208, 398): `melspectrogram.onnx` en `embedding_model.onnx` van
 * openWakeWord (David Scripka). Die staan onder CC BY-NC-SA 4.0, niet commercieel, en SunArc zelf onder AGPL-3.0:
 * daarom gaan ze niet meer mee in de repository of het image, maar haalt de dienst ze bij de eerste start zelf op,
 * van de uitgave van openWakeWord. Een bestand telt alleen met precies de vingerafdruk van die uitgave.
 *
 * Ze komen in de map `wekwoord` in de logmap (soort "blijft": niet in een back-up, niet weg bij opnieuw beginnen).
 * Lukt het ophalen niet, dan hoort Home Assistant het wekwoord, zoals zonder modellen, en probeert de dienst het bij
 * de volgende start opnieuw.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

/** De map in de logmap waar de voorstappen komen. */
export const WEKWOORD_MAP = 'wekwoord';

const UITGAVE = 'https://github.com/dscripka/openWakeWord/releases/download/v0.5.1';

/** Per bestand de vingerafdruk (sha256) van openWakeWord 0.5.1. */
export const VOORSTAPPEN: Readonly<Record<string, string>> = {
  'melspectrogram.onnx': 'ba2b0e0f8b7b875369a2c89cb13360ff53bac436f2895cced9f479fa65eb176f',
  'embedding_model.onnx': '70d164290c1d095d1d4ee149bc5e00543250a7316b59f31d056cff7bd3075c1f',
};

const vinger = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

/** Of de voorstappen in deze map staan, met de goede vingerafdruk. */
export function voorstappenIn(map: string): boolean {
  return Object.entries(VOORSTAPPEN).every(([naam, sha]) => {
    const pad = join(map, naam);
    return existsSync(pad) && vinger(readFileSync(pad)) === sha;
  });
}

/**
 * Haalt wat ontbreekt op in `map` en geeft true als daarna alles er is. `haal` is `fetch`, of in een test iets
 * anders. Een bestand met een andere vingerafdruk wordt niet bewaard.
 */
export async function haalVoorstappen(map: string, haal: typeof fetch = fetch): Promise<boolean> {
  await mkdir(map, { recursive: true });
  for (const [naam, sha] of Object.entries(VOORSTAPPEN)) {
    const pad = join(map, naam);
    if (existsSync(pad) && vinger(readFileSync(pad)) === sha) continue;
    const res = await haal(`${UITGAVE}/${naam}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${naam}: ${res.status} bij openWakeWord`);
    const data = new Uint8Array(await res.arrayBuffer());
    if (vinger(data) !== sha) throw new Error(`${naam}: niet het bestand van openWakeWord 0.5.1`);
    // Een eigen tijdelijke naam per proces: twee die tegelijk ophalen, zitten elkaar niet in de weg.
    const tijdelijk = `${pad}.${process.pid}.nieuw`;
    await bewaarVeilig(pad, data, tijdelijk);
  }
  return voorstappenIn(map);
}
