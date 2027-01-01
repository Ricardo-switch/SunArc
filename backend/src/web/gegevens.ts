/**
 * Back-up, herstel en opnieuw beginnen (besluit 151).
 *
 * **De back-up is klein, met opzet.** Wat de bewoner in de app instelde (de
 * indeling, de functies, bewoners, comfort, energie, de aansluiting, de
 * meldingen), wat het huis leerde (de zon per kwartier, de kleuren van
 * scènes) en de configuratie, als één JSON-bestand van een paar kilobyte. Het
 * logboek zit er niet in: dat groeit met ongeveer 60 MB per jaar, en als
 * add-on gaat het al mee in de back-up van Home Assistant zelf. Een back-up
 * die je kunt mailen of op een stick zet, is er een die je ook echt maakt.
 *
 * **Terugzetten is dan opnieuw starten.** De dienst leest zijn bestanden bij
 * het starten en bouwt daar de configuratie uit op (aansluiting, meten,
 * comfort, bewoners). Alles in het geheugen bijwerken zou die volgorde op een
 * tweede plek moeten nadoen. Daarom: de bestanden neerzetten, stoppen met
 * `OPNIEUW_STARTEN`, en de omgeving start hem weer: Docker met
 * `unless-stopped`, de add-on met de lus in `run.sh`.
 *
 * **Een configuratie overschrijft het nooit.** Staat er al een, dan is dat
 * die van dit huis; de back-up zet hem alleen neer als er geen is, zoals na
 * opnieuw beginnen in de add-on.
 *
 * **Opnieuw beginnen maakt eerst een back-up,** in `back-ups/` naast het
 * logboek. Wat er met elk bestand gebeurt, staat in één tabel: `BESTANDEN`.
 * Instellingen, wat het huis leerde en de stand van de dienst gaan weg; het
 * logboek blijft, tenzij de bewoner het ook laat wissen. Wat SunArc in het
 * huis veranderde (met de hand, de klimaatbrug, stekkers op zon) blijft, zodat
 * hij het nog terug kan geven, net als de back-ups, de sessies, de sleutel
 * voor de assistent en de scèneplaatjes van de bewoner. De configuratie alleen
 * als de app hem ook maakte (de onboarding staat aan); anders is het een
 * bestand van de beheerder.
 */

