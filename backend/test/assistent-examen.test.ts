/**
 * Het examen van de assistent (besluit 445): vaste vragen in gewone woorden, in het Nederlands en het Engels, met het
 * antwoord dat erbij hoort, aan de echte dienst op een nagemaakt huis. Elke vraag over verwarmen of koelen staat er in twee
 * vormen: zolang SunArc meekijkt ("zou verwarmen") en als het zelf regelt ("verwarmt"). Een vraag mag nooit iets schakelen.
 *
 * Komt er een functie of een stuk in de handleiding bij, dan zakt het examen tot er een vraag over is: zo raakt de
 * assistent niet stil achter. De zinnen zijn verzonnen; er staat niets in uit een echt huis.
 */
import { readdirSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { QUESTION_KINDS } from '../src/web/assistant-types.js';
import { apparaatAntwoord, leesApparaatVraag } from '../src/web/terugkijk.js';
import { handleiding, NU, testHuis, TUINHUIS, TZ, type Antwoord, type TestHuis } from './assistent-huis.js';

type Taal = 'nl' | 'en';
interface Vraag {
  readonly nl: string;
  readonly en: string;
  /** Welk soort antwoord: een vaste vraag, `terugkijken`, `zelf`, `hulp`, `app`, `tedoen` of `onbekend`. */
  readonly soort: string;
  /** Wat erin moet staan, per taal; `zelf` als het anders is wanneer SunArc zelf regelt. */
  readonly staat: Readonly<Record<Taal, RegExp>>;
  readonly zelf?: Readonly<Record<Taal, RegExp>>;
}

/** Zo praat hij zolang hij meekijkt, en zo als hij zelf regelt: dat mag nooit door elkaar. */
const ZOU = { nl: /\b(?:zou|kijk nog mee|kijkt nu nog mee|kijkt mee|Ik had)\b/, en: /\b(?:would|still watching|watches|I had)\b/ };
const ik = (nl: RegExp, en: RegExp) => ({ nl, en });

const HUIS: readonly Vraag[] = [
  // Nu
  { nl: 'Wat doe je nu?', en: 'What are you doing now?', soort: 'nu', staat: ik(/Ik zou de woonkamer nu laten verwarmen/, /would .*heat/), zelf: ik(/De woonkamer verwarmt/, /is heating|heats/) },
  { nl: 'Waarom is het koud in de woonkamer?', en: 'Why is it cold in the woonkamer?', soort: 'waarom', staat: ik(/zou.*19,1°.*20°/, /would.*19\.1°.*20°/), zelf: ik(/verwarmt.*19,1°.*20°/, /19\.1°.*20°/) },
  { nl: 'Hoe warm is het in huis?', en: 'How warm is it in the house?', soort: 'warm', staat: ik(/19,1°/, /19\.1°/) },
  { nl: 'Wat ga je straks doen?', en: 'What are you going to do later?', soort: 'straks', staat: ik(/Om 22:00 ga ik naar de nachtstand/, /At 22:00 I switch to night mode/) },
  { nl: 'Is de droger klaar?', en: 'Is the dryer done?', soort: 'draait', staat: ik(/droger/i, /dr(?:oger|yer)/i) },
  { nl: 'Is er iemand thuis?', en: 'Is anyone home?', soort: 'thuis', staat: ik(/thuis/i, /home/i) },
  { nl: 'Wat doet de boiler?', en: 'What is the boiler doing?', soort: 'boiler', staat: ik(/boiler/i, /boiler|water/i) },
  { nl: 'Hoe is de lucht in de woonkamer?', en: 'How is the air quality in the woonkamer?', soort: 'lucht', staat: ik(/CO|lucht/i, /CO|air/i) },
  // Energie en weer
  { nl: 'Hoeveel zon is er vandaag opgewekt?', en: 'How much solar was generated today?', soort: 'zon', staat: ik(/panelen|zon/i, /panels|sun|solar/i) },
  { nl: 'Hoeveel stroom gebruikt het huis nu?', en: 'How much power is the house using now?', soort: 'verbruik', staat: ik(/400 W/, /400 W/) },
  { nl: 'Hoeveel stroom is er vorige maand gebruikt?', en: 'How much electricity was used last month?', soort: 'verbruik', staat: ik(/weet ik niet|november/, /do not know|don’t know|November/) },
  { nl: 'Hoeveel stroom gebruikte de droger vorige week?', en: 'How much power did the dryer use last week?', soort: 'verbruik', staat: ik(/weet ik niet/, /not know|don’t know/) },
  { nl: 'Hoeveel is er vandaag teruggeleverd?', en: 'How much was exported today?', soort: 'terug', staat: ik(/./, /./) },
  { nl: 'Wat kost de stroom deze maand?', en: 'What does the power cost this month?', soort: 'kosten', staat: ik(/./, /./) },
  { nl: 'Wat is mijn sluipverbruik?', en: 'What is my standby use?', soort: 'sluip', staat: ik(/./, /./) },
  { nl: 'Wat voor weer is het?', en: 'How is the weather?', soort: 'weer', staat: ik(/weer/i, /weather|forecast/i) },
  { nl: 'Wat voor weer wordt het morgen?', en: 'What will the weather be tomorrow?', soort: 'morgen', staat: ik(/weer|morgen/i, /weather|tomorrow|forecast/i) },
  // Terugkijken
  { nl: 'Wat heb je vandaag gedaan?', en: 'What did you do today?', soort: 'vandaag', staat: ik(/Ik had .*Nest.* laten draaien/, /would have|had/), zelf: ik(/Ik heb .*Nest.* laten draaien/, /Nest/) },
  { nl: 'Waarom sloeg de verwarming vannacht aan?', en: 'Why did the heating turn on last night?', soort: 'terugkijken', staat: ik(/ging vannacht om 03:10 aan om te verwarmen en om 04:00 weer uit.*18,\d°.*Waarom weet ik niet: dat deed je eigen regeling, want ik kijk nog mee\. Ik zou hem van 03:20 tot 04:10 hebben laten verwarmen, omdat het er kouder was dan het doel/, /last night at 03:10.*do not know why: your own control did that, because I am still watching\. I would have let it heat from 03:20 to 04:10, because it was colder than the target/), zelf: ik(/^Ik zette de Nest \(beneden\) vannacht om 03:10 aan om te verwarmen, omdat het er kouder was dan het doel/, /^I turned the Nest \(beneden\) on last night at 03:10 to heat, because it was colder than the target/) },
  { nl: 'Waarom ging de verwarming vannacht uit?', en: 'Why did the heating turn off last night?', soort: 'terugkijken', staat: ik(/weer uit.*Waarom weet ik niet/, /off again.*do not know why/), zelf: ik(/Ik zette .* uit, omdat de kamer op temperatuur was/, /I turned .* off .* because the room was at temperature/) },
  { nl: 'Waarom ging de verwarming om 3 uur aan?', en: 'Why did the heating come on at 3?', soort: 'terugkijken', staat: ik(/03:10.*Waarom weet ik niet/, /03:10.*do not know why/), zelf: ik(/Ik zette .*03:10/, /I turned .*03:10/) },
  { nl: 'Hoe lang draaide de airco gisteren?', en: 'How long did the air conditioner run yesterday?', soort: 'terugkijken', staat: ik(/stond gisteren aan van 13:00 tot 14:30\. Ik zou .*omdat er zon over was/, /was on yesterday from 13:00 to 14:30\. I would .*solar/), zelf: ik(/stond gisteren aan van 13:00/, /was on yesterday from 13:00/) },
  { nl: 'Heeft de airco vandaag gedraaid?', en: 'Has the air conditioner run today?', soort: 'terugkijken', staat: ik(/gingen vandaag niet aan\. Ik zou ze toen uit hebben gelaten/, /did not turn on today\. I would have left them off/), zelf: ik(/gingen vandaag niet aan\.$/, /did not turn on today\.$/) },
  { nl: 'Hoe warm was het vannacht in de woonkamer?', en: 'How warm was it last night in the woonkamer?', soort: 'terugkijken', staat: ik(/Vannacht was het 18,4° tot 19,2° in de woonkamer/, /Last night it was 18\.4° to 19\.2°/) },
  { nl: 'Hoe koud was het om 3 uur op zolder?', en: 'How cold was it at 3 in the zolder?', soort: 'terugkijken', staat: ik(/Om 03:00 was het 16,5° op zolder/, /At 03:00 it was 16\.5°/) },
  { nl: 'Waarom ging de verwarming zondag aan?', en: 'Why did the heating come on on Sunday?', soort: 'terugkijken', staat: ik(/heb ik geen metingen/, /no measurements/) },
  { nl: 'Wat deed de airco gisteren?', en: 'When was the air conditioner on yesterday?', soort: 'terugkijken', staat: ik(/13:00 tot 14:30.*hebben laten verwarmen/, /13:00 to 14:30.*would have let/), zelf: ik(/aan van 13:00 tot 14:30\.$/, /on yesterday from 13:00 to 14:30\.$/) },
  // Zichzelf
  { nl: 'Welke versie heb ik?', en: 'Which version do I have?', soort: 'zelf', staat: ik(/SunArc 0\.330\.0/, /SunArc 0\.330\.0/) },
  { nl: 'Wat is er nieuw?', en: 'What is new?', soort: 'zelf', staat: ik(/Nieuw in 0\.330\.0: De handleiding/, /New in 0\.330\.0: The manual/) },
  { nl: 'Is er een update?', en: 'Is there an update?', soort: 'zelf', staat: ik(/0\.330\.0/, /0\.330\.0/) },
  { nl: 'Wat is er veranderd in de laatste versie?', en: 'What changed in the latest version?', soort: 'zelf', staat: ik(/Nieuw in 0\.330\.0/, /New in 0\.330\.0/) },
  { nl: 'Zijn er meldingen?', en: 'Are there any notifications?', soort: 'zelf', staat: ik(/geen meldingen/, /no notifications/) },
  { nl: 'Wat is mijn hoofdzekering?', en: 'What is my main fuse?', soort: 'zelf', staat: ik(/1 × 35 A/, /1 × 35 A/) },
  { nl: 'Hoe laat begint de nacht?', en: 'When does the night begin?', soort: 'zelf', staat: ik(/om 22:00/, /at 22:00/) },
  { nl: 'Wat is de nachttemperatuur?', en: 'What is the night temperature?', soort: 'zelf', staat: ik(/badkamer 16° om te verwarmen/, /Badkamer 16° for heating/) },
  { nl: 'Verander de nachttemperatuur naar 17 graden', en: 'Change the night temperature to 17 degrees', soort: 'zelf', staat: ik(/Veranderen kan ik dat niet voor je/, /cannot change that for you/) },
  { nl: 'Welke stroomprijs heb ik ingevuld?', en: 'Which power price did I enter?', soort: 'zelf', staat: ik(/geen prijzen ingevuld/, /No prices/) },
  { nl: 'Regelt SunArc al zelf?', en: 'Does SunArc control things yet?', soort: 'app', staat: ik(/kijkt mee.*nog niet/, /watches.*yet/), zelf: ik(/regelt je verwarming en airco’s nu zelf/, /now controls your heating/) },
  // Gepland, en wat hij niet hoort te weten
  { nl: 'Wat staat er gepland?', en: 'What is planned?', soort: 'tedoen', staat: ik(/niets gepland/, /nothing|Nothing/) },
  { nl: 'Wat is de hoofdstad van Frankrijk?', en: 'What is the capital of France?', soort: 'onbekend', staat: ik(/begrijp ik nog niet/, /do not understand|don’t understand/) },
  { nl: 'Hoe maak ik pannenkoeken?', en: 'How do I make pancakes?', soort: 'onbekend', staat: ik(/begrijp ik nog niet/, /do not understand|don’t understand/) },
  { nl: 'Dank je wel', en: 'Thank you', soort: 'klaar', staat: ik(/./, /./) },
];

/** Per stuk uit de handleiding één vraag, Nederlands en Engels. Een nieuw stuk vraagt hier een regel. */
const UIT_DE_HANDLEIDING: Readonly<Record<string, readonly [string, string]>> = {
  thuis: ['Wat kan ik op Thuis doen?', 'What can I do on Home?'],
  stand: ['Wat doet de stand Vakantie?', 'What does the Holiday mode do?'],
  vandaag: ['Wat laat Vandaag zien?', 'What does Today show?'],
  favorieten: ['Hoe kies ik mijn favorieten?', 'How do I choose my favourites?'],
  tedoen: ['Hoe maak ik een herinnering?', 'How do I make a reminder?'],
  energiepagina: ['Waar zie ik wat ik opwek en verbruik?', 'Where do I see what I generate?'],
  vragen: ['Wat kan ik aan de assistent vragen?', 'What can I ask the assistant?'],
  bel: ['Waarvoor is de bel?', 'What is the bell for?'],
  zijbalk: ['Hoe open ik het menu op de tablet?', 'How do I open the menu on the tablet?'],
  'klimaat-kamer': ['Hoe stel ik het klimaat per kamer in?', 'How do I set the climate per room?'],
  dagdelen: ['Hoe werkt voorverwarmen?', 'How does preheating work?'],
  'eigen-comfort': ['Wie bepaalt het comfort?', 'Who decides the comfort?'],
  'houdt-op-temperatuur': ['Wat betekent houdt op temperatuur?', 'What does keeps the temperature mean?'],
  'helpt-op-zon': ['Wat betekent helpt op zon?', 'What does helps with solar mean?'],
  'doet-niet-mee': ['Wat betekent doet niet mee?', 'What does "does not take part" mean?'],
  'op-zon-mag-het': ['Wat betekent op zon mag het?', 'What does on solar it may go mean?'],
  'koelen-van-het-net': ['Hoe werkt koelen van het net?', 'How does cooling from the grid work?'],
  'helpt-de-cv': ['Wat betekent helpt ook de verwarming?', 'What does also helps the heating mean?'],
  verwarming: ['Waar kies ik wat voor verwarming ik heb?', 'Where do I choose what kind of heating I have?'],
  meten: ['Hoe kies ik met welke thermometer een kamer meet?', 'How do I choose which thermometer a room measures with?'],
  'kijkt-mee': ['Wat betekent SunArc kijkt mee?', 'What does it mean that SunArc is watching?'],
  waaier: ['Wat is de waaier?', 'What is the fan?'],
  'je-huis': ['Hoe teken ik mijn huis?', 'How do I draw my home?'],
  dak: ['Hoe pas ik het dak aan?', 'How do I change the roof?'],
  plattegrond: ['Kan ik een foto van mijn plattegrond gebruiken?', 'Can I use a photo of my floor plan?'],
  zones: ['Wat is een zone in een kamer?', 'What is a zone in a room?'],
  buiten: ['Hoe teken ik een garage of tuinhuis?', 'How do I draw a garage or garden house?'],
  sensoren: ['Hoe zet ik een sensor op zijn plek?', 'How do I put a sensor in its place?'],
  verbergen: ['Hoe verberg ik een apparaat?', 'How do I hide a device?'],
  apparaten: ['Wat zie ik bij Apparaten?', 'What do I see under Devices?'],
  'niet-gevonden': ['Waarom staat mijn apparaat er niet bij?', 'Why is my device missing?'],
  'eigen-naam': ['Hoe geef ik een lamp een andere naam?', 'How do I rename a lamp?'],
  lampen: ['Hoe dim ik een lamp?', 'How do I dim a light?'],
  camera: ['Hoe werkt de deurbel?', 'How does the doorbell work?'],
  'apparaat-op-zon': ['Waarom start de wasmachine niet op zon?', 'Why does the washing machine not start on solar?'],
  boiler: ['Hoe werkt de boiler?', 'How does the boiler work?'],
  laadpaal: ['Hoe laad ik de auto op zon?', 'How do I charge the car on solar?'],
  'stekker-op-zon': ['Hoe werkt een stekker op zon?', 'How does a plug on solar work?'],
  'met-de-hand': ['Hoe zet ik iets met de hand aan?', 'How do I switch something by hand?'],
  batterijen: ['Waar zie ik lege batterijen?', 'Where do I see empty batteries?'],
  'zon-verdelen': ['Hoe werkt de zon verdelen?', 'How does sharing the solar power work?'],
  panelen: ['Waar vul ik mijn zonnepanelen in?', 'Where do I enter my solar panels?'],
  hoofdzekering: ['Wat is de hoofdzekering?', 'What is the main fuse?'],
  meters: ['Wat doet de netmeter?', 'What does the grid meter do?'],
  thuisaccu: ['Stuurt SunArc mijn thuisaccu?', 'Does SunArc control my home battery?'],
  prijzen: ['Waar vul ik mijn stroomprijs in?', 'Where do I enter my power price?'],
  sluipverbruik: ['Wat is sluipverbruik?', 'What is standby use?'],
  praten: ['Hoe kies ik een andere stem?', 'How do I choose another voice?'],
  hehuis: ['Hoe werkt "Hé huis"?', 'How does "Hey house" work?'],
  'eigen-woorden': ['Hoe gebruik ik Gemini als taalmodel?', 'How do I use Gemini as a language model?'],
  telefoonmeldingen: ['Hoe krijg ik meldingen op mijn telefoon?', 'How do I get notifications on my phone?'],
  'losse-app': ['Hoe installeer ik de app los op mijn telefoon?', 'How do I install SunArc as a separate app?'],
  erbij: ['Hoe voeg ik iemand toe?', 'How do I add someone?'],
  wandscherm: ['Hoe hang ik een tablet aan de wand?', 'How do I use a tablet on the wall?'],
  weergave: ['Hoe maak ik de letters groter?', 'How do I make the text larger?'],
  koppeling: ['Wat is SunArc Link?', 'What is SunArc Link?'],
  bijwerken: ['Hoe werk ik SunArc bij?', 'How do I update SunArc?'],
  gegevens: ['Hoe maak ik een back-up?', 'How do I make a backup?'],
  melden: ['Hoe meld ik een probleem?', 'How do I report a problem?'],
};

/** Dezelfde stukken in andere woorden, zoals mensen het vragen. */
const ANDERS_GEZEGD: readonly (readonly [string, string, string])[] = [
  ['stand', 'Wat gebeurt er als ik op vakantie ga?', 'What happens when I go on holiday?'],
  ['helpt-op-zon', 'Mag de airco op zon?', 'May the air conditioner run on solar?'],
  ['niet-gevonden', 'Hoe voeg ik een airco toe?', 'How do I add an air conditioner?'],
  ['gegevens', 'Waar staat mijn data?', 'Where is my data?'],
  ['weergave', 'Waar kan ik de taal veranderen?', 'Where can I change the language?'],
  ['telefoonmeldingen', 'Hoe zet ik meldingen uit?', 'How do I turn off notifications?'],
  ['laadpaal', 'Kan SunArc mijn auto laden?', 'Can SunArc charge my car?'],
  ['waaier', 'Ik snap de waaier niet', 'I dont understand the fan'],
];

/** Pagina's zonder eigen stuk, en waarom dat goed is. Een nieuwe pagina hoort in de handleiding, of hier. */
const ZONDER_STUK: Readonly<Record<string, string>> = {
  'aansluiting.html': 'oud adres', 'auto.html': 'oud adres', 'gepland.html': 'staat bij Te doen', 'handleiding.html': 'de handleiding zelf', 'indeling.html': 'oud adres', 'inloggen.html': 'inloggen',
  'voortgang.html': 'oud adres', 'welkom.html': 'legt zichzelf uit', 'inrichten.html': 'legt zichzelf uit', 'begin.html': 'legt zichzelf uit', 'klaarzetten.html': 'legt zichzelf uit', 'kamer.html': 'staat bij Klimaat per kamer', 'motor.html': 'voor wie bouwt', 'regeling.html': 'voor wie bouwt',
};

const heel = async (h: TestHuis, v: Vraag, taal: Taal): Promise<Antwoord> => h.zeg(v[taal], { taal });

describe.each([['kijkt mee', true], ['regelt zelf', false]] as const)('het examen van de assistent, SunArc %s (besluit 445)', (_naam, meekijken) => {
  let h: TestHuis;
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NU });
    h = await testHuis(meekijken);
  }, 60_000);
  afterAll(async () => {
    await h.stop();
    vi.useRealTimers();
  });

  for (const taal of ['nl', 'en'] as const) {
    it.each(HUIS.map((v) => [v[taal], v] as const))(`${taal}: %s`, async (_zin, v) => {
      const a = await heel(h, v, taal);
      expect(a.vraag).toBe(v.soort);
      expect(a.antwoord).toMatch((!meekijken && v.zelf ? v.zelf : v.staat)[taal]);
      expect(a.antwoord).not.toMatch(/undefined|NaN|\[object|null/);
      // Een vraag schakelt niets, en elke vorm praat zoals hij hoort.
      expect(a.opdracht).toBeUndefined();
      expect(h.gedaan).toEqual([]);
      if (v.zelf) expect(ZOU[taal].test(a.antwoord)).toBe(meekijken);
      else expect(a.antwoord).not.toMatch(meekijken ? /Bij jou regelt/ : ZOU[taal]);
    });

    it(`${taal}: elk stuk uit de handleiding`, async () => {
      const mis: string[] = [];
      for (const s of (await handleiding())[taal]) {
        const zin = UIT_DE_HANDLEIDING[s.id]?.[taal === 'nl' ? 0 : 1];
        const a = zin ? await h.zeg(zin, { taal }) : null;
        if (a?.vraag !== 'hulp' || a.bron !== s.kop || !a.antwoord.startsWith(s.tekst) || a.opdracht || !a.link) mis.push(`${s.id}: ${zin ?? 'nog geen vraag'} -> ${a?.bron ?? a?.vraag ?? ''}`);
      }
      expect(mis).toEqual([]);
      expect(h.gedaan).toEqual([]);
    }, 30_000);

    it(`${taal}: de handleiding in andere woorden`, async () => {
      const kop = new Map((await handleiding())[taal].map((s) => [s.id, s.kop]));
      const mis: string[] = [];
      for (const [id, nl, en] of ANDERS_GEZEGD) {
        const a = await h.zeg(taal === 'nl' ? nl : en, { taal });
        if (a.bron !== kop.get(id)) mis.push(`${id} (${kop.get(id)}): ${a.bron ?? a.vraag}`);
      }
      expect(mis).toEqual([]);
    });
  }

  it('zegt bij de handleiding over verwarmen of koelen of SunArc nog meekijkt', async () => {
    const nl = await h.zeg('Wat betekent helpt op zon?');
    const en = await h.zeg('What does helps with solar mean?', { taal: 'en' });
    expect(nl.antwoord).toMatch(meekijken ? /Bij jou kijkt SunArc nu nog mee: het zegt wat het zou doen/ : /Bij jou regelt SunArc dit nu zelf\.$/);
    expect(en.antwoord).toMatch(meekijken ? /SunArc is still watching: it says what it would do/ : /SunArc now controls this itself\.$/);
    // Een stuk dat daar niet over gaat, zegt er niets over.
    expect((await h.zeg('Hoe maak ik de letters groter?')).antwoord).not.toMatch(/Bij jou/);
  });
});

