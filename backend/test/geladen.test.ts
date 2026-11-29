/**
 * Wat met de hand of op zon liep, staat na een herstart in een bestand. Wie
 * tijdens het lezen iets vraagt, mag geen lege lijst zien: dan zou het terugplan
 * (besluit 363) volledig lijken, en kan bewaren de lijst wissen.
 */

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { STEKKER_BESTAND, Stekkerhand } from '../src/web/stekkerhand.js';
import { STEKKERZON_BESTAND, StekkerZon } from '../src/web/stekkerzon.js';

const NU = 1_000_000_000_000;
const mappen: string[] = [];
const map = async () => {
  const m = await mkdtemp(join(tmpdir(), 'hems-geladen-'));
  mappen.push(m);
  return m;
};
afterEach(async () => {
  for (const m of mappen.splice(0)) await rm(m, { recursive: true, force: true });
});

describe('eerst lezen wat er bewaard was', () => {
  it('wacht mee als het lezen al bezig is, en bewaren wist niets', async () => {
    const m = await map();
    const oud = { id: 'oud', actuator: 'switch.oud', aan: true, was: false, totMs: NU + 3_600_000, sindsMs: NU };
    await writeFile(join(m, STEKKER_BESTAND), JSON.stringify({ versie: 1, terug: [oud] }));
    const s = new Stekkerhand({
      state: () => ({ state: 'off' }),
      schakel: async () => {},
      stekkers: () => [{ id: 'nieuw', naam: 'Nieuw', actuator: 'switch.nieuw', mag: true }],
      nu: () => NU,
      map: m,
    });
    const ronde = s.ronde();
    // Tegelijk: schakelen en bewaren, terwijl het bestand nog gelezen wordt.
    const zet = s.zet('nieuw', true, { duurMin: 60 });
    await s.klaar();
    expect(s.terugzetten.map((t) => t.id)).toContain('oud');
    await Promise.all([ronde, zet]);
    expect(s.terugzetten.map((t) => t.id).sort()).toEqual(['nieuw', 'oud']);
    const bewaard = JSON.parse(await readFile(join(m, STEKKER_BESTAND), 'utf8')) as { terug: { id: string }[] };
    expect(bewaard.terug.map((t) => t.id).sort()).toEqual(['nieuw', 'oud']);
  });

  it('weet na klaar() ook wat SunArc op zon aanzette', async () => {
    const m = await map();
    await writeFile(join(m, STEKKERZON_BESTAND), JSON.stringify({ versie: 1, eigen: { pomp: { actuator: 'switch.pomp', sinds: NU } }, rust: {} }));
    const s = new StekkerZon({ state: () => undefined, schakel: async () => {}, stekkers: () => [], opZon: () => new Set(), metDeHand: () => new Set(), aan: () => false, nu: () => NU, map: m });
    const besluit = s.opBesluit([]);
    await s.klaar();
    expect(s.eigen).toEqual(['switch.pomp']);
    await besluit;
  });
});
