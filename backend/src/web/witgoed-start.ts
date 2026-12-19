/*
 * Hoe een wasmachine, droger of vaatwasser start, per koppeling (besluit 415).
 * Elke koppeling in Home Assistant doet het anders:
 *
 *  - een knop Start (Miele, LocalThings): sleutel `start`;
 *  - een knop Start/pauze (Home Connect Alt): sleutel `start_program`, en zijn
 *    vaste naam eindigt op `start_pause`. Draait hij al, dan zou een druk hem
 *    pauzeren: daarom start SunArc nooit een programma dat loopt;
 *  - het gekozen programma op actief zetten (Home Connect): de keuzelijst met
 *    sleutel `active_program` krijgt wat er bij `selected_program` staat;
 *  - de bedrijfsstand op `run` (SmartThings): keuzelijst `operating_state`;
 *  - de werking op `start` (LG ThinQ): keuzelijst `operation_mode`.
 *
 * SunArc kiest op de vaste sleutel van de koppeling, in elke taal gelijk, ook
 * als de bewoner een knop hernoemt. Pas als geen sleutel past, een knop met
 * "start" in zijn naam, maar nooit een met stop, pauze, diagnose of zelftest:
 * bij Samsung staat naast Starten ook Diagnose starten. Alleen op hetzelfde
 * apparaat als de melder voor op afstand starten. Zuiver: hier wordt niets
 * bediend.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaRegistryEntity } from '../adapters/homeassistant/discovery.js';

/** Hoe SunArc hem start, voor de uitleg in het blad. */
export type StartManier = 'knop' | 'startpauze' | 'actief' | 'draaien' | 'werking';

export interface StartActie {
  readonly manier: StartManier;
  /** De knop (`button.`) of de keuzelijst (`select.`). */
  readonly entiteit: string;
  /** Bij een keuzelijst de stand die start; bij een knop null. */
  readonly optie: string | null;
}

export interface StartVan {
  /** De koppeling in Home Assistant, zoals `home_connect` of `localthings`. */
  readonly koppeling: string | null;
  readonly actie: StartActie | null;
  /**
   * Wat er mist, als er geen actie is: de startknop staat uit in Home
   * Assistant (Miele zet hem standaard uit), of er is nog geen programma
   * gekozen (Home Connect start het gekozen programma).
   */
  readonly mist: 'knop_uit' | 'kies_programma' | null;
}

const START_KNOP = new Set(['start', 'start_program']);
/** Nooit deze knoppen, ook al staat er "start" in: diagnose starten, zelftest, pauze. */
const GEEN_START = /stop|paus|pauz|resume|vervolg|diagn|self_?check|zelftest|check|cancel|annuleer|drain|reset|door|deur/i;

const opties = (s: HaEntityState | undefined): readonly string[] => {
  const o = s?.attributes['options'];
  return Array.isArray(o) ? o.filter((x): x is string => typeof x === 'string') : [];
};
const leeg = (s: string | undefined) => s == null || s === '' || s === 'unknown' || s === 'unavailable';

export function startVan(remoteStart: string, entities: readonly HaRegistryEntity[], state: (id: string) => HaEntityState | undefined): StartVan {
  const melder = entities.find((e) => e.entity_id === remoteStart);
  const koppeling = melder?.platform ?? null;
  const apparaat = melder?.device_id;
  if (!apparaat) return { koppeling, actie: null, mist: null };
  const hier = entities.filter((e) => e.device_id === apparaat);
  const knoppen = hier.filter((e) => e.entity_id.startsWith('button.'));
  const keuze = (sleutel: string) => hier.find((e) => e.entity_id.startsWith('select.') && e.translation_key === sleutel && !e.disabled_by);
  let mist: StartVan['mist'] = null;

  // 1. Een knop met de sleutel van starten.
  const knop = knoppen.find((e) => START_KNOP.has(e.translation_key ?? ''));
  if (knop && !knop.disabled_by) {
    const startpauze = /start_?pause/i.test(`${knop.unique_id ?? ''} ${knop.entity_id}`);
    return { koppeling, actie: { manier: startpauze ? 'startpauze' : 'knop', entiteit: knop.entity_id, optie: null }, mist: null };
  }
  if (knop) mist = 'knop_uit';

  // 2. Home Connect: het gekozen programma op actief zetten.
  const actief = keuze('active_program');
  if (actief) {
    const gekozen = keuze('selected_program');
    const programma = gekozen ? state(gekozen.entity_id)?.state : undefined;
    if (!leeg(programma) && opties(state(actief.entity_id)).includes(programma!)) return { koppeling, actie: { manier: 'actief', entiteit: actief.entity_id, optie: programma! }, mist: null };
    mist ??= 'kies_programma';
  }

  // 3. SmartThings: de bedrijfsstand op draaien. 4. LG: de werking op start.
  for (const [sleutel, optie, manier] of [['operating_state', 'run', 'draaien'], ['operation_mode', 'start', 'werking']] as const) {
    const lijst = keuze(sleutel);
    if (lijst && opties(state(lijst.entity_id)).includes(optie)) return { koppeling, actie: { manier, entiteit: lijst.entity_id, optie }, mist: null };
  }

  // 5. Een knop met "start" in zijn naam, maar nooit diagnose, zelftest, pauze of stop.
  // Start/pauze in één knop telt wel: dan nooit als hij al loopt.
  const opNaam = knoppen.filter((e) => /start/i.test(e.entity_id) && !GEEN_START.test(`${e.entity_id} ${e.translation_key ?? ''} ${e.unique_id ?? ''}`.replace(/start_?pause/gi, 'start')));
  const aan = opNaam.find((e) => !e.disabled_by);
  if (aan) return { koppeling, actie: { manier: /start_?pause/i.test(`${aan.unique_id ?? ''} ${aan.entity_id}`) ? 'startpauze' : 'knop', entiteit: aan.entity_id, optie: null }, mist: null };
  if (opNaam.length > 0) mist ??= 'knop_uit';
  return { koppeling, actie: null, mist };
}
