/**
 * WebSocket-client voor de Home Assistant API.
 *
 * Gebruikt de WebSocket die in Node zelf zit; geen extra afhankelijkheid.
 *
 * Schrijven is standaard uit. `callService` bestaat wel, maar werpt zolang
 * `allowWrites` niet expliciet aan staat. Dat is met opzet een harde grens en
 * geen afspraak: deze code praat met de verwarming van een echt huis, en de
 * schaduwmodus moet onmogelijk per ongeluk iets kunnen schakelen.
 */

import { EventEmitter } from 'node:events';
import type { StartMag } from '../../web/witgoed.js';

/**
 * Wat `query()` mag opvragen. Alles hierbuiten werpt.
 *
 * Allemaal leesopdrachten uit de registers van Home Assistant. `get_config`
 * staat erbij omdat daar de tijdzone in zit — het enige veld dat de
 * configuratie echt nodig heeft en dat nergens anders te halen is. De etages
 * kwamen erbij voor het huis als navigatie (ONTWERP §4); ook dat is lezen.
 */
const READ_COMMANDS: ReadonlySet<string> = new Set([
  'get_config',
  'config/area_registry/list',
  'config/floor_registry/list',
  'config/device_registry/list',
  'config/entity_registry/list',
  // Opbrengst (besluit 102): het Energie-dashboard en de statistiek van de
  // meters. Ook dat is lezen.
  'energy/get_prefs',
  // Welke kostentellers Home Assistant zelf maakte, per meter (issue 128).
  'energy/info',
  'recorder/list_statistic_ids',
  'recorder/statistics_during_period',
  // De stem van het huis (besluit 141): welke talen en stemmen Piper heeft.
  'tts/engine/list',
  'tts/engine/voices',
  // Praten met je stem (besluit 150): welke spraakassistenten er zijn, met hun wekwoord.
  'assist_pipeline/pipeline/list',
  // Wie er beheerder is (besluit 161): de accounts, om achter Ingress de rol te weten.
  'config/auth/list',
  // Wat er nieuw is in de nieuwste versie van de add-on.
  'update/release_notes',
  // Welke versie van de integratie SunArc Home Assistant geladen heeft (besluit 184).
  'manifest/get',
  // Of de integratie SunArc ook is toegevoegd.
  'config_entries/get',
  // Wanneer de camera's het laatst beweging zagen (besluit 201): de historie van hun melders.
  'history/history_during_period',
  // Helemaal in huis (besluit 203): welke add-ons Home Assistant vond, en welke wekwoorden er zijn.
  'config_entries/flow/progress',
  'wake_word/info',
  // Het live beeld van een camera die alleen als videostroom live is, zoals Eufy (besluit 422): het adres van de stroom.
  'camera/stream',
  // De losse app op je telefoon (besluit 441): of Home Assistant al een veilig adres heeft, en of de bladzijde er staat.
  'cloud/status',
  'http/config',
  'sunarc/losse_app',
]);

/** Wat Home Assistant meldt als er een apparaat, een entiteit, een kamer of een koppeling verandert. */
const REGISTER_WIJZIGINGEN = ['device_registry_updated', 'entity_registry_updated', 'area_registry_updated', 'floor_registry_updated', 'config_entry_updated'] as const;

/** Alleen deze leesopdrachten krijgen velden mee; de rest gaat zonder. */
const READ_WITH_FIELDS: ReadonlySet<string> = new Set(['recorder/list_statistic_ids', 'recorder/statistics_during_period', 'tts/engine/voices', 'update/release_notes', 'manifest/get', 'config_entries/get', 'history/history_during_period', 'wake_word/info', 'camera/stream']);

/**
 * Zo lang wacht een vraag aan Home Assistant op antwoord, en een nieuwe
 * verbinding op de handdruk en daarna op het inloggen. Zonder grens bleef een
 * vraag die tijdens een herstart van Home Assistant wegviel voor altijd hangen,
 * en een verbinding die halverwege bleef steken kwam nooit terug (besluit 18).
 */
const ANTWOORD_MS = 20_000;
const HANDDRUK_MS = 20_000;
/**
 * Zo vaak vraagt de client of Home Assistant er nog is. Valt de stroom of het
 * netwerk weg, dan sluit niemand de verbinding. Zonder deze vraag bleef de
 * dienst dan besluiten nemen met oude metingen.
 */
const PING_MS = 30_000;
/** Eén gemist antwoord kan een drukke Home Assistant zijn; bij twee is hij weg. */
const PING_GEMIST = 2;
/** Zo vaak vraagt de dienst of Home Assistant klaar is met opstarten. */
const OPSTART_MS = 2_000;

export interface HaEntityState {
  readonly entity_id: string;
  readonly state: string;
  readonly attributes: Record<string, unknown>;
  readonly last_changed: string;
  readonly last_updated: string;
}

/**
 * Een klimaatapparaat dat uit staat, verwarmt en koelt niet (besluit 453). Een thermostaat kan in zijn koppeling op
 * "heating" blijven hangen nadat hij is uitgezet; wie dat gelooft, denkt dat de cv brandt. Hier, bij de deur, zodat
 * de regeling, het logboek en de app allemaal hetzelfde zien.
 */
export function zonderHangendeActie(s: HaEntityState): HaEntityState {
  if (s.state !== 'off' || !s.entity_id.startsWith('climate.')) return s;
  const actie = s.attributes['hvac_action'];
  return typeof actie === 'string' && actie !== 'off' ? { ...s, attributes: { ...s.attributes, hvac_action: 'off' } } : s;
}

interface StateChangedEvent {
  readonly event_type: 'state_changed';
  readonly data: {
    readonly entity_id: string;
    readonly new_state: HaEntityState | null;
    readonly old_state: HaEntityState | null;
  };
}

/**
 * Een opdracht aan een klimaatapparaat die Home Assistant uitvoerde (besluit 355).
 *
 * Alleen wie de opdracht gaf, en voor welke apparaten: genoeg om in de schaduw
 * een stand van de oude regeling te onderscheiden van een bijstelling door de
 * bewoner. `doorAutomatisering`: de opdracht kwam uit een automatisering of
 * script, dus zonder gebruiker (`context.user_id`). Een bewoner aan het
 * apparaat zelf geeft geen opdracht in Home Assistant; een bewoner in een
 * dashboard of de app wel, en dan met zijn gebruiker. Niet op `parent_id`
 * letten: een automatisering die op de klok start (elke drie minuten, of om
 * 06:00) heeft er geen.
 */
export interface KlimaatOpdracht {
  readonly service: string;
  readonly entiteiten: readonly string[];
  readonly doorAutomatisering: boolean;
}

/** De entiteiten in de data of het doel van een opdracht. */
function entiteitenVan(data: unknown): string[] {
  if (typeof data !== 'object' || data === null) return [];
  const id = (data as Record<string, unknown>)['entity_id'];
  if (typeof id === 'string') return id.split(',').map((x) => x.trim()).filter((x) => x !== '');
  if (Array.isArray(id)) return id.filter((x): x is string => typeof x === 'string');
  return [];
}

/** Leest een `call_service`-gebeurtenis; null als het geen klimaatopdracht is. */
export function klimaatOpdrachtUit(event: unknown): KlimaatOpdracht | null {
  if (typeof event !== 'object' || event === null) return null;
  const e = event as { event_type?: unknown; data?: Record<string, unknown>; context?: Record<string, unknown> };
  if (e.event_type !== 'call_service' || e.data?.['domain'] !== 'climate') return null;
  const entiteiten = [...new Set([...entiteitenVan(e.data['service_data']), ...entiteitenVan(e.data['target'])])];
  if (entiteiten.length === 0) return null;
  const gebruiker = e.context?.['user_id'];
  return {
    service: String(e.data['service'] ?? ''),
    entiteiten,
    doorAutomatisering: typeof gebruiker !== 'string' || gebruiker === '',
  };
}

