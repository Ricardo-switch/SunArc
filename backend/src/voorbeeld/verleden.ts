/*
 * De dagen voor vandaag in het voorbeeldhuis: twee weken logboek voor de zomer
 * en voor de winter, en wat SunArc daaruit over de kamers leert.
 *
 * Dat wordt bij het bouwen van de app gemaakt, met de gewone regeling en het
 * gewone leren op de standen van die dagen (`maakVerleden`), want op een Pi zou
 * het bij het openen te lang duren. Bij het openen gaat het naar het logboek
 * van het voorbeeld, met de tijden verschoven naar vandaag (`zetVerleden`).
 */

import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { parseSiteConfig } from '../config/schema.js';
import type { SiteConfig } from '../core/model.js';
import { dagIn } from '../core/opmaak.js';
import type { StrategyRegistry } from '../core/strategy.js';
import { THERMISCH_FILE, ThermischLeer } from '../web/thermisch.js';
import { type Seizoen, dagBegin } from './dag.js';
import { METERKAMERS, VOORBEELD_SITE, staten } from './huis.js';
import { Verloop } from './verloop.js';
import { LOGBOEK, vulAan } from './voorloop.js';

export const VERLEDEN_DAGEN = 14;
const DAG_MS = 86_400_000;
/** Om de vijf minuten: korter dan het gat waarbij Vandaag een periode afbreekt. */
const STAP_MS = 5 * 60_000;
/** Het bestand naast de gebouwde code. */
export const VERLEDEN_FILE = 'verleden.json.gz';

interface Bewaard {
  readonly versie: 1;
  /** Per seizoen de middernacht van "vandaag" toen het gemaakt werd, en de regels van het logboek ervoor. */
  readonly seizoenen: readonly { readonly seizoen: Seizoen; readonly begin: number; readonly regels: readonly string[] }[];
  readonly thermisch: unknown;
}

/** Maakt het verleden: rekent de dagen ervoor na en leert eruit. */
export async function maakVerleden(strategies: StrategyRegistry, dagen = VERLEDEN_DAGEN): Promise<Buffer> {
  const gelezen = parseSiteConfig(VOORBEELD_SITE, { knownStrategies: strategies.ids });
  if (!gelezen.ok) throw new Error('de configuratie van het voorbeeldhuis klopt niet');
  const map = await mkdtemp(join(tmpdir(), 'sunarc-verleden-'));
  try {
    const seizoenen: { seizoen: Seizoen; begin: number; regels: string[] }[] = [];
    // Eerst de winter en dan de zomer van hetzelfde jaar, zodat het leren ze in volgorde leest.
    for (const [seizoen, nu] of [['winter', Date.UTC(2026, 0, 28, 11)], ['zomer', Date.UTC(2026, 6, 15, 11)]] as const) {
      const begin = dagBegin(seizoen, nu);
      const verloop = new Verloop({ seizoen, begin });
      const eigen = await mkdtemp(join(map, `${seizoen}-`));
      for (let d = dagen; d >= 1; d--) {
        const dag = verloop.terug(d);
        await vulAan({
          config: gelezen.config, strategies, logDir: eigen, stapMs: STAP_MS, kamers: METERKAMERS,
          standen: (t) => staten({ seizoen, minuut: Math.floor((t - dag.begin) / 60_000) }, new Map(), t, dag),
          vanMs: dag.begin, totMs: dag.begin + DAG_MS,
        });
      }
      const regels: string[] = [];
      for (const naam of (await readdir(eigen)).filter((x) => LOGBOEK.test(x)).sort()) {
        const tekst = await readFile(join(eigen, naam), 'utf-8');
        await writeFile(join(map, naam), tekst);
        regels.push(...tekst.split('\n').filter(Boolean));
      }
      seizoenen.push({ seizoen, begin, regels });
    }
    const leer = new ThermischLeer({ logDir: map, now: () => Date.UTC(2026, 6, 15, 11) });
    const thermisch = await leer.bijwerken(gelezen.config, null, METERKAMERS.map(({ id, naam }) => ({ id, naam })));
    return gzipSync(JSON.stringify({ versie: 1, seizoenen, thermisch } satisfies Bewaard), { level: 9 });
  } finally {
    await rm(map, { recursive: true, force: true });
  }
}

/** Elke tijd in een regel van het logboek verschoven: alleen getallen die een tijdstip in ms van deze jaren zijn. */
const verschuif = (regel: string, ms: number) => regel.replace(/\b1[789]\d{11}\b/g, (n) => String(Number(n) + ms));

/** Zet het verleden in het logboek van het voorbeeld, alsof het tot vannacht liep. Geeft het aantal regels. */
export async function zetVerleden(bestand: Buffer, logDir: string, nuMs: number, config: SiteConfig): Promise<number> {
  const b = JSON.parse(gunzipSync(bestand).toString('utf-8')) as Bewaard;
  const perDag = new Map<string, string[]>();
  let n = 0;
  for (const s of b.seizoenen) {
    const ms = dagBegin(s.seizoen, nuMs) - s.begin;
    for (const regel of s.regels) {
      const r = verschuif(regel, ms);
      const t = Number(/^\{"t":(\d+)/.exec(r)?.[1]);
      if (!Number.isFinite(t)) continue;
      const dag = new Date(t).toISOString().slice(0, 10);
      const lijst = perDag.get(dag);
      if (lijst) lijst.push(r);
      else perDag.set(dag, [r]);
      n++;
    }
  }
  for (const [dag, regels] of perDag) await writeFile(join(logDir, `decisions-${dag}.ndjson`), `${regels.join('\n')}\n`);
  if (b.thermisch) {
    const vandaag = dagIn(nuMs, config.timezone);
    await writeFile(join(logDir, THERMISCH_FILE), JSON.stringify({ ...(b.thermisch as object), dag: vandaag, sindsMs: dagBegin('winter', nuMs) - VERLEDEN_DAGEN * DAG_MS }));
  }
  return n;
}

/** Het verleden dat bij het bouwen gemaakt is, of null als het er niet is (bij het ontwikkelen). */
export async function gebouwdVerleden(): Promise<Buffer | null> {
  return readFile(new URL(`./${VERLEDEN_FILE}`, import.meta.url)).catch(() => null);
}
