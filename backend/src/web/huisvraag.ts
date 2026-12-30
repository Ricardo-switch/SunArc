/**
 * Gewone vragen over het huis die nergens anders thuishoren (besluit 445): wat brandt er, zijn de screens dicht, hoe staat het
 * met het tuinhuis, wanneer gaat de zon onder, waarom verbruikten we gisteren zoveel. Alleen lezen, en eerlijk over wat
 * SunArc niet bewaart: van een lamp of screen weet het niet wanneer die aanging.
 */
import type { SiteConfig } from '../core/model.js';
import { perTaal } from '../taal/index.js';
import type { Fact, Lang, PeriodeCijfers } from './assistant-types.js';
import { Facts } from './assistant.js';
import type { HouseReport, HouseRoom } from './house-types.js';
import { klok } from './klimaatbrug.js';
import { periodeIn, type Periode } from './periodevraag.js';
import { deelIn, TOEN, wanneerNaam, type Wanneer } from './terugkijk.js';
import { KAMER, type TodayReport } from './today.js';
import { gewoon, isVraagzin, kamerIn } from './woordzoeker.js';

const KWARTIER = 15 * 60_000;

export type HuisVraag =
  /** Wat er brandt, dicht of open is; `kamer` is een ruimte-id, `naam` één apparaat. */
  | { readonly soort: 'stand'; readonly wat: 'licht' | 'screen' | 'opening'; readonly kamer: string | null; readonly id: string | null; readonly vraagt: 'aan' | 'uit'; /** Een naam die het huis niet kent: "de leeslamp". */ readonly vreemd: string | null }
  | { readonly soort: 'vocht'; readonly kamer: string | null }
  /** Een ruimte buiten: hoe het er nu voor staat. */
  | { readonly soort: 'buitenNu'; readonly ruimte: string }
  /** Hoe het toen was in een kamer zonder eigen regeling, zoals een tuinhuis; of buiten, bij null. */
  | { readonly soort: 'toen'; readonly ruimte: string | null; readonly naam: string; readonly buiten: boolean; readonly wanneer: Wanneer }
  /** Wanneer een lamp of screen aan ging, bewaart SunArc niet. */
  | { readonly soort: 'nietBewaard' }
  /** Wanneer lampen of screens gaan: dat staat bij wat er gepland is. */
  | { readonly soort: 'gepland' }
  | { readonly soort: 'zon'; readonly zon: 'op' | 'onder'; readonly morgen: boolean }
  | { readonly soort: 'waaromVerbruik'; readonly periode: Periode };

/** Wat de vraag kan noemen. */
export interface HuisKent {
  readonly config: SiteConfig;
  readonly huis: HouseReport | null;
  /** De ruimtes buiten die SunArc kent, zoals een tuinhuis. */
  readonly buiten: readonly { readonly id: string; readonly naam: string }[];
}

const LICHT = /\b(?:\w*lamp|\w*lampen|lampje\w*|licht|lichten|lichtje\w*|verlichting|lights?|lamps?)\b/;
const SCREEN = /\b(?:screens?|zonnescherm\w*|zonwering|gordijn\w*|rolluik\w*|blinds?|curtains?|shutters?|awnings?|sunshades?)\b/;
const OPENING = /\b(?:raam|ramen|deur|deuren|\w+deur|\w+raam|garagedeur|poort|windows?|doors?|garage door)\b/;
const VERWARM = /\b(?:verwarm\w*|kachel\w*|warm|warmer|koud|kouder|graden|temperatuur|klaar|gestookt|stook\w*|heat\w*|heater|cold|warm|temperature|degrees|ready)\b/;
/** Een kale stand: "staat er nog licht aan". Een vraag over straks, of over hoe iets moet, is iets anders. */
const STAND = /^(?:en |maar |zeg |and )?(?:welke|hoeveel|zijn|is|staat|staan|brandt|branden|hangt|which|how many|are|is|what)\b/;
const NIET_NU = /\b(?:straks|morgen|gepland|als|zodra|waarom|kan|kun|moet|moeten|mag|tomorrow|later|planned|when|if|can|should|why)\b/;
const AAN = /\b(?:aan|branden|brandt|on|open|lit)\b/;
const UIT = /\b(?:uit|dicht|gesloten|omlaag|off|closed?|shut|down)\b/;
const VERBRUIK = /\b(?:verbruik\w*|gebruik\w*|stroom|energie|use|used|using|usage|power|electricity|energy|consum\w*)\b/;
const WAAROM = /\b(?:waarom|waardoor|hoe komt|hoe kwam|why|how come)\b/;
const ZON_ONDER = /\b(?:gaat|is|ging) (?:\w+ )?de zon (?:\w+ )?onder\b|\bzonsondergang\b|\bwordt het (?:\w+ )?donker\b|\bsunset\b|\bsun (?:go|goes|going) down\b|\bsun sets?\b|\b(?:get|gets|getting) dark\b/;
const ZON_OP = /\b(?:komt|is|kwam) (?:\w+ )?de zon (?:\w+ )?op\b|\bzons(?:opkomst|opgang)\b|\bwordt het (?:\w+ )?licht\b|\bsunrise\b|\bsun (?:come|comes|coming) up\b|\bsun rises?\b|\b(?:get|gets|getting) light\b/;

