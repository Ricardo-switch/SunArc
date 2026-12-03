/*
 * De thuisbatterij, de auto's en de laadpalen (besluit 182, schets
 * Thuis-Tel-Kaarten; meerdere sinds besluit 259): wat de app ervan laat zien,
 * alleen lezen. Tot besluit 182 sloeg de app ze bewust over, bij de batterijen
 * van kleine apparaten (besluit 127); nu krijgen ze een eigen kaart op Thuis
 * en bij Apparaten, als het huis ze heeft.
 *
 * Home Assistant kent geen vaste soort voor een thuisbatterij, een auto of een
 * laadpaal. Herkennen gaat daarom per apparaat, per rol, op wat het meet en
 * wie het levert (docs/auto-en-laadpaal.md):
 *
 *  - **een auto:** een apparaat met een actieradius (`distance`), of van een
 *    koppeling voor auto's (Tesla, Volkswagen, Kia, Nissan, ...);
 *  - **een laadpaal:** een apparaat van een koppeling voor laadpalen (Easee,
 *    Zaptec, Wallbox, ...). Zonder auto in Home Assistant is de laadpaal de
 *    auto: hij weet of er een auto aan hangt en of die laadt;
 *  - **evcc:** de laadpunten van evcc (HACS). Die regelen zelf het laden; ze
 *    tellen niet als auto of laadpaal, maar de app zegt dat evcc er is;
 *  - **een thuisbatterij:** een apparaat met een lading in procenten dat
 *    energie opslaat (`energy_storage`), of van een koppeling of een type
 *    voor thuisbatterijen (Powerwall, Sessy, Marstek, ...), en geen auto.
 *
 * Wat de app vond, kan de bewoner bij Energie › Auto en laadpaal uitzetten,
 * en hij kan zelf een ander apparaat kiezen als auto of laadpaal (besluit
 * 259, stap 1). Per auto vult hij de accu in, aan welke laadpaal hij laadt en
 * waar hij in de tekening staat; dat staat in `aansluiting.json`.
 *
 * Wat een batterij doet, volgt uit het vermogen: wat er naar de batterij gaat
 * is laden, wat eruit komt is leveren. Niet elke koppeling telt even: een
 * vermogen met "discharge" of "ontlaad" in de naam is leveren, en een paar
 * merken tellen omgekeerd (`LEVEREN_POSITIEF`). Weet de app het niet zeker,
 * dan zegt hij alleen het percentage.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';

export interface Thuisbatterij {
  readonly id: string;
  readonly naam: string;
  /** De lading in procenten, of null als het apparaat het niet zegt. */
  readonly pct: number | null;
  /** Het vermogen in watt: positief is laden, negatief is leveren aan het huis. */
  readonly vermogenW: number | null;
  readonly stand: 'laadt' | 'levert' | 'rust' | null;
  /*
   * Met de maat in kWh (besluit 275), alleen als de bewoner hem invulde.
   */
  /** De maat in kWh; bij meer accu's samen. */
  readonly maatKWh?: number;
  /** Hoeveel kWh er nu in zit. */
  readonly nogKWh?: number | null;
  /** Hoe laat hij vol is bij dit vermogen (ISO), als hij laadt. */
  readonly volOm?: string | null;
  /** Hoeveel uur hij het huis nog kan voeden bij dit vermogen, als hij levert. */
  readonly urenNog?: number | null;
}

/** Waar een auto in de tekening staat (besluit 259, idee 123). */
export const AUTO_PLEKKEN = ['oprit', 'carport', 'garage'] as const;
export type AutoPlek = (typeof AUTO_PLEKKEN)[number];
export type LaadRol = 'auto' | 'laadpaal';

export interface Auto {
  readonly id: string;
  readonly naam: string;
  readonly pct: number | null;
  /** Of er een kabel in zit; null als niets het meet. */
  readonly aangesloten: boolean | null;
  readonly laadt: boolean | null;
  /** Het laadvermogen in watt, of null. */
  readonly vermogenW: number | null;
  /** Het bereik in kilometers, of null. */
  readonly bereikKm: number | null;
  /** Waar hij in de tekening staat, als de bewoner het koos; null: zoals de indeling zegt. */
  readonly plek: AutoPlek | null;
  /**
   * Waar zijn laadpaal staat (issue 164): de keuze bij die laadpaal, of null.
   * Een auto aan de kabel staat in de tekening bij zijn paal.
   */
  readonly paalPlek: AutoPlek | null;
  /** De accu in kWh, als de bewoner hem invulde. */
  readonly accuKWh: number | null;
  /** De laadpaal waar hij aan laadt, of null. */
  readonly laadpaal: string | null;
  /*
   * Voor de pagina Auto (besluit 259, stap 2): alleen wat Home Assistant
   * meet, of wat er eerlijk uit volgt.
   */
  /** De naam van de laadpaal, of null zonder laadpaal. */
  readonly paalNaam: string | null;
  /** De laagste en hoogste stroom van de laadpaal in A, als hij die kent. */
  readonly paalStroomA: { readonly min: number; readonly max: number } | null;
  /** De laadgrens in procenten, zoals ingesteld in de auto of de laadpaal, of anders zelf gekozen. */
  readonly laadgrens: number | null;
  /** Waar als de laadgrens zelf gekozen is, omdat de auto en de laadpaal hem niet doorgeven. */
  readonly laadgrensZelf?: boolean;
  /** De stroom per fase in A, gemeten; null als niets het meet. */
  readonly stroomA: readonly number[] | null;
  /** Hoe laat hij op de laadgrens is (ISO): van de auto zelf, of berekend uit de accu en het vermogen. */
  readonly volOm: string | null;
  /** Of de auto thuis is, uit zijn plek in Home Assistant; null als niets het zegt. */
  readonly thuis: boolean | null;
  /** Sinds wanneer de kabel erin zit (ISO), of sinds wanneer de auto weg is. */
  readonly kabelSinds: string | null;
  readonly wegSinds: string | null;
  /** Wat de laadpaal zegt bij een fout, zoals "error" of "faulted"; null zonder fout (stap 6). */
  readonly fout: string | null;
  /*
   * Ronde Energie: meer uit wat de auto en de laadpaal al meten.
   */
  /** Wanneer de auto zich laatst meldde (ISO), als hij dat zegt; zijn lading kan van toen zijn. */
  readonly gemetenOm?: string | null;
  /** De kabel zit erin, maar de laadpaal wacht op een pasje of de app. */
  readonly wachtOpPasje?: boolean;
  /** Sinds wanneer de laadpaal geen verbinding heeft (ISO); weg als hij die wel heeft. */
  readonly paalOfflineSinds?: string;
  /** Wat een regelaar bij de laadpaal per fase toelaat in A, zoals de Zaptec Sense; null als niets het zegt. */
  readonly toegestaanA?: readonly number[] | null;
}

/**
 * Energie › Thuisaccu (besluit 271, issue 145): per accu welke sensor wat is.
 * Weg of null: wat de app zelf vond. Elk is een entiteit uit Home Assistant.
 */
export interface AccuInstelling {
  /** De lading in procenten. */
  readonly lading?: string | null;
  /** Het vermogen van nu, in W of kW. */
  readonly vermogen?: string | null;
  /** Wat plus betekent bij het vermogen: laden (zoals de meeste) of leveren (zoals een Powerwall). */
  readonly teken?: AccuTeken | null;
  /** Hoeveel hij in totaal laadde en leverde, in kWh. */
  readonly geladen?: string | null;
  readonly geleverd?: string | null;
  /** De maat in kWh, zoals in de papieren van de accu (besluit 275). */
  readonly maatKWh?: number | null;
}

export const ACCU_TEKENS = ['laden', 'leveren'] as const;
export type AccuTeken = (typeof ACCU_TEKENS)[number];
export const ACCU_ROLLEN = ['lading', 'vermogen', 'geladen', 'geleverd'] as const;
export type AccuRol = (typeof ACCU_ROLLEN)[number];

/** De keuzes bij Energie › Thuisaccu (besluit 271), in `aansluiting.json`. */
export interface AccuKeuze {
  /** Per apparaat aan of uit; weg is aan, voor wat de app vond. */
  readonly aan: Readonly<Record<string, boolean>>;
  /** Apparaten die de bewoner zelf als accu koos, zoals een apparaat van Homey. */
  readonly zelf: readonly string[];
  readonly instelling: Readonly<Record<string, AccuInstelling>>;
}

/** Een accu op de pagina Energie › Thuisaccu (besluit 271). */
export interface AccuApparaat {
  readonly id: string;
  readonly naam: string;
  readonly merk: string | null;
  readonly aan: boolean;
  /** Zelf gekozen: de app vond hem niet vanzelf. */
  readonly zelf: boolean;
  /** Welke sensor nu welke rol heeft: gekozen, of wat de app zelf vond. */
  readonly sensoren: Readonly<Record<AccuRol, string | null>>;
  /** Welke rollen de bewoner zelf koos. */
  readonly gekozen: readonly AccuRol[];
  readonly teken: AccuTeken;
  /** Apart laden en ontladen, zoals een Huawei: dan doet het teken er niet toe. */
  readonly ontlaadVermogen: string | null;
  /** Wat hij nu doet, met het teken toegepast: plus is laden. */
  readonly pct: number | null;
  readonly vermogenW: number | null;
  /** De maat in kWh, als de bewoner hem invulde (besluit 275). */
  readonly maatKWh: number | null;
}

/** Een sensor om uit te kiezen bij Energie › Thuisaccu: een lading, een vermogen of een totaal in kWh. */
export interface AccuSensor {
  readonly id: string;
  readonly naam: string;
  readonly soort: 'lading' | 'vermogen' | 'energie';
  /** Het apparaat waar hij onder staat, of null. */
  readonly apparaat: string | null;
  readonly staat: number | null;
  readonly eenheid: string;
}

/** Energie › Thuisaccu (besluit 271): wat gevonden is, en wat er te kiezen is. */
export interface AccuView {
  readonly apparaten: readonly AccuApparaat[];
  /** Andere apparaten die een lading of een vermogen met energie meten, om zelf te kiezen. */
  readonly kandidaten: readonly { readonly id: string; readonly naam: string }[];
  readonly sensoren: readonly AccuSensor[];
}

