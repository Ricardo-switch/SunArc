/**
 * De kamers volgen Home Assistant (besluit 362, versie 3): weg, nieuw, en wat
 * de bewoner met een kamer kan doen. Het huis is verzonnen.
 */

import { describe, expect, it } from 'vitest';

import type { HaEntityState } from '../src/adapters/homeassistant/client.js';
import { buildHouse, gebiedenNu, kapVan, knownForLayout, lampsFor, outsideFromNames, type HouseRegisters } from '../src/web/house.js';
import { isLeeg, kamerActie, koppelNamen, nieuweKamers, ookInHa, volgHa, vraagKamers } from '../src/web/kamers-ha.js';
import { validateLayout, type Layout, type LayoutRoom } from '../src/web/layout.js';
import { meldingenBron } from '../src/web/meldingen-bron.js';
import { wat } from '../src/web/meldingen.js';
import { registers as huis, snapshot, states as huisStates } from './house-fixture.js';
import { exampleSite } from './site.js';

const NU = Date.UTC(2026, 10, 29, 12);
const DAG = 86_400_000;

const lamp = (id: string): [string, HaEntityState] => [id, { entity_id: id, state: 'on', attributes: { friendly_name: id.slice(6) }, last_changed: '', last_updated: '' }];
const states = new Map<string, HaEntityState>([lamp('light.eettafel'), lamp('light.hal'), lamp('light.terras'), lamp('light.sfeer')]);

type Gebied = [id: string, naam: string, etage?: string | null];
/** Een huis met gebieden, en per entiteit het gebied waar hij in hangt. */
function maak(gebieden: Gebied[], in_: Record<string, string>): HouseRegisters {
  return {
    floors: [
      { floor_id: 'beneden', name: 'Begane grond', level: 0 },
      { floor_id: 'boven', name: 'Boven', level: 1 },
      { floor_id: 'buiten', name: 'Buiten', level: 0 },
    ],
    areas: gebieden.map(([area_id, name, floor_id = 'beneden']) => ({ area_id, name, floor_id })),
    devices: [],
    entities: Object.entries(in_).map(([entity_id, area_id]) => ({ entity_id, device_id: null, area_id })),
  };
}
const kamer = (id: string, extra: Partial<LayoutRoom> = {}): LayoutRoom => ({ id, naam: id.charAt(0).toUpperCase() + id.slice(1), etage: 'bg', zones: [], regelzone: null, haGebied: id, ...extra });
const indeling = (kamers: LayoutRoom[], extra: Partial<Layout> = {}): Layout => ({ versie: 1, etages: {}, kamers, apparaten: {}, ...extra });
const nu = (r: HouseRegisters) => gebiedenNu(exampleSite, r, states);
const ids = (l: Layout) => l.kamers.map((k) => k.id);

const BASIS: Gebied[] = [['eethoek', 'Eethoek'], ['hal', 'Hal']];
const IN = { 'light.eettafel': 'eethoek', 'light.hal': 'hal' };
const bekend = indeling([kamer('eethoek'), kamer('hal')], { haBekend: ['eethoek', 'hal'] });

