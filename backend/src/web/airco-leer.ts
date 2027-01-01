/**
 * Wat een airco vraagt en hoeveel hij ernaast meet (besluit 454).
 *
 * Een airco heeft geen vast vermogen. Voor de hoofdzekering telt wat hij
 * hoogstens vraagt: dat staat op het typeplaatje, en de bewoner vult het in.
 * Of er genoeg zon over is, hangt af van wat hij meestal vraagt. Dat leert
 * SunArc hier, uit een stroommeter of uit een teller in kWh.
 *
 * Ook meet een airco hoog aan de wand, en vaak warmer dan het in de kamer is.
 * Hoeveel dat scheelt terwijl hij verwarmt, leert SunArc hier ook; de regeling
 * zet hem dan zoveel hoger (core/hoger.ts).
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import type { Actuator, SiteConfig } from '../core/model.js';
import type { HouseRegisters } from './house-types.js';
import type { Layout } from './layout.js';
import { AAN_W, wattVan } from './stroommeters.js';

export const AIRCOS_FILE = 'aircos.json';

/** Wat de bewoner zelf koos voor een airco: het hoogste vermogen, en hoeveel hoger bij verwarmen. */
export interface AircoKeuze {
  readonly maxW?: number;
  readonly bijC?: number;
}
export const MAX_W = [200, 10_000] as const;
/** Zoveel hoger mag een airco hooguit staan, geleerd of zelf gekozen. */
export const BIJ_MAX_C = 8;

/** De keuze uit wat de pagina stuurt, in halve graden; null als hij leeg is, of een reden waarom niet. */
export function controleerAirco(v: unknown): AircoKeuze | null | { readonly fout: string } {
  if (v == null) return null;
  if (typeof v !== 'object' || Array.isArray(v)) return { fout: 'airco is een object' };
  const { maxW, bijC } = v as Record<string, unknown>;
  if (maxW != null && !(typeof maxW === 'number' && Number.isInteger(maxW) && maxW >= MAX_W[0] && maxW <= MAX_W[1])) return { fout: `het hoogste vermogen is een heel getal van ${MAX_W[0]} tot ${MAX_W[1]} watt` };
  if (bijC != null && !(typeof bijC === 'number' && bijC >= 0 && bijC <= BIJ_MAX_C)) return { fout: `hoger bij verwarmen is 0° tot ${BIJ_MAX_C}°` };
  const uit: AircoKeuze = { ...(maxW != null ? { maxW: maxW as number } : {}), ...(bijC != null ? { bijC: Math.round((bijC as number) * 2) / 2 } : {}) };
  return Object.keys(uit).length ? uit : null;
}

/** Zoveel van het hoogste vraagt een airco gewoonlijk, zolang er niets geleerd is. */
const GEWOONLIJK_DEEL = 0.45;
const tientallen = (w: number): number => Math.round(w / 10) * 10;

const BLOK_MS = 15 * 60_000;
const GAT_MS = 5 * 60_000;
/** Een stap van de kWh-teller: korter is te grof, langer zegt te weinig. */
const STAP_MIN_MS = 3 * 60_000;
const STAP_MAX_MS = 6 * 3_600_000;
/** De eerste minuten is de airco zelf nog koud, en zegt zijn meter nog niets. */
const WARMLOPEN_MS = 10 * 60_000;
const VERSCHIL_MS = 5 * 60_000;
const BEWAAR = 60;
const KEREN_W = 6;
const KEREN_C = 12;
/** Zo veel moet het geleerde vermogen veranderen voor de regeling ermee gaat rekenen. */
const ANDERS_DEEL = 0.1;
/** Zo vaak achter elkaar gelijk aan de kamer: hij regelt nu op een andere meter, en het oude geldt niet meer. */
const GELIJK_KEREN = 6;
const GELIJK_C = 0.5;

