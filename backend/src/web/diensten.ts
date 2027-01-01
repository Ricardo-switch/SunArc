/**
 * De gedeelde context van de webserver (besluit 180, verder geknipt op
 * 23 oktober 2026): de opties, de toegang, wie er kijkt, de live-verbinding en
 * de caches. De routes per onderwerp (`routes/`) krijgen hem mee als `d`; zo
 * staan ze in eigen bestanden zonder dat er iets aan hun werking verandert.
 */

import { besluitMetCv } from './cv.js';
import { kopPlekken } from './kop-plekken.js';
import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Geometry, SiteConfig } from '../core/model.js';
import type { LiveSnapshot } from '../adapters/homeassistant/shadow.js';
import { startOfLocalDay, TodayCache, todayReport, withHistory, type TodayReport } from './today.js';
import { SolarHistory, learnSolar } from './solar-learn.js';
import { kamersMetAlleenMeter, ThermischLeer } from './thermisch.js';
import type { YieldReport } from './yield.js';
import type { accuJaar } from './accu.js';
import { LANGS } from './assistant.js';
import type { Lang } from './assistant.js';
import type { Punt } from './kaart.js';
import { bedienbaar, type Bedienbaar } from './opdracht.js';
import { residentView, type ResidentView } from './resident.js';
import { zonNuVan } from './assistant.js';
import { sunPosition } from '../core/sun.js';
import { weatherReport, type WeatherReport } from './weather.js';
import { kindOfCode } from './open-meteo.js';
import { SESSION_COOKIE, cookieValue, ingressVisitor, type Access, type Visitor } from './auth.js';
import type { Wie } from './bewoners.js';
import { LiveStroom } from './live.js';
import { lichtRecept, type Lichtrecept } from './lichtrecept.js';
import { MEEKIJKEN, type Schaduw } from './meekijken.js';
import { Luisterpost } from './luisterpost.js';
import { Gesprekken } from './brein.js';
import type { WebOptions } from './server-opties.js';

export interface Verzoek {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly url: URL;
  readonly path: string;
  readonly method: string;
  readonly access: Access;
}

/** Waarom er geen weer is, met een code die de app in gewone woorden zegt. */
export interface GeenWeer {
  readonly wachten: string;
  /** `plaats`: onbekend waar het huis staat. `bron`: geen weerbron gekozen. `nogNiets`: de bron gaf nog niets. */
  readonly code: 'plaats' | 'bron' | 'nogNiets';
}

/**
 * De taal van de pagina (besluit 185): `?taal=` of de kop `x-taal`, die de app
 * meestuurt. Niet Accept-Language: die zet de browser zelf, en dan zou de
 * uitleg wisselen met de taal van de telefoon in plaats van die van de app.
 */
export function taalVan(x: unknown): Lang {
  const t = Array.isArray(x) ? x[0] : x;
  return typeof t === 'string' && (LANGS as readonly string[]).includes(t) ? (t as Lang) : 'nl';
}

export class Diensten {
  readonly options: WebOptions & { host: string; write: (line: string) => void };
  readonly live: LiveStroom;
  /** De toegang van een verzoek op de eigen poort; de rest volgt `access`. */
  readonly toegang = new WeakMap<IncomingMessage, Access>();
  /** Het adres van de eigen poort in Tailscale, zodra een ingelogde beheerder het gebruikte; null tot dan. */
  eigenAdres: string | null = null;
  today: TodayCache | null = null;
  /** Het weerrapport, tien minuten vastgehouden: vijf dagen zon uitrekenen kost wat. */
  weather: { atMs: number; report: WeatherReport; geometry: Geometry | null; bron: string | null } | null = null;
  solar: SolarHistory | null = null;
  /** Hoe het huis warmte vasthoudt (besluit 231), één keer per dag geleerd. */
  thermisch: ThermischLeer | null = null;
  /** Het gespreksgeheugen van de assistent (besluit 213): per scherm de laatste beurten. */
  readonly gesprekken = new Gesprekken();

  constructor(options: WebOptions) {
    this.options = {
      ...options,
      host: options.host ?? '0.0.0.0',
      write: options.write ?? ((line) => console.log(line)),
    };
    this.live = new LiveStroom({
      laatste: () => this.options.latest(),
      metBewoner: (snapshot, taal) => this.withResident(snapshot, taalVan(taal)),
      huis: () => this.options.house?.() ?? null,
    });
  }

