/**
 * Kamers die SunArc zelf regelt (besluit 451): wie mag wanneer sturen, en de weg
 * terug. De regeling beslist zoals altijd (`shadow.ts`); hier gaat een besluit
 * echt naar het apparaat, alleen in een kamer die de bewoner aanzette.
 *
 * Een opdracht gaat pas weg als alles hieronder klopt:
 *
 * 1. de bewoner zette de kamer aan, en Home Assistant zegt dat SunArc hem regelt;
 * 2. het vangnet in Home Assistant had de laatste vijf minuten contact;
 * 3. Home Assistant heeft de weg terug voor precies deze opdracht al bewaard.
 *
 * Valt het contact weg, dan stuurt SunArc na vijf minuten niets meer. Na een
 * kwartier zet Home Assistant de kamers terug; is juist Home Assistants vangnet
 * weg, dan doet SunArc dat zelf. Wat de bewoner zet, gaat altijd voor, tot het
 * volgende dagdeel.
 */

import { randomBytes } from 'node:crypto';

import type { LiveSnapshot } from '../adapters/homeassistant/shadow.js';
import type { SchaduwIngreep } from '../adapters/schaduw-ingrepen.js';
import type { RegelMag } from '../adapters/homeassistant/client.js';
import type { Action, Actuator, Mode, SiteConfig } from '../core/model.js';
import { dagIn } from '../core/opmaak.js';
import { doelenOp } from '../core/doelen.js';
import type { DeviceSetting } from '../core/override.js';
import { HAND_HVAC, HAND_MAX_MS, type HandModus, type HandModusStand, type HandStand, type HandStandModus, type HandTerug, type HandUitkomst, standenVan } from './hand.js';
import type { Gebeurd, Gestuurd, RegeltStore } from './regelt.js';
import type { IntegratieStand, TekenKamers } from './teken.js';
import { type Terugplan, type TerugDoe, type VoorStand, verwarmStand } from './terugplan.js';
import { type ApparaatStand, beoordeelTerug, type KlimaatDienst, opEco, terugStappen } from './terugzetten.js';

const MIN = 60_000;
/** Zo lang zonder contact stuurt SunArc nog; daarna is hij stil. */
export const STIL_NA_MS = 5 * MIN;
/** Zo lang zonder contact zet SunArc de kamers zelf terug. */
export const TERUG_NA_MS = 15 * MIN;
/** Zo lang goed contact voor SunArc na zijn eigen terugzetten weer verdergaat. */
export const HERVAT_NA_MS = 10 * MIN;
/** Zo vaak per dag gaat dat vanzelf. */
export const HERVAT_MAX = 2;
/** Zo lang na het begin mag de laatste opdracht van een andere regeling nog binnenkomen. */
const OVERGANG_MS = 3 * MIN;
/** Wachten voor de volgende poging, per keer dat het niet lukte. */
const OPNIEUW_MS: readonly number[] = [MIN, 5 * MIN, 15 * MIN];
const PROEF_MS = 2 * MIN;
const MARGE_C = 0.25;

export type RegelWaarom = 'regelt' | 'wacht-op-vangnet' | 'geen-contact' | 'teruggezet' | 'uit-in-ha' | 'wacht-op-bewoner';

/** Het deel van de runner dat de regelaar gebruikt. */
export interface RegelRunner {
  readonly config: SiteConfig;
  readonly verbonden: boolean;
  actueel(actuatorId: string): DeviceSetting | null;
  gewenst(actuatorId: string): DeviceSetting | null;
  ingrepenNu(): Readonly<Record<string, SchaduwIngreep>>;
  zelfGezet(actuatorId: string): void;
  neemOver(actuatorId: string, stand: DeviceSetting, totMs?: number | null): SchaduwIngreep;
  beginSchoon(actuatorIds: readonly string[]): void;
  geefTerug(entiteit: string): boolean;
}

export interface RegelaarBron {
  readonly store: RegeltStore;
  /** Pas bekend als de dienst draait; tot dan regelt SunArc niets. */
  readonly runner: () => RegelRunner | null;
  readonly teken: () => { readonly contactMs: number | null; readonly bevestigd: string | null; readonly integratie: IntegratieStand | null; kijk(): void } | null;
  readonly plan: () => Terugplan | null;
  readonly staat: (entiteit: string) => ApparaatStand | undefined;
  /** Hoe de kamer in de app heet; zo noemt Home Assistant hem ook in een melding van het vangnet. */
  readonly naam?: (zone: { readonly id: string; readonly name: string }) => string;
  readonly zet: (entiteit: string, dienst: KlimaatDienst, data: Readonly<Record<string, unknown>>) => Promise<void>;
  readonly telefoons?: () => readonly string[];
  readonly taal?: () => 'nl' | 'en';
  readonly meld?: (regel: string) => void;
  readonly mislukt?: (actuator: Actuator, sindsMs: number) => void;
  readonly gelukt?: (actuatorId: string) => void;
  readonly nu?: () => number;
}

const lijst = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
const getal = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const zelfde = (a: DeviceSetting, b: DeviceSetting): boolean => a.action === b.action && (a.action === 'off' || a.setpointC === b.setpointC);
const bereikbaar = (t: ApparaatStand | undefined): t is ApparaatStand => t != null && t.state !== 'unavailable' && t.state !== 'unknown';

