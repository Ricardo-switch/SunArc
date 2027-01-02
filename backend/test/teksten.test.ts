/*
 * Teksten voor elk huis (besluit 131). SunArc wordt openbaar (besluit
 * 118); wat de app zegt, moet kloppen in elk huis, niet alleen in het huis
 * waar het gemaakt is. Deze test leest de pagina's van de weergave, zonder
 * commentaar, en zoekt woorden die over één installatie gaan: de NAS, de
 * namen van omgevingsvariabelen, de manier van uitrollen, of namen uit dat
 * ene huis. De oude proefomgeving (index.html en app.js) is De motor geworden
 * (besluit 337) en telt nu gewoon mee.
 */
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { controleerZin } from '../src/web/taalmodel.js';

const MAP = new URL('../../frontend/src/', import.meta.url);
const NIET: string[] = [];
const WOORDEN: readonly [RegExp, string][] = [
  [/\bNAS\b/, 'de NAS: niet elk huis draait op een NAS'],
  [/HEMS_[A-Z]/, 'een omgevingsvariabele: dat is iets voor wie installeert'],
  // Tailscale mag sinds besluit 160: de eigen poort van de add-on gaat in elk huis via Tailscale.
  [/\bdeploy\b|\bDocker\b/i, 'hoe het bij één huis uitgerold wordt'],
  [/\bSynology\b/, 'een merk alsof iedereen het heeft'],
  [/Cornelissen|Matts|Daan/, 'een naam uit één huis'],
];

