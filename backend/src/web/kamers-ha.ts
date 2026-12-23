/**
 * De kamers volgen Home Assistant (besluit 362, versie 3). Zodra de indeling
 * één keer bewaard was, keek SunArc niet meer naar de gebieden: wat in Home
 * Assistant weg was bleef staan, en wat erbij kwam verscheen niet.
 *
 *  - Een gebied dat weg is: de kamer gaat vanzelf weg als hij leeg is. Staat er
 *    nog iets in, dan kiest de bewoner bij Je huis: weghalen of houden.
 *  - Een gebied dat erbij kwam en waar iets in zit, wordt een kamer. Erbij
 *    betekent: SunArc kende het nog niet (`haBekend`). Zo komt een kamer die
 *    de bewoner weghaalde nooit vanzelf terug, en krijgt een huis dat zijn
 *    kamers zelf anders indeelde er geen dubbele bij.
 *  - De eerste keer bij een bestaand huis is elk gebied met iets erin bekend, en
 *    komt er alleen iets bij als dat zeker nieuw is: SunArc kent er apparaten
 *    in, geen daarvan heeft al een plek. Nooit een tweede kamer met dezelfde
 *    naam.
 *  - Een leeg gebied wordt pas een kamer als de bewoner het tekent: Je huis
 *    biedt het aan, en een vak dat zo heet hoort er vanzelf bij.
 *
 * Zuiver: de gebieden en de indeling erin, de nieuwe indeling eruit.
 */
import type { HouseRegisters } from './house.js';
import { isTuinNaam, outsideFromNames } from './house-indeling.js';
import { floorOrder, hoortBijVerwarming, MAX_GEBIEDEN, MAX_ROOMS, OUTSIDE_FLOOR, type Layout, type LayoutRoom } from './layout.js';

/** Wat Home Assistant en het huis over de gebieden weten. */
export interface GebiedenNu {
  readonly registers: Pick<HouseRegisters, 'areas' | 'floors' | 'devices' | 'entities'>;
  /** De kamer die een gebied zou worden, met de etage die Home Assistant zegt. */
  readonly kamerVan: (gebied: string, bezet: ReadonlySet<string>) => LayoutRoom | null;
  /** Per gebied de apparaten die SunArc erin kent. */
  readonly apparaten: ReadonlyMap<string, readonly string[]>;
  /** Staat dit gebied in Home Assistant op een etage die Buiten heet? */
  readonly buiten: (gebied: string) => boolean;
  /** Bestaat dit apparaat nog? Wat uit Home Assistant verdween, houdt een kamer niet vast. */
  readonly bestaat: (id: string) => boolean;
}

/** Hoort bij een gebied zonder dat er iets staat. */
const GEEN_APPARAAT = /^(automation|script|scene|person|zone|group)\./;

/** De gebieden waar in Home Assistant iets in zit: een apparaat of entiteit die aanstaat, geen automatisering. */
export function gevuld(r: GebiedenNu['registers']): Set<string> {
  const perApparaat = new Map(r.devices.map((d) => [d.id, d.area_id]));
  const uit = new Set<string>();
  for (const e of r.entities) {
    if (e.disabled_by || GEEN_APPARAAT.test(e.entity_id)) continue;
    const gebied = e.area_id ?? (e.device_id ? perApparaat.get(e.device_id) : null);
    if (gebied) uit.add(gebied);
  }
  return uit;
}

/** Wat een kamer verraadt: een thermometer, een bewegingsmelder of een raam- of deurcontact. */
const MELDER = { sensor: new Set(['temperature']), binary_sensor: new Set(['motion', 'occupancy', 'presence', 'window', 'door', 'opening']) } as const;

/**
 * De gebieden met een thermometer, bewegingsmelder of raamcontact (aanvulling besluit 362). SunArc stuurt die niet,
 * maar een gebied met alleen zoiets is wel een kamer: eerst kwam die alleen onder Kamers beheren.
 */
export function metMelder(r: GebiedenNu['registers']): Set<string> {
  const perApparaat = new Map(r.devices.map((d) => [d.id, d.area_id]));
  const uit = new Set<string>();
  for (const e of r.entities) {
    if (e.disabled_by || e.hidden_by || e.entity_category) continue;
    const domein = e.entity_id.split('.')[0] as keyof typeof MELDER;
    const klasse = e.device_class ?? e.original_device_class ?? '';
    if (!MELDER[domein]?.has(klasse)) continue;
    const gebied = e.area_id ?? (e.device_id ? perApparaat.get(e.device_id) : null);
    if (gebied) uit.add(gebied);
  }
  return uit;
}

