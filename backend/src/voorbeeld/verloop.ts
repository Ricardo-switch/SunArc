/*
 * Het verloop van het voorbeeldhuis: ruim een jaar terug tot en met vandaag, in
 * stappen van vijf minuten, met één som voor alles.
 *
 * De zon met wolken die voorbijschuiven, kamers die naar buiten afkoelen en
 * verwarmen door de zon en door wat er aan staat, een thuisaccu en een auto die
 * echt vol en leeg raken. De standen van nu, de meters van Energie, Gisteren en
 * het logboek van de dagen ervoor komen er allemaal uit, dus ze kloppen met
 * elkaar. Wat de bezoeker zelf aanzet telt mee vanaf het moment dat hij het deed:
 * zet je de airco aan en schuif je de tijd vooruit, dan zie je de kamer zakken.
 *
 * Alles ligt vast (geen toeval): elke keer hetzelfde huis en hetzelfde weer.
 */

import { type Klok, type Seizoen, type Weer, type WeerKeuze, ZON, weerOp } from './dag.js';

export const STAP_MIN = 5;
const STAPPEN = 1440 / STAP_MIN;
const DT = STAP_MIN / 60;
/** Zoveel dagen terug hebben de meters een verleden. */
export const DAGEN_TERUG = 400;
/** De laatste weken zijn van het gekozen seizoen; verder terug telt de datum. */
const VAN_NU = 21;
const NAAR_DATUM = 30;

/** De laadgrens van de auto in het voorbeeldhuis. */
export const AUTO_GRENS = 90;
const AUTO_KWH = 58;
const ACCU_KWH = 5.2;

/** Wat de bezoeker zelf zette: een stand, vanaf een minuut van de dag, met wat er daarvoor stond. */
export interface Ingreep {
  readonly state: string;
  readonly attributes: Record<string, unknown>;
  readonly vanaf?: number;
  readonly eerder?: Ingreep;
}
export type Ingrepen = Map<string, Ingreep>;

/** Wat de bezoeker had gezet op minuut `m` van de dag, of niets. */
export function ingreepOp(ingrepen: Ingrepen, id: string, m: number): Ingreep | undefined {
  let i = ingrepen.get(id);
  while (i && (i.vanaf ?? 0) > m) i = i.eerder;
  return i;
}

export const KAMERS = ['woonkamer', 'keuken', 'badkamer', 'slaapkamer', 'kinderkamer', 'zolder'] as const;
export type Kamer = (typeof KAMERS)[number];

/** Een airco of thermostaat op één moment. */
export interface KlimaatStand {
  readonly stand: 'off' | 'heat' | 'cool';
  readonly doel: number;
  /** Doet hij nu echt iets, of wacht hij tot de kamer verder zakt of stijgt. */
  readonly bezig: boolean;
}

/** Het voorbeeld op één moment. */
export interface Moment {
  /** De zon boven de horizon: 0 bij opkomst, 1 bij ondergang; 0 in de nacht. */
  readonly zonStand: number;
  readonly zonHoogte: number;
  /** Wat de panelen leveren, in watt. */
  readonly zonW: number;
  readonly buitenC: number;
  readonly weer: Weer;
  readonly licht: boolean;
  readonly avond: boolean;
  /** De droger draait (op zon). */
  readonly droger: boolean;
  /** Hij heeft vandaag gedraaid en is klaar. */
  readonly drogerKlaar: boolean;
  /** De airco in de woonkamer koelt. */
  readonly koelt: boolean;
  /** De warmtepomp verwarmt. */
  readonly verwarmt: boolean;
  readonly autoLaadt: boolean;
  readonly autoPct: number;
  /** Waarmee de auto laadt, in ampère; ook als hij stilstaat, dan zoals hij ingesteld staat. */
  readonly autoA: number;
  readonly autoW: number;
  /** De auto is weg: 's avonds van half zeven tot negen (de pagina Auto, onderweg). */
  readonly autoWeg: boolean;
  readonly batterijPct: number;
  /** Positief is laden, negatief is het huis voeden. */
  readonly batterijW: number;
  readonly lampen: boolean;
  readonly screensDicht: boolean;
  /** Wat het huis zelf gebruikt, zonder auto en batterij. */
  readonly huisW: number;
  readonly warmtepompW: number;
  readonly aircoW: number;
  readonly aircoZolderW: number;
  readonly drogerW: number;
  readonly ontvochtigerW: number;
  readonly temp: Readonly<Record<Kamer, number>>;
  readonly co2: Readonly<Record<'woonkamer' | 'slaapkamer', number>>;
  readonly klimaat: Readonly<Record<'warmtepomp' | 'badkamer' | 'airco' | 'aircoZolder', KlimaatStand>>;
}

