/*
 * De map voor de gegevens van de add-on, als er twee SunArc's op één Home
 * Assistant staan (besluit 384).
 *
 * Elke add-on schreef naar /share/hems/shadow. Staan de gewone SunArc en SunArc
 * beta naast elkaar, dan lazen en schreven ze dus in elkaars logboek, comfort en
 * bewoners. Nu krijgt beta een eigen map zodra er een andere SunArc staat. De
 * gedeelde map blijft van wie hem al had: een add-on die er alleen staat, houdt
 * gewoon zijn gegevens.
 *
 * De keuze valt één keer en blijft bewaard in de eigen opslag van de add-on
 * (/data), zodat een add-on die later naast hem komt niets meer verschuift. Wie
 * de gedeelde map neemt, zet zijn naam in een merkje ernaast, buiten de map
 * zelf, zodat opnieuw beginnen of een back-up het niet raakt.
 */

import { mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

/** De map die elke add-on tot nu toe gebruikte. */
export const GEDEELD = '/share/hems/shadow';
/** De eigen map van SunArc beta, naast de gewone. */
export const BETA = '/share/hems/beta';
/** Het merkje met de naam van de add-on die de gedeelde map heeft. */
export const MERKJE = '/share/hems/shadow.eigenaar';
/** Waar de add-on zijn keuze bewaart. */
export const ONTHOUDEN = '/data/logmap';

export interface MapVraag {
  /** Wat de add-on eerder koos, of null. */
  onthouden: string | null;
  /** De add-on die volgens het merkje de gedeelde map heeft, of null. */
  eigenaar: string | null;
  /** Deze add-on bij de Supervisor, bijvoorbeeld 8dada5ac_hems_climate. */
  slug: string;
  /** Of dit SunArc beta is (een versie die op -beta eindigt). */
  beta: boolean;
  /** De andere SunArc-add-ons op deze Home Assistant, of null als de Supervisor dat niet zei. */
  anderen: string[] | null;
}

export interface MapKeuze {
  map: string;
  /** Of de keuze vaststaat en bewaard moet worden. */
  vast: boolean;
  /** Of deze add-on het merkje van de gedeelde map zet. */
  merk: boolean;
  /** In gewone woorden, voor het logboek van de add-on. */
  waarom: string;
}

const eigen = (v: MapVraag): string => (v.beta ? BETA : `/share/hems/${v.slug}`);

/** De keuze zelf, zonder bestanden of Supervisor. */
export function kiesMap(v: MapVraag): MapKeuze {
  if (v.onthouden) return { map: v.onthouden, vast: false, merk: false, waarom: 'eerder gekozen' };
  if (v.eigenaar === v.slug) return { map: GEDEELD, vast: true, merk: false, waarom: 'de gedeelde map is van deze add-on' };
  if (v.eigenaar) return { map: eigen(v), vast: true, merk: false, waarom: `de gedeelde map is van ${v.eigenaar}` };
  if (v.anderen == null) return { map: GEDEELD, vast: false, merk: false, waarom: 'de Supervisor zei niet welke add-ons er staan; bij de volgende start opnieuw' };
  if (v.anderen.length > 0 && v.beta) return { map: BETA, vast: true, merk: false, waarom: `naast ${v.anderen.join(', ')} krijgt beta een eigen map` };
  return { map: GEDEELD, vast: true, merk: true, waarom: v.anderen.length > 0 ? `de gedeelde map blijft bij deze add-on, naast ${v.anderen.join(', ')}` : 'de enige SunArc op deze Home Assistant' };
}

/** Of een add-on SunArc is: de slug eindigt op hems_climate, uit welke bibliotheek ook. */
export const isSunArc = (slug: string): boolean => slug === 'hems_climate' || slug.endsWith('_hems_climate');

interface SupervisorAddOn {
  slug?: unknown;
}

/**
 * Wat de Supervisor over deze en de andere add-ons zegt. De standaardrol mag
 * alleen de info-vragen; de lijst met add-ons staat in supervisor/info.
 */
export async function vraagSupervisor(token: string, f: typeof fetch = fetch): Promise<{ slug: string; beta: boolean; anderen: string[] | null } | null> {
  const lees = async (pad: string): Promise<Record<string, unknown> | null> => {
    try {
      const r = await f(`http://supervisor${pad}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
      if (!r.ok) return null;
      const uit = (await r.json()) as { data?: Record<string, unknown> };
      return uit.data ?? null;
    } catch {
      return null;
    }
  };
  const zelf = await lees('/addons/self/info');
  if (typeof zelf?.['slug'] !== 'string') return null;
  const slug = zelf['slug'];
  const beta = typeof zelf['version'] === 'string' && zelf['version'].endsWith('-beta');
  const info = await lees('/supervisor/info');
  const lijst = Array.isArray(info?.['addons']) ? (info['addons'] as SupervisorAddOn[]) : null;
  const anderen = lijst == null ? null : lijst.map((a) => a.slug).filter((s): s is string => typeof s === 'string' && isSunArc(s) && s !== slug);
  return { slug, beta, anderen };
}

export interface MapBestanden {
  lees: (pad: string) => Promise<string | null>;
  schrijf: (pad: string, inhoud: string) => Promise<void>;
}

const echteBestanden: MapBestanden = {
  lees: (pad) => readFile(pad, 'utf8').then((s) => s.trim() || null, () => null),
  schrijf: async (pad, inhoud) => {
    await mkdir(dirname(pad), { recursive: true });
    await bewaarVeilig(pad, `${inhoud}\n`);
  },
};

/** De map voor deze add-on: kiezen, en bewaren wat vaststaat. Zonder Supervisor de gedeelde map, zoals altijd. */
export async function mapVanDezeAddOn(token: string, b: MapBestanden = echteBestanden, f: typeof fetch = fetch): Promise<MapKeuze> {
  const onthouden = await b.lees(ONTHOUDEN);
  if (onthouden) return kiesMap({ onthouden, eigenaar: null, slug: '', beta: false, anderen: null });
  const sup = await vraagSupervisor(token, f);
  if (!sup) return { map: GEDEELD, vast: false, merk: false, waarom: 'de Supervisor gaf geen antwoord; bij de volgende start opnieuw' };
  const keuze = kiesMap({ onthouden: null, eigenaar: await b.lees(MERKJE), slug: sup.slug, beta: sup.beta, anderen: sup.anderen });
  // Lukt bewaren niet, dan geldt de keuze toch voor nu; de volgende start kiest opnieuw.
  if (keuze.merk) await b.schrijf(MERKJE, sup.slug).catch(() => undefined);
  if (keuze.vast) await b.schrijf(ONTHOUDEN, keuze.map).catch(() => undefined);
  return keuze;
}
