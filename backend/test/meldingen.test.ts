/*
 * Meldingen in de app (besluit 136): wat aandacht vraagt, met een wachttijd,
 * wat zichzelf oplost naar Eerder, en wat er onthouden wordt.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { LATER_MS, MeldingenStore, schakelVan, wat, type MeldingenBron } from '../src/web/meldingen.js';
import { STANDAARD_MELDINGEN, teSturen } from '../src/web/push.js';

const dirs: string[] = [];
afterEach(async () => {
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true });
});
async function store() {
  const dir = await mkdtemp(join(tmpdir(), 'hems-meldingen-'));
  dirs.push(dir);
  return { dir, s: new MeldingenStore({ logDir: dir }) };
}

const UUR = 3_600_000;
const T0 = Date.UTC(2026, 9, 15, 10, 0, 0);
const leeg = (o: Partial<MeldingenBron> = {}): MeldingenBron => ({ nu: T0, zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null, ...o });
const droger = (sinds: number | null) => ({ id: 'switch.droger', naam: 'De droger', kamer: 'Zolder', kamerId: 'zolder', onbereikbaarSindsMs: sinds });

describe('meldingen (besluit 136)', () => {
  it('laat weg wat de bewoner uitzette, behalve een apparaat dat SunArc regelt (besluit 346)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hems-meldingen-'));
    dirs.push(dir);
    let uit: string[] = ['stil', 'sluip'];
    const s = new MeldingenStore({ logDir: dir, uit: () => uit });
    const airco = { id: 'climate.zolder', naam: 'Airco zolder', kamer: 'Zolder', kamerId: 'zolder', onbereikbaarSindsMs: T0 - 2 * UUR, regelt: true };
    s.bij(leeg({ volgen: [droger(T0 - 2 * UUR), airco], sluip: { dag: '2026-10-15', w: 180, gewoonW: 120, bovenW: 60, nachten: 1 } }));
    expect(s.lijst(T0).actief.map((m) => m.id)).toEqual(['stil:climate.zolder']);
    // Weer aan: wat nog speelt, staat er meteen.
    uit = [];
    expect(s.lijst(T0).actief.map((m) => m.id).sort()).toEqual(['sluip', 'stil:climate.zolder', 'stil:switch.droger']);
    // Een dakvlak hoort bij de panelen, een update bij de versie; rook heeft geen schakelaar.
    expect([schakelVan('dak'), schakelVan('update'), schakelVan('rook'), schakelVan('batterij'), schakelVan('auto')]).toEqual(['panelen', 'versie', null, null, 'auto']);
  });

  it('meldt een apparaat dat uit Home Assistant verdween, na tien minuten, en niet wat je zelf verborg', async () => {
    const { s, dir } = await store();
    const lamp = { id: 'light.hal', naam: 'Lamp hal', kamer: 'Hal', kamerId: 'hal', onbereikbaarSindsMs: null };
    const tv = { id: 'media_player.tv', naam: 'Tv', kamer: 'Woonkamer', kamerId: 'woonkamer', onbereikbaarSindsMs: null };
    const vol = (nu: number, o: Partial<MeldingenBron> = {}) => leeg({ nu, volgen: [droger(null), lamp, tv], ...o });
    s.bij(vol(T0));
    // De droger is weg; de lamp verborg je zelf bij Indeling.
    s.bij(vol(T0 + 60_000, { volgen: [tv], verborgen: ['light.hal'] }));
    expect(s.lijst(T0 + 60_000).actief).toEqual([]);
    s.bij(vol(T0 + 12 * 60_000, { volgen: [tv], verborgen: ['light.hal'] }));
    const nu = s.lijst(T0 + 12 * 60_000).actief;
    expect(nu.map((m) => [m.soort, m.titel])).toEqual([['weg', 'Weg uit Home Assistant: De droger']]);
    expect(nu[0]?.tekst).toContain('Het stond in de zolder.');
    expect(nu[0]?.actie?.href).toBe('jehuis.html#bg/apparaten');
    expect(s.lijst(T0 + 12 * 60_000, 'en').actief[0]?.titel).toBe('Gone from Home Assistant: De droger');
    // Onthouden na een herstart; komt hij terug, dan gaat de melding stil weg, niet naar Eerder.
    await s.bewaar();
    const t = new MeldingenStore({ logDir: dir });
    await t.load();
    expect(t.lijst(T0 + 13 * 60_000).actief.length).toBe(1);
    t.bij(vol(T0 + 20 * 60_000, { verborgen: ['light.hal'] }));
    expect(t.lijst(T0 + 20 * 60_000)).toEqual({ actief: [], eerder: [] });
  });

  it('meldt niets als bijna alles tegelijk weg is: dan is het huis even niet te lezen', async () => {
    const { s } = await store();
    const veel = Array.from({ length: 6 }, (_, i) => ({ id: `light.l${i}`, naam: `Lamp ${i}`, kamer: 'Hal', kamerId: 'hal', onbereikbaarSindsMs: null }));
    s.bij(leeg({ nu: T0, volgen: veel }));
    s.bij(leeg({ nu: T0 + 60_000, volgen: veel.slice(0, 1) }));
    s.bij(leeg({ nu: T0 + 20 * 60_000, volgen: veel.slice(0, 1) }));
    expect(s.lijst(T0 + 20 * 60_000).actief).toEqual([]);
    // Een apparaat zonder kamer dat weer verdwijnt, telt ook.
    s.bij(leeg({ nu: T0 + 21 * 60_000, volgen: veel, zonderRuimte: [{ id: 'switch.stekker', naam: 'Stekker' }] }));
    s.bij(leeg({ nu: T0 + 22 * 60_000, volgen: veel }));
    s.bij(leeg({ nu: T0 + 33 * 60_000, volgen: veel }));
    const nu = s.lijst(T0 + 33 * 60_000).actief;
    expect(nu.map((m) => m.titel)).toEqual(['Weg uit Home Assistant: Stekker']);
    expect(nu[0]?.tekst.startsWith('Haalde je het zelf weg')).toBe(true);
  });

  it('meldt een apparaat dat een uur niet reageert, en zet het naar Eerder als het terug is', async () => {
    const { s } = await store();
    s.bij(leeg({ volgen: [droger(T0 - 30 * 60_000)] }));
    expect(s.lijst(T0).actief).toEqual([]);
    s.bij(leeg({ nu: T0 + 2 * UUR, volgen: [droger(T0 - 30 * 60_000)] }));
    const nu = s.lijst(T0 + 2 * UUR).actief;
    expect(nu.map((m) => m.titel)).toEqual(['De droger reageert niet meer']);
    expect(nu[0]?.actie?.href).toBe('kamer.html#zolder/switch.droger');
    s.bij(leeg({ nu: T0 + 3 * UUR, volgen: [droger(null)] }));
    const l = s.lijst(T0 + 3 * UUR);
    expect(l.actief).toEqual([]);
    expect(l.eerder[0]?.titel).toBe('De droger weer goed');
  });

  it('opent hetzelfde bericht weer als het binnen een etmaal terugkomt, in plaats van een nieuw', async () => {
    const { s } = await store();
    s.bij(leeg({ nu: T0, volgen: [droger(T0 - 2 * UUR)] }));
    s.bij(leeg({ nu: T0 + UUR, volgen: [droger(null)] }));
    s.bij(leeg({ nu: T0 + 5 * UUR, volgen: [droger(T0 + 3 * UUR)] }));
    const l = s.lijst(T0 + 5 * UUR);
    expect(l.actief.length).toBe(1);
    expect(l.eerder.length).toBe(0);
  });

  it('wacht met iets nieuws tien minuten, en kan het negeren', async () => {
    const { s } = await store();
    const bron = (nu: number) => leeg({ nu, zonderRuimte: [{ id: 'light.tuinhuis', naam: 'Lamp tuinhuis' }] });
    s.bij(bron(T0));
    expect(s.lijst(T0).actief).toEqual([]);
    s.bij(bron(T0 + 11 * 60_000));
    expect(s.lijst(T0 + 11 * 60_000).actief.map((m) => m.actie?.label)).toEqual(['Zet in een kamer']);
    expect(s.negeer('nieuw:light.tuinhuis')).toBe(true);
    expect(s.negeer('bestaat:niet')).toBe(false);
    expect(s.lijst(T0 + 12 * 60_000).actief).toEqual([]);
  });

  it('meldt een lege batterij, een vol filter en een stille meter', async () => {
    const { s } = await store();
    s.bij(leeg({
      batterijen: [{ id: 'sensor.knop', naam: 'Schakelaar badkamer', pct: 9, kamerId: 'bad' }, { id: 'sensor.ok', naam: 'Goed', pct: 60, kamerId: null }],
      filters: [{ id: 'sensor.filter', naam: 'Airco zolder', pct: 4, kamerId: 'zolder' }],
      meters: [{ id: 'sensor.p1', naam: 'De slimme meter', laatsteMs: T0 - UUR }],
    }));
    expect(s.lijst(T0).actief.map((m) => m.soort).sort()).toEqual(['batterij', 'filter', 'meter']);
    // Bekijk wijst naar die batterij in de kamer, ook als hij bij een schakelaar hoort.
    expect(s.lijst(T0).actief.find((m) => m.soort === 'batterij')?.actie?.href).toBe('kamer.html#bad/batterij-sensor.knop');
    // Een nieuwe batterij: opgelost, met wat er gebeurde.
    s.bij(leeg({ nu: T0 + UUR, batterijen: [{ id: 'sensor.knop', naam: 'Schakelaar badkamer', pct: 100, kamerId: 'bad' }] }));
    expect(s.lijst(T0 + UUR).eerder.map((m) => m.titel)).toContain('Nieuwe batterij in Schakelaar badkamer');
  });

  it('meldt onder de drempel die de bewoner koos, en nooit als hij dat koos (besluit 149)', async () => {
    const { s } = await store();
    const batterijen = [{ id: 'sensor.knop', naam: 'Knop', pct: 15, kamerId: null }];
    const filters = [{ id: 'sensor.filter', naam: 'Airco zolder', pct: 4, kamerId: 'zolder' }];
    s.bij(leeg({ batterijen, filters, drempels: { batterij: 20, filter: null } }));
    expect(s.lijst(T0).actief.map((m) => m.soort)).toEqual(['batterij']);
    s.bij(leeg({ nu: T0 + UUR, batterijen: [{ ...batterijen[0]!, pct: 90 }], drempels: { batterij: 20, filter: null } }));
    expect(s.lijst(T0 + UUR).eerder[0]?.tekst).toMatch(/^Weer boven de 20%\./);
  });

  it('noemt een nieuwe versie en een mijlpaal één keer, ter informatie', async () => {
    const { s } = await store();
    s.bij(leeg({ versie: { nummer: '0.12.0' } }));
    expect(s.lijst(T0).eerder).toEqual([]);
    s.bij(leeg({ nu: T0 + UUR, versie: { nummer: '0.13.0', eerste: 'Meldingen' }, winterdagen: 12 }));
    s.bij(leeg({ nu: T0 + 2 * UUR, versie: { nummer: '0.13.0', eerste: 'Meldingen' }, winterdagen: 12 }));
    const l = s.lijst(T0 + 2 * UUR);
    expect(l.actief).toEqual([]);
    expect(l.eerder.map((m) => m.titel).sort()).toEqual(['10 winterdagen meegekeken', 'Versie 0.13.0: wat is er nieuw']);
  });

  it('haalt elke melding weg: wat nog speelt tot het voorbij is, wat voorbij is meteen', async () => {
    const { s } = await store();
    s.bij(leeg({ volgen: [droger(T0 - 2 * UUR)], batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 5, kamerId: null }] }));
    expect(s.verwijder('stil:switch.droger')).toBe(true);
    expect(s.lijst(T0).actief.map((m) => m.soort)).toEqual(['batterij']);
    s.bij(leeg({ nu: T0 + UUR, versie: { nummer: '0.13.0' } }));
    s.bij(leeg({ nu: T0 + 2 * UUR, versie: { nummer: '0.14.0', eerste: 'Verwacht naast echt' } }));
    const eerder = s.lijst(T0 + 2 * UUR).eerder;
    expect(eerder.map((m) => m.id)).toContain('versie:0.14.0');
    expect(s.verwijder('versie:0.14.0')).toBe(true);
    expect(s.lijst(T0 + 2 * UUR).eerder.map((m) => m.id)).not.toContain('versie:0.14.0');
    // Komt niet terug bij de volgende ronde.
    s.bij(leeg({ nu: T0 + 3 * UUR, versie: { nummer: '0.14.0' } }));
    expect(s.lijst(T0 + 3 * UUR).eerder.map((m) => m.id)).not.toContain('versie:0.14.0');
    expect(s.verwijder('bestaat:niet')).toBe(false);
    expect(s.verwijder(42)).toBe(false);
  });

  it('wist alles in één keer: wat speelt tot het voorbij is, wat voorbij is meteen (besluit 187)', async () => {
    const { s } = await store();
    s.bij(leeg({ volgen: [droger(T0 - 2 * UUR)], batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 5, kamerId: null }] }));
    s.bij(leeg({ nu: T0 + UUR, volgen: [droger(T0 - 2 * UUR)], batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 5, kamerId: null }], versie: { nummer: '0.13.0' } }));
    s.bij(leeg({ nu: T0 + 2 * UUR, volgen: [droger(T0 - 2 * UUR)], batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 5, kamerId: null }], versie: { nummer: '0.14.0' } }));
    expect(s.lijst(T0 + 2 * UUR).actief.length).toBeGreaterThan(0);
    expect(s.lijst(T0 + 2 * UUR).eerder.length).toBeGreaterThan(0);
    s.verwijderAlles();
    expect(s.lijst(T0 + 2 * UUR)).toEqual({ actief: [], eerder: [] });
    // Wat nog speelt, blijft weg zolang het speelt.
    s.bij(leeg({ nu: T0 + 3 * UUR, volgen: [droger(T0 - 2 * UUR)], batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 5, kamerId: null }], versie: { nummer: '0.14.0' } }));
    expect(s.lijst(T0 + 3 * UUR).actief).toEqual([]);
  });

  it('onthoudt het in een eigen bestand', async () => {
    const { dir, s } = await store();
    s.bij(leeg({ volgen: [droger(T0 - 2 * UUR)] }));
    await s.bewaar();
    const weer = new MeldingenStore({ logDir: dir });
    await weer.load();
    expect(weer.lijst(T0).actief.length).toBe(1);
  });

  it('maakt elke melding in beide talen, en geeft de bel die van de app (besluit 185)', async () => {
    const { s } = await store();
    const bron = (nu: number, sinds: number | null) => leeg({
      nu,
      volgen: [droger(sinds)],
      rookmelders: [{ id: 'melder.keuken', naam: 'Melder keuken', kamer: 'Keuken', kamerId: 'keuken', gevaar: 'rook', sindsMs: nu - 60_000, batterijProbleem: false, vervangenVoor: null }],
      meters: [{ id: 'sensor.p1', naam: 'De slimme meter', naamEn: 'The smart meter', laatsteMs: null }],
    });
    s.bij(bron(T0 + 2 * UUR, T0));
    const en = s.lijst(T0 + 2 * UUR, 'en').actief;
    expect(en.map((m) => m.titel).sort()).toEqual(['De droger no longer responds', 'Smoke in Keuken', 'The smart meter has stopped reporting']);
    expect(en.find((m) => m.id.startsWith('stil:'))?.tekst).toBe('No message for 2 hours. Is it still plugged in, or has the connection gone? It is in Zolder.');
    expect(en.every((m) => m.actie == null || m.actie.label === 'View')).toBe(true);
    // Wat de pagina krijgt, heeft geen tweede taal erin.
    expect(en.some((m) => 'en' in m)).toBe(false);
    expect(s.lijst(T0 + 2 * UUR).actief.map((m) => m.titel).sort()).toEqual(['De droger reageert niet meer', 'De slimme meter levert niets meer', 'Rook in de keuken']);
    // Weer goed: onder Eerder, met de tijd in het Engels; de klok in UTC, zoals in de CI.
    vi.stubEnv('TZ', 'UTC');
    s.bij(leeg({ nu: T0 + 3 * UUR, volgen: [droger(null)] }));
    const eerder = s.lijst(T0 + 3 * UUR, 'en').eerder.find((m) => m.id.startsWith('stil:'))!;
    expect([eerder.titel, eerder.tekst]).toEqual(['De droger working again', 'After 2 hours without a connection. At 13:00.']);
    vi.unstubAllEnvs();
  });

  it('noemt een nieuwe versie in het Engels als die woorden er zijn, en anders in algemene woorden', async () => {
    const { s } = await store();
    s.bij(leeg({ versie: { nummer: '0.59.4' } }));
    s.bij(leeg({ versie: { nummer: '0.59.5', eerste: 'Meldingen in het Engels', eersteEn: 'Notifications in English' } }));
    s.bij(leeg({ versie: { nummer: '0.59.6', eerste: 'Iets nieuws', eersteEn: '' } }));
    expect(s.lijst(T0, 'en').eerder.map((m) => [m.titel, m.tekst])).toEqual([
      ['Version 0.59.5: what is new', 'Notifications in English'],
      ['Version 0.59.6: what is new', 'See what is better.'],
    ]);
  });
});

describe('een stekker zonder kamer (18-11)', () => {
  it('staat één keer in de bel: als stekker die nog niet op zon staat, niet ook als nieuw in Home Assistant', () => {
    const ids = wat(leeg({ zonderRuimte: [{ id: 'stekker-heater', naam: 'Heater' }, { id: 'light.tuinhuis', naam: 'Lamp tuinhuis' }], stekkers: [{ id: 'stekker-heater', naam: 'Heater', opZon: false, meter: null, meterErin: true }] })).map((m) => m.id);
    expect(ids).toEqual(['nieuw:light.tuinhuis', 'stekker:stekker-heater']);
    // Op zon, maar nog zonder kamer: dan wel de melding om hem in een kamer te zetten.
    const opZon = wat(leeg({ zonderRuimte: [{ id: 'stekker-heater', naam: 'Heater' }], stekkers: [{ id: 'stekker-heater', naam: 'Heater', opZon: true, meter: null, meterErin: true }] })).map((m) => m.id);
    expect(opZon).toEqual(['nieuw:stekker-heater']);
  });
});

describe('de woorden uit een recept (rapport 3, F2)', () => {
  const stekker = { id: 'switch.heater', naam: 'Heater', opZon: false, meter: null, meterErin: true };

  it('maakt de tekst en de link bij het tonen, niet uit wat er bewaard is', async () => {
    const { dir, s } = await store();
    s.bij(leeg({ stekkers: [stekker] }));
    await s.bewaar();
    // Zoals na een update: de bewaarde woorden en de link zijn van een oudere versie.
    const pad = join(dir, 'meldingen.json');
    const b = JSON.parse(await readFile(pad, 'utf-8')) as { meldingen: Record<string, unknown>[] };
    expect(b.meldingen[0]?.['recept']).toEqual({ sleutel: 'stekker', waarden: { naam: 'Heater' } });
    b.meldingen[0] = { ...b.meldingen[0], titel: 'Oude woorden', actie: { label: 'Naar Opbrengst', href: 'regeling.html#opzon' }, en: { titel: 'Old words', tekst: 'Old' } };
    await writeFile(pad, JSON.stringify(b), 'utf-8');
    const weer = new MeldingenStore({ logDir: dir });
    await weer.load();
    const nl = weer.lijst(T0).actief[0]!;
    expect([nl.titel, nl.actie?.href]).toEqual(['Stekker gevonden: Heater', 'apparaten.html']);
    expect(weer.lijst(T0, 'en').actief[0]?.titel).toBe('Smart plug found: Heater');
    // Het recept gaat niet mee naar de pagina.
    expect('recept' in nl).toBe(false);
  });

  it('een melding van voor het recept houdt zijn woorden, met de link van nu', async () => {
    const { dir } = await store();
    const oud = (id: string, href: string) => ({ id, soort: 'stekker', titel: `Oud ${id}`, tekst: 'Je ziet hem bij Opbrengst.', actie: { label: 'Bekijk', href }, sindsMs: T0, opgelostMs: null, aandacht: true, en: { titel: `Old ${id}`, tekst: 'Old', actie: { label: 'View' } } });
    const bestand = {
      versie: 1,
      meldingen: [oud('a', 'regeling.html#opzon'), oud('b', 'opbrengst.html#maand'), oud('c', 'kamer.html#zolder'), { ...oud('d', 'apparaten.html'), recept: { sleutel: 'bestaatNiet', waarden: {} } }],
      negeer: [],
      laatsteVersie: null,
      mijlpalen: [],
    };
    await writeFile(join(dir, 'meldingen.json'), JSON.stringify(bestand), 'utf-8');
    const s = new MeldingenStore({ logDir: dir });
    await s.load();
    const lijst = s.lijst(T0).actief;
    expect(lijst.map((m) => [m.id, m.titel, m.actie?.href]).sort()).toEqual([
      ['a', 'Oud a', 'apparaten.html'],
      ['b', 'Oud b', 'energie.html#maand'],
      ['c', 'Oud c', 'kamer.html#zolder'],
      ['d', 'Oud d', 'apparaten.html'],
    ]);
    expect(s.lijst(T0, 'en').actief.map((m) => m.actie?.label)).toEqual(['View', 'View', 'View', 'View']);
  });

  it('geeft de telefoon de melding in de taal van de bewoner', async () => {
    const { s } = await store();
    s.bij(leeg({ nu: T0 + 2 * UUR, volgen: [droger(T0)] }));
    const ruw = s.lijst(T0 + 2 * UUR, 'ruw').actief;
    const telefoon = { id: 'd', naam: 'Pixel 8', dienst: 'mobile_app_pixel_8', account: 'u' };
    const engels = { account: 'u', keus: { ...STANDAARD_MELDINGEN }, telefoon, taal: 'en' as const };
    const { berichten } = teSturen(ruw, [engels], {}, T0 + 2 * UUR, 'Europe/Amsterdam');
    expect(berichten.map((b) => b.titel)).toEqual(['De droger no longer responds']);
  });

  it('maakt elk recept in beide talen, zonder lege woorden', () => {
    const alle = wat(
      leeg({
        nu: T0 + 2 * UUR,
        zonderRuimte: [{ id: 'light.nieuw', naam: 'Nieuwe lamp' }],
        volgen: [droger(T0)],
        batterijen: [{ id: 'sensor.knop', naam: 'Knop', pct: 3, kamerId: 'hal' }],
        filters: [{ id: 'sensor.filter', naam: 'Filter', pct: 2, kamerId: null }],
        rookmelders: [{ id: 'melder', naam: 'Melder', kamer: 'Keuken', kamerId: 'keuken', gevaar: 'co', sindsMs: T0, batterijProbleem: true, vervangenVoor: '2026-12-01' }],
        update: { nieuw: '0.300.0', nu: '0.288.0' },
        koppeling: { nodig: 'bijwerken' },
        meters: [{ id: 'sensor.p1', naam: 'Meter', laatsteMs: null }],
        panelen: { voorstel: true },
        stekkers: [{ ...stekker, meter: 'sensor.heater_w', meterErin: false }],
        sluip: { dag: '2026-10-15', w: 180, gewoonW: 120, bovenW: 60, nachten: 2 },
        kamers: { nieuw: [{ id: 'serre', naam: 'Serre', etage: 'bg' }], weg: [{ id: 'hok', naam: 'Hok', etage: 'bg' }] },
        klopt: [{ soort: 'weer', sindsMs: T0 }],
      }),
    );
    const sleutels = new Set(alle.map((m) => m.recept?.sleutel));
    expect([...sleutels].sort()).toEqual(['batterij', 'filter', 'kamers', 'klopt', 'koppeling', 'meter', 'nieuw', 'panelen', 'rook', 'rookBatterij', 'sluip', 'stekker', 'stekkerMeter', 'stil', 'update', 'vervangen']);
    for (const m of alle) {
      expect(m.titel.length * m.tekst.length * m.en.titel.length * m.en.tekst.length, m.id).toBeGreaterThan(0);
      expect(m.titel, m.id).not.toBe(m.en.titel);
    }
  });

  it('vraagt om te koppelen met dezelfde knop als Toegang, en gaat weg als het klopt (blok 2c)', async () => {
    const { s } = await store();
    s.bij(leeg({ nu: T0, koppeling: { nodig: 'toevoegen' } }));
    const [m] = s.lijst(T0).actief;
    expect(m).toMatchObject({ id: 'koppeling:toevoegen', soort: 'koppeling', titel: 'SunArc Link ontbreekt nog', later: true, actie: { label: 'Bekijk en koppel', href: 'toegang.html#koppeling' } });
    expect(s.lijst(T0, 'en').actief[0]!.titel).toBe('SunArc Link is missing');
    // Gekoppeld: de melding gaat vanzelf weg.
    s.bij(leeg({ nu: T0 + 60_000, koppeling: null }));
    expect(s.lijst(T0 + 60_000).actief.filter((x) => x.soort === 'koppeling')).toEqual([]);
  });

  it('laat SunArc Link een week weg na Later, ook na Alles wissen en een herstart (besluit 443)', async () => {
    const { s, dir } = await store();
    const zelf = (st: MeldingenStore, nu: number) => {
      st.bij(leeg({ nu, koppeling: { nodig: 'zelf' } }));
      return st.lijst(nu).actief.filter((x) => x.soort === 'koppeling').length;
    };
    expect(zelf(s, T0)).toBe(1);
    expect(s.verwijder('koppeling:zelf', T0)).toBe(true);
    expect(zelf(s, T0 + 60_000)).toBe(0);
    await s.bewaar();
    const later = new MeldingenStore({ logDir: dir });
    await later.load();
    expect(zelf(later, T0 + LATER_MS - 1)).toBe(0);
    expect(zelf(later, T0 + LATER_MS + 1)).toBe(1);
    later.verwijderAlles(T0 + LATER_MS + 1);
    expect(zelf(later, T0 + LATER_MS + 2)).toBe(0);
    expect(zelf(later, T0 + 2 * LATER_MS + 2)).toBe(1);
  });
});
