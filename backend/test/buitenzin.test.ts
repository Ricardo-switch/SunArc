/*
 * De assistent en een ruimte buiten (besluit 432): zeggen hoe laat je er wilt
 * zitten, en zinnen die ergens anders over gaan met rust laten.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { BuitenKlimaat } from '../src/web/buitenklimaat.js';
import { buitenAntwoord } from '../src/web/buitenantwoord.js';
import { leesBuitenZin } from '../src/web/buitenzin.js';
import { Handbediening } from '../src/web/hand.js';
import { WebServer } from '../src/web/server.js';
import { onUsablePort } from './ports.js';
import { exampleSite } from './site.js';

const TZ = 'Europe/Amsterdam';
// Woensdag 23 december 2026, drie uur 's middags in huis.
const NU = Date.UTC(2026, 11, 23, 14, 0);
const RUIMTES = [
  { id: 'th', naam: 'Tuinhuis', keuzes: ['Haard', 'Heater', 'Beide'] },
  { id: 'tk', naam: 'Tuinkamer', keuzes: [] },
];
const klok = (ms: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
function lees(zin: string, nu = NU, licht = false): string | null {
  const z = leesBuitenZin(zin, RUIMTES.map((r) => ({ ...r, licht })), nu, TZ);
  if (!z) return null;
  const van = 'klaarMs' in z ? ` ${klok(z.klaarMs)}` : '';
  const tot = 'uitMs' in z ? ` tot ${klok(z.uitMs)}` : '';
  return `${z.soort} ${z.kamer}${van}${tot}${'doelC' in z && z.doelC != null ? ` ${z.doelC}` : ''}${'voor' in z && z.voor ? ` ${z.voor}` : ''}`;
}

describe('een zin over een ruimte buiten (besluit 432)', () => {
  it.each([
    ['Ik wil om acht uur in het tuinhuis zitten', 'klaar th 23 20:00 tot 23 23:00'],
    ['Maak het tuinhuis om acht uur 19 graden', 'klaar th 23 20:00 tot 23 23:00 19'],
    ['maak het tuin huis om half negen 19,5 graden tot elf uur', 'klaar th 23 20:30 tot 23 23:00 19.5'],
    ['verwarm het tuinhuis tot 20 graden om acht uur', 'klaar th 23 20:00 tot 23 23:00 20'],
    ['verwarm tot elf uur het tuinhuis vanaf acht uur', 'klaar th 23 20:00 tot 23 23:00'],
    ['ik wil morgenavond om 8 uur in de tuinkamer zitten, twee uur lang', 'klaar tk 24 20:00 tot 24 22:00'],
    ['we willen vanavond in het tuinhuis eten', 'klaar th 23 20:00 tot 23 23:00'],
    ['verwarm het tuinhuis zaterdagmiddag om 3 uur op achttien graden', 'klaar th 26 15:00 tot 26 18:00 18'],
    ['maak het tuinhuis over twee uur warm', 'klaar th 23 17:00 tot 23 20:00'],
    ['het tuinhuis om negen uur warm tot twaalf uur', 'klaar th 23 21:00 tot 24 00:00'],
    ['ik wil om vijf uur in het tuinhuis zitten tot half een', 'klaar th 23 17:00 tot 23 23:00'],
    ['maak het tuinhuis om half acht 20 graden tot 24:00', 'klaar th 23 19:30 tot 24 00:00 20'],
    ['maak het tuinhuis om half acht 20 graden tot 24 uur', 'klaar th 23 19:30 tot 24 00:00 20'],
    ['verwarm het tuinhuis van zeven uur tot middernacht op 20 graden', 'klaar th 23 19:00 tot 24 00:00 20'],
    ['verwarm het tuinhuis van half acht tot elf uur', 'klaar th 23 19:30 tot 23 23:00'],
    ['heat the tuinhuis from seven until midnight', 'klaar th 23 19:00 tot 24 00:00'],
    ['zet de verwarming in het tuinhuis naar 17:00', 'klaar th 23 17:00 tot 23 20:00'],
    ['zet de haard in het tuinhuis aan', 'nu th tot 23 18:00 Haard'],
    ['zet het tuinhuis aan tot negen uur', 'nu th tot 23 21:00'],
    ['verwarm het tuinhuis een uur', 'nu th tot 23 16:00'],
    ['zet het tuinhuis op 21', 'nu th tot 23 18:00 21'],
    ['ik wil in het tuinhuis zitten', 'hoelaat th'],
    ['maak het tuinhuis straks warm', 'hoelaat th'],
    ['het is koud in het tuinhuis', 'hoelaat th'],
    ['het tuinhuis hoeft niet meer', 'weg th'],
    ['zet de verwarming in het tuinhuis uit', 'uit th'],
    ['zet het tuinhuis uit', 'uit th'],
    ['Heat the tuinhuis to 19 degrees at 8 pm until 11', 'klaar th 23 20:00 tot 23 23:00 19'],
    ['I want to sit in the tuinhuis tomorrow at eight in the evening', 'klaar th 24 20:00 tot 24 23:00'],
  ])('%s', (zin, uit) => {
    expect(lees(zin)).toBe(uit);
  });

  it.each([
    'hoe warm is het in het tuinhuis',
    'doe het licht in het tuinhuis aan',
    'het is lekker warm in het tuinhuis',
    'het is te warm in het tuinhuis',
    'zet tuinhuis opruimen op de lijst',
    'herinner me om acht uur aan het tuinhuis',
    'verwarm het tuinhuis elke vrijdag om acht uur',
    'maak de woonkamer om acht uur 19 graden',
    'hoe laat is het tuinhuis warm',
    // 17:00 is een tijd, geen 17 graden; het rechtzetten van gehoorde tekst haalt de dubbele punt eruit.
    'verzet het tuinhuis naar 17:00',
    'verzet het tuinhuis naar 17 00',
    'pas de tijd van het tuinhuis aan naar 17 00',
    'move the tuinhuis to 17 00',
  ])('laat met rust: %s', (zin) => {
    expect(lees(zin)).toBeNull();
  });

  it('vraagt bij "zet het tuinhuis aan" welke van de twee, als er ook lampen zijn', () => {
    expect(lees('zet het tuinhuis aan', NU, true)).toBe('welke th');
    expect(lees('zet het tuinhuis uit', NU, true)).toBe('welke th');
    expect(lees('doe het licht in het tuinhuis aan', NU, true)).toBeNull();
    expect(lees('zet de kachels in het tuinhuis uit', NU, true)).toBe('uit th');
  });

  it('maakt van vanavond niet stilletjes morgen', () => {
    expect(lees('ik wil vanavond in het tuinhuis zitten', Date.UTC(2026, 11, 23, 20, 30))).toBe('hoelaat th');
  });
});

describe('het antwoord van de assistent (besluit 432)', () => {
  const huis = (o: { binnen?: number; state?: string } = {}) => {
    const s = { state: o.state ?? 'off', attributes: { hvac_modes: ['off', 'heat'], preset_modes: ['Haard', 'Heater', 'Beide'], preset_mode: 'Beide', min_temp: 10, max_temp: 25, temperature: 19, current_temperature: o.binnen ?? 6 } };
    return new BuitenKlimaat({
      ruimtes: () => [{ id: 'th', naam: 'Tuinhuis', soort: 'tuinhuis', temperatuurC: o.binnen ?? 6, meter: 'Sensor', klimaat: [{ id: 'climate.tuinhuis', naam: 'Kachels' }] }],
      state: () => s,
      buitenC: () => 3,
      hand: {} as never,
      kanHand: () => ['climate.tuinhuis'],
      wattVan: () => 0,
      meld: async () => undefined,
      nu: () => NU,
      map: null,
    });
  };

  it('vraagt het eerst als het te veel is voor de hoofdzekering, en met Toch aanzetten gaat hij aan (besluit 450)', async () => {
    for (const taal of ['nl', 'en'] as const) {
      const b = huis();
      b.stroom = () => ({ nuW: null, vraagtW: 1830, past: false, huisW: 6900, straksW: 8730, kanW: 8050, fasen: 1 });
      const r = await buitenAntwoord(b, taal === 'nl' ? 'zet het tuinhuis aan' : 'heat the tuinhuis now', NU, TZ, taal);
      expect(r?.body.opdracht).toBeUndefined();
      expect(r?.body.antwoord).toContain(taal === 'nl' ? 'wordt het 8.730 W, en die kan 8.050 W aan' : 'would be 8,730 W, and it can take 8,050 W');
      // De knop is een hele zin, en die doet precies wat je vroeg.
      const toch = await buitenAntwoord(b, r!.body.keuze![0]!.tekst, NU, TZ, taal);
      expect(toch?.body.opdracht?.body).toMatchObject({ doelC: 19, voorinstelling: 'Beide' });
      expect(toch?.body.opdracht?.body).not.toHaveProperty('klaarMs');
      expect(Math.abs(Number((toch!.body.opdracht!.body as { totMs: number }).totMs) - NU - 3 * 3_600_000)).toBeLessThan(60_000);
    }
    // Voor later past het misschien wel: dat wordt gewoon klaargezet, de ronde kijkt op dat moment.
    const b = huis();
    b.stroom = () => ({ nuW: null, vraagtW: 1830, past: false, huisW: 6900, straksW: 8730, kanW: 8050, fasen: 1 });
    expect((await buitenAntwoord(b, 'ik wil om acht uur in het tuinhuis zitten', NU, TZ, 'nl'))?.body.opdracht?.body).toHaveProperty('klaarMs');
  });

  it('zegt wanneer de verwarming aangaat, en stuurt dat naar de deur', async () => {
    const b = huis();
    const r = await buitenAntwoord(b, 'ik wil om acht uur in het tuinhuis zitten', NU, TZ, 'nl');
    expect(r?.body.antwoord).toMatch(/^Goed, om 20:00 is het 19° in het tuinhuis\. De verwarming gaat rond 1[78]:\d\d aan en om 23:00 uit\. Zorg dat er niets voor staat\.$/);
    const klaarMs = Date.UTC(2026, 11, 23, 19, 0);
    expect(r?.body.opdracht).toEqual({ pad: 'api/hand', body: { id: 'climate.tuinhuis', doelC: 19, voorinstelling: 'Beide', klaarMs, totMs: klaarMs + 3 * 3_600_000 } });
    expect(r?.terug).toEqual([{ pad: 'api/hand', body: { id: 'climate.tuinhuis', planWeg: true } }]);
  });

  it('zegt waarom het eerder uitgaat dan gevraagd, en alleen dan', async () => {
    const max = 'Langer dan 6 uur achter elkaar mag de verwarming niet aan.';
    const antwoord = async (zin: string, taal: 'nl' | 'en' = 'nl') => (await buitenAntwoord(huis({ binnen: 12 }), zin, NU, TZ, taal))!.body.antwoord;
    // Het voorverwarmen telt mee: zes uur na het begin gaat het uit.
    expect(await antwoord('zorg dat het tuinhuis om zes uur 20 graden is tot 00:00')).toContain(max);
    expect(await antwoord('zet de verwarming in het tuinhuis aan tot 23:00')).toContain(max);
    expect(await antwoord('heat the tuinhuis at 6 pm until midnight', 'en')).toContain('The heating may not run for more than 6 hours at a time.');
    expect(await antwoord('zorg dat het tuinhuis om zes uur 20 graden is tot acht uur')).not.toContain(max);
    expect(await antwoord('zorg dat het tuinhuis om zes uur 20 graden is')).not.toContain(max);
  });

  it('is eerlijk als het niet op tijd warm is, en als het doel niet kan', async () => {
    expect((await buitenAntwoord(huis(), 'maak het tuinhuis over een half uur 21 graden', NU, TZ, 'nl'))?.body.antwoord).toBe('Ik zet de verwarming in het tuinhuis zo vroeg mogelijk aan, maar om 15:30 is het er waarschijnlijk nog geen 21°. Om 18:30 gaat die uit.');
    const ver = await buitenAntwoord(huis(), 'maak het tuinhuis om acht uur 28 graden', NU, TZ, 'nl');
    expect(ver?.body.antwoord).toBe('In het tuinhuis kan het doel van 10° tot 25°.');
    expect(ver?.body.opdracht).toBeUndefined();
  });

  it('vraagt hoe laat, en elke keuze is zelf een zin die werkt', async () => {
    for (const lang of ['nl', 'en'] as const) {
      const r = await buitenAntwoord(huis(), lang === 'nl' ? 'ik wil in het tuinhuis zitten' : 'I want to sit in the tuinhuis', NU, TZ, lang);
      expect(r?.body.keuze).toHaveLength(3);
      const soorten = r!.body.keuze!.map((k) => leesBuitenZin(k.tekst, RUIMTES, NU, TZ)?.soort);
      expect(soorten).toEqual(['nu', 'klaar', 'klaar']);
    }
  });

  it('vraagt het licht of de verwarming, pas als geen lamp de zin begreep', async () => {
    for (const [lang, zin] of [['nl', 'zet het tuinhuis aan'], ['en', 'turn the tuinhuis on']] as const) {
      expect(await buitenAntwoord(huis(), zin, NU, TZ, lang, () => true)).toBeNull();
      const r = await buitenAntwoord(huis(), zin, NU, TZ, lang, () => true, true);
      expect(r?.body.opdracht).toBeUndefined();
      expect(r?.body.keuze?.map((k) => leesBuitenZin(k.tekst, RUIMTES.map((x) => ({ ...x, licht: true })), NU, TZ)?.soort ?? null)).toEqual([null, 'nu']);
    }
  });

  it('zet uit wat aan staat, en haalt weg wat klaarstaat', async () => {
    expect((await buitenAntwoord(huis({ state: 'heat' }), 'zet het tuinhuis uit', NU, TZ, 'nl'))?.body).toMatchObject({ antwoord: 'Ik zet de verwarming in het tuinhuis uit.', opdracht: { body: { uit: true } } });
    const b = huis();
    expect((await buitenAntwoord(b, 'het tuinhuis hoeft niet meer', NU, TZ, 'nl'))?.body).toEqual({ antwoord: 'Er staat niets klaar voor het tuinhuis.' });
    const klaarMs = NU + 5 * 3_600_000;
    await b.klaarOm('climate.tuinhuis', 19, 'Beide', klaarMs, klaarMs + 3_600_000, null);
    const r = await buitenAntwoord(b, 'het tuinhuis hoeft niet meer', NU, TZ, 'nl');
    expect(r?.body).toMatchObject({ antwoord: 'Goed, het tuinhuis hoeft niet meer klaar te staan.', opdracht: { body: { planWeg: true } } });
    expect(r?.terug?.[0]?.body).toMatchObject({ klaarMs, doelC: 19 });
  });
});

describe('van zin tot kachel, door de dienst (besluit 432)', () => {
  it('zet klaar, zegt af, en zet meteen aan', async () => {
    const ID = 'climate.tuinhuis';
    const gedaan: string[] = [];
    let s = { state: 'off', attributes: { hvac_modes: ['off', 'heat'], preset_modes: ['Haard', 'Beide'], preset_mode: 'Beide', min_temp: 10, max_temp: 25, temperature: 19, current_temperature: 6 } as Record<string, unknown> };
    const hand = new Handbediening({
      state: (id) => (id === ID ? s : undefined),
      zet: async () => undefined,
      kies: async () => undefined,
      klimaat: async (_id, k) => {
        gedaan.push(k === 'uit' ? 'uit' : `aan ${k.warm}`);
        s = { state: k === 'uit' ? 'off' : 'heat', attributes: s.attributes };
      },
      voorinstelling: async (_id, p) => void gedaan.push(p),
      temperatuur: async () => undefined,
      schakel: async () => undefined,
      map: null,
    });
    const buiten = new BuitenKlimaat({
      ruimtes: () => [{ id: 'th', naam: 'Tuinhuis', soort: 'tuinhuis', temperatuurC: 6, meter: 'Sensor', klimaat: [{ id: ID, naam: 'Kachels' }] }],
      state: (id) => (id === ID ? s : undefined),
      buitenC: () => 3,
      hand,
      kanHand: () => [ID],
      wattVan: () => null,
      meld: async () => undefined,
      map: null,
    });
    const webDir = await mkdtemp(join(tmpdir(), 'buitenzin-'));
    const { server, port } = await onUsablePort(
      async () => {
        const server = new WebServer({ port: 0, host: '127.0.0.1', webDir, config: exampleSite, latest: () => null, buiten, hand: { hand, aan: () => true, schakelaars: () => [], knoppen: () => [], los: () => [{ id: ID, naam: 'Tuinhuis', kamer: 'Tuinhuis' }] }, access: { kind: 'open' }, write: () => {} });
        return { server, port: await server.start() };
      },
      (x) => x.port,
      (x) => x.server.stop(),
    );
    try {
      const base = `http://127.0.0.1:${port}`;
      const zeg = async (tekst: string) => {
        const a = (await (await fetch(`${base}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst, gesprek: 'proefgesprek' })}`)).json()) as { antwoord: string; gesproken: string; opdracht?: { pad: string; body: unknown } };
        // De pagina stuurt de opdracht naar de deur, zoals bij licht.
        const door = a.opdracht ? (await fetch(`${base}/${a.opdracht.pad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a.opdracht.body) })).status : null;
        return { ...a, door };
      };
      const klaar = await zeg('ik wil over acht uur in het tuinhuis zitten');
      expect(klaar.antwoord).toMatch(/is het 19° in het tuinhuis\. De verwarming gaat rond \d\d:\d\d aan/);
      expect(klaar.gesproken).not.toBe('');
      expect(klaar.door).toBe(200);
      expect(buiten.plan(ID)).toMatchObject({ doelC: 19, voor: 'Beide' });
      expect(gedaan).toEqual([]);
      // "Doe maar terug" haalt weg wat net klaargezet is.
      expect((await zeg('doe maar terug')).door).toBe(200);
      expect(buiten.plan(ID)).toBeNull();
      expect((await zeg('zet de haard in het tuinhuis aan op 20 graden')).door).toBe(200);
      expect(gedaan).toEqual(['Haard', 'aan 20']);
      expect((await zeg('zet de verwarming in het tuinhuis uit')).door).toBe(200);
      expect(gedaan.at(-1)).toBe('uit');
    } finally {
      await server.stop();
      await rm(webDir, { recursive: true, force: true });
    }
  });
});
