/**
 * De camera's bekijken in de app (besluit 106).
 *
 * Alleen lezen: de dienst vraagt bij Home Assistant het beeld op
 * (`/api/camera_proxy_stream` voor live, `/api/camera_proxy` voor één plaatje)
 * en geeft het door. Er gaat niets naar een camera toe. Kijken vraagt de inlog
 * van besluit 99, want het beeld van de oprit of de voordeur hoort niet open op
 * het thuisnetwerk te staan, ook al is de rest van de weergave dat wel.
 *
 * Per camera één beeld: bij voorkeur de vloeiende stream (Reolink noemt die
 * `sub`), die is licht genoeg voor de tablet. Een tweede integratie die
 * dezelfde camera nog eens aanbiedt (de Synology-NAS) telt niet dubbel.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';

export interface FoundCamera {
  /** De camera-entiteit, voor de dienst; de pagina krijgt hem als id van het apparaat. */
  readonly entityId: string;
  readonly naam: string;
  readonly deviceId: string | null;
}

/** Hoe goed een stream past op de tablet: vloeiend eerst, dan het gewone beeld. */
const VOORKEUR: Readonly<Record<string, number>> = { sub: 0, main: 1 };
/** Wat geen camera is om naar te kijken: het buienradarplaatje. */
export const GEEN_BEELD: ReadonlySet<string> = new Set(['buienradar']);

/**
 * De kanalen van UniFi Protect: geen vaste sleutel, wel een vaste Engelse naam
 * ("High resolution channel"), ook als de bewoner de entiteit hernoemt.
 */
const UNIFI_KANAAL: ReadonlyArray<readonly [RegExp, string, number]> = [
  [/^medium resolution channel/i, 'vloeiend', 0],
  [/^high resolution channel/i, 'scherp', 1],
  [/^low resolution channel/i, 'klein', 2],
];

/** Het kanaal van een UniFi-camera: hoe het beeld heet en hoe goed het op de tablet past, of null. */
export function unifiKanaal(e: HaRegistryEntity): { naam: string; rang: number } | null {
  if (e.platform !== 'unifiprotect') return null;
  const k = UNIFI_KANAAL.find(([r]) => r.test(e.original_name ?? ''));
  return k ? { naam: k[1], rang: k[2] } : null;
}

/**
 * Een tweede lens op hetzelfde apparaat, zoals de pakketcamera onder in een
 * deurbel (besluit 408). Dat is een eigen camera, geen ander beeld van de
 * eerste: anders kon SunArc de pakketcamera kiezen en de gewone weglaten.
 */
const TWEEDE_LENS = /package|pakket/i;
export function isTweedeLens(e: HaRegistryEntity): boolean {
  return TWEEDE_LENS.test(`${e.translation_key ?? ''} ${e.original_name ?? ''} ${e.entity_id}`);
}

/**
 * Hoe de app een camera noemt: het apparaat, of bij een tweede lens zoals Home
 * Assistant hem noemt ("Voordeur Package Camera"), zodat de twee niet gelijk heten.
 */
export function cameraNaam(e: HaRegistryEntity, deviceName: ReadonlyMap<string, string>, states: ReadonlyMap<string, HaEntityState>): string {
  const ha = String(states.get(e.entity_id)?.attributes['friendly_name'] ?? '');
  const apparaat = e.device_id ? deviceName.get(e.device_id) ?? '' : '';
  if (isTweedeLens(e)) return ha || [apparaat, e.original_name].filter(Boolean).join(' ') || e.entity_id;
  return apparaat || ha || e.entity_id;
}

export function findCameras(entities: readonly HaRegistryEntity[], devices: readonly HaDevice[], states: ReadonlyMap<string, HaEntityState>): FoundCamera[] {
  const deviceName = new Map(devices.map((d) => [d.id, (d.name_by_user ?? d.name ?? '').trim()]));
  const kandidaten = entities
    .filter((e) => e.entity_id.startsWith('camera.') && e.disabled_by == null && !GEEN_BEELD.has(e.platform ?? ''))
    .map((e) => ({ e, naam: cameraNaam(e, deviceName, states), rang: VOORKEUR[e.translation_key ?? ''] ?? unifiKanaal(e)?.rang ?? 3 }))
    .sort((a, b) => a.rang - b.rang);
  // Eén per apparaat (per lens), en één per naam: dezelfde camera via een tweede integratie valt weg.
  const gezien = new Set<string>();
  const uit: FoundCamera[] = [];
  for (const k of kandidaten) {
    const lens = isTweedeLens(k.e) ? ':lens' : '';
    const sleutels = [k.e.device_id ? `dev:${k.e.device_id}${lens}` : `ent:${k.e.entity_id}`, `naam:${k.naam.toLowerCase().replace(/[^a-z0-9]+/g, '')}`];
    if (sleutels.some((s) => gezien.has(s))) continue;
    for (const s of sleutels) gezien.add(s);
    uit.push({ entityId: k.e.entity_id, naam: k.naam, deviceId: k.e.device_id ?? null });
  }
  return uit.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
}

/**
 * De http(s)-basis van Home Assistant, uit wat er voor de websocket is
 * ingevuld: `ws://ha:8123/api/websocket` wordt `http://ha:8123`, en de
 * Supervisor-vorm `ws://supervisor/core/websocket` wordt `http://supervisor/core`.
 */
export function httpBase(url: string): string {
  const u = new URL(url);
  u.protocol = u.protocol === 'wss:' || u.protocol === 'https:' ? 'https:' : 'http:';
  u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/api\/websocket$/, '').replace(/\/websocket$/, '');
  u.search = '';
  u.hash = '';
  return u.toString().replace(/\/+$/, '');
}

/** Een camera-entiteit zoals Home Assistant ze schrijft; alles anders komt de proxy niet door. */
export const CAMERA_ID = /^camera\.[a-z0-9_]+$/;

/**
 * Koppelingen waarvan het plaatje nooit live is (besluit 422): Eufy geeft als plaatje het beeld van de laatste
 * melding, ook in de stroom van losse plaatjes. Live is daar alleen de videostroom (HLS) van Home Assistant.
 */
export const ALLEEN_VIDEO: ReadonlySet<string> = new Set(['eufy_home_security', 'eufy_security']);

/** Wat de app van een HLS-stroom van Home Assistant mag vragen: de lijsten, het begin en de stukjes. */
export const HLS_PAD = /^(?:master_playlist\.m3u8|playlist\.m3u8|init\.mp4|segment\/\d+(?:\.\d+)?\.m4s)$/;
