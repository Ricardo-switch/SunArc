/**
 * Een plattegrond onder je tekening (Je huis, besluit 436): per etage een
 * plaatje om over te trekken, met de vier punten die hem op het huis leggen.
 *
 * Alles staat in één map naast de indeling (`plattegronden`): `lijst.json` en
 * per etage een jpeg. Op een plattegrond staat vaak een adres. Daarom gaat hij
 * nergens anders heen: niet in de back-up, niet in een melding, en alleen een
 * beheerder of de hoofdgebruiker krijgt hem te zien. De pagina maakt het plaatje zelf klein; hier
 * wordt niets bewerkt.
 *
 * De punten zijn in beeldpunten van het plaatje, met de plek in het huis (in
 * meters) erbij. Verandert de vorm van het huis later, dan ligt de plattegrond
 * nog op dezelfde plek.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

export const PLATTEGROND_MAP = 'plattegronden';
/** In zijn eigen map, dus niet naast het logboek. */
const LIJST = `lijst.json`;
/** Zo groot mag een plaatje zijn. De pagina maakt er hooguit 2000 beeldpunten van: meestal minder dan 1 MB. */
export const MAX_BEELD = 4 * 1024 * 1024;
/** Zo groot mag het verzoek zijn: het plaatje als tekst is een derde groter. */
export const MAX_PLATTEGROND = 6 * 1024 * 1024;
const MAX_MAAT = 6000;
/** Een huis is geen kilometer breed: verder weg is een fout. */
const MAX_METER = 200;

export type Punten = readonly (readonly [number, number])[];
export interface Plattegrond {
  readonly soort: 'foto' | 'pdf';
  readonly b: number;
  readonly h: number;
  /** Wanneer het plaatje kwam; ook het stempel achter het adres, zodat een nieuw plaatje niet uit de cache komt. */
  readonly ms: number;
  /** De vier hoeken op het plaatje, en waar die in het huis liggen. Null: nog niet neergelegd. */
  readonly punten: Punten | null;
  readonly hoeken: Punten | null;
}
export type Plattegronden = Readonly<Record<string, Plattegrond>>;
export type PlattegrondUit = { readonly ok: true; readonly etages: Plattegronden } | { readonly ok: false; readonly status: number; readonly reden: string };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x);
const isMaat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 20 && (x as number) <= MAX_MAAT;

function leesPunten(x: unknown, [vanX, totX]: readonly [number, number], [vanY, totY]: readonly [number, number]): Punten | null {
  if (!Array.isArray(x) || x.length !== 4) return null;
  const uit: [number, number][] = [];
  for (const p of x) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [a, b] = p as unknown[];
    if (typeof a !== 'number' || typeof b !== 'number' || !(a >= vanX && a <= totX && b >= vanY && b <= totY)) return null;
    uit.push([a, b]);
  }
  // Drie op een lijn, of over elkaar heen: daar past geen huis op.
  const draai = uit.map((p, i) => {
    const q = uit[(i + 1) % 4]!;
    const r = uit[(i + 2) % 4]!;
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
  });
  return draai.every((d) => d > 1e-6) || draai.every((d) => d < -1e-6) ? uit : null;
}

/** Een punt mag net buiten het plaatje liggen: een hoek die er op de foto af viel. */
const leesOpBeeld = (x: unknown, b: number, h: number) => leesPunten(x, [-b, 2 * b], [-h, 2 * h]);
const leesInHuis = (x: unknown) => leesPunten(x, [-MAX_METER, MAX_METER], [-MAX_METER, MAX_METER]);

function leesEen(x: unknown): Plattegrond | null {
  if (!isObject(x) || !isMaat(x['b']) || !isMaat(x['h']) || typeof x['ms'] !== 'number') return null;
  const punten = leesOpBeeld(x['punten'], x['b'], x['h']);
  const hoeken = leesInHuis(x['hoeken']);
  const past = punten != null && hoeken != null;
  return { soort: x['soort'] === 'pdf' ? 'pdf' : 'foto', b: x['b'], h: x['h'], ms: x['ms'], punten: past ? punten : null, hoeken: past ? hoeken : null };
}

export class PlattegrondStore {
  readonly #map: string;
  readonly #now: () => number;
  #lijst: Record<string, Plattegrond> | null = null;
  #rij: Promise<unknown> = Promise.resolve();