describe('het examen blijft bij (besluit 445)', () => {
  it('heeft voor elk stuk uit de handleiding een vraag, in beide talen, en geen vraag te veel', async () => {
    const g = await handleiding();
    expect(Object.keys(UIT_DE_HANDLEIDING).sort()).toEqual(g.nl.map((s) => s.id).sort());
    expect(g.en.map((s) => s.id)).toEqual(g.nl.map((s) => s.id));
  });

  it('heeft voor elke soort vraag die de assistent kent een vraag', () => {
    const gevraagd = new Set(HUIS.map((v) => v.soort));
    // `doe` is een wens, geen vraag: die staat in de tests van de woordzoeker.
    expect(QUESTION_KINDS.filter((k) => k !== 'doe' && !gevraagd.has(k))).toEqual([]);
  });

  it('kent elke pagina van de app uit de handleiding', async () => {
    const paginas = readdirSync(new URL('../../frontend/src/', import.meta.url)).filter((f) => f.endsWith('.html'));
    const bekend = new Set((await handleiding()).nl.map((s) => s.href.split(/[#?]/)[0]));
    expect(paginas.filter((p) => !bekend.has(p) && !ZONDER_STUK[p])).toEqual([]);
  });
});

describe('wat het huis over zichzelf en een apparaat weet (besluit 445)', () => {
  it('noemt de meldingen, en waar je ze ziet', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NU });
    const h = await testHuis(true, {}, [{ nl: 'Batterij bijna leeg: sensor in de badkamer', en: 'Battery almost empty: sensor in the bathroom' }]);
    try {
      const a = await h.zeg('zijn er meldingen?');
      expect(a.antwoord).toBe('Er is één melding: Batterij bijna leeg: sensor in de badkamer.');
      expect(a.link?.href).toBe('thuis.html#batterijen');
      expect((await h.zeg('is there anything wrong?', { taal: 'en' })).antwoord).toMatch(/^There is one notification: Battery almost empty/);
    } finally {
      await h.stop();
      vi.useRealTimers();
    }
  });

  const cijfers = { datum: '2026-12-14', ditJaar: 2026, loopt: false, rapport: { apparaten: [{ id: 'droger', naam: 'Droger', kwh: 4.2, zonKwh: 1.5, kosten: 0.68, rest: false }] } } as unknown as Parameters<typeof apparaatAntwoord>[1];
  it.each([
    ['Hoeveel stroom gebruikte de droger vorige week?', 'nl', 'De droger gebruikte vorige week 4,2 kWh, waarvan 1,5 kWh van je eigen panelen. De stroom van het net kostte € 0,68.'],
    ['How much power did the dryer use last week?', 'en', 'The Droger used 4.2 kWh last week, of which 1.5 kWh from your own panels. The power from the grid cost € 0.68.'],
    ['Hoeveel stroom gebruikte de vaatwasser vorige week?', 'nl', 'Dat apparaat heeft geen eigen meter bij Energie, dus dat weet ik niet.'],
  ] as const)('%s', (zin, taal, verwacht) => {
    const v = leesApparaatVraag(zin, ['Droger'])!;
    expect(v.periode).toEqual({ soort: 'week', terug: 1 });
    expect(apparaatAntwoord(v, cijfers, TZ, taal).antwoord.replace(/\u00a0/g, ' ')).toBe(verwacht);
  });

  it('laat een vraag over het hele huis, of zonder periode, met rust', () => {
    for (const zin of ['Hoeveel stroom is er vorige maand gebruikt?', 'Hoeveel stroom gebruikt de droger?', 'Is de droger klaar?', 'zet de droger aan']) expect(leesApparaatVraag(zin, ['Droger'])).toBeNull();
  });
});

describe('een geplande taak aanpassen in een gesprek (besluit 445)', () => {
  let h: TestHuis;
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NU });
    h = await testHuis(true);
  });
  afterEach(async () => {
    await h.stop();
    vi.useRealTimers();
  });
  const klok = (ms: number) => new Intl.DateTimeFormat('nl-NL', { timeZone: TZ, day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ms)).replace(',', '');
  const plan = () => {
    const p = h.buiten.plan(TUINHUIS);
    return p && `${p.doelC}° ${klok(p.klaarMs)} tot ${klok(p.uitMs)}`;
  };
  const taken = async () => (await h.herinneringen.lijst()).filter((x) => x.status === 'wacht').map((x) => `${klok(x.ms)} ${x.tekst}${x.opdracht?.herhaal && x.opdracht.herhaal.soort !== 'een' ? ` (${x.opdracht.herhaal.soort})` : ''}`);

  it('het tuinhuis: eind, begin, temperatuur, en doe maar terug', async () => {
    const g = { gesprek: 'tuinhuis-1' };
    expect((await h.zeg('zorg dat het tuinhuis om 18:00 20 graden is', g)).door).toBe(200);
    expect(plan()).toBe('20° 23 18:00 tot 23 21:00');
    const tot = await h.zeg('het moet tot 00:00', g);
    expect(tot.door).toBe(200);
    // Hooguit zes uur achter elkaar (besluit 432), en dan zegt hij waarom.
    expect(tot.antwoord).toMatch(/Langer dan 6 uur achter elkaar mag de verwarming niet aan/);
    expect(plan()).toBe('20° 23 18:00 tot 24 00:00');
    expect((await h.zeg('verander de tijd naar 19:00', g)).antwoord).toMatch(/om 19:00 is het 20° in het tuinhuis/);
    expect(plan()).toBe('20° 23 19:00 tot 24 00:00');
    await h.zeg('maak er toch 21 graden van', g);
    expect(plan()).toBe('21° 23 19:00 tot 24 00:00');
    expect((await h.zeg('doe maar terug', g)).door).toBe(200);
    expect(plan()).toBe('20° 23 19:00 tot 24 00:00');
    // Wanneer hij echt uitgaat: zes uur na het begin van het verwarmen.
    expect((await h.zeg('wat staat er gepland', g)).antwoord).toMatch(/om 19:00: het tuinhuis op 20°, tot 22:01/);
    await h.zeg('annuleer dat maar', g);
    expect(plan()).toBeNull();
    expect(h.gedaan).toEqual([]);
  });

  it('het tuinhuis aanpassen zoals spraak het opschrijft, en nooit een nieuwe taak eroverheen', async () => {
    const g = { gesprek: 'tuinhuis-4' };
    const a = await h.zeg('Wil je zorgen dat het tuinhuis morgenavond om acht uur warm is op twintig graden?', g);
    // Niemand noemde een eind, en toch gaat hij eerder uit dan de drie uur die gewoon zijn: dan zegt hij waarom.
    expect(a.antwoord).toMatch(/om 22:50 uit\..*Langer dan 6 uur achter elkaar/);
    const begin = '20° 24 20:00 tot 24 23:00';
    expect(plan()).toBe(begin);
    for (const zin of [
      'Wil je deindtijd eindtijd van morgen tuinhuis na elf uur aanpassen?',
      "Wil je de tijd van de taak morgen in het tuinhuis aanpassen na elk uur s'avonds uit?",
      "Wil je de geplande taak van het tuinhuis verwarmen morgen de tijd van tien uur s'avonds na elf uur s'avonds aanpassen?",
      'verander de eindtijd naar 23:00',
    ]) {
      const r = await h.zeg(zin, g);
      expect(plan(), zin).toBe(begin);
      expect(r.antwoord, zin).toMatch(/Mag het pas om 20:15 warm zijn, dan kan het wel tot 23:00/);
    }
    // De keuze die hij erbij geeft, doet wat er staat.
    const k = await h.zeg('het moet tot 23:00', g);
    expect((await h.zeg(k.keuze![0]!.tekst, g)).antwoord).toMatch(/om 20:15 is het 20° in het tuinhuis.*om 23:00 uit/);
    expect(plan()).toBe('20° 24 20:15 tot 24 23:00');
    // Niet begrepen: alles blijft staan, en hij zegt wat er staat.
    const nee = await h.zeg('verander het tuinhuis morgen met de blauwe ballon naar elf uur', g);
    expect(nee.opdracht).toBeUndefined();
    expect(nee.antwoord).toMatch(/^Ik heb niets veranderd.*morgen om 20:15: het tuinhuis op 20°, tot 23:00/);
    expect(plan()).toBe('20° 24 20:15 tot 24 23:00');
    // Vraagt hij hoe laat het uit moet, dan is een kale tijd het eind.
    expect((await h.zeg('pas de eindtijd van het tuinhuis aan', g)).antwoord).toMatch(/Hoe laat moet het uit/);
    await h.zeg('tien uur', g);
    expect(plan()).toBe('20° 24 20:15 tot 24 22:00');
    expect((await h.zeg('verander de eindtijd naar zeven uur', g)).antwoord).toMatch(/voordat het om 20:15 klaar is/);
    await h.zeg('verander de taak van morgen naar vrijdag', g);
    expect(plan()).toBe('20° 25 20:15 tot 25 22:00');
    // Over iets anders: het tuinhuis blijft erbuiten.
    expect((await h.zeg('verander de nachttemperatuur naar 17 graden', g)).antwoord).not.toMatch(/tuinhuis/);
  });

  it('een andere tijd voor een ruimte waar niets klaarstaat, plant niets', async () => {
    const r = await h.zeg('verander de eindtijd van het tuinhuis naar elf uur', { gesprek: 'tuinhuis-5' });
    expect(r.antwoord).toMatch(/Er staat niets klaar voor het tuinhuis/);
    expect(plan()).toBeNull();
  });

  it("s'avonds is 's avonds, en graden zijn geen lamp", async () => {
    await h.zeg("zorg dat het tuinhuis morgen om acht uur s'avonds warm is", { gesprek: 'tuinhuis-6' });
    expect(plan()).toMatch(/ 24 20:00 tot /);
    expect((await h.zeg('zet de keuken op 20 graden')).opdracht).toBeUndefined();
    expect((await h.zeg('zet de keuken op 20')).opdracht?.pad).toBe('api/licht');
  });

  it('changing the garden house in English never plans over it', async () => {
    const g = { gesprek: 'tuinhuis-7', taal: 'en' as const };
    await h.zeg('heat the tuinhuis to 20 degrees tomorrow at 20:00', g);
    expect((await h.zeg('change the end time to 11 pm', g)).antwoord).toMatch(/warm at 20:15 instead, it can stay on until 23:00/);
    expect((await h.zeg('change the tuinhuis tomorrow with the purple cow to eleven', g)).antwoord).toMatch(/^I have not changed anything/);
    expect((await h.zeg('change the end time of the tuinhuis', g)).antwoord).toMatch(/What time should it turn off/);
    await h.zeg('10 pm', g);
    expect(plan()).toBe('20° 24 20:00 tot 24 22:00');
  });

  it('the garden house in English', async () => {
    const g = { gesprek: 'tuinhuis-2', taal: 'en' as const };
    expect((await h.zeg('heat the tuinhuis to 20 degrees at 18:00', g)).door).toBe(200);
    await h.zeg('it should stay on until 11 pm', g);
    expect(plan()).toBe('20° 23 18:00 tot 23 23:00');
    expect((await h.zeg('change the time to 17:00', g)).antwoord).toMatch(/17:00/);
    expect(plan()).toBe('20° 23 17:00 tot 23 23:00');
    await h.zeg('undo that', g);
    expect(plan()).toBe('20° 23 18:00 tot 23 23:00');
  });

  it('het tuinhuis als het al verwarmt: alleen het eind en de temperatuur', async () => {
    const g = { gesprek: 'tuinhuis-3' };
    await h.zeg('verwarm het tuinhuis nu op 20 graden', g);
    expect(h.gedaan).toEqual(['kachel 20']);
    expect((await h.zeg('verander de tijd naar 17:00', g)).antwoord).toMatch(/staat al aan/);
    const a = await h.zeg('het moet tot 18:00', g);
    expect(a.antwoord).toMatch(/Om 18:00 gaat die uit/);
    expect(a.opdracht?.body).toMatchObject({ doelC: 20, totMs: Date.UTC(2026, 11, 23, 17, 0) });
  });

  it('een lamp voor later: andere tijd, elke dag, een eind, en terug', async () => {
    const g = { gesprek: 'lamp-0001' };
    await h.zeg('zet de lamp in de keuken om 22:00 aan', g);
    expect((await h.zeg('verander de tijd naar 21:30', g)).antwoord).toMatch(/^Aangepast, om 21:30/);
    expect(await taken()).toEqual(['23 21:30 Zet de lamp in de keuken aan']);
    await h.zeg('doe dat elke dag', g);
    expect(await taken()).toEqual(['23 21:30 Zet de lamp in de keuken aan (dag)']);
    await h.zeg('doe maar terug', g);
    expect(await taken()).toEqual(['23 21:30 Zet de lamp in de keuken aan']);
    const eind = await h.zeg('het moet tot 23:00', g);
    expect(eind.opdracht).toBeUndefined();
    await h.zeg(eind.keuze![0]!.tekst, g);
    expect(await taken()).toEqual(['23 21:30 Zet de lamp in de keuken aan', '23 23:00 Zet de lamp in de keuken uit']);
    // Wat net gepland is, kan ook weer weg.
    await h.zeg('doe maar terug', g);
    expect(await taken()).toEqual(['23 21:30 Zet de lamp in de keuken aan']);
  });

  it('een screen voor zaterdag blijft op zaterdag', async () => {
    const g = { gesprek: 'screen-001' };
    await h.zeg('doe het screen zaterdag om 20:00 dicht', g);
    await h.zeg('verander de tijd naar 21:00', g);
    expect((await taken())[0]).toMatch(/^26 21:00/);
    await h.zeg('een half uur eerder', g);
    expect((await taken())[0]).toMatch(/^26 20:30/);
  });

  it('zoals mensen het echt zeggen: kaal, met nee ervoor, of met ook', async () => {
    const g = { gesprek: 'gewoon-001' };
    await h.zeg('zet elke avond om 22:00 de lamp in de keuken uit', g);
    expect(await taken()).toEqual(['23 22:00 Zet de lamp in de keuken uit (dag)']);
    await h.zeg('nee doe maar 23:00', g);
    expect(await taken()).toEqual(['23 23:00 Zet de lamp in de keuken uit (dag)']);
    await h.zeg('maak er 19:30 van', g);
    expect(await taken()).toEqual(['23 19:30 Zet de lamp in de keuken uit (dag)']);
    await h.zeg('alleen in het weekend', g);
    expect(await taken()).toEqual(['26 19:30 Zet de lamp in de keuken uit (weekend)']);
    await h.zeg('ook op werkdagen', g);
    expect(await taken()).toEqual(['23 19:30 Zet de lamp in de keuken uit (dag)']);
    await h.zeg('toch maar niet', g);
    expect(await taken()).toEqual([]);
    // Niets gepland: dan gaat dezelfde zin nergens over.
    expect((await h.zeg('toch maar niet', { gesprek: 'gewoon-002' })).opdracht).toBeUndefined();
  });

  it('a lamp in English, without a preposition', async () => {
    const g = { gesprek: 'lamp-en-01', taal: 'en' as const };
    await h.zeg('turn on the lamp in the keuken at 22:00', g);
    await h.zeg('make it 23:00', g);
    expect((await taken())[0]).toMatch(/^23 23:00/);
    expect((await h.zeg('change it to 8 pm', g)).antwoord).toMatch(/^Changed, at 20:00 I will do this/);
    await h.zeg('never mind', g);
    expect(await taken()).toEqual([]);
  });

  it('een herinnering gaat naar een andere tijd', async () => {
    const g = { gesprek: 'herinner-1' };
    await h.zeg('herinner me om 18:00 aan de container', g);
    await h.zeg('verander dat naar 19:00', g);
    expect(await taken()).toEqual(['23 19:00 De container']);
  });

  it('vraagt welke als er meer klaarstaan, en doet dan alleen die', async () => {
    await h.zeg('zet de lamp in de keuken om 22:00 aan', { gesprek: 'eerste-01' });
    await h.zeg('zorg dat het tuinhuis om 18:00 20 graden is', { gesprek: 'eerste-02' });
    const g = { gesprek: 'later-0001' };
    const a = await h.zeg('verander de tijd naar 20:00', g);
    expect(a.antwoord).toBe('Welke bedoel je?');
    expect(a.opdracht).toBeUndefined();
    expect(a.keuze?.map((k) => k.label)).toEqual(['Tuinhuis, vandaag 18:00', 'Zet de lamp in de keuken aan, vandaag 22:00']);
    expect((await h.zeg(a.keuze![0]!.tekst, g)).door).toBe(200);
    expect(plan()).toBe('20° 23 20:00 tot 23 23:00');
    expect(await taken()).toEqual(['23 22:00 Zet de lamp in de keuken aan']);
    await h.zeg('verander de lamp in de keuken van 22:00 naar 21:00', { gesprek: 'later-0002' });
    expect(await taken()).toEqual(['23 21:00 Zet de lamp in de keuken aan']);
  });

  it('raakt niets aan bij een zin over iets anders', async () => {
    const g = { gesprek: 'anders-001' };
    await h.zeg('zorg dat het tuinhuis om 18:00 20 graden is', g);
    const was = plan();
    for (const zin of ['hoe warm is het in de woonkamer', 'verander de nachttemperatuur naar 17 graden', 'wat voor weer wordt het morgen', 'zet de lamp in de keuken aan', 'waarom sloeg de verwarming vannacht aan', 'dank je wel']) await h.zeg(zin, g);
    expect(plan()).toBe(was);
    expect(await taken()).toEqual([]);
    // Zonder gesprek erover gaat "maak er 21 graden van" nergens over.
    await h.zeg('maak er 21 graden van', { gesprek: 'anders-002' });
    expect(plan()).toBe(was);
  });
});
