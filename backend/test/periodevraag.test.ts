/**
 * Vragen over een andere periode dan vandaag (aanvulling besluit 434): "hoeveel
 * stroom is er vorige maand gebruikt" krijgt het getal van Energie, niet de
 * uitleg waar je prijzen invult.
 */
import { describe, expect, it } from 'vitest';

import type { PeriodeCijfers } from '../src/web/assistant-types.js';
import { ask } from '../src/web/assistant.js';
import { periodeDatum, periodeVraag, type PeriodeVraag } from '../src/web/periodevraag.js';
import { begrijp } from '../src/web/woordzoeker.js';
import { exampleSite } from './site.js';

const vraag = (zin: string, lang: 'nl' | 'en' = 'nl') => {
  const b = begrijp(zin, exampleSite, lang);
  return b.soort === 'huis' ? b.vraag : b.soort;
};
const over = (zin: string, lang: 'nl' | 'en' = 'nl') => {
  const v = vraag(zin, lang);
  return typeof v === 'object' && v.kind === 'verbruik' ? v.over : undefined;
};

describe('een vraag over een periode herkennen', () => {
  it('verstaat vorige maand op de manieren waarop je het zegt', () => {
    for (const zin of ['Hoeveel stroom is er vorige maand gebruikt?', 'Hoeveel stroom hebben wij vorige maand verbruikt', 'Wat was het stroomverbruik afgelopen maand', 'Wat is het verbruik van vorige maand?', 'Hoeveel stroom vorige maand']) {
      expect(over(zin), zin).toEqual({ wat: 'stroom', periode: { soort: 'maand', terug: 1 } });
    }
    expect(over('How much power did we use last month?', 'en')).toEqual({ wat: 'stroom', periode: { soort: 'maand', terug: 1 } });
  });

  it('kent gisteren, een week, een jaar en een maand bij naam', () => {
    expect(over('Hoeveel hebben we gisteren gebruikt')?.periode).toEqual({ soort: 'dag', terug: 1 });
    expect(over('Hoeveel stroom hebben we vorige week gebruikt')?.periode).toEqual({ soort: 'week', terug: 1 });
    expect(over('Hoeveel stroom hebben we dit jaar gebruikt')?.periode).toEqual({ soort: 'jaar', terug: 0 });
    expect(over('Hoeveel stroom hebben we in november 2025 gebruikt')?.periode).toEqual({ soort: 'maand', maand: 11, jaar: 2025 });
    expect(over('Hoeveel stroom hebben we in mei vorig jaar gebruikt')?.periode).toEqual({ soort: 'maand', maand: 5, jaar: 'vorig' });
  });

  it('weet of het over gas, zon, teruglevering of geld gaat', () => {
    expect(over('Hoeveel gas hebben we vorige maand gebruikt')?.wat).toBe('gas');
    expect(over('Hoeveel hebben de panelen vorige week opgewekt')?.wat).toBe('zon');
    expect(over('Hoeveel is er vorige maand teruggeleverd')?.wat).toBe('terug');
    expect(over('Wat kostte de stroom vorige maand')?.wat).toBe('kosten');
  });

  it('laat andere vragen met rust', () => {
    expect(vraag('Waar zie ik het verbruik van vorige maand')).toBe('app');
    expect(vraag('Hoeveel stroom gebruiken we vandaag')).toEqual({ kind: 'verbruik' });
    expect(vraag('Wat kost de stroom deze maand')).toEqual({ kind: 'kosten' });
    expect(vraag('Wat deed je gisteren')).toEqual({ kind: 'vandaag' });
    for (const zin of ['hoeveel stroom gebruikte de airco vorige maand', 'hoeveel water gebruikten we vorige maand', 'ik ben in mei jarig', 'hoeveel graden was het gisteren', 'zet de verwarming aan voor vandaag']) expect(periodeVraag(zin), zin).toBeNull();
  });

  it('rekent de periode uit, ook over de jaargrens', () => {
    const nu = { y: 2027, m: 1, d: 3 };
    expect(periodeDatum({ soort: 'maand', terug: 1 }, nu)).toEqual({ soort: 'maand', datum: '2026-12-01' });
    expect(periodeDatum({ soort: 'maand', maand: 11, jaar: null }, nu)).toEqual({ soort: 'maand', datum: '2026-11-01' });
    expect(periodeDatum({ soort: 'maand', maand: 1, jaar: null }, nu)).toEqual({ soort: 'maand', datum: '2027-01-01' });
    expect(periodeDatum({ soort: 'dag', terug: 1 }, { y: 2027, m: 1, d: 1 })).toEqual({ soort: 'dag', datum: '2026-12-31' });
    expect(periodeDatum({ soort: 'week', terug: 1 }, nu)).toEqual({ soort: 'week', datum: '2026-12-27' });
    expect(periodeDatum({ soort: 'jaar', terug: 1 }, nu)).toEqual({ soort: 'jaar', datum: '2026-01-01' });
    expect(periodeDatum({ soort: 'maand', maand: 5, jaar: 2027 }, nu)).toBeNull();
  });
});

