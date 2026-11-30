/**
 * Opnieuw verbinden met Home Assistant (besluit 18, aangevuld).
 *
 * Na een herstart van Home Assistant bleef de dienst vaak hangen tot zijn eigen
 * bewaking hem na tien minuten opnieuw startte. De nagebootste Home Assistant
 * hieronder is bij de eerste verbinding nog aan het opstarten, of valt later
 * stil zonder de verbinding te sluiten.
 */

import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';
import { WebSocketServer, type WebSocket as WsSocket } from 'ws';

import { HaClient, type HaClientOptions, type HaEntityState } from '../src/adapters/homeassistant/client.js';
import { onUsablePort } from './ports.js';

const opruimen: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const f of opruimen.splice(0).reverse()) await f();
});

interface Nep {
  readonly url: string;
  /** Wanneer elke verbinding binnenkwam. */
  readonly verbonden: number[];
  readonly sockets: WsSocket[];
  readonly vragen: string[];
  /** Vanaf nu geen enkel antwoord meer, terwijl de verbinding open blijft. */
  stil: boolean;
}

/** `antwoord` mag een bericht overnemen (true) of het gewone antwoord laten geven. */
async function nepHa(antwoord: (nr: number, msg: { type: string; id?: number }, socket: WsSocket) => boolean, begroet: (nr: number) => boolean = () => true): Promise<Nep> {
  const wss = await onUsablePort(
    async () => {
      const server = new WebSocketServer({ port: 0, host: '127.0.0.1' });
      await new Promise<void>((klaar) => server.once('listening', () => klaar()));
      return server;
    },
    (server) => (server.address() as AddressInfo).port,
    (server) => new Promise<void>((klaar) => server.close(() => klaar())),
  );
  const nep: Nep = { url: `http://127.0.0.1:${(wss.address() as AddressInfo).port}`, verbonden: [], sockets: [], vragen: [], stil: false };
  wss.on('connection', (socket) => {
    const nr = nep.verbonden.push(Date.now());
    nep.sockets.push(socket);
    if (begroet(nr)) socket.send(JSON.stringify({ type: 'auth_required' }));
    socket.on('message', (raw) => {
      const msg = JSON.parse(String(raw)) as { type: string; id?: number };
      nep.vragen.push(msg.type);
      if (nep.stil || antwoord(nr, msg, socket)) return;
      if (msg.type === 'auth') return void socket.send(JSON.stringify({ type: 'auth_ok' }));
      if (msg.type === 'ping') return void socket.send(JSON.stringify({ id: msg.id, type: 'pong' }));
      socket.send(JSON.stringify({ id: msg.id, type: 'result', success: true, result: msg.type === 'get_states' ? [] : null }));
    });
  });
  opruimen.push(async () => {
    for (const s of wss.clients) s.terminate();
    await new Promise<void>((klaar) => wss.close(() => klaar()));
  });
  return nep;
}

function verbind(nep: Nep, extra: Partial<HaClientOptions> = {}) {
  const client = new HaClient({ url: nep.url, token: 't', reconnectBaseMs: 20, reconnectMaxMs: 60, antwoordMs: 150, handdrukMs: 150, pingMs: 60_000, ...extra });
  const uit = { klaar: 0, weg: [] as string[], fouten: [] as string[], standen: [] as HaEntityState[] };
  client.on('ready', () => void uit.klaar++);
  client.on('disconnected', (reden: string) => void uit.weg.push(reden));
  client.on('error', (e: Error) => void uit.fouten.push(e.message));
  client.on('stateChanged', (s: HaEntityState) => void uit.standen.push(s));
  opruimen.push(() => client.close());
  return { client, uit };
}

const rust = (ms: number) => new Promise((klaar) => setTimeout(klaar, ms));