const mediaan = (l: readonly number[]): number => {
  const s = [...l].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export interface AircoNu {
  readonly id: string;
  readonly aan: boolean;
  readonly verwarmt: boolean;
  readonly eigenC: number | null;
  readonly kamerC: number | null;
  readonly w: number | null;
  readonly kwh: number | null;
}

export interface AircoGeleerd {
  /** Wat hij meestal vraagt, in W; null als dat nog niet bekend is. */
  readonly w: number | null;
  /** Hoeveel hoger hij moet staan bij verwarmen, in halve graden; null als dat nog niet bekend is. */
  readonly bijC: number | null;
}

interface Loop {
  readonly vanMs: number;
  laatstMs: number;
  verwarmtVanMs: number | null;
  verschilMs: number;
  blokVanMs: number;
  som: number;
  n: number;
  stap: { readonly kwh: number; readonly ms: number | null } | null;
}
interface Bewaard {
  w: number[];
  c: number[];
  /** Waar de regeling nu mee rekent: dat verspringt niet bij elk blok. */
  gebruikt: number | null;
}

const getallen = (x: unknown): number[] => (Array.isArray(x) ? x.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(-BEWAAR) : []);

export class AircoLeer {
  readonly #map: string | null;
  readonly #per = new Map<string, Bewaard>();
  readonly #loopt = new Map<string, Loop>();

  constructor(map: string | null) {
    this.#map = map;
  }

  async laad(): Promise<void> {
    if (this.#map == null) return;
    try {
      const x = JSON.parse(await readFile(join(this.#map, AIRCOS_FILE), 'utf-8')) as { aircos?: Record<string, { w?: unknown; c?: unknown; gebruikt?: unknown }> };
      for (const [id, a] of Object.entries(x.aircos ?? {})) this.#per.set(id, { w: getallen(a?.w), c: getallen(a?.c), gebruikt: typeof a?.gebruikt === 'number' ? a.gebruikt : null });
    } catch {
      // Nog niets geleerd, of niet te lezen: dan begint het opnieuw.
    }
  }

  geleerd(id: string): AircoGeleerd {
    const b = this.#per.get(id);
    return {
      w: b?.gebruikt ?? null,
      bijC: b && b.c.length >= KEREN_C ? Math.min(BIJ_MAX_C, Math.max(0, Math.round(mediaan(b.c) * 2) / 2)) : null,
    };
  }

  /** De aircos zoals ze nu zijn. Geeft terug of een geleerd getal veranderde. */
  async neem(aircos: readonly AircoNu[], nowMs: number): Promise<boolean> {
    let bewaren = false;
    let anders = false;
    for (const a of aircos) {
      let l = this.#loopt.get(a.id);
      if (!a.aan || (l && nowMs - l.laatstMs > GAT_MS)) {
        this.#loopt.delete(a.id);
        l = undefined;
      }
      if (!a.aan) continue;
      if (!l) {
        l = { vanMs: nowMs, laatstMs: nowMs, verwarmtVanMs: null, verschilMs: nowMs, blokVanMs: nowMs, som: 0, n: 0, stap: null };
        this.#loopt.set(a.id, l);
      }
      l.laatstMs = nowMs;
      const voor = this.geleerd(a.id);
      const w = this.#vermogen(l, a, nowMs);
      const c = this.#verschil(l, a, nowMs);
      if (w == null && c == null) continue;
      const b = this.#per.get(a.id) ?? { w: [], c: [], gebruikt: null };
      if (w != null) {
        b.w = [...b.w, Math.round(w)].slice(-BEWAAR);
        const nu = b.w.length >= KEREN_W ? tientallen(mediaan(b.w)) : null;
        if (nu != null && (b.gebruikt == null || Math.abs(nu - b.gebruikt) > b.gebruikt * ANDERS_DEEL)) b.gebruikt = nu;
      }
      if (c != null) {
        b.c = [...b.c, Math.round(c * 10) / 10].slice(-BEWAAR);
        const eind = b.c.slice(-GELIJK_KEREN);
        if (eind.length === GELIJK_KEREN && eind.every((x) => Math.abs(x) <= GELIJK_C) && mediaan(b.c) > 1) b.c = eind;
      }
      this.#per.set(a.id, b);
      bewaren = true;
      const na = this.geleerd(a.id);
      if (na.w !== voor.w || na.bijC !== voor.bijC) anders = true;
    }
    if (bewaren && this.#map != null) await bewaarVeilig(join(this.#map, AIRCOS_FILE), JSON.stringify({ versie: 1, aircos: Object.fromEntries(this.#per) }));
    return anders;
  }

  /** Een nieuw getal voor wat hij vraagt: het gemiddelde van een kwartier, of een stap van de kWh-teller. */
  #vermogen(l: Loop, a: AircoNu, nowMs: number): number | null {
    if (a.w != null) {
      l.som += a.w;
      l.n += 1;
      if (nowMs - l.blokVanMs < BLOK_MS) return null;
      const gem = l.som / l.n;
      l.blokVanMs = nowMs;
      l.som = l.n = 0;
      return gem >= AAN_W ? gem : null;
    }
    if (a.kwh == null) return null;
    const s = l.stap;
    if (s == null || a.kwh < s.kwh) {
      // De eerste stand zegt niet sinds wanneer: pas vanaf de eerste stap is het begin bekend.
      l.stap = { kwh: a.kwh, ms: null };
      return null;
    }
    if (a.kwh === s.kwh) return null;
    l.stap = { kwh: a.kwh, ms: nowMs };
    if (s.ms == null) return null;
    const duur = nowMs - s.ms;
    const w = ((a.kwh - s.kwh) * 3_600_000_000) / duur;
    return duur >= STAP_MIN_MS && duur <= STAP_MAX_MS && w >= AAN_W && w <= MAX_W[1] ? w : null;
  }

  /** Hoeveel warmer hij zelf meet dan de kamer, eens per vijf minuten terwijl hij al even verwarmt. */
  #verschil(l: Loop, a: AircoNu, nowMs: number): number | null {
    if (!a.verwarmt) {
      l.verwarmtVanMs = null;
      return null;
    }
    l.verwarmtVanMs ??= nowMs;
    if (a.eigenC == null || a.kamerC == null || nowMs - l.verwarmtVanMs < WARMLOPEN_MS || nowMs - l.verschilMs < VERSCHIL_MS) return null;
    l.verschilMs = nowMs;
    return a.eigenC - a.kamerC;
  }
}

/** Wat de bewoner koos voor een airco, op het id in de regeling of op dat van Home Assistant. */
function keuzeVan(a: { readonly id: string; readonly ref: string }, layout: Pick<Layout, 'apparaten'> | null): AircoKeuze {
  return layout?.apparaten[a.id]?.airco ?? layout?.apparaten[a.ref]?.airco ?? {};
}

/**
 * Het hoogste vermogen, het gewone en de correctie over de ruwe configuratie.
 * Zonder hoogste vermogen blijft voor de hoofdzekering gelden wat er al stond:
 * wat hij meestal vraagt, is daarvoor te weinig.
 */
export function withAircos(raw: Record<string, unknown>, layout: Pick<Layout, 'apparaten'> | null, geleerd: (id: string) => AircoGeleerd): { raw: Record<string, unknown>; toegevoegd: string[] } {
  const toegevoegd: string[] = [];
  if (!Array.isArray(raw['actuators'])) return { raw, toegevoegd };
  const actuators = (raw['actuators'] as Record<string, unknown>[]).map((a) => {
    const caps = a['capabilities'] as Record<string, unknown> | undefined;
    if (caps?.['canCool'] !== true) return a;
    const id = String(a['id']);
    const ref = typeof a['ref'] === 'string' ? a['ref'] : String((a['ref'] as { id?: unknown } | undefined)?.id ?? id);
    const { maxW, bijC } = keuzeVan({ id, ref }, layout);
    const g = geleerd(id);
    const power = (a['power'] as Record<string, unknown> | undefined) ?? {};
    const stond = Number(power['estimatedW']) > 0 ? Number(power['estimatedW']) : 0;
    const nieuw: Record<string, unknown> = { ...power };
    if (maxW != null) nieuw['ratedW'] = maxW;
    if (maxW != null || stond > 0) {
      const gewoon = g.w ?? (stond || tientallen(maxW! * GEWOONLIJK_DEEL));
      nieuw['estimatedW'] = maxW != null ? Math.min(maxW, gewoon) : gewoon;
      if (maxW == null && g.w != null) nieuw['ratedW'] = Math.max(Number(power['ratedW']) || 0, stond, g.w);
    }
    const hoger = caps['canHeat'] === true ? (bijC ?? g.bijC) : null;
    const naam = String(a['name'] ?? id);
    if (maxW != null) toegevoegd.push(`${naam}: hoogstens ${maxW} W voor de hoofdzekering`);
    if (g.w != null && nieuw['estimatedW'] !== power['estimatedW']) toegevoegd.push(`${naam}: vraagt meestal ${String(nieuw['estimatedW'])} W`);
    if (hoger != null) toegevoegd.push(`${naam}: ${hoger}° hoger bij verwarmen`);
    return { ...a, power: nieuw, ...(hoger != null ? { heatOffsetC: hoger } : {}) };
  });
  return { raw: { ...raw, actuators }, toegevoegd };
}

/** De kWh-teller van hetzelfde apparaat in Home Assistant; liefst het totaal, niet die van vandaag of van deze beurt. */
export function energieSensor(entityId: string, registers: Pick<HouseRegisters, 'entities'> | null, states: ReadonlyMap<string, HaEntityState>): string | null {
  const device = registers?.entities.find((e) => e.entity_id === entityId)?.device_id;
  if (!device) return null;
  const tellers = registers!.entities.filter((e) => e.device_id === device && e.entity_id.startsWith('sensor.') && !e.disabled_by && states.get(e.entity_id)?.attributes['device_class'] === 'energy').map((e) => e.entity_id);
  return tellers.find((id) => /tota/i.test(id)) ?? tellers[0] ?? null;
}

const getal = (x: unknown): number | null => {
  if (x == null || x === '') return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
function kwhVan(s: HaEntityState | undefined): number | null {
  const n = getal(s?.state);
  if (n == null) return null;
  const e = String(s!.attributes['unit_of_measurement'] ?? 'kWh').toLowerCase();
  return e === 'wh' ? n / 1000 : e === 'mwh' ? n * 1000 : n;
}

export interface AircosNodig {
  readonly config: SiteConfig;
  readonly registers: Pick<HouseRegisters, 'entities'> | null;
  readonly states: ReadonlyMap<string, HaEntityState>;
  /** De temperatuur van elke zone, zoals de regeling hem meet. */
  readonly kamerC: (zoneId: string) => number | null;
}

const aircosVan = (config: SiteConfig): Actuator[] => config.actuators.filter((a) => a.capabilities.canCool);

/** Elke airco van de regeling zoals hij nu is, om van te leren. */
export function aircosNu(i: AircosNodig): AircoNu[] {
  return aircosVan(i.config).map((a) => {
    const s = i.states.get(a.ref.id);
    const actie = s?.attributes['hvac_action'];
    const stil = actie === 'idle' || actie === 'off';
    const aan = s != null && !['off', 'unavailable', 'unknown', 'fan_only', 'dry'].includes(s.state) && !stil;
    const zone = i.config.zones.find((z) => z.actuatorIds.includes(a.id));
    const sensor = a.power.sensor?.id ?? null;
    const teller = sensor ? null : energieSensor(a.ref.id, i.registers, i.states);
    return {
      id: a.id,
      aan,
      verwarmt: aan && (actie === 'heating' || (actie == null && s.state === 'heat')),
      eigenC: getal(s?.attributes['current_temperature']),
      kamerC: zone ? i.kamerC(zone.id) : null,
      w: sensor ? wattVan(i.states.get(sensor)) : null,
      kwh: teller ? kwhVan(i.states.get(teller)) : null,
    };
  });
}

export interface AircoView {
  /** Waar de keuze in de indeling onder staat. */
  readonly sleutel: string;
  readonly naam: string;
  readonly kamer: string | null;
  readonly verwarmt: boolean;
  readonly kamerC: number | null;
  readonly eigenC: number | null;
  /** Ingevuld door de bewoner; null is nog niet. */
  readonly maxW: number | null;
  /** Waar de hoofdzekering nu mee rekent. */
  readonly rekentW: number | null;
  readonly gewoonW: number | null;
  /** Geleerd, geschat, of null als er niets bekend is. */
  readonly gewoonBron: 'geleerd' | 'geschat' | null;
  /** Of de airco iets doorgeeft om van te leren. */
  readonly kanLeren: boolean;
  /** Hij meet hetzelfde als de kamer: dan is er geen correctie. */
  readonly kamersensor: boolean;
  readonly bijC: number | null;
  readonly bijBron: 'eigen' | 'geleerd' | null;
  /** Het doel van de kamer, en de stand die daarbij hoort. */
  readonly doelC: number | null;
  readonly standC: number | null;
}

/** Alles over de aircos voor Klimaat › Meten en regeling. */
export function aircosView(i: AircosNodig & { readonly layout: Layout | null; readonly leer: Pick<AircoLeer, 'geleerd'> }): AircoView[] {
  const nu = new Map(aircosNu(i).map((a) => [a.id, a]));
  return aircosVan(i.config).map((a) => {
    const k = keuzeVan({ id: a.id, ref: a.ref.id }, i.layout);
    const g = i.leer.geleerd(a.id);
    const n = nu.get(a.id)!;
    const zone = i.config.zones.find((z) => z.actuatorIds.includes(a.id));
    const rol = (r: Readonly<Record<string, string>> | undefined) => r?.[a.id] != null && r[a.id] !== 'kijken';
    const kamers = i.layout?.kamers ?? [];
    const kamer = i.layout?.apparaten[a.id]?.kamer ?? i.layout?.apparaten[a.ref.id]?.kamer ?? kamers.find((x) => rol(x.rollen) || x.zones.some((z) => rol(z.rollen)) || (zone != null && x.regelzone === zone.id))?.id ?? null;
    const sleutel = i.layout?.apparaten[a.id] == null && i.layout?.apparaten[a.ref.id] != null ? a.ref.id : a.id;
    const bijC = k.bijC ?? g.bijC;
    const doelC = zone?.setpoints.dag.heat ?? null;
    const verschil = n.eigenC != null && n.kamerC != null ? n.eigenC - n.kamerC : null;
    const kamersensor = verschil != null && Math.abs(verschil) <= GELIJK_C && (n.verwarmt || (bijC != null && bijC <= GELIJK_C));
    return {
      sleutel,
      naam: a.name,
      kamer,
      verwarmt: a.capabilities.canHeat,
      kamerC: n.kamerC,
      eigenC: n.eigenC,
      maxW: k.maxW ?? null,
      rekentW: (a.power.ratedW ?? a.power.estimatedW) || null,
      gewoonW: g.w ?? (a.power.estimatedW || null),
      gewoonBron: g.w != null ? 'geleerd' : a.power.estimatedW > 0 ? 'geschat' : null,
      kanLeren: n.w != null || n.kwh != null,
      kamersensor,
      bijC,
      bijBron: k.bijC != null ? 'eigen' : g.bijC != null ? 'geleerd' : null,
      doelC,
      standC: doelC != null && bijC != null ? Math.min(doelC + (kamersensor ? 0 : bijC), a.capabilities.setpointRange[1]) : null,
    };
  });
}
