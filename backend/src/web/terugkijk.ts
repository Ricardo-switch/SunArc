/**
 * Terugkijken met een reden (besluit 445): "waarom sloeg de verwarming vannacht aan", "hoe lang draaide de airco gisteren",
 * "hoe warm was het vannacht op zolder", "hoeveel stroom gebruikte de droger vorige week". Uit het logboek (`today.ts`)
 * en het rapport van Energie; er wordt niets bedacht. Tot een week terug.
 *
 * Zolang SunArc meekijkt (`meekijken`), schakelt de regeling die er al is: dan weet SunArc wel wannéér iets aanging, maar niet
 * waarom, en zegt het erbij wat het zelf gedaan zou hebben. Regelt SunArc zelf, dan staat de reden in zijn eigen besluit.
 */
import { actuatorsOf, type Actuator, type SiteConfig } from '../core/model.js';
import type { ReasonCode } from '../core/decision.js';
import { opmaak } from '../core/opmaak.js';
import { perTaal } from '../taal/index.js';
import type { Fact, Lang, PeriodeCijfers } from './assistant-types.js';
import { Facts } from './assistant.js';
import { inSchaduw, type Schaduw } from './meekijken.js';
import { periodeIn, type Periode } from './periodevraag.js';
import { tijdenRecht } from './aanpaszin.js';
import { leesTijd } from './tedoen.js';
import { partsIn, startOfLocalDay, type TodayReport, type TodaySpan, zonedTime } from './today.js';
import { gewoon, isVraagzin, kamerIn } from './woordzoeker.js';

const MIN = 60_000;
const UUR = 60 * MIN;
const DAG_MS = 24 * UUR;

/** Waar de tijd over gaat: het woord voor in de zin, en van wanneer tot wanneer. */
export interface Terugblik {
  readonly soort: 'waarom' | 'wanneer' | 'warm';
  /** `nacht`, `ochtend`, ...; met `dagen` hoeveel dagen geleden. */
  readonly deel: 'dag' | 'nacht' | 'ochtend' | 'middag' | 'avond' | 'laatst';
  readonly dagen: number;
  readonly vanMs: number;
  readonly totMs: number;
  /** Een tijd in de zin: "om 3 uur". */
  readonly omMs: number | null;
  readonly apparaten: readonly string[];
  readonly kamer: string | null;
  readonly actie: 'heat' | 'cool' | null;
  /** "Waarom ging hij uit?" */
  readonly uit: boolean;
}

/** Alleen het wanneer ervan. */
export type Wanneer = Pick<Terugblik, 'deel' | 'dagen' | 'vanMs' | 'totMs'>;

const AIRCO = /\b(?:airco\w*|ac|air ?con\w*|air conditioner)\b/;
const VERWARMING = /\b(?:verwarming|kachel|cv|ketel|thermostaat|radiator\w*|vloerverwarming|warmtepomp|heating|heater|boiler|thermostat|heat pump|radiators?)\b/;
const WARM = /\b(?:verwarm\w*|warm\w*|stook\w*|gestookt|heat\w*|warming)\b/;
const KOEL = /\b(?:koel\w*|gekoeld|cool\w*)\b/;
/** Het was, of het ging: dan is het al geweest. */
export const TOEN = /\b(?:sloeg|sloegen|ging|gingen|was|waren|werd|deed|deden|stond|stonden|draaide|draaiden|verwarmde|koelde|bleef|sprong|begon|stopte|aangegaan|uitgegaan|aangeslagen|afgeslagen|gedraaid|aangezet|uitgezet|aangestaan|geweest|verwarmd|gekoeld|gestookt|did|was|were|went|turned|came|ran|started|stopped|switched|heated|cooled|been)\b|\b(?:has|have) .*\brun\b/;
const VRAAGT = /^(?:en |and )?(?:waarom|waardoor|hoe|wanneer|hoelang|wat|welke|is|zijn|was|waren|heeft|heb|hebben|ging|gingen|stond|draaide|sloeg|why|how|when|what|which|did|was|were|has|have)\b/;

const WEEKDAG: readonly (readonly string[])[] = [['zondag', 'sunday'], ['maandag', 'monday'], ['dinsdag', 'tuesday'], ['woensdag', 'wednesday'], ['donderdag', 'thursday'], ['vrijdag', 'friday'], ['zaterdag', 'saturday']];