export interface Opslag {
  /** De thuisaccu, of bij meer accu's ze samen (besluit 275); null zonder. */
  readonly batterij: Thuisbatterij | null;
  /** Bij meer dan één accu: elk apart (besluit 275). */
  readonly batterijen?: readonly Thuisbatterij[];
  /** De eerste auto, voor de kaart op Thuis en bij Apparaten; null zonder auto of laadpaal. */
  readonly auto: Auto | null;
  /** Alle auto's (besluit 259); een laadpaal zonder auto telt als auto. */
  readonly autos: readonly Auto[];
}

/** Per auto wat de bewoner invulde (besluit 259). */
export interface AutoInstelling {
  readonly accuKWh: number | null;
  readonly laadpaal: string | null;
  readonly plek: AutoPlek | null;
  /** De laadgrens in procenten, zelf gekozen; alleen als de auto en de laadpaal hem niet doorgeven. */
  readonly laadgrens?: number | null;
  /**
   * Kabel vergeten (stap 6, besluit 263): om hoe laat de app 's avonds kijkt,
   * en onder welk % hij aan de kabel moet; `pct` null is uit. Weg is 21:00 en 50%.
   */
  readonly kabel?: { readonly om: string; readonly pct: number | null };
}

/** Kabel vergeten zonder keuze: om negen uur 's avonds, onder de helft. */
export const KABEL_STANDAARD = { om: '21:00', pct: 50 } as const;
export const KABEL_PCT = [30, 50, 70] as const;

/** De keuzes bij Energie › Auto en laadpaal (besluit 259), in `aansluiting.json`. */
export interface LadenKeuze {
  /** Per apparaat aan of uit; weg is aan, voor wat de app vond. */
  readonly aan: Readonly<Record<string, boolean>>;
  /** Apparaten die de bewoner zelf koos, of waarvan hij de rol verbeterde. */
  readonly rol: Readonly<Record<string, LaadRol>>;
  /** Per auto of laadpaal de accu, de laadpaal en de plek. */
  readonly instelling: Readonly<Record<string, AutoInstelling>>;
  /** Per apparaat of SunArc het met de hand mag bedienen (stap 5, besluit 262); weg is nee. */
  readonly bedienen?: Readonly<Record<string, boolean>>;
}

/** Wat een auto of laadpaal in Home Assistant meet of kan (docs/auto-en-laadpaal.md). */
export const LAAD_WAT = ['lading', 'bereik', 'laadgrens', 'kabel', 'laadt', 'thuis', 'vermogen', 'stroom', 'sessie', 'stand', 'stroomZetten', 'pauzeren'] as const;
export type LaadWat = (typeof LAAD_WAT)[number];

export interface LaadApparaat {
  readonly id: string;
  readonly naam: string;
  readonly rol: LaadRol;
  /** Het merk of de koppeling, zoals "Tesla" of "Easee". */
  readonly merk: string | null;
  readonly wat: readonly LaadWat[];
  readonly aan: boolean;
  /** Zelf gekozen: de app vond hem niet vanzelf. */
  readonly zelf: boolean;
  /** Bij een laadpaal: de laagste en hoogste stroom die hij kent, in A. */
  readonly stroomA: { readonly min: number; readonly max: number } | null;
  /** Of SunArc hem met de hand kan bedienen: een stroom in A om te zetten, of pauzeren (stap 5). */
  readonly kanBedienen: boolean;
  /** Of de bewoner het toeliet (besluit 262); weg is nee. */
  readonly bedienen: boolean;
}

/** Hoe SunArc een laadpaal (of een auto) pauzeert en weer laat laden (stap 5, besluit 262). */
export type LaadPauze =
  /** Een schakelaar: aan is laden, of bij een pauzeknop aan is pauze. */
  | { readonly soort: 'schakelaar'; readonly id: string; readonly omgekeerd: boolean }
  | { readonly soort: 'knoppen'; readonly pauze: string; readonly hervat: string }
  /** Easee: de opdracht `pause` of `resume` van de eigen dienst, op het apparaat (besluit 277). */
  | { readonly soort: 'easee'; readonly apparaat: string };

/** Wat er aan een auto te bedienen is, en waarmee (stap 5, besluit 262). */
export interface LaadBediening {
  readonly auto: string;
  /** Het apparaat met de knoppen: de laadpaal, anders de auto zelf. */
  readonly apparaat: string | null;
  /**
   * De hoogste laadstroom in A: het getal in Home Assistant, met zijn bereik en
   * stap. Bij Easee (besluit 277) gaat het zetten via de eigen dienst op het
   * apparaat `easee`, en is `id` de sensor die de stroom van nu zegt (die staat
   * in Home Assistant standaard uit; dan is `nuA` null).
   */
  readonly stroom: { readonly id: string; readonly min: number; readonly max: number; readonly stap: number; readonly nuA: number | null; readonly easee?: string; readonly rustMs?: number } | null;
  readonly pauze: LaadPauze | null;
  /** Of het mag: de bewoner zette het aan bij Energie, en evcc regelt het niet. */
  readonly mag: boolean;
  /** evcc regelt het laden; dan bedient SunArc de laadpaal niet zelf. */
  readonly evcc: boolean;
  /**
   * Met evcc: de stand van het laadpunt van deze auto (besluit 278), met de
   * standen die evcc kent; en of SunArc hem mag zetten (bij Energie toegelaten).
   */
  readonly evccStand?: EvccStand | null;
  readonly evccMag?: boolean;
}

/** Een laadpunt van evcc met zijn stand (besluit 278). */
export interface EvccStand {
  /** De keuzelijst met de stand, bijvoorbeeld `select.evcc_garage_mode`. */
  readonly id: string;
  /** Het apparaat van het laadpunt, voor de toestemming bij Energie. */
  readonly apparaat: string;
  readonly naam: string;
  /** Wat evcc kent: off, pv, minpv, now, of off, smart, now. */
  readonly opties: readonly string[];
  readonly nu: string | null;
}

/** Energie › Auto en laadpaal (besluit 259): wat gevonden is, en wat er nog te kiezen is. */
export interface LadenView {
  readonly apparaten: readonly LaadApparaat[];
  /** Andere apparaten die iets meten wat bij laden hoort, om zelf te kiezen. */
  readonly kandidaten: readonly { readonly id: string; readonly naam: string }[];
  /** De laadpunten van evcc, als evcc er is; met een stand kan SunArc die zetten als het mag (besluit 278). */
  readonly evcc: readonly { readonly id: string; readonly naam: string; readonly kanBedienen: boolean; readonly bedienen: boolean }[];
  readonly instelling: Readonly<Record<string, AutoInstelling>>;
}

const AUTO_KOPPELING = /^(tesla_fleet|teslemetry|tessie|tesla_custom|volkswagencarnet|volkswagen_we_connect_id|renault|kia_uvo|hyundai|bmw_connected_drive|mercedes_me|mbapi2020|polestar_api|nissan_leaf|nissan_connect|audiconnect|skodaconnect|myskoda|peugeot|stellantis|toyota|volvo|volvo_cars|ford|fordpass|mg_saic|byd|smart_hashtag|lynkco)$/;
const AUTO_MERK = /\b(volkswagen|renault|kia|hyundai|polestar|bmw|mercedes|audi|skoda|škoda|nissan|peugeot|toyota|volvo|ford|mg|cupra|lynk)\b/i;
// `sunarc_losse`: een laadpaal uit losse sensoren (besluit 301), zoals via Modbus.
const LAADPAAL_KOPPELING = /^(easee|zaptec|wallbox|alfen_wallbox|peblar|ohme|myenergi|go_echarger|goecharger|openevse|nrgkick|tesla_wall_connector|ocpp|evse_load_balancer|smappee|sunarc_losse)$/;
const LAADPAAL_MERK = /\b(easee|zaptec|wallbox|alfen|peblar|ohme|zappi|go-e|openevse|nrgkick|wall connector)\b/i;
/**
 * Koppelingen die een afstand of een plek meten maar nooit een auto of een
 * laadpaal zijn: een iBeacon meet hoe ver de telefoon is,
 * Proximity hoe ver iemand van huis is. Eerst telde elke afstand als auto.
 */
const GEEN_AUTO_KOPPELING = /^(ibeacon|proximity|bermuda|private_ble_device|bluetooth_le_tracker|ble_monitor|espresense|mqtt_room|room_assistant|mobile_app|owntracks|life360|google_maps|icloud|icloud3|find_my|tile|homekit_controller|browser_mod|waze_travel_time|google_travel_time|here_travel_time|places|zone|person|sun|met|buienradar|openweathermap)$/;
/** Een sensor met het bereik van een auto: niet een afstand, maar hoe ver hij nog kan rijden. */
const BEREIK = /range|bereik|actieradius|autonomy|reichweite|autonomie/;
/** Een afstand die geen bereik is, zoals een geschatte afstand of een kilometerstand. */
const GEEN_BEREIK = /estimated|geschat|odometer|kilometerstand|mileage|distance.?to|afstand/;
/** Een bereik op brandstof: bij een auto die laadt telt het bereik op de batterij (een Toyota heeft er beide). */
const BRANDSTOF = /fuel|brandstof|benzine|petrol|diesel|kraftstoff|carburant/;
/** Een bereik met de airco aan: minder dan het gewone bereik op de batterij. */
const MET_AIRCO = /airco|(?:^|[\s_])ac(?:$|[\s_])|hvac|climate|klimaat/;
/** evcc uit HACS (`evcc_intg`): laadpunten die zelf het laden regelen. */
const EVCC_KOPPELING = /^evcc/;
const BATTERIJ_KOPPELING = /^(powerwall|tesla_gateway|sessy|marstek|zendure|zendure_ha|victron|huawei_solar|sungrow|goodwe|solaredge|enphase_envoy|growatt_server|ecoflow|ecoflow_cloud|anker_solix|sonnen|sonnenbatterie|fronius|byd)$/;
const BATTERIJ_TYPE = /\b(batter(y|ij)|accu|powerwall|luna|storage|opslag|sessy|venus|solarbank|delta|sonnen)\b/i;
/** Merken die het vermogen van de batterij positief noemen als hij levert. */
const LEVEREN_POSITIEF = /^(powerwall|tesla_gateway|ecoflow|ecoflow_cloud)$/;
/** Onder dit vermogen doet hij niets: een paar watt is ruis. */
const RUST_W = 40;
/** Wanneer een auto zich laatst meldde, zoals "Status laatst gerapporteerd door auto" van een Toyota. */
const GEMELD = /laatst.?(gerapporteerd|gemeld|bijgewerkt)|last.?(report|updat|seen|contact)|status.?last|reported/;
const GEEN_GEMELD = /service|onderhoud|ophaling|fetch|refresh|vernieuw|error|fout|trip|rit\b|charg|laad/;
/** Een laadpaal die op een pasje of de app wacht (Zaptec: authorization_required). */
const PASJE_NODIG = /authori[sz]ation.?required|auth.?required|autorisatie.?(vereist|nodig)/;
const PASJE_STAND = /awaiting.?auth|wacht.?op.?autor|waiting.?for.?auth/;
/** Wat een regelaar bij de laadpaal per fase toelaat, zoals "Beschikbare stroom fase 1" van een Zaptec Sense. */
const TOEGESTAAN = /beschikbare.?stroom|available.?current/;
/** Een kilometerstand. */
const KM_STAND = /odometer|kilometerstand|mileage|kilometerteller/;
/** Laadpalen die de stroom niet vaker dan eens per kwartier willen veranderen (Zaptec: veel auto's houden er niet van). */
const RUST_PLATFORM: Readonly<Record<string, number>> = { zaptec: 15 * 60_000 };

