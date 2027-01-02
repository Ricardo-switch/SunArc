/**
 * Automatisch regelen (besluit 451): GET geeft elke kamer met zijn stand en wat er nog
 * ontbreekt. POST zet een kamer aan of uit, stopt alles, gaat verder na een
 * uitval of begint de proef met het vangnet.
 *
 * Stoppen en een eigen bijstelling teruggeven mag iedereen die in huis woont. Aanzetten, verdergaan en de proef zijn
 * voor de hoofdgebruiker of een beheerder.
 */

import { readJson, sendJson } from '../http.js';
import type { Diensten, Verzoek } from '../diensten.js';

const PROEF_FOUT = {
  bezig: 'er loopt al een proef',
  aan: 'SunArc regelt deze kamer al',
  'geen-vangnet': 'de integratie in Home Assistant geeft geen antwoord',
  onbereikbaar: 'een apparaat in deze kamer is niet bereikbaar',
} as const;

export async function regelenRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, path, method, access } = v;
  if (path !== '/api/regelt') return false;
  const r = d.options.regelen;
  if (r == null) {
    sendJson(res, 503, { wachten: 'SunArc mag hier niets bedienen' });
    return true;
  }
  if (method !== 'POST') {
    const blad = r.blad();
    if (blad == null) sendJson(res, 503, { wachten: 'nog geen installatie ingesteld' });
    else sendJson(res, 200, blad);
    return true;
  }

  const body = (await readJson(req).catch(() => null)) as Record<string, unknown> | null;
  const kamer = typeof body?.['kamer'] === 'string' ? body['kamer'] : null;
  if (body?.['stop'] === true || (kamer != null && body?.['aan'] === false)) {
    const mislukt = await r.regelaar.zetUit(kamer != null && body['stop'] !== true ? [kamer] : undefined);
    sendJson(res, 200, { ok: true, mislukt, blad: r.blad() });
    return true;
  }
  // Zelf bijgesteld aan het apparaat, en nu weer automatisch (besluit 457).
  if (kamer != null && body?.['weer'] === true) {
    const terug = await r.regelaar.kamerKlaar(kamer);
    sendJson(res, terug ? 200 : 409, terug ? { ok: true, blad: r.blad() } : { fout: 'hier is niets bijgesteld' });
    return true;
  }
  if (access.kind !== 'open' && (await d.bezoeker(req))?.rol !== 'beheerder' && !(await d.hoofd(req))) {
    sendJson(res, 403, { fout: 'dit verandert de hoofdgebruiker of een beheerder' });
    return true;
  }
  if (body?.['verder'] === true) {
    await r.regelaar.verder();
  } else if (kamer != null && body?.['aan'] === true) {
    const uit = await r.zetAan(kamer);
    if (!uit.ok) {
      sendJson(res, 409, { fout: uit.reden });
      return true;
    }
  } else if (kamer != null && body?.['proef'] === true) {
    const uit = r.regelaar.begeleidProef(kamer);
    if (uit !== 'begonnen') {
      sendJson(res, 409, { fout: PROEF_FOUT[uit] });
      return true;
    }
  } else {
    sendJson(res, 400, { fout: 'stuur { kamer, aan }, { kamer, weer: true }, { kamer, proef: true }, { stop: true } of { verder: true }' });
    return true;
  }
  sendJson(res, 200, { ok: true, blad: r.blad() });
  return true;
}
