/**
 * Iets dat gepland staat aanpassen met een zin (besluit 445): een ruimte buiten die klaarstaat of verwarmt, licht en
 * schermen voor later, en een herinnering. Over wat er net gepland is, of met de naam of de tijd erbij; staan er meer
 * klaar, dan vraagt hij welke. De verandering gaat door de deuren die er al zijn (`api/hand` en `api/te-doen`), en
 * "doe maar terug" zet de oude tijd en temperatuur terug.
 */
import { isVerander, leesWelke, leesWijziging, nieuwVenster, noemtTijd, spraakRecht, tijdenRecht, wanneerWelke, zonderEigenDag, type Wijziging } from '../aanpaszin.js';
import type { Lang } from '../assistant-types.js';
import type { Visitor } from '../auth.js';
import { buitenRuimtes, buitenWens, zoalsPlan } from '../buitenantwoord.js';
import { BUITEN_MAX_MS } from '../buitenklimaat.js';
import { aaneen, IETS_ANDERS, VRAAG } from '../buitenzin.js';
import type { Over, Stap } from '../brein.js';
import type { Diensten } from '../diensten.js';
import type { Herhaal, Moment } from '../gepland.js';
import { klok } from '../klimaatbrug.js';
import { kaal, type Herinnering } from '../tedoen.js';
import { partsIn } from '../today.js';
import { leesWeghalen, woordenOver, type Weghalen } from '../weghalen.js';
import { isVraagzin } from '../woordzoeker.js';
import { dagIn } from '../../core/opmaak.js';
import { dagWoord } from './tedoen.js';
import type { BuitenStaat } from '../huisvraag.js';
import { herhaalZin, momentZin, wanneerZin } from './gepland.js';
import { perTaal } from '../../taal/index.js';

/** Iets dat gepland staat, uit welke hoek ook. */
interface Punt {
  readonly soort: 'buiten' | 'taak' | 'herinnering';
  readonly id: string;
  /** Hoe het in een vraag heet: "Tuinhuis", "De screens dicht". */
  readonly naam: string;
  readonly beginMs: number;
  readonly eindMs: number | null;
  readonly gevraagdMs: number | null;
  /** Wanneer hij echt uitgaat: hooguit zes uur na het begin van het verwarmen. */
  readonly echtUitMs?: number;
  readonly h?: Herinnering;
  readonly buiten?: { readonly naam: string; readonly apparaat: string; readonly doelC: number; readonly voor: string | null; readonly loopt: boolean; readonly terug: Record<string, unknown> };
}

export interface AanpasAntwoord {
  readonly body: { readonly antwoord: string; readonly opdracht?: Stap; readonly meer?: readonly Stap[]; readonly gedaan?: readonly { readonly soort: string; readonly waarde: string; readonly uitleg: string }[]; readonly keuze?: readonly { readonly label: string; readonly tekst: string }[] };
  readonly terug: readonly Stap[] | null;
  readonly over?: Over | null;
}

/** Alles wat er klaarstaat: de ruimtes buiten, en wat de dienst later doet of zegt. */
async function punten(d: Diensten, wie: Visitor | null, nuMs: number, over: Over | null): Promise<Punt[]> {
  const uit: Punt[] = [];
  const b = d.options.buiten;
  if (b && d.options.hand?.aan()) {
    await b.klaar();
    for (const r of buitenRuimtes(b)) {
      const p = b.plan(r.apparaat);
      const gevraagdMs = over?.soort === 'buiten' && over.id === r.apparaat ? over.gevraagdMs : null;
      if (p && p.begonnenMs == null) {
        uit.push({ soort: 'buiten', id: r.apparaat, naam: r.naam, beginMs: p.klaarMs, eindMs: p.uitMs, gevraagdMs, echtUitMs: b.uitVan(p), buiten: { ...r, doelC: p.doelC, voor: p.voor, loopt: false, terug: zoalsPlan(p) } });
        continue;
      }
      // Hij verwarmt al: dan kan alleen het eind en het doel nog anders.
      const t = d.options.hand.hand.terugzetten.find((x) => x.id === r.apparaat);
      const doelC = t?.gezet ?? p?.doelC;
      const eindMs = t?.totMs ?? p?.uitMs;
      if (doelC == null || eindMs == null || eindMs <= nuMs || b.toestand(r.apparaat)?.state === 'off') continue;
      uit.push({ soort: 'buiten', id: r.apparaat, naam: r.naam, beginMs: p?.klaarMs ?? nuMs, eindMs, gevraagdMs, buiten: { ...r, doelC, voor: p?.voor ?? null, loopt: true, terug: { doelC, totMs: eindMs } } });
    }
  }
  const mijn = wie?.userId ?? null;
  for (const h of (await d.options.tedoen?.herinneringen.lijst()) ?? []) {
    if (h.status !== 'wacht' || h.ms <= nuMs || (!h.opdracht && h.voor != null && h.voor !== mijn)) continue;
    uit.push({ soort: h.opdracht ? 'taak' : 'herinnering', id: h.id, naam: h.tekst, beginMs: h.ms, eindMs: null, gevraagdMs: null, h });
  }
  return uit;
}

