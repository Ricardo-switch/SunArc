/*
 * De talen van de app (besluit 185, stap 8; besluit 86).
 *
 * Bewaakt drie dingen: dat teksten.nl.js en teksten.en.js dezelfde sleutels
 * hebben, met dezelfde {plekken} en dezelfde meervoudsvormen; dat elke sleutel
 * die de code vraagt er ook staat; en dat er in de bestanden die al omgezet
 * zijn geen losse Nederlandse tekst meer staat. Die lijst groeit met stap 9,
 * pagina voor pagina, tot de hele app erin staat.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { taalVan } from '../src/web/server.js';
import { losInBestand, nederlands } from '../tools/teksten.js';

const FRONTEND = fileURLToPath(new URL('../../frontend/', import.meta.url));
const lees = (pad: string) => readFileSync(FRONTEND + pad, 'utf-8');

type Tekst = string | Record<string, string> | ((p: unknown) => string);
function laadTalen(): Record<string, Record<string, Tekst>> {
  const window: { TALEN?: Record<string, Record<string, Tekst>> } = {};
  for (const taal of ['nl', 'en']) runInNewContext(lees(`kit/teksten.${taal}.js`), { window });
  return window.TALEN!;
}

/** De bestanden die al helemaal uit de tekstbestanden lezen (stap 8: Thuis). */
const OMGEZET = ['src/handleiding.js', 'src/handleiding.html', 'src/praten.js', 'src/praten.html', 'src/naamgeven.js', 'src/losseapp.js', 'src/losseapp-delen.js', 'src/erbij.js', 'src/wiekaarten.js', 'src/losseapp.html', 'src/erbij.html', 'kit/tijdschuif.js', 'src/jehuis-stappen.js', 'src/inrichten-bewoners.js', 'src/thuis.js', 'src/thuis-kaarten.js', 'src/thuis.html', 'src/gevoel.js', 'src/basis.js', 'src/basis-meldingen.js', 'src/eigen.js', 'src/niemand.js', 'src/rondleiding.js', 'src/kamer.js', 'src/kamer.html', 'src/vandaag.js', 'src/vandaag.html', 'src/apparaten.js', 'src/apparaten.html', 'src/toevoegen.js', 'src/toevoegen.html', 'src/opbrengst.js', 'src/opbrengst.html', 'src/assistent.js', 'src/assistent.html', 'src/luisteren.js', 'src/jij.js', 'src/jij.html', 'src/instellingen.js', 'src/instellingen.html', 'src/groep.js', 'src/comfort.js', 'src/comfort.html', 'src/regeling.html', 'src/instellen.js', 'src/energie.js', 'src/energie.html', 'src/panelen.js', 'src/vermogens.js', 'src/melden.js', 'src/functies.js', 'src/belgeluid.js', 'src/nogmeten.js', 'src/functies.html', 'src/toegang.js', 'src/toegang.html', 'src/bewoners.js', 'src/bewoners.html', 'src/huismodel.js', 'src/stand.js', 'src/huis-kan.js', 'src/huis-kan.html', 'src/voortgang.html', 'src/indeling.html', 'src/warmte.js', 'src/inrichten.js', 'src/inrichten-huis.js', 'src/inrichten-klimaat.js', 'src/inrichten-energie.js', 'src/inrichten-voorstellen.js', 'src/inrichten-tekenen.js', 'src/inrichten.html', 'src/begin.js', 'src/begin.html', 'src/welkom.js', 'src/welkom.html', 'src/film.js', 'kit/nav.js', 'kit/sankey.js', 'kit/taal.js', 'kit/waaier.js', 'kit/huistekenen.js', 'src/jehuis.js', 'src/jehuis.html'];
/** Waar de code sleutels vraagt: wat omgezet is, en de tekening van het huis. */
const VRAGEN = [...OMGEZET, 'kit/huis.js', 'kit/huis-basis.js', 'kit/huis-kamers.js', 'kit/huis-buiten.js', 'kit/huis-tuin.js', 'kit/huis-route.js'];

