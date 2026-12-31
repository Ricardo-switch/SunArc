/**
 * Hoe je huis warmte vasthoudt (besluit 231): het eerste deel van het
 * thermisch model (stap D, besluit 46), geleerd uit het beslislogboek.
 *
 * Per kwartier per zone de temperatuur, buiten, de zon en wat de apparaten
 * deden. Daaruit, per zone:
 *
 * - **Afkoelen:** stukken van minstens drie uur zonder zon en zonder dat er iets
 *   verwarmt of koelt. Newton: de helling is −k maal het verschil met buiten. Over
 *   het hele stuk gemeten, want per kwartier is de meter te grof (0,05°).
 * - **Zon:** overdag, niets aan: wat er na het afkoelen overblijft, per kW van
 *   de panelen.
 * - **Elk apparaat:** per keer dat alleen dat apparaat iets deed, van het
 *   kwartier ervoor tot een half uur erna (een radiator geeft na het branden nog
 *   warmte af): wat er na het afkoelen en de zon overblijft, per uur dat het
 *   draaide, per stand (verwarmen of koelen).
 *
 * Wat een apparaat doet, zegt het zelf (`doet` in het logboek): verwarmt, koelt
 * of wacht. Staat het uit, dan doet het niets, ook als
 * het nog "verwarmt" meldt (de Nest deed dat een hele nacht). Een radiatorknop
 * verwarmt alleen als de cv brandt (besluit 377). Meldt een apparaat niets, dan
 * telt het als het op verwarmen staat met een doel boven de kamer, of op koelen
 * met een doel eronder. Een warmer die geen merkbare warmte geeft, heet nog
 * onduidelijk in plaats van een getal dat niet klopt.
 *
 * Een open raam of deur (besluit 394) zegt niets over hoe het huis warmte
 * vasthoudt. Dat telt niet mee: als het logboek het weet, en als een kamer
 * in een kwartier hard zakt terwijl er het uur ervoor niets draaide.
 *
 * Een kamer met alleen een meter leert mee (besluit 406). Verwarmen dat SunArc
 * niet ziet (een cv met een eigen thermostaat) wordt een ritme per uur van de
 * dag; heeft een kamer zo'n ritme, dan leert het afkoelen buiten die uren.
 *
 * Alleen wereldbeeld, geen beleid (besluit 46): de regeling gebruikt het nog
 * niet. Het rekent elke nacht één keer op de achtergrond, en bewaart de
 * uitkomst naast het logboek.
 */

import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

import type { SiteConfig } from '../core/model.js';
import { findLogFiles, readMoments } from '../divergence/read.js';
import { KAMER, partsIn } from './today.js';
import { Sprongen, type GemetenVermogen } from './vermogen-meten.js';

export { KAMER };

const KWARTIER = 15 * 60_000;
/** Zoveel dagen terug: een huis verandert (de ventilatie), en lezen kost tijd. */
export const TERUG_DAGEN = 180;
/** Een rustig stuk is minstens zo lang, in kwartieren. */
const RUST_MIN = 12;
/** Minder zon dan dit telt als geen zon, in kW. */
const GEEN_ZON = 0.02;
/** Een kwartier met zon telt vanaf dit vermogen, in kW. */
const ZON_VANAF = 0.3;
/** Zoveel kwartieren voordat een apparaat een getal krijgt. */
const APPARAAT_MIN = 8;
/** Een warmer moet minstens zoveel graden per uur doen om als bekend te tellen, een koeler evenveel omlaag. */
const MERKBAAR = 0.2;
/** Zoveel ochtenden met alleen de cv in het voorverwarmen voordat die apart tellen (besluit 417). */
const OCHTEND_MIN = 5;
/** Zo lang na een keer draaien telt nog mee, in kwartieren: een radiator geeft na het branden nog warmte af. */
const NA = 2;
/** Zakt een kamer zoveel graden in een kwartier terwijl er het uur ervoor niets draaide, dan stond er vermoedelijk iets open. */
const OPEEENS = 0.6;
/** Zoveel kwartieren na zo'n daling tellen ook niet mee: de kamer komt nog bij. */
const OPEN_NA = 4;
/** Een uur lang (vier kwartieren) kijken of een kamer warmer wordt zonder dat SunArc ziet waarom (besluit 406). */
const VENSTER = 4;
/** Zoveel graden in dat uur omhoog, zonder zon en zonder bekend apparaat: dan verwarmt er iets. */
const STIJGT = 0.15;
/** Bij een grove meter kijkt het hooguit zo lang, in kwartieren. */
const VENSTER_MAX = 12;
/** Minder afkoelen dan dit per uur per graad verschil (een kamer die meer dan 500 uur nodig heeft) is niet te zien. */
const K_MIN = 0.002;
/** Zoveel kwartieren voordat verwarmen dat SunArc niet ziet een getal en een ritme krijgt. */
const VERBORGEN_MIN = 16;
/** Wordt een uur van de dag minstens zo vaak verwarmd door iets wat SunArc niet ziet, dan leert het daar geen afkoelen. */
const WARM_UUR = 0.4;
/** Zoveel kwartieren moet een uur van de dag gezien zijn voordat het ritme er iets over zegt. */
const UUR_MIN = 12;
/** Het bestand met de uitkomst, naast het logboek. */
export const THERMISCH_FILE = 'thermisch.json';

/** Hoe zeker, van 0 tot 4 streepjes. */
export type Zeker = 0 | 1 | 2 | 3 | 4;
const zeker = (n: number, treden: readonly [number, number, number, number]): Zeker => treden.filter((t) => n >= t).length as Zeker;

export interface ThermischApparaat {
  readonly id: string;
  readonly naam: string;
  readonly stand: 'verwarmt' | 'koelt';
  /** Graden per uur bovenop afkoelen en zon; null zolang het niet merkbaar of te weinig gezien is. */
  readonly perUur: number | null;
  readonly kwartieren: number;
  readonly zeker: Zeker;
}

