/**
 * De handleiding voor de assistent (besluit 445). De stukken staan op één plek, in de app (`frontend/src/hulp.js` en de
 * tekstbestanden); de bouw van de weergave zet ze als `handleiding.json` in de webmap, en die leest de dienst hier. Een
 * nieuw stuk kent de assistent zo vanzelf, op elk scherm, via Home Assistant en als het taalmodel antwoordt.
 *
 * Zoeken gaat op woorden, met het gewicht van hoe zeldzaam een woord in de handleiding is: "deurbel" zegt meer dan
 * "temperatuur". Hij antwoordt alleen op een vraag om uitleg; wat het huis nu doet, zegt het huis zelf.
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import type { Lang } from './assistant-types.js';
import { gewoon } from './woordzoeker.js';

export const HANDLEIDING_BESTAND = 'handleiding.json';

export interface HandleidingStuk {
  readonly id: string;
  /** Het hoofdstuk: dag, klimaat, jehuis, apparaten, energie of app. */
  readonly plek: string;
  readonly href: string;
  readonly kop: string;
  readonly tekst: string;
  readonly zoek: string;
  /** Wat er op de knop staat: "Naar Klimaat". */
  readonly label: string;
}

export interface Gevonden {
  readonly stuk: HandleidingStuk;
  /** Hoe zwaar de woorden wegen die passen. */
  readonly score: number;
  /** Welk deel van de vraag past, van 0 tot 1. */
  readonly deel: number;
}

/** Woorden die niets zeggen over het onderwerp, in beide talen. */
const STOP = new Set(
  ('snap snappen begrijp begrijpen dont doesnt understand de het een en of in op aan van voor met bij naar uit om te is zijn was wordt word niet geen wel ook nog al dan als maar die dat dit deze wat wie waar waarom hoe wanneer welke ik je jij jouw mijn mij me we wij ons onze hij zij ze er hier daar zo heel erg toch even ' +
    'kan kun kunnen moet moeten mag wil doe doet doen gaat gaan staat staan stel stellen zet zetten vind vinden vul vullen maak maken krijg krijgen zie zien werkt werken betekent bedoel bedoelt bedoelen houdt houden heb hebt heeft hebben leg uitleg uitleggen eens iets over waarvoor instellen instel ' +
    'gebeurt gebeuren ga happens happen go when if pas verander veranderen wijzig wijzigen kies kiezen sunarc app huis eigenlijk precies tegen soort ' +
    'the a an and or in on at of for with to from is are was be it its this that what why how when where which who my me i you your we our does do did not no can should would there here so very just get gets mean means explain tell about work works working find see set show have has use make change choose up one home house under').split(' '),
);
const stam = (w: string): string => (w.length > 5 ? w.replace(/(tjes|jes|ers|en|es|ing|s|t)$/, '') : w.length > 4 ? w.replace(/(en|s)$/, '') : w).replace(/([bdfgklmnprst])\1$/, '$1');
/** Een werkwoord dat uit elkaar staat, en een vorm die anders geschreven wordt: "werk SunArc bij" is bijwerken. */
const ANDERS: readonly (readonly [RegExp, string])[] = [
  [/\bwerk (?:ik )?(?:\w+ )?bij\b/, 'bijwerken'],
  [/\b(?:staat|staan) .*\ber niet bij\b/, 'niet gevonden ontbreekt'],
  // SunArc op je telefoon zetten is de losse app, niet de meldingen.
  [/\b(?:zet|krijg|installeer|kan|heb) .*\b(?:sunarc|app|hem)\b.*\bop (?:mijn |een |de )?(?:nieuwe )?(?:telefoon|mobiel|startscherm)\b/, 'installeren icoon startscherm telefoon'],
  [/\b(?:put|get|install|have) .*\b(?:sunarc|app|it)\b.*\bon (?:my |a |the )?(?:new )?(?:phone|mobile|home screen)\b/, 'install icon phone separate'],
  [/\blege\b/, 'leeg'],
  [/\blaad\b/, 'laden'],
  [/\b(?:data|gegevens)\b/, 'gegevens data backup'],
  // Een apparaat erbij: het stuk noemt niet elk soort.
  [/\bvoeg (?:ik |je )?.*\b(?:airco\w*|lamp\w*|kachel|thermostaat|wasmachine|droger|vaatwasser|stekker|meter|zonnepanelen|laadpaal|boiler|jacuzzi) toe\b/, 'apparaat toevoegen'],
  [/\badd (?:an? |my |the )?(?:air ?con\w*|air conditioner|ac|lamp|light|heater|thermostat|washing machine|dryer|dishwasher|plug|meter|solar panels|charger|boiler|hot tub)\b/, 'device add'],
  // Het huis en Thuis heten in elke zin zo; hier gaat het om de pagina.
  [/\bteken (?:ik |je )?(?:mijn|ons|het|een) huis\b/, 'tekening etage indeling'],
  [/\bdraw (?:my|our|the) (?:home|house)\b/, 'drawing storey layout'],
  [/\b(?:op thuis|pagina thuis)\b/, 'oogopslag'],
  [/\b(?:on home|home page)\b/, 'glance'],
];
const woorden = (s: string): string[] => ANDERS.reduce((t, [van, naar]) => t.replace(van, naar), gewoon(s)).split(' ').filter((w) => w.length >= 2 && !STOP.has(w)).map(stam);
/** Een woord past ook als het begin of een stuk van een samenstelling: "zekering" in "hoofdzekering", maar "plat" niet in "plattegrond". */
function past(w: string, x: string): boolean {
  if (w === x) return true;
  if (w.length < 4 || x.length < 4) return false;
  const raakt = x.startsWith(w) || w.startsWith(x) || (w.length >= 5 && x.endsWith(w)) || (x.length >= 5 && w.endsWith(x));
  return raakt && (Math.min(w.length, x.length) >= 5 || Math.abs(w.length - x.length) <= 2);
}

