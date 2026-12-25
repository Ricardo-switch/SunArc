/**
 * Het antwoord van de assistent op een zin over een ruimte buiten (besluit 432):
 * wat hij doet, wanneer het warm is, en wat de pagina naar `api/hand` stuurt.
 */
import { dagIn, opmaak } from '../core/opmaak.js';
import { perTaal } from '../taal/index.js';
import type { Lang } from './assistant-types.js';
import type { Stap } from './brein.js';
import { BUITEN_MAX_MS, type BuitenKlimaat, VOORUIT_MS } from './buitenklimaat.js';
import { hoeLaatKeuzes, leesBuitenZin } from './buitenzin.js';
import { klok } from './klimaatbrug.js';

export interface BuitenAntwoord {
  readonly body: { readonly antwoord: string; readonly opdracht?: Stap; readonly gedaan?: readonly { readonly soort: string; readonly waarde: string; readonly uitleg: string }[]; readonly keuze?: readonly { readonly label: string; readonly tekst: string }[] };
  readonly terug: readonly Stap[] | null;
}

/** Zonder doel in de zin: wat er het laatst stond, en anders gewoon een warme kamer. */
const GEWOON_C = 20;

export async function buitenAntwoord(b: BuitenKlimaat, tekst: string, nuMs: number, tz: string, lang: Lang, licht: (naam: string) => boolean = () => false, welke = false): Promise<BuitenAntwoord | null> {
  await b.klaar();
  const kan = b.ruimtes().flatMap((r) => {
    const k = r.klimaat.find((x) => b.magHand(x.id));
    const keuzes = k ? b.toestand(k.id)?.attributes['preset_modes'] : null;
    return k ? [{ id: r.id, naam: r.naam, licht: licht(r.naam), apparaat: k.id, keuzes: (Array.isArray(keuzes) ? keuzes : []).filter((x): x is string => typeof x === 'string') }] : [];
  });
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
  const graad = z.zitGraad;
  const doe = (antwoord: string, body: Record<string, unknown>, waarde: string, terug: Record<string, unknown> | null): BuitenAntwoord => ({
    body: { antwoord, opdracht: { pad: 'api/hand', body: { id, ...body } }, gedaan: [{ soort: 'klimaat', waarde, uitleg: ruimte.naam }] },
    terug: terug ? [{ pad: 'api/hand', body: { id, ...terug } }] : null,
  });

  if (zin.soort === 'hoelaat') {
    const uur = Number(opmaak('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date(nuMs)));
    return { body: { antwoord: z.zitHoeLaat(ruimte.naam), keuze: hoeLaatKeuzes(ruimte.naam, zin.doelC, uur, lang) }, terug: null };
  }
  if (zin.soort === 'weg' || zin.soort === 'uit') {
    // Aan: uit. Staat het klaar voor later: dan gaat dat eraf, en wat nu aan is blijft aan.
    const later = plan != null && plan.begonnenMs == null;
    if (aan && !(zin.soort === 'weg' && later)) return doe(z.zitUit(ruimte.naam), { uit: true }, z.uit, null);
    if (!plan) return alleen(z.zitNiets(ruimte.naam));
    return doe(z.zitWeg(ruimte.naam), { planWeg: true }, z.uit, { doelC: plan.doelC, klaarMs: plan.klaarMs, totMs: plan.uitMs, ...(plan.voor ? { voorinstelling: plan.voor } : {}) });
  }

  const min = Number(s?.attributes['min_temp'] ?? 10);
  const max = Number(s?.attributes['max_temp'] ?? 25);
  const laatst = Number(s?.attributes['temperature']);
  const doelC = zin.doelC ?? (Number.isFinite(laatst) && laatst >= 15 ? laatst : Math.min(max, GEWOON_C));
  if (doelC < min || doelC > max) return alleen(z.zitBereik(ruimte.naam, graad(min), graad(max)));
  const nuKeuze = s?.attributes['preset_mode'];
  const voor = zin.voor ?? (typeof nuKeuze === 'string' && ruimte.keuzes.includes(nuKeuze) ? nuKeuze : null);
  const met = { doelC, ...(voor ? { voorinstelling: voor } : {}) };
  const om = (ms: number) => klok(ms, tz);
  // Gaat het eerder uit dan iemand vroeg, dan hoort die ook waarom.
  const eerder = (uitMs: number): string => (zin.gevraagdMs != null && uitMs < zin.gevraagdMs ? ` ${z.zitMax(BUITEN_MAX_MS / 3_600_000)}` : '');
  if (zin.soort === 'nu') {
    const uit = await b.schat(id, doelC, voor, zin.uitMs, null);
    return doe(z.zitNu(ruimte.naam, graad(doelC), uit?.klaarMs && !uit.alWarm ? om(uit.klaarMs) : null, om(uit?.uitMs ?? zin.uitMs)) + eerder(uit?.uitMs ?? zin.uitMs), { ...met, totMs: zin.uitMs }, graad(doelC), aan ? null : { uit: true });
  }
  if (zin.klaarMs > nuMs + VOORUIT_MS) return alleen(z.zitVer);
  const uit = await b.schat(id, doelC, voor, zin.uitMs, zin.klaarMs);
  const dag = dagIn(zin.klaarMs, tz);
  const wanneer = dag === dagIn(nuMs, tz) ? z.vandaag(om(zin.klaarMs)) : dag === dagIn(nuMs + 24 * 3_600_000, tz) ? z.morgen(om(zin.klaarMs)) : z.dag(opmaak(z.zitDag, { timeZone: tz, weekday: 'long' }).format(new Date(zin.klaarMs)), om(zin.klaarMs));
  const antwoord = uit && !uit.haalt ? z.zitLaat(ruimte.naam, graad(doelC), wanneer, om(uit.uitMs)) : z.zitKlaar(ruimte.naam, graad(doelC), wanneer, om(uit?.beginMs ?? zin.klaarMs), om(uit?.uitMs ?? zin.uitMs));
  // Iets dat al klaarstond, komt terug bij "doe maar terug".
  const was = plan && plan.begonnenMs == null ? { doelC: plan.doelC, klaarMs: plan.klaarMs, totMs: plan.uitMs, ...(plan.voor ? { voorinstelling: plan.voor } : {}) } : { planWeg: true };
  return doe(antwoord + eerder(uit?.uitMs ?? zin.uitMs), { ...met, klaarMs: zin.klaarMs, totMs: zin.uitMs }, graad(doelC), was);
}
