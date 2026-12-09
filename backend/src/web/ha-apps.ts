/*
 * Waar Home Assistant een add-on toont. Sinds Home Assistant 2026.2 heten
 * add-ons apps en staan ze bij Instellingen: een app op
 * `/config/app/<slug>/<tabblad>`, de lijst op `/config/apps`. Het oude adres
 * `/hassio/addon/...` bestaat niet meer: Home Assistant opent dan het dashboard.
 * Een app die nog niet geïnstalleerd is, toont hetzelfde adres uit de winkel.
 */

/** De tabbladen van een app: Info, Configuratie en Logboek. */
export type AppTab = 'info' | 'config' | 'logs';

/** De pagina van één app in Home Assistant. */
export function appPagina(slug: string, tab: AppTab = 'info'): string {
  return `/config/app/${slug}/${tab}`;
}

/** De lijst met geïnstalleerde apps. */
export const APPS = '/config/apps';
