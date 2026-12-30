/**
 * Bij zijn leest (besluit 445): gaat een vraag over dit huis en SunArc, of over iets heel anders? "Wat kost een ticket naar
 * Rome" kreeg de stroomkosten, omdat er "kost" in staat. Eén bekend woord is dus niet genoeg: staat er een woord in dat het
 * huis, de handleiding en gewone taal niet kennen, en niets dat wel bij het huis hoort, dan is het een vraag voor iemand anders.
 *
 * Staat er wel iets van het huis in ("waarom is het zo ellendig koud"), dan telt een vreemd woord alleen op de plek waar de
 * vraag om draait: wat iets kost, of waar iets is.
 */
import { afstand, gewoon } from './woordzoeker.js';

/** Gewone woorden die niets over het onderwerp zeggen, in beide talen; de woorden van de handleiding komen erbij. */
const GEWONE_TAAL = new Set(
  ('data invite invites enter enters entered prices versies veranderd verandert update updates installeer installeren hang hangen stuurt stuur regelt schakelt sloeg ' +
    'ik je jij jou jouw u uw we wij ons onze hij zij ze mij me mijn men iemand niemand iets niets niks alles allemaal allebei ander andere anders elk elke ieder iedere veel meer meest meeste weinig minder minst minste ' +
    'een de het dit dat deze die er hier daar waar ergens nergens overal en of maar want dus als dan toen omdat zodat zodra terwijl ook nog al wel niet geen nooit altijd vaak soms weer steeds zo heel erg te veel best eigenlijk even eens toch gewoon echt zeker misschien ongeveer precies ' +
    'wie wat waarom hoe hoeveel hoelang wanneer welke welk waarmee waarvoor waarover waarvan is ben bent zijn was waren wordt word worden werd werden geweest heb hebt heeft hebben had hadden gehad kan kun kunt kunnen kon mag mogen moet moeten moest wil wilt willen wilde wou zal zou zouden zullen ga gaat gaan ging gingen gegaan ' +
    'doe doet doen deed deden gedaan maak maakt maken maakte gemaakt zet zetten zette gezet zie ziet zien zag gezien kom komt komen kwam geeft geef geven gaf staat staan stond gestaan zit zitten ligt liggen blijf blijft blijven krijg krijgt krijgen vind vindt vinden denk denkt denken weet weten zeg zegt zeggen vraag vragen vertel laat laten hoor horen kijk kijkt kijken gebeurt gebeuren gebeurde gebeurd werkt werk werken nodig bezig klaar begin begint beginnen stop stopt duurt duren lang langer kort korter lukt klopt helpt help betekent bedoel bedoelt snap begrijp verschil verschilt reden stand status gegaan ' +
    'in op aan uit van voor met bij naar om tot door over onder boven beneden binnen buiten tegen tussen na sinds vanaf per zonder terug weg heen samen alleen eerst laatst laatste volgende vorige nieuw nieuwe oud oude goed goede beter beste slecht slechte groot grote klein kleine hoog hoge hoger laag lage lager snel sneller langzaam langzamer vroeg vroeger laat later leeg vol open dicht aanstaan hard mooi raar gek vreemd normaal genoeg ' +
    'nu nou momenteel vandaag morgen overmorgen gisteren eergisteren vanavond vanmiddag vanochtend vanmorgen vannacht straks zometeen meteen zonet net eerder dag dagen nacht nachten avond avonds middag middags ochtend ochtends morgens week weken weekend maand maanden jaar jaren uur uren minuut minuten seconden kwartier half tijd moment keer ' +
    'maandag dinsdag woensdag donderdag vrijdag zaterdag zondag januari februari maart april mei juni juli augustus september oktober november december winter zomer lente herfst kerst ' +
    'nul twee drie vier vijf zes zeven acht negen tien elf twaalf procent graden graad euro euros cent centen kilowattuur kwh kw watt duur duurder goedkoop goedkoper kost kosten kostte kostten betaal betaald betalen betaalde rekening geld prijs verbruik verbruikt verbruikte gebruik gebruikt gebruikte bespaard bespaar besparen verdien verdiend ' +
    'hoi hallo hey he hee ja nee oke ok graag alsjeblieft dank bedankt sorry huis thuis sunarc assistent jarvis app telefoon scherm sluipverbruik eten slapen wakker lucht weer regen regent regenen regenbui bui buien wind waait storm sneeuw sneeuwt sneeuwen vriest vriezen vorst bewolkt wolken zonnig droog nat paraplu jas mist onweer ' +
    'the a an this that these those it its i you your yours we our us my mine me he she they them their someone anyone nobody something anything nothing everything all any some many much more most less least few every each other another what which who whom whose why how when where whats hows is am are was were be been being do does did done doing have has had having can could may might must shall should will would going go goes went come comes came get gets got give gives make makes made set put see sees saw seen show shows tell say says ask know think find work works working help helps mean means happen happens happened need needs want wants keep let look start starts started begin begins stop stops take takes long longer short ' +
    'in on at of for with to from by about over under up down out off into through between after before since until without back away again still yet already always never often sometimes also too very just only really actually maybe exactly not no yes and or but if then than because so while here there everywhere left right ' +
    'now today tomorrow yesterday tonight later soon earlier currently moment day days night nights evening morning afternoon week weeks weekend month months year years hour hours minute minutes time times last next previous new old good better best bad worse big small high higher highest low lower lowest fast faster slow slower early late empty full open closed hello hi hey please thanks thank sorry okay different ' +
    'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august october winter summer spring autumn one two three four five six seven eight nine ten eleven twelve half percent degrees degree cost costs costing pay paid price money cheap cheaper expensive use used uses using usage saved save earned house home weather rain raining rains snow snowing wind windy storm sunny cloudy cold hot warm dry wet umbrella fog').split(' '),
);

