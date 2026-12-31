/**
 * Schaduwmodus.
 *
 * De arbiter beslist continu mee op de echte toestand van het huis, maar zijn
 * commando's gaan naar het log in plaats van naar Home Assistant. Zo verzamel
 * je een winter aan beslissingen naast het draaiende YAML-systeem, en zie je
 * waar de twee uiteenlopen voordat er iets overgezet wordt.
 *
 * De veiligheid zit niet in deze klasse maar een laag dieper: `HaClient` werpt
 * bij elke `callService` zolang `allowWrites` uit staat. Deze runner roept die
 * methode sowieso niet aan — de commando's belanden alleen in het logboek.
 */

import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type {
  Command,
  Decision,
  Explanation,
  Intent,
  RejectedIntent,
} from '../../core/decision.js';
import { decide } from '../../core/decide.js';
import type { Action, Mode, SiteConfig } from '../../core/model.js';
import type { HeatStoreExtra, SystemState } from '../../core/state.js';
import { unavailable, value } from '../../core/state.js';
import { OwnState } from '../own-state.js';
import { SchaduwIngrepen } from '../schaduw-ingrepen.js';
import type { IngreepUitkomst, SchaduwIngreep } from '../schaduw-ingrepen.js';
import { ShadowActuators } from '../shadow-actuators.js';
import { StateFile } from '../state-file.js';
import type { StrategyRegistry } from '../../core/strategy.js';
import type { HaClient, HaEntityState, KlimaatOpdracht } from './client.js';
import {
  aircosW,
  buildSystemState,
  configFrom,
  mapAction,
  observedEntities,
  relevantEntities,
} from './mapping.js';
import type { DeviceSetting } from '../../core/override.js';
import { compressOldDays } from '../archive.js';
import { logTaal, perTaal } from '../../taal/index.js';
import type { Lang } from '../../web/assistant-types.js';
import { HistoryWriter } from './history.js';
import { EntityStore } from './store.js';
import { Vasthouder } from './vasthouden.js';

/**
 * Het laatste besluit, klaar om te tonen.
 *
 * Dit is precies wat er ook in het logboek belandt, alleen niet ingedikt: de
 * webweergave leest hetzelfde besluit als het log en de historie, en rekent
 * niets zelf uit. Zodra de weergave iets zou afleiden wat hier niet in staat,
 * ontstaat de divergentie tussen dashboard en regeling waar dit project juist
 * vandaan komt — het oude dashboard had ~500 regels JS die de state machine
 * dupliceerden.
 */
export interface LiveSnapshot {
  readonly atMs: number;
  /** Wat deze evaluatie uitlokte: 'wijziging', 'hartslag', 'start'. */
  readonly trigger: string;
  /** Of het besluit wijzigde ten opzichte van het vorige. */
  readonly changed: boolean;
  readonly explanation: Explanation;
  readonly commands: readonly Command[];
  readonly accepted: readonly Intent[];
  readonly rejected: readonly RejectedIntent[];
  /** Wat de apparaten op dat moment werkelijk deden, op actuator-id. */
  readonly observed: Readonly<Record<string, string>>;
  /**
   * Wat een apparaat zegt dat het nu doet (`hvac_action`: heating, cooling,
   * idle), als het dat zegt. Een Nest op "verwarmen naar 20°"
   * die stil staat, stookt niet. Los van `observed`, dat het logboek zo bewaart.
   */
  readonly observedAction?: Readonly<Record<string, string>>;
  /** Wat de airco's nu echt vragen, in W (besluit 364). Voor het scherm, niet voor het logboek. */
  readonly aircoW?: number;
  /** De uitleg van het oude systeem, zolang de migratie loopt. */
  readonly legacy: string | null;
}

export interface ShadowOptions {
  readonly config: SiteConfig;
  readonly strategies: StrategyRegistry;
  readonly client: HaClient;
  /** Vaste hartslag, ook als er niets verandert. */
  readonly tickSeconds?: number;
  /** Rust na een reeks wijzigingen voordat er opnieuw gerekend wordt. */
  readonly debounceMs?: number;
  /**
   * Ondergrens tussen twee evaluaties.
   *
   * De slimme meter meldt zich elke vijf seconden, en is daarmee bijna negentig
   * procent van alle wijzigingen die ons aangaan. Daarop telkens opnieuw
   * beslissen heeft geen zin: de regeling werkt met stabilisatietimers van vijf
   * minuten en minimale draaitijden van een kwartier. Het oude YAML-systeem
   * draaide eens per drie minuten. Vijftien seconden is dus al ruim.
   *
   * Nul zet de begrenzer uit; dat is wat de tests doen.
   */
  readonly minIntervalSeconds?: number;
  /** "Klaar voor" per uitstelbaar apparaat, in epoch-ms (besluit 101). */
  readonly readyBy?: () => Readonly<Record<string, number>>;
  /**
   * Wat de dienst bij de warmtebuffers weet (besluit 186): klaar om, legionella
   * en vol per buffer, en de goedkoopste uren van de komende dag.
   */
  readonly warmte?: (nowMs: number) => { readonly extra: Readonly<Record<string, HeatStoreExtra>>; readonly cheapWindows: SystemState['cheapWindows'] };
  /**
   * Wat de thuisaccu's samen nu doen, in W: plus is laden (besluit 274). De
   * schaduw rekent mee wat daarvan met zon laadt; null zonder accu.
   */
  readonly accu?: () => number | null;
  /**
   * De zones waar nu een raam of deur openstaat (besluit 394). Gaat mee op elk record (`open`), zodat het thermisch
   * model die kwartieren niet meetelt. De regeling doet er niets mee.
   */
  readonly openZones?: () => readonly string[];
  /**
   * De kamers met alleen een meter, zonder regeling (besluit 406): per kamer de temperatuur. Gaat mee op elk record
   * (`kamersT`), zodat het thermisch model ook die kamers leert. De regeling doet er niets mee.
   */
  readonly kamersT?: () => readonly (readonly [string, number])[];
  /** Dichte ruimtes buiten, zoals een tuinhuis (besluit 432): hun temperatuur, alleen voor Vandaag. Het model van het huis leert er niet van. */
  readonly buitenT?: () => readonly (readonly [string, number])[];
  /**
   * De buitentemperatuur zoals de dienst hem kiest (besluit 354): storingen
   * eruit, de rustigste buitenmeter, het weer als controle. Undefined laat de
   * meter uit de configuratie staan; null is geen buitentemperatuur.
   */
  readonly buiten?: (nowMs: number) => number | null | undefined;
  /**
   * Na hoeveel minuten zonder geslaagde evaluatie het proces zichzelf beëindigt.
   *
   * Een dienst die maanden moet doorlopen faalt zelden met een knal; hij blijft
   * hangen. Een websocket die dood is zonder dat 'close' afging, een
   * herverbindingslus die vastloopt — het proces leeft, de opname stopt, en dat
   * merk je pas als je de dataset gaat gebruiken. Afsluiten met een foutcode
   * laat Docker hem herstarten; dat is beter dan stil blijven staan.
   *
   * Nul zet de bewaking uit.
   */
  readonly watchdogMinutes?: number;
  /** Hoe het proces beëindigd wordt. Injecteerbaar voor de test. */
  readonly onStall?: (idleMinutes: number) => void;
  /**
   * Hoe vaak de bewaking kijkt. Standaard een derde van de bewakingstijd, met
   * dertig seconden als ondergrens: vaker kijken heeft geen zin voor een
   * controle die vrijwel altijd niets vindt. De tests zetten hem lager zodat ze
   * niet een halve minuut hoeven te wachten.
   */
  readonly watchdogCheckMs?: number;
  /** Map waarin het beslislogboek als NDJSON belandt. Leeg laten = niet loggen. */
  readonly logDir?: string;
  /** Waar de regels naartoe gaan. Standaard de console. */
  readonly write?: (line: string) => void;
  /**
   * Wordt na elk besluit aangeroepen, ook wanneer er niets wijzigde.
   *
   * Hier hangt de webweergave zich aan. Bewust een callback en geen server in
   * deze klasse: de runner hoort niet te weten dat er iemand meekijkt, en de
   * tests draaien hem zonder.
   */
  readonly onDecision?: (snapshot: LiveSnapshot) => void;
  /**
   * De kamers die SunArc echt regelt (besluit 451). Weg: overal alleen meekijken.
   * De runner stuurt zelf niets; hij houdt voor die apparaten alleen een andere
   * boekhouding bij. Wie wel stuurt, staat in `regelaar.ts`.
   */
  readonly stuur?: RegelStand;
  /**
   * De klok. Standaard `Date.now`, maar injecteerbaar — de kern behandelt tijd
   * al als invoer, en dan hoort de laag eromheen dat ook te doen. Zonder dit
   * hangt de uitkomst van een test af van het uur waarop hij toevallig draait.
   */
  readonly now?: () => number;
}

