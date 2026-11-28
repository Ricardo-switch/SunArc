/*
 * Lampgroepen: welke groepen Home Assistant kent, en welke het huis als één lamp toont.
 *
 * Wie lampen in een groep zet, bedient de groep: die staat dan in het huis, de
 * lampen erin niet. Dat geldt voor elk merk: een Hue-kamer of -zone, een groep
 * van Home Assistant, ZHA of Zigbee2MQTT. Per groep kan de bewoner de losse
 * lampen terugzetten (`Layout.lampgroepen`).
 *
 * Zuiver, behalve het geheugen (`HouseRegisters.groepGeheugen`): zonder
 * verbinding noemt Home Assistant de lampen van een groep niet.
 */
import type { HaEntityState } from '../adapters/homeassistant/client.js';
import type { HaDevice, HaRegistryEntity } from '../adapters/homeassistant/discovery.js';
import type { HouseRegisters } from './house-types.js';
import type { Layout, LayoutDevice } from './layout.js';

export interface LightGroup {
  readonly id: string;
  readonly naam: string;
  readonly leden: readonly string[];
  readonly hue: boolean;
  readonly overzicht: boolean;
  /** Een groep van Zigbee2MQTT (besluit 221): zonder keuze altijd één lamp. */
  readonly zigbee?: boolean;
  /** Een Hue-kamer; heeft een zone dezelfde lampen, dan gaat die voor. */
  readonly kamer?: boolean;
  /** De lampen komen alleen van een naam: te onzeker om er een losse lamp voor weg te laten. */
  readonly opNaam?: boolean;
}

/** Wat een groep zei toen hij er nog was. */
export type GroepGeheugen = Map<string, Omit<LightGroup, 'overzicht'>>;

/** "Etage 2 alles", "Alles", `light.bg_alles`: een groep die een heel gebied schakelt. */
const OVERVIEW = /\b(alles|alle|all)\b/i;

/** De namen die een lamp in de registers heeft, van algemeen naar eigen; de laatste wint. */
export function registryNames(e: HaRegistryEntity, devices: ReadonlyMap<string, HaDevice>): string[] {
  const dev = e.device_id ? devices.get(e.device_id) : undefined;
  return [dev?.name, dev?.name_by_user, e.original_name, e.name].filter((n): n is string => typeof n === 'string' && n.trim() !== '').map((n) => n.trim());
}

const naamVan = (state: HaEntityState | undefined, anders: string): string => {
  const n = state?.attributes['friendly_name'];
  return typeof n === 'string' && n.trim() !== '' ? n.trim() : anders;
};

/** De lampen die een groep zelf opsomt: `group_entities` (nieuwere Home Assistant, ook ZHA en MQTT) of `entity_id`. */
function ledenUit(st: HaEntityState): string[] | null {
  for (const sleutel of ['group_entities', 'entity_id']) {
    const x = st.attributes[sleutel];
    if (Array.isArray(x)) return [...new Set(x.filter((m): m is string => typeof m === 'string'))];
  }
  return null;
}

/**
 * De lampgroepen: een groep somt zijn lampen op (`ledenUit`), een Hue-kamer of
 * -zone van een oude koppeling doet dat alleen met namen (`lights`). Een
 * uitgezette lamp heeft geen toestand; zijn naam staat dan alleen nog in de
 * registers, bij de entiteit of bij het apparaat (Hue noemt de lamp zoals het
 * apparaat heet).
 *
 * Een overzichtsgroep is een groep die een heel gebied schakelt: zijn naam zegt
 * "alles", of hij bevat zelf groepen. Die is nooit een lamp; alles uit op een
 * etage of in het hele huis doet de app zelf, met de lampen uit de indeling.
 *
 * Een groep van Home Assistant (platform `group`) die niet beschikbaar is, somt
 * zijn lampen niet op. Hij blijft toch een groep ("Hal (alles)"
 * stond anders als losse lamp naast de spots in de hal). Noemde een groep zijn
 * lampen eerder wel, dan gelden die (`groepGeheugen`): anders sprongen bij elke
 * storing van de Hue-bridge alle losse lampen terug in het huis.
 */
