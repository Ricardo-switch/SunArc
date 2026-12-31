/**
 * De assistent: vragen, de stem, Assist en het taalmodel (besluiten 141, 148 en 184).
 *
 * Geknipt uit server.ts (besluit 180): letterlijk, met de
 * context `d` in plaats van de webserver zelf.
 */

import { kijktOveralMee, meekijkKamers } from '../meekijken.js';
import { dagIn } from '../../core/opmaak.js';
import { assistKamers } from '../assist.js';
import { ask, joinList, LANGS, parseQuestion, zoneName } from '../assistant.js';
import type { BrugVraag, Lang, Question } from '../assistant.js';
import { brugVraag, brugZone, klok } from '../klimaatbrug.js';
import { handVraag, regeltVraag } from '../hand.js';
import { buitenAntwoord } from '../buitenantwoord.js';
import { leest } from '../leest.js';
import { ruimteVraag, type VraagRuimte } from '../ruimtevraag.js';
import { residentFlows } from '../resident.js';
import { actuatorsOf, type SiteConfig } from '../../core/model.js';
import { uitspraak } from '../uitspraak.js';
import { afsluiter, begrijp, nietBegrepen, voorbeelden, gewoon, isHalf, isRuis, isVraagzin, kamerIn, MAX_TEKST, verbeter } from '../woordzoeker.js';
import { bedienbaar, herkenOpdracht, kiesUit, schermVaag, type Bedienbaar, type Herkend, type Opdracht, type Optie } from '../opdracht.js';
import { herkenLaden, isLadenZin, ladenAutos } from '../laadzin.js';
import { controleerZin, inEigenWoorden, PROEF_MS, WACHT_MS, type Vraag } from '../taalmodel.js';
import { dagRegels, deelVan, denk, herkenDelen, isTerug, samen, terugVan, type Deel, type Over, type Situatie, type Stap } from '../brein.js';
import type { Fact } from '../assistant.js';
import type { IncomingMessage } from 'node:http';
import { alsAntwoord, teDoenZin } from './tedoen.js';
import { kaal, leesLijstZin } from '../tedoen.js';
import { isMisschien, isRaak, leesHandleiding, overKlimaat, uitlegVraag, type HandleidingStuk } from '../handleiding.js';
import { apparaatAntwoord, dagenVoor, leesApparaatVraag, leesTerugblik, terugAntwoord } from '../terugkijk.js';
import { isWatKunJe, leesZelfVraag, zelfAntwoord, type ZelfWeet } from '../zelfvraag.js';
import { buitenNuAntwoord, leesHuisVraag, standAntwoord, toenAntwoord, waaromVerbruikAntwoord, zonAntwoord, type HuisAntwoord, type HuisVraag } from '../huisvraag.js';
import { NIEUW, nieuwInTaal, VERSIE } from '../../version.js';
import { aanpasAntwoord, buitenStaat, overGenoemd } from './aanpassen.js';
import { planZin } from './gepland.js';
import { isHoeWeg, leesWeghalen } from '../weghalen.js';
import { isGeplandVraag, volgendeZon } from '../gepland.js';
import type { URL } from 'node:url';
import { momentWoorden } from '../lichtrecept.js';
import { sunReport } from '../sun.js';
import { weatherInLang } from '../weather.js';
import { partsIn, startOfLocalDay, zonedTime } from '../today.js';
import { appPagina } from '../ha-apps.js';
import { KLEIN_MODEL } from '../stem-in-huis.js';
import { MAX_ZEG } from '../stem.js';
import { stemOpties, VOORBEELD, type StemSoort } from '../stemmen.js';
import { functiesVoorstel, volledig } from '../functies.js';
import { sendJson } from '../http.js';
import { taalVan, type Diensten, type Verzoek } from '../diensten.js';
import { kostenDezeMaand, periodeCijfers, prijsVanNu } from './opbrengst.js';
import { intentieVoor } from '../zinnen.js';
import { perTaal } from '../../taal/index.js';

/** Losse zinnen van dit bestand, per taal (besluit 344). */
const TAAL_ZIN = perTaal('vraagRoute');

