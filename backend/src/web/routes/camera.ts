/**
 * Camera's en de deurbel (besluiten 106, 109 en 182).
 *
 * Geknipt uit server.ts (besluit 180): letterlijk, met de
 * context `d` in plaats van de webserver zelf.
 */

import { Readable, pipeline } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { CAMERA_ID, HLS_PAD } from '../camera.js';
import { SESSION_COOKIE, cookieValue } from '../auth.js';
import { sendJson } from '../http.js';
import type { Diensten, Verzoek } from '../diensten.js';

/** De routes van dit onderwerp; waar als het verzoek hier is afgehandeld. */
export async function cameraRoutes(d: Diensten, v: Verzoek): Promise<boolean> {
  const { req, res, url, path, method } = v;
  /*
   * Een camera bekijken (besluit 106): live, of één plaatje. Alleen met inlog,
   * alleen camera's die het huis toont, en alleen lezen bij Home Assistant.
   */
  if (path === '/api/camera' && (method === 'GET' || method === 'HEAD')) {
    await cameraRoute(d, req, res, url);
    return true;
  }

  // Live als videostroom (besluit 422): de stroom van Home Assistant, doorgegeven, voor Eufy.
  if (path.startsWith('/api/camera/hls/') && (method === 'GET' || method === 'HEAD')) {
    await hlsRoute(d, req, res, url, path.slice('/api/camera/hls/'.length));
    return true;
  }

  // De kaart Camera's (besluit 201): de camera's met wat ze nu zien of wanneer het laatst.
  if (path === '/api/cameras') {
    // Bij Apparaten: alle camera's, met hoe vaak ze vandaag iets zagen.
    const lijst = url.searchParams.get('alle') === '1' ? (d.options.camerasAlle?.() ?? []) : (d.options.cameras?.() ?? []);
    sendJson(res, 200, { aan: lijst.length > 0, cameras: lijst });
    return true;
  }

  // De deurbel als kaart op Thuis (besluit 182): welk beeld, en wanneer er het laatst werd aangebeld.
  if (path === '/api/deurbel') {
    const bel = d.options.deurbel?.() ?? null;
    sendJson(res, 200, bel ? { aan: true, ...bel } : { aan: false });
    return true;
  }

  return false;
}

/** Per camera het adres van zijn stroom bij Home Assistant, tot hij er niet meer is. */
const stromen = new Map<string, string>();

/**
 * Een stuk van de videostroom (besluit 422): `/api/camera/hls/<camera>/<pad>`. De eerste vraag (de hoofdlijst) vraagt
 * Home Assistant om de stroom; de lijsten en stukjes daarna komen van hetzelfde adres. De sleutel in dat adres komt
 * nooit bij de pagina, en alleen wat bij een HLS-stroom hoort, gaat door.
 */
async function hlsRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, url: URL, rest: string): Promise<void> {
  const cam = d.options.camera;
  if (cam?.stroom == null) {
    sendJson(res, 503, { wachten: 'camera’s bekijken staat niet aan' });
    return;
  }
  const access = d.access(req);
  if (access.kind === 'sessions' && (await access.store.visitor(cookieValue(req, SESSION_COOKIE))) == null) {
    sendJson(res, 401, { fout: 'log eerst in om de camera te bekijken', inlog: '/auth/login' });
    return;
  }
  const knip = rest.indexOf('/');
  const id = rest.slice(0, knip);
  const pad = rest.slice(knip + 1);
  if (knip < 0 || !CAMERA_ID.test(id) || !cam.ids().has(id) || !HLS_PAD.test(pad)) {
    sendJson(res, 404, { fout: 'die camera kent het huis niet' });
    return;
  }
  if (pad === 'master_playlist.m3u8' || !stromen.has(id)) {
    const adres = await cam.stroom(id);
    if (adres == null || !/^\/api\/hls\/[A-Za-z0-9_-]+\/master_playlist\.m3u8$/.test(adres)) {
      stromen.delete(id);
      sendJson(res, 502, { fout: 'Home Assistant gaf geen live beeld' });
      return;
    }
    stromen.set(id, adres.slice(0, -'master_playlist.m3u8'.length));
  }
  const stop = new AbortController();
  res.on('close', () => stop.abort());
  // De vragen van laag-vertraagd HLS (wachten op het volgende stukje) gaan mee; verder niets.
  const vraag = new URLSearchParams();
  for (const k of ['_HLS_msn', '_HLS_part']) {
    const w = url.searchParams.get(k);
    if (w != null && /^\d+$/.test(w)) vraag.set(k, w);
  }
  let up: Response;
  try {
    up = await fetch(`${cam.base}${stromen.get(id)}${pad}${vraag.size ? `?${vraag}` : ''}`, { headers: { authorization: `Bearer ${cam.token}` }, signal: stop.signal });
  } catch {
    if (!res.headersSent) sendJson(res, 502, { fout: 'Home Assistant gaf geen live beeld' });
    return;
  }
  if (!up.ok || up.body == null) {
    await up.body?.cancel().catch(() => {});
    // Een verlopen stroom: de volgende hoofdlijst vraagt een nieuwe.
    if (up.status === 404) stromen.delete(id);
    if (!res.destroyed) sendJson(res, up.status === 404 ? 404 : 502, { fout: 'Home Assistant gaf geen live beeld' });
    return;
  }
  res.writeHead(200, { 'content-type': up.headers.get('content-type') ?? 'application/octet-stream', 'cache-control': 'no-store' });
  pipeline(Readable.fromWeb(up.body as import('node:stream/web').ReadableStream<Uint8Array>), res, () => {});
}

