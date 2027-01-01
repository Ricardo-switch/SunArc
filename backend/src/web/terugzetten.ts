/**
 * Het terugplan uitvoeren vanuit SunArc zelf (besluit 363 en 451): als de
 * integratie in Home Assistant niets meer laat horen, of als de bewoner het
 * regelen stopt. Dezelfde regels als in `custom_components/sunarc/vangnet.py`;
 * doen ze het allebei, dan vragen ze hetzelfde en doet de tweede niets meer.
 */

import type { TerugDoe, TerugGezet, TerugOpdracht } from './terugplan.js';

export interface ApparaatStand {
  readonly state: string;
  readonly attributes: Readonly<Record<string, unknown>>;
}

const MARGE_C = 0.25;
const bijna = (a: number, b: number) => Math.abs(a - b) < MARGE_C;
const doelVan = (t: ApparaatStand): number | null => (typeof t.attributes['temperature'] === 'number' && Number.isFinite(t.attributes['temperature']) ? t.attributes['temperature'] : null);

export type TerugOordeel = 'zou-doen' | 'al-goed' | 'bewoner' | 'onbereikbaar' | 'geweigerd';

function alGoed(doe: TerugDoe, t: ApparaatStand): boolean {
  const c = doelVan(t);
  if (doe.stand != null && t.state !== doe.stand) return false;
  if (doe.doelC != null && (c == null || !bijna(c, doe.doelC))) return false;
  return doe.minstensC == null || (c != null && c > doe.minstensC - MARGE_C);
}

function alsGezet(g: TerugGezet, t: ApparaatStand): boolean {
  const c = doelVan(t);
  if (g.standen.length > 0 && !g.standen.includes(t.state)) return false;
  return g.doelC == null || (c != null && bijna(c, g.doelC));
}

/** Wat er met deze opdracht hoort te gebeuren. De bewoner wint altijd. */
export function beoordeelTerug(o: Pick<TerugOpdracht, 'gezet' | 'doe' | 'ook'>, t: ApparaatStand | undefined): TerugOordeel {
  if (!t || t.state === 'unavailable' || t.state === 'unknown') return 'onbereikbaar';
  if (alGoed(o.doe, t)) return 'al-goed';
  if (!alsGezet(o.gezet, t) && !(o.ook && alsGezet(o.ook, t))) return 'bewoner';
  const standen = t.attributes['hvac_modes'];
  return o.doe.stand == null || (Array.isArray(standen) && standen.includes(o.doe.stand)) ? 'zou-doen' : 'geweigerd';
}

/** Staat de thermostaat op Eco? Dan neemt hij geen temperatuur aan (besluit 452). */
export const opEco = (t: ApparaatStand): boolean => String(t.attributes['preset_mode'] ?? '').toLowerCase() === 'eco';
const vanEcoAf = (t: ApparaatStand): boolean => opEco(t) && Array.isArray(t.attributes['preset_modes']) && t.attributes['preset_modes'].includes('none');

export type KlimaatDienst = 'set_hvac_mode' | 'set_temperature' | 'set_preset_mode';

/** Wat er precies naar het apparaat gaat; alleen wat nog anders staat. Voor een temperatuur gaat eerst Eco eraf. */
export function terugStappen(doe: TerugDoe, t: ApparaatStand): readonly { readonly dienst: KlimaatDienst; readonly data: Readonly<Record<string, unknown>> }[] {
  const c = doelVan(t);
  const doel = doe.doelC ?? (doe.minstensC != null && (c == null || c < doe.minstensC || t.state !== doe.stand) ? Math.max(doe.minstensC, t.state === doe.stand ? (c ?? 0) : 0) : null);
  const warmte = doel != null && (c == null || !bijna(c, doel));
  return [
    ...(warmte && vanEcoAf(t) ? [{ dienst: 'set_preset_mode' as const, data: { preset_mode: 'none' } }] : []),
    ...(doe.stand != null && t.state !== doe.stand ? [{ dienst: 'set_hvac_mode' as const, data: { hvac_mode: doe.stand } }] : []),
    ...(warmte ? [{ dienst: 'set_temperature' as const, data: { temperature: doel } }] : []),
  ];
}
