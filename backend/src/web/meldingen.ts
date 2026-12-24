/*
 * Meldingen in de app (besluit 136, schets Wand-Meldingen).
 *
 * Een bel in het menu, op elke pagina, met een getal als er iets aandacht
 * vraagt. Wat er een melding krijgt, is wat de bewoner koos:
 *
 * - nieuw in Home Assistant: een apparaat dat in geen kamer staat;
 * - weg uit Home Assistant: een apparaat dat het huis kende en dat er al tien
 *   minuten niet meer is; komt het terug, dan gaat het weg;
 * - reageert niet meer: een apparaat in een kamer dat al een uur onbereikbaar
 *   is, en "weer goed" als het terug is;
 * - een batterij of een airco-filter onder de 10%, of wat de bewoner koos
 *   (besluit 149);
 * - een meter die niets meer levert: zonder meter kloppen de cijfers niet;
 * - de panelen zijn gemeten: kijk of de ligging klopt (besluit 157);
 * - een nieuwe versie, en een mijlpaal zoals 10, 20 of 30 winterdagen;
 * - de auto (besluit 263): vol, laden gestopt met een fout, kabel vergeten
 * - de thuisaccu (besluit 276): zegt niets meer, meldt een fout, of is vol
 *   terwijl de zon naar het net gaat
 *   ('s avonds om de tijd die je koos, als hij te leeg is), en laden met de
 *   hand dat klaar is;
 * - te veel CO2 in een kamer, een kwartier lang en niet 's nachts (co2.ts);
 * - een slimme stekker (besluit 264): gevonden en nog niet op zon, en een
 *   eigen meter die nog niet bij Energie staat.
 *
 * Bij Instellingen › Meldingen (besluit 346) zet je een soort uit: dan komt
 * hij niet in de bel en niet op de telefoon. Rook, een meter die niets levert
 * en wat niet klopt staan altijd aan, net als een apparaat dat SunArc regelt
 * en niet meer reageert.
 *
 * Wat vanzelf weer goed is, lost zichzelf op en schuift naar Eerder. Een
 * wachttijd houdt kort haperen buiten de lijst. Alles staat in één eigen
 * bestand naast de dataset; er gaat niets naar Home Assistant. Een deel gaat
 * ook naar de telefoon, via de app van Home Assistant (besluit 183, push.ts).
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

import type { Lang } from './assistant.js';
import { STANDAARD_DREMPELS, onderDrempel, type Drempels } from './house.js';
import type { Co2Bel } from './co2.js';
import type { KoppelNodig } from './integratie.js';
import { kloptMelding, type KloptFeit } from './klopt.js';
import { perTaal } from '../taal/index.js';

export const MELDINGEN_FILE = 'meldingen.json';

export type MeldingSoort = 'nieuw' | 'weg' | 'stil' | 'batterij' | 'filter' | 'meter' | 'versie' | 'mijlpaal' | 'comfort' | 'panelen' | 'rook' | 'update' | 'sluip' | 'dak' | 'auto' | 'stekker' | 'accu' | 'klopt' | 'mislukt' | 'bron' | 'koppeling' | 'co2';

/**
 * De soorten met een eigen schakelaar (besluit 346). De rest staat altijd aan
 * (rook, een meter, wat niet klopt) of heeft een grens (batterij, filter).
 */
export const BEL_SCHAKELAARS = ['nieuw', 'weg', 'stil', 'sluip', 'panelen', 'stekker', 'accu', 'auto', 'co2', 'comfort', 'versie', 'mijlpaal'] as const;
export type BelSchakel = (typeof BEL_SCHAKELAARS)[number];
/** Wat uit staat zonder keuze: wiens comfort er geldt, de rest aan. */
export const STANDAARD_UIT: readonly BelSchakel[] = ['comfort'];

/** Bij welke schakelaar een soort hoort; null: altijd aan, of een grens. Een dakvlak hoort bij de panelen, een update bij de versie. */
export function schakelVan(soort: MeldingSoort): BelSchakel | null {
  if (soort === 'dak') return 'panelen';
  if (soort === 'update') return 'versie';
  return (BEL_SCHAKELAARS as readonly string[]).includes(soort) ? (soort as BelSchakel) : null;
}

export interface Melding {
  /** Vast per onderwerp, zoals `stil:light.hal`: zo komt hetzelfde niet dubbel. */
  readonly id: string;
  readonly soort: MeldingSoort;
  readonly titel: string;
  readonly tekst: string;
  readonly actie?: { readonly label: string; readonly href: string };
  /** Sinds wanneer het speelt. */
  readonly sindsMs: number;
  /** Wanneer het vanzelf goed kwam, of null. */
  readonly opgelostMs: number | null;
  /** Vraagt het aandacht (telt in het getal), of is het alleen ter informatie. */
  readonly aandacht: boolean;
  /** Wat er bij opgelost staat, zoals "Airco zolder weer goed". */
  readonly klaar?: { readonly titel: string; readonly tekst: string };
  /** Een keuze die mag blijven (besluit 314): dan staat er *Laat zo* bij. */
  readonly laat?: boolean;
  /** Weghalen is hier later: na een week staat hij er weer, als het dan nog speelt (besluit 443). */
  readonly later?: boolean;
  /** Staat aan, ook als de soort uit staat (besluit 346): een apparaat dat SunArc regelt en niet meer reageert. */
  readonly vast?: true;
  /**
   * Dezelfde woorden in het Engels (besluit 185): de dienst maakt een melding
   * in beide talen, en de bel en de telefoon kiezen. Een melding van voor
   * 0.59.5 heeft ze niet en blijft Nederlands.
   */
  readonly en?: MeldingWoorden;
  /**
   * Waaruit de woorden komen (rapport 3, F2): een sleutel en de waarden. De bel
   * en de telefoon maken de tekst daar telkens opnieuw uit, in de taal van nu;
   * zonder recept (van voor 0.288.0) gelden de bewaarde woorden.
   */
  readonly recept?: Recept;
}

/** De sleutel van een soort melding en de waarden die erin komen. */
export interface Recept {
  readonly sleutel: string;
  readonly waarden: unknown;
}

/** Wat een recept maakt: de woorden in één taal, met de link. */
interface Woorden {
  readonly titel: string;
  readonly tekst: string;
  readonly actie?: { readonly label: string; readonly href: string };
  readonly klaar?: { readonly titel: string; readonly tekst: string };
}

/** De woorden van een melding in één taal. */
export interface MeldingWoorden {
  readonly titel: string;
  readonly tekst: string;
  readonly actie?: { readonly label: string };
  readonly klaar?: { readonly titel: string; readonly tekst: string };
}

/** Een kamer in de bel, met de etage waar Je huis opent. */
export interface KamerBel {
  readonly id: string;
  readonly naam: string;
  readonly etage: string;
}