/** Is er iets voor het klimaat ingesteld, ook als de kamer niets regelt? Dan gaat hij nooit vanzelf weg. */
export function heeftRegeling(l: Pick<Layout, 'kamers'>, k: LayoutRoom): boolean {
  return (
    hoortBijVerwarming(l.kamers, k) ||
    k.rollen !== undefined ||
    !!k.bronnen?.length ||
    !!k.meten?.length ||
    k.zones.some((z) => z.rollen || z.meten)
  );
}

/**
 * Is een kamer leeg: geen zichtbaar apparaat, geen vak in de tekening, niets
 * van het klimaat en geen eigen delen? Een verborgen apparaat telt niet mee.
 */
export function isLeeg(l: Layout, k: LayoutRoom, nu: Pick<GebiedenNu, 'apparaten' | 'bestaat'>): boolean {
  const verborgen = new Set(l.verborgen ?? []);
  const toegewezen = Object.entries(l.apparaten);
  if (toegewezen.some(([id, a]) => a.kamer === k.id && !verborgen.has(id) && nu.bestaat(id))) return false;
  // Wat in het gebied hangt zonder eigen plek, staat ook in de kamer.
  if (k.haGebied && (nu.apparaten.get(k.haGebied) ?? []).some((id) => !l.apparaten[id] && !verborgen.has(id))) return false;
  if (Object.values(l.plattegrond ?? {}).some((vakken) => vakken.some((r) => kamerVanRuimte(r.kamer) === k.id && r.vakken.length > 0))) return false;
  return !heeftRegeling(l, k) && k.zones.length === 0 && !(l.accu?.plek === 'binnen' && l.accu.kamer === k.id);
}

/** Een ruimte buiten kan een deel zijn: `kamer~zone`. */
const kamerVanRuimte = (kamer: string | null | undefined) => (kamer == null ? null : kamer.split('~')[0]!);

/**
 * De indeling zonder een kamer. Zijn apparaten hebben geen eigen plek meer
 * (het gebied in Home Assistant zegt dan waar ze staan, of ze komen bij Zonder
 * kamer), zijn vak in de tekening blijft zonder naam, en wie met hem meedeed,
 * doet dat niet meer.
 */
export function zonderKamer(l: Layout, id: string): Layout {
  const { kamersVerborgen, ...rest } = l;
  const verborgen = (kamersVerborgen ?? []).filter((x) => x !== id);
  return {
    ...zonderVak(rest, id),
    kamers: l.kamers.filter((k) => k.id !== id).map((k) => (k.meedoenMet === id ? (({ meedoenMet: _m, ...x }) => x)(k) : k)),
    apparaten: Object.fromEntries(Object.entries(l.apparaten).filter(([, a]) => a.kamer !== id)),
    ...(verborgen.length ? { kamersVerborgen: verborgen } : {}),
  };
}

/** De tekening zonder de kamer: zijn vak blijft zonder naam, en een thuisaccu die er stond hangt weer aan de gevel. */
function zonderVak(l: Layout, id: string): Layout {
  return {
    ...l,
    ...metVakken(l, (r) => kamerVanRuimte(r.kamer) !== id),
    ...(l.accu?.plek === 'binnen' && l.accu.kamer === id ? { accu: { plek: 'gevel' as const, kamer: null } } : {}),
  };
}

type Vakken = NonNullable<Layout['plattegrond']>[string];

/** De tekening waarin alleen de vakken die mogen hun kamer houden; de rest blijft zonder naam. */
function metVakken(l: Layout, mag: (r: Vakken[number], etage: string) => boolean): Pick<Layout, 'plattegrond'> {
  if (!l.plattegrond) return {};
  const los = (r: Vakken[number]) => (({ kamer: _k, ...rest }) => rest)(r);
  return { plattegrond: Object.fromEntries(Object.entries(l.plattegrond).map(([etage, ruimtes]) => [etage, ruimtes.map((r) => (mag(r, etage) ? r : los(r)))])) };
}

const gewoon = (naam: string) => naam.trim().toLowerCase();

/** De kamers met een gebied dat in Home Assistant niet meer bestaat. */
export function wegInHa(l: Pick<Layout, 'kamers'>, areas: readonly { readonly area_id: string }[]): LayoutRoom[] {
  const er = new Set(areas.map((a) => a.area_id));
  return l.kamers.filter((k) => k.haGebied != null && !er.has(k.haGebied));
}