export interface HaClientOptions {
  /** Basis-URL van Home Assistant, bijvoorbeeld http://homeassistant.local:8123 */
  readonly url: string;
  /** Long-lived access token. */
  readonly token: string;
  /**
   * Of deze client diensten mag aanroepen. Laat dit uit in schaduwmodus.
   * Zonder deze vlag werpt `callService` en komt er niets bij HA terecht.
   */
  readonly allowWrites?: boolean;
  /**
   * Of deze client lampen mag aan- en uitzetten, ook als `allowWrites` uit staat
   * (besluit 97). Precies `light.turn_on` en `light.turn_off`, en alleen op
   * `light.`-entiteiten; elke andere dienst blijft werpen. Klimaat en screens
   * kunnen hier dus niet doorheen.
   */
  readonly allowLights?: boolean;
  /**
   * Of deze client een scène mag aanzetten (besluit 100): precies
   * `scene.turn_on`, op één `scene.`-entiteit, zonder verdere velden. Elke
   * andere dienst blijft werpen, ook `hue.activate_scene`.
   */
  readonly allowScenes?: boolean;
  /**
   * Of deze client een scherm mag bedienen voor de bewoner (besluit 121):
   * `cover.open_cover`, `close_cover`, `stop_cover` of `set_cover_position`
   * met alleen een stand, op precies één `cover.`-entiteit. De regeling stuurt
   * hier niets doorheen; klimaat en elke andere dienst blijven werpen.
   */
  readonly allowCovers?: boolean;
  /**
   * Bijwerken vanuit de app: `update.install` op precies deze
   * entiteit, de update van de eigen add-on, zonder velden. Null of weg: dicht.
   * Sinds de testerronde (november 2026) ook zoeken naar updates:
   * `homeassistant.update_entity` op dezelfde entiteit; Home Assistant laat de
   * Supervisor dan de add-on-winkel opnieuw lezen.
   */
  readonly allowUpdate?: () => string | null;
  /**
   * Of deze client een melding naar een telefoon mag sturen (besluit 183):
   * precies `notify.mobile_app_…`, de app van Home Assistant op een telefoon,
   * met alleen een titel, een tekst en de vaste velden van zo'n melding (een
   * label om hem later te vervangen, waar een tik naartoe gaat, hoe dringend).
   * Geen doel, geen andere notify-dienst; er verandert niets in het huis.
   */
  readonly allowNotify?: boolean;
  /**
   * De klimaatbrug (besluit 210): de knoppen van het oude systeem die de
   * assistent tot stap B mag verzetten. Precies `input_number.set_value` met
   * alleen een getal, of `input_select.select_option` met een van de opties
   * hieronder, op één entiteit uit deze lijst. Een thermostaat of airco zelf
   * (`climate.`) komt hier nooit doorheen. Leeg of weg: dicht.
   */
  readonly allowKnoppen?: () => { readonly entiteiten: readonly string[]; readonly opties: readonly string[] };
  /**
   * Klimaat met de hand (besluit 235): de airco's die de app zelf op verwarmen mag
   * zetten, en de stekkers met een warmtebron die hij aan en uit mag zetten.
   * Leeg of weg: dicht.
   */
  readonly allowHand?: () => HandMag;
  /**
   * De kamers die SunArc regelt (besluit 451): hun klimaatapparaten, met de
   * standen die ze kennen en hun bereik. Leeg of weg: dicht.
   */
  readonly allowRegel?: () => readonly RegelMag[];
  /**
   * Witgoed starten (ronde 5): alleen de startknop (`button.`) van een droger of
   * vaatwasser uit de lijst, zonder iets erbij. Leeg of weg: dicht.
   */
  readonly allowStart?: () => StartMag;
  /** Laden met de hand (besluit 262): de laadstroom, de laadschakelaar en de pauzeknoppen van laadpalen die mogen. */
  readonly allowLaden?: () => LaadMagDeur;
  /**
   * Of deze client een AI-taak van Home Assistant om een tekst mag vragen
   * (besluit 148): precies `ai_task.generate_data`, via `generateData`, met
   * alleen een taaknaam, een opdracht, één `ai_task.`-entiteit en eventueel
   * de velden van het antwoord. Er verandert niets in het huis; `callService`
   * laat ook dit niet door.
   */
  readonly allowAiTask?: boolean;
  /**
   * Of deze client geluid mag laten uitschrijven (besluit 150): precies
   * `assist_pipeline/run`, via `listen`, vanaf het wekwoord of de spraak en
   * altijd tot en met tekst (`end_stage: stt`). De gespreksagent en het
   * schakelen van Home Assistant komen er nooit aan te pas.
   */
  readonly allowListen?: boolean;
  /**
   * Te doen (besluit 216): een ding op een lijst van Home Assistant zetten of
   * afvinken. Precies `todo.add_item` met alleen een tekst, of
   * `todo.update_item` met een tekst en klaar of niet klaar, op één
   * `todo.`-entiteit. Niets weghalen, geen andere lijstdienst.
   */
  readonly allowTodo?: boolean;
  /** Wachttijd voordat een verbroken verbinding opnieuw wordt opgezet. */
  readonly reconnectBaseMs?: number;
  /** Zo lang wacht een vraag op antwoord; weg is 20 seconden. Kleiner in de tests. */
  readonly antwoordMs?: number;
  /** Zo lang wacht een nieuwe verbinding op de handdruk, en daarna op het inloggen; weg is 20 seconden. */
  readonly handdrukMs?: number;
  /** Zo vaak vraagt hij of Home Assistant er nog is; weg is 30 seconden. */
  readonly pingMs?: number;
  /** Zo vaak vraagt hij of Home Assistant klaar is met opstarten; weg is 2 seconden. */
  readonly opstartMs?: number;
  readonly reconnectMaxMs?: number;
}

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

const WS_PATH = '/api/websocket';

/**
 * Een aanroep die alleen lampen raakt: `light.turn_on` of `light.turn_off`, met
 * als doel uitsluitend een of meer `light.`-entiteiten. Geen gebied, apparaat of
 * label als doel, want daar kan van alles onder hangen.
 */
function isLightCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>): boolean {
  if (domain !== 'light' || (service !== 'turn_on' && service !== 'turn_off')) return false;
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  // Alleen de velden die de app gebruikt (besluiten 97 en 100): helderheid,
  // kleurtemperatuur en kleur. Niets als knipperen of een effect.
  if (Object.keys(data).some((k) => !LIGHT_FIELDS.has(k))) return false;
  if (service === 'turn_off' && Object.keys(data).length > 0) return false;
  const ids = target['entity_id'];
  const list = Array.isArray(ids) ? ids : [ids];
  return list.length > 0 && list.every((id) => typeof id === 'string' && /^light\.[a-z0-9_]+$/.test(id));
}

const LIGHT_FIELDS: ReadonlySet<string> = new Set(['brightness_pct', 'color_temp_kelvin', 'hs_color']);

const COVER_SERVICES: ReadonlySet<string> = new Set(['open_cover', 'close_cover', 'stop_cover', 'set_cover_position']);

/**
 * Een scherm bedienen (besluit 121): open, dicht, stop, of een stand van 0 tot
 * 100, op één `cover.`-entiteit. Geen kanteling, geen groep, geen gebied.
 */
function isCoverCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>): boolean {
  if (domain !== 'cover' || !COVER_SERVICES.has(service)) return false;
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  if (typeof id !== 'string' || !/^cover\.[a-z0-9_]+$/.test(id)) return false;
  if (service !== 'set_cover_position') return Object.keys(data).length === 0;
  const keys = Object.keys(data);
  const pos = data['position'];
  return keys.length === 1 && keys[0] === 'position' && typeof pos === 'number' && Number.isInteger(pos) && pos >= 0 && pos <= 100;
}

/**
 * De eigen add-on bijwerken: `update.install` op die ene
 * entiteit, zonder velden; of zoeken naar updates, `homeassistant.update_entity`
 * op dezelfde entiteit (testerronde, november 2026).
 */
function isUpdateCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>, eigen: string | null): boolean {
  const installeer = domain === 'update' && service === 'install';
  const zoek = domain === 'homeassistant' && service === 'update_entity';
  if (eigen == null || (!installeer && !zoek)) return false;
  if (Object.keys(data).length > 0 || Object.keys(target).some((k) => k !== 'entity_id')) return false;
  return target['entity_id'] === eigen && /^update\.[a-z0-9_]+$/.test(eigen);
}

/** Wat er in een melding naar de app van Home Assistant mag, naast de titel en de tekst (besluit 183). */
const MELDING_VELDEN = new Set(['tag', 'group', 'clickAction', 'url', 'push', 'channel', 'importance', 'priority', 'ttl', 'alert_once', 'actions']);

/** De knoppen onder een melding die SunArc kent (besluit 432): nog een uur, of nu uit, bij een klimaatapparaat buiten. */
export const MELDING_KNOP = /^SUNARC_(LANGER|UIT)\|(climate\.[a-z0-9_]+)$/;

/**
 * Een melding naar een telefoon (besluit 183): `notify.mobile_app_…`, zonder
 * doel, met een tekst, een titel en alleen de vaste velden van de app.
 */