const hoort = (p: Punt, o: Over): boolean => (o.soort === 'herinnering' ? p.soort === 'herinnering' && p.naam === o.tekst.slice(0, 120) && Math.abs(p.beginMs - o.ms) < 60_000 : p.soort === o.soort && p.id === o.id);

/** Woorden die in elke taak kunnen staan, en dus niet zeggen welke. */
const ALGEMEEN = new Set('de het een in op aan uit om van en doe zet maak alle dicht open naar the a in on off to turn set close and all'.split(' '));
const naamWoorden = (p: Punt): string[] => aaneen(kaal(p.naam)).split(' ').filter((w) => w.length > 2 && !ALGEMEEN.has(w));
/** Staat de naam in de zin: de ruimte helemaal, een taak met een van zijn eigen woorden. */
function genoemd(p: Punt, zin: string): boolean {
  if (p.soort === 'buiten') return ` ${zin} `.includes(` ${aaneen(kaal(p.naam))} `);
  const w = naamWoorden(p);
  return w.some((x) => ` ${zin} `.includes(` ${x} `));
}

/** "De lamp in de keuken aan" andersom, voor het eind: null als dat niet duidelijk is. */
const ANDERSOM: Readonly<Record<string, string>> = { aan: 'uit', uit: 'aan', open: 'dicht', dicht: 'open', omlaag: 'omhoog', omhoog: 'omlaag', on: 'off', off: 'on', close: 'open', lower: 'raise', raise: 'lower' };
function andersom(tekst: string): string | null {
  const woorden = kaal(tekst).split(' ');
  const plek = woorden.map((w, i) => (ANDERSOM[w] ? i : -1)).filter((i) => i >= 0);
  return plek.length === 1 ? woorden.map((w, i) => (i === plek[0] ? ANDERSOM[w]! : w)).join(' ') : null;
}