/** De meters met een verleden, in de volgorde waarin een stap ze bewaart. */
const METERS = ['zonW', 'huisW', 'autoW', 'batterijW', 'warmtepompW', 'aircoW', 'aircoZolderW', 'drogerW', 'ontvochtigerW', 'buitenC', 'co2Woonkamer', 'co2Slaapkamer', ...KAMERS] as const;
export type Meter = (typeof METERS)[number];
const N = METERS.length;
const PLEK = Object.fromEntries(METERS.map((m, i) => [m, i])) as Readonly<Record<Meter, number>>;

/* ---- het weer ---- */

const klem = (n: number, van: number, tot: number) => Math.max(van, Math.min(tot, n));
const meng = (a: number, b: number, f: number) => a + (b - a) * f;
const deel = (n: number) => n - Math.floor(n);
/** Vast toeval tussen 0 en 1. */
const worp = (a: number, b: number) => deel(Math.sin(a * 127.1 + b * 311.7) * 43_758.5453);
/** Vloeiende ruis tussen 0 en 1 langs `x`. */
function ruis(zaad: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  return meng(worp(zaad, i), worp(zaad, i + 1), f * f * (3 - 2 * f));
}

/** Hoeveel van de zon de panelen halen bij dit weer; sneeuw ligt erop. */
const OP_PANELEN: Readonly<Record<Weer, number>> = { zon: 1, bewolkt: 0.33, regen: 0.12, sneeuw: 0.025 };
/** Hoe het weer de temperatuur buiten drukt, in de zomer en in de winter. */
const KOELER: Readonly<Record<Weer, readonly [number, number]>> = { zon: [0, 0], bewolkt: [2, 0], regen: [5, 0], sneeuw: [2.5, 2.5] };

/** Het weer van de dagen ervoor, van gisteren af terug. */
const WEER_ERVOOR: Readonly<Record<Seizoen, readonly WeerKeuze[]>> = {
  zomer: ['zon', 'zon', 'vanzelf', 'bewolkt', 'zon', 'regen', 'zon', 'vanzelf', 'zon', 'zon', 'bewolkt'],
  winter: ['zon', 'bewolkt', 'zon', 'vanzelf', 'regen', 'zon', 'bewolkt', 'zon', 'sneeuw', 'zon', 'regen'],
};

/** Hoeveel zomer het op een dag van het jaar is: 0 midden januari, 1 midden juli. */
const zomerheid = (dagVanJaar: number) => (1 - Math.cos(((dagVanJaar - 15) / 365) * 2 * Math.PI)) / 2;

/** Eén dag: hoeveel zomer het is, het weer, en `dag`: 0 is vandaag, -1 gisteren. */
interface Dag {
  readonly dag: number;
  readonly zomer: number;
  readonly weer: (m: number) => Weer;
}

/** De zon door de wolken op minuut `m`, van 0 tot 1: het weer wisselt in een half uur, en wolken schuiven voorbij. */
function doorWolken(d: Dag, m: number): number {
  let som = 0;
  let golf = 0;
  let wolk = 0;
  for (let v = -15; v <= 15; v += 5) {
    const w = d.weer(klem(m + v, 0, 1439));
    som += OP_PANELEN[w];
    golf += w === 'zon' ? 0.03 : 0.35;
    if (w === 'zon') wolk += 1;
  }
  const n = 7;
  const bijzonder = klem((ruis(d.dag * 7 + 4, m / 26) - 0.8) / 0.16, 0, 1);
  const voorbij = 1 - (wolk / n) * 0.45 * bijzonder * bijzonder * (3 - 2 * bijzonder);
  return (som / n) * (1 + (golf / n) * (2 * ruis(d.dag * 7 + 1, m / 11) - 1)) * voorbij;
}