/** Wat de dienst weet, elke ronde opnieuw. */
export interface MeldingenBron {
  readonly nu: number;
  /** Apparaten zonder kamer: nieuw in Home Assistant. */
  readonly zonderRuimte: readonly { readonly id: string; readonly naam: string }[];
  /** Wat je zelf verborg bij Indeling: dat is niet weg. Weg: niets verborgen. */
  readonly verborgen?: readonly string[];
  /**
   * Kent Home Assistant dit apparaat nog? Laat SunArc het alleen zelf niet meer los zien, dan is het niet weg.
   * Zonder deze vraag telt alles wat niet meer in het huis staat als weg.
   */
  readonly bestaat?: (id: string) => boolean;
  /** Apparaten in een kamer om te volgen, met hun toestand in Home Assistant. */
  readonly volgen: readonly { readonly id: string; readonly naam: string; readonly kamer: string; readonly kamerId: string; readonly onbereikbaarSindsMs: number | null; readonly regelt?: boolean }[];
  readonly batterijen: readonly { readonly id: string; readonly naam: string; readonly pct: number; readonly kamerId: string | null }[];
  readonly filters: readonly { readonly id: string; readonly naam: string; readonly pct: number; readonly kamerId: string | null }[];
  /**
   * De rookmelders: wat ze zien en sinds wanneer, of hun
   * batterij op is en wanneer ze vervangen moeten (`JJJJ-MM-DD`).
   */
  readonly rookmelders?: readonly { readonly id: string; readonly naam: string; readonly kamer: string; readonly kamerId: string | null; readonly gevaar: 'rook' | 'co' | 'hitte' | null; readonly sindsMs: number | null; readonly batterijProbleem: boolean; readonly vervangenVoor: string | null }[];
  /**
   * De kamers en Home Assistant (besluit 362): welke er vanzelf bij kwamen, en
   * over welke de bewoner kiest omdat ze daar weg zijn. Null: nog niet gelezen.
   */
  readonly kamers?: { readonly nieuw: readonly KamerBel[]; readonly weg: readonly KamerBel[] } | null;
  /** Een nieuwe versie van de add-on die klaarstaat; weg buiten de add-on. */
  readonly update?: { readonly nieuw: string; readonly nu: string } | null;
  /**
   * SunArc Link (blok 2c, besluit 443): nog toevoegen, of een nieuwe versie die Home
   * Assistant pas na een herstart laadt. Weg zodra het klopt.
   */
  readonly koppeling?: { readonly nodig: KoppelNodig } | null;
  /** Meters die altijd moeten leveren, met hun laatste meting; `naamEn` als de naam van de dienst komt. */
  readonly meters: readonly { readonly id: string; readonly naam: string; readonly naamEn?: string; readonly laatsteMs: number | null }[];
  /** Onder welk percentage een batterij of filter een melding geeft (besluit 149); weg is 10%. */
  readonly drempels?: Drempels;
  /** De versie, met het eerste wat er nieuw is; `eersteEn` als het er in het Engels is. */
  readonly versie: { readonly nummer: string; readonly eerste?: string; readonly eersteEn?: string } | null;
  readonly winterdagen: number | null;
  /** Hoe de panelen liggen (besluit 157): gemeten en nog niet bevestigd. Weg zonder panelen. */
  readonly panelen?: { readonly voorstel: boolean } | null;
  /**
   * Een dakvlak dat achterblijft (besluit 254, stap 5), op minstens drie zonnige
   * dagen; `letter` null als het niet aan één vlak ligt.
   */
  readonly dak?: { readonly letter: string | null; readonly wanneer: 'ochtend' | 'middag' | 'avond' | 'dag'; readonly minderPct: number; readonly eigenMeter: boolean } | null;
  /**
   * Een nacht met opvallend sluipverbruik (besluit 192), de laatste nacht van
   * vandaag of gisteren; weg of null als die nacht gewoon was.
   */
  readonly sluip?: { readonly dag: string; readonly w: number; readonly gewoonW: number; readonly bovenW: number; readonly nachten: number } | null;
  /**
   * Wiens comfort er geldt (besluit 147), uit het laatste besluit; weg zonder
   * bewoners. Wisselt het, dan staat het één keer bij de bel.
   */
  readonly comfort?: { readonly id: string; readonly naam: string; readonly waarom: 'thuis' | 'niemand' | 'gekozen'; readonly hoofdNaam: string; readonly hoofd: boolean } | null;
  /**
   * De auto's (besluit 263), met de klok van het huis: `minuut` van de dag,
   * `dag` en `gisteren` als JJJJ-MM-DD. Weg zonder auto.
   */
  readonly autos?: { readonly lijst: readonly AutoBel[]; readonly minuut: number; readonly dag: string; readonly gisteren: string } | null;
  /**
   * De slimme stekkers die de dienst vond (besluit 264): of hij op zon staat, en
   * zijn kWh-meter als hij die heeft, met of die al bij Energie staat. Weg: nog
   * niet bekend (de registers zijn er nog niet); dan blijft wat er stond.
   */
  readonly stekkers?: readonly { readonly id: string; readonly naam: string; readonly opZon: boolean; readonly meter: string | null; readonly meterErin: boolean }[] | null;
  /**
   * Wat niet klopt (besluit 314): wat de bewoner koos en de regeling niet kon
   * overnemen, wat mislukte, en wat van buiten niet binnenkomt. Weg: nog niet
   * bekend (net gestart); dan blijft wat er stond.
   */
  readonly klopt?: readonly KloptFeit[] | null;
  /**
   * De thuisaccu's (besluit 276): hoe vol, een fout, sinds wanneer ze niets
   * zeggen, en hoeveel er nu naar het net gaat. Weg zonder accu.
   */
  readonly accus?: { readonly lijst: readonly AccuBel[]; readonly terugW: number | null; readonly dag: string } | null;
  /** Kamers met al een kwartier te veel CO2 (co2.ts). Weg: nog niet bekend; dan blijft wat er stond. */
  readonly co2?: readonly Co2Bel[] | null;
  /** Laden met de hand dat net klaar is (besluit 263): op de tijd of op het %. */
  readonly handKlaar?: readonly { readonly auto: string; readonly naam: string; readonly tot: 'uur' | 'tijd' | 'pct'; readonly pct: number | null; readonly ms: number }[];
}

/** Wat de bel van een thuisaccu weet (besluit 276). */
export interface AccuBel {
  readonly id: string;
  readonly naam: string;
  readonly pct: number | null;
  readonly fout: string | null;
  readonly stilSindsMs: number | null;
}

/** Zo lang mag een accu niets zeggen voor er een melding komt (besluit 276). */
export const ACCU_STIL_MS = 30 * 60_000;
/** Vol, en minstens zoveel naar het net: dan is het een goed moment voor een apparaat (besluit 276). */
export const ACCU_VOL_PCT = 99;
export const ACCU_VOL_TERUG_W = 500;

/** Wat de bel van een auto weet (besluit 263). */
export interface AutoBel {
  readonly id: string;
  readonly naam: string;
  readonly pct: number | null;
  readonly grens: number | null;
  readonly aangesloten: boolean | null;
  readonly thuis: boolean | null;
  /** De fout van de laadpaal, of null. */
  readonly fout: string | null;
  /** De naam van de laadpaal en sinds wanneer hij geen verbinding heeft (ronde Energie); weg als hij die heeft. */
  readonly offline?: { readonly paal: string; readonly sindsMs: number } | null;
  /** Sinds wanneer de kabel erin zit: zo is elke laadbeurt een eigen melding. */
  readonly kabelSindsMs: number | null;
  /** Kabel vergeten: vanaf welke minuut van de dag, en onder welk %; null is uit. */
  readonly kabel: { readonly om: number; readonly pct: number } | null;
}

/** Tot wanneer 's ochtends kabel vergeten blijft staan: dan rijdt de auto weg of laadt hij al. */
export const KABEL_TOT_MINUUT = 6 * 60;
/** Zo lang staat laden met de hand dat klaar is bij de bel. */
export const HAND_KLAAR_MS = 30 * 60_000;

