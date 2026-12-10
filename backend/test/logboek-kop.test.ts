/**
 * Het logboek van de add-on in gewone woorden (besluit 389): geen waarschuwingen die in de add-on niet gelden, en
 * geen vaktaal in de kop of in de regels van de schaduw.
 */
import { describe, expect, it } from 'vitest';
import { parseSiteConfig } from '../src/config/schema.js';
import { defaultStrategies } from '../src/index.js';
import { configRegels, geldtInDeAddOn, kopRegels, type KopGegevens } from '../src/start/logboek-kop.js';
import { logTaal } from '../src/taal/index.js';
import { tegenRegel } from '../src/adapters/homeassistant/shadow.js';
import { exampleSitePath } from './site.js';
import { readFileSync } from 'node:fs';

const KOP: KopGegevens = {
  versie: '0.294.0',
  url: 'http://supervisor/core/websocket',
  addon: true,
  configuratie: '/config/sites/huis.json',
  huis: { id: 'huis', zones: 3, apparaten: 4 },
  instellingen: null,
  hartslagS: 30,
  minIntervalS: 15,
  bewakingMin: 10,
  logDir: '/share/hems/shadow',
  bedienen: 'licht',
  poort: 8099,
  inrichten: true,
};

/** Wat er niet in het logboek hoort: woorden uit de code en de besluiten. */
const VAKTAAL = /SCHADUWMODUS|arbiter|besluit \d|fase \d|resident_override|superseded|schrijfrechten|\bheat\b/;

describe('de kop van het logboek', () => {
  it('zegt in gewone woorden wat SunArc doet, zonder vaktaal', () => {
    for (const lang of ['nl', 'en'] as const) {
      const tekst = kopRegels(KOP, lang).join('\n');
      expect(tekst, lang).not.toMatch(VAKTAAL);
      expect(tekst).toContain('0.294.0');
    }
    expect(kopRegels(KOP, 'nl').join('\n')).toContain('alleen lampen aan en uit');
    expect(kopRegels(KOP, 'en').join('\n')).toContain('only lights on and off');
    expect(kopRegels({ ...KOP, configuratie: null, huis: null }, 'nl').join('\n')).toContain('richt eerst je huis in');
  });

  it('kiest de taal van Home Assistant: nl is Nederlands, niets ook, de rest Engels', () => {
    expect(logTaal({})).toBe('nl');
    expect(logTaal({ HEMS_TAAL: 'nl' })).toBe('nl');
    expect(logTaal({ HEMS_TAAL: 'en-GB' })).toBe('en');
    expect(logTaal({ HEMS_TAAL: 'de' })).toBe('en');
  });
});

describe('de waarschuwingen over de configuratie in de add-on', () => {
  // Zoals de inrichting hem schrijft: zonder comfort, modus, wachttijden en zonnesensor; die komen uit de app.
  const ruw = JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
  for (const k of ['mode', 'timers', 'solarProduction']) delete ruw[k];
  for (const z of ruw['zones'] as Record<string, unknown>[]) delete z['setpoints'];
  const result = parseSiteConfig(ruw, { knownStrategies: defaultStrategies().ids });
  if (!result.ok) throw new Error(JSON.stringify(result.problems));

  it('laat weg wat de app regelt of de dienst zelf bijhoudt', () => {
    const alles = [...result.warnings, ...result.notices];
    // Buiten de add-on staan ze er wel: wie het bestand zelf schrijft, wil het weten.
    expect(alles.some((p) => p.path.endsWith('setpoints'))).toBe(true);
    expect(alles.map((p) => p.path)).toEqual(expect.arrayContaining(['mode', 'timers', 'solarProduction']));
    const tekst = configRegels(result, true, 'nl').join('\n');
    expect(tekst).not.toMatch(/setpoints|alleen verwarmd|mode:|timers:|solarProduction/);
    expect(alles.filter(geldtInDeAddOn).every((p) => !/^(mode|timers|solarProduction)$|setpoints$/.test(p.path))).toBe(true);
    expect(configRegels(result, false, 'nl').join('\n')).toContain('alleen verwarmd');
  });

  it('noemt geen fasen en besluiten in wat overblijft', () => {
    const tekst = configRegels(result, false, 'nl').join('\n');
    expect(tekst).not.toMatch(/fase \d|besluit \d/);
  });
});

describe('de regels van de schaduw', () => {
  it('zegt waarom iets werd tegengehouden in gewone woorden', () => {
    const r = { intent: { actuatorId: 'ac-zolder', action: 'heat' }, blockedBy: 'superseded_by_higher_priority' } as Parameters<typeof tegenRegel>[0];
    expect(tegenRegel(r, 'nl')).toBe('tegengehouden: ac-zolder verwarmen, een andere kamer ging voor');
    expect(tegenRegel({ ...r, blockedBy: 'resident_override' }, 'en')).not.toMatch(VAKTAAL);
  });
});