describe('een gebied dat weg is in Home Assistant', () => {
  const metKamer = (extra: Partial<LayoutRoom> = {}, l: Partial<Layout> = {}) => indeling([kamer('eethoek'), kamer('hal'), kamer('alles', extra)], { haBekend: ['alles', 'eethoek', 'hal'], ...l });

  it('gaat vanzelf weg als de kamer leeg is', () => {
    const na = volgHa(metKamer(), nu(maak(BASIS, IN)), NU);
    expect(ids(na)).toEqual(['eethoek', 'hal']);
    expect(vraagKamers(na, maak(BASIS, IN).areas)).toEqual([]);
  });

  it('blijft met een apparaat, een vak, een deel of iets van het klimaat, en dan komt de vraag', () => {
    const r = maak(BASIS, { ...IN, 'light.terras': '' });
    const gevallen: Layout[] = [
      metKamer({}, { apparaten: { 'light.terras': { kamer: 'alles', zone: null } } }),
      metKamer({}, { plattegrond: { bg: [{ kamer: 'alles', vakken: [[0, 0, 2, 2]] }] } }),
      metKamer({ zones: [{ id: 'hoek', naam: 'Hoek' }] }),
      metKamer({ regelzone: 'woonkamer' }),
      metKamer({ meten: ['sensor.alles'] }),
    ];
    for (const l of gevallen) {
      const na = volgHa(l, nu(r), NU);
      expect(ids(na)).toContain('alles');
      expect(vraagKamers(na, r.areas).map((k) => k.id)).toEqual(['alles']);
    }
  });

  it('telt een verborgen apparaat niet, en een apparaat dat er niet meer is ook niet', () => {
    const r = maak(BASIS, { ...IN, 'light.terras': '' });
    const verborgen = metKamer({}, { apparaten: { 'light.terras': { kamer: 'alles', zone: null } }, verborgen: ['light.terras'] });
    expect(ids(volgHa(verborgen, nu(r), NU))).not.toContain('alles');
    const oud = metKamer({}, { apparaten: { 'light.bestaat_niet': { kamer: 'alles', zone: null } } });
    expect(isLeeg(oud, oud.kamers[2]!, nu(r))).toBe(true);
    // Wat SunArc zelf maakt, zoals een lamp achter een schakelaar, staat niet in Home Assistant maar is er wel.
    const eigen = metKamer({}, { apparaten: { 'schakelaar-hal': { kamer: 'alles', zone: null } } });
    expect(isLeeg(eigen, eigen.kamers[2]!, nu(r))).toBe(false);
  });

  it('verandert niets bij een storing: geen gebieden, of ineens meer dan de helft weg', () => {
    const l = indeling(['a', 'b', 'c'].map((x) => kamer(x)), { haBekend: ['a', 'b', 'c'] });
    for (const r of [maak([], {}), maak([['a', 'A']], IN)]) {
      expect(volgHa(l, nu(r), NU)).toBe(l);
      expect(vraagKamers(l, r.areas)).toEqual([]);
    }
    // Eén kamer weg is geen storing, ook niet in een klein huis.
    expect(ids(volgHa(indeling([kamer('a'), kamer('b')], { haBekend: ['a', 'b'] }), nu(maak([['b', 'B']], {})), NU))).toEqual(['b']);
  });

  it('laat een kamer zonder gebied met rust', () => {
    const l = indeling([kamer('eethoek'), kamer('zelf', { haGebied: null })], { haBekend: ['eethoek', 'hal'] });
    expect(volgHa(l, nu(maak(BASIS, IN)), NU)).toBe(l);
  });
});

