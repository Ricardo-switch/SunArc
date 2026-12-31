# De weg terug en de dodemansknop

Ontwerp van 29 november 2026, op die dag goedgekeurd met de acht keuzes en de zes
punten uit hoofdstuk 9. **Stap 1, 2 en 3 uit hoofdstuk 7 zijn gebouwd** (0.263.2,
0.264.0 en 0.265.0). Het besluit is [363], met wat er bij het bouwen is gekozen;
bij verschil geldt het besluit.

**Sinds 0.332.0 (31 december 2026, [451]) voert het vangnet echt uit,** voor de kamers
die een bewoner aanzet bij Klimaat › Wie regelt. Hoofdstuk 6 beschrijft hoe het
daarvoor was.

SunArc kan pas echt regelen als het huis veilig blijft wanneer SunArc uitvalt.
Dit ontwerp bouwt voort op de besluiten [7], [15], [53], [64], [74], [309] en
[312].

## 1. Waarom het nodig is

Gemeten in één huis, over 86 dagen en ruim 714.000 besluiten:

| SunArc lag stil | Aantal keer |
| --- | --- |
| langer dan 10 minuten | 63 |
| langer dan 15 minuten | 15 |
| langer dan 30 minuten | 10 |
| de langste keer | 13 uur |

Bij 48 stiltes van 10 tot 15 minuten hoorde 34 keer een herstart van de dienst.
Sinds 29 september herstartte Home Assistant 54 keer en was het steeds binnen
drie minuten terug. Bij 32 van die herstarts lag SunArc 10 tot 15 minuten stil,
en bij 6 nog langer. De oorzaak is gevonden: lukte één poging om te verbinden
niet, dan kwam er nooit een volgende. **Die fout is apart opgelost in 0.263.2**
([18]), want het vangnet mag geen vervanging zijn voor goed verbinden. De
aantallen hierboven zijn van vóór die reparatie. Na de uitrol moet blijken
hoeveel stiltes er overblijven.

Zonder vangnet houdt elk apparaat zijn laatste stand. Een airco die koelt, blijft
koelen. Dat geldt nu al voor een stekker op zon en voor wat je met de hand een
eindtijd gaf: die gaan pas terug als SunArc weer werkt.

## 2. De keuzes

| Vraag | Keuze |
| --- | --- |
| Waar zit de dodemansknop? | In de SunArc-integratie, die in Home Assistant draait |
| Wat doet hij met apparaten? | Per soort naar een veilige stand |
| Wat doet een huis met een oude regeling? | Die neemt het de eerste weken vanzelf over |
| Na hoeveel minuten grijpt hij in? | 15 minuten zonder goed teken van leven |
| Wat doet de hoofdverwarming? | Die blijft aan of gaat aan, op minstens 18° (per huis aan te passen); bij vakantie verandert er niets |
| Wat als SunArc weer werkt? | Na 10 goede minuten gaat hij vanzelf verder, hooguit twee keer per dag |
| Wat valt eronder? | Alles wat SunArc schakelt: klimaat, stekkers op zon en met de hand |
| Wat gebeurt er met de fout bij het verbinden? | Eerst apart opgelost, in 0.263.2 |

## 3. Hoe het werkt

### Eén schakelaar: *SunArc regelt*

De integratie geeft Home Assistant één schakelaar, `switch.sunarc_regelt`.

- **Aan:** SunArc mag het klimaat regelen.
- **Elke andere stand,** ook onbekend of niet beschikbaar: SunArc regelt het
  klimaat niet.
- **Heeft het huis nog een oude regeling,** dan werkt die alleen als de
  schakelaar niet op aan staat. Zo sturen ze nooit tegelijk, ook niet als de
  integratie het niet meer doet.
- **Zet een bewoner hem uit,** dan blijft hij uit tot een bewoner hem aanzet. De
  schakelaar onthoudt of een bewoner hem uitzette of dat het door uitval kwam.
