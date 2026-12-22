/**
 * CO2 in een kamer: wat een waarde betekent, en wanneer de bel het meldt.
 *
 * De regeling doet er niets mee. De bel meldt een kamer die een kwartier lang op
 * 1200 ppm of hoger staat, en niet 's nachts: dan slaapt iedereen, en een raam
 * openzetten kan dan niet. Pas onder de 1000 ppm is het weer goed; anders zou
 * de melding rond de grens komen en gaan.
 */

/** Vanaf hier zegt de app dat ventileren helpt. */
export const CO2_HELPT = 800;
/** Vanaf hier komt er na een kwartier een melding. */
export const CO2_HOOG = 1200;
/** Onder deze waarde is een melding voorbij. */
export const CO2_GOED = 1000;
export const CO2_NA_MS = 15 * 60_000;
/** Zo lang mag een meter zwijgen voordat zijn melding weggaat. */
const STIL_MS = 60 * 60_000;
/** 's Nachts komt er geen nieuwe melding: van elf tot zeven, zoals de nachtrust op de telefoon. */
const NACHT_VAN = 23;
const NACHT_TOT = 7;

export type Co2Oordeel = 'goed' | 'ventileren' | 'raam';
export const co2Oordeel = (ppm: number): Co2Oordeel => (ppm < CO2_HELPT ? 'goed' : ppm < CO2_HOOG ? 'ventileren' : 'raam');

export interface Co2Kamer {
  readonly id: string;
  readonly naam: string;
  readonly ppm: number | null;
}

/** Een kamer met te veel CO2, voor de bel. */
export interface Co2Bel {
  readonly id: string;
  readonly naam: string;
  readonly ppm: number;
  readonly hoogste: number;
  readonly sindsMs: number;
}

interface Stand {
  sindsMs: number;
  laatsteMs: number;
  ppm: number;
  hoogste: number;
  meldt: boolean;
}

/** Houdt per kamer bij sinds wanneer de CO2 te hoog is. */
export class Co2Wacht {
  readonly #standen = new Map<string, Stand>();

  /**
   * Eén ronde. `uur` is het uur in het huis; `speelt` zijn de kamers waarvan de
   * melding al in de bel staat: na een herstart loopt die gewoon door.
   */
  ronde(kamers: readonly Co2Kamer[], nu: number, uur: number, speelt: ReadonlySet<string> = new Set()): Co2Bel[] {
    const nacht = uur >= NACHT_VAN || uur < NACHT_TOT;
    const uit: Co2Bel[] = [];
    const gezien = new Set<string>();
    for (const k of kamers) {
      gezien.add(k.id);
      let s = this.#standen.get(k.id);
      if (k.ppm == null) {
        // De meter zegt even niets: de melding blijft nog een uur staan.
        if (s && nu - s.laatsteMs > STIL_MS) this.#standen.delete(k.id);
        else if (s?.meldt) uit.push({ id: k.id, naam: k.naam, ppm: s.ppm, hoogste: s.hoogste, sindsMs: s.sindsMs });
        continue;
      }
      const meldt = s?.meldt ?? speelt.has(k.id);
      if (k.ppm < (meldt ? CO2_GOED : CO2_HOOG)) {
        this.#standen.delete(k.id);
        continue;
      }
      s ??= { sindsMs: nu, laatsteMs: nu, ppm: k.ppm, hoogste: k.ppm, meldt };
      s.laatsteMs = nu;
      s.ppm = k.ppm;
      s.hoogste = Math.max(s.hoogste, k.ppm);
      if (!s.meldt && !nacht && nu - s.sindsMs >= CO2_NA_MS) s.meldt = true;
      this.#standen.set(k.id, s);
      if (s.meldt) uit.push({ id: k.id, naam: k.naam, ppm: s.ppm, hoogste: s.hoogste, sindsMs: s.sindsMs });
    }
    for (const id of this.#standen.keys()) if (!gezien.has(id)) this.#standen.delete(id);
    return uit;
  }
}
