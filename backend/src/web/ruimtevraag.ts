/**
 * Een opdracht om te verwarmen waarin de ruimte niet is verstaan: "verwarm
 * vanavond om 8 uur het thuinhoist tot 20 graden". De graden en de tijd staan er
 * goed in, dus vraagt de assistent alleen welke ruimte het is, in plaats van een
 * antwoord te geven op iets anders. Elke keuze is een hele zin, die daarna
 * gewoon door de woordzoeker gaat.
 */
import { dagIn, opmaak } from '../core/opmaak.js';
import { perTaal } from '../taal/index.js';
import type { Lang } from './assistant-types.js';
import { IETS_ANDERS, TOT, VRAAG, leesGraden } from './buitenzin.js';
import { EEN_KEER, leesHerhaal } from './gepland.js';
import { klok } from './klimaatbrug.js';
import { isHerinnering, kaal, leesTijd } from './tedoen.js';
import { isVraagzin } from './woordzoeker.js';

/** Woorden waarmee iemand om iets vraagt; "het is buiten 18 graden" is dat niet. */
const WIL = /\b(verwarm\w*|stook|stoken|warm|zet|zorg|maak|doe|wil|moet|mag|laat|heat\w*|warm up|set|make|turn|want|should)\b/;
/** Gaat over een apparaat of een bak water, niet over een ruimte. */
const APPARAAT = /\b(auto|laadpaal|laad|laden|boiler|water|jacuzzi|oven|wasmachine|droger|vaatwasser|vriezer|koelkast|was|car|charge|washer|dryer|dishwasher|freezer|fridge)\b/;
const VERDER_WEG_MS = 7 * 24 * 3_600_000;

export interface VraagRuimte {
  readonly naam: string;
  /** Kan klaarstaan op een tijd; een kamer binnen kan dat nog niet met een zin. */
  readonly opTijd: boolean;
}

export interface RuimteVraag {
  readonly antwoord: string;
  readonly keuze: readonly { readonly label: string; readonly tekst: string }[];
}

/**
 * De vraag terug, of null als de zin ergens anders over gaat of een naam uit het
 * huis noemt. `namen` zijn alle namen die het huis kent: staat er zo een in de
 * zin, dan is er niets verkeerd verstaan.
 */
export function ruimteVraag(ruw: string, ruimtes: readonly VraagRuimte[], namen: readonly string[], nuMs: number, tz: string, lang: Lang): RuimteVraag | null {
  const zin = kaal(ruw);
  if (VRAAG.test(zin) || isVraagzin(ruw) || IETS_ANDERS.test(zin) || APPARAAT.test(zin) || isHerinnering(zin) || leesHerhaal(zin).herhaal !== EEN_KEER) return null;
  if ([...ruimtes.map((r) => r.naam), ...namen].some((n) => kaal(n) !== '' && ` ${zin} `.includes(` ${kaal(n)} `))) return null;
  const g = leesGraden(ruw.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'"));
  if (g.doelC == null || g.doelC < 10 || g.doelC > 30) return null;
  let rest = ` ${kaal(g.rest)} `;
  const tot = TOT.exec(rest);
  if (tot) rest = rest.replace(tot[0], ' ');
  const tijd = leesTijd(rest.trim(), nuMs, tz);
  const later = tijd != null && tijd.ms > nuMs && tijd.ms < nuMs + VERDER_WEG_MS;
  if (!later && !WIL.test(zin)) return null;
  const kan = ruimtes.filter((r) => r.opTijd || !later).slice(0, 4);
  if (!kan.length) return null;
  const z = perTaal('buiten')[lang];
  const wanneer = later ? moment(tijd.ms, nuMs, tz, lang) : z.zitKeuzes[0]!.zin;
  const zinVan = (naam: string) => `${z.zitZin(naam, g.doelC, wanneer)}${tot ? ` ${tot[0].trim()}` : ''}`;
  if (kan.length === 1) return { antwoord: z.bedoelEen(kan[0]!.naam), keuze: [{ label: z.bedoelJa, tekst: zinVan(kan[0]!.naam) }, { label: z.bedoelNee, tekst: z.bedoelNeeZin }] };
  return { antwoord: z.bedoelWelke, keuze: kan.map((r) => ({ label: r.naam, tekst: zinVan(r.naam) })) };
}

/** "om 20:00", "morgen om 20:00", "vrijdag om 20:00": zoals de assistent het zelf weer leest. */
function moment(ms: number, nuMs: number, tz: string, lang: Lang): string {
  const z = perTaal('buiten')[lang];
  const dag = dagIn(ms, tz);
  const om = klok(ms, tz);
  if (dag === dagIn(nuMs, tz)) return z.vandaag(om);
  if (dag === dagIn(nuMs + 24 * 3_600_000, tz)) return z.morgen(om);
  return z.dag(opmaak(z.zitDag, { timeZone: tz, weekday: 'long' }).format(new Date(ms)), om);
}
