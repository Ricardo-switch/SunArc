/**
 * Mag SunArc deze kamer regelen (besluit 451)? Vier punten, voor elk huis
 * dezelfde. Wat gemeten is, komt uit het eigen logboek; er wordt niets geraden.
 *
 * 1. Veertien dagen gemeten, waarvan zeven waarin het apparaat werkte.
 * 2. SunArc weet wat de apparaten van het stroomnet vragen, voor de hoofdzekering.
 * 3. De temperatuur past bij de kamer: het doel wordt gehaald.
 * 4. Het vangnet kan de kamer terugzetten, en dat is in deze kamer geprobeerd.
 *
 * Hoe vaak de bewoner zelf bijstelt is geen punt: dat ging over de regeling van voor SunArc. Gebeurt het vaak, dan
 * geeft het scherm een tip (`vaakBijgesteld`).
 */

import { basename } from 'node:path';

import { doelenOp, extraNu } from '../core/doelen.js';
import type { Mode, SiteConfig, Zone } from '../core/model.js';
import { dagIn } from '../core/opmaak.js';
import { trekW } from '../core/vermogen.js';
import { findLogFiles, type Moment, readMoments } from '../divergence/read.js';
import type { Proef } from './regelt.js';
import { partsIn } from './today.js';

export const DAGEN_GEMETEN = 14;
export const DAGEN_GEWERKT = 7;
/** Vaker dan dit per week zelf bijstellen: dan komt er een tip. */
export const BIJGESTELD_PER_WEEK = 1;
/** Zoveel mag de kamer onder het doel blijven, in °C. */
export const DOEL_SPELING_C = 0.5;
/** Zo ver terug kijkt hij. */
const TERUG_DAGEN = 28;
/** Een dag telt als er in zoveel verschillende uren gemeten is. */
const UREN_PER_DAG = 18;
const DAG_MS = 86_400_000;
const WEEK_MS = 7 * DAG_MS;
const VERVERS_MS = 6 * 3_600_000;

export interface KamerMeting {
  /** Dagen met genoeg metingen. */
  readonly dagen: number;
  /** Dagen waarop een apparaat hier verwarmde, of koelde in een kamer die alleen koelt. */
  readonly gewerkt: number;
  /** Wat de kamer overdag meestal haalt op dagen dat er verwarmd werd, in halve graden; null als dat nog niet te zeggen is. */
  readonly haaltC: number | null;
  /** Hoe vaak de bewoner in de laatste twee weken zelf bijstelde, per week, zonder wat Extra warm nu zelf doet. */
  readonly bijgesteldPerWeek: number;
}

interface PerDag {
  readonly uren: Set<number>;
  hoogst: number | null;
  gewerkt: boolean;
}

/** Een keer dat de bewoner zelf bijstelde: wanneer, en hoe warm het daarna moest worden. */
interface Ingreep {
  readonly sindsMs: number;
  readonly mode: Mode;
  /** Het hoogste doel zolang dit gold, in een kamer die verwarmt; null als het uit ging of koelde. */
  heatC: number | null;
}

/** Een stand waarin een thermostaat kan verwarmen. Veel thermostaten kennen alleen `auto` of `heat_cool`. */
const VERWARMT = new Set(['heat', 'auto', 'heat_cool']);
const KOELT = new Set(['cool', 'auto', 'heat_cool']);

const standVan = (observed: string | undefined): { readonly stand: string; readonly doelC: number | null } => {
  const [stand, doel] = (observed ?? '').split('@');
  const c = doel ? Number(doel) : NaN;
  return { stand: stand!, doelC: Number.isFinite(c) ? c : null };
};

/** Zou Extra warm, zoals het nu staat, dit zelf gedaan hebben? */
function doetExtraWarm(zone: Zone, i: Ingreep, timezone: string): boolean {
  if (i.heatC == null || extraNu(zone, i.sindsMs, timezone) == null) return false;
  const gewoon = zone.setpoints[i.mode].heat;
  const doel = doelenOp(zone, i.mode, i.sindsMs, timezone).heat;
  return doel != null && doel >= i.heatC && (gewoon == null || i.heatC > gewoon);
}

/** Telt terwijl het logboek voorbijkomt; er blijft per kamer per dag een handvol getallen over. */
export class KlaarTeller {
  readonly #config: SiteConfig;
  readonly #kamers = new Map<string, { readonly dagen: Map<string, PerDag>; readonly ingrepen: Map<string, Ingreep> }>();
  #uurSleutel = -1;
  #dagNu = '';
  #uurNu = 0;

  constructor(config: SiteConfig) {
    this.#config = config;
    for (const z of config.zones) this.#kamers.set(z.id, { dagen: new Map(), ingrepen: new Map() });
  }

