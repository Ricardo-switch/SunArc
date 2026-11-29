/*
 * Bijwerken vanuit de app (21 oktober 2026): de update-entiteit van de eigen
 * add-on, wat er nieuw is uit addon/CHANGELOG.md, en een smalle deur die
 * alleen update.install op die ene entiteit doorlaat.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { HaClient, type HaEntityState } from '../src/adapters/homeassistant/client.js';
import { changelog, eigenUpdate, leesChangelog, nieuwer, perUitgave, samen, updateView, versieKlaar } from '../src/web/bijwerken.js';
import { wat, type MeldingenBron } from '../src/web/meldingen.js';
import { NIEUW, OP_MAIN, VERSIE } from '../src/version.js';

const update = (state: string, latest: string, extra: Record<string, unknown> = {}): HaEntityState => ({
  entity_id: 'update.smart_climate_update',
  state,
  attributes: { title: 'SunArc', installed_version: '0.46.1', latest_version: latest, in_progress: false, ...extra },
  last_changed: '2026-10-21T10:00:00Z',
  last_updated: '2026-10-21T10:00:00Z',
});

describe('bijwerken (21 oktober 2026)', () => {
  it('houdt addon/CHANGELOG.md gelijk aan wat er nieuw is (npm run changelog)', async () => {
    const bestand = await readFile(fileURLToPath(new URL('../../addon/CHANGELOG.md', import.meta.url)), 'utf8');
    expect(bestand.replace(/\r\n/g, '\n')).toBe(changelog(NIEUW, OP_MAIN));
    // En de app leest hem weer terug, uitgave voor uitgave.
    const terug = leesChangelog(bestand);
    const groepen = perUitgave(NIEUW, OP_MAIN);
    expect(terug.map((n) => n.versie)).toEqual(groepen.map((g) => g[0]!.versie));
    const g0 = groepen[0]!;
    expect(terug[0]).toEqual({ versie: g0[0]!.versie, ...samen(g0), ...(g0.some((n) => n.en) ? { en: samen(g0.map((n) => n.en ?? n)) } : {}) });
  });

  it('houdt de lijst van main bij: elke versie bestaat, de nieuwste eerst, en de bovenste is de versie van nu of ouder', () => {
    const versies = NIEUW.map((n) => n.versie);
    for (const v of OP_MAIN) expect(versies).toContain(v);
    expect([...OP_MAIN].sort((a, b) => (nieuwer(a, b) ? -1 : 1))).toEqual([...OP_MAIN]);
    expect(nieuwer(OP_MAIN[0]!, VERSIE)).toBe(false);
  });

  it('zet versies die alleen op beta stonden onder de uitgave die ze naar main bracht (6 november 2026)', () => {
    const nieuw = [
      { versie: '0.50.1', datum: '2026-10-28', opgelost: ['Nog op beta'] },
      { versie: '0.50.0', datum: '2026-10-27', nieuw: ['Groot'], en: { nieuw: ['Big'] } },
      { versie: '0.49.1', datum: '2026-10-26', opgelost: ['Klein'], en: { opgelost: ['Small'] } },
      { versie: '0.49.0', datum: '2026-10-25', beter: ['Sneller'] },
      { versie: '0.48.0', datum: '2026-10-24', nieuw: ['Eerder'] },
      { versie: '0.47.0', datum: '2026-10-23', nieuw: ['Oud'] },
    ];
    expect(perUitgave(nieuw, ['0.50.0', '0.48.0']).map((g) => g.map((n) => n.versie))).toEqual([['0.50.1'], ['0.50.0', '0.49.1', '0.49.0'], ['0.48.0'], ['0.47.0']]);
    const md = changelog(nieuw, ['0.50.0', '0.48.0']);
    expect(md).toContain('## 0.50.0\n\n*27 oktober 2026 · 0.49.0 – 0.50.0*');
    expect(md).not.toContain('## 0.49.1');
    expect(leesChangelog(md)[1]).toEqual({ versie: '0.50.0', nieuw: ['Groot'], beter: ['Sneller'], opgelost: ['Klein'], en: { nieuw: ['Big'], beter: ['Sneller'], opgelost: ['Small'] } });
    // Zonder lijst staat elke versie apart, zoals vroeger.
    expect(leesChangelog(changelog(nieuw)).map((n) => n.versie)).toEqual(nieuw.map((n) => n.versie));
  });

  it('vergelijkt versies, en vindt de update van de eigen add-on', () => {
    expect(nieuwer('0.47.0', '0.46.1')).toBe(true);
    expect(nieuwer('0.46.10', '0.46.9')).toBe(true);
    expect(nieuwer('v1.0.0', '0.99.0')).toBe(true);
    expect(nieuwer('0.46.1', '0.46.1')).toBe(false);
    const ander = { ...update('on', '2.0.0'), entity_id: 'update.iets_anders', attributes: { title: 'Iets anders' } };
    expect(eigenUpdate([ander, update('off', '0.46.1')])?.entity_id).toBe('update.smart_climate_update');
    expect(eigenUpdate([ander])).toBeNull();
    // Vóór besluit 222 heette de add-on Smart Climate.
    expect(eigenUpdate([ander, update('on', '0.94.0', { title: 'Smart Climate' })])?.entity_id).toBe('update.smart_climate_update');
  });

  it('vindt ook de update van SunArc beta, en nooit die van de andere add-on (29 november 2026)', () => {
    const gewoon = update('on', '0.178.3');
    const beta = { ...update('on', '0.261.0-beta', { title: 'SunArc beta', installed_version: '0.259.0-beta' }), entity_id: 'update.sunarc_beta_update' };
    // Alleen de een of de ander: die is het, ook als de Supervisor de naam nog niet gaf.
    expect(eigenUpdate([beta])).toBe(beta);
    expect(eigenUpdate([beta], 'SunArc beta')).toBe(beta);
    expect(eigenUpdate([beta], 'SunArc')).toBeNull();
    expect(eigenUpdate([gewoon], 'SunArc beta')).toBeNull();
    // Allebei: alleen met de naam, in elke volgorde.
    for (const rij of [[gewoon, beta], [beta, gewoon]]) {
      expect(eigenUpdate(rij, 'SunArc')).toBe(gewoon);
      expect(eigenUpdate(rij, 'SunArc beta')).toBe(beta);
      expect(eigenUpdate(rij)).toBeNull();
    }
  });

  it('leest een versie van beta als getal, ook bij een kleine stap (29 november 2026)', () => {
    expect(nieuwer('0.261.1-beta', '0.261.0')).toBe(true);
    expect(nieuwer('0.261.0-beta', '0.261.0')).toBe(false);
    expect(nieuwer('0.261.0-beta', '0.261.1')).toBe(false);
    const s = update('on', '0.261.1-beta', { title: 'SunArc beta' });
    expect(updateView('0.261.0', s, null, true)).toMatchObject({ beschikbaar: true, nieuwste: '0.261.1' });
    expect(updateView('0.261.1', s, null, true).beschikbaar).toBe(false);
  });

  it('zegt alleen dat een versie klaarstaat als hij nieuwer is dan wat draait (30 november 2026)', () => {
    const beta = update('on', '0.262.1-beta', { title: 'SunArc beta' });
    expect(versieKlaar('0.262.0', beta)).toBe('0.262.1');
    // Net bijgewerkt: Home Assistant laat hem nog even klaarstaan.
    expect(versieKlaar('0.262.1', beta)).toBeNull();
    expect(versieKlaar('0.263.0', beta)).toBeNull();
    expect(versieKlaar('0.262.0', update('off', '0.262.1'))).toBeNull();
    expect(versieKlaar('0.262.0', { ...beta, attributes: { title: 'SunArc beta' } })).toBeNull();
    expect(versieKlaar('0.262.0', null)).toBeNull();
  });

  it('toont op beta alleen wat de versie van nu nog niet kent, op main alles (29 november 2026)', () => {
    const oud = [
      { versie: '0.261.0', datum: '2026-11-29', nieuw: ['Al gezien'], en: { nieuw: ['Seen before'] } },
      { versie: '0.260.0', datum: '2026-11-29', beter: ['Ook al gezien'] },
      { versie: '0.178.2', datum: '2026-11-11', opgelost: ['Op main'] },
    ];
    const md = changelog([{ versie: '0.261.1', datum: '2026-11-29', opgelost: ['Echt nieuw'], en: { opgelost: ['Really new'] } }, ...oud], ['0.178.2']);
    // Op beta staat alles sinds main onder één versie.
    expect(leesChangelog(md)[0]).toMatchObject({ versie: '0.261.1', nieuw: ['Al gezien'], beter: ['Ook al gezien'], opgelost: ['Echt nieuw'] });
    const beta = update('on', '0.261.1-beta', { title: 'SunArc beta' });
    expect(updateView('0.261.0', beta, md, true, 'nl', oud).notities).toEqual([{ versie: '0.261.1', nieuw: [], beter: [], opgelost: ['Echt nieuw'] }]);
    expect(updateView('0.261.0', beta, md, true, 'en', oud).notities).toEqual([{ versie: '0.261.1', nieuw: [], beter: [], opgelost: ['Really new'] }]);
    expect(updateView('0.178.2', update('on', '0.261.1'), md, true, 'nl', oud).notities[0]).toMatchObject({ nieuw: ['Al gezien'], opgelost: ['Echt nieuw'] });
  });

  it('zegt wat er klaarstaat, met alleen de versies na die van nu', () => {
    const md = changelog([
      { versie: '0.48.0', datum: '2026-10-25', nieuw: ['Iets moois'] },
      { versie: '0.47.0', datum: '2026-10-22', opgelost: ['Een fout'] },
      { versie: '0.46.1', datum: '2026-10-21', opgelost: ['Al binnen'] },
    ]);
    const v = updateView('0.46.1', update('on', '0.47.0'), md, true);
    expect(v).toMatchObject({ beschikbaar: true, nu: '0.46.1', nieuwste: '0.47.0', bezig: false, magBijwerken: true });
    expect(v.notities.map((n) => n.versie)).toEqual(['0.47.0']);
    expect(updateView('0.46.1', update('off', '0.46.1'), md, true)).toMatchObject({ beschikbaar: false, notities: [] });
    expect(updateView('0.46.1', update('on', '0.47.0', { in_progress: true }), null, false)).toMatchObject({ beschikbaar: true, bezig: true, notities: [], magBijwerken: false });
    expect(updateView('0.46.1', null, null, true).beschikbaar).toBe(false);
  });

  it('geeft wat er klaarstaat in de taal van de app, en Nederlands als een versie geen Engels heeft (besluit 185)', () => {
    const md = changelog([
      { versie: '0.48.0', datum: '2026-10-25', nieuw: ['Iets moois'], opgelost: ['Een fout'], en: { nieuw: ['Something nice'], opgelost: ['A bug'] } },
      { versie: '0.47.0', datum: '2026-10-22', beter: ['Sneller'] },
    ]);
    expect(md).toContain('*English*');
    expect(md).toContain('**Fixed**');
    const en = updateView('0.46.1', update('on', '0.48.0'), md, true, 'en');
    // Eén overzicht sinds de versie van nu, onder de nieuwste.
    expect(en.notities).toEqual([{ versie: '0.48.0', nieuw: ['Something nice'], beter: ['Sneller'], opgelost: ['A bug'] }]);
    const nl = updateView('0.46.1', update('on', '0.48.0'), md, true);
    expect(nl.notities).toEqual([{ versie: '0.48.0', nieuw: ['Iets moois'], beter: ['Sneller'], opgelost: ['Een fout'] }]);
  });

  it('zet een melding klaar, die na het bijwerken onder Eerder komt', () => {
    const bron: MeldingenBron = { nu: Date.UTC(2026, 9, 21), zonderRuimte: [], volgen: [], batterijen: [], filters: [], meters: [], versie: null, winterdagen: null, update: { nieuw: '0.47.0', nu: '0.46.1' } };
    const [m, ...rest] = wat(bron);
    expect(rest).toEqual([]);
    expect(m).toMatchObject({ id: 'update:0.47.0', soort: 'update', aandacht: true, titel: 'Versie 0.47.0 staat klaar' });
    expect(m?.klaar?.titel).toBe('Bijgewerkt naar 0.47.0');
    expect(wat({ ...bron, update: null })).toEqual([]);
  });

  it('laat alleen update.install op de eigen update door, zonder velden', async () => {
    const eigen = 'update.smart_climate_update';
    const client = new HaClient({ url: 'http://127.0.0.1:1', token: 'x', allowUpdate: () => eigen });
    const geweigerd = async (domain: string, service: string, data: Record<string, unknown>, target: Record<string, unknown>) => {
      await expect(client.callService(domain, service, data, target)).rejects.toThrow(/Schrijven staat uit/);
    };
    await geweigerd('update', 'install', {}, { entity_id: 'update.iets_anders' });
    await geweigerd('update', 'install', { backup: true }, { entity_id: eigen });
    await geweigerd('update', 'skip', {}, { entity_id: eigen });
    await geweigerd('climate', 'set_temperature', {}, { entity_id: eigen });
    await geweigerd('update', 'install', {}, { entity_id: eigen, area_id: 'woonkamer' });
    // Zoeken naar updates (testerronde, november 2026): alleen update_entity op de eigen update.
    await geweigerd('homeassistant', 'update_entity', {}, { entity_id: 'update.iets_anders' });
    await geweigerd('homeassistant', 'update_entity', {}, { entity_id: 'climate.woonkamer' });
    await geweigerd('homeassistant', 'update_entity', { force: true }, { entity_id: eigen });
    await geweigerd('homeassistant', 'restart', {}, { entity_id: eigen });
    await geweigerd('homeassistant', 'reload_all', {}, {});
    // Zonder eigen update is de deur dicht.
    const dicht = new HaClient({ url: 'http://127.0.0.1:1', token: 'x', allowUpdate: () => null });
    await expect(dicht.callService('update', 'install', {}, { entity_id: eigen })).rejects.toThrow(/Schrijven staat uit/);
  });
});
