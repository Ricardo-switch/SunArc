/**
 * Wat het vangnet zou hebben gedaan (besluit 363). Tot de overstap kijkt de
 * integratie alleen mee: ze bewaart wanneer ze zou ingrijpen en met welke
 * opdrachten, en geeft dat bij haar volgende vraag mee.
 *
 * Het gaat naar een eigen bestand, los van de logboeken van de wintertest. De
 * regeling leest het niet. Alleen bekende velden komen erin, en de integratie
 * krijgt pas bericht als het op schijf staat. Pas dan wist zij het.
 */

import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { TERUG_ENTITEIT, TERUG_STANDEN, type TerugDoe, type TerugStand } from './terugplan.js';

export const VANGNET_BESTAND = 'vangnet.ndjson';
/** Groter wordt het bestand niet: dat zijn duizenden regels, en zoveel uitval is er niet. */
export const VANGNET_MAX_BYTES = 5 * 1024 * 1024;
/** Zoveel regels per vraag. */
export const MEEKIJKEN_MAX = 20;
const OPDRACHTEN_MAX = 100;

/**
 * - `ingrijpen`: na 15 minuten zonder goed teken van leven.
 * - `eindtijd`: wat met de hand liep, op zijn eindtijd tijdens de uitval.
 * - `later`: een hoofdverwarming die niet bereikbaar was of op kou wachtte, en nu gaat, of niet meer hoeft.
 * - `hervatten`: na 10 goede minuten weer verder. Wat dan nog wacht, vervalt.
 * - `niet-hervatten`: dat kon niet vanzelf meer, want het was al twee keer gebeurd die dag.
 */
export const VANGNET_SOORTEN = ['ingrijpen', 'eindtijd', 'later', 'hervatten', 'niet-hervatten'] as const;
/** Waarom er geen goed teken was: geen antwoord, de sleutel klopte niet, of SunArc zei zelf dat het niet telde. */
export const VANGNET_REDENEN = ['geen-antwoord', 'sleutel', 'telt-niet'] as const;
/**
 * Wat er met de opdracht gebeurde of zou gebeuren. `gedaan` is echt uitgevoerd
 * (besluit 451), in een kamer die SunArc regelt; `zou-doen` is alleen meekijken.
 * `bewoner` is overgeslagen omdat de
 * bewoner iets veranderde, `wacht` tot het buiten kouder wordt. `niet-koud` is
 * niet koud genoeg en niet wachten: daar beslist een oude regeling.
 */
export const VANGNET_UITKOMSTEN = ['gedaan', 'zou-doen', 'al-goed', 'bewoner', 'geweigerd', 'onbereikbaar', 'wacht', 'niet-koud'] as const;
/**
 * Wat de buitenmeting dan zegt: lang genoeg koud, te lang geen meting, nooit een
 * meting gehad, of nog niet koud genoeg.
 */
export const VANGNET_BUITEN = ['koud', 'meting-weg', 'onbekend', 'wacht'] as const;

export interface VangnetOpdracht {
  readonly entiteit: string;
  readonly doe: TerugDoe;
  readonly uitkomst: (typeof VANGNET_UITKOMSTEN)[number];
  /** Hoe het apparaat op dat moment echt stond, om de uitkomst na te rekenen. */
  readonly stand: string | null;
  readonly doelC: number | null;
  /** Alleen bij een opdracht die van buiten afhangt: de laatste meting (°C), en wat die betekent. */
  readonly buiten?: { readonly c: number | null; readonly waarom: (typeof VANGNET_BUITEN)[number] };
}

export interface VangnetRegel {
  readonly id: string;
  readonly soort: (typeof VANGNET_SOORTEN)[number];
  readonly opMs: number;
  readonly laatstGoedMs: number | null;
  readonly reden: (typeof VANGNET_REDENEN)[number] | null;
  readonly plan: string | null;
  readonly opdrachten: readonly VangnetOpdracht[];
}

export interface VangnetUitkomst {
  /** De id's die op schijf staan; die mag de integratie wissen. */
  readonly ontvangen: readonly string[];
  /** De plek in de lijst van wat niet klopte; opnieuw sturen helpt niet. */
  readonly geweigerd: readonly number[];
}

const ID = /^[a-z0-9-]{8,64}$/;
export const PLAN_NR = /^[0-9a-f]{12}$/;

export class VangnetBoek {
  readonly #pad: string;
  readonly #nu: () => number;
  /** Wat al op schijf staat; null is nog niet gelezen, of na een fout opnieuw lezen. */
  #bekend: { readonly ids: Set<string>; bytes: number; halveRegel: boolean } | null = null;
  /** Achter elkaar, zodat dezelfde regel nooit twee keer wordt geschreven. */
  #rij: Promise<unknown> = Promise.resolve();

  constructor(map: string, nu: () => number = Date.now) {
    this.#pad = join(map, VANGNET_BESTAND);
    this.#nu = nu;
  }

  /** Bewaart de regels. Lukt schrijven niet, dan een fout, en is er niets bevestigd. */
  neem(lijst: readonly unknown[]): Promise<VangnetUitkomst> {
    const uit = this.#rij.then(() => this.#neem(lijst));
    this.#rij = uit.catch(() => {});
    return uit;
  }

