/*
 * Het logboek om te delen (4 november 2026): wat erin mag, en wat er altijd
 * uit gaat.
 */

import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { bewaarRegel, bestandsregel, leegLogboek, LOGBOEK_BESTAND, LOGBOEK_OUD, logboek, logboekKlaar, logboekNaarMap, schoon, schrijfRegel } from '../src/web/logboek.js';

describe('het logboek om te delen', () => {
  beforeEach(() => leegLogboek());

  it('haalt adressen, sleutels, wachtwoorden en e-mail weg, en laat entiteiten staan', () => {
    const tekst = schoon(
      'sensor.slaapkamer_sepp_temperatuur gaf niets via http://192.168.67.52:8123 met Bearer abc.def-ghi, token=geheim123 en "password": "hunter2", mail ricardo@example.nl, ' +
        'jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl, lang ' + 'a'.repeat(48) + ', ipv6 fe80::1:2:3:4 en https://gebruiker:pw@example.nl/pad',
    );
    expect(tekst).toContain('sensor.slaapkamer_sepp_temperatuur');
    for (const weg of ['192.168.67.52', 'abc.def-ghi', 'geheim123', 'hunter2', 'ricardo@example.nl', 'eyJhbGci', 'a'.repeat(48), 'fe80::1:2:3:4', 'gebruiker:pw']) expect(tekst).not.toContain(weg);
    expect(tekst).toContain('[ip]');
    expect(tekst).toContain('Bearer [weg]');
  });

  it('houdt de laatste honderd regels, met fouten en de eerste regels van hun stapel', () => {
    for (let i = 0; i < 120; i++) bewaarRegel('waarschuwing', [`regel ${i}`], i);
    bewaarRegel('fout', ['Opbrengst:', new Error('kapot')], 999);
    const r = logboek();
    expect(r).toHaveLength(100);
    expect(r[0]!.tekst).toBe('regel 21');
    expect(r.at(-1)).toMatchObject({ niveau: 'fout', ms: 999 });
    expect(r.at(-1)!.tekst).toMatch(/^Opbrengst: kapot\n\s+at /);
  });
});

describe('het logboek als bestand (0.290.8)', () => {
  it('schrijft de regels van de start erbij zodra de map bekend is, schoon en met tijd', async () => {
    const map = await mkdtemp(join(tmpdir(), 'logboek-'));
    try {
      schrijfRegel('info', ['SunArc 0.290.8 start'], Date.UTC(2026, 11, 9, 15, 30));
      await logboekNaarMap(map);
      schrijfRegel('fout', [new Error('Bearer abc.def kapot bij 192.168.67.52')], Date.UTC(2026, 11, 9, 15, 31));
      schrijfRegel('waarschuwing', ['let op'], Date.UTC(2026, 11, 9, 15, 32));
      await logboekKlaar();
      expect((await readFile(join(map, LOGBOEK_BESTAND), 'utf8')).split('\n')).toEqual([
        '2026-12-09 15:30:00 info   SunArc 0.290.8 start',
        '2026-12-09 15:31:00 fout   Bearer [weg] kapot bij [ip]',
        '2026-12-09 15:32:00 let op let op',
        '',
      ]);
    } finally {
      await logboekKlaar(true);
    }
  });

  it('zet een vol bestand opzij als het oude, en begint opnieuw', async () => {
    const map = await mkdtemp(join(tmpdir(), 'logboek-'));
    try {
      await logboekNaarMap(map, 100);
      for (let i = 0; i < 5; i++) schrijfRegel('info', [`regel ${i} ${'x'.repeat(40)}`], 0);
      await logboekKlaar();
      const nu = await readFile(join(map, LOGBOEK_BESTAND), 'utf8');
      const oud = await readFile(join(map, LOGBOEK_OUD), 'utf8');
      expect(oud).toContain('regel 0');
      expect(nu).toContain('regel 4');
      expect(nu).not.toContain('regel 0');
    } finally {
      await logboekKlaar(true);
    }
  });

  it('slaat een lege regel over', () => {
    expect(bestandsregel('info', ['  '])).toBeNull();
  });
});
