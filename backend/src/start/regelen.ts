/**
 * Kamers die SunArc zelf regelt (besluit 451), bij elkaar gezet: de keuze van de
 * bewoner, de regelaar, het vangnet en wat het scherm *Automatisch regelen* laat zien.
 *
 * Alleen met open deuren (besluit 309) en een eigen logboek. Zonder een kamer die
 * de bewoner aanzette, gaat er niets naar Home Assistant.
 */

import type { ShadowRunner } from '../adapters/homeassistant/shadow.js';
import type { HaClient, HaEntityState } from '../adapters/homeassistant/client.js';
import type { SiteConfig } from '../core/model.js';
import type { KloptRegister } from '../web/klopt.js';
import { type Layout, regelKamers, withLayoutNames } from '../web/layout.js';
import { Regelaar } from '../web/regelaar.js';
import { type KlaarPunt, KlaarMeter, klaarPunten, vaakBijgesteld } from '../web/regelt-klaar.js';
import { type Gebeurd, RegeltStore, type Uitval } from '../web/regelt.js';
import type { Teken } from '../web/teken.js';
import type { Terugplan } from '../web/terugplan.js';
import { elektrischeApparaten } from './vangnet.js';

const WAAK_MS = 30_000;
const DAG_MS = 86_400_000;

export interface RegelenNodig {
  readonly logDir: string;
  readonly client: HaClient;
  readonly allStates: ReadonlyMap<string, HaEntityState>;
  readonly runner: () => ShadowRunner | null;
  readonly teken: () => Teken | null;
  /** Het terugplan van nu, of met deze apparaten erbij alsof SunArc ze al regelt. */
  readonly plan: (alsof?: ReadonlySet<string>) => Terugplan | null;
  readonly layout: () => Pick<Layout, 'kamers' | 'apparaten' | 'volgorde'> | null;
  readonly klopt: KloptRegister;
  readonly telefoons: () => readonly string[];
  readonly taal: () => 'nl' | 'en';
}

/** Een kamer op het scherm *Automatisch regelen*. */
export interface RegeltKamer {
  readonly id: string;
  readonly naam: string;
  readonly aan: boolean;
  /** Waarom SunArc nu wel of niet stuurt; null als de kamer uit staat. */
  readonly waarom: ReturnType<Regelaar['waarom']>;
  readonly klaar: boolean;
  /** Null: het logboek wordt nog nagelezen. */
  readonly punten: readonly KlaarPunt[] | null;
  /** Hoe vaak per week de bewoner hier zelf bijstelt, als dat een tip waard is. Het houdt de kamer niet dicht. */
  readonly vaakBijgesteld: number | null;
  readonly temperatuurC: number | null;
  /** Wat elk apparaat nu doet, zoals Home Assistant het laat zien. */
  readonly apparaten: readonly { readonly id: string; readonly naam: string; readonly actie: string | null; readonly doelC: number | null; readonly bijgesteldTotMs: number | null }[];
  readonly doelen: Readonly<Record<string, { readonly heat?: number; readonly cool?: number }>>;
  readonly gebeurd: readonly Gebeurd[];
  readonly telling: { readonly dagen: number; readonly bijgesteld: number; readonly vangnet: number } | null;
}

export interface RegeltBlad {
  readonly kamers: readonly RegeltKamer[];
  readonly uitval: (Uitval & { readonly vanzelf: boolean }) | null;
  /** Houdt SunArc rekening met een hoofdzekering? */
  readonly zekering: boolean;
  readonly nu: number;
}

export type Regelen = Awaited<ReturnType<typeof maakRegelen>>;

