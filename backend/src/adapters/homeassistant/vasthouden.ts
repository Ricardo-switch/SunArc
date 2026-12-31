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
 * Een temperatuur die niet kan, telt net zo (besluit 448). Een airco meldde
 * veertig keer per dag een paar minuten 0 graden; dan wilde SunArc verwarmen.
 * Het apparaat zelf is er dan nog, dus zijn stand blijft de echte: alleen de
 * temperatuur is de laatste goede.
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

/** Zo veel graden in één keer verspringen: dat doet een kamer niet. */
export const SPRONG_C = 5;
/** Kouder of warmer dan dit is het binnen nergens, ook niet in een schuur. */
const KAN_C = { min: -20, max: 50 } as const;

/** Nul is wat een apparaat meldt dat niets weet; echt nul wordt het nooit ineens. */
const kanNiet = (c: number): boolean => c === 0 || c < KAN_C.min || c > KAN_C.max;

/** Is deze temperatuur te geloven, na de vorige goede? */
export function geloofwaardig(c: number, vorige: number | null): boolean {
  if (c < KAN_C.min || c > KAN_C.max) return false;
  return vorige == null ? c !== 0 : Math.abs(c - vorige) < SPRONG_C;
}

/** Waar elk meetpunt zijn temperatuur heeft: in een attribuut, of (null) in de stand zelf. */
function temperaturen(config: SiteConfig): ReadonlyMap<string, ReadonlySet<string | null>> {
  const uit = new Map<string, Set<string | null>>();
  const erbij = (id: string, waar: string | null) => (uit.get(id) ?? uit.set(id, new Set()).get(id)!).add(waar);
  for (const a of config.actuators) erbij(a.ref.id, 'current_temperature');
  for (const zone of config.zones) for (const p of zone.temperatures ?? [zone.temperature]) erbij(p.id, p.attribute ?? null);
  return uit;
}

