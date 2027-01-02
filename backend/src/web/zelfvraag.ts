/**
 * De assistent kent zichzelf (besluit 445): welke versie er draait, wat er nieuw is, welke meldingen er zijn, en hoe een
 * instelling staat ("wat is mijn hoofdzekering", "hoe laat begint de nacht"). Alleen lezen: een instelling veranderen doe je
 * op zijn pagina, en daar wijst het antwoord naartoe.
 */
import { klokVanUur } from '../core/dagdelen.js';
import type { SiteConfig } from '../core/model.js';
import { komma } from '../taal/getal.js';
import { perTaal } from '../taal/index.js';
import type { Fact, Lang } from './assistant-types.js';
import { Facts } from './assistant.js';
import { gewoon, kamerIn } from './woordzoeker.js';

export type ZelfSoort = 'versie' | 'nieuw' | 'update' | 'meldingen' | 'zekering' | 'dagdeel' | 'doel' | 'prijs';

export interface ZelfVraag {
  readonly soort: ZelfSoort;
  /** Bij dagdeel en doel: welk deel van de dag. */
  readonly deel: 'dag' | 'nacht' | 'voorverwarmen' | null;
  readonly kamer: string | null;
  /** Iemand wil het anders: dan hoort die waar dat kan. */
  readonly wijzig: boolean;
}

const WIJZIG = /^(?:kun je |kan je |wil je |can you |please )?(?:verander|wijzig|pas|zet|stel|maak|change|set|adjust|make)\b/;
const VRAAG = /^(?:en |and |zeg |vertel |tell me )?(?:wat|welke?|hoe|op hoeveel|hoeveel|wanneer|is|zijn|heb|staan?|draai\w*|what|whats|which|how|when|are|do|does|any|vanaf|noem|laat|show)\b/;

/** "Wat kun je allemaal", "waar kun je me mee helpen". */
export const isWatKunJe = (ruw: string): boolean => /^(?:en |and |hey |he |hoi )*(?:wat (?:kun|kan|kunt|weet) (?:je|jij|u|sunarc|de assistent)(?: (?:allemaal|eigenlijk|nog|meer|zoal|voor me|voor mij|doen|me vertellen|over|van))*|waar(?:mee)? (?:kun|kan|kunt) (?:je|jij|u) (?:me|mij|ons)(?: (?:allemaal|mee))* helpen|wat kan ik (?:je|jou|aan je|aan jou)(?: allemaal)* vragen|what (?:can|do) you (?:do|know|help (?:me )?with)(?: for me)?|how can you help(?: me)?|what can i ask(?: you)?)$/.test(gewoon(ruw));