function zonOp(d: Dag, m: number): { stand: number; hoogte: number; watt: number; licht: boolean; op: number; onder: number } {
  const op = meng(ZON.winter[0], ZON.zomer[0], d.zomer);
  const onder = meng(ZON.winter[1], ZON.zomer[1], d.zomer);
  const licht = m > op && m < onder;
  const stand = licht ? (m - op) / (onder - op) : 0;
  const hoogte = licht ? Math.sin(Math.PI * stand) * meng(0.45, 0.95, d.zomer) : 0;
  return { stand, hoogte, watt: licht ? Math.round(hoogte * 4400 * doorWolken(d, m)) : 0, licht, op, onder };
}

function buitenOp(d: Dag, m: number): number {
  // Het koelst vlak voor zonsopkomst, het warmst rond vier uur.
  const gang = Math.cos(((m - 960) / 1440) * 2 * Math.PI);
  let koeler = 0;
  for (let v = -40; v <= 40; v += 20) {
    const [z, w] = KOELER[d.weer(klem(m + v, 0, 1439))];
    koeler += meng(w, z, d.zomer) / 5;
  }
  // Vandaag vast, de dagen ervoor wisselen een paar graden; over middernacht loopt het door.
  const dagen = d.dag + m / 1440;
  const anders = d.dag >= 0 ? 0 : 3 * (ruis(91, dagen / 2) - 0.5) * klem(-dagen, 0, 1);
  return meng(1 + 3 * gang, 20 + 6 * gang, d.zomer) - koeler + anders;
}

/* ---- het huis ---- */

/** Wat er van stap tot stap doorloopt. */
interface Stand {
  readonly t: Record<Kamer, number>;
  accuKwh: number;
  autoKwh: number;
  co2w: number;
  co2s: number;
  wp: boolean;
  bad: boolean;
  koelt: boolean;
  zolderAan: boolean;
  laadt: boolean;
  drogerTot: number;
}
const kopie = (s: Stand): Stand => ({ ...s, t: { ...s.t } });

/** Per kamer: afkoelen per uur per graad met buiten, zon per uur per kW, en hoeveel de warmtepomp er per uur doet. */
const HUIS: Readonly<Record<Kamer, readonly [number, number, number]>> = {
  woonkamer: [0.009, 0.075, 0.75],
  keuken: [0.01, 0.03, 0.75],
  badkamer: [0.013, 0.02, 0],
  slaapkamer: [0.009, 0.03, 0.6],
  kinderkamer: [0.01, 0.035, 0.6],
  zolder: [0.018, 0.17, 0],
};

const DROGER_MIN = 168;
const AIRCO_W = 900;
const AIRCO_ZOLDER_W = 750;

/** Een thermostaat met speling: aan onder het doel, uit erboven (of andersom bij koelen). */
const schakel = (was: boolean, over: number, speling: number) => (over > speling ? true : over < -speling ? false : was);

type Gezet = (id: string, m: number) => Ingreep | undefined;
const NIETS: Gezet = () => undefined;

/** Wat een knop van de regeling zegt als de bezoeker hem verzette, anders null. */
function knop(gezet: Gezet, id: string, m: number, standaard: number): number | null {
  const n = Number(gezet(id, m)?.state);
  return gezet(id, m) && Number.isFinite(n) && n !== standaard ? n : null;
}

/** Een `climate.` dat de bezoeker zelf zette. */
function zelf(gezet: Gezet, id: string, m: number, doel: number): { stand: 'off' | 'heat' | 'cool'; doel: number } | null {
  const i = gezet(id, m);
  if (!i || !['off', 'heat', 'cool'].includes(i.state)) return null;
  return { stand: i.state as 'off' | 'heat' | 'cool', doel: Number(i.attributes['temperature'] ?? doel) || doel };
}