  constructor(logDir: string, now: () => number = Date.now) {
    this.#map = join(logDir, PLATTEGROND_MAP);
    this.#now = now;
  }

  /** Een etage-id wordt nooit een bestandsnaam: zo wijst hij nooit buiten de map. */
  #pad(etage: string): string {
    return join(this.#map, `${createHash('sha256').update(etage).digest('hex').slice(0, 16)}.jpg`);
  }

  async lijst(): Promise<Plattegronden> {
    if (this.#lijst) return this.#lijst;
    const uit: Record<string, Plattegrond> = {};
    try {
      const x = JSON.parse(await readFile(join(this.#map, LIJST), 'utf-8')) as unknown;
      for (const [etage, p] of Object.entries(isObject(x) && isObject(x['etages']) ? x['etages'] : {})) {
        const een = leesEen(p);
        if (een) uit[etage] = een;
      }
    } catch {
      // Er is nog geen plattegrond, of de lijst is niet te lezen: dan is er geen.
    }
    return (this.#lijst ??= uit);
  }

  async beeld(etage: string): Promise<Buffer | null> {
    if (!Object.hasOwn(await this.lijst(), etage)) return null;
    return readFile(this.#pad(etage)).catch(() => null);
  }

  /** Eén wijziging tegelijk: twee bladzijden vlak na elkaar mogen elkaars regel niet kwijtraken. */
  #omBeurten(doe: () => Promise<PlattegrondUit>): Promise<PlattegrondUit> {
    const nu = this.#rij.then(doe, doe);
    this.#rij = nu.catch(() => undefined);
    return nu;
  }

  async #bewaar(etages: Record<string, Plattegrond>): Promise<PlattegrondUit> {
    await mkdir(this.#map, { recursive: true });
    await bewaarVeilig(join(this.#map, LIJST), `${JSON.stringify({ versie: 1, etages })}\n`);
    this.#lijst = etages;
    return { ok: true, etages };
  }

  /** Een plaatje erbij, de punten zetten, of weg. `etages`: welke er in dit huis zijn. */
  doe(body: unknown, etages: readonly string[]): Promise<PlattegrondUit> {
    const nee = (reden: string, status = 400): PlattegrondUit => ({ ok: false, status, reden });
    return this.#omBeurten(async () => {
      if (!isObject(body)) return nee('plattegrond: een object');
      const nu = { ...(await this.lijst()) };
      const etage = body['etage'];
      if (typeof etage !== 'string') return nee('etage: een etage van dit huis');
      if (body['weg'] === true) {
        delete nu[etage];
        const uit = await this.#bewaar(nu);
        await rm(this.#pad(etage), { force: true });
        return uit;
      }
      if (!etages.includes(etage)) return nee('etage: een etage van dit huis');
      if (body['beeld'] !== undefined) {
        const { beeld, b, h, soort } = body;
        if (typeof beeld !== 'string' || !isMaat(b) || !isMaat(h) || (soort !== 'foto' && soort !== 'pdf')) return nee('beeld, b, h en soort (foto of pdf)');
        const data = Buffer.from(beeld, 'base64');
        // Alleen een jpeg: de pagina maakt er altijd een van.
        if (data.length < 4 || data.length > MAX_BEELD || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return nee('beeld: een jpeg');
        await mkdir(this.#map, { recursive: true });
        await bewaarVeilig(this.#pad(etage), data);
        nu[etage] = { soort, b, h, ms: Math.max(this.#now(), (nu[etage]?.ms ?? 0) + 1), punten: null, hoeken: null };
        return this.#bewaar(nu);
      }
      const p = nu[etage];
      if (!p) return nee('deze etage heeft geen plattegrond', 404);
      const punten = leesOpBeeld(body['punten'], p.b, p.h);
      const hoeken = leesInHuis(body['hoeken']);
      if (!punten || !hoeken) return nee('punten en hoeken: vier hoeken, met de klok mee');
      nu[etage] = { ...p, punten, hoeken };
      return this.#bewaar(nu);
    });
  }

  /** Alles weg: bij opnieuw beginnen met het hele huis. */
  async allesWeg(): Promise<void> {
    await this.#rij.catch(() => undefined);
    await rm(this.#map, { recursive: true, force: true });
    this.#lijst = null;
  }
}
