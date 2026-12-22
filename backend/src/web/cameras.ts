/*
 * De kaart Camera's (besluit 201): de camera's die het huis
 * toont, elk met zijn beeld en een regel erbij. Bij de deurbel wanneer er het
 * laatst werd aangebeld; bij elke camera wat hij nu ziet (beweging, of wat hij
 * herkent: een persoon, een voertuig, een dier) of wanneer hij het laatst
 * iets zag. Alleen lezen.
 */
import { bellenVan } from './deurbel.js';
import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { BewegingSoort, Functies, FunctiesGevonden } from './functies.js';

export interface CameraNu {
  /** Het beeld dat de app toont. */
  readonly id: string;
  readonly naam: string;
  /** De andere beelden van dezelfde camera, als het eerste niets geeft. */
  readonly reserve: readonly string[];
  /** Of dit de camera van de deurbel is. */
  readonly deurbel: boolean;
  /** Wanneer er het laatst werd aangebeld; alleen bij de deurbel. */
  readonly aangebeldMs: number | null;
  /** Of de camera melders heeft; zonder zegt de kaart niets over beweging. */
  readonly melders: boolean;
  /** Wat hij nu ziet, het meest bijzondere eerst; null als er niets beweegt. */
  readonly nu: BewegingSoort | null;
  /** Sinds wanneer er nu beweging is. */
  readonly sindsMs: number | null;
  /** Wanneer hij het laatst iets zag, en wat. */
  readonly laatsteMs: number | null;
  readonly laatsteSoort: BewegingSoort | null;
}

/** Per camera van een deurbel wanneer er het laatst werd aangebeld. */
export type Aangebeld = ReadonlyMap<string, number | null>;

/** Wat het zwaarst telt als er meer tegelijk is: een persoon gaat voor een dier, voor een voertuig, voor beweging. */
const GEWICHT: Readonly<Record<BewegingSoort, number>> = { persoon: 3, dier: 2, voertuig: 1, beweging: 0 };
/** Binnen zoveel tijd telt het als hetzelfde moment: dan wint wat de camera herkende. */
const ZELFDE_MS = 60_000;

/**
 * Wat er nu op elke camera te zien is. `laatsteAan`: per melder wanneer hij het
 * laatst aanging, uit de historie en wat de dienst sindsdien zag.
 */
export function camerasNu(
  f: Functies,
  g: FunctiesGevonden | null,
  states: ReadonlyMap<string, HaEntityState>,
  laatsteAan: ReadonlyMap<string, number>,
  aangebeld: Aangebeld,
): CameraNu[] {
  const ids = [...(f.cameras.aan ? f.cameras.lijst : [])];
  const bellen = new Set(bellenVan(f).map((b) => b.camera));
  ids.unshift(...[...bellen].filter((id) => !ids.includes(id)));
  return ids.map((id) => cameraStand(id, g, bellen, states, laatsteAan, aangebeld));
}

/** Wat één camera nu ziet, of wanneer het laatst. */
function cameraStand(
  id: string,
  g: FunctiesGevonden | null,
  bellen: ReadonlySet<string>,
  states: ReadonlyMap<string, HaEntityState>,
  laatsteAan: ReadonlyMap<string, number>,
  aangebeld: Aangebeld,
): CameraNu {
  {
    const groep = g?.cameras.find((c) => c.beelden.some((b) => b.id === id));
    const melders = groep?.melders ?? [];
    const aan = melders.filter((m) => states.get(m.id)?.state === 'on');
    const nu = aan.length ? aan.reduce((a, b) => (GEWICHT[b.soort] > GEWICHT[a.soort] ? b : a)) : null;
    const sinds = aan.map((m) => Date.parse(states.get(m.id)!.last_changed)).filter(Number.isFinite);
    const keren = melders.map((m) => ({ soort: m.soort, ms: laatsteAan.get(m.id) ?? null })).filter((x): x is { soort: BewegingSoort; ms: number } => x.ms != null);
    const laatste = keren.length ? Math.max(...keren.map((x) => x.ms)) : null;
    const soort = laatste == null ? null : keren.filter((x) => laatste - x.ms < ZELFDE_MS).reduce((a, b) => (GEWICHT[b.soort] > GEWICHT[a.soort] ? b : a)).soort;
    return {
      id,
      naam: groep?.naam ?? String(states.get(id)?.attributes['friendly_name'] ?? id),
      reserve: (groep?.beelden ?? []).filter((b) => b.id !== id).sort((a, b) => Number(b.voorkeur) - Number(a.voorkeur)).map((b) => b.id),
      deurbel: bellen.has(id),
      aangebeldMs: bellen.has(id) ? (aangebeld.get(id) ?? null) : null,
      melders: melders.length > 0,
      nu: nu?.soort ?? null,
      sindsMs: sinds.length ? Math.min(...sinds) : null,
      laatsteMs: laatste,
      laatsteSoort: soort,
    };
  }
}

/**
 * Een camera bij Apparaten (schets Wand-Apparaten-Cameras):
 * alle camera's uit Home Assistant, niet alleen die op Thuis. Met alle beelden
 * (om de schijnwerper en de melders erbij te vinden), of hij op Thuis staat,
 * en hoe vaak hij vandaag iets zag en er is aangebeld.
 */
export interface CameraApparaat extends CameraNu {
  readonly beelden: readonly string[];
  readonly opThuis: boolean;
  readonly vandaag: { readonly beweging: number | null; readonly aangebeld: number | null };
}

