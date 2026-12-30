/**
 * De laatste meting vasthouden als een apparaat even wegvalt (besluit 446).
 *
 * Een thermostaat in de cloud valt geregeld een paar seconden weg en komt dan
 * terug zoals hij was. Zonder vasthouden leek de kamer dan geen temperatuur te
 * hebben, en ging er in huis van alles uit wat daarna minutenlang niet meer aan
 * mocht. Daarom rekent de regeling door met wat het apparaat het laatst zei,
 * hooguit tien minuten. Blijft het langer weg, dan is het echt weg.
 *
 * Alleen voor de temperatuur van een kamer en voor de klimaatapparaten: die
 * veranderen langzaam. Het net en de stroom per fase nooit, want daar beslist
 * de waarde van dit moment of er iets bij mag.
 *
 * Het logboek, de historie en de ingrepen van de bewoner blijven de echte stand
 * lezen: hier staat alleen waar het besluit mee rekent.
 */

import type { SiteConfig } from '../../core/model.js';
import type { HaEntityState } from './client.js';
import type { EntitySource } from './source.js';
import { EntityStore, bruikbaar } from './store.js';

/** Zo lang telt de laatste meting nog. */
export const VASTHOUDEN_MS = 10 * 60_000;

/** De metingen die vastgehouden mogen worden; elk klimaatapparaat hoort daar altijd bij. */
function vastTeHouden(config: SiteConfig): ReadonlySet<string> {
  const ids = new Set<string>(config.actuators.map((a) => a.ref.id));
  for (const zone of config.zones) for (const p of zone.temperatures ?? [zone.temperature]) ids.add(p.id);
  return ids;
}

interface Weg {
  readonly sindsMs: number;
  /** Wat Home Assistant nu zegt, of null als hij het apparaat niet meer noemt. */
  readonly echt: HaEntityState | null;
}

export class Vasthouder implements EntitySource {
  readonly #echt: EntityStore;
  readonly #laatst: EntityStore;
  readonly #weg = new Map<string, Weg>();
  /** Sinds wanneer er geen verbinding is: toen hoorden we voor het laatst iets. */
  #stilSindsMs: number | null = null;

  constructor(config: SiteConfig, echt: EntityStore) {
    this.#echt = echt;
    this.#laatst = new EntityStore(vastTeHouden(config));
  }

  /** Andere sensoren of apparaten (besluit 138). */
  volg(config: SiteConfig, states: Iterable<HaEntityState>): void {
    const ids = vastTeHouden(config);
    this.#laatst.retrack(ids, ids, states);
    for (const id of [...this.#weg.keys()]) if (!this.#laatst.has(id)) this.#weg.delete(id);
  }

  /** Eén gewijzigde stand. */
  neem(s: HaEntityState, nowMs: number): void {
    if (!this.#laatst.isRelevant(s.entity_id)) return;
    if (bruikbaar(s.state) || this.#laatst.state(s.entity_id) == null) {
      this.#weg.delete(s.entity_id);
      this.#laatst.apply(s);
      return;
    }
    this.#weg.set(s.entity_id, { sindsMs: this.#weg.get(s.entity_id)?.sindsMs ?? nowMs, echt: s });
  }

  /** De verbinding viel weg; wat we weten, is vanaf nu oud nieuws. */
  verbindingWeg(nowMs: number): void {
    this.#stilSindsMs ??= nowMs;
  }

  /** Alle standen, na (opnieuw) verbinden. Wat ontbreekt, telt als weggevallen sinds het laatste bericht. */
  neemAlles(states: readonly HaEntityState[], nowMs: number): void {
    const sindsMs = this.#stilSindsMs ?? nowMs;
    this.#stilSindsMs = null;
    // Te lang niets gehoord: dan telt alleen wat Home Assistant nu zegt.
    if (nowMs < sindsMs || nowMs - sindsMs >= VASTHOUDEN_MS) {
      this.#weg.clear();
      this.#laatst.replaceAll(states);
      return;
    }
    const gezien = new Set<string>();
    for (const s of states) {
      gezien.add(s.entity_id);
      this.neem(s, sindsMs);
    }
    for (const id of this.#laatst.ids()) {
      if (gezien.has(id) || this.#laatst.state(id) == null) continue;
      this.#weg.set(id, { sindsMs: this.#weg.get(id)?.sindsMs ?? sindsMs, echt: null });
    }
  }

  /** Laat los wat te lang weg is. Roep dit aan vóór elk besluit. */
  opTijd(nowMs: number): void {
    for (const [id, weg] of [...this.#weg]) {
      // Een klok die terugspringt, maakt een meting niet jonger.
      if (nowMs >= weg.sindsMs && nowMs - weg.sindsMs < VASTHOUDEN_MS) continue;
      this.#weg.delete(id);
      if (weg.echt) this.#laatst.apply(weg.echt);
      else this.#laatst.vergeet(id);
    }
  }

  /** Welke metingen nu vastgehouden worden, op volgorde. */
  get vast(): readonly string[] {
    return [...this.#weg.keys()].sort();
  }

  #bron(id: string): EntityStore {
    return this.#laatst.state(id) != null ? this.#laatst : this.#echt;
  }

  state(id: string): string | null {
    return this.#bron(id).state(id);
  }

  number(id: string): number | null {
    return this.#bron(id).number(id);
  }

  bool(id: string): boolean | null {
    return this.#bron(id).bool(id);
  }

  attr(id: string, key: string): string | number | null {
    return this.#bron(id).attr(id, key);
  }

  attrNumber(id: string, key: string): number | null {
    return this.#bron(id).attrNumber(id, key);
  }

  changedAt(id: string): number | null {
    return this.#bron(id).changedAt(id);
  }

  hvacAction(id: string): string | null {
    return this.#bron(id).hvacAction(id);
  }

  hvacActionSince(id: string): number | null {
    return this.#bron(id).hvacActionSince(id);
  }
}
