/**
 * Een eigen stroommeter bij een elektrische verwarming (besluit 449), zoals een
 * Shelly. De bewoner koppelt hem bij Klimaat › Meten en regeling; vanzelf gaat
 * het niet, want alleen hij weet of de meter verder niets meet.
 *
 * Voor de hoofdzekering moet de regeling vooraf weten wat een verwarming gaat
 * vragen, en dan meet de meter nog nul. Dat getal leert SunArc hier: per keer
 * dat hij aan was het hoogste dat bleef staan, en daarvan het hoogste van de
 * laatste tien keer. Tot er drie keren zijn, geldt wat de bewoner invulde.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import type { SiteConfig } from '../core/model.js';
import type { AircoView } from './airco-leer.js';
import { findPowers } from './aansluiting.js';
import type { HouseRegisters } from './house-types.js';
import type { Layout } from './layout.js';

export const STROOMMETERS_FILE = 'stroommeters.json';
/** Vanaf zoveel watt staat een verwarming aan; daaronder is het een lampje of een relais. */
export const AAN_W = 50;
/** Korter aan zegt niets over wat hij vraagt. */
const KORT_MS = 60_000;
/** Na een langer gat weten we niet wat er tussendoor gebeurde. */
const GAT_MS = 5 * 60_000;
const BEWAAR = 10;
const KEREN_MIN = 3;
/** Meer keuzes per kamer helpen niet. */
const HOOGUIT = 4;

export interface GeleerdVermogen {
  /** In W, afgerond op tientallen. */
  readonly w: number;
  readonly keren: number;
}

interface Beurt {
  readonly vanMs: number;
  laatstMs: number;
  vorige: number;
  hoogst: number;
}

/** Leert per gekoppelde meter wat er gevraagd wordt als hij aan is. */
export class StroommeterLeer {
  readonly #map: string | null;
  #keren = new Map<string, number[]>();
  readonly #nu = new Map<string, Beurt>();

  constructor(map: string | null) {
    this.#map = map;
  }

