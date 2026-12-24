import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { LOSSE_APP_FILE, LosseAppStore, leesLosseApp, schoonAdres, toetsAdres, viaVan, type LosseAppBron } from '../src/web/losse-app.js';

/** Wat Home Assistant antwoordt per opdracht; wat er niet bij staat kent hij niet. */
const bron = (ws: Record<string, unknown>, ts: Awaited<ReturnType<LosseAppBron['tailscale']>> = null): LosseAppBron => ({
  vraag: async (type) => ws[type] ?? null,
  tailscale: async () => ts,
});
const KLAAR = { 'sunarc/losse_app': { slug: 'be80ef2d_hems_climate' } };
const HTTP = { use_x_forwarded_for: true, trusted_proxies: ['127.0.0.1/32'] };

describe('de losse app op je telefoon (besluit 441)', () => {
  it('neemt van een adres alleen de naam en de poort, en alleen met https', () => {
    expect(schoonAdres(' https://thuis.voorbeeld.nl/lovelace/0?x=1 ')).toBe('https://thuis.voorbeeld.nl');
    expect(schoonAdres('homeassistant.tail1234.ts.net:8443')).toBe('https://homeassistant.tail1234.ts.net:8443');
    for (const fout of ['', 'http://thuis.voorbeeld.nl', 'https://jan:geheim@thuis.voorbeeld.nl', 'https://homeassistant', 'javascript:alert(1)', 'https://', 'https://a b.nl', null, 12]) expect(schoonAdres(fout), String(fout)).toBeNull();
    expect([viaVan('https://abc.ui.nabu.casa'), viaVan('https://ha.tail1.ts.net:8443'), viaVan('https://nabu.casa.voorbeeld.nl')]).toEqual(['nabu', 'tailscale', 'eigen']);
  });

  it('is meteen klaar met Nabu Casa en de koppeling', async () => {
    const v = await leesLosseApp(bron({ ...KLAAR, 'cloud/status': { logged_in: true, remote_domain: 'abc.ui.nabu.casa', prefs: { remote_enabled: true } } }), null);
    expect(v).toMatchObject({ klaar: true, via: 'nabu', url: 'https://abc.ui.nabu.casa/sunarc', nabu: { ingelogd: true, opAfstand: true } });
  });

  it('noemt geen adres als toegang op afstand uit staat, en geen link zonder koppeling', async () => {
    const uit = await leesLosseApp(bron({ ...KLAAR, 'cloud/status': { logged_in: true, remote_domain: 'abc.ui.nabu.casa', prefs: { remote_enabled: false } } }), null);
    expect(uit).toMatchObject({ adres: null, url: null, nabu: { ingelogd: true, opAfstand: false } });
    expect(await leesLosseApp(bron({}), 'https://thuis.voorbeeld.nl')).toMatchObject({ klaar: false, adres: 'https://thuis.voorbeeld.nl', url: null, nabu: null, tailscale: null, doorgelaten: null });
  });

  it('neemt het adres uit Home Assistant alleen met https; wat de bewoner gaf gaat voor', async () => {
    expect(await leesLosseApp(bron({ ...KLAAR, get_config: { external_url: 'http://thuis.voorbeeld.nl:8123' } }), null)).toMatchObject({ adres: null });
    const extern = bron({ ...KLAAR, get_config: { external_url: 'https://thuis.voorbeeld.nl/' } });
    expect(await leesLosseApp(extern, null)).toMatchObject({ url: 'https://thuis.voorbeeld.nl/sunarc', via: 'eigen' });
    expect(await leesLosseApp(extern, 'https://ha.tail1.ts.net')).toMatchObject({ url: 'https://ha.tail1.ts.net/sunarc', via: 'tailscale' });
  });

  it('ziet hoever Tailscale is, en dat funnel open staat', async () => {
    const ts = (opties: Record<string, unknown>, draait = true) => leesLosseApp(bron(KLAAR, { er: true, draait, opties }), null).then((v) => v.tailscale);
    expect(await ts({ share_homeassistant: 'disabled' })).toEqual({ er: true, draait: true, deelt: false, open: false, poort: 443 });
    // De Supervisor geeft de instellingen vaak leeg terug: dan is het niet bekend, en geen nee.
    expect(await ts({})).toEqual({ er: true, draait: true, deelt: null, open: false, poort: 443 });
    expect(await ts({}, false)).toMatchObject({ draait: false, deelt: false });
    expect(await ts({ share_homeassistant: 'serve', share_on_port: 8443 })).toEqual({ er: true, draait: true, deelt: true, open: false, poort: 8443 });
    expect(await ts({ share_homeassistant: 'funnel' })).toMatchObject({ deelt: true, open: true });
    expect(await ts({ share_homeassistant: 'serve' }, false)).toMatchObject({ draait: false, deelt: false });
  });

  it('ziet of Home Assistant Tailscale doorlaat, en of dat nog bevestigd moet worden', async () => {
    const door = (http: unknown) => leesLosseApp(bron({ 'http/config': http }), null).then((v) => [v.doorgelaten, v.bevestigen]);
    expect(await door({ stable: {}, pending: null, active_config_type: 'stable' })).toEqual([false, false]);
    expect(await door({ stable: HTTP, pending: null, active_config_type: 'stable' })).toEqual([true, false]);
    expect(await door({ stable: { ...HTTP, trusted_proxies: ['127.0.0.0/8'] }, active_config_type: 'stable' })).toEqual([true, false]);
    expect(await door({ stable: { ...HTTP, trusted_proxies: ['127.0.0.10', '172.30.33.0/24'] }, active_config_type: 'stable' })).toEqual([false, false]);
    // Net na het opslaan probeert Home Assistant het uit, en zet het terug als niemand ja zegt.
    expect(await door({ stable: {}, pending: HTTP, active_config_type: 'pending' })).toEqual([true, true]);
    expect(await door({ stable: {}, pending: HTTP, active_config_type: 'stable' })).toEqual([false, false]);
  });

  it('herkent SunArc op een adres, en zegt het als de dienst er niet bij kan', async () => {
    const geef = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    expect(await toetsAdres('https://a.nl', geef(200, { short_name: 'SunArc' }))).toBe('goed');
    expect(await toetsAdres('https://a.nl', geef(200, { short_name: 'Iets' }))).toBe('anders');
    expect(await toetsAdres('https://a.nl', geef(404, {}))).toBe('anders');
    expect(await toetsAdres('https://a.nl', (async () => { throw new Error('ENOTFOUND'); }) as unknown as typeof fetch)).toBe('onbekend');
  });

  describe('het bestand', () => {
    let dir = '';
    afterEach(() => rm(dir, { recursive: true, force: true }));
    it('bewaart alleen het adres, en leest niets wat er niet hoort', async () => {
      dir = await mkdtemp(join(tmpdir(), 'losse-app-'));
      const s = new LosseAppStore(dir);
      await s.load();
      expect(s.adres).toBeNull();
      await s.save('https://thuis.voorbeeld.nl');
      expect(JSON.parse(await readFile(join(dir, LOSSE_APP_FILE), 'utf-8'))).toEqual({ versie: 1, adres: 'https://thuis.voorbeeld.nl' });
      const weer = new LosseAppStore(dir);
      await weer.load();
      expect(weer.adres).toBe('https://thuis.voorbeeld.nl');
    });
  });
});