/** De routes van dit onderwerp; waar als het verzoek hier is afgehandeld. */
export async function assistentRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, url, path } = v;
  const logDir = d.options.logDir;
  /*
   * De assistent die uitlegt (ONTWERP §7, fase 1): een vaste vraag, een
   * antwoord in woorden uit het laatste besluit. Leest alleen, ook voor
   * "zet de zolder op 21"; de muur hierboven blijft staan.
   */
  // De stem (besluit 141): het geluid van een zin, of welke stem er is.
  // De stemmen om uit te kiezen (besluit 212), en welke gekozen is.
  if (path === '/api/stemmen') {
    const stem = d.options.stem;
    const f = d.options.functies;
    const g = f?.gevonden() ?? null;
    const praten = f?.store.current ? volledig(f.store.current, g).praten : null;
    const opties = (stem ? await stem.opties(taalVan(url.searchParams.get('taal') ?? req.headers['x-taal'])).catch(() => null) : null) ?? stemOpties(new Map());
    const heeft = (...soorten: StemSoort[]) => opties.some((o) => soorten.includes(o.soort));
    // Praten met je huis in stappen (besluit 444): wat er al staat, en waar je het in Home Assistant toevoegt.
    const diensten = {
      whisper: { er: d.options.verstaanInHuis?.() != null, pad: appPagina('core_whisper') },
      piper: { er: heeft('huis'), pad: appPagina('core_piper') },
      google: { er: heeft('hd', 'gemini'), pad: '/config/integrations/dashboard/add?domain=google_generative_ai_conversation' },
    };
    sendJson(res, 200, { gekozen: praten?.stemKeuze ?? null, nu: stem?.naam ?? null, opties, diensten, voorbeeld: VOORBEELD });
    return true;
  }

  if (path === '/api/stem') {
    const stem = d.options.stem;
    const tekst = url.searchParams.get('tekst');
    // In de taal van de app (besluit 185).
    const lang = taalVan(url.searchParams.get('taal') ?? req.headers['x-taal']);
    // Een stem om te horen voordat je kiest (besluit 212).
    const keuze = url.searchParams.get('keuze');
    if (tekst != null && keuze != null && stem != null) {
      if (tekst.trim() === '' || tekst.length > MAX_ZEG) {
        sendJson(res, 400, { fout: `tekst moet 1 tot ${MAX_ZEG} tekens zijn` });
        return true;
      }
      try {
        const g = await stem.voorbeeld(keuze, tekst, lang);
        res.writeHead(200, { 'content-type': g.type, 'content-length': g.data.length, 'cache-control': 'private, max-age=3600' });
        res.end(g.data);
      } catch (error) {
        sendJson(res, 502, { fout: (error as Error).message });
      }
      return true;
    }
    if (tekst == null) {
      // Welke stem, en of die de taal van de app kan; zonder gebruikt de pagina de stem van het apparaat.
      const t = stem ? await stem.taalVoor(lang).catch(() => ({ taal: null, voice: null })) : { taal: null, voice: null };
      // Waar de stem vandaan komt (besluit 203): het apparaat eerst, of Piper in huis; en of de browser mag verstaan.
      const f = d.options.functies;
      const g = f?.gevonden() ?? null;
      const praten = f?.store.current ? volledig(f.store.current, g).praten : g ? functiesVoorstel(g).praten : null;
      // Wie spreekt (besluit 212): een gekozen stem gaat voor; vanzelf zoals eerst. Luisteren in huis
      // als er een spraak naar tekst in huis is (besluit 211), ook zonder de oude keuze.
      const spreek = stem?.keuze ?? praten?.stem ?? 'apparaat';
      const bron = d.options.verstaanInHuis?.() ? 'huis' : (praten?.stem ?? 'apparaat');
      sendJson(res, 200, { stem: stem?.naam ?? null, taal: t.taal, voice: t.voice, bron, spreek, verstaan: praten?.verstaan ?? true });
      return true;
    }
    if (stem == null || stem.naam == null) {
      sendJson(res, 404, { fout: 'er is geen lokale stem in Home Assistant' });
      return true;
    }
    if (tekst.trim() === '' || tekst.length > MAX_ZEG) {
      sendJson(res, 400, { fout: `tekst moet 1 tot ${MAX_ZEG} tekens zijn` });
      return true;
    }
    try {
      const g = await stem.zeg(tekst, lang);
      res.writeHead(200, { 'content-type': g.type, 'content-length': g.data.length, 'cache-control': 'private, max-age=3600' });
      res.end(g.data);
    } catch (error) {
      sendJson(res, 502, { fout: (error as Error).message });
    }
    return true;
  }

  /*
   * Voor de integratie in Home Assistant (besluit 184): de kamers en de
   * woorden waarmee je ze noemt, zodat Assist ze in elk huis herkent. Met
   * dezelfde sleutel als de vragen; er staat geen entiteit in.
   */
  if (path === '/api/assist') {
    const config = d.config();
    if (config == null) {
      sendJson(res, 503, { wachten: 'nog geen installatie ingesteld' });
      return true;
    }
    // De integratie zegt haar versie (sinds 2.0.1); een oudere krijgt de zinnen onder de oude intentienaam.
    sendJson(res, 200, assistKamers(config, d.options.house?.() ?? null, d.options.version?.nummer ?? null, intentieVoor(url.searchParams.get('integratie'))));
    return true;
  }

  // Hoe de schermen luisteren (besluit 208): wie het wekwoord hoort, en hoe vaak het huis vandaag wakker werd.
  if (path === '/api/luister-stand') {
    const post = d.luisterpost;
    // Hoe de app verstaat (besluit 211): de spraak naar tekst in huis, of null (via de spraakassistent).
    const verstaan = d.options.verstaanInHuis?.() ?? null;
    // Met Whisper ook zijn model, en of dat huiswoorden slecht verstaat (aanvulling besluit 383).
    const naam = verstaan != null && /whisper/i.test(verstaan) ? await (d.options.whisperModel?.() ?? Promise.resolve(undefined)).catch(() => undefined) : undefined;
    const model = typeof naam === 'string' ? { naam, klein: KLEIN_MODEL.test(naam), pad: appPagina('core_whisper', 'config') } : null;
    if (post == null) {
      sendJson(res, 200, { kan: false, verstaan, model });
      return true;
    }
    const s = post.stand;
    const vandaag = startOfLocalDay(Date.now(), (d.options.configNow?.() ?? d.options.config)?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
    const boek = s.boek.filter((m) => m.ms >= vandaag);
    sendJson(res, 200, {
      kan: true,
      zelf: s.zelf,
      traag: s.traag,
      rekentijdPct: s.rekentijd == null ? null : Math.round(s.rekentijd * 100),
      verstaan,
      model,
      vandaag: { wakker: boek.length, zonderVraag: boek.filter((m) => m.vraag === false).length },
      laatste: boek.slice(-10).reverse().map((m) => ({ ms: m.ms, kans: m.kans == null ? null : Math.round(m.kans * 100) / 100, gevoeligheid: m.gevoeligheid, vraag: m.vraag })),
    });
    return true;
  }

  if (path === '/api/vraag') {
    const config = d.config();
    if (config == null) {
      sendJson(res, 503, { wachten: 'nog geen installatie ingesteld' });
      return true;
    }
    // Het taalmodel (besluit 148), als de bewoner er een koos; anders null.
    const model = d.options.praten?.model() ?? null;
    // Voor eigen woorden alleen als het model snel genoeg is; het brein vraagt het altijd.
    const woorden = model && d.options.praten?.eigenWoorden?.() !== false ? model : null;
    // De assistent van Home Assistant (147) bedient niets: die schakelt zelf.
    const viaSleutel = d.metSleutel(req, url, path);
    // Een vraag in eigen woorden (besluit 115): de woordzoeker maakt er een
    // vaste vraag van, of antwoordt zelf over de app.
    let parsed: { question: Question; lang: Lang };
    let vrijeTekst: string | null = null;
    // Het gesprek van dit scherm (besluit 213), om te onthouden wat er gezegd en gedaan is.
    let gesprekId: string | null = null;
    if ((url.searchParams.get('v') ?? '').toLowerCase() === 'vrij') {
      const taal = (url.searchParams.get('taal') ?? 'nl').toLowerCase();
      const lang: Lang = (LANGS as readonly string[]).includes(taal) ? (taal as Lang) : 'nl';
      let tekst = (url.searchParams.get('tekst') ?? '').trim();
      if (tekst === '' || tekst.length > MAX_TEKST) {
        sendJson(res, 400, { fout: `tekst moet 1 tot ${MAX_TEKST} tekens zijn` });
        return true;
      }
      // Het antwoord op een vraag terug (besluit 209): "de grote", "ja", of een tik op een keuze.
      // De pagina stuurt de keuzes mee; de gekozen zin gaat daarna gewoon door de woordzoeker.
      const gekozen = kiesUit(tekst, optiesUit(url.searchParams.get('opties')));
      if (gekozen) tekst = gekozen.tekst;
      // Wat bijna goed verstaan is, recht zetten naar de namen uit het huis (besluit 211).
      else tekst = verbeter(tekst, huisNamen(d, config)) || tekst;
      vrijeTekst = tekst;
      // Alleen geluid, of het gesprek is klaar: geen vraag.
      if (isRuis(tekst)) {
        sendJson(res, 200, { vraag: 'ruis', taal: lang, kamer: null, antwoord: '', feiten: [], gesproken: '' });
        return true;
      }
      // Een gesproken zin die niet af is (besluit 208): de pagina luistert door.
      if (url.searchParams.get('half') === '1' && isHalf(tekst)) {
        sendJson(res, 200, { vraag: 'half', taal: lang, kamer: null, antwoord: '', feiten: [], gesproken: '' });
        return true;
      }
      const klaar = afsluiter(tekst, lang);
      if (klaar != null) {
        sendJson(res, 200, { vraag: 'klaar', taal: lang, kamer: null, antwoord: klaar, feiten: [], gesproken: uitspraak(klaar, lang) });
        return true;
      }
      const id = (gesprekId = gesprekVan(req, url));
      // Stuurt het antwoord, en onthoudt het voor de volgende zin (besluit 213).
      const stuur = (r: { readonly body: Record<string, unknown>; readonly terug: readonly Stap[] | null; readonly over?: Over | null }) => {
        sendJson(res, 200, r.body);
        d.gesprekken.voeg(id, { vraag: tekst, antwoord: String(r.body['antwoord'] ?? ''), terug: r.terug, over: r.over ?? null });
        return true;
      };
      // Bedienen met een zin (besluit 148): eerst de woordzoeker, en wat die
      // niet begrijpt het taalmodel. De pagina stuurt de opdracht naar de deur.
      const lijst = viaSleutel || d.options.praten?.bedienen() === false ? null : d.bedienbaar();
      // "Doe maar terug" (besluit 213): hoe het was vóór de laatste opdracht, zonder model.
      if (lijst && isTerug(tekst)) {
        const terug = d.gesprekken.neemTerug(id);
        const antwoord = terug ? perTaal('handZin')[lang].teruggezet : perTaal('handZin')[lang].nietsTerug;
        const body = { vraag: 'bedien', taal: lang, kamer: null, antwoord, feiten: [], gesproken: uitspraak(antwoord, lang), ...(terug ? { opdracht: terug[0], meer: terug.slice(1), gedaan: [], beweegt: null, vervolg: [] } : {}) };
        return stuur({ body, terug: null });
      }
      // Een ruimte buiten verwarmen (besluit 432): "ik wil om acht uur in het tuinhuis zitten". Vóór Te doen en later: die lezen de tijd anders.
      const buitenZin = async (welke: boolean) => {
        if (!lijst || !d.options.buiten || !d.options.hand?.aan() || url.searchParams.get('voorstel') === '1') return null;
        const r = await buitenAntwoord(d.options.buiten, tekst, Date.now(), config.timezone, lang, (naam) => [...lijst.kamers, ...lijst.zones, ...lijst.lampen].some((x) => kaal(x.naam) === kaal(naam)), welke).catch(() => null);
        return r && { body: { vraag: 'bedien', taal: lang, kamer: null, feiten: [], beweegt: null, vervolg: [], ...r.body, gesproken: uitspraak(r.body.antwoord, lang) }, terug: r.terug, over: r.over ?? null };
      };
      // Iets dat al gepland staat aanpassen (besluit 445): "het moet tot 00:00", "verander de tijd naar 17:00". Vóór alles wat een tijd of temperatuur leest als iets nieuws.
      if (lijst && url.searchParams.get('voorstel') !== '1') {
        const r = await aanpasAntwoord(d, tekst, d.gesprekken.over(id), await d.bezoeker(req), Date.now(), config.timezone, lang).catch(() => null);
        if (r) return stuur({ body: { vraag: 'bedien', taal: lang, kamer: null, feiten: [], beweegt: null, vervolg: [], ...r.body, gesproken: uitspraak(r.body.antwoord, lang) }, terug: r.terug, over: r.over ?? null });
      }
      const boek = await leesHandleiding(d.options.webDir, lang);
      // Bij zijn leest: een vraag over iets heel anders krijgt geen antwoord over het huis, omdat er toevallig één woord past.
      const waarOver = async () => (boek ? leest(tekst, (w) => boek.kent(w), [...huisNamen(d, config), ...(d.options.house?.() ?? { etages: [] }).etages.flatMap((e) => e.ruimtes.map((r) => r.naam)), ...meterNamen(d), ...(config.deferrables ?? []).map((a) => a.name)]) : 'thuis');
      const zeg = (r: { readonly antwoord: string; readonly feiten: readonly Fact[]; readonly kamer?: string | null; readonly link?: { readonly href: string; readonly label: string } | null }, vraag: string, over: Over | null = null) =>
        stuur({ body: { vraag, taal: lang, kamer: r.kamer ?? null, antwoord: r.antwoord, feiten: r.feiten, ...(r.link ? { link: r.link } : {}), gesproken: uitspraak(r.antwoord, lang) }, terug: null, over });
      // Een gewone vraag over het huis (besluit 445): wat brandt er, hoe staat het met het tuinhuis, wanneer gaat de zon onder.
      const huisVraag = url.searchParams.get('voorstel') === '1' ? null : leesHuisVraag(tekst, { config, huis: d.options.house?.(lang) ?? null, buiten: d.options.buiten?.ruimtes() ?? [] }, Date.now(), config.timezone);
      const overHuis = async (v: HuisVraag) => ((await waarOver()) === 'thuis' ? await huisVraagAntwoord(d, config, v, lang) : null);
      if (url.searchParams.get('voorstel') !== '1') {
        // Over toen gaat voor: "ging de verwarming in het tuinhuis vannacht aan" is niet de verwarming binnen.
        const vroeger = huisVraag && ['toen', 'nietBewaard', 'waaromVerbruik'].includes(huisVraag.soort) ? await overHuis(huisVraag) : null;
        if (vroeger) return zeg(vroeger, 'terugkijken');
        // Terugkijken met een reden, en wat één apparaat verbruikte (besluit 445): alleen lezen, dus ook via Assist.
        const nu = Date.now();
        const blik = logDir == null ? null : leesTerugblik(tekst, config, nu, config.timezone);
        if (blik) {
          const dagen = (await Promise.all(dagenVoor(blik, nu, config.timezone).map((n) => d.dagTerug(n).catch(() => null)))).filter((r) => r != null);
          return zeg(terugAntwoord(blik, dagen, config, d.meekijken, nu, lang), 'terugkijken');
        }
        const apparaat = leesApparaatVraag(tekst, meterNamen(d));
        if (apparaat) return zeg(apparaatAntwoord(apparaat, await periodeCijfers(d, config, apparaat.periode, lang).catch(() => null), config.timezone, lang), 'verbruik');
        // Over SunArc zelf en zijn instellingen (besluit 445): lezen, nooit veranderen.
        const zelf = leesZelfVraag(tekst, config);
        if (zelf && (await waarOver()) === 'thuis') return zeg(zelfAntwoord(zelf, await zelfWeet(d, config, lang), config, lang), 'zelf');
        // "Hoe haal ik een taak weg": de zin die het doet.
        if (lijst && isHoeWeg(tekst)) return zeg({ antwoord: perTaal('aanpassen')[lang].wegHoe, feiten: [] }, 'hulp');
        // "Wat kun je allemaal": dat staat in de handleiding, en hoort daar bij te blijven.
        const kunnen = isWatKunJe(tekst) ? boek?.stukken.find((s) => s.id === 'vragen') : null;
        if (kunnen) return stuur({ body: { vraag: 'hulp', taal: lang, kamer: null, antwoord: kunnen.tekst, feiten: [], bron: kunnen.kop, link: { href: kunnen.href, label: kunnen.label }, voorbeelden: voorbeelden(config, lang), gesproken: uitspraak(kunnen.tekst, lang) }, terug: null });
      }
      const buiten = await buitenZin(false);
      if (buiten) return stuur(buiten);
      // Na de zinnen die het tuinhuis verwarmen: "kan het om acht uur warm zijn" is een wens, "is het al warm" een vraag.
      const nuInHuis = huisVraag && !['toen', 'nietBewaard', 'waaromVerbruik'].includes(huisVraag.soort) ? await overHuis(huisVraag) : null;
      // Staat er iets klaar in die ruimte, dan zegt het antwoord dat, en gaat "haal die taak weg" daarover.
      if (nuInHuis) return zeg(nuInHuis, 'huis', huisVraag?.soort === 'buitenNu' && lijst ? await overGenoemd(d, huisVraag.ruimte, await d.bezoeker(req), Date.now()) : null);
      if (huisVraag?.soort === 'gepland' && d.options.tedoen && !viaSleutel) {
        const g = await planZin(d, d.options.tedoen.herinneringen, perTaal('huisvraag')[lang].watGepland, d.bedienbaar(), await d.bezoeker(req), config.timezone, lang, null, d.options.tedoen.naamVan, Date.now(), null).catch(() => null);
        if (g) return stuur({ body: g, terug: null, over: await overGenoemd(d, null, await d.bezoeker(req), Date.now()) });
      }
      // De graden en de tijd zijn verstaan, maar de ruimte niet: vragen welke, in plaats van een antwoord op iets anders.
      if (lijst && url.searchParams.get('voorstel') !== '1') {
        const r = ruimteVraag(tekst, warmeRuimtes(d, config), huisNamen(d, config), Date.now(), config.timezone, lang);
        if (r) return stuur({ body: { vraag: 'bedien', taal: lang, kamer: null, antwoord: r.antwoord, feiten: [], keuze: r.keuze, gesproken: uitspraak(r.antwoord, lang) }, terug: null });
      }
      // Te doen (besluit 216): een herinnering, iets op een lijst, gedaan of later, of een vraag over afval en agenda.
      const tedoen = d.options.tedoen;
      // Wat de woordzoeker bij een tijd niet leest, vraagt hij het taalmodel: alleen wát, nooit wanneer (besluit 224).
      const denkLater =
        model == null || lijst == null
          ? null
          : async (rest: string) => {
              const zones = config.zones.map((z) => ({ id: z.id, naam: z.name }));
              const plan = await denk(model, rest, lijst, zones, await situatieVoor(d, config, lang), d.gesprekken.van(id), klimaatKamers(d, config), lang);
              if (plan.soort !== 'doen') return null;
              const ops = plan.stappen.map((s) => (s.soort === 'opdracht' && s.herkend.ok ? s.herkend.opdracht : null));
              if (!ops.length || ops.some((o) => o == null)) return null;
              for (const o of ops as Opdracht[]) {
                const vaag = schermVaag(tekst, o, lijst, lang);
                if (vaag && !vaag.ok) return { vraag: vaag };
              }
              return { stappen: samen((ops as Opdracht[]).map(deelVan)).stappen };
            };
      // Zeg het, in Nieuw bij Vast en gepland (besluit 240): alleen een voorstel, er wordt niets bewaard of gedaan.
      if (url.searchParams.get('voorstel') === '1') {
        const g = tedoen && lijst && !viaSleutel ? await planZin(d, tedoen.herinneringen, tekst, lijst, await d.bezoeker(req), config.timezone, lang, url.searchParams.get('scherm'), tedoen.naamVan, Date.now(), denkLater, true).catch(() => null) : null;
        const geen = TAAL_ZIN[lang].zegWatEnWanneer;
        return stuur({ body: g ?? { vraag: 'tedoen', taal: lang, kamer: null, antwoord: geen, feiten: [], gesproken: uitspraak(geen, lang), voorstel: null }, terug: null });
      }
      if (tedoen && !viaSleutel) {
        const a = await teDoenZin(d, tedoen, tekst, await d.bezoeker(req), config.timezone, lang).catch(() => null);
        const h = a?.opdracht?.body['actie'] === 'herinner' ? a.opdracht.body : null;
        if (a) return stuur({ body: alsAntwoord(a, lang), terug: null, over: h ? { soort: 'herinnering', tekst: String(h['tekst']), ms: Number(h['ms']) } : null });
      }
      // Via Assist van Home Assistant zet SunArc niets op een lijst (de integratie leest alleen): zeg dat eerlijk, in plaats van "dat begrijp ik niet" (ronde 5).
      if (tedoen && viaSleutel && leesLijstZin(tekst)) {
        const antwoord = TAAL_ZIN[lang].ietsOpLijstZetten;
        return stuur({ body: { vraag: 'tedoen', taal: lang, kamer: null, antwoord, feiten: [], gesproken: uitspraak(antwoord, lang) }, terug: null });
      }
      // Later uitvoeren (besluit 218): "zet over vijf minuten de lamp aan", "na zonsondergang de screens dicht".
      if (tedoen && lijst && !viaSleutel) {
        const g = await planZin(d, tedoen.herinneringen, tekst, lijst, await d.bezoeker(req), config.timezone, lang, url.searchParams.get('scherm'), tedoen.naamVan, Date.now(), denkLater).catch(() => null);
        // Net gepland: "doe maar terug" haalt hem weer weg, en de volgende zin kan hem aanpassen (besluit 445).
        const taak = (g?.['gepland'] as { id: string } | undefined)?.id ?? null;
        if (g) return stuur({ body: g, terug: taak ? [{ pad: 'api/te-doen', body: { actie: 'annuleer', id: taak } }] : null, over: taak ? { soort: 'taak', id: taak } : isGeplandVraag(tekst) ? await overGenoemd(d, null, await d.bezoeker(req), Date.now()) : null });
      }
      // Meer in één zin (besluit 213): "screens dicht en de lamp aan", elk deel apart.
      // Laden met de hand met een zin (besluit 280): alleen met de deuren open (add-on of HEMS_DEUREN, besluit 309), en alleen wat bij Energie toegelaten is.
      if (lijst && d.options.laden && isLadenZin(tekst)) {
        const autos = ladenAutos(await d.options.laden.standen().catch(() => []), d.options.house?.()?.opslag?.autos ?? []);
        const l = herkenLaden(tekst, autos, lang, Date.now(), config.timezone);
        if (l?.ok) return stuur(await bedienAntwoord(l.deel, tekst, lang, woorden, lijst));
        if (l) return stuur({ body: { vraag: 'bedien', taal: lang, kamer: null, antwoord: l.antwoord, feiten: [], gesproken: uitspraak(l.antwoord, lang), ...(l.keuze ? { keuze: l.keuze } : {}) }, terug: null });
      }
      const delen = lijst ? herkenDelen(tekst, lijst, lang, url.searchParams.get('scherm')) : null;
      if (delen && lijst) return stuur(await bedienAntwoord(samen(delen.map(deelVan)), tekst, lang, woorden, lijst));
      const herkend = lijst ? herkenOpdracht(tekst, lijst, lang, url.searchParams.get('scherm')) : null;
      if (herkend && lijst) return stuur(await opdrachtAntwoord(d, herkend, tekst, lang, woorden, lijst));
      // "Zet het tuinhuis aan", en geen lamp heet zo: het licht of de verwarming?
      const welke = await buitenZin(true);
      if (welke) return stuur(welke);
      let b = begrijp(tekst, config, lang);
      // "Verwijder de verwarming van de badkamer": weghalen zet nooit iets aan (besluit 445).
      if (b.soort === 'huis' && leesWeghalen(tekst)?.soort === 'weg') b = nietBegrepen(config, lang);
      const over = await waarOver();
      // Een kamer die hij niet kent, noemt het antwoord zelf al ("Een kamer rome ken ik niet").
      if (over === 'elders' || (over === 'half' && b.soort !== 'onbekend' && !(b.soort === 'huis' && b.vraag.kind === 'warm'))) {
        if (over === 'elders' || model == null) {
          const weer = b.soort === 'huis' && (b.vraag.kind === 'weer' || b.vraag.kind === 'morgen') && ANDER_WEER.test(tekst);
          const antwoord = weer ? TAAL_ZIN[lang].weerElders : TAAL_ZIN[lang].nietMijnLeest;
          return stuur({ body: { vraag: 'anders', taal: lang, kamer: null, antwoord, feiten: [], voorbeelden: voorbeelden(config, lang), gesproken: uitspraak(antwoord, lang) }, terug: null });
        }
        b = nietBegrepen(config, lang);
      }
      // De handleiding (besluit 445): een vraag hoe iets werkt of waar het staat, gaat voor op een vast antwoord over de app.
      // "Wat is het doel van de woonkamer": een kamer van dit huis, dus geen uitleg.
      const overKamer = b.soort === 'huis' && /^(?:wat is|what is|whats)\b/.test(gewoon(tekst)) && kamerIn(config, gewoon(tekst)) != null;
      const uitleg = boek && !overKamer ? uitlegVraag(tekst) : null;
      const stukken = boek && uitleg ? boek.zoek(tekst) : [];
      // Wijst het vaste antwoord over de app naar dezelfde plek, dan zegt zijn knop het preciezer: "Naar Contract en prijzen".
      const knop = b.soort === 'app' ? b.link : null;
      const uitBoek = (s: HandleidingStuk, tekstNaar: string) =>
        stuur({ body: { vraag: 'hulp', taal: lang, kamer: null, antwoord: tekstNaar, feiten: [], bron: s.kop, link: { href: s.href, label: knop?.href === s.href ? knop.label : s.label }, gesproken: uitspraak(tekstNaar, lang) }, terug: null });
      const metVorm = (s: HandleidingStuk) => (overKlimaat(s) ? `${s.tekst} ${perTaal('handleidingZin')[lang].klimaat(...regeltWaar(d, config, lang))}` : s.tekst);
      // Of SunArc al zelf regelt, hangt af van dit huis: dat zegt het vaste antwoord, niet de handleiding.
      const regelt = b.soort === 'app' && b.onderwerp === 'schakelen';
      // Wat er nog mist, zegt de standpagina van dit huis.
      const mist = b.soort === 'app' && b.onderwerp === 'mist';
      if (!mist && isRaak(stukken[0]) && (b.soort === 'onbekend' || uitleg === 'zeker' || (b.soort === 'app' && (!regelt || (stukken[0].stuk.plek !== 'klimaat' && stukken[0].score >= 5))))) return uitBoek(stukken[0].stuk, metVorm(stukken[0].stuk));
      if (b.soort === 'onbekend' && model != null) {
        // Het brein (besluit 213): een plan van meer stappen, een vaste vraag, of een antwoord uit de feiten.
        const zones = config.zones.map((z) => ({ id: z.id, naam: z.name }));
        const huisNu = await situatieVoor(d, config, lang);
        // De stukken die het dichtst bij de vraag komen, zodat het model niet hoeft te raden hoe iets werkt.
        const situatie: Situatie = {
          regels: [...huisNu.regels, ...stukken.map(({ stuk }) => perTaal('handleidingZin')[lang].voorModel(stuk.kop, metVorm(stuk)))],
          feiten: [...huisNu.feiten, ...stukken.flatMap(({ stuk }) => (stuk.tekst.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => ({ bron: `handleiding.${stuk.id}`, tekst: n })))],
        };
        const leeg = lijst ?? bedienbaar(null, { licht: false, scenes: false, schermen: false });
        const plan = await denk(model, tekst, leeg, zones, situatie, d.gesprekken.van(id), klimaatKamers(d, config), lang);
        // Een vraag zet geen verwarming of airco aan, ook niet als het model dat voorstelt: dan is het niet begrepen.
        const klimaatOpVraag = plan.soort === 'doen' && (isVraagzin(tekst) || leesWeghalen(tekst) != null) && plan.stappen.some((s) => s.soort !== 'opdracht');
        if (plan.soort === 'doen' && !klimaatOpVraag) {
          // Eén opdracht met een vraag terug (de sfeerverlichting?) gaat zoals bij de woordzoeker.
          const enig = plan.stappen.length === 1 ? plan.stappen[0]! : null;
          if (enig?.soort === 'opdracht' && !enig.herkend.ok) return stuur(await opdrachtAntwoord(d, enig.herkend, tekst, lang, woorden, leeg));
          // Koos het model één screen dat je niet noemde, dan vragen welke (besluit 224).
          for (const s of plan.stappen) {
            const vaag = s.soort === 'opdracht' && s.herkend.ok ? schermVaag(tekst, s.herkend.opdracht, leeg, lang) : null;
            if (vaag) return stuur(await opdrachtAntwoord(d, vaag, tekst, lang, woorden, leeg));
          }
          const stukken: Deel[] = [];
          const nee: string[] = [];
          const brug = klimaatBrugVoor(d, config, tekst);
          for (const s of plan.stappen) {
            if (s.soort === 'opdracht') {
              if (s.herkend.ok) stukken.push(deelVan(s.herkend.opdracht));
              else nee.push(s.herkend.antwoord);
              continue;
            }
            const r = brug?.(s.wens, s.kamer, s.temperatuurC, lang) ?? null;
            if (r?.ok) stukken.push({ antwoord: r.antwoord, feiten: r.feiten, stappen: [r.opdracht], gedaan: r.gedaan, ruimte: null });
            else nee.push(r?.antwoord ?? (TAAL_ZIN[lang].klimaatBedienIkNiet));
          }
          if (stukken.length) return stuur(await bedienAntwoord(samen(stukken), tekst, lang, woorden, leeg, nee.length ? null : plan.zin, nee));
          const antwoord = nee[0]!;
          return stuur({ body: { vraag: 'bedien', taal: lang, kamer: null, antwoord, feiten: [], gesproken: uitspraak(antwoord, lang) }, terug: null });
        }
        if (plan.soort === 'antwoord') {
          const feiten = situatie.feiten.filter((f) => plan.zin.includes(f.tekst));
          return stuur({ body: { vraag: 'brein', taal: lang, kamer: null, antwoord: plan.zin, eigen: true, feiten, gesproken: uitspraak(plan.zin, lang) }, terug: null });
        }
        if (plan.soort === 'vraag') b = { soort: 'huis', vraag: plan.vraag };
      }
      if (b.soort === 'app') {
        const antwoord = b.onderwerp === 'schakelen' && !kijktOveralMee(d.meekijken) ? perTaal('handleidingZin')[lang].regeltZelf : b.antwoord;
        return stuur({ body: { vraag: 'app', taal: lang, kamer: null, antwoord, feiten: [], link: b.link, gesproken: uitspraak(antwoord, lang) }, terug: null });
      }
      // Niet zeker, wel iets dat erop lijkt: beter dan "dat begrijp ik niet".
      if (b.soort === 'onbekend' && isMisschien(stukken[0])) {
        const s = stukken[0].stuk;
        return uitBoek(s, perTaal('handleidingZin')[lang].misschien(s.kop, s.tekst));
      }
      if (b.soort === 'onbekend') {
        // Hardop staan de voorbeelden er zelf in (besluit 166); op het scherm zijn het knoppen.
        sendJson(res, 200, { vraag: 'onbekend', taal: lang, kamer: null, antwoord: b.antwoord, feiten: [], voorbeelden: b.voorbeelden, gesproken: uitspraak(b.gesproken, lang) });
        return true;
      }
      parsed = { question: b.vraag, lang };
    } else {
      const p = parseQuestion(url.searchParams);
      if (!p.ok) {
        sendJson(res, 400, { fout: p.reden });
        return true;
      }
      parsed = p;
    }
    let today = null;
    if ((parsed.question.kind === 'zon' || parsed.question.kind === 'vandaag' || (parsed.question.kind === 'verbruik' && !parsed.question.over) || parsed.question.kind === 'terug') && logDir != null) {
      try {
        // Met de geschiedenis van Home Assistant waar het logboek nog niets heeft, zoals Vandaag.
        today = await d.vandaag();
      } catch {
        // Zonder dagoverzicht zegt het antwoord dat het het niet weet.
      }
    }
    // Op welke gevel de zon staat, als de ligging bekend is (besluit 93).
    const location = d.options.location?.() ?? null;
    let zoninval = null;
    if (parsed.question.kind === 'zon' && config.geometry != null && location != null) {
      const now = Date.now();
      const r = sunReport(config.geometry, location, now, startOfLocalDay(now, config.timezone));
      zoninval = { boven: r.zon.boven, gevels: r.gevels.filter((g) => g.inDeZon).map((g) => g.naam) };
    }
    // De weersverwachting bij de zon, straks en morgen (besluit 141, 142); uit dezelfde bron als Vandaag.
    const kind = parsed.question.kind;
    const weer = kind === 'zon' || kind === 'straks' || kind === 'weer' || kind === 'morgen' ? await weerVoor(d, config, parsed.lang) : null;
    // Wat de apparaten met een meter deze maand kostten (besluit 142), uit Opbrengst; en het hele huis, ook voor wat er terugging.
    const kosten = kind === 'kosten' || kind === 'terug' ? await kostenDezeMaand(d, config, parsed.lang).catch(() => null) : null;
    const prijsNu = kind === 'kosten' ? prijsVanNu(d, config) : null;
    // Het sluipverbruik (besluit 192): wat de dienst al weet, zonder te wachten.
    const sluip = kind === 'sluip' ? await (d.options.sluipverbruik?.rapport() ?? Promise.resolve(null)).catch(() => null) : null;
    // Wat het huis nu gebruikt, met dezelfde som als de tekening op Thuis.
    const accuW = d.options.accu?.nuW() ?? null;
    const besluit = kind === 'verbruik' ? d.options.latest() : null;
    const metMeter = config.power?.gridPower != null;
    const verbruik = kind === 'verbruik' ? { nuKw: besluit ? residentFlows(besluit, metMeter, accuW).verbruikKw : null, accu: accuW != null, meter: metMeter } : null;
    // Vorige maand, gisteren of november: het rapport van Energie over die periode.
    const over = parsed.question.kind === 'verbruik' ? parsed.question.over : undefined;
    const periode = over ? await periodeCijfers(d, config, over.periode, parsed.lang).catch(() => null) : null;
    // Hoe warm het in één kamer is (besluit 341): de kamers uit de indeling, ook die SunArc niet regelt.
    const huis = kind === 'lucht' || (kind === 'warm' && parsed.question.kamer) ? (d.options.house?.(parsed.lang) ?? null) : null;
    const kamers = huis ? huis.etages.flatMap((e) => e.ruimtes).map((r) => ({ naam: r.naam, temperatuurC: r.temperatuurC, geregeld: r.zoneId != null, ...(r.co2Ppm != null ? { co2Ppm: r.co2Ppm } : {}) })) : null;
    const antwoord = ask(parsed.question, {
      kamers,
      weer,
      kosten,
      prijsNu,
      sluip,
      verbruik,
      periode,
      // De klimaatbrug (besluit 210): als hij aan staat, wordt een wens om te verwarmen een opdracht.
      brug: klimaatBrugVoor(d, config, vrijeTekst),
      zoninval,
      config,
      snapshot: d.options.latest(),
      today,
      nowMs: Date.now(),
      shadow: d.meekijken,
      lang: parsed.lang,
    });
    // In eigen woorden (besluit 148), met het vaste antwoord als vangnet.
    const eigen = woorden && !antwoord.letterlijk ? await inEigenWoorden(woorden, vrijeTekst, antwoord, parsed.lang) : { antwoord: antwoord.antwoord, eigen: false };
    // Onthouden voor de volgende zin (besluit 213), en een opdracht van de klimaatbrug kan terug.
    if (gesprekId != null && vrijeTekst != null) {
      d.gesprekken.voeg(gesprekId, { vraag: vrijeTekst, antwoord: eigen.antwoord, terug: antwoord.opdracht ? terugVan([antwoord.opdracht], d.bedienbaar()) : null });
    }
    // Hoe het klinkt (besluit 142), voor de stem van het apparaat zelf.
    sendJson(res, 200, { ...antwoord, antwoord: eigen.antwoord, eigen: eigen.eigen, gesproken: uitspraak(eigen.antwoord, parsed.lang) });
    return true;
  }

  /*
   * Praten met je huis (besluit 148): één vraag aan een AI-taak, voor "Nog
   * een keer proberen" bij Functies. Alleen een AI-taak die Home Assistant
   * kent; er verandert niets.
   */
  // Hoeveel vragen er per dag naar het model gingen en hoe snel (besluit 213).
  if (path === '/api/praten/teller') {
    const dagen = (await d.options.praten?.teller?.().catch(() => null)) ?? [];
    const getallen = (x: { vragen: number; fouten: number; totaalMs: number; langsteMs: number }) => ({ vragen: x.vragen, fouten: x.fouten, gemiddeldMs: x.vragen > x.fouten ? Math.round(x.totaalMs / (x.vragen - x.fouten)) : null, langsteMs: x.langsteMs || null });
    sendJson(res, 200, {
      // Per AI-taak erbij (0.290.8): de pagina toont het gekozen model, en bij een ander model zijn fout op de kaart.
      dagen: dagen.slice(0, 7).map((x) => ({
        dag: x.dag,
        ...getallen(x),
        ...(x.modellen ? { modellen: Object.fromEntries(Object.entries(x.modellen).map(([id, m]) => [id, { ...getallen(m), reden: m.reden ?? null }])) } : {}),
      })),
      wachtMs: WACHT_MS,
      // Eigen woorden staan even uit omdat het model te traag is.
      eigenWoorden: d.options.praten?.eigenWoorden?.() ?? true,
      // De dag in het huis, zodat de pagina vandaag vindt.
      vandaag: dagIn(Date.now(), d.config()?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone),
    });
    return true;
  }

  if (path === '/api/praten/proef') {
    const praten = d.options.praten;
    const config = d.config();
    const id = url.searchParams.get('model') ?? '';
    const kent = d.options.functies?.gevonden()?.taalmodellen?.some((m) => m.id === id) ?? false;
    if (praten == null || config == null || !kent) {
      sendJson(res, 404, { fout: 'die AI-taak kent Home Assistant niet' });
      return true;
    }
    const vast = ask({ kind: 'nu' }, { config, snapshot: d.options.latest(), today: null, nowMs: Date.now(), shadow: d.meekijken, lang: 'nl' });
    // Tijdens een pauze (gebruik op, te druk): zeggen tot wanneer, zonder het model te vragen.
    const pauze = praten.pauze?.(id) ?? null;
    if (pauze) {
      const om = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: config.timezone }).format(pauze.tot);
      sendJson(res, 200, { vast: vast.antwoord, eigen: null, reden: `${pauze.reden} Rond ${om} probeert de assistent het weer; tot dan hoor je het vaste antwoord.`, ms: null });
      return true;
    }
    // Lang genoeg wachten om te zien hoe traag het model is; de assistent zelf wacht korter.
    const eigen = await inEigenWoorden(praten.proef(id), 'Wat doe je nu?', vast, 'nl', PROEF_MS);
    const seconden = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');
    const traag = eigen.ms != null && eigen.ms > WACHT_MS;
    const reden = traag
      ? `Het model deed er ${seconden(eigen.ms!)} seconden over. De assistent wacht hooguit ${WACHT_MS / 1000} seconden; daarna hoor je het vaste antwoord. Kies een sneller model, zoals een met flash-lite in de naam.`
      : eigen.reden;
    sendJson(res, 200, { vast: vast.antwoord, eigen: eigen.eigen ? eigen.antwoord : null, reden, ms: eigen.ms, snel: eigen.eigen && !traag });
    return true;
  }

  return false;
}

