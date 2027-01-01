/*
 * De integratie SunArc neerzetten vanuit de add-on (besluit 184), voor
 * wie geen HACS heeft. Na een tik van de beheerder in de app kopieert de
 * add-on de map van de integratie (die in zijn image zit) naar
 * `custom_components/sunarc` in de configuratie van Home Assistant, en
 * zet er een merkje bij. Daarna houdt hij hem bij: past een update van de
 * add-on de integratie aan, dan zet hij de nieuwe versie neer. Hij raakt
 * niets anders aan, geen YAML en geen andere map.
 *
 * Staat de map er al zonder merkje (via HACS, of met de hand), dan blijft de
 * add-on ervan af: twee bronnen voor dezelfde map gaat mis.
 *
 * Tot 2 november 2026 heette de integratie `smart_climate` (die naam was in
 * Home Assistant al van een ander project). Staat de oude map er nog van de
 * add-on, dan zet hij bij het starten `sunarc` neer en haalt de oude weg.
 * Een oude map van SunArc zonder merkje is een rest: HACS kent de integratie
 * sinds 2.0.0 als `sunarc` en ruimt bij verwijderen die map op, niet de oude
 * (gezien op 2 november 2026). Die rest haalt de add-on weg na de tik op de
 * knop. Een map `smart_climate` van het andere project laat hij met rust.
 *
 * Home Assistant laadt een integratie bij het starten; na neerzetten of een
 * nieuwe versie is dus een herstart nodig. Dat doet de bewoner zelf: de app
 * zegt het, want herstarten is schrijven naar Home Assistant.
 */

import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

/** Het merkje: van de add-on, met welke versie. */
export const MERKJE = '.van-de-add-on';

export interface IntegratieStand {
  /** Of de add-on hem kan neerzetten: de map uit het image en de configuratie van Home Assistant zijn er. */
  readonly kan: boolean;
  /** Nee, van de add-on, of anders (HACS of met de hand). */
  readonly staat: 'nee' | 'add-on' | 'anders';
  /** De versie die in de configuratie staat, of null. */
  readonly versie: string | null;
  /** De versie in het image van de add-on. */
  readonly nieuw: string | null;
  /**
   * De oude naam (smart_climate): nee, van de add-on, een rest van SunArc
   * (via HACS of met de hand), of anders (een ander project met die naam).
   */
  readonly oud: 'nee' | 'add-on' | 'rest' | 'anders';
  /** Hij staat er via HACS of met de hand, is van SunArc, en is ouder dan de versie in het image (besluit 454). */
  readonly verouderd?: boolean;
}

/**
 * Wat er nog nodig is voor SunArc Link (besluit 443), voor de bel: toevoegen (de add-on doet alles na één tik), hacs
 * (hij staat er via HACS, maar is niet toegevoegd), zelf (een eigen server: dan doet de bewoner het in Home Assistant),
 * of bijwerken (Home Assistant laadt de nieuwe versie na een herstart).
 */
export type KoppelNodig = 'toevoegen' | 'hacs' | 'zelf' | 'bijwerken';

/** Null als het klopt; undefined als Home Assistant het nu niet zegt: dan blijft wat er was. */
export function koppelNodig(s: {
  readonly addOn: boolean;
  readonly staat?: IntegratieStand['staat'];
  readonly versie?: string | null;
  readonly geladen: string | null;
  readonly toegevoegd: boolean | null;
  readonly oudeKoppeling?: boolean;
  readonly verouderd?: boolean;
}): KoppelNodig | null | undefined {
  if (s.toegevoegd == null) return undefined;
  if (!s.addOn) return s.toegevoegd ? null : 'zelf';
  // Via HACS of met de hand, maar ouder dan deze SunArc nodig heeft (besluit 454): dan kan de add-on het overnemen.
  if (s.staat === 'anders') return !s.toegevoegd ? 'hacs' : s.verouderd ? 'bijwerken' : null;
  // Nog onder de oude naam: een nieuwe versie zet hem over.
  if (s.oudeKoppeling) return 'bijwerken';
  if (!s.toegevoegd) return 'toevoegen';
  return s.geladen != null && s.versie != null && s.geladen !== s.versie ? 'bijwerken' : null;
}

/** Van SunArc: het manifest noemt de eigenaar van deze repository. */
const EIGENAAR = '@Ricardo-switch';

/** Of versie a ouder is dan b; een onbekende versie is nooit ouder. */
function ouder(a: string | null, b: string | null): boolean {
  const delen = (v: string | null) => (v != null && /^\d+(\.\d+)*$/.test(v) ? v.split('.').map(Number) : null);
  const x = delen(a);
  const y = delen(b);
  if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}