/** Wat bij een huis met SunArc hoort: staat dit erin, dan gaat de vraag er waarschijnlijk over. Een stuk van een samenstelling telt ook. */
const ANKER = new RegExp(
  [
    'stroom|energie|verbruik|sluip|kwh|watt|zonne|zonnig|paneel|panelen|teruglever|teruggelever|opgewekt|opwek|opbrengst|zekering|omvormer',
    'verwarm|warmte|thermosta|airco|kachel|haard|ketel|koel(?!kast)|boiler|jacuzzi|ventila|vocht|temperatu|thuisbat|batterij|accu|laadpaal|laadpunt',
    'kamer|zolder|keuken|badkamer|tuinhuis|\\bhuis\\b|\\bthuis\\b|lamp|\\blicht|screen|rolluik|gordijn|zonwering|zonnescherm|sensor|sunarc|melding|\\bco2\\b',
    '\\bapp\\b|tablet|wandscherm|handleiding|assistent|back ?up|instelling|ingesteld|versie|update|\\bversion|settings?\\b|manual',
    'gepland|herinnering|\\bplanned|\\bscheduled|\\breminder|\\b(?:taak|taken|tasks?)\\b.*\\b(?:weg|weghalen|verwijder\\w*|aanpassen|wijzigen)\\b|\\b(?:remove|delete|cancel|change)\\b.*\\btasks?\\b',
    'wasmachine|\\bwassen\\b|droger|vaatwas|\\bkoud\\w*\\b|\\bwarm\\w*\\b|\\bgas\\b|\\bzon\\b',
    '\\bpower|electric|\\benergy|solar|\\bsun\\b|\\bpanel|export|inverter|\\bfuse|\\b(?:pre)?heat|\\bcool|thermostat|air con|\\bac\\b|battery|\\bcharger|\\b(?:bed|bath|living|dining)?rooms?\\b|\\battic|kitchen|\\bhouse\\b|\\bhome\\b|\\blight|\\bblind|notification|washing machine|dryer|dishwasher|\\bcold|\\bwarm|\\bhot\\b',
  ].join('|'),
);

const LID = '(?:(?:de|het|een|the|a|an|mijn|my|nieuwe|new) )*';
/** Waar een vraag om draait: wat iets kost of verbruikt, en waar iets is. */
const PLEKKEN = [
  new RegExp(`\\b(?:kost|kosten|kostte|verbruikt|verbruiken|gebruikt|cost|costs) ${LID}([a-z]+)`, 'g'),
  new RegExp(`\\b(?:does|do|did) ${LID}([a-z]+) (?:cost|use)\\b`, 'g'),
  new RegExp(`\\b(?:temperatuur|prijs|temperature|price) (?:van|of) ${LID}([a-z]+)`, 'g'),
  new RegExp(`\\b(?:in|naar|uit|to|from) ${LID}([a-z]+)(?= (?:nu|vandaag|morgen|now|today|tomorrow)$|$)`, 'g'),
];

