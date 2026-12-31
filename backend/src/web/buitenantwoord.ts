/**
 * Het antwoord van de assistent op een zin over een ruimte buiten (besluit 432):
 * wat hij doet, wanneer het warm is, en wat de pagina naar `api/hand` stuurt.
 */
import { dagIn, opmaak } from '../core/opmaak.js';
import { perTaal } from '../taal/index.js';
import type { Lang } from './assistant-types.js';
import type { Over, Stap } from './brein.js';
import { BUITEN_MAX_MS, type BuitenKlimaat, type BuitenPlan, VOORUIT_MS } from './buitenklimaat.js';
import { hoeLaatKeuzes, leesBuitenZin } from './buitenzin.js';
import { klok } from './klimaatbrug.js';

const UUR = 3_600_000;
const KWARTIER = UUR / 4;

export interface BuitenAntwoord {
  readonly body: { readonly antwoord: string; readonly opdracht?: Stap; readonly gedaan?: readonly { readonly soort: string; readonly waarde: string; readonly uitleg: string }[]; readonly keuze?: readonly { readonly label: string; readonly tekst: string }[] };
  readonly terug: readonly Stap[] | null;
  /** Wat er nu klaarstaat of verwarmt, voor een aanpassing in de volgende zin (besluit 445). */
  readonly over?: Over | null;
}

/** Wat er klaar moet staan: het doel, wanneer, en tot hoe laat. */
export interface BuitenWens {
  readonly doelC: number;
  readonly voor: string | null;
  /** Null: nu meteen. */
  readonly klaarMs: number | null;
  readonly uitMs: number;
  /** Het eind dat iemand zelf noemde, ook als het later is dan mag. */
  readonly gevraagdMs: number | null;
  /** Ook als het te veel is voor de hoofdzekering (besluit 450). */
  readonly toch?: boolean;
}