export interface ThermischZone {
  readonly id: string;
  readonly naam: string;
  /** Afkoelen per uur per graad verschil met buiten; null zonder rustige stukken. */
  readonly k: number | null;
  /** Tijdconstante in uren (1/k). */
  readonly tauUur: number | null;
  readonly rustUren: number;
  /** Graden per uur per kW van de panelen; null zonder zonnige kwartieren. */
  readonly zonPerKw: number | null;
  readonly zonKwartieren: number;
  readonly zeker: { readonly afkoelen: Zeker; readonly zon: Zeker };
  readonly apparaten: readonly ThermischApparaat[];
  /** Kwartieren die niet meetelden omdat er een raam of deur openstond, of vermoedelijk openstond. */
  readonly openKwartieren?: number;
  /** Een kamer met alleen een meter, zonder regeling (besluit 406). */
  readonly kamer?: true;
  /**
   * Verwarmen dat SunArc niet ziet (besluit 406): een cv met een eigen thermostaat, een kachel. Hoeveel graden per
   * uur het doet bovenop afkoelen, en per uur van de dag (0 tot 23, in de tijdzone van het huis) welk deel van de
   * keren dat het daar zo was. Null zolang het te weinig gezien is.
   */
  readonly verborgen?: { readonly perUur: number; readonly uren: readonly number[]; readonly kwartieren: number } | null;
}

export interface ThermischRapport {
  readonly versie: 1;
  /** De dag waarop het is uitgerekend, JJJJ-MM-DD, in de tijdzone van het huis (tot 6 november 2026 UTC). */
  readonly dag: string;
  /** Vanaf wanneer er gemeten is. */
  readonly sindsMs: number | null;
  readonly dagen: number;
  readonly zones: readonly ThermischZone[];
  /** Leert nog tot elke zone zijn afkoelen kent en een warmer die iets merkbaars doet. */
  readonly stand: 'leert' | 'werkt';
  /**
   * Wat de slimme meter zag als een verwarming aanging (besluit 447), per apparaat. Komt uit hetzelfde logboek,
   * dus het rekent mee in dezelfde ronde. Ontbreekt in een rapport van voor 0.331.2.
   */
  readonly vermogens?: Readonly<Record<string, GemetenVermogen>>;
}

/** Wat het leren van een moment nodig heeft. */
export interface ThermischMoment {
  readonly tMs: number;
  readonly zones: readonly { readonly id: string; readonly temperatureC: number | null }[];
  readonly observed: Readonly<Record<string, string>>;
  /** Wat de apparaten zelf meldden dat ze doen (`hvac_action`): heating, cooling, idle. */
  readonly observedAction?: Readonly<Record<string, string>>;
  readonly outdoorC: number | null;
  readonly solarW: number | null;
  /** De zones waar een raam of deur openstond (besluit 394). */
  readonly openZones?: readonly string[];
  /** Kamers met alleen een meter (besluit 406). */
  readonly kamers?: readonly { readonly id: string; readonly temperatureC: number }[];
}

/**
 * Eén kwartier, al samengevat: per zone hoe vaak elke
 * temperatuur voorkwam (voor de mediaan), buiten en de zon als som en aantal,
 * en welke standen elk apparaat had. Zo blijft er per kwartier een handvol
 * getallen over in plaats van elk moment: op de NAS liep het bewaren van een
 * half miljoen momenten uit het geheugen.
 */
interface Kwartier {
  readonly T: Map<string, Map<number, number>>;
  buitenSom: number;
  buitenN: number;
  zonSom: number;
  zonN: number;
  /** Per apparaat wat het deed: de stand, wat het meldde en of de cv brandde, als `stand|melding|cv`. */
  readonly obs: Map<string, Set<string>>;
  /** De zones waar in dit kwartier een raam of deur openstond (besluit 394). */
  readonly open: Set<string>;
}

/** Wat de cv is, voor het leren: de thermostaten die de ketel aanzetten en de radiatorknoppen (besluit 377). */
export interface ThermischCv {
  readonly ketel: readonly string[];
  readonly knoppen: readonly string[];
}

/** Doet het apparaat iets bij deze kamertemperatuur: `verwarmt`, `koelt`, `iets` (onbekend wat) of null. */
export function doet(waarde: string, T: number, knop = false): 'verwarmt' | 'koelt' | 'iets' | null {
  const [obs = '', melding = '', cv = ''] = waarde.split('|');
  const [stand, doelRuw] = obs.split('@');
  if (stand === 'off' || stand === 'onbekend' || stand === 'unavailable' || stand === 'unknown') return null;
  // Wat het apparaat zelf meldt, gaat voor: een thermostaat op verwarmen die wacht, verwarmt niet.
  if (melding === 'heating' || melding === 'preheating') return knop && cv === '0' ? null : 'verwarmt';
  if (melding === 'cooling') return 'koelt';
  if (melding === 'idle' || melding === 'off' || melding === 'fan' || melding === 'drying') return null;
  const doel = doelRuw == null ? NaN : Number(doelRuw);
  // Verwarmen en koelen met één doel (een vloerthermostaat op auto): alleen verwarmen ligt voor de hand.
  if (stand === 'heat' || stand === 'heat_cool' || stand === 'auto') return Number.isFinite(doel) && doel <= T + 0.3 ? null : knop && cv === '0' ? null : 'verwarmt';
  if (stand === 'cool') return Number.isFinite(doel) && doel >= T - 0.3 ? null : 'koelt';
  return stand === 'fan_only' || stand === 'dry' ? null : 'iets';
}

