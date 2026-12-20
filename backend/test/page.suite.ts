/**
 * De echte pagina in een echte browser (besluit 69).
 *
 * De webtests controleren wat de server stuurt; deze controleert wat een
 * browser ervan maakt. Bij het hernoemen van besluit 59 bleek hoe dun die grens
 * is: de pagina leest de sleutels van de API letterlijk (`dekking`, `versie`,
 * `versies`), en niets anders bewaakte dat beide kanten dezelfde gebruiken.
 *
 * De server draait in dit proces, met de gebouwde weergave uit `backend/web`
 * en gegevens die lijken op wat de NAS stuurt: een echt besluit van de arbiter
 * over een minuut uit de vaste replay, en een terugblik over drie dagen logboek
 * met twee versies. De browser is headless Chromium via Playwright.
 *
 * Alleen met `HEMS_PAGE_TEST=1`: de rest van de suite heeft geen browser nodig.
 * De CI zet hem aan in een eigen taak. Lokaal kan het met de Edge die er al
 * staat: `HEMS_PAGE_TEST=1 HEMS_PAGE_BROWSER=msedge npx vitest run test/page-`.
 *
 * In vier delen (17 november 2026, kwaliteitsronde stap 2): dit bestand is de
 * suite, `page-1.test.ts` tot `page-4.test.ts` laden hem elk in een eigen
 * proces met een eigen server en browser, en draaien elk een aaneengesloten
 * deel van de tests, in de volgorde van dit bestand, tussen de plekken met
 * `volgendDeel()`. Zo draaien ze tegelijk.
 * Eén deel apart: `npx vitest run test/page-2`.
 *
 * Faalt een weergavetest, dan bewaart hij een Playwright-trace in
 * `test-results/`: elke stap met een schermafdruk, de netwerkverzoeken en de
 * console. De CI bewaart die map dan als artefact; openen kan op
 * trace.playwright.dev, of met `npx playwright show-trace`.
 */

import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it as vitestIt } from 'vitest';
import { chromium, type Browser, type BrowserContextOptions, type Locator, type Page } from 'playwright';

import type { LiveSnapshot } from '../src/adapters/homeassistant/shadow.js';
import { recordRun } from '../src/adapters/runs.js';
import { decide } from '../src/core/decide.js';
import { Cursor, configAt, loadHistory, snapshot } from '../src/replay/reconstruct.js';
import { DivergenceCache } from '../src/web/divergence.js';
import { MeldingenStore } from '../src/web/meldingen.js';
import { changelog, updateView } from '../src/web/bijwerken.js';
import { FeedbackLog } from '../src/web/feedback.js';
import { WebServer } from '../src/web/server.js';
import { buildHouse, knownForLayout, proposeLayout } from '../src/web/house.js';
import { LayoutStore } from '../src/web/layout.js';
import { FunctiesStore, functiesGevonden } from '../src/web/functies.js';
import { LightSwitch } from '../src/web/lights.js';
import { UitstelStore } from '../src/web/uitstel.js';
import { STANDAARD_TEL, VoorkeurenStore } from '../src/web/voorkeuren.js';
import { accuView, type Opslag } from '../src/web/opslag.js';
import { WeatherLog } from '../src/web/weather.js';
import { EnergyStore, importFromPrefs, type EnergySource } from '../src/web/energy.js';
import { THERMISCH_FILE, type ThermischRapport } from '../src/web/thermisch.js';
import { ConnectionStore, connectionView, type FoundAppliance, type FoundPhase, type FoundPower } from '../src/web/aansluiting.js';
import { naarRd, type CityJson } from '../src/web/bag3d.js';
import { vinger } from './vinger.js';

/** Wat het thermisch model zou hebben geleerd (besluit 231): twee kamers, de woonkamer zekerder dan de zolder. */
const THERMISCH_VOORBEELD = (nu: number): ThermischRapport => ({
  versie: 1,
  dag: new Date(nu).toISOString().slice(0, 10),
  sindsMs: Date.parse('2026-09-05T15:00:00Z'),
  dagen: 56,
  stand: 'leert',
  zones: [
    { id: 'woonkamer', naam: 'Woonkamer', k: 0.0082, tauUur: 122, rustUren: 555, zonPerKw: 0.28, zonKwartieren: 910, zeker: { afkoelen: 4, zon: 3 }, apparaten: [
      { id: 'nest', naam: 'Nest', stand: 'verwarmt', perUur: null, kwartieren: 181, zeker: 0 },
      { id: 'airco-woonkamer', naam: 'Airco woonkamer', stand: 'verwarmt', perUur: 1.02, kwartieren: 16, zeker: 1 },
      { id: 'airco-woonkamer', naam: 'Airco woonkamer', stand: 'koelt', perUur: -0.39, kwartieren: 294, zeker: 3 },
    ] },
    { id: 'zolder', naam: 'Zolder', k: 0.0102, tauUur: 98, rustUren: 541, zonPerKw: 0.29, zonKwartieren: 879, zeker: { afkoelen: 4, zon: 3 }, apparaten: [
      { id: 'airco-zolder', naam: 'Airco zolder', stand: 'verwarmt', perUur: null, kwartieren: 0, zeker: 0 },
      { id: 'airco-zolder', naam: 'Airco zolder', stand: 'koelt', perUur: -0.59, kwartieren: 63, zeker: 2 },
    ] },
  ],
});

/**
 * Een Home Assistant met een Energie-dashboard (besluit 102): net, zon, gas en
 * een airco, elke dag hetzelfde, een jaar eerder 80%.
 */
const ENERGY_SOURCE: EnergySource = {
  prefs: async () => ({
    energy_sources: [
      { type: 'grid', flow_from: [{ stat_energy_from: 'sensor.afname', number_energy_price: 0.25 }], flow_to: [{ stat_energy_to: 'sensor.terug' }] },
      { type: 'solar', stat_energy_from: 'sensor.zon' },
      { type: 'gas', stat_energy_from: 'sensor.gas', number_energy_price: 1.3 },
    ],
    device_consumption: [{ stat_consumption: 'sensor.airco', name: 'Airco woonkamer' }],
  }),
  meters: async () => [
    { id: 'sensor.afname', naam: 'P1 afname', soort: 'energy', rol: 'afname' },
    { id: 'sensor.terug', naam: 'P1 teruglevering', soort: 'energy', rol: 'teruglevering' },
    { id: 'sensor.zon', naam: 'SolarEdge opgewekt', soort: 'energy', rol: 'zon' },
    { id: 'sensor.airco', naam: 'Airco woonkamer energie', soort: 'energy', rol: 'apparaat' },
    { id: 'sensor.tv', naam: 'Tv energie', soort: 'energy', rol: 'apparaat' },
    { id: 'sensor.p1_totaal', naam: 'P1 import totaal', soort: 'energy', rol: 'afname' },
    { id: 'sensor.gas', naam: 'Gasmeter', soort: 'volume', rol: 'gas' },
  ],
  changes: async (ids, startMs, endMs, period) => {
    const hourly: Record<string, (h: number) => number> = {
      'sensor.afname': (h) => (h >= 10 && h < 17 ? 0 : 0.4),
      'sensor.terug': (h) => (h >= 10 && h < 17 ? 1 : 0),
      'sensor.zon': (h) => (h >= 10 && h < 17 ? 2 : 0),
      'sensor.airco': (h) => (h === 12 || h === 13 ? 0.5 : 0),
      'sensor.gas': (h) => (h === 7 ? 0.2 : 0),
    };
    const scale = (t: number) => (new Date(t).getUTCFullYear() < 2026 ? 0.8 : 1);
    const step = period === 'hour' ? 3_600_000 : 86_400_000;
    return Object.fromEntries(
      // Een statistiek die Home Assistant niet heeft, komt niet terug (issue 128).
      ids.filter((id) => hourly[id]).map((id) => {
        const rows = [];
        for (let t = startMs; t < endMs; t += step) {
          const h = (new Date(t).getUTCHours() + 2) % 24;
          const v = period === 'hour' ? hourly[id]!(h) : Array.from({ length: 24 }, (_, x) => hourly[id]!(x)).reduce((a, b) => a + b, 0);
          rows.push({ startMs: t, change: v * scale(t) });
        }
        return [id, rows];
      }),
    );
  },
};
import { SessionStore, type HaAccount } from '../src/web/auth.js';
import { BewonersStore, GEEN_BEWONERS, alsScherm, bewonersView, comfortVanBewoner, gastStand, herken, leesActie, personenUit, profielenVan, trackersUit, voegToe, voerUit, vrijeAccounts, type Bewoners } from '../src/web/bewoners.js';
import { registers as houseRegisters, states as houseStates } from './house-fixture.js';
import { klaarzetten } from '../src/web/klaarzetten.js';
import { leesLosseLaadpaal, losseSensoren } from '../src/web/schakelaars.js';
import type { LosseLaadpaal } from '../src/web/opslag.js';
import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { klaarFuncties } from '../src/web/klaarzetten-functies.js';
import { Sluipverbruik } from '../src/web/sluipverbruik.js';
import { CoverSwitch } from '../src/web/covers.js';
import type { HouseBattery, HouseReport } from '../src/web/house.js';

/** Schermopdrachten die de nagemaakte Home Assistant kreeg (besluit 121). */
const coverCalls: string[] = [];
/** De accounts in Home Assistant (besluit 402): wie SunArc al kent, een tablet die alleen lokaal inlogt, en wat nooit een scherm wordt. */
const haAccountsTest: HaAccount[] = [
  { id: 'u', name: 'Test', is_active: true },
  { id: 'u-noor', name: 'Noor Cornelissen', is_active: true },
  { id: 'u-wand', name: 'Wand', is_active: true, local_only: true },
  { id: 'u-tablet', name: 'Tablet keuken', is_active: true, local_only: true },
  { id: 'u-sup', name: 'Supervisor', is_active: true, system_generated: true },
  { id: 'u-oud', name: 'Oud', is_active: false },
];
/** Bijwerken vanuit de app (21 oktober 2026): of er een versie klaarstaat, en hoe vaak er op Bijwerken getikt is. */
const updateNu = { klaar: false, installeer: 0, zoek: 0, herstart: 0 };
let meldingenStore: MeldingenStore;
/** Batterijen die een test erbij zet (besluit 122); leeg is: wat het huis zegt. */
let extraBatterijen: HouseBattery[] = [];
/** De integratie in Home Assistant (besluit 184), zoals de nagebootste add-on hem ziet. */
let integratieNu: { kan: boolean; staat: 'nee' | 'add-on' | 'anders'; versie: string | null; nieuw: string | null; oud: 'nee' | 'add-on' | 'rest' | 'anders'; geladen: string | null; toegevoegd: boolean | null } = { kan: true, staat: 'nee', versie: null, nieuw: VERSIE, oud: 'nee', geladen: null, toegevoegd: null };
/** De proefmeldingen die de app vroeg (besluit 183), per account. */
const proefmeldingen: (string | null)[] = [];
/** Een thuisbatterij en een auto die een test erbij zet (besluit 182); null is: wat het huis zegt. */
let extraOpslag: Opslag | null = null;
/** Laden met de hand (besluit 262): wat de pagina stuurde, en wat er nu met de hand loopt. */
const ladenGestuurd: unknown[] = [];
/** Met evcc in huis (besluit 278): de stand van het laadpunt, of null zonder evcc. */
let ladenEvcc: string | null = null;
let ladenActief: { stroomA: number | null; pauze: boolean; stand: string | null; tot: 'uur' | 'tijd' | 'pct' | 'kabel'; totMs: number; pct: number | null } | null = null;
/** De plek van het testhuis voor de kaart (5 november 2026), in Utrecht. */
const KAART_PLEK = { lat: 52.0907, lon: 5.1214 } as const;
/** Een nagemaakt kaartvak van 3D BAG rond die plek: het huis met een zadeldak (nok noord-zuid), en een buur 12 meter oostelijk. */
function nepBagVak(): CityJson {
  const [X, Y] = naarRd(KAART_PLEK.lat, KAART_PLEK.lon);
  const v: number[][] = [];
  const punt = (x: number, y: number, z: number) => v.push([Math.round((X + x) * 1000), Math.round((Y + y) * 1000), z * 1000]) - 1;
  const huis = (ox: number, id: string) => {
    const g = [punt(ox - 4, -5, 0), punt(ox + 4, -5, 0), punt(ox + 4, 5, 0), punt(ox - 4, 5, 0)];
    const oost = [punt(ox, -5, 9), punt(ox + 4, -5, 5), punt(ox + 4, 5, 5), punt(ox, 5, 9)];
    const west = [punt(ox - 4, -5, 5), punt(ox, -5, 9), punt(ox, 5, 9), punt(ox - 4, 5, 5)];
    return {
      [id]: { type: 'Building', attributes: {}, children: [`${id}-0`], geometry: [{ type: 'MultiSurface', lod: '0', boundaries: [[g]] }] },
      [`${id}-0`]: {
        type: 'BuildingPart',
        geometry: [{ type: 'Solid', lod: '2.2', boundaries: [[[g], [oost], [west]]], semantics: { surfaces: [{ type: 'GroundSurface' }, { type: 'RoofSurface', b3_azimut: 90, b3_hellingshoek: 45 }, { type: 'RoofSurface', b3_azimut: 270, b3_hellingshoek: 45 }], values: [[0, 1, 2]] } }],
      },
    };
  };
  return { transform: { scale: [0.001, 0.001, 0.001], translate: [0, 0, 0] }, vertices: v, CityObjects: { ...huis(0, 'NL.IMBAG.Pand.1'), ...huis(12, 'NL.IMBAG.Pand.2') } };
}

/** De deurbel als kaart (besluit 182); null is: geen deurbel. */
let extraDeurbel: { camera: string; naam: string; laatsteMs: number | null; reserve?: string[] } | null = null;
/** Nog een camera naast de deurbel, voor de kaart Camera's (besluit 201); hij ziet nu een persoon. */
let extraOprit = false;
let losseNu: Record<string, LosseLaadpaal> = {};
const metBatterijen = (h: HouseReport): HouseReport => ({ ...(extraBatterijen.length ? { ...h, batterijen: extraBatterijen } : h), ...(extraOpslag ? { opslag: extraOpslag } : {}) });
import { onUsablePort } from './ports.js';
import { exampleSite, exampleSitePath } from './site.js';
import { readFileSync } from 'node:fs';
import { parseSiteConfig } from '../src/config/schema.js';
import { defaultStrategies } from '../src/index.js';
import { NIEUW, VERNIEUWD_SINDS, VERSIE, eersteVan, tellingSinds } from '../src/version.js';
import { bijspringenView, comfortView, controleerBijspringen, controleerComfort, withComfort, type Comfort } from '../src/web/comfort.js';
import { helpenView } from '../src/web/helpen.js';
import { leesZonBody, sleutelVan, STANDAARD_KEUZES, volgordeVan, zonVerdelenView, type ZonKeuzes } from '../src/web/zon-verdelen.js';
import type { SiteConfig } from '../src/core/model.js';

/* Comfort (besluit 130): in het geheugen, met hetzelfde schema als de dienst. */
const rauweConfig = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
let comfortNu: Comfort | null = null;
let configNu: SiteConfig = exampleSite;
const comfortDeur = {
  view: () => comfortView(configNu, comfortNu),
  save: async (body: unknown) => {
    const c = controleerComfort(body, configNu);
    if (!c.ok) return { ok: false as const, status: 400, reden: c.reden };
    // Bijspringen (besluit 283) komt van Regeling: dat blijft, net als in de dienst.
    const nieuw: Comfort = { ...c.comfort, ...(comfortNu?.bijspringen ? { bijspringen: comfortNu.bijspringen } : {}) };
    const checked = parseSiteConfig(withComfort(rauweConfig, nieuw).raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) return { ok: false as const, status: 400, reden: checked.problems[0]?.message ?? 'past niet' };
    comfortNu = nieuw;
    configNu = checked.config;
    return { ok: true as const, view: comfortView(configNu, comfortNu) };
  },
};
/* Bijspringen per kamer (besluit 283), bij Regeling › Klimaat: in hetzelfde comfort. */
const bijspringenDeur = {
  view: () => bijspringenView(configNu),
  save: async (body: unknown) => {
    const c = controleerBijspringen(body, configNu);
    if (!c.ok) return { ok: false as const, status: 400, reden: c.reden };
    const huidig = comfortNu ?? { versie: 1 as const, kamers: {} };
    const nieuw: Comfort = { ...huidig, bijspringen: { ...huidig.bijspringen, [c.zone]: c.waarde } };
    const checked = parseSiteConfig(withComfort(rauweConfig, nieuw).raw, { knownStrategies: defaultStrategies().ids });
    if (!checked.ok) return { ok: false as const, status: 400, reden: checked.problems[0]?.message ?? 'past niet' };
    comfortNu = nieuw;
    configNu = checked.config;
    return { ok: true as const, view: bijspringenView(configNu) };
  },
};
/* De zon verdelen (besluit 343): de volgorde in hetzelfde comfort, zoals de dienst; marge en hand in het geheugen. */
let zonKeuzes: ZonKeuzes = STANDAARD_KEUZES;
const zonVolgorde = () => volgordeVan(comfortNu?.voorrang?.zon, comfortView(configNu, comfortNu).voorrang.zon, []);
const zonDeurView = () => zonVerdelenView({ config: configNu, snapshot: null, volgorde: zonVolgorde(), autos: [], keuzes: zonKeuzes, gemeten: () => null, nowMs: Date.now(), vandaag: new Date().toISOString().slice(0, 10) });
const zonVerdelenDeur = {
  view: zonDeurView,
  save: async (body: unknown) => {
    const c = leesZonBody(body, new Set(zonVolgorde().map(sleutelVan)));
    if (!c.ok) return { ok: false as const, status: 400, reden: c.reden };
    if (c.body.volgorde) {
      const huidig = comfortNu ?? { versie: 1 as const, kamers: {} };
      const gewoon = comfortView(configNu, huidig).voorrang;
      const nieuw: Comfort = { ...huidig, voorrang: { koelen: huidig.voorrang?.koelen ?? gewoon.koelen, verwarmen: huidig.voorrang?.verwarmen ?? gewoon.verwarmen, zon: c.body.volgorde } };
      const checked = parseSiteConfig(withComfort(rauweConfig, nieuw).raw, { knownStrategies: defaultStrategies().ids });
      if (!checked.ok) return { ok: false as const, status: 400, reden: checked.problems[0]?.message ?? 'past niet' };
      comfortNu = nieuw;
      configNu = checked.config;
    }
    zonKeuzes = { versie: 1, marge: c.body.marge ?? zonKeuzes.marge, hand: zonKeuzes.hand, uit: c.body.uit ?? zonKeuzes.uit };
    return { ok: true as const, view: zonDeurView() };
  },
};
/* Helpen bij de cv (besluit 292): alleen bekijken; de paginatest ervan vangt het bewaren zelf af. */
const helpenDeur = {
  view: () => helpenView(configNu, null, null, Date.now()),
  save: async () => ({ ok: false as const, status: 400, reden: 'bewaren vangt de paginatest zelf af' }),
};

const ENABLED = process.env['HEMS_PAGE_TEST'] === '1';

/*
 * Welk deel dit proces draait (zie boven). Een deel begint op een vaste plek
 * in dit bestand, bij `volgendDeel()`, en niet na een vast aantal tests: tests
 * in een deel delen de server en wat eerdere tests bewaarden, dus een nieuwe
 * test mag geen andere test naar een ander deel schuiven. Een test die de
 * toestand van de test ervoor nodig heeft, blijft zo in hetzelfde deel. Zonder
 * deel (de suite rechtstreeks geladen) draait alles.
 */
const DEEL = (globalThis as { __paginaDeel?: { deel: number; van: number } }).__paginaDeel ?? { deel: 1, van: 1 };
let deelNu = 1;
/** Vanaf hier het volgende deel; zet hem voor een test die niets van de tests ervoor nodig heeft. */
function volgendDeel(): void {
  deelNu++;
}
const it = ((naam: string, fn: (ctx: { skip: () => never }) => unknown, opties?: number) => {
  const deel = deelNu;
  return vitestIt(naam, (ctx) => {
    if (deelNu !== DEEL.van && DEEL.van !== 1) throw new Error(`page.suite.ts heeft ${deelNu} delen, page-${DEEL.deel}.test.ts verwacht er ${DEEL.van}`);
    if (DEEL.van !== 1 && deel !== DEEL.deel) ctx.skip();
    return fn(ctx as unknown as { skip: () => never });
  }, opties);
}) as unknown as typeof vitestIt;
const WEB_DIR = fileURLToPath(new URL('../web', import.meta.url));
const FIXTURE = fileURLToPath(new URL('./fixtures/replay-2026-08-26.ndjson.gz', import.meta.url));

/**
 * Tikdoelen op de telefoon (kwaliteitsronde 3, F8): geeft elk doel waar een vinger minder dan 44 bij 44 px raakt.
 * Het prikt rondom het midden van elk doel dat kleiner is: 21 px naar boven, onder, links en rechts moet de
 * vinger nog op dat doel komen. Zo telt een onzichtbare rand eromheen mee (basis.css, Tikvlak), en ook een buur
 * die te dichtbij staat of een rij die de rand afknipt. Niet mee: een link midden in een zin (WCAG 2.5.8), de
 * tekening van het huis, staven die een vinger zelf naar de dichtstbijzijnde brengt (basis.js), de naam op een
 * kaart die zelf het blad opent, en wat achter een open venster ligt.
 */
const TIKDOELEN_44 = `(() => {
  const MIN = 44;
  const half = MIN / 2 - 1;
  const zichtbaar = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden],[aria-hidden="true"],#wand,[inert]');
  };
  const groot = (el) => !!el && el.getBoundingClientRect().height >= MIN;
  const vrij = (el) => {
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && (el.parentElement?.textContent.trim().length ?? 0) > el.textContent.trim().length + 3) return true;
    if (el.closest('svg.sc-huis')) return true;
    if (el.matches('[data-staaf]') && groot(el.closest('.staven, svg:has([data-staaf])'))) return true;
    return el.matches('.kaartnaam') && groot(el.closest('[data-vrij]'));
  };
  const raakt = (el, x, y) => {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
    const h = document.elementFromPoint(x, y);
    if (!h) return false;
    if (h === el || el.contains(h)) return true;
    // Twee grepen van één schuif raken elkaar als de waarden dicht bij elkaar liggen: dan pakt de vinger de dichtstbijzijnde.
    return el.matches('.schaal .greep') && h.matches('.greep') && h.closest('.schaal') === el.closest('.schaal');
  };
  const uit = [];
  for (const el of document.querySelectorAll('a[href],button,[role=button],input:not([type=hidden]),select,textarea,[role=switch],[role=tab],[role=checkbox],summary')) {
    if (!zichtbaar(el) || vrij(el)) continue;
    let r = el.getBoundingClientRect();
    if (r.width >= MIN && r.height >= MIN) continue;
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (!raakt(el, cx, cy)) continue;
    const mis = [];
    if (r.height < MIN && !(raakt(el, cx, cy - half) && raakt(el, cx, cy + half))) mis.push('hoog');
    if (r.width < MIN && !(raakt(el, cx - half, cy) && raakt(el, cx + half, cy))) mis.push('breed');
    if (!mis.length) continue;
    const naam = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
    const kl = String(el.className?.baseVal ?? el.className ?? '').trim().split(/\\s+/)[0];
    uit.push(el.tagName.toLowerCase() + (kl ? '.' + kl : '') + ' "' + naam + '" ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' (' + mis.join(', ') + ')');
  }
  scrollTo(0, 0);
  return uit;
})()`;

/** Besluit 373: kies een vak met ernaast een kamer zonder zones; zo nodig eerst een indeling. Geeft het vak, de buur en die kamer. */
const KIES_NAAST = `(() => {
  const t = window.tekenaar;
  for (let i = 0; i < 4 && !Object.values(t.vloer().ruimtes).some((r) => r.kamer); i++) t.kiesIndeling(i);
  const v = t.vloer();
  for (const [a, r] of Object.entries(v.ruimtes)) {
    for (const b of t.buren(Number(a))) {
      const k = v.ruimtes[b]?.kamer;
      if (k && k !== r.kamer && !k.includes('~') && t.kamers[k] && !t.kamers[k].deelVan && (t.kamers[k].zones ?? []).length < 2) {
        t.kies({ soort: 'ruimte', id: Number(a) });
        return { id: Number(a), buur: b, kamer: k };
      }
    }
  }
  return null;
})()`;
/**
 * Besluit 373: een manier kiezen. Is er al iets, dan eerst Definitief verwijderen (knop bovenaan › menu); daarna Hoe wil
 * je beginnen?. Van de kaart toont eerst de melding, zoekt dan meteen en gebruikt wat hij vindt; de pagina laadt opnieuw.
 */
async function kiesManier(p: Page, kant: string, m: 'kaart' | 'zelf' | 'standaard'): Promise<void> {
  if (!(await p.evaluate<boolean>('!!window.tekenaar?.huis.nogNiets'))) {
    await p.locator(`${kant} [data-manier-open]`).click();
    await p.locator('.jm-menu [data-jm="weg"]').click();
    await Promise.all([p.waitForEvent('load', { timeout: 20_000 }), p.locator('.jm-weg [data-jm="weg"]').click()]);
  }
  const begin = p.locator('.jm-begin');
  await begin.waitFor({ timeout: 10_000 });
  await begin.locator(`[data-jm="manier:${m}"]`).click();
  if (m === 'kaart') {
    await Promise.all([p.waitForEvent('load', { timeout: 20_000 }), p.locator('[data-kk-kaart]').click()]);
    await p.waitForFunction(`window.tekenaar && !window.tekenaar.huis.nogNiets && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
  } else await begin.waitFor({ state: 'detached', timeout: 10_000 });
}

/** Bij Vorm de 3D-kaart als bron, als hij dat nog niet is (Van de kaart gebruikt hem meestal al): eerst de vraag, dan Wissel. */
async function bag3dKiezen(p: Page, kant: string): Promise<void> {
  // Van de kaart, maar nog niet gezocht: eerst de kaarten vragen, met de melding.
  const kijk = p.locator(`${kant} [data-ht="kijk"]`);
  if (await kijk.count()) {
    await kijk.click();
    await Promise.all([p.waitForEvent('load', { timeout: 20_000 }), p.locator('[data-kk-kaart]').click()]);
    await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
  }
  if ((await p.evaluate<string>('window.tekenaar.st.bron')) === 'bag3d') return;
  await p.locator(`${kant} [data-bron="bag3d"]`).click();
  await p.locator(`${kant} [data-ht="bron-ja"][data-bron="bag3d"]`).click();
}

/** Een echt besluit: 26 augustus om 13:00, uit de vaste replay. */
async function liveSnapshot(): Promise<LiveSnapshot> {
  const history = await loadHistory(FIXTURE);
  const cursor = new Cursor(history);
  const t = Date.parse('2026-08-26T11:00:00Z');
  cursor.advanceTo(t);
  const config = configAt(exampleSite, cursor);
  const decision = decide({
    config,
    state: snapshot(config, cursor, t),
    strategies: defaultStrategies(),
  });
  const observed: Record<string, string> = {};
  for (const a of config.actuators) {
    const s = cursor.state(a.ref.id);
    const setpoint = cursor.attrNumber(a.ref.id, 'temperature');
    observed[a.id] = s == null ? 'onbekend' : setpoint == null ? s : `${s}@${setpoint}`;
  }
  return {
    atMs: t,
    trigger: 'hartslag',
    changed: true,
    explanation: decision.explanation,
    commands: decision.commands,
    accepted: decision.accepted,
    rejected: decision.rejected,
    observed,
    legacy: null,
  };
}

const DAYS = ['2026-09-28', '2026-09-29', '2026-09-30'];

/** Drie dagen logboek, één record per minuut, met afwijkingen erin. */
async function writeLogs(dir: string): Promise<void> {
  for (const [d, day] of DAYS.entries()) {
    const lines: string[] = [];
    const start = Date.parse(`${day}T00:00:00Z`);
    for (let m = 0; m < 1440; m += 1) {
      const t = start + m * 60_000;
      const sunny = m > 600 && m < 900;
      const legacyOn = sunny && m % 120 < 80;
      const full = m % 10 === 0;
      lines.push(
        JSON.stringify({
          t,
          changed: full,
          mode: 'dag',
          budget: {
            availableW: sunny ? 1500 : 0,
            allocatedW: sunny ? 900 : 0,
            surplusW: sunny ? 1500 : 0,
            reclaimableW: legacyOn ? 900 : 0,
            gridPowerW: sunny ? -800 : 300 + d * 10,
          },
          zonesT: [['woonkamer', 23.5, sunny ? 'cool' : 'none', null]],
          obs: { 'ac-woonkamer': legacyOn ? 'cool@22' : 'off', 'ac-zolder': 'off' },
          buitenC: 16,
          zonW: sunny ? 1500 : 0,
          ...(full
            ? {
                accepted: sunny ? [{ actuatorId: 'ac-woonkamer', action: 'cool', strategyId: 'pv-surplus' }] : [],
                commands: [],
                rejected: [],
              }
            : {}),
        }),
      );
    }
    await writeFile(join(dir, `decisions-${day}.ndjson`), `${lines.join('\n')}\n`, 'utf-8');
  }
  // Twee versies, elk midden op een dag, zodat de markering op die rij valt.
  await recordRun(dir, { t: Date.parse('2026-09-28T12:00:00Z'), commit: 'aaaaaaa', built: null, config: 'c1', site: 'huis-cornelissen' });
  await recordRun(dir, { t: Date.parse('2026-09-30T12:00:00Z'), commit: 'bbbbbbb', built: null, config: 'c1', site: 'huis-cornelissen' });
}

describe.skipIf(!ENABLED)('de pagina in een browser (besluit 69)', () => {
  let dir: string;
  let server: WebServer;
  let browser: Browser;
  let page: Page;
  let live: LiveSnapshot;
  let baseUrl: string;
  let layoutStore: LayoutStore;
  let uitstel: UitstelStore;
  let energyStore: EnergyStore;
  let connStore: ConnectionStore;
  /**
   * Besluit 373: zonder keuze en zonder tekening vraagt Je huis eerst hoe je begint. De proeven die dat niet zelf
   * nalopen, kiezen hier vooraf (zoals Zelf tekenen), zodat het venster niet over de pagina ligt.
   */
  async function zonderBegin(m: 'zelf' | 'standaard' | 'kaart' = 'zelf'): Promise<void> {
    const l = layoutStore.current ?? proposeLayout(exampleSite, houseRegisters, houseStates);
    if (l.manier) return;
    const getekend = Object.values(l.plattegrond ?? {}).some((r) => r.some((x) => x.vakken.length > 0)) || Object.values(l.openingen ?? {}).some((o) => o.length > 0);
    const kaart = (connStore.current?.daken?.gebouwen ?? []).some((g) => g.bron !== 'schatting');
    if (!getekend && !kaart) await layoutStore.save({ ...l, manier: m });
  }
  let accuHuis: { reg: Parameters<typeof accuView>[0]; states: Parameters<typeof accuView>[1] };
  let functiesStore: FunctiesStore;
  const sessions = new SessionStore();
  let sessionId = '';
  /** Bewoners (besluit 147), met een echt bestand. */
  let bewonersStore: BewonersStore;
  const startBewoners: Bewoners = alsScherm(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, Date.now());
  /** Waar het inloggen van Home Assistant staat; een test kan er een nagemaakt Home Assistant op een andere site van maken. */
  let haInlog = 'http://ha.local/';
  /** De echte fetch: hieronder krijgt elke vraag aan de testdienst de inlog mee. */
  const echteFetch = globalThis.fetch;
  let stopCamera: () => Promise<void> = async () => {};
  /** Hoeveel live-beelden de nagemaakte Home Assistant nu geeft. */
  let liveOpen = 0;
  const pageErrors: string[] = [];
  const lightCalls: string[] = [];
  const lightData: Record<string, unknown>[] = [];
  const sceneCalls: string[] = [];
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  beforeAll(async () => {
    expect(existsSync(join(WEB_DIR, 'thuis.js')), 'eerst de weergave bouwen: npm run build in frontend/').toBe(true);

    dir = await mkdtemp(join(tmpdir(), 'hems-page-'));
    await writeLogs(dir);
    // Hoe het huis warmte vasthoudt (besluit 231): wat het van vandaag al heeft uitgerekend.
    await writeFile(join(dir, THERMISCH_FILE), JSON.stringify(THERMISCH_VOORBEELD(Date.now())));
    const review = new DivergenceCache({ logDir: dir, write: () => {}, now: () => Date.parse('2026-10-01T00:30:00Z') });
    await review.refresh();
    live = await liveSnapshot();
    // De droger staat klaar, met een programma van 2 u 48 (besluit 101).
    live = { ...live, explanation: { ...live.explanation, deferrables: [{ id: 'droger', state: 'waiting', reason: 'surplus_insufficient', durationMin: 168 }] } };
    // Alle paginatests van een deel bewaren bij dezelfde dienst: de rem op te vaak bewaren (120 per tien minuten) heeft een eigen test in layout.test.
    layoutStore = new LayoutStore({ logDir: dir, known: () => knownForLayout(exampleSite, houseRegisters, houseStates), perTenMinutes: 100_000 });
    uitstel = new UitstelStore({ logDir: dir, config: exampleSite, status: () => 'waiting' });
    energyStore = new EnergyStore(dir);
    // De zon en je aansluiting (besluit 103): de droger staat in de configuratie, een vaatwasser is nieuw.
    connStore = new ConnectionStore(dir);
    functiesStore = new FunctiesStore(dir);
    bewonersStore = new BewonersStore(dir);
    // De testgebruiker is een scherm (besluit 147): anders vraagt elke pagina eerst "wie ben je?".
    await bewonersStore.save(startBewoners);
    // Drie Marstek-accu's via Homey (issue 145): één apparaat met losse sensoren, niet vanzelf herkend.
    accuHuis = (() => {
      const meting = (id: string, klasse: string, staat: string, eenheid: string, naam: string) => ({ id, klasse, staat, eenheid, naam });
      const m = [
        meting('sensor.laadplan_controller_battery', 'battery', '64', '%', 'Laadplan Controller battery'),
        meting('sensor.laadplan_controller_power', 'power', '800', 'W', 'Laadplan Controller power'),
        meting('sensor.laadplan_controller_charged_energy', 'energy', '812.4', 'kWh', 'Laadplan Controller charged energy'),
        meting('sensor.laadplan_controller_discharged_energy', 'energy', '734', 'kWh', 'Laadplan Controller discharged energy'),
      ];
      return {
        reg: {
          devices: [{ id: 'homey', area_id: null, name: 'Laadplan Controller', manufacturer: 'Athom', model: 'Homey Pro' }],
          entities: m.map((x) => ({ entity_id: x.id, device_id: 'homey', platform: 'homey', original_device_class: x.klasse, original_name: x.naam })),
        },
        states: new Map(m.map((x) => [x.id, { entity_id: x.id, state: x.staat, attributes: { unit_of_measurement: x.eenheid, friendly_name: x.naam, device_class: x.klasse }, last_changed: '', last_updated: '' }])),
      };
    })();
    const connFound = {
      fasen: [{ id: 'L1', current: 'sensor.p1_meter_current_phase_1' }] as FoundPhase[],
      apparaten: [
        { id: 'droger', naam: 'Droger', soort: 'droger', remoteStart: 'binary_sensor.droger_remote', estimatedW: 700 },
        { id: 'vaatwasser', naam: 'Vaatwasser', soort: 'vaatwasser', remoteStart: 'binary_sensor.vaatwasser_remote', estimatedW: 1800 },
      ] as FoundAppliance[],
      // De netmeter en de omvormers om uit te kiezen (testerronde, november 2026).
      vermogens: [
        { id: 'sensor.p1_meter_power', naam: 'P1-meter vermogen', w: -800, rol: 'net' },
        { id: 'sensor.solaredge_ac_power', naam: 'SolarEdge vermogen', w: 2400, rol: 'zon' },
      ] as FoundPower[],
    };

    // Een nagemaakte Home Assistant voor het camerabeeld: een klein grijs plaatje,
    // en live een stroom van plaatjes zoals `camera_proxy_stream` die geeft.
    const frame = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAkAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDCooorQAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP//Z', 'base64');
    const haCamera = createServer((req, res) => {
      // Een deurbel zoals hier (21 oktober 2026): het scherpe beeld geeft niets, het
      // vloeiende wel een plaatje, maar zijn live stroom blijft leeg.
      if (req.url?.includes('deurbel_duidelijk') && !req.url.includes('camera_proxy_stream')) {
        res.writeHead(500, { 'content-type': 'text/plain' });
        res.end('500: Internal Server Error');
        return;
      }
      if (req.url?.includes('deurbel_') && req.url.includes('camera_proxy_stream')) {
        res.writeHead(200, { 'content-type': 'multipart/x-mixed-replace; boundary=frame' });
        return;
      }
      if (req.url?.includes('camera_proxy_stream')) {
        liveOpen += 1;
        res.writeHead(200, { 'content-type': 'multipart/x-mixed-replace; boundary=frame' });
        const kop = Buffer.from(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`);
        const tik = setInterval(() => res.write(Buffer.concat([kop, frame, Buffer.from('\r\n')])), 100);
        req.on('close', () => {
          clearInterval(tik);
          liveOpen -= 1;
        });
        return;
      }
      res.writeHead(200, { 'content-type': 'image/jpeg' });
      res.end(frame);
    });
    await new Promise<void>((r) => haCamera.listen(0, '127.0.0.1', () => r()));
    const haCameraPort = (haCamera.address() as { port: number }).port;
    stopCamera = () =>
      new Promise<void>((r) => {
        haCamera.closeAllConnections();
        haCamera.close(() => r());
      });

    // Niet zomaar poort 0: Chromium weigert dezelfde poorten. Zie ports.ts.
    let port: number;
    ({ server, port } = await onUsablePort(
      async () => {
        const server = new WebServer({
          port: 0,
          host: '127.0.0.1',
          webDir: WEB_DIR,
          config: exampleSite,
          configNow: () => configNu,
          // Een laadpaal uit losse sensoren (besluit 301), voor de route Toevoegen; bewaard in het geheugen.
          losseLaadpalen: {
            // Erbij: een Modbus-register met een lange naam en een lange stand (de telefoon schoof opzij, 18-11), en een sjabloon dat niet mag meedoen.
            lijst: () => ({
              laadpalen: losseNu,
              sensoren: losseSensoren(
                [...houseRegisters.entities, { entity_id: 'sensor.nexblue_edge_max_laadpaal_oprit_actuele_laadstatus_register_40100', device_id: null, platform: 'modbus' }, { entity_id: 'sensor.paal_temperatuur', device_id: null, platform: 'modbus' }, { entity_id: 'sensor.agenda_en_werk_data', device_id: null, platform: 'template' }],
                new Map([
                  ...houseStates,
                  ['sensor.nexblue_edge_max_laadpaal_oprit_actuele_laadstatus_register_40100', { entity_id: 'sensor.nexblue_edge_max_laadpaal_oprit_actuele_laadstatus_register_40100', state: 'Wachtend_op_autorisatie_van_de_gebruiker_via_de_app', attributes: { friendly_name: 'NexBlue Edge Max laadpaal oprit actuele laadstatus (register 40100)' }, last_changed: '', last_updated: '' }],
                  ['sensor.paal_temperatuur', { entity_id: 'sensor.paal_temperatuur', state: '21', attributes: { friendly_name: 'Paal temperatuur' }, last_changed: '', last_updated: '' }],
                  ['sensor.agenda_en_werk_data', { entity_id: 'sensor.agenda_en_werk_data', state: 'Werk', attributes: { friendly_name: 'Agenda en Werk Data' }, last_changed: '', last_updated: '' }],
                ] as [string, HaEntityState][]),
              ),
            }),
            bewaar: async (body: unknown) => {
              const l = leesLosseLaadpaal(body);
              if (!l.ok) return l;
              if (l.laadpaal === 'weg') {
                const { [l.id]: _weg, ...rest } = losseNu;
                losseNu = rest;
              } else losseNu = { ...losseNu, [l.id]: l.laadpaal };
              return { ok: true as const };
            },
          },
          // Wiens comfort (besluit 147): dat van wie er kijkt, of van wie er gevraagd wordt.
          comfort: { view: (wie, bewoner) => comfortVanBewoner(configNu, comfortNu, bewonersStore.current, wie, bewoner).view, save: comfortDeur.save },
          bijspringen: bijspringenDeur,
          helpen: helpenDeur,
          zonVerdelen: zonVerdelenDeur,
          latest: () => live,
          divergence: () => review.latest,
          logDir: dir,
          feedback: new FeedbackLog({ logDir: dir, zoneIds: exampleSite.zones.map((z) => z.id) }),
          // Meldingen (besluit 136): één apparaat dat al twee uur niet reageert.
          meldingen: (meldingenStore = (() => {
            const m = new MeldingenStore({ logDir: dir });
            m.bij({ nu: Date.now(), zonderRuimte: [], volgen: [{ id: 'switch.droger', naam: 'De droger', kamer: 'Zolder', kamerId: 'zolder', onbereikbaarSindsMs: Date.now() - 2 * 3_600_000 }], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null });
            return m;
          })()),
          // Bijwerken (21 oktober 2026): een Home Assistant die een nieuwere versie klaar heeft.
          bijwerken: {
            view: async (mag: boolean) =>
              updateView(VERSIE, updateNu.klaar ? { entity_id: 'update.smart_climate_update', state: 'on', attributes: { title: 'SunArc', latest_version: '9.9.9', in_progress: updateNu.installeer > 0 }, last_changed: '', last_updated: '' } : null, changelog([{ versie: '9.9.9', datum: '2026-10-22', nieuw: ['Iets nieuws voor de wand'], opgelost: ['Een fout weg'] }]), mag),
            installeer: async () => {
              if (!updateNu.klaar) return { ok: false, reden: 'er staat geen nieuwe versie klaar' };
              updateNu.installeer += 1;
              return { ok: true };
            },
            // Zoeken naar updates (testerronde, november 2026): telt alleen.
            zoek: async () => {
              updateNu.zoek += 1;
              return { ok: true };
            },
          },
          // Opnieuw starten (testerronde, november 2026): telt alleen.
          herstart: () => {
            updateNu.herstart += 1;
          },
          // Thuis naar eigen smaak (besluit 162): kaarten en favorieten, in de tijdelijke map.
          voorkeuren: new VoorkeurenStore(dir),
          deurbel: () => extraDeurbel,
          // De kaart Camera's (besluit 201): de deurbel, en zo nodig de oprit die nu een persoon ziet.
          cameras: () => [
            ...(extraDeurbel ? [{ id: extraDeurbel.camera, naam: extraDeurbel.naam, reserve: extraDeurbel.reserve ?? [], deurbel: true, aangebeldMs: extraDeurbel.laatsteMs, melders: true, nu: null, sindsMs: null, laatsteMs: null, laatsteSoort: null }] : []),
            ...(extraOprit ? [{ id: 'camera.camera_oprit_vloeiend', naam: 'Camera oprit', reserve: [], deurbel: false, aangebeldMs: null, melders: true, nu: 'persoon' as const, sindsMs: Date.now() - 20_000, laatsteMs: Date.now() - 20_000, laatsteSoort: 'persoon' as const }] : []),
          ],
          // Bij Apparaten (kwaliteitsronde 3, de camerakaart): de deurbel als kaart, met hoe vaak vandaag.
          camerasAlle: () =>
            extraDeurbel
              ? [{ id: extraDeurbel.camera, naam: extraDeurbel.naam, reserve: extraDeurbel.reserve ?? [], deurbel: true, aangebeldMs: extraDeurbel.laatsteMs, melders: true, nu: null, sindsMs: null, laatsteMs: null, laatsteSoort: null, beelden: [extraDeurbel.camera], opThuis: true, vandaag: { beweging: null, aangebeld: 1 } }]
              : [],
          // Het sluipverbruik (besluit 192): 45 dagen uurstatistiek, de laatste vijf nachten 120 W hoger.
          sluipverbruik: new Sluipverbruik({
            config: () => configNu,
            prijs: () => 0.25,
            logDir: dir,
            vraag: async () => {
              const nu = Math.floor(Date.now() / 3_600_000) * 3_600_000;
              return { 'sensor.p1_meter_power': Array.from({ length: 45 * 24 }, (_, k) => ({ start: nu - k * 3_600_000, mean: (k < 5 * 24 ? 300 : 180) + (Math.floor(k / 24) % 4) * 3 })) };
            },
          }),
          // Laden met de hand (besluit 262): de Easee mag, van 6 tot 16 A, en kan pauzeren.
          laden: {
            standen: async () => [
              ladenEvcc != null
                ? { auto: 'tesla', stroom: null, pauze: false, mag: false, evcc: true, zekeringA: 20, evccStand: { opties: ['off', 'pv', 'minpv', 'now'], nu: ladenActief?.stand ?? ladenEvcc }, evccMag: true, actief: ladenActief }
                : { auto: 'tesla', stroom: { min: 6, max: 16, stap: 1, nuA: ladenActief?.stroomA ?? 5 }, pauze: true, mag: true, evcc: false, zekeringA: 20, evccStand: null, evccMag: false, actief: ladenActief },
            ],
            zet: async (auto: string, v: { stroomA?: number; pauze?: boolean; stand?: string; tot: 'uur' | 'tijd' | 'pct' | 'kabel'; totMs?: number; pct?: number }) => {
              ladenGestuurd.push({ auto, ...v });
              ladenActief = { stroomA: v.stroomA ?? null, pauze: v.pauze === true, stand: v.stand ?? null, tot: v.tot, totMs: Date.now() + 3_600_000, pct: v.pct ?? null };
              return { ok: true as const, terug: { auto, tot: v.tot, totMs: ladenActief.totMs, sindsMs: Date.now() } };
            },
            terug: async (auto: string) => {
              ladenGestuurd.push({ auto, terug: true });
              ladenActief = null;
              return true;
            },
          },
          // Het advies bij de Tesla (besluit 259, stap 4): meer op zon, en de goedkoopste uren over twee dagen.
          laadadvies: () => {
            const van = Math.floor(Date.now() / 3_600_000) * 3_600_000 + 40 * 3_600_000;
            return {
              tesla: {
                zon: { soort: 'meer', kW: 1.8, nuA: 5, metA: 8, fasen: 3, overA: 16, zekering: { fasen: 3, ampere: 25 } },
                goedkoop: { van: new Date(van).toISOString(), tot: new Date(van + 3 * 3_600_000).toISOString(), prijs: 0.14, prijsNu: 0.3, uren: 3, totPct: 80, kosten: 4.6, nietNodig: false },
                // De balk van de dag (besluit 279): zon de eerste vijf uur, de prijs per uur, drie goedkope uren, vol over twee uur.
                dag: (() => {
                  const nuMs = Date.now();
                  const vanMs = Math.floor(nuMs / 3_600_000) * 3_600_000;
                  return {
                    vanMs,
                    nuMs,
                    uren: Array.from({ length: 24 }, (_, i) => ({ vanMs: vanMs + i * 3_600_000, zonA: i < 5 ? 8 - i : 0, prijs: i >= 13 && i < 16 ? 0.14 : 0.3, goedkoop: i >= 13 && i < 16 })),
                    volOmMs: nuMs + 2 * 3_600_000,
                    laadgrens: 80,
                  };
                })(),
              },
            };
          },
          // De laadbeurten van de Tesla (besluit 259, stap 3): een die nu loopt, en twee van eerder deze week.
          laadbeurten: async (auto: string) => {
            if (auto !== 'tesla') return null;
            const nu = Date.now();
            const iso = (ms: number) => new Date(ms).toISOString();
            return {
              dagen: 7,
              beurten: [
                // Niet voor middernacht (UTC, zoals de browser hier), net als de deurbel: anders zegt de kaart terecht "Gisteren" (CI van 17 november, 01:11).
                { van: iso(Math.max(nu - 80 * 60_000, nu - (nu % 86_400_000))), tot: iso(nu), bezig: true, kWh: 4.2, zonKWh: 3, kosten: 0.31 },
                { van: iso(nu - 2 * 86_400_000), tot: iso(nu - 2 * 86_400_000 + 4 * 3_600_000), bezig: false, kWh: 22.1, zonKWh: 2.6, kosten: 5.27 },
                { van: iso(nu - 3 * 86_400_000), tot: iso(nu - 3 * 86_400_000 + 3 * 3_600_000), bezig: false, kWh: 15, zonKWh: 0, kosten: 3.75 },
              ],
              kWh: 41.3,
              zonKWh: 5.6,
              kosten: 9.33,
              perUur: false,
              statistiek: true,
            };
          },
          // De integratie neerzetten (besluit 184): nagebootst, zonder map.
          integratie: {
            stand: async () => integratieNu,
            zetNeer: async () => {
              integratieNu = { ...integratieNu, staat: 'add-on', versie: integratieNu.nieuw };
              return { ok: true as const, stand: integratieNu };
            },
          },
          // Meldingen op de telefoon (besluit 183): een nagebootste telefoon, en onthouden wat er gestuurd werd.
          telefoons: () => [{ id: 'd-pixel', naam: 'Pixel 8', eigen: true }, { id: 'd-ipad', naam: 'iPad keuken', eigen: false }],
          proefmelding: async (userId) => {
            proefmeldingen.push(userId);
            return { ok: true as const, naam: 'Pixel 8' };
          },
          profielen: (userId) => profielenVan(bewonersStore.current, live.explanation.profile?.id ?? null, userId),
          // Het kleine huis uit house-fixture, met de deur voor de indeling (besluit 96).
          house: () => metBatterijen(buildHouse(exampleSite, houseRegisters, houseStates, live, layoutStore.current)),
          layout: { store: layoutStore, proposal: () => proposeLayout(exampleSite, houseRegisters, houseStates) },
          // Licht bedienen (besluit 97), met een Home Assistant die alleen onthoudt wat er kwam.
          lights: new LightSwitch({
            house: () => buildHouse(exampleSite, houseRegisters, houseStates, live, layoutStore.current),
            call: async (service, ids, data) => {
              lightCalls.push(`${service} ${ids.join(',')}`);
              lightData.push(data);
            },
            // Scènes (besluit 100): alleen onthouden welke.
            callScene: async (id) => void sceneCalls.push(id),
          }),
          // Schermen bedienen (besluit 121): alleen onthouden wat er kwam.
          covers: new CoverSwitch({
            house: () => buildHouse(exampleSite, houseRegisters, houseStates, live, layoutStore.current),
            call: async (service, id, data) => void coverCalls.push(`${service} ${id}${data['position'] != null ? ` ${String(data['position'])}` : ''}`),
          }),
          version: { nummer: VERSIE, installatie: 'server', commit: 'bbbbbbb', gebouwd: '2026-09-30T12:00:00Z', beta: false },
          // Melden staat in de app op pauze (14 november 2026); hier aan, zodat het meldblad zelf bewaakt blijft.
          meldenPauze: false,
          // De camera (besluit 106): een nagemaakte Home Assistant die een plaatje geeft.
          camera: { base: `http://127.0.0.1:${haCameraPort}`, token: 'test', ids: () => new Set(['camera.camera_oprit_vloeiend', 'camera.deurbel_duidelijk', 'camera.deurbel_vloeiend']) },
          // Camera's en de deurbel als instelling (besluit 109).
          functies: { store: functiesStore, gevonden: () => functiesGevonden(houseRegisters.entities, houseRegisters.devices, houseStates) },
          // Het weer (besluit 105): twee dagen van een nagemaakte Buienradar.
          weather: {
            forecast: () => [
              { offset: 0, maxC: null, minC: null, regenkansPct: null, zonkansPct: null, soort: 'bewolkt', tekst: 'Zwaar bewolkt' },
              { offset: 1, maxC: 17, minC: 10, regenkansPct: 90, zonkansPct: 10, soort: 'regen', tekst: 'Zwaar bewolkt en regen' },
              { offset: 2, maxC: 18, minC: 7, regenkansPct: 30, zonkansPct: 50, soort: 'half', tekst: null },
            ],
            log: new WeatherLog(dir),
          },
          uitstel,
          energy: { store: energyStore, source: ENERGY_SOURCE },
          // Klaarzetten in Home Assistant (besluit 179): het kleine huis, zonder locatie.
          klaarzetten: async () => klaarzetten({ locatie: false, registers: houseRegisters, states: houseStates, netMeter: true, zon: { heeft: true, intervalS: 30 }, energieDashboard: true, apparatenOpZon: 0, cameras: 1, deurbel: false, rookmelders: 0, spraak: [], addOn: true, eigenPoort: false }),
          // Klaarzetten per niveau (besluit 246): een wand in Fully zonder camera, Whisper op base-int8.
          klaarFuncties: async (punten) =>
            klaarFuncties(punten, {
              addOn: true,
              eigenPoort: false,
              eigenSlug: 'abc_sunarc',
              inHuis: { addons: [{ id: 'whisper', slug: 'core_whisper', staat: 'aan' }, { id: 'piper', slug: 'core_piper', staat: 'aan' }, { id: 'openwakeword', slug: 'core_openwakeword', staat: 'nee' }], assistent: null, bezig: false, stap: null, fout: null, gids: null, volgende: 'openwakeword' },
              whisperModel: 'base-int8',
              tailscale: null,
              wand: { fully: true, js: true, camera: false, ms: 0 },
              heeftWand: true,
              schermUit: true,
              wekker: 'fully',
              wolken: [],
              spraak: [],
              tijd: () => '10:14',
            }),
          wandMeldt: () => undefined,
          connection: {
            store: connStore,
            found: () => connFound,
            view: () =>
              connectionView({
                base: exampleSite,
                found: connFound,
                applied: { toegevoegd: [], overgeslagen: [] },
                answersAtStart: null,
                answers: connStore.current,
                solar: { naam: 'Zonnepanelen', intervalS: 61, platform: 'solaredge_modbus_multi' },
                kaart: true,
                nederland: true,
                // Energie › Thuisaccu (besluit 271): een accu via Homey met losse sensoren, zoals issue 145.
                accu: accuView(accuHuis.reg, accuHuis.states, connStore.current?.accu ?? null),
              }),
          },
          // De kaart (besluit 254 en 5 november 2026): een nagemaakte plek, OpenStreetMap en 3D BAG; er gaat niets naar buiten.
          exacteLocatie: async () => ({ latDeg: KAART_PLEK.lat, lonDeg: KAART_PLEK.lon }),
          kaartAntwoord: async () => ({ elements: [{ geometry: [[15, -3], [15, 1], [18, 1], [18, -3], [15, -3]].map(([n, o]) => ({ lat: KAART_PLEK.lat + n! / 110_540, lon: KAART_PLEK.lon + o! / (111_320 * Math.cos((KAART_PLEK.lat * Math.PI) / 180)) })) }] }),
          bagVak: async () => nepBagVak(),
          percelenVak: async () => [],
          // De inlog van besluit 99, met een nep-Home Assistant; de browser krijgt
          // hieronder een sessie als beheerder, zodat de deuren echt op slot zitten.
          access: { kind: 'sessions', store: sessions, login: { authorizeUrl: (_origin, state) => `${haInlog}?state=${state}`, identify: async () => ({ userId: 'u', naam: 'Test', isAdmin: true }) } },
          // Bewoners (besluit 147): dezelfde deur als de dienst, met wie er geldt uit het laatste besluit.
          bewoners: {
            view: (wie) => bewonersView(bewonersStore.current, wie, exampleSite.occupancy, (id) => houseStates.get(id), live.explanation.profile ?? null, houseStates.values(), haAccountsTest),
            actie: async (body, wie) => {
              const a = leesActie(body);
              if (a == null) return { ok: false as const, status: 400, reden: 'onbekende actie' };
              const losse = trackersUit(houseStates.values(), exampleSite.occupancy, bewonersStore.current).map((x) => x.id);
              const uit = voerUit(bewonersStore.current, comfortNu, a, wie, exampleSite.occupancy, live.explanation.profile?.home ?? [], Date.now(), () => null, losse, vrijeAccounts(bewonersStore.current, haAccountsTest));
              if (!uit.ok) return uit;
              await bewonersStore.save(uit.bewoners);
              return { ok: true as const, view: bewonersView(uit.bewoners, wie, exampleSite.occupancy, (id) => houseStates.get(id), live.explanation.profile ?? null, houseStates.values(), haAccountsTest) };
            },
            herken: async (account) => {
              const r = herken(bewonersStore.current, account, personenUit(houseStates.values()), exampleSite.occupancy, Date.now());
              if (r.soort === 'vraag') return 'vraag' as const;
              if (r.soort !== 'bewoner' || !r.nieuw) return null;
              await bewonersStore.save(r.bewoners);
              return 'welkom' as const;
            },
            gast: (userId) => gastStand(bewonersStore.current, userId, exampleSite.occupancy, (id) => houseStates.get(id)),
          },
          sleutel: 'test-sleutel-voor-de-assistent-12345',
          // De ligging, zoals Home Assistant hem geeft: op één decimaal (besluit 93).
          location: () => ({ latDeg: 52.1, lonDeg: 5.1 }),
          write: () => {},
        });
        return { server, port: await server.start() };
      },
      (s) => s.port,
      (s) => s.server.stop(),
    ));
    baseUrl = `http://127.0.0.1:${port}`;
    sessionId = await sessions.create({ userId: 'u', naam: 'Test', rol: 'beheerder' });

    const channel = process.env['HEMS_PAGE_BROWSER'];
    browser = await chromium.launch(channel ? { channel } : {});
    /*
     * De hele app vraagt een inlog (besluit 147). Elk nieuw venster krijgt de
     * inlog van de beheerder, tenzij een test juist zonder wil kijken
     * (`zonderInlog: true`); en elke vraag aan de testdienst ook.
     */
    const nieuwVenster = browser.newContext.bind(browser);
    browser.newContext = (async (o?: BrowserContextOptions & { zonderInlog?: boolean }) => {
      const { zonderInlog, ...rest } = o ?? {};
      // Nederlands, tenzij een test anders vraagt: Automatisch kiest sinds besluit 185 ook Engels uit de browser.
      const c = await nieuwVenster({ locale: 'nl-NL', ...rest });
      if (!zonderInlog) await c.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      return c;
    }) as typeof browser.newContext;
    browser.newPage = (async (o?: BrowserContextOptions & { zonderInlog?: boolean }) => {
      const c = await browser.newContext(o);
      const p = await c.newPage();
      // Sluit een test de context zelf (p.context().close()), dan is hij hier al weg: dat is goed (23 november 2026).
      p.on('close', () => void c.close().catch(() => {}));
      return p;
    }) as typeof browser.newPage;
    globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
      const adres = input instanceof Request ? input.url : String(input);
      if (!adres.startsWith(baseUrl)) return echteFetch(input, init);
      const kop = new Headers(init?.headers);
      if (!kop.has('cookie')) kop.set('cookie', `hems_sessie=${sessionId}`);
      return echteFetch(input, { ...init, headers: kop });
    }) as typeof fetch;
    // De wand slaapt en rust niet midden in een test (besluit 164); de test van de nachtstand zet het zelf aan.
    await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'wand', niemand: { nacht: false, rustMin: 0, weg: false } }) });
    // UTC, net als de rest van de suite in de CI: de tijdlijn en de
    // versiemarkering rekenen dan in dezelfde dagen.
    const context = await browser.newContext({ timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('response', (r) => {
      if (r.status() >= 400) failedResponses.push(`${r.status()} ${new URL(r.url()).pathname}`);
    });
    // De oude schaduwpagina is De motor geworden (besluit 337, 0.232.0). Eerst de terugblik laten rekenen, dan De motor.
    for (let i = 0; i < 60 && (await fetch(`${baseUrl}/api/divergence`)).status !== 200; i++) await new Promise((r) => setTimeout(r, 500));
    await page.goto(`http://127.0.0.1:${port}/motor.html`);
    await page.locator('#wand [data-motor] .mo-kaart').first().waitFor({ state: 'visible' });
  }, 60_000);

  afterAll(async () => {
    globalThis.fetch = echteFetch;
    await browser?.close();
    await stopCamera();
    await server?.stop();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('laadt zonder fouten', () => {
    expect(pageErrors).toEqual([]);
    // Met de hand bedienen staat in deze testdienst uit en antwoordt dan met 503; De motor toont dan gewoon niets met
    // de hand. Dat is de enige verwachte fout, en de browser meldt hem als laadfout.
    expect(failedResponses).toEqual(['503 /api/hand']);
    expect(consoleErrors.filter((t) => !t.includes('503'))).toEqual([]);
  });

  it('toont het live besluit bij De motor', async () => {
    const nu = (await page.locator('#wand [data-motor]').textContent()) ?? '';
    expect(nu).toContain('Woonkamer');
    expect(nu).toMatch(/\d W/);
  });

  it('toont bij Vergelijken hoe vaak de motor het eens was, en elke dag per kwartier', async () => {
    await page.locator('#wand [data-deel="vergelijken"]').click();
    await page.locator('#wand .mo-pct').waitFor();
    expect(await page.locator('#wand .mo-pct').textContent()).toMatch(/\d+%/);
    // Zoveel dagen als de dienst geeft: in Nederlandse tijd is het laatste half uur al een dag later dan in UTC.
    const { dagen } = (await (await fetch(`${baseUrl}/api/divergence`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json()) as { dagen: unknown[] };
    expect(dagen.length).toBeGreaterThanOrEqual(DAYS.length);
    expect(await page.locator('#wand .mo-dagen .rij').count()).toBe(Math.min(dagen.length, 14));
  });

  it('toont bij Geleerd de seizoenen en de standen', async () => {
    await page.locator('#wand [data-deel="geleerd"]').click();
    await page.locator('#wand .mo-seizoen').first().waitFor();
    expect(await page.locator('#wand .mo-seizoen').count()).toBe(4);
    expect(await page.locator('#wand .mo-deel.geleerd').textContent()).toMatch(/dagen sinds/);
  });

  /*
   * Zon en aansluiting in ontwerp 2 (besluiten 103 en 104): wat de configuratie
   * vastlegt gaat voor, en de antwoorden gaan door de eigen deur. De pagina haalt
   * niets van buiten, ook de lettertypen niet.
   */
  it('toont Energie en Regeling, en bewaart meteen wat je kiest (besluit 130)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    const outside: string[] = [];
    await context.route(
      (url) => !url.href.startsWith(baseUrl),
      (route) => {
        outside.push(route.request().url());
        return route.abort();
      },
    );
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // Rechtstreeks naar het deel van Energie; de oude doorverwijzing is weg sinds besluit 142.
    await p.goto(`${baseUrl}/energie.html#panelen`);
    const wand = p.locator('#wand');
    // Zonnepanelen (besluit 254, stap 4): de vlakken als kaartjes, met het dak uit Je huis van boven ernaast.
    await wand.locator('.dk h3', { hasText: 'Waar de panelen liggen' }).waitFor();
    await wand.locator('svg.dk-boven .dk-gebouw').first().waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // De eerste keer een eigen rondleiding (besluit 254): vijf stops op de pagina, dan Klaar; daarna niet meer.
    const rond = p.locator('.rl-kaart');
    await rond.locator('h2', { hasText: 'Je huis van boven' }).waitFor({ timeout: 5_000 });
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-rond-daken1.png') });
    for (const kop of ['Elk vlak apart', 'Van boven of het huis', 'Je huis, met de panelen erop', 'Een vlak erbij', 'Omvormers en meters']) {
        await rond.locator('[data-rl-volgende]').click();
      await rond.locator('h2', { hasText: kop }).waitFor();
      if (process.env.HEMS_PAGE_SHOT) await p.waitForTimeout(500).then(() => p.screenshot({ path: process.env.HEMS_PAGE_SHOT!.replace('.png', `-rond-${kop.split(' ')[0]}.png`) }));
    }
    await rond.locator('[data-rl-klaar]').click();
    await rond.waitFor({ state: 'detached' });
    expect(await p.evaluate(() => localStorage.getItem('sc-rond-daken-gezien'))).toBe('1');
    // Het vraagteken bovenin laat hem opnieuw zien (Ricardo, 5 november 2026); de stop bij het huis zette de wissel om, en weer terug.
    await wand.locator('svg.dk-boven').waitFor();
    await wand.locator('[data-dak-uitleg]').click();
    await rond.locator('h2', { hasText: 'Je huis van boven' }).waitFor({ timeout: 5_000 });
    await rond.locator('[data-rl-overslaan]').click();
    await rond.waitFor({ state: 'detached' });
    // De wissel naar het huis in 3D, en terug.
    await wand.locator('[data-dak-zicht="huis"]').click();
    await wand.locator('[data-pan-podium] svg.sc-huis').waitFor();
    await wand.locator('[data-dak-zicht="boven"]').click();
    // Het dak komt uit Je huis (stap 4): geen grijze gebouwen, geen kaart en geen blokken hier, wel de weg naar Je huis › Vorm.
    expect(await wand.locator('.dk-kand, [data-dak-kaart], [data-dak-gebouw], [data-dak-sleep], .wk').count()).toBe(0);
    expect(await wand.locator('.dk-bron a.lig-knop').getAttribute('href')).toBe('jehuis.html#bg/vorm');
    // Een vlak erbij: eerst wat voor dak, dan hoe ze liggen.
    // Een naam per vlak (Ricardo, 5 november 2026): zonder eigen naam de richting erbij, en een eigen naam bewaar je met het vlak.
    await wand.locator('[data-dak-open="B"] b', { hasText: 'Hoofddak west' }).waitFor();
    await wand.locator('[data-dak-open="A"]').click();
    await wand.locator('[data-dak-naam]').fill('Voorkant');
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-daknaam.png') });
    await wand.locator('[data-dak-naam]').press('Tab');
    await wand.locator('[data-dak-bewaar]').click();
    await expect.poll(() => connStore.current?.daken?.vlakken.find((v) => v.letter === 'A'), { timeout: 5_000 }).toMatchObject({ naam: 'Voorkant', bron: 'schatting' });
    await wand.locator('[data-dak-open="A"] b', { hasText: 'Voorkant' }).waitFor();
    // B is nu het enige hoofddak zonder eigen naam: dan gewoon Hoofddak.
    expect(await wand.locator('[data-dak-open="B"] b').first().textContent()).toBe('Hoofddak');
    await wand.locator('[data-dak-scherm="erbij"]').click();
    await wand.locator('[data-dak-plek="uitbouw"]').click();
    await wand.locator('[data-dak-opstel="oostwest"][aria-pressed="true"]').waitFor();
    await wand.locator('[data-dak-stap="aantal"][data-d="1"]').click();
    await wand.locator('[data-dak-stap="aantal2"][data-d="1"]').click();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    await wand.locator('[data-dak-bewaar]').click();
    await wand.locator('.dk-vlak', { hasText: 'Uitbouw' }).waitFor();
    await expect.poll(() => connStore.current?.daken?.vlakken.find((v) => v.plek === 'uitbouw'), { timeout: 5_000 }).toMatchObject({ opstelling: 'oostwest', azimuthDeg: 90, aantal: 5, aantal2: 5, bron: 'bewoner' });
    // Wat bij welke meter hoort, en terug.
    await wand.locator('[data-dak-scherm="meters"]').click();
    await wand.locator('.dk h3', { hasText: 'Wat bij welke meter hoort' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    await wand.locator('[data-dak-scherm="alle"]').click();
    // De kaart kies je bij Je huis › Vorm (stap 4): eerst de melding, dan de 3D-kaart; Zonnepanelen legt de panelen op dat dak.
    // Van de kaart gekozen (besluit 373: een andere manier kiezen gaat via Definitief verwijderen, en dan waren de daken weg).
    await layoutStore.save({ ...(layoutStore.current ?? proposeLayout(exampleSite, houseRegisters, houseStates)), manier: 'kaart' });
    await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
    // Daar vraag je de kaarten, met eerst de melding (het Standaardhuis heeft die regel niet).
    const kijk = wand.locator('[data-ht="kijk"]');
    if (await kijk.count()) {
      await kijk.click();
      const venster = p.locator('.kk-venster');
      await venster.locator('h2', { hasText: 'Je huis uit de kaart' }).waitFor();
      expect(await venster.textContent()).toContain('nooit je adres');
      await Promise.all([p.waitForEvent('load'), p.locator('[data-kk-kaart]').click()]);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
    }
    if ((await p.evaluate<string>('window.tekenaar.st.bron')) !== 'bag3d') {
      await wand.locator('[data-ht="bron"][data-bron="bag3d"]').click();
      // Stap 1 van het nieuwe Je huis: eerst zien wat er bewaard blijft, dan pas wisselen.
      await wand.locator('.ht-zeker', { hasText: 'Kamers, klimaat, panelen en metingen veranderen niet.' }).waitFor();
      await wand.locator('[data-ht="bron-ja"][data-bron="bag3d"]').click();
    }
    const hoofdhuis = () => connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis');
    await expect.poll(() => hoofdhuis(), { timeout: 15_000 }).toMatchObject({ bron: 'kaart', kaart: 'bag3d', dakvorm: 'zadel' });
    // De naamsvermelding staat bij de kaart: 3D BAG met "vorm aangepast", en OpenStreetMap voor de gebouwen eromheen.
    await wand.locator('.ht-vermelding a[href="https://docs.3dbag.nl/en/copyright"]').waitFor({ timeout: 10_000 });
    // Terug bij Zonnepanelen: het dak uit de 3D-kaart, met de naamsvermelding.
    await p.goto(`${baseUrl}/energie.html#panelen`);
    await wand.locator('.dk-bron', { hasText: '3D-kaart van Nederland' }).waitFor({ timeout: 10_000 });
    await wand.locator('.dk-bron a[href="https://docs.3dbag.nl/en/copyright"]').waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-zonnepanelen.png') });
    // De helling uit de 3D-kaart naast de meting (6 november 2026): bij vlak A, met Neem over.
    await expect.poll(() => connStore.current?.daken?.kaartDak?.length ?? 0, { timeout: 5_000 }).toBeGreaterThan(1);
    await wand.locator('[data-dak-open="A"]').click();
    const kaartDak = wand.locator('.dk-kaartdak');
    expect(await kaartDak.textContent()).toContain('De 3D-kaart zegt 90°, helling 45°');
    await kaartDak.locator('[data-dak-neemkaart]').click();
    await wand.locator('.dk-kaartdak', { hasText: 'Klopt met de 3D-kaart' }).waitFor();
    await wand.locator('[data-dak-bewaar]').click();
    await expect.poll(() => connStore.current?.daken?.vlakken.find((v) => v.letter === 'A'), { timeout: 5_000 }).toMatchObject({ azimuthDeg: 90, tiltDeg: 45, bron: 'bewoner' });
    // Het dak zelf (stap 4): de dakvorm kies je bij Je huis › Dak (eerst Vorm, tot 0.209.0), en Zonnepanelen tekent het nieuwe dak.
    await p.goto(`${baseUrl}/jehuis.html#bg/dak`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
    await Promise.all([p.waitForEvent('load'), wand.locator('[data-ht="gebouw-dak"][data-dakvorm="schild"]').click()]);
    await expect.poll(() => hoofdhuis(), { timeout: 5_000 }).toMatchObject({ dakvorm: 'schild', dakBron: 'bewoner' });
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
    expect(await wand.locator('[data-ht="gebouw-dak"][data-dakvorm="schild"]').getAttribute('aria-pressed')).toBe('true');
    expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1; })()`)).toBe(true);
    await p.goto(`${baseUrl}/energie.html#panelen`);
    await wand.locator('svg.dk-boven .dk-gebouw').first().waitFor();
    // De zekering uit de configuratie staat voorgekozen, en is te wijzigen (besluit 117).
    await wand.locator('[data-delen] .deel', { hasText: 'Aansluiting' }).click();
    await wand.locator('[data-vorm] h2', { hasText: 'Aansluiting' }).waitFor();
    // Eerst de fasen, dan de ampère (stap 4): 1 fase en 35 A staan aan.
    await wand.locator('[data-zk-fasen="1"][aria-pressed="true"]').waitFor();
    const zekering = wand.locator('[data-zk-ampere="35"][aria-pressed="true"]');
    expect(await wand.textContent()).toContain('uit de configuratie van het huis');
    await zekering.click();
    await expect.poll(() => connStore.current, { timeout: 5_000 }).toMatchObject({ zekering: { fasen: 1, ampere: 35 } });
    // De verwarming (besluit 122): wat het is en de aanvoertemperatuur. Sinds besluit 350 bij Klimaat; een oud adres gaat daarheen.
    await p.goto(`${baseUrl}/energie.html#verwarming`);
    await p.waitForURL(/comfort\.html#verwarming$/, { timeout: 5_000, waitUntil: 'commit' });
    await wand.locator('[data-vorm] h2', { hasText: 'Verwarming' }).waitFor({ timeout: 5_000 });
    // Geen "Weet ik niet" meer (besluit 397); per soort alleen wat erbij hoort, en naast het deel wat SunArc ermee doet.
    expect(await wand.locator('[aria-label="Verwarming"] button').count()).toBe(6);
    await wand.locator('[aria-label="Verwarming"] button', { hasText: 'Stadsverwarming' }).click();
    await wand.locator('[data-vw-gj]').fill('47.5');
    await wand.locator('[data-vw-gj]').press('Tab');
    await expect.poll(() => connStore.current, { timeout: 5_000 }).toMatchObject({ verwarming: { soort: 'stadsverwarming', eurPerGj: 47.5 } });
    expect(await wand.locator('[data-vw-aanvoer]').count()).toBe(0);
    await wand.locator('[data-vw-doet]', { hasText: 'warmtenet' }).waitFor({ timeout: 5_000 });
    // Elektrisch: wat er verwarmt, meer mag; de prijs per GJ blijft bewaard voor als je terugkiest.
    await wand.locator('[aria-label="Verwarming"] button', { hasText: 'Elektrisch' }).click();
    await wand.locator('[data-vw-elek="kachels"]').click();
    await expect.poll(() => connStore.current, { timeout: 5_000 }).toMatchObject({ verwarming: { soort: 'elektrisch', elektrisch: ['kachels'], eurPerGj: 47.5 } });
    expect(await wand.locator('[data-vw-thermostaat]').count()).toBe(0);
    await wand.locator('[aria-label="Verwarming"] button', { hasText: 'Cv-ketel' }).click();
    await wand.locator('[data-vw-aanvoer]').fill('60');
    await wand.locator('[data-vw-aanvoer]').press('Tab');
    await expect.poll(() => connStore.current, { timeout: 5_000 }).toMatchObject({ verwarming: { soort: 'cv', aanvoerC: 60 }, zekering: { fasen: 1, ampere: 35 } });
    // De daken bleven staan toen de aansluiting en de verwarming bewaarden.
    expect(connStore.current?.daken?.vlakken.some((v) => v.plek === 'uitbouw')).toBe(true);
    await wand.locator('[data-bewaard]', { hasText: 'Bewaard' }).waitFor();
    // Op zon staat in het blad van het apparaat (besluit 318); de oude link naar Regeling komt bij Apparaten uit.
    await p.goto(`${baseUrl}/regeling.html#opzon`);
    await p.waitForURL(/apparaten\.html/, { timeout: 10_000 });
    // Een apparaat dat nog niet op zon staat: een tik opent zijn blad. Op zon staat daar als regel naar De zon verdelen (besluit 345).
    await wand.locator('[data-vrij="opzon:vaatwasser"]').click({ timeout: 10_000 });
    const zonRegel = p.locator('[data-hand] a[href="energie.html#zon"]', { hasText: 'Op zon' });
    await zonRegel.waitFor({ timeout: 10_000 });
    expect(await p.locator('[data-hand] [aria-label="Vaatwasser op zon"][role="switch"]').count()).toBe(0);
    // Wat De zon verdelen doet (instellen.zetOpZon): een apparaat uit Home Assistant, en de droger uit de configuratie (besluit 167).
    await p.locator('[data-hand] [data-hand-sluit]').first().click();
    await p.evaluate(`window.instellen.zetOpZon('vaatwasser', true)`);
    await expect.poll(() => connStore.current?.apparaten, { timeout: 5_000 }).toMatchObject([{ id: 'droger', opZon: false }, { id: 'vaatwasser', opZon: true }]);
    await p.evaluate(`window.instellen.zetOpZon('droger', false)`);
    await expect.poll(() => connStore.current?.opZonUit, { timeout: 5_000 }).toEqual(['droger']);
    // De verwarming bleef staan toen het blad bewaarde.
    expect(connStore.current).toMatchObject({ verwarming: { soort: 'cv', aanvoerC: 60 } });
    // De eigen lettertypen zijn geladen, en er ging niets naar buiten.
    const fonts = await p.evaluate("document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('\"', '')))");
    expect(fonts).toEqual(expect.arrayContaining(['Figtree', 'Bricolage Grotesque']));
    expect(outside).toEqual([]);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een groep instellingen op de telefoon (besluit 163, schets
   * Instellingen-Tel-Groep): de delen onder elkaar, geen rij om opzij te
   * schuiven, wat mist bovenaan; een deel opent als eigen scherm, met terug
   * naar de groep en onderaan Vorige en Volgende.
   */
  it('toont een groep instellingen op de telefoon als lijst, en een deel als eigen scherm', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    await p.goto(`${baseUrl}/energie.html`);
    const tel = p.locator('#tel');
    const delen = tel.locator('[data-delen] .deel');
    await delen.first().waitFor();
    // Onder elkaar en binnen de breedte: niets om opzij te schuiven.
    expect(await tel.locator('[data-delen]').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const links = await delen.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(links).size).toBe(1);
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
    expect(await tel.locator('[data-vorm]').isVisible()).toBe(false);
    // Wat mist staat bovenaan.
    const mist = await delen.evaluateAll((els) => els.map((e) => e.classList.contains('mist')));
    expect(mist).toEqual([...mist].sort((a, b) => Number(b) - Number(a)));
    await shot('lijst');
    // Een deel als eigen scherm, met terug naar de groep.
    await delen.filter({ hasText: 'Aansluiting' }).click();
    await tel.locator('[data-vorm] h2', { hasText: 'Aansluiting' }).waitFor();
    expect(await tel.locator('[data-delen]').isVisible()).toBe(false);
    expect(await tel.locator('[data-terug]').textContent()).toBe('‹ Energie');
    await shot('deel');
    // Geen Volgende meer (besluit 227); een ander deel vervangt het adres, en terug gaat in één stap naar de lijst.
    expect(await tel.locator('[data-verder] a').count()).toBe(0);
    await p.evaluate("location.replace('#meters')");
    await expect.poll(() => new URL(p.url()).hash).toBe('#meters');
    await tel.locator('[data-terug]').click();
    await tel.locator('[data-terug]', { hasText: '‹ Instellingen' }).waitFor();
    expect(new URL(p.url()).hash).toBe('');
    expect(await delen.first().isVisible()).toBe(true);
    // Rechtstreeks op een deel: terug gaat ook naar de lijst, met de kopjes.
    await p.goto(`${baseUrl}/comfort.html#dagdelen`);
    await tel.locator('[data-vorm] h2', { hasText: 'Dagdelen' }).waitFor();
    await tel.locator('[data-terug]').click();
    await tel.locator('[data-delen] h4', { hasText: /^Kamers$/ }).waitFor();
    await shot('comfort');
    // De kolommen van de wand staan op de telefoon onder elkaar.
    await p.goto(`${baseUrl}/energie.html#prijzen`);
    await tel.locator('[data-vorm] h2', { hasText: 'Contract en prijzen' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
    await shot('prijzen');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een groep op de wand (besluit 163, schets Wand-Instellingen-Groep): geen
   * kolom met uitleg meer; die zit achter "Waarvoor is dit?". Onderaan door
   * naar het volgende deel, en de wand scrolt niet.
   */
  it('toont op de wand de hulp achter de knop Hulp, en door naar het volgende deel (besluit 344)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    await p.goto(`${baseUrl}/energie.html#aansluiting`);
    const wand = p.locator('#wand');
    await wand.locator('[data-vorm] h2', { hasText: 'Aansluiting' }).waitFor();
    const naast = wand.locator('[data-naast]');
    expect(await naast.isVisible()).toBe(false);
    await shot('wand');
    await wand.locator('[data-waarvoor]').click();
    await naast.locator('h3', { hasText: 'Waar vind je het?' }).waitFor();
    expect(await naast.locator('h3', { hasText: 'Waarvoor dit nodig is' }).count()).toBe(0);
    expect(await wand.locator('[data-waarvoor]').textContent()).toContain('Hulp');
    await shot('wand-hulp');
    await p.keyboard.press('Escape');
    expect(await naast.isVisible()).toBe(false);
    await wand.locator('[data-delen] .deel[href="#meters"]').click();
    await expect.poll(() => new URL(p.url()).hash).toBe('#meters');
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    await p.goto(`${baseUrl}/energie.html#prijzen`);
    await wand.locator('[data-vorm] h2', { hasText: 'Contract en prijzen' }).waitFor();
    await shot('wand-prijzen');
    await p.goto(`${baseUrl}/comfort.html`);
    await wand.locator('[data-vorm] .bovenrij').waitFor();
    await shot('wand-comfort');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Koelen van het net (besluit 417): de knop zegt meteen boven welke temperatuur, en
   * past in zijn vak. Neemt de dienst het niet aan, dan staat de melding bij de knop,
   * niet alleen bovenaan, waar je hem op de telefoon niet ziet.
   */
  it('zegt bij Koelen van het net boven welke temperatuur, en meldt een fout bij de knop (besluit 417)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname === '/api/comfort', async (route) => {
      if (route.request().method() === 'POST') return route.fulfill({ status: 400, json: { fout: 'Niet aangenomen' } });
      // Een kamer die kan koelen, met koelen van het net nog op Nooit.
      const r = await route.fetch();
      const j = (await r.json()) as { kamers: { kanKoelen: boolean; koeltVanNet: boolean; nooitWarmerC: number | null }[] };
      const eerste = j.kamers.find((k) => k.kanKoelen);
      if (eerste) Object.assign(eerste, { koeltVanNet: false, nooitWarmerC: null });
      return route.fulfill({ response: r, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/comfort.html`);
    const comfort = await p.evaluate<{ kamers: { id: string; kanKoelen: boolean }[] }>(`fetch('/api/comfort').then((r) => r.json())`);
    const kamer = comfort.kamers.find((k) => k.kanKoelen)!;
    await p.goto(`${baseUrl}/comfort.html#${encodeURIComponent(kamer.id)}`);
    const knop = p.locator('#tel [data-plafond="aan"]');
    await knop.waitFor();
    expect(await knop.textContent()).toMatch(/^Boven \d+(,5)?°$/);
    expect(await knop.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await knop.scrollIntoViewIfNeeded();
    await knop.click();
    const melding = p.locator('.bewaar-fout');
    await melding.waitFor({ timeout: 10_000 });
    expect(await melding.textContent()).toContain('Niet aangenomen');
    const [k, m] = await Promise.all([knop.boundingBox(), melding.boundingBox()]);
    expect(m!.y).toBeGreaterThanOrEqual(k!.y + k!.height);
    expect(m!.y - (k!.y + k!.height)).toBeLessThan(40);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Op de wand past elk deel van elke groep in zijn vak, zonder te scrollen
   * (besluit 163). Alleen de lijst met versies mag schuiven.
   */
  it('laat elk deel van elke groep op de wand passen zonder te scrollen', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const teVol: string[] = [];
    for (const pagina of ['comfort', 'energie', 'functies', 'toegang']) {
      await p.goto(`${baseUrl}/${pagina}.html`);
      await p.locator('#wand [data-delen] .deel').first().waitFor();
      await p.waitForTimeout(300);
      const ids = await p.locator('#wand [data-delen] .deel').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
      // Alleen de delen op deze pagina; Bewoners opent zijn eigen pagina (besluit 227).
      for (const id of ids.filter((x) => x.startsWith('#') && x !== '#versie')) {
        await p.goto(`${baseUrl}/${pagina}.html${id}`);
        await p.locator('#wand [data-vorm] h2').first().waitFor();
        await p.waitForTimeout(200);
        const over = await p.locator('#wand [data-vorm]').evaluate((v) => v.scrollHeight - v.clientHeight);
        if (over > 2) teVol.push(`${pagina}${id}: ${over}px`);
      }
    }
    expect(teVol).toEqual([]);
    await context.close();
  }, 60_000);

  /*
   * Ook met een groot huis (19 november 2026): met de gegevens van een echt huis
   * schoven Contract en prijzen, Meters en Licht en screens toch, omdat het
   * testhuis klein is. Hier krijgt hetzelfde huis veel lampen en scènes per
   * kamer, zes vaste kosten en vier apparaten met een eigen meter.
   */
  it('laat ook met een groot huis Contract en prijzen, Meters en Licht en screens op de wand passen', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    type Ding = { id: string; naam: string; soort: string };
    type Huis = { etages: { ruimtes: { naam: string; apparaten: Ding[]; scenes?: { id: string; naam: string }[] }[] }[] };
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const res = await route.fetch();
      const huis = (await res.json()) as Huis;
      let n = 0;
      for (const e of huis.etages) {
        for (const r of e.ruimtes) {
          for (let i = 0; i < 3; i++) r.apparaten.push({ id: `light.groot_${++n}`, naam: `Plafonnière ${r.naam.toLowerCase()} ${i + 1}`, soort: 'licht' });
          r.scenes = Array.from({ length: 14 }, (_, i) => ({ id: `scene.groot_${n}_${i}`, naam: `Scène ${i + 1} met een lange naam` }));
        }
      }
      await route.fulfill({ response: res, json: huis });
    });
    type Instellingen = { net: { afname: string[]; teruglevering: string[] }; apparaten: { id: string; naam: string }[]; prijzen: { vast: unknown[] } };
    type Energie = { meters?: { id: string }[]; instellingen?: Instellingen | null; voorstel?: Instellingen | null };
    await context.route(`${baseUrl}/api/energie`, async (route) => {
      const res = await route.fetch();
      const energie = (await res.json()) as Energie;
      // Nog niets bewaard in het testhuis: dan het voorstel als instelling.
      const ins = (energie.instellingen ??= energie.voorstel ?? null);
      if (ins) {
        const ids = (energie.meters ?? []).map((m) => m.id);
        ins.net.afname = ids.slice(0, 2);
        ins.net.teruglevering = ids.slice(2, 4);
        ins.apparaten = ['Airconditioning woonkamer', 'Airconditioning zolder', 'Elektrische haard', 'Terrasverwarmer'].map((naam, i) => ({ id: ids[i] ?? `sensor.groot_${i}`, naam }));
        ins.prijzen.vast = ['Vaste leveringskosten stroom', 'Netbeheer stroom', 'Vermindering energiebelasting', 'Terugleverkosten', 'Vaste leveringskosten gas', 'Netbeheer gas'].map((naam, i) => ({ naam, bedrag: 0.3 + i / 10, per: 'dag', soort: i < 4 ? 'stroom' : 'gas' }));
      }
      await route.fulfill({ response: res, json: energie });
    });
    const p = await context.newPage();
    const teVol: string[] = [];
    for (const adres of ['energie.html#prijzen', 'energie.html#meters', 'functies.html#licht']) {
      await p.goto(`${baseUrl}/${adres}`);
      await p.locator('#wand [data-vorm] h2').first().waitFor();
      await p.waitForTimeout(400);
      const over = await p.locator('#wand [data-vorm]').evaluate((v) => v.scrollHeight - v.clientHeight);
      if (over > 2) teVol.push(`${adres}: ${over}px`);
      // Het grote huis staat er echt: veel lampen, scènes als aantal, de apparaten met een meter.
      if (adres.startsWith('functies')) {
        expect(await p.locator('#wand .lichtkamer').count()).toBeGreaterThan(3);
        expect(await p.locator('#wand .lichtkamer .scenetal').first().textContent()).toContain('14 scènes');
      }
      if (adres.endsWith('meters')) expect(await p.locator('#wand [data-apparaatnaam]').count()).toBe(4);
    }
    // Vaste kosten aanpassen gaat over de hele breedte, en past ook.
    await p.goto(`${baseUrl}/energie.html#prijzen`);
    await p.locator('#wand [data-vast-bewerk="1"]').click();
    await p.locator('#wand [data-vast="bedrag"]').first().waitFor();
    expect(await p.locator('#wand [data-vast="bedrag"]').count()).toBe(6);
    const overBewerk = await p.locator('#wand [data-vorm]').evaluate((v) => v.scrollHeight - v.clientHeight);
    if (overBewerk > 2) teVol.push(`vaste kosten aanpassen: ${overBewerk}px`);
    await p.locator('#wand [data-vast-bewerk=""]').click();
    await p.locator('#wand .vastkort').waitFor();
    expect(teVol).toEqual([]);
    await context.close();
  }, 60_000);

  /*
   * De thuisaccu (besluit 271, issue 145): een accu via Homey zelf kiezen, zien
   * welke sensor wat is, het teken omdraaien, en dat het bewaard wordt. Sinds
   * besluit 318 in een blad bij Apparaten, en sinds stap 4 toevoegen alleen bij
   * Toevoegen › Thuisaccu; een oude link naar Energie komt daar uit.
   */
  it('kiest bij Toevoegen een thuisaccu van Homey, met zijn sensoren en het teken (besluit 318, stap 4)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const wand = p.locator('[data-hand]');
    await p.goto(`${baseUrl}/energie.html#accu`);
    await p.waitForURL(/toevoegen\.html#energie/, { timeout: 10_000 });
    // Staat hij er niet bij? Zelf een apparaat kiezen: het apparaat van Homey; daarna staat hij in de lijst en is zijn blad open.
    await p.locator('#wand a.weg[href="#energie/zelf"]').click();
    await wand.locator('h2', { hasText: 'Zelf een apparaat kiezen' }).waitFor({ timeout: 10_000 });
    await wand.locator('[data-accu-kies]').selectOption('homey');
    await expect.poll(() => connStore.current?.accu?.zelf).toEqual(['homey']);
    await p.waitForURL(/toevoegen\.html#energie\/homey/, { timeout: 10_000 });
    await p.locator('#wand [data-item="homey"]', { hasText: 'Laadplan Controller' }).waitFor();
    // De sensoren die hij vond, met wat ze nu zeggen.
    expect(await wand.locator('[data-accu-sensor="lading"]').inputValue()).toBe('sensor.laadplan_controller_battery');
    expect(await wand.locator('.ac-sensor', { hasText: 'Hoe vol' }).textContent()).toContain('64%');
    expect(await wand.locator('[data-accu-sensor="geleverd"]').inputValue()).toBe('sensor.laadplan_controller_discharged_energy');
    expect(await wand.locator('.ac-nu').textContent()).toContain('Nu 0,8 kW: de accu laadt.');
    // Plus is leveren: dan levert hij.
    await wand.locator('[data-accu="teken"][data-waarde="leveren"]').click();
    // Bewaren en opnieuw tekenen duurt in CI soms langer dan een seconde (8 november 2026).
    await expect.poll(() => wand.locator('.ac-nu').textContent(), { timeout: 5_000 }).toContain('Nu −0,8 kW: de accu levert aan het huis.');
    await expect.poll(() => connStore.current?.accu?.instelling['homey']?.teken).toBe('leveren');
    // Een andere sensor kiezen wordt bewaard.
    await wand.locator('[data-accu-sensor="geladen"]').selectOption('sensor.laadplan_controller_discharged_energy');
    await expect.poll(() => connStore.current?.accu?.instelling['homey']?.geladen).toBe('sensor.laadplan_controller_discharged_energy');
    // De maat (besluit 275): drie Marstek-accu's van 5,12 kWh.
    await wand.locator('[data-accu-maat]').fill('15.36');
    await wand.locator('[data-accu-maat]').blur();
    await expect.poll(() => connStore.current?.accu?.instelling['homey']?.maatKWh).toBe(15.4);
    // De pagina zelf scrolt niet; het blad mag schuiven.
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-energie-accu.png') });
    // Verbergen staat onderaan (stap 4, in plaats van Doet mee); weghalen: dan is hij weer te kiezen.
    expect(await wand.locator('.ld-verberg[data-accu="aan"]').count()).toBe(1);
    await wand.locator('[data-accu="weg"]').click();
    await expect.poll(() => connStore.current?.accu ?? null).toBeNull();
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een blad dat opnieuw getekend wordt terwijl je typt (30 november 2026): het
   * bewaren van de ene keuze wist de waarde die je net invulde, en een tweede
   * keuze tijdens het bewaren overschreef de eerste. Het antwoord van de dienst
   * wordt hier vastgehouden, zodat het niet van de snelheid afhangt.
   */
  const metTragereDienst = async (doe: (x: { p: Page; wand: Locator; houdVast: () => { onderweg: () => number; laatLos: () => void }; instelling: () => unknown }) => Promise<void>) => {
    const was = connStore.current;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const wand = p.locator('[data-hand]');
    // Het antwoord op een bewaarde keuze wacht tot de test het loslaat.
    let poort = Promise.resolve();
    let laatLos: () => void = () => {};
    let onderweg = 0;
    await p.route('**/api/aansluiting', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      onderweg += 1;
      const res = await route.fetch();
      await poort;
      return route.fulfill({ response: res });
    });
    const houdVast = () => {
      poort = new Promise<void>((klaar) => (laatLos = klaar));
      onderweg = 0;
      return { onderweg: () => onderweg, laatLos };
    };
    try {
      await p.goto(`${baseUrl}/toevoegen.html#energie/zelf`);
      await wand.locator('[data-accu-kies]').selectOption('homey');
      await p.waitForURL((url) => url.hash === '#energie/homey', { timeout: 10_000 });
      await wand.locator('[data-accu-maat]').waitFor();
      await p.waitForLoadState('networkidle');
      await doe({ p, wand, houdVast, instelling: () => connStore.current?.accu?.instelling['homey'] });
      expect(fouten).toEqual([]);
    } finally {
      // Elk bewaren loopt eerst af: sluiten breekt het anders af, en het kan hierna
      // nog over de teruggezette instelling heen gaan. Ook na een fout halverwege.
      laatLos();
      await p.unrouteAll({ behavior: 'wait' });
      await context.close();
      if (was) await connStore.save(was);
      else if (connStore.current) await connStore.save({ ...connStore.current, accu: null });
    }
  };

  it('houdt bij Toevoegen vast wat je typt terwijl een andere keuze bewaard wordt (30 november 2026)', async () => {
    await metTragereDienst(async ({ p, wand, houdVast, instelling }) => {
      const maat = wand.locator('[data-accu-maat]');
      const dienst = houdVast();
      await wand.locator('[data-accu-sensor="geladen"]').selectOption('sensor.laadplan_controller_discharged_energy');
      await expect.poll(dienst.onderweg).toBe(1);
      await maat.click();
      await p.keyboard.type('15');
      // Na het bewaren haalt de pagina alles opnieuw op, en tekende hij het blad twee keer.
      const opnieuw = p.waitForResponse((r) => r.url().endsWith('/api/losse-laadpaal'));
      dienst.laatLos();
      await opnieuw;
      await p.waitForLoadState('networkidle');
      await p.keyboard.type('.36');
      expect(await maat.inputValue()).toBe('15.36');
      // Meteen op een knop: de maat en de tik tellen allebei.
      await wand.locator('[data-accu="teken"][data-waarde="leveren"]').click();
      await expect.poll(instelling, { timeout: 5_000 }).toMatchObject({ maatKWh: 15.4, teken: 'leveren', geladen: 'sensor.laadplan_controller_discharged_energy' });
      // Klaar met typen: dan tekent het blad wel weer, met de bewaarde maat.
      await expect.poll(() => maat.getAttribute('value'), { timeout: 5_000 }).toBe('15.4');
    });
  }, 60_000);

  it('bewaart bij Toevoegen twee keuzes vlak na elkaar allebei (30 november 2026)', async () => {
    await metTragereDienst(async ({ p, wand, houdVast, instelling }) => {
      const dienst = houdVast();
      await wand.locator('[data-accu-sensor="geladen"]').selectOption('sensor.laadplan_controller_discharged_energy');
      await expect.poll(dienst.onderweg).toBe(1);
      await wand.locator('[data-accu="teken"][data-waarde="leveren"]').click();
      await p.waitForTimeout(300);
      dienst.laatLos();
      await expect.poll(instelling, { timeout: 5_000 }).toMatchObject({ teken: 'leveren', geladen: 'sensor.laadplan_controller_discharged_energy' });
    });
  }, 60_000);

  for (const [stand, scherm] of [
    ['wand', { viewport: { width: 1280, height: 800 } }],
    ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ] as [string, BrowserContextOptions][]) {
    it(`houdt bij Apparaten vast wat je in een blad typt, ook als de pagina ververst (${stand}, 30 november 2026)`, async () => {
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const bewaard: Record<string, unknown>[] = [];
      await p.route('**/api/stekker', (route) => route.fulfill({ json: { aan: true, stekkers: [{ id: 'tuinhuis', naam: 'Tuinhuis', aan: false, vermogenW: null, mag: false, toegelaten: false, actief: null, zon: null }] } }));
      await p.route('**/api/aansluiting', async (route) => {
        if (route.request().method() === 'POST') bewaard.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({ json: { antwoorden: { opZon: { tuinhuis: true }, opZonUit: [], vermogen: {} }, gevonden: { fasen: [], apparaten: [{ id: 'tuinhuis', naam: 'Tuinhuis', soort: 'stekker', meet: false }] }, configuratie: { apparaten: [] } } });
      });
      await p.goto(`${baseUrl}/apparaten.html`);
      await p.waitForFunction(() => typeof (globalThis as unknown as { hand?: unknown }).hand === 'object');
      await p.evaluate(() => (globalThis as unknown as { hand: { openStekker: (id: string) => Promise<void> } }).hand.openStekker('tuinhuis'));
      const veld = p.locator('[data-hand] [data-in-w="tuinhuis"]');
      if (stand === 'telefoon') await veld.tap({ timeout: 5_000 });
      else await veld.click({ timeout: 5_000 });
      // Ook voordat je iets typt: het veld blijft van jou.
      await p.evaluate(`dispatchEvent(new Event('instellen'))`);
      await p.waitForTimeout(300);
      await p.keyboard.type('12');
      await p.evaluate(`dispatchEvent(new Event('instellen'))`);
      await p.waitForTimeout(300);
      await p.keyboard.type('0');
      expect(await veld.inputValue()).toBe('120');
      // Enter is klaar, net als een tik ergens anders: één keer bewaard.
      await p.keyboard.press('Enter');
      await expect.poll(() => bewaard.length, { timeout: 5_000 }).toBe(1);
      expect(bewaard[0]).toMatchObject({ vermogen: { tuinhuis: 120 } });
      await p.waitForTimeout(600);
      expect(bewaard.length).toBe(1);
      expect(fouten).toEqual([]);
      await context.close();
    }, 30_000);
  }

  /*
   * Meters en prijzen in ontwerp 2 (besluiten 102 en 104): overnemen uit het
   * Energie-dashboard, de meters die bij een rol passen eerst, en bewaren.
   */
  it('toont de meters en prijzen bij Energie, neemt de meters over en bewaart', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/energie.html#meters`);
    const wand = p.locator('#wand');
    await wand.locator('.deelvraag', { hasText: 'In je Energie-dashboard staan' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    await wand.locator('[data-overnemen]').click();
    // De zonnepanelen staan bij Meters alleen als tekst: kiezen gebeurt bij de omvormer (ronde Energie).
    await wand.locator('.meterchips .meterchip-tekst', { hasText: 'SolarEdge opgewekt' }).waitFor();
    expect(await wand.locator('[data-naar-panelen]').getAttribute('href')).toBe('energie.html#panelen');
    await expect.poll(() => energyStore.current?.zon, { timeout: 5_000 }).toEqual(['sensor.zon']);
    // Apparaat erbij: eerst wat een apparaat is (de tv), de P1-meter pas onder "Andere meters".
    const groepen = await wand.locator('select[aria-label="Apparaat erbij"] optgroup').evaluateAll((gs) => gs.map((g) => [g.getAttribute('label'), [...g.querySelectorAll('option')].map((o) => o.textContent)]));
    expect(groepen).toEqual([
      ['Past hierbij', ['Tv energie']],
      ['Andere meters', ['P1 import totaal']],
    ]);
    // De prijzen zoals op een contract (besluit 110): normaal en dal, en een vaste post per jaar.
    await wand.locator('[data-delen] .deel', { hasText: 'Contract en prijzen' }).click();
    await wand.locator('[data-vorm] h2', { hasText: 'Contract en prijzen' }).waitFor();
    await wand.locator('[data-ct="dagnacht"]').click();
    await wand.locator('[data-prijs="stroomDal"]').waitFor();
    await wand.locator('[data-prijs="stroom"]').fill('0.27142');
    await wand.locator('[data-prijs="stroom"]').press('Tab');
    await wand.locator('[data-prijs="stroomDal"]').fill('0.269');
    await wand.locator('[data-prijs="stroomDal"]').press('Tab');
    await wand.locator('[data-vast-erbij]', { hasText: 'Vermindering energiebelasting' }).click();
    await wand.locator('[data-vast="bedrag"]').last().fill('628.96');
    await wand.locator('[data-vast="bedrag"]').last().press('Tab');
    await wand.locator('[data-vast="per"]').last().selectOption('jaar');
    await expect.poll(() => energyStore.current?.prijzen, { timeout: 5_000 }).toMatchObject({ stroom: 0.27142, stroomDal: 0.269, vast: [{ naam: 'Vermindering energiebelasting', bedrag: -628.96, per: 'jaar', soort: 'stroom' }] });
    // Op de wand gaat een nieuwe post over de hele breedte (19 november 2026); Klaar zet het blad terug, met de post op één regel.
    await wand.locator('[data-vast-bewerk=""]').click();
    await wand.locator('.vastkort .regel', { hasText: 'Vermindering energiebelasting' }).waitFor();
    // Regels per land (besluit 178): eigen daltijden.
    await wand.locator('[data-kies="dalUren"]', { hasText: 'Eigen tijden' }).click();
    await wand.locator('[data-daleigen="van"]').selectOption('22');
    await wand.locator('[data-kies="dalWeekend"]', { hasText: 'Weekend als doordeweeks' }).click();
    await expect.poll(() => energyStore.current?.prijzen, { timeout: 5_000 }).toMatchObject({ dalUren: 'eigen', dalEigen: { van: 22, tot: 7, weekend: false } });
    // Salderen vraagt de app niet meer (besluit 334): geen keuze en geen vergoeding boven je verbruik, wel wat je krijgt en betaalt.
    expect(await wand.locator('[data-kies="salderen"]').count()).toBe(0);
    expect(await wand.locator('[data-prijs="teruglevering"]').count()).toBe(0);
    expect(await wand.locator('[data-prijs="vanaf2027.vergoeding"]').count()).toBe(1);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Zonder verbinding (besluit 82): de laatste stand, grijs, met sinds wanneer,
   * en niets om op te drukken. Komt de verbinding terug, dan is het weg.
   */
  /*
   * Een tablet zonder de balken van het systeem is breder dan 16:10 (de Tab
   * A9+: 1280 × 728). De wand groeit dan mee in de breedte: geen lege rand.
   */
  it('vult op een breed scherm de hele breedte, zonder te scrollen', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 728 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    for (const pagina of ['thuis.html', 'kamer.html', 'opbrengst.html', 'comfort.html']) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.locator('#wand main').waitFor();
      const r = await p.evaluate<{ links: number; rechts: number; boven: number; onder: number }>("(() => { const b = document.getElementById('wand').getBoundingClientRect(); return { links: b.left, rechts: innerWidth - b.right, boven: b.top, onder: innerHeight - b.bottom }; })()");
      expect(Math.abs(r.links), `${pagina} links`).toBeLessThan(1);
      expect(Math.abs(r.rechts), `${pagina} rechts`).toBeLessThan(1);
      expect(Math.abs(r.boven), `${pagina} boven`).toBeLessThan(1);
      expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1'), `${pagina} scrolt`).toBe(true);
    }
    await context.close();
  }, 30_000);

  /* Meten met (besluit 123): een sensor aan- en weer uitzetten, bij Klimaat in het blad van de kamer (besluit 317). */
  it('kiest bij Klimaat met welke sensor een kamer meet', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.meting?.temperatuurC != null))!;
    const bron = kamer.apparaten.find((d) => d.meting?.temperatuurC != null)!;
    // Meten met staat bij Klimaat › Meten en regeling (besluit 345): alle kamers, een tik opent de keuzes naast de lijst.
    await p.goto(`${baseUrl}/comfort.html#meten`);
    await p.locator(`#wand [data-meten-kamer="${kamer.id}"]`).first().click({ timeout: 10_000 });
    const chip = p.locator(`#wand .mt-blad [data-meten="${bron.id}"]`);
    await chip.click({ timeout: 10_000 });
    await expect.poll(() => layoutStore.current?.kamers.find((k) => k.id === kamer.id)?.meten).toEqual([bron.id]);
    await p.locator(`#wand .mt-blad [data-meten="${bron.id}"][aria-pressed="true"]`).click({ timeout: 5000 });
    await expect.poll(() => layoutStore.current?.kamers.find((k) => k.id === kamer.id)?.meten ?? null).toBeNull();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Verwarmen en koelen per kamer (besluit 132): wat er hangt toevoegen, een
   * thermostaat aanvullen met vermogen, en op zon aanzetten. Sinds besluit 317
   * bij Klimaat, in het blad van de kamer onder Wat ervoor zorgt.
   */
  it('legt bij Klimaat vast wat er in een kamer verwarmt, en zet het op zon', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    // Een kamer met een regeling en een thermostaat die alleen verwarmt.
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.zoneId && r.apparaten.some((d) => d.soort === 'klimaat' && d.actuatorId && d.klimaat?.kanVerwarmen && !d.klimaat.kanKoelen))!;
    const thermo = kamer.apparaten.find((d) => d.soort === 'klimaat' && d.actuatorId && !d.klimaat?.kanKoelen)!;
    await p.goto(`${baseUrl}/comfort.html#${encodeURIComponent(kamer.id)}`);
    const blad = p.locator('#wand [data-zorgt]');
    await blad.waitFor({ timeout: 10_000 });
    // Een thermostaat die alleen verwarmt, is de thermostaat van de cv-ketel (besluit 167). Wat eraan hangt, kies je ook daar (issue 140).
    const ketel = huis.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten).find((d) => d.soort === 'klimaat' && !d.radiatorknop && d.klimaat?.kanVerwarmen && !d.klimaat.kanKoelen)!;
    expect(ketel.actuatorId).toBe(thermo.actuatorId);
    await blad.locator('.bron', { hasText: 'Thermostaat van de cv-ketel' }).waitFor({ timeout: 10_000 });
    expect(await blad.locator(`[data-bron-nieuw="${thermo.actuatorId}"]`).count()).toBe(1);
    // Een radiator op de cv: aan met de thermostaat van de ketel, zonder een apparaat te kiezen.
    await blad.locator('[data-bron-nieuw=""]').click();
    await blad.locator('[data-bron-soort="radiator"]').click();
    await blad.locator('[data-bron-aan="thermostaat"]').waitFor();
    expect(await blad.locator('[data-bron-aan]').allTextContents()).toEqual([`Met de thermostaat van de cv (${thermo.naam})`, 'Met een slimme radiatorknop', 'Met de hand']);
    await blad.locator('[data-bron-aan="thermostaat"]').click();
    expect(await blad.locator('[data-bron-apparaat]').count()).toBe(0);
    await blad.locator('[data-bron-bewaar]').click();
    const bronnen = () => layoutStore.current?.kamers.find((k) => k.id === kamer.id)?.bronnen ?? null;
    await expect.poll(bronnen).toEqual([expect.objectContaining({ soorten: ['radiator'], aan: 'thermostaat', apparaat: thermo.actuatorId })]);
    // Elektrisch, met een thermostaat uit Home Assistant en een vermogen.
    await blad.locator('[data-bron-nieuw=""]').click();
    await blad.locator('[data-bron-soort="vloer"]').click();
    await blad.locator('[data-bron-vloer="elektrisch"]').click();
    await blad.locator('[data-bron-soort="paneel"]').click();
    await blad.locator('[data-bron-aan="thermostaat"]').click();
    await blad.locator('[data-bron-apparaat]').selectOption(thermo.actuatorId!);
    await blad.locator('[data-bron-w]').fill('1150');
    await blad.locator('[data-bron-bewaar]').click();
    await expect.poll(() => bronnen()?.[1]).toEqual(expect.objectContaining({ soorten: ['vloer-elektrisch', 'paneel'], aan: 'thermostaat', apparaat: thermo.actuatorId, vermogenW: 1150 }));
    // Op zon zet je bij De zon verdelen (besluit 345): hier geen schakelaar.
    expect(await blad.locator('[data-bron-zon]').count()).toBe(0);
    // Een kachel met de hand: geen vermogen, wel een idee.
    await blad.locator('[data-bron-nieuw=""]').click();
    await blad.locator('[data-bron-soort="kachel"]').click();
    await blad.locator('[data-bron-aan="hand"]').click();
    expect(await blad.locator('[data-bron-w]').count()).toBe(0);
    await blad.locator('[data-bron-bewaar]').click();
    await expect.poll(() => bronnen()?.length).toBe(3);
    await blad.locator('.bron .idee').first().waitFor();
    expect(bronnen()?.[2]).toEqual(expect.objectContaining({ soorten: ['kachel'], aan: 'hand' }));
    expect(bronnen()?.[2]?.vermogenW).toBeUndefined();
    // Weer weghalen.
    await blad.locator(`[data-bron-open="${bronnen()?.[2]?.id}"]`).click();
    await blad.locator('[data-bron-weg]').click();
    await expect.poll(() => bronnen()?.length).toBe(2);
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Comfort per dagdeel op de telefoon (besluit 398): naast de greep een − en +
   * per regel, een halve graad per tik, en elke tab met zijn naam.
   */
  it('zet comfort per dagdeel op de telefoon met − en +', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.zoneId)!;
    await p.goto(`${baseUrl}/comfort.html#${encodeURIComponent(kamer.id)}`);
    const plus = p.locator('#tel [data-dagstap$=":0.5"]:visible').first();
    await plus.waitFor({ timeout: 10_000 });
    const regel = plus.locator('xpath=ancestor::div[contains(@class, "regel")][1]');
    const graden = async () => Number((await regel.locator('.wat b').textContent())!.replace('°', '').replace(',', '.'));
    const voor = await graden();
    await plus.tap();
    await expect.poll(graden, { timeout: 5_000 }).toBe(voor + 0.5);
    await p.locator('#tel [data-bewaard]', { hasText: 'Bewaard' }).waitFor({ timeout: 5_000 });
    expect(await p.locator('#tel .tabs a span:visible').count()).toBe(6);
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De regeling per kamer (besluit 138): per apparaat wat de regeling ermee
   * doet, en waarmee de kamer meet. Sinds besluit 317 bij Klimaat.
   */
  it('kiest bij Klimaat per apparaat wat de regeling ermee doet', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    // Een kamer met een airco die op zon helpt.
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.zoneId && r.apparaten.some((d) => d.klimaat?.rol === 'zon'))!;
    const airco = kamer.apparaten.find((d) => d.klimaat?.rol === 'zon')!;
    await p.goto(`${baseUrl}/comfort.html#${encodeURIComponent(kamer.id)}`);
    const blad = p.locator('#wand [data-zorgt]');
    // Per apparaat een regel met zijn taak. Helpt op zon is een regel naar De zon verdelen (besluit 345), geen keuze.
    await blad.locator('a.rolzon[href="energie.html#zon"]').first().waitFor({ timeout: 10_000 });
    expect(await blad.locator(`[data-rol="${airco.actuatorId}"]`).count()).toBe(0);
    // Meten en de regeling staan niet meer in het blad, maar bij Meten en regeling (besluit 345).
    expect(await blad.locator('[data-zorg-meten]').count()).toBe(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    await p.goto(`${baseUrl}/comfort.html#meten`);
    const rij = p.locator(`#wand [data-meten-kamer="${kamer.id}"]`).first();
    await rij.waitFor({ timeout: 10_000 });
    expect(kamer.meetMet.length).toBeGreaterThan(0);
    expect(await rij.textContent()).toContain(kamer.meetMet[0]!);
    await rij.click();
    await p.locator('#wand .mt-blad [data-actie="regeling"]').waitFor({ timeout: 10_000 });
    expect(await p.locator('#wand .mt-blad').textContent()).toContain('Meten met');
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Klimaat bij Regeling is weg (besluit 317): de oude link komt bij Klimaat uit, met Helpen bij de cv onder Het hele huis.
    await p.goto(`${baseUrl}/regeling.html#klimaat`);
    await p.waitForURL(/comfort\.html$/, { timeout: 10_000 });
    await p.locator('#wand [data-delen] a[href="#helpen"]').waitFor({ timeout: 10_000 });
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Inrichten op de telefoon, staand (28 oktober 2026): geen welkom onder de
   * stap, en Terug, Later en Volgende bij elke stap onderin, kort of lang.
   */
  it('houdt op de telefoon bij elke stap van Inrichten de knoppen onderin, zonder welkom eronder', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL', hasTouch: true, isMobile: true });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    for (const stap of ['koppelen', 'meter', 'apparaat']) {
      await p.goto(`${baseUrl}/inrichten.html#${stap}`);
      const kaart = p.locator('#tel [data-kaart]');
      await kaart.locator('h1').waitFor({ timeout: 10_000 });
      await kaart.locator('.voet [data-volgende], .voet .knop, .voet .zachtknop').first().waitFor();
      expect(await p.locator('#tel [data-welkom]').isVisible(), stap).toBe(false);
      // Als de stap klaar is met opbouwen (de gegevens komen na de eerste tekening).
      await expect.poll(() => kaart.locator('.voet').evaluate((v) => Math.round(v.getBoundingClientRect().bottom)), { message: stap, timeout: 5_000 }).toBeGreaterThanOrEqual(842);
      expect(await kaart.locator('.voet').evaluate((v) => Math.round(v.getBoundingClientRect().bottom)), stap).toBeLessThanOrEqual(846);
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 60_000);

  /*
   * Inrichten op de wand (4 november 2026): bij Meter van nu viel Volgende
   * onder de kaart weg en schoof er niets. Nu schuift de inhoud, en blijven de
   * knoppen bij elke stap binnen de kaart en aan te tikken.
   */
  it('houdt op de wand bij elke stap van Inrichten de knoppen binnen de kaart', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const stappen = ['koppelen', 'jehuis', 'meter', 'panelen', 'prijzen', 'verwarming', 'apparaat', 'bewoners', 'klaar'];
    for (const stap of stappen) {
      await p.goto(`${baseUrl}/inrichten.html#${stap}`);
      const kaart = p.locator('#wand [data-kaart]');
      await kaart.locator('h1').waitFor({ timeout: 10_000 });
      const knop = kaart.locator('.voet .knop, .voet .zachtknop').last();
      await knop.waitFor();
      // De gegevens komen na de eerste tekening: even laten opbouwen.
      await p.waitForTimeout(300);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-inr-${stap}.png`) });
      // Zoals bij een huis met veel meters: de inhoud langer dan de kaart.
      const maat = await kaart.evaluate((k) => {
        const lang = k.ownerDocument.createElement('div');
        lang.style.cssText = 'flex: none; height: 900px';
        k.querySelector(':scope > .midden')!.append(lang);
        const voet = k.querySelector(':scope > .voet')!.getBoundingClientRect();
        const rand = k.getBoundingClientRect();
        const knoppen = [...k.querySelectorAll(':scope > .voet .knop, :scope > .voet .zachtknop')].map((b) => {
          const r = b.getBoundingClientRect();
          const raak = k.ownerDocument.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!raak && (raak === b || b.contains(raak));
        });
        return { onder: Math.round(voet.bottom - rand.bottom), knoppen };
      });
      expect(maat.onder, stap).toBeLessThanOrEqual(0);
      expect(maat.knoppen.every(Boolean), stap).toBe(true);
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 120_000);

  /*
   * De eerste start (4 november 2026): kwam het voorstel niet door de toets,
   * dan zag een tester alleen "zo niet bruikbaar". Nu staat erbij wat er mis is.
   */
  it('zegt bij de eerste start wat SunArc wegliet', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const huis = await (await fetch(`${baseUrl}/api/huis`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json();
    await context.route(`${baseUrl}/api/onboarding*`, (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ json: { ok: true, pad: '/config/sites/mijn-huis.json', weggelaten: ['apparaat Kapotte kachel: kan niets', 'zone Zolder: zonder apparaat'] } })
        : route.fulfill({ json: { huis, keuzes: [], bestaande: [] } }),
    );
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/begin.html`);
    await p.locator('[data-inrichten]').first().click({ timeout: 15_000 });
    const zin = p.locator('[data-weggelaten]').first();
    await zin.waitFor({ timeout: 10_000 });
    expect(await zin.innerText()).toContain('Wat SunArc nog niet begrijpt, liet hij weg (2).');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een nieuw Home Assistant (23 november 2026): etages en gebieden gemaakt,
   * nog geen apparaat erin. Het welkom zei 0 ruimtes, alsof SunArc ze niet
   * zag; nu noemt het de gebieden die nog leeg zijn.
   */
  it('noemt bij het welkom de ruimtes die nog geen apparaten hebben', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL', reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const leeg = { etages: [], zonderRuimte: [], lampgroepen: [], verborgen: [], onvindbaar: [], batterijen: [], filters: [], toegang: [] };
    const legeRuimtes = ['Woonkamer', 'Keuken', 'Serre', 'Slaapkamer'];
    await context.route(`${baseUrl}/api/onboarding*`, (route) => route.fulfill({ json: { huis: leeg, legeRuimtes, keuzes: [], bestaande: [] } }));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/begin.html`);
    const regel = p.locator('#wand [data-leeg]');
    await regel.waitFor({ timeout: 15_000 });
    expect(await regel.innerText()).toBe('Nog zonder apparaten: Woonkamer, Keuken en nog 2');    // Binnen de balk met de tellers, en niet breder dan het scherm.
    const balk = (await p.locator('#wand [data-gevonden]').boundingBox())!;
    expect(balk.x).toBeGreaterThanOrEqual(0);
    expect(balk.x + balk.width).toBeLessThanOrEqual(1280);
    // Zonder lege gebieden geen regel.
    await context.unroute(`${baseUrl}/api/onboarding*`);
    await context.route(`${baseUrl}/api/onboarding*`, (route) => route.fulfill({ json: { huis: leeg, legeRuimtes: [], keuzes: [], bestaande: [] } }));
    await p.reload();
    await p.locator('#wand [data-gevonden] .tellers').waitFor({ timeout: 15_000 });
    expect(await p.locator('[data-leeg]').count()).toBe(0);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('zegt bij Meld een probleem dat melden op pauze staat, met een dankwoord (14 november 2026)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript("localStorage.setItem('sc-rondleiding-gezien', '2');");
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // De dienst van deze tests heeft melden aan; hier zegt hij wat de app bij testers hoort: op pauze.
    await context.route(`${baseUrl}/api/versie*`, async (route) => {
      const echt = await route.fetch();
      await route.fulfill({ json: { ...((await echt.json()) as object), meldenPauze: true } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/vandaag.html`);
    await p.locator('#wand .balk [data-meld-probleem]').click();
    const blad = p.locator('[data-meldpop]');
    await blad.waitFor({ timeout: 10_000 });
    expect(await blad.locator('h2').innerText()).toBe('Melden staat even uit');
    expect(await blad.innerText()).toContain('Bedankt voor het testen');
    expect(await blad.innerText()).toContain('In januari komen er weer updates');
    // Geen vak om in te vullen en geen knop naar GitHub.
    expect(await blad.locator('textarea').count()).toBe(0);
    expect(await blad.locator('[data-meldpop-stuur]').count()).toBe(0);
    await blad.locator('[data-meldpop-dicht]').click();
    expect(await p.locator('[data-meldpop]').count()).toBe(0);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('zegt bij de eerste start wat er mis is als het voorstel niet bruikbaar is', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const huis = await (await fetch(`${baseUrl}/api/huis`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json();
    // Het adres naar GitHub opvangen, en een logboek met één regel.
    await context.addInitScript("window.geopend = []; window.open = (url) => { window.geopend.push(url); return null; };");
    await context.route(`${baseUrl}/api/logboek*`, (route) => route.fulfill({ json: { regels: [{ ms: Date.UTC(2026, 10, 4, 12), niveau: 'waarschuwing', tekst: 'Eerste start niet opgeslagen: zones.0.climate.0: onbekende adapter' }] } }));
    await context.route(`${baseUrl}/api/onboarding*`, (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 422, json: { ok: false, reden: 'De configuratie is zo niet bruikbaar.', problemen: ['zones.0.climate.0: onbekende adapter', 'outdoorTemperature: geen sensor'] } })
        : route.fulfill({ json: { huis, keuzes: [], bestaande: [] } }),
    );
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/begin.html`);
    await p.locator('[data-inrichten]').first().click({ timeout: 15_000 });
    const lijst = p.locator('.fout-lijst').first();
    await lijst.waitFor({ timeout: 10_000 });
    expect(await lijst.innerText()).toContain('zones.0.climate.0: onbekende adapter');
    expect(await p.locator('.fout').first().innerText()).toBe('De configuratie is zo niet bruikbaar.');

    // Meld dit: het meldblad met de fout erin, en het logboek mee naar GitHub.
    await p.locator('.meld-dit').first().click();
    const blad = p.locator('[data-meldpop]');
    await blad.locator('[data-meldlog]').waitFor({ timeout: 10_000 });
    expect(await blad.locator('[data-meldwat]').inputValue()).toContain('zones.0.climate.0: onbekende adapter');
    expect(await blad.locator('[data-meldlog]').isChecked()).toBe(true);
    await blad.locator('[data-meldpop-stuur]').click();
    await expect.poll(() => p.evaluate<number>('window.geopend.length')).toBe(1);
    const url = new URL((await p.evaluate<string[]>('window.geopend'))[0]!);
    expect(url.searchParams.get('logboek')).toBe('2026-11-04 12:00:00 LET OP Eerste start niet opgeslagen: zones.0.climate.0: onbekende adapter');

    // Bij Versie: het logboek zelf lezen.
    await p.goto(`${baseUrl}/toegang.html#versie`);
    await p.locator('#wand [data-logboek] summary').click();
    await expect.poll(() => p.locator('#wand [data-logboek-tekst]').innerText(), { timeout: 8000 }).toContain('onbekende adapter');
    expect(fouten).toEqual([]);
    await context.close();
  }, 50_000);

  /*
   * Een oude pagina uit de opslag (4 november 2026): een geïnstalleerde app
   * die Android terugzet, draaide de oude code door tot je de cache wiste.
   * Nu ziet hij aan de stempel van basis.js dat hij oud is, en laadt één keer.
   */
  it('laadt een oude pagina uit de opslag één keer opnieuw', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // De pagina zelf gewoon; de pagina zoals de server hem nu geeft, met een nieuwere stempel.
    let geladen = 0;
    await context.route(`${baseUrl}/vandaag.html`, async (route) => {
      const res = await route.fetch();
      if (route.request().resourceType() === 'document') {
        geladen += 1;
        return route.fulfill({ response: res });
      }
      return route.fulfill({ response: res, body: (await res.text()).replace(/basis\.js\?v=[0-9a-f]+/, 'basis.js?v=deadbeef') });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/vandaag.html`);
    await expect.poll(() => geladen, { timeout: 10_000 }).toBe(2);
    // En daarna niet nog eens, ook al blijft de stempel anders.
    await p.waitForTimeout(3000);
    expect(geladen).toBe(2);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Dag of nacht zonder zonnestand (4 november 2026): gaf de dienst geen zon,
   * dan toonde Thuis nacht, ook om twee uur 's middags. Nu de klok.
   */
  it('toont overdag dag, ook als de dienst geen zonnestand geeft', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/zon*`, (route) => route.fulfill({ status: 503, json: { wachten: 'de ligging van het huis komt van Home Assistant zodra die verbonden is' } }));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.clock.setFixedTime(new Date('2026-11-04T13:00:00Z'));
    await p.goto(`${baseUrl}/thuis.html`);
    const luchtNu = "[...document.body.classList].find((c) => c.startsWith('lucht-')) ?? null";
    await expect.poll(() => p.evaluate<string | null>(luchtNu), { timeout: 10_000 }).not.toBeNull();
    const lucht = await p.evaluate<string | null>(luchtNu);
    expect(lucht).not.toBe('lucht-nacht');
    expect(await p.evaluate<string>('app.tijdVanDeDag(null)')).toBe('dag');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Etages op de telefoon (28 oktober 2026): vanuit elke etage naar elke andere.
   * Vanaf Buiten kon het naar de eerste verdieping, vanuit de rest niet.
   */
  it('wisselt op de telefoon vanuit elke etage naar elke andere', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL', hasTouch: true, isMobile: true });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const etages = huis.etages.filter((e) => e.ruimtes.length);
    expect(etages.length).toBeGreaterThanOrEqual(3);
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(etages[0]!.ruimtes[0]!.id)}`);
    const rij = p.locator('#tel [data-etages]');
    await rij.locator('button').first().waitFor({ timeout: 10_000 });
    for (const van of etages) {
      for (const naar of etages) {
        if (naar.id === van.id) continue;
        await rij.locator(`[data-etage="${naar.id}"]`).tap({ timeout: 3_000 });
        await expect.poll(() => rij.locator(`[data-etage="${naar.id}"]`).getAttribute('aria-pressed'), { timeout: 3_000 }).toBe('true');
        await rij.locator(`[data-etage="${van.id}"]`).tap({ timeout: 3_000 });
        await expect.poll(() => rij.locator(`[data-etage="${van.id}"]`).getAttribute('aria-pressed'), { timeout: 3_000 }).toBe('true');
      }
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 60_000);

  /* Sensoren in de kamer (15 oktober 2026): wat ze meten, hun batterij, en beweging nu. */
  it('toont de bewegingsmelder in de kamer, met beweging nu', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.meting?.beweging?.nu))!;
    // Het teken voor beweging in het poppenhuis; het huis zoals getekend heeft het sinds 22 november 2026 ook (zonder tekening blijft het poppenhuis).
    await p.goto(`${baseUrl}/kamer.html?tekenaar=poppenhuis#${encodeURIComponent(kamer.id)}`);
    const rij = p.locator('#wand .meterrij', { hasText: 'Beweging, nu' });
    await rij.waitFor({ timeout: 10_000 });
    await p.locator('#wand .beweegt').first().waitFor();
    expect(await p.locator('#wand .sc-beweging').count()).toBeGreaterThan(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-beweging.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Hoe voelt het (besluit 134): tikken kan zonder inlog, er komt meteen een
   * antwoord, en na drie keer hetzelfde in hetzelfde dagdeel een voorstel.
   */
  it('noteert hoe het voelt zonder inlog, en stelt na een paar keer iets voor', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/thuis.html`);
    const kaart = p.locator('#wand [data-gevoel]');
    await kaart.locator('[data-gevoel-tik="te_koud"]').waitFor({ timeout: 10_000 });
    for (let i = 0; i < 3; i++) {
      await kaart.locator('[data-gevoel-tik="te_koud"]').click();
      await kaart.locator('.gevoelantwoord', { hasText: 'Genoteerd: te koud' }).waitFor();
    }
    // Zonder inlog bewaard, met de temperatuur van toen; en het blijft op Thuis.
    expect(new URL(p.url()).pathname).toBe('/thuis.html');
    // De temperatuur van toen staat erbij als de dienst die had; in de CI soms niet.
    expect(await kaart.locator('.gevoelantwoord').textContent()).toMatch(/^Genoteerd: te koud( bij \d+(,\d)?°)?\./);
    // Overdag in de test: drie keer te koud geeft een voorstel, als er overdag verwarmd wordt.
    const voorstel = kaart.locator('.gevoelvoorstel', { hasText: 'Voortaan anders?' });
    if (await voorstel.count()) expect(await voorstel.textContent()).toContain('3 keer te koud');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Meertalig (besluit 185, stap 8): Engels gekozen bij Jij zet Thuis in het
   * Engels, met de uitleg van de dienst, getallen met een punt en <html
   * lang="en">. En de toegankelijkheidscontrole van besluit 86 op Thuis: axe,
   * WCAG 2 A en AA.
   */
  it('kiest bij Automatisch Engels in een Engelse browser, en Nederlands in een Nederlandse (besluit 185)', async () => {
    for (const [locale, taal, kop] of [['en-GB', 'en', 'Home'], ['nl-NL', 'nl', 'Thuis']] as const) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale });
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      try {
        await p.goto(`${baseUrl}/thuis.html`);
        expect(await p.evaluate(() => (globalThis as unknown as { document: { documentElement: { lang: string } } }).document.documentElement.lang)).toBe(taal);
        expect(await p.evaluate(() => (globalThis as unknown as { taal: { t: (k: string) => string } }).taal.t('nav.thuis'))).toBe(kop);
      } finally {
        await context.close();
      }
    }
  });

  /*
   * Zon, dak en kompas (besluit 205): het dak volgt het huis (hier de nok langs
   * de straat, met een dakvlak van glas), en bij Zonnepanelen loopt de zon zijn
   * ring van vandaag met de tijd van opkomst. Bij Weergave kan de ring uit.
   */
  it('tekent het dak zoals het huis ligt, en bij Zonnepanelen de ring van de zon (besluit 205)', async () => {
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    expect(huis.ligging).toEqual({ voorgevelDeg: 97, nok: 'langs', hellingDeg: 47 });
    const zon = (await (await fetch(`${baseUrl}/api/zon`)).json()) as { baan: unknown[] };
    expect(zon.baan.length).toBeGreaterThan(30);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-rond-daken-gezien', '1');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const zet = (aan: boolean) => p.evaluate(`fetch('api/voorkeuren', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', weergave: { zonnebaan: ${aan} } }) }).then((r) => r.status)`);
    try {
      const wand = p.locator('#wand');
      const svg = wand.locator('[data-pan-podium] svg.sc-huis');
      // Naar het huis bij Daken en panelen (besluit 254): de wissel van boven naar het huis.
      const naarHuis = async () => {
        await wand.locator('[data-dak-zicht="huis"]').click({ timeout: 10_000 });
        await svg.waitFor({ timeout: 10_000 });
      };
      await p.goto(`${baseUrl}/energie.html#panelen`);
      await naarHuis();
      // De opkomst met een pijl omhoog, bij het begin van de ring.
      await expect.poll(() => svg.locator('text', { hasText: '↑' }).count(), { timeout: 10_000 }).toBe(1);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-zonring.png') });
      // Uit bij Weergave: geen ring meer.
      expect(await zet(false)).toBe(200);
      await p.reload();
      await naarHuis();
      await p.waitForTimeout(500);
      expect(await svg.locator('text', { hasText: '↑' }).count()).toBe(0);
      // Ook de stippelboog van Thuis gaat dan weg; de zon zelf blijft.
      const boog = (uit: boolean) =>
        p.evaluate(`(() => {
          document.documentElement.classList.toggle('sc-geen-zonnebaan', ${uit});
          const el = document.createElement('div');
          document.body.append(el);
          huis.teken(el, { tijd: 'dag', etages: [{ naam: 'Begane grond', kamers: [{ id: 'wk', naam: 'Woonkamer', apparaten: [] }] }], zon: { stand: 0.4, aandeel: 0.5 } }, { breedte: 860, hoogte: 612 });
          const n = el.querySelectorAll('[stroke-dasharray="2 7"]').length;
          el.remove();
          return n;
        })()`);
      expect(await boog(true)).toBe(0);
      expect(await boog(false)).toBe(1);
      expect(fouten).toEqual([]);
    } finally {
      await zet(true);
      await context.close();
    }
  }, 40_000);

  it('opent buiten een blad naast het huis: lampen per deel, zones in de tuin en alles buiten uit (besluit 206)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      await p.locator('#wand svg.sc-huis .sc-tik').first().waitFor();
      const blad = p.locator('#weer-wand');
      // Een tik op de oprit: het blad, en je blijft op Thuis.
      await p.locator('#wand .sc-tik[aria-label="Oprit"]').click();
      await expect.poll(() => blad.isVisible()).toBe(true);
      expect(await blad.locator('h2').textContent()).toBe('Oprit');
      expect(new URL(p.url()).pathname).toBe('/thuis.html');
      // De oprit licht op in het huis, met een stippellijn.
      await expect.poll(() => p.locator('#wand svg.sc-huis [stroke-dasharray="7 5"]').count()).toBeGreaterThan(0);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-oprit.png') });
      // Een lamp schakelen: alleen licht, via dezelfde deur als de knoppen in een kamer.
      const voor = lightCalls.length;
      await blad.locator('[data-bb-lamp="light.oprit"]').click();
      await expect.poll(() => lightCalls.slice(voor)).toEqual([expect.stringMatching(/^turn_(on|off) light\.oprit$/)]);
      // Alles buiten: per deel, en alles in één keer uit.
      await blad.locator('[data-bb-open="alles"]').click();
      await expect.poll(() => blad.locator('h2').textContent()).toBe('Alles buiten');
      expect(await blad.locator('.bb-sectie').allTextContents()).toEqual(['Voor het huis', 'In de tuin']);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-buiten.png') });
      const uit = blad.locator('[data-bb-buiten]');
      if (await uit.isEnabled()) {
        const n = lightCalls.length;
        await uit.click();
        await expect.poll(() => lightCalls.length).toBe(n + 1);
        expect(lightCalls.at(-1)).toMatch(/^turn_off .*light\.oprit/);
      }
      // Geen knop Buiten in de kopregel (0.90.1): buiten tik je aan op het huis, zoals een kamer.
      expect(await p.locator('#wand [data-alles-buiten]').count()).toBe(0);
      await p.keyboard.press('Escape');
      await expect.poll(() => blad.isVisible()).toBe(false);

      // De tuin in zones: de lampen van de border in hun kleur, het overstek bij het tuinhuis, en elke zone om op te tikken.
      const achtertuin = {
        id: 'achtertuin',
        naam: 'Achtertuin',
        buiten: { soort: 'tuin', auto: false, tuinhuis: true },
        zones: [{ id: 'b', naam: 'Border', soort: 'border' }, { id: 'o', naam: 'Overstek', soort: 'overstek' }, { id: 't', naam: 'Terras' }],
        apparaten: [
          { id: 'light.roos', soort: 'licht', naam: 'Spot roos', aan: true, zone: 'b', licht: { tint: [330, 60] } },
          { id: 'light.buxus', soort: 'licht', naam: 'Spot buxus', aan: false, zone: 'b' },
          { id: 'light.overstek', soort: 'licht', naam: 'Spots', aan: true, zone: 'o' },
          { id: 'light.terras', soort: 'licht', naam: 'Terraslamp', aan: true, zone: 't' },
        ],
      };
      const tuin = (await p.evaluate(`huismodel.buiten([${JSON.stringify(achtertuin)}]).tuin`)) as Record<string, unknown>;
      expect(tuin['borderLampen']).toEqual([{ aan: true, kleur: 'hsl(330 60% 70%)' }, { aan: false, kleur: '#FFD9A0' }]);
      expect(tuin['overstekAan']).toBe(true);
      expect(tuin['terrasAan']).toBe(true);
      expect(tuin['lampen']).toEqual([]);
      expect(tuin['zones']).toEqual({ border: { id: 'b', naam: 'Border' }, overstek: { id: 'o', naam: 'Overstek' }, terras: { id: 't', naam: 'Terras' } });
      const zones = (await p.evaluate(`(() => {
        const el = document.createElement('div');
        document.body.append(el);
        huis.teken(el, { etages: [{ naam: 'Begane grond', kamers: [{ id: 'wk', naam: 'Woonkamer', apparaten: [] }] }], tuin: { ...${JSON.stringify(tuin)}, zone: 'border' } }, { breedte: 860, hoogte: 612, tik: true });
        const uit = [...el.querySelectorAll('.sc-tik[data-zone]')].map((x) => x.getAttribute('data-kamer') + '::' + x.getAttribute('data-zone'));
        el.remove();
        return uit;
      })()`)) as string[];
      expect(zones.sort()).toEqual(['achtertuin::b', 'achtertuin::o', 'achtertuin::t']);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  it('toont Thuis in het Engels als je dat bij Jij kiest, en haalt de toegankelijkheidscontrole', async () => {
    const zet = (taal: string) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', taal }) });
    // Een bewoner op zijn eigen telefoon: een scherm, zoals de wand, volgt zijn eigen account.
    const bewonersWas = bewonersStore.current;
    await bewonersStore.save(voegToe(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, null, Date.now()));
    expect((await zet('en')).status).toBe(200);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      // De eerste keer kent de pagina de keuze nog niet: hij haalt hem op en laadt zich opnieuw in het Engels.
      await p.goto(`${baseUrl}/thuis.html`);
      await expect.poll(() => p.evaluate(() => (globalThis as unknown as { document: { documentElement: { lang: string } } }).document.documentElement.lang), { timeout: 10_000 }).toBe('en');
      const wand = p.locator('#wand');
      await wand.locator('[data-gevoel-tik="te_koud"]').waitFor({ timeout: 10_000 });
      await expect.poll(() => wand.locator('[data-kop]').textContent(), { timeout: 10_000 }).not.toMatch(/^(Loading|Even laden)$/);
      const tekst = (await wand.innerText()).replace(/\s+/g, ' ');
      for (const engels of ['Favourites', 'How does it feel now?', 'Too cold', 'What are you doing now?', 'Put the lights']) expect(tekst).toContain(engels);
      for (const nl of ['Favorieten', 'Hoe voelt het', 'Te koud', 'Kijkt mee', 'Goedemorgen', 'Goedemiddag', 'Goedenavond', 'Wat doe je nu', 'Zet hier lampen']) expect(tekst).not.toContain(nl);
      // De datum bovenin in het Engels, welke dag het ook is.
      expect(tekst).not.toMatch(/maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag/);
      // Het menu, de uitleg van de dienst, en getallen en tijden in het Engels.
      expect(await p.locator('#balk').innerText()).toMatch(/Home[\s\S]*Today[\s\S]*Devices/);
      expect(await wand.locator('[data-kop]').textContent()).not.toBe('Het huis');
      expect(await p.evaluate(() => (globalThis as unknown as { taal: { getal: (n: number) => string } }).taal.getal(20.5))).toBe('20.5');
      expect(await p.evaluate(() => (globalThis as unknown as { taal: { klok: (ms: number) => string } }).taal.klok(Date.UTC(2026, 9, 22, 22, 5)))).toBe('22:05');
      // Een tik: het antwoord in het Engels.
      await wand.locator('[data-gevoel-tik="te_koud"]').click();
      await wand.locator('.gevoelantwoord', { hasText: 'Noted: too cold' }).waitFor();

      // De toegankelijkheidscontrole (besluit 86): de wand van Thuis, WCAG 2 A en AA.
      await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
      const fout = await p.evaluate(async () => {
        const axe = (globalThis as unknown as { axe: { run: (ctx: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
        const r = await axe.run('#wand', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
        return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
      });
      expect(fout).toEqual([]);

      // Stap 9 (besluit 185): de meldingen, Aanpassen en de rondleiding op Thuis ook in het Engels.
      await p.locator('#balk [data-meldbel]').click();
      await p.locator('[data-meldblad] h2', { hasText: 'Notifications' }).waitFor();
      expect(await p.locator('[data-meldblad]').innerText()).toMatch(/Maintenance/);
      await p.keyboard.press('Escape');
      if (await p.locator('[data-meldblad]').isVisible()) await p.locator('[data-meldblad] [data-meld-sluit]').click();
      await wand.locator('[data-aanpassen]').click();
      await p.locator('[data-bewerkkop]', { hasText: 'You are customising' }).waitFor();
      expect(await p.locator('[data-bewerkkop]').innerText()).toMatch(/\+ Card[\s\S]*Done/);
      await p.locator('[data-bewerkkop] [data-klaar]').click();
      await wand.locator('[data-uitleg]').click();
      await p.locator('.rl-kaart', { hasText: 'This is your house' }).waitFor();
      expect(await p.locator('.rl-kaart').innerText()).toMatch(/Skip[\s\S]*Next/);

      // Stap 9, deel 2: Kamer, Vandaag, Apparaten, Opbrengst en Assistent in het Engels, met de controle van besluit 86.
      await p.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      const paginas: [string, RegExp][] = [
        ['kamer.html', /House[\s\S]*(Climate|Lights|Sensors)/],
        ['vandaag.html', /Yesterday[\s\S]*Today[\s\S]*Tomorrow/],
        ['apparaten.html', /Devices[\s\S]*(Add a device|No sun|to spare)/],
        ['opbrengst.html', /Day[\s\S]*Week[\s\S]*Month[\s\S]*Year/],
        ['assistent.html', /How can I help you|What can I do for you|Go ahead, I am listening/],
        // Deel 3: Instellingen en de pagina's erachter.
        ['instellingen.html', /Settings[\s\S]*(Everything is set|still missing)/],
        ['jij.html', /How the app looks[\s\S]*Theme and colour/],
        ['comfort.html', /Climate[\s\S]*Help/],
        ['energie.html', /Energy setup[\s\S]*Solar panels[\s\S]*Connection[\s\S]*Meters/],
        ['functies.html', /Extras[\s\S]*Cameras[\s\S]*Doorbell[\s\S]*Lights and screens/],
        ['toegang.html', /App and residents[\s\S]*Your data[\s\S]*Version/],
        ['bewoners.html', /Who lives here, in order/],
        // Deel 4: Wat je huis kan, Indeling, Inrichten en het begin.
        ['huis-kan.html', /What your house can do[\s\S]*Comfort[\s\S]*What the house learns first[\s\S]*On solar/],
        ['jehuis.html', /Your home[\s\S]*Floors and rooms/],
        ['jehuis.html#bg/apparaten', /Your home[\s\S]*Devices/],
        ['jehuis.html#bg/huis', /Your home[\s\S]*View[\s\S]*Open[\s\S]*Closed/],
        ['jehuis.html#bg/vorm', /Your home[\s\S]*Outside[\s\S]*Height/],
        ['inrichten.html', /Welcome[\s\S]*home\.[\s\S]*Always says why/],
        ['inrichten.html#apparaat', /What each device can do/],
        ['inrichten.html#meter', /Is your meter right\?[\s\S]*Is this right\?/],
        ['inrichten.html#klaar', /Your house is ready/],
      ];
      for (const [pagina, tekst] of paginas) {
        await p.goto(`${baseUrl}/${pagina}`);
        // 20 seconden: op de CI bouwt Je huis › Huis zijn tekening soms langer op dan 10 (22 november 2026).
        await expect.poll(() => wand.innerText(), { timeout: 20_000 }).toMatch(tekst);
        await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
        const opPagina = await p.evaluate(async () => {
          const axe = (globalThis as unknown as { axe: { run: (ctx: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
          const r = await axe.run('#wand', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
          return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
        });
        expect(opPagina, pagina).toEqual([]);
        // Om te zien of de Engelse zinnen passen: HEMS_PAGE_SHOTS=<map> maakt per pagina een afdruk.
        if (process.env.HEMS_PAGE_SHOTS) await p.screenshot({ path: `${process.env.HEMS_PAGE_SHOTS}/${pagina.replace('.html', '').replace('#', '-')}-en.png` });
      }
      // De film in het Engels: het eerste beeld, pauzeren en overslaan.
      await p.locator('#wand [data-kaart] button', { hasText: 'Show how it works' }).click();
      const film = p.locator('.film');
      await film.locator('[data-film-huis] svg.sc-huis').waitFor({ timeout: 10_000 });
      expect(await film.getAttribute('aria-label')).toBe('The film of your house');
      expect(await film.locator('[data-film-opnieuw]').textContent()).toBe('Play again');
      await film.locator('[data-film-pauze]').click();
      expect(await film.locator('[data-film-pauze]').getAttribute('aria-label')).toBe('Continue playing');
      expect(await film.locator('[data-film-klaar]').innerText()).toBe('Skip');
      await film.locator('[data-film-klaar]').click();
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
      expect(fouten).toEqual([]);
    } finally {
      await zet('auto');
      await bewonersStore.save(bewonersWas);
      await context.close();
    }
  }, 80_000);

  /* Meldingen (besluit 136): de bel met een getal, het blad, Onderhoud, en na een update wat er nieuw is. */
  it('toont meldingen achter de bel, Onderhoud, en na een update wat er nieuw is', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript((oud) => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      // Een oudere versie gezien: dan komt er één keer de pop-up. Na 0.178.2: daarvoor komt het blad Vernieuwd (besluit 396).
      if (!sessionStorage.getItem('al')) {
        localStorage.setItem('sc-versie-gezien', oud);
        sessionStorage.setItem('al', '1');
      }
    }, NIEUW[2]!.versie);
    // Weghalen vraagt een bewoner, zoals Negeer (besluit 136).
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/vandaag.html`);
    // Wat is er nieuw, één keer.
    const pop = p.locator('[data-nieuwpop]');
    await pop.waitFor({ timeout: 10_000 });
    expect(await pop.textContent()).toContain(`Wat is er nieuw in ${VERSIE}`);
    // Eén overzicht sinds de versie die je eerder zag, ook wat in een eerdere versie kwam (6 november 2026).
    expect(await pop.textContent()).toContain(eersteVan(NIEUW[1]!));
    expect(await pop.locator('.soort.opgelost').count()).toBeLessThanOrEqual(1);
    expect(await p.locator('[data-nieuw-dicht]').textContent()).toBe('Oké');
    await p.locator('[data-nieuw-dicht]').click();
    expect(await pop.count()).toBe(0);
    // De bel met een getal, op elke pagina.
    const bel = p.locator('#wand [data-meldbel]');
    await expect.poll(() => bel.locator('[data-meldaantal]').textContent(), { timeout: 10_000 }).toBe('1');
    await bel.click();
    const blad = p.locator('[data-meldblad]');
    await blad.locator('.melding', { hasText: 'De droger reageert niet meer' }).waitFor();
    // Gelezen (15 oktober): het getal is weg, de melding staat er nog.
    expect(await bel.locator('[data-meldaantal]').isHidden()).toBe(true);
    await blad.locator('[data-meld-onderhoud]').click();
    await blad.locator('h2', { hasText: 'Onderhoud' }).waitFor();
    // Een melding weghalen met het kruisje: het getal verdwijnt (aangevuld 15 oktober).
    await blad.locator('[data-meld-terug]').click();
    await blad.locator('.melding', { hasText: 'De droger reageert niet meer' }).locator('[data-meld-weg]').click();
    await blad.locator('.stil', { hasText: 'Alles werkt' }).waitFor();
    expect(await bel.locator('[data-meldaantal]').isHidden()).toBe(true);
    await blad.locator('[data-meld-sluit]').click();
    expect(await blad.isHidden()).toBe(true);
    // De volgende keer geen pop-up meer.
    await p.reload();
    await bel.waitFor();
    await p.waitForTimeout(1600);
    expect(await pop.count()).toBe(0);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Bijwerken vanuit de app (21 oktober 2026): een melding als er een nieuwe
   * versie klaarstaat; een tik geeft wat er nieuw is en de knop Bijwerken.
   */
  it('meldt een nieuwe versie, met wat er nieuw is en een knop Bijwerken', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
    });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const bron = { nu: Date.now(), zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null };
    updateNu.klaar = true;
    meldingenStore.bij({ ...bron });
    try {
      await p.goto(`${baseUrl}/vandaag.html`);
      // Wat is er nieuw na een eigen update hoort hier niet: die is al gezien.
      await p.evaluate((v) => localStorage.setItem('sc-versie-gezien', v), VERSIE);
      await p.reload();
      await p.locator('#wand [data-meldbel]').click({ timeout: 5_000 });
      const blad = p.locator('[data-meldblad]');
      await blad.waitFor();
      expect(await blad.locator('.melding', { hasText: 'Versie 9.9.9 staat klaar' }).count()).toBe(0);
      // Live (21 oktober 2026): de dienst zegt dat er een melding bij kwam, en de open lijst toont hem zonder te herladen.
      meldingenStore.bij({ ...bron, update: { nieuw: '9.9.9', nu: VERSIE } });
      server.meldingenVeranderd();
      await blad.locator('.melding', { hasText: 'Versie 9.9.9 staat klaar' }).click({ timeout: 5_000 });
      const pop = p.locator('[data-nieuwpop]');
      await pop.locator('h2', { hasText: 'Versie 9.9.9 staat klaar' }).waitFor({ timeout: 5_000 });
      expect(await pop.textContent()).toContain('Iets nieuws voor de wand');
      expect(await pop.textContent()).toContain('Een fout weg');
      expect(await pop.textContent()).toContain(`Je hebt ${VERSIE}`);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
      await pop.locator('[data-bijwerken]').click({ timeout: 5_000 });
      await expect.poll(() => updateNu.installeer).toBe(1);
      await pop.locator('[data-bijwerk-zin]', { hasText: 'wordt bijgewerkt' }).waitFor({ timeout: 5_000 });
      expect(await pop.locator('.knop-licht').isDisabled()).toBe(true);
      await pop.locator('[data-nieuw-dicht]').click({ timeout: 5_000 });
      expect(await pop.count()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      updateNu.klaar = false;
      updateNu.installeer = 0;
      meldingenStore.bij({ ...bron, nu: Date.now() });
      await context.close();
    }
  }, 30_000);

  /*
   * Wat niet klopt, als melding met een knop (besluit 314): een keuze die de
   * regeling niet kon overnemen staat in de bel, met de weg naar de plek waar
   * je het oplost, en Laat zo als het een keuze is die mag blijven.
   */
  it('meldt wat niet klopt in de bel, met een knop en Laat zo (besluit 314)', async () => {
    for (const scherm of ['wand', 'tel'] as const) {
      const context = await browser.newContext(
        scherm === 'wand'
          ? { viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' }
          : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' },
      );
      await context.addInitScript((v) => {
        localStorage.setItem('sc-rondleiding-gezien', '2');
        localStorage.setItem('sc-versie-gezien', v);
      }, VERSIE);
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const bron = { nu: Date.now(), zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null };
      meldingenStore.bij({
        ...bron,
        klopt: [
          { soort: 'zekering', fasen: 3, ampere: 25, meters: 0 },
          { soort: 'alleenHelpt', zoneId: `zolder-${scherm}`, kamer: 'Wasruimte', kamerId: 'zolder' },
        ],
      });
      try {
        await p.goto(`${baseUrl}/vandaag.html`);
        const bel = p.locator(`#${scherm} [data-meldbel]`);
        await expect.poll(() => bel.locator('[data-meldaantal]').textContent(), { timeout: 10_000 }).toBe('2');
        await bel.click({ timeout: 5_000 });
        const blad = p.locator('[data-meldblad]');
        const zekering = blad.locator('.melding', { hasText: 'De zekering telt nog niet mee' });
        await zekering.waitFor();
        expect(await zekering.locator('p').textContent()).toBe('Je koos 3 × 25 A, maar er is geen stroommeter per fase gevonden. Zonder die meters bewaakt SunArc de zekering niet.');
        // Eén knop naar de plek waar je het oplost; geen Laat zo, want dit is geen keuze.
        expect(await zekering.locator('.acties a.licht').textContent()).toBe('Kies de meters');
        expect(await zekering.locator('.acties a.licht').getAttribute('href')).toBe('energie.html#meters');
        expect(await zekering.locator('.acties button').count()).toBe(0);
        // Een kamer waar alleen iets op zon helpt, mag zo blijven.
        const kamer = blad.locator('.melding', { hasText: 'Niets houdt de wasruimte op temperatuur' });
        expect(await kamer.locator('.acties a.licht').getAttribute('href')).toBe('comfort.html#zolder');
        expect(await kamer.locator('.acties button').textContent()).toBe('Laat zo');
        // De knoppen passen in de melding, ook op de telefoon.
        const vak = (await kamer.boundingBox())!;
        for (const knop of await kamer.locator('.acties > *').all()) {
          const k = (await knop.boundingBox())!;
          expect(k.x + k.width).toBeLessThanOrEqual(vak.x + vak.width + 1);
        }
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-klopt-${scherm}.png`) });
        await kamer.locator('.acties button').click();
        await expect.poll(() => blad.locator('.melding', { hasText: 'Niets houdt de wasruimte op temperatuur' }).count(), { timeout: 5_000 }).toBe(0);
        expect(await zekering.count()).toBe(1);
        // De meters zijn gekozen: de melding schuift naar Eerder.
        meldingenStore.bij({ ...bron, nu: Date.now(), klopt: [{ soort: 'alleenHelpt', zoneId: `zolder-${scherm}`, kamer: 'Wasruimte', kamerId: 'zolder' }] });
        server.meldingenVeranderd();
        await blad.locator('.melding.oud', { hasText: 'De zekering telt weer mee' }).waitFor({ timeout: 5_000 });
        expect(fouten).toEqual([]);
      } finally {
        meldingenStore.bij({ ...bron, nu: Date.now(), klopt: [] });
        // Alleen wat deze test maakte weer weg, zodat de bel voor de andere tests is zoals hij was.
        for (const id of ['klopt:zekering', `klopt:zone:zolder-${scherm}`]) meldingenStore.verwijder(id);
        await context.close();
      }
    }
  }, 60_000);

  /* Schermen (besluit 121) en batterijen (besluit 122). */
  it('bedient een scherm vanuit Kamer, en meldt een lege batterij op Thuis', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport & { schermenBedienen: boolean };
    expect(huis.schermenBedienen).toBe(true);
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.id === 'cover.screen'))!;
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(kamer.id)}/cover.screen`);
    const wand = p.locator('#wand');
    // Een io-screen (schets Wand-Bedienen): Open, Half, de stand van nu en Dicht.
    await wand.locator('[data-scherm]').first().waitFor({ timeout: 10_000 });
    expect(await wand.locator('[data-scherm]').allTextContents()).toEqual(['Open', 'Half', '60%', 'Dicht']);
    await wand.locator('[data-scherm="stand:100"]').click({ timeout: 10_000 });
    await expect.poll(() => coverCalls.at(-1)).toBe('set_cover_position cover.screen 0');
    // Home Assistant meldt de nieuwe stand hier nooit: het doek blijft toch dicht staan (besluit 129).
    await p.waitForTimeout(1500);
    expect(await wand.locator('[data-standtekst]').textContent()).toBe('100%');
    // De greep slepen: helemaal omhoog is open.
    const doek = wand.locator('[data-schermsleep]');
    const vak = (await doek.boundingBox())!;
    const greep = (await wand.locator('[data-greep] rect').boundingBox())!;
    await p.mouse.move(greep.x + greep.width / 2, greep.y + greep.height / 2);
    await p.mouse.down();
    await p.mouse.move(greep.x + greep.width / 2, vak.y + 4, { steps: 6 });
    await p.mouse.up();
    await expect.poll(() => coverCalls.at(-1)).toBe('set_cover_position cover.screen 100');
    if (process.env.HEMS_PAGE_SHOT) await wand.locator('.blad').screenshot({ path: process.env.HEMS_PAGE_SHOT });
    expect(await wand.textContent()).toContain('De regeling doet er niets mee');
    // Een screen is overal een screen (besluit 414): dezelfde tekening van gaas als op de kaart, geen lamellen.
    expect(await wand.locator('svg[data-zwsoort="screen"]').count()).toBe(1);
    expect(await wand.locator('svg[data-zwsoort="screen"] rect[data-doek]').getAttribute('fill')).toMatch(/^url\(#zw-gaas-/);
    // Bij Apparaten zakt het doek met een schuif die rechtop staat: open boven, dicht onder.
    await p.evaluate(() => localStorage.setItem('sc-apparaten-soort', 'zonwering'));
    await p.goto(`${baseUrl}/apparaten.html`);
    const screenKaart = wand.locator('.app.screen[data-scherm="cover.screen"]');
    await screenKaart.waitFor({ timeout: 10_000 });
    expect(await screenKaart.locator('rect[data-doek]').getAttribute('fill')).toMatch(/^url\(#zw-gaas-/);
    const rechtop = screenKaart.locator('.schuif.staand input[data-schermschuif]');
    expect(await rechtop.count()).toBe(1);
    const maat = (await rechtop.boundingBox())!;
    expect(maat.height).toBeGreaterThan(maat.width);
    expect((await screenKaart.locator('.schuif.staand').innerText()).replace(/\s+/g, ' ').trim()).toBe('Open Dicht');

    // Een batterij onder de 10%: een pil op Thuis; een tik opent de lijst (besluit 127).
    extraBatterijen = [
      { id: 'd-knop', naam: 'Knop bank', pct: 7, kamer: kamer.naam, kamerId: kamer.id, leeg: true },
      { id: 'd-dimmer', naam: 'Hue dimmer switch', pct: 64, kamer: null, kamerId: null, leeg: false },
    ];
    await p.goto(`${baseUrl}/thuis.html`);
    // Onderhoud staat alleen bij de bel (besluit 226): geen sleutel meer op Thuis.
    await wand.locator('[data-kop]').waitFor({ timeout: 10_000 });
    expect(await wand.locator('[data-onderhoud-knop]').count()).toBe(0);
    // De hele lijst blijft achter het weer.
    await p.evaluate("location.hash = '#batterijen'; location.reload()");
    const lijst = wand.locator('#weer-wand');
    // Na het herladen bouwt Thuis zich opnieuw op; op de machines van de CI duurt dat soms
    // langer dan de ene seconde van expect.poll (23 november 2026: drie keer mis op een dag).
    await expect.poll(() => lijst.isVisible(), { timeout: 10_000 }).toBe(true);
    expect(await lijst.getAttribute('aria-label')).toBe('Batterijen');
    const rijen = await lijst.locator('.accu').allTextContents();
    expect(rijen).toHaveLength(2);
    expect(rijen[0]).toMatch(/Knop bank\s*7%/);
    expect(rijen[1]).toMatch(/Hue dimmer switch\s*64%\s*Nog in geen kamer/);
    expect(await lijst.locator('a.accu').getAttribute('href')).toBe(`kamer.html#${encodeURIComponent(kamer.id)}`);
    await lijst.locator('.sluit').click();
    await expect.poll(() => lijst.isVisible()).toBe(false);
    extraBatterijen = [];
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Het schermtoetsenbord (besluit 124): de wand houdt zijn maat en schuift
   * omhoog tot het veld zichtbaar is; daarna staat alles weer op zijn plek. En
   * een te volle kolom schuift binnen zijn vak.
   */
  /*
   * Comfort (besluit 130): per kamer een balk per dagdeel. Een greep slepen
   * bewaart meteen, en de dienst rekent ermee.
   */
  /*
   * Met een vinger (21 oktober 2026): alleen het bolletje slepen verandert de
   * temperatuur, en het gaat mee tot je loslaat. Daarna doet een tik op de
   * balk of ergens anders niets. Eerst werd het bolletje onder de vinger
   * vervangen; dan bleef het slepen aan en sprong het naar elke volgende tik.
   */
  /*
   * Terug naar standaard (besluit 204): een kamer met één knop, en het hele huis
   * pas na "zeker?". De standaard is zuinig: 20° overdag, 16° 's nachts.
   */
  it('zet een kamer en het hele huis terug naar de standaard (besluit 204)', async () => {
    const was = comfortNu;
    const wasConfig = configNu;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    try {
      const zone = exampleSite.zones.find((z) => z.setpoints.dag?.heat != null)!;
      await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
      const wand = p.locator('#wand');
      const knop = wand.locator('[data-standaard-kamer]');
      await knop.waitFor({ timeout: 10_000 });
      await shot('std-kamer');
      await knop.click();
      await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.nacht?.heat, { timeout: 5_000 }).toBe(16);
      expect(comfortNu?.kamers[zone.id]?.modi.dag?.heat).toBe(20);
      expect(comfortNu?.kamers[zone.id]?.modi.afwezig?.heat).toBe(15);
      await expect.poll(() => knop.count()).toBe(0);
      // Het hele huis: eerst vragen, dan alles, ook de dagdelen.
      await p.goto(`${baseUrl}/comfort.html#standaard`);
      await wand.locator('[data-vorm] h2', { hasText: 'Terug naar standaard' }).waitFor();
      expect(await wand.locator('[data-vorm]').textContent()).toContain('16°');
      await wand.locator('[data-standaard-alles="vraag"]').click();
      await wand.locator('[data-standaard-alles="ja"]').waitFor();
      await shot('std-zeker');
      await wand.locator('[data-standaard-alles="ja"]').click();
      await wand.locator('[data-vorm]', { hasText: 'Alles staat op de standaard.' }).waitFor({ timeout: 5_000 });
      await expect.poll(() => comfortNu?.dagdelen, { timeout: 5_000 }).toEqual({ voorverwarmen: 6, dag: 7, nacht: 22 });
      for (const z of exampleSite.zones) expect(comfortNu?.kamers[z.id]?.nooitWarmerC ?? null).toBeNull();
      // Binnen wat de apparaten kunnen: de badkamerthermostaat begint bij 16°, dus weg wordt daar 16° in plaats van 15°.
      expect(comfortNu?.kamers['badkamer']?.modi.afwezig?.heat).toBe(16);
      expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      comfortNu = was;
      configNu = wasConfig;
      await context.close();
    }
  }, 40_000);

  /* Terug naar standaard bij Functies (per onderdeel) en bij Jij (het uiterlijk), besluit 204. */
  it('zet een onderdeel van Functies en het uiterlijk bij Jij terug naar de standaard (besluit 204)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/functies.html#meldingen`);
    const vk0 = await p.evaluate(`fetch('api/voorkeuren').then((r) => r.json())`) as { tel: { thema: string; kleur: string; weergave: Record<string, boolean> } };
    const f0 = await p.evaluate(`fetch('api/functies').then((r) => r.json())`) as { instellingen: unknown; voorstel: { meldingen: { batterij: number } } };
    const post = (pad: string, body: unknown) => p.evaluate(`fetch('${pad}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }).then((r) => r.status)`);
    try {
      const wand = p.locator('#wand');
      await wand.locator('[data-kies="drempelBatterij"]').first().waitFor({ timeout: 10_000 });
      // Anders dan het voorstel: dan staat de knop er.
      await wand.locator('[data-kies="drempelBatterij"][data-waarde="30"]').click();
      // Een soort uit (besluit 346): sluipverbruik, met een schakelaar.
      const sluip = wand.locator('[data-meld-schakel="sluip"]');
      expect(await sluip.getAttribute('aria-checked')).toBe('true');
      await sluip.click();
      await expect.poll(async () => (await p.evaluate(`fetch('api/functies').then((r) => r.json())`) as { instellingen: { meldingen: { uit?: string[] } } }).instellingen.meldingen.uit, { timeout: 5_000 }).toContain('sluip');
      expect(await wand.locator('.mk-altijd').count()).toBeGreaterThanOrEqual(3);
      const knop = wand.locator('[data-standaard-deel="meldingen"]');
      await knop.waitFor();
      await knop.click();
      await expect.poll(async () => (await p.evaluate(`fetch('api/functies').then((r) => r.json())`) as { instellingen: { meldingen: { batterij: number } } }).instellingen.meldingen.batterij, { timeout: 5_000 }).toBe(f0.voorstel.meldingen.batterij);
      expect(await wand.locator('[data-meld-schakel="sluip"]').getAttribute('aria-checked')).toBe('true');
      await expect.poll(() => knop.count()).toBe(0);
      // Jij: een ander thema, en terug.
      expect(await post('api/voorkeuren', { plek: 'tel', thema: 'licht' })).toBe(200);
      await p.goto(`${baseUrl}/jij.html`);
      const terug = p.locator('#wand [data-std-uiterlijk], [data-jij] [data-std-uiterlijk]').first();
      await terug.waitFor({ timeout: 10_000 });
      await terug.click();
      await expect.poll(async () => (await p.evaluate(`fetch('api/voorkeuren').then((r) => r.json())`) as { tel: { thema: string } }).tel.thema, { timeout: 5_000 }).toBe('donker');
      await expect.poll(() => p.locator('[data-std-uiterlijk]').count()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      await post('api/voorkeuren', { plek: 'tel', thema: vk0.tel.thema, kleur: vk0.tel.kleur, weergave: vk0.tel.weergave });
      if (f0.instellingen) await post('api/functies', f0.instellingen);
      await context.close();
    }
  }, 40_000);

  it('sleept comfort met een vinger, en een tik ergens anders verandert niets', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const zone = exampleSite.zones[0]!;
    await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
    const wand = p.locator('#wand');
    const greep = wand.locator('[data-modus="dag"] [data-greep="heat"]');
    await greep.waitFor({ timeout: 10_000 });
    const cdp = await context.newCDPSession(p);
    const raak = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const waarde = () => greep.getAttribute('aria-valuenow').then(Number);
    const voor = await waarde();
    const vak = (await wand.locator('[data-modus="dag"] .schaal').boundingBox())!;
    const g = (await greep.boundingBox())!;
    // Net naast het midden pakken, en twee graden naar links schuiven (de balk is 20 graden breed).
    const x0 = g.x + g.width / 2 + 4;
    const y = g.y + g.height / 2;
    // Het bolletje onder de vinger blijft hetzelfde: op Android gaan bewegen en loslaten naar dat ene bolletje.
    await greep.evaluate((el) => ((globalThis as unknown as { __greep: unknown }).__greep = el));
    await raak('touchStart', x0, y);
    for (let i = 1; i <= 8; i++) await raak('touchMove', x0 - (vak.width * 0.1 * i) / 8, y);
    // Tijdens het slepen gaat het bolletje mee, zonder te springen.
    await expect.poll(waarde).toBe(voor - 2);
    expect(await p.evaluate(() => (globalThis as unknown as { __greep: { isConnected: boolean } }).__greep.isConnected)).toBe(true);
    await raak('touchEnd', 0, 0);
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.dag?.heat, { timeout: 5_000 }).toBe(voor - 2);
    // Een tik op de balk, en een tik ergens anders: niets verandert.
    for (const [x, yy] of [[vak.x + vak.width * 0.9, vak.y + vak.height / 2], [vak.x + 40, vak.y - 120]] as const) {
      await raak('touchStart', x, yy);
      await raak('touchEnd', 0, 0);
    }
    await p.waitForTimeout(900);
    expect(await waarde()).toBe(voor - 2);
    expect(comfortNu?.kamers[zone.id]?.modi.dag?.heat).toBe(voor - 2);
    expect(fouten).toEqual([]);
    await context.close();
  }, 20_000);

  it('Klimaat: zones staan onder hun kamer, en wat ervoor zorgt per zone (zones als deel van de kamer, 18-11)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const zone = exampleSite.zones[0]!;
    type Kamer = { id: string; regelzone: string | null; zones: unknown[]; bronnen?: unknown[] };
    type Ruimte = { id: string; zoneId: string | null; apparaten: { id: string; soort: string; zone?: string | null; klimaat?: { kanKoelen?: boolean }; meting?: { temperatuurC: number | null } }[] };
    let kamerId = '';
    let airco = '';
    let thermo = '';
    // Het huis zoals bij Ricardo: de airco in de zithoek, een radiator die de thermostaat volgt in de zithoek.
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const huis = (await (await route.fetch()).json()) as { etages: { ruimtes: Ruimte[] }[] };
      const r = huis.etages.flatMap((e) => e.ruimtes).find((x) => x.zoneId === zone.id)!;
      const ac = r.apparaten.find((a) => a.soort === 'klimaat' && a.klimaat?.kanKoelen);
      if (ac) {
        ac.zone = 'zithoek';
        ac.meting = { ...(ac.meting ?? {}), temperatuurC: 19.5 };
        airco = ac.id;
      }
      thermo = r.apparaten.find((a) => a.soort === 'klimaat' && !a.klimaat?.kanKoelen)?.id ?? '';
      return route.fulfill({ json: huis });
    });
    await context.route(`${baseUrl}/api/indeling`, async (route) => {
      if (route.request().method() !== 'GET') return route.abort();
      const info = (await (await route.fetch()).json()) as { indeling?: { kamers: Kamer[] }; voorstel?: { kamers: Kamer[] } };
      const d = info.indeling ?? info.voorstel!;
      const k = d.kamers.find((x) => x.regelzone === zone.id)!;
      kamerId = k.id;
      k.zones = [{ id: 'zithoek', naam: 'Zithoek', rollen: {}, regelzone: null }, { id: 'keuken', naam: 'Keuken', rollen: {}, regelzone: null }];
      k.bronnen = [{ id: 'radiator', soorten: ['radiator'], aan: 'thermostaat', apparaat: 'nest', zone: 'zithoek' }];
      return route.fulfill({ json: info });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
      const wand = p.locator('#wand');
      await wand.locator('[data-delen] .deel.sub').first().waitFor({ timeout: 15_000 });
      // In de lijst: de zones ingesprongen direct onder hun kamer, met wat daar gemeten wordt.
      const namen = await wand.locator('[data-delen] .deel b').allTextContents();
      const i = namen.indexOf(zone.name);
      expect(namen.slice(i, i + 3)).toEqual([zone.name, 'Zithoek', 'Keuken']);
      expect(await wand.locator('[data-delen] .deel.sub', { hasText: 'Zithoek' }).textContent()).toContain('19,5°');
      // In het blad: per zone wat er hangt; de radiator volgt, de taak staat bij het apparaat zelf.
      const zit = wand.locator('[data-zorgt] .zonegroep', { has: p.locator('.zonekop b', { hasText: 'Zithoek' }) });
      await zit.waitFor({ timeout: 5_000 });
      expect(await zit.locator('.volgt').textContent()).toMatch(/^Volgt /);
      if (airco) expect(await zit.locator('.bron').count()).toBe(2);
      expect(await wand.locator('[data-zorgt] .stand.slim').count()).toBe(0);
      if (thermo) expect(await wand.locator('[data-zorgt] .zonegroep', { has: p.locator('.zonekop b', { hasText: 'Hele kamer' }) }).locator('[data-rol]').count()).toBeGreaterThan(0);
      // Een tik op de zone in de lijst: hetzelfde blad, die zone gekozen.
      await wand.locator('[data-delen] .deel.sub', { hasText: 'Keuken' }).click();
      await expect.poll(() => wand.locator('[data-zorgt] .zonegroep.aan .zonekop b').textContent(), { timeout: 5_000 }).toBe('Keuken');
      // Iets toevoegen vraagt waar het hangt, met de gekozen zone voorgekozen.
      await wand.locator('[data-zorgt] [data-bron-nieuw=""]').click();
      await expect.poll(() => wand.locator('[data-zorgt] [data-bron-zone][aria-pressed="true"]').textContent(), { timeout: 5_000 }).toBe('Keuken');
      expect(await wand.locator('[data-zorgt] [data-bron-zone]').allTextContents()).toEqual(['Zithoek', 'Keuken', 'Hele kamer']);
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
      expect(kamerId).not.toBe('');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  it('zet comfort per kamer met een greep, en bewaart meteen', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const zone = exampleSite.zones[0]!;
    await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
    const wand = p.locator('#wand');
    await wand.locator('[data-delen] .deel').first().waitFor({ timeout: 10_000 });
    const delen = await wand.locator('[data-delen] .deel b').allTextContents();
    // De kamers met een regeling, dan de andere kamers (besluit 317), dan het hele huis.
    expect(delen.slice(0, exampleSite.zones.length)).toEqual(exampleSite.zones.map((z) => z.name));
    // Meten en regeling op de plek van Soort verwarming (besluit 345): die staat alleen nog bij Energie.
    expect(delen.slice(-7)).toEqual(['Helpen bij de verwarming', 'Meten en regeling', 'Verwarming', 'Dagdelen', 'Voorrang', 'Afwezig en vakantie', 'Terug naar standaard']);
    // De verwarmgreep van overdag een stuk naar rechts.
    const greep = wand.locator('[data-modus="dag"] [data-greep="heat"]');
    const vak = (await wand.locator('[data-modus="dag"] .schaal').boundingBox())!;
    const g = (await greep.boundingBox())!;
    await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await p.mouse.down();
    // 10 tot 30 graden over de balk: naar 45% is 19°. Niet 20°: zo staat het voorbeeldhuis al, en hangt de
    // test niet af van wat een test ervoor bewaarde (de volgorde verschuift als er tests bijkomen, 18-11).
    await p.mouse.move(vak.x + vak.width * 0.45, g.y + g.height / 2, { steps: 5 });
    await p.mouse.up();
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.dag?.heat, { timeout: 5_000 }).toBe(19);
    expect(configNu.zones[0]!.setpoints.dag.heat).toBe(19);
    await expect.poll(() => wand.locator('[data-bewaard]').textContent()).toContain('Bewaard');
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
    // Met de pijltjes een halve graad omhoog.
    await wand.locator('[data-modus="dag"] [data-greep="heat"]').focus();
    await p.keyboard.press('ArrowRight');
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.dag?.heat, { timeout: 5_000 }).toBe(19.5);
    // Een tik op de regel: wanneer het aan- en uitgaat (besluit 133).
    await wand.locator('[data-modus="dag"] [data-uitleg$=":heat"]').click();
    expect(await wand.locator('[data-modus="dag"] .regel small').first().textContent()).toMatch(/^Aan onder .*, uit bij /);
    // Per kamer alleen overdag en 's nachts; op zon mag het 2 graden verder.
    expect(await wand.locator('[data-vorm] [data-modus]').evaluateAll((els) => els.map((e) => e.getAttribute('data-modus')))).toEqual(['dag', 'nacht']);
    const opZon = wand.locator('[data-opzon="2"]');
    if (await opZon.count()) {
      await opZon.click();
      await expect.poll(() => comfortNu?.kamers[zone.id]?.opZonC, { timeout: 5_000 }).toBe(2);
      expect(configNu.zones[0]!.buffering).toMatchObject({ enabled: true, bandC: 2 });
    }
    // Afwezig en vakantie in hun eigen deel, per kamer te kiezen.
    await wand.locator('[data-delen] .deel', { hasText: 'Afwezig en vakantie' }).click();
    await wand.locator('[data-vorm] [data-modus="vakantie"]').waitFor();
    expect(await wand.locator('[data-afwezig-kamer]').count()).toBe(exampleSite.zones.length);
    // Voorrang (besluit 134): bij koelen de tweede kamer omhoog.
    await wand.locator('[data-delen] .deel', { hasText: 'Voorrang' }).click();
    await wand.locator('[data-vorm] .rang').first().waitFor();
    const koelVoor = configNu.zones.filter((z) => comfortView(configNu, null).voorrang.koelen.includes(z.id));
    if (koelVoor.length > 1) {
      const tweede = comfortView(configNu, comfortNu).voorrang.koelen[1]!;
      await wand.locator(`[data-schuif="koelen:${tweede}:-1"]`).click();
      await expect.poll(() => comfortNu?.voorrang?.koelen[0], { timeout: 5_000 }).toBe(tweede);
      expect(configNu.zones.find((z) => z.id === tweede)?.priorityByAction?.cool).toBe(1);
    }
    // Op zon staat sinds besluit 343 bij Energie › De zon verdelen, en de tijdelijke knop erheen is weg.
    expect(await wand.locator('[data-vorm] .rang', { hasText: 'Op zon' }).count()).toBe(0);
    expect(await wand.locator('[data-vorm] a[href="energie.html#zon"]').count()).toBe(0);
    // Nog niets gekozen: de regeling heeft geen volgorde op zon.
    expect(configNu.sunOrder).toBeUndefined();
    // Past op de wand zonder te scrollen.
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-voorrang.png') });
    // De dagdelen: overdag een uur later.
    await wand.locator('[data-delen] .deel', { hasText: /^\s*Dagdelen/ }).click();
    await wand.locator('[data-uur="dag:1"]').click();
    await expect.poll(() => configNu.schedule.dayFromHour, { timeout: 5_000 }).toBe(exampleSite.schedule.dayFromHour + 1);
    // Voorverwarmen per kamer (besluit 282): een halve graad lager dan overdag, los van de dag.
    const voor = wand.locator(`[data-voor-kamer="${zone.id}"]`);
    await voor.waitFor();
    const voorNu = comfortView(configNu, comfortNu).kamers[0]!.modi.voorverwarmen.heat!;
    await voor.locator(`[data-voor="${zone.id}:-0.5"]`).click();
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.voorverwarmen?.heat, { timeout: 5_000 }).toBe(voorNu - 0.5);
    expect(configNu.zones[0]!.setpoints.voorverwarmen.heat).toBe(voorNu - 0.5);
    expect(configNu.zones[0]!.setpoints.dag.heat).toBe(19.5);
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-dagdelen.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('verdeelt de zon bij Energie: de droger omhoog, en de regeling krijgt de volgorde (besluit 343)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const was = { comfortNu, configNu };
    try {
      await p.goto(`${baseUrl}/energie.html#zon`);
      const wand = p.locator('#wand');
      const rijen = wand.locator('[data-vorm] .zv-rij');
      await rijen.first().waitFor({ timeout: 10_000 });
      const lijst = comfortView(configNu, comfortNu).voorrang.zon;
      expect(await rijen.count()).toBe(lijst.length);
      expect(await rijen.last().textContent()).toContain('Droger');
      expect(await wand.locator('[data-delen] .deel', { hasText: 'De zon verdelen' }).count()).toBe(1);
      // Met de pijltjes op de greep een plek hoger.
      await wand.locator(`[data-zv-greep="${lijst.length - 1}"]`).focus();
      await p.keyboard.press('ArrowUp');
      await expect.poll(() => configNu.sunOrder?.at(-2), { timeout: 5_000 }).toEqual({ kind: 'deferrable', id: 'droger' });
      await expect.poll(() => rijen.nth(lijst.length - 2).textContent()).toContain('Droger');
      // De marge een stap hoger: bewaard, niet naar de regeling.
      await wand.locator('[data-zv-marge="extraW:1"]').click();
      await expect.poll(() => zonKeuzes.marge.extraW, { timeout: 5_000 }).toBe(250);
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      ({ comfortNu, configNu } = was);
      zonKeuzes = STANDAARD_KEUZES;
      await context.close();
    }
  }, 30_000);

  it('houdt de maat bij een schermtoetsenbord, en laat volle kolommen schuiven', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/assistent.html`);
    const veld = p.locator('#wand [data-vrij] input');
    await veld.waitFor();
    const schaal = () => p.evaluate<string>("getComputedStyle(document.documentElement).getPropertyValue('--wandschaal').trim()");
    const voor = await schaal();
    await veld.focus();
    // Het toetsenbord komt: het scherm is nog 430 hoog.
    await p.setViewportSize({ width: 1280, height: 430 });
    await expect.poll(async () => (await veld.boundingBox())!.y + (await veld.boundingBox())!.height, { timeout: 5000 }).toBeLessThanOrEqual(430);
    expect(await schaal()).toBe(voor);
    // Het toetsenbord gaat weg.
    await veld.evaluate((el) => (el as unknown as { blur: () => void }).blur());
    await p.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(() => p.evaluate<string>("getComputedStyle(document.documentElement).getPropertyValue('--toetsschuif').trim()")).toBe('0px');
    expect(await schaal()).toBe(voor);
    // Een groep achter het tandwiel: elk vak schuift zelf, de pagina niet (besluit 130).
    await p.goto(`${baseUrl}/energie.html#prijzen`);
    await p.locator('#wand [data-vorm] h2').first().waitFor();
    const vakken = await p.evaluate<string[]>("['[data-delen]', '[data-vorm]', '[data-naast]'].map((s) => getComputedStyle(document.querySelector('#wand ' + s)).overflowY)");
    expect(vakken.every((o) => o === 'auto')).toBe(true);
    await p.goto(`${baseUrl}/thuis.html`);
    expect(await p.evaluate<string>("getComputedStyle(document.querySelector('#wand .rechts')).overflowY")).toBe('auto');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /* Een liggende telefoon krijgt de wand van de tablet, staand de telefoon (besluit 120). */
  it('toont op een liggende telefoon de tabletweergave, en staand de telefoon', async () => {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    for (const pagina of ['thuis.html', 'kamer.html', 'opbrengst.html']) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.locator('#wand main').waitFor();
      expect(await p.evaluate<boolean>("document.documentElement.classList.contains('tel-stand')"), pagina).toBe(false);
      expect(await p.locator('#wand').isVisible(), pagina).toBe(true);
      const r = await p.evaluate<{ links: number; rechts: number; boven: number; onder: number }>("(() => { const b = document.getElementById('wand').getBoundingClientRect(); return { links: b.left, rechts: innerWidth - b.right, boven: b.top, onder: innerHeight - b.bottom }; })()");
      // Binnen het scherm, en het vult de hoogte.
      expect(r.links, `${pagina} links`).toBeGreaterThanOrEqual(-1);
      expect(r.rechts, `${pagina} rechts`).toBeGreaterThanOrEqual(-1);
      expect(Math.abs(r.boven), `${pagina} boven`).toBeLessThan(1);
      expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1'), `${pagina} scrolt`).toBe(true);
    }
    // Draai je hem rechtop, dan de telefoon.
    await p.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => p.evaluate<boolean>("document.documentElement.classList.contains('tel-stand')")).toBe(true);
    await context.close();
  }, 30_000);

  /*
   * Camera's en deurbel (besluit 109): het voorstel uit Home Assistant, een
   * ander beeld kiezen, en opslaan in het eigen bestand.
   */
  it('stelt de camera\u2019s en de deurbel in, en bewaart meteen', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/instellingen.html`);
    await p.locator('#wand .deelknop[href="functies.html"]').click();
    const wand = p.locator('#wand');
    await wand.locator('.regelrij', { hasText: 'Camera oprit' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Het voorstel: het vloeiende beeld. Nu het scherpe.
    expect(await wand.locator('[aria-label="Beeld van Camera oprit"] button[aria-pressed="true"]').textContent()).toBe('Vloeiend');
    await wand.locator('[aria-label="Beeld van Camera oprit"] button', { hasText: 'Scherp' }).click();
    await expect.poll(() => functiesStore.current?.cameras, { timeout: 5_000 }).toEqual({ aan: true, lijst: ['camera.camera_oprit_duidelijk'] });
    // Licht: de installatie staat het toe, dus bedienen staat aan; hier op alleen kijken (besluit 111).
    await wand.locator('[data-delen] .deel', { hasText: 'Licht en screens' }).click();
    await wand.locator('[data-vorm] h2', { hasText: 'Licht en screens' }).waitFor();
    expect(await wand.locator('[aria-label="Licht bedienen"] button[aria-pressed="true"]').textContent()).toBe('Bedienen in de app');
    await wand.locator('[aria-label="Licht bedienen"] button', { hasText: 'Alleen kijken' }).click();
    await expect.poll(() => functiesStore.current?.licht, { timeout: 5_000 }).toEqual({ bedienen: false });
    // Meldingen (besluit 149): een batterij al onder de 20%, een filter nooit.
    await wand.locator('[data-delen] .deel', { hasText: 'Meldingen' }).click();
    await wand.locator('[aria-label="Batterij bijna leeg onder"] button', { hasText: '20%' }).click();
    await wand.locator('[aria-label="Airco-filter bijna vol onder"] button', { hasText: 'Nooit' }).click();
    // Wiens comfort er geldt staat standaard uit (besluit 346).
    await expect.poll(() => functiesStore.current?.meldingen, { timeout: 5_000 }).toEqual({ batterij: 20, filter: null, uit: ['comfort'] });
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Zonder deurbel in Home Assistant zegt de pagina dat.
    await wand.locator('[data-delen] .deel', { hasText: 'Deurbel' }).click();
    await wand.locator('[data-vorm] h2', { hasText: 'Deurbel' }).waitFor();
    expect(await wand.textContent()).toContain('Geen deurbel gevonden');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Inrichten in zeven stappen (besluit 323): over het hele scherm, de stappen
   * bovenaan, links het huis en rechts een voorstel met Klopt dit? Achter
   * Aanpassen de schermen van eerst (besluit 139), zonder van pagina te
   * wisselen. Wat er niet meer in de zeven stappen zit, opent nog met een link.
   */
  it('loopt in één pagina door het inrichten', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    // Inrichten staat niet meer bij Instellingen (besluit 323); zoeken vindt het nog.
    await p.goto(`${baseUrl}/instellingen.html`);
    await p.locator('#wand [data-groepen] .tegel').first().waitFor();
    expect(await p.locator('#wand [data-groepen] a:not(.mist)[href="inrichten.html"]').count()).toBe(0);
    // Eén telling (F17): wat Instellingen bij Etages en kamers zegt, zegt Welkom ook.
    const etagesKamers = p.locator('#wand [data-tegel="jehuis"] .deelknop[href="jehuis.html#bg"] > span > span');
    await expect.poll(() => etagesKamers.textContent()).not.toBe('…');
    const instKamers = (await etagesKamers.textContent()) ?? '';
    await p.locator('#wand [data-zoek]').fill('inrichten');
    await p.locator('#wand [data-gevonden] a[href="inrichten.html"]').click();
    const kaart = p.locator('#wand [data-kaart]');
    // Groot welkom (besluit 200): over het hele scherm, het huis bouwt zich op en de labels hangen eraan.
    const welkom = p.locator('#wand [data-welkom]');
    await welkom.locator('h1', { hasText: 'Welkom' }).waitFor({ timeout: 10_000 });
    await welkom.locator('.wk-label[data-lijst="apparaten"]').waitFor({ timeout: 10_000 });
    expect(await p.locator('#wand .bovenbalk').isVisible()).toBe(false);
    const label = async (soort: string) => (await welkom.locator(`.wk-label[data-lijst="${soort}"]`).count()) ? { getal: await welkom.locator(`.wk-label[data-lijst="${soort}"] b`).textContent(), tekst: await welkom.locator(`.wk-label[data-lijst="${soort}"] b + span`).textContent() } : null;
    const wkKamers = await label('kamers');
    const wkApparaten = await label('apparaten');
    const wkKlimaat = await label('klimaat');
    expect(instKamers).toContain(`, ${wkKamers!.getal} ${wkKamers!.tekst}`);
    // Ook hier een kruisje naar Thuis (4 november 2026): de balk met het kruisje staat er niet.
    expect(await welkom.locator('.wk-sluit').isVisible()).toBe(true);
    expect(await welkom.locator('.wk-sluit').getAttribute('href')).toBe('thuis.html');
    await p.waitForTimeout(800);
    // Acht stappen: Koppelen en de zeven van besluit 323.
    expect(await p.locator('#wand [data-stappen] .stap').count()).toBe(8);
    expect(await welkom.textContent()).toContain('8 stappen, zo’n vijf minuten');
    expect(await p.locator('#wand #balk').count()).toBe(0);
    await shot('welkom');
    // De getallen tikken open tot een lijst, en weer terug (besluit 158).
    await welkom.locator('[data-lijst="apparaten"]').click();
    await kaart.locator('.waar', { hasText: 'wat er gevonden is' }).waitFor();
    expect(await kaart.locator('.rij').count()).toBeGreaterThan(0);
    await shot('welkom-lijst');
    await kaart.locator('button[data-lijst=""]').click();
    await welkom.locator('h1', { hasText: 'Welkom' }).waitFor();
    await welkom.locator('a', { hasText: 'Begin' }).click();
    // Koppelen (blok 2c): meteen na Welkom, met wat de koppeling doet. Zonder add-on gaat het via HACS, en Volgende gaat door.
    await kaart.locator('h1', { hasText: 'Koppel SunArc aan Home Assistant' }).waitFor();
    await kaart.locator('.waar', { hasText: '1 van 8 · Koppelen' }).waitFor();
    expect(await kaart.locator('.kp-wat li').count()).toBe(3);
    expect(await kaart.locator('[data-koppel]').count()).toBe(0);
    await shot('koppelen');
    await kaart.locator('[data-ja]').click();
    // Klopt je huis? (besluit 323): wat SunArc vond, met Ja en Aanpassen.
    await kaart.locator('h1', { hasText: 'Klopt je huis?' }).waitFor();
    await kaart.locator('.waar', { hasText: '2 van 8 · Je huis' }).waitFor();
    await p.locator('#wand [data-stappen] .stap.klaar', { hasText: 'Koppelen' }).waitFor();
    expect(await kaart.locator('.vondregel').count()).toBeGreaterThanOrEqual(3);
    expect(await kaart.locator('.klopt [data-ja]').count()).toBe(1);
    // Dezelfde apparaten als Welkom, en wat verwarmt of koelt apart: niets telt twee keer (besluit 166, F17).
    expect(await kaart.textContent()).toContain(`${wkApparaten!.getal} apparaten${wkKlimaat ? `, ${wkKlimaat.getal} om te verwarmen of koelen` : ''}`);
    // Het standaardhuis is een goed begin, geen fout (F18): geen vraagteken, wel wat er nog kan en met welke knop.
    const manier = kaart.locator('.vondregel').first();
    if ((await manier.locator('b').textContent()) === 'Standaardhuis') {
      expect(await manier.getAttribute('class')).not.toContain('mist');
      expect(await manier.textContent()).toContain('Van de kaart of zelf tekenen kan ook, bij Aanpassen');
    }
    expect(await kaart.textContent()).not.toContain('Kies het in Je huis');
    expect(await p.locator('#wand [data-stappen] .stap.nu .naam').textContent()).toBe('Je huis');
    await shot('jehuis');
    // Aanpassen opent Je huis (stap 4), met de balk terug naar Inrichten en Klaar naar de volgende stap.
    await kaart.locator('[data-aanpassen]').click();
    await p.waitForURL(/jehuis\.html\?van=inrichten/);
    await p.locator('#wand .jh-terug', { hasText: 'Terug naar Inrichten' }).waitFor();
    expect(await p.locator('#wand .jh-terug').innerText()).toContain('2 van 8 · Je huis');
    expect(await p.locator('#wand .jh-terug').getAttribute('href')).toBe('inrichten.html#jehuis');
    expect(await p.locator('#wand .jh-klaar').getAttribute('href')).toBe('inrichten.html?nagelopen=jehuis#meter');
    // Terug in Inrichten: Ja bewaart wat er staat, en Je huis heeft een vinkje.
    await p.goto(`${baseUrl}/inrichten.html#jehuis`);
    await kaart.locator('h1', { hasText: 'Klopt je huis?' }).waitFor();
    await kaart.locator('[data-ja]').click();
    await kaart.locator('h1', { hasText: 'Klopt je meter?' }).waitFor();
    await p.locator('#wand [data-stappen] .stap.klaar', { hasText: 'Je huis' }).waitFor();
    await shot('meter');
    // Aanpassen opent de pagina bij Instellingen (besluit 352), met de balk terug naar dezelfde stap.
    await kaart.locator('[data-aanpassen]').click();
    await p.waitForURL(/energie\.html#(aansluiting|meters)$/);
    const terugInr = p.locator('#wand a.terugje').first();
    await expect.poll(() => terugInr.textContent()).toBe('‹ Inrichten');
    expect(await terugInr.getAttribute('href')).toBe('inrichten.html#meter');
    await terugInr.click();
    await kaart.locator('h1', { hasText: 'Klopt je meter?' }).waitFor();
    // Geen schermen meer achter Aanpassen: alleen het voorstel, met Ja en Aanpassen.
    expect(await kaart.locator('[data-zk-fasen], [data-netmeter]').count()).toBe(0);
    await kaart.locator('[data-later]').click();
    await kaart.locator('h1', { hasText: 'Kloppen je panelen?' }).waitFor();
    await shot('panelen');
    await kaart.locator('[data-later]').click();
    await kaart.locator('h1', { hasText: 'Klopt wat je stroom kost?' }).waitFor();
    await shot('prijzen');
    // Ja bewaart het voorstel van Energie (de meters uit Home Assistant); zonder prijs staat er Invullen.
    await kaart.locator((await kaart.locator('[data-ja]').count()) > 0 ? '[data-ja]' : '[data-later]').click();
    // Verwarming (besluit 323): per kamer wat ervoor zorgt; Aanpassen per kamer opent Wat elk apparaat kan.
    await kaart.locator('h1', { hasText: 'Klopt je verwarming?' }).waitFor();
    await shot('verwarming');
    // Zonder soort verwarming eerst Klimaat › Verwarming, anders Wat elk apparaat kan.
    await kaart.locator('[data-aanpassen]').click();
    await expect.poll(() => p.url()).toMatch(/(inrichten\.html#apparaat|comfort\.html#verwarming)$/);
    if (p.url().includes('comfort.html')) await p.goto(`${baseUrl}/inrichten.html#apparaat`);
    // Wat elk apparaat kan (besluit 197): per apparaat de punten, met de rol onderaan.
    await kaart.locator('h1', { hasText: 'Wat elk apparaat kan' }).waitFor();
    await kaart.locator('.waar', { hasText: '6 van 8 · Verwarming · Wat elk apparaat kan' }).waitFor();
    expect(await kaart.locator('.kapp').count()).toBeGreaterThan(0);
    expect(await kaart.locator('.klos .kpunt').count()).toBeGreaterThan(0);
    // Drie knoppen per apparaat, zoals de schets (besluit 146).
    const seg = kaart.locator('[data-rol]').first();
    const doel = (await seg.locator('[aria-pressed="true"]').getAttribute('data-rolwaarde')) === 'kijken' ? 'houdt' : 'kijken';
    await seg.locator(`[data-rolwaarde="${doel}"]`).click();
    await kaart.locator(`[data-rol] [data-rolwaarde="${doel}"][aria-pressed="true"]`).first().waitFor({ timeout: 5000 });
    await shot('apparaat');
    await kaart.locator('[data-volgende]').click();
    // Wie woont hier (besluit 147): het voorstel; Aanpassen opent Bewoners.
    await kaart.locator('h1', { hasText: 'Wie woont hier?' }).waitFor();
    await shot('bewoners');
    await kaart.locator('[data-aanpassen]').click();
    await p.waitForURL(/bewoners\.html$/);
    await p.goto(`${baseUrl}/inrichten.html#klaar`);
    await kaart.locator('h1', { hasText: 'Je huis staat klaar' }).waitFor();
    // Klaar (besluit 323): de zonnewaaier, wat werkt en meekijkt, en de rondleiding als keuze.
    await kaart.locator('[data-klaarwaaier] .straal').first().waitFor({ timeout: 10_000 });
    expect(await kaart.locator('a[data-naar-thuis]').getAttribute('href')).toBe('thuis.html');
    // De assistent hoort bij Klaar (F20), en de zin onderaan staat boven de knoppen, niet erachter (F19).
    expect(await kaart.locator('.klaarnoot a[href="functies.html?groep=assistent"]').count()).toBe(1);
    expect(await kaart.locator('.klaarnoot a[href="huis-kan.html"]').count()).toBe(1);
    expect(await p.evaluate<boolean>("document.querySelector('#wand .klaarnoot').getBoundingClientRect().bottom <= document.querySelector('#wand [data-kaart] .voet').getBoundingClientRect().top")).toBe(true);
    await shot('klaar');
    // De losse schermen van eerst (besluit 350): een oud adres opent de plek bij Instellingen, met de balk terug.
    for (const [los, doel] of [['dag', /comfort\.html#dagdelen$/], ['opzon', /energie\.html#zon$/], ['functies', /functies\.html$/], ['stem', /functies\.html\?groep=assistent#stem$/], ['zekering', /energie\.html#aansluiting$/], ['meten', /comfort\.html#meten$/]] as const) {
      await p.goto(`${baseUrl}/inrichten.html#${los}`);
      await p.waitForURL(doel);
      await expect.poll(() => p.locator('#wand a.terugje').first().textContent()).toBe('‹ Inrichten');
    }
    await p.goto(`${baseUrl}/inrichten.html#klaar`);
    await kaart.locator('h1', { hasText: 'Je huis staat klaar' }).waitFor();
    // De film als trailer (besluit 200): je eigen huis, pauzeren, het geluid uit en overslaan.
    await kaart.locator('button', { hasText: 'Laat zien hoe het werkt' }).click();
    const film = p.locator('.film');
    await film.locator('[data-film-huis] svg.sc-huis').waitFor({ timeout: 10_000 });
    await shot('film-0');
    await film.locator('[data-film-pauze]').click();
    expect(await film.locator('[data-film-pauze]').getAttribute('aria-label')).toBe('Verder afspelen');
    await film.locator('[data-film-geluid]').click();
    expect(await film.locator('[data-film-geluid]').getAttribute('aria-pressed')).toBe('false');
    await film.locator('[data-film-klaar]').click();
    await p.waitForURL(/thuis\.html#rondleiding$/);
    // Elk beeld, los afgespeeld.
    await p.goto(`${baseUrl}/inrichten.html#klaar`);
    await kaart.locator('h1', { hasText: 'Je huis staat klaar' }).waitFor();
    await p.evaluate(`film.speel({}).then((f) => (window.__film = f))`);
    await p.waitForFunction('window.__film != null');
    const aantal = await p.evaluate<number>('window.__film.aantal');
    const soorten = await p.evaluate<string[]>('window.__film.soorten');
    expect(aantal).toBeGreaterThanOrEqual(3);
    // Acht shots van twee maten en een slot van vier; wat geen cijfer heeft, valt weg.
    const lengte = await p.evaluate<number>('window.__film.lengteS');
    expect(lengte).toBeGreaterThan(15);
    expect(lengte).toBeLessThan(45);
    expect(soorten[0]).toBe('opkomst');
    expect(soorten[1]).toBe('huis');
    expect(soorten.at(-1)).toBe('slot');
    for (let i = 0; i < aantal; i++) {
      await p.evaluate(`window.__film.pauze(true); window.__film.naar(${i}); window.__film.pauze(false)`);
      await p.waitForTimeout(1300);
      // Elk shot zijn eigen stuk, en nooit iets leegs.
      const tekst = (await p.locator('.film').innerText()) ?? '';
      expect(tekst).not.toMatch(/undefined|NaN|null/);
      if (soorten[i] === 'apparaten') expect(await p.locator('.film .film-kaart').count()).toBeGreaterThan(0);
      else if (soorten[i] === 'assistent') expect(((await p.locator('.film .film-ass .zegt').textContent()) ?? '').trim()).not.toBe('');
      else if (soorten[i] === 'slot') expect(await p.locator('.film [data-film-thuis]').isVisible()).toBe(true);
      else if (soorten[i] !== 'opkomst') expect(((await p.locator('.film .film-woord .groot').textContent()) ?? '').trim()).not.toBe('');
      await shot(`film-${i}`);
    }
    // Nog een keer: terug naar het begin.
    await p.locator('.film [data-film-opnieuw]').click();
    await p.waitForTimeout(300);
    expect(await p.locator('.film [data-film-slot]').isVisible()).toBe(false);
    await p.evaluate('window.__film.stop(); window.__film = null');
    // De muziek bouwt op: stil begin, voller in de opbouw, het hardst in de drop, en hij kraakt nergens.
    const luid = await p.evaluate<{ intro: number; opbouw: number; drop: number; slot: number; piek: number }>(`(async () => {
      // Zoals de trailer met alle shots: de drop op het getal van de maand.
      const plan = { intro: 4, drop: 12, slot: 14, eind: 18 };
      const buf = await film.opname(plan);
      const kan = buf.getChannelData(0);
      const rms = (vanMaat, totMaat) => {
        const a = Math.floor(vanMaat * film.MAAT * buf.sampleRate), b = Math.floor(totMaat * film.MAAT * buf.sampleRate);
        let s = 0;
        for (let i = a; i < b; i++) s += kan[i] * kan[i];
        return Math.sqrt(s / (b - a));
      };
      let piek = 0;
      for (let i = 0; i < kan.length; i++) piek = Math.max(piek, Math.abs(kan[i]));
      return { intro: rms(0, 4), opbouw: rms(4, 11), drop: rms(12, 14), slot: rms(14, 17), piek };
    })()`);
    expect(luid.intro).toBeGreaterThan(0.005);
    expect(luid.opbouw).toBeGreaterThan(luid.intro);
    expect(luid.drop).toBeGreaterThan(luid.opbouw);
    expect(luid.piek).toBeLessThan(0.96);
    console.log('muziek', JSON.stringify(luid));
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Op de telefoon: alles onder elkaar, binnen het scherm.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${baseUrl}/inrichten.html#apparaat`);
    await p.locator('#tel [data-kaart] h1', { hasText: 'Wat elk apparaat kan' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    await shot('telefoon');
    expect(fouten).toEqual([]);
    await context.close();
  }, 90_000);

  /*
   * Koppelen (besluit 202 en 382): de eerste stap na Welkom, met uitleg en één knop;
   * Home Assistant herstart pas na die tik, de stap volgt het tot hij terug is, en
   * Klaar herstart niets meer (F24). Loopt het nog bij Klaar, dan wacht Naar Thuis.
   * De add-on is hier nagebootst met een route.
   */
  it('koppelt bij de eerste stap met één knop, en Klaar wacht alleen als het nog loopt (besluit 382)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    const rust = { bezig: false, stap: null as string | null, klaar: [] as string[], fout: null, herstartMs: null as number | null };
    let stand = { kan: true, staat: 'nee', versie: null as string | null, nieuw: VERSIE, geladen: null as string | null, toegevoegd: false as boolean | null, oudeKoppeling: false, aanzetten: rust };
    let aangezet = 0;
    let vragenNa = 0;
    await context.route(`${baseUrl}/api/integratie`, async (route) => {
      if (route.request().method() === 'POST') {
        aangezet += 1;
        vragenNa = 0;
        stand = { ...stand, staat: 'add-on', versie: VERSIE, aanzetten: { bezig: true, stap: 'herstarten', klaar: ['neerzetten'], fout: null, herstartMs: Date.now() } };
      } else if (stand.aanzetten.bezig && ++vragenNa >= 2) {
        // Na twee keer vragen is Home Assistant terug en is SunArc toegevoegd.
        stand = { ...stand, geladen: VERSIE, toegevoegd: true, aanzetten: { ...rust, klaar: ['neerzetten', 'herstarten', 'toevoegen'] } };
      }
      await route.fulfill({ status: route.request().method() === 'POST' ? 202 : 200, contentType: 'application/json', body: JSON.stringify(stand) });
    });
    try {
      await p.goto(`${baseUrl}/inrichten.html#koppelen`);
      const kaart = p.locator('#wand [data-kaart]');
      await kaart.locator('h1', { hasText: 'Koppel SunArc aan Home Assistant' }).waitFor();
      // Wat je erbij krijgt, en dat Home Assistant één keer opnieuw start: nog niets gebeurd.
      expect(await kaart.locator('.kp-wat li').count()).toBe(3);
      expect(await kaart.textContent()).toContain('één keer opnieuw');
      await p.waitForTimeout(500);
      expect(aangezet).toBe(0);
      await shot('koppelen-uitleg');
      await kaart.locator('[data-koppel]').click();
      // Terwijl het loopt: de stappen met de telling, zonder Terug en Later.
      await kaart.locator('h1', { hasText: 'Even geduld' }).waitFor();
      expect(await kaart.locator('.kp-stappen li.nu').textContent()).toContain('Home Assistant herstarten');
      expect(await kaart.locator('.voet [data-later], .voet [data-terug]').count()).toBe(0);
      await shot('koppelen-bezig');
      // Terug: een vinkje, en Volgende gaat naar Je huis.
      await kaart.locator('h1', { hasText: 'Gekoppeld' }).waitFor({ timeout: 15_000 });
      await p.locator('#wand [data-stappen] .stap.nu', { hasText: 'Koppelen' }).waitFor();
      await kaart.locator('[data-ja]').click();
      await kaart.locator('h1', { hasText: 'Klopt je huis?' }).waitFor();
      await p.locator('#wand [data-stappen] .stap.klaar', { hasText: 'Koppelen' }).waitFor();
      expect(aangezet).toBe(1);
      // Klaar herstart niets meer (F24): Naar Thuis gaat meteen.
      await p.goto(`${baseUrl}/inrichten.html#klaar`);
      await kaart.locator('h1', { hasText: 'Je huis staat klaar' }).waitFor();
      await kaart.locator('a[data-naar-thuis]').click();
      await p.waitForURL(/thuis\.html$/);
      expect(aangezet).toBe(1);
      // Loopt het koppelen nog (bij Toegang begonnen), dan wacht Naar Thuis met de voortgang in beeld.
      stand = { ...stand, toegevoegd: false, geladen: null, aanzetten: { bezig: true, stap: 'herstarten', klaar: ['neerzetten'], fout: null, herstartMs: Date.now() } };
      vragenNa = 0;
      await p.goto(`${baseUrl}/inrichten.html#klaar`);
      await kaart.locator('h1', { hasText: 'Je huis staat klaar' }).waitFor();
      await kaart.locator('a[data-naar-thuis]').click();
      const wacht = p.locator('.aswacht');
      await wacht.locator('h2', { hasText: 'Even geduld' }).waitFor();
      expect(await wacht.textContent()).toContain('Home Assistant herstarten');
      await shot('koppelen-wacht');
      await p.waitForURL(/thuis\.html$/, { timeout: 15_000 });
      expect(aangezet).toBe(1);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 60_000);

  /*
   * Kwaliteitsronde 3, blok 7d: wat nu moet, bovenaan Te doen en als eerste regel op de kaart. Een lege batterij, een
   * filter en het afval van vandaag; zonder iets is er geen blok. De wand schuift niet, ook niet met het blok erbij.
   */
  it('toont bovenaan Te doen en als eerste regel op de kaart wat nu moet: batterijen, filters en het afval (blok 7d)', async () => {
    const nuMs = Date.UTC(2026, 10, 5, 12, 0);
    const vandaag = Date.UTC(2026, 10, 5);
    let nu: unknown[] = [
      { soort: 'batterij', id: 'a', naam: 'Rookmelder zolder', pct: 6, kamer: 'Zolder', kamerId: 'zolder' },
      { soort: 'filter', id: 'b', naam: 'Airco woonkamer', pct: 4, kamer: 'Woonkamer', kamerId: 'woonkamer' },
      { soort: 'afval', naam: 'GFT', afval: 'gft', dag: 0 },
    ];
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const tel = breed < 600;
      const vak = tel ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, isMobile: tel, hasTouch: tel, locale: 'nl-NL', timezoneId: 'UTC' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      await context.route(`${baseUrl}/api/te-doen**`, (route) => {
        if (route.request().url().includes('alleen=nu')) return route.fulfill({ json: { speelt: [] } });
        return route.fulfill({
          json: {
            aan: true,
            bewoner: false,
            herinneringen: [{ id: 'h1', tekst: 'Plantjes water geven', ms: nuMs + 3_600_000, voor: null, naam: null, status: 'wacht', gemaakt: nuMs, eigen: false }],
            gepland: [],
            lijsten: [{ soort: 'boodschappen', id: 'todo.shopping_list', naam: 'Boodschappenlijst', items: [{ uid: '1', tekst: 'Melk', klaar: false }] }],
            afspraken: [{ startMs: vandaag, heleDag: true, tekst: 'GFT', bron: 'afval', agenda: 'calendar.afval', afval: 'gft' }],
            speelt: [],
            nu,
            agendas: { 'calendar.afval': 'Afvalbeheer' },
          },
        });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.clock.setFixedTime(new Date(nuMs));
      try {
        // De kaart op Thuis: de batterij en het filter in één regel bovenaan, dan het afval.
        await p.goto(`${baseUrl}/thuis.html`);
        const kaart = p.locator(`${vak} [data-tedoen]`).first();
        await kaart.locator('.td-rij').first().waitFor({ timeout: 10_000 });
        expect(await kaart.locator('.td-rij').first().textContent(), naam).toContain('1 batterij bijna leeg en 1 filter schoonmaken');
        expect(await kaart.locator('.td-rij').nth(1).textContent(), naam).toContain('Vandaag GFT');
        // De pagina: het blok bovenaan, met elke regel apart; de batterij naar de lijst van batterijen.
        await p.goto(`${baseUrl}/tedoen.html`);
        const blok = p.locator(`${vak} [data-td-nu]`);
        await blok.waitFor({ timeout: 10_000 });
        expect(await blok.locator('h2').textContent(), naam).toBe('Zelf doen');
        expect(await blok.locator('.td-rij').allTextContents(), naam).toEqual(['Batterij bijna leeg: Rookmelder zolderZolder6%', 'Filter schoonmaken: Airco woonkamerWoonkamer4%', 'Vandaag GFTkomt vandaag']);
        expect(await blok.locator('a.td-rij').first().getAttribute('href'), naam).toBe('thuis.html#batterijen');
        // Bovenaan: voor de herinneringen.
        const [b, h] = [await blok.boundingBox(), await p.locator(`${vak} .tdp-drie`).boundingBox()];
        expect(b!.y + b!.height, naam).toBeLessThanOrEqual(h!.y + 1);
        if (!tel) expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return !m || m.scrollHeight <= m.clientHeight + 1; })()`), naam).toBe(true);
        expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-nu-doen-${naam}.png`) });
        // Alles in orde: geen blok.
        nu = [];
        await p.evaluate('window.tedoen.laad()');
        await expect.poll(() => p.locator(`${vak} [data-td-nu]`).count(), { message: naam }).toBe(0);
        expect(fouten, naam).toEqual([]);
      } finally {
        nu = [
          { soort: 'batterij', id: 'a', naam: 'Rookmelder zolder', pct: 6, kamer: 'Zolder', kamerId: 'zolder' },
          { soort: 'filter', id: 'b', naam: 'Airco woonkamer', pct: 4, kamer: 'Woonkamer', kamerId: 'woonkamer' },
          { soort: 'afval', naam: 'GFT', afval: 'gft', dag: 0 },
        ];
        await context.close();
      }
    }
  }, 60_000);

  /*
   * Helemaal in huis (besluit 203): per add-on of hij erin staat, en de
   * spraakassistent maken met één tik. De add-on is nagebootst met een route.
   */
  /*
   * Te doen (besluit 216, schetsen Wand-Te-doen en Tel-Te-doen): de kaart op
   * Thuis, het blad na een tik, en het moment als een herinnering speelt. De
   * dienst is nagebootst met een route.
   */
  it('toont Te doen: de kaart op Thuis, de eigen tab, en het moment op de wand (besluit 216 en 217)', async () => {
    // De browser in UTC, net als de dagen hieronder: na middernacht in Amsterdam was "morgen" anders vandaag.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'nl-NL', timezoneId: 'UTC' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    p.on('dialog', (d) => {
      fouten.push(`melding: ${d.message()}`);
      void d.dismiss();
    });
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    // Een vaste klok, midden op de dag: herinneringen en wat het huis later doet, vallen dan vandaag.
    const nu = Date.UTC(2026, 10, 5, 12, 0);
    await p.clock.setFixedTime(new Date(nu));
    const dag = (n: number) => {
      const d = new Date(nu);
      d.setUTCHours(0, 0, 0, 0);
      return d.getTime() + n * 86_400_000;
    };
    const herinnering = { id: 'h1', tekst: 'Container buiten zetten', ms: nu + 20 * 60_000, voor: null, naam: null, status: 'wacht', gemaakt: nu, eigen: false };
    let speelt: unknown[] = [];
    let leeg = false;
    const gestuurd: unknown[] = [];
    await context.route(`${baseUrl}/api/te-doen**`, async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON());
        return route.fulfill({ json: { ok: true } });
      }
      if (route.request().url().includes('alleen=nu')) return route.fulfill({ json: { speelt } });
      if (leeg) return route.fulfill({ json: { aan: true, herinneringen: [], lijsten: [], afspraken: [], speelt: [] } });
      return route.fulfill({
        json: {
          aan: true,
          bewoner: false,
          herinneringen: [herinnering],
          // Wat het huis later doet (besluit 218).
          gepland: [{ id: 'g1', tekst: 'Doe de screens dicht', ms: nu + 3 * 3_600_000, voor: null, naam: null, status: 'wacht', gemaakt: nu, opdracht: { stappen: [], zon: 'onder' } }],
          lijsten: [
            { soort: 'boodschappen', id: 'todo.shopping_list', naam: 'Boodschappenlijst', items: [{ uid: '1', tekst: 'Melk', klaar: false }, { uid: '2', tekst: 'Brood', klaar: false }, { uid: '3', tekst: 'Eieren', klaar: false }, { uid: '4', tekst: 'Koffiebonen', klaar: false }, { uid: '5', tekst: 'Bananen', klaar: true }] },
            { soort: 'todo', id: 'todo.to_do', naam: 'To-do', items: [{ uid: '6', tekst: 'Dakgoot', klaar: false }] },
          ],
          afspraken: [
            { startMs: dag(1), heleDag: true, tekst: 'GFT', bron: 'afval', agenda: 'calendar.afval', afval: 'gft' },
            { startMs: dag(3) + 16.75 * 3_600_000, heleDag: false, tekst: 'Zwemles', bron: 'gezin', agenda: 'calendar.gezin' },
            { startMs: dag(8), heleDag: true, tekst: 'PMD', bron: 'afval', agenda: 'calendar.afval', afval: 'pmd' },
          ],
          speelt,
          agendas: { 'calendar.afval': 'Afvalbeheer', 'calendar.gezin': 'Gezin' },
        },
      });
    });
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      const kaart = p.locator('#wand [data-tedoen]');
      await kaart.waitFor({ state: 'visible', timeout: 10_000 });
      expect(await kaart.locator('.td-rij').count()).toBe(3);
      expect(await kaart.textContent()).toContain('Morgen GFT');
      expect(await kaart.textContent()).toContain('melk, brood, eieren en nog 1');
      await shot('tedoen-kaart');
      // De kaart opent de tab (besluit 217): herinneringen, de agenda van twee weken, en beide lijsten.
      await kaart.click();
      await p.waitForURL(/tedoen\.html$/);
      const tab = p.locator('#wand [data-td-pagina]');
      await tab.locator('.td-item').first().waitFor({ timeout: 10_000 });
      expect(await p.locator('#balk [data-tab="tedoen"][aria-current="page"]').count()).toBe(1);
      expect(await tab.locator('.td-her').count()).toBe(1);
      // Vandaag, morgen (GFT), de zwemles en de PMD over acht dagen.
      expect(await tab.locator('.tdp-dag').count()).toBe(4);
      // De agenda's ingeklapt tot één regel (besluit 245), en open met hun kleur.
      expect(await tab.locator('.tdp-bronnen').count()).toBe(0);
      await tab.locator('[data-td-agendas]').click();
      expect(await tab.locator('.tdp-bronnen').textContent()).toContain('Gezin');
      expect(await tab.locator('.tdp-dag', { hasText: 'PMD' }).count()).toBe(1);
      // Drie kolommen (besluit 245): de lijsten als tabbladen onder de herinneringen.
      expect(await tab.locator('.tdp-drie > section').count()).toBe(3);
      expect(await tab.locator('.tdp-lijst').count()).toBe(1);
      expect(await tab.locator('.tdp-tabs [data-td-lijsttab]').count()).toBe(2);
      // Een scherm aan de wand heeft geen eigen agenda's (besluit 218): geen knop ernaartoe.
      expect(await tab.locator('a[href="jij.html#agenda"]').count()).toBe(0);
      // Vast en gepland als eigen kolom (besluit 244): de boog, de taak met zijn tijd, en alles naar de eigen pagina.
      expect(await tab.locator('.td-vast .td-taak').count()).toBe(1);
      expect(await tab.locator('.td-vast .td-taak').textContent()).toMatch(/^\d\d:\d\dDoe de screens dicht/);
      expect(await tab.locator('.td-vast .td-boog svg').count()).toBe(1);
      expect(await tab.locator('.td-gepland').getAttribute('href')).toBe('gepland.html');
      // + Nieuw: een herinnering of een taak, of zeg het.
      await tab.locator('[data-td-keuzeknop]').click();
      expect(await tab.locator('.td-keuze [data-td-keuze]').count()).toBe(2);
      expect(await tab.locator('.td-keuze [data-td-zeg] input').count()).toBe(1);
      await shot('tedoen-nieuw');
      await tab.locator('[data-td-keuze="herinnering"]').click();
      expect(await tab.locator('.td-keuze').count()).toBe(0);
      expect(await p.evaluate<boolean>("document.activeElement?.closest('form')?.hasAttribute('data-td-nieuw') === true")).toBe(true);
      await p.waitForTimeout(500);
      await shot('tedoen-tab');
      // Afvinken op uid: een naam kan vaker op de lijst staan.
      await tab.locator('.td-item', { hasText: 'Melk' }).click();
      await expect.poll(() => gestuurd.length).toBe(1);
      expect(gestuurd[0]).toEqual({ actie: 'klaar', lijst: 'boodschappen', item: 'Melk', uid: '1' });
      await tab.locator('[data-td-lijsttab="todo"]').click();
      await tab.locator('[data-td-erbij][data-td-lijst="todo"] input').fill('Kaas');
      await tab.locator('[data-td-erbij][data-td-lijst="todo"] input').press('Enter');
      await expect.poll(() => gestuurd.length).toBe(2);
      expect(gestuurd[1]).toEqual({ actie: 'toevoegen', lijst: 'todo', item: 'Kaas' });
      // Een geplande opdracht weghalen gaat via Aanpassen op Vast en gepland (besluit 234).
      // De afgevinkte weghalen: eerst vraagt de knop het, de tweede tik doet het.
      await tab.locator('[data-td-lijsttab="boodschappen"]').click();
      await tab.locator('[data-td-opruim="boodschappen"]').click();
      await expect.poll(() => tab.locator('[data-td-opruim="boodschappen"]').textContent()).toBe('Zeker? 1 weg');
      expect(gestuurd).toHaveLength(2);
      await tab.locator('[data-td-opruim="boodschappen"]').click();
      await expect.poll(() => gestuurd.length).toBe(3);
      expect(gestuurd[2]).toEqual({ actie: 'opruimen', lijst: 'boodschappen' });
      await p.goto(`${baseUrl}/thuis.html`);
      await kaart.waitFor({ state: 'visible', timeout: 10_000 });
      // Het moment: de herinnering speelt, de wand toont hem met Gedaan.
      speelt = [{ ...herinnering, status: 'nu', ms: nu }];
      await p.evaluate('window.tedoen.kijk()');
      const moment = p.locator('.td-moment');
      await moment.waitFor({ timeout: 10_000 });
      expect(await moment.locator('h2').textContent()).toBe('Container buiten zetten');
      await shot('tedoen-moment');
      await moment.locator('[data-td-gedaan]').click();
      await expect.poll(() => gestuurd.at(-1)).toEqual({ actie: 'gedaan', id: 'h1' });
      await expect.poll(() => p.locator('.td-moment').count()).toBe(0);
      // Niets te doen: de kaart blijft staan, zodat je bij je lijsten kunt (30 oktober 2026).
      leeg = true;
      await p.evaluate('window.tedoen.laad()');
      await expect.poll(() => kaart.locator('.td-rij').count()).toBe(1);
      expect(await kaart.isVisible()).toBe(true);
      expect(await kaart.textContent()).toContain('Niets te doen');
      // Instellingen › Extra's › Te doen (besluit 217, sinds 407 bij Extra's): keuzelijsten; het oude adres bij de assistent gaat er vanzelf heen.
      await context.route(`${baseUrl}/api/functies`, async (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        const echt = (await (await route.fetch()).json()) as { gevonden: Record<string, unknown> };
        echt.gevonden['lijsten'] = [{ id: 'todo.shopping_list', naam: 'Boodschappenlijst' }, { id: 'todo.to_do', naam: 'To-do' }];
        echt.gevonden['agendas'] = ['Afvalbeheer Dar', 'Agenda', 'F1 - Race Season calendar', 'Feestdagen in nederland', 'Formula 1', 'Gezin', 'Parro agenda', 'Ric060589@gmail.com', 'Verjaardagen', 'Werkplek'].map((naam, i) => ({ id: `calendar.a${i}`, naam }));
        await route.fulfill({ json: echt });
      });
      await p.goto(`${baseUrl}/functies.html?groep=assistent#tedoen`);
      await p.waitForURL(/functies\.html#tedoen$/);
      await p.locator('#wand [data-tedoen-keus]').first().waitFor({ timeout: 10_000 });
      expect(await p.locator('#wand h1').first().textContent()).toBe('Extra’s');
      expect(await p.locator('#wand [data-delen] .deel', { hasText: 'Te doen' }).count()).toBe(1);
      expect(await p.locator('#wand [data-delen] .deel', { hasText: 'Stem en luisteren' }).count()).toBe(0);
      expect(await p.locator('#wand [data-tedoen-keus]').count()).toBe(4);
      expect(await p.locator('#wand [data-vorm] a[href="jij.html#agenda"]').count()).toBe(1);
      await shot('tedoen-functies');
      // De telefoon: zes tabs, alleen iconen, de gekozen tab met zijn naam.
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(`${baseUrl}/tedoen.html`);
      await p.locator('#tel .tabs a').first().waitFor({ timeout: 10_000 });
      expect(await p.locator('#tel .tabs a').count()).toBe(6);
      // Elke tab met zijn naam onder het icoon (besluit 398).
      expect(await p.locator('#tel .tabs a span:visible').count()).toBe(6);
      expect(await p.locator('#tel .tabs a[aria-current="page"]').textContent()).toBe('Te doen');
      expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
      await shot('tedoen-tel');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  /*
   * Een apparaat met een eigen meter staat in het stroombeeld met zijn naam,
   * ook als het in deze periode weinig gebruikte (8 november 2026): eerst viel
   * alles onder de 2% onder Overig, en stonden de airco's alleen bij Jaar.
   */
  volgendDeel();

  it('noemt in het stroombeeld elk apparaat met een meter, ook een klein', async () => {
    // Zelf de meters zetten: welke test ze eerder bewaart, hangt af van hoe de vier delen vallen.
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname.endsWith('/api/opbrengst'), async (route) => {
      try {
        const r = await route.fetch();
        const j = (await r.json()) as { apparaten: Record<string, unknown>[]; stromen: Record<string, unknown>[] };
        // Twee kleine: eerst gingen die samen onder Overig (één klein bleef staan).
        j.apparaten = [...j.apparaten, { id: 'sensor.stekker', naam: 'Stekker tuinhuis', kwh: 0.1, zonKwh: 0, netKwh: 0.1, kosten: 0.03 }, { id: 'sensor.bureau', naam: 'Stekker bureau', kwh: 0.1, zonKwh: 0, netKwh: 0.1, kosten: 0.03 }];
        j.stromen = [...j.stromen, { van: 'net', naar: 'sensor.stekker', kwh: 0.1 }, { van: 'net', naar: 'sensor.bureau', kwh: 0.1 }];
        // Bij Jaar een bedrag van duizenden euro's, zoals in een echt huis.
        const k = (j as unknown as { kosten?: { totaal?: number | null } }).kosten;
        if (new URL(route.request().url()).searchParams.get('soort') === 'jaar' && k?.totaal != null) k.totaal = 1734.56;
        await route.fulfill({ response: r, json: j });
      } catch {
        // De pagina is al dicht.
      }
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    const schema = p.locator('#wand [data-sankey]');
    await schema.locator('svg text', { hasText: 'Stekker tuinhuis' }).waitFor({ timeout: 10_000 });
    await schema.locator('svg text', { hasText: 'Stekker bureau' }).waitFor();
    expect(await schema.textContent()).not.toContain('Overig');
    // Bij Jaar hele euro's (8 november 2026): met centen paste een bedrag van duizenden euro's niet.
    await p.locator('#wand [data-soort="jaar"]').click();
    await schema.locator('svg text', { hasText: 'Stekker bureau' }).waitFor({ timeout: 10_000 });
    await expect.poll(() => p.locator('#wand').textContent(), { timeout: 5_000 }).not.toMatch(/€ [\d.]+,\d\d/);
    const teBreed = await p.locator('#wand .cijfer .getal').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    expect(teBreed).toEqual([]);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-jaar.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('toont het sluipverbruik onder Opbrengst (besluit 192)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // De ingang op Opbrengst, met vannacht erop; de rest van Opbrengst blijft hetzelfde.
    await p.goto(`${baseUrl}/opbrengst.html`);
    const ingang = p.locator('#wand .sluipingang');
    await ingang.waitFor({ timeout: 10_000 });
    expect(await ingang.textContent()).toMatch(/Sluipverbruik[\s\S]*W/);
    await ingang.click();
    await p.waitForURL(/sluipverbruik\.html$/);
    const wand = p.locator('#wand');
    await wand.locator('h1', { hasText: 'gebruikt je huis' }).waitFor({ timeout: 10_000 });
    // Dertig nachten als staafjes, en de hoge in oranje; hoeveel hangt af van hoe laat het is (de nacht van vandaag telt pas na 05:00).
    const sluip = (await (await fetch(`${baseUrl}/api/sluipverbruik`)).json()) as { nachten: { hoog: boolean }[] };
    expect(await wand.locator('[data-midden] svg rect:not(.raak)').count()).toBe(30);
    expect(await wand.locator('[data-midden] svg rect[fill="#ff7a4d"]').count()).toBe(sluip.nachten.slice(-30).filter((n) => n.hoog).length);
    expect(sluip.nachten.slice(-30).filter((n) => n.hoog).length).toBeGreaterThanOrEqual(4);
    // Een staaf aantikken (29 oktober 2026): onderaan die nacht, met hoeveel boven of onder je gewone nacht; nog eens tikken haalt het weg.
    const staaf = wand.locator('[data-midden] [data-staaf]').last();
    await staaf.click();
    await wand.locator('.onderregel .staafinfo', { hasText: /W.*je gewone nacht/ }).waitFor({ timeout: 5000 });
    expect(await wand.locator('[data-midden] [data-staaf][aria-pressed="true"]').count()).toBe(1);
    await wand.locator('[data-midden] [data-staaf]').last().click();
    await wand.locator('.onderregel .staafinfo').waitFor({ state: 'detached', timeout: 5000 });
    await wand.locator('.opgevallen', { hasText: 'Opgevallen' }).waitFor();
    /*
     * Wat de bewoner zegt, per nacht (besluit 335, 23 november 2026). De kaart gaat over de laatste nacht: eerst weet
     * hij het niet, dan typt hij wat het was. De nacht ervoor heeft hetzelfde extra (120 W): die vraagt "Weer de pc?",
     * en Ja zet het erbij. Een staaf met een reden krijgt een stip.
     */
    const kaart = wand.locator('.opgevallen');
    await kaart.locator('.nachtkop', { hasText: 'De nacht van' }).waitFor();
    await kaart.locator('[data-weet-niet]').click();
    await kaart.locator('.reden', { hasText: 'Je weet niet wat het was' }).waitFor({ timeout: 5000 });
    await kaart.locator('[data-zeg]').click();
    await kaart.locator('[data-zeg-tekst]').fill('de pc');
    await kaart.locator('[data-zeg-tekst]').press('Enter');
    await kaart.locator('.reden', { hasText: 'Jij zei: de pc.' }).waitFor({ timeout: 5000 });
    await wand.locator('[data-midden] [data-staaf]').nth(-2).click();
    await kaart.locator('.reden', { hasText: 'Weer de pc?' }).waitFor({ timeout: 5000 });
    await kaart.locator('[data-ja]').click();
    await kaart.locator('.reden', { hasText: 'Jij zei: de pc.' }).waitFor({ timeout: 5000 });
    expect(await wand.locator('[data-midden] svg circle[fill="#eef3f7"]').count()).toBe(2);
    await kaart.locator('.telling', { hasText: 'de pc op 2 nachten' }).waitFor();
    const na = (await (await fetch(`${baseUrl}/api/sluipverbruik`)).json()) as { nachten: { dag: string; reden?: { tekst: string | null } }[]; antwoorden: string[] };
    expect(na.antwoorden).toEqual(['de pc']);
    const benoemd = na.nachten.filter((n) => n.reden);
    expect(benoemd.map((n) => n.reden!.tekst)).toEqual(['de pc', 'de pc']);
    // Weer weg, zodat de andere tests de nachten zonder reden zien.
    for (const n of benoemd) await p.evaluate(async (dag) => void (await fetch('api/sluipverbruik', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dag, wis: true }) })), n.dag);
    // Per maand.
    await wand.locator('[data-blik="maanden"]').click();
    await wand.locator('h2', { hasText: 'Per maand' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Op de telefoon: onder elkaar, binnen het scherm.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload();
    await p.locator('#tel h1', { hasText: 'gebruikt je huis' }).waitFor({ timeout: 10_000 });
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    // Een nacht boven de 1.000 W (28 oktober 2026): het hele getal op de as, ook de eerste cijfer.
    await context.route(`${baseUrl}/api/sluipverbruik`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { nachten: { w: number; hoog: boolean }[] };
      j.nachten[j.nachten.length - 1]!.w = 1250;
      j.nachten[j.nachten.length - 1]!.hoog = true;
      await route.fulfill({ response: r, json: j });
    });
    await p.reload();
    const as = p.locator('#tel svg text[text-anchor="end"]', { hasText: '1.200' });
    await as.first().waitFor({ timeout: 10_000 });
    expect(await as.first().evaluate((x) => (x as unknown as { getBBox(): { x: number } }).getBBox().x)).toBeGreaterThanOrEqual(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-sluip-tel.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Besluit 421: een nacht waarin de auto laadde. De dienst telde het laadvermogen af; de staaf toont dat deel grijs,
   * de nacht vraagt niets, en de zin zegt wat de auto nam en wat er zonder overbleef.
   */
  it('laat bij Sluipverbruik zien dat de auto laadde, zonder vraag (besluit 421)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/sluipverbruik`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { gewoonW: number; nachten: { dag: string; w: number; hoog: boolean; restW?: number; gemeten?: unknown[] }[]; vannacht: unknown; hoog: boolean; reeks: unknown; scheelt: unknown; bovenW: number };
      const n = j.nachten[j.nachten.length - 1]!;
      const auto = { dag: n.dag, w: j.gewoonW + 2850, hoog: false, restW: j.gewoonW, gemeten: [{ naam: 'Tesla', soort: 'auto', w: 2850 }] };
      j.nachten[j.nachten.length - 1] = auto;
      await route.fulfill({ response: r, json: { ...j, vannacht: { dag: auto.dag, w: auto.w, restW: auto.restW, gemeten: auto.gemeten }, hoog: false, reeks: null, scheelt: null, bovenW: 0 } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/sluipverbruik.html`);
      const wand = p.locator('#wand');
      await wand.locator('[data-gemeten]').first().waitFor({ timeout: 10_000 });
      expect(await wand.locator('[data-gemeten]').count()).toBe(1);
      expect(await wand.locator('[data-links]').textContent()).toContain('Tesla laadde met 2850 W, zonder de auto');
      expect(await wand.locator('.legenda').textContent()).toContain('de auto laadde');
      // Tik op die staaf: de auto staat erbij, en er komt geen vraag wat er draaide.
      await wand.locator('rect.raak').last().click();
      const deel = wand.locator('.nachtdeel');
      await deel.waitFor({ timeout: 10_000 });
      expect(await deel.textContent()).toMatch(/Tesla laadde met 2850 W[\s\S]*Zonder de auto \d+ W, een gewone nacht/);
      expect(await deel.locator('[data-weet-niet]').count()).toBe(0);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-sluip-auto.png') });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * Het veld voor een reden (30 november 2026): de cursor gaat er 30 ms na het
   * openen in. Op een druk toestel kan dat pas na het bewaren zijn. De pagina
   * dacht dan dat er nog getypt werd en bleef op het veld staan. Dat moment
   * wordt hier precies nagebootst: de cursor komt terug zodra het veld verlaten is.
   */
  it('sluit bij Sluipverbruik het veld na Enter en Escape, ook als de cursor er nog in staat (30 november 2026)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(`
      localStorage.setItem('sc-rondleiding-gezien', '2');
      const echt = window.setTimeout;
      let cursor = null;
      window.setTimeout = (f, ms, ...rest) => (ms === 30 ? ((cursor = f), 0) : echt(f, ms, ...rest));
      const weg = HTMLElement.prototype.blur;
      HTMLElement.prototype.blur = function () {
        weg.call(this);
        const f = cursor;
        cursor = null;
        if (f) f();
      };
    `);
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const wis = async () => {
      const nu = (await (await fetch(`${baseUrl}/api/sluipverbruik`)).json()) as { nachten: { dag: string; reden?: unknown }[] };
      for (const n of nu.nachten.filter((x) => x.reden)) await p.evaluate(async (dag) => void (await fetch('api/sluipverbruik', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dag, wis: true }) })), n.dag);
    };
    try {
      await p.goto(`${baseUrl}/sluipverbruik.html`);
      const kaart = p.locator('#wand .opgevallen');
      const veld = kaart.locator('[data-zeg-tekst]');
      // Escape met de cursor in het veld sluit het, zonder iets te bewaren.
      await kaart.locator('[data-zeg]').click({ timeout: 10_000 });
      await veld.click({ timeout: 5_000 });
      await p.keyboard.press('Escape');
      await veld.waitFor({ state: 'detached', timeout: 5_000 });
      // Enter bewaart en toont het antwoord, ook als de cursor daarna terugkomt.
      await kaart.locator('[data-zeg]').click({ timeout: 5_000 });
      await veld.fill('de pc');
      await veld.press('Enter');
      await kaart.locator('.reden', { hasText: 'Jij zei: de pc.' }).waitFor({ timeout: 5_000 });
      expect(await veld.count()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      await wis().catch(() => {});
      await context.close();
    }
  }, 40_000);

  it('laat Zonnepanelen op de telefoon de tekening vrij: het dak uit Je huis eronder, het vraagteken rechts (5 november 2026)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-rond-daken-gezien', '1');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/energie.html#panelen`);
    const tel = p.locator('#tel');
    const boven = tel.locator('svg.dk-boven');
    await boven.waitFor({ timeout: 10_000 });
    // Het vraagteken rechts in de kop.
    const kop = await tel.locator('.pan-kop').boundingBox();
    const vraag = await tel.locator('[data-dak-uitleg]').boundingBox();
    expect(kop!.x + kop!.width - (vraag!.x + vraag!.width)).toBeLessThan(4);
    // Het dak uit Je huis: de regel onder de tekening, niet erover.
    const balk = tel.locator('.dk-bron');
    await balk.waitFor({ timeout: 5_000 });
    const b = await boven.boundingBox();
    expect((await balk.boundingBox())!.y).toBeGreaterThanOrEqual(b!.y + b!.height - 1);
    expect(b!.height).toBeGreaterThan(200);
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-daken-tel.png'), fullPage: true });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('toont bij Opbrengst Nu: het huis van dit moment, live (5 november 2026)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // De stromen van nu vast: 2,4 kW zon, 0,8 kW terug, het huis 1,6 kW; daarna 3,0 kW zon.
    let zonKw = 2.4;
    await context.route(`${baseUrl}/api/state`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: { stromen?: unknown } };
      if (j.bewoner) j.bewoner.stromen = { zonKw, netKw: 1.6 - zonKw, verbruikKw: 1.6, aircoKw: 0, huisKw: 1.6, geplandKw: 0 };
      await route.fulfill({ response: r, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    const wand = p.locator('#wand');
    await wand.locator('[data-soort="nu"]').click();
    await wand.locator('.livelabel').waitFor({ timeout: 10_000 });
    await wand.locator('h1', { hasText: 'Nu 2,4 kW van je eigen dak' }).waitFor({ timeout: 10_000 });
    // Het stroombeeld van nu: terug naar het net, en Nu aan rechts.
    await wand.locator('[data-sankey] svg text', { hasText: 'Naar het net' }).waitFor();
    expect(await wand.locator('[data-sankey]').textContent()).toContain('0,80 kW');
    await wand.locator('[data-apparaten] h2', { hasText: 'Nu aan' }).waitFor();
    expect(await wand.locator('[data-perdag]').isHidden()).toBe(true);
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-opbrengst-nu.png') });
    // Live: binnen een paar tellen het nieuwe getal, zonder iets te doen.
    zonKw = 3;
    await wand.locator('h1', { hasText: 'Nu 3,0 kW van je eigen dak' }).waitFor({ timeout: 10_000 });
    // Terug naar een maand: dan weer de periode, en geen live meer.
    await wand.locator('[data-soort="maand"]').click();
    await wand.locator('.livelabel').waitFor({ state: 'detached', timeout: 10_000 });
    expect(await wand.locator('[data-perdag]').isHidden()).toBe(false);
    // Op de telefoon: dezelfde delen onder elkaar, binnen de breedte.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload();
    await p.locator('#tel [data-soort="nu"]').click();
    await p.locator('#tel .livelabel').waitFor({ timeout: 10_000 });
    await p.locator('#tel [data-telinhoud] h2', { hasText: 'Waar je stroom nu heen gaat' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-opbrengst-nu-tel.png'), fullPage: true });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Wat er nu aan staat, in Opbrengst › Nu en het blad Stroom nu (idee 135):
   * een airco met een meter, en een stekker met een meter, ook als die in de
   * kamers verborgen is. De velden komen uit het type van de dienst, niet uit
   * een eigen vorm: anders slaagt deze test met een veld dat niet bestaat.
   */
  it('telt bij Nu een airco en een verborgen stekker mee, elk één keer', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/state`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: { stromen?: unknown } };
      if (j.bewoner) j.bewoner.stromen = { zonKw: 0, netKw: 4, verbruikKw: 4, aircoKw: 0, huisKw: 4, geplandKw: 0 };
      await route.fulfill({ response: r, json: j });
    });
    let aircoNaam = '';
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as HouseReport;
      let eerste = true;
      const etages = j.etages.map((e) => ({
        ...e,
        ruimtes: e.ruimtes.map((ruimte) => ({
          ...ruimte,
          apparaten: ruimte.apparaten.map((d) => {
            if (!eerste || !d.klimaat?.kanKoelen) return d;
            eerste = false;
            aircoNaam = d.naam;
            return { ...d, klimaat: { ...d.klimaat, vermogenW: 640 } };
          }),
        })),
      }));
      await route.fulfill({ response: r, json: { ...j, etages } satisfies HouseReport });
    });
    const stekker = (id: string, naam: string, aan: boolean, vermogenW: number | null, extra: object = {}) => ({ id, naam, aan, vermogenW, mag: false, toegelaten: false, actief: null, ...extra });
    await context.route(`${baseUrl}/api/stekker`, (route) =>
      route.fulfill({
        json: {
          aan: false,
          stekkers: [
            stekker('stekker-terras', 'Terrasverwarmer', true, 1768),
            stekker('stekker-haard', 'Elektrische haard', false, 0),
            stekker('stekker-airco', 'Meter van de airco', true, 640, { elders: true }),
          ],
        },
      }),
    );
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    const wand = p.locator('#wand');
    await wand.locator('[data-soort="nu"]').click();
    const lijst = wand.locator('[data-apparaten]');
    await lijst.locator('.rij', { hasText: 'Terrasverwarmer' }).waitFor({ timeout: 10_000 });
    expect(await lijst.locator('.rij', { hasText: 'Terrasverwarmer' }).textContent()).toContain('1,8 kW');
    expect(await lijst.locator('.rij', { hasText: aircoNaam }).textContent()).toContain('0,64 kW');
    expect(await lijst.locator('.rij').count()).toBe(2);
    expect(await wand.locator('[data-sankey]').textContent()).toContain('Terrasverwarmer');
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-opbrengst-nu-stekker.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De thuisaccu in Opbrengst (besluit 272): wat hij laadde en leverde onder de
   * panelen, en in het stroombeeld uit en naar de accu. De som zelf staat in
   * yield.test.ts; hier hoe de pagina hem toont.
   */
  it('toont bij Opbrengst wat de thuisaccu laadde en leverde', async () => {
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname === '/api/opbrengst', async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { stromen?: { van: string; naar: string; kwh: number }[]; accu?: unknown };
      if (j.stromen) {
        j.accu = { geladenKwh: 31, geleverdKwh: 27.5, uitZonKwh: 29, uitNetKwh: 2, bron: 'dashboard' };
        j.stromen = [...j.stromen, { van: 'accu', naar: 'rest', kwh: 27.5 }, { van: 'zon', naar: 'naarAccu', kwh: 29 }, { van: 'net', naar: 'naarAccu', kwh: 2 }];
      }
      await route.fulfill({ response: r, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    const wand = p.locator('#wand');
    await wand.locator('.accuregel').waitFor({ timeout: 10_000 });
    expect(await wand.locator('.accuregel').textContent()).toBe('De accu laadde 31,0 kWh (29,0 kWh uit zon) en leverde 27,5 kWh.');
    await wand.locator('[data-sankey] svg text', { hasText: 'Uit de accu' }).waitFor();
    await wand.locator('[data-sankey] svg text', { hasText: 'Naar de accu' }).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-opbrengst-accu.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('toont zonder verbinding de laatste stand, grijs', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    await p.goto(`${baseUrl}/thuis.html`);
    await p.locator('#wand svg.sc-huis').first().waitFor();
    // Echt geen verbinding meer: anders haalt een vraag die nog onderweg was de balk weer weg.
    await context.route((url) => url.pathname.startsWith('/api/'), (route) => route.abort());
    // Zetten en kijken in één keer: de live-stroom van vóór het afsluiten kan
    // nog een bericht brengen dat de pagina weer online maakt (17 oktober 2026).
    await expect.poll(() => p.evaluate<string>(`(() => {
      app.offline(Date.now());
      const balk = document.querySelector('.geenverbinding');
      if (!balk || !balk.textContent.includes('De regeling loopt door') || !balk.getClientRects().length) return 'geen balk';
      return getComputedStyle(document.querySelector('#wand main')).pointerEvents;
    })()`), { timeout: 20_000 }).toBe('none');
    await p.evaluate('app.online()');
    expect(await p.locator('.geenverbinding').count()).toBe(0);
    await context.close();
  }, 40_000);

  /*
   * Thuis in ontwerp 2 (besluit 104): het huis uit de tekenmotor van de schets,
   * met de gegevens van de dienst. De wand past altijd op het scherm, zonder
   * scrollen; de telefoon heeft dezelfde inhoud onder elkaar.
   */
  for (const [stand, viewport] of [
    ['wand', { width: 1340, height: 800 }],
    ['telefoon', { width: 390, height: 844 }],
  ] as const) {
    it(`toont Thuis van ontwerp 2 op de ${stand}`, async () => {
      const context = await browser.newContext({ viewport, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      // De rondleiding is al gezien; die heeft hieronder een eigen test.
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/thuis.html`);
      const zichtbaar = stand === 'wand' ? '#wand' : '#tel';
      await p.locator(`${zichtbaar} [data-kop]`).filter({ hasNotText: 'Even laden' }).waitFor();
      // Het huis is getekend, met de kamers uit de indeling.
      await p.locator(`${zichtbaar} svg.sc-huis`).waitFor();
      const stateNu = (await (await fetch(`${baseUrl}/api/state`)).json()) as { bewoner: { kop: { titel: string } } };
      expect(await p.locator(`${zichtbaar} [data-kop]`).textContent()).toBe(stateNu.bewoner.kop.titel);
      if (stand === 'wand') {
        expect(await p.locator('#wand .sc-kamer').count()).toBeGreaterThan(0);
        // Ook buiten is aan te tikken: de oprit en de tuin openen hun kamer.
        const tikbaar = await p.locator('#wand .sc-tik').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
        expect(tikbaar).toEqual(expect.arrayContaining(['Oprit', 'Tuin']));
        // Nooit scrollen aan de muur, en de hele wand binnen het scherm.
        expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight && document.scrollingElement.scrollWidth <= innerWidth')).toBe(true);
        const vak = await p.locator('#wand').boundingBox();
        expect(vak && vak.x >= -1 && vak.y >= -1 && vak.x + vak.width <= viewport.width + 1 && vak.y + vak.height <= viewport.height + 1).toBe(true);
      } else {
        expect(await p.evaluate('document.scrollingElement.scrollWidth <= innerWidth')).toBe(true);
      }
      // Het weer (besluit 105): de knop met de temperatuur opent de komende dagen.
      const knop = p.locator(`${zichtbaar} [data-buiten]`);
      // Dicht tot erop getikt wordt.
      expect(await p.locator(`${zichtbaar} [data-weer]`).isVisible()).toBe(false);
      await knop.and(p.locator(':enabled')).waitFor({ timeout: 5000 });
      await knop.click();
      const blad = p.locator(`${zichtbaar} [data-weer]`);
      await blad.waitFor({ timeout: 5000 });
      expect(await blad.textContent()).toContain('Morgen');
      expect(await blad.textContent()).toContain('90% regen');
      expect(await blad.locator('.rij').count()).toBe(3);
      await p.keyboard.press('Escape');
      await blad.waitFor({ state: 'hidden', timeout: 5000 });
      // Ook dicht door ernaast te tikken, en door nog eens op de knop te tikken.
      await knop.click();
      await blad.waitFor({ timeout: 5000 });
      await p.locator(`${zichtbaar} [data-kop]`).click({ force: true });
      await blad.waitFor({ state: 'hidden', timeout: 5000 });
      await knop.click();
      await blad.waitFor({ timeout: 5000 });
      // Op de telefoon ligt het donkere vlak over de knop; een tik daar sluit het ook.
      await knop.click({ force: true });
      await blad.waitFor({ state: 'hidden', timeout: 5000 });
      expect(fouten).toEqual([]);
      await context.close();
    }, 20_000);
  }

  /*
   * Thuis op de telefoon, opnieuw (besluit 159, schets Thuis-Tel): de Assistent
   * in een vraagbalk die altijd boven de tabs staat, ook na schuiven; de knoppen
   * bovenin op één regel, met de stand naast de begroeting; de kamers in één
   * kaart; en daaronder Straks, het apparaat, Hoe voelt het en Vandaag. De
   * microfoon in de balk opent de Assistent, die dan meteen luistert.
   */
  it('zegt op Thuis vast wat SunArc doet, op de wand en de telefoon, met het blad per kamer (besluit 313)', async () => {
    for (const scherm of ['wand', 'tel'] as const) {
      const context = await browser.newContext(
        scherm === 'wand'
          ? { viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' }
          : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' },
      );
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/thuis.html`);
      await p.locator(`#${scherm} [data-kop]`).filter({ hasNotText: 'Even laden' }).waitFor();
      const doet = await p.evaluate<{ stand: string; zin: string; gelijk: number; van: number; kamers: { naam: string; zou: string }[] }>('fetch("api/state").then((r) => r.json()).then((s) => s.bewoner.doet)');
      expect(doet.stand).toBe('kijkt');

      // De strook staat er, met de zin van de dienst, en niet over de vraagbalk of buiten beeld.
      const strook = p.locator(`#${scherm} [data-doet]`);
      await strook.waitFor();
      const tekst = (await strook.textContent()) ?? '';
      expect(tekst).toContain(doet.zin);
      expect(tekst).toMatch(scherm === 'wand' ? /^SunArc kijkt mee/ : /^Kijkt mee · schakelt je klimaat nog niet/);
      // Op de wand zeggen de blokjes het; het getal staat in de titel (stap 4: het zinnetje gaat voor).
      if (scherm === 'wand') expect(await strook.locator('.dt-tel').getAttribute('title')).toContain(`${doet.gelijk} van ${doet.van} kamer`);
      const vak = (await strook.boundingBox())!;
      expect(vak.x).toBeGreaterThanOrEqual(0);
      expect(vak.x + vak.width).toBeLessThanOrEqual(scherm === 'wand' ? 1280 : 390);
      if (scherm === 'wand') {
        // Eén regel van 44 punten, boven de vraagbalk; de wand schuift niet.
        const dok = (await p.locator('#wand .dok').boundingBox())!;
        expect(Math.round(vak.height)).toBe(44);
        expect(vak.y + vak.height).toBeLessThanOrEqual(dok.y);
        expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight')).toBe(true);
      } else {
        // Tussen het huis en de stromen.
        const huis = (await p.locator('#podium-tel').boundingBox())!;
        const stromen = await p.locator('#tel [data-stromen]').boundingBox();
        expect(vak.y).toBeGreaterThanOrEqual(huis.y + huis.height - 12);
        if (stromen) expect(vak.y + vak.height).toBeLessThanOrEqual(stromen.y + 1);
      }
      expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);

      // Een tik opent het blad: per kamer een regel, zonder teller van winterdagen (besluit 312).
      if (scherm === 'tel') await strook.tap();
      else await strook.click();
      const blad = p.locator('[data-kiesblad][data-blad="doet"]');
      await blad.waitFor();
      expect(await blad.locator('h2').textContent()).toBe('Wat SunArc doet');
      expect(await blad.locator('.dt-kamer:not(.kolomkop)').count()).toBe(doet.kamers.length);
      expect(await blad.locator('.dt-kamer:not(.kolomkop) .dt-zou').first().textContent()).toBe(doet.kamers[0]!.zou);
      expect(await blad.locator('.dt-fase i.nu').textContent()).toBe('Kijkt mee');
      expect((await blad.textContent()) ?? '').not.toMatch(/winterdag/i);
      expect(await blad.locator('a.dt-naar').first().getAttribute('href')).toBe('vandaag.html');
      // Op de telefoon staat de kamernaam op een eigen regel en breekt hij niet midden in een woord (0.188.1).
      if (scherm === 'tel') {
        const namen = await blad.locator('.dt-kamer:not(.kolomkop) .dt-naam b').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
        expect(Math.max(...namen)).toBeLessThanOrEqual(24);
        // En de stand staat onder de begroeting, niet afgekapt ernaast.
        const groet = (await p.locator('#tel [data-groet]').boundingBox())!;
        const stand = (await p.locator('#tel [data-modus]').boundingBox())!;
        expect(stand.y).toBeGreaterThanOrEqual(groet.y + groet.height - 2);
        expect(await p.locator('#tel [data-modus]').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      }
      // Op de wand past het blad zonder schuiven.
      if (scherm === 'wand') expect(await blad.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-thuis-doet-${scherm}.png`) });
      await blad.locator('[data-blad-dicht]').click();
      await expect.poll(() => blad.isHidden()).toBe(true);
      expect(fouten).toEqual([]);
      await context.close();
    }
  });

  /*
   * De boiler in de tekening (besluit 315, issue 168): hoe warm hij is, waar
   * hij heen gaat en waarvan, ook als hij geen kamer heeft.
   */
  it('zet de boiler in de tekening met zijn temperatuur en zijn doel, ook zonder kamer (besluit 315)', async () => {
    const standen = {
      zon: { aan: true, warmte: { soort: 'boiler', tempC: 52, doelC: 60, minC: 45, zonC: 60, opZon: true, vermogenW: 2000 }, verwacht: ['52°', 'naar 60° op zon', '2,0 kW'] },
      warm: { aan: false, warmte: { soort: 'boiler', tempC: 60, doelC: null, minC: 45, zonC: 60, opZon: false, vermogenW: null }, verwacht: ['60°', 'warm genoeg'] },
      wacht: { aan: false, warmte: { soort: 'boiler', tempC: 48, doelC: 60, minC: 45, zonC: 60, opZon: true, vermogenW: null }, verwacht: ['48°', 'wacht op zon', 'doel 60°'] },
      zonder: { aan: false, warmte: { soort: 'boiler', tempC: null, doelC: null, minC: 45, zonC: 60, opZon: false, vermogenW: null }, verwacht: ['Boiler', 'geen temperatuur'] },
    };
    for (const scherm of ['wand', 'tel'] as const) {
      for (const [naam, s] of Object.entries(standen)) {
        const context = await browser.newContext(
          scherm === 'wand'
            ? { viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' }
            : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' },
        );
        await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
        await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        // Het huis van de test heeft geen boiler: hij komt erbij als apparaat zonder kamer.
        await p.route('**/api/huis', async (route) => {
          const r = await route.fetch();
          const huis = (await r.json()) as { zonderRuimte?: unknown[] };
          huis.zonderRuimte = [...(huis.zonderRuimte ?? []), { id: 'boiler', naam: 'Boiler', soort: 'apparaat', voorstel: null, groepen: [], voorstelKamer: null, aan: s.aan, warmte: s.warmte }];
          await route.fulfill({ response: r, json: huis });
        });
        await p.goto(`${baseUrl}/thuis.html`);
        await p.locator(`#${scherm} svg.sc-huis`).waitFor();
        const teksten = () => p.locator(`#${scherm} svg.sc-huis text`).allTextContents();
        await expect.poll(async () => (await teksten()).map((t) => t.trim()), { timeout: 10_000 }).toEqual(expect.arrayContaining(s.verwacht));
        // Het label valt binnen de tekening.
        const binnen = await p.evaluate<boolean>(`(() => {
          const svg = document.querySelector(${JSON.stringify(`#${scherm} svg.sc-huis`)});
          const vak = svg.getBoundingClientRect();
          const el = [...svg.querySelectorAll('text')].find((t) => (t.textContent || '').trim() === ${JSON.stringify(s.verwacht[1])});
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left >= vak.left - 1 && r.right <= vak.right + 1;
        })()`);
        expect(binnen, `${scherm} ${naam}`).toBe(true);
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-boiler-${scherm}-${naam}.png`) });
        expect(fouten).toEqual([]);
        await context.close();
      }
    }
  }, 90_000);

  it('toont Thuis op de telefoon met de Assistent altijd in beeld', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    // Een microfoon zonder microfoon: alleen bijhouden dat erom gevraagd is.
    await context.addInitScript({
      // Verstaan via de browser (besluit 203) telt ook: dan vraagt de browser zelf om de microfoon.
      content: "window.__micGevraagd = false; if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { window.__micGevraagd = true; return Promise.reject(new Error('geen microfoon in de test')); }; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__micGevraagd = true; setTimeout(() => this.onend && this.onend(), 0); } stop() {} abort() {} };",
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/thuis.html`);
    await p.locator('#tel [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
    await p.locator('#tel svg.sc-huis').waitFor();

    type Vak = { top: number; bottom: number; left: number; right: number };
    // Waar iets in beeld staat; null als het er niet is of verborgen.
    const vak = (sel: string) =>
      p.evaluate<Vak | null>(`(() => {
        const el = document.querySelector(${JSON.stringify(sel)});
        if (!el || (!el.offsetParent && getComputedStyle(el).position !== 'fixed')) return null;
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      })()`);

    // De vraagbalk bij openen in beeld, binnen het scherm en boven de tabs.
    const balk = (await vak('#tel .vraagbalk'))!;
    const tabs = (await vak('#tel .tabs'))!;
    expect(balk.top).toBeGreaterThan(0);
    expect(balk.bottom).toBeLessThanOrEqual(tabs.top);
    expect(balk.left).toBeGreaterThanOrEqual(0);
    expect(balk.right).toBeLessThanOrEqual(390);
    expect(await p.locator('#tel .vraagbalk .typ').getAttribute('href')).toBe('assistent.html#typ');
    expect(await p.locator('#tel .vraagbalk [data-mic]').getAttribute('href')).toBe('assistent.html#praat');

    // Bovenin één regel: de klok en de knoppen; de stand staat bij de begroeting.
    const knoppen = '#tel .kopregel > span:last-child :is(.telknop, .weerknop):visible';
    const regel = await p.locator(knoppen).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(regel.length).toBeGreaterThanOrEqual(3);
    expect(new Set(regel).size).toBe(1);
    // Grote letters op de telefoon: nog steeds één regel, binnen het scherm; de klok wordt kleiner.
    await p.addStyleTag({ content: '#tel .boven { font-size: 26px; } #tel .tijd { font-size: 64px; }' });
    await expect.poll(async () => new Set(await p.locator(knoppen).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))).size).toBe(1);
    // Wat je ziet past in de regel; de onzichtbare tikrand van 44 px (F8) mag erbuiten, dus niet scrollWidth.
    await expect.poll(() => p.locator('#tel .kopregel').evaluate((e) => Math.max(...[...e.querySelectorAll('*')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().right)) <= e.getBoundingClientRect().right + 1)).toBe(true);
    expect(await p.locator('#tel .kopregel [data-tandwiel]').evaluate((e) => e.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
    // Meld een probleem naast de bel (besluit 409).
    expect(await p.locator('#tel .kopregel .telmelden[data-meld-probleem] + [data-meldbel]').count()).toBe(1);
    expect(await p.locator('#tel .kopregel [data-modus]').count()).toBe(0);
    expect(await p.locator('#tel .groetregel [data-modus]').count()).toBe(1);

    // De kamers in één kaart, een regel per kamer met een temperatuur, elk naar zijn kamer.
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; zoneId?: string; temperatuurC?: number | null }[] }[] };
    const metTemperatuur = huis.etages.flatMap((e) => e.ruimtes).filter((r) => r.zoneId && r.temperatuurC != null);
    expect(metTemperatuur.length).toBeGreaterThan(0);
    const kamers = p.locator('#tel [data-kamers] > a');
    expect(await kamers.count()).toBe(metTemperatuur.length);
    expect(await kamers.first().getAttribute('href')).toBe(`kamer.html#${encodeURIComponent(metTemperatuur[0]!.id)}`);

    // Wat nu speelt bovenaan (besluit 226): Straks en het apparaat, dan de kamers, Hoe voelt het, Vandaag.
    const volgorde = ['[data-straks]', '[data-apparaatkaart]', '[data-kaart="kamers"]', '[data-gevoel-kaart]', 'a[href="vandaag.html"]'];
    const tops: number[] = [];
    for (const sel of volgorde) {
      const v = await vak(`#tel .inhoud > ${sel}`);
      if (v) tops.push(v.top);
    }
    expect(tops.length).toBeGreaterThanOrEqual(3);
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await p.locator('#tel [data-gevoel] [data-gevoel-tik]').first().waitFor();
    await p.locator('#tel [data-dag] svg').waitFor();

    // Helemaal naar beneden: de balk blijft staan, en Vandaag komt er helemaal boven.
    await p.evaluate('window.scrollTo(0, document.scrollingElement.scrollHeight)');
    await expect.poll(() => p.evaluate<number>('scrollY')).toBeGreaterThan(0);
    const balkOnder = (await vak('#tel .vraagbalk'))!;
    expect(Math.round(balkOnder.top)).toBe(Math.round(balk.top));
    const laatste = (await vak('#tel .inhoud > a[href="vandaag.html"]'))!;
    expect(laatste.bottom).toBeLessThanOrEqual(balkOnder.top);
    expect(await p.evaluate('document.scrollingElement.scrollWidth <= innerWidth')).toBe(true);

    // De microfoon: de Assistent vraagt meteen om de microfoon, en het adres is weer schoon.
    await p.locator('#tel .vraagbalk [data-mic]').click();
    await p.waitForURL(/assistent\.html/);
    await expect.poll(() => p.evaluate<boolean>('window.__micGevraagd')).toBe(true);
    expect(await p.evaluate<string>('location.hash')).toBe('');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Thuis naar eigen smaak (besluit 162, schetsen Thuis-Tel-Eigen en
   * Wand-Thuis-Eigen): op de telefoon een kaart schuiven aan de greep,
   * verbergen met het oog en er een bij zetten; favorieten kiezen en met één
   * tik schakelen; en de wand, waar de kolom zelf schuift, die de hoofdgebruiker aanpast.
   * Alles staat daarna bij de dienst, en komt terug na opnieuw laden.
   */
  /*
   * Favorieten met pagina's (21 oktober 2026, schets Wand-Favorieten): meer dan
   * vier, vier per pagina met stipjes; een screen schakelt met één tik, en een
   * lamp heeft de naam van zijn kamer eronder. Vasthouden opent de kamer.
   */
  it('toont favorieten op pagina’s van vier, met een screen en de kamer erbij', async () => {
    type Huis = { etages: { ruimtes: { id: string; naam: string; apparaten: { id: string; soort: string }[] }[] }[] };
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as Huis;
    const ruimtes = huisNu.etages.flatMap((e) => e.ruimtes);
    const lampen = ruimtes.flatMap((r) => r.apparaten.filter((d) => d.soort === 'licht').map((d) => ({ ...d, kamer: r })));
    expect(lampen.length).toBeGreaterThanOrEqual(4);
    const favorieten = [{ soort: 'scherm', id: 'cover.screen' }, ...lampen.slice(0, 4).map((d) => ({ soort: 'lamp', id: d.id }))];
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      const bewaard = await p.evaluate(async (f) => (await fetch('api/voorkeuren', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', favorieten: f }) })).status, favorieten);
      expect(bewaard).toBe(200);
      await p.reload();
      const kaart = p.locator('#tel [data-kaart="favorieten"]');
      await expect.poll(() => kaart.locator('.favpagina').count()).toBe(2);
      expect(await kaart.locator('[data-stipjes] i').count()).toBe(2);
      // Een lamp zegt in welke kamer hij hangt.
      const lamp = kaart.locator(`[data-tegel="${lampen[0]!.id}"]`);
      expect(await lamp.textContent()).toContain(lampen[0]!.kamer.naam);
      // Het screen: één tik, en het gaat open of dicht.
      const voor = coverCalls.length;
      await kaart.locator('[data-tegel="cover.screen"]').click();
      await expect.poll(() => coverCalls.length).toBe(voor + 1);
      expect(coverCalls.at(-1)).toMatch(/^(open_cover|close_cover) cover\.screen$/);
      // Opzij schuiven: de tweede pagina, en het tweede stipje.
      await kaart.locator('[data-favpaginas]').evaluate((el) => el.scrollTo({ left: el.clientWidth }));
      await expect.poll(() => kaart.locator('[data-stipjes] i').nth(1).getAttribute('class')).toBe('aan');
      // Thuis tekent opnieuw (elke minuut, of als er iets verandert): de tweede pagina blijft staan (21 oktober 2026).
      await p.evaluate('dispatchEvent(new Event("weergave"))');
      await p.waitForTimeout(400);
      expect(await kaart.locator('[data-favpaginas]').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      expect(await kaart.locator('[data-stipjes] i').nth(1).getAttribute('class')).toBe('aan');
      // Vasthouden opent de lamp in zijn kamer, en schakelt hem niet.
      const lichtVoor = lightCalls.length;
      const laatste = kaart.locator(`[data-tegel="${lampen[3]!.id}"]`);
      const b = (await laatste.boundingBox())!;
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await p.mouse.down();
      await p.waitForURL(/kamer\.html#/, { timeout: 3_000 });
      await p.mouse.up();
      expect(decodeURIComponent(new URL(p.url()).hash)).toBe(`#${lampen[3]!.kamer.id}/${lampen[3]!.id}`);
      expect(lightCalls.length).toBe(lichtVoor);
      // Op de telefoon staat het blad van de lamp onder de tekening: de pagina gaat er meteen naartoe (21 oktober 2026).
      const lampBlad = p.locator('#tel [data-blad]');
      await lampBlad.locator('[data-terug]').waitFor();
      await expect.poll(() => lampBlad.evaluate((el) => el.getBoundingClientRect().top < el.ownerDocument.documentElement.clientHeight / 2), { timeout: 3_000 }).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', favorieten: [] }) }).catch(() => null);
      await context.close();
    }
  }, 30_000);

  it('past Thuis aan op de telefoon en de wand, met favorieten (besluit 162)', async () => {
    type Voorkeuren = { tel: { kaarten: string[]; favorieten: { id: string }[] }; wand: { kaarten: string[]; breed: string[]; magAanpassen: boolean } };
    const voorkeuren = async () => (await (await fetch(`${baseUrl}/api/voorkeuren`)).json()) as Voorkeuren;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const volgorde = () => p.locator('#tel [data-kaarten] > [data-kaart]:not([data-uit])').evaluateAll((els) => els.map((e) => e.getAttribute('data-kaart')));
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      await p.locator('#tel [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      expect((await volgorde()).slice(0, 2)).toEqual(['kamers', 'favorieten']);

      // Favorieten kiezen: nog leeg, dus een knop Kiezen; een lamp en een scène.
      await p.locator('#tel [data-kaart="favorieten"] [data-fav-kies]').click();
      const blad = p.locator('[data-kiesblad]');
      await blad.waitFor();
      // Per kamer, de lampen eerst; de scènes ingeklapt eronder (besluit 168).
      expect(await blad.locator('[data-fav-soort="scene"]').first().isVisible()).toBe(false);
      await blad.locator('[data-fav-soort="lamp"]').first().click();
      const kamerMetScenes = blad.locator('[data-fav-kamer]').first();
      await kamerMetScenes.locator('summary').click();
      await kamerMetScenes.locator('[data-fav-soort="scene"]').first().click();
      // Na het tekenen blijft hij open.
      expect(await kamerMetScenes.getAttribute('open')).not.toBeNull();
      expect(await blad.locator('[data-fav-teller]').textContent()).toContain('2 van 12');
      // Bovenin de gekozen favorieten als tegels zoals op de kaart, met een greep (21 oktober 2026).
      const voorbeeld = blad.locator('[data-favchip]');
      expect(await voorbeeld.count()).toBe(2);
      expect(await voorbeeld.first().locator('.tegel').count()).toBe(1);
      const eerste = await voorbeeld.first().getAttribute('data-favchip');
      // De tweede aan zijn greep naar de plek van de eerste.
      const van = (await voorbeeld.nth(1).locator('[data-favgreep]').boundingBox())!;
      const naar = (await voorbeeld.first().boundingBox())!;
      await p.mouse.move(van.x + van.width / 2, van.y + van.height / 2);
      await p.mouse.down();
      for (let i = 1; i <= 8; i++) await p.mouse.move(van.x + ((naar.x + 20 - van.x) * i) / 8, van.y + ((naar.y + naar.height / 2 - van.y) * i) / 8);
      await p.mouse.up();
      await expect.poll(() => voorbeeld.nth(1).getAttribute('data-favchip')).toBe(eerste);
      // En terug met de pijltjes.
      await voorbeeld.nth(1).focus();
      await p.keyboard.press('ArrowLeft');
      await expect.poll(() => voorbeeld.first().getAttribute('data-favchip')).toBe(eerste);
      await blad.locator('[data-fav-klaar]').click();
      await blad.waitFor({ state: 'hidden' });
      await expect.poll(async () => (await voorkeuren()).tel.favorieten.length).toBe(2);
      const tegels = p.locator('#tel [data-kaart="favorieten"] [data-tegel]');
      await expect.poll(() => tegels.count()).toBe(2);
      // Eén tik: de lamp schakelt, via dezelfde deur als in een kamer.
      const lampId = (await voorkeuren()).tel.favorieten[0]!.id;
      const voor = lightCalls.length;
      const lamp = tegels.and(p.locator('[data-soort="lamp"]'));
      const was = await lamp.getAttribute('aria-pressed');
      await lamp.click();
      await expect.poll(() => lightCalls.slice(voor).join('|')).toContain(was === 'true' ? 'turn_off' : 'turn_on');
      expect(lightCalls.slice(voor).join('|')).toContain(lampId);
      expect(await lamp.getAttribute('aria-pressed')).toBe(String(was !== 'true'));
      const scenesVoor = sceneCalls.length;
      await tegels.and(p.locator('[data-soort="scene"]')).click();
      await expect.poll(() => sceneCalls.length).toBe(scenesVoor + 1);

      // Aanpassen: een greep en een oog op elke kaart.
      await p.locator('#tel [data-aanpassen]').click();
      expect(await p.evaluate<boolean>("document.body.classList.contains('aanpassen')")).toBe(true);
      await p.locator('#tel [data-bewerkbalk]').waitFor();
      // Hoe voelt het naar boven slepen, boven de kamers.
      // Zoals een duim: de greep pakken, naar boven, en aan de rand schuift de pagina mee.
      const greep = p.locator('#tel [data-kaart="gevoel"] [data-greep]');
      await greep.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const g = (await greep.boundingBox())!;
      const x = g.x + g.width / 2;
      await p.mouse.move(x, g.y + g.height / 2);
      await p.mouse.down();
      for (let i = 1; i <= 10; i++) await p.mouse.move(x, g.y + g.height / 2 - ((g.y - 40) * i) / 10);
      for (let i = 0; i < 60; i++) await p.mouse.move(x, 40 - (i % 2));
      await p.mouse.up();
      await expect.poll(async () => (await voorkeuren()).tel.kaarten[0]).toBe('gevoel');
      expect((await volgorde())[0]).toBe('gevoel');
      // Met de pijltjes kan het ook: Vandaag één omhoog.
      const lijst = await volgorde();
      await p.locator('#tel [data-kaart="vandaag"] [data-greep]').focus();
      await p.keyboard.press('ArrowUp');
      const verwacht = [...lijst];
      const iv = verwacht.indexOf('vandaag');
      [verwacht[iv - 1], verwacht[iv]] = [verwacht[iv]!, verwacht[iv - 1]!];
      await expect.poll(async () => (await voorkeuren()).tel.kaarten).toEqual(verwacht);
      // In de bewerkstand doet een kaart zelf niets.
      await p.locator('#tel [data-kaart="vandaag"] .kaart-kop h2').click();
      await p.locator('#tel [data-kaart="vandaag"] [data-oog]').click();
      await p.waitForTimeout(300);
      expect(new URL(p.url()).pathname).toBe('/thuis.html');
      // Vandaag is verborgen met het oog; via + Kaart komt het weer van morgen erbij.
      await expect.poll(async () => (await voorkeuren()).tel.kaarten.includes('vandaag')).toBe(false);
      expect(await p.locator('#tel [data-kaart="vandaag"]').isVisible()).toBe(false);
      await p.locator('#tel [data-kaart-erbij]').click();
      await blad.waitFor();
      expect(await blad.locator('[data-erbij]').evaluateAll((els) => els.map((e) => e.getAttribute('data-erbij')))).toEqual(expect.arrayContaining(['vandaag', 'morgen']));
      await blad.locator('[data-erbij="morgen"]').click();
      await expect.poll(async () => (await voorkeuren()).tel.kaarten.at(-1)).toBe('morgen');
      await p.locator('#tel [data-bewerkbalk] [data-klaar]').click();
      expect(await p.evaluate<boolean>("document.body.classList.contains('aanpassen')")).toBe(false);
      await p.locator('#tel [data-kaart="morgen"]').waitFor();
      // Na opnieuw laden staat alles nog zo.
      await p.reload();
      await p.locator('#tel [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      await expect.poll(async () => (await volgorde())[0]).toBe('gevoel');
      expect(await p.locator('#tel [data-kaart="vandaag"]').isVisible()).toBe(false);
      expect(await p.locator('#tel [data-kaart="morgen"]').isVisible()).toBe(true);

      // De wand, met het potlood voor wie hem mag aanpassen.
      await p.setViewportSize({ width: 1340, height: 800 });
      await expect.poll(() => p.evaluate<boolean>("document.documentElement.classList.contains('tel-stand')")).toBe(false);
      expect((await voorkeuren()).wand.magAanpassen).toBe(true);
      await p.locator('#wand [data-aanpassen]').click();
      await p.locator('#wand [data-bewerkkop]').waitFor();
      // De greep is alleen een icoon; geen vakken en geen pijltjes meer (besluit 167).
      expect((await p.locator('#wand [data-kaart="vandaag"] [data-greep]').textContent())?.trim()).toBe('');
      expect(await p.locator('#wand .kaartpijl').count()).toBe(0);
      // Twee kolommen, elke kaart smal of breed (besluit 187): Vandaag smal, en weer breed.
      await p.locator('#wand [data-kaart="vandaag"] [data-maat-zet="smal"]').click();
      await expect.poll(async () => (await voorkeuren()).wand.breed.includes('vandaag')).toBe(false);
      expect(await p.locator('#wand [data-kaart="vandaag"]').getAttribute('class')).toContain('smal');
      await p.locator('#wand [data-kaart="vandaag"] [data-maat-zet="breed"]').click();
      await expect.poll(async () => (await voorkeuren()).wand.breed.includes('vandaag')).toBe(true);
      // Favorieten en Morgen staan er nog niet: een vak om er een te kiezen.
      expect(await p.locator('#wand [data-vrijvak]').isVisible()).toBe(true);
      await p.locator('#wand [data-kaart="gevoel"] [data-oog]').click();
      await p.locator('#wand [data-vrijvak]').click();
      await blad.waitFor();
      expect(await blad.textContent()).toContain('Een nieuwe kaart komt onderaan');
      await blad.locator('[data-erbij="favorieten"]').click();
      await expect.poll(async () => (await voorkeuren()).wand.kaarten).toEqual(['tedoen', 'vandaag', 'apparaat', 'favorieten']);
      await p.locator('#wand [data-bewerkkop] [data-klaar]').click();
      // De wand heeft zijn eigen favorieten: nog geen, dus een knop om te kiezen. Ook
      // met Straks erbij staat hij er: de kolom schuift zelf.
      await p.locator('#wand [data-kaart="favorieten"] [data-fav-kies]').waitFor({ state: 'attached' });
      await expect.poll(() => p.locator('#wand [data-kaart="favorieten"]').isVisible()).toBe(true);
      expect(await p.evaluate("getComputedStyle(document.querySelector('#wand .rechts')).overflowY")).toBe('auto');
      // De wand zelf schuift nooit.
      expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      // Terug zoals het was, voor de tests hierna.
      const terug = (body: unknown) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify(body) });
      await terug({ plek: 'tel', kaarten: ['kamers', 'favorieten', 'straks', 'tedoen', 'apparaat', 'gevoel', 'vandaag'], favorieten: [] });
      await terug({ plek: 'wand', kaarten: ['tedoen', 'vandaag', 'gevoel', 'apparaat'], breed: ['tedoen', 'favorieten', 'vandaag', 'gevoel'], favorieten: [] });
      await context.close();
    }
  }, 60_000);

  /*
   * Het scherm aan de wand als niemand kijkt (besluiten 164 en 165, schets
   * Wand-Nacht): na vijf minuten zonder iemand het always-on display, de
   * dagstand of na zonsondergang de avondstand; 's nachts uit na de tijd zonder
   * beweging; beweging zet het display weer aan, een tik, aanbellen en
   * "Hé huis" openen de app; op een kijkpagina terug naar Thuis; en de
   * hoofdgebruiker stelt het in bij het potlood. Het testaccount is bij
   * Bewoners een scherm.
   */
  it('laat de wand slapen en rusten als niemand kijkt, en wekt hem (besluiten 164 en 165)', async () => {
    type Niemand = { nacht: boolean; van: string; tot: string; rustMin: number; aanMin: number; weg: boolean; dag: boolean; avond: boolean; melder: string | null };
    const niemand = async () => ((await (await fetch(`${baseUrl}/api/voorkeuren`)).json()) as { wand: { niemand: Niemand } }).wand.niemand;
    const zet = (body: Partial<Niemand>) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'wand', niemand: body }) });
    await zet({ nacht: true, van: '23:00', tot: '07:00', rustMin: 5, aanMin: 1, weg: false, melder: null });
    // De dagstand vanaf het einde van de nacht (07:00) tot de zonsondergang van de dienst, daarna de avondstand (besluit 168). Om 14:10, in UTC.
    const onderMs = ((await (await fetch(`${baseUrl}/api/zon`)).json()) as { dag?: { onderMs?: number | null } }).dag?.onderMs ?? null;
    const onder = onderMs == null ? 19 * 60 : new Date(onderMs).getUTCHours() * 60 + new Date(onderMs).getUTCMinutes();
    const aanStand = 14 * 60 + 10 < onder ? 'dag' : 'avond';
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const laag = p.locator('#wand [data-niemand]');
    const stand = () => p.evaluate<string | null>("(() => { const el = document.querySelector('#wand [data-niemand]'); return !el || el.hidden ? null : el.dataset.stand ?? null; })()").catch(() => null);
    const shot = (naam: string) => (process.env.HEMS_PAGE_SHOT ? p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) }) : null);
    const geladen = () => p.locator('#wand [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
    // Een nieuwe versie staat klaar (21 oktober 2026): die staat ook op het display.
    const meldBron = { nu: Date.now(), zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null };
    updateNu.klaar = true;
    meldingenStore.bij({ ...meldBron, update: { nieuw: '9.9.9', nu: VERSIE } });
    try {
      // Overdag: na vijf minuten niemand het always-on display.
      await p.clock.setFixedTime(new Date('2026-10-19T14:05:00Z'));
      await p.goto(`${baseUrl}/thuis.html`);
      await geladen();
      await p.clock.setFixedTime(new Date('2026-10-19T14:08:00Z'));
      await p.waitForTimeout(5_500);
      expect(await stand()).toBe(null);
      await p.clock.setFixedTime(new Date('2026-10-19T14:10:30Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe(aanStand);
      expect(await laag.locator('[data-nk-tijd]').textContent()).toBe('14:10');
      // Het logo voluit rechtsboven (ronde 5), los van de klok, met een tik naar Over deze app.
      const merk = await laag.locator('.merkje').boundingBox();
      const klokVak = await laag.locator('[data-nk-tijd]').boundingBox();
      expect(merk!.x).toBeGreaterThan(klokVak!.x + klokVak!.width);
      expect(merk!.y).toBeLessThan(klokVak!.y);
      expect(await laag.locator('.merkje').getAttribute('href')).toBe('over.html');
      expect(await laag.locator('[data-nk-huis] svg.sc-huis').count()).toBe(1);
      // Zonder getallen op het huis.
      expect(await laag.locator('[data-nk-huis] .sc-label').count()).toBe(0);
      // Wat op Thuis beweegt, beweegt hier ook (besluit 391): de stromen lopen.
      const stroomt = () => p.evaluate<number>("[...document.querySelectorAll('#wand [data-niemand] [data-nk-huis] .sc-stroom')].filter((e) => getComputedStyle(e).animationName !== 'none').length");
      expect(await stroomt()).toBeGreaterThan(0);
      const zacht = () => laag.locator('[data-nk-huis] [opacity="0.45"] .sc-stroom, [data-nk-huis] .sc-stroom[opacity="0.45"]').count();
      if (aanStand === 'dag') expect(await zacht()).toBe(0);
      if (aanStand === 'dag') expect(await laag.locator('[data-nk-kop]').textContent()).toBe(await p.locator('#wand [data-kop]').textContent());
      else expect(await laag.locator('[data-nk-rustig]').textContent()).toMatch(/^(Alles rustig|.+ (koelt|verwarmt))[.,]/);
      await shot(aanStand);
      // Beweging houdt het display aan; het opent de app niet.
      server.wek('beweging');
      await p.waitForTimeout(300);
      expect(await stand()).toBe(aanStand);
      // De nieuwe versie staat erop; een tik daarop opent de app met wat er nieuw is en Bijwerken.
      const update = laag.locator('[data-nk-update]');
      expect(await update.textContent()).toContain('Versie 9.9.9 staat klaar');
      await update.click();
      expect(await stand()).toBe(null);
      expect(await p.locator('#wand [data-kop]').isVisible()).toBe(true);
      await p.locator('[data-nieuwpop] h2', { hasText: 'Versie 9.9.9 staat klaar' }).waitFor({ timeout: 5_000 });
      await p.locator('[data-nieuw-dicht]').click();
      updateNu.klaar = false;
      meldingenStore.bij({ ...meldBron, nu: Date.now() });

      // 's Nachts: na een minuut zonder beweging gaat het scherm uit.
      await p.clock.setFixedTime(new Date('2026-10-19T23:48:00Z'));
      await p.reload();
      await geladen();
      expect(await stand()).toBe(null);
      await p.clock.setFixedTime(new Date('2026-10-19T23:49:30Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      expect(await p.evaluate<string>("getComputedStyle(document.querySelector('#wand [data-niemand]')).backgroundColor")).toBe('rgb(0, 0, 0)');
      await shot('uit');
      // Beweging zet het display aan, en na een minuut zonder beweging weer uit.
      // Om tien voor twaalf is dat de avondstand.
      server.wek('beweging');
      await expect.poll(stand).toBe('avond');
      // 's Avonds lopen de stromen ook, gedimd (besluit 391).
      expect(await stroomt()).toBeGreaterThan(0);
      expect(await zacht()).toBeGreaterThan(0);
      await p.clock.setFixedTime(new Date('2026-10-19T23:51:00Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      // Een tik op het zwarte scherm opent de app.
      await laag.click();
      expect(await stand()).toBe(null);

      // Aanbellen en "Hé huis" openen de app.
      await p.clock.setFixedTime(new Date('2026-10-19T23:53:00Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      server.ring('camera.voordeur', 'Deurbel', { seconden: 30, schermAan: true });
      await expect.poll(stand).toBe(null);
      await p.locator('.aanbel [data-bel-dicht]').click();
      await p.clock.setFixedTime(new Date('2026-10-19T23:55:00Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      await p.evaluate("dispatchEvent(new CustomEvent('sc-wek', { detail: 'stem' }))");
      expect(await stand()).toBe(null);

      // Op een kijkpagina gaat de wand terug naar Thuis.
      await p.clock.setFixedTime(new Date('2026-10-20T14:00:00Z'));
      await p.goto(`${baseUrl}/vandaag.html`);
      await p.waitForLoadState('domcontentloaded');
      await p.waitForTimeout(500);
      await p.clock.setFixedTime(new Date('2026-10-20T14:10:00Z'));
      await p.waitForURL(/thuis\.html$/, { timeout: 15_000 });
      await expect.poll(stand, { timeout: 10_000 }).toBe(aanStand);
      await laag.click();

      // Instellen bij Jij, onder Scherm (stap 4 punt 2; eerst Functies › Weergave, besluit 167): het potlood heeft het niet meer.
      await p.locator('#wand [data-aanpassen]').click();
      expect(await p.locator('#wand [data-bewerkkop] [data-niemand-kies]').count()).toBe(0);
      await p.locator('#wand [data-bewerkkop] [data-klaar]').click();
      await p.clock.setFixedTime(new Date('2026-10-20T14:12:00Z'));
      // Het oude adres bij Functies komt bij Jij uit, met het blad open.
      await p.goto(`${baseUrl}/functies.html#aod`);
      await p.waitForURL(/jij\.html#aod$/);
      const blad = p.locator('[data-blad]');
      await blad.locator('h2', { hasText: 'Always-on display' }).waitFor();
      expect(await p.locator('#wand #kop-scherm').textContent()).toBe('Scherm');
      expect(await p.locator('#wand [data-scherm-open]').count()).toBeGreaterThanOrEqual(3);
      // De schakelaar: uit, en de minuten worden grijs.
      expect(await blad.locator('[data-nk-aod]').getAttribute('aria-checked')).toBe('true');
      await blad.locator('[data-nk-rust="15"]').click();
      await expect.poll(async () => (await niemand()).rustMin).toBe(15);
      expect(await blad.locator('[data-nk-zin]').textContent()).toContain('15 minuten');
      await shot('kiezen');
      await blad.locator('[data-nk-aod]').click();
      await expect.poll(async () => (await niemand()).rustMin).toBe(0);
      expect(await blad.locator('[data-nk-rust="5"]').isDisabled()).toBe(true);
      await blad.locator('[data-nk-aod]').click();
      await expect.poll(async () => (await niemand()).rustMin).toBe(5);
      // Dagstand en avondstand (besluit 168): zet je er een uit, dan neemt de andere het over; de laatste blijft aan.
      expect(await blad.locator('[data-nk-dagzin]').textContent()).toMatch(/^\d\d:\d\d tot zonsondergang/);
      await blad.locator('[data-nk-avond]').click();
      await expect.poll(async () => (await niemand()).avond).toBe(false);
      expect(await blad.locator('[data-nk-dag]').isDisabled()).toBe(true);
      expect(await blad.locator('[data-nk-dagzin]').textContent()).toContain('De hele tijd');
      await blad.locator('[data-nk-avond]').click();
      await expect.poll(async () => (await niemand()).avond).toBe(true);
      // Scherm uit: wanneer, en na hoeveel minuten zonder beweging.
      await p.locator('[data-blad] [data-blad-dicht]').click();
      await p.locator('#wand [data-scherm-open="uit"]').click();
      await blad.locator('h2', { hasText: 'Scherm uit' }).waitFor();
      await blad.locator('[data-nk-aan="5"]').click();
      await expect.poll(async () => (await niemand()).aanMin).toBe(5);
      if (!(await niemand()).weg) await blad.locator('[data-nk-weg]').click();
      await expect.poll(async () => (await niemand()).weg).toBe(true);
      await blad.locator('[data-nk-aan="30"]').click();
      await expect.poll(async () => (await niemand()).aanMin).toBe(30);
      // De bewegingsmelder uit het huis: die in de hal.
      await blad.locator('[data-nk-beweging]').click();
      await expect.poll(async () => (await niemand()).melder).toBe('binary_sensor.bewegingssensor_hal_beweging');
      expect(await blad.locator('[data-nk-melder]').inputValue()).toBe('binary_sensor.bewegingssensor_hal_beweging');
      if (!(await niemand()).nacht) await blad.locator('[data-nk-nacht]').click();
      await expect.poll(async () => (await niemand()).nacht).toBe(true);
      await blad.locator('[data-nk-van]').fill('22:30');
      await expect.poll(async () => (await niemand()).van).toBe('22:30');
      expect(await blad.locator('[data-nk-zin]').textContent()).toContain('Van 22:30 tot');
      await blad.locator('[data-nk-nacht]').click();
      await expect.poll(async () => (await niemand()).nacht).toBe(false);
      expect(await blad.locator('[data-nk-van]').isDisabled()).toBe(true);
      // De wand schuift nooit.
      expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      // Terug zoals de andere tests hem verwachten: niet slapen, niet rusten, geen nieuwe versie.
      await zet({ nacht: false, van: '23:00', tot: '07:00', rustMin: 0, aanMin: 5, weg: false, melder: null });
      updateNu.klaar = false;
      meldingenStore.bij({ ...meldBron, nu: Date.now() });
      await context.close();
    }
  }, 120_000);

  /*
   * De wand in Fully Kiosk (29 oktober 2026): 's nachts het scherm echt uit,
   * de camera van de wand als bewegingsmelder, en het scherm dat Fully zelf
   * aanzet toont de klok in plaats van een zwarte pagina. Fully voert zijn
   * gebeurtenissen uit in de bovenste pagina; die bereiken de app via een
   * BroadcastChannel.
   */
  it('wekt de wand met de camera van Fully Kiosk, en zet het scherm echt uit', async () => {
    const zet = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'wand', niemand: body }) });
    await zet({ nacht: true, van: '23:00', tot: '07:00', rustMin: 5, aanMin: 1, weg: false, melder: 'fully' });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      const w = globalThis as unknown as { fully: Record<string, unknown> };
      const f = { log: [] as string[], binds: {} as Record<string, string> };
      w.fully = Object.assign(f, {
        turnScreenOff: () => f.log.push('uit'),
        turnScreenOn: () => f.log.push('aan'),
        setScreenBrightness: (b: number) => f.log.push(`helder ${b}`),
        bind: (e: string, code: string) => void (f.binds[e] = code),
        isMotionDetectionRunning: () => true,
      });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const stand = () => p.evaluate<string | null>("(() => { const el = document.querySelector('#wand [data-niemand]'); return !el || el.hidden ? null : el.dataset.stand ?? null; })()").catch(() => null);
    const log = () => p.evaluate<string[]>('window.fully.log');
    // Wat Fully doet bij een gebeurtenis: de code van bind() uitvoeren, in de bovenste pagina.
    const fully = (e: string) => p.evaluate(`(0, eval)(window.fully.binds[${JSON.stringify(e)}])`);
    try {
      await p.clock.setFixedTime(new Date('2026-10-19T23:48:00Z'));
      await p.goto(`${baseUrl}/thuis.html`);
      await p.locator('#wand [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      await expect.poll(() => p.evaluate<string[]>('Object.keys(window.fully.binds)')).toEqual(expect.arrayContaining(['onMotion', 'screenOn']));
      // Na een minuut zonder beweging: het scherm echt uit, met de tekst dat beweging het weer aanzet.
      await p.clock.setFixedTime(new Date('2026-10-19T23:49:30Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      expect(await log()).toContain('uit');
      expect(await p.locator('#wand [data-niemand] .nk-uit').textContent()).toContain('Beweging');
      // De camera ziet iemand: het scherm aan, met de klok van de avond.
      await fully('onMotion');
      await expect.poll(stand).toBe('avond');
      expect((await log()).at(-2)).toBe('aan');
      await p.clock.setFixedTime(new Date('2026-10-19T23:51:00Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      // Een melder uit het huis gekozen: de camera wekt niet meer, maar zet Fully het scherm zelf aan, dan de klok.
      await zet({ melder: 'binary_sensor.bewegingssensor_hal_beweging' });
      await p.reload();
      await p.locator('#wand [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      await p.clock.setFixedTime(new Date('2026-10-19T23:53:00Z'));
      await expect.poll(stand, { timeout: 10_000 }).toBe('uit');
      await fully('onMotion');
      await p.waitForTimeout(300);
      expect(await stand()).toBe('uit');
      await fully('screenOn');
      await expect.poll(stand).toBe('avond');
      // Bij Jij › Scherm uit: de camera als keuze, en wat Fully op dit scherm doet.
      await p.clock.setFixedTime(new Date('2026-10-20T14:00:00Z'));
      await p.goto(`${baseUrl}/jij.html#uit`);
      const blad = p.locator('[data-blad]');
      await blad.locator('h2', { hasText: 'Scherm uit' }).waitFor();
      await blad.locator('[data-nk-melder]').selectOption('fully');
      await expect.poll(async () => ((await (await fetch(`${baseUrl}/api/voorkeuren`)).json()) as { wand: { niemand: { melder: string | null } } }).wand.niemand.melder).toBe('fully');
      await blad.locator('.uitleg', { hasText: 'de camera kijkt mee' }).waitFor();
      expect(fouten).toEqual([]);
    } finally {
      await zet({ nacht: false, van: '23:00', tot: '07:00', rustMin: 0, aanMin: 5, weg: false, melder: null });
      await context.close();
    }
  }, 60_000);

  /*
   * Weergave per account (besluit 164, schets Thuis-Tel-Eigen #weergave en
   * #eenvoudig): eenvoudig zonder getallen op het huis en Vandaag in één zin,
   * grotere letters, minder beweging; bewaard bij de dienst, ook na opnieuw
   * laden en op een andere pagina. Op de wand alleen minder beweging.
   */
  it('kiest eenvoudig, grotere letters en minder beweging (besluit 164)', async () => {
    type Weergave = { eenvoudig: boolean; groteLetters: boolean; minderBeweging: boolean };
    const weergave = async () => ((await (await fetch(`${baseUrl}/api/voorkeuren`)).json()) as { tel: { weergave: Weergave } }).tel.weergave;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const klasse = (k: string) => p.evaluate<boolean>(`document.documentElement.classList.contains('${k}')`);
    const stijl = (sel: string, eig: string) => p.evaluate<string>(`getComputedStyle(document.querySelector(${JSON.stringify(sel)})).${eig}`);
    const shot = (naam: string, vol = false) => (process.env.HEMS_PAGE_SHOT ? p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`), fullPage: vol }) : null);
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      await p.locator('#tel [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      // Uitgebreid: kW op het huis (als er zon is) en de grafiek van vandaag.
      await p.locator('#podium-tel svg.sc-huis').waitFor();
      const labelsVoor = await p.locator('#podium-tel .sc-label').count();
      expect(await p.locator('#tel [data-kaart="vandaag"] [data-dag] svg').isVisible()).toBe(true);
      const kopVoor = await stijl('#tel .titel .kop-1', 'fontSize');

      // Weergave, onderaan Thuis naast Thuis aanpassen.
      await p.locator('#tel [data-weergave]').click();
      const blad = p.locator('[data-kiesblad]');
      await blad.waitFor();
      expect(await blad.locator('[data-wg-eenvoudig="false"]').getAttribute('aria-checked')).toBe('true');
      await shot('weergave');
      await blad.locator('[data-wg-eenvoudig="true"]').click();
      await blad.locator('[data-wg-schakel="groteLetters"]').click();
      await blad.locator('[data-wg-schakel="minderBeweging"]').click();
      await expect.poll(weergave).toEqual({ eenvoudig: true, groteLetters: true, minderBeweging: true, seizoen: true, weer: true, feestdagen: true, zonnebaan: true, getekend: true, blijftGedraaid: false });
      expect(await blad.locator('[data-wg-schakel="groteLetters"]').getAttribute('aria-checked')).toBe('true');
      await blad.locator('[data-blad-dicht]').click();
      await blad.waitFor({ state: 'hidden' });
      expect([await klasse('sc-eenvoudig'), await klasse('sc-groot'), await klasse('sc-stil')]).toEqual([true, true, true]);

      // Eenvoudig: geen getallen op het huis, Vandaag in een zin; Thuis aanpassen weg, Weergave blijft.
      await expect.poll(() => p.locator('#podium-tel .sc-label').count()).toBe(0);
      expect(await p.locator('#tel [data-kaart="vandaag"] [data-dag]').isVisible()).toBe(false);
      expect(await p.locator('#tel [data-dag-eenvoudig]').textContent()).toMatch(/^Je panelen gaven/);
      expect(await p.locator('#tel .aanpasrij [data-aanpassen]').isVisible()).toBe(false);
      expect(await p.locator('#tel [data-weergave]').isVisible()).toBe(true);
      // Grotere letters: de kop van 32 naar 36.
      expect(kopVoor).toBe('32px');
      expect(await stijl('#tel .titel .kop-1', 'fontSize')).toBe('36px');
      // Minder beweging: de bol ademt niet.
      expect(await stijl('#tel .vraagbalk .bol', 'animationName')).toBe('none');
      await shot('eenvoudig');
      await shot('eenvoudig-vol', true);

      // Na opnieuw laden, zonder wat de browser onthield: de dienst weet het.
      await p.evaluate(() => localStorage.removeItem('sc-weergave'));
      await p.reload();
      await p.locator('#tel [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
      await expect.poll(() => klasse('sc-eenvoudig')).toBe(true);
      // Op een andere pagina ook: Instellingen, met de weg naar Weergave via Jij (besluit 181).
      await p.goto(`${baseUrl}/instellingen.html`);
      await expect.poll(() => klasse('sc-groot')).toBe(true);
      await p.locator('#tel [data-jijregel]').click();
      await p.waitForURL(/jij\.html/);
      // Het blad Weergave opent op Jij zelf, zonder eerst naar Thuis (22 november 2026).
      await p.locator('#tel [data-weergave-open]').click();
      const jijBlad = p.locator('[data-blad]');
      await jijBlad.locator('[data-wg-eenvoudig="false"]').waitFor();
      expect(p.url()).toMatch(/jij\.html/);
      expect(await jijBlad.locator('#bladkop').textContent()).toBe('Weergave');
      await jijBlad.locator('[data-wg-eenvoudig="false"]').click();
      await expect.poll(async () => (await weergave()).eenvoudig).toBe(false);
      await expect.poll(() => jijBlad.locator('[data-wg-eenvoudig="false"]').getAttribute('aria-checked')).toBe('true');
      await jijBlad.locator('[data-blad-dicht]').click();
      await p.goto(`${baseUrl}/thuis.html`);
      await expect.poll(() => p.locator('#podium-tel .sc-label').count()).toBe(labelsVoor);
      // Na een nieuwe pagina even wachten tot de grafiek er is (op de CI kwam hij net te laat).
      await expect.poll(() => p.locator('#tel [data-kaart="vandaag"] [data-dag] svg').isVisible(), { timeout: 10_000 }).toBe(true);

      // De wand: de letters blijven zoals ze waren, want de wand schuift nooit.
      await p.setViewportSize({ width: 1280, height: 800 });
      await expect.poll(() => klasse('tel-stand')).toBe(false);
      expect(await stijl('#wand .titel .kop-1', 'fontSize')).toBe('46px');
      expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', weergave: { eenvoudig: false, groteLetters: false, minderBeweging: false, seizoen: true, weer: true, feestdagen: true } }) });
      await context.close();
    }
  }, 60_000);

  /*
   * Het lichte thema en je eigen kleur (besluit 181, schetsen Thuis-Tel-Licht
   * en Instellingen-Tel-Jij): op de telefoon elke pagina licht, met tekst die
   * leesbaar blijft; de wand blijft donker. Gekozen bij Jij, bewaard bij de
   * dienst en meteen goed bij het laden.
   */
  it('zet de telefoon licht, met je eigen kleur, en laat de wand donker (besluit 181)', async () => {
    const zet = (wat: object) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', ...wat }) });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    /** Tekst die tegen zijn achtergrond wegvalt: minder dan 3:1, met de achtergrond als effen kleur over de pagina. */
    const slecht = (stand = '#tel') => p.evaluate<string[]>(`(() => {
      const kleur = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const d = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: d[0], g: d[1], b: d[2], a: d.length > 3 ? d[3] : 1 }; };
      const over = (v, a) => ({ r: v.r * v.a + a.r * (1 - v.a), g: v.g * v.a + a.g * (1 - v.a), b: v.b * v.a + a.b * (1 - v.a), a: 1 });
      const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const grond = (el) => { const lagen = []; for (let e = el; e; e = e.parentElement) { const st = getComputedStyle(e); const c = kleur(st.backgroundColor); if (c && c.a > 0) { lagen.push(c); if (c.a >= 1) break; } } let b = { r: 233, g: 239, b: 246, a: 1 }; for (const l of lagen.reverse()) b = over(l, b); return b; };
      const uit = [];
      document.querySelectorAll('${stand} *').forEach((el) => {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
        const r = el.getBoundingClientRect(); const st = getComputedStyle(el);
        if (!r.width || !r.height || st.visibility === 'hidden' || Number(st.opacity) < 0.5 || el.closest('svg, [hidden], [aria-hidden="true"]')) return;
        const b = grond(el); const t = kleur(st.color); if (!b || !t) return;
        const v = over(t, b); const L1 = lum(v), L2 = lum(b);
        const k = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        if (k < 3) uit.push(el.tagName.toLowerCase() + '.' + [...el.classList].join('.') + ' "' + el.textContent.trim().slice(0, 30) + '" ' + k.toFixed(1));
      });
      return uit;
    })()`);
    // Een bewoner op zijn eigen apparaat, geen scherm: een eerdere test kan het account als scherm hebben gezet.
    const bewonersWas = bewonersStore.current;
    await bewonersStore.save(voegToe(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, null, Date.now()));
    try {
      expect((await zet({ thema: 'licht', kleur: 'violet' })).ok).toBe(true);
      // Instellingen › Jij: het profiel, met het thema en de kleur die je koos.
      await p.goto(`${baseUrl}/jij.html`);
      await p.locator('#tel [data-thema-open]').waitFor();
      expect(await p.evaluate('document.documentElement.classList.contains("sc-licht")')).toBe(true);
      expect(await p.evaluate('document.documentElement.dataset.kleur')).toBe('violet');
      await p.locator('#tel [data-thema-open]').click();
      await p.locator('[data-blad] [data-thema="donker"]').click();
      await expect.poll(() => p.evaluate('document.documentElement.classList.contains("sc-licht")')).toBe(false);
      await p.locator('[data-blad] [data-thema="licht"]').click();
      await p.locator('[data-blad] [data-kies-kleur="framboos"]').click();
      await expect.poll(() => p.evaluate('document.documentElement.dataset.kleur')).toBe('framboos');
      await p.locator('[data-blad] [data-blad-dicht]').click();
      await zet({ kleur: 'violet' });

      // De controle zelf: lichtgele tekst op wit valt weg.
      await p.evaluate(`document.querySelector('#tel').insertAdjacentHTML('beforeend', '<p id="proef" style="color: #f7b548; background: #fff">proef</p>')`);
      expect((await slecht()).some((x) => x.includes('"proef"'))).toBe(true);
      const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; apparaten: unknown[] }[] }[] };
      const vol = huisNu.etages.flatMap((e) => e.ruimtes).sort((x, y) => y.apparaten.length - x.apparaten.length)[0]!;
      const paginas = ['thuis.html', 'vandaag.html', 'apparaten.html', 'toevoegen.html', 'opbrengst.html', 'assistent.html', `kamer.html#${encodeURIComponent(vol.id)}`, 'instellingen.html', 'jij.html', 'comfort.html', 'energie.html', 'functies.html', 'huis-kan.html', 'klaarzetten.html', 'toegang.html', 'bewoners.html', 'jehuis.html', 'jehuis.html#bg/apparaten', 'jehuis.html#bg/huis', 'jehuis.html#bg/vorm', 'inrichten.html'];
      const weg: string[] = [];
      for (const pagina of paginas) {
        await p.goto(`${baseUrl}/${pagina}`);
        await p.waitForTimeout(1200);
        // Meteen licht, uit wat de pagina onthield: de dienst bevestigt het.
        expect(await p.evaluate('document.documentElement.classList.contains("sc-licht")'), pagina).toBe(true);
        weg.push(...(await slecht()).map((x) => `${pagina}: ${x}`));
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-licht-${pagina.replace(/\.html.*/, '')}.png`), fullPage: true });
      }
      expect(weg).toEqual([]);

      // Breed, op je eigen apparaat (een telefoon liggend, een tablet): ook licht. Alleen een scherm, zoals de wand, blijft donker.
      await p.setViewportSize({ width: 1280, height: 800 });
      const wandWeg: string[] = [];
      for (const pagina of paginas) {
        await p.goto(`${baseUrl}/${pagina}`);
        await p.waitForTimeout(1200);
        expect(await p.evaluate('document.documentElement.classList.contains("tel-stand")'), pagina).toBe(false);
        expect(await p.evaluate('document.documentElement.classList.contains("sc-licht")'), pagina).toBe(true);
        wandWeg.push(...(await slecht('#wand')).map((x) => `${pagina}: ${x}`));
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-licht-breed-${pagina.replace(/\.html.*/, '')}.png`) });
      }
      expect(wandWeg).toEqual([]);
      expect(fouten).toEqual([]);
    } finally {
      await zet({ thema: 'donker', kleur: 'lucht' });
      await bewonersStore.save(bewonersWas);
      await context.close();
    }
  }, 120_000);

  /*
   * Vier kaarten om te kiezen (besluit 182, schets Thuis-Tel-Kaarten): de
   * auto, de thuisbatterij, deze maand en de deurbel. Wat het huis niet heeft,
   * staat er niet en wordt niet aangeboden.
   */
  it('toont de auto, de batterij, deze maand en de deurbel als kaart (besluit 182)', async () => {
    const zet = (kaarten: readonly string[]) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', kaarten }) });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    extraOpslag = {
      batterij: { id: 'sessy', naam: 'De batterij', pct: 54, vermogenW: -900, stand: 'levert' },
      auto: { id: 'tesla', naam: 'Tesla Model 3', pct: 62, aangesloten: true, laadt: true, vermogenW: 3200, bereikKm: 280, plek: 'garage', paalPlek: null, accuKWh: 75, laadpaal: 'easee', paalNaam: 'Easee Home', paalStroomA: { min: 6, max: 16 }, laadgrens: 80, stroomA: [4.6, 4.6, 4.7], volOm: null, thuis: true, kabelSinds: null, wegSinds: null, fout: null },
      autos: [],
    };
    extraOpslag = { ...extraOpslag, autos: [extraOpslag.auto!] };
    // Een half uur geleden, maar niet voor middernacht (UTC, zoals de browser hier): dan zegt de kaart "Laatst aangebeld" met de dag.
    const nu = Date.now();
    extraDeurbel = { camera: 'camera.deurbel_duidelijk', naam: 'Deurbel', laatsteMs: Math.max(nu - 30 * 60_000, nu - (nu % 86_400_000)), reserve: ['camera.deurbel_vloeiend'] };
    extraOprit = true;
    try {
      expect((await zet([...STANDAARD_TEL, 'auto', 'batterij', 'maand', 'deurbel'])).ok).toBe(true);
      await p.goto(`${baseUrl}/thuis.html`);
      const kaart = (id: string) => p.locator(`#tel [data-kaart="${id}"]`);
      await expect.poll(() => kaart('auto').textContent(), { timeout: 10_000 }).toContain('62%');
      expect(await kaart('auto').textContent()).toContain('Laadt, 3,2 kW · 280 km');
      // De auto als meter (besluit 259, stap 2), en een tik opent de pagina Auto.
      expect(await kaart('auto').getAttribute('href')).toBe('auto.html');
      expect(await kaart('auto').locator('.kvol .autometer svg').count()).toBe(1);
      // Het advies (stap 4): een eigen kaart direct boven de auto, naar de pagina van die auto.
      const advies = p.locator('#tel [data-laadadvies]');
      await expect.poll(() => advies.textContent()).toContain('Er kan meer op zon');
      expect(await advies.textContent()).toContain('1,8 kW zon over');
      expect(await advies.textContent()).toContain('Tesla Model 3 laadt met 5 A. Met 8 A gaat het sneller');
      expect(await advies.locator('.koplink').getAttribute('href')).toBe('auto.html#tesla');
      // Met één tik (besluit 262): de Easee mag, dus Laad met 8 A, tot de kabel eruit gaat; en Meer keuzes opent het blad.
      expect(await advies.locator('.kijk').getAttribute('href')).toBe('auto.html?laden#tesla');
      // De knop zelf indrukken (23 november 2026). Na 2,5 s tekent Thuis het advies opnieuw, en omdat het dan al met de
      // hand laadt staat er geen knop meer; op een trage computer (de CI) is de bevestiging dan al weg. Dus: de opdracht
      // is gestuurd, en de knop zegt Laadt met 8 A of is weg.
      await advies.locator('[data-laden-snel]').dispatchEvent('click');
      await expect.poll(() => ladenGestuurd.length).toBe(1);
      expect(ladenGestuurd).toEqual([{ auto: 'tesla', stroomA: 8, tot: 'kabel' }]);
      await expect.poll(() => advies.evaluate((el) => el.querySelector('[data-laden-snel]')?.textContent ?? 'weg')).toMatch(/^(Laadt met 8 A|weg)$/);
      expect(new URL(p.url()).pathname).toBe('/thuis.html');
      expect(await advies.evaluate((el) => el.nextElementSibling?.getAttribute('data-kaart'))).toBe('auto');
      expect(await kaart('batterij').textContent()).toContain('Levert 0,9 kW aan het huis');
      // Deze maand: met meters wat er opgewekt en zelf gebruikt is (na de test van Opbrengst), zonder wat er nodig is.
      await expect.poll(() => kaart('maand').textContent()).toMatch(/kWh opgewekt.*zelf gebruikt|Kies eerst je meters/);
      // De kaart Camera's (besluit 201): de oprit die nu een persoon ziet vooraan, dan de deurbel met wanneer er werd aangebeld.
      await expect.poll(() => kaart('deurbel').locator('.kvol .cambeeld img').count()).toBe(2);
      expect(await kaart('deurbel').locator('.kvol .camnaam').allTextContents()).toEqual(['Camera oprit', 'Deurbel']);
      expect(await kaart('deurbel').locator('.kvol .camzin').allTextContents()).toEqual(['Persoon, nu', expect.stringMatching(/^Aangebeld om \d\d:\d\d$/)]);
      expect(await kaart('deurbel').locator('.kvol .cambeeld.nu').count()).toBe(1);
      expect(await kaart('deurbel').locator('.camnu').textContent()).toBe('Persoon bij Camera oprit');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-kaarten.png'), fullPage: true });
      // In het licht: de tekst in de tint van het lichte thema (besluit 181).
      await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', thema: 'licht' }) });
      await p.reload();
      await expect.poll(() => kaart('batterij').textContent()).toContain('54%');
      expect(await p.evaluate('getComputedStyle(document.querySelector("#tel [data-kaart=batterij] small")).color')).toBe('rgb(90, 75, 209)');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-kaarten-licht.png'), fullPage: true });
      await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', thema: 'donker' }) });
      await p.reload();
      await expect.poll(() => kaart('deurbel').locator('.kvol .cambeeld img').count()).toBe(2);
      // Een tik op de deurbel: het live beeld groot, met de andere camera's eronder om te wisselen.
      await kaart('deurbel').locator('.cambeeld.bel').click();
      await p.locator('.aanbel', { hasText: 'Deurbel · Aangebeld om' }).waitFor();
      expect(await p.locator('.aanbel [data-bel-wissel]').count()).toBe(2);
      await p.locator('.aanbel [data-bel-wissel="0"]').click();
      await p.locator('.aanbel', { hasText: 'Camera oprit · Persoon, nu' }).waitFor();
      expect(await p.locator('.aanbel [data-bel-wissel="0"]').getAttribute('aria-pressed')).toBe('true');
      await p.locator('.aanbel [data-bel-dicht]').click();
      // Kiezen (besluit 201): alleen de deurbel, en dan staat alleen die op de kaart.
      await kaart('deurbel').locator('[data-cam-kies]').click();
      await p.locator('[data-kiesblad] [data-cam-keus="camera.camera_oprit_vloeiend"]').click();
      await p.locator('[data-kiesblad] [data-cam-klaar]').click();
      await expect.poll(() => kaart('deurbel').locator('.kvol .cambeeld').count()).toBe(1);
      expect((await (await fetch(`${baseUrl}/api/voorkeuren`)).json() as { tel: { cameras: string[] } }).tel.cameras).toEqual(['camera.deurbel_duidelijk']);
      // Een tik op de auto: de pagina Auto (besluit 259, stap 2), met de lading, de laadgrens en de laadpaal.
      await kaart('auto').click();
      await p.waitForURL(/auto\.html$/);
      const held = p.locator('#tel .held');
      await expect.poll(() => held.textContent(), { timeout: 10_000 }).toContain('62%');
      expect(await held.textContent()).toContain('3,2 kW3 × 5 A');
      expect(await held.textContent()).toContain('280 km bereik');
      expect(await held.textContent()).toContain('80%');
      expect(await held.textContent()).toContain('Easee Home, in de garage');
      // Tijdens het laden staat deze laadbeurt waar anders de accu staat (stap 3).
      await expect.poll(() => held.textContent()).toContain('Deze laadbeurt4,2 kWh · € 0,31');
      expect(await held.textContent()).toContain('71% eigen zon');
      expect(await p.locator('#tel .fase').count()).toBe(3);
      expect(await p.locator('#tel .kaart:not(.beurten) .kan').textContent()).toBe('Laden met 6 tot 16 A.');
      // De laadbeurten van de week: samen, en per beurt, de nieuwste eerst.
      const beurtenKaart = p.locator('#tel .beurten');
      expect(await beurtenKaart.locator('.som').textContent()).toMatch(/41,3 kWh.*€ 9,33.*14%/s);
      expect(await beurtenKaart.locator('.beurt').count()).toBe(3);
      expect(await beurtenKaart.locator('.beurt').first().textContent()).toMatch(/Vandaag.*– nu.*4,2 kWh.*€ 0,31/s);
      expect(await beurtenKaart.locator('.kan').textContent()).toContain('Eigen zon is gratis');
      // Laden met de hand (besluit 262): wat er nu loopt, en het blad met de stroom, hoe lang en terug.
      const regel = p.locator('#tel [data-laden-open]');
      expect(await regel.textContent()).toContain('Met de hand · 8 A tot je de auto loskoppelt');
      await regel.click();
      const laadBlad = p.locator('[data-ladenlaag]');
      await laadBlad.waitFor();
      // Hoe lang: vier keuzes in twee rijen, en elke tekst past in zijn knop.
      expect(await laadBlad.locator('[data-laden-tot="kabel"]').textContent()).toBe('Tot loskoppelen');
      expect(await laadBlad.locator('[data-laden-tot]').evaluateAll((knoppen) => knoppen.filter((k) => k.scrollWidth > k.clientWidth + 1).length)).toBe(0);
      expect(await laadBlad.locator('.getal b').textContent()).toBe('8A');
      expect(await laadBlad.textContent()).toContain('Op je zekering past nu tot 20 A per fase voor de auto.');
      expect(await laadBlad.locator('.hand-onder').textContent()).toContain('Terug naar de laadpaal');
      // De balk van de dag (besluit 279): zon, de goedkoopste uren, vol om; een tik kiest de tijd.
      const balk = laadBlad.locator('.dagbalk');
      expect(await balk.locator('.prijs.goedkoop').count()).toBe(3);
      expect(await balk.locator('.zonvorm').count()).toBe(1);
      expect(await balk.locator('.vol').count()).toBe(1);
      expect(await balk.locator('.legenda').textContent()).toBe('Zon over (verwacht)GoedkoopstOp 80%');
      expect(await laadBlad.textContent()).toContain('Tik op de balk voor een andere tijd.');
      const vak = await balk.locator('svg').boundingBox();
      // Een kwart van de breedte: zes uur vooruit, op het hele uur.
      await p.mouse.click(vak!.x + vak!.width * 0.25, vak!.y + vak!.height / 2);
      const zes = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 + 6 * 3_600_000);
      const klok = `${String(zes.getUTCHours()).padStart(2, '0')}:00`;
      expect(await laadBlad.locator('[data-laden-tot="tijd"]').getAttribute('aria-pressed')).toBe('true');
      expect(await laadBlad.locator('[data-laden-tot="tijd"]').textContent()).toBe(`Tot ${klok}`);
      expect(await balk.locator('.eind-t').textContent()).toBe(`tot ${klok}`);
      await laadBlad.locator('[data-laden-stroom="1"]').click();
      await laadBlad.locator('[data-laden-tot="pct"]').click();
      expect(await laadBlad.locator('.tot-pct b').textContent()).toBe('75%');
      await laadBlad.locator('[data-laden-pct="5"]').click();
      expect(await laadBlad.locator('[data-laden-pct="5"]').isDisabled()).toBe(true);
      await laadBlad.locator('[data-laden-zet]').click();
      await expect.poll(() => ladenGestuurd.length).toBe(2);
      expect(ladenGestuurd[1]).toEqual({ auto: 'tesla', stroomA: 9, tot: 'pct', pct: 80 });
      await expect.poll(() => laadBlad.count()).toBe(0);
      await expect.poll(() => regel.textContent()).toContain('Met de hand · 9 A tot 80%');
      await regel.click();
      await laadBlad.locator('[data-laden-terug]').click();
      await expect.poll(() => ladenGestuurd.length).toBe(3);
      expect(ladenGestuurd[2]).toEqual({ auto: 'tesla', terug: true });
      await expect.poll(() => regel.textContent()).toContain('De laadpaal kiest zelf · 5 A');
      // Het advies onder de auto: zon met de ruimte op de zekering, en de goedkoopste uren met hoe ver hij komt.
      const adviesAuto = p.locator('#tel .advies');
      expect(await adviesAuto.locator('.zon').textContent()).toContain('Met 8 A in plaats van 5 A laadt hij sneller, nog steeds op zon. Er blijft 16 A over op je zekering van 3 × 25 A.');
      expect(await adviesAuto.locator('.goedkoop').textContent()).toMatch(/Goedkoopst morgen \d\d:00–\d\d:00.*€ 0,14 per kWh, de helft van nu\. Genoeg om tot 80% te laden, voor ongeveer € 4,60\./s);
      // De wand scrolt nooit (besluit 104): rechts de laadpaal op drie fasen en zoveel beurten als er passen.
      const wand = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
      await wand.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const w = await wand.newPage();
      await w.goto(`${baseUrl}/auto.html`);
      await expect.poll(() => w.locator('#wand .beurten .beurt').count(), { timeout: 10_000 }).toBeGreaterThan(0);
      expect(await w.evaluate('(() => { const r = document.querySelector("[data-rechts]"); return r.scrollHeight <= r.clientHeight + 1; })()')).toBe(true);
      // Op de wand staat Laden als rij in de kaart van de laadpaal (besluit 262).
      expect(await w.locator('#wand .ladenrij').textContent()).toContain('Laden');
      // Het blad met de balk van de dag past op de wand zonder te scrollen (besluit 279).
      await w.locator('#wand .ladenrij').click();
      await w.locator('[data-ladenlaag] .dagbalk').waitFor();
      expect(await w.evaluate('(() => { const r = document.querySelector("[data-ladenlaag] .laadblad"); const b = r.getBoundingClientRect(); return r.scrollHeight <= r.clientHeight + 1 && b.bottom <= innerHeight + 1 && b.top >= -1; })()')).toBe(true);
      if (process.env.HEMS_PAGE_SHOT) await w.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-wand-laden.png') });
      await w.locator('[data-laden-sluit].sluit').click();
      // Links de auto met het advies eronder, ook zonder te scrollen.
      await expect.poll(() => w.locator('#wand .advies > div').count()).toBe(2);
      expect(await w.evaluate('(() => { const h = document.querySelector("[data-held]"); return h.scrollHeight <= h.clientHeight + 1; })()')).toBe(true);
      expect(await w.locator('#wand .instellen').getAttribute('href')).toBe('toevoegen.html#auto');
      await wand.close();
      // Met evcc in huis (besluit 278): het blad zet de stand van evcc, met een eind, en daarna weer Zon.
      ladenEvcc = 'pv';
      await p.reload();
      await expect.poll(() => regel.textContent(), { timeout: 10_000 }).toContain('evcc · Zon');
      await regel.click();
      await laadBlad.waitFor();
      expect(await laadBlad.locator('[data-laden-stand]').allTextContents()).toEqual(['Uit', 'Zon', 'Min + zon', 'Snel']);
      expect(await laadBlad.locator('[data-laden-stand="now"]').getAttribute('aria-pressed')).toBe('true');
      expect(await laadBlad.textContent()).toContain('Koppel je de auto los, dan zet SunArc evcc weer op Zon.');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-auto-evcc.png') });
      await laadBlad.locator('[data-laden-tot="uur"]').click();
      await laadBlad.locator('[data-laden-zetstand]').click();
      await expect.poll(() => ladenGestuurd.length).toBe(4);
      expect(ladenGestuurd[3]).toEqual({ auto: 'tesla', stand: 'now', tot: 'uur' });
      await expect.poll(() => regel.textContent()).toContain('Met de hand · Snel tot');
      await regel.click();
      await laadBlad.locator('[data-laden-terug]').click();
      await expect.poll(() => ladenGestuurd.length).toBe(5);
      expect(ladenGestuurd[4]).toEqual({ auto: 'tesla', terug: true });
      ladenEvcc = null;
      await p.reload();
      await expect.poll(() => regel.textContent(), { timeout: 10_000 }).toContain('De laadpaal kiest zelf');
      // In het menu licht Apparaten op; de weg terug gaat daarheen.
      expect(await p.locator('#tabs [aria-current="page"]').count()).toBe(1);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-auto.png'), fullPage: true });
      // Bij Apparaten: de kaart van de auto, met de batterij ernaast; een tik op de auto opent de pagina Auto, Instellen zijn blad (ronde Energie).
      await p.goto(`${baseUrl}/apparaten.html#auto`);
      const autoKaart = p.locator('#tel [data-lading="auto"]');
      await expect.poll(() => autoKaart.locator('a.kaartlink').getAttribute('href')).toBe('auto.html#tesla');
      expect(await autoKaart.locator('button.instel').getAttribute('data-vrij')).toBe('laden:tesla');
      await expect.poll(() => autoKaart.textContent()).toContain('Tesla Model 3');
      expect(await autoKaart.textContent()).toContain('280 km bereik');
      expect(await p.locator('#tel [data-lading="batterij"]').textContent()).toContain('Levert aan het huis');
      await expect.poll(() => autoKaart.evaluate((el) => el.getBoundingClientRect().top < el.ownerDocument.documentElement.clientHeight && el.getBoundingClientRect().bottom > 0)).toBe(true);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-apparaten-auto.png') });
      await p.goto(`${baseUrl}/thuis.html`);

      // Zonder auto en deurbel: die kaarten staan er niet, en worden niet aangeboden.
      extraOpslag = { batterij: extraOpslag!.batterij, auto: null, autos: [] };
      extraDeurbel = null;
      extraOprit = false;
      expect((await zet(STANDAARD_TEL)).ok).toBe(true);
      await p.reload();
      await p.locator('#tel [data-aanpassen]').click();
      await p.locator('#tel [data-kaart-erbij]').click();
      const blad = p.locator('[data-kiesblad]');
      await blad.locator('[data-erbij="batterij"]').waitFor();
      expect(await blad.locator('[data-erbij="maand"]').count()).toBe(1);
      expect(await blad.locator('[data-erbij="auto"]').count()).toBe(0);
      expect(await blad.locator('[data-erbij="deurbel"]').count()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      extraDeurbel = null;
      extraOprit = false;
      await zet(STANDAARD_TEL);
      await context.close();
    }
  }, 60_000);

  /*
   * Meldingen op je telefoon (besluit 183, schets Instellingen-Tel-Meldingen):
   * bij Jij, met de vier soorten, de telefoon, de nachtrust en een proefmelding.
   */
  it('kiest bij Jij welke meldingen naar je telefoon gaan (besluit 183)', async () => {
    const meldingen = async () => ((await (await fetch(`${baseUrl}/api/voorkeuren`)).json()) as { tel: { meldingen: Record<string, unknown> } }).tel.meldingen;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const bewonersWas = bewonersStore.current;
    await bewonersStore.save(voegToe(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, null, Date.now()));
    try {
      await p.goto(`${baseUrl}/jij.html`);
      const regel = p.locator('#tel a[href="jij.html#meldingen"]');
      await expect.poll(() => regel.textContent()).toContain('Naar Pixel 8');
      await regel.click();
      await p.locator('#tel h1', { hasText: 'Meldingen op je telefoon' }).waitFor();
      expect(await p.locator('#tel .terugje').textContent()).toBe('‹ Profiel');
      // Standaard: rook en de regeling aan, de rest uit.
      const schakel = (k: string) => p.locator(`#tel [data-melding="${k}"]`);
      expect(await schakel('rook').getAttribute('aria-checked')).toBe('true');
      expect(await schakel('regeling').getAttribute('aria-checked')).toBe('true');
      expect(await schakel('onderhoud').getAttribute('aria-checked')).toBe('false');
      await schakel('onderhoud').click();
      await expect.poll(async () => (await meldingen())['onderhoud']).toBe(true);
      // Een andere telefoon, en een andere nachtrust.
      await p.locator('#tel [data-melding-telefoon]').selectOption('d-ipad');
      await expect.poll(async () => (await meldingen())['telefoon']).toBe('d-ipad');
      await p.locator('#tel [data-melding-tijd="van"]').fill('22:30');
      await expect.poll(async () => (await meldingen())['van']).toBe('22:30');
      // Een proefmelding.
      const voor = proefmeldingen.length;
      await p.locator('#tel [data-proef]').click();
      await expect.poll(() => p.locator('#tel [data-proef-zin]').textContent()).toBe('Verstuurd naar Pixel 8.');
      expect(proefmeldingen.length).toBe(voor + 1);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-meldingen.png'), fullPage: true });
      expect(fouten).toEqual([]);
    } finally {
      await fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl }, body: JSON.stringify({ plek: 'tel', meldingen: { onderhoud: false, telefoon: null, van: '23:00' } }) });
      await bewonersStore.save(bewonersWas);
      await context.close();
    }
  }, 60_000);

  /*
   * De integratie neerzetten voor wie geen HACS heeft (besluit 184): een knop
   * bij Sleutel voor de assistent, en daarna "herstart Home Assistant".
   */
  it('zet de integratie in Home Assistant met een knop, voor wie geen HACS heeft (besluit 184)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    integratieNu = { kan: true, staat: 'nee', versie: null, nieuw: VERSIE, oud: 'nee', geladen: null, toegevoegd: null };
    try {
      await p.goto(`${baseUrl}/toegang.html#assistent`);
      const knop = p.locator('#wand [data-integratie]');
      await knop.waitFor();
      // Geen YAML meer in de uitleg.
      expect(await p.locator('#wand [data-vorm]').textContent()).not.toMatch(/secrets\.yaml|rest_command|configuration\.yaml/);
      // Adres en sleutel ingeklapt (2 november 2026): met de add-on niet nodig.
      expect(await p.locator('#wand [data-sleutel]').isVisible()).toBe(false);
      await knop.click();
      await p.locator('#wand [data-vorm]', { hasText: 'neergezet door de add-on' }).waitFor();
      expect(await p.locator('#wand [data-vorm]').textContent()).toContain('Herstart Home Assistant');
      // Via HACS: de add-on blijft eraf.
      integratieNu = { kan: true, staat: 'anders', versie: VERSIE, nieuw: VERSIE, oud: 'nee', geladen: VERSIE, toegevoegd: false };
      await p.reload();
      await p.locator('#wand [data-vorm]', { hasText: 'via HACS' }).waitFor();
      expect(await p.locator('#wand [data-integratie]').count()).toBe(0);
      // Geladen maar nog niet toegevoegd (22 oktober 2026): zeg wat er nog moet.
      expect(await p.locator('#wand [data-vorm]').textContent()).toContain('Nog niet toegevoegd');
      // Toegevoegd: het deel blijft (besluit 407, eerst verdween het, 227), zodat adres en sleutel te vinden blijven,
      // bijvoorbeeld om de integratie opnieuw in te stellen.
      integratieNu = { ...integratieNu, toegevoegd: true };
      await p.reload();
      await p.locator('#wand [data-delen] .deel').first().waitFor();
      await expect.poll(() => p.locator('#wand [data-delen] .deel[href="#koppeling"]').count()).toBe(1);
      expect(await p.locator('#wand [data-delen] .deel[href="#koppeling"]').textContent()).toContain('gekoppeld');
      await p.goto(`${baseUrl}/toegang.html#koppeling`);
      await p.locator('#wand [data-sleutel]').waitFor({ state: 'attached' });
      expect((await p.locator('#wand [data-sleutel]').textContent())?.length ?? 0).toBeGreaterThan(10);
      expect(fouten).toEqual([]);
    } finally {
      integratieNu = { kan: true, staat: 'nee', versie: null, nieuw: VERSIE, oud: 'nee', geladen: null, toegevoegd: null };
      await context.close();
    }
  }, 60_000);

  /*
   * Apparaten in ontwerp 2 (besluit 104; schets Wand-Apparaten): de droger die
   * klaarstaat met "klaar voor" (besluit 101), de vaatwasser die gevonden is
   * maar niet op zon staat, en waar de stroom nu heen gaat.
   */
  for (const [stand, viewport] of [
    ['wand', { width: 1340, height: 800 }],
    ['telefoon', { width: 390, height: 844 }],
  ] as const) {
    it(`toont Apparaten van ontwerp 2 op de ${stand}`, async () => {
      const context = await browser.newContext({ viewport, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/apparaten.html`);
      const z = stand === 'wand' ? '#wand' : '#tel';
      // Op de telefoon staat elke soort dicht (stap 4), met het aantal: eerst Witgoed en Klimaat open.
      if (stand !== 'wand') {
        expect(await p.locator('#tel [data-vouw="klimaat"] .tal').textContent()).toMatch(/^\d+$/);
        await p.locator('#tel [data-vouw="witgoed"]').click();
        await p.locator('#tel [data-vouw="klimaat"]').click();
      }
      const droger = p.locator(`${z} .app`, { hasText: 'Droger' });
      await droger.waitFor();
      await p.locator(`${z} .app`, { hasText: 'Vaatwasser' }).filter({ hasText: 'Niet op zon' }).waitFor();
      await p.locator(`${z} [data-zonchip] .kop-3`).waitFor();
      // In soorten (besluit 293): de rij bovenaan noemt Klimaat en Witgoed, en elke soort heeft een kop.
      await p.locator(`${z} [data-soorten] [data-naar="klimaat"]`).waitFor();
      expect(await p.locator(`${z} [data-soorten] [data-naar="witgoed"]`).count()).toBe(1);
      // De rij schuift alleen zijwaarts: niets steekt eronder uit om omhoog of omlaag te schuiven.
      expect(await p.evaluate<{ y: string; over: number }>(`(() => { const el = document.querySelector('${z} [data-soorten]'); return { y: getComputedStyle(el).overflowY, over: el.scrollHeight - el.clientHeight }; })()`)).toEqual({ y: 'hidden', over: 0 });
      expect(await p.locator(`${z} .soort[data-soort="witgoed"] h2`).textContent()).toContain('Witgoed');
      // Het nu (besluit 140): elk klimaatapparaat als kaart naar zijn kamer, en geen grafiek van de dag meer.
      const klimaatKaart = p.locator(`${z} .app:has(a.kaartlink[href^="kamer.html#"])`);
      await klimaatKaart.first().waitFor();
      expect(await klimaatKaart.first().textContent()).toMatch(/Vandaag/);
      expect(await p.locator(`${z} [data-dag]`).count()).toBe(0);
      // De navigatie wijst Apparaten aan.
      expect(await p.locator(`${stand === 'wand' ? '#balk' : '#tabs'} [aria-current="page"]`).textContent()).toBe('Apparaten');
      if (stand === 'wand') {
        expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight && document.scrollingElement.scrollWidth <= innerWidth')).toBe(true);
        // Alles binnen de wand: de body scrolt niet, dus wat eronder valt is gewoon weg.
        const wand = await p.locator('#wand').boundingBox();
        const onder = await p.locator('#wand [data-zonchip]').boundingBox();
        expect(onder && wand && onder.y + onder.height <= wand.y + wand.height + 1).toBe(true);
      } else {
        expect(await p.evaluate('document.scrollingElement.scrollWidth <= innerWidth')).toBe(true);
      }
      // Uiterlijk klaar kiest de bewoner in het blad van de droger (besluit 238), en terug naar geen haast.
      const blad = p.locator('[data-hand] .hand-blad');
      await droger.click();
      await blad.locator('h2', { hasText: 'Droger' }).waitFor();
      expect(await blad.locator('.hand-tijd b').textContent()).toBe('Geen haast');
      await blad.locator('[data-wg-stap="1"]').click();
      expect(await blad.locator('.hand-tijd span').textContent()).toMatch(/uiterlijk om \d\d:\d\d/);
      await blad.locator('[data-wg-bewaar]').click();
      await expect.poll(() => Object.keys(uitstel.readyBy)).toEqual(['droger']);
      // Terug naar geen haast: de bovenste stap, en bewaren.
      await droger.click();
      await blad.locator('[data-wg-stap="1"]').waitFor();
      while (await blad.locator('[data-wg-stap="-1"]').isEnabled()) await blad.locator('[data-wg-stap="-1"]').click();
      expect(await blad.locator('.hand-tijd b').textContent()).toBe('Geen haast');
      await blad.locator('[data-wg-bewaar]').click();
      await expect.poll(() => uitstel.readyBy).toEqual({});
      expect(fouten).toEqual([]);
      await context.close();
    }, 30_000);
  }

  /*
   * Een open blad van witgoed volgt de droger (besluit 413): was hij klaar toen je
   * het opende en staat hij daarna klaar, dan komt de tijdkiezer erin, zonder sluiten.
   */
  it('laat een open blad van de droger meegaan als hij van klaar naar klaargezet gaat (besluit 413)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let klaargezet = false;
    await context.route((url) => url.pathname === '/api/state', async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: Record<string, unknown> };
      const nu = Date.now();
      const stappen = [1, 2, 3].map((u) => ({ waarde: `0${u}:00`, klaarMs: nu + u * 3_600_000, beginMs: nu + u * 1_800_000, tekst: `0${u}:00` }));
      const droger = klaargezet
        ? { id: 'droger', naam: 'Droger', stand: 'would_start', kop: 'Klaargezet · zou nu starten', zin: 'SunArc zou hem nu starten.', klaarVoor: null, uiterlijk: '15:00', duurMin: null, restMin: null, klaarSindsMs: null, kanKiezen: true, keuzes: [], stappen }
        : { id: 'droger', naam: 'Droger', stand: 'running', kop: 'Klaar · draait nog tegen kreuken', zin: 'Klaar.', klaarVoor: null, uiterlijk: null, duurMin: null, restMin: null, klaarSindsMs: nu - 600_000, kanKiezen: false, keuzes: [], stappen: [] };
      await route.fulfill({ response: r, json: { ...j, bewoner: { ...j.bewoner, uitstelbaar: [droger] } } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/apparaten.html`);
    const droger = p.locator('#wand .app', { hasText: 'Droger' });
    await droger.waitFor();
    await droger.click();
    const blad = p.locator('[data-hand] .hand-blad');
    await blad.getByText('draait nog tegen kreuken').waitFor();
    expect(await blad.locator('.hand-tijd').count()).toBe(0);
    // Hij staat nu klaar: het blad blijft open en krijgt de tijdkiezer.
    klaargezet = true;
    await p.evaluate(`dispatchEvent(new Event('voorbeeldklok'))`);
    await blad.locator('.hand-tijd').waitFor({ timeout: 10_000 });
    expect(await blad.locator('.hand-tijd b').textContent()).toBe('Geen haast');
    expect(await blad.textContent()).toContain('Klaargezet');
    // Een gekozen tijd blijft staan als de pagina opnieuw ververst.
    await blad.locator('[data-wg-stap="1"]').click();
    expect(await blad.locator('.hand-tijd b').textContent()).toBe('01:00');
    await p.evaluate(`dispatchEvent(new Event('voorbeeldklok'))`);
    await p.waitForTimeout(800);
    expect(await blad.locator('.hand-tijd b').textContent()).toBe('01:00');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Besluit 420: de kaart van een draaiende droger op Thuis opent zijn blad bij Apparaten › Witgoed, ook als daar
   * het laatst een andere soort open stond; die bewaarde keuze blijft.
   */
  it('opent vanaf de kaart van de droger zijn blad bij Witgoed (besluit 420)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-apparaten-soort', 'licht');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname === '/api/state', async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: Record<string, unknown> };
      const droger = { id: 'droger', naam: 'Droger', stand: 'running', kop: 'Draait', zin: 'Draait.', klaarVoor: null, uiterlijk: null, duurMin: 90, restMin: 40, klaarSindsMs: null, kanKiezen: false, keuzes: [], stappen: [] };
      await route.fulfill({ response: r, json: { ...j, bewoner: { ...j.bewoner, uitstelbaar: [droger] } } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      const kaart = p.locator('#wand [data-apparaatkaart]');
      await kaart.getByText('Droger').waitFor({ timeout: 10_000 });
      expect(await kaart.getAttribute('href')).toBe('apparaten.html#wg-droger');
      await kaart.click();
      await p.waitForURL(/apparaten\.html#wg-droger$/);
      await p.locator('#wand [data-naar="witgoed"][aria-pressed="true"]').waitFor({ timeout: 10_000 });
      await p.locator('[data-hand] .hand-blad').getByText('Droger').first().waitFor({ timeout: 10_000 });
      expect(await p.evaluate("localStorage.getItem('sc-apparaten-soort')")).toBe('licht');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * Een huis zonder panelen (besluit 416): witgoed start op tijd, niet op zon. De kaart
   * zegt Start op tijd, het blad Begint om, en een machine die nog niet in de lijst staat
   * zegt wat hij doet en dat SunArc hem op tijd kan starten, in plaats van alleen zijn naam.
   */
  it('zegt bij witgoed in een huis zonder panelen op tijd in plaats van op zon (besluit 416)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-huissoort', JSON.stringify({ meter: true, zon: false }));
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname === '/api/site', async (route) => {
      const r = await route.fetch();
      await route.fulfill({ response: r, json: { ...((await r.json()) as object), zonMeter: false } });
    });
    await context.route((url) => url.pathname === '/api/state', async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: Record<string, unknown> };
      const nu = Date.now();
      const stappen = [1, 2].map((u) => ({ waarde: `0${u}:00`, klaarMs: nu + u * 3_600_000, beginMs: nu + u * 1_800_000, tekst: `0${u}:00` }));
      const droger = { id: 'droger', naam: 'Droger', stand: 'waiting', kop: 'Klaargezet · wacht', zin: 'Hij begint om 15:00.', klaarVoor: null, uiterlijk: '15:00', duurMin: null, restMin: null, klaarSindsMs: null, kanKiezen: true, keuzes: [], stappen };
      await route.fulfill({ response: r, json: { ...j, bewoner: { ...j.bewoner, uitstelbaar: [droger] } } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/apparaten.html`);
    const droger = p.locator('#wand .app', { hasText: 'Droger' });
    await droger.locator('.label.zon').waitFor({ timeout: 10_000 });
    expect(await droger.locator('.label.zon').textContent()).toBe('Start op tijd');
    // De vaatwasser staat niet in de lijst: wat hij doet, en de weg om hem op tijd te laten starten.
    const vaatwasser = p.locator('#wand .app.niet', { hasText: 'Vaatwasser' });
    await vaatwasser.locator('.wg-regel').waitFor({ timeout: 10_000 });
    expect(await vaatwasser.locator('.wg-regel').textContent()).toBe('Laat SunArc hem op tijd starten ›');
    expect(await vaatwasser.textContent()).not.toContain('op zon');
    await droger.click();
    const blad = p.locator('[data-hand] .hand-blad');
    await blad.locator('.hand-tijd').waitFor({ timeout: 10_000 });
    expect(await blad.locator('.hand-tijd .getal span').textContent()).toBe('Begint om 15:00');
    await p.keyboard.press('Escape');
    await vaatwasser.click();
    await blad.getByText('Dan start SunArc hem op tijd, ook zonder panelen.').waitFor({ timeout: 10_000 });
    expect(await blad.textContent()).not.toContain('Niet op zon');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De rondleiding (besluit 139, 144 en 217): dertien stops op de echte pagina's en
   * dan Klaar, de eerste keer vanzelf, daarna achter het vraagteken op Thuis.
   */
  it('loopt de rondleiding langs alle tabbladen en een kamer, en daarna achter het vraagteken', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    await p.goto(`${baseUrl}/thuis.html`);
    const kaart = p.locator('.rl-kaart');
    const volgende = async (kop: string, naam: string) => {
      await kaart.filter({ hasText: kop }).waitFor({ timeout: 10_000 });
      await p.waitForTimeout(450);
      await shot(naam);
      await kaart.locator('[data-rl-volgende]').click();
    };
    /** Het licht en de kaart liggen niet over elkaar (besluit 396): de kaart staat naast, boven of onder wat oplicht. */
    const losVanLicht = async () => {
      const [k, g] = await Promise.all([kaart.boundingBox(), p.locator('.rl-gat:not(.leeg)').boundingBox()]);
      if (!k || !g || g.width < 2) return;
      const over = Math.min(k.x + k.width, g.x + g.width) - Math.max(k.x, g.x) > 4 && Math.min(k.y + k.height, g.y + g.height) - Math.max(k.y, g.y) > 4;
      expect(over, `kaart ${JSON.stringify(k)} over het licht ${JSON.stringify(g)}`).toBe(false);
    };
    /** Is het doel te groot, dan houdt het licht op onder een hele rij (besluit 398): geen kaart half erin. */
    const geenHalveKaart = async () => {
      const g = await p.locator('.rl-gat:not(.leeg)').boundingBox();
      if (!g) return;
      const half = await p.evaluate(
        `[...document.querySelectorAll('.glas')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.top > ${g.y} + 4 && r.top < ${g.y + g.height} - 4 && r.bottom > ${g.y + g.height} + 4).length`,
      );
      expect(half, `kaarten half in het licht ${JSON.stringify(g)}`).toBe(0);
    };
    await volgende('Dit is je huis', 'rl-1');
    // De strook en de stand (besluit 396), als ze er staan.
    for (const kop of ['Wat SunArc doet', 'De stand']) {
      await p.waitForTimeout(700);
      if ((await kaart.locator('h2').textContent()) === kop) {
        await losVanLicht();
        await volgende(kop, `rl-${kop.split(' ').pop()}`);
      }
    }
    await volgende('Tik op een kamer', 'rl-2');
    await p.waitForURL(/kamer\.html$/);
    await kaart.filter({ hasText: 'Eén tik zet het terug' }).waitFor();
    await volgende('De kamer van dichtbij', 'rl-3');
    await p.waitForURL(/thuis\.html$/);
    await volgende('Hoe voelt het?', 'rl-4');
    await p.waitForURL(/vandaag\.html$/);
    // Vandaag, gisteren en morgen in één stop.
    await volgende('Vandaag, gisteren en morgen', 'rl-5');
    await p.waitForURL(/tedoen\.html$/);
    await kaart.filter({ hasText: 'een taak die het huis zelf doet' }).waitFor();
    await losVanLicht();
    await volgende('Wat er te doen is', 'rl-7');
    await p.waitForURL(/apparaten\.html$/);
    await kaart.filter({ hasText: 'Wat elk apparaat nu doet' }).waitFor();
    await p.waitForTimeout(700);
    await losVanLicht();
    await geenHalveKaart();
    await volgende('Wat elk apparaat nu doet', 'rl-8');
    await p.waitForURL(/opbrengst\.html$/);
    await kaart.filter({ hasText: 'sluipverbruik' }).waitFor();
    await volgende('Al je energie', 'rl-9');
    await p.waitForURL(/assistent\.html$/);
    await volgende('Vraag het je huis', 'rl-10');
    await p.waitForURL(/thuis\.html$/);
    await volgende('De bel', 'rl-11');
    // Een probleem melden (Ricardo 11-12): de knop in de balk.
    await volgende('Meld een probleem', 'rl-melden');
    await p.waitForURL(/instellingen\.html$/);
    await kaart.filter({ hasText: 'App en bewoners' }).waitFor();
    await p.waitForTimeout(700);
    await losVanLicht();
    await geenHalveKaart();
    await volgende('Het tandwiel', 'rl-12');
    await p.waitForURL(/huis-kan\.html$/);
    await volgende('Hoe ver het huis is', 'rl-13');
    await p.waitForURL(/thuis\.html$/);
    await kaart.filter({ hasText: 'Klaar' }).locator('[data-rl-klaar]').waitFor();
    await shot('rl-klaar');
    await kaart.locator('[data-rl-klaar]').click();
    await kaart.waitFor({ state: 'detached' });
    expect(await p.evaluate('localStorage.getItem("sc-rondleiding-gezien")')).toBe('2');
    // Gezien: na herladen niet vanzelf, wel achter het vraagteken; Escape stopt.
    await p.reload();
    await p.locator('#wand [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor();
    await p.waitForTimeout(900);
    expect(await kaart.count()).toBe(0);
    await p.locator('#wand [data-uitleg]').click();
    await kaart.filter({ hasText: 'Dit is je huis' }).waitFor();
    await p.keyboard.press('Escape');
    await kaart.waitFor({ state: 'detached' });
    // Op de telefoon: de kaart over de breedte, binnen het scherm.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#tel [data-uitleg]').click();
    await kaart.filter({ hasText: 'Dit is je huis' }).waitFor();
    // Op de telefoon zonder de kleur van een kamer (F21): die is daar niet te zien.
    expect(await kaart.textContent()).not.toContain('blauw koelt');
    await volgende('Dit is je huis', 'rl-tel-1');
    await p.waitForTimeout(700);
    const vak = (await kaart.boundingBox())!;
    expect(vak.x).toBeGreaterThanOrEqual(0);
    expect(vak.x + vak.width).toBeLessThanOrEqual(390);
    await losVanLicht();
    await shot('rl-tel-2');
    await p.keyboard.press('Escape');
    // Een hele pagina op de telefoon (besluit 396): van boven opgelicht, de kaart eronder, niet erover.
    for (const pagina of ['instellingen.html', 'opbrengst.html']) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.waitForTimeout(600);
      await p.evaluate('rondleiding.start()');
      await kaart.waitFor({ timeout: 10_000 });
      await p.waitForTimeout(700);
      // Bij Energie licht iets op (eerst zocht hij de stroomtekening, die op de telefoon niet in beeld staat).
      expect(await p.locator('.rl-gat:not(.leeg)').count()).toBe(1);
      await losVanLicht();
      const k = (await kaart.boundingBox())!;
      expect(k.y + k.height).toBeLessThanOrEqual(844);
      await shot(`rl-tel-${pagina.split('.')[0]}`);
      await p.keyboard.press('Escape');
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 90_000);

  /*
   * Het blad Vernieuwd (besluit 396, kwaliteitsronde 3 blok 9): één keer voor wie de app het laatst op 0.178.2 zag. Eerst
   * de getallen, dan wat het meest beter werd, dan Alles staat er nog met de rondleiding voorop. Wie de oude
   * rondleiding zag, krijgt de nieuwe: hier gekozen, of na Sla over de keer daarna vanzelf.
   */
  it('toont na 0.178.2 één keer het blad Vernieuwd, met de rondleiding als keuze (besluit 396)', async () => {
    const telling = tellingSinds(NIEUW, VERNIEUWD_SINDS);
    for (const scherm of [{ naam: 'wand', viewport: { width: 1280, height: 800 } }, { naam: 'tel', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]) {
      const { naam, ...opties } = scherm;
      const context = await browser.newContext({ ...opties, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.addInitScript((sinds) => {
        if (sessionStorage.getItem('al')) return;
        sessionStorage.setItem('al', '1');
        localStorage.setItem('sc-versie-gezien', sinds);
        localStorage.setItem('sc-rondleiding-gezien', '1');
      }, VERNIEUWD_SINDS);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const shot = async (wat: string) => {
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-vn-${naam}-${wat}.png`) });
      };
      await p.goto(`${baseUrl}/thuis.html`);
      const blad = p.locator('[data-vernieuwd]');
      await blad.locator('[data-vn-blad="start"]').waitFor({ timeout: 10_000 });
      // De rondleiding wacht op het blad, en de lijst van Wat is er nieuw komt niet.
      expect(await p.locator('.rl-kaart').count()).toBe(0);
      expect(await p.locator('[data-nieuwpop]').count()).toBe(0);
      const cijfers = (await blad.locator('[data-vn-cijfers] b').allTextContents()).map((x) => Number(x.replace(/\D/g, '')));
      expect(cijfers).toEqual([telling.versies, telling.nieuwOfBeter, telling.opgelost]);
      // Het blad past: op de wand binnen het scherm, op de telefoon zonder dat de tekst scrolt.
      const past = async () => {
        await p.waitForTimeout(600);
        const b = (await blad.locator('.vn-blad').boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(naam === 'wand' ? 800 : 844);
        expect(await p.evaluate<boolean>("(() => { const t = document.querySelector('.vn-tekst'); return t.scrollHeight <= t.clientHeight + 1; })()")).toBe(true);
      };
      await past();
      await shot('start');
      await blad.locator('[data-vn-volgende]').click();
      await blad.locator('[data-vn-blad="beter"]').waitFor();
      expect(await blad.locator('[data-vn-tegels] li').count()).toBe(9);
      expect(await blad.textContent()).toContain(`Sinds ${VERNIEUWD_SINDS}`);
      expect(await blad.locator('.vn-rest').textContent()).toContain(`${telling.opgelost} fouten opgelost`);
      await past();
      await shot('beter');
      await blad.locator('[data-vn-volgende]').click();
      // De koppeling alleen als die bijgewerkt moet worden.
      if (await blad.locator('[data-vn-blad="koppeling"]').count()) await blad.locator('[data-vn-volgende]').click();
      await blad.locator('[data-vn-blad="verder"]').waitFor();
      expect(await blad.locator('[data-vn-keuze="rondleiding"]').getAttribute('aria-checked')).toBe('true');
      // Het laatste blad: de knop begint de rondleiding.
      expect(await blad.locator('[data-vn-volgende]').textContent()).toBe('Begin de rondleiding');
      await past();
      await shot('verder');
      if (naam === 'wand') {
        await blad.locator('[data-vn-volgende]').click();
        await p.locator('.rl-kaart', { hasText: 'Dit is je huis' }).waitFor({ timeout: 10_000 });
        expect(await blad.count()).toBe(0);
      } else {
        // Op de telefoon: terug naar het begin en Sla over. De keer daarna komt de rondleiding vanzelf.
        await blad.locator('[data-vn-vorige]').click();
        await blad.locator('[data-vn-vorige]').click();
        if (await blad.locator('[data-vn-blad="beter"]').count()) await blad.locator('[data-vn-vorige]').click();
        await blad.locator('[data-vn-sluit]').click();
        expect(await blad.count()).toBe(0);
        expect(await p.locator('.rl-kaart').count()).toBe(0);
        await p.reload();
        await p.locator('.rl-kaart', { hasText: 'Dit is je huis' }).waitFor({ timeout: 10_000 });
        await p.waitForTimeout(1600);
        expect(await blad.count()).toBe(0);
      }
      expect(fouten).toEqual([]);
      await context.close();
    }

  }, 120_000);

  /*
   * Gisteren bij Vandaag (30 november 2026): het lezen van een hele dag kan lang
   * duren. De pagina reageert meteen en zegt dat hij laadt, niet dat er niets
   * gebeurde. Blijft hij open na middernacht, dan haalt hij de nieuwe dag op.
   */
  it('zegt bij Gisteren dat hij laadt, en haalt na middernacht de nieuwe dag op (30 november 2026)', async () => {
    for (const { blok, ...scherm } of [{ blok: '#wand', viewport: { width: 1280, height: 800 } }, { blok: '#tel', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]) {
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      let laatLos: () => void = () => {};
      let poort = new Promise<void>((klaar) => (laatLos = klaar));
      let gevraagd = 0;
      let dagenVerder = 0;
      await p.route(`${baseUrl}/api/vandaag**`, async (route) => {
        const gisteren = route.request().url().includes('dag=gisteren');
        if (gisteren) gevraagd += 1;
        const r = await route.fetch();
        const j = (await r.json()) as { vanMs: number; totMs: number };
        if (gisteren) await poort;
        await route.fulfill({ response: r, json: { ...j, vanMs: j.vanMs + dagenVerder * 86_400_000, totMs: j.totMs + dagenVerder * 86_400_000 } });
      });
      try {
        await p.goto(`${baseUrl}/vandaag.html`);
        const inhoud = p.locator(blok);
        await inhoud.locator('[data-dag="gisteren"]').first().waitFor({ timeout: 10_000 });
        await expect.poll(() => inhoud.textContent()).not.toContain('Even laden');
        await inhoud.locator('[data-dag="gisteren"]').first().click();
        // Meteen op Gisteren, ook als er ondertussen opnieuw getekend wordt.
        await inhoud.locator('[data-dag="gisteren"][aria-pressed="true"]').first().waitFor({ timeout: 2_000 });
        await p.evaluate(`dispatchEvent(new Event('standwissel'))`);
        await inhoud.getByText('Even laden').first().waitFor({ timeout: 2_000 });
        expect(await inhoud.textContent()).not.toContain('Er gebeurde nog niets');
        // Nog eens tikken vraagt het niet nog eens.
        await inhoud.locator('[data-dag="gisteren"]').first().click();
        expect(gevraagd).toBe(1);
        laatLos();
        await expect.poll(() => inhoud.textContent(), { timeout: 5_000 }).not.toContain('Even laden');

        // De pagina blijft open tot na middernacht: gisteren is dan een andere dag.
        poort = Promise.resolve();
        dagenVerder = 1;
        await p.evaluate(`dispatchEvent(new Event('voorbeeldklok'))`);
        await expect.poll(() => gevraagd, { timeout: 5_000 }).toBe(2);
        // Dezelfde dag nog eens verversen vraagt het niet opnieuw.
        await expect.poll(() => inhoud.textContent(), { timeout: 5_000 }).not.toContain('Even laden');
        const ververst = p.waitForResponse((x) => x.url().endsWith('/api/vandaag'));
        await p.evaluate(`dispatchEvent(new Event('voorbeeldklok'))`);
        await ververst;
        await p.waitForTimeout(300);
        expect(gevraagd).toBe(2);
        expect(fouten).toEqual([]);
      } finally {
        laatLos();
        await context.unrouteAll({ behavior: 'ignoreErrors' });
        await p.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    }
  }, 90_000);

  /*
   * Vandaag, de mengvorm (besluit 405; schets Wand-Vandaag-Samen): de kamers als
   * warmtelinten met een tijdschuif, een klein huis en het verhaal van een kamer.
   * Gisteren, Vandaag en Morgen zetten de schuif; een vinger sleept hem, een tik
   * op een kamer zet hem open. De wand scrolt niet.
   */
  for (const [stand, scherm] of [
    ['wand', { viewport: { width: 1340, height: 800 } }],
    ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ] as const) {
    it(`toont Vandaag als warmtelinten op de ${stand}, met de schuif en de kamers (besluit 405)`, async () => {
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      // De logboeken van de test zijn van september: twee kamers met metingen erbij, en wat het model verwacht.
      const kamersIn = (vanMs: number) => [
        { zoneId: 'kamer-a', naam: 'Woonkamer', goed: { vanC: 20, totC: 25 }, kwartieren: Array.from({ length: 96 }, (_, i) => (vanMs + i * 900_000 <= Date.now() ? 20 + Math.sin(i / 9) : null)) },
        { zoneId: 'kamer-b', naam: 'Badkamer', goed: { vanC: null, totC: null }, kwartieren: Array.from({ length: 96 }, (_, i) => (vanMs + i * 900_000 <= Date.now() ? 18.5 + Math.cos(i / 7) / 2 : null)) },
        // Een kamer met alleen een meter (besluit 406).
        { zoneId: 'kamer:hal', naam: 'Hal', kamer: true, goed: { vanC: null, totC: null }, kwartieren: Array.from({ length: 96 }, (_, i) => (vanMs + i * 900_000 <= Date.now() ? 17.5 : null)) },
      ];
      await context.route(`${baseUrl}/api/vandaag**`, async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as { vanMs: number };
        await route.fulfill({ response: r, json: { ...j, zones: kamersIn(j.vanMs) } });
      });
      await context.route(`${baseUrl}/api/vooruit`, (route) => {
        const vanMs = Math.floor(Date.now() / 900_000) * 900_000;
        // Tot morgen 09:00, zoals de dienst (in UTC, zoals de browser hier): na middernacht anders te kort voor Morgen.
        const n = Math.round((Math.floor(Date.now() / 86_400_000) * 86_400_000 + 33 * 3_600_000 - vanMs) / 900_000) + 1;
        const zone = (id: string, naam: string, c: number) => ({ id, naam, reeks: Array.from({ length: n }, (_, i) => c - i * 0.01), kaal: Array.from({ length: n }, (_, i) => c - i * 0.02), aan: [{ vanMs: vanMs + 4 * 3_600_000, totMs: vanMs + 5 * 3_600_000, soort: 'verwarmt' }], verwarmt: { id: 'cv', naam: 'Cv', perUur: 0.3 }, koelt: null, doel: Array.from({ length: n }, () => 20) });
        // De hal verwarmt zoals gewoonlijk, met een cv die SunArc niet ziet.
        const hal = { ...zone('kamer:hal', 'Hal', 17.5), kamer: true, verwarmt: null, doel: Array.from({ length: n }, () => null), aan: [{ vanMs: vanMs + 2 * 3_600_000, totMs: vanMs + 4 * 3_600_000, soort: 'gewoonlijk' }] };
        return route.fulfill({ json: { vanMs, totMs: vanMs + (n - 1) * 900_000, zones: [zone('kamer-a', 'Woonkamer', 20.5), zone('kamer-b', 'Badkamer', 18.5), hal] } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/vandaag.html`);
      const z = stand === 'wand' ? '#wand' : '#tel';
      const linten = p.locator(`${z} [data-linten]`);
      await linten.locator('.kamerknop').first().waitFor({ timeout: 10_000 });
      const wanneer = p.locator(`${z} [data-wanneer]`);
      expect(await wanneer.textContent()).toMatch(/^Nu, \d\d:\d\d$/);
      expect(await p.locator(`${z} [data-verhaal] .vh-zin`).count()).toBe(1);
      if (stand === 'wand') {
        expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
        const midden = (await p.locator('#wand .midden').boundingBox())!;
        const wand = (await p.locator('#wand').boundingBox())!;
        expect(midden.y + midden.height).toBeLessThanOrEqual(wand.y + wand.height + 1);
        expect(await p.locator('#wand [data-huis] path').count()).toBeGreaterThan(0);
        // Buiten staat onder het huis, niet erdoorheen (besluit 420).
        const buiten = (await p.locator('#wand .klein-huis [data-buiten]').boundingBox())!;
        const kamersOnder = await p.locator('#wand [data-huis]').evaluate((svg) => Math.max(...[...svg.querySelectorAll('path')].map((x) => x.getBoundingClientRect().bottom)));
        expect(buiten.y).toBeGreaterThanOrEqual(kamersOnder - 1);
      } else {
        expect(await p.evaluate<number>('document.documentElement.scrollWidth')).toBeLessThanOrEqual(390);
      }

      // Een kamer kiezen: op de wand met een tik op zijn lint, op de telefoon in de balk.
      const knoppen = linten.locator('.kamerknop');
      if ((await knoppen.count()) > 1) {
        const tweede = (await knoppen.nth(1).getAttribute('data-kamer'))!;
        if (stand === 'wand') await knoppen.nth(1).locator('text').first().click();
        else await p.locator(`#tel [data-kamers] [data-kamer="${tweede}"]`).click();
        await expect.poll(() => linten.locator(`.kamerknop[data-kamer="${tweede}"]`).getAttribute('aria-pressed')).toBe('true');
      }

      // De hal heeft alleen een meter: hij staat er ook, verwarmt zoals gewoonlijk in zachter wit, en SunArc regelt er niets.
      const hal = linten.locator('.kamerknop[data-kamer="kamer:hal"]');
      expect(await hal.count()).toBe(1);
      if (stand === 'wand') await hal.locator('text').first().click();
      else await p.locator('#tel [data-kamers] [data-kamer="kamer:hal"]').click();
      await expect.poll(() => hal.getAttribute('aria-pressed')).toBe('true');
      expect(await linten.locator('rect[fill="rgba(238, 243, 247, 0.45)"]').count()).toBeGreaterThan(0);
      expect(await p.locator(`${z} [data-verhaal]`).textContent()).toContain('alleen een meter');
      // Onder de linten nog maar wit en violet, en een regel die de kleuren uitlegt.
      const legenda = (await p.locator(`${z} [data-legenda]`).textContent()) ?? '';
      for (const woord of ['gemeten', 'verwacht', 'draaide', 'gewoonlijk', 'SunArc zou aanzetten']) expect(legenda).toContain(woord);
      expect(legenda).toMatch(/\d+°.*\d+°/);
      // De open kamer heeft een ladder (besluit 414): een schaal met hele graden, en rechts zakt het per uur, niet in dagen.
      expect(await linten.locator('linearGradient[id^="ladder-"]').count()).toBe(1);
      expect(await linten.locator('text.doel-t').allTextContents()).toEqual(expect.arrayContaining([expect.stringMatching(/^\d+°$/)]));
      expect(await p.locator(`${z} [data-verhaal] .vh-stats`).textContent()).toMatch(/per uur zonder (verwarming|koelen)|afkoelen, leert nog/);
      expect(await p.locator(`${z} [data-verhaal] .vh-stats`).textContent()).not.toContain('dagen');
      const stroken = await linten.evaluate((el) => [...el.querySelectorAll('rect[height="4"], rect[height="6"]')].map((r) => r.getAttribute('fill')));
      expect(stroken.filter((f) => f !== '#B7B0FF' && !String(f).startsWith('rgba(238, 243, 247') && f !== '#fff')).toEqual([]);

      // Slepen met een vinger, naar links: de schuif staat dan eerder vandaag.
      const vak = (await linten.boundingBox())!;
      const y = vak.y + vak.height * 0.2;
      if (stand === 'telefoon') {
        const cdp = await context.newCDPSession(p);
        const raak = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        await raak('touchStart', vak.x + vak.width * 0.5);
        for (let i = 1; i <= 8; i++) await raak('touchMove', vak.x + vak.width * (0.5 - i * 0.04));
        await raak('touchEnd', 0);
      } else {
        await p.mouse.move(vak.x + vak.width * 0.6, y);
        await p.mouse.down();
        for (let i = 1; i <= 8; i++) await p.mouse.move(vak.x + vak.width * (0.6 - i * 0.04), y);
        await p.mouse.up();
      }
      await expect.poll(() => wanneer.textContent()).toMatch(/^\d\d:\d\d$|^Morgen \d\d:\d\d$|^Nu, /);

      // Morgen: de schuif op de ochtend, verwacht; Vandaag weer op nu. De dienst
      // rekent in de tijdzone van het huis, de browser hier in UTC: het uur verschilt.
      await p.locator(`${z} [data-dag="morgen"]`).click();
      await expect.poll(() => wanneer.textContent()).toMatch(/^Morgen 0\d:30$/);
      expect(await p.locator(`${z} [data-dag="morgen"]`).getAttribute('aria-pressed')).toBe('true');
      // Terug naar middernacht (besluit 418): staat er Morgen in de kop, dan licht ook de tab Morgen op.
      for (let i = 0; i < 40; i++) {
        await linten.dispatchEvent('keydown', { key: 'ArrowLeft', bubbles: true });
        // De pagina tekent gebundeld: na het tekenen de kop en de tab in één keer lezen.
        const [kop, morgen] = await p.evaluate<[string, string | null]>(`new Promise((klaar) => requestAnimationFrame(() => requestAnimationFrame(() => klaar([
          document.querySelector('${z} [data-wanneer]').textContent,
          document.querySelector('${z} [data-dag="morgen"]').getAttribute('aria-pressed'),
        ]))))`);
        expect(morgen, kop).toBe(kop.startsWith('Morgen') ? 'true' : 'false');
      }
      // Hoe weet SunArc dit blijft open als de pagina opnieuw tekent (besluit 418).
      const hoe = p.locator(`${z} [data-verhaal] details[data-hoe]`);
      if (await hoe.count()) {
        await hoe.locator('summary').click();
        await p.evaluate(`dispatchEvent(new Event('standwissel'))`);
        expect(await hoe.getAttribute('open')).not.toBeNull();
        await hoe.locator('summary').click();
      }
      await p.locator(`${z} [data-dag="vandaag"]`).click();
      await expect.poll(() => wanneer.textContent()).toMatch(/^Nu, /);
      // Gisteren: dezelfde linten een dag eerder.
      await p.locator(`${z} [data-dag="gisteren"]`).click();
      await expect.poll(() => wanneer.textContent(), { timeout: 8_000 }).toMatch(/^Gisteren 1\d:00$/);
      expect(await p.locator(`${stand === 'wand' ? '#balk' : '#tabs'} [aria-current="page"]`).textContent()).toBe('Vandaag');
      expect(fouten).toEqual([]);
      await context.close();
    }, 30_000);
  }

  /*
   * Veel kamers op de wand (besluit 411): de dichte kamers worden korte rijen met naam en graden,
   * zonder "tik voor meer"; geen tekst loopt in een andere, en de open kamer houdt zijn ruimte.
   */
  it('zet op de wand elf kamers onder elkaar zonder dat de teksten in elkaar lopen (besluit 411)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const namen = ['Woonkamer', 'Hal', 'Toilet', 'Trap', 'Trapkast', 'Badkamer', 'Overloop', 'Inloopkast', 'Voorzolder', 'Werkkamer zolder', 'Overloop zolder'];
    await context.route(`${baseUrl}/api/vandaag**`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { vanMs: number };
      const zones = namen.map((naam, k) => ({ zoneId: `kamer-${k}`, naam, goed: { vanC: 19, totC: 23 }, kwartieren: Array.from({ length: 96 }, (_, i) => (j.vanMs + i * 900_000 <= Date.now() ? 18 + k * 0.3 + Math.sin(i / 8) / 2 : null)) }));
      await route.fulfill({ response: r, json: { ...j, zones } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/vandaag.html`);
    const linten = p.locator('#wand [data-linten]');
    await expect.poll(() => linten.locator('.kamerknop').count(), { timeout: 10_000 }).toBe(11);
    const meet = () =>
      linten.evaluate((svg) => {
        type Vak = { getBBox(): { x: number; y: number; width: number; height: number } };
        const vakken = [...svg.querySelectorAll('.kamerknop text')].map((t) => (t as unknown as Vak).getBBox()).filter((b) => b.x < 150 && b.width > 0);
        let botsen = 0;
        for (let i = 0; i < vakken.length; i++)
          for (let j = i + 1; j < vakken.length; j++) {
            const [a, b] = [vakken[i]!, vakken[j]!];
            if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1) botsen++;
          }
        const open = svg.querySelector('.kamerknop[aria-pressed="true"] rect') as unknown as Vak | null;
        const tik = [...svg.querySelectorAll('.kamerknop text.sub')].filter((t) => t.textContent === 'tik voor meer').length;
        return { botsen, open: open?.getBBox().height ?? 0, tik };
      });
    const eerst = await meet();
    expect(eerst.botsen).toBe(0);
    expect(eerst.tik).toBe(0);
    expect(eerst.open).toBeGreaterThan(170);
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    // Een korte rij openen: die kamer krijgt de ruimte, de rest blijft kort.
    await linten.locator('.kamerknop[data-kamer="kamer-9"] text').first().click();
    await expect.poll(() => linten.locator('.kamerknop[data-kamer="kamer-9"]').getAttribute('aria-pressed')).toBe('true');
    const daarna = await meet();
    expect(daarna.botsen).toBe(0);
    expect(daarna.open).toBeGreaterThan(170);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Zo klopte de verwachting bij Energie (besluit 405, eerder op Vandaag bij Gisteren, besluit 137): de regel bij
   * Je panelen opent een blad met per dag gestippeld wat verwacht werd en vol wat er kwam.
   */
  for (const [stand, scherm] of [
    ['wand', { viewport: { width: 1340, height: 800 } }],
    ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ] as const) {
    it(`opent bij Energie op de ${stand} het blad Zo klopte de verwachting (besluit 405)`, async () => {
      // Zelf de meters zetten: welke test ze eerder bewaart, hangt af van hoe de vier delen vallen.
      if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.route((url) => url.pathname === '/api/opbrengst', async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as Record<string, unknown>;
        const zon = j['zon'] ?? { opgewektKwh: 10, zelfKwh: 6, terugKwh: 4, besteDag: null };
        await route.fulfill({ response: r, json: { ...j, zon, geschat: false, verwacht: { verwachtKwh: 12, werkelijkKwh: 10, dagen: 3 } } });
      });
      await context.route((url) => url.pathname === '/api/weer', async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as Record<string, unknown>;
        const terugblik = [
          { datum: '2026-09-03', verwachtKwh: 4, werkelijkKwh: 3.5 },
          { datum: '2026-09-02', verwachtKwh: 2, werkelijkKwh: 2.6 },
          { datum: '2026-09-01', verwachtKwh: 5, werkelijkKwh: 4 },
        ];
        await route.fulfill({ response: r, json: { ...j, terugblik, geleerd: { dagen: 3, factor: 1.1 } } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/opbrengst.html`);
      const knop = p.locator('[data-klopte-open]:visible');
      await knop.waitFor({ timeout: 10_000 });
      expect(await knop.textContent()).toContain('Zo klopte de verwachting');
      await knop.click();
      const blad = p.locator('[data-klopteblad]');
      await blad.locator('.klopte .dag').first().waitFor({ timeout: 8_000 });
      expect(await blad.locator('.klopte .dag').count()).toBe(3);
      // Oudste links.
      expect(await blad.locator('.klopte .dag').first().getAttribute('aria-label')).toBe('di 1: 5,0 kWh verwacht, 4,0 kWh opgewekt');
      expect(await blad.textContent()).toContain('10% hoger');
      if (stand === 'wand') {
        const vak = (await blad.locator('.hand-vel').boundingBox())!;
        expect(vak.y + vak.height).toBeLessThanOrEqual(801);
      }
      await p.keyboard.press('Escape');
      await expect.poll(() => p.locator('[data-klopteblad]').count()).toBe(0);
      expect(fouten).toEqual([]);
      await context.close();
    }, 30_000);
  }

  /*
   * Opbrengst in ontwerp 2 (schetsen Wand-Opbrengst en Opbrengst): de cijfers,
   * of de weg naar de meters, en wisselen van periode.
   */
  it('toont Opbrengst van ontwerp 2, en wisselt van periode', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    await p.locator('#wand [data-titel]').filter({ hasNotText: 'Even laden' }).waitFor();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    await p.locator('#wand [data-soort="jaar"]').click();
    await p.locator('#wand [data-soort="jaar"][aria-pressed="true"]').waitFor();
    // Vergelijken, en een tik op een staaf zegt wat erin zit.
    const vergelijk = p.locator('#wand [data-blik="vergelijk"]');
    if (await vergelijk.count()) {
      await vergelijk.click();
      await p.locator('#wand [data-blik="vergelijk"][aria-pressed="true"]').waitFor();
      await p.locator('#wand [data-staaf]').first().click();
      await p.locator('#wand .detail').filter({ hasNotText: 'Tik op een staaf' }).waitFor();
    }
    expect(await p.locator('#balk [aria-current="page"]').textContent()).toBe('Energie');
    expect(fouten).toEqual([]);
    await context.close();
  }, 20_000);

  /*
   * De assistent in ontwerp 2 (schets Wand-Assistent): een vraag uit het adres
   * wordt meteen gesteld, en de knoppen stellen een volgende.
   */
  it('stelt de vraag uit het adres meteen, praat, en vraagt of het nog iets kan doen (besluit 141)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const shot = async (naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    // Het begin: een begroeting en vragen die nu ergens over gaan.
    await p.goto(`${baseUrl}/assistent.html`);
    await p.locator('#wand [data-zegt]', { hasText: /Waarmee kan ik je helpen\?|Wat kan ik voor je doen\?|Zeg het maar\./ }).waitFor({ timeout: 10_000 });
    await p.locator('#wand [data-sug]').first().waitFor();
    expect(await p.locator('#wand [data-sug]').count()).toBeGreaterThanOrEqual(3);
    expect(await p.locator('#wand [data-suggesties]').textContent()).not.toMatch(/de beneden|de Beneden/);
    await shot('as-begin');
    // Een vraag uit het adres: hij praat, met de woorden die meekomen; Stop maakt het af.
    await p.goto(`${baseUrl}/assistent.html#nu`);
    await p.locator('#wand .jij', { hasText: 'Wat doe je nu?' }).waitFor({ timeout: 10_000 });
    await p.locator('body[data-stand="praat"]').waitFor();
    await shot('as-praat');
    await p.locator('#wand [data-stop]').click();
    await p.locator('#wand .klein-zegt', { hasText: 'Kan ik je nog ergens mee helpen?' }).waitFor();
    // Een vervolgvraag, en dan "Nee, dank je".
    await p.locator('#wand [data-sug]').first().click();
    await p.locator('body[data-stand="praat"]').waitFor();
    await p.locator('#wand [data-stop]').click();
    await p.locator('#wand [data-eerder]', { hasText: 'Wat doe je nu?' }).waitFor();
    // Geen ruwe codes bij de feiten.
    expect(((await p.locator('#wand .feiten').textContent().catch(() => '')) ?? '').replace(/kWh|kW/g, '')).not.toMatch(/[a-z][A-Z]|_/);
    await shot('as-verder');
    await p.locator('#wand [data-nee]').click();
    await p.locator('#wand [data-zegt]', { hasText: /als je me nodig hebt|als er iets is/ }).waitFor();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 40_000);

  /* Een vraag in eigen woorden (besluit 115): over de app komt er een knop bij. */
  /*
   * De inrichting van een kamer (besluit 119): elke soort, in drie breedtes,
   * met en zonder apparaten, op een gewone etage en onder het dak. De tekening
   * geeft met `controle` elk meubel en apparaat als blok; geen meubel mag door
   * een apparaat, een ander meubel, een muur of het dak.
   */
  it('laat de zon ook van de garage stromen als er op het huis en de garage panelen liggen (issue 151)', async () => {
    const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/manifest.webmanifest`);
    await p.setContent(`<!doctype html><body><script src="${baseUrl}/kit/iconen.js"></script><script src="${baseUrl}/kit/huis-basis.js"></script><script src="${baseUrl}/kit/huis-kamers.js"></script><script src="${baseUrl}/kit/huis-buiten.js"></script><script src="${baseUrl}/kit/huis-tuin.js"></script><script src="${baseUrl}/kit/huis-route.js"></script><script src="${baseUrl}/kit/huis.js"></script></body>`);
    await p.waitForFunction('window.huis != null');
    const telling = await p.evaluate(() => {
      const w = globalThis as unknown as { huis: { svg: (m: unknown, o: unknown) => string } };
      const etages = [{ naam: 'bg', kamers: [{ id: 'w', naam: 'Woonkamer', gewicht: 1, inrichting: 'woonkamer', apparaten: [] }] }, { naam: 'dak', dak: true, kamers: [] }];
      const tel = (zon: Record<string, number>, garage: Record<string, unknown>) => {
        const svg = w.huis.svg({ tijd: 'dag', etages, zon: { aandeel: 0.8, ...zon }, garage, stromen: [{ van: 'zon', naar: 'huis', sterkte: 0.8 }] }, { breedte: 700, hoogte: 520 });
        return (svg.match(/class="sc-stroom"/g) ?? []).length;
      };
      return {
        allebei: tel({ panelen: 8 }, { panelen: 6 }),
        achterEnGarage: tel({ panelen: 0, panelenLinks: 8 }, { panelen: 6 }),
        alleenHuis: tel({ panelen: 8 }, {}),
        alleenGarage: tel({ panelen: 0 }, { panelen: 6 }),
      };
    });
    await context.close();
    expect(fouten).toEqual([]);
    expect(telling).toEqual({ allebei: 2, achterEnGarage: 2, alleenHuis: 1, alleenGarage: 1 });
  });

  it('richt elke soort kamer in zonder dat een meubel ergens doorheen steekt', async () => {
    const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/manifest.webmanifest`);
    await p.setContent(`<!doctype html><body style="margin:0;background:#0b1424"><div id="uit" style="display:grid;grid-template-columns:repeat(2,700px)"></div><script src="${baseUrl}/kit/iconen.js"></script><script src="${baseUrl}/kit/huis-basis.js"></script><script src="${baseUrl}/kit/huis-kamers.js"></script><script src="${baseUrl}/kit/huis-buiten.js"></script><script src="${baseUrl}/kit/huis-tuin.js"></script><script src="${baseUrl}/kit/huis-route.js"></script><script src="${baseUrl}/kit/huis.js"></script></body>`);
    await p.waitForFunction('window.huis != null');
    type Blok = { kamer?: string; wat: string; soort?: string; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; ruimte: [number, number]; plafond?: number };
    const uitkomst = await p.evaluate(() => {
      const w = globalThis as unknown as { huis: { svg: (m: unknown, o: unknown) => string }; document: { getElementById: (id: string) => { innerHTML: string } } };
      const soorten = ['woonkamer', 'woonkeuken', 'keuken', 'eetkamer', 'slaapkamer', 'kinderkamer', 'logeerkamer', 'badkamer', 'toilet', 'hal', 'werkkamer', 'wasruimte', 'berging', 'leeg'];
      const apparaten = [
        [],
        [{ soort: 'radiator', aan: false }, { soort: 'lamp', aan: true, x: 0.35 }],
        [{ soort: 'airco', aan: true, naam: 'a' }, { soort: 'lamp', aan: false, x: 0.35 }, { soort: 'lamp', aan: false, x: 0.72 }],
        [{ soort: 'cv', aan: true }, { soort: 'radiator', aan: true }],
      ];
      const kamer = (soort: string, i: number, gewicht: number, apps: unknown[]) => ({ id: `${soort}-${i}`, naam: soort, gewicht, inrichting: soort, temp: '20,0°', apparaten: apps });
      const per: Record<string, unknown[]> = {};
      const html: string[] = [];
      for (const soort of soorten) {
        const model = {
          tijd: 'dag',
          etages: [
            { naam: 'bg', kamers: [kamer(soort, 0, 0.55, apparaten[0]!), kamer(soort, 1, 1.0, apparaten[1]!), kamer(soort, 2, 1.4, apparaten[2]!)] },
            { naam: 'e1', kamers: [kamer(soort, 3, 1.4, apparaten[3]!), kamer(soort, 4, 0.8, [{ soort: 'droger', aan: true }])] },
            // Ook een zolderkamer tegen de buitenmuur met een radiator (21 oktober 2026).
            { naam: 'dak', dak: true, kamers: [kamer(soort, 7, 0.8, apparaten[1]!), kamer(soort, 5, 1, apparaten[2]!), kamer(soort, 6, 1, apparaten[1]!)] },
          ],
        };
        const svg = w.huis.svg(model, { breedte: 700, hoogte: 520, meubels: true, controle: true });
        html.push(svg);
        const desc = /<desc class="sc-controle">(.*?)<\/desc>/s.exec(svg)?.[1] ?? '[]';
        per[soort] = JSON.parse(desc.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
      }
      // Eén verdieping zonder dak erboven: een hal zonder trap.
      const plat = w.huis.svg({ tijd: 'dag', zonderDak: true, etages: [{ naam: 'bg', kamers: [kamer('hal', 9, 1, [])] }] }, { breedte: 700, hoogte: 520, meubels: true, controle: true });
      const vlak = JSON.parse((/<desc class="sc-controle">(.*?)<\/desc>/s.exec(plat)?.[1] ?? '[]').replace(/&quot;/g, '"'));
      // Ingezoomd op één etage zegt de pagina zelf dat er een etage boven is.
      const los = w.huis.svg({ tijd: 'dag', zonderDak: true, etages: [{ naam: 'bg', erBoven: true, kamers: [kamer('hal', 8, 1, [])] }] }, { breedte: 700, hoogte: 520, meubels: true, controle: true });
      const metTrap = JSON.parse((/<desc class="sc-controle">(.*?)<\/desc>/s.exec(los)?.[1] ?? '[]').replace(/&quot;/g, '"'));
      w.document.getElementById('uit').innerHTML = html.map((x) => `<div style="width:700px;height:520px">${x}</div>`).join('');
      return { per, vlak, metTrap };
    });
    const overlap = (a: Blok, b: Blok, marge = 0.01) =>
      a.x0 < b.x1 - marge && b.x0 < a.x1 - marge && a.y0 < b.y1 - marge && b.y0 < a.y1 - marge && a.z0 < b.z1 - marge && b.z0 < a.z1 - marge;
    const problemen: string[] = [];
    for (const [soort, lijst] of Object.entries(uitkomst.per) as [string, Blok[]][]) {
      const meubels = lijst.filter((b) => b.wat === 'meubel');
      const apps = lijst.filter((b) => b.wat === 'apparaat');
      if (soort !== 'leeg' && meubels.length === 0) problemen.push(`${soort}: geen enkel meubel`);
      if (soort === 'leeg' && meubels.length > 0) problemen.push('leeg: toch meubels');
      for (const m of meubels) {
        const naam = `${m.kamer} (${m.x0.toFixed(2)}–${m.x1.toFixed(2)})`;
        if (m.x0 < m.ruimte[0] - 1e-6 || m.x1 > m.ruimte[1] + 1e-6) problemen.push(`${naam}: door de zijmuur`);
        if (m.y0 < -1e-6 || m.y1 > 1.5 + 1e-6) problemen.push(`${naam}: buiten de kamer`);
        if (m.plafond != null && m.z1 > m.plafond + 1e-6) problemen.push(`${naam}: door het plafond of dak`);
        for (const a of apps) {
          // Een trap mag onder een hanglamp door: die hangt in het trapgat.
          if (a.kamer !== m.kamer || (a.soort === 'lamp' && soort === 'hal')) continue;
          if (overlap(m, a)) problemen.push(`${naam}: door ${a.soort}`);
        }
        for (const n of meubels) if (n !== m && n.kamer === m.kamer && overlap(m, n) && m.x0 <= n.x0) problemen.push(`${naam}: door een ander meubel`);
      }
    }
    // Een radiator onder het dak steekt er niet doorheen (21 oktober 2026).
    for (const [soort, lijst] of Object.entries(uitkomst.per) as [string, Blok[]][]) {
      for (const a of lijst.filter((b) => b.wat === 'apparaat' && b.soort === 'radiator' && b.plafond != null)) {
        if (a.z1 > a.plafond! + 1e-6) problemen.push(`${soort}: de radiator in ${a.kamer} steekt door het dak`);
      }
    }
    // Een airco hangt nooit voor het raam (besluit 131).
    for (const [soort, lijst] of Object.entries(uitkomst.per) as [string, Blok[]][]) {
      for (const a of lijst.filter((b) => b.wat === 'apparaat' && b.soort === 'airco')) {
        for (const r of lijst.filter((b) => b.wat === 'raam' && b.kamer === a.kamer)) {
          if (a.y0 < 0.3 && a.x0 < r.x1 && r.x0 < a.x1 && a.z0 < r.z1 && r.z0 < a.z1) problemen.push(`${soort}: de airco in ${a.kamer} hangt voor het raam`);
        }
      }
    }
    expect(problemen).toEqual([]);
    // Witgoed maakt een wasruimte; een hal zonder etage erboven heeft geen trap.
    expect((uitkomst.per['slaapkamer'] as Blok[]).some((b) => b.kamer === 'slaapkamer-4' && b.wat === 'meubel' && b.x1 - b.x0 > 0.5)).toBe(false);
    expect((uitkomst.vlak as Blok[]).filter((b) => b.wat === 'meubel')).toEqual([]);
    expect((uitkomst.metTrap as Blok[]).filter((b) => b.wat === 'meubel').length).toBeGreaterThan(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT, fullPage: true });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /* Een open keuken met zones (22 oktober 2026): de keuken staat onder de zone die Keuken heet, ook rechts. */
  it('zet bij een open keuken de keuken onder de zone Keuken en de zithoek onder de andere', async () => {
    const p = await browser.newPage();
    await p.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await p.goto(`${baseUrl}/manifest.webmanifest`);
    await p.setContent(`<!doctype html><body><script src="${baseUrl}/kit/iconen.js"></script><script src="${baseUrl}/kit/huis-basis.js"></script><script src="${baseUrl}/kit/huis-kamers.js"></script><script src="${baseUrl}/kit/huis-buiten.js"></script><script src="${baseUrl}/kit/huis-tuin.js"></script><script src="${baseUrl}/kit/huis-route.js"></script><script src="${baseUrl}/kit/huis.js"></script></body>`);
    await p.waitForFunction('window.huis != null');
    const midden = await p.evaluate(() => {
      const w = globalThis as unknown as { huis: { svg: (m: unknown, o: unknown) => string } };
      return [['Zithoek', 'Keuken'], ['Keuken', 'Zithoek']].map((zones) => {
        const svg = w.huis.svg({ tijd: 'dag', etages: [{ naam: 'bg', kamers: [{ id: 'beneden', naam: 'Beneden', gewicht: 1.4, inrichting: 'woonkeuken', zones, apparaten: [] }] }] }, { breedte: 700, hoogte: 520, meubels: true, controle: true });
        const blokken = JSON.parse((/<desc class="sc-controle">(.*?)<\/desc>/s.exec(svg)?.[1] ?? '[]').replace(/&quot;/g, '"')) as { wat: string; deel?: string; x0: number; x1: number }[];
        const van = (deel: string) => {
          const m = blokken.filter((b) => b.wat === 'meubel' && b.deel === deel);
          return m.reduce((s, b) => s + (b.x0 + b.x1) / 2, 0) / m.length;
        };
        return { keuken: van('keuken'), zithoek: van('woonkamer') };
      });
    });
    expect(midden[0]!.keuken).toBeGreaterThan(midden[0]!.zithoek);
    expect(midden[1]!.keuken).toBeLessThan(midden[1]!.zithoek);
    await p.context().close();
  });

  it('beantwoordt een getypte vraag, met een knop naar de pagina', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/assistent.html#typ`);
    const veld = p.locator('#wand [data-vrij] input');
    await expect.poll(() => p.evaluate('document.activeElement?.closest("#wand [data-vrij]") != null')).toBe(true);
    await veld.fill('Waar vul ik de prijzen in?');
    await veld.press('Enter');
    await p.locator('#wand .jij', { hasText: 'Waar vul ik de prijzen in?' }).waitFor();
    await p.locator('#wand [data-stop]').click();
    const knop = p.locator('#wand .verder a', { hasText: 'Naar Contract en prijzen' });
    await knop.waitFor();
    expect(await knop.getAttribute('href')).toBe('energie.html#prijzen');
    expect(await veld.inputValue()).toBe('');
    // Niets herkend: voorbeelden om op te tikken.
    await veld.fill('banaan');
    await veld.press('Enter');
    await p.locator('#wand [data-stop]').click();
    await p.locator('#wand [data-sug]', { hasText: 'Waar vul ik de prijzen in?' }).click();
    await p.locator('#wand [data-stop]').click();
    await p.locator('#wand .verder a', { hasText: 'Naar Contract en prijzen' }).waitFor();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
    expect(fouten).toEqual([]);
    await context.close();
  }, 20_000);

  /*
   * Meelopen met de stem van het huis (19 november 2026): Chrome op een
   * Android-telefoon meldde de tijd van het geluid niet, en de tekst bleef grijs
   * tot de stem klaar was. Ook dan loopt hij mee.
   */
  it('laat de tekst meelopen met de stem, ook als de browser de tijd van het geluid niet meldt', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL', isMobile: true, hasTouch: true });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/stem?**`, (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: Buffer.alloc(2000) }));
    await context.route(`${baseUrl}/api/stem`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ stem: 'tts.proef', taal: 'nl-NL', bron: 'huis', spreek: 'huis', verstaan: true }) }),
    );
    // Het geluid speelt vijf seconden, maar de tijd blijft op 0 staan, zoals Chrome op Android.
    await context.addInitScript(`
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get: () => 0, set: () => {}, configurable: true });
      Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get: () => 3.5, configurable: true });
      HTMLMediaElement.prototype.play = function () {
        setTimeout(() => this.onended?.(new Event('ended')), 5000);
        return Promise.resolve();
      };
    `);
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/assistent.html#nu`);
    const woorden = p.locator('#tel [data-zegt] .w');
    await expect.poll(() => woorden.count()).toBeGreaterThan(5);
    const totaal = await woorden.count();
    // Halverwege: een deel wit, niet alles en niet niets.
    await expect.poll(() => p.locator('#tel [data-zegt] .w.al').count(), { timeout: 4000 }).toBeGreaterThan(1);
    expect(await p.locator('#tel [data-zegt] .w.al').count()).toBeLessThan(totaal);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT });
    expect(fouten).toEqual([]);
    await context.close();
  }, 20_000);

  /*
   * De stem in de hand van de test: het geluid, de meter en de stem van het
   * apparaat doen alleen iets als de test het zegt. Zo hangt de volgorde niet
   * af van hoe snel de computer is of welke stemmen erop staan.
   */
  const stemInDeHand = async (spreek: 'huis' | 'apparaat', voorlezen = true) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL', isMobile: true, hasTouch: true });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/stem`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ stem: 'tts.proef', taal: 'nl-NL', bron: 'huis', spreek, verstaan: true }) }),
    );
    // Een vast antwoord, zodat voorlezen altijd even lang duurt.
    await context.route(`${baseUrl}/api/vraag?**`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ vraag: 'nu', antwoord: 'Het is nu overal goed, en er hoeft vandaag niets te gebeuren.' }) }),
    );
    await context.addInitScript(`
      localStorage.setItem('sc-voorlezen', '${voorlezen ? 'aan' : 'uit'}');
      const proef = (window.proef = { gelezen: 0, geluid: null, speelt: null, weigert: null, uitingen: [] });
      window.AudioContext = class {
        state = 'running';
        destination = {};
        resume() { return Promise.resolve(); }
        createMediaElementSource() { return { connect() {} }; }
        createAnalyser() { return { frequencyBinCount: 64, connect() {}, getByteFrequencyData(d) { proef.gelezen++; d.fill(120); } }; }
      };
      Object.defineProperty(HTMLMediaElement.prototype, 'src', { get: () => '', set: () => {}, configurable: true });
      HTMLMediaElement.prototype.play = function () {
        proef.geluid = this;
        return new Promise((ok, mis) => {
          proef.speelt = ok;
          proef.weigert = (naam) => mis(new DOMException('proef', naam));
        });
      };
      window.SpeechSynthesisUtterance = class { constructor(tekst) { this.text = tekst; } };
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: { speaking: false, cancel() {}, resume() {}, getVoices: () => [{ name: 'Proef', lang: 'nl-NL', localService: true }], speak: (u) => proef.uitingen.push(u) },
      });
      window.beelden = async (n) => { for (let i = 0; i < n; i++) await new Promise((ok) => requestAnimationFrame(ok)); };
    `);
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/assistent.html#nu`);
    return { context, p, fouten, stand: () => p.evaluate<string>('document.body.dataset.stand') };
  };

  it('stapt over op de stem van het apparaat als het geluid wegvalt, met één animatie en één stem', async () => {
    // Het geluid speelt al als het wegvalt: de animatie bij het geluid moet stoppen.
    const a = await stemInDeHand('huis');
    await expect.poll(() => a.p.evaluate('proef.geluid != null')).toBe(true);
    await a.p.evaluate('proef.speelt()');
    await expect.poll(() => a.p.evaluate<number>('proef.gelezen')).toBeGreaterThan(2);
    // Zolang het geluid speelt, loopt de tekst ermee mee; het meldt hier geen tijd, zoals Chrome op Android.
    const wit = () => a.p.locator('#tel [data-zegt] .w.al').count();
    await expect.poll(wit).toBeGreaterThan(0);
    const naWegvallen = await a.p.evaluate<number>(`(async () => {
      proef.geluid.onerror(new Event('error'));
      const voor = proef.gelezen;
      await beelden(5);
      return proef.gelezen - voor;
    })()`);
    // De stem van het apparaat meldt zelf waar hij is. Loopt de oude animatie mee, dan komen er woorden bij.
    await a.p.evaluate("proef.uitingen[0].onboundary({ name: 'word', charIndex: 4 })");
    const bijGrens = await wit();
    await a.p.waitForTimeout(2500);
    const later = await wit();
    const stemmen = await a.p.evaluate<number>('proef.uitingen.length');
    // Het geluid dat wegviel kan zich nog melden; de stem van het apparaat praat dan nog.
    await a.p.evaluate("(async () => { proef.geluid.onended(new Event('ended')); await beelden(3); })()");
    const naEindeGeluid = await a.stand();
    await a.p.evaluate('(async () => { proef.uitingen[0].onend(); await beelden(3); })()');
    const naEindeStem = await a.stand();
    await a.context.close();

    // Een bron die niet kan, meldt zich twee keer: bij het geluid zelf en bij play().
    const b = await stemInDeHand('huis');
    await expect.poll(() => b.p.evaluate('proef.geluid != null')).toBe(true);
    const bijTweeMeldingen = await b.p.evaluate<number>(`(async () => {
      proef.weigert('NotSupportedError');
      proef.geluid.onerror(new Event('error'));
      await beelden(3);
      return proef.uitingen.length;
    })()`);
    await b.context.close();

    expect({ fouten: [...a.fouten, ...b.fouten], naWegvallen, erbij: later - bijGrens, stemmen, naEindeGeluid, naEindeStem, bijTweeMeldingen }).toEqual({
      fouten: [],
      naWegvallen: 0,
      erbij: 0,
      stemmen: 1,
      naEindeGeluid: 'praat',
      naEindeStem: 'verder',
      bijTweeMeldingen: 1,
    });
    expect(bijGrens).toBeGreaterThan(0);
  }, 30_000);

  it('laat een gestopt of afgelopen antwoord niet doorwerken in wat daarna komt', async () => {
    // Gestopt voor het geluid begon: de browser meldt dat play() is afgebroken, en dan blijft het stil.
    const a = await stemInDeHand('huis');
    await expect.poll(() => a.p.evaluate('proef.geluid != null')).toBe(true);
    await a.p.locator('#tel [data-stop]').click();
    const naStoppen = await a.p.evaluate<number>("(async () => { proef.weigert('AbortError'); await beelden(3); return proef.uitingen.length; })()");
    // Nog een keer: het geluid heeft zijn meter nog, en het einde hoort bij dit antwoord.
    await a.p.evaluate('proef.geluid = null');
    await a.p.locator('#tel [data-kern]').click();
    await expect.poll(() => a.p.evaluate('proef.geluid != null')).toBe(true);
    const tweedeMetMeter = await a.p.evaluate<boolean>('(async () => { proef.gelezen = 0; proef.speelt(); await beelden(5); return proef.gelezen > 0; })()');
    const tijdensTweede = await a.stand();
    await a.p.evaluate("(async () => { proef.geluid.onended(new Event('ended')); await beelden(3); })()");
    const naTweede = await a.stand();
    await a.context.close();

    // Het oude antwoord meldt pas dat het gestopt is als het nieuwe al praat.
    const b = await stemInDeHand('apparaat');
    await expect.poll(() => b.p.evaluate('proef.uitingen.length')).toBe(1);
    await b.p.locator('#tel [data-stop]').click();
    await expect.poll(b.stand).toBe('verder');
    await b.p.locator('#tel [data-kern]').click();
    await expect.poll(() => b.p.evaluate('proef.uitingen.length')).toBe(2);
    await b.p.evaluate("(async () => { proef.uitingen[0].onerror({ error: 'canceled' }); await beelden(3); })()");
    const naOudeMelding = await b.stand();
    await b.p.evaluate('(async () => { proef.uitingen[1].onend(); await beelden(3); })()');
    const naEigenEinde = await b.stand();
    await b.context.close();

    // Alleen tekst: na het laatste woord staat de pagina stil, en na "Nee, dank je" begint hij opnieuw.
    const c = await stemInDeHand('apparaat', false);
    await expect.poll(c.stand, { timeout: 15_000 }).toBe('verder');
    const getekend = await c.p.evaluate<number>(`(async () => {
      let keer = 0;
      const kijk = new MutationObserver(() => keer++);
      kijk.observe(document.querySelector('#tel [data-spraak]'), { childList: true });
      await beelden(30);
      kijk.disconnect();
      return keer;
    })()`);
    await c.p.evaluate("(async () => { document.querySelector('#tel [data-nee]').click(); await beelden(10); })()");
    const bijNee = await c.stand();
    await expect.poll(c.stand, { timeout: 10_000 }).not.toBe('praat');
    await c.p.evaluate('beelden(5)');
    const naNee = await c.stand();
    await c.context.close();

    // Een enkele keer tekenen mag: er kan net een nieuwe stand binnenkomen.
    expect({ fouten: [...a.fouten, ...b.fouten, ...c.fouten], naStoppen, tweedeMetMeter, tijdensTweede, naTweede, naOudeMelding, naEigenEinde, blijftTekenen: getekend > 5, bijNee, naNee }).toEqual({
      fouten: [],
      naStoppen: 0,
      tweedeMetMeter: true,
      tijdensTweede: 'praat',
      naTweede: 'verder',
      naOudeMelding: 'praat',
      naEigenEinde: 'verder',
      blijftTekenen: false,
      bijNee: 'praat',
      naNee: 'begin',
    });
  }, 60_000);

  /*
   * Instellingen en Wat je huis kan (schetsen Instellingen, Wand-Leren en
   * Wand-Huis-groeit): wie stuurt, wat het huis weet, en de stappen.
   */
  /*
   * De zon op zijn boog (16 oktober 2026): ook als de tekening laag is en de
   * boog omlaag moet, staat de zon op de stippellijn, bij elke stand.
   */
  it('zet de zon in de tekening altijd op zijn boog', async () => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await p.goto(`${baseUrl}/thuis.html`);
    await p.waitForFunction('window.huis != null');
    const afwijkingen = await p.evaluate<number[]>(`(() => {
      const uit = [];
      const doos = document.createElement('div');
      document.body.append(doos);
      const etages = [{ naam: 'Begane grond', kamers: [{ naam: 'Woonkamer', apparaten: [] }] }, { dak: true, kamers: [{ naam: 'Zolder', apparaten: [] }] }];
      for (const hoogte of [612, 420, 300, 220]) {
        for (const stand of [0.05, 0.2, 0.5, 0.8, 0.95]) {
          huis.teken(doos, { tijd: 'dag', zon: { stand, hoogte: 0.6, aandeel: 0.5, panelen: 8 }, etages, net: true, labels: [] }, { breedte: 860, hoogte });
          const [x0, y0, rx, ry, , , , x1] = doos.querySelector('path[stroke-dasharray="2 7"]').getAttribute('d').match(/-?[0-9.]+/g).map(Number);
          const zon = doos.querySelector('circle[fill="#FFD27A"]');
          const sx = Number(zon.getAttribute('cx'));
          const sy = Number(zon.getAttribute('cy'));
          uit.push(Math.abs(((sx - (x0 + x1) / 2) / rx) ** 2 + ((sy - y0) / ry) ** 2 - 1));
        }
      }
      return uit;
    })()`);
    await p.context().close();
    expect(Math.max(...afwijkingen)).toBeLessThan(0.01);
  });

  /*
   * Vegen op de tablet (16 oktober 2026): elke lijst die kan schuiven, schuift
   * met de vinger, ook als de vinger op een regel landt die je kunt slepen. Een
   * echte veeg via Chrome zelf, op elke pagina van de wand.
   */
  it('laat op de tablet elke schuivende lijst met de vinger schuiven', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const cdp = await context.newCDPSession(p);
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; apparaten: unknown[] }[] }[] };
    const vol = huisNu.etages.flatMap((e) => e.ruimtes).sort((x, y) => y.apparaten.length - x.apparaten.length)[0]!;
    const paginas = ['thuis.html', 'vandaag.html', 'apparaten.html', 'toevoegen.html', 'opbrengst.html', `kamer.html#${encodeURIComponent(vol.id)}`, `comfort.html#${encodeURIComponent(vol.id)}`, 'instellingen.html', 'comfort.html', 'energie.html', 'functies.html', 'huis-kan.html', 'klaarzetten.html', 'toegang.html', 'inrichten.html#warmte'];
    const vast: string[] = [];
    let geveegd = 0;
    for (const pagina of paginas) {
      await p.goto(`${baseUrl}/${pagina}`);
      // Een open stroom houdt het netwerk nooit stil: gewoon even laten tekenen.
      await p.waitForTimeout(1500);
      // Alles wat kan schuiven en meer inhoud heeft dan past, met een punt erop dat zichtbaar is.
      const lijsten = await p.evaluate<{ sel: string; x: number; y: number }[]>(`(() => {
        const uit = [];
        document.querySelectorAll('#wand *').forEach((el, i) => {
          const st = getComputedStyle(el);
          if (!/(auto|scroll)/.test(st.overflowY) || el.scrollHeight <= el.clientHeight + 24) return;
          const r = el.getBoundingClientRect();
          if (r.width < 60 || r.height < 80) return;
          const x = r.left + r.width / 2;
          const y = r.top + Math.min(r.height * 0.6, r.height - 30);
          const raak = document.elementFromPoint(x, y);
          if (!raak || !el.contains(raak)) return;
          el.dataset.veegtest = String(i);
          uit.push({ sel: '[data-veegtest="' + i + '"]', x, y });
        });
        return uit;
      })()`);
      for (const l of lijsten) {
        const voor = await p.locator(l.sel).evaluate((el) => el.scrollTop);
        // Vinger neer, omhoog vegen, los: zoals op het scherm zelf.
        const x = Math.round(l.x);
        const y = Math.round(l.y);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 14 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(250);
        // Tekent de pagina tijdens het vegen opnieuw, dan is de lijst weg: dat telt ook als vast.
        const na = await p.locator(l.sel).evaluate((el) => el.scrollTop, undefined, { timeout: 2_000 }).catch(() => -1);
        geveegd++;
        if (na <= voor) vast.push(`${pagina}: ${l.sel}`);
      }
    }
    await context.close();
    expect(geveegd).toBeGreaterThan(0);
    expect(vast).toEqual([]);
  }, 90_000);

  /*
   * Vegen op de telefoon (18 oktober 2026): waar je de vinger ook neerzet, de
   * pagina schuift mee. In Inrichten hield een lijst met een eigen schuifvak de
   * vinger vast, zodat alleen vegen naast de kaart werkte.
   */
  it('laat op de telefoon elke pagina schuiven, waar je de vinger ook neerzet', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const cdp = await context.newCDPSession(p);
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; apparaten: unknown[] }[] }[] };
    const vol = huisNu.etages.flatMap((e) => e.ruimtes).sort((x, y) => y.apparaten.length - x.apparaten.length)[0]!;
    const paginas = ['thuis.html', 'vandaag.html', 'apparaten.html', 'toevoegen.html', 'opbrengst.html', 'assistent.html', `kamer.html#${encodeURIComponent(vol.id)}`, `comfort.html#${encodeURIComponent(vol.id)}`, 'instellingen.html', 'comfort.html', 'energie.html', 'functies.html', 'huis-kan.html', 'klaarzetten.html', 'toegang.html', 'bewoners.html', 'inrichten.html#warmte', 'inrichten.html#welkom'];
    const vast: string[] = [];
    let geveegd = 0;
    for (const pagina of paginas) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.waitForTimeout(1500);
      // In Inrichten de lijst met alle apparaten: die was het langst.
      if (pagina === 'inrichten.html#welkom') {
        await p.locator('#tel [data-welkom] [data-lijst="apparaten"]').click();
        await p.waitForTimeout(500);
      }
      if (!(await p.evaluate<boolean>('document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight + 120'))) continue;
      for (const deel of [0.3, 0.5, 0.7]) {
        // Een punt op de inhoud, niet op de tabs onderin en niet op iets dat je zelf trekt (een schuif, het kleurwiel).
        const punt = await p.evaluate<{ x: number; y: number; wat: string } | null>(`(() => {
          document.scrollingElement.scrollTop = 0;
          document.querySelectorAll('[data-veegketen]').forEach((el) => el.removeAttribute('data-veegketen'));
          const x = Math.round(innerWidth / 2), y = Math.round(innerHeight * ${deel});
          const raak = document.elementFromPoint(x, y);
          if (!raak || !raak.closest('#tel') || raak.closest('.tabs')) return null;
          // Ook niet op een apparaat in de bak van Indeling: dat sleep je omhoog naar een kamer (alleen opzij schuift de bak, pan-x).
          for (let el = raak; el; el = el.parentElement) if (getComputedStyle(el).touchAction === 'none' || getComputedStyle(el).touchAction === 'pan-x') return null;
          // Alles waarin de vinger landt: één daarvan moet schuiven.
          for (let el = raak; el; el = el.parentElement) el.setAttribute('data-veegketen', '');
          const wat = [];
          for (let el = raak; el && el !== document.body; el = el.parentElement) wat.unshift(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : ''));
return { x, y, wat: wat.slice(-3).join(' > ') };
        })()`);
        if (!punt) continue;
        // Een vorige veeg kan nog uitlopen: eerst stil bovenaan.
        await expect
          .poll(async () => {
            const nu = await p.evaluate<number>('document.scrollingElement.scrollTop');
            await p.evaluate('document.scrollingElement.scrollTop = 0');
            await p.waitForTimeout(150);
            return nu === 0 && (await p.evaluate<number>('document.scrollingElement.scrollTop')) === 0;
          }, { timeout: 5000 })
          .toBe(true);
        const stand = () => p.evaluate<number>("Math.max(...[...document.querySelectorAll('[data-veegketen]')].map((el) => el.scrollTop))");
        const voor = await stand();
        // Staat de pagina al onderaan (een gesprek blijft bij het laatste), dan de andere kant op.
        const omlaag = voor > 0 && (await p.evaluate<boolean>('document.scrollingElement.scrollTop >= document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight - 10'));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: punt.x, y: punt.y }] });
        for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punt.x, y: punt.y + (omlaag ? i : -i) * 14 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(250);
        const na = await stand();
        geveegd++;
        if (na === voor) vast.push(`${pagina} op ${Math.round(deel * 100)}%: ${punt.wat}`);
      }
    }
    await context.close();
    expect(geveegd).toBeGreaterThan(5);
    expect(vast).toEqual([]);
  }, 120_000);

  it('toont Instellingen in acht tegels, met Inrichten, en daarvandaan Wat je huis kan (besluit 130 en 217)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/instellingen.html`);
    await p.locator('#wand [data-groepen] .tegel').first().waitFor();
    // Vier tegels (besluit 321, schets Wand-Instellingen-Vier #tegels), elk met zijn onderdelen als knoppen.
    expect(await p.locator('#wand [data-groepen] .tegel h3').allTextContents()).toEqual(['Je huis', 'Klimaat', 'Energie', 'App en bewoners']);
    // Wat mist staat op de telefoon bovenaan de tegel (19 november 2026); de vaste knoppen zijn dezelfde.
    expect(await p.locator('#wand [data-tegel="jehuis"] .deelknop:not(.mist) b').allTextContents()).toEqual(['Vorm van het huis', 'Etages en kamers', 'Waar elk apparaat staat']);
    // Zonnepanelen staat bij Energie (stap 4): het dak zelf teken je bij Je huis.
    expect(await p.locator('#wand [data-tegel="energie"] .deelknop[href="energie.html#aansluiting"]').count()).toBe(1);
    expect(await p.locator('#wand [data-tegel="energie"] .deelknop[href="energie.html#panelen"] b').textContent()).toBe('Zonnepanelen');
    // Eén plek per onderwerp (besluit 345): de soort verwarming bij Energie, Meten en regeling bij Klimaat.
    // De soort verwarming staat sinds besluit 350 bij Klimaat.
    expect(await p.locator('#wand [data-tegel="klimaat"] .deelknop[href="comfort.html#verwarming"] b').textContent()).toBe('Verwarming');
    expect(await p.locator('#wand [data-tegel="energie"] .deelknop[href="energie.html#verwarming"]').count()).toBe(0);
    await expect.poll(() => p.locator('#wand [data-tegel="klimaat"] .deelknop[href="comfort.html#meten"] > span > span').textContent()).toMatch(/eigen thermostaat/);
    // App en bewoners (besluit 407): Je gegevens (back-up) en de Versie elk een eigen knop, Te doen bij Extra's.
    expect(await p.locator('#wand [data-tegel="app"] .deelknop:not(.mist) b').allTextContents()).toEqual(['Bewoners en inloggen', 'Assistent', 'Extra’s', 'Je gegevens', 'Versie']);
    expect(await p.locator('#wand [data-tegel="app"] .deelknop[href="toegang.html#gegevens"]').count()).toBe(1);
    expect(await p.locator('#wand [data-tegel="energie"] .deelknop:not(.mist) b').allTextContents()).toEqual(['Zonnepanelen', 'De zon verdelen', 'Aansluiting', 'Meters', 'Contract en prijzen']);
    // Inrichten staat hier niet meer (besluit 323): de standpagina biedt het aan.
    expect(await p.locator('#wand [data-tegel="app"] .deelknop:not(.mist)[href="inrichten.html"], #wand [data-tegel="app"] .deelknop:not(.mist)[href="klaarzetten.html"]').count()).toBe(0);
    // Elke tegel past zonder te scrollen.
    expect(await p.locator('#wand .tegel').evaluateAll((els) => els.every((e) => e.scrollHeight <= e.clientHeight + 2))).toBe(true);
    expect(await p.locator('#balk [aria-current="page"]').getAttribute('aria-label')).toBe('Instellingen');
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    // Zoeken: "zekering" vindt de aansluiting bij Energie.
    await p.locator('#wand [data-zoek]').fill('zekering');
    await p.locator('#wand [data-gevonden] a', { hasText: 'Hoofdzekering' }).waitFor();
    expect(await p.locator('#wand [data-gevonden] a').first().getAttribute('href')).toBe('energie.html#aansluiting');
    // Op zon vindt De zon verdelen, de ene plek waar je het aan en uit zet (besluit 345).
    await p.locator('#wand [data-zoek]').fill('op zon');
    await p.locator('#wand [data-gevonden] a', { hasText: 'De zon verdelen' }).first().waitFor();
    expect(await p.locator('#wand [data-gevonden] a', { hasText: 'De zon verdelen' }).first().getAttribute('href')).toBe('energie.html#zon');
    // Back-up, Opnieuw beginnen, de koppeling, Te doen en de taal staan waar ze echt staan (besluit 407).
    for (const [woord, adres] of [['back-up', 'toegang.html#gegevens'], ['opnieuw beginnen', 'toegang.html#gegevens'], ['logboek', 'toegang.html#gegevens'], ['koppeling', 'toegang.html#koppeling'], ['afval', 'functies.html#tedoen'], ['taal', 'jij.html#weergave']] as const) {
      await p.locator('#wand [data-zoek]').fill(woord);
      await p.locator('#wand [data-gevonden] a').first().waitFor();
      expect(await p.locator('#wand [data-gevonden] a').first().getAttribute('href'), woord).toBe(adres);
    }
    // Meervoud, een hoofdletter, en ook wat niet in de vaste lijst staat: een kamer van dit huis (besluit 132).
    await p.locator('#wand [data-zoek]').fill('Batterijen');
    await p.locator('#wand [data-gevonden] a', { hasText: 'Batterijen en filters' }).waitFor();
    const eenKamer = (((await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport).etages[0]?.ruimtes[0]?.naam) ?? '';
    await p.locator('#wand [data-zoek]').fill(eenKamer.toLowerCase());
    await p.locator('#wand [data-gevonden] a', { hasText: eenKamer }).first().waitFor();
    await p.locator('#wand [data-zoek]').press('Escape');
    await p.locator('#wand .kan a.hoever').click();
    await p.locator('#wand h1', { hasText: 'Wat je huis kan' }).waitFor();
    await p.locator('#wand [data-groepen] .groep').first().waitFor();
    // Zes groepen (besluit 187), in twee kolommen zoals de waaier (besluit 322). De pagina tekent bij elke bron
    // die binnenkomt opnieuw; Op zon pas als de zon er is, dus wachten tot de lijst compleet is.
    await expect.poll(() => p.locator('#wand [data-groepen] .groep h3').allTextContents()).toEqual(['Gemak', 'Overzicht', 'Comfort', 'Wat het huis eerst leert', 'Op zon', 'Kosten']);
    // Wat er nog bij kan, met de knop op de regel; de knop opent het blad, met wat het is en wanneer het werkt.
    await p.locator('#wand [data-erbij] .func', { hasText: 'Thuisbatterij' }).locator('.knopje').click();
    await p.locator('#wand [data-blad]', { hasText: 'Wanneer het werkt' }).waitFor();
    await p.locator('#wand [data-blad] [data-sluit]').click();
    await expect.poll(() => p.locator('#wand [data-blad]').isHidden()).toBe(true);
    // Een huis dat nog niet is ingericht (besluit 323): Eerst dit begint met Inrichten.
    const indeling = ((await (await fetch(`${baseUrl}/api/huis`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json()) as { indeling: string }).indeling;
    const eerste = p.locator('#wand [data-eerst] .regel').first();
    if (indeling === 'voorstel') {
      expect(await eerste.textContent()).toContain('Eerst dit: Je huis inrichten');
      expect(await eerste.locator('a.knopje').getAttribute('href')).toBe('inrichten.html');
    }
    // Klaarzetten in Home Assistant (besluit 179): bij Eerst dit staat wat er mist (hooguit drie regels), en de knop opent de lijst per groep.
    const lijstMist = async () => ((await (await fetch(`${baseUrl}/api/klaarzetten`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json()) as { punten: { stand: string }[] }).punten.filter((x) => x.stand === 'mist').length;
    const regel = p.locator('#wand [data-eerst] .regel', { hasText: 'Klaarzetten in Home Assistant' });
    const mist = await lijstMist();
    if (await regel.count()) {
      expect(await regel.textContent()).toContain('Er mist nog een stap.');
      await regel.locator('a.knopje').click();
    } else {
      await p.evaluate("location.hash = 'klaarzetten'");
    }
    const lijst = p.locator('#wand [data-blad]');
    await lijst.locator('h2', { hasText: 'Klaarzetten in Home Assistant' }).waitFor();
    expect(await lijst.locator('.klaargroep h4').allTextContents()).toEqual(['De basis', 'Klimaat', 'Zon en energie', 'Bewoners', 'Gemak', 'Praten met je huis', 'De wand en je telefoon']);
    expect(await lijst.locator('.klaarregel.mist').count()).toBe(mist);
    expect(await lijst.locator('.klaarregel.mist').first().textContent()).toContain('Locatie en tijdzone');
    // Buiten Home Assistant staat erbij waar het is, zonder knop.
    expect(await lijst.locator('.klaarregel.mist small').first().textContent()).toBe('Instellingen › Systeem › Algemeen');
    expect(await lijst.locator('[data-ha-pad]').count()).toBe(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-klaarzetten.png') });
    await lijst.locator('[data-sluit]').click();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 20_000);

  /*
   * Geen twee beelden met dezelfde naam voor een kleurverloop, masker of
   * patroon (2 november 2026): een pagina tekent veel op de wand én op de
   * telefoon, en met dezelfde naam pakte de telefoon het verloop uit het
   * verborgen wanddeel. Dan viel het stil weg, zoals de boog op Te doen.
   */
  it('geeft elk kleurverloop, masker en patroon een eigen naam', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const dubbel: string[] = [];
    for (const pagina of ['thuis.html', 'vandaag.html', 'tedoen.html', 'apparaten.html', 'opbrengst.html', 'instellingen.html', 'huis-kan.html', 'klaarzetten.html', 'gepland.html']) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.waitForTimeout(1200);
      const namen = await p.evaluate<string[]>("[...document.querySelectorAll('svg :is(linearGradient, radialGradient, clipPath, mask, pattern, filter)[id]')].map((e) => e.id)");
      const gezien = new Set<string>();
      for (const n of namen) (gezien.has(n) ? dubbel.push(`${pagina}: ${n}`) : gezien.add(n));
    }
    expect(dubbel).toEqual([]);
    await context.close();
  }, 40_000);

  /*
   * Klaarzetten per niveau (besluit 246, schets Wand-Klaarzetten): per niveau
   * de functies met hun ring, rechts de stappen; op de telefoon in een blad.
   */
  it('toont Klaarzetten per niveau, met stappen die zichzelf afvinken', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/klaarzetten.html#assistent`);
    const stappen = p.locator('#wand [data-stappen]');
    await stappen.locator('h2', { hasText: 'De assistent in huis' }).waitFor();
    expect(await p.locator('#wand [data-niveaus] a b').allTextContents()).toEqual(['Voor iedereen', 'Gevorderd', 'Expert']);
    // Whisper draait, op base-int8: die stap is aan de beurt, met een weg naar Home Assistant.
    expect(await stappen.locator('.kz-rij li.klaar b').first().textContent()).toBe('Whisper verstaat wat je zegt');
    expect(await stappen.locator('.kz-rij li.nu b').textContent()).toBe('Whisper op small-int8');
    // Eén knop voor de stem (aanvulling besluit 203): openWakeWord is aan de beurt.
    expect(await stappen.locator('[data-kz-gids]').textContent()).toBe('Stem klaarzetten');
    // De tik zet de gids aan; buiten Home Assistant opent er niets en onthoudt de pagina niets.
    const gids: unknown[] = [];
    await context.route(`${baseUrl}/api/stem-in-huis`, (route) => {
      gids.push(route.request().postDataJSON());
      return route.fulfill({ status: 202, json: { pad: '/config/app/core_openwakeword/info' } });
    });
    const antwoord = p.waitForResponse(`${baseUrl}/api/stem-in-huis`);
    await stappen.locator('[data-kz-gids]').click();
    await antwoord;
    expect(gids).toEqual([{ gids: true }]);
    /*
     * De pagina onthoudt en vergeet de plek pas na het antwoord. Eerst dat afwachten: anders wist hij de plek die de
     * test hieronder neerzet, en blijft Thuis op Thuis (10 december 2026).
     */
    await p.waitForTimeout(300);
    expect(await p.evaluate(() => sessionStorage.getItem('sc-ha-pagina'))).toBeNull();
    // Terug uit Home Assistant: weer op Klaarzetten, niet op Thuis, en maar één keer.
    await p.evaluate(() => sessionStorage.setItem('sc-ha-pagina', JSON.stringify({ stap: 'klaarzetten.html#assistent', tot: Date.now() + 60_000 })));
    await p.waitForTimeout(300);
    expect(await p.evaluate(() => sessionStorage.getItem('sc-ha-pagina'))).not.toBeNull();
    await p.goto(`${baseUrl}/thuis.html`);
    await p.waitForURL(/klaarzetten\.html#assistent$/);
    await stappen.locator('h2', { hasText: 'De assistent in huis' }).waitFor();
    expect(await p.evaluate(() => sessionStorage.getItem('sc-ha-pagina'))).toBeNull();
    // De wand meldde Fully zonder camera: één stap open.
    await p.locator('#wand [data-functies] a', { hasText: 'De wand' }).click();
    await stappen.locator('h2', { hasText: 'De wand' }).waitFor();
    expect(await stappen.locator('.kz-rij li.open').count()).toBe(1);
    expect(await stappen.locator('.kz-rij li.nu b').textContent()).toBe('Wakker op beweging');
    // Expert: de losse app via Tailscale.
    await p.locator('#wand [data-niveaus] a', { hasText: 'Expert' }).click();
    await stappen.locator('h2', { hasText: 'Losse app op je telefoon' }).waitFor();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-klaarzetten-niveau.png') });
    // Bij Functies op de wand rechts in de lijst hoeveel er nog open is; de wand scrolt niet.
    await p.goto(`${baseUrl}/functies.html?groep=assistent#stem`);
    await p.locator('#wand [data-delen] .deel .nog', { hasText: 'nog 3 stappen' }).first().waitFor();
    expect(await p.locator('#wand .kz-nog').count()).toBe(0);
    // Alleen bij Stem en luisteren (4 november 2026): bij Praten leek het anders dezelfde pagina.
    expect(await p.locator('#wand [data-delen] .deel .nog').count()).toBe(1);
    // Op de telefoon de lijst, en de stappen in een blad van onderen.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${baseUrl}/klaarzetten.html`);
    await p.locator('#tel [data-functies] a', { hasText: 'De wand' }).click();
    await p.locator('#tel [data-stappen] h2', { hasText: 'De wand' }).waitFor();
    await p.locator('#tel [data-stappen] [data-sluit]').click();
    await expect.poll(() => p.locator('#tel [data-stappen]').isHidden()).toBe(true);
    // Op de telefoon staan de stappen zelf bij het deel.
    await p.goto(`${baseUrl}/functies.html?groep=assistent#stem`);
    await p.locator('#tel .kz-nog header', { hasText: 'Nog 3 stappen voor "Hé huis"' }).waitFor();
    await p.goto(`${baseUrl}/functies.html?groep=assistent#praten`);
    await p.locator('#tel h2', { hasText: 'Het brein' }).waitFor();
    expect(await p.locator('#tel .kz-nog').count()).toBe(0);
    expect(fouten).toEqual([]);
    await context.close();
  }, 25_000);

  /*
   * Stem en luisteren, rustiger (besluit 212, schets Tel-Instellingen-Stem): de
   * stem, luisteren en verstaan, elke instelling één regel. Verstaan noemt het
   * model van Whisper, en een klein model krijgt de weg naar small-int8
   * (aanvulling besluit 383).
   */
  it('toont Stem en luisteren in drie vakken, met het model van Whisper bij Verstaan', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-luisteren', 'aan');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const opties = [
      { id: 'tts.google_cloud|nl-NL-Chirp3-HD-Kore', naam: 'Kore', geslacht: 'vrouw', soort: 'hd', kenmerk: { nl: 'warm, rustig', en: 'warm, calm' } },
      { id: 'tts.google_cloud|nl-NL-Chirp3-HD-Aoede', naam: 'Aoede', geslacht: 'vrouw', soort: 'hd', kenmerk: { nl: 'licht, vrolijk', en: 'light, cheerful' } },
      { id: 'tts.piper|nl_BE-nathalie-medium', naam: 'Nathalie', geslacht: 'vrouw', soort: 'huis', kenmerk: { nl: 'Vlaams', en: 'Flemish' } },
      { id: 'apparaat', naam: 'Dit apparaat', geslacht: null, soort: 'apparaat', kenmerk: { nl: 'werkt overal', en: 'works everywhere' } },
    ];
    await context.route(`${baseUrl}/api/stemmen`, (route) => route.fulfill({ json: { gekozen: null, nu: 'tts.piper', opties, voorbeeld: { nl: 'Hallo', en: 'Hello' } } }));
    let model = { naam: 'auto', klein: true, pad: '/config/app/core_whisper/config' };
    await context.route(`${baseUrl}/api/luister-stand`, (route) => route.fulfill({ json: { kan: true, zelf: true, traag: false, rekentijdPct: null, verstaan: 'stt.faster_whisper', model, vandaag: { wakker: 3, zonderVraag: 1 }, laatste: [] } }));
    // Later (0.290.8): de voorkeur in Home Assistant verstaat via Google, en twee AI-taken waarvan één een fout gaf.
    let alsPi = false;
    await context.route(`${baseUrl}/api/functies`, async (route) => {
      if (!alsPi || route.request().method() !== 'GET') return route.fallback();
      const r = await route.fetch();
      const j = (await r.json()) as { gevonden: Record<string, unknown>; instellingen: { praten: Record<string, unknown> } | null; voorstel: { praten: Record<string, unknown> } };
      j.gevonden['spraakassistenten'] = [
        { id: 'a', naam: 'Smartclimate', wekwoord: 'he_huis', spraakNaarTekst: true, taal: 'nl-NL', voorkeur: true, wolk: true, stem: true },
        { id: 'b', naam: 'Smart Climate', wekwoord: 'he_huis', spraakNaarTekst: true, taal: 'nl', voorkeur: false, wolk: false, stem: true },
      ];
      j.gevonden['taalmodellen'] = [{ id: 'ai_task.google_ai_task', naam: 'Google AI Task' }, { id: 'ai_task.openai_ai_task', naam: 'OpenAI AI Task' }];
      for (const x of [j.instellingen, j.voorstel]) if (x) x.praten = { ...x.praten, taalmodel: 'ai_task.google_ai_task' };
      await route.fulfill({ response: r, json: j });
    });
    await context.route(`${baseUrl}/api/praten/teller`, (route) =>
      route.fulfill({
        json: {
          vandaag: '2026-12-09',
          wachtMs: 5000,
          eigenWoorden: true,
          dagen: [{ dag: '2026-12-09', vragen: 4, fouten: 2, gemiddeldMs: 1300, langsteMs: 1600, modellen: {
            'ai_task.google_ai_task': { vragen: 2, fouten: 0, gemiddeldMs: 1300, langsteMs: 1600, reden: null },
            'ai_task.openai_ai_task': { vragen: 2, fouten: 2, gemiddeldMs: null, langsteMs: null, reden: 'op' },
          } }],
        },
      }),
    );
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/functies.html?groep=assistent#stem`);
    const tel = p.locator('#tel');
    await tel.locator('.stemvak h2', { hasText: 'Verstaan' }).waitFor();
    expect(await tel.locator('.stemvak h2').allTextContents()).toEqual(['De stem', 'Luisteren', 'Verstaan']);
    // De gekozen stem bovenaan, met nog één stem achter de knop.
    expect(await tel.locator('.stemregel b').allTextContents()).toEqual(['Nathalie', 'Kore', 'Aoede']);
    expect(await tel.locator('.stemregel').first().getAttribute('aria-pressed')).toBe('true');
    expect(await tel.locator('.stemregel').nth(1).locator('.soort').textContent()).toBe('HDwarm, rustig, via Google');
    await tel.locator('[data-stem-meer]').click();
    await expect.poll(() => tel.locator('.stemregel').count()).toBe(4);
    expect(await tel.locator('[data-stem-meer]').count()).toBe(0);
    // Luisteren: de naam en de stand apart, en geen losse uitlegzinnen meer.
    expect(await tel.locator('.stemrij.onder .l b').first().textContent()).toBe('Hoe gevoelig');
    expect(await tel.locator('[data-gevoelig-naam]').textContent()).toBe('Normaal');
    expect(await tel.locator('.schakelaar[data-hier]').getAttribute('aria-checked')).toBe('true');
    expect(await tel.textContent()).not.toContain('Tik op');
    // Verstaan: Whisper op auto, met de weg naar small-int8 (buiten Home Assistant via Klaarzetten).
    const whisper = tel.locator('.stemrij.status.mis');
    expect(await whisper.locator('b').textContent()).toBe('Whisper, in huis');
    expect(await whisper.locator('.l span').textContent()).toBe('Model auto verstaat "zolder" en "screen" slecht');
    expect(await whisper.locator('a.stemknop').getAttribute('href')).toBe('klaarzetten.html#assistent');
    expect(await tel.locator('.stemrij.status b').allTextContents()).toEqual(['Whisper, in huis', 'Je stem blijft in huis', 'Vandaag 3 keer wakker']);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-stem-tel.png'), fullPage: true });
    // Op small-int8: geen oranje regel, wel het model.
    model = { naam: 'small-int8', klein: false, pad: '/config/app/core_whisper/config' };
    await p.reload();
    await tel.locator('.stemrij.status .breinpil', { hasText: 'Werkt' }).waitFor();
    expect(await tel.locator('.stemrij.status .l span').first().textContent()).toBe('Model small-int8');
    expect(await tel.locator('.stemrij.status.mis').count()).toBe(0);
    // Assist in Home Assistant verstaat via internet: één oranje regel, met de spraakassistent in huis.
    alsPi = true;
    await p.reload();
    const assist = tel.locator('.stemrij.status.mis');
    await assist.waitFor();
    expect(await assist.locator('b').textContent()).toBe('Assist in Home Assistant');
    expect(await assist.locator('.l span').textContent()).toBe('"Smartclimate" verstaat via internet');
    expect(await assist.locator('.onder').textContent()).toBe('Kies "Smart Climate" als voorkeur bij Instellingen › Spraakassistenten');
    // Het brein: de getallen van het gekozen model, en de fout van het andere model op zijn eigen kaart.
    await p.goto(`${baseUrl}/functies.html?groep=assistent#praten`);
    await tel.locator('.breinkaart .breinfout').waitFor();
    expect(await tel.locator('.breinkaart', { hasText: 'OpenAI AI Task' }).locator('.breinfout').textContent()).toBe('Het gratis gebruik is op.');
    expect(await tel.locator('.breinkaart', { hasText: 'Google AI Task' }).locator('.breinfout').count()).toBe(0);
    expect(await tel.locator('.breingetal b').first().textContent()).toBe('2');
    expect(await tel.locator('.breinpil').textContent()).toBe('Werkt');
    expect(await tel.textContent()).not.toContain('Fouten vandaag');
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-brein-tel.png'), fullPage: true });
    // Met Terug naar standaard houdt de kop ruimte vrij, ook bij Het brein (anders viel "Werkt" onder de knop).
    await p.goto(`${baseUrl}/functies.html?groep=assistent#praten`);
    await tel.locator('.stemlinks > .stemkop h2').waitFor();
    const ruimte = () => p.evaluate(`(() => {
      const vorm = document.querySelector('#tel [data-vorm]');
      vorm.classList.add('metstd');
      return getComputedStyle(vorm.querySelector('.stemkop')).paddingRight;
    })()`);
    expect(await ruimte()).toBe('170px');
    await p.goto(`${baseUrl}/functies.html?groep=assistent#stem`);
    await tel.locator('.stemvak h2', { hasText: 'Verstaan' }).waitFor();
    expect(await ruimte()).toBe('170px');
    // Op de wand: de stem links, luisteren en verstaan rechts, en de wand schuift niet.
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.reload();
    await p.locator('#wand .stemvak h2', { hasText: 'Verstaan' }).waitFor();
    expect(await p.locator('#wand .stemtwee.stem > .stemvak h2').textContent()).toBe('De stem');
    expect(await p.locator('#wand .stemrechts .stemvak h2').allTextContents()).toEqual(['Luisteren', 'Verstaan']);
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-stem-wand.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 60_000);

  /* F12 (kwaliteitsronde 3): het vraagteken staat naast de kop, niet erin; anders leest een schermlezer "Apparaten?". */
  it('zet het vraagteken naast de kop van Apparaten en Je huis, niet erin (F12)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const naast = (plek: string) =>
      p.evaluate(`(() => {
        const kop = document.querySelector('${plek} .kopvraag > h1');
        const knop = document.querySelector('${plek} .kopvraag > .hulpvraag');
        if (!kop || !knop) return null;
        const a = kop.getBoundingClientRect();
        const b = knop.getBoundingClientRect();
        const midden = b.top + b.height / 2;
        return { tekst: kop.textContent.trim(), inKop: !!kop.querySelector('.hulpvraag'), rechts: b.left >= a.right - 1, opRegel: midden > a.top && midden < a.bottom, zichtbaar: b.width > 0 };
      })()`);
    for (const [pagina, plek, tekst] of [
      ['apparaten.html', '#wand', 'Apparaten'],
      ['jehuis.html', '#wand', 'Je huis'],
    ] as const) {
      await p.goto(`${baseUrl}/${pagina}`);
      await p.locator(`${plek} .kopvraag > .hulpvraag`).waitFor({ timeout: 10_000 });
      expect(await naast(plek), pagina).toEqual({ tekst, inKop: false, rechts: true, opRegel: true, zichtbaar: true });
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-f12-${pagina}.png`), clip: { x: 0, y: 0, width: 1280, height: 160 } });
    }
    // Je huis op de telefoon.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${baseUrl}/jehuis.html`);
    await p.locator('#tel .kopvraag > .hulpvraag').waitFor({ timeout: 10_000 });
    expect(await naast('#tel')).toEqual({ tekst: 'Je huis', inKop: false, rechts: true, opRegel: true, zichtbaar: true });
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-f12-tel.png'), clip: { x: 0, y: 0, width: 390, height: 200 } });
    expect(fouten).toEqual([]);
    await context.close();
  }, 40_000);

  /*
   * De ene standpagina (besluit 322, schets Wand-Stand-Een): Wat je huis kan en
   * Hoe ver je huis is op één pagina. Links de zonnewaaier en wat er nog bij
   * kan, rechts elke functie met zijn stand, onderaan de weg naar zelf regelen.
   */
  it('toont Wat je huis kan als één standpagina, met een blad per functie (besluit 322)', async () => {
    // Zonder beweging: dan staan de stralen meteen, ook op de schermafdrukken.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL', reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // Alle gegevens binnen en getekend. De live verbinding (eventsource) blijft altijd open en telt niet mee. Een
    // antwoord dat geen gegevens geeft (503: nog aan het rekenen) leest de pagina niet uit; dat is klaar zodra het er is.
    const onderweg = new Set<unknown>();
    p.on('response', (x) => void (!x.ok() && onderweg.delete(x.request())));
    p.on('request', (x) => void (x.resourceType() !== 'eventsource' && onderweg.add(x)));
    for (const klaar of ['requestfinished', 'requestfailed'] as const) p.on(klaar as 'requestfinished', (x) => void onderweg.delete(x));
    const allesBinnen = async () => {
      await expect.poll(() => onderweg.size, { timeout: 10_000 }).toBe(0);
      await p.evaluate('new Promise((klaar) => requestAnimationFrame(() => requestAnimationFrame(() => klaar(true))))');
    };
    const shot = (naam: string, vol = false) => (process.env.HEMS_PAGE_SHOT ? p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`), fullPage: vol }) : null);
    // Bij Instellingen staat de stand als één regel (besluit 321); de hele regel is één knop naar de standpagina.
    await p.goto(`${baseUrl}/instellingen.html`);
    await p.locator('#wand .kan a.hoever .straal').first().waitFor();
    expect(await p.locator('#wand .kan a.hoever').getAttribute('href')).toBe('huis-kan.html');
    expect(await p.locator('#wand .kan a[href="huis-kan.html"]').count()).toBe(1);
    expect(await p.locator('#tel .kan a.hoever').textContent()).toMatch(/\d+%/);
    await shot('stand-instellingen');
    await p.locator('#wand .kan a.hoever').click();
    await p.waitForURL(/huis-kan\.html$/);
    await p.locator('#wand h1', { hasText: 'Wat je huis kan' }).waitFor();
    await p.locator('#wand [data-waaier] .straal').first().waitFor();
    // Een straal per functie, net zoveel als regels rechts; wat er nog bij kan, staat apart, met de knop op de regel.
    // In één keer geteld: de pagina tekent bij elke bron die binnenkomt opnieuw, dus twee keer na elkaar tellen telt niet hetzelfde.
    const geteld = () => p.evaluate<{ stralen: number; regels: number }>(`({ stralen: document.querySelectorAll('#wand [data-waaier] .straal').length, regels: document.querySelectorAll('#wand [data-groepen] .func').length })`);
    // Pas als elke bron binnen is: de telefoon hieronder moet op hetzelfde aantal uitkomen.
    await allesBinnen();
    const { stralen, regels } = await geteld();
    expect(stralen).toBeGreaterThan(0);
    expect(regels).toBe(stralen);
    expect(await p.locator('#wand [data-groepen]').textContent()).not.toContain('Thuisbatterij');
    expect(await p.locator('#wand [data-erbij] .func', { hasText: 'Thuisbatterij' }).locator('.knopje').count()).toBe(1);
    expect(await p.locator('#wand [data-waaier] .zongetal').textContent()).toMatch(/^\d+%$/);
    // Eén getal (besluit 350): de kleuren zonder aantallen; het percentage staat in de waaier.
    expect(await p.locator('#wand [data-tellers]').textContent()).toMatch(/^Werkt[\s\S]*Kan erbij$/);
    // De weg naar zelf regelen onderaan, en alles past op de wand.
    await p.locator('#wand [data-weg] .halte.nu').waitFor();
    expect(await p.locator('#wand [data-weg] .maat').count()).toBeGreaterThanOrEqual(2);
    await shot('stand');
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    expect(await p.locator('#wand .groepen, #wand .links').evaluateAll((els) => els.every((e) => e.scrollHeight <= e.clientHeight + 2))).toBe(true);
    // Een tik op een straal opent het blad met de uitleg; Escape sluit het.
    await p.locator('#wand [data-waaier] .straal').first().click();
    const blad = p.locator('#wand [data-blad]');
    await blad.locator('h4', { hasText: 'Zo werkt het' }).waitFor();
    await shot('stand-blad');
    await p.keyboard.press('Escape');
    await expect.poll(() => blad.isHidden()).toBe(true);
    // Een functie op de regel opent hetzelfde blad; de knop bij de batterij de uitleg van de batterij.
    await p.locator('#wand [data-groepen] .func').first().click();
    await blad.locator('h4', { hasText: 'Zo werkt het' }).waitFor();
    await p.keyboard.press('Escape');
    await p.locator('#wand [data-erbij] .func', { hasText: 'Thuisbatterij' }).locator('.knopje').click();
    await blad.locator('h2', { hasText: 'Thuisbatterij' }).waitFor();
    await p.keyboard.press('Escape');
    // Een oude link naar Hoe ver je huis is komt hier uit, met hetzelfde onderwerp.
    await p.goto(`${baseUrl}/voortgang.html#optijd`);
    await p.waitForURL(/huis-kan\.html#optijd$/);
    await blad.locator('h2', { hasText: 'Op tijd warm of koel' }).waitFor();
    // Op de telefoon: de waaier zonder namen, de weg, wat erbij kan, de functies, en het blad van onderen.
    await p.goto(`${baseUrl}/huis-kan.html`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#tel [data-waaier] .straal').first().waitFor();
    expect(await p.locator('#tel [data-waaier] .straal text').count()).toBe(0);
    await allesBinnen();
    expect(await p.locator('#tel [data-groepen] .func').count()).toBe(stralen);
    expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
    await shot('stand-tel', true);
    await p.locator('#tel [data-groepen] .func').first().click();
    await p.locator('#tel [data-blad] h4', { hasText: 'Zo werkt het' }).waitFor();
    await shot('stand-tel-blad');
    await p.locator('#tel [data-blad] [data-sluit]').click();
    await expect.poll(() => p.locator('#tel [data-blad]').isHidden()).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een thuisbatterij op je eigen uren (besluit 230): het blad zegt welke maat
   * past, wat er dan nog van het net kwam, en wanneer hij had bijgesprongen.
   */
  it('zegt bij de thuisbatterij welke maat past en wanneer hij bijspringt', async () => {
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/huis-kan.html#batterij`);
    const som = p.locator('.som', { hasText: 'Past bij je huis' }).first();
    await som.locator('.uren i.aan').first().waitFor();
    expect(await som.textContent()).toMatch(/Past bij je huis\s*7,5 kWh[\s\S]*afgelopen jaar kwam er [\d.]+ kWh van het net[\s\S]*nog [\d.]+ kWh van het net/);
    // Hij springt bij in de uren dat er van het net kwam, niet als de zon schijnt.
    const aan = await som.locator('.uren i').evaluateAll((l) => l.map((i) => i.classList.contains('aan')));
    expect(aan.slice(10, 15).some(Boolean)).toBe(false);
    expect(aan.slice(18, 24).every(Boolean)).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-batterij.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Zolang de dienst de som nog uitrekent (503 met wachten), staat de pagina er
   * al helemaal, met een wachtstand bij de batterij in dezelfde vorm; de cijfers
   * komen erin zodra ze er zijn. De weg terug wacht nergens op.
   */
  it('toont bij de batterij een wachtstand tot de som er is, en wacht er verder nergens op', async () => {
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let klaar = false;
    let vragen = 0;
    await context.route('**/api/accu', async (route) => {
      vragen++;
      if (!klaar) await route.fulfill({ status: 202, json: { wachten: 'de som van een thuisbatterij loopt nog' } });
      else await route.fallback();
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // "Nog niet" is geen fout (F7): niets rood in de console, ook niet bij het wachten.
    p.on('console', (m) => m.type() === 'error' && fouten.push(m.text()));
    try {
      await p.goto(`${baseUrl}/huis-kan.html#batterij`);
      const wacht = p.locator('#wand [data-blad] .som.wacht');
      await wacht.waitFor();
      expect(await wacht.textContent()).toMatch(/Past bij je huis[\s\S]*kWh[\s\S]*per uur nagerekend/);
      expect(await wacht.locator('.wachtvak').count()).toBe(2);
      // De rest van de pagina staat er al: de groepen, en bij Kan er nog bij de batterij met zijn wachtstand.
      expect(await p.locator('#wand [data-groepen] .groep').count()).toBeGreaterThan(2);
      expect(await p.locator('#wand [data-erbij] .func', { has: p.locator('[data-open="batterij"]') }).textContent()).toMatch(/Wordt uitgerekend/);
      // Zodra de som er is: de cijfers, zonder de pagina opnieuw te laden.
      klaar = true;
      const som = p.locator('#wand [data-blad] .som:not(.wacht)');
      await som.locator('.uren i.aan').first().waitFor({ timeout: 10_000 });
      expect(await som.textContent()).toMatch(/Past bij je huis\s*7,5 kWh/);
      expect(await p.locator('#wand [data-blad] .som.wacht').count()).toBe(0);
      expect(vragen).toBeGreaterThan(1);
      // Terug naar Instellingen wacht op niets van de batterij.
      klaar = false;
      const begin = Date.now();
      await p.goto(`${baseUrl}/instellingen.html`);
      await p.locator('#wand').waitFor();
      expect(Date.now() - begin).toBeLessThan(5000);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  /*
   * Zoeken naar updates en opnieuw starten (testerronde, november 2026): bij
   * Versie, voor de beheerder. Zoeken geeft daarna hetzelfde venster als de
   * melding; opnieuw starten een venster met even geduld.
   */
  it('zoekt naar updates en start opnieuw vanuit Versie', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const was = { zoek: updateNu.zoek, herstart: updateNu.herstart };
    // Zoeken staat er alleen in de add-on; deze dienst draait als server.
    await context.route(`${baseUrl}/api/versie`, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, json: { ...((await res.json()) as object), installatie: 'add-on' } });
    });
    try {
      await p.goto(`${baseUrl}/toegang.html#versie`);
      // Steunen (4 november 2026): een kop koffie bij Versie en op Over deze app, nooit als melding.
      await p.locator('#wand a.knop-koffie[href="https://paypal.me/sunarc"]').waitFor({ timeout: 8000 });
      await p.locator('#wand [data-zoek-update]').click();
      await p.locator('[data-nieuwpop]', { hasText: 'Je hebt de nieuwste versie' }).waitFor({ timeout: 8000 });
      expect(updateNu.zoek).toBe(was.zoek + 1);
      await p.locator('[data-nieuw-dicht]').click();
      await p.locator('#wand [data-herstart]').click();
      await p.locator('[data-herstart-pop]', { hasText: 'SunArc start opnieuw' }).waitFor({ timeout: 5000 });
      await expect.poll(() => updateNu.herstart, { timeout: 5000 }).toBe(was.herstart + 1);
      await p.goto(`${baseUrl}/over.html`);
      await p.locator('a.knop-koffie', { hasText: 'Trakteer op een kop koffie' }).first().waitFor();
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-over.png'), fullPage: true });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * De motor (23 november 2026, stap 4 punt 4): zeven tikken op het versienummer bij Over deze app zetten De motor
   * onder de versie. Nu toont het besluit van nu, zonder dat de wand schuift; Kopieer de stand kopieert; Vandaag zegt
   * dat er van vandaag niets is (de logboeken van de test zijn van september), en de adressen per dag en per ronde
   * geven wat de kern in die rondes meegaf.
   */
  it('opent De motor na zeven tikken op de versie, met Nu, Kopieer de stand, Vandaag, Geleerd en Vergelijken', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL', permissions: ['clipboard-read', 'clipboard-write'] });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    p.on('console', (m) => /Geen tekst voor/.test(m.text()) && fouten.push(m.text()));
    try {
      await p.goto(`${baseUrl}/over.html`);
      const versie = p.locator('#wand .versie');
      await versie.waitFor();
      expect(await p.locator('#wand a[href="motor.html"]').count()).toBe(0);
      for (let i = 0; i < 5; i++) await versie.click();
      await p.locator('#wand [data-motor-tik]', { hasText: 'Nog 2 tikken' }).waitFor();
      await versie.click();
      await versie.click();
      await p.locator('#wand a[href="motor.html"]').click();
      await p.waitForURL(/motor\.html$/);
      await p.locator('#wand .mo-kop h1', { hasText: 'De motor' }).waitFor();
      await p.locator('#wand .mo-kaart').first().waitFor();
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1')).toBe(true);
      // Kopieer de stand: het besluit als tekst, zonder namen.
      await p.locator('#wand [data-kopie]').click();
      await p.locator('#wand [data-kopie]', { hasText: 'Gekopieerd' }).waitFor({ timeout: 5000 });
      const tekst = await p.evaluate<string>('navigator.clipboard.readText()').catch(() => '');
      if (tekst) {
        expect(tekst).toContain('De motor');
        expect(tekst).not.toMatch(/Woonkamer|Zolder/);
      }
      await p.locator('#wand [data-deel="vandaag"]').click();
      await p.locator('#wand .mo-melding', { hasText: 'Van vandaag staat er nog niets' }).waitFor({ timeout: 8000 });
      expect(new URL(p.url()).hash).toBe('#vandaag');
      // Geleerd en Vergelijken: de terugblik kan nog aan het rekenen zijn, de kaarten staan er altijd.
      await p.locator('#wand [data-deel="geleerd"]').click();
      await p.locator('#wand .mo-deel.geleerd .mo-kaart h2', { hasText: 'Hoe elke kamer warmte houdt' }).waitFor({ timeout: 8000 });
      expect(new URL(p.url()).hash).toBe('#geleerd');
      await p.locator('#wand [data-deel="vergelijken"]').click();
      await p.locator('#wand .mo-deel.vergelijken .mo-kaart').first().waitFor({ timeout: 8000 });
      expect(new URL(p.url()).hash).toBe('#vergelijken');
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
      // De adressen: per kwartier van een dag uit het logboek, en één ronde.
      const dag = (await (await fetch(`${baseUrl}/api/motor/dag?dag=${DAYS[0]}`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json()) as { kwartieren: ({ rondes: number; oud: boolean; apparaten: Record<string, { zou: string | null }> } | null)[]; apparaten: string[] };
      expect(dag.kwartieren).toHaveLength(96);
      expect(dag.apparaten).toContain('ac-woonkamer');
      // 12:00 UTC is 13:00 in Amsterdam (de tijdzone van het voorbeeldhuis): kwartier 52.
      expect(dag.kwartieren[52]).toMatchObject({ rondes: 15, apparaten: { 'ac-woonkamer': { zou: 'cool' } } });
      const r = (await (await fetch(`${baseUrl}/api/motor/ronde?t=${Date.parse(`${DAYS[0]}T12:03:30Z`)}`, { headers: { cookie: `hems_sessie=${sessionId}` } })).json()) as { tMs: number; besluit: { vanMs: number; accepted: { action: string }[] } };
      expect(r.tMs).toBe(Date.parse(`${DAYS[0]}T12:03:00Z`));
      expect(r.besluit.vanMs).toBe(Date.parse(`${DAYS[0]}T12:00:00Z`));
      expect(r.besluit.accepted).toMatchObject([{ action: 'cool' }]);
      expect((await fetch(`${baseUrl}/api/motor/dag?dag=morgen`, { headers: { cookie: `hems_sessie=${sessionId}` } })).status).toBe(400);
      // De telefoon: onder elkaar, niets opzij.
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(`${baseUrl}/motor.html`);
      await p.locator('#tel .mo-kaart').first().waitFor();
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollWidth <= innerWidth + 1')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  /*
   * Meld een probleem (testerronde, november 2026): vanuit het menu een blad,
   * een vooraf ingevuld issue op GitHub met een meldcode, en na een update de
   * uitkomst van je eigen melding.
   */
  it('meldt een probleem met een meldcode, en zegt na een update wat ermee gebeurde', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    // Het adres naar GitHub opvangen in plaats van een venster te openen.
    await context.addInitScript("localStorage.setItem('sc-rondleiding-gezien', '2'); window.geopend = []; window.open = (url) => { window.geopend.push(url); return null; }; window.klembord = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x) => { window.klembord = x; } } });");
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      if (process.env.HEMS_PAGE_SHOT) {
        await p.goto(`${baseUrl}/apparaten.html`);
        await p.locator('#wand .meld-app').first().waitFor();
        await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-apparaten.png') });
      }
      await p.goto(`${baseUrl}/vandaag.html`);
      await p.locator('#wand .balk [data-meld-probleem]').click();
      const blad = p.locator('[data-meldpop]');
      await blad.locator('h2', { hasText: 'Meld een probleem' }).waitFor();
      await blad.locator('[data-meldwat]').fill('De airco zegt koelen terwijl hij uit staat');
      await blad.locator('[data-meldpop-stuur]').click();
      await blad.locator('h2', { hasText: 'Dank je wel' }).waitFor();
      const [url] = await p.evaluate<string[]>('window.geopend');
      expect(url).toMatch(/^https:\/\/github\.com\/Ricardo-switch\/SunArc\/issues\/new\?template=melding\.yml&title=/);
      const velden = new URL(url!).searchParams;
      expect(velden.get('wat')).toBe('De airco zegt koelen terwijl hij uit staat');
      expect(velden.get('meldcode')).toMatch(/^SA-[A-Z2-9]{4}$/);
      const code = velden.get('meldcode');
      expect(await p.evaluate<string>("JSON.parse(localStorage.getItem('sc-meldingen'))[0].code")).toBe(code);
      await blad.locator('[data-meldpop-dicht]').click();

      // Na een update: de nieuwe versie noemt de code, en de app zegt het één keer.
      await p.evaluate((v) => localStorage.setItem('sc-versie-gezien', v), NIEUW[2]!.versie);
      await context.route(`${baseUrl}/api/versie*`, async (route) => {
        const res = await route.fetch();
        const v = (await res.json()) as { nieuw: Record<string, unknown>[] };
        v.nieuw[0] = { ...v.nieuw[0], meldingen: [{ code, uitkomst: 'opgelost', issue: 119 }] };
        await route.fulfill({ response: res, json: v });
      });
      await p.reload();
      await p.locator('[data-nieuwpop]', { hasText: `Je melding ${code} is opgelost in` }).waitFor({ timeout: 8000 });
      expect(await p.evaluate<string>("JSON.parse(localStorage.getItem('sc-meldingen'))[0].uitkomst")).toBe('opgelost');

      // Werkt nog niet (4 november 2026): een blad, dan het issue zelf, met de tekst op het klembord.
      await p.locator('[data-nieuwpop] [data-meldnietgoed]').click();
      await blad.locator('h2', { hasText: 'Werkt nog niet' }).waitFor();
      await blad.locator('[data-meldwat]').fill('Hij zegt nog steeds koelen');
      await blad.locator('[data-meldpop-stuur]').click();
      await blad.locator('h2', { hasText: 'Plak je tekst in het issue' }).waitFor();
      expect((await p.evaluate<string[]>('window.geopend')).at(-1)).toBe('https://github.com/Ricardo-switch/SunArc/issues/119');
      const klembord = await p.evaluate<string>('window.klembord');
      expect(klembord).toMatch(/^Werkt nog niet in \d+\.\d+\.\d+ \(meldcode SA-[A-Z2-9]{4}\)\./);
      expect(klembord).toContain(`(meldcode ${code})`);
      expect(klembord).toContain('Hij zegt nog steeds koelen');
      expect(await p.evaluate<string>("JSON.parse(localStorage.getItem('sc-meldingen'))[0].bevestigd")).toBe('nietGoed');
      await blad.locator('[data-meldpop-dicht]').click();

      // Bij Over › Versie: je meldingen met hun stand, en later alsnog Werkt nu.
      await p.goto(`${baseUrl}/toegang.html#versie`);
      const lijst = p.locator('#wand .jouw-meldingen');
      await lijst.locator('li', { hasText: code! }).locator('text=werkt nog niet, in je issue gezet').waitFor({ timeout: 8000 });
      // Werkt nu (besluit 409): het blad opent bij Je meldingen, met de zin voor het issue op het klembord.
      await lijst.locator('[data-meldwerktnu]').click();
      const plak = blad.locator('.meld-jouw .mj-plak');
      await plak.waitFor();
      expect(await p.evaluate<string>('window.klembord')).toMatch(new RegExp(`^Werkt in \\d+\\.\\d+\\.\\d+ \\(meldcode ${code}\\)\\.$`));
      expect(await plak.locator('a').getAttribute('href')).toBe('https://github.com/Ricardo-switch/SunArc/issues/119');
      expect(await blad.locator('.meld-nieuw [data-meldwat]').count()).toBe(1);
      expect(await p.evaluate<string>("JSON.parse(localStorage.getItem('sc-meldingen'))[0].bevestigd")).toBe('werkt');
      await blad.locator('[data-meldpop-dicht]').first().click();
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-jouw-meldingen.png') });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 50_000);

  /*
   * Besluit 419: de meldcode en de versie met het kanaal staan ook in de titel en de tekst, want de GitHub-app op de
   * telefoon slaat het formulier over; de titel breekt af bij een heel woord. Een issue met het label op-beta heet
   * op main niet gesloten, maar klaar voor de volgende versie, ook als alleen de titel de meldcode heeft.
   */
  it('stuurt de meldcode ook in titel en tekst mee, en zegt op main bij op-beta dat het in de volgende versie komt (besluit 419)', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript("localStorage.setItem('sc-rondleiding-gezien', '2'); window.geopend = []; window.open = (url) => { window.geopend.push(url); return null; };");
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/vandaag.html`);
      await p.locator('#wand .balk [data-meld-probleem]').click();
      const blad = p.locator('[data-meldpop]');
      await blad.locator('h2', { hasText: 'Meld een probleem' }).waitFor();
      const lang = 'Apparaten zonder verbruiksmeter met een opgegeven vermogen als geschat gebruik bij de P1-meter';
      await blad.locator('[data-meldwat]').fill(lang);
      await blad.locator('[data-meldpop-stuur]').click();
      await blad.locator('h2', { hasText: 'Dank je wel' }).waitFor();
      const velden = new URL((await p.evaluate<string[]>('window.geopend'))[0]!).searchParams;
      const code = velden.get('meldcode')!;
      const titel = velden.get('title')!;
      expect(titel.endsWith(` · ${code}`)).toBe(true);
      const kort = titel.slice(0, -` · ${code}`.length).replace(/^[^:]+: /, '');
      expect(kort.endsWith('…')).toBe(true);
      expect(kort.length).toBeLessThanOrEqual(61);
      expect(lang.startsWith(kort.slice(0, -1))).toBe(true);
      expect(lang[kort.length - 1]).toBe(' ');
      expect(velden.get('versie')).toMatch(/^\d+\.\d+\.\d+ main \(/);
      const tekst = velden.get('body')!;
      expect(tekst.startsWith(lang)).toBe(true);
      expect(tekst).toContain(`### Report code · Meldcode\n\n${code}`);
      expect(tekst).toContain(velden.get('versie')!);
      await blad.locator('[data-meldpop-dicht]').click();

      // GitHub: het issue is dicht met het label op-beta, en de meldcode staat alleen in de titel.
      await p.route('https://api.github.com/**', (route) =>
        route.fulfill({ json: { items: [{ number: 174, title: `Een idee: kort · ${code}`, body: 'zonder formulier', state: 'closed', labels: [{ name: 'op-beta' }], comments: 0, user: { login: 'iemand' } }] } }),
      );
      await p.evaluate("localStorage.removeItem('sc-reacties-ms')");
      await p.locator('#wand .balk [data-meld-probleem]').click();
      await expect.poll(() => p.evaluate<boolean>("JSON.parse(localStorage.getItem('sc-meldingen')).find((m) => m.issue === 174)?.opBeta === true"), { timeout: 8000 }).toBe(true);
      await p.goto(`${baseUrl}/toegang.html#versie`);
      await p.locator('#wand .jouw-meldingen li', { hasText: code }).locator('text=klaar, komt in de volgende versie').waitFor({ timeout: 8000 });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 50_000);

  /*
   * Een prijs per uur (testerronde, november 2026): rekent Home Assistant met
   * een prijs-entiteit, dan zegt Energie › Prijzen het, en neemt één tik hem
   * over; daarna staat de prijs van nu erbij.
   */
  volgendDeel();

  it('neemt bij Prijzen de uurprijs van Home Assistant over', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const dynamisch = { prijsEntiteit: 'sensor.zonneplan_current_electricity_tariff', afname: ['sensor.p1_afname_cost'], terug: [] };
    await context.route(`${baseUrl}/api/energie*`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const res = await route.fetch();
      const v = (await res.json()) as { voorstel: { prijzen: Record<string, unknown> } | null; instellingen: unknown };
      const voorstel = v.voorstel ?? (v.instellingen as typeof v.voorstel);
      await route.fulfill({ response: res, json: { ...v, voorstel: { ...voorstel, prijzen: { ...voorstel!.prijzen, dynamisch } }, prijsNu: 0.2345 } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/energie.html#prijzen`);
      await p.locator('#wand [data-uurprijs]').click();
      await expect.poll(() => energyStore.current?.prijzen.dynamisch ?? null, { timeout: 5000 }).toEqual(dynamisch);
      await p.locator('#wand', { hasText: 'Prijs per uur uit Home Assistant, nu € 0,23 per kWh' }).first().waitFor({ timeout: 5000 });
      // Het soort contract gaat mee (issue 119).
      await expect.poll(() => connStore.current?.tarief ?? null, { timeout: 5000 }).toBe('dynamisch');
      // Toch een vaste prijs: dan weer zonder.
      await p.locator('#wand [data-uurprijs-uit]').click();
      await expect.poll(() => energyStore.current?.prijzen.dynamisch ?? null, { timeout: 5000 }).toBeNull();
      await expect.poll(() => connStore.current?.tarief ?? null, { timeout: 5000 }).toBe('vast');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * Issue 119: "Per uur" kiezen deed niets. Nu neemt het de uurprijs van Home
   * Assistant over; kent Home Assistant die nog niet, dan zegt Prijzen wat er
   * mist en welke sensor de prijs al geeft.
   */
  it('neemt bij Per uur de uurprijs over, of zegt wat er mist', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const tariefWas = connStore.current?.tarief ?? null;
    const dynamisch = { prijsEntiteit: 'sensor.zonneplan_current_electricity_tariff', afname: ['sensor.p1_afname_cost'], terug: [] };
    // Eerst zonder prijs per uur in Home Assistant, wel met een sensor die hem geeft.
    let kent = false;
    await context.route(`${baseUrl}/api/energie*`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const res = await route.fetch();
      const v = (await res.json()) as { voorstel: { prijzen: Record<string, unknown> } | null; instellingen: unknown };
      const voorstel = v.voorstel ?? (v.instellingen as typeof v.voorstel);
      const prijzen = { ...voorstel!.prijzen };
      if (kent) prijzen['dynamisch'] = dynamisch;
      else delete prijzen['dynamisch'];
      await route.fulfill({ response: res, json: { ...v, voorstel: { ...voorstel, prijzen }, prijsNu: kent ? 0.2345 : null, prijsSensoren: kent ? [] : [{ id: 'sensor.zonneplan_current_electricity_tariff', naam: 'Zonneplan huidige stroomprijs', prijs: 0.2311 }] } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const contract = (w: string) => p.locator(`#wand [data-ct="${w}"]`);
    try {
      await p.goto(`${baseUrl}/energie.html#prijzen`);
      await contract('enkel').click();
      await contract('dynamisch').click();
      const mist = p.locator('#wand [data-uurprijs-mist]');
      await mist.waitFor({ timeout: 5000 });
      expect(await mist.innerText()).toContain('Zonneplan huidige stroomprijs (nu € 0,23 per kWh)');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-uurprijs-mist.png') });
      await expect.poll(() => connStore.current?.tarief ?? null, { timeout: 5000 }).toBe('dynamisch');
      expect(energyStore.current?.prijzen.dynamisch ?? null).toBeNull();
      // Daarna in Home Assistant gezet: opnieuw kijken, en dan neemt Per uur hem over.
      kent = true;
      await p.locator('#wand [data-uurprijs-opnieuw]').click();
      await p.locator('#wand [data-uurprijs]').waitFor({ timeout: 5000 });
      await contract('enkel').click();
      await contract('dynamisch').click();
      await expect.poll(() => energyStore.current?.prijzen.dynamisch ?? null, { timeout: 5000 }).toEqual(dynamisch);
      await p.locator('#wand', { hasText: 'Prijs per uur uit Home Assistant, nu € 0,23 per kWh' }).first().waitFor({ timeout: 5000 });
      // Een vaste prijs zet hem weer uit.
      await contract('enkel').click();
      await expect.poll(() => energyStore.current?.prijzen.dynamisch ?? null, { timeout: 5000 }).toBeNull();
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      if (connStore.current) await connStore.save({ ...connStore.current, tarief: tariefWas });
    }
  }, 40_000);

  /*
   * Issue 126: met een prijs per uur vroeg Prijzen nog om een vaste stroomprijs
   * (bij één tarief en bij normaal en dal), en teruglevering bleef een vast
   * bedrag. Nu is de stroomprijs een gemiddelde dat mag ontbreken, en telt
   * teruglevering per uur als Home Assistant dat doet.
   */
  it('vraagt bij een prijs per uur niet om een vaste stroomprijs of dalprijs', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const energieWas = energyStore.current!;
    const tariefWas = connStore.current?.tarief ?? null;
    // Zoals bij de melder: nog geen stroomprijs, en geen prijs per uur bewaard.
    const { dynamisch: _weg, ...zonder } = energieWas.prijzen;
    await energyStore.save({ ...energieWas, prijzen: { ...zonder, stroom: null, stroomDal: null } });
    const dynamisch = { prijsEntiteit: 'sensor.zonneplan_current_electricity_tariff', afname: ['sensor.p1_afname_cost'], terug: ['sensor.p1_terug_compensation'] };
    await context.route(`${baseUrl}/api/energie*`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const res = await route.fetch();
      const v = (await res.json()) as { voorstel: { prijzen: Record<string, unknown> } | null; instellingen: unknown };
      const voorstel = v.voorstel ?? (v.instellingen as typeof v.voorstel);
      await route.fulfill({ response: res, json: { ...v, voorstel: { ...voorstel, prijzen: { ...voorstel!.prijzen, dynamisch } }, prijsNu: 0.2345 } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const wand = (sel: string) => p.locator(`#wand ${sel}`);
    try {
      await p.goto(`${baseUrl}/energie.html#prijzen`);
      await wand('[data-ct="enkel"]').click();
      // Dag en nacht gekozen, de dalprijs nog leeg: dat hield het bewaren van Per uur tegen.
      await wand('[data-ct="dagnacht"]').click();
      await wand('[data-ct="dynamisch"]').click();
      await expect.poll(() => energyStore.current?.prijzen.dynamisch ?? null, { timeout: 5000 }).toEqual(dynamisch);
      await expect.poll(() => connStore.current?.tarief ?? null, { timeout: 5000 }).toBe('dynamisch');
      await wand(':text("Prijs per uur uit Home Assistant")').first().waitFor({ timeout: 5000 });
      // Geen vraag om een vaste prijs: geen melding, geen rood veld, geen normaal en dal.
      expect(await wand(':text("Zonder stroomprijs")').count()).toBe(0);
      expect(await wand('[data-prijs="stroom"].leeg').count()).toBe(0);
      expect(await wand('[data-ct="dynamisch"][aria-pressed="true"]').count()).toBe(1);
      expect(await wand('[data-prijs="stroomDal"]').count()).toBe(0);
      expect(energyStore.current?.prijzen.stroomDal ?? null).toBeNull();
      // Teruglevering telt per uur, zoals Home Assistant: geen vaste bedragen.
      await wand(':text("Teruglevering telt ook met de prijs van elk uur")').first().waitFor({ timeout: 5000 });
      expect(await wand('[data-prijs="teruglevering"]').count()).toBe(0);
      expect(await wand('[data-prijs="vanaf2027.vergoeding"]').count()).toBe(0);
      // Het overzicht zegt niet meer dat de prijs ontbreekt.
      expect(await p.locator('#wand', { hasText: 'stroomprijs ontbreekt' }).count()).toBe(0);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-uurprijs-126.png') });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      await energyStore.save(energieWas);
      if (connStore.current) await connStore.save({ ...connStore.current, tarief: tariefWas });
    }
  }, 40_000);

  /*
   * Issue 128: met een prijs per uur telde Opbrengst stroom en teruglevering
   * stil als nul als Home Assistant de kosten niet telde. Nu zegt Prijzen dat,
   * vraagt Prijzen geen gasprijs als Home Assistant het gas telt, en zegt
   * Opbrengst wat er zonder prijs in het totaal ontbreekt.
   */
  it('zegt wat Home Assistant niet telt, en wat er in de kosten ontbreekt', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const energieWas = energyStore.current!;
    const dynamisch = { prijsEntiteit: 'sensor.zonneplan_current_electricity_tariff', afname: ['sensor.p1_afname_cost'], terug: [] };
    await energyStore.save({ ...energieWas, prijzen: { ...energieWas.prijzen, stroom: null, dynamisch } });
    // Eerst telt Home Assistant de kosten niet; daarna wel, ook die van het gas.
    let inHA: Record<string, unknown> | null = null;
    await context.route(`${baseUrl}/api/energie*`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const res = await route.fetch();
      const v = (await res.json()) as { voorstel: { prijzen: Record<string, unknown> } | null; instellingen: unknown };
      const voorstel = v.voorstel ?? (v.instellingen as typeof v.voorstel);
      const prijzen = { ...voorstel!.prijzen };
      if (inHA) prijzen['dynamisch'] = inHA;
      else delete prijzen['dynamisch'];
      await route.fulfill({ response: res, json: { ...v, voorstel: { ...voorstel, prijzen }, prijsNu: 0.2345 } });
    });
    // Opbrengst zoals bij Erik: alleen het gas had een prijs.
    await context.route(`${baseUrl}/api/opbrengst?*`, async (route) => {
      const res = await route.fetch();
      const v = (await res.json()) as { kosten: Record<string, unknown> };
      await route.fulfill({ response: res, json: { ...v, kosten: { ...v.kosten, totaal: 15.27, zonderPrijs: ['stroom', 'terug'], geschat: ['gas'] } } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const wand = (sel: string) => p.locator(`#wand ${sel}`);
    try {
      await p.goto(`${baseUrl}/energie.html#prijzen`);
      const mist = wand('[data-uurkosten-mist]');
      await mist.waitFor({ timeout: 5000 });
      expect(await mist.innerText()).toContain('Home Assistant telt de kosten van je stroom niet');
      expect(await wand('[data-gas-per-uur]').count()).toBe(0);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-uurkosten-mist.png') });
      // In Home Assistant gezet: opnieuw kijken, dan is de melding weg en telt het gas zoals Home Assistant.
      inHA = { ...dynamisch, gas: 'sensor.gas_cost' };
      // Ook bij teruglevering staat er een, want Home Assistant telt die hier niet per uur.
      await wand('[data-uurkosten-mist] [data-uurprijs-opnieuw]').click();
      await wand('[data-gas-per-uur]').waitFor({ timeout: 5000 });
      expect(await wand('[data-uurkosten-mist]').count()).toBe(0);
      expect(await wand('[data-prijs="gas"]').count()).toBe(0);
      await wand(':text("Prijs per uur uit Home Assistant")').first().waitFor({ timeout: 5000 });
      // Opbrengst zegt wat er in het totaal ontbreekt.
      await p.goto(`${baseUrl}/opbrengst.html`);
      await p.locator('#wand', { hasText: 'deels geschat, zonder stroom, zonder teruglevering' }).first().waitFor({ timeout: 10_000 });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      await energyStore.save(energieWas);
    }
  }, 40_000);

  /*
   * De valuta van het huis (testerronde, november 2026): zegt Home Assistant
   * dollar, dan staan de bedragen en de prijsvelden in dollar.
   */
  it('toont de valuta uit Home Assistant in plaats van de euro', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'en-GB' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-taal', 'en');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/site`, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, json: { ...((await res.json()) as object), valuta: 'USD' } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/energie.html#prijzen`);
      await p.locator('#wand', { hasText: '$ per kWh' }).first().waitFor({ timeout: 10_000 });
      expect(await p.locator('#wand [data-vorm]').first().textContent()).not.toContain('€');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * Een betatester (november 2026): de thuisbatterij stond op Thuis, maar Wat
   * je huis kan zei "Batterij nodig". Nu kijkt SunArc er zichtbaar mee.
   */
  it('noemt een thuisbatterij die er al is niet meer "Batterij nodig"', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    extraOpslag = { batterij: { id: 'sessy', naam: 'De batterij', pct: 21, vermogenW: null, stand: 'rust' }, auto: null, autos: [] };
    try {
      await p.goto(`${baseUrl}/huis-kan.html`);
      await p.getByText('21% vol; SunArc kijkt mee en stuurt hem niet').first().waitFor();
      expect(await p.getByText('Batterij nodig').count()).toBe(0);
      expect(await p.locator('body').textContent()).not.toContain('undefined');
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      await context.close();
    }
  }, 30_000);

  /*
   * Hoe je huis warmte vasthoudt (besluit 231): een regel onder Leren, en een
   * blad met een dag zonder verwarming en per kamer wat het weet.
   */
  it('laat onder Leren zien hoe het huis warmte vasthoudt', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // Het voorbeeld rechtstreeks, met de datum van nu: over middernacht rekende de dienst opnieuw, uit een leeg logboek.
    await context.route(`${baseUrl}/api/thermisch`, (route) => route.fulfill({ json: THERMISCH_VOORBEELD(Date.now()) }));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/huis-kan.html`);
    // Eén straal sinds besluit 345: Op tijd warm of koel zegt ook wat het huis van warmte weet.
    const regel = p.locator('#wand [data-groepen] .func', { hasText: 'Op tijd warm of koel' });
    await regel.waitFor();
    expect(await regel.textContent()).toContain('kent het afkoelen, wacht op het stoken');
    expect(await p.locator('#wand [data-groepen] .func', { hasText: 'Hoe je huis warmte vasthoudt' }).count()).toBe(0);
    await regel.click();
    const blad = p.locator('.thermisch').first();
    await blad.locator('.lijn').first().waitFor();
    expect(await blad.locator('.lijn').count()).toBe(2);
    const tekst = (await blad.textContent()) ?? '';
    // Acht uur bij 10° verschil: 0,0082 × 10 × 8 = 0,66.
    expect(tekst).toMatch(/−0,7°\s*in een nacht/);
    expect(tekst).toMatch(/Airco koelt\s*−0,4°/);
    expect(tekst).toMatch(/Nest verwarmt\s*nog onduidelijk/);
    expect(tekst).toMatch(/Airco verwarmt\s*nog niet gezien/);
    expect(await p.locator('.blad', { hasText: 'Wat het nog nodig heeft' }).first().textContent()).toContain('Nest: het verwarmen is nog niet te zien');
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-thermisch.png') });
    // Past op de wand zonder te scrollen.
    expect(await p.evaluate<boolean>("(() => { const b = [...document.querySelectorAll('.blad')].find((e) => e.offsetParent); const knop = b.querySelector('.onder a').getBoundingClientRect(); return knop.bottom <= b.getBoundingClientRect().bottom && knop.bottom <= innerHeight; })()")).toBe(true);
    // Op de telefoon de kamers onder elkaar.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${baseUrl}/huis-kan.html#thermisch`);
    const tel = p.locator('#tel .thermisch');
    await tel.locator('.lijn').first().waitFor();
    const kolommen = await p.evaluate<number>("getComputedStyle(document.querySelector('#tel .thermisch .kamers')).gridTemplateColumns.split(' ').length");
    expect(kolommen).toBe(1);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-thermisch-tel.png'), fullPage: true });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Over deze app (1 november 2026): het logo in de balk en naast de klok op
   * Thuis staand brengt je hier, met het logo groot en voluit.
   */
  it('opent Over deze app met een tik op het logo', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/thuis.html`);
    // Staand: het logo links naast de klok.
    const merk = p.locator('#tel .kloklinks .merkje');
    await merk.waitFor();
    expect((await merk.boundingBox())!.x).toBeLessThan((await p.locator('#tel .kloklinks [data-tijd]').boundingBox())!.x);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-logo-thuis-tel.png') });
    await merk.click();
    await p.waitForURL(/over\.html$/);
    const tel = p.locator('#tel [data-over]');
    await tel.locator('.versie', { hasText: VERSIE }).waitFor();
    expect(await tel.locator('.woord').textContent()).toBe('SunArc');
    expect(await tel.locator('.arc').textContent()).toBe('Autonomous Residential Climate');
    expect(await tel.textContent()).toContain('AGPL-3.0');
    if (process.env.HEMS_PAGE_SHOT) {
      // Na de overgang tussen de pagina's.
      await p.waitForTimeout(800);
      await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-over-tel.png') });
    }
    // Op de wand: het logo in de balk gaat ook hierheen, en alles past zonder te scrollen.
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.goto(`${baseUrl}/vandaag.html`);
    const balkLogo = p.locator('#balk a.logo');
    await balkLogo.waitFor();
    expect(await balkLogo.getAttribute('href')).toBe('over.html');
    await balkLogo.click();
    await p.waitForURL(/over\.html$/);
    await p.locator('#wand [data-over] .versie', { hasText: VERSIE }).waitFor();
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) {
      // Na de overgang tussen de pagina's.
      await p.waitForTimeout(800);
      await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-over-wand.png') });
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De schakelaar bij Vast en gepland (besluit 362, gemeld door Ricardo): op de telefoon stak het witte
   * knopje buiten zijn vak, omdat Te doen een eigen maat had. Aan en uit, op de wand en de telefoon.
   */
  it('houdt het knopje van de schakelaar bij Te doen binnen zijn vak, aan en uit (besluit 362)', async () => {
    const nu = Date.UTC(2026, 10, 28, 21, 0);
    const taak = (id: string, aan: boolean) => ({ id, tekst: 'Thermostaat badkamer verwarmen tot 20°', ms: nu + 7 * 3_600_000, voor: null, naam: null, status: 'wacht', gemaakt: nu, opdracht: { stappen: [{ pad: 'api/licht', body: { id: 'light.badkamer', aan: true } }], zon: null, moment: { soort: 'tijd', uur: 5, minuut: 15 }, herhaal: { soort: 'een' }, aan, overslaan: [] } });
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.route(`${baseUrl}/api/te-doen**`, (route) => route.fulfill({ json: { aan: true, herinneringen: [], gepland: [taak('g1', true), taak('g2', false)], lijsten: [], afspraken: [], speelt: [], agendas: {} } }));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.clock.setFixedTime(new Date(nu));
      await p.goto(`${baseUrl}/tedoen.html`);
      const knoppen = p.locator(`${kant} .td-taak .schakelaar`);
      await knoppen.first().waitFor({ state: 'attached', timeout: 10_000 });
      expect(await knoppen.count(), naam).toBe(2);
      const maten = await p.evaluate<{ aan: string | null; links: number; rechts: number; boven: number; onder: number; breed: number }[]>(`[...document.querySelectorAll('${kant} .td-taak .schakelaar')].map((k) => {
        const s = getComputedStyle(k), a = getComputedStyle(k, '::after'), n = parseFloat;
        return { aan: k.getAttribute('aria-checked'), links: n(a.left), rechts: n(s.width) - n(a.left) - n(a.width), boven: n(a.top), onder: n(s.height) - n(a.top) - n(a.height), breed: n(s.width) };
      })`);
      expect(maten.map((m) => m.aan).sort(), naam).toEqual(['false', 'true']);
      for (const m of maten) {
        // Rondom ruimte, en aan de kant waar het knopje staat evenveel als boven en onder.
        for (const ruimte of [m.links, m.rechts, m.boven, m.onder]) expect(ruimte, `${naam} ${JSON.stringify(m)}`).toBeGreaterThanOrEqual(2);
        expect(Math.min(m.links, m.rechts), `${naam} ${JSON.stringify(m)}`).toBeCloseTo(m.boven, 0);
      }
      expect(fouten, naam).toEqual([]);
      await context.close();
    }
  }, 60_000);

  /*
   * Vast en gepland (besluit 234): de dag als boog, de lijst met een
   * schakelaar, en Aanpassen met wanneer, hoe vaak en overslaan.
   */
  it('toont Vast en gepland, en past een opdracht aan', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // Een vaste klok, 11:00 in Amsterdam: na 23:20 viel "over 40 minuten" op morgen, en dan stond er vandaag geen opdracht op de boog.
    const nu = Date.UTC(2026, 10, 5, 10, 0);
    await p.clock.setFixedTime(new Date(nu));
    const scherm = [{ pad: 'api/scherm', body: { id: 'cover.screen', actie: 'dicht' } }];
    const licht = [{ pad: 'api/licht', body: { id: 'light.badkamer', aan: true } }];
    const gepland = [
      { id: 'g1', tekst: 'Screens dicht', ms: nu + 40 * 60_000, voor: null, naam: null, status: 'wacht', gemaakt: nu, opdracht: { stappen: scherm, zon: 'onder', moment: { soort: 'zon', zon: 'onder', minuten: -10 }, herhaal: { soort: 'dag' }, aan: true } },
      { id: 'g2', tekst: 'Badkamer licht aan', ms: nu + 30 * 3_600_000, voor: null, naam: null, status: 'wacht', gemaakt: nu, opdracht: { stappen: licht, zon: null, moment: { soort: 'tijd', uur: 7, minuut: 0 }, herhaal: { soort: 'werkdagen' }, aan: false } },
    ];
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/te-doen**`, async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: { aan: true, herinneringen: [], gepland, lijsten: [], afspraken: [], speelt: [], agendas: {} } });
    });
    // Op Te doen een eigen kolom (besluit 244), met alles naar de eigen pagina.
    await p.goto(`${baseUrl}/tedoen.html`);
    const regel = p.locator('#wand .td-gepland');
    await regel.waitFor({ timeout: 10_000 });
    expect(await p.locator('#wand .td-vast .td-taak').count()).toBe(2);
    expect(await p.locator('#wand .td-vast .td-taak.uit').textContent()).toContain('Badkamer licht aan');
    // Pauzeren kan daar ook.
    await p.locator('#wand .td-vast .td-taak', { hasText: 'Screens dicht' }).locator('[data-td-gp-aan]').click();
    await expect.poll(() => gestuurd.length).toBe(1);
    expect(gestuurd.shift()).toEqual({ actie: 'aanpassen', id: 'g1', aan: false });
    // Weghalen met × (7 november 2026), na een vraag.
    p.once('dialog', (d) => void d.accept());
    await p.locator('#wand .td-vast .td-taak', { hasText: 'Badkamer licht aan' }).locator('[data-td-gp-weg]').click();
    await expect.poll(() => gestuurd.length).toBe(1);
    expect(gestuurd.shift()).toEqual({ actie: 'annuleer', id: 'g2' });
    await regel.click();
    await p.waitForURL(/gepland\.html$/);
    const wand = p.locator('#wand [data-gp]');
    await wand.locator('.gp-regel').first().waitFor();
    // De boog met de opdracht van vandaag, en de lijst: vandaag nog, en gepauzeerd daarna.
    expect(await wand.locator('.gp-dag svg circle[stroke-width="2.5"]').count()).toBeGreaterThanOrEqual(1);
    expect(await wand.locator('.gp-regel', { hasText: 'Screens dicht' }).textContent()).toContain('Elke dag, 10 min voor zonsondergang');
    expect(await wand.locator('.gp-regel.uit', { hasText: 'Badkamer licht aan' }).textContent()).toContain('gepauzeerd');
    // Pauzeren met de schakelaar.
    await wand.locator('.gp-regel', { hasText: 'Screens dicht' }).locator('[data-gp-aan]').click();
    await expect.poll(() => gestuurd.length).toBe(1);
    expect(gestuurd[0]).toEqual({ actie: 'aanpassen', id: 'g1', aan: false });
    // Aanpassen: wanneer, hoe vaak, overslaan.
    await wand.locator('.gp-regel', { hasText: 'Screens dicht' }).click();
    const blad = wand.locator('.gp-blad');
    await blad.waitFor();
    expect(await blad.locator('.gp-stapper b').textContent()).toBe('10 min ervoor');
    await blad.locator('[data-gp-min="-5"]').click();
    expect(await blad.locator('.gp-stapper b').textContent()).toBe('15 min ervoor');
    await blad.locator('[data-gp-herhalen]').click();
    await blad.locator('[data-gp-herhaal="werkdagen"]').click();
    expect(await blad.locator('[data-gp-herhalen]').textContent()).toContain('Werkdagen');
    await blad.locator('[data-gp-weg]').click();
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland-aanpassen.png') });
    await blad.locator('[data-gp-bewaar]').click();
    await expect.poll(() => gestuurd.length).toBe(2);
    expect(gestuurd[1]).toEqual({ actie: 'aanpassen', id: 'g1', aan: true, overslaanWeg: true, moment: { soort: 'zon', zon: 'onder', minuten: -15 }, herhaal: { soort: 'werkdagen' } });
    // Kies dagen: dan pas de zeven dagen.
    await wand.locator('.gp-regel', { hasText: 'Badkamer licht aan' }).click();
    await blad.locator('[data-gp-herhalen]').click();
    expect(await blad.locator('.gp-dagen').count()).toBe(0);
    await blad.locator('[data-gp-herhaal="dagen"]').click();
    expect(await blad.locator('.gp-dagen button').count()).toBe(7);
    await p.keyboard.press('Escape');
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland.png') });
    // Op de telefoon onder elkaar, en Aanpassen van onderen.
    await p.setViewportSize({ width: 390, height: 844 });
    const tel = p.locator('#tel [data-gp]');
    await tel.locator('.gp-regel').first().waitFor();
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland-tel.png') });
    await tel.locator('.gp-regel').first().click();
    await tel.locator('.gp-blad [data-gp-bewaar]').waitFor();
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland-tel-aanpassen.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Nieuw (besluit 240): zeg het, of kies het zelf in vier stappen; op de
   * telefoon één stap per scherm. Klimaat met de hand op een tijd.
   */
  it('maakt bij Vast en gepland een nieuwe opdracht, zelf gekozen of gezegd', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const nu = Date.now();
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/te-doen**`, async (route) => {
      if (route.request().method() === 'POST') {
        const b = route.request().postDataJSON() as Record<string, unknown>;
        gestuurd.push(b);
        if (b['actie'] === 'voorproef') return route.fulfill({ json: { ok: true, momenten: [1, 2, 3, 4, 5, 6, 7].map((d) => nu + d * 86_400_000) } });
        return route.fulfill({ json: { ok: true, id: 'g9', ms: nu + 86_400_000 } });
      }
      return route.fulfill({ json: { aan: true, herinneringen: [], gepland: [], lijsten: [], afspraken: [], speelt: [], agendas: {} } });
    });
    await context.route(`${baseUrl}/api/huis**`, (route) =>
      route.fulfill({ json: { etages: [{ id: 'beneden', naam: 'Beneden', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', apparaten: [{ id: 'light.bank', naam: 'Lamp bank', soort: 'licht' }, { id: 'cover.screen', naam: 'Screen', soort: 'screen', scherm: { standKiezen: true } }], scenes: [{ id: 'scene.avond', naam: 'Avond' }] }] }] } }),
    );
    await context.route(`${baseUrl}/api/hand**`, (route) =>
      route.fulfill({ json: { aan: true, apparaten: [{ id: 'climate.zolder', naam: 'Airco zolder', kamer: 'Zolder', modi: [{ modus: 'verwarmen', doelC: 20, min: 16, max: 30, stap: 0.5, niet: null }, { modus: 'koelen', doelC: 23, min: 16, max: 30, stap: 0.5, niet: null }] }], schakelaars: [], nu } }),
    );
    await context.route(`${baseUrl}/api/witgoed**`, (route) => route.fulfill({ json: { apparaten: [{ id: 'droger', naam: 'Droger', kan: true, reden: null, gestartMs: null }] } }));
    await context.route(`${baseUrl}/api/vraag**`, (route) =>
      route.fulfill({ json: { vraag: 'tedoen', taal: 'nl', antwoord: 'Zo: elke dag 10 minuten voor zonsondergang, doe de screens dicht.', voorstel: { tekst: 'Doe de screens dicht', wat: 'doe de screens dicht', stappen: [{ pad: 'api/scherm', body: { id: 'cover.screen', actie: 'dicht' } }], moment: { soort: 'zon', zon: 'onder', minuten: -10 }, herhaal: { soort: 'dag' }, ms: nu + 3_600_000 } } }),
    );
    await p.goto(`${baseUrl}/gepland.html`);
    await p.locator('#wand [data-gp-nieuw]').click();
    const wiz = p.locator('#wand .tk-blad');
    const zin = wiz.locator('.tk-zin');
    // Wat (besluit 244): per kamer, meerdere tegelijk; de airco zonder kamer onder Overig.
    await wiz.locator('[data-pl-kies="licht:light.bank"]').click();
    await wiz.locator('[data-pl-kies="klimaat:climate.zolder"]').click();
    // De scène staat niet meer bij Wat (besluit 268): de lamp en het screen.
    expect(await wiz.locator('.tk-kamer', { hasText: 'Woonkamer' }).locator('[data-pl-kies]').count()).toBe(2);
    expect(await zin.textContent()).toBe('Op een moment gaat de lamp bank aan en gaat de airco zolder verwarmen naar 20°.');
    await wiz.locator('[data-pl-verder]').click();
    // Wanneer: om 06:30, op werkdagen.
    await wiz.locator('[data-pl-tijd]').fill('06:30');
    await wiz.locator('[data-pl-tijd]').dispatchEvent('change');
    await wiz.locator('[data-pl-herhaal="werkdagen"]').click();
    await expect.poll(() => wiz.locator('.tk-rechts .tk-komend > div').count()).toBe(4);
    await wiz.locator('[data-pl-verder]').click();
    // Hoe: de airco een halve graad hoger.
    await wiz.locator('[data-pl-doel="1"]').click();
    expect(await zin.textContent()).toBe('Elke werkdag om 06:30 gaat de lamp bank aan en gaat de airco zolder verwarmen naar 20,5°.');
    // Een scène bij de lampen (besluit 268): die start in plaats van de lamp, en de lamp blijft in de zin; Aan zet het terug.
    await wiz.locator('[data-pl-scene]').selectOption('scene.avond');
    expect(await zin.textContent()).toBe('Elke werkdag om 06:30 gaat de lamp bank naar de scène Avond en gaat de airco zolder verwarmen naar 20,5°.');
    await wiz.locator('[data-pl-hoe="licht:aan:1"]').click();
    expect(await zin.textContent()).toBe('Elke werkdag om 06:30 gaat de lamp bank aan en gaat de airco zolder verwarmen naar 20,5°.');
    // Een stuk van de zin opent zijn keuze.
    await zin.locator('[data-pl-stuk="wanneer"]').click();
    expect(await wiz.locator('.tk-paneel').getAttribute('data-stuk')).toBe('wanneer');
    await wiz.locator('[data-pl-verder]').click();
    await wiz.locator('[data-pl-verder]').click();
    expect(await wiz.locator('.tk-paneel').getAttribute('data-stuk')).toBe('klaar');
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland-nieuw.png') });
    await wiz.locator('[data-pl-verder]').click();
    await expect.poll(() => gestuurd.some((b) => b['actie'] === 'plan')).toBe(true);
    expect(gestuurd.find((b) => b['actie'] === 'plan')).toEqual({
      actie: 'plan',
      tekst: 'Lamp bank aan, airco zolder verwarmen tot 20,5°',
      stappen: [
        { pad: 'api/licht', body: { doel: 'lamp', id: 'light.bank', aan: true } },
        { pad: 'api/hand', body: { id: 'climate.zolder', modus: 'verwarmen', doelC: 20.5, tot: 'doel' } },
      ],
      moment: { soort: 'tijd', uur: 6, minuut: 30 },
      herhaal: { soort: 'werkdagen' },
      overslaanWeg: false,
      aan: true,
    });
    await expect.poll(() => p.locator('[data-pl]').count()).toBe(0);
    // Zeg het: een voorstel van de dienst, en meteen naar Klaar.
    await p.locator('#wand [data-gp-nieuw]').click();
    await wiz.locator('.tk-onder [data-pl-stuk="zeg"]').click();
    await wiz.locator('[data-pl-zeg] input').fill('doe elke dag tien minuten voor zonsondergang de screens dicht');
    await wiz.locator('.tk-maak').click();
    await expect.poll(() => wiz.locator('.tk-rechts .tk-komend > div').count()).toBe(4);
    expect(await zin.textContent()).toBe('Elke dag 10 min voor zonsondergang: doe de screens dicht.');
    await p.keyboard.press('Escape');
    // Op de telefoon: van onderen, alles onder elkaar, zonder de kolom rechts.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#tel [data-gp-nieuw]').click();
    const tel = p.locator('#tel .tk-blad');
    await tel.locator('[data-pl-kies]').first().waitFor();
    expect(await tel.locator('.tk-rechts').count()).toBe(0);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-gepland-nieuw-tel.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Besluit 319: een airco met de hand op drogen of ventileren, de knop Uit die
   * zegt wat hij doet, en het tuinhuis met welke kachel en Zet uit; het tuinhuis
   * ook als de klimaatbrug uit staat.
   */
  it('met de hand: drogen met een airco, en het tuinhuis met zijn eigen standen (besluit 319)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const nu = Date.now();
    const modus = (m: string, doel: number, via: string, min = 16, max = 25) => ({ modus: m, doelC: doel, standaardC: doel, min, max, stap: 0.5, via, niet: null });
    const hand = {
      aan: true,
      nu,
      dagdeelTotMs: nu + 5 * 3_600_000,
      apparaten: [
        { id: 'climate.air_conditioning_zolder', actuatorId: 'ac-zolder', naam: 'Airco zolder', kamer: 'Zolder', zoneId: 'zolder', modi: [modus('verwarmen', 19, 'direct')], standen: ['drogen', 'ventilator'], hvac: 'heat', nuC: 17.8, actief: { modus: 'verwarmen', doelC: 20, totMs: nu + 3_600_000 } },
        { id: 'climate.tuinhuis', soort: 'los', actuatorId: null, naam: 'Tuinhuis', kamer: 'Tuinhuis', zoneId: null, modi: [modus('verwarmen', 20, 'direct', 10, 25)], voorinstellingen: ['Haard', 'Heater', 'Beide'], voorinstelling: 'Heater', hvac: 'heat', nuC: 9.7, actief: null },
      ],
      schakelaars: [],
    };
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/hand`, async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: hand });
    });
    try {
      await p.goto(`${baseUrl}/apparaten.html`);
      const laag = p.locator('[data-hand]');
      const open = (id: string) => p.evaluate((x) => (globalThis as unknown as { hand: { openen: (id: string) => Promise<void> } }).hand.openen(x), id);
      // De airco: met de hand aan, dus de knop zegt dat hij ook uitgaat.
      await expect.poll(() => p.evaluate(() => (globalThis as unknown as { hand: { data: () => unknown } }).hand.data() != null), { timeout: 10_000 }).toBe(true);
      await open('climate.air_conditioning_zolder');
      await laag.locator('.hand-blad').waitFor();
      expect(await laag.locator('.hand-terug').textContent()).toBe('Uit, terug naar je regeling');
      // Drogen: geen draaiknop, geen "tot het doel", en zo naar de dienst.
      await laag.locator('[data-hand-modus="drogen"]').click();
      expect(await laag.locator('.hand-wijzer').count()).toBe(0);
      expect(await laag.locator('.hand-stand b').textContent()).toBe('Drogen');
      expect(await laag.locator('[data-hand-tot="doel"]').count()).toBe(0);
      expect(await laag.locator('.hand-hoe').textContent()).toContain('zonder verwarmen of koelen');
      await laag.locator('[data-hand-tot="u1"]').click();
      await laag.locator('[data-hand-zet]').click();
      await expect.poll(() => gestuurd.length).toBe(1);
      expect(gestuurd[0]).toMatchObject({ id: 'climate.air_conditioning_zolder', modus: 'drogen' });
      expect(gestuurd[0]).not.toHaveProperty('doelC');

      // Het tuinhuis, met de klimaatbrug uit: welke stand, verwarmen tot een tijd, en Zet uit.
      hand.aan = false;
      await p.evaluate(() => (globalThis as unknown as { hand: { laad: () => Promise<unknown> } }).hand.laad());
      await open('climate.tuinhuis');
      await laag.locator('.hand-blad h2', { hasText: 'Tuinhuis' }).waitFor();
      expect(await laag.locator('[data-hand-voor][aria-pressed="true"]').textContent()).toBe('Heater');
      await laag.locator('[data-hand-voor="Beide"]').click();
      await laag.locator('[data-hand-doel="1"]').click();
      expect(await laag.locator('[data-hand-zet]').isDisabled()).toBe(false);
      await laag.locator('[data-hand-zet]').click();
      await expect.poll(() => gestuurd.length).toBe(2);
      expect(gestuurd[1]).toMatchObject({ id: 'climate.tuinhuis', modus: 'verwarmen', doelC: 20.5, voorinstelling: 'Beide' });
      // Na Zet gaat het blad dicht; daarna opnieuw open voor Zet uit.
      await expect.poll(() => p.locator('[data-hand] .hand-blad').count(), { timeout: 5_000 }).toBe(0);
      await open('climate.tuinhuis');
      await laag.locator('[data-hand-uit]').click();
      await expect.poll(() => gestuurd.length).toBe(3);
      expect(gestuurd[2]).toEqual({ id: 'climate.tuinhuis', uit: true });
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  /*
   * Klimaat met de hand (besluit 235): een knop op Apparaten opent de laag met
   * de apparaten en het blad; de zolder warm gaat direct, met een eindtijd.
   */
  it('bedient een klimaatapparaat vanaf zijn kaart bij Apparaten, ook tot het doel (besluit 238)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const nu = Date.now();
    const modus = (m: string, doel: number, via: string, niet: string | null = null) => ({ modus: m, doelC: doel, standaardC: doel, min: 16, max: 25, stap: 0.5, via, niet });
    const hand = {
      aan: true,
      nu,
      dagdeelTotMs: nu + 5 * 3_600_000,
      apparaten: [
        { id: 'climate.beneden', actuatorId: 'nest', naam: 'Nest beneden', kamer: 'Woonkamer', zoneId: 'woonkamer', modi: [modus('verwarmen', 20, 'knop')], hvac: 'heat', nuC: 19.6, actief: { modus: 'verwarmen', doelC: 21, totMs: nu + 5 * 3_600_000 } },
        { id: 'climate.air_conditioning_zolder', actuatorId: 'ac-zolder', naam: 'Airco zolder', kamer: 'Zolder', zoneId: 'zolder', modi: [modus('verwarmen', 19, 'direct'), modus('koelen', 24, 'knop', 'koelstrategie')], hvac: 'off', nuC: 17.8, actief: null },
      ],
      schakelaars: [],
    };
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/hand`, async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: hand });
    });
    await p.goto(`${baseUrl}/apparaten.html`);
    // De knop Met de hand en de lijst zijn weg; een tik op de kaart opent het blad.
    expect(await p.locator('[data-hand-open]').count()).toBe(0);
    const zolder = p.locator('#wand .app[data-klimaat="climate.air_conditioning_zolder"]');
    await zolder.waitFor({ timeout: 10_000 });
    // Wat met de hand staat, in zonkleur op de kaart.
    expect(await p.locator('#wand .app[data-klimaat="climate.beneden"]').textContent()).toMatch(/met de hand op 21° · tot \d\d:\d\d/i);
    await zolder.click();
    const laag = p.locator('[data-hand]');
    await laag.locator('.hand-blad').waitFor();
    expect(await laag.locator('.hand-blad h2').textContent()).toBe('Airco zolder');
    expect(await zolder.getAttribute('class')).toContain('gekozen');
    expect(await laag.locator('.hand-hoe').textContent()).toContain('zelf op verwarmen');
    await laag.locator('[data-hand-doel="1"]').click();
    expect(await laag.locator('.hand-wijzer').textContent()).toContain('19,5°');
    // Tot het doel: terug zodra het er is, uiterlijk aan het eind van het dagdeel.
    await laag.locator('[data-hand-tot="doel"]').click();
    expect(await laag.locator('.hand-hoe').textContent()).toContain('Tot het 19,5° is');
    expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-blad.png') });
    await laag.locator('[data-hand-zet]').click();
    await expect.poll(() => gestuurd.length).toBe(1);
    expect(gestuurd[0]).toMatchObject({ id: 'climate.air_conditioning_zolder', modus: 'verwarmen', doelC: 19.5, totDoel: true });
    expect(Number(gestuurd[0]!['totMs']) - nu).toBeGreaterThan(4 * 3_600_000);
    // Koelen kan niet zolang de koelstrategie uit staat.
    await zolder.click();
    await laag.locator('[data-hand-modus="koelen"]').click();
    expect(await laag.locator('.hand-hoe').textContent()).toContain('Koelen staat uit in je regeling');
    expect(await laag.locator('[data-hand-zet]').isDisabled()).toBe(true);
    await p.keyboard.press('Escape');
    expect(await laag.count()).toBe(0);
    // Op de telefoon: het blad van onderen, over de hele breedte; ook op een telefoon breder dan
    // 390, waar de klasse tel uit kit.css het blad eerst 390 breed hield (2 november 2026).
    await p.setViewportSize({ width: 430, height: 932 });
    // Op de telefoon staat elke soort dicht (stap 4): eerst Klimaat open.
    await p.locator('#tel [data-vouw="klimaat"]').click();
    await p.locator('#tel .app[data-klimaat="climate.beneden"]').click();
    await p.locator('.hand-laag.op-tel .hand-blad').waitFor();
    expect(await p.locator('.hand-laag.op-tel .hand-terug').textContent()).toBe('Terug naar je regeling');
    expect(await p.locator('.hand-laag.op-tel').evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(430);
    expect(await p.locator('.hand-laag.op-tel .hand-vel').evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(430);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-blad-tel.png') });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Met de hand in twee richtingen (besluit 367): wat iemand aan het apparaat
   * zelf bijstelde, staat in het blad van het apparaat en in Wat er meespeelt,
   * met de weg terug naar automatisch. Op de wand passen de vier knoppen van Hoe
   * lang in hun vak. Met een nagebootste vinger, op de wand en de telefoon.
   */
  it('met de hand in twee richtingen: zelf aan het apparaat, en terug naar automatisch (besluit 367)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const nu = Date.now();
    const modus = (m: string, doel: number, via: string) => ({ modus: m, doelC: doel, standaardC: doel, min: 16, max: 25, stap: 0.5, via, niet: null });
    // Het eind van het dagdeel op 22:00 vandaag of morgen, zoals de dienst het geeft: "Tot 22:00" is de langste knop.
    const tien = new Date(nu);
    tien.setHours(22, 0, 0, 0);
    if (tien.getTime() <= nu) tien.setDate(tien.getDate() + 1);
    const hand = {
      aan: true,
      nu,
      dagdeelTotMs: tien.getTime(),
      apparaten: [
        { id: 'climate.beneden', actuatorId: 'nest', naam: 'Nest (beneden)', kamer: 'Woonkamer', zoneId: 'woonkamer', modi: [modus('verwarmen', 20, 'knop')], hvac: 'heat', nuC: 19.6, actief: null, ingreep: { sindsMs: nu - 600_000, totMs: tien.getTime(), tot: 'doel', stand: 'heat', doelC: 21, was: 'heat', wasC: 20 } },
      ],
      schakelaars: [],
    };
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/hand`, async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: hand });
    });
    await p.goto(`${baseUrl}/apparaten.html#klimaat-climate.beneden`);
    // Vanuit Wat er meespeelt: het blad van het apparaat gaat meteen open.
    const laag = p.locator('[data-hand]');
    await laag.locator('.hand-blad').waitFor({ timeout: 10_000 });
    expect(await laag.locator('.hand-blad h2').textContent()).toBe('Nest (beneden)');
    expect(await laag.locator('.hand-blad').textContent()).toContain('zelf op 21° gezet · tot het 21° is');
    // De vier knoppen van Hoe lang: elk woord in zijn knop, en alles binnen het blad.
    const knoppen = laag.locator('.hand-vraag .hand-seg').first().locator('button');
    const teksten = await knoppen.allTextContents();
    expect(teksten).toHaveLength(4);
    expect(teksten.join(' | ')).toMatch(/^1 uur \| 2 uur \| Tot \d\d:00 \| Tot 21°$/);
    const past = await knoppen.evaluateAll((els) => els.map((b) => b.scrollWidth <= b.clientWidth + 1));
    expect(past).toEqual([true, true, true, true]);
    const blad = (await laag.locator('.hand-blad').boundingBox())!;
    const seg = (await laag.locator('.hand-vraag .hand-seg').first().boundingBox())!;
    expect(seg.x + seg.width).toBeLessThanOrEqual(blad.x + blad.width + 1);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-zelf-blad.png') });
    // Terug naar je regeling: ook zonder iets met de hand uit de app.
    await laag.locator('[data-hand-terug]').tap();
    await expect.poll(() => gestuurd.length).toBe(1);
    expect(gestuurd[0]).toEqual({ id: 'climate.beneden', terug: true });

    // Thuis, Wat er meespeelt: wanneer en wat, de weg naar het apparaat, en terug naar automatisch.
    const hoe = 'Om 12:05 zelf van 20° op 21° gezet, aan het apparaat of in een andere app. Tot de kamer 21° is, uiterlijk 22:00, dan weer automatisch.';
    await context.route(`${baseUrl}/api/state`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: { stand?: { soort: string | null; meldingen: unknown[] } } };
      if (j.bewoner?.stand) {
        j.bewoner.stand.soort = 'hand';
        j.bewoner.stand.meldingen = [{ soort: 'hand', wat: 'Nest (beneden) met de hand', hoe, waarde: 'tot 22:00', id: 'climate.beneden', terug: true }];
      }
      await route.fulfill({ response: r, json: j });
    });
    for (const [naam, scherm] of [
      ['wand', { width: 1280, height: 800 }],
      ['telefoon', { width: 390, height: 844 }],
    ] as const) {
      await p.setViewportSize(scherm);
      await p.goto(`${baseUrl}/thuis.html`);
      const knop = p.locator(`${naam === 'wand' ? '#wand' : '#tel'} [data-modus]`).first();
      await knop.waitFor({ timeout: 10_000 });
      await knop.tap();
      const kies = p.locator('[data-kiesblad][data-blad="modus"]');
      await kies.waitFor();
      // De melding van de Nest zelf: er kan een andere melding met de hand bovenaan staan, afhankelijk van het uur.
      const mee = kies.locator('.sb-mee', { hasText: 'Nest (beneden)' }).first();
      expect(await mee.locator('small').textContent()).toBe(hoe);
      expect(await mee.locator('.sb-doen a').getAttribute('href')).toBe('apparaten.html#klimaat-climate.beneden');
      expect(await mee.locator('[data-stand-terug]').textContent()).toBe('Terug naar automatisch');
      // Een kleine knop naast de link, geen grote hoofdknop.
      const tk = (await mee.locator('[data-stand-terug]').boundingBox())!;
      expect(tk.height).toBeLessThanOrEqual(32);
      expect(await mee.locator('[data-stand-terug]').evaluate((e) => e.classList.contains('knop-licht'))).toBe(false);
      // Alles binnen het blad, ook op de telefoon.
      expect(await kies.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      const b = (await kies.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(scherm.width + 1);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-zelf-stand-${naam}.png`) });
      await mee.locator('[data-stand-terug]').tap();
      await expect.poll(() => gestuurd.length).toBe(naam === 'wand' ? 2 : 3);
      expect(gestuurd.at(-1)).toEqual({ id: 'climate.beneden', terug: true });
    }
    await context.unrouteAll({ behavior: 'wait' });
    expect(fouten).toEqual([]);
    await context.close();
  }, 40_000);

  it('is als app te installeren: een manifest met iconen, en een service worker', async () => {
    const res = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(res.headers.get('content-type')).toContain('application/manifest+json');
    const m = (await res.json()) as { start_url: string; display: string; icons: { src: string; sizes: string }[] };
    expect(m).toMatchObject({ start_url: 'thuis.html', display: 'standalone' });
    for (const icoon of m.icons) expect((await fetch(`${baseUrl}/${icoon.src}`)).headers.get('content-type')).toBe('image/png');
    expect((await fetch(`${baseUrl}/sw.js`)).status).toBe(200);
    const thuis = await (await fetch(`${baseUrl}/thuis.html`)).text();
    expect(thuis).toContain('rel="manifest"');
  });

  /*
   * Aanbellen (besluit 107): elke open pagina toont het beeld van de deurbel,
   * en sluit het weer.
   */
  it('toont het beeld van de deurbel als er wordt aangebeld', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/opbrengst.html`);
    // Bellen tot de pagina het laat zien: een kijker van een eerdere test kan
    // nog als open tellen terwijl de stroom van deze pagina er nog niet is.
    await expect
      .poll(async () => {
        server.ring('camera.camera_oprit_vloeiend', 'Camera oprit');
        return p.locator('.aanbel', { hasText: 'Er wordt aangebeld' }).count();
      }, { timeout: 10_000 })
      .toBeGreaterThan(0);
    await expect.poll(() => p.evaluate<number>("document.querySelector('.aanbel img')?.naturalWidth ?? 0")).toBeGreaterThan(0);
    // Het hele beeld past in het vak, niets valt eronder weg.
    const past = await p.evaluate<boolean>("(() => { const v = document.querySelector('.aanbel-beeld').getBoundingClientRect(); const i = document.querySelector('.aanbel img').getBoundingClientRect(); return i.bottom <= v.bottom + 1 && i.right <= v.right + 1 && i.height > 0; })()");
    expect(past).toBe(true);
    await p.locator('.aanbel [data-bel-dicht]').click();
    await p.locator('.aanbel').waitFor({ state: 'detached' });
    // Geeft het gekozen beeld niets en blijft live leeg, dan toch beeld: een plaatje
    // van het volgende beeld van dezelfde camera, en daarna elke seconde een nieuw.
    server.ring('camera.deurbel_duidelijk', 'Deurbel', { seconden: 30, schermAan: true, reserve: ['camera.deurbel_vloeiend'] });
    await expect.poll(() => p.evaluate<number>("document.querySelector('.aanbel img')?.naturalWidth ?? 0")).toBeGreaterThan(0);
    const eerste = await p.evaluate<string>("document.querySelector('.aanbel img').src");
    await expect.poll(() => p.evaluate<string>("document.querySelector('.aanbel img')?.src ?? ''"), { timeout: 9_000 }).not.toBe(eerste);
    await p.locator('.aanbel [data-bel-dicht]').click();
    await p.locator('.aanbel').waitFor({ state: 'detached' });
    // Rook (21 oktober 2026, schets Wand-Rook): op elke pagina, met de kamer en
    // wat de andere melders zien. Sluiten houdt hem weg tot er iets nieuws is;
    // ziet niemand meer iets, dan gaat hij vanzelf weg.
    const melders = [
      { id: 'binary_sensor.rook_keuken', naam: 'Rookmelder keuken', kamer: 'Keuken', gevaar: 'rook' as const, sindsMs: Date.UTC(2026, 9, 21, 10, 41) },
      { id: 'binary_sensor.rook_entree', naam: 'Rookmelder entree', kamer: 'Entree', gevaar: null, sindsMs: null },
    ];
    server.alarm(melders);
    const alarm = p.locator('.alarmlaag');
    await alarm.locator('h1', { hasText: 'Rook in de keuken' }).waitFor();
    expect(await alarm.textContent()).toContain('Entree');
    expect(await alarm.textContent()).toContain('bel 112');
    await alarm.locator('[data-alarm-dicht]').click();
    await alarm.waitFor({ state: 'detached' });
    server.alarm(melders);
    await p.waitForTimeout(300);
    expect(await alarm.count()).toBe(0);
    // Nu ook koolmonoxide in de entree: dan weer.
    server.alarm([melders[0]!, { ...melders[1]!, gevaar: 'co', sindsMs: Date.UTC(2026, 9, 21, 10, 43) }]);
    await alarm.waitFor();
    server.alarm(melders.map((m) => ({ ...m, gevaar: null, sindsMs: null })));
    await alarm.waitFor({ state: 'detached' });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Kamer in ontwerp 2 (besluit 104; schetsen Wand-Kamer en Wand-Bedienen): de
   * etage met de gekozen kamer, het blad met wat erin is, en per apparaat een
   * blad. Klimaat zegt wat het huis zou doen; een lamp schakelt echt.
   */
  /*
   * De lampschakelaar, voor elke pagina dezelfde (bevinding 2 december 2026): hij
   * gaat om op het moment dat je tikt, een tweede tik vlak erna telt niet, en
   * hij houdt de stand vast tot Home Assistant hem doorgeeft (die meldt hier nooit).
   */
  for (const [stand, scherm] of [
    ['wand', { viewport: { width: 1280, height: 800 } }],
    ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ] as [string, BrowserContextOptions][]) {
    it(`zet een lamp meteen om, telt een tweede tik niet en houdt de stand vast (${stand})`, async () => {
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const tik = async (sel: string) => {
        const k = p.locator(`${sel} >> visible=true`).first();
        if (stand === 'telefoon') await k.tap({ timeout: 5_000 });
        else await k.click({ timeout: 5_000 });
      };
      try {
        // Apparaten: de schakelaar staat om in dezelfde tel als de tik, nog voor er iets opnieuw getekend is.
        await p.goto(`${baseUrl}/apparaten.html`);
        await p.waitForFunction("[...document.querySelectorAll('[data-lamp]:not([disabled])')].some((k) => k.getClientRects().length > 0)", null, { timeout: 10_000 });
        const voor = lightCalls.length;
        const meteen = await p.evaluate<{ id: string; was: string; nu: string }>(`(() => {
          const k = [...document.querySelectorAll('[data-lamp]:not([disabled])')].find((x) => x.getClientRects().length > 0);
          const was = k.getAttribute('aria-checked');
          k.click();
          return { id: k.dataset.lamp, was, nu: k.getAttribute('aria-checked') };
        })()`);
        expect(meteen.nu).toBe(String(meteen.was !== 'true'));
        const lamp = `[data-lamp="${meteen.id}"]`;
        // Vlak erna nog een keer: telt niet, en de schakelaar blijft staan.
        await tik(lamp);
        await expect.poll(() => lightCalls.length - voor).toBe(1);
        await p.waitForTimeout(1_500);
        expect(lightCalls.length - voor).toBe(1);
        expect(await p.locator(`${lamp} >> visible=true`).first().getAttribute('aria-checked')).toBe(meteen.nu);
        // Na een tel weer wel: terug zoals hij stond.
        await tik(lamp);
        await expect.poll(() => lightCalls.length - voor).toBe(2);
        await expect.poll(() => p.locator(`${lamp} >> visible=true`).first().getAttribute('aria-checked')).toBe(meteen.was);

        // Kamer: dezelfde schakelaar, ook als je twee keer snel tikt.
        const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; apparaten: { id: string; soort: string }[] }[] }[] };
        const metLamp = huisNu.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.soort === 'licht'))!;
        await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metLamp.id)}`);
        const plek = stand === 'telefoon' ? '#tel' : '#wand';
        const schakel = `${plek} [data-blad] [data-schakel]`;
        await p.locator(schakel).first().waitFor({ timeout: 10_000 });
        const was = await p.locator(schakel).first().getAttribute('aria-checked');
        const n = lightCalls.length;
        await tik(schakel);
        await tik(schakel);
        await expect.poll(() => lightCalls.length - n).toBe(1);
        await p.waitForTimeout(1_500);
        expect(lightCalls.length - n).toBe(1);
        expect(await p.locator(schakel).first().getAttribute('aria-checked')).toBe(String(was !== 'true'));
        expect(fouten).toEqual([]);
      } finally {
        await context.close();
      }
    }, 40_000);
  }

  it('toont Kamer van ontwerp 2, met het blad van een klimaatapparaat en een lamp die schakelt', async () => {
    const context = await browser.newContext({ viewport: { width: 1340, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; zoneId: string | null; apparaten: { id: string; soort: string }[] }[] }[] };
    const kamers = huisNu.etages.flatMap((e) => e.ruimtes);
    const metKlimaat = kamers.find((r) => r.zoneId && r.apparaten.some((d) => d.soort === 'klimaat'))!;
    const metLamp = kamers.find((r) => r.apparaten.some((d) => d.soort === 'licht'))!;

    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metKlimaat.id)}`);
    await p.locator('#wand [data-blad] .bladkop').waitFor();
    // Het huis met tikvlakken, en de wand zonder scrollen.
    await p.locator('#wand svg.sc-huis .sc-tik').first().waitFor();
    expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
    // De etages naast elkaar van beneden naar boven, buiten achteraan (besluit 131).
    const naast = await p.locator('#wand [data-etages] button').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-etage')));
    const binnen = huisNu.etages.map((e) => (e as unknown as { id: string }).id).filter((id) => id !== 'buiten' && naast.includes(id));
    expect(naast.filter((id) => id !== 'buiten')).toEqual([...binnen].reverse());
    if (naast.includes('buiten')) expect(naast.at(-1)).toBe('buiten');
    // Een klimaatapparaat: het blad zegt wat het huis zou doen, en schakelt niets.
    await p.locator('#wand [data-blad] .rij[data-open]').first().click();
    await p.locator('#wand [data-blad] .doelrij').waitFor();
    await p.locator('#wand [data-blad] [data-doel="0.5"]').click();
    await p.locator('#wand [data-blad] [data-wens]').first().click();
    await p.locator('#wand [data-gezegd]').filter({ hasText: 'zou' }).waitFor();
    await p.locator('#wand [data-blad] [data-terug]').click();
    await p.locator('#wand [data-blad] .bladkop').waitFor();

    // De camera op de oprit: het beeld, want deze browser is ingelogd. Eerst
    // tot een beeld van een eerdere test (de deurbel) dicht is: op een trage
    // CI duurde dat langer dan vijf tellen (17 oktober 2026).
    await expect.poll(() => liveOpen, { timeout: 15_000 }).toBe(0);
    const oprit = kamers.find((r) => r.apparaten.some((d) => d.soort === 'camera'))!;
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(oprit.id)}/camera.camera_oprit_vloeiend`);
    await p.locator('#wand .camerabeeld img').waitFor();

    // In het blad van de oprit blijft het live beeld staan, ook als het huis ververst.
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(oprit.id)}`);
    await p.locator('#wand .camerabeeld[data-gestart] img').waitFor();
    await p.waitForTimeout(2500);
    expect(await p.evaluate<number>("document.querySelector('#wand .camerabeeld img')?.naturalWidth ?? 0")).toBeGreaterThan(0);
    // Precies één: het beeld van deze kamer, en geen achtergebleven stroom van het blad ervoor.
    await expect.poll(() => liveOpen, { timeout: 5_000 }).toBe(1);
    // Een andere kamer: het beeld stopt.
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metKlimaat.id)}`);
    await expect.poll(() => liveOpen).toBe(0);

    // Een lamp: de schakelaar gaat via de deur naar Home Assistant.
    const voor = lightCalls.length;
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metLamp.id)}`);
    const schakel = p.locator('#wand [data-blad] [data-schakel]').first();
    const was = await schakel.getAttribute('aria-checked');
    await schakel.click();
    await expect.poll(() => lightCalls.length).toBeGreaterThan(voor);
    // Home Assistant meldt de nieuwe stand hier nooit: de schakelaar blijft toch
    // staan op wat je koos, en springt niet terug (besluit 128).
    await p.waitForTimeout(1500);
    expect(await p.locator('#wand [data-blad] [data-schakel]').first().getAttribute('aria-checked')).toBe(String(was !== 'true'));

    // Scènes pas bij een lamp, en dan alleen die erbij horen, elke naam één keer.
    const metSfeer = kamers.find((r) => r.apparaten.some((d) => d.id === 'light.sfeerverlichting'))!;
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metSfeer.id)}`);
    await p.locator('#wand [data-blad] .bladkop').waitFor();
    expect(await p.locator('#wand [data-blad] .scene').count()).toBe(0);
    await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(metSfeer.id)}/light.sfeerverlichting`);
    await p.locator('#wand [data-blad] .scene').first().waitFor();
    const namen = await p.locator('#wand [data-blad] .scene').allTextContents();
    expect(new Set(namen).size).toBe(namen.length);
    // Een scène kiezen gaat door de deur van de scènes (besluit 100).
    const scenesVoor = sceneCalls.length;
    await p.locator('#wand [data-blad] .scene').first().click();
    await expect.poll(() => sceneCalls.length).toBeGreaterThan(scenesVoor);
    expect(fouten).toEqual([]);
    await context.close();
  }, 40_000);

  /*
   * Buiten als echte plekken (besluit 269, issues 152 en 153): de voordeur is er
   * altijd, en elk deel rond het huis dat aan staat kan apparaten hebben, ook
   * zonder gebied in Home Assistant. De app maakt de plek aan als je er een
   * apparaat heen zet: sinds besluit 317 in Je huis, bij Waar staat hij? Op
   * Thuis opent een tik op de voordeur zijn blad.
   */
  it('Apparaten: een klimaatapparaat dat op zon kan maar er niet op staat, wijst naar De zon verdelen (besluit 345)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/apparaten.html`);
      await p.locator('#wand .glas.app').first().waitFor({ timeout: 15_000 });
      const regels = p.locator('#wand [data-opzon-klimaat]');
      await expect.poll(() => regels.count(), { timeout: 10_000 }).toBeGreaterThan(0);
      // Alleen op een kaart die nog niet Helpt op zon.
      const kaarten = await regels.evaluateAll((els) => els.map((e) => e.closest('.app')!.textContent ?? ''));
      for (const k of kaarten) expect(k).not.toContain('Helpt op zon');
      const doel = await regels.first().getAttribute('data-opzon-klimaat');
      await regels.first().click();
      await p.waitForURL(/energie\.html#zon/);
      expect(doel).toBe('energie.html#zon');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  /*
   * Buiten als eigen tekening (19 november 2026, schets Wand-Huis-Buiten): het
   * erf met het huis als vast vak. Een vak over het huis heen laat het huis
   * staan; bij Wat is dit? staan de ruimtes buiten, zonder het huis; een tik op
   * het huis gaat naar binnen. Met een nagebootste vinger.
   */
  it('tekent buiten het erf met het huis als vast vak, en een tik op het huis geeft zijn blad met Naar binnen', async () => {
    const was = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('#wand #tekening [data-l="vlak"] g')`, null, { timeout: 15_000 });
      // Buiten is de tab Erf (stap 4, besluit 369).
      expect(await p.locator('#wand [data-stand="erf"][aria-pressed="true"]').count()).toBe(1);
      const huisVak = await p.evaluate<number | null>(`(() => { const v = window.tekenaar.vloer(); const e = Object.entries(v.ruimtes).find(([, r]) => r.kamer === '@huis'); return e ? Number(e[0]) : null; })()`);
      expect(huisVak).not.toBeNull();
      const cellen = () => p.evaluate<number>(`window.tekenaar.vloer().cel.filter((c) => c === ${huisVak}).length`);
      const voor = await cellen();
      const m = await p.evaluate<{ x0: number; y0: number; x1: number; y1: number }>(`(() => { const t = window.tekenaar; const m = t.maten(t.vloer())[${huisVak}]; return { x0: m.x0 - t.MARGE, y0: m.y0 - t.MARGE, x1: m.x1 - t.MARGE, y1: m.y1 - t.MARGE }; })()`);
      const v = await vinger(p);
      await v.log();
      // Een vak dwars over het huis: het huis blijft heel.
      await v.veeg([(m.x0 - 12) / 10, (m.y0 + 10) / 10], [m.x0 / 10, (m.y0 + 20) / 10], [(m.x1 + 12) / 10, (m.y0 + 30) / 10]);
      expect(await v.log()).toBe('pointerdown pointerup');
      expect(await cellen()).toBe(voor);
      // Wat is dit? de ruimtes buiten, het huis niet.
      const blad = p.locator('#wand #blad');
      await blad.locator('h4', { hasText: 'Wat is dit?' }).waitFor();
      expect(await blad.locator('[data-ht="noem"][data-kamer="@huis"]').count()).toBe(0);
      expect(await blad.textContent()).not.toContain('Hal');
      // Een tik op het huis (20 november 2026): zijn blad, niet meteen naar binnen; daar gaat Naar binnen naar de begane grond.
      await v.tik((m.x0 + m.x1) / 20, (m.y0 + m.y1) / 20);
      await p.locator('#wand #blad [data-ht="naar-binnen"]').waitFor({ timeout: 5_000 });
      expect(await p.evaluate<string>('window.tekenaar.st.etage')).toBe('buiten');
      await p.locator('#wand #blad [data-ht="naar-binnen"]').click();
      await expect.poll(() => p.evaluate<string>('window.tekenaar.st.etage'), { timeout: 5_000 }).not.toBe('buiten');
      expect(fouten).toEqual([]);
    } finally {
      if (was) await layoutStore.save(was);
      await context.close();
    }
  }, 40_000);

  /* Een buitenunit op het huis of de garage (besluit 376) houdt zijn kamer buiten; Erf zet hem op zijn plek, niet terug in die kamer (besluit 377). */
  it('laat een buitenunit op het huis bij Erf op zijn plek staan', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('#wand #tekening [data-l="vlak"] g')`, null, { timeout: 15_000 });
      const uit = await p.evaluate(`(() => {
        const t = window.tekenaar;
        const v = t.vloer();
        const huis = Object.entries(v.ruimtes).find(([, r]) => r.kamer === '@huis');
        const ander = Object.values(v.ruimtes).find((r) => r.kamer && !String(r.kamer).startsWith('@'));
        const unit = t.st.apparaten.find((a) => a.soort === 'buitenunit');
        if (!huis || !ander || !unit) return 'geen huis, ruimte of buitenunit';
        const i = v.cel.indexOf(Number(huis[0]));
        unit.kamer = ander.kamer;
        unit.plek = { etage: 'buiten', x: (i % v.W) + 0.5, y: Math.floor(i / v.W) + 0.5 };
        const q = t.apparaatPunten().find((q) => q.a.id === unit.id);
        return q ? { zelf: q.zelf, x: q.x === unit.plek.x, y: q.y === unit.plek.y } : 'niet getekend';
      })()`);
      expect(uit).toEqual({ zelf: true, x: true, y: true });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  it('Je huis op de telefoon: Buiten opent zijn blad in beeld (18-11)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    // Het voorbeeldhuis zonder kaart en zonder tekening is het Standaardhuis, zonder Erf (stap 5): hier Zelf tekenen.
    const was = layoutStore.current ?? ((await (await fetch(`${baseUrl}/api/indeling`)).json()) as { voorstel: NonNullable<typeof layoutStore.current> }).voorstel;
    expect(await layoutStore.save({ ...was, manier: 'zelf' })).toMatchObject({ ok: true });
    try {
      await p.goto(`${baseUrl}/jehuis.html#bg`);
      const knop = p.locator('#tel .hm-seg [data-stand="erf"]');
      await knop.waitFor({ timeout: 15_000 });
      // Buiten is de tab Erf (stap 4): de eerste tik opent de tekening van buiten, de tweede zijn blad.
      await knop.tap();
      await expect.poll(() => p.evaluate('window.tekenaar.st.etage'), { timeout: 5000 }).toBe('buiten');
      await knop.tap();
      await expect.poll(() => p.evaluate('window.tekenaar.st.blad?.naam ?? null'), { timeout: 5000 }).toBe('buiten');
      // De bovenkant van het blad staat in beeld, niet onder de tekening.
      await expect.poll(() => p.locator('#blad').evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= -1 && r.top < 844 / 2; }), { timeout: 5000 }).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      await layoutStore.save(was);
    }
  }, 30_000);

  it('maakt buiten plekken voor apparaten, ook zonder gebied in Home Assistant, met de voordeur (besluit 269)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5000 };
    // Zonder eigen indeling (deze test alleen): het voorstel uit Home Assistant.
    const start = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const voor = start ?? ((await (await fetch(`${baseUrl}/api/indeling`)).json()) as { voorstel: NonNullable<typeof start> }).voorstel;
    // Een garage die aan staat, maar zonder ruimte; en nog geen voordeur.
    const weg = new Set(voor.kamers.filter((k) => k.etage === 'buiten' && (k.buiten?.soort === 'garage' || k.buiten?.soort === 'voordeur' || /garage|voordeur/i.test(k.naam))).map((k) => k.id));
    const rondAlles = { oprit: true, auto: false, voortuin: false, tuin: true, terras: false, balkon: false, tuinhuis: false, garage: true, carport: false, schuur: false, jacuzzi: false, border: false, allebei: false };
    const opgeslagen = await layoutStore.save({
      ...voor,
      rond: { ...rondAlles, ...voor.rond, garage: true, terras: false },
      kamers: voor.kamers.filter((k) => !weg.has(k.id) && k.buiten?.soort !== 'terras'),
      apparaten: Object.fromEntries(Object.entries(voor.apparaten).filter(([, a]) => !weg.has(a.kamer))),
    });
    expect(opgeslagen).toMatchObject({ ok: true });
    try {
      const plek = (soort: string) => layoutStore.current?.kamers.find((k) => k.buiten?.soort === soort);
      // In Je huis, bij Apparaten: een apparaat aantikken en bij Waar staat hij? een plek buiten kiezen.
      const zetBuiten = async (naam: string) => {
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg/apparaten`);
        await p.waitForFunction(`window.tekenaar && window.tekenaar.st.apparaten.some((a) => a.kamer)`, null, { timeout: 15_000 });
        const app = await p.evaluate<string>('window.tekenaar.st.apparaten.find((a) => a.kamer).id');
        await p.evaluate(`window.tekenaar.kies({ soort: 'apparaat', id: ${JSON.stringify(app)} })`);
        await p.locator('#wand [data-ht="app-waar"]').click(kort);
        const knop = p.locator('#wand [data-actie="app-buiten"]', { hasText: naam });
        // Ook wat nog niet aan staat, zoals het terras (18-11).
        expect(await p.locator('#wand [data-actie="app-buiten"]').allTextContents()).toEqual(expect.arrayContaining(['Voordeur', 'Garage', 'Terras']));
        await knop.click(kort);
        return app;
      };
      // De voordeur: de plek komt erbij, zonder gebied in Home Assistant.
      const bijDeur = await zetBuiten('Voordeur');
      await expect.poll(() => plek('voordeur')?.naam, kort).toBe('Voordeur');
      expect(plek('voordeur')).toMatchObject({ etage: 'buiten', haGebied: null, zones: [] });
      await expect.poll(() => layoutStore.current?.apparaten[bijDeur]?.kamer, kort).toBe(plek('voordeur')!.id);
      // De garage, die nog geen ruimte had: binnen en buiten staan apart.
      const inGarage = await zetBuiten('Garage');
      await expect.poll(() => plek('garage')?.naam, kort).toBe('Garage');
      await expect.poll(() => layoutStore.current?.apparaten[inGarage]?.kamer, kort).toBe(plek('garage')!.id);
      // Het terras stond uit: kiezen zet het aan, met een ruimte erbij.
      const opTerras = await zetBuiten('Terras');
      await expect.poll(() => plek('terras')?.naam, kort).toBe('Terras');
      expect(layoutStore.current?.rond?.terras).toBe(true);
      await expect.poll(() => layoutStore.current?.apparaten[opTerras]?.kamer, kort).toBe(plek('terras')!.id);

      // Op Thuis: een tik op de voordeur opent zijn blad.
      await p.goto(`${baseUrl}/thuis.html`);
      const tik = p.locator(`svg .sc-tik[data-kamer="${plek('voordeur')!.id}"]`).locator('visible=true').first();
      await tik.waitFor({ timeout: 15_000 });
      // Thuis tekent het huis opnieuw bij elke nieuwe stand: dan is het vlak van zonet weg. Opnieuw zoeken en tikken.
      const voordeur = p.locator('.weerkop h2', { hasText: 'Voordeur' }).locator('visible=true').first();
      await expect.poll(async () => (await voordeur.isVisible()) || (await tik.click({ force: true, timeout: 2000 }).then(() => voordeur.waitFor({ timeout: 2000 })).then(() => true, () => false)), { timeout: 15_000 }).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      if (start) await layoutStore.save(start);
      await context.close();
    }
  }, 45_000);

  /*
   * De thuisaccu op zijn plek (besluit 270, idee 123): aan de gevel, in de
   * garage, of binnen in een kamer. Bij Je huis › Buiten kies je het (besluit
   * 317); in de garage staat hij op Thuis ook in het blad van de garage.
   */
  it('zet de thuisaccu in de garage of binnen, en toont hem in het blad van de garage (besluit 270)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5000 };
    const start = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const voor = start ?? ((await (await fetch(`${baseUrl}/api/indeling`)).json()) as { voorstel: NonNullable<typeof start> }).voorstel;
    const rondAlles = { oprit: true, auto: false, voortuin: false, tuin: true, terras: false, balkon: false, tuinhuis: false, garage: true, carport: false, schuur: false, jacuzzi: false, border: false, allebei: false };
    const { accu: _weg, ...zonder } = voor;
    expect(await layoutStore.save({ ...zonder, rond: { ...rondAlles, ...voor.rond, garage: true } })).toMatchObject({ ok: true });
    extraOpslag = { batterij: { id: 'sessy', naam: 'Sessy', pct: 64, vermogenW: 1200, stand: 'laadt' }, auto: null, autos: [] };
    try {
      await p.goto(`${baseUrl}/jehuis.html#buiten/rond`);
      const keuze = p.locator('#wand #blad [data-ht-ix="accu"]');
      await keuze.waitFor({ timeout: 15_000 });
      expect(await keuze.inputValue()).toBe('gevel');
      expect(await keuze.getAttribute('aria-label')).toBe('Waar staat de thuisaccu?');
      await keuze.selectOption('garage');
      await expect.poll(() => layoutStore.current?.accu, kort).toEqual({ plek: 'garage', kamer: null });

      // De garage als plek (een apparaat erin, besluit 269), en op Thuis zijn blad met de accu.
      const garage = () => layoutStore.current?.kamers.find((k) => k.buiten?.soort === 'garage');
      if (!garage()) {
        const nu = layoutStore.current!;
        const plek = { id: 'garage', naam: 'Garage', etage: 'buiten', buiten: { soort: 'garage', auto: false, tuinhuis: false }, zones: [], regelzone: null, haGebied: null } as unknown as (typeof nu.kamers)[number];
        expect(await layoutStore.save({ ...nu, kamers: [...nu.kamers, plek] })).toMatchObject({ ok: true });
      }
      await expect.poll(() => garage()?.id, kort).toBeTruthy();
      await p.goto(`${baseUrl}/thuis.html`);
      const tik = p.locator(`svg .sc-tik[data-kamer="${garage()!.id}"]`).locator('visible=true').first();
      await tik.waitFor({ timeout: 15_000 });
      const vak = p.locator('.bb-auto', { hasText: 'Sessy' }).locator('visible=true').first();
      // Thuis tekent het huis opnieuw bij elke nieuwe stand: dan is het vlak van zonet weg. Opnieuw zoeken en tikken.
      await expect.poll(async () => (await vak.isVisible()) || (await tik.click({ force: true, timeout: 2000 }).then(() => vak.waitFor({ timeout: 2000 })).then(() => true, () => false)), { timeout: 15_000 }).toBe(true);
      expect(await vak.textContent()).toContain('64%');
      expect(await vak.textContent()).toContain('laadt');

      // Binnen: in een kamer die bestaat.
      const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
      const kamer = huis.etages.filter((e) => e.id !== 'buiten').flatMap((e) => e.ruimtes)[0]!;
      await p.goto(`${baseUrl}/jehuis.html#buiten/rond`);
      await keuze.waitFor({ timeout: 15_000 });
      await keuze.selectOption(`binnen:${kamer.id}`);
      await expect.poll(() => layoutStore.current?.accu, kort).toEqual({ plek: 'binnen', kamer: kamer.id });
      expect(((await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport).accu).toEqual({ plek: 'binnen', kamer: kamer.id });
      // Een kamer die niet bestaat, of buiten, neemt de dienst niet aan.
      expect(await layoutStore.save({ ...layoutStore.current!, accu: { plek: 'binnen', kamer: 'bestaat-niet' } })).toMatchObject({ ok: false });
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      if (start) await layoutStore.save(start);
      await context.close();
    }
  }, 45_000);

  /*
   * De stromen van en naar de thuisaccu (besluit 273): op Thuis een lijn naar
   * de accu als hij laadt en eruit als hij levert, met een label; ook als hij
   * binnen staat. Bij Opbrengst › Nu Naar de accu en Uit de accu.
   */
  /*
   * De thuisaccu in de schaduw (besluit 274): bij Apparaten zegt de kaart van de
   * accu wat SunArc zou aanzetten als wat hij met zon laadt zon over was.
   */
  it('zegt bij de thuisaccu wat SunArc zou doen als zijn zon over was (besluit 274)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // Geen live updates (8 november 2026): die brengen de echte stand en overschrijven wat deze test nabootst.
    await context.route((url) => url.href.startsWith(baseUrl) && url.pathname.endsWith('/api/events'), (route) => route.abort());
    let accu: unknown = { zonKw: 1.5, zou: ['Airco woonkamer', 'Droger'] };
    await context.route(`${baseUrl}/api/state`, async (route) => {
      // Een verzoek dat nog loopt als de test de browser sluit, mag stil wegvallen (CI 8-11: "Response has been disposed").
      try {
        const r = await route.fetch();
        const j = (await r.json()) as { bewoner?: Record<string, unknown> };
        if (j.bewoner) j.bewoner = { ...j.bewoner, ...(accu ? { accu } : {}) };
        await route.fulfill({ response: r, json: j });
      } catch {
        // De pagina is al dicht.
      }
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    extraOpslag = { batterij: { id: 'sessy', naam: 'Sessy', pct: 64, vermogenW: 1500, stand: 'laadt' }, auto: null, autos: [] };
    try {
      await p.goto(`${baseUrl}/apparaten.html#batterij`);
      const kaart = p.locator('#tel [data-lading="batterij"]');
      await expect.poll(() => kaart.textContent(), { timeout: 10_000 }).toContain('Laadt 1,5 kW met zon. Was dat zon over, dan zette SunArc ook aan: Airco woonkamer en Droger.');
      // Zou het niets uitmaken, dan zegt hij dat.
      accu = { zonKw: 0.4, zou: [] };
      await p.reload();
      await expect.poll(() => kaart.textContent(), { timeout: 10_000 }).toContain('Laadt 0,4 kW met zon. SunArc stuurt de batterij niet.');
      // Zonder schaduw: zoals altijd.
      accu = null;
      await p.reload();
      await expect.poll(() => kaart.textContent(), { timeout: 10_000 }).toContain('SunArc kijkt mee en stuurt de batterij niet.');
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      await context.close();
    }
  }, 30_000);

  /*
   * Meer accu's en hun maat (besluit 275): bij Apparaten één kaart met per accu
   * een regel en hoeveel erin zit; bij Wat je huis kan wat hij leverde.
   */
  it('toont meer accu’s samen, met hun maat en wat ze leverden (besluit 275)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname === '/api/opbrengst', async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as Record<string, unknown>;
      await route.fulfill({ response: r, json: j['stroom'] ? { ...j, accu: { geladenKwh: 31, geleverdKwh: 27.5, uitZonKwh: 31, uitNetKwh: 0, bron: 'dashboard' } } : j });
    });
    if (energyStore.current == null) await energyStore.save(importFromPrefs(await ENERGY_SOURCE.prefs(), await ENERGY_SOURCE.meters()));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const twee = [
      { id: 'sessy', naam: 'Sessy', pct: 50, vermogenW: 1000, stand: 'laadt' as const },
      { id: 'zendure', naam: 'Zendure', pct: 80, vermogenW: 500, stand: 'laadt' as const },
    ];
    extraOpslag = { batterij: { id: 'sessy', naam: 'De batterijen', pct: 56, vermogenW: 1500, stand: 'laadt', maatKWh: 12.5, nogKWh: 7, volOm: new Date(Date.now() + 3 * 3_600_000).toISOString(), urenNog: null }, batterijen: twee, auto: null, autos: [] };
    try {
      await p.goto(`${baseUrl}/apparaten.html#batterij`);
      const kaart = p.locator('#tel [data-lading="batterij"]');
      await expect.poll(() => kaart.textContent(), { timeout: 10_000 }).toContain('2 batterijen');
      expect(await kaart.locator('.accuregel').count()).toBe(2);
      expect(await kaart.locator('.accuregel').first().textContent()).toBe('Sessy50% · Laadt · 1,0 kW');
      expect(await kaart.textContent()).toMatch(/Nog 7,0 van 12,5 kWh\. · vol rond \d\d:\d\d/);
      // Op Thuis: één kaart, samen.
      await p.goto(`${baseUrl}/huis-kan.html`);
      await p.getByText('Leverde deze maand 28 kWh aan het huis').locator('visible=true').first().waitFor({ timeout: 10_000 });
      expect(await p.locator('body').textContent()).not.toContain('undefined');
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      await context.close();
    }
  }, 30_000);

  it('tekent de stromen van en naar de thuisaccu, op Thuis en bij Opbrengst Nu (besluit 273)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // Geen live updates (8 november 2026): die brengen de echte stand en overschrijven wat deze test nabootst.
    await context.route((url) => url.href.startsWith(baseUrl) && url.pathname.endsWith('/api/events'), (route) => route.abort());
    // Eerst laadt hij 1,5 kW met zon; daarna levert hij 1 kW 's avonds.
    let stromen: Record<string, unknown> = { zonKw: 3, netKw: -0.5, verbruikKw: 1, aircoKw: 0, huisKw: 1, geplandKw: 0, accuKw: 1.5 };
    await context.route(`${baseUrl}/api/state`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as { bewoner?: { stromen?: unknown } };
      if (j.bewoner) j.bewoner.stromen = stromen;
      await route.fulfill({ response: r, json: j });
    });
    let binnen: { plek: 'binnen'; kamer: string } | null = null;
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const r = await route.fetch();
      const j = (await r.json()) as HouseReport;
      await route.fulfill({ response: r, json: binnen ? { ...j, accu: binnen } : j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    extraOpslag = { batterij: { id: 'sessy', naam: 'Sessy', pct: 64, vermogenW: 1500, stand: 'laadt' }, auto: null, autos: [] };
    const huisSvg = p.locator('#wand svg.sc-huis').first();
    // Een stroom is een stippellijn; 's avonds zonder beweging, dus zonder zijn klasse.
    const lijnIn = (kleur: string) => huisSvg.locator(`polyline[stroke-dasharray="1 11"][stroke="${kleur}"]`).count();
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      await huisSvg.locator('text', { hasText: 'de accu laadt' }).waitFor({ timeout: 15_000 });
      expect(await huisSvg.textContent()).toContain('1,5 kW');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-thuis-accu-laadt.png') });
      // Hij levert: een ijsblauwe lijn uit de accu.
      stromen = { zonKw: 0, netKw: 0.2, verbruikKw: 1.2, aircoKw: 0, huisKw: 1.2, geplandKw: 0, accuKw: -1 };
      extraOpslag = { batterij: { id: 'sessy', naam: 'Sessy', pct: 40, vermogenW: -1000, stand: 'levert' }, auto: null, autos: [] };
      await p.reload();
      await huisSvg.locator('text', { hasText: 'uit de accu' }).waitFor({ timeout: 15_000 });
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-thuis-accu-levert.png') });
      expect(await lijnIn('#6FD3FF')).toBeGreaterThan(0);
      // Binnen in een kamer: de lijn komt uit de kast in die kamer.
      const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
      binnen = { plek: 'binnen', kamer: huis.etages.filter((e) => e.id !== 'buiten').flatMap((e) => e.ruimtes)[0]!.id };
      await p.reload();
      await huisSvg.locator('text', { hasText: 'uit de accu' }).waitFor({ timeout: 15_000 });
      expect(await lijnIn('#6FD3FF')).toBeGreaterThan(0);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-thuis-accu-binnen.png') });
      // Opbrengst › Nu: uit de accu als bron.
      await p.goto(`${baseUrl}/opbrengst.html`);
      const wand = p.locator('#wand');
      await wand.locator('[data-soort="nu"]').click();
      await wand.locator('[data-sankey] svg text', { hasText: 'Uit de accu' }).waitFor({ timeout: 10_000 });
      // En als hij laadt: naar de accu als bestemming.
      stromen = { zonKw: 3, netKw: -0.5, verbruikKw: 1, aircoKw: 0, huisKw: 1, geplandKw: 0, accuKw: 1.5 };
      await wand.locator('[data-sankey] svg text', { hasText: 'Naar de accu' }).waitFor({ timeout: 10_000 });
      expect(await wand.locator('[data-sankey]').textContent()).toContain('1,5 kW');
      expect(fouten).toEqual([]);
    } finally {
      extraOpslag = null;
      await context.close();
    }
  }, 60_000);

  /*
   * Het blad van een stekker (7 november 2026, op de wand): Zet uit is meteen
   * uit, zonder hoe lang of eindtijd. Tot hoe laat is een keuzelijst per
   * kwartier: een klok vroeg op een Android-wand eerst om het toetsenbord.
   */
  it('zet een stekker meteen uit, en kiest de tijd uit een lijst', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5000 };
    const gestuurd: unknown[] = [];
    await p.route('**/api/stekker', async (route) => {
      if (route.request().method() === 'POST') {
        gestuurd.push(route.request().postDataJSON());
        await route.fulfill({ json: { ok: true } });
        return;
      }
      await route.fulfill({ json: { aan: true, stekkers: [{ id: 'tuinhuis', naam: 'Tuinhuis', aan: true, vermogenW: 900, mag: true, toegelaten: true, actief: null }] } });
    });
    await p.goto(`${baseUrl}/apparaten.html`);
    await p.waitForFunction(() => typeof (globalThis as unknown as { hand?: unknown }).hand === 'object');
    await p.evaluate(() => (globalThis as unknown as { hand: { openStekker: (id: string) => Promise<void> } }).hand.openStekker('tuinhuis'));
    const blad = p.locator('[data-hand]');
    // Hij staat aan: het blad begint bij Zet uit, zonder hoe lang en zonder balk.
    await blad.locator('[data-st-aan="uit"][aria-pressed="true"]').waitFor(kort);
    expect(await blad.locator('[data-st-tot]').count()).toBe(0);
    expect(await blad.locator('[data-st-zet]').textContent()).toBe('Zet uit');
    expect(await blad.textContent()).toContain('Gaat meteen uit');
    await blad.locator('[data-st-zet]').click();
    await expect.poll(() => gestuurd.length, kort).toBe(1);
    expect(gestuurd[0]).toEqual({ id: 'tuinhuis', aan: false, meteen: true });

    // Aan tot een tijd: een keuzelijst, geen klok. Eerst is het blad dicht.
    await blad.waitFor({ state: 'detached', ...kort });
    await p.evaluate(() => (globalThis as unknown as { hand: { openStekker: (id: string) => Promise<void> } }).hand.openStekker('tuinhuis'));
    await blad.locator('[data-st-aan="aan"]').click(kort);
    await blad.locator('[data-st-tot="tijd"]').click(kort);
    const tijd = blad.locator('select[data-st-tijd]');
    await tijd.waitFor(kort);
    expect(await blad.locator('input[type="time"]').count()).toBe(0);
    expect(await tijd.locator('option').count()).toBeGreaterThanOrEqual(96);
    await tijd.selectOption('23:45');
    await expect.poll(() => blad.locator('[data-st-zet]').textContent(), kort).toBe('Zet aan tot 23:45');
    await blad.locator('[data-st-zet]').click();
    await expect.poll(() => gestuurd.length, kort).toBe(2);
    expect(gestuurd[1]).toEqual({ id: 'tuinhuis', aan: true, klok: '23:45' });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Helpen bij de cv (besluit 292): een eigen deel bij Regeling, met wat
   * warmte kost en per airco zijn eigen kamer. Een schakelaar en een stapper
   * bewaren meteen, voor het hele huis.
   */
  it('toont Helpen bij de cv bij Klimaat, en bewaart per airco en de drempels', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5000 };
    const bewaard: Record<string, unknown>[] = [];
    const airco = (id: string, naam: string, kamer: string, aan: boolean) => ({ id, naam, kamer, kamerC: 19.2, doelC: 19.5, aan, stand: aan ? 'helpt' : 'uit', sindsMs: Date.UTC(2026, 10, 11, 15, 24), vandaag: { keer: aan ? 2 : 0, minuten: 86 } });
    let view = {
      aircos: [airco('ac-woonkamer', 'Airco woonkamer', 'Woonkamer', true), airco('ac-zolder', 'Airco zolder', 'Zolder', true)],
      ketel: ['Nest'],
      naMin: 5,
      vanafC: 0.3,
      minRunMinutes: 30,
      minRestMinutes: 15,
      bereik: { naMin: { min: 1, max: 30 }, vanafC: { min: 0.1, max: 2 } },
      kosten: { airco: 0.09, ketel: 0.156, cop: 3.1, buitenC: 3, gelijkBijC: -15, gas: 1.37, stroom: 0.27 },
      kijktMee: false,
    };
    await p.route('**/api/helpen', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() as { naMin: number; vanafC: number; aan: Record<string, boolean> };
        bewaard.push(body);
        view = { ...view, naMin: body.naMin, vanafC: body.vanafC, aircos: view.aircos.map((a) => ({ ...a, aan: body.aan[a.id] ?? a.aan })) };
      }
      await route.fulfill({ json: view });
    });
    await p.goto(`${baseUrl}/regeling.html#helpen`);
    const wand = p.locator('#wand');
    await wand.locator('[data-vorm] h2', { hasText: 'Helpen bij de verwarming' }).waitFor(kort);
    const tekst = await wand.locator('[data-vorm]').textContent();
    expect(tekst).toContain('9 ct per kWh');
    expect(tekst).toContain('16 ct per kWh');
    expect(tekst).toContain('De airco is nu goedkoper');
    expect(tekst).toContain('Gelijk wordt het bij ongeveer −15°');
    expect(tekst).toContain('kijkt naar Zolder: 19,2°, doel 19,5°');
    expect(tekst).toContain('2× geholpen, samen 1 uur 26 min');
    // Kijkt SunArc mee, dan schakelt het de airco niet: de pagina zegt wat het zou doen (0.190.2).
    view = { ...view, kijktMee: true };
    await p.reload();
    await wand.locator('[data-vorm] h2', { hasText: 'Helpen bij de verwarming' }).waitFor(kort);
    const zou = await wand.locator('[data-vorm]').textContent();
    expect(zou).toContain('schakelt nog geen airco');
    expect(zou).toContain('Zou helpen sinds');
    expect(zou).toContain('zou 2× helpen, samen 1 uur 26 min');
    expect(zou).not.toContain('2× geholpen');
    view = { ...view, kijktMee: false };
    // De zolder-airco uit: meteen bewaard, de woonkamer blijft aan.
    await wand.locator('[data-helpen-aan="ac-zolder"]').click();
    await expect.poll(() => bewaard.length, kort).toBe(1);
    expect(bewaard[0]).toEqual({ naMin: 5, vanafC: 0.3, aan: { 'ac-woonkamer': true, 'ac-zolder': false } });
    // Een tiende graad meer.
    await wand.locator('[data-helpen="vanafC:0.1"]').click();
    await expect.poll(() => bewaard.length, kort).toBe(2);
    expect(bewaard[1]).toMatchObject({ vanafC: 0.4 });
    // Klimaat zet Helpen bij de cv onder Het hele huis (besluit 317), en per airco een schakelaar in het blad van zijn kamer.
    expect(p.url()).toContain('comfort.html#helpen');
    expect(await wand.locator('[data-delen] a[href="#helpen"]').count()).toBe(1);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Toestaan in het blad van een stekker (besluit 290): niet eerst naar
   * Regeling. Bewaard bij de aansluiting met de rest zoals het was; en zonder
   * op zon kan het er ook weer weg.
   */
  it('staat een stekker toe in zijn blad met een schakelaar, en trekt het weer in (besluit 318)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5000 };
    let toegelaten = false;
    const bewaard: Record<string, unknown>[] = [];
    await p.route('**/api/stekker', async (route) => {
      await route.fulfill({ json: { aan: true, stekkers: [{ id: 'tuinhuis', naam: 'Tuinhuis', aan: false, vermogenW: 0, mag: toegelaten, toegelaten, actief: null, zon: { schakelt: false, vanSunArc: false, rustTot: null } }] } });
    });
    await p.route('**/api/aansluiting', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        bewaard.push(body);
        toegelaten = (body['bedienen'] as Record<string, boolean>)['tuinhuis'] === true;
      }
      await route.fulfill({ json: { antwoorden: { panelen: { ligging: 'voor', aantal: 10, voorkant: null, achterkant: null }, zekering: { fasen: 1, ampere: 35 }, tarief: 'dynamisch', verwarming: { soort: 'cv', aanvoerC: 60 }, voorkantZon: null, dak: null, elders: {}, opZon: { droger: true }, opZonUit: [], bedienen: toegelaten ? ['tuinhuis'] : [] } } });
    });
    await p.goto(`${baseUrl}/apparaten.html`);
    await p.waitForFunction(() => typeof (globalThis as unknown as { hand?: unknown }).hand === 'object');
    await p.evaluate(() => (globalThis as unknown as { hand: { openStekker: (id: string) => Promise<void> } }).hand.openStekker('tuinhuis'));
    const blad = p.locator('[data-hand]');
    // Met de hand is een schakelaar in het blad (besluit 318), onder Op zon.
    const mag = blad.locator('[data-in-mag="tuinhuis"]');
    expect(await mag.getAttribute('aria-checked')).toBe('false');
    expect(await blad.locator('[data-st-zet]').count()).toBe(0);
    await mag.click(kort);
    await expect.poll(() => bewaard.length, kort).toBe(1);
    // De rest gaat mee zoals het was; alleen deze stekker erbij.
    expect(bewaard[0]).toMatchObject({ zekering: { fasen: 1, ampere: 35 }, tarief: 'dynamisch', verwarming: { soort: 'cv', aanvoerC: 60 }, opZon: { droger: true }, bedienen: { tuinhuis: true } });
    // Nu kan hij met de hand, en het kan weer weg.
    await blad.locator('[data-st-zet]').waitFor(kort);
    await blad.locator('[data-in-mag="tuinhuis"]').click(kort);
    await expect.poll(() => bewaard.length, kort).toBe(2);
    expect(bewaard[1]).toMatchObject({ bedienen: { tuinhuis: false } });
    await expect.poll(() => blad.locator('[data-st-zet]').count(), kort).toBe(0);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Inloggen via Home Assistant op een andere site (16 oktober 2026): na het
   * inloggen kom je echt binnen. Het cookie is SameSite=Strict, en ging bij een
   * doorverwijzing vanaf de site van Home Assistant niet mee: dan stond je
   * weer bij het inloggen.
   */
  it('laat je na het inloggen bij Home Assistant echt binnen, ook vanaf een andere site', async () => {
    // Het nagemaakte Home Assistant, op localhost: voor de browser een andere site dan 127.0.0.1.
    const ha = createServer((req, res) => {
      const state = new URL(req.url ?? '/', 'http://localhost').searchParams.get('state') ?? '';
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(`<script>location.href = ${JSON.stringify(`${baseUrl}/auth/callback?code=abc&state=`)} + ${JSON.stringify(state)};</script>`);
    });
    await new Promise<void>((r) => ha.listen(0, 'localhost', () => r()));
    const vorige = haInlog;
    haInlog = `http://localhost:${(ha.address() as { port: number }).port}/`;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, zonderInlog: true } as BrowserContextOptions);
    await context.route((url) => !url.href.startsWith(baseUrl) && url.hostname !== 'localhost', (route) => route.abort());
    const p = await context.newPage();
    try {
      await p.goto(`${baseUrl}/vandaag.html`);
      await p.waitForURL(/\/inloggen\.html/);
      await p.locator('a', { hasText: 'Inloggen met Home Assistant' }).click();
      await p.waitForURL(/\/vandaag\.html$/, { timeout: 15_000 });
      await p.waitForTimeout(800);
      expect(new URL(p.url()).pathname).toBe('/vandaag.html');
    } finally {
      // Ook als het misgaat: anders gaat de volgende test naar dit nagemaakte Home Assistant.
      await context.close();
      haInlog = vorige;
      ha.close();
    }
  }, 30_000);

  /*
   * De app vanaf het startscherm (23 oktober 2026): Android opent hem als
   * kwam je van buiten, en dan gaat het strikte cookie niet mee. Je bent wel
   * ingelogd; de inlogpagina ziet dat en gaat meteen door, zonder Home
   * Assistant.
   */
  it('laat wie al ingelogd is meteen door als de app van buiten opent, zonder opnieuw in te loggen', async () => {
    const buiten = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(`<a id="open" href="${baseUrl}/vandaag.html">open</a>`);
    });
    await new Promise<void>((r) => buiten.listen(0, 'localhost', () => r()));
    const sessie = await sessions.create({ userId: 'u', naam: 'Test', rol: 'beheerder' });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, zonderInlog: true } as BrowserContextOptions);
    await context.addCookies([{ name: 'hems_sessie', value: sessie, url: baseUrl, sameSite: 'Strict', httpOnly: true }]);
    await context.route((url) => !url.href.startsWith(baseUrl) && url.hostname !== 'localhost', (route) => route.abort());
    const p = await context.newPage();
    const naarHa: string[] = [];
    p.on('request', (r) => { if (new URL(r.url()).pathname === '/auth/login') naarHa.push(r.url()); });
    try {
      // Een andere site opent de app: de dienst ziet het cookie niet en stuurt naar het inloggen.
      await p.goto(`http://localhost:${(buiten.address() as { port: number }).port}/`);
      await p.click('#open');
      await p.waitForURL(/\/vandaag\.html$/, { timeout: 10_000 });
      await p.waitForTimeout(500);
      expect(new URL(p.url()).pathname).toBe('/vandaag.html');
      expect(naarHa).toEqual([]);
    } finally {
      await context.close();
      buiten.close();
    }
  }, 30_000);

  it('stuurt wie niet is ingelogd naar het inloggen, en van daar naar Home Assistant (besluit 99 en 147)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, zonderInlog: true } as BrowserContextOptions);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    // De hele app vraagt een inlog: een pagina gaat naar het inloggen, met de weg terug.
    await p.goto(`${baseUrl}/toegang.html`);
    await p.waitForURL(/\/inloggen\.html\?terug=%2Ftoegang\.html$/);
    const inlog = p.locator('a', { hasText: 'Inloggen met Home Assistant' });
    await inlog.waitFor();
    // Zonder te volgen: de dienst stuurt door naar het inlogscherm van Home Assistant.
    const go = p.waitForRequest((r) => new URL(r.url()).pathname === '/auth/login');
    await inlog.click();
    expect(new URL((await go).url()).searchParams.get('terug')).toBe('/toegang.html');
    await context.close();
  }, 20_000);

  /*
   * Bewoners (besluit 147): de eerste inlog als scherm en als bewoner, de
   * pagina Bewoners, Thuis met de begroeting en het comfort dat geldt, en
   * Comfort van een ander.
   */
  it('laat bewoners binnen bij hun eerste inlog, en toont wie er thuis is en wiens comfort geldt', async () => {
    const shot = async (pp: Page, naam: string) => {
      if (process.env.HEMS_PAGE_SHOT) await pp.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-${naam}.png`) });
    };
    const kort = { timeout: 5000 };
    await bewonersStore.save(GEEN_BEWONERS);

    // De wand: een account zonder persoon kiest "Dit is een scherm" en wordt geen bewoner.
    const wandSessie = await sessions.create({ userId: 'u-wand', naam: 'Wand', rol: 'bewoner' });
    const wand = await browser.newContext({ viewport: { width: 1280, height: 800 }, zonderInlog: true } as BrowserContextOptions);
    await wand.addCookies([{ name: 'hems_sessie', value: wandSessie, url: baseUrl }]);
    await wand.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const w = await wand.newPage();
    await w.goto(`${baseUrl}/welkom.html?terug=%2Fthuis.html#vraag`);
    await w.locator('h1', { hasText: 'Woon je hier, of is dit een scherm?' }).waitFor();
    await shot(w, 'welkom-vraag');
    await w.locator('[data-keus="scherm"]').click();
    await w.locator('[data-verder]').click();
    await w.waitForURL(/\/thuis\.html$/);
    expect(bewonersStore.current.schermen['u-wand']?.naam).toBe('Wand');
    expect(bewonersStore.current.volgorde).toEqual([]);
    // Een scherm blijft donker, ook als zijn account licht kiest (besluit 181).
    expect(await w.evaluate(`fetch('api/voorkeuren', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', thema: 'licht' }) }).then((r) => r.ok)`)).toBe(true);
    await w.reload();
    await w.waitForTimeout(800);
    await w.reload();
    expect(await w.evaluate('document.documentElement.classList.contains("sc-licht")')).toBe(false);

    // De beheerder ("Test") woont hier: hij kiest wat hem volgt, en wordt de eerste, dus hoofdgebruiker.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await ctx.newPage();
    await p.goto(`${baseUrl}/welkom.html?terug=%2Fbewoners.html#vraag`);
    await p.locator('[data-keus="bewoner"]').click();
    await p.locator('[data-verder]').click();
    await p.locator('h1', { hasText: 'Welke sensor ziet of je thuis bent?' }).waitFor();
    await p.locator('[data-bron="ricardo"]').click();
    await p.locator('[data-klaar]').click();
    await p.locator('h1', { hasText: 'Welkom, Test' }).waitFor();
    // Klopt iets niet (besluit 158): open, met de weg naar Bewoners.
    await p.locator('details.nietgoed summary').click();
    await p.locator('details.nietgoed a[href="bewoners.html"]').waitFor();
    await shot(p, 'welkom');
    await p.locator('[data-naam]').fill('Ricardo');
    await p.locator('[data-klopt]').click();
    await p.waitForURL(/\/bewoners\.html$/);
    await expect.poll(() => bewonersStore.current.bewoners['test']?.naam, kort).toBe('Ricardo');
    expect(bewonersStore.current.bewoners['test']).toMatchObject({ aanwezigheid: 'ricardo', comfort: 'volgt' });

    // Noor logt later in; zij volgt eerst Ricardo.
    await bewonersStore.save(voegToe(bewonersStore.current, { userId: 'u-noor', naam: 'Noor Cornelissen' }, 'noor', Date.now()));
    await p.reload();
    const wandL = p.locator('#wand');
    await wandL.locator('[data-lijst] [data-rij]').nth(1).waitFor();
    expect(await wandL.locator('[data-lijst] [data-rij] b').allTextContents()).toEqual(['Ricardo (jij)', 'Noor']);
    await wandL.locator('[data-kies="noor"]').click();
    await wandL.locator('[data-blad] h2', { hasText: 'Noor' }).waitFor();
    await wandL.locator('[data-blad] [data-comfort="eigen"]').click();
    await expect.poll(() => bewonersStore.current.bewoners['noor']?.comfort, kort).toBe('eigen');
    /*
     * De volgorde met het greepje en de pijltjes: Noor omhoog maakt haar
     * hoofdgebruiker; en weer terug. De lijst tekent zichzelf opnieuw na elk
     * antwoord van de dienst, en een toets die net dan valt, gaat naar een rij
     * die er niet meer is. Dus opnieuw drukken tot de dienst het heeft: de
     * nieuwe volgorde komt uit wat er op het scherm staat, en bovenaan doet
     * omhoog niets, dus nog eens drukken geeft hetzelfde.
     */
    const omhoog = async (id: string, verwacht: string[]) => {
      await expect
        .poll(async () => {
          if (JSON.stringify(bewonersStore.current.volgorde) !== JSON.stringify(verwacht)) {
            await wandL.locator(`[data-greep="${id}"]`).focus();
            await p.keyboard.press('ArrowUp');
          }
          return bewonersStore.current.volgorde;
        }, kort)
        .toEqual(verwacht);
    };
    await omhoog('noor', ['noor', 'test']);
    await omhoog('test', ['test', 'noor']);
    await shot(p, 'bewoners');
    expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
    // Op de telefoon: alles onder elkaar, niets zijwaarts buiten beeld.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#tel [data-lijst] [data-rij]').nth(1).waitFor();
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    // De labels onder de naam, niet ernaast over de tekst heen (21 oktober 2026).
    const rij = p.locator('#tel [data-lijst] [data-rij]').first();
    // De lijst kan net opnieuw getekend worden (live, 21 oktober 2026): wachten tot de naam er staat.
    let naamVak: { y: number; height: number } | null = null;
    await expect.poll(async () => (naamVak = await rij.locator('b').first().boundingBox()), kort).not.toBeNull();
    naamVak = naamVak!;
    const labelVak = await rij.locator('.labels').boundingBox();
    if (labelVak) expect(labelVak.y).toBeGreaterThanOrEqual(naamVak.y + naamVak.height - 1);
    expect(naamVak.height).toBeLessThan(40);
    await shot(p, 'bewoners-tel');
    await p.setViewportSize({ width: 1280, height: 800 });

    // Thuis: Ricardo is weg, Noor is thuis. De begroeting noemt wie er ingelogd is; bovenin de rondjes (besluit 169):
    // Noor licht op en wordt gevolgd, Ricardo is grijs. Geen kaart meer.
    const voor = live;
    live = { ...live, explanation: { ...live.explanation, profile: { id: 'noor', name: 'Noor', reason: 'thuis', home: ['noor'] } } };
    // De rondjes volgen Home Assistant meteen (besluit 170): daar is Noor thuis en Ricardo weg.
    const persoon = (entity_id: string, state: string) => ({ entity_id, state, attributes: { friendly_name: entity_id }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() });
    const ricardoWas = houseStates.get('person.ricardo_cornelissen');
    houseStates.set('person.noor', persoon('person.noor', 'home'));
    houseStates.set('person.ricardo_cornelissen', persoon('person.ricardo_cornelissen', 'not_home'));
    await p.goto(`${baseUrl}/thuis.html`);
    await wandL.locator('[data-groet]', { hasText: 'Ricardo' }).waitFor();
    const wie = wandL.locator('[data-wie]');
    await wie.locator('i.geldt', { hasText: 'N' }).waitFor(kort);
    expect(await wie.locator('i.afwezig').count()).toBe(1);
    expect(await wandL.locator('[data-geldt]').count()).toBe(0);
    // Live (21 oktober 2026): Ricardo komt thuis, de dienst zegt het, en Thuis ziet het zonder te herladen.
    houseStates.set('person.ricardo_cornelissen', persoon('person.ricardo_cornelissen', 'home'));
    server.bewonersVeranderd();
    await expect.poll(() => wie.locator('i.afwezig').count(), kort).toBe(0);
    houseStates.set('person.ricardo_cornelissen', persoon('person.ricardo_cornelissen', 'not_home'));
    server.bewonersVeranderd();
    await expect.poll(() => wie.locator('i.afwezig').count(), kort).toBe(1);
    // Een tik: het blad met iedereen; vanzelf staat aan, en Ricardo kiezen houdt zijn comfort vast.
    await wie.click();
    const wieBlad = p.locator('[data-kiesblad]');
    await wieBlad.locator('h2', { hasText: 'Wiens comfort geldt?' }).waitFor(kort);
    await wieBlad.locator('[data-wie-kies=""][aria-checked="true"]').waitFor(kort);
    expect(await wieBlad.locator('[data-wie-kies="test"]').textContent()).toContain('weg');
    await shot(p, 'thuis-geldt');
    await wieBlad.locator('[data-wie-kies="test"]').click();
    await expect.poll(() => bewonersStore.current.vasthouden, kort).toMatchObject({ id: 'test', home: ['noor'] });
    await wieBlad.locator('[data-blad-dicht]').click();
    // Op de telefoon rechts van de begroeting, op één regel, zonder kaart eronder.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#tel [data-wie] i').first().waitFor(kort);
    expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
    // De begroeting blijft op één regel, ook met de stand ernaast.
    const groetHoog = await p.locator('#tel [data-groet]').evaluate((el) => el.getBoundingClientRect().height);
    expect(groetHoog).toBeLessThan(26);
    await shot(p, 'thuis-tel-wie');
    // Ieder zijn eigen kleur op volgorde (besluit 181): Noor is de tweede, dus framboos.
    expect(await p.locator('#tel [data-wie] i', { hasText: 'N' }).getAttribute('data-kleur')).toBe('framboos');
    // In het licht een lichte ring tussen de bollen, geen donkere.
    const thema = (t: string) => p.evaluate(`fetch('api/voorkeuren', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', thema: '${t}' }) }).then((r) => r.ok)`);
    expect(await thema('licht')).toBe(true);
    await p.reload();
    await p.locator('#tel [data-wie] i').first().waitFor(kort);
    expect(await p.evaluate('document.documentElement.classList.contains("sc-licht")')).toBe(true);
    expect(await p.evaluate('getComputedStyle(document.querySelector("#tel [data-wie] i")).boxShadow')).toContain('rgb(228, 234, 242)');
    // Je naam in je eigen kleur: lucht, in het licht de donkere tint.
    expect(await p.evaluate('getComputedStyle(document.querySelector("#tel [data-groet] b")).color')).toBe('rgb(11, 111, 164)');
    await shot(p, 'thuis-tel-wie-licht');
    expect(await thema('donker')).toBe(true);
    await p.setViewportSize({ width: 1280, height: 800 });

    // Comfort van Noor, bekeken door de hoofdgebruiker: met de keuze wiens comfort.
    await p.goto(`${baseUrl}/comfort.html?bewoner=noor`);
    await wandL.locator('[data-titel]', { hasText: 'Comfort van Noor' }).waitFor();
    expect(await wandL.locator('[data-wie] option').count()).toBe(2);
    await shot(p, 'comfort-noor');

    // Een gast (besluit 147): Noor wordt gast. Ze staat dan bij Gasten, onder de volgorde (besluit 351).
    await p.goto(`${baseUrl}/bewoners.html#noor`);
    await wandL.locator('[data-blad] [data-gast="ja"]').click();
    await expect.poll(() => bewonersStore.current.bewoners['noor']?.gast, kort).toBe(true);
    expect(bewonersStore.current.volgorde).toEqual(['test']);
    await wandL.locator('[data-lijst] .bewoner.los', { hasText: 'Noor' }).waitFor();
    await shot(p, 'bewoners-gast');
    // Een gast met alleen een tracker (besluit 351): de hoofdgebruiker kiest hem uit Home Assistant, zonder account.
    houseStates.set('device_tracker.telefoon_oma', { entity_id: 'device_tracker.telefoon_oma', state: 'home', attributes: { friendly_name: 'Oma telefoon' }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() });
    try {
      await p.goto(`${baseUrl}/bewoners.html`);
      await wandL.locator('[data-lijst] [data-kies="toevoegen"]').click();
      // Een scherm (besluit 401): dezelfde code, met wat de tablet zelf doet.
      await wandL.locator('[data-blad] [data-toevoegweg="scherm"]').click();
      await wandL.locator('[data-blad] [data-toevoegweg="scherm"][aria-pressed="true"]').waitFor(kort);
      await wandL.locator('[data-blad] .erbij', { hasText: 'Tik daarna op Dit is een scherm.' }).waitFor(kort);
      expect(await wandL.locator('[data-blad] .erbij .qr svg').count()).toBe(1);
      await shot(p, 'bewoners-toevoegen-scherm');
      // Drie wegen naast elkaar passen ook op de telefoon.
      await p.setViewportSize({ width: 390, height: 844 });
      await p.locator('#tel [data-blad] [data-toevoegweg="scherm"][aria-pressed="true"]').waitFor(kort);
      expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
      expect(await p.locator('#tel [data-blad] [data-toevoegweg]').evaluateAll((knoppen) => knoppen.every((k) => (k as unknown as { scrollWidth: number; clientWidth: number }).scrollWidth <= (k as unknown as { clientWidth: number }).clientWidth + 1))).toBe(true);
      // Alleen voor de schermafdruk; het blad kan net opnieuw getekend zijn, dus zonder te wachten op dat ene element.
      await p.evaluate('document.querySelector("#tel [data-blad] .toevoegkeuze")?.scrollIntoView({ block: "center" })');
      await shot(p, 'bewoners-tel-toevoegen-scherm');
      await p.setViewportSize({ width: 1280, height: 800 });
      // Een account uit Home Assistant dat SunArc nog niet kent (besluit 402): kiezen, en het is meteen een scherm.
      const accountRij = wandL.locator('[data-blad] [data-account="u-tablet"]');
      expect(await accountRij.textContent()).toContain('alleen lokaal');
      expect(await wandL.locator('[data-blad] [data-account]').count()).toBe(1);
      await accountRij.click();
      await expect.poll(() => bewonersStore.current.schermen['u-tablet'], kort).toMatchObject({ haUser: 'u-tablet', naam: 'Tablet keuken' });
      await wandL.locator('[data-blad] [data-schermnaam]').waitFor(kort);
      expect(decodeURIComponent(new URL(p.url()).hash)).toBe('#scherm:u-tablet');
      p.once('dialog', (d) => void d.accept());
      await wandL.locator('[data-blad] [data-schermweg]').click();
      await expect.poll(() => bewonersStore.current.schermen['u-tablet'], kort).toBeUndefined();
      await expect.poll(() => new URL(p.url()).hash, kort).toBe('');
      await wandL.locator('[data-lijst] [data-kies="toevoegen"]').click();
      await wandL.locator('[data-blad] [data-toevoegweg="tracker"]').click();
      await wandL.locator('[data-blad] [data-tracker-bron]').selectOption('device_tracker.telefoon_oma');
      expect(await wandL.locator('[data-blad] [data-tracker-naam]').inputValue()).toBe('Oma');
      await shot(p, 'bewoners-tracker');
      await wandL.locator('[data-blad] [data-tracker-erbij]').click();
      await expect.poll(() => bewonersStore.current.bewoners['oma'], kort).toMatchObject({ haUser: null, gast: true, bron: 'device_tracker.telefoon_oma' });
      await wandL.locator('[data-lijst] .bewoner.los', { hasText: 'Oma' }).waitFor();
      // Zonder account geen keuze bewoner of gast.
      expect(await wandL.locator('[data-blad] [data-gast]').count()).toBe(0);
      p.once('dialog', (d) => void d.accept());
      await wandL.locator('[data-blad] [data-weg]').click();
      await expect.poll(() => bewonersStore.current.bewoners['oma'], kort).toBeUndefined();
    } finally {
      houseStates.delete('device_tracker.telefoon_oma');
    }
    // Home Assistant weer zoals het was: Noor is er niet.
    houseStates.delete('person.noor');
    if (ricardoWas) houseStates.set('person.ricardo_cornelissen', ricardoWas);
    else houseStates.delete('person.ricardo_cornelissen');
    // Als gast: bedienen alleen thuis, en verder niets.
    const gastSessie = await sessions.create({ userId: 'u-noor', naam: 'Noor Cornelissen', rol: 'beheerder' });
    const alsGast = (pad: string, body: unknown) => fetch(`${baseUrl}${pad}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: baseUrl, cookie: `hems_sessie=${gastSessie}` }, body: JSON.stringify(body) });
    const lamp = { doel: 'huis', id: null, aan: false };
    const weg = await alsGast('/api/licht', lamp);
    expect(weg.status).toBe(403);
    expect(((await weg.json()) as { fout: string }).fout).toMatch(/thuis/);
    expect((await alsGast('/api/comfort', { kamers: {} })).status).toBe(403);
    expect((await alsGast('/api/bewoners', { actie: 'naam', id: 'noor', naam: 'N' })).status).toBe(403);
    houseStates.set('person.noor', { entity_id: 'person.noor', state: 'home', attributes: { friendly_name: 'Noor' }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() });
    try {
      expect((await alsGast('/api/licht', lamp)).status).not.toBe(403);
    } finally {
      houseStates.delete('person.noor');
    }
    expect((await fetch(`${baseUrl}/api/export`, { headers: { cookie: `hems_sessie=${gastSessie}` } })).status).toBe(403);

    // Een scherm beheren (besluit 149): de wand een andere naam geven, en weghalen.
    await p.goto(`${baseUrl}/bewoners.html`);
    await wandL.locator('[data-lijst] [data-kies="scherm:u-wand"]').click();
    const schermNaam = wandL.locator('[data-blad] [data-schermnaam]');
    await schermNaam.waitFor();
    await shot(p, 'bewoners-scherm');
    await schermNaam.fill('Tablet hal');
    await schermNaam.evaluate((el) => (el as unknown as { blur: () => void }).blur());
    await expect.poll(() => bewonersStore.current.schermen['u-wand']?.naam, kort).toBe('Tablet hal');
    expect(bewonersStore.current.schermen['u-wand']?.haNaam).toBe('Wand');
    p.once('dialog', (d) => void d.accept());
    await wandL.locator('[data-blad] [data-schermweg]').click();
    await expect.poll(() => bewonersStore.current.schermen['u-wand'], kort).toBeUndefined();
    // Een ingelogde gast die een tablet is (besluit 401): de hoofdgebruiker maakt er een scherm van.
    // Eerst tot het weghalen klaar is: daarna zet de pagina het adres terug, en dat mag niet na de keuze voor Noor komen.
    await wandL.locator('[data-blad] [data-schermnaam]').waitFor({ state: 'detached', ...kort });
    await expect.poll(() => new URL(p.url()).hash, kort).toBe('');
    await wandL.locator('[data-lijst] .bewoner.los', { hasText: 'Noor' }).click();
    p.once('dialog', (d) => void d.accept());
    await wandL.locator('[data-blad] [data-gastscherm]').click();
    await expect.poll(() => bewonersStore.current.schermen['u-noor'], kort).toMatchObject({ haUser: 'u-noor' });
    expect(bewonersStore.current.bewoners['noor']).toBeUndefined();
    await wandL.locator('[data-blad] [data-schermnaam]').waitFor(kort);
    expect(decodeURIComponent(new URL(p.url()).hash)).toBe('#scherm:u-noor');

    // De inlogpagina, voor wie nog niet is ingelogd: alleen een huis als silhouet en de knop.
    const buiten = await browser.newContext({ viewport: { width: 1280, height: 800 }, zonderInlog: true } as BrowserContextOptions);
    await buiten.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const b = await buiten.newPage();
    await b.goto(`${baseUrl}/thuis.html`);
    await b.locator('a', { hasText: 'Inloggen met Home Assistant' }).waitFor();
    expect(await b.locator('body').textContent()).not.toMatch(/Ricardo|Noor|kWh/);
    await shot(b, 'inloggen');
    await buiten.close();

    live = voor;
    await bewonersStore.save(startBewoners);
    await wand.close();
    await ctx.close();
  }, 60_000);

  it('laat je uitloggen bij jezelf op Bewoners, alleen met de inlog van de app (besluit 147, 227)', async () => {
    try {
      for (const [naam, opties] of [
        ['wand', { viewport: { width: 1280, height: 800 } }],
        ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true }],
      ] as const) {
        for (const als of ['bewoner', 'scherm'] as const) {
          await bewonersStore.save(als === 'bewoner' ? voegToe(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, null, Date.now()) : startBewoners);
          // Een eigen inlog: uitloggen haalt hem weg, en de andere tests gebruiken de gewone.
          const eigen = await sessions.create({ userId: 'u', naam: 'Test', rol: 'beheerder' });
          const ctx = await browser.newContext({ ...opties, hasTouch: true, timezoneId: 'UTC', zonderInlog: true } as unknown as BrowserContextOptions);
          await ctx.addCookies([{ name: 'hems_sessie', value: eigen, url: baseUrl }]);
          const p = await ctx.newPage();
          const fouten: string[] = [];
          p.on('pageerror', (e) => fouten.push(e.message));
          await p.goto(`${baseUrl}/bewoners.html`);
          // Een scherm (de wand) kiest eerst zichzelf in de lijst.
          if (als === 'scherm') await p.locator('[data-lijst] [data-kies="scherm:u"]:visible').tap();
          const knop = p.locator('[data-blad] [data-uitloggen]:visible');
          await knop.waitFor({ timeout: 10_000 });
          // Eén knop, bij jezelf, naast Ingelogd sinds (of Scherm sinds), en helemaal op het scherm.
          expect(await p.locator('[data-uitloggen]:visible').count()).toBe(1);
          expect(await knop.textContent()).toBe('Uitloggen');
          expect(await p.locator('[data-blad]:visible .kop').textContent()).toMatch(als === 'bewoner' ? /Ingelogd sinds/ : /Test/);
          const b = (await knop.boundingBox())!;
          expect(b.x + b.width).toBeLessThanOrEqual(opties.viewport.width + 1);
          expect(b.height).toBeLessThanOrEqual(36);
          if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-uitloggen-${naam}-${als}.png`) });
          // Geen fouten op de pagina; na de tik telt alleen dat hij naar inloggen gaat.
          expect(fouten).toEqual([]);
          await knop.tap();
          await p.waitForURL(/inloggen\.html/);
          const na = (await (await fetch(`${baseUrl}/api/sessie`, { headers: { cookie: `hems_sessie=${eigen}` } })).json()) as { ingelogd: boolean };
          expect(na.ingelogd).toBe(false);
          await ctx.close();
        }
      }
      // In het Engels, met de gewone inlog (zonder te tikken).
      await bewonersStore.save(voegToe(GEEN_BEWONERS, { userId: 'u', naam: 'Test' }, null, Date.now()));
      const en = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-GB' });
      const pe = await en.newPage();
      await pe.goto(`${baseUrl}/bewoners.html`);
      await pe.locator('[data-blad] [data-uitloggen]:visible').waitFor({ timeout: 10_000 });
      expect(await pe.locator('[data-blad] [data-uitloggen]:visible').textContent()).toBe('Sign out');
      await en.close();
      // Via Home Assistant: geen knop, daar log je in Home Assistant uit.
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.route(`${baseUrl}/api/sessie`, (route) => route.fulfill({ json: { toegang: 'ingress', ingelogd: true, naam: 'Test', rol: 'beheerder' } }));
      const p = await ctx.newPage();
      await p.goto(`${baseUrl}/bewoners.html`);
      await p.locator('[data-blad]:visible .kop').waitFor({ timeout: 10_000 });
      await p.waitForTimeout(300);
      expect(await p.locator('[data-uitloggen]').count()).toBe(0);
      await ctx.unrouteAll({ behavior: 'wait' });
      await ctx.close();
    } finally {
      await bewonersStore.save(startBewoners);
    }
  }, 60_000);

  /*
   * Volledig scherm in Home Assistant (besluit 155). Een nagemaakte Home
   * Assistant op een eigen adres, met de app in een iframe onder
   * /api/hassio_ingress/, zoals de Supervisor hem toont. Hij schrijft op welke
   * berichten de app stuurt, en of het hele scherm gevraagd wordt.
   */
  it('vraagt in Home Assistant per apparaat volledig scherm, en gaat met één knop terug', async () => {
    const HA = 'http://ha.test';
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route(
      (url) => url.href.startsWith(HA),
      async (route) => {
        const pad = new URL(route.request().url()).pathname;
        const ingress = /^\/api\/hassio_ingress\/abc(\/.*)$/.exec(pad);
        if (!ingress) {
          return route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html><body style="margin:0"><iframe id="app" src="/api/hassio_ingress/abc/thuis.html" style="width:1280px;height:800px;border:0"></iframe>
              <script>
                window.berichten = [];
                window.schermVraag = 0;
                addEventListener('message', (e) => { if (e.source === document.getElementById('app').contentWindow) berichten.push(e.data); });
                document.documentElement.requestFullscreen = () => { window.schermVraag += 1; return Promise.resolve(); };
                // De app van Home Assistant: die leest de kleur van de statusbalk bij theme-update.
                window.extern = [];
                const ha = document.createElement('home-assistant');
                ha.hass = { auth: { external: { fireMessage: (m) => extern.push(m.type) } } };
                document.body.append(ha);
              </script></body></html>`,
          });
        }
        // De live-stroom eindigt nooit, en die wacht een doorgegeven vraag af.
        if (ingress[1]!.startsWith('/api/events')) return route.abort();
        const antwoord = await route.fetch({ url: `${baseUrl}${ingress[1]}${new URL(route.request().url()).search}`, headers: { ...route.request().headers(), cookie: `hems_sessie=${sessionId}` } });
        return route.fulfill({ response: antwoord });
      },
    );
    await context.route((url) => !url.href.startsWith(baseUrl) && !url.href.startsWith(HA), (route) => route.abort());
    const p = await context.newPage();
    await p.goto(`${HA}/`);
    const app = p.frameLocator('#app');
    await app.locator('#wand svg.sc-huis').first().waitFor();
    const berichten = () => p.evaluate<{ type: string; kioskMode?: boolean; path?: string }[]>('window.berichten');
    // Standaard aan (besluit 202): meteen de kioskstand, en de knop terug naar Home Assistant.
    await expect.poll(berichten).toContainEqual({ type: 'home-assistant/subscribe-properties', kioskMode: true });
    await app.locator('#balk [data-naar-ha]').waitFor();

    // Bij Jij › Scherm › Dit scherm aanzetten (besluit 167, stap 4 punt 2): meteen de kioskstand, het hele scherm en de knop.
    const frame = p.frames().find((f) => f.url().includes('/api/hassio_ingress/'))!;
    await frame.goto(`${HA}/api/hassio_ingress/abc/jij.html#scherm`);
    const vorm = app.locator('[data-blad]');
    await vorm.locator('h2', { hasText: 'Dit scherm' }).waitFor();
    expect(await vorm.locator('[data-volledig]').getAttribute('aria-checked')).toBe('true');
    // Uitzetten: de balken van Home Assistant terug, en geen knop.
    await vorm.locator('[data-volledig]').click();
    await expect.poll(() => vorm.locator('[data-volledig]').getAttribute('aria-checked')).toBe('false');
    await expect.poll(() => app.locator('#balk [data-naar-ha]').count()).toBe(0);
    await vorm.locator('[data-volledig]').click();
    await expect.poll(() => berichten().then((b) => b.filter((x) => x.kioskMode != null).at(-1)?.kioskMode)).toBe(true);
    expect(await p.evaluate<number>('window.schermVraag')).toBeGreaterThan(0);
    await expect.poll(() => vorm.locator('[data-volledig]').getAttribute('aria-checked')).toBe('true');
    // De statusbalk in de kleur van de app, en de app van Home Assistant hoort het.
    const statusbalk = () => p.evaluate<string>("document.documentElement.style.getPropertyValue('--app-header-background-color')");
    await expect.poll(statusbalk).toBe('#0b1424');
    expect(await p.evaluate<string[]>('window.extern')).toContain('theme-update');
    await app.locator('#balk [data-naar-ha]').waitFor();
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-volledig-scherm.png') });

    // Een andere pagina van de app: hij vraagt het opnieuw, en de knop staat er.
    const voor = (await berichten()).length;
    await frame.goto(`${HA}/api/hassio_ingress/abc/vandaag.html`);
    await app.locator('#balk [data-naar-ha]').waitFor();
    await expect.poll(async () => (await berichten()).length).toBeGreaterThan(voor);
    if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-volledig-menu.png') });

    // Achter het vak de lucht: tot een andere pagina er staat zie je die, geen zwart.
    expect(await p.evaluate<string>('document.getElementById("app").style.backgroundImage')).toContain('gradient');

    // De terugknop van Android zet het hele scherm uit: bij de volgende tik vraagt de app het weer.
    const tikken = async () => {
      const al = await p.evaluate<number>('window.schermVraag');
      await frame.evaluate('document.body.click()');
      return (await p.evaluate<number>('window.schermVraag')) - al;
    };
    expect(await tikken()).toBe(1);
    expect(await tikken()).toBe(0);
    await p.evaluate('document.dispatchEvent(new Event("fullscreenchange"))');
    expect(await tikken()).toBe(1);

    // Een telefoon nooit het hele scherm van de browser, ook liggend: alleen de kioskstand,
    // zodat hij eruitziet als de app van de NAS, met de statusbalk erboven (versie 0.34.3).
    const telefoon = (aan: boolean) =>
      frame.evaluate(aan ? "Object.defineProperty(screen, 'width', { value: 390, configurable: true }); Object.defineProperty(screen, 'height', { value: 844, configurable: true })" : 'delete screen.width; delete screen.height');
    await telefoon(true);
    await p.evaluate('document.dispatchEvent(new Event("fullscreenchange"))');
    expect(await tikken()).toBe(0);
    await telefoon(false);

    // Naar Home Assistant: je blijft in de app, het volledige scherm en de kioskstand gaan uit,
    // en je kiest in Home Assistant zelf waar je heen gaat. Op de telefoon naast het tandwiel.
    await frame.goto(`${HA}/api/hassio_ingress/abc/thuis.html`);
    await app.locator('#wand svg.sc-huis').first().waitFor();
    expect(await app.locator('#tel [data-naar-ha]').count()).toBe(1);
    const naVoor = (await berichten()).length;
    await app.locator('#balk [data-naar-ha]').click();
    await expect.poll(async () => (await berichten()).slice(naVoor)).toContainEqual({ type: 'home-assistant/unsubscribe-properties' });
    expect((await berichten()).some((b) => b.type === 'home-assistant/navigate')).toBe(false);
    await app.locator('#balk [data-weer-volledig]').waitFor();
    expect(await statusbalk()).toBe('');

    // Een andere pagina laat het zo, tot je met dezelfde knop weer volledig scherm kiest.
    const naPauze = (await berichten()).length;
    await frame.goto(`${HA}/api/hassio_ingress/abc/vandaag.html`);
    await app.locator('#balk [data-weer-volledig]').waitFor();
    expect((await berichten()).slice(naPauze)).not.toContainEqual({ type: 'home-assistant/subscribe-properties', kioskMode: true });
    const scherm = await p.evaluate<number>('window.schermVraag');
    await app.locator('#balk [data-weer-volledig]').click();
    await expect.poll(async () => (await berichten()).slice(naPauze)).toContainEqual({ type: 'home-assistant/subscribe-properties', kioskMode: true });
    expect(await p.evaluate<number>('window.schermVraag')).toBe(scherm + 1);
    await app.locator('#balk [data-naar-ha]').waitFor();
    expect(await statusbalk()).toBe('#0b1424');

    // Ga je in Home Assistant ergens anders heen, dan krijgt de statusbalk het thema terug.
    await p.evaluate("history.pushState(null, '', '/lovelace/0'); dispatchEvent(new Event('location-changed'))");
    expect(await statusbalk()).toBe('');

    // Weer uit op dit apparaat: de knop is weg.
    await frame.goto(`${HA}/api/hassio_ingress/abc/functies.html#scherm`);
    await vorm.locator('[data-volledig][aria-checked="true"]').click();
    await expect.poll(() => app.locator('[data-naar-ha-knop]').count()).toBe(0);


    // Buiten Home Assistant bestaat de keuze niet.
    const q = await context.newPage();
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await q.goto(`${baseUrl}/functies.html`);
    await q.locator('#wand [data-vorm] h2').first().waitFor();
    expect(await q.locator('#wand').textContent()).not.toContain('Dit scherm');
    await context.close();
  }, 40_000);

  /* Een versienummer, en wat er nieuw is (besluit 131). */
  it('toont de versie en wat er nieuw is', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    await p.goto(`${baseUrl}/toegang.html#versie`);
    const vorm = p.locator('#wand [data-vorm]');
    await vorm.locator('h2', { hasText: `Versie ${VERSIE}` }).waitFor();
    expect(await vorm.locator('.nieuw').first().textContent()).toContain(`Versie ${VERSIE}`);
    // Alleen de nieuwste open (besluit 133), en hooguit tien.
    expect(await vorm.locator('details.nieuw[open]').count()).toBe(1);
    expect(await vorm.locator('details.nieuw').count()).toBeLessThanOrEqual(10);
    expect(await vorm.locator('details.nieuw[open] .soort').count()).toBeGreaterThan(0);
    expect(await vorm.textContent()).not.toMatch(/NAS/);
    await context.close();
  }, 20_000);

  it('brengt je vanuit Inrichten terug op dezelfde stap, ook na Home Assistant (besluit 227)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    // Een andere pagina vanuit een stap: de terugknop zegt Inrichten en gaat naar die stap.
    await p.goto(`${baseUrl}/inrichten.html#apparaat`);
    await p.waitForTimeout(800);
    await p.evaluate("app.onthoudInrichten('app', 'apparaat')");
    await p.goto(`${baseUrl}/toegang.html#versie`);
    const terug = p.locator('#wand a.terugje').first();
    await expect.poll(() => terug.textContent()).toBe('‹ Inrichten');
    expect(await terug.getAttribute('href')).toBe('inrichten.html#apparaat');
    // Weer in Inrichten: elders weer gewoon naar Instellingen.
    await p.goto(`${baseUrl}/inrichten.html#apparaat`);
    await p.waitForTimeout(800);
    await p.goto(`${baseUrl}/toegang.html#versie`);
    await expect.poll(() => p.locator('#wand a.terugje').first().getAttribute('href')).toBe('instellingen.html');
    // Naar Home Assistant en terug: de app opent weer op de stap, niet op Thuis.
    await p.goto(`${baseUrl}/inrichten.html#apparaat`);
    await p.waitForTimeout(800);
    await p.evaluate("app.onthoudInrichten('ha', 'apparaat')");
    await p.goto(`${baseUrl}/thuis.html`);
    await p.waitForURL(/inrichten\.html#apparaat$/);
    // Een keer: daarna opent Thuis gewoon.
    await p.goto(`${baseUrl}/thuis.html`);
    await p.waitForTimeout(800);
    expect(new URL(p.url()).pathname).toBe('/thuis.html');
    await context.close();
  }, 30_000);
  /*
   * De tekenmotor van Je huis (besluit 308, stap 1), met een nagebootste
   * vinger op de maat van de wand en van de telefoon: een muur schuiven, een
   * vak trekken en een ruimte verplaatsen. Goed is alleen pointerdown en
   * pointerup, nooit pointercancel: daar brak het slepen bij 0.162.0 op af.
   * Een kaal blad met alleen de motor uit kit/, zodat de proef de motor zelf
   * raakt; de pagina Je huis heeft zijn eigen proef.
   */
  it('tekent met een vinger zonder dat de browser het gebaar afpakt, op de wand en de telefoon (besluit 308)', async () => {
    const huis = {
      maat: { breed: 10, diep: 8.4 },
      etages: [{ id: 'bg', naam: 'Begane grond', kort: 'Begane grond', blokken: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: 10, d: 8.4 }] }],
      kamers: [
        { id: 'hal', naam: 'Hal', soort: 'hal', etage: 'bg' },
        { id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', etage: 'bg' },
      ],
      apparaten: [],
      begin: { bg: { hoofd: { as: 'u', op: 2.4, a: { kamer: 'hal' }, b: { kamer: 'woonkamer' } } } },
    };
    const blad = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <link rel="stylesheet" href="kit/kit.css"><link rel="stylesheet" href="kit/huistekenen.css">
      <style>body { margin: 0; } #vak { position: relative; width: calc(100vw - 32px); height: 60vh; margin: 16px; } #vak svg { position: absolute; inset: 0; }</style></head>
      <body><div id="vak"><svg id="tekening"></svg></div>
      <script src="kit/iconen.js"></script><script src="kit/teksten.nl.js"></script><script src="kit/teksten.en.js"></script><script src="kit/taal.js"></script><script src="kit/huistekenen-vloer.js"></script><script src="kit/huistekenen-blad.js"></script><script src="kit/huistekenen-kaart.js"></script><script src="kit/huistekenen-teken.js"></script><script src="kit/huistekenen-gebaar.js"></script><script src="kit/huistekenen.js"></script>
      <script>window.bewaard = []; window.tekenaar = huistekenen.maak(document.getElementById('tekening'), ${JSON.stringify(huis)}, { stand: 'kamers', etage: 'bg', wacht: 50, opslaan: async (x) => { window.bewaard.push(x); } });</script></body></html>`;
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route(`${baseUrl}/proef-huistekenen.html`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: blad }));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/proef-huistekenen.html`);
      await p.waitForFunction("document.querySelector('#tekening [data-l=\"vlak\"] g')");
      const v = await vinger(p);
      // De muur tussen de hal en de woonkamer, een meter naar rechts.
      await v.veeg([2.4, 4], [3.4, 4.1]);
      expect(await v.log(), naam).toBe('pointerdown pointerup');
      let s = await v.stand();
      expect(s['Hal'], naam).toMatchObject({ x0: 0, x1: 34, y0: 0, y1: 84 });
      expect(s['Woonkamer'], naam).toMatchObject({ x0: 34, x1: 100 });
      // Een vak trekken midden in de woonkamer: een nieuwe ruimte van 2 bij 2 meter.
      await v.veeg([5, 1], [6, 2], [7, 3]);
      expect(await v.log(), naam).toBe('pointerdown pointerup');
      s = await v.stand();
      const vak = Object.keys(s).find((k) => k.startsWith('vak'))!;
      expect(s[vak], naam).toEqual({ x0: 50, y0: 10, x1: 70, y1: 30, n: 400 });
      // Het nieuwe vak is gekozen: met de greep in het midden verplaats je het in zijn geheel.
      await v.veeg([6, 2], [6.5, 3], [7, 4]);
      expect(await v.log(), naam).toBe('pointerdown pointerup');
      s = await v.stand();
      expect(s[vak], naam).toEqual({ x0: 60, y0: 30, x1: 80, y1: 50, n: 400 });
      expect(Object.keys(s), naam).toHaveLength(3);
      // Een gekozen ruimte sleep je ook buiten de greep weg, schuin bij een muur ook: geen nieuw vak (Ricardo, 0.180.1).
      await v.veeg([6.3, 3.3], [6.55, 3.55], [6.8, 3.8]);
      expect(await v.log(), naam).toBe('pointerdown pointerup');
      s = await v.stand();
      expect(s[vak], naam).toEqual({ x0: 65, y0: 35, x1: 85, y1: 55, n: 400 });
      expect(Object.keys(s), naam).toHaveLength(3);
      // Knijpen zoomt in en tekent niets; met twee vingers schuift de tekening; Hele huis zet hem terug.
      const k0 = await v.schaal();
      await v.knijp(5, 4.2, 40, 160);
      expect(await v.log(), naam).not.toContain('pointercancel');
      expect(await v.schaal(), naam).toBeGreaterThan(k0 * 2.5);
      const k1 = await v.schaal();
      await v.knijp(5, 4.2, 80, 80, 60);
      expect(await v.schaal(), naam).toBeCloseTo(k1, 3);
      expect(await v.stand(), naam).toEqual(s);
      const knop = await p.evaluate<[number, number]>(`(() => { const r = document.querySelector('#tekening [data-l="knop"] rect').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      const cdp = await context.newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: knop[0], y: knop[1] }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => v.schaal()).toBeCloseTo(k0, 3);
      expect(await p.locator('#tekening [data-l="knop"] rect').count(), naam).toBe(0);
      expect(await v.stand(), naam).toEqual(s);
      // Bewaard na het loslaten, in meters vanaf de linker voorhoek.
      await expect.poll(() => p.evaluate<string>('JSON.stringify(window.bewaard.at(-1))')).toContain('[6.5,3.5,2,2]');
      expect(fouten, naam).toEqual([]);
      await context.close();
    }
  }, 60_000);
  /*
   * Ramen boven het afdak (22 november 2026): een raam in de voorgevel van de 1e
   * aan de linkerkant (de badkamer van Ricardo) bleef wel bewaard, maar viel bij
   * het laden weg, omdat het bijknippen voor het afdak de assen verwisselde.
   * Nu blijft een raam in de nieuwe voorgevel staan, gaat een raam in de oude
   * voorgevel mee naar de nieuwe, en wordt alleen een raam in een zijgevel
   * korter waar het in de strook van het afdak lag.
   */
  it('laat de ramen van de etage boven het afdak staan bij het laden (22-11)', async () => {
    const huis = {
      maat: { breed: 6, diep: 10 },
      bronnen: { kaart: { blokken: [{ id: 'hoofd', soort: 'hoofdhuis', u: 0, v: 0, b: 6, d: 10, afdak: { kant: 'voor', diep: 0.7 } }] } },
      etages: [
        { id: 'e1', naam: '1e verdieping', kort: '1e', blokken: [] },
        { id: 'bg', naam: 'Begane grond', kort: 'Begane grond', blokken: [] },
      ],
      kamers: [{ id: 'badkamer', naam: 'Badkamer', soort: 'badkamer', etage: 'e1' }],
      apparaten: [],
    };
    const tekening = {
      openingen: {
        e1: [
          { id: 'o1', soort: 'raam', as: 'v', op: 0.7, van: 0.5, tot: 1.7 },
          { id: 'o2', soort: 'raam', as: 'v', op: 10, van: 0.4, tot: 1.6 },
          { id: 'o3', soort: 'raam', as: 'u', op: 0, van: 0.2, tot: 2 },
          { id: 'o4', soort: 'raam', as: 'v', op: 0, van: 3, tot: 4 },
        ],
      },
    };
    const blad = `<!doctype html><html lang="nl"><head><meta charset="utf-8"></head><body><svg id="tekening" style="width:800px;height:600px"></svg>
      <script src="kit/iconen.js"></script><script src="kit/teksten.nl.js"></script><script src="kit/teksten.en.js"></script><script src="kit/taal.js"></script><script src="kit/huistekenen-vloer.js"></script><script src="kit/huistekenen-blad.js"></script><script src="kit/huistekenen-kaart.js"></script><script src="kit/huistekenen-teken.js"></script><script src="kit/huistekenen-gebaar.js"></script><script src="kit/huistekenen.js"></script>
      <script>window.tekenaar = huistekenen.maak(document.getElementById('tekening'), ${JSON.stringify(huis)}, { stand: 'kamers', etage: 'e1', openingen: true, tekening: ${JSON.stringify(tekening)} });</script></body></html>`;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route(`${baseUrl}/proef-afdak.html`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: blad }));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/proef-afdak.html`);
    await p.waitForFunction('!!window.tekenaar');
    // In meters terug, zoals bewaard: u is x, v is y.
    const ramen = await p.evaluate<Record<string, { as: string; op: number; van: number; tot: number }>>(`Object.fromEntries(window.tekenaar.st.vloeren.e1.openingen.map((o) => [o.id, { as: o.as === 'x' ? 'u' : 'v', op: Math.round((o.op - 30)) / 10, van: Math.round((o.van - 30)) / 10, tot: Math.round((o.tot - 30)) / 10 }]))`);
    expect(ramen['o1']).toEqual({ as: 'v', op: 0.7, van: 0.5, tot: 1.7 });
    expect(ramen['o2']).toEqual({ as: 'v', op: 10, van: 0.4, tot: 1.6 });
    expect(ramen['o3']).toEqual({ as: 'u', op: 0, van: 0.7, tot: 2 });
    expect(ramen['o4']).toEqual({ as: 'v', op: 0.7, van: 3, tot: 4 });
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);
  /*
   * Je huis (besluit 308, stap 2): de tekentafel in de stand Kamers op de
   * echte pagina, met de kamers uit de indeling. Met een nagebootste vinger op
   * de wand en de telefoon: een vak trekken, de muur ervan schuiven en het vak
   * verplaatsen, stap terug en vooruit, en bewaren in de indeling. Alleen
   * pointerdown en pointerup, nooit pointercancel. Kamers en indeling blijft,
   * met een ingang naar Je huis.
   */
  it('tekent bij Je huis de kamers met een vinger en bewaart ze in de indeling, op de wand en de telefoon (besluit 308)', async () => {
    const voor = layoutStore.current;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        // Elke keer van een lege tekening: begin met een indeling.
        const nu = layoutStore.current;
        if (nu?.plattegrond) {
          const { plattegrond: _weg, ...zonder } = nu;
          await layoutStore.save(zonder);
        }
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        // Kamers staat aan; Vorm, Apparaten en Huis (stap 3 tot 5) kunnen ook.
        expect(await p.locator(`${kant} [data-stand="kamers"]`).getAttribute('aria-pressed'), naam).toBe('true');
        for (const s of ['vorm', 'apparaten', 'huis']) expect(await p.locator(`${kant} [data-stand="${s}"]`).isDisabled(), `${naam} ${s}`).toBe(false);
        // De wand schuift nooit: alles past in het scherm.
        if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
        // Nog leeg: begin met de eerste indeling uit de kamers.
        if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) {
          await p.locator(`${kant} [data-ht="indeling"]`).first().click();
          await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
        }
        const v = await vinger(p);
        await v.log();
        // Een vak van 1,6 bij 1,6 meter in de grootste ruimte, op een plek waar geen muurlijn van deze etage of die eronder
        // binnen 40 cm ligt: de tekening klikt daar terecht aan vast, en dan zou de proef iets anders meten.
        const plek = await p.evaluate<[number, number] | null>(`(() => {
          const t = window.tekenaar; const v = t.vloer();
          const m = Object.values(t.maten()).sort((a, b) => b.n - a.n)[0].r;
          const lijnen = (as) => huistekenen.randen(v, huistekenen.isMuur).filter((r) => r.as === as).map((r) => r.op);
          const vrij = (lijst, ...op) => op.every((o) => lijst.every((l) => Math.abs(l - o) >= 4));
          const xs = lijnen('x'); const ys = lijnen('y');
          for (let y = m.y0 + 6; y + 28 <= m.y1; y++) for (let x = m.x0 + 6; x + 28 <= m.x1; x++) {
            if (vrij(xs, x, x + 6, x + 12, x + 16, x + 22) && vrij(ys, y, y + 6, y + 16, y + 22)) return [x - t.MARGE, y - t.MARGE];
          }
          return null;
        })()`);
        expect(plek, naam).not.toBeNull();
        const [x0, y0] = plek!;
        const voorVak = Object.keys(await v.stand());
        await v.veeg([x0 / 10, y0 / 10], [(x0 + 8) / 10, (y0 + 8) / 10], [(x0 + 16) / 10, (y0 + 16) / 10]);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        let s = await v.stand();
        const vak = Object.keys(s).find((k) => !voorVak.includes(k))!;
        expect(s[vak], naam).toEqual({ x0, y0, x1: x0 + 16, y1: y0 + 16, n: 256 });
        // De linkermuur van het vak 60 cm naar rechts (op de telefoon is 40 cm soms minder dan de 10 px van een tik): het vak wordt smaller, de rest blijft.
        const my = (y0 + 8) / 10;
        await v.veeg([x0 / 10, my], [(x0 + 3) / 10, my + 0.02], [(x0 + 6) / 10, my]);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        s = await v.stand();
        expect(s[vak], naam).toEqual({ x0: x0 + 6, y0, x1: x0 + 16, y1: y0 + 16, n: 160 });
        const smal = s[vak];
        // Het vak aantikken, en met de greep in het midden 60 cm naar rechts en naar achter verplaatsen.
        await v.tik((x0 + 11) / 10, my);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        expect(await p.evaluate<number | null>('window.tekenaar.st.kies?.id ?? null'), naam).not.toBeNull();
        await v.veeg([(x0 + 11) / 10, my], [(x0 + 14) / 10, my + 0.3], [(x0 + 17) / 10, my + 0.6]);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        s = await v.stand();
        const verplaatst = { x0: x0 + 12, y0: y0 + 6, x1: x0 + 22, y1: y0 + 22, n: 160 };
        expect(s[vak], naam).toEqual(verplaatst);
        // Stap terug en weer vooruit.
        await p.locator(`${kant} [data-stap-terug]`).click();
        expect((await v.stand())[vak], naam).toEqual(smal);
        await p.locator(`${kant} [data-stap-vooruit]`).click();
        expect((await v.stand())[vak], naam).toEqual(verplaatst);
        // Bewaard in de indeling.
        await expect.poll(() => p.locator(`${kant} [data-bewaard]`).textContent(), { timeout: 10_000 }).toBe('Bewaard');
        // De deur rekent het terug naar de hoek van het hele huis, waar de tekening ook in rekent.
        const bewaard = ((await (await fetch(`${baseUrl}/api/huistekening`)).json()) as { tekening: Record<string, { vakken: number[][] }[]> }).tekening['bg'] ?? [];
        expect(bewaard.some((x) => JSON.stringify(x.vakken) === JSON.stringify([[(x0 + 12) / 10, (y0 + 6) / 10, 1, 1.6]])), naam).toBe(true);
        // Opnieuw open: dezelfde tekening.
        const stand = await v.stand();
        await p.reload();
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        expect(Object.values(await (await vinger(p)).stand()).sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0), naam).toEqual(Object.values(stand).sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0));
        expect(fouten, naam).toEqual([]);
        await context.close();
      }
      // Kamers en indeling is weg (besluit 317): een oude link komt bij Je huis uit, een kamer met warmte bij Klimaat.
      const oud = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const p = await oud.newPage();
      await p.goto(`${baseUrl}/indeling.html`);
      await p.waitForURL(/jehuis\.html/, { timeout: 10_000 });
      await p.goto(`${baseUrl}/indeling.html#verborgen`);
      // Je huis zet het adres daarna zelf op de etage: of het blad Verborgen open staat, telt.
      await p.waitForFunction('window.tekenaar?.st.blad?.naam === "verborgen"', null, { timeout: 15_000 });
      await p.goto(`${baseUrl}/indeling.html#zolder/warmte`);
      await p.waitForURL(/comfort\.html#/, { timeout: 10_000 });
      await oud.close();
    } finally {
      if (voor) await layoutStore.save(voor);
    }
  }, 90_000);
  /*
   * Je huis, stap 3 (Apparaten): met een nagebootste vinger een apparaat naar
   * een andere kamer slepen, op de wand en de telefoon. Alleen pointerdown en
   * pointerup; de kamer en de plek komen in de indeling, en stap terug zet het
   * terug. Wat nog geen kamer heeft, staat in de strook en gaat zo de tekening
   * in.
   */
  /*
   * De laadpaal (besluit 366): een paal van een auto staat bij Je huis › Apparaten als apparaat om te slepen, buiten op de
   * oprit of de eerste plek buiten. Bewaard of verborgen: niet nog eens.
   */
  /*
   * Stap 3 (besluit 368): de knop met het klokje opent de versies. Zet terug, opnieuw beginnen, de kaartproef met
   * per punt overnemen, en definitief verwijderen pas na een tweede tik. Op de wand zonder schuiven, met een vinger.
   */
  /*
   * Een meterkast (besluit 368): het kleinste vak is 30 cm. Een muur schuift tot de ruimte ernaast 30 cm is, en dat
   * smalle vak is met een vinger aan te tikken, op de wand en de telefoon.
   */
  /*
   * Stap 6 (besluit 371): een muur tot tegen de volgende muur slepen. Vóór het loslaten staat er dat de strook opgaat in
   * de ruimte ernaast; na het loslaten is de strook weg. Met een vinger, op de wand.
   */
  /*
   * Stap 6 (besluit 372), anders sinds besluit 373: een vak wordt een zone van de kamer ernaast. Wat is dit? › Zone, en
   * een naam bij Nieuwe zone van die kamer. De kamer krijgt twee zones (zichzelf en de nieuwe), het vak heet daarna
   * `kamer~zone`, met een stippellijn naar de kamer.
   */
  it('maakt bij Je huis van een vak een zone van de kamer ernaast, met een eigen naam (besluit 373)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const bewaard: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/indeling**`, async (route) => {
      if (route.request().method() === 'GET') return route.continue();
      bewaard.push(route.request().postDataJSON() as Record<string, unknown>);
      return route.fulfill({ json: { ok: true, bewaard: true } });
    });
    await context.route(`${baseUrl}/api/huistekening**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { bewaard: true } })));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await zonderBegin();
    await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    const keus = await p.evaluate<{ id: number; buur: number; kamer: string } | null>(KIES_NAAST);
    expect(keus).not.toBeNull();
    // Wat is dit? › Zone: de kamer ernaast staat erbij, met een veld voor de naam.
    await p.locator('#wand #blad [data-ht="als-zone"][data-w="zone"]').click();
    await expect.poll(() => p.locator('#wand #blad [data-ht="als-zone"][data-w="zone"]').getAttribute('aria-pressed')).toBe('true');
    const naam = p.locator(`#wand #blad [data-ht-ix="zone-maak"][data-kamer="${keus!.kamer}"]`);
    await naam.fill('Eethoek');
    await naam.press('Enter');
    // Eerst bewaart de pagina de tekening van net (hooguit vier seconden), dan de indeling.
    await expect.poll(() => bewaard.length, { timeout: 15_000 }).toBeGreaterThan(0);
    const k = (bewaard.at(-1)!['kamers'] as { id: string; naam: string; zones: { id: string; naam: string }[] }[]).find((x) => x.id === keus!.kamer)!;
    expect(k.zones.map((z) => z.naam)).toEqual([k.naam, 'Eethoek']);
    expect(k.zones[1]!.id).toBe('eethoek');
    // Het vak is nu die zone, met een open grens naar de kamer.
    await expect.poll(() => p.evaluate<string | undefined>(`window.tekenaar.vloer().ruimtes[${keus!.id}].kamer`)).toBe(`${keus!.kamer}~eethoek`);
    expect(await p.evaluate<boolean>(`(() => { const v = window.tekenaar.vloer(); const a = v.ruimtes[${keus!.id}], b = v.ruimtes[${keus!.buur}]; return !!a.samen && a.samen === b.samen; })()`)).toBe(true);
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 60_000);

  /*
   * Besluit 372, aangevuld: een gebied uit Home Assistant als zone neemt zijn apparaten zonder kamer mee in die zone, en
   * een zelf gemaakte zone kan weer weg (de apparaten blijven in de kamer).
   */
  /*
   * Eén ruimte zonder muren (aanvulling besluit 372): de muur tussen twee
   * kamers tik je met een vinger en zet je op Open. Dan staat er een
   * stippellijn, het blad van de kamer noemt de zones van de ruimte, en de
   * indeling bewaart bij beide kamers hetzelfde getal. Muur maakt het weer los.
   */
  it('maakt bij Je huis de grens tussen twee kamers open en weer dicht, met een vinger op de wand en de telefoon (besluit 372)', async () => {
    const voor = layoutStore.current;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const nu = layoutStore.current;
        if (nu?.plattegrond) {
          const { plattegrond: _weg, ...zonder } = nu;
          await layoutStore.save(zonder);
        }
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        const blad = p.locator(`${kant} #blad`);
        const SCHERM = `const el = document.querySelector('${kant} #tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
        const cdp = await context.newCDPSession(p);
        const tik = async ([x, y]: [number, number]) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        // Twee kamers naast elkaar tekenen: de linker- en de rechterhelft van de begane grond.
        await p.evaluate(`(() => {
          const t = window.tekenaar;
          const o = t.omtrek();
          const kamers = Object.entries(t.kamers).filter(([, k]) => k.etage === 'bg' && !k.vast).map(([id]) => id);
          const mid = Math.round((o.x0 + o.x1) / 2);
          t.vak({ x0: o.x0, y0: o.y0, x1: mid, y1: o.y1 });
          t.noem(t.st.kies.id, { kamer: kamers[0] });
          t.vak({ x0: mid, y0: o.y0, x1: o.x1, y1: o.y1 });
          t.noem(t.st.kies.id, { kamer: kamers[1] });
          t.kies(null);
        })()`);
        // Twee kamers die een binnenmuur delen, en het midden van dat stuk muur op het scherm.
        const paar = await p.evaluate<{ a: string; b: string; muur: [number, number]; midA: [number, number] } | null>(`(() => {
          ${SCHERM}
          const t = window.tekenaar;
          const v = t.vloer();
          const m = t.maten();
          const lang = (r) => r.tot - r.van;
          let best = null;
          for (const [ia, ra] of Object.entries(v.ruimtes)) for (const [ib, rb] of Object.entries(v.ruimtes)) {
            if (!ra.kamer || !rb.kamer || ia >= ib) continue;
            const A = Number(ia), B = Number(ib);
            for (const r of huistekenen.randen(v, (x, y) => ((x === A && y === B) || (x === B && y === A) ? 1 : 0))) if (!best || lang(r) > lang(best.r)) best = { A, B, r, a: ra.kamer, b: rb.kamer };
          }
          if (!best) return null;
          const { r } = best;
          const mid = (r.van + r.tot) / 2;
          const [x, y] = r.as === 'x' ? [r.op, mid] : [mid, r.op];
          const ma = m[best.A];
          return { a: best.a, b: best.b, muur: [x, y], midA: [(ma.x0 + ma.x1) / 2, (ma.y0 + ma.y1) / 2] };
        })()`);
        expect(paar, naam).not.toBeNull();
        // Op het scherm pas vlak voor het tikken: op de telefoon schuift de tekening mee met het blad.
        const op = (pt: [number, number]) => p.evaluate<[number, number]>(`(() => { ${SCHERM} return scherm(${pt[0]}, ${pt[1]}); })()`);
        const samen = () => (layoutStore.current?.plattegrond?.['bg'] ?? []).filter((r) => r.kamer === paar!.a || r.kamer === paar!.b).map((r) => r.samen ?? null);
        // De muur tikken: een muur, met de keuze Muur of Open.
        await tik(await op(paar!.muur));
        await blad.locator('h3', { hasText: /^Muur$/ }).waitFor({ timeout: 5_000 });
        expect(await blad.locator('[data-ht="grens"]').allTextContents(), naam).toEqual(['Muur', 'Open']);
        expect(await blad.locator('[data-ht="grens"][aria-pressed="true"]').textContent(), naam).toBe('Muur');
        // Open: een stippellijn, en beide kamers bewaard met hetzelfde getal.
        await blad.locator('[data-ht="grens"][data-w="open"]').tap();
        await blad.locator('h3', { hasText: 'Open grens' }).waitFor({ timeout: 5_000 });
        expect(await blad.textContent(), naam).toContain('zones van één ruimte, zonder muur ertussen');
        expect(await blad.locator('[data-ht="opening-plaats"]').count(), naam).toBe(0);
        expect(await p.locator(`${kant} #tekening path.ht-open`).count(), naam).toBe(1);
        await expect.poll(samen, { timeout: 5_000, message: naam }).toEqual([1, 1]);
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
        // De kamer zelf: het blad noemt de ruimte met zijn twee zones.
        await tik(await op(paar!.midA));
        await blad.locator('.ht-rij', { hasText: 'Eén ruimte, 2 zones' }).waitFor({ timeout: 5_000 });
        // Na opnieuw laden is de grens nog open.
        await p.reload();
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening path.ht-open')`);
        // Weer een muur: los, en de stippellijn is weg.
        await tik(await op(paar!.muur));
        await blad.locator('h3', { hasText: 'Open grens' }).waitFor({ timeout: 5_000 });
        await blad.locator('[data-ht="grens"][data-w="dicht"]').tap();
        await blad.locator('h3', { hasText: /^Muur$/ }).waitFor({ timeout: 5_000 });
        expect(await p.locator(`${kant} #tekening path.ht-open`).count(), naam).toBe(0);
        await expect.poll(samen, { timeout: 5_000, message: naam }).toEqual([null, null]);
        expect(fouten, naam).toEqual([]);
        await context.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    } finally {
      if (voor) await layoutStore.save(voor);
    }
  }, 120_000);

  /*
   * Besluit 373 (stap 6): de lampen van een groep staan elk in de tekening. Een lamp aantikken geeft zijn blad met de
   * soort (plafonnière, plafondspot, staande lamp, wandlamp) en de groep; de groep zelf heeft een blad met zijn lampen
   * en geen eigen bolletje. Bewaren stuurt de soort mee. Hele huis zoomt na een kamer uit naar het hele huis.
   */
  /*
   * 0.281.1: een garage die bij Vorm over een uitbouw van de kaart getekend is. Een tik op de garage kiest de garage (het
   * kleinste gebouw), de twee namen staan niet op elkaar, en bij Etages en kamers staat de grens tussen huis, uitbouw en
   * garage als stippellijn.
   */
  it('kiest bij Vorm het kleinste gebouw onder de vinger, en toont bij Etages en kamers de grenzen van de gebouwdelen (0.281.1)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      const echt = await route.fetch();
      const j = (await echt.json()) as { bron?: string; bronnen?: Record<string, { blokken: { id: string; soort: string; u: number; v: number; b: number; d: number }[] }> };
      const bron = j.bronnen ? (j.bron ?? Object.keys(j.bronnen)[0]!) : null;
      const lijst = bron ? j.bronnen![bron]!.blokken : [];
      const h = lijst.find((b) => b.soort === 'hoofdhuis');
      if (h) {
        // Weg wat er achter het huis al stond, dan een uitbouw over de hele breedte en een kleinere garage erop.
        const achter = (b: { u: number; v: number; b: number; d: number }) => b.v >= h.v + h.d - 0.1 && b.u < h.u + h.b && b.u + b.b > h.u && b.v < h.v + h.d + 4;
        const rest = lijst.filter((b) => b.soort === 'hoofdhuis' || !achter(b));
        rest.push({ ...h, id: 'proef-uitbouw', soort: 'uitbouw', v: h.v + h.d, d: 3 }, { ...h, id: 'proef-garage', soort: 'garage', v: h.v + h.d, b: Math.round(h.b * 6) / 10, d: 3.1, hoort: 'binnen' } as (typeof lijst)[number]);
        j.bronnen![bron!]!.blokken = rest;
      }
      return route.fulfill({ response: echt, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.huis.bronnen?.[window.tekenaar.st.bron]?.blokken.some((b) => b.id === 'proef-garage')`, null, { timeout: 15_000 });
      const namen = p.locator('#wand #tekening [data-l="namen"] text');
      await expect.poll(() => namen.allTextContents()).toContain('Garage');
      // De namen van uitbouw en garage staan niet op dezelfde plek.
      const plek = (naam: string) => namen.filter({ hasText: new RegExp(`^${naam}$`) }).first().boundingBox();
      const [g, u] = [await plek('Garage'), await plek('Uitbouw')];
      expect(g && u).toBeTruthy();
      expect(Math.abs(g!.x - u!.x) > 20 || Math.abs(g!.y - u!.y) > 10).toBe(true);
      // Een tik op de naam van de garage kiest de garage, niet de uitbouw eronder.
      await p.mouse.click(g!.x + g!.width / 2, g!.y + g!.height / 2);
      await expect.poll(() => p.evaluate(`JSON.stringify(window.tekenaar.st.kies)`)).toBe(JSON.stringify({ soort: 'blok', id: 'proef-garage' }));
      // Bij Etages en kamers: de grens tussen het huis en de uitbouw en garage als stippellijn.
      await p.goto(`${baseUrl}/jehuis.html#bg`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.stand === 'kamers'`, null, { timeout: 15_000 });
      await expect.poll(() => p.evaluate<string>(`document.querySelector('#wand #tekening .ht-deelgrens')?.getAttribute('d') ?? ''`)).toMatch(/^M/);
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 60_000);

  /*
   * Kwaliteitsronde 3, blok 7c (de foto van Ricardo bij zijn ouders): een garage die bij het huis hoort, rechts naast het
   * hoofdhuis. Bij het ronddraaien kwam hij over het dak heen terwijl hij erachter stond: de omtrek van het huis telde zijn
   * eigen plek mee. Van rechtsvoor staat hij voor het huis (na het dak getekend), van linksvoor erachter (ervoor).
   */
  it('tekent een garage naast het huis bij elke hoek voor of achter het dak, zoals hij staat (blok 7c)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      const echt = await route.fetch();
      const j = (await echt.json()) as { bron?: string; bronnen?: Record<string, { blokken: { id: string; soort: string; u: number; v: number; b: number; d: number }[] }> };
      const bron = j.bronnen ? (j.bron ?? Object.keys(j.bronnen)[0]!) : null;
      const lijst = bron ? j.bronnen![bron]!.blokken : [];
      const h = lijst.find((b) => b.soort === 'hoofdhuis');
      if (h) {
        // Alleen het hoofdhuis, met rechts ernaast een garage van 3 bij 6 meter die bij het huis hoort.
        j.bronnen![bron!]!.blokken = [h, { ...h, id: 'proef-garage', soort: 'garage', u: h.u + h.b, b: 3, d: 6, dak: 'plat', hoort: 'binnen' } as (typeof lijst)[number]];
      }
      return route.fulfill({ response: echt, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.huis.bronnen?.[window.tekenaar.st.bron]?.blokken.some((b) => b.id === 'proef-garage')`, null, { timeout: 15_000 });
      const hoeken = [30, 60, 120, 210, 240, 330];
      const uit = await p.evaluate<{ hoek: number; garage: number; dak: number }[]>(`(async () => {
        const t = window.tekenaar;
        const h = await (await fetch('api/huis')).json();
        return ${JSON.stringify(hoeken)}.map((hoek) => {
          const o = window.huisOpties.opties(t, {}, h);
          window.huisOpties.tuinKorter(o, o.huisDoos);
          const svg = window.huisMaat.teken(t, 700, 560, { ...o, hoek }).svg;
          // De bovenkant van de garage op het erf, en het laatste vlak van het dak van het huis (glas of dicht): de kant van de kijker.
          const vlakken = [...svg.matchAll(/stroke="#9fd8ff" stroke-opacity="0.4" stroke-width="1.1"|fill="#(?:34425c|3b4a66)" stroke="rgb\\(13 26 48 \\/ 0.6\\)" stroke-width="0.8"/g)];
          const dak = vlakken.length ? vlakken[vlakken.length - 1].index : -1;
          return { hoek, garage: svg.indexOf('fill="#46525f" stroke="rgb(13 26 48 / 0.25)"'), dak };
        });
      })()`);
      for (const r of uit) {
        expect(r.garage, `hoek ${r.hoek}: de garage staat erin`).toBeGreaterThan(0);
        expect(r.dak, `hoek ${r.hoek}: het dak staat erin`).toBeGreaterThan(0);
        // sin > 0: van rechts, de garage dichterbij; sin < 0: van links, het huis dichterbij.
        if (Math.sin((r.hoek * Math.PI) / 180) > 0) expect(r.garage, `hoek ${r.hoek}: de garage voor het dak`).toBeGreaterThan(r.dak);
        else expect(r.garage, `hoek ${r.hoek}: de garage achter het dak`).toBeLessThan(r.dak);
      }
      /*
       * Zoals bij Ricardo en zijn ouders: de garage is ook een ruimte van het huis, dus de omtrek van het huis loopt om de
       * garage heen. Links van het hoofdhuis (de maten van Ricardo): van links staat hij voor, van rechts erachter, in de
       * etage van zijn eigen deel; op het midden van de omtrek kwam hij bij een paar hoeken voor het dak.
       */
      const kanten = await p.evaluate<{ hoek: number; kant: string }[]>(`(() => {
        const hoofd = { x: 13, y: 16, b: 5.6, d: 9.9 };
        const garage = { x: 10, y: 23.3, b: 3, d: 7 };
        const omtrek = { x: 10, y: 16, b: 8.6, d: 14.3 };
        return [20, 60, 100, 160, 200, 260, 300, 340].map((hoek) => {
          const h = (hoek * Math.PI) / 180;
          return { hoek, kant: window.huisMaat.kantVan(garage, omtrek, [hoofd, garage], Math.sin(h), Math.cos(h)) };
        });
      })()`);
      for (const k of kanten) expect(k.kant, `hoek ${k.hoek}`).toBe(Math.sin((k.hoek * Math.PI) / 180) < 0 ? 'voor' : 'in');
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 60_000);

  it('zet bij Je huis een lampgroep als één lamp, of elke lamp apart met een eigen plek en soort, en weer terug vanuit een lamp, en zoomt met Hele huis uit (besluit 373, 403)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const bewaard: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') {
        bewaard.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { bewaard: true } });
      }
      const echt = await route.fetch();
      const j = (await echt.json()) as { apparaten: { id: string; soort: string; kamer: string | null; naam: string }[] };
      // Een lamp met een kamer wordt een groep met twee lampen.
      const g = j.apparaten.find((a) => a.soort === 'licht' && a.kamer && !a.kamer.includes('~'));
      // Proef B heeft nog een kamer van vroeger, zonder plek (0.306.2): bij Elke lamp apart begint hij in de kamer van de groep.
      const elders = j.apparaten.find((a) => a.kamer && a.kamer !== g?.kamer)?.kamer ?? g?.kamer;
      if (g) j.apparaten = [...j.apparaten.map((a) => (a === g ? { ...a, leden: ['light.proef_a', 'light.proef_b'] } : a)), { id: 'light.proef_a', naam: 'Proef A', soort: 'licht', kamer: g.kamer, groep: g.id }, { id: 'light.proef_b', naam: 'Proef B', soort: 'licht', kamer: elders, groep: g.id }] as typeof j.apparaten;
      return route.fulfill({ response: echt, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#bg/apparaten`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.apparaten.some((a) => a.groep)`, null, { timeout: 15_000 });
      const groep = await p.evaluate<string>(`window.tekenaar.st.apparaten.find((a) => a.groep).groep`);
      // Besluit 403: de groep staat als één lamp; zijn lampen niet (als zijn kamer op deze etage een vak heeft).
      const punten = await p.evaluate<string[]>(`(() => { const t = window.tekenaar; for (let i = 0; i < 4 && !Object.values(t.vloer().ruimtes).some((r) => r.kamer); i++) t.kiesIndeling(i); return t.apparaatPunten().map((q) => q.a.id); })()`);
      const hier = await p.evaluate<boolean>(`(() => { const t = window.tekenaar; const k = t.st.apparaten.find((a) => a.id === ${JSON.stringify(groep)}).kamer; return Object.values(t.vloer().ruimtes).some((r) => r.kamer === k); })()`);
      if (hier) expect(punten).toContain(groep);
      expect(punten).not.toContain('light.proef_a');
      // Het blad van de groep: als één lamp, met de twee lampen erin.
      await p.evaluate(`window.tekenaar.kies({ soort: 'apparaat', id: ${JSON.stringify(groep)} })`);
      const blad = p.locator('#wand #blad');
      await expect.poll(() => blad.textContent()).toContain('Lampgroep met 2 lampen');
      expect(await blad.locator('[data-ht="lamp-apart"][data-w="samen"][aria-pressed="true"]').count()).toBe(1);
      expect(await blad.locator('[data-ht="app"]').count()).toBe(0);
      // Elke lamp apart: de lampen krijgen een eigen bolletje, de groep niet meer, en de keuze wordt bewaard.
      await blad.locator('[data-ht="lamp-apart"][data-w="apart"]').click();
      await expect.poll(() => blad.locator('[data-ht="app"]').count()).toBe(2);
      const apart = await p.evaluate<string[]>(`window.tekenaar.apparaatPunten().map((q) => q.a.id)`);
      expect(apart).not.toContain(groep);
      await expect.poll(() => bewaard.at(-1)?.['apart'] as string[] | undefined, { timeout: 10_000 }).toEqual([groep]);
      // Een lamp: de soort kiezen.
      await blad.locator('[data-ht="app"][data-app="light.proef_a"]').click();
      await expect.poll(() => blad.textContent()).toContain('Wat voor lamp');
      await blad.locator('[data-ht="lamp-soort"][data-w="staand"]').click();
      await expect.poll(() => p.evaluate<string | null>(`window.tekenaar.st.apparaten.find((a) => a.id === 'light.proef_a').lamp ?? null`)).toBe('staand');
      await expect.poll(() => (bewaard.at(-1)?.['lampen'] as Record<string, string | null> | undefined)?.['light.proef_a'], { timeout: 10_000 }).toBe('staand');
      expect((bewaard.at(-1)!['lampen'] as Record<string, string | null>)['light.proef_b']).toBeNull();
      const kamerGroep = await p.evaluate<string>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(groep)}).kamer`);
      expect((bewaard.at(-1)!['apparaten'] as Record<string, string>)['light.proef_b']).toBe(kamerGroep);
      // Terug naar één lamp, vanuit het blad van een lamp (0.306.2).
      expect(await blad.locator('[data-ht="lamp-apart"][data-w="apart"][aria-pressed="true"]').count()).toBe(1);
      await blad.locator('[data-ht="lamp-apart"][data-w="samen"]').click();
      await expect.poll(() => p.evaluate<boolean>(`!!window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(groep)}).apart`)).toBe(false);
      await expect.poll(() => bewaard.at(-1)?.['apart'] as string[] | undefined, { timeout: 10_000 }).toEqual([]);
      expect(await blad.locator('[data-ht="lamp-apart"][data-w="samen"][aria-pressed="true"]').count()).toBe(1);
      // Hele huis: na een kamer weer het hele huis, niet terug naar de kamer.
      await p.evaluate(`(() => { const t = window.tekenaar; t.kies(null); const id = Number(Object.entries(t.vloer().ruimtes).find(([, r]) => r.kamer)[0]); t.st.zoom = id; t.ververs(); })()`);
      expect(await p.evaluate<boolean>(`!!window.tekenaar.heelKnop?.() || window.tekenaar.st.zoom != null`)).toBe(true);
      await p.evaluate(`window.tekenaar.heelHuis()`);
      expect(await p.evaluate<number | null>(`window.tekenaar.st.zoom ?? null`)).toBeNull();
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 60_000);

  it('neemt bij een gebied uit Home Assistant als zone zijn apparaten mee, en haalt een zelf gemaakte zone weer weg', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const bewaard: Record<string, unknown>[] = [];
    let kamer: string | null = null;
    await context.route(`${baseUrl}/api/indeling**`, async (route) => {
      if (route.request().method() !== 'GET') {
        bewaard.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ json: { ok: true, bewaard: true } });
      }
      const echt = await route.fetch();
      type Ind = { kamers: { id: string; naam: string; zones: unknown[] }[] } | null;
      const j = (await echt.json()) as { indeling: Ind; voorstel: Ind };
      // De tweede keer: de kamer heeft al een zelf gemaakte zone (bewaard, of in het voorstel als er nog niets bewaard is).
      const met = (l: Ind): Ind => (l ? { ...l, kamers: l.kamers.map((k) => (k.id === kamer ? { ...k, zones: [{ id: 'kamer', naam: k.naam }, { id: 'sfeer', naam: 'Sfeer' }] } : k)) } : l);
      if (kamer) Object.assign(j, { indeling: met(j.indeling), voorstel: met(j.voorstel) });
      return route.fulfill({ response: echt, json: j });
    });
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      const echt = await route.fetch();
      const j = (await echt.json()) as { apparaten: Record<string, unknown>[]; kamers: { id: string; naam: string; zones: string[] }[]; kamersHa?: Record<string, unknown> };
      j.apparaten = [...j.apparaten, { id: 'light.sfeer_strip', naam: 'Strip', soort: 'licht', kamer: null, gebied: 'Sfeer' }];
      j.kamersHa = { ...(j.kamersHa ?? {}), ook: [{ id: 'sfeer', naam: 'Sfeer' }] };
      if (kamer) j.kamers = j.kamers.map((k) => (k.id === kamer ? { ...k, zones: [k.naam, 'Sfeer'], delen: [{ id: 'kamer', naam: k.naam }, { id: 'sfeer', naam: 'Sfeer' }], zelfZones: true } : k));
      return route.fulfill({ response: echt, json: j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
      const keus = await p.evaluate<{ id: number; buur: number; kamer: string } | null>(KIES_NAAST);
      expect(keus).not.toBeNull();
      const k = keus!.kamer;
      // Wat is dit? › Zone, en het gebied Sfeer uit Home Assistant: de zone, en de strip zonder kamer gaat mee in die zone.
      await p.locator('#wand #blad [data-ht="als-zone"][data-w="zone"]').click();
      await p.locator(`#wand #blad [data-actie="zone-maak"][data-waarde="${k}|Sfeer"]`).click();
      await expect.poll(() => bewaard.length, { timeout: 15_000 }).toBeGreaterThan(0);
      const na = bewaard.at(-1)! as { kamers: { id: string; zones: { id: string; naam: string }[] }[]; apparaten: Record<string, { kamer: string; zone: string | null }> };
      expect(na.kamers.find((x) => x.id === k)!.zones.map((z) => z.id)).toEqual(['kamer', 'sfeer']);
      expect(na.apparaten['light.sfeer_strip']).toMatchObject({ kamer: k, zone: 'sfeer' });
      // Opnieuw geladen met de zone: Zone Sfeer weg maakt de kamer weer één geheel.
      kamer = k;
      bewaard.length = 0;
      await p.reload();
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
      // Het vak als zone Sfeer (zoals de pagina het na het bewaren noemt), en dan in zijn blad: Zone Sfeer weg.
      await p.evaluate(`(() => { const t = window.tekenaar; for (let i = 0; i < 4 && !Object.values(t.vloer().ruimtes).some((r) => r.kamer); i++) t.kiesIndeling(i); t.noem(${keus!.id}, { kamer: '${k}~sfeer', open: true }); t.kies({ soort: 'ruimte', id: ${keus!.id} }); })()`);
      await p.locator('#wand #blad [data-actie="zone-weg"]').click();
      await expect.poll(() => bewaard.length, { timeout: 15_000 }).toBeGreaterThan(0);
      const weg = bewaard.at(-1)! as { kamers: { id: string; zones: unknown[]; zoneLijn?: unknown }[] };
      expect(weg.kamers.find((x) => x.id === k)).toMatchObject({ zones: [] });
      expect(weg.kamers.find((x) => x.id === k)!.zoneLijn).toBeUndefined();
      // Het vak van de zone heeft daarna geen naam meer.
      await expect.poll(() => p.evaluate<string | null>(`window.tekenaar.vloer().ruimtes[${keus!.id}].kamer ?? null`)).toBeNull();
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 60_000);

  /*
   * Een vrije naam werd altijd een berging: bij de ouders waren Badkamer en Logeerkamer bergingen, en Thuis tekende hun
   * buitenmuur dicht, zodat de begane grond een dicht blok leek. Nu de soort uit de naam, ook bij wat al bewaard was.
   */
  it('haalt de soort van een ruimte met een eigen naam uit die naam, ook als er berging bewaard is', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const bewaard: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/huistekening**`, (route) => {
      if (route.request().method() === 'GET') return route.continue();
      bewaard.push(route.request().postDataJSON() as Record<string, unknown>);
      return route.fulfill({ json: { bewaard: true } });
    });
    await context.route(`${baseUrl}/api/indeling**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { ok: true, bewaard: true } })));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    const namen = await p.evaluate<Record<string, string | null>>(`Object.fromEntries(['Badkamer', 'Logeerkamer', 'Slaapkamer Sylvano', 'Kast', 'Meterkast', 'Bathroom', 'Guest room', 'Bijkeuken', 'Hobbyhoek', 'Iets anders'].map((n) => [n, window.htVloer.soortUitNaam(n)]))`);
    expect(namen).toEqual({ Badkamer: 'badkamer', Logeerkamer: 'logeerkamer', 'Slaapkamer Sylvano': 'slaapkamer', Kast: 'berging', Meterkast: 'berging', Bathroom: 'badkamer', 'Guest room': 'logeerkamer', Bijkeuken: 'bijkeuken', Hobbyhoek: 'werkkamer', 'Iets anders': null });
    // Wat al als berging bewaard is: het tekenen leest de soort uit de naam; een echte berging blijft er een.
    const soorten = await p.evaluate<(string | null)[]>(`(() => {
      const t = window.tekenaar;
      if (t.isLeeg()) document.querySelector('#wand [data-ht="indeling"]').click();
      const id = Number(Object.keys(t.vloer().ruimtes)[0]);
      const uit = [];
      for (const naam of ['Logeerkamer', 'Kast', 'Iets anders']) { t.noem(id, { naam, soort: 'berging' }); uit.push(t.soortVan(t.vloer().ruimtes[id])); }
      return uit;
    })()`);
    expect(soorten).toEqual(['logeerkamer', 'berging', 'berging']);
    // Een naam typen in het blad: een badkamer wordt een badkamer, een naam zonder soort krijgt geen berging meer.
    const typ = async (naam: string) => {
      await p.evaluate(`(() => { const t = window.tekenaar; t.kies({ soort: 'ruimte', id: Number(Object.keys(t.vloer().ruimtes)[0]) }); })()`);
      const veld = p.locator('#wand [data-ht-naam]');
      await veld.fill(naam);
      await veld.dispatchEvent('change');
      return p.evaluate<Record<string, unknown>>(`(() => { const t = window.tekenaar; return t.vloer().ruimtes[Number(Object.keys(t.vloer().ruimtes)[0])]; })()`);
    };
    expect(await typ('Badkamer boven')).toMatchObject({ naam: 'Badkamer boven', soort: 'badkamer' });
    const vrij = await typ('Iets anders');
    expect(vrij['naam']).toBe('Iets anders');
    expect(vrij['soort']).toBeUndefined();
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 60_000);

  it('laat een strook opgaan in de ruimte ernaast als je de muur ertegenaan sleept of de maat typt (besluit 371)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route(`${baseUrl}/api/huistekening**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { bewaard: true } })));
    await context.route(`${baseUrl}/api/indeling**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { ok: true, bewaard: true } })));
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    // Een strook van 30 cm langs de linkermuur van de eerste ruimte, even hoog als die ruimte.
    const uit = await p.evaluate<{ op: number; mid: number; strook: number; min: number; samen: boolean } | null>(`(() => {
      const t = window.tekenaar; const H = window.htVloer;
      for (let i = 0; i < 4 && !Object.keys(t.maten()).length; i++) t.kiesIndeling(i);
      if (!Object.keys(t.maten()).length) t.kiesIndeling(0);
      const m = t.maten(); const [id] = Object.keys(m); const r = m[id].r;
      t.vak({ x0: r.x0, y0: r.y0, x1: r.x0 + 3, y1: r.y1 });
      const v = t.st.vloeren[t.st.etage];
      const run = H.randen(v, H.isMuur).find((w) => w.as === 'x' && w.op === r.x0 + 3 && w.soort === 1);
      if (!run) return null;
      const strook = v.cel[Math.floor((run.van + run.tot) / 2) * v.W + r.x0];
      const ruimte = H.muurRuimte(v, run, false, () => true);
      return { op: run.op, mid: (run.van + run.tot) / 2, strook, min: ruimte.min, samen: !!ruimte.samen.min };
    })()`);
    expect(uit).not.toBeNull();
    expect(uit!.samen).toBe(true);
    expect(uit!.min).toBe(uit!.op - 3);
    // Met een vinger de muur naar links over de strook slepen.
    const SCHERM = `const el = document.querySelector('#wand #tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
    const [a0, b0] = await p.evaluate<[[number, number], [number, number]]>(`(() => { ${SCHERM} return [scherm(${uit!.op}, ${uit!.mid}), scherm(${uit!.op - 3.4}, ${uit!.mid})]; })()`);
    const cdp = await context.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a0[0], y: a0[1] }] });
    let gezien = false;
    for (let j = 1; j <= 16; j++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a0[0] + ((b0[0] - a0[0]) * j) / 16, y: a0[1] }] });
      await p.waitForTimeout(20);
      if ((await p.locator('#wand #tekening').textContent())?.includes('gaat op in')) gezien = true;
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(300);
    expect(gezien).toBe(true);
    const over = await p.evaluate<number>(`(() => { const v = window.tekenaar.st.vloeren[window.tekenaar.st.etage]; return v.cel.filter((c) => c === ${uit!.strook}).length; })()`);
    expect(over).toBe(0);

    // Met een getypte maat (stap 6): een maat in de strook zet de muur tot tegen de volgende muur, en de strook gaat op.
    const q = await context.newPage();
    q.on('pageerror', (e) => fouten.push(e.message));
    await q.goto(`${baseUrl}/jehuis.html#bg/kamers`);
    await q.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    const tw = await q.evaluate<{ op: number; strook: number } | null>(`(() => {
      const t = window.tekenaar; const H = window.htVloer;
      for (let i = 0; i < 4 && !Object.keys(t.maten()).length; i++) t.kiesIndeling(i);
      if (!Object.keys(t.maten()).length) t.kiesIndeling(0);
      const m = t.maten(); const [id] = Object.keys(m); const r = m[id].r;
      t.vak({ x0: r.x0, y0: r.y0, x1: r.x0 + 3, y1: r.y1 });
      const v = t.st.vloeren[t.st.etage];
      const run = H.randen(v, H.isMuur).find((w) => w.as === 'x' && w.op === r.x0 + 3 && w.soort === 1);
      if (!run) return null;
      t.st.kies = { soort: 'muur', run };
      t.ververs();
      return { op: run.op, strook: v.cel[Math.floor((run.van + run.tot) / 2) * v.W + r.x0] };
    })()`);
    expect(tw).not.toBeNull();
    const veld = q.locator('#wand #blad [data-ht-maat]');
    const nul = Number(await veld.getAttribute('data-nul'));
    await veld.fill(String(((tw!.op - 1 - nul) / 10).toFixed(1)).replace('.', ','));
    await veld.press('Enter');
    await expect.poll(() => q.evaluate<number>(`(() => { const v = window.tekenaar.st.vloeren[window.tekenaar.st.etage]; return v.cel.filter((c) => c === ${tw!.strook}).length; })()`), { timeout: 5_000 }).toBe(0);
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 60_000);

  it('laat een muur schuiven tot een vak van 30 cm, en tikt dat smalle vak aan met een vinger (besluit 368)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.route(`${baseUrl}/api/huistekening**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { bewaard: true } })));
      await context.route(`${baseUrl}/api/indeling**`, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ json: { ok: true, bewaard: true } })));
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      expect(await p.evaluate('window.htVloer.MIN'), naam).toBe(3);
      // Een binnenmuur zo ver mogelijk naar links: de ruimte links houdt op zijn smalst 30 cm (3 ruitjes).
      const uit = await p.evaluate<{ smalst: number; id: number } | null>(`(() => {
        const t = window.tekenaar; const H = window.htVloer;
        const binnen = () => H.randen(t.st.vloeren[t.st.etage], H.isMuur).filter((r) => r.soort === 1 && r.as === 'x' && r.tot - r.van >= 10);
        // Nog niets getekend (het voorbeeldhuis): eerst een indeling met kamers naast elkaar.
        for (let i = 0; i < 4 && !binnen().length; i++) t.kiesIndeling(i);
        const v = t.st.vloeren[t.st.etage];
        const w = binnen()[0];
        if (!w) return null;
        const ruimte = H.muurRuimte(v, w);
        t.kies({ soort: 'muur', run: w });
        t.muurZet(ruimte.min);
        const n = t.st.vloeren[t.st.etage];
        let smalst = Infinity; let id = null;
        for (let j = w.van; j < w.tot; j++) {
          const c = n.cel[j * n.W + ruimte.min - 1];
          let k = 0;
          while (ruimte.min - 1 - k >= 0 && n.cel[j * n.W + ruimte.min - 1 - k] === c) k++;
          if (k < smalst) { smalst = k; id = c; }
        }
        return { smalst, id };
      })()`);
      expect(uit, naam).not.toBeNull();
      expect(uit!.smalst, naam).toBe(3);
      // Het smalle vak aantikken met een vinger.
      const SCHERM = `const el = document.querySelector('${kant} #tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
      const punt = await p.evaluate<[number, number]>(`(() => { ${SCHERM} const r = window.tekenaar.maten()[${uit!.id}].r; const n = window.tekenaar.st.vloeren[window.tekenaar.st.etage]; const W = n.W; const j = Math.floor((r.y0 + r.y1) / 2); let x = null; for (let i = r.x0; i < r.x1 && x == null; i++) if (n.cel[j * W + i] === ${uit!.id}) { let k = 0; while (n.cel[j * W + i + k] === ${uit!.id}) k++; x = i + k / 2; } return scherm(x, j + 0.5); })()`);
      await p.evaluate('window.tekenaar.kies(null)');
      const cdp = await context.newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: punt[0], y: punt[1] }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => p.evaluate('JSON.stringify(window.tekenaar.st.kies)'), { message: naam }).toBe(JSON.stringify({ soort: 'ruimte', id: uit!.id }));
      expect(fouten, naam).toEqual([]);
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 90_000);

  it('opent bij Je huis het menu bij de knop bovenaan: Zoek opnieuw, Definitief verwijderen en dan Hoe wil je beginnen? (besluit 373)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const gestuurd: Record<string, unknown>[] = [];
      let weg = false;
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') {
          gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
          return route.fulfill({ json: { bewaard: true } });
        }
        // Van de kaart gekozen; na Definitief verwijderen is er niets meer.
        const echt = await route.fetch();
        return route.fulfill({ response: echt, json: { ...((await echt.json()) as object), manier: 'kaart', manierGekozen: !weg, begin: weg } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
      await klaar();
      expect(await p.locator('.jm-begin').count(), naam).toBe(0);
      const knop = p.locator(`${kant} [data-manier-open]`);
      expect(await knop.textContent(), naam).toContain('Van de kaart');
      // Het menu: Zoek opnieuw op de kaart en Definitief verwijderen, binnen het scherm; nog een tik sluit het.
      await knop.tap();
      const menu = p.locator('.jm-menu');
      await menu.waitFor();
      expect(await menu.locator('[data-jm]').evaluateAll((l) => l.map((b) => b.getAttribute('data-jm'))), naam).toEqual(['zoek', 'weg']);
      expect(await p.evaluate(`(() => { const r = document.querySelector('.jm-menu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()`), naam).toBe(true);
      await knop.tap();
      await menu.waitFor({ state: 'detached' });
      // Zoek opnieuw: de kaarten opnieuw, daarna vorm en dak van de kaart terug; de pagina laadt opnieuw.
      await knop.tap();
      await Promise.all([p.waitForEvent('load', { timeout: 20_000 }), menu.locator('[data-jm="zoek"]').tap()]);
      await klaar();
      expect(gestuurd.some((b) => b['kijk'] === true), naam).toBe(true);
      expect(gestuurd.at(-1), naam).toEqual({ opnieuw: 'vorm' });
      gestuurd.length = 0;
      // Definitief verwijderen: eerst zien wat weggaat en wat blijft; Annuleer stuurt niets.
      await knop.tap();
      await menu.locator('[data-jm="weg"]').tap();
      const zeker = p.locator('.jm-weg');
      await zeker.waitFor();
      expect(await zeker.textContent(), naam).toContain('Dit gaat weg');
      expect(await zeker.textContent(), naam).toContain('Je ruimtes in Home Assistant');
      if (kant === '#wand') expect(await p.evaluate(`document.querySelector('.jm-weg .jv-venster').getBoundingClientRect().bottom <= innerHeight`), naam).toBe(true);
      await zeker.locator('.jv-voet [data-jm="dicht"]').tap();
      await zeker.waitFor({ state: 'detached' });
      expect(gestuurd, naam).toEqual([]);
      await knop.tap();
      await menu.locator('[data-jm="weg"]').tap();
      weg = true;
      await Promise.all([p.waitForEvent('load', { timeout: 20_000 }), zeker.locator('.jv-voet [data-jm="weg"]').tap()]);
      expect(gestuurd.at(-1), naam).toEqual({ verwijder: true });
      // Daarna Hoe wil je beginnen?, zonder sluiten; de knop bovenaan zegt Begin.
      await klaar();
      const begin = p.locator('.jm-begin');
      await begin.waitFor();
      expect(await begin.locator('[data-jm^="manier:"]').evaluateAll((l) => l.map((b) => b.getAttribute('data-jm'))), naam).toEqual(['manier:kaart', 'manier:standaard', 'manier:zelf']);
      expect(await begin.locator('.jv-sluit').count(), naam).toBe(0);
      expect(await knop.textContent(), naam).toContain('Begin');
      if (kant === '#wand') expect(await p.evaluate(`document.querySelector('.jm-begin .jv-venster').getBoundingClientRect().bottom <= innerHeight`), naam).toBe(true);
      expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);
      await p.keyboard.press('Escape');
      expect(await begin.count(), naam).toBe(1);
      // Van de kaart: eerst de melding; Niet nu laat de keuze staan en stuurt niets.
      await begin.locator('[data-jm="manier:kaart"]').tap();
      await p.locator('.kk-venster .kk-niet').tap();
      await expect.poll(() => begin.locator('[data-jm="manier:kaart"]').isEnabled(), { message: naam }).toBe(true);
      expect(await begin.locator('.jv-fout').count(), naam).toBe(0);
      expect(gestuurd.length, naam).toBe(1);
      // Het Standaardhuis: de keuze gaat naar de dienst, het venster gaat dicht en Vorm staat open.
      await begin.locator('[data-jm="manier:standaard"]').tap();
      await begin.waitFor({ state: 'detached' });
      expect(gestuurd.at(-1), naam).toEqual({ manier: 'standaard' });
      expect(await p.locator(`${kant} [data-stand="vorm"]`).getAttribute('aria-pressed'), naam).toBe('true');
      expect(await knop.textContent(), naam).toContain('Standaardhuis');
      expect(fouten, naam).toEqual([]);
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 120_000);

  it('zet de laadpaal van een auto bij Je huis als apparaat om te slepen (besluit 366)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let verborgen = false;
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const echt = await route.fetch();
      const j = (await echt.json()) as { opslag?: Record<string, unknown> };
      const auto = { id: 'auto1', naam: 'Auto', laadpaal: 'paal1', paalNaam: 'Laadpaal voor', paalPlek: null, plek: null, thuis: true };
      return route.fulfill({ response: echt, json: { ...j, opslag: { ...(j.opslag ?? {}), autos: [auto], auto } } });
    });
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      const echt = await route.fetch();
      const j = (await echt.json()) as Record<string, unknown>;
      return route.fulfill({ response: echt, json: verborgen ? { ...j, verborgenLijst: [{ id: 'laadpaal:paal1', naam: 'Laadpaal voor', soort: 'laadpaal' }] } : j });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const paal = () => p.evaluate<{ naam: string; soort: string; kamer: string } | null>(`window.tekenaar.st.apparaten.find((a) => a.id === 'laadpaal:paal1') ?? null`);
    await p.goto(`${baseUrl}/jehuis.html#bg/apparaten`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    const erf = await p.evaluate<boolean>(`!!window.tekenaar.huis.etages.find((e) => e.buiten)`);
    const eerst = await paal();
    if (erf) {
      expect(eerst).toMatchObject({ naam: 'Laadpaal voor', soort: 'laadpaal' });
      expect(await p.evaluate<string | undefined>(`window.tekenaar.huis.kamers.find((k) => k.id === ${JSON.stringify(eerst!.kamer)})?.etage`)).toBe('buiten');
    } else expect(eerst).toBeNull();
    // Verborgen: niet nog eens erbij.
    verborgen = true;
    await p.reload();
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    expect(await paal()).toBeNull();
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 60_000);

  it('zet bij Je huis een apparaat met een vinger in een andere kamer, en bewaart het in de indeling (besluit 308)', async () => {
    const voor = layoutStore.current;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const nu = layoutStore.current;
        if (nu?.plattegrond) {
          const { plattegrond: _weg, ...zonder } = nu;
          await layoutStore.save(zonder);
        }
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await p.goto(`${baseUrl}/jehuis.html`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        // De etage met de meeste apparaten in een kamer, met een begin-indeling.
        const etage = await p.evaluate<string>(`(() => { const t = window.tekenaar; const tel = {}; for (const a of t.st.apparaten) { const k = t.kamers[a.kamer]; if (k) tel[k.etage] = (tel[k.etage] ?? 0) + 1; } return Object.entries(tel).sort((a, b) => b[1] - a[1])[0][0]; })()`);
        await p.evaluate(`window.tekenaar.zetEtage(${JSON.stringify(etage)})`);
        if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) await p.locator(`${kant} [data-ht="indeling"]`).first().click();
        await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
        // Naar Apparaten: de knop staat aan, het adres onthoudt het.
        await p.locator(`${kant} [data-stand="apparaten"]`).click();
        expect(await p.locator(`${kant} [data-stand="apparaten"]`).getAttribute('aria-pressed'), naam).toBe('true');
        expect(await p.evaluate('location.hash'), naam).toBe(`#${etage}/apparaten`);
        // De tekening zoomt in 260 ms naar het hele huis, en past zich aan het blad aan: wacht tot hij stilstaat.
        const stand = () => p.evaluate<string>(`document.querySelector('#tekening [data-l="vlak"] g').getAttribute('transform') + document.querySelector('#tekening').getBoundingClientRect().height`);
        await expect.poll(async () => { const a = await stand(); await p.waitForTimeout(200); return a === (await stand()); }).toBe(true);
        // Met de strook erbij schuift de wand nog steeds niet.
        if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
        const v = await vinger(p);
        await v.log();
        // Op het scherm: een ruitje (x, y) van de tekening in schermpunten.
        const SCHERM = `const el = document.querySelector('#tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
        const cdp = await context.newCDPSession(p);
        const sleep = async ([x0, y0]: [number, number], [x1, y1]: [number, number]) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
          for (let j = 1; j <= 12; j++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * j) / 12, y: y0 + ((y1 - y0) * j) / 12 }] });
            await p.waitForTimeout(16);
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await p.waitForTimeout(250);
        };
        // Een apparaat zonder eigen plek, en het midden van de grootste andere kamer op deze etage. Het icoon zweeft 30 px boven de vinger.
        const zet = await p.evaluate<{ id: string; van: string; naar: string; a: [number, number]; b: [number, number] } | null>(`(() => {
          ${SCHERM}
          const t = window.tekenaar; const m = t.maten(); const w = t.kamerPlek();
          const q = t.apparaatPunten().find((x) => !x.zelf);
          if (!q) return null;
          const ander = Object.entries(w).filter(([k, x]) => x.etage === t.st.etage && k !== q.a.kamer).sort((a, b) => m[b[1].id].n - m[a[1].id].n)[0];
          if (!ander) return null;
          const r = m[ander[1].id].r;
          const [bx, by] = scherm((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
          return { id: q.a.id, van: q.a.kamer, naar: ander[0], a: scherm(q.x, q.y), b: [bx, by + 30] };
        })()`);
        expect(zet, naam).not.toBeNull();
        await sleep(zet!.a, zet!.b);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        // Wachten tot de tekenaar het apparaat verhuisd heeft (op de CI was 250 ms soms te kort, 22 november 2026).
        await expect.poll(() => p.evaluate<string>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(zet!.id)})?.kamer`), { timeout: 5_000 }).toBe(zet!.naar);
        const na = await p.evaluate<{ kamer: string; plek?: object }>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(zet!.id)})`);
        expect(na.plek, naam).toBeTruthy();
        // Bewaard in de indeling: de kamer en de plek.
        await expect.poll(() => p.locator(`${kant} [data-bewaard]`).textContent(), { timeout: 10_000 }).toBe('Bewaard');
        expect(layoutStore.current?.apparaten[zet!.id]?.kamer, naam).toBe(zet!.naar);
        expect(layoutStore.current?.apparaten[zet!.id]?.plek?.etage, naam).toBe(etage);
        // Het blad zegt waar het staat, met een weg naar het apparaat zelf.
        expect(await p.locator(`${kant} [data-ht="openen"]`).count(), naam).toBe(1);
        // Stap terug: weer in de eerste kamer, zonder eigen plek.
        await p.locator(`${kant} [data-stap-terug]`).click();
        await expect.poll(() => layoutStore.current?.apparaten[zet!.id]?.kamer, { timeout: 10_000, message: naam }).toBe(zet!.van);
        expect(layoutStore.current?.apparaten[zet!.id]?.plek, naam).toBeUndefined();
        // De strook: wat nog geen kamer heeft, sleep je de tekening in.
        const los = p.locator(`${kant} #strook [data-los]`).first();
        if (await los.count()) {
          const id = await los.getAttribute('data-los');
          // Uit de strook zweeft het 46 px boven de vinger.
          const doel = await p.evaluate<[number, number]>(`(() => { ${SCHERM} const t = window.tekenaar; const m = t.maten(); const w = Object.values(t.kamerPlek()).find((x) => x.etage === t.st.etage); const r = m[w.id].r; const [x, y] = scherm((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2); return [x, y + 46]; })()`);
          await los.scrollIntoViewIfNeeded();
          const van2 = await los.boundingBox();
          await sleep([van2!.x + van2!.width / 2, van2!.y + van2!.height / 2], doel);
          await expect.poll(() => p.evaluate<string | null>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(id)})?.kamer ?? null`), { message: naam }).not.toBeNull();
          await p.locator(`${kant} [data-stap-terug]`).click();
        }
        expect(fouten, naam).toEqual([]);
        await context.close();
      }
    } finally {
      if (voor) await layoutStore.save(voor);
    }
  }, 90_000);

  /*
   * "Bewaard" (besluit 308): een opslag die klaar is terwijl er net iets veranderde, zegt niets over die verandering. Het
   * antwoord op de eerste opslag wacht hier tot de tweede verandering er is. De tweede opslag wacht ook, zodat het
   * tempo van de computer niet uitmaakt.
   */
  it('zegt bij Je huis pas Bewaard als ook de laatste wijziging bewaard is, en laadt pas daarna opnieuw (besluit 308)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const verstuurd: string[] = [];
    let bijEerste: () => Promise<unknown> = async () => {};
    let laatTweedeDoor = () => {};
    let tweedeMag = Promise.resolve();
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const body = route.request().postData() ?? '';
      const wat = ['Tweede vak', 'Eerste vak'].find((x) => body.includes(x));
      if (wat) verstuurd.push(wat);
      if (wat === 'Eerste vak') await bijEerste();
      if (wat === 'Tweede vak') await tweedeMag;
      return route.fulfill({ json: { bewaard: true } });
    });
    await context.route(`${baseUrl}/api/indeling**`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      verstuurd.push('kamer verbergen');
      return route.fulfill({ json: {} });
    });
    const noem = (naam: string) => p.evaluate(`(() => { const t = window.tekenaar; t.noem(Number(Object.keys(t.vloer().ruimtes)[0]), { naam: ${JSON.stringify(naam)}, soort: 'berging' }); })()`);
    const open = async () => {
      verstuurd.length = 0;
      await p.goto(`${baseUrl}/jehuis.html#bg`);
      await p.reload();
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
      await p.evaluate(`if (window.tekenaar.isLeeg()) document.querySelector('#wand [data-ht="indeling"]').click()`);
      await p.waitForFunction('!window.tekenaar.isLeeg() && window.tekenaar.st.bewaard');
    };
    const label = p.locator('#wand [data-bewaard]');

    try {
      // Vanaf de tweede verandering onthoudt de pagina elk woord van het label.
      await open();
      tweedeMag = new Promise((ok) => (laatTweedeDoor = ok));
      bijEerste = async () => {
        await noem('Tweede vak');
        await p.evaluate(`(() => {
          const el = document.querySelector('#wand [data-bewaard]');
          window.woorden = [el.textContent];
          new MutationObserver(() => window.woorden.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
        })()`);
      };
      await noem('Eerste vak');
      await expect.poll(() => verstuurd, { timeout: 10_000 }).toEqual(['Eerste vak', 'Tweede vak']);
      expect(await p.evaluate<string[]>('window.woorden')).not.toContain('Bewaard');
      expect(await p.evaluate('window.tekenaar.st.bewaard')).toBe(false);
      laatTweedeDoor();
      await expect.poll(() => label.textContent(), { timeout: 10_000 }).toBe('Bewaard');

      // Een kamer verbergen laadt de pagina opnieuw: eerst moet de laatste wijziging naar de dienst.
      await open();
      tweedeMag = Promise.resolve();
      bijEerste = async () => {
        await noem('Tweede vak');
        await p.evaluate(`void window.tekenaar.indeling.doe('kamer-verbergen', 'hal')`);
      };
      await Promise.all([p.waitForEvent('load'), noem('Eerste vak')]);
      expect(verstuurd).toEqual(['Eerste vak', 'Tweede vak', 'kamer verbergen']);
      expect(fouten).toEqual([]);
    } finally {
      laatTweedeDoor();
      await context.close();
    }
  }, 60_000);

  /*
   * Je huis, stap 4 (Vorm): wat elke bron van het huis vindt, en kiezen. De
   * kaarten pas na de melding van Daken en panelen (nagemaakt: er gaat niets
   * naar buiten). Een andere bron geldt ook bij Daken; stap terug zet hem
   * terug. Een buitenmuur trek je met een nagebootste vinger recht: alleen
   * pointerdown en pointerup, en na opnieuw laden staat hij er nog.
   */
  it('kiest bij Je huis de vorm uit de kaarten, en trekt een buitenmuur met een vinger recht (besluit 308)', async () => {
    const voor = layoutStore.current;
    const conn0 = connStore.current;
    const hoofdhuis = () => connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis');
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        // Elke keer zonder tekening, en bij Daken nog zonder kaart.
        const nu = layoutStore.current;
        if (nu?.plattegrond) {
          const { plattegrond: _weg, plattegrondBron: _bron, ...zonder } = nu;
          await layoutStore.save(zonder);
        }
        if (connStore.current) await connStore.save({ ...connStore.current, daken: null });
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        // Elke ronde begint zonder gekozen manier (de wand koos Van de kaart).
        if (layoutStore.current?.manier) await layoutStore.save({ ...layoutStore.current, manier: undefined });
        await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        expect(await p.locator(`${kant} [data-stand="vorm"]`).getAttribute('aria-pressed'), naam).toBe('true');
        // Zonder kaart, zonder tekening en zonder keuze eerst Hoe wil je beginnen? (besluit 373); hier het Standaardhuis.
        expect(await p.locator(`${kant} [data-manier-open]`).textContent(), naam).toContain('Begin');
        await kiesManier(p, kant, 'standaard');
        await expect.poll(() => layoutStore.current?.manier, { message: naam }).toBe('standaard');
        expect(await p.evaluate<string>('window.tekenaar.huis.manier'), naam).toBe('standaard');
        expect(await p.locator(`${kant} [data-manier-open]`).textContent(), naam).toContain('Standaardhuis');
        // Bij het Standaardhuis alleen Huis, Etages en kamers en Apparaten (schets G).
        expect(await p.locator(`${kant} [data-stand="vorm"]`).textContent(), naam).toBe('Huis');
        expect(await p.locator(`${kant} [data-stand="dak"]`).isHidden(), naam).toBe(true);
        expect(await p.locator(`${kant} [data-stand="erf"]`).isHidden(), naam).toBe(true);
        // Op de tab Huis het huis van voren (schets G): de etages met hun kamers; het blad met de soort, het dak en wat erom heen.
        await p.locator('#voor [data-voor-etage="bg"]').waitFor();
        expect(await p.evaluate<string>(`getComputedStyle(document.querySelector('#tekening')).visibility`), naam).toBe('hidden');
        expect(await p.locator('#voor [data-voor-etage="bg"] text').count(), naam).toBeGreaterThan(0);
        expect(await p.locator(`${kant} [data-ht="woning"]`).count(), naam).toBe(5);
        expect(await p.locator(`${kant} .ht-blad`).textContent(), naam).not.toContain('Kies bovenaan Standaardhuis');
        if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
        // Plat dak en weer een zadeldak: de tekening volgt.
        const onder = await p.locator(`${kant} .ht-twee.drie [data-actie="onderdak"][aria-pressed="true"]`).getAttribute('data-waarde');
        await p.locator(`${kant} [data-actie="onderdak"][data-waarde="geen"]`).click();
        await expect.poll(() => p.locator('#voor polygon').count(), { message: naam }).toBe(0);
        expect(await p.locator(`${kant} [data-actie="onderdak"][data-waarde="geen"]`).getAttribute('aria-pressed'), naam).toBe('true');
        if (onder) {
          await p.locator(`${kant} .ht-twee.twee [data-actie="onderdak"]:not([data-waarde="geen"])`).click();
          await expect.poll(() => p.locator('#voor polygon').count(), { message: naam }).toBeGreaterThan(0);
          await p.locator(`${kant} .ht-twee.drie [data-actie="onderdak"][data-waarde="${onder}"]`).click();
          await expect.poll(() => p.locator(`${kant} .ht-twee.drie [data-actie="onderdak"][data-waarde="${onder}"]`).getAttribute('aria-pressed'), { message: naam }).toBe('true');
        }
        // Een tik op een etage: die etage bij Etages en kamers; daarna terug naar Huis.
        await p.locator('#voor [data-voor-etage="bg"]').click();
        await expect.poll(() => p.locator(`${kant} [data-stand="kamers"]`).getAttribute('aria-pressed'), { message: naam }).toBe('true');
        expect(await p.locator('#voor').isHidden(), naam).toBe(true);
        await p.locator(`${kant} [data-stand="vorm"]`).click();
        await p.locator('#voor [data-voor-etage="bg"]').waitFor();
        // Stap 5 (besluit 370): bij Zelf tekenen alleen de eigen vorm, bij Van de kaart de 3D-kaart en de plattegrond, elk met wat het vond.
        // Een andere manier kiezen gaat via Definitief verwijderen en dan Hoe wil je beginnen? (besluit 373).
        await kiesManier(p, kant, 'zelf');
        await expect.poll(() => layoutStore.current?.manier, { message: naam }).toBe('zelf');
        await expect.poll(() => p.locator(`${kant} [data-ht="bron"]`).evaluateAll((l) => l.map((b) => b.getAttribute('data-bron'))), { message: naam }).toEqual(['zelf']);
        // Van de kaart: eerst de melding, dan zoekt hij meteen en gebruikt hij de 3D-kaart.
        await kiesManier(p, kant, 'kaart');
        await expect.poll(() => p.locator(`${kant} [data-ht="bron"]`).evaluateAll((l) => l.map((b) => b.getAttribute('data-bron'))), { message: naam }).toEqual(['bag3d', 'osm']);
        expect(await p.locator(`${kant} [data-ht="kijk"]`).count(), naam).toBe(0);
        expect(await p.locator(`${kant} [data-bron="bag3d"]`).textContent(), naam).toMatch(/3D-kaart van Nederland[\s\S]*Gevonden: huis/);
        // De wand schuift nooit, ook met de keuzes en twee bronnen.
        if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);

        // De 3D-kaart is meteen gekozen: Zonnepanelen legt de panelen op dat dak, en de tekening onthoudt de bron.
        expect(await p.evaluate<string>('window.tekenaar.st.bron'), naam).toBe('bag3d');
        await expect.poll(() => hoofdhuis(), { timeout: 10_000, message: naam }).toMatchObject({ bron: 'kaart', kaart: 'bag3d' });
        await expect.poll(() => layoutStore.current?.plattegrondBron, { timeout: 10_000, message: naam }).toBe('bag3d');
        // Stap terug: weer zonder kaart, ook bij Daken.
        await p.locator(`${kant} [data-stap-terug]`).click();
        await expect.poll(() => hoofdhuis()?.bron ?? 'schatting', { timeout: 10_000, message: naam }).not.toBe('kaart');
        // Stap 1: terug komt de tekening van zonder kaart zoals hij bewaard was; was die leeg, dan staat er geen bron bij.
        await expect.poll(() => layoutStore.current?.plattegrondBron ?? 'zelf', { timeout: 10_000, message: naam }).toBe('zelf');
        await p.waitForFunction(`window.tekenaar && window.tekenaar.st.bron === 'zelf' && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);

        // De rechter buitenmuur een meter naar buiten, met een vinger.
        const stand = () => p.evaluate<string>(`document.querySelector('#tekening [data-l="vlak"] g').getAttribute('transform') + document.querySelector('#tekening').getBoundingClientRect().height`);
        await expect.poll(async () => { const a = await stand(); await p.waitForTimeout(200); return a === (await stand()); }).toBe(true);
        const breedte = () => p.evaluate<number>('(() => { const o = window.tekenaar.omtrek(); return (o.x1 - o.x0) / 10; })()');
        const eerst = await breedte();
        const [a, b] = await p.evaluate<[[number, number], [number, number]]>(`(() => { const el = document.querySelector('#tekening'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [r.left + ox + x * k, r.top + oy - y * k]; const o = window.tekenaar.omtrek(); const y = (o.y0 + o.y1) / 2; return [scherm(o.x1, y), scherm(o.x1 + 10, y)]; })()`);
        const v = await vinger(p);
        await v.log();
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
        for (let j = 1; j <= 14; j++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + ((b[0] - a[0]) * j) / 14, y: a[1] }] });
          await p.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        expect(await breedte(), naam).toBe(eerst + 1);
        await expect.poll(() => p.locator(`${kant} [data-bewaard]`).textContent(), { timeout: 10_000 }).toBe('Bewaard');
        // Zonder kaart is de getekende buitenkant ook het dak voor Zonnepanelen (stap 4): van de bewoner, een meter breder.
        const zijden = () => { const o = hoofdhuis()?.omtrek ?? []; return o.length === 4 ? [Math.hypot(o[1]![0] - o[0]![0], o[1]![1] - o[0]![1]), Math.hypot(o[2]![0] - o[1]![0], o[2]![1] - o[1]![1])].map((x) => Math.round(x * 10) / 10) : []; };
        await expect.poll(() => hoofdhuis()?.bron, { timeout: 10_000, message: naam }).toBe('bewoner');
        expect(zijden()[0], naam).toBe(eerst + 1);
        // Opnieuw laden: de buitenmuur blijft waar je hem neerzette, ook bij Kamers.
        await p.reload();
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        expect(await breedte(), naam).toBe(eerst + 1);
        await p.locator(`${kant} [data-stand="kamers"]`).click();
        expect(await breedte(), naam).toBe(eerst + 1);
        expect(fouten, naam).toEqual([]);
        await context.close();
      }
    } finally {
      if (voor) await layoutStore.save(voor);
      if (conn0) await connStore.save(conn0);
    }
  }, 120_000);

  /*
   * Je huis › Kamers (0.187.0): een raam in de buitenmuur zetten via het blad,
   * het met een nagebootste vinger langs de muur schuiven (alleen pointerdown
   * en pointerup), en na opnieuw laden staat het er nog, op wand en telefoon.
   */
  volgendDeel();

  it('zet bij Je huis een raam in de buitenmuur, schuift het met een vinger en bewaart het (0.187.0)', async () => {
    const voor = layoutStore.current;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg`);
        await klaar();
        if (await p.evaluate('window.tekenaar.isLeeg()')) await p.locator(`${kant} [data-ht="indeling"]`).first().click();
        // De voorgevel kiezen, zoals na het aantikken: de buitenmuur onderaan, in het midden.
        await p.evaluate(`(() => { const t = window.tekenaar; const v = t.vloer(); const o = t.omtrek(); const run = huistekenen.randen(v, huistekenen.isMuur).find((r) => r.as === 'y' && r.op === o.y0 && r.soort === 2); t.kies({ soort: 'muur', run, bij: (run.van + run.tot) / 2 }); })()`);
        const blad = p.locator(`${kant} #blad`);
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Schuifpui');
        await blad.locator('[data-ht="opening-plaats"][data-soort="raam"]').click();
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Breedte');
        await expect.poll(() => p.locator(`${kant} [data-bewaard]`).textContent(), { timeout: 10_000, message: naam }).toBe('Bewaard');
        const raam = () => layoutStore.current?.openingen?.['bg']?.find((o) => o.soort === 'raam');
        expect(raam(), naam).toMatchObject({ soort: 'raam', as: 'v' });
        const van0 = raam()!.van;
        // Met een vinger een meter naar rechts langs de muur.
        await p.evaluate(`document.querySelector('#tekening').scrollIntoView({ block: 'center' })`);
        const [a, b] = await p.evaluate<[[number, number], [number, number]]>(`(() => { const t = window.tekenaar; const o = t.vloer().openingen[0]; const el = document.querySelector('#tekening'); const r = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const sch = (x, y) => [r.left + ox + x * k, r.top + oy - y * k]; const mid = (o.van + o.tot) / 2; return [sch(mid, o.op), sch(mid + 10, o.op)]; })()`);
        const v = await vinger(p);
        await v.log();
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
        for (let j = 1; j <= 12; j++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + ((b[0] - a[0]) * j) / 12, y: a[1] }] });
          await p.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        await expect.poll(() => raam()?.van, { timeout: 10_000, message: naam }).toBeCloseTo(van0 + 1, 1);
        // Opnieuw laden: het raam staat er nog, op zijn nieuwe plek.
        await p.reload();
        await klaar();
        expect(await p.evaluate<number>('window.tekenaar.st.vloeren.bg.openingen.length'), naam).toBe(1);
        expect(fouten, naam).toEqual([]);
        // Weer weg, voor de volgende ronde.
        await p.evaluate(`window.tekenaar.kies({ soort: 'opening', id: window.tekenaar.st.vloeren.bg.openingen[0].id })`);
        await blad.locator('[data-ht="opening-weg"]').click();
        await expect.poll(() => layoutStore.current?.openingen?.['bg']?.length ?? 0, { timeout: 10_000, message: naam }).toBe(0);
        await context.close();
      }
    } finally {
      if (voor) await layoutStore.save(voor);
    }
  }, 120_000);

  /*
   * Je huis › Vorm (0.185.0): een gebouw van de kaart aanwijzen, zoals bij
   * Daken en panelen. De gebouwen eromheen staan grijs; aantikken met een
   * nagebootste vinger, zeggen wat het is, en het hoort bij het huis (ook bij
   * Daken), met een eigen ruimte op de begane grond. Weghalen zet hem terug.
   */
  it('zet bij Je huis › Dak een dakkapel neer, schuift hem met een vinger en bewaart hem bij het huis (stap 4 punt 3)', async () => {
    const conn0 = connStore.current;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kapellen = () => (connStore.current?.daken?.gebouwen ?? []).find((g) => g.soort === 'hoofdhuis')?.dakkapellen ?? null;
    try {
      await zonderBegin();
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
      // De tab Dak: naar de etage onder het dak, met het dak in het blad (eerst bij Vorm).
      await p.locator('#wand [data-stand="dak"]').click();
      await expect.poll(() => p.evaluate<string>('window.tekenaar.st.stand')).toBe('dak');
      expect(await p.evaluate<string>('window.tekenaar.st.etage')).toBe(await p.evaluate<string>('window.tekenaar.dakEtage()'));
      expect(await p.evaluate<boolean>('!!window.tekenaar.dakMaat()')).toBe(true);
      const blad = p.locator('#wand #blad');
      await blad.locator('h3', { hasText: 'Het dak' }).waitFor();
      expect(await p.locator('#wand #blad [data-ht="gebouw-dak"]').count()).toBeGreaterThan(0);
      // Erbij: de kant met een doorsnede, dan Neerzetten; hij staat in de tekening en bij het huis.
      await blad.locator('[data-ht="kapel-erbij"]').click();
      await blad.locator('h3', { hasText: 'Dakkapel erbij' }).waitFor();
      expect(await blad.locator('.ht-kant svg').count()).toBe(2);
      await blad.locator('[data-ht="kapel-zet"]').click();
      await blad.locator('h3', { hasText: 'Dakkapel' }).waitFor();
      await expect.poll(kapellen, { timeout: 5_000 }).toHaveLength(1);
      const was = kapellen()![0]!;
      // Breder met de plus.
      await blad.locator('[data-ht="kapel-anders"][data-wat="breed"][data-d="0.1"]').click();
      await expect.poll(() => { const k = kapellen()?.[0]; return k ? Math.round((k.tot - k.van) * 10) : 0; }, { timeout: 5_000 }).toBe(Math.round((was.tot - was.van) * 10) + 1);
      // Met een vinger een meter opzij schuiven langs het dak.
      const naar = await p.evaluate<number[]>(`(() => { const t = window.tekenaar; const m = t.dakMaat(); const k = t.st.kapellen[0]; const a = m.a0 + (k.van + k.tot) / 2; const c = k.kant === 1 ? m.c0 + m.lc - 0.3 - k.diep / 2 : m.c0 + 0.3 + k.diep / 2; const [u, v] = m.langs ? [c, a] : [a, c]; const el = document.querySelector('#wand #tekening'); const r = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, s] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const M = window.huistekenen.MARGE; const C = window.huistekenen.CEL; const px = (uu, vv) => [r.left + ox + (M + uu / C) * s, r.top + oy - (M + vv / C) * s]; const [x0, y0] = px(u, v); const [x1, y1] = m.langs ? px(u, v - 1) : px(u - 1, v); return [x0, y0, x1, y1]; })()`);
      const vanVoor = (await p.evaluate<number>('window.tekenaar.st.kapellen[0].van'));
      const cdp = await context.newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: naar[0]!, y: naar[1]! }] });
      for (let j = 1; j <= 10; j++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: naar[0]! + ((naar[2]! - naar[0]!) * j) / 10, y: naar[1]! + ((naar[3]! - naar[1]!) * j) / 10 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => kapellen()?.[0]?.van ?? -1, { timeout: 5_000 }).toBeCloseTo(Math.max(0, vanVoor - 1), 0);
      // Weghalen: weer geen dakkapel (leeg is ook een keus).
      await blad.locator('[data-ht="kapel-weg"]').click();
      await expect.poll(kapellen, { timeout: 5_000 }).toEqual([]);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      if (conn0) await connStore.save(conn0);
    }
  }, 60_000);

  it('wijst bij Je huis › Vorm een gebouw van de kaart aan en haalt het weer weg (0.185.0)', async () => {
    const voor = layoutStore.current;
    const conn0 = connStore.current;
    const extra = () => (connStore.current?.daken?.gebouwen ?? []).filter((g) => g.soort === 'tuinhuis').length;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const nu = layoutStore.current;
        if (nu?.plattegrond) {
          const { plattegrond: _weg, plattegrondBron: _bron, ...zonder } = nu;
          await layoutStore.save(zonder);
        }
        if (connStore.current) await connStore.save({ ...connStore.current, daken: null });
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
        await klaar();
        // De 3D-kaart: daar staan de gebouwen eromheen grijs. Nog niets: eerst Van de kaart (besluit 373).
        if ((await p.evaluate<string>('window.tekenaar.huis.manier')) !== 'kaart') await kiesManier(p, kant, 'kaart');
        await bag3dKiezen(p, kant);
        await expect.poll(() => connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis')?.kaart, { timeout: 10_000, message: naam }).toBe('bag3d');
        await expect.poll(() => layoutStore.current?.plattegrondBron, { timeout: 10_000, message: naam }).toBe('bag3d');
        // Stap 1: was de 3D-kaart al bewaard, dan laadt de pagina zichzelf opnieuw; dan wacht de test daarop.
        await p.reload().catch(() => p.waitForLoadState('load'));
        await klaar();
        const grijs = p.locator(`${kant} #tekening .ht-omgeving`);
        await expect.poll(() => grijs.count(), { message: naam }).toBeGreaterThan(0);
        const voorAantal = await grijs.count();
        // Het kleinste grijze gebouw aantikken met een vinger (de tekening eerst in beeld, op de telefoon).
        await p.evaluate(`document.querySelector('#tekening').scrollIntoView({ block: 'center' })`);
        const midden = await grijs.evaluateAll((l) => {
          const r = l.map((e) => e.getBoundingClientRect()).sort((a, b) => a.width * a.height - b.width * b.height)[0]!;
          return [r.left + r.width / 2, r.top + r.height / 2];
        });
        const v = await vinger(p);
        await v.log();
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: midden[0]!, y: midden[1]! }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        const blad = p.locator(`${kant} #blad`);
        // Besluit 374: bij Vorm geen naam meer, alleen of het bij het huis hoort of los op het erf staat.
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Gebouw van de kaart');
        expect(await blad.locator('[data-ht="gebouw-erbij"], [data-ht-vormnaam]').count(), naam).toBe(0);
        await Promise.all([p.waitForEvent('load'), blad.locator('[data-ht="deel-erbij"][data-los="1"]').click()]);
        await klaar();
        expect(extra(), naam).toBe(1);
        expect(await grijs.count(), naam).toBe(voorAantal - 1);
        expect(connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'tuinhuis')?.hoort, naam).not.toBe('binnen');
        expect((layoutStore.current?.plattegrond?.['bg'] ?? []).some((r) => r.naam === 'Schuur'), naam).toBe(false);
        // Besluit 373: geen soort-knoppen, geen Bestaat niet meer en geen min en plus; de maat trek je met de stippen.
        const tuinhuisId = connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'tuinhuis')?.id;
        await p.evaluate(`window.tekenaar.kies({ soort: 'blok', id: ${JSON.stringify(tuinhuisId)} })`);
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Weghalen');
        expect(await blad.locator('[data-ht="gebouw-soort"], [data-ht="bestaat-niet"], [data-ht="blok-stap"], .kv-stap').count(), naam).toBe(0);
        await p.evaluate('window.tekenaar.kies(null)');
        // Los op het erf: de tekening zegt dat het bij Buiten hoort; daar noem je het (besluit 374).
        expect(await p.locator(`${kant} #tekening .ht-op-erf`).count(), naam).toBeGreaterThan(0);
        if (kant === '#wand') {
          // Vanuit Inrichten (Klaar rechtsboven) past de kop ook, met de manier als icoon (stap 5).
          const p2 = await context.newPage();
          await p2.goto(`${baseUrl}/jehuis.html?van=inrichten#bg/vorm`);
          await p2.waitForFunction(`window.tekenaar && document.querySelector('#wand [data-manier-open] svg')`);
          expect(await p2.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
          await p2.close();
        }
        if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
        // Weer weg: het gebouw aantikken, Weghalen; daarna staat het weer grijs. Er liggen panelen op (besluit 373):
        // eerst de vraag waar ze dan liggen, hier op het huis.
        const d0 = connStore.current!.daken!;
        await connStore.save({ ...connStore.current!, daken: { ...d0, vlakken: [...d0.vlakken, { letter: 'Z', plek: 'tuinhuis', opstelling: 'schuin', azimuthDeg: 180, tiltDeg: 30, aantal: 4, wpPerPaneel: 400, meter: null, bron: 'bewoner', gebouw: tuinhuisId! }] } });
        await p.reload().catch(() => p.waitForLoadState('load'));
        await klaar();
        await p.evaluate(`window.tekenaar.kies({ soort: 'blok', id: window.tekenaar.huis.bronnen[window.tekenaar.st.bron].blokken.find((x) => x.soort === 'tuinhuis').id })`);
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Weghalen');
        await blad.locator('[data-ht="gebouw-weg-vraag"]').click();
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Er liggen 4 panelen op');
        await Promise.all([p.waitForEvent('load'), blad.locator('[data-ht="gebouw-weg"][data-panelen="hoofd"]').click()]);
        await klaar();
        const hoofdId = connStore.current?.daken?.gebouwen?.find((g) => g.soort === 'hoofdhuis')?.id;
        expect(connStore.current?.daken?.vlakken.find((v) => v.letter === 'Z'), naam).toMatchObject({ plek: 'hoofddak', gebouw: hoofdId });
        await connStore.save({ ...connStore.current!, daken: { ...connStore.current!.daken!, vlakken: d0.vlakken } });
        expect(extra(), naam).toBe(0);
        expect(await grijs.count(), naam).toBe(voorAantal);
        // Besluit 374: een vak tekenen naast het huis wordt een deel van het huis, zonder naam; daarna verslepen.
        await p.evaluate(`document.querySelector('#tekening').scrollIntoView({ block: 'center' })`);
        const SCHERM = `const el = document.querySelector('${kant} #tekening'); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
        // Een vrije plek van 2,5 bij 2,5 m, een halve meter van het huis: rechts, links, achter of voor.
        const plek = await p.evaluate<{ a: [number, number]; b: [number, number]; vak: number[] } | null>(`(() => { ${SCHERM}
          const t = window.tekenaar; const bl = t.huis.bronnen[t.st.bron].blokken; const h = bl.find((x) => x.soort === 'hoofdhuis');
          const vrij = (u, v) => bl.every((q) => u + 2.5 <= q.u || u >= q.u + q.b || v + 2.5 <= q.v || v >= q.v + q.d) && (t.huis.bronnen[t.st.bron].omgeving ?? []).every((o) => o.punten.every((pp) => pp[0] < u || pp[0] > u + 2.5 || pp[1] < v || pp[1] > v + 2.5));
          for (const [u, v] of [[h.u + h.b + 0.5, h.v + 0.5], [h.u - 3, h.v + 0.5], [h.u + 0.5, h.v + h.d + 0.5], [h.u + 0.5, h.v - 3]]) {
            if (!vrij(u, v)) continue;
            const c = (m) => 30 + m * 10;
            return { a: scherm(c(u) + 0.5, c(v) + 0.5), b: scherm(c(u + 2.5) + 0.3, c(v + 2.5) + 0.3), vak: [u, v] };
          }
          return null; })()`);
        expect(plek, naam).not.toBeNull();
        const sleep = async (a: [number, number], b: [number, number]) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
          for (let j = 1; j <= 12; j++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + ((b[0] - a[0]) * j) / 12, y: a[1] + ((b[1] - a[1]) * j) / 12 }] });
            await p.waitForTimeout(16);
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        await sleep(plek!.a, plek!.b);
        await expect.poll(() => blad.textContent(), { message: naam }).toContain('Nieuw deel');
        // Op ruitjes van 10 cm; met een vinger op de telefoon kan het een ruitje schelen.
        const nv = await p.evaluate<{ b: number; d: number }>('window.tekenaar.nieuwVorm()');
        expect(Math.abs(nv.b - 2.5) <= 0.15 && Math.abs(nv.d - 2.5) <= 0.15, `${naam}: ${JSON.stringify(nv)}`).toBe(true);
        const idsVoor = (connStore.current?.daken?.gebouwen ?? []).map((g) => g.id);
        await Promise.all([p.waitForEvent('load'), blad.locator('[data-ht="deel-erbij"][data-los="0"]').click()]);
        await klaar();
        const carport = connStore.current?.daken?.gebouwen?.find((g) => !idsVoor.includes(g.id));
        expect(carport, naam).toMatchObject({ soort: 'uitbouw', bron: 'bewoner' });
        // Geen naam bij Vorm: wat erin zit, noem je bij Etages en kamers.
        expect((layoutStore.current?.plattegrond?.['bg'] ?? []).some((r) => r.naam === 'Carport'), naam).toBe(false);
        const uVan = () => p.evaluate<number>(`window.tekenaar.huis.bronnen[window.tekenaar.st.bron].blokken.find((x) => x.id === ${JSON.stringify(carport!.id)}).u`);
        if (kant === '#wand') {
          // Verslepen: het deel aantikken en er een meter in naar rechts slepen.
          const u0 = await uVan();
          await p.evaluate(`window.tekenaar.kies({ soort: 'blok', id: ${JSON.stringify(carport!.id)} })`);
          await expect.poll(() => blad.textContent(), { message: naam }).toContain('Uitbouw');
          const [a, b] = await p.evaluate<[[number, number], [number, number]]>(`(() => { ${SCHERM} const t = window.tekenaar; const q = t.huis.bronnen[t.st.bron].blokken.find((x) => x.id === ${JSON.stringify(carport!.id)}); const x = 30 + (q.u + q.b / 2) * 10; const y = 30 + (q.v + q.d / 2) * 10; return [scherm(x, y), scherm(x + 10, y)]; })()`);
          await Promise.all([p.waitForEvent('load'), sleep(a, b)]);
          await klaar();
          expect(await uVan(), naam).toBeCloseTo(u0 + 1, 0);
        }
        // Weer weg, voor wat hierna komt.
        await p.evaluate(`window.tekenaar.kies({ soort: 'blok', id: ${JSON.stringify(carport!.id)} })`);
        await Promise.all([p.waitForEvent('load'), blad.locator('[data-ht="gebouw-weg"]').click()]);
        await klaar();
        expect(fouten, naam).toEqual([]);
        await context.close();
      }
    } finally {
      if (voor) await layoutStore.save(voor);
      if (conn0) await connStore.save(conn0);
    }
  }, 120_000);

  /*
   * Wat voor huis (besluit 362): koos de bewoner eerder iets anders dan de 3D-kaart aan de dakhoogtes ziet, dan vraagt
   * Je huis het één keer opnieuw, ook na Nee. Het blad tekent de rij van voren. Zonder dakhoogtes wijst de bewoner zijn
   * garage aan.
   */
  it('vraagt bij Je huis één keer opnieuw wat voor huis het is, en laat de garage aanwijzen (besluit 362)', async () => {
    const deel = (eigen: boolean, hoofd: boolean, breed: number, nok: number, extra = {}) => ({ eigen, hoofd, breed, goot: hoofd ? 5 : 2.8, nok, ...extra });
    const metHoogtes = { soort: 'hoek', buren: ['links'], laag: ['rechts'], met: 'hoogtes', aanzicht: [deel(false, true, 6, 6.9, { muur: true }), deel(true, true, 6, 7), deel(true, false, 3, 3.3), deel(false, false, 3, 3.1), deel(false, true, 6, 6.9)] };
    const omtrek = { soort: 'rij', buren: ['links', 'rechts'], met: 'omtrek', garage: { links: 'tweekap', rechts: 'hoek' } };
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      // Besluit 365: 'oud' koos eerder zonder bekende voorkant en krijgt de vraag nog één keer; 'onbekend' nog niet, eerst de straat.
      for (const geval of ['ja', 'nee', 'garage', 'oud', 'onbekend'] as const) {
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const staat: Record<string, unknown> =
          geval === 'garage' ? { woning: 'rij', buren: ['links', 'rechts'], woningGezien: false } : { woning: 'vrijstaand', buren: [], woningGezien: geval === 'oud' || geval === 'onbekend' };
        const bewaard: Record<string, unknown>[] = [];
        await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
          if (route.request().method() !== 'GET') return route.abort();
          const echt = await route.fetch();
          return route.fulfill({ response: echt, json: { ...((await echt.json()) as object), ...staat, woningKaart: geval === 'garage' ? omtrek : metHoogtes, ...(geval === 'onbekend' ? { voorkantBekend: false } : {}) } });
        });
        await context.route(`${baseUrl}/api/indeling**`, async (route) => {
          if (route.request().method() === 'GET') {
            // Wat de bewoner koos, staat ook in de indeling die de pagina aanpast en terugstuurt.
            const echt = await route.fetch();
            const j = (await echt.json()) as Record<string, unknown>;
            for (const k of ['indeling', 'voorstel']) if (j[k]) j[k] = { ...(j[k] as object), ...staat };
            return route.fulfill({ response: echt, json: j });
          }
          const body = route.request().postDataJSON() as Record<string, unknown>;
          bewaard.push(body);
          for (const k of ['woning', 'buren', 'woningGezien', 'woningGezienStraat']) staat[k] = body[k];
          return route.fulfill({ json: { ok: true, bewaard: true } });
        });
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const wie = `${naam} ${geval}`;
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
        const vraag = p.locator(`${kant} #vraag`);
        if (geval === 'onbekend') {
          // Zolang de voorkant onbekend is, komt eerst de straat; de muren pas daarna.
          expect(await vraag.textContent(), wie).not.toContain('volgens de 3D-kaart');
          expect(bewaard, wie).toEqual([]);
        } else if (geval === 'garage') {
          // Zonder dakhoogtes nooit opnieuw vragen: de omtrek weet niet wat een garage is.
          expect(await vraag.textContent(), wie).not.toContain('volgens de 3D-kaart');
          await p.evaluate('window.tekenaar.st.wnOpen = true; window.tekenaar.ververs()');
          expect(await p.locator(`${kant} .wn-aanzicht`).count(), wie).toBe(0);
          await p.locator(`${kant} [data-garage="rechts"]`).click();
          await expect.poll(() => bewaard.length, { message: wie }).toBe(1);
          expect(bewaard[0], wie).toMatchObject({ woning: 'hoek', buren: ['links'], woningGezien: true });
          // Nu is het geen tussenwoning meer, en is de vraag weg.
          await expect.poll(() => p.locator(`${kant} [data-garage]`).count(), { message: wie }).toBe(0);
        } else {
          expect(await vraag.textContent(), wie).toContain('Een hoekhuis volgens de 3D-kaart');
          expect(await vraag.textContent(), wie).toContain('Je koos eerder vrijstaand. De muur links staat tegen het huis ernaast, rechts alleen een laag deel. Klopt dit?');
          await vraag.locator(`[data-vraag-doe="woning-${geval === 'ja' ? 'ja' : 'nee'}"]`).click();
          await expect.poll(() => bewaard.length, { message: wie }).toBe(1);
          // Met een bekende voorkant gekozen: daarna vraagt Je huis het niet meer (besluit 365).
          expect(bewaard[0], wie).toMatchObject({ woningGezienStraat: true });
          if (geval === 'ja') {
            expect(bewaard[0], wie).toMatchObject({ woning: 'hoek', buren: ['links'], woningGezien: true });
            await p.evaluate('window.tekenaar.st.wnOpen = true; window.tekenaar.ververs()');
          } else {
            // Nee houdt wat de bewoner koos, en opent het blad.
            expect(bewaard[0], wie).toMatchObject({ woningGezien: true });
            expect(bewaard[0]!['woning'] ?? 'vrijstaand', wie).toBe('vrijstaand');
          }
          await expect.poll(() => vraag.textContent(), { message: wie }).not.toContain('volgens de 3D-kaart');
          // De rij van voren: vijf delen met hun hoogte, één gestreepte muur, en de haak om je huis met de garage.
          const rij = p.locator(`${kant} .wn-aanzicht svg`);
          await rij.waitFor();
          expect(await rij.textContent(), wie).toMatch(/6,9 m.*7 m.*3,3 m.*3,1 m.*6,9 m.*één gebouw op de kaart/s);
          expect(await rij.locator('rect[fill="url(#wn-muur)"]').count(), wie).toBe(1);
          if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), wie).toBe(true);
          expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), wie).toBe(true);
          // Na opnieuw laden vraagt hij het niet nog eens.
          await p.reload();
          await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
          expect(await vraag.textContent(), wie).not.toContain('volgens de 3D-kaart');
        }
        expect(fouten, wie).toEqual([]);
        await context.close();
      }
    }
  }, 90_000);

  /*
   * De kamers en Home Assistant (besluit 362): bovenaan de vraag over een kamer die daar weg is, een nieuwe kamer
   * oranje in de lijst, en Kamers beheren met wat er nog is en wat verborgen is. Elke actie gaat los naar de dienst.
   */
  it('laat bij Je huis kamers toevoegen, verbergen, weghalen en verplaatsen, en vraagt wat er met een verdwenen kamer moet (besluit 362)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const bewaard: unknown[] = [];
      let weg = [{ id: 'tuin', naam: 'Tuin', etage: 'buiten', apparaten: 2, verwarming: false }, { id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', apparaten: 5, verwarming: true }];
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
        const echt = await route.fetch();
        const j = (await echt.json()) as { kamers: { id: string }[] };
        const kamers = j.kamers.map((k) => (k.id === 'hal' ? { ...k, soort: null, nieuw: true } : k));
        // Niets getekend, behalve de woonkamer: dan staat de hal zonder plek in de lijst.
        const tekening = { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 5, 9]] }, { vakken: [[5, 0, 5, 9]] }] };
        return route.fulfill({
          response: echt,
          json: { ...j, kamers, tekening, kamersHa: { weg, ook: [{ id: 'serre', naam: 'Serre' }, { id: 'hok', naam: 'Hok' }], verborgen: [{ id: 'sfeer', naam: 'Sfeer', soort: null, apparaten: 3 }], verwarming: ['woonkamer'] } },
        });
      });
      await context.route(`${baseUrl}/api/indeling**`, async (route) => {
        if (route.request().method() === 'GET') return route.continue();
        const body = route.request().postDataJSON() as { actie?: string };
        bewaard.push(body);
        if (body.actie === 'houden' || body.actie === 'weghalen') weg = weg.slice(1);
        return route.fulfill({ json: {} });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const open = async () => {
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg`);
        await p.reload();
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      };
      const blad = p.locator(`${kant} #blad`);
      const vraag = p.locator(`${kant} #vraag`);
      const past = async () => {
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
        expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);
      };
      /** Na een actie laadt de pagina opnieuw; daarna staat de actie in de lijst. */
      const actie = async (klik: () => Promise<unknown>, verwacht: object) => {
        const n = bewaard.length;
        await Promise.all([p.waitForEvent('load'), klik()]);
        expect(bewaard.slice(n), naam).toEqual([verwacht]);
        await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      };

      // Eerst de vraag over de tuin; daarna die over de woonkamer, en die kun je alleen houden.
      await open();
      expect(await vraag.textContent(), naam).toContain('Tuin staat niet meer in Home Assistant');
      expect(await vraag.textContent(), naam).toContain('Er staan nog 2 apparaten in. Haal je de kamer weg, dan gaan ze naar Zonder kamer.');
      await actie(() => vraag.locator('[data-vraag-doe="ha-weghalen"]').click(), { actie: 'weghalen', kamer: 'tuin' });
      expect(await vraag.textContent(), naam).toContain('De kamer hoort bij de verwarming. Daarom kun je hem alleen houden.');
      expect(await vraag.locator('[data-vraag-doe="ha-weghalen"]').count(), naam).toBe(0);
      await actie(() => vraag.locator('[data-vraag-doe="ha-houden"]').click(), { actie: 'houden', kamer: 'woonkamer' });
      expect(await vraag.textContent(), naam).not.toContain('Home Assistant');

      // De nieuwe kamer staat in de lijst, met een icoon, en opent zijn blad. Er is nog een vak nodig.
      const hal = blad.locator('[data-ht="kamer"][data-kamer="hal"]');
      expect(await hal.textContent(), naam).toContain('nieuw, nog geen plek');
      expect(await hal.locator('.ik svg').count(), naam).toBe(1);
      await hal.click();
      expect(await blad.textContent(), naam).toContain('Tik nu het vak aan, of trek er een');
      await past();
      await actie(() => blad.locator('[data-ht-ix="kamer-etage"]').selectOption('buiten'), { actie: 'etage', kamer: 'hal', etage: 'buiten' });

      // Weghalen vraagt eerst of je het zeker weet; Annuleren doet niets.
      await blad.locator('[data-blad="kamers"]').click();
      expect(await blad.textContent(), naam).toContain('Ook in Home Assistant');
      await past();
      await blad.locator('[data-blad="kamer:hal"]').click();
      await past();
      await blad.locator('[data-ht="kamer-zeker"]').click();
      expect(await blad.textContent(), naam).toContain('weghalen? De apparaten gaan naar Zonder kamer.');
      await blad.locator('[data-ht="kamer-zeker"]').click();
      await blad.locator('[data-ht="kamer-zeker"]').click();
      await actie(() => blad.locator('[data-actie="kamer-weghalen"]').click(), { actie: 'weghalen', kamer: 'hal' });
      await open();
      await blad.locator('[data-blad="kamers"]').click();
      await blad.locator('[data-blad="kamer:hal"]').click();
      await actie(() => blad.locator('[data-actie="kamer-verbergen"]').click(), { actie: 'verbergen', kamer: 'hal' });

      // Een gebied erbij, en een verborgen kamer terug.
      await blad.locator('[data-blad="kamers"]').click();
      await actie(() => blad.locator('[data-actie="kamer-toevoegen"][data-waarde="serre"]').click(), { actie: 'toevoegen', gebied: 'serre' });
      await blad.locator('[data-blad="kamers"]').click();
      await actie(() => blad.locator('[data-actie="kamer-terughalen"]').click(), { actie: 'terughalen', kamer: 'sfeer' });

      // Een kamer met verwarming: geen Verbergen of Weghalen, en niet naar buiten. Ook vanuit zijn vak.
      await p.evaluate(`window.tekenaar.kies({ soort: 'ruimte', id: window.tekenaar.kamerPlek().woonkamer.id })`);
      await blad.locator('[data-blad="kamer:woonkamer"]').click();
      expect(await blad.textContent(), naam).toContain('Deze kamer hoort bij de verwarming.');
      expect(await blad.locator('[data-actie="kamer-verbergen"], [data-ht="kamer-zeker"]').count(), naam).toBe(0);
      expect(await blad.locator('[data-ht-ix="kamer-etage"] option').evaluateAll((l) => l.map((o) => o.getAttribute('value'))), naam).not.toContain('buiten');
      await past();
      expect(fouten, naam).toEqual([]);
      await context.close();
    }
  }, 90_000);

  /*
   * Een verborgen kamer (besluit 362) staat niet in het huis, maar zijn lampen wel bij Apparaten › Licht.
   */
  it('toont de lampen van een verborgen kamer bij Apparaten, met de weg om hem terug te halen (besluit 362)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.route((url) => url.pathname.endsWith('/api/huis'), async (route) => {
      const echt = await route.fetch();
      const j = (await echt.json()) as { etages: { ruimtes: { id: string; apparaten: { id: string; soort: string; naam: string }[] }[] }[] };
      const lamp = j.etages.flatMap((e) => e.ruimtes).flatMap((r) => r.apparaten).find((a) => a.soort === 'licht')!;
      return route.fulfill({ response: echt, json: { ...j, verborgenKamers: [{ id: 'sfeer', naam: 'Sfeerhoek', apparaten: [{ ...lamp, id: 'light.sfeerhoek', naam: 'Sfeerlamp' }] }] } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/apparaten.html#licht`);
    await p.locator('#tel .kamervak', { hasText: 'Sfeerhoek' }).locator('[data-vrij="lamp:light.sfeerhoek"]').click();
    const link = p.getByRole('link', { name: 'De kamer terughalen' });
    expect(await link.getAttribute('href')).toBe('jehuis.html#bg');
    expect(fouten).toEqual([]);
    await context.close();
  });

  /*
   * Een overkapping (besluit 362): een dak op palen boven zijn vak. De plattegrond toont het dak en de palen, 3D toont
   * het dak met de lampen eronder. Tegen het huis staan er geen palen aan de kant van de muur.
   */
  it('tekent bij Buiten een overkapping als dak op palen, en in 3D met de lampen eronder (besluit 362)', async () => {
    const was = layoutStore.current;
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const kap = () => layoutStore.current?.kamers.find((k) => k.id === 'veranda')?.buiten?.kap;
      const blad = p.locator(`${kant} #blad`);
      const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
      try {
        // Een veranda achter het huis, met een lamp uit de woonkamer eronder.
        const basis = proposeLayout(exampleSite, houseRegisters, houseStates);
        const lamp = 'light.plafond_woonkamer';
        const lampId = houseRegisters.entities.find((e) => e.entity_id.startsWith('light.'))?.entity_id ?? lamp;
        await layoutStore.save({
          ...basis,
          kamers: [...basis.kamers, { id: 'veranda', naam: 'Veranda', etage: 'buiten', zones: [], regelzone: null, haGebied: null }],
          apparaten: { [lampId]: { kamer: 'veranda', zone: null } },
        });
        await p.goto(`${baseUrl}/jehuis.html#buiten`);
        await klaar();
        // Een vak van 5 bij 3 m tegen de achtergevel: in ruitjes, vanaf het hoofdhuis.
        await p.evaluate(`(() => {
          const t = window.tekenaar;
          const K = window.huistekenen;
          const h = t.huis.etages.find((e) => e.buiten).blokken.find((b) => b.soort === 'hoofdhuis');
          const c = (m) => K.MARGE + Math.round(m / K.CEL);
          t.vak({ x0: c(h.u + 0.5), y0: c(h.v + h.d), x1: c(h.u + 5.5), y1: c(h.v + h.d + 3) });
          t.noem(t.st.kies.id, { kamer: 'veranda' });
        })()`);
        const tekening = p.locator(`${kant} #tekening`);
        await tekening.locator('.ht-kap[data-kap="veranda"]').waitFor({ state: 'attached' });
        // Tegen het huis: palen aan de andere drie kanten (5 m breed, dus een in het midden), geen aan de muur.
        expect(await tekening.locator('.ht-paal').count(), naam).toBe(3);
        expect(await blad.locator('[data-actie="kap"][data-waarde="veranda|vorm|veranda"]').getAttribute('aria-pressed'), naam).toBe('true');
        expect(await blad.textContent(), naam).toContain('1 lamp');
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
        expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);

        // Los in de tuin: rondom palen. Daarna een pergola, plat en hoger.
        await blad.locator('[data-waarde="veranda|los|1"]').click();
        await expect.poll(() => kap()?.los, { message: naam, timeout: 8_000 }).toBe(true);
        await expect.poll(() => tekening.locator('.ht-paal').count(), { message: naam, timeout: 5_000 }).toBe(6);
        await blad.locator('[data-waarde="veranda|vorm|pergola"]').click();
        await expect.poll(() => kap()?.vorm, { message: naam, timeout: 8_000 }).toBe('pergola');
        await blad.locator('[data-waarde="veranda|dak|plat"]').click();
        await expect.poll(() => kap()?.dak, { message: naam, timeout: 8_000 }).toBe('plat');
        await blad.locator('[data-waarde="veranda|hoogteM|0.1"]').click();
        await expect.poll(() => kap()?.hoogteM, { message: naam, timeout: 8_000 }).toBe(2.7);
        await blad.locator('[data-waarde="veranda|los|0"]').click();
        await expect.poll(() => kap()?.los, { message: naam, timeout: 8_000 }).toBeUndefined();
        await tekening.locator('.ht-kap[data-kap="pergola"]').waitFor({ state: 'attached' });

        // Is het toch iets anders, dan staat de gewone lijst er.
        await blad.locator('[data-ht="anders"]').click();
        expect(await blad.textContent(), naam).toContain('Wat is dit?');

        // In 3D uit elke hoek een dak met een lamp eronder; het vak is bewaard.
        await expect.poll(() => layoutStore.current?.plattegrond?.['buiten']?.some((r) => r.kamer === 'veranda'), { message: naam, timeout: 8_000 }).toBe(true);
        const beelden = await p.evaluate<{ kap: number; lamp: number; nan: boolean; naam: boolean }[]>(`(async () => {
          const t = window.tekenaar;
          const h = await (await fetch('api/huis')).json();
          return [0, 45, 90, 135, 180, 225, 270, 315].map((hoek) => {
            const o = window.huisOpties.opties(t, {}, h);
            window.huisOpties.tuinKorter(o, o.huisDoos);
            const svg = window.huisMaat.teken(t, 700, 560, { ...o, hoek }).svg;
            return { kap: svg.split('data-kap="pergola"').length - 1, lamp: svg.split('hm-kaplamp').length - 1, nan: svg.includes('NaN'), naam: svg.includes('Veranda') };
          });
        })()`);
        expect(beelden.map((b) => [b.kap, b.lamp, b.nan]), naam).toEqual(Array.from({ length: 8 }, () => [1, 1, false]));
        expect(beelden.some((b) => b.naam), naam).toBe(true);
        expect(fouten, naam).toEqual([]);
      } finally {
        await context.close();
        if (was) await layoutStore.save(was);
      }
    }
  }, 90_000);

  /*
   * Een overkapping die Home Assistant niet kent (besluit 362): een vak buiten wordt een nieuwe overkapping. In het
   * kamerblad kies je wat voor plek het is.
   */
  it('maakt van een vak buiten een nieuwe overkapping, en laat de soort plek kiezen (besluit 362)', async () => {
    const was = layoutStore.current;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await layoutStore.save(proposeLayout(exampleSite, houseRegisters, houseStates));
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
      await p.evaluate(`(() => {
        const t = window.tekenaar;
        const K = window.huistekenen;
        const h = t.huis.etages.find((e) => e.buiten).blokken.find((b) => b.soort === 'hoofdhuis');
        const c = (m) => K.MARGE + Math.round(m / K.CEL);
        t.vak({ x0: c(h.u), y0: c(h.v + h.d + 4), x1: c(h.u + 4), y1: c(h.v + h.d + 7) });
      })()`);
      const blad = p.locator('#wand #blad');
      await blad.locator('[data-actie="vak-buiten"][data-waarde="overkapping"]').click();
      const nieuw = () => layoutStore.current?.kamers.find((k) => k.buiten?.soort === 'overkapping');
      await expect.poll(() => nieuw()?.naam, { timeout: 8_000 }).toBe('Overkapping');
      await p.locator('#wand .ht-kap[data-kap="overkapping"]').waitFor({ state: 'attached' });
      // Los van het huis, terwijl Tegen het huis gekozen is: het blad zegt wat je moet doen.
      await blad.getByText('Het vak raakt het huis niet. Trek het tot aan de muur.').waitFor();

      // Een andere soort plek: dan is het dak weg.
      const id = nieuw()!.id;
      await blad.locator(`[data-blad="kamer:${id}"]`).click();
      const soort = blad.locator('[data-ht-ix="buiten-soort"]');
      expect(await soort.inputValue()).toBe('overkapping');
      await soort.selectOption('terras');
      await expect.poll(() => layoutStore.current?.kamers.find((k) => k.id === id)?.buiten?.soort, { timeout: 8_000 }).toBe('terras');
      await expect.poll(() => p.locator('#wand .ht-kap').count(), { timeout: 5_000 }).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      if (was) await layoutStore.save(was);
    }
  }, 60_000);

  it('legt een garage en een schuur op het erf als vast vak met hun naam, en laat ze binnen of buiten horen', async () => {
    const was = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let hoort: string | null = null;
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        gestuurd.push(body);
        const g = body['gebouw'] as Record<string, unknown> | undefined;
        if (g?.['hoort'] === 'garage') hoort = g['bij'] as string;
        return route.fulfill({ json: { bewaard: true } });
      }
      const echt = await route.fetch();
      const j = (await echt.json()) as { bron: string; vorm: { blokken: Record<string, unknown>[] }; bronnen: Record<string, { blokken?: Record<string, unknown>[] }>; tekening?: Record<string, unknown[]> };
      // Een garage rechts naast het huis en een schuurtje achter in de tuin; Buiten is nog niet getekend.
      const hoofd = j.vorm.blokken.find((b) => b['soort'] === 'hoofdhuis')!;
      const [u, v, b, d] = [hoofd['u'], hoofd['v'], hoofd['b'], hoofd['d']] as number[];
      const garage = { id: 'garage', soort: 'garage', u: u! + b! + 1, v: v!, b: 3, d: 6, dak: 'plat', nokLangs: 'y', nok: 2.8, goot0: 2.8, goot1: 2.8, ...(hoort ? { hoort } : {}) };
      const schuur = { id: 'schuur-1', soort: 'tuinhuis', u: u!, v: v! + d! + 6, b: 3, d: 3, dak: 'zadel', nokLangs: 'x', nok: 3.5, goot0: 2.2, goot1: 2.2 };
      const blokken = [...j.vorm.blokken, garage, schuur];
      const bronnen = Object.fromEntries(Object.entries(j.bronnen ?? {}).map(([id, x]) => [id, id === j.bron && x.blokken ? { ...x, blokken: [...x.blokken, garage, schuur] } : x]));
      return route.fulfill({ response: echt, json: { ...j, begin: false, vorm: { ...j.vorm, blokken }, bronnen, tekening: { ...(j.tekening ?? {}), buiten: [] } } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await layoutStore.save(proposeLayout(exampleSite, houseRegisters, houseStates));
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('#wand #tekening [data-l="vlak"] g')`, null, { timeout: 15_000 });
      // Buiten: het huis, de garage en de schuur zijn elk een vast vak, precies het gebouw, met de naam van het gebouw.
      expect(await p.evaluate('window.tekenaar.huis.vast')).toEqual(['@huis', '@gebouw:garage', '@gebouw:schuur-1']);
      const vak = (kamer: string) => p.evaluate<{ cellen: number; naam: string | null }>(`(() => { const t = window.tekenaar; const v = t.vloer(); const e = Object.entries(v.ruimtes).find(([, r]) => r.kamer === '${kamer}'); return { cellen: e ? v.cel.filter((c) => c === Number(e[0])).length : 0, naam: t.huis.kamers.find((k) => k.id === '${kamer}')?.naam ?? null }; })()`);
      expect(await vak('@gebouw:garage')).toEqual({ cellen: 30 * 60, naam: 'Garage' });
      expect(await vak('@gebouw:schuur-1')).toEqual({ cellen: 30 * 30, naam: 'Schuur' });
      expect(await p.evaluate('window.tekenaar.st.erfMis')).toBe(false);
      const tekst = (await p.locator('#wand #tekening').textContent()) ?? '';
      expect(tekst).toContain('Garage');
      expect(tekst).toContain('Schuur');
      // Een nieuw vak in de tuin.
      const nieuwVak = (achter: number) =>
        p.evaluate(`(() => {
          const t = window.tekenaar;
          const K = window.huistekenen;
          const h = t.huis.etages.flatMap((e) => e.blokken ?? []).find((b) => b.soort === 'hoofdhuis');
          const c = (m) => K.MARGE + Math.round(m / K.CEL);
          t.vak({ x0: c(h.u + 4), y0: c(h.v + h.d + ${achter}), x1: c(h.u + 7), y1: c(h.v + h.d + ${achter} + 2) });
        })()`);
      await nieuwVak(1);
      const blad = p.locator('#wand #blad');
      await blad.locator('[data-actie="vak-buiten"][data-waarde="overkapping"]').waitFor();
      // Nog een overkapping: een tweede ruimte, met een nummer achter de naam.
      await blad.locator('[data-actie="vak-buiten"][data-waarde="overkapping"]').click();
      const kappen = () => (layoutStore.current?.kamers ?? []).filter((k) => k.buiten?.soort === 'overkapping').map((k) => k.naam);
      await expect.poll(kappen, { timeout: 8_000 }).toEqual(['Overkapping']);
      // Na bewaren leest de pagina alles opnieuw en noemt dan het vak; pas daarna het volgende vak, anders valt het weg.
      const kap = (layoutStore.current?.kamers ?? []).find((k) => k.buiten?.soort === 'overkapping')!.id;
      await p.waitForFunction(`Object.values(window.tekenaar.vloer().ruimtes).some((r) => r.kamer === ${JSON.stringify(kap)})`, null, { timeout: 15_000 });
      await nieuwVak(3.5);
      const nogEen = blad.locator('[data-actie="vak-buiten"][data-waarde="overkapping+"]');
      expect(await nogEen.textContent()).toContain('Nog een overkapping');
      await nogEen.click();
      await expect.poll(kappen, { timeout: 8_000 }).toEqual(['Overkapping', 'Overkapping 2']);

      // Bij Vorm: de garage hoort buiten; Binnen bewaart de keuze bij het gebouw en tekent hem bij het huis.
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
      await p.evaluate(`window.tekenaar.st.kies = { soort: 'blok', id: 'garage' }; window.tekenaar.ververs()`);
      await blad.locator('h4', { hasText: 'Hoort bij' }).waitFor();
      expect(await blad.locator('[data-ht="gebouw-hoort"][data-bij="buiten"]').getAttribute('aria-pressed')).toBe('true');
      expect(await blad.textContent()).toContain('Staat los op het erf, als vast vak met deze naam.');
      await blad.locator('[data-ht="gebouw-hoort"][data-bij="binnen"]').click();
      await expect.poll(() => hoort, { timeout: 8_000 }).toBe('binnen');
      expect(gestuurd.find((x) => x['gebouw'])).toEqual({ gebouw: { hoort: 'garage', bij: 'binnen' } });
      // Na het bewaren laadt de pagina opnieuw: wacht op de nieuwe stand, niet op wat er toevallig al stond.
      await expect.poll(() => p.evaluate('window.tekenaar?.huis?.vast ?? null').catch(() => null), { timeout: 15_000 }).toEqual(['@huis', '@gebouw:schuur-1']);
      await p.waitForFunction(`window.tekenaar && window.tekenaar.huis.etages.find((e) => e.id === window.tekenaar.huis.beneden)?.blokken.some((b) => b.id === 'garage')`, null, { timeout: 15_000 });
      // Een schuur kan ook binnen of buiten horen.
      await p.evaluate(`window.tekenaar.st.kies = { soort: 'blok', id: 'schuur-1' }; window.tekenaar.ververs()`);
      await blad.locator('h4', { hasText: 'Hoort bij' }).waitFor();
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
      if (was) await layoutStore.save(was);
    }
  }, 60_000);

  /*
   * Stap 4 van besluit 373: een schuur op het erf heeft een eigen blad (eerst kwam het blad van het huis) en versleep
   * je met een vinger, ook achterin; de dienst schuift dan alleen buiten mee. Wat je op het erf tekent, hoort bij Buiten.
   */
  it('versleept bij Je huis › Erf een schuur met een vinger, en zegt dat wat je op het erf tekent bij Buiten hoort (besluit 373)', async () => {
    const was = layoutStore.current ? structuredClone(layoutStore.current) : null;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const gestuurd: Record<string, unknown>[] = [];
        await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
          if (route.request().method() !== 'GET') {
            gestuurd.push(route.request().postDataJSON() as Record<string, unknown>);
            return route.fulfill({ json: { bewaard: true } });
          }
          const echt = await route.fetch();
          const j = (await echt.json()) as { bron: string; vorm: { blokken: Record<string, unknown>[] }; bronnen: Record<string, { blokken?: Record<string, unknown>[] }>; tekening?: Record<string, unknown> };
          // Een schuurtje vlak achter het huis, zoals bij de ouders: het hoort verder achterin.
          const hoofd = j.vorm.blokken.find((b) => b['soort'] === 'hoofdhuis')!;
          const [u, v, d] = [hoofd['u'], hoofd['v'], hoofd['d']] as number[];
          const schuur = { id: 'schuur-1', soort: 'tuinhuis', u: u!, v: v! + d! + 1, b: 3, d: 3, dak: 'zadel', nokLangs: 'x', nok: 3.5, goot0: 2.2, goot1: 2.2 };
          const bronnen = Object.fromEntries(Object.entries(j.bronnen ?? {}).map(([id, x]) => [id, id === j.bron && x.blokken ? { ...x, blokken: [...x.blokken, schuur] } : x]));
          return route.fulfill({ response: echt, json: { ...j, begin: false, vorm: { ...j.vorm, blokken: [...j.vorm.blokken, schuur] }, bronnen, tekening: { ...(j.tekening ?? {}), buiten: [] } } });
        });
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await layoutStore.save(proposeLayout(exampleSite, houseRegisters, houseStates));
        const klaar = () => p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('${kant} #tekening [data-l="vlak"] g')`, null, { timeout: 15_000 });
        await p.goto(`${baseUrl}/jehuis.html#buiten`);
        await klaar();
        const blad = p.locator(`${kant} #blad`);
        const SCHERM = `const el = document.querySelector('${kant} #tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
        const plek = (dv: number) => p.evaluate<[number, number]>(`(() => { ${SCHERM} const t = window.tekenaar; const q = t.huis.bronnen[t.st.bron].blokken.find((x) => x.id === 'schuur-1'); return scherm(30 + (q.u + q.b / 2) * 10, 30 + (q.v + q.d / 2 + ${dv}) * 10); })()`);
        const cdp = await context.newCDPSession(p);
        const vinger = async ([x0, y0]: [number, number], [x1, y1]: [number, number]) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
          for (let j = 1; j <= 12 && (x0 !== x1 || y0 !== y1); j++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * j) / 12, y: y0 + ((y1 - y0) * j) / 12 }] });
            await p.waitForTimeout(16);
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await p.waitForTimeout(250);
        };
        // Een tik op de schuur: zijn eigen blad, niet dat van het huis.
        const a = await plek(0);
        await vinger(a, a);
        await expect.poll(() => p.evaluate('window.tekenaar.st.kies?.soort'), { message: naam }).toBe('erfgebouw');
        expect(await blad.locator('h3').textContent(), naam).toBe('Schuur');
        expect(await blad.textContent(), naam).toContain('Hoort bij Buiten, want je tekent bij Erf.');
        expect(await blad.locator('[data-ht="gebouw-weg"]').count(), naam).toBe(1);
        expect(await blad.locator('[data-ht="naar-binnen"]').count(), naam).toBe(0);
        // Vijf meter achterin slepen: de dienst krijgt het nieuwe vak, het oude, en dat het op het erf is.
        await Promise.all([p.waitForEvent('load', { timeout: 15_000 }), vinger(a, await plek(5))]);
        const g = gestuurd.at(-1)?.['gebouw'] as { maat: string; vak: { u: number; v: number; b: number; d: number }; van: { u: number; v: number; b: number; d: number }; opErf: boolean };
        expect(g, naam).toMatchObject({ maat: 'schuur-1', opErf: true, vak: { b: 3, d: 3 }, van: { b: 3, d: 3 } });
        expect(Math.abs(g.vak.v - g.van.v - 5) <= 0.3 && Math.abs(g.vak.u - g.van.u) <= 0.3, `${naam}: ${JSON.stringify(g)}`).toBe(true);
        await klaar();
        // Het dak van de schuur kiezen (besluit 377): vier vormen, nu een zadeldak; na Plat dak blijft de schuur gekozen.
        const b2 = await plek(0);
        await vinger(b2, b2);
        await expect.poll(() => p.evaluate('window.tekenaar.st.kies?.soort'), { message: naam }).toBe('erfgebouw');
        expect(await blad.locator('[data-ht="gebouw-dak"]').count(), naam).toBe(4);
        expect(await blad.locator('[data-ht="gebouw-dak"][data-dakvorm="zadel"]').getAttribute('aria-pressed'), naam).toBe('true');
        await Promise.all([p.waitForEvent('load', { timeout: 15_000 }), blad.locator('[data-ht="gebouw-dak"][data-dakvorm="plat"]').click()]);
        expect(gestuurd.at(-1)?.['gebouw'], naam).toEqual({ dak: 'schuur-1', dakvorm: 'plat' });
        await klaar();
        await expect.poll(() => p.evaluate('window.tekenaar.st.kies?.blok'), { message: naam }).toBe('schuur-1');
        // Een nieuw vak op het erf: Wat is dit?, en het hoort bij Buiten.
        await p.evaluate(`(() => { const t = window.tekenaar; const K = window.huistekenen; const h = t.huis.etages.flatMap((e) => e.blokken ?? []).find((b) => b.soort === 'hoofdhuis'); const c = (m) => K.MARGE + Math.round(m / K.CEL); t.vak({ x0: c(h.u + 4), y0: c(h.v + h.d + 1), x1: c(h.u + 7), y1: c(h.v + h.d + 3) }); })()`);
        await expect.poll(() => blad.locator('h3').textContent(), { message: naam }).toBe('Wat is dit?');
        expect(await blad.textContent(), naam).toContain('Hoort bij Buiten, want je tekent bij Erf.');
        expect(fouten, naam).toEqual([]);
        await context.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    } finally {
      if (was) await layoutStore.save(was);
    }
  }, 90_000);

  it('noemt de tuin Achtertuin als er een voortuin is, en anders Tuin', async () => {
    const was = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const fouten: string[] = [];
    try {
      const basis = proposeLayout(exampleSite, houseRegisters, houseStates);
      // De ruimtes binnen en een terras, met of zonder voortuin: zo staat de tuin nog bij Komt erbij.
      const binnen = basis.kamers.filter((k) => k.etage !== 'buiten');
      const plek = (id: string, naam: string) => ({ id, naam, etage: 'buiten', buiten: { soort: id, auto: false, tuinhuis: false }, zones: [], regelzone: null, haGebied: null }) as unknown as (typeof basis.kamers)[number];
      for (const [met, naam] of [[false, 'Tuin'], [true, 'Achtertuin']] as const) {
        await layoutStore.save({ ...basis, kamers: [...binnen, plek('terras', 'Terras'), ...(met ? [plek('voortuin', 'Voortuin')] : [])], plattegrond: undefined } as unknown as typeof basis);
        // Steeds een nieuwe pagina: hetzelfde adres opnieuw openen laadt niet opnieuw.
        const p = await context.newPage();
        p.on('pageerror', (e) => fouten.push(e.message));
        await p.goto(`${baseUrl}/jehuis.html#buiten`);
        await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('#wand #tekening [data-l="vlak"] g')`, null, { timeout: 15_000 });
        await p.evaluate(`(() => {
          const t = window.tekenaar;
          const K = window.huistekenen;
          const h = t.huis.etages.flatMap((e) => e.blokken ?? []).find((b) => b.soort === 'hoofdhuis');
          const c = (m) => K.MARGE + Math.round(m / K.CEL);
          t.vak({ x0: c(h.u), y0: c(h.v + h.d + 2), x1: c(h.u + 3), y1: c(h.v + h.d + 4) });
        })()`);
        const tuin = p.locator('#wand #blad [data-actie="vak-buiten"][data-waarde="tuin"]');
        await tuin.waitFor();
        expect(await tuin.textContent(), `met voortuin ${met}`).toContain(naam);
        if (!met) expect(await tuin.textContent()).not.toContain('Achtertuin');
        await p.close();
      }
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
      if (was) await layoutStore.save(was);
    }
  }, 60_000);

  /*
   * Stap 1 van het nieuwe Je huis: niets gaat meer verloren. Past het huis op
   * het erf niet meer bij de vorm, dan verandert er niets vanzelf en komt er een
   * vraag; Pas Buiten aan bewaart pas na die keuze. Een etage weghalen zegt eerst
   * wat er uit de tekening gaat, en Annuleren doet niets.
   */
  it('verandert bij Je huis niets vanzelf, en vraagt het eerst bij het erf en een etage weghalen (stap 1)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const tekeningen: { tekening?: Record<string, { kamer?: string; vakken: number[][] }[]> }[] = [];
      const indelingen: { volgorde?: string[] }[] = [];
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') {
          tekeningen.push(route.request().postDataJSON());
          return route.fulfill({ json: { bewaard: true } });
        }
        const echt = await route.fetch();
        const j = (await echt.json()) as { nul: { u: number; v: number }; etages: { id: string; naam: string }[]; tekening: Record<string, unknown[]> };
        const { u, v } = j.nul;
        // Een zolder zonder kamers uit de lijst, met twee zelf getekende ruimtes; en buiten een huis van 1 bij 1 m (het past niet).
        return route.fulfill({
          response: echt,
          json: {
            ...j,
            begin: false,
            etages: [{ ...j.etages[0], id: 'e9', naam: 'Zolder', dak: false }, ...j.etages],
            tekening: { ...j.tekening, e9: [{ naam: 'Berging', vakken: [[u, v, 2, 2]] }, { naam: 'Werkplek', vakken: [[u + 2, v, 2, 2]] }], buiten: [{ kamer: '@huis', vakken: [[u, v, 1, 1]] }] },
          },
        });
      });
      await context.route(`${baseUrl}/api/indeling**`, async (route) => {
        if (route.request().method() !== 'GET') {
          indelingen.push(route.request().postDataJSON());
          return route.fulfill({ json: {} });
        }
        const echt = await route.fetch();
        const j = (await echt.json()) as { indeling: Record<string, unknown> | null; voorstel: Record<string, unknown>; etages: { id: string }[] };
        const basis = (j.indeling ?? j.voorstel) as { volgorde?: string[]; etages?: Record<string, string>; kamers: { etage: string }[] };
        const volgorde = ['e9', ...(basis.volgorde ?? [...new Set(basis.kamers.map((k) => k.etage))].filter((e) => e !== 'buiten'))];
        return route.fulfill({ response: echt, json: { ...j, indeling: { ...basis, volgorde, etages: { ...basis.etages, e9: 'Zolder' } }, etages: [{ id: 'e9', standaardNaam: 'Zolder' }, ...j.etages] } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const blad = p.locator(`${kant} #blad`);
      const vraag = p.locator(`${kant} #vraag`);

      // Buiten: het huis op het erf past niet. Er gaat niets naar de dienst, wel een vraag.
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      await p.waitForTimeout(1500);
      expect(tekeningen, naam).toEqual([]);
      await vraag.locator('b', { hasText: 'Je huis is veranderd sinds je Buiten tekende' }).waitFor({ timeout: 5_000 });
      expect(await vraag.textContent(), naam).toContain('Er is niets weggehaald.');
      expect(await p.evaluate(`document.documentElement.scrollWidth <= ${breed}`), naam).toBe(true);
      // Laat zo: de vraag gaat weg, en er gaat nog steeds niets naar de dienst.
      await vraag.locator('[data-vraag-doe="erfpast-laat"]').click();
      await expect.poll(() => vraag.isHidden(), { timeout: 5_000 }).toBe(true);
      await p.waitForTimeout(1200);
      expect(tekeningen, naam).toEqual([]);
      // Opnieuw open en Pas Buiten aan: pas dan wordt het huis op het erf weer zo groot als de vorm.
      await p.reload();
      await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      await vraag.locator('[data-vraag-doe="erfpast-aan"]').click();
      await expect.poll(() => tekeningen.length, { timeout: 5_000 }).toBeGreaterThan(0);
      const huisVak = tekeningen.at(-1)!.tekening!['buiten']!.find((r) => r.kamer === '@huis')!;
      expect(huisVak.vakken.reduce((som, [, , b, d]) => som + b! * d!, 0), naam).toBeGreaterThan(1);

      // Een etage weghalen: eerst zien wat er uit de tekening gaat. Annuleren doet niets.
      await p.goto(`${baseUrl}/jehuis.html#e9/kamers`);
      await p.reload();
      await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'e9' && document.querySelector('${kant} #blad')?.textContent`);
      await p.evaluate('window.tekenaar.toonBlad("etage")');
      await blad.locator('[data-ht="kamer-zeker"][data-kamer="etage:e9"]').click();
      expect(await blad.textContent(), naam).toContain('Zolder weghalen?');
      expect(await blad.textContent(), naam).toContain('Dit gaat uit de tekening: 2 ruimtes.');
      expect(await blad.textContent(), naam).toContain('SunArc bewaart eerst een versie van je huis.');
      if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
      await blad.locator('[data-ht="kamer-zeker"][data-kamer=""]').click();
      expect(await blad.textContent(), naam).not.toContain('Zolder weghalen?');
      expect(indelingen, naam).toEqual([]);
      await blad.locator('[data-ht="kamer-zeker"][data-kamer="etage:e9"]').click();
      await Promise.all([p.waitForEvent('load'), blad.locator('[data-actie="etage-weg"]').click()]);
      expect(indelingen.at(-1)?.volgorde, naam).not.toContain('e9');
      expect(fouten, naam).toEqual([]);
      // Een verzoek dat nog loopt, mag na het sluiten niet meer worden beantwoord.
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 90_000);

  /*
   * Stap 2: de straat kies je altijd zelf. Is de voorkant onbekend en gaf
   * OpenStreetMap een fout, dan zegt Je huis dat, met Opnieuw proberen en
   * Straat hier? op elke kant van de tekening; onderaan staat dan geen STRAAT.
   */
  it('vraagt bij Je huis waar de straat is als de voorkant onbekend is, ook als OpenStreetMap faalde (stap 2)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const verzoeken: Record<string, unknown>[] = [];
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') {
          verzoeken.push(route.request().postDataJSON());
          return route.fulfill({ json: { bewaard: true, kaarten: { osm: 'fout', bag3d: 'huis' } } });
        }
        const echt = await route.fetch();
        const j = (await echt.json()) as Record<string, unknown>;
        return route.fulfill({ response: echt, json: { ...j, manier: 'kaart', manierGekozen: true, begin: false, voorkantBekend: false, kaartStand: { osm: 'fout', bag3d: 'huis', datum: '2026-12-01' }, straten: [], straatBevestigd: false, getekend: false, draai: null } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.reload();
      await p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      const vraag = p.locator(`${kant} #vraag`);
      const blad = p.locator(`${kant} #blad`);
      await vraag.locator('b', { hasText: 'OpenStreetMap geeft geen antwoord' }).waitFor({ timeout: 5_000 });
      expect(await vraag.textContent(), naam).toContain('Kies de kant van de straat zelf, of probeer het opnieuw.');
      // Op elke kant van de tekening Straat hier?, en onderaan geen STRAAT.
      expect(await p.locator(`${kant} .jh-straat-hier`).count(), naam).toBe(4);
      expect(await p.locator(`${kant} .hm-straat`).isVisible(), naam).toBe(false);
      // In het blad: Waar is de straat?, nog niet bekend.
      expect(await blad.textContent(), naam).toContain('Nog niet bekend');
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-straat-${naam}.png`), fullPage: naam === 'telefoon' });
      expect(await p.evaluate(`document.documentElement.scrollWidth <= ${breed}`), naam).toBe(true);
      if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1; })()`), naam).toBe(true);
      // Kies de kant: het blad met de vier kanten op het kompas.
      await vraag.locator('[data-vraag-doe="straat-zelf"]').click();
      expect(await blad.textContent(), naam).toContain('Tik de kant waar je voordeur naar de straat kijkt.');
      expect(await blad.locator('.kv-kompas [data-ht="straat-kies"]').allTextContents(), naam).toEqual(['Noord (boven)', 'Oost (rechts)', 'Zuid (onder)', 'West (links)']);
      expect(await blad.locator('[data-ht="straat-opnieuw"]').count(), naam).toBe(1);
      // Een tik op Straat hier? aan de linkerkant zet de straat daar.
      await Promise.all([p.waitForEvent('load'), p.locator(`${kant} .jh-sh-links`).click()]);
      expect(verzoeken.at(-1), naam).toEqual({ straat: { kant: 'links' } });
      expect(fouten, naam).toEqual([]);
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 90_000);

  /*
   * Stap 2: een muur van het huis aantikken met een vinger: van mij alleen of
   * gedeeld met de buren, de hele muur of een deel, en de stippen van dat deel
   * langs de muur slepen. Alles komt in de indeling.
   */
  it('laat bij Je huis een muur met een vinger delen met de buren, ook een deel ervan (stap 2)', async () => {
    const was = layoutStore.current;
    try {
      for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
        const kant = breed < 600 ? '#tel' : '#wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent && document.querySelector('${kant} #tekening [data-l="vlak"] g')`);
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
        await p.reload();
        await klaar();
        const blad = p.locator(`${kant} #blad`);
        const SCHERM = `const el = document.querySelector('#tekening'); el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); const g = el.querySelector('[data-l="vlak"] g').getAttribute('transform'); const [, ox, oy, k] = /translate\\(([-\\d.]+) ([-\\d.]+)\\) scale\\(([-\\d.]+)/.exec(g).map(Number); const scherm = (x, y) => [b.left + ox + x * k, b.top + oy - y * k];`;
        const cdp = await context.newCDPSession(p);
        const tik = async ([x, y]: [number, number]) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        // De linkermuur van het huis aantikken, op een derde van de diepte.
        const links = await p.evaluate<[number, number]>(`(() => { ${SCHERM} const o = window.tekenaar.omtrek(); return scherm(o.x0, o.y0 + (o.y1 - o.y0) / 3); })()`);
        await tik(links);
        await blad.locator('h3', { hasText: 'Linkermuur van het huis' }).waitFor({ timeout: 5_000 });
        expect(await blad.locator('[aria-pressed="true"]').allTextContents(), naam).toEqual(['Alleen van jou']);
        // Gedeeld met de buren: in de indeling, en het huis is niet meer vrijstaand.
        await blad.locator('[data-actie="buur-zet"][data-waarde="links:ja"]').click();
        await expect.poll(() => layoutStore.current?.buren, { timeout: 5_000, message: naam }).toEqual(['links']);
        expect(layoutStore.current?.woning, naam).toBe('tweekap');
        await blad.locator('[data-actie="buur-deel"][aria-pressed="true"]', { hasText: 'De hele muur' }).waitFor({ timeout: 5_000 });
        // Een deel: eerst de eerste helft, met twee stippen in de tekening.
        await blad.locator('[data-actie="buur-deel"]', { hasText: 'Een deel' }).click();
        await expect.poll(() => layoutStore.current?.burenDeel?.links, { timeout: 5_000, message: naam }).toBeTruthy();
        const [van0, tot0] = layoutStore.current!.burenDeel!.links!;
        expect(van0, naam).toBe(0);
        await expect.poll(() => p.locator(`${kant} .ht-buurgreep`).count(), { timeout: 5_000, message: naam }).toBe(2);
        expect(await blad.textContent(), naam).toContain('Sleep de stippen');
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-buurmuur-${naam}.png`), fullPage: naam === 'telefoon' });
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
        // De tweede stip een meter verder slepen, met een vinger.
        const [a, b] = await p.evaluate<[[number, number], [number, number]]>(`(() => { const c = [...document.querySelectorAll('${kant} .ht-buurgreep')].map((x) => x.getBoundingClientRect()).map((r) => [r.left + r.width / 2, r.top + r.height / 2]); const verst = c[1]; const k = Math.abs(c[1][1] - c[0][1]) / ${tot0}; return [verst, [verst[0], verst[1] + (c[1][1] > c[0][1] ? k : -k)]]; })()`);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + ((b[0] - a[0]) * i) / 6, y: a[1] + ((b[1] - a[1]) * i) / 6 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect.poll(() => layoutStore.current?.burenDeel?.links?.[1], { timeout: 5_000, message: naam }).toBeCloseTo(tot0 + 1, 0);
        // De hele muur, en weer van mij alleen.
        await blad.locator('[data-actie="buur-deel"]', { hasText: 'De hele muur' }).click();
        await expect.poll(() => layoutStore.current?.burenDeel, { timeout: 5_000, message: naam }).toBeUndefined();
        await blad.locator('[data-actie="buur-zet"][data-waarde="links:nee"]').click();
        await expect.poll(() => layoutStore.current?.buren, { timeout: 5_000, message: naam }).toEqual([]);
        expect(fouten, naam).toEqual([]);
        await context.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    } finally {
      if (was) await layoutStore.save(was);
    }
  }, 90_000);

  /*
   * Stap 2: Thuis toont het getekende huis ook als de ruimtes alleen een eigen
   * naam hebben (eerst stil het poppenhuis), met eronder een regel met de
   * kamers die nog geen vak hebben en hun temperatuur.
   */
  /*
   * Een tijdelijke fout (de dienst herstart na een update) laat Thuis niet blijvend op het standaardhuis staan: na de
   * wachttijd probeert Thuis het opnieuw en staat het getekende huis er weer, zonder te vernieuwen.
   */
  it('zet op Thuis na een tijdelijke fout het getekende huis vanzelf terug, zonder ooit het poppenhuis te laden', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript(() => {
      (globalThis as unknown as { __huisOpnieuwMs: number }).__huisOpnieuwMs = 1_000;
      localStorage.removeItem('sc-tekening-er');
    });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let keer = 0;
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      keer++;
      // De eerste keer is de dienst weg, zoals tijdens een herstart.
      if (keer === 1) return route.fulfill({ status: 503, json: { wachten: 'even' } });
      const echt = await route.fetch();
      const j = (await echt.json()) as { nul: { u: number; v: number } };
      return route.fulfill({ response: echt, json: { ...j, manier: 'kaart', tekening: { bg: [{ naam: 'Berging', vakken: [[j.nul.u, j.nul.v, 3, 3]] }] } } });
    });
    const p = await context.newPage();
    // Het poppenhuis (kit/huis.js en wat erbij hoort) laadt nooit: ook niet even, tijdens de fout (Ricardo).
    const poppenhuis: string[] = [];
    p.on('request', (r) => {
      if (/\/kit\/huis(-kamers|-buiten|-tuin|-route)?\.js/.test(r.url())) poppenhuis.push(r.url());
    });
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/thuis.html`);
    await expect.poll(() => keer, { timeout: 15_000 }).toBeGreaterThan(0);
    await p.waitForFunction(`!!document.querySelector('#podium-wand [id^="hm-"]')`, undefined, { timeout: 60_000 });
    expect(keer).toBeGreaterThan(1);
    expect(poppenhuis).toEqual([]);
    expect(await p.evaluate('typeof window.huis?.teken')).toBe('undefined');
    expect(await p.evaluate<string | null>(`localStorage.getItem('sc-tekening-er')`)).toBe('1');
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 90_000);

  /* Een serre (besluit 371) op Thuis: glas met spijlen, ook het dak, in plaats van een gewone uitbouw met dichte muren. */
  it('tekent een serre op Thuis van glas, met een glazen dak', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let metSerre = true;
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
      const echt = await route.fetch();
      const j = (await echt.json()) as { nul: { u: number; v: number }; bron: string; vorm: { blokken: Record<string, unknown>[] }; bronnen: Record<string, { blokken?: Record<string, unknown>[] }> };
      // Een uitbouw van 3 bij 3 meter achter het huis, met een vak erin; de ene keer een serre, de andere keer niet.
      const hoofd = j.vorm.blokken.find((b) => b['soort'] === 'hoofdhuis')!;
      const [u, v] = [hoofd['u'] as number, (hoofd['v'] as number) + (hoofd['d'] as number)];
      const blok = { id: 'serre-proef', soort: 'uitbouw', u, v, b: 3, d: 3, dak: 'plat', nokLangs: 'x', nok: 2.8, goot0: 2.8, goot1: 2.8, ...(metSerre ? { serre: true } : {}) };
      const blokken = [...j.vorm.blokken, blok];
      const bronnen = Object.fromEntries(Object.entries(j.bronnen ?? {}).map(([id, b]) => [id, id === j.bron && b.blokken ? { ...b, blokken: [...b.blokken, blok] } : b]));
      const tekening = { bg: [{ naam: 'Woonkamer', vakken: [[hoofd['u'], hoofd['v'], hoofd['b'], hoofd['d']]] }, { naam: 'Serre', vakken: [[u, v, 3, 3]] }] };
      return route.fulfill({ response: echt, json: { ...j, manier: 'kaart', vorm: { ...j.vorm, blokken }, bronnen, tekening } });
    });
    const fouten: string[] = [];
    const glas = async () => {
      const p = await context.newPage();
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/thuis.html`);
      // Thuis tekent het huis pas als alles binnen is; op een drukke CI kan dat lang duren.
      await p.waitForFunction(`!!document.querySelector('#podium-wand [id^="hm-"]')`, undefined, { timeout: 60_000 });
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-thuis-serre-${metSerre ? 'ja' : 'nee'}.png`) });
      const n = await p.locator('#podium-wand path[data-serre]').count();
      await p.close();
      return n;
    };
    // Met een serre: het glazen dak en de glazen muren aan de verre kant; zonder: niets daarvan.
    expect(await glas()).toBeGreaterThanOrEqual(2);
    metSerre = false;
    expect(await glas()).toBe(0);
    expect(fouten).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }, 150_000);

  /* Een vleugel (stap 6): een uitbouw zo hoog als het huis loopt door op de etages erboven, met het dak van het huis dwars erop. */
  it('maakt bij Vorm een uitbouw zo hoog als het huis, en tekent op Thuis zijn dak dwars en aangesloten', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    let hoog = false;
    const gestuurd: Record<string, unknown>[] = [];
    await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
      if (route.request().method() !== 'GET') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        gestuurd.push(body);
        const g = body['gebouw'] as Record<string, unknown> | undefined;
        if (g?.['vleugel'] === 'vleugel-proef') hoog = g['aan'] === true;
        return route.fulfill({ json: { bewaard: true } });
      }
      const echt = await route.fetch();
      const j = (await echt.json()) as { bron: string; vorm: { blokken: Record<string, unknown>[] }; bronnen: Record<string, { blokken?: Record<string, unknown>[] }> };
      // Een uitbouw van 3 bij 3 meter achter het huis, rechts; het huis met een zadeldak.
      const zadel = (b: Record<string, unknown>) => (b['soort'] === 'hoofdhuis' && !/zadel|schild/.test(String(b['dak'])) ? { ...b, dak: 'zadel', nokLangs: 'x' } : b);
      const hoofd = zadel(j.vorm.blokken.find((b) => b['soort'] === 'hoofdhuis')!);
      const [u, v, b, d] = [hoofd['u'], hoofd['v'], hoofd['b'], hoofd['d']] as number[];
      const blok = { id: 'vleugel-proef', soort: 'uitbouw', u: u! + b! - 3, v: v! + d!, b: 3, d: 3, ...(hoog ? { dak: hoofd['dak'], nokLangs: hoofd['nokLangs'] === 'y' ? 'x' : 'y', vleugel: true } : { dak: 'plat', nokLangs: 'x' }) };
      const blokken = [...j.vorm.blokken.map(zadel), blok];
      const bronnen = Object.fromEntries(Object.entries(j.bronnen ?? {}).map(([id, x]) => [id, id === j.bron && x.blokken ? { ...x, blokken: [...x.blokken.map(zadel), blok] } : x]));
      const tekening = { bg: [{ naam: 'Woonkamer', vakken: [[u, v, b, d]] }, { naam: 'Keuken', vakken: [[u! + b! - 3, v! + d!, 3, 3]] }] };
      return route.fulfill({ response: echt, json: { ...j, manier: 'kaart', vorm: { ...j.vorm, blokken }, bronnen, tekening } });
    });
    const fouten: string[] = [];
    const boven = `(() => { const t = window.tekenaar; const e = t.huis.etages.filter((x) => !x.buiten); const i = e.findIndex((x) => x.id === t.huis.beneden); return e.slice(0, i); })()`;
    try {
      const p = await context.newPage();
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/jehuis.html#bg/vorm`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`, null, { timeout: 15_000 });
      expect(await p.evaluate<number>(`${boven}.length`)).toBeGreaterThan(0);
      expect(await p.evaluate<boolean>(`${boven}.some((e) => e.blokken.some((b) => b.id === 'vleugel-proef'))`)).toBe(false);
      const blad = p.locator('#wand #blad');
      // De hoogte kies je bij Dak, per deel (besluit 374).
      await p.evaluate(`window.tekenaar.naarDak('vleugel-proef')`);
      await blad.locator('h4', { hasText: 'Hoogte' }).waitFor();
      expect(await blad.locator('[data-ht="gebouw-vleugel"][data-aan="0"]').getAttribute('aria-pressed')).toBe('true');
      expect(await blad.locator('[data-ht="gebouw-dak"]').count()).toBeGreaterThan(0);
      // Zo hoog als het huis: bewaard bij het gebouw, en na het opnieuw laden loopt de uitbouw door op de etages erboven.
      await blad.locator('[data-ht="gebouw-vleugel"][data-aan="1"]').click();
      await expect.poll(() => hoog, { timeout: 8_000 }).toBe(true);
      expect(gestuurd.find((x) => x['gebouw'])).toEqual({ gebouw: { vleugel: 'vleugel-proef', aan: true } });
      await p.waitForFunction(`window.tekenaar && ${boven}.every((e) => e.blokken.some((b) => b.id === 'vleugel-proef'))`, null, { timeout: 15_000 });
      // De hoogte kies je bij Dak, per deel (besluit 374).
      await p.evaluate(`window.tekenaar.naarDak('vleugel-proef')`);
      await blad.locator('[data-ht="gebouw-vleugel"][data-aan="1"][aria-pressed="true"]').waitFor();
      expect(await blad.textContent()).toContain('Het dak van het huis loopt er dwars over en sluit aan.');
      // Het dak volgt het huis: geen eigen dakknoppen.
      expect(await blad.locator('[data-ht="gebouw-dak"]').count()).toBe(0);
      await p.close();
      // Thuis: het dak van de vleugel staat er; als één laag niet.
      const daken = async () => {
        const q = await context.newPage();
        q.on('pageerror', (e) => fouten.push(e.message));
        await q.goto(`${baseUrl}/thuis.html`);
        await q.waitForFunction(`!!document.querySelector('#podium-wand [id^="hm-"]')`, undefined, { timeout: 60_000 });
        const n = await q.locator('#podium-wand path[data-vleugel]').count();
        await q.close();
        return n;
      };
      expect(await daken()).toBeGreaterThanOrEqual(1);
      hoog = false;
      expect(await daken()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 180_000);

  it('toont op Thuis een half getekend huis, met de kamers zonder vak in een regel eronder (stap 2)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const tel = breed < 600;
      const podium = tel ? '#podium-tel' : '#podium-wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: tel, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') return route.fulfill({ json: { bewaard: true } });
        const echt = await route.fetch();
        const j = (await echt.json()) as { nul: { u: number; v: number }; tekening: Record<string, unknown[]> };
        // Alleen een berging met een eigen naam beneden; geen enkele ruimte hangt aan een kamer.
        return route.fulfill({ response: echt, json: { ...j, tekening: { bg: [{ naam: 'Berging', vakken: [[j.nul.u, j.nul.v, 3, 3]] }] } } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/thuis.html`);
      await p.waitForFunction(`!!document.querySelector('${podium} [id^="hm-"]')`, undefined, { timeout: 20_000 });
      const regel = p.locator(`${tel ? '#tel' : '#wand'} [data-zonder-plek]`);
      await regel.waitFor({ state: 'visible', timeout: 10_000 });
      expect(await regel.textContent(), naam).toContain('Nog zonder plek in je huis');
      const kamers = await p.evaluate<string[]>('window.huisThuis.zonderVak.map((k) => k.naam)');
      expect(kamers.length, naam).toBeGreaterThan(0);
      for (const k of kamers.slice(0, 2)) expect(await regel.textContent(), naam).toContain(k);
      expect(await regel.getAttribute('href'), naam).toBe('jehuis.html#bg');
      if (tel) {
        // De strook van wat SunArc doet staat eronder, en niet over de onderrand van de regel.
        await p.evaluate(`(() => { const d = document.querySelector('#tel [data-doet]'); d.hidden = false; if (!d.textContent.trim()) d.textContent = 'Kijkt mee'; })()`);
        const [r, d] = [await regel.boundingBox(), await p.locator('#tel [data-doet]').boundingBox()];
        expect(d!.y, naam).toBeGreaterThanOrEqual(r!.y + r!.height + 4);
      }
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-thuis-half-${naam}.png`), fullPage: tel });
      expect(await p.evaluate(`document.documentElement.scrollWidth <= ${breed}`), naam).toBe(true);
      if (!tel) expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return !m || m.scrollHeight <= m.clientHeight + 1; })()`), naam).toBe(true);
      expect(fouten, naam).toEqual([]);
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 90_000);

  it('kleurt op Thuis de balken van Vandaag zoals de grote kaart: echt vol, zou licht, verwarmen oranje', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route(`${baseUrl}/api/vandaag`, async (route) => {
      const echt = await route.fetch();
      const j = (await echt.json()) as { vanMs: number; apparaten: { actuatorId: string }[] };
      const uur = (u: number) => j.vanMs + u * 3_600_000;
      // Elk apparaat verwarmde echt van 8 tot 9; SunArc zou van 7 tot 8 verwarmen en van 10 tot 11 koelen.
      const apparaten = j.apparaten.map((a) => ({ ...a, huidig: [{ vanMs: uur(8), totMs: uur(9), actie: 'heat' }], smartClimate: [{ vanMs: uur(7), totMs: uur(8), actie: 'heat' }, { vanMs: uur(10), totMs: uur(11), actie: 'cool' }] }));
      return route.fulfill({ response: echt, json: { ...j, apparaten } });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/thuis.html`);
      const svg = p.locator('#tel [data-kaart="vandaag"] [data-dag] svg');
      await svg.waitFor({ state: 'attached', timeout: 15_000 });
      const stukken = await svg.evaluate((el) => [...el.querySelectorAll('rect[height="7"]')].map((r) => `${r.getAttribute('fill')}${r.getAttribute('opacity') ? '@' + r.getAttribute('opacity') : ''}`).filter((f) => !f.startsWith('#ffffff')));
      expect(stukken.length).toBeGreaterThan(0);
      expect(stukken).toContain('#FF7A4D');
      expect(stukken).toContain('#FF7A4D@0.3');
      expect(stukken).toContain('#6FD3FF@0.3');
      // Nooit een vol blauw stuk: het apparaat koelde vandaag niet.
      expect(stukken).not.toContain('#6FD3FF');
      expect(fouten).toEqual([]);
    } finally {
      await context.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }, 60_000);

  /*
   * Het erf uit het kadaster (besluit 362): wie Buiten al tekende, krijgt één keer de vraag, met de bron erbij.
   * Daarna is het te kiezen bij Rond het huis. De melding vooraf noemt het kadaster.
   */
  /*
   * Een getekend huis dat gedraaid staat (besluit 362): een vraag met beide
   * voorbeelden, eerst kiezen en dan pas draaien. Ook uit het blad van de
   * straat, en met een vinger op de wand en de telefoon.
   */
  it('vraagt of een gedraaid huis moet draaien, met een voorbeeld van beide keuzes voor de kamers (besluit 362)', async () => {
    const blokken = [{ soort: 'hoofdhuis', u: 0, v: 0, b: 6, d: 7 }, { soort: 'garage', u: 6, v: 1, b: 3, d: 6 }, { soort: 'uitbouw', u: 0, v: 7, b: 9, d: 3 }, { soort: 'tuinhuis', u: 0, v: 20, b: 3, d: 4 }];
    const blijven = { blokken, ruimtes: [{ naam: 'Woonkamer', vakken: [[0, 0, 2.2, 7]] }, { naam: 'Hal', vakken: [[2.2, 0, 3.8, 7]] }, { naam: null, vakken: [[0, 7, 9, 3]] }] };
    const mee = { blokken, ruimtes: [{ naam: 'Woonkamer', vakken: [[0, 4.8, 6, 2.2]] }, { naam: '<b>Hal</b>', vakken: [[0, 0, 6, 4.8]] }] };
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      let gedraaid: string | null = 'rechts';
      let lukt = false;
      const gestuurd: unknown[] = [];
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') {
          const body = route.request().postDataJSON() as Record<string, unknown>;
          if (body['draai'] || body['straat']) {
            gestuurd.push(body);
            if (!lukt) return route.fulfill({ status: 409, json: { fout: 'nu niet' } });
            gedraaid = null;
          }
          return route.fulfill({ json: { bewaard: true } });
        }
        if (new URL(route.request().url()).searchParams.get('draai')) return route.fulfill({ json: { blijven, mee } });
        const echt = await route.fetch();
        const straten = [{ kant: gedraaid ?? 'voor', afstand: 12, adres: true }];
        return route.fulfill({ response: echt, json: { ...((await echt.json()) as object), straten, straatBevestigd: true, getekend: true, draai: { vraag: gedraaid, kanten: ['links', 'rechts', 'achter'], voorbeeld: gedraaid ? { blijven, mee } : null } } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      const vraag = p.locator(`${kant} #vraag`);
      const doe = (wat: string) => vraag.locator(`[data-vraag-doe="${wat}"]`);
      // Ook wie bij Kamers begint, ziet de vraag: al het andere hangt van de voorkant af.
      await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
      await klaar();
      expect(await vraag.textContent(), naam).toContain('Je huis staat gedraaid');
      expect(await vraag.textContent(), naam).toContain('De straat van je adres ligt rechts van het huis.');
      // Twee voorbeelden met de namen van de kamers en de garage; het schuurtje achterin maakt ze niet klein.
      const keuzes = vraag.locator('.jh-draai-keus');
      expect(await keuzes.count(), naam).toBe(2);
      expect(await keuzes.nth(0).locator('svg text').allTextContents(), naam).toEqual(['Woonkamer', 'Hal', 'Garage']);
      expect(await keuzes.nth(0).locator('svg').getAttribute('viewBox'), naam).toBe('-0.3 -0.3 9.6 12');
      // In een smal vak staat de naam rechtop, en een naam is nooit opmaak.
      expect(await keuzes.nth(0).locator('svg text').first().getAttribute('transform'), naam).toContain('rotate(-90');
      expect(await keuzes.nth(1).locator('svg text').nth(1).textContent(), naam).toBe('<b>Hal</b>');
      // Alles past, en elke naam blijft binnen zijn voorbeeld.
      expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);
      expect(await vraag.evaluate((el) => [...el.querySelectorAll('.jh-draai-keus')].every((k) => [...k.querySelectorAll('text')].every((x) => { const [a, b] = [k.getBoundingClientRect(), x.getBoundingClientRect()]; return b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom; }))), naam).toBe(true);
      if (kant === '#wand') expect(await p.evaluate(`document.querySelector('#wand #vraag').getBoundingClientRect().bottom < innerHeight`), naam).toBe(true);

      // Een voorbeeld kiezen stuurt nog niets.
      expect(await doe('draai-blijven').getAttribute('aria-pressed'), naam).toBe('true');
      await doe('draai-mee').tap();
      expect(await doe('draai-mee').getAttribute('aria-pressed'), naam).toBe('true');
      expect(await doe('draai-blijven').getAttribute('aria-pressed'), naam).toBe('false');
      expect(gestuurd, naam).toEqual([]);
      // Lukt het niet, dan staat dat erbij, blijft de keuze staan en kan het nog eens.
      await doe('draai-ja').tap();
      await vraag.locator('.jh-draai-fout').waitFor();
      expect(gestuurd, naam).toEqual([{ draai: { kant: 'rechts', kamers: 'mee' } }]);
      expect(await doe('draai-mee').getAttribute('aria-pressed'), naam).toBe('true');
      lukt = true;
      await Promise.all([p.waitForEvent('load'), doe('draai-ja').tap()]);
      await klaar();
      expect(gestuurd.at(-1), naam).toEqual({ draai: { kant: 'rechts', kamers: 'mee' } });
      expect(await vraag.textContent(), naam).not.toContain('gedraaid');

      // Zelf een andere kant in het blad van de straat: eerst het voorbeeld, en Annuleren verandert niets.
      await p.evaluate(`window.tekenaar.zetEtage('bg'); window.tekenaar.zetStand('vorm')`);
      const blad = p.locator(`${kant} #blad`);
      const aantal = gestuurd.length;
      await blad.locator('[data-ht="straat-open"]').tap();
      expect(await blad.textContent(), naam).toContain('Kies je een andere kant, dan zie je eerst wat er met je kamers gebeurt.');
      await blad.locator('[data-ht="straat-kies"][data-kant="achter"]').first().tap();
      await expect.poll(() => vraag.textContent(), { message: naam }).toContain('en nu achter het huis');
      await doe('draai-niet').tap();
      await expect.poll(() => vraag.textContent(), { message: naam }).not.toContain('Draai je huis');
      expect(gestuurd.length, naam).toBe(aantal);

      // In 3D is een schuurtje van de kaart het houten schuurtje met zijn eigen naam, en geen tuinhuis.
      const opErf = await p.evaluate<string[]>(`(async () => {
        const t = window.tekenaar;
        const erf = t.huis.etages.find((e) => e.buiten);
        erf.blokken = [...erf.blokken.filter((b) => b.soort !== 'tuinhuis'), { id: 'schuur-1', soort: 'tuinhuis', u: 0, v: 20, b: 3, d: 4 }];
        const o = window.huisOpties.opties(t, {}, await (await fetch('api/huis')).json());
        return o.buiten.gebouwen.filter((g) => ['schuur', 'tuinhuis'].includes(g.soort)).map((g) => g.soort + ' ' + g.naam + ' ' + g.b + 'x' + g.d);
      })()`);
      expect(opErf, naam).toContain('schuur Schuur 3x4');
      expect(opErf.some((x) => x.startsWith('tuinhuis') && x.endsWith('3x4')), naam).toBe(false);

      // Laat zo legt de voorkant vast.
      gedraaid = 'links';
      await p.reload();
      await klaar();
      await Promise.all([p.waitForEvent('load'), doe('draai-niet').tap()]);
      expect(gestuurd.at(-1), naam).toEqual({ straat: { kant: 'voor' } });
      // De pagina laadt nog: eerst klaar, en dan pas sluiten.
      await klaar();
      expect(fouten, naam).toEqual([]);
      await context.unrouteAll({ behavior: 'wait' });
      await context.close();
    }
  }, 60_000);

  it('vraagt bij Buiten één keer of het erf van het kadaster mag, en laat het later kiezen (besluit 362)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      let erven: Record<string, unknown> = { nu: 'schatting', kadaster: { b: 9.1, d: 27.5 }, schatting: { b: 12, d: 24.8 }, gekozen: false };
      const keuzes: unknown[] = [];
      await context.route(`${baseUrl}/api/huistekening**`, async (route) => {
        if (route.request().method() !== 'GET') {
          const body = route.request().postDataJSON() as { erf?: string };
          if (body.erf) {
            keuzes.push(body);
            erven = { ...erven, nu: body.erf, gekozen: true };
          }
          return route.fulfill({ json: { bewaard: true } });
        }
        const echt = await route.fetch();
        // De grens volgt de keuze, zoals de dienst hem na de keuze bewaart; het kadaster als dezelfde rechthoek.
        const j = (await echt.json()) as { buiten: { grens: { bron: string; punten: number[][] }; grenzen: Record<string, number[][]> } };
        const grenzen = { ...j.buiten.grenzen, kadaster: j.buiten.grens.punten };
        const buiten = { ...j.buiten, grenzen, grens: { ...j.buiten.grens, bron: erven['nu'], ...(erven['gekozen'] ? { bewaard: true } : {}) } };
        // Van de kaart: alleen daar staan het erf en Kijk wat de kaarten vinden (stap 5), wat een eerdere test ook koos.
        return route.fulfill({ response: echt, json: { ...j, buiten, erven, manier: 'kaart', manierGekozen: true, kaarten: { osm: null, bag3d: null } } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      const blad = p.locator(`${kant} #blad`);
      const vraag = p.locator(`${kant} #vraag`);
      await p.goto(`${baseUrl}/jehuis.html#buiten`);
      await klaar();
      expect(await vraag.textContent(), naam).toContain('Je erf is 9,1 × 27,5 m volgens het kadaster');
      expect(await vraag.textContent(), naam).toContain('Nu is het geschat op 12,0 × 24,8 m. Wat buiten de erfgrens valt, blijft bewaard tot je kiest.');
      expect(await vraag.textContent(), naam).toContain('Kadaster, CC BY 4.0 · een aanwijzing, geen meting');
      expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);
      await Promise.all([p.waitForEvent('load'), vraag.locator('[data-vraag-doe="erf-kadaster"]').click()]);
      await klaar();
      expect(keuzes, naam).toEqual([{ erf: 'kadaster' }]);
      expect(await vraag.textContent(), naam).not.toContain('volgens het kadaster');

      // Nu geldt het kadaster: de bron staat in het blad, en bij de erfgrens kies je weer (stap 7: zonder herladen).
      expect(await blad.locator('.ht-vermelding a').getAttribute('href'), naam).toContain('pdok.nl');
      expect(await blad.locator('[data-ht="grens-open"]').textContent(), naam).toContain('Uit het kadaster');
      await blad.locator('[data-ht="grens-open"]').click();
      expect(await blad.locator('[data-ht="grens-kies"]').allTextContents(), naam).toEqual(expect.arrayContaining([expect.stringContaining('Uit het kadaster'), expect.stringContaining('Geschat'), expect.stringContaining('Leeg vel')]));
      expect(await blad.textContent(), naam).toContain('Wat buiten de erfgrens valt, blijft bewaard tot je kiest.');
      if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
      let geladen = 0;
      p.on('load', () => geladen++);
      await blad.locator('[data-ht="grens-kies"][data-waarde="schatting"]').click();
      await expect.poll(() => p.evaluate<string>('window.tekenaar.st.grens.bron'), { timeout: 3_000 }).toBe('schatting');
      expect(geladen, naam).toBe(0);
      // Gekozen is gekozen: de vraag komt niet terug.
      expect(await vraag.textContent(), naam).not.toContain('volgens het kadaster');

      // De melding vóór het kijken noemt het kadaster, en wat er bewaard wordt.
      await p.evaluate(`window.tekenaar.zetEtage('bg'); window.tekenaar.zetStand('vorm')`);
      await blad.locator('[data-ht="kijk"]').click();
      const melding = p.locator('.kk-venster');
      expect(await melding.textContent(), naam).toContain('de grens van je perceel uit het kadaster, als het recht is');
      expect(await melding.textContent(), naam).toContain('geen plek en geen perceelnummer');
      if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('.kk-inhoud'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
      expect(fouten, naam).toEqual([]);
      await context.close();
    }
  }, 60_000);

  /*
   * De erfgrens (stap 7, schets G): een eigen groene lijn met stippen, los van de delen erbinnen. Met een vinger
   * minstens 10 m groter zonder herladen; een hoek naar binnen geeft een L; het huis blijft altijd binnen de grens;
   * een andere grens wist niets: wat erbuiten ligt wordt grijs, met Grens eromheen en Weghalen.
   */
  it('sleept de erfgrens met een vinger, maakt een L en wist niets bij een andere grens (stap 7)', async () => {
    const was = layoutStore.current ? structuredClone(layoutStore.current) : null;
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      let geladen = 0;
      p.on('load', () => geladen++);
      try {
        await zonderBegin();
        await p.goto(`${baseUrl}/jehuis.html#buiten`);
        await p.waitForFunction(`window.tekenaar && window.tekenaar.st.etage === 'buiten' && document.querySelector('${kant} #blad')?.textContent && document.querySelector('#tekening .ht-erfgrens')`, null, { timeout: 15_000 });
        const blad = p.locator(`${kant} #blad`);
        type Grens = { bron: string; punten: [number, number][] };
        const grens = () => p.evaluate<Grens>('window.tekenaar.st.grens');
        const maat = (g: Grens) => {
          const us = g.punten.map((q) => q[0]);
          const vs = g.punten.map((q) => q[1]);
          return { u: Math.min(...us), v: Math.min(...vs), b: Math.max(...us) - Math.min(...us), d: Math.max(...vs) - Math.min(...vs) };
        };
        const bewaard = () => p.waitForFunction('window.tekenaar.st.bewaard', null, { timeout: 5_000 });
        // De groene lijn met een stip op elke hoek en midden op elke rand; het blad zegt hoe je hem sleept.
        expect(await p.locator('#tekening path.ht-erfgrens').count(), naam).toBe(2);
        expect(await p.locator('#tekening .ht-grensgreep').count(), naam).toBeGreaterThanOrEqual(8);
        expect(await blad.locator('[data-ht="grens-open"]').textContent(), naam).toContain('Erfgrens');
        expect(await p.locator('#uitleg').textContent(), naam).toContain('Sleep de groene rand');
        const g0 = await grens();
        const m0 = maat(g0);
        const v = await vinger(p);
        await v.log();

        // De rechterrand 10 m naar rechts, met een vinger, zonder herladen.
        await v.veeg([m0.u + m0.b, m0.v + m0.d / 2], [m0.u + m0.b + 10, m0.v + m0.d / 2]);
        expect(await v.log(), naam).toBe('pointerdown pointerup');
        const g1 = await grens();
        expect(maat(g1).b, naam).toBeCloseTo(m0.b + 10, 0);
        expect(g1.bron, naam).toBe('eigen');
        expect(geladen, naam).toBe(1);
        await bewaard();
        expect(layoutStore.current?.erfGrens?.bron, naam).toBe('eigen');
        expect(layoutStore.current?.erfGrens?.punten.length, naam).toBe(4);

        // Een hoek in het nieuwe stuk naar binnen: een L met zes hoeken.
        const [u1, v1] = [m0.u + m0.b + 10, m0.v + m0.d];
        await v.veeg([u1, v1], [u1 - 4, v1 - 4]);
        expect((await grens()).punten.length, naam).toBe(6);

        // Over het huis heen kan niet: de grens stopt ervoor, het huis blijft binnen.
        const huis = await p.evaluate<{ x0: number; y0: number; x1: number; y1: number }>(`(() => { const t = window.tekenaar; const v = t.vloer(); const id = Object.entries(v.ruimtes).find(([, r]) => r.kamer === '@huis')[0]; const m = t.maten()[id]; return { x0: (m.x0 - t.MARGE) / 10, y0: (m.y0 - t.MARGE) / 10, x1: (m.x1 - t.MARGE) / 10, y1: (m.y1 - t.MARGE) / 10 }; })()`);
        await v.veeg([m0.u, m0.v], [(huis.x0 + huis.x1) / 2, (huis.y0 + huis.y1) / 2]);
        const binnen = await p.evaluate<boolean>(`(() => { const g = window.tekenaar.st.grens.punten; return [[${huis.x0 + 0.05}, ${huis.y0 + 0.05}], [${huis.x1 - 0.05}, ${huis.y0 + 0.05}], [${huis.x0 + 0.05}, ${huis.y1 - 0.05}], [${huis.x1 - 0.05}, ${huis.y1 - 0.05}]].every((q) => window.erfGrens.binnen(g, q)); })()`);
        expect(binnen, naam).toBe(true);

        // Een vak in het nieuwe stuk; dan het leeg vel: het vak blijft staan, grijs, met Grens eromheen en Weghalen.
        const vakken = () => p.evaluate<number>('Object.keys(window.tekenaar.vloer().ruimtes).length');
        const zonderVak = await vakken();
        await v.veeg([u1 - 8, m0.v + 3], [u1 - 4, m0.v + 7]);
        await p.evaluate('window.tekenaar.kies(null)');
        const metVak = await vakken();
        expect(metVak, naam).toBe(zonderVak + 1);
        await blad.locator('[data-ht="grens-open"]').click();
        await blad.locator('[data-ht="grens-kies"][data-waarde="leeg"]').click();
        expect((await grens()).bron, naam).toBe('leeg');
        expect(await vakken(), naam).toBe(metVak);
        expect(await blad.textContent(), naam).toContain('Buiten de erfgrens');
        expect(await blad.textContent(), naam).toMatch(/Vak zonder naam 1[5-7] m²/);
        expect(await p.locator('#tekening .ht-buiten-grens').count(), naam).toBe(1);
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1 && document.documentElement.scrollHeight <= innerHeight; })()`), naam).toBe(true);
        // Grens eromheen: alles valt weer binnen.
        await blad.locator('[data-ht="grens-om"]').click();
        expect((await grens()).bron, naam).toBe('eigen');
        expect(await p.locator('#tekening .ht-buiten-grens').count(), naam).toBe(0);
        // Stap terug: weer het leeg vel; Weghalen haalt het vak weg, het huis blijft.
        await p.evaluate('window.tekenaar.terug()');
        expect((await grens()).bron, naam).toBe('leeg');
        await blad.locator('[data-ht="grens-weg"]').click();
        expect(await vakken(), naam).toBe(metVak - 1);
        expect(await p.evaluate<boolean>(`Object.values(window.tekenaar.vloer().ruimtes).some((r) => r.kamer === '@huis')`), naam).toBe(true);
        await bewaard();
        expect(layoutStore.current?.erfGrens?.bron, naam).toBe('leeg');
        expect(geladen, naam).toBe(1);
        expect(fouten, naam).toEqual([]);
      } finally {
        if (was) await layoutStore.save(was);
        await context.close();
      }
    }
  }, 90_000);

  /*
   * Het huis van opzij bij Dak (besluit 362): bij een scheef dak ligt de goot
   * aan één kant lager. De lijn van een plafond of vloer en het vak van de
   * vliering blijven dan onder het dak, aan welke kant die goot ook ligt.
   */
  it('houdt bij Dak de plafonds en de vliering onder het schuine dak (besluit 362)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    await p.goto(`${baseUrl}/jehuis.html#bg/dak`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #blad')?.textContent`);
    // [breed, waar de nok ligt, goot links of voor, goot rechts of achter, nok, hoogte van de twee etages]
    const daken: [number, number, number, number, number, [number, number]][] = [
      [6.8, 3.2, 5.3, 5, 6.9, [2.7, 2.7]],
      [6.8, 3.6, 5, 5.3, 6.9, [2.7, 2.7]],
      [8, 4, 5.4, 5.4, 8, [2.7, 2.7]],
      // Een lang achterdak: ook de vloer van de 1e verdieping steekt eronderuit.
      [10, 3, 5.4, 1.9, 8, [2.7, 2.7]],
      [10, 7, 1.9, 5.4, 8, [2.7, 2.7]],
      [10, 5, 2, 2, 8, [2.7, 2.7]],
      // Een lessenaar, met de hoge kant rechts of links.
      [6, 6, 4, 6, 6, [2.7, 2.7]],
      [6, 0, 6, 4, 6, [2.7, 2.7]],
      // De goot boven het plafond, aan een kant of allebei.
      [7, 3.5, 6, 5, 8, [2.6, 2.6]],
      [7, 3.5, 6, 6, 8, [2.6, 2.6]],
      // De goot precies op het plafond.
      [7, 3.5, 5.2, 4, 7, [2.6, 2.6]],
    ];
    for (const [B, H] of [[690, 690], [358, 348]] as const) {
      for (const [lc, naar0, g0, g1, nok, [boven, onder]] of daken) {
        for (const soort of ['vliering', 'dicht']) {
          const geval = `${B} ${soort} ${JSON.stringify([lc, naar0, g0, g1, nok])}`;
          const { lijnen, vak, nan } = await p.evaluate<{ lijnen: number[][]; vak: number[][]; nan: boolean }>(`(() => {
            const etages = [{ id: 'e1', naam: '1e', hoogte: ${boven} }, { id: 'bg', naam: 'Begane grond', hoogte: ${onder} }];
            const m = { b: {}, langs: false, a0: 0, la: 8, c0: 0, lc: ${lc}, naar: [${naar0}, ${lc - naar0}], goot: [${g0}, ${g1}], nok: ${nok} };
            const t = Object.create(window.tekenaar, {
              dakMaat: { value: () => m },
              vloerHoogte: { value: (id) => (id === 'e1' ? ${onder} : 0) },
              huis: { value: { ...window.tekenaar.huis, etages, beneden: 'bg', onderDak: { soort: '${soort}', hoogteM: 1.6, luik: null } } },
            });
            const svg = window.htBlad.dakDoorsnede(t, ${B}, ${H});
            const doos = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + svg + '</svg>', 'image/svg+xml');
            // Terug van pixels naar meters, met dezelfde schaal als de tekening.
            const rand = ${B} >= 600 ? 3.2 : 2.4;
            const k = Math.min((${B} - 40) / (m.lc + 2 * rand), (${H} - 90) / (m.nok + 0.8));
            const x0 = (${B} - m.lc * k) / 2;
            const y0 = Math.min(${H} - 40, (${H} + m.nok * k) / 2 + 10);
            const punt = (x, y) => [(x - x0) / k, (y0 - y) / k];
            const lijnen = [...doos.querySelectorAll('.ht-plafond')].flatMap((l) => [punt(+l.getAttribute('x1'), +l.getAttribute('y1')), punt(+l.getAttribute('x2'), +l.getAttribute('y2'))]);
            const d = doos.querySelector('.ht-vlieringvak')?.getAttribute('d') ?? '';
            const vak = [...d.matchAll(/[ML](-?[\\d.]+) (-?[\\d.]+)/g)].map((q) => punt(+q[1], +q[2]));
            return { lijnen, vak, nan: svg.includes('NaN') || svg.includes('Infinity') };
          })()`);
          const dak = (c: number) => (c <= naar0 && naar0 > 0 ? g0 + ((nok - g0) * c) / naar0 : g1 + ((nok - g1) * (lc - c)) / Math.max(0.01, lc - naar0));
          expect(nan, geval).toBe(false);
          expect(lijnen.length, geval).toBe(4);
          // Elk eind ligt tussen de muren en onder het dak. Een centimeter of drie is afronding.
          for (const [c, z] of [...lijnen, ...vak] as [number, number][]) {
            expect(c, geval).toBeGreaterThan(-0.03);
            expect(c, geval).toBeLessThan(lc + 0.03);
            expect(z, `${geval}: ${c.toFixed(2)} m opzij, ${z.toFixed(2)} m hoog`).toBeLessThan(dak(Math.max(0, Math.min(lc, c))) + 0.05);
          }
          // Een lijn loopt door tot de muur of tot het dak, en stopt niet eerder.
          for (const [c, z] of lijnen as [number, number][]) expect(Math.min(c, lc - c) < 0.03 || Math.abs(dak(c) - z) < 0.05, geval).toBe(true);
          if (soort === 'dicht') expect(vak, geval).toEqual([]);
          else {
            // De vliering ligt helemaal boven het plafond, tot in de nok.
            const plafond = Math.min(Math.max(g0, g1), onder + boven);
            expect(Math.min(...vak.map((q) => q[1]!)), geval).toBeGreaterThan(plafond - 0.05);
            expect(Math.max(...vak.map((q) => q[1]!)), geval).toBeCloseTo(nok, 1);
          }
        }
      }
    }
    await context.close();
  }, 60_000);

  /*
   * Je huis › Dak (besluit 362): een zolder, een vliering of niets. Bij een vliering het huis van opzij, met de hoogte
   * in de nok, het luik en een apparaat dat er staat. Wat je net tekende, blijft bewaard als je daarna iets kiest.
   */
  it('laat bij Je huis kiezen wat er onder het dak is, en houdt wat je net tekende (besluit 362)', async () => {
    const was = layoutStore.current;
    const conn0 = connStore.current;
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const nu = () => layoutStore.current;
      const blad = p.locator(`${kant} #blad`);
      const klaar = () => p.waitForFunction(`window.tekenaar && document.querySelector('${kant} #blad')?.textContent`);
      try {
        // Zonder kaart en zonder tekening is het het Standaardhuis, zonder Dak (stap 5): hier Zelf tekenen.
        await layoutStore.save({ ...proposeLayout(exampleSite, houseRegisters, houseStates), manier: 'zelf' });
        await p.goto(`${baseUrl}/jehuis.html#e2/dak`);
        await klaar();
        // De zolder uit het voorbeeldhuis: de plattegrond met de dakkapel.
        expect(await blad.locator('[data-actie="onderdak"][data-waarde="zolder"]').getAttribute('aria-pressed'), naam).toBe('true');
        expect(await blad.locator('[data-ht="kapel-erbij"]').count(), naam).toBe(1);

        // Eerst tekenen, en meteen kiezen: de tekening blijft.
        await p.evaluate(`(() => { const t = window.tekenaar; const id = Number(Object.keys(t.vloer().ruimtes)[0]); t.noem(id, { naam: 'Proefvak', soort: 'berging' }); t.kies(null); })()`);
        await blad.locator('[data-actie="onderdak"][data-waarde="vliering"]').click();
        await expect.poll(() => nu()?.dak, { message: naam, timeout: 5_000 }).toBe('vliering');
        expect(JSON.stringify(nu()?.plattegrond ?? {}), naam).toContain('Proefvak');

        // Het huis van opzij, met de hoogte in de nok en een dun laagje in de etages.
        const tekening = p.locator(`${kant} #tekening`);
        await expect.poll(() => tekening.textContent(), { message: naam, timeout: 5_000 }).toContain('Vliering');
        expect(await p.locator(`${kant} .hm-straat`).isVisible(), naam).toBe(false);
        // De vliering staat bij Dak in de etages, als naam: een tik verandert niet van tab (stap 4).
        expect(await p.locator(`${kant} .ht-laag.vliering, ${kant} .tk-vliering`).first().textContent(), naam).toContain('Vliering');
        expect(await blad.locator('[data-ht="kapel-erbij"]').count(), naam).toBe(0);
        const hoogte = blad.locator('.ht-stapper b');
        const voor = Number((await hoogte.textContent())!.replace(' m', '').replace(',', '.'));
        await blad.locator('[data-actie="vliering-hoogte"]').first().click();
        await expect.poll(() => nu()?.vliering?.hoogteM, { message: naam, timeout: 5_000 }).toBeCloseTo(voor - 0.1, 5);
        await expect.poll(() => hoogte.textContent(), { message: naam, timeout: 5_000 }).toBe(`${String(Math.round((voor - 0.1) * 10) / 10).replace('.', ',')} m`);
        await blad.locator('[data-ht-ix="vliering-luik"]').selectOption({ index: 1 });
        await expect.poll(() => nu()?.vliering?.luik, { message: naam, timeout: 5_000 }).toBeTruthy();
        await expect.poll(() => tekening.textContent(), { message: naam, timeout: 5_000 }).toContain('luik');
        if (kant === '#wand') expect(await p.evaluate(`(() => { const b = document.querySelector('#wand #blad'); return b.scrollHeight <= b.clientHeight + 1; })()`), naam).toBe(true);
        expect(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), naam).toBe(true);

        // Een apparaat op de vliering: in het blad van het dak, niet in de tekening; een kamer kiezen haalt het eraf.
        await p.evaluate(`(() => { const t = window.tekenaar; const a = t.st.apparaten.find((x) => x.soort === 'licht'); t.zetStand('apparaten'); t.kies({ soort: 'apparaat', id: a.id }); window.proefApp = a.id; })()`);
        await blad.locator('[data-ht="app-waar"]').click();
        await blad.locator('[data-actie="app-vliering"]').click();
        const app = await p.evaluate<string>('window.proefApp');
        await expect.poll(() => nu()?.apparaten[app]?.vliering, { message: naam, timeout: 5_000 }).toBe(true);
        await expect.poll(() => p.evaluate('window.tekenaar.st.apparaten.find((a) => a.id === window.proefApp).vliering === true'), { message: naam, timeout: 5_000 }).toBe(true);
        expect(await p.evaluate('window.tekenaar.apparaatPunten().some((q) => q.a.id === window.proefApp)'), naam).toBe(false);
        await p.evaluate(`window.tekenaar.zetStand('dak')`);
        await blad.locator('[data-ht="naar-app"]').click();
        expect(await blad.textContent(), naam).toContain('op de vliering');
        await p.evaluate(`(() => { const t = window.tekenaar; t.zetApparaat(window.proefApp, t.huis.kamers.find((k) => k.etage === 'bg').id, null); })()`);
        await expect.poll(() => nu()?.apparaten[app]?.vliering, { message: naam, timeout: 10_000 }).toBeUndefined();

        // Niets eronder: geen hoogte, geen luik, en het is geen plat dak.
        await p.evaluate(`window.tekenaar.zetStand('dak')`);
        await blad.locator('[data-actie="onderdak"][data-waarde="dicht"]').click();
        await expect.poll(() => nu()?.dak, { message: naam, timeout: 5_000 }).toBe('dicht');
        await expect.poll(() => blad.locator('.ht-stapper, [data-ht-ix="vliering-luik"]').count(), { message: naam, timeout: 5_000 }).toBe(0);
        expect(await p.evaluate('!!window.tekenaar.dakMaat()'), naam).toBe(true);

        // En terug naar een zolder: de bovenste etage ligt weer onder het dak.
        await blad.locator('[data-actie="onderdak"][data-waarde="zolder"]').click();
        await expect.poll(() => nu()?.dak, { message: naam, timeout: 5_000 }).toBe('e2');
        expect(fouten, naam).toEqual([]);
      } finally {
        await context.close();
        if (was) await layoutStore.save(was);
        if (conn0) await connStore.save(conn0);
      }
    }
  }, 90_000);

  /*
   * Onder het dak (besluit 362): ligt de bovenste etage er niet onder, dan heeft hij een plafond en is het dak
   * dicht. Een zolder houdt zijn glazen dak. Uit alle hoeken bekeken, want een dakvlak dat net van je af kijkt, hoort
   * bij een dicht dak voor de muren te liggen.
   */
  it('tekent een dicht dak boven een etage die niet onder het dak ligt, en glas boven een zolder (besluit 362)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
    await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('#wand #tekening [data-l="vlak"] path')`);
    const uit = await p.evaluate<{ hoek: number; zolder: number; vliering: number; dicht: number }[]>(`(() => {
      const t = window.tekenaar;
      const boven = t.huis.etages.find((e) => !e.buiten);
      const was = boven.dak;
      // Glas: de streepjes van het glazen dak. Dicht: de vulling van een dakvlak of puntgevel met de rand van een dicht dak.
      const glas = (s) => (s.match(/stroke="#9fd8ff" stroke-opacity="0.4"/g) ?? []).length;
      const vol = (s) => (s.match(/fill="#(3b4a66|34425c|2d3d57)" stroke="rgb\\(13 26 48 \\/ 0.6\\)"/g) ?? []).length;
      const lijst = [];
      for (const hoek of [-60, -28, 0, 28, 60, 120, 200]) {
        boven.dak = true;
        const zolder = window.huisMaat.teken(t, 700, 560, { hoek }).svg;
        boven.dak = false;
        const vliering = window.huisMaat.teken(t, 700, 560, { hoek }).svg;
        lijst.push({ hoek, zolder: glas(zolder), vliering: glas(vliering), dicht: vol(vliering) - vol(zolder) });
      }
      boven.dak = was;
      return lijst;
    })()`);
    for (const x of uit) {
      expect(x.zolder, `zolder vanaf ${x.hoek}°`).toBeGreaterThan(0);
      expect(x.vliering, `vliering vanaf ${x.hoek}°`).toBe(0);
      expect(x.dicht, `vliering vanaf ${x.hoek}°`).toBeGreaterThan(0);
    }
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Een berging midden in een zijkant maakt alleen zijn eigen stuk buitenmuur dicht, niet de hele zijkant: de muur
   * liep langs het hele huis, en de ruimte in het midden van die lijn besliste voor alle stukken (proefhuis, Thuis).
   */
  it('maakt bij een berging midden in een zijkant alleen dat stuk buitenmuur dicht', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
    await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('#wand #tekening [data-l="vlak"] path')`);
    const uit = await p.evaluate<{ kant: string; dicht: number; stukken: number }[]>(`(() => {
      const t = window.tekenaar;
      const K = window.htVloer;
      const v = t.st.vloeren[t.huis.beneden ?? t.huis.etages.at(-1).id];
      const tel = (s) => (s.match(/fill="#(3a4656|2f3a48)"/g) ?? []).length;
      const binnen = [...v.cel.keys()].filter((i) => v.cel[i] !== K.BUITEN);
      const xs = binnen.map((i) => i % v.W);
      const ys = binnen.map((i) => Math.floor(i / v.W));
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const [mx, my] = [Math.floor((x0 + x1) / 2), Math.floor((y0 + y1) / 2)];
      const was = v.cel.slice();
      const id = Math.max(...Object.keys(v.ruimtes).map(Number)) + 1;
      const lijst = [];
      for (const [kant, bx0, bx1, by0, by1, lang] of [['links', x0, x0 + 19, my - 10, my + 10, y1 - y0], ['rechts', x1 - 19, x1, my - 10, my + 10, y1 - y0], ['voor', mx - 10, mx + 10, y0, y0 + 19, x1 - x0], ['achter', mx - 10, mx + 10, y1 - 19, y1, x1 - x0]]) {
        for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (v.cel[y * v.W + x] !== K.BUITEN) v.cel[y * v.W + x] = id;
        v.ruimtes[id] = { naam: 'Berging', soort: 'berging' };
        lijst.push({ kant, dicht: tel(window.huisMaat.teken(t, 700, 560, {}).svg), stukken: Math.ceil(lang / 20) });
        for (let i = 0; i < was.length; i++) v.cel[i] = was[i];
        delete v.ruimtes[id];
      }
      return lijst;
    })()`);
    for (const x of uit) {
      // Hooguit de twee stukken van 2 meter waar de berging tegenaan ligt, nooit de hele zijkant (die is langer).
      expect(x.stukken, `zijkant ${x.kant}`).toBeGreaterThan(2);
      expect(x.dicht, `zijkant ${x.kant}`).toBeLessThanOrEqual(2);
    }
    expect(uit.some((x) => x.dicht > 0)).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De regen op het getekende huis valt (ronde Energie, december 2026): eerst schudde hij 18 px heen en weer en leek hij
   * stil te staan, en op de telefoon stond hij helemaal stil. Nu schuift hij een hele hoogte omlaag, naadloos; stil
   * alleen bij rust (het always-on display).
   */
  it('laat de regen op het getekende huis vallen, ook op de telefoon, en stil bij rust', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
    await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('#wand #tekening [data-l="vlak"] path')`);
    const uit = await p.evaluate<Record<string, string | null>>(`(() => {
      const t = window.tekenaar;
      const val = (o) => {
        const m = window.huisMaat.teken(t, 700, 560, { hoek: -58, ...o }).svg.match(/<g pointer-events="none">(?:(?!<\\/g>).)*?<animateTransform[^>]*values="0 0;([-0-9]+) ([0-9]+)"/s);
        return m ? m[1] + ' ' + m[2] : null;
      };
      return { regen: val({ weer: 'regen' }), sneeuw: val({ weer: 'sneeuw' }), tel: val({ weer: 'regen', stil: true, weerBeweegt: true }), rust: val({ weer: 'regen', stil: true }) };
    })()`);
    // 85% van 560 is 476: een hele hoogte omlaag, schuin zoals het streepje.
    expect(uit.regen).toBe('-143 476');
    expect(uit.sneeuw).toBe('-48 476');
    expect(uit.tel).toBe('-143 476');
    expect(uit.rust).toBeNull();
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Draaien en regen lichter (versie 0.309.1). Op Thuis valt de regen in een eigen laag boven de tekening (`weerApart`):
   * dan staat hij niet in de tekening maar komt hij apart terug, met dezelfde val; stil weer blijft in de tekening. En de
   * ruimtes van een vloer worden bewaard, maar een vloer die ter plekke verandert (Je huis) telt meteen als een andere.
   */
  it('geeft de regen apart voor een eigen laag, en bewaart de ruimtes van een vloer tot hij verandert', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
    await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('#wand #tekening [data-l="vlak"] path')`);
    const uit = await p.evaluate<Record<string, unknown>>(`(() => {
      const t = window.tekenaar;
      const H = window.htVloer;
      const apart = window.huisMaat.teken(t, 700, 560, { hoek: -58, weer: 'regen', weerApart: true });
      const rust = window.huisMaat.teken(t, 700, 560, { hoek: -58, weer: 'regen', weerApart: true, stil: true });
      const v = Object.values(t.st.vloeren)[0];
      const eerst = H.matenBewaard(v);
      const nogEens = H.matenBewaard(v);
      // Eén ruitje van een ruimte wordt buiten, ter plekke, zoals Je huis een vloer aanpast.
      const i = v.cel.findIndex((c) => c !== H.BUITEN);
      const was = v.cel[i];
      v.cel[i] = H.BUITEN;
      const anders = H.matenBewaard(v);
      const klopt = JSON.stringify(anders) === JSON.stringify(H.maten(v));
      v.cel[i] = was;
      return {
        regen: apart.regen ? apart.regen.dx + ' ' + apart.regen.dy : null,
        druppels: apart.regen ? (apart.regen.svg.match(/<path /g) ?? []).length : 0,
        inTekening: /animateTransform/.test(apart.svg),
        rustApart: rust.regen ?? null,
        rustStil: /<g pointer-events="none"><path/.test(rust.svg) && !/animateTransform/.test(rust.svg),
        zelfde: eerst === nogEens,
        nieuw: anders !== eerst,
        klopt,
        terug: H.matenBewaard(v) === eerst,
      };
    })()`);
    expect(uit.regen).toBe('-143 476');
    expect(uit.druppels).toBe(140);
    expect(uit.inTekening).toBe(false);
    expect(uit.rustApart).toBeNull();
    expect(uit.rustStil).toBe(true);
    expect(uit.zelfde).toBe(true);
    expect(uit.nieuw).toBe(true);
    expect(uit.klopt).toBe(true);
    expect(uit.terug).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * De zon op Thuis (besluit 410): zolang hij onder de horizon staat geen zon en geen bundel licht, alleen de boog met de
   * halve zonnen. Staat hij op, dan een bundel die zwakker is vlak na opkomst. En de boog blijft onder de kop
   * (`boogTop`): ook een decemberzon met de boog boven het dak gaat niet in de tekst erboven.
   */
  it('tekent geen zon onder de horizon en houdt de zonneboog onder de kop', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
    await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('#wand #tekening [data-l="vlak"] path')`);
    const uit = await p.evaluate<Record<string, unknown>>(`(() => {
      const t = window.tekenaar;
      // Een baan zoals op 19 december: op in het zuidoosten, hooguit 14,7 graden, onder in het zuidwesten.
      const baan = Array.from({ length: 49 }, (_, i) => ({ az: 128 + (104 * i) / 48, el: 14.7 * Math.sin((Math.PI * i) / 48), t: i }));
      const teken = (nu, extra = {}) => window.huisMaat.teken(t, 390, 330, { hoek: -58, boogVrij: true, zonBoog: { nu, baan, voorDeg: 97 }, ...extra }).svg;
      const onder = teken({ az: 128, el: -1.5 });
      const laag = teken({ az: 140, el: 5 });
      const hoog = teken({ az: 180, el: 14.7 });
      const ys = (svg) => [...svg.matchAll(/<path d="M([-0-9.]+) ([-0-9.]+)L([-0-9.]+) ([-0-9.]+)"[^>]*stroke-dasharray="3 4"/g)].flatMap((m) => [Number(m[2]), Number(m[4])]);
      const kop = ys(teken({ az: 180, el: 14.7 }, { boogTop: 40 }));
      const sterkte = (svg) => Number(svg.match(/id="hm-bundel"[^>]*><stop offset="0" stop-color="#ffd27a" stop-opacity="([0-9.]+)"/)?.[1]);
      return {
        boogOnder: ys(onder).length > 0,
        bundelOnder: onder.includes('hm-bundel'),
        laag: sterkte(laag),
        hoog: sterkte(hoog),
        kopStukken: kop.length,
        kopTop: Math.min(...kop),
      };
    })()`);
    expect(uit.boogOnder).toBe(true);
    expect(uit.bundelOnder).toBe(false);
    expect(uit.laag).toBeCloseTo(0.13, 2);
    expect(uit.hoog).toBeCloseTo(0.32, 2);
    expect(uit.kopStukken).toBeGreaterThan(10);
    // Met een kop op 40 punten blijft de boog eronder (zonder kop, op de wand, blijft hij zoals hij was).
    expect(uit.kopTop).toBeGreaterThanOrEqual(39.5);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  /*
   * Je huis, stap 5 (Huis): het huis zoals getekend (sinds 23 november 2026 kit/huis-maat.js, zoals op Thuis). Opzij slepen met
   * een nagebootste vinger draait het (alleen pointerdown en pointerup, en er
   * komt niets bij de tekening), Dicht zet het dak erop, en een etage
   * aantikken zet die weer open. De wand schuift niet.
   */
  it('draait bij Je huis het huis in 3D met een vinger, dicht met het dak en een etage open (besluit 308)', async () => {
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const kant = breed < 600 ? '#tel' : '#wand';
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: breed < 600, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.goto(`${baseUrl}/jehuis.html#bg/huis`);
      await p.waitForFunction(`window.tekenaar && window.huisMaat && document.querySelector('${kant} #tekening [data-l="vlak"] path')`);
      expect(await p.locator(`${kant} [data-stand="huis"]`).getAttribute('aria-pressed'), naam).toBe('true');
      expect(await p.evaluate('window.tekenaar.st.dicht'), naam).toBe(false);
      // Open: de begane grond getekend (het proefhuis heeft daar nog geen kamers, dus geen namen); de maten van het dak in het blad.
      expect(await p.locator(`${kant} #tekening [data-l="vlak"] path`).count(), naam).toBeGreaterThan(20);
      expect(await p.locator(`${kant} #blad`).textContent(), naam).toMatch(/nok \d+,\d m/);
      if (kant === '#wand') expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), naam).toBe(true);
      // Opzij slepen draait het huis; de tekening blijft zoals hij was.
      const voor = await p.evaluate<string>('JSON.stringify(window.tekenaar.st.vloeren)');
      const hoek = await p.evaluate<number>('window.tekenaar.st.hoek');
      const r = (await p.locator(`${kant} #tekening`).boundingBox())!;
      await p.locator(`${kant} #tekening`).scrollIntoViewIfNeeded();
      const b2 = (await p.locator(`${kant} #tekening`).boundingBox())!;
      const v = await vinger(p);
      await v.log();
      const cdp = await context.newCDPSession(p);
      const [x0, y0] = [b2.x + b2.width * 0.35, b2.y + b2.height / 2];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let j = 1; j <= 12; j++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (r.width * 0.3 * j) / 12, y: y0 }] });
        await p.waitForTimeout(16);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect(await v.log(), naam).toBe('pointerdown pointerup');
      expect(await p.evaluate<number>('window.tekenaar.st.hoek'), naam).toBeGreaterThan(hoek);
      expect(await p.evaluate<string>('JSON.stringify(window.tekenaar.st.vloeren)'), naam).toBe(voor);
      // Dicht: het dak erop; een andere etage aantikken zet die open.
      await p.locator(`${kant} [data-ht="dicht"][data-d="1"]`).click();
      expect(await p.evaluate('window.tekenaar.st.dicht'), naam).toBe(true);
      const andere = await p.evaluate<string>(`window.tekenaar.huis.etages.find((e) => e.id !== 'bg').id`);
      if (kant === '#wand') await p.locator(`#wand [data-etage="${andere}"]`).click();
      else await p.locator(`#tel [data-etage-kies="${andere}"]`).click();
      expect(await p.evaluate('window.tekenaar.st.dicht'), naam).toBe(false);
      expect(await p.evaluate('location.hash'), naam).toBe(`#${andere}/huis`);
      expect(fouten, naam).toEqual([]);
      await context.close();
    }
  }, 90_000);

  /*
   * Het huis zoals getekend (de nieuwe tekenaar, 21 november 2026, stap f): met
   * een tekening in Je huis tekent Thuis het huis uit kit/huis-maat.js als het
   * bij Weergave aan staat. Een tik met een vinger op een kamer opent die kamer,
   * de kamer tekent zijn etage met de kamer opgelicht, de telefoon tekent het
   * huis dichtbij, en in het Engels staat er geen kale tekstsleutel. Zonder
   * tekening blijft het poppenhuis.
   */
  it('tekent het huis zoals getekend op Thuis, een kamer en de telefoon, en opent een kamer met een tik (stap f)', async () => {
    const voor = layoutStore.current;
    const zet = (aan: boolean) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', weergave: { getekend: aan } }) });
    try {
      if (voor?.plattegrond) {
        const { plattegrond: _weg, ...zonder } = voor;
        await layoutStore.save(zonder);
      }
      expect((await zet(true)).status).toBe(200);
      // Zonder tekening: het poppenhuis.
      {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        await p.goto(`${baseUrl}/thuis.html`);
        await p.waitForFunction(`document.querySelector('#podium-wand svg')`);
        await p.waitForTimeout(1500);
        expect(await p.locator('#podium-wand [id^="hm-"]').count()).toBe(0);
        await context.close();
      }
      // Een begin-indeling op elke etage binnen, zoals een bewoner die in Je huis kiest.
      {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
        const etages = await p.evaluate<string[]>(`window.tekenaar.huis.etages.filter((e) => !e.buiten).map((e) => e.id)`);
        for (const e of etages) {
          await p.evaluate(`window.tekenaar.zetEtage(${JSON.stringify(e)})`);
          if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) await p.locator('#wand [data-ht="indeling"]').first().click();
          await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
        }
        await expect.poll(() => p.locator('#wand [data-bewaard]').textContent(), { timeout: 10_000 }).toBe('Bewaard');
        await context.close();
      }
      for (const [naam, breed, hoog, taal] of [['wand', 1280, 800, 'nl'], ['telefoon', 390, 844, 'nl'], ['wand in het Engels', 1280, 800, 'en']] as const) {
        const tel = breed < 600;
        const podium = tel ? '#podium-tel' : '#podium-wand';
        const context = await browser.newContext({ viewport: { width: breed, height: hoog }, hasTouch: true, isMobile: tel, timezoneId: 'UTC', locale: taal === 'en' ? 'en-GB' : 'nl-NL' });
        await context.addInitScript((t) => localStorage.setItem('sc-taal', t), taal);
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await p.goto(`${baseUrl}/thuis.html`);
        await p.waitForFunction(`!!document.querySelector('${podium} [id^="hm-"]') && !!document.querySelector('${podium} .sc-tik[data-kamer]')`, undefined, { timeout: 20_000 });
        // Geen kale tekstsleutels in de tekening, en de wand schuift niet.
        expect(await p.locator(podium).textContent(), naam).not.toMatch(/\b(ht|thuis|eigen)\.[a-z]/);
        if (!tel) expect(await p.evaluate(`(() => { const m = document.querySelector('#wand main'); return !m || (m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1); })()`), naam).toBe(true);
        // Elk apparaat heeft een plek in de tekening, ook onder een schuin dak (22 november 2026).
        expect(await p.evaluate('window.huisThuis.overgeslagen'), naam).toEqual([]);
        // Een plek waar de tik bij een kamer binnen hoort, en daar met een vinger tikken.
        const plek = await p.evaluate<{ x: number; y: number; kamer: string } | null>(`(() => {
          for (const el of document.querySelectorAll('${podium} .sc-tik[data-kamer]')) {
            if (el.dataset.zone) continue;
            el.scrollIntoView({ block: 'center' });
            const r = el.getBoundingClientRect();
            for (let i = 0; i < 81; i++) {
              const x = r.left + r.width * (0.1 + 0.1 * (i % 9)), y = r.top + r.height * (0.1 + 0.1 * Math.floor(i / 9));
              const top = document.elementFromPoint(x, y);
              if (top === el) return { x, y, kamer: el.dataset.kamer };
            }
          }
          return null;
        })()`);
        expect(plek, naam).not.toBeNull();
        const buiten = await p.evaluate<boolean>(`window.buitenBlad.isBuiten(${JSON.stringify(await (await fetch(`${baseUrl}/api/huis`)).json())}, ${JSON.stringify(plek!.kamer)})`);
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: plek!.x, y: plek!.y }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        if (buiten) {
          await expect.poll(() => p.evaluate(`[...document.querySelectorAll('[data-weer]')].some((b) => !b.hidden)`), { timeout: 5_000 }).toBe(true);
        } else {
          await p.waitForURL(`**/kamer.html#${encodeURIComponent(plek!.kamer)}`, { timeout: 10_000 });
          // De kamer: zijn etage, de kamer opgelicht (een rand om zijn vloer).
          await p.waitForFunction(`!!document.querySelector('${podium} [id^="hm-"]')`, undefined, { timeout: 20_000 });
          if (!tel) expect(await p.locator(`${podium} path[stroke="#bfe6ff"]`).count(), naam).toBeGreaterThan(0);
        }
        expect(fouten, naam).toEqual([]);
        await context.close();
      }
    } finally {
      // Terug naar de standaard (aan sinds 0.218.0).
      await zet(true);
      if (voor) await layoutStore.save(voor);
    }
  }, 150_000);

  /*
   * Kwaliteitsronde 3, blok 7c: het huis op Thuis met een vinger draaien. Na 20 seconden draait het terug naar de vaste
   * kant; met Huis blijft gedraaid bij Weergave blijft het staan zoals je het draaide.
   */
  it('draait het huis op Thuis na 20 seconden terug, behalve met Huis blijft gedraaid (blok 7c)', async () => {
    const voor = layoutStore.current;
    const zet = (w: Record<string, boolean>) => fetch(`${baseUrl}/api/voorkeuren`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plek: 'tel', weergave: w }) });
    try {
      expect((await zet({ getekend: true, blijftGedraaid: false })).status).toBe(200);
      // Een begin-indeling op elke etage binnen, zodat Thuis het huis zoals getekend toont (eerst zonder tekening).
      if (voor?.plattegrond) {
        const { plattegrond: _weg, ...zonder } = voor;
        await layoutStore.save(zonder);
      }
      await zonderBegin();
      {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
        const etages = await p.evaluate<string[]>(`window.tekenaar.huis.etages.filter((e) => !e.buiten).map((e) => e.id)`);
        for (const e of etages) {
          await p.evaluate(`window.tekenaar.zetEtage(${JSON.stringify(e)})`);
          if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) await p.locator('#wand [data-ht="indeling"]').first().click();
          await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
        }
        await expect.poll(() => p.locator('#wand [data-bewaard]').textContent(), { timeout: 10_000 }).toBe('Bewaard');
        await context.close();
      }
      for (const blijft of [false, true]) {
        expect((await zet({ blijftGedraaid: blijft })).status).toBe(200);
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        await p.clock.install();
        await p.goto(`${baseUrl}/thuis.html`);
        await p.waitForFunction(`!!document.querySelector('#podium-wand [id^="hm-"]') && !!document.querySelector('#podium-wand .sc-tik[data-kamer]')`, undefined, { timeout: 20_000 });
        // Waar het huis staat: de vorm van de eerste kamer om op te tikken (alleen de hoek verandert die).
        const vorm = () => p.evaluate<string>(`document.querySelector('#podium-wand .sc-tik[data-kamer]')?.getAttribute('d') ?? ''`);
        const recht = await vorm();
        const vak = (await p.locator('#podium-wand').boundingBox())!;
        const [x, y] = [vak.x + vak.width / 2, vak.y + vak.height * 0.6];
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 20, y }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.clock.runFor(200);
        await expect.poll(vorm, { message: `gedraaid (blijft ${blijft})` }).not.toBe(recht);
        // 20 seconden later, en de halve seconde van het terugdraaien.
        await p.clock.runFor(21_500);
        if (blijft) expect(await vorm(), 'blijft gedraaid').not.toBe(recht);
        else await expect.poll(vorm, { message: 'terug naar de vaste kant' }).toBe(recht);
        expect(fouten).toEqual([]);
        await context.close();
      }
    } finally {
      await zet({ blijftGedraaid: false });
      if (voor) await layoutStore.save(voor);
    }
  }, 120_000);

  /*
   * Kwaliteitsronde 3, blok 7e (besluit 394): een gordijn met zijn eigen tekening, opzij te slepen met een vinger; een
   * deur die openstaat als regel op Thuis en in het blad van de kamer; bij Apparaten springt het plaatje niet terug
   * zolang Home Assistant de nieuwe stand nog niet meldt (eerst na 8 tellen).
   */
  it('tekent een gordijn dat je opzij sleept, zegt welke deur openstaat, en houdt de stand vast bij Apparaten (blok 7e)', async () => {
    const echt = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const kamer = echt.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.id === 'cover.screen'))!;
    const nu = Date.UTC(2026, 11, 10, 17, 47);
    const deur = { id: 'binary_sensor.voordeur', naam: 'Voordeur', haNaam: 'Voordeur', soort: 'opening', stand: 'open', standCode: 'open', aan: true, helderheidPct: null, positiePct: null, actuatorId: null, zone: null, groepen: [], dimbaar: false, kleurtemp: false, meting: null, klimaat: null, meetKamer: false, opening: { soort: 'deur', open: true, sindsMs: nu - 7 * 60_000 } };
    // Alleen het huis zelf; andere adressen die met api/huis beginnen, blijven zoals ze zijn.
    const metGordijn = (h: HouseReport): HouseReport => (!(h as { etages?: unknown } | null)?.etages ? h : {
      ...h,
      etages: h.etages.map((e) => ({
        ...e,
        ruimtes: (e.ruimtes ?? []).map((r) =>
          r.id !== kamer.id
            ? r
            : { ...r, apparaten: [...r.apparaten.map((d) => (d.id !== 'cover.screen' ? d : { ...d, positiePct: 100, stand: 'open', standCode: 'open' as const, aan: false, scherm: { terugmelding: true, standKiezen: true, soort: 'gordijn' as const, opent: 'dubbel' as const } })), deur as unknown as (typeof r.apparaten)[number]] },
        ),
      })),
    });
    for (const [naam, breed, hoog] of [['wand', 1280, 800], ['telefoon', 390, 844]] as const) {
      const tel = breed < 600;
      const context = await browser.newContext({ viewport: { width: breed, height: hoog }, isMobile: tel, hasTouch: true, locale: 'nl-NL', timezoneId: 'UTC' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
      await context.route(`${baseUrl}/api/huis**`, async (route) => {
        const r = await route.fetch();
        return route.fulfill({ json: metGordijn((await r.json()) as HouseReport) });
      });
      const opdrachten: unknown[] = [];
      await context.route(`${baseUrl}/api/scherm`, (route) => {
        opdrachten.push(route.request().postDataJSON());
        return route.fulfill({ json: { ok: true } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      await p.clock.setFixedTime(new Date(nu));
      const zichtbaar = (sel: string) => p.locator(`${sel} >> visible=true`).first();
      try {
        // Thuis: een oranje regel boven het huis, naar de kamer met de deur.
        await p.goto(`${baseUrl}/thuis.html`);
        const regel = zichtbaar('[data-openstaat]');
        await regel.waitFor({ timeout: 10_000 });
        expect((await regel.innerText()).replace(/\s+/g, ' ').trim(), naam).toBe('Voordeur open · 7 min');
        expect(await regel.getAttribute('href'), naam).toBe(`kamer.html#${encodeURIComponent(kamer.id)}/binary_sensor.voordeur`);
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-7e-thuis-${naam}.png`) });
        // De kamer: Ramen en deuren, open eerst, met hoe lang al.
        await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(kamer.id)}`);
        await expect.poll(() => p.locator('body').innerText(), { timeout: 10_000, message: naam }).toContain('Ramen en deuren');
        expect(await p.locator('body').innerText(), naam).toContain('open · 7 min');
        // Het gordijn: zijn eigen tekening, de rand van de linkerhelft opzij slepen tot half dicht.
        await p.goto(`${baseUrl}/kamer.html#${encodeURIComponent(kamer.id)}/cover.screen`);
        const svg = zichtbaar('svg[data-zwsoort="gordijn"]');
        await svg.waitFor({ timeout: 10_000 });
        expect(await svg.getAttribute('data-schermsleep'), naam).toBe('cover.screen');
        expect(await p.locator('body').innerText(), naam).toContain('Sleep het gordijn opzij');
        // Op de telefoon schuift het blad omhoog: eerst in beeld, en wachten tot het stilstaat.
        await svg.scrollIntoViewIfNeeded();
        let b = (await svg.boundingBox())!;
        await expect
          .poll(async () => {
            const nu = (await svg.boundingBox())!;
            const stil = Math.abs(nu.y - b.y) < 0.5;
            b = nu;
            return stil;
          }, { timeout: 5_000, interval: 150, message: naam })
          .toBe(true);
        const punt = (x: number, y: number) => ({ x: b.x + (x / 300) * b.width, y: b.y + (y / 290) * b.height });
        const cdp = await context.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punt(62, 160)] });
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [punt(62 + (44 * i) / 6, 160)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect.poll(() => opdrachten.at(-1), { timeout: 5_000, message: naam }).toEqual({ id: 'cover.screen', actie: 'stand', standPct: 50 });
        // Home Assistant meldt nog open: het gordijn blijft op half staan.
        await expect.poll(() => zichtbaar('[data-scherm="stand:50"]').getAttribute('aria-pressed'), { timeout: 5_000, message: naam }).toBe('true');
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-7e-gordijn-${naam}.png`) });
        expect(fouten, naam).toEqual([]);
      } finally {
        await context.close();
      }

      // Apparaten: de kaart met de tekening van het gordijn, het blad met de keuzes, en een stand die blijft staan.
      const context2 = await browser.newContext({ viewport: { width: breed, height: hoog }, isMobile: tel, hasTouch: tel, locale: 'nl-NL', timezoneId: 'UTC' });
      await context2.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context2.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      await context2.addInitScript(() => {
        localStorage.setItem('sc-rondleiding-gezien', '2');
        localStorage.setItem('sc-apparaten-soort', 'zonwering');
      });
      await context2.route(`${baseUrl}/api/huis**`, async (route) => {
        const r = await route.fetch();
        return route.fulfill({ json: metGordijn((await r.json()) as HouseReport) });
      });
      const opdrachten2: unknown[] = [];
      await context2.route(`${baseUrl}/api/scherm`, (route) => {
        opdrachten2.push(route.request().postDataJSON());
        return route.fulfill({ json: { ok: true } });
      });
      const q = await context2.newPage();
      const fouten2: string[] = [];
      q.on('pageerror', (e) => fouten2.push(e.message));
      await q.clock.install({ time: nu });
      try {
        await q.goto(`${baseUrl}/apparaten.html`);
        const kaart = q.locator('.app.screen[data-scherm="cover.screen"] >> visible=true').first();
        await kaart.waitFor({ timeout: 10_000 });
        expect(await kaart.locator('svg[viewBox="0 0 300 290"]').count(), naam).toBe(1);
        expect(await kaart.innerText(), naam).toContain('dubbel');
        // Een gordijn schuift opzij: zijn schuif blijft liggend (besluit 414).
        expect(await kaart.locator('.schuif.staand').count(), naam).toBe(0);
        await kaart.locator('[data-schermschuif]').fill('30');
        await expect.poll(() => opdrachten2.at(-1), { timeout: 5_000, message: naam }).toEqual({ id: 'cover.screen', actie: 'stand', standPct: 70 });
        // Eerst sprong het plaatje na 8 tellen terug naar open; nu blijft het op 30% tot Home Assistant het meldt.
        await q.clock.runFor(10_000);
        await expect.poll(() => kaart.locator('[data-schermkort]').textContent(), { timeout: 5_000, message: naam }).toBe('30%');
        // Het blad: waar hij hangt, hoe hij opengaat en de soort.
        await kaart.locator('.kaartnaam').click();
        // De klok van de pagina staat stil: laat hem lopen terwijl het blad opent en de keuzes laadt.
        await expect
          .poll(async () => {
            await q.clock.runFor(400);
            return (await q.locator('body').innerText()).toLowerCase();
          }, { timeout: 8_000, message: naam })
          .toContain('hoe gaat hij open?');
        for (const zin of ['Dubbel', 'Naar links', 'Naar rechts', 'Rolluik', 'Rolgordijn']) expect(await q.locator('body').innerText(), naam).toContain(zin);
        if (process.env.HEMS_PAGE_SHOT) await q.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-7e-apparaten-${naam}.png`) });
        expect(fouten2, naam).toEqual([]);
      } finally {
        await context2.close();
      }
    }
  }, 120_000);

  /*
   * Het gekozen huis overal: de assistent, Inrichten (de stap en het welkom) en Zonnepanelen tekenen het huis zoals het
   * in Je huis getekend is, en het standaardhuis als dat gekozen is.
   */
  it('tekent het gekozen huis ook bij de assistent, Inrichten en Zonnepanelen, en het standaardhuis als je dat koos', async () => {
    const voor = layoutStore.current;
    try {
      // Een begin-indeling op elke etage binnen, zoals een bewoner die in Je huis kiest.
      {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        await p.goto(`${baseUrl}/jehuis.html#bg/kamers`);
        await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
        const etages = await p.evaluate<string[]>(`window.tekenaar.huis.etages.filter((e) => !e.buiten).map((e) => e.id)`);
        for (const e of etages) {
          await p.evaluate(`window.tekenaar.zetEtage(${JSON.stringify(e)})`);
          if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) await p.locator('#wand [data-ht="indeling"]').first().click();
          await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
        }
        await expect.poll(() => p.locator('#wand [data-bewaard]').textContent(), { timeout: 10_000 }).toBe('Bewaard');
        await context.close();
      }
      const getekend = layoutStore.current;
      const PLEKKEN = [
        { naam: 'de assistent', adres: 'assistent.html', podium: '#podium-wand' },
        { naam: 'Inrichten', adres: 'inrichten.html#jehuis', podium: '#wand [data-podium="wand"]' },
        { naam: 'het welkom', adres: 'inrichten.html#welkom', podium: '#wand [data-wk-podium]' },
        { naam: 'Zonnepanelen', adres: 'energie.html#panelen', podium: '#wand [data-pan-podium]', doe: `document.querySelector('#wand [data-dak-zicht="huis"]')?.click()` },
      ];
      for (const manier of ['zelf', 'standaard'] as const) {
        expect(await layoutStore.save({ ...getekend!, manier })).toMatchObject({ ok: true });
        for (const plek of PLEKKEN) {
          const wie = `${plek.naam} (${manier})`;
          const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
          await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
          await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
          const p = await context.newPage();
          const fouten: string[] = [];
          p.on('pageerror', (e) => fouten.push(e.message));
          await p.goto(`${baseUrl}/${plek.adres}`);
          if (plek.doe) {
            await p.waitForFunction(`!!document.querySelector('#wand [data-dak-zicht="huis"]')`, undefined, { timeout: 20_000 });
            await p.evaluate(plek.doe);
          }
          // Getekend: de tekenaar van Je huis (ids met hm-); het Standaardhuis: het standaardhuis (svg.sc-huis).
          const zoek = manier === 'zelf' ? `${plek.podium} [id^="hm-"]` : `${plek.podium} svg.sc-huis`;
          await p.waitForFunction(`!!document.querySelector(${JSON.stringify(zoek)})`, undefined, { timeout: 20_000 }).catch(() => {});
          expect(await p.locator(zoek).count(), wie).toBeGreaterThan(0);
          expect(await p.locator(manier === 'zelf' ? `${plek.podium} svg.sc-huis` : `${plek.podium} [id^="hm-"]`).count(), wie).toBe(0);
          expect(fouten, wie).toEqual([]);
          await context.close();
        }
      }
    } finally {
      if (voor) await layoutStore.save(voor);
    }
  }, 180_000);

  /*
   * Je huis, stap 6 (de telefoon en Engels af): alle vier de standen op de
   * telefoon in het Engels. Geen afgekapte tekst (de etagebalk heeft korte
   * namen), geen kale tekstsleutels, de maten van het huis in het blad, en de
   * toegankelijkheidscheck haalt hij.
   */
  it('laat Je huis op de telefoon in het Engels in alle standen heel zien (besluit 308)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'UTC', locale: 'en-GB' });
    await context.addInitScript(() => localStorage.setItem('sc-taal', 'en'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/jehuis.html#bg`);
    await p.waitForFunction(`window.tekenaar && document.querySelector('#tel #tekening [data-l="vlak"] g')`);
    if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) await p.locator('#tel [data-ht="indeling"]').first().click();
    // Stap 4: Erf is een tab, Bekijken een knop boven de kop (op de telefoon naast Instellingen).
    const namen = { vorm: 'Shape', kamers: 'Floors and rooms', erf: 'Plot', apparaten: 'Devices', huis: 'View' } as const;
    for (const [stand, knop] of Object.entries(namen)) {
      await p.locator(`#tel [data-stand="${stand}"]`).click();
      const k = p.locator(`#tel [data-stand="${stand}"]`);
      expect((await k.textContent())?.trim(), stand).toBe(knop);
      await p.waitForTimeout(400);
      // Niets afgekapt, geen sleutels in plaats van tekst.
      const kap = await p.evaluate<string[]>(`[...document.querySelectorAll('#tel *')].filter((e) => e.offsetParent && e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map((e) => e.textContent.trim())`);
      expect(kap, stand).toEqual([]);
      expect(await p.locator('#tel').innerText(), stand).not.toMatch(/\b(ht|jehuis)\.[a-zA-Z]+/);
      await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
      const fout = await p.evaluate(async () => {
        const axe = (globalThis as unknown as { axe: { run: (ctx: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
        const r = await axe.run('#tel', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
        return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
      });
      expect(fout, stand).toEqual([]);
    }
    // Het huis zoals getekend: de maten van nok en goot in het Engels, in het blad (sinds 23 november 2026).
    expect(await p.locator('#tel #blad').textContent(), 'maten').toMatch(/ridge \d+\.\d m/);
    expect(fouten).toEqual([]);
    await context.close();
  }, 90_000);
  /*
   * Je huis aangevuld (stap 3 van de kwaliteitsronde, 17 november 2026, schets
   * Wand-Huis-Aanvulling): wat eerst alleen bij Kamers en indeling kon. De naam
   * van een etage, wat er rond het huis is, de soort en de naam van een kamer, en
   * een apparaat verbergen en terughalen, alles bewaard in de indeling.
   */
  it('zet bij Je huis de etage, buiten, de soort en naam van een kamer, en verbergt een apparaat (stap 3)', async () => {
    const was = layoutStore.current;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const nu = () => layoutStore.current;
    try {
      await p.goto(`${baseUrl}/jehuis.html#bg`);
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
      // De etage: naam, en weer terug naar het blad met de kamers.
      await p.locator('#wand [data-ht="blad"][data-blad="etage"]').click();
      const naam = p.locator('#wand [data-ht-ix="etage-naam"]');
      await naam.fill('Benedenhuis');
      await naam.press('Enter');
      await expect.poll(() => nu()?.etages?.['bg'], { timeout: 5_000 }).toBe('Benedenhuis');
      // Wat er onder het dak is, staat bij Dak (besluit 362): alleen bij de bovenste etage een weg ernaartoe.
      expect(await p.locator('#wand #blad [data-ht="naar-dak"]').count()).toBe(0);
      expect(await p.evaluate<boolean>('document.documentElement.scrollHeight <= innerHeight + 1')).toBe(true);
      // Buiten: in het huis opzij aan te tikken, een deel aan of uit, en het blad past op de wand.
      // Buiten is de tab Erf (stap 4), en daar het blad Rond het huis.
      await p.locator('#wand [data-stand="erf"]').click();
      await p.locator('#wand [data-ht="blad"][data-blad="buiten"]').click();
      const terras = p.locator('#wand [data-actie="rond"][data-waarde="terras"]');
      const terrasWas = (await terras.getAttribute('aria-pressed')) === 'true';
      await terras.click();
      await expect.poll(() => !!nu()?.rond?.terras, { timeout: 5_000 }).toBe(!terrasWas);
      // In één keer gemeten: na het bewaren tekent het blad opnieuw, en tussen twee metingen is het oude deel weg.
      await expect.poll(() => p.evaluate<number | null>(`(() => {
        const blad = document.querySelector('#wand #blad');
        const laatste = [...document.querySelectorAll('#wand #blad .ht-twee')].at(-1);
        return blad && laatste ? Math.max(0, laatste.getBoundingClientRect().bottom - blad.getBoundingClientRect().bottom - 1) : null;
      })()`), { timeout: 5_000 }).toBe(0);
      // Een kamer: de soort en de naam in de app (eerst een indeling als de etage nog leeg is). Vanaf Erf eerst de tab Etages en kamers.
      await p.locator('#wand [data-stand="kamers"]').click();
      await p.locator('#wand [data-etage="bg"]').click();
      if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) {
        await p.locator('#wand [data-ht="indeling"]').first().click();
        await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
      }
      const ruimte = await p.evaluate<{ id: number; kamer: string }>(`(() => { const v = window.tekenaar.vloer(); const [id, r] = Object.entries(v.ruimtes).find(([, r]) => r.kamer); return { id: Number(id), kamer: r.kamer }; })()`);
      await p.evaluate(`window.tekenaar.kies({ soort: 'ruimte', id: ${ruimte.id} })`);
      await p.locator('#wand [data-ht-ix="kamer-soort"]').selectOption('werkkamer');
      await expect.poll(() => nu()?.kamers.find((k) => k.id === ruimte.kamer)?.soort, { timeout: 5_000 }).toBe('werkkamer');
      const kamerNaam = p.locator('#wand [data-ht-ix="kamer-naam"]');
      await kamerNaam.fill('Studeerkamer');
      await kamerNaam.press('Enter');
      await expect.poll(() => nu()?.kamers.find((k) => k.id === ruimte.kamer)?.naam, { timeout: 5_000 }).toBe('Studeerkamer');
      // Verwarmen en koelen: tot het blad Klimaat er is, bij Kamers en indeling.
      expect(await p.locator('#wand [data-actie="klimaat"]').count()).toBe(1);
      // Een apparaat verbergen bij Apparaten, en bij Verborgen terughalen.
      await p.locator('#wand [data-stand="apparaten"]').click();
      const app = await p.evaluate<string>('window.tekenaar.st.apparaten.find((a) => a.kamer).id');
      const kamerWas = await p.evaluate<string>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(app)}).kamer`);
      await p.evaluate(`window.tekenaar.kies({ soort: 'apparaat', id: ${JSON.stringify(app)} })`);
      await p.locator('#wand [data-actie="verberg"]').click();
      await expect.poll(() => nu()?.verborgen ?? [], { timeout: 5_000 }).toContain(app);
      await expect.poll(() => p.evaluate<boolean>(`window.tekenaar.st.apparaten.some((a) => a.id === ${JSON.stringify(app)})`)).toBe(false);
      await p.evaluate(`window.tekenaar.toonBlad('verborgen')`);
      await p.locator(`#wand [data-actie="terug"][data-waarde="${app}"]`).click();
      await expect.poll(() => nu()?.verborgen ?? [], { timeout: 5_000 }).not.toContain(app);
      // Terughalen zet hem weer waar hij stond (18 november 2026): verbergen bewaart de kamer.
      await expect.poll(() => p.evaluate<string | null>(`window.tekenaar.st.apparaten.find((a) => a.id === ${JSON.stringify(app)})?.kamer ?? null`), { timeout: 5_000 }).toBe(kamerWas);
      // Ook bij Waar staat het? kan verbergen, voor een apparaat zonder kamer.
      await p.evaluate(`window.tekenaar.kies({ soort: 'apparaat', id: ${JSON.stringify(app)} })`);
      await p.locator('#wand [data-ht="app-waar"]').click();
      await p.locator('#wand [data-actie="verberg"]').click();
      await expect.poll(() => nu()?.verborgen ?? [], { timeout: 5_000 }).toContain(app);
      await p.evaluate(`window.tekenaar.toonBlad('verborgen')`);
      await p.locator(`#wand [data-actie="terug"][data-waarde="${app}"]`).click();
      await expect.poll(() => nu()?.verborgen ?? [], { timeout: 5_000 }).not.toContain(app);
      // Het tuinhuis en het schuurtje als twee losse knoppen (18 november 2026): allebei kan.
      await p.evaluate(`window.tekenaar.toonBlad('buiten')`);
      const huisjes = async () => huismodelVan(nu()?.rond as Record<string, unknown> | undefined);
      const huismodelVan = (r: Record<string, unknown> | undefined) => (!r?.tuinhuis ? 'geen' : r.allebei ? 'beide' : r.schuur ? 'schuur' : 'tuinhuis');
      const tuinhuisWas = await huisjes();
      await p.locator('#wand [data-actie="rond"][data-waarde="huisje:schuurtje"]').click();
      await expect.poll(huisjes, { timeout: 5_000 }).toBe(tuinhuisWas === 'tuinhuis' ? 'beide' : tuinhuisWas === 'geen' ? 'schuur' : tuinhuisWas === 'beide' ? 'tuinhuis' : 'geen');
      await p.locator('#wand [data-actie="rond"][data-waarde="huisje:schuurtje"]').click();
      await expect.poll(huisjes, { timeout: 5_000 }).toBe(tuinhuisWas);
      expect(fouten).toEqual([]);
    } finally {
      if (was) await layoutStore.save(was);
      await context.close();
    }
  }, 60_000);

  /*
   * Routes van een gebruiker (kwaliteitsronde stap 2, 17 november 2026). Waar
   * de tests hierboven één scherm grondig nalopen, loopt een route zoals een
   * bewoner: hij begint op Thuis, gaat via het menu, doet één ding, en kijkt
   * aan het eind of het te zien is waar hij het verwacht. Dezelfde twaalf
   * routes lopen drie testers in januari zonder uitleg. Als de schermen in
   * stap 3 veranderen, veranderen de stappen; het doel en de controle aan het
   * eind blijven. Ze staan achteraan, zodat wat ze bewaren geen andere test
   * raakt.
   */
  const routeOpWand = async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addInitScript((v) => {
      localStorage.setItem('sc-rondleiding-gezien', '2');
      localStorage.setItem('sc-versie-gezien', v);
    }, VERSIE);
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    await p.goto(`${baseUrl}/thuis.html`);
    await p.locator('#wand [data-kop]').filter({ hasNotText: 'Even laden' }).waitFor({ timeout: 10_000 });
    return { context, p, fouten };
  };

  it('route 2: op Thuis zien wat SunArc doet, en waarom', async () => {
    const { context, p, fouten } = await routeOpWand();
    const doet = await p.evaluate<{ zin: string; kamers: { naam: string; zou: string }[] }>('fetch("api/state").then((r) => r.json()).then((s) => s.bewoner.doet)');
    // De strook zegt het in één zin; een tik geeft het waarom per kamer.
    const strook = p.locator('#wand [data-doet]');
    expect(await strook.textContent()).toContain(doet.zin);
    await strook.click();
    const blad = p.locator('[data-kiesblad][data-blad="doet"]');
    await blad.waitFor();
    for (const k of doet.kamers) expect(await blad.textContent()).toContain(k.naam);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('route 5: een lamp aan- of uitzetten vanuit het huis', async () => {
    const { context, p, fouten } = await routeOpWand();
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { id: string; ruimtes: { id: string; apparaten: { soort: string }[] }[] }[] };
    // Een kamer binnen, zo laag mogelijk: een tik buiten opent een blad op Thuis zelf, en op de
    // zolder vangt het dak de tik af (gevonden 17 november 2026, voor stap 3 en 4).
    const metLamp = [...huisNu.etages].reverse().filter((e) => e.id !== 'buiten').flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((d) => d.soort === 'licht'))!;
    // Tik op de kamer in het huis, dan op de schakelaar van de lamp.
    // Waar de kamer bovenop ligt (22 november 2026: de hele kamer is te tikken, dus een stuk kan onder een kamer erboven liggen).
    await p.locator(`#wand .sc-tik[data-kamer="${metLamp.id}"]`).first().waitFor({ state: 'attached', timeout: 5_000 });
    const plek = await p.evaluate<{ x: number; y: number } | null>(`(() => {
      for (const el of document.querySelectorAll('#wand .sc-tik[data-kamer="${metLamp.id}"]')) {
        const r = el.getBoundingClientRect();
        for (let i = 0; i < 81; i++) {
          const x = r.left + r.width * (0.1 + 0.1 * (i % 9)), y = r.top + r.height * (0.1 + 0.1 * Math.floor(i / 9));
          if (document.elementFromPoint(x, y)?.closest('[data-kamer]')?.dataset.kamer === ${JSON.stringify(metLamp.id)}) return { x, y };
        }
      }
      return null;
    })()`);
    expect(plek).not.toBeNull();
    await p.mouse.click(plek!.x, plek!.y);
    await p.waitForURL(/kamer\.html#/, { timeout: 5_000 });
    const voor = lightCalls.length;
    await p.locator('#wand [data-blad] [data-schakel]').first().click({ timeout: 5_000 });
    await expect.poll(() => lightCalls.length, { timeout: 5_000 }).toBeGreaterThan(voor);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('route 9: een melding in de bel afhandelen met Laat zo', async () => {
    const { context, p, fouten } = await routeOpWand();
    const bron = { nu: Date.now(), zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null };
    meldingenStore.bij({ ...bron, klopt: [{ soort: 'alleenHelpt', zoneId: 'zolder-route', kamer: 'Wasruimte', kamerId: 'zolder' }] });
    server.meldingenVeranderd();
    try {
      // De bel telt de melding; open, en kies Laat zo.
      const bel = p.locator('#wand [data-meldbel]');
      await expect.poll(() => bel.locator('[data-meldaantal]').textContent(), { timeout: 10_000 }).not.toBe(null);
      await bel.click();
      const melding = p.locator('[data-meldblad] .melding', { hasText: 'wasruimte' });
      await melding.waitFor();
      await melding.locator('.acties button', { hasText: 'Laat zo' }).click();
      await expect.poll(() => p.locator('[data-meldblad] .melding:not(.oud)', { hasText: 'wasruimte' }).count(), { timeout: 5_000 }).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      meldingenStore.bij({ ...bron, nu: Date.now(), klopt: [] });
      meldingenStore.verwijder('klopt:zone:zolder-route');
      await context.close();
    }
  }, 30_000);

  it('route 11: de assistent een vraag stellen, en naar het antwoord doorgaan', async () => {
    const { context, p, fouten } = await routeOpWand();
    // Via het menu naar de assistent, typen in plaats van praten.
    await p.locator('#wand #balk a[data-tab="assistent"]').click();
    await p.waitForURL(/assistent\.html/);
    const veld = p.locator('#wand [data-vrij] input');
    await veld.waitFor({ timeout: 10_000 });
    await veld.fill('Waar vul ik de prijzen in?');
    await veld.press('Enter');
    await p.locator('#wand [data-stop]').click();
    const knop = p.locator('#wand .verder a', { hasText: 'Naar Contract en prijzen' });
    await knop.click();
    await p.waitForURL(/energie\.html#prijzen/);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);
  /** Van Thuis naar een tegel op Instellingen, via het tandwiel in het menu. */
  const naarInstelling = async (p: Page, href: string) => {
    await p.locator('#wand #balk a.onder').click();
    await p.waitForURL(/instellingen\.html/);
    await p.locator(`#wand a[href="${href}"]`).first().click();
    await p.waitForURL(new RegExp(href.replace('.', '\\.')));
  };

  it('route 3: één kamer warmer zetten', async () => {
    const { context, p, fouten } = await routeOpWand();
    const zone = exampleSite.zones[0]!;
    await naarInstelling(p, 'comfort.html');
    const wand = p.locator('#wand');
    await wand.locator('[data-delen] .deel', { hasText: zone.name }).first().click();
    const greep = wand.locator('[data-modus="dag"] [data-greep="heat"]');
    await greep.waitFor({ timeout: 10_000 });
    const voor = (comfortNu?.kamers[zone.id]?.modi.dag?.heat ?? zone.setpoints.dag.heat)!;
    // Een halve graad warmer, en weer terug zodat de andere routes het gewone huis zien.
    await greep.focus();
    await p.keyboard.press('ArrowRight');
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.dag?.heat, { timeout: 5_000 }).toBe(voor + 0.5);
    await expect.poll(() => wand.locator('[data-bewaard]').textContent()).toContain('Bewaard');
    await greep.focus();
    await p.keyboard.press('ArrowLeft');
    await expect.poll(() => comfortNu?.kamers[zone.id]?.modi.dag?.heat, { timeout: 5_000 }).toBe(voor);
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('route 4: een airco laten helpen op zon, bij De zon verdelen (besluit 345)', async () => {
    const { context, p, fouten } = await routeOpWand();
    const huis = (await (await fetch(`${baseUrl}/api/huis`)).json()) as HouseReport;
    const kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.zoneId && r.apparaten.some((d) => d.klimaat?.rol === 'zon'))!;
    const airco = kamer.apparaten.find((d) => d.klimaat?.rol === 'zon')!;
    const rollen = () => layoutStore.current?.kamers.find((k) => k.id === kamer.id)?.rollen ?? null;
    // Via Klimaat naar de kamer (besluit 317): daar een regel zonder keuze, met een tik naar De zon verdelen.
    await naarInstelling(p, 'comfort.html');
    await p.locator('#wand [data-delen] .deel', { hasText: kamer.naam }).first().click();
    const regel = p.locator('#wand [data-zorgt] a.rolzon').first();
    await regel.waitFor({ timeout: 10_000 });
    expect(await p.locator(`#wand [data-zorgt] [data-rol="${airco.actuatorId}"]`).count()).toBe(0);
    await regel.click();
    await p.waitForURL(/energie\.html#zon/);
    // De kamer open: de airco helpt op zon. Uit, en weer aan, zoals iemand die het omzet.
    await p.locator(`#wand [data-zv-open="kamer:${kamer.zoneId}"]`).click();
    const schakel = p.locator(`#wand [data-zv-rol="${kamer.zoneId}|${airco.actuatorId}"]`);
    await schakel.click();
    await expect.poll(() => rollen()?.[airco.actuatorId!], { timeout: 10_000 }).toBe('kijken');
    await p.locator(`#wand [data-zv-open="kamer:${kamer.zoneId}"]`).click();
    await expect.poll(() => schakel.getAttribute('aria-checked'), { timeout: 10_000 }).toBe('false');
    await schakel.click();
    await expect.poll(() => rollen()?.[airco.actuatorId!], { timeout: 10_000 }).toBe('zon');
    // Wat op zon kan en nu niet meedoet, zet je hier erbij: de vaatwasser, bij de aansluiting.
    await p.locator('#wand [data-zv-erbij="aans:vaatwasser"]').click();
    await expect.poll(() => connStore.current?.apparaten.find((x) => x.id === 'vaatwasser')?.opZon, { timeout: 10_000 }).toBe(true);
    expect(fouten).toEqual([]);
    await context.close();
  }, 40_000);

  it('route 6: een laadpaal uit losse sensoren toevoegen (issue 160)', async () => {
    const { context, p, fouten } = await routeOpWand();
    try {
      await p.locator('#wand #balk a[data-tab="apparaten"]').click();
      await p.waitForURL(/apparaten\.html/);
      await p.locator('#wand a[href="toevoegen.html"]').first().click();
      await p.waitForURL(/toevoegen\.html/);
      // Stap 4: een laadpaal uit losse sensoren staat bij Auto en laden, onder Staat hij er niet bij?
      await p.locator('#wand [data-soort="auto"]').click();
      await p.locator('#wand a.weg[href="#auto/losse"]').click();
      const rechts = p.locator('#wand [data-rechts]');
      // Een naam, zoeken (het zoekveld van issue 167 typt in de goede volgorde), een sensor aanvinken, toevoegen.
      await rechts.locator('[data-lnaam]').fill('Laadpaal oprit');
      await rechts.locator('[data-lzoek]').pressSequentially('temp');
      expect(await rechts.locator('[data-lzoek]').inputValue()).toBe('temp');
      await rechts.locator('[data-lsensor="sensor.paal_temperatuur"]').check();
      await rechts.locator('[data-lbewaar]').click();
      await expect.poll(() => Object.values(losseNu).map((l) => l.naam), { timeout: 5_000 }).toContain('Laadpaal oprit');
      expect(Object.values(losseNu)[0]!.sensoren).toEqual(['sensor.paal_temperatuur']);
      // Het weer en een sjabloon zonder apparaat doen niet mee (18-11).
      await rechts.locator('[data-lzoek]').fill('');
      expect(await rechts.locator('[data-lsensor="sensor.temperatuur"], [data-lsensor="sensor.agenda_en_werk_data"]').count()).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      losseNu = {};
      await context.close();
    }
  }, 40_000);

  it('Toevoegen maakt klaar: een lamp zonder kamer krijgt een kamer, of gaat naar Verborgen (versie 3)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const kort = { timeout: 5_000 };
    const start = layoutStore.current ? structuredClone(layoutStore.current) : null;
    try {
      // De teller op Apparaten is dezelfde als Nieuw gevonden bij Toevoegen.
      await p.goto(`${baseUrl}/apparaten.html`);
      const tel = p.locator('#wand [data-nieuw-tel]').first();
      await expect.poll(() => tel.textContent(), { timeout: 15_000 }).toMatch(/^\d+$/);
      const opApparaten = Number(await tel.textContent());
      await p.goto(`${baseUrl}/toevoegen.html`);
      const wand = p.locator('#wand');
      await wand.locator('[data-midden] .vond').first().waitFor({ timeout: 15_000 });
      expect(await wand.locator('[data-midden] h3').textContent()).toBe('Nieuw gevonden');
      expect(await wand.locator('[data-midden] .vond').count()).toBe(opApparaten);
      // Het eerste nieuwe apparaat staat meteen in het blad.
      await wand.locator('[data-rechts] .wie h2').waitFor(kort);

      // Licht: de lamp zonder kamer. Eerst Verbergen: hij staat bij Verborgen, en komt terug met Terughalen.
      await wand.locator('[data-soort="licht"]').click();
      const nieuw = wand.locator('[data-midden] .vond', { has: p.locator('small.nieuw') }).first();
      const id = (await nieuw.getAttribute('data-item'))!;
      await nieuw.click();
      await wand.locator('[data-rechts] [data-verberg]').click(kort);
      await expect.poll(() => layoutStore.current?.verborgen ?? [], kort).toContain(id);
      await wand.locator('[data-midden] .verborgenregel').click(kort);
      await wand.locator(`[data-midden] [data-terughalen="${id}"]`).click(kort);
      await expect.poll(() => layoutStore.current?.verborgen ?? [], kort).not.toContain(id);
      // Dan Zet klaar: dat opent Waar staat hij?, en een kamer kiezen bewaart hem daar.
      await p.goto(`${baseUrl}/toevoegen.html#licht/${encodeURIComponent(id)}`);
      await wand.locator('[data-rechts] .zet[data-in-waar]').click(kort);
      const kamer = wand.locator('[data-rechts] [data-in-plek]').first();
      const kamerId = await kamer.getAttribute('data-in-plek');
      await kamer.click();
      await expect.poll(() => layoutStore.current?.apparaten?.[id]?.kamer, kort).toBe(kamerId);
      // Nu staat hij bij Al klaar, met een vinkje.
      await expect.poll(() => wand.locator(`[data-midden] .vond[data-item="${id}"] .af`).count(), kort).toBe(1);
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
      expect(fouten).toEqual([]);
    } finally {
      if (start) await layoutStore.save(start);
      await context.close();
    }
  }, 60_000);

  it('het getal op Toevoegen is Nieuw gevonden, zonder een verborgen laadpaal, auto of thuisaccu', async () => {
    for (const maat of [{ viewport: { width: 1280, height: 800 }, blok: '#wand' }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, blok: '#tel' }]) {
      const { blok, ...scherm } = maat;
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      // Eén keer met alleen verborgen laadspullen, en één keer met een nieuwe wasmachine en een nieuwe lamp erbij.
      let nieuw = false;
      await context.route(`${baseUrl}/api/aansluiting`, async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as Record<string, unknown> & { gevonden?: object; laden?: object; accu?: object };
        await route.fulfill({
          response: r,
          json: {
            ...j,
            gevonden: { ...j.gevonden, apparaten: nieuw ? [{ id: 'wasmachine-nieuw', naam: 'Wasmachine', soort: 'wasmachine' }] : [] },
            laden: { ...j.laden, apparaten: [{ id: 'paal', naam: 'Zaptec sense', rol: 'laadpaal', aan: false }, { id: 'auto', naam: 'Auto', rol: 'auto', aan: false }] },
            accu: { ...j.accu, apparaten: [{ id: 'accu', naam: 'Thuisaccu', aan: false }] },
          },
        });
      });
      await context.route(`${baseUrl}/api/schakelaars`, (route) => route.fulfill({ json: { schakelaars: [], bedienen: false, verborgen: [] } }));
      await context.route(`${baseUrl}/api/stekker`, (route) => route.fulfill({ json: { aan: false, stekkers: [] } }));
      await context.route(`${baseUrl}/api/huis`, async (route) => {
        const r = await route.fetch();
        const los = { id: 'light.nieuw', naam: 'Nieuwe lamp', soort: 'licht', voorstel: null, voorstelKamer: null, groepen: [], aan: false };
        await route.fulfill({ response: r, json: { ...((await r.json()) as object), zonderRuimte: nieuw ? [los] : [], verborgen: [] } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      try {
        for (const aantal of [0, 2]) {
          nieuw = aantal > 0;
          const geladen = Promise.all(['api/aansluiting', 'api/huis', 'api/schakelaars', 'api/stekker'].map((x) => p.waitForResponse((r) => r.url() === `${baseUrl}/${x}`)));
          await p.goto(`${baseUrl}/apparaten.html`);
          await geladen;
          await p.locator(`${blok} .soort`).first().waitFor({ timeout: 15_000 });
          const tel = p.locator(`${blok} [data-nieuw-tel]`).first();
          await expect.poll(() => tel.textContent(), { timeout: 8_000 }).toBe(String(aantal));
          expect(await tel.isVisible()).toBe(aantal > 0);
          await p.goto(`${baseUrl}/toevoegen.html#nieuw`);
          await p.reload();
          const lijst = p.locator(blok === '#wand' ? '#wand [data-midden]' : '#tel [data-stap]');
          await lijst.locator(aantal ? '.vond[data-item]' : '.leeg').first().waitFor({ timeout: 15_000 });
          expect(await lijst.locator('.vond[data-item]').count()).toBe(aantal);
        }
        expect(fouten).toEqual([]);
      } finally {
        await context.close();
      }
    }
  }, 90_000);

  /*
   * Nieuw witgoed (30 november 2026): een kamer kiezen of verbergen, zonder het
   * op zon te zetten. Het staat dan ook in het huis, en telt toch één keer.
   */
  it('geeft nieuw witgoed bij Toevoegen een kamer of verbergt het, en telt het één keer (30 november 2026)', async () => {
    for (const maat of [{ viewport: { width: 1280, height: 800 }, blok: '#wand' }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, blok: '#tel' }]) {
      const { blok, ...scherm } = maat;
      const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
      await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
      await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
      // Wat de dienst zou zeggen: zonder kamer, in een kamer, of verborgen.
      let kamer: string | null = null;
      let weg = false;
      const was = { id: 'wasmachine-nieuw', naam: 'Wasmachine', soort: 'apparaat' };
      await context.route(`${baseUrl}/api/aansluiting`, async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as { gevonden?: object; laden?: object; accu?: object };
        await route.fulfill({ response: r, json: { ...j, gevonden: { ...j.gevonden, apparaten: [{ id: was.id, naam: was.naam, soort: 'wasmachine' }] }, laden: { ...j.laden, apparaten: [] }, accu: { ...j.accu, apparaten: [] } } });
      });
      await context.route(`${baseUrl}/api/schakelaars`, (route) => route.fulfill({ json: { schakelaars: [], bedienen: false, verborgen: [] } }));
      await context.route(`${baseUrl}/api/stekker`, (route) => route.fulfill({ json: { aan: false, stekkers: [] } }));
      await context.route(`${baseUrl}/api/huis`, async (route) => {
        const r = await route.fetch();
        const j = (await r.json()) as { etages: { ruimtes: { id: string; apparaten: object[] }[] }[] };
        const apparaat = { ...was, witgoed: true, nietOpZon: true, stand: 'uit', standCode: 'uit', aan: false, zone: null, groepen: [] };
        for (const ruimte of j.etages.flatMap((e) => e.ruimtes)) if (ruimte.id === kamer && !weg) ruimte.apparaten.push(apparaat);
        await route.fulfill({ response: r, json: { ...j, zonderRuimte: kamer || weg ? [] : [{ ...was, voorstel: null, voorstelKamer: null, groepen: [] }], verborgen: weg ? [was] : [] } });
      });
      await context.route(`${baseUrl}/api/indeling`, async (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        const b = route.request().postDataJSON() as { verborgen?: string[]; apparaten: Record<string, { kamer: string }> };
        weg = (b.verborgen ?? []).includes(was.id);
        kamer = b.apparaten[was.id]?.kamer ?? null;
        return route.fulfill({ json: { ok: true } });
      });
      const p = await context.newPage();
      const fouten: string[] = [];
      p.on('pageerror', (e) => fouten.push(e.message));
      const kort = { timeout: 8_000 };
      const lijst = p.locator(blok === '#wand' ? '#wand [data-midden]' : '#tel [data-stap]');
      const blad = p.locator(blok === '#wand' ? '#wand [data-rechts]' : '#tel [data-laag] [data-rechts]');
      const naar = async (hash: string) => {
        await p.goto(`${baseUrl}/toevoegen.html${hash}`);
        await p.reload();
      };
      try {
        // Eén machine, één keer: niet nog eens als los apparaat.
        await p.goto(`${baseUrl}/apparaten.html`);
        await expect.poll(() => p.locator(`${blok} [data-nieuw-tel]`).first().textContent(), kort).toBe('1');
        await naar('#nieuw');
        await lijst.locator('.vond[data-item]').first().waitFor(kort);
        expect(await lijst.locator('.vond[data-item]').count()).toBe(1);

        // Verbergen, en weer terughalen.
        await naar(`#witgoed/${was.id}`);
        await blad.locator('[data-in-waar]').first().waitFor(kort);
        await blad.locator('[data-verberg]').click(kort);
        await expect.poll(() => weg, kort).toBe(true);
        // Na het verbergen gaat de app zelf terug naar Witgoed: eerst dat, anders wint dat soms van Nieuw gevonden.
        await p.waitForURL((url) => url.hash === '#witgoed', kort);
        await naar('#nieuw');
        await lijst.locator('.leeg').first().waitFor(kort);
        // Ook bij De zon verdelen is hij niet te kiezen.
        await p.goto(`${baseUrl}/energie.html#zon`);
        await p.waitForFunction('window.instellen && window.instellen.opZonApparaten');
        await p.evaluate('window.instellen.laad()');
        expect(await p.evaluate<boolean>(`window.instellen.opZonApparaten().some((a) => a.id === '${was.id}')`)).toBe(false);
        await naar('#verborgen');
        await p.locator(`${blok} [data-terughalen="${was.id}"]`).first().click(kort);
        await expect.poll(() => weg, kort).toBe(false);

        // Een kamer kiezen: dan is hij niet meer nieuw, en nog steeds te verbergen.
        await naar(`#witgoed/${was.id}`);
        await blad.locator('.zet[data-in-waar]').click(kort);
        const plek = blad.locator('[data-in-plek]').first();
        const gekozen = await plek.getAttribute('data-in-plek', kort);
        await plek.click(kort);
        await expect.poll(() => kamer, kort).toBe(gekozen);
        await blad.locator('.staatklaar').waitFor(kort);
        expect(await blad.locator('[data-verberg]').count()).toBe(1);
        expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-witgoed-${blok.slice(1)}.png`) });
        await naar('#nieuw');
        await lijst.locator('.leeg').first().waitFor(kort);
        expect(fouten).toEqual([]);
      } finally {
        await context.close();
      }
    }
  }, 120_000);

  it('een lampgroep staat als één lamp bij Licht, en Losse lampen tonen werkt heen en terug op de wand en de telefoon', async () => {
    const entiteiten = houseRegisters.entities as (typeof houseRegisters.entities)[number][];
    const start = layoutStore.current ? structuredClone(layoutStore.current) : null;
    const spots = ['light.terraslamp_1', 'light.terraslamp_2', 'light.terraslamp_3'];
    const groep = 'light.terras_zone';
    const voor = entiteiten.length;
    const zet = (id: string, naam: string, attributes: Record<string, unknown> = {}) =>
      houseStates.set(id, { entity_id: id, state: 'off', attributes: { friendly_name: naam, supported_color_modes: ['color_temp'], ...attributes }, last_changed: '2026-11-28T08:00:00Z', last_updated: '2026-11-28T08:00:00Z' });
    spots.forEach((id, i) => {
      entiteiten.push({ entity_id: id, device_id: null, area_id: 'tuin', platform: 'hue' });
      zet(id, `Terraslamp ${i + 1}`);
    });
    entiteiten.push({ entity_id: groep, device_id: null, area_id: null, platform: 'hue' });
    zet(groep, 'Terrasverlichting overkapping', { is_hue_group: true, hue_type: 'zone', entity_id: spots });
    const kort = { timeout: 6_000 };
    try {
      for (const maat of [{ viewport: { width: 1280, height: 800 }, blok: '#wand' }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, blok: '#tel' }]) {
        const { blok, ...scherm } = maat;
        const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const tik = async (wat: string) => {
          const el = p.locator(wat).locator('visible=true').first();
          await el.waitFor(kort);
          if (blok === '#tel') await el.tap(kort);
          else await el.click(kort);
        };
        const naam = (id: string) => `${blok} [data-vrij="lamp:${id}"]`;
        await p.goto(`${baseUrl}/apparaten.html`);
        await p.locator(`${blok} .soort[data-soort="licht"]`).first().waitFor({ timeout: 15_000 });
        if (blok === '#tel' && !(await p.locator(naam(groep)).first().isVisible())) await tik(`${blok} [data-vouw="licht"]`);
        // De groep staat er, de losse lampen niet.
        await p.locator(naam(groep)).first().waitFor(kort);
        expect(await p.locator(naam(spots[0]!)).count()).toBe(0);
        await tik(naam(groep));
        const schakelaar = `[data-in-lampgroep="${groep}"]`;
        await p.locator(schakelaar).locator('visible=true').first().waitFor(kort);
        expect(await p.locator(schakelaar).locator('visible=true').first().getAttribute('aria-checked')).toBe('false');
        // Niets valt buiten het scherm.
        expect(await p.evaluate<boolean>('document.scrollingElement.scrollWidth <= innerWidth + 1')).toBe(true);
        await tik(schakelaar);
        await expect.poll(() => layoutStore.current?.lampgroepen?.[groep], kort).toBe('los');
        // Nu de losse lampen, en in het blad van een lamp dezelfde schakelaar, om terug te gaan.
        await p.locator(naam(spots[2]!)).first().waitFor(kort);
        await expect.poll(() => p.locator(naam(groep)).count(), kort).toBe(0);
        await tik(naam(spots[0]!));
        await p.locator(schakelaar).locator('visible=true').first().waitFor(kort);
        expect(await p.locator(schakelaar).locator('visible=true').first().getAttribute('aria-checked')).toBe('true');
        await tik(schakelaar);
        await expect.poll(() => layoutStore.current?.lampgroepen?.[groep], kort).toBe('samen');
        await p.locator(naam(groep)).first().waitFor(kort);
        expect(fouten).toEqual([]);
        await context.close();
      }
    } finally {
      entiteiten.splice(voor);
      for (const id of [...spots, groep]) houseStates.delete(id);
      if (start) await layoutStore.save(start);
    }
  }, 90_000);

  it('een lampgroep klapt open bij Apparaten en op de kamer: elke lamp een eigen schakelaar en een blad, de groep staat aan zodra er één brandt (kwaliteitsronde 3, 4b)', async () => {
    const entiteiten = houseRegisters.entities as (typeof houseRegisters.entities)[number][];
    const spots = ['light.terraslamp_1', 'light.terraslamp_2', 'light.terraslamp_3'];
    const groep = 'light.terras_zone';
    const voor = entiteiten.length;
    const zet = (id: string, naam: string, attributes: Record<string, unknown> = {}) =>
      houseStates.set(id, { entity_id: id, state: 'off', attributes: { friendly_name: naam, supported_color_modes: ['brightness'], ...attributes }, last_changed: '2026-11-28T08:00:00Z', last_updated: '2026-11-28T08:00:00Z' });
    spots.forEach((id, i) => {
      entiteiten.push({ entity_id: id, device_id: null, area_id: 'tuin', platform: 'hue' });
      zet(id, `Terraslamp ${i + 1}`);
    });
    entiteiten.push({ entity_id: groep, device_id: null, area_id: null, platform: 'hue' });
    zet(groep, 'Terras', { is_hue_group: true, hue_type: 'zone', entity_id: spots });
    const kort = { timeout: 6_000 };
    try {
      for (const maat of [{ viewport: { width: 1280, height: 800 }, blok: '#wand' }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, blok: '#tel' }]) {
        const { blok, ...scherm } = maat;
        const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        let kamer = '';
        await context.route(`${baseUrl}/api/huis`, async (route) => {
          const huis = (await (await route.fetch()).json()) as { etages: { ruimtes: { id: string; apparaten: { id: string }[] }[] }[] };
          kamer = huis.etages.flatMap((e) => e.ruimtes).find((r) => r.apparaten.some((a) => a.id === groep))?.id ?? '';
          return route.fulfill({ json: { ...huis, lichtBedienen: true } });
        });
        // Alleen kijken wat de app stuurt: niets naar Home Assistant.
        const gestuurd: { id: string; aan: boolean }[] = [];
        await context.route(`${baseUrl}/api/licht`, async (route) => {
          gestuurd.push(route.request().postDataJSON() as { id: string; aan: boolean });
          return route.fulfill({ json: { ok: true } });
        });
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const zicht = (wat: string) => p.locator(`${blok} ${wat}`).locator('visible=true').first();
        const tik = async (wat: string) => {
          const el = zicht(wat);
          await el.waitFor(kort);
          if (blok === '#tel') await el.tap(kort);
          else await el.click(kort);
        };
        const klap = `[data-klap="${groep}"]`;
        await p.goto(`${baseUrl}/apparaten.html`);
        await p.locator(`${blok} .soort[data-soort="licht"]`).first().waitFor({ timeout: 15_000 });
        if (blok === '#tel' && !(await p.locator(`${blok} ${klap}`).first().isVisible())) await tik('[data-vouw="licht"]');
        // Dicht: de groep met zijn hoofdschakelaar, nog geen lampen eronder.
        await zicht(klap).waitFor(kort);
        expect(await zicht(`[data-vrij="lamp:${groep}"]`).textContent()).toContain('uit · 3 lampen');
        expect(await p.locator(`${blok} [data-lamp="${spots[0]}"]`).count()).toBe(0);
        const vlak = (await zicht(klap).boundingBox())!;
        expect(Math.min(vlak.width, vlak.height)).toBeGreaterThanOrEqual(44);
        await tik(klap);
        expect(await zicht(klap).getAttribute('aria-expanded')).toBe('true');
        for (const id of spots) await zicht(`[data-lamp="${id}"]`).waitFor(kort);
        // Eén lamp aan: alleen die gaat naar de dienst, en de groep staat aan met 1 van 3.
        await tik(`[data-lamp="${spots[1]}"]`);
        expect(gestuurd).toEqual([{ doel: 'lamp', id: spots[1], aan: true }]);
        await expect.poll(() => zicht(`[data-lamp="${groep}"]`).getAttribute('aria-checked'), kort).toBe('true');
        expect(await zicht(`[data-vrij="lamp:${groep}"]`).textContent()).toContain('1 van 3 aan');
        if (process.env.HEMS_PAGE_SHOT) {
          await zicht(klap).scrollIntoViewIfNeeded();
          await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-lampgroep-apparaten-${blok.slice(1)}.png`) });
        }
        expect(await p.evaluate<boolean>('document.scrollingElement.scrollWidth <= innerWidth + 1')).toBe(true);
        // Het blad van een lamp in de groep: met de helderheid en de weg terug naar de groep.
        await tik(`[data-vrij="lamp:${spots[1]}"]`);
        const blad = p.locator('.hand-blad >> visible=true').first();
        await blad.locator('[data-helder]').waitFor(kort);
        expect(await blad.locator('.hand-boven .nu').textContent()).toContain('In Terras');
        await blad.locator(`[data-vrij="lamp:${groep}"]`).click(kort);
        await blad.locator('[data-in-lampgroep]').waitFor(kort);
        await p.locator('.hand-blad >> visible=true').first().locator('[data-hand-sluit]').click(kort);
        // De groep uit: alles gaat mee uit.
        await p.waitForTimeout(900);
        await tik(`[data-lamp="${groep}"]`);
        expect(gestuurd.at(-1)).toEqual({ doel: 'lamp', id: groep, aan: false });
        await expect.poll(() => zicht(`[data-lamp="${spots[1]}"]`).getAttribute('aria-checked'), kort).toBe('false');

        // Op de kamer: dezelfde regel met het pijltje.
        expect(kamer).not.toBe('');
        await p.goto(`${baseUrl}/kamer.html#${kamer}`);
        await zicht(klap).waitFor({ timeout: 15_000 });
        expect(await p.locator(`${blok} [data-schakel="${spots[0]}"]`).count()).toBe(0);
        await tik(klap);
        for (const id of spots) await zicht(`[data-schakel="${id}"]`).waitFor(kort);
        await tik(`[data-schakel="${spots[2]}"]`);
        expect(gestuurd.at(-1)).toMatchObject({ doel: 'lamp', id: spots[2], aan: true });
        await expect.poll(() => zicht(`[data-schakel="${groep}"]`).getAttribute('aria-checked'), kort).toBe('true');
        if (process.env.HEMS_PAGE_SHOT) {
          await zicht(klap).scrollIntoViewIfNeeded();
          await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-lampgroep-kamer-${blok.slice(1)}.png`) });
        }
        // Alles uit staat er ook als alleen een lamp in de groep brandt.
        await zicht('[data-alles-uit]').waitFor(kort);
        await tik(`[data-open="${spots[2]}"]`);
        await zicht('.schuif').waitFor(kort);
        await zicht(`[data-open="${groep}"]`).waitFor(kort);
        if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-lampgroep-${blok.slice(1)}.png`) });
        expect(fouten).toEqual([]);
        await context.close();
      }
    } finally {
      entiteiten.splice(voor);
      for (const id of [...spots, groep]) houseStates.delete(id);
    }
  }, 120_000);

  it('Toevoegen: een verborgen stekker staat niet bij Stekkers, ook niet als klaar (Ricardo, 18-11)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    // Zoals bij Ricardo: de Heater is verborgen, maar de dienst kent hem nog bij wat op zon kan.
    await context.route(`${baseUrl}/api/huis`, async (route) => {
      const r = await route.fetch();
      const huis = (await r.json()) as { verborgen?: unknown[] };
      huis.verborgen = [...(huis.verborgen ?? []), { id: 'stekker-heater', naam: 'Heater', soort: 'apparaat' }];
      return route.fulfill({ json: huis });
    });
    await context.route(`${baseUrl}/api/aansluiting`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const r = await route.fetch();
      const a = (await r.json()) as { gevonden?: { apparaten?: unknown[] } };
      a.gevonden = { ...(a.gevonden ?? {}), apparaten: [...(a.gevonden?.apparaten ?? []), { id: 'stekker-heater', naam: 'Heater', soort: 'stekker', meet: true }] };
      return route.fulfill({ json: a });
    });
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/toevoegen.html#stekkers`);
      const wand = p.locator('#wand');
      await wand.locator('[data-midden] h3', { hasText: 'Stekkers' }).waitFor({ timeout: 15_000 });
      await expect.poll(() => wand.locator('[data-midden] .verborgenregel').count(), { timeout: 10_000 }).toBe(1);
      expect(await wand.locator('[data-midden] [data-item="stekker-heater"]').count()).toBe(0);
      await wand.locator('[data-midden] .verborgenregel').click();
      await expect.poll(() => wand.locator('[data-midden] [data-terughalen="stekker-heater"]').count(), { timeout: 5_000 }).toBe(1);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  it('Toevoegen op de telefoon: de soorten, de lijst, en het blad van onderen (versie 3)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/toevoegen.html`);
      await p.locator('#tel [data-soort="licht"]').tap({ timeout: 15_000 });
      await expect.poll(() => p.locator('#tel [data-telkop]').textContent(), { timeout: 5_000 }).toBe('Licht');
      await p.locator('#tel [data-stap] .vond').first().tap();
      const blad = p.locator('#tel [data-laag] .blad');
      await blad.waitFor({ timeout: 5_000 });
      expect(await blad.evaluate((el) => { const r = el.getBoundingClientRect(); return r.bottom <= 845 && r.top >= 0; })).toBe(true);
      expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
      // Buiten het blad tikken sluit het; de lijst blijft.
      await p.locator('#tel [data-laag] .achter').tap({ position: { x: 20, y: 40 } });
      await expect.poll(() => p.locator('#tel [data-laag] .blad').count(), { timeout: 5_000 }).toBe(0);
      expect(await p.locator('#tel [data-telkop]').textContent()).toBe('Licht');
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  it('Losse sensoren op de telefoon: een lange naam en stand schuiven de pagina niet opzij (18-11)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      // Losse sensoren horen sinds stap 4 bij Auto en laden; het oude adres werkt nog.
      await p.goto(`${baseUrl}/toevoegen.html#losse`);
      await p.locator('#tel [data-lsensor="sensor.nexblue_edge_max_laadpaal_oprit_actuele_laadstatus_register_40100"]').waitFor();
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT, fullPage: true });
      expect(await p.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth + 1')).toBe(true);
      // Elke rij en zijn stand binnen het vak (dat knipt af, dus de pagina zelf schuift niet).
      const breed = await p.locator('#tel .lsensor').evaluateAll((els) => els.filter((e) => { const vak = e.closest('.stap')!.getBoundingClientRect().right; return e.getBoundingClientRect().right > vak + 1 || e.querySelector('em')!.getBoundingClientRect().right > vak + 1; }).length);
      expect(breed).toBe(0);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 30_000);

  it('route 7: de stroomprijs invullen en zien wat het oplevert', async () => {
    const { context, p, fouten } = await routeOpWand();
    const voor = energyStore.current?.prijzen ?? null;
    try {
      await naarInstelling(p, 'energie.html');
      const wand = p.locator('#wand');
      await wand.locator('[data-delen] .deel', { hasText: 'Contract en prijzen' }).click();
      await wand.locator('[data-prijs="stroom"]').fill('0.31');
      await wand.locator('[data-prijs="stroom"]').press('Tab');
      await expect.poll(() => energyStore.current?.prijzen?.stroom, { timeout: 5_000 }).toBe(0.31);
      // Bij Opbrengst staan de kosten dan in euro's.
      await p.locator('#wand #balk a[data-tab="opbrengst"]').click();
      await p.waitForURL(/opbrengst\.html/);
      await expect.poll(() => p.locator('#wand main').textContent(), { timeout: 10_000 }).toContain('€');
      expect(fouten).toEqual([]);
    } finally {
      if (voor) await energyStore.save({ ...energyStore.current!, prijzen: voor });
      await context.close();
    }
  }, 40_000);

  it('route 8: een bewoner die voor het eerst inlogt, staat bij Bewoners', async () => {
    const was = bewonersStore.current;
    const sessie = await sessions.create({ userId: 'u-route', naam: 'Sam', rol: 'bewoner' });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, zonderInlog: true, timezoneId: 'UTC', locale: 'nl-NL' } as BrowserContextOptions);
    await context.addCookies([{ name: 'hems_sessie', value: sessie, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      // Zoals na het inloggen bij Home Assistant: de app vraagt wie er binnenkomt.
      await p.goto(`${baseUrl}/welkom.html?terug=%2Fthuis.html#vraag`);
      await p.locator('[data-keus="bewoner"]').click();
      await p.locator('[data-verder]').click();
      await p.locator('[data-bron]').first().click();
      await p.locator('[data-klaar]').click();
      await p.locator('h1', { hasText: 'Welkom, Sam' }).waitFor({ timeout: 10_000 });
      await p.locator('[data-klopt]').click();
      await p.waitForURL(/thuis\.html/, { timeout: 10_000 });
      await expect.poll(() => Object.values(bewonersStore.current.bewoners).map((b) => b.naam), { timeout: 5_000 }).toContain('Sam');
      expect(fouten).toEqual([]);
    } finally {
      await bewonersStore.save(was);
      await context.close();
    }
  }, 40_000);

  it('route 10: een probleem melden', async () => {
    const { context, p, fouten } = await routeOpWand();
    // Het adres naar GitHub opvangen in plaats van een venster te openen.
    await p.evaluate('window.geopend = []; window.open = (url) => { window.geopend.push(url); return null; }');
    await p.locator('#wand .balk [data-meld-probleem]').click();
    const blad = p.locator('[data-meldpop]');
    await blad.locator('h2', { hasText: 'Meld een probleem' }).waitFor();
    await blad.locator('[data-meldwat]').fill('De lamp in de keuken gaat niet aan');
    await blad.locator('[data-meldpop-stuur]').click();
    await blad.locator('h2', { hasText: 'Dank je wel' }).waitFor();
    const [url] = await p.evaluate<string[]>('window.geopend');
    expect(new URL(url!).searchParams.get('wat')).toBe('De lamp in de keuken gaat niet aan');
    expect(fouten).toEqual([]);
    await context.close();
  }, 30_000);

  it('Hulp op de plek: vraagteken, Waarvoor is dit?, Ik snap iets niet, de handleiding en de assistent (besluit 325)', async () => {
    const shot = (naam: string, p: Page) => (process.env.HEMS_PAGE_SHOT ? p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-hulp-${naam}.png`) }) : Promise.resolve(null));
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      const zone = exampleSite.zones[0]!;
      await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
      const wand = p.locator('#wand');
      // Het vraagteken achter de taak van een apparaat: een kort blad met het stukje, binnen het scherm.
      const vraag = wand.locator('[data-zorgt] .hulpvraag[data-hulp]').first();
      await vraag.waitFor({ timeout: 15_000 });
      const id = await vraag.getAttribute('data-hulp');
      await vraag.click();
      const blad = p.locator('[data-hulpblad]');
      await blad.locator('h3').waitFor();
      expect(await blad.locator('h3').textContent()).toBe(await p.evaluate<string>(`taal.t('hulp.${id}.kop')`));
      const vak = (await blad.boundingBox())!;
      expect(vak.y + vak.height).toBeLessThanOrEqual(800);
      expect(vak.x + vak.width).toBeLessThanOrEqual(1280);
      await shot('vraagteken', p);
      // Klopt iets niet?: melden als Ik snap iets niet, met het stukje erbij en wat er meegaat.
      await p.evaluate('window.geopend = []; window.open = (url) => { window.geopend.push(url); return null; }');
      await blad.locator('[data-meld-probleem]').click();
      const meld = p.locator('[data-meldpop]');
      await meld.locator('[data-meldsoort="snap"][aria-pressed="true"]').waitFor({ timeout: 10_000 });
      await expect.poll(() => meld.locator('[data-meldpast] b').textContent(), { timeout: 5_000 }).toBe(await p.evaluate<string>(`taal.t('hulp.${id}.kop')`));
      expect(await p.locator('[data-hulpblad]').count()).toBe(0);
      // De woordzoeker onder wat je typt: vergevingsgezind, niet elk woord hoeft te passen.
      await meld.locator('[data-meldwat]').fill('Waarom valt de zekering eruit als alles aanstaat?');
      await expect.poll(() => meld.locator('[data-meldpast] b').textContent(), { timeout: 5_000 }).toBe('Hoofdzekering');
      expect(await meld.locator('[data-meldhuis]').isChecked()).toBe(true);
      await shot('snap', p);
      await meld.locator('[data-meldpop-stuur]').click();
      await meld.locator('h2', { hasText: 'Dank je wel' }).waitFor();
      const [url] = await p.evaluate<string[]>('window.geopend');
      const velden = new URL(url!).searchParams;
      expect(velden.get('soort')).toBe('Ik snap iets niet');
      const mee = JSON.parse(velden.get('gegevens')!) as { pagina: string; stukje: string; huis?: { kamers: { soort: string | null }[] }[] };
      expect(mee.pagina).toBe(`comfort.html#${zone.id}`);
      expect(mee.stukje).toBe('hoofdzekering');
      expect(mee.huis?.length).toBeGreaterThan(0);
      // Geen namen van kamers of apparaten in wat meegaat.
      expect(velden.get('gegevens')).not.toContain(zone.name);
      await meld.locator('[data-meldpop-dicht]').click();
      // Waarvoor is dit?: de stukjes van deze pagina, open te tikken.
      await wand.locator('[data-waarvoor]').click();
      const naast = wand.locator('[data-naast] .hulpnaast');
      await naast.waitFor();
      expect(await naast.locator('details').count()).toBeGreaterThanOrEqual(5);
      await naast.locator('summary', { hasText: 'Helpt op zon' }).click();
      await shot('waarvoor', p);
      expect(await p.evaluate<boolean>('document.scrollingElement.scrollHeight <= innerHeight + 1')).toBe(true);
      // Je huis: het vraagteken bij de kop opent het korte stukje van de pagina, met de andere stukjes ervan;
      // Meer in de handleiding opent de hele lijst, met een zoekveld.
      await p.goto(`${baseUrl}/jehuis.html`);
      await p.locator('#wand .kopvraag > .hulpvraag').click();
      const kort = p.locator('[data-hulpblad]');
      await kort.locator('h3', { hasText: 'Je huis' }).waitFor({ timeout: 10_000 });
      await kort.locator('[data-hulpander]', { hasText: 'Zones in een kamer' }).click();
      await kort.locator('h3', { hasText: 'Zones in een kamer' }).waitFor();
      await shot('pagina', p);
      await kort.locator('[data-hulplijst]').click();
      const lijst = p.locator('.hulplijst');
      await lijst.locator('details[open] summary', { hasText: 'Zones in een kamer' }).waitFor({ timeout: 10_000 });
      await lijst.locator('[data-hulpzoek]').fill('waar zet ik het tuinhuis');
      await expect.poll(() => lijst.locator('details summary').first().textContent(), { timeout: 5_000 }).toContain('Buiten');
      await shot('handleiding', p);
      // Apparaten: hetzelfde korte blad, met het stukje over de pagina zelf.
      await p.goto(`${baseUrl}/apparaten.html`);
      await p.locator('#wand .kopvraag > .hulpvraag').click();
      await p.locator('[data-hulpblad] h3', { hasText: 'Apparaten' }).waitFor({ timeout: 10_000 });
      expect(await p.locator('[data-hulpblad] [data-hulpander]').allTextContents()).toContain('Witgoed op zon');
      await shot('apparaten', p);
      // Vraag het je huis: de assistent antwoordt met hetzelfde stukje, en een knop erheen.
      await p.goto(`${baseUrl}/assistent.html#hulp/helpt-op-zon`);
      await expect.poll(() => p.locator(`${'#wand'} [data-zegt]`).textContent(), { timeout: 15_000 }).toContain('springt bij als er eigen zon over is');
      await p.locator('#wand .verder a', { hasText: 'Naar Klimaat' }).waitFor({ timeout: 20_000 });
      await shot('assistent', p);
      // De telefoon: het blad onderin.
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(`${baseUrl}/comfort.html#${zone.id}`);
      const tel = p.locator('#tel');
      const telVraag = tel.locator('.hulpvraag[data-hulp]').first();
      await telVraag.waitFor({ timeout: 15_000 });
      await telVraag.click();
      await p.locator('[data-hulpblad].onder h3').waitFor();
      const onder = (await p.locator('[data-hulpblad]').boundingBox())!;
      expect(Math.round(onder.y + onder.height)).toBe(844);
      await shot('tel', p);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 120_000);

  it('route 12: je huis tekenen, een kamer erbij', async () => {
    const { context, p, fouten } = await routeOpWand();
    const was = layoutStore.current;
    try {
      // Beginnen zoals een nieuwe bewoner, zonder tekening: een test hiervoor kan er een hebben achtergelaten.
      if (was?.plattegrond) {
        const { plattegrond: _weg, ...zonder } = was;
        await layoutStore.save(zonder);
      }
      // Via Instellingen naar Je huis (besluit 317: Kamers en indeling is weg).
      await naarInstelling(p, 'jehuis.html');
      await p.waitForFunction(`window.tekenaar && document.querySelector('#wand #tekening [data-l="vlak"] g')`);
      if (await p.evaluate<boolean>('window.tekenaar.isLeeg()')) {
        await p.locator('#wand [data-ht="indeling"]').first().click();
        await expect.poll(() => p.evaluate<boolean>('window.tekenaar.isLeeg()')).toBe(false);
      }
      // Een vak trekken in de grootste ruimte, met de vinger, en het is bewaard.
      const plek = await p.evaluate<[number, number] | null>(`(() => {
        const t = window.tekenaar; const v = t.vloer();
        const m = Object.values(t.maten()).sort((a, b) => b.n - a.n)[0].r;
        const lijnen = (as) => huistekenen.randen(v, huistekenen.isMuur).filter((r) => r.as === as).map((r) => r.op);
        const vrij = (lijst, ...op) => op.every((o) => lijst.every((l) => Math.abs(l - o) >= 4));
        const xs = lijnen('x'); const ys = lijnen('y');
        for (let y = m.y0 + 6; y + 28 <= m.y1; y++) for (let x = m.x0 + 6; x + 28 <= m.x1; x++) {
          if (vrij(xs, x, x + 6, x + 12, x + 16, x + 22) && vrij(ys, y, y + 6, y + 16, y + 22)) return [x - t.MARGE, y - t.MARGE];
        }
        return null;
      })()`);
      expect(plek).not.toBeNull();
      const [x0, y0] = plek!;
      const v = await vinger(p);
      const voor = Object.keys(await v.stand()).length;
      await v.veeg([x0 / 10, y0 / 10], [(x0 + 8) / 10, (y0 + 8) / 10], [(x0 + 16) / 10, (y0 + 16) / 10]);
      expect(Object.keys(await v.stand()).length).toBe(voor + 1);
      await expect.poll(() => p.locator('#wand [data-bewaard]').textContent(), { timeout: 10_000 }).toBe('Bewaard');
      expect(fouten).toEqual([]);
    } finally {
      if (was) await layoutStore.save(was);
      await context.close();
    }
  }, 60_000);

  it('route 1: een huis inrichten, van Welkom tot Thuis', async () => {
    const { context, p, fouten } = await routeOpWand();
    const was = layoutStore.current;
    try {
      // Inrichten via zoeken bij Instellingen (besluit 323).
      await p.locator('#wand #balk a.onder').click();
      await p.waitForURL(/instellingen\.html/);
      await p.locator('#wand [data-zoek]').fill('inrichten');
      await p.locator('#wand [data-gevonden] a[href="inrichten.html"]').click();
      await p.waitForURL(/inrichten\.html/);
      const kaart = p.locator('#wand [data-kaart]');
      await p.locator('#wand [data-welkom] a', { hasText: 'Begin' }).click();
      // Elke stap: Ja als het een voorstel is, Volgende als het kan, anders Later; tot Klaar.
      for (let i = 0; i < 20 && !/#klaar$/.test(p.url()); i++) {
        const ja = kaart.locator('[data-ja]');
        const volgende = kaart.locator('[data-volgende]');
        await kaart.locator('[data-ja], [data-volgende], [data-later]').first().waitFor({ timeout: 10_000 });
        // De stap tekent een beeld na het wisselen van het adres: niet de knoppen van de vorige nemen.
        await p.waitForTimeout(400);
        const hash = p.url();
        if (await ja.count()) await ja.click();
        else if ((await volgende.count()) && (await volgende.isEnabled())) await volgende.click();
        else await kaart.locator('[data-later]').click();
        await expect.poll(() => p.url(), { timeout: 10_000 }).not.toBe(hash);
      }
      expect(p.url()).toMatch(/#klaar$/);
      expect(fouten).toEqual([]);
    } finally {
      if (was) await layoutStore.save(was);
      await context.close();
    }
  }, 120_000);

  /*
   * De laadgrens zelf kiezen (ronde Energie): geven de auto en de laadpaal hem
   * niet door, dan staan in het blad van de auto 80, 90 en 100%. Daarna de pagina
   * Auto met wat de auto en de laadpaal nog meer zeggen: hoe oud de lading is,
   * voor hoeveel dagen het bereik is, een pasje dat ontbreekt, wat de Sense per
   * fase toelaat en wat er per maand geladen is. Eén test, achteraan, zodat de
   * verdeling van de tests over de vier delen niet verschuift.
   */
  it('kiest de laadgrens in het blad van de auto als niets hem doorgeeft, en toont op Auto wat de auto en de laadpaal nog meer zeggen, en onder Energie een kaart naar de auto en naar de pagina Aansluiting, en bedient de zonwering bij Apparaten, met de autokaart naar de pagina Auto, op de wand en de telefoon', async () => {
    for (const [stand, scherm] of [
      ['wand', { viewport: { width: 1280, height: 800 } }],
      ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ] as [string, BrowserContextOptions][]) {
        const context = await browser.newContext({ ...scherm, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        const bewaard: { laden?: { instelling?: Record<string, { laadgrens?: number }> } }[] = [];
        const id = `proef-toyota-${stand}`;
        await p.route('**/api/aansluiting', async (route) => {
          if (route.request().method() === 'POST') bewaard.push(route.request().postDataJSON() as (typeof bewaard)[number]);
          // Zoals een Zaptec met een Toyota: niemand meet de laadgrens. Ook in het antwoord op bewaren.
          const res = await route.fetch();
          if (!res.ok()) return route.fulfill({ response: res });
          const view = (await res.json()) as Record<string, unknown>;
          const apparaat = (x: { id: string; naam: string; rol: string; wat: string[] }) => ({ merk: null, aan: true, zelf: false, stroomA: null, kanBedienen: false, bedienen: false, ...x });
          view['laden'] = {
            apparaten: [apparaat({ id, naam: 'Toyota bZ4X', rol: 'auto', wat: ['lading', 'bereik', 'thuis'] }), apparaat({ id: 'proef-zaptec', naam: 'Laadpaal', rol: 'laadpaal', wat: ['kabel', 'vermogen'] })],
            kandidaten: [],
            evcc: [],
            instelling: {},
          };
          await route.fulfill({ response: res, json: view });
        });
        try {
          await p.goto(`${baseUrl}/apparaten.html#laden-${id}`);
          const knop = (pct: number) => p.locator(`[data-laad="grens"][data-waarde="${pct}"] >> visible=true`).first();
          await knop(80).waitFor({ timeout: 10_000 });
          expect(await p.locator('[data-laad="grens"] >> visible=true').allTextContents()).toEqual(['80%', '90%', '100%']);
          // Bovenin Hele pagina naar de pagina Auto, naast sluiten (zoals Aansluiting); onderaan geen tekstlink meer.
          const blad = p.locator('.hand-blad >> visible=true').first();
          expect(await blad.locator('.hand-boven .naarpag').getAttribute('href')).toBe(`auto.html#${id}`);
          expect(await blad.locator('.hand-boven .naarpag').textContent()).toBe('Hele pagina ›');
          expect(await blad.locator('a.hand-terug[href^="auto.html"]').count()).toBe(0);
          if (stand === 'telefoon') await knop(80).tap();
          else await knop(80).click();
          await expect.poll(() => bewaard.length, { timeout: 5_000 }).toBe(1);
          expect(bewaard[0]!.laden?.instelling?.[id]?.laadgrens).toBe(80);
          await expect.poll(() => knop(80).getAttribute('aria-pressed'), { timeout: 5_000 }).toBe('true');
          if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-laadgrens-${stand}.png`) });
          // Nog een tik op dezelfde: weer weg.
          if (stand === 'telefoon') await knop(80).tap();
          else await knop(80).click();
          await expect.poll(() => bewaard.length, { timeout: 5_000 }).toBe(2);
          expect(bewaard[1]!.laden?.instelling?.[id]).not.toHaveProperty('laadgrens');

          // De pagina Auto met een Toyota aan een Zaptec die op een pasje wacht.
          const nu = Date.now();
          const auto = {
            id, naam: 'Toyota bZ4X', pct: 57, aangesloten: true, laadt: false, vermogenW: 0, bereikKm: 306, plek: null, paalPlek: null, accuKWh: null, laadpaal: 'proef-zaptec', paalNaam: 'Laadpaal',
            paalStroomA: { min: 6, max: 10 }, laadgrens: 90, stroomA: [0, 0, 0], volOm: null, thuis: true, kabelSinds: null, wegSinds: null, fout: null,
            gemetenOm: new Date(nu - 5 * 3_600_000).toISOString(), wachtOpPasje: true, toegestaanA: [10, 25, 25],
          };
          await p.route('**/api/huis', async (route) => {
            const res = await route.fetch();
            if (!res.ok()) return route.fulfill({ response: res });
            const huis = (await res.json()) as Record<string, unknown>;
            huis['opslag'] = { batterij: null, auto, autos: [auto] };
            await route.fulfill({ response: res, json: huis });
          });
          await p.route('**/api/laadbeurten*', (route) => route.fulfill({ json: { beurten: {
            dagen: 7, kWh: 12.4, zonKWh: null, kosten: null, perUur: false, statistiek: true, kmPerDag: 34,
            beurten: [{ van: new Date(nu - 30 * 3_600_000).toISOString(), tot: new Date(nu - 27 * 3_600_000).toISOString(), bezig: false, kWh: 12.4, zonKWh: null, kosten: null }],
            maanden: [{ startMs: Date.UTC(2026, 9, 1), kWh: 310.4 }, { startMs: Date.UTC(2026, 10, 1), kWh: 42.6 }],
          } } }));
          await p.goto(`${baseUrl}/auto.html#${id}`);
          const tekst = () => p.locator('main').innerText();
          await expect.poll(tekst, { timeout: 10_000 }).toContain('okt 310 kWh · nov 42,6 kWh');
          const t = await tekst();
          for (const zin of ['Wacht op een pasje', '306 km, genoeg voor 9 dagen', 'gemeten ', 'Nu toegestaan per fase', '10 · 25 · 25 A', 'Hij laadt pas na een pasje']) expect(t).toContain(zin);
          // De wand scrolt nooit.
          if (stand === 'wand') expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
          if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-auto-${stand}.png`), fullPage: stand === 'telefoon' });
          // Onder Energie (eerst Opbrengst) een kaart naar de auto, met de bliksem in het menu.
          await p.goto(`${baseUrl}/opbrengst.html`);
          const naarAuto = p.locator('[data-autoingang] >> visible=true').first();
          await naarAuto.waitFor({ timeout: 10_000 });
          expect(await naarAuto.getAttribute('href')).toBe(`auto.html#${id}`);
          expect(await naarAuto.innerText()).toContain('57%');
          await expect.poll(() => p.locator('[data-autoingang] >> visible=true').first().innerText(), { timeout: 5_000 }).toContain('1 laadbeurt deze week');
          expect(await p.locator(stand === 'wand' ? '#balk [aria-current="page"]' : '#tabs [aria-current="page"]').innerText()).toBe('Energie');
          if (stand === 'telefoon') {
            // Op de telefoon de naam van de tab bovenaan, zoals Vandaag en Apparaten.
            expect(await p.locator('#tel .paginanaam').innerText()).toBe('Energie');
            // In Home Assistant in de browser kan het paneel hoger zijn dan het scherm: de tabbalk blijft in beeld.
            await p.route(`${baseUrl}/omhulsel.html`, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;overflow:hidden"><iframe src="opbrengst.html" style="border:0;width:100%;height:944px;display:block"></iframe></body>' }));
            await p.goto(`${baseUrl}/omhulsel.html`);
            const vak = p.frameLocator('iframe');
            await vak.locator('#tabs a').first().waitFor({ timeout: 10_000 });
            await expect.poll(() => vak.locator('#tabs').evaluate((el) => Math.round(el.getBoundingClientRect().bottom)), { timeout: 5_000 }).toBeLessThanOrEqual(844);
            // Op Thuis schuift de vraagbalk mee: hij staat boven de tabbalk, niet ervoor.
            await p.route(`${baseUrl}/omhulsel-thuis.html`, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;overflow:hidden"><iframe src="thuis.html" style="border:0;width:100%;height:944px;display:block"></iframe></body>' }));
            await p.goto(`${baseUrl}/omhulsel-thuis.html`);
            const thuisVak = p.frameLocator('iframe');
            await thuisVak.locator('#tel .vraagbalk').waitFor({ timeout: 10_000 });
            await expect.poll(() => thuisVak.locator('#tabs').evaluate((el) => Math.round(el.getBoundingClientRect().bottom)), { timeout: 5_000 }).toBeLessThanOrEqual(844);
            const tabsBoven = await thuisVak.locator('#tabs').evaluate((el) => el.getBoundingClientRect().top);
            expect(await thuisVak.locator('#tel .vraagbalk').evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(tabsBoven);
            // In de app van Home Assistant schuift er niets: de app houdt de onderkant zelf vrij (11-12, iPhone).
            await p.route(`${baseUrl}/omhulsel-app.html`, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><script>window.externalApp = { getExternalAuth() {} };</script><body style="margin:0;overflow:hidden"><iframe src="thuis.html" style="border:0;width:100%;height:944px;display:block"></iframe></body>' }));
            await p.goto(`${baseUrl}/omhulsel-app.html`);
            const appVak = p.frameLocator('iframe');
            await appVak.locator('#tel .vraagbalk').waitFor({ timeout: 10_000 });
            await expect.poll(() => p.frame({ url: /thuis\.html/ })!.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--onder-buiten').trim()"), { timeout: 5_000 }).toBe('0px');
            // En de thuisstreep telt er niet mee: die ruimte houdt de app al vrij (12-12, iPhone: de balken stonden te hoog).
            expect(await p.frame({ url: /thuis\.html/ })!.evaluate("document.documentElement.classList.contains('sc-ha-app') && getComputedStyle(document.documentElement).getPropertyValue('--veilig-onder').trim()")).toBe('0px');
            await p.goto(`${baseUrl}/opbrengst.html`);
          }
          // De pagina Aansluiting (ronde Energie): de drukste momenten uit de statistiek, en wat er nu kan.
          const dagen = Array.from({ length: 30 }, (_, k) => {
            const dag = new Date(Date.UTC(2026, 10, 4 + k)).toISOString().slice(0, 10);
            return k === 13 ? { dag, a: 23, fase: 'L2', ms: Date.UTC(2026, 10, 17, 18), uur: 18 } : k % 9 === 4 ? { dag, a: null, fase: null, ms: null, uur: null } : { dag, a: 12 + (k % 7), fase: 'L1', ms: Date.UTC(2026, 10, 4 + k, 17), uur: 17 };
          });
          const pieken = { meters: true, zekeringA: 25, grensA: 23, fasen: ['L1', 'L2', 'L3'], dagen, maanden: [{ maand: '2026-10', a: 19, fase: 'L1' }, { maand: '2026-11', a: 23, fase: 'L2' }], hoogst: dagen[13], boven: { drempelA: 20, dagen: 1, van: 27, vorigJaar: null }, perFase: [{ id: 'L1', a: 15 }, { id: 'L2', a: 13.5 }, { id: 'L3', a: null }], drukst: { vanUur: 17, totUur: 19, dagen: 26, van: 27, fase: 'L1' }, ooit: { a: 24, fase: 'L2', maand: '2026-01' } };
          await p.route('**/api/fasen/pieken', (route) => route.fulfill({ json: pieken }));
          await p.route('**/api/fasen', (route) => route.fulfill({ json: { meters: true, margeA: 2, fasen: [{ id: 'L1', nuA: 9, zekeringA: 25, piekA: 12, piekMs: null, dag: [] }, { id: 'L2', nuA: 16, zekeringA: 25, piekA: 16, piekMs: null, dag: [] }, { id: 'L3', nuA: null, zekeringA: 25, piekA: null, piekMs: null, dag: [] }] } }));
          await p.reload();
          const naarAansl = p.locator('[data-aanslingang] >> visible=true').first();
          await naarAansl.waitFor({ timeout: 10_000 });
          expect(await naarAansl.getAttribute('href')).toBe('aansluiting.html');
          expect(await naarAansl.innerText()).toContain('Drukste moment in 30 dagen, op L2');
          await p.goto(`${baseUrl}/aansluiting.html`);
          const zichtbaar = () => p.locator('body').innerText();
          await expect.poll(zichtbaar, { timeout: 10_000 }).toContain('Je drukste moment: 23 A op L2');
          await expect.poll(zichtbaar, { timeout: 5_000 }).toContain('nog 7 A ruimte tot 23 A');
          const a = await zichtbaar();
          for (const zin of ['De pieken vallen tussen 17:00 en 19:00', '26 van de 27 dagen', 'Tik op een staaf voor die dag']) expect(a).toContain(zin);
          if (stand === 'wand') for (const zin of ['17 november, tussen 18:00 en 19:00, op L2', 'van de 27 dagen met een meting', 'Je hoogste piek ooit: 24 A, januari 2026', 'Zekering 3 × 25 A', 'Als het krap wordt']) expect(a).toContain(zin);
          // Een dag aantikken, dan per maand.
          await p.locator('[data-staaf="2026-11-17"] >> visible=true').first().click();
          await expect.poll(zichtbaar, { timeout: 5_000 }).toContain('17 november: 23 A op L2, tussen 18:00 en 19:00');
          await p.locator('button[data-blik="maanden"] >> visible=true').first().click();
          await p.locator('[data-staaf="2026-10"] >> visible=true').first().click();
          await expect.poll(zichtbaar, { timeout: 5_000 }).toContain('Oktober 2026, hoogst 19 A op L1');
          if (stand === 'wand') expect(await p.evaluate('document.scrollingElement.scrollHeight <= innerHeight')).toBe(true);
          if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-aansluiting-${stand}.png`), fullPage: stand === 'telefoon' });
          // De zonwering bij Apparaten (ronde Energie): een screen met een schuif, en een zonnescherm dat niets terugmeldt.
          const scherm = (id: string, naam: string, positiePct: number | null, extra: Record<string, unknown>) => ({ id, naam, haNaam: naam, soort: 'screen', stand: '', standCode: positiePct == null ? 'zonder-terugmelding' : 'deels', aan: positiePct != null && positiePct < 100, helderheidPct: null, positiePct, actuatorId: null, zone: null, groepen: [], dimbaar: false, kleurtemp: false, meting: null, klimaat: null, meetKamer: false, scherm: extra });
          const huis = { etages: [{ id: 'begane-grond', naam: 'Begane grond', ruimtes: [{ id: 'woonkamer', naam: 'Woonkamer', apparaten: [scherm('cover.screen_groot', 'Screen groot', 40, { terugmelding: true, standKiezen: true }), scherm('cover.zonnescherm', 'Zonnescherm', null, { terugmelding: false, standKiezen: false, zonnescherm: true })] }] }], zonderRuimte: [], verborgen: [], schermenBedienen: true, lichtBedienen: true, opslag: { batterij: null, auto, autos: [auto] } };
          await p.route('**/api/huis', (route) => route.fulfill({ json: huis }));
          const opdrachten: unknown[] = [];
          await p.route('**/api/scherm', (route) => {
            opdrachten.push(route.request().postDataJSON());
            return route.fulfill({ json: { ok: true } });
          });
          await p.evaluate(() => localStorage.setItem('sc-apparaten-soort', 'zonwering'));
          await p.goto(`${baseUrl}/apparaten.html`);
          const kant = stand === 'wand' ? '#wand' : '#tel';
          const groot = p.locator(`${kant} .app.screen[data-scherm="cover.screen_groot"]`);
          await groot.waitFor({ timeout: 10_000 });
          expect(await p.locator(`${kant} [data-soorten] [data-naar="zonwering"]`).innerText()).toContain('Zonwering');
          expect(await p.locator(`${kant} [data-soort="zonwering"] h2`).innerText()).toContain('Screen groot staat op 60%');
          expect(await groot.innerText()).toContain('60%');
          const luifel = p.locator(`${kant} .app.screen[data-scherm="cover.zonnescherm"]`);
          for (const zin of ['Uitvouwen', 'Stop', 'Inklappen', 'meldt niet waar het staat']) expect(await luifel.innerText()).toContain(zin);
          expect(await luifel.locator('[data-schermschuif]').count()).toBe(0);
          expect(await groot.locator('.kaartnaam').count()).toBe(1);
          await groot.locator('[data-actie="dicht"]').click();
          await expect.poll(() => groot.locator('[data-actie="dicht"]').getAttribute('aria-pressed'), { timeout: 5_000 }).toBe('true');
          await luifel.locator('[data-actie="open"]').click();
          await groot.locator('[data-schermschuif]').fill('30');
          await expect.poll(() => opdrachten.length, { timeout: 5_000 }).toBe(3);
          expect(opdrachten).toEqual([{ id: 'cover.screen_groot', actie: 'dicht' }, { id: 'cover.zonnescherm', actie: 'open' }, { id: 'cover.screen_groot', actie: 'stand', standPct: 70 }]);
          if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', `-zonwering-${stand}.png`), fullPage: stand === 'telefoon' });
          // De auto bij Auto en laden: de kaart gaat naar de pagina Auto, Instellen opent het blad.
          await p.locator(`${kant} [data-soorten] [data-naar="auto"]`).click();
          const autoKaart = p.locator(`${kant} .autokaart`);
          await autoKaart.waitFor({ timeout: 5_000 });
          for (const zin of ['Toyota bZ4X', '57%', 'Wacht op een pasje', '306 km bereik', 'laadgrens 90%', 'Pagina Auto', 'Instellen']) expect(await autoKaart.innerText()).toContain(zin);
          await autoKaart.locator('button.instel').click();
          await p.locator('[data-laad="grens"] >> visible=true').first().waitFor({ timeout: 5_000 });
          await p.keyboard.press('Escape');
          await expect.poll(() => p.locator('[data-laad="grens"] >> visible=true').count(), { timeout: 5_000 }).toBe(0);
          // Midden op de kaart, op de balk: de hele kaart is de link.
          await autoKaart.click({ position: { x: 60, y: 100 } });
          await expect.poll(() => p.url(), { timeout: 5_000 }).toContain(`/auto.html#${id}`);
          expect(fouten).toEqual([]);
        } finally {
          await context.close();
        }
    }
  }, 90_000);

  /*
   * Telefoon en toegankelijkheid (kwaliteitsronde 3, blok 4). F8: op de telefoon raakt een vinger elk
   * tikdoel over minstens 44 bij 44 px, op elke pagina. De meting prikt rondom elk doel (TIKDOELEN_44).
   */
  it('raakt op de telefoon elk tikdoel over minstens 44 bij 44 px, op elke pagina (F8)', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; apparaten: unknown[] }[] }[] };
    const vol = huisNu.etages.flatMap((e) => e.ruimtes).sort((x, y) => y.apparaten.length - x.apparaten.length)[0]!;
    const paginas = ['thuis.html', 'vandaag.html', 'tedoen.html', 'apparaten.html', 'toevoegen.html', 'opbrengst.html', 'aansluiting.html', 'sluipverbruik.html', 'auto.html', 'assistent.html', `kamer.html#${encodeURIComponent(vol.id)}`, 'instellingen.html', 'comfort.html', `comfort.html#${encodeURIComponent(vol.id)}`, 'energie.html', 'functies.html', 'huis-kan.html', 'klaarzetten.html', 'toegang.html', 'bewoners.html', 'gepland.html', 'jij.html', 'motor.html', 'over.html', 'jehuis.html', 'inrichten.html#welkom', 'inrichten.html#warmte'];
    const klein: string[] = [];
    try {
      for (const pagina of paginas) {
        await p.goto(`${baseUrl}/${pagina}`);
        await p.waitForTimeout(1500);
        for (const doel of await p.evaluate<string[]>(TIKDOELEN_44)) klein.push(`${pagina}: ${doel}`);
      }
      expect(klein).toEqual([]);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 150_000);

  /*
   * F22 (kwaliteitsronde 3): Klimaat op de wand. De keuzelijst bij een apparaat is zo breed als zijn langste
   * keuze ("Houdt op temperatuur" werd afgekapt), en de regel bij de schakelaar loopt er niet tegenaan.
   */
  it('kapt bij Klimaat op de wand geen keuze af, en de regel raakt de schakelaar niet (F22)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'nl-NL' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      const huisNu = (await (await fetch(`${baseUrl}/api/huis`)).json()) as { etages: { ruimtes: { id: string; zoneId?: string | null }[] }[] };
      const kamers = huisNu.etages.flatMap((e) => e.ruimtes).filter((r) => r.zoneId);
      expect(kamers.length).toBeGreaterThan(0);
      let keuzes = 0;
      for (const kamer of kamers) {
        await p.goto(`${baseUrl}/comfort.html#${encodeURIComponent(kamer.id)}`);
        await p.locator('#wand [data-zorgt]').first().waitFor({ timeout: 10_000 });
        await p.waitForTimeout(300);
        const meting = await p.evaluate<{ te: string[]; keuzes: number }>(`(() => {
          const te = [];
          const lijsten = [...document.querySelectorAll('#wand [data-zorgt] select')].filter((s) => s.getClientRects().length);
          for (const s of lijsten) {
            // Zonder grens zo breed als de langste keuze: zo breed moet hij ook nu zijn.
            const k = s.cloneNode(true);
            k.style.maxWidth = 'none';
            s.after(k);
            const nodig = k.getBoundingClientRect().width;
            k.remove();
            if (s.getBoundingClientRect().width + 1 < nodig) te.push('keuze ' + s.options[s.selectedIndex]?.text + ': ' + Math.round(s.getBoundingClientRect().width) + ' van ' + Math.round(nodig));
          }
          for (const r of document.querySelectorAll('#wand .regel')) {
            const wat = r.querySelector('.wat'), sch = r.querySelector('.schakelaar');
            if (!wat || !sch || !r.getClientRects().length) continue;
            const tekst = [...wat.querySelectorAll('*'), wat].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().right);
            if (Math.max(...tekst) > sch.getBoundingClientRect().left - 2) te.push('regel ' + wat.innerText.trim() + ' raakt de schakelaar');
            if (wat.scrollWidth > wat.clientWidth + 1) te.push('regel ' + wat.innerText.trim() + ' loopt over');
          }
          return { te, keuzes: lijsten.length };
        })()`);
        keuzes += meting.keuzes;
        expect(meting.te, kamer.id).toEqual([]);
      }
      expect(keuzes).toBeGreaterThan(0);
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 60_000);

  /*
   * Welkom van Inrichten op de telefoon (gemeld door Ricardo 8-12): wat er gevonden is staat als raster in één
   * keer in beeld, zonder opzij schuiven; een tik met de vinger op een getal opent nog steeds de lijst.
   */
  it('toont bij Welkom op de telefoon alle getallen in één keer, en een tik opent de lijst', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC', locale: 'nl-NL', reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
    await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
    await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
    const p = await context.newPage();
    const fouten: string[] = [];
    p.on('pageerror', (e) => fouten.push(e.message));
    try {
      await p.goto(`${baseUrl}/inrichten.html#welkom`);
      const rij = p.locator('#tel [data-welkom] [data-wk-getallen]');
      await rij.locator('[data-lijst="apparaten"]').waitFor({ timeout: 10_000 });
      const vak = await rij.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const kinderen = [...el.children].map((k) => k.getBoundingClientRect());
        return { schuift: el.scrollWidth > el.clientWidth + 1, n: kinderen.length, binnen: kinderen.every((k) => k.left >= r.left - 1 && k.right <= r.right + 1 && k.right <= 390), hoog: Math.min(...kinderen.map((k) => k.height)) };
      });
      expect(vak.schuift).toBe(false);
      expect(vak.n).toBeGreaterThanOrEqual(3);
      expect(vak.binnen).toBe(true);
      expect(vak.hoog).toBeGreaterThanOrEqual(44);
      // De knop Begin staat nog op het eerste scherm.
      const begin = (await p.locator('#tel .wk-begin').boundingBox())!;
      expect(begin.y + begin.height).toBeLessThanOrEqual(844);
      // Een tik met de vinger (aanraken, geen muis) op Apparaten opent de lijst.
      const knop = (await rij.locator('[data-lijst="apparaten"]').boundingBox())!;
      await p.touchscreen.tap(knop.x + knop.width / 2, knop.y + knop.height / 2);
      await expect.poll(() => p.locator('#tel [data-welkom] [data-wk-getallen]').isVisible(), { timeout: 5_000 }).toBe(false);
      if (process.env.HEMS_PAGE_SHOT) await p.screenshot({ path: process.env.HEMS_PAGE_SHOT.replace('.png', '-welkom-lijst.png') });
      expect(fouten).toEqual([]);
    } finally {
      await context.close();
    }
  }, 40_000);

  /*
   * Toegankelijkheid (kwaliteitsronde 3): de naam van een knop begint met wat je ziet (wie met spraak bedient,
   * zegt "klik Dag"), geen knop in een knop (de camerakaart), en elke pagina begint met Naar de inhoud.
   */
  it('noemt knoppen zoals je ze ziet, zonder knop in een knop, met Naar de inhoud vooraan (axe)', async () => {
    const nu = Date.now();
    const deurbelWas = extraDeurbel;
    extraDeurbel = { camera: 'camera.deurbel_duidelijk', naam: 'Deurbel', laatsteMs: nu - 30 * 60_000 };
    try {
      for (const [stand, opties] of [
        ['wand', { viewport: { width: 1280, height: 800 } }],
        ['telefoon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
      ] as const) {
        const context = await browser.newContext({ ...opties, timezoneId: 'UTC', locale: 'nl-NL' });
        await context.addCookies([{ name: 'hems_sessie', value: sessionId, url: baseUrl }]);
        await context.addInitScript(() => localStorage.setItem('sc-rondleiding-gezien', '2'));
        await context.route((url) => !url.href.startsWith(baseUrl), (route) => route.abort());
        const p = await context.newPage();
        const fouten: string[] = [];
        p.on('pageerror', (e) => fouten.push(e.message));
        try {
          for (const pagina of ['thuis.html', 'apparaten.html', 'assistent.html', 'huis-kan.html', 'energie.html', 'jehuis.html', 'opbrengst.html', 'instellingen.html']) {
            await p.goto(`${baseUrl}/${pagina}`);
            await p.waitForTimeout(1500);
            // Op de telefoon staat de soort dicht (een regel met het aantal): de kaart is er wel.
            if (pagina === 'apparaten.html') await p.locator(`${stand === 'wand' ? '#wand' : '#tel'} .app.cam`).first().waitFor({ state: 'attached', timeout: 10_000 });
            await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
            const fout = await p.evaluate(async () => {
              const axe = (globalThis as unknown as { axe: { run: (ctx: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
              const r = await axe.run((globalThis as unknown as { document: unknown }).document, { runOnly: { type: 'rule', values: ['label-content-name-mismatch', 'nested-interactive', 'skip-link', 'bypass'] } });
              return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
            });
            expect(fout, `${stand} ${pagina}`).toEqual([]);
          }
          // Op de wand: de eerste Tab is Naar de inhoud, Enter zet de focus op de inhoud, voorbij de kop en het menu.
          if (stand === 'wand') {
            await p.goto(`${baseUrl}/thuis.html`);
            await p.locator('#wand [data-gevoel-tik="te_koud"]').waitFor({ timeout: 10_000 });
            await p.keyboard.press('Tab');
            expect(await p.evaluate(() => (globalThis as unknown as { document: { activeElement: { className: string; textContent: string } } }).document.activeElement.textContent)).toBe('Naar de inhoud');
            expect(await p.locator('.naarinhoud').evaluate((el) => el.getBoundingClientRect().top >= 0)).toBe(true);
            await p.keyboard.press('Enter');
            expect(await p.evaluate(() => (globalThis as unknown as { document: { activeElement: { closest: (s: string) => unknown } } }).document.activeElement.closest('#wand main') != null)).toBe(true);
            await p.keyboard.press('Tab');
            expect(await p.evaluate(() => (globalThis as unknown as { document: { activeElement: { closest: (s: string) => unknown } } }).document.activeElement.closest('#balk') == null)).toBe(true);
            // De camerakaart: de naam is de knop naar het blad, met Enter.
            await p.goto(`${baseUrl}/apparaten.html`);
            const cam = p.locator('#wand .app.cam').first();
            await cam.waitFor({ timeout: 10_000 });
            expect(await cam.getAttribute('role')).toBeNull();
            await cam.locator('.kaartnaam').focus();
            await p.keyboard.press('Enter');
            await p.locator('.camblad >> visible=true').first().waitFor({ timeout: 5_000 });
          }
          expect(fouten).toEqual([]);
        } finally {
          await context.close();
        }
      }
    } finally {
      extraDeurbel = deurbelWas;
    }
  }, 120_000);
});