/** Welke dag en welk deel ervan, of null zonder zo'n woord. Alleen wat al geweest is. */
export function deelIn(t: string, nuMs: number, tz: string): Wanneer | null {
  const nu = partsIn(nuMs, tz);
  const op = (dagen: number, uur: number) => zonedTime(nu.y, nu.m, nu.d - dagen, uur, 0, tz);
  const heeft = (re: string) => new RegExp(`\\b(?:${re})\\b`).test(t);
  const maak = (deel: Terugblik['deel'], dagen: number) => {
    const [van, tot] = deel === 'nacht' ? [op(dagen + 1, 22), op(dagen, 8)] : deel === 'ochtend' ? [op(dagen, 5), op(dagen, 12)] : deel === 'middag' ? [op(dagen, 12), op(dagen, 18)] : deel === 'avond' ? [op(dagen, 17), op(dagen - 1, 0)] : [op(dagen, 0), op(dagen - 1, 0)];
    return { deel, dagen, vanMs: van!, totMs: Math.min(tot!, nuMs) };
  };
  const wanneer = (): Wanneer | null => {
    if (heeft('vannacht|afgelopen nacht|gisternacht|last night|overnight|during the night|vorige nacht')) return maak('nacht', 0);
    const weekdag = WEEKDAG.findIndex((namen) => heeft(namen.map((n) => `${n}|${n.replace(/(nacht|avond)$/, '')}(?:ochtend|middag|avond|nacht)`).join('|')));
    const vandaag = new Date(Date.UTC(nu.y, nu.m - 1, nu.d)).getUTCDay();
    const dagen = heeft('eergister\\w*|day before yesterday') ? 2 : heeft('gister\\w*|yesterday') ? 1 : weekdag >= 0 ? (vandaag - weekdag + 7) % 7 || 7 : 0;
    const deel = /\b(?:\w*ochtend|vanmorgen|\w*morgens|morning)\b/.test(t) ? 'ochtend' : /\b(?:\w*middag|\w*middags|afternoon)\b/.test(t) ? 'middag' : /\b(?:\w*avond|\w*avonds|evening)\b/.test(t) ? 'avond' : /\b\w*nacht\b|\bnight\b/.test(t) ? 'nacht' : null;
    if (dagen > 0) return maak(deel ?? 'dag', dagen);
    if (deel && deel !== 'nacht') return maak(deel, 0);
    return heeft('vandaag|today|vanaf vanochtend') ? maak('dag', 0) : null;
  };
  const d = wanneer();
  return d && d.vanMs < nuMs ? d : null;
}

