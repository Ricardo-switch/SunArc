/**
 * Het terugplan (besluit 363): wat er terug moet als SunArc uitvalt.
 *
 * Elke regel uit de tabel in docs/weg-terug.md staat hier, met de grenzen die
 * een huis veilig houden: de hoofdverwarming gaat nooit uit, niets gaat aan wat
 * gevaarlijk kan zijn, en wat de bewoner overnam hoort er niet bij.
 */

import { describe, expect, it } from 'vitest';

import type { Actuator, Mode, SiteConfig, Zone } from '../src/core/model.js';
import { terugplan, type TerugInvoer } from '../src/web/terugplan.js';
import { exampleSite } from './site.js';

const basis = exampleSite.actuators.find((a) => a.id === 'nest')!;
const maak = (id: string, o: { role?: 'primary' | 'assist'; heat?: boolean; cool?: boolean; range?: [number, number] } = {}): Actuator => ({
  ...basis,
  id,
  name: id,
  ref: { adapter: 'homeassistant', id: `climate.${id}` },
  role: o.role ?? 'primary',
  capabilities: { canHeat: o.heat ?? true, canCool: o.cool ?? false, setpointRange: o.range ?? [7, 30] },
});
const LEEG = { dag: {}, nacht: {}, voorverwarmen: {}, afwezig: {}, vakantie: {}, handmatig: {} };
const DOELEN = { ...LEEG, dag: { heat: 20, cool: 25 }, nacht: { heat: 16 }, voorverwarmen: { heat: 19 }, afwezig: { heat: 15 }, vakantie: { heat: 12 } };
const zone = (id: string, actuatorIds: string[], setpoints: Zone['setpoints'] = DOELEN): Zone => ({ ...exampleSite.zones[0]!, id, name: id, actuatorIds, setpoints });
const huis = (actuators: Actuator[], zones: Zone[]): SiteConfig => ({ ...exampleSite, actuators, zones });

const cv = maak('cv');
const hoofdAirco = maak('airco', { cool: true, range: [16, 30] });
const hulp = maak('hulp', { role: 'assist', cool: true, range: [16, 30] });
const bad = maak('bad', { range: [10, 30] });

const invoer = (o: Partial<TerugInvoer> & { config: SiteConfig }): TerugInvoer => ({
  laatst: {},
  overgenomen: new Set(),
  modus: 'dag',
  buiten: 'sensor.buiten',
  minstensC: 18,
  verwarming: 'cv',
  elektrisch: new Set(),
  modi: (id) => (id.startsWith('climate.') ? ['off', 'heat', 'cool'] : null),
  hand: [],
  stekkers: [],
  opZon: [],
  magAan: () => false,
  oudeRegeling: false,
  ...o,
});
const zette = (action: 'heat' | 'cool' | 'standby' | 'off', setpointC: number | null = null) => ({ action, setpointC });
const plan = (config: SiteConfig, o: Partial<TerugInvoer> = {}) => terugplan(invoer({ config, ...o }));
const van = (p: ReturnType<typeof plan>, id: string) => p.opdrachten.find((x) => x.entiteit === id);