describe('Home Assistant is even niet te bereiken', () => {
  /*
   * De hoofdoorzaak: is de poort dicht, dan geeft Node alleen `error` en nooit
   * `close`, en blijft de verbinding op "verbinden" staan. Met de grens van de
   * handdruk op een minuut bewijst dit dat hij daar niet op wacht.
   */
  it('blijft het proberen als de poort dicht is, en is er snel als hij weer opengaat', async () => {
    const eerst = await nepHa(() => false);
    const poort = Number(new URL(eerst.url).port);
    const { client, uit } = verbind(eerst, { handdrukMs: 60_000, reconnectBaseMs: 50, reconnectMaxMs: 200 });
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);

    // De herstart: alles weg en de poort dicht. Elke poging mislukt, en de volgende komt gewoon.
    await opruimen.splice(opruimen.length - 2, 1)[0]!();
    await expect.poll(() => uit.fouten.filter((x) => x === 'websocketfout').length, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);
    expect(uit.klaar).toBe(1);

    const weer = new WebSocketServer({ port: poort, host: '127.0.0.1' });
    await new Promise<void>((klaar) => weer.once('listening', () => klaar()));
    opruimen.push(async () => {
      for (const s of weer.clients) s.terminate();
      await new Promise<void>((klaar) => weer.close(() => klaar()));
    });
    weer.on('connection', (socket) => {
      socket.send(JSON.stringify({ type: 'auth_required' }));
      socket.on('message', (raw) => {
        const msg = JSON.parse(String(raw)) as { type: string; id?: number };
        socket.send(JSON.stringify(msg.type === 'auth' ? { type: 'auth_ok' } : { id: msg.id, type: 'result', success: true, result: [] }));
      });
    });
    await expect.poll(() => uit.klaar, { timeout: 10_000 }).toBe(2);
  }, 40_000);

  it('verbindt ook als Home Assistant er bij de start van de dienst nog niet is', async () => {
    const dicht = await nepHa(() => false);
    await opruimen.pop()!();
    const { client, uit } = verbind(dicht, { handdrukMs: 60_000, reconnectBaseMs: 50, reconnectMaxMs: 200 });
    client.connect();
    await expect.poll(() => uit.weg.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  }, 20_000);
});

/*
 * Na een herstart geeft Home Assistant al antwoord terwijl de meeste
 * apparaten nog laden. Wie dan besluit, doet dat op halve gegevens.
 */
describe('de verbinding zegt of Home Assistant nog opstart', () => {
  const stand = (id: string) => ({ entity_id: id, state: '1', attributes: {}, last_changed: '2026-11-30T13:00:00Z', last_updated: '2026-11-30T13:00:00Z' });

  /** Een Home Assistant met een status die de test zelf zet. Pas als hij draait, kent hij alle standen. */
  async function metStatus(begin: string | undefined) {
    const ha = { status: begin, weiger: false };
    const nep = await nepHa((_nr, msg, socket) => {
      const stuur = (result: unknown) => (socket.send(JSON.stringify({ id: msg.id, type: 'result', success: true, result })), true);
      if (msg.type === 'get_config' && ha.weiger) return (socket.send(JSON.stringify({ id: msg.id, type: 'result', success: false, error: { message: 'even niet' } })), true);
      if (msg.type === 'get_config') return stuur({ time_zone: 'Europe/Amsterdam', ...(ha.status ? { state: ha.status } : {}) });
      if (msg.type === 'get_states') return stuur(ha.status === 'NOT_RUNNING' || ha.status === 'STARTING' ? [stand('sun.sun')] : [stand('sun.sun'), stand('climate.beneden')]);
      return false;
    });
    const { client, uit } = verbind(nep, { opstartMs: 25 });
    const klaar: [number, boolean | undefined][] = [];
    const gestart: number[] = [];
    client.on('ready', (s: HaEntityState[], startNog?: boolean) => void klaar.push([s.length, startNog]));
    client.on('gestart', (s: HaEntityState[]) => void gestart.push(s.length));
    const vragen = () => nep.vragen.filter((v) => v === 'get_config').length;
    return { ha, nep, client, uit, klaar, gestart, vragen };
  }

  it('meldt zich pas met alle standen als hij klaar is met opstarten, en dan één keer', async () => {
    const x = await metStatus('NOT_RUNNING');
    x.client.connect();
    await expect.poll(() => x.klaar, { timeout: 3_000 }).toEqual([[1, true]]);
    x.ha.status = 'STARTING';
    const na = x.vragen();
    await expect.poll(x.vragen, { timeout: 3_000 }).toBeGreaterThan(na + 2);
    expect(x.gestart).toEqual([]);
    x.ha.status = 'RUNNING';
    await expect.poll(() => x.gestart, { timeout: 3_000 }).toEqual([2]);
    const daarna = x.vragen();
    await rust(150);
    expect(x.vragen()).toBe(daarna);
    expect(x.gestart).toEqual([2]);
    expect(x.klaar).toHaveLength(1);
    expect(x.nep.verbonden).toHaveLength(1);
  });

  for (const status of ['RUNNING', 'STOPPING', undefined]) {
    it(`wacht niet bij ${status ?? 'een Home Assistant die het niet zegt'}`, async () => {
      const x = await metStatus(status);
      x.client.connect();
      await expect.poll(() => x.klaar, { timeout: 3_000 }).toEqual([[2, false]]);
      await rust(120);
      expect(x.vragen()).toBe(1);
      expect(x.gestart).toEqual([]);
    });
  }

  it('wacht niet als hij de vraag weigert, en vraagt het opnieuw als dat tijdens het wachten gebeurt', async () => {
    const x = await metStatus('STARTING');
    x.ha.weiger = true;
    x.client.connect();
    await expect.poll(() => x.klaar, { timeout: 3_000 }).toEqual([[1, false]]);

    const y = await metStatus('STARTING');
    y.client.connect();
    await expect.poll(() => y.klaar, { timeout: 3_000 }).toEqual([[1, true]]);
    y.ha.weiger = true;
    y.ha.status = 'RUNNING';
    await rust(120);
    expect(y.gestart).toEqual([]);
    y.ha.weiger = false;
    await expect.poll(() => y.gestart, { timeout: 3_000 }).toEqual([2]);
  });

  it('begint na een nieuwe verbinding opnieuw, zonder de oude vraag erbij', async () => {
    const x = await metStatus('STARTING');
    x.client.connect();
    await expect.poll(() => x.klaar, { timeout: 3_000 }).toEqual([[1, true]]);
    x.nep.sockets[0]!.terminate();
    await expect.poll(() => x.klaar, { timeout: 3_000 }).toEqual([[1, true], [1, true]]);
    x.ha.status = 'RUNNING';
    await expect.poll(() => x.gestart, { timeout: 3_000 }).toEqual([2]);
    await rust(120);
    expect(x.gestart).toEqual([2]);
  });
});

