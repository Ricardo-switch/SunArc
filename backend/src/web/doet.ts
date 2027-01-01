/**
 * Wat SunArc doet, vast op Thuis (besluit 313).
 *
 * De kop van Thuis zegt wat er in huis gebeurt. Dit is het andere deel: wat
 * SunArc zelf zou doen, zolang het meekijkt. Per kamer wat er nu in huis
 * gebeurt naast wat SunArc zou doen, en één zin voor de strook:
 *
 *   1. wat het nu anders zou doen      "Zou de badkamer nu niet verwarmen"
 *   2. anders, waar het op wacht       "Zou de zolder verwarmen na een pauze"
 *   3. anders                          "Zou nu hetzelfde doen"
 *
 * *Gelijk* is: nu dezelfde kant op. Allebei verwarmen, allebei koelen of
 * allebei niets. Een kamer die wacht (op zon, op een pauze) doet nu niets. Een
 * kamer die de bewoner met de hand heeft overgenomen of die geen meting heeft,
 * telt niet mee.
 *
 * De strook is er alleen zolang SunArc meekijkt. Regelt
 * SunArc zelf, dan is wat het doet hetzelfde als wat er gebeurt, en zeggen de
 * kop en de stand bovenin het al. Zonder kamers die meedoen is er ook geen
 * strook.
 *
 * De twee vakken per kamer lezen als hele zinnetjes: "Nest
 * (beneden) staat op 20° en staat stil", en onder de kop "SunArc zou":
 * "Verwarmen naar 20° met Nest (beneden)", "Niets doen", "Hetzelfde doen".
 */

import type { Actuator, SiteConfig, Zone } from '../core/model.js';
import { cap, withArticle, type DecisionView, type Lang } from './assistant.js';
import { perTaal } from '../taal/index.js';
import { komma } from '../taal/getal.js';
import { CV_UIT } from './cv.js';
import { meekijkKamers, type Schaduw } from './meekijken.js';
import type { KopPlekken } from './kop-plekken.js';

type Kant = 'heat' | 'cool';
export type Wanneer = 'pauze' | 'zon' | 'nog' | 'morgen' | 'zo' | 'beurt' | 'zekering';

export interface ResidentDoetKamer {
  readonly zoneId: string;
  readonly naam: string;
  readonly temperatureC: number | null;
  /** Wat er nu in huis gebeurt: "Warmtepomp verwarmt naar 20,5°", "Airco zolder staat uit". */
  readonly echt: string;
  /** Wat SunArc zou doen, als vervolg op "SunArc zou": "Verwarmen naar 20° met Nest (beneden)". */
  readonly zou: string;
  /** Nu dezelfde kant op; null als de kamer niet meetelt. */
  readonly gelijk: boolean | null;
  /** Een zone die met haar kamer meedoet (besluit 377): de naam van die kamer. Weg bij een kamer. */
  readonly deelVan?: string;
}

export interface ResidentDoet {
  readonly stand: 'kijkt';
  /** De zin van de strook. */
  readonly zin: string;
  /** Hoeveel kamers gelijk zijn, van hoeveel die meetellen. */
  readonly gelijk: number;
  readonly van: number;
  readonly kamers: readonly ResidentDoetKamer[];
}

const WOORD = perTaal('doet');

const graden = (n: number, lang: Lang) => {
  const s = String(Math.round(n * 10) / 10);
  return komma(s, lang);
};

const UIT = new Set(['', 'off', 'onbekend', 'unavailable', 'unknown']);