/** De stand van een laadpaal, zoals de "opladermodus" van een Zaptec (connected_charging, disconnected). */
const STAND = /status|state|stand|mode|modus/;
/** Een laadgrens: tot hoe vol de auto laadt. */
const LAADGRENS = /charge.?limit|target.?soc|charge.?target|laadgrens|max.?soc|limit.?soc|soc.?limit/;
/** Een stroom die een grens is en geen meting, zoals de dynamische grens van een Easee. */
const GEEN_METING = /max|limit|offered|dynamic|allowed|grens|setpoint|target|circuit/;
/** Klaar om: een tijdstip of een resterende duur van de auto. */
const KLAAR_TIJD = /charg|laad|ready|klaar|full|vol\b|end|eind|finish/;
const KLAAR_DUUR = /remaining|resterend|time.?to|tijd.?tot|until|left|charg(e|ing).?(time|duration)|laadtijd/;
/** Een duur die al voorbij is, zoals hoe lang de laadbeurt al duurt. */
const GEEN_KLAAR = /elapsed|session|sessie|spent|verstreken|last|laatste/;
/** Het getal voor de hoogste laadstroom, zoals de dynamische stroom of "charging amps". */
const STROOM_ZET = /dynamic|charg|laad|current|stroom|amp/;
const GEEN_STROOM_ZET = /circuit|fallback|offline|fase|phase|min/;
/** Een schakelaar of knop om te laden of te pauzeren; niet het klimaat, de klep of een schema van de auto. */
const LAAD_KNOP = /charg|laad|pause|pauze|resume|hervat/;
/** Zo hoog gaat de eigen dienst van Easee (besluit 277). */
export const EASEE_MAX_A = 32;
const GEEN_LAAD_KNOP = /climat|klimaat|heat|verwarm|defrost|sentry|cabin|lock|slot|seat|stoel|steering|stuur|light|licht|port|klep|update|smart|schedul|gepland|precondition|boost|restart|reboot|herstart/;
/** Klassen die bij laden horen: een apparaat zonder geen ervan is geen kandidaat. */
const LAAD_KLASSEN = new Set(['battery', 'distance', 'power', 'current', 'energy', 'plug', 'battery_charging']);

const getal = (s: HaEntityState | undefined): number | null => {
  if (!s || s.state === '' || s.state === 'unknown' || s.state === 'unavailable') return null;
  const n = Number(s.state);
  return Number.isFinite(n) ? n : null;
};
/** Een vermogen in watt, ook als het in kW staat. */
const watt = (s: HaEntityState | undefined): number | null => {
  const n = getal(s);
  if (n == null) return null;
  const eenheid = String(s?.attributes['unit_of_measurement'] ?? 'W');
  return eenheid === 'kW' ? n * 1000 : eenheid === 'MW' ? n * 1e6 : n;
};

/** Een laadpaal uit losse sensoren (besluit 301): een naam en de sensoren die erbij horen. */
export interface LosseLaadpaal {
  readonly naam: string;
  readonly sensoren: readonly string[];
}

/**
 * De registers met de laadpalen uit losse sensoren erbij (besluit 301): per
 * laadpaal een apparaat van SunArc zelf, met een kopie van zijn sensoren. Zo
 * vindt de rest (vermogen, stroom, stand) hem als elke andere laadpaal. Een
 * laadpaal via Modbus heeft in Home Assistant geen apparaat (issue 160).
 */
export function metLosseLaadpalen<R extends Registers>(registers: R, laadpalen: Readonly<Record<string, LosseLaadpaal>> | null | undefined): R {
  const lijst = Object.entries(laadpalen ?? {});
  if (!lijst.length) return registers;
  const devices = [...registers.devices, ...lijst.map(([id, l]): HaDevice => ({ id, area_id: null, name: l.naam, manufacturer: 'SunArc', model: 'Losse sensoren' }))];
  const entities = [
    ...registers.entities,
    ...lijst.flatMap(([id, l]) =>
      l.sensoren.map((s): HaRegistryEntity => {
        const echt = registers.entities.find((e) => e.entity_id === s);
        return { ...(echt ?? { entity_id: s }), device_id: id, platform: 'sunarc_losse' };
      }),
    ),
  ];
  return { ...registers, devices, entities };
}

interface Apparaat {
  readonly device: HaDevice;
  readonly entiteiten: readonly HaRegistryEntity[];
  readonly platform: string;
}

type Registers = { readonly devices: readonly HaDevice[]; readonly entities: readonly HaRegistryEntity[] };