/** Waar je met een zin verwarmt: eerst de ruimtes buiten die klaar kunnen staan, dan de kamers die de regeling verwarmt. */
function warmeRuimtes(d: Diensten, config: SiteConfig): VraagRuimte[] {
  const buiten = d.options.hand?.aan() ? (d.options.buiten?.ruimtes() ?? []).filter((r) => r.klimaat.length > 0).map((r) => ({ naam: r.naam, opTijd: true })) : [];
  const binnen = config.zones.filter((z) => actuatorsOf(config, z).some((a) => a.capabilities.canHeat)).map((z) => ({ naam: z.name, opTijd: false }));
  return [...buiten, ...binnen];
}

/** Voor een zin uit de handleiding: welke kamers SunArc zelf regelt (null: geen), en of dat ze allemaal zijn. */
function regeltWaar(d: Diensten, config: SiteConfig, lang: Lang): [zelf: string | null, overal: boolean] {
  const mee = new Set(meekijkKamers(d.meekijken, config.zones));
  const zelf = config.zones.filter((z) => !mee.has(z)).map((z) => zoneName(z, lang));
  return [zelf.length || !kijktOveralMee(d.meekijken) ? joinList(zelf, lang) : null, mee.size === 0];
}

/** De namen uit het huis, om bijna goed verstane woorden recht te zetten (besluit 211). */
function huisNamen(d: Diensten, config: SiteConfig): string[] {
  const b = d.bedienbaar();
  return [...config.zones.map((z) => z.name), ...(d.options.buiten?.ruimtes() ?? []).map((r) => r.naam), ...b.kamers.map((k) => k.naam), ...b.zones.map((z) => z.naam), ...b.lampen.map((l) => l.naam), ...b.schermen.map((s) => s.naam), ...b.scenes.map((s) => s.naam)];
}

