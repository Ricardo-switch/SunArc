/**
 * Iets dat gepland staat weghalen met een zin (besluit 445): "haal de taak van het tuinhuis weg", "verwijder die", "de
 * taak van morgen kan weg". Alleen lezen of iemand dat wil, en wat er in de zin over de taak staat; welke het is, zoekt
 * `routes/aanpassen.ts` op.
 *
 * Zo'n zin mag nooit iets aanzetten: "haal de taak van tuinhuis verwarmen weg" noemt een ruimte en het woord verwarmen.
 */
import { aaneen } from './buitenzin.js';
import { isAnnuleer } from './gepland.js';
import { isHerinnering, kaal } from './tedoen.js';

/** Woorden voor iets dat gepland staat. */
export const TAAK = /\b(?:taak|taken|taakje|planning|gepland\w*|ingepland\w*|opdracht|opdrachten|herinnering|herinneringen|task|tasks|planned|schedule\w*|reminders?)\b/;
const HERINNERING = /\b(?:herinnering|herinneringen|reminders?)\b/;

/** Weghalen, zonder twijfel. */
const WEG =
  /\b(?:haal|halen|haalt|gooi|gooien|doe|doen)\b.*\b(?:weg|af|eraf|eruit|er af|er uit)\b|\b(?:weghalen|weghaalt|weggehaald|wegdoen|weggooien|weggegooid|verwijder|verwijderen|verwijdert|verwijderd|wis|wissen|gewist|schrap|schrappen|geschrapt|annuleer|annuleren|geannuleerd|cancel|cancelen|gecanceld|delete|deleten|deleted|remove|removed|erase|scrap|cancelled|canceled|get rid of|call off)\b|\btake\b.*\b(?:off|away)\b/;