- De integratie is aan één SunArc gekoppeld. Een tweede installatie kan daardoor
  niet ook het klimaat regelen.

### Teken van leven, met een geldigheid

De integratie houdt steeds een vraag aan SunArc open (hooguit 30 seconden, met de
sleutel van de assistent). Het antwoord komt meteen als er iets verandert. Alleen
lezen: SunArc schrijft hiervoor niets naar Home Assistant.

Een teken van leven telt alleen als **alles** klopt:

- SunArc is verbonden met Home Assistant en heeft de standen binnen;
- het laatste besluit is minder dan twee minuten oud;
- het terugplan is volledig.

Alleen `api/health` is dus niet genoeg: een dienst die vastzit, kan daar nog op
antwoorden.

De tijden zorgen dat ze elkaar nooit tegenwerken:

| Tijd zonder contact | Wat er gebeurt |
| --- | --- |
| 5 minuten | SunArc geeft zelf geen nieuwe opdrachten meer voor klimaat en stekkers op zon. Met de hand blijft werken |
| 15 minuten | De integratie zet *SunArc regelt* uit en voert het terugplan uit |

SunArc stopt dus tien minuten voordat de integratie ingrijpt. Werkt SunArc nog
wel, maar de integratie niet, dan voert **SunArc zelf** na 15 minuten hetzelfde
terugplan uit. Doen ze dat toch allebei, dan vragen ze hetzelfde, en doet de
tweede niets meer.

### Het terugplan: eerst het plan, dan pas schakelen

SunArc rekent uit wat er terug moet en geeft dat bij elk teken van leven mee. De
integratie denkt niet zelf na over de regeling: ze bewaart het plan en voert het
uit. Het plan staat ook op de schijf van Home Assistant, zodat het een herstart
overleeft. Per apparaat staat erin:

- de entiteit, en wat SunArc er het laatst mee deed;
- de veilige opdracht;
- vanaf wanneer: meteen bij uitval, of pas op de eindtijd die de bewoner koos.

**Een automatische opdracht voor klimaat gaat pas uit als de integratie het plan
met dat apparaat heeft bevestigd.** Dat duurt meestal minder dan een seconde. Met
de hand wacht daar niet op, zodat een knop meteen werkt. Valt SunArc in die
seconde uit, dan kent de integratie alleen die ene opdracht nog niet.

### Wat er per soort gebeurt

| Apparaat | Bij uitval |
| --- | --- |
| **Hoofdverwarming** (thermostaat, radiatorknop, warmtepomp) | Verwarmen, op minstens 18°. Stond hij hoger, dan blijft hij zo. **Had SunArc hem uitgezet, dan gaat hij weer aan** |
| **Airco als hoofdverwarming** | Hetzelfde als hij verwarmde. Had SunArc hem uitgezet, dan gaat hij aan met een verwarmingsdoel en als het buiten kouder is dan 16°, op precies 18° (zie hieronder). Koelde hij, dan gaat hij uit, en daarna gelden dezelfde regels. Op stand-by is hetzelfde als uit |
| **Airco die helpt of op zon verwarmt, en elke airco die koelt** | Uit |
| **Drogen en ventileren met een airco** | Uit |
| **Elektrische thermostaat in een huis met een andere hoofdverwarming** | Naar het nachtdoel van die kamer |
| **Elektrische thermostaat als hoofdverwarming van het huis** | Als hoofdverwarming, dus minstens 18° |
| **Stekker op zon** | Terug zoals hij was. Een kachel, boiler, pomp of onbekend apparaat gaat nooit vanzelf aan |
| **Met de hand, met een eindtijd** | Pas op die eindtijd, terug zoals hij was |
| **Wasmachine, droger en vaatwasser** | Niets. Een programma wordt nooit gestopt of gestart |
| **Laadpaal** | Easee loopt vanzelf af. Andere laadpalen gaan pas mee als per merk is nagegaan wat veilig is |
| **Licht en schermen** | Niets |

