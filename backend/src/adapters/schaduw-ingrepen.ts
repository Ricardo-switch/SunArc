/**
 * Herkent in de schaduw dat de bewoner zelf een apparaat bijstelt (besluit 355).
 *
 * Besluit 74 zegt: wie zelf ingrijpt, wordt met rust gelaten tot het volgende
 * dagdeel. De herkenner daarvoor (`override-detector.ts`) vergelijkt het
 * apparaat met de laatste opdracht van SunArc, en in de schaduw gaat er geen
 * opdracht uit. Dus herkende de schaduw niets, en zette hij in zijn eigen
 * boekhouding gewoon 20 graden terug als iemand de Nest op 21 had gezet. In de
 * voorproef van november stond de Nest zo 30% van de dagtijd hoger dan SunArc
 * hem zou houden, en leek SunArc 0,6 graden kouder dan hij werkelijk zou zijn.
 *
 * In de schaduw stuurt de oude regeling de apparaten. Die doet dat vanuit
 * automatiseringen en scripts in Home Assistant, en zo'n opdracht heeft geen
 * gebruiker. Een bewoner aan het apparaat zelf geeft in Home Assistant geen
 * opdracht; een bewoner in een dashboard of in de app geeft er een met zijn
 * gebruiker. Daarom: verandert de stand van een apparaat zonder dat er kort
 * daarvoor een opdracht uit een automatisering voor kwam, dan stelde iemand
 * hem zelf bij.
 *
 * Wat er dan gebeurt, is wat besluit 74 voor echt schakelen zegt:
 * - Het apparaat telt als overgenomen tot het volgende dagdeel; de arbiter laat
 *   het met rust (`SystemState.residentOverrides`).
 * - De eigen boekhouding van de schaduw krijgt de stand van de bewoner, en
 *   houdt die vast, ook als de oude regeling hem intussen verandert. Zo had
 *   SunArc het apparaat laten staan.
 * - Zet de bewoner het apparaat zelf uit, dan is de ingreep voorbij en gaat de
 *   regeling verder vanaf uit (49b).
 * Een nieuwe bijstelling tijdens een ingreep geldt als nieuwe stand en begint
 * de tijd opnieuw.
 *
 * Wat dit niet ziet: een apparaat dat uit zichzelf een andere stand kiest
 * (een eigen schema in de Nest), telt als de bewoner. En stelt iemand het
 * apparaat bij binnen drie minuten na een opdracht van de oude regeling, dan
 * telt dat als de regeling. Beide zijn zeldzaam en zichtbaar in het logboek.
 *
 * Met de hand in twee richtingen (besluit 367):
 * - Staat het apparaat weer op wat SunArc nu zelf zou kiezen, dan is het weer
 *   automatisch, ook als de oude regeling hem zo terugzette.
 * - Hoger gezet dan SunArc zou kiezen (of aangezet) duurt tot de kamer het doel
 *   haalt; lager gezet tot het volgende dagdeel. Altijd uiterlijk tot het
 *   volgende dagdeel.
 * - De bewoner kan elke ingreep in SunArc teruggeven (`geefTerug`).
 */

import type { SiteConfig } from '../core/model.js';
import { DEFAULT_MARGINS, overrideEndMs } from '../core/override.js';
import type { DeviceSetting, ResidentOverride } from '../core/override.js';

/** Zo lang na een opdracht van de oude regeling hoort een nieuwe stand bij die opdracht. */
export const OPDRACHT_VENSTER_MS = 3 * 60_000;

/** Kleinere verschillen in setpoint zijn afronding, geen bijstelling. */
const SETPOINT_MARGE_C = 0.25;

/** Hoe een ingreep eindigt, naast de uiterste tijd (besluit 367). */
export type IngreepTot = 'doel' | 'dagdeel';

/** Een lopende ingreep: tot wanneer, en de stand die de bewoner koos. */
export interface SchaduwIngreep extends ResidentOverride {
  readonly stand: DeviceSetting;
  /** De stand van daarvoor (besluit 367); ontbreekt bij ingrepen van vóór dat besluit. */
  readonly was?: DeviceSetting;
  /** Tot het doel of tot het dagdeel (besluit 367); zonder: tot het volgende dagdeel. */
  readonly tot?: IngreepTot;
  /** Wanneer de bewoner hem het laatst bijstelde; ontbreekt zolang dat het begin is. */
  readonly gezetMs?: number;
}

/**
 * Wat SunArc nu zelf met een apparaat zou doen (besluit 367): de stand uit het
 * laatste besluit, en voor een hoofdverwarming het doel van zijn kamer.
 */
export interface AutoStand {
  readonly stand: DeviceSetting | null;
  readonly warmC?: number | null;
  readonly koelC?: number | null;
}

/** Wat een waarneming betekende, voor het logboek. */
export type IngreepUitkomst =
  | { readonly soort: 'begint' | 'bijgesteld'; readonly ingreep: SchaduwIngreep }
  | { readonly soort: 'uitgezet' }
  | { readonly soort: 'automatisch' };

