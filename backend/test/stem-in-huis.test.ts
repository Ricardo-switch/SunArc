import { describe, expect, it } from 'vitest';
import { InHuis, bevestigViaRest, type Assistent, type Entiteit, type InHuisDeuren, type NieuweAssistent, type Stroom } from '../src/web/stem-in-huis.js';

/** Een nagebootst Home Assistant: wat er staat, wat er gevonden is, en wat de add-on deed. */
function huis(begin: { entiteiten?: Entiteit[]; stromen?: Stroom[]; assistenten?: Assistent[]; wekwoorden?: string[] } = {}) {
  const entiteiten = [...(begin.entiteiten ?? [])];
  let stromen = [...(begin.stromen ?? [])];
  const assistenten = [...(begin.assistenten ?? [])];
  const bevestigd: string[] = [];
  const gemaakt: NieuweAssistent[] = [];
  const gekozen: string[] = [];
  const deuren: InHuisDeuren = {
    entiteiten: () => entiteiten,
    stromen: async () => stromen,
    bevestig: async (id) => {
      bevestigd.push(id);
      const s = stromen.find((x) => x.flow_id === id)!;
      stromen = stromen.filter((x) => x.flow_id !== id);
      // Na bevestigen staat hij er als entiteit.
      const naam = s.context?.title_placeholders?.name ?? '';
      if (/whisper/i.test(naam)) entiteiten.push({ id: 'stt.faster_whisper', naam: 'faster-whisper' });
      if (/piper/i.test(naam)) entiteiten.push({ id: 'tts.piper', naam: 'piper' });
      if (/wake/i.test(naam)) entiteiten.push({ id: 'wake_word.openwakeword', naam: 'openwakeword' });
    },
    assistenten: async () => assistenten,
    wekwoorden: async () => begin.wekwoorden ?? ['ok_nabu'],
    stemVoor: async (_e, lang) => (lang === 'nl' ? { taal: 'nl_NL', voice: 'nl_NL-mls-medium' } : { taal: 'en_GB', voice: 'en_GB-alan-medium' }),
    maak: async (a) => {
      gemaakt.push(a);
      assistenten.push({ id: 'p-nieuw', naam: a.name, wekwoord: a.wake_word_id });
      return 'p-nieuw';
    },
    kies: async (id) => void gekozen.push(id),
    wacht: async () => {},
  };
  return { deuren, bevestigd, gemaakt, gekozen, vind: (st: Stroom) => void stromen.push(st), zet: (e: Entiteit) => void entiteiten.push(e) };
}

/** De gids met een eigen klok: elke ronde wacht tot de proef hem loslaat. */
function metKlok(h: ReturnType<typeof huis>) {
  let tijd = 1_000;
  const wachtend: (() => void)[] = [];
  const deuren: InHuisDeuren = { ...h.deuren, wacht: (ms) => new Promise<void>((klaar) => wachtend.push(() => ((tijd += ms), klaar()))) };
  const rustig = async () => {
    for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
  };
  return {
    inHuis: new InHuis(deuren, () => tijd),
    /** Eén ronde verder, en wachten tot die klaar is. */
    ronde: async () => {
      await rustig();
      wachtend.shift()?.();
      await rustig();
    },
    rustig,
    /** De klok vooruit, zonder ronde. */
    later: (ms: number) => void (tijd += ms),
  };
}

const gevonden = (id: string, name: string, handler = 'wyoming'): Stroom => ({ flow_id: id, handler, context: { source: 'hassio', title_placeholders: { name } } });

