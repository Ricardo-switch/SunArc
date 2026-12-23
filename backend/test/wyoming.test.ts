/**
 * Whisper zelf vragen welk model hij gebruikt (aanvulling besluit 383): de
 * Supervisor verbergt de instellingen van een andere app, dus vraagt SunArc het
 * Whisper via Wyoming, zoals Home Assistant met hem praat.
 */

import { createServer, type AddressInfo, type Server } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { modelUitInfo, whisperModel } from '../src/web/wyoming.js';

let server: Server | null = null;
afterEach(() => {
  server?.close();
  server = null;
});

/** Een nagebootste Whisper die op describe antwoordt zoals `antwoord` zegt. */
async function nepWhisper(antwoord: (regel: string) => string | null): Promise<number> {
  server = createServer((sok) => {
    let buf = '';
    sok.on('data', (d) => {
      buf += d.toString('utf-8');
      const eind = buf.indexOf('\n');
      if (eind < 0) return;
      const uit = antwoord(buf.slice(0, eind));
      if (uit != null) sok.write(uit);
    });
  });
  await new Promise<void>((klaar) => server!.listen(0, '127.0.0.1', klaar));
  return (server.address() as AddressInfo).port;
}

const info = (models: { name?: string; installed?: boolean; languages?: string[] }[]) => ({ asr: [{ name: 'faster-whisper', models }] });

describe('het model van Whisper, bij Whisper zelf', () => {
  it('leest het model uit het antwoord met data_length, zoals Whisper 3 op de Pi', async () => {
    let gevraagd = '';
    const poort = await nepWhisper((regel) => {
      gevraagd = regel;
      const data = JSON.stringify(info([{ name: 'auto', installed: true, languages: ['nl'] }]));
      return `${JSON.stringify({ type: 'info', version: '1.12.0', data_length: Buffer.byteLength(data) })}\n${data}`;
    });
    expect(await whisperModel('127.0.0.1', poort)).toBe('auto');
    expect(JSON.parse(gevraagd)).toEqual({ type: 'describe' });
  });

  it('leest ook een oudere Whisper, met de gegevens in de regel zelf', async () => {
    const poort = await nepWhisper(() => `${JSON.stringify({ type: 'info', data: info([{ name: 'small-int8', installed: true }]) })}\n`);
    expect(await whisperModel('127.0.0.1', poort)).toBe('small-int8');
  });

  it('geeft null als Whisper niet antwoordt, iets anders zegt of er niet is', async () => {
    const stil = await nepWhisper(() => null);
    expect(await whisperModel('127.0.0.1', stil, 200)).toBeNull();
    server!.close();
    const anders = await nepWhisper(() => `${JSON.stringify({ type: 'error', data: { text: 'nee' } })}\n`);
    expect(await whisperModel('127.0.0.1', anders)).toBeNull();
    server!.close();
    const dicht = await nepWhisper(() => null);
    server!.close();
    server = null;
    expect(await whisperModel('127.0.0.1', dicht, 500)).toBeNull();
  });

  it('neemt het eerste geïnstalleerde model, en niets zonder naam', () => {
    expect(modelUitInfo(info([{ name: 'tiny-int8', installed: false }, { name: 'base-int8', installed: true }]))).toBe('base-int8');
    expect(modelUitInfo(info([{ installed: true }]))).toBeNull();
    expect(modelUitInfo(null)).toBeNull();
  });

  it('zet bij auto de versie als Whisper te oud is voor de nieuwe herkenner', () => {
    const met = (version: unknown, name = 'auto') => modelUitInfo({ asr: [{ version, models: [{ name, installed: true }] }] });
    expect(met('3.13.0')).toBe('auto');
    expect(met('3.10.0')).toBe('auto');
    expect(met('4.0.0')).toBe('auto');
    expect(met('3.9.1')).toBe('auto (3.9.1)');
    expect(met('2.5.0')).toBe('auto (2.5.0)');
    expect(met(undefined)).toBe('auto');
    expect(met('2.5.0', 'small-int8')).toBe('small-int8');
  });
});
