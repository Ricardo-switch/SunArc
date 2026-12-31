/**
 * Het huis: de indeling, het huis zelf, en licht, scènes en schermen bedienen.
 *
 * Geknipt uit server.ts (besluit 180): letterlijk, met de
 * context `d` in plaats van de webserver zelf.
 */

import { ERF_BRONNEN, LAMP_SOORTEN, type LampSoort, MANIEREN, HUIS_STAPPEN, type HuisStap, OUTSIDE_FLOOR, EIGEN_ID, type Manier, floorName, floorOrder, hoortBijVerwarming, standardFloors, type ErfBron, type ErfGrens, type GrensBron, leesErfGrens } from '../layout.js';
import { vulGrens, zonderRestBuiten, type Erf } from '../kadaster.js';
import { draaiHuis, KAMER_KEUZES, type KamerKeuze } from '../huisdraai.js';
import { kapVan } from '../house.js';
import { isTuinNaam } from '../house-indeling.js';
import { dagVan } from '../../core/opmaak.js';
import { readJson, sendJson } from '../http.js';
import { MAX_PLATTEGROND, PlattegrondStore } from '../plattegrond.js';
import { taalVan, type Diensten, type Verzoek } from '../diensten.js';
import { OP_VANDAAG } from '../buitenklimaat.js';
import { brugVerzoek, dagdeelTot, doelTot } from '../klimaatbrug.js';
import { SOORT_KEUZES, type SoortKeuze, GEBOUW_OP_ERF, erfNaarHuis, gebouwNieuw, schuifMetVak, ruimteInVak, rekMetVak, blokVak, garageUitKamers, opTeNoemen, opruimen, type VakMaat, EIGEN_SOORTEN, type EigenSoort, bronVanDaken, bronVorm, dakenKopie, dakenMetBron, vormTerug, DEEL, tekeningOmzetten, zoneUitTekening, eenPapier, erfOm, verschuifOpeningen, type Opening, ERBIJ_SOORTEN, gebouwDak, gebouwErbij, gebouwSoort, gebouwHoort, gebouwVleugel, gebouwWeg, gebouwMaat, gebouwBestaatNiet, gebouwTerug, gebouwAfdak, gebouwRand, naVoorkant, staatGedraaid, stratenMetKant, straatKies, voorkantUitStraat, voorkantVan, type StraatKant, huisUitTekening, kaartVernieuwd, gebouwKapel, woningUitKaart, woningUitMuren, type ErbijSoort, etageHoogtes, metVliering, kaalGebouw, lagenOnderDak, tekenSoort, tekenVingerafdruk, bijfuncties, verschuif, VORM_BRONNEN, zoneVanPlek, type BronVorm, type TekenRuimte, type TekenSoort, type Vak, type VormBron } from '../huistekening.js';
import { DAKVORMEN, KANTEN4, type Kant4, leesDaken, leesKapellen, type Daken, type Dakvorm, type Xy } from '../daken.js';

/** De keuze bij Steekt het dak hier uit? (besluit 400): een kant, een maat en of het dak blijft of korter wordt. */
const randKeuze = (v: unknown): { kant: Kant4; m: number; dak: 'blijft' | 'korter' } | null => {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  return (KANTEN4 as readonly unknown[]).includes(r['kant']) && typeof r['m'] === 'number' && (r['dak'] === 'blijft' || r['dak'] === 'korter') ? { kant: r['kant'] as Kant4, m: r['m'], dak: r['dak'] } : null;
};
import { validateConnection } from '../aansluiting.js';
import { kamerActie, nieuweKamers, ookInHa, vraagKamers } from '../kamers-ha.js';
import { kaartBronnen } from './energie.js';
import { haaltWeg, JeHuisStore, metTekening, type Stand, type Waarom } from '../jehuis-bewaard.js';
import { allesWeg, beginStand, vormWeg, gebruikProef, leesOpnieuw, metErfKamer, opDeKaart, opnieuwOpKaart, proefMetKeuzes, zelfGetekend, zonderTekening } from '../jehuis-opnieuw.js';
import { perTaal } from '../../taal/index.js';

/** Losse zinnen van dit bestand, per taal (besluit 344). */
const TAAL_ZIN = perTaal('huisRoute');

/** Per indeling één bestand met wat Je huis bewaart (stap 1), naast de indeling. */
const jeHuisVan = new WeakMap<object, JeHuisStore>();
function jeHuis(store: object & { readonly logDir?: string }): JeHuisStore | null {
  if (!store.logDir) return null;
  let j = jeHuisVan.get(store);
  if (!j) {
    j = new JeHuisStore(store.logDir);
    jeHuisVan.set(store, j);
  }
  return j;
}
/** De plattegronden onder de tekening, ook naast de indeling. */
const plattegrondVan = new WeakMap<object, PlattegrondStore>();
function plattegronden(store: object & { readonly logDir?: string }): PlattegrondStore | null {
  if (!store.logDir) return null;
  let p = plattegrondVan.get(store);
  if (!p) plattegrondVan.set(store, (p = new PlattegrondStore(store.logDir)));
  return p;
}
/** Wat de bewoner hoort als SunArc niet eerst een versie kon bewaren. */
const GEEN_VERSIE = 'SunArc kon je huis niet eerst bewaren; er is niets veranderd';

/** Een klimaatapparaat in een dichte ruimte buiten (besluit 432): waar, en wat er klaarstaat. Null als het ergens anders staat. */
function buitenVan(d: Diensten, id: string): { readonly buiten: string; readonly klaarOm: { readonly klaarMs: number; readonly uitMs: number; readonly gaatUitMs: number; readonly doelC: number; readonly voor: string | null; readonly begonnen: boolean; readonly beginMs: number | null; readonly wacht?: true } | null } | null {
  const b = d.options.buiten;
  const r = b?.ruimtes().find((x) => x.klimaat.some((k) => k.id === id));
  if (!b || !r) return null;
  const p = b.plan(id);
  return { buiten: r.id, klaarOm: p ? { klaarMs: p.klaarMs, uitMs: p.uitMs, gaatUitMs: b.uitVan(p), doelC: p.doelC, voor: p.voor, begonnen: p.begonnenMs != null, beginMs: p.begonnenMs ?? b.beginVan(p)?.beginMs ?? null, ...(p.wachtMs != null ? { wacht: true as const } : {}) } : null };
}

