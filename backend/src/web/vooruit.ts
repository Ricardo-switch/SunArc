/*
 * Vooruit kijken (besluit 405): wat SunArc per kamer zou doen tot morgen
 * 09:00, en hoe warm het dan wordt. Het thermisch model (besluit 231, 404)
 * rekent per vijf minuten vooruit vanaf de temperatuur van nu, met het weer
 * en de zon die verwacht worden, en met de comfortstanden per dagdeel zoals
 * de regeling ze kiest. Alleen om te tonen: de regeling gebruikt het niet.
 *
 * Per kamer telt één apparaat dat verwarmt: het hoofdapparaat, zoals de
 * regeling het gebruikt (besluit 417). De thermostaat van de ketel als die
 * er staat, anders het apparaat dat de regeling als hoofdapparaat heeft. Een
 * helper, zoals een airco die bij de cv helpt, telt naast een hoofdapparaat
 * niet: die springt alleen bij als de cv het niet redt of op zon, en dat
 * rekent dit niet vooruit. Heeft de kamer alleen een helper, dan verwarmt die
 * overdag, net als de regeling: bij voorverwarmen en 's nachts nooit. Een
 * radiatorknop telt niet, die doet alleen iets als de cv al brandt. Weet het
 * model nog niet hoe snel het hoofdapparaat verwarmt, dan rekent het met een
 * geschatte graad per uur. Koelen: met een hoofdapparaat dat koelt naar het
 * koeldoel, of met een helper alleen tot het plafond van Koelen van het net.
 * Zonder rollen in de configuratie: het apparaat dat het vaakst verwarmde of
 * koelde. Daarnaast: hoe de kamer zou lopen zonder dat apparaat, om te laten
 * zien wat het doet.
 *
 * Een kamer zonder apparaat dat SunArc kent, maar met een ritme van verwarmen
 * dat het niet ziet (besluit 406; een cv met een eigen thermostaat, of een
 * kamer met alleen een meter): die verwarmt zoals gewoonlijk, in de uren
 * waarin dat meestal zo was, naar hoe vaak. SunArc doet daar niets.
 */
import type { ActuatorRole, Mode, SiteConfig } from '../core/model.js';
import { opmaak } from '../core/opmaak.js';
import { doelenOp } from '../core/doelen.js';
import type { ThermischApparaat, ThermischRapport } from './thermisch.js';

const STAP_MS = 5 * 60_000;
const KWARTIER_MS = 15 * 60_000;

export interface VooruitApparaat {
  readonly id: string;
  readonly naam: string;
  readonly perUur: number;
  /** Nog niet geleerd: een geschatte graad per uur (besluit 417). */
  readonly geschat?: true;
  /** Een helper zonder hoofdapparaat in de kamer: verwarmt alleen overdag (besluit 417). */
  readonly helpt?: true;
}

export interface VooruitStuk {
  readonly vanMs: number;
  readonly totMs: number;
  /** Gewoonlijk: verwarmen dat SunArc niet stuurt, uit het ritme van de kamer (besluit 406). */
  readonly soort: 'verwarmt' | 'koelt' | 'gewoonlijk';
}

export interface VooruitZone {
  readonly id: string;
  readonly naam: string;
  /** Een kamer met alleen een meter (besluit 406). */
  readonly kamer?: true;
  /** Per kwartier, vanaf nu: de verwachte temperatuur. */
  readonly reeks: readonly number[];
  /** Per kwartier: zonder het apparaat dat verwarmt of koelt, of zonder het verwarmen van gewoonlijk. */
  readonly kaal: readonly number[];
  /** Wanneer SunArc het apparaat aan zou zetten. */
  readonly aan: readonly VooruitStuk[];
  readonly verwarmt: VooruitApparaat | null;
  readonly koelt: VooruitApparaat | null;
  /** Het doel per kwartier bij verwarmen, of null in een dagdeel zonder doel. */
  readonly doel: readonly (number | null)[];
}

export interface Vooruit {
  /** Het eerste kwartier: nu, naar beneden afgerond op een kwartier. */
  readonly vanMs: number;
  readonly totMs: number;
  readonly zones: readonly VooruitZone[];
}

export interface VooruitInvoer {
  readonly nuMs: number;
  readonly totMs: number;
  readonly config: Pick<SiteConfig, 'timezone' | 'schedule' | 'zones'> & { readonly actuators?: SiteConfig['actuators'] };
  readonly thermisch: ThermischRapport;
  /** De temperatuur nu, per zone; een kamer met alleen een meter als `kamer:` + id. */
  readonly temps: Readonly<Record<string, number | null>>;
  /** Buiten op een moment, in °C; null als het niet bekend is. */
  readonly buitenC: (tMs: number) => number | null;
  /** De verwachte zon op een moment, in W. */
  readonly zonW: (tMs: number) => number;
  /** De thermostaten die de ketel aanzetten, en de radiatorknoppen (besluit 377). */
  readonly cv?: { readonly ketel: readonly string[]; readonly knoppen: readonly string[] } | null;
  /** Is er iemand thuis? Anders geldt afwezig. */
  readonly thuis?: boolean;
}