  /** De toegang voor dit verzoek: die van de eigen poort, of anders die van de dienst. */
  #luisterpost: Luisterpost | null = null;
  /** De microfoon via de dienst (besluit 150), één voor alle schermen; null als luisteren niet kan. */
  get luisterpost(): Luisterpost | null {
    const deur = this.options.luisteren;
    if (deur == null) return null;
    this.#luisterpost ??= new Luisterpost(deur);
    return this.#luisterpost;
  }

  /** Kijkt SunArc alleen mee, of regelt het zelf (meekijken.ts)? De assistent en de zinnen van een kamer volgen dit. */
  get meekijken(): Schaduw {
    return this.options.meekijken?.() ?? MEEKIJKEN;
  }

  access(req: IncomingMessage): Access {
    return this.toegang.get(req) ?? this.options.access;
  }

  /** Inlogpogingen die onderweg zijn: de waarde voor Home Assistant, met de terugweg. */
  readonly pending = new Map<string, { terug: string; untilMs: number }>();

  /**
   * Opbrengst per periode, bewaard (besluit 125). Een afgelopen periode
   * verandert niet meer: die blijft tot de meters of prijzen veranderen. De
   * lopende periode komt meteen uit de bewaarde, en wordt op de achtergrond
   * opnieuw uitgerekend als hij ouder is dan twee minuten. De sleutel is het
   * begin van de periode, zodat elke datum in hetzelfde jaar hetzelfde vindt.
   */
  readonly yieldCache = new Map<string, { atMs: number; report: YieldReport }>();
  readonly yieldBusy = new Map<string, Promise<YieldReport | null>>();
  /** De laatste batterijsom (besluit 230), met de meters waarmee hij is uitgerekend. */
  accu: { sleutel: string; atMs: number; som: Awaited<ReturnType<typeof accuJaar>> } | null = null;
  /** Of de bewaarde som al van schijf is gelezen: na een herstart één keer (web/accu.ts, ACCU_FILE). */
  accuGelezen: Promise<void> | null = null;
  /** De som van de thuisbatterij die nu op de achtergrond loopt, zodat er maar één tegelijk rekent. */
  accuBezig: Promise<void> | null = null;

  /** Wie er kijkt (besluit 147): het account, of het een beheerder is, en de naam. Een gast is nooit beheerder. */
  async wie(req: IncomingMessage): Promise<Wie & { readonly naam: string }> {
    const access = this.access(req);
    if (access.kind === 'open') return { userId: null, beheerder: true, naam: '' };
    const v = await this.bezoeker(req);
    const g = this.options.bewoners?.gast?.(v?.userId ?? null);
    const gast = g?.gast === true;
    const alleenBedienen = this.options.bewoners?.schermBedientAlleen?.(v?.userId ?? null) === true;
    return { userId: v?.userId ?? null, beheerder: v?.rol === 'beheerder' && !gast && !alleenBedienen, naam: v?.naam ?? '', ...(gast ? { gastThuis: g?.thuis === true } : {}), ...(alleenBedienen ? { alleenBedienen } : {}) };
  }

  /** Is wie er kijkt de hoofdgebruiker (besluit 151)? Zonder inlog (alleen in tests) mag alles. */
  async hoofd(req: IncomingMessage): Promise<boolean> {
    if (this.access(req).kind === 'open') return true;
    return this.options.gegevens?.hoofd(await this.wie(req)) === true;
  }

  /** Een scherm terwijl er alleen gasten thuis zijn (besluit 351): dan alleen bedienen. */
  async schermBedientAlleen(req: IncomingMessage): Promise<boolean> {
    if (this.access(req).kind === 'open' || this.options.bewoners?.schermBedientAlleen == null) return false;
    const v = await this.bezoeker(req);
    return this.options.bewoners.schermBedientAlleen(v?.userId ?? null);
  }

  /** Of wie er kijkt een gast is, en thuis (besluit 147). */
  async gast(req: IncomingMessage): Promise<{ readonly gast: boolean; readonly thuis: boolean | null } | null> {
    if (this.access(req).kind === 'open' || this.options.bewoners?.gast == null) return null;
    const v = await this.bezoeker(req);
    return this.options.bewoners.gast(v?.userId ?? null);
  }

