/**
 * Een ruimte buiten met een zin (besluit 432): "ik wil om acht uur in het
 * tuinhuis zitten", "maak het tuinhuis morgenavond om half negen 19 graden, tot
 * elf uur", "verwarm de tuinkamer". Alleen lezen wat iemand bedoelt; wanneer de
 * verwarming aan moet, rekent web/buitenklimaat.ts uit.
 *
 * Zijn er lampen in het tuinhuis, dan kan "zet het tuinhuis aan" ook het licht
 * zijn: dan vraagt de assistent welke van de twee.
 */
import { dagIn } from '../core/opmaak.js';
import type { Lang } from './assistant-types.js';
import { perTaal } from '../taal/index.js';
import { EEN_KEER, leesHerhaal } from './gepland.js';
import { isHerinnering, kaal, leesTijd } from './tedoen.js';
import { leesWeghalen, TAAK } from './weghalen.js';
import { isVraagzin } from './woordzoeker.js';

const UUR = 3_600_000;
/** Zoals in het blad: drie uur, als je geen eind noemt. */
export const GEWOON_MS = 3 * UUR;
const HOOGUIT_MS = 6 * UUR;

/** `gevraagdMs` is het eind dat iemand zelf noemde, ook als het verder ligt dan mag; `uitMs` past altijd. */
export type BuitenZin =
  | { readonly soort: 'klaar'; readonly kamer: string; readonly klaarMs: number; readonly uitMs: number; readonly gevraagdMs: number | null; readonly doelC: number | null; readonly voor: string | null }
  | { readonly soort: 'nu'; readonly kamer: string; readonly uitMs: number; readonly gevraagdMs: number | null; readonly doelC: number | null; readonly voor: string | null }
  | { readonly soort: 'uit'; readonly kamer: string }
  | { readonly soort: 'weg'; readonly kamer: string }
  /** Aan of uit, maar er zijn ook lampen onder deze naam: het licht of de verwarming? */
  | { readonly soort: 'welke'; readonly kamer: string; readonly aan: boolean }
  /** De ruimte en verwarmen genoemd, maar niet dat het aan moet: eerst vragen. */
  | { readonly soort: 'zeker'; readonly kamer: string }
  /** Er zitten of straks: hoe laat? */
  | { readonly soort: 'hoelaat'; readonly kamer: string; readonly doelC: number | null };

const GRADEN: Readonly<Record<string, number>> = {
  tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19, twintig: 20,
  eenentwintig: 21, tweeentwintig: 22, drieentwintig: 23, vierentwintig: 24, vijfentwintig: 25,
  ten: 10, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, 'twenty one': 21, 'twenty two': 22,
};