/** Een script zonder commentaar, zodat een voorbeeld in de uitleg niet als sleutel telt. */
function zonderCommentaar(pad: string, code: string): string {
  if (!pad.endsWith('.js')) return code.replace(/<!--[\s\S]*?-->/g, '');
  const bron = ts.createSourceFile('x.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  return ts.createPrinter({ removeComments: true }).printFile(bron);
}

describe('de talen van de app (besluit 185)', () => {
  const talen = laadTalen();

  it('heeft in het Engels precies de sleutels van het Nederlands, met dezelfde plekken en vormen', () => {
    const nl = talen['nl']!;
    const en = talen['en']!;
    expect(Object.keys(en).sort()).toEqual(Object.keys(nl).sort());
    const plekken = (w: Tekst) => [...new Set([...JSON.stringify(typeof w === 'function' ? '' : w).matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
    for (const k of Object.keys(nl)) {
      const a = nl[k]!;
      const b = en[k]!;
      expect(typeof b, k).toBe(typeof a);
      if (typeof a === 'object') expect(Object.keys(b as object).sort(), k).toEqual(Object.keys(a).sort());
      expect(plekken(b), k).toEqual(plekken(a));
    }
  });

  /** De sleutels uit de verwijslijst van taal.js: hun tekst staat onder een andere sleutel (besluit 352). */
  function verwijzingen(): Map<string, { doel: string; hoofd: boolean }> {
    const window: { TALEN: typeof talen; taal?: { zelfde: Record<string, string[]> } } = { TALEN: talen };
    runInNewContext(lees('kit/taal.js'), { window, Intl, console });
    const uit = new Map<string, { doel: string; hoofd: boolean }>();
    for (const [doel, lijst] of Object.entries(window.taal!.zelfde)) for (const k of lijst) uit.set(k.replace(/^\^/, ''), { doel, hoofd: k.startsWith('^') });
    return uit;
  }

  it('verwijst alleen naar wat er staat, en zet elke tekst maar één keer in een taalbestand', () => {
    const v = verwijzingen();
    for (const [k, { doel, hoofd }] of v) {
      for (const taal of ['nl', 'en']) {
        expect(talen[taal]![doel], `${k} → ${doel}`).toBeDefined();
        expect(talen[taal]![k], `${k} staat ook zelf in ${taal}`).toBeUndefined();
        if (hoofd) expect(typeof talen[taal]![doel], k).toBe('string');
      }
      expect(v.has(doel), `${doel} verwijst zelf ook`).toBe(false);
    }
  });

  it('geeft via de lijst dezelfde tekst, met een hoofdletter waar dat moet', () => {
    const window: { TALEN: typeof talen; taal?: { t: (k: string) => string; heeft: (k: string) => boolean } } = { TALEN: talen };
    runInNewContext(lees('kit/taal.js'), { window, Intl, console });
    const v = [...verwijzingen()];
    const [k, { doel, hoofd }] = v.find(([, x]) => x.hoofd && /^[a-z]/.test(String(talen['nl']![x.doel])))!;
    expect(hoofd).toBe(true);
    const tekst = String(talen['nl']![doel]);
    expect(window.taal!.t(k)).toBe(tekst.charAt(0).toUpperCase() + tekst.slice(1));
    expect(window.taal!.heeft(k)).toBe(true);
    expect(window.taal!.heeft('bestaat.niet')).toBe(false);
  });

  it('heeft een tekst voor elke sleutel die de app vraagt', () => {
    const nl = { ...talen['nl']!, ...Object.fromEntries([...verwijzingen().keys()].map((k) => [k, ''])) };
    const soorten = new Set(Object.keys(nl).map((k) => k.split('.')[0]!));
    const ontbreekt: string[] = [];
    for (const pad of VRAGEN) {
      const code = zonderCommentaar(pad, lees(pad));
      // t('…'), vet('…') en taal.html('…'), en in de HTML data-t="…" en data-t-…="…".
      for (const m of code.matchAll(/(?:\bt|\bvet|\.html|global\.t\??\.?)\(\s*'([a-zA-Z_]+\.[a-zA-Z_.]+)'/g)) if (!(m[1]! in nl)) ontbreekt.push(`${pad}: ${m[1]}`);
      for (const m of code.matchAll(/'([a-z]+\.[a-zA-Z_]+(?:\.[a-zA-Z_]+)*)'/g)) {
        // Een sleutel in een ternary, zoals t(x ? 'a.b' : 'a.c'): ook die moet er zijn.
        if (soorten.has(m[1]!.split('.')[0]!) && !/\.(html|js)$/.test(m[1]!) && !(m[1]! in nl)) ontbreekt.push(`${pad}: ${m[1]}`);
      }
      // Een sleutel met een stuk erin, zoals t(`thuis.stand.${id}`): er moet er minstens één met dat begin zijn.
      for (const m of code.matchAll(/t\(`([a-zA-Z_.]+)\$\{/g)) if (!Object.keys(nl).some((k) => k.startsWith(m[1]!))) ontbreekt.push(`${pad}: ${m[1]}…`);
      for (const m of code.matchAll(/data-t(?:-[a-z-]+)?="([^"]+)"/g)) if (!(m[1]! in nl)) ontbreekt.push(`${pad}: ${m[1]}`);
    }
    expect(ontbreekt).toEqual([]);
  });

  it('heeft geen losse Nederlandse tekst meer in wat al omgezet is', () => {
    const los = OMGEZET.flatMap((pad) => losInBestand(pad, lees(pad)).map((l) => `${pad}:${l.regel}: ${l.tekst}`));
    expect(los).toEqual([]);
  });

  it('vindt Nederlands, en laat code met rust', () => {
    expect(nederlands('Nog geen metingen van vandaag.')).toHaveLength(1);
    expect(nederlands('<button aria-label="Sluiten">×</button>')).toHaveLength(1);
    expect(nederlands('Klaar')).toHaveLength(1);
    expect(nederlands('No measurements yet today.')).toEqual([]);
    expect(nederlands('[data-weer]')).toEqual([]);
    expect(nederlands('api/vandaag')).toEqual([]);
    expect(nederlands('thuis.vandaag.geen')).toEqual([]);
    expect(nederlands(' kW')).toEqual([]);
    expect(nederlands('" data-gevoel-tik="')).toEqual([]);
    expect(nederlands('<b data-t-aria-label="thuis.uitleg">')).toEqual([]);
  });

  it('kiest de taal van de pagina uit ?taal= of de kop x-taal, en anders Nederlands', () => {
    expect(taalVan('en')).toBe('en');
    expect(taalVan(['en', 'nl'])).toBe('en');
    expect(taalVan('fr')).toBe('nl');
    expect(taalVan(undefined)).toBe('nl');
  });
});

describe('de taal die de app vanzelf kiest', () => {
  function kies(taal: string | undefined, talen: string[] = []): string {
    const window: Record<string, unknown> = {
      TALEN: { nl: {}, en: {} },
      navigator: taal == null && !talen.length ? undefined : { language: taal, languages: talen },
    };
    window.parent = window;
    runInNewContext(lees('kit/taal.js'), { window, self: window, globalThis: window });
    return (window.taal as { code: string }).code;
  }

  it('geeft Belgen met Nederlands Nederlands, en wie alleen Frans of Duits spreekt Engels', () => {
    expect(kies('nl-BE', ['nl-BE', 'fr-BE'])).toBe('nl');
    expect(kies('fr-BE', ['fr-BE', 'nl-BE'])).toBe('nl');
    expect(kies('fr-BE', ['fr-BE', 'fr'])).toBe('en');
    expect(kies('de-DE', ['de-DE'])).toBe('en');
    expect(kies('en-GB', ['en-GB'])).toBe('en');
    expect(kies(undefined)).toBe('nl');
  });
});

/*
 * Eén taal laden (23 november 2026): kit/teksten.js kiest de taal en laadt alleen die; taal.js kiest zelf ook (voor de
 * schetsen, zonder dat script). De twee moeten altijd hetzelfde kiezen, anders laadt de pagina de verkeerde teksten.
 */
describe('alleen de teksten van de gekozen taal', () => {
  type Omgeving = { bewaard?: string | null; taal?: string; talen?: string[]; ha?: string };
  function venster(o: Omgeving): Record<string, unknown> {
    const window: Record<string, unknown> = {
      localStorage: { getItem: (k: string) => (k === 'sc-taal' ? (o.bewaard ?? null) : null) },
      navigator: o.taal == null && !o.talen?.length ? undefined : { language: o.taal, languages: o.talen ?? [] },
    };
    window.parent = o.ha ? { document: { querySelector: () => ({ hass: { language: o.ha } }) } } : window;
    return window;
  }
  function lader(o: Omgeving): { code: string; src: string } {
    const window = venster(o);
    let src = '';
    window.document = { write: (s: string) => (src = /src="([^"]+)"/.exec(s)?.[1] ?? '') };
    runInNewContext(lees('kit/teksten.js'), { window, self: window, globalThis: window });
    return { code: window.TAAL_GELADEN as string, src };
  }
  function taalJs(o: Omgeving): string {
    const window = { ...venster(o), TALEN: { nl: {}, en: {} } };
    runInNewContext(lees('kit/taal.js'), { window, self: window, globalThis: window });
    return (window as unknown as { taal: { code: string } }).taal.code;
  }

  it('kiest hetzelfde als taal.js en laadt alleen dat bestand', () => {
    const gevallen: Omgeving[] = [
      { bewaard: 'en', taal: 'nl-NL', talen: ['nl-NL'] },
      { bewaard: 'nl', taal: 'en-GB', talen: ['en-GB'] },
      { bewaard: 'fr', taal: 'nl-BE', talen: ['nl-BE'] },
      { taal: 'en-US', talen: ['en-US'] },
      { taal: 'de-DE', talen: ['de-DE'] },
      { taal: 'fr-BE', talen: ['fr-BE', 'nl-BE'] },
      { ha: 'en', taal: 'nl-NL', talen: ['nl-NL'] },
      {},
    ];
    for (const o of gevallen) {
      const { code, src } = lader(o);
      expect(code, JSON.stringify(o)).toBe(taalJs(o));
      expect(src, JSON.stringify(o)).toBe(`kit/teksten.${code}.js`);
    }
  });

  it('laat taal.js de keuze van de lader volgen, en houdt Nederlands en Engels te kiezen', () => {
    const window = { ...venster({ taal: 'nl-NL', talen: ['nl-NL'] }), TALEN: { en: {} }, TAAL_GELADEN: 'en' };
    runInNewContext(lees('kit/taal.js'), { window, self: window, globalThis: window });
    const taal = (window as unknown as { taal: { code: string; talen: string[] } }).taal;
    expect(taal.code).toBe('en');
    expect(taal.talen).toEqual(['nl', 'en']);
  });

  it('laadt op elke pagina van de app de lader, en niet meer beide talen', () => {
    for (const pagina of readdirSync(`${FRONTEND}src`).filter((n) => n.endsWith('.html'))) {
      const html = lees(`src/${pagina}`);
      expect(html, pagina).not.toMatch(/kit\/teksten\.(nl|en)\.js/);
      if (/kit\/taal\.js/.test(html)) expect(html.indexOf('kit/teksten.js'), pagina).toBeGreaterThan(-1);
    }
  });
});
