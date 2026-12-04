/*
 * Je huis: niets gaat meer verloren (stap 1). Elke bron van de vorm wordt
 * apart bewaard met zijn tekening, en vóór een grote wijziging komt er een
 * versie. Met verzonnen huizen.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import type { Daken, Gebouw, Xy } from '../src/web/daken.js';
import { dakenMetBron, gebouwErbij, gebouwSoort, gebouwWeg, naVoorkant, straatKies, vormTerug } from '../src/web/huistekening.js';
import { haaltWeg, JEHUIS_FILE, JeHuisStore, leesJeHuis, metTekening, VERSIES_BEWAREN } from '../src/web/jehuis-bewaard.js';
import { validateLayout, type Layout } from '../src/web/layout.js';

const blok = (x0: number, y0: number, x1: number, y1: number): Xy[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const huis: Gebouw = { id: 'hoofd', soort: 'hoofdhuis', bron: 'kaart', kaart: 'bag3d', omtrek: blok(-4, -3.5, 4, 3.5), dakvorm: 'zadel', nokDeg: 0 };
const laag = (n: number, omtrek: Xy[]): Gebouw => ({ id: `laag-${n}`, soort: 'uitbouw', bron: 'kaart', kaart: 'bag3d', omtrek, dakvorm: 'plat', nokDeg: 0 });

const mappen: string[] = [];
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});
const map = async () => {
  const m = await mkdtemp(join(tmpdir(), 'hems-jehuis-'));
  mappen.push(m);
  return m;
};

describe('gebouwen houden hun naam (stap 1)', () => {
  it('na een garage op maat krijgt een ander laag deel nooit dezelfde naam, ook niet na draaien', () => {
    // De garage (laag-1) is door de bewoner op maat getrokken; laag-2 komt nog van de kaart.
    const opMaat: Gebouw = { ...laag(1, blok(-7, -3.5, -4, 3.5)), bron: 'bewoner', kaartOmtrek: blok(-7, -3.5, -4, 3.5) };
    const d: Daken = { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [huis, opMaat, laag(2, blok(-7, 3.5, 3.5, 6.5))], straten: [{ richtingDeg: 90, afstand: 12, adres: true }], straatBevestigd: true };
    const ids = straatKies(d, 'rechts')!.gebouwen!.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('laag-1');
    expect(ids).toContain('laag-2');
  });

  it('een gebouw dat je zelf aanwijst, blijft van jou: zonder kaart staat het er nog', () => {
    const d: Daken = { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen: [huis], omgeving: [blok(-2, 7, 1, 10)] };
    const uit = gebouwErbij(d, 0, 'tuinhuis')!;
    const tuinhuis = uit.daken.gebouwen!.find((g) => g.id === uit.id)!;
    expect(tuinhuis).toMatchObject({ bron: 'bewoner', kaart: 'bag3d', kaartOmtrek: blok(-2, 7, 1, 10) });
    expect(dakenMetBron(uit.daken, 'zelf', null)!.gebouwen!.map((g) => g.id)).toEqual(['tuinhuis']);
    // Weghalen zet hem weer in het grijs om aan te wijzen.
    expect((gebouwWeg(uit.daken, uit.id) as Daken).omgeving).toEqual([blok(-2, 7, 1, 10)]);
  });
});

describe('de vorm van een bewaarde bron terug', () => {
  it('neemt de gebouwen terug, en houdt de vlakken en de voorkant van nu', () => {
    const oud: Daken = { vlakken: [], voorgevelDeg: 90, omvormerW: null, gebouwen: [huis, laag(1, blok(4, -3.5, 7, 3.5))], omgeving: [blok(10, 10, 12, 12)] };
    const vlak = { id: 'v1', azimuthDeg: 180, tiltDeg: 35, m2: 20, panelen: 10, gebouw: 'laag-9' } as unknown as Daken['vlakken'][number];
    const nu: Daken = { vlakken: [vlak], voorgevelDeg: 95, omvormerW: 3600, gebouwen: [{ ...huis, bron: 'bewoner', id: 'huis' }, { ...laag(9, blok(0, 0, 1, 1)) }], omgeving: [] };
    const uit = vormTerug(nu, oud);
    expect(uit.gebouwen).toEqual(oud.gebouwen);
    expect(uit.omgeving).toEqual(oud.omgeving);
    expect(uit).toMatchObject({ voorgevelDeg: 95, omvormerW: 3600 });
    // Het vlak lag op een gebouw dat er in de bewaarde vorm niet is: het raakt los, maar blijft.
    expect(uit.vlakken).toHaveLength(1);
    expect(uit.vlakken[0]).not.toHaveProperty('gebouw');
  });

  it('legt een vlak dat bij het wisselen los raakte, weer op zijn gebouw', () => {
    const vlak = { letter: 'A', azimuthDeg: 180, tiltDeg: 35, aantal: 10, gebouw: 'hoofd', kant: 0 } as unknown as Daken['vlakken'][number];
    const oud: Daken = { vlakken: [vlak], voorgevelDeg: 180, omvormerW: null, gebouwen: [huis] };
    // Zonder kaart: het huis van de kaart valt weg, het vlak raakt los.
    const zonder = dakenMetBron(oud, 'zelf', null)!;
    expect(zonder.vlakken[0]).not.toHaveProperty('gebouw');
    // Terug is precies zoals het was.
    expect(vormTerug(zonder, oud)).toEqual(oud);
  });
});

describe('het bestand jehuis.json', () => {
  const stand = (n: number) => ({ daken: { vlakken: [], voorgevelDeg: n, omvormerW: null } as Daken, indeling: null });

  it('bewaart per bron en hooguit vijf versies, de nieuwste eerst, zonder dubbele', async () => {
    const m = await map();
    let t = 1000;
    const s = new JeHuisStore(m, () => t++);
    await s.bewaarBron('bag3d', stand(1));
    for (let i = 0; i < 7; i++) await s.versie('bron', stand(i));
    await s.versie('bron', stand(6));
    expect(s.current.versies).toHaveLength(VERSIES_BEWAREN);
    expect(s.current.versies.map((v) => v.stand.daken!.voorgevelDeg)).toEqual([6, 5, 4, 3, 2]);
    // Na een herstart staat alles er nog.
    const opnieuw = new JeHuisStore(m);
    const gelezen = await opnieuw.load();
    expect(gelezen.perBron.bag3d?.stand.daken?.voorgevelDeg).toBe(1);
    expect(gelezen.versies).toHaveLength(VERSIES_BEWAREN);
  });

  it('overschrijft nooit een bestand dat niet te lezen is', async () => {
    const m = await map();
    await writeFile(join(m, JEHUIS_FILE), '{ half', 'utf-8');
    const s = new JeHuisStore(m);
    expect((await s.load()).versies).toEqual([]);
    expect(await readFile(join(m, `${JEHUIS_FILE}.kapot`), 'utf-8')).toBe('{ half');
    await s.versie('etage', stand(1));
    expect(leesJeHuis(JSON.parse(await readFile(join(m, JEHUIS_FILE), 'utf-8')))?.versies).toHaveLength(1);
  });
});

describe('een bewaarde tekening terug in de indeling van nu', () => {
  const kamer = (id: string, etage = 'bg') => ({ id, naam: id, etage, zones: [], regelzone: null, haGebied: null });
  const nu: Layout = {
    versie: 1,
    etages: {},
    kamers: [kamer('woonkamer'), kamer('keuken'), { ...kamer('tuin', 'buiten'), zones: [{ id: 'terras', naam: 'Terras' }] }],
    apparaten: { lamp: { kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 9, v: 9 } }, nieuw: { kamer: 'keuken', zone: null } },
    plattegrond: { bg: [{ vakken: [[0, 0, 1, 1]] }] },
    plattegrondBron: 'zelf',
  } as unknown as Layout;
  const oud: Layout = {
    versie: 1,
    etages: {},
    kamers: [{ ...kamer('woonkamer'), zoneLijn: { as: 'u', op: 2 } }, kamer('weg')],
    apparaten: { lamp: { kamer: 'weg', zone: null, plek: { etage: 'bg', u: 1, v: 2 } } },
    plattegrond: { bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 4, 4]] }, { kamer: 'weg', vakken: [[4, 0, 2, 4]] }], e9: [{ vakken: [[0, 0, 1, 1]] }], buiten: [{ kamer: 'tuin', vakken: [[-2, -2, 9, 9]] }, { kamer: '@huis', vakken: [[0, 0, 6, 4]] }, { kamer: 'tuin~terras', vakken: [[0, 4, 3, 2]] }, { kamer: 'weg~x', vakken: [[5, 5, 1, 1]] }] },
    plattegrondBron: 'bag3d',
    openingen: { bg: [{ id: 'o1', soort: 'raam', as: 'v', op: 0, van: 1, tot: 2 }], e9: [] },
    erf: 'kadaster',
  } as unknown as Layout;

  it('zet ruimtes, deuren, zonelijnen, plekken en het erf terug; kamers en apparaten blijven van nu', () => {
    const uit = metTekening(nu, oud, (e) => e === 'bg');
    expect(uit.kamers.map((k) => k.id)).toEqual(['woonkamer', 'keuken', 'tuin']);
    expect(uit.kamers[0]).toMatchObject({ zoneLijn: { as: 'u', op: 2 } });
    // De kamer Weg is er niet meer: zijn ruimte blijft, zonder naam. Een etage die weg is, valt weg.
    // Buiten blijven het huis op het erf en het terras als deel van de tuin; een deel van een ruimte die weg is, verliest zijn naam.
    expect(uit.plattegrond).toEqual({ bg: [{ kamer: 'woonkamer', vakken: [[0, 0, 4, 4]] }, { vakken: [[4, 0, 2, 4]] }], buiten: [{ kamer: 'tuin', vakken: [[-2, -2, 9, 9]] }, { kamer: '@huis', vakken: [[0, 0, 6, 4]] }, { kamer: 'tuin~terras', vakken: [[0, 4, 3, 2]] }, { vakken: [[5, 5, 1, 1]] }] });
    expect(uit.openingen).toEqual({ bg: oud.openingen!['bg'] });
    expect(uit).toMatchObject({ plattegrondBron: 'bag3d', erf: 'kadaster' });
    // De lamp blijft in de woonkamer van nu, op zijn plek van toen.
    expect(uit.apparaten['lamp']).toEqual({ kamer: 'woonkamer', zone: null, plek: { etage: 'bg', u: 1, v: 2 } });
    expect(uit.apparaten['nieuw']).toEqual({ kamer: 'keuken', zone: null });
  });
});

describe('ziet wanneer iets veel van de tekening weghaalt', () => {
  const met = (plattegrond: Record<string, { vakken: number[][] }[]>, extra: Record<string, unknown> = {}) => ({ versie: 1, kamers: [], apparaten: {}, etages: {}, plattegrond, ...extra }) as unknown as Layout;
  const r = (n: number) => Array.from({ length: n }, (_, i) => ({ vakken: [[i, 0, 1, 1]] }));

  it('een hele etage, twee ruimtes of drie deuren en ramen', () => {
    const oud = met({ bg: r(3), e1: r(2) }, { openingen: { bg: [1, 2, 3].map((i) => ({ id: `o${i}` })) } });
    expect(haaltWeg(oud, met({ bg: r(3), e1: r(2) }, { openingen: oud.openingen }))).toBeNull();
    expect(haaltWeg(oud, met({ bg: r(3), e1: r(2) }, { openingen: oud.openingen, volgorde: ['bg'] }))).toBe('etage');
    expect(haaltWeg(oud, met({ bg: r(3) }, { openingen: oud.openingen }))).toBe('etage');
    expect(haaltWeg(oud, met({ bg: r(2), e1: r(2) }, { openingen: oud.openingen }))).toBeNull();
    expect(haaltWeg(oud, met({ bg: r(1), e1: r(2) }, { openingen: oud.openingen }))).toBe('tekening');
    expect(haaltWeg(oud, met({ bg: r(3), e1: r(2) }, { openingen: {} }))).toBe('tekening');
    expect(haaltWeg(null, met({}))).toBeNull();
  });
});

describe('muren tegen de buren (stap 2)', () => {
  const basis = { versie: 1, etages: {}, kamers: [{ id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', zones: [], regelzone: null, haGebied: null }], apparaten: {} };
  const known = { deviceIds: new Set<string>(), zoneIds: new Set<string>() };

  it('kent ook de voorkant, en bewaart een deel alleen bij een kant die tegen de buren staat', () => {
    const uit = validateLayout({ ...basis, buren: ['voor', 'links'], burenDeel: { links: [1.04, 5.96], rechts: [0, 2] } }, known);
    expect(uit.ok).toBe(true);
    if (!uit.ok) return;
    expect(uit.layout.buren).toEqual(['links', 'voor']);
    expect(uit.layout.burenDeel).toEqual({ links: [1, 6] });
  });

  it('weigert een deel dat niet klopt', () => {
    for (const burenDeel of [{ links: [5, 2] }, { links: [1] }, { boven: [0, 1] }, { links: [-1, 2] }, [1, 2]]) {
      expect(validateLayout({ ...basis, buren: ['links'], burenDeel }, known).ok, JSON.stringify(burenDeel)).toBe(false);
    }
  });
});

describe('een uitbouw die de garage is (stap 2)', () => {
  it('krijgt een andere soort zonder iets weg te halen, en blijft dat na een andere voorkant', () => {
    const d: Daken = { vlakken: [], voorgevelDeg: null, omvormerW: null, gebouwen: [huis, laag(1, blok(4, -3.5, 7, 3.5)), laag(2, blok(-4, 3.5, 7, 6.5))], straten: [{ richtingDeg: 90, afstand: 12, adres: true }] };
    const uit = gebouwSoort(d, 'laag-1', 'garage')!;
    const g = uit.gebouwen!.find((x) => x.id === 'laag-1')!;
    expect(g).toMatchObject({ soort: 'garage', bron: 'bewoner', omtrek: blok(4, -3.5, 7, 3.5), kaartOmtrek: blok(4, -3.5, 7, 3.5) });
    expect(uit.gebouwen!.map((x) => x.id)).toEqual(['hoofd', 'laag-1', 'laag-2']);
    // Een andere voorkant maakt er geen uitbouw meer van, en de namen blijven uniek.
    const na = naVoorkant({ ...uit, voorgevelDeg: 90 });
    expect(na.gebouwen!.find((x) => x.id === 'laag-1')).toMatchObject({ soort: 'garage' });
    expect(new Set(na.gebouwen!.map((x) => x.id)).size).toBe(na.gebouwen!.length);
    expect(gebouwSoort(d, 'hoofd', 'garage')).toBeNull();
    expect(gebouwSoort(d, 'niets', 'garage')).toBeNull();
  });
});
