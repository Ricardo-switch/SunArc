/*
 * De stem van het huis (besluit 141): Piper in Home Assistant geeft het geluid
 * van een zin. Alleen geluid opvragen; geen andere aanroep, en het geluid komt
 * altijd van Home Assistant zelf.
 */
import { describe, expect, it } from 'vitest';

import { kiesStem, kiesTaal, Stem } from '../src/web/stem.js';
import { geldigeStemKeuze, stemOpties, taalVanStem, type StemIn } from '../src/web/stemmen.js';

function nep() {
  const vragen: { url: string; methode: string; body: unknown }[] = [];
  const f = (async (url: string | URL, init?: RequestInit) => {
    vragen.push({ url: String(url), methode: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null });
    if (String(url).endsWith('/api/tts_get_url')) return new Response(JSON.stringify({ url: 'https://buiten.example/api/tts_proxy/abc.mp3', path: '/api/tts_proxy/abc.mp3' }), { status: 200 });
    return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  }) as typeof fetch;
  return { vragen, f };
}

describe('de stem (besluit 141)', () => {
  it('kiest Piper, en anders een lokale stem; nooit een stem uit de cloud', () => {
    expect(kiesStem(['tts.google_translate_nl_nl', 'tts.piper'])).toBe('tts.piper');
    expect(kiesStem(['tts.google_translate_nl_nl', 'tts.wyoming_nl'])).toBe('tts.wyoming_nl');
    expect(kiesStem(['tts.google_translate_nl_nl', 'tts.home_assistant_cloud'])).toBeNull();
    expect(kiesStem(['sensor.x'])).toBeNull();
  });

  it('vraagt het geluid op bij Home Assistant zelf, en maakt dezelfde zin maar één keer', async () => {
    const { vragen, f } = nep();
    const stem = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.piper'], fetch: f });
    const g = await stem.zeg('De wasruimte wacht op zon.');
    expect(g.type).toBe('audio/mpeg');
    expect([...g.data]).toEqual([1, 2, 3]);
    expect(vragen.map((v) => `${v.methode} ${v.url}`)).toEqual(['POST http://ha.local:8123/api/tts_get_url', 'GET http://ha.local:8123/api/tts_proxy/abc.mp3']);
    expect(vragen[0]!.body).toEqual({ engine_id: 'tts.piper', message: 'De wasruimte wacht op zon.', cache: true });
    await stem.zeg('De wasruimte wacht op zon.');
    expect(vragen).toHaveLength(2);
  });

  it('zegt niets zonder lokale stem', async () => {
    const { f } = nep();
    const stem = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => [], fetch: f });
    expect(stem.naam).toBeNull();
    await expect(stem.zeg('Hallo')).rejects.toThrow('geen lokale stem');
  });

  it('spreekt Nederlands: met de taal en een Nederlandse stem erbij (opgelost 15 oktober)', async () => {
    expect(kiesTaal(['en_US', 'nl_BE', 'nl_NL'])).toBe('nl_NL');
    expect(kiesTaal(['en_US', 'nl_BE'])).toBe('nl_BE');
    expect(kiesTaal(['en-US', 'nl'])).toBe('nl');
    expect(kiesTaal(['en_US'])).toBeNull();
    const { vragen, f } = nep();
    const stem = new Stem({
      base: 'http://ha.local:8123',
      token: 't',
      stemmen: () => ['tts.piper'],
      talen: async () => ['en_US', 'nl_NL'],
      stemmenVoor: async (_s, taal) => (taal === 'nl_NL' ? [{ voice_id: 'nl_NL-mls-medium', name: 'mls' }] : []),
      fetch: f,
    });
    await stem.zeg('Hallo');
    expect(vragen[0]!.body).toEqual({ engine_id: 'tts.piper', message: 'Hallo', cache: true, language: 'nl_NL', options: { voice: 'nl_NL-mls-medium' } });
    // Zonder Nederlands: geen Engels geluid, maar een fout, zodat de pagina een andere stem kiest.
    const engels = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.piper'], talen: async () => ['en_US'], fetch: f });
    await expect(engels.zeg('Hallo')).rejects.toThrow('geen Nederlands');
  });

  it('spreekt Engels met een Engelse stem, Brits eerst, en Engelse eenheden (besluit 185)', async () => {
    expect(kiesTaal(['en_US', 'en_GB', 'nl_NL'], 'en')).toBe('en_GB');
    expect(kiesTaal(['nl_NL', 'en-US'], 'en')).toBe('en-US');
    expect(kiesTaal(['nl_NL'], 'en')).toBeNull();
    const { vragen, f } = nep();
    const stem = new Stem({
      base: 'http://ha.local:8123',
      token: 't',
      stemmen: () => ['tts.piper'],
      talen: async () => ['en_GB', 'nl_NL'],
      stemmenVoor: async (_s, taal) => (taal === 'en_GB' ? [{ voice_id: 'en_GB-alba-medium', name: 'alba' }] : [{ voice_id: 'nl_NL-mls-medium', name: 'mls' }]),
      fetch: f,
    });
    await stem.zeg('The panels gave 4 kWh.', 'en');
    expect(vragen[0]!.body).toEqual({ engine_id: 'tts.piper', message: 'The panels gave 4 kilowatt hours.', cache: true, language: 'en_GB', options: { voice: 'en_GB-alba-medium' } });
    // Dezelfde zin in een andere taal is een ander geluid; Nederlands blijft Nederlands.
    await stem.zeg('Hallo', 'nl');
    expect(vragen.at(-2)!.body).toMatchObject({ language: 'nl_NL', options: { voice: 'nl_NL-mls-medium' } });
    expect(await stem.taalVoor('en')).toEqual({ stem: 'tts.piper', taal: 'en_GB', voice: 'en_GB-alba-medium' });
    // Zonder Engelse stem een fout, zodat de pagina de stem van het apparaat kiest.
    const alleenNl = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.piper'], talen: async () => ['nl_NL'], fetch: f });
    await expect(alleenNl.zeg('Hello', 'en')).rejects.toThrow('geen Engels');
  });
});