describe('de hoofdverwarming gaat nooit uit', () => {
  const metCv = huis([cv], [zone('kamer', ['cv'])]);

  it('blijft verwarmen op minstens 18 graden, per huis aan te passen', () => {
    expect(van(plan(metCv, { laatst: { cv: zette('heat', 16) } }), 'climate.cv')).toEqual({
      entiteit: 'climate.cv',
      gezet: { standen: ['heat'], doelC: 16 },
      doe: { stand: 'heat', minstensC: 18 },
      vanafMs: null,
      waarom: 'hoofdverwarming',
      blijf: true,
    });
    expect(van(plan(metCv, { laatst: { cv: zette('heat', 16) }, minstensC: 15 }), 'climate.cv')?.doe).toEqual({ stand: 'heat', minstensC: 15 });
  });

  it('gaat weer aan als SunArc hem had uitgezet', () => {
    const o = van(plan(metCv, { laatst: { cv: zette('off') } }), 'climate.cv');
    expect(o).toMatchObject({ gezet: { standen: ['off'] }, doe: { stand: 'heat', minstensC: 18 }, waarom: 'weer-aan' });
    expect(o?.gezet).not.toHaveProperty('doelC');
  });

  it('krijgt in geen enkele stand of modus de opdracht uit, ook niet als airco die verwarmde', () => {
    const standen = [zette('heat', 20), zette('off'), zette('standby', 16)];
    for (const modus of ['dag', 'nacht', 'voorverwarmen', 'afwezig', 'vakantie'] as Mode[]) {
      for (const laatst of standen) {
        for (const buiten of [null, 'sensor.buiten']) {
          const p = plan(huis([cv, hoofdAirco], [zone('a', ['cv']), zone('b', ['airco'])]), { laatst: { cv: laatst, airco: laatst }, modus, buiten, verwarming: 'airco' });
          expect(p.opdrachten.filter((x) => x.doe.stand === 'off' || x.anders != null)).toEqual([]);
        }
      }
    }
  });

  it('past 18 graden in wat het apparaat kan', () => {
    const klein = maak('klein', { range: [5, 17] });
    expect(van(plan(huis([klein], [zone('kamer', ['klein'])]), { laatst: { klein: zette('off') } }), 'climate.klein')?.doe).toEqual({ stand: 'heat', minstensC: 17 });
  });

  it('kiest de stand die het apparaat kent, en blokkeert als verwarmen niet zeker kan', () => {
    const laatst = { cv: zette('off') };
    const met = (modi: string[] | null) => plan(metCv, { laatst, modi: () => modi });
    // Een thermostaat die alleen verwarmt en dat heat_cool of auto noemt.
    expect(van(met(['off', 'heat_cool']), 'climate.cv')?.doe.stand).toBe('heat_cool');
    expect(van(met(['off', 'auto']), 'climate.cv')?.doe.stand).toBe('auto');
    for (const modi of [['off'], null]) {
      const p = met(modi);
      expect(p.opdrachten).toEqual([]);
      expect(p.open).toEqual([{ entiteit: 'climate.cv', reden: 'kan-niet-verwarmen', blokkeert: true }]);
      expect(p.volledig).toBe(false);
    }
    // Kan het apparaat ook koelen, dan kan heat_cool gaan koelen: dan nooit.
    const p = plan(huis([hoofdAirco], [zone('kamer', ['airco'])]), { laatst: { airco: zette('off') }, modi: () => ['off', 'heat_cool', 'auto'] });
    expect(p.volledig).toBe(false);
  });
});

describe('vakantie', () => {
  const metCv = huis([cv], [zone('kamer', ['cv'])]);

  it('verandert niets aan een verwarming die aan staat', () => {
    expect(plan(metCv, { modus: 'vakantie', laatst: { cv: zette('heat', 12) } }).opdrachten).toEqual([]);
  });

  it('zet een verwarming die SunArc uitzette op het vakantiedoel, anders kan het huis bevriezen', () => {
    expect(van(plan(metCv, { modus: 'vakantie', laatst: { cv: zette('off') } }), 'climate.cv')).toMatchObject({ doe: { stand: 'heat', doelC: 12 }, waarom: 'vakantie' });
    // Zonder vakantiedoel het laagste wat het apparaat kan.
    const zonder = huis([cv], [zone('kamer', ['cv'], { ...DOELEN, vakantie: {} })]);
    expect(van(plan(zonder, { modus: 'vakantie', laatst: { cv: zette('off') } }), 'climate.cv')?.doe).toEqual({ stand: 'heat', doelC: 7 });
  });

  it('zet een airco die koelt ook dan uit', () => {
    const p = plan(huis([hoofdAirco], [zone('kamer', ['airco'])]), { modus: 'vakantie', laatst: { airco: zette('cool', 25) }, verwarming: 'airco' });
    expect(van(p, 'climate.airco')).toMatchObject({ doe: { stand: 'heat', doelC: 16 }, anders: { stand: 'off' } });
  });
});

