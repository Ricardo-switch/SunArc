/*
 * Verwarmen in een ruimte buiten (besluit 432, schets tuinhuis-schets.js): een
 * tuinhuis, schuur, tuinkamer of losse garage met een eigen kachel. Hoort niet
 * bij de regeling, het budget of de wintertest. Dit bestand houdt bij:
 *
 *  - **Klaar om**: de bewoner zegt hoe laat het warm moet zijn en tot hoe laat;
 *    de dienst rekent terug wanneer de kachels aan moeten en zet ze zelf aan;
 *  - **hoe snel** het er warm en weer koud wordt, geleerd uit elke keer dat de
 *    kachels aan staan, apart van wat het huis leert (thermisch.ts);
 *  - **de beurten**: wanneer het aan was, voor Vandaag;
 *  - **meldingen** aan wie hem aanzette: als de kachels vanzelf aangaan, en een
 *    kwartier voor het eind, met Nog een uur en Nu uit;
 *  - of de ruimte op **Vandaag** staat: als er iets gebeurt, altijd of nooit.
 *
 * Aan en uit gaat door dezelfde deur als met de hand (`hand.ts`), met hetzelfde
 * eind. Nooit langer dan zes uur achter elkaar: er staat vaak niemand bij.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import type { HandTerug, HandUitkomst } from './hand.js';
import type { OutsideKind } from './layout.js';

export const BUITEN_BESTAND = 'buitenklimaat.json';

/** Buiten, maar dicht: hier kan het warm blijven (besluit 432). De rest is open lucht of een dak op palen. */
export const DICHTE_SOORTEN: ReadonlySet<OutsideKind> = new Set<OutsideKind>(['tuinhuis', 'garage']);

const MIN = 60_000;
const UUR = 60 * MIN;
const KWARTIER = 15 * MIN;
/** Zo lang mogen de kachels achter elkaar aan. */
export const BUITEN_MAX_MS = 6 * UUR;
/** Zo vroeg begint Klaar om hooguit. */
export const VROEGST_MS = 4 * UUR;
/** Zo lang voor het eind komt de melding. */
export const VOORAF_MS = KWARTIER;
/** Klaar om kan tot een week vooruit. */
export const VOORUIT_MS = 7 * 24 * UUR;
/** Zo lang bewaart hij de beurten. */
const ONTHOUD_MS = 60 * 24 * UUR;

/** Nog niets geleerd: een kleine houten ruimte met een paar kilowatt. Graden per uur, en per uur per graad verschil. */
export const GOK = { perUur: 10, k: 0.36 } as const;

export type OpVandaag = 'gebeurt' | 'altijd' | 'nooit';
export const OP_VANDAAG: readonly OpVandaag[] = ['gebeurt', 'altijd', 'nooit'];

/** Een dichte ruimte buiten, zoals het huis hem kent. */
export interface BuitenRuimte {
  readonly id: string;
  readonly naam: string;
  readonly soort: OutsideKind;
  readonly temperatuurC: number | null;
  readonly meter: string | null;
  /** De klimaatapparaten die er staan. */
  readonly klimaat: readonly { readonly id: string; readonly naam: string }[];
}

interface HuisKamer {
  readonly id: string;
  readonly naam: string;
  readonly buiten: { readonly soort: OutsideKind } | null;
  readonly temperatuurC: number | null;
  readonly gemetenDoor?: string | null;
  readonly apparaten: readonly { readonly id: string; readonly naam: string; readonly soort: string }[];
}

/** De dichte ruimtes buiten waar iets staat dat verwarmt of koelt; de meter mag nog missen. */
export function dichteRuimtes(etages: readonly { readonly ruimtes: readonly HuisKamer[] }[]): BuitenRuimte[] {
  return etages.flatMap((e) => e.ruimtes).flatMap((r) => {
    if (!r.buiten || !DICHTE_SOORTEN.has(r.buiten.soort)) return [];
    const klimaat = r.apparaten.filter((a) => a.soort === 'klimaat' && a.id.startsWith('climate.')).map((a) => ({ id: a.id, naam: a.naam }));
    return klimaat.length ? [{ id: r.id, naam: r.naam, soort: r.buiten.soort, temperatuurC: r.temperatuurC, meter: r.gemetenDoor ?? null, klimaat }] : [];
  });
}

/** Hoe het er warm en koud wordt: graden per uur met de kachels aan, en hoe snel het wegloopt. */
export interface Model {
  readonly perUur: number;
  readonly k: number;
}

/**
 * Hoe lang het duurt van `van` naar `doel`, in ms, met buiten `buitenC`. Null
 * als de kachels het niet halen: dan houdt het buiten ze op een lagere graad.
 */
export function opwarmMs(van: number, doel: number, buitenC: number, m: Model): number | null {
  if (van >= doel) return 0;
  const hoogst = buitenC + m.perUur / m.k;
  if (hoogst - doel < 0.3) return null;
  return (Math.log((hoogst - van) / (hoogst - doel)) / m.k) * UUR;
}

/** De temperatuur na `ms` zonder kachels. */
export const naAfkoelen = (van: number, buitenC: number, k: number, ms: number): number => buitenC + (van - buitenC) * Math.exp((-k * ms) / UUR);

export interface Begin {
  readonly beginMs: number;
  /** Of het doel op tijd gehaald wordt. */
  readonly haalt: boolean;
}