const ruimtes = (huis: HouseReport | null): readonly HouseRoom[] => (huis?.etages ?? []).flatMap((e) => e.ruimtes);
const staatErin = (t: string, naam: string): boolean => gewoon(naam).length > 2 && ` ${t} `.includes(` ${gewoon(naam)} `);

/** Een vraag die bij dit bestand hoort, of null. */
export function leesHuisVraag(ruw: string, k: HuisKent, nuMs: number, tz: string): HuisVraag | null {
  const t = gewoon(ruw);
  const vraagt = isVraagzin(ruw) || (STAND.test(t) && !/\b(?:zet|doe|maak|turn|set|make) /.test(t));
  if (!vraagt && !/^(?:hoe laat|wanneer|what time|when|tot hoe laat|verwarm (?:je|jij)|blijft)\b/.test(t)) return null;
  const toen = TOEN.test(t);
  const deel = deelIn(t, nuMs, tz);

  // "Waarom verbruikten we gisteren zoveel": wat er toen naartoe ging. Eén apparaat heeft zijn eigen antwoord.
  if (WAAROM.test(t) && VERBRUIK.test(t) && !/\b(?:gas|water)\b/.test(t)) {
    const periode = periodeIn(t);
    if (periode) return { soort: 'waaromVerbruik', periode };
  }

  const lang = [...k.buiten].sort((a, b) => b.naam.length - a.naam.length);
  const buiten = LICHT.test(t) ? undefined : lang.find((r) => staatErin(t, r.naam));
  if (buiten && !/\b(?:hoe|waar|how|where) (?:zet|stel|kan|kun|teken|verwarm|maak|werkt|do|can)\b/.test(t)) {
    if (deel && toen) return { soort: 'toen', ruimte: buiten.id, naam: buiten.naam, buiten: true, wanneer: deel };
    if (VERWARM.test(t) || (AAN.test(t) || UIT.test(t)) && !OPENING.test(t)) return { soort: 'buitenNu', ruimte: buiten.id };
  }
  if (toen && deel && /\b(?:buiten|outside|outdoors)\b/.test(t) && VERWARM.test(t)) return { soort: 'toen', ruimte: null, naam: '', buiten: true, wanneer: deel };

  // De ruimte en het apparaat bij hun eigen naam.
  const alle = ruimtes(k.huis);
  const zone = kamerIn(k.config, t);
  const kamer = [...alle].sort((a, b) => b.naam.length - a.naam.length).find((r) => staatErin(t, r.naam)) ?? (zone == null ? undefined : alle.find((r) => r.zoneId === zone));
  // Een kamer met alleen een meter: het logboek weet hoe warm die was.
  if (kamer && kamer.zoneId == null && zone == null && toen && deel && VERWARM.test(t) && !LICHT.test(t)) return { soort: 'toen', ruimte: kamer.id, naam: kamer.naam, buiten: false, wanneer: deel };
  const dingen = alle.flatMap((r) => r.apparaten).filter((a) => a.soort === 'licht' || a.soort === 'screen' || a.opening);
  // "Keuken" is de kamer, ook als er een lamp zo heet.
  const ding = [...dingen].sort((a, b) => b.naam.length - a.naam.length).find((a) => staatErin(t, a.naam) && !alle.some((r) => gewoon(r.naam) === gewoon(a.naam)) && !/^(?:screens?|licht|lamp)$/.test(gewoon(a.naam)));
  const wat = ding ? (ding.soort === 'licht' ? 'licht' : ding.soort === 'screen' ? 'screen' : 'opening') : LICHT.test(t) ? 'licht' : SCREEN.test(t) ? 'screen' : OPENING.test(t) ? 'opening' : null;
  if (wat && toen && /\b(?:aan|uit|open|dicht|omlaag|omhoog|on|off|closed?|down|up)\b/.test(t)) return { soort: 'nietBewaard' };
  if (wat && !toen && /^(?:en |and )?(?:(?:hoe laat|wanneer|what time|when)\b.*\b(?:gaan|gaat|go|goes|will|do|does)|gaat|gaan|will)\b/.test(t) && (AAN.test(t) || UIT.test(t))) return { soort: 'gepland' };
  if (wat && !toen && !NIET_NU.test(t) && STAND.test(t) && (AAN.test(t) || UIT.test(t))) {
    return { soort: 'stand', wat, kamer: ding ? null : (kamer?.id ?? null), id: ding?.id ?? null, vraagt: /^(?:en |and )?(?:welke|which)\b/.test(t) && UIT.test(t) ? 'uit' : 'aan', vreemd: ding ? null : (/\b(?!voordeur|achterdeur|garagedeur)\w{3,}(?:lamp|raam)\b|\b(?:voor|achter|garage|schuif|balkon|tuin)deur\b/.exec(t)?.[0] ?? null) };
  }
  if (!toen && /\b(?:hoe vochtig|luchtvochtigheid|vochtigheid|humid|humidity|te vochtig)\b/.test(t) && !/\b(?:buiten|outside|betekent|means?)\b/.test(t)) return { soort: 'vocht', kamer: kamer?.id ?? null };

  if (/^(?:en |and )?(?:hoe laat|wanneer|what time|when|is)\b/.test(t) && !SCREEN.test(t) && !LICHT.test(t.replace(/\bwordt het (?:\w+ )?licht\b/, ''))) {
    const zon = ZON_ONDER.test(t) ? 'onder' : ZON_OP.test(t) ? 'op' : null;
    if (zon) return { soort: 'zon', zon, morgen: /\b(?:morgen|tomorrow)\b/.test(t) };
  }
  return null;
}

