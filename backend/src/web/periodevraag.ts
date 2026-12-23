/**
 * Vragen over een periode (aanvulling besluit 434): "hoeveel stroom is er vorige
 * maand gebruikt", "wat kostte het gas in november", "hoeveel wekten de panelen
 * gisteren op". Welke periode en waarover, uit een zin die al klein geschreven
 * en zonder leestekens is. De cijfers komen uit het rapport van Energie.
 */
import { perTaal } from '../taal/index.js';
import type { Lang, PeriodeCijfers } from './assistant-types.js';
import type { PeriodKind } from './yield.js';

/** `terug` telt terug vanaf nu: 0 is deze, 1 de vorige. Een maand bij naam heeft een nummer, en soms een jaar. */
export type Periode =
  | { readonly soort: PeriodKind; readonly terug: number }
  | { readonly soort: 'maand'; readonly maand: number; readonly jaar: number | 'vorig' | null }
  | { readonly soort: 'jaar'; readonly jaar: number };

export type PeriodeWat = 'stroom' | 'gas' | 'zon' | 'terug' | 'kosten';

export interface PeriodeVraag {
  readonly wat: PeriodeWat;
  readonly periode: Periode;
}

const MAANDEN: readonly (readonly string[])[] = [
  ['januari', 'january'], ['februari', 'february'], ['maart', 'march'], ['april'], ['mei', 'may'], ['juni', 'june'],
  ['juli', 'july'], ['augustus', 'august'], ['september'], ['oktober', 'october'], ['november'], ['december'],
];
const VORIGE = '(?:vorige|vorig|afgelopen|laatste|last|previous)';
const DEZE = '(?:deze|dit|this)';
/** Een maand telt alleen na zo'n woord: "may" en "march" zijn in het Engels ook gewone woorden. */
const VOOR_MAAND = '(?:in|van|voor|over|tijdens|for|of|during|vorige|vorig|afgelopen|last|deze|this)';

/** De periode in de zin, of null zonder periode. */
export function periodeIn(tekst: string): Periode | null {
  const heeft = (re: string) => new RegExp(`\\b${re}\\b`).test(tekst);
  if (heeft('(?:eergisteren|day before yesterday)')) return { soort: 'dag', terug: 2 };
  if (heeft('(?:gisteren|yesterday)')) return { soort: 'dag', terug: 1 };
  const jaar = tekst.match(/\b20\d\d\b/)?.[0];
  for (const [i, namen] of MAANDEN.entries()) {
    if (!heeft(`${VOOR_MAAND} (?:de maand )?(?:${namen.join('|')})`)) continue;
    return { soort: 'maand', maand: i + 1, jaar: jaar ? Number(jaar) : heeft('(?:vorig jaar|last year)') ? 'vorig' : null };
  }
  for (const [soort, woord] of [['week', 'week'], ['maand', '(?:maand|month)'], ['jaar', '(?:jaar|year)']] as const) {
    if (heeft(`${VORIGE} ${woord}`)) return { soort, terug: 1 };
    if (heeft(`${DEZE} ${woord}`)) return { soort, terug: 0 };
  }
  if (jaar && heeft(`(?:in|van|over|for|of|during) (?:heel )?${jaar}`)) return { soort: 'jaar', jaar: Number(jaar) };
  if (heeft('(?:vandaag|today)')) return { soort: 'dag', terug: 0 };
  return null;
}

const VRAAGT = /^(?:hoeveel|hoe hoog|hoe veel|wat|how much|how many|what)\b|\b(?:verbruik|\w+verbruik|opbrengst|kosten|usage|consumption)\b/;
/** Eén apparaat of een deel van de dag: daar gaat het rapport van het huis niet over. */
const NIET_HET_HUIS = /\b(?:water|\w*meeste|\w*minste|most|least|vannacht|nachts?|sluip\w*|auto|autos|laadpaal|car|charger|airco\w*|warmtepomp|heat pump|boiler|jacuzzi|wasmachine|vaatwasser|vaatwasmachine|droger|wasdroger|washing machine|washer|dishwasher|dryer|lamp\w*|licht\w*|tv|per kwh|graden|degrees|betekent|means?)\b/;
const VERWARMING = /\b(?:verwarming|kachel|cv|ketel|heating|heater)\b/;