/**
 * Wanneer de kachels aan moeten om op `klaarMs` op `doel` te zijn. Met wat
 * speling: een tiende erbij als het geleerd is, een vijfde als het nog een gok is.
 */
export function beginVoor(i: { readonly nuMs: number; readonly klaarMs: number; readonly doelC: number; readonly nuC: number; readonly buitenC: number; readonly model: Model; readonly geleerd: boolean }): Begin {
  let begin = i.klaarMs;
  let duur: number | null = 0;
  // Tot het begin koelt het nog af; een paar keer rekenen en het staat stil.
  for (let n = 0; n < 6; n++) {
    const dan = naAfkoelen(i.nuC, i.buitenC, i.model.k, Math.max(0, begin - i.nuMs));
    duur = opwarmMs(dan, i.doelC, i.buitenC, i.model);
    if (duur == null) break;
    begin = i.klaarMs - Math.min(VROEGST_MS, duur * (i.geleerd ? 1.1 : 1.2));
  }
  if (duur == null) return { beginMs: Math.max(i.nuMs, i.klaarMs - VROEGST_MS), haalt: false };
  const beginMs = Math.max(i.nuMs, begin);
  return { beginMs, haalt: duur <= VROEGST_MS && i.klaarMs - beginMs >= duur - MIN };
}

export interface BuitenPlan {
  /** Het klimaatapparaat. */
  readonly id: string;
  readonly kamer: string;
  readonly doelC: number;
  readonly voor: string | null;
  readonly klaarMs: number;
  readonly uitMs: number;
  /** Het account van wie het vroeg; null vanaf de wand. */
  readonly door: string | null;
  /** De kachels staan er al voor aan, sinds dan. */
  readonly begonnenMs?: number;
  /** Sinds dan had hij aan gemoeten, maar past het niet bij de hoofdzekering (besluit 450). */
  readonly wachtMs?: number;
}

export interface Beurt {
  readonly id: string;
  readonly kamer: string;
  readonly vanMs: number;
  /** Null zolang hij aan staat. */
  readonly totMs: number | null;
  readonly doelC: number | null;
}

/** Een geleerde waarde, met hoe vaak. */
interface Geleerd {
  readonly v: number;
  readonly n: number;
}
interface Leer {
  readonly k?: Geleerd;
  /** Per keuze van de kachel: graden per uur, en watt. */
  readonly voor: Readonly<Record<string, { readonly perUur?: Geleerd; readonly watt?: Geleerd }>>;
}

interface Bewaard {
  plannen: BuitenPlan[];
  beurten: Beurt[];
  leer: Record<string, Leer>;
  opVandaag: Record<string, OpVandaag>;
  /** Wie hem nu aan heeft, en voor welk eind er al een melding was. */
  nu: Record<string, { door: string | null; gemeldTotMs?: number }>;
}

/** Een nieuwe meting erbij: eerst het gewone gemiddelde, later telt wat pas gebeurde zwaarder. */
function bij(was: Geleerd | undefined, v: number): Geleerd {
  const n = (was?.n ?? 0) + 1;
  const deel = Math.max(1 / n, 0.12);
  return { v: was ? was.v + (v - was.v) * deel : v, n };
}

interface Toestand {
  readonly state: string;
  readonly attributes: Readonly<Record<string, unknown>>;
}

/** De deur van met de hand, voor zover dit bestand hem nodig heeft. */
export interface BuitenHand {
  readonly zetLos: (id: string, doelC: number, voor: string | null, totMs: number) => Promise<HandUitkomst>;
  readonly uitLos: (id: string) => Promise<void>;
  readonly terugzetten: readonly HandTerug[];
  readonly klaar: () => Promise<void>;
}

export type BuitenMelding =
  | { readonly soort: 'aan'; readonly id: string; readonly kamer: string; readonly doelC: number; readonly klaarMs: number; readonly uitMs: number; readonly door: string | null; /** Hij wachtte op de hoofdzekering, en is niet meer op tijd warm. */ readonly laat?: true }
  | { readonly soort: 'wacht'; readonly id: string; readonly kamer: string; readonly huisW: number; readonly straksW: number; readonly kanW: number; readonly uitMs: number; readonly door: string | null }
  | { readonly soort: 'eind'; readonly id: string; readonly kamer: string; readonly nuC: number | null; readonly straksC: number | null; readonly uitMs: number; readonly langer: boolean; readonly door: string | null };

export interface BuitenDeur {
  readonly ruimtes: () => readonly BuitenRuimte[];
  readonly state: (id: string) => Toestand | undefined;
  readonly buitenC: () => number | null;
  /** Null zonder open deuren (besluit 309): dan kijkt de dienst alleen mee. */
  readonly hand: BuitenHand | null;
  /** De klimaatapparaten die met de hand kunnen, buiten de regeling (besluit 319). */
  readonly kanHand: () => readonly string[];
  /** Hoeveel de kachels samen nemen, in W; null zonder meter. */
  readonly wattVan?: (id: string) => number | null;
  /** Hoeveel er nu door de hoofdzekering gaat, en wat die aankan; null als dat niet te meten is. */
  readonly aansluiting?: () => AansluitingNu | null;
  readonly meld: (m: BuitenMelding) => Promise<void>;
  readonly nu?: () => number;
  readonly map: string | null;
}