describe('een nieuw gebied in Home Assistant', () => {
  it('wordt een kamer zodra er iets in zit, op de etage van Home Assistant, en heet een week nieuw', () => {
    const leeg = maak([...BASIS, ['serre', 'Serre', 'boven']], IN);
    expect(volgHa(bekend, nu(leeg), NU)).toBe(bekend);
    const vol = maak([...BASIS, ['serre', 'Serre', 'boven']], { ...IN, 'light.sfeer': 'serre' });
    const na = volgHa(bekend, nu(vol), NU);
    expect(na.kamers.at(-1)).toEqual({ id: 'serre', naam: 'Serre', etage: 'e1', zones: [], regelzone: null, haGebied: 'serre', nieuwMs: NU });
    expect(na.haBekend).toEqual(['eethoek', 'hal', 'serre']);
    expect(nieuweKamers(na, NU + DAG).map((k) => k.id)).toEqual(['serre']);
    expect(nieuweKamers(na, NU + 8 * DAG)).toEqual([]);
    // Met een vak in de tekening is hij niet nieuw meer.
    expect(nieuweKamers({ ...na, plattegrond: { e1: [{ kamer: 'serre', vakken: [[0, 0, 2, 2]] }] } }, NU)).toEqual([]);
    // De volgende keer verandert er niets.
    expect(volgHa(na, nu(vol), NU + DAG)).toBe(na);
  });

  it('wordt geen kamer door een automatisering of iets wat uit staat, en niet als er al een kamer zo heet', () => {
    const met = (gebied: Gebied, id: string) => maak([...BASIS, gebied], { ...IN, [id]: gebied[0] });
    expect(volgHa(bekend, nu(met(['serre', 'Serre'], 'automation.serre')), NU)).toBe(bekend);
    const uit = met(['serre', 'Serre'], 'light.sfeer');
    expect(volgHa(bekend, nu({ ...uit, entities: uit.entities.map((e) => (e.entity_id === 'light.sfeer' ? { ...e, disabled_by: 'user' } : e)) }), NU)).toBe(bekend);
    expect(ids(volgHa(bekend, nu(met(['hal_2', 'hal'], 'light.sfeer')), NU))).toEqual(['eethoek', 'hal']);
  });

  it('een gebied met alleen een thermometer, bewegingsmelder of raamcontact komt één keer als kamer, ook als SunArc het al kende', () => {
    const r = maak([...BASIS, ['logeer', 'Logeerkamer', 'boven'], ['gang', 'Gang']], IN);
    const melders: HouseRegisters = {
      ...r,
      entities: [
        ...r.entities,
        { entity_id: 'sensor.logeer_temperatuur', device_id: null, area_id: 'logeer', original_device_class: 'temperature' },
        { entity_id: 'binary_sensor.gang_beweging', device_id: null, area_id: 'gang', device_class: 'motion' },
        // Een batterijsensor alleen maakt geen kamer.
        { entity_id: 'sensor.zolder_batterij', device_id: null, area_id: 'eethoek', original_device_class: 'battery' },
      ],
    };
    // SunArc kende beide al, en sloeg ze over.
    const al = { ...bekend, haBekend: ['eethoek', 'gang', 'hal', 'logeer'] };
    const na = volgHa(al, nu(melders), NU);
    expect(ids(na)).toEqual(['eethoek', 'hal', 'logeer', 'gang']);
    expect(na.kamers.find((k) => k.id === 'logeer')).toMatchObject({ etage: 'e1', nieuwMs: NU });
    expect(na.haMelders).toBe(true);
    // Haal je er een weg, dan komt hij niet terug.
    const weg = { ...na, kamers: na.kamers.filter((k) => k.id !== 'gang') };
    expect(volgHa(weg, nu(melders), NU + DAG)).toBe(weg);
    // De bewaarde indeling houdt het vast.
    expect(validateLayout(na, knownForLayout(exampleSite, melders, states)).ok).toBe(true);
  });

  it('komt op de begane grond als het huis zijn etage niet kent', () => {
    const l = { ...bekend, volgorde: ['bg'] };
    expect(volgHa(l, nu(maak([...BASIS, ['serre', 'Serre', 'boven']], { ...IN, 'light.sfeer': 'serre' })), NU).kamers.at(-1)!.etage).toBe('bg');
  });

  it('kort een lange naam in, zodat de bewoner daarna nog kan bewaren', () => {
    const r = maak([...BASIS, ['lang', 'x'.repeat(60)]], { ...IN, 'light.sfeer': 'lang' });
    const na = volgHa(bekend, nu(r), NU);
    expect(na.kamers.at(-1)!.naam).toHaveLength(40);
    expect(validateLayout(na, knownForLayout(exampleSite, r, states)).ok).toBe(true);
  });
});