/** Waar de vraag over gaat en over welke periode, of null als het iets anders is. */
export function periodeVraag(tekst: string): PeriodeVraag | null {
  if (!VRAAGT.test(tekst) || NIET_HET_HUIS.test(tekst)) return null;
  const periode = periodeIn(tekst);
  if (periode == null) return null;
  const wat = watIn(tekst);
  if (wat == null || (wat !== 'gas' && VERWARMING.test(tekst))) return null;
  // Stroom en zon van vandaag hebben hun eigen antwoord, met wat het huis nu doet en wat er nog verwacht wordt.
  if (periode.soort === 'dag' && 'terug' in periode && periode.terug === 0 && wat !== 'gas') return null;
  // Wat deze maand kost, zegt het gewone antwoord al, met wat elk apparaat kostte.
  if (wat === 'kosten' && periode.soort === 'maand' && 'terug' in periode && periode.terug === 0) return null;
  return { wat, periode };
}

function watIn(tekst: string): PeriodeWat | null {
  if (/\b(?:kost\w*|betaal\w*|betalen|rekening|euro|geld|cost\w*|pay|paid|bill|money|spend|spent)\b/.test(tekst)) return 'kosten';
  if (/\b(?:terug ?(?:gelever\w*|lever\w*|gegaan)|terug naar het net|export\w*|fed (?:back|in)|sent back|back to the grid)\b/.test(tekst)) return 'terug';
  if (/\b(?:zon|zonnestroom|zonne ?energie|zonnepanelen|panelen|opgewekt|opwek\w*|wekten|opgebracht|opbrengst|opgeleverd|solar|panels|generated?|produced?)\b/.test(tekst)) return 'zon';
  if (/\b(?:gas|gasverbruik)\b/.test(tekst)) return 'gas';
  if (/\b(?:stroom|elektriciteit|energie|kwh|kilowattuur|\w*verbruik\w*|gebruik\w*|electricity|energy|power|used?|using|usage|consum\w*)\b/.test(tekst)) return 'stroom';
  return null;
}

/** Welke soort en datum het rapport van Energie moet hebben; null voor een periode die nog moet komen. */
export function periodeDatum(p: Periode, nu: { readonly y: number; readonly m: number; readonly d: number }): { readonly soort: PeriodKind; readonly datum: string } | null {
  const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  if ('maand' in p) {
    // Zonder jaar de laatste keer dat die maand er was.
    const jaar = p.jaar === 'vorig' ? nu.y - 1 : (p.jaar ?? (p.maand > nu.m ? nu.y - 1 : nu.y));
    return jaar > nu.y || (jaar === nu.y && p.maand > nu.m) ? null : { soort: 'maand', datum: iso(jaar, p.maand, 1) };
  }
  if ('jaar' in p) return p.jaar > nu.y ? null : { soort: 'jaar', datum: iso(p.jaar, 1, 1) };
  if (p.soort === 'dag') return { soort: 'dag', datum: iso(nu.y, nu.m, nu.d - p.terug) };
  if (p.soort === 'week') return { soort: 'week', datum: iso(nu.y, nu.m, nu.d - 7 * p.terug) };
  if (p.soort === 'maand') return { soort: 'maand', datum: iso(nu.y, nu.m - p.terug, 1) };
  return { soort: 'jaar', datum: iso(nu.y - p.terug, 1, 1) };
}

/** Wat het antwoord aan feiten vastlegt: elk getal met zijn bron. */
interface Feiten {
  energy(bron: string, wh: number): string;
  gas(bron: string, m3: number): string;
  euro(bron: string, n: number): string;
  datum(bron: string, tekst: string): string;
}

