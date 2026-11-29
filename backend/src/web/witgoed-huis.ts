/**
 * Het witgoed dat SunArc in Home Assistant vond, als apparaat in het huis, ook
 * als het niet op zon staat. Zo krijgt een nieuwe wasmachine een kamer, of
 * verberg je hem, net als een slimme stekker (besluit 318, aangevuld). Alleen
 * een wasmachine, droger of vaatwasser, net als bij Toevoegen. Zuiver; SunArc
 * bedient hierdoor niets.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';
import { draaitProgramma } from '../core/deferrable.js';
import type { FoundAppliance } from './aansluiting.js';
import type { HuisWitgoed } from './house-types.js';

export function witgoedInHuis(
  gevonden: readonly FoundAppliance[],
  states: ReadonlyMap<string, HaEntityState>,
  entities: readonly HaRegistryEntity[],
  devices: readonly HaDevice[],
): HuisWitgoed[] {
  return gevonden
    .filter((a) => a.soort !== 'apparaat')
    .map((a) => {
      const e = entities.find((x) => x.entity_id === a.remoteStart);
      const apparaat = e?.device_id ?? null;
      const dev = apparaat ? devices.find((d) => d.id === apparaat) : undefined;
      return {
        id: a.id,
        naam: a.naam,
        remoteStart: a.remoteStart,
        apparaat,
        gebied: e?.area_id ?? dev?.area_id ?? null,
        draait: a.operationState ? draaitProgramma(states.get(a.operationState)?.state) : null,
      };
    });
}