/** Zonder commentaar: daar mag uitgelegd worden hoe het hier zit. */
function zonderCommentaar(tekst: string): string {
  return tekst
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/[^:'"`]\/\/ .*$/gm, '');
}

describe('teksten voor elk huis (besluit 131)', () => {
  it('noemt in de app geen NAS, geen omgevingsvariabelen en geen namen uit één huis', async () => {
    const bestanden = (await readdir(MAP)).filter((f) => /\.(js|html)$/.test(f) && !NIET.includes(f));
    expect(bestanden.length).toBeGreaterThan(10);
    const fout: string[] = [];
    for (const f of bestanden) {
      const tekst = zonderCommentaar(await readFile(new URL(f, MAP), 'utf-8'));
      for (const [woord, waarom] of WOORDEN) {
        const m = woord.exec(tekst);
        if (m) fout.push(`${f}: "${tekst.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}" — ${waarom}`);
      }
    }
    expect(fout).toEqual([]);
  });
});

/*
 * Altijd verwarm, verwarmt of verwarmen (15 oktober en 1 november 2026, twee
 * keer gezegd): nooit het kale werkwoord, ook niet "warmt op" of "op warm". In
 * alles wat iemand leest: de app, de dienst, de uitleg in Home Assistant, de
 * pagina's op GitHub en de schetsen. "Te warm" en "warm water" mogen gewoon, en
 * wat de assistent moet verstaan ("maak het warmer", "opwarmen") ook.
 */
const KAAL_WERKWOORD = /\b[Ww]arm(?:t|en|de|den)\b|\b[Oo]p warm\b(?![a-zë])|\bopwarmt\b/;
const OVERAL = ['README.md', 'README.nl.md', 'STAND.md', 'DECISIONS.md', 'addon/DOCS.md', 'addon/CHANGELOG.md', 'frontend/kit', 'frontend/src', 'backend/src', 'backend/test', 'design/app2'];

async function allesIn(pad: string): Promise<string[]> {
  try {
    const items = await readdir(new URL(`../../${pad}`, import.meta.url), { withFileTypes: true });
    const lijst = await Promise.all(items.map(async (i) => (i.isDirectory() ? allesIn(`${pad}/${i.name}`) : /\.(md|js|ts|html|css)$/.test(i.name) ? [`${pad}/${i.name}`] : [])));
    return lijst.flat();
  } catch {
    return [pad];
  }
}

describe('verwarmen, nooit het kale werkwoord', () => {
  it('weigert "warmt" en "ik warm": het is verwarmen (besluit 453)', () => {
    for (const t of ['Ik warm de wasruimte even voor, want daar is het fris.', 'De airco warmt de wasruimte.', 'Ik ben de wasruimte aan het opwarmen.', 'We warmen de wasruimte.', 'De wasruimte wordt voorgewarmd.', 'Ik warm.']) expect(controleerZin(t, { antwoord: '', feiten: [] }), t).toBeNull();
    for (const t of ['De airco verwarmt de wasruimte.', 'Ik ga de wasruimte verwarmen.', 'Het is warm in de wasruimte.', 'De warmte blijft hangen.', 'De wasruimte is lekker warm.']) expect(controleerZin(t, { antwoord: '', feiten: [] }), t).toBe(t);
  });

  it('zegt nergens warmt, warmen, warmde of op warm', async () => {
    // Deze test zelf noemt de woorden in zijn uitleg.
    const bestanden = (await Promise.all(OVERAL.map(allesIn))).flat().filter((f) => !f.endsWith('teksten.test.ts'));
    expect(bestanden.length).toBeGreaterThan(100);
    const fout: string[] = [];
    for (const f of bestanden) {
      const tekst = await readFile(new URL(`../../${f}`, import.meta.url), 'utf-8');
      const m = KAAL_WERKWOORD.exec(tekst);
      if (m) fout.push(`${f}: "${tekst.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}"`);
    }
    expect(fout).toEqual([]);
  });
});

/*
 * Salderen alleen nog bij gegevens van 2026 en eerder (besluit 334): de app
 * vraagt er niet naar en legt het niet uit. Het woord staat alleen nog in de
 * zinnen van de dienst bij teruglevering tot 2027, en daar staat 2027 bij.
 */
const SALDEREN = /salder|net.meter/i;

describe('salderen alleen bij gegevens tot 2027 (besluit 334)', () => {
  it('noemt in de teksten van de app geen salderen en geen "vanaf 2027"', async () => {
    for (const f of ['frontend/kit/teksten.nl.js', 'frontend/kit/teksten.en.js']) {
      const regels = (await readFile(new URL(`../../${f}`, import.meta.url), 'utf-8')).split('\n').filter((r) => /^\s+'[^']+':/.test(r));
      expect(regels.length).toBeGreaterThan(1000);
      expect(regels.filter((r) => SALDEREN.test(r) || /vanaf 2027|from 2027/i.test(r))).toEqual([]);
    }
  });

  it('noemt het in de dienst alleen met 2027 erbij', async () => {
    for (const f of ['backend/src/taal/nl.ts', 'backend/src/taal/en.ts']) {
      const regels = (await readFile(new URL(`../../${f}`, import.meta.url), 'utf-8')).split('\n').filter((r) => SALDEREN.test(r));
      expect(regels.length).toBe(3);
      expect(regels.filter((r) => !/tot 2027|until 2027/.test(r))).toEqual([]);
    }
  });
});

/*
 * De toon (besluit 350): de app spreekt niet als "ik". Dat mag alleen de assistent (assistent.*, luisteren.*),
 * en een knop of keuze waarin de bewoner zelf spreekt ("Weet ik niet", "Ik woon hier"). Puntkomma's en uitleg
 * na een dubbele punt krijgen een plafond dat alleen omlaag mag: wie er een weghaalt, zet het getal lager.
 */
const BEWONER_ZEGT = new Set(['voorbeeld.terug', 'melden.soort.snap', 'hulp.snap', 'begin.backup', 'begin.backup', 'welkom.ikWoon', 'welkom.opBezoek', 'witgoed.hoeKlaarzetten', 'daken.achter.nakijken', 'daken.kk.ja']);
const PUNTKOMMA = 97;
const DUBBELE_PUNT = 162;

describe('de toon van de teksten (besluit 350)', async () => {
  const bron = await readFile(new URL('../../frontend/kit/teksten.nl.js', import.meta.url), 'utf-8');
  const teksten = [...bron.matchAll(/^ {2}'([^']+)': (.*),$/gm)].map((m) => [m[1]!, m[2]!] as const);

  it('zegt geen ik, behalve de assistent en de bewoner zelf', () => {
    expect(teksten.length).toBeGreaterThan(1000);
    const ik = teksten.filter(([k, v]) => /(^|[^\p{L}])(ik|mij|mijn)([^\p{L}]|$)/iu.test(v) && !/^(assistent|luisteren)\./.test(k) && !BEWONER_ZEGT.has(k) && !/^'weet ik niet'$/i.test(v));
    expect(ik.map(([k]) => k)).toEqual([]);
  });

  it('heeft niet meer puntkomma’s en dubbele punten dan het plafond', () => {
    expect(teksten.filter(([, v]) => v.includes(';')).length).toBeLessThanOrEqual(PUNTKOMMA);
    expect(teksten.filter(([, v]) => /: [a-zà-ÿ]/.test(v)).length).toBeLessThanOrEqual(DUBBELE_PUNT);
  });
});

/*
 * De zinnen van de dienst staan in de taalbestanden (besluit 344 en 353): geen keuze meer tussen Nederlands en
 * Engels midden in de code, zoals `nl ? 'Klaar.' : 'Done.'`. Wat de taal zelf bepaalt (een bewaarde Engelse
 * naam, een tabel die de taal omzet, de uitspraak, de opdracht aan het taalmodel) mag nog wel naar `lang` kijken.
 */
describe('de zinnen van de dienst (besluit 353)', async () => {
  const SRC = new URL('../src/', import.meta.url);
  const bestanden = (await readdir(SRC, { recursive: true })).filter((f) => f.endsWith('.ts') && !f.replace(/\\/g, '/').startsWith('taal/'));
  it('kiest nergens in de code zelf tussen een Nederlandse en een Engelse zin', async () => {
    const fout: string[] = [];
    for (const f of bestanden) {
      const code = zonderCommentaar(await readFile(new URL(f.replace(/\\/g, '/'), SRC), 'utf-8'));
      for (const [i, regel] of code.split('\n').entries()) {
        if (/\bnl \?\s*[`'"]|\bnl\(lang\) \?|lang === 'nl'\s*\?\s*[`'"]|lang === 'en'\s*\?\s*[`'"]/.test(regel)) fout.push(`${f}:${i + 1}: ${regel.trim().slice(0, 100)}`);
      }
    }
    expect(fout).toEqual([]);
  });
});

/*
 * Hoeveel teksten de app heeft (kwaliteitsronde 3, punt 52, keuze 5): hooguit
 * 5.000 per taal, in beide talen dezelfde. Wie er een toevoegt boven de grens,
 * haalt eerst een tekst weg die niet meer nodig is. Een tekst die nergens meer
 * gebruikt wordt, valt ook op: letterlijk, of met een voorvoegsel in een
 * sjabloon (zoals `gp.d${d}`).
 *
 * Tijdelijk 5.040 (besluit 396): de nieuwe rondleiding en het blad Vernieuwd kwamen erbij, 22 dubbele teksten gingen
 * weg. Een opruimronde haalt hem weer onder 5.000.
 *
 * 5.048 (besluit 398): 16 teksten die in het Nederlands gelijk waren en in het Engels hetzelfde betekenden, zijn één
 * geworden. Wat nog dubbel is, wordt met een variabele opgebouwd; onder 5.000 vraagt een kortere Vernieuwd.
 *
 * 5.065 (besluit 399): Je huis na het proefhuis in Lent, 28 nieuwe teksten, waarvan 11 een bestaande tekst werden.
 * 5.069 (besluit 400): de vraag of het dak uitsteekt, vier teksten.
 * 5.076 (besluit 401): een scherm toevoegen bij Bewoners, en een gast een scherm maken, zeven teksten.
 * 5.079 (besluit 402): een account uit Home Assistant als scherm kiezen, drie teksten.
 * 5.119 (besluit 403): de soort Sensoren bij Apparaten, een sensor op een deur of raam in Je huis en een lampgroep
 * als één lamp of apart; 40 teksten, waarvan 13 een bestaande tekst werden.
 * 5.126 (besluit 405): Vandaag als warmtelinten liet 38 oude teksten weg voor evenveel nieuwe; Zo klopte de
 * verwachting verhuisde naar een blad bij Energie, zeven teksten.
 * 5.131 (besluit 406): een kamer met alleen een meter op Vandaag, en verwarming zoals gewoonlijk; vijf teksten.
 * 5.134 (besluit 406): een regel onder de linten die zegt wat elke kleur is, drie teksten.
 * 5.137 (besluit 409): Je meldingen in het blad Meld een probleem, acht nieuwe teksten; twee gingen weg.
 * 5.140 (besluit 421): een nacht waarin de auto laadde, bij Sluipverbruik; drie teksten.
 * 5.267 (besluit 423 t/m 430): Je huis stap voor stap, CO2, meer deurbellen, het geluid van de bel, wat er bij Energie nog komt en het voorbeeldhuis; 127 teksten.
 * 5.278 (besluit 431): het menu op de telefoon, twaalf teksten.
 * 5.332 (besluit 432): verwarmen in een ruimte buiten, het blad, Vandaag en Klimaat; 54 teksten.
 * 5.450 (besluit 433 en 434): Wie woont hier legt uit wat een bewoner, een scherm en een gast is, en een gehoorde zin
 * verbeteren; 118 teksten.
 * 5.460 (besluit 435): het blad achter de klok op Thuis, je dag; 9 teksten.
 * 5.466: een verwarmde kamer die in Home Assistant bij Buiten staat, en lege kamers in één keer klaarzetten; 6 teksten.
 * 5.511 (besluit 436): een plattegrond onder je tekening om over te trekken; 45 teksten.
 * 5.518 (besluit 439 en 440): het geluid in het blad met meldingen, ook op de telefoon, en terug naar het schema; 7 teksten.
 * 5.678 (besluit 441): SunArc op je telefoon stap voor stap, en iemand toevoegen in vier stappen; 160 teksten erbij.
 * 5.714 (besluit 443): SunArc Link vanuit de bel, op een eigen server en bij Versie; 36 teksten.
 * 5.941 (besluit 444): de handleiding als eigen pagina met 29 nieuwe stukken van drie teksten, Praten met je huis in
 * stappen, de zijbalk die openschuift, en een eigen naam voor een apparaat; 227 teksten.
 * 5.948 (besluit 447): het vermogen van elektrische verwarming bij Meten en regeling, met een stuk in de handleiding;
 * 12 teksten erbij, 5 van het oude formulier weg.
 * 5.967 (besluit 449): een eigen stroommeter koppelen, wat hij nu meet en wat hij leerde; 19 teksten.
 * 5.980 (besluit 450): wat de verwarming in een ruimte buiten vraagt, en of je hoofdzekering dat aankan; 13 teksten.
 * 6.128 (besluit 451): Klimaat › Wie regelt, met de proef, de uitval en twee stukken handleiding, Extra warm, en wat
 * de app zegt in een kamer die SunArc regelt; 148 teksten.
 * 6.158 (besluit 454): wat een airco vraagt en hoeveel hoger hij staat, en SunArc Link dat te oud is; 30 teksten.
 * 6.161 (besluit 455): wat een kamer nog nodig heeft, in het blad op Thuis; 3 teksten.
 * 6.172: SunArc mag nu regelen in het blad Vernieuwd; 11 teksten.
 * 6.181 (besluit 457): de dag van een kamer, waarmee hij voorverwarmt, de ruimte op zon en Weer automatisch; 9 teksten.
 */
const GRENS = 6_181;

async function sleutels(taal: string): Promise<string[]> {
  const bron = await readFile(new URL(`../../frontend/kit/teksten.${taal}.js`, import.meta.url), 'utf-8');
  return [...bron.matchAll(/^ {2}'([^']+)': /gm)].map((m) => m[1]!);
}

async function code(): Promise<string> {
  const uit: string[] = [];
  const loop = async (pad: string) => {
    for (const item of await readdir(new URL(`../../${pad}`, import.meta.url), { withFileTypes: true })) {
      if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
      const deel = `${pad}/${item.name}`;
      if (item.isDirectory()) await loop(deel);
      else if (/\.(js|html|ts|mjs)$/.test(item.name) && !/teksten\.[a-z]{2}\.js$/.test(item.name)) uit.push(await readFile(new URL(`../../${deel}`, import.meta.url), 'utf-8'));
    }
  };
  for (const pad of ['frontend/src', 'frontend/kit', 'backend/src']) await loop(pad);
  return uit.join('\n');
}

describe('hoeveel teksten (punt 52)', () => {
  it(`heeft hooguit ${GRENS} teksten per taal, in beide talen dezelfde`, async () => {
    const nl = await sleutels('nl');
    const en = await sleutels('en');
    expect(nl.length).toBeLessThanOrEqual(GRENS);
    expect([...en].sort()).toEqual([...nl].sort());
  });

  it('gebruikt elke tekst ergens, letterlijk of met een voorvoegsel', async () => {
    const alles = await code();
    const voorvoegsel = (k: string) => {
      // Met een getal erachter, zoals `gp.d${d}` of `functies.luister.stand${n}`.
      if (/\d$/.test(k) && alles.includes(`${k.replace(/\d+$/, '')}\${`)) return true;
      const delen = k.split('.');
      for (let i = delen.length - 1; i > 0; i--) {
        const v = `${delen.slice(0, i).join('.')}.`;
        if (alles.includes(`\`${v}\${`) || alles.includes(`'${v}' +`) || alles.includes(`${v}\${`)) return true;
      }
      return false;
    };
    const los = (await sleutels('nl')).filter((k) => !alles.includes(k) && !voorvoegsel(k));
    expect(los).toEqual([]);
  }, 30_000);
});
