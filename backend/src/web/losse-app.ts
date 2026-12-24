/**
 * SunArc als losse app op je telefoon (besluit 441): een eigen icoon, zonder
 * Home Assistant eromheen. De koppeling SunArc geeft in Home Assistant een
 * bladzijde achter `/sunarc` (custom_components/sunarc/losse_app.py). Een
 * telefoon zet die alleen op het startscherm via een veilig adres: Nabu Casa,
 * Tailscale of een eigen adres met https.
 *
 * Dit bestand kijkt wat er al staat, zodat de app overslaat wat klaar is. Het
 * leest alleen; in Home Assistant en in Tailscale zet de bewoner het zelf aan.
 * Bewaard wordt één ding: het adres, als Home Assistant dat niet zelf weet.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bewaarVeilig } from '../adapters/veilig-bewaren.js';

export const LOSSE_APP_FILE = 'losse-app.json';

export type Via = 'nabu' | 'tailscale' | 'eigen';

export interface LosseAppView {
  /** In Home Assistant (de add-on), of op een eigen server: die heeft zijn eigen adres. */
  readonly soort: 'ha' | 'eigen';
  /** De bladzijde achter `/sunarc` is er: de koppeling is geladen en nieuw genoeg. */
  readonly klaar: boolean;
  /** Het veilige adres van Home Assistant, zonder pad; null als er nog geen is. */
  readonly adres: string | null;
  readonly via: Via | null;
  /** Wat een telefoon opent; null zolang er nog iets mist. */
  readonly url: string | null;
  /** Home Assistant Cloud; null als het niet te lezen is. */
  readonly nabu: { readonly ingelogd: boolean; readonly opAfstand: boolean } | null;
  /**
   * De add-on Tailscale; `deelt` is share_homeassistant, en `open` als dat funnel is. Null als het niet te lezen is. De
   * Supervisor houdt instellingen van een andere add-on voor zich: dan is `deelt` null, want "niet gezien" is geen nee.
   */
  readonly tailscale: { readonly er: boolean; readonly draait: boolean; readonly deelt: boolean | null; readonly open: boolean; readonly poort: number } | null;
  /** Of Home Assistant een adres op hetzelfde apparaat doorlaat (127.0.0.1); null als het niet te lezen is. */
  readonly doorgelaten: boolean | null;
  /** Home Assistant probeert die instelling nu uit, en wil nog een ja; anders zet het hem na vijf minuten terug. */
  readonly bevestigen: boolean;
}

/**
 * Een adres zoals iemand het plakt: alleen https, en alleen de naam met zijn
 * poort. Het pad gaat eraf, want dat zet SunArc er zelf achter. Een naam of
 * wachtwoord in het adres hoort er niet, en een kale naam zonder punt is geen
 * adres waar een telefoon onderweg iets aan heeft.
 */
export function schoonAdres(invoer: unknown): string | null {
  if (typeof invoer !== 'string') return null;
  const kaal = invoer.trim();
  if (kaal === '' || kaal.length > 300) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z]+:\/\//i.test(kaal) ? kaal : `https://${kaal}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username !== '' || u.password !== '') return null;
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(u.hostname) || !u.hostname.includes('.')) return null;
  return `https://${u.host}`;
}

export function viaVan(adres: string): Via {
  const naam = new URL(adres).hostname;
  return naam.endsWith('.ui.nabu.casa') ? 'nabu' : naam.endsWith('.ts.net') ? 'tailscale' : 'eigen';
}

