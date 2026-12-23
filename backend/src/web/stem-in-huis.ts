/*
 * Helemaal in huis (besluit 203): verstaan en praten op je
 * eigen Home Assistant, met Whisper, Piper en openWakeWord. Die drie add-ons
 * installeert de bewoner zelf: de knop opent hun pagina in Home Assistant, en
 * SunArc krijgt er geen extra rechten voor. Staan ze erin, dan doet de
 * add-on na één tik van de beheerder de rest:
 *
 * 1. wat Home Assistant van die add-ons vond (Wyoming, "Nieuw apparaat
 *    gevonden") bevestigen, zodat ze als spraak naar tekst, stem en wekwoord
 *    in Home Assistant staan;
 * 2. een spraakassistent "SunArc" maken met die drie, in de taal van de
 *    app, met "Hé huis" als dat wekwoord er al is;
 * 3. die bij Functies › Praten kiezen, en de stem op "helemaal in huis" zetten.
 *
 * Bevestigen en de spraakassistent maken is schrijven naar Home Assistant,
 * buiten licht, scènes en schermen; daarom alleen na die tik, alleen in de
 * add-on, en alleen deze twee dingen: geen andere koppelingen, en een
 * bestaande spraakassistent blijft zoals hij is.
 */

import type { Lang } from './assistant.js';
import { appPagina } from './ha-apps.js';

export type AddOnId = 'whisper' | 'piper' | 'openwakeword';
/** Wat de knop Stem klaarzetten opent of doet: een add-on, het model van Whisper, of de spraakassistent maken. */
export type GidsStap = AddOnId | 'model' | 'assistent';

/**
 * Een Whisper-model dat huiswoorden als "tuinhuis" en "zithoek" slecht verstaat. Op auto kiest de app Whisper
 * sinds 3.7 per taal een nieuwere herkenner, die beter en sneller is; een oudere versie kiest daar juist het
 * kleinste model, en heet hier "auto (versie)" (wyoming.ts).
 */