/** Een vraag over wat een apparaat of de temperatuur eerder deed, of null als het daar niet over gaat. */
export function leesTerugblik(ruw: string, config: SiteConfig, nuMs: number, tz: string): Terugblik | null {
  const t = gewoon(ruw);
  if (!VRAAGT.test(t) && !isVraagzin(ruw)) return null;
  const kamer = kamerIn(config, t);
  const deel = deelIn(t, nuMs, tz);
  const uur = /\b(?:om|at|rond|around) (.+)$/.exec(tijdenRecht(ruw).replace(/[?!]/g, ''));
  const toen = TOEN.test(t);
  if (!toen) return null;
  const waarom = /\b(?:waarom|waardoor|hoe komt|hoe kwam|hoe kan|why|how come)\b/.test(t);
  const wanneer = /\b(?:wanneer|hoe laat|hoe lang|hoelang|hoe vaak|when|what time|how long|how often)\b/.test(t);
  const airco = AIRCO.test(t);
  const verwarming = VERWARMING.test(t);
  const kan = config.actuators.filter((a) => a.capabilities.canHeat || a.capabilities.canCool);
  const metNaam = kan.filter((a) => ` ${t} `.includes(` ${gewoon(a.name)} `) || gewoon(a.name).split(' ').some((w) => w.length >= 4 && !AIRCO.test(w) && !VERWARMING.test(w) && ` ${t} `.includes(` ${w} `) && kamerIn(config, w) == null));
  const zone = kamer == null ? null : config.zones.find((z) => z.id === kamer);
  const inKamer = (a: Actuator) => zone == null || actuatorsOf(config, zone).some((x) => x.id === a.id);
  const isAirco = (a: Actuator) => a.capabilities.canCool;
  const warmTemp = /\b(?:hoe (?:warm|koud|heet)|temperatuur|graden|how (?:warm|cold|hot)|temperature|degrees)\b/.test(t);
  // "Was het vannacht koud in de woonkamer": hoe warm het toen was.
  const wasHet = !waarom && deel != null && /^(?:en |and )?(?:was|waren|is|werd|bleef|did) .*\b(?:koud|kil|fris|warm|heet|benauwd|cold|chilly|hot|cool)\b/.test(t);
  // Hoe warm het was: alleen een kamer en een tijd nodig.
  const gisterEnNu = { deel: 'laatst' as const, dagen: 0, vanMs: startOfLocalDay(nuMs, tz) - DAG_MS, totMs: nuMs };
  const warmOp = deel ?? (uur && tijdIn(uur, gisterEnNu, nuMs, tz) != null ? gisterEnNu : null);
  if ((warmTemp || wasHet) && !airco && !verwarming && warmOp) return { soort: 'warm', ...warmOp, omMs: tijdIn(uur, warmOp, nuMs, tz), apparaten: [], kamer, actie: null, uit: false };
  const koud = waarom && /\b(?:koud|kil|fris|warm|heet|benauwd|cold|chilly|hot)\b/.test(t) && deel != null;
  if (!airco && !verwarming && !metNaam.length && !(kamer != null && (KOEL.test(t) || WARM.test(t))) && !koud) return null;
  if (!waarom && !wanneer && !deel) return null;
  // "Waarom staat de verwarming aan" gaat over nu.
  const apparaten = (metNaam.length ? metNaam : kan.filter((a) => inKamer(a) && (airco && !verwarming ? isAirco(a) : verwarming && !airco ? a.capabilities.canHeat && !isAirco(a) : true))).map((a) => a.id);
  if (!apparaten.length) return null;
  const actie = airco || !verwarming ? (KOEL.test(t) ? 'cool' : /\b(?:verwarm\w*|heat\w*)\b/.test(t) && airco ? 'heat' : null) : 'heat';
  // Zonder dag: de laatste keer, vandaag of gisteren.
  const blik = deel ?? gisterEnNu;
  return { soort: waarom ? 'waarom' : 'wanneer', ...blik, omMs: tijdIn(uur, blik, nuMs, tz), apparaten, kamer, actie, uit: waarom && /\b(?:uit|af|stopte|gestopt|off|stopped|stop)\b/.test(t) };
}

/** "Om 3 uur" in dat deel van de dag; zonder deel de laatste keer dat het zo laat was. */
function tijdIn(uur: RegExpExecArray | null, d: Pick<Terugblik, 'vanMs' | 'totMs'>, nuMs: number, tz: string): number | null {
  if (!uur) return null;
  const r = leesTijd(`om ${uur[1]!}`, startOfLocalDay(d.vanMs, tz), tz) ?? null;
  if (!r) return null;
  const p = partsIn(r.ms, tz);
  const kan: number[] = [];
  for (let dag = 0; dag <= 2; dag++) for (const h of p.h < 12 ? [p.h, p.h + 12] : [p.h]) kan.push(zonedTime(partsIn(d.vanMs, tz).y, partsIn(d.vanMs, tz).m, partsIn(d.vanMs, tz).d + dag, h, p.mi, tz));
  return kan.filter((ms) => ms >= d.vanMs - UUR && ms <= Math.min(nuMs, d.totMs + UUR)).at(-1) ?? null;
}

/** "Vannacht", "gisteravond", "afgelopen zondag". */
export function wanneerNaam(b: Wanneer, tz: string, lang: Lang): string {
  const dagNaam = b.dagen > 2 ? opmaak(perTaal('antwoord')[lang].locale, { timeZone: tz, weekday: 'long' }).format(new Date(b.totMs - 1)) : null;
  return perTaal('terugkijk')[lang].wanneer(b.deel, b.dagen, dagNaam);
}