describe('de stem kiezen (besluit 212)', () => {
  it('maakt een korte lijst: Google HD per vrouw of man, Piper zonder mls, en het apparaat', () => {
    const opties = stemOpties(
      new Map([
        ['tts.google_cloud', ['nl-NL-Chirp3-HD-Kore', 'nl-NL-Chirp3-HD-Charon', 'nl-NL-Chirp3-HD-Onbekend', 'nl-NL-Wavenet-F']],
        ['tts.piper', ['nl_NL-mls-medium', 'nl_BE-nathalie-medium', 'nl_NL-pim-medium']],
      ]),
    );
    expect(opties.map((o) => `${o.naam}:${o.geslacht}:${o.soort}`)).toEqual(['Kore:vrouw:hd', 'Charon:man:hd', 'Nathalie:vrouw:huis', 'Pim:man:huis', 'Dit apparaat:null:apparaat']);
    expect(opties[0]!.id).toBe('tts.google_cloud|nl-NL-Chirp3-HD-Kore');
    expect(geldigeStemKeuze('tts.google_cloud|nl-NL-Chirp3-HD-Kore')).toBe(true);
    expect(geldigeStemKeuze('apparaat')).toBe(true);
    expect(geldigeStemKeuze(null)).toBe(true);
    expect(geldigeStemKeuze('climate.beneden|x')).toBe(false);
    expect(taalVanStem('nl-NL-Chirp3-HD-Kore')).toBe('nl-NL');
    expect(taalVanStem('nl_BE-nathalie-medium')).toBe('nl_BE');
  });

  it('spreekt met de gekozen stem, ook uit de cloud als de bewoner die koos', async () => {
    const { vragen, f } = nep();
    let keuze: string | null = 'tts.google_cloud|nl-NL-Chirp3-HD-Kore';
    const stem = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.piper', 'tts.google_cloud'], keuze: () => keuze, fetch: f });
    expect(stem.naam).toBe('tts.google_cloud');
    expect(stem.keuze).toBe('huis');
    await stem.zeg('Hallo');
    expect(vragen[0]!.body).toEqual({ engine_id: 'tts.google_cloud', message: 'Hallo', cache: true, language: 'nl-NL', options: { voice: 'nl-NL-Chirp3-HD-Kore' } });
    // Het apparaat: dan geen stem uit Home Assistant.
    keuze = 'apparaat';
    expect(stem.naam).toBeNull();
    expect(stem.keuze).toBe('apparaat');
    // Een stem die er niet meer is: vanzelf, zoals eerst.
    keuze = 'tts.weg|x';
    expect(stem.naam).toBe('tts.piper');
    expect(stem.keuze).toBeNull();
  });

  it('laat een stem horen voordat je kiest, maar alleen een die Home Assistant kent', async () => {
    const { vragen, f } = nep();
    const stem = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.piper'], fetch: f });
    await stem.voorbeeld('tts.piper|nl_BE-nathalie-medium', 'Hallo, ik ben je huis.');
    expect(vragen[0]!.body).toMatchObject({ engine_id: 'tts.piper', language: 'nl_BE', options: { voice: 'nl_BE-nathalie-medium' } });
    await expect(stem.voorbeeld('tts.ander|x', 'Hallo')).rejects.toThrow('die stem kent Home Assistant niet');
  });
});