/**
 * Is de lijst van Home Assistant te vertrouwen? Een lege lijst, of een waarin
 * ineens meer dan de helft van de gekoppelde gebieden ontbreekt, is eerder een
 * storing dan een opruiming: dan verandert er niets.
 */
export function teVertrouwen(l: Pick<Layout, 'kamers'>, areas: readonly { readonly area_id: string }[]): boolean {
  const gekoppeld = l.kamers.filter((k) => k.haGebied != null).length;
  const weg = wegInHa(l, areas).length;
  return areas.length > 0 && (weg <= 1 || weg <= gekoppeld / 2);
}

/** Laat de indeling de gebieden van Home Assistant volgen. Dezelfde indeling als er niets verandert. */
export function volgHa(l: Layout, nu: GebiedenNu, nuMs: number): Layout {
  const { areas } = nu.registers;
  if (!teVertrouwen(l, areas)) return l;
  let uit = l;

  // 1. Weg in Home Assistant en leeg: vanzelf weg. Wat niet leeg is, vraagt Je huis.
  for (const k of wegInHa(uit, areas)) if (isLeeg(uit, k, nu)) uit = zonderKamer(uit, k.id);

  const eersteKeer = uit.haBekend === undefined;
  uit = koppelNamen(uit, nu);
  if (eersteKeer) {
    /*
     * 2. Alleen de eerste keer: een etage die Buiten heet stond op niveau 0 op de begane grond, en een overkapping was
     * nog geen naam voor buiten. Zo'n kamer hoort buiten. Daarna beslist de bewoner, met Etage bij de kamer.
     */
    const kamers = uit.kamers.map((k) => {
      const hoort = k.etage !== OUTSIDE_FLOOR && k.haGebied != null && areas.some((a) => a.area_id === k.haGebied) && (nu.buiten(k.haGebied) || /overkapping|pergola/i.test(k.naam));
      return hoort && !heeftRegeling(uit, k) ? naarEtage(k, OUTSIDE_FLOOR) : k;
    });
    if (kamers.some((k, i) => k !== uit.kamers[i])) uit = opruimen({ ...uit, kamers });
  }

  // 3. Nieuw in Home Assistant, met iets erin: een kamer erbij.
  const bekend = new Set(uit.haBekend ?? []);
  const gekoppeld = new Set(uit.kamers.map((k) => k.haGebied));
  const namen = new Set(uit.kamers.map((k) => gewoon(k.naam)));
  const vol = gevuld(nu.registers);
  const melder = metMelder(nu.registers);
  // Eén keer: een gebied dat SunArc al kende, maar met alleen een melder erin, komt er alsnog bij.
  const meldersNu = !uit.haMelders;
  const etages = new Set<string>([...floorOrder(uit), OUTSIDE_FLOOR]);
  const nieuw: LayoutRoom[] = [];
  for (const a of areas) {
    if (bekend.has(a.area_id) && !(meldersNu && melder.has(a.area_id) && !gekoppeld.has(a.area_id))) continue;
    if (gekoppeld.has(a.area_id)) {
      bekend.add(a.area_id);
      continue;
    }
    const kent = nu.apparaten.get(a.area_id) ?? [];
    // Een leeg gebied blijft onbekend: het komt erbij zodra er iets in zit.
    if (!vol.has(a.area_id) && kent.length === 0) continue;
    bekend.add(a.area_id);
    const erbij = !namen.has(gewoon(a.name)) && (!eersteKeer || melder.has(a.area_id) || (kent.length > 0 && kent.every((id) => !uit.apparaten[id])));
    if (!erbij || uit.kamers.length + nieuw.length >= MAX_ROOMS) continue;
    const k = nu.kamerVan(a.area_id, new Set([...uit.kamers, ...nieuw].map((x) => x.id)));
    if (!k) continue;
    // Een etage die het huis niet kent, zou de tekening veranderen: dan op de begane grond, de bewoner verzet hem.
    nieuw.push({ ...k, etage: etages.has(k.etage) ? k.etage : 'bg', nieuwMs: nuMs });
    namen.add(gewoon(k.naam));
  }
  const lijst = [...bekend].sort().slice(0, MAX_GEBIEDEN);
  if (nieuw.length || JSON.stringify(lijst) !== JSON.stringify(uit.haBekend)) uit = { ...uit, kamers: [...uit.kamers, ...nieuw], haBekend: lijst };
  // Is er zo één bijgekomen, dan niet nog eens: wat de bewoner daarna weghaalt, blijft weg.
  if (meldersNu && nieuw.some((k) => k.haGebied && melder.has(k.haGebied))) uit = { ...uit, haMelders: true };
  return uit;
}

