/**
 * Welke weerbron SunArc voorstelt als de bewoner er zelf geen koos.
 *
 * Een nieuw huis krijgt Open-Meteo: die werkt overal, ook zonder iets in Home
 * Assistant. Tot versie 0.322 was het voorstel de eerste bron uit Home
 * Assistant, en dat voorstel werd steeds opnieuw bepaald. Een huis dat al draaide
 * en nooit iets koos, zou dus na de update ineens een andere bron krijgen. Daarom
 * legt de eerste start na de update één keer vast welke bron het had.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import { OPEN_METEO } from './open-meteo.js';

export const WEER_VOORSTEL_FILE = 'weer-voorstel.json';

export class WeerVoorstel {
  readonly #pad: string;
  /** Undefined: een huis dat al draaide, en de bronnen uit Home Assistant zijn er nog niet. */
  #bron: string | undefined;

  constructor(logDir: string) {
    this.#pad = join(logDir, WEER_VOORSTEL_FILE);
  }

  /** Bij de start. `bestaand`: dit huis was al ingericht voordat er een voorstel bewaard werd. */
  async begin(bestaand: boolean): Promise<void> {
    try {
      const x = JSON.parse(await readFile(this.#pad, 'utf-8')) as { bron?: unknown };
      if (typeof x.bron === 'string') {
        this.#bron = x.bron;
        return;
      }
    } catch {
      // Nog niets bewaard.
    }
    if (!bestaand) await this.#leg(OPEN_METEO);
  }

  /** Het voorstel, met wat Home Assistant nu als weerbron heeft. */
  bron(bronnen: readonly { readonly id: string }[]): string {
    if (this.#bron === undefined) void this.#leg(bronnen[0]?.id ?? OPEN_METEO).catch((e: unknown) => console.warn(`Weervoorstel niet bewaard: ${(e as Error).message}`));
    return this.#bron ?? OPEN_METEO;
  }

  async #leg(bron: string): Promise<void> {
    this.#bron = bron;
    await bewaarVeilig(this.#pad, `${JSON.stringify({ bron })}\n`, `${this.#pad}.nieuw`);
  }
}