/** De routes van dit onderwerp; waar als het verzoek hier is afgehandeld. */
export async function huisRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, url, path, method } = v;
  if (path === '/api/indeling') {
    const door = d.options.layout;
    const taal = taalVan(url.searchParams.get('taal') ?? req.headers['x-taal']);
    const config = d.config();
    if (door == null || config == null) {
      sendJson(res, 503, { wachten: 'indelen staat niet aan' });
      return true;
    }
    if (method === 'POST') {
      let body: unknown;
      try {
        body = await readJson(req);
      } catch (error) {
        sendJson(res, 400, { fout: (error as Error).message });
        return true;
      }
      // Een actie met een kamer (besluit 362): op de indeling van nu, niet op die van de pagina.
      let nieuw = body;
      if (typeof body === 'object' && body != null && 'actie' in body) {
        const basis = door.store.current ?? door.proposal();
        const gebieden = door.gebieden?.() ?? null;
        if (basis == null || gebieden == null) {
          sendJson(res, 503, { fout: 'het huis is nog niet gelezen uit Home Assistant' });
          return true;
        }
        const uit = kamerActie(basis, body as Record<string, unknown>, gebieden);
        if (!uit.ok) {
          sendJson(res, uit.status, { fout: uit.reden });
          return true;
        }
        nieuw = uit.layout;
      }
      // Haalt dit veel van de tekening weg, zoals een etage met ruimtes erop: eerst een versie (stap 1).
      const waarom = haaltWeg(door.store.current, nieuw);
      const jh = waarom ? jeHuis(door.store) : null;
      if (jh && waarom) {
        try {
          await jh.versie(waarom, { daken: d.options.connection?.store.current?.daken ?? null, indeling: door.store.current });
        } catch {
          sendJson(res, 500, { fout: GEEN_VERSIE });
          return true;
        }
      }
      const result = await door.store.save(nieuw);
      if (result.ok) sendJson(res, 200, result.layout);
      else sendJson(res, result.status, { fout: result.reden });
      return true;
    }
    // Alles wat de bewerkstand nodig heeft om te kiezen, zonder zelf te rekenen.
    sendJson(res, 200, {
      indeling: door.store.current,
      voorstel: door.proposal(),
      // De etages van deze indeling, van boven naar beneden, en buiten (besluit 112);
      // de vaste etages als voorstel om toe te voegen.
      etages: [...floorOrder(door.store.current ?? door.proposal() ?? { kamers: [] }), OUTSIDE_FLOOR].map((id) => ({ id, standaardNaam: floorName(id, taal) })),
      standaard: standardFloors(taal),
      regelzones: config.zones.map((z) => ({ id: z.id, naam: z.name })),
    });
    return true;
  }

  if (path === '/api/huistekening') {
    await huistekeningRoute(d, v);
    return true;
  }

  if (path === '/api/plattegrond') {
    await plattegrondRoute(d, v);
    return true;
  }

  if (path === '/api/huis') {
    const house = d.options.house?.(taalVan(url.searchParams.get('taal') ?? req.headers['x-taal'])) ?? null;
    if (house == null) {
      sendJson(res, 503, { wachten: 'de etages en ruimtes komen van Home Assistant zodra die verbonden is' });
      return true;
    }
    // Of de knoppen voor licht echt schakelen, of zeggen dat het nog niet mag.
    // Wat voor verwarming de ketelthermostaat aanzet: Vandaag noemt de soort, niet de naam van de thermostaat (besluit 444).
    const soort = d.options.connection?.store.current?.verwarming?.soort ?? null;
    sendJson(res, 200, { ...house, ...(house.cv ? { cv: { ...house.cv, soort } } : {}), lichtBedienen: d.lichtMag(), schermenBedienen: d.schermMag() });
    return true;
  }

  if (path === '/api/scene') {
    const lights = d.options.lights;
    if (lights == null || !lights.scenesEnabled || !d.lichtMag()) {
      sendJson(res, 503, { wachten: 'scènes staan niet aan' });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'een scène zet je aan met een POST' });
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const result = await lights.scene(body);
    if (result.ok) sendJson(res, 200, { aan: true });
    else sendJson(res, result.status, { fout: result.reden });
    return true;
  }

  if (path === '/api/scherm') {
    const covers = d.options.covers;
    if (covers == null || !d.schermMag()) {
      sendJson(res, 503, { wachten: 'schermen bedienen staat niet aan' });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'een scherm bedien je met een POST' });
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const result = await covers.move(body);
    if (result.ok) sendJson(res, 200, { ok: true });
    else sendJson(res, result.status, { fout: result.reden });
    return true;
  }

  /*
   * Witgoed starten (besluit 238): GET per apparaat of het kan en waarom niet;
   * POST { id, start: true } drukt nu op de startknop.
   */
  if (path === '/api/witgoed') {
    const w = d.options.witgoed;
    const config = d.config();
    if (w == null || config == null) {
      sendJson(res, 503, { wachten: 'witgoed starten kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
      return true;
    }
    if (method === 'GET') {
      sendJson(res, 200, { apparaten: (config.deferrables ?? []).map((x) => ({ id: x.id, naam: x.name, ...w.stand(x.id) })) });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'witgoed: GET of POST' });
      return true;
    }
    const body = (await readJson(req).catch(() => null)) as Record<string, unknown> | null;
    if (typeof body?.['id'] !== 'string' || body['start'] !== true) {
      sendJson(res, 400, { fout: 'stuur { id, start: true }' });
      return true;
    }
    const uit = await w.nuStarten(body['id']);
    sendJson(res, uit.ok ? 200 : 409, uit.ok ? { ok: true } : { fout: uit.reden });
    return true;
  }

  /*
   * Een ruimte buiten met een eigen kachel (besluit 432): GET welke er zijn en
   * of ze op Vandaag staan, GET met id een schatting voor het blad, POST de
   * keuze voor Vandaag.
   */
  if (path === '/api/stroommeters') {
    // Welke stroommeter bij een elektrische verwarming hoort of kan horen (besluit 449).
    sendJson(res, 200, d.options.stroommeters?.() ?? { kamers: {}, gekoppeld: {} });
    return true;
  }

  if (path === '/api/buiten') {
    const b = d.options.buiten;
    if (!b) {
      sendJson(res, 200, { ruimtes: [] });
      return true;
    }
    await b.klaar();
    if (method === 'POST') {
      const body = (await readJson(req).catch(() => null)) as Record<string, unknown> | null;
      const keuze = OP_VANDAAG.find((x) => x === body?.['opVandaag']);
      if (typeof body?.['kamer'] !== 'string' || !keuze) {
        sendJson(res, 400, { fout: `stuur { kamer, opVandaag: ${OP_VANDAAG.join(', ')} }` });
        return true;
      }
      const ok = await b.kiesOpVandaag(body['kamer'], keuze);
      sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { fout: 'die ruimte is er niet' });
      return true;
    }
    const id = url.searchParams.get('id');
    if (id != null) {
      const getal = (naam: string) => (url.searchParams.get(naam) == null ? null : Number(url.searchParams.get(naam)));
      const [doel, uit, klaar] = [getal('doelC'), getal('uitMs'), getal('klaarMs')];
      if (doel == null || uit == null || ![doel, uit, klaar ?? 0].every(Number.isFinite)) {
        sendJson(res, 400, { fout: 'doelC en uitMs zijn een getal' });
        return true;
      }
      sendJson(res, 200, { schatting: await b.schat(id, doel, url.searchParams.get('voor'), uit, klaar), stroom: b.stroom(id, url.searchParams.get('voor')) });
      return true;
    }
    sendJson(res, 200, { ruimtes: b.ruimtes().map((r) => ({ id: r.id, naam: r.naam, soort: r.soort, temperatuurC: r.temperatuurC, meter: r.meter, apparaten: r.klimaat, opVandaag: b.opVandaag(r.id) })) });
    return true;
  }

  /*
   * Klimaat met de hand (besluit 235): GET wat er kan, per apparaat en per
   * stekker; POST een doel tot een tijd, een stekker aan, of terug.
   */
  if (path === '/api/hand') {
    const h = d.options.hand;
    const config = d.config();
    // Met de hand in twee richtingen (besluit 367): eerst lezen, want terug naar automatisch kan ook zonder deuren.
    let body: Record<string, unknown> = {};
    if (method === 'POST') {
      try {
        const b = await readJson(req);
        if (typeof b !== 'object' || b == null || Array.isArray(b)) throw new Error('verwacht een object');
        body = b as Record<string, unknown>;
      } catch (error) {
        sendJson(res, 400, { fout: (error as Error).message });
        return true;
      }
      if (body['terug'] === true && typeof body['id'] === 'string') {
        const id = body['id'];
        // Wat aan het apparaat zelf werd bijgesteld: alleen de boekhouding van SunArc, niets naar Home Assistant.
        const regelaar = d.options.regelen?.regelaar;
        if (regelaar?.handVan(id)) {
          // SunArc regelt deze kamer (besluit 451): het neemt het apparaat meteen weer over.
          const klaar = await regelaar.handKlaar(id);
          sendJson(res, klaar ? 200 : 404, { ok: klaar });
          return true;
        }
        const zelf = d.options.ingrepen?.terug(id) ?? false;
        try {
          const app = h != null ? await h.hand.terugNu(id) : false;
          sendJson(res, app || zelf ? 200 : 404, { ok: app || zelf });
        } catch (error) {
          sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
        }
        return true;
      }
    }
    if (h == null || config == null) {
      sendJson(res, 503, { wachten: 'klimaat met de hand kan alleen in de add-on, of op een eigen server met HEMS_DEUREN=1' });
      return true;
    }
    if (method === 'GET') {
      const nu = Date.now();
      const zoneVan = (id: string) => config.zones.find((z) => z.actuatorIds.some((a) => config.actuators.find((x) => x.id === a)?.ref.id === id));
      const knoppen = h.knoppen();
      // Klimaat buiten de regeling, zoals het tuinhuis (besluit 319).
      const los = h.los?.() ?? [];
      // In een kamer die SunArc regelt (besluit 451), gaat de hand direct: dat blad vervangt dat van de oude knoppen.
      const geregeld = d.options.regelen?.regelaar.handStanden() ?? [];
      const vast = (await h.hand.standen(knoppen.map((k) => k.id), los.map((k) => k.id))).filter((s) => !geregeld.some((g) => g.id === s.id));
      const apparaten = [...geregeld, ...vast].map((s) => {
        // De luchtvochtigheid alleen als het apparaat die zelf meet: die van de kamer bij een airco zonder meter verwarde.
        const knop = knoppen.find((k) => k.id === s.id);
        if (knop) return { ...s, naam: knop.naam, kamer: knop.kamer, zoneId: null, actuatorId: null, ...(knop.zone ? { zone: knop.zone } : {}) };
        const l = los.find((k) => k.id === s.id);
        if (l) return { ...s, naam: l.naam, kamer: l.kamer, zoneId: null, actuatorId: null, ...buitenVan(d, l.id) };
        const a = config.actuators.find((x) => x.ref.id === s.id);
        const zone = zoneVan(s.id);
        // Het klimaatapparaat uit de configuratie: zo vindt het blad van een apparaat in het huis zijn stand (ronde 5).
        // Zelf bijgesteld aan het apparaat (besluit 367): wanneer, wat, en hoe het eindigt.
        const i = a ? (d.options.ingrepen?.nu()[a.id] ?? null) : null;
        const ingreep = i ? { sindsMs: i.sinceMs, totMs: i.untilMs, tot: i.tot ?? 'dagdeel', stand: i.stand.action, doelC: i.stand.setpointC, ...(i.was ? { was: i.was.action, wasC: i.was.setpointC } : {}) } : null;
        return { ...s, naam: a?.name ?? s.id, kamer: zone?.name ?? null, zoneId: zone?.id ?? null, actuatorId: a?.id ?? null, ingreep };
      });
      const schakelaars = h.schakelaars().map((s) => ({ ...s, totMs: h.hand.schakelaarTot(s.id) }));
      // Het eind van dit dagdeel, 's nachts hooguit twee uur; tot het doel heeft zijn eigen uiterste tijd.
      sendJson(res, 200, { aan: h.aan(), apparaten, schakelaars, dagdeelTotMs: dagdeelTot(nu, config), doelTotMs: doelTot(nu, config.timezone), nu });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'met de hand: GET of POST' });
      return true;
    }
    const id = typeof body['id'] === 'string' ? body['id'] : '';
    // Klimaat buiten de regeling (besluit 319) gaat niet via de knoppen van je regeling: daarvoor hoeft de brug niet aan.
    const isLos = (h.los?.() ?? []).some((k) => k.id === id);
    const regelaar = d.options.regelen?.regelaar;
    if (regelaar?.handVan(id)) {
      const modus = body['uit'] === true ? 'uit' : body['modus'];
      if (modus !== 'uit' && modus !== 'verwarmen' && modus !== 'koelen' && modus !== 'drogen' && modus !== 'ventilator') {
        sendJson(res, 400, { fout: 'modus is verwarmen, koelen, drogen of ventilator' });
        return true;
      }
      const tot = Number(body['totMs']);
      try {
        const uit = await regelaar.hand(id, { modus, ...(typeof body['doelC'] === 'number' ? { doelC: body['doelC'] } : {}), totDoel: body['totDoel'] === true }, Number.isFinite(tot) && tot > 0 ? tot : dagdeelTot(Date.now(), config));
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
      } catch (error) {
        sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
      }
      return true;
    }
    if (!h.aan() && !isLos) {
      sendJson(res, 409, { fout: 'klimaat met de hand staat uit bij Assistent › Praten' });
      return true;
    }
    const totMs = Number(body['totMs']);
    // Een ruimte buiten, zoals een tuinhuis (besluit 432): nu aan met een eigen eind, of klaar om een tijd.
    const buiten = isLos && buitenVan(d, id) != null ? d.options.buiten : undefined;
    if (buiten) {
      try {
        if (body['uit'] === true || body['planWeg'] === true) {
          await (body['uit'] === true ? buiten.uit(id) : buiten.planWeg(id));
          sendJson(res, 200, { ok: true });
          return true;
        }
        const doel = body['doelC'];
        if (typeof doel !== 'number' || !Number.isFinite(doel)) {
          sendJson(res, 400, { fout: 'doelC is een getal' });
          return true;
        }
        const voor = typeof body['voorinstelling'] === 'string' ? body['voorinstelling'] : null;
        const door = (await d.wie(req)).userId;
        const uit = body['klaarMs'] !== undefined ? await buiten.klaarOm(id, doel, voor, Number(body['klaarMs']), totMs, door) : await buiten.aan(id, doel, voor, totMs, door);
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
      } catch (error) {
        sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
      }
      return true;
    }
    // Tot het doel (ronde 5): terug zodra de kamer het doel haalt, en uiterlijk op totMs.
    const totDoel = body['totDoel'] === true;
    try {
      if (id.startsWith('switch.')) {
        if (!h.schakelaars().some((s) => s.id === id)) {
          sendJson(res, 400, { fout: 'die stekker is geen warmtebron buiten je regeling' });
          return true;
        }
        const uit = await h.hand.schakelAan(id, totMs);
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
        return true;
      }
      const modus = body['modus'];
      const doel = Number(body['doelC']);
      if (isLos) {
        // Uit is meteen uit; anders verwarmen naar een doel, met welke kachel, tot een tijd.
        if (body['uit'] === true) {
          await h.hand.uitLos(id);
          sendJson(res, 200, { ok: true });
          return true;
        }
        if (!Number.isFinite(doel)) {
          sendJson(res, 400, { fout: 'doelC is een getal' });
          return true;
        }
        const keuze = typeof body['voorinstelling'] === 'string' ? body['voorinstelling'] : null;
        const uit = await h.hand.zetLos(id, doel, keuze, totMs, totDoel);
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
        return true;
      }
      // Drogen of ventileren (besluit 319): een airco van de hand, direct, zonder doel.
      if (modus === 'drogen' || modus === 'ventilator') {
        const uit = await h.hand.zetStand(id, modus, totMs);
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
        return true;
      }
      // Een radiatorknop buiten de regeling: zijn eigen doel, direct.
      if (h.knoppen().some((k) => k.id === id)) {
        if (!Number.isFinite(doel)) {
          sendJson(res, 400, { fout: 'doelC is een getal' });
          return true;
        }
        const uit = await h.hand.zetKnop(id, doel, totMs, totDoel);
        sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
        return true;
      }
      if ((modus !== 'verwarmen' && modus !== 'koelen') || !Number.isFinite(doel)) {
        sendJson(res, 400, { fout: 'modus is verwarmen of koelen, doelC een getal' });
        return true;
      }
      const uit = await h.hand.zet(id, modus, doel, totMs, totDoel);
      sendJson(res, uit.ok ? 200 : 400, uit.ok ? uit : { fout: uit.reden });
    } catch (error) {
      sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
    }
    return true;
  }

  // De klimaatbrug (besluit 210): verwarmen of koelen via de knoppen van het oude systeem.
  if (path === '/api/klimaat') {
    const k = d.options.klimaat;
    const config = d.config();
    if (k == null || config == null || !k.aan() || !k.brug.beschikbaar) {
      sendJson(res, 503, { wachten: 'klimaat via je eigen regeling staat niet aan' });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'klimaat bedien je met een POST' });
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    // "Doe maar terug" (besluit 213): wat de brug zette, meteen terug.
    if (typeof body === 'object' && body != null && (body as Record<string, unknown>)['terug'] === true) {
      try {
        sendJson(res, 200, { ok: true, terug: await k.brug.terugNu() });
      } catch (error) {
        sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
      }
      return true;
    }
    const uit = brugVerzoek(body, config, Date.now());
    if (!uit.ok) {
      sendJson(res, 400, { fout: uit.reden });
      return true;
    }
    const p = k.brug.plan(uit.wens, uit.temperatuurC, null, config);
    if (!p.ok) {
      sendJson(res, 409, { fout: p.reden });
      return true;
    }
    try {
      await k.brug.voerUit({ ...p.plan, totMs: uit.totMs });
    } catch (error) {
      sendJson(res, 502, { fout: `Home Assistant weigerde: ${(error as Error).message}` });
      return true;
    }
    sendJson(res, 200, { ok: true, doel: p.plan.doel });
    return true;
  }

  if (path === '/api/licht') {
    const lights = d.options.lights;
    if (lights == null || !d.lichtMag()) {
      sendJson(res, 503, { wachten: 'licht bedienen staat niet aan' });
      return true;
    }
    if (method !== 'POST') {
      sendJson(res, 405, { fout: 'licht bedien je met een POST' });
      return true;
    }
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return true;
    }
    const result = await lights.switch(body);
    if (result.ok) sendJson(res, 200, { lampen: result.lampen });
    else sendJson(res, result.status, { fout: result.reden });
    return true;
  }

  return false;
}

/**
 * Je huis tekenen (besluit 308). GET geeft alles wat de tekentafel nodig heeft:
 * de vorm van elke bron (de gebouwen van Daken en panelen, wat de kaarten van
 * vandaag nog vonden, of zonder kaart), de etages binnen met hun hoogte, de
 * kamers met hun zones, de apparaten, en wat er al getekend is. Alles in meters
 * op één ruitjespapier: `nul` is waar de linker voorhoek van het hoofdhuis
 * ligt, en de pagina stuurt hem bij het bewaren terug.
 *
 * POST `{ tekening, zones, plekken?, apparaten?, bron?, nul? }` bewaart dat in
 * de indeling (apparaten: per id de kamer); de rest van de indeling blijft
 * zoals hij is. Een kamer die er niet meer is, laat een vak zonder naam
 * achter. Een andere `bron` geldt ook bij Daken en panelen (stap 4). POST
 * `{ kijk: true }` vraagt de kaarten, na de melding, en onthoudt bij Daken wat
 * ze zeiden.
 */
/** Is er al iets getekend (kamers, deuren of ramen)? Dan draait een andere voorkant de tekening niet mee. */
type Kaarten = NonNullable<Awaited<ReturnType<typeof kaartBronnen>>>;
const kaartStanden = (k: Kaarten) => ({ osm: k.osm?.stand ?? ('fout' as const), bag3d: k.bag3d?.stand ?? ('fout' as const), datum: dagVan(Date.now()) });
/**
 * Wat de kaarten erbij gaven: het perceel (besluit 362, alleen de vorm in meters) en de straten bij het huis (alleen de
 * richting, de afstand en of het die van het adres is). Ging er een mis, dan blijft wat er was.
 */
function metKaarten(x: Daken, k: Kaarten): Daken {
  const perceel = k.kadaster?.perceel;
  const straten = k.osm?.straten;
  return { ...x, kaartStand: kaartStanden(k), ...(perceel ? { perceel } : {}), ...(straten?.length ? { straten: straten.map((s) => ({ richtingDeg: s.richtingDeg, afstand: s.afstand, adres: s.adres })) } : {}) };
}

function getekend(l: { readonly plattegrond?: Readonly<Record<string, readonly { readonly vakken: readonly unknown[] }[]>>; readonly openingen?: Readonly<Record<string, readonly unknown[]>> }): boolean {
  return Object.values(l.plattegrond ?? {}).some((x) => x.some((r) => r.vakken.length > 0)) || Object.values(l.openingen ?? {}).some((x) => x.length > 0);
}

/**
 * Kort geheugen voor de tekening (besluit 390): hetzelfde antwoord zolang de indeling, de aansluiting, de gebieden in
 * Home Assistant, de deurbel en het huis zelf (zonder metingen, `tekenVingerafdruk`) niet veranderen, en hooguit vijf
 * minuten (nieuwe kamers en de kaarten van vandaag hangen van de dag af). Elke POST maakt het leeg. Per indeling,
 * want elke dienst (en elke test) heeft zijn eigen.
 */
const TEKENING_HOOGUIT_MS = 5 * 60_000;
const tekeningBewaard = new WeakMap<object, Map<string, { sleutel: readonly unknown[]; atMs: number; status: number; body: unknown }>>();

async function plattegrondRoute(d: Diensten, v: Verzoek): Promise<void> {
  const { req, res, url, method } = v;
  const door = d.options.layout;
  const store = door ? plattegronden(door.store) : null;
  if (store == null) return sendJson(res, 503, { wachten: 'plattegronden staan niet aan' });
  if (method === 'POST') {
    let body: unknown;
    try {
      body = await readJson(req, MAX_PLATTEGROND);
    } catch (error) {
      return sendJson(res, 400, { fout: (error as Error).message });
    }
    const etages = (d.options.house?.()?.etages ?? []).filter((e) => e.id !== OUTSIDE_FLOOR).map((e) => e.id);
    const uit = await store.doe(body, etages);
    return uit.ok ? sendJson(res, 200, { etages: uit.etages }) : sendJson(res, uit.status, { fout: uit.reden });
  }
  // Kijken is hier niet open zoals bij de rest: op een plattegrond staat vaak een adres.
  if (!(await d.wie(req)).beheerder && !(await d.hoofd(req))) return sendJson(res, 403, { fout: 'je plattegrond is alleen voor de hoofdgebruiker of een beheerder' });
  const etage = url.searchParams.get('beeld');
  if (etage == null) return sendJson(res, 200, { etages: await store.lijst() });
  const beeld = await store.beeld(etage);
  if (beeld == null) return sendJson(res, 404, { fout: 'deze etage heeft geen plattegrond' });
  res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': beeld.length, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' });
  res.end(method === 'HEAD' ? undefined : beeld);
}

