/**
 * Een vraag zet niets aan (0.329.2): "was het vannacht koud in de woonkamer?" zette de woonkamer op 21°. Een
 * verzoek in de vorm van een vraag ("kun je de zolder verwarmen?") blijft een wens.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { leesBuitenZin } from '../src/web/buitenzin.js';
import { KlimaatBrug } from '../src/web/klimaatbrug.js';
import { herkenOpdracht, type Bedienbaar, type BedienLamp } from '../src/web/opdracht.js';
import { ruimteVraag } from '../src/web/ruimtevraag.js';
import { WebServer } from '../src/web/server.js';
import { begrijp, isVraagzin } from '../src/web/woordzoeker.js';
import { onUsablePort } from './ports.js';
import { exampleSite } from './site.js';

const TZ = 'Europe/Amsterdam';
const NU = Date.UTC(2026, 11, 23, 14, 0);

const VRAGEN = [
  'Was het vannacht koud in de woonkamer?',
  'Hoe laat ging de verwarming vanochtend aan?',
  'Hoe lang verwarmt de cv al?',
  'Wanneer ging de verwarming uit?',
  'Waarom sloeg de verwarming vannacht aan?',
  'Had je het vannacht koud in de woonkamer?',
  'Kan het zijn dat het koud was in de badkamer?',
  'Verwarm je de zolder ook?',
  'Hoeveel graden verwarm je de woonkamer?',
  'Koelt de airco op zolder ook overdag?',
  'Gaat de verwarming vannacht aan?',
  'Moet de verwarming aan?',
  'Kun je zeggen hoe laat de verwarming aanging?',
  'Weet je of de verwarming aan is geweest?',
  'Ik vroeg me af of de verwarming aan is',
  'When did the heating turn on?',
  'Is the airco cooling the attic?',
];

const WENSEN = [
  'Het is koud in de woonkamer',
  'Ik heb het koud in de woonkamer',
  'Heb het koud in de woonkamer',
  'Kun je de zolder verwarmen?',
  'Zou je de woonkamer willen verwarmen?',
  'Mag de verwarming aan?',
  'Mag het wat warmer in de woonkamer?',
  'Kan de verwarming wat hoger?',
  'Ik had het graag wat warmer in de woonkamer',
  'Verwarm de zolder',
  'Koel de zolder naar 21,5 graden',
  'Doe de airco uit',
  'Wat is het koud in de woonkamer, zet de verwarming aan',
  'Het was vannacht koud, zet de verwarming wat hoger',
  'Can you heat the living room?',
  'Turn on the airco',
];

const soort = (zin: string) => {
  const b = begrijp(zin, exampleSite, /\b(?:the|heating)\b/i.test(zin) ? 'en' : 'nl');
  return b.soort === 'huis' ? b.vraag.kind : b.soort;
};

describe('een vraag over de warmte is geen wens', () => {
  it.each(VRAGEN)('vraag: %s', (zin) => expect(soort(zin)).not.toBe('doe'));
  it.each(WENSEN)('wens: %s', (zin) => {
    expect(isVraagzin(zin)).toBe(false);
    expect(soort(zin)).toBe('doe');
  });

  it('hoe het was, is geen wens voor nu', () => {
    expect(soort('Het was vannacht koud in de woonkamer')).not.toBe('doe');
  });
});

describe('een vraag over een ruimte buiten', () => {
  const lees = (zin: string) => leesBuitenZin(zin, [{ id: 'th', naam: 'Tuinhuis', keuzes: [] }], NU, TZ);

  it.each(['Ging de verwarming in het tuinhuis vannacht aan?', 'Verwarm je het tuinhuis ook?', 'Heb je het tuinhuis gisteren om acht uur verwarmd?', 'Moet het tuinhuis nog warm worden?'])('vraag: %s', (zin) => {
    expect(lees(zin)).toBeNull();
  });

  it('een verzoek werkt nog', () => {
    expect(lees('Kan het tuinhuis om acht uur 19 graden zijn?')).toMatchObject({ soort: 'klaar', doelC: 19 });
    expect(lees('zet het tuinhuis aan')).toMatchObject({ soort: 'nu' });
  });

  it('vraagt ook niet welke ruimte je wilt verwarmen', () => {
    const vraag = (zin: string) => ruimteVraag(zin, [{ naam: 'Tuinhuis', opTijd: true }], [], NU, TZ, 'nl');
    expect(vraag('Verwarm je de kelder tot 20 graden?')).toBeNull();
    expect(vraag('Verwarm de kelder tot 20 graden')).not.toBeNull();
  });
});

describe('een vraag over licht of een screen', () => {
  const lamp: BedienLamp = { id: 'light.lees', naam: 'Leeslamp', kamerId: 'woonkamer', kamer: 'Woonkamer', dimbaar: true, kleurtemp: false, aan: true, helderheidPct: 50, zone: null };
  const huis: Bedienbaar = {
    kamers: [{ id: 'woonkamer', naam: 'Woonkamer', etageId: 'beneden', lampen: [lamp] }],
    zones: [],
    lampen: [lamp],
    scenes: [],
    schermen: [{ id: 'cover.screen', naam: 'Screen', kamer: 'Woonkamer', standKiezen: true, terugmelding: true, zonnescherm: false, positiePct: 100 }],
    etages: [{ id: 'beneden', naam: 'Beneden' }],
    recept: null,
  };

  it.each(['Was de leeslamp vannacht aan?', 'Heb je de leeslamp uit gedaan?', 'Ging het screen vanochtend dicht?', 'Moet het screen dicht?'])('vraag: %s', (zin) => {
    expect(herkenOpdracht(zin, huis, 'nl')).toBeNull();
  });

  it.each(['Doe de leeslamp uit', 'Mag de leeslamp uit?', 'Kun je het screen dicht doen?'])('verzoek: %s', (zin) => {
    expect(herkenOpdracht(zin, huis, 'nl')).toMatchObject({ ok: true });
  });
});

describe('een tijd is geen aantal graden', () => {
  it.each(['zet de verwarming in de woonkamer op 17:00', 'zet de verwarming in de woonkamer naar 17 00', 'zet de verwarming in de woonkamer om 17 uur aan', 'zet de verwarming in de woonkamer om 17:00 op 20 graden', 'turn the heating in the living room on at 5 pm'])('zet nu niets aan: %s', (zin) => {
    const b = begrijp(zin, exampleSite, 'nl');
    expect(b.soort === 'huis' && b.vraag.kind === 'doe').toBe(false);
  });

  it.each([
    ['verwarm de woonkamer tot 21 graden', 21],
    ['verwarm de woonkamer tot 21,5', 21.5],
    ['zet de verwarming in de woonkamer op 20 tot 22:00', 20],
    ['zet de verwarming in de woonkamer aan tot 22:00', null],
  ] as const)('nu verwarmen werkt nog: %s', (zin, temperatuurC) => {
    expect(begrijp(zin, exampleSite, 'nl')).toMatchObject({ soort: 'huis', vraag: { kind: 'doe', wens: 'verwarmen', temperatuurC } });
  });
});

describe('van zin tot opdracht, door de dienst', () => {
  it('een vraag geeft geen opdracht, ook niet als het taalmodel dat voorstelt', async () => {
    const knop = (state: string) => ({ state, attributes: { min: 15, max: 22, step: 0.5 } });
    const states = new Map([
      ['input_number.temp_nest_dag', knop('20')],
      ['input_number.temp_nest_dag_standaard', knop('20')],
      ['input_select.verwarming_modus', knop('automatisch')],
      ['input_select.verwarming_modus_actief', knop('dag')],
    ]);
    const brug = new KlimaatBrug({ state: (id) => states.get(id), zet: async () => undefined, kies: async () => undefined, nu: () => NU, map: null });
    let gevraagd = 0;
    const model = async () => {
      gevraagd++;
      return { soort: 'doen', stappen: JSON.stringify([{ soort: 'klimaat', id: 'woonkamer', actie: 'warmer' }]) };
    };
    const webDir = await mkdtemp(join(tmpdir(), 'vraagzin-'));
    const { server, port } = await onUsablePort(
      async () => {
        const server = new WebServer({ port: 0, host: '127.0.0.1', webDir, config: exampleSite, latest: () => null, klimaat: { brug, aan: () => true }, praten: { model: () => model, proef: () => model, bedienen: () => true, eigenWoorden: () => false }, access: { kind: 'open' }, write: () => {} });
        return { server, port: await server.start() };
      },
      (x) => x.port,
      (x) => x.server.stop(),
    );
    try {
      const zeg = async (tekst: string) => (await (await fetch(`http://127.0.0.1:${port}/api/vraag?${new URLSearchParams({ v: 'vrij', tekst })}`)).json()) as { vraag: string; opdracht?: { pad: string } };
      expect((await zeg('Het is koud in de woonkamer')).opdracht?.pad).toBe('api/klimaat');
      expect((await zeg('Was het vannacht koud in de woonkamer?')).opdracht).toBeUndefined();
      // Deze begrijpt de woordzoeker niet: het model kiest warmer, en de dienst houdt dat tegen.
      expect(await zeg('Hoe laat ging de verwarming vanochtend aan?')).toMatchObject({ vraag: 'onbekend' });
      expect(gevraagd).toBe(1);
      expect((await zeg('Ik zit hier te rillen')).opdracht?.pad).toBe('api/klimaat');
    } finally {
      await server.stop();
      await rm(webDir, { recursive: true, force: true });
    }
  });
});
