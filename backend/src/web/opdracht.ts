/**
 * Bedienen met een zin (besluit 148): "doe het licht beneden wat zachter",
 * "screen dicht", "stop".
 *
 * Dit bestand maakt van een zin een opdracht voor een van de bestaande smalle
 * deuren (`/api/licht`, `/api/scene`, `/api/scherm`), met de zin die het huis
 * erbij zegt en een kaartje per apparaat. Het schakelt zelf niets: de pagina
 * stuurt de opdracht naar de deur, met dezelfde inlog, dezelfde regels voor een
 * gast en dezelfde grens op het tempo als een knop.
 *
 * Alleen wat de app mag bedienen staat in de lijst (`bedienbaar`): lampen en
 * scènes als licht bedienen aan staat, schermen als schermen bedienen aan
 * staat. Klimaat staat er nooit in, en een garagedeur is geen scherm.
 *
 * De woordzoeker hieronder herkent de gewone zinnen zelf. Wat hij niet
 * begrijpt, kan een taalmodel kiezen (`taalmodel.ts`); die keuze loopt door
 * dezelfde bouwers (`lichtOpdracht`, `schermOpdracht`, `sceneOpdracht`), zodat
 * er maar één plek is die bepaalt wat mag.
 */

import type { Fact, Lang } from './assistant.js';
import { cap } from './assistant.js';
import type { HouseReport } from './house.js';
import { gewoon, isVraagzin } from './woordzoeker.js';
import { momentWoorden, SFEERMOMENT, type Lichtrecept } from './lichtrecept.js';
import { perTaal } from '../taal/index.js';
import { dingNaam, kamerZin } from '../taal/hulp.js';

/** Losse zinnen van dit bestand, per taal (besluit 344). */
const TAAL_ZIN = perTaal('opdracht');

/* ------------------------------------------------------------ de lijst */

export interface BedienLamp {
  readonly id: string;
  readonly naam: string;
  readonly kamerId: string;
  readonly kamer: string;
  readonly dimbaar: boolean;
  readonly kleurtemp: boolean;
  readonly aan: boolean;
  readonly helderheidPct: number | null;
  /** Het deel van de kamer waar de lamp staat (besluit 95, 206), zoals de zithoek; of null. */
  readonly zone: string | null;
}

/** Een deel van een kamer met eigen lampen (besluit 209): "de zithoek", "de border". */
export interface BedienZone {
  /** Zoals de lichtdeur hem kent: `kamer::zone`. */
  readonly id: string;
  readonly naam: string;
  readonly kamerId: string;
  readonly kamer: string;
  readonly lampen: readonly BedienLamp[];
}

export interface BedienKamer {
  readonly id: string;
  readonly naam: string;
  readonly etageId: string;
  readonly lampen: readonly BedienLamp[];
}

export interface BedienScene {
  readonly id: string;
  readonly naam: string;
  readonly kamer: string;
}

export interface BedienScherm {
  readonly id: string;
  readonly naam: string;
  readonly kamer: string;
  readonly standKiezen: boolean;
  readonly terugmelding: boolean;
  readonly zonnescherm: boolean;
  /** Zoals Home Assistant het zegt: 100 is open. Null zonder terugmelding. */
  readonly positiePct: number | null;
}

export interface Bedienbaar {
  readonly kamers: readonly BedienKamer[];
  readonly zones: readonly BedienZone[];
  readonly lampen: readonly BedienLamp[];
  readonly scenes: readonly BedienScene[];
  readonly schermen: readonly BedienScherm[];
  readonly etages: readonly { readonly id: string; readonly naam: string }[];
  /** Hoe licht nu het beste voelt (besluit 209): bij aan zonder meer. Weg of null: zoals de lamp het onthield. */
  readonly recept?: Lichtrecept | null;
}

/** Wat de app nu mag bedienen, uit het huis zoals het nu is. */
export function bedienbaar(
  house: HouseReport | null,
  mag: { readonly licht: boolean; readonly scenes: boolean; readonly schermen: boolean },
  recept: Lichtrecept | null = null,
): Bedienbaar {
  const kamers: BedienKamer[] = [];
  const zones: BedienZone[] = [];
  const scenes: BedienScene[] = [];
  const schermen: BedienScherm[] = [];
  for (const etage of house?.etages ?? []) {
    for (const r of etage.ruimtes) {
      if (mag.licht) {
        const lampen = r.apparaten
          .filter((d) => d.soort === 'licht')
          .map((d) => ({ id: d.id, naam: d.naam, kamerId: r.id, kamer: r.naam, dimbaar: d.dimbaar, kleurtemp: d.kleurtemp, aan: d.aan, helderheidPct: d.aan ? d.helderheidPct : null, zone: d.zone }));
        if (lampen.length) kamers.push({ id: r.id, naam: r.naam, etageId: etage.id, lampen });
        // De delen van de kamer met een eigen lamp (besluit 209).
        for (const z of r.zones ?? []) {
          const inZone = lampen.filter((l) => l.zone === z.id);
          if (inZone.length) zones.push({ id: `${r.id}::${z.id}`, naam: z.naam, kamerId: r.id, kamer: r.naam, lampen: inZone });
        }
      }
      if (mag.licht && mag.scenes) for (const s of r.scenes) scenes.push({ id: s.id, naam: s.naam, kamer: r.naam });
      if (mag.schermen) {
        for (const d of r.apparaten) {
          if (d.soort !== 'screen' || !d.scherm) continue;
          schermen.push({ id: d.id, naam: d.naam, kamer: r.naam, standKiezen: d.scherm.standKiezen, terugmelding: d.scherm.terugmelding, zonnescherm: d.scherm.zonnescherm === true, positiePct: d.positiePct });
        }
      }
    }
  }
  return {
    kamers,
    zones,
    lampen: kamers.flatMap((k) => k.lampen),
    scenes,
    schermen,
    etages: mag.licht ? (house?.etages ?? []).map((e) => ({ id: e.id, naam: e.naam })) : [],
    recept,
  };
}

/* ------------------------------------------------------------ de opdracht */

/** Wat er veranderde, voor het kaartje onder het antwoord. */
export interface Kaartje {
  readonly soort: 'licht' | 'scene' | 'scherm';
  /** Groot op het kaartje: "40%", "Uit", "Gaat dicht". */
  readonly waarde: string;
  /** Klein eronder: "Plafonnière, was 80%". */
  readonly uitleg: string;
}