/** Wat over iets anders gaat dan verwarmen. */
export const IETS_ANDERS = /\b(licht|lichten|lamp|lampen|spot|spots|verlichting|scene|scenes|sfeer|scherm|schermen|screen|screens|muziek|tv|televisie|deur|slot|light|lights|lamps?|blinds?|music|door|lock|lijst|lijstje|boodschappen|list)\b/;
export const VRAAG = /^(hoe|is|wat|wanneer|waarom|staat|stond|was|welke|how|what|when|why|which|was|does|did)\b|\b(hoe laat|hoe lang|how long)\b/;
/** Vertellen dat het er al warm is, of dat het minder mag, is geen vraag om te verwarmen. */
const AL_WARM = /\b(te warm|te heet|too warm|too hot|(?:is|was) (?:(?:lekker|al|nu|nog|nice and|already) )*(?:warm|heet|hot)|lager|kouder|koeler|lower|cooler)\b/;
const KOUD = /\b(koud|kil|fris|cold|chilly)\b/;
const WARMTE = /\b(verwarm|verwarmen|verwarming|verwarmd|warm|warmer|stook|stoken|kachel|kachels|haard|heater|heaters|thermostaat|heat|heated|heating|temperatuur)\b/;
const ZITTEN = /\b(zit|zitten|gebruik|gebruiken|werken|eten|naar toe|naartoe|sit|sitting|use|work|eat|be in)\b/;
const NIET = /\b(niet|geen|not|don't|no longer|cancel|annuleer)\b/;

export const UREN: Readonly<Record<string, number>> = { half: 0.5, anderhalf: 1.5, een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
export const UUR_WOORD = "(?:\\d{1,2}|een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const AVOND = "(?: (?:'s|s) (?:ochtends|morgens|middags|avonds)| in the (?:morning|afternoon|evening))?";
export const TOT = new RegExp(`\\b(?:tot|until|till) ((?:om |at )?(?:middernacht|midnight|\\d{1,2}:\\d{2}(?: uur)?|half ${UUR_WOORD}|kwart (?:over|voor) ${UUR_WOORD}|${UUR_WOORD}(?: uur| o'?clock)?)${AVOND})(?= |$)`);

/** Ophouden met verwarmen: "stop de verwarming", "hou op met verwarmen", "schakel hem uit". */
const STOP = /\b(?:stop|stoppen|kap|kappen|ophouden|(?:hou|houd) (?:maar )?op|beeindig|beeindigen|uitzetten|uitschakelen|uitdoen|nooit|never|vergeet(?! niet)|forget|shut (?:it )?down)\b|\b(?:laat|laten)\b.*\b(?:zitten|vallen)\b/;
/** "Verwarm nu en stop over een uur": eerst aan. */
const EN_STOP = /\b(?:en|and|dan|then) (?:dan |then )?(?:stop|stoppen)\b/;
/** Aan met een eind: "om 20:00 aan en om 23:00 uit" is tot 23:00. */
const UIT_OM = new RegExp(`\\b(?:en|and) (?:(?:zet|doe|turn|switch) )?(?:(?:hem|het|die|it) )?(?:(?:stop|uit|off) (?:om|at) (${UUR_WOORD}(?:[: ]\\d{2})?(?: uur| o'?clock)?|\\d{1,2}:\\d{2}(?: uur)?|half ${UUR_WOORD}|middernacht|midnight)|(?:om|at) (${UUR_WOORD}(?:[: ]\\d{2})?(?: uur| o'?clock)?|\\d{1,2}:\\d{2}(?: uur)?|half ${UUR_WOORD}|middernacht|midnight) (?:(?:weer|again) )?(?:uit|stoppen|off))(?= |$)`);
/** Iemand vraagt echt om warmte. "Het tuinhuis verwarmen" alleen, of die woorden naast iets anders, is dat niet zeker. */
const WIL_WARM = /\b(?:verwarm|stook|heat|zet|doe|maak|zorg|start|begin|mag|kan|kun|wil|wilt|moet|graag|ga|gaan|laat|turn|switch|put|make|set|get|want|need|please|can|could|aan|on|koud|kil|fris|cold|chilly)\b/;

/** Het aantal graden, en de zin zonder: "19 graden", "op 19,5", "negentien graden". */
export function leesGraden(tekst: string): { doelC: number | null; rest: string } {
  const cijfer = /(?:\b(?:tot|op|naar|to) )?\b(\d{1,2})(?:[.,](5))? ?(?:°|graden|graad|degrees)/.exec(tekst) ?? /\b(?:op|naar|to) (\d{2})(?:[.,](5))?(?![\d:.,])(?! \d{2}\b)(?! ?(?:uur|o'?clock|min))/.exec(tekst);
  if (cijfer) return { doelC: Number(cijfer[1]) + (cijfer[2] ? 0.5 : 0), rest: tekst.replace(cijfer[0], ' ') };
  const woorden = Object.keys(GRADEN).sort((a, b) => b.length - a.length).join('|');
  const w = new RegExp(`(?:\\b(?:tot|op|naar|to) )?\\b(${woorden})(?: en een (half)| (half))? (?:graden|graad|degrees)\\b`).exec(tekst);
  return w ? { doelC: GRADEN[w[1]!]! + (w[2] || w[3] ? 0.5 : 0), rest: tekst.replace(w[0], ' ') } : { doelC: null, rest: tekst };
}

/** Een eind na `vanMs`; twaalf uur is dan middernacht, niet morgenmiddag. */
export function leesEind(tekst: string, vanMs: number, tz: string): number | null {
  if (/^(?:om |at )?(?:middernacht|midnight|24(?::00)?(?: uur)?$)/.test(tekst)) return leesTijd('om 00:00', vanMs, tz)?.ms ?? null;
  const t = leesTijd(/^(om|at) /.test(tekst) ? tekst : `om ${tekst}`, vanMs, tz)?.ms ?? null;
  if (t != null && t - vanMs > HOOGUIT_MS && /^(om |at )?(twaalf|12|twelve)\b/.test(tekst)) return leesTijd('om 00:00', vanMs, tz)?.ms ?? null;
  return t;
}

/** Zoals gesproken tekst het schrijft: "tuin huis" is het tuinhuis. */
export const aaneen = (s: string): string => s.replace(/\b(tuin|blok|pool) (huis|kamer|kantoor|hut|house)\b/g, '$1$2');

export interface ZinRuimte {
  readonly id: string;
  readonly naam: string;
  /** De voorinstellingen van de verwarming ("Haard"). */
  readonly keuzes: readonly string[];
  /** Zijn er lampen onder deze naam? Dan is "zet het tuinhuis aan" het licht. */
  readonly licht?: boolean;
}

/** Wat iemand met een ruimte buiten wil, of null als de zin ergens anders over gaat. */
export function leesBuitenZin(gehoord: string, ruimtes: readonly ZinRuimte[], nuMs: number, tz: string): BuitenZin | null {
  // De woordzoeker maakt van 21:30 "21 30": zonder dubbele punt viel het half uur weg.
  const ruw = gehoord.replace(/\b(om|tot|van|vanaf|at|until|till|from) (\d{1,2}) ([0-5]\d)\b(?! ?(?:graden|graad|degrees|minuten|min))/gi, '$1 $2:$3');
  // "Om 20:00 aan en om 23:00 uit" is een eind, en geen uitzetten.
  const gezegd = aaneen(kaal(ruw));
  const uitOm = UIT_OM.exec(gezegd);
  if (uitOm && (/\b(?:aan|on|verwarm|warm|heat)\b/.test(gezegd.slice(0, uitOm.index)) || leesGraden(gezegd.slice(0, uitOm.index)).doelC != null)) return leesBuitenZin(gezegd.replace(uitOm[0], `tot ${uitOm[1] ?? uitOm[2]!}`), ruimtes, nuMs, tz);
  const zin = gezegd;
  const naamVan = (r: ZinRuimte): string => aaneen(kaal(r.naam));
  const ruimte = [...ruimtes].sort((a, b) => b.naam.length - a.naam.length).find((r) => naamVan(r) !== '' && ` ${zin} `.includes(` ${naamVan(r)} `));
  // "Kan ik de taak van het tuinhuis weghalen" gaat over de taak, en vraagt niet om warmte.
  if (TAAK.test(zin) && /\b(?:kan|moet|mag) ik\b|\b(?:can|do|should) i\b/.test(zin)) return null;
  if (!ruimte || VRAAG.test(zin) || isVraagzin(ruw) || IETS_ANDERS.test(zin) || isHerinnering(zin)) return null;
  // Elke week klaarzetten kan niet: dan zegt Vast en gepland wat wel kan.
  if (leesHerhaal(zin).herhaal !== EEN_KEER) return null;
  const kamer = ruimte.id;
  // De graden uit de gewone zin: `kaal` haalt de komma eruit.
  const g = leesGraden(ruw.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'"));
  const voor = ruimte.keuzes.find((k) => kaal(k) !== '' && ` ${zin} `.includes(` ${kaal(k)} `)) ?? null;
  const warmte = WARMTE.test(zin) || voor != null;
  const schakelt = /\b(zet|doe|mag|kan|turn|switch|put)\b/.test(zin);
  // Een taak weghalen zet nooit iets aan (besluit 445): "haal de taak van tuinhuis verwarmen weg".
  if (leesWeghalen(ruw)?.soort === 'weg') return { soort: 'weg', kamer };
  if (NIET.test(zin) && !/\bvergeet niet\b/.test(zin)) return { soort: 'weg', kamer };
  if (warmte && STOP.test(zin) && !EN_STOP.test(zin)) return { soort: 'uit', kamer };
  if (/\b(uit|uitzetten|off)\b/.test(zin) && (warmte || (!ruimte.licht && schakelt))) return { soort: 'uit', kamer };
  if (g.doelC == null && AL_WARM.test(zin)) return null;
  // Alleen "aan" of "uit", en verder niets: dat kan ook het licht zijn.
  const aanUit = /\b(aan|on|uit|off)\b/.exec(zin);
  if (ruimte.licht && !warmte && g.doelC == null && schakelt && aanUit) return { soort: 'welke', kamer, aan: aanUit[0] === 'aan' || aanUit[0] === 'on' };
  const warm = g.doelC != null || warmte || (!ruimte.licht && schakelt && /\b(aan|on)\b/.test(zin));
  if (!warm && KOUD.test(zin)) return { soort: 'hoelaat', kamer, doelC: null };
  if (!warm && !ZITTEN.test(zin)) return null;

  let t = ` ${aaneen(kaal(g.rest))} `
    .replace(` ${naamVan(ruimte)} `, ' ')
    // Aan elkaar: "morgenavond", "zaterdagmiddag". Anders zou het vandaag worden.
    .replace(/\b(morgen|overmorgen|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)(middag|avond)\b/g, '$1 $2');
  // Tot wanneer: "tot elf uur".
  const tot = TOT.exec(t);
  if (tot) t = t.replace(tot[0], ' ');
  // Hoe lang: "twee uur lang", en ook "een uur" zonder "om", als er geen dag bij staat.
  const dagErbij = /\b(vandaag|vanavond|vanmiddag|vanochtend|vanmorgen|morgen|overmorgen|avond|middag|\w+dag|today|tonight|tomorrow|'s \w+)\b/.test(t);
  // "Van vier uur tot middernacht" is een begin, geen vier uur lang.
  if (tot) t = t.replace(new RegExp(`\\b(?:van|from) (?=(?:half |kwart (?:over|voor) )?${UUR_WOORD}\\b)`), 'om ');
  const lang = /\b(?:voor )?(?:een )?(half|anderhalf|een|twee|drie|vier|vijf|zes|[1-6]) uur lang\b|\bfor (one|two|three|four|five|six|[1-6]) hours?\b/.exec(t) ?? (dagErbij ? null : /(?<!\b(?:om|over|half|rond|tegen|vanaf|over|voor) )(?<!\bover een )\b(?:een )?(half|anderhalf|een|twee|drie|vier|vijf|zes|[1-6]) uur\b/.exec(t));
  const uren = lang ? (UREN[lang[1] ?? lang[2]!] ?? Number(lang[1] ?? lang[2])) : null;
  if (lang) t = t.replace(lang[0], ' ');
  t = t.replace(new RegExp(`\\b(?:vanaf|tegen|rond|van|voor|by|around|from) (?=\\d|half |kwart |${UUR_WOORD} (?:uur|o'?clock)\\b)`, 'g'), 'om ');
  const eindVan = (vanMs: number): { uitMs: number; gevraagdMs: number | null } => {
    const e = tot ? leesEind(tot[1]!, vanMs, tz) : uren ? vanMs + uren * UUR : null;
    const gevraagdMs = e != null && e > vanMs ? e : null;
    return { uitMs: Math.min(gevraagdMs ?? vanMs + GEWOON_MS, vanMs + HOOGUIT_MS), gevraagdMs };
  };
  const begin = leesTijd(t.trim(), nuMs, tz);
  // "Vanavond", maar het is al later: dan niet stilletjes morgen.
  const voorbij = begin != null && /\b(vandaag|vanavond|vanmiddag|vanochtend|vanmorgen|today|tonight)\b/.test(t) && dagIn(begin.ms, tz) !== dagIn(nuMs, tz);
  if (voorbij) return { soort: 'hoelaat', kamer, doelC: g.doelC };
  if (begin && begin.ms > nuMs) return { soort: 'klaar', kamer, klaarMs: begin.ms, ...eindVan(begin.ms), doelC: g.doelC, voor };
  // Er zitten, maar niet gezegd hoe laat: vragen. "Nu" en een eind zeggen genoeg.
  if (!/\b(nu|meteen|now)\b/.test(zin) && !tot && !uren && (/\b(straks|later|vandaag|today)\b/.test(zin) || !warm)) return { soort: 'hoelaat', kamer, doelC: g.doelC };
  if (TAAK.test(zin) || (g.doelC == null && !tot && !uren && !/\b(nu|meteen|now)\b/.test(zin) && !WIL_WARM.test(zin))) return { soort: 'zeker', kamer };
  return { soort: 'nu', kamer, ...eindVan(nuMs), doelC: g.doelC, voor };
}

/** De keuzes bij "hoe laat?": elk een hele zin, die weer door dezelfde lezer gaat. */
export function hoeLaatKeuzes(naam: string, doelC: number | null, uurNu: number, lang: Lang): { label: string; tekst: string }[] {
  const z = perTaal('buiten')[lang];
  return z.zitKeuzes.filter((k) => !k.avond || uurNu < 18).map((k) => ({ label: k.label, tekst: z.zitZin(naam, doelC, k.zin) }));
}