export function isNotifyCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>): boolean {
  if (domain !== 'notify' || !/^mobile_app_[a-z0-9_]+$/.test(service)) return false;
  if (Object.keys(target).length > 0) return false;
  if (Object.keys(data).some((k) => k !== 'title' && k !== 'message' && k !== 'data')) return false;
  if (typeof data['message'] !== 'string' || data['message'].length > 500) return false;
  if (data['title'] !== undefined && (typeof data['title'] !== 'string' || data['title'].length > 120)) return false;
  const extra = data['data'];
  if (extra === undefined) return true;
  if (typeof extra !== 'object' || extra == null || Array.isArray(extra)) return false;
  for (const [k, v] of Object.entries(extra)) {
    if (!MELDING_VELDEN.has(k)) return false;
    if (k === 'actions') {
      // Hooguit twee knoppen, elk met een vaste opdracht en een korte tekst (besluit 432).
      if (!Array.isArray(v) || v.length > 2) return false;
      if (v.some((a: unknown) => typeof a !== 'object' || a == null || Object.keys(a).some((x) => x !== 'action' && x !== 'title') || !MELDING_KNOP.test(String((a as { action?: unknown }).action)) || typeof (a as { title?: unknown }).title !== 'string' || (a as { title: string }).title.length > 40)) return false;
    } else if (k === 'push') {
      if (typeof v !== 'object' || v == null || Array.isArray(v) || Object.keys(v).some((x) => x !== 'interruption-level')) return false;
    } else if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return false;
  }
  return true;
}

/**
 * De klimaatbrug (besluit 210): een getal op een toegestane `input_number`, of
 * een toegestane optie op een toegestane `input_select`. Verder niets.
 */
/**
 * Iets op een lijst zetten of afvinken (besluit 216): `todo.add_item` met
 * alleen `item`, of `todo.update_item` met `item` en `status`, op precies één
 * `todo.`-entiteit. Sinds besluit 218 ook de afgevinkte weghalen:
 * `todo.remove_completed_items`, zonder gegevens, op één lijst. Losse items
 * weghalen kan niet.
 */
export function isTodoCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>): boolean {
  if (domain !== 'todo') return false;
  if (Object.keys(target).length !== 1 || typeof target['entity_id'] !== 'string' || !/^todo\.[a-z0-9_]+$/.test(target['entity_id'])) return false;
  if (service === 'remove_completed_items') return Object.keys(data).length === 0;
  const item = data['item'];
  if (typeof item !== 'string' || item.trim() === '' || item.length > 120) return false;
  if (service === 'add_item') return Object.keys(data).length === 1;
  if (service === 'update_item') return Object.keys(data).length === 2 && (data['status'] === 'completed' || data['status'] === 'needs_action');
  return false;
}

export function isKnopCall(
  domain: string,
  service: string,
  data: Record<string, unknown>,
  target: Record<string, unknown>,
  mag: { readonly entiteiten: readonly string[]; readonly opties: readonly string[] },
): boolean {
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  if (typeof id !== 'string' || !mag.entiteiten.includes(id) || !id.startsWith(`${domain}.`)) return false;
  const keys = Object.keys(data);
  if (domain === 'input_number' && service === 'set_value') {
    const v = data['value'];
    return keys.length === 1 && keys[0] === 'value' && typeof v === 'number' && Number.isFinite(v);
  }
  if (domain === 'input_select' && service === 'select_option') {
    const o = data['option'];
    return keys.length === 1 && keys[0] === 'option' && typeof o === 'string' && mag.opties.includes(o);
  }
  return false;
}

/** Wat met de hand mag (besluit 235, 319): de lijsten die de dienst elke keer opnieuw geeft. */
export interface HandMag {
  readonly klimaat: readonly string[];
  readonly schakelaars: readonly string[];
  /** Airco's die met de hand ook mogen drogen of ventileren (besluit 319). */
  readonly standen?: readonly string[];
  /** Klimaat buiten de regeling, zoals het tuinhuis (besluit 319), met de voorinstellingen die het zelf kent. */
  readonly los?: Readonly<Record<string, readonly string[]>>;
  /** Thermostaten met een eigen schema (besluit 439): die mogen na de hand terug naar dat schema (`auto`). */
  readonly schema?: readonly string[];
}

/**
 * Klimaat met de hand (besluit 235): een airco uit de lijst op verwarmen, op een
 * temperatuur, of uit; een stekker uit de lijst aan of uit. Precies die
 * velden, op één entiteit; koelen of een andere stand komt er niet door.
 *
 * Besluit 319: een airco uit `standen` ook op drogen of alleen ventileren; en
 * klimaat buiten de regeling (`los`, zoals het tuinhuis) op verwarmen of uit,
 * een temperatuur, of één van zijn eigen voorinstellingen.
 *
 * Besluit 439: een thermostaat uit `schema` ook terug naar zijn eigen schema (`auto`).
 */
export function isHandCall(
  domain: string,
  service: string,
  data: Record<string, unknown>,
  target: Record<string, unknown>,
  mag: HandMag,
): boolean {
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  if (typeof id !== 'string' || !id.startsWith(`${domain}.`)) return false;
  const keys = Object.keys(data);
  if (domain === 'climate' && service === 'set_hvac_mode' && data['hvac_mode'] === 'auto') return keys.length === 1 && (mag.schema ?? []).includes(id);
  const los = domain === 'climate' ? mag.los?.[id] : undefined;
  if (los) {
    if (service === 'set_hvac_mode') return keys.length === 1 && (data['hvac_mode'] === 'heat' || data['hvac_mode'] === 'off');
    if (service === 'set_temperature') return keys.length === 1 && typeof data['temperature'] === 'number' && Number.isFinite(data['temperature']) && data['temperature'] >= 5 && data['temperature'] <= 30;
    if (service === 'set_preset_mode') return keys.length === 1 && typeof data['preset_mode'] === 'string' && los.includes(data['preset_mode']);
    if (service === 'turn_off') return keys.length === 0;
    return false;
  }
  if (domain === 'climate' && mag.klimaat.includes(id)) {
    const stand = data['hvac_mode'];
    if (service === 'set_hvac_mode') return keys.length === 1 && (stand === 'heat' || stand === 'off' || ((stand === 'dry' || stand === 'fan_only') && (mag.standen ?? []).includes(id)));
    if (service === 'set_temperature') return keys.length === 1 && typeof data['temperature'] === 'number' && Number.isFinite(data['temperature']) && data['temperature'] >= 5 && data['temperature'] <= 30;
    if (service === 'turn_off') return keys.length === 0;
    return false;
  }
  if (domain === 'switch' && mag.schakelaars.includes(id)) return (service === 'turn_on' || service === 'turn_off') && keys.length === 0;
  return false;
}

/** Een klimaatapparaat dat SunArc mag regelen (besluit 451). */
export interface RegelMag {
  readonly id: string;
  readonly standen: readonly string[];
  readonly min: number;
  readonly max: number;
}

/** Standen die de regeling, het vangnet en de bewoner met de hand gebruiken. */
const REGEL_STANDEN: readonly string[] = ['off', 'heat', 'cool', 'heat_cool', 'auto', 'dry', 'fan_only'];

/**
 * Een kamer die SunArc regelt (besluit 451): een stand die het apparaat kent, of
 * een temperatuur binnen zijn bereik. Precies dat veld, op één apparaat uit de lijst.
 */