/** Wat één apparaat nu echt doet: staat het aan, is het bezig, en naar welk doel. */
function apparaatNu(snap: DecisionView, id: string, tempC: number | null): { aan: boolean; bezig: Kant | null; doelC: number | null; cvUit?: true } {
  const [stand = '', sp] = (snap.observed[id] ?? '').split('@');
  const getal = sp == null ? NaN : Number(sp);
  const doelC = Number.isFinite(getal) ? getal : null;
  const aan = !UIT.has(stand);
  const doet = snap.observedAction?.[id];
  // Een radiatorknop met open klep terwijl de cv niet brandt (besluit 377): hij verwarmt niet.
  if (doet === CV_UIT) return { aan: true, bezig: null, doelC, cvUit: true };
  if (doet === 'heating') return { aan: true, bezig: 'heat', doelC };
  if (doet === 'cooling') return { aan: true, bezig: 'cool', doelC };
  // Zegt het apparaat wat het doet, en is dat iets anders, dan staat het stil.
  if (doet != null) return { aan, bezig: null, doelC };
  if (stand !== 'heat' && stand !== 'cool') return { aan, bezig: null, doelC };
  // Het zegt het niet: dan is het bezig als zijn doel nog niet gehaald is.
  if (doelC == null || tempC == null) return { aan, bezig: stand, doelC };
  return { aan, bezig: (stand === 'heat' ? doelC > tempC : doelC < tempC) ? stand : null, doelC };
}

/** Wat de apparaten van de kamer nu echt doen: verwarmen, koelen of niets. */
function echtNu(snap: DecisionView, zone: Zone, tempC: number | null): Kant | null {
  for (const id of zone.actuatorIds) {
    const { bezig } = apparaatNu(snap, id, tempC);
    if (bezig) return bezig;
  }
  return null;
}

/** "Nu in huis": per apparaat dat aan staat een zinnetje, anders dat het uit staat. */
function inHuis(config: SiteConfig, snap: DecisionView, ids: readonly string[], tempC: number | null, lang: Lang): string {
  const w = WOORD[lang];
  const apparaten = ids.map((id) => config.actuators.find((a) => a.id === id)).filter((a): a is Actuator => a != null);
  const zinnen: string[] = [];
  for (const a of apparaten) {
    const nu = apparaatNu(snap, a.id, tempC);
    if (!nu.aan) continue;
    const doel = nu.doelC != null ? graden(nu.doelC, lang) : null;
    if (nu.cvUit) {
      zinnen.push(w.cvUit(cap(a.name), doel));
      continue;
    }
    zinnen.push(nu.bezig ? w.bezig(cap(a.name), w.doet[nu.bezig], doel) : w.stil(cap(a.name), doel));
  }
  if (zinnen.length) return zinnen.join('. ');
  return apparaten.length === 1 ? w.uit(cap(apparaten[0]!.name)) : w.allesUit;
}

/** Waar een kamer op wacht, uit waarom het voorstel is afgewezen of niet gedaan. */
function wachtOp(code: string | undefined, zonNu: DecisionView['zonNu']): Wanneer | null {
  switch (code) {
    case 'min_rest_not_elapsed':
      return 'pauze';
    case 'stabilisation_active':
    case 'settling_after_switch':
      return 'zo';
    case 'insufficient_power_budget':
    case 'start_threshold_not_met':
    case 'surplus_insufficient':
    case 'importing_from_grid':
      return zonNu === 'weg' ? 'morgen' : zonNu === 'nog' ? 'nog' : 'zon';
    case 'superseded_by_higher_priority':
      return 'beurt';
    case 'insufficient_current_budget':
      return 'zekering';
    default:
      return null;
  }
}

interface Wens {
  readonly zone: Zone;
  readonly tempC: number | null;
  /** Wat SunArc nu wil. */
  readonly nu: Kant | null;
  readonly doelC: number | null;
  /** Het apparaat waarmee SunArc dat zou doen. */
  readonly metId: string | null;
  /** Wat SunArc wil zodra het kan. */
  readonly straks: { readonly kant: Kant; readonly wanneer: Wanneer } | null;
  readonly echt: Kant | null;
  /** Telt mee voor gelijk of anders. */
  readonly telt: boolean;
  readonly hand: boolean;
}