/** Eén stap van vijf minuten vanaf minuut `m`; past `s` aan. */
function stap(s: Stand, d: Dag, m: number, gezet: Gezet): Moment {
  const zon = zonOp(d, m);
  const buiten = buitenOp(d, m);
  const weer = d.weer(m);
  const winter = d.zomer < 0.35;
  const zomer = d.zomer > 0.65;
  const zonKw = zon.watt / 1000;
  const avond = !zon.licht || m > zon.onder - 120;
  const nacht = m >= 1320 || m < 360;
  const T = s.t;

  // De warmtepomp volgt de regeling van het huis: overdag 20,5, in de nacht 17, vanaf zes uur weer warm.
  const wpDoel = knop(gezet, 'input_number.temp_nest_dag', m, 20.5) ?? (nacht ? 17 : m < 420 ? 19.5 : 20.5);
  const wpZelf = zelf(gezet, 'climate.beneden', m, wpDoel);
  const wpAan = wpZelf ? wpZelf.stand === 'heat' : buiten < 14 || knop(gezet, 'input_number.temp_nest_dag', m, 20.5) != null;
  s.wp = wpAan && schakel(s.wp, (wpZelf?.doel ?? wpDoel) - T.woonkamer, 0.2);
  const badDoel = knop(gezet, 'input_number.badkamer_heat_off_temp_dag', m, 21) ?? (nacht ? 17 : 21);
  const badZelf = zelf(gezet, 'climate.thermostaat_badkamer', m, badDoel);
  s.bad = badZelf?.stand !== 'off' && schakel(s.bad, (badZelf?.doel ?? badDoel) + 0.2 - T.badkamer, 0.2);

  // De airco's: vanzelf koelen op zon, met de hand wat de bezoeker kiest.
  const veelZon = zonKw > 1.5 && m > 660 && m < 1020;
  const airco = (id: string, kamer: 'woonkamer' | 'zolder', knopId: string, vanzelf: () => KlimaatStand): KlimaatStand => {
    const T0 = T[kamer];
    const doelKnop = knop(gezet, knopId, m, 23);
    const z = zelf(gezet, id, m, 23) ?? (doelKnop != null ? { stand: 'cool' as const, doel: doelKnop } : null);
    if (!z) return vanzelf();
    const over = z.stand === 'heat' ? z.doel - T0 : z.stand === 'cool' ? T0 - z.doel : -9;
    return { ...z, bezig: over > -0.2 };
  };
  const ac = airco('climate.air_conditioning_woonkamer', 'woonkamer', 'input_number.temp_airco_woonkamer_koelen', () => {
    s.koelt = zomer && veelZon && T.woonkamer > (s.koelt ? 22.6 : 23.1);
    return { stand: s.koelt ? 'cool' : 'off', doel: 23, bezig: s.koelt };
  });
  const acZ = airco('climate.air_conditioning_zolder', 'zolder', 'input_number.temp_airco_zolder_koelen', () => {
    // In de zomer koelen als er veel zon over is, in de winter verwarmen op zon.
    s.zolderAan = zomer ? zonKw > 2.6 && m > 690 && m < 960 && T.zolder > (s.zolderAan ? 23 : 25) : winter && zonKw > 1.3 && T.zolder < (s.zolderAan ? 18.3 : 17.4);
    return { stand: s.zolderAan ? (zomer ? 'cool' : 'heat') : 'off', doel: zomer ? 23 : 18, bezig: s.zolderAan };
  });
  /** Dicht bij het doel draait een airco rustiger. */
  const kracht = (a: KlimaatStand, T0: number) => (a.bezig ? klem(0.45 + Math.abs(a.doel - T0) * 0.55, 0.45, 1) : 0);
  const [acK, acZK] = [kracht(ac, T.woonkamer), kracht(acZ, T.zolder)];
  const richting = (a: KlimaatStand) => (a.stand === 'cool' ? -1 : a.stand === 'heat' ? 1 : 0);

  // De droger start op zon, om de dag, of als de bezoeker hem aanzet.
  const gestart = gezet('sensor.droger_status', m);
  const drogerDag = d.dag === 0 || ((d.dag % 2) + 2) % 2 === 0;
  if (gestart?.vanaf != null) s.drogerTot = gestart.vanaf + DROGER_MIN;
  else if (drogerDag && s.drogerTot < 0 && m >= 690 && m < 900 && zonKw > 1.2) s.drogerTot = m + DROGER_MIN;
  const droger = s.drogerTot >= 0 && m < s.drogerTot && m >= s.drogerTot - DROGER_MIN;
  const drogerW = droger ? Math.round(620 + 160 * ruis(5, m / 14)) : 0;

  const ontvochtiger = d.dag === 0 ? gezet('switch.ontvochtiger', m)?.state === 'on' : zonKw > 1.6 && m >= 720 && m < 840;
  const ontvochtigerW = ontvochtiger ? 380 : 0;
  const kachelW = gezet('switch.stekker_kachel_tuinhuis', m)?.state === 'on' ? 1850 : 0;

  // Wat het huis verder gebruikt: altijd aan rond 110 W, overdag meer, koffie, koken en 's avonds het licht.
  const per = (d.dag * STAPPEN + m / STAP_MIN) / 3;
  const altijd = 100 + 22 * ruis(11, per);
  const wakker = m >= 420 && m < 1380;
  const kookt = m >= 1070 && m < 1100;
  const overdag = wakker ? 110 + 90 * ruis(12, per / 2) : 0;
  const licht = avond && m >= 720 && m < 1380 ? 330 : 0;
  const warmtepompW = s.wp ? Math.round(900 + klem(7 - buiten, 0, 15) * 45) : 0;
  const aircoW = Math.round(acK * AIRCO_W);
  const aircoZolderW = Math.round(acZK * AIRCO_ZOLDER_W);
  const huisW = Math.round(altijd + overdag + licht + (m >= 445 && m < 460 ? 900 : 0) + (kookt ? 1700 : 0) + warmtepompW + aircoW + aircoZolderW + drogerW + ontvochtigerW + kachelW);

  // De auto: in de zomer op zon, in de winter in de goedkope nacht. 's Avonds is hij weg, en komt hij leger terug.
  const autoWeg = m >= 1110 && m < 1260;
  if (autoWeg) s.autoKwh -= ((zomer ? 9 : 8) * STAP_MIN) / 150;
  const grens = (AUTO_GRENS / 100) * AUTO_KWH;
  const over = zon.watt - huisW;
  const mag = m >= 660 && m < 990 ? zon.watt > (s.laadt ? 1200 : 1500) : m >= 60 && m < 330 && (s.laadt || (m === 60 && s.autoKwh < AUTO_KWH * 0.6));
  s.laadt = !autoWeg && mag && s.autoKwh < grens - 0.05;
  const gekozenA = Math.round(Number(gezet('number.laadpaal_laadstroom', m)?.state ?? NaN));
  const vanzelfA = m < 330 ? 16 : Math.round(klem(over / 230, 6, 13));
  const autoA = Number.isFinite(gekozenA) ? klem(gekozenA, 6, 16) : s.laadt ? vanzelfA : 6;
  const laadt = s.laadt && gezet('switch.laadpaal_laden', m)?.state !== 'off';
  const autoW = laadt ? autoA * 230 : 0;
  s.autoKwh = klem(s.autoKwh + (autoW / 1000) * DT * 0.92, 5, AUTO_KWH);

  // De thuisaccu: laden met wat er over is, en het huis voeden als er te weinig zon is.
  const rest = zon.watt - huisW - autoW;
  const tekort = huisW - zon.watt;
  const batterijW = rest > 150 && s.accuKwh < ACCU_KWH * 0.96 ? Math.min(2200, rest - 50) : tekort > 60 && s.accuKwh > ACCU_KWH * 0.12 ? -Math.min(1200, tekort - 20) : 0;
  s.accuKwh = klem(s.accuKwh + (batterijW / 1000) * DT * (batterijW > 0 ? 0.94 : 1), 0, ACCU_KWH);

  const screensDicht = weer !== 'regen' && (avond || (!winter && weer === 'zon' && m > 780 && m < 1020));
  const lampen = avond || (winter && m < 600) || (zon.licht && (weer === 'regen' || weer === 'sneeuw') && m > 420 && m < 1380);

  // CO2: mensen erin, lucht van buiten erdoor. Het raam van de slaapkamer staat van half acht tot half negen open.
  const thuisbeneden = m >= 420 && m < 1380 ? (m >= 1080 ? 1 : winter ? 0.42 : 0.3) : 0;
  const slapen = m >= 1380 || m < 420 ? 1 : 0;
  const lucht = winter ? 1 : 2.2;
  s.co2w += DT * (thuisbeneden * 460 - 0.5 * lucht * (s.co2w - 420));
  s.co2s += DT * (slapen * 265 - (m >= 450 && m < 510 ? 5 : 0.36 * lucht) * (s.co2s - 420));

  const uit: Moment = {
    zonStand: zon.stand,
    zonHoogte: zon.hoogte,
    zonW: zon.watt,
    buitenC: rond(buiten),
    weer,
    licht: zon.licht,
    avond,
    droger,
    drogerKlaar: s.drogerTot >= 0 && m >= s.drogerTot,
    koelt: ac.stand === 'cool' && ac.bezig,
    verwarmt: s.wp,
    autoLaadt: laadt,
    autoPct: Math.round((s.autoKwh / AUTO_KWH) * 100),
    autoA,
    autoW,
    autoWeg,
    batterijPct: Math.round((s.accuKwh / ACCU_KWH) * 100),
    batterijW: Math.round(batterijW),
    // Bij regen of sneeuw is het binnen grauw: de lampen gaan eerder aan.
    lampen,
    // Een regensensor: bij een bui gaan de screens omhoog.
    screensDicht,
    huisW,
    warmtepompW,
    aircoW,
    aircoZolderW,
    drogerW,
    ontvochtigerW,
    temp: Object.fromEntries(KAMERS.map((k) => [k, rond(T[k], 2)])) as Record<Kamer, number>,
    co2: { woonkamer: Math.round(s.co2w), slaapkamer: Math.round(s.co2s) },
    klimaat: {
      warmtepomp: { stand: wpAan ? 'heat' : 'off', doel: wpZelf?.doel ?? wpDoel, bezig: s.wp },
      badkamer: { stand: badZelf?.stand === 'off' ? 'off' : 'heat', doel: badZelf?.doel ?? badDoel, bezig: s.bad },
      airco: ac,
      aircoZolder: acZ,
    },
  };

  // De kamers: afkoelen naar buiten, de zon, wat er aan staat, en een beetje van de kamers ernaast.
  const vorig = { ...T };
  const gemiddeld = (vorig.woonkamer + vorig.keuken + vorig.badkamer + vorig.slaapkamer + vorig.kinderkamer) / 5;
  const dicht = screensDicht && !avond ? 0.5 : 1;
  for (const k of KAMERS) {
    const [koelt, zonnig, pomp] = HUIS[k];
    let dT = -koelt * (vorig[k] - buiten) + zonnig * zonKw * (k === 'zolder' ? 1 : dicht) + (k === 'zolder' ? 0.045 : 0.012) * (gemiddeld - vorig[k]);
    // Boven staan de knoppen lager: die kamers gaan dicht zodra ze op temperatuur zijn.
    if (s.wp && (k !== 'slaapkamer' || vorig[k] < 18.4) && (k !== 'kinderkamer' || vorig[k] < 19.2)) dT += pomp;
    if (k === 'woonkamer') dT += 1.5 * acK * richting(ac) + (wakker ? 0.03 : 0);
    if (k === 'keuken' && kookt) dT += 1.2;
    if (k === 'badkamer') dT += (s.bad ? 1.5 : 0) + (m >= 435 && m < 455 ? 2 : 0);
    if (k === 'slaapkamer') dT += (slapen ? 0.05 : 0) - (m >= 450 && m < 510 ? 0.05 * (vorig[k] - buiten) : 0);
    if (k === 'kinderkamer') dT += slapen ? 0.04 : 0;
    // Op een zomeravond gaan de ramen open zodra het buiten koeler is.
    if (zomer && k !== 'woonkamer' && k !== 'zolder' && m >= 1200 && m < 1380 && vorig[k] > buiten + 0.5 && vorig[k] > 21.5) dT -= 0.12 * (vorig[k] - buiten);
    if (k === 'zolder') dT += 2.2 * acZK * richting(acZ);
    T[k] = vorig[k] + dT * DT;
  }
  return uit;
}