/**
 * De klimaatbrug voor de assistent, of null als hij uit staat of het oude
 * systeem er niet is. Gaat een kamer niet via de brug (zoals de zolder), dan
 * met de hand (besluit 235).
 */
function klimaatBrugVoor(d: Diensten, config: SiteConfig, tekst: string | null): BrugVraag | null {
  // Een kamer die SunArc zelf regelt (besluit 451), gaat voor: direct naar het apparaat, niet via de oude knoppen.
  const regelaar = d.options.regelen?.regelaar;
  const anders = klimaatBrugOud(d, config, tekst);
  if (!regelaar || regelaar.geregeld.size === 0) return anders;
  const zelf = regeltVraag(regelaar, config, tekst);
  return (wens, zone, temp, lang) => (regelaar.aan(zone) ? zelf(wens, zone, temp, lang) : (anders?.(wens, zone, temp, lang) ?? null));
}

function klimaatBrugOud(d: Diensten, config: SiteConfig, tekst: string | null): BrugVraag | null {
  const k = d.options.klimaat;
  const brug = k != null && k.aan() && k.brug.beschikbaar ? brugVraag(k.brug, config, tekst) : null;
  const h = d.options.hand;
  const hand = h != null && h.aan() ? handVraag(h.hand, config, tekst) : null;
  if (!brug) return hand;
  return hand ? (wens, zone, temp, lang) => brug(wens, zone, temp, lang) ?? hand(wens, zone, temp, lang) : brug;
}