/** Het antwoord op een vraag over een periode. */
export function overPeriode(v: PeriodeVraag, c: PeriodeCijfers | 'toekomst' | null | undefined, f: Feiten, lang: Lang): string {
  const z = perTaal('vraag')[lang];
  const { maanden } = perTaal('opbrengst')[lang];
  if (c === 'toekomst') return z.periodeToekomst;
  if (c == null) return z.verbruikOnbekend;
  const r = c.rapport;
  const [jaar, maand] = c.datum.split('-').map(Number) as [number, number];
  const p = v.periode;
  let w: string;
  if (p.soort === 'maand') {
    const naam = maanden[maand - 1]!;
    w = z.inPeriode(jaar === c.ditJaar ? naam : f.datum('periode', `${naam} ${jaar}`));
  } else if ('jaar' in p) w = jaar === c.ditJaar ? z.jaarNaam[0]! : z.inPeriode(f.datum('periode', String(jaar)));
  else w = (p.soort === 'dag' ? z.dagNaam : p.soort === 'week' ? z.weekNaam : z.jaarNaam)[p.terug]!;
  const wh = (bron: string, kwh: number) => f.energy(`periode.${bron}`, kwh * 1000);

  if (v.wat === 'zon' ? r.zon == null : v.wat === 'gas' ? r.gas == null : !r.heeft.net) return v.wat === 'zon' ? z.geenZonmeter : v.wat === 'gas' ? z.geenGasmeter : z.verbruikOnbekend;
  if (r.stroom.verbruikKwh === 0 && r.stroom.terugKwh === 0 && !(r.zon?.opgewektKwh) && !(r.gas?.m3)) return z.periodeNiets(w);

  const uit: string[] = [];
  if (v.wat === 'stroom') {
    uit.push(z.periodeStroom(w, wh('verbruikKwh', r.stroom.verbruikKwh), c.loopt));
    if (r.stroom.eigenZonKwh >= 0.1) uit.push(z.periodeEigen(wh('eigenZonKwh', r.stroom.eigenZonKwh)));
  } else if (v.wat === 'gas') uit.push(z.periodeGas(w, f.gas('periode.gasM3', r.gas!.m3), c.loopt));
  else if (v.wat === 'zon' && r.zon!.opgewektKwh < 0.05) uit.push(z.periodeGeenZon(w));
  else if (v.wat === 'zon') {
    uit.push(z.periodeZon(w, wh('opgewektKwh', r.zon!.opgewektKwh), c.loopt));
    // Zonder slimme meter is wat je zelf gebruikte geschat: dan alleen de opbrengst.
    if (!r.geschat && r.zon!.zelfKwh >= 0.1) uit.push(z.periodeZelf(wh('zelfKwh', r.zon!.zelfKwh)));
  } else if (v.wat === 'terug' && r.stroom.terugKwh < 0.05) uit.push(z.periodeNietsTerug(w));
  else if (v.wat === 'terug') uit.push(z.periodeTerug(w, wh('terugKwh', r.stroom.terugKwh), c.loopt));
  else {
    const som = (soorten: readonly string[]) => {
      const regels = r.kosten.regels.filter((x) => soorten.includes(x.soort));
      return regels.length === 0 || regels.some((x) => x.euro == null && x.soort !== 'terug') ? null : regels.reduce((t, x) => t + (x.euro ?? 0), 0);
    };
    const stroom = som(['stroom', 'normaal', 'dal', 'terug', 'terug-na']);
    const gas = r.heeft.gas ? som(['gas']) : null;
    if (stroom == null && gas == null) return z.geenPrijzen;
    uit.push(z.periodeKosten(w, stroom != null ? f.euro('periode.stroomEuro', stroom) : null, gas != null ? f.euro('periode.gasEuro', gas) : null, stroom != null && r.stroom.terugKwh >= 0.5, c.loopt));
    const los = (stroom ?? 0) + (gas ?? 0);
    if (r.kosten.totaal != null && r.kosten.totaal > los + 0.5) uit.push(z.metVast(f.euro('periode.totaalEuro', r.kosten.totaal)));
  }
  if (r.dekking) {
    const [, m, d] = r.dekking.vanaf.split('-').map(Number) as [number, number, number];
    uit.push(z.periodeVanaf(f.datum('periode.vanaf', `${d} ${maanden[m - 1]}`)));
  }
  return uit.join(' ');
}
