/**
 * Iets dat al gepland is aanpassen met een zin (besluit 445): "het moet tot 00:00", "verander de tijd naar 17:00", "een
 * half uur later", "toch 21 graden", "liever morgen". Alleen lezen wat iemand wil veranderen; welk onderdeel het is en wat
 * eruit komt, doet `routes/aanpassen.ts`.
 *
 * De zin moet helemaal kloppen: blijft er een woord over dat hier niet hoort ("de zolder", "nachttemperatuur"), dan gaat hij
 * over iets anders en verandert er niets.
 */
import { GEWOON_MS, leesEind, leesGraden, TOT, UREN, UUR_WOORD } from './buitenzin.js';
import { EEN_KEER, leesHerhaal, leesPlanTijd, type Herhaal, type Moment } from './gepland.js';
import { kaal, leesTijd } from './tedoen.js';
import { partsIn, startOfLocalDay, zonedTime } from './today.js';

const MIN = 60_000;
const UUR = 60 * MIN;

const DAG = /\b(?:vandaag|morgen|overmorgen|(?:maan|dins|woens|donder|vrij|zater|zon)dag|today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/;
const DAGDEEL = /\b(?:vanavond|vanmiddag|vanochtend|vanmorgen|vannacht|(?:'s |s )(?:avonds|middags|ochtends|morgens)|avond|middag|ochtend|tonight|in the (?:morning|afternoon|evening))\b/;
const ZON = /\b(?:zonsondergang|zonsonder|zonsopkomst|zonsopgang|sunset|sunrise)\b/;
const TIJD = `(?:\\d{1,2}:\\d{2}(?: uur)?|half ${UUR_WOORD}|kwart (?:over|voor) ${UUR_WOORD}|${UUR_WOORD} (?:uur|o'?clock)|middernacht|midnight)`;
/** Het dagdeel achter een tijd: "tien uur 's avonds". */
const DEEL = "(?: (?:'s|s) (?:avonds|middags|ochtends|morgens)| in the (?:morning|afternoon|evening))?";
const EEN_TIJD = new RegExp(`\\b${TIJD}(?= |$)`);

const DUUR = "(?:(een |a |1 )?(half|kwartier|quarter)(?: of)?(?: an)?(?: uur| hour)?|(anderhalf|een|an|twee|drie|vier|one|two|three|four|[1-4]) (?:uur|uurtje|hours?)|(vijf|tien|twintig|dertig|veertig|vijf en veertig|five|ten|fifteen|twenty|thirty|\\d{1,3}) (?:minuten|minuut|min|minutes?))";
const MINUTEN: Readonly<Record<string, number>> = { vijf: 5, tien: 10, twintig: 20, dertig: 30, veertig: 40, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
function duurMs(m: RegExpExecArray): number {
  if (m[2]) return (m[2] === 'half' ? 30 : 15) * MIN;
  if (m[3]) return (m[3] === 'an' ? 1 : (UREN[m[3]] ?? Number(m[3]))) * UUR;
  return (MINUTEN[m[4]!] ?? Number(m[4])) * MIN;
}

/** Iemand zegt zelf dat er iets anders moet. */
const VERANDER = /\b(?:verander|veranderen|wijzig|wijzigen|verzet|verzetten|verschuif|verschuiven|verplaats|verplaatsen|verleng|verlengen|pas .*\baan|aanpassen|change|move|reschedule|shift|extend|adjust)\b/;

/** Woorden die er in zo'n zin bij horen, en niets anders zeggen. */
const VUL = new Set(
  ('alleen enkel only en and het hij hem die dat dit er de een ze ook ik je we wij jij u maar toch liever nee ja ok oke goed graag eigenlijk even alsjeblieft dan sorry oh wacht bedoel bedoelde beter juist wel nog pas al ' +
    'moet mag kan kun wil wilt wilde wou zou zal hoeft doe doen maak maken zet zetten laat laten word wordt worden is zijn ga gaan gaat blijf blijven blijft duren duurt lopen loopt staan staat begin beginnen begint starten start klaar warm verwarmd stoppen stop eindigen eindigt ' +
    'verander veranderen wijzig wijzigen verzet verzetten verschuif verschuiven verplaats verplaatsen verleng verlengen pas aan aanpassen op naar tot om van voor bij in met plaats vanaf uur tijd tijden tijdstip begintijd starttijd eindtijd temperatuur doel graden taak planning geplande opdracht herinnering verwarming kachel ' +
    'i you we it its that this the a an to at of for from instead actually please no yes sorry rather better make set put let change move reschedule shift extend adjust should must needs need want would like can could be been have has do does stay keep run on until till start begin end stop time times temperature degrees task reminder planned heating hot ready not niet by').split(' '),
);

/** Alleen in een zin die zelf zegt dat er iets anders moet: beleefde en langere vormen, zoals "wil je zorgen dat". */
const VUL_VERANDER = new Set(
  ('verwarm verwarmen verwarmt zorg zorgen ervoor zodat plan plannen gepland ingepland ingeplande instelling deze nieuw nieuwe ander andere eind einde uitgaat aangaat uitgaan aangaan kunnen kunt willen zou zouden aangepast veranderd gewijzigd verschoven verzetten laatste graag me mij voor ' +
    'heat heated schedule scheduled new different one my ending finish would').split(' '),
);

/** Wat er aan een geplande taak verandert. */
export interface Wijziging {
  /** Een ander begin; bij een zonsmoment ook hoe hij aan de zon hangt. */
  readonly beginMs: number | null;
  readonly moment: Moment | null;
  /** Zoveel eerder (negatief) of later. */
  readonly schuifMs: number | null;
  /** Alleen een ander eind. */
  readonly eind: { readonly ms: number } | { readonly schuifMs: number } | null;
  readonly doelC: number | null;
  readonly graden: number | null;
  readonly herhaal: Herhaal | null;
  /** Het gevraagde begin is al geweest. */
  readonly voorbij: boolean;
  /** Het gevraagde eind ligt niet na het begin. */
  readonly eindTeVroeg: boolean;
  /** Er moet iets anders, maar niet gezegd wat: "kan het ook later?" */
  readonly hoeLaat: boolean;
}

/** Een zin klaar om te lezen: "17 00" en "5 pm" als tijd. */
export function tijdenRecht(ruw: string): string {
  return ruw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\b(om|naar|na|tot|op|van|rond|vanaf|tegen|at|to|until|till|from|by) (\d{1,2})[ .]([0-5]\d)\b(?! ?(?:graden|graad|degrees|minuten|min))/g, '$1 $2:$3')
    // "Doe maar 23 00", "make it 23 00": een kale tijd aan het eind.
    .replace(/(^|\b(?:maar|toch|nee|it|no|er|van|wordt|is) )([01]?\d|2[0-3])[ .]([0-5]\d)(?= van$|$)/, '$1om $2:$3')
    .replace(/\b(\d{1,2})(?::(\d{2}))? ?([ap])\.?m\b\.?/g, (_, u: string, m: string | undefined, d: string) => `${String((Number(u) % 12) + (d === 'p' ? 12 : 0)).padStart(2, '0')}:${m ?? '00'}`);
}

/**
 * Zoals spraak het opschrijft: "na elf uur" is naar elf uur, "elk uur" elf uur, en "deindtijd" de
 * eindtijd. Alleen voor een zin die zelf zegt dat er iets anders moet: daarbuiten betekent "na elf uur" iets anders.
 */
export function spraakRecht(recht: string): string {
  return recht
    .replace(/\b(eind|begin|start) tijd(en)?\b/g, '$1tijd$2')
    .replace(/\bde?(eindtijd|indtijd)\b/g, 'eindtijd')
    .replace(/\b(na|naar|om|tot|van) elk uur\b/g, '$1 elf uur')
    .replace(new RegExp(`\\bna (?=${TIJD}(?:[ ,.?!]|$))`, 'g'), 'naar ');
}

/** De dag van het onderdeel zelf ("de taak van morgen") zegt welke, niet wanneer het moet worden; weg, als er nog een tijd of dag overblijft. */
export function zonderEigenDag(recht: string, beginMs: number, nuMs: number, tz: string): string {
  const t = recht.replace(/\b(morgen|overmorgen|\w+dag)(middag|avond)\b/g, '$1 $2');
  const m = DAG.exec(t);
  if (!m) return recht;
  const dag = leesTijd(`${m[0]} om 12:00`, nuMs, tz);
  const [a, b] = [partsIn(dag?.ms ?? 0, tz), partsIn(beginMs, tz)];
  const zonder = t.replace(new RegExp(`\\b(?:(?:van|voor|for|from|on|op) )?${m[0]}\\b`), ' ').replace(/\s+/g, ' ').trim();
  return dag && a.d === b.d && a.m === b.m && (EEN_TIJD.test(zonder) || DAG.test(zonder)) ? zonder : recht;
}

/** "die van 16:00", "van vier uur naar vijf uur": welke van de geplande taken. */
export function leesWelke(tekst: string): { readonly klok: readonly string[]; readonly rest: string } {
  const m = new RegExp(`\\b(?:die|taak|one|task) (?:van|from|at) (${TIJD}${DEEL})(?=[ ,]|$)|\\b(?:van|from) (${TIJD}${DEEL})(?=, | (?:naar|to|moet|mag)\\b|$)`).exec(tekst);
  const gezegd = m?.[1] ?? m?.[2];
  if (!m || !gezegd) return { klok: [], rest: tekst };
  const k = klokken(gezegd);
  return k.length ? { klok: k, rest: tekst.replace(m[0], ' ').replace(/\s+/g, ' ').trim() } : { klok: [], rest: tekst };
}

/** Een gezegde tijd als klok; "tien uur" kan ochtend en avond zijn. */
function klokken(gezegd: string): string[] {
  const t = leesTijd(`om ${gezegd.replace(/middernacht|midnight/, '00:00')}`, Date.UTC(2026, 0, 1), 'UTC');
  if (!t) return [];
  const p = partsIn(t.ms, 'UTC');
  const zeg = (h: number) => `${String(h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`;
  return p.h >= 1 && p.h < 12 && !/\b0\d:/.test(gezegd) && !DAGDEEL.test(gezegd) ? [zeg(p.h), zeg(p.h + 12)] : [zeg(p.h)];
}

/** Een tijd en een dag die zeggen welke taak: "de taak van morgen om tien uur". `rest` is de zin zonder. */
export function wanneerWelke(tekst: string, nuMs: number, tz: string): { readonly klok: readonly string[]; readonly dagMs: number | null; readonly rest: string } {
  let t = ` ${tekst.replace(/\b(morgen|overmorgen|\w+dag)(middag|avond|ochtend)\b/g, '$1 $2')} `;
  const tijd = new RegExp(`\\b${TIJD}${DEEL}(?= |$)`).exec(t)?.[0] ?? null;
  if (tijd) t = t.replace(tijd, ' ');
  const vandaag = /\b(?:vandaag|vanavond|vanmiddag|vanochtend|vanmorgen|today|tonight)\b/.exec(t)?.[0];
  const dag = vandaag ?? DAG.exec(t)?.[0] ?? null;
  if (dag) t = t.replace(dag, ' ');
  const dagMs = vandaag ? nuMs : dag ? (leesTijd(`${dag} om 12:00`, nuMs, tz)?.ms ?? null) : null;
  return { klok: tijd ? klokken(tijd) : [], dagMs, rest: t.replace(new RegExp(DAGDEEL.source, 'g'), ' ').replace(/\s+/g, ' ').trim() };
}

export const isVerander = (tekst: string): boolean => VERANDER.test(tekst);
/** Gaat de zin over een tijd? Zonder dat, en zonder dat er net iets gepland is, kan "verander de temperatuur" over het hele huis gaan. */
export const noemtTijd = (tekst: string): boolean => EEN_TIJD.test(tekst) || DAG.test(tekst) || ZON.test(tekst) || /\b(?:tijd|tijdstip|begintijd|starttijd|eindtijd|later|eerder|langer|korter|time|earlier|sooner|longer|shorter)\b/.test(tekst);

/** De tijd in de zin, het dichtst bij hoe laat het eerst was; null als er geen tijd staat, 0 als die al geweest is. */
function kiesBegin(t: string, oudMs: number, nuMs: number, tz: string): number | null {
  const uur = EEN_TIJD.exec(t);
  const dag = DAG.test(t);
  const deel = DAGDEEL.test(t);
  if (!uur && !dag && !deel) return null;
  const oud = partsIn(oudMs, tz);
  const zin = t.replace(/\b(?:middernacht|midnight)\b/g, 'om 00:00').replace(/\bvandaag\b|\btoday\b/g, ' ');
  // De dag waar het om gaat: genoemd, vandaag, of dezelfde als eerst.
  const vandaag = /\b(?:vandaag|today|vanavond|vanmiddag|vanochtend|vanmorgen|vannacht|tonight)\b/.test(t);
  const anderDag = dag && !vandaag;
  if (!uur && !deel) {
    const d = vandaag ? partsIn(nuMs, tz) : partsIn(leesTijd(zin, nuMs, tz)?.ms ?? oudMs, tz);
    const ms = zonedTime(d.y, d.m, d.d, oud.h, oud.mi, tz);
    return ms > nuMs ? ms : 0;
  }
  const r = leesTijd(zin, anderDag ? nuMs : startOfLocalDay(vandaag ? nuMs : oudMs, tz), tz);
  if (!r) return null;
  const p = partsIn(r.ms, tz);
  // "Vijf uur" is ook 17:00; "05:00" en "'s ochtends" zijn duidelijk.
  const twee = p.h >= 1 && p.h < 12 && !deel && !/\b0\d:\d\d/.test(t);
  const kan = [r.ms, ...(twee ? [zonedTime(p.y, p.m, p.d, p.h + 12, p.mi, tz)] : [])].filter((ms) => ms > nuMs);
  return kan.sort((a, b) => Math.abs(a - oudMs) - Math.abs(b - oudMs))[0] ?? 0;
}

/** Een nieuw eind: de eerstvolgende keer dat het zo laat is na het begin, het dichtst bij het eind van nu; 0 als dat er niet is. */
function kiesEind(t: string, oud: { readonly beginMs: number; readonly eindMs: number }, nuMs: number, tz: string): number | null {
  const zin = t.replace(DAG, ' ').replace(/\b(?:middernacht|midnight)\b/g, 'om 00:00');
  const r = leesTijd(zin, startOfLocalDay(oud.beginMs, tz), tz);
  if (!r) return null;
  const p = partsIn(r.ms, tz);
  const vaag = !DAGDEEL.test(t) && !/\b0\d:\d\d/.test(zin);
  const uren = vaag && p.h >= 1 && p.h <= 12 ? [p.h, (p.h + 12) % 24] : [p.h];
  const vanaf = Math.max(nuMs, oud.beginMs);
  const b = partsIn(vanaf, tz);
  const kan = uren.flatMap((h) => [0, 1].map((n) => zonedTime(b.y, b.m, b.d + n, h, p.mi, tz))).filter((ms) => ms > vanaf && ms - vanaf <= 10 * UUR);
  return kan.sort((x, y) => Math.abs(x - oud.eindMs) - Math.abs(y - oud.eindMs))[0] ?? 0;
}

/**
 * Wat er in de zin verandert aan iets dat van `oud.beginMs` tot `oud.eindMs` gepland staat; null als de zin er niet over
 * gaat. `namen` zijn de woorden van het onderdeel zelf: die mogen erin staan.
 */
export function leesWijziging(
  tekst: string,
  oud: { readonly beginMs: number; readonly eindMs: number | null; readonly graden: boolean },
  namen: readonly string[],
  nuMs: number,
  tz: string,
  plek: { readonly latDeg: number; readonly lonDeg: number } | null,
  /** Uit de rest van de zin bleek al dat het over het eind gaat: "van tien naar elf uur", en om tien uur gaat hij uit. */
  overEind = false,
): Wijziging | null {
  const verander = VERANDER.test(tekst);
  let t = ` ${tekst} `;
  const weg = (s: string) => (t = t.replace(s, ' ').replace(/\s+/g, ' '));
  // Graden eerst, uit de gewone zin: `kaal` haalt de komma eruit.
  let graden: number | null = null;
  let doelC: number | null = null;
  if (oud.graden) {
    const g = /\b(?:nog )?(?:(een half|halve|half a|een|twee|drie|a|one|two|three|[1-5]) (?:graad|graden|graadje|degrees?) |(?:iets|wat|a bit|a little) )(warmer|hoger|kouder|lager|koeler|higher|cooler|colder|lower)\b/.exec(t);
    if (g) {
      const n = !g[1] || g[1] === 'a' ? 1 : /half|halve/.test(g[1]) ? 0.5 : (UREN[g[1]] ?? Number(g[1]));
      graden = /warmer|hoger|higher/.test(g[2]!) ? n : -n;
      weg(g[0]);
    } else if (/\bgra(?:ad|den)\b|°|\bdegrees\b/.test(t) || !/\b(?:tijd\w*|begintijd|starttijd|eindtijd|time|uur)\b/.test(t)) {
      const x = leesGraden(t);
      if (x.doelC != null && x.doelC >= 5) (doelC = x.doelC), (t = ` ${x.rest} `);
    }
  }
  t = ` ${kaal(t)} `.replace(/\b(morgen|overmorgen|\w+dag)(middag|avond)\b/g, '$1 $2');
  // "De tijd naar 17": zonder graden is dat een uur.
  t = t.replace(new RegExp(`\\b(naar|om|to|at|tot|until|till) (${UUR_WOORD})(?= (?:in plaats|instead|alsjeblieft|please)|(?: (?:'s|s) \\w+)?${verander ? '(?: (?:aan|aanpassen|veranderen|wijzigen|verzetten|verschuiven|verplaatsen|zetten|doen|maken))?' : ''} $)`, 'g'), '$1 $2 uur');
  // "Niet vandaag maar zaterdag": alleen de dag die overblijft telt.
  t = t.replace(new RegExp(`\\b(?:niet|not) (?:op |om |tot |naar |at |on |until |till |to )?(?:${DAG.source}|${TIJD})(?= )`), ' ');
  const { herhaal, rest } = leesHerhaal(t.trim());
  t = ` ${rest} `;
  // "Een half uur later", "een uur langer": schuiven.
  let schuifMs: number | null = null;
  let eind: Wijziging['eind'] = null;
  const uit = overEind || /\b(?:uit|uitgaat|uitgaan|off|stop\w*|eind\w*|end)\b/.test(t);
  const schuif = new RegExp(`\\b(?:nog )?${DUUR} (?:more )?(later|eerder|vroeger|langer|korter|earlier|sooner|longer|shorter)\\b`).exec(t);
  if (schuif) {
    const n = duurMs(schuif) * (/eerder|vroeger|korter|earlier|sooner|shorter/.test(schuif[5]!) ? -1 : 1);
    if (uit || /langer|korter|longer|shorter/.test(schuif[5]!)) eind = { schuifMs: n };
    else schuifMs = n;
    weg(schuif[0]);
  }
  // "Verleng het met een half uur": langer, zonder dat woord.
  const met = schuif || !/\b(?:verleng|verlengen|extend)\b/.test(t) ? null : new RegExp(`\\b(?:met|by) ${DUUR}(?= )`).exec(t);
  if (met) {
    eind = { schuifMs: duurMs(met) };
    weg(met[0]);
  }
  let voorbij = false;
  let eindTeVroeg = false;
  let beginMs: number | null = null;
  let moment: Moment | null = null;
  // Tot wanneer; het begin kan er ook in staan ("van 17:00 tot 23:00"), dus de tekst van het eind pas straks lezen.
  const tot = TOT.exec(t.replace(/ $/, '')) ?? /\b(?:tot|until|till) (\d{1,2}:\d{2})\b/.exec(t);
  if (tot) weg(tot[0]);
  if (ZON.test(t)) {
    const p = leesPlanTijd(t, nuMs, tz, plek);
    if (!p?.zon) return null;
    (beginMs = p.ms), (moment = p.moment), (t = ` ${p.rest} `);
  } else {
    t = t.replace(new RegExp(`\\b(?:naar|op|tegen|rond|vanaf|van|to|from|by|around) (?=${TIJD}(?: |$))`), 'om ');
    // Alleen een tijd: "nee doe maar 23:00".
    t = t.replace(new RegExp(`(?<!\\b(?:om|at|half|over|voor|past)) (?=\\d{1,2}:\\d{2}(?: |$))`), ' om ');
    const nieuwEind = tot == null && uit && oud.eindMs != null && EEN_TIJD.test(t);
    const ms = nieuwEind ? kiesEind(t, { beginMs: oud.beginMs, eindMs: oud.eindMs! }, nuMs, tz) : kiesBegin(t, tot == null && uit && oud.eindMs != null ? oud.eindMs : oud.beginMs, nuMs, tz);
    if (ms != null) {
      if (uit && tot == null) eind = { ms };
      else beginMs = ms;
      if (ms === 0) (voorbij = !nieuwEind), (eindTeVroeg = nieuwEind), (beginMs = null), (eind = null);
      t = ` ${t.replace(EEN_TIJD, ' ').replace(DAGDEEL, ' ').replace(DAG, ' ').replace(DAG, ' ')} `;
    }
  }
  if (tot) {
    const ms = leesEind(tot[1]!, beginMs ?? Math.max(nuMs, oud.beginMs), tz);
    if (ms == null) return null;
    eind = { ms };
  }
  const later = /\b(?:later|eerder|vroeger|langer|korter|earlier|sooner|longer|shorter)\b/.test(t);
  if (later) t = t.replace(/\b(?:iets|wat|a bit|a little)?\s*(?:later|eerder|vroeger|langer|korter|earlier|sooner|longer|shorter)\b/g, ' ');
  const mag = new Set(namen.flatMap((n) => kaal(n).split(' ')));
  const over = kaal(t).split(' ').filter((w) => /[a-z0-9]/.test(w) && !VUL.has(w) && !(verander && VUL_VERANDER.has(w)) && !mag.has(w) && !['uit', 'aan', 'off'].includes(w));
  if (over.length) return null;
  const iets = beginMs != null || schuifMs != null || eind != null || doelC != null || graden != null || herhaal !== EEN_KEER;
  const hoeLaat = !iets && !voorbij && !eindTeVroeg && (later || (!uit && VERANDER.test(tekst) && /\b(?:tijd|tijdstip|begintijd|starttijd|time)\b/.test(tekst)));
  if (!iets && !voorbij && !eindTeVroeg && !hoeLaat) return null;
  return { beginMs, moment, schuifMs, eind, doelC, graden, herhaal: herhaal === EEN_KEER ? null : herhaal, voorbij, eindTeVroeg, hoeLaat };
}

/** Het nieuwe begin en eind; het eind blijft staan als iemand het zelf noemde, en schuift mee als het gewoon drie uur was. */
export function nieuwVenster(oud: { readonly beginMs: number; readonly eindMs: number; readonly gevraagdMs: number | null }, w: Wijziging, maxMs: number): { readonly beginMs: number; readonly eindMs: number; readonly gevraagdMs: number | null } {
  const beginMs = w.beginMs ?? oud.beginMs + (w.schuifMs ?? 0);
  const vrij = (ms: number) => ({ beginMs, eindMs: Math.min(ms, beginMs + maxMs), gevraagdMs: ms });
  if (w.eind && 'ms' in w.eind) return vrij(w.eind.ms);
  if (w.eind) return vrij((oud.gevraagdMs ?? oud.eindMs) + w.eind.schuifMs + (beginMs - oud.beginMs));
  const wens = oud.gevraagdMs ?? oud.eindMs;
  const gewoon = oud.gevraagdMs == null && oud.eindMs - oud.beginMs === GEWOON_MS;
  if (gewoon || w.schuifMs != null || wens <= beginMs || wens - beginMs > maxMs + UUR * 6) {
    const eindMs = Math.min(beginMs + (wens - oud.beginMs), beginMs + maxMs);
    return { beginMs, eindMs, gevraagdMs: oud.gevraagdMs == null ? null : beginMs + (wens - oud.beginMs) };
  }
  return { beginMs, eindMs: Math.min(wens, beginMs + maxMs), gevraagdMs: oud.gevraagdMs };
}
