/**
 * Wat de bel elke minuut weet (besluit 136): uit het huis, de toestanden van
 * Home Assistant en de stand van de dienst de bron voor `MeldingenStore.bij`.
 *
 * Stond in `main.ts` (besluit 180, verder geknipt op 23 oktober 2026); hier
 * zuiver en daardoor te toetsen. Wat main erbij deed (bewaren, de telefoon, de
 * live-verbinding), doet main nog steeds.
 */

import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { SiteConfig } from '../core/model.js';
import { NIEUW, VERSIE, eersteVan } from '../version.js';
import { eigenUpdate, versieKlaar } from './bijwerken.js';
import type { HouseReport } from './house.js';
import type { MeldingenBron } from './meldingen.js';
import type { SluipBel } from './sluipverbruik.js';

export interface BronInvoer {
  readonly nu: number;
  readonly config: SiteConfig;
  readonly huis: HouseReport;
  readonly states: ReadonlyMap<string, HaEntityState>;
  /** In de add-on: dan telt een nieuwe versie van de add-on. */
  readonly addOn: boolean;
  /** Hoe de Supervisor deze add-on noemt (besluit 336), of null als dat nog niet bekend is. */
  readonly addOnNaam?: string | null;
  /** De panelen zijn gemeten en nog niet bevestigd (besluit 157). */
  readonly panelenVoorstel: boolean;
  readonly winterdagen: number | null;
  /** Wiens comfort er geldt, uit het laatste besluit (besluit 147). */
  readonly profiel: { readonly id: string; readonly name: string; readonly reason: 'thuis' | 'niemand' | 'gekozen' } | null;
  readonly hoofd: { readonly id: string; readonly naam: string } | null;
  /** Een nacht met opvallend sluipverbruik (besluit 192), of null. */
  readonly sluip?: SluipBel | null;
  /** Een dakvlak dat op minstens drie zonnige dagen achterbleef (besluit 254, stap 5), of null. */
  readonly dakAchter?: NonNullable<MeldingenBron['dak']> | null;
  /** De auto's en laden met de hand dat klaar is (besluit 263). */
  readonly autos?: MeldingenBron['autos'];
  /** De thuisaccu's (besluit 276). */
  readonly accus?: MeldingenBron['accus'];
  readonly handKlaar?: MeldingenBron['handKlaar'];
  /** Kamers met te veel CO2 (co2.ts). */
  readonly co2?: MeldingenBron['co2'];
  /** De slimme stekkers (besluit 264), of null als de registers er nog niet zijn. */
  readonly stekkers?: MeldingenBron['stekkers'];
  /** Wat niet klopt (besluit 314), of null als de dienst het nog niet weet. */
  readonly klopt?: MeldingenBron['klopt'];
  /** Wat er met de kamers in Home Assistant veranderde (besluit 362), of null als de dienst het nog niet weet. */
  readonly kamers?: MeldingenBron['kamers'];
  /** De koppeling met Home Assistant (blok 2c), alleen in de add-on. */
  readonly koppeling?: MeldingenBron['koppeling'];
  /** Wat Home Assistant kent (het register), zodat iets wat SunArc zelf weglaat niet als verdwenen telt. */
  readonly register?: readonly { readonly entity_id: string; readonly disabled_by?: string | null }[] | null;
}

