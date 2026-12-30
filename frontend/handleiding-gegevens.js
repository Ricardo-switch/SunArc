/**
 * De handleiding als gegevens, voor de dienst (besluit 445): zo kent de assistent elk stuk, ook via Home Assistant en
 * met een taalmodel. De stukken blijven één bron: `src/hulp.js` zegt welke er zijn en waar ze horen, en
 * `kit/teksten.<taal>.js` wat erin staat. Een nieuw stuk komt hier vanzelf in mee; niemand schrijft het twee keer.
 */

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
export const TALEN = ['nl', 'en'];

/** De handleiding zoals de pagina hem leest, in één taal: dezelfde scripts, in een lege pagina waar niemand tikt. */
async function hulpIn(taal) {
  const w = { TAAL_GELADEN: taal, document: { addEventListener() {}, querySelector: () => ({}) }, location: { pathname: '/' } };
  w.window = w;
  const c = createContext(w);
  for (const n of [`kit/teksten.${taal}.js`, 'kit/taal.js', 'src/hulp.js']) runInContext(await readFile(join(here, n), 'utf-8'), c, { filename: n });
  return w;
}

/** Per taal elk stuk: waar het hoort, de kop, de tekst, de zoekwoorden en de knop erheen. */
export async function maakHandleiding() {
  const uit = { versie: 1 };
  for (const taal of TALEN) {
    const { hulp, taal: teksten } = await hulpIn(taal);
    uit[taal] = Object.keys(hulp.STUKJES).map((id) => {
      const s = hulp.stukje(id);
      return { id, plek: s.plek, href: s.href, kop: s.kop, tekst: s.tekst, zoek: teksten.t(`hulp.${id}.zoek`), label: teksten.t('hulp.naar', { waar: s.waar }) };
    });
  }
  return uit;
}