/** Per apparaat zijn entiteiten, en de hulpjes om te lezen wat ze meten. */
function lezer(registers: Registers, states: ReadonlyMap<string, HaEntityState>) {
  const klasse = (e: HaRegistryEntity) => e.device_class ?? e.original_device_class ?? (states.get(e.entity_id)?.attributes['device_class'] as string | undefined) ?? null;
  const perApparaat = new Map<string, HaRegistryEntity[]>();
  for (const e of registers.entities) {
    if (!e.device_id || e.disabled_by) continue;
    perApparaat.set(e.device_id, [...(perApparaat.get(e.device_id) ?? []), e]);
  }
  const apparaten: Apparaat[] = registers.devices.flatMap((d) => {
    const entiteiten = perApparaat.get(d.id) ?? [];
    return entiteiten.length ? [{ device: d, entiteiten, platform: entiteiten.find((e) => e.platform)?.platform ?? '' }] : [];
  });
  const merk = (a: Apparaat) => `${a.device.manufacturer ?? ''} ${a.device.model ?? ''} ${a.device.name ?? ''}`;
  const heeft = (a: Apparaat, k: string) => a.entiteiten.some((e) => klasse(e) === k);
  const naamVan = (e: HaRegistryEntity) => `${e.entity_id} ${e.name ?? e.original_name ?? ''} ${String(states.get(e.entity_id)?.attributes['friendly_name'] ?? '')}`.toLowerCase();
  /** De lading in procenten: een sensor met de klasse batterij. */
  const pctVan = (a: Apparaat): number | null => {
    for (const e of a.entiteiten) {
      if (!e.entity_id.startsWith('sensor.') || klasse(e) !== 'battery') continue;
      const s = states.get(e.entity_id);
      const n = getal(s);
      if (n != null && n >= 0 && n <= 100 && s?.attributes['unit_of_measurement'] === '%') return n;
    }
    return null;
  };
  const isEvcc = (a: Apparaat) => EVCC_KOPPELING.test(a.platform);
  /** Nooit een auto of laadpaal: evcc, of een koppeling voor plek en afstand. */
  const nooit = (a: Apparaat) => isEvcc(a) || GEEN_AUTO_KOPPELING.test(a.platform);
  /** Een bereik in km of mijl, met een naam die bij een auto past. */
  const heeftBereik = (a: Apparaat) =>
    a.entiteiten.some((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'distance' && BEREIK.test(naamVan(e)) && !GEEN_BEREIK.test(naamVan(e)));
  /** Iets wat alleen een auto meet: laden of een kabel erin. */
  const laadTeken = (a: Apparaat) => heeft(a, 'battery_charging') || heeft(a, 'plug');
  /*
   * Een auto (strenger): een koppeling voor auto's, of een
   * bereik samen met een lading of laden, of een automerk met een lading en
   * een bereik of laden. Een afstand alleen is geen auto meer.
   */
  const isAuto = (a: Apparaat) =>
    !nooit(a) &&
    (AUTO_KOPPELING.test(a.platform) ||
      (heeftBereik(a) && (pctVan(a) != null || laadTeken(a))) ||
      (AUTO_MERK.test(merk(a)) && !BATTERIJ_TYPE.test(merk(a)) && pctVan(a) != null && (heeftBereik(a) || laadTeken(a))));
  /** Een laadpaal: een koppeling voor laadpalen, of een merk van laadpalen dat een vermogen, stroom of energie meet. */
  const isLaadpaal = (a: Apparaat) =>
    !nooit(a) && (LAADPAAL_KOPPELING.test(a.platform) || (LAADPAAL_MERK.test(merk(a)) && (heeft(a, 'power') || heeft(a, 'current') || heeft(a, 'energy'))));
  // Een sensor met de klasse batterij, ook als hij even niets zegt (besluit 276): anders viel een stille accu weg.
  const heeftLading = (a: Apparaat) => pctVan(a) != null || a.entiteiten.some((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'battery');
  const isBatterij = (a: Apparaat) =>
    !isEvcc(a) && !isAuto(a) && !isLaadpaal(a) && heeftLading(a) && (heeft(a, 'energy_storage') || BATTERIJ_KOPPELING.test(a.platform) || BATTERIJ_TYPE.test(merk(a)));
  return { klasse, apparaten, merk, heeft, naamVan, pctVan, isEvcc, isAuto, isLaadpaal, isBatterij };
}

/**
 * De auto's in Home Assistant, herkend aan wat ze meten (melding 132): hun
 * klimaatregeling hoort bij de auto, niet bij het huis.
 */
export function autoApparaten(registers: Registers, states: ReadonlyMap<string, HaEntityState>): Set<string> {
  const l = lezer(registers, states);
  return new Set(l.apparaten.filter(l.isAuto).map((a) => a.device.id));
}

const naamVanApparaat = (d: HaDevice) => d.name_by_user?.trim() || d.name?.trim() || d.model?.trim() || d.id;

/** Wat de app van een auto of laadpaal weet (besluit 259). */
function watVan(a: Apparaat, l: ReturnType<typeof lezer>, states: ReadonlyMap<string, HaEntityState>): { wat: LaadWat[]; stroomA: LaadApparaat['stroomA'] } {
  const wat = new Set<LaadWat>();
  let stroomA: LaadApparaat['stroomA'] = null;
  for (const e of a.entiteiten) {
    const k = l.klasse(e);
    const n = l.naamVan(e);
    const d = e.entity_id.split('.')[0];
    const s = states.get(e.entity_id);
    const eenheid = String(s?.attributes['unit_of_measurement'] ?? '');
    if (d === 'sensor' && k === 'battery' && eenheid === '%') wat.add('lading');
    if (d === 'sensor' && k === 'distance' && BEREIK.test(n) && !GEEN_BEREIK.test(n) && !BRANDSTOF.test(n)) wat.add('bereik');
    if ((d === 'number' || d === 'sensor') && LAADGRENS.test(n)) wat.add('laadgrens');
    if (d === 'binary_sensor' && k === 'plug') wat.add('kabel');
    // Een laadpaal die zijn kabel in zijn stand zegt, zoals de opladermodus van een Zaptec.
    if (d === 'sensor' && k !== 'power' && STAND.test(n) && /connect/.test(String(s?.state ?? '').toLowerCase())) wat.add('kabel');
    if (d === 'binary_sensor' && k === 'battery_charging') wat.add('laadt');
    if (d === 'device_tracker') wat.add('thuis');
    if (d === 'sensor' && k === 'power') wat.add('vermogen');
    if (d === 'sensor' && k === 'current') wat.add('stroom');
    if (d === 'sensor' && k === 'energy' && /session|sessie/.test(n)) wat.add('sessie');
    if (d === 'sensor' && k !== 'power' && k !== 'current' && k !== 'energy' && /status|state|stand/.test(n)) wat.add('stand');
    if (d === 'number' && eenheid === 'A') {
      wat.add('stroomZetten');
      const min = Number(s?.attributes['min']);
      const max = Number(s?.attributes['max']);
      if (Number.isFinite(min) && Number.isFinite(max) && max > min && max <= 80) stroomA = { min, max };
    }
    if ((d === 'switch' || d === 'button') && /charg|laad|pause|resume|start|stop/.test(n)) wat.add('pauzeren');
  }
  return { wat: LAAD_WAT.filter((w) => wat.has(w)), stroomA };
}

/** De auto's en laadpalen: wat de app vond en wat de bewoner zelf koos (besluit 259). */
function laadApparaten(l: ReturnType<typeof lezer>, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null, alsAccu: ReadonlySet<string> = new Set()): { lijst: (LaadApparaat & { readonly bron: Apparaat })[]; evcc: Apparaat[] } {
  const rolZelf = keuze?.rol ?? {};
  const lijst: (LaadApparaat & { readonly bron: Apparaat })[] = [];
  for (const a of l.apparaten) {
    // Wat de bewoner zelf als thuisaccu koos (besluit 271), is geen auto of laadpaal.
    if (alsAccu.has(a.device.id) && rolZelf[a.device.id] == null) continue;
    const gevonden: LaadRol | null = l.isAuto(a) ? 'auto' : l.isLaadpaal(a) ? 'laadpaal' : null;
    const rol = rolZelf[a.device.id] ?? gevonden;
    if (!rol) continue;
    const { wat, stroomA } = watVan(a, l, states);
    lijst.push({
      id: a.device.id,
      naam: naamVanApparaat(a.device),
      rol,
      merk: a.device.manufacturer?.trim() || a.platform || null,
      wat,
      aan: keuze?.aan[a.device.id] ?? true,
      zelf: gevonden == null,
      stroomA: rol === 'laadpaal' ? stroomA : null,
      kanBedienen: wat.includes('stroomZetten') || wat.includes('pauzeren'),
      bedienen: keuze?.bedienen?.[a.device.id] === true,
      bron: a,
    });
  }
  // Auto's eerst, dan de laadpalen; zo staat het ook op de pagina.
  lijst.sort((x, y) => (x.rol === y.rol ? 0 : x.rol === 'auto' ? -1 : 1) || x.naam.localeCompare(y.naam, 'nl'));
  return { lijst, evcc: l.apparaten.filter(l.isEvcc) };
}

/** De thuisbatterij en de auto's in Home Assistant, met de keuzes van de bewoner (besluit 259, 271). */
export function vindOpslag(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null = null, nu: Date = new Date(), accuKeuze: AccuKeuze | null = null): Opslag {
  return opslagMet(registers, states, keuze, nu, accuKeuze).opslag;
}

/** Een accu met de sensoren die gelden: gekozen, of wat de app vond (besluit 271). */
interface AccuBron {
  readonly bron: Apparaat;
  readonly zelf: boolean;
  readonly aan: boolean;
  readonly sensoren: Record<AccuRol, string | null>;
  readonly gekozen: AccuRol[];
  readonly teken: AccuTeken;
  readonly ontlaadVermogen: string | null;
  readonly pct: number | null;
  readonly vermogenW: number | null;
  readonly maatKWh: number | null;
}

/**
 * De accu's: wat de app vond en wat de bewoner zelf koos (besluit 271). Wat
 * hij als auto of laadpaal koos, is geen accu. Per accu geldt een gekozen
 * sensor boven wat de app vond.
 */
function accuBronnen(l: ReturnType<typeof lezer>, states: ReadonlyMap<string, HaEntityState>, laden: LadenKeuze | null, keuze: AccuKeuze | null): AccuBron[] {
  const { klasse, naamVan } = l;
  const zelf = new Set(keuze?.zelf ?? []);
  const lijst: AccuBron[] = [];
  for (const a of l.apparaten) {
    if (laden?.rol[a.device.id] != null) continue;
    const gevonden = l.isBatterij(a);
    if (!gevonden && !zelf.has(a.device.id)) continue;
    const ins = keuze?.instelling[a.device.id] ?? {};
    const sensoren = (k: string) => a.entiteiten.filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) === k);
    // De lading: een sensor met de klasse batterij in procenten.
    // Zegt hij niets, dan staat er geen eenheid bij: dan de eerste met de klasse batterij (besluit 276).
    const ladingVan = (sensoren('battery').find((e) => states.get(e.entity_id)?.attributes['unit_of_measurement'] === '%') ?? sensoren('battery')[0])?.entity_id ?? null;
    // Het vermogen: bij voorkeur van de batterij zelf, niet dat van de panelen of het net.
    const p = sensoren('power');
    const eigen = p.filter((e) => /batter|accu|charge|laad/.test(naamVan(e)));
    const laad = eigen.find((e) => /(?<!dis)charg|(?<!ont)laad/.test(naamVan(e)) && !/discharg|ontlaad/.test(naamVan(e)));
    const ontlaad = eigen.find((e) => /discharg|ontlaad/.test(naamVan(e)));
    const gevondenVermogen = laad?.entity_id ?? (ontlaad ? null : (eigen[0] ?? (p.length === 1 ? p[0] : undefined))?.entity_id ?? null);
    // Totaal geladen en geleverd in kWh, aan de naam.
    const e = sensoren('energy');
    const uit = /discharg|ontla|export|output|geleverd|delivered|from.?batt|uit\b/;
    const geleverdVan = e.find((x) => uit.test(naamVan(x)))?.entity_id ?? null;
    const geladenVan = e.find((x) => !uit.test(naamVan(x)) && /charg|laad|import|input|to.?batt|in\b/.test(naamVan(x)))?.entity_id ?? null;
    const sensorenNu: Record<AccuRol, string | null> = {
      lading: ins.lading ?? ladingVan,
      vermogen: ins.vermogen ?? gevondenVermogen,
      geladen: ins.geladen ?? geladenVan,
      geleverd: ins.geleverd ?? geleverdVan,
    };
    const gekozen = ACCU_ROLLEN.filter((r) => ins[r] != null);
    const teken: AccuTeken = ins.teken ?? (LEVEREN_POSITIEF.test(a.platform) ? 'leveren' : 'laden');
    // Apart laden en ontladen alleen zolang de bewoner geen vermogen koos.
    const ontlaadVermogen = ins.vermogen == null && ontlaad ? ontlaad.entity_id : null;
    let w: number | null = null;
    if (ontlaadVermogen) {
      w = (sensorenNu.vermogen ? (watt(states.get(sensorenNu.vermogen)) ?? 0) : 0) - (watt(states.get(ontlaadVermogen)) ?? 0);
    } else if (sensorenNu.vermogen) {
      const n = watt(states.get(sensorenNu.vermogen));
      w = n == null ? null : teken === 'leveren' ? -n : n;
    }
    const lading = sensorenNu.lading ? getal(states.get(sensorenNu.lading)) : null;
    lijst.push({
      bron: a,
      zelf: !gevonden,
      aan: keuze?.aan[a.device.id] ?? true,
      sensoren: sensorenNu,
      gekozen,
      teken,
      ontlaadVermogen,
      pct: lading != null && lading >= 0 && lading <= 100 ? lading : null,
      vermogenW: w == null ? null : Math.round(w) || 0,
      maatKWh: ins.maatKWh ?? null,
    });
  }
  return lijst;
}

/** Een accu die aan staat, met wat hij nu doet en zijn sensoren (besluit 272). */
export interface AccuNu {
  readonly id: string;
  readonly naam: string;
  readonly pct: number | null;
  /** Plus is laden, min is leveren aan het huis. */
  readonly vermogenW: number | null;
  readonly sensoren: Readonly<Record<AccuRol, string | null>>;
  /** Wat de accu zegt bij een fout, zoals "fault"; null zonder (besluit 276). */
  readonly fout: string | null;
  /** Sinds wanneer de lading en het vermogen niets zeggen (epoch-ms); null als hij iets zegt (besluit 276). */
  readonly stilSindsMs: number | null;
}

