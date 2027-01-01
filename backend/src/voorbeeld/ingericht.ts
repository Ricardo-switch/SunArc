/*
 * Het voorbeeldhuis is af (besluit 424): het huis is getekend, de panelen
 * liggen erop, er wonen twee mensen, en er staat iets te doen. Zo ziet een
 * bezoeker elk scherm zoals het in een ingericht huis is, en niet een lege plek.
 *
 * Alles gaat via de eigen vragen van de dienst, met dezelfde controles als bij
 * een bewoner; wat niet lukt, blijft leeg en staat in het logboek.
 */

import { naamIn, ETAGES, RUIMTES } from './huis.js';

type Vraag = (pad: string, body?: unknown) => Promise<Record<string, unknown> | null>;

/**
 * Het hoofdhuis: 9 bij 8 meter, de nok van voor naar achter. De voorkant kijkt
 * net naast het noorden: van waar je op Thuis naar het huis kijkt, komt de zon
 * dan links op, en gaat hij rechts onder.
 */
const [BREED, DIEP] = [9, 8];
export const VOORKANT = 335;
const HOEK = (VOORKANT * Math.PI) / 180;
/** Van meters in de tekening (vanaf de linker voorhoek, gezien van de straat) naar meters op de kaart. */
const opKaart = (u: number, v: number): [number, number] => {
  // Naar links van de voordeur, en naar voren.
  const [links, voor] = [BREED / 2 - u, DIEP / 2 - v];
  const meter = (n: number) => Math.round(n * 100) / 100;
  return [meter(links * Math.cos(HOEK) + voor * Math.sin(HOEK)), meter(-links * Math.sin(HOEK) + voor * Math.cos(HOEK))];
};
const blok = (u: number, v: number, b: number, d: number) => [opKaart(u, v), opKaart(u + b, v), opKaart(u + b, v + d), opKaart(u, v + d)];

const TUINHUIS = { u: -3.6, v: 10.4, b: 3.2, d: 2.6 } as const;

export const DAKEN = {
  voorgevelDeg: VOORKANT,
  straatBevestigd: true,
  omvormerW: 5000,
  vlakken: [
    { letter: 'A', plek: 'hoofddak', opstelling: 'schuin', azimuthDeg: 65, tiltDeg: 38, aantal: 6, wpPerPaneel: 400, meter: null, bron: 'bewoner', gebouw: 'huis', kant: 65 },
    { letter: 'B', plek: 'hoofddak', opstelling: 'schuin', azimuthDeg: 245, tiltDeg: 38, aantal: 6, wpPerPaneel: 400, meter: null, bron: 'bewoner', gebouw: 'huis', kant: 245 },
  ],
  gebouwen: [
    { id: 'huis', soort: 'hoofdhuis', bron: 'bewoner', omtrek: blok(0, 0, BREED, DIEP), dakvorm: 'zadel', dakBron: 'bewoner', nokDeg: 155, hoogteGoot: 5.4, hoogteNok: 8.9, lagen: 2 },
    { id: 'tuinhuis', soort: 'tuinhuis', bron: 'bewoner', omtrek: blok(TUINHUIS.u, TUINHUIS.v, TUINHUIS.b, TUINHUIS.d), dakvorm: 'zadel', dakBron: 'bewoner', nokDeg: 65, naam: naamIn('Tuinhuis') },
  ],
} as const;

const kamer = (id: string, vakken: readonly (readonly [number, number, number, number])[]) => ({ kamer: id, vakken });
const eigen = (naam: string, vakken: readonly (readonly [number, number, number, number])[], extra: Record<string, unknown> = {}) => ({ naam: naamIn(naam), soort: naam.toLowerCase(), vakken, ...extra });