  /** Wie er kijkt: bij een eigen inlog de sessie, achter Ingress Home Assistant (besluit 161). Zonder inlog niemand. */
  async bezoeker(req: IncomingMessage): Promise<Visitor | null> {
    const access = this.access(req);
    if (access.kind === 'sessions') return access.store.visitor(cookieValue(req, SESSION_COOKIE));
    if (access.kind === 'ingress') return ingressVisitor(req, access.beheerders);
    return null;
  }

  /** Een vraag van de assistent van Home Assistant met de juiste sleutel (besluit 147). */
  metSleutel(req: IncomingMessage, url: URL, path: string): boolean {
    const sleutel = this.options.sleutel;
    // De vragen, en de kamers voor de zinnen van de integratie (besluit 184).
    if (sleutel == null || (path !== '/api/vraag' && path !== '/api/assist')) return false;
    const kop = String(req.headers.authorization ?? '');
    return this.#klopt(kop.startsWith('Bearer ') ? kop.slice(7).trim() : (url.searchParams.get('sleutel') ?? ''));
  }

  /**
   * Dezelfde sleutel voor het teken van leven (besluit 363), maar alleen in de
   * kop: in het adres kan hij in een logboek komen. Die route staat niet in
   * `metSleutel`, want zij vraagt de sleutel altijd, ook van wie is ingelogd.
   */
  sleutelInKop(req: IncomingMessage): boolean {
    const kop = String(req.headers.authorization ?? '');
    return kop.startsWith('Bearer ') && this.#klopt(kop.slice(7).trim());
  }

