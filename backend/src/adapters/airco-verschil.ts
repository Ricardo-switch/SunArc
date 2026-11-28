/**
 * Leren hoeveel hoger een airco meet dan de kamer als hij verwarmt (besluit 358).
 *
 * Elke ronde kijkt dit naar wat de airco's echt doen in Home Assistant, niet
 * naar wat de regeling zou doen: verwarmt een airco al twintig minuten, dan
 * komt het verschil tussen zijn eigen meter en de kamer erbij, hooguit één keer
 * per vijf minuten. Na twee uur verwarmen telt het geleerde verschil, en zet
 * doordraaien hem zoveel hoger (`core/doordraaien.ts`).
 *
 * Een kamer die met de airco zelf meet, leert niets: dan is het verschil nul,
 * en dat zegt niets over de kamer. De stand blijft bewaard in `own-state.json`.
 */

import { geleerdVerschil, isAirco, leerVerschil, LEER_NA_MIN, type AircoVerschil } from '../core/doordraaien.js';
import type { SiteConfig } from '../core/model.js';
import type { SystemState } from '../core/state.js';
import type { EntitySource } from './homeassistant/source.js';

export class AircoVerschillen {
  #v: Record<string, AircoVerschil> = {};

  /** Eén ronde: neemt van elke verwarmende airco een meting mee. Geeft true als er iets bijkwam. */
  zie(config: SiteConfig, bron: EntitySource, state: SystemState, nowMs: number): boolean {
    let nieuw = false;
    for (const actuator of config.actuators) {
      if (!isAirco(actuator)) continue;
      const id = actuator.ref.id;
      if (bron.state(id) !== 'heat') continue;
      const sinds = bron.changedAt(id);
      if (sinds == null || nowMs - sinds < LEER_NA_MIN * 60_000) continue;
      // Verwarmt hij echt, als hij dat meldt? Een airco die stilvalt, meet geen warme lucht.
      const actie = bron.hvacAction(id);
      if (actie != null && actie !== 'heating') continue;
      const zone = config.zones.find((z) => z.actuatorIds.includes(actuator.id));
      if (!zone) continue;
      const meet = zone.temperatures ?? [zone.temperature];
      if (meet.some((r) => r.id === id)) continue;
      const kamer = state.zones[zone.id]?.temperatureC;
      const eigen = bron.attrNumber(id, 'current_temperature');
      if (!kamer?.ok || eigen == null) continue;
      const voor = this.#v[actuator.id];
      const na = leerVerschil(voor, eigen - kamer.value, nowMs);
      if (na && na !== voor) {
        this.#v[actuator.id] = na;
        nieuw = true;
      }
    }
    return nieuw;
  }

  /** De airco's die genoeg geleerd hebben, met hun verschil, voor de kern. */
  geleerd(): Record<string, number> {
    const uit: Record<string, number> = {};
    for (const [id, v] of Object.entries(this.#v)) {
      const c = geleerdVerschil(v);
      if (c != null) uit[id] = c;
    }
    return uit;
  }

  snapshot(): Record<string, AircoVerschil> {
    return { ...this.#v };
  }

  restore(saved: Readonly<Record<string, AircoVerschil>>): void {
    this.#v = { ...saved };
  }
}

/** Het geleerde verschil in de stand; zonder iets geleerd blijft de stand zoals hij was. */
export function metAircoVerschil(state: SystemState, geleerd: Record<string, number>): SystemState {
  return Object.keys(geleerd).length === 0 ? state : { ...state, aircoVerschilC: geleerd };
}