/** Een vraag over SunArc zelf of over een instelling, of null. */
export function leesZelfVraag(ruw: string, config: SiteConfig): ZelfVraag | null {
  const t = gewoon(ruw);
  const wijzig = WIJZIG.test(t);
  if (!wijzig && !VRAAG.test(t)) return null;
  const maak = (soort: ZelfSoort, deel: ZelfVraag['deel'] = null, kamer: string | null = null): ZelfVraag => ({ soort, deel, kamer, wijzig });
  const heeft = (re: RegExp) => re.test(t);
  // "Hoe werk ik SunArc bij" en "waar vind ik" zijn voor de handleiding.
  const hoe = heeft(/\b(?:hoe|waar|how|where) (?:werk|stel|zet|pas|verander|wijzig|kan|kun|krijg|vind|vul|zie|kies|lees|do|can)\b/);
  if (!wijzig && !hoe) {
    if (heeft(/\b(?:wat|what)\b.*\b(?:nieuw|veranderd|anders|new|changed|different)\b.*\b(?:versie|version|update)\b/)) return maak('nieuw');
    if (heeft(/\b(?:update|updates|nieuwere versie)\b/) || heeft(/\b(?:is er|staat er|is there) (?:al )?(?:een |a )?(?:nieuwe|new|newer) (?:versie|version)\b/) || heeft(/\b(?:nieuwste|laatste|latest|newest) (?:versie|version)\b/)) return maak('update');
    if (heeft(/\b(?:wat is er|wat was er|whats|what is|what was|what else is) (?:er )?(?:allemaal )?(?:nieuw|new)\b/) || heeft(/\b(?:wat|what)\b.*\b(?:nieuw|nieuws|veranderd|new|changed)\b.*\b(?:versie|sunarc|update|app|version)\b/) || heeft(/\b(?:welke nieuwe functies|which new features|what new features)\b/)) return maak('nieuw');
    if (heeft(/\b(?:versie|versienummer|version)\b/)) return maak('versie');
    if (heeft(/\b(?:zijn er|heb ik|welke|hoeveel|wat voor|noem|laat|staan er|are there|do i have|which|what|any|show)\b.*\b(?:meldingen|waarschuwingen|notifications|alerts|warnings)\b/) || heeft(/\b(?:is er|is there) (?:iets|something|anything) (?:mis|aan de hand|kapot|wrong|broken)\b/)) return /\b(?:telefoon|phone|krijg|mobiel)\b/.test(t) ? null : maak('meldingen');
  }
  if (hoe) return null;
  const mijn = wijzig || heeft(/\b(?:mijn|onze|mij|ik|ons|my|our|we|i|ingesteld|ingevuld|staat|hoe (?:groot|zwaar|hoog)|how (?:big|high|heavy)|set|ampere|amp)\b/);
  if (heeft(/\b(?:hoofdzekering|zekering|aansluiting|main fuse|fuse)\b/)) return mijn ? maak('zekering') : null;
  const deel = heeft(/\b(?:voorverwarm\w*|preheat\w*)\b/) ? 'voorverwarmen' : heeft(/\b(?:nacht\w*|s nachts|night\w*)\b/) ? 'nacht' : heeft(/\b(?:dag|overdag|dagtemperatuur|dagstand|dagdelen|day|daytime)\b/) ? 'dag' : null;
  const toen = heeft(/\b(?:was|waren|werd|gister\w*|vannacht|vandaag|yesterday|last night|today)\b/);
  if (deel && !toen && heeft(/\b(?:hoe laat|wanneer|vanaf wanneer|begint|gaat .* in|start|when|what time|begin|starts?)\b/) && !heeft(/\b(?:temperatuur|graden|temperature|degrees)\b/)) return maak('dagdeel', deel);
  if (deel && !toen && (heeft(/\b(?:nachttemperatuur|dagtemperatuur|night temperature|day temperature|daytime temperature)\b/) || (heeft(/\b(?:temperatuur|graden|doel|staat|ingesteld|temperature|degrees|target|set)\b/) && !heeft(/\b(?:nu|now|buiten|outside)\b/)))) return maak('doel', deel, kamerIn(config, t));
  if (heeft(/\b(?:stroomprijs|gasprijs|stroomtarief|energieprijs|dalprijs|power price|electricity price|gas price)\b/) && !heeft(/\b(?:nu|now|vandaag|today)\b/) && (wijzig || heeft(/\b(?:mijn|ik|ingevuld|ingesteld|my|i|entered|set)\b/))) return maak('prijs');
  return null;
}

/** Wat de dienst over zichzelf weet. */
export interface ZelfWeet {
  readonly versie: string;
  /** Wat er nieuw is in de versie van nu, het belangrijkste eerst. */
  readonly nieuw: readonly string[];
  /** Null: hier niet te zien (geen add-on). */
  readonly update: { readonly beschikbaar: boolean; readonly nieuwste: string | null } | null;
  readonly meldingen: readonly { readonly titel: string; readonly actie?: { readonly label: string; readonly href: string } }[] | null;
  readonly zekering: { readonly fasen: number; readonly ampere: number } | null;
  readonly prijzen: { readonly stroom?: number | null; readonly stroomDal?: number | null; readonly gas?: number | null; readonly dynamisch: boolean } | null;
}

export interface ZelfAntwoord {
  readonly antwoord: string;
  readonly feiten: readonly Fact[];
  readonly link: { readonly href: string; readonly label: string } | null;
}

