/**
 * De camera's bekijken (besluit 106): welke camera's het huis toont, en waar
 * de dienst het beeld bij Home Assistant ophaalt.
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import type { HaRegistryEntity } from '../src/adapters/homeassistant/discovery.js';
import { findCameras, httpBase } from '../src/web/camera.js';

const cam = (entity_id: string, platform: string, device_id: string, translation_key: string | null, disabled_by: string | null = null): HaRegistryEntity => ({ entity_id, platform, device_id, translation_key, disabled_by });

describe('de camera’s van het huis', () => {
  const entities = [
    cam('camera.camera_oprit_duidelijk', 'reolink', 'reo1', 'main'),
    cam('camera.camera_oprit_vloeiend', 'reolink', 'reo1', 'sub'),
    cam('camera.camera_oprit_foto_s_vloeiend', 'reolink', 'reo1', 'snapshots_sub', 'integration'),
    // Dezelfde camera nog eens, via de Synology-NAS: telt niet dubbel.
    cam('camera.camera_oprit', 'synology_dsm', 'syn1', null),
    cam('camera.deurbel_vloeiend', 'reolink', 'reo2', 'sub'),
    { entity_id: 'camera.buienradar', platform: 'buienradar', translation_key: null },
  ];
  const devices = [
    { id: 'reo1', area_id: null, name: 'Camera Oprit' },
    { id: 'syn1', area_id: null, name: 'Camera Oprit' },
    { id: 'reo2', area_id: null, name: 'Deurbel' },
  ];

  it('neemt per camera de vloeiende stream, en laat dubbele en het buienradarplaatje weg', () => {
    const found = findCameras(entities, devices, new Map<string, HaEntityState>());
    expect(found).toEqual([
      { entityId: 'camera.camera_oprit_vloeiend', naam: 'Camera Oprit', deviceId: 'reo1' },
      { entityId: 'camera.deurbel_vloeiend', naam: 'Deurbel', deviceId: 'reo2' },
    ]);
  });
});

describe('een deurbel met twee lenzen (besluit 408)', () => {
  // UniFi Protect: geen sleutel per kanaal, wel een vaste naam. De pakketcamera staat hier bewust eerst in het register.
  const uni = (entity_id: string, original_name: string, disabled_by: string | null = null): HaRegistryEntity => ({ entity_id, platform: 'unifiprotect', device_id: 'g6', translation_key: null, original_name, disabled_by });
  const entities = [
    uni('camera.voordeur_package_camera', 'Package Camera'),
    uni('camera.voordeur_high_resolution_channel', 'High resolution channel'),
    uni('camera.voordeur_low_resolution_channel', 'Low resolution channel', 'integration'),
  ];
  const devices = [{ id: 'g6', area_id: null, name: 'Voordeur' }];
  const states = new Map<string, HaEntityState>([['camera.voordeur_package_camera', { entity_id: 'camera.voordeur_package_camera', state: 'idle', attributes: { friendly_name: 'Voordeur Package Camera' } } as unknown as HaEntityState]]);

  it('toont de gewone lens en de pakketcamera als twee camera’s', () => {
    expect(findCameras(entities, devices, states)).toEqual([
      { entityId: 'camera.voordeur_high_resolution_channel', naam: 'Voordeur', deviceId: 'g6' },
      { entityId: 'camera.voordeur_package_camera', naam: 'Voordeur Package Camera', deviceId: 'g6' },
    ]);
  });

  it('neemt het vloeiende kanaal als dat aan staat', () => {
    const metMidden = [...entities, uni('camera.voordeur_medium_resolution_channel', 'Medium resolution channel')];
    expect(findCameras(metMidden, devices, states).map((c) => c.entityId)).toEqual(['camera.voordeur_medium_resolution_channel', 'camera.voordeur_package_camera']);
  });
});

describe('het adres van Home Assistant voor het beeld', () => {
  it('maakt van het websocket-adres een http-adres', () => {
    expect(httpBase('ws://homeassistant.local:8123/api/websocket')).toBe('http://homeassistant.local:8123');
    expect(httpBase('https://ha.example.nl/')).toBe('https://ha.example.nl');
    expect(httpBase('wss://ha.example.nl/api/websocket')).toBe('https://ha.example.nl');
    // De add-on: de Supervisor proxyt Home Assistant op /core.
    expect(httpBase('ws://supervisor/core/websocket')).toBe('http://supervisor/core');
  });
});