export function lightGroups(registers: HouseRegisters, states: ReadonlyMap<string, HaEntityState>): LightGroup[] {
  const byName = new Map<string, string>();
  const devices = new Map(registers.devices.map((d) => [d.id, d]));
  for (const e of registers.entities) {
    if (!e.entity_id.startsWith('light.')) continue;
    for (const n of registryNames(e, devices)) byName.set(n.toLowerCase(), e.entity_id);
  }
  for (const [id, st] of states) {
    if (!id.startsWith('light.')) continue;
    const n = st.attributes['friendly_name'];
    if (typeof n === 'string') byName.set(n.trim().toLowerCase(), id);
  }
  const groepPlatform = new Set(registers.entities.filter((e) => e.entity_id.startsWith('light.') && e.platform === 'group').map((e) => e.entity_id));
  // Zigbee2MQTT (besluit 221): de groep heet `<nummer>_light_zigbee2mqtt`, een lamp `<ieee>_light_zigbee2mqtt`.
  const mqttLicht = registers.entities.filter((e) => e.platform === 'mqtt' && e.entity_id.startsWith('light.') && typeof e.unique_id === 'string');
  const zigbeeIds = new Set(mqttLicht.filter((e) => /^\d+_light_zigbee2mqtt$/.test(e.unique_id!)).map((e) => e.entity_id));
  const geheugen = registers.groepGeheugen;
  const out: Omit<LightGroup, 'overzicht'>[] = [];
  for (const [id, st] of states) {
    if (!id.startsWith('light.')) continue;
    const members = ledenUit(st);
    const names = st.attributes['lights'];
    const hue = st.attributes['is_hue_group'] === true;
    if (members == null && !hue && (st.state === 'unavailable' || st.state === 'unknown')) {
      const eerder = geheugen?.get(id);
      if (eerder) {
        out.push(eerder);
        continue;
      }
    }
    let leden: string[] = [];
    if (members) leden = members;
    else if (Array.isArray(names)) {
      leden = names
        .map((n) => (typeof n === 'string' ? byName.get(n.trim().toLowerCase()) : undefined))
        .filter((m): m is string => m != null);
    }
    if (!hue && members == null && !groepPlatform.has(id)) continue;
    const g: Omit<LightGroup, 'overzicht'> = {
      id,
      naam: naamVan(st, id),
      leden,
      hue,
      ...(zigbeeIds.has(id) ? { zigbee: true } : {}),
      ...(hue && String(st.attributes['hue_type'] ?? '').toLowerCase() === 'room' ? { kamer: true } : {}),
      ...(members == null ? { opNaam: true } : {}),
    };
    out.push(g);
    if (members?.length) geheugen?.set(id, g);
    else if (members) geheugen?.delete(id);
  }
  for (const g of registers.zigbeeGroepen ?? []) {
    const groep = mqttLicht.find((e) => e.unique_id === `${g.id}_light_zigbee2mqtt`);
    if (!groep || out.some((x) => x.id === groep.entity_id)) continue;
    const leden = g.leden.flatMap((ieee) => mqttLicht.filter((e) => e.unique_id!.toLowerCase().startsWith(`${ieee.toLowerCase()}_light`)).map((e) => e.entity_id));
    if (!leden.length) continue;
    out.push({ id: groep.entity_id, naam: naamVan(states.get(groep.entity_id), g.naam), leden, hue: false, zigbee: true });
  }
  const ids = new Set(out.map((g) => g.id));
  return out.map((g) => ({
    ...g,
    // Een groep van Zigbee2MQTT is een armatuur, zoals de plafonnière van drie spots: nooit een overzicht.
    overzicht: !g.zigbee && (OVERVIEW.test(g.naam) || OVERVIEW.test(g.id.replace(/[._]/g, ' ')) || g.leden.some((m) => ids.has(m))),
  }));
}

/** Wat de bewoner vastlegde, voor de keuze tussen een groep en zijn losse lampen. */
export interface LampKeuze {
  readonly layout: Pick<Layout, 'apparaten' | 'verborgen' | 'kamers' | 'lampgroepen'> | null;
  /** Lampen die ergens los gekozen zijn: een favoriet, een geplande taak, de lamp voor de nacht. */
  readonly inGebruik: ReadonlySet<string>;
}
export const GEEN_KEUZE: LampKeuze = { layout: null, inGebruik: new Set() };

export interface Groepskeuze {
  readonly id: string;
  readonly naam: string;
  /** Staan de losse lampen in het huis? Anders staat de groep er. */
  readonly los: boolean;
  /** De lampen die los in het huis kunnen staan. */
  readonly lampen: readonly string[];
}