/** De dagen uit het logboek waar de vraag over gaat, als aantal dagen geleden. */
export function dagenVoor(b: Pick<Terugblik, 'vanMs' | 'totMs'>, nuMs: number, tz: string): number[] {
  const nu = startOfLocalDay(nuMs, tz);
  const terug = (ms: number) => Math.round((nu - startOfLocalDay(ms, tz)) / DAG_MS);
  const uit: number[] = [];
  for (let d = terug(b.vanMs); d >= terug(Math.max(b.vanMs, b.totMs - 1)); d--) uit.push(d);
  return uit;
}

/** Aansluitende stukken over middernacht heen samen. */
function samen(spans: readonly TodaySpan[]): TodaySpan[] {
  const uit: TodaySpan[] = [];
  for (const s of [...spans].sort((a, b) => a.vanMs - b.vanMs)) {
    const v = uit.at(-1);
    if (v && v.actie === s.actie && s.vanMs - v.totMs <= 12 * MIN) uit[uit.length - 1] = { ...v, totMs: Math.max(v.totMs, s.totMs) };
    else uit.push(s);
  }
  // Een stuk eindigt bij de laatste meting waarop het nog aan stond; het ging uit in de minuut erna.
  return uit.map((s) => ({ ...s, totMs: s.totMs + MIN }));
}

export interface TerugAntwoord {
  readonly antwoord: string;
  readonly feiten: readonly Fact[];
  readonly kamer: string | null;
}

/** Zonder dag in de vraag: de dag waarop het voor het laatst aan was. */
function laatsteDag(b: Terugblik, dagen: readonly TodayReport[], nuMs: number, tz: string): Terugblik {
  if (b.deel !== 'laatst') return b;
  const spans = dagen.flatMap((d) => d.apparaten.filter((a) => b.apparaten.includes(a.actuatorId)).flatMap((a) => a.huidig)).filter((s) => b.actie == null || s.actie === b.actie);
  const laatst = Math.max(0, ...spans.map((s) => s.totMs));
  const vandaag = startOfLocalDay(nuMs, tz);
  return laatst === 0 || laatst >= vandaag ? { ...b, deel: 'dag', dagen: 0, vanMs: vandaag, totMs: nuMs } : { ...b, deel: 'dag', dagen: 1, vanMs: startOfLocalDay(vandaag - UUR, tz), totMs: vandaag };
}