describe('airco', () => {
  const alleenAirco = huis([hoofdAirco], [zone('kamer', ['airco'])]);
  const als = (laatst: ReturnType<typeof zette>, o: Partial<TerugInvoer> = {}, config = alleenAirco) => van(plan(config, { laatst: { airco: laatst }, verwarming: 'airco', ...o }), 'climate.airco');

  it('blijft als hoofdverwarming verwarmen, en gaat uit als hij koelde', () => {
    // Wie al verwarmt, blijft dat doen, hoe het buiten ook is.
    expect(als(zette('heat', 21))).toEqual({ entiteit: 'climate.airco', gezet: { standen: ['heat'], doelC: 21 }, doe: { stand: 'heat', minstensC: 18 }, vanafMs: null, waarom: 'hoofdverwarming', blijf: true });
  });

  it('gaat na koelen eerst uit en wacht dan op kou, alleen als hoofdverwarming met een verwarmingsdoel', () => {
    expect(als(zette('cool', 24))).toEqual({
      entiteit: 'climate.airco',
      gezet: { standen: ['cool'], doelC: 24 },
      doe: { stand: 'heat', doelC: 18 },
      vanafMs: null,
      waarom: 'airco-uit',
      buiten: { entiteit: 'sensor.buiten', onderC: 16 },
      anders: { stand: 'off' },
      blijf: true,
    });
    const alleenKoelen = huis([hoofdAirco], [zone('kamer', ['airco'], { ...LEEG, dag: { cool: 24 }, vakantie: { heat: 12 } })]);
    expect(als(zette('cool', 24), {}, alleenKoelen)).toEqual({ entiteit: 'climate.airco', gezet: { standen: ['cool'], doelC: 24 }, doe: { stand: 'off' }, vanafMs: null, waarom: 'airco-uit' });
    // Kan hij niet verwarmen, dan gaat hij nog steeds uit, en is het plan niet volledig.
    const p = plan(alleenAirco, { laatst: { airco: zette('cool', 24) }, modi: () => ['off', 'cool'] });
    expect(van(p, 'climate.airco')?.doe).toEqual({ stand: 'off' });
    expect(p.open).toEqual([{ entiteit: 'climate.airco', reden: 'kan-niet-verwarmen', blokkeert: true }]);
  });

  it('doet op stand-by hetzelfde als een airco die uit stond', () => {
    for (const modus of ['dag', 'nacht', 'afwezig', 'vakantie'] as Mode[]) {
      const { gezet: _a, ...uit } = als(zette('off'), { modus })!;
      const { gezet, ...standby } = als(zette('standby', 20), { modus })!;
      expect(standby, modus).toEqual(uit);
      expect(gezet).toEqual({ standen: ['heat', 'cool'], doelC: 20 });
    }
    const alleenKoelen = huis([hoofdAirco], [zone('kamer', ['airco'], { ...LEEG, dag: { cool: 24 } })]);
    expect(als(zette('standby', 25), {}, alleenKoelen)).toBeUndefined();
    // Een thermostaat die alleen verwarmt, houdt minstens 18 graden, zonder voorwaarde.
    expect(van(plan(huis([cv], [zone('kamer', ['cv'])]), { laatst: { cv: zette('standby', 16) } }), 'climate.cv')).toMatchObject({ doe: { stand: 'heat', minstensC: 18 }, waarom: 'hoofdverwarming' });
  });

  it('staat als hoofdverwarming die uit is altijd in het plan, en gaat pas aan als het vangnet onder 16 graden meet', () => {
    // Hoe koud het bij het laatste besluit was, telt niet: de uitval kan dagen duren.
    expect(als(zette('off'))).toEqual({
      entiteit: 'climate.airco',
      gezet: { standen: ['off'] },
      doe: { stand: 'heat', doelC: 18 },
      vanafMs: null,
      waarom: 'weer-aan',
      buiten: { entiteit: 'sensor.buiten', onderC: 16 },
      blijf: true,
    });
    expect(als(zette('off'), { buiten: 'weather.huis' })?.buiten).toEqual({ entiteit: 'weather.huis', onderC: 16 });
    // Bij vakantie naar het vakantiedoel, met dezelfde voorwaarde. Ook vanaf stand-by.
    for (const laatst of [zette('off'), zette('standby', 18)]) {
      expect(als(laatst, { modus: 'vakantie' })).toMatchObject({ doe: { stand: 'heat', doelC: 16 }, waarom: 'vakantie', buiten: { entiteit: 'sensor.buiten', onderC: 16 } });
    }
    // Een doel in een ander dagdeel telt ook: de uitval kan tot de volgende dag duren.
    const alleenOverdag = huis([hoofdAirco], [zone('kamer', ['airco'], { ...LEEG, dag: { heat: 20 } })]);
    expect(als(zette('off'), { modus: 'nacht' }, alleenOverdag)?.doe).toEqual({ stand: 'heat', doelC: 18 });
    const alleenKoelen = huis([hoofdAirco], [zone('kamer', ['airco'], { ...LEEG, dag: { cool: 24 } })]);
    expect(als(zette('off'), {}, alleenKoelen)).toBeUndefined();
    expect(als(zette('off'), { buiten: null }, alleenKoelen)).toBeUndefined();
  });

  it('gaat zonder voorwaarde weer aan als er buiten niets te meten is: een koud huis is erger', () => {
    const o = als(zette('off'), { buiten: null });
    expect(o?.doe).toEqual({ stand: 'heat', doelC: 18 });
    expect(o).not.toHaveProperty('buiten');
  });

  it('is niet volledig zolang niet bekend is waar er gemeten wordt, alleen als een airco daarvan afhangt', () => {
    const onbekend = [{ entiteit: 'climate.airco', reden: 'bron-onbekend', blokkeert: true }];
    const hand = [{ id: 'climate.airco', modus: 'verwarmen' as const, gezet: 22, direct: true, totMs: 9 }];
    for (const o of [{ laatst: { airco: zette('off') } }, { laatst: { airco: zette('standby', 18) } }, { hand }] as Partial<TerugInvoer>[]) {
      const p = plan(alleenAirco, { ...o, buiten: undefined });
      expect([p.volledig, p.open, p.opdrachten]).toEqual([false, onbekend, []]);
    }
    const koelde = plan(alleenAirco, { laatst: { airco: zette('cool', 24) }, buiten: undefined });
    expect([koelde.volledig, koelde.open, koelde.opdrachten[0]?.doe]).toEqual([false, onbekend, { stand: 'off' }]);
    // Wie er niet van afhangt, merkt er niets van.
    const cvUit = huis([cv, hulp], [zone('kamer', ['cv', 'hulp'])]);
    expect(plan(cvUit, { laatst: { cv: zette('off'), hulp: zette('cool', 24) }, buiten: undefined }).volledig).toBe(true);
    expect(plan(alleenAirco, { laatst: { airco: zette('heat', 21) }, buiten: undefined }).volledig).toBe(true);
  });

  it('geeft de voorwaarde alleen aan een airco: een thermostaat gaat altijd weer aan', () => {
    const p = plan(huis([cv, hoofdAirco], [zone('a', ['cv']), zone('b', ['airco'])]), { laatst: { cv: zette('off'), airco: zette('off') } });
    expect(p.opdrachten.map((x) => [x.entiteit, x.buiten?.entiteit ?? null])).toEqual([['climate.airco', 'sensor.buiten'], ['climate.cv', null]]);
  });

  it('blokkeert als hij niet kan verwarmen, ook als dat nu niet nodig is: het kan nog koud worden', () => {
    const p = plan(alleenAirco, { laatst: { airco: zette('off') }, modi: () => ['off', 'cool'] });
    expect(p.open).toEqual([{ entiteit: 'climate.airco', reden: 'kan-niet-verwarmen', blokkeert: true }]);
    expect(p.volledig).toBe(false);
  });

  it('telt een vakantiedoel alleen bij vakantie, en elk ander dagdeel altijd', () => {
    const met = (dagdeel: Mode) => huis([hoofdAirco], [zone('kamer', ['airco'], { ...LEEG, [dagdeel]: { heat: 20 } })]);
    const gewoon: Mode[] = ['dag', 'nacht', 'voorverwarmen', 'afwezig'];
    for (const modus of gewoon) {
      expect(als(zette('off'), { modus }, met('vakantie')), modus).toBeUndefined();
      for (const dagdeel of gewoon) expect(als(zette('off'), { modus }, met(dagdeel))?.doe, `${modus}, doel bij ${dagdeel}`).toEqual({ stand: 'heat', doelC: 18 });
    }
    expect(als(zette('off'), { modus: 'vakantie' }, met('vakantie'))?.doe).toEqual({ stand: 'heat', doelC: 20 });
    // Ook op een eindtijd met de hand: zonder doel dat telt is verwarmen niet nodig.
    const hand = [{ id: 'climate.airco', modus: 'verwarmen' as const, gezet: 22, direct: true, totMs: 9 }];
    const doe = (modus: Mode) => plan(met('vakantie'), { verwarming: 'airco', hand, modus }).opdrachten[0]?.doe.stand;
    expect([doe('dag'), doe('vakantie')]).toEqual(['off', 'heat']);
  });

  it('houdt nooit een hoger doel over van het koelen: verwarmen naar 25 graden kan niet', () => {
    // Uit of op stand-by kan het apparaat nog het koeldoel onthouden. Alleen wie al verwarmde, houdt zijn hogere doel.
    for (const laatst of [zette('off', 25), zette('standby', 25)]) {
      const doe = als(laatst)?.doe;
      expect(doe).toEqual({ stand: 'heat', doelC: 18 });
      expect(doe).not.toHaveProperty('minstensC');
    }
  });

  it('gaat altijd uit als hij alleen hielp, koelde of op stand-by stond', () => {
    const metHulp = huis([cv, hulp], [zone('kamer', ['cv', 'hulp'])]);
    for (const laatst of [zette('heat', 21), zette('cool', 24), zette('standby', 18)]) {
      expect(van(plan(metHulp, { laatst: { hulp: laatst } }), 'climate.hulp')).toMatchObject({ doe: { stand: 'off' }, waarom: 'airco-uit' });
    }
    // Al uit: niets te doen.
    expect(van(plan(metHulp, { laatst: { hulp: zette('off') } }), 'climate.hulp')).toBeUndefined();
  });

  it('herkent stand-by in elke stand die het apparaat dan kan hebben', () => {
    const metHulp = huis([cv, hulp], [zone('kamer', ['cv', 'hulp'])]);
    expect(van(plan(metHulp, { laatst: { hulp: zette('standby', 18) } }), 'climate.hulp')?.gezet.standen).toEqual(['heat', 'cool']);
  });
});