describe('elke dienst die er is (besluit 444)', () => {
  it('herkent Gemini aan zijn stemmen, en een andere dienst krijgt zijn eigen stemmen', () => {
    const opties = stemOpties(
      new Map<string, readonly StemIn[]>([
        ['tts.google_ai_tts', ['kore', 'zephyr', 'puck', 'leda', 'onbekend']],
        ['tts.openai_tts', [{ voice_id: 'nova', name: 'nova' }]],
        ['tts.google_translate_nl_nl', []],
      ]),
    );
    expect(opties.map((o) => `${o.naam}:${o.soort}`)).toEqual(['Kore:gemini', 'Leda:gemini', 'Zephyr:gemini', 'Puck:gemini', 'Nova:anders', 'Google Translate:anders', 'Dit apparaat:apparaat']);
    expect(opties[0]!.id).toBe('tts.google_ai_tts|kore');
    expect(geldigeStemKeuze('tts.google_ai_tts|kore')).toBe(true);
  });

  it('noemt een stem niet twee keer als Google Cloud hem ook heeft, behalve de gekozen stem', () => {
    const beide = new Map([
      ['tts.google_cloud', ['nl-NL-Chirp3-HD-Kore']],
      ['tts.google_ai_tts', ['kore', 'zephyr', 'puck']],
    ]);
    expect(stemOpties(beide).filter((o) => o.naam === 'Kore').map((o) => o.soort)).toEqual(['hd']);
    expect(stemOpties(beide, 'nl', 'tts.google_ai_tts|kore').filter((o) => o.naam === 'Kore').map((o) => o.soort)).toEqual(['hd', 'gemini']);
  });

  it('spreekt met de stem in huis als de stem van internet niets geeft, en onthoudt dat niet', async () => {
    let gratisOp = true;
    const motoren: string[] = [];
    const f = (async (url: string | URL, init?: RequestInit) => {
      if (String(url).endsWith('/api/tts_get_url')) {
        const motor = (JSON.parse(String(init!.body)) as { engine_id: string }).engine_id;
        motoren.push(motor);
        if (motor === 'tts.google_ai_tts' && gratisOp) return new Response('', { status: 500 });
        return new Response(JSON.stringify({ path: '/api/tts_proxy/abc.mp3' }), { status: 200 });
      }
      return new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }) as typeof fetch;
    const stem = new Stem({ base: 'http://ha.local:8123', token: 't', stemmen: () => ['tts.google_ai_tts', 'tts.piper'], keuze: () => 'tts.google_ai_tts|kore', fetch: f });
    expect([...(await stem.zeg('Hallo')).data]).toEqual([1]);
    expect(motoren).toEqual(['tts.google_ai_tts', 'tts.piper']);
    // De volgende keer probeert hij de gekozen stem gewoon weer.
    gratisOp = false;
    await stem.zeg('Hallo');
    expect(motoren.at(-1)).toBe('tts.google_ai_tts');
  });
});