/**
 * Alle camera's, elk met het beeld dat Thuis toont of anders zijn beste beeld.
 * `keren`: per melder de momenten dat hij aanging (uit de historie en wat de
 * dienst sindsdien zag); `belKeren` per camera de momenten van aanbellen; `vanafMs` het
 * begin van vandaag.
 */
export function alleCamerasNu(
  f: Functies,
  g: FunctiesGevonden | null,
  states: ReadonlyMap<string, HaEntityState>,
  laatsteAan: ReadonlyMap<string, number>,
  aangebeld: Aangebeld,
  keren: ReadonlyMap<string, readonly number[]>,
  belKeren: ReadonlyMap<string, readonly number[]>,
  vanafMs: number,
): CameraApparaat[] {
  const getoond = new Set(f.cameras.aan ? f.cameras.lijst : []);
  const bellen = new Set(bellenVan(f).map((b) => b.camera));
  return (g?.cameras ?? []).map((c) => {
    const beelden = c.beelden.map((b) => b.id);
    const id = beelden.find((b) => getoond.has(b) || bellen.has(b)) ?? [...c.beelden].sort((a, b) => Number(b.voorkeur) - Number(a.voorkeur))[0]?.id ?? beelden[0] ?? '';
    const stand = cameraStand(id, g, bellen, states, laatsteAan, aangebeld);
    const momenten = (c.melders ?? []).flatMap((m) => keren.get(m.id) ?? []);
    return {
      ...stand,
      beelden,
      opThuis: beelden.some((b) => getoond.has(b) || bellen.has(b)),
      vandaag: {
        beweging: c.melders?.length ? telKeren(momenten, vanafMs) : null,
        aangebeld: bellen.has(id) ? (belKeren.get(id) ?? []).filter((ms) => ms >= vanafMs).length : null,
      },
    };
  });
}

/**
 * Hoe vaak iets gebeurde sinds `vanafMs`: momenten binnen een minuut van
 * elkaar tellen als één keer, want een camera meldt een persoon en beweging
 * vaak tegelijk.
 */
export function telKeren(momenten: readonly number[], vanafMs: number): number {
  const op = momenten.filter((ms) => ms >= vanafMs).sort((a, b) => a - b);
  let n = 0;
  let vorige = -Infinity;
  for (const ms of op) {
    if (ms - vorige >= ZELFDE_MS) n += 1;
    vorige = ms;
  }
  return n;
}

/** De melders van alle camera's, en die van de deurbel: om vandaag te tellen bij Apparaten. */
export function alleCameraMelders(f: Functies, g: FunctiesGevonden | null): string[] {
  return [...new Set([...(g?.cameras ?? []).flatMap((c) => (c.melders ?? []).map((m) => m.id)), ...bellenVan(f).map((b) => b.melder)])];
}

/**
 * Wanneer elke melder aanging, uit `history/history_during_period` met
 * `minimal_response`. Een gebeurtenis (`event.…`, zoals aanbellen bij Ring en
 * Nest) heeft het moment als stand; de eerste regel is de stand van vóór het
 * begin en telt dan niet.
 */
export function aanKerenHistorie(antwoord: unknown): Map<string, number[]> {
  const uit = new Map<string, number[]>();
  if (typeof antwoord !== 'object' || antwoord == null) return uit;
  for (const [id, rij] of Object.entries(antwoord as Record<string, unknown>)) {
    if (!Array.isArray(rij)) continue;
    const keren: number[] = [];
    (rij as Record<string, unknown>[]).forEach((x, i) => {
      const t = typeof x?.['lc'] === 'number' ? x['lc'] : typeof x?.['lu'] === 'number' ? x['lu'] : null;
      if (id.startsWith('event.')) {
        const ms = typeof x?.['s'] === 'string' ? Date.parse(x['s']) : NaN;
        if (i > 0 && Number.isFinite(ms)) keren.push(ms);
      } else if (x?.['s'] === 'on' && t != null) keren.push(t * 1000);
    });
    uit.set(id, keren);
  }
  return uit;
}

/** Alle melders van de camera's die het huis toont, om hun historie op te halen en bij te houden. */
export function cameraMelders(f: Functies, g: FunctiesGevonden | null): string[] {
  const ids = new Set([...(f.cameras.aan ? f.cameras.lijst : []), ...bellenVan(f).map((b) => b.camera)]);
  return (g?.cameras ?? []).filter((c) => c.beelden.some((b) => ids.has(b.id))).flatMap((c) => (c.melders ?? []).map((m) => m.id));
}

/**
 * Wanneer elke melder het laatst aanging, uit `history/history_during_period`
 * met `minimal_response`: per entiteit een lijst met `s` (de stand) en `lc` of
 * `lu` (het moment, in seconden).
 */
export function laatsteAanUitHistorie(antwoord: unknown): Map<string, number> {
  const uit = new Map<string, number>();
  if (typeof antwoord !== 'object' || antwoord == null) return uit;
  for (const [id, rij] of Object.entries(antwoord as Record<string, unknown>)) {
    if (!Array.isArray(rij)) continue;
    for (const x of rij as Record<string, unknown>[]) {
      if (x?.['s'] !== 'on') continue;
      const t = typeof x['lc'] === 'number' ? x['lc'] : typeof x['lu'] === 'number' ? x['lu'] : null;
      if (t != null && t * 1000 > (uit.get(id) ?? 0)) uit.set(id, t * 1000);
    }
  }
  return uit;
}