export interface Opdracht {
  readonly soort: 'licht' | 'scene' | 'scherm';
  /** De deur waar de pagina de opdracht naartoe stuurt. */
  readonly pad: 'api/licht' | 'api/scene' | 'api/scherm';
  readonly body: Readonly<Record<string, unknown>>;
  /** Wat het huis zegt als het gelukt is. */
  readonly antwoord: string;
  readonly feiten: readonly Fact[];
  readonly gedaan: readonly Kaartje[];
  /** Een scherm dat nu beweegt: dan staat "Stop het screen" erbij. */
  readonly beweegt: { readonly id: string; readonly naam: string } | null;
  /** De kamer waar het over gaat, als ruimte-id, voor de tekening. */
  readonly ruimte: string | null;
  /** Een vervolg dat nu kan, als zin om op te tikken: "Sfeerverlichting ook zachter". */
  readonly vervolg: readonly { readonly label: string; readonly tekst: string }[];
  /** Meer opdrachten erachteraan, door dezelfde deuren (besluit 211): allebei de screens. */
  readonly meer?: readonly { readonly pad: Opdracht['pad']; readonly body: Readonly<Record<string, unknown>> }[];
}

/**
 * Een keuze om op te tikken of te zeggen (besluit 209): het korte woord dat
 * het verschil maakt ("klein"), en de hele zin die het huis dan verstaat
 * ("screen klein dicht"). De pagina stuurt de keuzes mee met je volgende zin.
 */
export interface Optie {
  readonly label: string;
  readonly tekst: string;
}

/** Herkend: een opdracht, of een zin waarom het niet kan, of een vraag terug met keuzes. */
export type Herkend = { readonly ok: true; readonly opdracht: Opdracht } | { readonly ok: false; readonly antwoord: string; readonly keuze?: readonly Optie[] };

export type LichtActie = 'aan' | 'uit' | 'zachter' | 'feller' | 'helderheid' | 'warm' | 'neutraal' | 'koel';
export type SchermActie = 'open' | 'dicht' | 'stop' | 'stand';

const pct = (n: number) => `${Math.round(n)}%`;

// dingNaam en kamerZin staan sinds besluit 353 bij de taal (taal/hulp.ts): de zinnen gebruiken ze.
export { dingNaam } from '../taal/hulp.js';

/** Een naam met een cijfer erin is zelf een feit: dan mag het getal in de zin, zoals hij er staat. */
function naamFeit(naam: string): Fact[] {
  if (!/\d/.test(naam)) return [];
  const vormen = new Set([naam, naam.charAt(0).toLowerCase() + naam.slice(1), naam.toLowerCase()]);
  return [...vormen].map((tekst) => ({ bron: 'naam', tekst }));
}

export type LichtDoel =
  | { readonly soort: 'lamp'; readonly lamp: BedienLamp }
  | { readonly soort: 'kamer'; readonly kamer: BedienKamer }
  | { readonly soort: 'zone'; readonly zone: BedienZone }
  | { readonly soort: 'etage'; readonly id: string; readonly naam: string; readonly lampen: readonly BedienLamp[] }
  | { readonly soort: 'huis'; readonly lampen: readonly BedienLamp[] };

function lampenVan(doel: LichtDoel): readonly BedienLamp[] {
  return doel.soort === 'lamp' ? [doel.lamp] : doel.soort === 'kamer' ? doel.kamer.lampen : doel.soort === 'zone' ? doel.zone.lampen : doel.lampen;
}

/** De helderheid van nu: van de lamp, of de felste die aan is. Null als alles uit is. */
function helderheidNu(lampen: readonly BedienLamp[]): number | null {
  const aan = lampen.filter((l) => l.aan);
  if (!aan.length) return null;
  const h = aan.map((l) => l.helderheidPct).filter((x): x is number => x != null);
  return h.length ? Math.max(...h) : 100;
}

function wasVan(lampen: readonly BedienLamp[], lang: Lang): string {
  const h = helderheidNu(lampen);
  return TAAL_ZIN[lang].was(h != null, h != null && lampen.some((l) => l.dimbaar) && h < 100 ? pct(h) : null);
}

