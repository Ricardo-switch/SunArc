/**
 * Het logboek van de add-on in gewone woorden (besluit 389). De handleiding stuurt mensen ernaartoe als iets niet
 * werkt, dus daar hoort te staan wat er speelt, niet de vaktaal van de code.
 *
 * - De kop bij het starten: wat SunArc doet en waarmee. In de taal van Home Assistant (`HEMS_TAAL`, gezet door
 *   run.sh), en zonder die taal in het Nederlands.
 * - De waarschuwingen over de configuratie gaan over wat er nu geldt, met alles uit de app erover. In de add-on
 *   vallen weg wat de app regelt of wat de dienst zelf bijhoudt: daar hoeft niemand iets mee.
 */
import type { ConfigProblem } from '../config/schema.js';
import type { Problemen } from '../config/load.js';
import { logTaal, perTaal } from '../taal/index.js';

export { logTaal };
import type { Lang } from '../web/assistant-types.js';

/**
 * Of een waarschuwing over de configuratie in de add-on iets zegt. Niet: de modus en de wachttijden (de dienst houdt
 * ze zelf bij, er hoeft niets bij in Home Assistant), het comfort per kamer (dat komt uit de app, besluit 130) en de
 * zonnesensor (die kies je bij Energie in de app).
 */
export function geldtInDeAddOn(p: ConfigProblem): boolean {
  if (p.path === 'mode' || p.path === 'timers' || p.path === 'solarProduction') return false;
  return !/(^|\.)setpoints$/.test(p.path);
}

/** De regels onder Let op en Ter info, of niets als er niets te melden is. */
export function configRegels(problemen: Problemen, addon: boolean, lang: Lang = logTaal()): string[] {
  const w = perTaal('logboek')[lang];
  const kies = (lijst: readonly ConfigProblem[]) => (addon ? lijst.filter(geldtInDeAddOn) : lijst);
  const regel = (p: ConfigProblem) => `  ${p.path === '' ? '' : `${p.path}: `}${p.message}`;
  const uit: string[] = [];
  const waarschuwingen = kies(problemen.warnings);
  const mededelingen = kies(problemen.notices);
  if (waarschuwingen.length) uit.push(`  ${w.letOp}`, ...waarschuwingen.map(regel), STREEP);
  if (mededelingen.length) uit.push(`  ${w.terInfo}`, ...mededelingen.map(regel), STREEP);
  return uit;
}

export const STREEP = '─'.repeat(64);

export interface KopGegevens {
  readonly versie: string;
  readonly url: string;
  readonly addon: boolean;
  /** Het bestand met de configuratie, of null in een verse installatie. */
  readonly configuratie: string | null;
  readonly huis: { readonly id: string; readonly zones: number; readonly apparaten: number } | null;
  /** Het bestand met de instellingen, of null als ze uit de add-on of de omgeving komen. */
  readonly instellingen: string | null;
  readonly hartslagS: number;
  readonly minIntervalS: number;
  readonly bewakingMin: number;
  readonly logDir: string;
  readonly bedienen: 'alles' | 'licht' | 'niets';
  readonly poort: number | null;
  readonly inrichten: boolean;
}

/** De kop bij het starten. */
export function kopRegels(k: KopGegevens, lang: Lang = logTaal()): string[] {
  const w = perTaal('logboek')[lang];
  const rij = (label: string, waarde: string) => `  ${label.padEnd(16)} ${waarde}`;
  return [
    STREEP,
    `  ${w.kop(k.versie)}`,
    STREEP,
    rij(w.ha, k.addon ? `${k.url}, ${w.viaSupervisor}` : k.url),
    rij(w.configuratie, k.configuratie ?? w.nogGeen),
    ...(k.huis ? [rij(w.huis, w.huisZin(k.huis.id, k.huis.zones, k.huis.apparaten))] : []),
    rij(w.instellingen, k.instellingen ?? (k.addon ? w.uitAddOn : w.uitOmgeving)),
    rij(w.kijken, w.kijkenZin(k.hartslagS, k.minIntervalS)),
    rij(w.bewaking, k.bewakingMin > 0 ? w.bewakingZin(k.bewakingMin) : w.uit),
    ...(k.logDir !== '' ? [rij(w.logboek, w.logboekZin(k.logDir))] : []),
    rij(w.bedienen, k.bedienen === 'alles' ? w.bedienenAlles : k.bedienen === 'licht' ? w.bedienenLicht : w.bedienenNiets),
    rij(w.app, k.poort == null ? w.appUit : w.appZin(k.poort, k.inrichten)),
    STREEP,
  ];
}