export interface Lampverdeling {
  /** De groepen die als één lamp in het huis staan, naast de armaturen van besluit 96. */
  readonly samen: ReadonlySet<string>;
  /** Per lamp die niet los staat, de groep die hem vervangt. */
  readonly vervangen: ReadonlyMap<string, string>;
  /** De groepen waar de bewoner kan kiezen, van klein naar groot. */
  readonly keuzes: readonly Groepskeuze[];
  /** Elke groep die bij een andere keuze in het huis kan staan. */
  readonly mogelijk: ReadonlySet<string>;
}

interface Kandidaat {
  readonly g: LightGroup;
  readonly lampen: readonly string[];
}

/**
 * Groepen of losse lampen:
 *
 * - Een groep van twee of meer lampen vervangt zijn losse lampen.
 * - Hebben meer groepen dezelfde lampen, dan telt er één: die er al staat, dan
 *   een van Zigbee2MQTT, dan een zone of eigen groep, en als laatste de Hue-kamer.
 * - Bevat een groep een kleinere groep, of liggen zijn lampen verspreid zonder
 *   dat meer dan de helft in één gebied hangt, dan schakelt hij een gebied
 *   ("Beneden"): geen lamp. Wat in geen kleinere groep zit, blijft los.
 * - Een groep van één lamp vervangt niets. Staat die lamp niet meer los omdat
 *   hij ook in een grotere groep zit, dan staat zijn eigen groep ernaast.
 * - Zijn de lampen niet bekend of alleen bij naam, of is de groep zelf uitgezet
 *   of verborgen, dan verdwijnt er nooit een lamp.
 * - Is een van de lampen al zelf ingesteld, dan blijft de groep los tot de
 *   bewoner kiest. Een groep van Zigbee2MQTT was altijd al één lamp.
 */
export function verdeelLampen(
  groepen: readonly LightGroup[],
  registers: HouseRegisters,
  states: ReadonlyMap<string, HaEntityState>,
  /** De lampen die zonder groepen los in het huis staan. */
  losbaar: ReadonlySet<string>,
  /** De groepen die al als armatuur in het huis staan (besluit 96). */
  armaturen: ReadonlySet<string>,
  areaOf: (entityId: string) => string | null,
  keuze: LampKeuze,
): Lampverdeling {
  const registry = new Map(registers.entities.map((e) => [e.entity_id, e]));
  const groepIds = new Set(groepen.map((g) => g.id));
  const layout = keuze.layout;
  const gekozen = layout?.lampgroepen ?? {};
  const kandidaten: Kandidaat[] = groepen
    .filter((g) => {
      const e = registry.get(g.id);
      return !g.overzicht && !g.opNaam && !e?.disabled_by && !e?.hidden_by && states.has(g.id);
    })
    .map((g) => ({ g, lampen: g.leden.filter((m) => m.startsWith('light.') && !groepIds.has(m) && (registry.has(m) || states.has(m))) }));
  const isGroep = (k: Kandidaat) => k.lampen.length > 1 || (k.g.zigbee === true && k.lampen.length > 0);

  // Dezelfde lampen: één groep. Wie er al staat of al een plek heeft, gaat voor.
  const rang = ({ g }: Kandidaat) =>
    armaturen.has(g.id) ? 0 : layout?.apparaten[g.id] || keuze.inGebruik.has(g.id) ? 1 : g.zigbee ? 2 : g.kamer ? 4 : 3;
  const eersteVan = (lijst: readonly Kandidaat[]) => [...lijst].sort((a, b) => rang(a) - rang(b) || a.g.id.localeCompare(b.g.id))[0]!;
  const perLampen = new Map<string, Kandidaat[]>();
  for (const k of kandidaten) {
    const sleutel = [...k.lampen].sort().join(' ');
    if (sleutel) perLampen.set(sleutel, [...(perLampen.get(sleutel) ?? []), k]);
  }
  const uniek = [...perLampen.values()].map((gelijk) => ({ gelijk, k: eersteVan(gelijk) }));

  const bevat = (groot: Kandidaat, klein: Kandidaat) => klein.lampen.length < groot.lampen.length && klein.lampen.every((m) => groot.lampen.includes(m));
  const verspreid = ({ lampen }: Kandidaat) => {
    const per = new Map<string, number>();
    for (const m of lampen) {
      const a = areaOf(m);
      if (a) per.set(a, (per.get(a) ?? 0) + 1);
    }
    const totaal = [...per.values()].reduce((n, x) => n + x, 0);
    return per.size > 1 && Math.max(...per.values()) * 2 <= totaal;
  };
  const meer = uniek.filter(({ k }) => isGroep(k));
  const bruikbaar = meer
    .filter(({ k }) => k.g.zigbee || (!meer.some((x) => bevat(k, x.k)) && !verspreid(k)))
    .sort((a, b) => a.k.lampen.length - b.k.lampen.length || a.k.g.id.localeCompare(b.k.g.id));

  const samen = new Set<string>();
  const vervangen = new Map<string, string>();
  const keuzes: Groepskeuze[] = [];
  const mogelijk = new Set<string>();
  for (const { gelijk, k } of bruikbaar) {
    const lampen = k.lampen.filter((m) => losbaar.has(m));
    if (lampen.length === 0) continue;
    for (const x of gelijk) mogelijk.add(x.g.id);
    const eigen = gekozen[k.g.id] ?? gelijk.map((x) => gekozen[x.g.id]).find((x) => x != null);
    const los = eigen != null ? eigen === 'los' : !k.g.zigbee && zelfIngesteld(lampen, registers, areaOf, keuze);
    keuzes.push({ id: k.g.id, naam: k.g.naam, los, lampen });
    if (los) continue;
    samen.add(k.g.id);
    for (const m of lampen) if (!vervangen.has(m)) vervangen.set(m, k.g.id);
  }
  // Een eigen groep om één lamp, zoals de zone "Kast" om één ledstrip.
  for (const { gelijk, k } of uniek) {
    if (isGroep(k) || !losbaar.has(k.lampen[0]!)) continue;
    for (const x of gelijk) mogelijk.add(x.g.id);
    if (vervangen.has(k.lampen[0]!)) samen.add(k.g.id);
  }
  return { samen, vervangen, keuzes, mogelijk };
}