/** Woorden die elk apart gewoon zijn, en samen toch nergens in dit huis op slaan. */
const ELDERS = [
  /\bhoe oud\b|\bhow old\b|^(?:hoe laat is het|what time is it)(?: nu| now)?$/,
  /\b(?:hoe|how) (?:warm|heet|groot|ver|oud|hot|big|far|old) (?:is|staat) (?:de|the) (?:zon|maan|aarde|sun|moon|earth)\b/,
  /\b(?:in het|in the|laatste|latest) (?:nieuws|news)\b/,
  /\b(?:op|on) (?:de |the )?(?:tv|televisie)\b.*|\bwat (?:eten|gaan we eten)\b|\bwhat.* (?:dinner|lunch)\b/,
  /\b(?:tweede|eerste) kamer\b/,
  // Wat je het best koopt, wat er op de bank staat, en een auto die niet wil: daar gaat SunArc niet over.
  /\b(?:beste|best) (?:batterij|accu|telefoon|warmtepomp|airco|auto|tv|lamp|battery|phone|heat pump|air conditioner|car)\b/,
  /\bgeld .*\b(?:op|in) (?:mijn|de) (?:\w*rekening|portemonnee)\b|\bmoney .*\b(?:in|on) my (?:bank )?(?:account|wallet)\b/,
  /\bauto (?:start|wil|doet het) niet\b|\bcar (?:wont|does not|doesnt|will not) (?:start|run)\b/,
  /\b(?:mop|grap|grapje|raadsel|joke|riddle)\b/,
  /^(?:hoeveel|wat|how much|what) is \d+ (?:keer|maal|x|plus|min|gedeeld|times|minus|divided)\b/,
  /^(?:wanneer|when) is (?:het )?(?:pasen|pinksteren|hemelvaart|kerst\w*|carnaval|koningsdag|sinterklaas|easter|christmas)\b/,
  // Een opdracht voor iemand anders.
  /^(?:schrijf|bestel|boek|vertaal|zing|speel|write|order|book|translate|sing|play)\b/,
  /\b(?:lucht|sky) (?:zo )?(?:blauw|blue)\b/,
  // Wat het kost om te kopen; "wat kost de airco" is wat hij gebruikt.
  /^(?:wat|hoeveel) kost(?:en)? (?:een |nieuwe |zo n |zon )*(?:nieuwe \w+|(?:een )(?:warmtepomp|airco|laadpaal|thuisbatterij|zonnepaneel|boiler|jacuzzi|huis|auto)|warmtepompen|zonnepanelen|airco s|aircos|thuisbatterijen)$/,
  /^(?:how much is|how much are|(?:what|how much) (?:does|do)) (?:a |an )?(?:new .*|(?:a |an )(?:heat pump|air conditioner|charger|battery|solar panel|boiler|hot tub|house|car)|heat pumps|solar panels|batteries)(?: cost)?$/,
];

/** Een woord in een andere vorm, of bijna goed verstaan, is nog steeds bekend. */
function bekend(w: string, kent: (w: string) => boolean): boolean {
  if (w.length < 3 || /\d/.test(w) || GEWONE_TAAL.has(w) || kent(w)) return true;
  if (ANKER.test(w)) return true;
  // "Aanzetten", "uitdoen", "opladen".
  const los = w.replace(/^(?:aan|uit|op|af|in|mee|terug|door|bij|over|voor|her|be|ge|ver)/, '');
  if (los !== w && los.length >= 3 && (GEWONE_TAAL.has(los) || kent(los))) return true;
  const stam = w.replace(/(?:tjes|tje|jes|je|en|e|s|t|ed|ing)$/, '');
  if (stam !== w && stam.length >= 3 && [stam, `${stam}en`, `${stam}e`].some((x) => GEWONE_TAAL.has(x) || kent(x))) return true;
  return false;
}
/** Bijna een woord dat hij kent: dan is het eerder verkeerd verstaan dan een ander onderwerp. */
const bijna = (w: string, namen: ReadonlySet<string>): boolean => w.length >= 6 && [...namen].some((n) => n.length >= 6 && afstand(w, n) <= (w.length >= 8 ? 2 : 1));

/** Een opdracht met een vreemd woord kan verkeerd verstaan zijn; een vraag over iets anders is dat niet. */
const VRAGEND = /^(?:en |maar |zeg |hey |he |and )?(?:wie|wat|waar\w*|hoe\w*|welke?|wanneer|is|zijn|heeft|hebben|ga je|kun je|kan je|weet je|who\w*|what\w*|where|how|which|when|why|does|do|did|are|can you|do you)\b/;

export type Leest =
  /** Over dit huis of SunArc, of niet te zeggen. */
  | 'thuis'
  /** Iets anders in een zin die wel over het huis kan gaan: het taalmodel mag nog kijken. */
  | 'half'
  | 'elders';

/**
 * Gaat de zin over dit huis? `kent` is de handleiding, `namen` zijn de kamers, apparaten en lampen van dit huis.
 */
export function leest(ruw: string, kent: (w: string) => boolean, namen: readonly string[]): Leest {
  const zin = gewoon(ruw);
  if (ELDERS.some((re) => re.test(zin))) return 'elders';
  const eigen = new Set(namen.flatMap((n) => gewoon(n).split(' ')).filter((w) => w.length >= 3));
  const vreemd = (w: string): boolean => !eigen.has(w) && !bekend(w, kent) && !bijna(w, eigen);
  const raar = zin.split(' ').filter(vreemd);
  // Mijn eigen gamecomputer staat in dit huis, ook als SunArc hem niet kent.
  if (!raar.length || (ANKER.test(zin) || /\b(?:kost|cost)/.test(zin)) && raar.every((w) => new RegExp(`\\b(?:mijn|onze?|my|our) (?:\\w+ )?${w}\\b`).test(zin))) return 'thuis';
  const hier = ANKER.test(zin) || zin.split(' ').some((w) => eigen.has(w));
  if (!VRAGEND.test(zin)) return hier ? 'thuis' : 'half';
  if (!hier) return 'elders';
  // "How much does a flight to Rome cost": alles tussen does en cost is waar het om gaat.
  const wat = /\b(?:does|do|did) (.+) cost\b/.exec(zin)?.[1];
  if (wat?.split(' ').some(vreemd)) return 'half';
  return PLEKKEN.some((re) => [...zin.matchAll(re)].some((m) => vreemd(m[1]!))) ? 'half' : 'thuis';
}