export interface HuisAntwoord {
  readonly antwoord: string;
  readonly feiten: readonly Fact[];
}

/** Wat er brandt, dicht of open is, zoals het huis het nu ziet; en hoe vochtig het is. */
export function standAntwoord(v: Extract<HuisVraag, { soort: 'stand' | 'vocht' }>, huis: HouseReport | null, tz: string, lang: Lang): HuisAntwoord {
  const z = perTaal('huisvraag')[lang];
  const f = new Facts(lang, tz);
  const uit = (antwoord: string): HuisAntwoord => ({ antwoord, feiten: f.list });
  const alle = ruimtes(huis).filter((r) => v.kamer == null || r.id === v.kamer);
  const plek = v.kamer == null ? null : (alle[0]?.naam ?? null);
  if (v.soort === 'vocht') {
    const met = alle.filter((r) => r.vochtPct != null);
    return uit(met.length ? z.vocht(met.slice(0, 5).map((r) => ({ kamer: r.naam, pct: f.pct(`vocht.${r.id}`, r.vochtPct!) }))) : z.geenVocht(plek));
  }
  const rij = alle.flatMap((r) => r.apparaten.filter((a) => (v.id != null ? a.id === v.id : v.wat === 'licht' ? a.soort === 'licht' : v.wat === 'screen' ? a.soort === 'screen' : a.opening != null)).map((a) => ({ a, kamer: r.naam })));
  if (!rij.length) return uit(z.geen(v.wat, plek));
  if (v.vreemd) return uit(z.kenIkNiet(v.vreemd));
  // Een screen of raam: elk met zijn stand, want half dicht bestaat ook.
  if (v.wat === 'screen') return uit(z.standen(rij.slice(0, 6).map(({ a, kamer }) => ({ naam: a.naam, kamer, stand: a.stand }))));
  if (v.id != null) return uit(z.ding(rij[0]!.a.naam, rij[0]!.kamer, v.wat === 'licht' ? (rij[0]!.a.aan ? 'aan' : 'uit') : rij[0]!.a.opening!.open ? 'open' : 'dicht'));
  const aan = rij.filter(({ a }) => (v.wat === 'licht' ? a.aan : a.opening!.open));
  const weg = (code: string) => code === 'geen-verbinding' || code === 'onbekend' || code === 'meldt-niets';
  const zoek = v.wat === 'licht' && v.vraagt === 'uit' ? rij.filter((x) => !aan.includes(x) && !weg(x.a.standCode)) : aan;
  const namen = zoek.slice(0, 6).map(({ a, kamer }) => ({ naam: a.naam, kamer: plek == null ? kamer : null }));
  if (v.wat === 'licht') return uit(!zoek.length ? z.alles(v.vraagt === 'uit' ? 'aan' : 'uit', plek) : z.lampen(namen, zoek.length, v.vraagt === 'uit' ? 'uit' : 'aan', plek));
  return uit(zoek.length ? z.open(namen, zoek.length) : z.allesDicht(plek));
}