async function huistekeningRoute(d: Diensten, v: Verzoek): Promise<void> {
  const { req, res, url, method } = v;
  const door = d.options.layout;
  const taal = taalVan(url.searchParams.get('taal') ?? req.headers['x-taal']);
  const huis = d.options.house?.(taal) ?? null;
  const ruweBasis = door?.store.current ?? door?.proposal() ?? null;
  // Lag alleen het begin van Je huis scheef op de kaart, dan is er nog niets getekend: gewoon opnieuw op de kaart.
  const basis = ruweBasis && beginStand(ruweBasis) === 'stil' ? opnieuwOpKaart(ruweBasis) : ruweBasis;
  if (door == null || huis == null || basis == null) {
    sendJson(res, 503, { wachten: 'de etages en kamers komen van Home Assistant zodra die verbonden is' });
    return;
  }
  let geheugen = tekeningBewaard.get(door);
  if (!geheugen) tekeningBewaard.set(door, (geheugen = new Map()));
  if (method === 'POST') geheugen.clear();
  const plek = `${taal}|${url.searchParams.get('draai') ?? ''}`;
  const sleutel = [door.store.current, d.options.connection?.store.current, door.registers?.() ?? door.gebieden?.()?.registers, [...(d.options.deurbel?.()?.bellen ?? [d.options.deurbel?.()?.camera])].sort().join(), tekenVingerafdruk(huis)];
  const onthouden = method === 'POST' ? undefined : geheugen.get(plek);
  if (onthouden && Date.now() - onthouden.atMs < TEKENING_HOOGUIT_MS && onthouden.sleutel.every((x, i) => x === sleutel[i])) {
    sendJson(res, onthouden.status, onthouden.body);
    return;
  }
  const stuur = (status: number, body: unknown) => {
    if (status === 200 || status === 409) geheugen.set(plek, { sleutel, atMs: Date.now(), status, body });
    sendJson(res, status, body);
  };
  const binnen = huis.etages.filter((e) => e.id !== OUTSIDE_FLOOR);
  // Het erf is alleen van een ruimte die tuin heet, of die de bewoner een tuin noemde: een andere kamer op Buiten niet.
  const gekozenBuiten = new Set(basis.kamers.filter((k) => k.buiten).map((k) => k.id));
  const isTuin = (r: { readonly id: string; readonly naam: string; readonly buiten: { readonly soort: string } | null }) => r.buiten?.soort === 'tuin' && (gekozenBuiten.has(r.id) || isTuinNaam(r.naam));
  // Een garage is een garage omdat de ruimte zo heet (besluit 374): een eigen naam, of een kamer met de soort garage.
  const soortVanKamer = new Map(huis.etages.flatMap((e) => e.ruimtes.map((r) => [r.id, r.soort] as const)));
  const isGarage = (r: TekenRuimte): boolean => r.soort === 'garage' || (!r.kamer && /garage/i.test(r.naam ?? '')) || (!!r.kamer && soortVanKamer.get(r.kamer) === 'garage');
  // Wat er onder het dak is (besluit 362): een zolder als er een etage onder ligt, anders wat de bewoner koos, of een vliering.
  const dakEtage = huis.dakEtage ?? null;
  const vlieringM = dakEtage == null && basis.dak !== 'dicht' ? (basis.vliering?.hoogteM ?? null) : null;
  /*
   * Of dit huis een erf heeft in Je huis: met een ruimte buiten, en van de kaart ook zonder. Een huis met alleen een
   * salon op Buiten verloor anders zijn erf zodra die salon in het huis kwam te staan. Een flat niet, en wie al tekende
   * zonder erf houdt wat hij had.
   */
  const erfGetekend = (basis.plattegrond?.[OUTSIDE_FLOOR] ?? []).some((r) => r.vakken.length > 0);
  const metErf = (bron: VormBron) => huis.etages.some((e) => e.id === OUTSIDE_FLOOR) || erfGetekend || (bron !== 'zelf' && huis.woning !== 'appartement' && !getekend(basis));
  const vormVan = () => vormVanHuis(d, taal, huis.woning, binnen, basis.plattegrond ?? {}, getekend(basis), dakEtage, vlieringM, basis.erf ?? null, basis.erfGrens ?? null);
  const vorm = await vormVan();
  // Het huis draaien als er al getekend is (besluit 362): dezelfde berekening voor het voorbeeld en voor het bewaren.
  const benedenId = binnen.some((e) => e.id === 'bg') ? 'bg' : (binnen.at(-1)?.id ?? 'bg');
  const draaiNaar = (kant: Exclude<StraatKant, 'voor'>, kamers: KamerKeuze) =>
    vorm.daken && vorm.bron !== 'zelf' && door.store.current && getekend(basis)
      ? draaiHuis(vorm.daken, basis, kant, kamers, {
          metErf: metErf(vorm.bron),
          garageBinnen: binnen.some((e) => e.ruimtes.some((r) => r.soort === 'garage')),
          beneden: benedenId,
          erboven: binnen.slice(0, Math.max(0, binnen.findIndex((e) => e.id === benedenId))).map((e) => e.id),
          buiten: OUTSIDE_FLOOR,
          namen: { garage: TAAL_ZIN[taal].garage, schuur: TAAL_ZIN[taal].schuur },
        }, lagenOnderDak(binnen, dakEtage))
      : null;

  if (method === 'POST') {
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (error) {
      sendJson(res, 400, { fout: (error as Error).message });
      return;
    }
    const b = (typeof body === 'object' && body != null && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
    // Stap 1: vóór een grote wijziging eerst een versie van de vorm en de indeling. Lukt dat niet, dan gaat er niets door.
    const jh = jeHuis(door.store);
    // Wat er echt bewaard is; alleen als er nog niets is, wat Daken en panelen nu tekent.
    const standNu = (): Stand => ({ daken: d.options.connection?.store.current?.daken ?? vorm.daken, indeling: door.store.current });
    // Wat er bij de aansluiting bewaard was vóór dit verzoek, precies zo: om terug te zetten als de indeling niet lukt.
    const antwoordenVoor = d.options.connection?.store.current ?? null;
    const zetVormTerug = async () => {
      const verbinding = d.options.connection;
      if (!verbinding || !antwoordenVoor) return;
      await verbinding.store.save(antwoordenVoor);
      await verbinding.naBewaren?.();
    };
    const versie = async (waarom: Waarom): Promise<boolean> => {
      if (!jh) return true;
      try {
        await jh.versie(waarom, standNu());
        return true;
      } catch {
        sendJson(res, 500, { fout: GEEN_VERSIE });
        return false;
      }
    };
    /** De vorm en de indeling samen, of allebei niet: lukt de indeling niet, dan komt de vorige vorm terug. */
    const bewaarSamen = async (daken: Daken, indeling: unknown): Promise<{ status: number; fout: string } | null> => {
      const verbinding = d.options.connection;
      if (!verbinding) return { status: 409, fout: 'eerst een huis bij Daken en panelen' };
      const fout = await bewaarDaken(verbinding, daken);
      if (fout) return { status: 400, fout };
      const uit = await door.store.save(indeling);
      if (uit.ok) return null;
      await zetVormTerug();
      return { status: uit.status, fout: uit.reden };
    };
    /*
     * Stap 3 (besluit 368, 373): opnieuw beginnen met een deel van Je huis, de vorm opnieuw van de kaart, of alles
     * definitief verwijderen. Eerst altijd stil een versie van nu (behalve bij definitief verwijderen); `zetTerug` is
     * alleen nog voor herstel met de hand, de pagina heeft geen lijst met versies meer.
     */
    const etageOk = (e: string) => binnen.some((x) => x.id === e);
    // Stap 5 (besluit 370): hoe je begint. Alleen de keuze; een andere bron gaat zoals altijd via `bron`.
    if (b['manier'] !== undefined) {
      const nu = door.store.current ?? basis;
      if (!MANIEREN.includes(b['manier'] as Manier)) {
        sendJson(res, 400, { fout: `manier: ${MANIEREN.join(', ')}` });
        return;
      }
      // Van de kaart en Zelf tekenen gaan daarna stap voor stap: die vraag kan meteen mee.
      const stapErbij = HUIS_STAPPEN.includes(b['stap'] as HuisStap) ? { stap: b['stap'] as HuisStap } : {};
      const uit = await door.store.save({ ...nu, manier: b['manier'], ...stapErbij });
      if (!uit.ok) sendJson(res, uit.status, { fout: uit.reden });
      else sendJson(res, 200, { bewaard: true });
      return;
    }
    // Stap voor stap: bij welke vraag je bent, of klaar.
    if (b['stap'] !== undefined) {
      const { stap: _stap, ...zonder } = door.store.current ?? basis;
      if (b['stap'] !== 'klaar' && !HUIS_STAPPEN.includes(b['stap'] as HuisStap)) {
        sendJson(res, 400, { fout: `stap: ${HUIS_STAPPEN.join(', ')} of klaar` });
        return;
      }
      const uit = await door.store.save(b['stap'] === 'klaar' ? zonder : { ...zonder, stap: b['stap'] as HuisStap });
      if (!uit.ok) sendJson(res, uit.status, { fout: uit.reden });
      else sendJson(res, 200, { bewaard: true });
      return;
    }
    if (typeof b['zetTerug'] === 'number') {
      const nu = door.store.current;
      const v = jh ? (await jh.load()).versies.find((x) => x.wanneer === b['zetTerug']) : undefined;
      if (!jh || !nu || !v?.stand.daken || !v.stand.indeling) {
        sendJson(res, 409, { fout: 'deze versie is er niet meer' });
        return;
      }
      if (!(await versie('terug'))) return;
      const basisDaken = d.options.connection?.store.current?.daken ?? v.stand.daken;
      const terug = metTekening(nu, v.stand.indeling, etageOk);
      const mis = await bewaarSamen(vormTerug(basisDaken, v.stand.daken), { ...terug, ...(v.stand.indeling.plattegrondBron ? { plattegrondBron: v.stand.indeling.plattegrondBron } : {}) });
      if (mis) sendJson(res, mis.status, { fout: mis.fout });
      else sendJson(res, 200, { bewaard: true, herladen: true });
      return;
    }
    // Een tekening die scheef op de kaart ligt (`beginStand`): opnieuw op de kaart, of zo laten. Daarna komt de vraag niet terug.
    if (b['opKaart'] === 'ja' || b['opKaart'] === 'nee') {
      const nu = door.store.current;
      if (!nu) {
        sendJson(res, 409, { fout: 'er is nog geen tekening' });
        return;
      }
      if (b['opKaart'] === 'ja' && !(await versie('opnieuw'))) return;
      /*
       * Eerst de kaart zelf opnieuw: zonder de erfgrens, de schuren en elk laag deel ligt de tekening nog steeds niet goed.
       * Geeft de kaart nu geen antwoord, dan met wat er al was.
       */
      let nieuw = vorm;
      if (b['opKaart'] === 'ja' && vorm.bron !== 'zelf' && vorm.daken && d.options.connection) {
        const kaarten = await kaartBronnen(d, true, null, true).catch(() => null);
        // Het perceel eerst: alleen daarmee weet hij welke schuren op het eigen erf staan.
        const vers = kaarten ? dakenMetBron(metKaarten(vorm.daken, kaarten), vorm.bron, kaarten[vorm.bron], kaarten.bag3d, true) : null;
        if (vers && !(await bewaarDaken(d.options.connection, vers))) nieuw = await vormVan();
      }
      const { u, v: v0 } = nieuw.nul;
      const delen = (nieuw.bronnen[nieuw.bron]?.blokken ?? []).map((x) => ({ id: x.id, ...(x.bij ? { bij: x.bij } : {}), u: x.u - u, v: x.v - v0, b: x.b, d: x.d }));
      const uit = await door.store.save(b['opKaart'] === 'ja' ? opDeKaart(nu, delen) : { ...nu, opKaart: true });
      if (!uit.ok) sendJson(res, uit.status, { fout: uit.reden });
      else sendJson(res, 200, { bewaard: true, herladen: true });
      return;
    }
    if (b['opnieuw'] !== undefined) {
      const wat = leesOpnieuw(b['opnieuw']);
      const nu = door.store.current;
      if (!wat || !nu || (typeof wat === 'object' && !etageOk(wat.etage))) {
        sendJson(res, 400, { fout: 'opnieuw: etage:<id>, erf, vorm of alles' });
        return;
      }
      if (!(await versie('opnieuw'))) return;
      if (wat === 'vorm') {
        // De vorm en het dak zoals de kaart ze gaf (de kaart van vandaag uit het geheugen); de tekening blijft, wat niet past blijft in de versie.
        const dakenNu = d.options.connection?.store.current?.daken ?? vorm.daken;
        const alle = vorm.bron === 'zelf' || !dakenNu ? null : await kaartBronnen(d, false);
        const kaart = vorm.bron === 'zelf' ? null : (alle?.[vorm.bron] ?? null);
        const ruw = dakenNu && kaart ? dakenMetBron(dakenNu, vorm.bron, kaart, alle?.bag3d ?? null, !getekend(basis)) : null;
        const vers = ruw && dakenNu ? proefMetKeuzes(dakenNu, ruw) : null;
        if (!dakenNu || !vers || !d.options.connection) {
          sendJson(res, 409, { fout: 'de kaart is er niet; kijk eerst wat de kaarten vinden' });
          return;
        }
        const fout = await bewaarDaken(d.options.connection, gebruikProef(dakenNu, vers));
        if (fout) sendJson(res, 400, { fout });
        else sendJson(res, 200, { bewaard: true, herladen: true });
        return;
      }
      const uit = await door.store.save(zonderTekening(nu, wat));
      if (!uit.ok) sendJson(res, uit.status, { fout: uit.reden });
      else sendJson(res, 200, { bewaard: true, herladen: true });
      return;
    }
    if (b['verwijder'] === true) {
      // Definitief (besluit 373): de hele tekening, de vorm en alle bewaarde versies. Daarna kies je opnieuw hoe je begint;
      // de panelen blijven, zonder gebouw.
      const nu = door.store.current ?? basis;
      const dakenNu = d.options.connection?.store.current?.daken ?? null;
      const mis = dakenNu ? await bewaarSamen(vormWeg(dakenNu), allesWeg(nu)) : null;
      const uit = dakenNu ? null : await door.store.save(allesWeg(nu));
      if (mis || (uit && !uit.ok)) {
        sendJson(res, mis?.status ?? (uit && !uit.ok ? uit.status : 500), { fout: mis?.fout ?? (uit && !uit.ok ? uit.reden : '') });
        return;
      }
      await jh?.wis();
      await plattegronden(door.store)?.allesWeg();
      sendJson(res, 200, { bewaard: true, herladen: true });
      return;
    }
    // Kijk wat de kaarten vinden: dezelfde zoekactie als bij Daken en panelen, alleen na de melding.
    if (b['kijk'] === true) {
      // `kaart`: alleen die kaart vragen (ronde 2), zodat Je huis ze een voor een afvinkt.
      const alleen = b['kaart'] === 'bag3d' || b['kaart'] === 'osm' ? b['kaart'] : null;
      const kaarten = await kaartBronnen(d, true, alleen, true);
      if (kaarten == null) {
        sendJson(res, 503, { wachten: 'de plek van het huis komt van Home Assistant zodra die verbonden is' });
        return;
      }
      const stand = kaartStanden(kaarten);
      if (vorm.daken && d.options.connection) {
        if (!(await versie('kijk'))) return;
        // Bij dezelfde kaart ook de dakvlakken en ontbrekende hoogtes van nu (stap 4 punt 3); wat de bewoner koos, blijft.
        const vers = metKaarten(kaartVernieuwd(vorm.daken, vorm.bron, kaarten) ?? vorm.daken, kaarten);
        const straten = kaarten.osm?.straten;
        /*
         * Van de kaart bij het begin (`gebruik`): de dienst kiest de gevonden kaart zelf, voor de pagina hem laadt. Koos de
         * pagina hem, dan paste zij haar beginrechthoek op het echte huis en bewaarde ze dat.
         */
        const beste = b['gebruik'] === true && vorm.bron === 'zelf' && !zelfGetekend(basis) ? (['bag3d', 'osm'] as const).find((id) => kaarten[id]?.stand === 'huis') : undefined;
        const gekozen = beste ? dakenMetBron(vers, beste, kaarten[beste], kaarten.bag3d, true) : null;
        // Is de voorkant niet bekend, dan de straat (besluit 362). Niet als er al op de kaart getekend is: die tekening draait niet mee.
        const voor = vorm.daken.voorgevelDeg == null && (vorm.bron === 'zelf' || !getekend(basis)) ? voorkantUitStraat(straten?.length ? straten : vorm.daken.straten) : null;
        const metVoor = (x: Daken) => (voor != null ? naVoorkant(x) : x);
        const fout = await bewaarDaken(d.options.connection, metVoor({ ...(gekozen ?? vers), ...(voor != null ? { tekenVoorDeg: voor } : {}) }));
        if (fout) {
          sendJson(res, 400, { fout });
          return;
        }
        // Wat Je huis zelf al neerzette, begint opnieuw op de kaart.
        if (gekozen && door.store.current && getekend(door.store.current)) await door.store.save(opnieuwOpKaart(door.store.current));
      }
      sendJson(res, 200, { kaarten: { ...stand, kadaster: kaarten.kadaster?.stand ?? null } });
      return;
    }
    // Het erf (besluit 362, stap 7): de grens van het kadaster, de schatting of een leeg vel (het huis plus 3 m).
    // Een andere grens wist niets: wat erbuiten valt, blijft staan; wat erbinnen nog leeg is, gaat bij de tuin.
    const erfKeus = b['erf'];
    if (erfKeus !== undefined) {
      if (!ERF_BRONNEN.includes(erfKeus as ErfBron) && erfKeus !== 'leeg') {
        sendJson(res, 400, { fout: `erf is ${[...ERF_BRONNEN, 'leeg'].join(', ')}` });
        return;
      }
      const punten = vorm.grenzen[erfKeus as Exclude<GrensBron, 'eigen'>];
      if (!punten) {
        sendJson(res, 409, { fout: 'die grens is er niet; kijk opnieuw wat de kaarten vinden' });
        return;
      }
      const grens = leesErfGrens({ bron: erfKeus, punten }, vorm.nul)!;
      const buiten = basis.plattegrond?.[OUTSIDE_FLOOR] ?? [];
      const anders = erfKeus !== vorm.grens?.bron && buiten.some((r) => r.vakken.length > 0);
      const tuin = huis.etages.find((e) => e.id === OUTSIDE_FLOOR)?.ruimtes.find((r) => isTuin(r))?.id ?? null;
      if (anders && !(await versie('erf'))) return;
      const uit = await door.store.save({
        ...basis,
        ...(erfKeus === 'leeg' ? {} : { erf: erfKeus as ErfBron }),
        erfGrens: grens,
        ...(anders ? { plattegrond: { ...basis.plattegrond, [OUTSIDE_FLOOR]: zonderRestBuiten(vulGrens(buiten, grens.punten, tuin), grens.punten) } } : {}),
      });
      if (uit.ok) sendJson(res, 200, { bewaard: true });
      else sendJson(res, uit.status, { fout: uit.reden });
      return;
    }
    // Het huis draaien met wat er getekend is (besluit 362): de straat aan die kant komt onderaan, en de bewoner kiest wat de kamers doen.
    const db = b['draai'];
    if (db !== undefined) {
      const { kant, kamers } = (typeof db === 'object' && db != null && !Array.isArray(db) ? db : {}) as Record<string, unknown>;
      if (!['links', 'rechts', 'achter'].includes(kant as string) || !KAMER_KEUZES.includes(kamers as KamerKeuze)) {
        sendJson(res, 400, { fout: 'verwacht { draai: { kant: links, rechts of achter, kamers: blijven of mee } }' });
        return;
      }
      const uit = draaiNaar(kant as Exclude<StraatKant, 'voor'>, kamers as KamerKeuze);
      if (!uit || !vorm.daken || !d.options.connection) {
        sendJson(res, 409, { fout: 'draaien kan alleen bij een getekend huis van de kaart' });
        return;
      }
      if (!(await versie('draai'))) return;
      // Het een zonder het ander past niet bij elkaar: dan blijft alles zoals het was.
      const mis = await bewaarSamen(uit.daken, uit.layout);
      if (mis) sendJson(res, mis.status, { fout: mis.fout });
      else sendJson(res, 200, { bewaard: true });
      return;
    }
    // De straat aan een kant van het huis (ronde 2 versie 2): `voor` bevestigt; een andere kant draait de voorkant, alleen zolang er nog niets getekend is (anders met `draai`).
    const sb = b['straat'];
    if (typeof sb === 'object' && sb != null && !Array.isArray(sb)) {
      const kant = (sb as Record<string, unknown>)['kant'];
      if (!['voor', 'links', 'rechts', 'achter'].includes(kant as string) || !vorm.daken || !d.options.connection) {
        sendJson(res, 400, { fout: 'verwacht { straat: { kant: voor, links, rechts of achter } } bij een huis met daken' });
        return;
      }
      // Al getekend (ook de vakken die de kaart zelf tekende): het huis draait, en wat getekend is draait mee (besluit 373: eerst gaf dit 409).
      if (kant !== 'voor' && getekend(basis)) {
        const uit = draaiNaar(kant as Exclude<StraatKant, 'voor'>, 'mee');
        if (!uit) {
          sendJson(res, 409, { fout: 'er is geen hoofdhuis' });
          return;
        }
        if (!(await versie('straat'))) return;
        const mis = await bewaarSamen(uit.daken, uit.layout);
        if (mis) sendJson(res, mis.status, { fout: mis.fout });
        else sendJson(res, 200, { bewaard: true });
        return;
      }
      const nieuw = straatKies(vorm.daken, kant as StraatKant);
      if (!nieuw) {
        sendJson(res, 409, { fout: 'er is geen hoofdhuis' });
        return;
      }
      if (kant !== 'voor' && !(await versie('straat'))) return;
      const fout = await bewaarDaken(d.options.connection, nieuw);
      if (fout) {
        sendJson(res, 400, { fout });
        return;
      }
      // De muren tegen de buren gelden van de straat af gezien: na een andere voorkant stelt de kaart ze opnieuw voor.
      if (kant !== 'voor' && basis.buren && door.store.current) {
        const { buren: _b, burenDeel: _d, burenKoud: _k, ...zonder } = basis;
        await door.store.save(zonder);
      }
      sendJson(res, 200, { bewaard: true });
      return;
    }
    // Opnieuw noemen (besluit 374): wat bij Vorm een naam kreeg, wordt een leeg deel; een schuur gaat naar het erf. Ook wat alleen de kaart noemde (besluit 375).
    if (b['opruimen'] === true) {
      const nu = door.store.current;
      const wat = vorm.daken && nu ? opTeNoemen(vorm.daken, nu.plattegrond?.[benedenId] ?? [], huis.woning, nu.opgeruimd ?? 0) : null;
      if (!wat || !vorm.daken || !nu) {
        const klaar = nu && nu.opgeruimd !== 2 ? await door.store.save({ ...nu, opgeruimd: 2 }) : null;
        if (klaar && !klaar.ok) sendJson(res, klaar.status, { fout: klaar.reden });
        else sendJson(res, 200, { bewaard: true });
        return;
      }
      if (!(await versie('gebouw'))) return;
      const uit = opruimen(vorm.daken, nu, benedenId, wat, isGarage);
      // Een garage zonder naam is weer het deel waar hij in lag.
      const daken = garageUitKamers(uit.daken, nu.plattegrond?.[benedenId] ?? [], uit.indeling.plattegrond?.[benedenId] ?? [], huis.woning, isGarage) ?? uit.daken;
      const mis = await bewaarSamen(daken, { ...uit.indeling, opgeruimd: 2 });
      if (mis) sendJson(res, mis.status, { fout: mis.fout });
      else sendJson(res, 200, { bewaard: true });
      return;
    }
    // Een gebouw van de kaart erbij, of weer weg (0.185.0), of zijn dak (stap 4: het dak teken je hier, Zonnepanelen legt de panelen erop).
    const gb = b['gebouw'];
    if (typeof gb === 'object' && gb != null && !Array.isArray(gb)) {
      const g = gb as Record<string, unknown>;
      if (!vorm.daken || !d.options.connection) {
        sendJson(res, 409, { fout: 'eerst een huis bij Daken en panelen' });
        return;
      }
      const soort = g['soort'];
      // Ronde 2: op maat, bestaat niet meer, terug, en het afdak van de kaart.
      const vak = g['vak'];
      const vakOk = typeof vak === 'object' && vak != null && !Array.isArray(vak) && ['u', 'v', 'b', 'd'].every((x) => typeof (vak as Record<string, unknown>)[x] === 'number');
      // Een laag deel van de kaart noemen (besluit 374): alle stukken ervan tegelijk, met hun vakken voor de ruimte.
      const andersIds = typeof g['anders'] === 'string' ? [g['anders']] : Array.isArray(g['anders']) && g['anders'].length > 0 && g['anders'].length <= 8 && g['anders'].every((x) => typeof x === 'string') ? (g['anders'] as string[]) : null;
      const vakken = Array.isArray(g['vakken']) && g['vakken'].length > 0 && g['vakken'].length <= 12 && g['vakken'].every((x) => typeof x === 'object' && x != null && ['u', 'v', 'b', 'd'].every((k) => typeof (x as Record<string, unknown>)[k] === 'number' && Number.isFinite((x as Record<string, unknown>)[k]))) ? (g['vakken'] as VakMaat[]) : null;
      // Een laag deel van de kaart (besluit 374): het dak en de hoogte voor al zijn stukken tegelijk.
      const ookIds = Array.isArray(g['ook']) && g['ook'].length <= 8 && g['ook'].every((x) => typeof x === 'string') ? (g['ook'] as string[]) : [];
      const ronde2 =
        typeof g['maat'] === 'string' && (vakOk || g['kaart'] === true)
          ? gebouwMaat(vorm.daken, g['maat'], vakOk ? (vak as { u: number; v: number; b: number; d: number }) : null)
          : typeof g['bestaatNiet'] === 'string'
            ? gebouwBestaatNiet(vorm.daken, { id: g['bestaatNiet'] })
            : typeof g['bestaatNiet'] === 'number'
              ? gebouwBestaatNiet(vorm.daken, { i: g['bestaatNiet'] })
              : typeof g['terug'] === 'number'
                ? gebouwTerug(vorm.daken, g['terug'])
                : randKeuze(g['rand'])
                  ? gebouwRand(vorm.daken, randKeuze(g['rand'])!.kant, randKeuze(g['rand'])!.m, randKeuze(g['rand'])!.dak)
                : g['afdak'] === 'ja' || g['afdak'] === 'nee' || g['afdak'] === 'uitbouw' || (g['afdak'] === null && typeof g['diep'] === 'number')
                  ? gebouwAfdak(vorm.daken, g['afdak'] as 'ja' | 'nee' | 'uitbouw' | null, typeof g['diep'] === 'number' && Number.isFinite(g['diep']) && g['diep'] >= 0.4 && g['diep'] <= 8 ? g['diep'] : null)
                  : andersIds && (SOORT_KEUZES as readonly unknown[]).includes(g['wordt'])
                    ? andersIds.reduce<Daken | null>((dk, id) => {
                      // Met `bij` (besluit 374): een open deel aan het huis (binnen), of een gebouw op het erf (buiten).
                      const na = dk ? gebouwSoort(dk, id, g['wordt'] as SoortKeuze) : null;
                      return na && (g['bij'] === 'binnen' || g['bij'] === 'buiten') ? (gebouwHoort(na, id, g['bij']) ?? na) : na;
                    }, vorm.daken)
                    : typeof g['hoort'] === 'string' && (g['bij'] === 'binnen' || g['bij'] === 'buiten' || g['bij'] === null)
                      ? gebouwHoort(vorm.daken, g['hoort'], g['bij'] as 'binnen' | 'buiten' | null)
                    : typeof g['vleugel'] === 'string' && typeof g['aan'] === 'boolean'
                      ? [g['vleugel'], ...ookIds].reduce<Daken | null>((dk, id) => (dk ? gebouwVleugel(dk, id, g['aan'] as boolean) : null), vorm.daken)
                    : typeof g['nieuw'] === 'string' && (SOORT_KEUZES as readonly unknown[]).includes(g['nieuw'])
                      ? (gebouwNieuw(vorm.daken, g['nieuw'] as SoortKeuze, vakOk ? (vak as VakMaat) : undefined, g['los'] === true)?.daken ?? null)
                      : undefined;
      const nieuw = ronde2 !== undefined ? ronde2 :
        typeof g['erbij'] === 'number' && (ERBIJ_SOORTEN as readonly unknown[]).includes(soort)
          ? (gebouwErbij(vorm.daken, g['erbij'], soort as ErbijSoort, g['binnen'] === true)?.daken ?? null)
          : typeof g['weg'] === 'string'
            ? gebouwWeg(vorm.daken, g['weg'], typeof g['panelen'] === 'string' ? g['panelen'] : undefined)
            : typeof g['dak'] === 'string' && ((DAKVORMEN as readonly unknown[]).includes(g['dakvorm']) || g['nok'] === true)
              ? [g['dak'], ...ookIds].reduce<Daken | null>((dk, id) => (dk ? gebouwDak(dk, id, g['nok'] === true ? { nok: true } : { dakvorm: g['dakvorm'] as Dakvorm }) : null), vorm.daken)
              : g['dakkapellen'] !== undefined || g['kaartKapel'] === 'ja' || g['kaartKapel'] === 'nee'
                ? kapelActie(vorm.daken, g)
                : undefined;
      if (nieuw === undefined) {
        sendJson(res, 400, { fout: 'verwacht { gebouw: { erbij, soort } }, { weg }, { dak, dakvorm | nok }, { maat, vak | kaart }, { bestaatNiet }, { terug }, { afdak } { hoort, bij } of { vleugel, aan }' });
        return;
      }
      if (nieuw == null) {
        sendJson(res, 409, { fout: 'dat gebouw is er niet (meer)' });
        return;
      }
      // Er liggen panelen op wat weg moet (besluit 373): eerst de vraag waar ze dan liggen, met { weg, panelen }.
      if ('vraag' in nieuw) {
        sendJson(res, 409, { fout: 'er liggen panelen op; zeg waar ze dan liggen met { weg, panelen }', ...nieuw });
        return;
      }
      // Weghalen, op maat, het afdak, een andere soort of binnen en buiten: dat kan wat er getekend is raken.
      const groot = typeof g['weg'] === 'string' || g['bestaatNiet'] !== undefined || typeof g['maat'] === 'string' || g['afdak'] !== undefined || g['rand'] !== undefined || andersIds != null || typeof g['hoort'] === 'string' || typeof g['vleugel'] === 'string';
      if (groot && !(await versie('gebouw'))) return;
      // Verplaatst (besluit 373): wat in het oude vak getekend was, schuift mee; versleept bij Erf (stap 4) wat buiten lag.
      const van = g['van'] as Record<string, unknown> | undefined;
      const vanOk = typeof van === 'object' && van != null && !Array.isArray(van) && ['u', 'v', 'b', 'd'].every((x) => typeof van[x] === 'number' && Number.isFinite(van[x]));
      const nu = door.store.current;
      if (typeof g['maat'] === 'string' && vakOk && vanOk && nu) {
        const [a, w] = [vak as VakMaat, van as unknown as VakMaat];
        if (Math.abs(a.b - w.b) < 0.05 && Math.abs(a.d - w.d) < 0.05 && (a.u !== w.u || a.v !== w.v)) {
          const mis = await bewaarSamen(nieuw, schuifMetVak(nu, w, a.u - w.u, a.v - w.v, OUTSIDE_FLOOR, g['opErf'] === true ? `${GEBOUW_OP_ERF}${g['maat']}` : null));
          if (mis) sendJson(res, mis.status, { fout: mis.fout });
          else sendJson(res, 200, { bewaard: true });
          return;
        }
      }
      // Op maat getrokken of terug naar de kaart (besluit 374): de ruimtes erin rekken mee, anders bleef de tekening
      // op de oude maat staan.
      if (typeof g['maat'] === 'string' && nu && g['opErf'] !== true) {
        const [oud, na] = [blokVak(vorm.daken, g['maat'], huis.woning), blokVak(nieuw, g['maat'], huis.woning)];
        if (oud && na && (Math.abs(oud.b - na.b) >= 0.05 || Math.abs(oud.d - na.d) >= 0.05 || Math.abs(oud.u - na.u) >= 0.05 || Math.abs(oud.v - na.v) >= 0.05)) {
          const mis = await bewaarSamen(nieuw, rekMetVak(nu, oud, na, OUTSIDE_FLOOR));
          if (mis) sendJson(res, mis.status, { fout: mis.fout });
          else sendJson(res, 200, { bewaard: true });
          return;
        }
      }
      // Wat is dit? bij Vorm (besluit 373): de ruimte uit Home Assistant of met een naam komt in het nieuwe gebouw.
      const rm = g['ruimte'] as Record<string, unknown> | undefined;
      const ruimte = typeof rm !== 'object' || rm == null || Array.isArray(rm) ? null
        : typeof rm['kamer'] === 'string' && rm['kamer'].length <= 80 ? { kamer: rm['kamer'] }
          : typeof rm['naam'] === 'string' && rm['naam'].trim() && rm['naam'].trim().length <= 30 ? { naam: rm['naam'].trim().replace(/\s+/g, ' '), ...((EIGEN_SOORTEN as readonly unknown[]).includes(rm['soort']) ? { soort: rm['soort'] as EigenSoort } : {}) }
            : null;
      if (ruimte && (vakOk || (vakken && andersIds)) && typeof g['etage'] === 'string' && etageOk(g['etage']) && (typeof g['nieuw'] === 'string' || typeof g['erbij'] === 'number' || andersIds)) {
        const l = door.store.current ?? basis;
        const hb = vorm.bronnen[vorm.bron]?.blokken.find((x) => x.soort === 'hoofdhuis');
        // Op het papier verschoven met nul; de indeling rekent vanaf de hoek van het hoofdhuis.
        const hoofd = hb ? { u: hb.u - vorm.nul.u, v: hb.v - vorm.nul.v, b: hb.b, d: hb.d } : null;
        const binnen = ruimteInVak(l, g['etage'], vakOk ? (vak as VakMaat) : vakken!, ruimte, hoofd);
        // Van het erf naar het huis (besluit 376): het vak op het erf hoort nu bij het huis.
        const metErf = g['uitErf'] === true && vakOk && typeof g['nieuw'] === 'string' ? erfNaarHuis(binnen, vak as VakMaat, OUTSIDE_FLOOR) : binnen;
        const mis = await bewaarSamen(nieuw, { ...metErf, plattegrondBron: l.plattegrondBron ?? vorm.bron });
        if (mis) sendJson(res, mis.status, { fout: mis.fout });
        else sendJson(res, 200, { bewaard: true });
        return;
      }
      // Een los gebouw op het erf dat een kamer uit Home Assistant is, of juist weer niet.
      if (andersIds?.length === 1 && g['bij'] === 'buiten' && (typeof g['kamer'] === 'string' || (nu ?? basis).erfKamers?.[andersIds[0]!])) {
        const mis = await bewaarSamen(nieuw, metErfKamer(nu ?? basis, andersIds[0]!, typeof g['kamer'] === 'string' ? g['kamer'] : null));
        if (mis) sendJson(res, mis.status, { fout: mis.fout });
        else sendJson(res, 200, { bewaard: true });
        return;
      }
      const fout = await bewaarDaken(d.options.connection, nieuw);
      if (fout) sendJson(res, 400, { fout });
      else sendJson(res, 200, { bewaard: true });
      return;
    }
    if (typeof b['tekening'] !== 'object' || b['tekening'] == null || Array.isArray(b['tekening'])) {
      sendJson(res, 400, { fout: 'verwacht { tekening, zones }' });
      return;
    }
    // Een andere bron voor de buitenkant: eerst bij Daken en panelen, dan pas de tekening.
    const bron = VORM_BRONNEN.includes(b['bron'] as VormBron) ? (b['bron'] as VormBron) : vorm.bron;
    let dakenNu = vorm.daken;
    const kopie = b['kopie'] === true && bron === 'zelf' && vorm.bron !== 'zelf';
    if (bron !== vorm.bron) {
      // Stap 1: de bron die je verlaat, blijft bewaard met zijn tekening. Was je eerder op de nieuwe bron, dan komt die terug, ook zonder kaart in het geheugen.
      if (jh) {
        try {
          await jh.bewaarBron(vorm.bron, standNu());
          await jh.versie('bron', standNu());
        } catch {
          sendJson(res, 500, { fout: GEEN_VERSIE });
          return;
        }
        // Zelf tekenen met een kopie van de kaartvorm of een leeg vel (stap 5): niet de tekening van toen.
        const terug = kopie || (b['leeg'] === true && bron === 'zelf') ? undefined : jh.current.perBron[bron];
        const nu = door.store.current;
        if (terug?.stand.daken && terug.stand.indeling && nu) {
          const etageOk = (e: string) => binnen.some((x) => x.id === e);
          // De vlakken en de voorkant van nu als die bewaard zijn; anders alles van toen (zonder kaart bewaarde Daken niets meer).
          const basisDaken = d.options.connection?.store.current?.daken ?? terug.stand.daken;
          // De tekening die terugkomt, hoort bij die bron.
          const mis = await bewaarSamen(vormTerug(basisDaken, terug.stand.daken), { ...metTekening(nu, terug.stand.indeling, etageOk), plattegrondBron: bron });
          if (mis) sendJson(res, mis.status, { fout: mis.fout });
          else sendJson(res, 200, { bewaard: true, herladen: true });
          return;
        }
      }
      const alle = bron === 'zelf' ? null : await kaartBronnen(d, false);
      const kaart = alle?.[bron as 'osm' | 'bag3d'] ?? null;
      const nieuw = vorm.daken && d.options.connection ? (kopie ? dakenKopie(vorm.daken) : dakenMetBron(vorm.daken, bron, kaart, alle?.bag3d ?? null, vorm.bron === 'zelf' || !getekend(basis))) : null;
      if (!nieuw || !d.options.connection) {
        sendJson(res, 409, { fout: 'deze bron is er niet meer; kijk opnieuw wat de kaarten vinden' });
        return;
      }
      const fout = await bewaarDaken(d.options.connection, nieuw);
      if (fout) {
        sendJson(res, 400, { fout });
        return;
      }
      dakenNu = nieuw;
    }
    // De pagina stuurt de hoek van het hoofdhuis terug zoals hij hem kreeg; anders die van nu.
    const n = b['nul'] as { u?: unknown; v?: unknown } | null | undefined;
    const goed = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 200;
    let { u: nu, v: nv } = n && goed(n.u) && goed(n.v) ? { u: n.u, v: n.v } : vorm.nul;
    // Terug naar de hoek van het hoofdhuis; wat niet klopt, zegt de toets van de indeling.
    const terug = (x: unknown) => (Array.isArray(x) && x.length === 4 && x.every((n) => typeof n === 'number') ? [(x[0] as number) - nu, (x[1] as number) - nv, x[2], x[3]] : x);
    const ruimteTerug = (r: unknown) => {
      const o = typeof r === 'object' && r != null ? (r as Record<string, unknown>) : null;
      return o && Array.isArray(o['vakken']) ? { ...o, vakken: o['vakken'].map(terug) } : r;
    };
    const naarHoek = () => Object.fromEntries(Object.entries(b['tekening'] as Record<string, unknown>).map(([e, lijst]) => [e, Array.isArray(lijst) ? lijst.map(ruimteTerug) : lijst]));
    let tekening = naarHoek();
    // Zonder kaart is de getekende buitenkant het dak voor Zonnepanelen (stap 4); schuift de hoek van het huis, dan schuift alles mee.
    // Bij een kopie van de kaartvorm blijft de vorm zoals hij was; pas wat je daarna tekent, telt.
    const zelf = bron === 'zelf' && !kopie && dakenNu && d.options.connection ? huisUitTekening(dakenNu, tekening, ['bg', ...binnen.map((e) => e.id).filter((id) => id !== 'bg')]) : null;
    if (zelf && d.options.connection) {
      const fout = await bewaarDaken(d.options.connection, zelf.daken);
      if (fout) {
        sendJson(res, 400, { fout });
        return;
      }
      nu += zelf.u0;
      nv += zelf.v0;
      tekening = naarHoek();
    }
    const zones = (typeof b['zones'] === 'object' && b['zones'] != null ? b['zones'] : {}) as Record<string, { as?: unknown; op?: unknown }>;
    const kamers = basis.kamers.map((k) => {
      const { zoneLijn: _weg, ...rest } = k;
      // Buiten heeft geen zonelijn: een deel is daar een eigen vak (`kamer~zone`).
      if (k.etage === OUTSIDE_FLOOR) return rest;
      const z = zones[k.id];
      if (!z || (z.as !== 'u' && z.as !== 'v') || typeof z.op !== 'number') return rest;
      return { ...rest, zoneLijn: { as: z.as as 'u' | 'v', op: z.op - (z.as === 'u' ? nu : nv) } };
    });
    // De apparaten (stap 3), alleen als ze meekomen: de kamer waar een apparaat staat, en zijn plek.
    // Een plek in een kamer met een zonelijn zet de zone: die aan zijn kant van de lijn.
    const object = (x: unknown) => (typeof x === 'object' && x != null && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
    const plekken = object(b['plekken']) as Record<string, { etage?: unknown; u?: unknown; v?: unknown }> | null;
    const naarKamer = object(b['apparaten']);
    // Een screen voor een raam (0.187.0): per apparaat het id van het raam, als het meekomt.
    const ramen = object(b['ramen']);
    const opVliering = Array.isArray(b['vliering']) ? new Set(b['vliering'] as unknown[]) : null;
    // Lampgroepen waarvan de lampen apart staan (besluit 403); zonder lijst blijft het zoals het was.
    const apartLijst = Array.isArray(b['apart']) ? new Set(b['apart'] as unknown[]) : null;
    let apparaten: Record<string, unknown> = basis.apparaten;
    if (plekken || naarKamer) {
      const kamerOp = new Map(kamers.map((k) => [k.id, k]));
      const rustend = new Set(huis.rustend ?? []);
      // De lampen van een groep in de tekening (besluit 373): die krijgen hier wel een kamer, een plek en een soort.
      const lampLeden = new Set(huis.etages.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten.flatMap((a) => a.leden ?? []))));
      const lampen = object(b['lampen']);
      // De zones als eigen vakken (besluit 373): alleen de ruimtes met een kamer en vakken van vier getallen.
      const vakOk = (x: unknown): x is Vak => Array.isArray(x) && x.length === 4 && x.every((g) => typeof g === 'number' && Number.isFinite(g));
      const zoneVakken: Record<string, TekenRuimte[]> = Object.fromEntries(
        Object.entries(tekening).map(([e, lijst]) => [e, (Array.isArray(lijst) ? lijst : []).flatMap((r: unknown) => {
          const o = typeof r === 'object' && r != null ? (r as Record<string, unknown>) : null;
          return o && typeof o['kamer'] === 'string' && Array.isArray(o['vakken']) ? [{ kamer: o['kamer'], vakken: o['vakken'].filter(vakOk) }] : [];
        })]),
      );
      apparaten = {};
      for (const id of new Set([...Object.keys(basis.apparaten), ...Object.keys(naarKamer ?? {})])) {
        const oud = basis.apparaten[id];
        // Een lamp achter een groep staat niet in de tekening: zijn plek blijft bewaard voor als hij weer los staat.
        if (oud && rustend.has(id) && !lampLeden.has(id)) {
          apparaten[id] = oud;
          continue;
        }
        // Buiten: `kamer~zone` is een deel van een ruimte buiten, zoals het terras in de tuin.
        const gevraagdIn = naarKamer?.[id];
        const [gevraagd, deel] = typeof gevraagdIn === 'string' ? gevraagdIn.split(DEEL) : [undefined, undefined];
        const kamer = typeof gevraagd === 'string' && kamerOp.has(gevraagd) ? gevraagd : oud?.kamer;
        if (!kamer) continue;
        const { plek: oudePlek, ...rest } = oud ?? { zone: null };
        const p = plekken?.[id];
        const plek = plekken ? (p && typeof p.u === 'number' && typeof p.v === 'number' && typeof p.etage === 'string' ? { etage: p.etage, u: p.u - nu, v: p.v - nv } : undefined) : oudePlek;
        const buiten = kamerOp.get(kamer)?.etage === OUTSIDE_FLOOR;
        // Binnen in een zonevak (besluit 373): de zone van dat vak; in het vak van de kamer zelf de zone zonder eigen vak.
        const uitVak = plek && !buiten && kamerOp.get(kamer) ? zoneUitTekening(zoneVakken, kamerOp.get(kamer)!, plek) : undefined;
        const zone = kamer === gevraagd && (buiten || deel)
          ? (deel && kamerOp.get(kamer)!.zones.some((z) => z.id === deel) ? deel : null)
          : uitVak !== undefined ? uitVak : (plek && kamerOp.get(kamer) ? zoneVanPlek(kamerOp.get(kamer)!, plek) : null) ?? (oud?.kamer === kamer ? oud.zone : null);
        const { raam: oudRaam, ...zonderRaam } = rest as typeof rest & { raam?: string };
        const raam = ramen ? (typeof ramen[id] === 'string' ? (ramen[id] as string) : undefined) : oudRaam;
        // De vliering (besluit 362): de pagina stuurt wat er nog staat. Zonder lijst blijft het zoals het was.
        const { vliering: wasBoven, ...zonderVliering } = zonderRaam as typeof zonderRaam & { vliering?: true };
        const boven = (opVliering ? opVliering.has(id) : wasBoven === true) ? { vliering: true as const } : {};
        // Wat voor lamp (besluit 373): wat de pagina stuurt, anders wat er stond.
        const { lamp: wasLamp, ...zonderLamp } = zonderVliering as typeof zonderVliering & { lamp?: LampSoort };
        const lamp = lampen && id in lampen ? (LAMP_SOORTEN.includes(lampen[id] as LampSoort) ? (lampen[id] as LampSoort) : null) : (wasLamp ?? null);
        const { lampenApart: wasApart, ...zonderApart } = zonderLamp as typeof zonderLamp & { lampenApart?: true };
        const apart = (apartLijst ? apartLijst.has(id) : wasApart === true) ? { lampenApart: true as const } : {};
        apparaten[id] = { ...zonderApart, kamer, zone, ...boven, ...(plek ? { plek } : {}), ...(raam ? { raam } : {}), ...(lamp ? { lamp } : {}), ...apart };
      }
      // Eén apparaat, één bolletje: een bijfunctie gaat mee naar de kamer en de zone van zijn hoofd, zonder eigen plek.
      const alle = [...huis.etages.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten)), ...huis.zonderRuimte];
      for (const [bij, hoofd] of bijfuncties(alle)) {
        const h = apparaten[hoofd] as { kamer: string; zone: string | null } | undefined;
        if (!h) continue;
        const { plek: _p, ...oud } = (apparaten[bij] ?? basis.apparaten[bij] ?? {}) as Record<string, unknown>;
        apparaten[bij] = { ...oud, kamer: h.kamer, zone: h.zone };
      }
    }
    const { plattegrondBron: _oud, ...zonderBron } = basis;
    // De deuren en ramen (0.187.0), terug naar de hoek van het hoofdhuis; zonder openingen in het verzoek blijven ze zoals ze waren.
    const openingenIn = object(b['openingen']);
    const openingen = openingenIn
      ? verschuifOpeningen(Object.fromEntries(Object.entries(openingenIn).map(([e, l]) => [e, Array.isArray(l) ? (l as Opening[]) : []])), -nu, -nv)
      : basis.openingen;
    // Wie Buiten nu voor het eerst bewaart, houdt het erf dat hij zag (besluit 362).
    const eersteKeer = !(basis.plattegrond?.[OUTSIDE_FLOOR] ?? []).some((r) => r.vakken.length > 0) && vorm.erven.nu === 'kadaster' && bron === vorm.bron;
    const erfNu = basis.erf == null && eersteKeer ? { erf: 'kadaster' as const } : {};
    // De erfgrens (stap 7), terug naar de hoek van het hoofdhuis zoals de tekening; een kadaster- of schattingsgrens zet ook het erf.
    const grensIn = b['erfGrens'] != null ? leesErfGrens(b['erfGrens'], { u: nu, v: nv }) : null;
    const grensNu = grensIn ? { erfGrens: grensIn, ...(grensIn.bron === 'kadaster' || grensIn.bron === 'schatting' ? { erf: grensIn.bron } : {}) } : {};
    // Was er niets op te ruimen (besluit 374), dan is wat je nu noemt gewoon een kamer in een deel, ook een garage.
    // Een stand die al bewaard was, blijft; anders 2 als er bij Vorm niets genoemd was (een nieuw huis).
    const opgeruimd = basis.opgeruimd ?? (vorm.daken && opTeNoemen(vorm.daken, basis.plattegrond?.[benedenId] ?? [], huis.woning, 0, false) ? null : 2);
    const nieuweIndeling = { ...zonderBron, ...erfNu, ...grensNu, kamers, apparaten, plattegrond: tekening, plattegrondBron: bron, opKaart: true, ...(openingen ? { openingen } : {}), ...(opgeruimd ? { opgeruimd } : {}) };
    // Haalt de pagina veel weg (een etage, twee ruimtes, drie deuren of ramen): eerst een versie (stap 1).
    const waarom = haaltWeg(door.store.current, nieuweIndeling);
    if (waarom && !(await versie(waarom))) return;
    const uit = await door.store.save(nieuweIndeling);
    if (uit.ok) {
      // Een ruimte heet nu Garage, of niet meer (besluit 374): het deel waar hij in ligt volgt; de pagina laadt opnieuw.
      const dakenNa = d.options.connection?.store.current?.daken ?? dakenNu;
      const garage = dakenNa && d.options.connection && door.store.current ? garageUitKamers(dakenNa, basis.plattegrond?.[benedenId] ?? [], door.store.current.plattegrond?.[benedenId] ?? [], huis.woning, isGarage) : null;
      if (garage && d.options.connection && !(await bewaarDaken(d.options.connection, garage))) {
        sendJson(res, 200, { bewaard: true, herladen: true });
        return;
      }
      // Nog niets getekend, en een andere kaart: de etages en het erf beginnen daar opnieuw, dus de pagina laadt ze.
      sendJson(res, 200, { bewaard: true, ...(b['begin'] === true && bron !== vorm.bron && bron !== 'zelf' ? { herladen: true } : {}) });
    } else {
      // Een andere vorm zonder de tekening erbij past niet: dan komt de vorige vorm terug.
      if (dakenNu !== vorm.daken) await zetVormTerug();
      sendJson(res, uit.status, { fout: uit.reden });
    }
    return;
  }

  /*
   * Hoe de begane grond er na het draaien uitziet, met elke keuze voor de kamers. Alleen als het huis gedraaid staat,
   * of als de bewoner zelf een kant kiest (`?draai=achter`): Thuis vraagt deze gegevens bij elke keer laden.
   */
  const kamerNamen = new Map(binnen.flatMap((e) => e.ruimtes.map((r) => [r.id, r.naam])));
  const voorbeeld = (kant: Exclude<StraatKant, 'voor'>, kamers: KamerKeuze) => {
    const uit = draaiNaar(kant, kamers);
    if (!uit) return null;
    const bg = binnen.some((e) => e.id === 'bg') ? 'bg' : (binnen.at(-1)?.id ?? 'bg');
    return {
      blokken: uit.blokken.map(({ soort, u, v, b, d: diep }) => ({ soort, u, v, b, d: diep })),
      ruimtes: (uit.layout.plattegrond?.[bg] ?? []).map((r) => ({ naam: (r.kamer ? kamerNamen.get(r.kamer) : r.naam) ?? null, vakken: r.vakken })),
    };
  };
  const voorbeelden = (kant: Exclude<StraatKant, 'voor'>) => {
    const [blijven, mee] = [voorbeeld(kant, 'blijven'), voorbeeld(kant, 'mee')];
    return blijven && mee ? { blijven, mee } : null;
  };
  const KANTEN = ['links', 'rechts', 'achter'] as const;
  const gevraagd = url.searchParams.get('draai');
  if (gevraagd != null) {
    const kant = KANTEN.find((k) => k === gevraagd);
    const uit = kant ? voorbeelden(kant) : null;
    stuur(uit ? 200 : 409, uit ?? { fout: 'draaien kan alleen bij een getekend huis van de kaart, naar links, rechts of achter' });
    return;
  }
  const kanDraaien = vorm.daken != null && vorm.bron !== 'zelf' && door.store.current != null && getekend(basis);
  const vraagKant = kanDraaien ? staatGedraaid(vorm.daken!) : null;
  const draai = kanDraaien ? { kanten: KANTEN, vraag: vraagKant, voorbeeld: vraagKant ? voorbeelden(vraagKant) : null } : null;

  const { u: nu, v: nv } = vorm.nul;
  // Besluit 373 (stap 5): een zonelijn wordt bij het lezen twee vakken met een stippellijn, en een eigen naam die een kamer
  // uit Home Assistant is, wordt die kamer. Bewaard wordt het pas als de bewoner iets bewaart.
  const omgezet = tekeningOmzetten(basis.plattegrond ?? {}, basis.kamers, OUTSIDE_FLOOR);
  const zoneLijnen: Record<string, { as: 'u' | 'v'; op: number }> = {};
  for (const k of basis.kamers) if (k.zoneLijn && !omgezet.omgezet.includes(k.id)) zoneLijnen[k.id] = { as: k.zoneLijn.as, op: Math.round((k.zoneLijn.op + (k.zoneLijn.as === 'u' ? nu : nv)) * 10) / 10 };
  const plekken: Record<string, { etage: string; u: number; v: number }> = {};
  for (const [id, a] of Object.entries(basis.apparaten)) if (a.plek) plekken[id] = { etage: a.plek.etage, u: Math.round((a.plek.u + nu) * 100) / 100, v: Math.round((a.plek.v + nv) * 100) / 100 };
  // Een lampgroep als één lamp zonder eigen plek (besluit 403): in het midden van zijn lampen, op de etage van de eerste.
  for (const a of binnen.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten))) {
    if (!a.leden?.length || plekken[a.id] || basis.apparaten[a.id]?.lampenApart) continue;
    const ps = a.leden.flatMap((m) => (plekken[m] ? [plekken[m]] : []));
    const op = ps.filter((p) => p.etage === ps[0]?.etage);
    if (op.length) plekken[a.id] = { etage: op[0]!.etage, u: Math.round((op.reduce((n, p) => n + p.u, 0) / op.length) * 100) / 100, v: Math.round((op.reduce((n, p) => n + p.v, 0) / op.length) * 100) / 100 };
  }
  // De apparaten binnen: in hun kamer, of nog zonder kamer (de strook), met de kamer uit Home Assistant als tip.
  const kamerIds = new Set(binnen.flatMap((e) => e.ruimtes.map((r) => r.id)));
  // Buiten: het erf als eigen tekening, met de ruimtes buiten en hun delen.
  const erf = huis.etages.find((e) => e.id === OUTSIDE_FLOOR) ?? null;
  const deelVan = (id: string, kamer: string) => {
    const z = basis.apparaten[id]?.kamer === kamer ? basis.apparaten[id]?.zone : null;
    return z ? `${kamer}${DEEL}${z}` : kamer;
  };
  // Binnen (besluit 373): een apparaat in een zone staat in het vak van die zone, als de kamer zones heeft.
  const zoneKamers = new Set(binnen.flatMap((e) => e.ruimtes.filter((r) => r.zones.length >= 2).map((r) => r.id)));
  const binnenDeel = (id: string, kamer: string) => (zoneKamers.has(kamer) ? deelVan(id, kamer) : kamer);
  const kamerMetNaam = (naam: string | null) => (naam ? (binnen.flatMap((e) => e.ruimtes).find((r) => r.naam.toLowerCase() === naam.toLowerCase())?.id ?? null) : null);
  // De deurbel uit Functies (0.209.3 herkende hem alleen aan de naam): die zet de tekening vanzelf naast de voordeur.
  const deurbel = d.options.deurbel?.() ?? null;
  const deurbellen = new Set(deurbel?.bellen ?? (deurbel ? [deurbel.camera] : []));
  const metBel = (id: string) => (deurbellen.has(id) ? { deurbel: true } : {});
  // Een bewegingsmelder die ook de temperatuur meet: die temperatuur is een bijfunctie in zijn blad.
  const ookTemp = (a: { readonly soort: string; readonly meting: { readonly temperatuurC: number | null; readonly beweging?: unknown } | null }) =>
    a.soort === 'meter' && a.meting?.beweging && a.meting.temperatuurC != null ? { temp: true } : {};
  /*
   * Besluit 373 (stap 6): de lampen van een groep staan elk met een eigen plek en soort in de tekening, in hun eigen kamer
   * of zone als die bewaard is, anders in die van de groep. Aan en uit blijft de hele groep; de regeling kijkt er niet naar.
   */
  const regNamen = new Map((door.gebieden?.()?.registers.entities ?? []).map((x) => [x.entity_id, x.name ?? x.original_name ?? null] as const));
  const opErf = new Set((erf?.ruimtes ?? []).map((r) => r.id));
  const lampenVan = (a: { readonly id: string; readonly naam: string; readonly leden?: readonly string[] }, kamer: string) =>
    (a.leden ?? []).map((lid, i) => {
      const l = basis.apparaten[lid];
      const eigen = l && (kamerIds.has(l.kamer) || opErf.has(l.kamer)) ? (l.zone && (zoneKamers.has(l.kamer) || opErf.has(l.kamer)) ? `${l.kamer}${DEEL}${l.zone}` : l.kamer) : kamer;
      return { id: lid, naam: regNamen.get(lid) ?? `${a.naam} ${i + 1}`, soort: 'licht' as TekenSoort, kamer: eigen as string | null, hoortBij: undefined as string | undefined, groep: a.id, ...(l?.lamp ? { lamp: l.lamp } : {}) };
    });
  // Een lampgroep staat als één lamp, tot de bewoner zijn lampen apart zet (besluit 403).
  const metLeden = (a: { readonly id: string; readonly leden?: readonly string[] }) => (a.leden?.length ? { leden: a.leden, ...(basis.apparaten[a.id]?.lampenApart ? { apart: true } : {}) } : {});
  // De soort van een lamp (besluit 376), ook van een groep die als één lamp staat (besluit 403).
  const losLamp = (a: { readonly id: string; readonly soort: string; readonly leden?: readonly string[] }) => {
    const l = a.soort === 'licht' ? basis.apparaten[a.id]?.lamp : undefined;
    return l ? { lamp: l } : {};
  };
  const alle = [
    ...binnen.flatMap((e) => e.ruimtes.flatMap((r) => r.apparaten.flatMap((a) => [{ id: a.id, naam: a.naam, soort: tekenSoort(a), kamer: binnenDeel(a.id, r.id) as string | null, hoortBij: a.hoortBij, ...metBel(a.id), ...ookTemp(a), ...metLeden(a), ...losLamp(a) }, ...lampenVan(a, binnenDeel(a.id, r.id))]))),
    ...(erf?.ruimtes ?? []).flatMap((r) => r.apparaten.flatMap((a) => [{ id: a.id, naam: a.naam, soort: tekenSoort(a), kamer: deelVan(a.id, r.id) as string | null, hoortBij: a.hoortBij, ...metBel(a.id), ...ookTemp(a), ...metLeden(a), ...losLamp(a) }, ...lampenVan(a, deelVan(a.id, r.id))])),
    ...huis.zonderRuimte.map((a) => {
      const tip = a.voorstelKamer && kamerIds.has(a.voorstelKamer) ? a.voorstelKamer : kamerMetNaam(a.voorstel);
      // Het gebied in Home Assistant: wordt dat een zone van een kamer (besluit 372), dan gaat het apparaat mee.
      return { id: a.id, naam: a.naam, soort: tekenSoort(a), kamer: null as string | null, hoortBij: a.hoortBij, ...metBel(a.id), ...(tip ? { ha: tip } : {}), ...(a.voorstel ? { gebied: a.voorstel } : {}) };
    }),
  ];
  /*
   * Radiatoren (besluit 333): een kamer met een thermostaat (de cv) maar zonder radiatorknop krijgt
   * vanzelf één radiator; een radiator die de bewoner erbij zette (`radiator:<kamer>:<n>`) blijft staan. Een radiatorknop
   * is zelf een radiator in de tekening. Weghalen gaat met Verbergen.
   */
  const radiatorNaam = 'Radiator';
  // Wat de bewoner verborg, staat niet in de tekening maar in de lijst om terug te halen.
  const verborgenIds = new Set(basis.verborgen ?? []);
  const eigenVerborgen: { id: string; naam: string; soort: string }[] = [];
  const eigen = (x: (typeof alle)[number]) => (verborgenIds.has(x.id) ? eigenVerborgen.push({ id: x.id, naam: x.naam, soort: x.soort }) : alle.push(x));
  for (const r of binnen.flatMap((e) => e.ruimtes)) {
    // Zoals het poppenhuis (besluit 132): een thermostaat met vloerverwarming of een paneel als bron is geen radiator (de badkamer van Ricardo).
    const bronnen = r.bronnen ?? [];
    const bronVan = (a: { readonly id: string; readonly actuatorId: string | null }) => bronnen.find((b) => b.apparaat && (b.apparaat === a.actuatorId || b.apparaat === a.id));
    const cv =
      bronnen.some((b) => b.soorten.includes('radiator')) ||
      r.apparaten.some((a) => {
        if (a.soort !== 'klimaat' || a.klimaat?.kanKoelen || a.radiatorknop) return false;
        const b = bronVan(a);
        return !b || b.soorten.includes('radiator');
      });
    const knop = r.apparaten.some((a) => a.radiatorknop);
    if (cv && !knop) eigen({ id: `radiator:${r.id}`, naam: radiatorNaam, soort: 'radiator', kamer: r.id, hoortBij: undefined });
  }
  for (const [id, a] of Object.entries(basis.apparaten)) {
    if (/^radiator:.+:\d+$/.test(id) && EIGEN_ID.test(id) && kamerIds.has(a.kamer)) eigen({ id, naam: a.naam ?? radiatorNaam, soort: 'radiator', kamer: a.kamer, hoortBij: undefined });
  }
  /*
   * De buitenunit van elke airco (besluit 333): een eigen bolletje buiten. Waar de bewoner hem neerzet,
   * bepaalt hoe hij hangt (tegen het huis aan de muur, op een plat dak, of op de grond); zolang hij niet verzet is, kiest de
   * tekening zelf. Hij begint in de tuin (of het eerste deel buiten), zonder eigen plek.
   */
  const erfRuimtes = erf?.ruimtes ?? [];
  const beginBuiten = erfRuimtes.find((r) => /tuin/.test(r.soort ?? '') || /tuin/.test(r.id))?.id ?? erfRuimtes[0]?.id ?? null;
  for (const r of binnen.flatMap((e) => e.ruimtes)) {
    for (const a of r.apparaten) {
      if (tekenSoort(a) !== 'airco') continue;
      const id = `buitenunit:${a.id}`;
      if (!EIGEN_ID.test(id)) continue;
      const kamer = basis.apparaten[id]?.kamer ?? beginBuiten;
      if (kamer) eigen({ id, naam: `${TAAL_ZIN[taal].buitenunit} ${a.naam}`, soort: 'buitenunit', kamer: deelVan(id, kamer), hoortBij: undefined });
    }
  }
  /*
   * De laadpaal (besluit 366): Je huis zet hem erbij uit de auto's; eenmaal bewaard staat hij hier, met zijn plek,
   * zodat Thuis hem daar tekent. Buiten of in een kamer binnen (de garage).
   */
  const erfIds = new Set(erfRuimtes.map((r) => r.id));
  for (const [id, a] of Object.entries(basis.apparaten)) {
    if (!/^laadpaal:/.test(id) || !EIGEN_ID.test(id) || !(erfIds.has(a.kamer) || kamerIds.has(a.kamer))) continue;
    eigen({ id, naam: a.naam ?? TAAL_ZIN[taal].laadpaal, soort: 'laadpaal', kamer: deelVan(id, a.kamer), hoortBij: undefined });
  }
  const nu0 = vorm.bronnen[vorm.bron]!;
  const hoogtes = etageHoogtes(binnen, nu0.goot, nu0.nok, dakEtage);
  const onderDak = {
    soort: nu0.dakvorm === 'plat' || basis.dak === 'geen' ? 'plat' : dakEtage ? 'zolder' : basis.dak === 'dicht' ? 'dicht' : 'vliering',
    hoogteM: Math.round((nu0.nok - nu0.goot) * 10) / 10,
    gemeten: nu0.gemeten,
    luik: basis.vliering?.luik ?? null,
  };
  // Eén apparaat, één bolletje: een bijfunctie staat niet los in de tekening, maar in het blad van zijn hoofd.
  const bijVan = bijfuncties(alle);
  const apparaten = alle
    .filter((a) => !bijVan.has(a.id))
    .map(({ hoortBij: _h, temp, ...a }: (typeof alle)[number] & { temp?: boolean }) => {
      const bij = [
        ...(temp ? [{ id: a.id, naam: '', soort: 'meter' }] : []),
        ...alle.filter((x) => bijVan.get(x.id) === a.id).map((x) => ({ id: x.id, naam: x.naam, soort: x.soort })),
      ];
      // Op de vliering (besluit 362): wel in de lijst, niet in de tekening.
      const boven = onderDak.soort === 'vliering' && basis.apparaten[a.id]?.vliering ? { vliering: true } : {};
      return { ...a, ...boven, ...(bij.length ? { bij } : {}) };
    });
  // De kamers en Home Assistant (besluit 362): nieuw, weg, verborgen, en wat er nog bij kan.
  const gebieden = door.gebieden?.() ?? null;
  const bewaard = door.store.current;
  const nieuw = new Set(bewaard ? nieuweKamers(bewaard, Date.now()).map((k) => k.id) : []);
  const inKamer = new Map([...huis.etages.flatMap((e) => e.ruimtes), ...(huis.verborgenKamers ?? [])].map((r) => [r.id, r.apparaten.filter((a) => !a.hoortBij).length]));
  const kamersHa = {
    weg: bewaard && gebieden ? vraagKamers(bewaard, gebieden.registers.areas).map((k) => ({ id: k.id, naam: k.naam, etage: k.etage, apparaten: inKamer.get(k.id) ?? 0, verwarming: hoortBijVerwarming(bewaard.kamers, k) })) : [],
    ook: gebieden ? ookInHa(basis, gebieden) : [],
    verborgen: (huis.verborgenKamers ?? []).map((r) => ({ id: r.id, naam: r.naam, soort: r.soort, apparaten: inKamer.get(r.id) ?? 0 })),
    verwarming: basis.kamers.filter((k) => hoortBijVerwarming(basis.kamers, k)).map((k) => k.id),
  };
  const jhStore = jeHuis(door.store);
  const jhLijst = jhStore ? await jhStore.load().catch(() => null) : null;
  // Opnieuw noemen (besluit 374): wat bij Vorm een naam kreeg, met de namen voor de melding.
  // Over de namen van de kaart alleen bij een huis dat al getekend was.
  const opnieuwWat = vorm.daken && door.store.current ? opTeNoemen(vorm.daken, door.store.current.plattegrond?.[benedenId] ?? [], huis.woning, door.store.current.opgeruimd ?? 0, Object.keys(door.store.current.plattegrond ?? {}).length > 0) : null;
  const opnieuw = opnieuwWat ? { namen: opnieuwWat.namen.map((x) => (x.kamer ? (basis.kamers.find((k) => k.id === x.kamer)?.naam ?? x.kamer) : x.naam!)), schuren: opnieuwWat.schuren.length, kaart: opnieuwWat.kaart } : null;
  stuur(200, {
    eigen: door.store.current != null,
    opnieuw,
    vorm: { maat: vorm.maat, blokken: nu0.blokken, bron: vorm.bron },
    // Stap 4: elke bron op hetzelfde ruitjespapier, de bron van nu, en wat de kaarten van vandaag zeiden.
    nul: vorm.nul,
    bron: vorm.bron,
    bronnen: vorm.bronnen,
    kaarten: vorm.kaarten,
    tekeningBron: basis.plattegrondBron ?? vorm.bron,
    woning: huis.woning,
    // Wat voor huis: welke muren tegen de buren staan, gekozen of nog niet, en wat de kaart ziet.
    buren: basis.buren ?? null,
    // Stap 2: van een muur die maar voor een deel tegen de buren staat, welk deel (meters vanaf het begin van de muur).
    burenDeel: basis.burenDeel ?? null,
    // Besluit 371: welke gedeelde muren koud zijn (een garage of berging van de buren).
    burenKoud: basis.burenKoud ?? null,
    // Een appartement: op welke verdieping, en hoeveel erboven (dan staat Dak er niet).
    verdieping: basis.verdieping ?? null,
    erboven: basis.erboven ?? null,
    // Uit de muren tegen de buren (besluit 362); bij een kaart van daarvoor nog uit de gebouwen eromheen.
    woningKaart: (vorm.daken ? woningUitMuren(vorm.daken) : null) ?? woningUitKaart(nu0.blokken, nu0.omgeving),
    woningGezien: basis.woningGezien === true,
    woningGezienStraat: basis.woningGezienStraat === true,
    // Ronde 2 versie 2: de straten bij het huis met de kant waar ze liggen, of de bewoner het bevestigde, en of er al getekend is.
    straten: vorm.daken ? stratenMetKant(vorm.daken) : [],
    straatBevestigd: vorm.daken?.straatBevestigd === true,
    // Stap 2: of de voorkant bekend is. Zonder kaart wijst de tekening nergens naartoe; dan is onder de voorkant.
    voorkantBekend: vorm.bron === 'zelf' || (vorm.daken != null && voorkantVan(vorm.daken) != null),
    // Wat de kaarten de laatste keer zeiden, ook een fout (die blijft zichtbaar met Opnieuw proberen).
    kaartStand: vorm.daken?.kaartStand ?? null,
    // Draaien met wat er getekend is (besluit 362); `vraag` is de kant van de straat als het huis gedraaid staat, met zijn voorbeeld. Null als het niet kan.
    draai,
    getekend: getekend(basis),
    // Een tekening van vroeger die scheef op de kaart ligt: Je huis vraagt of hij er opnieuw op mag.
    opKaartVraag: beginStand(basis) === 'vraag',
    // Van boven naar beneden, zoals het huis opzij.
    // Stap 3 (Je huis aangevuld): welke etage onder het schuine dak ligt, voor het blad van de etage.
    // Besluit 372: een eigen hoogte per etage gaat voor wat SunArc uit de goot rekent.
    etages: binnen.map((e, i) => ({ id: e.id, naam: e.naam, hoogte: basis.etageHoogte?.[e.id] ?? hoogtes[i], ...(basis.etageHoogte?.[e.id] != null ? { eigenHoogte: true } : {}), dak: huis.dakEtage === e.id })),
    kamers: [
      ...binnen.flatMap((e) => e.ruimtes.map((r) => ({ id: r.id, naam: r.naam, soort: r.soort, etage: e.id, zones: r.zones.map((z) => z.naam), ...(r.zones.length >= 2 ? { delen: r.zones.map((z) => ({ id: z.id, naam: z.naam })) } : {}), ...(r.zones[0]?.id === 'kamer' ? { zelfZones: true } : {}), ...(nieuw.has(r.id) ? { nieuw: true } : {}) }))),
      // Buiten: de soort is wat er rond het huis is (tuin, oprit, garage); de delen met hun id, voor `kamer~zone`.
      ...(erf?.ruimtes ?? []).map((r) => ({ id: r.id, naam: r.naam, soort: r.buiten?.soort ?? null, ...(isTuin(r) ? { tuin: true } : {}), ...(r.buiten?.soort === 'overkapping' ? { kap: kapVan(r) } : {}), etage: OUTSIDE_FLOOR, zones: r.zones.map((z) => z.naam), delen: r.zones.map((z) => ({ id: z.id, naam: z.naam, soort: z.soort ?? null })), ...(nieuw.has(r.id) ? { nieuw: true } : {}) })),
    ],
    // Het erf: de naam van de etage, en waar het ligt als er nog niets getekend is (op hetzelfde ruitjespapier).
    // Stap 7: de erfgrens als eigen lijn, met waar hij vandaan komt, en de rechthoeken om naar te wisselen.
    buiten: metErf(vorm.bron) ? { naam: erf?.naam ?? floorName(OUTSIDE_FLOOR, taal), erf: vorm.erf, grens: vorm.grens, grenzen: vorm.grenzen } : null,
    // Welk erf er geldt en hoe groot elk is; `gekozen` als de bewoner koos of het al zo tekende (besluit 362).
    erven: { nu: vorm.erven.nu, kadaster: erfMaat(vorm.erven.kadaster), schatting: erfMaat(vorm.erven.schatting), gekozen: basis.erf != null },
    tekening: verschuif(basis.erfGrens && omgezet.tekening[OUTSIDE_FLOOR] ? { ...omgezet.tekening, [OUTSIDE_FLOOR]: zonderRestBuiten(omgezet.tekening[OUTSIDE_FLOOR], basis.erfGrens.punten) } : omgezet.tekening, nu, nv),
    // De deuren en ramen, en welk screen voor welk raam hangt (0.187.0).
    openingen: verschuifOpeningen(basis.openingen ?? {}, nu, nv),
    ramen: Object.fromEntries(Object.entries(basis.apparaten).filter(([, a]) => a.raam).map(([id, a]) => [id, a.raam!])),
    zones: zoneLijnen,
    plekken,
    apparaten,
    verborgen: huis.verborgen.length + eigenVerborgen.length,
    // Stap 3: de verborgen apparaten met hun naam, om ze in Je huis terug te halen, en of er een thuisaccu is (waar hij staat, bij Buiten).
    verborgenLijst: [...huis.verborgen.map((a) => ({ id: a.id, naam: a.naam, soort: a.soort })), ...eigenVerborgen],
    thuisaccu: huis.opslag?.batterij?.naam ?? null,
    kamersHa,
    onderDak,
    // Stap 5 (besluit 370): hoe je begint. Zonder keuze afgeleid: een kaart is Van de kaart, zelf getekend is Zelf
    // tekenen, en een ongewijzigd basishuis zonder getekende ruimtes is het Standaardhuis.
    manier: basis.manier ?? (vorm.bron !== 'zelf' ? 'kaart' : getekend(basis) ? 'zelf' : 'standaard'),
    manierGekozen: basis.manier != null,
    // Stap voor stap: bij welke vraag de bewoner is; null is klaar (of nooit begonnen).
    stap: basis.stap ?? null,
    // Welke kamer een los gebouw op het erf is.
    erfKamers: basis.erfKamers ?? {},
    // Besluit 373: nog niets gekozen, getekend of op maat gezet (na Definitief verwijderen, of de eerste keer): eerst Hoe wil je beginnen?
    begin: basis.manier == null && !getekend(basis) && !(vorm.daken?.gebouwen ?? []).some((g) => g.bron !== 'schatting'),
    // Welke bronnen een eigen bewaarde tekening hebben (die komt terug als je ernaar wisselt).
    bewaardeBronnen: jhLijst ? VORM_BRONNEN.filter((id) => jhLijst.perBron[id] != null) : [],
  });
}