/**
 * Een getekend vak met een eigen naam die in Home Assistant een gebied is, of in SunArc een kamer die nog nergens
 * getekend is: dat vak wordt die kamer, op de etage waar hij getekend is. Zo staat een apparaat dat later in het gebied
 * komt meteen in het getekende vak, en komt er geen tweede kamer met dezelfde naam. Hoofdletters en spaties tellen niet.
 */
export function koppelNamen(l: Layout, nu: Pick<GebiedenNu, 'registers' | 'kamerVan'>): Layout {
  const getekend = new Set(Object.values(l.plattegrond ?? {}).flatMap((ruimtes) => ruimtes.map((r) => kamerVanRuimte(r.kamer))));
  const verborgen = new Set(l.kamersVerborgen ?? []);
  const etages = new Set<string>([...floorOrder(l), OUTSIDE_FLOOR]);
  let kamers = [...l.kamers];
  const bekend = new Set(l.haBekend ?? []);
  const naarKamer = new Map<string, string>();
  for (const [etage, ruimtes] of Object.entries(l.plattegrond ?? {})) {
    if (!etages.has(etage)) continue;
    for (const r of ruimtes) {
      if (r.kamer || !r.naam || !r.vakken.length) continue;
      const naam = gewoon(r.naam);
      if (naarKamer.has(naam)) continue;
      const k = kamers.find((x) => gewoon(x.naam) === naam);
      if (k) {
        if (getekend.has(k.id) || verborgen.has(k.id) || (etage === OUTSIDE_FLOOR && k.etage !== etage && hoortBijVerwarming(kamers, k))) continue;
        if (k.etage !== etage) kamers = kamers.map((x) => (x === k ? naarEtage(k, etage) : x));
        naarKamer.set(naam, k.id);
        continue;
      }
      const a = nu.registers.areas.find((x) => gewoon(x.name) === naam && !kamers.some((y) => y.haGebied === x.area_id));
      if (!a || kamers.some((x) => x.zones.some((z) => gewoon(z.naam) === naam)) || kamers.length >= MAX_ROOMS) continue;
      const nieuw = nu.kamerVan(a.area_id, new Set(kamers.map((x) => x.id)));
      if (!nieuw) continue;
      kamers.push(naarEtage(nieuw, etage));
      bekend.add(a.area_id);
      naarKamer.set(naam, nieuw.id);
    }
  }
  if (!naarKamer.size) return l;
  const gehad = new Set<string>();
  const plattegrond = Object.fromEntries(Object.entries(l.plattegrond ?? {}).map(([etage, ruimtes]) => [etage, ruimtes.map((r) => {
    const id = r.kamer || !r.naam || !r.vakken.length || !etages.has(etage) ? undefined : naarKamer.get(gewoon(r.naam));
    if (!id || gehad.has(id)) return r;
    gehad.add(id);
    return { kamer: id, ...(r.samen ? { samen: r.samen } : {}), vakken: r.vakken };
  })]));
  // Of dit de eerste keer is, blijft te zien: dan is er nog geen lijst met bekende gebieden.
  return opruimen({ ...l, kamers, plattegrond, ...(l.haBekend ? { haBekend: [...bekend].sort().slice(0, MAX_GEBIEDEN) } : {}) });
}

/**
 * Een kamer op een andere etage. Tussen binnen en buiten valt weg wat alleen
 * daar bestaat: de soort, de zonelijn, en wat er verwarmt. De delen houden hun
 * naam.
 */
export function naarEtage(k: LayoutRoom, etage: string): LayoutRoom {
  if ((k.etage === OUTSIDE_FLOOR) === (etage === OUTSIDE_FLOOR)) return { ...k, etage };
  const { soort: _s, zoneLijn: _z, buiten: _b, rollen: _r, bronnen: _w, ...rest } = k;
  return { ...rest, etage, zones: k.zones.map((z) => ({ id: z.id, naam: z.naam })) };
}