/** Echt een vraag naar het weer, en niet alleen een dag: "hoe oud word ik morgen". */
const ANDER_WEER = /\b(?:weer|regen\w*|bui(?:en)?|zonnig|weather|rain\w*|forecast|sunny)\b/i;

/** De keuzes die de pagina meestuurt: hooguit vier, elk een label en een zin, en anders geen. */
export function optiesUit(ruw: string | null): Optie[] {
  if (ruw == null || ruw.length > 1200) return [];
  try {
    const lijst: unknown = JSON.parse(ruw);
    if (!Array.isArray(lijst)) return [];
    return lijst
      .slice(0, 4)
      .filter((o): o is Optie => typeof o === 'object' && o != null && typeof (o as Optie).label === 'string' && typeof (o as Optie).tekst === 'string')
      .map((o) => ({ label: o.label.slice(0, 60), tekst: o.tekst.slice(0, MAX_TEKST) }));
  } catch {
    return [];
  }
}

/** Een antwoord met wat er terug kan (besluit 213): de body voor de pagina, en hoe het was. */
export interface MetTerug {
  readonly body: Record<string, unknown>;
  readonly terug: readonly Stap[] | null;
}

export async function opdrachtAntwoord(_d: Diensten, h: Herkend, tekst: string, lang: Lang, model: Vraag | null, lijst: Bedienbaar): Promise<MetTerug> {
  if (!h.ok) return { body: { vraag: 'bedien', taal: lang, kamer: null, antwoord: h.antwoord, feiten: [], gesproken: uitspraak(h.antwoord, lang), ...(h.keuze ? { keuze: h.keuze } : {}) }, terug: null };
  return bedienAntwoord(deelVan(h.opdracht), tekst, lang, model, lijst);
}