const rond = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

function meters(m: Moment): number[] {
  return [m.zonW, m.huisW, m.autoW, m.batterijW, m.warmtepompW, m.aircoW, m.aircoZolderW, m.drogerW, m.ontvochtigerW, m.buitenC, m.co2.woonkamer, m.co2.slaapkamer, ...KAMERS.map((k) => m.temp[k])];
}

/* ---- het verleden ---- */

interface Verleden {
  /** Alle stappen van `DAGEN_TERUG` dagen, elk `N` meters. */
  readonly rij: Float32Array;
  /** De stand om middernacht vandaag. */
  readonly eind: Stand;
  /** De stand om middernacht van de laatste dagen, van gisteren af terug. */
  readonly dagen: readonly Stand[];
  readonly vandaag: number;
}
const verledens = new Map<string, Verleden>();

/** De dag `dag` dagen vanaf vandaag (0 of negatief), met `vandaag` als dag van het jaar. */
function dagVan(dag: number, seizoen: Seizoen, vandaag: number, weer: WeerKeuze): Dag {
  const nu = seizoen === 'zomer' ? 1 : 0;
  const datum = klem((-dag - VAN_NU) / NAAR_DATUM, 0, 1);
  const zomer = meng(nu, zomerheid((((vandaag + dag) % 365) + 365) % 365), datum);
  if (dag >= 0) return { dag, zomer, weer: (m) => weerOp({ minuut: m, seizoen, weer }) };
  const soort: Seizoen = zomer >= 0.5 ? 'zomer' : 'winter';
  const lijst = WEER_ERVOOR[soort];
  const keuze = lijst[(-dag - 1) % lijst.length]!;
  // Sneeuw alleen als het echt winter is.
  const echt = (w: Weer): Weer => (w === 'sneeuw' && zomer > 0.12 ? 'regen' : w);
  return { dag, zomer, weer: (m) => echt(weerOp({ minuut: m, seizoen: soort, weer: keuze })) };
}