describe('blijven proberen', () => {
  const config = huis([cv, hoofdAirco, hulp, bad], [zone('a', ['cv']), zone('b', ['airco', 'hulp']), zone('badkamer', ['bad'])]);
  const alles: Partial<TerugInvoer> = {
    verwarming: 'airco',
    elektrisch: new Set(['bad']),
    laatst: { cv: zette('heat', 20), airco: zette('off'), hulp: zette('cool', 24), bad: zette('heat', 22) },
    opZon: ['switch.zon'],
    stekkers: [{ id: 'stekker-x', actuator: 'switch.x', aan: true, was: false, totMs: 7, sindsMs: 1 }],
  };
  const blijft = (o: Partial<TerugInvoer>) => plan(config, { ...alles, ...o }).opdrachten.filter((x) => x.blijf).map((x) => x.entiteit);

  it('geldt alleen voor de hoofdverwarming: andere apparaten houden het uur', () => {
    expect(blijft({})).toEqual(['climate.airco', 'climate.cv']);
    expect(blijft({ laatst: { airco: zette('cool', 24) } })).toEqual(['climate.airco']);
    expect(blijft({ laatst: {}, hand: [{ id: 'climate.airco', modus: 'verwarmen', gezet: 22, direct: true, totMs: 9 }] })).toEqual(['climate.airco']);
    // Elektrische verwarming als enige in huis is ook de hoofdverwarming.
    expect(plan(huis([bad], [zone('badkamer', ['bad'])]), { elektrisch: new Set(['bad']), verwarming: null, laatst: { bad: zette('off') } }).opdrachten[0]?.blijf).toBe(true);
    // Wat alleen uitgaat of zijn eigen doel terugkrijgt, houdt het uur.
    expect(blijft({ laatst: {}, modus: 'handmatig', hand: [{ id: 'climate.airco', modus: 'verwarmen', gezet: 22, direct: true, totMs: 9 }] })).toEqual([]);
    expect(blijft({ laatst: {}, hand: [{ id: 'climate.knop', modus: 'verwarmen', thermostaat: true, gezet: 22, terug: 18, totMs: 9 }] })).toEqual([]);
  });

  it('geldt nooit in een huis met een oude regeling: die beslist na het ingrijpen', () => {
    expect(blijft({ oudeRegeling: true })).toEqual([]);
    expect(blijft({ oudeRegeling: true, laatst: { airco: zette('cool', 24) } })).toEqual([]);
    // De opdrachten zelf blijven gelijk, ook de voorwaarde.
    const zonder = (o: Partial<TerugInvoer>) => plan(config, { ...alles, ...o }).opdrachten.map(({ blijf: _b, ...x }) => x);
    expect(zonder({ oudeRegeling: true })).toEqual(zonder({}));
    expect(plan(config, { ...alles, oudeRegeling: true }).nr).not.toBe(plan(config, alles).nr);
  });
});