function wensVan(snap: DecisionView, zone: Zone): Wens {
  const e = snap.explanation;
  const ids = new Set(zone.actuatorIds);
  const pz = e.perZone.find((z) => z.zoneId === zone.id);
  const tempC = pz?.temperatureC ?? null;
  const echt = echtNu(snap, zone, tempC);
  const hand = (e.overrides ?? []).some((o) => ids.has(o.actuatorId));
  const loopt = snap.accepted.find((i) => ids.has(i.actuatorId) && (i.action === 'heat' || i.action === 'cool'));
  let nu: Kant | null = loopt ? (loopt.action as Kant) : null;
  // SunArc gaat nog even door tot net voorbij het doel (de marge tegen aan en uit). Is het
  // doel al gehaald en gebeurt er in huis niets, dan is dat geen verschil om te melden.
  if (nu && echt == null && pz) {
    const doel = nu === 'heat' ? (pz.heatTargetC ?? pz.targetC) : (pz.coolTargetC ?? pz.targetC);
    if (tempC != null && doel != null && (nu === 'heat' ? tempC >= doel : tempC <= doel)) nu = null;
  }
  // SunArc zou stoppen, maar het apparaat moet zijn minimale draaitijd nog afmaken: dan
  // draait het ook bij SunArc nu nog door, net als in huis.
  const draaitDoor = snap.rejected.some((r) => ids.has(r.intent.actuatorId) && (r.intent.action === 'off' || r.intent.action === 'standby') && r.blockedBy === 'min_run_not_elapsed');
  if (!nu && echt && draaitDoor) nu = echt;
  let straks: Wens['straks'] = null;
  if (!nu && !loopt && pz && pz.demand !== 'none') {
    const af = snap.rejected.find((r) => r.intent.zoneId === zone.id && (r.intent.action === 'heat' || r.intent.action === 'cool'));
    const wanneer = wachtOp(af?.blockedBy ?? pz.reason, snap.zonNu);
    if (wanneer) straks = { kant: pz.demand, wanneer };
  }
  return { zone, tempC, nu, doelC: nu && loopt?.setpointC != null ? loopt.setpointC : null, metId: nu && loopt ? loopt.actuatorId : null, straks, echt, telt: !hand && tempC != null, hand };
}

const namen = (lijst: readonly string[], lang: Lang) => (lijst.length <= 1 ? (lijst[0] ?? '') : `${lijst.slice(0, -1).join(', ')}${WOORD[lang].en}${lijst[lijst.length - 1]}`);

/** Wat er onder de kop "SunArc zou" staat voor één kamer. */
function zouTekst(config: SiteConfig, k: Wens, lang: Lang): string {
  const w = WOORD[lang];
  if (k.hand) return w.hand;
  if (k.tempC == null) return w.geenMeting;
  if (k.nu) {
    if (k.echt === k.nu) return w.hetzelfde;
    const met = k.metId ? config.actuators.find((a) => a.id === k.metId)?.name : null;
    return w.naar(w.doen[k.nu], k.doelC != null ? graden(k.doelC, lang) : null, met ? withArticle(met, lang) : null);
  }
  if (k.straks) return w.wachten(w.doen[k.straks.kant], k.straks.wanneer, w.wanneer[k.straks.wanneer]);
  return k.echt ? w.genoeg[k.echt] : w.niets;
}

/** De zin van de strook. */
function zinKijkt(wensen: readonly Wens[], lang: Lang): string {
  const w = WOORD[lang];
  const naam = (k: Wens) => withArticle(k.zone.name, lang);
  const anders = wensen.filter((k) => k.telt && k.nu !== k.echt);
  if (anders.length > 1) return w.zouVeel(anders.length);
  const een = anders[0];
  if (een) return een.nu ? w.zouNu(naam(een), w.doen[een.nu]) : w.zouNiet(naam(een), w.doen[een.echt!]);
  const eerste = wensen.find((k) => k.telt && k.straks);
  if (eerste?.straks) {
    const { kant, wanneer } = eerste.straks;
    const mee = wensen.filter((k) => k.telt && k.straks?.kant === kant && k.straks.wanneer === wanneer);
    const wie = mee.length > 2 ? w.nKamers(mee.length) : namen(mee.map(naam), lang);
    return w.zouStraks(wie, w.doen[kant], wanneer, w.wanneer[wanneer]);
  }
  return w.zelfde;
}

