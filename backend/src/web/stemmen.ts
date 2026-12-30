/**
 * De stem kiezen (besluit 212): uit de stemmen die Home Assistant heeft, een
 * korte lijst om uit te kiezen, per vrouw of man, met een paar woorden over
 * hoe hij klinkt. Google Chirp 3 HD klinkt het menselijkst (de tekst van het
 * antwoord gaat naar Google, je stem niet); Piper draait in huis. "Dit
 * apparaat" is de stem van de tablet of telefoon zelf en werkt altijd.
 *
 * Niet elke stem: van Google de twaalf die het best Nederlands klinken, van
 * Piper alleen de stemmen die niet brabbelen (niet mls, besluit 150).
 *
 * Google heeft twee wegen (besluit 444): Google Cloud (Chirp, "nl-NL-Chirp3-HD-Kore")
 * en Gemini ("kore", met één sleutel van Google AI). Een andere dienst, zoals
 * Home Assistant Cloud of OpenAI, staat er met zijn eigen stemmen bij.
 */

import type { Lang } from './assistant.js';

export type Geslacht = 'vrouw' | 'man';
export type StemSoort = 'hd' | 'gemini' | 'huis' | 'anders' | 'apparaat';

export interface StemOptie {
  /** `engine|voice`, of `apparaat`. */
  readonly id: string;
  readonly naam: string;
  readonly geslacht: Geslacht | null;
  readonly soort: StemSoort;
  /** Hoe hij klinkt, in een paar woorden. */
  readonly kenmerk: { readonly nl: string; readonly en: string };
}

export const APPARAAT = 'apparaat';

/** Google Chirp 3 HD: geslacht en hoe hij klinkt (naar de beschrijving van Google). */
const CHIRP: Readonly<Record<string, readonly [Geslacht, string, string]>> = {
  Kore: ['vrouw', 'stevig, rustig', 'firm, calm'],
  Aoede: ['vrouw', 'luchtig', 'breezy'],
  Leda: ['vrouw', 'jong, zacht', 'youthful'],
  Zephyr: ['vrouw', 'helder', 'bright'],
  Sulafat: ['vrouw', 'warm', 'warm'],
  Achernar: ['vrouw', 'zacht', 'soft'],
  Charon: ['man', 'rustig, duidelijk', 'calm, clear'],
  Puck: ['man', 'vrolijk', 'upbeat'],
  Orus: ['man', 'stevig', 'firm'],
  Fenrir: ['man', 'levendig', 'lively'],
  Iapetus: ['man', 'helder', 'clear'],
  Umbriel: ['man', 'ontspannen', 'easy-going'],
};

/** Piper in het Nederlands, zonder de mls-stemmen die brabbelen. */
const PIPER: Readonly<Record<string, readonly [Geslacht, string, string, string]>> = {
  'nl_BE-nathalie-medium': ['vrouw', 'Nathalie', 'Vlaams', 'Flemish'],
  'nl_NL-pim-medium': ['man', 'Pim', 'Nederlands', 'Dutch'],
  'nl_NL-ronnie-medium': ['man', 'Ronnie', 'Nederlands', 'Dutch'],
  'nl_BE-rdh-medium': ['man', 'Rdh', 'Vlaams', 'Flemish'],
};

/** Stemmen met meer sprekers door elkaar: die klinken elke keer anders. */
const MEER_SPREKERS = /mls|libritts|vctk|arctic|semaine|aru/;

/** Een stem zoals Home Assistant hem geeft; alleen het id mag ook. */
export type StemIn = string | { readonly voice_id: string; readonly name: string };

/** Een spraakentiteit zonder eigen stemmen: dan praat hij zoals hij wil. */
export const VANZELF = '-';
/** Zoveel stemmen van een andere dienst passen er op de wand. */
const ANDERS_MAX = 12;

/** Hoe een dienst heet, uit zijn entiteit: "tts.home_assistant_cloud" is Home Assistant Cloud. */
const DIENSTEN: readonly (readonly [RegExp, string])[] = [
  [/home_assistant_cloud/, 'Home Assistant Cloud'],
  [/openai/, 'OpenAI'],
  [/elevenlabs/, 'ElevenLabs'],
  [/google_translate/, 'Google Translate'],
  [/azure|microsoft/, 'Azure'],
  [/amazon|polly/, 'Amazon Polly'],
];
export function dienstNaam(engine: string): string {
  const bekend = DIENSTEN.find(([re]) => re.test(engine))?.[1];
  const los = engine.replace(/^tts\./, '').replace(/_/g, ' ');
  return bekend ?? los.charAt(0).toUpperCase() + los.slice(1);
}

type Engine = 'hd' | 'gemini' | 'huis' | 'anders';
/** Welke dienst het is, uit de stemmen die hij heeft: een entiteit kan een andere naam hebben. */
function soortVan(engine: string, ids: readonly string[]): Engine {
  if (ids.some((v) => v.includes('-Chirp3-HD-'))) return 'hd';
  if (['kore', 'zephyr', 'puck'].every((v) => ids.includes(v))) return 'gemini';
  if (/piper/.test(engine) || ids.some((v) => /^[a-z]{2}_[A-Z]{2}-.+-(x_low|low|medium|high)$/.test(v))) return 'huis';
  return 'anders';
}