  async #neem(lijst: readonly unknown[]): Promise<VangnetUitkomst> {
    const gelezen = lijst.map(leesRegel);
    const goed = gelezen.filter((r): r is VangnetRegel => r != null);
    const geweigerd = gelezen.flatMap((r, i) => (r == null ? [i] : []));
    if (goed.length === 0) return { ontvangen: [], geweigerd };

    const bekend = (this.#bekend ??= await this.#lees());
    const nieuw = new Map(goed.filter((r) => !bekend.ids.has(r.id)).map((r) => [r.id, r]));
    if (nieuw.size > 0) {
      const t = this.#nu();
      const tekst = (bekend.halveRegel ? '\n' : '') + [...nieuw.values()].map((r) => `${JSON.stringify({ t, ...r })}\n`).join('');
      const bytes = Buffer.byteLength(tekst);
      if (bekend.bytes + bytes > VANGNET_MAX_BYTES) throw new Error(`${VANGNET_BESTAND} is vol`);
      try {
        await appendFile(this.#pad, tekst, 'utf-8');
      } catch (e) {
        // Misschien staat er nu een halve regel: de volgende keer eerst opnieuw lezen.
        this.#bekend = null;
        throw e;
      }
      for (const id of nieuw.keys()) bekend.ids.add(id);
      bekend.bytes += bytes;
      bekend.halveRegel = false;
    }
    return { ontvangen: goed.map((r) => r.id), geweigerd };
  }

  async #lees(): Promise<{ ids: Set<string>; bytes: number; halveRegel: boolean }> {
    let tekst: string;
    try {
      tekst = await readFile(this.#pad, 'utf-8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { ids: new Set(), bytes: 0, halveRegel: false };
      throw e;
    }
    const ids = new Set<string>();
    for (const r of tekst.split('\n')) {
      try {
        const id = (JSON.parse(r) as { id?: unknown } | null)?.id;
        if (typeof id === 'string') ids.add(id);
      } catch {
        // Een lege of halve regel.
      }
    }
    return { ids, bytes: Buffer.byteLength(tekst), halveRegel: tekst !== '' && !tekst.endsWith('\n') };
  }
}

/* --------------------------------------------------------------- nalezen */

const object = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x != null && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const getal = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const getalOfNull = (x: unknown): x is number | null => x === null || getal(x);
const een = <T extends string>(lijst: readonly T[], x: unknown): x is T => (lijst as readonly unknown[]).includes(x);

/** Eén regel met alleen de bekende velden, of null als er iets niet klopt. */
function leesRegel(x: unknown): VangnetRegel | null {
  const r = object(x);
  if (!r) return null;
  const { id, soort, opMs, laatstGoedMs = null, reden = null, plan = null, opdrachten = [] } = r;
  if (typeof id !== 'string' || !ID.test(id) || !een(VANGNET_SOORTEN, soort) || !getal(opMs) || !getalOfNull(laatstGoedMs)) return null;
  if (reden !== null && !een(VANGNET_REDENEN, reden)) return null;
  if (plan !== null && !(typeof plan === 'string' && PLAN_NR.test(plan))) return null;
  if (!Array.isArray(opdrachten) || opdrachten.length > OPDRACHTEN_MAX) return null;
  const lijst = opdrachten.map(leesOpdracht);
  if (!lijst.every((o) => o != null)) return null;
  return { id, soort, opMs, laatstGoedMs, reden, plan, opdrachten: lijst };
}

function leesOpdracht(x: unknown): VangnetOpdracht | null {
  const o = object(x);
  const d = object(o?.['doe']);
  if (!o || !d) return null;
  const { entiteit, uitkomst, stand = null, doelC = null } = o;
  if (typeof entiteit !== 'string' || entiteit.length > 255 || !TERUG_ENTITEIT.test(entiteit) || !een(VANGNET_UITKOMSTEN, uitkomst)) return null;
  if (stand !== null && !(typeof stand === 'string' && /^[a-z_]{1,30}$/.test(stand))) return null;
  if (!getalOfNull(doelC)) return null;
  if (d['stand'] !== undefined && !een<TerugStand>(TERUG_STANDEN, d['stand'])) return null;
  if (d['doelC'] !== undefined && !getal(d['doelC'])) return null;
  if (d['minstensC'] !== undefined && !getal(d['minstensC'])) return null;
  const doe: TerugDoe = {
    ...(d['stand'] !== undefined ? { stand: d['stand'] as TerugStand } : {}),
    ...(d['doelC'] !== undefined ? { doelC: d['doelC'] as number } : {}),
    ...(d['minstensC'] !== undefined ? { minstensC: d['minstensC'] as number } : {}),
  };
  if (o['buiten'] === undefined) return { entiteit, doe, uitkomst, stand, doelC };
  const b = object(o['buiten']);
  const c = b?.['c'];
  const waarom = b?.['waarom'];
  if (!getalOfNull(c) || !een(VANGNET_BUITEN, waarom)) return null;
  return { entiteit, doe, uitkomst, stand, doelC, buiten: { c, waarom } };
}