/** Het antwoord uit de dagen van het logboek. */
export function terugAntwoord(blik: Terugblik, dagen: readonly TodayReport[], config: SiteConfig, schaduw: Schaduw, nuMs: number, lang: Lang): TerugAntwoord {
  const tz = config.timezone;
  const b = laatsteDag(blik, dagen, nuMs, tz);
  // Regelde SunArc deze kamer toen al zelf (besluit 451)? Van daarvoor zegt het niet "door mij".
  const toen = b.omMs ?? b.vanMs;
  const meekijken = config.zones.some((x) => (b.kamer ? x.id === b.kamer : x.actuatorIds.some((id) => b.apparaten.includes(id))) && inSchaduw(schaduw, x.id, toen)) || schaduw === true;
  const z = perTaal('terugkijk')[lang];
  const reden = z.reden;
  const f = new Facts(lang, tz);
  const klok = (ms: number) => f.time('terug.tijd', ms);
  const w = wanneerNaam(b, tz, lang);
  const uit = (delen: readonly (string | null)[]): TerugAntwoord => ({ antwoord: delen.filter(Boolean).join(' '), feiten: f.list, kamer: b.kamer });
  const kwartier = (zoneId: string, ms: number): number | null => {
    const d = dagen.find((x) => ms >= x.vanMs && ms < x.totMs);
    const rij = d?.zones.find((x) => x.zoneId === zoneId)?.kwartieren;
    const i = d ? Math.floor((ms - d.vanMs) / (15 * MIN)) : -1;
    return rij?.[i] ?? rij?.[i - 1] ?? null;
  };
  const gemeten = dagen.some((d) => d.zones.some((x) => x.kwartieren.some((k) => k != null)) || d.kwartieren.some((k) => k.netW != null) || d.apparaten.some((a) => a.huidig.length || a.smartClimate.length));
  if (!gemeten) return uit([z.geenGegevens(w)]);

  const warmte = (zoneId: string): string | null => {
    const zone = config.zones.find((x) => x.id === zoneId);
    if (!zone) return null;
    if (b.omMs != null) {
      const c = kwartier(zoneId, b.omMs);
      return c == null ? null : z.toenWarm(klok(b.omMs), f.temp('terug.temperatuur', c), zone.name);
    }
    const c: number[] = [];
    for (let ms = b.vanMs; ms < b.totMs; ms += 15 * MIN) {
      const x = kwartier(zoneId, ms);
      if (x != null) c.push(x);
    }
    return c.length ? z.vanTot(w, f.temp('terug.laagst', Math.min(...c)), f.temp('terug.hoogst', Math.max(...c)), zone.name) : null;
  };
  if (b.soort === 'warm') {
    const zinnen = (b.kamer ? [b.kamer] : config.zones.map((x) => x.id)).map(warmte).filter(Boolean);
    return uit(zinnen.length ? zinnen : [z.geenGegevens(w)]);
  }

  const besluiten = dagen.flatMap((d) => d.besluiten);
  /**
   * Zonder besluit telt het logboek wat er echt aan staat als wat SunArc wil. Koos het pas later zelf voor aan, dan begint
   * "zou" daar; behalve aan het begin van de dag, want dan liep het door.
   */
  const vanafBesluit = (id: string, s: TodaySpan): TodaySpan => {
    const eerste = besluiten.find((x) => x.tMs >= s.vanMs && x.tMs <= s.totMs && x.redenen.some((r) => r.actuatorId === id && r.actie === s.actie));
    return eerste && !dagen.some((d) => s.vanMs - d.vanMs <= 2 * MIN && s.vanMs >= d.vanMs) ? { ...s, vanMs: eerste.tMs } : s;
  };
  const raakt = (s: TodaySpan) => s.totMs >= b.vanMs && s.vanMs <= b.totMs && (b.actie == null || s.actie === b.actie);
  const per = b.apparaten.map((id) => {
    const rij = dagen.flatMap((d) => d.apparaten.filter((a) => a.actuatorId === id));
    return { id, naam: config.actuators.find((a) => a.id === id)!.name, echt: samen(rij.flatMap((r) => r.huidig)).filter(raakt), wil: samen(rij.flatMap((r) => r.smartClimate)).map((s) => vanafBesluit(id, s)).filter(raakt) };
  });
  /** Waarom SunArc dit apparaat rond dat moment aan of uit wilde: uit het besluit zelf. */
  const redenVan = (id: string, ms: number, aan: boolean, totMs = ms): string | null => {
    const r = besluiten
      .filter((x) => x.tMs >= ms - 6 * MIN && x.tMs <= totMs + 6 * MIN)
      .sort((p, q) => Math.abs(p.tMs - ms) - Math.abs(q.tMs - ms))
      .flatMap((x) => x.redenen)
      .find((x) => x.actuatorId === id && (x.actie === 'heat' || x.actie === 'cool') === aan)?.reden;
    return r && r in reden ? reden[r as ReasonCode] : null;
  };
  const zoneVan = (id: string) => (b.kamer ? config.zones.find((x) => x.id === b.kamer) : config.zones.find((x) => x.actuatorIds.includes(id))) ?? null;
  const toenHet = (id: string, ms: number): string | null => {
    const zone = zoneVan(id);
    const c = zone ? kwartier(zone.id, ms) : null;
    return zone && c != null ? z.hetWas(f.temp('terug.temperatuur', c), zone.name) : null;
  };
  const tijden = (s: readonly TodaySpan[]) => z.tijden(s.slice(0, 3).map((x) => ({ van: klok(x.vanMs), tot: x.totMs >= nuMs - 10 * MIN ? null : klok(x.totMs) })), s.length - 3);

  // Een vraag over één moment, of over waarom: de keer die het best past.
  const kies = (s: readonly TodaySpan[]): TodaySpan | null => {
    if (!s.length) return null;
    if (b.omMs == null) return blik.deel === 'laatst' ? s.at(-1)! : [...s].sort((p, q) => Number(q.vanMs >= b.vanMs) - Number(p.vanMs >= b.vanMs) || q.totMs - q.vanMs - (p.totMs - p.vanMs))[0]!;
    const af = (x: TodaySpan) => (b.uit ? Math.abs(x.totMs - b.omMs!) : b.omMs! >= x.vanMs && b.omMs! <= x.totMs ? 0 : Math.min(Math.abs(x.vanMs - b.omMs!), Math.abs(x.totMs - b.omMs!)));
    const beste = [...s].sort((p, q) => af(p) - af(q))[0]!;
    return af(beste) <= UUR ? beste : null;
  };
  // Noemt de vraag één soort apparaat, dan gaat het over wat er echt aan was.
  const aan = per.filter((p) => p.echt.length);
  const delen: (string | null)[] = [];
  if (b.soort === 'wanneer') {
    if (!aan.length) delen.push(z.nietAan(z.namen(per.map((p) => p.naam)), per.length > 1, w));
    for (const p of aan.slice(0, 3)) {
      const som = p.echt.reduce((n, s) => n + s.totMs - s.vanMs, 0);
      delen.push(z.draaide(p.naam, w, tijden(p.echt), p.echt.length > 1 && som >= MIN ? f.duration('terug.duur', som) : null));
    }
    if (meekijken) {
      const zou = per.filter((p) => p.wil.length).slice(0, 2);
      if (zou.length) for (const p of zou) delen.push(z.zouDraaien(aan.length === 1 && aan[0] === p ? null : p.naam, p.wil[0]!.actie as 'heat' | 'cool', tijden(p.wil), redenVan(p.id, p.wil[0]!.vanMs, true, p.wil[0]!.totMs)));
      else delen.push(z.zouNiet(per.length > 1));
    }
    return uit(delen);
  }
  const keuze = aan.map((p) => ({ p, s: kies(p.echt) })).filter((x): x is { p: (typeof per)[number]; s: TodaySpan } => x.s != null).sort((x, y) => y.s.vanMs - x.s.vanMs);
  if (!keuze.length) {
    delen.push(z.nietAan(z.namen(per.map((p) => p.naam)), per.length > 1, b.omMs != null ? z.om(klok(b.omMs)) : w));
    if (b.kamer) delen.push(warmte(b.kamer));
  }
  for (const { p, s } of keuze.slice(0, 2)) {
    const loopt = s.totMs >= nuMs - 10 * MIN;
    const actie = s.actie as 'heat' | 'cool';
    if (meekijken) {
      delen.push(z.gingAan(p.naam, w, klok(s.vanMs), loopt ? null : klok(s.totMs), actie), toenHet(p.id, b.uit ? s.totMs : s.vanMs), z.nietIk);
      continue;
    }
    const door = redenVan(p.id, s.vanMs, true);
    if (b.uit && !loopt) {
      const af = redenVan(p.id, s.totMs, false);
      delen.push(af ? z.zetteUit(p.naam, w, klok(s.totMs), af) : z.gingUit(p.naam, w, klok(s.totMs)), toenHet(p.id, s.totMs), af ? null : z.nietDoorMij);
    } else if (door) delen.push(z.zetteAan(p.naam, w, klok(s.vanMs), loopt ? null : klok(s.totMs), actie, door), toenHet(p.id, s.vanMs));
    else delen.push(z.gingAan(p.naam, w, klok(s.vanMs), loopt ? null : klok(s.totMs), actie), toenHet(p.id, s.vanMs), z.nietDoorMij);
  }
  if (meekijken) {
    // Wat SunArc zelf gedaan zou hebben, met zijn reden: dat staat in het besluit.
    const zou = per.map((p) => ({ p, s: b.omMs != null ? kies(p.wil) : (p.wil.find((x) => keuze.some((k) => k.s.vanMs <= x.totMs && x.vanMs <= k.s.totMs)) ?? p.wil[0] ?? null) })).filter((x): x is { p: (typeof per)[number]; s: TodaySpan } => x.s != null);
    if (zou.length) for (const { p, s } of zou.slice(0, 2)) delen.push(z.zouDraaien(keuze.length === 1 && keuze[0]!.p === p ? null : p.naam, s.actie as 'heat' | 'cool', tijden([s]), redenVan(p.id, s.vanMs, true, s.totMs)));
    else delen.push(z.zouNiet(per.length > 1));
  }
  return uit(delen);
}