/** De accu's die aan staan (besluit 272): voor het verbruik van nu en de tellers in Opbrengst. */
export function accusNu(registers: Registers, states: ReadonlyMap<string, HaEntityState>, laden: LadenKeuze | null, keuze: AccuKeuze | null): AccuNu[] {
  const l = lezer(registers, states);
  const leeg = (id: string | null) => {
    const s = id ? states.get(id) : undefined;
    return !s || s.state === 'unavailable' || s.state === 'unknown' || s.state === '';
  };
  return accuBronnen(l, states, laden, keuze)
    .filter((b) => b.aan)
    .map((b) => {
      // Een fout: een stand van de accu met error, fault, fout, storing of alarm.
      const fout = b.bron.entiteiten
        .filter((e) => e.entity_id.startsWith('sensor.') && !['power', 'energy', 'battery'].includes(l.klasse(e) ?? '') && /status|state|stand|mode|fault|error|fout|alarm/.test(l.naamVan(e)))
        .map((e) => String(states.get(e.entity_id)?.state ?? '').toLowerCase())
        .find((s) => /error|fault|fout|storing|alarm/.test(s) && !/no.?(error|fault|alarm)|geen|none|^ok$|normal/.test(s)) ?? null;
      // Niets meer: de lading en het vermogen (als hij dat heeft) zeggen allebei niets.
      const lading = b.sensoren.lading;
      const stil = lading != null && leeg(lading) && (b.sensoren.vermogen == null || leeg(b.sensoren.vermogen));
      const sinds = stil ? Date.parse(states.get(lading)?.last_changed ?? '') : NaN;
      return { id: b.bron.device.id, naam: naamVanApparaat(b.bron.device), pct: b.pct, vermogenW: b.vermogenW, sensoren: b.sensoren, fout, stilSindsMs: stil ? (Number.isFinite(sinds) ? sinds : 0) : null };
    });
}

/** De sensoren om uit te kiezen: een lading in %, een vermogen, of een totaal in kWh (besluit 271). */
function accuSensoren(registers: Registers, states: ReadonlyMap<string, HaEntityState>, klasse: (e: HaRegistryEntity) => string | null): AccuSensor[] {
  const uit: AccuSensor[] = [];
  for (const e of registers.entities) {
    if (e.disabled_by || !e.entity_id.startsWith('sensor.')) continue;
    const k = klasse(e);
    const s = states.get(e.entity_id);
    const eenheid = String(s?.attributes['unit_of_measurement'] ?? '');
    const soort = k === 'battery' && eenheid === '%' ? 'lading' : k === 'power' ? 'vermogen' : k === 'energy' ? 'energie' : null;
    if (!soort) continue;
    const naam = String(s?.attributes['friendly_name'] ?? e.name ?? e.original_name ?? e.entity_id);
    uit.push({ id: e.entity_id, naam, soort, apparaat: e.device_id ?? null, staat: getal(s), eenheid });
  }
  return uit.sort((a, b) => a.naam.localeCompare(b.naam, 'nl')).slice(0, 800);
}

/** Energie › Thuisaccu (besluit 271): de accu's, de apparaten om zelf te kiezen, en de sensoren. */
export function accuView(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: AccuKeuze | null, laden: LadenKeuze | null = null): AccuView {
  const l = lezer(registers, states);
  const bronnen = accuBronnen(l, states, laden, keuze);
  const al = new Set(bronnen.map((b) => b.bron.device.id));
  // Kiezen kan uit apparaten die een vermogen of energie meten, met een lading in % of allebei; geen knopje
  // met een batterij, geen auto, laadpaal of evcc.
  const kandidaten = l.apparaten
    .filter((a) => !al.has(a.device.id) && laden?.rol[a.device.id] == null && !l.isEvcc(a) && !l.isAuto(a) && !l.isLaadpaal(a))
    .filter((a) => (l.heeft(a, 'power') || l.heeft(a, 'energy')) && (l.pctVan(a) != null || (l.heeft(a, 'power') && l.heeft(a, 'energy'))))
    .map((a) => ({ id: a.device.id, naam: naamVanApparaat(a.device) }))
    .sort((x, y) => x.naam.localeCompare(y.naam, 'nl'))
    .slice(0, 300);
  return {
    apparaten: bronnen
      .map((b) => ({
        id: b.bron.device.id,
        naam: naamVanApparaat(b.bron.device),
        merk: b.bron.device.manufacturer?.trim() || b.bron.platform || null,
        aan: b.aan,
        zelf: b.zelf,
        sensoren: b.sensoren,
        gekozen: b.gekozen,
        teken: b.teken,
        ontlaadVermogen: b.ontlaadVermogen,
        pct: b.pct,
        vermogenW: b.vermogenW,
        maatKWh: b.maatKWh,
      }))
      .sort((x, y) => Number(x.zelf) - Number(y.zelf) || x.naam.localeCompare(y.naam, 'nl')),
    kandidaten,
    sensoren: accuSensoren(registers, states, l.klasse),
  };
}

/** Een entiteit uit Home Assistant, zoals de pagina hem stuurt. */
const ENTITEIT = /^sensor\.[a-z0-9_]{1,160}$/;

/**
 * Leest de keuzes van Energie › Thuisaccu (besluit 271) zoals de pagina ze
 * stuurt: alleen vormen. Wat Home Assistant niet kent, telt nergens mee.
 */