describe('de eerste keer bij een huis dat al ingericht is', () => {
  it('maakt geen dubbele kamer van een gebied waarvan de apparaten al een plek hebben', () => {
    // De bewoner maakte zelf een Entree, en zette de lamp van het gebied Gang erin.
    const l = indeling([kamer('eethoek'), kamer('entree', { haGebied: null })], { apparaten: { 'light.hal': { kamer: 'entree', zone: null } } });
    const r = maak([['eethoek', 'Eethoek'], ['gang', 'Gang']], { 'light.eettafel': 'eethoek', 'light.hal': 'gang' });
    const na = volgHa(l, nu(r), NU);
    expect(ids(na)).toEqual(['eethoek', 'entree']);
    expect(na.haBekend).toEqual(['eethoek', 'gang']);
    // Wil hij hem toch, dan staat hij bij Ook in Home Assistant.
    expect(ookInHa(na, nu(r))).toEqual([{ id: 'gang', naam: 'Gang', etage: 'bg' }]);
    const erbij = kamerActie(na, { actie: 'toevoegen', gebied: 'gang' }, nu(r));
    expect(erbij.ok && ids(erbij.layout)).toEqual(['eethoek', 'entree', 'gang']);
    expect(erbij.ok && ookInHa(erbij.layout, nu(r))).toEqual([]);
  });

  it('zet een gebied met alleen apparaten zonder plek er wel bij, en laat een leeg gebied voor later', () => {
    const l = indeling([kamer('eethoek')]);
    const r = maak([['eethoek', 'Eethoek'], ['hal', 'Hal'], ['serre', 'Serre']], IN);
    const na = volgHa(l, nu(r), NU);
    expect(ids(na)).toEqual(['eethoek', 'hal']);
    expect(na.haBekend).toEqual(['eethoek', 'hal']);
    const later = volgHa(na, nu({ ...r, entities: [...r.entities, { entity_id: 'light.sfeer', device_id: null, area_id: 'serre' }] }), NU);
    expect(ids(later)).toEqual(['eethoek', 'hal', 'serre']);
  });

  it('zet een kamer op de etage Buiten, of een overkapping, buiten, maar nooit een met verwarming', () => {
    const r = maak([['plaats', 'Plaats', 'buiten'], ['overkapping', 'Overkapping'], ['eethoek', 'Eethoek']], { 'light.terras': 'overkapping' });
    const l = indeling([kamer('plaats', { soort: 'hal' }), kamer('overkapping'), kamer('eethoek')], {
      apparaten: { 'light.terras': { kamer: 'overkapping', zone: null, plek: { etage: 'bg', u: 1, v: 1 } } },
      plattegrond: { bg: [{ kamer: 'overkapping', vakken: [[0, 0, 2, 2]] }, { kamer: 'eethoek', vakken: [[2, 0, 2, 2]] }] },
    });
    const na = volgHa(l, nu(r), NU);
    expect(na.kamers.map((k) => k.etage)).toEqual(['buiten', 'buiten', 'bg']);
    expect(na.kamers[0]!.soort).toBeUndefined();
    // Het vak blijft, zonder naam; de lamp houdt zijn kamer en krijgt buiten een nieuwe plek.
    expect(na.plattegrond!['bg']).toEqual([{ vakken: [[0, 0, 2, 2]] }, { kamer: 'eethoek', vakken: [[2, 0, 2, 2]] }]);
    expect(na.apparaten['light.terras']).toEqual({ kamer: 'overkapping', zone: null });
    expect(validateLayout(na, knownForLayout(exampleSite, r, states)).ok).toBe(true);
    // Daarna beslist de bewoner: terug naar binnen blijft binnen.
    const terug = kamerActie(na, { actie: 'etage', kamer: 'overkapping', etage: 'bg' }, nu(r));
    expect(terug.ok && volgHa(terug.layout, nu(r), NU).kamers[1]!.etage).toBe('bg');
    const warm = indeling([kamer('plaats', { regelzone: 'woonkamer' }), kamer('eethoek')]);
    expect(volgHa(warm, nu(r), NU).kamers[0]!.etage).toBe('bg');
  });
});