  async laad(): Promise<void> {
    if (this.#map == null) return;
    try {
      const x = JSON.parse(await readFile(join(this.#map, STROOMMETERS_FILE), 'utf-8')) as { keren?: Record<string, unknown> };
      this.#keren = new Map(Object.entries(x.keren ?? {}).flatMap(([id, l]) => (Array.isArray(l) ? [[id, l.filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0).slice(-BEWAAR)] as const] : [])));
    } catch {
      // Nog niets geleerd, of niet te lezen: dan begint het opnieuw.
    }
  }

  geleerd(id: string): GeleerdVermogen | null {
    const l = this.#keren.get(id) ?? [];
    return l.length < KEREN_MIN ? null : { w: Math.round(Math.max(...l) / 10) * 10, keren: l.length };
  }

  /**
   * De gekoppelde meters met wat ze nu zeggen; null is geen meting. Wat niet
   * meer gekoppeld is, wordt vergeten: de meter kan straks ergens anders zitten.
   * Geeft terug of een geleerd getal veranderde.
   */
  async neem(meters: ReadonlyMap<string, number | null>, nowMs: number): Promise<boolean> {
    let bewaren = false;
    let anders = false;
    for (const id of [...this.#keren.keys(), ...this.#nu.keys()]) {
      if (meters.has(id)) continue;
      this.#nu.delete(id);
      if (this.#keren.delete(id)) bewaren = anders = true;
    }
    for (const [id, w] of meters) {
      const b = this.#nu.get(id);
      // Even geen meting: de keer loopt door, of vervalt als het te lang duurt.
      if (w == null) continue;
      if (b && nowMs - b.laatstMs > GAT_MS) this.#nu.delete(id);
      const loopt = this.#nu.get(id);
      if (w >= AAN_W) {
        if (!loopt) {
          this.#nu.set(id, { vanMs: nowMs, laatstMs: nowMs, vorige: w, hoogst: 0 });
          continue;
        }
        // Alleen wat twee metingen lang bleef: het stootje bij het aangaan telt niet.
        loopt.hoogst = Math.max(loopt.hoogst, Math.min(loopt.vorige, w));
        loopt.vorige = w;
        loopt.laatstMs = nowMs;
        continue;
      }
      if (!loopt) continue;
      this.#nu.delete(id);
      if (loopt.laatstMs - loopt.vanMs < KORT_MS || loopt.hoogst < AAN_W) continue;
      const eerst = this.geleerd(id)?.w;
      this.#keren.set(id, [...(this.#keren.get(id) ?? []), Math.round(loopt.hoogst)].slice(-BEWAAR));
      bewaren = true;
      if (this.geleerd(id)?.w !== eerst) anders = true;
    }
    if (bewaren && this.#map != null) await bewaarVeilig(join(this.#map, STROOMMETERS_FILE), JSON.stringify({ versie: 1, keren: Object.fromEntries(this.#keren) }));
    return anders;
  }
}

/** Wat een meter nu zegt, in W; null als hij niets zegt. */
export function wattVan(s: HaEntityState | undefined): number | null {
  if (!s || s.state.trim() === '') return null;
  const n = Number(s.state);
  if (!Number.isFinite(n)) return null;
  return String(s.attributes['unit_of_measurement'] ?? 'W').toLowerCase() === 'kw' ? n * 1000 : n;
}

/** De gekoppelde meters uit de indeling, met wat ze nu zeggen. */
export function gekoppeldeMeters(layout: Pick<Layout, 'kamers'> | null, state: (id: string) => HaEntityState | undefined): Map<string, number | null> {
  return new Map((layout?.kamers ?? []).flatMap((k) => (k.bronnen ?? []).flatMap((b) => (b.meter ? [[b.meter, wattVan(state(b.meter))] as const] : []))));
}

export interface GevondenMeter {
  readonly id: string;
  readonly naam: string;
}

export interface GekoppeldeMeter {
  readonly naam: string;
  /** Wat hij nu zegt, in W; null als hij niets zegt. */
  readonly nuW: number | null;
  readonly aan: boolean;
  readonly geleerd: GeleerdVermogen | null;
}

export interface StroommetersView {
  /** Per kamer de meters die de bewoner kan koppelen. */
  readonly kamers: Readonly<Record<string, readonly GevondenMeter[]>>;
  readonly gekoppeld: Readonly<Record<string, GekoppeldeMeter>>;
  /** De airco's van de regeling (besluit 454). */
  readonly aircos?: readonly AircoView[];
}

const kaal = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Welke stroommeters er in een kamer hangen, of zo heten: een meter in de
 * meterkast heet vaak naar wat hij meet. Wat al ergens anders bij hoort, zoals
 * het net, de panelen, een airco of een laadpaal, staat er niet bij.
 */
export function stroommetersView(i: {
  readonly config: SiteConfig;
  readonly layout: Layout | null;
  readonly registers: Pick<HouseRegisters, 'entities' | 'devices'> | null;
  readonly states: ReadonlyMap<string, HaEntityState>;
  readonly leer: Pick<StroommeterLeer, 'geleerd'>;
  /** Meters die SunArc al ergens anders voor gebruikt, buiten de configuratie om. */
  readonly bezet?: ReadonlySet<string>;
}): StroommetersView {
  const { config, layout, registers, states } = i;
  const entiteit = new Map((registers?.entities ?? []).map((e) => [e.entity_id, e]));
  const toestel = new Map((registers?.devices ?? []).map((d) => [d.id, d]));
  const vanToestel = new Map<string, string[]>();
  for (const e of registers?.entities ?? []) if (e.device_id) vanToestel.set(e.device_id, [...(vanToestel.get(e.device_id) ?? []), e.entity_id]);
  const inConfig = new Set(JSON.stringify(config).match(/sensor\.[a-z0-9_]+/g) ?? []);
  const gekoppeld = gekoppeldeMeters(layout, (id) => states.get(id));
  const vermogens = findPowers(states.values(), (id) => entiteit.get(id)?.platform ?? undefined).filter((v) => states.get(v.id)?.attributes['device_class'] === 'power');
  const naamVan = (id: string): string => {
    const dev = entiteit.get(id)?.device_id;
    const d = dev ? toestel.get(dev) : undefined;
    const eigen = String(states.get(id)?.attributes['friendly_name'] ?? '').trim();
    const naam = (d?.name_by_user ?? d?.name ?? '').trim();
    // Een meter met meer kanalen: dan zegt alleen de naam van het kanaal welke het is.
    const alleen = dev ? vermogens.filter((v) => entiteit.get(v.id)?.device_id === dev).length <= 1 : false;
    return (alleen && naam) || eigen || naam || id;
  };
  const vrij = vermogens.filter((v) => {
    const e = entiteit.get(v.id);
    if (v.rol || e?.disabled_by || e?.hidden_by || inConfig.has(v.id) || gekoppeld.has(v.id) || i.bezet?.has(v.id)) return false;
    // Een meter in een airco, lamp of tv meet dat apparaat zelf.
    return !(e?.device_id ? vanToestel.get(e.device_id) ?? [] : []).some((x) => /^(climate|light|media_player|vacuum|water_heater|fan|humidifier|camera)\./.test(x));
  });
  const kamers: Record<string, GevondenMeter[]> = {};
  for (const k of layout?.kamers ?? []) {
    if (!(k.bronnen ?? []).some((b) => b.aan !== 'hand')) continue;
    const naam = kaal(k.naam);
    const hier = vrij.filter((v) => {
      const e = entiteit.get(v.id);
      const samen = e?.device_id ? vanToestel.get(e.device_id) ?? [v.id] : [v.id];
      const gezet = samen.map((x) => layout?.apparaten[x]?.kamer).find((x) => x != null);
      const gebied = e?.area_id ?? (e?.device_id ? toestel.get(e.device_id)?.area_id : null) ?? null;
      if (gezet != null ? gezet === k.id : gebied != null && gebied === k.haGebied) return true;
      return naam.length >= 3 && ` ${kaal(`${naamVan(v.id)} ${v.naam}`)} `.includes(` ${naam} `);
    });
    if (hier.length) kamers[k.id] = hier.slice(0, HOOGUIT).map((v) => ({ id: v.id, naam: naamVan(v.id) }));
  }
  return {
    kamers,
    gekoppeld: Object.fromEntries([...gekoppeld].map(([id, w]) => [id, { naam: naamVan(id), nuW: w == null ? null : Math.max(0, Math.round(w)), aan: (w ?? 0) >= AAN_W, geleerd: i.leer.geleerd(id) }])),
  };
}
