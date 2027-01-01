/*
 * Een nagemaakt Home Assistant voor het voorbeeldhuis (besluit 237).
 *
 * Het spreekt hetzelfde websocket-protocol als Home Assistant, voor zover de
 * dienst het gebruikt: aanmelden, de standen, meldingen van veranderingen, de
 * registers, de meterstanden, de lijsten en het weer. Wat de dienst bedient
 * (een lamp, een screen, klimaat met de hand) verandert alleen hier, in het
 * geheugen: er is geen verbinding met een echt Home Assistant, en die kan er
 * ook niet komen, want dit proces kent geen adres en geen sleutel daarvan.
 *
 * Alles komt uit huis.ts en dag.ts: de standen op het moment van de klok, met
 * daaroverheen wat de bezoeker zelf zette.
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import type { HaEntityState } from '../adapters/homeassistant/client.js';
import { accepteer, isUpgrade, type Verbinding } from '../web/websocket.js';
import { type Klok, type Weer, dagBegin, weerOp } from './dag.js';
import { AFSPRAKEN, APPARAATTELLERS, APPARATEN, ENTITEITEN, ETAGES, METINGEN, RUIMTES, TELLERS, faseStroom, naamIn, naamVan, staten } from './huis.js';
import { type Ingrepen, Verloop, ingreepOp, moment } from './verloop.js';

/** Een klein grijs beeld voor de deurbel: geen camera, wel een plaatje. */
const BEELD = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAkAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDCooorQAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP//Z',
  'base64',
);

interface Lijstje {
  readonly naam: string;
  readonly items: { uid: string; summary: string; status: 'needs_action' | 'completed' }[];
}

export interface NepHaOpties {
  /** De klok van het voorbeeld, die de bezoeker met de dagschuif verzet. */
  readonly klok: () => Klok;
  /** Nu, in epoch-ms; in het voorbeeldproces de verzette tijd. */
  readonly nu?: () => number;
}

