/**
 * Je huis: niets gaat meer verloren (stap 1 van het nieuwe Je huis). Elke bron
 * van de vorm (de 3D-kaart, de plattegrond, zelf getekend) wordt apart
 * bewaard, met de tekening die erbij hoort. Wie van bron wisselt en weer
 * terug, krijgt die tekening terug, ook na een herstart of een update, en ook
 * als de kaart niet meer in het geheugen staat.
 *
 * Daarnaast bewaart SunArc een versie van de vorm en de indeling vóór elke
 * grote wijziging: een andere bron, een etage weg, draaien, een ander erf, een
 * gebouw weg of op maat, opnieuw kijken. De laatste vijf blijven staan. Lukt
 * het bewaren van zo'n versie niet, dan gaat de wijziging niet door.
 *
 * Alles staat in `jehuis.json` naast de indeling. Een bestand dat niet te
 * lezen is, wordt nooit overschreven: het gaat opzij als `jehuis.json.kapot`.
 */
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';
import type { Daken } from './daken.js';
import { OUTSIDE_FLOOR, type Layout } from './layout.js';
import { binnenRuimteOk, erfRuimteOk, VORM_BRONNEN, type VormBron } from './huistekening.js';

export const JEHUIS_FILE = 'jehuis.json';
/** Zoveel versies blijven staan; de oudste gaat weg. */
export const VERSIES_BEWAREN = 5;

/** Waarom er een versie is bewaard. */
export const WAAROM = ['bron', 'etage', 'draai', 'erf', 'gebouw', 'kijk', 'straat', 'tekening', 'terug', 'opnieuw', 'proef'] as const;
export type Waarom = (typeof WAAROM)[number];

/** De vorm (bij de aansluiting) en de indeling zoals ze op dat moment waren. */
export interface Stand {
  readonly daken: Daken | null;
  readonly indeling: Layout | null;
}

export interface Bewaard {
  readonly wanneer: number;
  readonly stand: Stand;
}

export interface Versie extends Bewaard {
  readonly waarom: Waarom;
}

export interface JeHuis {
  readonly versie: 1;
  /** Per bron de laatste stand van toen je hem verliet. */
  readonly perBron: Readonly<Partial<Record<VormBron, Bewaard>>>;
  /** De nieuwste eerst. */
  readonly versies: readonly Versie[];
}

const LEEG: JeHuis = { versie: 1, perBron: {}, versies: [] };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x);

function leesBewaard(x: unknown): Bewaard | null {
  if (!isObject(x) || typeof x['wanneer'] !== 'number' || !isObject(x['stand'])) return null;
  const s = x['stand'];
  return { wanneer: x['wanneer'], stand: { daken: isObject(s['daken']) ? (s['daken'] as unknown as Daken) : null, indeling: isObject(s['indeling']) ? (s['indeling'] as unknown as Layout) : null } };
}

/** Leest het bestand; wat er niet in hoort, valt weg. Null als het geen Je huis-bestand is. */
export function leesJeHuis(x: unknown): JeHuis | null {
  if (!isObject(x) || x['versie'] !== 1) return null;
  const perBron: Partial<Record<VormBron, Bewaard>> = {};
  const pb = isObject(x['perBron']) ? x['perBron'] : {};
  for (const id of VORM_BRONNEN) {
    const b = leesBewaard(pb[id]);
    if (b) perBron[id] = b;
  }
  const versies: Versie[] = [];
  for (const v of Array.isArray(x['versies']) ? x['versies'] : []) {
    const b = leesBewaard(v);
    const waarom = isObject(v) ? v['waarom'] : null;
    if (b && (WAAROM as readonly unknown[]).includes(waarom)) versies.push({ ...b, waarom: waarom as Waarom });
  }
  return { versie: 1, perBron, versies: versies.slice(0, VERSIES_BEWAREN) };
}

export class JeHuisStore {
  readonly #path: string;
  readonly #now: () => number;
  #current: JeHuis = LEEG;
  #loaded = false;
  #writing: Promise<void> = Promise.resolve();

  constructor(logDir: string, now: () => number = Date.now) {
    this.#path = join(logDir, JEHUIS_FILE);
    this.#now = now;
  }