describe('elektrische verwarming', () => {
  const elektrisch = new Set(['bad']);

  it('gaat naar het nachtdoel als het huis een andere hoofdverwarming heeft, en nooit omhoog', () => {
    const config = huis([cv, bad], [zone('kamer', ['cv']), zone('badkamer', ['bad'])]);
    expect(van(plan(config, { elektrisch, laatst: { bad: zette('heat', 22) } }), 'climate.bad')).toMatchObject({ doe: { stand: 'heat', doelC: 16 }, waarom: 'elektrisch' });
    expect(van(plan(config, { elektrisch, laatst: { bad: zette('heat', 14) } }), 'climate.bad')).toBeUndefined();
    // Uit blijft uit: de andere hoofdverwarming houdt het huis op temperatuur.
    expect(van(plan(config, { elektrisch, laatst: { bad: zette('off') } }), 'climate.bad')).toBeUndefined();
  });

  it('is zelf de hoofdverwarming als er geen andere is', () => {
    const config = huis([bad], [zone('badkamer', ['bad'])]);
    expect(van(plan(config, { elektrisch, verwarming: null, laatst: { bad: zette('off') } }), 'climate.bad')).toMatchObject({ doe: { stand: 'heat', minstensC: 18 } });
    // De bewoner zei dat er een cv is, ook al kent SunArc hem niet.
    expect(van(plan(config, { elektrisch, verwarming: 'cv', laatst: { bad: zette('heat', 22) } }), 'climate.bad')?.doe).toEqual({ stand: 'heat', doelC: 16 });
  });
});