/**
 * De stemmen om uit te kiezen, uit wat Home Assistant per spraakentiteit
 * heeft. Google eerst (in de volgorde hierboven), dan Piper, dan een andere
 * dienst, dan dit apparaat. Heeft Google Cloud een stem al, dan staat die van
 * Gemini er niet nog eens bij, behalve als hij gekozen is.
 */
export function stemOpties(beschikbaar: ReadonlyMap<string, readonly StemIn[]>, lang: Lang = 'nl', gekozen: string | null = null): StemOptie[] {
  const uit: Record<Engine, StemOptie[]> = { hd: [], gemini: [], huis: [], anders: [] };
  const streken = lang === 'en' ? ['en-GB', 'en-US'] : ['nl-NL', 'nl-BE'];
  for (const [engine, lijst] of beschikbaar) {
    const stemmen = lijst.map((v) => (typeof v === 'string' ? { voice_id: v, name: v } : v)).filter((v) => stemUit(`${engine}|${v.voice_id}`) != null);
    const ids = stemmen.map((v) => v.voice_id);
    const soort = soortVan(engine, ids);
    const erbij = (voice: string, naam: string, geslacht: Geslacht | null, nl: string, en: string) => uit[soort].push({ id: `${engine}|${voice}`, naam, geslacht, soort, kenmerk: { nl, en } });
    if (soort === 'hd' || soort === 'gemini') {
      for (const [naam, [geslacht, nl, en]] of Object.entries(CHIRP)) {
        const voice = soort === 'gemini' ? ids.find((v) => v === naam.toLowerCase()) : streken.map((x) => `${x}-Chirp3-HD-${naam}`).find((v) => ids.includes(v));
        if (voice) erbij(voice, naam, geslacht, nl, en);
      }
    } else if (soort === 'huis') {
      for (const [voice, [geslacht, naam, nl, en]] of Object.entries(PIPER)) if (ids.includes(voice)) erbij(voice, naam, geslacht, nl, en);
      // Een taal of stem die hier niet beschreven is: met de naam die Piper hem geeft.
      if (!uit.huis.some((o) => o.id.startsWith(`${engine}|`))) {
        for (const v of ids.filter((x) => !MEER_SPREKERS.test(x)).slice(0, ANDERS_MAX)) {
          const naam = v.split('-')[1] ?? v;
          const streek = STREEK[v.slice(0, 5).replace('_', '-')];
          erbij(v, naam.charAt(0).toUpperCase() + naam.slice(1).replace(/_/g, ' '), null, streek?.[0] ?? 'Piper', streek?.[1] ?? 'Piper');
        }
      }
    } else {
      const dienst = dienstNaam(engine);
      if (!stemmen.length) erbij(VANZELF, dienst, null, 'zijn eigen stem', 'its own voice');
      for (const v of stemmen.slice(0, ANDERS_MAX)) erbij(v.voice_id, v.name.charAt(0).toUpperCase() + v.name.slice(1), null, dienst, dienst);
    }
  }
  const gemini = uit.gemini.filter((o) => o.id === gekozen || !uit.hd.some((h) => h.naam === o.naam));
  return [...uit.hd, ...gemini, ...uit.huis, ...uit.anders, { id: APPARAAT, naam: 'Dit apparaat', geslacht: null, soort: 'apparaat', kenmerk: { nl: 'werkt overal', en: 'works everywhere' } }];
}

const STREEK: Readonly<Record<string, readonly [string, string]>> = {
  'nl-NL': ['Nederlands', 'Dutch'],
  'nl-BE': ['Vlaams', 'Flemish'],
  'en-GB': ['Brits', 'British'],
  'en-US': ['Amerikaans', 'American'],
};

/** De stem die vanzelf spreekt: een die niet brabbelt, als die er is. */
export function goedeStem(ids: readonly string[]): string | null {
  return ids.find((v) => v in PIPER) ?? ids.find((v) => !MEER_SPREKERS.test(v)) ?? ids[0] ?? null;
}

/** Een keuze uit elkaar: spraakentiteit en stem, of null als het geen stem van Home Assistant is. */
export function stemUit(id: string | null | undefined): { readonly engine: string; readonly voice: string } | null {
  const m = /^(tts\.[a-z0-9_]+)\|([A-Za-z0-9_-]{1,80})$/.exec(id ?? '');
  return m ? { engine: m[1]!, voice: m[2]! } : null;
}

/** Of een keuze er zo uit kan zien, voor het bewaren bij Functies. */
export function geldigeStemKeuze(id: unknown): boolean {
  return id === null || id === APPARAAT || (typeof id === 'string' && stemUit(id) != null);
}

/** De taal van een stem uit zijn naam: "nl-NL-Chirp3-HD-Kore" is nl-NL, "nl_BE-nathalie-medium" nl_BE; "kore" zegt het niet. */
export function taalVanStem(voice: string): string | null {
  return /^(nl[-_](NL|BE)|en[-_](GB|US))/i.exec(voice)?.[1] ?? null;
}

/** Wat een stem als voorbeeld zegt. */
export const VOORBEELD = {
  nl: 'Hallo, ik ben je huis. Het is 20,5° in de woonkamer; zal ik hem tot 22:00 op 21° zetten?',
  en: 'Hello, I am your house. It is 20.5° in the living room; shall I set it to 21° until 22:00?',
} as const;