  /** Leest het bestand één keer. Niet te lezen: opzij zetten en leeg beginnen. */
  async load(): Promise<JeHuis> {
    if (this.#loaded) return this.#current;
    let tekst: string | null = null;
    try {
      tekst = await readFile(this.#path, 'utf-8');
    } catch {
      tekst = null;
    }
    if (tekst != null) {
      let gelezen: JeHuis | null = null;
      try {
        gelezen = leesJeHuis(JSON.parse(tekst));
      } catch {
        gelezen = null;
      }
      if (gelezen) this.#current = gelezen;
      else await rename(this.#path, `${this.#path}.kapot`).catch(() => {});
    }
    this.#loaded = true;
    return this.#current;
  }

  get current(): JeHuis {
    return this.#current;
  }

  async #schrijf(next: JeHuis): Promise<void> {
    const text = `${JSON.stringify(next)}\n`;
    const tmp = `${this.#path}.nieuw`;
    // Eerst naast het bestand, dan omwisselen; na elkaar, nooit door elkaar. Een fout gaat naar wie bewaart.
    const klaar = this.#writing.catch(() => {}).then(async () => {
      await bewaarVeilig(this.#path, text, tmp);
    });
    this.#writing = klaar;
    await klaar;
    this.#current = next;
  }

  /** De stand van een bron die je verlaat. */
  async bewaarBron(bron: VormBron, stand: Stand): Promise<void> {
    const nu = await this.load();
    await this.#schrijf({ ...nu, perBron: { ...nu.perBron, [bron]: { wanneer: this.#now(), stand } } });
  }

  /** Definitief verwijderen (stap 3): alle versies en de stand van elke bron gaan weg. */
  async wis(): Promise<void> {
    await this.load();
    await this.#schrijf(LEEG);
  }

  /** Een versie vóór een grote wijziging. Is er niets veranderd sinds de vorige, dan blijft het bij die. */
  async versie(waarom: Waarom, stand: Stand): Promise<void> {
    const nu = await this.load();
    const vorige = nu.versies[0];
    if (vorige && JSON.stringify(vorige.stand) === JSON.stringify(stand)) return;
    await this.#schrijf({ ...nu, versies: [{ wanneer: this.#now(), waarom, stand }, ...nu.versies].slice(0, VERSIES_BEWAREN) });
  }
}

/**
 * De tekening van een bewaarde stand in de indeling van nu. De kamers, de
 * apparaten en wat de regeling gebruikt, blijven van nu; alleen wat bij de
 * tekening hoort, komt terug: de ruimtes, de deuren en ramen, de zonelijnen,
 * waar elk apparaat staat, en het erf. Een ruimte van een kamer die er niet
 * meer is, blijft staan zonder kamer. Een etage die er niet meer is, valt weg.
 */
export function metTekening(nu: Layout, oud: Layout, etageBestaat: (id: string) => boolean): Layout {
  // Binnen: een kamer van nu op die etage. Buiten ook het huis op het erf en een deel van een ruimte (`kamer~zone`).
  const kamerOk = (e: string, id: string) => (e === OUTSIDE_FLOOR ? erfRuimteOk(id, nu.kamers, OUTSIDE_FLOOR) : binnenRuimteOk(id, nu.kamers, e));
  const opEtage = <T>(r: Readonly<Record<string, T>> | undefined): Record<string, T> =>
    Object.fromEntries(Object.entries(r ?? {}).filter(([e]) => e === OUTSIDE_FLOOR || etageBestaat(e)));
  const plattegrond = Object.fromEntries(
    Object.entries(opEtage(oud.plattegrond)).map(([e, lijst]) => [
      e,
      lijst.map((r) => {
        if (!r.kamer || kamerOk(e, r.kamer)) return r;
        const { kamer: _k, ...zonder } = r;
        return zonder;
      }),
    ]),
  );
  const oudeKamers = new Map(oud.kamers.map((k) => [k.id, k]));
  const kamers = nu.kamers.map((k) => {
    const { zoneLijn: _z, ...zonder } = k;
    const z = oudeKamers.get(k.id)?.zoneLijn;
    return z ? { ...zonder, zoneLijn: z } : zonder;
  });
  const apparaten = Object.fromEntries(
    Object.entries(nu.apparaten).map(([id, a]) => {
      const { plek: _p, raam: _r, vliering: _v, ...zonder } = a;
      const o = oud.apparaten[id];
      return [id, { ...zonder, ...(o?.plek && (o.plek.etage === OUTSIDE_FLOOR || etageBestaat(o.plek.etage)) ? { plek: o.plek } : {}), ...(o?.raam ? { raam: o.raam } : {}), ...(o?.vliering ? { vliering: o.vliering } : {}) }];
    }),
  );
  // Of er opgeruimd is (besluit 374), hoort bij de tekening die terugkomt.
  const { plattegrond: _p, plattegrondBron: _b, openingen: _o, erf: _e, opgeruimd: _g, opKaart: _k, ...rest } = nu;
  return {
    ...rest,
    kamers,
    apparaten,
    plattegrond,
    ...(oud.plattegrondBron ? { plattegrondBron: oud.plattegrondBron } : {}),
    ...(oud.openingen ? { openingen: opEtage(oud.openingen) } : {}),
    ...(oud.erf ? { erf: oud.erf } : {}),
    ...(oud.opgeruimd ? { opgeruimd: oud.opgeruimd } : {}),
    ...(oud.opKaart ? { opKaart: true as const } : {}),
  };
}

/**
 * Of een nieuwe indeling veel van de tekening weghaalt: een hele etage, twee
 * ruimtes of meer, of drie deuren en ramen of meer. Dan komt er eerst een
 * versie, ook als de pagina het zelf al vroeg. Geeft waarom, of null.
 */
export function haaltWeg(oud: Layout | null, nieuw: unknown): 'etage' | 'tekening' | null {
  if (!oud || !isObject(nieuw)) return null;
  const tekening = (x: unknown): Record<string, unknown[]> => (isObject(x) ? Object.fromEntries(Object.entries(x).map(([e, l]) => [e, Array.isArray(l) ? l : []])) : {});
  const getekend = (l: readonly unknown[]) => l.filter((r) => isObject(r) && Array.isArray(r['vakken']) && r['vakken'].length > 0).length;
  const vanOud = tekening(oud.plattegrond);
  const vanNieuw = tekening(nieuw['plattegrond']);
  const volgorde = Array.isArray(nieuw['volgorde']) ? new Set(nieuw['volgorde']) : null;
  let ruimtes = 0;
  for (const [e, l] of Object.entries(vanOud)) {
    const was = getekend(l);
    if (!was) continue;
    const blijft = volgorde && e !== OUTSIDE_FLOOR && !volgorde.has(e) ? 0 : getekend(vanNieuw[e] ?? []);
    if (!blijft) return 'etage';
    ruimtes += Math.max(0, was - blijft);
  }
  const telOpeningen = (x: unknown) => Object.values(tekening(x)).reduce((s, l) => s + l.length, 0);
  return ruimtes >= 2 || telOpeningen(oud.openingen) - telOpeningen(nieuw['openingen']) >= 3 ? 'tekening' : null;
}