Een huis zonder regelzones heeft geen hoofdverwarming in het plan. Is van een
kamer niet bekend wat de hoofdverwarming is, dan mag SunArc die kamer niet
regelen.

Bij **vakantie** verandert er niets aan de hoofdverwarming, tenzij SunArc hem had
uitgezet: dan gaat hij naar het vakantiedoel. Anders kan een leeg huis bevriezen.

### Een airco wacht op kou

Keuzes van Ricardo (30 november 2026). Ze gelden voor een airco die de
hoofdverwarming is, een verwarmingsdoel heeft, en door SunArc was uitgezet of op
stand-by stond. Koelde hij, dan gaat hij eerst uit en geldt daarna hetzelfde. Een
doel in elk gewoon dagdeel telt. Dat van vakantie telt alleen bij vakantie.

**In een huis met een oude regeling wacht het vangnet niet.** Het kijkt één keer:
bij het ingrijpen, of met de hand op de eindtijd. Is het dan niet koud genoeg, dan
gaat de airco niet aan. Na het ingrijpen beslist de oude regeling. SunArc herkent
zo'n huis aan `migration.legacyExplanation` in de instellingen. Andere
automatiseringen ziet hij niet.

| Buiten, tijdens de uitval | Wat er gebeurt |
| --- | --- |
| 10 minuten achter elkaar kouder dan 16° | Hij gaat aan op 18° |
| 16° of meer, of nog geen 10 minuten kouder | Hij blijft uit en wacht |
| De meting valt weg, en de laatste was 16° of meer | Na een uur gaat hij aan op 18° |
| De meting valt weg, en de laatste was al kouder | Hij wacht niet op dat uur |
| De meter meldt zich 6 uur niet | Dan telt de meting als weg, en gelden de twee regels hierboven. Was het warm, dan gaat hij dus 7 uur na de laatste melding aan |
| SunArc heeft geen buitenmeter, of die wijkt te ver af | Het weer uit Home Assistant telt |
| Dat is er ook niet, dus de temperatuur is onbekend | Hij gaat aan op 18° |

Bij vakantie is het steeds het vakantiedoel in plaats van 18°.

**Grenzen van de 6 uur:** een meter die alleen veranderingen meldt, kan ten
onrechte als weg tellen. Dan kan een airco onnodig aangaan. Een koppeling die
steeds dezelfde oude waarde doorgeeft, lijkt juist gewoon vers. Er is naar
maar twee huizen gekeken. De gewone klok mag verspringen: het vangnet kijkt
alleen of er een nieuwe melding is, en meet met een klok die altijd doorloopt. Na
een herstart van Home Assistant begint de 6 uur opnieuw.

- SunArc kiest de meting, en zet in het plan alleen waar die te vinden is. De
  integratie leest hem tijdens de uitval zelf.
- Wachten duurt zo lang als het nodig is, en houdt pas op als SunArc weer
  verdergaat of de bewoner iets verandert. Vlak voor het aanzetten kijkt het
  vangnet daar opnieuw naar.
- Weet SunArc nog niet waar er gemeten kan worden, zoals vlak na een start, dan is
  het plan niet volledig. Dat geldt alleen als een airco ervan afhangt.
- **Met de hand, met een eindtijd:** is het op de eindtijd niet koud genoeg, dan
  gaat de airco uit en wacht hij daarna op kou. In de stand handmatig gaat hij
  alleen uit.

### Vaste grenzen

- **De bewoner wint altijd.** Wijkt de stand af van wat SunArc het laatst zette,
  dan blijft het apparaat zoals het is ([74]). Dat geldt ook als de afwijking
  ontstond terwijl SunArc al uit was.
- **De integratie kan bijna niets:** alleen deze opdrachten, en alleen op
  entiteiten uit het plan. Dat zijn een klimaatapparaat uitzetten of laten
  verwarmen, een temperatuur kiezen binnen het bereik van het apparaat, en een
  schakelaar aan- of uitzetten. Al het andere weigert ze, ook als het in het plan
  staat.