export async function cameraRoute(d: Diensten, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const cam = d.options.camera;
  const access = d.access(req);
  if (cam == null) {
    sendJson(res, 503, { wachten: 'camera’s bekijken staat niet aan' });
    return;
  }
  // Meteen luisteren of de kijker ophangt, nog vóór het wachten op de inlog: een
  // luisteraar die later komt, hoort het niet meer, en dan liep de stroom bij
  // Home Assistant door zonder kijker.
  const stop = new AbortController();
  res.on('close', () => stop.abort());
  if (access.kind === 'sessions' && (await access.store.visitor(cookieValue(req, SESSION_COOKIE))) == null) {
    sendJson(res, 401, { fout: 'log eerst in om de camera te bekijken', inlog: '/auth/login' });
    return;
  }
  const id = url.searchParams.get('id') ?? '';
  if (!CAMERA_ID.test(id) || !cam.ids().has(id)) {
    sendJson(res, 404, { fout: 'die camera kent het huis niet' });
    return;
  }
  const live = url.searchParams.get('live') === '1';
  // Aanbellen gaat voor: een telefoon met een camera open mag de deurbel niet blokkeren.
  const bel = url.searchParams.get('bel') === '1';
  if (live && d.liveStreams >= (bel ? 8 : 4)) {
    sendJson(res, 429, { fout: 'er kijken al vier schermen mee; probeer het zo nog eens' });
    return;
  }
  if (stop.signal.aborted || res.destroyed) return;
  let up: Response;
  try {
    up = await fetch(`${cam.base}/api/${live ? 'camera_proxy_stream' : 'camera_proxy'}/${id}`, {
      headers: { authorization: `Bearer ${cam.token}` },
      signal: stop.signal,
    });
  } catch {
    if (!res.headersSent) sendJson(res, 502, { fout: 'Home Assistant gaf geen beeld' });
    return;
  }
  if (!up.ok || up.body == null) {
    await up.body?.cancel().catch(() => {});
    if (!res.destroyed) sendJson(res, 502, { fout: 'Home Assistant gaf geen beeld' });
    return;
  }
  if (res.destroyed) {
    await up.body.cancel().catch(() => {});
    return;
  }
  // Is deze camera alleen als videostroom live (Eufy, besluit 422), dan zegt het plaatje dat erbij.
  const video = cam.alleenVideo?.(id) === true && cam.stroom != null;
  res.writeHead(200, { 'content-type': up.headers.get('content-type') ?? 'image/jpeg', 'cache-control': 'no-store', ...(video ? { 'x-live': 'hls' } : {}) });
  if (live) d.liveStreams += 1;
  // Samen dicht: hangt de kijker op, dan stopt ook de stroom van Home Assistant.
  pipeline(Readable.fromWeb(up.body as import('node:stream/web').ReadableStream<Uint8Array>), res, () => {
    if (live) d.liveStreams = Math.max(0, d.liveStreams - 1);
  });
}
