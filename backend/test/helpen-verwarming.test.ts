/*
 * Helpen bij de verwarming (besluit 397): wat de airco vergelijkt hangt af van de soort verwarming, en de pagina
 * Verwarming kent geen "weet ik niet" meer.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { parseSiteConfig } from '../src/config/schema.js';
import type { CvHelp } from '../src/core/model.js';
import { warmtePrijs } from '../src/core/strategies/heatAssist.js';
import { defaultStrategies } from '../src/index.js';
import { validateConnection } from '../src/web/aansluiting.js';
import { helpenPrijzen, withCvHelp } from '../src/web/helpen.js';
import { exampleSitePath } from './site.js';

const basis: CvHelp = { boilerIds: ['nest'], startDelayMinutes: 5, minShortfallC: 0.3, minRunMinutes: 30, minRestMinutes: 15, electricityEurPerKwh: 0.27 };
const raw = () => JSON.parse(readFileSync(exampleSitePath, 'utf-8')) as Record<string, unknown>;
const prijzen = { gas: 1.37, stroom: 0.27 };
const niets = { fasen: [], apparaten: [] };

describe('wat een kWh warmte kost, per soort verwarming', () => {
  it('rekent gas per m³, een warmtenet per GJ en elektrisch per kWh', () => {
    expect(warmtePrijs({ ...basis, gasEurPerM3: 1.32 }, 5)).toMatchObject({ hoofd: 'gas', ketel: 0.15 });
    expect(warmtePrijs({ ...basis, districtEurPerGj: 47.22 }, 5)?.ketel).toBeCloseTo(0.17, 3);
    expect(warmtePrijs({ ...basis, districtEurPerGj: 47.22 }, 5)?.hoofd).toBe('warmtenet');
    expect(warmtePrijs({ ...basis, mainCop: 1 }, 5)).toMatchObject({ hoofd: 'stroom', ketel: 0.27 });
  });

  it('een hybride stookt alleen onder zijn omslag op gas; erboven vergelijkt de regel niet', () => {
    const hybride = { ...basis, gasEurPerM3: 1.32, gasBelowC: 2 };
    expect(warmtePrijs(hybride, 0)?.hoofd).toBe('gas');
    expect(warmtePrijs(hybride, 6)).toBeNull();
  });

  it('een warmtepomp vergelijkt niets: die is ongeveer even zuinig als een airco', () => {
    const keuze = helpenPrijzen({ soort: 'warmtepomp' }, prijzen);
    expect(keuze.gas).toBeNull();
    const uit = withCvHelp(raw(), { naMin: 5, vanafC: 0.3, aan: {} }, keuze);
    const c = parseSiteConfig(uit.raw, { knownStrategies: defaultStrategies().ids });
    expect(c.ok && c.config.cvHelp && warmtePrijs(c.config.cvHelp, 5)).toBeNull();
  });
});

describe('de keuze bij de pagina Verwarming gaat mee naar de regeling', () => {
  const lees = (vw: Parameters<typeof helpenPrijzen>[0]) => {
    const uit = withCvHelp(raw(), { naMin: 5, vanafC: 0.3, aan: {} }, helpenPrijzen(vw, prijzen));
    const c = parseSiteConfig(uit.raw, { knownStrategies: defaultStrategies().ids });
    return c.ok ? c.config.cvHelp : undefined;
  };

  it('cv en nog niet gekozen: gas, zoals het was', () => {
    expect(lees({ soort: 'cv' })).toMatchObject({ gasEurPerM3: 1.37 });
    expect(lees(null)).toMatchObject({ gasEurPerM3: 1.37 });
  });

  it('hybride: gas onder de omslag, standaard 2°', () => {
    expect(lees({ soort: 'hybride' })).toMatchObject({ gasEurPerM3: 1.37, gasBelowC: 2 });
    expect(lees({ soort: 'hybride', omslagC: -3 })).toMatchObject({ gasBelowC: -3 });
  });

  it('stadsverwarming: de prijs per GJ, geen gas', () => {
    const c = lees({ soort: 'stadsverwarming', eurPerGj: 47.5 });
    expect(c).toMatchObject({ districtEurPerGj: 47.5 });
    expect(c?.gasEurPerM3).toBeUndefined();
  });

  it('elektrisch: stroom, één kWh warmte per kWh', () => {
    expect(lees({ soort: 'elektrisch' })).toMatchObject({ mainCop: 1 });
  });
});

describe('de pagina Verwarming bewaart', () => {
  it('kent geen "weet ik niet" meer: een oud antwoord leest als nog niet gekozen', () => {
    const r = validateConnection({ verwarming: { soort: 'weetniet' } }, niets);
    expect(r.ok && r.answers.verwarming?.soort).toBeNull();
  });

  it('bewaart de prijs per GJ, de omslag en wat er elektrisch verwarmt', () => {
    const r = validateConnection({ verwarming: { soort: 'hybride', omslagC: 4, eurPerGj: 47.123, elektrisch: ['kachels', 'kachels', 'vloer'] } }, niets);
    expect(r.ok && r.answers.verwarming).toMatchObject({ soort: 'hybride', omslagC: 4, eurPerGj: 47.12, elektrisch: ['kachels', 'vloer'] });
  });

  it('weigert wat niet kan', () => {
    expect(validateConnection({ verwarming: { soort: 'kolen' } }, niets).ok).toBe(false);
    expect(validateConnection({ verwarming: { soort: 'hybride', omslagC: 30 } }, niets).ok).toBe(false);
    expect(validateConnection({ verwarming: { soort: 'hybride', omslagC: 2.5 } }, niets).ok).toBe(false);
    expect(validateConnection({ verwarming: { soort: 'stadsverwarming', eurPerGj: 0 } }, niets).ok).toBe(false);
    expect(validateConnection({ verwarming: { soort: 'elektrisch', elektrisch: ['gas'] } }, niets).ok).toBe(false);
  });
});