/** 1 als het woord er precies staat, iets minder als stuk van een ander woord, 0 als het er niet is. */
const raak = (w: string, lijst: readonly string[]): number => (lijst.includes(w) ? 1 : lijst.some((x) => past(w, x)) ? 0.85 : 0);

const KOP = 1.6;
const ZOEK = 1.25;
const TEKST = 0.5;

interface Index {
  readonly stuk: HandleidingStuk;
  readonly kop: readonly string[];
  readonly zoek: readonly string[];
  readonly tekst: readonly string[];
}

export class Handleiding {
  readonly #index: readonly Index[];
  readonly #gewicht = new Map<string, number>();
  readonly #taal: ReadonlySet<string>;

  constructor(stukken: readonly HandleidingStuk[]) {
    this.#index = stukken.map((stuk) => ({ stuk, kop: woorden(stuk.kop), zoek: woorden(stuk.zoek), tekst: woorden(stuk.tekst) }));
    this.#taal = new Set(stukken.flatMap((s) => gewoon(`${s.kop} ${s.tekst} ${s.zoek}`).split(' ')));
  }

  /** Staat dit woord ergens in de handleiding? */
  kent(w: string): boolean {
    return this.#taal.has(w);
  }

  get stukken(): readonly HandleidingStuk[] {
    return this.#index.map((x) => x.stuk);
  }