- **Niet bereikbaar?** Dan probeert ze het een uur lang opnieuw. Bij een
  hoofdverwarming doet ze dat tot het lukt, SunArc weer verdergaat of de bewoner
  iets verandert, behalve in een huis met een oude regeling. Ze kijkt
  steeds eerst of de bewoner intussen iets veranderde. Lukt het niet, dan staat
  dat in de melding. Wachten op kou heeft die grens van een uur niet.
- **Start Home Assistant net,** dan begint de 15 minuten opnieuw. Anders grijpt
  hij in terwijl SunArc nog aan het verbinden is.

### Weer verder

Na uitval gaat *SunArc regelt* vanzelf weer aan na 10 minuten met alleen goede
tekens van leven, hooguit twee keer per dag (in de tijdzone van het huis). Daarna
moet een bewoner hem aanzetten. SunArc neemt de standen van dat moment als begin
over, en houdt zich aan de gewone pauzes en draaitijden. Een apparaat dat de
bewoner intussen verzette, blijft tot het volgende dagdeel met rust.

Nam een oude regeling het over, dan gaat die vanzelf uit zodra de schakelaar op
aan staat. SunArc ziet haar laatste opdracht dan niet als een keuze van de
bewoner.

## 4. De afspraak tussen SunArc en de integratie

De integratie stuurt steeds één verzoek: `POST /api/teken`, als JSON, met de
sleutel van de assistent in de kop (`Authorization: Bearer …`). De sleutel is
altijd nodig, ook voor wie is ingelogd. In het adres werkt hij niet, want dat
kan in een logboek komen.

| In de vraag | Wat het is |
| --- | --- |
| `gezien` | Het kenmerk uit het vorige antwoord. Is het nog hetzelfde, dan blijft de vraag open |
| `bevestigd` | Het nummer van het plan dat bij Home Assistant op schijf staat, of `null` |
| `wachtS` | Hoe lang de vraag open blijft, hooguit 30 seconden |
| `meekijken` | Hooguit 20 regels over wat het vangnet zou hebben gedaan. Dan komt het antwoord meteen |

| In het antwoord | Wat het is |
| --- | --- |
| `versie` | De versie van deze afspraak, nu 1. Een andere versie is geen goed teken |
| `gezien` | Verandert met het plan, met de redenen en bij elke start van SunArc |
| `goed`, `redenen` | Of het teken telt, en anders waarom niet: `geen-verbinding`, `geen-besluit`, `besluit-oud`, `geen-plan` of `plan-onvolledig` |
| `besluitOudS` | Hoe oud het besluit is. Geen tijdstip, want de klokken kunnen verschillen |
| `plan` | Het hele plan, met `nr`, `opdrachten`, `open` en `volledig` |
| `bevestigd` | Het plan dat de integratie in deze vraag bevestigde |
| `ontvangen`, `geweigerd` | De id's die bij SunArc op schijf staan, en de plek in de lijst van wat niet klopte. Die regels mag de integratie wissen. De rest stuurt ze opnieuw |

De integratie rekent de tijd sinds het laatste goede teken met haar eigen klok,
en wacht na elk antwoord minstens een seconde. Elke opdracht in het plan heeft:

- `entiteit`: alleen `climate.…` of `switch.…`;
- `gezet`: de `standen` en soms het doel (`doelC`) die SunArc het laatst zette.
  Een lege lijst betekent dat alleen het doel telt. Klopt dit niet met hoe het
  apparaat nu staat, dan heeft de bewoner iets veranderd;
- `doe`: de `stand` (`off`, `on`, `heat`, `heat_cool` of `auto`), een vast doel
  (`doelC`), of een ondergrens (`minstensC`: staat het doel hoger, dan blijft
  het zo). Zonder `stand` verandert alleen het doel;
- `vanafMs`: `null` is meteen bij uitval, anders de eindtijd van de bewoner;
- `waarom`: de reden, alleen voor uitleg;
- soms `buiten`: de opdracht telt pas als het buiten kouder is dan `onderC`. In
  `entiteit` staat waar de integratie dat meet, alleen `sensor.…` of `weather.…`.
  De temperatuur zelf staat er niet bij. Zonder `buiten` telt de opdracht altijd;