describe('Home Assistant is nog aan het opstarten', () => {
  const weigert = (msg: { id?: number }, socket: WsSocket) => socket.send(JSON.stringify({ id: msg.id, type: 'result', success: false, error: { message: 'start nog' } }));

  it('verbindt opnieuw als hij de verbinding verbreekt', async () => {
    const nep = await nepHa((nr, msg, socket) => nr === 1 && msg.type === 'get_states' && (socket.close(), true));
    const { client, uit } = verbind(nep);
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
    expect(nep.verbonden).toHaveLength(2);
  });

  for (const vraag of ['get_states', 'subscribe_events'] as const) {
    it(`verbindt opnieuw als hij ${vraag} weigert`, async () => {
      const nep = await nepHa((nr, msg, socket) => nr === 1 && msg.type === vraag && (weigert(msg, socket), true));
      const { client, uit } = verbind(nep);
      client.connect();
      await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
      expect(nep.verbonden).toHaveLength(2);
      expect(uit.fouten.join()).toContain('start nog');
    });
  }

  it('verbindt opnieuw als hij niet antwoordt op de standen', async () => {
    const nep = await nepHa((nr, msg) => nr === 1 && msg.type === 'get_states');
    const { client, uit } = verbind(nep);
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
    expect(nep.verbonden).toHaveLength(2);
  });

  it('verbindt opnieuw als hij na het openen niets zegt, en ook als hij niets zegt op het token', async () => {
    const nep = await nepHa((nr, msg) => nr === 2 && msg.type === 'auth', (nr) => nr !== 1);
    const { client, uit } = verbind(nep);
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 4_000 }).toBe(1);
    expect(nep.verbonden).toHaveLength(3);
  });

  it('wacht steeds langer zolang het mislukt, en begint daarna weer kort', async () => {
    let werkt = false;
    const nep = await nepHa((_nr, msg, socket) => !werkt && msg.type === 'get_states' && (weigert(msg, socket), true));
    const { client, uit } = verbind(nep, { reconnectBaseMs: 50, reconnectMaxMs: 400 });
    client.connect();
    await expect.poll(() => nep.verbonden.length, { timeout: 4_000 }).toBeGreaterThanOrEqual(5);
    const tussen = nep.verbonden.slice(1).map((t, i) => t - nep.verbonden[i]!);
    expect(tussen[3]!).toBeGreaterThan(tussen[0]! * 3);
    werkt = true;
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
    const aantal = nep.verbonden.length;
    const t0 = Date.now();
    nep.sockets.at(-1)!.close();
    await expect.poll(() => nep.verbonden.length, { timeout: 3_000 }).toBe(aantal + 1);
    expect(Date.now() - t0).toBeLessThan(300);
  });
});