/** Een doel zoals het apparaat het kan: binnen zijn bereik, op zijn eigen stappen. */
export function opStap(t: ApparaatStand, c: number): number {
  const stap = getal(t.attributes['target_temp_step']) || 0.5;
  const min = getal(t.attributes['min_temp']) ?? -Infinity;
  const max = getal(t.attributes['max_temp']) ?? Infinity;
  return Math.min(max, Math.max(min, Math.round(Math.round(c / stap) * stap * 100) / 100));
}

/** Wat er in Home Assistant hoort te staan bij een besluit, of null als het apparaat dat niet kan. */
export function doeVan(a: Actuator, wens: DeviceSetting, t: ApparaatStand): TerugDoe | null {
  const kent = lijst(t.attributes['hvac_modes']);
  if (wens.action === 'off') return kent.includes('off') ? { stand: 'off' } : null;
  const s = a.capabilities.standby;
  const koelt = wens.action === 'cool' || (wens.action === 'standby' && s != null && a.capabilities.canCool && wens.setpointC != null && wens.setpointC >= s.cool);
  const warm = verwarmStand({ modi: () => kent }, a);
  const stand = koelt ? 'cool' : warm;
  if (stand == null || !kent.includes(stand)) return null;
  return { stand, ...(wens.setpointC == null ? {} : { doelC: opStap(t, wens.setpointC) }) } as TerugDoe;
}

/**
 * Een kamernaam zoals het vangnet in Home Assistant hem aanneemt: 1 tot 80 tekens, zonder stuurtekens. Eén naam die
 * daar niet aan voldoet, en SunArc Link weigert de hele lijst met kamers.
 */
export function naamVoorTeken(...namen: readonly (string | undefined)[]): string {
  for (const n of namen) {
    const schoon = [...(n ?? '')].map((t) => (t < ' ' ? ' ' : t)).slice(0, 80).join('').trim();
    if (schoon) return schoon;
  }
  return '-';
}

export class Regelaar {
  readonly #b: RegelaarBron;
  readonly #beginMs: number;
  /** Wat er nog naar het apparaat onderweg is, en hoe het daarvóór stond. */
  readonly #onderweg = new Map<string, { readonly wens: DeviceSetting; readonly voor: DeviceSetting | null }>();
  readonly #liveSinds = new Map<string, number>();
  readonly #ander = new Map<string, number>();
  readonly #nagekeken = new Set<string>();
  /** Deze apparaten zet de bewoner nu uit: een ronde die ertussen komt, blijft eraf. */
  readonly #los = new Set<string>();
  #proef: { readonly id: string; readonly zone: string; readonly sindsMs: number; readonly apparaten: readonly { entiteit: string; doe: TerugDoe }[] } | null = null;
  #goedSinds: number | null = null;
  #vorigeWaak: number | null = null;
  #bezig: Promise<void> | null = null;
  #nogEens = false;
  #reden: Readonly<Record<string, string>> = {};
  #mode: Mode | null = null;

  constructor(b: RegelaarBron) {
    this.#b = b;
    this.#beginMs = this.#nu();
  }

