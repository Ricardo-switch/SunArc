# De weg terug en de dodemansknop

Ontwerp van 29 november 2026, op die dag goedgekeurd met de acht keuzes en de zes
punten uit hoofdstuk 8. **Nog niet gebouwd.** Het besluit is [363]; bij verschil
geldt het besluit.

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
| **Airco als hoofdverwarming** | Hetzelfde als hij verwarmde, of als er een verwarmingsdoel was en het buiten kouder was dan 16°. Koelde hij, dan gaat hij uit |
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

### Vaste grenzen

- **De bewoner wint altijd.** Wijkt de stand af van wat SunArc het laatst zette,
  dan blijft het apparaat zoals het is ([74]). Dat geldt ook als de afwijking
  ontstond terwijl SunArc al uit was.
- **De integratie kan bijna niets:** alleen deze opdrachten, en alleen op
  entiteiten uit het plan. Dat zijn een klimaatapparaat uitzetten of laten
  verwarmen, een temperatuur kiezen binnen het bereik van het apparaat, en een
  schakelaar aan- of uitzetten. Al het andere weigert ze, ook als het in het plan
  staat.
- **Niet bereikbaar?** Dan probeert ze het een uur lang opnieuw, en kijkt ze
  steeds eerst of de bewoner intussen iets veranderde. Lukt het niet, dan staat
  dat in de melding.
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

## 4. Wat kan er misgaan?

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

## 5. Eerst alleen meekijken

Tot de overstap doet het vangnet alles behalve schakelen:

- *SunArc regelt* is zichtbaar, maar staat vast op uit. SunArc leest hem nog
  niet en een oude regeling wordt nog niet aangepast.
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
samen met echt regelen.

## 6. Bouwen en testen

Elke stap is een eigen versie. Na elke stap wordt het huis nagekeken.

1. **Het verbinden herstellen** (0.263.2, apart en vóór het vangnet).
2. **Het terugplan en het teken van leven in SunArc.** Het plan is een zuivere
   berekening. De tests doorlopen alle soorten uit de tabel, vakantie, de
   hoofdverwarming die uit stond, en een wijziging door de bewoner.
3. **Het vangnet in de integratie, dat alleen meekijkt.** De tests draaien in
   een echte Home Assistant in de CI: uitval, vastzitten, een herstart
   halverwege, een verkeerde sleutel, een onbereikbaar apparaat, een verboden
   opdracht, en hervatten met het maximum van twee keer.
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

## 7. Wat afviel

- **Een automatisering in Home Assistant.** Die is minder gevoelig voor updates,
  maar elk huis moet hem zelf instellen, iemand kan hem per ongeluk veranderen,
  en SunArc moet er elke minuut voor schrijven.
- **Een dodemansknop in SunArc zelf.** Die valt mee uit.
- **Een tweede dienst op dezelfde computer.** Die valt mee uit als de computer,
  de schijf of het netwerk uitvalt.
- **Alles laten staan.** Een airco blijft dan koelen, en een verwarming die net
  uit stond, blijft uit.
- **Na 10 minuten ingrijpen.** SunArc is dan vaak zelf nog aan het herstellen.

## 8. Bij het uitwerken toegevoegd

Deze zes punten zijn bij het uitwerken bedacht, en goedgekeurd op 29 november
2026:

1. Een hoofdverwarming die SunArc had uitgezet, gaat bij uitval **weer aan**, ook
   als dat een airco is (daar alleen met een verwarmingsdoel en buiten onder
   16°). Bij vakantie gaat hij naar het vakantiedoel.
2. Elektrische verwarming gaat alleen naar het nachtdoel als het huis een andere
   hoofdverwarming heeft.
3. SunArc stopt zelf na 5 minuten zonder contact met de integratie.
4. Een automatische opdracht voor klimaat wacht op bevestiging van het plan. Met
   de hand wacht niet.
5. Een kachel, boiler, pomp of onbekend apparaat op een stekker gaat nooit
   vanzelf aan.
6. Tot de overstap zijn er geen meldingen, alleen het bestand.

[7]: ../DECISIONS.md#7-een-fout-hoort-luid-te-falen
[18]: ../DECISIONS.md#18-een-bewaking-tegen-vastlopen
[15]: ../DECISIONS.md#15-schaduwmodus-schrijft-niet-structureel
[53]: ../DECISIONS.md#53-de-nas-is-de-primaire-omgeving-de-add-on-wacht-tot-stap-b
[64]: ../DECISIONS.md#64-echt-schakelen-pas-met-een-complete-winter-en-alle-functies
[74]: ../DECISIONS.md#74-wie-zelf-ingrijpt-wordt-herkend-en-met-rust-gelaten
[309]: ../DECISIONS.md#309-de-deuren-van-de-add-on-ook-op-een-eigen-server-hemsdeuren
[363]: ../DECISIONS.md#363-de-weg-terug-één-schakelaar-een-terugplan-en-een-dodemansknop-in-de-integratie
[312]: ../DECISIONS.md#312-de-wintertest-is-van-dit-huis-een-nieuw-huis-leert-kijkt-mee-en-regelt-als-de-bewoner-dat-kiest
