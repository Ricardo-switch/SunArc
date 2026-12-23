/*
 * Whisper zelf vragen welk model hij gebruikt, via Wyoming: het protocol waarmee
 * Home Assistant met Whisper praat. De Supervisor toont de instellingen van een
 * andere app alleen aan een app met beheerrechten, en die vraagt SunArc niet
 * (besluit 246). Whisper antwoordt op "describe" met wat hij kan, en daarin
 * staat het model dat nu draait. Alleen lezen, zonder sleutel.
 *
 * Een bericht is een regel JSON, met daarna `data_length` bytes JSON als
 * aanvulling; oudere versies zetten `data` in de regel zelf.
 */

import { connect, type Socket } from 'node:net';

interface WyomingModel {
  readonly name?: unknown;
  readonly installed?: unknown;
}
interface WyomingInfo {
  readonly asr?: readonly { readonly version?: unknown; readonly models?: readonly WyomingModel[] }[];
}
interface WyomingKop {
  readonly type?: string;
  readonly data?: WyomingInfo;
  readonly data_length?: number;
}

/** Vanaf deze versie van het programma (de app Whisper 3.7) kiest auto per taal een nieuwere herkenner; daarvoor het kleinste model. */
const AUTO_VANAF = [3, 10] as const;

function autoIsOud(versie: unknown): versie is string {
  const m = typeof versie === 'string' ? /^(\d+)\.(\d+)/.exec(versie) : null;
  return m != null && (Number(m[1]) - AUTO_VANAF[0] || Number(m[2]) - AUTO_VANAF[1]) < 0;
}

/** Het model uit het antwoord op describe: het eerste dat geïnstalleerd is. Auto van een oude Whisper krijgt zijn versie erbij. */
export function modelUitInfo(info: WyomingInfo | null | undefined): string | null {
  for (const asr of info?.asr ?? []) {
    const m = (asr.models ?? []).find((x) => x.installed !== false && typeof x.name === 'string' && x.name !== '');
    if (m) return m.name === 'auto' && autoIsOud(asr.version) ? `auto (${asr.version})` : (m.name as string);
  }
  return null;
}

/**
 * Vraagt Whisper op `host:poort` welk model hij gebruikt. Null als hij niet
 * antwoordt of geen model noemt, binnen `wachtMs`.
 */
export function whisperModel(host: string, poort: number, wachtMs = 3000, open: (poort: number, host: string) => Socket = (p, h) => connect(p, h)): Promise<string | null> {
  return new Promise((klaar) => {
    let buf = Buffer.alloc(0);
    let kop: WyomingKop | null = null;
    let gedaan = false;
    const sok = open(poort, host);
    const stop = (uit: string | null) => {
      if (gedaan) return;
      gedaan = true;
      clearTimeout(tijd);
      sok.destroy();
      klaar(uit);
    };
    const tijd = setTimeout(() => stop(null), wachtMs);
    sok.on('error', () => stop(null));
    sok.on('close', () => stop(null));
    sok.on('connect', () => sok.write('{"type":"describe"}\n'));
    sok.on('data', (stuk: Buffer) => {
      buf = Buffer.concat([buf, stuk]);
      try {
        if (kop == null) {
          const eind = buf.indexOf(10);
          if (eind < 0) return;
          kop = JSON.parse(buf.subarray(0, eind).toString('utf-8')) as WyomingKop;
          buf = buf.subarray(eind + 1);
          if (kop.type !== 'info') return stop(null);
        }
        const lengte = kop.data_length ?? 0;
        if (buf.length < lengte) return;
        const extra = lengte > 0 ? (JSON.parse(buf.subarray(0, lengte).toString('utf-8')) as WyomingInfo) : {};
        stop(modelUitInfo({ ...kop.data, ...extra }));
      } catch {
        stop(null);
      }
    });
  });
}
