/**
 * Het teken van leven voor de integratie in Home Assistant (besluit 363).
 *
 * Altijd met de sleutel van de assistent, ook voor wie al is ingelogd en ook
 * achter Home Assistant: alleen de integratie mag een plan bevestigen. De
 * sleutel staat in de kop en nooit in het adres, want dat komt in logboeken.
 * Daarom staat deze route vóór het inloggen en de rollen, en niet ertussen.
 */

import { readJson, sameOrigin, sendJson } from '../http.js';
import type { Diensten, Verzoek } from '../diensten.js';
import { leesTekenVraag } from '../teken.js';

export const TEKEN_PAD = '/api/teken';
/** Ruim genoeg voor de meekijkgegevens van één vraag. */
const MAX_VRAAG = 512 * 1024;

export async function tekenRoute(d: Diensten, v: Pick<Verzoek, 'req' | 'res' | 'method'>): Promise<void> {
  const { req, res, method } = v;
  const teken = d.options.teken;
  if (teken == null || d.options.sleutel == null) return sendJson(res, 404, { fout: 'er is hier geen teken van leven' });
  if (!d.sleutelInKop(req)) return sendJson(res, 401, { fout: 'de sleutel van de assistent hoort in de kop' });
  if (method !== 'POST') {
    res.setHeader('allow', 'POST');
    return sendJson(res, 405, { fout: 'alleen POST' });
  }
  if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return sendJson(res, 415, { fout: 'alleen JSON' });
  if (!sameOrigin(req)) return sendJson(res, 403, { fout: 'niet vanaf een andere site' });

  let vraag: ReturnType<typeof leesTekenVraag>;
  try {
    vraag = leesTekenVraag(await readJson(req, MAX_VRAAG));
  } catch (e) {
    return sendJson(res, 400, { fout: (e as Error).message });
  }
  if (vraag == null) return sendJson(res, 400, { fout: 'de vraag klopt niet' });

  const weg = new AbortController();
  const stop = () => weg.abort();
  res.on('close', stop);
  const antwoord = await teken.vraag(vraag, weg.signal);
  res.off('close', stop);
  if (weg.signal.aborted) return;
  if (antwoord == null) return sendJson(res, 503, { fout: 'SunArc stopt' });
  sendJson(res, 200, antwoord);
}
