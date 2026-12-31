/**
 * Hoeveel stroom een elektrische verwarming vraagt, gezien door de slimme
 * meter (besluit 447). De meeste hebben geen eigen meter. Maar gaat er een aan,
 * dan springt het verbruik van het huis omhoog, en dat staat in het logboek.
 *
 * Per keer dat een thermostaat begint te verwarmen: het verbruik (het net plus
 * de panelen) in de minuut ervoor tegen dat van een kwart minuut tot een minuut
 * erna. Alleen als het huis voor en na rustig was en er verder niets aan- of
 * uitging. Een thermostaat die aangaat in een warme kamer vraagt niets: zulke
 * keren tellen niet mee. Pas als genoeg keren hetzelfde zeggen, is er een getal.
 *
 * Het blijft een vergelijking voor de bewoner naast wat hij zelf invult; de
 * regeling rekent er niet mee. Vangt een thuisbatterij de sprong op, dan ziet
 * het net niets en komt er geen getal.
 */

/** Zo lang voor en na het aangaan telt mee. */
const VENSTER = 60_000;
/** Zo lang na het aangaan telt nog niet: de meter en de thermostaat lopen niet gelijk. */
const INLOOP = 15_000;
/** Meer dan dit op en neer in een minuut, in W: dan deed het huis nog iets anders. */
const RUSTIG_W = 80;
/** Een kleinere sprong is geen verwarming die iets vraagt, in W. */
const SPRONG_MIN_W = 100;
/** De laatste zoveel sprongen tellen: wordt een kachel vervangen, dan volgt het getal. */
const BEWAAR = 30;
/** Zoveel keren moeten hetzelfde zeggen, en minstens dit deel van alle keren. */
const KEREN_MIN = 3;
const DEEL_MIN = 0.6;
/** Hetzelfde is binnen dit deel van het midden. */
const GELIJK = 0.15;

export interface GemetenVermogen {
  /** In W, afgerond op tientallen. */
  readonly w: number;
  /** Zo vaak gezien. */
  readonly keren: number;
}

export interface SprongMoment {
  readonly tMs: number;
  readonly budget: { readonly gridPowerW: number };
  readonly solarW: number | null;
  readonly observed: Readonly<Record<string, string>>;
  readonly observedAction?: Readonly<Record<string, string>>;
}

interface Punt {
  readonly t: number;
  readonly w: number;
  readonly obs: Readonly<Record<string, string>>;
}

const stand = (x: string | undefined): string => (x ?? '').split('@')[0]!;
const midden = (a: readonly number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1]!;
const rustig = (a: readonly Punt[]): boolean => a.length >= 2 && Math.max(...a.map((p) => p.w)) - Math.min(...a.map((p) => p.w)) <= RUSTIG_W;

/** Verwarmt hij? Wat hij zelf zegt gaat voor; staat hij uit, dan nooit. */
function verwarmt(obs: string | undefined, zegt: string | undefined): boolean {
  const s = stand(obs);
  if (s === '' || s === 'off' || s === 'onbekend') return false;
  if (zegt != null) return zegt === 'heating' || zegt === 'preheating';
  return s === 'heat' || s === 'heat_cool' || s === 'auto';
}

/** Verzamelt de sprongen uit momenten in tijdsvolgorde; onthoudt nooit meer dan een minuut aan momenten. */
export class Sprongen {
  /** Wat zelf geen stroom van belang vraagt, zoals de thermostaat van een ketel: dat mag tegelijk aangaan. */
  readonly #zonderStroom: ReadonlySet<string>;
  readonly #sprongen = new Map<string, number[]>();
  readonly #aan = new Map<string, boolean>();
  #voor: Punt[] = [];
  #wacht: { readonly id: string; readonly t: number; readonly voor: readonly Punt[]; readonly na: Punt[] }[] = [];

  constructor(zonderStroom: Iterable<string> = []) {
    this.#zonderStroom = new Set(zonderStroom);
  }

  voeg(m: SprongMoment): void {
    // Zonder meting staat er 0 in het logboek.
    if (!Number.isFinite(m.budget.gridPowerW) || m.budget.gridPowerW === 0) return;
    const nu: Punt = { t: m.tMs, w: m.budget.gridPowerW + (m.solarW ?? 0), obs: m.observed };
    this.#wacht = this.#wacht.filter((x) => {
      if (nu.t - x.t <= VENSTER) {
        if (nu.t - x.t >= INLOOP) x.na.push(nu);
        return true;
      }
      this.#klaar(x);
      return false;
    });
    this.#voor = this.#voor.filter((p) => nu.t - p.t <= VENSTER);
    for (const id in m.observed) {
      const aan = verwarmt(m.observed[id], m.observedAction?.[id]);
      if (aan && this.#aan.get(id) === false) this.#wacht.push({ id, t: nu.t, voor: [...this.#voor], na: [] });
      this.#aan.set(id, aan);
    }
    this.#voor.push(nu);
  }

  #klaar(x: { readonly id: string; readonly voor: readonly Punt[]; readonly na: readonly Punt[] }): void {
    // Het moment vlak ervoor telt niet: de meter kan de sprong al zien voordat de thermostaat hem meldt.
    const voor = x.voor.slice(0, -1);
    if (!rustig(voor) || !rustig(x.na)) return;
    const eerst = voor[0]!.obs;
    const laatst = x.na.at(-1)!.obs;
    for (const id of new Set([...Object.keys(eerst), ...Object.keys(laatst)])) {
      if (id !== x.id && !this.#zonderStroom.has(id) && stand(eerst[id]) !== stand(laatst[id])) return;
    }
    const sprong = midden(x.na.map((p) => p.w)) - midden(voor.map((p) => p.w));
    if (sprong < SPRONG_MIN_W) return;
    const lijst = this.#sprongen.get(x.id) ?? this.#sprongen.set(x.id, []).get(x.id)!;
    lijst.push(sprong);
    if (lijst.length > BEWAAR) lijst.shift();
  }

  /** Per apparaat wat het vraagt, alleen waar genoeg keren hetzelfde zeggen. */
  uit(): Record<string, GemetenVermogen> {
    const uit: Record<string, GemetenVermogen> = {};
    for (const [id, lijst] of this.#sprongen) {
      const m = midden(lijst);
      const gelijk = lijst.filter((w) => Math.abs(w - m) <= m * GELIJK);
      if (gelijk.length < KEREN_MIN || gelijk.length < lijst.length * DEEL_MIN) continue;
      uit[id] = { w: Math.round(midden(gelijk) / 10) * 10, keren: gelijk.length };
    }
    return uit;
  }
}