- alleen met `buiten` soms ook `anders`: wat er meteen gebeurt zolang het te warm
  is, alleen `off`;
- bij een hoofdverwarming `blijf`: altijd `true`. De integratie blijft dan
  proberen en op kou wachten. Zonder `blijf` probeert ze het een uur, kijkt ze
  één keer naar buiten en wacht ze niet. Zo is het altijd in een huis met een
  oude regeling.

Een regel in `meekijken` heeft een eigen `id`, de `soort` (`ingrijpen`,
`eindtijd`, `later`, `hervatten` of `niet-hervatten`), het moment (`opMs`), het
laatste goede teken (`laatstGoedMs`), de `reden`, het nummer van het `plan`, en
per opdracht wat er zou gebeuren (`uitkomst`) en hoe het apparaat echt stond. Dat
laatste is nodig, want tot de overstap stuurt de oude regeling de apparaten.

Wacht een airco op kou, dan is de `uitkomst` in de eerste regel `wacht`. Een
hoofdverwarming die niet bereikbaar is, staat daar als `onbereikbaar`. Gebeurt er
daarna iets mee, dan komt er een regel `later` met het moment. Daarin staat het
ook als de bewoner intussen iets veranderde. Komt er geen regel `later` voordat
SunArc verdergaat, dan is het niet koud genoeg geworden of bleef het apparaat
onbereikbaar. In een huis met een oude regeling staat er `niet-koud` als het niet
koud genoeg was, en wacht er niets. Bij een opdracht die van
buiten afhangt, staat `buiten`: de laatste meting in °C (`c`, of `null`) en
`waarom`. Dat is `koud` (10 minuten kouder), `meting-weg` (een uur geen meting),
`onbekend` (nooit een meting) of `wacht` (nog niet koud genoeg).

SunArc bewaart elke regel één keer, met alleen de bekende velden, en het bestand
wordt hooguit 5 MB.

## 5. Wat kan er misgaan?

| Situatie | Wat er gebeurt |
| --- | --- |
| SunArc of zijn computer valt uit | Na 15 minuten het terugplan. Een oude regeling neemt het daarna over |
| SunArc zit vast, maar de pagina werkt nog | Er komt geen nieuw besluit, dus er is geen goed teken van leven. Hetzelfde als hierboven |
| Een update van SunArc | Meestal binnen enkele minuten klaar. Er gebeurt niets |
| Home Assistant start opnieuw | Schakelen kan even niet. Daarna beginnen de 15 minuten opnieuw |
| Het netwerk tussen SunArc en Home Assistant valt weg | SunArc kan niets meer schakelen. Na 15 minuten voert de integratie het terugplan uit |
| Alleen de vraag van de integratie komt niet aan (sleutel of poort) | SunArc stopt na 5 minuten. Na 15 minuten voert de integratie het terugplan uit |
| De integratie werkt niet, bijvoorbeeld na een update | SunArc stopt na 5 minuten en voert na 15 minuten zelf het terugplan uit |
| Home Assistant valt helemaal uit | **Niemand kan iets schakelen.** Apparaten houden hun laatste stand |
| SunArc en de integratie vallen tegelijk uit, maar Home Assistant niet | Met een oude regeling neemt die het over. **Zonder oude regeling grijpt niemand in** |
| De stroom valt uit | Daarna geldt wat hierboven staat, afhankelijk van wat er terugkomt |

De twee vetgedrukte situaties lost dit ontwerp niet op. Daarvoor zou een los
kastje nodig zijn, of een beveiliging in het apparaat zelf. Een eigen maximum
op een thermostaat of airco blijft daarom verstandig.

## 6. Eerst alleen meekijken

Zo was het van 0.265.0 tot 0.332.0. Tot de overstap doet het vangnet alles behalve schakelen:

- *SunArc regelt* is zichtbaar, maar staat vast op uit. Wie hem aanzet, krijgt
  een foutmelding. SunArc leest hem nog niet en een oude regeling wordt nog
  niet aangepast.
- De integratie rekent met dezelfde tijden en hetzelfde plan als later. Ze
  bewaart wanneer ze **zou** ingrijpen, met welke opdrachten, en welke ze zou
  overslaan omdat de bewoner iets veranderde.
- Is SunArc er weer, dan haalt hij dat op en bewaart hij het in
  `vangnet.ndjson`, apart van de logboeken van de wintertest. De regeling leest
  dat bestand niet.
- Er komen nog geen meldingen. Na de overstap komt er een melding in Home
  Assistant en op de telefoon, als er een telefoon is gekozen. Daarin staat wat
  er teruggezet is en wat niet lukte.

Een vaste waarde in de code houdt uitvoeren dicht, en een test bewijst dat er
geen enkele opdracht uitgaat. Die waarde gaat pas open met een eigen besluit,
samen met echt regelen. Tot die tijd is er ook geen code die een opdracht kan
sturen.

## 7. Bouwen en testen

Elke stap is een eigen versie. Na elke stap wordt het huis nagekeken.

1. **Het verbinden herstellen** (0.263.2, apart en vóór het vangnet).
2. **Het terugplan en het teken van leven in SunArc** (0.264.0). Het plan is een zuivere
   berekening. De tests doorlopen alle soorten uit de tabel, vakantie, de
   hoofdverwarming die uit stond, de keuze van de buitenmeting, en een wijziging
   door de bewoner.
3. **Het vangnet in de integratie, dat alleen meekijkt** (0.265.0, integratie
   2.1.0). De regels hebben eigen tests, zonder Home Assistant: uitval,
   vastzitten, een herstart halverwege, een verkeerde sleutel, een onbereikbaar
   apparaat, een verboden opdracht, hervatten met het maximum van twee keer, en
   een airco die op kou wacht.
   In een echte Home Assistant in de CI: starten zonder SunArc, pas beginnen als
   Home Assistant gestart is, de schakelaar die uit blijft, opruimen, en een
   hele uitval zonder één opdracht.
4. **Samen testen** met een nagebootst huis: SunArc echt stoppen, de integratie
   echt uitzetten en het netwerk echt verbreken. Uit de opgeslagen gegevens moet
   blijken dat nooit twee partijen tegelijk zouden sturen.
5. **Meedraaien in het huis,** minstens vier weken. De wintertest wordt niet
   expres onderbroken: gewone uitval geeft genoeg gegevens.
6. **Vóór de overstap:** de uitkomsten bekijken, de oude regeling aanpassen (met
   een kopie en na akkoord), en één keer oefenen terwijl er iemand thuis is.

**Klaar voor de overstap** als:

- elke stilte langer dan 15 minuten precies één keer is gezien, en er nooit
  zonder reden zou zijn ingegrepen;
- elk apparaat dat SunArc schakelt in het plan staat;
- een wijziging van de bewoner in geen enkel geval zou zijn overschreven;
- de oefening goed ging, ook terug naar de oude regeling en weer naar SunArc.

## 8. Wat afviel

- **Een automatisering in Home Assistant.** Die is minder gevoelig voor updates,
  maar elk huis moet hem zelf instellen, iemand kan hem per ongeluk veranderen,
  en SunArc moet er elke minuut voor schrijven.
- **Een dodemansknop in SunArc zelf.** Die valt mee uit.
- **Een tweede dienst op dezelfde computer.** Die valt mee uit als de computer,
  de schijf of het netwerk uitvalt.
- **Alles laten staan.** Een airco blijft dan koelen, en een verwarming die net
  uit stond, blijft uit.
- **Na 10 minuten ingrijpen.** SunArc is dan vaak zelf nog aan het herstellen.

## 9. Bij het uitwerken toegevoegd