  #nu(): number {
    return this.#b.nu?.() ?? Date.now();
  }

  /* ------------------------------------------------------------ wie regelt */

  /** Heeft de bewoner deze kamer aangezet? */
  aan(zoneId: string): boolean {
    return this.#b.store.current.kamers[zoneId] != null;
  }

  zoneVan(actuatorId: string): string | null {
    return this.#b.runner()?.config.zones.find((z) => z.actuatorIds.includes(actuatorId))?.id ?? null;
  }

  /** Hoe het met een aangezette kamer staat, of null als SunArc er alleen meekijkt. */
  waarom(zoneId: string, nowMs = this.#nu()): RegelWaarom | null {
    if (!this.aan(zoneId)) return null;
    const { uitval } = this.#b.store.current;
    if (uitval?.door === 'sunarc') return this.#magHervatten(nowMs) ? 'teruggezet' : 'wacht-op-bewoner';
    const t = this.#b.teken();
    if (t?.contactMs == null || nowMs - t.contactMs >= STIL_NA_MS) return 'geen-contact';
    const i = t.integratie;
    if (i == null) return 'wacht-op-vangnet';
    if (i.stop) return 'uit-in-ha';
    if (i.vangnet !== 'goed') return i.vangnet === 'wacht' ? 'wacht-op-bewoner' : 'teruggezet';
    return i.regelt.includes(zoneId) ? 'regelt' : 'wacht-op-vangnet';
  }

  /** Voor de regeling: `regelt` stuurt, `stil` volgt het echte apparaat, null kijkt mee. */
  stand(actuatorId: string, nowMs = this.#nu()): 'regelt' | 'stil' | null {
    const zone = this.zoneVan(actuatorId);
    const w = zone == null ? null : this.waarom(zone, nowMs);
    return w == null ? null : w === 'regelt' ? 'regelt' : 'stil';
  }

  /** Een andere automatisering stuurde een apparaat van SunArc. Vlak na het begin hoort dat er nog bij. */
  andereAutomatisering(actuatorId: string, nowMs: number): boolean {
    const zone = this.zoneVan(actuatorId);
    if (nowMs - ((zone == null ? null : this.#liveSinds.get(zone)) ?? nowMs) < OVERGANG_MS) return true;
    this.#ander.set(actuatorId, nowMs);
    return false;
  }

  /** De apparaten die SunArc regelt of net regelde: voor het terugplan. */
  get geregeld(): ReadonlySet<string> {
    const config = this.#b.runner()?.config;
    return new Set((config?.zones ?? []).filter((z) => this.aan(z.id)).flatMap((z) => z.actuatorIds));
  }

  get voor(): Readonly<Record<string, VoorStand>> {
    return Object.assign({}, ...Object.values(this.#b.store.current.kamers).map((k) => k.voor)) as Record<string, VoorStand>;
  }

  /** Per apparaat hoe het stond voor de opdracht die nog onderweg is. */
  get vorig(): Readonly<Record<string, { action: Action | null; setpointC: number | null }>> {
    return Object.fromEntries([...this.#onderweg].flatMap(([id, o]) => (o.voor ? [[id, { action: o.voor.action, setpointC: o.voor.setpointC }]] : [])));
  }

  /** Wat de bewoner in de app met de hand zette in een kamer die SunArc regelt; loopt het af, dan regelt SunArc weer. */
  get handTerug(): readonly HandTerug[] {
    const nu = this.#nu();
    const lopend = this.#b.runner()?.ingrepenNu() ?? {};
    return Object.entries(this.#b.store.current.hand).filter(([id, h]) => lopend[id] != null && h.totMs > nu).map(([, h]) => h);
  }

  /** De deur: alleen de klimaatapparaten in kamers die aan staan, met hun eigen standen en bereik. */
  mag(): readonly RegelMag[] {
    const config = this.#b.runner()?.config;
    const ids = this.geregeld;
    return (config?.actuators ?? []).flatMap((a) => {
      const t = ids.has(a.id) ? this.#b.staat(a.ref.id) : undefined;
      if (!t) return [];
      return [{ id: a.ref.id, standen: lijst(t.attributes['hvac_modes']), min: getal(t.attributes['min_temp']) ?? a.capabilities.setpointRange[0], max: getal(t.attributes['max_temp']) ?? a.capabilities.setpointRange[1] }];
    });
  }

  /** Voor het teken van leven: wat Home Assistant per kamer moet laten zien. */
  voorTeken(): TekenKamers | null {
    const config = this.#b.runner()?.config;
    if (!config) return null;
    const r = this.#b.store.current;
    // Zette SunArc zelf terug, dan zegt Home Assistant ook dat SunArc niet regelt.
    const eigenUitval = r.uitval?.door === 'sunarc';
    return {
      kamers: config.zones.map((z) => ({ id: z.id, naam: naamVoorTeken(this.#b.naam?.(z), z.name, z.id), aan: this.aan(z.id) && !eigenUitval })),
      verder: r.verder,
      proef: this.#proef ? { id: this.#proef.id, apparaten: this.#proef.apparaten } : null,
      telefoons: Object.keys(r.kamers).length > 0 ? [...(this.#b.telefoons?.() ?? [])] : [],
      taal: this.#b.taal?.() ?? 'nl',
    };
  }

  /* -------------------------------------------------------------- de ronde */

  /** Na elk besluit van de regeling. */
  opBesluit(s: Pick<LiveSnapshot, 'accepted'> & { readonly explanation?: { readonly mode: Mode } }): void {
    this.#mode = s.explanation?.mode ?? this.#mode;
    this.#reden = Object.fromEntries(s.accepted.map((i) => [i.actuatorId, i.reason]));
    this.#volgWens();
    void this.ronde();
  }

  /** Vóór het terugplan van nu wordt gemaakt: wat is er onderweg, en hoe stond het daarvóór? */
  #volgWens(): void {
    const runner = this.#b.runner();
    if (!runner) return;
    const ids = this.geregeld;
    for (const id of [...this.#onderweg.keys()]) if (!ids.has(id)) this.#onderweg.delete(id);
    for (const id of ids) {
      const wens = this.stand(id) === 'regelt' ? runner.gewenst(id) : null;
      if (!wens) this.#onderweg.delete(id);
      else {
        const was = this.#onderweg.get(id);
        if (!was || !zelfde(was.wens, wens)) this.#onderweg.set(id, { wens, voor: runner.actueel(id) });
      }
    }
  }

  /** Stuurt wat er nog niet zo staat. Eén ronde tegelijk; komt er iets tussendoor, dan daarna nog een. */
  ronde(): Promise<void> {
    if (this.#bezig) {
      this.#nogEens = true;
      return this.#bezig;
    }
    this.#bezig = (async () => {
      do {
        this.#nogEens = false;
        await this.#eenRonde();
      } while (this.#nogEens);
    })()
      .catch((e: unknown) => this.#b.meld?.(`regelen: ${(e as Error).message}`))
      .finally(() => {
        this.#bezig = null;
      });
    return this.#bezig;
  }

  async #eenRonde(): Promise<void> {
    const runner = this.#b.runner();
    if (!runner) return;
    await this.#volgProef();
    await this.#volgUitval();
    await this.#volgHand();
    await this.#volgIngrepen(runner);
    this.#volgWens();
    const nu = this.#nu();
    for (const id of this.geregeld) {
      const a = runner.config.actuators.find((x) => x.id === id);
      const t = a ? this.#b.staat(a.ref.id) : undefined;
      if (!a || this.#los.has(id) || this.stand(id, nu) !== 'regelt') continue;
      if (!runner.verbonden || !bereikbaar(t)) continue;
      if (runner.ingrepenNu()[id]) {
        // Overgenomen: wat SunArc eerder vroeg, telt niet meer. Anders lijkt het straks opnieuw overgenomen.
        this.#nagekeken.add(id);
        if (this.#b.store.current.gestuurd[id]) await this.#bewaarGestuurd(id, null);
        continue;
      }
      const wens = runner.gewenst(id);
      const doe = wens ? doeVan(a, wens, t) : null;
      if (!wens || !doe) continue;
      const was = this.#b.store.current.gestuurd[id];
      const zelfdeWens = was != null && zelfde(was.wens, wens);
      // Terwijl SunArc draait, ziet de regeling zelf wie iets verzet. Dit is voor de eerste keer erna:
      // het stond goed, en nu niet meer: dat deed iemand anders. Ook als SunArc
      // intussen even weg was; daarom staat dit voor "het staat al goed", want na een start begint SunArc bij de stand van nu.
      const anders = was?.gelukt ? doeVan(a, was.wens, t) : null;
      if (was?.gelukt && anders && !this.#nagekeken.has(id) && terugStappen(anders, t).length > 0) {
        const echt = runner.actueel(id);
        this.#nagekeken.add(id);
        if (echt) {
          runner.neemOver(id, echt);
          await this.#bewaarGestuurd(id, null);
          await this.#volgIngrepen(runner);
          continue;
        }
      }
      if (terugStappen(doe, t).length === 0) {
        const o = this.#onderweg.get(id);
        if (o?.voor) this.#onderweg.set(id, { wens, voor: null });
        this.#nagekeken.add(id);
        if (!zelfdeWens || !was.gelukt) await this.#bewaarGestuurd(id, { wens, voor: null, atMs: nu, keer: 0, gelukt: true });
        this.#b.gelukt?.(id);
        continue;
      }
      this.#nagekeken.add(id);
      if (zelfdeWens && !was.gelukt && was.keer > 0 && nu - was.atMs < OPNIEUW_MS[Math.min(was.keer, OPNIEUW_MS.length) - 1]!) continue;
      // Pas als Home Assistant de weg terug voor deze opdracht heeft bewaard.
      if (!this.#bevestigd()) continue;
      await this.#stuur(runner, a, wens, doe, t, zelfdeWens ? was.keer + 1 : 1, nu);
    }
  }

  #bevestigd(): boolean {
    const plan = this.#b.plan();
    return plan != null && plan.volledig && this.#b.teken()?.bevestigd === plan.nr;
  }

  async #stuur(runner: RegelRunner, a: Actuator, wens: DeviceSetting, doe: TerugDoe, t: ApparaatStand, keer: number, nu: number): Promise<void> {
    // Eerst opschrijven: valt SunArc hierna uit, dan weet hij na de start nog wat hij vroeg.
    await this.#bewaarGestuurd(a.id, { wens, voor: this.#onderweg.get(a.id)?.voor ?? null, atMs: nu, keer, gelukt: false });
    try {
      for (const s of terugStappen(doe, t)) {
        // Kwam de bewoner er net tussendoor, dan geldt zijn keuze.
        if (runner.ingrepenNu()[a.id]) return;
        runner.zelfGezet(a.id);
        await this.#b.zet(a.ref.id, s.dienst, s.data);
      }
      if (keer === 1) {
        await this.#schrijf({ tMs: nu, zone: this.zoneVan(a.id)!, soort: 'zet', apparaat: a.id, actie: wens.action, doelC: doe.doelC ?? null, ...(this.#reden[a.id] ? { reden: this.#reden[a.id]! } : {}) });
      }
    } catch (e) {
      this.#b.meld?.(`${a.name} zetten lukte niet: ${(e as Error).message}`);
    }
    if (keer >= OPNIEUW_MS.length) this.#b.mislukt?.(a, nu);
  }

  #bewaarGestuurd(id: string, g: Gestuurd | null): Promise<void> {
    const { [id]: _oud, ...rest } = this.#b.store.current.gestuurd;
    return this.#b.store.zet({ gestuurd: g ? { ...rest, [id]: g } : rest });
  }

  #schrijf(g: Gebeurd): Promise<void> {
    return this.#b.store.schrijf(g);
  }

  /** Wat de bewoner of een automatisering overnam, één keer in "Wat hij deed". */
  async #volgIngrepen(runner: RegelRunner): Promise<void> {
    const nu = runner.ingrepenNu();
    const { gebeurd } = this.#b.store.current;
    for (const id of this.geregeld) {
      const i = nu[id];
      if (!i || this.stand(id) !== 'regelt') continue;
      const tMs = i.gezetMs ?? i.sinceMs;
      if (gebeurd.some((g) => g.apparaat === id && g.tMs === tMs && (g.soort === 'bewoner' || g.soort === 'ander'))) continue;
      const ander = Math.abs(tMs - (this.#ander.get(id) ?? -Infinity)) < MIN;
      await this.#schrijf({ tMs, zone: this.zoneVan(id)!, soort: ander ? 'ander' : 'bewoner', apparaat: id, actie: i.stand.action, doelC: i.stand.setpointC, totMs: i.untilMs });
    }
  }

  /* ------------------------------------------------------------ de uitval */

  /** Wat Home Assistant over het vangnet zegt: ingegrepen, of weer verder. */
  async #volgUitval(): Promise<void> {
    const nu = this.#nu();
    const r = this.#b.store.current;
    const aan = Object.keys(r.kamers);
    const live = aan.filter((z) => this.waarom(z, nu) === 'regelt');
    for (const z of live) if (!this.#liveSinds.has(z)) this.#liveSinds.set(z, nu);
    for (const z of [...this.#liveSinds.keys()]) if (!live.includes(z)) this.#liveSinds.delete(z);

    const vangnet = this.#b.teken()?.integratie?.vangnet;
    if (r.uitval == null && r.live.length > 0 && vangnet != null && vangnet !== 'goed') {
      await this.#zetUitval('home-assistant', r.live, nu);
    } else if (r.uitval?.door === 'home-assistant' && live.length > 0) {
      const zones = r.uitval.zones;
      await this.#b.store.zet({ uitval: null, live });
      for (const zone of zones) await this.#schrijf({ tMs: nu, zone, soort: 'verder' });
    } else if (live.length > 0 && (live.length !== r.live.length || live.some((z) => !r.live.includes(z)))) {
      await this.#b.store.zet({ live });
    }
  }

  async #zetUitval(door: 'sunarc' | 'home-assistant', zones: readonly string[], nu: number): Promise<void> {
    await this.#b.store.zet({ uitval: { sindsMs: nu, door, zones }, gestuurd: {}, live: [], hand: {} });
    this.#onderweg.clear();
    this.#nagekeken.clear();
    for (const zone of zones) await this.#schrijf({ tMs: nu, zone, soort: 'vangnet' });
  }

  #apparatenVan(zones: readonly string[]): string[] {
    return (this.#b.runner()?.config.zones ?? []).filter((z) => zones.includes(z.id)).flatMap((z) => z.actuatorIds);
  }

  #dag(nowMs: number): string {
    return dagIn(nowMs, this.#b.runner()?.config.timezone ?? 'UTC');
  }

  #magHervatten(nowMs: number): boolean {
    const { hervat } = this.#b.store.current;
    return hervat == null || hervat.dag !== this.#dag(nowMs) || hervat.keer < HERVAT_MAX;
  }

  /**
   * Elke halve minuut: laat het vangnet in Home Assistant een kwartier niets
   * horen, dan zet SunArc de kamers zelf terug. Sliep de computer, of was Home
   * Assistant zelf weg, dan beginnen de minuten opnieuw.
   */
  async waak(): Promise<void> {
    const runner = this.#b.runner();
    const nu = this.#nu();
    const sliep = this.#vorigeWaak != null && nu - this.#vorigeWaak > 3 * MIN;
    this.#vorigeWaak = nu;
    if (!runner?.verbonden || sliep) {
      this.#weerVanaf = nu;
      this.#goedSinds = null;
      this.#nagekeken.clear();
      return;
    }
    const contact = this.#b.teken()?.contactMs ?? null;
    const goed = contact != null && nu - contact < MIN && this.#b.teken()?.integratie?.vangnet === 'goed';
    this.#goedSinds = goed ? (this.#goedSinds ?? nu) : null;
    const r = this.#b.store.current;
    if (r.uitval == null && r.live.length > 0 && nu - Math.max(contact ?? 0, this.#beginMs, this.#weerVanaf) >= TERUG_NA_MS) {
      const mislukt = await this.#zetTerug(this.#apparatenVan(r.live));
      this.#b.meld?.(`het vangnet in Home Assistant is weg: kamers teruggezet${mislukt.length ? `, behalve ${mislukt.join(', ')}` : ''}`);
      await this.#zetUitval('sunarc', r.live, nu);
      this.#b.teken()?.kijk();
      return;
    }
    if (r.uitval?.door === 'sunarc' && this.#goedSinds != null && nu - this.#goedSinds >= HERVAT_NA_MS && this.#magHervatten(nu)) {
      const dag = this.#dag(nu);
      await this.#b.store.zet({ uitval: null, hervat: { dag, keer: r.hervat?.dag === dag ? r.hervat.keer + 1 : 1 } });
      for (const zone of r.uitval.zones) await this.#schrijf({ tMs: nu, zone, soort: 'verder' });
      this.#b.teken()?.kijk();
      return;
    }
    await this.ronde();
  }
  #weerVanaf = 0;

  /** Voert het terugplan uit voor deze apparaten. Geeft terug bij welke het niet lukte. */
  async #zetTerug(ids: readonly string[]): Promise<string[]> {
    const config = this.#b.runner()?.config;
    const plan = this.#b.plan();
    const nu = this.#nu();
    const mislukt: string[] = [];
    for (const id of ids) {
      const a = config?.actuators.find((x) => x.id === id);
      const o = plan?.opdrachten.find((x) => x.entiteit === a?.ref.id);
      // Wat de bewoner met de hand zette, houdt zijn eigen eindtijd.
      if (!a || !o || (o.vanafMs != null && o.vanafMs > nu)) continue;
      const t = this.#b.staat(o.entiteit);
      const oordeel = beoordeelTerug(o, t);
      if (oordeel === 'al-goed' || oordeel === 'bewoner') continue;
      if (oordeel !== 'zou-doen' || !t) {
        mislukt.push(a.name);
        continue;
      }
      const buiten = o.buiten ? this.#buitenC(o.buiten.entiteit) : null;
      const doe = o.buiten && o.anders && buiten != null && buiten >= o.buiten.onderC ? o.anders : o.doe;
      try {
        for (const s of terugStappen(doe, t)) {
          this.#b.runner()?.zelfGezet(id);
          await this.#b.zet(o.entiteit, s.dienst, s.data);
        }
      } catch {
        mislukt.push(a.name);
      }
    }
    return mislukt;
  }

  #buitenC(entiteit: string): number | null {
    const t = this.#b.staat(entiteit);
    return entiteit.startsWith('weather.') ? getal(t?.attributes['temperature']) : getal(t && t.state !== '' ? Number(t.state) : null);
  }

  /* ------------------------------------------------------- aan, uit, proef */

  /** De bewoner laat SunArc deze kamer regelen. Of dat mag, is al nagekeken. */
  async zetAan(zoneId: string): Promise<void> {
    const runner = this.#b.runner();
    const zone = runner?.config.zones.find((z) => z.id === zoneId);
    if (!runner || !zone) throw new Error('die kamer kent de regeling niet');
    const r = this.#b.store.current;
    const nu = this.#nu();
    const voor: Record<string, VoorStand> = {};
    for (const id of zone.actuatorIds) {
      const e = runner.config.actuators.find((a) => a.id === id)?.ref.id;
      const t = e ? this.#b.staat(e) : undefined;
      if (e && bereikbaar(t)) voor[e] = { stand: t.state, doelC: getal(t.attributes['temperature']) };
    }
    await this.#b.store.zet({
      kamers: { ...r.kamers, [zoneId]: r.kamers[zoneId] ?? { sindsMs: nu, voor } },
      // Een tik van de bewoner telt ook na een uitval, en na een stop in Home Assistant.
      verder: randomBytes(4).toString('hex'),
      ...(r.uitval?.door === 'sunarc' ? { uitval: null } : {}),
    });
    if (!r.kamers[zoneId]) await this.#schrijf({ tMs: nu, zone: zoneId, soort: 'aan' });
    runner.beginSchoon(zone.actuatorIds);
    this.#b.teken()?.kijk();
  }

  /** De bewoner stopt het regelen in deze kamers: eerst terugzetten, dan loslaten. */
  async zetUit(zones: readonly string[] = Object.keys(this.#b.store.current.kamers)): Promise<readonly string[]> {
    const doe = zones.filter((z) => this.aan(z));
    if (doe.length === 0) return [];
    const ids = this.#apparatenVan(doe);
    for (const id of ids) this.#los.add(id);
    try {
      // Een ronde die al loopt, maakt eerst af wat onderweg is; daarna stuurt hij hier niets meer.
      await this.#bezig;
      return await this.#laatLos(doe, ids);
    } finally {
      for (const id of ids) this.#los.delete(id);
    }
  }

  async #laatLos(doe: readonly string[], ids: readonly string[]): Promise<readonly string[]> {
    const nu = this.#nu();
    // Na een uitval zijn ze al teruggezet.
    const live = doe.filter((z) => this.#b.store.current.live.includes(z));
    const mislukt = live.length > 0 ? await this.#zetTerug(this.#apparatenVan(live)) : [];
    const r = this.#b.store.current;
    const zonder = <T,>(x: Readonly<Record<string, T>>, weg: readonly string[]) => Object.fromEntries(Object.entries(x).filter(([k]) => !weg.includes(k)));
    const kamers = zonder(r.kamers, doe);
    await this.#b.store.zet({
      kamers,
      live: r.live.filter((z) => !doe.includes(z)),
      gestuurd: zonder(r.gestuurd, ids),
      hand: zonder(r.hand, ids),
      ...(Object.keys(kamers).length === 0 ? { uitval: null } : {}),
    });
    for (const zone of doe) await this.#schrijf({ tMs: nu, zone, soort: 'uit' });
    this.#b.runner()?.beginSchoon(ids);
    this.#b.teken()?.kijk();
    return mislukt;
  }

  /** Na een uitval die niet vanzelf verdergaat: de bewoner zet het weer aan. */
  async verder(): Promise<void> {
    const r = this.#b.store.current;
    await this.#b.store.zet({ verder: randomBytes(4).toString('hex'), hervat: null, ...(r.uitval?.door === 'sunarc' ? { uitval: null } : {}) });
    this.#b.teken()?.kijk();
  }

  /** Loopt er een proef in deze kamer? */
  proefLoopt(zoneId: string): boolean {
    return this.#proef?.zone === zoneId;
  }

  /**
   * De proef met het vangnet: Home Assistant verzet elk apparaat van de kamer een
   * halve graad en zet het daarna terug. Wat uit staat, blijft uit.
   */
  begeleidProef(zoneId: string): 'begonnen' | 'bezig' | 'aan' | 'geen-vangnet' | 'onbereikbaar' {
    const runner = this.#b.runner();
    const zone = runner?.config.zones.find((z) => z.id === zoneId);
    if (this.#proef) return 'bezig';
    if (this.aan(zoneId)) return 'aan';
    const t = this.#b.teken();
    if (!runner || !zone || t?.integratie == null || t.contactMs == null || this.#nu() - t.contactMs > MIN) return 'geen-vangnet';
    const apparaten: { entiteit: string; doe: TerugDoe }[] = [];
    for (const id of zone.actuatorIds) {
      const e = runner.config.actuators.find((a) => a.id === id)!.ref.id;
      const s = this.#b.staat(e);
      if (!bereikbaar(s)) return 'onbereikbaar';
      const c = getal(s.attributes['temperature']);
      const stap = Math.max(0.5, getal(s.attributes['target_temp_step']) ?? 0.5);
      // Op Eco neemt een thermostaat geen temperatuur aan: dan alleen of de opdracht aankomt (besluit 452).
      if (s.state === 'off' || c == null || opEco(s)) apparaten.push({ entiteit: e, doe: { stand: s.state === 'off' ? 'off' : s.state } as TerugDoe });
      else {
        const lager = opStap(s, c - stap);
        apparaten.push({ entiteit: e, doe: { doelC: Math.abs(lager - c) >= MARGE_C ? lager : opStap(s, c + stap) } });
      }
    }
    this.#proef = { id: randomBytes(6).toString('hex'), zone: zoneId, sindsMs: this.#nu(), apparaten };
    t.kijk();
    return 'begonnen';
  }

  async #volgProef(): Promise<void> {
    const p = this.#proef;
    if (!p) return;
    const uit = this.#b.teken()?.integratie?.proef;
    const klaar = uit?.id === p.id;
    if (!klaar && this.#nu() - p.sindsMs < PROEF_MS) return;
    this.#proef = null;
    await this.#b.store.zet({
      proeven: { ...this.#b.store.current.proeven, [p.zone]: { id: p.id, opMs: this.#nu(), goed: klaar && uit.goed, mislukt: klaar ? uit.mislukt : p.apparaten.map((a) => a.entiteit) } },
    });
    this.#b.teken()?.kijk();
  }

  /* ------------------------------------------------------------ met de hand */

  /** Hoort dit klimaatapparaat bij een kamer die SunArc regelt? Dan gaat de hand direct. */
  handVan(entiteit: string): Actuator | null {
    const a = this.#b.runner()?.config.actuators.find((x) => x.ref.id === entiteit);
    return a && this.geregeld.has(a.id) ? a : null;
  }

  /** Het blad van elk apparaat dat SunArc regelt: wat er kan, en wat er met de hand loopt. */
  handStanden(): HandStand[] {
    const config = this.#b.runner()?.config;
    const mode = config ? (this.#mode ?? 'dag') : 'dag';
    const loopt = this.handTerug;
    return (config?.actuators ?? []).flatMap((a): HandStand[] => {
      const t = this.geregeld.has(a.id) ? this.#b.staat(a.ref.id) : undefined;
      if (!t) return [];
      const zone = config!.zones.find((z) => z.actuatorIds.includes(a.id))!;
      const kent = lijst(t.attributes['hvac_modes']);
      const nu = getal(t.attributes['temperature']);
      const basis = { min: getal(t.attributes['min_temp']) ?? a.capabilities.setpointRange[0], max: getal(t.attributes['max_temp']) ?? a.capabilities.setpointRange[1], stap: getal(t.attributes['target_temp_step']) || 0.5, via: 'direct' as const, niet: null };
      const doel = doelenOp(zone, mode, this.#nu(), config!.timezone);
      const warm = verwarmStand({ modi: () => kent }, a);
      const modi: HandModusStand[] = [
        ...(warm ? [{ modus: 'verwarmen' as const, doelC: t.state === warm && nu != null ? nu : (doel.heat ?? 20), standaardC: doel.heat ?? null, ...basis }] : []),
        ...(a.capabilities.canCool && kent.includes('cool') ? [{ modus: 'koelen' as const, doelC: t.state === 'cool' && nu != null ? nu : (doel.cool ?? 24), standaardC: doel.cool ?? null, ...basis }] : []),
      ];
      if (modi.length === 0) return [];
      const h = loopt.find((x) => x.id === a.ref.id);
      const standen = standenVan(t as Parameters<typeof standenVan>[0]);
      return [
        {
          id: a.ref.id,
          geregeld: true,
          modi,
          ...(standen.length ? { standen } : {}),
          hvac: t.state,
          nuC: getal(t.attributes['current_temperature']),
          vochtPct: getal(t.attributes['current_humidity']),
          actief: h ? { modus: h.modus, doelC: h.gezet ?? null, totMs: h.totMs, ...(h.totDoel ? { totDoel: true } : {}) } : null,
        },
      ];
    });
  }

  /** Tot het doel: is het gehaald, dan regelt SunArc weer. */
  async #volgHand(): Promise<void> {
    for (const h of this.handTerug) {
      if (!h.totDoel || h.gezet == null) continue;
      const nu = getal(this.#b.staat(h.id)?.attributes['current_temperature']);
      // Een apparaat dat even niets weet, meldt 0: dat telt niet.
      if (nu && (h.modus === 'koelen' ? nu <= h.gezet : nu >= h.gezet)) await this.handKlaar(h.id);
    }
  }

  /** Weer automatisch: SunArc neemt het apparaat meteen weer over. */
  async handKlaar(entiteit: string): Promise<boolean> {
    const a = this.handVan(entiteit);
    const runner = this.#b.runner();
    if (!a || !runner) return false;
    const { [a.id]: was, ...rest } = this.#b.store.current.hand;
    if (was) await this.#b.store.zet({ hand: rest });
    const klaar = runner.geefTerug(entiteit) || was != null;
    if (klaar) await this.#schrijf({ tMs: this.#nu(), zone: this.zoneVan(a.id)!, soort: 'weer', apparaat: a.id });
    return klaar;
  }

  /** Weer automatisch voor een hele kamer (besluit 457): elk apparaat dat iemand zelf bijstelde. Of er iets terug te geven was. */
  async kamerKlaar(zoneId: string): Promise<boolean> {
    const runner = this.#b.runner();
    const ingrepen = runner?.ingrepenNu() ?? {};
    let terug = false;
    for (const a of runner?.config.actuators ?? []) {
      if (this.zoneVan(a.id) === zoneId && (ingrepen[a.id] || this.#b.store.current.hand[a.id])) terug = (await this.handKlaar(a.ref.id)) || terug;
    }
    return terug;
  }

  /** Met de hand in een kamer die SunArc regelt: direct naar het apparaat. Dit wacht nergens op. */
  async hand(entiteit: string, wat: { readonly modus: HandModus | HandStandModus | 'uit'; readonly doelC?: number; readonly totDoel?: boolean }, totMs: number): Promise<HandUitkomst> {
    const runner = this.#b.runner();
    const a = this.handVan(entiteit);
    const t = this.#b.staat(entiteit);
    const nu = this.#nu();
    if (!runner || !a || !bereikbaar(t)) return { ok: false, reden: 'dat apparaat is nu niet bereikbaar' };
    if (!(totMs > nu && totMs <= nu + HAND_MAX_MS)) return { ok: false, reden: 'tot wanneer ligt binnen een dag' };
    const kent = lijst(t.attributes['hvac_modes']);
    const los = wat.modus === 'drogen' || wat.modus === 'ventilator' ? HAND_HVAC[wat.modus] : null;
    const stand = los ?? (wat.modus === 'uit' ? 'off' : wat.modus === 'koelen' ? 'cool' : verwarmStand({ modi: () => kent }, a));
    if (stand == null || !kent.includes(stand)) return { ok: false, reden: 'dat kan dit apparaat niet' };
    const metDoel = wat.modus === 'verwarmen' || wat.modus === 'koelen';
    if (metDoel && getal(wat.doelC) == null) return { ok: false, reden: 'doelC is een getal' };
    const [min, max] = [getal(t.attributes['min_temp']) ?? a.capabilities.setpointRange[0], getal(t.attributes['max_temp']) ?? a.capabilities.setpointRange[1]];
    if (metDoel && (wat.doelC! < min || wat.doelC! > max)) return { ok: false, reden: `het doel gaat van ${min} tot ${max}` };
    const doelC = metDoel ? opStap(t, wat.doelC!) : null;
    // Eerst de boekhouding: dan stuurt SunArc er niet meer tussendoor.
    const setting: DeviceSetting = { action: wat.modus === 'verwarmen' ? 'heat' : wat.modus === 'koelen' ? 'cool' : 'off', setpointC: doelC };
    runner.neemOver(a.id, setting, totMs);
    runner.zelfGezet(a.id);
    const { [a.id]: _oud, ...rest } = this.#b.store.current.hand;
    const terug: HandTerug | null = wat.modus === 'uit' ? null : { id: entiteit, modus: wat.modus, direct: true, geregeld: true, ...(los ? { hvac: los } : {}), ...(doelC == null ? {} : { gezet: doelC, ...(wat.totDoel ? { totDoel: true } : {}) }), totMs };
    await this.#b.store.zet({ hand: terug ? { ...rest, [a.id]: terug } : rest });
    await this.#bewaarGestuurd(a.id, null);
    try {
      if (t.state !== stand) await this.#b.zet(entiteit, 'set_hvac_mode', { hvac_mode: stand });
      if (doelC != null) for (const x of terugStappen({ doelC }, t)) await this.#b.zet(entiteit, x.dienst, x.data);
    } catch (e) {
      // Niet gelukt: dan heeft de bewoner hem ook niet overgenomen.
      runner.geefTerug(entiteit);
      await this.#b.store.zet({ hand: rest });
      throw e;
    }
    await this.#volgIngrepen(runner);
    this.#b.teken()?.kijk();
    return { ok: true, doelC, totMs };
  }
}