  /** Per woord hoe zeldzaam het is; een woord dat nergens staat telt alsof het in één stuk staat. */
  #weeg(w: string): number {
    let g = this.#gewicht.get(w);
    if (g == null) {
      const telt = (raakt: (y: string) => boolean) => this.#index.filter((x) => [...x.kop, ...x.zoek, ...x.tekst].some(raakt)).length;
      const n = telt((y) => y === w) || telt((y) => past(w, y));
      g = Math.log(1 + this.#index.length / Math.max(1, n));
      if (this.#gewicht.size < 2_000) this.#gewicht.set(w, g);
    }
    return g;
  }

  /** De stukken die bij een zin passen, het beste eerst. */
  zoek(tekst: string, max = 3): Gevonden[] {
    const vraag = [...new Set(woorden(tekst))];
    if (!vraag.length) return [];
    const heel = vraag.reduce((n, w) => n + this.#weeg(w), 0);
    const zin = ` ${gewoon(tekst)} `;
    return this.#index
      .map((x): Gevonden => {
        let score = 0;
        let deel = 0;
        for (const w of vraag) {
          const hoe = Math.max(raak(w, x.kop) * KOP, raak(w, x.zoek) * ZOEK, raak(w, x.tekst) * TEKST);
          score += hoe * this.#weeg(w);
          if (hoe) deel += this.#weeg(w);
        }
        // Gaat het stuk alleen hierover, dan wint het van een stuk dat het ook noemt.
        if (x.kop.length) score += (x.kop.filter((y) => vraag.includes(y)).length / x.kop.length) * 1.5;
        // De naam van het stuk zelf, woord voor woord: "wat betekent helpt op zon". Die staat ook in stopwoorden.
        const kop = gewoon(x.stuk.kop);
        if (kop.includes(' ') && zin.includes(` ${kop} `)) score += 8;
        return { stuk: x.stuk, score, deel: heel > 0 ? deel / heel : 0 };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, max);
  }
}

/** Zeker een vraag om uitleg: ook als het huis er iets over kan zeggen, gaat de handleiding voor. */
const LEG_UIT = [
  /\b(?:wat (?:betekent|betekenen|bedoel\w*|houdt)|hoe (?:werkt|werken)|waarvoor|leg uit|uitleg|uitleggen|laat \w+ zien)\b/,
  /\bhoe (?:stel|zet|pas|voeg|maak|kies|krijg|teken|verberg|geef|meld|dim|laad|open|hang|werk|installeer|gebruik|vul|verander|wijzig|koppel|verwijder|haal|deel|kan|kun|moet|doe) (?:ik|je|we|iemand)\b/,
  /\bwaar (?:vind|stel|vul|zie|kies|zet|pas|kan|kun|staat|staan|maak|verander)\b/,
  /\bwaarom (?:zie|hoor|krijg|vind|werkt|werken|start|starten|reageert|begrijpt)\b|\bwaarom staat .* er niet\b/,
  /^wat (?:is|zijn) (?!mijn\b|onze?\b|er\b|jouw\b|je\b|de temperatuur\b|het weer\b)[\w ]+$/,
  /\b(?:lukt niet|lukt het niet|snap niet|snap het niet|begrijp niet|werkt niet|snap .* niet|begrijp .* niet|wat gebeurt er als|doet het niet|niet gevonden)\b/,
  /\b(?:what does .* (?:mean|show)|what .* mean that|how (?:does|do) .* work|explain|how (?:do|can|must|should) (?:i|you|we)|where (?:do|can|is|are))\b/,
  /\bwhy (?:does|do|is|are|can|cant|dont|doesnt) .*\b(?:not|missing|start|work|see|hear|respond|dont|cant)\b/,
  /^what (?:is|are) (?!my\b|our\b|the temperature\b|the weather\b|new\b|happening\b)[\w ]+$/,
  /^(?:mag|may|can) .* (?:op zon|on solar)\b/,
  /\b(?:what happens (?:if|when)|dont understand|does not work|doesnt work|not found|is missing)\b/,
];
/** Misschien een vraag om uitleg: alleen als het huis er zelf niets over zegt. */
const MOGELIJK = [
  /^(?:en |maar |zeg |hey |he )?(?:wat|hoe|hoeveel watt|waar\w*|waarom|wie|welke?|kan (?!je\b|jij\b)|kun (?!je\b|jij\b)|mag|moet|is er|is het mogelijk|stuurt|regelt|schakelt|laadt|bewaart|werkt|help)\b/,
  /^(?:and |but |hey )?(?:what|whats|how|where|why|who|which|can (?!you\b)|may|must|do i|does|is there|is it possible|help)\b/,
];
/** Hoe het nu is of was: dat zegt het huis zelf, niet de handleiding. */
const STAND = /\b(?:nu|nou|momenteel|vandaag|vannacht|vanochtend|vanmorgen|vanmiddag|vanavond|gister\w*|eergister\w*|morgen|straks|zonet|op dit moment|vorige|afgelopen|deze (?:week|maand)|dit jaar|now|currently|today|tonight|tomorrow|yesterday|last|this (?:week|month|year))\b/;
/** Een pagina heet Vandaag: "wat laat Vandaag zien" gaat over de app. */
const PAGINA = /\blaat (?:de pagina )?vandaag zien\b|\bdoes (?:the page )?today show\b|\bpagina vandaag\b|\btoday page\b/;

/** `zeker`: hoe iets werkt of waar het staat. `mogelijk`: een vraag, die misschien over het huis gaat. */
export function uitlegVraag(ruw: string): 'zeker' | 'mogelijk' | null {
  const t = gewoon(ruw);
  if (STAND.test(t) && !PAGINA.test(t)) return null;
  // "Wat is de boiler aan het doen": dat weet het huis.
  if (/\baan het doen\b|\bdoing\b/.test(t)) return 'mogelijk';
  if (LEG_UIT.some((re) => re.test(t))) return 'zeker';
  return MOGELIJK.some((re) => re.test(t)) ? 'mogelijk' : null;
}

/** Past dit stuk goed genoeg om het als antwoord te geven? */
export const isRaak = (g: Gevonden | undefined): g is Gevonden => g != null && ((g.score >= 3.6 && g.deel >= 0.6) || (g.score >= 5 && g.deel >= 0.45));

/** Niet zeker, maar het lijkt erop: alleen als niets anders een antwoord heeft. */
export const isMisschien = (g: Gevonden | undefined): g is Gevonden => g != null && g.score >= 2.4 && g.deel >= 0.45;

/** Gaat dit stuk over wat SunArc met verwarmen of koelen doet? Dan hangt het af van of SunArc meekijkt of zelf regelt. */
export const overKlimaat = (s: HandleidingStuk): boolean => s.plek === 'klimaat' && /\b(?:verwarmt|koelt|verwarmen|koelen|heats|cools|heating|cooling|preheating)\b/i.test(`${s.kop} ${s.tekst}`) && !/comfort\.html#verwarming$/.test(s.href);

/** Per map één keer gelezen, en opnieuw als het bestand verandert (een update zonder herstart, of een test). */
const bewaard = new Map<string, { mtimeMs: number; talen: Readonly<Record<Lang, Handleiding>> }>();

/** De handleiding uit de webmap in deze taal; null als hij er niet is of niet klopt. */
export async function leesHandleiding(webDir: string, lang: Lang): Promise<Handleiding | null> {
  const pad = join(webDir, HANDLEIDING_BESTAND);
  try {
    const { mtimeMs } = await stat(pad);
    let b = bewaard.get(pad);
    if (b == null || b.mtimeMs !== mtimeMs) {
      const j = JSON.parse(await readFile(pad, 'utf-8')) as { versie?: unknown } & Partial<Record<Lang, HandleidingStuk[]>>;
      if (j.versie !== 1) return null;
      const goed = (l: unknown): HandleidingStuk[] => (Array.isArray(l) ? (l as HandleidingStuk[]).filter((s) => [s?.id, s?.kop, s?.tekst, s?.href, s?.label].every((x) => typeof x === 'string')).map((s) => ({ ...s, zoek: s.zoek ?? '' })) : []);
      b = { mtimeMs, talen: { nl: new Handleiding(goed(j.nl)), en: new Handleiding(goed(j.en)) } };
      bewaard.set(pad, b);
    }
    return b.talen[lang].stukken.length ? b.talen[lang] : null;
  } catch {
    return null;
  }
}