/** Een ingreep die bij een besluit eindigde: het doel is er, of het apparaat staat weer zoals SunArc het zou zetten. */
export interface IngreepEinde {
  readonly id: string;
  readonly soort: 'doel' | 'automatisch';
}

function zelfde(a: DeviceSetting, b: DeviceSetting): boolean {
  if (a.action !== b.action) return false;
  if (a.action === 'off') return true;
  if (a.setpointC == null || b.setpointC == null) return a.setpointC === b.setpointC;
  return Math.abs(a.setpointC - b.setpointC) < SETPOINT_MARGE_C;
}

/** Staat het apparaat zoals SunArc het nu zelf zou zetten? */
function alsAutomatisch(stand: DeviceSetting, auto: AutoStand | undefined): boolean {
  if (!auto) return false;
  if (auto.stand && zelfde(stand, auto.stand)) return true;
  // Een hoofdverwarming op het doel van zijn kamer: zo zet SunArc hem als het koud is.
  const doel = stand.action === 'heat' ? auto.warmC : stand.action === 'cool' ? auto.koelC : null;
  return doel != null && stand.setpointC != null && Math.abs(stand.setpointC - doel) < SETPOINT_MARGE_C;
}

/**
 * Hoger gezet dan SunArc zou kiezen (of aangezet): tot het doel. Anders tot het
 * dagdeel. Weet SunArc niet wat hij zou kiezen, dan telt de stand van daarvoor.
 */
function totVan(stand: DeviceSetting, auto: AutoStand | undefined, was: DeviceSetting | undefined): IngreepTot {
  if (stand.setpointC == null || (stand.action !== 'heat' && stand.action !== 'cool')) return 'dagdeel';
  const warm = stand.action === 'heat';
  const vanStand = (s: DeviceSetting | null | undefined): number | null | 'uit' => {
    if (s == null) return null;
    if (s.action === 'off') return 'uit';
    return s.action === stand.action ? s.setpointC : null;
  };
  const doel = warm ? auto?.warmC : auto?.koelC;
  const ref = doel ?? vanStand(auto?.stand) ?? vanStand(was);
  if (ref === 'uit') return 'doel';
  if (ref == null) return 'dagdeel';
  return (warm ? stand.setpointC > ref : stand.setpointC < ref) ? 'doel' : 'dagdeel';
}

export class SchaduwIngrepen {
  readonly #config: () => Pick<SiteConfig, 'timezone' | 'schedule'>;
  /** De laatst geziene stand van elk echt apparaat. */
  readonly #gezien = new Map<string, DeviceSetting>();
  /** Wanneer de oude regeling voor het laatst een opdracht gaf, per apparaat. */
  readonly #opdracht = new Map<string, number>();
  /** Wat SunArc nu zelf met elk apparaat zou doen, uit het laatste besluit (besluit 367). */
  readonly #auto = new Map<string, AutoStand>();
  #ingrepen = new Map<string, SchaduwIngreep>();
  /**
   * Apparaten die SunArc echt regelt (besluit 451). Daar geldt een ingreep altijd
   * tot het volgende dagdeel, ook als de bewoner hem uitzet, en ook een andere
   * automatisering telt: SunArc stuurt nooit tegen iets anders in.
   */
  readonly #geregeld: (actuatorId: string) => boolean;

  constructor(config: () => Pick<SiteConfig, 'timezone' | 'schedule'>, geregeld: (actuatorId: string) => boolean = () => false) {
    this.#config = config;
    this.#geregeld = geregeld;
  }