describe('wat de bewoner met een kamer kan doen', () => {
  const r = maak([...BASIS, ['sfeer', 'Sfeer']], { ...IN, 'light.sfeer': 'sfeer' });
  const l = indeling([kamer('eethoek', { regelzone: 'woonkamer' }), kamer('hal'), kamer('sfeer', { nieuwMs: NU })], {
    haBekend: ['eethoek', 'hal', 'sfeer'],
    apparaten: { 'light.sfeer': { kamer: 'sfeer', zone: null } },
    plattegrond: { bg: [{ kamer: 'sfeer', vakken: [[0, 0, 2, 2]] }] },
    accu: { plek: 'binnen', kamer: 'sfeer' },
  });
  const known = knownForLayout(exampleSite, r, states);
  const doe = (verzoek: Record<string, unknown>, basis = l) => {
    const uit = kamerActie(basis, verzoek, nu(r));
    if (!uit.ok) throw new Error(uit.reden);
    const getoetst = validateLayout(uit.layout, known);
    if (!getoetst.ok) throw new Error(getoetst.reden);
    return getoetst.layout;
  };

  it('weghalen: de apparaten staan zonder kamer, het vak blijft zonder naam, en hij komt niet vanzelf terug', () => {
    const na = doe({ actie: 'weghalen', kamer: 'sfeer' });
    expect(ids(na)).toEqual(['eethoek', 'hal']);
    expect(na.apparaten).toEqual({});
    expect(na.plattegrond!['bg']).toEqual([{ vakken: [[0, 0, 2, 2]] }]);
    expect(na.accu).toEqual({ plek: 'gevel', kamer: null });
    expect(buildHouse(exampleSite, r, states, null, na).zonderRuimte.filter((d) => d.soort === 'licht').map((d) => d.id)).toEqual(['light.sfeer']);
    expect(ids(volgHa(na, nu(r), NU))).toEqual(['eethoek', 'hal']);
    expect(ookInHa(na, nu(r))).toEqual([{ id: 'sfeer', naam: 'Sfeer', etage: 'bg' }]);
  });

  it('weghalen voordat er ooit gekeken is: ook dan komt hij niet terug', () => {
    const { haBekend: _b, ...zonder } = l;
    const na = doe({ actie: 'weghalen', kamer: 'sfeer' }, zonder);
    expect(ids(volgHa(na, nu(r), NU))).toEqual(['eethoek', 'hal']);
  });

  it('verbergen: niet in het huis, de lamp blijft te bedienen, en terughalen kan', () => {
    const na = doe({ actie: 'verbergen', kamer: 'sfeer' });
    expect(na.kamers.find((k) => k.id === 'sfeer')!.nieuwMs).toBeUndefined();
    expect(na.plattegrond!['bg']).toEqual([{ vakken: [[0, 0, 2, 2]] }]);
    const h = buildHouse(exampleSite, r, states, null, na);
    expect(h.etages.flatMap((e) => e.ruimtes).map((x) => x.id)).toEqual(['eethoek', 'hal']);
    expect(h.verborgenKamers!.map((x) => [x.id, x.apparaten.map((a) => a.id)])).toEqual([['sfeer', ['light.sfeer']]]);
    expect(h.zonderRuimte.filter((d) => d.soort === 'licht')).toEqual([]);
    expect(lampsFor(h, { soort: 'lamp', id: 'light.sfeer' })).toEqual(['light.sfeer']);
    // Alles uit doet het huis zoals je het ziet; de verborgen kamer is geen kamer om te kiezen.
    expect(lampsFor(h, { soort: 'huis', id: null })).toEqual(['light.eettafel', 'light.hal']);
    expect(lampsFor(h, { soort: 'kamer', id: 'sfeer' })).toBeNull();
    // Een oude pagina die het vak nog stuurt, zet hem niet terug in de tekening.
    const oud = validateLayout({ ...na, plattegrond: l.plattegrond }, known);
    expect(oud.ok && oud.layout.plattegrond!['bg']![0]!.kamer).toBeUndefined();
    const terug = doe({ actie: 'terughalen', kamer: 'sfeer' }, na);
    expect(terug.kamersVerborgen).toBeUndefined();
    expect(terug.apparaten).toEqual(l.apparaten);
  });

  it('een kamer die bij de verwarming hoort blijft: niet verbergen, weghalen of naar buiten', () => {
    const mee = indeling([kamer('eethoek', { regelzone: 'woonkamer' }), kamer('hal', { meedoenMet: 'eethoek' })]);
    for (const [basis, id] of [[l, 'eethoek'], [mee, 'hal'], [mee, 'eethoek']] as const) {
      for (const verzoek of [{ actie: 'verbergen' }, { actie: 'weghalen' }, { actie: 'etage', etage: 'buiten' }]) {
        expect(kamerActie(basis, { ...verzoek, kamer: id }, nu(r))).toMatchObject({ ok: false, status: 409 });
      }
      expect(kamerActie(basis, { actie: 'etage', kamer: id, etage: 'e1' }, nu(r)).ok).toBe(true);
    }
    // Ook een pagina die zelf een lijst stuurt, kan hem niet verbergen.
    const uit = validateLayout({ ...l, kamersVerborgen: ['eethoek', 'sfeer', 'bestaat-niet'] }, known);
    expect(uit.ok && uit.layout.kamersVerborgen).toEqual(['sfeer']);
  });

  it('houden: de kamer is dan van de bewoner, en de vraag komt niet terug', () => {
    const zonder = maak(BASIS, { ...IN, 'light.sfeer': '' });
    expect(vraagKamers(l, zonder.areas).map((k) => k.id)).toEqual(['sfeer']);
    const na = doe({ actie: 'houden', kamer: 'sfeer' });
    expect(vraagKamers(na, zonder.areas)).toEqual([]);
    expect(ids(volgHa(na, nu(zonder), NU))).toContain('sfeer');
  });

  it('zegt nee tegen wat niet bestaat', () => {
    const status = (verzoek: Record<string, unknown>) => {
      const uit = kamerActie(l, verzoek, nu(r));
      return uit.ok ? 200 : uit.status;
    };
    expect(status({ actie: 'wissen', kamer: 'hal' })).toBe(400);
    expect(status({ actie: 'weghalen', kamer: 'nergens' })).toBe(404);
    expect(status({ actie: 'etage', kamer: 'hal', etage: 'e9' })).toBe(400);
    expect(status({ actie: 'toevoegen', gebied: 'nergens' })).toBe(404);
    expect(status({ actie: 'toevoegen', gebied: 'hal' })).toBe(409);
  });

  it('bewaart wat de dienst weet, ook als een pagina de hele indeling stuurt', () => {
    const uit = validateLayout({ ...l, kamersVerborgen: ['hal'] }, known);
    expect(uit.ok && uit.layout).toMatchObject({ haBekend: l.haBekend, kamersVerborgen: ['hal'] });
    expect(uit.ok && uit.layout.kamers[2]!.nieuwMs).toBe(NU);
    const raar = validateLayout({ ...l, haBekend: [1, '', 'hal', 'hal'], kamers: l.kamers.map((k) => ({ ...k, nieuwMs: 'gisteren' })) }, known);
    expect(raar.ok && raar.layout.haBekend).toEqual(['hal']);
    expect(raar.ok && raar.layout.kamers.every((k) => k.nieuwMs === undefined)).toBe(true);
  });
});