/**
 * Stelde iemand een van deze lampen zelf in? Een eigen naam, zone, plek of raam,
 * verborgen, of ergens los gekozen. Een kamer alleen telt als de lampen over
 * kamers verdeeld zijn en een ervan anders staat dan zijn gebied zegt: Je huis
 * bewaart de kamer van elk apparaat, ook als niemand die koos, en een gebied dat
 * in Home Assistant weg is, zegt niets meer.
 */
function zelfIngesteld(lampen: readonly string[], registers: HouseRegisters, areaOf: (entityId: string) => string | null, keuze: LampKeuze): boolean {
  if (lampen.some((m) => keuze.inGebruik.has(m))) return true;
  const layout = keuze.layout;
  if (!layout) return false;
  if (lampen.some((m) => layout.verborgen?.includes(m))) return true;
  const eigen = lampen.map((m) => ({ m, d: layout.apparaten[m] }));
  if (eigen.some(({ d }) => d && (d.naam || d.zone || d.plek || d.raam))) return true;
  const gebieden = new Set(registers.areas.map((a) => a.area_id));
  const geplaatst = eigen.flatMap(({ m, d }) => {
    const kamer = d ? layout.kamers.find((k) => k.id === d.kamer) : undefined;
    return kamer && (kamer.haGebied == null || gebieden.has(kamer.haGebied)) ? [{ m, kamer }] : [];
  });
  return new Set(geplaatst.map((x) => x.kamer.id)).size > 1 && geplaatst.some(({ m, kamer }) => kamer.haGebied == null || kamer.haGebied !== areaOf(m));
}

/**
 * Waar een groep zonder eigen plek staat: de kamer waar de meeste van zijn
 * lampen stonden, en de zone als ze daar allemaal in dezelfde stonden.
 */
export function plekVanGroep(leden: readonly string[], apparaten: Readonly<Record<string, LayoutDevice>>): LayoutDevice | null {
  const eigen = leden.flatMap((m) => (apparaten[m] ? [apparaten[m]] : []));
  const per = new Map<string, number>();
  for (const d of eigen) per.set(d.kamer, (per.get(d.kamer) ?? 0) + 1);
  const kamer = [...per].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (kamer == null) return null;
  const zones = new Set(eigen.filter((d) => d.kamer === kamer).map((d) => d.zone));
  return { kamer, zone: zones.size === 1 ? [...zones][0]! : null };
}
