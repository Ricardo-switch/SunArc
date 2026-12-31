/**
 * Verwarmen in een ruimte buiten, zoals een tuinhuis (besluit 432): de ruimtes uit het huis, de deur van met de hand,
 * de meldingen naar de telefoon van wie hem aanzette, en elke minuut de ronde. Naar Home Assistant alleen met open
 * deuren (besluit 309); zonder deuren leert hij mee en zet hij niets aan.
 */
import { inHuisMetDeuren, logDir } from './begin.js';
import type { MaakBuitenNodig } from '../main.js';
import { type BuitenRuimte, BuitenKlimaat, type BuitenMelding, dichteRuimtes } from '../web/buitenklimaat.js';
import { alsMelding, ontvangersVan } from '../web/push.js';
import { klok as klokVan } from '../web/klimaatbrug.js';
import { perTaal } from '../taal/index.js';

const ZIN = perTaal('buiten');

/** Het huis uitrekenen kost tijd: een minuut dezelfde ruimtes. */
const RUIMTES_MS = 60_000;

export function maakBuiten(nodig: MaakBuitenNodig) {
  const { allStates, bewonersStore, client, handbediening, klopt, losKlimaat, telefoonDeur, telefoons, voorkeuren } = nodig;
  let laatst: { tMs: number; lijst: BuitenRuimte[] } | null = null;
  function ruimtes(): readonly BuitenRuimte[] {
    const nu = Date.now();
    if (laatst && nu - laatst.tMs < RUIMTES_MS) return laatst.lijst;
    const huis = nodig.houseReport();
    if (!huis) return [];
    laatst = { tMs: nu, lijst: dichteRuimtes(huis.etages) };
    return laatst.lijst;
  }

  /**
   * Hoeveel de kachels nemen: de vermogensmeters in hetzelfde gebied als het apparaat, of met de naam van een van zijn
   * keuzes erin ("Haard", "Heater"). Zonder zo'n meter null: dan zegt het blad niets over stroom.
   */
  function wattVan(id: string): number | null {
    const keuzes = allStates.get(id)?.attributes['preset_modes'];
    const namen = (Array.isArray(keuzes) ? keuzes : []).filter((x): x is string => typeof x === 'string' && x.length >= 4).map((x) => x.toLowerCase());
    const reg = nodig.houseRegisters;
    if (!reg) return null;
    const gebiedVan = (e: { readonly area_id?: string | null; readonly device_id?: string | null }) => e.area_id ?? reg.devices.find((d) => d.id === e.device_id)?.area_id ?? null;
    const zelf = reg.entities.find((e) => e.entity_id === id);
    const gebied = zelf ? gebiedVan(zelf) : null;
    let som = 0;
    let n = 0;
    for (const e of reg.entities) {
      if (!e.entity_id.startsWith('sensor.')) continue;
      const s = allStates.get(e.entity_id);
      if (s?.attributes['device_class'] !== 'power') continue;
      const woorden = String(s.attributes['friendly_name'] ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u);
      if (!(namen.some((x) => woorden.includes(x)) || (gebied != null && gebiedVan(e) === gebied))) continue;
      const w = Number(s.state);
      if (s.state === '' || !Number.isFinite(w)) continue;
      som += s.attributes['unit_of_measurement'] === 'kW' ? w * 1000 : w;
      n++;
    }
    return n ? som : null;
  }

  /** De melding naar wie hem aanzette; vanaf de wand of een gast naar elke bewoner met een telefoon. */
  async function meld(m: BuitenMelding): Promise<void> {
    if (!telefoonDeur || !voorkeuren || !bewonersStore) return;
    const allen = ontvangersVan(bewonersStore.current, voorkeuren, telefoons()).filter((o) => o.telefoon);
    const zelf = allen.filter((o) => o.account === m.door);
    const tz = nodig.siteConfig?.timezone ?? 'Europe/Amsterdam';
    const klok = (ms: number) => klokVan(ms, tz);
    for (const o of zelf.length ? zelf : allen) {
      const taal = o.taal ?? 'nl';
      const z = ZIN[taal];
      const c = (x: number) => `${(Math.round(x * 2) / 2).toLocaleString('en', { maximumFractionDigits: 1 }).replace('.', taal === 'nl' ? ',' : '.')}°`;
      const watt = (x: number) => `${Math.round(x).toLocaleString(taal === 'nl' ? 'nl-NL' : 'en-GB')} W`;
      const heel = (x: number) => `${Math.round(x)}°`;
      const knop = (wat: 'LANGER' | 'UIT', title: string) => ({ action: `SUNARC_${wat}|${m.id}`, title });
      const uit = m.soort === 'aan'
        ? { titel: z.aan(m.kamer), tekst: (m.laat ? z.aanLaat : z.aanTekst)(c(m.doelC), klok(m.klaarMs), klok(m.uitMs)), knoppen: [knop('UIT', z.nuUit)] }
        : m.soort === 'wacht'
        ? { titel: z.wacht(m.kamer), tekst: z.wachtTekst(watt(m.straksW), watt(m.kanW), klok(m.uitMs)), knoppen: [] }
        : { titel: z.eind(m.kamer, klok(m.uitMs)), tekst: m.nuC == null || m.straksC == null || m.nuC - m.straksC < 1 ? z.eindKort : z.eindTekst(heel(m.nuC), heel(m.straksC)), knoppen: [...(m.langer ? [knop('LANGER', z.langer)] : []), knop('UIT', z.nuUit)] };
      const bericht = alsMelding({ dienst: o.telefoon!.dienst, ...uit, tag: `smart-climate-buiten-${m.id.replace(/[^a-z0-9_]/g, '-')}`, dringend: true, stil: false }, nodig.paneelPad);
      await client.callService('notify', o.telefoon!.dienst, bericht, {}).catch((e: unknown) => console.warn(`Melding naar ${o.telefoon!.dienst} lukte niet: ${(e as Error).message}`));
    }
  }

  const buiten = new BuitenKlimaat({
    ruimtes,
    state: (id) => allStates.get(id),
    buitenC: () => nodig.buitenNuC(),
    hand: inHuisMetDeuren && handbediening
      ? {
          zetLos: (id, doelC, voor, totMs) => handbediening.zetLos(id, doelC, voor, totMs),
          uitLos: (id) => handbediening.uitLos(id),
          get terugzetten() {
            return handbediening.terugzetten;
          },
          klaar: () => handbediening.klaar(),
        }
      : null,
    kanHand: () => losKlimaat().map((k) => k.id),
    wattVan,
    aansluiting: () => nodig.aansluitingNu(),
    meld,
    map: logDir !== '' ? logDir : null,
  });
  void buiten.klaar();

  client.on('meldingKnop', (wat, id) => {
    // Alleen een apparaat dat in zo'n ruimte staat, en dat nu met de hand aan is.
    if (!ruimtes().some((r) => r.klimaat.some((k) => k.id === id))) return;
    buiten.knop(wat, id).then(
      (ok) => console.log(`[buiten] knop onder de melding: ${wat} ${id}${ok ? '' : ', niet meer nodig'}`),
      (e: unknown) => console.warn(`[buiten] knop onder de melding lukte niet: ${(e as Error).message}`),
    );
  });
  setInterval(() => {
    if (allStates.size === 0) return;
    buiten.ronde().then(
      ({ gedaan, mislukt }) => {
        gedaan.forEach((g) => console.log(`[buiten] ${g}`));
        if (mislukt) {
          klopt.meld({ soort: 'gepland', id: 'buiten', tekst: mislukt.kamer, sindsMs: Date.now() });
          console.warn(`[buiten] ${mislukt.id} aanzetten lukte niet: ${mislukt.reden}`);
        } else klopt.gelukt('gepland', 'buiten');
      },
      (e: unknown) => console.warn(`[buiten] ${(e as Error).message}`),
    );
  }, 60_000).unref();
  return { buiten };
}