/** Hoe het in een ruimte buiten nu is, en wat er verwarmt of klaarstaat. */
export interface BuitenStaat {
  readonly naam: string;
  readonly temperatuurC: number | null;
  /** Null: er staat geen verwarming die SunArc kent. */
  readonly verwarming: { readonly soort: 'aan' | 'uit'; readonly doelC: number | null; readonly totMs: number | null } | { readonly soort: 'klaar'; readonly doelC: number; readonly wanneer: string; readonly totMs: number } | null;
}

export function buitenNuAntwoord(s: BuitenStaat, tz: string, lang: Lang): HuisAntwoord {
  const z = perTaal('huisvraag')[lang];
  const f = new Facts(lang, tz);
  const v = s.verwarming;
  const delen = [
    s.temperatuurC != null ? z.nuWarm(s.naam, f.temp('buiten.temperatuur', s.temperatuurC)) : z.nietGemeten(s.naam),
    v == null ? null
    : v.soort === 'klaar' ? z.staatKlaar(v.wanneer, f.temp('buiten.doel', v.doelC), f.time('buiten.uit', v.totMs))
    : v.soort === 'aan' ? z.staatAan(v.doelC != null ? f.temp('buiten.doel', v.doelC) : null, v.totMs != null ? f.time('buiten.uit', v.totMs) : null)
    : z.staatUit,
  ];
  return { antwoord: delen.filter(Boolean).join(' '), feiten: f.list };
}

/** Hoe warm het toen was in een kamer zonder eigen regeling, en buiten wanneer er verwarmd werd. Uit hetzelfde logboek als Vandaag. */
export function toenAntwoord(v: Extract<HuisVraag, { soort: 'toen' }>, dagen: readonly TodayReport[], beurten: readonly { readonly vanMs: number; readonly totMs: number; readonly loopt: boolean }[], tz: string, lang: Lang): HuisAntwoord {
  const z = perTaal('huisvraag')[lang];
  const t = perTaal('terugkijk')[lang];
  const f = new Facts(lang, tz);
  const w = v.wanneer;
  const heet = wanneerNaam(w, tz, lang);
  const kwartieren = (d: TodayReport) => (v.ruimte == null ? d.buitenC : d.zones.find((x) => x.zoneId === KAMER + v.ruimte)?.kwartieren) ?? [];
  const c = dagen.flatMap((d) => kwartieren(d).filter((k, i): k is number => k != null && d.vanMs + i * KWARTIER >= w.vanMs && d.vanMs + i * KWARTIER < w.totMs));
  const aan = beurten.filter((s) => s.totMs >= w.vanMs && s.vanMs <= w.totMs).sort((a, b) => a.vanMs - b.vanMs);
  if (!c.length && !aan.length) return { antwoord: t.geenGegevens(heet), feiten: [] };
  const tijd = (ms: number) => f.time('terug.tijd', ms);
  const laag = c.length ? f.temp('terug.laagst', Math.min(...c)) : '';
  const hoog = c.length ? f.temp('terug.hoogst', Math.max(...c)) : '';
  return {
    antwoord: [
      v.ruimte == null || !v.buiten ? null : aan.length ? z.verwarmde(v.naam, heet, t.tijden(aan.slice(0, 3).map((s) => ({ van: tijd(s.vanMs), tot: s.loopt ? null : tijd(s.totMs) })), aan.length - 3)) : z.verwarmdeNiet(v.naam, heet),
      !c.length ? null : v.ruimte == null ? z.buitenWas(heet, laag, hoog) : t.vanTot(heet, laag, hoog, v.naam),
    ].filter(Boolean).join(' '),
    feiten: f.list,
  };
}