/** De hoofdzekering nu, in W bij 230 V. Bij drie fasen de drukste: op welke fase de kachels zitten, weet SunArc niet. */
export interface AansluitingNu {
  /** Negatief als er stroom terug het net op gaat. */
  readonly huisW: number;
  readonly kanW: number;
  /** Zoveel blijft SunArc eronder als het zelf iets aanzet. */
  readonly margeW: number;
  readonly fasen: number;
}

/** Wat de kachels vragen, en of dat nu past (besluit 450). */
export interface BuitenStroom {
  /** Gemeten, als hij nu aan staat met deze keuze. */
  readonly nuW: number | null;
  /** Geleerd voor deze keuze; null als hij zo nog niet aan stond. */
  readonly vraagtW: number | null;
  /** Past het erbij; null als dat niet te zeggen is, of als hij al zo aan staat. */
  readonly past: boolean | null;
  readonly huisW: number | null;
  readonly straksW: number | null;
  readonly kanW: number | null;
  readonly fasen: number | null;
}

/** De schatting voor het blad. */
export interface Schatting {
  readonly beginMs: number;
  /** Wanneer het doel er is; null als het niet lukt. */
  readonly klaarMs: number | null;
  readonly uitMs: number;
  readonly haalt: boolean;
  readonly geleerd: boolean;
  /** Het eind kwam naar voren omdat de kachels hooguit zes uur aan mogen. */
  readonly ingekort: boolean;
  /** Al warm genoeg. */
  readonly alWarm: boolean;
  readonly kwh: number | null;
}

/** Een monster waarin de kachels de hele tijd hetzelfde deden. */
interface Venster {
  readonly vanMs: number;
  readonly vanC: number;
  readonly stookt: boolean;
  readonly voor: string;
  wattSom: number;
  wattN: number;
}

const GEEN = '-';

export class BuitenKlimaat {
  readonly #d: BuitenDeur;
  #b: Bewaard = { plannen: [], beurten: [], leer: {}, opVandaag: {}, nu: {} };
  #laden: Promise<void> | null = null;
  readonly #venster = new Map<string, Venster>();
  #bezig = false;

  constructor(d: BuitenDeur) {
    this.#d = d;
  }