/** Het verleden van een seizoen, één keer uitgerekend. */
function verledenVan(seizoen: Seizoen, vandaag: number): Verleden {
  const sleutel = `${seizoen}:${vandaag}`;
  let v = verledens.get(sleutel);
  if (v) return v;
  const zomer = seizoen === 'zomer';
  const s: Stand = {
    t: zomer ? { woonkamer: 22.4, keuken: 22.4, badkamer: 22.6, slaapkamer: 21.6, kinderkamer: 21.8, zolder: 22.5 } : { woonkamer: 19.8, keuken: 19.6, badkamer: 20, slaapkamer: 18, kinderkamer: 18.4, zolder: 15.5 },
    accuKwh: 3, autoKwh: 42, co2w: 700, co2s: 800, wp: false, bad: false, koelt: false, zolderAan: false, laadt: false, drogerTot: -1,
  };
  const rij = new Float32Array(DAGEN_TERUG * STAPPEN * N);
  const dagen: Stand[] = [];
  for (let dag = -DAGEN_TERUG, i = 0; dag < 0; dag++) {
    const d = dagVan(dag, seizoen, vandaag, 'vanzelf');
    s.drogerTot = -1;
    if (dag >= -VAN_NU) dagen.unshift(kopie(s));
    for (let k = 0; k < STAPPEN; k++, i += N) rij.set(meters(stap(s, d, k * STAP_MIN, NIETS)), i);
  }
  s.drogerTot = -1;
  v = { rij, eind: s, dagen, vandaag };
  verledens.set(sleutel, v);
  return v;
}