/** De zin en de opdracht bij een wens: klaar om een tijd, of nu aan. Ook voor het aanpassen van wat er al staat. */
export async function buitenWens(b: BuitenKlimaat, ruimte: { readonly naam: string; readonly apparaat: string }, w: BuitenWens, nuMs: number, tz: string, lang: Lang, was: Record<string, unknown> | null): Promise<BuitenAntwoord> {
  const z = perTaal('buiten')[lang];
  const id = ruimte.apparaat;
  const s = b.toestand(id);
  const graad = z.zitGraad;
  const om = (ms: number) => klok(ms, tz);
  const min = Number(s?.attributes['min_temp'] ?? 10);
  const max = Number(s?.attributes['max_temp'] ?? 25);
  if (w.doelC < min || w.doelC > max) return { body: { antwoord: z.zitBereik(ruimte.naam, graad(min), graad(max)) }, terug: null };
  const met = { id, doelC: w.doelC, ...(w.voor ? { voorinstelling: w.voor } : {}) };
  // Gaat het eerder uit dan iemand vroeg, dan hoort die ook waarom.
  const eerder = (uitMs: number): string => (w.gevraagdMs != null && uitMs < w.gevraagdMs ? ` ${z.zitMax(BUITEN_MAX_MS / 3_600_000)}` : '');
  const doe = (antwoord: string, body: Record<string, unknown>): BuitenAntwoord => ({
    body: { antwoord, opdracht: { pad: 'api/hand', body }, gedaan: [{ soort: 'klimaat', waarde: graad(w.doelC), uitleg: ruimte.naam }] },
    terug: was ? [{ pad: 'api/hand', body: { id, ...was } }] : null,
    over: { soort: 'buiten', id, gevraagdMs: w.gevraagdMs },
  });
  if (w.klaarMs == null) {
    // Past het niet bij de hoofdzekering (besluit 450), dan eerst vragen; "toch" is het antwoord daarop.
    const st = w.toch ? null : b.stroom(id, w.voor);
    if (st?.past === false) {
      const watt = (x: number) => `${Math.round(x).toLocaleString(z.zitDag)} W`;
      return { body: { antwoord: z.zitZwaar(ruimte.naam, watt(st.straksW!), watt(st.kanW!)), keuze: [z.zitToch(ruimte.naam, w.doelC, w.voor, om(w.uitMs)), { label: z.bedoelNee, tekst: z.bedoelNeeZin }] }, terug: null };
    }
    const uit = await b.schat(id, w.doelC, w.voor, w.uitMs, null);
    const uitMs = uit?.uitMs ?? w.uitMs;
    return doe(z.zitNu(ruimte.naam, graad(w.doelC), uit?.klaarMs && !uit.alWarm ? om(uit.klaarMs) : null, om(uitMs)) + eerder(uitMs), { ...met, totMs: w.uitMs });
  }
  if (w.klaarMs > nuMs + VOORUIT_MS) return { body: { antwoord: z.zitVer }, terug: null };
  const uit = await b.schat(id, w.doelC, w.voor, w.uitMs, w.klaarMs);
  const dag = dagIn(w.klaarMs, tz);
  const wanneer = dag === dagIn(nuMs, tz) ? z.vandaag(om(w.klaarMs)) : dag === dagIn(nuMs + 24 * 3_600_000, tz) ? z.morgen(om(w.klaarMs)) : z.dag(opmaak(z.zitDag, { timeZone: tz, weekday: 'long' }).format(new Date(w.klaarMs)), om(w.klaarMs));
  // Later uit kan soms wel, als het ook later warm mag zijn: dan begint hij later, en blijven het zes uur.
  const tot = w.gevraagdMs;
  let straks: number | null = null;
  if (uit && tot != null && uit.uitMs < tot) {
    const eerst = Math.ceil((w.klaarMs + tot - uit.uitMs) / KWARTIER) * KWARTIER;
    for (let ms = eerst; straks == null && ms <= Math.min(eerst + 3 * KWARTIER, tot - UUR); ms += KWARTIER) {
      const s = await b.schat(id, w.doelC, w.voor, tot, ms);
      if (s?.haalt && s.uitMs >= tot) straks = ms;
    }
  }
  const antwoord = uit && !uit.haalt ? z.zitLaat(ruimte.naam, graad(w.doelC), wanneer, om(uit.uitMs)) : z.zitKlaar(ruimte.naam, graad(w.doelC), wanneer, om(uit?.beginMs ?? w.klaarMs), om(uit?.uitMs ?? w.uitMs));
  // Ook als niemand een eind noemde: hij gaat dan eerder uit dan de drie uur die gewoon zijn, en dat hoor je.
  const waarom = uit?.ingekort && tot == null ? ` ${z.zitMax(BUITEN_MAX_MS / UUR)}` : eerder(uit?.uitMs ?? w.uitMs);
  const r = doe(antwoord + waarom + (straks != null ? ` ${z.zitLater(om(straks), om(tot!))}` : ''), { ...met, klaarMs: w.klaarMs, totMs: w.uitMs });
  return straks == null ? r : { ...r, body: { ...r.body, keuze: [z.zitLaterKeuze(ruimte.naam, om(straks), om(tot!))] } };
}

/** Zoals het klaarstond, voor "doe maar terug". */
export const zoalsPlan = (p: BuitenPlan): Record<string, unknown> => ({ doelC: p.doelC, klaarMs: p.klaarMs, totMs: p.uitMs, ...(p.voor ? { voorinstelling: p.voor } : {}) });

/** De ruimtes buiten met een kachel die SunArc aan en uit mag zetten. */
export function buitenRuimtes(b: BuitenKlimaat): { id: string; naam: string; apparaat: string; keuzes: string[] }[] {
  return b.ruimtes().flatMap((r) => {
    const k = r.klimaat.find((x) => b.magHand(x.id));
    const keuzes = k ? b.toestand(k.id)?.attributes['preset_modes'] : null;
    return k ? [{ id: r.id, naam: r.naam, apparaat: k.id, keuzes: (Array.isArray(keuzes) ? keuzes : []).filter((x): x is string => typeof x === 'string') }] : [];
  });
}