export function leesAccu(raw: unknown): { keuze: AccuKeuze | null } | { fout: string } {
  if (raw == null) return { keuze: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { fout: 'thuisaccu: verwacht een object' };
  const r = raw as Record<string, unknown>;
  const obj = (v: unknown) => (v == null ? {} : typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const aanRaw = obj(r['aan']);
  const insRaw = obj(r['instelling']);
  const zelfRaw = r['zelf'] ?? [];
  if (!aanRaw || !insRaw || !Array.isArray(zelfRaw)) return { fout: 'thuisaccu: aan en instelling zijn per apparaat, zelf is een lijst' };
  if (Object.keys(aanRaw).length > 40 || Object.keys(insRaw).length > 20 || zelfRaw.length > 10) return { fout: 'thuisaccu: te veel apparaten' };
  const aan: Record<string, boolean> = {};
  for (const [id, v] of Object.entries(aanRaw)) {
    if (!ID.test(id) || typeof v !== 'boolean') return { fout: 'thuisaccu: aan is per apparaat ja of nee' };
    aan[id] = v;
  }
  if (zelfRaw.some((x) => typeof x !== 'string' || !ID.test(x))) return { fout: 'thuisaccu: zelf is een lijst van apparaten' };
  const zelf = [...new Set(zelfRaw as string[])];
  const instelling: Record<string, AccuInstelling> = {};
  for (const [id, v] of Object.entries(insRaw)) {
    const i = obj(v);
    if (!ID.test(id) || !i) return { fout: 'thuisaccu: onbekende instelling' };
    const uit: Record<string, string> = {};
    for (const rol of ACCU_ROLLEN) {
      const s = i[rol] ?? null;
      if (s === null) continue;
      if (typeof s !== 'string' || !ENTITEIT.test(s)) return { fout: `thuisaccu: ${rol} is een sensor uit Home Assistant` };
      uit[rol] = s;
    }
    const teken = i['teken'] ?? null;
    if (teken !== null && !ACCU_TEKENS.includes(teken as AccuTeken)) return { fout: 'thuisaccu: plus is laden of leveren' };
    const maat = i['maatKWh'] ?? null;
    if (maat !== null && (typeof maat !== 'number' || !Number.isFinite(maat) || maat < 1 || maat > 200)) return { fout: 'de thuisaccu is 1 tot 200 kWh' };
    const ins = { ...uit, ...(teken ? { teken: teken as AccuTeken } : {}), ...(maat !== null ? { maatKWh: Math.round((maat as number) * 10) / 10 } : {}) };
    if (Object.keys(ins).length) instelling[id] = ins;
  }
  if (!Object.keys(aan).length && !zelf.length && !Object.keys(instelling).length) return { keuze: null };
  return { keuze: { aan, zelf, instelling } };
}

/** Per auto de meter van zijn laadvermogen, voor de laadbeurten uit de statistiek (besluit 259, stap 3). */
export interface LaadMeter {
  readonly auto: string;
  /** De sensor met het laadvermogen; null als niets het meet. */
  readonly vermogen: string | null;
  /** De kilometerstand van de auto (ronde Energie): hoeveel hij per dag rijdt. */
  readonly km?: string | null;
  /** De meterstand van de laadpaal in kWh (ronde Energie): wat er per maand geladen is. */
  readonly teller?: string | null;
}

/** De meters van de auto's: dezelfde keuze als de pagina Auto, zonder de standen. */
export function laadMeters(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null = null): LaadMeter[] {
  return opslagMet(registers, states, keuze, new Date()).meters;
}

/** Wat er per auto met de hand te bedienen is (stap 5, besluit 262): de laadpaal eerst, anders de auto. */
export function laadBedieningen(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null = null): LaadBediening[] {
  return opslagMet(registers, states, keuze, new Date()).bedieningen;
}

function opslagMet(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null, nu: Date, accuKeuze: AccuKeuze | null = null): { opslag: Opslag; meters: LaadMeter[]; bedieningen: LaadBediening[] } {
  const meters: LaadMeter[] = [];
  const bedieningen: LaadBediening[] = [];
  const evccErIs = l0(registers, states);
  const l = lezer(registers, states);
  const standen = evccErIs ? evccStanden(l, states) : [];
  const { klasse, naamVan, pctVan } = l;
  const vermogens = (a: Apparaat) => a.entiteiten.filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'power');
  const aanUit = (a: Apparaat, k: string): boolean | null => {
    const e = a.entiteiten.find((x) => x.entity_id.startsWith('binary_sensor.') && klasse(x) === k);
    const s = e ? states.get(e.entity_id) : undefined;
    return s == null || s.state === 'unavailable' || s.state === 'unknown' ? null : s.state === 'on';
  };

  /* ---- de thuisbatterij: elke accu die aan staat, en ze samen (besluit 271, 275) ---- */
  // Wat de bewoner als auto of laadpaal koos, is geen thuisbatterij.
  const accus = accuBronnen(l, states, keuze, accuKeuze).filter((b) => b.aan);
  const batterijen = accus.map((a) => accuStand(a.bron.device.id, accus.length === 1 ? a.bron.device.name_by_user || 'De batterij' : naamVanApparaat(a.bron.device), a.pct, a.vermogenW, a.maatKWh, nu));
  let batterij: Thuisbatterij | null = batterijen[0] ?? null;
  if (accus.length > 1) {
    // Samen: het vermogen opgeteld, de lading naar hun maat als elke maat bekend is, anders het gemiddelde.
    const maten = accus.map((a) => a.maatKWh);
    const alleMaten = maten.every((m): m is number => m != null);
    const metPct = accus.filter((a) => a.pct != null);
    const pct = !metPct.length
      ? null
      : alleMaten
        ? metPct.reduce((s, a) => s + a.pct! * a.maatKWh!, 0) / metPct.reduce((s, a) => s + a.maatKWh!, 0)
        : metPct.reduce((s, a) => s + a.pct!, 0) / metPct.length;
    const ws = accus.map((a) => a.vermogenW).filter((w): w is number => w != null);
    const w = ws.length ? ws.reduce((s, x) => s + x, 0) : null;
    batterij = accuStand(accus[0]!.bron.device.id, 'De batterijen', pct == null ? null : Math.round(pct), w, alleMaten ? maten.reduce((s, m) => s + m!, 0) : null, nu);
  }

  /* ---- de auto's, met hun laadpaal; een laadpaal zonder auto is de auto ---- */
  const { lijst } = laadApparaten(l, states, keuze, new Set(accuKeuze?.zelf ?? []));
  const wagens = lijst.filter((x) => x.aan && x.rol === 'auto');
  const palen = lijst.filter((x) => x.aan && x.rol === 'laadpaal');
  const instelling = (id: string): AutoInstelling => keuze?.instelling[id] ?? { accuKWh: null, laadpaal: null, plek: null };
  /** De laadpaal van een auto: de gekozen, of de enige als er één is. */
  const paalVan = (id: string) => {
    const gekozen = instelling(id).laadpaal;
    return palen.find((p) => p.id === gekozen) ?? (palen.length === 1 && gekozen == null ? palen[0]! : null);
  };

  type Gevonden = (typeof lijst)[number];
  const maak = (wagenItem: Gevonden | null, paalItem: Gevonden | null, naam: string): Auto => {
    const wagen = wagenItem?.bron ?? null;
    const paal = paalItem?.bron ?? null;
    const bron = [wagen, paal].filter((x): x is Apparaat => x != null);
    const eerst = <T>(f: (a: Apparaat) => T | null): T | null => {
      for (const a of bron) {
        const v = f(a);
        if (v != null) return v;
      }
      return null;
    };
    // Het laadvermogen: van de laadpaal, anders een laadvermogen van de auto.
    const laadMeter = (a: Apparaat) => vermogens(a).find((x) => a === paal || /charg|laad/.test(naamVan(x))) ?? null;
    const laadW = eerst((a) => {
      const e = laadMeter(a);
      return e ? watt(states.get(e.entity_id)) : null;
    });
    /** De stand van een laadpaal als woord, zoals "charging" of "connected". */
    const status = paal
      ? paal.entiteiten
          .filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) !== 'power' && STAND.test(naamVan(e)))
          .map((e) => String(states.get(e.entity_id)?.state ?? '').toLowerCase())
          .find((s) => /charg|laad|connect|disconnect|awaiting|ready|available|idle|paused|completed|vol/.test(s)) ?? null
      : null;
    // Een fout van de laadpaal (stap 6): een stand met error, fault, fout of storing.
    const fout = paal
      ? paal.entiteiten
          .filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) !== 'power' && STAND.test(naamVan(e)))
          .map((e) => String(states.get(e.entity_id)?.state ?? '').toLowerCase())
          .find((s) => /error|fault|fout|storing/.test(s) && !/no.?error|geen/.test(s)) ?? null
      : null;
    const laadtStatus = status == null ? null : /^(charging|laden|laadt)$|charging/.test(status) && !/not.?charging|discharg/.test(status);
    const losStatus = status == null ? null : /disconnect|available|idle|niet aangesloten|vrij/.test(status);
    const laadt = eerst((a) => aanUit(a, 'battery_charging')) ?? laadtStatus ?? (laadW == null ? null : laadW > 200);
    const aangesloten = eerst((a) => aanUit(a, 'plug')) ?? (losStatus == null ? null : !losStatus) ?? (laadt ? true : null);
    // Het bereik op de batterij: niet op brandstof, en liever zonder de airco erbij.
    const bereik = wagen
      ? (() => {
          const kandidaten = wagen.entiteiten
            .filter((x) => x.entity_id.startsWith('sensor.') && klasse(x) === 'distance' && BEREIK.test(naamVan(x)) && !GEEN_BEREIK.test(naamVan(x)) && !BRANDSTOF.test(naamVan(x)))
            .map((x) => ({ s: states.get(x.entity_id), airco: MET_AIRCO.test(naamVan(x)) }))
            .filter((x) => getal(x.s) != null)
            .sort((a, b) => Number(a.airco) - Number(b.airco));
          const s = kandidaten[0]?.s;
          const n = getal(s);
          if (n == null) return null;
          return String(s?.attributes['unit_of_measurement'] ?? 'km') === 'mi' ? Math.round(n * 1.609) : Math.round(n);
        })()
      : null;
    const id = (wagen ?? paal)!.device.id;
    const ins = instelling(id);
    const pct = eerst(pctVan);
    const vermogenW = laadW == null ? null : Math.round(laadW);

    /* ---- voor de pagina Auto (stap 2) ---- */
    // De laadgrens: een getal of sensor in procenten, van de auto en anders van de laadpaal.
    const gemetenGrens = eerst((a) => {
      for (const e of a.entiteiten) {
        if (!/^(number|sensor)\./.test(e.entity_id) || !LAADGRENS.test(naamVan(e))) continue;
        const s = states.get(e.entity_id);
        const n = getal(s);
        const eenheid = String(s?.attributes['unit_of_measurement'] ?? '%');
        if (n != null && n > 0 && n <= 100 && eenheid === '%') return Math.round(n);
      }
      return null;
    });
    // Geven de auto en de laadpaal hem niet door, dan wat de bewoner zelf koos.
    const laadgrensZelf = gemetenGrens == null && wagen != null && ins.laadgrens != null;
    const laadgrens = gemetenGrens ?? (laadgrensZelf ? ins.laadgrens! : null);
    // De stroom per fase: gemeten, geen grens; van de laadpaal, anders van de auto.
    const stroomA = eerst((a) => {
      const metingen = a.entiteiten
        .filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'current' && !GEEN_METING.test(naamVan(e)))
        .map((e) => ({ fase: /(?:^|[\s_.-])(?:l|p|phase|fase)[\s_]*([123])(?![0-9])/.exec(naamVan(e))?.[1] ?? null, a: getal(states.get(e.entity_id)) }))
        .filter((x): x is { fase: string | null; a: number } => x.a != null && x.a >= 0 && x.a < 100);
      const perFase = metingen.filter((x) => x.fase != null).sort((x, y) => x.fase!.localeCompare(y.fase!));
      const lijst = perFase.length ? perFase.slice(0, 3) : metingen.slice(0, 1);
      return lijst.length ? lijst.map((x) => Math.round(x.a * 10) / 10) : null;
    });
    // De plek van de auto: thuis of weg, uit zijn device_tracker.
    const tracker = wagen?.entiteiten.find((e) => e.entity_id.startsWith('device_tracker.'));
    const plekStaat = tracker ? states.get(tracker.entity_id) : undefined;
    const thuis = !plekStaat || plekStaat.state === 'unknown' || plekStaat.state === 'unavailable' ? null : plekStaat.state === 'home';
    const kabel = bron.flatMap((a) => a.entiteiten).find((x) => x.entity_id.startsWith('binary_sensor.') && klasse(x) === 'plug');
    const kabelStaat = kabel ? states.get(kabel.entity_id) : undefined;
    const volOm = laadt ? klaarOm(wagen, pct, laadgrens, ins.accuKWh, vermogenW) : null;

    /* ---- ronde Energie: meer uit wat er al gemeten wordt ---- */
    const staat = (e: HaRegistryEntity | undefined) => (e ? states.get(e.entity_id) : undefined);
    // Wanneer de auto zich laatst meldde: een tijdstip van de auto zelf, niet wanneer Home Assistant het ophaalde.
    const gemeld = wagen?.entiteiten.find((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'timestamp' && GEMELD.test(naamVan(e)) && !GEEN_GEMELD.test(naamVan(e)));
    const gemeldOp = staat(gemeld)?.state;
    const gemetenOm = gemeldOp && Number.isFinite(Date.parse(gemeldOp)) ? new Date(Date.parse(gemeldOp)).toISOString() : null;
    // Wacht op een pasje: de kabel zit erin, hij laadt niet, en de laadpaal vraagt een pasje en heeft er nog geen.
    const pasjeNodig = paal?.entiteiten.find((e) => e.entity_id.startsWith('binary_sensor.') && (e.translation_key === 'authorization_required' || PASJE_NODIG.test(naamVan(e))));
    const pasjeErIs = paal?.entiteiten.find((e) => e.entity_id.startsWith('binary_sensor.') && e.translation_key === 'authorized');
    const wachtOpPasje = aangesloten === true && laadt !== true && ((staat(pasjeNodig)?.state === 'on' && staat(pasjeErIs)?.state !== 'on') || (status != null && PASJE_STAND.test(status)));
    // Geen verbinding: een verbinding van de laadpaal staat uit, of zijn stand is onbereikbaar.
    const verbinding = paal?.entiteiten.filter((e) => e.entity_id.startsWith('binary_sensor.') && klasse(e) === 'connectivity') ?? [];
    const standId = paal?.entiteiten.find((e) => e.entity_id.startsWith('sensor.') && klasse(e) !== 'power' && STAND.test(naamVan(e)));
    const offline = [...verbinding.filter((e) => staat(e)?.state === 'off'), ...(staat(standId)?.state === 'unavailable' ? [standId!] : [])].map((e) => Date.parse(staat(e)?.last_changed ?? '')).filter(Number.isFinite);
    const paalOfflineSinds = paal != null && offline.length ? new Date(Math.min(...offline)).toISOString() : null;
    // Wat een regelaar bij de laadpaal per fase toelaat (Zaptec Sense): op de laadpaal zelf, of een apparaat van dezelfde koppeling.
    const toegestaanA = paal ? toegestaanBij(paal) : null;
    const kmStand = wagen?.entiteiten.find((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'distance' && KM_STAND.test(naamVan(e)));
    const teller = paal ? tellerVan(paal) : null;
    meters.push({ auto: id, vermogen: eerst((a) => laadMeter(a)?.entity_id ?? null), km: kmStand?.entity_id ?? null, teller: teller?.entity_id ?? null });
    // Bedienen (stap 5): het apparaat met een stroom om te zetten of een pauze, de laadpaal eerst.
    const metKnop = bron.map((a) => ({ a, ...bedieningVan(a) })).find((x) => x.stroom || x.pauze) ?? null;
    // Nooit meer stroom dan de regelaar bij de laadpaal nu toelaat (ronde Energie).
    const grensA = toegestaanA?.length ? Math.floor(Math.min(...toegestaanA)) : null;
    const stroomKnop = metKnop?.stroom && grensA != null && grensA >= metKnop.stroom.min ? { ...metKnop.stroom, max: Math.min(metKnop.stroom.max, grensA) } : (metKnop?.stroom ?? null);
    bedieningen.push({
      auto: id,
      apparaat: metKnop?.a.device.id ?? null,
      stroom: stroomKnop,
      pauze: metKnop?.pauze ?? null,
      mag: !evccErIs && metKnop != null && keuze?.bedienen?.[metKnop.a.device.id] === true,
      evcc: evccErIs,
      ...(evccErIs ? evccDeel(evccVoor(standen, naam, paal?.device.name, wagen?.device.name)) : {}),
    });
    return {
      id,
      naam,
      pct,
      aangesloten,
      laadt,
      vermogenW,
      bereikKm: bereik,
      plek: ins.plek,
      paalPlek: paal ? instelling(paal.device.id).plek : null,
      accuKWh: wagen ? ins.accuKWh : null,
      laadpaal: paal && wagen ? paal.device.id : null,
      paalNaam: paalItem?.naam ?? null,
      paalStroomA: paalItem?.stroomA && grensA != null && grensA >= paalItem.stroomA.min ? { min: paalItem.stroomA.min, max: Math.min(paalItem.stroomA.max, grensA) } : (paalItem?.stroomA ?? null),
      laadgrens,
      ...(laadgrensZelf ? { laadgrensZelf: true } : {}),
      stroomA,
      volOm,
      thuis,
      kabelSinds: kabelStaat?.state === 'on' ? kabelStaat.last_changed || null : null,
      wegSinds: thuis === false ? plekStaat?.last_changed || null : null,
      fout,
      ...(gemetenOm ? { gemetenOm } : {}),
      ...(wachtOpPasje ? { wachtOpPasje } : {}),
      ...(paalOfflineSinds ? { paalOfflineSinds } : {}),
      ...(toegestaanA ? { toegestaanA } : {}),
    };
  };

  /** Wat een regelaar per fase toelaat in A (Zaptec Sense): de laadpaal zelf, anders een apparaat van dezelfde koppeling. */
  function toegestaanBij(paal: Apparaat): number[] | null {
    const kandidaten = [paal, ...lijst.map((x) => x.bron).filter((b) => b !== paal && b.platform === paal.platform)];
    for (const a of kandidaten) {
      const perFase = a.entiteiten
        .filter((e) => e.entity_id.startsWith('sensor.') && klasse(e) === 'current' && TOEGESTAAN.test(naamVan(e)))
        .map((e) => ({ fase: /(?:fase|phase|l)[\s_]*([123])(?![0-9])/.exec(naamVan(e))?.[1] ?? null, a: getal(states.get(e.entity_id)) }))
        .filter((x): x is { fase: string; a: number } => x.fase != null && x.a != null && x.a >= 0 && x.a <= 80)
        .sort((x, y) => x.fase.localeCompare(y.fase));
      if (perFase.length) return perFase.map((x) => Math.round(x.a * 10) / 10);
    }
    return null;
  }

  /** De meterstand van de laadpaal in kWh: een teller die alleen oploopt, niet die van één laadbeurt. */
  function tellerVan(paal: Apparaat): HaRegistryEntity | null {
    const tellers = paal.entiteiten.filter((e) => {
      if (!e.entity_id.startsWith('sensor.') || klasse(e) !== 'energy' || /sess|laatste|last|vandaag|today/.test(naamVan(e))) return false;
      const s = states.get(e.entity_id);
      return String(s?.attributes['state_class'] ?? '') === 'total_increasing' && /^(k|M)?Wh$/.test(String(s?.attributes['unit_of_measurement'] ?? ''));
    });
    return tellers.find((e) => /meter|total|totaal/.test(naamVan(e))) ?? tellers[0] ?? null;
  }

  /**
   * Hoe laat de auto op zijn laadgrens is (docs/auto-en-laadpaal.md): zegt de
   * auto het zelf, dan dat; anders (grens − lading) × accu / vermogen, op vijf
   * minuten. Zonder accu, lading of vermogen: niet.
   */
  function klaarOm(wagen: Apparaat | null, pct: number | null, grens: number | null, accuKWh: number | null, w: number | null): string | null {
    for (const e of wagen?.entiteiten ?? []) {
      if (!e.entity_id.startsWith('sensor.')) continue;
      const k = klasse(e);
      const n = naamVan(e);
      const s = states.get(e.entity_id);
      if (k === 'timestamp' && KLAAR_TIJD.test(n)) {
        const t = Date.parse(s?.state ?? '');
        if (Number.isFinite(t) && t > nu.getTime() && t - nu.getTime() < 3 * 86_400_000) return new Date(t).toISOString();
      }
      // Ook de laadtijd van NissanConnect: wat er nog over is (melding 132).
      if (k === 'duration' && KLAAR_TIJD.test(n) && KLAAR_DUUR.test(n) && !GEEN_KLAAR.test(n)) {
        const d = getal(s);
        const eenheid = String(s?.attributes['unit_of_measurement'] ?? 'min');
        const ms = d == null ? null : d * (eenheid === 'h' ? 3_600_000 : eenheid === 's' ? 1000 : eenheid === 'd' ? 86_400_000 : 60_000);
        if (ms != null && ms > 0 && ms < 3 * 86_400_000) return new Date(nu.getTime() + ms).toISOString();
      }
    }
    const doel = grens ?? 100;
    if (pct == null || accuKWh == null || w == null || w < 500 || pct >= doel) return null;
    const uren = (((doel - pct) / 100) * accuKWh) / (w / 1000);
    if (uren > 72) return null;
    const vijf = 5 * 60_000;
    return new Date(Math.ceil((nu.getTime() + uren * 3_600_000) / vijf) * vijf).toISOString();
  }

  /** Met evcc: het laadpunt van de auto, en of SunArc de stand mag zetten (besluit 278). */
  function evccDeel(x: EvccStand | null): { evccStand: EvccStand | null; evccMag: boolean } {
    return { evccStand: x, evccMag: x != null && keuze?.bedienen?.[x.apparaat] === true };
  }

  /** De stroom om te zetten en hoe hij pauzeert, van één apparaat. */
  function bedieningVan(a: Apparaat): { stroom: LaadBediening['stroom']; pauze: LaadPauze | null } {
    if (a.platform === 'easee') return easeeBediening(a);
    const getallen = a.entiteiten.filter((e) => e.entity_id.startsWith('number.') && String(states.get(e.entity_id)?.attributes['unit_of_measurement'] ?? '') === 'A');
    const nummer = getallen.find((e) => STROOM_ZET.test(naamVan(e)) && !GEEN_STROOM_ZET.test(naamVan(e))) ?? (getallen.length === 1 ? getallen[0] : undefined);
    let stroom: LaadBediening['stroom'] = null;
    if (nummer) {
      const s = states.get(nummer.entity_id);
      const min = Number(s?.attributes['min']);
      const max = Number(s?.attributes['max']);
      const stap = Number(s?.attributes['step'] ?? 1) || 1;
      // Onder 6 A laadt bijna geen auto; een getal dat bij 0 begint, begint hier bij 6.
      const rustMs = RUST_PLATFORM[a.platform];
      if (Number.isFinite(min) && Number.isFinite(max) && max > min && max <= 80) stroom = { id: nummer.entity_id, min: max >= 6 ? Math.max(min, 6) : min, max, stap, nuA: getal(s), ...(rustMs ? { rustMs } : {}) };
    }
    const knop = (e: HaRegistryEntity) => LAAD_KNOP.test(naamVan(e)) && !GEEN_LAAD_KNOP.test(naamVan(e));
    const schakelaar = a.entiteiten.find((e) => e.entity_id.startsWith('switch.') && knop(e));
    let pauze: LaadPauze | null = null;
    if (schakelaar) {
      const n = naamVan(schakelaar);
      pauze = { soort: 'schakelaar', id: schakelaar.entity_id, omgekeerd: /pause|pauze/.test(n) && !/resume|hervat/.test(n) };
    } else {
      const knoppen = a.entiteiten.filter((e) => e.entity_id.startsWith('button.') && (knop(e) || /stop|start/.test(naamVan(e))) && !GEEN_LAAD_KNOP.test(naamVan(e)));
      const p = knoppen.find((e) => /pause|pauze|stop/.test(naamVan(e)));
      const h = knoppen.find((e) => /resume|hervat|start/.test(naamVan(e)) && e !== p);
      if (p && h) pauze = { soort: 'knoppen', pauze: p.entity_id, hervat: h.entity_id };
    }
    return { stroom, pauze };
  }

  /**
   * Easee (besluit 277): geen getal om te zetten, maar de eigen dienst
   * `easee.set_charger_dynamic_limit` en `easee.action_command` op het apparaat.
   * Alleen een laadpaal, geen Equalizer. De stroom van nu en de grens van de
   * laadpaal staan in sensoren die Home Assistant standaard uit zet; zonder
   * grens kan Easee tot 32 A.
   */
  function easeeBediening(a: Apparaat): { stroom: LaadBediening['stroom']; pauze: LaadPauze | null } {
    if (/equalizer/i.test(l.merk(a))) return { stroom: null, pauze: null };
    const sleutel = (e: HaRegistryEntity, k: string) => e.translation_key === k || e.entity_id.endsWith(`_${k}`);
    const sensor = (k: string) => a.entiteiten.find((e) => e.entity_id.startsWith('sensor.') && sleutel(e, k));
    const nu = sensor('dynamic_charger_limit');
    const grens = getal(states.get(sensor('max_charger_limit')?.entity_id ?? ''));
    const max = grens != null && grens >= 6 && grens <= EASEE_MAX_A ? grens : EASEE_MAX_A;
    return {
      stroom: { id: nu?.entity_id ?? `sensor.easee_${a.device.id}_dynamic_charger_limit`, min: 6, max, stap: 1, nuA: nu ? getal(states.get(nu.entity_id)) : null, easee: a.device.id },
      pauze: { soort: 'easee', apparaat: a.device.id },
    };
  }

  const autos: Auto[] = wagens.length
    ? wagens.map((w) => maak(w, paalVan(w.id) ?? null, w.naam))
    : palen.map((p) => maak(null, p, palen.length === 1 ? 'De auto' : p.naam));
  return { opslag: { batterij, ...(batterijen.length > 1 ? { batterijen } : {}), auto: autos[0] ?? null, autos }, meters, bedieningen };
}