/** Na een andere etage: een vak op de oude etage blijft zonder naam, en een apparaat krijgt een nieuwe plek. */
export function opruimen(l: Layout): Layout {
  const etageVan = new Map(l.kamers.map((k) => [k.id, k.etage]));
  const apparaten = Object.fromEntries(
    Object.entries(l.apparaten).map(([id, a]) => {
      if (!a.plek || a.plek.etage === etageVan.get(a.kamer)) return [id, a];
      const { plek: _p, raam: _r, ...zonder } = a;
      return [id, zonder];
    }),
  );
  const accu = l.accu?.plek === 'binnen' && etageVan.get(l.accu.kamer ?? '') === OUTSIDE_FLOOR ? { accu: { plek: 'gevel' as const, kamer: null } } : {};
  return {
    ...l,
    apparaten,
    ...accu,
    ...metVakken(l, (r, etage) => {
      const id = kamerVanRuimte(r.kamer);
      return id == null || !etageVan.has(id) || etageVan.get(id) === etage;
    }),
  };
}

/** Een gebied uit Home Assistant dat nog geen kamer is: waar het daar staat, en of er nog niets in zit. */
export interface GebiedKeus {
  readonly id: string;
  readonly naam: string;
  readonly etage: string;
  readonly leeg?: true;
  /** Staat daar bij Buiten, maar is aan de naam geen tuin of oprit: het kan ook in het huis liggen. */
  readonly overal?: true;
}

/**
 * Gebieden die de bewoner nog kan toevoegen ("Ook in Home Assistant"): er hoort geen kamer bij. Ook een kamer die hij
 * eerder weghaalde, en ook een gebied zonder apparaten: wie begint met tekenen, heeft die vaak nog niet.
 */
export function ookInHa(l: Layout, nu: Pick<GebiedenNu, 'registers' | 'kamerVan'>): GebiedKeus[] {
  const gekoppeld = new Set(l.kamers.map((k) => k.haGebied));
  // Ook een gebied dat de bewoner als zone van een kamer koos (besluit 372), komt niet meer als losse kamer.
  const namen = new Set(l.kamers.flatMap((k) => [k.naam, ...k.zones.map((z) => z.naam)]).map(gewoon));
  const vol = gevuld(nu.registers);
  const etages = new Set<string>([...floorOrder(l), OUTSIDE_FLOOR]);
  return nu.registers.areas
    .filter((a) => a.name.trim() && !gekoppeld.has(a.area_id) && !namen.has(gewoon(a.name)))
    .map((a) => {
      const etage = nu.kamerVan(a.area_id, new Set())?.etage ?? 'bg';
      const overal = etage === OUTSIDE_FLOOR && outsideFromNames({ naam: a.name, zones: [] }, []).soort === 'tuin' && !isTuinNaam(a.name);
      return { id: a.area_id, naam: a.name.trim(), etage: etages.has(etage) ? etage : 'bg', ...(overal ? { overal: true as const } : {}), ...(vol.has(a.area_id) ? {} : { leeg: true as const }) };
    });
}

/** Zo lang heet een kamer nieuw, als hij nog geen vak in de tekening heeft. */
const NIEUW_MS = 7 * 86_400_000;

/** De kamers die vanzelf uit Home Assistant kwamen en waar de bewoner nog niets mee deed. */
export function nieuweKamers(l: Layout, nuMs: number): LayoutRoom[] {
  const getekend = new Set(Object.values(l.plattegrond ?? {}).flatMap((ruimtes) => ruimtes.map((r) => kamerVanRuimte(r.kamer))));
  return l.kamers.filter((k) => k.nieuwMs != null && nuMs - k.nieuwMs < NIEUW_MS && !getekend.has(k.id));
}

/** De kamers waar de bewoner over kiest: weg in Home Assistant, maar niet leeg. Alleen als de lijst te vertrouwen is. */
export function vraagKamers(l: Layout, areas: readonly { readonly area_id: string }[]): LayoutRoom[] {
  return teVertrouwen(l, areas) ? wegInHa(l, areas) : [];
}

/** Wat de bewoner met een kamer kan doen (besluit 362). */
export const KAMER_ACTIES = ['verbergen', 'terughalen', 'weghalen', 'houden', 'etage', 'toevoegen'] as const;

export type KamerUitkomst = { readonly ok: true; readonly layout: Layout } | { readonly ok: false; readonly status: 400 | 404 | 409; readonly reden: string };

const niet = (status: 400 | 404 | 409, reden: string): KamerUitkomst => ({ ok: false, status, reden });