const DAG_MS = 86_400_000;

/** Het huis van vandaag, met het verleden ervoor. `begin` is middernacht van vandaag. */
export class Verloop {
  readonly #verleden: Verleden;
  readonly #vandaag: Moment[] = [];
  readonly begin: number;
  readonly #seizoen: Seizoen;

  constructor(o: { seizoen: Seizoen; weer?: WeerKeuze; begin: number; ingrepen?: Ingrepen }) {
    this.begin = o.begin;
    this.#seizoen = o.seizoen;
    // Twaalf uur erbij: de dag van het jaar in de tijd van het huis, in de zomer en in de winter.
    const plek = new Date(o.begin + DAG_MS / 2);
    const vandaag = Math.floor((plek.getTime() - Date.UTC(plek.getUTCFullYear(), 0, 1)) / DAG_MS);
    this.#verleden = verledenVan(o.seizoen, vandaag);
    const s = kopie(this.#verleden.eind);
    const d = dagVan(0, o.seizoen, vandaag, o.weer ?? 'vanzelf');
    const ingrepen = o.ingrepen;
    const gezet: Gezet = ingrepen?.size ? (id, m) => ingreepOp(ingrepen, id, m) : NIETS;
    for (let k = 0; k < STAPPEN; k++) this.#vandaag.push(stap(s, d, k * STAP_MIN, gezet));
  }

  /** De dag van `d` dagen terug, stap voor stap; hooguit drie weken. */
  terug(d: number): Pick<Verloop, 'op' | 'begin' | 'gemiddeld'> {
    const s = kopie(this.#verleden.dagen[d - 1]!);
    const dag = dagVan(-d, this.#seizoen, this.#verleden.vandaag, 'vanzelf');
    const rij = Array.from({ length: STAPPEN }, (_, k) => stap(s, dag, k * STAP_MIN, NIETS));
    return { begin: this.begin - d * DAG_MS, op: (m) => rij[klem(Math.floor(m / STAP_MIN), 0, STAPPEN - 1)]!, gemiddeld: (van, tot, som) => this.gemiddeld(van, tot, som) };
  }

  /** Het huis op minuut `m` van vandaag. */
  op(m: number): Moment {
    return this.#vandaag[klem(Math.floor(m / STAP_MIN), 0, STAPPEN - 1)]!;
  }

  /** Een meter op tijdstip `ms`, ook in het verleden; verder terug dan dat begint het jaar opnieuw. */
  meter(naam: Meter, ms: number): number {
    const i = Math.floor((ms - this.begin) / (STAP_MIN * 60_000));
    if (i >= 0) return meters(this.#vandaag[Math.min(i, STAPPEN - 1)]!)[PLEK[naam]]!;
    let j = DAGEN_TERUG * STAPPEN + i;
    while (j < 0) j += 365 * STAPPEN;
    return this.#verleden.rij[j * N + PLEK[naam]]!;
  }

  /** Het gemiddelde van een som over de meters, van `van` tot `tot`. */
  gemiddeld(van: number, tot: number, som: (m: (naam: Meter) => number) => number): number {
    let totaal = 0;
    let n = 0;
    for (let t = van; t < tot; t += STAP_MIN * 60_000, n++) totaal += som((naam) => this.meter(naam, t));
    return n ? totaal / n : 0;
  }
}

const gewoon = new Map<string, Verloop>();
/** Het voorbeeldhuis op een moment van een dag waarop de bezoeker niets zette. */
export function moment(klok: Klok): Moment {
  const sleutel = `${klok.seizoen}:${klok.weer ?? 'vanzelf'}`;
  let v = gewoon.get(sleutel);
  if (!v) gewoon.set(sleutel, (v = new Verloop({ seizoen: klok.seizoen, ...(klok.weer ? { weer: klok.weer } : {}), begin: klok.seizoen === 'zomer' ? Date.UTC(2026, 6, 14, 22) : Date.UTC(2026, 0, 12, 23) })));
  return v.op(klok.minuut);
}
