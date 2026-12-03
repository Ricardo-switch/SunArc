/**
 * De pagina Aansluiting (ronde Energie, schets Wand-Energie-Ronde #aansluiting):
 * je drukste momenten op de aansluiting. Per dag de hoogste stroom op de
 * drukste fase over de laatste 30 dagen, per maand over het laatste jaar, en de
 * hoogste ooit. Alleen lezen, uit de statistiek van Home Assistant van de
 * meters per fase (dezelfde als de fasekaart en de arbiter).
 *
 * - Per uur het hoogste geeft de dag en het uur van de piek; per maand het
 *   hoogste geeft het jaar. Home Assistant bewaart die statistiek voor altijd.
 * - Een meter van het vermogen per fase telt als W / 230.
 * - Opgevallen: het blok van twee uur waarin de piek van de dag het vaakst
 *   valt, als dat minstens een op de drie dagen is.
 * - Boven de drempel (80% van de zekering, zoals 20 A bij 25 A): hoeveel dagen,
 *   en hoeveel in dezelfde dagen een jaar eerder als die er zijn.
 */

import { dagIn, opmaak } from '../core/opmaak.js';

/** Eén vak uit de statistiek: het begin en het hoogste. */
export interface PiekVak {
  readonly startMs: number;
  readonly max: number;
}

export interface PiekFase {
  readonly id: string;
  readonly maxA: number;
  /** De meter meet het vermogen: de stroom is W / 230. */
  readonly watt?: boolean;
}

export interface PiekenInvoer {
  readonly fasen: readonly PiekFase[];
  readonly margeA: number;
  /** Per fase het hoogste per uur, de laatste 30 dagen. */
  readonly uren: ReadonlyMap<string, readonly PiekVak[]>;
  /** Per fase het hoogste per dag, dezelfde 30 dagen een jaar eerder. */
  readonly vorigJaar: ReadonlyMap<string, readonly PiekVak[]>;
  /** Per fase het hoogste per maand, zo ver terug als Home Assistant het heeft. */
  readonly maanden: ReadonlyMap<string, readonly PiekVak[]>;
  readonly timeZone: string;
  readonly nuMs: number;
}

export interface PiekDag {
  /** De dag als JJJJ-MM-DD in de tijdzone van het huis. */
  readonly dag: string;
  /** Het hoogste op de drukste fase, of null zonder meting. */
  readonly a: number | null;
  readonly fase: string | null;
  /** Het begin van het uur van de piek. */
  readonly ms: number | null;
  /** Dat uur (0-23) in de tijdzone van het huis. */
  readonly uur: number | null;
}

export type PiekenView =
  | { readonly meters: false }
  | {
      readonly meters: true;
      readonly zekeringA: number;
      /** Waar SunArc onder blijft: de zekering min de marge. */
      readonly grensA: number;
      readonly fasen: readonly string[];
      /** De laatste 30 dagen, de oudste eerst. */
      readonly dagen: readonly PiekDag[];
      /** Het laatste jaar per maand, de oudste eerst; `maand` als JJJJ-MM. */
      readonly maanden: readonly { readonly maand: string; readonly a: number; readonly fase: string }[];
      /** Het hoogste van de 30 dagen. */
      readonly hoogst: { readonly dag: string; readonly a: number; readonly fase: string; readonly ms: number; readonly uur: number } | null;
      /** Dagen boven de drempel; `vorigJaar` null als die dagen er een jaar eerder niet zijn. */
      readonly boven: { readonly drempelA: number; readonly dagen: number; readonly van: number; readonly vorigJaar: number | null };
      /** Per fase het gemiddelde van het hoogste per dag. */
      readonly perFase: readonly { readonly id: string; readonly a: number | null }[];
      /** Het blok van twee uur waarin de piek het vaakst valt, en op welke fase; null als het niet opvalt. */
      readonly drukst: { readonly vanUur: number; readonly totUur: number; readonly dagen: number; readonly van: number; readonly fase: string } | null;
      /** De hoogste maand ooit. */
      readonly ooit: { readonly a: number; readonly fase: string; readonly maand: string } | null;
    };

export const DAGEN = 30;
const DREMPEL = 0.8;

const r1 = (n: number) => Math.round(n * 10) / 10;

function stroom(f: PiekFase, v: PiekVak): number {
  const a = Math.abs(v.max);
  return f.watt ? a / 230 : a;
}