/** Het huis zoals het getekend is: elke etage met zijn kamers, deuren en ramen, en de tuin eromheen. */
export function indeling(): Record<string, unknown> {
  const etage: Readonly<Record<string, string>> = { zolder: 'e2' };
  return {
    versie: 1,
    manier: 'zelf',
    dak: 'e2',
    etages: { bg: ETAGES[0]!.name, e1: ETAGES[1]!.name, e2: ETAGES[2]!.name },
    woning: 'vrijstaand',
    kamers: RUIMTES.map((r) => ({
      id: r.area_id,
      naam: r.name,
      etage: r.floor_id == null ? 'buiten' : (etage[r.floor_id] ?? r.floor_id),
      ...(r.floor_id == null ? { buiten: { soort: r.area_id === 'oprit' ? 'oprit' : 'tuin', auto: r.area_id === 'oprit', tuinhuis: false } } : {}),
      zones: [],
      regelzone: ['woonkamer', 'badkamer', 'zolder'].includes(r.area_id) ? r.area_id : null,
      haGebied: r.area_id,
    })),
    apparaten: {},
    plattegrond: {
      bg: [
        kamer('woonkamer', [[0, 0, 5.2, 8]]),
        kamer('hal', [[5.2, 0, 2.2, 3.4]]),
        eigen('Toilet', [[7.4, 0, 1.6, 1.3]]),
        eigen('Trap', [[7.4, 1.3, 1.6, 2.1]], { omhoog: 'n' }),
        kamer('keuken', [[5.2, 3.4, 3.8, 4.6]]),
      ],
      e1: [
        kamer('slaapkamer', [[0, 0, 5.2, 4.2]]),
        kamer('kinderkamer', [[0, 4.2, 5.2, 3.8]]),
        eigen('Overloop', [[5.2, 0, 2.2, 4.4], [7.4, 3.4, 1.6, 1]]),
        eigen('Berging', [[7.4, 0, 1.6, 1.3]]),
        eigen('Trap', [[7.4, 1.3, 1.6, 2.1]], { omhoog: 'n' }),
        kamer('badkamer', [[5.2, 4.4, 3.8, 3.6]]),
      ],
      e2: [kamer('zolder', [[0, 0, BREED, DIEP]])],
      buiten: [
        { kamer: '@huis', vakken: [[0, 0, BREED, DIEP]] },
        { kamer: '@gebouw:tuinhuis', vakken: [[TUINHUIS.u, TUINHUIS.v, TUINHUIS.b, TUINHUIS.d]] },
        kamer('oprit', [[-4, -4, 3.7, 12]]),
        kamer('tuin', [[-4, 8.2, 14, 5.2]]),
      ],
    },
    openingen: {
      bg: [
        { id: 'o1', soort: 'voordeur', as: 'v', op: 0, van: 5.8, tot: 6.8 },
        { id: 'o2', soort: 'raam', as: 'v', op: 0, van: 1, tot: 4.2 },
        { id: 'o3', soort: 'schuifpui', as: 'v', op: DIEP, van: 1.2, tot: 4.2 },
        { id: 'o4', soort: 'achterdeur', as: 'v', op: DIEP, van: 7.4, tot: 8.4 },
        { id: 'o5', soort: 'deur', as: 'u', op: 5.2, van: 1.6, tot: 2.5 },
        { id: 'o6', soort: 'deur', as: 'v', op: 3.4, van: 5.8, tot: 6.7 },
        { id: 'o7', soort: 'deur', as: 'u', op: 7.4, van: 0.3, tot: 1.1 },
        { id: 'o8', soort: 'raam', as: 'u', op: BREED, van: 4.6, tot: 6.4 },
      ],
      e1: [
        { id: 'o9', soort: 'raam', as: 'v', op: 0, van: 1.4, tot: 3.8 },
        { id: 'o10', soort: 'raam', as: 'v', op: DIEP, van: 1.4, tot: 3.8 },
        { id: 'o11', soort: 'raam', as: 'u', op: BREED, van: 5.6, tot: 6.6 },
        { id: 'o12', soort: 'deur', as: 'u', op: 5.2, van: 2.4, tot: 3.3 },
        { id: 'o13', soort: 'deur', as: 'v', op: 4.4, van: 5.6, tot: 6.5 },
      ],
      e2: [{ id: 'o14', soort: 'raam', as: 'v', op: 0, van: 3.7, tot: 5.3 }],
    },
    opKaart: true,
    opgeruimd: 2,
  };
}