describe('een kamer zonder bekende hoofdverwarming', () => {
  const zolder = huis([hulp], [zone('zolder', ['hulp'])]);

  it('blokkeert, zodat SunArc die kamer niet mag regelen', () => {
    const p = plan(zolder, { verwarming: null, laatst: { hulp: zette('heat', 20) } });
    expect(p.open).toEqual([{ entiteit: 'climate.hulp', reden: 'hoofdverwarming-onbekend', blokkeert: true }]);
    expect(p.volledig).toBe(false);
    // Wat SunArc al aanzette, gaat wel terug.
    expect(van(p, 'climate.hulp')?.doe).toEqual({ stand: 'off' });
  });

  it('is geen probleem met een verwarming voor het hele huis, of als de kamer alleen koelt', () => {
    expect(plan(zolder, { verwarming: 'cv' }).volledig).toBe(true);
    expect(plan(huis([cv, hulp], [zone('kamer', ['cv']), zone('zolder', ['hulp'])]), { verwarming: null }).volledig).toBe(true);
    expect(plan(huis([hulp], [zone('zolder', ['hulp'], { ...LEEG, dag: { cool: 24 } })]), { verwarming: null }).volledig).toBe(true);
    // Een kamer met alleen een vakantiedoel moet bij vakantie ook een hoofdverwarming hebben.
    expect(plan(huis([hulp], [zone('zolder', ['hulp'], { ...LEEG, vakantie: { heat: 12 } })]), { verwarming: null }).volledig).toBe(false);
    // Airco's als verwarming helpen een andere kamer niet.
    expect(plan(huis([hoofdAirco, hulp], [zone('kamer', ['airco']), zone('zolder', ['hulp'])]), { verwarming: 'airco' }).volledig).toBe(false);
  });
});

describe('de bewoner wint', () => {
  const config = huis([cv, hulp], [zone('kamer', ['cv', 'hulp'])]);
  const laatst = { cv: zette('off'), hulp: zette('cool', 24) };

  it('laat staan wat de bewoner overnam, en alles in de stand handmatig', () => {
    expect(plan(config, { laatst, overgenomen: new Set(['cv', 'hulp']) }).opdrachten).toEqual([]);
    expect(plan(config, { laatst, modus: 'handmatig' }).opdrachten).toEqual([]);
  });

  it('blokkeert als SunArc wel het doel zette maar de stand niet bekend is', () => {
    const p = plan(config, { laatst: { hulp: { action: null, setpointC: 24 } } });
    expect(p.open).toEqual([{ entiteit: 'climate.hulp', reden: 'stand-onbekend', blokkeert: true }]);
    expect(p.volledig).toBe(false);
  });

  it('laat staan wat SunArc nooit zette', () => {
    expect(plan(config).opdrachten).toEqual([]);
    expect(plan(config, { laatst: { cv: { action: null, setpointC: null } } }).opdrachten).toEqual([]);
  });

  it('geeft met de hand voorrang op de regeling, en pas op de eindtijd', () => {
    const p = plan(config, { laatst, hand: [{ id: 'climate.hulp', modus: 'verwarmen', gezet: 21, direct: true, totMs: 5_000 }] });
    expect(p.opdrachten.filter((x) => x.entiteit === 'climate.hulp')).toEqual([
      { entiteit: 'climate.hulp', gezet: { standen: ['heat'], doelC: 21 }, doe: { stand: 'off' }, vanafMs: 5_000, waarom: 'met-de-hand' },
    ]);
  });
});

