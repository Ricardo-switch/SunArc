/*
 * De dag van het voorbeeldhuis (besluit 237): wat het huis op elk moment van
 * een zomer- of winterdag doet. Hier de klok, het seizoen en het weer; het huis
 * zelf staat in verloop.ts. Het nagemaakte Home Assistant (nep-ha.ts) maakt er
 * de standen van de apparaten van, en de regeling van SunArc rekent daar gewoon op.
 */

export type Seizoen = 'zomer' | 'winter';

/** Het weer in het voorbeeld (besluit 243). */
export type Weer = 'zon' | 'bewolkt' | 'regen' | 'sneeuw';
/** Wat de bezoeker kiest: een vast weer, of vanzelf het verloop van de dag. */
export type WeerKeuze = Weer | 'vanzelf';
export const WEER_KEUZES: readonly WeerKeuze[] = ['vanzelf', 'zon', 'bewolkt', 'regen', 'sneeuw'];

/** Waar de klok van het voorbeeld staat: een minuut van de dag, in de zomer of de winter, met het weer. */
export interface Klok {
  readonly minuut: number;
  readonly seizoen: Seizoen;
  /** Zonder: vanzelf. */
  readonly weer?: WeerKeuze;
}

/**
 * Het weer op een moment. Vanzelf: in de zomer zon, met 's middags een bui
 * (bewolkt vanaf twee uur, regen van drie tot half vijf); in de winter sneeuw
 * tot elf uur, dan bewolkt, opklaring tot vier uur, en weer bewolkt. Dezelfde
 * tijden staan in frontend/src/voorbeeld.js, voor de balk.
 */
export function weerOp({ minuut: m, seizoen, weer }: Klok): Weer {
  if (weer != null && weer !== 'vanzelf') return weer;
  if (seizoen === 'zomer') return m >= 900 && m < 990 ? 'regen' : m >= 840 && m < 1050 ? 'bewolkt' : 'zon';
  return m < 660 ? 'sneeuw' : m < 750 ? 'bewolkt' : m < 960 ? 'zon' : 'bewolkt';
}

/** Zonsopkomst en -ondergang in minuten, op 15 juli en 13 januari. */
export const ZON: Readonly<Record<Seizoen, readonly [number, number]>> = { zomer: [334, 1312], winter: [522, 1012] };

/** Het moment waarop de klok in Amsterdam verzet wordt: de laatste zondag van de maand, om 01:00 UTC. */
function laatsteZondag(jaar: number, maand: number): number {
  const laatste = new Date(Date.UTC(jaar, maand + 1, 0));
  return Date.UTC(jaar, maand, laatste.getUTCDate() - laatste.getUTCDay(), 1);
}

/** Hoeveel uur Amsterdam voor UTC loopt op `ms`: 2 in de zomertijd, anders 1. Zonder Intl, want dat is traag. */
export function uurVoorUtc(ms: number): number {
  const jaar = new Date(ms).getUTCFullYear();
  return ms >= laatsteZondag(jaar, 2) && ms < laatsteZondag(jaar, 9) ? 2 : 1;
}

/** Het seizoen van een echte dag in Amsterdam (blok 8): april tot en met september zomer, oktober tot en met maart winter. */
export function seizoenVan(ms: number): Seizoen {
  const maand = new Date(ms + uurVoorUtc(ms) * 3_600_000).getUTCMonth();
  return maand >= 3 && maand <= 8 ? 'zomer' : 'winter';
}

/** Waar het voorbeeld begint (blok 8): vandaag, in het seizoen van nu, om 13:00, nooit in het donker. */
export function beginKlok(nuMs: number): Klok {
  return { minuut: 13 * 60, seizoen: seizoenVan(nuMs) };
}

/**
 * Middernacht in Amsterdam van de dag van het voorbeeld. Past het seizoen bij de echte dag, dan is dat
 * vandaag (blok 8): de datum, en dus ook een feestdag, klopt. Kies je het andere seizoen, dan 15 juli of
 * 13 januari in het jaar van `nuMs`.
 */
export function dagBegin(seizoen: Seizoen, nuMs: number): number {
  if (seizoen === seizoenVan(nuMs)) {
    const lokaal = new Date(nuMs + uurVoorUtc(nuMs) * 3_600_000);
    const middernachtUtc = Date.UTC(lokaal.getUTCFullYear(), lokaal.getUTCMonth(), lokaal.getUTCDate());
    // Twee uur vóór middernacht UTC is in Amsterdam rond middernacht, en altijd vóór het verzetten van de klok.
    return middernachtUtc - uurVoorUtc(middernachtUtc - 2 * 3_600_000) * 3_600_000;
  }
  const jaar = new Date(nuMs).getUTCFullYear();
  // Zomertijd in juli (UTC+2), wintertijd in januari (UTC+1).
  return seizoen === 'zomer' ? Date.UTC(jaar, 6, 15) - 2 * 3_600_000 : Date.UTC(jaar, 0, 13) - 3_600_000;
}