Deze zes punten zijn bij het uitwerken bedacht, en goedgekeurd op 29 november
2026:

1. Een hoofdverwarming die SunArc had uitgezet, gaat bij uitval **weer aan**, ook
   als dat een airco is (daar alleen met een verwarmingsdoel en buiten onder
   16°). Bij vakantie gaat hij naar het vakantiedoel. Hoe dat buiten wordt
   gemeten, is later gekozen (hoofdstuk 3).
2. Elektrische verwarming gaat alleen naar het nachtdoel als het huis een andere
   hoofdverwarming heeft.
3. SunArc stopt zelf na 5 minuten zonder contact met de integratie.
4. Een automatische opdracht voor klimaat wacht op bevestiging van het plan. Met
   de hand wacht niet.
5. Een kachel, boiler, pomp of onbekend apparaat op een stekker gaat nooit
   vanzelf aan.
6. Tot de overstap zijn er geen meldingen, alleen het bestand.

## 10. Vóór de overstap

De zes punten die hier stonden, koos Ricardo op 30 november 2026. Ze staan nu in
hoofdstuk 3 en bij [363]. Tot de overstap schakelt het vangnet niets. Dit moet
eerst nog gebeuren:

1. **`migration.legacyExplanation` blijft staan zolang de oude regeling nog als
   terugval dient.** Daaraan herkent SunArc een huis met een oude regeling. Het
   blok is bedoeld om bij de overstap weg te gaan. Gebeurt dat te vroeg, dan kan
   het vangnet op kou wachten en een airco aanzetten terwijl de oude regeling
   stuurt. **Laat het blok staan, of maak eerst een aparte instelling.**
2. **Andere automatiseringen ziet SunArc niet.** Vraag de bewoner bij de overstap
   of er nog iets anders stuurt, en stel dat dan in.
3. **Kent SunArc de buitenmeting niet,** en hangt een airco daarvan af, dan telt
   het teken voor het hele huis niet. Dat kan als Home Assistant de lijst met
   entiteiten niet geeft. Na de overstap zou het vangnet dan ingrijpen.
4. **Een kamer zonder bekende hoofdverwarming** maakt het teken voor het hele huis
   ongeldig. Die kamer moet dan buiten de regeling vallen.
5. **Na een lange stilte** begint de boekhouding van SunArc leeg. Wat hij eerder
   zette, staat dan niet meer in het plan.
6. **Gebouwd in 0.332.0** ([451]): zelf stoppen na 5 minuten, wachten op de
   bevestiging van het plan, zelf terugzetten na 15 minuten, het uitvoeren in de
   integratie, en de meldingen.
7. **De 6 uur van een meter die hangt** nakijken met wat het meekijken oplevert,
   want die keuze steunt op maar twee huizen.

[7]: ../DECISIONS.md#7-een-fout-hoort-luid-te-falen
[18]: ../DECISIONS.md#18-een-bewaking-tegen-vastlopen
[15]: ../DECISIONS.md#15-schaduwmodus-schrijft-niet-structureel
[53]: ../DECISIONS.md#53-de-nas-is-de-primaire-omgeving-de-add-on-wacht-tot-stap-b
[64]: ../DECISIONS.md#64-echt-schakelen-pas-met-een-complete-winter-en-alle-functies
[74]: ../DECISIONS.md#74-wie-zelf-ingrijpt-wordt-herkend-en-met-rust-gelaten
[309]: ../DECISIONS.md#309-de-deuren-van-de-add-on-ook-op-een-eigen-server-hemsdeuren
[451]: ../DECISIONS.md#451-sunarc-regelt-per-kamer-met-een-vangnet-in-home-assistant
[363]: ../DECISIONS.md#363-de-weg-terug-één-schakelaar-een-terugplan-en-een-dodemansknop-in-de-integratie
[312]: ../DECISIONS.md#312-de-wintertest-is-van-dit-huis-een-nieuw-huis-leert-kijkt-mee-en-regelt-als-de-bewoner-dat-kiest