/**
 * Een of meer opdrachten als antwoord: de zin (die van het plan als elk getal
 * klopt, anders in eigen woorden als dat kan), de stappen voor de deuren, en
 * hoe het was, uit de stand vóór de opdracht.
 */
export async function bedienAntwoord(
  deel: Deel,
  tekst: string,
  lang: Lang,
  model: Vraag | null,
  lijst: Bedienbaar,
  zin: string | null = null,
  nee: readonly string[] = [],
): Promise<MetTerug> {
  const vast = { antwoord: [deel.antwoord, ...nee].join(' '), feiten: deel.feiten };
  const vanPlan = zin ? controleerZin(zin, vast) : null;
  const eigen = vanPlan ? { antwoord: vanPlan, eigen: true } : model ? await inEigenWoorden(model, tekst, vast, lang) : { antwoord: vast.antwoord, eigen: false };
  const [eerste, ...rest] = deel.stappen;
  return {
    body: {
      vraag: 'bedien',
      taal: lang,
      kamer: null,
      ruimte: deel.ruimte ?? null,
      antwoord: eigen.antwoord,
      eigen: eigen.eigen,
      feiten: deel.feiten,
      gesproken: uitspraak(eigen.antwoord, lang),
      opdracht: eerste,
      // Meer opdrachten erachteraan (besluit 211, 213), zoals allebei de screens.
      ...(rest.length ? { meer: rest } : {}),
      gedaan: deel.gedaan,
      beweegt: deel.beweegt ?? null,
      vervolg: deel.vervolg ?? [],
    },
    terug: terugVan(deel.stappen, lijst),
  };
}