  #nu(): number {
    return this.#d.nu?.() ?? Date.now();
  }

  /** De dichte ruimtes buiten met iets dat verwarmt of koelt. */
  ruimtes(): readonly BuitenRuimte[] {
    return this.#d.ruimtes();
  }

  /** Mag de ruimte op Vandaag staan: dicht, met een meter, en met iets dat verwarmt of koelt. */
  kanOpVandaag(): readonly BuitenRuimte[] {
    return this.#d.ruimtes().filter((r) => r.temperatuurC != null);
  }

  /** Mag SunArc dit apparaat aan en uit zetten? */
  magHand(id: string): boolean {
    return this.#d.hand != null && this.#d.kanHand().includes(id);
  }

  /** De stand van een apparaat in Home Assistant. */
  toestand(id: string): Toestand | undefined {
    return this.#d.state(id);
  }

  opVandaag(kamer: string): OpVandaag {
    return this.#b.opVandaag[kamer] ?? 'gebeurt';
  }

  async kiesOpVandaag(kamer: string, keuze: OpVandaag): Promise<boolean> {
    await this.klaar();
    if (!this.#d.ruimtes().some((r) => r.id === kamer)) return false;
    this.#b.opVandaag = { ...this.#b.opVandaag, [kamer]: keuze };
    await this.#bewaar();
    return true;
  }

  /** De beurten van een ruimte in een stuk tijd; wat nu loopt, loopt tot nu. */
  beurten(kamer: string, vanMs: number, totMs: number): { vanMs: number; totMs: number; doelC: number | null; loopt: boolean }[] {
    const nu = this.#nu();
    return this.#b.beurten
      .filter((x) => x.kamer === kamer && x.vanMs < totMs && (x.totMs ?? nu) >= vanMs)
      .map((x) => ({ vanMs: x.vanMs, totMs: x.totMs ?? nu, doelC: x.doelC, loopt: x.totMs == null }));
  }

  plan(id: string): BuitenPlan | null {
    return this.#b.plannen.find((p) => p.id === id) ?? null;
  }

  /** Staat de ruimte op Vandaag voor dit stuk tijd: de keuze, en of er iets gebeurt. */
  tonen(kamer: string, vanMs: number, totMs: number): boolean {
    const keuze = this.opVandaag(kamer);
    if (keuze !== 'gebeurt') return keuze === 'altijd';
    if (this.beurten(kamer, vanMs, totMs).length) return true;
    return this.#b.plannen.some((p) => p.kamer === kamer && p.uitMs > vanMs && (p.begonnenMs ?? this.beginVan(p)?.beginMs ?? p.klaarMs) < totMs);
  }

  /** Wat er geleerd is over een ruimte met deze keuze van de kachel. */
  model(kamer: string, voor: string | null): Model & { readonly geleerd: boolean; readonly kGeleerd: boolean; readonly watt: number | null; readonly keer: number } {
    const l = this.#b.leer[kamer];
    const v = l?.voor[voor ?? GEEN];
    const geleerd = (v?.perUur?.n ?? 0) >= 2;
    return { perUur: v?.perUur && geleerd ? v.perUur.v : GOK.perUur, k: (l?.k?.n ?? 0) >= 2 ? l!.k!.v : GOK.k, kGeleerd: (l?.k?.n ?? 0) >= 2, geleerd, watt: v?.watt ? v.watt.v : null, keer: v?.perUur?.n ?? 0 };
  }

  #kamerVan(id: string): BuitenRuimte | null {
    return this.#d.ruimtes().find((r) => r.klimaat.some((k) => k.id === id)) ?? null;
  }

  #nuC(id: string): number | null {
    const c = this.#d.state(id)?.attributes['current_temperature'];
    return typeof c === 'number' ? c : (this.#kamerVan(id)?.temperatuurC ?? null);
  }

  /** Wanneer een plan begint; null zonder temperatuur binnen of buiten. */
  beginVan(p: Pick<BuitenPlan, 'id' | 'kamer' | 'doelC' | 'voor' | 'klaarMs'>): Begin | null {
    const nuC = this.#nuC(p.id);
    const buitenC = this.#d.buitenC();
    if (nuC == null || buitenC == null) return null;
    const m = this.model(p.kamer, p.voor);
    return beginVoor({ nuMs: this.#nu(), klaarMs: p.klaarMs, doelC: p.doelC, nuC, buitenC, model: m, geleerd: m.geleerd });
  }

  /** Wanneer een plan echt uitgaat: hooguit zes uur na het begin, en zolang het nog niet loopt is dat een schatting. */
  uitVan(p: BuitenPlan): number {
    const begin = p.begonnenMs ?? this.beginVan(p)?.beginMs;
    return begin == null ? p.uitMs : Math.min(p.uitMs, begin + BUITEN_MAX_MS);
  }

  /**
   * Wat de kachels vragen met deze keuze, en of de hoofdzekering dat nu aankan
   * (besluit 450). Null zonder stroommeter. `marge` is voor als SunArc hem zelf
   * aanzet: dan blijft er wat ruimte over, net als bij de regeling.
   */
  stroom(id: string, voor: string | null, marge = false): BuitenStroom | null {
    const kamer = this.#kamerVan(id);
    const s = this.#d.state(id);
    if (!kamer || !s) return null;
    const meterW = this.#d.wattVan?.(id) ?? null;
    const keuze = typeof s.attributes['preset_mode'] === 'string' ? (s.attributes['preset_mode'] as string) : null;
    const geleerd = this.model(kamer.id, voor ?? keuze).watt;
    if (meterW == null && geleerd == null) return null;
    const vraagtW = geleerd == null ? null : Math.round(geleerd / 10) * 10;
    const aan = !['off', 'unavailable', 'unknown'].includes(s.state);
    const zo = aan && (voor == null || voor === keuze);
    const a = this.#d.aansluiting?.() ?? null;
    // Staat hij al aan met een andere keuze, dan telt alleen wat erbij komt.
    const straksW = a == null || vraagtW == null || zo ? null : Math.round(a.huisW + Math.max(0, vraagtW - (aan ? (meterW ?? 0) : 0)));
    return {
      nuW: zo && meterW != null ? Math.max(0, Math.round(meterW)) : null,
      vraagtW,
      past: straksW == null ? null : straksW <= a!.kanW - (marge ? a!.margeW : 0),
      huisW: a == null ? null : Math.round(a.huisW),
      straksW,
      kanW: a?.kanW ?? null,
      fasen: a?.fasen ?? null,
    };
  }

  /** Voor het blad: wanneer het warm is als je nu aanzet, of wanneer de kachels aangaan voor Klaar om. */
  async schat(id: string, doelC: number, voor: string | null, uitMs: number, klaarMs: number | null): Promise<Schatting | null> {
    await this.klaar();
    const kamer = this.#kamerVan(id);
    const nuC = this.#nuC(id);
    const buitenC = this.#d.buitenC();
    if (!kamer || nuC == null || buitenC == null) return null;
    const nuMs = this.#nu();
    const m = this.model(kamer.id, voor);
    const b = klaarMs != null ? beginVoor({ nuMs, klaarMs, doelC, nuC, buitenC, model: m, geleerd: m.geleerd }) : { beginMs: nuMs, haalt: true };
    const vanC = naAfkoelen(nuC, buitenC, m.k, b.beginMs - nuMs);
    const duur = opwarmMs(vanC, doelC, buitenC, m);
    const eind = Math.min(uitMs, b.beginMs + BUITEN_MAX_MS);
    const warmMs = duur == null ? null : b.beginMs + duur;
    // Stroom: vol tot het doel, en daarna alleen wat er wegloopt.
    const warmUur = Math.max(0, Math.min(eind, warmMs ?? eind) - b.beginMs) / UUR;
    const houdUur = Math.max(0, eind - b.beginMs) / UUR - warmUur;
    const deel = Math.max(0, Math.min(1, (m.k * (doelC - buitenC)) / m.perUur));
    return {
      beginMs: b.beginMs,
      klaarMs: warmMs != null && warmMs <= eind ? warmMs : null,
      uitMs: eind,
      haalt: b.haalt && warmMs != null && warmMs <= eind,
      geleerd: m.geleerd,
      ingekort: eind < uitMs,
      alWarm: duur === 0,
      kwh: m.watt == null ? null : Math.round((m.watt / 1000) * (warmUur + houdUur * deel) * 10) / 10,
    };
  }

  /** Klaar om: bewaren; de ronde zet de kachels op tijd aan. Eén plan per apparaat. */
  async klaarOm(id: string, doelC: number, voor: string | null, klaarMs: number, uitMs: number, door: string | null): Promise<{ ok: true; plan: BuitenPlan } | { ok: false; reden: string }> {
    await this.klaar();
    const kamer = this.#kamerVan(id);
    const s = this.#d.state(id);
    const nu = this.#nu();
    if (!this.#d.hand || !kamer || !s || !this.#d.kanHand().includes(id)) return { ok: false, reden: 'dat apparaat kan dat niet' };
    if (!(klaarMs > nu && klaarMs <= nu + VOORUIT_MS)) return { ok: false, reden: 'klaar om ligt binnen een week' };
    if (!(uitMs > klaarMs && uitMs <= klaarMs + BUITEN_MAX_MS)) return { ok: false, reden: 'uit om is hooguit zes uur na klaar om' };
    const min = Number(s.attributes['min_temp'] ?? 5);
    const max = Number(s.attributes['max_temp'] ?? 30);
    if (!Number.isFinite(doelC) || doelC < min || doelC > max) return { ok: false, reden: `het doel gaat van ${min} tot ${max}` };
    const kan = Array.isArray(s.attributes['preset_modes']) ? (s.attributes['preset_modes'] as unknown[]) : [];
    if (voor != null && !kan.includes(voor)) return { ok: false, reden: 'die keuze kent het apparaat niet' };
    const plan: BuitenPlan = { id, kamer: kamer.id, doelC, voor, klaarMs, uitMs, door };
    this.#b.plannen = [...this.#b.plannen.filter((p) => p.id !== id), plan];
    await this.#bewaar();
    return { ok: true, plan };
  }

  /** Klaar om gaat niet door; staan de kachels er al voor aan, dan gaan ze uit. */
  async planWeg(id: string): Promise<boolean> {
    await this.klaar();
    const p = this.plan(id);
    if (!p) return false;
    if (p.begonnenMs != null) await this.uit(id);
    this.#b.plannen = this.#b.plannen.filter((x) => x.id !== id);
    await this.#bewaar();
    return true;
  }

  /** Nu aan, tot een tijd; hooguit zes uur na het begin van deze beurt. */
  async aan(id: string, doelC: number, voor: string | null, totMs: number, door: string | null): Promise<HandUitkomst> {
    await this.klaar();
    if (!this.#d.hand) return { ok: false, reden: 'verwarmen kan hier niet' };
    const tot = Math.min(totMs, this.#hooguit(id));
    const uit = await this.#d.hand.zetLos(id, doelC, voor, tot);
    if (!uit.ok) return uit;
    this.#b.nu = { ...this.#b.nu, [id]: { door } };
    this.#begint(id, uit.doelC);
    // Een plan dat hier middenin valt, is niet meer nodig.
    this.#b.plannen = this.#b.plannen.filter((p) => p.id !== id || (p.begonnenMs == null && (this.beginVan(p)?.beginMs ?? p.klaarMs) > tot));
    await this.#bewaar();
    return uit;
  }

  async uit(id: string): Promise<void> {
    await this.klaar();
    await this.#d.hand?.uitLos(id);
    this.#b.plannen = this.#b.plannen.filter((p) => p.id !== id || p.begonnenMs == null);
    this.#b.nu = Object.fromEntries(Object.entries(this.#b.nu).filter(([x]) => x !== id));
    await this.#bewaar();
  }

  /** De beurt begint nu, niet pas bij de volgende ronde: de zes uur tellen vanaf hier. */
  #begint(id: string, doelC: number | null): void {
    const kamer = this.#kamerVan(id);
    if (!kamer || this.#b.beurten.some((x) => x.id === id && x.totMs == null)) return;
    this.#b.beurten = [...this.#b.beurten, { id, kamer: kamer.id, vanMs: this.#nu(), totMs: null, doelC }];
  }

  /** Het laatste moment dat hij aan mag blijven: zes uur na het begin van deze beurt. */
  #hooguit(id: string): number {
    const loopt = this.#b.beurten.find((x) => x.id === id && x.totMs == null);
    return (loopt?.vanMs ?? this.#nu()) + BUITEN_MAX_MS;
  }

  /** Een knop onder de melding: nog een uur, of nu uit. Alleen als hij nog met de hand aan staat. */
  async knop(wat: 'langer' | 'uit', id: string): Promise<boolean> {
    await this.klaar();
    const t = this.#d.hand?.terugzetten.find((x) => x.id === id);
    if (!t) return false;
    if (wat === 'uit') {
      await this.uit(id);
      return true;
    }
    const door = this.#b.nu[id]?.door ?? null;
    const tot = Math.min(t.totMs + UUR, this.#hooguit(id));
    if (t.gezet == null || tot - t.totMs < 5 * MIN) return false;
    const r = await this.#d.hand!.zetLos(id, t.gezet, null, tot);
    if (!r.ok) return false;
    this.#b.nu = { ...this.#b.nu, [id]: { door } };
    this.#b.plannen = this.#b.plannen.map((p) => (p.id === id && p.begonnenMs != null ? { ...p, uitMs: tot } : p));
    await this.#bewaar();
    return true;
  }

  /** Elke minuut: leren, de beurten bijhouden, Klaar om op tijd aanzetten, en de meldingen. Geeft wat er mislukte. */
  async ronde(): Promise<{ gedaan: string[]; mislukt: { id: string; kamer: string; reden: string } | null }> {
    if (this.#bezig) return { gedaan: [], mislukt: null };
    this.#bezig = true;
    const gedaan: string[] = [];
    let mislukt: { id: string; kamer: string; reden: string } | null = null;
    try {
      await this.klaar();
      await this.#d.hand?.klaar();
      const nu = this.#nu();
      const ruimtes = this.#d.ruimtes();
      let anders = false;
      for (const r of ruimtes) for (const k of r.klimaat) anders = this.#kijk(r, k.id, nu) || anders;

      for (const p of [...this.#b.plannen]) {
        if (nu >= p.uitMs) {
          this.#b.plannen = this.#b.plannen.filter((x) => x !== p);
          anders = true;
          continue;
        }
        if (p.begonnenMs != null) {
          // Uitgezet, hier of in Home Assistant zelf: dan is het klaar.
          if (nu - p.begonnenMs > 3 * MIN && this.#d.state(p.id)?.state === 'off') {
            this.#b.plannen = this.#b.plannen.filter((x) => x !== p);
            anders = true;
          }
          continue;
        }
        const begin = this.beginVan(p)?.beginMs ?? p.klaarMs - 2 * UUR;
        if (nu < begin || !this.#d.hand) continue;
        const naam = ruimtes.find((r) => r.id === p.kamer)?.naam ?? p.kamer;
        // Past het niet bij wat er al draait (besluit 450): één melding, en elke minuut opnieuw kijken.
        const st = this.stroom(p.id, p.voor, true);
        if (st?.past === false) {
          if (p.wachtMs != null) continue;
          this.#b.plannen = this.#b.plannen.map((x) => (x === p ? { ...p, wachtMs: nu } : x));
          anders = true;
          gedaan.push(`${p.id} wacht: ${st.straksW} W past niet bij de hoofdzekering`);
          await this.#meld({ soort: 'wacht', id: p.id, kamer: naam, huisW: st.huisW!, straksW: st.straksW!, kanW: st.kanW!, uitMs: p.uitMs, door: p.door });
          continue;
        }
        const laat = p.wachtMs != null && this.beginVan(p)?.haalt !== true;
        try {
          const tot = Math.min(p.uitMs, Math.max(this.#hooguit(p.id), nu + MIN));
          const u = await this.#d.hand.zetLos(p.id, p.doelC, p.voor, tot);
          if (!u.ok) throw new Error(u.reden);
          const { wachtMs: _klaar, ...zonder } = p;
          this.#b.plannen = this.#b.plannen.map((x) => (x === p ? { ...zonder, uitMs: tot, begonnenMs: nu } : x));
          this.#b.nu = { ...this.#b.nu, [p.id]: { door: p.door } };
          this.#begint(p.id, u.doelC);
          anders = true;
          gedaan.push(`${p.id} aan voor klaar om`);
          await this.#meld({ soort: 'aan', id: p.id, kamer: naam, doelC: p.doelC, klaarMs: p.klaarMs, uitMs: tot, door: p.door, ...(laat ? { laat: true as const } : {}) });
        } catch (e) {
          mislukt = { id: p.id, kamer: naam, reden: (e as Error).message };
        }
      }

      for (const t of this.#d.hand?.terugzetten ?? []) {
        const r = ruimtes.find((x) => x.klimaat.some((k) => k.id === t.id));
        const over = t.totMs - nu;
        const was = this.#b.nu[t.id];
        // Alleen als hij nog aan staat, en niet als het geheel al korter dan een kwartier was gekozen.
        if (!r || over <= 0 || over > VOORAF_MS || was?.gemeldTotMs === t.totMs || this.#d.state(t.id)?.state === 'off') continue;
        const begin = this.#b.beurten.find((x) => x.id === t.id && x.totMs == null)?.vanMs ?? nu;
        this.#b.nu = { ...this.#b.nu, [t.id]: { door: was?.door ?? null, gemeldTotMs: t.totMs } };
        anders = true;
        if (t.totMs - begin < VOORAF_MS + 5 * MIN) continue;
        const nuC = this.#nuC(t.id);
        const buitenC = this.#d.buitenC();
        const straksC = nuC != null && buitenC != null ? naAfkoelen(nuC, buitenC, this.model(r.id, null).k, UUR) : null;
        await this.#meld({ soort: 'eind', id: t.id, kamer: r.naam, nuC, straksC, uitMs: t.totMs, langer: this.#hooguit(t.id) - t.totMs >= 5 * MIN, door: was?.door ?? null });
      }
      if (anders) await this.#bewaar();
    } finally {
      this.#bezig = false;
    }
    return { gedaan, mislukt };
  }

  /** Een melding die niet aankomt, houdt het verwarmen niet tegen. */
  async #meld(m: BuitenMelding): Promise<void> {
    await this.#d.meld(m).catch((e: unknown) => console.warn(`[buiten] melding lukte niet: ${(e as Error).message}`));
  }

  /** Eén apparaat: loopt er een beurt, en wat leert het? Waar als er iets te bewaren is. */
  #kijk(r: BuitenRuimte, id: string, nu: number): boolean {
    const s = this.#d.state(id);
    if (!s || s.state === 'unavailable' || s.state === 'unknown') {
      this.#venster.delete(id);
      return false;
    }
    let anders = false;
    const aan = s.state !== 'off';
    const doel = typeof s.attributes['temperature'] === 'number' ? (s.attributes['temperature'] as number) : null;
    const loopt = this.#b.beurten.find((x) => x.id === id && x.totMs == null);
    if (aan && !loopt) {
      this.#b.beurten = [...this.#b.beurten.filter((x) => (x.totMs ?? nu) > nu - ONTHOUD_MS), { id, kamer: r.id, vanMs: nu, totMs: null, doelC: doel }];
      anders = true;
    } else if (aan && loopt && loopt.doelC !== doel) {
      this.#b.beurten = this.#b.beurten.map((x) => (x === loopt ? { ...x, doelC: doel } : x));
      anders = true;
    } else if (!aan && loopt && nu - loopt.vanMs > 2 * MIN) {
      // De eerste minuten kan Home Assistant de nieuwe stand nog niet gemeld hebben.
      this.#b.beurten = this.#b.beurten.map((x) => (x === loopt ? { ...x, totMs: nu } : x));
      anders = true;
    }
    return this.#leer(r, id, s, nu, doel) || anders;
  }

  /**
   * Leren uit een kwartier waarin de kachels de hele tijd aan stonden (graden
   * per uur), of een half uur waarin ze uit waren en het afkoelde (hoe snel de
   * warmte wegloopt).
   */
  #leer(r: BuitenRuimte, id: string, s: Toestand, nu: number, doel: number | null): boolean {
    const c = this.#nuC(id);
    const buitenC = this.#d.buitenC();
    const actie = s.attributes['hvac_action'];
    if (c == null || buitenC == null || s.state === 'cool' || actie === 'cooling') {
      this.#venster.delete(id);
      return false;
    }
    const stookt = typeof actie === 'string' ? actie === 'heating' : s.state === 'heat' && doel != null && c < doel - 0.3;
    const voor = typeof s.attributes['preset_mode'] === 'string' ? (s.attributes['preset_mode'] as string) : GEEN;
    const w = this.#venster.get(id);
    const watt = stookt ? (this.#d.wattVan?.(id) ?? null) : null;
    const nieuw = (): void => {
      this.#venster.set(id, { vanMs: nu, vanC: c, stookt, voor, wattSom: 0, wattN: 0 });
    };
    if (!w || w.stookt !== stookt || w.voor !== voor || nu - w.vanMs > 2 * UUR) {
      nieuw();
      return false;
    }
    if (watt != null) {
      w.wattSom += watt;
      w.wattN++;
    }
    if (nu - w.vanMs < (stookt ? KWARTIER : 2 * KWARTIER)) return false;
    const perUur = ((c - w.vanC) * UUR) / (nu - w.vanMs);
    const verschil = (c + w.vanC) / 2 - buitenC;
    const l = this.#b.leer[r.id] ?? { voor: {} };
    let uit: Leer | null = null;
    if (stookt) {
      const p = perUur + this.model(r.id, null).k * verschil;
      const was = l.voor[voor];
      const w0 = w.wattN ? w.wattSom / w.wattN : null;
      if (p > 0.5 && p < 60) uit = { ...l, voor: { ...l.voor, [voor]: { ...was, perUur: bij(was?.perUur, p), ...(w0 != null && w0 > 50 ? { watt: bij(was?.watt, w0) } : {}) } } };
    } else if (verschil >= 4 && perUur < 0) {
      const k = -perUur / verschil;
      if (k > 0.02 && k < 3) uit = { ...l, k: bij(l.k, k) };
    }
    nieuw();
    if (!uit) return false;
    this.#b.leer = { ...this.#b.leer, [r.id]: uit };
    return true;
  }

  klaar(): Promise<void> {
    return (this.#laden ??= this.#lees());
  }

  async #lees(): Promise<void> {
    if (this.#d.map == null) return;
    try {
      const j = JSON.parse(await readFile(join(this.#d.map, BUITEN_BESTAND), 'utf8')) as Partial<Bewaard> | null;
      const ding = <T>(x: unknown): Record<string, T> => (typeof x === 'object' && x != null && !Array.isArray(x) ? (x as Record<string, T>) : {});
      this.#b = {
        plannen: (Array.isArray(j?.plannen) ? j.plannen : []).filter((p) => typeof p?.id === 'string' && typeof p.kamer === 'string' && [p.klaarMs, p.uitMs, p.doelC].every(Number.isFinite)),
        beurten: (Array.isArray(j?.beurten) ? j.beurten : []).filter((x) => typeof x?.id === 'string' && typeof x.kamer === 'string' && Number.isFinite(x.vanMs)),
        leer: Object.fromEntries(Object.entries(ding<Leer>(j?.leer)).filter(([, l]) => typeof l?.voor === 'object' && l.voor != null)),
        opVandaag: Object.fromEntries(Object.entries(ding<OpVandaag>(j?.opVandaag)).filter(([, v]) => OP_VANDAAG.includes(v))),
        nu: ding(j?.nu),
      };
    } catch {
      // Nog niets bewaard.
    }
  }

  async #bewaar(): Promise<void> {
    if (this.#d.map == null) return;
    const pad = join(this.#d.map, BUITEN_BESTAND);
    await bewaarVeilig(pad, `${JSON.stringify({ versie: 1, ...this.#b })}\n`, `${pad}.tmp`);
  }
}

/* ---------------------------------------------------------- op Vandaag */

export interface BuitenVooruit {
  readonly id: string;
  readonly naam: string;
  readonly reeks: readonly number[];
  readonly kaal: readonly number[];
  readonly aan: readonly { readonly vanMs: number; readonly totMs: number; readonly soort: 'verwarmt' }[];
  readonly verwarmt: { readonly id: string; readonly naam: string; readonly perUur: number; readonly geschat?: true } | null;
  readonly koelt: null;
  readonly doel: readonly (number | null)[];
  /** Wat er loopt of klaarstaat, voor de zin; null als er niets komt. */
  readonly buiten: { readonly k: number | null; readonly keer: number; readonly naam: string; readonly perUur: number | null; readonly doelC: number | null; readonly klaarMs: number | null; readonly beginMs: number | null; readonly uitMs: number | null };
}

/**
 * Hoe warm het er wordt tot het eind van Vandaag: per vijf minuten, met de
 * kachels aan volgens wat er loopt en wat klaarstaat, en los daarvan zonder.
 */
export function vooruitBuiten(i: {
  readonly id: string;
  readonly naam: string;
  readonly nuC: number;
  readonly vanMs: number;
  readonly totMs: number;
  readonly buitenC: (tMs: number) => number | null;
  readonly model: Model & { readonly geleerd: boolean; readonly kGeleerd: boolean; readonly keer: number };
  readonly apparaat: { readonly id: string; readonly naam: string };
  /** De tijden dat hij aan staat, met het doel. */
  readonly stukken: readonly { readonly vanMs: number; readonly totMs: number; readonly doelC: number }[];
  readonly klaarMs: number | null;
}): BuitenVooruit {
  const stap = 5 * MIN;
  const n = Math.max(1, Math.ceil((i.totMs - i.vanMs) / KWARTIER) + 1);
  const { perUur, k } = i.model;
  const reeks = [i.nuC];
  const kaal = [i.nuC];
  const doelOp = (t: number): number | null => i.stukken.find((s) => t >= s.vanMs && t < s.totMs)?.doelC ?? null;
  const doel: (number | null)[] = [doelOp(i.vanMs)];
  let T = i.nuC;
  let Tk = i.nuC;
  let buiten = i.nuC;
  for (let s = 0; s < (n - 1) * 3; s++) {
    const t = i.vanMs + s * stap;
    buiten = i.buitenC(t) ?? buiten;
    const d = doelOp(t);
    const f = Math.exp((-k * stap) / UUR);
    Tk = buiten + (Tk - buiten) * f;
    const hoogst = buiten + perUur / k;
    // Aan: naar het hoogste dat de kachels halen, en niet voorbij het doel. Uit, of al te warm: afkoelen.
    const af = buiten + (T - buiten) * f;
    T = d != null && T <= d ? Math.min(d, hoogst + (T - hoogst) * f) : d != null ? Math.max(d, af) : af;
    if ((s + 1) % 3 === 0) {
      reeks.push(Math.round(T * 10) / 10);
      kaal.push(Math.round(Tk * 10) / 10);
      doel.push(doelOp(t + stap));
    }
  }
  const eerste = i.stukken[0] ?? null;
  return {
    id: i.id,
    naam: i.naam,
    reeks,
    kaal,
    aan: i.stukken.map((s) => ({ vanMs: s.vanMs, totMs: s.totMs, soort: 'verwarmt' as const })),
    verwarmt: eerste ? { ...i.apparaat, perUur: Math.round(perUur * 10) / 10, ...(i.model.geleerd ? {} : { geschat: true as const }) } : null,
    koelt: null,
    doel,
    // Pas als het geleerd is: een schatting staat er niet als getal.
    buiten: { k: i.model.kGeleerd ? Math.round(k * 1000) / 1000 : null, keer: i.model.keer, naam: i.apparaat.naam, perUur: i.model.geleerd ? Math.round(perUur * 10) / 10 : null, doelC: eerste?.doelC ?? null, klaarMs: i.klaarMs, beginMs: eerste?.vanMs ?? null, uitMs: eerste?.totMs ?? null },
  };
}

/** Wat er bij een apparaat nog komt: wat nu loopt, en wat klaarstaat. */
export function buitenStukken(b: BuitenKlimaat, id: string, hand: readonly HandTerug[], nuMs: number): { stukken: { vanMs: number; totMs: number; doelC: number }[]; klaarMs: number | null } {
  const stukken: { vanMs: number; totMs: number; doelC: number }[] = [];
  const plan = b.plan(id);
  const s = b.toestand(id);
  const doel = Number(s?.attributes['temperature']);
  const loopt = s != null && s.state === 'heat' && Number.isFinite(doel);
  if (loopt) {
    const eind = hand.find((t) => t.id === id)?.totMs;
    // Zonder eind (in Home Assistant aangezet): een uur vooruit, meer weet SunArc niet.
    stukken.push({ vanMs: nuMs, totMs: Math.max(nuMs, eind ?? nuMs + UUR), doelC: doel });
  }
  if (plan && plan.begonnenMs == null) stukken.push({ vanMs: Math.max(nuMs, b.beginVan(plan)?.beginMs ?? plan.klaarMs), totMs: b.uitVan(plan), doelC: plan.doelC });
  return { stukken, klaarMs: plan && plan.klaarMs > nuMs && (plan.begonnenMs != null || !loopt) ? plan.klaarMs : null };
}
