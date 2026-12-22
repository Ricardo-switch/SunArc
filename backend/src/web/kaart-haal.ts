/**
 * De plattegrond van de buurt ophalen: de gebouwen, de straten en de adressen
 * in het vak van het raster waar het huis in ligt, nooit de plek zelf
 * (`kaartVak`).
 *
 * Eerst OpenStreetMap. Die computer is vaak vol, en dan wist Je huis de straat
 * niet. Daarom een reserve: in Nederland de open gegevens van de overheid bij
 * PDOK (de gebouwen en adressen van de BAG, de straten van het Nationaal
 * Wegenbestand), en daarna een tweede computer met OpenStreetMap. Elk antwoord
 * krijgt dezelfde vorm, zodat de rest van Je huis geen verschil ziet.
 */
import { inNederland } from './bag3d.js';
import { randen } from './kadaster.js';
import { kaartVak, kiesGebouw, overpassVraag, type Punt } from './kaart.js';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'] as const;
const PDOK = 'https://api.pdok.nl';
const PDOK_PAD = {
  gebouwen: '/kadaster/bag/ogc/v2/collections/pand/items',
  adressen: '/kadaster/bag/ogc/v2/collections/adres/items',
  wegen: '/rws/nationaal-wegenbestand-wegen/ogc/v1/collections/wegvakken/items',
} as const;
const WIE = { 'user-agent': 'SunArc (github.com/Ricardo-switch/SunArc)' };
/** Zoveel per keer, en zo vaak hooguit, zoals bij de percelen. */
const PER_KEER = 1000;
const KEREN = 6;

/** Een weg zonder auto's (een fietspad, een voetpad, een busbaan, een veer) is niet de straat waar je huis aan ligt. */
const GEEN_STRAAT = new Set(['FP', 'VP', 'BU', 'BVP', 'OVB', 'TRB', 'VDF', 'VDV', 'VV', 'VD', 'RP', 'PKP', 'PKB']);

/** Eén vraag aan Overpass. Een foutpagina in plaats van gegevens telt ook als geen antwoord. */
async function vanOverpass(adres: string, lat: number, lon: number, doe: typeof fetch): Promise<unknown> {
  const res = await doe(adres, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...WIE },
    body: `data=${encodeURIComponent(overpassVraag(lat, lon))}`,
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  return res.json();
}

interface Ding {
  readonly properties?: Readonly<Record<string, unknown>> | null;
  readonly geometry?: { readonly type?: unknown; readonly coordinates?: unknown } | null;
}

/** Alles van één soort in het vak, bladzijde na bladzijde. */
async function vanPdok(pad: string, lat: number, lon: number, doe: typeof fetch): Promise<Ding[]> {
  const v = kaartVak(lat, lon);
  const uit: Ding[] = [];
  let adres: string | null = `${PDOK}${pad}?bbox=${v.west},${v.zuid},${v.oost},${v.noord}&limit=${PER_KEER}&f=json`;
  for (let i = 0; adres != null && i < KEREN; i++) {
    const res: Response = await doe(adres, { headers: WIE, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`PDOK ${res.status}`);
    const blad = (await res.json()) as { features?: Ding[]; links?: { rel?: unknown; href?: unknown }[] };
    uit.push(...(Array.isArray(blad.features) ? blad.features : []));
    const verder = Array.isArray(blad.links) ? blad.links.find((l) => l?.rel === 'next')?.href : null;
    adres = typeof verder === 'string' && verder.startsWith(`${PDOK}${pad}?`) ? verder : null;
  }
  return uit;
}

const tekst = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x.trim() : null);
const punt = (p: unknown): Punt | null => (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? { lat: p[1] as number, lon: p[0] as number } : null);

/** De gegevens van PDOK in de vorm van een antwoord van OpenStreetMap. */
export function alsPlattegrond(gebouwen: readonly Ding[], wegen: readonly Ding[], adressen: readonly Ding[]): { elements: unknown[] } {
  const elements: unknown[] = randen({ features: gebouwen }).map((geometry) => ({ type: 'way', tags: { building: 'yes' }, geometry }));
  for (const w of wegen) {
    const naam = tekst(w.properties?.['stt_naam']);
    if (!naam || GEEN_STRAAT.has(String(w.properties?.['bst_code'] ?? ''))) continue;
    const c = w.geometry?.coordinates;
    const lijnen = w.geometry?.type === 'LineString' ? [c] : w.geometry?.type === 'MultiLineString' && Array.isArray(c) ? (c as unknown[]) : [];
    for (const lijn of lijnen) {
      const geometry = (Array.isArray(lijn) ? lijn : []).map(punt).filter((p): p is Punt => p != null);
      if (geometry.length >= 2) elements.push({ type: 'way', tags: { highway: 'residential', name: naam }, geometry });
    }
  }
  for (const a of adressen) {
    const straat = tekst(a.properties?.['openbare_ruimte_naam']);
    const p = a.geometry?.type === 'Point' ? punt(a.geometry.coordinates) : null;
    if (straat && p) elements.push({ type: 'node', ...p, tags: { 'addr:street': straat } });
  }
  return { elements };
}

/** De plattegrond bij PDOK. Buiten Nederland zijn er geen gebouwen: dan is dit geen antwoord. */
async function vanOverheid(lat: number, lon: number, doe: typeof fetch): Promise<unknown> {
  const [gebouwen, wegen, adressen] = await Promise.all([
    vanPdok(PDOK_PAD.gebouwen, lat, lon, doe),
    vanPdok(PDOK_PAD.wegen, lat, lon, doe),
    // Zonder adressen weet Je huis nog steeds welke straten er zijn.
    vanPdok(PDOK_PAD.adressen, lat, lon, doe).catch(() => []),
  ]);
  if (!gebouwen.length) throw new Error('PDOK kent hier geen gebouwen');
  return alsPlattegrond(gebouwen, wegen, adressen);
}

/** De plattegrond van het vak: OpenStreetMap, en anders een reserve. Gooit de eerste fout als niemand antwoordt. */
export async function haalKaart(lat: number, lon: number, doe: typeof fetch = fetch): Promise<unknown> {
  const wegen = [() => vanOverpass(OVERPASS[0], lat, lon, doe), ...(inNederland(lat, lon) ? [() => vanOverheid(lat, lon, doe)] : []), () => vanOverpass(OVERPASS[1], lat, lon, doe)];
  let fout: unknown = null;
  for (const weg of wegen) {
    try {
      return await weg();
    } catch (error) {
      fout ??= error;
    }
  }
  throw fout;
}

/** De omtrek van het huis uit de plattegrond; null als hij er niet is. */
export async function haalOmtrek(lat: number, lon: number, doe: typeof fetch = fetch): Promise<readonly Punt[] | null> {
  return kiesGebouw(await haalKaart(lat, lon, doe), { lat, lon });
}