/** Het gesprek van een scherm: het id dat de pagina meestuurt, of het adres. */
function gesprekVan(req: IncomingMessage, url: URL): string {
  const id = url.searchParams.get('gesprek') ?? '';
  return /^[\w-]{6,64}$/.test(id) ? id : `adres:${req.socket.remoteAddress ?? 'onbekend'}`;
}

/** De namen van de apparaten met een eigen meter bij Energie. */
function meterNamen(d: Diensten): string[] {
  return (d.options.energy?.store.current?.apparaten ?? []).map((a) => a.naam);
}

/** Wat de dienst over zichzelf weet, voor een vraag over de versie, de meldingen of een instelling (besluit 445). */
async function zelfWeet(d: Diensten, config: SiteConfig, lang: Lang): Promise<ZelfWeet> {
  const versie = d.options.version?.nummer ?? VERSIE;
  const n = nieuwInTaal(NIEUW, lang).find((x) => x.versie === versie);
  const u = (await d.options.bijwerken?.view(false, lang).catch(() => null)) ?? null;
  const c = d.options.connection?.view(lang);
  const antwoord = c?.antwoorden?.zekering ?? c?.configuratie.zekering ?? null;
  const fasen = config.grid?.phases ?? [];
  const p = d.options.energy?.store.current?.prijzen;
  return {
    versie,
    nieuw: [...(n?.nieuw ?? []), ...(n?.beter ?? []), ...(n?.opgelost ?? [])],
    update: u ? { beschikbaar: u.beschikbaar, nieuwste: u.nieuwste } : null,
    meldingen: d.options.meldingen?.lijst(Date.now(), lang).actief ?? null,
    zekering: antwoord != null && antwoord !== 'weetniet' ? antwoord : fasen.length ? { fasen: fasen.length, ampere: fasen[0]!.maxA } : null,
    prijzen: p ? { stroom: p.stroom ?? null, stroomDal: p.stroomDal ?? null, gas: p.gas ?? null, dynamisch: p.dynamisch != null } : null,
  };
}