export function zelfAntwoord(v: ZelfVraag, w: ZelfWeet, config: SiteConfig, lang: Lang): ZelfAntwoord {
  const z = perTaal('zelf')[lang];
  const f = new Facts(lang, config.timezone);
  const uit = (delen: readonly (string | null)[], link: ZelfAntwoord['link']): ZelfAntwoord => ({ antwoord: [...delen, v.wijzig ? z.zelfVeranderen : null].filter(Boolean).join(' '), feiten: f.list, link });
  const klimaat = { href: 'comfort.html#dagdelen', label: z.naar.klimaat };
  if (v.soort === 'versie') return uit([z.versie(w.versie), w.update?.beschikbaar && w.update.nieuwste ? z.nieuwere(w.update.nieuwste) : null], { href: 'toegang.html#versie', label: z.naar.versie });
  if (v.soort === 'update') return uit([w.update == null ? z.updateOnbekend(w.versie) : w.update.beschikbaar && w.update.nieuwste ? z.updateKlaar(w.update.nieuwste, w.versie) : z.bijgewerkt(w.versie)], { href: 'toegang.html#versie', label: z.naar.versie });
  if (v.soort === 'nieuw') return uit([w.nieuw.length ? z.nieuw(w.versie, w.nieuw.slice(0, 3).map((x) => x.split('. ')[0]!.replace(/\.$/, ''))) : z.nietsNieuw(w.versie)], { href: 'toegang.html#versie', label: z.naar.versie });
  if (v.soort === 'meldingen') {
    if (w.meldingen == null) return uit([z.meldingenOnbekend], null);
    const eerste = w.meldingen[0]?.actie;
    return uit([w.meldingen.length ? z.meldingen(w.meldingen.length, w.meldingen.slice(0, 3).map((m) => m.titel)) : z.geenMeldingen], eerste ? { href: eerste.href, label: eerste.label } : null);
  }
  if (v.soort === 'zekering') return uit([w.zekering ? z.zekering(w.zekering.fasen, w.zekering.ampere) : z.zekeringOnbekend], { href: 'energie.html#aansluiting', label: z.naar.energie });
  if (v.soort === 'prijs') {
    const p = w.prijzen;
    const cent = (n: number) => z.prijs(opmaakPrijs(n, lang));
    const link = { href: 'energie.html#prijzen', label: z.naar.energie };
    if (p == null || (p.stroom == null && p.gas == null && !p.dynamisch)) return uit([z.geenPrijs], link);
    return uit([p.dynamisch ? z.dynamisch : p.stroom != null ? (p.stroomDal != null ? z.stroomTwee(cent(p.stroom), cent(p.stroomDal)) : z.stroomEen(cent(p.stroom))) : null, p.gas != null ? z.gas(cent(p.gas)) : null], link);
  }
  const uur = klokVanUur;
  const s = config.schedule;
  if (v.soort === 'dagdeel') return uit([v.deel === 'nacht' ? z.nachtBegint(uur(s.nightFromHour), uur(s.preheatFromHour)) : v.deel === 'dag' ? z.dagBegint(uur(s.dayFromHour), uur(s.nightFromHour)) : z.voorverwarmen(uur(s.preheatFromHour), uur(s.dayFromHour))], klimaat);
  // Het doel per kamer, overdag of 's nachts.
  const deel = v.deel ?? 'dag';
  const zones = config.zones.filter((x) => v.kamer == null || x.id === v.kamer);
  const regels = zones.map((x) => {
    const p = x.setpoints[deel];
    return p.heat == null && p.cool == null ? z.geenDoel(x.name) : z.doel(x.name, p.heat != null ? f.temp(`doel.${x.id}.warm`, p.heat) : null, p.cool != null ? f.temp(`doel.${x.id}.koel`, p.cool) : null);
  });
  return uit([z.doelen(deel, regels.slice(0, 5))], { href: 'comfort.html', label: z.naar.klimaat });
}

const opmaakPrijs = (n: number, lang: Lang): string => {
  const s = n.toFixed(3).replace(/0$/, '');
  return komma(s, lang);
};
