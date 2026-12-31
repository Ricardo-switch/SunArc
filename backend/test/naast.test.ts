/*
 * Nieuwe gegevens naast de oude (Je huis, rapport 5.6): een oudere versie leest de indeling en de aansluiting, laat bij
 * bewaren weg wat hij niet kent, en de nieuwe versie zet dat daarna terug. Oud → nieuw → oud → nieuw, met een herstart
 * en een mislukte opslag ertussen; beide bestanden samen bewaard, of allebei niet.
 */

import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { afterEach, describe, expect, it } from 'vitest';

import { CONNECTION_FILE, ConnectionStore } from '../src/web/aansluiting.js';
import { LAYOUT_FILE, LayoutStore, NIEUW_IN_INDELING, type LayoutKnown } from '../src/web/layout.js';
import { naastPad, schrijfSamen } from '../src/web/naast.js';

const known: LayoutKnown = {
  deviceIds: new Set(['nest']),
  zoneIds: new Set(['woonkamer']),
  gevelIds: new Set(['voorgevel']),
};

const indeling = {
  versie: 1,
  etages: { bg: 'Beneden', e2: 'Zolder' },
  kamers: [
    { id: 'woonkamer', naam: 'Woonkamer', etage: 'bg', zones: [], regelzone: 'woonkamer', haGebied: 'woonkamer' },
    { id: 'hal', naam: 'Hal', etage: 'bg', zones: [], regelzone: null, haGebied: null },
  ],
  apparaten: { nest: { kamer: 'woonkamer', zone: null } },
  manier: 'zelf',
  etageHoogte: { bg: 2.6 },
  erfGrens: { bron: 'eigen', punten: [[-4, -4], [14, -4], [14, 10], [6, 10], [6, 20], [-4, 20]] },
};

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0)) await c();
});
async function dir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 'hems-naast-'));
  cleanups.push(() => rm(d, { recursive: true, force: true }));
  return d;
}

/** Wat een oudere versie doet: lezen, iets veranderen dat hij kent, en bewaren zonder wat hij niet kent. */
async function oudeVersie(pad: string, pas: (j: Record<string, unknown>) => void, weg: (j: Record<string, unknown>) => void): Promise<void> {
  const j = JSON.parse(await readFile(pad, 'utf-8')) as Record<string, unknown>;
  weg(j);
  pas(j);
  await writeFile(pad, `${JSON.stringify(j, null, 2)}\n`, 'utf-8');
}