/** Een uur van de dag telt als gewoonlijk verwarmd als het minstens zo vaak zo was. */
const GEWOONLIJK = 0.5;

/** Het uur van een moment in de tijdzone van het huis, met minuten als breuk. */
function uurIn(tMs: number, tijdzone: string): number {
  try {
    const p = opmaak('en-GB', { timeZone: tijdzone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(tMs));
    return Number(p.find((x) => x.type === 'hour')?.value ?? 0) + Number(p.find((x) => x.type === 'minute')?.value ?? 0) / 60;
  } catch {
    return new Date(tMs).getHours();
  }
}

/** Het dagdeel op een uur, zoals de regeling het kiest zonder lampen die de avond verlengen. */
export function dagdeelOp(uur: number, schedule: SiteConfig['schedule'], thuis = true): Mode {
  if (!thuis) return 'afwezig';
  const { preheatFromHour, dayFromHour, nightFromHour } = schedule;
  if (uur >= nightFromHour || uur < preheatFromHour) return 'nacht';
  if (uur < dayFromHour) return 'voorverwarmen';
  return 'dag';
}

/** Hoe snel een hoofdapparaat verwarmt dat het model nog niet kent, in graden per uur (besluit 417). */
export const GESCHAT_PER_UUR = 1;

/**
 * Het apparaat waarmee SunArc een kamer zou verwarmen of koelen, of null. Met
 * `rollen` (de rol per apparaat in de configuratie): het hoofdapparaat, en
 * nooit een helper (besluit 417).
 */
export function hoofdApparaat(
  apparaten: readonly ThermischApparaat[],
  stand: 'verwarmt' | 'koelt',
  cv?: VooruitInvoer['cv'],
  rollen?: ReadonlyMap<string, ActuatorRole> | null,
): VooruitApparaat | null {
  const knoppen = new Set(cv?.knoppen ?? []);
  const ketel = new Set(cv?.ketel ?? []);
  const geleerd = (a: ThermischApparaat) => a.perUur != null && (stand === 'verwarmt' ? a.perUur > 0 : a.perUur < 0);
  const kan = apparaten.filter((a) => a.stand === stand && !knoppen.has(a.id));
  const van = (a: ThermischApparaat): VooruitApparaat | null =>
    geleerd(a) ? { id: a.id, naam: a.naam, perUur: a.perUur! } : stand === 'verwarmt' ? { id: a.id, naam: a.naam, perUur: GESCHAT_PER_UUR, geschat: true } : null;
  const ketelApparaat = kan.find((a) => ketel.has(a.id));
  if (ketelApparaat) return van(ketelApparaat);
  if (rollen && kan.some((a) => rollen.has(a.id))) {
    const hoofd = kan.find((a) => rollen.get(a.id) === 'primary');
    return hoofd ? van(hoofd) : null;
  }
  const keuze = [...kan.filter(geleerd)].sort((a, b) => b.kwartieren - a.kwartieren)[0];
  return keuze ? van(keuze) : null;
}

export function vooruitKijken(i: VooruitInvoer): Vooruit {
  const vanMs = Math.floor(i.nuMs / KWARTIER_MS) * KWARTIER_MS;
  const n = Math.max(1, Math.ceil((i.totMs - vanMs) / KWARTIER_MS) + 1);
  // Het weer per stap, één keer: alle kamers delen het. Onbekend buiten: het laatst bekende.
  const stappen = Math.round(((n - 1) * KWARTIER_MS) / STAP_MS);
  const buiten: number[] = [];
  const zonKw: number[] = [];
  const modus: Mode[] = [];
  const uren: number[] = [];
  let laatst: number | null = null;
  for (let s = 0; s <= stappen; s++) {
    const t = vanMs + s * STAP_MS;
    laatst = i.buitenC(t) ?? laatst;
    buiten.push(laatst ?? Number.NaN);
    zonKw.push(Math.max(0, i.zonW(t)) / 1000);
    const uur = uurIn(t, i.config.timezone);
    modus.push(dagdeelOp(uur, i.config.schedule, i.thuis ?? true));
    uren.push(Math.floor(uur) % 24);
  }
  const zones: VooruitZone[] = [];
  for (const z of i.thermisch.zones) {
    const cfg = z.kamer ? null : i.config.zones.find((c) => c.id === z.id);
    const T0 = i.temps[z.id];
    if ((cfg == null && !z.kamer) || T0 == null || z.k == null || buiten.some((b) => Number.isNaN(b))) continue;
    const rollen = i.config.actuators ? new Map(i.config.actuators.map((a) => [a.id, a.role] as const)) : null;
    const hoofdVerwarmt = cfg ? hoofdApparaat(z.apparaten, 'verwarmt', i.cv, rollen) : null;
    const helper = cfg && rollen && !hoofdVerwarmt ? hoofdApparaat(z.apparaten, 'verwarmt', i.cv, null) : null;
    const verwarmt: VooruitApparaat | null = hoofdVerwarmt ?? (helper ? { ...helper, helpt: true } : null);
    // Koelen met een helper (besluit 417): alleen tot het plafond van Koelen van het net, zoals de regeling.
    const hoofdKoelt = cfg ? hoofdApparaat(z.apparaten, 'koelt', i.cv, rollen) : null;
    const plafond = cfg?.comfortMaxC ?? null;
    const koelt = hoofdKoelt ?? (cfg && rollen && plafond != null ? hoofdApparaat(z.apparaten, 'koelt', i.cv, null) : null);
    // Zonder apparaat dat verwarmt: het verwarmen van gewoonlijk, naar hoe vaak het in dat uur gebeurde.
    const ritme = verwarmt == null ? (z.verborgen ?? null) : null;
    const zon = z.zonPerKw ?? 0;
    const { onDelta, offDelta } = cfg?.hysteresis ?? { onDelta: 0, offDelta: 0 };
    let T = T0;
    let Tk = T0;
    let vraag: 'heat' | 'cool' | 'none' = 'none';
    const reeks: number[] = [T0];
    const kaal: number[] = [T0];
    const op = (s: number) => (cfg ? doelenOp(cfg, modus[s]!, vanMs + s * STAP_MS, i.config.timezone) : undefined);
    const doel: (number | null)[] = [op(0)?.heat ?? null];
    const aan: { vanMs: number; totMs: number; soort: VooruitStuk['soort'] }[] = [];
    for (let s = 0; s < stappen; s++) {
      const t = vanMs + s * STAP_MS;
      const sp = op(s);
      const warm = verwarmt && (!verwarmt.helpt || modus[s] === 'dag') ? (sp?.heat ?? null) : null;
      const koel = koelt ? (hoofdKoelt ? (sp?.cool ?? null) : plafond) : null;
      // Dezelfde drempels als de regeling (demandOf in core/context.ts).
      if (warm != null && (vraag === 'heat' ? T < warm + offDelta : T <= warm - onDelta)) vraag = 'heat';
      else if (koel != null && (vraag === 'cool' ? T > koel - offDelta : T >= koel + onDelta)) vraag = 'cool';
      else vraag = 'none';
      const kans = ritme && vraag === 'none' ? (ritme.uren[uren[s]!] ?? 0) : 0;
      const soort = vraag === 'heat' ? 'verwarmt' : vraag === 'cool' ? 'koelt' : kans >= GEWOONLIJK ? 'gewoonlijk' : null;
      if (soort) {
        const vorig = aan.at(-1);
        if (vorig && vorig.soort === soort && vorig.totMs === t) vorig.totMs = t + STAP_MS;
        else aan.push({ vanMs: t, totMs: t + STAP_MS, soort });
      }
      const basis = (x: number) => -z.k! * (x - buiten[s]!) + zon * zonKw[s]!;
      const extra = vraag === 'heat' ? verwarmt!.perUur : vraag === 'cool' ? koelt!.perUur : kans * (ritme?.perUur ?? 0);
      T += ((basis(T) + extra) * STAP_MS) / 3_600_000;
      Tk += (basis(Tk) * STAP_MS) / 3_600_000;
      if ((s + 1) % (KWARTIER_MS / STAP_MS) === 0) {
        reeks.push(Math.round(T * 100) / 100);
        kaal.push(Math.round(Tk * 100) / 100);
        doel.push(op(s + 1)?.heat ?? null);
      }
    }
    zones.push({ id: z.id, naam: z.naam, ...(z.kamer ? { kamer: true as const } : {}), reeks, kaal, aan, verwarmt, koelt, doel });
  }
  return { vanMs, totMs: vanMs + (n - 1) * KWARTIER_MS, zones };
}

/**
 * Buiten op een moment uit het weer per uur, tussen twee uren in rechte lijn.
 * Voor het eerste uur: de temperatuur van nu; na het laatste: het laatste.
 */
export function buitenUit(uren: readonly { readonly tMs: number; readonly buitenC: number | null }[], nuC: number | null): (tMs: number) => number | null {
  const punten = uren.filter((u) => u.buitenC != null) as { tMs: number; buitenC: number }[];
  return (tMs) => {
    if (!punten.length) return nuC;
    if (tMs <= punten[0]!.tMs) return nuC ?? punten[0]!.buitenC;
    for (let k = 1; k < punten.length; k++) {
      const b = punten[k]!;
      if (tMs <= b.tMs) {
        const a = punten[k - 1]!;
        return a.buitenC + ((b.buitenC - a.buitenC) * (tMs - a.tMs)) / (b.tMs - a.tMs);
      }
    }
    return punten.at(-1)!.buitenC;
  };
}

/** De zon op een moment uit kwartieren met een verwachting, in W; 0 erbuiten. */
export function zonUit(kwartieren: readonly { readonly tMs: number; readonly verwachtW: number }[]): (tMs: number) => number {
  return (tMs) => {
    for (const q of kwartieren) if (tMs >= q.tMs && tMs < q.tMs + KWARTIER_MS) return q.verwachtW;
    return 0;
  };
}
