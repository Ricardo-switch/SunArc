/*
 * Twee SunArc's op één Home Assistant delen geen map meer (besluit 384).
 */

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { BETA, GEDEELD, MERKJE, ONTHOUDEN, isSunArc, kiesMap, mapVanDezeAddOn, vraagSupervisor, type MapBestanden } from '../src/start/logmap.js';

const BETA_SLUG = '8dada5ac_hems_climate';
const GEWOON_SLUG = 'be80ef2d_hems_climate';

function nepSupervisor(zelf: Record<string, unknown> | null, addons: unknown): typeof fetch {
  return (async (url: string | URL | Request) => {
    const pad = String(url).replace('http://supervisor', '');
    if (pad === '/addons/self/info' && zelf) return new Response(JSON.stringify({ result: 'ok', data: zelf }));
    if (pad === '/supervisor/info' && addons !== undefined) return new Response(JSON.stringify({ result: 'ok', data: { addons } }));
    return new Response('{"result":"error","message":"verboden"}', { status: 403 });
  }) as typeof fetch;
}

function nepBestanden(begin: Record<string, string> = {}): MapBestanden & { inhoud: Record<string, string> } {
  const inhoud = { ...begin };
  return {
    inhoud,
    lees: async (pad) => inhoud[pad] ?? null,
    schrijf: async (pad, tekst) => {
      inhoud[pad] = tekst;
    },
  };
}

describe('de map voor de gegevens', () => {
  it('blijft de gedeelde voor een add-on die er alleen staat, ook voor beta (de NUC houdt zijn gegevens)', () => {
    expect(kiesMap({ onthouden: null, eigenaar: null, slug: BETA_SLUG, beta: true, anderen: [] })).toMatchObject({ map: GEDEELD, vast: true, merk: true });
  });

  it('is een eigen map voor beta naast een andere SunArc', () => {
    expect(kiesMap({ onthouden: null, eigenaar: null, slug: BETA_SLUG, beta: true, anderen: [GEWOON_SLUG] })).toMatchObject({ map: BETA, vast: true, merk: false });
  });

  it('laat de gewone SunArc naast beta in de gedeelde map, en die zet het merkje', () => {
    expect(kiesMap({ onthouden: null, eigenaar: null, slug: GEWOON_SLUG, beta: false, anderen: [BETA_SLUG] })).toMatchObject({ map: GEDEELD, merk: true });
  });

  it('volgt het merkje: van een ander is het een eigen map, ook voor de gewone', () => {
    expect(kiesMap({ onthouden: null, eigenaar: BETA_SLUG, slug: GEWOON_SLUG, beta: false, anderen: [BETA_SLUG] }).map).toBe(`/share/hems/${GEWOON_SLUG}`);
    expect(kiesMap({ onthouden: null, eigenaar: BETA_SLUG, slug: BETA_SLUG, beta: true, anderen: [GEWOON_SLUG] }).map).toBe(GEDEELD);
  });

  it('houdt wat eerder gekozen is, ook als er later een SunArc bij komt', () => {
    expect(kiesMap({ onthouden: GEDEELD, eigenaar: null, slug: BETA_SLUG, beta: true, anderen: [GEWOON_SLUG] }).map).toBe(GEDEELD);
  });

  it('weet het niet zonder lijst van de Supervisor: dan de gedeelde, en niets vast', () => {
    expect(kiesMap({ onthouden: null, eigenaar: null, slug: BETA_SLUG, beta: true, anderen: null })).toMatchObject({ map: GEDEELD, vast: false, merk: false });
  });

  it('herkent SunArc uit elke bibliotheek, ook een lokale', () => {
    expect([GEWOON_SLUG, 'local_hems_climate', 'hems_climate', 'core_whisper', 'a0d7b954_hems_climate_x'].map(isSunArc)).toEqual([true, true, true, false, false]);
  });
});

describe('de Supervisor vragen', () => {
  it('leest de eigen slug en of het beta is, en de andere SunArc uit supervisor/info', async () => {
    const f = nepSupervisor({ slug: BETA_SLUG, version: '0.290.2-beta' }, [{ slug: 'core_whisper' }, { slug: GEWOON_SLUG }, { slug: BETA_SLUG }]);
    expect(await vraagSupervisor('t', f)).toEqual({ slug: BETA_SLUG, beta: true, anderen: [GEWOON_SLUG] });
  });

  it('zegt niets over andere als de lijst er niet is', async () => {
    expect(await vraagSupervisor('t', nepSupervisor({ slug: GEWOON_SLUG, version: '0.178.2' }, undefined))).toEqual({ slug: GEWOON_SLUG, beta: false, anderen: null });
    expect(await vraagSupervisor('t', nepSupervisor(null, []))).toBeNull();
  });
});

describe('kiezen in de add-on', () => {
  it('bewaart de eigen map van beta, en kiest daarna niet opnieuw', async () => {
    const b = nepBestanden();
    const f = nepSupervisor({ slug: BETA_SLUG, version: '0.290.2-beta' }, [{ slug: GEWOON_SLUG }, { slug: BETA_SLUG }]);
    expect((await mapVanDezeAddOn('t', b, f)).map).toBe(BETA);
    expect(b.inhoud).toEqual({ [ONTHOUDEN]: BETA });
    const zonder = nepSupervisor(null, undefined);
    expect((await mapVanDezeAddOn('t', b, zonder)).map).toBe(BETA);
  });

  it('zet het merkje als hij de gedeelde map neemt', async () => {
    const b = nepBestanden();
    const f = nepSupervisor({ slug: BETA_SLUG, version: '0.290.2-beta' }, [{ slug: BETA_SLUG }]);
    expect((await mapVanDezeAddOn('t', b, f)).map).toBe(GEDEELD);
    expect(b.inhoud).toEqual({ [ONTHOUDEN]: GEDEELD, [MERKJE]: BETA_SLUG });
  });

  it('bewaart niets als de Supervisor niet antwoordt', async () => {
    const b = nepBestanden();
    expect((await mapVanDezeAddOn('t', b, nepSupervisor(null, undefined))).map).toBe(GEDEELD);
    expect(b.inhoud).toEqual({});
  });

  it('start ook als bewaren niet lukt', async () => {
    const b: MapBestanden = { lees: async () => null, schrijf: async () => Promise.reject(new Error('alleen lezen')) };
    const f = nepSupervisor({ slug: BETA_SLUG, version: '0.290.2-beta' }, [{ slug: GEWOON_SLUG }]);
    expect((await mapVanDezeAddOn('t', b, f)).map).toBe(BETA);
  });
});

describe('het startscript', () => {
  it('vraagt de map aan kies-map.js en valt terug op de gedeelde', async () => {
    const run = await readFile(new URL('../../addon/run.sh', import.meta.url), 'utf8');
    expect(run).toContain('LOG_DIR="$(node /app/dist/kies-map.js || true)"');
    expect(run).toContain('*) LOG_DIR=/share/hems/shadow ;;');
    expect(run).not.toMatch(/^LOG_DIR=\/share\/hems\/shadow$/m);
  });
});