/** Het uur van de dag (0-23) in de tijdzone van het huis. */
function uurIn(ms: number, timeZone: string): number {
  const h = Number(opmaak('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(ms));
  return Number.isFinite(h) ? h % 24 : 0;
}

/** De maand als JJJJ-MM in de tijdzone van het huis. */
const maandIn = (ms: number, timeZone: string) => dagIn(ms, timeZone).slice(0, 7);

export function piekenView(i: PiekenInvoer): PiekenView {
  if (!i.fasen.length) return { meters: false };
  const zekeringA = Math.max(...i.fasen.map((f) => f.maxA));
  const grensA = zekeringA - i.margeA;
  const drempelA = Math.round(DREMPEL * zekeringA);

  // De laatste 30 dagen, ook die zonder meting.
  const dagen: string[] = [];
  for (let k = DAGEN - 1; k >= 0; k--) dagen.push(dagIn(i.nuMs - k * 86_400_000, i.timeZone));
  const perDag = new Map<string, { a: number; fase: string; ms: number }>();
  const perFaseDag = new Map<string, Map<string, number>>();
  for (const f of i.fasen) {
    const fd = new Map<string, number>();
    perFaseDag.set(f.id, fd);
    for (const v of i.uren.get(f.id) ?? []) {
      const dag = dagIn(v.startMs, i.timeZone);
      const a = stroom(f, v);
      fd.set(dag, Math.max(fd.get(dag) ?? 0, a));
      const was = perDag.get(dag);
      if (!was || a > was.a) perDag.set(dag, { a, fase: f.id, ms: v.startMs });
    }
  }
  const lijst: PiekDag[] = dagen.map((dag) => {
    const p = perDag.get(dag);
    return p ? { dag, a: r1(p.a), fase: p.fase, ms: p.ms, uur: uurIn(p.ms, i.timeZone) } : { dag, a: null, fase: null, ms: null, uur: null };
  });
  const gemeten = lijst.filter((d): d is PiekDag & { a: number; fase: string; ms: number; uur: number } => d.a != null);

  const hoogst = gemeten.length ? gemeten.reduce((x, y) => (y.a > x.a ? y : x)) : null;

  // Een jaar eerder: dezelfde dagen, per dag het hoogste over de fasen.
  const jaarDagen = new Map<string, number>();
  for (const f of i.fasen) for (const v of i.vorigJaar.get(f.id) ?? []) {
    const dag = dagIn(v.startMs, i.timeZone);
    jaarDagen.set(dag, Math.max(jaarDagen.get(dag) ?? 0, stroom(f, v)));
  }
  const boven = {
    drempelA,
    dagen: gemeten.filter((d) => d.a >= drempelA).length,
    van: gemeten.length,
    vorigJaar: jaarDagen.size >= DAGEN / 2 ? [...jaarDagen.values()].filter((a) => a >= drempelA).length : null,
  };

  const perFase = i.fasen.map((f) => {
    const w = [...(perFaseDag.get(f.id)?.entries() ?? [])].filter(([d]) => dagen.includes(d)).map(([, a]) => a);
    return { id: f.id, a: w.length ? r1(w.reduce((s, a) => s + a, 0) / w.length) : null };
  });

  // Het blok van twee uur met de meeste pieken: elk uur telt in het blok dat ervoor en dat erop begint.
  let drukst: { vanUur: number; totUur: number; dagen: number; van: number; fase: string } | null = null;
  if (gemeten.length >= 7) {
    const uren = gemeten.map((d) => d.uur);
    for (let van = 0; van < 24; van++) {
      const n = uren.filter((u) => u === van || u === (van + 1) % 24).length;
      if (!drukst || n > drukst.dagen) {
        const fasen = gemeten.filter((_, k) => uren[k] === van || uren[k] === (van + 1) % 24).map((d) => d.fase);
        const fase = [...new Set(fasen)].sort((a, b) => fasen.filter((x) => x === b).length - fasen.filter((x) => x === a).length)[0]!;
        drukst = { vanUur: van, totUur: (van + 2) % 24, dagen: n, van: gemeten.length, fase };
      }
    }
    if (drukst && drukst.dagen * 3 < gemeten.length) drukst = null;
  }

  // Per maand: het hoogste over de fasen.
  const perMaand = new Map<string, { a: number; fase: string }>();
  for (const f of i.fasen) for (const v of i.maanden.get(f.id) ?? []) {
    const maand = maandIn(v.startMs + 12 * 3_600_000, i.timeZone);
    const a = stroom(f, v);
    const was = perMaand.get(maand);
    if (!was || a > was.a) perMaand.set(maand, { a, fase: f.id });
  }
  const alle = [...perMaand.entries()].sort(([a], [b]) => a.localeCompare(b));
  const dezeMaand = maandIn(i.nuMs, i.timeZone);
  const maanden = alle.filter(([m]) => m <= dezeMaand).slice(-12).map(([maand, x]) => ({ maand, a: r1(x.a), fase: x.fase }));
  const top = alle.length ? alle.reduce((x, y) => (y[1].a > x[1].a ? y : x)) : null;
  const ooit = top ? { a: r1(top[1].a), fase: top[1].fase, maand: top[0] } : null;

  return { meters: true, zekeringA, grensA, fasen: i.fasen.map((f) => f.id), dagen: lijst, maanden, hoogst, boven, perFase, drukst, ooit };
}

/** Uit een antwoord van `recorder/statistics_during_period` met `types: ['max']`: per id de vakken. */
export function piekVakken(antwoord: unknown): Map<string, PiekVak[]> {
  const uit = new Map<string, PiekVak[]>();
  if (typeof antwoord !== 'object' || antwoord == null) return uit;
  for (const [id, rij] of Object.entries(antwoord as Record<string, unknown>)) {
    if (!Array.isArray(rij)) continue;
    const vakken: PiekVak[] = [];
    for (const x of rij as Record<string, unknown>[]) {
      const s = x?.['start'];
      const startMs = typeof s === 'number' ? s : typeof s === 'string' ? Date.parse(s) : NaN;
      const max = x?.['max'];
      if (Number.isFinite(startMs) && typeof max === 'number' && Number.isFinite(max)) vakken.push({ startMs, max });
    }
    uit.set(id, vakken);
  }
  return uit;
}