/** Wanneer de zon onder- of opkomt. */
export function zonAntwoord(zon: 'op' | 'onder', ms: number | null, morgen: boolean, tz: string, lang: Lang): HuisAntwoord {
  const z = perTaal('huisvraag')[lang];
  if (ms == null) return { antwoord: z.zonOnbekend, feiten: [] };
  const tijd = klok(ms, tz);
  return { antwoord: z.zon(zon, tijd, morgen), feiten: [{ bron: 'zon.tijd', tekst: tijd }] };
}

/** Waar de stroom naartoe ging, met de periode ervoor erbij; waarom het meer was, volgt daaruit of blijft eerlijk open. */
export function waaromVerbruikAntwoord(periode: Periode, c: PeriodeCijfers | 'toekomst' | null, eerder: PeriodeCijfers | 'toekomst' | null, tz: string, lang: Lang): HuisAntwoord {
  const z = perTaal('huisvraag')[lang];
  const v = perTaal('vraag')[lang];
  const f = new Facts(lang, tz);
  const uit = (antwoord: string): HuisAntwoord => ({ antwoord, feiten: f.list });
  if (c === 'toekomst') return uit(v.periodeToekomst);
  if (c == null || !c.rapport.heeft.net) return uit(v.verbruikOnbekend);
  const { maanden } = perTaal('opbrengst')[lang];
  const terug = 'terug' in periode ? periode.terug : null;
  const heet = (p: PeriodeCijfers, n: number | null): string => {
    if (periode.soort === 'maand') return v.inPeriode(maanden[Number(p.datum.split('-')[1]) - 1]!);
    const naam = n == null ? undefined : (periode.soort === 'dag' ? v.dagNaam : periode.soort === 'week' ? v.weekNaam : v.jaarNaam)[n];
    return naam ?? (n == null ? v.inPeriode(p.datum.slice(0, 4)) : z.ervoor[periode.soort]);
  };
  const wh = (bron: string, kwh: number) => f.energy(`periode.${bron}`, kwh * 1000);
  const delen = [v.periodeStroom(heet(c, terug), wh('verbruikKwh', c.rapport.stroom.verbruikKwh), c.loopt)];
  // Een periode die nog loopt, is niet eerlijk te vergelijken.
  if (!c.loopt && eerder != null && eerder !== 'toekomst' && eerder.rapport.heeft.net && !eerder.rapport.dekking && eerder.rapport.stroom.verbruikKwh > 0) delen.push(z.eerder(heet(eerder, terug == null ? null : terug + 1), wh('eerderKwh', eerder.rapport.stroom.verbruikKwh)));
  const top = (c.rapport.apparaten ?? []).filter((a) => !a.rest && a.kwh >= 0.1).sort((a, b) => b.kwh - a.kwh).slice(0, 3);
  delen.push(top.length ? z.meeste(top.map((a) => ({ naam: a.naam, kwh: f.energy(`apparaat.${a.id}`, a.kwh * 1000) }))) : z.geenMeters);
  return uit(delen.join(' '));
}