function commandKey(commands: readonly Command[]): string {
  return commands
    .map((c) =>
      c.kind === 'setAction'
        ? `${c.actuatorId}:${c.action}`
        : c.kind === 'setSetpoint'
          ? `${c.actuatorId}:${c.setpointC.toFixed(1)}`
          : `${c.kind}:${'timerId' in c ? c.timerId : ''}`,
    )
    .sort()
    .join('|');
}

/** Een opdracht in gewone woorden voor het logboek (besluit 389): "ac-woonkamer → verwarmen", niet "→ heat". */
function describe(command: Command, lang: Lang = logTaal()): string {
  const w = perTaal('logboek')[lang];
  switch (command.kind) {
    case 'setAction':
      return `${command.actuatorId} → ${actieWoord(command.action, lang)}`;
    case 'setSetpoint':
      return w.naarGraden(command.actuatorId, command.setpointC.toFixed(1));
    case 'startTimer':
      return w.timerStart(command.timerId, command.durationS);
    case 'cancelTimer':
      return w.timerStop(command.timerId);
  }
}

const actieWoord = (action: string, lang: Lang): string => perTaal('kort')[lang].action[action] ?? action;

/** Waarom iets werd tegengehouden, in gewone woorden: "een andere kamer ging voor", niet de code. */
export function tegenRegel(r: RejectedIntent, lang: Lang = logTaal()): string {
  const waarom = perTaal('kort')[lang].block[r.blockedBy] ?? r.blockedBy;
  return perTaal('logboek')[lang].tegen(r.intent.actuatorId, actieWoord(r.intent.action, lang), r.detail ? `${waarom} (${r.detail})` : waarom);
}

/**
 * Hoe oud een bewaarde apparaatstand mag zijn om hem terug te nemen.
 *
 * Een uitrol duurt een paar minuten; de langste grens die de stand bewaakt is
 * een draaitijd van een kwartier. Een half uur dekt het eerste ruim en laat het
 * tweede niet langer gelden dan het betekent.
 */
const ACTUATOR_STATE_MAX_AGE_MS = 30 * 60_000;

/**
 * Wie regelt welk apparaat (besluit 451), zoals de regelaar het zegt.
 * - `regelt`: SunArc zet dit apparaat zelf.
 * - `stil`: SunArc regelde het, maar mag nu niets sturen: geen contact met het vangnet.
 * - null: SunArc kijkt alleen mee.
 */
export interface RegelStand {
  readonly stand: (actuatorId: string, nowMs: number) => 'regelt' | 'stil' | null;
  /**
   * Een automatisering in Home Assistant stuurde een apparaat dat SunArc regelt.
   * Geeft true als dat nog bij de overgang hoort en dus niets betekent.
   */
  readonly andereAutomatisering: (actuatorId: string, nowMs: number) => boolean;
}

/** Zo lang wacht de dienst hooguit op een Home Assistant die nog opstart. */
const OPSTART_MAX_MS = 5 * 60_000;
/** Maar nooit tot de bewaking ingrijpt: hooguit dit deel van haar tijd zonder besluit. */
const OPSTART_DEEL_VAN_BEWAKING = 0.8;