export const KLEIN_MODEL = /^(distil-)?(tiny|base|small)([.-]|$)|^auto \(/;

/** De drie add-ons: hun pagina in Home Assistant, en waar ze als entiteit staan. */
export const ADDONS: readonly { readonly id: AddOnId; readonly slug: string; readonly domein: 'stt' | 'tts' | 'wake_word'; readonly naam: RegExp }[] = [
  { id: 'whisper', slug: 'core_whisper', domein: 'stt', naam: /whisper/i },
  { id: 'piper', slug: 'core_piper', domein: 'tts', naam: /piper/i },
  { id: 'openwakeword', slug: 'core_openwakeword', domein: 'wake_word', naam: /wake.?word/i },
];

/** De naam van de spraakassistent die SunArc maakt. */
export const NAAM = 'SunArc';
/** Een spraakassistent van vóór besluit 222 heet nog Smart Climate; die is ook van ons. */
const eigen = (naam: string): boolean => naam === NAAM || naam === 'Smart Climate';
/** Het eigen wekwoord, zoals openWakeWord het noemt. */
export const WEKWOORD = 'he_huis';

/** Aan: hij staat in Home Assistant. Gevonden: Home Assistant zag hem, nog niet bevestigd. Nee: nog niet geïnstalleerd (of niet gestart). */
export type AddOnStaat = 'aan' | 'gevonden' | 'nee';

/** Wat er loopt na de tik: bevestigen, wachten tot ze er staan, de spraakassistent maken, hem kiezen. */
export type InHuisStap = 'bevestigen' | 'wachten' | 'maken' | 'kiezen';
/** Waarom het niet lukte; de woorden staan in de taal van de app. */
export type InHuisFout = 'whisper' | 'piper' | 'bevestigen' | 'maken' | 'kiezen';

export interface InHuisStand {
  readonly addons: readonly { readonly id: AddOnId; readonly slug: string; readonly staat: AddOnStaat }[];
  /**
   * De spraakassistent die telt: die van SunArc, of anders een eigen die in huis
   * verstaat (eigen: false). Null als er geen is.
   */
  readonly assistent: { readonly id: string; readonly naam: string; readonly wekwoord: string | null; readonly eigen: boolean } | null;
  readonly bezig: boolean;
  /** Wat er nu loopt, of null. */
  readonly stap: InHuisStap | null;
  /** Waarom het niet lukte, of null. */
  readonly fout: InHuisFout | null;
  /** De gids (Stem klaarzetten): wat de volgende tik doet; null als hij niet loopt. */
  readonly gids: { readonly volgende: GidsStap | null } | null;
  /** Wat de knop Stem klaarzetten nu zou doen, ook als de gids nog niet loopt. */
  readonly volgende: GidsStap | null;
}

/** Een fout met een soort, zodat de app hem in zijn eigen taal zegt. */
class InHuisMis extends Error {
  constructor(readonly soort: InHuisFout, detail: string) {
    super(detail);
  }
}

/** Een stroom die Home Assistant begon, zoals `config_entries/flow/progress` hem geeft. */
export interface Stroom {
  readonly flow_id: string;
  readonly handler: string;
  readonly context?: { readonly source?: string; readonly title_placeholders?: { readonly name?: string } };
}

/** Een entiteit met zijn naam, uit de toestanden van Home Assistant. */
export interface Entiteit {
  readonly id: string;
  readonly naam: string;
  /** De integratie die hem levert; bij de add-ons is dat "wyoming". */
  readonly platform?: string | null;
}

/** Een spraakassistent in Home Assistant, zoals de add-on hem leest. */
export interface Assistent {
  readonly id: string;
  readonly naam: string;
  readonly wekwoord: string | null;
  /** Verstaat hij in huis (spraak naar tekst, niet via een dienst buiten huis), met een stem? Onbekend telt niet. */
  readonly inHuis?: boolean;
  /** Of Home Assistant hem voorop heeft. */
  readonly voorkeur?: boolean;
}

/** De velden van `assist_pipeline/pipeline/create`. */
export interface NieuweAssistent {
  readonly name: string;
  readonly language: string;
  readonly conversation_engine: string;
  readonly conversation_language: string;
  readonly stt_engine: string;
  readonly stt_language: string;
  readonly tts_engine: string;
  readonly tts_language: string | null;
  readonly tts_voice: string | null;
  readonly wake_word_entity: string | null;
  readonly wake_word_id: string | null;
}

/** Wat de add-on kan, zodat dit los te toetsen is. */
export interface InHuisDeuren {
  /** De entiteiten voor spraak naar tekst, stem en wekwoord. */
  entiteiten(): readonly Entiteit[];
  /** Wat Home Assistant gevonden heeft en nog wacht op bevestigen (lezen). */
  stromen(): Promise<readonly Stroom[]>;
  /** Een gevonden add-on bevestigen (schrijven, alleen voor `wyoming`). */
  bevestig(flowId: string): Promise<void>;
  /** De spraakassistenten in Home Assistant: id, naam en wekwoord (lezen). */
  assistenten(): Promise<readonly Assistent[]>;
  /** Welke wekwoorden een wekwoord-entiteit kent (lezen). */
  wekwoorden(entiteit: string): Promise<readonly string[]>;
  /** De taal en stem van een stem-entiteit voor de taal van de app (lezen). */
  stemVoor(entiteit: string, lang: Lang): Promise<{ readonly taal: string | null; readonly voice: string | null }>;
  /** Het model van Whisper bij de Supervisor; null als Whisper er niet staat, undefined als het niet te lezen is. */
  model?(): Promise<string | null | undefined>;
  /** De spraakassistent maken (schrijven); geeft zijn id. */
  maak(a: NieuweAssistent): Promise<string>;
  /** Hem kiezen bij Functies › Praten, met de stem helemaal in huis. */
  kies(id: string): Promise<void>;
  wacht(ms: number): Promise<void>;
}

/** Hoe lang de add-on wacht tot bevestigde add-ons als entiteit in Home Assistant staan. */
export const WACHT_MS = 60_000;
/** Hoe lang de gids meekijkt na de laatste tik, en hoe vaak. */
export const GIDS_MS = 60 * 60_000;
export const KIJK_MS = 3_000;

/*
 * Een add-on als entiteit: op zijn naam, of anders elke van Wyoming in dat
 * domein. Zo telt Whisper ook onder een andere naam, en een andere
 * spraak-naar-tekst in huis (Vosk, Speech-to-Phrase) net zo.
 */
const entiteitVan = (deuren: Pick<InHuisDeuren, 'entiteiten'>, a: (typeof ADDONS)[number]): string | null => {
  const van = deuren.entiteiten().filter((e) => e.id.startsWith(`${a.domein}.`));
  return (van.find((e) => a.naam.test(e.id) || a.naam.test(e.naam)) ?? van.find((e) => e.platform === 'wyoming'))?.id ?? null;
};
/** De spraakassistent die telt: die van SunArc, anders een eigen die in huis verstaat (die van Home Assistant voorop eerst). */
const telt = (lijst: readonly Assistent[]): { readonly a: Assistent; readonly eigen: boolean } | null => {
  const ons = lijst.find((a) => eigen(a.naam));
  if (ons) return { a: ons, eigen: true };
  const anders = lijst.filter((a) => a.inHuis === true);
  const a = anders.find((x) => x.voorkeur) ?? anders[0];
  return a ? { a, eigen: false } : null;
};
/*
 * Alleen wat de Supervisor van een add-on meldt (bron "hassio"): een Wyoming-dienst
 * die Home Assistant ergens in het netwerk vond (zeroconf), bevestigt SunArc nooit.
 */
const stroomVan = (stromen: readonly Stroom[], a: (typeof ADDONS)[number]): Stroom | null =>
  stromen.find((s) => s.handler === 'wyoming' && s.context?.source === 'hassio' && a.naam.test(s.context?.title_placeholders?.name ?? '')) ?? null;

export class InHuis {
  readonly #d: InHuisDeuren;
  readonly #nu: () => number;
  #bezig = false;
  #stap: InHuisStap | null = null;
  #fout: InHuisFout | null = null;
  /** De gids na de tik op Stem klaarzetten: tot wanneer hij meekijkt, de taal, en welke add-on-pagina's al open gingen. */
  #gids: { tot: number; lang: Lang; getoond: Set<AddOnId | 'model'> } | null = null;
  #kijkt = false;

  constructor(deuren: InHuisDeuren, nu: () => number = Date.now) {
    this.#d = deuren;
    this.#nu = nu;
  }

  async stand(): Promise<InHuisStand> {
    const stromen = await this.#d.stromen().catch(() => []);
    const t = telt(await this.#d.assistenten().catch(() => []));
    const addons = ADDONS.map((a) => ({ id: a.id, slug: a.slug, staat: (entiteitVan(this.#d, a) ? 'aan' : stroomVan(stromen, a) ? 'gevonden' : 'nee') as AddOnStaat }));
    const whisperEr = addons.find((a) => a.id === 'whisper')?.staat !== 'nee';
    const model = whisperEr && this.#d.model ? await this.#d.model().catch(() => undefined) : undefined;
    const volgende = this.#volgende(addons, t != null, model);
    if (this.#gids && this.#gids.tot <= this.#nu()) this.#gids = null;
    return {
      addons,
      assistent: t ? { id: t.a.id, naam: t.a.naam, wekwoord: t.a.wekwoord, eigen: t.eigen } : null,
      bezig: this.#bezig,
      stap: this.#bezig ? this.#stap : null,
      fout: this.#fout,
      gids: this.#gids ? { volgende } : null,
      volgende,
    };
  }

  /*
   * Wat de knop Stem klaarzetten nu doet: de pagina van Whisper als die nog
   * niet geïnstalleerd is; dan de instellingen van Whisper als het model te klein
   * is, één keer (wie het zo wil, tikt nog eens); dan Piper; dan openWakeWord,
   * ook één keer; dan de spraakassistent. Een gevonden add-on bevestigt de gids
   * zelf. Staat er al een spraakassistent die telt, dan hoeven alleen Whisper,
   * het model en Piper nog: zonder die verstaat of praat hij niet goed. Het
   * wekwoord heeft dan een eigen stap.
   */
  #volgende(addons: readonly { readonly id: AddOnId; readonly staat: AddOnStaat }[], heeft: boolean, model: string | null | undefined): GidsStap | null {
    const staat = (id: AddOnId) => addons.find((a) => a.id === id)?.staat ?? 'nee';
    if (staat('whisper') === 'nee') return 'whisper';
    if (model != null && KLEIN_MODEL.test(model) && !this.#gids?.getoond.has('model')) return 'model';
    if (staat('piper') === 'nee') return 'piper';
    if (heeft) return null;
    if (staat('openwakeword') === 'nee' && !this.#gids?.getoond.has('openwakeword')) return 'openwakeword';
    return 'assistent';
  }

  /**
   * De tik op Stem klaarzetten (aanvulling besluit 203): de gids kijkt een uur
   * mee, bevestigt wat Home Assistant van de add-ons vindt en maakt aan het eind
   * de spraakassistent. Geeft de pagina in Home Assistant die nu open moet, of
   * null als SunArc het nu zelf afmaakt.
   */
  async gids(lang: Lang): Promise<string | null> {
    const g = { tot: this.#nu() + GIDS_MS, lang, getoond: this.#gids?.getoond ?? new Set<AddOnId>() };
    this.#gids = g;
    this.#fout = null;
    const s = await this.stand();
    const v = s.volgende;
    if (v == null || v === 'assistent') {
      this.#gids = null;
      if (v === 'assistent') void this.start(lang);
      return null;
    }
    g.getoond.add(v);
    void this.#kijk();
    // Het model staat bij de instellingen van Whisper, op het tabblad Configuratie.
    if (v === 'model') return appPagina(ADDONS[0]!.slug, 'config');
    return appPagina(ADDONS.find((a) => a.id === v)!.slug);
  }

  /** Meekijken zolang de gids loopt: elke paar tellen een ronde. */
  async #kijk(): Promise<void> {
    if (this.#kijkt) return;
    this.#kijkt = true;
    try {
      while (this.#gids && this.#gids.tot > this.#nu()) {
        await this.#ronde().catch(() => undefined);
        if (!this.#gids) break;
        await this.#d.wacht(KIJK_MS);
      }
    } finally {
      this.#kijkt = false;
      if (this.#gids && this.#gids.tot <= this.#nu()) this.#gids = null;
    }
  }

  /** Eén ronde: gevonden add-ons bevestigen; staan ze er alle drie, dan de spraakassistent. */
  async #ronde(): Promise<void> {
    const g = this.#gids;
    if (!g || this.#bezig) return;
    const stromen = await this.#d.stromen();
    for (const a of ADDONS) {
      const s = entiteitVan(this.#d, a) ? null : stroomVan(stromen, a);
      if (s) await this.#d.bevestig(s.flow_id).catch(() => undefined);
    }
    const st = await this.stand();
    // Er staat al een spraakassistent die telt, en Whisper en Piper staan erin (of zijn gevonden): klaar.
    if (st.assistent && st.volgende == null) {
      this.#gids = null;
      return;
    }
    if (st.assistent) return;
    if (st.addons.every((a) => a.staat === 'aan')) {
      this.#gids = null;
      await this.start(g.lang);
    }
  }

  /** Bevestigen, de spraakassistent maken en kiezen. Loopt het al, dan gebeurt er niets. */
  async start(lang: Lang): Promise<void> {
    if (this.#bezig) return;
    this.#bezig = true;
    this.#fout = null;
    try {
      await this.#loop(lang);
    } catch (error) {
      this.#fout = error instanceof InHuisMis ? error.soort : 'maken';
    } finally {
      this.#bezig = false;
      this.#stap = null;
    }
  }

  async #loop(lang: Lang): Promise<void> {
    // 1. Wat Home Assistant van de drie vond, bevestigen; andere koppelingen niet.
    this.#stap = 'bevestigen';
    const stromen = await this.#d.stromen();
    const teBevestigen = ADDONS.map((a) => (entiteitVan(this.#d, a) ? null : stroomVan(stromen, a))).filter((s): s is Stroom => s != null);
    for (const s of teBevestigen) {
      await this.#d.bevestig(s.flow_id).catch((e: unknown) => {
        throw new InHuisMis('bevestigen', e instanceof Error ? e.message : String(e));
      });
    }
    // Daarna staan ze er pas na een paar tellen als entiteit.
    this.#stap = 'wachten';
    const tot = this.#nu() + WACHT_MS;
    const [whisper, piper, wekker] = ADDONS;
    while ((!entiteitVan(this.#d, whisper!) || !entiteitVan(this.#d, piper!)) && teBevestigen.length && this.#nu() < tot) await this.#d.wacht(2_000);
    const stt = entiteitVan(this.#d, whisper!);
    const tts = entiteitVan(this.#d, piper!);
    if (!stt) throw new InHuisMis('whisper', 'Whisper staat nog niet in Home Assistant');
    if (!tts) throw new InHuisMis('piper', 'Piper staat nog niet in Home Assistant');

    // 2. Een bestaande "SunArc" (of "Smart Climate") blijft zoals hij is, net als een eigen die in huis verstaat; anders een nieuwe.
    const al = telt(await this.#d.assistenten());
    let id = al?.a.id ?? null;
    if (id == null) {
      this.#stap = 'maken';
      const ww = entiteitVan(this.#d, wekker!);
      const wekwoord = ww ? ((await this.#d.wekwoorden(ww).catch((): readonly string[] => [])).includes(WEKWOORD) ? WEKWOORD : null) : null;
      const stem = await this.#d.stemVoor(tts, lang).catch(() => ({ taal: null, voice: null }));
      id = await this.#d.maak({
        name: NAAM,
        language: lang,
        conversation_engine: 'conversation.home_assistant',
        conversation_language: lang,
        stt_engine: stt,
        stt_language: lang,
        tts_engine: tts,
        tts_language: stem.taal,
        tts_voice: stem.voice,
        wake_word_entity: wekwoord ? ww : null,
        wake_word_id: wekwoord,
      });
    }
    // 3. Kiezen bij Functies › Praten.
    this.#stap = 'kiezen';
    await this.#d.kies(id).catch((e: unknown) => {
      throw new InHuisMis('kiezen', e instanceof Error ? e.message : String(e));
    });
  }
}

/**
 * Een gevonden add-on bevestigen via de Supervisor (REST): alleen een stroom
 * van `wyoming`, en die vraagt bij een add-on niets dan "ja".
 */
export async function bevestigViaRest(basis: string, token: string, flowId: string, f: typeof fetch = fetch): Promise<void> {
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const r = await f(`${basis}/config/config_entries/flow/${encodeURIComponent(flowId)}`, { method: 'POST', headers, body: '{}' });
  if (!r.ok) throw new Error(`Home Assistant gaf ${r.status} bij bevestigen`);
  const uit = (await r.json().catch(() => ({}))) as { type?: string; reason?: string };
  if (uit.type !== 'create_entry' && !(uit.type === 'abort' && uit.reason === 'already_configured')) throw new Error(`bevestigen lukte niet (${uit.reason ?? uit.type ?? 'onbekend'})`);
}

/**
 * De spraakassistent maken over een eigen, korte websocket met Home Assistant
 * (via de Supervisor): niet via HaClient, die schrijft alleen licht, scènes en
 * schermen. Eén opdracht, dan dicht.
 */
export function maakViaWebsocket(adres: string, token: string, a: NieuweAssistent): Promise<string> {
  return new Promise((klaar, mis) => {
    const ws = new WebSocket(adres);
    const grens = setTimeout(() => {
      ws.close();
      mis(new Error('Home Assistant antwoordde niet op tijd'));
    }, 20_000);
    const einde = (fout: Error | null, id?: string) => {
      clearTimeout(grens);
      ws.close();
      if (fout) mis(fout);
      else klaar(id!);
    };
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data)) as { type: string; id?: number; success?: boolean; result?: { id?: string }; error?: { message?: string } };
      if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
      else if (m.type === 'auth_ok') ws.send(JSON.stringify({ id: 1, type: 'assist_pipeline/pipeline/create', ...a }));
      else if (m.type === 'auth_invalid') einde(new Error('Home Assistant herkende de add-on niet'));
      else if (m.type === 'result' && m.id === 1) {
        if (m.success && typeof m.result?.id === 'string') einde(null, m.result.id);
        else einde(new Error(`de spraakassistent maken lukte niet (${m.error?.message ?? 'onbekend'})`));
      }
    });
    ws.addEventListener('error', () => einde(new Error('geen verbinding met Home Assistant')));
  });
}

/** Hoe een add-on ervoor staat bij de Supervisor: of hij er is, of hij draait, en zijn instellingen. */
export interface AddOnInfo {
  readonly er: boolean;
  readonly draait: boolean;
  readonly opties: Readonly<Record<string, unknown>>;
}

/**
 * Lezen hoe een add-on ervoor staat (Klaarzetten, besluit 246): GET
 * `/addons/<slug>/info` bij de Supervisor, met de standaardrol van
 * `hassio_api`. Die rol mag alleen informatie lezen. Via Home Assistant
 * (`supervisor/api`) mocht het niet: de add-on is daar geen beheerder
 * ("unauthorized", 0.114.1). Geeft null als het niet lukt; `waarom` hoort dan
 * wat er misging.
 */
export async function addOnInfo(basis: string, token: string, slug: string, waarom: (reden: string) => void = () => undefined, f: typeof fetch = fetch): Promise<AddOnInfo | null> {
  if (!/^[a-z0-9_]+$/.test(slug)) return null;
  try {
    const r = await f(`${basis}/addons/${slug}/info`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
    const uit = (await r.json().catch(() => null)) as { result?: string; message?: string; data?: { state?: string; options?: Record<string, unknown> } } | null;
    if (!r.ok || uit?.result !== 'ok') {
      waarom(`${r.status}: ${uit?.message ?? 'onbekend'}`);
      return null;
    }
    // Een add-on uit de winkel die er niet staat, heeft de stand "unknown".
    const state = uit.data?.state ?? 'unknown';
    return { er: state !== 'unknown', draait: state === 'started', opties: uit.data?.options ?? {} };
  } catch (e) {
    waarom(e instanceof Error ? e.message : String(e));
    return null;
  }
}