describe('Home Assistant valt stil terwijl de verbinding open blijft', () => {
  it('merkt dat na twee gemiste antwoorden, en verbindt opnieuw', async () => {
    const nep = await nepHa(() => false);
    const { client, uit } = verbind(nep, { pingMs: 100 });
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
    // Zoals bij stroomuitval: er komt niets meer, ook geen afsluiting.
    nep.stil = true;
    await expect.poll(() => uit.weg.length, { timeout: 3_000 }).toBeGreaterThanOrEqual(1);
    expect(uit.weg[0]).toContain('antwoordt niet meer');
    nep.stil = false;
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(2);
  });

  it('houdt een verbinding die antwoordt, ook als hij ping niet kent of alleen standen stuurt', async () => {
    const nep = await nepHa((_nr, msg, socket) => {
      if (msg.type !== 'ping') return false;
      // Eerst een fout als antwoord, daarna geen antwoord maar wel een stand.
      const keer = nep.vragen.filter((x) => x === 'ping').length;
      if (keer <= 2) socket.send(JSON.stringify({ id: msg.id, type: 'result', success: false, error: { message: 'Unknown command.' } }));
      else socket.send(JSON.stringify({ id: 999, type: 'event', event: {} }));
      return true;
    });
    const { client, uit } = verbind(nep, { pingMs: 60 });
    client.connect();
    await expect.poll(() => nep.vragen.filter((x) => x === 'ping').length, { timeout: 5_000 }).toBeGreaterThanOrEqual(6);
    expect(uit.weg).toEqual([]);
    expect(nep.verbonden).toHaveLength(1);
    expect(uit.klaar).toBe(1);
  });

  it('luistert niet meer naar een verbinding die is opgegeven', async () => {
    const nep = await nepHa(() => false);
    const { client, uit } = verbind(nep, { pingMs: 100 });
    client.connect();
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(1);
    nep.stil = true;
    await expect.poll(() => uit.weg.length, { timeout: 3_000 }).toBeGreaterThanOrEqual(1);
    // De oude verbinding komt weer tot leven met een oud bericht: dat telt niet.
    const oud = nep.sockets[0]!;
    for (let id = 1; id < 8; id++) {
      if (oud.readyState === oud.OPEN) oud.send(JSON.stringify({ id, type: 'event', event: { event_type: 'state_changed', data: { new_state: { entity_id: 'sensor.oud', state: '1', attributes: {} } } } }));
    }
    nep.stil = false;
    await expect.poll(() => uit.klaar, { timeout: 3_000 }).toBe(2);
    expect(uit.standen).toEqual([]);
  });
});

describe('wat geen reden is om opnieuw te verbinden', () => {
  it('een fout in wie naar "ready" luistert', async () => {
    const nep = await nepHa(() => false);
    const { client, uit } = verbind(nep);
    client.on('ready', () => {
      throw new Error('fout in de dienst');
    });
    client.connect();
    await expect.poll(() => uit.fouten.join(), { timeout: 3_000 }).toContain('fout in de dienst');
    await rust(400);
    expect(nep.verbonden).toHaveLength(1);
    expect(uit.weg).toEqual([]);
  });

  it('een geweigerd token, of zelf sluiten terwijl hij nog verbindt', async () => {
    const fout = await nepHa((_nr, msg, socket) => msg.type === 'auth' && (socket.send(JSON.stringify({ type: 'auth_invalid' })), true));
    const een = verbind(fout);
    een.client.connect();
    await expect.poll(() => een.uit.fouten.join(), { timeout: 3_000 }).toContain('weigerde het token');
    const zwijgt = await nepHa(() => false, () => false);
    const twee = verbind(zwijgt);
    twee.client.connect();
    await expect.poll(() => zwijgt.verbonden.length, { timeout: 3_000 }).toBe(1);
    twee.client.close();
    await rust(500);
    expect(fout.verbonden).toHaveLength(1);
    expect(zwijgt.verbonden).toHaveLength(1);
  });
});