export class ShadowRunner {
  readonly #options: Required<Omit<ShadowOptions, 'logDir' | 'readyBy' | 'warmte' | 'accu' | 'buiten' | 'openZones' | 'kamersT' | 'buitenT' | 'stuur'>> & {
    stuur?: RegelStand;
    accu?: ShadowOptions['accu'];
    openZones?: ShadowOptions['openZones'];
    kamersT?: ShadowOptions['kamersT'];
    buitenT?: ShadowOptions['buitenT'];
    buiten?: ShadowOptions['buiten'];
    warmte: ShadowOptions['warmte'];
    logDir: string | null;
    readyBy: () => Readonly<Record<string, number>>;
  };
  readonly #store: EntityStore;
  /** Waar het besluit mee rekent: de standen, met wat even wegviel nog vastgehouden (besluit 446). */
  readonly #reken: Vasthouder;
  /** Wat er bij het vorige besluit vastgehouden werd, voor het logboek. */
  #hieldVast: readonly string[] = [];
  /**
   * De configuratie waarmee beslist wordt. Comfort uit de app (besluit 130) kan
   * hem vervangen terwijl de dienst draait, zolang hij dezelfde entiteiten volgt.
   */
  #config: SiteConfig;
  #timer: NodeJS.Timeout | null = null;
  #debounce: NodeJS.Timeout | null = null;
  #ready = false;
  #latest: LiveSnapshot | null = null;
  #lastKey: string | null = null;
  #lastLegacy: string | null = null;
  #ticks = 0;
  #ignored = 0;
  #throttled = 0;
  #lastEvalMs = Number.NEGATIVE_INFINITY;
  #throttle: NodeJS.Timeout | null = null;
  #watchdog: NodeJS.Timeout | null = null;
  /** Loopt zolang de dienst wacht tot Home Assistant klaar is met opstarten. */
  #opstart: NodeJS.Timeout | null = null;
  /**
   * De modus en de timers die deze dienst zelf bijhoudt.
   *
   * Bestaat altijd, ook wanneer de configuratie Home Assistant-bronnen noemt.
   * De vertaling kijkt er dan niet naar — dat scheelt een tak die alleen in de
   * ene opstelling wordt gelopen en in de andere niet.
   */
  readonly #own = new OwnState();

  /**
   * De veronderstelde stand van de apparaten (besluit 49).
   *
   * Zolang er niet geschakeld wordt, is de laatste wijziging van het échte
   * apparaat de geschiedenis van het oude systeem, en meten de draaitijden
   * iemand anders. Hier staat wat de arbiter zelf gedaan zou hebben. Zodra de
   * actuator-laag werkelijk schakelt hoort dit weg te vallen: dan ís het echte
   * apparaat het antwoord.
   */
  readonly #shadowActuators = new ShadowActuators();

  /**
   * Wat de bewoner zelf bijstelde (besluit 355). De arbiter laat zo'n apparaat
   * met rust tot het volgende dagdeel, en de boekhouding hierboven houdt de
   * stand van de bewoner vast.
   */
  readonly #ingrepen = new SchaduwIngrepen(() => this.#config, (id) => this.#regelt.has(id) || this.#stil.has(id));

  /** Wat SunArc bij het vorige besluit echt regelde, en waar hij dat even niet mocht (besluit 451). */
  #regelt: ReadonlySet<string> = new Set();
  #stil: ReadonlySet<string> = new Set();

  /**
   * De ruwe historie van de gevolgde entiteiten (besluit 52), naast het
   * beslislogboek. Alleen wanneer er een logmap is.
   */
  #history: HistoryWriter | null = null;

  /** De dag waarop voor het laatst oude dagen gecomprimeerd zijn (besluit 58). */
  #compressedOn: string | null = null;

  /**
   * De eigen stand op schijf, zodat een herstart hem niet wist (besluit 62).
   * Alleen wanneer er een logmap is; daar staat hij naast de logboeken.
   */
  #stateFile: StateFile | null = null;

  constructor(options: ShadowOptions) {
    // Bijhouden doen we allebei; alleen de eerste groep is aanleiding om
    // opnieuw te beslissen.
    const triggers = relevantEntities(options.config);
    const observed = observedEntities(options.config);
    this.#store = new EntityStore(new Set([...triggers, ...observed]), triggers);
    this.#config = options.config;
    this.#reken = new Vasthouder(options.config, this.#store);
    this.#options = {
      config: options.config,
      strategies: options.strategies,
      client: options.client,
      ...(options.accu ? { accu: options.accu } : {}),
      ...(options.buiten ? { buiten: options.buiten } : {}),
      ...(options.openZones ? { openZones: options.openZones } : {}),
      ...(options.kamersT ? { kamersT: options.kamersT } : {}),
      ...(options.buitenT ? { buitenT: options.buitenT } : {}),
      ...(options.stuur ? { stuur: options.stuur } : {}),
      tickSeconds: options.tickSeconds ?? 30,
      debounceMs: options.debounceMs ?? 2_000,
      minIntervalSeconds: options.minIntervalSeconds ?? 15,
      watchdogMinutes: options.watchdogMinutes ?? 10,
      onDecision: options.onDecision ?? ((): void => {}),
      watchdogCheckMs:
        options.watchdogCheckMs ??
        Math.max(30_000, ((options.watchdogMinutes ?? 10) * 60_000) / 3),
      onStall:
        options.onStall ??
        ((idle) => {
          console.error(
            `Geen besluit meer genomen in ${idle.toFixed(1)} minuten. ` +
              'De verbinding met Home Assistant lijkt vast te zitten; ' +
              'afsluiten zodat de omgeving opnieuw kan starten.',
          );
          process.exit(1);
        }),
      logDir: options.logDir ?? null,
      readyBy: options.readyBy ?? (() => ({})),
      warmte: options.warmte,
      write: options.write ?? ((line: string) => console.log(line)),
      now: options.now ?? (() => Date.now()),
    };
    if (this.#options.logDir != null) {
      this.#history = new HistoryWriter(
        this.#options.logDir,
        this.#options.now,
        (error) => this.#log(`historie niet weggeschreven: ${String(error)}`),
      );
      this.#stateFile = new StateFile(this.#options.logDir, (error) =>
        this.#log(`eigen stand niet weggeschreven: ${String(error)}`),
      );
    }
  }

  start(): void {
    const { client } = this.#options;
    this.#restore();

    client.on('ready', (states: HaEntityState[], startNog = false) => {
      this.#nogNiet();
      this.#neemStanden(states);
      const wachtMs = startNog ? this.#opstartWachtMs() : 0;
      if (wachtMs <= 0) {
        this.#begin(`verbonden — ${states.length} entiteiten in Home Assistant`);
        return;
      }
      // Nu ontbreken er nog standen. Een besluit daarop kan iets uitzetten wat aan hoort te staan.
      this.#log(`verbonden, maar Home Assistant start nog — besluiten wachten tot het klaar is, hooguit ${Math.ceil(wachtMs / 1_000)} seconden`);
      this.#opstart = setTimeout(() => this.#begin('Home Assistant start nog steeds — besluiten met wat er is'), wachtMs);
      this.#opstart.unref?.();
    });

    // Ook als het wachten al voorbij was: nu zijn alle standen er.
    client.on('gestart', (states: HaEntityState[]) => {
      this.#nogNiet();
      this.#neemStanden(states);
      this.#begin(`Home Assistant is klaar met opstarten — ${states.length} entiteiten`);
    });

    client.on('stateChanged', (state: HaEntityState) => {
      // Alles buiten de klimaatconfiguratie negeren we volledig: geen opslag,
      // geen herberekening, geen logregel.
      if (!this.#store.apply(state)) {
        this.#ignored += 1;
        return;
      }
      // Alles wat we volgen, ook wat geen herberekening waard is: de replay
      // leest dezelfde entiteiten als de vertaling.
      this.#history?.record([state]);
      this.#reken.neem(state, this.#options.now());
      if (this.#ready) this.#zieApparaat(state);
      // Wel vastgelegd, maar geen reden om te herrekenen.
      if (!this.#store.isTrigger(state.entity_id)) return;
      if (!this.#ready) return;
      if (this.#debounce) clearTimeout(this.#debounce);
      this.#debounce = setTimeout(() => {
        this.#request('wijziging');
      }, this.#options.debounceMs);
      this.#debounce.unref?.();
    });

    client.on('klimaatOpdracht', (opdracht: KlimaatOpdracht) => {
      if (!opdracht.doorAutomatisering) return;
      const nowMs = this.#options.now();
      for (const actuator of this.#config.actuators) {
        if (!opdracht.entiteiten.includes(actuator.ref.id)) continue;
        // In een kamer die SunArc regelt, stuurt er dan nog iets anders: dat telt als overgenomen (besluit 451).
        if (this.#regelt.has(actuator.id) && !this.#options.stuur?.andereAutomatisering(actuator.id, nowMs)) continue;
        this.#ingrepen.opdracht(actuator.id, nowMs);
      }
    });

    client.on('disconnected', (reason: string) => {
      this.#nogNiet();
      this.#reken.verbindingWeg(this.#options.now());
      this.#log(`verbinding weg (${reason}) — opnieuw verbinden`);
    });

    client.on('error', (error: Error) => {
      this.#log(`fout: ${error.message}`);
    });

    this.#timer = setInterval(() => {
      if (this.#ready) void this.#evaluate('hartslag');
    }, this.#options.tickSeconds * 1_000);


    const watchdogMs = this.#options.watchdogMinutes * 60_000;
    if (watchdogMs > 0) {
      // Op een derde van de bewakingstijd kijken, zodat de melding niet tot een
      // vol venster op zich laat wachten.
      this.#watchdog = setInterval(() => {
        if (this.#lastEvalMs === Number.NEGATIVE_INFINITY) return;
        const idle = this.#options.now() - this.#lastEvalMs;
        if (idle > watchdogMs) {
          this.#options.onStall(idle / 60_000);
        }
      }, this.#options.watchdogCheckMs);
      this.#watchdog.unref?.();
    }

    client.connect();
  }

  /**
   * Neemt de bewaarde eigen stand terug, vóór de eerste evaluatie.
   *
   * Modus en timers altijd: een verlopen timer is gewoon niet actief, en een
   * gekozen modus is een keuze van de bewoner. De veronderstelde apparaatstand
   * alleen als hij vers is. Lag de dienst langer stil dan dat, dan heeft de
   * arbiter in die tijd niets bestuurd, en is het echte apparaat een eerlijker
   * beginpunt dan een stand van uren terug.
   */
  #restore(): void {
    const loaded = this.#stateFile?.load() ?? null;
    if (loaded == null) return;
    if ('problem' in loaded) {
      this.#log(`bewaarde stand genegeerd (${loaded.problem}); begint leeg`);
      return;
    }
    const ageMs = this.#options.now() - loaded.savedAtMs;
    const minutes = Math.max(0, Math.round(ageMs / 60_000));
    this.#own.restore(loaded);
    // Een ingreep heeft zijn eigen eindtijd; een verlopen valt vanzelf weg.
    if (loaded.ingrepen) this.#ingrepen.restore(loaded.ingrepen);
    const fresh = ageMs <= ACTUATOR_STATE_MAX_AGE_MS;
    if (fresh) this.#shadowActuators.restore(loaded.actuators);
    const count = Object.keys(loaded.actuators).length;
    this.#log(
      `eigen stand hersteld van ${minutes} min geleden` +
        (count === 0
          ? ''
          : fresh
            ? ` — ${count} veronderstelde apparaatstand(en) mee`
            : ` — apparaatstand te oud, begint bij het echte apparaat`),
    );
  }

  /** Belooft dat de eigen stand tot nu toe op schijf staat. */
  stateSettled(): Promise<void> {
    return this.#stateFile?.settled() ?? Promise.resolve();
  }

  /** Belooft dat de historie tot nu toe op schijf staat. */
  historySettled(): Promise<void> {
    return this.#history?.settled() ?? Promise.resolve();
  }

  /** Geen besluiten, en ook geen besluit dat nog klaarstond: dat zou op halve of oude standen vallen. */
  #nogNiet(): void {
    this.#ready = false;
    for (const t of [this.#debounce, this.#throttle, this.#opstart]) if (t) clearTimeout(t);
    this.#debounce = null;
    this.#throttle = null;
    this.#opstart = null;
  }

  /**
   * De volledige stand bij elk (her)verbinden, en als Home Assistant klaar is
   * met opstarten: daar begint de replay, en na een onderbreking is dit de
   * enige manier om te weten waar hij verdergaat.
   */
  #neemStanden(states: readonly HaEntityState[]): void {
    this.#store.replaceAll(states);
    this.#reken.neemAlles(states, this.#options.now());
    this.#history?.record(states.filter((s) => this.#store.isRelevant(s.entity_id)));
  }

  /** Hoe lang besluiten mogen wachten: vijf minuten, en korter als de bewaking anders de dienst opnieuw start. */
  #opstartWachtMs(): number {
    const bewakingMs = this.#options.watchdogMinutes * 60_000;
    if (bewakingMs <= 0 || this.#lastEvalMs === Number.NEGATIVE_INFINITY) return OPSTART_MAX_MS;
    return Math.min(OPSTART_MAX_MS, this.#lastEvalMs + bewakingMs * OPSTART_DEEL_VAN_BEWAKING - this.#options.now());
  }

  /** Vanaf nu besluiten, met een eerste besluit op de standen van nu. */
  #begin(regel: string): void {
    this.#opstart = null;
    // De stand is een beginpunt: wat er in de tussentijd veranderde, valt niet
    // meer aan iemand toe te schrijven.
    this.#ingrepen.vergeetStanden();
    for (const actuator of this.#config.actuators) {
      const state = this.#store.entity(actuator.ref.id);
      if (state) this.#zieApparaat(state);
    }
    this.#ready = true;
    this.#log(`${regel}, ${this.#store.size} daarvan volgen we, ${this.#missingEntities().length} ontbreken`);
    for (const missing of this.#missingEntities()) {
      this.#log(`  ontbreekt: ${missing}`);
    }
    this.#lastEvalMs = Number.NEGATIVE_INFINITY;
    void this.#evaluate('verbonden');
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    if (this.#debounce) clearTimeout(this.#debounce);
    if (this.#throttle) clearTimeout(this.#throttle);
    if (this.#opstart) clearTimeout(this.#opstart);
    if (this.#watchdog) clearInterval(this.#watchdog);
    this.#options.client.close();
  }

  /**
   * Zet de modus die deze dienst zelf bijhoudt.
   *
   * Alleen zinvol wanneer de configuratie geen `mode` noemt; noemt hij die
   * wel, dan wint Home Assistant en verandert dit niets. Er zit bewust nog
   * geen HTTP-eindpunt op: de weergave is read-only (besluit 23), en daar iets
   * aan veranderen is een eigen besluit waard.
   */
  setMode(mode: Mode | null): void {
    this.#own.setMode(mode);
    this.#request('modus');
  }

  /**
   * Nieuwe comfortwaarden uit de app (besluit 130): de temperaturen per kamer en
   * de dagdelen. Alleen als de nieuwe configuratie precies dezelfde entiteiten
   * volgt; anders blijft de oude staan en geeft hij false. Daarna meteen opnieuw
   * beslissen.
   */
  setConfig(next: SiteConfig, states?: Iterable<HaEntityState>): boolean {
    const same = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((x) => b.has(x));
    const triggers = relevantEntities(next);
    const observed = observedEntities(next);
    if (!same(triggers, relevantEntities(this.#config)) || !same(observed, observedEntities(this.#config))) {
      // Andere sensoren of apparaten (besluit 138): zonder de stand van nu kan het pas na een herstart.
      if (!states) return false;
      const lijst = [...states];
      const added = this.#store.retrack(new Set([...triggers, ...observed]), triggers, lijst);
      this.#reken.volg(next, lijst, this.#options.now());
      // In het logboek de beginstand van wat erbij kwam, zodat de replay ermee verder kan.
      if (added.length) this.#history?.record(added);
      this.#log(`de regeling volgt nu ${this.#store.size} entiteiten${added.length ? `, nieuw: ${added.map((s) => s.entity_id).join(', ')}` : ''}`);
    }
    this.#config = next;
    if (this.#ready) this.#request('comfort');
    return true;
  }

  /** De configuratie waarmee nu beslist wordt. */
  get config(): SiteConfig {
    return this.#config;
  }

  /** Opnieuw beslissen omdat de bewoner iets koos, zoals "klaar voor" (besluit 101). */
  nudge(trigger: string): void {
    if (this.#ready) this.#request(trigger);
  }

  /**
   * Eén besluit op deze stand, zonder verbinding, en wachten tot het in het
   * logboek staat. Voor het voorbeeldhuis (besluit 242): dat rekent de uren van
   * vóór het openen na, met zijn eigen klok in `now`.
   */
  async naRekenen(states: readonly HaEntityState[]): Promise<void> {
    this.#store.replaceAll(states);
    this.#reken.neemAlles(states, this.#options.now());
    await this.#evaluate('hartslag');
  }

  /**
   * Vraagt een evaluatie aan, met inachtneming van de ondergrens. Te vroeg?
   * Dan wordt hij verschoven, niet weggegooid — een wijziging mag nooit
   * verdwijnen, hij mag alleen even wachten.
   */
  #request(trigger: string): void {
    const minMs = this.#options.minIntervalSeconds * 1_000;
    const waited = this.#options.now() - this.#lastEvalMs;
    // Springt de klok terug (het voorbeeldhuis, of een computer die zijn tijd bijstelt), dan zegt de vorige keer niets meer.
    if (waited >= minMs || waited < 0) {
      void this.#evaluate(trigger);
      return;
    }
    this.#throttled += 1;
    if (this.#throttle) return; // er staat er al een klaar
    this.#throttle = setTimeout(() => {
      this.#throttle = null;
      void this.#evaluate(trigger);
    }, minMs - waited);
    this.#throttle.unref?.();
  }

  /**
   * Legt een nieuwe stand van een echt apparaat naast de opdrachten van de oude
   * regeling (besluit 355). Stelde de bewoner hem zelf bij, dan neemt de
   * boekhouding van de schaduw zijn stand over.
   */
  #zieApparaat(state: Pick<HaEntityState, 'entity_id' | 'state' | 'attributes'>): void {
    const actuator = this.#config.actuators.find((a) => a.ref.id === state.entity_id);
    if (!actuator) return;
    const raw = state.attributes['temperature'];
    const setpointC = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    const action = mapAction(state.state, setpointC, actuator.capabilities.standby ?? null);
    const nowMs = this.#options.now();
    const uitkomst = this.#ingrepen.zie(actuator.id, action.ok ? { action: action.value, setpointC } : null, nowMs);
    if (uitkomst == null || !action.ok) return;
    this.#shadowActuators.neem(actuator.id, action.value, setpointC, nowMs);
    this.#log(ingreepRegel(actuator.id, uitkomst, this.#config.timezone));
  }

  /* ------------------------------------------- kamers die SunArc regelt (besluit 451) */

  /** Hoe het apparaat nu echt staat, of null als dat niet te zien is. */
  actueel(actuatorId: string): DeviceSetting | null {
    const a = this.#config.actuators.find((x) => x.id === actuatorId);
    const staat = a ? this.#store.state(a.ref.id) : null;
    if (!a || staat == null) return null;
    const setpointC = this.#store.attrNumber(a.ref.id, 'temperature');
    const actie = mapAction(staat, setpointC, a.capabilities.standby ?? null);
    return actie.ok ? { action: actie.value, setpointC } : null;
  }

  /** Hoe SunArc het apparaat wil hebben, of null als hij er nu niets over zegt. */
  gewenst(actuatorId: string): DeviceSetting | null {
    const b = this.#shadowActuators.actuator(actuatorId);
    return b?.action == null ? null : { action: b.action, setpointC: b.setpointC };
  }

  /** De regeling stuurde dit apparaat zelf iets: de verandering die nu volgt, is niet van de bewoner. */
  zelfGezet(actuatorId: string): void {
    this.#ingrepen.opdracht(actuatorId, this.#options.now());
  }

  /** De bewoner heeft dit apparaat; zonder eindtijd tot het volgende dagdeel. */
  neemOver(actuatorId: string, stand: DeviceSetting, totMs: number | null = null): SchaduwIngreep {
    const nowMs = this.#options.now();
    const i = this.#ingrepen.neemOver(actuatorId, stand, nowMs, totMs);
    this.#shadowActuators.neem(actuatorId, stand.action, stand.setpointC, nowMs);
    this.#request('overgenomen');
    return i;
  }

  /** De bewoner zet de kamer aan of uit: begin schoon, zonder wat er in het meekijken was. */
  beginSchoon(actuatorIds: readonly string[]): void {
    for (const id of actuatorIds) {
      this.#ingrepen.geefTerug(id);
      this.#shadowActuators.vergeet(id);
    }
    this.#request('wie regelt');
  }

  /** Vóór een besluit: wie regelt nu wat, en bij welke stand begint een kamer die net begint of even stil is. */
  #volgRegeling(nowMs: number): void {
    const stuur = this.#options.stuur;
    const regelt = new Set<string>();
    const stil = new Set<string>();
    for (const a of stuur ? this.#config.actuators : []) {
      const s = stuur!.stand(a.id, nowMs);
      if (s === 'regelt') regelt.add(a.id);
      else if (s === 'stil') stil.add(a.id);
    }
    for (const id of new Set([...regelt, ...stil, ...this.#regelt, ...this.#stil])) {
      const was = this.#regelt.has(id) || this.#stil.has(id);
      if (was !== (regelt.has(id) || stil.has(id))) this.#shadowActuators.vergeet(id);
    }
    this.#regelt = regelt;
    this.#stil = stil;
    for (const id of [...regelt, ...stil]) if (stil.has(id) || this.#shadowActuators.actuator(id)?.action == null) this.#beginBijEcht(id);
  }

  #beginBijEcht(actuatorId: string): void {
    const nu = this.actueel(actuatorId);
    const a = this.#config.actuators.find((x) => x.id === actuatorId);
    if (nu && a) this.#shadowActuators.begin(actuatorId, { ...nu, lastChangeMs: this.#store.changedAt(a.ref.id) });
  }

  /** Meetpunten uit de configuratie die HA niet blijkt te kennen. */
  #missingEntities(): string[] {
    const needed = new Set<string>();
    for (const ref of this.#config.criticalInputs) needed.add(ref.id);
    for (const zone of this.#config.zones) needed.add(zone.temperature.id);
    for (const actuator of this.#config.actuators) {
      needed.add(actuator.ref.id);
      if (actuator.power.sensor) needed.add(actuator.power.sensor.id);
    }
    return [...needed].filter((id) => !this.#store.has(id)).sort();
  }

  /** Eén regel als een meting wegvalt, en niet bij elk besluit opnieuw (besluit 446). */
  #zegVastgehouden(): void {
    const nu = this.#reken.vast;
    const nieuw = nu.filter((id) => !this.#hieldVast.includes(id));
    this.#hieldVast = nu;
    if (nieuw.length > 0) this.#log(`          ${perTaal('logboek')[logTaal()].houdtVast(nieuw.join(', '))}`);
  }

  async #evaluate(trigger: string): Promise<void> {
    const nowMs = this.#options.now();
    this.#lastEvalMs = nowMs;
    this.#reken.opTijd(nowMs);
    this.#zegVastgehouden();
    const config = configFrom(this.#config, this.#store);
    this.#volgRegeling(nowMs);
    // Zolang een ingreep loopt, houdt de boekhouding de stand van de bewoner
    // vast, ook als de oude regeling het echte apparaat intussen verzet.
    const overrides = this.#ingrepen.overrides(nowMs);
    for (const id of Object.keys(overrides)) {
      const i = this.#ingrepen.ingreep(id, nowMs);
      if (i) this.#shadowActuators.neem(id, i.stand.action, i.stand.setpointC, nowMs);
    }
    const accuW = this.#options.accu?.() ?? null;
    const state = withIngrepen(withBuiten(
      withVerbruik(
        withAccu(
          withWarmte(
            withReadyBy(buildSystemState(config, this.#reken, nowMs, this.#own, this.#shadowActuators), this.#options.readyBy()),
            this.#options.warmte?.(nowMs),
          ),
          accuW,
        ),
        accuW,
      ),
      this.#options.buiten?.(nowMs),
    ), overrides);
    const decision = decide({
      config,
      state,
      strategies: this.#options.strategies,
    });

    /*
     * De timercommando's uitvoeren.
     *
     * Dit is geen schakelen: er gaat niets naar Home Assistant (besluit 15).
     * De kern vraagt met een commando om een timer, en tot nu toe beantwoordde
     * het oude systeem die vraag door zijn eigen `timer.pv_stabilisatie` te
     * starten. Zonder dat systeem blijft de vraag onbeantwoord en zou de
     * stabilisatie nooit aanslaan — dus beantwoorden we hem zelf.
     *
     * Ná het besluit en niet ervoor: de timer die de arbiter zojuist aanvroeg
     * hoort pas bij de vólgende evaluatie te gelden.
     */
    this.#own.apply(decision.commands, nowMs);
    // En de veronderstelde stand van de apparaten (besluit 49, 49b): de
    // commando's erop toepassen, of loslaten zolang de bewoner stuurt. Ook ná
    // het besluit, en om dezelfde reden: wat de arbiter zojuist gestuurd zou
    // hebben, geldt pas bij de vólgende evaluatie.
    // Waar SunArc nu niets mag sturen, verandert zijn boekhouding niet: die moet kloppen met het apparaat (besluit 451).
    this.#shadowActuators.follow(decision, (id) => this.#stil.has(id));
    // Met de hand in twee richtingen (besluit 367): wat SunArc zelf zou kiezen, en of een ingreep klaar is.
    const einden = this.#naIngrepen(decision, config, nowMs);
    this.#stateFile?.save({
      version: 1,
      savedAtMs: nowMs,
      ...this.#own.snapshot(),
      actuators: this.#shadowActuators.snapshot(),
      ingrepen: this.#ingrepen.snapshot(),
    });

    this.#ticks += 1;
    await this.#record(decision, trigger);
    // Een ingreep die net eindigde: meteen opnieuw rekenen, zodat de regeling het apparaat weer meeneemt.
    if (einden > 0) this.#request('ingreep voorbij');
  }

  /**
   * Na een besluit (besluit 367): per apparaat wat SunArc nu zelf zou doen.
   * Dat is wat de regeling voor een overgenomen apparaat wilde en liet liggen,
   * en anders wat de boekhouding nu voor hem heeft; voor een hoofdverwarming
   * ook het doel van zijn kamer. Daarna: is een ingreep klaar? Geeft het aantal
   * ingrepen dat eindigde.
   */
  #naIngrepen(decision: ReturnType<typeof decide>, config: SiteConfig, nowMs: number): number {
    const overgenomen = this.#ingrepen.overrides(nowMs);
    const zoneVan = (id: string) => config.zones.find((z) => z.actuatorIds.includes(id));
    const uitleg = (id: string) => {
      const zone = zoneVan(id);
      return zone ? decision.explanation.perZone.find((z) => z.zoneId === zone.id) : undefined;
    };
    for (const a of config.actuators) {
      const liet = decision.rejected.find((r) => r.blockedBy === 'resident_override' && r.intent.actuatorId === a.id);
      let stand: { action: Action; setpointC: number | null } | null = null;
      if (liet) stand = { action: liet.intent.action, setpointC: liet.intent.setpointC ?? null };
      else if (!(a.id in overgenomen)) {
        const b = this.#shadowActuators.actuator(a.id);
        if (b?.action != null) stand = { action: b.action, setpointC: b.setpointC ?? this.#store.attrNumber(a.ref.id, 'temperature') };
      }
      const z = a.role === 'primary' ? uitleg(a.id) : undefined;
      this.#ingrepen.automatisch(a.id, {
        stand,
        warmC: a.capabilities.canHeat ? (z?.heatTargetC ?? null) : null,
        koelC: a.capabilities.canCool ? (z?.coolTargetC ?? null) : null,
      });
    }
    // Het doel meet SunArc met de meter van de kamer; zonder meter de eigen temperatuur van het apparaat.
    const einden = this.#ingrepen.opBesluit(nowMs, (id) => {
      const a = config.actuators.find((x) => x.id === id);
      return uitleg(id)?.temperatureC ?? (a ? this.#store.attrNumber(a.ref.id, 'current_temperature') : null);
    });
    for (const e of einden) {
      this.#log(`          ${e.id} ${e.soort === 'doel' ? 'heeft het doel gehaald' : 'staat weer zoals SunArc hem zou zetten'} — weer automatisch`);
    }
    return einden.length;
  }

  /**
   * De bewoner geeft een apparaat in SunArc terug (besluit 367), op zijn
   * entiteit. In de schaduw is dat de boekhouding: het echte apparaat blijft
   * bij de oude regeling. Of er een ingreep was.
   */
  geefTerug(entityId: string): boolean {
    const a = this.#config.actuators.find((x) => x.ref.id === entityId);
    if (!a || !this.#ingrepen.geefTerug(a.id)) return false;
    this.#log(`          ${a.id} teruggegeven in de app — weer automatisch`);
    this.#request('teruggegeven');
    return true;
  }

  /** De ingrepen die nu lopen, op het apparaat-id, voor het scherm (besluit 367). */
  ingrepenNu(nowMs: number = this.#options.now()): Readonly<Record<string, SchaduwIngreep>> {
    const uit: Record<string, SchaduwIngreep> = {};
    for (const id of Object.keys(this.#ingrepen.overrides(nowMs))) {
      const i = this.#ingrepen.ingreep(id, nowMs);
      if (i) uit[id] = i;
    }
    return uit;
  }

  /**
   * Wat de apparaten op dit moment werkelijk doen, kort genoteerd.
   *
   * Dit is de grondwaarheid waartegen de divergentietool het besluit afzet. Door
   * het hier vast te leggen — op precies het moment dat de arbiter besluit —
   * heeft die tool later geen verbinding met Home Assistant nodig, geen token,
   * en geen last van de bewaartermijn van de recorder.
   */
  /** Wat elk apparaat zegt dat het nu doet, als het dat zegt (`hvac_action`). */
  #observedAction(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const actuator of this.#config.actuators) {
      const a = this.#store.attr(actuator.ref.id, 'hvac_action');
      if (typeof a === 'string' && a !== '') out[actuator.id] = a;
    }
    return out;
  }

  #observation(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const actuator of this.#config.actuators) {
      const s = this.#store.state(actuator.ref.id);
      if (s == null) {
        out[actuator.id] = 'onbekend';
        continue;
      }
      const setpoint = this.#store.attrNumber(actuator.ref.id, 'temperature');
      out[actuator.id] = setpoint == null ? s : `${s}@${setpoint}`;
    }
    return out;
  }

  async #record(decision: Decision, trigger: string): Promise<void> {
    const key = commandKey(decision.commands);
    const changed = key !== this.#lastKey;
    this.#lastKey = key;

    const e = decision.explanation;
    const time = new Date(decision.atMs).toLocaleTimeString('nl-NL');

    // Alleen loggen wanneer het besluit verandert. Anders staat er elke dertig
    // seconden hetzelfde, en verdwijnt het interessante in de ruis.
    if (changed) {
      // In gewone woorden en de taal van het logboek (besluit 389).
      const lang = logTaal();
      const w = perTaal('logboek')[lang];
      const budget = w.budget(Math.round(e.budget.allocatedW), Math.round(e.budget.availableW), Math.round(e.budget.surplusW));
      const modus = (perTaal('modus')[lang] as Record<string, string>)[e.mode] ?? e.mode;
      this.#log(
        `${time}  ${modus.padEnd(14)} ${budget}` +
          (e.failsafe.unreliable.length > 0 ? `  ${w.onbetrouwbaar(e.failsafe.unreliable.join(', '))}` : ''),
      );

      if (decision.commands.length === 0) {
        this.#log(`          ${w.zouNiets}`);
      } else {
        for (const command of decision.commands) {
          const echt = 'actuatorId' in command && this.#regelt.has(command.actuatorId);
          this.#log(`          ${(echt ? w.stuurt : w.zouSturen)(describe(command, lang))}`);
        }
      }

      const blocked = decision.rejected.filter(
        (r) => r.blockedBy !== 'no_change_needed',
      );
      for (const r of blocked.slice(0, 4)) this.#log(`          ${tegenRegel(r, lang)}`);
    }

    const observed = this.#observation();
    const observedAction = this.#observedAction();
    const legacyRef = this.#config.migration?.legacyExplanation;
    const legacy = legacyRef ? this.#store.state(legacyRef.id) : null;

    // De weergave krijgt élk besluit, ook wanneer er niets wijzigde: de
    // temperaturen en het budget lopen door, en een dashboard dat pas
    // bijwerkt als de arbiter van gedachten verandert lijkt vastgelopen.
    // Het logboek doet het omgekeerde, en met reden — zie hieronder.
    this.#latest = {
      atMs: decision.atMs,
      trigger,
      changed,
      explanation: e,
      commands: decision.commands,
      accepted: decision.accepted,
      rejected: decision.rejected,
      observed,
      observedAction,
      aircoW: aircosW(this.#config, this.#store),
      legacy,
    };
    // Een kapotte luisteraar mag de opname niet meeslepen. De schaduwmodus
    // draait maanden onbewaakt; het logboek is het product, de weergave niet.
    try {
      this.#options.onDecision(this.#latest);
    } catch (error) {
      this.#log(`  weergave gaf een fout door: ${String(error)}`);
    }

    if (this.#options.logDir == null) return;

    // Volledig record alleen wanneer het besluit verandert; anders een korte
    // regel met de meetwaarden. `zones` en `accepted` zijn samen tweederde van
    // een record en staan juist stil zolang er niets gebeurt — die elke dertig
    // seconden herhalen levert een logboek op waar de gebeurtenissen in
    // verdrinken.
    // De uitleg van het oude systeem alleen schrijven als hij wijzigt; hij is
    // lang en verandert een paar keer per uur. De lezer draagt hem voort.
    const legacyChanged = legacy !== this.#lastLegacy;
    this.#lastLegacy = legacy;

    // De stroom per fase en wat daarop geweigerd werd (besluit 78): op elk record,
    // zodat de terugblik kan tellen hoe vaak de zekering een start zou tegenhouden.
    const fasen = e.phases?.map((p) => [p.id, p.currentA, p.bron] as const);
    const stroomGeweigerd = decision.rejected
      .filter((r) => r.blockedBy === 'insufficient_current_budget')
      .map((r) => r.intent.actuatorId);
    // De uitstelbare apparaten (besluit 98): per apparaat de stand en de reden.
    // Met "klaar voor" de eindtijd erachter (besluit 101).
    const uitstel = e.deferrables?.map((d) => (d.readyByMs == null ? [d.id, d.state, d.reason] : [d.id, d.state, d.reason, d.readyByMs]));
    // De warmtebuffers (besluit 186): stand, reden, temperatuur en of hij stookt.
    const warmte = e.heatStores?.map((h) => [h.id, h.state, h.reason, h.temperatureC ?? null, h.heating]);
    // Wat de bewoner zelf bijstelde (besluit 355): apparaat, sinds, tot, en zijn stand; sinds besluit 367 ook hoe hij eindigt.
    const ingrepen = Object.entries(this.#ingrepen.snapshot()).map(
      ([id, i]) => (i.tot ? [id, i.sinceMs, i.untilMs, i.stand.action, i.stand.setpointC, i.tot] : [id, i.sinceMs, i.untilMs, i.stand.action, i.stand.setpointC]),
    );
    // Zones met een open raam of deur (besluit 394): op elk record, zolang het zo is.
    let open: readonly string[] = [];
    try {
      open = this.#options.openZones?.() ?? [];
    } catch {
      // Het huis is er even niet: dan niets.
    }
    // Kamers met alleen een meter (besluit 406): hun temperatuur, voor het thermisch model.
    let kamersT: readonly (readonly [string, number])[] = [];
    try {
      kamersT = this.#options.kamersT?.() ?? [];
    } catch {
      // Het huis is er even niet: dan niets.
    }
    let buitenT: readonly (readonly [string, number])[] = [];
    try {
      buitenT = this.#options.buitenT?.() ?? [];
    } catch {
      // Het huis is er even niet: dan niets.
    }
    const vast = this.#reken.vast;
    const phaseFields = {
      // Metingen die even weg zijn en waar de regeling nog mee rekent (besluit 446).
      ...(vast.length > 0 ? { vast } : {}),
      ...(open.length > 0 ? { open } : {}),
      ...(kamersT.length > 0 ? { kamersT } : {}),
      ...(buitenT.length > 0 ? { buitenT } : {}),
      ...(ingrepen.length > 0 ? { ingrepen } : {}),
      // De apparaten die SunArc op dit moment echt regelde (besluit 451); zonder dit veld keek hij alleen mee.
      ...(this.#regelt.size > 0 ? { regelt: [...this.#regelt].sort() } : {}),
      // Wat elk apparaat zegt dat het echt doet (`hvac_action`): "heat@20"
      // zegt alleen de stand, niet of de ketel brandt. Vandaag zegt er "ging verwarmen" mee.
      ...(Object.keys(observedAction).length > 0 ? { doet: observedAction } : {}),
      ...(fasen ? { fasen } : {}),
      ...(stroomGeweigerd.length > 0 ? { stroomGeweigerd } : {}),
      ...(uitstel ? { uitstel } : {}),
      ...(warmte ? { warmte } : {}),
    };

    const record = changed
      ? {
          t: decision.atMs,
          trigger,
          changed: true as const,
          mode: e.mode,
          modeSource: e.modeSource,
          occupied: e.occupied,
          budget: e.budget,
          buitenC: e.outdoorTemperatureC,
          zonW: e.solarProductionW,
          failsafe: e.failsafe,
          zones: e.perZone,
          commands: decision.commands,
          accepted: decision.accepted,
          rejected: decision.rejected,
          obs: observed,
          ...(legacy != null ? { legacy } : {}),
          ...phaseFields,
        }
      : {
          t: decision.atMs,
          changed: false as const,
          mode: e.mode,
          budget: e.budget,
          // Ook op korte records: de buitentemperatuur beweegt de hele dag door
          // en juist dat verloop is wat fase 7 nodig heeft. Hem alleen bij een
          // besluitwijziging opschrijven zou een dataset opleveren met gaten van
          // uren — precies waar de arbiter het rustigst is.
          buitenC: e.outdoorTemperatureC,
          zonW: e.solarProductionW,
          // Genoeg om de temperatuurgang te volgen zonder doelen en redenen te
          // herhalen: die staan in het laatste volledige record ervoor.
          // Ook hier de luchtvochtigheid: net als bij de buitentemperatuur is
          // juist het verloop over de dag wat een dataset bruikbaar maakt.
          zonesT: e.perZone.map((z) => [z.zoneId, z.temperatureC, z.demand, z.humidityPct]),
          obs: observed,
          ...(legacyChanged && legacy != null ? { legacy } : {}),
          ...(e.failsafe.unreliable.length > 0 ? { failsafe: e.failsafe } : {}),
          ...phaseFields,
        };

    const day = new Date(decision.atMs).toISOString().slice(0, 10);
    const file = join(this.#options.logDir, `decisions-${day}.ndjson`);
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, `${JSON.stringify(record)}\n`, 'utf-8');

    // Eén keer per dag de oude dagen comprimeren, en dus ook meteen na het
    // opstarten (besluit 58). Niet afwachten: een trage schijf hoort het
    // volgende besluit niet op te houden, en een fout hoort in het logboek,
    // niet in de regeling.
    if (this.#compressedOn !== day) {
      this.#compressedOn = day;
      void compressOldDays(this.#options.logDir, decision.atMs)
        .then((done) => {
          if (done.length > 0) this.#log(`  ${done.length} oude dagbestand(en) gecomprimeerd`);
        })
        .catch((error: unknown) => this.#log(`  comprimeren mislukt: ${String(error)}`));
    }
  }

  /** Het laatste besluit, of null zolang er nog niet is gerekend. */
  get latest(): LiveSnapshot | null {
    return this.#latest;
  }

  /** Verbonden met Home Assistant, en de standen zijn binnen. */
  get verbonden(): boolean {
    return this.#ready;
  }

  /**
   * Wat SunArc per apparaat het laatst zette, voor het terugplan (besluit 363).
   * Alleen lezen. Wat hij niet zelf hoefde te zetten omdat het al goed stond,
   * komt van het echte apparaat, net als in de boekhouding. Een apparaat dat
   * hij nooit zette, staat er niet in.
   */
  get laatstGezet(): Readonly<Record<string, { readonly action: Action | null; readonly setpointC: number | null }>> {
    const uit: Record<string, { action: Action | null; setpointC: number | null }> = {};
    for (const a of this.#config.actuators) {
      const b = this.#shadowActuators.actuator(a.id);
      if (!b || (b.action == null && b.setpointC == null)) continue;
      const echtC = this.#store.attrNumber(a.ref.id, 'temperature');
      const staat = b.action == null ? this.#store.state(a.ref.id) : null;
      const echt = staat == null ? null : mapAction(staat, echtC, a.capabilities.standby ?? null);
      uit[a.id] = { action: b.action ?? (echt?.ok ? echt.value : null), setpointC: b.setpointC ?? echtC };
    }
    return uit;
  }

  /** Cijfers over wat de filter tegenhoudt, voor de opstartregel en tests. */
  get stats(): {
    evaluations: number;
    ignoredEvents: number;
    throttledRequests: number;
  } {
    return {
      evaluations: this.#ticks,
      ignoredEvents: this.#ignored,
      throttledRequests: this.#throttled,
    };
  }

  #log(line: string): void {
    this.#options.write(line);
  }
}

/** De ingrepen van de bewoner (besluit 355); zonder ingreep blijft de stand zoals hij was. */
function withIngrepen(state: SystemState, overrides: SystemState['residentOverrides']): SystemState {
  return overrides == null || Object.keys(overrides).length === 0 ? state : { ...state, residentOverrides: overrides };
}

/** Een regel voor het logboek bij een bijstelling door de bewoner. */
function ingreepRegel(actuatorId: string, uitkomst: IngreepUitkomst, timezone: string): string {
  if (uitkomst.soort === 'uitgezet') return `          ${actuatorId} zelf uitgezet — de regeling gaat verder vanaf uit`;
  if (uitkomst.soort === 'automatisch') return `          ${actuatorId} staat weer zoals SunArc hem zou zetten — weer automatisch`;
  const { stand, untilMs } = uitkomst.ingreep;
  const klok = untilMs == null ? '' : new Date(untilMs).toLocaleTimeString('nl-NL', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });
  const tot = untilMs == null ? '' : uitkomst.ingreep.tot === 'doel' ? ` tot het doel er is, uiterlijk ${klok}` : ` tot ${klok}`;
  const op = stand.setpointC == null ? stand.action : `${stand.action}@${stand.setpointC}`;
  return `          ${actuatorId} zelf bijgesteld naar ${op} — met rust gelaten${tot}`;
}

/** Zet wat de dienst bij de warmtebuffers weet erbij (besluit 186). */
function withWarmte(state: SystemState, warmte: ReturnType<NonNullable<ShadowOptions['warmte']>> | undefined): SystemState {
  const list = state.heatStores;
  if (list == null || warmte == null) return state;
  return {
    ...state,
    heatStores: Object.fromEntries(Object.entries(list).map(([id, h]) => [id, { ...h, ...warmte.extra[id] }])),
    ...(warmte.cheapWindows && warmte.cheapWindows.length > 0 ? { cheapWindows: warmte.cheapWindows } : {}),
  };
}

/**
 * Wat de thuisaccu met zon laadt (besluit 274): wat hij laadt, min wat er van het
 * net komt, en nooit meer dan de zon. Zonder zonmeting is niet te zeggen of het
 * zon is; dan niets.
 */
export function withAccu(state: SystemState, accuW: number | null): SystemState {
  const zon = state.solarProductionW;
  const net = state.power.gridPowerW;
  if (accuW == null || accuW <= 0 || !zon.ok) return state;
  const vanNet = net.ok ? Math.max(0, net.value) : 0;
  const zonW = Math.max(0, Math.min(zon.value, accuW - vanNet));
  return zonW > 0 ? { ...state, power: { ...state.power, accuZonW: Math.round(zonW) } } : state;
}

/**
 * Wat het huis nu van de zon en het net samen vraagt (besluit 364): de zon plus
 * het net, min wat de thuisaccu laadt. Staat de zon onder de horizon, dan is er
 * geen zon, ook als de omvormer niets meer geeft of blijft hangen. Zonder
 * netmeter, of overdag zonder zonmeting, is het onbekend.
 */
export function withVerbruik(state: SystemState, accuW: number | null): SystemState {
  const net = state.power.gridPowerW;
  const zon = state.solarProductionW;
  const donker = state.sunAboveHorizon.ok && !state.sunAboveHorizon.value;
  if (!net.ok || (!donker && !zon.ok)) return state;
  const zonW = donker || !zon.ok ? 0 : Math.max(0, zon.value);
  return { ...state, power: { ...state.power, houseDrawW: Math.max(0, Math.round(zonW + net.value - Math.max(0, accuW ?? 0))) } };
}

/** De buitentemperatuur zoals de dienst hem koos (besluit 354); undefined laat de meter staan. */
export function withBuiten(state: SystemState, buitenC: number | null | undefined): SystemState {
  if (buitenC === undefined) return state;
  return { ...state, outdoorTemperatureC: buitenC == null ? unavailable<number>('missing') : value(buitenC, state.nowMs) };
}

/** Zet "klaar voor" van de bewoner bij de uitstelbare apparaten (besluit 101). */
function withReadyBy(state: SystemState, readyBy: Readonly<Record<string, number>>): SystemState {
  const list = state.deferrables;
  if (list == null || Object.keys(readyBy).length === 0) return state;
  return {
    ...state,
    deferrables: Object.fromEntries(Object.entries(list).map(([id, d]) => [id, { ...d, readyByMs: readyBy[id] ?? null }])),
  };
}
