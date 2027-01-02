/**
 * Welke kamers SunArc zelf regelt (besluit 451). De bewoner kiest dat per kamer;
 * standaard regelt SunArc niets en kijkt hij overal mee (besluit 312).
 *
 * Hier alleen wat bewaard moet blijven: de keuze, hoe de apparaten stonden voor
 * SunArc begon, de proef met het vangnet, een uitval, en wat er gebeurde. Wie
 * stuurt, staat in `regelaar.ts`.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import type { Action } from '../core/model.js';
import type { DeviceSetting } from '../core/override.js';
import type { HandTerug } from './hand.js';
import type { VoorStand } from './terugplan.js';

export const REGELT_BESTAND = 'regelt.json';
/** Zoveel gebeurtenissen blijven bewaard, en hooguit zo lang. */
const GEBEURD_MAX = 400;
const GEBEURD_MS = 14 * 24 * 3_600_000;

/** Een kamer die SunArc regelt. */
export interface GekozenKamer {
  /** Sinds wanneer. */
  readonly sindsMs: number;
  /** Per entiteit hoe het apparaat stond voor SunArc begon. */
  readonly voor: Readonly<Record<string, VoorStand>>;
}

/** Wat er in een kamer gebeurde, voor "Wat hij deed". */
export interface Gebeurd {
  readonly tMs: number;
  readonly zone: string;
  /**
   * - `zet`: SunArc zette een apparaat. - `bewoner`: iemand stelde het zelf bij.
   * - `ander`: een automatisering in Home Assistant deed dat.
   * - `vangnet`: teruggezet na een uitval. - `verder`: SunArc regelt weer.
   * - `aan`, `uit`: de bewoner koos dat hier.
   */
  readonly soort: 'zet' | 'bewoner' | 'ander' | 'weer' | 'vangnet' | 'verder' | 'aan' | 'uit';
  readonly apparaat?: string;
  readonly actie?: Action;
  readonly doelC?: number | null;
  readonly reden?: string;
  readonly totMs?: number | null;
}

/** De laatste opdracht aan een apparaat, om na een herstart te zien of iemand het intussen bijstelde. */
export interface Gestuurd {
  readonly wens: DeviceSetting;
  /** Hoe het stond vlak voor de opdracht. */
  readonly voor: DeviceSetting | null;
  readonly atMs: number;
  readonly keer: number;
  /** Het apparaat stond daarna zoals gevraagd. */
  readonly gelukt: boolean;
}

export interface Uitval {
  readonly sindsMs: number;
  /** Wie de kamers terugzette. */
  readonly door: 'sunarc' | 'home-assistant';
  readonly zones: readonly string[];
}

export interface Proef {
  readonly id: string;
  readonly opMs: number;
  readonly goed: boolean;
  readonly mislukt: readonly string[];
}

export interface Regelt {
  readonly versie: 1;
  readonly kamers: Readonly<Record<string, GekozenKamer>>;
  /** De kamers die SunArc bij het laatste contact echt regelde. */
  readonly live: readonly string[];
  readonly gestuurd: Readonly<Record<string, Gestuurd>>;
  /** Per apparaat wat de bewoner in de app met de hand zette, met zijn eindtijd. */
  readonly hand: Readonly<Record<string, HandTerug>>;
  readonly uitval: Uitval | null;
  /** Hoe vaak SunArc vandaag vanzelf weer verderging na een uitval die hij zelf opving. */
  readonly hervat: { readonly dag: string; readonly keer: number } | null;
  /** Een ander kenmerk na elke keer dat de bewoner na een uitval weer aanzet. */
  readonly verder: string | null;
  readonly proeven: Readonly<Record<string, Proef>>;
  readonly gebeurd: readonly Gebeurd[];
}

export const NIETS_GEREGELD: Regelt = { versie: 1, kamers: {}, live: [], gestuurd: {}, hand: {}, uitval: null, hervat: null, verder: null, proeven: {}, gebeurd: [] };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x);

export class RegeltStore {
  readonly #pad: string | null;
  #nu: Regelt = NIETS_GEREGELD;
  #rij: Promise<void> = Promise.resolve();

  constructor(map: string | null) {
    this.#pad = map == null ? null : join(map, REGELT_BESTAND);
  }

  /** Een bestand dat niet te lezen is, betekent: SunArc regelt niets. Dat is de veilige kant. */
  async load(): Promise<Regelt> {
    if (this.#pad == null) return this.#nu;
    try {
      const r: unknown = JSON.parse(await readFile(this.#pad, 'utf-8'));
      if (isObject(r) && r['versie'] === 1 && isObject(r['kamers'])) {
        const kamers = Object.fromEntries(
          Object.entries(r['kamers']).filter((k): k is [string, GekozenKamer] => isObject(k[1]) && typeof k[1]['sindsMs'] === 'number' && isObject(k[1]['voor'])),
        );
        this.#nu = { ...NIETS_GEREGELD, ...(r as unknown as Regelt), kamers };
      }
    } catch {
      this.#nu = NIETS_GEREGELD;
    }
    return this.#nu;
  }

  get current(): Regelt {
    return this.#nu;
  }

  /** Past aan en bewaart; geeft pas antwoord als het op schijf staat. */
  zet(deel: Partial<Regelt>): Promise<void> {
    this.#nu = { ...this.#nu, ...deel };
    if (this.#pad == null) return Promise.resolve();
    const pad = this.#pad;
    this.#rij = this.#rij
      .catch(() => {})
      .then(() => bewaarVeilig(pad, `${JSON.stringify(this.#nu)}\n`, `${pad}.nieuw`));
    return this.#rij;
  }

  schrijf(g: Gebeurd): Promise<void> {
    return this.zet({ gebeurd: [...this.#nu.gebeurd, g].filter((x) => g.tMs - x.tMs < GEBEURD_MS).slice(-GEBEURD_MAX) });
  }
}