/** De mediaan uit hoe vaak elke waarde voorkwam; null zonder waarden. */
function mediaanVan(tel: ReadonlyMap<number, number> | undefined): number | null {
  if (!tel?.size) return null;
  let n = 0;
  for (const c of tel.values()) n += c;
  const waarden = [...tel.keys()].sort((a, b) => a - b);
  // De waarde op plek i (vanaf 0) in de gesorteerde reeks.
  const op = (i: number) => {
    let tot = 0;
    for (const w of waarden) {
      tot += tel.get(w)!;
      if (i < tot) return w;
    }
    return waarden.at(-1)!;
  };
  return n % 2 ? op((n - 1) / 2) : (op(n / 2 - 1) + op(n / 2)) / 2;
}
const gem = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / l.length;

/** De dag in de tijdzone van het huis, JJJJ-MM-DD; zonder tijdzone de UTC-dag. */
export function dagIn(ms: number, timeZone?: string): string {
  if (!timeZone) return new Date(ms).toISOString().slice(0, 10);
  const p = partsIn(ms, timeZone);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/**
 * Telt momenten op per kwartier terwijl het logboek gelezen wordt (6 november
 * 2026), zodat er nooit een half jaar aan momenten tegelijk in het geheugen
 * staat. Daarna leert `leer` eruit, net als `leerThermisch`.
 */
export class ThermischKwartieren {
  readonly #kw = new Map<number, Kwartier>();
  readonly #cv: ThermischCv | null;

  constructor(cv: ThermischCv | null = null) {
    this.#cv = cv;
  }

  voeg(m: ThermischMoment): void {
    const q = Math.floor(m.tMs / KWARTIER);
    let k = this.#kw.get(q);
    if (!k) this.#kw.set(q, (k = { T: new Map(), buitenSom: 0, buitenN: 0, zonSom: 0, zonN: 0, obs: new Map(), open: new Set() }));
    for (const z of m.openZones ?? []) k.open.add(z);
    for (const z of [...m.zones, ...(m.kamers ?? []).map((x) => ({ id: KAMER + x.id, temperatureC: x.temperatureC }))]) {
      if (z.temperatureC == null) continue;
      const tel = k.T.get(z.id) ?? k.T.set(z.id, new Map()).get(z.id)!;
      tel.set(z.temperatureC, (tel.get(z.temperatureC) ?? 0) + 1);
    }
    if (m.outdoorC != null) {
      k.buitenSom += m.outdoorC;
      k.buitenN++;
    }
    if (m.solarW != null) {
      k.zonSom += m.solarW;
      k.zonN++;
    }
    // Brandt de cv: ja als een thermostaat van de ketel zegt dat hij verwarmt, nee als ze het zeggen en geen verwarmt.
    // Een thermostaat die uit staat, brandt niet, ook als hij nog "verwarmt" meldt.
    const gezegd = (this.#cv?.ketel ?? []).map((id) => (m.observed[id]?.startsWith('off') ? 'off' : m.observedAction?.[id])).filter((x): x is string => typeof x === 'string');
    const cv = gezegd.length === 0 ? '' : gezegd.some((x) => x === 'heating' || x === 'preheating') ? '1' : '0';
    for (const id in m.observed) {
      const waarde = `${m.observed[id]!}|${m.observedAction?.[id] ?? ''}|${cv}`;
      (k.obs.get(id) ?? k.obs.set(id, new Set()).get(id)!).add(waarde);
    }
  }

  /** Hoeveel kwartieren er zijn. */
  get grootte(): number {
    return this.#kw.size;
  }

  leer(zones: readonly ThermischZoneIn[], nowMs: number, timeZone?: string, ochtend: ThermischOchtend | null = null): ThermischRapport {
    return leerUit(this.#kw, zones, nowMs, timeZone, new Set(this.#cv?.knoppen ?? []), new Set(this.#cv?.ketel ?? []), ochtend);
  }
}

/** De uren van het voorverwarmen, van `van` tot `tot` (besluit 417). */
export interface ThermischOchtend {
  readonly van: number;
  readonly tot: number;
}

/** Leert uit momenten in tijdsvolgorde. */
export function leerThermisch(
  momenten: Iterable<ThermischMoment>,
  zones: readonly ThermischZoneIn[],
  nowMs: number,
  timeZone?: string,
  cv: ThermischCv | null = null,
  ochtend: ThermischOchtend | null = null,
): ThermischRapport {
  const kw = new ThermischKwartieren(cv);
  for (const m of momenten) kw.voeg(m);
  return kw.leer(zones, nowMs, timeZone, ochtend);
}

function leerUit(
  kw: ReadonlyMap<number, Kwartier>,
  zones: readonly ThermischZoneIn[],
  nowMs: number,
  timeZone?: string,
  knoppen: ReadonlySet<string> = new Set(),
  ketel: ReadonlySet<string> = new Set(),
  ochtend: ThermischOchtend | null = null,
): ThermischRapport {
  const qs = [...kw.keys()].sort((a, b) => a - b);
  const dag = dagIn(nowMs, timeZone);
  const leeg: ThermischRapport = { versie: 1, dag, sindsMs: null, dagen: 0, zones: [], stand: 'leert' };
  if (qs.length < 2) return leeg;
  const tempIn = (q: number, z: string) => mediaanVan(kw.get(q)?.T.get(z));
  // Het uur van de dag in de tijdzone van het huis, per uur één keer uitgerekend.
  const uurMemo = new Map<number, number>();
  const uurVan = (q: number) => {
    const u = Math.floor(q / 4);
    let h = uurMemo.get(u);
    if (h == null) uurMemo.set(u, (h = timeZone ? partsIn(u * 4 * KWARTIER, timeZone).h : new Date(u * 4 * KWARTIER).getUTCHours()));
    return h;
  };
  // Elk apparaat bij de temperatuur van zijn eigen kamer: de badkamerthermostaat op 18 verwarmt niet omdat het
  // op zolder 17 is.
  const zoneVan = new Map(zones.flatMap((z) => z.apparaten.map((a) => [a.id, z.id] as const)));
  /** Wat elk apparaat van het huis in dit kwartier deed; een apparaat zonder zone bij temperatuur `T`. */
  const doenIn = (q: number, T: number): Map<string, string> => {
    const doen = new Map<string, string>();
    for (const [id, waarden] of kw.get(q)?.obs ?? []) {
      const eigen = zoneVan.has(id) ? tempIn(q, zoneVan.get(id)!) : T;
      const wat = new Set([...waarden].map((v) => doet(v, eigen ?? T, knoppen.has(id))).filter((x) => x != null));
      if (wat.size) doen.set(id, wat.size === 1 ? [...wat][0]! : 'iets');
    }
    return doen;
  };

  const uit: ThermischZone[] = [];
  for (const zone of zones) {
    // Per kwartier: de temperatuur, het verschil met buiten, de zon en wat er draaide.
    const per = new Map<number, { T: number; dT: number; zonKw: number; doen: Map<string, string> }>();
    for (const q of qs) {
      const T = tempIn(q, zone.id);
      const k = kw.get(q)!;
      if (T == null || k.buitenN === 0) continue;
      per.set(q, { T, dT: T - k.buitenSom / k.buitenN, zonKw: k.zonN ? k.zonSom / k.zonN / 1000 : 0, doen: doenIn(q, T) });
    }

    // Een raam of deur open (besluit 394): dat zegt niets over hoe het huis warmte vasthoudt. Ook als het logboek het
    // niet weet: zakt de kamer in een kwartier hard terwijl er het uur ervoor niets draaide, dan stond er vermoedelijk
    // iets open. Strenger (een half uur) haalde in een badkamer met een grove meter bijna al het afkoelen weg.
    const open = new Set<number>();
    for (const q of qs) if (kw.get(q)!.open.has(zone.id)) open.add(q);
    for (const [q, p] of per) {
      const voor = per.get(q - 1);
      if (!voor || voor.T - p.T < OPEEENS) continue;
      let stil = true;
      for (let x = q - 6; x <= q; x++) if (per.get(x)?.doen.size) stil = false;
      if (!stil) continue;
      for (let x = q - 1; x <= q + OPEN_NA; x++) open.add(x);
    }
    const bruikbaar = (q: number) => per.has(q) && !open.has(q);

    // Per paar opeenvolgende kwartieren: de helling.
    const stappen: { q: number; helling: number; dT: number; zonKw: number; doen: Map<string, string> }[] = [];
    for (const [a, pa] of per) {
      const pb = per.get(a + 1);
      if (!pb || !bruikbaar(a) || !bruikbaar(a + 1)) continue;
      const doen = new Map(pa.doen);
      for (const [id, v] of pb.doen) doen.set(id, doen.has(id) && doen.get(id) !== v ? 'iets' : v);
      stappen.push({ q: a, helling: (pb.T - pa.T) * 4, dT: (pa.dT + pb.dT) / 2, zonKw: (pa.zonKw + pb.zonKw) / 2, doen });
    }
    stappen.sort((x, y) => x.q - y.q);

    // Afkoelen: rustige stukken, de helling over het hele stuk. Vlak na een keer draaien is het nog niet rustig:
    // de radiator geeft dan nog warmte af.
    const naDraaien = (q: number) => {
      for (let x = q - NA; x < q; x++) if (per.get(x)?.doen.size) return true;
      return false;
    };
    // Verwarmen dat SunArc niet ziet (besluit 406), een cv met een eigen thermostaat of een kachel: een uur (bij een
    // grove meter langer) zonder zon en zonder bekend apparaat waarin de kamer warmer wordt. Een grove meter springt
    // soms een stap zonder dat er iets gebeurt: daarom de stap van de meter erbij.
    const stap = meterStap(qs.map((q) => kw.get(q)?.T.get(zone.id)));
    const venster = Math.min(VENSTER_MAX, VENSTER * Math.max(1, Math.ceil(stap / 0.1 - 1e-9)));
    const stijgt = Math.max(STIJGT, 1.5 * stap);
    const stilUur = (q: number) => {
      for (let x = q; x <= q + venster; x++) {
        const p = per.get(x);
        if (!p || open.has(x) || p.doen.size || p.zonKw >= GEEN_ZON || naDraaien(x)) return false;
      }
      return true;
    };
    const verwarmd = new Set<number>();
    for (const q of per.keys()) if (stilUur(q) && per.get(q + venster)!.T - per.get(q)!.T >= stijgt) for (let x = q; x < q + venster; x++) verwarmd.add(x);
    // Per uur van de dag welk deel van de kwartieren zonder zon en zonder bekend apparaat zo verwarmd werd. Een uur
    // dat bijna nooit zo was (midden op de dag), zegt niets: dan 0.
    const alles = new Array<number>(24).fill(0);
    for (const s of stappen) if (s.zonKw < GEEN_ZON && s.doen.size === 0) alles[uurVan(s.q)]!++;
    const kansVan = (warm: ReadonlySet<number>) => {
      const keer = new Array<number>(24).fill(0);
      for (const s of stappen) if (warm.has(s.q)) keer[uurVan(s.q)]!++;
      return keer.map((n, h) => (alles[h]! >= UUR_MIN ? n / alles[h]! : 0));
    };
    const kans = kansVan(verwarmd);
    // Alleen een kamer met een duidelijk ritme verwarmt door iets wat SunArc niet ziet. Een kamer waarvan SunArc de
    // apparaten kent, leert zoals altijd: daar is warmer worden zonder apparaat koken of mensen, geen thermostaat.
    const onzichtbaar = Math.max(...kans) >= WARM_UUR;

    /**
     * Afkoelen: rustige stukken, de helling over het hele stuk. Niet in een uur waarin meestal iets verwarmt wat
     * SunArc niet ziet: een thermostaat die de kamer gelijk houdt, lijkt anders op een kamer die niet afkoelt. Een stuk
     * dat duidelijk warmer werd (meer dan een sprong van de meter), koelde niet af. Het stuk zelf blijft heel: elk uur
     * dat warmer wordt eruit knippen hield vooral de korte stukken vlak na het verwarmen over, en die koelen te snel.
     */
    const afkoelen = (kansNu: readonly number[]) => {
      const stukken: (typeof stappen)[] = [];
      let cur: typeof stappen = [];
      for (const s of stappen) {
        const rustig = s.doen.size === 0 && s.zonKw < GEEN_ZON && !naDraaien(s.q) && kansNu[uurVan(s.q)]! < WARM_UUR;
        if (rustig && (cur.length === 0 || s.q === cur.at(-1)!.q + 1)) cur.push(s);
        else {
          if (cur.length >= RUST_MIN) stukken.push(cur);
          cur = rustig ? [s] : [];
        }
      }
      if (cur.length >= RUST_MIN) stukken.push(cur);
      let teller = 0;
      let noemer = 0;
      let uren = 0;
      for (const s of stukken) {
        const t0 = per.get(s[0]!.q)!.T;
        const t1 = per.get(s.at(-1)!.q + 1)!.T;
        if (onzichtbaar && t1 - t0 >= stijgt) continue;
        const u = s.length / 4;
        const dT = gem(s.map((x) => x.dT));
        teller += -((t1 - t0) / u) * dT * u;
        noemer += dT * dT * u;
        uren += u;
      }
      // Een kamer die weken nodig heeft om af te koelen, bestaat niet: dan hield een thermostaat hem gelijk en is het
      // afkoelen nog niet te zien.
      const kRuw = noemer > 0 && teller > 0 ? teller / noemer : null;
      return { k: kRuw != null && kRuw >= K_MIN ? kRuw : null, uren };
    };
    const koel = afkoelen(kans);
    const { k } = koel;
    const rustUren = koel.uren;

    // Zon: niets aan, wel zon.
    const zonnig = stappen.filter((s) => s.doen.size === 0 && s.zonKw > ZON_VANAF && !naDraaien(s.q));
    const zTeller = k == null ? 0 : zonnig.reduce((t, s) => t + (s.helling + k * s.dT) * s.zonKw, 0);
    const zNoemer = zonnig.reduce((t, s) => t + s.zonKw * s.zonKw, 0);
    const zonPerKw = k != null && zNoemer > 0 ? zTeller / zNoemer : null;

    // Elk apparaat van de zone, per stand. Per keer dat er iets draaide, van het kwartier ervoor tot een half uur erna
    // (een radiator geeft na het branden nog warmte af): wat er na het afkoelen en de zon overblijft. Draaiden er
    // meer tegelijk, zoals de airco met de cv, dan rekent het ze samen uit elkaar (kleinste kwadraten): ook een
    // apparaat van een andere kamer telt zo mee, want de cv verwarmt ook boven.
    const stil = (q: number) => bruikbaar(q) && per.get(q)!.doen.size === 0;
    const draait = (q: number) => bruikbaar(q) && per.get(q)!.doen.size > 0;
    const keren: { rest: number; uren: Map<string, number>; uur: number }[] = [];
    if (k != null) {
      for (const q of per.keys()) {
        if (!draait(q) || draait(q - 1) || !stil(q - 1)) continue;
        let eind = q;
        while (draait(eind + 1)) eind++;
        let rond = true;
        for (let x = eind + 1; x <= eind + NA; x++) if (!stil(x)) rond = false;
        if (!rond) continue;
        const uren = new Map<string, number>();
        let onbekend = false;
        for (let x = q; x <= eind; x++) {
          for (const [id, wat] of per.get(x)!.doen) {
            if (wat === 'iets') onbekend = true;
            uren.set(`${id}|${wat}`, (uren.get(`${id}|${wat}`) ?? 0) + 0.25);
          }
        }
        if (onbekend) continue;
        const reeks = [...Array(eind + NA - q + 2).keys()].map((i) => per.get(q - 1 + i)!);
        const duur = (eind + NA - (q - 1)) / 4;
        const rest = reeks.at(-1)!.T - reeks[0]!.T + k * gem(reeks.map((p) => p.dT)) * duur - (zonPerKw ?? 0) * gem(reeks.map((p) => p.zonKw)) * duur;
        keren.push({ rest, uren, uur: uurVan(q) });
      }
    }
    const effect = samenUitElkaar(keren);
    /*
     * De cv in het voorverwarmen (besluit 417). Samen uit elkaar rekenen weegt een lang stuk zwaar, en in een lang
     * stuk houdt de cv de kamer vooral op temperatuur: dan lijkt hij bijna niets te doen. In het voorverwarmen gaat de
     * kamer echt omhoog, en draait de airco niet mee. Begint een keer daar, met alleen de thermostaat van de ketel en
     * zijn radiatorknoppen, en duurt hij niet langer dan het voorverwarmen, dan telt dat apart: wat hij in die
     * ochtenden samen deed, per uur. Een keer die de hele dag doorgaat, houdt de kamer vooral op temperatuur.
     */
    const ochtendPerUur = new Map<string, { perUur: number; keren: number }>();
    if (ochtend) {
      for (const id of ketel) {
        const sleutel = `${id}|verwarmt`;
        const zo = keren.filter((x) => x.uur >= ochtend.van && x.uur < ochtend.tot && (x.uren.get(sleutel) ?? Infinity) <= ochtend.tot - ochtend.van && [...x.uren.keys()].every((s) => s === sleutel || knoppen.has(s.slice(0, s.lastIndexOf('|')))));
        const uren = zo.reduce((t, x) => t + x.uren.get(sleutel)!, 0);
        if (zo.length >= OCHTEND_MIN && uren > 0) ochtendPerUur.set(sleutel, { perUur: zo.reduce((t, x) => t + x.rest, 0) / uren, keren: zo.length });
      }
    }
    const apparaten: ThermischApparaat[] = [];
    for (const a of zone.apparaten) {
      for (const stand of ['verwarmt', 'koelt'] as const) {
        // Wat het apparaat kan, ook als het nog niet gezien is: dan zegt de app dat.
        if (!(stand === 'verwarmt' ? a.verwarmen : a.koelen)) continue;
        const sleutel = `${a.id}|${stand}`;
        const kwartieren = Math.round(keren.reduce((t, x) => t + (x.uren.get(sleutel) ?? 0), 0) * 4);
        const zo = ochtendPerUur.get(sleutel);
        const v = zo ? zo.perUur : kwartieren >= APPARAAT_MIN ? (effect.get(sleutel) ?? null) : null;
        const merkbaar = v != null && (stand === 'verwarmt' ? v >= MERKBAAR : v <= -MERKBAAR / 2);
        const hoeZeker = zo ? zeker(zo.keren, [OCHTEND_MIN, 10, 20, 40]) : zeker(kwartieren, [8, 40, 160, 480]);
        apparaten.push({ id: a.id, naam: a.naam, stand, perUur: merkbaar ? r2(v) : null, kwartieren, zeker: merkbaar ? hoeZeker : 0 });
      }
    }

    // Het ritme van verwarmen dat SunArc niet ziet: per uur van de dag welk deel van de bruikbare kwartieren, en wat
    // het per uur doet bovenop afkoelen. Zo kan het vooruit "zoals gewoonlijk" doortrekken.
    let verborgen: ThermischZone['verborgen'] = null;
    const warmKw = stappen.filter((s) => verwarmd.has(s.q));
    if (onzichtbaar && k != null && warmKw.length >= VERBORGEN_MIN) {
      const perUur = gem(warmKw.map((s) => s.helling + k * s.dT));
      if (perUur >= MERKBAAR / 2) verborgen = { perUur: r2(perUur), uren: kans.map(r2), kwartieren: warmKw.length };
    }

    uit.push({
      id: zone.id,
      naam: zone.naam,
      ...(zone.kamer ? { kamer: true as const } : {}),
      verborgen,
      k: k == null ? null : Math.round(k * 10_000) / 10_000,
      tauUur: k == null ? null : Math.round(1 / k),
      rustUren: Math.round(rustUren),
      zonPerKw: zonPerKw == null ? null : r2(zonPerKw),
      zonKwartieren: zonnig.length,
      zeker: { afkoelen: k == null ? 0 : zeker(rustUren, [24, 72, 168, 336]), zon: zonPerKw == null ? 0 : zeker(zonnig.length, [16, 80, 320, 1000]) },
      apparaten,
      openKwartieren: [...open].filter((q) => per.has(q)).length,
    });
  }

  const gemeten = uit.filter((z) => z.k != null);
  // Een kamer met alleen een meter heeft geen apparaat om te leren: die telt alleen met zijn afkoelen.
  const klaar = gemeten.length > 0 && gemeten.every((z) => z.zeker.afkoelen >= 3 && (z.kamer || z.apparaten.some((a) => a.stand === 'verwarmt' && a.zeker >= 2)));
  return {
    versie: 1,
    dag,
    sindsMs: qs[0]! * KWARTIER,
    dagen: Math.round((qs.at(-1)! - qs[0]!) / 96),
    zones: gemeten,
    stand: klaar ? 'werkt' : 'leert',
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Hoe grof een meter is (besluit 406): de stap die het vaakst voorkomt tussen twee verschillende waarden binnen een
 * kwartier of van het ene kwartier naar het volgende. Zonder verschillen 0,1.
 */
export function meterStap(kwartieren: readonly (ReadonlyMap<number, number> | undefined)[]): number {
  const tel = new Map<number, number>();
  const tel1 = (d: number) => {
    const r = Math.round(Math.abs(d) * 100) / 100;
    if (r >= 0.01) tel.set(r, (tel.get(r) ?? 0) + 1);
  };
  let vorige: number | null = null;
  for (const k of kwartieren) {
    if (!k?.size) continue;
    const w = [...k.keys()].sort((a, b) => a - b);
    for (let i = 1; i < w.length; i++) tel1(w[i]! - w[i - 1]!);
    const m = mediaanVan(k)!;
    if (vorige != null && m !== vorige) tel1(m - vorige);
    vorige = m;
  }
  let beste = 0.1;
  let n = 0;
  for (const [d, c] of tel) if (c > n || (c === n && d < beste)) [beste, n] = [d, c];
  return beste;
}

/**
 * Wat elk apparaat per uur draaien doet, uit keren waarin er een of meer draaiden: de kleinste kwadraten van
 * `rest = som van effect × uren`. Een apparaat dat nooit los van een ander te zien was, krijgt geen getal.
 */
export function samenUitElkaar(keren: readonly { readonly rest: number; readonly uren: ReadonlyMap<string, number> }[]): Map<string, number> {
  const ids = [...new Set(keren.flatMap((x) => [...x.uren.keys()]))];
  const n = ids.length;
  const A = ids.map(() => new Array<number>(n + 1).fill(0));
  for (const x of keren) {
    const u = ids.map((id) => x.uren.get(id) ?? 0);
    for (let i = 0; i < n; i++) {
      A[i]![n]! += u[i]! * x.rest;
      for (let j = 0; j < n; j++) A[i]![j]! += u[i]! * u[j]!;
    }
  }
  const schaal = A.map((r, i) => r[i]!);
  const uit = new Map<string, number>();
  const los = new Set<number>();
  // Gauss met de grootste spil; een spil die bijna wegvalt, is een apparaat dat niet los te zien was.
  for (let c = 0; c < n; c++) {
    let m = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[m]![c]!)) m = r;
    [A[c], A[m]] = [A[m]!, A[c]!];
    if (Math.abs(A[c]![c]!) < 1e-6 * Math.max(1, ...schaal)) continue;
    los.add(c);
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r]![c]! / A[c]![c]!;
      for (let j = c; j <= n; j++) A[r]![j]! -= f * A[c]![j]!;
    }
  }
  for (const c of los) {
    // Na het wegwerken staat op rij c alleen nog kolom c, tenzij een niet-los apparaat erin meetelt.
    const rij = A[c]!;
    if (ids.some((_, j) => j !== c && !los.has(j) && Math.abs(rij[j]!) > 1e-9)) continue;
    uit.set(ids[c]!, rij[n]! / rij[c]!);
  }
  return uit;
}

/** Een zone zoals het leren hem nodig heeft: zijn apparaten, en wat die kunnen. */
export interface ThermischZoneIn {
  readonly id: string;
  readonly naam: string;
  /** Een kamer met alleen een meter (besluit 406). */
  readonly kamer?: true;
  readonly apparaten: readonly { readonly id: string; readonly naam: string; readonly verwarmen: boolean; readonly koelen: boolean }[];
}

/**
 * De zones van het huis met hun apparaten, zoals de configuratie ze noemt, en de kamers met alleen een meter
 * (besluit 406) zonder apparaten.
 */
export function thermischZones(config: SiteConfig, kamers: readonly { readonly id: string; readonly naam: string }[] = []): ThermischZoneIn[] {
  const zones: ThermischZoneIn[] = config.zones.map((z) => ({
    id: z.id,
    naam: z.name,
    apparaten: z.actuatorIds.flatMap((id) => {
      const a = config.actuators.find((x) => x.id === id);
      return a ? [{ id: a.id, naam: a.name, verwarmen: a.capabilities.canHeat, koelen: a.capabilities.canCool }] : [];
    }),
  }));
  return [...zones, ...kamers.map((k) => ({ id: KAMER + k.id, naam: k.naam, kamer: true as const, apparaten: [] }))];
}

/** Een kamer met alleen een meter, zoals het leren hem nodig heeft. */
type Kamer = { readonly id: string; readonly naam: string };

/** Een kamer zoals het huis hem geeft, voor `kamersMetAlleenMeter`. */
export interface MeterKamer {
  readonly id: string;
  readonly naam: string;
  readonly zoneId: string | null;
  readonly meedoenMet?: { readonly zoneId: string | null } | null;
  readonly buiten?: unknown;
  readonly temperatuurC: number | null;
}

/**
 * De kamers met alleen een meter, zonder regeling (besluit 406): binnen, zonder eigen zone, nergens aan meedoend,
 * met een temperatuur. Een kamer die meedoet, valt onder de zone waar hij aan meedoet.
 */
export function kamersMetAlleenMeter(etages: readonly { readonly ruimtes: readonly MeterKamer[] }[]): { id: string; naam: string; temperatuurC: number }[] {
  return etages.flatMap((e) => e.ruimtes).flatMap((r) => (r.buiten || r.zoneId || r.meedoenMet || r.temperatuurC == null ? [] : [{ id: r.id, naam: r.naam, temperatuurC: r.temperatuurC }]));
}

/** Wat het zoeken naar open ramen en deuren van een kamer nodig heeft (besluit 394, 403). */
export interface OpenKamer {
  readonly zoneId: string | null;
  readonly meedoenMet: { readonly zoneId: string | null } | null;
  readonly buiten?: unknown;
  readonly apparaten: readonly { readonly soort: string; readonly sensor?: unknown; readonly opening?: { readonly open?: boolean; readonly bij?: { readonly naarBuiten: boolean } | null } | null }[];
}

/**
 * De zones waar nu een raam of deur openstaat (besluit 394): een kamer met een open raam of deur, of de kamer waar
 * hij aan meedoet. Een kamer zonder eigen regeling die nergens aan meedoet, zoals de hal met de voordeur, telt
 * voor de zones op zijn eigen etage: de kou komt daar binnen.
 */
export function openZonesIn(etages: readonly { readonly ruimtes: readonly OpenKamer[] }[]): string[] {
  const zones = new Set<string>();
  for (const e of etages) {
    for (const r of e.ruimtes) {
      if (r.buiten) continue;
      // Een binnendeur telt niet (besluit 403): alleen een raam of een deur naar buiten, of een sensor zonder plek.
      // En alleen een echte sensor (besluit 403): de deur van een droger of vaatwasser telt niet.
      if (!r.apparaten.some((d) => d.soort === 'opening' && d.sensor && d.opening?.open && d.opening.bij?.naarBuiten !== false)) continue;
      const z = r.zoneId ?? r.meedoenMet?.zoneId ?? null;
      if (z) zones.add(z);
      else if (r.meedoenMet == null) for (const ander of e.ruimtes) if (!ander.buiten && ander.zoneId) zones.add(ander.zoneId);
    }
  }
  return [...zones];
}

const DAG_VAN = /(\d{4}-\d{2}-\d{2})\.ndjson(\.gz)?$/;

/** Zo lang na het opstarten kijkt het voor het eerst of er gerekend moet worden: het opstarten gaat voor. */
export const EERSTE_KEER_MS = 2 * 60_000;
/** Daarna kijkt het elk uur. */
export const ELK_UUR_MS = 60 * 60_000;
/** Een rapport van gisteren wordt pas vanaf dit uur (in de tijdzone van het huis) vernieuwd: 's nachts, als het rustig is. */
export const NACHT_UUR = 3;

/**
 * Leert één keer per dag uit het logboek, en bewaart het naast het logboek
 * zodat een herstart het niet opnieuw hoeft te lezen.
 *
 * Sinds 6 november 2026 rekent het op de achtergrond (`achtergrond`): kort na
 * het opstarten als er nog niets is, en verder elke nacht. Een pagina die
 * vraagt krijgt meteen wat er bewaard is (`bewaard`), ook als dat van gisteren
 * is, en wacht nooit op het lezen van een half jaar logboek.
 */
export class ThermischLeer {
  readonly #logDir: string;
  readonly #now: () => number;
  #rapport: ThermischRapport | null = null;
  #laden: Promise<void> | null = null;
  #bezig: Promise<ThermischRapport | null> | null = null;
  #klok: ReturnType<typeof setTimeout> | null = null;

  constructor(options: { logDir: string; now?: () => number }) {
    this.#logDir = options.logDir;
    this.#now = options.now ?? Date.now;
  }

  get current(): ThermischRapport | null {
    return this.#rapport;
  }

  /** Of er nu gerekend wordt. */
  get rekent(): boolean {
    return this.#bezig != null;
  }

  /** Wat er bewaard is, uit het geheugen of van schijf; rekent niet. */
  async bewaard(): Promise<ThermischRapport | null> {
    this.#laden ??= (async () => {
      try {
        const r = JSON.parse(await readFile(join(this.#logDir, THERMISCH_FILE), 'utf-8')) as ThermischRapport;
        if (r.versie === 1 && this.#rapport == null) this.#rapport = r;
      } catch {
        // Nog niet bewaard: dan komt het van de eerste berekening.
      }
    })();
    await this.#laden;
    return this.#rapport;
  }

  /**
   * Moet er gerekend worden? Zonder rapport altijd; een rapport van een
   * eerdere dag pas vanaf `NACHT_UUR`, zodat het 's nachts gebeurt.
   */
  nodig(timeZone?: string): boolean {
    const r = this.#rapport;
    // Zonder rapport, of een van voor het gemeten vermogen (besluit 447): meteen.
    if (r?.vermogens == null) return true;
    const nu = this.#now();
    if (r.dag === dagIn(nu, timeZone)) return false;
    const uur = timeZone ? partsIn(nu, timeZone).h : new Date(nu).getUTCHours();
    return uur >= NACHT_UUR;
  }

  /** Het rapport van vandaag; rekent als het er nog niet is, één keer tegelijk. */
  async bijwerken(config: SiteConfig, cv: ThermischCv | null = null, kamers: readonly Kamer[] = []): Promise<ThermischRapport | null> {
    await this.bewaard();
    if (this.#rapport?.dag === dagIn(this.#now(), config.timezone)) return this.#rapport;
    return this.#reken(config, cv, kamers);
  }

  /** Rekent opnieuw, ook als er al een rapport van vandaag is; één keer tegelijk. */
  #reken(config: SiteConfig, cv: ThermischCv | null, kamers: readonly Kamer[]): Promise<ThermischRapport | null> {
    this.#bezig ??= this.#lees(config, cv, kamers).finally(() => {
      this.#bezig = null;
    });
    return this.#bezig;
  }

  /**
   * Op de achtergrond: na `eersteMs` en daarna elke `elkeMs` kijken of er
   * gerekend moet worden (`nodig`). De klok houdt de dienst niet open; `stop`
   * zet hem stil. Hoe lang het duurde of wat er misging komt bij `meld`; na een
   * fout probeert het het de volgende keer opnieuw. Wat de cv is (`cv`, besluit 377) vraagt het pas als het rekent.
   */
  achtergrond(config: () => SiteConfig | null, opties: { eersteMs?: number; elkeMs?: number; meld?: (tekst: string) => void; cv?: () => ThermischCv | null; kamers?: () => readonly Kamer[] } = {}): void {
    this.stop();
    const elke = opties.elkeMs ?? ELK_UUR_MS;
    const kijk = async () => {
      try {
        const c = config();
        await this.bewaard();
        if (c != null && this.nodig(c.timezone)) {
          const begin = Date.now();
          const r = await this.#reken(c, opties.cv?.() ?? null, opties.kamers?.() ?? []);
          opties.meld?.(`warmte vasthouden uitgerekend in ${Math.round((Date.now() - begin) / 1000)} s, ${r?.dagen ?? 0} dagen`);
        }
      } catch (error) {
        opties.meld?.(`warmte vasthouden niet uitgerekend: ${String(error)}`);
      } finally {
        if (this.#klok != null) this.#plan(kijk, elke);
      }
    };
    this.#plan(kijk, opties.eersteMs ?? EERSTE_KEER_MS);
  }

  #plan(fn: () => Promise<void>, ms: number): void {
    this.#klok = setTimeout(() => void fn(), ms);
    this.#klok.unref?.();
  }

  stop(): void {
    if (this.#klok != null) clearTimeout(this.#klok);
    this.#klok = null;
  }

  async #lees(config: SiteConfig, cv: ThermischCv | null, kamers: readonly Kamer[]): Promise<ThermischRapport | null> {
    const bestand = join(this.#logDir, THERMISCH_FILE);
    const vanaf = new Date(this.#now() - TERUG_DAGEN * 86_400_000).toISOString().slice(0, 10);
    const bestanden = (await findLogFiles(this.#logDir)).filter((p) => (DAG_VAN.exec(basename(p))?.[1] ?? '') >= vanaf);
    // Per kwartier optellen terwijl het leest: nooit een half jaar momenten tegelijk in het geheugen.
    const kw = new ThermischKwartieren(cv);
    const sprongen = new Sprongen([...(cv?.ketel ?? []), ...(cv?.knoppen ?? [])]);
    for await (const m of readMoments(bestanden)) {
      kw.voeg(m);
      sprongen.voeg(m);
    }
    const schema = config.schedule as SiteConfig['schedule'] | undefined;
    const geleerd = kw.leer(thermischZones(config, kamers), this.#now(), config.timezone, schema ? { van: schema.preheatFromHour, tot: schema.dayFromHour } : null);
    const rapport: ThermischRapport = { ...geleerd, vermogens: sprongen.uit() };
    this.#rapport = rapport;
    const tijdelijk = `${bestand}.tmp`;
    await bewaarVeilig(bestand, JSON.stringify(rapport), tijdelijk);
    return rapport;
  }
}
