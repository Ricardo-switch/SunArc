/**
 * Het teken van leven voor de integratie in Home Assistant (besluit 363).
 *
 * De integratie houdt steeds een vraag open, hooguit 30 seconden. Het antwoord
 * komt eerder als er iets verandert: een ander plan, of het teken telt wel of
 * juist niet meer. Alleen bereikbaar zijn is niet genoeg, want een dienst die
 * vastzit kan nog antwoorden. Daarom telt het alleen met een verbinding met
 * Home Assistant, een vers besluit en een volledig terugplan.
 *
 * Bij de vraag zegt de integratie welk plan zij heeft bewaard, en wat het
 * vangnet zou hebben gedaan. SunArc schakelt hier niets mee, en de regeling
 * leest het niet.
 */

import { createHash, randomBytes } from 'node:crypto';

import { TERUG_ENTITEIT, type TerugDoe, type Terugplan } from './terugplan.js';
import { MEEKIJKEN_MAX, PLAN_NR, type VangnetBoek, type VangnetUitkomst } from './vangnet.js';

/** De versie van deze afspraak; de integratie weigert een versie die zij niet kent. */
export const TEKEN_VERSIE = 1;
/** Zo lang blijft een vraag hooguit open. */
export const WACHT_MAX_MS = 30_000;
/** Een besluit van zo lang geleden telt niet meer. */
export const BESLUIT_MAX_MS = 2 * 60_000;
/** Een besluit dat verder in de toekomst ligt: de klok sprong terug, dus de leeftijd klopt niet. */
const KLOK_SPELING_MS = 60_000;
/** Zo vaak kijken of er iets veranderde, zolang er iemand wacht. */
const KIJK_MS = 1_000;
/** Er is maar één integratie. Meer open vragen dan dit zijn vergeten, en de oudste krijgt meteen antwoord. */
const MAX_WACHTEND = 4;

export type TekenReden = 'geen-verbinding' | 'geen-besluit' | 'besluit-oud' | 'geen-plan' | 'plan-onvolledig';

export interface TekenBron {
  /** Verbonden met Home Assistant, en de standen zijn binnen. */
  readonly verbonden: () => boolean;
  /** Van wanneer het laatste besluit is (epoch-ms), of null zonder besluit. */
  readonly besluitMs: () => number | null;
  /** Het terugplan van nu, of null zolang niet alles ervoor is gelezen. */
  readonly plan: () => Terugplan | null;
  /** Waar de meekijkgegevens heen gaan; null zonder logmap. */
  readonly boek: VangnetBoek | null;
  /** Wie wat regelt (besluit 451); weg in een huis waar SunArc alleen meekijkt. */
  readonly regelen?: () => TekenKamers | null;
  /** Na elke vraag van de integratie: er is contact, en misschien een nieuw bevestigd plan. */
  readonly naVraag?: (v: TekenVraag) => void;
  readonly write?: (regel: string) => void;
}

export interface TekenVraag {
  /** Het kenmerk van het vorige antwoord; is dat nog hetzelfde, dan blijft de vraag open. */
  readonly gezien: string | null;
  /** Het nummer van het plan dat de integratie op schijf heeft, of null. */
  readonly bevestigd: string | null;
  readonly wachtMs: number;
  /** Wat het vangnet zou hebben gedaan; nagelezen in vangnet.ts. */
  readonly meekijken: readonly unknown[];
  /** Wat de integratie nu zelf doet (besluit 451); weg bij een integratie die alleen kan meekijken. */
  readonly integratie?: IntegratieStand;
}

/** Hoe het vangnet in Home Assistant ervoor staat (besluit 451). */
export interface IntegratieStand {
  /**
   * - `goed`: SunArc mag regelen.
   * - `ingegrepen`: het vangnet zette de kamers terug, en wacht op 10 goede minuten.
   * - `wacht`: het greep vandaag al vaker in; een bewoner moet het weer aanzetten.
   */
  readonly vangnet: 'goed' | 'ingegrepen' | 'wacht';
  /** De kamers waarvan Home Assistant nu zegt dat SunArc ze regelt. Alleen die mag SunArc sturen. */
  readonly regelt: readonly string[];
  /** Een bewoner zette *SunArc regelt* in Home Assistant uit. */
  readonly stop: boolean;
  /** De uitkomst van de laatste proef met het vangnet, of null. */
  readonly proef: ProefUitkomst | null;
}

/** Eén proef met het vangnet: Home Assistant zet de apparaten van een kamer echt terug, en daarna weer zoals ze stonden. */
export interface ProefUitkomst {
  readonly id: string;
  readonly goed: boolean;
  /** De apparaten waarbij het niet lukte. */
  readonly mislukt: readonly string[];
}