describe('het antwoord over een periode', () => {
  const rapport: PeriodeCijfers['rapport'] = {
    dekking: null,
    geschat: false,
    heeft: { net: true, zon: true, gas: true, prijzen: true },
    stroom: { verbruikKwh: 312.4, eigenZonKwh: 41.2, vanNetKwh: 271.2, terugKwh: 18.5, eigenZonPct: 13, vorigeKwh: null },
    zon: { opgewektKwh: 59.7, zelfKwh: 41.2, terugKwh: 18.5, zelfPct: 69, besteDag: null, vorigeKwh: null, bespaardEuro: null },
    gas: { m3: 84.13, kwh: 822, vorigeM3: null },
    kosten: { regels: [{ soort: 'stroom', naam: 'Stroom', euro: 81.36 }, { soort: 'terug', naam: 'Terug', euro: -2.1 }, { soort: 'gas', naam: 'Gas', euro: 109.37 }, { soort: 'vast', naam: 'Vast', euro: 30 }] as never, totaal: 218.63, vorige: null, zonderPrijs: [], geschat: [] },
  };
  const antwoord = (o: PeriodeVraag, c: Partial<PeriodeCijfers> | 'toekomst' | null = {}, lang: 'nl' | 'en' = 'nl') =>
    ask({ kind: 'verbruik', over: o }, { config: exampleSite, snapshot: null, today: null, nowMs: 0, shadow: true, lang, periode: c === null || c === 'toekomst' ? c : { rapport, datum: '2026-11-01', ditJaar: 2026, loopt: false, ...c } });
  const vorige = (wat: PeriodeVraag['wat']): PeriodeVraag => ({ wat, periode: { soort: 'maand', terug: 1 } });

  it('noemt het getal, en wat er van de panelen kwam', () => {
    const a = antwoord(vorige('stroom'));
    expect(a.antwoord).toBe('In november gebruikte je huis 312,4 kWh stroom. Daarvan kwam 41,2 kWh van je eigen panelen.');
    expect(a.feiten.map((x) => x.tekst)).toEqual(['312,4 kWh', '41,2 kWh']);
    expect(antwoord(vorige('stroom'), {}, 'en').antwoord).toBe('In November your home used 312.4 kWh of electricity. Of that, 41.2 kWh came from your own panels.');
  });

  it('zegt ook gas, zon, teruglevering en kosten', () => {
    expect(antwoord(vorige('gas')).antwoord).toBe('In november gebruikte je huis 84,1 m³ gas.');
    expect(antwoord(vorige('zon')).antwoord).toBe('In november leverden je panelen 59,7 kWh. Daarvan gebruikte je 41,2 kWh zelf.');
    expect(antwoord(vorige('terug')).antwoord).toBe('In november ging er 18,5 kWh terug naar het net.');
    expect(antwoord(vorige('kosten')).antwoord).toBe('In november kostte de stroom € 79,26 en het gas € 109,37, met wat je terugleverde er al af. Met de vaste kosten erbij is dat € 218,63.');
  });

  it('zegt dat er later begonnen is met meten, dat een periode nog loopt, en het jaar als het een ander is', () => {
    expect(antwoord(vorige('gas'), { rapport: { ...rapport, dekking: { vanaf: '2026-11-23', dagen: 7, vanDagen: 30 } } }).antwoord).toBe('In november gebruikte je huis 84,1 m³ gas. Er is pas vanaf 23 november gemeten.');
    expect(antwoord({ wat: 'gas', periode: { soort: 'jaar', terug: 0 } }, { datum: '2026-01-01', loopt: true }).antwoord).toBe('Dit jaar gebruikte je huis tot nu toe 84,1 m³ gas.');
    expect(antwoord({ wat: 'gas', periode: { soort: 'dag', terug: 1 } }).antwoord).toBe('Gisteren gebruikte je huis 84,1 m³ gas.');
    expect(antwoord(vorige('gas'), { datum: '2025-12-01' }).antwoord).toContain('In december 2025 gebruikte');
  });

  it('zegt niets in plaats van 0 Wh', () => {
    const leeg = { rapport: { ...rapport, stroom: { ...rapport.stroom, terugKwh: 0 }, zon: { ...rapport.zon!, opgewektKwh: 0, zelfKwh: 0 } } };
    expect(antwoord(vorige('terug'), leeg).antwoord).toBe('In november ging er niets terug naar het net.');
    expect(antwoord(vorige('zon'), leeg).antwoord).toBe('In november is er geen opbrengst van je panelen gemeten.');
  });

  it('verzint niets als er geen meter of geen meting is', () => {
    expect(antwoord(vorige('stroom'), null).antwoord).toContain('slimme meter');
    expect(antwoord(vorige('gas'), { rapport: { ...rapport, gas: null } }).antwoord).toContain('gasmeter');
    expect(antwoord(vorige('zon'), { rapport: { ...rapport, zon: null } }).antwoord).toContain('panelen');
    expect(antwoord(vorige('kosten'), { rapport: { ...rapport, kosten: { ...rapport.kosten, regels: [], totaal: null } } }).antwoord).toContain('prijzen');
    expect(antwoord(vorige('stroom'), { rapport: { ...rapport, gas: null, zon: null, stroom: { ...rapport.stroom, verbruikKwh: 0, terugKwh: 0 } } }).antwoord).toBe('In november is er niets gemeten.');
    expect(antwoord(vorige('stroom'), 'toekomst').antwoord).toBe('Dat moet nog komen.');
  });
});