const getal = (x: unknown): number | null => {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Dezelfde stand met een andere temperatuur, of zonder. */
function met(s: HaEntityState, waar: string | null, c: number | null): HaEntityState {
  if (waar == null) return { ...s, state: c == null ? 'unavailable' : String(c) };
  const { [waar]: _weg, ...rest } = s.attributes;
  return { ...s, attributes: c == null ? rest : { ...rest, [waar]: c } };
}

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

interface Raar {
  readonly sindsMs: number;
  readonly echt: HaEntityState;
  /** Staat de laatste goede temperatuur er nog voor in de plaats? */
  readonly vast: boolean;
}

export class Vasthouder implements EntitySource {
  readonly #echt: EntityStore;
  readonly #laatst: EntityStore;
  readonly #weg = new Map<string, Weg>();
  /** Wat er wel is, maar met een temperatuur die niet kan (besluit 448). */
  readonly #raar = new Map<string, Raar>();
  #temperaturen: ReadonlyMap<string, ReadonlySet<string | null>>;
  /** Hoe laat het was bij het vorige bericht of besluit. */
  #klokMs: number | null = null;
  /** Van voor een sprong in de tijd: daar valt een nieuwe temperatuur niet mee te vergelijken. */
  readonly #oud = new Set<string>();
  /** Sinds wanneer er geen verbinding is: toen hoorden we voor het laatst iets. */
  #stilSindsMs: number | null = null;

  constructor(config: SiteConfig, echt: EntityStore) {
    this.#echt = echt;
    this.#laatst = new EntityStore(vastTeHouden(config));
    this.#temperaturen = temperaturen(config);
  }

  /** Andere sensoren of apparaten (besluit 138). */
  volg(config: SiteConfig, states: Iterable<HaEntityState>, nowMs: number): void {
    const ids = vastTeHouden(config);
    this.#temperaturen = temperaturen(config);
    for (const s of this.#laatst.retrack(ids, ids, states)) {
      this.#laatst.vergeet(s.entity_id);
      this.#neem(s, nowMs);
    }
    for (const map of [this.#weg, this.#raar]) for (const id of [...map.keys()]) if (!this.#laatst.has(id)) map.delete(id);
  }

  /**
   * Sprong de klok, zoals na een slaapstand of met de dagschuif van het voorbeeldhuis, dan mag een kamer daarna een
   * heel andere temperatuur hebben. Gewoon komt hier elke paar seconden iets langs.
   */
  #klok(nowMs: number): void {
    const was = this.#klokMs;
    this.#klokMs = nowMs;
    if (was != null && (nowMs - was >= VASTHOUDEN_MS || was - nowMs >= 60_000)) for (const id of this.#laatst.ids()) this.#oud.add(id);
  }

  /** Eén gewijzigde stand. */
  neem(s: HaEntityState, nowMs: number): void {
    this.#klok(nowMs);
    this.#neem(s, nowMs);
  }

  #neem(s: HaEntityState, nowMs: number): void {
    if (!this.#laatst.isRelevant(s.entity_id)) return;
    // Eerst een onmogelijke meting en dan weg, of andersom: dat is één uitval, met één klok.
    const sindsMs = this.#weg.get(s.entity_id)?.sindsMs ?? this.#raar.get(s.entity_id)?.sindsMs ?? nowMs;
    if (bruikbaar(s.state) || this.#laatst.state(s.entity_id) == null) {
      this.#weg.delete(s.entity_id);
      this.#beoordeel(s, sindsMs, nowMs);
      return;
    }
    this.#raar.delete(s.entity_id);
    this.#weg.set(s.entity_id, { sindsMs, echt: s });
  }

  /** Neemt een stand over, met de laatste goede temperatuur zolang de nieuwe niet kan (besluit 448). */
  #beoordeel(s: HaEntityState, sindsMs: number, nowMs: number): void {
    const id = s.entity_id;
    const opTijd = nowMs >= sindsMs && nowMs - sindsMs < VASTHOUDEN_MS;
    let over = s;
    let raar = false;
    let vast = false;
    for (const waar of this.#temperaturen.get(id) ?? []) {
      const c = getal(waar == null ? s.state : s.attributes[waar]);
      const vorige = this.#oud.has(id) ? null : waar == null ? this.#laatst.number(id) : this.#laatst.attrNumber(id, waar);
      if (c == null || geloofwaardig(c, vorige)) continue;
      // Blijft hij zo, dan was het een echte sprong; alleen wat nooit kan, blijft ongeloofd.
      if (!opTijd && !kanNiet(c)) continue;
      raar = true;
      vast ||= opTijd && vorige != null;
      over = met(over, waar, opTijd ? vorige : null);
    }
    if (raar) this.#raar.set(id, { sindsMs, echt: s, vast });
    else this.#raar.delete(id);
    this.#oud.delete(id);
    this.#laatst.apply(over);
  }

  /** De verbinding viel weg; wat we weten, is vanaf nu oud nieuws. */
  verbindingWeg(nowMs: number): void {
    this.#stilSindsMs ??= nowMs;
  }

  /** Alle standen, na (opnieuw) verbinden. Wat ontbreekt, telt als weggevallen sinds het laatste bericht. */
  neemAlles(states: readonly HaEntityState[], nowMs: number): void {
    this.#klok(nowMs);
    const sindsMs = this.#stilSindsMs ?? nowMs;
    this.#stilSindsMs = null;
    // Te lang niets gehoord: dan telt alleen wat Home Assistant nu zegt.
    if (nowMs < sindsMs || nowMs - sindsMs >= VASTHOUDEN_MS) {
      this.#weg.clear();
      this.#raar.clear();
      this.#laatst.replaceAll([]);
      this.#oud.clear();
      for (const s of states) this.#neem(s, nowMs);
      return;
    }
    const gezien = new Set<string>();
    for (const s of states) {
      gezien.add(s.entity_id);
      this.#neem(s, sindsMs);
    }
    for (const id of this.#laatst.ids()) {
      if (gezien.has(id) || this.#laatst.state(id) == null) continue;
      this.#weg.set(id, { sindsMs: this.#weg.get(id)?.sindsMs ?? sindsMs, echt: null });
    }
  }

  /** Laat los wat te lang weg is. Roep dit aan vóór elk besluit. */
  opTijd(nowMs: number): void {
    this.#klok(nowMs);
    for (const [id, weg] of [...this.#weg]) {
      // Een klok die terugspringt, maakt een meting niet jonger.
      if (nowMs >= weg.sindsMs && nowMs - weg.sindsMs < VASTHOUDEN_MS) continue;
      this.#weg.delete(id);
      if (weg.echt) this.#laatst.apply(weg.echt);
      else this.#laatst.vergeet(id);
    }
    for (const { echt, sindsMs, vast } of [...this.#raar.values()]) {
      if (vast && (nowMs < sindsMs || nowMs - sindsMs >= VASTHOUDEN_MS)) this.#beoordeel(echt, sindsMs, nowMs);
    }
  }

  /** Welke metingen nu vastgehouden worden, op volgorde. */
  get vast(): readonly string[] {
    return [...this.#weg.keys(), ...[...this.#raar].filter(([, r]) => r.vast).map(([id]) => id)].sort();
  }

  #bron(id: string): EntityStore {
    return this.#laatst.state(id) != null || this.#raar.has(id) ? this.#laatst : this.#echt;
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
