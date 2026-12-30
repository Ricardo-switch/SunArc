/*
 * De stem van het huis (besluit 141): een antwoord hardop, met Piper, lokaal
 * in Home Assistant. De dienst vraagt Home Assistant om het geluid van een zin
 * (`/api/tts_get_url`), haalt dat op en geeft het aan de pagina. Er wordt
 * niets geschakeld en er gaat niets het huis uit: Piper draait in Home
 * Assistant zelf.
 *
 * Welke stem: een spraakentiteit (`tts.*`) uit Home Assistant, Piper eerst.
 * Een korte lijst van wat al gezegd is, zodat dezelfde zin niet twee keer
 * gemaakt wordt.
 */

import type { Lang } from './assistant.js';
import { APPARAAT, goedeStem, stemOpties, stemUit, taalVanStem, VANZELF, type StemIn, type StemOptie } from './stemmen.js';
import { uitspraak } from './uitspraak.js';
import { perTaal } from '../taal/index.js';
import { algemeen } from '../taal/getal.js';

/** Losse zinnen van dit bestand, per taal (besluit 344). */
const TAAL_ZIN = perTaal('stem');

export interface StemOpties {
  /** De http-basis van Home Assistant, zoals voor de camera's. */
  readonly base: string;
  readonly token: string;
  /** De spraakentiteiten die Home Assistant nu kent. */
  readonly stemmen: () => readonly string[];
  /** Welke talen een stem heeft, uit Home Assistant (`tts/engine/list`). */
  readonly talen?: (stem: string) => Promise<readonly string[]>;
  /** Welke stemmen er voor een taal zijn (`tts/engine/voices`). */
  readonly stemmenVoor?: (stem: string, taal: string) => Promise<readonly { readonly voice_id: string; readonly name: string }[]>;
  /** De stem die de bewoner koos (besluit 212): `engine|voice`, `apparaat`, of null voor vanzelf. */
  readonly keuze?: () => string | null;
  readonly fetch?: typeof fetch;
}

type Vast = { readonly engine: string; readonly voice: string };

/**
 * De taal van de stem: Nederlands, en anders Vlaams; Engels Brits eerst, dan
 * Amerikaans (besluit 185). Wat er voor die taal is, in welke schrijfwijze ook.
 */
export function kiesTaal(talen: readonly string[], lang: Lang = 'nl'): string | null {
  const deze = talen.filter((t) => new RegExp(`^${lang}([_-]|$)`, 'i').test(t));
  const voorkeur = algemeen(lang).stemCodes.map((c) => new RegExp(`^${c.replace('_', '[_-]')}$`, 'i'));
  for (const re of voorkeur) {
    const t = deze.find((x) => re.test(x));
    if (t) return t;
  }
  return deze[0] ?? null;
}

export interface Geluid {
  readonly type: string;
  readonly data: Buffer;
}

export const MAX_ZEG = 600;
const BEWAAR = 40;

/** Piper eerst, dan een andere lokale stem (Wyoming), dan wat er is. */
export function kiesStem(stemmen: readonly string[]): string | null {
  const tts = stemmen.filter((s) => s.startsWith('tts.'));
  return tts.find((s) => /piper/i.test(s)) ?? tts.find((s) => /wyoming/i.test(s)) ?? tts.find((s) => !/google|cloud|amazon|azure|microsoft|elevenlabs|openai/i.test(s)) ?? null;
}

export class Stem {
  readonly #o: StemOpties;
  readonly #bewaard = new Map<string, Geluid>();
  readonly #bezig = new Map<string, Promise<Geluid>>();
  /** Per taal de taal en stem van de spraakentiteit, één keer opgezocht. */
  readonly #talen = new Map<Lang, { stem: string; taal: string | null; voice: string | null }>();

  constructor(opties: StemOpties) {
    this.#o = opties;
  }