describe('onder het dak', () => {
  const r = maak(BASIS, IN);
  const known = knownForLayout(exampleSite, r, states);
  const toets = (extra: Record<string, unknown>) => validateLayout({ ...bekend, ...extra }, known);

  it('bewaart een vliering of niets, met de hoogte in de nok en het luik', () => {
    for (const dak of ['vliering', 'dicht', 'geen', 'e1']) expect(toets({ dak })).toMatchObject({ ok: true, layout: { dak } });
    for (const dak of ['buiten', 'e9', 3]) expect(toets({ dak }).ok).toBe(false);
    const uit = toets({ dak: 'vliering', vliering: { hoogteM: 1.84, luik: 'hal' } });
    expect(uit.ok && uit.layout.vliering).toEqual({ hoogteM: 1.8, luik: 'hal' });
    // Wat niet kan, valt weg; de rest blijft.
    const raar = toets({ vliering: { hoogteM: 9, luik: 'nergens' } });
    expect(raar.ok && raar.layout.vliering).toBeUndefined();
    expect(toets({ kamers: [kamer('eethoek'), kamer('hal', { etage: 'buiten' })], vliering: { hoogteM: 2, luik: 'hal' } })).toMatchObject({ ok: true, layout: { vliering: { hoogteM: 2 } } });
  });

  it('een apparaat op de vliering houdt zijn kamer, zonder plek in de tekening', () => {
    const uit = toets({ apparaten: { 'light.hal': { kamer: 'hal', zone: null, vliering: true, plek: { etage: 'bg', u: 1, v: 1 } } } });
    expect(uit.ok && uit.layout.apparaten['light.hal']).toEqual({ kamer: 'hal', zone: null, vliering: true });
    expect(uit.ok && buildHouse(exampleSite, r, states, null, uit.layout).etages[0]!.ruimtes.find((x) => x.id === 'hal')!.apparaten.map((a) => a.id)).toEqual(['light.hal']);
  });
});

describe('een overkapping', () => {
  const r = maak(BASIS, IN);
  const known = knownForLayout(exampleSite, r, states);
  const met = (buiten: unknown, naam = 'Plaats') => validateLayout({ ...bekend, kamers: [kamer('plaats', { naam, etage: 'buiten', haGebied: null, buiten: buiten as never })] }, known);
  const kapNa = (kap: unknown, soort = 'overkapping') => {
    const uit = met({ soort, auto: false, tuinhuis: false, kap });
    return uit.ok ? uit.layout.kamers[0]!.buiten?.kap : uit.reden;
  };

  it('is een eigen soort buiten, uit de naam; een terras blijft een terras', () => {
    for (const naam of ['Overkapping', 'Veranda achter', 'Pergola']) expect(outsideFromNames({ naam, zones: [] }, []).soort).toBe('overkapping');
    expect(outsideFromNames({ naam: 'Terras', zones: [] }, []).soort).toBe('terras');
    expect(kapVan({ naam: 'Overkapping', buiten: null })).toEqual({ vorm: 'overkapping', dak: 'schuin', hoogteM: 2.6 });
    expect(kapVan({ naam: 'Veranda', buiten: null })).toMatchObject({ vorm: 'veranda', dak: 'schuin' });
    expect(kapVan({ naam: 'De pergola', buiten: null })).toMatchObject({ vorm: 'pergola', dak: 'plat' });
  });

  it('bewaart hoe hij eruitziet, en gaat voor de naam', () => {
    const kap = { vorm: 'veranda', dak: 'plat', hoogteM: 2.84, los: true };
    expect(kapNa(kap)).toEqual({ ...kap, hoogteM: 2.8 });
    expect(kapNa({ ...kap, los: false })).toEqual({ vorm: 'veranda', dak: 'plat', hoogteM: 2.8 });
    const buiten = { soort: 'overkapping' as const, auto: false, tuinhuis: false, kap: { vorm: 'pergola' as const, dak: 'schuin' as const, hoogteM: 3 } };
    expect(kapVan({ naam: 'Veranda', buiten })).toEqual(buiten.kap);
    // Wat niet klopt valt weg, en alleen een overkapping heeft er een.
    for (const raar of [null, 'x', { ...kap, vorm: 'tent' }, { ...kap, dak: 'rond' }, { ...kap, hoogteM: 1.5 }, { ...kap, hoogteM: 'hoog' }]) expect(kapNa(raar)).toBeUndefined();
    expect(kapNa(kap, 'terras')).toBeUndefined();
  });
});