  voeg(m: Pick<Moment, 'tMs' | 'mode' | 'zones' | 'observed' | 'observedAction' | 'ingrepen'>): void {
    // De klok van het huis per uur uitrekenen: per moment is te duur over een maand.
    const uur = Math.floor(m.tMs / 900_000);
    if (uur !== this.#uurSleutel) {
      this.#uurSleutel = uur;
      this.#dagNu = dagIn(m.tMs, this.#config.timezone);
      this.#uurNu = partsIn(m.tMs, this.#config.timezone).h;
    }
    for (const z of this.#config.zones) {
      const k = this.#kamers.get(z.id)!;
      const c = m.zones.find((x) => x.id === z.id)?.temperatureC ?? null;
      let dag = k.dagen.get(this.#dagNu);
      if (!dag) k.dagen.set(this.#dagNu, (dag = { uren: new Set(), hoogst: null, gewerkt: false }));
      if (c != null) {
        dag.uren.add(this.#uurNu);
        if (m.mode === 'dag' && (dag.hoogst == null || c > dag.hoogst)) dag.hoogst = c;
      }
      if (!dag.gewerkt && z.actuatorIds.some((id) => werkt(this.#config, z, id, m, c))) dag.gewerkt = true;
      for (const i of m.ingrepen ?? []) {
        if (!z.actuatorIds.includes(i.id)) continue;
        const sleutel = `${i.id} ${i.sindsMs}`;
        const ingreep: Ingreep = k.ingrepen.get(sleutel) ?? { sindsMs: i.sindsMs, mode: m.mode as Mode, heatC: null };
        k.ingrepen.set(sleutel, ingreep);
        const { stand, doelC } = standVan(m.observed[i.id]);
        if (VERWARMT.has(stand) && doelC != null && verwarmtHier(this.#config, z)) ingreep.heatC = Math.max(ingreep.heatC ?? doelC, doelC);
      }
    }
  }

  /** De uitkomst. `nu` is de instelling van dit moment: daaruit komt wat Extra warm intussen zelf doet. */
  klaar(nowMs: number, nu: SiteConfig = this.#config): Readonly<Record<string, KamerMeting>> {
    return Object.fromEntries(
      [...this.#kamers].map(([id, k]) => {
        const zone = nu.zones.find((z) => z.id === id);
        const dagen = [...k.dagen.values()].filter((d) => d.uren.size >= UREN_PER_DAG);
        const gewerkt = dagen.filter((d) => d.gewerkt);
        const top = gewerkt.flatMap((d) => (d.hoogst == null ? [] : [d.hoogst])).sort((a, b) => a - b);
        const recent = [...k.ingrepen.values()].filter((i) => nowMs - i.sindsMs < 2 * WEEK_MS && !(zone && doetExtraWarm(zone, i, nu.timezone))).length;
        return [id, { dagen: dagen.length, gewerkt: gewerkt.length, haaltC: top.length >= 3 ? Math.round(top[top.length >> 1]! * 2) / 2 : null, bijgesteldPerWeek: recent / 2 }];
      }),
    );
  }
}

const verwarmtHier = (config: SiteConfig, z: Zone): boolean => config.actuators.some((a) => z.actuatorIds.includes(a.id) && a.capabilities.canHeat) && Object.values(z.setpoints).some((s) => s.heat != null);

/**
 * Deed dit apparaat zijn werk? Wat het zelf meldt gaat voor. Zegt het niets, dan telt de stand. Kan die twee kanten op
 * (`auto`, `heat_cool`), of regelt het apparaat zichzelf uit, dan alleen als de kamer zijn doel nog niet had.
 */
function werkt(config: SiteConfig, z: Zone, id: string, m: Pick<Moment, 'observed' | 'observedAction'>, kamerC: number | null): boolean {
  const zegt = m.observedAction?.[id];
  const warm = verwarmtHier(config, z);
  if (zegt != null) return zegt === (warm ? 'heating' : 'cooling');
  const { stand, doelC } = standVan(m.observed[id]);
  if (!(warm ? VERWARMT : KOELT).has(stand)) return false;
  const airco = config.actuators.find((a) => a.id === id)?.capabilities.canCool === true;
  if (airco && (stand === 'heat' || stand === 'cool')) return true;
  if (doelC == null || kamerC == null) return stand === 'heat' || stand === 'cool';
  return warm ? kamerC < doelC : kamerC > doelC;
}

/** Het logboek van de laatste weken, eens per zes uur opnieuw gelezen; tussendoor uit het geheugen. */
export class KlaarMeter {
  readonly #map: string;
  readonly #config: () => SiteConfig | null;
  #laatst: { readonly opMs: number; readonly zones: string; readonly teller: KlaarTeller } | null = null;
  #bezig: Promise<void> | null = null;

  constructor(map: string, config: () => SiteConfig | null) {
    this.#map = map;
    this.#config = config;
  }

  /** Wat er nu bekend is; is het oud, dan begint het nalezen op de achtergrond. */
  nu(nowMs = Date.now()): Readonly<Record<string, KamerMeting>> | null {
    const zones = this.#zones();
    if (this.#laatst == null || this.#laatst.zones !== zones || nowMs - this.#laatst.opMs > VERVERS_MS) void this.lees(nowMs);
    return this.#laatst?.zones === zones ? this.#laatst.teller.klaar(nowMs, this.#config()!) : null;
  }

  lees(nowMs = Date.now()): Promise<void> {
    this.#bezig ??= (async () => {
      const config = this.#config();
      if (!config) return;
      const zones = this.#zones();
      const vanaf = new Date(nowMs - TERUG_DAGEN * DAG_MS).toISOString().slice(0, 10);
      const teller = new KlaarTeller(config);
      const bestanden = (await findLogFiles(this.#map)).filter((p) => (/\d{4}-\d{2}-\d{2}/.exec(basename(p))?.[0] ?? '') >= vanaf);
      for await (const m of readMoments(bestanden)) teller.voeg(m);
      this.#laatst = { opMs: nowMs, zones, teller };
    })()
      .catch(() => {
        // Een logboek dat even niet te lezen is: de volgende keer opnieuw.
      })
      .finally(() => {
        this.#bezig = null;
      });
    return this.#bezig;
  }

  #zones(): string {
    return JSON.stringify((this.#config()?.zones ?? []).map((z) => [z.id, z.actuatorIds]));
  }
}

export type KlaarPunt =
  | { readonly id: 'gemeten'; readonly goed: boolean; readonly dagen: number; readonly gewerkt: number; readonly koelt: boolean }
  | { readonly id: 'vermogen'; readonly goed: boolean; readonly apparaten: readonly { readonly naam: string; readonly w: number | null }[] }
  | { readonly id: 'doel'; readonly goed: boolean; readonly doelC: number; readonly haaltC: number | null }
  | { readonly id: 'terugweg'; readonly goed: boolean }
  | { readonly id: 'vangnet'; readonly goed: boolean; readonly kan: boolean; readonly proef: Proef | null; readonly loopt: boolean };

export interface KlaarInvoer {
  readonly config: SiteConfig;
  readonly zone: Zone;
  readonly meting: KamerMeting | null;
  readonly elektrisch: ReadonlySet<string>;
  /** Kan het vangnet deze kamer terugzetten? */
  readonly terugweg: boolean;
  /** Is de integratie er, en kan zij ingrijpen? */
  readonly integratie: boolean;
  readonly proef: Proef | null;
  readonly proefLoopt: boolean;
}

/** Hoe vaak per week de bewoner zelf bijstelt, als dat zo vaak is dat een tip helpt; anders null. */
export const vaakBijgesteld = (meting: KamerMeting | null | undefined): number | null => (meting != null && meting.bijgesteldPerWeek > BIJGESTELD_PER_WEEK ? meting.bijgesteldPerWeek : null);

export function klaarPunten(i: KlaarInvoer): KlaarPunt[] {
  const { zone, meting } = i;
  const apparaten = i.config.actuators.filter((a) => zone.actuatorIds.includes(a.id));
  const warm = verwarmtHier(i.config, zone);
  const stroom = apparaten.filter((a) => a.capabilities.canCool || i.elektrisch.has(a.id));
  const doelC = warm ? (zone.setpoints.dag.heat ?? null) : null;
  return [
    { id: 'gemeten', goed: meting != null && meting.dagen >= DAGEN_GEMETEN && meting.gewerkt >= DAGEN_GEWERKT, dagen: meting?.dagen ?? 0, gewerkt: meting?.gewerkt ?? 0, koelt: !warm },
    ...(stroom.length ? [{ id: 'vermogen' as const, goed: stroom.every((a) => trekW(a) > 0), apparaten: stroom.map((a) => ({ naam: a.name, w: trekW(a) || null })) }] : []),
    ...(doelC == null ? [] : [{ id: 'doel' as const, goed: meting?.haaltC != null && doelC - meting.haaltC <= DOEL_SPELING_C, doelC, haaltC: meting?.haaltC ?? null }]),
    ...(i.terugweg ? [] : [{ id: 'terugweg' as const, goed: false }]),
    { id: 'vangnet', goed: i.integratie && i.proef?.goed === true, kan: i.integratie, proef: i.proef, loopt: i.proefLoopt },
  ];
}