describe('helemaal in huis (besluit 203)', () => {
  it('zegt per add-on of hij erin staat, gevonden is of nog niet', async () => {
    const h = huis({ entiteiten: [{ id: 'tts.piper', naam: 'piper' }], stromen: [gevonden('f1', 'Whisper')] });
    const s = await new InHuis(h.deuren).stand();
    expect(s.addons.map((a) => [a.id, a.staat])).toEqual([
      ['whisper', 'gevonden'],
      ['piper', 'aan'],
      ['openwakeword', 'nee'],
    ]);
    expect(s.addons[0]!.slug).toBe('core_whisper');
    expect(s.assistent).toBeNull();
  });

  it('bevestigt wat gevonden is, maakt de spraakassistent met Hé huis en kiest hem', async () => {
    const h = huis({ stromen: [gevonden('f1', 'faster-whisper'), gevonden('f2', 'piper'), gevonden('f3', 'openWakeWord'), gevonden('f4', 'Hue Bridge', 'hue')], wekwoorden: ['ok_nabu', 'he_huis'] });
    const inHuis = new InHuis(h.deuren);
    await inHuis.start('nl');
    // Alleen de drie van Wyoming; de Hue-brug blijft van de bewoner.
    expect(h.bevestigd).toEqual(['f1', 'f2', 'f3']);
    expect(h.gemaakt).toEqual([
      {
        name: 'SunArc',
        language: 'nl',
        conversation_engine: 'conversation.home_assistant',
        conversation_language: 'nl',
        stt_engine: 'stt.faster_whisper',
        stt_language: 'nl',
        tts_engine: 'tts.piper',
        tts_language: 'nl_NL',
        tts_voice: 'nl_NL-mls-medium',
        wake_word_entity: 'wake_word.openwakeword',
        wake_word_id: 'he_huis',
      },
    ]);
    expect(h.gekozen).toEqual(['p-nieuw']);
    const s = await inHuis.stand();
    expect(s.bezig).toBe(false);
    expect(s.fout).toBeNull();
    expect(s.assistent).toEqual({ id: 'p-nieuw', naam: 'SunArc', wekwoord: 'he_huis', eigen: true });
    expect(s.addons.every((a) => a.staat === 'aan')).toBe(true);
  });

  it('zonder Hé huis of zonder openWakeWord: een spraakassistent zonder wekwoord', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }] });
    await new InHuis(h.deuren).start('en');
    expect(h.bevestigd).toEqual([]);
    expect(h.gemaakt[0]).toMatchObject({ language: 'en', tts_language: 'en_GB', wake_word_entity: null, wake_word_id: null });
  });

  it('een bestaande "SunArc" blijft zoals hij is, en wordt gekozen', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }], assistenten: [{ id: 'p-oud', naam: 'SunArc', wekwoord: null }] });
    await new InHuis(h.deuren).start('nl');
    expect(h.gemaakt).toEqual([]);
    expect(h.gekozen).toEqual(['p-oud']);
  });

  it('een spraakassistent van vóór de nieuwe naam ("Smart Climate") is ook van ons (besluit 222)', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }], assistenten: [{ id: 'p-oud', naam: 'Smart Climate', wekwoord: null }] });
    const inHuis = new InHuis(h.deuren);
    expect((await inHuis.stand()).assistent?.id).toBe('p-oud');
    await inHuis.start('nl');
    expect(h.gemaakt).toEqual([]);
    expect(h.gekozen).toEqual(['p-oud']);
  });

  it('zonder Whisper zegt hij wat er mist, en maakt niets', async () => {
    const h = huis({ entiteiten: [{ id: 'tts.piper', naam: 'p' }, { id: 'stt.home_assistant_cloud', naam: 'Home Assistant Cloud' }] });
    const inHuis = new InHuis(h.deuren);
    await inHuis.start('nl');
    expect(h.gemaakt).toEqual([]);
    expect(h.gekozen).toEqual([]);
    expect((await inHuis.stand()).fout).toBe('whisper');
  });

  it('Whisper onder een andere naam telt, net als een andere spraak naar tekst van Wyoming; de cloud niet', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.home_assistant_cloud', naam: 'Home Assistant Cloud', platform: 'cloud' }, { id: 'stt.mijn_verstaan', naam: 'Verstaan', platform: 'wyoming' }, { id: 'tts.piper', naam: 'p' }] });
    const inHuis = new InHuis(h.deuren);
    expect((await inHuis.stand()).addons[0]!.staat).toBe('aan');
    await inHuis.start('nl');
    expect(h.gemaakt[0]!.stt_engine).toBe('stt.mijn_verstaan');
  });

  it('een eigen spraakassistent die in huis verstaat, telt en wordt gekozen; een via de cloud niet', async () => {
    const wp: Entiteit[] = [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }];
    const wolk = huis({ entiteiten: wp, assistenten: [{ id: 'c', naam: 'Home Assistant', wekwoord: null, inHuis: false, voorkeur: true }] });
    expect((await new InHuis(wolk.deuren).stand()).assistent).toBeNull();
    const h = huis({
      entiteiten: wp,
      assistenten: [
        { id: 'c', naam: 'Home Assistant', wekwoord: null, inHuis: false, voorkeur: false },
        { id: 'a', naam: 'Keuken', wekwoord: null, inHuis: true, voorkeur: false },
        { id: 'b', naam: 'Thuis', wekwoord: 'ok_nabu', inHuis: true, voorkeur: true },
      ],
    });
    const inHuis = new InHuis(h.deuren);
    const s = await inHuis.stand();
    // Die Home Assistant voorop heeft eerst; geen knop meer nodig.
    expect(s.assistent).toEqual({ id: 'b', naam: 'Thuis', wekwoord: 'ok_nabu', eigen: false });
    expect(s.volgende).toBeNull();
    await inHuis.start('nl');
    expect(h.gemaakt).toEqual([]);
    expect(h.gekozen).toEqual(['b']);
  });

  it('de gids: opent de add-on die mist, bevestigt wat gevonden is, en maakt aan het eind de spraakassistent', async () => {
    const h = huis({ wekwoorden: ['ok_nabu', 'he_huis'] });
    const k = metKlok(h);
    expect((await k.inHuis.stand()).volgende).toBe('whisper');
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_whisper/info');
    expect((await k.inHuis.stand()).gids).toEqual({ volgende: 'whisper' });
    // Home Assistant vindt Whisper: de gids bevestigt hem in de volgende ronde, zonder nieuwe tik.
    h.vind(gevonden('f1', 'faster-whisper'));
    await k.ronde();
    expect(h.bevestigd).toEqual(['f1']);
    expect((await k.inHuis.stand()).volgende).toBe('piper');
    // Dan Piper, dan openWakeWord.
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_piper/info');
    h.zet({ id: 'tts.piper', naam: 'piper', platform: 'wyoming' });
    await k.ronde();
    expect(h.gemaakt).toEqual([]);
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_openwakeword/info');
    h.vind(gevonden('f3', 'openWakeWord'));
    await k.ronde();
    // Alle drie: de spraakassistent met Hé huis, gekozen; de gids is klaar.
    expect(h.bevestigd).toEqual(['f1', 'f3']);
    expect(h.gemaakt).toHaveLength(1);
    expect(h.gemaakt[0]).toMatchObject({ wake_word_id: 'he_huis' });
    expect(h.gekozen).toEqual(['p-nieuw']);
    const s = await k.inHuis.stand();
    expect(s.gids).toBeNull();
    expect(s.volgende).toBeNull();
  });

  it('de gids: wie het wekwoord niet wil, tikt nog eens en krijgt de spraakassistent zonder', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }] });
    const k = metKlok(h);
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_openwakeword/info');
    await k.ronde();
    // Zonder openWakeWord maakt de gids nog niets: hij wacht op de add-on.
    expect(h.gemaakt).toEqual([]);
    expect((await k.inHuis.stand()).volgende).toBe('assistent');
    expect(await k.inHuis.gids('nl')).toBeNull();
    await k.rustig();
    expect(h.gemaakt[0]).toMatchObject({ wake_word_entity: null });
    expect(h.gekozen).toEqual(['p-nieuw']);
  });

  it('bevestigt alleen wat de Supervisor van een add-on meldt, niet wat Home Assistant in het netwerk vond', async () => {
    const h = huis({ entiteiten: [{ id: 'tts.piper', naam: 'p' }], stromen: [{ flow_id: 'z1', handler: 'wyoming', context: { source: 'zeroconf', title_placeholders: { name: 'Whisper' } } }] });
    const k = metKlok(h);
    expect((await k.inHuis.stand()).addons[0]!.staat).toBe('nee');
    await k.inHuis.gids('nl');
    await k.ronde();
    await k.inHuis.start('nl');
    expect(h.bevestigd).toEqual([]);
    expect(h.gemaakt).toEqual([]);
  });

  it('de gids helpt ook als de spraakassistent er al staat maar Whisper weg is', async () => {
    const h = huis({ entiteiten: [{ id: 'tts.piper', naam: 'piper', platform: 'wyoming' }], assistenten: [{ id: 'p-oud', naam: 'Smart Climate', wekwoord: 'he_huis' }] });
    const k = metKlok(h);
    const s = await k.inHuis.stand();
    expect(s.assistent?.id).toBe('p-oud');
    expect(s.volgende).toBe('whisper');
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_whisper/info');
    await k.ronde();
    expect((await k.inHuis.stand()).gids).not.toBeNull();
    // Whisper weer gevonden: bevestigd, en de bestaande blijft; geen tweede.
    h.vind(gevonden('f1', 'faster-whisper'));
    await k.ronde();
    expect(h.bevestigd).toEqual(['f1']);
    expect(h.gemaakt).toEqual([]);
    const na = await k.inHuis.stand();
    expect(na.gids).toBeNull();
    expect(na.volgende).toBeNull();
  });

  it('de gids: na Whisper het model, als dat te klein is; één keer, en auto slaat hij over', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w', platform: 'wyoming' }] });
    let model: string | null | undefined = 'small-int8';
    h.deuren.model = async () => model;
    const k = metKlok(h);
    expect((await k.inHuis.stand()).volgende).toBe('model');
    // De tik opent de instellingen van Whisper, waar het model staat.
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_whisper/config');
    expect((await k.inHuis.stand()).gids).toEqual({ volgende: 'piper' });
    // Wie zijn model houdt, gaat met de volgende tik gewoon door naar Piper.
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_piper/info');
    // Auto of een groot model: het model is geen stap.
    for (model of ['auto', 'medium-int8', 'turbo']) expect((await metKlok(h).inHuis.stand()).volgende, model).toBe('piper');
    // Niet te lezen, of Whisper staat er niet: dan ook niet.
    model = undefined;
    expect((await metKlok(h).inHuis.stand()).volgende).toBe('piper');
  });

  it('vraagt het model pas als Whisper er is', async () => {
    const h = huis();
    let gevraagd = 0;
    h.deuren.model = async () => (gevraagd++, 'tiny-int8');
    expect((await new InHuis(h.deuren).stand()).volgende).toBe('whisper');
    expect(gevraagd).toBe(0);
  });

  it('de gids helpt met het model, ook als de spraakassistent er al staat', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }], assistenten: [{ id: 'p-oud', naam: 'SunArc', wekwoord: 'he_huis' }] });
    h.deuren.model = async () => 'tiny-int8';
    const k = metKlok(h);
    expect((await k.inHuis.stand()).volgende).toBe('model');
    expect(await k.inHuis.gids('nl')).toBe('/config/app/core_whisper/config');
    expect((await k.inHuis.stand()).volgende).toBeNull();
    expect(h.gemaakt).toEqual([]);
  });

  it('de gids stopt na een uur zonder tik', async () => {
    const h = huis();
    const k = metKlok(h);
    await k.inHuis.gids('nl');
    await k.ronde();
    expect((await k.inHuis.stand()).gids).not.toBeNull();
    k.later(60 * 60_000);
    await k.ronde();
    expect((await k.inHuis.stand()).gids).toBeNull();
  });

  it('zegt welke stap loopt zolang hij bezig is', async () => {
    const h = huis({ entiteiten: [{ id: 'stt.faster_whisper', naam: 'w' }, { id: 'tts.piper', naam: 'p' }] });
    let laat: () => void = () => undefined;
    const inHuis = new InHuis({ ...h.deuren, kies: () => new Promise<void>((r) => (laat = r)) });
    const loopt = inHuis.start('nl');
    await new Promise((r) => setTimeout(r, 0));
    expect(await inHuis.stand()).toMatchObject({ bezig: true, stap: 'kiezen' });
    laat();
    await loopt;
    expect(await inHuis.stand()).toMatchObject({ bezig: false, stap: null, fout: null });
  });

  it('bevestigen via de Supervisor: alleen "ja", en een weigering is een fout', async () => {
    const verzoeken: { url: string; body: unknown }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      verzoeken.push({ url, body: init?.body });
      return new Response(JSON.stringify({ type: 'create_entry' }), { status: 200 });
    }) as typeof fetch;
    await bevestigViaRest('http://supervisor/core/api', 't', 'f 1', f);
    expect(verzoeken).toEqual([{ url: 'http://supervisor/core/api/config/config_entries/flow/f%201', body: '{}' }]);
    const nee = (async () => new Response(JSON.stringify({ type: 'abort', reason: 'not_found' }), { status: 200 })) as typeof fetch;
    await expect(bevestigViaRest('http://supervisor/core/api', 't', 'f1', nee)).rejects.toThrow('bevestigen lukte niet (not_found)');
  });
});