/**
 * Een actie van de bewoner, op de indeling van nu: `{ actie, kamer }`, met
 * `etage` erbij voor een andere etage, of `{ actie: 'toevoegen', gebied }`,
 * ook met een `etage`: die van het vak waar hij getekend wordt. Met `gebieden` meer tegelijk.
 * Het bewaren, met de toets, doet de indeling zelf.
 */
export function kamerActie(l: Layout, verzoek: Readonly<Record<string, unknown>>, nu: GebiedenNu): KamerUitkomst {
  const { actie, kamer, gebied, etage } = verzoek;
  // Alle lege kamers van een etage in één keer (`gebieden`): lukt er een niet, dan verandert er niets.
  if (actie === 'toevoegen' && Array.isArray(verzoek['gebieden'])) {
    const lijst = verzoek['gebieden'] as unknown[];
    if (!lijst.length || lijst.length > MAX_ROOMS) return niet(400, `1 tot ${MAX_ROOMS} gebieden`);
    let uit = l;
    for (const g of lijst) {
      const r = kamerActie(uit, { actie, gebied: g, ...(etage === undefined ? {} : { etage }) }, nu);
      if (!r.ok) return r;
      uit = r.layout;
    }
    return { ok: true, layout: uit };
  }
  if (!(KAMER_ACTIES as readonly unknown[]).includes(actie)) return niet(400, `actie is ${KAMER_ACTIES.join(', ')}`);
  // Is er nog nooit gekeken, dan is wat er nu is bekend: anders komt een kamer die weggaat vanzelf terug.
  const metBekend = (id: string | null): Layout => {
    const was = l.haBekend ?? [...gevuld(nu.registers)];
    return { ...l, haBekend: [...new Set(id == null ? was : [...was, id])].sort().slice(0, MAX_GEBIEDEN) };
  };

  if (actie === 'toevoegen') {
    if (typeof gebied !== 'string' || !nu.registers.areas.some((a) => a.area_id === gebied)) return niet(404, 'dat gebied staat niet in Home Assistant');
    if (l.kamers.some((k) => k.haGebied === gebied)) return niet(409, 'dat gebied is al een kamer');
    if (l.kamers.length >= MAX_ROOMS) return niet(409, `hooguit ${MAX_ROOMS} kamers`);
    const k = nu.kamerVan(gebied, new Set(l.kamers.map((x) => x.id)));
    if (!k) return niet(409, 'dat gebied heeft geen naam');
    const bestaat = (e: unknown): e is string => e === OUTSIDE_FLOOR || floorOrder(l).includes(e as string);
    if (etage !== undefined && !bestaat(etage)) return niet(400, 'die etage is er niet');
    return { ok: true, layout: { ...metBekend(gebied), kamers: [...l.kamers, { ...k, etage: etage ?? (bestaat(k.etage) ? k.etage : 'bg') }] } };
  }

  const was = l.kamers.find((k) => k.id === kamer);
  if (!was) return niet(404, 'die kamer is er niet');
  const { nieuwMs: _n, ...k } = was;
  const met = (x: LayoutRoom, basis: Layout = l): Layout => ({ ...basis, kamers: l.kamers.map((y) => (y.id === x.id ? x : y)) });
  const verborgen = (l.kamersVerborgen ?? []).filter((id) => id !== k.id);

  if (actie === 'terughalen') return { ok: true, layout: { ...met(k), kamersVerborgen: verborgen } };
  // Houden: de kamer is dan van de bewoner, en hoort niet meer bij een gebied.
  if (actie === 'houden') return { ok: true, layout: met({ ...k, haGebied: null }) };
  if (actie === 'etage') {
    if (typeof etage !== 'string' || (etage !== OUTSIDE_FLOOR && !floorOrder(l).includes(etage))) return niet(400, 'die etage is er niet');
    if (etage === OUTSIDE_FLOOR && hoortBijVerwarming(l.kamers, k)) return niet(409, 'deze kamer hoort bij de verwarming en kan niet naar buiten');
    return { ok: true, layout: opruimen(met(naarEtage(k, etage))) };
  }
  if (hoortBijVerwarming(l.kamers, k)) return niet(409, 'deze kamer hoort bij de verwarming');
  if (actie === 'verbergen') return { ok: true, layout: zonderVak({ ...met(k), kamersVerborgen: [...verborgen, k.id] }, k.id) };
  return { ok: true, layout: zonderKamer(k.haGebied ? metBekend(k.haGebied) : l, k.id) };
}
