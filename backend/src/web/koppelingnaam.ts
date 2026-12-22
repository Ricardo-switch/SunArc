/**
 * De naam die de bewoner aan een koppeling gaf, voor losse meters.
 *
 * Home Assistant heeft twee namen: die van het apparaat en die van de
 * koppeling. Bij Aranet is er een koppeling per meter, en wie daar de naam
 * verandert, verwacht dat de meter zo heet. SunArc las alleen de naam van het
 * apparaat. Dat geldt alleen voor deze korte lijst: een weerdienst heet als
 * koppeling "Home", en een andere koppeling draagt soms een e-mailadres.
 */

import type { HaDevice } from '../adapters/homeassistant/discovery.js';

/** Koppelingen met één meter per koppeling. */
const LOSSE_METERS: ReadonlySet<string> = new Set(['aranet']);

export interface KoppelingInvoer {
  readonly entry_id?: string;
  readonly domain?: string;
  readonly title?: string;
}

/** De apparaten, met de naam van hun koppeling waar het apparaat zelf geen eigen naam kreeg. */
export function metKoppelingNaam(devices: readonly HaDevice[], koppelingen: readonly KoppelingInvoer[]): HaDevice[] {
  const naam = new Map(koppelingen.flatMap((k) => (k.entry_id && LOSSE_METERS.has(k.domain ?? '') && k.title?.trim() ? [[k.entry_id, k.title.trim()] as const] : [])));
  if (naam.size === 0) return [...devices];
  const aantal = new Map<string, number>();
  for (const d of devices) for (const id of d.config_entries ?? []) aantal.set(id, (aantal.get(id) ?? 0) + 1);
  return devices.map((d) => {
    if (d.name_by_user?.trim()) return d;
    const van = (d.config_entries ?? []).find((id) => naam.has(id) && aantal.get(id) === 1);
    return van ? { ...d, name: naam.get(van)! } : d;
  });
}
