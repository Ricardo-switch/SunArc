/*
 * Nieuwe gegevens naast de oude (Je huis, rapport 5.6): een oudere versie van SunArc leest de indeling en de aansluiting
 * gewoon, maar laat bij bewaren weg wat hij niet kent. Daarom schrijft deze versie die nieuwe velden ook in een klein
 * bestand ernaast (`indeling.nieuw-erbij.json`), met een vingerafdruk van het hoofdbestand.
 *
 * - Bewaren: eerst beide bestanden naast hun plek, dan omwisselen, het hoofdbestand eerst. Lukt het schrijven niet, dan
 *   verandert er niets: beide samen, of allebei niet.
 * - Lezen: klopt de vingerafdruk, dan schreef deze versie het hoofdbestand zelf en staat alles er al in. Klopt hij niet,
 *   dan schreef een oudere versie het intussen: wat daar ontbreekt, komt terug uit het bestand ernaast. Wat de oudere
 *   versie wel kent en veranderde, blijft zoals hij het bewaarde.
 */

import { createHash } from 'node:crypto';
import { readFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { mapVast, schrijfVast } from '../adapters/veilig-bewaren.js';

/** Het bestand ernaast: `indeling.json` → `indeling.nieuw-erbij.json`. */
export const naastPad = (pad: string): string => `${pad.replace(/\.json$/, '')}.nieuw-erbij.json`;

const vinger = (tekst: string): string => createHash('sha256').update(tekst).digest('hex').slice(0, 32);

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x);

/** Per bestand wie er nu schrijft: twee schermen tegelijk gebruiken dezelfde naam ernaast. */
const rijen = new Map<string, Promise<void>>();

/** Bewaart het hoofdbestand en de nieuwe velden ernaast, samen of allebei niet. Eén tegelijk per bestand; de laatste blijft. */
export function schrijfSamen(pad: string, tekst: string, velden: Readonly<Record<string, unknown>>): Promise<void> {
  const beurt = (rijen.get(pad) ?? Promise.resolve()).catch(() => {}).then(() => schrijfNu(pad, tekst, velden));
  rijen.set(pad, beurt);
  return beurt;
}

async function schrijfNu(pad: string, tekst: string, velden: Readonly<Record<string, unknown>>): Promise<void> {
  const naast = naastPad(pad);
  const tmp = `${pad}.nieuw`;
  const tmpNaast = `${naast}.nieuw`;
  await schrijfVast(tmp, tekst);
  await schrijfVast(tmpNaast, `${JSON.stringify({ versie: 1, vinger: vinger(tekst), velden }, null, 2)}\n`);
  await rename(tmp, pad);
  await rename(tmpNaast, naast);
  await mapVast(dirname(pad));
}

/**
 * De nieuwe velden ernaast, als een oudere versie het hoofdbestand intussen schreef (de vingerafdruk klopt niet);
 * anders null: dan staat alles al in het hoofdbestand, of er is niets ernaast.
 */
export async function nieuwErbij(pad: string, tekst: string): Promise<Record<string, unknown> | null> {
  try {
    const j: unknown = JSON.parse(await readFile(naastPad(pad), 'utf-8'));
    if (!isObject(j) || j['versie'] !== 1 || !isObject(j['velden'])) return null;
    return j['vinger'] === vinger(tekst) ? null : j['velden'];
  } catch {
    return null;
  }
}

/** Alleen de genoemde velden van een object, als ze er zijn. */
export function kies(o: Readonly<Record<string, unknown>>, namen: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(namen.filter((n) => o[n] !== undefined).map((n) => [n, o[n]]));
}

/** Zet de velden terug die in `o` ontbreken; wat er staat, blijft staan. */
export function vulAan(o: Record<string, unknown>, velden: Readonly<Record<string, unknown>>, namen: readonly string[]): Record<string, unknown> {
  const uit = { ...o };
  for (const n of namen) if (uit[n] === undefined && velden[n] !== undefined) uit[n] = velden[n];
  return uit;
}
