/** Gewone vragen over het huis, en vragen die niet over het huis gaan (besluit 445). */
import { describe, expect, it } from 'vitest';

import { leesHuisVraag, standAntwoord, toenAntwoord, waaromVerbruikAntwoord, type HuisKent, type HuisVraag } from '../src/web/huisvraag.js';
import { leest } from '../src/web/leest.js';
import type { HouseReport } from '../src/web/house-types.js';
import type { TodayReport } from '../src/web/today.js';
import { handleiding, NU, TZ } from './assistent-huis.js';
import { exampleSite } from './site.js';

const huis = {
  etages: [{ ruimtes: [
    { id: 'keuken', naam: 'Keuken', zoneId: null, vochtPct: 48, apparaten: [
      { id: 'l1', naam: 'Leeslamp', soort: 'licht', aan: true, standCode: 'aan', stand: 'aan' },
      { id: 'l2', naam: 'Spots', soort: 'licht', aan: false, standCode: 'geen-verbinding', stand: 'geen verbinding' },
      { id: 'r1', naam: 'Keukenraam', soort: 'sensor', standCode: 'open', stand: 'open', opening: { soort: 'raam', open: true, sindsMs: null } },
    ] },
    { id: 'hal', naam: 'Hal', zoneId: null, vochtPct: null, apparaten: [{ id: 'd1', naam: 'Voordeur', soort: 'sensor', standCode: 'dicht', stand: 'dicht', opening: { soort: 'deur', open: false, sindsMs: null } }] },
  ] }],
} as unknown as HouseReport;
const kent: HuisKent = { config: exampleSite, huis, buiten: [{ id: 'th', naam: 'Tuinhuis' }] };
const lees = (zin: string) => leesHuisVraag(zin, kent, NU, TZ);
const stand = (zin: string, taal: 'nl' | 'en' = 'nl') => standAntwoord(lees(zin) as Extract<HuisVraag, { soort: 'stand' }>, huis, TZ, taal).antwoord;
const spatie = (s: string) => s.replace(/\u00a0/g, ' ');

describe('wat er brandt en open staat', () => {
  it.each([
    ['Welke lampen staan aan?', 'Er staat één lamp aan: Leeslamp in de keuken.'],
    // Een lamp zonder verbinding is niet uit.
    ['Welke lampen staan uit?', 'Alle lampen staan aan.'],
    ['Zijn alle lampen in de hal uit?', 'Ik ken in de hal geen lampen.'],
    ['Staat er nog een raam open?', 'Open staat: Keukenraam in de keuken.'],
    ['Is de voordeur dicht?', 'Voordeur in de hal staat dicht.'],
    ['Is de achterdeur dicht?', 'Een achterdeur ken ik niet. Vraag bijvoorbeeld: welke lampen staan aan?'],
    ['Hoe vochtig is het in de keuken?', 'De luchtvochtigheid is in de keuken 48%.'],
  ])('%s', (zin, antwoord) => expect(stand(zin)).toBe(antwoord));

  it('stuurt een vraag over straks naar wat er gepland is', () => {
    for (const zin of ['Hoe laat gaan de lampen uit?', 'Gaat de leeslamp om 23:00 uit?', 'Will the lights go off tonight?']) expect(lees(zin), zin).toEqual({ soort: 'gepland' });
  });

  it('laat een opdracht, een wens en een vraag over later met rust', () => {
    for (const zin of ['Doe de leeslamp uit', 'Zet het licht in de keuken aan', 'Kan de leeslamp aan?', 'Welke lampen kan ik dimmen?', 'Verwarm het tuinhuis', 'Waarom is het koud in de woonkamer?', 'Hoe teken ik een tuinhuis?', 'Hoe zet ik de verwarming in het tuinhuis aan?']) expect(lees(zin), zin).toBeNull();
  });
});