/**
 * Wat een accu nu doet (besluit 271, 275): de stand uit het vermogen, en met de
 * maat ook hoeveel erin zit, hoe laat hij vol is als hij laadt, en hoe lang hij
 * het huis nog voedt als hij levert.
 */
function accuStand(id: string, naam: string, pct: number | null, w: number | null, maat: number | null, nu: Date): Thuisbatterij {
  const stand = w == null ? null : w > RUST_W ? 'laadt' : w < -RUST_W ? 'levert' : 'rust';
  const basis: Thuisbatterij = { id, naam, pct, vermogenW: w, stand };
  if (maat == null) return basis;
  const nogKWh = pct == null ? null : Math.round((pct / 100) * maat * 10) / 10;
  let volOm: string | null = null;
  let urenNog: number | null = null;
  if (pct != null && w != null && stand === 'laadt' && pct < 100) {
    const uren = (((100 - pct) / 100) * maat) / (w / 1000);
    const vijf = 5 * 60_000;
    if (uren <= 24) volOm = new Date(Math.ceil((nu.getTime() + uren * 3_600_000) / vijf) * vijf).toISOString();
  }
  if (nogKWh != null && w != null && stand === 'levert') {
    const uren = nogKWh / (-w / 1000);
    urenNog = uren <= 48 ? Math.round(uren * 10) / 10 : null;
  }
  return { ...basis, maatKWh: maat, nogKWh, volOm, urenNog };
}

