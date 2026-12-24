/**
 * Het geluid van de bel voor meldingen (frontend/src/belgeluid.js): één keer bij
 * iets nieuws, stil in de nacht, niet na opnieuw laden, en wat het scherm zegt
 * als de browser nog geen geluid toelaat.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

const CODE = readFileSync(fileURLToPath(new URL('../../frontend/src/belgeluid.js', import.meta.url)), 'utf-8');

interface Melding {
  id: string;
  soort: string;
  aandacht: boolean;
}
const m = (id: string, soort = 'batterij', aandacht = true): Melding => ({ id, soort, aandacht });

/** Een wand met een eigen klok, opslag en geluidskist. */
function wand(o: { om?: string; opslag?: Map<string, string>; mag?: boolean; telefoon?: boolean; van?: string; tot?: string } = {}) {
  const opslag = o.opslag ?? new Map<string, string>();
  const stand = { nu: new Date(`2026-12-22T${o.om ?? '14:00'}:00`).getTime(), mag: o.mag ?? true, klanken: 0, tik: 0 };
  const knoop = () => {
    const x = { connect: (y: unknown) => y, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, start() {}, stop() {} };
    return x;
  };
  class Kist {
    currentTime = 0;
    destination = {};
    get state() {
      return stand.mag ? 'running' : 'suspended';
    }
    async resume() {}
    createOscillator = knoop;
    createGain = knoop;
  }
  class Datum extends Date {
    constructor() {
      super(stand.nu);
    }
    static override now() {
      return stand.nu;
    }
  }
  const window: Record<string, unknown> = {
    AudioContext: Kist,
    t: (k: string) => k,
    app: { telStand: () => o.telefoon ?? false, haal: async () => ({ wand: { niemand: { van: o.van ?? '23:00', tot: o.tot ?? '07:00' } } }) },
  };
  runInNewContext(CODE, {
    window,
    localStorage: { getItem: (k: string) => opslag.get(k) ?? null, setItem: (k: string, v: string) => opslag.set(k, v) },
    document: {
      addEventListener() {},
      querySelector: () => (stand.tik ? {} : null),
      createElement: () => ({ dataset: {}, setAttribute() {}, remove: () => (stand.tik = 0) }),
      body: { append: () => (stand.tik += 1) },
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => (stand.klanken += 1),
    CustomEvent: class {},
    Date: Datum,
    setTimeout: (f: () => void) => setTimeout(f, 0),
  });
  const bel = window.belgeluid as { bewaar(w: object): void; bij(a: readonly Melding[]): Promise<void>; begin(): Promise<void>; keuze(): { aan: boolean } };
  return { bel, stand, opslag };
}

describe('het geluid van de bel', () => {
  it('staat uit tot je het aanzet', async () => {
    const { bel, stand } = wand();
    expect(bel.keuze().aan).toBe(false);
    await bel.bij([]);
    await bel.bij([m('a')]);
    expect(stand.klanken).toBe(0);
  });

  it('klinkt één keer bij iets nieuws, ook als er drie tegelijk komen', async () => {
    const { bel, stand } = wand();
    bel.bewaar({ aan: true });
    // Wat er al stond toen je het aanzette, is niet nieuw.
    await bel.bij([m('oud')]);
    expect(stand.klanken).toBe(0);
    await bel.bij([m('oud'), m('a'), m('b'), m('c')]);
    expect(stand.klanken).toBe(1);
    await bel.bij([m('oud'), m('a'), m('b'), m('c')]);
    await bel.bij([m('a')]);
    expect(stand.klanken).toBe(1);
  });

  it('klinkt niet bij een nieuwe versie, een mijlpaal, rook of iets ter informatie', async () => {
    const { bel, stand } = wand();
    bel.bewaar({ aan: true });
    await bel.bij([]);
    await bel.bij([m('u', 'update'), m('v', 'versie'), m('mp', 'mijlpaal'), m('r', 'rook'), m('i', 'stekker', false)]);
    expect(stand.klanken).toBe(0);
  });

  it('klinkt niet opnieuw na opnieuw laden, of als een melding even wegviel', async () => {
    const een = wand();
    een.bel.bewaar({ aan: true });
    await een.bel.bij([]);
    await een.bel.bij([m('a')]);
    const twee = wand({ opslag: een.opslag });
    twee.stand.nu += 60_000;
    await twee.bel.bij([m('a')]);
    await twee.bel.bij([]);
    twee.stand.nu += 2 * 60_000;
    await twee.bel.bij([m('a')]);
    expect(twee.stand.klanken).toBe(0);
    // Een uur later is het weer iets nieuws.
    for (let i = 0; i < 20; i++) {
      twee.stand.nu += 3 * 60_000;
      await twee.bel.bij([]);
    }
    await twee.bel.bij([m('a')]);
    expect(twee.stand.klanken).toBe(1);
  });

  it('haalt niets in als het scherm lang weg was', async () => {
    const een = wand();
    een.bel.bewaar({ aan: true });
    await een.bel.bij([]);
    een.stand.nu += 3 * 3_600_000;
    await een.bel.bij([m('a')]);
    expect(een.stand.klanken).toBe(0);
  });

  it('is stil in de nacht en klinkt ’s ochtends niet alsnog', async () => {
    const { bel, stand } = wand({ om: '06:58' });
    bel.bewaar({ aan: true });
    await bel.bij([]);
    await bel.bij([m('a')]);
    stand.nu += 3 * 60_000;
    await bel.bij([m('a')]);
    expect(stand.klanken).toBe(0);
    await bel.bij([m('a'), m('b')]);
    expect(stand.klanken).toBe(1);
    // Wie dat wil, zet de stille nacht uit.
    const laat = wand({ om: '02:00' });
    laat.bel.bewaar({ aan: true, nacht: false });
    await laat.bel.bij([]);
    await laat.bel.bij([m('a')]);
    expect(laat.stand.klanken).toBe(1);
  });

  it('klinkt ook op een telefoon als het daar aanstaat, en vraagt daar niet om een tik', async () => {
    const { bel, stand } = wand({ telefoon: true });
    await bel.bij([]);
    await bel.bij([m('a')]);
    expect(stand.klanken).toBe(0);
    bel.bewaar({ aan: true });
    await bel.bij([m('a'), m('b')]);
    expect(stand.klanken).toBe(1);
    const stil = wand({ telefoon: true, mag: false });
    stil.bel.bewaar({ aan: true });
    await stil.bel.begin();
    expect(stil.stand.tik).toBe(0);
  });

  it('zegt op een scherm dat nog niet is aangeraakt dat een tik nodig is', async () => {
    const { bel, stand } = wand({ mag: false });
    bel.bewaar({ aan: true });
    await bel.begin();
    expect(stand.tik).toBe(1);
    await bel.bij([]);
    await bel.bij([m('a')]);
    expect([stand.klanken, stand.tik]).toEqual([0, 1]);
    const kan = wand();
    kan.bel.bewaar({ aan: true });
    await kan.bel.begin();
    expect(kan.stand.tik).toBe(0);
  });
});