describe('met de hand, precies zoals hand.ts het terugzet', () => {
  const leeg = huis([], []);
  const een = (hand: TerugInvoer['hand'][number]) => plan(leeg, { hand: [hand] });

  it('zet een stekker, drogen of ventileren uit op de eindtijd', () => {
    expect(een({ id: 'switch.kachel', modus: 'aan', direct: true, totMs: 9 }).opdrachten).toEqual([{ entiteit: 'switch.kachel', gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: 9, waarom: 'met-de-hand' }]);
    expect(een({ id: 'climate.airco', modus: 'drogen', hvac: 'dry', direct: true, totMs: 9 }).opdrachten[0]).toMatchObject({ gezet: { standen: ['dry'] }, doe: { stand: 'off' } });
  });

  it('zet een radiatorknop terug op zijn eigen doel, niet uit', () => {
    expect(een({ id: 'climate.knop', modus: 'verwarmen', thermostaat: true, gezet: 22, terug: 18, totMs: 9 }).opdrachten).toEqual([
      { entiteit: 'climate.knop', gezet: { standen: [], doelC: 22 }, doe: { doelC: 18 }, vanafMs: 9, waarom: 'met-de-hand' },
    ]);
  });

  it('zet ook op de eindtijd de hoofdverwarming niet uit als die nodig is', () => {
    const config = huis([hoofdAirco], [zone('kamer', ['airco'])]);
    const hand = [{ id: 'climate.airco', modus: 'verwarmen' as const, gezet: 22, direct: true, totMs: 9 }];
    const op = (o: Partial<TerugInvoer>) => plan(config, { verwarming: 'airco', hand, ...o }).opdrachten[0]!;
    // Is het dan te warm, dan gaat hij op de eindtijd uit. Wordt het later kouder, dan gaat hij alsnog aan.
    expect(op({})).toEqual({
      entiteit: 'climate.airco',
      gezet: { standen: ['heat'], doelC: 22 },
      doe: { stand: 'heat', doelC: 18 },
      vanafMs: 9,
      waarom: 'met-de-hand',
      buiten: { entiteit: 'sensor.buiten', onderC: 16 },
      anders: { stand: 'off' },
      blijf: true,
    });
    expect(op({ modus: 'vakantie' })).toMatchObject({ doe: { stand: 'heat', doelC: 16 }, buiten: { onderC: 16 }, anders: { stand: 'off' } });
    // Zonder meting altijd aan.
    expect(op({ buiten: null }).doe).toEqual({ stand: 'heat', doelC: 18 });
    expect(op({ buiten: null })).not.toHaveProperty('anders');
    // In handmatig regelt de bewoner alles zelf: terug zoals het was.
    expect(op({ modus: 'handmatig' }).doe).toEqual({ stand: 'off' });
    expect(op({ modus: 'handmatig' })).not.toHaveProperty('buiten');
  });

  it('zegt open dat een knop van de oude regeling niet terug kan, zonder te blokkeren', () => {
    const p = een({ id: 'climate.nest', modus: 'verwarmen', knop: 'input_number.temp_nest_dag', gezet: 21, terug: 20, totMs: 9 });
    expect(p.opdrachten).toEqual([]);
    expect(p.open).toEqual([{ entiteit: 'input_number.temp_nest_dag', reden: 'knop', blokkeert: false }]);
    expect(p.volledig).toBe(true);
  });
});