/** Wat SunArc nu zelf doet (besluit 452), voor de strook op Thuis: in hoeveel kamers dat kan, en de zin. */
export interface ResidentZelf {
  readonly van: number;
  readonly zin: string;
  /** Draait er nu iets, of staat het stil door een storing? Anders mag een andere zin voorgaan. */
  readonly bezig: boolean;
}

/** De zin als SunArc zelf regelt: wat er nu echt draait in die kamers. Null als het nergens regelt. */
export function residentZelf(config: SiteConfig, snap: DecisionView, lang: Lang, schaduw: Schaduw): ResidentZelf | null {
  const mee = new Set(meekijkKamers(schaduw, config.zones).map((z) => z.id));
  const zones = config.zones.filter((z) => !mee.has(z.id));
  if (zones.length === 0) return null;
  const w = WOORD[lang];
  const van = config.zones.length;
  if (snap.explanation.failsafe.active) return { van, zin: w.storing, bezig: true };
  const bezig = zones.flatMap((zone) => {
    const tempC = snap.explanation.perZone.find((z) => z.zoneId === zone.id)?.temperatureC ?? null;
    const nu = zone.actuatorIds.map((id) => apparaatNu(snap, id, tempC)).find((a) => a.bezig);
    return nu ? [{ naam: zone.name, kant: nu.bezig!, doelC: nu.doelC }] : [];
  });
  const eerste = bezig[0];
  if (!eerste) return { van, zin: w.nietsNodig, bezig: false };
  const samen = bezig.filter((b) => b.kant === eerste.kant);
  if (samen.length === 1) return { van, zin: w.bezig(cap(eerste.naam), w.doet[eerste.kant], eerste.doelC != null ? graden(eerste.doelC, lang) : null), bezig: true };
  return { van, zin: w.samenDoen(namen(samen.map((b) => b.naam), lang), w.doen[eerste.kant]), bezig: true };
}

export function residentDoet(config: SiteConfig, snap: DecisionView, lang: Lang = 'nl', schaduw: Schaduw = true, plekken: KopPlekken | null = null): ResidentDoet | null {
  // Alleen zolang SunArc meekijkt, en alleen als er kamers meedoen.
  // Een kamer die SunArc zelf regelt (besluit 451), hoort hier niet: daar valt niets te vergelijken.
  const zones = meekijkKamers(schaduw, config.zones);
  if (zones.length === 0) return null;
  const w = WOORD[lang];
  if (snap.explanation.failsafe.active) return { stand: 'kijkt', zin: w.storing, gelijk: 0, van: 0, kamers: [] };
  const wensen = zones.map((zone) => wensVan(snap, zone));
  // Een zone van een kamer (besluit 377) staat als eigen regel onder haar kamer, met haar eigen apparaten.
  const rijen = wensen.flatMap((k): ResidentDoetKamer[] => {
    const delen = (plekken?.zones[k.zone.id] ?? []).map((d) => ({ ...d, apparaten: d.apparaten.filter((id) => k.zone.actuatorIds.includes(id)) })).filter((d) => d.apparaten.length > 0);
    const inDeel = new Set(delen.flatMap((d) => d.apparaten));
    const kamer: ResidentDoetKamer = {
      zoneId: k.zone.id,
      naam: k.zone.name,
      temperatureC: k.tempC,
      echt: inHuis(config, snap, k.zone.actuatorIds.filter((id) => !inDeel.has(id)), k.tempC, lang),
      zou: zouTekst(config, k, lang),
      gelijk: k.telt ? k.nu === k.echt : null,
    };
    return [
      kamer,
      ...delen.map((d): ResidentDoetKamer => ({
        zoneId: `${k.zone.id}:${d.naam}`,
        naam: d.naam,
        temperatureC: d.tempC,
        echt: inHuis(config, snap, d.apparaten, d.tempC ?? k.tempC, lang),
        zou: w.metDeKamer,
        gelijk: null,
        deelVan: k.zone.name,
      })),
    ];
  });
  const tellen = rijen.filter((r) => r.gelijk != null);
  return { stand: 'kijkt', zin: zinKijkt(wensen, lang), gelijk: tellen.filter((r) => r.gelijk).length, van: tellen.length, kamers: rijen };
}