  /**
   * De stem die de bewoner koos (besluit 212), als Home Assistant die nog
   * heeft: een spraakentiteit met een stem, of het apparaat zelf. Null: vanzelf.
   */
  #gekozen(): Vast | typeof APPARAAT | null {
    const k = this.#o.keuze?.() ?? null;
    if (k === APPARAAT) return APPARAAT;
    const s = stemUit(k);
    return s && this.#o.stemmen().includes(s.engine) ? s : null;
  }

  /** Of de bewoner zelf een stem koos, en welke soort: in Home Assistant, of het apparaat. */
  get keuze(): 'huis' | 'apparaat' | null {
    const g = this.#gekozen();
    return g === APPARAAT ? 'apparaat' : g ? 'huis' : null;
  }

  /** Welke stem er spreekt, of null als er geen is (of de bewoner het apparaat koos). */
  get naam(): string | null {
    const g = this.#gekozen();
    if (g === APPARAAT) return null;
    return g?.engine ?? kiesStem(this.#o.stemmen());
  }

  /** De stemmen om uit te kiezen (besluit 212), uit wat Home Assistant in de taal van de app heeft. */
  async opties(lang: Lang = 'nl'): Promise<StemOptie[]> {
    const beschikbaar = new Map<string, StemIn[]>();
    const taalCode = lang === 'en' ? /^en([-_](GB|US))?$/i : /^nl([-_](NL|BE))?$/i;
    for (const engine of this.#o.stemmen()) {
      try {
        const talen = ((await this.#o.talen?.(engine)) ?? []).filter((t) => taalCode.test(t));
        if (!talen.length) continue;
        const stemmen = new Map<string, StemIn>();
        for (const taal of talen) for (const v of (await this.#o.stemmenVoor?.(engine, taal)) ?? []) stemmen.set(v.voice_id, v);
        beschikbaar.set(engine, [...stemmen.values()]);
      } catch {
        // Deze stem dan niet.
      }
    }
    return stemOpties(beschikbaar, lang, this.#o.keuze?.() ?? null);
  }

  /** Een zin met een bepaalde stem, om hem te horen voordat je kiest. */
  async voorbeeld(id: string, tekst: string, lang: Lang = 'nl'): Promise<Geluid> {
    const s = stemUit(id);
    if (!s || !this.#o.stemmen().includes(s.engine)) throw new Error('die stem kent Home Assistant niet');
    return this.zeg(tekst, lang, s);
  }

  async zeg(tekst: string, lang: Lang = 'nl', vast?: Vast): Promise<Geluid> {
    const stem = vast?.engine ?? this.naam;
    // Zoals hij klinkt (besluit 142): eenheden voluit, tijden in woorden; de klankregels alleen voor Piper (besluit 225).
    const zin = uitspraak(tekst, lang, stem).slice(0, MAX_ZEG);
    if (zin === '') throw new Error('niets te zeggen');
    if (stem == null) throw new Error('geen lokale stem in Home Assistant');
    const sleutel = `${stem}|${vast?.voice ?? (await this.taalVoor(lang)).voice ?? ''}|${lang}|${zin}`;
    const al = this.#bewaard.get(sleutel);
    if (al) return al;
    const bezig = this.#bezig.get(sleutel);
    if (bezig) return bezig;
    const job = this.#maak(stem, zin, lang, vast)
      .then((g) => {
        if (this.#bewaard.size >= BEWAAR) this.#bewaard.delete(this.#bewaard.keys().next().value!);
        this.#bewaard.set(sleutel, g);
        return g;
      })
      .catch((fout: unknown) => {
        // De gekozen stem zegt niets, bijvoorbeeld omdat het gratis gebruik op is (besluit 444): dan de stem
        // in huis, als die er is. Niet bewaard: de volgende keer eerst weer de gekozen stem.
        const ander = vast ? null : kiesStem(this.#o.stemmen());
        if (ander == null || ander === stem) throw fout;
        return this.#maak(ander, uitspraak(tekst, lang, ander).slice(0, MAX_ZEG), lang, null);
      })
      .finally(() => this.#bezig.delete(sleutel));
    this.#bezig.set(sleutel, job);
    return job;
  }

  /**
   * De taal en stem voor een taal van de app (opgelost 15 oktober 2026, per
   * taal sinds besluit 185): zonder taal kiest Piper zijn eerste stem, en dan
   * klinkt een zin vreemd. Null als de stem die taal niet heeft.
   */
  async taalVoor(lang: Lang): Promise<{ taal: string | null; voice: string | null }> {
    const stem = this.naam;
    if (stem == null) return { taal: null, voice: null };
    // De gekozen stem (besluit 212), als hij deze taal spreekt.
    const g = this.#gekozen();
    if (g && g !== APPARAAT) {
      const taal = await this.#taalVan(g, lang);
      if (taal && taal.toLowerCase().startsWith(lang)) return { taal, voice: g.voice === VANZELF ? null : g.voice };
    }
    return this.#vanzelf(stem, lang);
  }

  /** De taal van een gekozen stem: uit zijn naam, en anders wat zijn dienst in deze taal heeft. */
  async #taalVan(s: Vast, lang: Lang): Promise<string | null> {
    const uitNaam = taalVanStem(s.voice);
    if (uitNaam || !this.#o.talen) return uitNaam;
    return kiesTaal(await this.#o.talen(s.engine).catch(() => []), lang);
  }

  /** De taal en stem van een spraakentiteit als er geen gekozen is. */
  async #vanzelf(stem: string, lang: Lang): Promise<{ taal: string | null; voice: string | null }> {
    const al = this.#talen.get(lang);
    if (al?.stem === stem) return al;
    let taal: string | null = null;
    let voice: string | null = null;
    try {
      taal = kiesTaal((await this.#o.talen?.(stem)) ?? [], lang);
      if (taal) {
        const lijst = (await this.#o.stemmenVoor?.(stem, taal)) ?? [];
        voice = goedeStem(lijst.map((v) => v.voice_id));
      }
    } catch {
      // Dan zonder; de volgende keer opnieuw.
      return { taal, voice };
    }
    const uit = { stem, taal, voice };
    this.#talen.set(lang, uit);
    return uit;
  }

  /** `vast` is de stem om te horen; null is de spraakentiteit zelf, zonder de keuze van de bewoner. */
  async #maak(stem: string, zin: string, lang: Lang, vast?: Vast | null): Promise<Geluid> {
    const f = this.#o.fetch ?? fetch;
    const kop = { authorization: `Bearer ${this.#o.token}`, 'content-type': 'application/json' };
    const t = vast ? { taal: await this.#taalVan(vast, lang), voice: vast.voice === VANZELF ? null : vast.voice } : vast === null ? await this.#vanzelf(stem, lang) : await this.taalVoor(lang);
    if (this.#o.talen && t.taal == null) throw new Error(TAAL_ZIN[lang].stemInHomeAssistant);
    const r = await f(`${this.#o.base}/api/tts_get_url`, {
      method: 'POST',
      headers: kop,
      body: JSON.stringify({ engine_id: stem, message: zin, cache: true, ...(t.taal ? { language: t.taal } : {}), ...(t.voice ? { options: { voice: t.voice } } : {}) }),
    });
    if (!r.ok) throw new Error(`Home Assistant gaf geen geluid (${r.status})`);
    const { path, url } = (await r.json()) as { path?: string; url?: string };
    // Altijd via de eigen basis: de url kan een adres buiten het huis noemen.
    const pad = path ?? (url ? new URL(url).pathname : null);
    if (!pad || !pad.startsWith('/api/tts_proxy/')) throw new Error('Home Assistant gaf geen geluid');
    const a = await f(`${this.#o.base}${pad}`, { headers: { authorization: `Bearer ${this.#o.token}` } });
    if (!a.ok) throw new Error(`Home Assistant gaf geen geluid (${a.status})`);
    const data = Buffer.from(await a.arrayBuffer());
    if (data.length === 0) throw new Error('Home Assistant gaf geen geluid');
    return { type: a.headers.get('content-type') ?? 'audio/mpeg', data };
  }
}