/** Zo lang onbereikbaar voor het een melding is: kort haperen hoort er niet in. */
export const STIL_NA_MS = 60 * 60_000;
/** Zo lang nieuw voor het een melding is: wie net iets koppelt, deelt het vaak meteen in. */
export const NIEUW_NA_MS = 10 * 60_000;
/** Zo lang weg voor het een melding is: een apparaat dat opnieuw gekoppeld wordt, is even weg. */
export const WEG_NA_MS = 10 * 60_000;
/** Na zoveel tijd weg vergeet de bel een apparaat; de melding gaat dan stil weg. */
const VERGEET_MS = 30 * 86_400_000;
/** Zo lang geen meting van een meter. */
export const METER_STIL_NA_MS = 30 * 60_000;
/** Zo lang blijft iets onder Eerder staan. */
export const EERDER_MS = 7 * 86_400_000;
const MIJLPALEN = [10, 20, 30];

interface Bestand {
  readonly versie: 1;
  readonly meldingen: Melding[];
  readonly negeer: string[];
  readonly laatsteVersie: string | null;
  readonly mijlpalen: number[];
  /** Wiens comfort er het laatst gold (besluit 147). */
  readonly laatsteComfort?: string | null;
  /**
   * De apparaten die het huis kent, met hun kamer, en sinds
   * wanneer er een weg is: zo weet de bel wat er uit Home Assistant verdween.
   */
  readonly bekend?: Readonly<Record<string, { readonly naam: string; readonly kamer: string | null }>>;
  readonly vermist?: Readonly<Record<string, number>>;
  /** Wat later mag (besluit 443), met tot wanneer het weg blijft. */
  readonly later?: Readonly<Record<string, number>>;
}

/** Zo lang blijft een melding weg die later mag. */
export const LATER_MS = 7 * 86_400_000;

const LOCALE: Readonly<Record<Lang, string>> = { nl: 'nl-NL', en: 'en-GB' };
const duur = (ms: number, lang: Lang) => {
  const w = WOORDEN[lang];
  const min = Math.round(ms / 60_000);
  if (min < 60) return w.minuten(min);
  const uur = Math.round(min / 60);
  return uur < 48 ? w.uren(uur) : w.dagen(Math.round(uur / 24));
};
const klok = (ms: number, lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { hour: '2-digit', minute: '2-digit', timeZone: process.env['TZ'] || undefined }).format(ms);
/** Een kamer midden in een zin: in het Nederlands met lidwoord, in het Engels zoals de bewoner hem noemde. */
const inKamer = (kamer: string, lang: Lang) => WOORDEN[lang].inKamer(kamer);

/** De woorden van de meldingen, per taal (besluit 185). Engels is Brits. */
const WOORDEN = perTaal('meldingen');

type Nieuwe = Omit<Melding, 'sindsMs' | 'opgelostMs' | 'en'> & { sindsMs?: number };
/** Wat er naast de woorden in een melding staat: het onderwerp, de soort, en sinds wanneer. */
type Vast = Omit<Nieuwe, 'titel' | 'tekst' | 'actie' | 'klaar' | 'recept'>;

const kamerHref = (kamerId: string | null, id?: string) => (kamerId ? `kamer.html#${encodeURIComponent(kamerId)}${id ? `/${encodeURIComponent(id)}` : ''}` : 'thuis.html#batterijen');
const autoHref = (id: string) => `auto.html#${encodeURIComponent(id)}`;
const ACCU_HREF = 'apparaten.html#batterij';

/**
 * Per soort melding de woorden en de link, uit de waarden die bij de melding
 * bewaard zijn (rapport 3, F2). De tekst staat zo nooit vast in
 * `meldingen.json`: na een update, of in een andere taal, maakt de bel hem
 * opnieuw. Verandert wat een recept nodig heeft, geef het dan een nieuwe naam:
 * een oude melding met het oude recept toont dan zijn bewaarde woorden.
 */