describe('de bel', () => {
  const bron = (kamers: NonNullable<Parameters<typeof wat>[0]['kamers']> | null) =>
    wat(meldingenBron({ nu: NU, config: exampleSite, huis: buildHouse(exampleSite, huis, huisStates, snapshot), states: huisStates, addOn: false, panelenVoorstel: false, winterdagen: null, profiel: null, hoofd: null, kamers })!).filter((m) => m.id.startsWith('kamers:'));
  const serre = { id: 'serre', naam: 'Serre', etage: 'e1' };
  const terras = { id: 'terras', naam: 'Terras', etage: 'buiten' };

  it('zegt nieuw en weg in één bericht, dat naar de kamers in Je huis gaat', () => {
    const [m, ...rest] = bron({ nieuw: [serre], weg: [terras] });
    expect(rest).toEqual([]);
    expect(m).toMatchObject({ id: 'kamers:serre,terras-weg', soort: 'nieuw', titel: 'Je kamers zijn veranderd in Home Assistant', actie: { href: 'jehuis.html#buiten' } });
    expect(m!.tekst).toBe('Nieuw: Serre. Geef hem een plek in Je huis, of verberg hem. Kies of je Terras weghaalt of houdt.');
    expect(m!.en.tekst).toBe('New: Serre. Give it a place in Your house, or hide it. Choose whether to remove or keep Terras.');
  });

  it('heeft voor alleen nieuw of alleen weg een eigen titel, en zwijgt als er niets is', () => {
    expect(bron({ nieuw: [serre, { ...serre, id: 'hok', naam: 'Hok' }], weg: [] })[0]!.titel).toBe('Nieuwe kamers uit Home Assistant: Serre en Hok');
    expect(bron({ nieuw: [], weg: [terras] })[0]).toMatchObject({ titel: 'Terras staat niet meer in Home Assistant', tekst: 'Kies of je Terras weghaalt of houdt.' });
    expect(bron({ nieuw: [], weg: [] })).toEqual([]);
    expect(bron(null)).toEqual([]);
  });

  it('meldt rook ook in een verborgen kamer, en een apparaat daar niet als weg', () => {
    const basis = buildHouse(exampleSite, huis, huisStates, snapshot);
    const hok = { ...basis.etages[0]!.ruimtes[0]!, id: 'hok', naam: 'Hok' };
    const melder = { ...hok.apparaten[0]!, id: 'binary_sensor.rook', naam: 'Rookmelder', soort: 'rookmelder' as const, rookmelder: { gevaar: 'rook' as const, sindsMs: NU, batterijProbleem: false, vervangenVoor: null } };
    const metVerborgen = { ...basis, verborgenKamers: [{ ...hok, apparaten: [melder] }] } as unknown as typeof basis;
    const b = meldingenBron({ nu: NU, config: exampleSite, huis: metVerborgen, states: huisStates, addOn: false, panelenVoorstel: false, winterdagen: null, profiel: null, hoofd: null })!;
    expect(b.rookmelders).toContainEqual(expect.objectContaining({ id: 'binary_sensor.rook', gevaar: 'rook', kamer: 'Hok', kamerId: null }));
    expect(b.verborgen).toContain('binary_sensor.rook');
  });
});