/** Wie er wonen: het bestand staat er al als de dienst begint. */
export function bewoners(nuMs: number): Record<string, unknown> {
  const wie = (id: string, naam: string, comfort: 'volgt' | 'eigen') => ({ id, haUser: `voorbeeld-${id}`, haNaam: naam, naam, aanwezigheid: id, comfort, sindsMs: nuMs - 90 * 86_400_000 });
  return { versie: 1, volgorde: ['sam', 'noa'], bewoners: { sam: wie('sam', 'Sam', 'volgt'), noa: wie('noa', 'Noa', 'eigen') }, schermen: {} };
}

/** Noa heeft het graag een graadje behaaglijker in de woonkamer; verder gelden de temperaturen van het huis. */
export function comfort(): Record<string, unknown> {
  return { versie: 1, kamers: {}, profielen: { noa: { woonkamer: { modi: { dag: { heat: 21, cool: 23.5 } } } } } };
}

/** SunArc regelt al bijna drie weken de woonkamer en de zolder (besluit 451); de badkamer kan de bezoeker zelf aanzetten. */
export function regelt(nuMs: number): Record<string, unknown> {
  const DAG = 86_400_000;
  const sindsMs = nuMs - 19 * DAG;
  const proef = (id: string, zone: string) => [zone, { id, opMs: sindsMs - DAG, goed: true, mislukt: [] }];
  return {
    versie: 1,
    kamers: {
      woonkamer: { sindsMs, voor: { 'climate.beneden': { stand: 'heat', doelC: 20.5 }, 'climate.air_conditioning_woonkamer': { stand: 'off', doelC: 23 } } },
      zolder: { sindsMs, voor: { 'climate.air_conditioning_zolder': { stand: 'off', doelC: 23 } } },
    },
    proeven: Object.fromEntries([proef('a1a1a1a1a1a1', 'woonkamer'), proef('b2b2b2b2b2b2', 'badkamer'), proef('c3c3c3c3c3c3', 'zolder')]),
  };
}

/** Wat Sam bovenaan heeft staan: een lamp, een scène en een screen. */
export function voorkeuren(): Record<string, unknown> {
  const favorieten = [{ soort: 'lamp', id: 'light.woonkamer_sfeer' }, { soort: 'scene', id: 'scene.woonkamer_avond' }, { soort: 'scherm', id: 'cover.screen_woonkamer' }, { soort: 'lamp', id: 'light.tuin' }];
  // Ook voor de bezoeker zelf, die zonder inlog kijkt.
  return { versie: 1, accounts: { 'voorbeeld-sam': { favorieten }, '': { favorieten } } };
}

/** Twee vaste taken en een herinnering. */
async function taken(vraag: Vraag, begin: number): Promise<void> {
  await vraag('/api/te-doen', { actie: 'plan', tekst: naamIn('Screens dicht'), stappen: [{ pad: 'api/scherm', body: { id: 'cover.screen_woonkamer', actie: 'dicht' } }], moment: { soort: 'zon', zon: 'onder', minuten: 15 }, herhaal: { soort: 'dag' } });
  await vraag('/api/te-doen', { actie: 'plan', tekst: naamIn('Lamp op de oprit aan'), stappen: [{ pad: 'api/licht', body: { doel: 'lamp', id: 'light.oprit', aan: true } }], moment: { soort: 'zon', zon: 'onder', minuten: -10 }, herhaal: { soort: 'dag' } });
  // Morgenochtend: bij Te doen zie je hem staan, en hij komt niet over het scherm terwijl je met de tijd schuift.
  await vraag('/api/te-doen', { actie: 'herinner', tekst: naamIn('Planten water geven'), ms: begin + 34 * 3_600_000 });
}

/** Zet alles in het huis. */
export async function maakAf(vraag: Vraag, begin: number): Promise<void> {
  const uit: [string, Record<string, unknown> | null][] = [];
  const laatste = async (naam: string, pad: string, body: unknown) => uit.push([naam, await vraag(pad, body).catch(() => null)]);
  await laatste('de tekening', '/api/indeling', indeling());
  await taken(vraag, begin).catch(() => undefined);
  for (const [naam, r] of uit) if (!r || r['fout']) console.warn(`Voorbeeld: ${naam} niet gelukt (${String(r?.['fout'] ?? 'geen antwoord')})`);
}