describe('nieuwe gegevens naast de oude (rapport 5.6)', () => {
  it('houdt de indeling heel van oud naar nieuw naar oud naar nieuw, met een herstart en een mislukte opslag', async () => {
    const d = await dir();
    const pad = join(d, LAYOUT_FILE);
    const nieuw = () => new LayoutStore({ logDir: d, known: () => known });
    const zonderNieuw = (j: Record<string, unknown>) => {
      for (const n of NIEUW_IN_INDELING) delete j[n];
    };

    // Nieuw bewaart: alles in het bestand, de nieuwe velden ook ernaast.
    expect((await nieuw().save(indeling)).ok).toBe(true);
    expect(JSON.parse(await readFile(naastPad(pad), 'utf-8'))).toMatchObject({ versie: 1, velden: { manier: 'zelf', etageHoogte: { bg: 2.6 } } });

    // Oud: de hal heet nu Gang; manier en etagehoogte vallen weg.
    await oudeVersie(pad, (j) => ((j['kamers'] as { naam: string }[])[1]!.naam = 'Gang'), zonderNieuw);
    expect(JSON.parse(await readFile(pad, 'utf-8'))).not.toHaveProperty('manier');

    // Nieuw na een herstart: wat oud veranderde blijft, wat oud niet kende komt terug.
    const a = await nieuw().load();
    expect(a?.kamers[1]?.naam).toBe('Gang');
    expect(a).toMatchObject({ manier: 'zelf', etageHoogte: { bg: 2.6 }, erfGrens: indeling.erfGrens });

    // Nieuw bewaart een andere manier, daarna weer oud, en weer nieuw.
    const s = nieuw();
    await s.load();
    expect((await s.save({ ...s.current, manier: 'standaard' })).ok).toBe(true);
    await oudeVersie(pad, (j) => ((j['kamers'] as { naam: string }[])[0]!.naam = 'Kamer'), zonderNieuw);
    const b = await nieuw().load();
    expect(b?.kamers.map((k) => k.naam)).toEqual(['Kamer', 'Gang']);
    expect(b).toMatchObject({ manier: 'standaard', etageHoogte: { bg: 2.6 } });

    // Wat nieuw zelf weghaalde, komt na oud niet terug.
    const c = nieuw();
    await c.load();
    const { etageHoogte: _weg, ...zonderHoogte } = c.current!;
    expect((await c.save(zonderHoogte)).ok).toBe(true);
    await oudeVersie(pad, () => {}, zonderNieuw);
    expect(await nieuw().load()).not.toHaveProperty('etageHoogte');

    // Een mislukte opslag (het bestand ernaast kan niet geschreven worden): beide bestanden blijven zoals ze waren.
    const voor = [await readFile(pad, 'utf-8'), await readFile(naastPad(pad), 'utf-8')];
    await mkdir(`${naastPad(pad)}.nieuw`);
    const e = nieuw();
    await e.load();
    await expect(e.save({ ...e.current, manier: 'kaart' })).rejects.toThrow();
    expect([await readFile(pad, 'utf-8'), await readFile(naastPad(pad), 'utf-8')]).toEqual(voor);
    await rm(`${naastPad(pad)}.nieuw`, { recursive: true });
    expect(await nieuw().load()).toMatchObject({ manier: 'standaard' });
  });

  it('bewaart ook als twee schermen precies tegelijk opslaan, en de laatste blijft', async () => {
    const map = await mkdtemp(join(tmpdir(), 'hems-naast-'));
    try {
      const pad = join(map, 'indeling.json');
      await Promise.all(Array.from({ length: 12 }, (_, i) => schrijfSamen(pad, `{"n":${i}}`, { n: i })));
      expect(JSON.parse(await readFile(pad, 'utf-8'))).toEqual({ n: 11 });
      expect(JSON.parse(await readFile(naastPad(pad), 'utf-8'))).toMatchObject({ velden: { n: 11 } });
      // Een beurt die mislukt, houdt de volgende niet tegen.
      const los = join(map, 'nog-niet', 'indeling.json');
      await expect(schrijfSamen(los, '{}', {})).rejects.toThrow();
      await mkdir(join(map, 'nog-niet'));
      await schrijfSamen(los, '{"n":1}', {});
      expect(JSON.parse(await readFile(los, 'utf-8'))).toEqual({ n: 1 });
    } finally {
      await rm(map, { recursive: true, force: true });
    }
  });

  it('houdt de vleugel en de serre van een gebouw heel, ook als een oudere versie de aansluiting bewaarde', async () => {
    const d = await dir();
    const pad = join(d, CONNECTION_FILE);
    const gebouwen = [
      { id: 'huis', soort: 'hoofdhuis', bron: 'bewoner', omtrek: [[0, 0], [10, 0], [10, 8], [0, 8]], dakvorm: 'zadel', nokDeg: 90 },
      { id: 'vleugel', soort: 'uitbouw', bron: 'bewoner', omtrek: [[3, 8], [7, 8], [7, 12], [3, 12]], dakvorm: 'zadel', nokDeg: 0, vleugel: true },
      { id: 'serre', soort: 'uitbouw', bron: 'bewoner', omtrek: [[0, -3], [3, -3], [3, 0], [0, 0]], dakvorm: 'plat', nokDeg: 0, serre: true },
    ];
    await writeFile(pad, `${JSON.stringify({ versie: 1, daken: { vlakken: [], voorgevelDeg: 180, omvormerW: null, gebouwen } }, null, 2)}\n`, 'utf-8');
    // Nieuw leest en bewaart: de velden ook ernaast.
    const s = new ConnectionStore(d);
    const nu = await s.load();
    expect(nu?.daken?.gebouwen?.find((g) => g.id === 'vleugel')).toMatchObject({ vleugel: true });
    await s.save(nu!);
    expect(JSON.parse(await readFile(naastPad(pad), 'utf-8'))).toMatchObject({ velden: { gebouwen: { vleugel: { vleugel: true }, serre: { serre: true } } } });

    // Oud: kent vleugel en serre niet, en geeft het huis een ander dak.
    await oudeVersie(
      pad,
      (j) => ((j['daken'] as { gebouwen: { dakvorm: string }[] }).gebouwen[0]!.dakvorm = 'schild'),
      (j) => {
        for (const g of (j['daken'] as { gebouwen: Record<string, unknown>[] }).gebouwen) {
          delete g['vleugel'];
          delete g['serre'];
        }
      },
    );
    // Nieuw na een herstart: het dak van oud, de vleugel en de serre terug.
    const terug = await new ConnectionStore(d).load();
    expect(terug?.daken?.gebouwen?.map((g) => [g.id, g.dakvorm, g.vleugel ?? null, g.serre ?? null])).toEqual([
      ['huis', 'schild', null, null],
      ['vleugel', 'zadel', true, null],
      ['serre', 'plat', null, true],
    ]);
  });
});