describe('terugkijken buiten de regeling', () => {
  it('zegt wanneer het tuinhuis verwarmd werd, en hoe warm het was', () => {
    const v = lees('Was het gisteravond warm in het tuinhuis?') as Extract<HuisVraag, { soort: 'toen' }>;
    const vanMs = Date.parse('2026-12-21T23:00:00Z');
    const dag = { vanMs, zones: [{ zoneId: 'kamer:th', kwartieren: Array.from({ length: 96 }, (_, i) => (i >= 80 ? 20 : 6)) }] } as unknown as TodayReport;
    const beurt = { vanMs: vanMs + 18.5 * 3_600_000, totMs: vanMs + 22 * 3_600_000, loopt: false };
    expect(toenAntwoord(v, [dag], [beurt], TZ, 'nl').antwoord).toBe('De verwarming in het tuinhuis stond gisteravond aan van 18:30 tot 22:00. Gisteravond was het 6° tot 20° in het tuinhuis.');
    expect(toenAntwoord(v, [dag], [beurt], TZ, 'en').antwoord).toMatch(/^The heating in the Tuinhuis was on .* from 18:30 to 22:00\./);
    expect(toenAntwoord(v, [], [], TZ, 'nl').antwoord).toBe('Van gisteravond heb ik geen metingen.');
  });

  it('zegt waar de stroom van gisteren naartoe ging, met de dag ervoor', () => {
    const v = lees('Waarom verbruikten we gisteren zoveel?') as Extract<HuisVraag, { soort: 'waaromVerbruik' }>;
    const cijfers = (kwh: number, datum: string, apparaten: object[] = []) => ({ datum, ditJaar: 2026, loopt: false, rapport: { heeft: { net: true }, dekking: null, stroom: { verbruikKwh: kwh }, apparaten } }) as unknown as Parameters<typeof waaromVerbruikAntwoord>[1];
    const gisteren = cijfers(14.2, '2026-12-22', [{ id: 'droger', naam: 'Droger', kwh: 4.1 }, { id: 'airco', naam: 'Airco', kwh: 5 }, { id: 'rest', naam: 'Rest', kwh: 5.1, rest: true }]);
    expect(spatie(waaromVerbruikAntwoord(v.periode, gisteren, cijfers(8, '2026-12-21'), TZ, 'nl').antwoord)).toBe('Gisteren gebruikte je huis 14,2 kWh stroom. Eergisteren was dat 8 kWh. Van wat een eigen meter heeft, gebruikte de airco 5 kWh en de droger 4,1 kWh.');
    expect(spatie(waaromVerbruikAntwoord(v.periode, cijfers(14.2, '2026-12-22'), null, TZ, 'en').antwoord)).toMatch(/14\.2 kWh.*no device has its own meter/);
    expect(waaromVerbruikAntwoord(v.periode, null, null, TZ, 'nl').antwoord).toMatch(/slimme meter/);
  });
});

describe('bij zijn leest', () => {
  it('herkent wat over het huis gaat, ook met een vreemd woord erin', async () => {
    const g = await handleiding();
    const woorden = new Set([...g.nl, ...g.en].flatMap((s) => `${s.kop} ${s.tekst}`.toLowerCase().split(/[^a-z]+/)));
    const hoe = (zin: string) => leest(zin, (w) => woorden.has(w), ['Woonkamer', 'Tuinhuis', 'Droger']);
    for (const zin of ['Waarom is het zo ellendig koud?', 'Wat kost de droger?', 'Wat kost mijn gamecomputer?', 'Is het tuinhuis al behaaglijk?', 'Hoeveel zon is er vandaag?', 'How much does the droger cost?']) expect(hoe(zin), zin).toBe('thuis');
    for (const zin of ['Wat kost een ticket naar Rome?', 'How much does a flight to Rome cost?', 'Is the theatre open?', 'Wat kost een schoolreis?']) expect(hoe(zin), zin).not.toBe('thuis');
  });
});