/**
 * De vorm van het huis voor de tekentafel (stap 4): de daken zoals Daken en
 * panelen ze nu tekent, de bron daarvan, en per bron de gebouwen en de hoogte.
 * De kaarten alleen van wat er vandaag al gevraagd is: hier gaat niets naar
 * buiten.
 */
async function vormVanHuis(
  d: Diensten,
  taal: ReturnType<typeof taalVan>,
  woning: string | null | undefined,
  etages: readonly { readonly id: string; readonly naam: string }[],
  plattegrond: Readonly<Record<string, readonly TekenRuimte[]>>,
  alGetekend: boolean,
  dakEtage: string | null,
  vlieringM: number | null,
  erfGekozen: ErfBron | null,
  grensBewaard: ErfGrens | null = null,
): Promise<{
  daken: Daken | null;
  bron: VormBron;
  bronnen: Partial<Record<VormBron, BronVorm>>;
  kaarten: { osm: string | null; bag3d: string | null } | null;
  nul: { u: number; v: number };
  maat: { breed: number; diep: number };
  erf: Erf | null;
  /** Het erf volgens het kadaster en volgens de schatting (vanaf de hoek van het hoofdhuis), en welke er geldt (besluit 362). */
  erven: { nu: ErfBron; kadaster: Erf | null; schatting: Erf | null };
  /** De erfgrens op het papier (stap 7), en per bron de rechthoek om naar te wisselen. */
  grens: { bron: GrensBron; punten: [number, number][]; bewaard?: true } | null;
  grenzen: Partial<Record<Exclude<GrensBron, 'eigen'>, [number, number][]>>;
}> {
  const verbinding = d.options.connection ?? null;
  const zicht = verbinding?.view(taal).daken ?? null;
  const bewaard = verbinding?.store.current?.daken ?? null;
  // Wat Daken en panelen bewaarde, of anders wat het nu tekent; zonder vlakken telt wat er al was (dakenNu).
  const daken: Daken | null = zicht
    ? {
        ...(bewaard ?? {}),
        vlakken: bewaard?.vlakken ?? [],
        voorgevelDeg: bewaard?.voorgevelDeg ?? zicht.voorgevelDeg,
        omvormerW: bewaard?.omvormerW ?? zicht.omvormerW,
        gebouwen: bewaard?.gebouwen ?? zicht.tekening.gebouwen.map(kaalGebouw),
        // De gebouwen eromheen: wat bewaard is, anders wat Daken nu grijs tekent (om aan te wijzen bij Vorm).
        ...(bewaard?.omgeving ? {} : { omgeving: zicht.tekening.omgeving.map((o) => o.map((p) => [p[0], p[1]] as Xy)) }),
      }
    : null;
  const leeg: Daken = { vlakken: [], voorgevelDeg: null, omvormerW: null };
  const lagen = lagenOnderDak(etages, dakEtage);
  const bron = daken ? bronVanDaken(daken.gebouwen ?? []) : 'zelf';
  const vormen: Partial<Record<VormBron, BronVorm>> = { [bron]: bronVorm(daken ?? leeg, voorkantVan(daken ?? leeg), woning, lagen) };
  const kaarten = daken ? await kaartBronnen(d, false) : null;
  for (const k of ['bag3d', 'osm'] as const) {
    if (k === bron || !daken) continue;
    const met = dakenMetBron(daken, k, kaarten?.[k] ?? null, kaarten?.bag3d ?? null, bron === 'zelf' || !alGetekend);
    if (met) vormen[k] = bronVorm(met, voorkantVan(met), woning, lagen);
  }
  if (bron !== 'zelf') {
    const zelf = daken ? dakenMetBron(daken, 'zelf', null)! : leeg;
    vormen.zelf = bronVorm(zelf, voorkantVan(zelf), woning, lagen);
  }
  for (const id of VORM_BRONNEN) if (vormen[id]) vormen[id] = metVliering(vormen[id], vlieringM);
  // Het erf om de gebouwen van de bron van nu: ook op het ruitjespapier, zodat buiten past.
  const schatting = erfOm(vormen[bron]?.blokken ?? [], vormen[bron]?.omgeving ?? []);
  const kadaster = vormen[bron]?.kadasterErf ?? null;
  // Wie Buiten al tekende, houdt zijn erf tot hij kiest: ook het eiland op Thuis komt hieruit.
  const buitenGetekend = (plattegrond[OUTSIDE_FLOOR] ?? []).some((r) => r.vakken.length > 0);
  const nu: ErfBron = kadaster && (erfGekozen ?? (buitenGetekend ? 'schatting' : 'kadaster')) === 'kadaster' ? 'kadaster' : 'schatting';
  const erfRect = nu === 'kadaster' ? kadaster : schatting;
  const m1 = (n: number) => Math.round(n * 10) / 10;
  // Een leeg vel (stap 7): het huis en zijn gebouwen plus 3 m rondom.
  const blokkenNu = vormen[bron]?.blokken ?? [];
  const leegVel = blokkenNu.length
    ? (() => {
        const u0 = Math.min(...blokkenNu.map((x) => x.u)) - 3;
        const v0 = Math.min(...blokkenNu.map((x) => x.v)) - 3;
        return { u: m1(u0), v: m1(v0), b: m1(Math.max(...blokkenNu.map((x) => x.u + x.b)) + 3 - u0), d: m1(Math.max(...blokkenNu.map((x) => x.v + x.d)) + 3 - v0) };
      })()
    : null;
  const rechthoek = (e: { u: number; v: number; b: number; d: number }): [number, number][] => [[e.u, e.v], [m1(e.u + e.b), e.v], [m1(e.u + e.b), m1(e.v + e.d)], [e.u, m1(e.v + e.d)]];
  // De erfgrens zelf (stap 7): wat de bewoner koos of sleepte, anders de rechthoek van het erf.
  const grensRuw: { bron: GrensBron; punten: [number, number][] } | null = grensBewaard
    ? { bron: grensBewaard.bron, punten: grensBewaard.punten.map((q) => [q[0], q[1]]) }
    : erfRect
      ? { bron: nu, punten: rechthoek(erfRect) }
      : null;
  const grensMaat = grensRuw
    ? (() => {
        const us = grensRuw.punten.map((q) => q[0]);
        const vs = grensRuw.punten.map((q) => q[1]);
        return { u: Math.min(...us), v: Math.min(...vs), b: m1(Math.max(...us) - Math.min(...us)), d: m1(Math.max(...vs) - Math.min(...vs)) };
      })()
    : null;
  const erfRuw = grensMaat ?? erfRect;
  // Rond het erf ruimte om de grens minstens 10 m groter te slepen zonder opnieuw te laden (stap 7).
  const RUIMTE = 10;
  const ruimte = erfRuw ? [{ id: 'ruimte', soort: 'anders' as const, u: erfRuw.u - RUIMTE, v: erfRuw.v - RUIMTE, b: erfRuw.b + 2 * RUIMTE, d: erfRuw.d + 2 * RUIMTE }] : [];
  const papier = eenPapier({ ...Object.fromEntries(Object.entries(vormen).map(([id, v]) => [id, v.blokken])), ...(erfRuw ? { _erf: [{ id: 'erf', soort: 'anders' as const, ...erfRuw }], _ruimte: ruimte } : {}) }, plattegrond);
  const erfOpPapier = papier.blokken['_erf']?.[0];
  const opPapier = (lijst: [number, number][]): [number, number][] => lijst.map((q) => [m1(q[0] + papier.nul.u), m1(q[1] + papier.nul.v)]);
  // In vaste volgorde: de 3D-kaart, de plattegrond, zonder kaart.
  const bronnen: Partial<Record<VormBron, BronVorm>> = {};
  // De gebouwen eromheen schuiven mee op het ruitjespapier.
  const schuif = (o: BronVorm['omgeving']) => o.map((x) => ({ i: x.i, punten: x.punten.map(([u, v]) => [Math.round((u + papier.nul.u) * 10) / 10, Math.round((v + papier.nul.v) * 10) / 10] as const) }));
  for (const id of VORM_BRONNEN) {
    if (!vormen[id]) continue;
    const { kadasterErf: _k, ...vorm } = vormen[id];
    bronnen[id] = { ...vorm, blokken: papier.blokken[id] ?? [], omgeving: schuif(vormen[id].omgeving) };
  }
  return {
    daken,
    bron,
    bronnen,
    kaarten: kaarten ? { osm: kaarten.osm?.stand ?? null, bag3d: kaarten.bag3d?.stand ?? null } : null,
    nul: papier.nul,
    maat: papier.maat,
    erf: erfOpPapier ? { u: erfOpPapier.u, v: erfOpPapier.v, b: erfOpPapier.b, d: erfOpPapier.d } : null,
    erven: { nu, kadaster, schatting },
    grens: grensRuw ? { bron: grensRuw.bron, punten: opPapier(grensRuw.punten), ...(grensBewaard ? { bewaard: true } : {}) } : null,
    grenzen: {
      ...(kadaster ? { kadaster: opPapier(rechthoek(kadaster)) } : {}),
      ...(schatting ? { schatting: opPapier(rechthoek(schatting)) } : {}),
      ...(leegVel ? { leeg: opPapier(rechthoek(leegVel)) } : {}),
    },
  };
}