import { WEKWOORD_MAP } from './wekwoord-voorstappen.js';
import { mkdir, readdir, readFile, rm, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

import { RUNS_FILE } from '../adapters/runs.js';
import { STATE_FILE_NAME } from '../adapters/state-file.js';
import { CONNECTION_FILE } from './aansluiting.js';
import { ACCU_FILE } from './accu.js';
import { BEWONERS_FILE } from './bewoners.js';
import { TELLER_BESTAND } from './brein.js';
import { LOGBOEK_BESTAND, LOGBOEK_OUD } from './logboek.js';
import { COMFORT_FILE } from './comfort.js';
import { ENERGY_FILE } from './energy.js';
import { WEER_VOORSTEL_FILE } from './weer-voorstel.js';
import { FEEDBACK_FILE } from './feedback.js';
import { FUNCTIES_FILE } from './functies.js';
import { HAND_BESTAND } from './hand.js';
import { BUITEN_BESTAND } from './buitenklimaat.js';
import { LAYOUT_FILE } from './layout.js';
import { JEHUIS_FILE } from './jehuis-bewaard.js';
import { PLATTEGROND_MAP } from './plattegrond.js';
import { BRUG_BESTAND } from './klimaatbrug.js';
import { LAAD_BESTAND } from './laadhand.js';
import { MELDINGEN_FILE } from './meldingen.js';
import { naastPad } from './naast.js';
import { SENSOR_LOG_FILE } from './meten.js';
import { UREN_FILE } from './open-meteo.js';
import { PUSH_FILE } from './push.js';
import { CHECKPOINT_FILE } from './review-checkpoint.js';
import { AIRCOS_FILE } from './airco-leer.js';
import { SCENE_COLORS_FILE } from './scene-colors.js';
import { SCHAKELAARS_BESTAND } from './schakelaars.js';
import { SLUIP_FILE } from './sluipverbruik.js';
import { STROOMMETERS_FILE } from './stroommeters.js';
import { SOLAR_FILE } from './solar-learn.js';
import { STEKKER_BESTAND } from './stekkerhand.js';
import { STEKKERZON_BESTAND } from './stekkerzon.js';
import { HERINNERINGEN_BESTAND } from './tedoen.js';
import { REGELT_BESTAND } from './regelt.js';
import { THERMISCH_FILE } from './thermisch.js';
import { UITSTEL_FILE } from './uitstel.js';
import { VANGNET_BESTAND } from './vangnet.js';
import { VOORKEUREN_FILE } from './voorkeuren.js';
import { BUFFERS_FILE } from './warmtebuffers.js';
import { WEATHER_FILE } from './weather.js';
import { LOSSE_APP_FILE } from './losse-app.js';
import { ZONVERDELEN_FILE } from './zon-verdelen.js';

export const BACKUP_SOORT = 'smart-climate-back-up';
/** De map naast het logboek met de back-ups die de dienst zelf maakte. */
export const BACKUP_DIR = 'back-ups';
/** Zoveel back-ups bewaart de dienst zelf; de oudste gaat weg. */
export const BACKUPS_BEWAREN = 10;
/** De code waarmee de dienst stopt om opnieuw te starten; `run.sh` start hem dan weer. */
export const OPNIEUW_STARTEN = 75;
/** Zo groot mag een back-up zijn die terug moet. Een echte is een paar honderd kilobyte. */
export const MAX_BACKUP = 8 * 1024 * 1024;

/** Met de nieuwe velden ernaast (rapport 5.6, src/web/naast.ts): die horen bij hun bestand, ook in een back-up. */
const ERNAAST: Readonly<Record<string, string>> = { [LAYOUT_FILE]: naastPad(LAYOUT_FILE), [CONNECTION_FILE]: naastPad(CONNECTION_FILE) };

/**
 * Wat er met een bestand in de logmap gebeurt:
 *
 *  - `instelling`: wat de bewoner in de app instelde. In de back-up; weg bij opnieuw beginnen.
 *  - `geleerd`: wat het huis leerde en niet zomaar terugkomt. In de back-up; weg bij opnieuw beginnen.
 *  - `stand`: de stand van de dienst, die vanzelf weer opbouwt. Niet in de back-up; weg bij opnieuw beginnen.
 *  - `logboek`: wat er gebeurde. Niet in de back-up (te groot, en de add-on zit al in die van Home
 *    Assistant); bij opnieuw beginnen alleen weg als de bewoner dat ook kiest.
 *  - `blijft`: blijft altijd staan. Wat SunArc in het huis veranderde en nog terug moet kunnen geven,
 *    de toegang (sessies, sleutel), de back-ups zelf en de plaatjes van de bewoner.
 */
export type Soort = 'instelling' | 'geleerd' | 'stand' | 'logboek' | 'blijft';

/**
 * Elk bestand en elke map die de dienst naast het logboek maakt. Een nieuw
 * bestand hoort hier ook in: test/gegevens.test.ts zoekt ze in de code en
 * faalt als er een ontbreekt.
 */
export const BESTANDEN: Readonly<Record<string, Soort>> = {
  [LAYOUT_FILE]: 'instelling',
  [CONNECTION_FILE]: 'instelling',
  ...Object.fromEntries(Object.values(ERNAAST).map((n) => [n, 'instelling' as const])),
  [BEWONERS_FILE]: 'instelling',
  [COMFORT_FILE]: 'instelling',
  [ENERGY_FILE]: 'instelling',
  [FUNCTIES_FILE]: 'instelling',
  [WEER_VOORSTEL_FILE]: 'instelling',
  [MELDINGEN_FILE]: 'instelling',
  [VOORKEUREN_FILE]: 'instelling',
  [JEHUIS_FILE]: 'instelling',
  [ZONVERDELEN_FILE]: 'instelling',
  [BUFFERS_FILE]: 'instelling',
  [SCHAKELAARS_BESTAND]: 'instelling',
  [HERINNERINGEN_BESTAND]: 'instelling',
  [LOSSE_APP_FILE]: 'instelling',

  [SOLAR_FILE]: 'geleerd',
  [SCENE_COLORS_FILE]: 'geleerd',
  [THERMISCH_FILE]: 'geleerd',
  [STROOMMETERS_FILE]: 'geleerd',
  [AIRCOS_FILE]: 'geleerd',
  [ACCU_FILE]: 'geleerd',
  [SLUIP_FILE]: 'geleerd',

  // Welke kamers SunArc regelt (besluit 451): niet in de back-up, want een oude back-up mag niets aanzetten.
  [REGELT_BESTAND]: 'stand',
  [UITSTEL_FILE]: 'stand',
  [STATE_FILE_NAME]: 'stand',
  [WEATHER_FILE]: 'stand',
  [CHECKPOINT_FILE]: 'stand',
  [PUSH_FILE]: 'stand',
  [TELLER_BESTAND]: 'stand',
  // De plattegronden onder je tekening: plaatjes, vaak met je adres erop. Dus niet in de back-up, en wel weg bij opnieuw beginnen.
  [PLATTEGROND_MAP]: 'stand',

  [RUNS_FILE]: 'logboek',
  [SENSOR_LOG_FILE]: 'logboek',
  [UREN_FILE]: 'logboek',
  [FEEDBACK_FILE]: 'logboek',
  [VANGNET_BESTAND]: 'logboek',
  [LOGBOEK_BESTAND]: 'logboek',
  [LOGBOEK_OUD]: 'logboek',

  [BACKUP_DIR]: 'blijft',
  // De voorstappen van het wekwoord, opgehaald bij openWakeWord (besluit 398).
  [WEKWOORD_MAP]: 'blijft',
  'sessies.json': 'blijft',
  'sleutel-assistent.txt': 'blijft',
  'wand-melding.json': 'blijft',
  [HAND_BESTAND]: 'blijft',
  [BUITEN_BESTAND]: 'blijft',
  [BRUG_BESTAND]: 'blijft',
  [STEKKER_BESTAND]: 'blijft',
  [LAAD_BESTAND]: 'blijft',
  [STEKKERZON_BESTAND]: 'blijft',
};
/** De besluiten en standen per dag: ook logboek. */
const DAGBESTAND = /^(?:decisions|history)-\d{4}-\d{2}-\d{2}\.ndjson(?:\.gz)?$/;

/** De soort van een bestand in de logmap; null voor wat de dienst niet maakte (zoals een kopie van de beheerder). */
export function soortVan(naam: string): Soort | null {
  return Object.hasOwn(BESTANDEN, naam) ? BESTANDEN[naam]! : DAGBESTAND.test(naam) ? 'logboek' : null;
}

const vanSoort = (...s: Soort[]): string[] => Object.keys(BESTANDEN).filter((n) => s.includes(BESTANDEN[n]!));
/** Wat de bewoner in de app instelde. */
export const INSTELLINGEN: readonly string[] = vanSoort('instelling');
/** Wat het huis leerde en niet zomaar terugkomt. */
export const GELEERD: readonly string[] = vanSoort('geleerd');
const IN_BACKUP = new Set([...INSTELLINGEN, ...GELEERD]);

export interface Backup {
  readonly soort: typeof BACKUP_SOORT;
  readonly versie: 1;
  /** De versie van SunArc die hem maakte. */
  readonly app: string;
  readonly gemaakt: string;
  /** De configuratie van het huis, met de bestandsnaam; null als er geen was. */
  readonly configuratie: { readonly naam: string; readonly inhoud: unknown } | null;
  /** Per bestand in de logmap de inhoud, als JSON. */
  readonly bestanden: Readonly<Record<string, unknown>>;
}

async function leesJson(pad: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(pad, 'utf-8')) as unknown;
  } catch {
    return undefined;
  }
}