  /** In bytes vergelijken: met andere tekens kan het aantal bytes verschillen, en dan geeft timingSafeEqual een fout. */
  #klopt(gegeven: string): boolean {
    if (this.options.sleutel == null) return false;
    const a = Buffer.from(gegeven);
    const b = Buffer.from(this.options.sleutel);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  /**
   * Het besluit onbewerkt, met het bewonerscontract ernaast (76, 94): per kamer
   * de stand in woorden, uitgerekend in de dienst. De kern blijft wat hij was;
   * de proefomgeving leest `bewoner`, de schaduwweergave de rest.
   */
  withResident(snapshot: LiveSnapshot, taal: Lang = 'nl'): LiveSnapshot & { bewoner?: ResidentView } {
    const config = this.config();
    if (config == null) return snapshot;
    // Waar de zon staat: "wacht op zon" zegt het niet als hij onder is.
    const loc = this.options.location?.() ?? null;
    const zon = loc ? sunPosition(Date.now(), loc.latDeg, loc.lonDeg) : null;
    const metZon = zon ? { ...snapshot, zonNu: zonNuVan(zon.elevationDeg, zon.azimuthDeg) } : snapshot;
    // Met de thuisaccu (besluit 272): het verbruik van nu klopt pas als zijn laden en leveren meetellen.
    // De stand met wat er meespeelt (besluit 286): met de hand uit de app, en de lampen van de langere avond pas als dat nodig is.
    const hand = this.options.hand;
    const stand = {
      hand: hand?.hand.terugzetten ?? [],
      // Wat aan het apparaat zelf werd bijgesteld (besluit 367): wanneer, wat, en tot wanneer.
      ...(this.options.ingrepen ? { ingreep: (actuatorId: string) => this.options.ingrepen?.nu()[actuatorId] ?? null } : {}),
      ...(this.options.toestand ? { toestand: this.options.toestand } : {}),
      // Ook klimaat buiten de regeling, zoals het tuinhuis (daar stond climate.tuinhuis in plaats van zijn naam).
      naamVan: (id: string) => config.actuators.find((a) => a.ref.id === id)?.name ?? hand?.schakelaars().find((s) => s.id === id)?.naam ?? hand?.los?.().find((s) => s.id === id)?.naam ?? null,
      lampenAan: () => {
        const ids = new Set(config.schedule.eveningExtensionLights.map((r) => r.id));
        const huis = this.options.house?.(taal) ?? null;
        return (huis?.etages ?? []).flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten).filter((a) => a.soort === 'licht' && a.aan && (ids.has(a.id) || a.leden?.some((m) => ids.has(m)))).map((a) => a.naam);
      },
    };
    // Een radiatorknop verwarmt pas als de cv brandt, en zones in de kop (besluit 377): uit het huis van nu.
    const huis = this.options.house?.(taal) ?? null;
    const plekken = kopPlekken(huis, new Set(stand.hand.map((h) => h.id)));
    const bewoner = residentView(config, besluitMetCv(metZon, huis?.cv), taal, this.meekijken, this.options.accu?.nuW() ?? null, stand, plekken);
    return { ...snapshot, bewoner: { ...bewoner, regelKlaar: this.options.regelKlaar?.() ?? 0 } };
  }

  /**
   * Hoe het huis warmte vasthoudt, op de achtergrond: kort na
   * het opstarten als er nog niets bewaard is, en verder elke nacht. Zo hoeft
   * een pagina nooit te wachten op het lezen van een half jaar logboek.
   */
  startThermisch(): void {
    const logDir = this.options.logDir;
    if (logDir == null) return;
    this.thermisch ??= new ThermischLeer({ logDir });
    // Wat de cv is (besluit 377): een radiatorknop verwarmt alleen als de cv brandt, ook bij het leren.
    const cv = () => {
      const c = this.options.house?.()?.cv;
      return c ? { ketel: c.ketel, knoppen: c.knoppen } : null;
    };
    // De kamers met alleen een meter (besluit 406): die leert het ook.
    const kamers = () => kamersMetAlleenMeter(this.options.house?.()?.etages ?? []);
    this.thermisch.achtergrond(() => this.config(), { meld: (tekst) => this.options.write(`  ${tekst}`), cv, kamers });
  }

  stopThermisch(): void {
    this.thermisch?.stop();
  }

  /** De configuratie zoals hij nu is (besluit 130). */
  config(): SiteConfig | null {
    return this.options.configNow?.() ?? this.options.config;
  }

  /**
   * Het weer van de komende dagen (besluit 105), tien minuten vastgehouden. Bewaart
   * meteen wat er voor morgen verwacht wordt, zodat het huis die verwachting na
   * die dag naast de werkelijke opbrengst kan leggen; main roept dit daarom elke
   * tien minuten aan, ook als niemand kijkt.
   */

  async weatherNow(): Promise<WeatherReport | GeenWeer> {
    const config = this.config();
    const location = this.options.location?.() ?? null;
    const weather = this.options.weather;
    const logDir = this.options.logDir;
    // Zonder panelen is er geen ligging van het dak, maar wel weer: dan een rapport zonder opbrengst.
    if (weather == null || config == null || location == null || logDir == null) {
      return { wachten: 'het weer komt zodra bekend is waar het huis staat', code: 'plaats' };
    }
    const geometry = config.geometry ?? null;
    const now = Date.now();
    const forecast = weather.forecast();
    // Een andere ligging (besluit 157) rekent meteen opnieuw, net als ander weer van nu (een bui) of een
    // klok die terugsprong, zoals de dagschuif van het voorbeeldhuis (besluit 243).
    const nuSoort = forecast.find((f) => f.offset === 0)?.soort ?? null;
    const bron = weather.bron?.() ?? null;
    const w = this.weather;
    if (w != null && now >= w.atMs && now - w.atMs < 10 * 60_000 && w.geometry === geometry && w.report.vandaag.soort === nuSoort && w.bron === bron) return w.report;
    if (forecast.length === 0) return { wachten: 'er is nog geen weerverwachting; kies een weerbron bij Extra’s', code: weather.gekozen?.() === false ? 'bron' : 'nogNiets' };
    this.solar ??= new SolarHistory({ logDir });
    this.today ??= new TodayCache(logDir, config);
    let todayWh = 0;
    if (geometry != null) {
      try {
        await this.solar.refresh();
      } catch {
        // Dan met wat er al was.
      }
      todayWh = await this.vandaag().then(
        (t) => t?.zonWh ?? 0,
        () => 0,
      );
    }
    await weather.log.load();
    const report = weatherReport({
      forecast,
      predicted: weather.log.current,
      expected: weather.log.expected,
      solarDays: this.solar.current,
      geometry,
      location,
      learned: geometry == null ? null : learnSolar(this.solar.current, geometry, location),
      todayWh,
      nowMs: now,
      timeZone: config.timezone,
      ...(bron != null ? { bron } : {}),
      ...(weather.uren ? { uren: weather.uren(), soortVanCode: kindOfCode } : {}),
    });
    this.weather = { atMs: now, report, geometry, bron };
    const morgen = report.dagen[0];
    if (morgen?.zonkansPct != null && morgen.verwachtKwh != null && morgen.kwartieren) {
      await weather.log.note(morgen.datum, morgen.zonkansPct, { kwh: morgen.verwachtKwh, kwartieren: morgen.kwartieren.map((q) => q.verwachtW) }).catch(() => {
        // Niet bewaard: de volgende keer opnieuw.
      });
    }
    return report;
  }

  /** Wat de assistent nu mag bedienen (besluit 148): dezelfde grenzen als de knoppen. */
  bedienbaar(): Bedienbaar {
    const licht = this.lichtMag();
    return bedienbaar(this.options.house?.() ?? null, { licht, scenes: licht && this.options.lights?.scenesEnabled === true, schermen: this.schermMag() }, this.lichtRecept());
  }

  /** Licht dat bij het moment past (besluit 209): de klok, de zon, en het weer dat de dienst al had. */
  lichtRecept(nuMs = Date.now()): Lichtrecept | null {
    const config = this.config();
    if (config == null) return null;
    const loc = this.options.location?.() ?? null;
    const zon = loc ? sunPosition(nuMs, loc.latDeg, loc.lonDeg) : null;
    return lichtRecept({ nuMs, tijdzone: config.timezone, zonHoogteDeg: zon?.elevationDeg ?? null, weer: this.weather?.report.vandaag.soort ?? null });
  }

  /**
   * Vandaag uit het logboek, met de kwartieren zonder eigen meting uit de
   * statistiek van Home Assistant. Eerst deed alleen de pagina
   * Vandaag dat; de assistent en het weer telden alleen het logboek, en zeiden op
   * de eerste dag "bijna niets geleverd" terwijl Vandaag 3,1 kWh liet zien (30
   * oktober 2026). Null zonder logboek.
   */
  async vandaag(gisteren = false): Promise<TodayReport | null> {
    const config = this.config();
    const logDir = this.options.logDir;
    if (config == null || logDir == null) return null;
    this.today ??= new TodayCache(logDir, config);
    let rapport = await (gisteren ? this.today.yesterday() : this.today.get());
    const historie = this.options.historie;
    if (historie && rapport.kwartieren.some((q) => q.zonW == null || q.netW == null)) {
      const h = await historie(rapport.vanMs, rapport.totMs).catch(() => null);
      if (h) rapport = withHistory(rapport, h.zon, h.net);
    }
    return rapport;
  }

  /** Een dag tot een week terug uit het logboek, voor terugkijken met een vraag (besluit 445). De laatste paar blijven in het geheugen: die veranderen niet meer. */
  async dagTerug(dagen: number): Promise<TodayReport | null> {
    if (dagen <= 1) return this.vandaag(dagen === 1);
    const config = this.config();
    const logDir = this.options.logDir;
    if (config == null || logDir == null) return null;
    const dag = startOfLocalDay(Date.now(), config.timezone);
    const sleutel = `${dag}:${dagen}`;
    let r = this.#dagen.get(sleutel);
    if (!r) {
      r = todayReport(logDir, config, Date.now(), dagen);
      this.#dagen.set(sleutel, r);
      r.catch(() => this.#dagen.delete(sleutel));
      while (this.#dagen.size > 4) this.#dagen.delete(this.#dagen.keys().next().value!);
    }
    return r;
  }
  readonly #dagen = new Map<string, Promise<TodayReport>>();

  /** Schermen bedienen: de installatie staat het toe, en het staat aan bij Functies (besluit 121). */
  schermMag(): boolean {
    return this.options.covers != null && (this.options.schermenAan?.() ?? true);
  }

  /** Licht bedienen: de installatie staat het toe, en de bewoner heeft het aan (besluit 111). */
  lichtMag(): boolean {
    return this.options.lights != null && (this.options.lichtAan?.() ?? true);
  }

  /** Wat de kaart zei, per ligging, een dag lang: OpenStreetMap is van iedereen. */
  kaart = new Map<string, { at: number; omtrek: readonly Punt[] | null }>();

  /** Hoeveel live-beelden er nu lopen; meer dan dit belast Home Assistant en de NAS te veel. */
  liveStreams = 0;
}