describe('stekkers', () => {
  const leeg = huis([], []);
  const stekker = (aan: boolean, was: boolean | null) => ({ id: 'stekker-x', actuator: 'switch.x', aan, was, totMs: 7, sindsMs: 1 });

  it('zet een stekker op zon uit, meteen bij uitval', () => {
    expect(plan(leeg, { opZon: ['switch.zon'] }).opdrachten).toEqual([{ entiteit: 'switch.zon', gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: null, waarom: 'stekker-op-zon' }]);
  });

  it('zet met de hand terug zoals hij was, op de eindtijd', () => {
    expect(plan(leeg, { stekkers: [stekker(true, false)] }).opdrachten).toEqual([{ entiteit: 'switch.x', gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: 7, waarom: 'met-de-hand' }]);
    // Hoe hij was, is niet bekend: dan het tegenovergestelde, zoals stekkerhand.ts.
    expect(plan(leeg, { stekkers: [stekker(true, null)] }).opdrachten[0]?.doe).toEqual({ stand: 'off' });
  });

  it('zet nooit vanzelf iets aan wat gevaarlijk kan zijn of onbekend is', () => {
    const gevaarlijk = plan(leeg, { stekkers: [stekker(false, true)] });
    expect(gevaarlijk.opdrachten).toEqual([]);
    expect(gevaarlijk.open).toEqual([{ entiteit: 'switch.x', reden: 'niet-vanzelf-aan', blokkeert: false }]);
    expect(plan(leeg, { stekkers: [stekker(false, true)], magAan: (id) => id === 'switch.x' }).opdrachten[0]?.doe).toEqual({ stand: 'on' });
  });

  it('geeft per stekker één opdracht: met de hand gaat voor op zon', () => {
    const p = plan(leeg, { opZon: ['switch.x'], stekkers: [stekker(true, false)] });
    expect(p.opdrachten).toHaveLength(1);
    expect(p.opdrachten[0]).toMatchObject({ vanafMs: 7, waarom: 'met-de-hand' });
    // Zette SunArc hem op zon aan en hield de bewoner hem aan: op de eindtijd alsnog uit, want zo was hij vóór de zon.
    expect(plan(leeg, { opZon: ['switch.x'], stekkers: [stekker(true, true)] }).opdrachten).toEqual([
      { entiteit: 'switch.x', gezet: { standen: ['on'] }, doe: { stand: 'off' }, vanafMs: 7, waarom: 'stekker-op-zon' },
    ]);
    // Zette de bewoner hem juist uit, dan gaat hij niet weer aan.
    expect(plan(leeg, { opZon: ['switch.x'], stekkers: [stekker(false, true)], magAan: () => true }).opdrachten).toEqual([]);
  });
});

describe('het plan zelf', () => {
  const config = huis([cv, hulp, bad], [zone('kamer', ['cv', 'hulp']), zone('badkamer', ['bad'])]);
  const alles: Partial<TerugInvoer> = {
    laatst: { cv: zette('heat', 20), hulp: zette('cool', 24), bad: zette('heat', 22) },
    elektrisch: new Set(['bad']),
    opZon: ['switch.zon'],
    hand: [{ id: 'switch.kachel', modus: 'aan', direct: true, totMs: 9 }],
    stekkers: [{ id: 'stekker-x', actuator: 'switch.x', aan: true, was: false, totMs: 7, sindsMs: 1 }],
  };

  it('heeft een nummer dat alleen verandert als de inhoud verandert', () => {
    const a = plan(config, alles);
    expect(a.nr).toMatch(/^[0-9a-f]{12}$/);
    // Een andere bron telt alleen voor wie ervan afhangt.
    expect(plan(config, { ...alles, buiten: 'weather.huis' }).nr).toBe(a.nr);
    const airco = (buiten: string) => plan(huis([hoofdAirco], [zone('kamer', ['airco'])]), { laatst: { airco: zette('off') }, buiten }).nr;
    expect(airco('sensor.buiten')).toBe(airco('sensor.buiten'));
    expect(airco('weather.huis')).not.toBe(airco('sensor.buiten'));
    expect(plan({ ...config, actuators: [...config.actuators].reverse() }, alles).nr).toBe(a.nr);
    expect(plan(config, { ...alles, opZon: [] }).nr).not.toBe(a.nr);
  });

  it('bevat alleen klimaat en schakelaars, elk één keer, met alleen toegestane opdrachten', () => {
    const p = plan(config, alles);
    expect(p.opdrachten).toHaveLength(6);
    expect(new Set(p.opdrachten.map((x) => x.entiteit)).size).toBe(6);
    for (const o of p.opdrachten) {
      expect(o.entiteit).toMatch(/^(climate|switch)\.[a-z0-9_]+$/);
      expect(Object.keys(o.doe).every((k) => ['stand', 'doelC', 'minstensC'].includes(k))).toBe(true);
      if (o.entiteit.startsWith('switch.')) expect(Object.keys(o.doe)).toEqual(['stand']);
    }
  });

  it('laat alles weg wat geen klimaatapparaat of schakelaar is', () => {
    const raar = { ...hulp, id: 'raar', ref: { adapter: 'homeassistant', id: 'script.alles_uit' } };
    const p = plan(huis([cv, raar], [zone('kamer', ['cv', 'raar'])]), { laatst: { raar: zette('heat', 20) }, opZon: ['light.lamp'] });
    expect(p.opdrachten).toEqual([]);
    expect(p.open).toEqual([{ entiteit: 'script.alles_uit', reden: 'soort-onbekend', blokkeert: true }]);
    expect(p.volledig).toBe(false);
  });
});