/** Een lichtopdracht, of waarom het niet kan. */
export function lichtOpdracht(doel: LichtDoel, actie: LichtActie, waarde: number | null, b: Bedienbaar, lang: Lang, opts: { readonly gewoon?: boolean } = {}): Herkend {
  const z = TAAL_ZIN[lang];
  const lampen = lampenVan(doel);
  if (!lampen.length) return { ok: false, antwoord: z.geenLampen };
  const naam = doel.soort === 'lamp' ? doel.lamp.naam : doel.soort === 'kamer' ? doel.kamer.naam : doel.soort === 'zone' ? doel.zone.naam : doel.soort === 'etage' ? doel.naam : '';
  // Heten er meer lampen zo, dan zegt het antwoord in welke kamer: dan hoor je het als het de verkeerde is.
  const heet = doel.soort === 'lamp' ? naamMetKamer(doel.lamp, b.lampen, lang) : naam;
  const wie = z.lichtWie(doel.soort, heet);
  const id = doel.soort === 'lamp' ? doel.lamp.id : doel.soort === 'kamer' ? doel.kamer.id : doel.soort === 'zone' ? doel.zone.id : doel.soort === 'etage' ? doel.id : null;
  const ruimte = doel.soort === 'lamp' ? doel.lamp.kamerId : doel.soort === 'kamer' ? doel.kamer.id : doel.soort === 'zone' ? doel.zone.kamerId : null;
  const naamKaart = z.lichtKaart(doel.soort, heet);
  const meervoud = doel.soort !== 'lamp';
  const feitenNaam =
    doel.soort === 'lamp' ? naamFeit(doel.lamp.naam)
    : doel.soort === 'kamer' ? naamFeit(doel.kamer.naam)
    : doel.soort === 'zone' ? naamFeit(doel.zone.naam)
    : doel.soort === 'etage' ? naamFeit(doel.naam)
    : [];
  const was = wasVan(lampen, lang);

  if (actie === 'uit') {
    return klaar(
      { doel: doel.soort, id, aan: false },
      z.isUit(wie, meervoud, doel.soort === 'huis'),
      feitenNaam,
      [{ soort: 'licht', waarde: z.kaartUit, uitleg: `${naamKaart}, ${was}` }],
    );
  }
  if (doel.soort === 'etage' || doel.soort === 'huis') {
    return { ok: false, antwoord: z.alleenUit };
  }
  const dimbaar = lampen.some((l) => l.dimbaar);
  if (actie === 'warm' || actie === 'neutraal' || actie === 'koel') {
    if (!lampen.some((l) => l.kleurtemp)) return { ok: false, antwoord: z.geenTint(wie) };
    const woord = z.tint[actie];
    return klaar({ doel: doel.soort, id, aan: true, kleur: actie }, z.nuTint(wie, woord, meervoud), feitenNaam, [
      { soort: 'licht', waarde: cap(woord), uitleg: naamKaart },
    ]);
  }
  if (actie === 'aan' && waarde == null) {
    const recept = b.recept ?? null;
    const alUit = lampen.every((l) => !l.aan);
    // 's Avonds de sfeerverlichting (besluit 209): eerst vragen, met ja of gewoon het licht.
    const sfeer = (doel.soort === 'kamer' || doel.soort === 'zone') && alUit && !opts.gewoon && recept != null && SFEERMOMENT.has(recept.moment) ? sfeerVoor(b, doel, lang) : null;
    if (sfeer && (doel.soort === 'kamer' || doel.soort === 'zone')) {
      const plek = doel.soort === 'zone' ? doel.zone.naam : doel.kamer.naam;
      return {
        ok: false,
        antwoord: z.sfeerVraag(plek),
        keuze: z.sfeerKeuze(sfeer, plek),
      };
    }
    // Licht dat bij het moment past (besluit 209), alleen als het uit was.
    const tint = lampen.some((l) => l.kleurtemp);
    if (recept && alUit && (dimbaar || tint)) {
      const body: Record<string, unknown> = { doel: doel.soort, id, aan: true };
      if (dimbaar) body['helderheidPct'] = recept.helderheidPct;
      if (tint) body['kleur'] = recept.kleur;
      const tekst = pct(recept.helderheidPct);
      const hoe = momentWoorden(recept.moment, lang);
      return klaar(
        body,
        dimbaar ? z.aanOp(wie, tekst, hoe, meervoud) : z.aanHoe(wie, hoe, meervoud),
        dimbaar ? [...feitenNaam, { bron: 'licht.recept', tekst }] : feitenNaam,
        [{ soort: 'licht', waarde: dimbaar ? tekst : z.kaartAan, uitleg: `${naamKaart}, ${was}` }],
      );
    }
    return klaar({ doel: doel.soort, id, aan: true }, z.isAan(wie, meervoud), feitenNaam, [{ soort: 'licht', waarde: z.kaartAan, uitleg: `${naamKaart}, ${was}` }]);
  }
  if (!dimbaar) return { ok: false, antwoord: z.alleenAanUit(wie) };
  const nu = helderheidNu(lampen);
  let nieuw: number;
  if (actie === 'zachter') nieuw = nu == null ? 30 : Math.max(1, Math.round((nu * 0.5) / 5) * 5 || 5);
  else if (actie === 'feller') nieuw = nu == null ? 100 : Math.min(100, Math.max(nu + 30, Math.round((nu * 1.5) / 5) * 5));
  else nieuw = Math.min(100, Math.max(1, Math.round(waarde ?? 100)));
  const tekst = pct(nieuw);
  return klaar(
    { doel: doel.soort, id, aan: true, helderheidPct: nieuw },
    z.staatOp(wie, tekst, meervoud),
    [...feitenNaam, { bron: 'licht.helderheid', tekst }],
    [{ soort: 'licht', waarde: tekst, uitleg: `${naamKaart}, ${was}` }],
  );

  function klaar(body: Record<string, unknown>, antwoord: string, feiten: Fact[], gedaan: Kaartje[]): Herkend {
    return { ok: true, opdracht: { soort: 'licht', pad: 'api/licht', body, antwoord, feiten, gedaan, beweegt: null, ruimte, vervolg: lichtVervolg(doel, actie, b, lang) } };
  }
}

/** Sfeer op naam: een scène of een lamp met "sfeer", "gezellig" of "avond" erin (besluit 209). */
const SFEER = /\b(sfeer\w*|gezellig\w*|avond\w*|knus|cosy|cozy|relax\w*|mood|evening)\b/;

/**
 * Wat "ja" doet als het huis 's avonds de sfeerverlichting voorstelt, als zin
 * die de woordzoeker zelf verstaat; null als er niets voor te stellen is.
 * Eerst een sfeerlamp in dezelfde zone of kamer, naast ander licht (de
 * sfeerverlichting in de zithoek, naast de plafonnière); bij een hele kamer
 * anders een scène met sfeer in de naam. Een zone zonder sfeerlamp, zoals de
 * keuken in een woonkeuken, krijgt geen voorstel.
 */
function sfeerVoor(b: Bedienbaar, doel: Extract<LichtDoel, { soort: 'kamer' | 'zone' }>, lang: Lang): string | null {
  const lampen = doel.soort === 'zone' ? doel.zone.lampen : doel.kamer.lampen;
  const sfeerLampen = lampen.filter((l) => SFEER.test(gewoon(l.naam)));
  if (sfeerLampen.length && sfeerLampen.length < lampen.length) return `${naamMetKamer(sfeerLampen[0]!, b.lampen, lang)} ${TAAL_ZIN[lang].aan}`;
  if (doel.soort !== 'kamer') return null;
  const scene = b.scenes.find((s) => s.kamer === doel.kamer.naam && SFEER.test(gewoon(s.naam)));
  return scene ? `${TAAL_ZIN[lang].scene} ${naamMetKamer(scene, b.scenes, lang)}` : null;
}

/** Na het licht: de andere lampen in dezelfde kamer, en alles uit. */
function lichtVervolg(doel: LichtDoel, actie: LichtActie, b: Bedienbaar, lang: Lang): { label: string; tekst: string }[] {
  const kamer = doel.soort === 'lamp' ? b.kamers.find((k) => k.id === doel.lamp.kamerId) : doel.soort === 'kamer' ? doel.kamer : doel.soort === 'zone' ? b.kamers.find((k) => k.id === doel.zone.kamerId) : null;
  if (!kamer) return [];
  const z = TAAL_ZIN[lang];
  const uit: { label: string; tekst: string }[] = [];
  const ander = doel.soort === 'lamp' ? kamer.lampen.find((l) => l.id !== doel.lamp.id && l.aan && l.dimbaar) : null;
  if (ander && (actie === 'zachter' || actie === 'feller')) uit.push(z.ook(naamMetKamer(ander, b.lampen, lang), z.ookWoord[actie]));
  const scene = b.scenes.find((s) => s.kamer === kamer.naam);
  if (scene && actie !== 'uit') uit.push(z.sceneKeuze(naamMetKamer(scene, b.scenes, lang)));
  if (actie !== 'uit' && kamer.lampen.length > 1) uit.push(z.allesUit(kamer.naam));
  if (actie === 'uit') uit.push(z.weerAan(kamer.naam));
  return uit.slice(0, 3);
}

export function sceneOpdracht(scene: BedienScene, b: Bedienbaar, lang: Lang): Herkend {
  const kamer = b.kamers.find((k) => k.naam === scene.kamer);
  return {
    ok: true,
    opdracht: {
      soort: 'scene',
      pad: 'api/scene',
      body: { id: scene.id },
      antwoord: TAAL_ZIN[lang].sceneStaatAan(naamMetKamer(scene, b.scenes, lang)),
      feiten: naamFeit(scene.naam),
      gedaan: [{ soort: 'scene', waarde: scene.naam, uitleg: TAAL_ZIN[lang].scene2(scene.kamer.toLowerCase(), scene.kamer) }],
      beweegt: null,
      ruimte: kamer?.id ?? null,
      vervolg: !kamer ? [] : TAAL_ZIN[lang].lichtUit(kamer.naam, kamerZin(kamer.naam)),
    },
  };
}