/** De bron voor de bel, of null als bijna alles tegelijk weg is: dan is Home Assistant zelf weg. */
export function meldingenBron(i: BronInvoer): MeldingenBron | null {
  const { config: cfg, huis: h, states: allStates } = i;
  const entiteit = (d: { id: string; actuatorId: string | null }) =>
    d.actuatorId ? (cfg.actuators.find((a) => a.id === d.actuatorId)?.ref.id ?? null) : d.id.includes('.') ? d.id : null;
  const volgen = h.etages.flatMap((e) =>
    e.ruimtes.flatMap((r) =>
      r.apparaten.map((d) => {
        const id = entiteit(d);
        const st = id ? allStates.get(id) : undefined;
        // Wat SunArc regelt, meldt de bel altijd als het niet reageert (besluit 346).
        return { id: d.id, naam: d.naam, kamer: r.naam, kamerId: r.id, onbereikbaarSindsMs: st && st.state === 'unavailable' ? Date.parse(st.last_changed) : null, regelt: d.actuatorId != null };
      }),
    ),
  );
  // Is bijna alles tegelijk weg, dan is Home Assistant zelf weg; dat is geen melding per apparaat.
  const weg = volgen.filter((v) => v.onbereikbaarSindsMs != null).length;
  if (volgen.length > 4 && weg > volgen.length / 2) return null;
  const kent = new Set((i.register ?? []).filter((e) => !e.disabled_by).map((e) => e.entity_id));
  const grid = cfg.power.gridPower;
  const gst = grid ? allStates.get(grid.id) : undefined;
  const nieuwste = NIEUW[0];
  return {
    nu: i.nu,
    zonderRuimte: h.zonderRuimte.map((d) => ({ id: d.id, naam: d.naam })),
    // Wat je zelf verborg, is niet weg uit Home Assistant.
    verborgen: [...(h.verborgen ?? []), ...(h.verborgenKamers ?? []).flatMap((r) => r.apparaten)].map((d) => d.id),
    bestaat: (id) => kent.has(cfg.actuators.find((a) => a.id === id)?.ref.id ?? id),
    volgen,
    batterijen: h.batterijen,
    filters: h.filters,
    // Een nieuwe versie van de add-on, als die nog niet draait.
    update: (() => {
      const n = i.addOn ? versieKlaar(VERSIE, eigenUpdate(allStates.values(), i.addOnNaam ?? null)) : null;
      return n ? { nieuw: n, nu: VERSIE } : null;
    })(),
    // De rookmelders, ook in een verborgen kamer: rook, een lege batterij, vervangen.
    rookmelders: [...h.etages.flatMap((e) => e.ruimtes), ...(h.verborgenKamers ?? [])].flatMap((r) => r.apparaten.filter((d) => d.soort === 'rookmelder' && d.rookmelder).map((d) => ({ id: d.id, naam: d.naam, kamer: r.naam, kamerId: h.verborgenKamers?.includes(r) ? null : r.id, gevaar: d.rookmelder!.gevaar, sindsMs: d.rookmelder!.sindsMs, batterijProbleem: d.rookmelder!.batterijProbleem, vervangenVoor: d.rookmelder!.vervangenVoor }))),
    drempels: h.drempels,
    meters: grid ? [{ id: grid.id, naam: 'De slimme meter', naamEn: 'The smart meter', laatsteMs: gst && gst.state !== 'unavailable' && gst.state !== 'unknown' ? Date.parse(gst.last_updated) : null }] : [],
    versie: { nummer: VERSIE, ...(nieuwste ? { eerste: eersteVan(nieuwste), eersteEn: nieuwste.en ? eersteVan(nieuwste.en) : '' } : {}) },
    // Hoe de panelen liggen (besluit 157): gemeten, en nog niet bevestigd.
    panelen: { voorstel: i.panelenVoorstel },
    sluip: i.sluip ?? null,
    dak: i.dakAchter ?? null,
    autos: i.autos ?? null,
    accus: i.accus ?? null,
    handKlaar: i.handKlaar ?? [],
    co2: i.co2 ?? null,
    stekkers: i.stekkers ?? null,
    klopt: i.klopt ?? null,
    kamers: i.kamers ?? null,
    koppeling: i.addOn ? (i.koppeling ?? null) : null,
    winterdagen: i.winterdagen,
    // Wiens comfort er geldt (besluit 147), voor één melding bij een wissel.
    comfort: (() => {
      const p = i.profiel;
      const hoofd = i.hoofd;
      return p && hoofd ? { id: p.id, naam: p.name, waarom: p.reason, hoofdNaam: hoofd.naam, hoofd: p.id === hoofd.id } : null;
    })(),
  };
}
