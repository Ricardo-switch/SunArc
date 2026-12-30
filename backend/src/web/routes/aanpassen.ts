/**
 * Iets dat gepland staat aanpassen met een zin (besluit 445): een ruimte buiten die klaarstaat of verwarmt, licht en
 * schermen voor later, en een herinnering. Over wat er net gepland is, of met de naam of de tijd erbij; staan er meer
 * klaar, dan vraagt hij welke. De verandering gaat door de deuren die er al zijn (`api/hand` en `api/te-doen`), en
 * "doe maar terug" zet de oude tijd en temperatuur terug.
 */
import { isVerander, leesWelke, leesWijziging, nieuwVenster, noemtTijd, tijdenRecht, type Wijziging } from '../aanpaszin.js';
import type { Lang } from '../assistant-types.js';
import type { Visitor } from '../auth.js';
import { buitenRuimtes, buitenWens, zoalsPlan } from '../buitenantwoord.js';
import { BUITEN_MAX_MS } from '../buitenklimaat.js';
import { aaneen } from '../buitenzin.js';
import type { Over, Stap } from '../brein.js';
import type { Diensten } from '../diensten.js';
import { isAnnuleer, type Herhaal, type Moment } from '../gepland.js';
import { klok } from '../klimaatbrug.js';
import { kaal, type Herinnering } from '../tedoen.js';
import { partsIn } from '../today.js';
import { dagWoord } from './tedoen.js';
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
  readonly h?: Herinnering;
  readonly buiten?: { readonly naam: string; readonly apparaat: string; readonly doelC: number; readonly voor: string | null; readonly loopt: boolean; readonly terug: Record<string, unknown> };
}

export interface AanpasAntwoord {
  readonly body: { readonly antwoord: string; readonly opdracht?: Stap; readonly gedaan?: readonly { readonly soort: string; readonly waarde: string; readonly uitleg: string }[]; readonly keuze?: readonly { readonly label: string; readonly tekst: string }[] };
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
        uit.push({ soort: 'buiten', id: r.apparaat, naam: r.naam, beginMs: p.klaarMs, eindMs: p.uitMs, gevraagdMs, buiten: { ...r, doelC: p.doelC, voor: p.voor, loopt: false, terug: zoalsPlan(p) } });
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

/** Net iets gepland, en dan: "toch maar niet". Zonder iets gepland zegt dat niets. */
const TOCH_NIET = /^(?:(?:oh?|nee|ach|no|oh) )*(?:toch maar niet|doe (?:dat |het )?(?:toch )?maar niet|(?:dat |het )?hoeft (?:toch )?niet(?: meer)?|never ?mind|actually no|dont do (?:that|it)|do not do (?:that|it))$/;

/** Aanpassen of weghalen wat gepland staat; null als de zin daar niet over gaat. */
export async function aanpasAntwoord(d: Diensten, tekst: string, over: Over | null, wie: Visitor | null, nuMs: number, tz: string, lang: Lang): Promise<AanpasAntwoord | null> {
  const z = perTaal('aanpassen')[lang];
  // "Annuleer" na het tuinhuis is het tuinhuis, niet de laatste taak met een lamp.
  const tochNiet = over != null && TOCH_NIET.test(kaal(tekst));
  if (tochNiet || isAnnuleer(tekst)) {
    const p = over && (tochNiet || over.soort !== 'taak') ? (await punten(d, wie, nuMs, over)).find((x) => hoort(x, over)) : null;
    if (!p) return null;
    if (p.buiten) return { body: { antwoord: perTaal('buiten')[lang].zitWeg(p.naam), opdracht: { pad: 'api/hand', body: { id: p.id, ...(p.buiten.loopt ? { uit: true } : { planWeg: true }) } } }, terug: [{ pad: 'api/hand', body: { id: p.id, ...p.buiten.terug } }] };
    if (p.soort === 'taak') return { body: { antwoord: perTaal('gepland')[lang].geannuleerd(p.naam), opdracht: { pad: 'api/te-doen', body: { actie: 'annuleer', id: p.id } } }, terug: null };
    return { body: { antwoord: perTaal('gepland')[lang].geannuleerd(p.naam), opdracht: { pad: 'api/te-doen', body: { actie: 'gedaan', id: p.id } } }, terug: [{ pad: 'api/te-doen', body: { actie: 'herinner', tekst: p.naam, ms: p.beginMs } }] };
  }
  const recht = tijdenRecht(tekst);
  const zin = aaneen(kaal(recht));
  const verander = isVerander(zin);
  if (!over && !verander) return null;
  const alles = await punten(d, wie, nuMs, over);
  if (!alles.length) return null;
  const { klok: vanKlok } = leesWelke(zin);
  const opTijd = (p: Punt) => vanKlok.includes(klok(p.beginMs, tz));
  const net = over ? alles.find((p) => hoort(p, over)) : undefined;
  const bijNaam = alles.filter((p) => genoemd(p, zin));
  let kies = bijNaam.length ? bijNaam : [];
  if (vanKlok.length) kies = (kies.length ? kies : alles).filter(opTijd);
  // De naam van iets anders gaat voor; anders gaat het over wat er net gepland is.
  if (net && (!kies.length || kies.includes(net)) && !(vanKlok.length && kies.length)) kies = [net];
  else if (!net && !kies.length && verander && noemtTijd(zin)) kies = alles;
  // Een taak met zijn naam erbij en zonder "verander" is een nieuwe opdracht: "doe de lamp om 22:00 uit".
  if (!verander && kies.some((p) => p.soort !== 'buiten' && (bijNaam.includes(p) || p !== net))) return null;
  if (!verander && kies.some((p) => p !== net)) return null;
  if (!kies.length) return null;
  const plek = d.options.location?.() ?? null;
  const lees = (p: Punt): Wijziging | null => {
    const zonder = opTijd(p) ? leesWelke(recht).rest : recht;
    return leesWijziging(zonder, { beginMs: p.beginMs, eindMs: p.eindMs, graden: p.soort === 'buiten' }, [p.naam, ...(p.soort === 'buiten' ? ['kachels', aaneen(kaal(p.naam)).replace(/^(tuin|blok|pool)/, '$1 ')] : [])], nuMs, tz, plek);
  };
  const raak = kies.map((p) => ({ p, w: lees(p) })).filter((x): x is { p: Punt; w: Wijziging } => x.w != null);
  if (!raak.length) return null;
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
    .map((p) => perTaal('aanpassen')[lang].staatKlaar(p.naam, wanneerZin(p.beginMs, null, nuMs, tz, lang), perTaal('buiten')[lang].zitGraad(p.buiten!.doelC), klok(p.eindMs!, tz)));
}