export function isRegelCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>, mag: readonly RegelMag[]): boolean {
  if (domain !== 'climate' || Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const a = mag.find((x) => x.id === target['entity_id']);
  if (!a || !a.id.startsWith('climate.') || Object.keys(data).length !== 1) return false;
  if (service === 'set_hvac_mode') {
    const stand = data['hvac_mode'];
    return typeof stand === 'string' && REGEL_STANDEN.includes(stand) && a.standen.includes(stand);
  }
  // Alleen van Eco af (besluit 452): op Eco neemt een thermostaat geen temperatuur aan. Nooit een voorinstelling erop.
  if (service === 'set_preset_mode') return data['preset_mode'] === 'none';
  if (service !== 'set_temperature') return false;
  const c = data['temperature'];
  return typeof c === 'number' && Number.isFinite(c) && c >= a.min && c <= a.max;
}

/**
 * Laden met de hand (besluit 262): de hoogste laadstroom op één getal uit de
 * lijst, binnen zijn bereik; een laadschakelaar aan of uit; een pauze- of
 * hervatknop. Precies die velden, op één entiteit.
 *
 * Easee (besluit 277): de eigen dienst op één apparaat uit de lijst, zonder
 * target: `easee.set_charger_dynamic_limit` met `device_id`, `current` binnen
 * het bereik en `time_to_live` van 0 tot 1080 minuten; of
 * `easee.action_command` met `device_id` en alleen `pause` of `resume`.
 *
 * evcc (besluit 278): `select.select_option` op de keuzelijst met de stand van
 * een laadpunt dat de bewoner toeliet, alleen met een stand die evcc kent.
 */
export function isLaadCall(
  domain: string,
  service: string,
  data: Record<string, unknown>,
  target: Record<string, unknown>,
  mag: LaadMagDeur,
): boolean {
  if (domain === 'easee') return isEaseeCall(service, data, target, mag.easee ?? []);
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  if (typeof id !== 'string' || !id.startsWith(`${domain}.`)) return false;
  const keys = Object.keys(data);
  if (domain === 'number' && service === 'set_value') {
    const s = mag.stroom.find((x) => x.id === id);
    const v = data['value'];
    return s != null && keys.length === 1 && keys[0] === 'value' && typeof v === 'number' && Number.isFinite(v) && v >= s.min && v <= s.max;
  }
  if (domain === 'switch' && mag.schakelaars.includes(id)) return (service === 'turn_on' || service === 'turn_off') && keys.length === 0;
  if (domain === 'button' && mag.knoppen.includes(id)) return service === 'press' && keys.length === 0;
  if (domain === 'select' && service === 'select_option') {
    const s = (mag.selects ?? []).find((x) => x.id === id);
    const o = data['option'];
    return s != null && keys.length === 1 && keys[0] === 'option' && typeof o === 'string' && s.opties.includes(o);
  }
  return false;
}

/** Wat de deur van laden doorlaat (besluit 262, 277). */
export interface LaadMagDeur {
  readonly stroom: readonly { readonly id: string; readonly min: number; readonly max: number }[];
  readonly schakelaars: readonly string[];
  readonly knoppen: readonly string[];
  readonly easee?: readonly { readonly apparaat: string; readonly min: number | null; readonly max: number | null; readonly pauze: boolean }[];
  /** evcc (besluit 278): per keuzelijst de standen die mogen. */
  readonly selects?: readonly { readonly id: string; readonly opties: readonly string[] }[];
}

function isEaseeCall(service: string, data: Record<string, unknown>, target: Record<string, unknown>, mag: NonNullable<LaadMagDeur['easee']>): boolean {
  if (Object.keys(target).length > 0) return false;
  const e = mag.find((x) => x.apparaat === data['device_id']);
  if (!e) return false;
  const keys = Object.keys(data).sort().join(',');
  if (service === 'set_charger_dynamic_limit') {
    const a = data['current'];
    const ttl = data['time_to_live'];
    return (
      keys === 'current,device_id,time_to_live' &&
      e.min != null &&
      e.max != null &&
      typeof a === 'number' &&
      Number.isFinite(a) &&
      a >= e.min &&
      a <= e.max &&
      typeof ttl === 'number' &&
      Number.isInteger(ttl) &&
      ttl >= 0 &&
      ttl <= 1080
    );
  }
  if (service === 'action_command') return keys === 'action_command,device_id' && e.pauze && (data['action_command'] === 'pause' || data['action_command'] === 'resume');
  return false;
}

/** Witgoed starten (ronde 5): `button.press` op één startknop uit de lijst, verder niets. */
export function isStartCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>, mag: StartMag): boolean {
  if (Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  if (typeof id !== 'string') return false;
  if (domain === 'button' && service === 'press') return Object.keys(data).length === 0 && id.startsWith('button.') && mag.knoppen.includes(id);
  // Een keuzelijst die start (besluit 415): alleen die lijst, en alleen de ene stand die start.
  if (domain === 'select' && service === 'select_option') {
    const optie = data['option'];
    return Object.keys(data).length === 1 && typeof optie === 'string' && id.startsWith('select.') && mag.keuzes.some((k) => k.entiteit === id && k.optie === optie);
  }
  return false;
}

/**
 * Alle smalle deuren waardoor SunArc naar Home Assistant schrijft, met in
 * gewone woorden wat erdoor mag. `SECURITY.md` noemt elke deur met precies deze
 * zin; een test houdt die twee gelijk, en deze lijst gelijk aan de toetsen in
 * `callService`. Een nieuwe deur zonder regel hier laat de test falen.
 */
export const SCHRIJFDEUREN: readonly { readonly toets: string; readonly en: string }[] = [
  { toets: 'isLightCall', en: 'Lights: `light.turn_on` and `light.turn_off` on `light.` entities only, never an area, device or label.' },
  { toets: 'isSceneCall', en: 'Scenes: `scene.turn_on` on one `scene.` entity.' },
  { toets: 'isCoverCall', en: 'Blinds and screens: open, close, stop, or a position from 0 to 100 on one `cover.` entity; no tilt, group or area.' },
  { toets: 'isUpdateCall', en: 'Its own update: `update.install` and `homeassistant.update_entity` on the update entity of the SunArc add-on itself.' },
  { toets: 'isNotifyCall', en: 'Notifications: `notify.mobile_app_…` with a title, a text and the fixed fields of the companion app.' },
  { toets: 'isTodoCall', en: 'Lists: `todo.add_item`, `todo.update_item` (done or not done) and `todo.remove_completed_items` on one `todo.` entity; single items cannot be deleted.' },
  { toets: 'isKnopCall', en: 'The climate bridge to an existing automation (add-on only): a number on an allowed `input_number`, or an allowed option on an allowed `input_select`.' },
  { toets: 'isHandCall', en: 'By hand, always with an end time: an air conditioner from the list to heat, a temperature, off, dry or fan only; a thermostat with its own schedule back to that schedule; climate outside the controller (like a garden house) to heat, off or one of its own presets; a smart plug from the list on or off.' },
  { toets: 'isRegelCall', en: 'Rooms you let SunArc control, only after you turned that on for the room and Home Assistant confirmed the way back: `climate.set_hvac_mode` and `climate.set_temperature` on the climate devices of those rooms, only modes the device knows and only within its range; and `climate.set_preset_mode` to `none`, to take a thermostat off Eco.' },
  { toets: 'isStartCall', en: 'Appliances waiting for sun: `button.press` on one start button from the list, or `select.select_option` with the one option that starts it on one select from the list.' },
  { toets: 'isLaadCall', en: 'Charging by hand, only on a charger you allowed: the charging current within its range, the charge switch, pause or resume; the Easee dynamic limit, pause and resume; or the mode of an evcc charge point.' },
];

/** Een scène aanzetten (besluit 100): één `scene.`-entiteit, verder niets. */
function isSceneCall(domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>): boolean {
  if (domain !== 'scene' || service !== 'turn_on') return false;
  if (Object.keys(data).length > 0 || Object.keys(target).some((k) => k !== 'entity_id')) return false;
  const id = target['entity_id'];
  return typeof id === 'string' && /^scene\.[a-z0-9_]+$/.test(id);
}

/**
 * Zet een http(s)- of ws(s)-URL om naar het websocket-eindpunt van HA.
 *
 * Bewust tolerant, want er zijn twee dingen die iemand redelijkerwijs invult:
 * de basis-URL die in de browser staat, of het eindpunt zelf. Beide horen te
 * werken; een dubbel aangeplakt pad is geen configuratiefout die je een
 * gebruiker moet laten uitzoeken.
 *
 * Sinds de add-on is er een derde vorm: de Supervisor proxyt Home Assistant op
 * `ws://supervisor/core/websocket` — wél een websocket-eindpunt, maar niet op
 * `/api/websocket`. Vandaar dat elk pad dat op `/websocket` eindigt met rust
 * wordt gelaten, in plaats van alleen dat ene.
 */
export function websocketUrl(base: string): string {
  const u = new URL(base);
  u.protocol = u.protocol === 'https:' || u.protocol === 'wss:' ? 'wss:' : 'ws:';
  const path = u.pathname.replace(/\/+$/, '');
  u.pathname = path.endsWith('/websocket') ? path : path + WS_PATH;
  u.search = '';
  u.hash = '';
  return u.toString();
}

export declare interface HaClient {
  /** Verbonden. Met `startNog` is Home Assistant nog aan het opstarten: dan ontbreken er nog standen, en volgt later `gestart`. */
  on(event: 'ready', listener: (states: HaEntityState[], startNog?: boolean) => void): this;
  /** Home Assistant is klaar met opstarten, met alle standen opnieuw opgehaald. */
  on(event: 'gestart', listener: (states: HaEntityState[]) => void): this;
  on(event: 'stateChanged', listener: (state: HaEntityState) => void): this;
  /** Een opdracht aan een klimaatapparaat (besluit 355). */
  on(event: 'klimaatOpdracht', listener: (opdracht: KlimaatOpdracht) => void): this;
  /** Een tik op een knop onder een melding van SunArc (besluit 432). */
  on(event: 'meldingKnop', listener: (wat: 'langer' | 'uit', id: string) => void): this;
  on(event: 'disconnected', listener: (reason: string) => void): this;
  on(event: 'error', listener: (error: Error) => void): this;
  /** De verwachting van de gevolgde weerentiteit (besluit 111): per dag, of per uur of halve dag als de entiteit geen dagen geeft. */
  on(event: 'registersVeranderd', listener: () => void): this;
  on(event: 'forecast', listener: (entityId: string | null, forecast: unknown[], soort: ForecastSoort) => void): this;
}

export class HaClient extends EventEmitter {
  readonly #options: Required<Omit<HaClientOptions, 'allowWrites' | 'allowLights' | 'allowScenes' | 'allowCovers' | 'allowAiTask' | 'allowListen' | 'allowUpdate' | 'allowNotify' | 'allowKnoppen' | 'allowHand' | 'allowRegel' | 'allowStart' | 'allowLaden' | 'allowTodo'>> & {
    allowUpdate: () => string | null;
    allowKnoppen: () => { readonly entiteiten: readonly string[]; readonly opties: readonly string[] };
    allowHand: () => HandMag;
    allowRegel: () => readonly RegelMag[];
    allowStart: () => StartMag;
    allowLaden: () => LaadMagDeur;
    allowNotify: boolean;
    allowWrites: boolean;
    allowLights: boolean;
    allowScenes: boolean;
    allowCovers: boolean;
    allowAiTask: boolean;
    allowListen: boolean;
    allowTodo: boolean;
  };
  #socket: WebSocket | null = null;
  #nextId = 1;
  #pending = new Map<number, Pending>();
  #subscriptionId: number | null = null;
  /** Het abonnement op opdrachten (besluit 355); null als Home Assistant het weigerde. */
  #opdrachtenId: number | null = null;
  #reconnectAttempt = 0;
  #closing = false;

  constructor(options: HaClientOptions) {
    super();
    this.#options = {
      url: options.url,
      token: options.token,
      allowWrites: options.allowWrites ?? false,
      allowLights: options.allowLights ?? false,
      allowScenes: options.allowScenes ?? false,
      allowCovers: options.allowCovers ?? false,
      allowUpdate: options.allowUpdate ?? (() => null),
      allowNotify: options.allowNotify ?? false,
      allowKnoppen: options.allowKnoppen ?? (() => ({ entiteiten: [], opties: [] })),
      allowHand: options.allowHand ?? (() => ({ klimaat: [], schakelaars: [] })),
      allowRegel: options.allowRegel ?? (() => []),
      allowStart: options.allowStart ?? (() => ({ knoppen: [], keuzes: [] })),
      allowLaden: options.allowLaden ?? (() => ({ stroom: [], schakelaars: [], knoppen: [], easee: [], selects: [] })),
      allowAiTask: options.allowAiTask ?? false,
      allowListen: options.allowListen ?? false,
      allowTodo: options.allowTodo ?? false,
      reconnectBaseMs: options.reconnectBaseMs ?? 1_000,
      antwoordMs: options.antwoordMs ?? ANTWOORD_MS,
      handdrukMs: options.handdrukMs ?? HANDDRUK_MS,
      pingMs: options.pingMs ?? PING_MS,
      opstartMs: options.opstartMs ?? OPSTART_MS,
      reconnectMaxMs: options.reconnectMaxMs ?? 60_000,
    };
  }

  get writesAllowed(): boolean {
    return this.#options.allowWrites;
  }

  get lightsAllowed(): boolean {
    return this.#options.allowLights;
  }

  get coversAllowed(): boolean {
    return this.#options.allowCovers;
  }

  connect(): void {
    this.#closing = false;
    this.#open();
  }

  close(): void {
    this.#closing = true;
    this.#geefOp?.('zelf gesloten');
    this.#socket = null;
  }

  /** Geeft de verbinding van nu op en verbindt opnieuw; doet niets als er geen is. */
  #geefOp: ((reden: string) => void) | null = null;
  /** De grens van de stap waar het verbinden nu is: de handdruk, of het inloggen. */
  #stap: NodeJS.Timeout | null = null;
  #pinger: NodeJS.Timeout | null = null;
  /** Wanneer er voor het laatst iets van Home Assistant kwam. */
  #laatsteBericht = 0;

  /** De volgende stap van het verbinden moet binnen de grens klaar zijn; zonder reden is hij klaar. */
  #wachtOpStap(reden: string | null): void {
    if (this.#stap) clearTimeout(this.#stap);
    this.#stap = reden == null ? null : setTimeout(() => this.#geefOp?.(reden), this.#options.handdrukMs);
    this.#stap?.unref?.();
  }

  #open(): void {
    const socket = new WebSocket(websocketUrl(this.#options.url));
    this.#socket = socket;
    /*
     * Eén keer per verbinding, en meteen. Niet wachten op 'close': is de andere
     * kant weg, dan kan die lang uitblijven. Wat een opgegeven verbinding daarna
     * nog stuurt, telt niet meer.
     */
    let voorbij = false;
    const voorbijNu = (reden: string) => {
      if (voorbij) return;
      voorbij = true;
      this.#geefOp = null;
      if (this.#socket === socket) this.#socket = null;
      this.#wachtOpStap(null);
      if (this.#pinger) clearInterval(this.#pinger);
      this.#pinger = null;
      this.#failPending('verbinding gesloten');
      // Een gesprek dat liep, is voorbij (besluit 150).
      for (const luister of this.#luisteraars.values()) luister({ type: 'error', data: { code: 'verbinding', message: 'verbinding met Home Assistant verbroken' } });
      this.#luisteraars.clear();
      this.#subscriptionId = null;
      this.#opdrachtenId = null;
      if (this.#closing) return;
      this.emit('disconnected', reden);
      this.#scheduleReconnect();
    };
    this.#geefOp = (reden) => {
      voorbijNu(reden);
      socket.close();
    };
    this.#wachtOpStap('geen handdruk van Home Assistant');
    socket.addEventListener('open', () => {
      if (!voorbij) this.#wachtOpStap('Home Assistant rondt het inloggen niet af');
    });

    socket.addEventListener('message', (event) => {
      if (voorbij) return;
      this.#laatsteBericht = Date.now();
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      void this.#handle(msg);
    });

    socket.addEventListener('close', () => voorbijNu('socket gesloten'));

    socket.addEventListener('error', () => {
      // Na een fout is de verbinding altijd voorbij. Niet op 'close' wachten: is Home Assistant niet te bereiken,
      // zoals tijdens een herstart, dan geeft Node alleen 'error'. Dan kwam er nooit een volgende poging.
      if (voorbij) return;
      this.#emitError(new Error('websocketfout'));
      this.#geefOp?.('geen verbinding met Home Assistant');
    });
  }

  /**
   * Vraagt steeds of Home Assistant er nog is. Elk bericht telt als antwoord,
   * ook een fout of een nieuwe stand: het gaat erom dat er iets komt.
   */
  #houdInDeGaten(): void {
    if (this.#pinger) clearInterval(this.#pinger);
    const socket = this.#socket;
    let gemist = 0;
    let bezig = false;
    this.#pinger = setInterval(() => {
      if (bezig) return;
      bezig = true;
      const gevraagd = Date.now();
      void this.#command({ type: 'ping' })
        .then(() => true, () => this.#laatsteBericht >= gevraagd)
        .then((leeft) => {
          bezig = false;
          if (this.#socket !== socket) return;
          gemist = leeft ? 0 : gemist + 1;
          if (gemist >= PING_GEMIST) this.#geefOp?.('Home Assistant antwoordt niet meer');
        });
    }, this.#options.pingMs);
    this.#pinger.unref?.();
  }

  /** Is Home Assistant nog aan het opstarten? Null als hij geen antwoord geeft. */
  async #startNog(): Promise<boolean | null> {
    try {
      const config = (await this.#command({ type: 'get_config' })) as { readonly state?: unknown } | null;
      return config?.state === 'NOT_RUNNING' || config?.state === 'STARTING';
    } catch {
      return null;
    }
  }

  /**
   * Meldt `gestart` als Home Assistant klaar is met opstarten, zolang deze
   * verbinding er is. Met alle standen opnieuw: wat tussen het ophalen en het
   * abonnement veranderde, is anders gemist.
   */
  async #wachtOpStart(socket: WebSocket): Promise<void> {
    let states: HaEntityState[] | null = null;
    while (states == null) {
      await new Promise<void>((klaar) => {
        setTimeout(klaar, this.#options.opstartMs).unref?.();
      });
      if (this.#socket !== socket) return;
      if ((await this.#startNog()) !== false) continue;
      if (this.#socket !== socket) return;
      try {
        states = ((await this.#command({ type: 'get_states' })) as HaEntityState[]).map(zonderHangendeActie);
      } catch (error) {
        this.#emitError(error as Error);
      }
    }
    if (this.#socket !== socket) return;
    try {
      this.emit('gestart', states);
    } catch (error) {
      this.#emitError(error as Error);
    }
  }

  #scheduleReconnect(): void {
    this.#reconnectAttempt += 1;
    const delay = Math.min(
      this.#options.reconnectMaxMs,
      this.#options.reconnectBaseMs * 2 ** (this.#reconnectAttempt - 1),
    );
    setTimeout(() => {
      // Nooit twee verbindingen naast elkaar, ook niet als er intussen zelf verbonden is.
      if (!this.#closing && this.#socket == null) this.#open();
    }, delay).unref?.();
  }

  async #handle(msg: Record<string, unknown>): Promise<void> {
    switch (msg['type']) {
      case 'auth_required':
        this.#send({ type: 'auth', access_token: this.#options.token });
        return;

      case 'auth_invalid':
        this.#emitError(
          new Error(
            'Home Assistant weigerde het token. Controleer HA_TOKEN — een ' +
              'long-lived access token maak je in je profiel, onderaan de pagina.',
          ),
        );
        this.#closing = true;
        this.#geefOp?.('token geweigerd');
        return;

      case 'auth_ok': {
        const socket = this.#socket;
        // Vanaf hier heeft elke vraag zijn eigen grens.
        this.#wachtOpStap(null);
        let states: HaEntityState[];
        // Vóór de standen: draait hij nu, dan zijn de standen daarna compleet. Zegt hij het niet, dan niet wachten.
        const startNog = (await this.#startNog()) === true;
        if (this.#socket !== socket) return;
        try {
          states = ((await this.#command({
            type: 'get_states',
          })) as HaEntityState[]).map(zonderHangendeActie);
          this.#subscriptionId = await this.#subscribe();
        } catch (error) {
          this.#emitError(error as Error);
          // Home Assistant start nog. Zonder standen is de verbinding niets waard, en vanzelf vraagt niemand ze opnieuw.
          if (socket != null && this.#socket === socket) this.#geefOp?.('Home Assistant gaf de standen niet');
          return;
        }
        if (this.#socket !== socket) return;
        // Pas nu is het gelukt: mislukt het begin steeds, dan wacht hij steeds langer.
        this.#reconnectAttempt = 0;
        this.#houdInDeGaten();
        // Een fout in wie luistert, is geen reden om opnieuw te verbinden.
        try {
          // Ook de opdrachten aan klimaatapparaten (besluit 355). Alleen een
          // beheerder mag dat volgen; weigert Home Assistant, dan herkent de
          // schaduw geen bijstellingen, en verder loopt alles door.
          const opdrachten = this.#nextId;
          this.#opdrachtenId = opdrachten;
          void this.#command({ type: 'subscribe_events', event_type: 'call_service' }).catch((e: Error) => {
            if (this.#opdrachtenId === opdrachten) this.#opdrachtenId = null;
            this.#emitError(new Error(`opdrachten volgen lukt niet: ${e.message}`));
          });
          // De knoppen onder een melding (besluit 432). Weigert Home Assistant dat, dan doen alleen de knoppen niets.
          const knoppen = this.#nextId;
          this.#knoppenId = knoppen;
          void this.#command({ type: 'subscribe_events', event_type: 'mobile_app_notification_action' }).catch(() => {
            if (this.#knoppenId === knoppen) this.#knoppenId = null;
          });
          // Een andere naam, een andere kamer of iets nieuws: dan leest de dienst de lijsten van Home Assistant opnieuw.
          this.#registerIds.clear();
          for (const event_type of REGISTER_WIJZIGINGEN) {
            const id = this.#nextId;
            this.#registerIds.add(id);
            void this.#command({ type: 'subscribe_events', event_type }).catch(() => this.#registerIds.delete(id));
          }
          // Na een herverbinding opnieuw de verwachting volgen, als dat gevraagd was.
          this.#forecastSub = null;
          if (this.#forecastEntity) void this.#followForecast().catch((e: Error) => this.#emitError(e));
          this.emit('ready', states, startNog);
        } catch (error) {
          this.#emitError(error as Error);
        }
        if (startNog && socket != null) void this.#wachtOpStart(socket);
        return;
      }

      case 'pong':
      case 'result': {
        const id = msg['id'] as number;
        const pending = this.#pending.get(id);
        if (!pending) return;
        this.#pending.delete(id);
        if (msg['type'] === 'pong' || msg['success'] === true) pending.resolve(msg['result']);
        else {
          const err = msg['error'] as { message?: string } | undefined;
          pending.reject(new Error(err?.message ?? 'onbekende fout van HA'));
        }
        return;
      }

      case 'event': {
        // Een bericht van MQTT (besluit 221): zoals het binnenkomt.
        const ruw = this.#ruw.get(msg['id'] as number);
        if (ruw) {
          ruw(msg['event']);
          return;
        }
        // Een spraakopdracht (besluit 150): de gebeurtenissen gaan naar wie luistert.
        const luister = this.#luisteraars.get(msg['id'] as number);
        if (luister) {
          const ev = msg['event'] as { type?: string; data?: Record<string, unknown> } | undefined;
          luister({ type: String(ev?.type ?? ''), data: ev?.data ?? {} });
          if (ev?.type === 'run-end') this.#luisteraars.delete(msg['id'] as number);
          return;
        }
        // De verwachting van een weerentiteit (besluit 111): alleen lezen.
        if (this.#forecastSub != null && msg['id'] === this.#forecastSub) {
          const ev = msg['event'] as { type?: unknown; forecast?: unknown } | undefined;
          const soort: ForecastSoort = ev?.type === 'hourly' || ev?.type === 'twice_daily' ? ev.type : 'daily';
          if (Array.isArray(ev?.forecast)) this.emit('forecast', this.#forecastEntity, ev.forecast, soort);
          return;
        }
        if (typeof msg['id'] === 'number' && this.#registerIds.has(msg['id'])) {
          this.emit('registersVeranderd');
          return;
        }
        if (this.#opdrachtenId != null && msg['id'] === this.#opdrachtenId) {
          const opdracht = klimaatOpdrachtUit(msg['event']);
          if (opdracht) this.emit('klimaatOpdracht', opdracht);
          return;
        }
        if (this.#knoppenId != null && msg['id'] === this.#knoppenId) {
          const m = MELDING_KNOP.exec(String((msg['event'] as { data?: { action?: unknown } } | undefined)?.data?.action ?? ''));
          if (m) this.emit('meldingKnop', m[1] === 'LANGER' ? 'langer' : 'uit', m[2]!);
          return;
        }
        if (msg['id'] !== this.#subscriptionId) return;
        const event = msg['event'] as StateChangedEvent | undefined;
        if (event?.event_type !== 'state_changed') return;
        const next = event.data.new_state;
        if (next) this.emit('stateChanged', zonderHangendeActie(next));
        return;
      }

      default:
        return;
    }
  }

  /** Het abonnement op de knoppen onder een melding. */
  #knoppenId: number | null = null;

  /** De abonnementen op wijzigingen in de lijsten van Home Assistant. */
  readonly #registerIds = new Set<number>();

  /** De weerentiteit waarvan de dienst de verwachting volgt, en het abonnement erop. */
  #forecastEntity: string | null = null;
  #forecastSub: number | null = null;

  /**
   * Volgt de dagverwachting van een weerentiteit (besluit 111). Home Assistant
   * geeft die alleen via een abonnement (`weather/subscribe_forecast`); dat is
   * lezen, net als de toestanden. Null stopt het volgen. Elke nieuwe
   * verwachting komt als `forecast` (entiteit, lijst).
   */
  async followForecast(entityId: string | null): Promise<void> {
    if (entityId != null && !/^weather\.[a-z0-9_]+$/.test(entityId)) throw new Error(`geen weerentiteit: ${entityId}`);
    if (entityId === this.#forecastEntity && this.#forecastSub != null) return;
    if (this.#forecastSub != null) {
      const oud = this.#forecastSub;
      this.#forecastSub = null;
      await this.#command({ type: 'unsubscribe_events', subscription: oud }).catch(() => {});
    }
    this.#forecastEntity = entityId;
    if (entityId) await this.#followForecast();
  }

  async #followForecast(): Promise<void> {
    // Niet elke weerentiteit geeft dagen: OpenWeatherMap geeft er soms alleen uren (logboek bij issue 149 t/m 153).
    // Dan de halve dagen, en anders de uren; de dienst maakt daar zelf dagen van.
    let fout: unknown = null;
    for (const soort of ['daily', 'twice_daily', 'hourly'] as const) {
      const id = this.#nextId;
      this.#forecastSub = id;
      try {
        await this.#command({ type: 'weather/subscribe_forecast', entity_id: this.#forecastEntity, forecast_type: soort });
        return;
      } catch (e) {
        fout = e;
        if (this.#forecastSub === id) this.#forecastSub = null;
        if (!/not support/i.test((e as Error).message ?? '')) break;
      }
    }
    // Een mislukte poging telt als gevolgd: niet elke minuut opnieuw proberen en het logboek vullen.
    this.#forecastSub ??= -1;
    throw fout;
  }

  async #subscribe(): Promise<number> {
    const id = this.#nextId;
    await this.#command({ type: 'subscribe_events', event_type: 'state_changed' });
    return id;
  }

  #command(payload: Record<string, unknown>): Promise<unknown> {
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      // Zonder verbinding meteen nee: eerst ging de vraag stil verloren en kwam er nooit antwoord.
      if (this.#socket?.readyState !== WebSocket.OPEN) {
        reject(new Error('geen verbinding met Home Assistant'));
        return;
      }
      const grens = setTimeout(() => {
        if (this.#pending.delete(id)) reject(new Error('Home Assistant antwoordde niet op tijd'));
      }, this.#options.antwoordMs);
      grens.unref?.();
      this.#pending.set(id, {
        resolve: (v) => {
          clearTimeout(grens);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(grens);
          reject(e);
        },
      });
      this.#send({ ...payload, id });
    });
  }

  /** Wie naar een spraakopdracht luistert, per opdracht-id (besluit 150). */
  readonly #luisteraars = new Map<number, (event: SpraakEvent) => void>();
  /** Wie een gebeurtenis zoals hij binnenkomt wil, per opdracht-id: een bericht van MQTT (besluit 221). */
  readonly #ruw = new Map<number, (event: unknown) => void>();

  /**
   * De groepen van Zigbee2MQTT (besluit 221). Zigbee2MQTT zet een groep in Home
   * Assistant als gewone lamp, zonder zijn lampen; die staan in het bericht dat
   * Zigbee2MQTT op `<basis>/bridge/groups` bewaart. Home Assistant geeft dat
   * door met `mqtt/subscribe`. Alleen lezen: luisteren, het eerste bericht, en
   * weer opzeggen. Leeg zonder MQTT, zonder Zigbee2MQTT of zonder bericht.
   */
  async leesZigbeeGroepen(onderwerp = 'zigbee2mqtt/bridge/groups', wachtMs = 4000): Promise<ZigbeeGroep[]> {
    if (!/^[\w/-]{1,120}$/.test(onderwerp)) throw new Error(`geen onderwerp: ${onderwerp}`);
    const id = this.#nextId;
    const bericht = new Promise<unknown>((resolve) => {
      const grens = setTimeout(() => resolve(null), wachtMs);
      grens.unref?.();
      this.#ruw.set(id, (ev) => {
        clearTimeout(grens);
        resolve(ev);
      });
    });
    try {
      await this.#command({ type: 'mqtt/subscribe', topic: onderwerp });
    } catch {
      this.#ruw.delete(id);
      return [];
    }
    const ev = await bericht;
    this.#ruw.delete(id);
    void this.#command({ type: 'unsubscribe_events', subscription: id }).catch(() => {});
    return zigbeeGroepenUit(ev);
  }

  /**
   * Laat Home Assistant geluid uitschrijven (besluit 150). Begint bij het
   * wekwoord of meteen bij de spraak, en stopt altijd na het uitschrijven: de
   * gespreksagent en het schakelen van Home Assistant komen er niet aan te pas.
   * Het geluid is ruwe PCM, 16 kHz, 16 bit, mono; `end` zegt dat het klaar is.
   */
  async listen(opts: {
    readonly start: 'wake_word' | 'stt';
    readonly pipeline: string | null;
    readonly onEvent: (event: SpraakEvent) => void;
  }): Promise<Gesprek> {
    if (!this.#options.allowListen) throw new Error('Luisteren staat uit: assist_pipeline/run is niet verstuurd.');
    if (opts.start !== 'wake_word' && opts.start !== 'stt') throw new Error(`geen begin: ${String(opts.start)}`);
    if (opts.pipeline != null && !/^[A-Za-z0-9_-]{1,64}$/.test(opts.pipeline)) throw new Error(`geen spraakassistent: ${opts.pipeline}`);
    const id = this.#nextId;
    let handler: number | null = null;
    let klaar = false;
    const wachtrij: Uint8Array[] = [];
    const stuur = (stuk: Uint8Array) => {
      const socket = this.#socket;
      if (handler == null || !socket || socket.readyState !== WebSocket.OPEN) return;
      const bericht = new Uint8Array(stuk.length + 1);
      bericht[0] = handler;
      bericht.set(stuk, 1);
      socket.send(bericht);
    };
    this.#luisteraars.set(id, (event) => {
      if (event.type === 'run-start') {
        const h = (event.data['runner_data'] as { stt_binary_handler_id?: unknown } | undefined)?.stt_binary_handler_id;
        if (typeof h === 'number') {
          handler = h;
          for (const stuk of wachtrij.splice(0)) stuur(stuk);
          if (klaar) stuur(new Uint8Array(0));
        }
      }
      opts.onEvent(event);
    });
    try {
      await this.#command({
        type: 'assist_pipeline/run',
        start_stage: opts.start,
        end_stage: 'stt',
        // Het wekwoord mag lang op zich laten wachten; daarna begint de pagina opnieuw.
        // Wanneer je klaar bent met praten, zegt de dienst (besluit 208): Home Assistant
        // stopte na 0,7 seconde stilte, ook midden in een zin. Dus `no_vad`, en `end`.
        input: opts.start === 'wake_word' ? { sample_rate: 16000, timeout: 280, noise_suppression_level: 1, no_vad: true } : { sample_rate: 16000, noise_suppression_level: 1, no_vad: true },
        timeout: 300,
        ...(opts.pipeline ? { pipeline: opts.pipeline } : {}),
      });
    } catch (error) {
      this.#luisteraars.delete(id);
      throw error;
    }
    return {
      send: (stuk) => {
        if (klaar || stuk.length === 0) return;
        if (handler == null) wachtrij.push(stuk.slice());
        else stuur(stuk);
      },
      end: () => {
        if (klaar) return;
        klaar = true;
        stuur(new Uint8Array(0));
      },
      stop: () => {
        klaar = true;
        if (this.#luisteraars.delete(id)) void this.#command({ type: 'unsubscribe_events', subscription: id }).catch(() => {});
      },
    };
  }

  #send(payload: Record<string, unknown>): void {
    const socket = this.#socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(payload));
  }

  /**
   * Zendt een fout uit, maar alleen wanneer er iemand luistert.
   *
   * Een EventEmitter die 'error' uitzendt zonder luisteraar legt het hele
   * proces om. Voor een dienst die maanden moet doorlopen naast een draaiend
   * huis is dat het verkeerde gedrag: een losgeraakte websocket hoort tot een
   * herverbinding te leiden, niet tot een crash.
   */
  #emitError(error: Error): void {
    if (this.listenerCount('error') > 0) this.emit('error', error);
    else console.error(`[HaClient] ${error.message}`);
  }

  #failPending(reason: string): void {
    for (const pending of this.#pending.values()) {
      pending.reject(new Error(reason));
    }
    this.#pending.clear();
  }

  /**
   * Stelt Home Assistant een leesvraag.
   *
   * Bedoeld voor de registers waarmee de onboarding een installatie ontdekt:
   * gebieden, apparaten, entiteiten, en de basisinstellingen waarin de
   * tijdzone staat.
   *
   * De lijst hieronder is een witte lijst en geen gemak. `callService` werpt
   * zolang `allowWrites` uit staat (besluit 15), en dat zou weinig waard zijn
   * als er daarnaast een gat bestaat waar elk willekeurig commando doorheen
   * kan. Wie hier iets wil toevoegen, voegt het bewust toe.
   */
  async query<T>(type: string, fields: Record<string, unknown> = {}): Promise<T> {
    if (!READ_COMMANDS.has(type)) {
      throw new Error(
        `"${type}" staat niet op de lijst van leesopdrachten. ` +
          `Toegestaan zijn: ${[...READ_COMMANDS].join(', ')}.`,
      );
    }
    if (Object.keys(fields).length > 0 && !READ_WITH_FIELDS.has(type)) {
      throw new Error(`"${type}" krijgt geen velden mee.`);
    }
    // De velden komen eerst, zodat ze `type` en `id` nooit kunnen overschrijven.
    return (await this.#command({ ...fields, type })) as T;
  }

  /**
   * Roept een dienst aan in Home Assistant. Werpt zolang `allowWrites` uit
   * staat — in schaduwmodus is dat de bedoeling. De uitzonderingen zijn smal:
   * licht (`isLightCall`), scènes (`isSceneCall`) en schermen voor de bewoner
   * (`isCoverCall`).
   */
  async callService(
    domain: string,
    service: string,
    data: Record<string, unknown>,
    target: Record<string, unknown>,
  ): Promise<void> {
    const allowed =
      this.#options.allowWrites ||
      (this.#options.allowLights && isLightCall(domain, service, data, target)) ||
      (this.#options.allowScenes && isSceneCall(domain, service, data, target)) ||
      (this.#options.allowCovers && isCoverCall(domain, service, data, target)) ||
      isUpdateCall(domain, service, data, target, this.#options.allowUpdate()) ||
      (this.#options.allowNotify && isNotifyCall(domain, service, data, target)) ||
      (this.#options.allowTodo && isTodoCall(domain, service, data, target)) ||
      isKnopCall(domain, service, data, target, this.#options.allowKnoppen()) ||
      isHandCall(domain, service, data, target, this.#options.allowHand()) ||
      isRegelCall(domain, service, data, target, this.#options.allowRegel()) ||
      isStartCall(domain, service, data, target, this.#options.allowStart()) ||
      isLaadCall(domain, service, data, target, this.#options.allowLaden());
    if (!allowed) {
      throw new Error(
        `Schrijven staat uit: ${domain}.${service} is niet verstuurd. ` +
          'Zet allowWrites expliciet aan om deze adapter te laten schakelen.',
      );
    }
    await this.#command({
      type: 'call_service',
      domain,
      service,
      service_data: data,
      target,
    });
  }

  /**
   * Vraagt een AI-taak van Home Assistant om een tekst (besluit 148). Werpt
   * zonder `allowAiTask`, en voor alles wat geen gewone opdracht aan één
   * `ai_task.`-entiteit is. Geeft terug wat de taak antwoordt (`data`): een
   * tekst, of een object met de gevraagde velden.
   */
  async generateData(entityId: string, instructions: string, structure?: Readonly<Record<string, AiTaskField>>): Promise<unknown> {
    if (!this.#options.allowAiTask) throw new Error('Een AI-taak vragen staat uit: ai_task.generate_data is niet verstuurd.');
    if (!/^ai_task\.[a-z0-9_]+$/.test(entityId)) throw new Error(`geen AI-taak: ${entityId}`);
    if (typeof instructions !== 'string' || instructions.trim() === '' || instructions.length > AI_TASK_MAX) {
      throw new Error(`een opdracht is 1 tot ${AI_TASK_MAX} tekens`);
    }
    const data: Record<string, unknown> = { task_name: 'smart_climate', entity_id: entityId, instructions };
    if (structure) {
      for (const [naam, veld] of Object.entries(structure)) {
        if (!/^[a-z_]{1,32}$/.test(naam) || typeof veld.description !== 'string') throw new Error(`geen geldig veld: ${naam}`);
      }
      data['structure'] = Object.fromEntries(
        Object.entries(structure).map(([naam, veld]) => [naam, { description: veld.description, required: veld.required === true, selector: { text: {} } }]),
      );
    }
    const result = (await this.#command({ type: 'call_service', domain: 'ai_task', service: 'generate_data', service_data: data, return_response: true })) as {
      response?: { data?: unknown };
    } | null;
    return result?.response?.data ?? null;
  }

  /**
   * De afspraken van agenda's tussen twee momenten (besluit 216), met
   * `calendar.get_events`: alleen lezen, er verandert niets.
   */
  async leesAgendas(ids: readonly string[], vanMs: number, totMs: number): Promise<HaAntwoord> {
    if (!ids.length || ids.some((id) => !/^calendar\.[a-z0-9_]+$/.test(id))) throw new Error('geen agenda');
    const r = (await this.#command({
      type: 'call_service',
      domain: 'calendar',
      service: 'get_events',
      service_data: { start_date_time: new Date(vanMs).toISOString(), end_date_time: new Date(totMs).toISOString() },
      target: { entity_id: [...ids] },
      return_response: true,
    })) as { response?: HaAntwoord } | null;
    return r?.response ?? null;
  }

  /** Wat er op lijsten staat (besluit 216), met `todo.get_items`: alleen lezen. */
  async leesLijsten(ids: readonly string[]): Promise<HaAntwoord> {
    if (!ids.length || ids.some((id) => !/^todo\.[a-z0-9_]+$/.test(id))) throw new Error('geen lijst');
    const r = (await this.#command({
      type: 'call_service',
      domain: 'todo',
      service: 'get_items',
      service_data: { status: ['needs_action', 'completed'] },
      target: { entity_id: [...ids] },
      return_response: true,
    })) as { response?: HaAntwoord } | null;
    return r?.response ?? null;
  }
}

/** Een groep van Zigbee2MQTT: zijn nummer, naam en de IEEE-adressen van zijn lampen (besluit 221). */
export interface ZigbeeGroep {
  readonly id: number;
  readonly naam: string;
  readonly leden: readonly string[];
}

/** Het bericht `bridge/groups` van Zigbee2MQTT, zoals Home Assistant het doorgeeft, als groepen. */
export function zigbeeGroepenUit(ev: unknown): ZigbeeGroep[] {
  const payload = (ev as { payload?: unknown } | null)?.payload;
  let lijst: unknown;
  try {
    lijst = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch {
    return [];
  }
  if (!Array.isArray(lijst)) return [];
  return lijst.flatMap((g) => {
    const x = g as { id?: unknown; friendly_name?: unknown; members?: unknown };
    if (typeof x.id !== 'number' || !Array.isArray(x.members)) return [];
    const leden = x.members.map((m) => (m as { ieee_address?: unknown })?.ieee_address).filter((a): a is string => typeof a === 'string' && /^0x[0-9a-f]{16}$/i.test(a));
    return [{ id: x.id, naam: typeof x.friendly_name === 'string' ? x.friendly_name : `Groep ${x.id}`, leden: [...new Set(leden)] }];
  });
}

/** Een gebeurtenis van een spraakopdracht, zoals Home Assistant hem stuurt (besluit 150). */
export interface SpraakEvent {
  readonly type: string;
  readonly data: Record<string, unknown>;
}

/** Iets dat Home Assistant teruggeeft op een vraag zonder dat er iets verandert, of null. */
export type HaAntwoord = Readonly<Record<string, unknown>> | null;
/** Hoe een weerentiteit zijn verwachting geeft: per dag, per halve dag of per uur. */
export type ForecastSoort = 'daily' | 'twice_daily' | 'hourly';

/** Een lopende spraakopdracht: geluid erin, klaar, of stoppen. */
export interface Gesprek {
  readonly send: (pcm: Uint8Array) => void;
  readonly end: () => void;
  readonly stop: () => void;
}

/** Hoe lang een opdracht aan een AI-taak mag zijn (besluit 148). */
/** Het brein (besluit 213) stuurt de situatie en het gesprek mee: dan is 6000 te krap. */
export const AI_TASK_MAX = 12_000;

/** Een veld in het antwoord van een AI-taak: altijd tekst. */
export interface AiTaskField {
  readonly description: string;
  readonly required?: boolean;
}