const RECEPTEN = {
  nieuw: (v: { naam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].nieuw;
    return { titel: w.titel(v.naam), tekst: w.tekst, actie: { label: w.actie, href: 'jehuis.html#bg/apparaten' } };
  },
  weg: (v: { naam: string; kamer: string | null }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].weg;
    return { titel: w.titel(v.naam), tekst: v.kamer ? w.inKamer(inKamer(v.kamer, lang)) : w.los, actie: { label: w.actie, href: 'jehuis.html#bg/apparaten' } };
  },
  stil: (v: { id: string; naam: string; kamer: string; kamerId: string; duurMs: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return {
      titel: w.stil.titel(v.naam),
      tekst: w.stil.tekst(duur(v.duurMs, lang), v.kamer),
      actie: { label: w.bekijk, href: kamerHref(v.kamerId, v.id) },
      klaar: { titel: w.stil.klaar(v.naam), tekst: w.stil.klaarTekst(duur(v.duurMs, lang)) },
    };
  },
  batterij: (v: { id: string; naam: string; pct: number; kamerId: string | null; drempel: number | null }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.batterij.titel(v.naam), tekst: w.batterij.tekst(v.pct), actie: { label: w.bekijk, href: kamerHref(v.kamerId, `batterij-${v.id}`) }, klaar: { titel: w.batterij.klaar(v.naam), tekst: w.batterij.klaarTekst(v.drempel) } };
  },
  filter: (v: { naam: string; pct: number; kamerId: string | null }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.filter.titel(v.naam), tekst: w.filter.tekst(v.pct), actie: { label: w.bekijk, href: kamerHref(v.kamerId) }, klaar: { titel: w.filter.klaar(v.naam), tekst: w.filter.klaarTekst } };
  },
  rook: (v: { id: string; gevaar: 'rook' | 'co' | 'hitte'; kamer: string; kamerId: string | null; sindsMs: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    const wat = w.gevaar[v.gevaar];
    const kamer = inKamer(v.kamer, lang);
    return {
      titel: w.rook.titel(wat, kamer),
      tekst: w.rook.tekst(wat, klok(v.sindsMs, lang)),
      actie: { label: w.bekijk, href: kamerHref(v.kamerId, v.id) },
      klaar: { titel: w.rook.klaar(wat, kamer), tekst: w.rook.klaarTekst(wat, klok(v.sindsMs, lang)) },
    };
  },
  rookBatterij: (v: { id: string; naam: string; kamerId: string | null }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.rookBatterij.titel(v.naam), tekst: w.rookBatterij.tekst, actie: { label: w.bekijk, href: kamerHref(v.kamerId, v.id) }, klaar: { titel: w.rookBatterij.klaar(v.naam), tekst: w.rookBatterij.klaarTekst } };
  },
  vervangen: (v: { id: string; naam: string; kamerId: string | null; voorMs: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    const datum = new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(v.voorMs);
    return { titel: w.vervangen.titel(v.naam), tekst: w.vervangen.tekst(datum), actie: { label: w.bekijk, href: kamerHref(v.kamerId, v.id) }, klaar: { titel: w.vervangen.titel(v.naam), tekst: w.vervangen.klaarTekst } };
  },
  koppeling: (v: { nodig: KoppelNodig }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].koppeling;
    return { titel: w.titel[v.nodig], tekst: w.tekst[v.nodig], actie: { label: w.knop[v.nodig], href: 'toegang.html#koppeling' }, klaar: { titel: w.klaar, tekst: w.klaarTekst } };
  },
  update: (v: { nieuw: string; nu: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].update;
    return { titel: w.titel(v.nieuw), tekst: w.tekst(v.nu), klaar: { titel: w.klaar(v.nieuw), tekst: w.klaarTekst } };
  },
  meter: (v: { naam: string; naamEn?: string; laatsteMs: number | null }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].meter;
    const naam = lang === 'en' ? (v.naamEn ?? v.naam) : v.naam;
    return { titel: w.titel(naam), tekst: `${v.laatsteMs != null ? w.sinds(klok(v.laatsteMs, lang)) : w.geen} ${w.waarom}`, klaar: { titel: w.klaar(naam), tekst: w.klaarTekst } };
  },
  panelen: (_v: Record<string, never>, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.panelen.titel, tekst: w.panelen.tekst, actie: { label: w.bekijk, href: 'energie.html#panelen' }, klaar: { titel: w.panelen.klaar, tekst: w.panelen.klaarTekst } };
  },
  dak: (v: { letter: string | null; eigenMeter: boolean; minderPct: number; wanneer: NonNullable<MeldingenBron['dak']>['wanneer'] }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.dak.titel(v.eigenMeter ? v.letter : null), tekst: w.dak.tekst(v.minderPct, w.dak.wanneer[v.wanneer], v.eigenMeter), actie: { label: w.bekijk, href: 'energie.html#panelen' }, klaar: { titel: w.dak.klaar, tekst: w.dak.klaarTekst } };
  },
  stekker: (v: { naam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].stekker;
    return { titel: w.titel(v.naam), tekst: w.tekst, actie: { label: w.actie, href: 'apparaten.html' } };
  },
  stekkerMeter: (v: { naam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].stekker;
    return { titel: w.meter(v.naam), tekst: w.meterTekst, actie: { label: w.meterActie, href: 'energie.html#meters' }, klaar: { titel: w.meterKlaar(v.naam), tekst: w.meterKlaarTekst } };
  },
  co2: (v: { kamer: string; kamerId: string; ppm: number; hoogste: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    const waar = inKamer(v.kamer, lang);
    return { titel: w.co2.titel(waar), tekst: w.co2.tekst(v.ppm), actie: { label: w.bekijk, href: `kamer.html#${encodeURIComponent(v.kamerId)}` }, klaar: { titel: w.co2.klaar(waar), tekst: w.co2.klaarTekst(v.hoogste) } };
  },
  sluip: (v: { nachten: number; bovenW: number; w: number; gewoonW: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: v.nachten > 1 ? w.sluip.reeks(v.nachten) : w.sluip.titel(v.bovenW), tekst: w.sluip.tekst(v.w, v.gewoonW), actie: { label: w.bekijk, href: 'sluipverbruik.html' }, klaar: { titel: w.sluip.klaar, tekst: w.sluip.klaarTekst } };
  },
  kamers: (v: { nieuw: string[]; weg: string[]; etage: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].kamers;
    const n = v.nieuw;
    const g = v.weg;
    return {
      titel: n.length && g.length ? w.allebei : n.length ? w.nieuw(n) : w.weg(g),
      tekst: [n.length ? w.nieuwTekst(g.length ? n : null, n.length) : '', g.length ? w.wegTekst(g) : ''].filter(Boolean).join(' '),
      actie: { label: w.actie, href: `jehuis.html#${encodeURIComponent(v.etage)}` },
    };
  },
  /** Wat niet klopt (besluit 314): de woorden staan in klopt.ts. */
  klopt: (v: { feit: KloptFeit; nu: number }, lang: Lang): Woorden => {
    const k = kloptMelding(v.feit, lang, v.nu);
    return { titel: k.titel, tekst: k.tekst, actie: k.actie, ...(k.klaar ? { klaar: k.klaar } : {}) };
  },
  accuStil: (v: { naam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.accu.stil(v.naam), tekst: w.accu.stilTekst, actie: { label: w.bekijk, href: ACCU_HREF }, klaar: { titel: w.accu.stilKlaar(v.naam), tekst: w.accu.stilKlaarTekst } };
  },
  accuFout: (v: { naam: string; stand: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.accu.fout(v.naam), tekst: w.accu.foutTekst(v.stand), actie: { label: w.bekijk, href: ACCU_HREF }, klaar: { titel: w.accu.foutKlaar(v.naam), tekst: w.accu.foutKlaarTekst } };
  },
  accuVol: (v: { naam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.accu.vol(v.naam), tekst: w.accu.volTekst, actie: { label: w.bekijk, href: 'apparaten.html' }, klaar: { titel: w.accu.volKlaar(v.naam), tekst: w.accu.volKlaarTekst } };
  },
  autoVol: (v: { id: string; naam: string; pct: number; grens: boolean }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.auto.vol(v.naam), tekst: w.auto.volTekst(v.pct, v.grens), actie: { label: w.bekijk, href: autoHref(v.id) }, klaar: { titel: w.auto.volKlaar(v.naam), tekst: w.auto.volKlaarTekst(v.pct) } };
  },
  autoFout: (v: { id: string; naam: string; stand: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.auto.fout(v.naam), tekst: w.auto.foutTekst(v.stand), actie: { label: w.bekijk, href: autoHref(v.id) }, klaar: { titel: w.auto.foutKlaar(v.naam), tekst: w.auto.foutKlaarTekst } };
  },
  autoOffline: (v: { id: string; paal: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.auto.offline(v.paal), tekst: w.auto.offlineTekst, actie: { label: w.bekijk, href: autoHref(v.id) }, klaar: { titel: w.auto.offlineKlaar(v.paal), tekst: w.auto.offlineKlaarTekst } };
  },
  autoKabel: (v: { id: string; naam: string; pct: number; doel: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.auto.kabel(v.naam), tekst: w.auto.kabelTekst(v.pct, v.doel), actie: { label: w.bekijk, href: autoHref(v.id) }, klaar: { titel: w.auto.kabelKlaar(v.naam), tekst: w.auto.kabelKlaarTekst } };
  },
  autoHand: (v: { id: string; naam: string; tot: string; pct: number | null; ms: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    const tekst = v.tot === 'pct' && v.pct != null ? w.auto.handPct(v.pct) : w.auto.handTijd(klok(v.ms, lang));
    return { titel: w.auto.hand(v.naam), tekst, actie: { label: w.bekijk, href: autoHref(v.id) }, klaar: { titel: w.auto.hand(v.naam), tekst } };
  },
  versie: (v: { nummer: string; eerste?: string; eersteEn?: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    const eerste = lang === 'en' ? v.eersteEn : v.eerste;
    return { titel: w.versie.titel(v.nummer), tekst: eerste || w.versie.tekst, actie: { label: w.versie.actie, href: 'toegang.html#versie' } };
  },
  mijlpaal: (v: { n: number }, lang: Lang): Woorden => {
    const w = WOORDEN[lang];
    return { titel: w.mijlpaal.titel(v.n), tekst: v.n < 30 ? w.mijlpaal.nog(30 - v.n) : w.mijlpaal.genoeg, actie: { label: w.bekijk, href: 'huis-kan.html' } };
  },
  comfort: (v: { waarom: string; hoofd: boolean; naam: string; hoofdNaam: string }, lang: Lang): Woorden => {
    const w = WOORDEN[lang].comfort;
    const tekst = v.waarom === 'gekozen' ? w.gekozen : v.waarom === 'niemand' ? w.niemand : v.hoofd ? w.thuis(v.naam) : w.wissel(v.hoofdNaam, v.naam);
    return { titel: v.hoofd && v.waarom !== 'gekozen' ? w.weer(v.naam) : w.nu(v.naam), tekst, actie: { label: w.actie, href: 'bewoners.html' } };
  },
};
type Recepten = typeof RECEPTEN;

/** Het recept in een taal; null als het recept onbekend is of de waarden niet passen (een melding van een andere versie). */
function teken(r: Recept, lang: Lang): Woorden | null {
  if (!Object.hasOwn(RECEPTEN, r.sleutel)) return null;
  try {
    const w = (RECEPTEN[r.sleutel as keyof Recepten] as (v: unknown, lang: Lang) => Woorden)(r.waarden, lang);
    return typeof w?.titel === 'string' && typeof w.tekst === 'string' ? w : null;
  } catch {
    return null;
  }
}

/**
 * Een melding uit een recept: het recept gaat mee, en de woorden in beide
 * talen ook, zodat een oudere versie van SunArc (de weg terug) hem nog kan
 * tonen.
 */
function maak<K extends keyof Recepten>(sleutel: K, waarden: Parameters<Recepten[K]>[0], vast: Vast): Nieuwe & { en: MeldingWoorden } {
  const recept: Recept = { sleutel, waarden };
  const nl = teken(recept, 'nl')!;
  const en = teken(recept, 'en')!;
  return { ...vast, ...nl, en: { titel: en.titel, tekst: en.tekst, ...(en.actie ? { actie: { label: en.actie.label } } : {}), ...(en.klaar ? { klaar: en.klaar } : {}) }, recept };
}

/**
 * Adressen die verhuisden: een melding van voor het recept (rapport 3, F2)
 * heeft nog de oude link. Regeling ging op in Apparaten (0.193.0), Opbrengst
 * heet Energie.
 */
const VERHUISD: readonly (readonly [RegExp, string])[] = [
  [/^regeling\.html(?:#.*)?$/, 'apparaten.html'],
  [/^opbrengst\.html/, 'energie.html'],
];
const nieuwAdres = (href: string) => VERHUISD.reduce((h, [oud, nieuw]) => h.replace(oud, nieuw), href);

/**
 * De melding in een taal (besluit 185): uit het recept als dat er is, anders
 * de bewaarde woorden (de Engelse als die er zijn), met de link van nu.
 */
export function inTaal(m: Melding, lang: Lang): Melding {
  const { en, recept, actie, klaar, ...kaal } = m;
  const w = recept ? teken(recept, lang) : null;
  if (w) return { ...kaal, titel: w.titel, tekst: w.tekst, ...(w.actie ? { actie: w.actie } : {}), ...(w.klaar ? { klaar: w.klaar } : {}) };
  const link = actie ? { ...actie, href: nieuwAdres(actie.href) } : null;
  if (lang !== 'en' || en == null) return { ...kaal, ...(link ? { actie: link } : {}), ...(klaar ? { klaar } : {}) };
  return {
    ...kaal,
    titel: en.titel,
    tekst: en.tekst,
    ...(link ? { actie: { ...link, label: en.actie?.label ?? link.label } } : {}),
    ...(klaar ? { klaar: en.klaar ?? klaar } : {}),
  };
}

/** Wat er nu speelt, uit de bron, in beide talen; zonder geheugen, dat doet de opslag. */
export function wat(bron: MeldingenBron): (Nieuwe & { en: MeldingWoorden })[] {
  const uit: (Nieuwe & { en: MeldingWoorden })[] = [];
  const nu = bron.nu;
  // Een stekker die nog niet op zon staat, heeft zijn eigen melding met een weg naar zijn kaart, waar ook Waar staat hij? staat (besluit 318): niet twee keer.
  const stekkerMelding = new Set((bron.stekkers ?? []).filter((x) => !x.opZon).map((x) => x.id));
  for (const d of bron.zonderRuimte) {
    if (stekkerMelding.has(d.id)) continue;
    uit.push(maak('nieuw', { naam: d.naam }, { id: `nieuw:${d.id}`, soort: 'nieuw', aandacht: true }));
  }
  for (const d of bron.volgen) {
    const sinds = d.onbereikbaarSindsMs;
    if (sinds == null || nu - sinds < STIL_NA_MS) continue;
    uit.push(maak('stil', { id: d.id, naam: d.naam, kamer: d.kamer, kamerId: d.kamerId, duurMs: nu - sinds }, { id: `stil:${d.id}`, soort: 'stil', aandacht: true, ...(d.regelt ? { vast: true as const } : {}), sindsMs: sinds }));
  }
  const drempels = bron.drempels ?? STANDAARD_DREMPELS;
  for (const b of bron.batterijen) {
    if (!onderDrempel(b.pct, drempels.batterij)) continue;
    uit.push(maak('batterij', { id: b.id, naam: b.naam, pct: b.pct, kamerId: b.kamerId, drempel: drempels.batterij }, { id: `batterij:${b.id}`, soort: 'batterij', aandacht: true }));
  }
  for (const f of bron.filters) {
    if (!onderDrempel(f.pct, drempels.filter)) continue;
    uit.push(maak('filter', { naam: f.naam, pct: f.pct, kamerId: f.kamerId }, { id: `filter:${f.id}`, soort: 'filter', aandacht: true }));
  }
  // Rook, koolmonoxide of hitte: waar en wanneer; ook als het weer weg is, onder Eerder.
  for (const r of bron.rookmelders ?? []) {
    const gevaar = r.gevaar;
    if (gevaar) {
      const sinds = r.sindsMs ?? nu;
      uit.push(maak('rook', { id: r.id, gevaar, kamer: r.kamer, kamerId: r.kamerId, sindsMs: sinds }, { id: `rook:${r.id}:${gevaar}`, soort: 'rook', aandacht: true, sindsMs: sinds }));
    }
    if (r.batterijProbleem) uit.push(maak('rookBatterij', { id: r.id, naam: r.naam, kamerId: r.kamerId }, { id: `rook-batterij:${r.id}`, soort: 'batterij', aandacht: true }));
    // Vervangen: drie maanden van tevoren.
    const voor = r.vervangenVoor ? Date.parse(`${r.vervangenVoor}T12:00:00Z`) : NaN;
    if (Number.isFinite(voor) && voor - nu < 90 * 86_400_000) {
      uit.push(maak('vervangen', { id: r.id, naam: r.naam, kamerId: r.kamerId, voorMs: voor }, { id: `rook-vervangen:${r.id}`, soort: 'rook', aandacht: true }));
    }
  }
  for (const k of bron.co2 ?? []) uit.push(maak('co2', { kamer: k.naam, kamerId: k.id, ppm: k.ppm, hoogste: k.hoogste }, { id: `co2:${k.id}`, soort: 'co2', aandacht: true, sindsMs: k.sindsMs }));
  // Een nieuwe versie: een tik geeft wat er nieuw is en de knop Bijwerken.
  if (bron.update) uit.push(maak('update', { nieuw: bron.update.nieuw, nu: bron.update.nu }, { id: `update:${bron.update.nieuw}`, soort: 'update', aandacht: true }));
  // SunArc Link (blok 2c, besluit 443): de knop opent het blad dat zegt waarom; een oudere app gaat naar Toegang.
  if (bron.koppeling) uit.push(maak('koppeling', { nodig: bron.koppeling.nodig }, { id: `koppeling:${bron.koppeling.nodig}`, soort: 'koppeling', aandacht: true, later: true }));
  for (const m of bron.meters) {
    const laatste = m.laatsteMs;
    if (laatste != null && nu - laatste < METER_STIL_NA_MS) continue;
    uit.push(maak('meter', { naam: m.naam, ...(m.naamEn != null ? { naamEn: m.naamEn } : {}), laatsteMs: laatste }, { id: `meter:${m.id}`, soort: 'meter', aandacht: true, ...(laatste != null ? { sindsMs: laatste } : {}) }));
  }
  if (bron.panelen?.voorstel) uit.push(maak('panelen', {}, { id: 'panelen:voorstel', soort: 'panelen', aandacht: true }));
  // Een dakvlak dat achterblijft (besluit 254, stap 5): één melding per vlak en deel van de dag.
  const dak = bron.dak;
  if (dak) {
    uit.push(maak('dak', { letter: dak.letter, eigenMeter: dak.eigenMeter, minderPct: dak.minderPct, wanneer: dak.wanneer }, { id: `dak:${dak.letter ?? 'samen'}:${dak.wanneer}`, soort: 'dak', aandacht: true }));
  }
  uit.push(...autoMeldingen(bron));
  uit.push(...accuMeldingen(bron));
  // De slimme stekkers (besluit 264): gevonden, en zijn meter erbij.
  for (const x of bron.stekkers ?? []) {
    if (!x.opZon) uit.push(maak('stekker', { naam: x.naam }, { id: `stekker:${x.id}`, soort: 'stekker', aandacht: true }));
    if (x.meter && !x.meterErin) uit.push(maak('stekkerMeter', { naam: x.naam }, { id: `stekker-meter:${x.meter}`, soort: 'stekker', aandacht: true }));
  }
  // Sluipverbruik (besluit 192): één melding per reeks hoge nachten, met de laatste nacht erin.
  const s = bron.sluip;
  if (s) uit.push(maak('sluip', { nachten: s.nachten, bovenW: s.bovenW, w: s.w, gewoonW: s.gewoonW }, { id: 'sluip', soort: 'sluip', aandacht: true }));
  // De kamers en Home Assistant (besluit 362): nieuw en weg in een bericht. Verandert er iets, dan is het een ander bericht.
  const kamers = [...(bron.kamers?.weg ?? []), ...(bron.kamers?.nieuw ?? [])];
  if (bron.kamers && kamers.length) {
    const { nieuw, weg } = bron.kamers;
    uit.push(
      maak(
        'kamers',
        { nieuw: nieuw.map((k) => k.naam), weg: weg.map((k) => k.naam), etage: kamers[0]!.etage },
        { id: `kamers:${[...nieuw.map((k) => k.id), ...weg.map((k) => `${k.id}-weg`)].sort().join(',')}`.slice(0, 300), soort: 'nieuw', aandacht: true },
      ),
    );
  }
  // Wat niet klopt (besluit 314): de woorden staan in klopt.ts.
  for (const f of bron.klopt ?? []) {
    const { id, soort, aandacht, laat, sindsMs } = kloptMelding(f, 'nl', nu);
    uit.push(maak('klopt', { feit: f, nu }, { id, soort, aandacht, ...(laat ? { laat } : {}), ...(sindsMs != null ? { sindsMs } : {}) }));
  }
  return uit;
}

/**
 * De thuisaccu (besluit 276). Elk een eigen id: per keer stil, per fout, en
 * vol hooguit één keer per dag.
 *
 * - **stil:** de lading en het vermogen zeggen al een half uur niets;
 * - **fout:** een stand van de accu met een fout; weg als die weg is;
 * - **vol:** op 99% of meer terwijl er minstens 500 W naar het net gaat.
 */
function accuMeldingen(bron: MeldingenBron): (Nieuwe & { en: MeldingWoorden })[] {
  const uit: (Nieuwe & { en: MeldingWoorden })[] = [];
  const a = bron.accus;
  if (!a) return uit;
  for (const x of a.lijst) {
    if (x.stilSindsMs != null && bron.nu - x.stilSindsMs >= ACCU_STIL_MS) uit.push(maak('accuStil', { naam: x.naam }, { id: `accu-stil:${x.id}:${x.stilSindsMs}`, soort: 'accu', aandacht: true }));
    if (x.fout) uit.push(maak('accuFout', { naam: x.naam, stand: x.fout }, { id: `accu-fout:${x.id}:${x.fout}`, soort: 'accu', aandacht: true }));
    if (x.pct != null && x.pct >= ACCU_VOL_PCT && a.terugW != null && a.terugW >= ACCU_VOL_TERUG_W) uit.push(maak('accuVol', { naam: x.naam }, { id: `accu-vol:${x.id}:${a.dag}`, soort: 'accu', aandacht: false }));
  }
  return uit;
}

/**
 * De auto (besluit 263). Elk een eigen id per laadbeurt of per avond: wat op
 * de telefoon stond, gaat niet nog eens (push.ts), en de volgende keer is een
 * nieuwe melding.
 *
 * - **vol:** de kabel erin en op de laadgrens (of 100%); weg als de kabel eruit gaat;
 * - **fout:** de laadpaal meldt een fout; weg als die weg is;
 * - **geen verbinding:** de laadpaal is een uur onbereikbaar; weg als hij er weer is;
 * - **kabel vergeten:** vanaf de tijd die je koos tot zes uur 's ochtends, thuis,
 *   zonder kabel en onder het %; weg met de kabel erin, of als hij wegrijdt;
 * - **met de hand klaar:** een half uur, als het op de tijd of het % eindigde.
 */
function autoMeldingen(bron: MeldingenBron): (Nieuwe & { en: MeldingWoorden })[] {
  const uit: (Nieuwe & { en: MeldingWoorden })[] = [];
  const a = bron.autos;
  for (const x of a?.lijst ?? []) {
    const sessie = x.kabelSindsMs != null ? String(x.kabelSindsMs) : a!.dag;
    const grens = x.grens ?? 100;
    if (x.aangesloten === true && x.thuis !== false && x.pct != null && x.pct >= grens - 1) {
      uit.push(maak('autoVol', { id: x.id, naam: x.naam, pct: Math.round(x.pct), grens: x.grens != null }, { id: `auto-vol:${x.id}:${sessie}`, soort: 'auto', aandacht: true }));
    }
    if (x.fout) uit.push(maak('autoFout', { id: x.id, naam: x.naam, stand: x.fout }, { id: `auto-fout:${x.id}:${sessie}`, soort: 'auto', aandacht: true }));
    const off = x.offline;
    if (off && bron.nu - off.sindsMs >= STIL_NA_MS) {
      uit.push(maak('autoOffline', { id: x.id, paal: off.paal }, { id: `auto-offline:${x.id}:${off.sindsMs}`, soort: 'auto', aandacht: true, sindsMs: off.sindsMs }));
    }
    const k = x.kabel;
    if (k && a) {
      // Vanaf de tijd tot zes uur 's ochtends; begint de tijd zelf al voor zessen, dan tot zessen.
      const avond = k.om >= KABEL_TOT_MINUUT;
      const inVenster = avond ? a.minuut >= k.om || a.minuut < KABEL_TOT_MINUUT : a.minuut >= k.om && a.minuut < KABEL_TOT_MINUUT;
      if (inVenster && x.aangesloten === false && x.thuis !== false && x.pct != null && x.pct < k.pct) {
        const dag = avond && a.minuut < KABEL_TOT_MINUUT ? a.gisteren : a.dag;
        uit.push(maak('autoKabel', { id: x.id, naam: x.naam, pct: Math.round(x.pct), doel: k.pct }, { id: `auto-kabel:${x.id}:${dag}`, soort: 'auto', aandacht: true }));
      }
    }
  }
  for (const h of bron.handKlaar ?? []) {
    if (bron.nu - h.ms >= HAND_KLAAR_MS) continue;
    uit.push(maak('autoHand', { id: h.auto, naam: h.naam, tot: h.tot, pct: h.pct ?? null, ms: h.ms }, { id: `auto-hand:${h.auto}:${h.ms}`, soort: 'auto', aandacht: true, sindsMs: h.ms }));
  }
  return uit;
}

/**
 * Wat er uit Home Assistant verdween: de apparaten die het
 * huis kent, in een kamer of nog zonder, en sinds wanneer er een niet meer is.
 * Na tien minuten een melding. Wat je zelf verborg bij Indeling telt niet; is
 * er ineens meer dan de helft weg, dan is het huis even niet te lezen en telt
 * het ook niet. Na dertig dagen vergeet de bel het apparaat.
 */
export function wegUit(
  bron: MeldingenBron,
  bekendWas: Readonly<Record<string, { readonly naam: string; readonly kamer: string | null }>>,
  vermistWas: Readonly<Record<string, number>>,
): { bekend: Record<string, { naam: string; kamer: string | null }>; vermist: Record<string, number>; weg: (Nieuwe & { en: MeldingWoorden })[] } {
  const nu = bron.nu;
  const huidig = new Map<string, { naam: string; kamer: string | null }>([
    ...bron.zonderRuimte.map((d) => [d.id, { naam: d.naam, kamer: null }] as const),
    ...bron.volgen.map((d) => [d.id, { naam: d.naam, kamer: d.kamer }] as const),
  ]);
  const verborgen = new Set(bron.verborgen ?? []);
  const bekend: Record<string, { naam: string; kamer: string | null }> = { ...bekendWas };
  const vermist: Record<string, number> = { ...vermistWas };
  for (const [id, d] of huidig) {
    bekend[id] = d;
    delete vermist[id];
  }
  for (const id of verborgen) {
    delete bekend[id];
    delete vermist[id];
  }
  // Home Assistant kent het nog, dus SunArc laat het zelf niet meer los zien (een meter onder een kamer van Tado): vergeten, geen melding.
  for (const id of Object.keys(bekend)) {
    if (huidig.has(id) || !bron.bestaat?.(id)) continue;
    delete bekend[id];
    delete vermist[id];
  }
  const nieuwWeg = Object.keys(bekend).filter((id) => !huidig.has(id) && vermist[id] == null);
  const leesbaar = huidig.size > 0 && nieuwWeg.length <= Math.max(2, Object.keys(bekend).length / 2);
  if (leesbaar) for (const id of nieuwWeg) vermist[id] = nu;
  const weg: (Nieuwe & { en: MeldingWoorden })[] = [];
  for (const [id, sinds] of Object.entries(vermist)) {
    const d = bekend[id];
    if (!d || nu - sinds > VERGEET_MS) {
      delete bekend[id];
      delete vermist[id];
      continue;
    }
    if (nu - sinds < WEG_NA_MS) continue;
    weg.push(maak('weg', { naam: d.naam, kamer: d.kamer }, { id: `weg:${id}`, soort: 'weg', aandacht: true, sindsMs: sinds }));
  }
  return { bekend, vermist, weg };
}

export class MeldingenStore {
  readonly #path: string;
  #bestand: Bestand = { versie: 1, meldingen: [], negeer: [], laatsteVersie: null, mijlpalen: [] };
  #vies = false;
  readonly #uit: () => readonly string[];

  /** `uit`: de soorten die de bewoner uitzette (besluit 346); weg is de standaard. */
  constructor(options: { readonly logDir: string; readonly uit?: () => readonly string[] }) {
    this.#path = join(options.logDir, MELDINGEN_FILE);
    this.#uit = options.uit ?? (() => STANDAARD_UIT);
  }

  async load(): Promise<void> {
    try {
      const b = JSON.parse(await readFile(this.#path, 'utf-8')) as Partial<Bestand>;
      if (b.versie === 1 && Array.isArray(b.meldingen)) {
        this.#bestand = { versie: 1, meldingen: b.meldingen, negeer: Array.isArray(b.negeer) ? b.negeer : [], laatsteVersie: b.laatsteVersie ?? null, mijlpalen: Array.isArray(b.mijlpalen) ? b.mijlpalen : [], laatsteComfort: typeof b.laatsteComfort === 'string' ? b.laatsteComfort : null, ...(b.bekend && typeof b.bekend === 'object' ? { bekend: b.bekend } : {}), ...(b.vermist && typeof b.vermist === 'object' ? { vermist: b.vermist } : {}), ...(b.later && typeof b.later === 'object' ? { later: b.later } : {}) };
      }
    } catch {
      // Nog geen bestand, of niet te lezen: dan begint de lijst leeg.
    }
  }

  /** De onderwerpen van een soort die nu spelen, zonder het voorvoegsel. */
  speelt(soort: MeldingSoort): Set<string> {
    return new Set(this.#bestand.meldingen.filter((m) => m.soort === soort && m.opgelostMs == null).map((m) => m.id.slice(m.id.indexOf(':') + 1)));
  }

  /** Eén ronde: wat speelt erbij, wat is opgelost, en oude dingen weg. */
  bij(bron: MeldingenBron): void {
    const nu = bron.nu;
    const b = this.#bestand;
    const { bekend, vermist, weg } = wegUit(bron, b.bekend ?? {}, b.vermist ?? {});
    const nuSpeelt = [...wat(bron), ...weg];
    const ids = new Set(nuSpeelt.map((m) => m.id));
    // Weet de dienst de stekkers nog niet (net gestart), dan blijft staan wat er stond (besluit 264).
    if (bron.stekkers == null) for (const m of b.meldingen) if (m.soort === 'stekker' && m.opgelostMs == null) ids.add(m.id);
    if (bron.co2 == null) for (const m of b.meldingen) if (m.soort === 'co2' && m.opgelostMs == null) ids.add(m.id);
    // Net zo voor de kamers (besluit 362) en voor wat niet klopt (besluit 314).
    if (bron.kamers == null) for (const m of b.meldingen) if (m.id.startsWith('kamers:') && m.opgelostMs == null) ids.add(m.id);
    if (bron.klopt == null) for (const m of b.meldingen) if ((m.soort === 'klopt' || m.soort === 'mislukt' || m.soort === 'bron') && m.opgelostMs == null) ids.add(m.id);
    const meldingen = [...b.meldingen];
    for (const m of nuSpeelt) {
      const i = meldingen.findIndex((x) => x.id === m.id && x.opgelostMs == null);
      if (i >= 0) {
        // Werk de tekst bij ("al 3 uur"), maar houd sinds wanneer.
        meldingen[i] = { ...m, sindsMs: meldingen[i]!.sindsMs, opgelostMs: null };
        continue;
      }
      // Hetzelfde kwam het afgelopen etmaal al eens terug: dat ene bericht weer openen.
      const j = meldingen.findIndex((x) => x.id === m.id && x.opgelostMs != null && nu - x.opgelostMs < 86_400_000);
      if (j >= 0) {
        meldingen[j] = { ...m, sindsMs: meldingen[j]!.sindsMs, opgelostMs: null };
        continue;
      }
      meldingen.push({ ...m, sindsMs: m.sindsMs ?? nu, opgelostMs: null });
    }
    for (let i = 0; i < meldingen.length; i++) {
      const m = meldingen[i]!;
      if (m.opgelostMs == null && m.aandacht && !ids.has(m.id)) meldingen[i] = { ...m, opgelostMs: nu };
    }
    // Een nieuwe versie, en een mijlpaal: ter informatie, één keer.
    let laatsteVersie = b.laatsteVersie;
    if (bron.versie && bron.versie.nummer !== laatsteVersie) {
      const v = bron.versie;
      if (laatsteVersie != null) {
        const waarden = { nummer: v.nummer, ...(v.eerste ? { eerste: v.eerste } : {}), ...(v.eersteEn ? { eersteEn: v.eersteEn } : {}) };
        meldingen.push({ ...maak('versie', waarden, { id: `versie:${v.nummer}`, soort: 'versie', aandacht: false }), sindsMs: nu, opgelostMs: nu });
      }
      laatsteVersie = bron.versie.nummer;
    }
    const mijlpalen = [...b.mijlpalen];
    for (const n of MIJLPALEN) {
      if (bron.winterdagen == null || bron.winterdagen < n || mijlpalen.includes(n)) continue;
      mijlpalen.push(n);
      meldingen.push({ ...maak('mijlpaal', { n }, { id: `mijlpaal:winter-${n}`, soort: 'mijlpaal', aandacht: false }), sindsMs: nu, opgelostMs: nu });
    }
    // Wiens comfort er geldt (besluit 147): wisselt het, dan één keer ter informatie.
    let laatsteComfort = b.laatsteComfort ?? null;
    const c = bron.comfort;
    if (c && c.id !== laatsteComfort) {
      if (laatsteComfort != null) {
        meldingen.push({ ...maak('comfort', { waarom: c.waarom, hoofd: c.hoofd, naam: c.naam, hoofdNaam: c.hoofdNaam }, { id: `comfort:${c.id}:${nu}`, soort: 'comfort', aandacht: false }), sindsMs: nu, opgelostMs: nu });
      }
      laatsteComfort = c.id;
    }
    // Wat lang geleden opgelost is, gaat weg; zo blijft het bestand klein.
    const bewaar = meldingen.filter((m) => m.opgelostMs == null || nu - m.opgelostMs < EERDER_MS);
    // SunArc Link wegtikken was tot 0.328.0 voorgoed; nu is het later, dus dat oude telt niet meer.
    const negeer = b.negeer.filter((id) => (ids.has(id) || bewaar.some((m) => m.id === id)) && !id.startsWith('koppeling:'));
    const later = Object.fromEntries(Object.entries(b.later ?? {}).filter(([id, tot]) => tot > nu && ids.has(id)));
    const nieuw: Bestand = { versie: 1, meldingen: bewaar, negeer, laatsteVersie, mijlpalen, laatsteComfort, bekend, vermist, ...(Object.keys(later).length ? { later } : {}) };
    if (JSON.stringify(nieuw) !== JSON.stringify(b)) {
      this.#bestand = nieuw;
      this.#vies = true;
    }
  }

  /**
   * Wat de pagina laat zien: wat aandacht vraagt (na de wachttijd), en Eerder;
   * in de taal van de app (besluit 185). `ruw`: nog in geen taal, met het
   * recept, voor de telefoon, die per bewoner de taal kiest (push.ts).
   */
  lijst(nu: number, lang: Lang | 'ruw' = 'nl'): { actief: Melding[]; eerder: Melding[] } {
    const b = this.#bestand;
    const wacht = (m: Melding) => m.soort === 'nieuw' && nu - m.sindsMs < NIEUW_NA_MS;
    // Wat de bewoner uitzette (besluit 346): niet in de bel, en daardoor ook niet op de telefoon. Zet hij het weer aan, dan staat wat nog speelt er meteen.
    const uit = new Set(this.#uit());
    const aan = (m: Melding) => m.vast === true || !uit.has(schakelVan(m.soort) ?? '');
    // Nieuw en weg gaan stil weg: een apparaat in een kamer gezet, of terug, hoeft niet onder Eerder.
    const actief = b.meldingen.filter((m) => m.opgelostMs == null && m.aandacht && !b.negeer.includes(m.id) && !((b.later?.[m.id] ?? 0) > nu) && !wacht(m) && aan(m)).sort((x, y) => y.sindsMs - x.sindsMs);
    const eerder = b.meldingen
      .filter((m) => m.opgelostMs != null && m.soort !== 'nieuw' && m.soort !== 'weg' && (m.klaar != null || !m.aandacht) && !b.negeer.includes(m.id) && aan(m))
      .sort((x, y) => (y.opgelostMs ?? 0) - (x.opgelostMs ?? 0))
      .slice(0, 10);
    if (lang === 'ruw') return { actief, eerder };
    return {
      actief: actief.map((m) => inTaal(m, lang)),
      eerder: eerder.map((m) => inTaal(m, lang)).map((m) => (m.klaar ? { ...m, titel: m.klaar.titel, tekst: `${m.klaar.tekst} ${WOORDEN[lang].om(klok(m.opgelostMs!, lang))}` } : m)),
    };
  }

  /**
   * Niet meer laten zien, zoals een nieuw apparaat dat er niet toe doet. Wat later mag (besluit 443), komt na een week
   * terug als het dan nog speelt.
   */
  negeer(id: unknown, nu = Date.now()): boolean {
    const m = typeof id === 'string' ? this.#bestand.meldingen.find((x) => x.id === id && x.opgelostMs == null) : undefined;
    if (typeof id !== 'string' || !m) return false;
    if (m.later) {
      this.#bestand = { ...this.#bestand, later: { ...this.#bestand.later, [id]: nu + LATER_MS } };
      this.#vies = true;
      return true;
    }
    if (!this.#bestand.negeer.includes(id)) {
      this.#bestand = { ...this.#bestand, negeer: [...this.#bestand.negeer, id] };
      this.#vies = true;
    }
    return true;
  }

  /**
   * Weghalen (besluit 136, aangevuld 15 oktober): wat nog speelt, laat de app
   * niet meer zien tot het voorbij is; wat al voorbij is, gaat uit de lijst.
   */
  verwijder(id: unknown, nu = Date.now()): boolean {
    if (typeof id !== 'string') return false;
    if (this.#bestand.meldingen.some((m) => m.id === id && m.opgelostMs == null)) return this.negeer(id, nu);
    const over = this.#bestand.meldingen.filter((m) => m.id !== id);
    if (over.length === this.#bestand.meldingen.length) return false;
    this.#bestand = { ...this.#bestand, meldingen: over };
    this.#vies = true;
    return true;
  }

  /**
   * Alles wissen (besluit 187): wat nog speelt, laat de app niet meer zien tot
   * het voorbij is, en wat al voorbij is gaat uit de lijst. Komt iets daarna
   * opnieuw, dan staat het er weer, zoals bij één melding weghalen.
   */
  verwijderAlles(nu = Date.now()): void {
    for (const m of this.#bestand.meldingen) if (m.later && m.opgelostMs == null) this.negeer(m.id, nu);
    const b = this.#bestand;
    const spelen = b.meldingen.filter((m) => m.opgelostMs == null);
    const negeer = [...new Set([...b.negeer, ...spelen.filter((m) => !m.later).map((m) => m.id)])];
    if (spelen.length === b.meldingen.length && negeer.length === b.negeer.length) return;
    this.#bestand = { ...b, meldingen: spelen, negeer };
    this.#vies = true;
  }

  /** Naar het bestand als er iets veranderde; eerst ernaast, dan omwisselen. */
  async bewaar(): Promise<void> {
    if (!this.#vies) return;
    this.#vies = false;
    const tmp = `${this.#path}.nieuw`;
    await bewaarVeilig(this.#path, `${JSON.stringify(this.#bestand)}\n`, tmp);
  }
}