/** Wat de integratie moet weten om per kamer te laten zien wie er regelt (besluit 451). */
export interface TekenKamers {
  readonly kamers: readonly { readonly id: string; readonly naam: string; readonly aan: boolean }[];
  /** Verandert als een bewoner in SunArc koos om na een uitval verder te gaan. */
  readonly verder: string | null;
  readonly proef: { readonly id: string; readonly apparaten: readonly { readonly entiteit: string; readonly doe: TerugDoe }[] } | null;
  /** De telefoons voor een melding als het vangnet ingrijpt: `mobile_app_…`. */
  readonly telefoons: readonly string[];
  readonly taal: 'nl' | 'en';
}

export interface TekenAntwoord extends VangnetUitkomst {
  readonly versie: number;
  readonly gezien: string;
  readonly goed: boolean;
  readonly redenen: readonly TekenReden[];
  /** Hoe oud het besluit is, in hele seconden. Geen tijdstip: de klokken kunnen verschillen. */
  readonly besluitOudS: number | null;
  readonly plan: Terugplan | null;
  readonly bevestigd: string | null;
  readonly regelen: TekenKamers | null;
}

type Stand = Pick<TekenAntwoord, 'gezien' | 'goed' | 'redenen' | 'besluitOudS' | 'plan' | 'regelen'>;

interface Wachter {
  readonly gezien: string | null;
  readonly klaar: () => void;
}

const NIETS: VangnetUitkomst = { ontvangen: [], geweigerd: [] };

export class Teken {
  readonly #bron: TekenBron;
  /** Elke start een ander kenmerk, zodat de integratie ziet dat SunArc opnieuw begon. */
  readonly #start = randomBytes(4).toString('hex');
  readonly #wachters = new Set<Wachter>();
  #klok: NodeJS.Timeout | null = null;
  #bevestigd: string | null = null;
  #contactMs: number | null = null;
  #integratie: IntegratieStand | null = null;
  #dicht = false;
  #laatsteFout = '';

  constructor(bron: TekenBron) {
    this.#bron = bron;
  }

  /** Het plan dat de integratie heeft bewaard, of null. */
  get bevestigd(): string | null {
    return this.#bevestigd;
  }

  /** Wanneer de integratie het laatst iets vroeg (epoch-ms), of null. */
  get contactMs(): number | null {
    return this.#contactMs;
  }

  /** Wat de integratie het laatst over zichzelf zei, of null als zij alleen kan meekijken. */
  get integratie(): IntegratieStand | null {
    return this.#integratie;
  }

  /** Hoeveel vragen er nu open staan. */
  get wachtend(): number {
    return this.#wachters.size;
  }