  /** De bewoner nam dit apparaat over, gezien door de regeling of gezet in de app (besluit 451). */
  neemOver(actuatorId: string, stand: DeviceSetting, atMs: number, totMs: number | null = null): SchaduwIngreep {
    const lopend = this.#ingrepen.get(actuatorId);
    const ingreep: SchaduwIngreep = {
      sinceMs: lopend?.sinceMs ?? atMs,
      untilMs: totMs ?? overrideEndMs('nextDayPart', atMs, this.#config()),
      stand,
      tot: 'dagdeel',
      ...(lopend ? { gezetMs: atMs } : {}),
    };
    this.#ingrepen.set(actuatorId, ingreep);
    this.#gezien.set(actuatorId, stand);
    return ingreep;
  }

  /** Na (her)verbinden: de volgende stand is weer een beginpunt. */
  vergeetStanden(): void {
    this.#gezien.clear();
  }

  /** Een opdracht uit een automatisering of script voor dit apparaat. */
  opdracht(actuatorId: string, atMs: number): void {
    this.#opdracht.set(actuatorId, atMs);
  }

  /**
   * Een nieuwe stand van het echte apparaat; null als hij nu onbekend is.
   *
   * De eerste stand na het opstarten, en de eerste na een onbekende stand, is
   * alleen een beginpunt: daar valt niets aan te zien.
   */
  zie(actuatorId: string, stand: DeviceSetting | null, atMs: number): IngreepUitkomst | null {
    this.#verloop(actuatorId, atMs);
    const vorige = this.#gezien.get(actuatorId);
    if (stand == null) {
      this.#gezien.delete(actuatorId);
      return null;
    }
    this.#gezien.set(actuatorId, stand);
    if (vorige == null || zelfde(vorige, stand)) return null;

    // Weer zoals SunArc hem zelf zou zetten, door wie ook: weer automatisch (besluit 367).
    const auto = this.#auto.get(actuatorId);
    if (stand.action !== 'off' && alsAutomatisch(stand, auto)) {
      return this.#ingrepen.delete(actuatorId) ? { soort: 'automatisch' } : null;
    }

    const opdracht = this.#opdracht.get(actuatorId);
    if (opdracht != null && atMs - opdracht <= OPDRACHT_VENSTER_MS) return null;

    if (this.#geregeld(actuatorId)) {
      const lopend = this.#ingrepen.has(actuatorId);
      // Een apparaat dat op hele graden afrondt, is niet bijgesteld.
      const nu = auto?.stand;
      if (!lopend && nu && nu.action === stand.action && nu.setpointC != null && stand.setpointC != null && Math.abs(nu.setpointC - stand.setpointC) < DEFAULT_MARGINS.setpointToleranceC) return null;
      return { soort: lopend ? 'bijgesteld' : 'begint', ingreep: this.neemOver(actuatorId, stand, atMs) };
    }

    // Zelf uitgezet: geen ingreep (meer); de regeling gaat verder vanaf uit.
    if (stand.action === 'off') {
      this.#ingrepen.delete(actuatorId);
      return { soort: 'uitgezet' };
    }
    const lopend = this.#ingrepen.get(actuatorId);
    const was = lopend?.was ?? vorige;
    const ingreep: SchaduwIngreep = {
      sinceMs: lopend?.sinceMs ?? atMs,
      untilMs: overrideEndMs('nextDayPart', atMs, this.#config()),
      stand,
      was,
      tot: totVan(stand, auto, was),
      ...(lopend ? { gezetMs: atMs } : {}),
    };
    this.#ingrepen.set(actuatorId, ingreep);
    return { soort: lopend ? 'bijgesteld' : 'begint', ingreep };
  }

  /** Wat SunArc nu zelf met dit apparaat zou doen, na elk besluit (besluit 367); null als hij het niet weet. */
  automatisch(actuatorId: string, auto: AutoStand | null): void {
    if (auto == null) this.#auto.delete(actuatorId);
    else this.#auto.set(actuatorId, auto);
  }

  /**
   * Na elk besluit (besluit 367): heeft de kamer het doel gehaald, of staat
   * het apparaat inmiddels zoals SunArc het zou zetten? Dan is de ingreep
   * voorbij. `temperatuur` geeft de meter van de kamer van het apparaat.
   */
  opBesluit(nowMs: number, temperatuur: (actuatorId: string) => number | null): IngreepEinde[] {
    const einden: IngreepEinde[] = [];
    for (const id of [...this.#ingrepen.keys()]) {
      const i = this.ingreep(id, nowMs);
      if (!i) continue;
      const nu = this.#gezien.get(id);
      if (nu && nu.action !== 'off' && alsAutomatisch(nu, this.#auto.get(id))) {
        this.#ingrepen.delete(id);
        einden.push({ id, soort: 'automatisch' });
        continue;
      }
      if (i.tot !== 'doel' || i.stand.setpointC == null) continue;
      const t = temperatuur(id);
      if (t == null) continue;
      const gehaald = i.stand.action === 'cool' ? t <= i.stand.setpointC : t >= i.stand.setpointC;
      if (gehaald) {
        this.#ingrepen.delete(id);
        einden.push({ id, soort: 'doel' });
      }
    }
    return einden;
  }

  /** De bewoner geeft het apparaat in SunArc terug (besluit 367). Of er een ingreep was. */
  geefTerug(actuatorId: string): boolean {
    return this.#ingrepen.delete(actuatorId);
  }

  /** De lopende ingreep op dit apparaat, of null. */
  ingreep(actuatorId: string, nowMs: number): SchaduwIngreep | null {
    this.#verloop(actuatorId, nowMs);
    return this.#ingrepen.get(actuatorId) ?? null;
  }

  /** De ingrepen die nu gelden, voor `SystemState.residentOverrides`. */
  overrides(nowMs: number): Readonly<Record<string, ResidentOverride>> {
    const uit: Record<string, ResidentOverride> = {};
    for (const id of [...this.#ingrepen.keys()]) {
      const i = this.ingreep(id, nowMs);
      if (i) uit[id] = { sinceMs: i.sinceMs, untilMs: i.untilMs };
    }
    return uit;
  }

  #verloop(actuatorId: string, nowMs: number): void {
    const i = this.#ingrepen.get(actuatorId);
    if (i && i.untilMs != null && i.untilMs <= nowMs) this.#ingrepen.delete(actuatorId);
  }

  /** Om te bewaren over een herstart heen (besluit 62). */
  snapshot(): Record<string, SchaduwIngreep> {
    return Object.fromEntries(this.#ingrepen);
  }

  restore(saved: Readonly<Record<string, SchaduwIngreep>>): void {
    this.#ingrepen = new Map(Object.entries(saved));
  }
}