/* ------------------------------------------------------ één apparaat over een periode */

/** Hoe mensen een apparaat noemen, en onder welke naam het in Energie kan staan. */
const SOORTEN: readonly (readonly [RegExp, RegExp])[] = [
  [/\b(?:airco\w*|air ?con\w*|air conditioners?)\b/, /airco|air ?con|\bac\b/],
  [/\b(?:wasmachine|washing machine|washer)\b/, /wasmachine|washing|washer/],
  [/\b(?:droger|wasdroger|dryer|tumble dryer)\b/, /droger|dryer/],
  [/\b(?:vaatwasser|vaatwasmachine|afwasmachine|dishwasher)\b/, /vaatwas|afwas|dishwasher/],
  [/\b(?:auto|laadpaal|laden van de auto|car|charger|ev)\b/, /auto|laadpaal|laden|\bev\b|car|charger/],
  [/\b(?:boiler|warm water|water heater|hot water)\b/, /boiler|warm ?water|water heater/],
  [/\b(?:jacuzzi|hot ?tub|bubbelbad)\b/, /jacuzzi|hot ?tub|spa|bubbelbad/],
  [/\b(?:koelkast|fridge|refrigerator)\b/, /koelkast|fridge/],
  [/\b(?:vriezer|freezer)\b/, /vriezer|freezer/],
  [/\b(?:warmtepomp|heat pump)\b/, /warmtepomp|heat pump/],
  [/\b(?:tv|televisie|television)\b/, /\btv\b|televisi/],
];
const VERBRUIK = /\b(?:verbruik\w*|gebruik\w*|stroom|kwh|kost\w*|energie|used?|using|usage|consum\w*|power|energy|electricity|cost\w*)\b/;