  /** Het antwoord, of null als de vrager wegging of SunArc stopt. */
  async vraag(v: TekenVraag, weg: AbortSignal): Promise<TekenAntwoord | null> {
    if (this.#dicht || weg.aborted) return null;
    this.#bevestigd = v.bevestigd;
    this.#contactMs = Date.now();
    this.#integratie = v.integratie ?? null;
    this.#bron.naVraag?.(v);
    let boek = NIETS;
    if (v.meekijken.length > 0) {
      try {
        boek = (await this.#bron.boek?.neem(v.meekijken)) ?? NIETS;
      } catch (e) {
        // Niets bevestigd: de integratie houdt de regels en stuurt ze opnieuw. Het teken zelf telt gewoon.
        this.#meld(`meekijkgegevens niet bewaard: ${(e as Error).message}`);
      }
    } else if (v.wachtMs > 0 && this.#stand().gezien === v.gezien) {
      await this.#wacht(v.gezien, Math.min(v.wachtMs, WACHT_MAX_MS), weg);
    }
    if (this.#dicht || weg.aborted) return null;
    return { versie: TEKEN_VERSIE, ...this.#stand(), bevestigd: this.#bevestigd, ...boek };
  }

  /** Er kan iets veranderd zijn, zoals na een besluit: wie wacht, krijgt dan antwoord. */
  kijk(): void {
    if (this.#wachters.size === 0) return;
    const { gezien } = this.#stand();
    for (const w of [...this.#wachters]) if (w.gezien !== gezien) w.klaar();
  }

  /** SunArc stopt: open vragen houden de server niet tegen. */
  sluit(): void {
    this.#dicht = true;
    for (const w of [...this.#wachters]) w.klaar();
  }

  #wacht(gezien: string | null, ms: number, weg: AbortSignal): Promise<void> {
    return new Promise((ok) => {
      const klaar = () => {
        clearTimeout(eind);
        weg.removeEventListener('abort', klaar);
        this.#wachters.delete(w);
        if (this.#wachters.size === 0 && this.#klok) {
          clearInterval(this.#klok);
          this.#klok = null;
        }
        ok();
      };
      const w: Wachter = { gezien, klaar };
      const eind = setTimeout(klaar, ms);
      weg.addEventListener('abort', klaar);
      this.#wachters.add(w);
      this.#klok ??= setInterval(() => this.kijk(), KIJK_MS);
      if (this.#wachters.size > MAX_WACHTEND) [...this.#wachters][0]!.klaar();
    });
  }

  #stand(): Stand {
    const besluitMs = this.#bron.besluitMs();
    const oudMs = besluitMs == null ? null : Date.now() - besluitMs;
    const plan = this.#plan();
    const redenen: TekenReden[] = [];
    if (!this.#bron.verbonden()) redenen.push('geen-verbinding');
    if (oudMs == null) redenen.push('geen-besluit');
    else if (oudMs >= BESLUIT_MAX_MS || oudMs < -KLOK_SPELING_MS) redenen.push('besluit-oud');
    if (plan == null) redenen.push('geen-plan');
    else if (!plan.volledig) redenen.push('plan-onvolledig');
    const regelen = this.#bron.regelen?.() ?? null;
    // Een kamer aan of uit, een proef of een andere telefoon moet de integratie meteen weten.
    const merk = regelen ? createHash('sha256').update(JSON.stringify(regelen)).digest('hex').slice(0, 8) : null;
    return {
      gezien: [this.#start, plan?.nr ?? 'geen', ...(merk ? [merk] : []), ...redenen].join('.'),
      goed: redenen.length === 0,
      redenen,
      besluitOudS: oudMs == null ? null : Math.max(0, Math.floor(oudMs / 1000)),
      plan,
      regelen,
    };
  }

  /** Lukt het plan niet, dan telt het teken niet. De dienst zelf draait door. */
  #plan(): Terugplan | null {
    try {
      return this.#bron.plan();
    } catch (e) {
      this.#meld(`terugplan niet gemaakt: ${(e as Error).message}`);
      return null;
    }
  }

  /** Dezelfde fout één keer: er wordt elke seconde gekeken. */
  #meld(tekst: string): void {
    if (tekst === this.#laatsteFout) return;
    this.#laatsteFout = tekst;
    (this.#bron.write ?? console.warn)(`[vangnet] ${tekst}`);
  }
}

/** De vraag uit het verzoek, of null als die niet klopt. */
export function leesTekenVraag(body: unknown): TekenVraag | null {
  if (typeof body !== 'object' || body == null || Array.isArray(body)) return null;
  const { gezien = null, bevestigd = null, wachtS = WACHT_MAX_MS / 1000, meekijken = [], integratie } = body as Record<string, unknown>;
  if (gezien !== null && !(typeof gezien === 'string' && gezien.length <= 160)) return null;
  if (bevestigd !== null && !(typeof bevestigd === 'string' && PLAN_NR.test(bevestigd))) return null;
  if (typeof wachtS !== 'number' || !(wachtS >= 0)) return null;
  if (!Array.isArray(meekijken) || meekijken.length > MEEKIJKEN_MAX) return null;
  const zelf = leesIntegratie(integratie);
  if (integratie !== undefined && zelf == null) return null;
  return { gezien, bevestigd, wachtMs: Math.min(wachtS * 1000, WACHT_MAX_MS), meekijken, ...(zelf ? { integratie: zelf } : {}) };
}

const KAMERS_MAX = 100;

function leesIntegratie(x: unknown): IntegratieStand | null {
  if (typeof x !== 'object' || x == null || Array.isArray(x)) return null;
  const { vangnet, regelt = [], stop = false, proef = null } = x as Record<string, unknown>;
  if (vangnet !== 'goed' && vangnet !== 'ingegrepen' && vangnet !== 'wacht') return null;
  if (!Array.isArray(regelt) || regelt.length > KAMERS_MAX || !regelt.every((r): r is string => typeof r === 'string' && r.length <= 80)) return null;
  if (typeof stop !== 'boolean') return null;
  if (proef === null) return { vangnet, regelt, stop, proef: null };
  if (typeof proef !== 'object' || Array.isArray(proef)) return null;
  const { id, goed, mislukt = [] } = proef as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[0-9a-f]{8,32}$/.test(id) || typeof goed !== 'boolean') return null;
  if (!Array.isArray(mislukt) || mislukt.length > KAMERS_MAX || !mislukt.every((m): m is string => typeof m === 'string' && TERUG_ENTITEIT.test(m))) return null;
  return { vangnet, regelt, stop, proef: { id, goed, mislukt } };
}