/** De back-up van nu. Een bestand dat er niet is of niet te lezen is, ontbreekt gewoon. */
export async function maakBackup(logDir: string, configPad: string | null, app: string, now: Date = new Date()): Promise<Backup> {
  const bestanden: Record<string, unknown> = {};
  for (const naam of [...INSTELLINGEN, ...GELEERD]) {
    const inhoud = await leesJson(join(logDir, naam));
    if (inhoud !== undefined) bestanden[naam] = inhoud;
  }
  const config = configPad ? await leesJson(configPad) : undefined;
  return {
    soort: BACKUP_SOORT,
    versie: 1,
    app,
    gemaakt: now.toISOString(),
    configuratie: config !== undefined && configPad ? { naam: basename(configPad), inhoud: config } : null,
    bestanden,
  };
}

/** De bestandsnaam voor een download of in `back-ups/`. */
export function backupNaam(now: Date = new Date()): string {
  return `smart-climate-back-up-${now.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
}

/**
 * Is dit een back-up die terug kan? Alleen bekende bestanden, en een
 * configuratie alleen als `controleer` hem goedkeurt. Een onbekend bestand
 * maakt hem niet ongeldig: een nieuwere versie kan er meer in zetten.
 */
export function leesBackup(body: unknown, controleer?: (config: unknown) => string | null): { ok: true; backup: Backup; overgeslagen: string[] } | { ok: false; reden: string } {
  if (typeof body !== 'object' || body == null) return { ok: false, reden: 'dit is geen back-up van SunArc' };
  const x = body as Record<string, unknown>;
  if (x['soort'] !== BACKUP_SOORT) return { ok: false, reden: 'dit is geen back-up van SunArc' };
  if (x['versie'] !== 1) return { ok: false, reden: 'deze back-up komt van een nieuwere versie; werk SunArc eerst bij' };
  const ruw = x['bestanden'];
  if (typeof ruw !== 'object' || ruw == null || Array.isArray(ruw)) return { ok: false, reden: 'er staan geen instellingen in deze back-up' };
  const bestanden: Record<string, unknown> = {};
  const overgeslagen: string[] = [];
  for (const [naam, inhoud] of Object.entries(ruw as Record<string, unknown>)) {
    if (IN_BACKUP.has(naam) && inhoud !== undefined) bestanden[naam] = inhoud;
    else overgeslagen.push(naam);
  }
  let configuratie: Backup['configuratie'] = null;
  const c = x['configuratie'];
  if (c != null) {
    const naam = typeof (c as Record<string, unknown>)['naam'] === 'string' ? basename(String((c as Record<string, unknown>)['naam'])) : '';
    const inhoud = (c as Record<string, unknown>)['inhoud'];
    if (!/^[\w.-]+\.json$/.test(naam) || inhoud == null) return { ok: false, reden: 'de configuratie in deze back-up is niet te lezen' };
    const fout = controleer?.(inhoud) ?? null;
    if (fout) return { ok: false, reden: `de configuratie in deze back-up klopt niet: ${fout}` };
    configuratie = { naam, inhoud };
  }
  return {
    ok: true,
    backup: { soort: BACKUP_SOORT, versie: 1, app: String(x['app'] ?? 'onbekend'), gemaakt: String(x['gemaakt'] ?? ''), configuratie, bestanden },
    overgeslagen,
  };
}

/** Eerst een tijdelijk bestand, dan een rename: halverwege stoppen laat nooit een half bestand achter. */
async function zetNeer(pad: string, inhoud: unknown): Promise<void> {
  const tmp = `${pad}.nieuw`;
  await bewaarVeilig(pad, `${JSON.stringify(inhoud, null, 2)}\n`, tmp);
}

/** Bewaart een back-up in `back-ups/`, en ruimt op tot de laatste tien. Geeft de naam terug. */
export async function bewaarBackup(logDir: string, backup: Backup, now: Date = new Date()): Promise<string> {
  const map = join(logDir, BACKUP_DIR);
  await mkdir(map, { recursive: true });
  const naam = backupNaam(now);
  await zetNeer(join(map, naam), backup);
  const alle = (await readdir(map)).filter((n) => n.startsWith('smart-climate-back-up-') && n.endsWith('.json')).sort();
  for (const oud of alle.slice(0, Math.max(0, alle.length - BACKUPS_BEWAREN))) await unlink(join(map, oud)).catch(() => {});
  return naam;
}

/** De back-ups die de dienst zelf maakte, de nieuwste eerst. */
export async function bewaardeBackups(logDir: string): Promise<string[]> {
  try {
    return (await readdir(join(logDir, BACKUP_DIR))).filter((n) => n.startsWith('smart-climate-back-up-') && n.endsWith('.json')).sort().reverse();
  } catch {
    return [];
  }
}

/**
 * Zet een back-up terug. Wat er in de back-up staat, vervangt wat er is; wat
 * er niet in staat, blijft. De configuratie alleen als er nog geen is.
 */
export async function zetTerug(
  logDir: string,
  backup: Backup,
  plek: {
    readonly configPad: string | null;
    readonly sitesDir: string;
    /**
     * Een configuratie die de app zelf maakte (de add-on, met de onboarding),
     * vervangen door die uit de back-up. Anders bleef de
     * ontdekte configuratie staan, zonder bijvoorbeeld de panelen, terwijl de
     * back-up ze wel had. Een configuratie van de beheerder (de NAS) blijft.
     */
    readonly vervang?: boolean;
  },
): Promise<{ readonly bestanden: string[]; readonly configuratie: 'neergezet' | 'vervangen' | 'bleef' | 'geen' }> {
  const bestanden: string[] = [];
  for (const [naam, inhoud] of Object.entries(backup.bestanden)) {
    if (!IN_BACKUP.has(naam)) continue;
    await zetNeer(join(logDir, naam), inhoud);
    bestanden.push(naam);
    // Een oudere back-up zonder het bestand ernaast: dan ook het bestand ernaast van nu weg, anders vult dat de back-up aan.
    const naast = ERNAAST[naam];
    if (naast && !(naast in backup.bestanden)) await rm(join(logDir, naast), { force: true });
  }
  let configuratie: 'neergezet' | 'vervangen' | 'bleef' | 'geen' = 'geen';
  if (backup.configuratie) {
    if (plek.configPad != null && !plek.vervang) configuratie = 'bleef';
    else {
      // Eerst de oude weg: twee configuraties naast elkaar laat de lader niet toe.
      if (plek.configPad != null) await rm(plek.configPad, { force: true });
      await mkdir(plek.sitesDir, { recursive: true });
      await zetNeer(join(plek.sitesDir, basename(backup.configuratie.naam)), backup.configuratie.inhoud);
      configuratie = plek.configPad != null ? 'vervangen' : 'neergezet';
    }
  }
  return { bestanden, configuratie };
}

/**
 * Opnieuw beginnen: haalt instellingen, wat het huis leerde en de stand van
 * de dienst weg (zie `BESTANDEN`); het logboek alleen met `logboeken`. Wat
 * blijft, en wat de dienst niet maakte, blijft staan. De configuratie alleen
 * met `configWeg`. Geeft terug wat er weg is.
 */
export async function beginOpnieuw(logDir: string, opties: { readonly configPad: string | null; readonly configWeg: boolean; readonly logboeken?: boolean }): Promise<string[]> {
  const weg: string[] = [];
  const namen = await readdir(logDir).catch(() => [] as string[]);
  for (const naam of namen) {
    const soort = soortVan(naam);
    if (soort == null || soort === 'blijft' || (soort === 'logboek' && !opties.logboeken)) continue;
    await rm(join(logDir, naam), { force: true, recursive: true });
    weg.push(naam);
  }
  if (opties.configWeg && opties.configPad) {
    await rm(opties.configPad, { force: true });
    weg.push(basename(opties.configPad));
  }
  return weg.sort();
}