/** De stand in woorden zoals de app hem toont: "60% dicht", of uitgevouwen bij een zonnescherm. */
function standWoord(s: BedienScherm, lang: Lang): string | null {
  if (s.positiePct == null) return null;
  if (s.zonnescherm) return TAAL_ZIN[lang].zonStand(s.positiePct, pct(s.positiePct));
  return TAAL_ZIN[lang].screenStand(s.positiePct, pct(100 - s.positiePct));
}

/**
 * Een schermopdracht. `waarde` bij `stand` is hoeveel procent dicht, zoals de
 * app het toont (bij een zonnescherm: hoeveel uit); Home Assistant krijgt de
 * stand zoals hij hem kent (100 is open).
 */
export function schermOpdracht(s: BedienScherm, actie: SchermActie, waarde: number | null, b: Bedienbaar, lang: Lang): Herkend {
  const z = TAAL_ZIN[lang];
  const wie = cap(dingNaam(naamMetKamer(s, b.schermen, lang)));
  const feitenNaam = naamFeit(s.naam);
  const ruimte = b.kamers.find((k) => k.naam === s.kamer)?.id ?? null;
  const was = standWoord(s, lang);
  const uitleg = was ? `${s.naam}, was ${was}` : s.naam;
  const vervolg = (lijst: readonly (readonly [string, string])[]) => lijst.map(([label, tekst]) => ({ label, tekst }));
  // Wat erna kan, als zin die de woordzoeker zelf weer verstaat.
  const heel = z.heel(s.naam, s.zonnescherm);
  const op = (body: Record<string, unknown>, antwoord: string, feiten: Fact[], kaart: Kaartje, beweegt: boolean, verder: readonly (readonly [string, string])[]): Herkend => ({
    ok: true,
    opdracht: { soort: 'scherm', pad: 'api/scherm', body, antwoord, feiten, gedaan: [kaart], beweegt: beweegt ? { id: s.id, naam: s.naam } : null, ruimte, vervolg: vervolg(verder) },
  });
  if (actie === 'stop') {
    const zin = s.terugmelding ? z.gestopt : z.gestoptOnbekend(wie, s.naam);
    return op({ id: s.id, actie: 'stop', standPct: null }, zin, feitenNaam, { soort: 'scherm', waarde: z.kaartGestopt, uitleg: s.naam }, false, heel);
  }
  if (actie === 'stand') {
    if (!s.standKiezen) return { ok: false, antwoord: z.geenStand(wie, s.naam) };
    const deel = Math.min(100, Math.max(0, Math.round(waarde ?? 50)));
    const positie = s.zonnescherm ? deel : 100 - deel;
    const tekst = pct(deel);
    return op(
      { id: s.id, actie: 'stand', standPct: positie },
      z.naarStand(wie, s.naam, tekst, s.zonnescherm),
      [...feitenNaam, { bron: 'scherm.stand', tekst }],
      { soort: 'scherm', waarde: z.standKaart(tekst, s.zonnescherm), uitleg },
      true,
      heel,
    );
  }
  // Open is bij een zonnescherm uitvouwen, dicht is inklappen (besluit 128).
  const terug = z.terugKeuze(s.naam, s.zonnescherm, s.standKiezen, actie === 'dicht');
  return op(
    { id: s.id, actie, standPct: null },
    `${z.beweegt(wie, s.naam, s.zonnescherm, actie === 'open')}${z.zegStop}`,
    feitenNaam,
    { soort: 'scherm', waarde: z.beweegtKaart(s.zonnescherm, actie === 'open'), uitleg },
    true,
    [terug],
  );
}

/* ------------------------------------------------------- de zin lezen */

/** Een naam die in de tekst staat, als losse woorden; hoe langer, hoe beter. */
function treffer(tekst: string, naam: string): number {
  const n = gewoon(naam);
  if (n === '') return 0;
  if (` ${tekst} `.includes(` ${n} `)) return n.length + 10;
  // Alle woorden van de naam los in de zin ("lamp woonkamer" bij "Woonkamer lamp").
  const delen = n.split(' ').filter((w) => w.length > 2);
  return delen.length > 1 && delen.every((w) => ` ${tekst} `.includes(` ${w} `)) ? n.length : 0;
}

function beste<T extends { readonly naam: string }>(tekst: string, lijst: readonly T[]): T | null {
  let b: { x: T; s: number } | null = null;
  for (const x of lijst) {
    const s = treffer(tekst, x.naam);
    if (s > 0 && (b == null || s > b.s)) b = { x, s };
  }
  return b?.x ?? null;
}

/*
 * Welke lamp, scène of welk scherm je bedoelt als er meer zo heten (besluit 437): "de plafonnière in de woonkamer
 * uit" deed die van de wasruimte uit, omdat alleen de naam telde. De kamer of zone die je noemt, gaat voor; noem je er
 * geen, dan is het een vraag terug.
 */
type InKamer = { readonly naam: string; readonly kamer: string; readonly kamerId?: string; readonly zone?: string | null };
type Keus<T> =
  | { readonly soort: 'een'; readonly x: T }
  /** Er heten er meer zo, elk in een andere kamer, en de zin noemt geen kamer. */
  | { readonly soort: 'welke'; readonly lijst: readonly T[] }
  /** Wat zo heet, staat in een andere kamer dan de zin noemt. */
  | { readonly soort: 'elders'; readonly plek: string; readonly lijst: readonly T[] };

/** Heet er nog een zo, in een andere kamer? */
function gedeeldeNaam(x: InKamer, lijst: readonly InKamer[]): boolean {
  return lijst.some((y) => y.kamer !== x.kamer && gewoon(y.naam) === gewoon(x.naam));
}

/** De naam, met de kamer erbij als er meer zo heten: "Plafonnière in de woonkamer". */
function naamMetKamer(x: InKamer, lijst: readonly InKamer[], lang: Lang): string {
  return gedeeldeNaam(x, lijst) ? TAAL_ZIN[lang].naamIn(x.naam, x.kamer) : x.naam;
}