/** Alleen weghalen als het over een taak gaat: "we moeten om acht uur weg" is dat niet. */
const WEG_TAAK =
  /\b(?:mag|mogen|kan|kunnen|moet|moeten|laat|is|gaat)\b.*\b(?:weg|eraf|vervallen|vallen|niet door)\b|\b(?:stop|stoppen|vergeet|clear|drop|forget)\b|\b(?:hoeft|hoeven) (?:\w+ )?(?:niet|geen)\b|\bniet (?:meer )?nodig\b|\b(?:zet|doe)\b.*\b(?:uit|stop)\b|\bweg$|\bno longer\b|\b(?:not|n't|dont) need(?:ed)?\b/;
/** Kort, en over wat er net gezegd is: "die mag weg", "haal maar weg", "weg ermee". */
const KORT = /^(?:(?:ja|nee|ok|oke|maar|dan|en|yes|no|please|then) )*(?:(?:die|dat|deze|hij|it|that) (?:mag|kan|moet|can|should) (?:maar |dan |ook )*(?:weg|eraf|go)|(?:mag|kan) (?:maar )?weg|weg (?:ermee|daarmee))$/;
/** Een verwarming die al aan is, met "hem". */
const UIT = /^(?:(?:ja|nee|ok|oke|en|dan|kan|kun|wil|mag|zou|je|jij|please|can|could|you) )*(?:(?:zet|doe|turn|switch) )?(?:(?:die|hem|dat|it|that) )(?:(?:maar|dan|nu|weer|toch|now|again) )*(?:uit|off|uitzetten|uitdoen)(?: (?:maar|dan|nu|weer|toch|alsjeblieft|please|now|zetten|doen))*$/;
const DIE = /\b(?:die|dat|deze|dit|hem|het|hij|ze|it|that|this|them|those)\b/;
/** Wat iets anders is dan een taak, en hier niet weg kan. */
const ANDERS = /\b(?:lijst|lijstje|boodschappen\w*|todo|list|melding|meldingen|bericht|notificatie|notification|account|foto|kamer|ruimte|apparaat|lamp|koppeling|room|device)\b/;
/** Hoe het moet, hoort bij de handleiding; of het al gebeurd is, is een vraag. */
const HOE = /^(?:hoe|waar|waarom|wat|how|where|why|what)\b|\b(?:kan|moet|mag) ik\b|\b(?:can|do|should) i\b/;
/** Iets nieuws maken: "zet een taak om de lamp uit te doen", "maak een herinnering: haal de auto weg". */
const NIEUW = /\b(?:zet|maak|plan|voeg|set|make|add|create)\b.*\b(?:een|nieuwe|a|new) (?:nieuwe |new )?(?:taak|taakje|opdracht|herinnering|task|reminder)\b/;
const GEBEURD = /^(?:en |and )?(?:is|zijn|heb|hebben|heeft|staat|staan|was|did|have|has|are)\b/;
const ALLES = /\b(?:alles|alle|allemaal|everything|all)\b/;
/** Na het weghalen komt er nog een opdracht: die doet hij hier niet mee. */
const NOG_IETS = /\b(?:en|and|maar|but)(?: dan| then)? (?:zet|doe|maak|verwarm|plan|zorg|turn|set|make|heat|switch)\b.*$/;

/** Woorden die er in zo'n zin bij horen, en niet zeggen welke taak het is. */
const VUL = new Set(
  ('haal halen haalt gooi gooien doe doen weg eraf eruit er af uit weghalen weghaalt weggehaald wegdoen weggooien weggegooid verwijder verwijderen verwijdert verwijderd wis wissen gewist schrap schrappen geschrapt annuleer annuleren geannuleerd cancel cancelen gecanceld delete deleten deleted remove removed erase scrap cancelled canceled get rid of call off take away ' +
    'mag mogen kan kunnen kun moet moeten laat is zijn gaat vervallen vallen niet door stop stoppen vergeet clear drop forget hoeft hoeven geen meer nodig zet no longer not need needed dont ermee daarmee go ' +
    'taak taken taakje planning gepland geplande ingepland ingeplande opdracht opdrachten herinnering herinneringen task tasks planned schedule scheduled reminder reminders ' +
    'de het een deze die dat dit hem hij ze je jij u we wij ik me mij mijn onze van voor om op in te met bij aan and en of naar tot uur ' +
    'wil wilt zou zal zullen ook maar toch nu dan nog al even eens graag alsjeblieft svp ja nee ok oke hoor eigenlijk gewoon weer heb hebben heeft net zojuist daarnet noemde genoemd zei zegt vertelde gemaakt aangemaakt maakte staat stond staan klaarstaat klaar laatste eerste enige alles alle allemaal helemaal elke dag werkdag werkdagen weekend ' +
    'verwarm verwarmen verwarmt verwarmd verwarming warm warmte stoken kachel kachels graden temperatuur heat heating heated warm degrees ' +
    'the a an my our it that this them those one please can could would you i to for at on from about just last first only yes no now everything all every day so').split(' '),
);

export interface Weghalen {
  /** `weg`: weghalen. `uit`: "zet hem uit". `gebeurd`: een vraag of het al weg is. */
  readonly soort: 'weg' | 'uit' | 'gebeurd';
  /** Er staat een woord als taak of planning in; anders moet uit het gesprek of de naam blijken waar het over gaat. */
  readonly taak: boolean;
  /** Alleen een herinnering: "haal de herinnering weg". */
  readonly herinnering: boolean;
  /** "Die", "hem", of verder niets: waar het net over ging. */
  readonly die: boolean;
  readonly alles: boolean;
  /** "De laatste taak": die het laatst gemaakt is. */
  readonly laatste: boolean;
  /** Ja op "allemaal weghalen?". */
  readonly zeker: boolean;
  /** Er kwam nog een opdracht achteraan. */
  readonly nogIets: boolean;
  /** De zin, zonder die tweede opdracht, om een naam en een tijd in te zoeken. */
  readonly zin: string;
}

/** Wil iemand iets weghalen dat gepland staat? Null als de zin daar niet over gaat. */
export function leesWeghalen(ruw: string): Weghalen | null {
  const heel = aaneen(kaal(ruw));
  const zin = heel.replace(NOG_IETS, '').trim();
  const taak = TAAK.test(zin);
  if (HOE.test(zin) || NIEUW.test(zin) || isHerinnering(zin)) return null;
  const los = woordenOver(zin, []);
  const rest = {
    taak,
    herinnering: HERINNERING.test(zin),
    die: DIE.test(zin) || los.length === 0,
    alles: ALLES.test(zin),
    laatste: /\b(?:laatste|last)\b/.test(zin),
    zeker: /^(?:ja|yes)\b/.test(zin),
    nogIets: zin !== heel,
    zin,
  };
  if (UIT.test(zin)) return { soort: 'uit', ...rest };
  const weg = WEG.test(zin) || KORT.test(zin) || isAnnuleer(ruw);
  if (!weg && !(taak && WEG_TAAK.test(zin))) return null;
  if (!taak && ANDERS.test(zin)) return null;
  return { soort: GEBEURD.test(zin) ? 'gebeurd' : 'weg', ...rest };
}

/** "Hoe haal ik een taak weg?", "kan ik een taak verwijderen?": uitleg, en niets doen. */
export function isHoeWeg(ruw: string): boolean {
  const zin = aaneen(kaal(ruw));
  return HOE.test(zin) && !/^(?:waarom|why)\b/.test(zin) && TAAK.test(zin) && WEG.test(zin);
}

/** Wat er overblijft als alles weg is wat er bij hoort: een ruimte die er niet is, of iets heel anders. */
export function woordenOver(zin: string, namen: readonly string[]): string[] {
  let t = ` ${zin} `;
  for (const n of [...namen].sort((a, b) => b.length - a.length)) if (n) t = t.split(` ${n} `).join(' ');
  return t.split(' ').filter((w) => w !== '' && !VUL.has(w) && !/^\d/.test(w));
}