/** De zin gaat over iets dat gepland staat, en niet over een instelling van het huis. */
const DE_TAAK = /\b(?:taak|taken|planning|gepland\w*|ingepland\w*|herinnering|task|tasks|planned|schedule\w*|reminder)\b/;
const OVER_TAAK = new RegExp(`${DE_TAAK.source}|\\b(?:tijd|tijden|tijdstip|eindtijd|begintijd|starttijd|time|times)\\b`);
const WARMTE = /\b(?:verwarm\w*|graden|temperatuur|heat\w*|degrees|temperature)\b/;
/** Het eind, en verder geen tijd: "pas de eindtijd van het tuinhuis aan". */
const ALLEEN_EIND = /^(?!.*(?:\d| uur\b|\bhalf\b|\bkwart\b|o'?clock|middernacht|midnight)).*\b(?:eindtijd|end time)\b/;
/** Een antwoord op "hoe laat moet het uit?": alleen een tijd, zonder te zeggen dat het om het begin gaat. */
const KALE_TIJD = /^(?:(?:doe|maak|zet|het|er|maar|om|naar|tot|van|at|to|make|it|nee|no|liever|graag|please) )*(?:\d|half|kwart|middernacht|midnight|een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)/;
/** Een vraag hoe iets werkt hoort bij de handleiding; "kun je de tijd aanpassen" niet. */
const vraagt = (tekst: string, zin: string): boolean => VRAAG.test(zin) || isVraagzin(tekst) || /^(?:waar|where)\b|\b(?:kan|moet) ik\b|\b(?:can|do) i\b/.test(zin);

/** Ligt een genoemde klok na het begin, en dichter bij het eind dan bij het begin? */
function dichtBijEind(k: string, beginMs: number, eindMs: number, tz: string): boolean {
  const min = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const na = ((min(k) - min(klok(beginMs, tz)) + 1440) % 1440) * 60_000;
  const duur = eindMs - beginMs;
  return na > duur / 2 && na <= duur + 45 * 60_000;
}

/** Wat er nu staat, als stuk van een zin. */
function staatZin(p: Punt, nuMs: number, tz: string, lang: Lang): string {
  const z = perTaal('aanpassen')[lang];
  const wanneer = wanneerZin(p.beginMs, null, nuMs, tz, lang);
  if (!p.buiten) return `${wanneer}: ${p.naam.charAt(0).toLowerCase()}${p.naam.slice(1)}`;
  const doel = perTaal('buiten')[lang].zitGraad(p.buiten.doelC);
  const uit = klok(p.echtUitMs ?? p.eindMs!, tz);
  return p.buiten.loopt ? z.staatAan(p.naam, doel, uit) : z.staatKlaar(p.naam, wanneer, doel, uit);
}

/** Hoe het er nu voor staat in een ruimte buiten, voor een vraag daarover. */
export async function buitenStaat(d: Diensten, id: string, nuMs: number, tz: string, lang: Lang): Promise<BuitenStaat | null> {
  const b = d.options.buiten;
  const r = b?.ruimtes().find((x) => x.id === id);
  if (!b || !r) return null;
  const staat = (verwarming: BuitenStaat['verwarming']): BuitenStaat => ({ naam: r.naam, temperatuurC: r.temperatuurC, verwarming });
  if (!r.klimaat.length) return staat(null);
  const p = (await punten(d, null, nuMs, null)).find((x) => x.buiten && r.klimaat.some((k) => k.id === x.id));
  if (p?.buiten) return staat(p.buiten.loopt ? { soort: 'aan', doelC: p.buiten.doelC, totMs: p.eindMs } : { soort: 'klaar', doelC: p.buiten.doelC, wanneer: wanneerZin(p.beginMs, null, nuMs, tz, lang), totMs: p.echtUitMs ?? p.eindMs! });
  const aan = r.klimaat.map((k) => b.toestand(k.id)).find((s) => s != null && !['off', 'unavailable', 'unknown'].includes(s.state));
  const doel = Number(aan?.attributes['temperature']);
  return staat(aan ? { soort: 'aan', doelC: Number.isFinite(doel) ? doel : null, totMs: null } : { soort: 'uit', doelC: null, totMs: null });
}

/** Net iets gepland, en dan: "toch maar niet". Zonder iets gepland zegt dat niets. */
const TOCH_NIET = /^(?:(?:oh?|nee|ach|no|oh) )*(?:toch maar niet|doe (?:dat |het )?(?:toch )?maar niet|(?:dat |het )?hoeft (?:toch )?niet(?: meer)?|never ?mind|actually no|dont do (?:that|it)|do not do (?:that|it))$/;

/** Doorvragen over wat er net genoemd is: "hoe laat gaat die aan?", "tot hoe laat?". Niet "hoe laat is het". */
const VERVOLG =
  /^(?:(?:en|ok|oke|maar|and) )*(?:(?:tot (?:hoe laat|wanneer)|until when)(?: (?:is|gaat|blijft|staat) (?:die|dat|hij|het|de taak|de verwarming))?(?: (?:dan|aan|warm))*|(?:hoe laat|wanneer|hoe lang|what time|when|how long) (?:gaat|begint|start|stopt|blijft|duurt|staat|wordt|is|does|will|is) (?:die|dat|hij|het|ie|de taak|die taak|de verwarming|it|that|the task|the heating)(?: dan)?(?: (?:aan|uit|klaar|warm|gepland|go|turn|be|stay|on|off|start|stop|ready|begin|finish|run|planned))+|(?:hoe laat|wanneer) (?:begint|start|stopt) (?:die|dat|hij|het|de taak|die taak)|hoe lang duurt (?:die|dat|het|de taak|die taak)|(?:hoe warm|how warm) (?:wordt|will) (?:het|it)(?: (?:dan|be|get|there|er))*)$/;

/** Wat er klaarstaat, voluit: wanneer de verwarming aangaat, hoe warm het wordt en wanneer hij uitgaat. */
async function vervolgZin(d: Diensten, p: Punt, nuMs: number, tz: string, lang: Lang): Promise<string> {
  const z = perTaal('aanpassen')[lang];
  const staat = staatZin(p, nuMs, tz, lang);
  if (!p.buiten || p.buiten.loopt) return `${staat.charAt(0).toUpperCase()}${staat.slice(1)}.`;
  const s = await d.options.buiten?.schat(p.id, p.buiten.doelC, p.buiten.voor, p.eindMs!, p.beginMs);
  return z.staatVol(p.naam, wanneerZin(p.beginMs, null, nuMs, tz, lang), perTaal('buiten')[lang].zitGraad(p.buiten.doelC), s ? klok(s.beginMs, tz) : null, klok(s?.uitMs ?? p.echtUitMs ?? p.eindMs!, tz));
}

/** Hoe een onderdeel heet in "dit haal ik weg": een vaste taak met hoe vaak. */
function wegWat(p: Punt, nuMs: number, tz: string, lang: Lang): string {
  const o = p.h?.opdracht;
  const vaak = herhaalZin(o?.herhaal, lang);
  return vaak && o?.moment ? `${vaak} ${momentZin(o.moment, lang)}: ${p.naam.charAt(0).toLowerCase()}${p.naam.slice(1)}` : staatZin(p, nuMs, tz, lang);
}

const wegStap = (p: Punt): Stap => (p.buiten ? { pad: 'api/hand', body: { id: p.id, ...(p.buiten.loopt ? { uit: true } : { planWeg: true }) } } : { pad: 'api/te-doen', body: { actie: p.soort === 'taak' ? 'annuleer' : 'gedaan', id: p.id } });
const terugStap = (p: Punt): Stap => (p.buiten ? { pad: 'api/hand', body: { id: p.id, ...p.buiten.terug } } : { pad: 'api/te-doen', body: { actie: 'terugzetten', id: p.id } });

/**
 * Weghalen wat gepland staat. Zegt altijd wat er weg is, zet nooit iets aan, en raadt niet: noemt de zin iets dat er niet
 * staat, of kunnen het er meer zijn, dan vraagt hij welke. "Doe maar terug" zet het weer klaar.
 */
async function weghalen(d: Diensten, w: Weghalen, over: Over | null, wie: Visitor | null, nuMs: number, tz: string, lang: Lang): Promise<AanpasAntwoord | null> {
  const z = perTaal('aanpassen')[lang];
  const alles = (await punten(d, wie, nuMs, over)).filter((p) => !w.herinnering || p.soort === 'herinnering' || !w.taak);
  const net = over ? alles.find((p) => hoort(p, over)) : undefined;
  const brandt = (p: Punt): boolean => p.buiten != null && !['off', 'unavailable', 'unknown'].includes(d.options.buiten?.toestand(p.id)?.state ?? 'off');
  if (w.soort === 'uit') {
    // "Zet hem uit" is alleen de verwarming buiten als het daar net over ging; anders een lamp of een scherm.
    if (!net?.buiten) return null;
    // Hij is aan, en er staat ook iets klaar voor later: "uit" is dan de verwarming van nu.
    if (!net.buiten.loopt && brandt(net)) return { body: { antwoord: perTaal('buiten')[lang].zitUit(net.naam), opdracht: { pad: 'api/hand', body: { id: net.id, uit: true } } }, terug: null };
    return { body: { antwoord: net.buiten.loopt ? perTaal('buiten')[lang].zitUit(net.naam) : z.weg(wegWat(net, nuMs, tz, lang)), opdracht: wegStap(net) }, terug: [terugStap(net)] };
  }
  const kamers = d.options.buiten && d.options.hand?.aan() ? buitenRuimtes(d.options.buiten).map((r) => ({ naam: r.naam, zin: aaneen(kaal(r.naam)) })) : [];
  const welke = wanneerWelke(w.zin, nuMs, tz);
  // Een naam telt helemaal, of met de woorden die erin staan: "de lamp in de keuken".
  const namen = alles.map((p) => ({ p, heel: ` ${w.zin} `.includes(` ${aaneen(kaal(p.naam))} `), n: naamWoorden(p).filter((x) => ` ${w.zin} `.includes(` ${x} `)).length })).filter((x) => x.heel || (x.p.soort !== 'buiten' && x.n > 0));
  const heel = namen.filter((x) => x.heel);
  const best = Math.max(0, ...namen.map((x) => x.n));
  const bijNaam = (heel.length ? heel : namen.filter((x) => x.n === best)).map((x) => x.p);
  const vreemdeWoorden = woordenOver(aaneen(kaal(welke.rest)), [...kamers.map((k) => k.zin), ...bijNaam.flatMap((p) => [aaneen(kaal(p.naam)), ...naamWoorden(p)])]);
  const kamer = kamers.find((k) => ` ${w.zin} `.includes(` ${k.zin} `));
  // Zonder "taak" alleen als duidelijk is waar het over gaat: een ruimte buiten, een naam, of wat er net gezegd is.
  if (!w.taak && !kamer && !(bijNaam.length && !vreemdeWoorden.length) && !(w.die && !vreemdeWoorden.length)) return null;
  if (kamer && !bijNaam.length) return { body: { antwoord: perTaal('buiten')[lang].zitNiets(kamer.naam) }, terug: null };
  if (w.soort === 'gebeurd') return { body: { antwoord: alles.length ? z.staatNog((bijNaam.length ? bijNaam : alles).slice(0, 4).map((p) => wegWat(p, nuMs, tz, lang)).join('; ')) : perTaal('gepland')[lang].niets }, terug: null };
  if (!alles.length) return { body: { antwoord: perTaal('gepland')[lang].nietsAnnuleren }, terug: null };

  const opTijd = (lijst: readonly Punt[]): Punt[] => {
    const dag = welke.dagMs == null ? [...lijst] : lijst.filter((p) => dagIn(p.beginMs, tz) === dagIn(welke.dagMs!, tz));
    if (!welke.klok.length) return dag;
    const begin = dag.filter((p) => welke.klok.includes(klok(p.beginMs, tz)));
    return begin.length ? begin : dag.filter((p) => p.eindMs != null && welke.klok.includes(klok(p.echtUitMs ?? p.eindMs, tz)));
  };
  const metTijd = welke.klok.length > 0 || welke.dagMs != null;
  let kies = opTijd(bijNaam.length ? bijNaam : alles);
  // Wat er net genoemd is, gaat voor; behalve als de zin zelf iets anders aanwijst.
  if (net && !w.alles && !bijNaam.length && !metTijd) kies = [net];
  else if (w.laatste && kies.length > 1 && kies.every((p) => p.h)) kies = [[...kies].sort((a, b) => b.h!.gemaakt - a.h!.gemaakt)[0]!];
  // Twee keer precies hetzelfde: dan maakt het niet uit welke.
  if (kies.length > 1 && !w.alles && new Set(kies.map((p) => `${p.naam}|${p.beginMs}`)).size === 1) kies = [kies[0]!];

  const keuzes = (lijst: readonly Punt[]) => lijst.slice(0, 4).map((p) => ({ label: `${p.naam}, ${dagWoord(p.beginMs, nuMs, tz, lang)} ${klok(p.beginMs, tz)}`, tekst: z.wegZin(p.naam, dagWoord(p.beginMs, nuMs, tz, lang), klok(p.beginMs, tz)) }));
  // Een woord dat nergens bij hoort ("de taak van zolder"), of een tijd die er niet staat: niet raden.
  const vreemd = vreemdeWoorden.length > 0 && !bijNaam.length;
  if (!kies.length || vreemd) return { body: { antwoord: z.wegNietGevonden(alles.slice(0, 4).map((p) => wegWat(p, nuMs, tz, lang)).join('; ')), keuze: keuzes(alles) }, terug: null, over: null };
  if (kies.length > 1 && !(w.alles && w.zeker)) {
    if (w.alles) return { body: { antwoord: z.wegAlles(kies.length, kies.slice(0, 4).map((p) => wegWat(p, nuMs, tz, lang)).join('; ')), keuze: [{ label: z.ja, tekst: z.wegAllesZin }, { label: z.nee, tekst: perTaal('buiten')[lang].bedoelNeeZin }] }, terug: null };
    return { body: { antwoord: z.wegWelke, keuze: keuzes(kies) }, terug: null };
  }
  const antwoord = kies.length === 1 && kies[0]!.buiten?.loopt ? perTaal('buiten')[lang].zitUit(kies[0]!.naam) : z.weg(kies.map((p) => wegWat(p, nuMs, tz, lang)).join('; '));
  const [eerste, ...meer] = kies.map(wegStap);
  // De taak voor later is weg, maar de verwarming staat nu ook aan: dat hoor je, anders denk je dat hij uit is.
  const nogAan = kies.filter((p) => p.buiten && !p.buiten.loopt && brandt(p)).map((p) => z.wegNogAan(p.naam));
  const aanNu = nogAan.length === 1 ? kies.find((p) => p.buiten && brandt(p))! : null;
  return { body: { antwoord: [antwoord, ...nogAan, ...(w.nogIets ? [z.wegApart] : [])].join(' '), ...(aanNu ? { keuze: [{ label: z.wegOokUit, tekst: z.wegOokUitZin(aanNu.naam) }] } : {}), opdracht: eerste!, ...(meer.length ? { meer } : {}) }, terug: kies.map(terugStap), over: aanNu ? overVan(aanNu) : null };
}

/** Wat een antwoord net noemde, zodat "haal die taak weg" weet welke: de ruimte buiten, of het enige dat gepland staat. */
export async function overGenoemd(d: Diensten, ruimte: string | null, wie: Visitor | null, nuMs: number): Promise<Over | null> {
  const alles = await punten(d, wie, nuMs, null);
  const r = ruimte == null ? null : d.options.buiten?.ruimtes().find((x) => x.id === ruimte);
  const p = ruimte == null ? (alles.length === 1 ? alles[0] : undefined) : alles.find((x) => r?.klimaat.some((k) => k.id === x.id));
  return p ? overVan(p) : null;
}

/** Aanpassen of weghalen wat gepland staat; null als de zin daar niet over gaat. */
export async function aanpasAntwoord(d: Diensten, tekst: string, over: Over | null, wie: Visitor | null, nuMs: number, tz: string, lang: Lang): Promise<AanpasAntwoord | null> {
  const z = perTaal('aanpassen')[lang];
  // "Annuleer" of "haal die taak weg": wat er net gezegd of gepland is, en anders vraagt hij welke.
  const weg = over != null && TOCH_NIET.test(kaal(tekst)) ? leesWeghalen('haal die weg') : leesWeghalen(tijdenRecht(tekst));
  if (weg) return weghalen(d, weg, over, wie, nuMs, tz, lang);
  const vervolg = over != null && VERVOLG.test(aaneen(kaal(tekst))) ? (await punten(d, wie, nuMs, over)).find((x) => hoort(x, over)) : undefined;
  if (vervolg) return { body: { antwoord: await vervolgZin(d, vervolg, nuMs, tz, lang) }, terug: null, over: overVan(vervolg) };
  const gehoord = tijdenRecht(tekst);
  const verander = isVerander(aaneen(kaal(gehoord)));
  if (!over && !verander) return null;
  // "Is het tuinhuis morgen warm?" vraagt iets, en verzet het niet naar morgen.
  if (!verander && isVraagzin(tekst)) return null;
  const recht = verander ? spraakRecht(gehoord) : gehoord;
  const zin = aaneen(kaal(recht));
  const alles = await punten(d, wie, nuMs, over);
  // Een andere tijd voor een ruimte waar niets klaarstaat: zeggen, en niet stilletjes iets nieuws maken.
  if (verander && OVER_TAAK.test(zin) && !IETS_ANDERS.test(zin) && !vraagt(tekst, zin) && d.options.buiten && d.options.hand?.aan()) {
    await d.options.buiten.klaar();
    const leeg = buitenRuimtes(d.options.buiten).find((r) => ` ${zin} `.includes(` ${aaneen(kaal(r.naam))} `) && !alles.some((p) => p.id === r.apparaat));
    if (leeg && !alles.some((p) => p.soort !== 'buiten' && genoemd(p, zin))) return { body: { antwoord: perTaal('buiten')[lang].zitNiets(leeg.naam) }, terug: null };
  }
  if (!alles.length) return null;
  const { klok: vanKlok } = leesWelke(zin);
  // "Van tien uur naar elf uur" kan ook het eind zijn: de tijd ligt dan na het begin, en het dichtst bij wanneer hij uitgaat.
  const opEind = (p: Punt) => p.eindMs != null && vanKlok.some((k) => dichtBijEind(k, p.beginMs, p.echtUitMs ?? p.eindMs!, tz));
  const opBegin = (p: Punt) => vanKlok.includes(klok(p.beginMs, tz));
  const opTijd = (p: Punt) => opBegin(p) || opEind(p);
  const net = over ? alles.find((p) => hoort(p, over)) : undefined;
  const bijNaam = alles.filter((p) => genoemd(p, zin));
  let kies = bijNaam.length ? bijNaam : [];
  if (vanKlok.length) {
    const uit = kies.length ? kies : alles;
    kies = uit.some(opBegin) ? uit.filter(opBegin) : uit.filter(opEind);
  }
  // De naam van iets anders gaat voor; anders gaat het over wat er net gepland is.
  if (net && (!kies.length || kies.includes(net)) && !(vanKlok.length && kies.length)) kies = [net];
  else if (!net && !kies.length && verander && noemtTijd(zin)) kies = alles;
  // Een taak met zijn naam erbij en zonder "verander" is een nieuwe opdracht: "doe de lamp om 22:00 uit".
  if (!verander && kies.some((p) => p.soort !== 'buiten' && (bijNaam.includes(p) || p !== net))) return null;
  if (!verander && kies.some((p) => p !== net)) return null;
  if (!kies.length) return null;
  const plek = d.options.location?.() ?? null;
  const lees = (p: Punt): Wijziging | null => {
    const alleen = opTijd(p) ? leesWelke(recht).rest : recht;
    const zonder = verander ? zonderEigenDag(alleen, p.beginMs, nuMs, tz) : alleen;
    return leesWijziging(zonder, { beginMs: p.beginMs, eindMs: p.eindMs, graden: p.soort === 'buiten' }, [p.naam, ...(p.soort === 'buiten' ? ['kachels', aaneen(kaal(p.naam)).replace(/^(tuin|blok|pool)/, '$1 ')] : [])], nuMs, tz, plek, (!opBegin(p) && opEind(p)) || (p === net && over?.soort === 'buiten' && over.eind === true && KALE_TIJD.test(zin)));
  };
  const raak = kies.map((p) => ({ p, w: lees(p) })).filter((x): x is { p: Punt; w: Wijziging } => x.w != null);
  if (!raak.length) {
    // Er moet iets anders, maar wat? Nooit doorgaan: verderop zou dezelfde zin iets nieuws plannen, over het oude heen.
    if (!verander || vraagt(tekst, zin)) return null;
    const mis = kies.filter((p) => (p.soort === 'buiten' ? !IETS_ANDERS.test(zin) && (OVER_TAAK.test(zin) || (bijNaam.includes(p) && (noemtTijd(zin) || WARMTE.test(zin)))) : DE_TAAK.test(zin) || (p === net && OVER_TAAK.test(zin))));
    if (!mis.length) return null;
    // "Pas de eindtijd aan": wat, is duidelijk; hoe laat nog niet.
    if (mis.length === 1 && mis[0]!.buiten && ALLEEN_EIND.test(zin)) return { body: { antwoord: z.hoeLaatUit(klok(mis[0]!.echtUitMs ?? mis[0]!.eindMs!, tz)) }, terug: null, over: { soort: 'buiten', id: mis[0]!.id, gevraagdMs: mis[0]!.gevraagdMs, eind: true } };
    const antwoord = `${z.nietBegrepen(mis.slice(0, 3).map((p) => staatZin(p, nuMs, tz, lang)).join('; '))} ${mis.some((p) => p.buiten) ? z.zegEind : z.zegTijd}`;
    return { body: { antwoord }, terug: null, over: mis.length === 1 ? overVan(mis[0]!) : over };
  }
  if (raak.length > 1) {
    const uniek = new Set(raak.map((x) => klok(x.p.beginMs, tz))).size === raak.length;
    return {
      body: {
        antwoord: z.welke,
        keuze: raak.slice(0, 4).map(({ p }) => ({ label: `${p.naam}, ${dagWoord(p.beginMs, nuMs, tz, lang)} ${klok(p.beginMs, tz)}`, tekst: uniek ? z.dieVan(tekst, klok(p.beginMs, tz)) : z.dieVanNaam(tekst, p.naam, klok(p.beginMs, tz)) })),
      },
      terug: null,
    };
  }
  const { p, w } = raak[0]!;
  const alleen = (antwoord: string, keuze?: readonly { readonly label: string; readonly tekst: string }[]): AanpasAntwoord => ({ body: { antwoord, ...(keuze ? { keuze } : {}) }, terug: null, over: overVan(p) });
  if (w.voorbij) return alleen(z.voorbij);
  if (w.eindTeVroeg) return alleen(z.eindTeVroeg(klok(p.beginMs, tz)));
  if (w.hoeLaat) return alleen(z.hoeLaat, z.hoeLaatKeuze(klok(p.beginMs, tz)));
  return p.buiten ? pasBuiten(d, p, p.buiten, w, nuMs, tz, lang, alleen) : pasTaak(tekst, p, w, nuMs, tz, lang, plek != null, alleen);
}

const overVan = (p: Punt): Over => (p.soort === 'buiten' ? { soort: 'buiten', id: p.id, gevraagdMs: p.gevraagdMs } : p.soort === 'taak' ? { soort: 'taak', id: p.id } : { soort: 'herinnering', tekst: p.naam, ms: p.beginMs });
type Alleen = (antwoord: string, keuze?: readonly { readonly label: string; readonly tekst: string }[]) => AanpasAntwoord;

async function pasBuiten(d: Diensten, p: Punt, r: NonNullable<Punt['buiten']>, w: Wijziging, nuMs: number, tz: string, lang: Lang, alleen: Alleen): Promise<AanpasAntwoord> {
  const z = perTaal('aanpassen')[lang];
  // Elke dag klaarzetten kan met een zin niet: Vast en gepland kan het wel.
  if (w.herhaal) return alleen(perTaal('gepland')[lang].alleenLicht);
  const doelC = w.doelC ?? r.doelC + (w.graden ?? 0);
  if (r.loopt) {
    if (w.beginMs != null || w.schuifMs != null) return alleen(z.alAan(r.naam));
    const wens = w.eind ? ('ms' in w.eind ? w.eind.ms : p.eindMs! + w.eind.schuifMs) : p.eindMs!;
    if (wens <= nuMs + 5 * 60_000) return alleen(z.voorbij);
    return buitenWens(d.options.buiten!, r, { doelC, voor: r.voor, klaarMs: null, uitMs: wens, gevraagdMs: w.eind ? wens : p.gevraagdMs }, nuMs, tz, lang, r.terug);
  }
  const v = nieuwVenster({ beginMs: p.beginMs, eindMs: p.eindMs!, gevraagdMs: p.gevraagdMs }, w, BUITEN_MAX_MS);
  if (v.beginMs <= nuMs || v.eindMs <= v.beginMs) return alleen(z.voorbij);
  return buitenWens(d.options.buiten!, r, { doelC, voor: r.voor, klaarMs: v.beginMs, uitMs: v.eindMs, gevraagdMs: v.gevraagdMs }, nuMs, tz, lang, r.terug);
}

function pasTaak(tekst: string, p: Punt, w: Wijziging, nuMs: number, tz: string, lang: Lang, zonBekend: boolean, alleen: Alleen): AanpasAntwoord {
  const z = perTaal('aanpassen')[lang];
  const h = p.h!;
  const wat = p.naam.charAt(0).toLowerCase() + p.naam.slice(1);
  if (w.eind) {
    // Een lamp of een scherm heeft geen eind: dan hoort er een tweede taak bij.
    const om = andersom(p.naam);
    if (!('ms' in w.eind) || !om || !h.opdracht || (h.opdracht.herhaal && h.opdracht.herhaal.soort !== 'een')) return alleen(z.geenEind);
    const wanneer = wanneerZin(w.eind.ms, null, nuMs, tz, lang);
    return alleen(z.ookEind(wanneer, om), [{ label: z.ja, tekst: `${wanneer} ${om}` }, { label: z.nee, tekst: perTaal('buiten')[lang].bedoelNeeZin }]);
  }
  if (!h.opdracht) {
    const ms = w.beginMs ?? p.beginMs + (w.schuifMs ?? 0);
    if (w.herhaal || w.moment) return alleen(z.geenHerhaal);
    if (ms <= nuMs) return alleen(z.voorbij);
    return {
      body: { antwoord: perTaal('tedoenZin')[lang].herinner(dagWoord(ms, nuMs, tz, lang), klok(ms, tz), wat), opdracht: { pad: 'api/te-doen', body: { actie: 'aanpassen', id: p.id, ms } }, gedaan: [{ soort: 'tedoen', waarde: klok(ms, tz), uitleg: p.naam }] },
      terug: [{ pad: 'api/te-doen', body: { actie: 'aanpassen', id: p.id, ms: p.beginMs } }],
      over: { soort: 'herinnering', tekst: p.naam, ms },
    };
  }
  const oud = h.opdracht;
  const uurVan = (ms: number): Moment => {
    const x = partsIn(ms, tz);
    return { soort: 'tijd', uur: x.h, minuut: x.mi };
  };
  const oudMoment: Moment = oud.moment ?? uurVan(h.ms);
  const oudHerhaal: Herhaal = oud.herhaal ?? { soort: 'een' };
  // "Ook in het weekend" bij elke werkdag is elke dag.
  const samenDag = /\b(?:ook|also|too)\b/.test(kaal(tekst)) && ((w.herhaal?.soort === 'weekend' && oudHerhaal.soort === 'werkdagen') || (w.herhaal?.soort === 'werkdagen' && oudHerhaal.soort === 'weekend'));
  const herhaal: Herhaal = samenDag ? { soort: 'dag' } : (w.herhaal ?? oudHerhaal);
  const schuifMin = Math.round((w.schuifMs ?? 0) / 60_000);
  const ms = w.beginMs ?? h.ms + (w.schuifMs ?? 0);
  // Hangt hij aan de zon, dan schuift hij mee met de zon.
  const moment: Moment = w.moment ?? (w.beginMs != null ? uurVan(ms) : oudMoment.soort === 'zon' ? { ...oudMoment, minuten: oudMoment.minuten + schuifMin } : uurVan(ms));
  if (moment.soort === 'zon' && (Math.abs(moment.minuten) > 180 || !zonBekend)) return alleen(z.geenEind);
  const vaak = herhaalZin(herhaal, lang);
  if (!vaak && ms <= nuMs) return alleen(z.voorbij);
  const naar = (m: Moment, x: Herhaal, wanneerMs: number): Stap => ({ pad: 'api/te-doen', body: { actie: 'aanpassen', id: p.id, moment: m, herhaal: x, ...(x.soort === 'een' ? { ms: wanneerMs } : {}) } });
  const wanneer = vaak ? `${vaak} ${momentZin(moment, lang)}` : wanneerZin(ms, moment.soort === 'zon' ? moment.zon : null, nuMs, tz, lang, moment.soort === 'zon' ? moment.minuten : 0);
  return {
    body: { antwoord: z.aangepast(wanneer, wat), opdracht: naar(moment, herhaal, ms), gedaan: [{ soort: 'tedoen', waarde: klok(ms, tz), uitleg: p.naam }] },
    terug: [naar(oudMoment, oudHerhaal, h.ms)],
    over: { soort: 'taak', id: p.id },
  };
}

/** Wat er buiten klaarstaat, voor "wat staat er gepland": per ruimte een zin. */
export async function buitenGepland(d: Diensten, nuMs: number, tz: string, lang: Lang): Promise<string[]> {
  return (await punten(d, null, nuMs, null))
    .filter((p) => p.buiten && !p.buiten.loopt)
    .map((p) => staatZin(p, nuMs, tz, lang));
}