/** Is evcc er? Dan regelt evcc het laden. */
/** De standen van evcc die een stand zijn: off, pv, minpv en now, of off, smart en now. */
const EVCC_STAND = /^(off|pv|minpv|now|smart)$/;

/** Per laadpunt van evcc de keuzelijst met zijn stand (besluit 278). */
function evccStanden(l: ReturnType<typeof lezer>, states: ReadonlyMap<string, HaEntityState>): EvccStand[] {
  return l.apparaten.filter(l.isEvcc).flatMap((a) =>
    a.entiteiten.flatMap((e) => {
      if (!e.entity_id.startsWith('select.')) return [];
      const s = states.get(e.entity_id);
      const opties = Array.isArray(s?.attributes['options']) ? (s.attributes['options'] as unknown[]).filter((x): x is string => typeof x === 'string') : [];
      if (!opties.includes('now') || !opties.includes('off') || !(opties.includes('pv') || opties.includes('smart')) || !opties.every((x) => EVCC_STAND.test(x))) return [];
      const nu = s?.state && opties.includes(s.state) ? s.state : null;
      return [{ id: e.entity_id, apparaat: a.device.id, naam: naamVanApparaat(a.device), opties, nu }];
    }),
  );
}

/** Welk laadpunt van evcc bij een auto hoort: het enige, of het laadpunt met de naam van de auto of de laadpaal. */
function evccVoor(standen: readonly EvccStand[], ...namen: (string | null | undefined)[]): EvccStand | null {
  if (standen.length <= 1) return standen[0] ?? null;
  const woorden = namen.filter((n): n is string => !!n && n.trim().length >= 3).map((n) => n.trim().toLowerCase());
  const raak = standen.filter((x) => woorden.some((w) => `${x.naam} ${x.id}`.toLowerCase().includes(w)));
  return raak.length === 1 ? raak[0]! : null;
}

function l0(registers: Registers, states: ReadonlyMap<string, HaEntityState>): boolean {
  const l = lezer(registers, states);
  return l.apparaten.some(l.isEvcc);
}

/** Energie › Auto en laadpaal (besluit 259): gevonden, zelf gekozen, evcc, en wat er nog te kiezen is. */
export function ladenView(registers: Registers, states: ReadonlyMap<string, HaEntityState>, keuze: LadenKeuze | null, accuKeuze: AccuKeuze | null = null): LadenView {
  const l = lezer(registers, states);
  const alsAccu = new Set(accuKeuze?.zelf ?? []);
  const { lijst, evcc } = laadApparaten(l, states, keuze, alsAccu);
  const al = new Set([...lijst.map((x) => x.id), ...evcc.map((a) => a.device.id), ...alsAccu]);
  // Kiezen kan uit apparaten die iets meten wat bij laden hoort; geen thuisbatterij.
  const kandidaten = l.apparaten
    .filter((a) => !al.has(a.device.id) && !l.isBatterij(a) && a.entiteiten.some((e) => LAAD_KLASSEN.has(l.klasse(e) ?? '')))
    .map((a) => ({ id: a.device.id, naam: naamVanApparaat(a.device) }))
    .sort((x, y) => x.naam.localeCompare(y.naam, 'nl'))
    .slice(0, 300);
  return {
    apparaten: lijst.map(({ bron: _b, ...x }) => x),
    kandidaten,
    evcc: evcc.map((a) => {
      const kan = evccStanden(l, states).some((x) => x.apparaat === a.device.id);
      return { id: a.device.id, naam: naamVanApparaat(a.device), kanBedienen: kan, bedienen: kan && keuze?.bedienen?.[a.device.id] === true };
    }),
    instelling: keuze?.instelling ?? {},
  };
}

const ID = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * Leest de keuzes zoals de pagina ze stuurt (besluit 259): alleen vormen, geen
 * entiteiten. Een onbekend apparaat kan geen kwaad: wat Home Assistant niet
 * kent, telt nergens mee.
 */
export function leesLaden(raw: unknown): { keuze: LadenKeuze | null } | { fout: string } {
  if (raw == null) return { keuze: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { fout: 'auto en laadpaal: verwacht een object' };
  const r = raw as Record<string, unknown>;
  const obj = (v: unknown) => (v == null ? {} : typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const aanRaw = obj(r['aan']);
  const rolRaw = obj(r['rol']);
  const insRaw = obj(r['instelling']);
  const bedRaw = obj(r['bedienen']);
  if (!aanRaw || !rolRaw || !insRaw || !bedRaw) return { fout: 'auto en laadpaal: aan, rol, instelling en bedienen zijn per apparaat' };
  if (Object.keys(bedRaw).length > 20) return { fout: 'auto en laadpaal: te veel apparaten' };
  const bedienen: Record<string, boolean> = {};
  for (const [id, v] of Object.entries(bedRaw)) {
    if (!ID.test(id) || typeof v !== 'boolean') return { fout: 'auto en laadpaal: bedienen is per apparaat ja of nee' };
    if (v) bedienen[id] = true;
  }
  if (Object.keys(aanRaw).length > 40 || Object.keys(rolRaw).length > 20 || Object.keys(insRaw).length > 20) return { fout: 'auto en laadpaal: te veel apparaten' };
  const aan: Record<string, boolean> = {};
  for (const [id, v] of Object.entries(aanRaw)) {
    if (!ID.test(id) || typeof v !== 'boolean') return { fout: 'auto en laadpaal: aan is per apparaat ja of nee' };
    aan[id] = v;
  }
  const rol: Record<string, LaadRol> = {};
  for (const [id, v] of Object.entries(rolRaw)) {
    if (!ID.test(id) || (v !== 'auto' && v !== 'laadpaal')) return { fout: 'auto en laadpaal: een apparaat is een auto of een laadpaal' };
    rol[id] = v;
  }
  const instelling: Record<string, AutoInstelling> = {};
  for (const [id, v] of Object.entries(insRaw)) {
    const i = obj(v);
    if (!ID.test(id) || !i) return { fout: 'auto en laadpaal: onbekende instelling' };
    const accu = i['accuKWh'] ?? null;
    if (accu !== null && (typeof accu !== 'number' || !Number.isFinite(accu) || accu < 5 || accu > 250)) return { fout: 'de accu is 5 tot 250 kWh' };
    const paal = i['laadpaal'] ?? null;
    if (paal !== null && (typeof paal !== 'string' || !ID.test(paal))) return { fout: 'de laadpaal is een apparaat uit Home Assistant' };
    const plek = i['plek'] ?? null;
    if (plek !== null && !AUTO_PLEKKEN.includes(plek as AutoPlek)) return { fout: 'de auto staat op de oprit, onder de carport of in de garage' };
    // Kabel vergeten (besluit 263): een tijd en een %, of uit.
    const k = i['kabel'];
    let kabel: AutoInstelling['kabel'];
    if (k !== undefined && k !== null) {
      const ko = obj(k);
      const om = ko?.['om'];
      const pct = ko?.['pct'] ?? null;
      if (!ko || typeof om !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(om)) return { fout: 'kabel vergeten: om is een tijd als 21:00' };
      if (pct !== null && !KABEL_PCT.includes(pct as (typeof KABEL_PCT)[number])) return { fout: `kabel vergeten: onder ${KABEL_PCT.join(', ')}%, of uit` };
      kabel = { om, pct: pct as number | null };
    }
    // De laadgrens, zelf gekozen: een heel % van 50 tot 100, of niets.
    const grens = i['laadgrens'] ?? null;
    if (grens !== null && (typeof grens !== 'number' || !Number.isInteger(grens) || grens < 50 || grens > 100)) return { fout: 'de laadgrens is 50 tot 100%' };
    instelling[id] = { accuKWh: accu === null ? null : Math.round((accu as number) * 10) / 10, laadpaal: paal as string | null, plek: plek as AutoPlek | null, ...(kabel ? { kabel } : {}), ...(grens !== null ? { laadgrens: grens as number } : {}) };
  }
  if (!Object.keys(aan).length && !Object.keys(rol).length && !Object.keys(instelling).length && !Object.keys(bedienen).length) return { keuze: null };
  return { keuze: { aan, rol, instelling, ...(Object.keys(bedienen).length ? { bedienen } : {}) } };
}