export class NepHa {
  readonly #opties: NepHaOpties;
  readonly #server: Server;
  readonly #ingrepen: Ingrepen = new Map();
  /** De apparaten in de kamers die SunArc regelt: die zet het huis niet meer vanzelf. */
  #geregeld: ReadonlySet<string> = new Set();
  readonly #volgers = new Set<{ verbinding: Verbinding; id: number }>();
  /** Wie de opdrachten volgt (besluit 355). */
  readonly #opdrachtVolgers = new Set<{ verbinding: Verbinding; id: number }>();
  readonly #weer = new Set<{ verbinding: Verbinding; id: number; uren: boolean }>();
  #standen = new Map<string, HaEntityState>();
  #weerSleutel: string | null = null;
  /** Het verloop van vandaag, tot de klok naar een andere dag gaat, het weer wisselt of de bezoeker iets zet. */
  #verloop: { sleutel: string; v: Verloop } | null = null;
  #versie = 0;
  readonly #lijsten = new Map<string, Lijstje>([
    ['todo.boodschappen', { naam: naamIn('Boodschappen'), items: [{ uid: '1', summary: naamIn('Melk'), status: 'needs_action' }, { uid: '2', summary: naamIn('Brood'), status: 'needs_action' }, { uid: '3', summary: naamIn('Appels'), status: 'completed' }] }],
  ]);
  /** Wat er via de dienst bediend is, voor Probeer dit. */
  readonly bediend: string[] = [];

  constructor(opties: NepHaOpties) {
    this.#opties = opties;
    this.#server = createServer((req, res) => this.#http(req, res));
    this.#server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => this.#websocket(req, socket, head));
    this.ververs();
  }

  #nu(): number {
    return this.#opties.nu?.() ?? Date.now();
  }

  /** Luistert op een vrije poort van 127.0.0.1 en geeft die terug. */
  async start(): Promise<number> {
    await new Promise<void>((ok) => this.#server.listen(0, '127.0.0.1', () => ok()));
    const a = this.#server.address();
    return typeof a === 'object' && a != null ? a.port : 0;
  }

  stop(): Promise<void> {
    return new Promise((ok) => this.#server.close(() => ok()));
  }

  /** Alle standen van nu. */
  get standen(): readonly HaEntityState[] {
    return [...this.#standen.values()];
  }

  /** De minuut van de dag op `nuMs`. */
  #minuut(nuMs: number, klok: Klok): number {
    return Math.max(0, Math.min(1439, Math.floor((nuMs - dagBegin(klok.seizoen, nuMs)) / 60_000)));
  }

  #vandaag(klok: Klok, nuMs: number): Verloop {
    const begin = dagBegin(klok.seizoen, nuMs);
    const sleutel = `${klok.seizoen}:${klok.weer ?? 'vanzelf'}:${begin}:${this.#versie}`;
    if (this.#verloop?.sleutel !== sleutel) this.#verloop = { sleutel, v: new Verloop({ seizoen: klok.seizoen, ...(klok.weer ? { weer: klok.weer } : {}), begin, ingrepen: this.#ingrepen }) };
    return this.#verloop.v;
  }

  /** De standen op een ander moment van dezelfde dag, met wat de bezoeker zette: voor de uren van vóór het openen. */
  standenOp(nuMs: number): HaEntityState[] {
    const klok = this.#opties.klok();
    return staten({ ...klok, minuut: this.#minuut(nuMs, klok) }, this.#ingrepen, nuMs, this.#vandaag(klok, nuMs));
  }

  /** Rekent de standen opnieuw uit (na een andere klok of een ingreep) en meldt wat veranderde. */
  ververs(): void {
    this.#houdVast();
    // Een ander seizoen of ander weer: ook een andere verwachting.
    const klok = this.#opties.klok();
    const weerSleutel = `${klok.seizoen}:${klok.weer ?? 'vanzelf'}`;
    if (this.#weerSleutel != null && weerSleutel !== this.#weerSleutel) for (const v of this.#weer) this.#stuurWeer(v.verbinding, v.id, v.uren);
    this.#weerSleutel = weerSleutel;
    const nieuw = new Map<string, HaEntityState>();
    for (const s of staten(klok, this.#ingrepen, this.#nu(), this.#vandaag(klok, this.#nu()))) nieuw.set(s.entity_id, s);
    for (const [id, l] of this.#lijsten) {
      const open = l.items.filter((i) => i.status === 'needs_action').length;
      const tijd = new Date(this.#nu()).toISOString();
      nieuw.set(id, { entity_id: id, state: String(open), attributes: { friendly_name: l.naam, supported_features: 15 }, last_changed: tijd, last_updated: tijd });
    }
    const oud = this.#standen;
    this.#standen = nieuw;
    // Zette de regeling van het huis een airco of thermostaat anders, dan komt eerst haar opdracht: zonder gebruiker, dus niet met de hand.
    const gezet = [...nieuw.values()].filter((s) => s.entity_id.startsWith('climate.') && oud.has(s.entity_id) && (oud.get(s.entity_id)!.state !== s.state || oud.get(s.entity_id)!.attributes['temperature'] !== s.attributes['temperature'])).map((s) => s.entity_id);
    if (gezet.length) {
      for (const v of this.#opdrachtVolgers) v.verbinding.tekst(JSON.stringify({ id: v.id, type: 'event', event: { event_type: 'call_service', data: { domain: 'climate', service: 'set_hvac_mode', service_data: { entity_id: gezet } }, context: { id: 'regeling', user_id: null } } }));
    }
    for (const [id, s] of nieuw) {
      const was = oud.get(id);
      if (was && was.state === s.state && JSON.stringify(was.attributes) === JSON.stringify(s.attributes)) {
        // Niets veranderd: de oude tijd van veranderen houden.
        nieuw.set(id, was);
        continue;
      }
      for (const v of this.#volgers) {
        v.verbinding.tekst(JSON.stringify({ id: v.id, type: 'event', event: { event_type: 'state_changed', data: { entity_id: id, old_state: was ?? null, new_state: s }, time_fired: s.last_updated } }));
      }
    }
  }

  /** SunArc regelt deze apparaten. Wat hij loslaat, gaat weer vanzelf zoals de rest van het huis. */
  regelt(ids: readonly string[]): void {
    const was = this.#geregeld;
    if (ids.length === was.size && ids.every((id) => was.has(id))) return;
    this.#geregeld = new Set(ids);
    for (const id of was) if (!this.#geregeld.has(id)) this.#zet(id, VANZELF);
    this.ververs();
  }

  /**
   * Een apparaat van SunArc houdt zijn stand, ook na een sprong met de dagschuif; SunArc zet hem daarna zelf anders.
   * Zou hij meegaan met het verloop van de dag, dan leek het alsof een andere automatisering hem zette.
   */
  #houdVast(): void {
    const minuut = this.#minuut(this.#nu(), this.#opties.klok());
    for (const id of this.#geregeld) {
      const laatste = this.#ingrepen.get(id);
      if (laatste && laatste.state !== VANZELF && (laatste.vanaf ?? 0) <= minuut) continue;
      const nu = this.#standen.get(id);
      if (nu) this.#zet(id, nu.state, { temperature: nu.attributes['temperature'] });
    }
  }

  /** Vergeet alles wat de bezoeker zette. */
  terug(): void {
    this.#ingrepen.clear();
    this.#versie++;
    this.bediend.length = 0;
    this.ververs();
  }

  /* ---- http ---- */

  #http(req: IncomingMessage, res: ServerResponse): void {
    const pad = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pad === '/api/' || pad === '/api') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"message":"API running."}');
      return;
    }
    if (pad.startsWith('/api/camera_proxy/')) {
      res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': BEELD.length });
      res.end(BEELD);
      return;
    }
    if (pad.startsWith('/api/camera_proxy_stream/')) {
      res.writeHead(200, { 'content-type': 'multipart/x-mixed-replace; boundary=frame' });
      const kop = Buffer.from(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${BEELD.length}\r\n\r\n`);
      const tik = setInterval(() => res.write(Buffer.concat([kop, BEELD, Buffer.from('\r\n')])), 500);
      req.on('close', () => clearInterval(tik));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end('{"message":"Niet in het voorbeeld"}');
  }

  /* ---- websocket ---- */

  #websocket(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    if (new URL(req.url ?? '/', 'http://localhost').pathname !== '/api/websocket' || !isUpgrade(req)) {
      socket.destroy();
      return;
    }
    if (head.length > 0) socket.unshift(head);
    let aangemeld = false;
    const verbinding: Verbinding = accepteer(req, socket, {
      tekst: (t) => {
        let bericht: Record<string, unknown>;
        try {
          bericht = JSON.parse(t) as Record<string, unknown>;
        } catch {
          return;
        }
        if (!aangemeld) {
          if (bericht['type'] === 'auth') {
            aangemeld = true;
            verbinding.tekst(JSON.stringify({ type: 'auth_ok', ha_version: '2026.10.0' }));
          }
          return;
        }
        const id = Number(bericht['id']);
        const antwoord = (result: unknown) => verbinding.tekst(JSON.stringify({ id, type: 'result', success: true, result }));
        const fout = (message: string) => verbinding.tekst(JSON.stringify({ id, type: 'result', success: false, error: { code: 'not_found', message } }));
        try {
          const uit = this.#opdracht(bericht, verbinding, id);
          if (uit === NIET) fout(`${String(bericht['type'])} kent het voorbeeld niet`);
          else antwoord(uit);
        } catch (e) {
          fout((e as Error).message);
        }
      },
      dicht: () => {
        for (const v of this.#volgers) if (v.verbinding === verbinding) this.#volgers.delete(v);
        for (const v of this.#opdrachtVolgers) if (v.verbinding === verbinding) this.#opdrachtVolgers.delete(v);
        for (const v of this.#weer) if (v.verbinding === verbinding) this.#weer.delete(v);
      },
    });
    verbinding.tekst(JSON.stringify({ type: 'auth_required', ha_version: '2026.10.0' }));
  }

  #opdracht(b: Record<string, unknown>, verbinding: Verbinding, id: number): unknown {
    switch (b['type']) {
      case 'get_states':
        return this.standen;
      // Een verzonnen plek midden in Nederland: voor de zon op de gevels en dag of nacht in de tekening.
      case 'get_config':
        return { time_zone: 'Europe/Amsterdam', latitude: 52.1, longitude: 5.1, location_name: 'Voorbeeldhuis', version: '2026.10.0' };
      case 'subscribe_events':
        // De standen en de opdrachten; aan namen verandert in het voorbeeldhuis niemand iets.
        if (b['event_type'] === 'state_changed') this.#volgers.add({ verbinding, id });
        if (b['event_type'] === 'call_service') this.#opdrachtVolgers.add({ verbinding, id });
        return null;
      case 'unsubscribe_events':
        return null;
      case 'config/floor_registry/list':
        return ETAGES;
      case 'config/area_registry/list':
        return RUIMTES;
      case 'config/device_registry/list':
        return APPARATEN;
      case 'config/entity_registry/list':
        return [...ENTITEITEN, ...[...this.#lijsten.keys()].map((e) => ({ entity_id: e, device_id: null, platform: 'shopping_list' }))];
      case 'config/auth/list':
        return [
          { id: 'voorbeeld-sam', name: 'Sam', is_owner: true, is_active: true, system_generated: false, group_ids: ['system-admin'] },
          { id: 'voorbeeld-noa', name: 'Noa', is_owner: false, is_active: true, system_generated: false, group_ids: ['system-users'] },
        ];
      case 'auth/current_user':
        return { id: 'voorbeeld-sam', name: 'Sam', is_owner: true, is_admin: true };
      case 'tts/engine/list':
        return { providers: [] };
      case 'tts/engine/voices':
        return { voices: [] };
      case 'assist_pipeline/pipeline/list':
        return { pipelines: [], preferred_pipeline: null };
      case 'energy/get_prefs':
        return {
          energy_sources: [
            { type: 'grid', flow_from: [{ stat_energy_from: 'sensor.p1_afname_totaal' }], flow_to: [{ stat_energy_to: 'sensor.p1_teruglevering_totaal' }], cost_adjustment_day: 0 },
            { type: 'solar', stat_energy_from: 'sensor.omvormer_opbrengst_totaal' },
            { type: 'battery', stat_energy_from: 'sensor.thuisbatterij_ontladen', stat_energy_to: 'sensor.thuisbatterij_geladen' },
          ],
          device_consumption: APPARAATTELLERS.map((id) => ({ stat_consumption: id, name: naamVan(id).replace(/ (energie|energy)$/i, '') })),
        };
      case 'recorder/list_statistic_ids':
        return [
          ...Object.keys(TELLERS).map((id) => ({ statistic_id: id, name: naamVan(id), has_sum: true, has_mean: false, unit_class: 'energy', statistics_unit_of_measurement: 'kWh', source: 'recorder' })),
          ...Object.keys(METINGEN).map((id) => ({ statistic_id: id, name: naamVan(id), has_sum: false, has_mean: true, unit_class: id.endsWith('_temperatuur') ? 'temperature' : id.endsWith('_co2') ? null : 'power', statistics_unit_of_measurement: id.endsWith('_temperatuur') ? '°C' : id.endsWith('_co2') ? 'ppm' : 'W', source: 'recorder' })),
        ];
      case 'recorder/statistics_during_period':
        return this.#statistiek(b);
      case 'history/history_during_period':
        return this.#historie(b);
      case 'weather/subscribe_forecast':
        this.#weer.add({ verbinding, id, uren: b['forecast_type'] === 'hourly' });
        setTimeout(() => this.#stuurWeer(verbinding, id, b['forecast_type'] === 'hourly'), 10).unref?.();
        return null;
      case 'call_service':
        return this.#dienst(b);
      default:
        return NIET;
    }
  }

  /* ---- bedienen ---- */

  #zet(id: string, state: string | null, attributes: Record<string, unknown> = {}): void {
    const nu = this.#standen.get(id);
    const vanaf = this.#minuut(this.#nu(), this.#opties.klok());
    const was = ingreepOp(this.#ingrepen, id, vanaf);
    // Een nieuwe keuze op hetzelfde moment vervangt de vorige; eerder op de dag blijft staan wat er toen stond.
    const eerder = was?.vanaf === vanaf ? was.eerder : was;
    this.#ingrepen.set(id, { state: state ?? (was?.state === VANZELF ? undefined : was?.state) ?? nu?.state ?? 'unknown', attributes: { ...(was?.attributes ?? {}), ...attributes }, vanaf, ...(eerder ? { eerder } : {}) });
    this.#versie++;
  }

  #dienst(b: Record<string, unknown>): unknown {
    const domein = String(b['domain']);
    const dienst = String(b['service']);
    const data = (b['service_data'] ?? {}) as Record<string, unknown>;
    const doel = (b['target'] ?? {}) as { entity_id?: string | string[] };
    const ids = [doel.entity_id ?? data['entity_id'] ?? []].flat().map(String);
    this.bediend.push(`${domein}.${dienst}`);
    const leeg = { context: { id: 'voorbeeld' } };

    if (domein === 'todo') return this.#lijst(dienst, ids, data);
    if (domein === 'calendar' && dienst === 'get_events') return this.#agenda(ids, data);
    for (const id of ids) {
      if (domein === 'light' || domein === 'switch') {
        const aan = dienst === 'toggle' ? this.#standen.get(id)?.state !== 'on' : dienst === 'turn_on';
        const { entity_id: _e, ...rest } = data;
        this.#zet(id, aan ? 'on' : 'off', aan ? { brightness: 190, ...rest } : {});
      } else if (domein === 'scene' && dienst === 'turn_on') {
        for (const lamp of (this.#standen.get(id)?.attributes['entity_id'] as string[] | undefined) ?? []) this.#zet(lamp, 'on', { brightness: id.endsWith('avond') ? 110 : 254, color_temp_kelvin: id.endsWith('avond') ? 2400 : 4000 });
      } else if (domein === 'cover') {
        const stand = dienst === 'open_cover' ? 100 : dienst === 'close_cover' ? 0 : dienst === 'set_cover_position' ? Number(data['position']) : null;
        if (stand != null && Number.isFinite(stand)) this.#zet(id, stand === 0 ? 'closed' : 'open', { current_position: stand });
      } else if (domein === 'climate') {
        if (dienst === 'set_hvac_mode') {
          const m = String(data['hvac_mode']);
          this.#zet(id, m, { hvac_action: m === 'heat' ? 'heating' : m === 'cool' ? 'cooling' : 'off' });
        } else if (dienst === 'set_temperature') this.#zet(id, null, { temperature: Number(data['temperature']) });
        else if (dienst === 'turn_off') this.#zet(id, 'off', { hvac_action: 'off' });
        else if (dienst === 'turn_on') this.#zet(id, 'heat', { hvac_action: 'heating' });
      } else if (domein === 'button' && dienst === 'press' && id.startsWith('button.droger')) {
        // De droger start: hij draait, en op afstand starten gaat uit.
        this.#zet('sensor.droger_status', 'Run');
        this.#zet('binary_sensor.droger_op_afstand', 'off');
      } else if (domein === 'number' && dienst === 'set_value') {
        // De laadstroom van de laadpaal (besluit 262).
        this.#zet(id, String(data['value']));
      } else if (domein === 'input_number' && dienst === 'set_value') {
        this.#zet(id, String(data['value']));
      } else if (domein === 'input_select' && dienst === 'select_option') {
        this.#zet(id, String(data['option']));
      }
    }
    this.ververs();
    return leeg;
  }

  /** De afspraken tussen twee momenten, vanaf vandaag geteld. */
  #agenda(ids: readonly string[], data: Record<string, unknown>): unknown {
    const [van, tot] = [Date.parse(String(data['start_date_time'])), Date.parse(String(data['end_date_time']))];
    const nu = this.#nu();
    const klok = this.#opties.klok();
    const begin = dagBegin(klok.seizoen, nu);
    const datum = (ms: number) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10);
    const events = (id: string) =>
      (AFSPRAKEN[id] ?? []).flatMap((a) => {
        const start = begin + a.dag * 86_400_000 + (a.uur ?? 0) * 3_600_000;
        if (start + 86_400_000 < van || start > tot) return [];
        return [a.uur == null ? { start: datum(start), end: datum(start + 86_400_000), summary: naamIn(a.tekst) } : { start: new Date(start).toISOString(), end: new Date(start + 3_600_000).toISOString(), summary: naamIn(a.tekst) }];
      });
    return { context: {}, response: Object.fromEntries(ids.map((id) => [id, { events: events(id) }])) };
  }

  #lijst(dienst: string, ids: readonly string[], data: Record<string, unknown>): unknown {
    if (dienst === 'get_items') {
      return { context: {}, response: Object.fromEntries(ids.map((id) => [id, { items: this.#lijsten.get(id)?.items ?? [] }])) };
    }
    for (const id of ids) {
      const l = this.#lijsten.get(id);
      if (!l) continue;
      if (dienst === 'add_item') l.items.push({ uid: String(Date.now()), summary: String(data['item'] ?? ''), status: 'needs_action' });
      if (dienst === 'update_item') {
        const i = l.items.find((x) => x.uid === data['item'] || x.summary === data['item']);
        if (i && (data['status'] === 'completed' || data['status'] === 'needs_action')) i.status = data['status'];
      }
      if (dienst === 'remove_completed_items') l.items.splice(0, l.items.length, ...l.items.filter((x) => x.status !== 'completed'));
    }
    this.ververs();
    return { context: {} };
  }

  /* ---- meterstanden en weer ---- */

  /**
   * De stroom op een fase (de fasekaart, besluit 302): uit het verbruik, de zon en de auto van dat moment, met wat
   * golving zodat het op een echte meter lijkt.
   */
  #fase(v: Verloop, fase: 1 | 2 | 3, t: number, piek = 1): number {
    const golf = piek * (1 + 0.35 * Math.sin(t / 1_700_000 + fase) * Math.sin(t / 650_000));
    return faseStroom(fase, v.meter('huisW', t) * golf, v.meter('autoW', t), v.meter('zonW', t));
  }

  /** De historie: elke vijf minuten wat een meter aangaf. Andere entiteiten: niets. */
  #historie(b: Record<string, unknown>): Record<string, unknown[]> {
    const begin = Date.parse(String(b['start_time']));
    const eind = Math.min(this.#nu(), b['end_time'] ? Date.parse(String(b['end_time'])) : Infinity);
    const v = this.#vandaag(this.#opties.klok(), this.#nu());
    const uit: Record<string, unknown[]> = {};
    for (const id of (b['entity_ids'] as string[] | undefined) ?? []) {
      const fase = /^sensor\.p1_stroom_fase_([123])$/.exec(id)?.[1];
      const meting = METINGEN[id];
      if (!fase && !meting) continue;
      const rij: unknown[] = [];
      for (let t = Math.ceil(begin / 300_000) * 300_000; t < eind; t += 300_000) {
        const waarde = meting ? meting((naam) => v.meter(naam, t)) : this.#fase(v, Number(fase) as 1 | 2 | 3, t);
        rij.push({ s: waarde.toFixed(1), lu: t / 1000 });
      }
      uit[id] = rij;
    }
    return uit;
  }

  #statistiek(b: Record<string, unknown>): Record<string, unknown[]> {
    const begin = Date.parse(String(b['start_time']));
    const nu = this.#nu();
    const eind = Math.min(nu, b['end_time'] ? Date.parse(String(b['end_time'])) : nu);
    const periode = String(b['period'] ?? 'hour');
    const stap = periode === '5minute' ? 300_000 : 3_600_000;
    const v = this.#vandaag(this.#opties.klok(), nu);
    const uit: Record<string, unknown[]> = {};
    for (const id of (b['statistic_ids'] as string[] | undefined) ?? []) {
      const teller = TELLERS[id];
      const meting = METINGEN[id];
      const fase = /^sensor\.p1_stroom_fase_([123])$/.exec(id)?.[1];
      const rijen: Rij[] = [];
      let som = 0;
      if (teller || meting || fase) for (let t = Math.floor(begin / stap) * stap; t < eind; t += stap) {
        const tot = Math.min(t + stap, eind);
        const rij: Rij = { start: t, end: t + stap };
        if (teller) {
          rij.change = (v.gemiddeld(t, tot, teller.som) * (tot - t)) / 3_600_000_000;
          rij.sum = som += rij.change;
          rij.state = teller.stand + som;
        } else if (meting) {
          let [n, totaal, min, max] = [0, 0, Infinity, -Infinity];
          for (let x = t; x < tot; x += 300_000, n++) {
            const w = meting((naam) => v.meter(naam, x));
            totaal += w;
            min = Math.min(min, w);
            max = Math.max(max, w);
          }
          Object.assign(rij, { mean: totaal / n, min, max });
        } else if (t > nu - 400 * 86_400_000) {
          // De stroom per fase (de pagina Aansluiting): het hoogste van het uur, met een piek die per uur wisselt. SunArc houdt de auto onder de grens (23 A).
          let piek = 0;
          for (let x = t; x < tot; x += 300_000) piek = Math.max(piek, this.#fase(v, Number(fase) as 1 | 2 | 3, x, 1.2 + 0.8 * Math.abs(Math.sin(t / 5_400_000 + Number(fase)))));
          rij.max = Math.round(Math.min(piek, 22.4 + Math.abs(Math.sin(t / 7_000_000)) * 1.4) * 10) / 10;
        }
        rijen.push(rij);
      }
      uit[id] = periode === 'day' || periode === 'week' || periode === 'month' ? bundel(rijen, periode) : rijen;
    }
    return uit;
  }

  #stuurWeer(verbinding: Verbinding, id: number, uren = false): void {
    const klok = this.#opties.klok();
    const dag0 = dagBegin(klok.seizoen, this.#nu());
    // De komende dagen wisselen (besluit 243): in de zomer een regendag, in de winter sneeuw en een dooidag.
    const dagen: readonly Weer[] = klok.seizoen === 'winter' ? ['sneeuw', 'bewolkt', 'zon', 'sneeuw', 'regen', 'bewolkt'] : ['zon', 'bewolkt', 'regen', 'zon', 'zon', 'bewolkt'];
    const toestand: Readonly<Record<Weer, string>> = { zon: 'sunny', bewolkt: 'partlycloudy', regen: 'rainy', sneeuw: 'snowy' };
    if (uren) {
      const nu = this.#nu();
      const uur0 = Math.ceil((nu - dag0) / 3_600_000);
      const forecast = Array.from({ length: 48 }, (_, i) => {
        const u = uur0 + i;
        const dag = Math.floor(u / 24);
        const op: Klok = { minuut: (u % 24) * 60, seizoen: klok.seizoen, weer: dag === 0 ? (klok.weer ?? 'vanzelf') : dagen[Math.min(dag, dagen.length - 1)]! };
        const m = moment(op);
        const nat = m.weer === 'regen' || m.weer === 'sneeuw';
        return {
          datetime: new Date(dag0 + u * 3_600_000).toISOString(),
          condition: m.weer === 'zon' && !m.licht ? 'clear-night' : toestand[m.weer],
          temperature: m.buitenC,
          cloud_coverage: m.weer === 'zon' ? 10 : m.weer === 'bewolkt' ? 85 : 100,
          precipitation: nat ? 0.8 : 0,
          precipitation_probability: nat ? 80 : m.weer === 'bewolkt' ? 30 : 5,
          wind_speed: nat ? 24 : 12,
        };
      });
      verbinding.tekst(JSON.stringify({ id, type: 'event', event: { type: 'hourly', forecast } }));
      return;
    }
    const forecast = dagen.map((w, d) => {
      const weer = d === 0 ? weerOp({ ...klok, minuut: 900 }) : w;
      const m = moment({ minuut: 900, seizoen: klok.seizoen, weer });
      const nat = weer === 'regen' || weer === 'sneeuw';
      return {
        datetime: new Date(dag0 + d * 86_400_000 + 12 * 3_600_000).toISOString(),
        condition: toestand[weer],
        temperature: Math.round(m.buitenC + (d % 2)),
        templow: Math.round(m.buitenC - (klok.seizoen === 'winter' ? 5 : 9)),
        precipitation: nat ? 2.4 : 0,
        precipitation_probability: nat ? 80 : weer === 'bewolkt' ? 30 : 10,
      };
    });
    verbinding.tekst(JSON.stringify({ id, type: 'event', event: { type: 'daily', forecast } }));
  }
}

const NIET = Symbol('niet');
/** Een klimaatapparaat dat weer doet wat het huis vanzelf doet; zie `zelf` in verloop.ts. */
const VANZELF = 'vanzelf';

interface Rij {
  start: number;
  end: number;
  change?: number;
  sum?: number;
  state?: number;
  mean?: number;
  min?: number;
  max?: number;
}

/** Uren samenvoegen tot dagen, weken of maanden, zoals de recorder dat doet. */
function bundel(rijen: readonly Rij[], periode: string): Rij[] {
  const sleutel = (t: number) => {
    const d = new Date(t + 3_600_000);
    if (periode === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 3_600_000;
    const dag = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 3_600_000;
    return periode === 'week' ? dag - ((d.getUTCDay() + 6) % 7) * 86_400_000 : dag;
  };
  const groepen = new Map<number, { rij: Rij; n: number }>();
  for (const r of rijen) {
    const k = sleutel(r.start);
    let g = groepen.get(k);
    if (!g) groepen.set(k, (g = { rij: { start: k, end: r.end }, n: 0 }));
    const uit = g.rij;
    uit.end = r.end;
    if (r.change != null) uit.change = (uit.change ?? 0) + r.change;
    if (r.sum != null) uit.sum = r.sum;
    if (r.state != null) uit.state = r.state;
    if (r.mean != null) uit.mean = ((uit.mean ?? 0) * g.n + r.mean) / (g.n + 1);
    if (r.min != null) uit.min = Math.min(uit.min ?? Infinity, r.min);
    if (r.max != null) uit.max = Math.max(uit.max ?? -Infinity, r.max);
    g.n++;
  }
  return [...groepen.values()].map((g) => g.rij);
}