export async function maakRegelen(n: RegelenNodig) {
  const store = new RegeltStore(n.logDir);
  await store.load();
  const config = (): SiteConfig | null => n.runner()?.config ?? null;
  const regelaar = new Regelaar({
    store,
    runner: n.runner,
    teken: n.teken,
    plan: () => n.plan(),
    staat: (id) => n.allStates.get(id),
    naam: (zone) => regelKamers(n.layout()?.kamers ?? []).find((k) => k.regelzone === zone.id)?.naam.trim() || zone.name,
    zet: (id, dienst, data) => n.client.callService('climate', dienst, { ...data }, { entity_id: id }),
    telefoons: n.telefoons,
    taal: n.taal,
    meld: (regel) => console.log(`[regelen] ${regel}`),
    mislukt: (a, sindsMs) => n.klopt.meld({ soort: 'zetten', id: a.id, naam: a.name, sindsMs }),
    gelukt: (id) => n.klopt.gelukt('zetten', id),
  });
  const meter = new KlaarMeter(n.logDir, config);
  setInterval(() => void regelaar.waak().catch((e: unknown) => console.warn(`[regelen] ${(e as Error).message}`)), WAAK_MS).unref();

  function blad(nu = Date.now()): RegeltBlad | null {
    const eigen = config();
    const runner = n.runner();
    if (!eigen || !runner) return null;
    // Kamers en apparaten heten hier zoals overal in de app (besluit 131), ook als Home Assistant ze anders noemt.
    const c = withLayoutNames(eigen, n.layout());
    const r = store.current;
    const metingen = meter.nu(nu);
    const elektrisch = elektrischeApparaten(c, n.layout());
    const ingrepen = runner.ingrepenNu(nu);
    const teken = n.teken();
    const integratie = teken?.integratie != null;
    const perZone = runner.latest?.explanation.perZone ?? [];
    return {
      kamers: c.zones.map((zone): RegeltKamer => {
        const keus = r.kamers[zone.id];
        const terugweg = n.plan(new Set([...regelaar.geregeld, ...zone.actuatorIds]))?.open.every((o) => !o.blokkeert || !zone.actuatorIds.some((id) => c.actuators.find((a) => a.id === id)?.ref.id === o.entiteit)) ?? false;
        const punten = metingen == null ? null : klaarPunten({ config: c, zone, meting: metingen[zone.id] ?? null, elektrisch, terugweg, integratie, proef: r.proeven[zone.id] ?? null, proefLoopt: regelaar.proefLoopt(zone.id) });
        const gebeurd = r.gebeurd.filter((g) => g.zone === zone.id);
        const sinds = keus?.sindsMs ?? nu;
        return {
          id: zone.id,
          naam: zone.name,
          aan: keus != null,
          waarom: regelaar.waarom(zone.id, nu),
          klaar: punten != null && punten.every((p) => p.goed),
          punten,
          vaakBijgesteld: vaakBijgesteld(metingen?.[zone.id]),
          temperatuurC: perZone.find((z) => z.zoneId === zone.id)?.temperatureC ?? null,
          apparaten: zone.actuatorIds.map((id) => {
            const a = c.actuators.find((x) => x.id === id)!;
            const echt = runner.actueel(id);
            return { id, naam: a.name, actie: echt?.action ?? null, doelC: echt?.setpointC ?? null, bijgesteldTotMs: ingrepen[id]?.untilMs ?? null };
          }),
          doelen: Object.fromEntries(Object.entries(zone.setpoints)),
          gebeurd: gebeurd.filter((g) => nu - g.tMs < 2 * DAG_MS).slice(-8).reverse(),
          telling: keus
            ? {
                dagen: Math.floor((nu - sinds) / DAG_MS),
                bijgesteld: gebeurd.filter((g) => g.soort === 'bewoner' && g.tMs >= sinds).length,
                vangnet: gebeurd.filter((g) => g.soort === 'vangnet' && g.tMs >= sinds).length,
              }
            : null,
        };
      }),
      uitval: r.uitval ? { ...r.uitval, vanzelf: teken?.integratie?.vangnet !== 'wacht' && Object.keys(r.kamers).every((z) => regelaar.waarom(z, nu) !== 'wacht-op-bewoner') } : null,
      zekering: c.grid != null,
      nu,
    };
  }

  /** Aanzetten mag alleen als alle punten kloppen; daar beslist de dienst over, niet het scherm. */
  async function zetAan(zoneId: string): Promise<{ ok: true } | { ok: false; reden: string }> {
    const k = blad()?.kamers.find((x) => x.id === zoneId);
    if (!k) return { ok: false, reden: 'die kamer kent de regeling niet' };
    if (!k.aan && !k.klaar) return { ok: false, reden: 'deze kamer is nog niet klaar om te regelen' };
    await regelaar.zetAan(zoneId);
    return { ok: true };
  }

  /** De kamers die SunArc nu echt regelt; bij een uitval kijkt het daar weer mee. */
  const schaduw = (): ReadonlyMap<string, number> => new Map(Object.entries(store.current.kamers).flatMap(([id, k]) => (regelaar.waarom(id) === 'regelt' ? [[id, k.sindsMs] as const] : [])));

  /** Hoeveel kamers er klaar voor zijn en nog uit staan; hooguit eens per minuut nagerekend, want Thuis vraagt het steeds. */
  let klaar = { opMs: -Infinity, n: 0 };
  const klaarNu = (): number => {
    const nu = Date.now();
    if (nu - klaar.opMs > 60_000) klaar = { opMs: nu, n: blad()?.kamers.filter((k) => k.klaar && !k.aan).length ?? 0 };
    return klaar.n;
  };

  return { regelaar, store, meter, blad, zetAan, schaduw, klaarNu };
}