function kiesOpNaam<T extends InKamer>(tekst: string, lijst: readonly T[], b: Bedienbaar): Keus<T> | null {
  // Hoe meer van de naam in de zin staat, hoe beter; de woorden naast elkaar gaan alleen bij gelijke stand voor.
  const raak = lijst
    .map((x) => ({ x, s: treffer(tekst, x.naam), n: gewoon(x.naam).length }))
    .filter((r) => r.s > 0)
    .sort((p, q) => q.n - p.n || q.s - p.s)
    .map((r) => r.x);
  if (!raak.length) return null;
  const top = (l: readonly T[]) => l.filter((x) => gewoon(x.naam) === gewoon(l[0]!.naam));
  const zone = beste(tekst, b.zones);
  const kamer = beste(tekst, b.kamers);
  if (zone || kamer) {
    const inZone = zone ? raak.filter((x) => x.zone != null && `${x.kamerId}::${x.zone}` === zone.id) : [];
    const kamers = new Set([kamer?.naam, zone?.kamer].filter((k) => k != null));
    const daar = inZone.length ? inZone : raak.filter((x) => kamers.has(x.kamer));
    if (daar.length) return { soort: 'een', x: daar[0]! };
    // "Lamp tuinhuis" hangt in de tuin: de naam zegt de plek al, dan is het die.
    const plek = (zone ?? kamer)!.naam;
    const eigen = raak.find((x) => treffer(gewoon(x.naam), plek) > 0);
    return eigen ? { soort: 'een', x: eigen } : { soort: 'elders', plek, lijst: top(raak) };
  }
  const zelfde = top(raak);
  return new Set(zelfde.map((x) => x.kamer)).size > 1 ? { soort: 'welke', lijst: zelfde } : { soort: 'een', x: raak[0]! };
}

/** De vraag terug: in welke kamer, met je eigen zin en die kamer als keuze. */
function vraagKamer(ruw: string, k: Exclude<Keus<InKamer>, { soort: 'een' }>, lang: Lang): Herkend {
  const z = TAAL_ZIN[lang];
  const kamers = [...new Set(k.lijst.map((x) => x.kamer))];
  const zin = ruw.trim().replace(/[.!?]+$/, '');
  if (k.soort === 'elders') return { ok: false, antwoord: z.nietDaar(k.plek, ofLijst(kamers, lang)) };
  return { ok: false, antwoord: z.inWelke(ofLijst(kamers, lang)), keuze: kamers.slice(0, 6).map((kamer) => ({ label: kamer, tekst: z.naamIn(zin, kamer) })) };
}

const LICHT_WOORD = /\b(lamp|lampen|lampje|lampjes|licht|lichten|verlichting|spot|spots|spotjes|plafonniere|light|lights)\b/;
const SCHERM_WOORD = /\b(screen|screens|scherm|schermen|zonnescherm|zonwering|rolluik|rolluiken|markies|luifel|blind|blinds|awning|awnings|shutter|shutters|shade|shades)\b/;
/** Meer dan één scherm (besluit 211): meervoud, "allebei", "alle". */
const ALLEMAAL = /\b(screens|schermen|rolluiken|zonneschermen|markiezen|allebei|beide|alle|allemaal|both|all)\b/;

type SchermWat = { readonly actie: SchermActie; readonly waarde: number | null };

/**
 * "Half" als stand, niet als tijd (besluit 224): "het screen half" wel, maar
 * "om half acht" of "half 8" niet. Anders werd "doe de screens om half acht
 * dicht" een screen dat half dichtgaat.
 */
const HALF = /(?<!\bom )\bhalf\b(?! (?:een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|\d+)\b)|\bhalfweg\b|\bhalverwege\b/;
/** Een tijd in de zin ("om half acht", "half 8", "om 19 30"): geen stand, dus weg voordat het getal gelezen wordt. */
const UUR = '(?:een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|\\d{1,2})';
const TIJD = new RegExp(`\\bom (?:half |kwart over |kwart voor )?${UUR}(?: \\d{2})?(?: uur)?\\b|\\b(?:half|kwart over|kwart voor) ${UUR}\\b|\\b${UUR} uur\\b`, 'g');

/** Wat er met een scherm moet gebeuren, of null als het er niet in staat. */
function schermWat(tekst: string, zonnescherm: boolean, omlaag: boolean, omhoog: boolean, namen: readonly string[]): SchermWat | null {
  const n = getal(tekst.replace(TIJD, ' '), namen);
  if (HALF.test(tekst)) return { actie: 'stand', waarde: 50 };
  if (n != null && n > 0 && n < 100) return { actie: 'stand', waarde: n };
  if (zonnescherm) {
    // Een zonnescherm vouw je uit en klap je in.
    if (/\b(uit|uitvouwen|uitrollen|open|openen|out|extend|roll out)\b/.test(tekst) || omlaag) return { actie: 'open', waarde: null };
    if (/\b(in|inklappen|inrollen|dicht|sluit|sluiten|weg|retract|close|roll in)\b/.test(tekst) || omhoog) return { actie: 'dicht', waarde: null };
    return null;
  }
  if (/\b(dicht|sluit|sluiten|close|closed|shut)\b/.test(tekst) || omlaag || n === 100) return { actie: 'dicht', waarde: null };
  if (/\b(open|openen|weg|opendoen|open doen)\b/.test(tekst) || omhoog || n === 0) return { actie: 'open', waarde: null };
  return null;
}

/** De richting als woorden die de woordzoeker weer verstaat: "dicht", "open", "op 40". */
function watWoord(w: SchermWat, lang: Lang): string {
  return TAAL_ZIN[lang].wat(w.actie, w.waarde);
}

/**
 * Meer schermen tegelijk (besluit 211): de eerste is de opdracht, de rest
 * gaat erachteraan (`meer`), elk door dezelfde deur.
 */
function meerdereSchermen(lijst: readonly BedienScherm[], wat: SchermWat, b: Bedienbaar, lang: Lang): Herkend {
  const losse = lijst.map((x) => schermOpdracht(x, wat.actie, wat.waarde, b, lang)).filter((h): h is Extract<Herkend, { ok: true }> => h.ok).map((h) => h.opdracht);
  if (!losse.length) return schermOpdracht(lijst[0]!, wat.actie, wat.waarde, b, lang);
  const zon = lijst.every((x) => x.zonnescherm);
  const wie = TAAL_ZIN[lang].schermenWie(zon);
  const hoe = TAAL_ZIN[lang].schermenHoe(wat.actie, pct(wat.waarde ?? 0), zon);
  const [eerste, ...rest] = losse;
  return {
    ok: true,
    opdracht: {
      ...eerste!,
      antwoord: `${wie} ${hoe}.`,
      feiten: losse.flatMap((o) => o.feiten),
      gedaan: losse.flatMap((o) => o.gedaan),
      beweegt: null,
      meer: rest.map((o) => ({ pad: o.pad, body: o.body })),
    },
  };
}

