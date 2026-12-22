/*
 * Wat naar buiten gaat (kwaliteitsronde 3, F1). README, README.nl en de uitleg
 * van de add-on beloven precies wat de dienst van internet haalt. Er stond
 * "alleen het weerbericht", terwijl Je huis ook kaarten ophaalt. Deze test
 * zoekt elk vast adres op internet in de dienst en eist dat de belofte die
 * dienst noemt: een nieuw adres zonder nieuwe zin laat hem falen.
 */
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

/** Elk adres dat de dienst zelf vraagt, met de naam die de belofte moet noemen. */
const DIENSTEN: Readonly<Record<string, string>> = {
  'api.open-meteo.com': 'Open-Meteo',
  'overpass-api.de': 'OpenStreetMap',
  // Dezelfde kaart op een andere computer, als de eerste niet antwoordt.
  'overpass.private.coffee': 'OpenStreetMap',
  'api.pdok.nl': 'PDOK',
  '3dbag.fsn1.your-objectstorage.com': '3D BAG',
  // De voorstappen van het wekwoord, één keer bij de eerste start (besluit 398).
  'github.com': 'openWakeWord',
};
const BELOFTES = ['README.md', 'README.nl.md', 'addon/DOCS.md'];

async function bronnen(pad: string): Promise<string[]> {
  const items = await readdir(new URL(`../src/${pad}`, import.meta.url), { withFileTypes: true });
  const lijst = await Promise.all(items.map(async (i) => (i.isDirectory() ? bronnen(`${pad}${i.name}/`) : i.name.endsWith('.ts') ? [`${pad}${i.name}`] : [])));
  return lijst.flat();
}

describe('wat naar buiten gaat, staat in de belofte (F1)', () => {
  it('kent elk vast adres op internet in de dienst', async () => {
    const gevonden = new Set<string>();
    for (const f of await bronnen('')) {
      const tekst = await readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');
      // Alleen een adres tussen gewone aanhalingstekens: een sjabloon met ${…} is het eigen adres van de pagina.
      // Een naam zonder punt (homeassistant, supervisor, localhost) is in huis.
      for (const m of tekst.matchAll(/['"]https?:\/\/([a-z0-9.-]+)/gi)) if (m[1]!.includes('.')) gevonden.add(m[1]!.toLowerCase());
    }
    expect([...gevonden].sort()).toEqual(Object.keys(DIENSTEN).sort());
  });

  it.each(BELOFTES)('%s noemt elke dienst en belooft niet meer "alleen het weerbericht"', async (pad) => {
    const tekst = await readFile(new URL(`../../${pad}`, import.meta.url), 'utf8');
    for (const naam of Object.values(DIENSTEN)) expect(tekst, `${pad} noemt ${naam} niet`).toContain(naam);
    expect(tekst).not.toMatch(/alleen het weerbericht|only the weather forecast/i);
    // Wat je zelf kiest (F16): een taalmodel of spraak in de cloud krijgt je vraag of je stem.
    expect(tekst, `${pad} noemt het taalmodel in de cloud niet`).toMatch(/taalmodel in de cloud|cloud language model/);
    expect(tekst, `${pad} noemt spraak in de cloud niet`).toMatch(/spraakdienst in de cloud|cloud speech service/);
  });
});