export interface ApparaatVraag {
  readonly periode: Periode;
  /** Staat dit apparaat in de naam? */
  readonly past: (naam: string) => boolean;
}

/** "Hoeveel stroom gebruikte de droger vorige week": één apparaat over een periode, of null. `namen` zijn de apparaten met een meter. */
export function leesApparaatVraag(ruw: string, namen: readonly string[]): ApparaatVraag | null {
  const t = gewoon(ruw);
  if (!/^(?:en |and )?(?:hoeveel|wat|hoe veel|how much|what)\b/.test(t) || !VERBRUIK.test(t)) return null;
  const periode = periodeIn(t);
  if (!periode) return null;
  const vol = [...namen].sort((a, b) => b.length - a.length).find((n) => gewoon(n).length > 2 && ` ${t} `.includes(` ${gewoon(n)} `));
  if (vol) return { periode, past: (n) => gewoon(n) === gewoon(vol) };
  for (const [vraag, naam] of SOORTEN) {
    if (vraag.test(t)) return { periode, past: (n) => naam.test(gewoon(n)) };
  }
  return null;
}

export function apparaatAntwoord(v: ApparaatVraag, c: PeriodeCijfers | 'toekomst' | null, tz: string, lang: Lang): TerugAntwoord {
  const z = perTaal('vraag')[lang];
  const k = perTaal('terugkijk')[lang];
  const f = new Facts(lang, tz);
  const uit = (antwoord: string): TerugAntwoord => ({ antwoord, feiten: f.list, kamer: null });
  if (c === 'toekomst') return uit(z.periodeToekomst);
  if (c == null) return uit(z.verbruikOnbekend);
  const raak = (c.rapport.apparaten ?? []).filter((a) => !a.rest && v.past(a.naam));
  if (!raak.length) return uit(k.geenMeter);
  const p = v.periode;
  const maanden = perTaal('opbrengst')[lang].maanden;
  const [jaar, maand] = c.datum.split('-').map(Number) as [number, number];
  const w = p.soort === 'maand' ? z.inPeriode(jaar === c.ditJaar ? maanden[maand - 1]! : f.datum('periode', `${maanden[maand - 1]} ${jaar}`)) : 'jaar' in p ? z.inPeriode(f.datum('periode', String(jaar))) : (p.soort === 'dag' ? z.dagNaam : p.soort === 'week' ? z.weekNaam : z.jaarNaam)[p.terug]!;
  return uit(
    raak
      .slice(0, 4)
      .map((a) => k.gebruikte(a.naam, w, f.energy(`apparaat.${a.id}`, a.kwh * 1000), a.zonKwh != null && a.zonKwh >= 0.1 ? f.energy(`apparaat.${a.id}.zon`, a.zonKwh * 1000) : null, a.kosten != null ? f.euro(`apparaat.${a.id}.euro`, a.kosten) : null, c.loopt))
      .join(' '),
  );
}
