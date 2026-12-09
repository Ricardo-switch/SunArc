/**
 * Het logboek om te delen: de laatste waarschuwingen en
 * fouten van de dienst, zelf bijgehouden. Zo werkt het ook op de NAS en
 * zonder add-on, en hoeft een tester niet in Home Assistant te zoeken.
 *
 * Wat erin staat, gaat alleen mee als de melder het zelf meestuurt, na het te
 * hebben gezien. Namen van entiteiten blijven staan (anders is een fout niet
 * te vinden); IP-adressen, tokens, wachtwoorden en e-mail gaan er altijd uit.
 *
 * Ook als bestand (0.290.8): `logboek.txt` in de eigen map, alles wat de dienst
 * zegt (ook gewone regels), even schoon gemaakt. Zo is het logboek van de
 * add-on te lezen zonder Docker. Hooguit 1 MB, met één oud bestand ernaast.
 */

import { appendFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';

export interface LogRegel {
  readonly ms: number;
  readonly niveau: 'waarschuwing' | 'fout';
  readonly tekst: string;
}

const MAX = 100;
const MAX_TEKST = 600;
const regels: LogRegel[] = [];
let aan = false;

/** Haalt weg wat nooit in een melding hoort: adressen, sleutels en e-mail. */
export function schoon(tekst: string): string {
  return (
    tekst
      // Sleutels: een Bearer-token, een JWT, of een lange reeks letters en cijfers.
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [weg]')
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[sleutel]')
      .replace(/\b(token|access_token|password|wachtwoord|secret|api_key|apikey)(["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, '$1$2[weg]')
      .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[sleutel]')
      // Een gebruiker en wachtwoord in een adres.
      .replace(/(\w+:\/\/)[^\s/@:]+:[^\s/@]+@/g, '$1[weg]@')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[e-mail]')
      // IP-adressen, vier getallen of IPv6 met dubbele punten.
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
      .replace(/\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi, '[ip]')
  );
}

/** Een regel bijhouden; de oudste valt eraf boven de honderd. */
export function bewaarRegel(niveau: LogRegel['niveau'], delen: readonly unknown[], ms = Date.now()): void {
  const tekst = delen
    .map((d) => (d instanceof Error ? `${d.message}${d.stack ? `\n${d.stack.split('\n').slice(1, 4).join('\n')}` : ''}` : typeof d === 'string' ? d : safeJson(d)))
    .join(' ')
    .trim();
  if (!tekst) return;
  regels.push({ ms, niveau, tekst: schoon(tekst).slice(0, MAX_TEKST) });
  if (regels.length > MAX) regels.splice(0, regels.length - MAX);
}

function safeJson(d: unknown): string {
  try {
    return JSON.stringify(d) ?? String(d);
  } catch {
    return String(d);
  }
}

/* ------------------------------------------------------- het bestand */

export const LOGBOEK_BESTAND = 'logboek.txt';
export const LOGBOEK_OUD = 'logboek.oud.txt';
const MAX_BYTES = 1024 * 1024;
/** Zoveel regels van vóór de map bekend is (de start), om daarna weg te schrijven. */
const MAX_VROEG = 300;

let bestand: string | null = null;
let oud: string | null = null;
let wacht: string[] = [];
let bytes = 0;
let schrijven: Promise<void> = Promise.resolve();

/** Eén regel voor het bestand: tijd (UTC), soort, en de tekst, schoon gemaakt. */
export function bestandsregel(soort: 'info' | LogRegel['niveau'], delen: readonly unknown[], ms = Date.now()): string | null {
  const tekst = delen
    .map((d) => (d instanceof Error ? d.message : typeof d === 'string' ? d : safeJson(d)))
    .join(' ')
    .trimEnd();
  if (!tekst.trim()) return null;
  const kort = soort === 'waarschuwing' ? 'let op' : soort;
  return `${new Date(ms).toISOString().slice(0, 19).replace('T', ' ')} ${kort.padEnd(6)} ${schoon(tekst).slice(0, 2000)}\n`;
}

function naarBestand(regel: string | null): void {
  if (regel == null) return;
  if (bestand == null || oud == null) {
    if (wacht.length < MAX_VROEG) wacht.push(regel);
    return;
  }
  const pad = bestand;
  const weg = oud;
  schrijven = schrijven
    .then(async () => {
      if (bytes > grens) {
        bytes = 0;
        await rename(pad, weg);
      }
    })
    .catch(() => undefined)
    .then(async () => {
      await appendFile(pad, regel);
      bytes += Buffer.byteLength(regel);
    })
    // Een vol of afgeschermd bestand mag de dienst nooit stilleggen.
    .catch(() => undefined);
}

/** Vanaf nu ook naar `logboek.txt` in deze map; wat er bij de start al was, eerst. */
export async function logboekNaarMap(map: string, maxBytes = MAX_BYTES): Promise<void> {
  bestand = join(map, LOGBOEK_BESTAND);
  oud = join(map, LOGBOEK_OUD);
  grens = maxBytes;
  bytes = await stat(bestand).then(
    (s) => s.size,
    () => 0,
  );
  const vroeg = wacht;
  wacht = [];
  for (const r of vroeg) naarBestand(r);
  await schrijven;
}
let grens = MAX_BYTES;

/** Een regel zoals console.log hem zou geven, voor de tests zonder de console te vervangen. */
export function schrijfRegel(soort: 'info' | LogRegel['niveau'], delen: readonly unknown[], ms = Date.now()): void {
  naarBestand(bestandsregel(soort, delen, ms));
}

/** Voor de tests: wachten tot alles geschreven is, en daarna weer zonder bestand. */
export async function logboekKlaar(los = false): Promise<void> {
  await schrijven;
  if (los) {
    bestand = null;
    oud = null;
    wacht = [];
    grens = MAX_BYTES;
  }
}

/**
 * Vangt console.log, info, warn en error op, naast wat ze al deden: de regel
 * gaat nog steeds naar het logboek van de add-on. Waarschuwingen en fouten
 * komen ook in de lijst om te delen; gewone regels alleen in het bestand.
 */
export function installeerLogboek(): void {
  if (aan) return;
  aan = true;
  const log = console.log.bind(console);
  const info = console.info.bind(console);
  const warn = console.warn.bind(console);
  const error = console.error.bind(console);
  console.log = (...delen: unknown[]) => {
    schrijfRegel('info', delen);
    log(...delen);
  };
  console.info = (...delen: unknown[]) => {
    schrijfRegel('info', delen);
    info(...delen);
  };
  console.warn = (...delen: unknown[]) => {
    bewaarRegel('waarschuwing', delen);
    schrijfRegel('waarschuwing', delen);
    warn(...delen);
  };
  console.error = (...delen: unknown[]) => {
    bewaarRegel('fout', delen);
    schrijfRegel('fout', delen);
    error(...delen);
  };
}

/** De regels, de nieuwste onderaan. */
export function logboek(): readonly LogRegel[] {
  return [...regels];
}

/** Voor de tests: leeg beginnen. */
export function leegLogboek(): void {
  regels.length = 0;
}
