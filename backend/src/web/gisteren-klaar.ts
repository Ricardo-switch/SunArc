/**
 * Zet het rapport van gisteren op de achtergrond klaar, zodat niemand erop wacht.
 *
 * Het rekenen duurt op een harde schijf één seconde, maar het logboek van een
 * hele dag voor het eerst lezen duurde er 13 (4,8 MB, de tweede keer 5 ms;
 * besluit 71). De dienst antwoordt ondertussen gewoon. Alleen wie Gisteren
 * opent, wachtte. Het logboek zelf blijft zoals het is: het is het bewijs van
 * de wintertest.
 *
 * Een minuut na de start, en daarna één keer per dag. Niet meteen om
 * middernacht: het rapport verandert de rest van de dag niet meer, en een regel
 * die net te laat geschreven werd, hoort er nog bij.
 */

import { startOfLocalDay } from './today.js';

const NA_START_MS = 60_000;
const ELKE_MS = 5 * 60_000;
const NA_MIDDERNACHT_MS = 10 * 60_000;

export interface GisterenKlaar {
  /** De tijdzone van het huis, of null zolang er nog geen huis is. */
  readonly tijdzone: () => string | null;
  /** Maakt het rapport, dat daarna bewaard blijft; null als er nog niets te maken is. */
  readonly maak: () => Promise<unknown>;
  readonly meld?: (tekst: string) => void;
}

/** Begint, en geeft terug hoe het stopt. */
export function houdGisterenKlaar(o: GisterenKlaar): () => void {
  let klaarVoor: number | null = null;
  let bezig = false;
  const kijk = async () => {
    const tz = o.tijdzone();
    const nu = Date.now();
    if (bezig || tz == null) return;
    const dag = startOfLocalDay(nu, tz);
    if (klaarVoor === dag || nu - dag < NA_MIDDERNACHT_MS) return;
    bezig = true;
    try {
      if ((await o.maak()) == null) return;
      klaarVoor = dag;
      (o.meld ?? console.log)(`Gisteren staat klaar, in ${((Date.now() - nu) / 1000).toFixed(1)} seconden`);
    } catch {
      // De volgende keer opnieuw; wie Gisteren opent, krijgt de fout dan zelf te zien.
    } finally {
      bezig = false;
    }
  };
  let elke: NodeJS.Timeout | null = null;
  const eerst = setTimeout(() => {
    void kijk();
    elke = setInterval(() => void kijk(), ELKE_MS);
    elke.unref?.();
  }, NA_START_MS);
  eerst.unref?.();
  return () => {
    clearTimeout(eerst);
    if (elke) clearInterval(elke);
  };
}