describe('tekenen zonder apparaten', () => {
  const r = maak([...BASIS, ['keuken', 'Keuken'], ['nora', 'Slaapkamer Nora', 'boven'], ['salon', 'Salon', 'buiten'], ['voortuin', 'Voortuin', 'buiten']], IN);
  const vak = (naam: string) => ({ naam, vakken: [[0, 0, 3, 3]] as [number, number, number, number][] });

  it('biedt elk gebied aan, ook zonder apparaten, op zijn eigen etage', () => {
    expect(ookInHa(bekend, nu(r))).toEqual([
      { id: 'keuken', naam: 'Keuken', etage: 'bg', leeg: true },
      { id: 'nora', naam: 'Slaapkamer Nora', etage: 'e1', leeg: true },
      // Een salon bij Buiten kan ook in het huis liggen; een voortuin niet.
      { id: 'salon', naam: 'Salon', etage: 'buiten', overal: true, leeg: true },
      { id: 'voortuin', naam: 'Voortuin', etage: 'buiten', leeg: true },
    ]);
  });

  it('maakt een leeg gebied een kamer op de etage van het vak, en laat hem daarna staan', () => {
    const uit = kamerActie(bekend, { actie: 'toevoegen', gebied: 'salon', etage: 'bg' }, nu(r));
    if (!uit.ok) throw new Error(uit.reden);
    expect(uit.layout.kamers.at(-1)).toMatchObject({ naam: 'Salon', etage: 'bg', haGebied: 'salon' });
    const getekend = { ...uit.layout, plattegrond: { bg: [{ kamer: uit.layout.kamers.at(-1)!.id, vakken: [[0, 0, 3, 3]] }] } } as Layout;
    expect(volgHa(getekend, nu(r), NU).kamers.at(-1)).toMatchObject({ naam: 'Salon', etage: 'bg' });
    expect(kamerActie(bekend, { actie: 'toevoegen', gebied: 'salon', etage: 'e9' }, nu(r))).toMatchObject({ ok: false, status: 400 });
  });

  it('zet meer lege gebieden in één keer klaar, of geen als er een niet kan', () => {
    const uit = kamerActie(bekend, { actie: 'toevoegen', gebieden: ['keuken', 'nora'] }, nu(r));
    if (!uit.ok) throw new Error(uit.reden);
    expect(uit.layout.kamers.slice(-2)).toMatchObject([{ haGebied: 'keuken', etage: 'bg' }, { haGebied: 'nora', etage: 'e1' }]);
    expect(kamerActie(bekend, { actie: 'toevoegen', gebieden: ['keuken', 'nergens'] }, nu(r))).toMatchObject({ ok: false, status: 404 });
    expect(kamerActie(bekend, { actie: 'toevoegen', gebieden: [] }, nu(r))).toMatchObject({ ok: false, status: 400 });
  });

  it('koppelt een zelf getypte naam aan het gebied, zonder op hoofdletters en spaties te letten', () => {
    const l = indeling([kamer('eethoek'), kamer('hal')], { haBekend: ['eethoek', 'hal'], plattegrond: { bg: [vak(' keuken ')] } });
    const na = volgHa(l, nu(r), NU);
    const k = na.kamers.find((x) => x.haGebied === 'keuken')!;
    expect(k).toMatchObject({ etage: 'bg' });
    expect(na.plattegrond!['bg']).toEqual([{ kamer: k.id, vakken: [[0, 0, 3, 3]] }]);
    // Komt er later een lamp in dat gebied, dan komt er geen tweede kamer.
    const later = maak([...BASIS, ['keuken', 'Keuken']], { ...IN, 'light.sfeer': 'keuken' });
    expect(volgHa(na, nu(later), NU).kamers.filter((x) => x.naam === 'Keuken')).toHaveLength(1);
  });

  it('verhuist een kamer die nog nergens getekend is naar het vak dat zo heet, maar niet een die al een plek heeft', () => {
    const l = (buiten: unknown[] = []) => indeling([kamer('eethoek'), kamer('salon', { etage: 'buiten' })], { haBekend: ['eethoek', 'salon'], plattegrond: { bg: [vak('Salon')], buiten } as unknown as NonNullable<Layout['plattegrond']> });
    const na = koppelNamen(l(), nu(r));
    expect(na.kamers.find((k) => k.id === 'salon')!.etage).toBe('bg');
    expect(na.plattegrond!['bg']).toEqual([{ kamer: 'salon', vakken: [[0, 0, 3, 3]] }]);
    const al = l([{ kamer: 'salon', vakken: [[0, 20, 3, 3]] }]);
    expect(koppelNamen(al, nu(r))).toBe(al);
    // Een verborgen kamer blijft verborgen.
    const weg = { ...l(), kamersVerborgen: ['salon'] };
    expect(koppelNamen(weg, nu(r))).toBe(weg);
  });
});