/** De mappen in custom_components: nu, en de oude naam van voor 2 november 2026. */
export const MAP = 'sunarc';
export const OUDE_MAP = 'smart_climate';

const bestaat = async (pad: string) => stat(pad).then(() => true, () => false);
async function manifestVan(map: string): Promise<{ version?: unknown; codeowners?: unknown } | null> {
  try {
    return JSON.parse(await readFile(join(map, 'manifest.json'), 'utf-8')) as { version?: unknown; codeowners?: unknown };
  } catch {
    return null;
  }
}
async function versieVan(map: string): Promise<string | null> {
  const m = await manifestVan(map);
  return typeof m?.version === 'string' ? m.version : null;
}
async function vanSunArc(map: string): Promise<boolean> {
  const m = await manifestVan(map);
  return Array.isArray(m?.codeowners) && m.codeowners.includes(EIGENAAR);
}

export class Integratie {
  readonly #bron: string;
  readonly #config: string;

  /** `bron`: de map in het image; `config`: de configuratie van Home Assistant (`/homeassistant` in de add-on). */
  constructor(bron: string, config: string) {
    this.#bron = bron;
    this.#config = config;
  }

  get #doel(): string {
    return join(this.#config, 'custom_components', MAP);
  }

  get #oud(): string {
    return join(this.#config, 'custom_components', OUDE_MAP);
  }

  async stand(): Promise<IntegratieStand> {
    const kan = (await bestaat(join(this.#bron, 'manifest.json'))) && (await bestaat(this.#config));
    const nieuw = await versieVan(this.#bron);
    const oud = !(await bestaat(this.#oud)) ? 'nee' : (await bestaat(join(this.#oud, MERKJE))) ? 'add-on' : (await vanSunArc(this.#oud)) ? 'rest' : 'anders';
    if (!(await bestaat(this.#doel))) return { kan, staat: 'nee', versie: null, nieuw, oud };
    const staat = (await bestaat(join(this.#doel, MERKJE))) ? 'add-on' : 'anders';
    const versie = await versieVan(this.#doel);
    const verouderd = staat === 'anders' && kan && ouder(versie, nieuw) && (await vanSunArc(this.#doel));
    return { kan, staat, versie, nieuw, oud, ...(verouderd ? { verouderd } : {}) };
  }

  /**
   * Neerzetten, of de nieuwe versie. Over een map van HACS of met de hand alleen als die van SunArc is en te oud, en
   * alleen als de bewoner daar zelf op tikte (`overnemen`, besluit 454); daarna houdt de add-on hem bij.
   */
  async zetNeer(overnemen = false): Promise<{ ok: true; stand: IntegratieStand } | { ok: false; reden: string }> {
    const nu = await this.stand();
    if (!nu.kan) return { ok: false, reden: 'de add-on kan de integratie hier niet neerzetten' };
    if (nu.staat === 'anders' && !(overnemen && nu.verouderd)) return { ok: false, reden: 'de integratie staat er al, via HACS of met de hand; de add-on blijft ervan af' };
    await mkdir(join(this.#config, 'custom_components'), { recursive: true });
    // Eerst de oude weg, zodat een bestand dat in de nieuwe versie niet meer bestaat niet blijft liggen.
    await rm(this.#doel, { recursive: true, force: true });
    await cp(this.#bron, this.#doel, { recursive: true, filter: (pad) => !pad.includes('__pycache__') });
    await bewaarVeilig(join(this.#doel, MERKJE), `${nu.nieuw ?? ''}\n`);
    // De oude naam weg, als die van SunArc was: anders laadt Home Assistant hem er nog naast.
    if (nu.oud === 'add-on' || nu.oud === 'rest') await rm(this.#oud, { recursive: true, force: true });
    return { ok: true, stand: await this.stand() };
  }

  /**
   * Bij het starten van de add-on: staat hij er van de add-on en is er een
   * nieuwe versie, dan die. Staat alleen de oude naam er van de add-on, dan
   * de nieuwe naam en de oude weg.
   */
  async bijwerken(): Promise<boolean> {
    const nu = await this.stand();
    if (!nu.kan) return false;
    if (nu.staat === 'nee' && nu.oud === 'add-on') return (await this.zetNeer()).ok;
    if (nu.staat !== 'add-on' || (nu.versie === nu.nieuw && nu.oud !== 'add-on')) return false;
    return (await this.zetNeer()).ok;
  }
}