/** Zonder doel in de zin: wat er het laatst stond, en anders gewoon een warme kamer. */
const GEWOON_C = 20;

export async function buitenAntwoord(b: BuitenKlimaat, tekst: string, nuMs: number, tz: string, lang: Lang, licht: (naam: string) => boolean = () => false, welke = false): Promise<BuitenAntwoord | null> {
  await b.klaar();
  const kan = buitenRuimtes(b).map((r) => ({ ...r, licht: licht(r.naam) }));
  const zin = leesBuitenZin(tekst, kan, nuMs, tz);
  const ruimte = zin && kan.find((r) => r.id === zin.kamer);
  if (!zin || !ruimte) return null;
  const z = perTaal('buiten')[lang];
  const id = ruimte.apparaat;
  const s = b.toestand(id);
  const plan = b.plan(id);
  const aan = s != null && s.state !== 'off';
  // Het licht of de verwarming: pas vragen als de lampen de zin zelf niet begrepen.
  if (zin.soort === 'welke') return welke ? { body: { antwoord: z.zitWelke(ruimte.naam, zin.aan), keuze: z.zitWelkeKeuzes(ruimte.naam, zin.aan) }, terug: null } : null;
  const alleen = (antwoord: string): BuitenAntwoord => ({ body: { antwoord }, terug: null });
  const doe = (antwoord: string, body: Record<string, unknown>, waarde: string, terug: Record<string, unknown> | null): BuitenAntwoord => ({
    body: { antwoord, opdracht: { pad: 'api/hand', body: { id, ...body } }, gedaan: [{ soort: 'klimaat', waarde, uitleg: ruimte.naam }] },
    terug: terug ? [{ pad: 'api/hand', body: { id, ...terug } }] : null,
  });

  if (zin.soort === 'zeker') return { body: { antwoord: z.zitZeker(ruimte.naam), keuze: [{ label: z.bedoelJa, tekst: z.zitZin(ruimte.naam, null, z.zitKeuzes[0]!.zin) }, { label: z.bedoelNee, tekst: z.bedoelNeeZin }] }, terug: null };
  if (zin.soort === 'hoelaat') {
    const uur = Number(opmaak('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date(nuMs)));
    return { body: { antwoord: z.zitHoeLaat(ruimte.naam), keuze: hoeLaatKeuzes(ruimte.naam, zin.doelC, uur, lang) }, terug: null };
  }
  if (zin.soort === 'weg' || zin.soort === 'uit') {
    // Aan: uit. Staat het klaar voor later: dan gaat dat eraf, en wat nu aan is blijft aan.
    const later = plan != null && plan.begonnenMs == null;
    if (aan && !(zin.soort === 'weg' && later)) return doe(z.zitUit(ruimte.naam), { uit: true }, z.uit, null);
    if (!plan) return alleen(z.zitNiets(ruimte.naam));
    return doe(z.zitWeg(ruimte.naam), { planWeg: true }, z.uit, zoalsPlan(plan));
  }

  const max = Number(s?.attributes['max_temp'] ?? 25);
  const laatst = Number(s?.attributes['temperature']);
  const doelC = zin.doelC ?? (Number.isFinite(laatst) && laatst >= 15 ? laatst : Math.min(max, GEWOON_C));
  const nuKeuze = s?.attributes['preset_mode'];
  const voor = zin.voor ?? (typeof nuKeuze === 'string' && ruimte.keuzes.includes(nuKeuze) ? nuKeuze : null);
  // Iets dat al klaarstond, komt terug bij "doe maar terug".
  const was = zin.soort === 'nu' ? (aan ? null : { uit: true }) : plan && plan.begonnenMs == null ? zoalsPlan(plan) : { planWeg: true };
  return buitenWens(b, ruimte, { doelC, voor, klaarMs: zin.soort === 'nu' ? null : zin.klaarMs, uitMs: zin.uitMs, gevraagdMs: zin.gevraagdMs, toch: /\b(?:toch|anyway)\b/i.test(tekst) }, nuMs, tz, lang, was);
}