/** Het antwoord op een gewone vraag over het huis; null als het huis er niets over weet (besluit 445). */
async function huisVraagAntwoord(d: Diensten, config: SiteConfig, v: HuisVraag, lang: Lang): Promise<HuisAntwoord | null> {
  const nu = Date.now();
  const tz = config.timezone;
  if (v.soort === 'stand' || v.soort === 'vocht') return standAntwoord(v, d.options.house?.(lang) ?? null, tz, lang);
  if (v.soort === 'gepland') return null;
  if (v.soort === 'nietBewaard') return { antwoord: perTaal('huisvraag')[lang].nietBewaard, feiten: [] };
  if (v.soort === 'buitenNu') {
    const s = await buitenStaat(d, v.ruimte, nu, tz, lang);
    return s && buitenNuAntwoord(s, tz, lang);
  }
  if (v.soort === 'toen') {
    if (d.options.logDir == null) return null;
    await d.options.buiten?.klaar();
    const dagen = (await Promise.all(dagenVoor(v.wanneer, nu, tz).map((n) => d.dagTerug(n).catch(() => null)))).filter((r) => r != null);
    return toenAntwoord(v, dagen, v.ruimte && v.buiten ? (d.options.buiten?.beurten(v.ruimte, v.wanneer.vanMs, v.wanneer.totMs) ?? []) : [], tz, lang);
  }
  if (v.soort === 'zon') {
    const plek = d.options.location?.() ?? null;
    const n = partsIn(nu, tz);
    const van = v.morgen ? zonedTime(n.y, n.m, n.d + 1, 0, 0, tz) : nu;
    const ms = plek && volgendeZon(v.zon, van, plek);
    return zonAntwoord(v.zon, ms, ms != null && dagIn(ms, tz) !== dagIn(nu, tz), tz, lang);
  }
  const eerder = 'terug' in v.periode && v.periode.terug > 0 ? { ...v.periode, terug: v.periode.terug + 1 } : null;
  const [c, e] = await Promise.all([periodeCijfers(d, config, v.periode, lang).catch(() => null), eerder ? periodeCijfers(d, config, eerder, lang).catch(() => null) : null]);
  return waaromVerbruikAntwoord(v.periode, c, e, tz, lang);
}

/** De kamers die de klimaatbrug kan verwarmen of koelen, of geen als hij uit staat. */
function klimaatKamers(d: Diensten, config: SiteConfig): { id: string; naam: string }[] {
  const k = d.options.klimaat;
  if (k == null || !k.aan() || !k.brug.beschikbaar) return [];
  return config.zones.filter((z) => brugZone(config, z.id, 'verwarmen') || brugZone(config, z.id, 'koelen')).map((z) => ({ id: z.id, naam: z.name }));
}

/** Het weer voor de assistent, uit dezelfde bron als Vandaag (besluit 141, 142); null zonder weer. */
async function weerVoor(d: Diensten, config: SiteConfig, lang: Lang) {
  const ruw = await d.weatherNow().catch(() => null);
  // Het weer in woorden in de taal van de vraag (besluit 185).
  const w = ruw && 'vandaag' in ruw ? weatherInLang(ruw, lang) : null;
  if (!w) return null;
  const m = w.dagen[0];
  const morgen = m ? { tekst: m.tekst, minC: m.minC, maxC: m.maxC, regenkansPct: m.regenkansPct, verwachtKwh: m.verwachtKwh } : null;
  // De rest van vandaag (besluit 166): uit de uren tot middernacht, anders het weer van nu.
  const nu = Date.now();
  const eind = startOfLocalDay(nu, config.timezone) + 24 * 3_600_000;
  const uren = w.vandaag.uren.filter((u) => u.tMs < eind);
  const temps = uren.map((u) => u.buitenC).filter((t): t is number => t != null);
  const regen = uren.map((u) => u.regenkansPct).filter((r): r is number => r != null);
  const vandaag = {
    tekst: w.vandaag.tekst,
    minC: temps.length ? Math.min(...temps) : w.vandaag.buitenC,
    maxC: temps.length ? Math.max(...temps) : w.vandaag.buitenC,
    regenkansPct: regen.length ? Math.max(...regen) : null,
  };
  return { opgewektKwh: w.vandaag.opgewektKwh, verwachtKwh: w.vandaag.verwachtKwh, voorafKwh: w.vandaag.verwachtVoorafKwh, vandaag, morgen };
}

/**
 * Hoe het huis ervoor staat (besluit 213), voor het brein: de klok, wat het
 * huis doet, hoe warm het is, wie er thuis is, wat er draait, het weer, en
 * vandaag en gisteren. Allemaal vaste antwoorden met hun feiten, zodat elk
 * getal in een antwoord van het model na te gaan is.
 */
export async function situatieVoor(d: Diensten, config: SiteConfig, lang: Lang): Promise<Situatie> {
  const nu = Date.now();
  const regels: string[] = [];
  const feiten: Fact[] = [];
  const tijd = klok(nu, config.timezone);
  const datum = new Intl.DateTimeFormat(perTaal('antwoord')[lang].locale, { timeZone: config.timezone, weekday: 'long', day: 'numeric', month: 'long' }).format(nu);
  const recept = d.lichtRecept(nu);
  regels.push(perTaal('handZin')[lang].nu(datum, tijd, recept ? momentWoorden(recept.moment, lang) : null));
  feiten.push({ bron: 'nu.klok', tekst: tijd }, { bron: 'nu.datum', tekst: datum });
  const basis = { config, snapshot: d.options.latest(), today: null, nowMs: nu, shadow: d.meekijken, lang } as const;
  const weer = await weerVoor(d, config, lang).catch(() => null);
  const vragen: Question[] = [{ kind: 'nu' }, { kind: 'warm' }, { kind: 'thuis' }, { kind: 'draait', apparaat: '' }];
  for (const v of vragen) {
    const a = ask(v, basis);
    regels.push(a.antwoord);
    feiten.push(...a.feiten);
  }
  if (weer) {
    const a = ask({ kind: 'weer' }, { ...basis, weer });
    regels.push(a.antwoord);
    feiten.push(...a.feiten);
  }
  if (d.options.logDir != null) {
    // Ook voor het brein met de geschiedenis van Home Assistant.
    const vandaag = await d.vandaag().catch(() => null);
    const gisteren = await d.vandaag(true).catch(() => null);
    for (const [r, dag] of [[vandaag, 'vandaag'], [gisteren, 'gisteren']] as const) {
      if (r == null) continue;
      const s = dagRegels(r, config, dag, lang);
      regels.push(...s.regels);
      feiten.push(...s.feiten);
    }
  }
  return { regels, feiten };
}
