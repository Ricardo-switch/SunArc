/**
 * De deurbellen: elk een melder die afgaat en een camera voor het beeld.
 *
 * Er mogen er meer zijn, bijvoorbeeld een bij de voordeur en een bij de salon.
 * Hoe lang het beeld blijft staan en of het scherm aangaat, geldt voor allemaal.
 * Een bestand van voor 0.323.0 heeft er één (`melder` en `camera`); de eerste
 * staat daar nog steeds, zodat een oudere versie hem ook begrijpt.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { Functies } from './functies.js';

export interface Bel {
  readonly melder: string;
  readonly camera: string;
}

/** Zo oud mag een tijdstip zijn om nog als aanbellen te tellen, als er eerst geen tijd stond. */
export const BEL_VERS_MS = 30_000;

/** De deurbellen die aan staan; leeg als de deurbel uit staat. */
export function bellenVan(f: Functies | null): readonly Bel[] {
  const d = f?.deurbel;
  if (!d?.aan) return [];
  if (d.bellen?.length) return d.bellen;
  return d.melder && d.camera ? [{ melder: d.melder, camera: d.camera }] : [];
}

/** De deurbellen zoals ze in het bestand komen: de eerste ook als `melder` en `camera`, de lijst alleen als er meer zijn. */
export function bellenInBestand(bellen: readonly Bel[]): { melder: string | null; camera: string | null; bellen?: Bel[] } {
  return { melder: bellen[0]?.melder ?? null, camera: bellen[0]?.camera ?? null, ...(bellen.length > 1 ? { bellen: bellen.map((b) => ({ melder: b.melder, camera: b.camera })) } : {}) };
}

/**
 * De bel die nu gaat, of null. Een melder gaat aan (`binary_sensor`), of een
 * gebeurtenis krijgt een nieuw tijdstip (`event`, zoals Ring en Nest). Stond er
 * nog geen tijd (nooit gebeld, of de deurbel was even weg), dan telt het
 * tijdstip zelf: alleen als het net is. Zo gaat de eerste keer bellen niet
 * verloren, en telt een oude tijd die na een herstart terugkomt niet.
 */
export function aangebeld(f: Functies, nieuw: HaEntityState, oud: HaEntityState | undefined, nu: number): Bel | null {
  const bel = bellenVan(f).find((b) => b.melder === nieuw.entity_id);
  if (!bel) return null;
  if (nieuw.entity_id.startsWith('binary_sensor.')) return nieuw.state === 'on' && oud?.state !== 'on' ? bel : null;
  const leeg = (s: string | undefined) => s == null || s === 'unavailable' || s === 'unknown' || s === '';
  if (leeg(nieuw.state) || nieuw.state === oud?.state) return null;
  if (!leeg(oud?.state)) return bel;
  const t = Date.parse(nieuw.state);
  return Number.isFinite(t) && Math.abs(nu - t) <= BEL_VERS_MS ? bel : null;
}

/** Onthoudt wanneer elke bel ging, voor de kaart op Thuis en om te wisselen als er twee kort na elkaar gaan. */
export class Belboek {
  readonly #laatst = new Map<string, { ms: number; stand: string }>();

  /** Noteert een keer bellen; false als precies deze gebeurtenis al telde (de deurbel viel even weg en kwam terug). */
  noteer(bel: Bel, stand: string, nu: number): boolean {
    if (bel.melder.startsWith('event.') && this.#laatst.get(bel.melder)?.stand === stand) return false;
    this.#laatst.set(bel.melder, { ms: nu, stand });
    return true;
  }

  /** Wanneer deze bel het laatst ging: wat de dienst zag, of anders wat Home Assistant weet. */
  laatst(bel: Bel, states: ReadonlyMap<string, HaEntityState>): number | null {
    const zag = this.#laatst.get(bel.melder)?.ms;
    if (zag != null) return zag;
    const s = states.get(bel.melder);
    const ms = s ? Date.parse(s.entity_id.startsWith('event.') ? s.state : s.last_changed) : NaN;
    return Number.isFinite(ms) ? ms : null;
  }

  /** De bellen die de laatste `seconden` gingen, de nieuwste eerst. */
  recent(bellen: readonly Bel[], seconden: number, nu: number): Bel[] {
    return bellen
      .filter((b) => nu - (this.#laatst.get(b.melder)?.ms ?? -Infinity) <= seconden * 1000)
      .sort((a, b) => this.#laatst.get(b.melder)!.ms - this.#laatst.get(a.melder)!.ms);
  }
}