/** Het adres dat de bewoner gaf, in een eigen bestand. */
export class LosseAppStore {
  readonly #pad: string;
  #adres: string | null = null;
  constructor(logDir: string) {
    this.#pad = join(logDir, LOSSE_APP_FILE);
  }
  get adres(): string | null {
    return this.#adres;
  }
  async load(): Promise<void> {
    try {
      const raw = JSON.parse(await readFile(this.#pad, 'utf-8')) as Record<string, unknown>;
      this.#adres = raw['versie'] === 1 ? schoonAdres(raw['adres']) : null;
    } catch {
      // Nog niets bewaard.
    }
  }
  async save(adres: string | null): Promise<void> {
    await bewaarVeilig(this.#pad, `${JSON.stringify({ versie: 1, adres }, null, 2)}\n`);
    this.#adres = adres;
  }
}

/** Wat Home Assistant en de Supervisor zeggen; `vraag` geeft null als Home Assistant de opdracht niet kent of weigert. */
export interface LosseAppBron {
  readonly vraag: (type: string) => Promise<unknown>;
  readonly tailscale: () => Promise<{ readonly er: boolean; readonly draait: boolean; readonly opties: Readonly<Record<string, unknown>> } | null>;
}

const alsObject = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x != null && !Array.isArray(x) ? (x as Record<string, unknown>) : null);

/** Laat deze instelling van de webserver iets op hetzelfde apparaat door? */
function laatDoor(c: Record<string, unknown> | null): boolean {
  if (c == null || c['use_x_forwarded_for'] !== true || !Array.isArray(c['trusted_proxies'])) return false;
  return c['trusted_proxies'].some((p) => typeof p === 'string' && /^127\.0\.0\.(?:1(?:\/\d+)?|0\/\d+)$/.test(p));
}

export async function leesLosseApp(bron: LosseAppBron, bewaard: string | null): Promise<LosseAppView> {
  const [bladzijde, config, cloud, http, ts] = await Promise.all([
    bron.vraag('sunarc/losse_app').then(alsObject),
    bron.vraag('get_config').then(alsObject),
    bron.vraag('cloud/status').then(alsObject),
    bron.vraag('http/config').then(alsObject),
    bron.tailscale().catch(() => null),
  ]);
  const klaar = typeof bladzijde?.['slug'] === 'string';

  const voorkeur = alsObject(cloud?.['prefs']);
  const ingelogd = cloud?.['logged_in'] === true;
  const opAfstand = ingelogd && voorkeur?.['remote_enabled'] === true && typeof cloud?.['remote_domain'] === 'string';
  const uitCloud = opAfstand ? schoonAdres(cloud?.['remote_domain']) : null;

  // Wat de bewoner zelf gaf gaat voor; anders Nabu Casa, en anders het adres dat hij in Home Assistant invulde.
  const extern = config?.['external_url'];
  const adres = bewaard ?? uitCloud ?? (typeof extern === 'string' && extern.startsWith('https://') ? schoonAdres(extern) : null);

  const proef = http?.['active_config_type'] === 'pending' ? alsObject(http['pending']) : null;
  const soortDelen = ts?.opties['share_homeassistant'];
  const poort = Number(ts?.opties['share_on_port'] ?? 443);
  return {
    soort: 'ha',
    klaar,
    adres,
    via: adres ? viaVan(adres) : null,
    url: klaar && adres ? `${adres}/sunarc` : null,
    nabu: cloud ? { ingelogd, opAfstand } : null,
    tailscale: ts ? { er: ts.er, draait: ts.draait, deelt: !ts.draait ? false : soortDelen === undefined ? null : soortDelen === 'serve' || soortDelen === 'funnel', open: soortDelen === 'funnel', poort: Number.isInteger(poort) && poort > 0 ? poort : 443 } : null,
    doorgelaten: http ? laatDoor(proef ?? alsObject(http['stable'])) : null,
    bevestigen: proef != null && proef['error'] == null && laatDoor(proef),
  };
}

/** Een eigen server (geen add-on): SunArc heeft dan zijn eigen adres, en de app weet zelf waar hij draait. */
export const EIGEN_SERVER: LosseAppView = { soort: 'eigen', klaar: false, adres: null, via: null, url: null, nabu: null, tailscale: null, doorgelaten: null, bevestigen: false };

/**
 * Antwoordt SunArc op dit adres? `onbekend` als de dienst er zelf niet bij kan:
 * een adres in Tailscale kent alleen een telefoon of computer in dat netwerk.
 */
export async function toetsAdres(adres: string, f: typeof fetch = fetch): Promise<'goed' | 'anders' | 'onbekend'> {
  let r: Response;
  try {
    r = await f(`${adres}/sunarc/app.webmanifest`, { redirect: 'manual', signal: AbortSignal.timeout(6_000) });
  } catch {
    return 'onbekend';
  }
  if (r.status !== 200) return 'anders';
  const m = alsObject(await r.json().catch(() => null));
  return m?.['short_name'] === 'SunArc' ? 'goed' : 'anders';
}
