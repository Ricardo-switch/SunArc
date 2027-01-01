/*
 * De integratie van het voorbeeldhuis: wat SunArc Link in een echt Home
 * Assistant doet, maar dan nagemaakt. Hij vraagt steeds het teken van leven,
 * zegt dat hij de weg terug heeft bewaard, en dat SunArc de kamers regelt die
 * de bezoeker aanzette. Zo werkt Automatisch regelen in het voorbeeld met
 * dezelfde regels als in een echt huis: zonder dit antwoord stuurt SunArc niets.
 *
 * Het vangnet grijpt hier nooit in, want dit proces is er of het is er niet.
 */

import type { IntegratieStand, ProefUitkomst, Teken, TekenAntwoord } from '../web/teken.js';

/** Zo vaak vraagt hij het opnieuw. Kort, zodat ook na een sprong met de dagschuif het contact meteen terug is. */
const VRAAG_MS = 1_000;
/** Zo lang duurt een proef met het vangnet. */
const PROEF_MS = 2_000;

/** De kamers die SunArc nu regelt; het nagemaakte Home Assistant houdt zelf zijn handen van die apparaten af. */
let volger: (kamers: readonly string[]) => void = () => {};
export function volgKamers(f: typeof volger): void {
  volger = f;
}

/** Praat met SunArc zolang dit proces draait. Geeft een functie terug om te stoppen. */
export function doeMee(teken: Pick<Teken, 'vraag'>, wachtMs = VRAAG_MS): () => void {
  const weg = new AbortController();
  let bevestigd: string | null = null;
  let regelt: readonly string[] = [];
  const proeven = new Map<string, number>();
  let proef: ProefUitkomst | null = null;
  void (async () => {
    while (!weg.signal.aborted) {
      const integratie: IntegratieStand = { vangnet: 'goed', regelt, stop: false, proef };
      const a: TekenAntwoord | null = await teken.vraag({ gezien: null, bevestigd, wachtMs: 0, meekijken: [], integratie }, weg.signal).catch(() => null);
      if (a) {
        bevestigd = a.plan?.nr ?? null;
        regelt = (a.regelen?.kamers ?? []).filter((k) => k.aan).map((k) => k.id);
        volger(regelt);
        const vraag = a.regelen?.proef?.id ?? null;
        // De tijd van de machine: de klok van het voorbeeld kan springen.
        if (vraag && !proeven.has(vraag)) proeven.set(vraag, performance.now() + PROEF_MS);
        if (vraag && performance.now() >= proeven.get(vraag)!) proef = { id: vraag, goed: true, mislukt: [] };
      }
      await new Promise((r) => setTimeout(r, wachtMs).unref());
    }
  })();
  return () => weg.abort();
}