/** Te weinig licht, als gevoel (besluit 209): dan gaat het licht aan, of feller. */
const DONKER = /\b(donker|te donker|zo donker|erg donker|schemerig|ik zie niks|ik zie niets|zie geen hand|dark|too dark|so dark|gloomy|cant see)\b/;
/** Te veel licht, als gevoel: dan zachter. */
const FEL = /\b(te fel|zo fel|erg fel|veel te fel|verblind\w*|te licht|too bright|so bright|blinding)\b/;
const STOP = /^(stop|stoppen|stop maar|ho|halt|stop het scherm|stop het screen|stop screen|stop scherm|stop zonnescherm|stop het zonnescherm|stop it|stop the screen|stop the blinds|stop the awning|stop the shutter)$/;

/**
 * Een percentage of een los getal: "40", "op 40", "40 procent". Zonder de
 * namen van wat er bediend wordt: "spot 3 op 20" is 20, niet 3.
 */
function getal(tekst: string, namen: readonly string[] = []): number | null {
  let t = ` ${tekst} `;
  for (const naam of namen) if (naam) t = t.split(` ${gewoon(naam)} `).join(' ');
  // Een tijd is geen stand ("over 5 minuten" zette de lamp op 5%).
  t = t.replace(/ (?:over|in|na|binnen) \d{1,3} (?:minuut|minuten|min|seconden|sec|uur|uren|kwartier|minutes?|hours?|seconds?)(?= )/g, ' ').replace(/ (?:om|at) \d{1,2}(?: \d{2})?(?: uur)?(?= )/g, ' ').replace(/ \d{1,3} (?:minuut|minuten|uur|uren|minutes?|hours?)(?= )/g, ' ');
  const m = /(?:^| )(\d{1,3})(?= |$)/.exec(t.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 100 ? n : null;
}

/* ------------------------------------------------------- doorvragen */

/**
 * Wat het verschil maakt tussen namen (besluit 209): "Screen klein" en
 * "Screen groot" worden "klein" en "groot". Zonder verschil: de hele naam.
 */
export function onderscheid(namen: readonly string[]): string[] {
  const woorden = namen.map((n) => n.split(/\s+/).filter(Boolean));
  const overal = (w: string) => woorden.every((ws) => ws.some((x) => x.toLowerCase() === w.toLowerCase()));
  const kort = woorden.map((ws) => ws.filter((w) => !overal(w)).join(' '));
  return kort.every((k, i) => k !== '' && kort.indexOf(k) === i) ? kort : [...namen];
}

/** "klein of groot", met een komma ervoor bij meer dan twee. */
function ofLijst(labels: readonly string[], lang: Lang): string {
  const of = TAAL_ZIN[lang].of;
  return labels.length <= 2 ? labels.join(` ${of} `) : `${labels.slice(0, -1).join(', ')} ${of} ${labels.at(-1)}`;
}

const RANG: readonly (readonly string[])[] = [
  ['eerste', 'eerst', 'een', 'first', 'one'],
  ['tweede', 'twee', 'second', 'two'],
  ['derde', 'drie', 'third', 'three'],
  ['vierde', 'vier', 'fourth', 'four'],
];
const JA = /^(ja|jawel|graag|ja graag|doe maar|prima|goed|oke|ok|yes|yes please|sure|please)\b/;
const NEE = /^(nee|nee hoor|nee dank je|liever niet|niet|no|no thanks|nope)\b/;

/**
 * Welke keuze je bedoelt (besluit 209), uit wat je zei of tikte: een woord
 * uit het label ("de grote"), "de eerste", of ja en nee bij een ja-nee-vraag.
 * Null als het geen van de keuzes is: dan is het gewoon een nieuwe zin.
 */
export function kiesUit(ruw: string, opties: readonly Optie[]): Optie | null {
  const tekst = gewoon(ruw);
  if (tekst === '' || !opties.length) return null;
  // Precies de zin of het label van een keuze (een tik).
  const precies = opties.find((o) => gewoon(o.tekst) === tekst || gewoon(o.label) === tekst);
  if (precies) return precies;
  const ja = opties.find((o) => /^(ja|yes)\b/.test(gewoon(o.label)));
  const nee = opties.find((o) => /^(nee|no)\b/.test(gewoon(o.label)));
  if (ja && nee) {
    if (NEE.test(tekst)) return nee;
    if (JA.test(tekst)) return ja;
  }
  const los = ` ${tekst} `;
  // "Allebei", "beide", "alle": de keuze voor allemaal, als die er is.
  const alles = opties.find((o) => /^(allebei|allemaal|both|all)$/.test(gewoon(o.label)));
  if (alles && /\b(allebei|beide|alle|allemaal|both|all)\b/.test(tekst)) return alles;
  for (const [i, woorden] of RANG.entries()) if (i < opties.length && woorden.some((w) => los.includes(` ${w} `))) return opties[i]!;
  if (/\b(laatste|last)\b/.test(tekst)) return opties.at(-1)!;
  // Een woord uit het label, ook verbogen: "de grote" bij "groot", "de kleine" bij "klein".
  const stam = (w: string) => w.replace(/e$/, '').replace(/(.)\1$/, '$1').replace(/([aeiou])\1/g, '$1');
  const woorden = tekst.split(' ').map(stam);
  const raak = opties.filter((o) => gewoon(o.label).split(' ').filter((w) => w.length > 2 && !/^(nee|gewoon|licht|ja)$/.test(w)).some((w) => woorden.includes(stam(w))));
  return raak.length === 1 ? raak[0]! : null;
}

/**
 * Koos het taalmodel één scherm terwijl je zin er geen noemt (besluit 224)? Dan
 * de vraag die de woordzoeker ook stelt: "groot of klein, of allebei?". Null
 * als de zin het scherm noemt, "allebei" zegt, of er maar één van die soort is.
 */
export function schermVaag(ruw: string, opdracht: Opdracht, b: Bedienbaar, lang: Lang): Herkend | null {
  // Koos het model een lamp of scène waarvan er meer zo heten, en noemt je zin zijn kamer niet: ook vragen.
  if (opdracht.soort === 'scene' || opdracht.body['doel'] === 'lamp') {
    const lijst: readonly (InKamer & { readonly id: string })[] = opdracht.soort === 'scene' ? b.scenes : b.lampen;
    const x = lijst.find((l) => l.id === opdracht.body['id']);
    if (!x || !gedeeldeNaam(x, lijst)) return null;
    const t = gewoon(ruw);
    const zone = b.zones.find((zz) => zz.kamer === x.kamer && treffer(t, zz.naam) > 0);
    if (zone || treffer(t, x.kamer) > 0) return null;
    return vraagKamer(ruw, { soort: 'welke', lijst: lijst.filter((l) => gewoon(l.naam) === gewoon(x.naam)) }, lang);
  }
  if (opdracht.soort !== 'scherm') return null;
  const s = b.schermen.find((x) => x.id === opdracht.body['id']);
  const actie = opdracht.body['actie'] as SchermActie | undefined;
  if (!s || actie == null || actie === 'stop') return null;
  const tekst = gewoon(ruw);
  if (ALLEMAAL.test(tekst) || beste(tekst, b.schermen)?.id === s.id) return null;
  const soort = b.schermen.filter((x) => x.zonnescherm === s.zonnescherm);
  if (soort.length < 2) return null;
  // Het woord dat het verschil maakt, ook verbogen: "het grote screen" noemt "Screen groot".
  const stam = (w: string) => w.replace(/e$/, '').replace(/(.)\1$/, '$1').replace(/([aeiou])\1/g, '$1');
  const woorden = tekst.split(' ').map(stam);
  const eigen = onderscheid(soort.map((x) => x.naam))[soort.indexOf(s)] ?? '';
  if (eigen && gewoon(eigen).split(' ').every((w) => woorden.includes(stam(w)))) return null;
  const pct = opdracht.body['standPct'];
  const wat = watWoord({ actie, waarde: typeof pct === 'number' ? pct : null }, lang);
  const h = herkenOpdracht(`${s.zonnescherm ? 'zonnescherm' : 'screen'} ${wat}`, b, lang);
  return h && !h.ok ? h : null;
}

/**
 * Leest een opdracht in eigen woorden. Null als het geen opdracht is (dan is
 * het een vraag, of iets voor het taalmodel). `laatsteScherm` is het scherm dat
 * de pagina net liet bewegen, voor een kale "stop".
 */
export function herkenOpdracht(ruw: string, b: Bedienbaar, lang: Lang, laatsteScherm: string | null = null): Herkend | null {
  let tekst = gewoon(ruw).replace(/%/g, '');
  if (tekst === '') return null;
  // Een vraag is geen opdracht: "waarom is het licht aan?", "staat het screen dicht?", "was de leeslamp vannacht aan?".
  if ((/^(waarom|wanneer|hoe|wat|welke|staat|staan|is|zijn|why|when|how|what|which)\b/.test(tekst) || isVraagzin(tekst)) && !/^(wat|hoe) (zachter|feller|lager|hoger)/.test(tekst)) return null;
  // "Mag ik de screens dicht laten": dan hoeft er juist niets te bewegen.
  if (/^(?:mag|kan|moet|zal|may|can|should|must) (?:ik|het|we|i|it)\b.*\b(?:laten|houden|leave|keep)\b/.test(tekst)) return null;
  const z = TAAL_ZIN[lang];
  // "Nee, gewoon licht" (besluit 209): dan niet nog eens naar de sfeerverlichting vragen.
  const gewoonLicht = /\b(gewoon|just)\b/.test(tekst);
  tekst = tekst.replace(/\b(gewoon|just)\b/g, ' ').replace(/\s+/g, ' ').trim();
  // Graden zijn warmte: "zet de keuken op 20 graden" is geen lamp op 20 procent.
  if (/\b(?:graden|graad|degrees?)\b/.test(tekst) && !/\b(?:licht\w*|lamp\w*|lights?)\b/.test(tekst)) return null;
  // Aan elkaar geschreven werkwoorden (besluit 224): "dichtdoen", "opendraaien", "aandoen". Whisper schrijft ze vaak als één woord.
  tekst = tekst.replace(/\b(dicht|open|aan|uit)(doen|draaien|maken|rollen|trekken|zetten)\b/g, '$1 $2');

  // Stop: een genoemd scherm, het scherm dat net bewoog, of het enige van die soort.
  if (STOP.test(tekst) || (/\bstop\b/.test(tekst) && SCHERM_WOORD.test(tekst))) {
    const zonnescherm = /\b(zonnescherm|zonwering|markies|luifel|awning)\b/.test(tekst);
    const soort = SCHERM_WOORD.test(tekst) ? b.schermen.filter((x) => x.zonnescherm === zonnescherm) : b.schermen;
    const s =
      beste(tekst, b.schermen) ??
      soort.find((x) => x.id === laatsteScherm) ??
      (soort.length === 1 ? soort[0]! : null) ??
      (b.schermen.length === 1 ? b.schermen[0]! : null);
    if (s) return schermOpdracht(s, 'stop', null, b, lang);
    if (!(STOP.test(tekst) && b.schermen.length > 1)) return null;
    const labels = onderscheid(b.schermen.map((x) => x.naam));
    return {
      ok: false,
      antwoord: z.welkStop(ofLijst(labels, lang)),
      keuze: b.schermen.slice(0, 4).map((x, i) => ({ label: labels[i]!, tekst: z.stopTekst(x.naam) })),
    };
  }

  // "naar beneden" en "naar boven" zijn een richting, geen kamer.
  const omlaag = /\bnaar beneden\b|\bomlaag\b|\bneer\b|\bneerlaten\b|\bzakken\b|\bdown\b|\blower\b/.test(tekst);
  const omhoog = /\bnaar boven\b|\bomhoog\b|\boptrekken\b|\bup\b|\braise\b/.test(tekst);
  tekst = tekst.replace(/\bnaar (beneden|boven)\b/g, ' ').replace(/\s+/g, ' ').trim();

  // Een scherm: genoemd, of een woord voor scherm.
  const schermKeus = kiesOpNaam(tekst, b.schermen, b);
  if (schermKeus?.soort === 'elders') return vraagKamer(ruw, schermKeus, lang);
  const gelijk = schermKeus?.soort === 'welke' ? schermKeus.lijst : null;
  const scherm = schermKeus?.soort === 'een' ? schermKeus.x : null;
  if (!scherm && !gelijk && SCHERM_WOORD.test(tekst) && !b.schermen.length) {
    return { ok: false, antwoord: z.schermenUit };
  }
  if (scherm || gelijk || (SCHERM_WOORD.test(tekst) && b.schermen.length)) {
    const zonnescherm = /\b(zonnescherm|zonneschermen|zonwering|markies|luifel|awning|awnings)\b/.test(tekst);
    let kandidaten: readonly BedienScherm[] = scherm ? [scherm] : gelijk ? gelijk : b.schermen.filter((s) => (zonnescherm ? s.zonnescherm : !s.zonnescherm));
    // Wat er moet gebeuren, los van welk scherm: dan kan het ook voor allemaal of als keuze.
    const wat = schermWat(tekst, kandidaten[0]?.zonnescherm === true, omlaag, omhoog, [scherm?.naam ?? '', scherm?.kamer ?? '']);
    // Bij twee de kamer die genoemd wordt. Hangen er in die kamer ook twee, dan blijft het een vraag (besluit 224).
    const inKamer = kandidaten.length > 1 ? kandidaten.filter((x) => treffer(tekst, x.kamer) > 0) : [];
    if (inKamer.length > 1) kandidaten = inKamer;
    const s = kandidaten.length === 1 ? kandidaten[0]! : inKamer.length === 1 ? inKamer[0]! : null;
    if (s == null) {
      if (!kandidaten.length || wat == null) return null;
      // Meervoud of "allebei" (besluit 211): "doe de screens naar beneden" doet ze allemaal.
      if (ALLEMAAL.test(tekst)) return meerdereSchermen(kandidaten, wat, b, lang);
      if (gelijk) return vraagKamer(ruw, { soort: 'welke', lijst: gelijk }, lang);
      // Anders doorvragen met het woord dat het verschil maakt (besluit 209), en de richting in de keuze.
      const labels = onderscheid(kandidaten.map((x) => x.naam));
      const woord = watWoord(wat, lang);
      return {
        ok: false,
        antwoord: z.welkeScherm(ofLijst(labels, lang)),
        keuze: [
          ...kandidaten.slice(0, 3).map((x, i) => ({ label: labels[i]!, tekst: `${x.naam} ${woord}` })),
          z.allemaal(kandidaten.length > 2, z.schermSoort(zonnescherm), woord),
        ],
      };
    }
    return wat ? schermOpdracht(s, wat.actie, wat.waarde, b, lang) : null;
  }

  // Een scène, bij naam: "scène film", of de naam alleen als die lang genoeg is.
  const scene = kiesOpNaam(tekst.replace(/\bscene\b/g, ' ').replace(/\s+/g, ' ').trim(), b.scenes.filter((s) => /\bscene\b/.test(tekst) || gewoon(s.naam).length >= 4), b);
  if (scene && (/\bscene\b/.test(tekst) || /\b(aan|zet|start|kies|activate|turn on|switch on)\b/.test(tekst))) return scene.soort === 'een' ? sceneOpdracht(scene.x, b, lang) : vraagKamer(ruw, scene, lang);

  // Licht: een lamp bij naam, een deel van een kamer (de zithoek), of een kamer met een woord voor licht.
  const keus = kiesOpNaam(tekst, b.lampen, b);
  // Alleen een woord voor licht ("de lamp in de keuken") en in die kamer heet er geen zo: dan het licht van die kamer.
  const kaalLicht = keus?.soort === 'elders' && gewoon(keus.lijst[0]!.naam).split(' ').every((w) => LICHT_WOORD.test(w));
  const lamp = keus?.soort === 'een' ? keus.x : keus?.soort === 'welke' ? keus.lijst[0]! : null;
  const zone = lamp ? null : beste(tekst, b.zones);
  const kamer = lamp || zone ? null : beste(tekst, b.kamers);
  const overal = /\b(alle lampen|alles|overal|hele huis|heel het huis|in huis|all lights|all the lights|everything|whole house|every light)\b/.test(tekst);
  const etage = lamp || zone || kamer ? null : beste(tekst, b.etages);
  // Een gevoel is ook een opdracht (besluit 209): "het is donker in de keuken", "het is hier te fel".
  const donker = DONKER.test(tekst);
  const fel = FEL.test(tekst);
  const gevoel = donker || fel;
  // Een deel van een kamer heeft alleen licht: "zet de zithoek aan" is genoeg.
  if (!keus && !zone && !gevoel && !(LICHT_WOORD.test(tekst) || (kamer && /\b(dimmen|dim|zachter|feller)\b/.test(tekst)))) return null;
  const doelLampen = lamp ? [lamp] : zone ? zone.lampen : kamer ? kamer.lampen : [];
  const actie: LichtActie | null =
    fel ? 'zachter'
    : donker ? (doelLampen.some((l) => l.aan) ? 'feller' : 'aan')
    : /\b(uit|uitzetten|uitdoen|off)\b/.test(tekst) ? 'uit'
    : /\b(zachter|dimmen|dim|donkerder|lager|minder fel|minder|softer|dimmer|darker|turn down|lower)\b/.test(tekst) ? 'zachter'
    : /\b(feller|harder|helderder|lichter|hoger|meer licht|brighter|brighten|turn up|more light)\b/.test(tekst) ? 'feller'
    : /\b(warm|warmer|warmwit|gezellig|cosy|cozy)\b/.test(tekst) ? 'warm'
    : /\b(koel|koeler|koud|daglicht|cool|cooler|daylight)\b/.test(tekst) ? 'koel'
    : /\b(neutraal|neutral)\b/.test(tekst) ? 'neutraal'
    : getal(tekst, [lamp?.naam ?? '', zone?.naam ?? '', kamer?.naam ?? '']) != null ? 'helderheid'
    : /\b(aan|aanzetten|aandoen|on)\b/.test(tekst) ? 'aan'
    : null;
  if (actie == null) return null;
  if (keus?.soort === 'welke' || (keus?.soort === 'elders' && !kaalLicht)) return vraagKamer(ruw, keus, lang);
  let doel: LichtDoel | null = null;
  if (lamp) doel = { soort: 'lamp', lamp };
  else if (zone) doel = { soort: 'zone', zone };
  else if (kamer) doel = { soort: 'kamer', kamer };
  else if (etage) doel = { soort: 'etage', id: etage.id, naam: etage.naam, lampen: b.kamers.filter((k) => k.etageId === etage.id).flatMap((k) => k.lampen) };
  else if (overal) doel = { soort: 'huis', lampen: b.lampen };
  if (doel == null) {
    if (!b.lampen.length) return { ok: false, antwoord: z.lichtUitStaat };
    // Een plek die de woordzoeker niet kent ("op de trap"): het taalmodel mag het proberen.
    if (gevoel && /\b(in|op|bij|aan|boven|onder|naast) (de|het|mijn|onze)?\s?\w{3,}/.test(tekst.replace(/\b(in|op) (huis|hier)\b/g, ' '))) return null;
    // Doorvragen (besluit 209): bij een paar kamers met licht, die als keuze.
    const plekken = gevoel || actie === 'aan' ? b.kamers.filter((k) => (fel ? k.lampen.some((l) => l.aan) : true)) : [];
    // "Het is hier zo fel" en er brandt maar in één kamer licht: daar.
    if (fel && plekken.length === 1) return lichtOpdracht({ soort: 'kamer', kamer: plekken[0]! }, 'zachter', null, b, lang);
    if (plekken.length >= 2 && plekken.length <= 4) {
      const zin = (k: BedienKamer) => z.lichtZin(k.naam, fel, donker && k.lampen.some((l) => l.aan));
      return { ok: false, antwoord: z.inWelke(ofLijst(plekken.map((k) => k.naam), lang)), keuze: plekken.map((k) => ({ label: k.naam, tekst: zin(k) })) };
    }
    if (gevoel) return { ok: false, antwoord: z.inWelkeGevoel };
    return { ok: false, antwoord: z.welkLicht };
  }
  const n = getal(tekst, [lamp?.naam ?? '', zone?.naam ?? '', kamer?.naam ?? '', etage?.naam ?? '']);
  return lichtOpdracht(doel, actie, actie === 'helderheid' ? n : null, b, lang, { gewoon: gewoonLicht });
}