/** Hoe groot een erf is, voor de vraag en de keuze in Je huis. */
const erfMaat = (e: Erf | null) => (e ? { b: e.b, d: e.d } : null);

/** De dakkapellen van het huis (stap 4 punt 3): een lijst van de bewoner, of ja of nee op die van de kaart. Undefined bij iets dat niet klopt. */
function kapelActie(d: Daken, g: Record<string, unknown>): Daken | null | undefined {
  const lijst = g['dakkapellen'] === undefined ? null : leesKapellen(g['dakkapellen']);
  if (g['dakkapellen'] !== undefined && !lijst) return undefined;
  const kaartKapel = g['kaartKapel'] === 'ja' || g['kaartKapel'] === 'nee' ? g['kaartKapel'] : undefined;
  return gebouwKapel(d, { ...(lijst ? { dakkapellen: lijst } : {}), ...(kaartKapel ? { kaartKapel } : {}) });
}

/**
 * De daken bewaren zoals Daken en panelen het doet (de deur `api/huisvorm` van
 * de branch je-huis): alleen de daken, de rest van de antwoorden blijft.
 * Geeft de fout, of null.
 */
async function bewaarDaken(verbinding: NonNullable<Diensten['options']['connection']>, raw: Daken): Promise<string | null> {
  const gelezen = leesDaken(raw);
  if ('fout' in gelezen) return gelezen.fout;
  const nu = verbinding.store.current;
  // Zonder vlakken en gebouwen bewaart Daken niets meer (zoals Zonder kaart daar): dan rekent SunArc weer zelf.
  if (nu) await verbinding.store.save({ ...nu, daken: gelezen.daken });
  else {
    const c = validateConnection({ daken: raw }, verbinding.found(), null);
    if (!c.ok) return c.reden;
    await verbinding.store.save(c.answers);
  }
  await verbinding.naBewaren?.();
  return null;
}
