# Wat is er nieuw · What is new

## 0.334.0

*2 januari 2027 · 0.179.0 – 0.334.0*

**Nieuw**

- Dagdelen kunnen nu ook op het halve uur beginnen, zoals voorverwarmen om 06:30. De balk geeft de ochtend meer ruimte, zodat je de tijden makkelijker verzet
- Je kiest per kamer of het voorverwarmen met alleen de cv gaat, of met de airco erbij. Alleen de cv is de standaard: de airco blijft dan stil tot de dag begint
- In het voorbeeldhuis regelt SunArc nu zelf. In de woonkamer en op zolder staat Automatisch regelen aan, en in de badkamer zet je het zelf aan om te zien hoe het werkt
- Bij Klimaat, Meten en regeling, vul je in wat een airco hoogstens vraagt. Heb je het typeplaatje niet, dan kies je de grootte. SunArc gebruikt dat voor je hoofdzekering, alleen als hij aangaat. Wat hij meestal vraagt, leert SunArc zelf als de airco zijn verbruik doorgeeft
- Een airco meet vaak warmer dan het in de kamer is, en stopt dan te vroeg. SunArc leert hoeveel dat scheelt en zet hem bij verwarmen zoveel hoger. Je ziet dat bij Meten en regeling en kunt het zelf aanpassen. Regelt de airco al op de sensor in de kamer, dan verandert er niets
- Automatisch regelen staat nu bovenaan bij Klimaat, met een schakelaar per kamer. Je ziet meteen wat SunArc doet, welke kamer er klaar voor is en hoeveel dagen er nog gemeten wordt. Dezelfde schakelaar staat op de bladzijde van elke kamer. Eerst heette dit Wie regelt
- SunArc kan je verwarming en airco nu zelf regelen, per kamer. Bij Klimaat › Wie regelt zie je welke kamer er klaar voor is en wat er nog mist. Alles staat uit tot jij het aanzet, en stoppen kan altijd
- Een vangnet in Home Assistant: valt SunArc uit, dan staan de kamers die het regelt na 15 minuten terug zoals ze stonden, en krijg je een melding. Je test het vangnet eerst, met één tik. Hiervoor werk je de integratie bij naar 2.3.0
- Extra warm: een kamer op vaste tijden warmer, zoals een badkamer rond het douchen. Kies bij Klimaat › Dagdelen hoe laat, welke dagen en hoe warm
- Heb je een verwarmde ruimte buiten, zoals een schuur of tuinhuis? Het blad zegt hoeveel stroom de verwarming vraagt: ongeveer als hij uit is, en gemeten als hij aan is. Is het nu te veel voor je hoofdzekering, dan zie je dat voordat je hem aanzet
- Haal een geplande taak weg met een gewone zin, zoals "haal de taak van de verwarming weg". De assistent zegt wat er weg is, vraagt welke je bedoelt als het er meer zijn, en "doe maar terug" zet hem weer klaar
- Meet een verbruiksmeter je elektrische verwarming? Koppel hem bij Klimaat › Meten en regeling. Je ziet dan wat hij nu vraagt, en SunArc leert zelf hoeveel hij vraagt als hij aan is
- Vraag de assistent wat er brandt, of de screens dicht zijn, hoe warm het in een kamer is, hoe koud het gisteren buiten was, of wanneer de zon ondergaat
- De assistent past aan wat gepland staat, met een gewone zin. Zeg na de verwarming "het moet tot 00:00", of na een lamp "verander de tijd naar 17:00". Staan er meer klaar, dan vraagt hij welke, en "doe maar terug" zet het terug
- Vraag waarom iets gebeurde. "Waarom sloeg de verwarming vannacht aan?" geeft de tijd, hoe warm het was en wat SunArc zou doen of deed, met de reden. Ook hoe lang de airco gisteren draaide, of hoeveel stroom de droger vorige week gebruikte
- De assistent kent de hele handleiding, ook via Home Assistant. Vraag hoe iets werkt of waar je het instelt, en je krijgt het stuk met een knop erheen
- De assistent kent zichzelf. Vraag welke versie je hebt, wat er nieuw is, welke meldingen er zijn, of hoe je hoofdzekering en de nacht zijn ingesteld
- De handleiding is een eigen pagina, met alles wat SunArc doet en hoe je het instelt. Je vindt hem in de zijbalk van de tablet en in het menu op de telefoon, en je kunt erin zoeken
- Misschien bedoel je dit? Typ je iets bij Meld een probleem, dan laat SunArc meteen het stuk uit de handleiding zien dat erbij past. Vaak kan het al
- De zijbalk op de tablet schuift open met een tik of een veeg. Je ziet dan per pagina wat er nu speelt, en je springt meteen naar je instellingen
- Praten met je huis stel je in stap voor stap in: waar de stem vandaan komt, wat je daarvoor nodig hebt, welke stem, en proberen of het werkt
- Geef een apparaat een eigen naam met het potlood op zijn kaart
- Ontbreekt SunArc Link nog in Home Assistant, dan zegt de bel het, met waarom je hem nodig hebt en een knop om hem toe te voegen. Later kan ook: dan vraagt SunArc het over een week weer
- SunArc Link heeft een eigen logo, zodat je hem in Home Assistant niet verwart met de app
- Bij Instellingen › App en bewoners › Versie staat ook welke versie van SunArc Link er draait, en of hij werkt
- SunArc op je telefoon met een eigen icoon, zonder Home Assistant eromheen. Zet het klaar bij Instellingen › App en bewoners: het kan met Nabu Casa, met Tailscale of met een eigen adres, en SunArc ziet zelf wat er nog mist
- Iemand toevoegen gaat in vier stappen: wie het is, wat het wordt, waaraan het huis ziet dat diegene thuis is, en een code voor de telefoon
- Het geluid van de bel kies je nu in het blad met meldingen zelf: tik op de luidspreker voor aan of uit, welk geluid, hoe hard en stil in de nacht
- De bel kan ook op je telefoon klinken, zolang SunArc daar openstaat
- Leg bij Je huis een foto van je plattegrond onder je tekening: zet vier punten op de hoeken van je huis en trek de kamers over
- Vraag de assistent naar een andere periode, zoals hoeveel stroom er vorige maand gebruikt is. Het kan met gisteren, een week, een maand of een jaar, en ook voor gas, zon, teruglevering en kosten
- Op de telefoon staat de datum nu onder de klok. Tik op de klok voor je dag: de week, de zon, en je afspraken, afval en herinneringen van deze en volgende week
- Wie woont hier? bij Inrichten laat alle profielen uit Home Assistant zien. Per profiel kies je bewoner, scherm of gast, met een telefoon en een wand ernaast die laten zien wat dat doet
- Bij de eerste keer inloggen kies je zelf of je op bezoek bent, of dat dit een tablet aan de wand is. Woon je hier, dan zie je aan wie je dat vraagt
- Verstond de assistent je zin verkeerd? Tik op je zin, verbeter hem en stuur hem opnieuw
- Verstond hij alleen de ruimte niet, dan vraagt hij welke je bedoelt
- Vraag de assistent hoeveel stroom het huis nu verbruikt
- Op de telefoon zit er een menu links bovenin, met je instellingen, de hulp, Meld een probleem en Naar Home Assistant bij elkaar. Naar rechts vegen opent het ook
- Een tuinhuis, tuinkamer, schuur of garage met een eigen kachel verwarm je tot een tijd die je zelf kiest, los van het dagdeel van het huis
- Klaar om: kies hoe warm en hoe laat, en SunArc zet de verwarming buiten op tijd aan. Het staat dan tussen je taken en op de dagboog bij Vast en gepland. Je krijgt een melding als die aangaat, en een kwartier voor het eind nog een, met Nog een uur en Nu uit
- Zo'n ruimte staat op Vandaag onder Buiten, op dagen dat er iets gebeurt. Bij Klimaat kies je altijd of nooit
- Zeg het tegen de assistent: ik wil om acht uur in de schuur werken, of: maak de tuinkamer om acht uur 19 graden. Hij zegt wanneer de verwarming aangaat
- Je huis tekenen gaat stap voor stap: de straat, de buitenkant, de kamers en het erf, met één vraag per keer. Later verder kan ook
- Je kiest bij het tekenen uit de kamers van Home Assistant, ook als er nog geen apparaat in zit
- Vindt SunArc je huis niet bij OpenStreetMap, dan komt de kaart in Nederland van de overheid (PDOK)
- CO2 staat in de kamer, bij de meter en in de assistent. De bel meldt het als een kamer een kwartier lang boven 1200 ppm zit, niet in de nacht
- Meer dan één deurbel, elk met zijn eigen camera
- De bel voor meldingen kan een geluid maken: kies het per scherm bij Instellingen › Extra's. Het staat uit tot je het aanzet
- Het voorbeeldhuis is helemaal gevuld: met een verleden, kamers die reageren op wat je doet, en twaalf dingen om te proberen
- Eufy: live beeld van de deurbel en de camera's, als video
- Eufy: een persoon, dier of voertuig telt als melding van de camera
- Sluipverbruik: een nacht waarin de auto laadde, ziet SunArc zelf aan de laadpaal. Dat deel staat grijs in de staaf, en je krijgt er geen vraag of melding over
- Vandaag: de zonnepanelen liggen op het dak van het kleine huis, voller naarmate ze meer geven
- Meld een probleem: wie op beta meldt, hoort het als het op beta staat, wie op main meldt als het op main staat. Staat het klaar op beta, dan zegt main dat het in de volgende versie komt
- Vandaag op de telefoon: de kop zegt hoeveel zon er op het gekozen moment is
- Bij een kamer tussen verwarmde kamers zegt de uitleg waarom hij bijna niet afkoelt
- Vandaag: vooruit kijken rekent met het apparaat dat de kamer echt verwarmt, zoals de cv, en niet met een airco die alleen helpt
- SunArc leert hoe snel de cv verwarmt uit de ochtenden in het voorverwarmen, als de airco uit is
- Klimaat: Koelen van het net zegt meteen boven welke temperatuur, zoals Boven 27°
- In een huis zonder zonnepanelen zegt witgoed op tijd in plaats van op zon: SunArc start hem zo dat hij klaar is op de tijd die je kiest
- Een wasmachine, droger of vaatwasser start op zon via elke koppeling: Home Connect, SmartThings, LocalThings, LG ThinQ en Miele, elk op zijn eigen manier
- De kaart noemt de knop op de machine, zoals Remote Start of Smart Control, en het blad zegt hoe SunArc hem start
- Vandaag heeft bij de open kamer een schaal met graden, en een stip bij de laagste en hoogste stand van de dag
- Rechts bij Vandaag staat hoe snel de kamer zakt zonder verwarming, per uur, naast wat de verwarming en de zon doen
- Een screen, rolluik of rolgordijn bij Apparaten heeft een schuif die rechtop staat: open boven, dicht onder. Een gordijn schuift opzij
- SunArc vindt een wasmachine of droger van Samsung ook via LocalThings
- De zon op Thuis staat pas in de tekening als hij op is. Daarvoor zie je alleen de boog met de tijd van opkomst
- Het licht van de zon valt op de kant van het huis die in de zon ligt, zwakker vlak na opkomst en voor ondergang
- Je meldingen staan in het blad Meld een probleem: op de wand naast het formulier, op de telefoon als tweede deel. Wat opgelost is, vraagt of het nu werkt
- Werkt nu zet een zin op je klembord om in je issue te plakken; dan gaat het issue op GitHub dicht. Werkt nog niet opent het weer
- Een reactie op je melding op GitHub staat erbij, ook bij een vraag of een idee. De app kijkt een paar keer per dag, alleen lezen, en dat kun je uitzetten
- Op de telefoon staat Meld een probleem op Thuis naast de bel, met een geel getal als er iets te testen is
- SunArc beta zegt dat hij de beta is: een klein label beta bij het logo, beta achter het versienummer, en SunArc beta in de zijbalk van Home Assistant
- Vandaag: een kamer met alleen een meter, zoals de hal, staat er ook bij, als lint en in het kleine huis. SunArc kijkt er mee en regelt er niets
- Vandaag: verwarmt een kamer met een cv die SunArc niet ziet, dan leert SunArc wanneer dat gewoonlijk zo is. Vooruit staat dan Verwarming aan, zoals gewoonlijk
- Vandaag: elke kamer is een lint in de kleur van zijn temperatuur, van vandaag 06:00 tot morgen 09:00. Sleep over de linten om terug te kijken of vooruit, ook met een vinger. Gisteren, Vandaag en Morgen zetten de tijd op zijn plek
- Vandaag: vooruit staat hoe warm elke kamer wordt als SunArc zou doen wat je comfort vraagt, en wanneer de cv of de airco dan aan zou gaan. Gestippeld ernaast: hoe het zonder zou lopen
- Vandaag: rechts een klein huis met elke kamer in zijn kleur, en het verhaal van de kamer die je kiest. Hoe lang hij warmte vasthoudt, wat het apparaat per uur doet, wat de zon doet en wat er komt
- Apparaten: een nieuwe soort Sensoren. Raam- en deursensoren, bewegingssensoren, rookmelders en losse kamermeters, elk met wat hij meet en waar hij zit. Alleen echte apparaten, geen sensoren die Home Assistant zelf uitrekent
- Je huis: sleep een raam- of deursensor op zijn deur of raam, dan klikt hij daar vast. Staat een deur of raam naar buiten open, dan telt dat kwartier niet mee bij het leren
- Je huis: een lampgroep staat als één lamp, met het aantal lampen erbij. Tik hem aan en kies Elke lamp apart als je elke lamp een eigen plek wilt geven
- Bewoners: bij Iemand toevoegen › Een scherm staan de accounts uit Home Assistant die SunArc nog niet kent. Kies er een en het is meteen een scherm; log daarmee in op de tablet
- Bewoners: bij Iemand toevoegen staat nu ook Een scherm, met de code en wat je op de tablet doet
- Bewoners: kwam een tablet als gast binnen, dan maakt de hoofdgebruiker er bij die gast een scherm van
- Je huis: trek je bij Vorm een buitenmuur naar binnen, dan vraagt SunArc of het dak daar uitsteekt. Zo niet, dan wordt het dak ook korter
- Je huis: een plat stuk van de 3D-kaart kan een uitbouw zijn, met de diepte zelf in te stellen. De kaart ziet alleen wat buiten het dak uitsteekt
- Je huis: bij een trap kies je wat eronder zit: een trapkast, een meterkast of een kamer
- Je huis: een kamer die je al hebt, kan een zone worden van de kamer ernaast, met zijn apparaten
- Comfort per dagdeel zet je op de telefoon ook met − en +, een halve graad per tik
- De balk onderaan de telefoon zet onder elk icoontje een woord
- Over deze app noemt wat SunArc van anderen gebruikt, elk met zijn licentie. Twee voorstappen van het wekwoord haalt SunArc bij de eerste start zelf op bij openWakeWord; ze gaan niet meer mee
- Klimaat › Verwarming kent zes soorten, ook hybride en elektrisch, en vraagt per soort alleen wat erbij hoort. Erbij staat wat SunArc ermee doet
- Helpen bij de cv heet Helpen bij de verwarming, en rekent met de soort: gas, een warmtenet per GJ, of stroom. Bij een hybride alleen gas onder zijn omslag
- Het voorbeeldhuis staat op vandaag, in het seizoen van nu, en begint om 13:00. De balk onderaan blijft: door de dag schuiven, zomer of winter, en het weer
- Een nieuwe rondleiding: ook de strook op Thuis, de stand, Met de hand, het zoekveld en hoe je een probleem meldt. Wie de oude zag, krijgt hem één keer opnieuw
- Wie van 0.178.2 komt, ziet één keer een blad met wat er sinds de winter veel beter werd, en kiest daar de rondleiding
- Ramen en deuren met een sensor staan in hun kamer, open of dicht en sinds wanneer. Staat er een open, dan zegt Thuis het boven het huis, en na een half uur staat hij bij Te doen
- Gordijnen, rolluiken en rolgordijnen hebben hun eigen tekening. Een gordijn sleep je opzij, en per gordijn kies je of het naar twee kanten opengaat of naar links of rechts
- Bij Apparaten opent de naam van een screen of gordijn een blad met waar hij hangt en de soort, als Home Assistant die verkeerd heeft
- Weergave › Huis blijft gedraaid: het huis op Thuis blijft staan zoals je het draaide, in plaats van na 20 seconden terug
- Bovenaan Te doen staat wat nu moet: lege batterijen, filters die schoon moeten en het afval; het gaat vanzelf weg als het in orde is
- Klaarzetten › De assistent in huis heeft één knop, Stem klaarzetten. Die opent in Home Assistant de add-on die aan de beurt is, en SunArc kijkt mee: wat Home Assistant vindt, bevestigt hij meteen, en aan het eind maakt hij de spraakassistent
- Heb je al een eigen spraakassistent die in huis verstaat, dan telt die. SunArc kiest hem in plaats van een tweede te maken, en Whisper telt ook onder een andere naam
- Koppelen met Home Assistant is de eerste stap van Inrichten, meteen na Welkom. Je ziet wat je erbij krijgt, en dat Home Assistant één keer opnieuw start; daarna volg je de stappen tot hij terug is, met een vinkje of wat er misging
- Staat er een nieuwe versie van de koppeling klaar, of is hij nog niet toegevoegd, dan zegt de bel het, met dezelfde knop
- Kerst in het huis, op 24, 25 en 26 december: de boom wordt een versierde kerstboom met ballen, lichtjes en een ster, en de kerstman vliegt met zijn rendieren langs de zonneboog. Hij vliegt één keer over als het scherm aangaat, of als je op de slee tikt; met Minder beweging staat hij stil
- De lichtjes langs de goot zijn weg. Kerst duurt nu drie dagen, niet meer van 6 december tot 6 januari; Oud en Nieuw blijft zoals het was
- Thuis tekent een serre als een overkapping met een glazen dak: het dak loopt schuin van het huis af, glasplaten met profielen en een goot. De zijkanten zijn dicht, voorin een rij glazen deuren met een dichte rand eromheen
- Je huis, Erf: een schuur of garage op het erf krijgt een dak naar keuze: zadeldak, schilddak, lessenaar of plat, en de nok draaien. Thuis tekent dat dak
- Thuis noemt de zone van een kamer: wordt de keuken in de woonkamer ook verwarmd, dan staat er De woonkamer en de keuken worden verwarmd, met de temperatuur van elk. In Wat SunArc doet staat een zone als eigen regel onder haar kamer
- Zet je een radiatorknop met de hand hoger terwijl de cv niet brandt, dan zegt Thuis dat die kamer op de cv wacht, en waarom
- Je huis, Erf: een serre of berging tegen het huis vraagt of hij bij het huis hoort. Met Ja wordt hij bij Vorm een deel van het huis (een serre van glas), met zijn naam bij Etages en kamers, en Thuis tekent hem mee
- Je huis, Erf: een buitenunit kan ook op het huis, de garage of een laag deel. Thuis zet hem op het platte dak of aan de muur
- Bij elke lamp staat wat voor lamp het is: bij Je huis › Apparaten ook bij een losse lamp, en op Thuis in het blad van de lamp, met een link om het te kiezen
- Je huis: de kaart noemt niets meer. Een laag deel aan het huis heet Laag deel tot je bij Etages en kamers zegt wat erin zit, en een los gebouw op het erf heet Wat is dit? tot je bij Erf kiest
- Je huis: een garage of schuur die eerder alleen de kaart zo noemde, vraagt één keer om het zelf te kiezen
- Je huis, Vorm: alleen nog de buitenkant. Van de kaart is het huis één omtrek, met een stippellijn waar het dak lager wordt. Trek je een deel op maat, dan staat er aangepast bij, met Terug naar de kaart
- Je huis, Dak: per deel het dak en de hoogte (één laag of zo hoog als het huis), en of het een gewoon deel is, van glas (een serre) of open (een carport aan het huis)
- Je huis, Etages en kamers: wat in een deel zit, noem je hier. Eerst de kamers uit Home Assistant, dan Garage, Aanbouw en Washok, of een eigen naam. Heet een ruimte Garage, dan wordt dat deel een garage
- Je huis, Erf: een los gebouw is een schuur, carport, garage of iets anders
- Je huis: wat je eerder bij Vorm een naam gaf, vraagt één keer om het opnieuw te noemen bij Etages en kamers
- Je huis, Etages en kamers: waar het huis overgaat in een uitbouw of garage, staat een stippellijn. Zo teken je makkelijker langs de delen van het gebouw
- Je huis, Vorm: mist er iets, zoals een garage, carport of uitbouw? Teken een vak naast het huis en zeg wat het is: een ruimte uit Home Assistant, een andere naam of een eigen naam. Het wordt een eigen gebouw op de begane grond, met die ruimte erin. Een grijs gebouw van de kaart aantikken geeft dezelfde vraag
- Je huis, Vorm: een gebouw naast het huis verplaats je door het aan te tikken en te slepen. Wat erin getekend is, schuift mee
- Je huis: is er nog niets, dan kies je eerst hoe je begint: Van de kaart, Standaardhuis of Zelf tekenen. Van de kaart zoekt meteen en gebruikt wat hij vindt
- Je huis, Erf: een schuur, carport of garage op het erf versleep je met een vinger, ook achterin of buiten de grens. Met de stippen trek je de maat
- Je huis, Etages en kamers: een zone teken je als vak. Bij Wat is dit? kies je Kamer of Zone. Een zone hoort bij de kamer ernaast, met een stippellijn ertussen. Een andere muur tik je aan voor muur of stippellijn
- Je huis, Apparaten: elke lamp van een lampgroep staat zelf in de tekening, met een eigen plek en een soort (plafonnière, plafondspot, staande lamp of wandlamp). Aan en uit blijft bij de hele groep
- Apparaten › Auto en laden: een tik op de kaart van de auto opent de pagina Auto, Instellen opent het blad; de kaart zegt wat de auto doet en sinds wanneer, met de laadgrens als streepje, het bereik en de laadgrens
- Apparaten: een eigen soort Zonwering na Licht, met per screen of zonnescherm het raam, de stand en de knoppen Open, Stop en Dicht (bij een zonnescherm Uitvouwen en Inklappen), en een schuif als het scherm zijn stand terugmeldt
- Energie › Aansluiting: een eigen pagina met je drukste momenten op de aansluiting: per dag de hoogste stroom op de drukste fase over 30 dagen, per maand over een jaar, wanneer de pieken vallen en je hoogste piek ooit
- Thuis: de kaart Aansluiting opent zijn blad over de kolom kaarten, met Hele pagina naar de nieuwe pagina
- Thuis: de kaart Sluipverbruik opent een blad met vannacht als lijn van 22:00 tot 07:00, de laatste nachten en Hele pagina
- De tab Opbrengst heet Energie en heeft de bliksem; Apparaten heeft een eigen icoon (een lamp en een wasmachine)
- Energie: heeft je huis een auto, dan staat er een kaart naar de pagina Auto, met hoe vol hij is en de laadbeurten van de week
- Auto: staat de lading van de auto er al langer dan een uur, dan zie je wanneer hij gemeten is
- Auto: met de kilometerstand van de auto staat bij het bereik voor hoeveel dagen rijden het genoeg is
- Auto: zit de kabel erin maar wacht de laadpaal op een pasje of de app, dan staat dat er
- Auto: heeft de laadpaal geen verbinding, dan staat dat bij de laadpaal, en na een uur komt er een melding
- Auto: bij een Zaptec met een Sense staat wat er per fase nu mag; laden met de hand en het advies gaan daar nooit boven
- Auto: bij Laadbeurten staat wat de laadpaal vorige maand en deze maand gaf, uit zijn meterstand
- Apparaat toevoegen: een nieuwe wasmachine, droger of vaatwasser kun je nu een kamer geven of verbergen, ook zonder hem op zon te zetten. Daarna telt hij niet meer mee bij Nieuw gevonden. Wat je verbergt, haal je terug bij Verborgen
- Je huis: staat je getekende huis gedraaid, dan kun je het nu draaien. Het dak en Buiten draaien mee. Je kiest of je kamers blijven staan of meedraaien, en ziet eerst van allebei een voorbeeld
- Je huis: een schuurtje van de kaart dat op je erf staat, komt er vanzelf bij, ook achterin. In 3D is het een houten schuurtje. Het erf moet dan wel uit het kadaster bekend zijn
- Je huis: een overkapping is nu een eigen plek buiten, met een dak op palen. Je kiest een overkapping, veranda of pergola, plat of schuin, tegen het huis of los in de tuin, en hoe hoog hij is
- Je huis en Thuis: in 3D zie je het dak, de palen en de lampen eronder. Een lamp die brandt, heeft zijn eigen kleur
- Je huis: kent Home Assistant je overkapping niet, dan maak je er een van een vak buiten. Bij Kamers beheren kies je nu ook wat voor plek buiten iets is
- Je huis: in Nederland komt je erf uit het kadaster als je perceel recht langs je huis ligt. Anders blijft het erf geschat. Kies bij Vorm eerst Kijk wat de kaarten vinden, en kies daar een kaart
- Je huis: heb je buiten al getekend, dan vraagt SunArc één keer of je het kadaster wilt gebruiken. Wat je buiten die grens tekende, valt dan weg. Bij Rond het huis kun je later iets anders kiezen
- Je huis: bij Dak kies je wat er onder het dak is: een zolder met kamers, een lage vliering, of niets. Bij een vliering of niets zie je je huis van opzij. Staat er een dakkapel op, dan blijft de plattegrond in beeld
- Je huis: bij een vliering kies je de kamer met het luik en stel je de hoogte in de nok in. Kent de 3D-kaart je dak, dan komt de hoogte daarvandaan. Een apparaat kan op de vliering staan, zoals een omvormer
- Je huis: kies je Zolder, dan kun je meteen een zolder als nieuwe etage toevoegen
- Je huis: je kamers volgen Home Assistant. Een nieuw gebied wordt een kamer zodra er iets in zit, en een lege kamer waarvan het gebied daar weg is, verdwijnt. Staat er nog iets in, dan kies je bovenaan: weghalen of houden
- Je huis: je kunt een kamer verbergen, weghalen of op een andere etage zetten, ook buiten. Een verborgen kamer haal je terug bij Kamers beheren; de lampen bedien je dan bij Apparaten. Een kamer die bij de verwarming hoort, kun je niet verbergen of weghalen
- Je huis: bij Kamers beheren staat welke gebieden er nog meer in Home Assistant zijn. Met één tik voeg je er een toe, ook een kamer die je eerder weghaalde
- Meldingen: veranderen je kamers in Home Assistant, dan krijg je één melding die je naar Je huis brengt
- Je huis: SunArc ziet aan de dakhoogtes van de 3D-kaart wat voor huis je hebt. Alleen een muur waar huis tegen huis staat telt mee, een garage niet. In het blad zie je je huis en de buren van voren, met de hoogte van elk dak
- Je huis: kent de kaart geen dakhoogtes en staan er links en rechts buren tegenaan? Dan kun je aanwijzen aan welke kant alleen je garage staat
- Apparaten › Licht en Apparaat toevoegen: in het blad van een groep staat Losse lampen tonen. Daarmee kies je per groep of hij er als één lamp staat, of al zijn lampen los. Wat je per lamp instelde, blijft bewaard
- Bij Bewoners voeg je iemand toe die alleen een tracker heeft, zonder account in Home Assistant: kies wat ziet of diegene thuis is, en geef een naam. Zo iemand is altijd gast, en telt mee als er iemand thuis is
- Vraag de assistent of SunArc al regelt, of wat er nog mist. Hij zegt het, met een knop naar Wat je huis kan
- Vraag wat stroom nu kost: de assistent geeft de prijs van dit moment, ook bij een prijs per uur
- Instellingen › Licht, camera's en weer › Meldingen: kies per soort wat er in de bel komt, zoals sluipverbruik, de auto, de thuisaccu, de panelen en een nieuwe versie. Wat uit staat, komt ook niet op je telefoon. Rook, een meter die niets levert en wat niet klopt staan altijd aan
- Klimaat › Meten en regeling: alle kamers op één plek, met waarmee ze meten en wie ze regelt. Tik op een kamer om het te veranderen
- Energie › De zon verdelen: één lijst voor wie de zon krijgt die over is, de kamers, de boiler, de stekkers, het witgoed en de laadpaal. Sleep om de volgorde te veranderen, zie wat er nu over is en wie wacht, en kies per apparaat Nu eerst, Vandaag overslaan of Uit de lijst
- Op Thuis zegt de strook wie de zon nu krijgt en wie daarna
- Energie › Verwarming: kies Alleen airco's als je het huis alleen met airco's verwarmt. Dan verdwijnen de onderdelen van een cv-ketel, en houdt in elke kamer een airco de temperatuur
- Energie › Aansluiting: kies per fase de meter. Zonder stroommeter rekent SunArc de stroom uit het vermogen per fase, zoals bij een P1-meter van HomeWizard
- De motor heeft nu ook Geleerd en Vergelijken. Geleerd: hoeveel dagen van elk seizoen hij meemaakte, welke standen hij zag, hoe elke kamer warmte houdt en wat elk apparaat aan zon vraagt. Vergelijken: hoe vaak hij het met de oude regeling eens is, wat het zou schelen, de laatste twee weken per kwartier en waar ze het langst verschilden
- De motor: tik zeven keer op het versienummer bij Over deze app. Dan zie je wat SunArc meet, verdeelt en besluit, live en elk kwartier van vandaag, met wat het afwijst en waarom, en kun je de stand kopiëren voor bij een melding
- Sluipverbruik: zeg per nacht wat er draaide, met je eerdere antwoorden als knoppen. Een nacht met ongeveer hetzelfde extra vraagt Weer de pc?, krijgt een stip in de grafiek, en daarvoor komt geen melding meer
- Radiatoren in je huis: een radiatorknop hangt als radiator aan de muur, een kamer met cv krijgt er vanzelf een onder het raam, en bij Je huis › Apparaten zet Radiator erbij er meer neer
- De buitenunit van elke airco is een eigen bolletje buiten: zet hem tegen het huis, op een plat dak of op de grond
- Een raam waar het dak lager is dan het raam, wordt vanzelf een dakraam
- Weergave › Huis: Het huis zoals getekend. Aan: op Thuis, een kamer en de wand als niemand kijkt je huis zoals in Je huis, met de echte vorm, je kamers met meubels en je apparaten. Uit (zoals het was): het poppenhuis. Het geldt voor jou op elk scherm, en op de wand voor wie hij volgt
- Thuis, een kamer en het scherm als niemand kijkt kunnen het huis tekenen zoals het in Je huis staat: met de echte vorm, het erf, de gebouwen, meubels per kamer en je apparaten op hun plek. Voorlopig om te proberen, met ?tekenaar=maat achter het adres (?tekenaar=poppenhuis zet het terug); het poppenhuis blijft gewoon
- Je huis › Vorm: de straat van je adres staat onder, met Klopt dit?. Liggen er twee straten bij je huis, dan kies je in Waar is de straat welke aan de voorkant ligt, of zelf een kant
- Je huis: een huis buiten Nederland krijgt de lagen, de hoogte en het dak uit OpenStreetMap als die erin staan; Wat de plattegrond weet zegt per getal of het van de kaart komt of geschat is
- Je huis › Vorm: het afdak voor of achter je huis komt uit de dakdelen van de 3D-kaart en is een eigen stuk, met zijn eigen dak en het label Nieuw tot je het aantikt
- Je huis › Vorm: trek een gebouw van de kaart op maat aan zijn stippen, of met min en plus. Wat je trekt, blijft, ook als de kaart het anders ziet; Maat van de kaart zet het terug
- Je huis › Vorm: Bestaat niet meer haalt een gebouw weg dat de kaart nog ziet. Het blijft weg en staat onder Weggehaald, met Terug
- Je huis › Vorm en Inrichten: bij een appartement kies je op welke verdieping je woont en hoeveel verdiepingen erboven liggen
- Je huis: links staat je woning in het gebouw, met de verdiepingen erboven en eronder in grijs, en het balkon als plek buiten
- Je huis › Kamers: ook een achterdeur, openslaande deuren en een schuifpui. Tik op een muur en kies wat erin komt, met een plaatje per soort
- Je huis: bij een deur kies je aan welke kant het scharnier zit en of hij naar binnen of naar buiten draait; een tik op de stip wisselt het scharnier. Een schuifpui schuift naar links of rechts
- Je huis › Vorm: Wat voor huis, met de vijf soorten. SunArc stelt uit de kaart voor wat het is en welke muur tegen het huis ernaast staat, met Klopt dit?
- Je huis: een muur tegen de buren staat gestreept in oranje. Op zo’n muur zet je geen raam of voordeur
- Apparaten: een eigen soort Camera’s, na Licht. Elke camera is één kaart met het beeld, wat hij nu ziet, de schijnwerper om aan en uit te zetten, de bewegingsmelder, en hoe vaak hij vandaag iets zag. Bij de deurbel ook hoe vaak er is aangebeld
- Apparaten: alle camera’s uit Home Assistant staan er, ook die niet op Thuis staan. In het blad van een camera zet je hem op Thuis of haal je hem eraf; een tik op het beeld toont hem groot en live
- Je huis heeft een tab Dak: de vorm van het dak en de nok, en gestreept wat lager is dan 1,5 m
- Een dakkapel zet je erbij met de kant en de etage, en je schuift hem langs het dak of trekt hem breder of smaller, zoals een kamer
- Vindt de 3D-kaart een dakkapel, dan staat hij er meteen op maat en vraagt Je huis of hij klopt
- Hulp op de plek: een klein vraagteken bij wat lastig is, zoals Helpt op zon of de hoofdzekering, opent een kort stukje uit de handleiding
- Bij Waarvoor is dit? staan de stukjes van dat deel, en de hele handleiding heeft een zoekveld
- Meld ook als je iets niet snapt: onder wat je typt staat het stukje dat past, en de pagina en je huis gaan mee, zonder namen
- Begrijpt de assistent een vraag niet, dan antwoordt hij uit de handleiding als daar iets past
- Je huis › Buiten is een eigen tekening: je erf met het huis, de garage en het tuinhuis van de kaart, de oprit en de tuin
- Het terras en de border zijn elk een eigen vak in de tuin; sleep er een lamp of een heater in, ook in de garage of het tuinhuis
- De kaart koppelt zijn gebouwen vanzelf aan je ruimtes en vraagt één keer of het klopt
- Staat een gebouw twee keer, als deel van de tuin en als eigen ruimte, dan kun je ze samenvoegen
- Inrichten in zeven stappen: je huis, meter en zekering, panelen, prijzen, verwarming, wie woont hier, en klaar
- Elke stap laat zien wat SunArc in Home Assistant vond, met Klopt dit? Ja gaat door, Aanpassen opent de vragen
- Klaar zegt wat er werkt en meekijkt, met de zonnewaaier; de rondleiding is een keuze
- Wat je huis kan is nu de ene pagina over hoe ver je huis is: de zonnewaaier, wat er nog bij kan, wat eerst moet, elke functie met zijn stand en de weg naar zelf regelen
- Bij wat er nog bij kan staat de knop op de regel: een ander contract, een laadpaal, of klaarzetten
- Instellingen staat in vier tegels: Je huis, Klimaat, Energie en App en bewoners, elk onderdeel als knop met wat er nu staat
- Bovenin staat hoe ver je huis is als één regel: de zonnewaaier, wat er nog mist met een knop ernaartoe, en Wat je huis kan
- Een zone is een deel van de kamer: bij Klimaat staat hij ingesprongen onder zijn kamer, met wat er gemeten wordt
- Wat ervoor zorgt staat per zone, met rechts Met de kamer mee of Eigen temperatuur; een radiator geef je een zone met Waar hangt hij?
- Een airco met de hand kan ook drogen of alleen ventileren, tot een tijd. Daarna gaat hij uit, als hij dan nog zo staat
- Een ruimte buiten met de hand: verwarmen naar een doel met de kachel die je kiest, tot een tijd, en Zet uit
- Toevoegen maakt een gevonden apparaat meteen klaar: links de soort, in het midden wat SunArc vond, rechts waar het staat, op zon en met de hand
- Verbergen in plaats van Dit is geen apparaat. Wat je verbergt, staat nergens meer; bij Verborgen haal je het terug
- De auto, de laadpaal en de thuisaccu stel je in op hun kaart bij Apparaten: of hij meedoet, de accu van de auto, aan welke laadpaal hij laadt, Kabel vergeten, en welke sensor van de accu wat is
- Een laadpaal heeft een eigen kaart bij Auto en laden
- Bij Toevoegen › Auto en laden en › Thuisaccu staat wat SunArc vond, met een schakelaar, en een ander apparaat kiezen
- Een apparaat stel je in op zijn kaart: tik het aan bij Apparaten, en bovenaan het blad staat waar het staat, of het op zon mag, wat het trekt en hoe lang per dag, en of SunArc het met de hand mag schakelen
- Een slimme stekker krijgt een kamer: bij Waar staat hij? in zijn blad, of in Je huis. Dezelfde kamers, één keuze
- Regeling is weg. Klimaat staat bij Klimaat, op zon bij elk apparaat. Een oude link komt vanzelf op de goede plek
- Comfort heet nu Klimaat. Per kamer staat in één blad hoe warm je het wilt en wat ervoor zorgt: welk apparaat wat doet, waarmee de kamer meet, en of een airco ook de cv helpt
- Kamers zonder eigen regeling staan bij Andere kamers: daar kies je wat er verwarmt en of de kamer meedoet
- Helpen bij de cv staat bij Klimaat onder Het hele huis. Bij Regeling blijft Apparaten op zon
- Kamers en indeling is weg: het gebouw staat bij Je huis. Daar zet je een apparaat nu ook buiten, bij de voordeur of in de garage
- Je huis kan nu alles wat Kamers en indeling kon, behalve Verwarmen en koelen: tik een etage aan voor de naam, het schuine dak, de volgorde en een etage erbij; tik Buiten aan voor wat er rond het huis is en waar de thuisaccu staat
- Bij een kamer in Je huis kies je de soort kamer en een eigen naam in de app. In Home Assistant houdt hij zijn eigen naam
- Een apparaat verberg je in Je huis bij Apparaten, en bij Verborgen haal je het terug
- De boiler staat in de tekening met zijn temperatuur en zijn doel: "52°, naar 60° op zon". Verwarmt hij, dan loopt de stroom naar zijn kamer, goud van de zon en violet van het net. De jacuzzi krijgt hetzelfde
- Wat niet klopt, staat nu in de bel met een knop. Koos je een zekering van 3 × 25 A en zijn er geen stroommeters per fase gevonden, dan stond dat alleen in het logboek. Nu zie je het, met één zin over het gevolg en een knop naar de plek waar je het oplost
- Thuis zegt nu altijd wat SunArc doet. Een vaste strook onder het huis zegt dat SunArc meekijkt, en wat het nu anders zou doen dan er in huis gebeurt of waar het op wacht, zoals "Zou de zolder verwarmen zodra er zon over is". Een tik opent per kamer wat er nu gebeurt naast wat SunArc zou doen, en wat de apparaten op zon doen
- Je huis › Kamers: tik een muur aan en zet er een deur in, of in de buitenmuur een raam of de voordeur. Sleep hem langs de muur en zet de breedte in het blad
- Een screen sleep je bij Apparaten naar een raam: dan hangt hij daarvoor, en in 3D zie je hem op of neer
- Een vak dat Trap heet krijgt een richting naar boven, met treden en het trapgat op de etage erboven
- Kies je bij Daken en panelen of Je huis de plattegrond van OpenStreetMap, dan komen het dak en de hoogte uit de 3D-kaart als die je huis ook kent
- Van elk dakvlak uit de 3D-kaart bewaart SunArc nu ook waar het ligt. Zo staat een dakkapel aan de goede kant van het dak, en telt hij niet mee voor waar de nok ligt
- Je huis › Vorm: de gebouwen die de kaart om je huis vindt, staan grijs. Tik er een aan en zeg wat het is, ook een tuinhuis of carport los in de tuin; dat geldt ook bij Daken en panelen
- Een gebouw dat erbij hoort, krijgt op de begane grond een eigen ruimte voor apparaten. Weghalen kan ook: dan staat het weer grijs
- Je huis op de telefoon: de etages heten kort (Eerste in plaats van Eerste verdieping), en de maten van het huis in 3D blijven in beeld
- Een lange etagenaam loopt in het blad door op een tweede regel, en de kleine tekst bij de bronnen is beter leesbaar, ook in het lichte thema
- In het Engels heet de stand Huis nu House, zodat hij niet lijkt op Home in het menu
- Je huis: Huis. Je huis in 3D uit je tekening: de buitenkant van de bron bij Vorm, met goot, nok en dak, en binnen één etage open met lage muren, de zones en de apparaten op hun plek
- Sleep opzij om het huis te draaien. Dicht zet het dak erop; tik een etage aan om die open te zetten
- Uit de 3D-kaart komt ook waar de nok ligt: die hoeft niet in het midden, met de goot aan de ene kant lager
- Je huis: Vorm. Je ziet wat de 3D-kaart van Nederland, OpenStreetMap en het basishuis van je huis vinden, met de hoogte, en kiest welke klopt. Die keuze geldt ook bij Daken en panelen
- Klopt een maat niet, pak dan de buitenmuur en trek hem recht; trek een vak buiten het huis voor een uitbouw of garage. Dat blijft in Je huis staan
- Bij elke etage staat hoe hoog hij is, geschat uit de goot en de nok
- Je huis: Apparaten. Je ziet elk apparaat in zijn kamer, op de plek waar het meestal hangt. Sleep het naar zijn echte plek of naar een andere kamer; bij een muur klikt het vast
- Staat een apparaat aan de ene of de andere kant van de stippellijn tussen twee zones, dan hoort het bij die zone
- Wat nog geen kamer heeft, staat in een strook onder de tekening: sleep het een kamer in, of tik het aan en dan de kamer
- Instellingen: het vak Wat je huis kan heeft twee helften met elk een pijl, Wat je huis kan en Hoe ver je huis is; zo zie je dat het twee pagina’s zijn
- Je huis: zoom in met twee vingers en schuif de tekening met twee vingers; Hele huis zet hem terug
- Een gekozen ruimte sleep je overal binnen de ruimte weg, niet alleen aan het blauwe rondje; er komt dan geen nieuw vak meer bij
- Je huis: teken je kamers op ruitjes van 10 cm, per etage. Begin met een indeling uit je kamers of met de muren van beneden, trek een vak voor een nieuwe ruimte, schuif een muur, en tik een vak aan om te zeggen welke kamer het is
- Je huis staat naast Kamers en indeling, met een knop Je huis tekenen; Vorm, Apparaten en Huis komen in de volgende versies
- Voorbereiding op Je huis tekenen: SunArc kan per etage je kamers als vakken op ruitjes van 10 cm bewaren, met de lijn tussen de zones van een kamer. Er is nog niets te zien; de pagina komt in de volgende versie

**Beter**

- Klimaat staat nu op volgorde: eerst kies je de dagdelen, dan per kamer hoe warm. In de kamer zie je de hele dag in één beeld, met voorverwarmen, overdag en 's nachts eronder. Extra warm staat nu ook bij de kamer
- Heeft iemand de thermostaat of airco zelf bijgesteld, dan staat bij die kamer de knop Weer automatisch
- Automatisch regelen, en een melding van het vangnet, noemen je kamers en apparaten zoals jij ze in SunArc noemde
- Het blad dat je één keer ziet na de grote update, heeft nieuwe beelden in je eigen taal. Het laat ook zien wat elke kamer nog nodig heeft voordat SunArc hem zelf mag regelen
- De uitleg zegt nu duidelijk wat SunArc zelf doet en wat nog niet. De auto en de boiler gaan nog niet vanzelf op zon: SunArc laat zien wanneer dat kan
- Bij de app in Home Assistant staat een korte uitleg voor bewoners, ook hoe je bijwerkt en weer teruggaat
- Bij Inrichten zijn alle namen van de stappen weer te lezen, ook als je SunArc in Home Assistant opent
- Een te oude SunArc Link staat nu in de bel, ook als hij via HACS kwam. Met één knop werkt SunArc hem bij. Daarna houdt SunArc hem zelf bij
- Wat SunArc doet, op Thuis, begint met Automatisch regelen. Je ziet per kamer wat er nog nodig is, en een tik brengt je erheen
- De strook op Thuis zegt wat SunArc op dat moment in je kamers doet. Een tik brengt je naar Automatisch regelen
- Bij Automatisch regelen staat wat SunArc deed, van alle kamers bij elkaar
- SunArc gebruikt alleen nog je eigen stand van het huis en je eigen temperaturen. De motorpagina vergelijkt met wat er in huis echt gebeurde
- Het huis op Thuis en op het always-on display loopt zacht over in de achtergrond, overdag en 's avonds. Eerst zag je harde randen langs de wolken en de grond
- Een airco die de cv helpt, stopt nu al na een kwartier als de kamer op temperatuur is. Eerst draaide hij minstens een half uur door
- Stel je een kamer vaak zelf bij, dan mag SunArc hem nu toch regelen. Bij Klimaat › Wie regelt krijg je dan een tip om de temperatuur en de tijden na te kijken
- Stel je een kamer vaak op dezelfde tijd zelf warmer, en doet Extra warm dat nu voor je? Dan telt het bij Klimaat › Wie regelt niet meer als zelf bijstellen
- Stel je in een kamer die SunArc regelt zelf iets bij, in de app of op de thermostaat, dan geldt dat tot het volgende dagdeel. Daarna gaat SunArc verder
- Thuis, Vandaag en de assistent zeggen per kamer of SunArc hem regelt of alleen meekijkt
- Staat de verwarming in een ruimte buiten klaar voor een tijd en past het dan niet bij je hoofdzekering, dan wacht SunArc en krijg je een melding. Zodra het past, gaat de verwarming vanzelf aan
- Zeg je tegen de assistent dat de verwarming buiten aan moet en is dat te veel voor je hoofdzekering, dan vraagt hij het eerst
- Hoeveel stroom je elektrische verwarming vraagt, vul je nu in bij Klimaat › Meten en regeling. Zag je slimme meter hem een paar keer aangaan, dan staat erbij of het klopt, of neem je dat getal met één tik over
- De handleiding heeft een nieuw stuk: Vermogen van elektrische verwarming
- Meldt een airco of thermometer ineens 0 graden, dan gelooft SunArc dat niet meer: het rekent door met de laatste goede temperatuur
- Tikte je op de wasmachine of droger net als er een nieuwe stand binnenkwam, dan bleef het blad soms een minuut de oude stand tonen; nu klopt het meteen
- Valt een thermostaat of thermometer even weg, dan rekent SunArc hooguit tien minuten door met de laatste meting. Een korte uitval van je thermostaat zet dus niets meer uit
- Blijft een meting langer weg, dan merkt alleen die kamer het. De andere kamers gaan gewoon door
- Blijft de slimme meter lang weg, dan regelt SunArc de verwarming gewoon door. Wat zelf veel stroom vraagt, zoals een airco of elektrische verwarming, gaat pas weer aan als de meter er is
- Noemt de assistent iets dat gepland staat, dan kun je daarop doorvragen: "hoe laat gaat die aan" of "haal die taak weg"
- Een ruimte buiten mag hooguit zes uur achter elkaar warm zijn, en de assistent zegt het nu ook als het daardoor eerder uitgaat. Wil je langer, dan zegt hij hoe laat het warm kan zijn om dat te halen, met een knop om het meteen zo te zetten
- Bij Te doen en Vandaag staat hoe laat de verwarming buiten echt uitgaat, net als bij de assistent
- Op "waarom verbruikten we gisteren zoveel" zegt de assistent waar de stroom naartoe ging, met de dag ervoor erbij
- Zeg "elke avond om 22:00 de lamp uit", en de taak krijgt een nette naam
- "Toch maar niet" haalt weg wat je net plande
- Op de telefoon scrol je bij Vandaag nu overal, ook vanaf de lijnen. De tijd verschuif je door opzij te slepen
- Verplaats je een buitenmuur van je huis, dan gaat het dak mee
- Tik je iets open, dan komt het vanzelf in beeld
- Bij Vandaag staat welke verwarming aan is, zoals de cv-ketel of de warmtepomp, en niet meer de naam van de thermostaat
- Geeft een stem van internet geen geluid, dan spreekt de stem in huis of het apparaat zelf
- Open je als beheerder de losse app, dan onthoudt SunArc dat adres zelf. Je hoeft het niet meer over te typen
- Staat SunArc Link er via HACS maar is hij nog niet toegevoegd, dan doet SunArc dat na één tik, zonder herstart als Home Assistant hem al kent
- Draait SunArc op een eigen server, dan staan de stappen, het adres en de sleutel voor SunArc Link bij elkaar
- In de losse app log je uit bij App en bewoners
- Tik op een straal van de waaier bij Wat je huis kan, ook op je telefoon: je ziet meteen wat die functie doet
- Een thermostaat met een eigen schema, zoals Tado, houdt wat je met de hand zet tot de tijd die je kiest. Daarna volgt hij zijn schema weer
- Onder het schuine dak van een uitbouw kijk je op Thuis nu in de kamers, met hun naam erin
- Heb je geen buitensensor, dan leert SunArc nu ook hoe snel je huis afkoelt, met het weer van dat moment. Ook Helpen bij de cv rekent ermee wat goedkoper is
- Heten er meer lampen, scènes of schermen hetzelfde, dan vraagt de assistent in welke kamer, en hij noemt de kamer in zijn antwoord
- Hangt er verwarming in een kamer die in Home Assistant bij Buiten staat, dan vraagt Je huis of hij bij het huis hoort
- Lege kamers uit Home Assistant zet je bij Je huis in één tik klaar om te tekenen
- Namen van kamers zijn beter te lezen, bij Je huis en op Thuis
- Tado X: SunArc herkent de thermostaat van je ketel en je radiatorknoppen. Een kamer die warmte vraagt, zet bij Tado zelf de ketel aan, en zo staat het nu ook in de app
- Instellingen heeft in het menu op de telefoon weer zijn tandwiel
- SunArc raadt voor Whisper nu het model auto aan: dat verstaat Nederlands beter en sneller dan small-int8. Staat Whisper bij jou op small-int8, dan zie je bij Stem en luisteren hoe je het omzet
- Vraag je of de verwarming aan staat, of wat er vandaag aan is geweest, dan geeft de assistent daar antwoord op en doet hij verder niets
- Zeg je tegen de assistent: zet de schuur aan, en zijn er lampen en een kachel, dan vraagt hij of je het licht of de verwarming bedoelt
- Een kamer bij Buiten die Tuinkamer, Blokhut of Garden room heet, is een dichte ruimte en geen tuin
- De bovenbalk op de telefoon is rustig: het menu, de klok met het weer of de titel, en de bel
- Elke tijd kies je met dezelfde schuif, met min en plus ernaast
- De tuin op Thuis is op schaal, dus een schuur achterin staat ook achterin
- Energie laat in een nieuw huis zien wat er nog komt, en over hoeveel dagen
- Het weer werkt ook zonder zonnepanelen, en bij de bron staat wat hij nu geeft of waarom er niets komt
- De rondleiding komt één keer per persoon, op welk apparaat je ook kijkt
- Tijdens Inrichten blijft de weg terug naar Home Assistant in beeld
- Thuis: het huis draait veel soepeler onder je vinger, vooral op een telefoon in Chrome. De regen valt in een eigen laag boven het huis en kost je telefoon minder werk
- Vandaag: rustiger, met minder kleuren. Onder de linten is wit wat draaide en violet wat SunArc zou doen, en een regel onder de tijd zegt wat elke kleur en lijn betekent, met een schaal voor de temperatuur
- Hoe je huis warmte vasthoudt: een kamer die een thermostaat warm houdt, leert nog in plaats van een afkoelen dat niet klopt. Een grove meter telt een sprong niet meer als verwarmen
- Energie: onder Je panelen opent de regel over de verwachting het blad Zo klopte de verwachting, met per dag van de afgelopen twee weken wat er verwacht werd naast wat er kwam
- Vandaag: Zo klopte de verwachting staat niet meer bij Gisteren. Bij Energie staat per periode wat er verwacht werd naast wat er kwam
- Hoe ver je huis is: het leren kijkt nu naar wat elk apparaat zelf meldt. Een apparaat dat uit staat telt niet mee, ook als het nog verwarmt meldt, en een radiatorknop telt alleen als de cv brandt
- Hoe ver je huis is: elk apparaat telt bij zijn eigen kamer, ook het half uur na het draaien, en apparaten die samen draaien worden uit elkaar gerekend. Zo leert SunArc beter wat de cv, een airco of een badkamerthermostaat doet
- Hoe ver je huis is: zakt een kamer opeens hard terwijl er niets draait, dan telt dat als een open raam en leert SunArc er niet van. Een open voordeur in een hal zonder eigen regeling telt mee voor de kamers op die verdieping
- Je huis: maak je het dak bij Vorm korter, dan wordt het huis op het erf ook korter (na Pas Buiten aan bij Erf)
- Je huis: een uitbouw is zonder eigen diepte zo diep als de kaart ziet plus het overstek van het dak
- Op Thuis heeft een uitbouw een plat dak, zoals een kamer; een afdak houdt zijn schuine dakje
- Je huis: de diepte van een uitbouw of afdak typ je tot op de centimeter; − en + blijven 10 cm per tik
- Je huis: eerst de vraag aan welke kant de straat ligt, dan pas de vraag over de buren
- Je huis: een nieuw vak gaat tot tegen de muur, zonder smalle strook ertussen
- Je huis: een binnenmuur schuift per stuk, met Hele muur voor de hele lijn
- Je huis: verschuif je bij Vorm een buitenmuur, dan gaan de etages erboven mee
- Een schuur, fietsenhok of tuinhuis die je bij Erf tekent, staat ook op het eiland bij Thuis
- Een gebied in Home Assistant met alleen een thermometer, bewegingsmelder of raamcontact wordt een kamer
- Meld een probleem werkt weer: wat je meldt, komt bij SunArc aan
- Je huis en Energie openen sneller als je ze een tweede keer opent
- Motor › Vergelijken laat ook zien hoeveel stroom van het net de motor erbij zou nemen, geschat met het vermogen van de airco
- Op het always-on display beweegt alles weer wat op Thuis beweegt: de stromen, de apparaten, de regen; 's avonds gedimd
- Het logboek van de add-on zegt in gewone woorden wat SunArc doet, in de taal van Home Assistant
- Het logboek waarschuwt niet meer voor wat de app al regelt, zoals het comfort per kamer
- Elke scène heeft een eigen plaatje, door SunArc getekend uit zijn kleuren: wit als een gloed, kleur als een landschap
- Kosten onder nul staan er als wat je terugkreeg, zoals € 52 terug, in plaats van € -52
- In het Engels staat er een lidwoord bij een kamer in een zin: the living room is cooling
- Het vraagteken bij Apparaten en Je huis staat naast de kop, zodat een schermlezer alleen de titel leest
- Een lampgroep klapt bij Apparaten en op de kamer open met het pijltje: elke lamp heeft een eigen schakelaar
- Een tik op een lamp uit de groep opent zijn blad, met de helderheid
- De groep staat aan zodra er één lamp brandt, en zegt hoeveel er aan zijn
- Het blad van de auto heeft Hele pagina bovenin, naast het kruisje
- Op de telefoon is elke knop minstens 44 px om te tikken, ook de kleine bij Klimaat per kamer, Apparaten en Sluipverbruik
- Bij Klimaat per kamer staat op de telefoon de taak van een apparaat onder de naam, zoals in de schets
- Bij Welkom staan de getallen op de telefoon in een raster: alles in één keer te zien, zonder opzij te schuiven
- Knoppen heten voor een schermlezer en spraakbediening zoals je ze ziet, en met Tab begin je bij Naar de inhoud
- Het brein telt per taalmodel: een model dat je even probeerde, telt niet mee bij het gekozen model. Gaf een model vandaag een fout, dan staat de reden op zijn eigen kaart
- Verstaan zegt het als Assist in Home Assistant via internet verstaat, en welke spraakassistent in huis je als voorkeur kunt kiezen
- Het logboek van de dienst staat ook als bestand in de eigen map, logboek.txt, te lezen zonder Docker
- Stem en luisteren is rustiger: drie vakken, De stem, Luisteren en Verstaan, met elke instelling op één regel. Verstaan zegt welk model Whisper gebruikt, en wijst bij een klein model de weg naar small-int8
- Stem klaarzetten ziet weer welk model Whisper gebruikt, en helpt dan met small-int8. Home Assistant toont de instellingen van Whisper niet meer aan SunArc, dus vraagt SunArc het Whisper zelf
- Stem klaarzetten opent Whisper, Piper en openWakeWord weer bij Apps in Home Assistant. Sinds add-ons apps heten, kwam je op het dashboard terecht
- De koppeling in Home Assistant heet nu SunArc Link. In HACS staan alleen nog haar eigen versies, niet meer die van de app
- Stem klaarzetten helpt nu ook met het model van Whisper. Staat Whisper op een klein model, dan opent de knop na Whisper de instellingen, zodat je small-int8 kiest. Dat verstaat woorden als "screen" en "zolder" beter
- Je huis, Vorm: liggen er panelen op een gebouw dat je weghaalt, dan vraagt de app waar ze dan liggen. Er komt geen geschat gebouw meer voor in de plaats
- Je huis, Vorm: minder knoppen. Weghalen is er nog één keer; Bestaat niet meer, de lijst Weggehaald, Een gebouw erbij met zijn zes knoppen, de soort-knoppen en de min en plus bij de maat zijn weg. De maat trek je met de stippen in de tekening
- Je huis: de knop bovenaan opent een klein menu met Zoek opnieuw op de kaart en Definitief verwijderen. Verwijderen maakt alles leeg, daarna kies je opnieuw. Versies en de kaartproef zijn weg
- Je huis, Etages en kamers: een kamer uit Home Assistant staat maar één keer in de tekening, en een eigen naam is nooit een naam die al in Home Assistant staat. Een lijn in een kamer wordt vanzelf twee vakken met een stippellijn, en een vak met de naam van een kamer uit Home Assistant wordt die kamer
- Je huis: Hele huis zoomt na een kamer weer uit naar het hele huis
- Energie › Zonnepanelen: je kiest de omvormer als apparaat, zoals hij in Home Assistant heet; SunArc pakt er zelf het vermogen van nu en de teller van de opbrengst bij
- Energie › Meters: de zonnepanelen staan daar alleen nog ter info, met een link naar Zonnepanelen, zodat de omvormer op één plek staat
- Energie › Zonnepanelen: een omvormer die in Home Assistant een andere naam kreeg, volgt SunArc vanzelf, met zijn dakvlakken; na een herstart telt hij weer mee
- De omvormer staat bovenaan de keuzelijst, ook als hij gewoon Current power heet, zoals bij SolarEdge
- Energie › Meters: Meters overnemen neemt ook het vermogen van de panelen uit het Energie-dashboard als omvormer
- Een melding in de bel als je omvormer of netmeter er niet meer is, met een knop om hem opnieuw te kiezen
- Stel je een apparaat nog een keer bij, dan noemt Wat er meespeelt de tijd van die laatste keer
- Met de hand werkt in twee richtingen: zet je een thermostaat of airco zelf anders, aan het apparaat of in een andere app, dan telt dat net zo als met de hand in SunArc
- Hoger gezet duurt tot de kamer het doel haalt, lager tot het volgende dagdeel, en altijd uiterlijk tot het volgende dagdeel
- Staat het apparaat weer zoals SunArc het zelf zou zetten, dan is het weer automatisch
- Wat er meespeelt zegt wanneer en wat er veranderde, met een weg naar het apparaat
- Vangnet: de integratie SunArc in Home Assistant (2.1.0) kijkt nu mee. Ze bewaart wat er terug moet als SunArc uitvalt, en geeft aan SunArc door wanneer ze zou ingrijpen. Staat een airco die de hoofdverwarming is uit, dan kijkt ze zelf of het buiten koud genoeg is om hem aan te zetten. Een hoofdverwarming die niet bereikbaar is, zou ze blijven proberen. Is er nog een oude regeling ingesteld, dan zou ze daar niet op kou wachten en het hooguit een uur proberen. Ze schakelt nog niets. De nieuwe schakelaar SunArc regelt staat vast op uit. Na het bijwerken van de integratie moet Home Assistant één keer herstarten
- De integratie start nu ook als SunArc even niet bereikbaar is, en haalt de zinnen voor Assist op zodra dat weer kan
- Vangnet: SunArc houdt nu bij wat er terug moet als hij later uitvalt terwijl hij het huis echt regelt. Dit is het eerste deel. Er verandert nog niets: het vangnet stuurt geen opdrachten, ook niet als SunArc uitvalt
- Vandaag: Gisteren staat meestal al klaar als je het opent. Op een computer met een harde schijf duurde de eerste keer soms ruim tien seconden. SunArc zet het nu kort na een start en na middernacht zelf klaar
- Kamers en Thuis: een wasmachine, droger of vaatwasser die niet op zon staat, staat nu ook in zijn kamer. Meldt hij zijn stand, dan zie je of hij draait
- Logboek: past SunArc een standaarddoel aan omdat een apparaat het niet kan, dan staat dat er nu als mededeling en niet meer bij Let op. Aan de temperaturen verandert niets
- Je huis: na het draaien klopt ook de rest. Een laag deel naast je huis wordt een garage en stopt bij de achtergevel als er achter het huis ook een laag deel ligt. Kent de 3D-kaart de dakhoogtes, dan komen het soort huis en de muren tegen de buren daarvandaan
- Je huis: ook bij Waar is de straat kun je een getekend huis van de kaart naar een andere kant draaien
- Je huis: een plek buiten met veranda, overkapping of pergola in de naam was een terras en is nu een overkapping. Koos je zelf al een soort, dan blijft die staan
- Je huis: de melding over de kaarten noemt nu ook het kadaster. Dat krijgt alleen je buurt te zien, niet je adres. SunArc bewaart alleen de vorm van je perceel, zonder perceelnummer
- Je huis: hoe hoog elke etage is, hangt niet meer af van de naam Zolder, maar van welke etage onder het dak ligt. In een huis met drie etages klopt de hoogte daardoor beter
- Je huis: een schuin dak zonder zolder maakt je dak niet meer plat. Dat gebeurde als je bij Onder het schuine dak? Nee koos. Koos je dat eerder, kies dan bij Dak opnieuw wat eronder is
- Je huis: een kamer op een etage die in Home Assistant Buiten heet, staat nu ook in een bestaand huis buiten. Dat geldt ook voor een overkapping of pergola. Het gebeurt één keer, daarna kies je zelf
- Je huis: kies je de 3D-kaart, dan is je huis het hoge deel van het gebouw. Een garage en een uitbouw staan er los naast, zodat de verdieping en het dak de goede maat hebben. Heb je al op een kaart getekend, dan blijft je huis zoals het was
- Je huis: ziet de 3D-kaart een ander soort huis dan je eerder koos, dan vraagt SunArc het nog één keer. Zo nodig laat je eerst de kaarten opnieuw kijken
- Zitten lampen in Home Assistant in een groep, dan staat die groep nu als één lamp in SunArc en staan de lampen erin niet meer los. Dat geldt voor kamers en zones van Hue en voor groepen van Home Assistant, ZHA en Zigbee2MQTT. Had je een van de lampen al zelf ingesteld, zoals een naam, een plek of als favoriet, dan blijven de lampen van die groep los tot je kiest
- SunArc rekende met een hogere stand voor een verwarmende airco. Dat is in 0.255.1 teruggedraaid
- Brandt er om tien uur nog licht, dan blijft het Dag tot alle lampen uit zijn, en hooguit tot 03:00. Doe je 's nachts of vroeg in de ochtend het licht aan, dan blijft het Nacht
- Zet iemand de thermostaat of een airco zelf anders, aan het apparaat of in de app? Dan ziet SunArc dat ook als hij alleen meekijkt, en laat hij het apparaat met rust tot het volgende dagdeel. Zo is de vergelijking met je oude regeling eerlijk
- Meet de buitenunit van een airco de buitentemperatuur? Dan valt een korte storing niet meer op: een sprong naar 0° of een meter die even weg is, telt niet mee. Met meer airco's telt de meter die het rustigst meet
- Wijkt die buitentemperatuur langer dan een uur meer dan 3° af van het weer, bijvoorbeeld door de zon op de buitenunit? Dan gebruikt SunArc het weer, en zegt dat in de meldingen
- Alles wat de assistent zegt, staat nu per taal op één plek. Er verandert niets aan wat hij zegt, maar een nieuwe taal komt er zo makkelijker bij
- Aanpassen in Inrichten opent de pagina waar het later ook staat: Je huis, Energie, Klimaat of Bewoners. Met de balk bovenin ga je terug naar dezelfde stap
- Meldingen staat bij Instellingen nog maar op één plek, bij Extra's
- Kortere teksten: minder zinnen die herhalen wat er al staat
- Een gast die thuis is, bedient alles met een knop: licht, screens, klimaat met de hand, stekkers en laden. Toch die van kiest hij ook
- Instellingen voor het hele huis verandert de hoofdgebruiker of een beheerder in Home Assistant. Een andere bewoner zet zijn profiel en zijn comfort
- Zijn er alleen gasten thuis, dan kun je op de wand alleen bedienen. Komt er een bewoner thuis, dan is de wand weer zoals altijd
- Bewoners is één lijst: eerst de bewoners op volgorde, dan de gasten en de schermen, en onderaan Iemand toevoegen, met inloggen of alleen een tracker
- Logt een gast met alleen een tracker later toch in, dan hoort zijn account er vanzelf bij, of voegt de hoofdgebruiker ze samen
- Elke pagina heet zoals de regel ernaartoe: Licht, camera's en weer heet nu Extra's, en Bewoners en toegang heet Bewoners en inloggen
- De soort verwarming staat nu bij Klimaat, waar je hem zoekt
- Wie een kamer regelt, heet nu gewoon thermostaat: eigen thermostaat, volgt een andere kamer, of geen thermostaat
- Het percentage in de waaier is het ene getal voor hoe ver je huis is, en wat je zelf uitzette telt niet meer mee
- Inrichten heeft geen losse schermen meer: elk onderwerp opent zijn plek bij Instellingen, met een balk terug
- Thuis opent lichter zonder getekend huis: niet elke keer de hele tekenaar
- De strook op Thuis kapt niet meer af: een lang zinnetje krijgt twee regels
- Op de telefoon staat bij Apparaten elke soort op één regel met het aantal; tik en hij gaat open
- Eén vraagteken bovenin, met daarin de hulp en Zo werkt het huis
- Op de telefoon zijn de schakelaars, de etages, Meld het en het vraagteken groter, en bij de staven van Opbrengst en Sluipverbruik kies je met je vinger
- Zonder zonnepanelen staan er geen zonknoppen meer op de kaarten en op Thuis
- Inrichten zegt overal hetzelfde: zeven stappen, zo'n vijf minuten
- De handleiding van de add-on wijst de weg via de vier groepen van Instellingen
- SECURITY.md noemt alle tien de deuren waardoor SunArc naar Home Assistant schrijft
- Overal hetzelfde over regelen: SunArc kijkt mee en leert je huis kennen. Weet het genoeg, dan kies jij per kamer of het mag regelen
- Bij hoeveel zon er nog komt, zegt de assistent eerst wat er nog komt
- Een vraag over de laadpaal gaat naar de kaart van je laadpaal, niet naar Toevoegen
- Het voorbeeldhuis laat zien hoe een nieuw huis het doet, zonder wintertest
- Wiens comfort er geldt staat standaard niet meer in de bel. Zet het aan bij Meldingen als je het wilt zien
- Op zon zet je alleen nog bij Energie › De zon verdelen: zet er een kamer of apparaat bij, haal het eraf, en kies per kamer hoe ver het op zon mag. Bij de kamer en het apparaat staat een regel die erheen wijst
- Soort verwarming staat alleen nog bij Energie
- Wat je huis kan: Hoe je huis warmte vasthoudt en Op tijd warm of koel zijn één straal. Op de telefoon staan de namen van de groepen langs de ring
- Opbrengst: het kaartje Sluipverbruik toont de laatste 30 nachten als staafjes, zonder eerst door te tikken
- Een taak met een scène noemt de lamp nog: Gaat de lamp bank naar de scène Avond
- Wat je huis kan opent meteen: de som van een thuisbatterij rekent op de achtergrond en verschijnt even later
- Energie › Contract en prijzen vraagt niet meer naar salderen: bij Teruglevering vul je alleen in wat je per kWh krijgt en betaalt. Bedragen uit 2026 en eerder rekent SunArc in Nederland vanzelf met salderen, en daar staat dat bij
- Kortere teksten op bijna elk scherm, in het Nederlands en het Engels. Waarvoor is dit? heet nu Hulp, en staat er niets achter, dan is er geen knop
- Op zon staat niet meer bij Klimaat › Voorrang, maar bij De zon verdelen
- Vraag de assistent hoe warm het in een kamer is die SunArc niet regelt, zoals de slaapkamer: hij zegt wat de thermometer daar meet
- Vraag wat de boiler of de jacuzzi doet: de assistent zegt hoe warm hij is en of hij verwarmt of op zon wacht
- Ook de rijen met een keuze (De motor, Gepland, met de hand, de zones bij Klimaat) en de kaarten van De motor en Bewoners gebruiken nu de vaste bouwstenen
- De ruimte tussen dingen is overal een van vijf vaste maten, in plaats van per plek net anders
- Overal dezelfde schakelaar, hetzelfde invoerveld, dezelfde keuze in delen en dezelfde knoppen: eerst had elke pagina zijn eigen maat (zes schakelaars). Ook de kaarten, de titels en de foutregels zijn overal gelijk
- De weg naar zelf regelen bij Wat je huis kan telt geen winterdagen meer: SunArc leert elke kamer kennen, kijkt mee, en zelf regelen kies je per kamer
- Het beginadres opent overal Thuis. De oude cijferpagina is opgegaan in De motor bij Over deze app
- Het welkom noemt de ruimtes in Home Assistant waar nog geen apparaat in staat, zodat 0 ruimtes niet lijkt alsof SunArc ze niet ziet
- Elke pagina laadt alleen nog de teksten van jouw taal, niet meer Nederlands én Engels: Thuis laadt zo een derde minder
- Op Thuis loopt de baan van de zon net boven het huis, niet meer erdoorheen
- Je huis › Huis toont je huis zoals op Thuis: open een etage met meubels, of dicht het hele huis met de tuin; slepen draait het rond
- Thuis laadt sneller als het huis zoals getekend aan staat: het poppenhuis komt alleen nog als het nodig is, en de tekening laadt in één keer
- Onder de motorkap: Inrichten, Thuis en de dienst zijn opgesplitst in kleinere delen; je merkt er niets van
- Onder de motorkap: het poppenhuis is opgesplitst in kleinere delen; je merkt er niets van
- De lampen van een gebouwtje op je erf lichten op in hun eigen kleur: binnen door de ramen, buiten onder het overstek
- Onder de motorkap: de tekenaar van Je huis is opgesplitst in kleinere delen; je merkt er niets van
- Het huis zoals getekend draait op Thuis: veeg opzij, na 20 seconden staat het weer recht
- Op de telefoon het hele huis met de stroom, het getal van je panelen en de baan van de zon
- Tik ergens in een kamer om hem te openen, niet alleen op de vloer
- De droger staat met zijn voorkant naar je toe, en elke kamer heeft zijn naam
- Het tandwiel van Instellingen is rond
- Het huis zoals getekend laat het weer zien: wolken, regen en sneeuw, ook op de daken, en de feestdagen
- Op Thuis loopt de baan van de zon om het huis; het scherm als niemand kijkt toont 's avonds de maan en de sterren
- De stroom van nu: van het net via de aansluitkast aan de straat, van je panelen, terug naar het net, naar de auto en de thuisaccu; tik op een lijn of label voor de energiekaart
- Het label van je panelen staat bij het dak en is te tikken; een radiator geeft warmte als de kamer stookt
- Het huis zoals getekend staat groter op Thuis: de tuin is ingekort, zoals in het poppenhuis
- Apparaten onder het schuine dak vallen niet meer weg, en meubels staan er niet meer doorheen
- Lampen geven licht in hun eigen kleur; de border heeft struiken en lampjes, en een lamp in de tuin staat op een paaltje
- Meer kamers hebben hun naam in de tekening
- Je huis op de telefoon: de etages van beneden naar boven
- Jij heet nu Profiel, in Instellingen, de zoeker en overal waar de app ernaar verwijst
- Het huis zoals getekend laadt zonder eerst even het poppenhuis te laten zien
- Weergave opent bij Jij meteen, zonder eerst naar Thuis te gaan
- Witgoed zoals de droger staat in een kamer apart, niet meer onder Klimaat
- Het huis zoals getekend staat nu vanzelf aan: op Thuis, een kamer en de wand als niemand kijkt zie je je huis zoals in Je huis. Liever het poppenhuis? Zet het uit bij Jij › Weergave. Is er in Je huis nog niets getekend, dan blijft het poppenhuis
- Het huis zoals getekend volgt het soort woning: een appartement zonder tuin, en met verdiepingen erboven zonder dak; een huis met een erf waar nog niets op staat, zie je dichtbij
- Het huis zoals getekend ook op de telefoon: op Thuis het huis dichtbij, op een kamer de etage met meubels; zonder namen in de tekening (die staan eronder), en tikken werkt
- Het huis zoals getekend: tik op een kamer om hem te openen, op de tuin, het terras, de oprit, de garage of het tuinhuis voor hun blad, en op de panelen voor de zon op je daken; op een kamer tik je een andere kamer van de etage aan
- Het huis zoals getekend: de deurbel, camera’s, het zonnescherm en de buitenunits hangen aan de muur die het dichtst ligt bij waar ze in Je huis staan; de stroom van het net loopt naar de voordeur uit de tekening; de auto staat in de lengte van de oprit; een boom alleen als er in de voortuin ruimte voor is
- Het huis zoals getekend: is er in Je huis nog niets getekend, dan blijft het poppenhuis
- Scherm als niemand kijkt: de boog van de zon blijft in de zomer in beeld
- Je huis: het afdak hoort alleen bij de begane grond. De etages erboven lopen zoveel minder ver naar voren; kamers, ramen en apparaten in die strook gaan mee naar de gevel
- Je huis: Afdak eronder staat alleen op de etage waar het afdak tot in reikt
- Je huis › Waar is de straat: de straat aan de voorkant staat bovenaan
- Je huis: de straten worden bewaard als richting en afstand, zonder namen. Een andere voorkant kan alleen zolang er nog niets getekend is, omdat de tekening niet meedraait
- Je huis: tijdens Kijk wat de kaarten vinden zijn de keuzes grijs, draait er een icoon en krijgt elke kaart een vinkje zodra hij klaar is
- Je huis in 3D: het afdak heeft een eigen schuin dak; op de etage erboven staat de strook als Afdak eronder
- Je huis: ligt er een verdieping boven je, dan staat de tab Dak er niet; woon je bovenin, dan teken je het dak zelf
- Thuis en Inrichten: het gebouw om een appartement heeft het aantal verdiepingen dat je koos
- Je huis in 3D: de achterdeur in hout, openslaande deuren en een schuifpui in glas
- Je huis: in het blad van een etage staat hoeveel deuren en ramen er zijn, en waar je tikt
- Inrichten: Wat voor huis is hetzelfde deel als in Je huis, met de muren tegen de buren
- Thuis: kijkt je voorgevel naar het oosten of westen, dan gaat de zon weer van links naar rechts over de boog, en niet terug
- Je huis: één apparaat is één icoon. De schijnwerper en de bewegingsmelder van een camera staan niet meer los in de tekening, maar onder Zit er ook in in het blad van de camera, en verhuizen mee
- Je huis: een bewegingsmelder heeft een eigen icoon in plaats van een thermometer; de temperatuur die hij ook meet, staat in zijn blad
- Je huis: de deurbel uit Licht, camera’s en weer gaat vanzelf naast de voordeur, ook als hij geen "deurbel" heet
- Je huis: de deurbel staat vanzelf buiten naast de voordeur, zodra er een voordeur getekend is en de deurbel nog geen plek had; daarna sleep je hem waarheen je wilt
- Je huis › Buiten: Opnieuw vanaf de kaart zet het erf, het huis en de gebouwen terug zoals de eerste keer; Stap terug haalt je tekening terug
- Always-on display en Scherm uit zijn van elke bewoner zelf, bij Jij onder Jouw wand: de wand doet het zoals wie er geldt het koos, en als niemand thuis is zoals de hoofdgebruiker
- Bij Jouw agenda’s kies je of je agenda’s ook op de wand staan als je thuis bent
- Dit scherm en Op je startscherm staan apart onder Dit apparaat
- Dit scherm, het always-on display, Scherm uit en Op je startscherm staan bij Jij, onder Scherm; elk opent zijn eigen blad
- Licht, camera’s en weer gaat alleen nog over camera’s, de deurbel, licht en screens, het weer en meldingen
- De hoofdzekering vraag je bij Energie en bij Inrichten op dezelfde manier: eerst 1 of 3 fasen, dan de ampère als knoppen, met Anders voor een eigen waarde
- Het soort contract is één rij bij Energie en bij Inrichten: Eén tarief, Dag en nacht, Per uur of Weet ik niet; daarna alleen de prijzen die erbij horen
- Aanpassen bij Je huis in Inrichten opent Je huis, met een balk terug naar Inrichten en Klaar naar de volgende stap
- Zelf een auto of laadpaal kiezen: elk in een eigen keuzelijst
- Een auto, laadpaal of thuisaccu voeg je toe op één plek: Apparaat toevoegen › Auto en laden of Thuisaccu. Staat hij er niet bij, dan kies je hem zelf, of maak je een laadpaal uit losse sensoren
- Op de kaart van een auto, laadpaal of thuisaccu staat onderaan Verbergen in plaats van Doet mee; terughalen kan bij Toevoegen › Verborgen
- Of SunArc de stand van evcc mag zetten, staat op de kaart van de laadpaal
- Teken je je huis zelf, zonder kaart, dan legt Zonnepanelen de panelen op die buitenkant: trek je een buitenmuur recht, dan verandert het dak mee
- De kaart staat nog op één plek: bij Je huis › Vorm. Daar kies je ook de dakvorm en draai je de nok
- Daken en panelen heet Zonnepanelen en staat bij Energie: de panelen liggen op het dak uit Je huis, met de straat onder zoals in Je huis
- Bij de kaart staat de naamsvermelding van 3D BAG en OpenStreetMap
- Instellingen en Wat je huis kan tellen hetzelfde: wat er mist en wat er nog bij kan
- Staat er bij een tegel van Instellingen dat er iets mist, dan zie je op de telefoon bovenaan de tegel wat, met een tik ernaartoe
- Contract en prijzen, Meters en Licht en screens passen op de wand, ook met veel vaste kosten, meters of lampen
- De pagina Functies heet nu zoals de knop erheen: Licht, camera’s en weer
- De assistent weet van de laadpaal en de boiler, en zoekt bij "wat betekent …" eerst in de handleiding
- Wie alleen een andere taal spreekt dan Nederlands of Engels, zoals Frans of Duits, krijgt de app vanzelf in het Engels
- Het vraagteken bij de kop van Je huis en Apparaten opent een kort stukje over die pagina, in plaats van de hele handleiding
- Onder elk stukje staat wat er nog meer op die pagina uitgelegd wordt; een tik zet het in hetzelfde blad
- Het vraagteken is iets groter, makkelijker te raken op de telefoon
- De luchtvochtigheid staat alleen bij een apparaat dat hem zelf meet; die van de kamer staat bij Klimaat
- De luchtvochtigheid staat naast de temperatuur, in het blad van een kamer bij Klimaat en in het blad van een apparaat met de hand; meet het apparaat hem niet zelf, dan die van de kamer
- De zin bij een kamer zegt nu wat SunArc doet of zou doen, niet meer in de ik-vorm
- Een huis zonder zonnepanelen krijgt bij Apparaten, Vandaag, Instellingen en de assistent geen tekst meer over zon
- Op de wand past het blad van een airco op verwarmen weer: Helpen bij de cv staat daar op één regel
- Wat los in de tuin staat, staat niet meer als grijs vak op de begane grond
- Je huis › Buiten: het tuinhuis en het schuurtje zijn twee losse knoppen, zodat je ze allebei kunt hebben
- Waar staat het? toont ook de delen van een ruimte buiten, zoals het terras en de border in de tuin, onder hun eigen kopje
- Inrichten staat niet meer bij Instellingen: Wat je huis kan biedt het aan als er nog iets open is, en zoeken vindt het
- Bij Instellingen is de regel met de zonnewaaier één knop naar Wat je huis kan; de tweede knop ernaast deed hetzelfde
- Hoe ver je huis is en de knop Klaarzetten in Home Assistant staan nu op Wat je huis kan; een oude link komt daar uit
- Functies, de assistent, bewoners en Inrichten staan samen onder App en bewoners
- Elk klimaatapparaat staat er zelf met zijn taak, ook als een radiator het volgt. De radiator zegt welke thermostaat hij volgt, in plaats van Slim
- Een zone waar de radiator van de kamer meeverwarmt, krijgt geen melding Niets houdt meer, maar: verwarmt mee met de thermostaat
- Staat een airco met de hand aan, dan zegt de knop wat hij doet: Uit, terug naar je regeling
- Een stekker met een kamer staat klaar, ook als hij niet op zon staat
- Bij een airco of thermostaat kies je hier waar hij staat; wat SunArc ermee doet, kies je bij Klimaat
- Bij Toevoegen › Losse sensoren staan alleen sensoren van koppelingen als Modbus, MQTT of REST, geen sjablonen, helpers of het weer
- Een airco of thermostaat die op zon kan maar er niet op staat, zegt op zijn kaart: Op zon zetten bij Klimaat
- In het blad van een zone bij Klimaat, zoals de zithoek, kies je de taak van zijn apparaten. Bij de kamer staat een knop naar de zone
- Waar staat hij? in Je huis toont alle delen rond het huis; een deel kiezen zet het aan
- Een thermostaat of airco die ook de luchtvochtigheid meet, laat die zien in zijn regel en zijn blad
- Alleen kijken heet nu Doet niet mee
- Energie houdt alleen je panelen, de aansluiting, de meters, de prijzen en de verwarming
- Een zone met een eigen regeling, zoals de zithoek, zegt bij Klimaat welk apparaat hem regelt, met een knop naar de kamer waar je dat kiest
- Bij Klimaat staan wat een apparaat is en waarmee de kamer meet op twee regels, in plaats van afgekapt
- Het blad Wat SunArc doet leest nu als hele zinnetjes: "Thermostaat staat op 20° en staat stil" naast "Niets doen". Eerst stond er "Ook niets" onder "SunArc zou"
- De strook Wat SunArc doet is er alleen zolang SunArc meekijkt. Regelt SunArc zelf, dan zegt de zin boven het huis het al
- Helpen bij de cv zegt "Zou helpen sinds 07:36" en "zou 1× helpen" zolang SunArc de airco nog niet schakelt, en noemt de kamer zoals jij hem noemde
- Een kamer die mee verwarmt met de thermostaat van een andere kamer, heet in de bel "De wasruimte verwarmt mee met de thermostaat". Eerst stond er dat niets de kamer op temperatuur hield
- Een boiler die nog geen kamer heeft, staat toch in het huis: op de begane grond, in de kleinste ruimte. Geef je hem later een kamer, dan staat hij daar
- Ook in de bel: een apparaat dat op zon moet helpen zonder vermogen, een kamer waar niets op temperatuur houdt, terugzetten na met de hand dat niet lukte, een stekker die niet aanging op zon, een geplande taak die niet is gedaan, en een weersverwachting die zes uur wegblijft
- Een melding gaat vanzelf weg zodra het klopt. Is het een keuze die mag blijven, dan staat er Laat zo bij
- De grote kop op Thuis zegt alleen nog wat er in huis echt gebeurt. "Het huis wacht op zon" stond er ook als alleen SunArc wachtte en in huis niets. Dat staat nu in de strook
- SunArc zegt niet meer dat klimaat pas na 30 winterdagen zelf regelt. Die dertig dagen zijn een eenmalige test in het huis van de maker. Zelf regelen zet je straks per kamer aan. Aangepast in de rondleiding, bij Regeling en bij Wat je huis kan
- Draait SunArc op een eigen server, buiten Home Assistant? Met HEMS_LOKAAL_LEZEN=1 kan wie op die server zelf is de app lezen zonder inlog, bijvoorbeeld om mee te kijken bij een probleem. Bedienen vraagt altijd een inlog
- Draait SunArc op een eigen server, buiten Home Assistant? Met HEMS_DEUREN=1 kun je daar alles wat de add-on kan: met de hand bedienen, schakelaars en de knoppen van een IR-afstandsbediening, stekkers, laden, lijsten en meldingen op je telefoon
- Melden staat tot januari uit. SunArc krijgt een opknapbeurt, zodat alles makkelijker te vinden en te begrijpen is. De knop Meld een probleem zegt dat nu ook
- Bedankt aan iedereen die test. Door jullie meldingen is de app veel beter geworden. In januari komen er weer updates

**Opgelost**

- Tikte je op Thuis op te koud of te warm, of veranderde je iets bij De zon verdelen, dan verdwenen de tijden van Extra warm
- Bij een nieuwe installatie lukte het koppelen met Home Assistant niet, ook niet met Probeer opnieuw
- Op Thuis stond bij koelen de temperatuur voor verwarmen als doel
- Ging je op de telefoon vanuit een stap terug naar Inrichten, dan moest je soms twee keer tikken
- In het lichte thema waren sommige teksten slecht te lezen, zoals op het blad na de update
- Een lange lijst met wat er nieuw is, opende onderaan. Hij begint nu bovenaan, en de rondleiding wacht tot je hem sluit
- In het Engels paste niet alles op het scherm bij Energie en Je huis
- Bij een airco die een kamer als hoofdverwarming op temperatuur houdt, kon je het vermogen nergens invullen. Zo'n kamer kon SunArc daardoor nooit zelf regelen
- Stond een thermostaat op Eco, dan mislukte de proef met het vangnet. Ook kon SunArc hem dan niet warmer zetten. Nu gaat Eco er eerst af als er warmte nodig is
- Een thermostaat die uit stond, kon blijven melden dat hij verwarmde. SunArc dacht dan dat de cv brandde en zette een airco aan om te helpen. Nu telt uit altijd als uit
- Een airco helpt de cv weer pas als die echt een paar minuten brandt. Stond de thermostaat al langer aan, dan begon hij soms meteen
- Vraag je waarom een kamer verwarmt terwijl het doel al gehaald is, dan zegt de assistent dat nu ook. En hij schrijft gewoon verwarmen
- Een thermostaat die alleen aan en uit kent en niet zegt of hij verwarmt, telde bij Klimaat › Wie regelt niet mee. De kamer bleef daardoor dicht, ook al werd er elke dag verwarmd
- Veeg je naar rechts terwijl er een blad openstaat, dan ga je niet meer per ongeluk een pagina terug
- Slaan twee schermen precies tegelijk je huistekening op, dan mislukt het bewaren niet meer
- De verwarming gaat niet meer uit omdat een kamer even geen temperatuur heeft
- "Haal de taak van de verwarming weg" en "stop met verwarmen" zetten de verwarming niet meer aan. Is niet zeker dat je het warm wilt hebben, dan vraagt de assistent het eerst
- Verwarming buiten "tot 21:30" gaat nu om half tien uit, en niet al om negen uur
- Gaat een vraag niet over je huis of SunArc, dan zegt de assistent dat. Op "wat kost een ticket naar Rome" kreeg je eerst de kosten van je stroom
- Een vraag over een ruimte buiten, zoals "is het morgen warm", verandert nooit meer wat er gepland staat
- Een taak aanpassen maakt nooit meer stilletjes een nieuwe taak. Begrijpt de assistent niet wat er anders moet, dan blijft alles staan en zegt hij wat er nu gepland is
- De assistent begrijpt ook wat je telefoon verkeerd opschrijft, zoals "na elf uur" in plaats van "naar elf uur". Je kunt nu ook "verander de eindtijd van morgen" zeggen
- "Zet de keuken op 20 graden" zet de lamp niet meer op 20 procent
- De tekst op een gele balk is goed te lezen
- De pagina springt niet meer weg nadat je iets aanpast
- De assistent leest tijden bij verwarmen beter. "Zet de verwarming op 17:00" zette hem meteen op 17 graden, en "van vier uur tot middernacht" begon meteen. Gaat de verwarming buiten eerder uit dan je vroeg, dan zegt hij waarom
- Een vraag aan de assistent zet niets meer aan. Bij "Was het vannacht koud in de woonkamer?" ging de verwarming omhoog, en een vraag over een lamp of een screen kon die bedienen
- Bij SunArc op je telefoon bleef de stap waarin Tailscale een adres geeft open staan, ook als het al werkte
- Wie geen beheerder is in Home Assistant, kon SunArc met de nieuwste Home Assistant niet altijd openen
- De bel zei soms dat een apparaat weg was uit Home Assistant, terwijl SunArc het alleen zelf niet meer los liet zien
- Noemde je een lamp met de kamer erbij, dan kon een lamp met dezelfde naam in een andere kamer uitgaan
- In het lichte thema zijn de namen van kamers bij Je huis weer goed te lezen
- Je huis bewaarde niets meer als er een raam of deur van precies 30 centimeter in de tekening stond
- Heb je een schuur en een tuinhuis, dan staan ze nu allebei bij je huis op Thuis
- Een deurbel of camera aan een uitbouw of garage hangt op Thuis nu aan de goede muur
- Op de telefoon stopte de stem van de assistent soms vlak voor het einde van het laatste woord
- De losse app op je telefoon: inloggen werkt nu ook als Home Assistant op een andere poort staat dan 8123
- De naam van een stand uit Home Assistant, zoals Haard, staat veilig in de knop van het blad
- Op een smalle telefoon vielen op Thuis de microfoon en de laatste tabs half buiten beeld
- Verwarming buiten die je 's avonds aanzette, ging om 22:00 alweer uit
- Op de telefoon misten boven aan Te doen en Vast en gepland de hulp, de bel en het tandwiel
- Op een smalle telefoon viel bij Apparaten in Home Assistant het tandwiel half buiten beeld
- Een tik laag op de bel of het tandwiel ging soms naar de vorige pagina
- In Home Assistant kon de pagina vastlopen als je op het menu tikte, in de nieuwste Chrome
- De eerste keer dat iemand aanbelde, telde niet
- Een nieuwe naam in Home Assistant kwam pas veel later mee
- Zonder zonnepanelen verdwenen de vorm van je huis en je tuin na het bewaren bij Energie
- Op Vandaag paste het vak van de nacht niet in zijn kader
- In het voorbeeldhuis ging de zon van rechts naar links
- Bij Apparaten › Toevoegen ontbraken Zonwering, Camera's en Sensoren
- De kaart van de droger op Thuis opende Apparaten op de laatst gekozen soort. Nu opent hij het blad van de droger bij Witgoed
- Op Vandaag liep de buitentemperatuur door het kleine huis heen
- Een apparaat dat niet meer reageert, zegt het nu in gewoon Nederlands
- Een melding via de GitHub-app op de telefoon kwam zonder meldcode en versie aan, en bleef dan op nog open staan
- De titel van een melding brak midden in een woord af
- Na middernacht stond Morgen in de kop, maar lichtte de tab Vandaag op
- Hoe weet SunArc dit klapte na een paar seconden vanzelf weer in
- Lukte bewaren niet, dan stond de melding alleen bovenaan de pagina. Nu staat hij ook bij de knop waarop je tikte
- Een opslag die bleef hangen, hield alles wat je daarna veranderde tegen
- Een wasmachine of droger die nog niet in de lijst stond, had in een huis zonder panelen een lege kaart. Nu zegt hij wat hij doet en hoe SunArc hem op tijd kan starten
- De rij met soorten bij Apparaten schoof op de telefoon ook omhoog en omlaag, waardoor de streep onder de gekozen soort half wegviel. Nu schuift hij alleen opzij
- Bij een Samsung via LocalThings kon SunArc op Diagnose starten drukken in plaats van op Starten
- Een screen zag er op de kamerpagina uit als een rolluik. Nu is hij overal dezelfde screen
- Een paar zinnen bij Vandaag waren afgekapt of vreemd, zoals SunArc zou in de uitleg onderaan
- Een open blad van de droger of wasmachine liet de oude stand zien als hij intussen klaarstond. Nu komt de tijd voor uiterlijk klaar er meteen in
- Op de wand liepen bij Vandaag met veel kamers de teksten in elkaar. Nu krijgt elke kamer een korte rij en houdt de open kamer zijn ruimte
- Op de telefoon liep de zonneboog door de tekst bovenin. Nu blijft hij eronder
- Vandaag toonde 's nachts tot 06:00 geen kamers. Nu zie je dan de laatste zes uur
- Een deurbel met een pakketcamera, zoals de UniFi G6 Doorbell Pro: de gewone camera en de pakketcamera zijn nu twee camera's, en de bel toont de gewone. De beelden van UniFi heten vloeiend, scherp en klein
- Instellingen: elke knop zegt wat er achter zit. Je gegevens (met de back-up) en Versie zijn twee knoppen, de pagina App en bewoners heet zoals haar tegel, en Aansluiting en Meters heten zoals bij Energie
- Te doen (welke lijsten en agenda's, ook het afval) staat bij Extra's in plaats van bij Assistent, en Extra's zegt hoeveel er aan staat
- Het adres en de sleutel voor de koppeling met Home Assistant blijven te vinden, ook als de koppeling klopt. Zoeken vindt nu ook back-up, logboek, opnieuw beginnen, koppeling en taal op hun echte plek
- Je huis: bij een lamp van een lampgroep die apart staat, kies je nu meteen Als één lamp. Zet je de lampen apart, dan begint een lamp zonder eigen plek in de kamer van de groep, niet op een oude plek van vroeger
- Apparaten: de deur van een wasdroger of vaatwasser stond sinds 0.306.0 als een los apparaat in de kamer, met dicht sinds. Hij staat er niet meer
- Een deur- of raamsensor kwam niet in SunArc: alleen beweging en rook werden gevolgd. Nu staat hij bij Apparaten en in zijn kamer
- De deur van een wasdroger of vaatwasser telt niet meer als een open deur bij het leren
- Thuis: de kaart Vandaag kleurt de balken net als de grote kaart. Verwarmen is oranje, koelen blauw; wat een apparaat echt deed is vol, wat SunArc zou doen licht erachter. Ook de grote kaart kleurt nu elk stuk apart
- Thuis op de telefoon: de strook van wat SunArc doet valt niet meer over de regel met kamers die nog geen plek in je huis hebben
- Extra's: stond er een spraakassistent, AI-taak, lijst of camera gekozen die Home Assistant niet meer kent, dan werd geen enkele wijziging bewaard. Zo'n keuze staat nu op niet gekozen, en bewaren lukt weer
- SunArc wacht bij het bewaren van een bestand tot de schijf het echt heeft, zodat een stroomstoring nooit een leeg bestand achterlaat
- Te doen: een airco-filter staat er nu bij zodra er minder dan 20% over is, zoals een bijna lege batterij; bij Functies staat erbij wat het getal betekent
- Te doen: Nu doen heet nu Zelf doen
- Een smal muurtje dat op de kaart aan je huis vastzit, maakte het huis dieper en de voortuin korter; de voorgevel blijft nu waar hij staat
- Een berging of garage midden langs een zijkant maakte op Thuis de hele zijkant van die etage dicht; nu alleen het stuk muur bij die ruimte
- Op een iPhone in de app van Home Assistant stonden de vraagbalk en de tabbalk te hoog: de ruimte voor de thuisstreep telde twee keer
- Op een iPhone in de app van Home Assistant vielen de vraagbalk en de tabbalk half over elkaar
- Je huis: de muren tegen de buren liepen door tot de maat van de kaart, ook waar je het huis korter tekende
- In de app van Home Assistant op de telefoon stonden de tabbalk en de vraagbalk midden op het scherm in plaats van onderaan
- Een screen van Somfy io stond er als rolluik, en een gordijn of zonnescherm zonder soort in Home Assistant als screen. De naam in Home Assistant telt nu eerst: Screen, Gordijn, Zonnescherm, Rolluik of Rolgordijn
- De rondleiding: het licht volgt de pagina terwijl die nog laadt, en houdt op onder een hele rij in plaats van dwars door een kaart, grafiek of tegel. Bij Vandaag loopt het niet meer door de titel
- Bewaren bij Energie of Inrichten › Klimaat kon de prijs per GJ, de omslag van een hybride en wat er elektrisch verwarmt wissen
- Bij elektrisch verwarmen stond Helpen bij de verwarming, maar daar valt niets te helpen: de airco en de kachels gebruiken allebei stroom
- De icoontjes bij Wat SunArc ermee doet stonden niet midden in hun vakje
- Bij Verwarming stond een foutmelding over een stekker die er niet meer was, en dan bewaarde de pagina niets
- Bij een warmtepomp of stadsverwarming sprong de airco altijd bij, omdat er geen gasprijs was
- Het voorbeeldhuis gebruikte 's nachts 610 W, en de app noemde dat zijn sluipverbruik. Nu is het een gewone 100 tot 125 W
- Op de telefoon lag de kaart van de rondleiding over wat hij uitlegde, en bij Energie wees hij niets aan
- Bij Apparaten sprong het plaatje van een screen na een paar tellen terug naar open, terwijl hij nog naar de gekozen stand ging
- Bij het draaien van het huis op Thuis kwam een garage naast het huis soms over het dak heen
- Je huis kwam uit het geheugen nog niet zo snel als Energie
- Je huis en Energie rekenden in een groot huis elke keer alles opnieuw uit
- Een lange scènenaam werd in de tegel afgekapt
- Wat je huis kan en het welkom gaven een rode fout in de console terwijl SunArc alleen nog aan het rekenen was
- De assistent herkende een fout 429 van een taalmodel niet altijd als gratis gebruik op
- Eén lamp uit een groep kon je alleen apart bedienen door de hele groep los te zetten
- Bij Klimaat op de wand was de keuze Houdt op temperatuur afgekapt, en de graden raakten de schakelaar
- Op de telefoon brak bij Klimaat per kamer de naam van een apparaat per letter af
- De camerakaart bij Apparaten was een knop met knoppen erin
- Bij Het brein viel Werkt onder de knop Terug naar standaard
- Staan SunArc en SunArc beta samen op één Home Assistant, dan bewaart beta alles in een eigen map, en blijft de koppeling SunArc bij de add-on waar ze al aan hing. Staat er maar één SunArc, dan verandert er niets
- Staat je spraakassistent er nog maar is Whisper of Piper weg, dan zegt Klaarzetten dat, en opent Stem klaarzetten die add-on. De spraakassistent die er staat blijft
- De vinkjes lopen mee terwijl er iets gebeurt, met wat er nu loopt, en een fout staat in de stap
- Een ander Whisper-model staat er meteen als je de pagina opent
- Terug uit Home Assistant kom je weer op Klaarzetten uit, niet op Thuis
- Home Assistant herstart niet meer bij Klaar, precies als je wilt beginnen. Loopt het koppelen nog, dan wacht Naar Thuis tot Home Assistant terug is
- Bij Toegang stond dat een update geen herstart vraagt; dat klopte niet
- De back-up bewaart nu alles wat je instelde en wat het huis leerde, ook De zon verdelen, Klaar om bij de jacuzzi en de boiler, de schakelaars, de herinneringen, het thermisch model, de thuisaccu en het sluipverbruik
- Opnieuw beginnen laat het logboek staan. Wil je dat ook kwijt, dan is er Begin opnieuw zonder logboek; dat komt niet terug
- Meldingen in de bel zeggen na een update de tekst van nu, met de juiste link, en in de taal die je nu hebt
- Een telefoon met Engels krijgt de meldingen nu in het Engels
- Inrichten, stap 1: het standaardhuis heeft geen vraagteken meer, want het is een goed begin. De regel zegt dat van de kaart of zelf tekenen ook kan, bij Aanpassen
- Inrichten, Klaar: alles staat boven de knoppen, ook op de wand, en de assistent staat erbij: praten met je huis, met een taalmodel en je stem
- De uitleg over privacy zegt nu ook wat je zelf kiest: een taalmodel in de cloud bij de assistent krijgt je vraag en het gesprek, een spraakdienst in de cloud je stem
- Inrichten en Instellingen tellen je huis hetzelfde: apparaten en wat verwarmt of koelt apart, en kamers binnen apart van wat buiten ligt
- De uitleg van de add-on beschrijft weer de app van nu: Energie met Sluipverbruik, Aansluiting en Auto, Instellingen met Je huis, de bel, Meld een probleem en Back-up en versie
- De uitleg zegt precies wat naar buiten gaat: het weerbericht, met je plek afgerond op zo'n tien kilometer, en alleen als je erom vraagt de kaarten van je buurt, nooit je adres
- Veiliger in de add-on: SunArc neemt alleen nog aan wat via Home Assistant binnenkomt. Een andere add-on kon de app eerder bedienen zonder in te loggen
- Bij het starten zegt het logboek het nu als het comfort uit de app niet ingelezen kon worden, in plaats van het stil over te slaan
- Je huis, Erf: een buitenunit op het huis of de garage blijft daar staan. Hij sprong in de tekening terug naar zijn plek buiten
- Staat een radiatorknop open terwijl de cv niet brandt, dan zegt Thuis dat nu ook onder een kop als Frisse ochtend, en onder de kop van één kamer die verwarmd wordt, niet alleen als er niets te doen is
- Een radiatorknop met open klep telde als verwarmen, ook als de cv niet brandde. Thuis zei dan De woonkamer wordt verwarmd terwijl de thermostaat uit stond. Nu staat er bij de knop klep open, de cv brandt niet, en blijft de radiator in de tekening koud
- Je huis, Vorm op de telefoon: na het tekenen van een nieuw vak schuift de vraag Hoort het bij je huis? in beeld. Hij stond onder de tekening, en een veeg over de tekening haalde het vak weer weg
- Thuis tekent een lamp zoals je hem bij Je huis koos (een wandlamp, een staande lamp), niet meer alleen naar zijn naam
- Scèneplaatjes: Majestueuze ochtend, Robijngloed en Zonsondergang op de savanne krijgen hun plaatje
- Je huis, Erf: een strook die erbij komt of vrijkomt, hoort bij wat ernaast ligt (de oprit, de tuin), en wordt geen los vak Wat is dit? meer
- Je huis, Erf: een stuk weghalen naast het huis of een gebouw trekt de muur niet meer recht. Het gaat naar de oprit of de tuin ernaast
- Je huis, Erf: Terug naar het kadaster als je het erf zelf groter of kleiner trok
- Je huis: trek je een deel op maat, dan rekken de ruimtes erin mee
- Je huis, Vorm: een garage die je over een uitbouw van de kaart tekent, is nu aan te tikken, en de namen van garage en uitbouw staan niet meer op elkaar
- Je huis, Etages en kamers: zo'n garage kreeg geen eigen vak op de begane grond. Nu wel, ook als hij al getekend was
- Je huis: de etages tellen een zone niet meer als kamer zonder plek
- De stand van het huis: de balk kiest nu de belangrijkste kamer met een thermostaat, zoals de woonkamer. In 0.281.1 kon dat nog een andere kamer met een eigen thermostaat zijn, zoals de badkamer
- De stand van het huis: de balk met de dagdelen toont weer de graden van de kamer met de thermostaat, zoals de woonkamer. Hij toonde soms een kamer met alleen een airco, ook als het bericht erboven over de thermostaat ging
- Met de hand tot het doel er is: de zin zegt nu ook hoe laat het uiterlijk ophoudt, net als de tijd ernaast
- Je huis, Vorm: een uitbouw of garage die SunArc schatte voor panelen, kon je niet weghalen (Dat lukte niet). Nu wel
- Je huis: Waar is de straat? › een andere kant gaf Dat lukte niet als de kaart al vakken had getekend. Nu draait het huis met alles mee
- Je huis, Erf: een groot vak Wat is dit? buiten de kadastergrens (de rest van het geschatte erf) blijft niet meer staan
- Je huis, Erf: een tik op een schuur of garage op het erf gaf het blad van het huis. Nu heeft hij zijn eigen blad, met Weghalen
- Je huis, Etages en kamers: tik de muur tussen twee kamers en kies Open. Dan staat er geen muur maar een stippellijn, en zijn beide kamers zones van één ruimte, ook met een uitbouw. Elke kamer houdt zijn apparaten en regeling, en Thuis tekent er geen muur
- Je huis, Etages en kamers: kies je een gebied uit Home Assistant als zone van een kamer, dan gaan zijn apparaten zonder kamer mee in die zone
- Je huis, Etages en kamers: een zone die je zelf maakte, haal je weer weg met Zone ... weg; de apparaten blijven in de kamer
- Thuis op de telefoon: in Home Assistant in de browser, zonder het hele scherm, viel de tabbalk achter de vraagbalk; de vraagbalk en de bladen onderaan schuiven nu mee
- Auto: in het blad Laden viel de keuze Tot je de auto loskoppelt buiten beeld; nu staan de vier keuzes onder Hoe lang in twee rijen en heet hij Tot loskoppelen
- Energie: op de telefoon staat de naam Energie weer bovenaan
- Telefoon: in Home Assistant in de browser, zonder het hele scherm, viel de tabbalk onderaan buiten beeld
- Auto: gewone woorden voor de kabel: Aangesloten, Niet aangesloten en loskoppelen in plaats van erin en eruit, ook in de meldingen
- Auto: laadt de auto niet, dan staat er bij Laden geen 0 A meer
- Auto: geeft de auto de laadgrens niet door, dan staat er een link om hem zelf te kiezen
- Laden met de hand: een Zaptec krijgt hooguit eens per kwartier een andere stroom, want veel auto's houden niet van een stroom die steeds verandert
- Auto: een laadpaal die de kabel alleen in zijn stand zegt, zoals een Zaptec, laat nu zien of de kabel erin zit
- Auto: het bereik komt van de batterij, niet van een leeg bereik op brandstof en niet met de airco aan
- Auto: geven de auto en de laadpaal de laadgrens niet door, dan kies je hem zelf in het blad van de auto (80, 90 of 100%)
- Hoe ver je huis is: De auto op zon staat er alleen als Home Assistant een auto of een laadpaal heeft, en vraagt dus niet meer om een laadpaal in een huis zonder auto
- Zonnepanelen: een vleugel (een uitbouw zo hoog als het huis) heeft het dak van het huis dwars erop, met twee schuine kanten voor panelen
- Zonnepanelen: bewaren laat staan wat je in Je huis bij een gebouw koos, zoals een vleugel, een serre, de dakkapellen en het afdak
- Je huis: draai je het huis, dan blijven de kamers boven in een vleugel staan
- Je huis, Erf: de erfgrens is een groene lijn met stippen; sleep een rand of hoek met je vinger om het erf groter of kleiner te maken, en een hoek naar binnen voor een L-vorm
- Je huis, Erf: kies in het blad bij Erfgrens het kadaster, de schatting of een leeg vel (het huis plus 3 m); er gaat niets weg
- Je huis, Erf: wat buiten de erfgrens ligt, blijft grijs staan tot je kiest: Grens eromheen of Weghalen; het huis en de gebouwen blijven altijd binnen de grens
- Je huis, Standaardhuis: op de tab Huis staat je huis van voren, met de etages en hun kamers, het dak, de buren en wat rond het huis staat; tik een etage om er de kamers in te verdelen
- Je huis, Standaardhuis: in het blad kies je wat voor huis het is, zadeldak of plat dak, wat onder het dak zit en wat er rond het huis staat
- Je huis, Standaardhuis: de zin onderaan noemt nu Van de kaart en Zelf tekenen om terug naar je tekening te gaan
- Het huis zoals je het in Je huis koos staat nu ook bij de assistent, in Inrichten en in de film: getekend, of het standaardhuis als je dat koos of nog niets tekende
- Zonnepanelen: bij Het huis staan de letters van de dakvlakken op je getekende dak; een vlak aan de andere kant van het dak staat in de zin eronder
- De assistent licht de kamer waar het over gaat ook op in het getekende huis
- Je huis: bovenaan kies je hoe je begint, Van de kaart, Zelf tekenen of het Standaardhuis, met de versies en Opnieuw beginnen eronder
- Je huis: bij het Standaardhuis alleen Huis, Etages en kamers en Apparaten
- Je huis: naar Zelf tekenen met een kopie van de kaartvorm, een leeg vel of je eerdere tekening; eerst zie je wat er verandert
- Je huis: wat nieuw is in je indeling blijft bewaard, ook als je even een oudere versie gebruikt
- Thuis: met een getekend huis staat er nooit meer eerst het standaardhuis; bij een fout blijft de gloed staan tot je huis er is
- Lampen: de schakelaar gaat om zodra je tikt, op Apparaten, in een kamer, bij Favorieten en buiten; een tweede tik vlak erna telt niet, en hij blijft staan tot de lamp het doorgeeft (hooguit tien tellen)
- Je huis: bij Vorm kies je of een uitbouw één laag heeft of zo hoog is als het huis
- Thuis: een uitbouw zo hoog als het huis loopt door op de etages erboven, met het dak van het huis dwars erop en aangesloten
- Je huis: een getypte maat naast een muur zet de muur tot tegen de volgende muur, zoals bij slepen
- Thuis: de regen en de sneeuw vallen weer op het getekende huis, ook op de telefoon; eerst schudden ze alleen een beetje en leken ze stil te staan
- Je huis: een garage, schuur of carport die los staat, ligt op het erf als vast vak met zijn eigen naam, zoals het huis
- Je huis: bij Vorm kies je of een garage, schuur of carport bij het huis hoort of los op het erf staat
- Je huis: met een voortuin heet de tuin Achtertuin, en er kan een tweede overkapping bij
- Thuis: een serre staat er in een echt huis nu ook als glas
- Energie: bij Zonnepanelen en bij Meters leek het alsof er twee verschillende omvormers gekozen waren, terwijl het het vermogen en de teller van dezelfde omvormer waren
- Energie › Zonnepanelen: kiezen en bewaren lukte niet meer als de oude omvormer weg was, ook niet de richting en helling uit de 3D-kaart; die oude heeft nu een kruisje en valt weg als je de nieuwe kiest
- Energie › Meters: geen reeksen meer van een koppeling die al uit Home Assistant is, zoals een oude SolarEdge
- Energie › Zonnepanelen: de netmeter, een laadpaal en het piekvermogen van de panelen staan niet meer tussen de omvormers
- Zonnepanelen: komt een deel van de vlakken uit de 3D-kaart, dan zegt het kopje dat ook
- Thuis: de zon boven het huis staat er weer bij een huis dat je in Je huis tekende, ook zonder kompas
- Thuis: een serre staat er nu als glas, met spijlen in de muren en een glazen dak, in plaats van als een gewone uitbouw
- Thuis: een ruimte met een eigen naam, zoals Badkamer of Logeerkamer, telde als berging; de begane grond leek daardoor een dicht blok. Nu volgt de soort uit de naam, ook bij wat al getekend was
- Thuis: na een update of een korte storing komt je getekende huis vanzelf terug, ook zonder te vernieuwen
- Uitloggen kan weer: de knop staat op Bewoners bij jezelf, naast Ingelogd sinds, ook op de wand
- Zoeken op inloggen, en Bewoners in Instellingen en Inrichten, komen weer uit bij Bewoners
- Je huis: maak zelf een zone in een kamer, zoals de eethoek, met een eigen naam of een gebied uit Home Assistant
- Je huis: zet bij Vorm een gebouw erbij, ook zonder kaart: een uitbouw, serre, garage, carport of tuinhuis
- Je huis: stel per etage de hoogte in
- Thuis: je getekende huis valt niet meer terug op het standaardhuis. Alleen je keuze in Je huis telt
- Je huis: een gebouw kan ook een serre zijn. Die hoort bij het huis, zoals een uitbouw
- Je huis: een muur met de buren is alleen van jou, gedeeld en warm, of gedeeld en koud (een garage of berging van de buren)
- Je huis: sleep een binnenmuur tot tegen de volgende muur, dan gaat de smalle strook ertussen op in de ruimte ernaast
- Je huis: kies bovenaan Vorm hoe je begint: Van de kaart, Zelf tekenen of het Standaardhuis. Elke keuze bewaart je tekening
- Thuis: het standaardhuis staat er alleen als je dat kiest; de knop daarvoor bij Weergave is weg
- Inrichten noemt eerst hoe je begint, en gokt niet meer dat je huis vrijstaand is
- Je huis: de tabs heten Vorm, Dak, Etages en kamers, Erf en Apparaten. Het erf is een eigen tab, en het 3D-huis open je met de knop Bekijken
- Je huis: de etages links tonen per tab alleen wat erbij hoort, en een tik verandert nooit meer van tab
- Je huis: op de telefoon loopt een lange uitleg door naar een tweede regel in plaats van afgekapt te worden
- Je huis: Probeer de kaart opnieuw laat geen stuk van een getekend huis meer wegvallen, houdt je eigen dak en de gebouwen eromheen
- Je huis: het kleinste vak is 30 cm, zodat een meterkast te tekenen is. In een smal vak staat de naam rechtop, en een tik in het midden kiest het vak
- Je huis: een knop met een klokje opent de versies van je huis. Zet een eerdere versie terug, ook na een herstart; je huis van nu wordt eerst zelf een versie
- Je huis: begin opnieuw met alleen een etage, het erf, de vorm en het dak, of de hele tekening. Je ziet eerst wat weggaat en wat blijft
- Je huis: Probeer de kaart opnieuw maakt een proef met de kaarten van vandaag, naast je huis van nu. Per verschil kies je Houden of Overnemen; de panelen blijven zoals ze zijn
- Je huis: Definitief verwijderen haalt de tekening en alle versies weg, na een tweede tik. Kamers, klimaat en panelen blijven
- Na Terug naar automatisch is de melding meteen weg, niet pas na het volgende besluit
- Terug naar automatisch is een kleine knop naast Naar het apparaat, geen grote hoofdknop meer
- Terug naar je regeling haalt nu ook weg wat aan het apparaat zelf werd bijgesteld
- Op de wand past Tot 22:00 weer in zijn knop bij Hoe lang
- Je huis: de laadpaal staat bij Apparaten en sleep je naar zijn plek, net als een apparaat. Thuis zet hem daar neer: tegen de muur als hij er vlakbij staat, anders los op de grond
- Je huis: bij Vorm op de 1e verdieping staat een uitbouw van de begane grond nu met een stippelrand, en niet meer alleen zijn naam in een leeg vlak
- Je huis: koos je de muur tegen de buren toen de voorkant nog niet bekend was, en ziet de 3D-kaart hem aan de andere kant, dan vraagt Je huis het nog één keer
- Thuis: op een korte oprit staat de auto er nu ook, wat korter getekend
- Thuis: een bijkeuken krijgt geen keukenblok meer
- Je huis: de straat kies je altijd zelf. Weet SunArc niet waar de straat is, dan vraagt het dat, ook als OpenStreetMap geen antwoord gaf (met Opnieuw proberen)
- Je huis: tik een muur aan om hem te delen met de buren, ook alleen een deel ervan of de voorkant
- Je huis: een uitbouw die eigenlijk de garage is, maak je garage zonder iets weg te halen
- Thuis: je getekende huis staat er ook als je ruimtes alleen een eigen naam gaf, met de kamers zonder plek eronder
- Je huis: een andere vorm kiezen, zoals zonder kaart, en weer terug haalt nooit meer je deuren, ramen of Buiten weg. Elke vorm wordt apart bewaard, ook na een herstart
- Je huis: Buiten begint niet meer vanzelf opnieuw als je huis veranderde. Je huis vraagt het eerst
- Je huis: een etage weghalen of een andere vorm kiezen zegt eerst wat er weggaat of bewaard blijft
- Je huis: een gebouw dat je zelf aanwees blijft staan, en na een garage op maat lukt draaien weer
- De assistent: viel het geluid van de stem weg, dan konden er twee stemmen tegelijk praten. En tikte je hem stil vlak voordat hij begon, dan praatte hij toch. Nu praat er altijd hooguit één stem
- De assistent: staat voorlezen uit, dan blijft het afscheid na "Nee, dank je" weer even staan
- Met de hand: zette je meteen na een herstart van SunArc iets aan met een eindtijd, dan kon hij die eindtijd vergeten. Dan bleef het aan staan. Nu leest hij eerst wat er al liep
- Verbinding: na een herstart van Home Assistant nam SunArc al besluiten terwijl nog niet alles geladen was. De stand kon dan even op Afwezig springen. Nu wacht SunArc tot Home Assistant klaar is, hooguit 5 minuten
- Verbinding: veranderde een apparaat terwijl Home Assistant opstartte, dan kon SunArc denken dat jij het had bijgesteld. Dat gebeurt nu niet meer
- Vandaag: op de telefoon liepen bij Gisteren de dagen onder Zo klopte de verwachting buiten het vak. Nu staan er hooguit zeven dagen naast elkaar
- Opbrengst en Stroom nu: wat er nu aan staat, miste elke airco en stekker met een eigen meter. Die zie je nu wel, met wat ze gebruiken. Dat geldt ook voor een stekker die je in de kamers verbergt
- Stekkers: gaf de meter van een stekker zijn vermogen in kW, dan stond er veel te weinig. Nu klopt het
- Verbinding: na een herstart van Home Assistant lag SunArc vaak ruim tien minuten stil. Nu blijft hij het proberen, meestal tot kort nadat Home Assistant terug is. Dat geldt ook als Home Assistant nog opstart en niet goed antwoordt
- Verbinding: viel het netwerk of de stroom van Home Assistant weg, dan kon SunArc blijven rekenen met oude metingen. Nu vraagt hij steeds of Home Assistant er nog is. Krijgt hij twee keer geen antwoord, dan verbindt hij opnieuw
- Vandaag: een tik op Gisteren deed niets tot alles binnen was, en soms stond er dat er niets gebeurd was terwijl de pagina nog laadde. Nu zie je meteen Gisteren, met Even laden tot de gegevens er zijn
- Vandaag: bleef de pagina na middernacht open, dan stond bij Gisteren nog de dag daarvoor. Nu haalt de pagina de nieuwe dag op
- Witgoed: in een Engels Home Assistant kon één machine van Home Connect twee keer in de lijst staan, en gebruikte SunArc soms de verkeerde sensor om te zien of hij mag starten. Stond hij op zon, dan blijft die keuze bij dezelfde machine
- Witgoed: staat dezelfde machine via Home Connect en Home Connect Alt in Home Assistant, dan telt hij nu ook met Engelse namen één keer
- Apparaten en Toevoegen: typte je iets in een blad, zoals de maat van de thuisaccu, de accu van de auto of het vermogen van een stekker, dan kon dat verdwijnen als de pagina ververste. Nu wacht het blad tot je klaar bent met typen
- Apparaten en Toevoegen: veranderde je kort na elkaar twee dingen in een blad, dan kon de tweede keuze de eerste wissen. Nu worden ze na elkaar bewaard
- Sluipverbruik: op een druk toestel bleef het veld voor de reden soms open na Enter, terwijl je antwoord al bewaard was. Ook Escape sluit het veld nu
- Je huis: Bewaard kon er al staan terwijl je laatste wijziging nog niet bewaard was. Deed je daarna iets waardoor de pagina opnieuw laadde, zoals een kamer verbergen, dan kon die wijziging verdwijnen
- Bijwerken: na een update kon in de bel nog staan dat de nieuwe versie klaarstond, terwijl die al draaide. De bel, het venster en de knop Bijwerken kijken nu alle drie eerst welke versie er draait
- Regeling: een elektrische verwarming op zon zonder stroommeter telde ook mee als hij aanstond maar niet verwarmde. Daardoor rekende SunArc op zon die er niet was. Nu telt hij alleen mee als hij echt stroom kan vragen, en nooit voor meer dan je huis vraagt
- Apparaten: De airco's telt alleen nog de airco's. Eerst kon daar ook een andere verwarming bij zitten
- Je huis: in het huis van opzij bij Dak stak de lijn van het plafond door het schuine dak als de goot aan één kant lager is. Die lijn en de vliering stoppen nu bij het dak, net als de vloeren
- Je huis: was er al getekend en lag de straat aan een andere kant, dan kon je alleen Laat zo kiezen en bleef je huis gedraaid staan. Daardoor klopten ook de garage, de buren en het erf niet. Koos je dat eerder, dan komt de vraag nu één keer terug
- Met de hand en taken: tot dagdeel stopt nu als het volgende dagdeel begint, volgens jouw tijden bij Comfort. Vóór 22:00 was het altijd 22:00, ook om 05:15. 's Nachts blijft het hooguit twee uur. Tot het doel houdt zijn eigen uiterste tijd
- SunArc beta: de app ziet zijn eigen updates weer, en Zoeken naar updates werkt. Je ziet alleen wat nieuw is sinds jouw versie
- Add-on: datums, dagen en getallen staan in je eigen taal. Vandaag bij De motor, Vandaag overslaan bij De zon verdelen en de vragen per dag bij Praten werken er nu ook
- Je huis: in de add-on bewaarde SunArc niet wat Kijk wat de kaarten vinden vond, zoals de straten en de voorkant. Een kaart kiezen kon wel, waardoor je huis gedraaid kon staan. Is dat zo, kies dan bij Vorm Zonder kaart, laat de kaarten opnieuw kijken en kies je kaart weer. Je tekening blijft bewaard
- Je huis: tekende je iets en veranderde je daarna bijvoorbeeld de naam van een etage, dan kon je tekening weer verdwijnen
- Je huis: in een huis met twee etages kun je nu ook een tweede verdieping toevoegen
- Je huis: een kamer zonder eigen soort heeft nu ook een icoon in de lijst
- Je huis: wat voor huis het is, hangt niet meer af van de voorkant. Was die nog niet bekend, dan kon een huis in een rij vrijstaand lijken
- Je huis: staat er een garage tegen de zijmuur, dan staat de maat van die muur niet meer over het woord Garage
- Thuis en Je huis: een huis met twee etages en alleen een vliering wordt nu goed getekend. De bovenste etage heeft een plafond en het dak erboven is dicht. Heet de bovenste etage Zolder of heeft je huis drie etages boven de grond, dan is het een zolder onder het dak
- Je huis: weet SunArc de voorkant nog niet, dan is dat de straat van je adres als je de kaarten laat kijken. Dat geldt voor een vorm van de kaart, zolang je daar nog niets op hebt getekend
- Je huis: de goot komt van het dak van je huis, en niet meer van een lage garage of een afdak in hetzelfde gebouw op de kaart
- Een nieuw huis: een etage die in Home Assistant Buiten of Tuin heet, komt bij Buiten, op welk niveau hij ook staat. Een overkapping of pergola ook
- Daken en panelen: als je daar iets bewaart, blijven de straten en de weggehaalde gebouwen van Je huis staan
- Te doen: op de telefoon valt het knopje van de schakelaar bij Vast en gepland niet meer buiten zijn vak
- Is een wasmachine, droger of vaatwasser via twee koppelingen verbonden, zoals Home Connect en Home Connect Alt, dan vindt SunArc hem één keer. In 0.256.1 kon hij dubbel bij Toevoegen en De zon verdelen staan
- SunArc vindt een wasmachine, droger of vaatwasser die op afstand kan starten nu ook als Home Assistant in een andere taal staat of als je de entiteiten hernoemde. Dat werkt met Home Connect, Miele, LG ThinQ en SmartThings
- Apparaten: het getal op Toevoegen is nu altijd gelijk aan Nieuw gevonden. Een laadpaal, auto of thuisaccu die je verborg, telt niet meer mee
- Losse lampen tonen: staat een groep er al door een lamp die in Home Assistant verborgen of uitgezet is, dan klopt de uitleg bij de schakelaar nu ook
- De hogere stand voor een verwarmende airco uit 0.255.0 is teruggedraaid. De uitleg daarbij klopte niet: uit metingen bleek dat de airco’s niet stilvielen. Alleen bij helpen bij de cv kan een airco nog hoger staan dan het doel, hooguit 2°
- Wat je huis kan › Verwarmen per kamer: een airco die de kamer op temperatuur houdt, telt nu mee. Wie met airco's verwarmt, ziet niet meer Radiatorknoppen nodig
- Wat je huis kan › op zon: zei je bij Inrichten dat er panelen zijn, maar zitten ze nog niet in Home Assistant, dan staat er Omvormer koppelen in plaats van Zonnepanelen nodig, met een knop naar Energie
- Wat je huis kan › De auto op zon: hier stond altijd Laadpaal nodig, ook als er al een laadpaal was. Nu staat er wat echt ontbreekt: een laadpaal, zonnepanelen of een slimme meter. Is alles er, dan kijkt SunArc mee en zegt hij op de pagina Auto wanneer er zon over is
- Wat je huis kan › Goedkope uren: een prijs per uur bij Energie telt nu ook als dynamisch contract
- Wat je huis kan › Thuisbatterij: de som van een jaar per uur hield de hele app een halve minuut op, ook de weg terug naar Instellingen. Nu is hij in een fractie daarvan klaar, blijft hij bewaard na een update, en staat er een nette wachtstand tot de cijfers er zijn
- Ook het sluipverbruik en andere sommen per uur zijn veel sneller klaar
- De onderdelen van SunArc zijn bijgewerkt, en het image bevat alleen nog wat nodig is om te draaien. Dat haalt bekende kwetsbaarheden weg die een scan vond
- Een apparaat dat ook op zon mag, zoals elektrische vloerverwarming, telt niet meer als vrij te maken stroom zolang het verwarmt omdat de kamer te koud is. Zo verwarmt een airco niet op zon met stroom van het net
- Het logboek noemt bij het opstarten geen apparaat meer dat Home Assistant nog niet heeft laten zien, zoals een radiatorknop die gewoon meedoet
- SunArc zag een stand die je oude regeling op vaste tijden zet, zoals om 06:00, soms aan voor iemand die het apparaat zelf bijstelde. Nu niet meer
- Instellingen › Klimaat toonde nog Soort verwarming. Daar staat nu Meten en regeling; de soort verwarming en De zon verdelen staan bij de tegel Energie
- Een paar zinnen zeiden nog dat je Op zon aanzet in het blad van een apparaat. Ze wijzen nu naar De zon verdelen, net als zoeken, Hulp en Wat je huis kan
- Klimaat: bij een zone vielen de knoppen Met de kamer en Eigen regeling over elkaar
- Sluipverbruik: het pijltje naar eerdere nachten is met een vinger makkelijker te raken
- Opbrengst: zon en net vielen op de wand onder Per apparaat en Per dag buiten de kaart
- De boiler zei "opwarmen" en "bijwarmen"; dat is nu verwarmen
- Inrichten › Klimaat: de keuze per toestel had sinds 0.234.0 geen opmaak meer
- Bij het draaien van het huis op Thuis verscheen soms ineens het poppenhuis: bij sommige hoeken stond de auto achter het huis en lukte de tekening niet. Dat is opgelost, en lukt een tekening ooit niet, dan blijft de vorige staan
- De bundel licht van de zon wees boven het dak uit; nu valt hij weer op de panelen
- De zonneboog liep op een breder scherm (16:9) door de kop van Thuis; daar vervaagt hij nu, en de zon blijft te zien met een zachte gloed achter de tekst
- Rechtsboven op Thuis stond bij klimaat buiten de regeling, zoals in een ruimte buiten, een code in plaats van de naam
- Met de hand verwarmen tot 22:00 lukte 's ochtends niet: de dienst weigerde alles verder dan twaalf uur weg, en voor tienen ligt 22:00 verder weg. Nu mag het tot een dag
- In het getekende huis vlogen blauwe streepjes door het beeld als een airco aan stond: de ventilator van de buitenunit draaide om de hoek van de tekening in plaats van om zijn eigen midden
- In het getekende huis blaast een airco die verwarmt nu oranje lucht en een airco die koelt blauw, naar wat hij zelf doet
- In een kamer werden meubels afgesneden: de zijkant van de kast door de muur erachter, het nachtkastje door het bed
- Bij Je huis › Vorm stond het draaiende icoon door de tekst De kaarten zoeken
- Een raam onder een dakkapel werd als dakraam over de dakkapel getekend
- Een kamer met vloerverwarming kreeg vanzelf een radiator
- Een tuinhuis in de tekening: de pui zit onder het overstek, en de palen lopen door tot het dak
- Een raam in de verdieping boven het afdak bleef bewaard maar verdween bij het laden
- Een deur die naar buiten draait viel bij Je huis › Kamers buiten beeld
- Het afdak liep door de ramen van de verdieping erboven
- Het huis zoals getekend: een zolder die als berging begon, had in de tekening geen naam en geen temperatuur
- Je huis › Huis: een gebouw dat los op het erf staat (een tuinhuis van de kaart) hing als los dak in de verte, en maakte het huis kleiner in beeld
- Je huis › Vorm: een gebouw op maat trekken schoof het opzij als het huis op de kaart samen met de garage één gebouw is
- Je huis: wordt je huis op de kaart dieper of breder, dan blijft er geen strook "Wat is dit?" langs de gevel over; de kamers ernaast lopen door tot de gevel
- Je huis: een garage van de kaart die je eerder aanwees, krijgt vanzelf de goede maat (zonder het schuurtje erachter); weghalen en opnieuw aanwijzen hoeft niet meer
- Je huis: een smal aanhangsel achter de garage (een schuurtje dat op de kaart vastzit aan het huis) telt niet meer mee in de garage; de garage krijgt zijn echte lengte en breedte
- Je huis › Buiten: staat een woning tegen de garage, dan ligt de erfgrens ook daar strak tegen de garage, niet alleen tegen het huis
- Je huis › Vorm: bij Kijk wat de kaarten vinden wordt eerst bewaard wat je net tekende, en pas daarna gemeten
- Je huis › Buiten: het huis op het erf heeft altijd precies de vorm van je huis. Een tekening waarin het huis het halve erf besloeg, herstelt zich: Buiten begint dan opnieuw zoals de eerste keer
- Je huis › Buiten: staat er volgens de kaart een buurhuis tegen je huis (twee-onder-een-kap), dan ligt de erfgrens aan die kant tegen je huis
- Je huis › Buiten: een tik op het huis opent zijn blad, met Naar binnen en Vorm aanpassen, in plaats van meteen naar de begane grond te gaan
- Je huis: een strookje van een paar centimeter zonder naam (een verschil in afronding met de kaart) gaat op in het vak ernaast
- Je huis › Vorm: een garage of tuinhuis van de kaart die je aan je huis toewees, verdween van de begane grond (het staat op het erf). Nu blijft het te zien met "bij Buiten", en het blad heeft Naar Buiten, het dak en Weghalen
- Je huis › Vorm: opnieuw kijken bij dezelfde kaart haalt nu ook de dakvlakken en de hoogtes van 3D BAG op; een huis dat zijn kaart al eerder koos, kreeg daardoor geen scheef dak en geen dakkapel. Een dakvorm die je zelf koos, blijft
- Opbrengst: een klein blok in de stroomtekening, zoals de elektrische haard, had zijn naam naast Rest van het huis staan
- Je huis › Buiten: de erfgrens schuift tot tegen het huis of de garage, zoals bij een twee-onder-een-kap; een strook tuin langs de rand mag helemaal weg
- Je huis › Buiten: bij Wat is dit? staan ook plekken die er nog niet zijn, zoals de voortuin; kiezen zet hem erbij, met dit vak
- Toevoegen zei bij een soort zonder apparaten twee keer dat er niets gevonden was
- Inrichten gaf op een eigen server een fout in de browser bij de stem in huis
- Op de telefoon loopt de tekst van de assistent weer mee met de stem, in plaats van grijs te blijven tot hij klaar is
- Op Thuis opende een tik op de zolder de panelen: het dak lag erboven
- Een apparaat zonder kamer kon je niet verbergen; nu staat Verbergen ook bij Waar staat het?
- Een verborgen apparaat dat je terughaalde, stond daarna zonder kamer; nu komt het terug waar het stond
- Bij Apparaat toevoegen stonden de knoppen van Wat is er nieuw onder elkaar, met Oké als een wit vak
- Een zone terugzetten op Met de kamer mee werd niet overgenomen als die zone op zon stond: de volgorde op zon noemde hem nog. Nu valt hij daaruit, en neemt de regeling de nieuwe indeling over
- Een verborgen stekker stond bij Toevoegen › Stekkers nog als klaar, met een vinkje bij Nog geen kamer. Wat verborgen is, staat nu alleen bij Verborgen
- Bij Losse sensoren stonden de regen van Buienradar en andere gegevens van command_line of REST. Daarvan staat nu alleen wat een vermogen, stroom of kWh meet
- Een stekker zonder kamer stond twee keer bij Nieuw gevonden en in de bel
- Op de telefoon schoof Losse sensoren opzij door een lange naam of stand
- Op de telefoon opende Buiten in Je huis zijn blad onder de tekening, buiten beeld
- Een stekker die bij een schakelaar hoort, zoals die van een kachel, stond ook nog als los apparaat zonder kamer in het huis. Hij hoort bij de kachel
- Helpen bij de cv paste niet op de wand. Stopt, pomp sparen en stil staan nu naast elkaar
- De stand van het huis zei "zou bijspringen" terwijl de airco uit stond. Wat SunArc zou doen, staat nu alleen in de strook
- In het lichte thema waren de wolken niet te zien en was "Kijkt mee" in de strook te licht. De wolken zijn grijs, de tekst is donkerblauw
- In het blad Wat SunArc doet stond bij een thermostaat soms een code, zoals "heat_cool naar 18°". Nu staat er "verwarmen of koelen naar 18°"
- De melding over een kamer waar niets op temperatuur houdt, noemde de kamer bij een oude naam. Nu heet hij zoals in je indeling
- Thuis op de telefoon: met een naam en twee bewoners werden de begroeting en de stand allebei afgekapt. De stand staat nu op een eigen regel onder de begroeting
- Het blad Wat SunArc doet op de telefoon: een kamernaam zoals Woonkamer brak midden in het woord. De naam staat nu op een eigen regel, met de temperatuur erachter
- Op het startscherm heette de beta nog SC beta, met het oude icoon. Nu heet hij SunArc beta, met het teken van SunArc. Een app die al op je startscherm staat, krijgt het mee zodra je browser hem bijwerkt, of als je hem opnieuw toevoegt
- Kamers en indeling: kreeg een sensor of thermostaat in Home Assistant een andere naam, dan kon niets in de indeling meer bewaard worden (meten is een lijst van hooguit zes bekende sensoren). Die oude naam valt nu weg en de rest wordt bewaard. Zet het apparaat daarna opnieuw in zijn kamer
- Apparaten › Toevoegen › Losse sensoren: in het zoekveld kwam elke letter vóór het woord te staan. De cursor blijft nu waar je typt
- Een thermostaat of airco die even wacht, heet op Apparaten nu Wacht. Alleen wat echt op zon wacht, heet Wacht op zon
- Op de pagina Auto was Laadt op zon in het lichte thema niet te lezen
- De knop terug bovenaan een pagina is op de telefoon groot genoeg om te raken

*English*

**New**

- Times of day can now also begin on the half hour, such as preheating at 06:30. The bar gives the morning more room, so the times are easier to move
- For each room you choose whether preheating uses the boiler only, or the air conditioner as well. Boiler only is the default: the air conditioner then stays quiet until the day begins
- In the example house, SunArc now controls by itself. Automatic control is on in the living room and the attic, and in the bathroom you turn it on yourself to see how it works
- At Climate, Measuring and control, you fill in what an air conditioner draws at most. If you do not have the rating plate, you choose the size. SunArc uses that for your main fuse, only when it turns on. What it usually draws, SunArc learns by itself if the air conditioner reports its usage
- An air conditioner often measures warmer than it is in the room, and then stops too early. SunArc learns the difference and sets it that much higher when heating. You see this at Measuring and control and can change it yourself. If the air conditioner already works with the sensor in the room, nothing changes
- Automatic control is now at the top of Climate, with a switch per room. You see right away what SunArc does, which room is ready and how many more days it measures. The same switch is on the page of each room. This used to be called Who is in control
- SunArc can now control your heating and air conditioning itself, per room. At Climate › Who is in control you see which room is ready and what is still missing. Everything is off until you turn it on, and you can always stop
- A safety net in Home Assistant: if SunArc fails, the rooms it controls are back as they were after 15 minutes, and you get a notification. You test the safety net first, with one tap. For this you update the integration to 2.3.0
- Extra warm: a room warmer at set times, such as a bathroom around a shower. Choose at Climate › Parts of the day what time, which days and how warm
- Do you have a heated space outside, such as a shed or garden house? Its sheet says how much power the heating draws: about how much when it is off, and measured when it is on. If it is too much for your main fuse now, you see that before you turn it on
- Remove a planned task with an ordinary sentence, such as "remove the heating task". The assistant says what is gone, asks which one you mean if there are more, and "undo that" puts it back
- Does a power meter measure your electric heating? Link it at Climate › Measuring and control. You then see what it draws now, and SunArc learns by itself how much it draws when it is on
- Ask the assistant what is lit, whether the screens are closed, how warm it is in a room, how cold it was outside yesterday, or when the sun sets
- The assistant changes what is planned, with an ordinary sentence. After the heating say "it should stay on until 00:00", or after a light "change the time to 17:00". If more is planned it asks which one, and "undo that" puts it back
- Ask why something happened. "Why did the heating turn on last night?" gives the time, how warm it was and what SunArc would do or did, with the reason. Also how long the air conditioner ran yesterday, or how much power the dryer used last week
- The assistant knows the whole manual, also through Home Assistant. Ask how something works or where you set it, and you get the part with a button that takes you there
- The assistant knows itself. Ask which version you have, what is new, which notifications there are, or how your main fuse and the night are set
- The manual is a page of its own, with everything SunArc does and how to set it up. You find it in the sidebar of the tablet and in the menu on the phone, and you can search it
- Maybe you mean this? When you type something under Report a problem, SunArc shows the matching part of the manual right away. Often it is already possible
- The sidebar on the tablet slides open with a tap or a swipe. You then see what is going on per page, and jump straight to your settings
- You set up Talk to your home step by step: where the voice comes from, what you need for it, which voice, and trying whether it works
- Give a device its own name with the pencil on its card
- If SunArc Link is still missing in Home Assistant, the bell says so, with why you need it and a button to add it. Later is fine too: SunArc asks again in a week
- SunArc Link has its own logo, so you do not mix it up with the app in Home Assistant
- Settings › App and residents › Version also shows which version of SunArc Link is running, and whether it works
- SunArc on your phone with an icon of its own, without Home Assistant around it. Prepare it in Settings › App and residents: it works with Nabu Casa, with Tailscale or with your own address, and SunArc sees what is still missing
- Adding someone takes four steps: who it is, what they become, how the home knows they are there, and a code for the phone
- You now choose the bell sound in the notifications panel itself: tap the speaker for on or off, which sound, how loud, and quiet at night
- The bell can also sound on your phone, as long as SunArc is open there
- In Your home, put a photo of your floor plan under your drawing: set four points on the corners of your house and trace the rooms
- Ask the assistant about another period, such as how much electricity was used last month. It works for yesterday, a week, a month or a year, and also for gas, solar, what you fed back and costs
- On the phone the date is now below the clock. Tap the clock for your day: the week, the sun, and your appointments, waste collection and reminders for this week and next
- Who lives here? under Set up shows every profile from Home Assistant. For each one you choose resident, screen or guest, with a phone and a wall screen beside it that show what that does
- The first time you log in, you choose whether you are visiting or this is a tablet on the wall. If you live here, it says who to ask
- Did the assistant misunderstand you? Tap your sentence, correct it and send it again
- If only the room was unclear, it asks which one you mean
- Ask the assistant how much power the house is using now
- On the phone there is now a menu at the top left, with your settings, the help, Report a problem and To Home Assistant together. Swiping right opens it too
- A garden room, shed or garage with its own heater stays on until a time you choose, separate from the time of day in the house
- Ready at: choose how warm and what time, and SunArc turns the heating outside on in time. It then shows between your tasks and on the day arc under Regular and planned. You get a notification when it turns on, and another a quarter of an hour before the end, with One more hour and Off now
- Such a space is on Today under Outside, on days when something happens. Under Climate you can choose always or never
- Tell the assistant: I want to sit in the garden room at eight, or: heat the garden room to 19 degrees at eight. It says when the heating turns on
- Drawing your home goes step by step: the street, the outside, the rooms and the garden, one question at a time. You can also continue later
- While drawing you pick from the rooms in Home Assistant, even if they have no devices yet
- If SunArc cannot find your home on OpenStreetMap, the map in the Netherlands comes from the government (PDOK)
- CO2 shows in the room, at the sensor and in the assistant. The bell reports it when a room stays above 1200 ppm for fifteen minutes, not at night
- More than one doorbell, each with its own camera
- The notification bell can make a sound: choose it per screen under Settings › Extras. It is off until you turn it on
- The example home is completely filled: with a past, rooms that respond to what you do, and twelve things to try
- Eufy: live view of the doorbell and cameras, as video
- Eufy: a person, pet or vehicle counts as a camera detection
- Standby use: a night when the car was charging, SunArc sees for itself from the charger. That part is grey in the bar, and you get no question or notification about it
- Today: the solar panels lie on the roof of the small house, fuller as they give more
- Report a problem: if you report on beta, you hear when it is on beta; if you report on main, when it is on main. When it is ready on beta, main says it comes in the next version
- Today on the phone: the header shows how much sun there is at the chosen moment
- For a room between heated rooms, the explanation says why it hardly cools down
- Today: looking ahead uses the device that really heats the room, such as the boiler, not an air conditioner that only helps
- SunArc learns how fast the boiler heats from the mornings in pre-heating, when the air conditioner is off
- Climate: Cooling from the grid shows the temperature right away, like Above 27°
- In a home without solar panels, appliances say on time instead of on solar: SunArc starts them so they are done by the time you choose
- A washing machine, dryer or dishwasher starts on sun through every integration: Home Connect, SmartThings, LocalThings, LG ThinQ and Miele, each in its own way
- The card names the button on the machine, such as Remote Start or Smart Control, and the sheet says how SunArc starts it
- Today has a scale with degrees beside the open room, and a dot at the lowest and highest point of the day
- On the right of Today you see how fast the room drops without heating, per hour, next to what the heating and the sun do
- A screen, roller shutter or roller blind under Devices has an upright slider: open at the top, closed at the bottom. A curtain slides sideways
- SunArc finds a Samsung washing machine or dryer through LocalThings too
- The sun on Home only appears in the drawing once it is up. Before that you only see the arc with the sunrise time
- The light of the sun falls on the side of the house that is in the sun, weaker just after sunrise and before sunset
- Your reports are in the Report a problem sheet: next to the form on the wall, as a second part on the phone. What is fixed asks whether it works now
- Works now puts a sentence on your clipboard to paste in your issue; then the issue on GitHub is closed. Still not working opens it again
- A reply to your report on GitHub shows up too, also for a question or an idea. The app checks a few times a day, read only, and you can switch that off
- On the phone, Report a problem is on Home next to the bell, with a yellow number when there is something to test
- SunArc beta says it is the beta: a small beta label by the logo, beta after the version number, and SunArc beta in the Home Assistant sidebar
- Today: a room with only a meter, such as the hall, is shown too, as a ribbon and in the small house. SunArc watches and controls nothing there
- Today: when a room is heated by a boiler SunArc does not see, SunArc learns when that usually happens. Ahead then shows Heating on, as usual
- Today: each room is a ribbon in the colour of its temperature, from 06:00 today to 09:00 tomorrow. Drag across the ribbons to look back or ahead, also with a finger. Yesterday, Today and Tomorrow set the time in place
- Today: ahead shows how warm each room gets if SunArc would do what your comfort asks, and when the boiler or the air conditioner would switch on. Dotted beside it: how it would go without
- Today: on the right a small house with each room in its colour, and the story of the room you pick. How long it keeps its heat, what the device does per hour, what the sun does and what is coming
- Devices: a new kind, Sensors. Window and door sensors, motion sensors, smoke alarms and separate room meters, each with what it measures and where it is. Only real devices, no sensors that Home Assistant calculates itself
- Your house: drag a window or door sensor onto its door or window and it snaps on. While a door or window to the outside is open, that quarter hour does not count for learning
- Your house: a lamp group shows as one lamp, with the number of lamps next to it. Tap it and choose Each lamp apart to give each lamp its own place
- Residents: Add someone › A screen lists the Home Assistant accounts SunArc does not know yet. Choose one and it is a screen right away; sign in with it on the tablet
- Residents: Add someone now also has A screen, with the code and what to do on the tablet
- Residents: if a tablet came in as a guest, the main user can turn that guest into a screen
- Your home: when you pull an outside wall inward under Shape, SunArc asks whether the roof sticks out there. If not, the roof gets shorter too
- Your home: a flat part of the 3D map can be an extension, with a depth you set yourself. The map only sees what sticks out past the roof
- Your home: for a staircase you choose what is underneath: a stair cupboard, a meter cupboard or a room
- Your home: a room you already have can become a zone of the room next to it, with its devices
- On the phone you can also set comfort per part of the day with − and +, half a degree per tap
- The bar at the bottom of the phone shows a word under each icon
- About this app lists what SunArc uses from others, each with its license. SunArc fetches two front stages of the wake word from openWakeWord itself on first start; they are no longer included
- Climate › Heating knows six kinds, also hybrid and electric, and only asks what goes with each kind. It also shows what SunArc does with it
- Helping the boiler is now Helping the heating, and calculates with the kind: gas, a heat network per GJ, or electricity. With a hybrid, gas only below its switch-over
- The example house is set to today, in the current season, and starts at 1 pm. The bar at the bottom stays: slide through the day, summer or winter, and the weather
- A new tour: also the strip on Home, the house mode, By hand, the search field and how to report a problem. If you saw the old one, you get it once more
- Coming from 0.178.2, you see a page once with what got much better since the winter, and choose the tour there
- Windows and doors with a sensor appear in their room, open or closed and since when. If one is open, Home says so above the house, and after half an hour it is on To do
- Curtains, roller shutters and roller blinds have their own drawing. You drag a curtain aside, and for each curtain you choose whether it opens both ways or to the left or right
- In Devices, the name of a screen or curtain opens a sheet with where it hangs and the kind, in case Home Assistant has it wrong
- Display › House stays turned: the house on Home stays as you turned it, instead of turning back after 20 seconds
- At the top of To do: what needs doing now, such as empty batteries, filters to clean and the bins; it goes away by itself once it is done
- Set up › The assistant at home has one button, Set up voice. It opens the add-on whose turn it is in Home Assistant, and SunArc watches: what Home Assistant finds, it confirms right away, and at the end it creates the voice assistant
- If you already have your own voice assistant that understands at home, it counts. SunArc chooses it instead of creating a second one, and Whisper also counts under another name
- Linking with Home Assistant is the first step of Setting up, right after Welcome. You see what you get, and that Home Assistant restarts once; then you follow the steps until it is back, with a tick or what went wrong
- When a new version of the link is ready, or it has not been added yet, the bell tells you, with the same button
- Christmas in the house, on 24, 25 and 26 December: the tree becomes a decorated Christmas tree with baubles, lights and a star, and Santa flies with his reindeer along the sun arc. He flies over once when the screen turns on, or when you tap the sleigh; with Less motion he stays still
- The lights along the gutter are gone. Christmas now lasts three days, no longer from 6 December to 6 January; New Year's Eve stays as it was
- Home draws a conservatory as a canopy with a glass roof: the roof slopes down from the house, glass panels with frames and a gutter. The sides are closed, with a row of glass doors at the front and a closed edge around them
- Your home, Plot: a shed or garage on the plot gets the roof you choose: gable, hip, lean-to or flat, and turn the ridge. Home draws that roof
- Home names the zone of a room: if the kitchen in the living room is heated too, it says the living room and the kitchen are being heated, with the temperature of each. In What SunArc does a zone has its own line under its room
- If you turn a radiator valve up by hand while the boiler is not firing, Home says that room is waiting for the boiler, and why
- Your home, Plot: a conservatory or storage room against the house asks whether it belongs to the house. With Yes it becomes part of the house under Shape (a conservatory of glass), with its name under Floors and rooms, and Home draws it too
- Your home, Plot: an outdoor unit can also go on the house, the garage or a low part. Home puts it on the flat roof or against the wall
- Every lamp shows what kind of lamp it is: under Your home › Devices also for a lamp on its own, and on Home in the lamp sheet, with a link to choose
- Your home: the map no longer names anything. A low part against the house is called Low part until you say what is in it under Floors and rooms, and a building on its own on the plot is called What is this? until you choose under Plot
- Your home: a garage or shed that only the map named before asks once for you to choose yourself
- Your home, Shape: only the outside now. From the map the house is one outline, with a dotted line where the roof gets lower. Drag a part to size and it says adjusted, with Back to the map
- Your home, Roof: per part the roof and the height (one storey or as high as the house), and whether it is a normal part, glass (a conservatory) or open (a carport against the house)
- Your home, Floors and rooms: you name what is in a part here. First the rooms from Home Assistant, then Garage, Extension and Laundry room, or a name of your own. When a room is called Garage, that part becomes a garage
- Your home, Plot: a building on its own is a shed, carport, garage or something else
- Your home: what you named under Shape before asks once to be named again under Floors and rooms
- Your home, Floors and rooms: where the house meets an extension or garage, there is a dotted line. That makes it easier to draw along the parts of the building
- Your home, Shape: something missing, like a garage, carport or extension? Draw a box next to the house and say what it is: a room from Home Assistant, another name or a name of your own. It becomes a building of its own on the ground floor, with that room in it. Tapping a grey building on the map asks the same
- Your home, Shape: move a building next to the house by tapping it and dragging. What is drawn in it moves along
- Your home: when there is nothing yet, you first choose how to start: From the map, Standard house or Draw yourself. From the map searches right away and uses what it finds
- Your home, Yard: drag a shed, carport or garage on the yard with a finger, also to the back or beyond the boundary. Pull the dots to set the size
- Your home, Floors and rooms: you draw a zone as a box. At What is this? you choose Room or Zone. A zone belongs to the room next to it, with a dotted line between them. Tap another wall for a wall or a dotted line
- Your home, Devices: each light of a light group appears in the drawing itself, with its own place and a kind (ceiling light, ceiling spot, floor lamp or wall light). On and off stays with the whole group
- Devices › Car and charging: tapping the car card opens the Car page, Settings opens the panel; the card says what the car is doing and since when, with the charge limit as a mark, the range and the charge limit
- Devices: a category of its own for Sun shading after Lights, with for each screen or awning the window, its position and the Open, Stop and Close buttons (Extend and Retract for an awning), and a slider when the screen reports its position
- Energy › Connection: a page of its own with your busiest moments on the connection: per day the highest current on the busiest phase over 30 days, per month over a year, when the peaks fall and your highest peak ever
- Home: the Connection card opens its panel over the column of cards, with Full page to the new page
- Home: the Standby use card opens a panel with last night as a line from 22:00 to 07:00, the last nights and Full page
- The Energy tab has the lightning bolt; Devices has its own icon (a lamp and a washing machine)
- Energy: if your home has a car, a card leads to the Car page, with how full it is and this week's charging sessions
- Car: if the car's charge is more than an hour old, you see when it was measured
- Car: with the car's odometer, the range shows how many days of driving it covers
- Car: if the cable is in but the charger is waiting for a card or the app, it says so
- Car: if the charger has no connection, it says so at the charger, and after an hour you get a notification
- Car: with a Zaptec with a Sense, it shows what is allowed per phase right now; charging by hand and the advice never go above it
- Car: Charging sessions shows what the charger gave last month and this month, from its meter reading
- Add a device: you can now give a new washing machine, dryer or dishwasher a room or hide it, even if you don't put it on solar. It then no longer counts under Newly found. You can bring back what you hide under Hidden
- Your house: if your drawn house is turned the wrong way, you can now turn it. The roof and Outside turn with it. You choose whether your rooms stay in place or turn with it, and first see an example of both
- Your house: a shed from the map that stands in your yard is added automatically, also at the back. In 3D it is a wooden shed. The yard then has to be known from the Dutch land registry
- Your house: a canopy is now its own place outside, with a roof on posts. You choose a canopy, veranda or pergola, flat or sloping, against the house or free-standing, and how high it is
- Your house and Home: in 3D you see the roof, the posts and the lights underneath. A light that is on has its own colour
- Your house: if Home Assistant does not know your canopy, you can make one from an area outside. Under Manage rooms you can now also choose what kind of place something outside is
- Your house: in the Netherlands your plot comes from the land registry if it runs straight along your house. Otherwise the plot is still estimated. Under Shape, first choose See what the maps find, and then choose a map
- Your house: if you have already drawn outside, SunArc asks once whether you want to use the land registry. Anything you drew outside that boundary is then removed. You can choose differently later under Around the house
- Your house: under Roof you choose what is under the roof: an attic with rooms, a low loft space, or nothing. With a loft space or nothing you see your house from the side. If there is a dormer, the floor plan stays in view
- Your house: for a loft space you choose the room with the hatch and set the height at the ridge. If the 3D map knows your roof, the height comes from there. A device can be in the loft space, such as an inverter
- Your house: if you choose Attic, you can add an attic as a new floor right away
- Your house: your rooms follow Home Assistant. A new area becomes a room once there is something in it, and an empty room whose area is gone disappears. If there is still something in it, you choose at the top: remove or keep
- Your house: you can hide a room, remove it or move it to another floor, including outside. You bring a hidden room back under Manage rooms; until then you control its lights under Devices. You cannot hide or remove a room that is part of the heating
- Your house: Manage rooms shows which other areas there are in Home Assistant. Add one with a single tap, including a room you removed earlier
- Notifications: if your rooms change in Home Assistant, you get one notification that takes you to Your house
- Your house: SunArc uses the roof heights on the 3D map to see what kind of house you have. Only a wall where two houses touch counts, a garage does not. The panel shows your house and the neighbours from the front, with the height of each roof
- Your house: if the map has no roof heights and there are neighbours on both sides, you can point out which side is just your garage
- Devices › Lights and Add a device: the panel of a group now has Show individual lights. For each group, you choose whether it is shown as one light or as individual lights. What you set for each light is kept
- Under Residents you can add someone who only has a tracker, without a Home Assistant account: choose what sees whether they are home, and give a name. Such a person is always a guest, and counts when someone is home
- Ask the assistant whether SunArc is already in control, or what is still missing. It tells you, with a button to What your house can do
- Ask what electricity costs now: the assistant gives the price of this moment, also with an hourly price
- Settings › Lights, cameras and weather › Notifications: choose per kind what goes to the bell, such as standby use, the car, the home battery, the panels and a new version. What is off won't reach your phone either. Smoke, a meter that gives nothing and something that didn't work are always on
- Climate › Measuring and control: all rooms in one place, with what they measure with and what controls them. Tap a room to change it
- Energy › Sharing the sun: one list of who gets the spare sun, the rooms, the boiler, the smart plugs, the appliances and the charger. Drag to change the order, see what is spare now and who is waiting, and choose First now, Skip today or Remove from list per appliance
- On Home, the strip says who gets the sun now and who is next
- Energy › Heating: choose Air conditioners only if you heat your home only with air conditioners. The parts of a central heating boiler then disappear, and in each room an air conditioner keeps the temperature
- Energy › Connection: pick the meter per phase. Without a current meter, SunArc works out the current from the power per phase, as with a HomeWizard P1 meter
- The engine now also has Learned and Compare. Learned: how many days of each season it has been through, which modes it saw, how each room holds heat and how much sun each device asks for. Compare: how often it agrees with the old schedule, what it would save, the last two weeks per quarter hour and where they differed longest
- The engine: tap the version number seven times under About this app. Then you see what SunArc measures, shares and decides, live and every quarter hour today, with what it turns down and why, and you can copy the state for a report
- Night use: say per night what was running, with your earlier answers as buttons. A night with about the same extra asks PC again?, gets a dot in the chart, and no longer sends a notification
- Radiators in your home: a radiator valve hangs as a radiator on the wall, a room with central heating gets one under the window by itself, and under Your home › Devices Add a radiator puts more in
- The outdoor unit of each air conditioner is its own dot outside: put it against the house, on a flat roof or on the ground
- A window where the roof is lower than the window becomes a roof window by itself
- Display › House: The house as drawn. On: on Home, a room and the wall when nobody is looking your house as in Your home, with the real shape, your rooms with furniture and your devices. Off (as before): the dollhouse. It applies to you on every screen, and on the wall to whoever it follows
- Home, a room and the screen when nobody is looking can draw the house as it is in Your home: the real shape, the plot, the buildings, furniture per room and your devices in place. For now to try out, with ?tekenaar=maat after the address (?tekenaar=poppenhuis switches back); the dollhouse stays
- Your home › Shape: the street of your address is at the bottom, with Is that right?. With two streets by your home, choose in Where is the street which one is at the front, or pick a side yourself
- Your home: a home outside the Netherlands gets its floors, height and roof from OpenStreetMap where they are known; What the floor map knows says for each number whether it is from the map or estimated
- Your home › Shape: the canopy at the front or back comes from the roof parts of the 3D map and is a part of its own, with its own roof and the label New until you tap it
- Your home › Shape: pull a building from the map to its real size by its dots, or with minus and plus. What you pull stays, even if the map sees it differently; Size from the map puts it back
- Your home › Shape: No longer exists removes a building the map still shows. It stays gone and is listed under Removed, with Restore
- Your home › Shape and Set up: for an apartment you choose which floor you live on and how many floors are above
- Your home: on the left your home sits in the building, with the floors above and below in grey, and the balcony as the place outside
- Your home › Rooms: also a back door, French doors and a sliding door. Tap a wall and choose what goes in it, with a picture for each kind
- Your home: for a door you choose which side the hinge is on and whether it swings in or out; a tap on the dot swaps the hinge. A sliding door slides left or right
- Your home › Shape: What kind of home, with the five kinds. SunArc suggests from the map what it is and which wall is against the house next door, with Is that right?
- Your home: a wall against the neighbours is striped in orange. No window or front door goes on such a wall
- Devices: a group of its own for Cameras, after Lights. Each camera is one card with the picture, what it sees now, the floodlight to switch on and off, the motion sensor, and how often it saw something today. For the doorbell also how often it rang
- Devices: all cameras from Home Assistant are there, also the ones not on Home. On a camera’s sheet you put it on Home or take it off; a tap on the picture shows it big and live
- Your home has a Roof tab: the shape of the roof and the ridge, and hatched what is lower than 1.5 m
- You add a dormer with its side and floor, and slide it along the roof or make it wider or narrower, like a room
- If the 3D map finds a dormer, it is there at its size straight away and Your home asks whether it is right
- Help in place: a small question mark next to what is tricky, such as Helps with solar or the main fuse, opens a short piece of the manual
- What is this for? shows the pieces for that part, and the whole manual has a search field
- Report when you do not get something too: below what you type is the piece that fits, and the page and your home go along, without names
- When the assistant does not understand a question, it answers from the manual if something fits
- Your house › Outside is its own drawing: your plot with the house, the garage and garden house from the map, the driveway and the garden
- The terrace and the border are each their own box in the garden; drag a light or a heater into it, also in the garage or garden house
- The map links its buildings to your spaces by itself and asks once whether it is right
- If a building is there twice, as part of the garden and as its own space, you can merge them
- Set up in seven steps: your house, meter and fuse, solar panels, prices, heating, who lives here, and done
- Each step shows what SunArc found in Home Assistant, with Is this right? Yes moves on, Change opens the questions
- Done says what works and what watches along, with the sun fan; the tour is a choice
- What your house can do is now the one page about how far your home is: the sun fan, what can be added, what comes first, every feature with its state and the way to self-control
- For what can be added, the button is on the line: another contract, a charger, or set up
- Settings has four tiles: Your home, Climate, Energy and App and residents, each part as a button showing what is set now
- At the top, how far your home is shows as one line: the sun fan, what is still missing with a button to it, and What your home can do
- A zone is part of the room: under Climate it shows indented below its room, with what is measured there
- What keeps it comfortable shows per zone, with With the room or Own temperature on the right; you give a radiator a zone with Where is it?
- An air conditioner by hand can also dry or run the fan only, until a time. Then it switches off, if it is still set that way
- A space outside by hand: heating to a target with the heater you choose, until a time, and Switch off
- Add sets up a found device right away: the kind on the left, what SunArc found in the middle, and on the right where it is, on solar and by hand
- Hide instead of This is not a device. What you hide shows up nowhere; under Hidden you bring it back
- You set up the car, the charger and the home battery on their card under Devices: whether it takes part, the car battery, which charger it uses, Forgotten cable, and which battery sensor is what
- A charger has its own card under Car and charging
- Under Add › Car and charging and › Home battery you see what SunArc found, with a switch, and you can choose another device
- You set up a device on its card: tap it under Devices, and the top of the sheet shows where it is, whether it may run on solar, what it draws and how long per day, and whether SunArc may switch it by hand
- A smart plug gets a room: under Where is it? in its sheet, or in Your home. The same rooms, one choice
- Control is gone. Climate is under Climate, on solar with each device. An old link takes you to the right place
- Comfort is now called Climate. Each room has one sheet with how warm you want it and what takes care of it: which device does what, what the room measures with, and whether an air conditioner also helps the boiler
- Rooms without their own control are under Other rooms: there you choose what heats them and whether the room takes part
- Helping the boiler is under Climate, The whole house. Control keeps Appliances on solar
- Rooms and layout is gone: the building is under Your home. There you can now also put a device outside, at the front door or in the garage
- Your home can now do everything Rooms and layout could, except Heating and cooling: tap a floor for its name, the sloping roof, the order and adding a floor; tap Outside for what is around the house and where the home battery is
- For a room in Your home you choose the kind of room and its own name in the app. Home Assistant keeps its own name
- You hide a device in Your home under Devices, and bring it back under Hidden
- The boiler is in the drawing with its temperature and its target: "52°, to 60° on solar". When it heats, the flow runs to its room, gold from the sun and violet from the grid. The hot tub gets the same
- What is not right now shows in the bell with a button. If you chose a 3 × 25 A main fuse and no current meters per phase were found, that was only in the log. Now you see it, with one sentence about the consequence and a button to the place where you fix it
- Home now always says what SunArc is doing. A fixed strip below the house says SunArc is watching, and what it would do differently from what happens in the house right now, or what it is waiting for, such as "Would heat the attic as soon as there is solar to spare". A tap shows per room what happens now next to what SunArc would do, and what the devices on solar are doing
- Your home › Rooms: tap a wall and put a door in it, or a window or the front door in the outside wall. Drag it along the wall and set the width in the panel
- Drag a screen to a window under Devices: it then hangs in front of it, and in 3D you see it up or down
- A box called Stairs gets a direction upwards, with steps and the stairwell on the floor above
- If you choose the OpenStreetMap outline under Roofs and panels or Your home, the roof and height come from the 3D map when it also knows your home
- For each roof surface from the 3D map, SunArc now also keeps where it lies. A dormer then sits on the right side of the roof, and no longer counts towards where the ridge lies
- Your home › Shape: the buildings the map finds around your home show in grey. Tap one and say what it is, also a summer house or carport separate in the garden; this also applies to Roofs and panels
- A building that belongs to your home gets a room of its own on the ground floor for devices. You can remove it too: it then shows grey again
- Your home on the phone: floors have short names (First instead of First floor), and the sizes of the house in 3D stay in view
- A long floor name continues on a second line in the panel, and the small text under the sources is easier to read, also in the light theme
- The House view is now called House in English, so it no longer looks like Home in the menu
- Your home: House. Your home in 3D from your drawing: the outside from the source under Shape, with gutter, ridge and roof, and inside one floor open with low walls, the zones and the devices in their spot
- Drag sideways to turn the house. Closed puts the roof on; tap a floor to open it
- The 3D map also gives where the ridge is: it need not be in the middle, with the gutter lower on one side
- Your home: Shape. See what the 3D map of the Netherlands, OpenStreetMap and the basic house find for your home, with the height, and choose the one that fits. That choice also applies to Roofs and panels
- If a size is off, take the outside wall and pull it straight; draw a box outside the house for an extension or garage. That stays in Your home
- Each floor shows how high it is, estimated from the gutter and the ridge
- Your home: Devices. Each device shows in its room, where it usually hangs. Drag it to its real spot or to another room; near a wall it snaps on
- A device on one side of the dotted line between two zones belongs to that zone
- Anything without a room sits in a strip below the drawing: drag it into a room, or tap it and then the room
- Settings: the What your house can do box has two halves, each with an arrow, What your house can do and How far your house is; so you can see they are two pages
- Your home: zoom in with two fingers and move the drawing with two fingers; Whole house puts it back
- Drag a chosen space from anywhere inside it, not just by the blue circle; it no longer adds a new box
- Your home: draw your rooms on a 10 cm grid, floor by floor. Start with a layout from your rooms or with the walls from below, drag a box for a new space, move a wall, and tap a box to say which room it is
- Your home sits next to Rooms and layout, with a Draw your home button; Shape, Devices and Home come in the next versions
- Preparing for Draw your home: SunArc can store your rooms per floor as boxes on a 10 cm grid, with the line between the zones of a room. Nothing to see yet; the page comes in the next version

**Improved**

- Climate is now in order: first you choose the times of day, then how warm per room. In the room you see the whole day in one picture, with preheating, daytime and night below it. Extra warm is now with the room too
- If someone adjusted the thermostat or air conditioner by hand, that room now has the button Back to automatic
- Automatic control, and a message from the safety net, use the names you gave your rooms and devices in SunArc
- The page you see once after the big update has new pictures in your own language. It also shows what each room still needs before SunArc may control it
- The explanation now says clearly what SunArc does by itself and what it does not do yet. The car and the water heater do not run on solar by themselves yet: SunArc shows when that is possible
- The app in Home Assistant has a short explanation for residents, including how to update and how to go back
- In Set up, you can read all the names of the steps again, also when you open SunArc in Home Assistant
- An outdated SunArc Link now shows up at the bell, also when it came through HACS. SunArc updates it with one button. After that SunArc keeps it up to date itself
- What SunArc does, on Home, starts with Automatic control. You see what each room still needs, and a tap takes you there
- The strip on Home says what SunArc is doing in your rooms right now. A tap takes you to Automatic control
- Automatic control shows what SunArc did, for all rooms together
- SunArc now only uses your own mode of the house and your own temperatures. The engine page compares with what really happened at home
- The house on Home and on the always-on display now fades softly into the background, by day and in the evening. Before, you saw hard edges along the clouds and the ground
- An air conditioner that helps the boiler now stops after a quarter of an hour if the room has reached its temperature. Before, it ran on for at least half an hour
- If you often adjust a room yourself, SunArc may now control it anyway. Climate › Who is in control then gives you a tip to check the temperature and the times
- Do you often turn a room up yourself at the same time, and does Extra warm now do that for you? Then it no longer counts as adjusting it yourself at Climate › Who is in control
- If you adjust something yourself in a room SunArc controls, in the app or on the thermostat, that counts until the next part of the day. Then SunArc carries on
- Home, Today and the assistant say per room whether SunArc controls it or only watches
- If the heating in a space outside is set to be ready at a time and it does not fit your main fuse then, SunArc waits and sends you a message. As soon as it fits, the heating turns on by itself
- If you tell the assistant to turn the heating outside on and that is too much for your main fuse, it asks first
- How much power your electric heating draws, you now fill in at Climate › Measuring and control. If your smart meter saw it turn on a few times, it says whether that matches, or you use that number with one tap
- The manual has a new piece: Power of electric heating
- If an air conditioner or thermometer suddenly reports 0 degrees, SunArc no longer believes it: it carries on with the last good temperature
- If you tapped the washing machine or dryer just as a new state came in, the sheet sometimes kept showing the old state for a minute; now it is right straight away
- If a thermostat or thermometer drops out for a moment, SunArc carries on with the last reading for at most ten minutes. A short outage of your thermostat no longer turns anything off
- If a reading stays away longer, only that room notices. The other rooms simply carry on
- If the smart meter stays away for long, SunArc simply keeps regulating the heating. What draws a lot of power itself, such as an air conditioner or electric heating, only turns on again once the meter is back
- If the assistant mentions something that is planned, you can ask on about it: "what time does it turn on" or "remove that task"
- A space outside may be heated for at most six hours in a row, and the assistant now also says so when it turns off earlier because of that. If you want longer, it says when it could be warm to make that work, with a button to set it right away
- To do and Today show when the heating outside really turns off, just like the assistant
- To "why did we use so much yesterday" the assistant says where the power went, with the day before next to it
- Say "every evening at 22:00 turn off the light", and the task gets a proper name
- "Never mind" removes what you just planned
- On the phone you can now scroll anywhere on Today, also from the lines. You move the time by dragging sideways
- When you move an outer wall of your house, the roof follows
- When you tap something open, it comes into view on its own
- Today shows which heating is on, such as the boiler or the heat pump, and no longer the name of the thermostat
- If a voice from the internet gives no sound, the voice at home or the device itself speaks
- When an administrator opens the separate app, SunArc remembers that address itself. You no longer have to type it in
- If SunArc Link is there through HACS but not added yet, SunArc does that after one tap, without a restart if Home Assistant already knows it
- If SunArc runs on its own server, the steps, the address and the key for SunArc Link are together
- In the separate app you sign out in App and residents
- Tap a ray of the fan in What your home can do, on your phone too: you see right away what that function does
- A thermostat with its own schedule, such as Tado, keeps what you set by hand until the time you choose. After that it follows its schedule again
- Under the sloping roof of an extension you now look into the rooms on Home, with their names in them
- Without an outdoor sensor, SunArc now also learns how fast your home cools down, using the current weather. Helping the boiler also uses it to work out what is cheaper
- If several lights, scenes or blinds share a name, the assistant asks which room, and names the room in its answer
- If a room that Home Assistant lists under Outside has heating, Your home asks whether it is part of the house
- In Your home you add the empty rooms from Home Assistant in one tap, ready to draw
- Room names are easier to read, in Your home and on Home
- Tado X: SunArc recognises the thermostat of your boiler and your radiator valves. With Tado, a room that asks for heat turns the boiler on itself, and the app now says so too
- Settings has its cog again in the menu on the phone
- For Whisper, SunArc now recommends the auto model: it understands you better and faster than small-int8. If your Whisper is set to small-int8, Voice and listening shows how to change it
- If you ask whether the heating is on, or what was on today, the assistant answers that and does nothing else
- If you tell the assistant to turn the garden room on, and it has both lights and a heater, it asks whether you mean the light or the heating
- A room under Outside called Garden room, Summer house or Shed is an enclosed space, not a garden
- The top bar on the phone is calm: the menu, the clock with the weather or the title, and the bell
- You choose every time with the same slider, with minus and plus next to it
- The garden on Home is to scale, so a shed at the back is really at the back
- In a new home, Energy shows what is still to come, and in how many days
- The weather also works without solar panels, and the source says what it gives now or why nothing comes in
- The tour comes once per person, whatever device you use
- During setup, the way back to Home Assistant stays in view
- Home: the house turns much more smoothly under your finger, especially on a phone in Chrome. The rain falls in its own layer above the house and costs your phone less work
- Today: calmer, with fewer colours. Under the ribbons white is what ran and violet is what SunArc would do, and a line under the time says what each colour and line means, with a scale for the temperature
- How your home holds heat: a room a thermostat keeps warm is still learning instead of showing cooling that is wrong. A coarse meter no longer counts a jump as heating
- Energy: under Your panels, the line about the forecast opens How the forecast held up, with each day of the past two weeks showing what was expected next to what came
- Today: How the forecast did is no longer under Yesterday. Energy shows per period what was expected next to what came
- How far your house is: learning now looks at what each device reports itself. A device that is off does not count, even if it still reports heating, and a radiator knob only counts while the boiler is on
- How far your house is: each device counts for its own room, including the half hour after it runs, and devices that run together are separated. SunArc now learns better what the boiler, an air conditioner or a bathroom thermostat does
- How far your house is: when a room suddenly drops while nothing runs, it counts as an open window and SunArc does not learn from it. An open front door in a hall without its own control counts for the rooms on that floor
- Your home: when you shorten the roof under Shape, the house on the plot gets shorter too (after Adjust Outside under Plot)
- Your home: without a depth of your own, an extension is as deep as the map sees plus the roof overhang
- On Home an extension has a flat roof, like a room; a canopy keeps its sloping roof
- Your home: you can type the depth of an extension or canopy to the centimetre; − and + still change it by 10 cm
- Your home: first the question which side the street is on, then the question about the neighbours
- Your home: a new box goes right up to the wall, without a narrow strip in between
- Your home: an inner wall moves piece by piece, with Whole wall for the whole line
- Your home: move an outer wall at Shape and the floors above follow
- A shed, bike shed or summer house you draw at Plot also shows on the island at Home
- A Home Assistant area with only a thermometer, motion sensor or window contact becomes a room
- Report a problem works again: what you report reaches SunArc
- Your home and Energy open faster the second time
- Engine › Compare also shows how much grid power the engine would add, estimated from the air conditioner's power
- On the always-on display, everything that moves on Home moves again: the flows, the devices, the rain; dimmed in the evening
- The add-on log says in plain words what SunArc does, in the language of Home Assistant
- The log no longer warns about what the app already handles, such as the comfort per room
- Every scene has its own picture, drawn by SunArc from its colours: white as a glow, colour as a landscape
- Costs below zero show what you got back, like € 52 back, instead of € -52
- In English a room in a sentence has an article: the living room is cooling
- The question mark at Devices and Your home sits next to the heading, so a screen reader reads only the title
- A light group opens at Devices and in the room with the arrow: each light has its own switch
- Tapping a light from the group opens its panel, with the brightness
- The group is on as soon as one light is on, and says how many are on
- The car's panel has Full page at the top, next to the close button
- On the phone every button is at least 44 px to tap, including the small ones at Climate per room, Devices and Standby use
- At Climate per room on the phone, a device's task is below its name, as in the sketch
- At Welcome on the phone the numbers are in a grid: all visible at once, without scrolling sideways
- Buttons are named for screen readers and voice control as you see them, and Tab starts at Skip to content
- The brain counts per language model: a model you just tried does not count toward the chosen one. If a model gave an error today, the reason is on its own card
- Understanding says when Assist in Home Assistant understands through the internet, and which voice assistant at home you can make preferred
- The service log is also a file in its own folder, logboek.txt, readable without Docker
- Voice and listening is calmer: three sections, The voice, Listening and Understanding, with each setting on one line. Understanding says which model Whisper uses, and with a small model points the way to small-int8
- Set up voice sees again which model Whisper uses, and then helps with small-int8. Home Assistant no longer shows Whisper's settings to SunArc, so SunArc asks Whisper itself
- Set up voice opens Whisper, Piper and openWakeWord at Apps in Home Assistant again. Since add-ons became apps, you ended up on the dashboard
- The integration in Home Assistant is now called SunArc Link. HACS only lists its own versions, no longer those of the app
- Set up voice now also helps with the Whisper model. If Whisper uses a small model, the button opens its settings after Whisper, so you can choose small-int8. That understands words like "screen" and "attic" better
- Your home, Shape: when panels lie on a building you remove, the app asks where they are then. No estimated building comes in its place any more
- Your home, Shape: fewer buttons. Remove is there once; No longer exists, the Removed list, Add a building with its six buttons, the kind buttons and the minus and plus for the size are gone. You set the size with the dots in the drawing
- Your home: the button at the top opens a small menu with Look again on the map and Delete for good. Deleting empties everything, then you choose again. Versions and the map trial are gone
- Your home, Floors and rooms: a room from Home Assistant appears only once in the drawing, and a name of your own is never a name that is already in Home Assistant. A line in a room becomes two boxes with a dotted line by itself, and a box with the name of a room from Home Assistant becomes that room
- Your home: Whole house zooms out to the whole house again after a room
- Energy › Solar panels: you choose the inverter as a device, as it is named in Home Assistant; SunArc picks its power right now and its yield meter itself
- Energy › Meters: the solar panels are shown there for information only, with a link to Solar panels, so the inverter is set in one place
- Energy › Solar panels: when an inverter gets another name in Home Assistant, SunArc follows it, with its roof planes; after a restart it counts again
- The inverter is at the top of the list, also when it is simply called Current power, as with SolarEdge
- Energy › Meters: Take over meters also takes the power of the panels from the Energy dashboard as the inverter
- A notification in the bell when your inverter or grid meter is gone, with a button to choose it again
- If you change a device again, What plays a part gives the time of that last change
- Manual control works both ways: if you change a thermostat or air conditioner yourself, on the device or in another app, it counts just like manual control in SunArc
- Set higher lasts until the room reaches the target, set lower until the next part of the day, and always at the latest until the next part of the day
- When the device is back to what SunArc would choose itself, it is automatic again
- What plays a part says when and what changed, with a way to the device
- Safety net: the SunArc integration in Home Assistant (2.1.0) now watches along. It stores what needs to be put back if SunArc stops working, and tells SunArc when it would step in. If an air conditioner that is the main heating is off, it checks for itself whether it is cold enough outside to turn it on. If the main heating cannot be reached, it would keep trying. If an old control system is still set up, it would not wait for cold weather there and would try for an hour at most. It does not switch anything yet. The new switch SunArc in control always stays off. After the integration updates, Home Assistant needs one restart
- The integration now also starts when SunArc cannot be reached for a while, and gets the Assist sentences as soon as it can
- Safety net: SunArc now keeps track of what needs to be put back if it later stops working while it really controls the house. This is the first part. Nothing changes yet: the safety net sends no commands, not even if SunArc stops working
- Today: Yesterday is usually ready when you open it. On a computer with a hard disk, the first time sometimes took more than ten seconds. SunArc now gets it ready shortly after starting and after midnight
- Rooms and Home: a washing machine, dryer or dishwasher that is not on solar now also appears in its room. If it reports its status, you can see whether it is running
- Log: when SunArc adjusts a default target because a device can't reach it, the log now shows this as a note and no longer as something to check. The temperatures stay the same
- Your house: after turning, the rest is right too. A low part beside your house becomes a garage, and stops at the back wall if there is also a low part behind the house. If the 3D map knows the roof heights, the type of house and the walls against the neighbours come from there
- Your house: under Where is the street you can now also turn a drawn house from the map to another side
- Your house: a place outside with veranda, overkapping or pergola in its name was a patio and is now a canopy. If you already chose a kind yourself, it stays
- Your house: the notice about the maps now also mentions the land registry. It only sees your neighbourhood, not your address. SunArc only keeps the shape of your plot, without a plot number
- Your house: the height of each floor no longer depends on the name Attic, but on which floor is under the roof. This makes the heights more accurate in a home with three floors
- Your house: a sloping roof without an attic no longer makes your roof flat. That happened if you chose No for Under the sloping roof? If you chose that before, choose again under Roof what is under it
- Your house: a room on a floor called Outside in Home Assistant is now outside in an existing home too. The same goes for a canopy or pergola. This happens once, after that you choose
- Your house: when you choose the 3D map, your house is the tall part of the building. A garage and an extension are separate, so the upper floor and the roof are the right size. If you have already drawn on a map, your house stays as it was
- Your house: if the 3D map sees a different kind of house than you chose before, SunArc asks once more. If needed, let it check the maps again first
- If lights are in a group in Home Assistant, that group is now shown as one light in SunArc and the lights in it are no longer shown individually. This applies to Hue rooms and zones, and to groups from Home Assistant, ZHA and Zigbee2MQTT. If you had already set up one of the lights yourself, such as its name, its place or as a favourite, the lights in that group stay individual until you choose
- SunArc used a higher setting for an air conditioner that is heating. This was undone in 0.255.1
- Is a light still on at ten o'clock? Then it stays Day until all lights are off, and until 03:00 at the latest. Turn a light on at night or early in the morning, and it stays Night
- Does someone change the thermostat or an air conditioner themselves, on the device or in the app? SunArc now sees that while it only watches along too, and leaves the device alone until the next part of the day. That keeps the comparison with your old control fair
- Does the outdoor unit of an air conditioner measure the outdoor temperature? A short fault no longer shows: a jump to 0° or a meter that is briefly gone does not count. With more air conditioners, the steadiest meter counts
- If that outdoor temperature is more than 3° away from the weather for over an hour, for example because of sun on the outdoor unit, SunArc uses the weather and says so in the notifications
- Everything the assistant says now lives in one place per language. Nothing changes in what it says, but a new language is easier to add
- Adjust in Set up opens the page where you find it later too: Your home, Energy, Climate or Residents. The bar at the top takes you back to the same step
- Notifications now appear in one place in Settings, under Extras
- Shorter texts: fewer sentences that repeat what is already there
- A guest who is home controls everything with a button: lights, screens, climate by hand, plugs and charging. They can also choose whose comfort applies
- The main user or an administrator in Home Assistant changes settings for the whole house. Other residents set their own profile and comfort
- When only guests are home, the wall screen can only control things. Once a resident is home, the wall screen is as always
- Residents is one list: first the residents in order, then the guests and the screens, and at the bottom Add someone, with a login or only a tracker
- If a guest with only a tracker signs in later, their account joins them automatically, or the main user merges them
- Every page is named like the line that leads to it: Lights, cameras and weather is now Extras, and Residents and access is Residents and sign-in
- The type of heating is now under Climate, where you look for it
- What controls a room is now simply called a thermostat: own thermostat, follows another room, or no thermostat
- The percentage in the fan is the one number for how far your home is, and what you switched off yourself no longer counts
- Set up no longer has separate screens: each topic opens its place in Settings, with a bar back
- Home opens lighter without a drawn house: not the whole drawing engine every time
- The strip on Home no longer gets cut off: a long sentence gets two lines
- On the phone, Devices shows each kind on one line with its count; tap and it opens
- One question mark at the top, with the help and How the house works inside
- On the phone the switches, floors, Report it and the question mark are bigger, and on the bars of Energy and Standby use you choose with your finger
- Without solar panels there are no more sun buttons on the cards and on Home
- Setting up says the same everywhere: seven steps, about five minutes
- The add-on documentation points the way through the four groups of Settings
- SECURITY.md lists all ten doors through which SunArc writes to Home Assistant
- The same everywhere about taking over: SunArc watches and gets to know your home. Once it knows enough, you choose per room whether it may take over
- When you ask how much more sun is coming, the assistant first says what is still coming
- A question about the charger goes to your charger's card, not to Add
- The example home shows how a new home works, without the winter test
- Whose comfort applies no longer shows at the bell by default. Switch it on under Notifications if you want to see it
- You only put things on solar in Energy › Sharing the sun now: add a room or device, take it off, and choose per room how far it may go on solar. The room and the device show a line that points there
- Heating type is only under Energy now
- What your home can do: How your home holds heat and On time warm or cool are one ray. On the phone, the group names run along the ring
- Energy overview: the Standby use card shows the last 30 nights as bars, without tapping through first
- A task with a scene still names the lamp: The lamp bank switches to the Avond scene
- What your home can do opens right away: the home battery estimate is worked out in the background and appears a little later
- Energy › Contract and prices no longer asks about net metering: under Export you only fill in what you get and pay per kWh. In the Netherlands, SunArc works out amounts from 2026 and earlier with net metering by itself, and says so
- Shorter texts on almost every screen, in Dutch and English. What is this for? is now called Help, and if there is nothing behind it, there is no button
- On solar is no longer under Climate › Priority, but under Sharing the sun
- Ask the assistant how warm it is in a room SunArc does not control, such as the bedroom: it says what the thermometer there reads
- Ask what the boiler or hot tub is doing: the assistant says how hot it is and whether it is heating or waiting for solar
- The rows with a choice (The engine, Scheduled, by hand, the zones in Climate) and the cards of The engine and Residents now use the fixed building blocks too
- The space between things is one of five fixed sizes everywhere, instead of slightly different in each place
- The same switch, input field, segmented choice and buttons everywhere: each page used to have its own size (six different switches). Cards, titles and error lines now match too
- The road to taking over under What your home can do no longer counts winter days: SunArc gets to know each room, watches along, and you choose per room when it takes over
- The start address opens Home everywhere. The old figures page is now part of The engine under About this app
- The welcome screen names the areas in Home Assistant that have no device yet, so 0 spaces no longer looks as if SunArc cannot see them
- Every page now loads only the texts of your language, not Dutch and English both: Home loads a third less
- On Home the path of the sun runs just above the house, no longer through it
- Your home › House shows your home as on Home: open a floor with furniture, or closed the whole house with the garden; drag to turn it around
- Home loads faster with the house as drawn: the dollhouse only loads when needed, and the drawing loads in one go
- Under the hood: Setup, Home and the service are split into smaller parts; you will not notice it
- Under the hood: the dollhouse is split into smaller parts; you will not notice it
- The lights of a building in your garden glow in their own colour: inside through the windows, outside under the canopy
- Under the hood: the drawing tool of Your home is split into smaller parts; you will not notice it
- The house as drawn turns on Home: swipe sideways, after 20 seconds it is straight again
- On the phone the whole house with the power, the number for your panels and the path of the sun
- Tap anywhere in a room to open it, not just on the floor
- The dryer faces you, and every room shows its name
- The Settings gear is round
- The house as drawn shows the weather: clouds, rain and snow, on the roofs too, and the holidays
- On Home the path of the sun runs around the house; the screen when nobody is looking shows the moon and stars in the evening
- The power right now: from the grid through the meter box at the street, from your panels, back to the grid, to the car and the home battery; tap a line or label for the energy card
- The label of your panels sits by the roof and can be tapped; a radiator gives off heat when the room is heating
- The house as drawn is bigger on Home: the garden is shortened, as in the dollhouse
- Devices under the sloping roof no longer disappear, and furniture no longer runs through them
- Lamps shine in their own colour; the border has shrubs and lights, and a garden lamp stands on a post
- More rooms show their name in the drawing
- Your home on the phone: the floors from bottom to top
- You is now called Profile, in Settings, the search and everywhere the app points to it
- The house as drawn loads without briefly showing the dollhouse first
- Display opens right away under You, without going to Home first
- Appliances such as the dryer have their own group in a room, no longer under Climate
- The house as drawn is now on by default: on Home, a room and the wall when nobody is looking you see your house as in Your home. Prefer the dollhouse? Turn it off under You › Display. If nothing has been drawn in Your home yet, the dollhouse stays
- The house as drawn follows the kind of home: a flat without a garden, and without a roof when there are floors above; a house on a plot with nothing on it yet is shown close up
- The house as drawn on the phone too: on Home the house close up, in a room the floor with furniture; without names in the drawing (they are below it), and tapping works
- The house as drawn: tap a room to open it, the garden, terrace, driveway, garage or garden shed for their sheet, and the panels for the sun on your roofs; in a room, tap another room on the floor
- The house as drawn: the doorbell, cameras, the awning and the outdoor units hang on the wall closest to where they are in Your home; the grid line runs to the front door from the drawing; the car follows the length of the driveway; a tree only if the front garden has room
- The house as drawn: if nothing is drawn in Your home yet, the dollhouse stays
- Screen when nobody is looking: the sun arc stays in view in summer
- Your home: the canopy belongs to the ground floor only. The floors above reach that much less to the front; rooms, windows and devices in that strip move to the facade
- Your home: Canopy below only shows on the floor the canopy reaches into
- Your home › Where is the street: the street at the front comes first
- Your home: streets are kept as a direction and distance, without names. Another front side is only possible while nothing has been drawn, because the drawing does not turn with it
- Your home: while the maps are searching the choices are greyed out, an icon spins and each map gets a tick when it is done
- Your home in 3D: the canopy has its own sloped roof; on the floor above, the strip shows as Canopy below
- Your home: with a floor above you the Roof tab is not shown; on the top floor you draw the roof yourself
- Home and Set up: the building around an apartment has the number of floors you chose
- Your home in 3D: the back door in wood, French doors and a sliding door in glass
- Your home: the sheet of a floor says how many doors and windows there are, and where to tap
- Setup: What kind of home is the same part as in Your home, with the walls against the neighbours
- Home: if your front faces east or west, the sun now crosses the arc from left to right again, not backwards
- Your home: one device is one icon. The floodlight and the motion sensor of a camera no longer stand apart in the drawing, but under Also built in on the camera’s sheet, and move along with it
- Your home: a motion sensor has its own icon instead of a thermometer; the temperature it also measures is on its sheet
- Your home: the doorbell from Lights, cameras and weather goes next to the front door by itself, even if it is not called "doorbell"
- Your home: the doorbell stands outside next to the front door by itself, as soon as a front door is drawn and the doorbell had no place yet; then drag it wherever you like
- Your home › Outside: Start again from the map puts the plot, the house and the buildings back as the first time; Step back brings your drawing back
- Always-on display and Screen off belong to each resident, under You › Your wall: the wall does it the way whoever applies chose, and when nobody is home the way the main user did
- Under Your calendars you choose whether your calendars also show on the wall when you are home
- This screen and On your home screen are listed separately under This device
- This screen, the always-on display, Screen off and On your home screen are under You, in Screen; each opens its own sheet
- Lights, cameras and weather is now only about cameras, the doorbell, lights and screens, the weather and notifications
- You enter the main fuse the same way under Energy and in Set up: first 1 or 3 phases, then the amperes as buttons, with Other for your own value
- The kind of contract is one row under Energy and in Set up: One rate, Day and night, Per hour or Don’t know; then only the prices that go with it
- Adjust for Your home in Set up opens Your home, with a bar back to Set up and Done to the next step
- Choosing a car or charger yourself: each in its own list
- You add a car, charger or home battery in one place: Add device › Car and charging or Home battery. If it is not listed, choose it yourself, or make a charger from separate sensors
- The card of a car, charger or home battery has Hide at the bottom instead of Takes part; bring it back under Add › Hidden
- Whether SunArc may set the evcc mode is on the charger’s card
- If you draw your home yourself, without a map, Solar panels puts the panels on that outline: pull an outside wall straight and the roof changes with it
- The map is in one place now: Your home › Shape. That is also where you choose the roof shape and turn the ridge
- Roofs and panels is now called Solar panels and sits under Energy: the panels lie on the roof from Your home, with the street at the bottom like in Your home
- The map shows the credits for 3D BAG and OpenStreetMap
- Settings and What your home can do count the same: what is missing and what can be added
- When a tile in Settings says something is missing, on a phone the top of the tile shows what, with a tap to it
- Contract and prices, Meters and Lights and screens fit on the wall screen, also with many fixed costs, meters or lights
- The Features page is now named like the button to it: Lights, cameras and weather
- The assistant knows about the charger and the boiler, and looks in the manual first for "what does … mean"
- Someone who speaks only a language other than Dutch or English, such as French or German, gets the app in English automatically
- The question mark next to the title of Your home and Devices opens a short piece about that page, instead of the whole manual
- Below each piece is what else that page explains; a tap puts it in the same sheet
- The question mark is a little larger, easier to hit on a phone
- Humidity is only shown at a device that measures it itself; the room humidity is under Climate
- Humidity is shown next to the temperature, in the sheet of a room under Climate and in the sheet of a device by hand; if the device does not measure it, the room does
- The sentence for a room now says what SunArc does or would do, no longer in the first person
- A house without solar panels no longer gets text about sun in Devices, Today, Settings and the assistant
- On the wall screen the sheet of an air conditioner on heating fits again: Helping the boiler is one line there
- What stands loose in the garden no longer shows as a grey box on the ground floor
- Your house › Outside: the garden house and the shed are two separate buttons, so you can have both
- Where is it? also shows the parts of a space outside, like the terrace and the border in the garden, under their own heading
- Set up is no longer in Settings: What your house can do offers it when something is still open, and search finds it
- In Settings, the line with the sun fan is one button to What your house can do; the second button next to it did the same
- How far your house is and the button Set up in Home Assistant are now on What your house can do; an old link ends up there
- Features, the assistant, residents and Set up are together under App and residents
- Every climate device shows itself with its task, also when a radiator follows it. The radiator says which thermostat it follows, instead of Smart
- A zone that the room radiator heats along no longer gets the warning Nothing keeps, but: heats along with the thermostat
- When an air conditioner runs by hand, the button says what it does: Off, back to your schedule
- A plug with a room is set up, even when it is not on solar
- For an air conditioner or thermostat you choose here where it is; what SunArc does with it, you choose under Climate
- Under Add › Loose sensors you only see sensors from integrations such as Modbus, MQTT or REST, no templates, helpers or weather
- An air conditioner or thermostat that can run on solar but does not, says on its card: Put on solar in Climate
- In the sheet of a zone under Climate, such as the sitting area, you choose the task of its devices. The room has a button to the zone
- Where is it? in Your home shows every part around the house; choosing a part switches it on
- A thermostat or air conditioner that also measures humidity shows it in its row and its sheet
- Watch only is now called Does not take part
- Energy keeps only your panels, the connection, the meters, the prices and the heating
- A zone with its own control, such as the seating area, says under Climate which device controls it, with a button to the room where you choose that
- Under Climate, what a device is and what the room measures with take two lines instead of being cut off
- The What SunArc does sheet now reads as whole phrases: "Thermostat is set to 20° and is idle" next to "Do nothing". It used to say "Nothing either" under "SunArc would"
- The What SunArc does strip is only there while SunArc is watching. Once SunArc controls the climate itself, the line above the house already says it
- Helping the boiler says "Would help since 07:36" and "would help 1×" while SunArc does not switch the air conditioner yet, and uses the room name you gave it
- A room that heats along with the thermostat of another room is called "The laundry room heats along with the thermostat" in the bell. It used to say nothing kept the room at temperature
- A boiler that has no room yet is still in the house: on the ground floor, in the smallest room. Give it a room later and it stands there
- Also in the bell: a device that should help on solar without its power, a room where nothing keeps the temperature, setting back after by hand that failed, a plug that did not switch on with solar, a planned task that was not done, and a weather forecast that stays away for six hours
- A notification goes away by itself once it is right. If it is a choice that may stay, it has a Leave it button
- The large headline on Home now only says what really happens in the house. "The house is waiting for sun" also appeared when only SunArc was waiting and nothing in the house was. That is now in the strip
- SunArc no longer says that climate only takes control after 30 winter days. Those thirty days are a one-off test in the maker’s house. Later you turn on control per room. Changed in the tour, under Control and under What your house can do
- Does SunArc run on its own server, outside Home Assistant? With HEMS_LOKAAL_LEZEN=1, someone on that server itself can read the app without signing in, for example to look along with a problem. Controlling always asks for a sign-in
- Does SunArc run on its own server, outside Home Assistant? With HEMS_DEUREN=1 you can do everything the add-on can there: control by hand, switches and the buttons of an IR remote, plugs, charging, lists and notifications on your phone
- Reporting is paused until January. SunArc is getting an overhaul, so everything becomes easier to find and to understand. The Report a problem button now says so too
- Thank you to everyone who tests. Your reports have made the app much better. Updates return in January

**Fixed**

- If you tapped too cold or too warm on Home, or changed something at Sharing the sun, the times of Extra warm disappeared
- With a new installation, connecting to Home Assistant failed, also with Try again
- On Home, the heating temperature was shown as the target while cooling
- If you went back to Set up from a step on your phone, you sometimes had to tap twice
- In the light theme, some texts were hard to read, such as on the page after the update
- A long list of what is new opened at the bottom. It now starts at the top, and the tour waits until you close it
- In English, not everything fitted on the screen at Energy and Your house
- For an air conditioner that is the main heating of a room, there was no place to fill in its power. So SunArc could never control such a room itself
- If a thermostat was on Eco, the safety net test failed. SunArc could not turn it up either. Now Eco goes off first when heat is needed
- A thermostat that was off could keep reporting that it was heating. SunArc then thought the boiler was burning and turned on an air conditioner to help. Now off always counts as off
- An air conditioner again only helps once the boiler has really been burning for a few minutes. If the thermostat had been on for longer, it sometimes started right away
- Ask why a room is being heated while the target has already been reached, and the assistant now says so
- A thermostat that only knows on and off and does not say whether it is heating was not counted at Climate › Who is in control. That kept the room closed, even though it was heated every day
- If you swipe right while a sheet is open, you no longer go back a page by accident
- If two screens save your house drawing at exactly the same time, saving no longer fails
- The heating no longer turns off because a room has no temperature for a moment
- "Remove the heating task" and "stop heating" no longer turn the heating on. If it is not certain that you want it warm, the assistant asks first
- Heating outside "until 21:30" now turns off at half past nine, and not already at nine
- If a question is not about your home or SunArc, the assistant says so. "What does a ticket to Rome cost" used to give you the cost of your power
- A question about a space outside, such as "will it be warm tomorrow", never changes what is planned any more
- Changing a task never quietly makes a new task any more. If the assistant does not understand what should change, everything stays as it is and it says what is planned now
- The assistant also copes better with Dutch words your phone writes down wrong. You can now also say "change the end time of tomorrow"
- "Set the kitchen to 20 degrees" no longer sets the light to 20 percent
- The text on a yellow bar is easy to read
- The page no longer jumps away after you change something
- The assistant reads times for heating better. "Set the heating to 17:00" set it to 17 degrees right away, and "from four until midnight" started right away. If the heating outside turns off earlier than you asked, it says why
- A question to the assistant no longer switches anything. After "Was it cold in the living room last night?" the heating could go up, and a question about a lamp or a screen could operate it
- In SunArc on your phone, the step where Tailscale gives an address stayed open, even when it already worked
- With the latest Home Assistant, people who are not an administrator could not always open SunArc
- The bell sometimes said a device was gone from Home Assistant, while SunArc only stopped showing it separately
- If you named a light together with its room, a light with the same name in another room could switch off
- In the light theme, room names in Your home are easy to read again
- Your home no longer saved anything if the drawing had a window or door of exactly 30 centimetres
- If you have a shed and a garden house, Home now shows them both next to your house
- A doorbell or camera on an extension or garage now hangs on the right wall on Home
- On the phone, the voice of the assistant sometimes stopped just before the end of the last word
- The app on your phone: logging in now also works when Home Assistant uses another port than 8123
- The name of a preset from Home Assistant is now placed safely in the button of the sheet
- On a narrow phone, the microphone and the last tabs on Home were half off the screen
- A garden room you turned on in the evening was already off again at 22:00
- On the phone, the help, bell and settings buttons were missing at the top of To do and Regular and planned
- On a narrow phone, the settings button under Devices in Home Assistant was half off the screen
- A tap low on the bell or the settings button sometimes went to the previous page
- In Home Assistant the page could crash when you tapped the menu, in the newest Chrome
- The first time someone rang the doorbell did not count
- A new name in Home Assistant came through much later
- Without solar panels, the shape of your home and your garden disappeared after saving at Energy
- On Today the night area did not fit its frame
- In the example home the sun went from right to left
- Devices › Add was missing Shading, Cameras and Sensors
- The dryer card on Home opened Devices on the last chosen kind. Now it opens the dryer at Appliances
- On Today the outside temperature ran through the small house
- A device that stopped responding now says so more clearly
- A report through the GitHub app on the phone arrived without report code and version, and then stayed on still open
- The title of a report broke off in the middle of a word
- After midnight the header said Tomorrow, but the Today tab was lit
- How does SunArc know this folded itself up again after a few seconds
- When saving failed, the message only showed at the top of the page. Now it also shows at the button you tapped
- A save that got stuck held back everything you changed after it
- A washing machine or dryer that was not yet in the list had an empty card in a home without panels. Now it says what it is doing and how SunArc can start it on time
- On the phone, the row of kinds under Devices also slid up and down, so the line under the chosen kind was half hidden. Now it only slides sideways
- With a Samsung through LocalThings, SunArc could press Start diagnosis instead of Start
- A screen looked like a roller shutter on the room page. Now it is the same screen everywhere
- A few sentences on Today were cut off or odd, such as SunArc would in the key at the bottom
- An open sheet for the dryer or washing machine kept showing the old state when it had been set up in the meantime. Now the time for ready by appears right away
- On the wall, Today with many rooms had its texts running into each other. Now each room gets a short row and the open room keeps its space
- On the phone the sun arc ran through the text at the top. Now it stays below it
- Today showed no rooms at night until 06:00. Now it shows the last six hours
- A doorbell with a package camera, such as the UniFi G6 Doorbell Pro: the regular camera and the package camera are now two cameras, and the bell shows the regular one
- Settings: every button says what is behind it. Your data (with the backup) and Version are two buttons, the App and residents page is named like its tile, and Connection and Meters are named as in Energy
- To do (which lists and calendars, including waste collection) is under Extras instead of Assistant, and Extras says how many are on
- The address and key for linking with Home Assistant stay easy to find, also once linked. Search now also finds backup, log, start over, link and language where they really are
- Your house: on a lamp of a lamp group that stands apart, you can now choose As one lamp right there. When you set the lamps apart, a lamp without its own place starts in the room of the group, not in an old place from before
- Devices: since 0.306.0 the door of a dryer or dishwasher showed as a separate device in the room, with closed since. It no longer does
- A door or window sensor did not reach SunArc: only motion and smoke were followed. It now shows under Devices and in its room
- The door of a dryer or dishwasher no longer counts as an open door for learning
- Home: the Today card colours its bars like the large chart. Heating is orange, cooling blue; what a device really did is solid, what SunArc would do is faint behind it. The large chart now colours each piece on its own too
- Home on the phone: the strip showing what SunArc does no longer covers the line with rooms that have no place in your home yet
- Extras: if a voice assistant, AI task, list or camera was chosen that Home Assistant no longer knows, no change was saved at all. Such a choice now shows as not chosen, and saving works again
- SunArc now waits for the disk when saving a file, so a power cut never leaves an empty file behind
- To do: an air conditioner filter now shows up once less than 20% is left, like an almost empty battery; Features now says what the number means
- To do: Do now is now called For you to do
- A narrow wall attached to your house on the map made the house deeper and the front garden shorter; the front wall now stays where it is
- A storage room or garage halfway along a side closed off that whole side of the floor on Home; now only the stretch of wall by that room
- On an iPhone in the Home Assistant app, the ask bar and the tab bar sat too high: the space for the home bar counted twice
- On an iPhone in the Home Assistant app, the ask bar and the tab bar half overlapped
- Your home: the walls against the neighbours ran to the size of the map, also where you drew the house shorter
- In the Home Assistant app on a phone, the tab bar and the question bar sat in the middle of the screen instead of at the bottom
- A Somfy io screen showed as a roller shutter, and a curtain or awning without a type in Home Assistant as a screen. The name in Home Assistant now comes first: screen, curtain, awning, shutter or roller blind
- The tour: the highlight follows the page while it is still loading, and stops below a whole row instead of cutting through a card, chart or tile. On Today it no longer runs through the title
- Saving on Energy or Set up › Climate could erase the price per GJ, the switch-over of a hybrid and what heats electrically
- With electric heating, Helping the heating was shown, but there is nothing to help: the air conditioner and the heaters both use electricity
- The icons under What SunArc does with it were not centred in their box
- Heating showed an error about a plug that no longer existed, and then the page saved nothing
- With a heat pump or district heating the air conditioner always helped, because there was no gas price
- The example house used 610 W at night, and the app called that its standby use. It is now an ordinary 100 to 125 W
- On the phone the tour card covered what it explained, and on Energy it pointed at nothing
- In Devices, the picture of a screen jumped back to open after a few seconds while it was still moving to the chosen position
- When turning the house on Home, a garage next to the house sometimes appeared over the roof
- Your home did not yet come from memory as quickly as Energy
- In a large home, Your home and Energy recalculated everything every time
- A long scene name was cut off in its tile
- What your house can do and the welcome page showed a red error in the console while SunArc was still calculating
- The assistant did not always recognise a 429 error from a language model as free usage used up
- You could only control one light from a group separately by splitting up the whole group
- At Climate on the wall, the choice Keeps at temperature was cut off, and the degrees touched the switch
- At Climate per room on the phone, a device's name broke letter by letter
- The camera card at Devices was a button with buttons inside
- At The brain, Works fell under the Reset to default button
- If SunArc and SunArc beta are both on one Home Assistant, beta keeps everything in its own folder, and the SunArc integration stays with the add-on it was already linked to. With just one SunArc, nothing changes
- If your voice assistant is still there but Whisper or Piper is gone, Set up says so, and Set up voice opens that add-on. The voice assistant that is there stays
- The ticks follow along while something happens, with what is running now, and an error shows in the step
- Another Whisper model shows right away when you open the page
- Back from Home Assistant you land on Set up again, not on Home
- Home Assistant no longer restarts at Done, just as you want to start. If linking is still running, Go to Home waits until Home Assistant is back
- Access said an update needs no restart; that was not right
- The back-up now keeps everything you set and what the house learned, including Sharing the sun, the ready times of the hot tub and boiler, the switches, the reminders, the thermal model, the home battery and the standby use
- Starting over keeps the log. If you want that gone too, there is Start over without the log; it will not come back
- Notifications in the bell show the current text after an update, with the right link, and in the language you have now
- A phone set to English now gets its notifications in English
- Set up, step 1: the standard home no longer has a question mark, because it is a good start. The line says that from the map or drawing it yourself also works, under Change
- Set up, Done: everything sits above the buttons, also on the wall screen, and the assistant is there too: talking to your home, with a language model and your voice
- The privacy notes now also say what you choose yourself: a cloud language model for the assistant gets your question and the conversation, a cloud speech service your voice
- Set up and Settings count your home the same way: devices apart from what heats or cools, and indoor rooms apart from what lies outside
- The add-on documentation describes today's app again: Energy with Standby use, Connection and Car, Settings with Your home, the bell, Report a problem and Backup and version
- The documentation says exactly what goes out: the weather forecast, with your location rounded to about ten kilometres, and only when you ask for it the maps of your neighbourhood, never your address
- Safer in the add-on: SunArc now only accepts what comes in through Home Assistant. Another add-on could previously control the app without logging in
- At start-up the log now says so when the comfort settings from the app could not be read, instead of skipping it silently
- Your home, Plot: an outdoor unit on the house or the garage stays there. In the drawing it jumped back to its place outside
- If a radiator valve is open while the boiler is not firing, Home now also says so under a headline like Chilly morning, and under the headline of one room being heated, not only when there is nothing to do
- A radiator valve with its valve open counted as heating, even when the boiler was not firing. Home then said the living room is being heated while the thermostat was off. Now the valve says valve open, the boiler is not firing, and the radiator in the drawing stays cold
- Your home, Shape on a phone: after drawing a new box, the question Is it part of your home? scrolls into view. It was below the drawing, and a swipe over the drawing removed the box again
- Home draws a lamp the way you chose it under Your home (a wall lamp, a floor lamp), no longer only by its name
- Scene pictures: Majestic morning, Ruby glow and Savanna sunset get their picture under their Dutch names
- Your home, Plot: a strip that is added or freed belongs to what lies next to it (the driveway, the garden), and no longer becomes a separate What is this? area
- Your home, Plot: removing a piece next to the house or a building no longer straightens the wall. It goes to the driveway or garden next to it
- Your home, Plot: Back to the land registry when you made the plot bigger or smaller yourself
- Your home: when you drag a part to size, the rooms in it stretch along
- Your home, Shape: a garage you draw over an extension from the map can now be tapped, and the names of garage and extension no longer sit on top of each other
- Your home, Floors and rooms: such a garage got no box of its own on the ground floor. Now it does, also when it was drawn before
- Your home: the floors no longer count a zone as a room without a place
- The state of the house: the bar now picks the most important room with a thermostat, such as the living room. In 0.281.1 it could still be another room with its own thermostat, such as the bathroom
- The state of the house: the bar with the parts of the day shows the degrees of the room with the thermostat again, such as the living room. It sometimes showed a room with only an air conditioner, even when the message above was about the thermostat
- By hand until the target is reached: the sentence now also says the latest time it stops, like the time next to it
- Your home, Shape: an extension or garage SunArc estimated for panels could not be removed (That did not work). Now it can
- Your home: Where is the street? › another side said That did not work when the map had already drawn boxes. Now the house turns with everything in it
- Your home, Yard: a large What is this? box outside the land registry boundary (the rest of the estimated yard) no longer stays
- Your home, Yard: tapping a shed or garage on the yard showed the house panel. Now it has its own panel, with Remove
- Your home, Floors and rooms: tap the wall between two rooms and choose Open. There is then no wall but a dotted line, and both rooms are zones of one space, also with an extension. Each room keeps its devices and control, and Home draws no wall there
- Your home, Floors and rooms: when you pick an area from Home Assistant as a zone of a room, its devices without a room move into that zone
- Your home, Floors and rooms: a zone you made yourself can be removed again with Remove zone ...; the devices stay in the room
- Home on the phone: in Home Assistant in the browser, without full screen, the tab bar fell behind the question bar; the question bar and the panels at the bottom now move up with it
- Car: in the Charging panel the choice Until you unplug the car fell off screen; the four choices under How long are now in two rows and it is called Until unplugged
- Energy: on the phone the name Energy is at the top again
- Phone: in Home Assistant in the browser, without full screen, the tab bar at the bottom fell off screen
- Car: plain words for the cable: Plugged in, Not plugged in and unplug, also in notifications
- Car: when the car is not charging, Charging no longer shows 0 A
- Car: if the car does not share its charge limit, a link lets you choose it yourself
- Charging by hand: a Zaptec gets a different current at most once every 15 minutes, because many cars dislike a current that keeps changing
- Car: a charger that only gives the cable in its status, like a Zaptec, now shows whether the cable is plugged in
- Car: the range comes from the battery, not from an empty fuel range and not with the air conditioning on
- Car: if the car and the charger do not share the charge limit, you choose it yourself in the car's panel (80, 90 or 100%)
- How far your house is: The car on solar only appears when Home Assistant has a car or a charger, so it no longer asks for a charger in a home without a car
- Solar panels: a wing (an extension as tall as the house) has the house roof across it, with two sloping sides for panels
- Solar panels: saving keeps what you chose for a building in Your home, such as a wing, a conservatory, the dormers and the canopy
- Your home: when you turn the house, the rooms upstairs in a wing stay in place
- Your home, Plot: the plot boundary is a green line with dots; drag an edge or corner with your finger to make the plot bigger or smaller, and a corner inwards for an L shape
- Your home, Plot: in the panel, under Plot boundary, choose the land registry, the estimate or a blank sheet (the house plus 3 m); nothing is removed
- Your home, Plot: anything outside the boundary stays, greyed out, until you choose: Boundary around it or Remove; the house and the buildings always stay inside
- Your home, Standard home: the House tab shows your home from the front, with the floors and their rooms, the roof, the neighbours and what is around the house; tap a floor to divide its rooms
- Your home, Standard home: in the panel you choose the type of home, gable or flat roof, what is under the roof and what is around the house
- Your home, Standard home: the line at the bottom now names From the map and Draw it yourself to go back to your drawing
- The home as you chose it in Your home now also shows on the assistant, in Set up and in the film: drawn, or the standard home if you chose it or have not drawn anything yet
- Solar panels: under The house the letters of the roof sides are on your drawn roof; a side on the other side of the roof is named in the line below
- The assistant also highlights the room it is talking about in the drawn home
- Your home: at the top you choose how to start, From the map, Draw it yourself or the Standard home, with the versions and Start over below
- Your home: the Standard home only has House, Floors and rooms and Devices
- Your home: switch to Draw it yourself with a copy of the map shape, an empty sheet or your earlier drawing; first you see what changes
- Your home: what is new in your layout stays saved, also if you briefly use an older version
- Home: with a drawn home the standard house never shows first any more; after an error the glow stays until your home appears
- Lights: the switch flips the moment you tap, under Devices, in a room, in Favourites and outside; a second tap right after does not count, and it stays until the light reports back (ten seconds at most)
- Your home: under Shape you choose whether an extension has one storey or is as high as the house
- Home: an extension as high as the house continues on the floors above, with the roof of the house across it and joined up
- Your home: a measurement typed next to a wall moves the wall up to the next wall, as when dragging
- Home: rain and snow fall again on the drawn house, on the phone too; before they only shook a little and seemed to stand still
- Your home: a garage, shed or carport that stands apart is a fixed area on the plot with its own name, like the house
- Your home: under Shape you choose whether a garage, shed or carport belongs to the house or stands apart on the plot
- Your home: with a front garden the garden is called Back garden, and you can add a second canopy
- Home: a conservatory in a real home now also shows as glass
- Energy: Solar panels and Meters looked as if two different inverters were chosen, while they were the power and the meter of the same inverter
- Energy › Solar panels: choosing and saving no longer worked when the old inverter was gone, not even the direction and tilt from the 3D map; the old one now has a cross and drops out when you choose the new one
- Energy › Meters: no more series from an integration that is already gone from Home Assistant, such as an old SolarEdge
- Energy › Solar panels: the grid meter, a charger and the peak power of the panels are no longer listed as inverters
- Solar panels: when some of the planes come from the 3D map, the label says so
- Home: the sun above the house is back for a house you drew in Your home, also without a compass
- Home: a conservatory now shows as glass, with frames in the walls and a glass roof, instead of as a plain extension
- Home: a space with its own name, such as Bathroom or Guest room, counted as storage, so the ground floor looked like a closed block. The type now follows from the name, also for what was already drawn
- Home: after an update or a short outage your drawn home comes back by itself, also without refreshing
- Signing out works again: the button is on Residents next to yourself, beside Signed in since, also on the wall screen
- Searching for sign in, and Residents in Settings and Set up, lead to Residents again
- Your home: make a zone in a room yourself, like the dining area, with its own name or an area from Home Assistant
- Your home: add a building in Shape, also without a map: an extension, conservatory, garage, carport or shed
- Your home: set the height of each floor
- Home: your drawn home no longer falls back to the standard home. Only your choice in Your home counts
- Your home: a building can also be a conservatory. It belongs to the home, like an extension
- Your home: a wall with the neighbours is yours only, shared and warm, or shared and cold (a garage or shed of the neighbours)
- Your home: drag an inner wall up to the next wall and the narrow strip in between merges into the space next to it
- Your home: choose at the top of Shape how you start: From the map, Draw it yourself or the Standard home. Every choice keeps your drawing
- Home: the standard home only shows when you choose it; the switch for it in View is gone
- Setup first says how you start, and no longer guesses that your home is detached
- Your home: the tabs are Shape, Roof, Floors and rooms, Plot and Devices. The plot has its own tab, and you open the 3D home with the View button
- Your home: the floors on the left only show what belongs to each tab, and a tap never switches tabs any more
- Your home: on the phone a long explanation continues on a second line instead of being cut off
- Your home: Try the map again no longer drops part of a drawn home, and keeps your own roof and the buildings around it
- Your home: the smallest space is 30 cm, so a meter cupboard can be drawn. In a narrow space the name stands upright, and a tap in the middle picks the space
- Your home: a button with a clock opens the versions of your home. Restore an earlier version, also after a restart; your home as it is now becomes a version first
- Your home: start over with just a floor, the plot, the shape and roof, or the whole drawing. You first see what goes and what stays
- Your home: Try the map again makes a trial with today’s maps, next to your home as it is. For each difference you choose Keep or Take over; the panels stay as they are
- Your home: Delete for good removes the drawing and all versions, after a second tap. Rooms, climate and panels stay
- After Back to automatic the notice disappears at once, not only after the next decision
- Back to automatic is a small button next to Go to the device, no longer a large main button
- Back to your controller now also undoes what was changed on the device itself
- On the wall screen, Until 22:00 fits in its button again under How long
- Your home: the charger is in Devices and you drag it to its place, like a device. Home puts it there: against the wall if it is close to one, otherwise free-standing
- Your home: in Shape on the 1st floor, an extension on the ground floor now has a dotted outline instead of only its name in an empty space
- Your home: if you chose the wall shared with the neighbours before the front was known, and the 3D map sees it on the other side, Your home asks once more
- Home: on a short driveway the car now shows too, drawn a little shorter
- Home: a utility room no longer gets a kitchen unit
- Your home: you can always choose the street yourself. If SunArc does not know where the street is, it asks, also when OpenStreetMap did not answer (with Try again)
- Your home: tap a wall to share it with the neighbours, also just part of it or the front
- Your home: an extension that is really the garage becomes a garage without removing anything
- Home: your drawn home also shows when your spaces only have their own name, with the rooms without a place below it
- Your home: choosing another shape, such as no map, and back no longer removes your doors, windows or Outside. Every shape is saved on its own, also after a restart
- Your home: Outside no longer starts over by itself when your home changed. Your home asks first
- Your home: removing a floor or choosing another shape first tells you what goes and what stays saved
- Your home: a building you pointed out yourself stays, and turning the home works again after resizing the garage
- The assistant: if the sound of the voice dropped out, two voices could talk at once. And if you tapped to stop it just before it started, it talked anyway. Now there is never more than one voice
- The assistant: with reading aloud off, the goodbye after "No, thank you" stays on screen for a moment again
- By hand: if you turned something on with an end time right after SunArc restarted, it could forget that end time. The device then stayed on. It now first reads what was already running
- Connection: after Home Assistant restarted, SunArc made decisions before everything had loaded. The mode could briefly jump to Away. SunArc now waits until Home Assistant is ready, for up to 5 minutes
- Connection: if a device changed while Home Assistant was starting up, SunArc could think you had adjusted it. That no longer happens
- Today: on a phone, the days under How the forecast held up ran outside their box on Yesterday. There are now at most seven days side by side
- Yield and Power now: what's on now left out every air conditioner and plug with its own meter. You now see them, with what they use. This also applies to a plug you hide in the rooms
- Plugs: if a plug's meter reported its power in kW, the app showed far too little. It's now correct
- Connection: after a Home Assistant restart, SunArc often stood still for more than ten minutes. It now keeps trying, usually until shortly after Home Assistant is back. This also applies when Home Assistant is still starting and doesn't answer properly
- Connection: if Home Assistant lost its network or power, SunArc could keep calculating with old readings. It now keeps checking that Home Assistant is still there. If it gets no answer twice, it reconnects
- Today: tapping Yesterday did nothing until everything had loaded, and sometimes the page said nothing had happened while it was still loading. You now see Yesterday right away, with a loading message until the data is there
- Today: if the page stayed open past midnight, Yesterday still showed the day before. The page now loads the new day
- Appliances: with Home Assistant in English, one Home Connect machine could be listed twice, and SunArc sometimes used the wrong sensor to see whether it may start. If it was on solar, that choice stays with the same machine
- Appliances: if the same machine is in Home Assistant through both Home Connect and Home Connect Alt, it now counts once with English names too
- Devices and Add: if you typed something in a panel, such as the size of the home battery, the car battery or the power of a plug, it could disappear when the page refreshed. The panel now waits until you have finished typing
- Devices and Add: if you changed two things in a panel shortly after each other, the second choice could undo the first. They are now saved one after the other
- Standby power: on a busy device, the field for the reason sometimes stayed open after Enter, even though your answer was already saved. Escape now closes the field too
- Your home: Saved could already show while your last change was not saved yet. If you then did something that reloaded the page, such as hiding a room, that change could disappear
- Updating: after an update, the bell could still say the new version was ready when it was already running. The bell, the update window and the Update button now all check which version is running first
- Control: electric heating that may run on solar, without a power meter, also counted when it was on but not heating. SunArc then counted on solar power that was not there. It now only counts when it can really be using power, and never for more than your home uses
- Devices: The air conditioners now only counts the air conditioners. Other heating could be included before
- Your house: in the side view under Roof, the ceiling line went through the sloping roof when the gutter is lower on one side. That line and the loft space now stop at the roof, and so do the floors
- Your house: if you had already drawn and the street was on another side, you could only choose Keep it, and your house stayed turned the wrong way. That also made the garage, the neighbours and the yard wrong. If you chose that before, the question now comes back once
- By hand and tasks: until the end of the part of the day now stops when the next part begins, using your times under Comfort. Before 22:00 it was always 22:00, even at 05:15. At night it is still two hours at most. Until the target keeps its own latest time
- SunArc beta: the app sees its own updates again, and searching for updates works. You only see what is new since your version
- Add-on: dates, days and numbers are in your own language. Today under The engine, Skip today under Sharing the sun and the questions per day under Talking now work there too
- Your house: in the add-on, SunArc did not save what See what the maps find found, such as the streets and the front. You could still choose a map, so your house could be turned the wrong way. If so, choose Without a map under Shape, let the maps look again and choose your map again. Your drawing is kept
- Your house: if you drew something and then changed the name of a floor, for example, your drawing could disappear again
- Your house: in a home with two floors you can now also add a second floor
- Your house: a room without its own type now has an icon in the list too
- Your house: what kind of house you have no longer depends on the front. If the front was not known, a house in a row could look detached
- Your house: if there is a garage against the side wall, the size of that wall no longer covers the word Garage
- Home and Your house: a house with two floors and only a loft space is now drawn correctly. The top floor has a ceiling and the roof above it is closed. If the top floor is called Attic or your house has three floors above ground, it is an attic under the roof
- Your house: if SunArc does not know the front yet, it uses the street of your address when you let it check the maps. This applies to a shape from the map, as long as you have not drawn on it yet
- Your house: the eaves height now comes from the roof of your house, no longer from a low garage or a canopy in the same building on the map
- A new home: a floor named Buiten, Tuin, Outside or Garden in Home Assistant is placed under Outside, whatever its level. So is an area named Overkapping or Pergola
- Roofs and panels: when you save something there, the streets and removed buildings from Your house are kept
- To do: on the phone, the knob of the switch under Fixed and planned no longer sticks out
- If a washing machine, dryer or dishwasher is connected through two integrations, such as Home Connect and Home Connect Alt, SunArc finds it only once. In 0.256.1 it could appear twice under Add and in Sharing the sun
- SunArc now also finds a washing machine, dryer or dishwasher that can start remotely if Home Assistant is set to another language, or if you renamed the entities. This works with Home Connect, Miele, LG ThinQ and SmartThings
- Devices: the number on Add now always matches Newly found. A charger, car or home battery that you hid no longer counts
- Show individual lights: if a group is already shown because of a light that is hidden or disabled in Home Assistant, the explanation next to the switch is now correct too
- The higher setting for an air conditioner that is heating, from 0.255.0, has been undone. The explanation for it was wrong: measurements showed that the air conditioners did not stop. Only when helping the boiler can an air conditioner still be set above the target, by 2° at most
- What your house can do › Heating per room: an air conditioner that keeps the room at temperature now counts. If you heat with air conditioners, you no longer see Radiator valves needed
- What your house can do › on solar: if you said during setup that there are panels, but they are not in Home Assistant yet, it now says Connect inverter instead of Solar panels needed, with a button to Energy setup
- What your house can do › The car on solar: this always said Charger needed, even with a charger already there. Now it says what is really missing: a charger, solar panels or a smart meter. With everything there, SunArc watches along and tells you on the Car page when there is sun to spare
- What your house can do › Cheap hours: an hourly price under Energy setup now also counts as a dynamic contract
- What your house can do › Home battery: working out a year hour by hour held up the whole app for half a minute, including the way back to Settings. Now it takes a fraction of that, is kept after an update, and a tidy placeholder shows until the figures are ready
- Standby use and other hour-by-hour sums are also ready much sooner
- SunArc's components are updated, and the image now only contains what it needs to run. This removes known vulnerabilities a scan found
- A device that may also run on sun, such as electric floor heating, no longer counts as power that can be freed while it heats because the room is too cold. So an air conditioner no longer heats on sun with power from the grid
- At startup, the log no longer names a device Home Assistant has not shown yet, such as a radiator knob that simply takes part
- SunArc sometimes mistook a setting your old control makes at fixed times, such as 06:00, for someone adjusting the device themselves. Not anymore
- Settings › Climate still showed Heating type. It now shows Measuring and control; the heating type and Sharing the sun are on the Energy tile
- A few lines still said you switch On solar on in a device's sheet. They now point to Sharing the sun, as do search, Help and What your home can do
- Climate: in a zone, the buttons With the room and Own control overlapped
- Standby use: the arrow to earlier nights is easier to hit with a finger
- Energy overview: sun and grid fell outside the card under Per device and Per day on the wall display
- The boiler texts now use the same word for heating everywhere
- Set up › Climate: the choice per device had lost its styling since 0.234.0
- Turning the house on Home sometimes suddenly showed the dollhouse: at some angles the car stood behind the house and the drawing failed. That is fixed, and if a drawing ever fails, the previous one stays
- The beam of sunlight pointed above the roof; it falls on the panels again
- On a wider screen (16:9) the sun path ran through the heading on Home; it now fades there, and the sun stays visible with a soft glow behind the text
- Top right on Home, climate outside the schedule, such as in a space outside, showed a code instead of its name
- Heating by hand until 22:00 did not work in the morning: the service refused anything more than twelve hours away, and before ten 22:00 is further away. Now up to a day is allowed
- In the house as drawn, blue dashes flew across the picture when an air conditioner was on: the fan of the outdoor unit spun around the corner of the drawing instead of its own centre
- In the house as drawn, an air conditioner that heats now blows orange air and one that cools blue, by what it does itself
- Furniture in a room was cut off: the side of the wardrobe by the wall behind it, the bedside table by the bed
- Under Your home › Shape the spinning icon ran through the text The maps are searching
- A window under a dormer was drawn as a roof window over the dormer
- A room with underfloor heating got a radiator by itself
- A garden house in the drawing: the glass front sits under the canopy, and the posts run up to the roof
- A window on the floor above the canopy was saved but disappeared when loading
- A door that opens outwards fell out of view under Your home › Rooms
- The canopy ran through the windows of the floor above
- The house as drawn: an attic that started as a storage room had no name and no temperature in the drawing
- Your home › House: a building standing apart on the plot (a garden shed from the map) floated as a loose roof in the distance, and made the house smaller in view
- Your home › Shape: pulling a building to its size moved it sideways when the house and the garage are one building on the map
- Your home: if your house becomes deeper or wider on the map, no "What is this?" strip is left along the wall; the rooms next to it run up to the wall
- Your home: a garage from the map that you assigned earlier gets the right size by itself (without the shed behind it); removing and assigning it again is no longer needed
- Your home: a narrow annex behind the garage (a shed joined to the house on the map) no longer counts as part of the garage; the garage gets its real length and width
- Your home › Outside: if a house stands against the garage, the plot boundary there also lies right against the garage, not only against the house
- Your home › Shape: Look at what the maps find first saves what you just drew, and only then measures
- Your home › Outside: the house on the plot always has exactly the shape of your home. A drawing in which the house covered half the plot repairs itself: Outside then starts again as the first time
- Your home › Outside: if the map shows a neighbouring house against yours (semi-detached), the plot boundary on that side lies against your house
- Your home › Outside: tapping the house opens its sheet, with Go inside and Adjust the shape, instead of jumping straight to the ground floor
- Your home: a strip of a few centimetres without a name (a rounding difference with the map) merges into the area next to it
- Your home › Shape: a garage or shed from the map that you assigned to your home disappeared from the ground floor (it is on the plot). It now stays visible with "under Outside", and its sheet has To Outside, the roof and Remove
- Your home › Shape: looking again with the same map now also fetches the roof planes and heights from 3D BAG; a house that chose its map earlier got no sloping roof and no dormer. A roof shape you chose yourself stays
- Results: a small block in the flow chart, such as the electric fire, had its name next to Rest of the house
- Your home › Outside: the plot boundary moves right up to the house or garage, as with a semi-detached house; a strip of garden along the edge may go entirely
- Your home › Outside: What is this? also lists places that do not exist yet, such as the front garden; choosing one adds it, with this area
- Add said twice that nothing was found for a kind without devices
- Setup showed an error in the browser for the voice in the house on your own server
- On a phone the text of the assistant follows the voice again, instead of staying grey until it is done
- On Home, tapping the attic opened the panels: the roof lay on top of it
- A device without a room could not be hidden; Hide is now also under Where is it?
- A hidden device you brought back had no room afterwards; now it returns where it was
- In Add a device, the buttons of What is new were stacked, with OK as a white box
- Setting a zone back to With the room was not taken over when that zone was on solar: the solar order still named it. Now it drops out of it, and the control takes over the new layout
- A hidden plug still showed as set up under Add › Plugs, with a tick next to No room yet. What is hidden now only shows under Hidden
- Loose sensors showed the rain from Buienradar and other data from command_line or REST. Now only what measures power, current or kWh shows there
- A plug without a room showed twice under Newly found and in the bell
- On the phone, Loose sensors slid sideways with a long name or state
- On the phone, Outside in Your home opened its sheet below the drawing, out of view
- A plug that belongs to a switch, such as the one of a heater, also showed as a loose device without a room. It belongs to the heater
- Helping the boiler did not fit on the wall display. Stops, saving the pump and quiet now sit side by side
- The state of the house said "would help out" while the air conditioner was off. What SunArc would do is now only in the strip
- In the light theme the clouds were invisible and "Watching" in the strip was too light. The clouds are grey, the text is dark blue
- In the What SunArc does sheet a thermostat sometimes showed a code, such as "heat_cool at 18°". It now says "heating or cooling at 18°"
- The notification about a room where nothing keeps the temperature used an old name for the room. It now uses the name from your layout
- Home on the phone: with a name and two residents, both the greeting and the mode were cut off. The mode is now on its own line below the greeting
- The What SunArc does sheet on the phone: a room name such as Living room broke in the middle of the word. The name is now on its own line, with the temperature after it
- On the home screen the beta was still called SC beta, with the old icon. It is now called SunArc beta, with the SunArc mark. An app already on your home screen gets it once your browser updates it, or when you add it again
- Rooms and layout: when a sensor or thermostat got a different name in Home Assistant, nothing in the layout could be saved any more (measure is a list of at most six known sensors). That old name is now dropped and the rest is saved. Put the device in its room again afterwards
- Devices › Add › Separate sensors: in the search field every letter ended up before the word. The cursor now stays where you type
- A thermostat or air conditioner that waits for a moment is now called Waiting under Devices. Only what really waits for sun is called Waiting for sun
- On the Car page, Charging on sun could not be read in the light theme
- The back button at the top of a page is now large enough to tap on the phone

## 0.178.2

*14 november 2026*

**Beter**

- Melden staat tot januari uit. SunArc krijgt een opknapbeurt, zodat alles makkelijker te vinden en te begrijpen is. De knop Meld een probleem zegt dat nu ook
- Bedankt aan iedereen die test. Door jullie meldingen is de app veel beter geworden. In januari komen er weer updates
- Instellingen: Wat je huis kan en Hoe ver je huis is staan in één vak met twee helften, elk met een eigen titel en pijl

**Opgelost**

- Apparaten › Toevoegen › Losse sensoren: in het zoekveld kwam elke letter vóór het woord te staan. De cursor blijft nu waar je typt
- Een thermostaat of airco die even wacht, heet op Apparaten nu Wacht. Alleen wat echt op zon wacht, heet Wacht op zon
- Op de pagina Auto was Laadt op zon in het lichte thema niet te lezen
- De knop terug bovenaan een pagina is op de telefoon groot genoeg om te raken

*English*

**Improved**

- Reporting is paused until January. SunArc is getting an overhaul, so everything becomes easier to find and to understand. The Report a problem button now says so too
- Thank you to everyone who tests. Your reports have made the app much better. Updates return in January
- Settings: What your home can do and How far your home is share one box with two halves, each with its own title and arrow

**Fixed**

- Devices › Add › Separate sensors: in the search field every letter ended up before the word. The cursor now stays where you type
- A thermostat or air conditioner that waits for a moment is now called Waiting under Devices. Only what really waits for sun is called Waiting for sun
- On the Car page, Charging on sun could not be read in the light theme
- The back button at the top of a page is now large enough to tap on the phone

## 0.178.1

*12 november 2026 · 0.176.0 – 0.178.1*

**Nieuw**

- Tik op Thuis op de zon, het net of de thuisaccu, op hun lijn of hun label: een blad zegt per apparaat wat het nu van die stroom gebruikt
- Op de telefoon opent een tik op een vakje onder het huis hetzelfde blad
- Bij Kamers en indeling › Buiten staat bij elke plek in de tekening hoeveel apparaten er hangen; een tik opent de plek
- Een zone in een kamer, zoals de keuken in de woonkamer, kan een eigen regeling krijgen met haar radiatorknop: een eigen doel en eigen tijden bij Comfort
- In het blad van de kamer staat elke zone met haar temperatuur, doel en knoppen, en de knop van een zone zet je met de hand tot een tijd
- De laadpaal staat in de tekening op Thuis, ook een uit losse sensoren: de stroom loopt van de zon en het net naar de paal en naar de auto
- Een tik op de laadpaal of de auto opent een blad: wat hij nu laadt en waarvan, de auto, de stroom per fase en wat hij vandaag laadde
- Bij Energie › Auto en laadpaal kies je ook voor de laadpaal waar hij staat, ook als er een auto is

**Opgelost**

- De knop Eigen regeling bij een zone deed niets als er nog geen radiatorknop in de zone zat; hij is nu gedempt en zegt bij een tik wat er nodig is
- Twee radiatorknoppen van hetzelfde type in één kamer telden soms als één apparaat, en dan verdween er een

*English*

**New**

- On Home, tap the sun, the grid or the home battery, on their line or their label: a sheet shows what each device uses of that power right now
- On the phone, tapping a tile below the house opens the same sheet
- In Rooms and layout › Outside, each place in the drawing shows how many devices are there; a tap opens the place
- A zone in a room, like the kitchen in the living room, can get its own control with its radiator valve: its own target and times in Comfort
- The room sheet shows each zone with its temperature, target and valves, and you set a zone valve by hand until a time
- The charger is in the drawing on Home, including one from separate sensors: power flows from solar and the grid to the charger and on to the car
- Tapping the charger or the car opens a sheet: what it is charging now and from where, the car, the current per phase and what it charged today
- In Energy › Car and charger you also choose where the charger stands, even when there is a car

**Fixed**

- The Own control button for a zone did nothing while no radiator valve was in the zone yet; it is now dimmed and a tap says what is needed
- Two radiator valves of the same type in one room sometimes counted as one device, and then one disappeared

## 0.175.1

*11 november 2026 · 0.173.0 – 0.175.1*

**Nieuw**

- Een schakelaar zonder meter, waarvan je het vermogen invulde, kan op zon zoals een slimme stekker: zet hem aan bij Regeling › Apparaten op zon
- In het blad van een airco die de cv helpt staat de dag: wanneer de ketel stookte, wanneer de airco hielp, en waar hij zelf kort uitging
- De kaart Aansluiting op Thuis, te kiezen bij Thuis aanpassen: per fase hoe vol hij is tegen de zekering, en welke het krapst is
- Een tik op de kaart opent een blad met de stroom per fase van vandaag in één grafiek, het hoogste per fase en wat SunArc doet als het krap wordt

**Beter**

- Bij Energie › Auto en laadpaal staat de weg naar een laadpaal uit losse sensoren, zoals via Modbus
- Losse sensoren toont ook getallen zonder eenheid, zodat een Modbus-register te vinden is
- Een airco die helpt, staat hoger als zijn eigen meter warmer is dan de kamer, zodat hij doordraait tot de kamer op temperatuur is

**Opgelost**

- Een lamp achter een schakelaar, zoals klik-aan-klik-uit, bleef bij Kamers en indeling "nog in te delen" staan als je hem een kamer gaf

*English*

**New**

- A switch without a meter, whose power you entered, can run on solar like a smart plug: switch it on under Control › Appliances on solar
- The sheet of an air conditioner that helps the boiler shows the day: when the boiler heated, when the air conditioner helped, and where it briefly switched off by itself
- The Connection card on Home, to choose in Customise Home: per phase how full it is against the fuse, and which one is tightest
- Tapping the card opens a sheet with today’s current per phase in one graph, the highest per phase, and what SunArc does when it gets tight

**Improved**

- Energy › Car and charger shows the way to a charger from separate sensors, like via Modbus
- Separate sensors also shows numbers without a unit, so a Modbus register can be found
- An air conditioner that helps is set higher when its own sensor reads warmer than the room, so it keeps going until the room is warm enough

**Fixed**

- A lamp behind a switch, like a KlikAanKlikUit switch, stayed "not arranged yet" in Rooms and layout when you gave it a room

## 0.172.1

*11 november 2026 · 0.163.0 – 0.172.1*

**Nieuw**

- Een laadpaal uit losse sensoren, zoals via Modbus: bij Apparaat toevoegen › Losse sensoren zoek je zijn sensoren en vink je ze aan; daarna staat hij bij Energie › Auto en laadpaal als elke andere laadpaal
- Een kachel of ventilator achter een schakelaar staat bij Apparaten › Klimaat, met de temperatuur van het apparaat zelf, zoals een IR-afstandsbediening met sensor
- Bij Apparaat toevoegen kies je welke slimme stekker erbij hoort: die meet wat de kachel gebruikt en staat dan bij de kachel, niet meer los bij Stekkers
- Het kinderslot van een thermostaat of droger zet je in zijn blad: onderaan staat "Op de thermostaat" of "Op de droger", met een schakelaar die meteen gaat
- Bij Apparaten opent een tik bij elk apparaat zijn blad: een lamp (aan, uit en helderheid), de boiler, de jacuzzi, de thuisaccu en een schakelaar, zoals al bij een airco, stekker en witgoed
- Bij een schakelaar zonder meter vul je het vermogen in; staat hij aan, dan telt hij mee bij Opbrengst › Nu
- Schakelaars: een Shelly, klik-aan-klik-uit of de knoppen van een IR-afstandsbediening vindt SunArc nu, en je stelt ze in bij Apparaat toevoegen: wat hij aanzet, de naam, waar, en of je hem met de hand mag schakelen
- Een lamp achter een schakelaar staat bij het licht van zijn kamer, op Thuis en bij Apparaten › Licht, met waarlangs
- Een schakelaar met iets anders, zoals een pomp of kachel, staat bij Apparaten › Schakelaars, met een schakelaar per knop
- Apparaat toevoegen is een eigen scherm bij Apparaten: links wat SunArc nieuw vond en nog niet is ingedeeld, rechts zelf kiezen per soort
- Apparaten staat nu in soorten: Klimaat, Licht, Warm water en bad, Witgoed, Auto en laden, Thuisaccu en Stekkers, met bovenaan een rij om naar een soort te springen
- Alle lampen staan bij Apparaten › Licht, per kamer, met een schakelaar om ze snel aan of uit te zetten
- Helpen bij de cv, een eigen deel bij Regeling: per airco aan of uit, wat warmte van de airco kost tegen de ketel, en wat hij vandaag hielp
- Elke airco kijkt naar zijn eigen kamer, dus ook de zolder-airco helpt nu als de ketel het niet bijhoudt

**Beter**

- Bij Apparaten toont een tik op een soort alleen die soort, in plaats van naar zijn plek in een lange lijst te springen; Alles toont weer alles, en je keuze blijft staan
- Bij een slimme stekker zegt het blad duidelijker waar je hem met de hand schakelt: in de add-on, met Toestaan
- Op de knop Toevoegen staat hoeveel er nieuw gevonden is
- Hoeveel zon er over is en waar de stroom heen gaat, staat in één blok bovenaan, met een knop Toevoegen ernaast
- Een airco helpt alleen als hij goedkoper is dan de ketel, en stopt pas als zijn kamer op temperatuur is, ook als de ketel al stopte
- Eenmaal aan helpt een airco minstens een half uur, en daarna rust hij een kwartier: dat spaart de pomp
- Een radiatorknop of de thermostaat van een gasketel kun je niet meer op zon zetten: de warmte komt van gas
- Een slimme stekker heeft bij Regeling › Op zon nog één schakelaar: op zon betekent dat SunArc hem echt aan- en uitzet
- Met de hand schakelen sta je toe in het blad van de stekker zelf, met Toestaan, en daar kan het ook weer weg
- Op zon aan- of uitzetten gaat meteen in, zonder SunArc opnieuw te starten
- Kamers en indeling werkt weer zoals je gewend bent. Je huis, met het huisontwerp, de etages en de kamers als vakken, komt later terug

**Opgelost**

- Bij Apparaat toevoegen op de telefoon schoof een schakelaar instellen niet mee, en zat Toevoegen achter de balk onderaan
- Een lamp zonder kamer bij Apparaten › Licht schakelde niet
- Toevoegen noemde een droger uit de configuratie "nog niet op zon", terwijl hij bij Regeling al op zon stond
- Een stekker die je van zon haalde, zei nog "Wacht op zon" tot SunArc opnieuw startte
- Bij een stekker of boiler stond "0.8 kW" met een punt in plaats van een komma

*English*

**New**

- A charger from separate sensors, like via Modbus: in Add a device › Separate sensors you search for its sensors and tick them; then it is in Energy › Car and charger like any other charger
- A heater or fan behind a switch is in Devices › Climate, with the temperature of the device itself, like an IR remote with a sensor
- In Add a device you choose which smart plug belongs with it: it measures what the heater uses and is then shown with the heater, no longer on its own in Plugs
- You set the child lock of a thermostat or dryer in its sheet: at the bottom is "On the thermostat" or "On the dryer", with a switch that takes effect at once
- In Devices, tapping any device opens its sheet: a light (on, off and brightness), the boiler, the hot tub, the home battery and a switch, as already for an air conditioner, plug and appliance
- For a switch without a meter you enter its power; when it is on, it counts in Energy › Now
- Switches: SunArc now finds a Shelly, KlikAanKlikUit or the buttons of an IR remote, and you set them up in Add a device: what it switches, the name, where, and whether it may be switched by hand
- A light behind a switch is with the lights of its room, on Home and in Devices › Lights, with what it goes through
- A switch with something else, like a pump or heater, is in Devices › Switches, with a switch per button
- Add a device is a screen of its own in Devices: on the left what SunArc newly found and is not placed yet, on the right choose yourself by kind
- Devices is now grouped by kind: Climate, Lights, Hot water and bath, Appliances, Car and charging, Home battery and Plugs, with a row at the top to jump to a kind
- All lights are in Devices › Lights, per room, each with a switch to turn it on or off quickly
- Helping the boiler, a section of its own in Control: each air conditioner on or off, what its heat costs against the boiler, and how it helped today
- Each air conditioner looks at its own room, so the attic one now helps too when the boiler cannot keep up

**Improved**

- In Devices, tapping a kind now shows only that kind instead of jumping to it in one long list; All shows everything again, and your choice stays
- For a smart plug the sheet says more clearly where you switch it by hand: in the add-on, with Allow
- The Add button shows how many were newly found
- How much sun is to spare and where the electricity goes now is one block at the top, with an Add button next to it
- An air conditioner only helps when it is cheaper than the boiler, and stops only when its room is at temperature, even if the boiler already stopped
- Once on, an air conditioner helps for at least half an hour and then rests for a quarter: that spares the pump
- A radiator valve or the thermostat of a gas boiler can no longer be put on solar: the heat comes from gas
- A smart plug has one switch left in Control › On solar: on solar means SunArc really switches it on and off
- You allow switching by hand in the plug sheet itself, with Allow, and you can take it back there too
- Putting something on solar, or taking it off, works straight away, without restarting SunArc
- Rooms and layout works as you are used to again. Your home, with the house design, the floors and the rooms as boxes, will come back later

**Fixed**

- In Add a device on the phone, setting up a switch did not scroll, and Add was behind the bar at the bottom
- A light without a room in Devices › Lights did not switch
- Add called a dryer from the configuration "not on sun yet", while Control already had it on sun
- A plug you took off solar still said "Waiting for sun" until SunArc restarted
- A plug or boiler showed "0.8 kW" with a point instead of a comma in Dutch

## 0.157.1

*8 november 2026 · 0.156.2 – 0.157.1*

**Nieuw**

- De stand van het huis zegt wat er meespeelt: de airco springt bij, iets gaat met de hand, niemand is thuis, vakantie, of het is nog Dag omdat er licht brandt. Op de wand in de knop rechtsboven, op de telefoon naast de begroeting
- Het blad van de stand toont de dag als balk met de dagdelen en hun temperatuur, en alles wat er nu meespeelt

**Beter**

- Zet "Handmatig koelen" in Home Assistant het huis op Handmatig, dan zegt de stand dat, met sinds wanneer
- Bij vakantie zegt de stand sinds wanneer
- Een scène in een vaste taak zegt nu in welke kamer hij hoort, en bij Aanpassen welke lampen hij zet

**Opgelost**

- Kiest Home Assistant de stand Voorverwarmen, dan zegt Thuis dat nu ook, in plaats van Automatisch

*English*

**New**

- The mode of the house says what plays a part: the air conditioner helps out, something runs by hand, nobody is home, holiday, or it is still Day because a light is on. On the wall in the button at the top right, on the phone next to the greeting
- The mode sheet shows the day as a bar with the parts of the day and their temperature, and everything that plays a part now

**Improved**

- If "Handmatig koelen" (cooling by hand) in Home Assistant sets the house to Manual, the mode now says so, with since when
- On holiday the mode says since when
- A scene in a fixed task now says which room it belongs to, and under Edit which lights it sets

**Fixed**

- If Home Assistant picks the Preheat mode, Home now says so too, instead of Automatic

## 0.156.1

*8 november 2026 · 0.151.0 – 0.156.1*

**Nieuw**

- Bij Regeling › Klimaat kies je per kamer of de airco bijspringt als de verwarming het niet bijhoudt, en wanneer: na hoeveel minuten stoken en vanaf hoeveel graden te koud
- Voorverwarmen heeft een eigen temperatuur per kamer, bij Comfort › Dagdelen. Tot je er een kiest, wordt het net zo warm als overdag
- Laden met de hand kan ook met een zin tegen de assistent: "laad de auto met 10 ampère tot zes uur", "pauzeer het laden", "laad weer" of "laat de laadpaal zelf kiezen". Met evcc: "laad snel" of "laad op zon". Alleen als het bij Energie › Auto en laadpaal is toegelaten
- In het blad Laden zie je de komende 24 uur: de zon die naar verwachting over is, de prijs per uur met de goedkoopste uren, tot wanneer je met de hand laadt, en wanneer de auto op zijn laadgrens is. Tik op de balk om tot een andere tijd te kiezen
- Met evcc in huis zet je de stand van evcc met de hand: Uit, Zon, Min + zon of Snel, tot een tijd, een % of tot de kabel eruit gaat. Daarna staat evcc weer zoals daarvoor
- Bij Energie › Auto en laadpaal kies je per laadpunt van evcc of SunArc de stand mag zetten
- Een laadpaal van Easee bedien je nu ook met de hand: de laadstroom, of pauzeren, altijd met een eind. Valt SunArc stil, dan gaat de laadpaal op het eind vanzelf terug

**Beter**

- Tijdens voorverwarmen in de ochtend springt de airco niet meer bij, zodat zijn piepje niemand wakker maakt. Voorverwarmen doet dan alleen de ketel; overdag helpt de airco weer mee
- Zet je in Home Assistant bij je Easee de sensor voor de dynamische laadstroom aan (die staat standaard uit), dan zie je ook op welke stroom hij nu staat

**Opgelost**

- Bij Opbrengst staan de airco's en slimme stekkers met een eigen meter nu ook bij Dag, Week en Maand in het stroombeeld, niet alleen bij Jaar
- Bij Jaar staan de bedragen in hele euro's, zodat ze in hun vak passen

*English*

**New**

- In Control › Climate you choose per room whether the air conditioner helps out when the heating falls behind, and when: after how many minutes of heating and from how many degrees too cold
- Preheating has its own temperature per room, in Comfort › Times of day. Until you choose one, it gets as warm as during the day
- Charging by hand also works with a sentence to the assistant: "charge the car at 10 amps until six", "pause charging", "resume charging" or "let the charger decide". With evcc: "charge fast" or "charge on solar". Only when allowed in Energy › Car and charger
- The Charging sheet shows the next 24 hours: the sun expected to be spare, the price per hour with the cheapest hours, until when you charge by hand, and when the car reaches its charge limit. Tap the bar to choose another time
- With evcc in your home you set the evcc mode by hand: Off, Solar, Min + solar or Fast, until a time, a % or until the cable comes out. After that evcc is back as it was
- In Energy › Car and charger you choose per evcc charge point whether SunArc may set the mode
- You can now control an Easee charger by hand too: the charging current, or pause, always with an end. If SunArc stops, the charger goes back by itself at the end

**Improved**

- During preheating in the morning the air conditioner no longer helps out, so its beep wakes no one. The boiler preheats on its own; during the day the air conditioner helps again
- If you turn on the sensor for the dynamic charging current of your Easee in Home Assistant (it is off by default), you also see what current it is set to now

**Fixed**

- In Energy the air conditioners and smart plugs with their own meter now also show in the flow diagram for Day, Week and Month, not only for Year
- For Year the amounts are in whole euros, so they fit in their box

## 0.150.0

*7 november 2026 · 0.145.0 – 0.150.0*

**Nieuw**

- Meldingen over je thuisaccu: als hij een half uur niets meer zegt, als hij een fout meldt, en als hij vol is terwijl de zon naar het net gaat. Op je telefoon komen ze overdag, als je Onderhoud aan hebt bij Jij
- Meer dan één thuisaccu: ze staan samen op één kaart, met per accu een regel met hoe vol hij is en wat hij doet
- Bij Energie › Thuisaccu vul je de maat van je accu in. Dan zie je hoeveel kWh erin zit, hoe laat hij vol is als hij laadt, en hoe lang hij het huis nog voedt als hij levert
- Bij Wat je huis kan staat wat je accu deze maand aan het huis leverde, en wat dat vanaf 2027 ongeveer waard is
- Laadt je thuisaccu met zon, dan rekent SunArc ernaast uit wat hij zou doen als die zon over was, zoals een airco op zon of de droger. Bij Apparaten staat het bij je accu. Alleen ter vergelijking: er verandert niets aan wat SunArc doet
- Op Thuis loopt nu een lijn naar je thuisaccu als hij laadt, en eruit naar het huis als hij levert, met erbij hoeveel. Ook als de accu binnen in een kamer staat
- Bij Opbrengst › Nu staat je thuisaccu in Waar je stroom nu heen gaat: Naar de accu als hij laadt, Uit de accu als hij levert
- Opbrengst rekent je thuisaccu mee: onder je panelen staat wat hij laadde, waarvan uit de zon, en wat hij aan het huis leverde. In Waar je stroom heen ging staan Uit de accu en Naar de accu
- Bij Energie staat nu Thuisaccu. Je ziet welke accu SunArc vond, en je kiest er zelf een als hij er niet bij staat, ook als hij via Homey binnenkomt met losse sensoren
- Per accu kies je welke sensor zegt hoe vol hij is, wat hij nu laadt of levert, en hoeveel hij in totaal laadde en leverde. Je kiest ook of plus laden of leveren is, en ziet meteen wat de accu nu doet

**Beter**

- Een thuisaccu die even niets zegt, blijft in beeld in plaats van te verdwijnen

**Opgelost**

- Met een thuisaccu klopte het verbruik niet: wat de accu laadde telde als verbruik, en wat hij leverde telde nergens. Nu klopt het verbruik van nu, per uur en per apparaat

*English*

**New**

- Notifications about your home battery: when it has said nothing for half an hour, when it reports a fault, and when it is full while the sun goes to the grid. On your phone they arrive during the day, if you have Maintenance on in You
- More than one home battery: they share one card, with a line per battery for how full it is and what it does
- In Energy › Home battery you fill in the size of your battery. Then you see how many kWh are in it, when it is full while charging, and how long it can still power the home while delivering
- What your house can do shows what your battery delivered to the home this month, and roughly what that is worth from 2027
- When your home battery charges from the sun, SunArc works out alongside what it would do if that sun were spare, such as an air conditioner on sun or the dryer. Devices shows it with your battery. Only for comparison: nothing changes in what SunArc does
- On Home a line now runs to your home battery when it charges, and out to the home when it delivers, with how much. Also when the battery stands inside in a room
- In Yield › Now your home battery shows in Where your power is going now: To the battery when it charges, From the battery when it delivers
- Yield now counts your home battery: under your panels it shows what it charged, how much of that came from the sun, and what it delivered to the home. Where your power went shows From the battery and To the battery
- Energy now has Home battery. You see which battery SunArc found, and you choose one yourself if it is not listed, also when it comes in through Homey with separate sensors
- For each battery you choose which sensor says how full it is, what it is charging or delivering now, and how much it charged and delivered in total. You also choose whether plus is charging or delivering, and see right away what the battery is doing

**Improved**

- A home battery that goes quiet for a moment stays in view instead of disappearing

**Fixed**

- With a home battery the use was wrong: what the battery charged counted as use, and what it delivered counted nowhere. The use now adds up, right now, per hour and per device

## 0.144.2

*7 november 2026 · 0.142.1 – 0.144.2*

**Nieuw**

- Je thuisaccu staat nu in de tekening, op zijn plek: aan de gevel, in de garage of binnen in een kamer. Je kiest het bij Kamers en indeling › Buiten
- Staat de accu in de garage, dan zie je op Thuis in het blad van de garage hoe vol hij is en wat hij doet, met de auto als die in de garage staat
- Buiten heeft nu echte plekken voor apparaten, ook zonder gebied in Home Assistant: de voordeur altijd, en elk deel rond het huis dat aan staat, zoals de oprit, de garage en de tuin. Bij Kamers en indeling › Buiten zie je per plek hoeveel apparaten er hangen
- Bij een apparaat kies je een kamer binnen of een plek buiten, apart onder elkaar. Een plek die er nog niet was, komt erbij als je bewaart
- Op Thuis opent een tik op de voordeur zijn blad, met de lampen en de camera

**Beter**

- Wijkt de helling uit de meting af van de 3D-kaart, dan zegt het vlak dat de 3D-kaart voor de helling nauwkeuriger is
- Bij Te doen staat wat met de hand loopt nu in de kolom Vast en gepland, niet meer los erboven. Een stekker die met de hand aan staat, zegt daar Zet uit in plaats van Terug
- Elke taak bij Vast en gepland op Te doen heeft naast de schakelaar een × om hem weg te halen
- Zet uit bij een stekker zet hem meteen uit, zonder hoe lang of een eindtijd
- Bij Wat kan bij jouw huis zegt elke kaart Zoekt… zolang SunArc de omtrek en de 3D-kaart nog opvraagt
- Bij een prijs per uur tellen de uren waarin Home Assistant de kosten nog niet telde tegen je gemiddelde, met "deels geschat" bij Kosten. Over een heel jaar telt wat je boven je verbruik teruglevert tegen de vergoeding

**Opgelost**

- Nam je bij Daken en panelen de richting en helling over uit de 3D-kaart, dan stond er Zelf ingesteld. Nu staat er uit de 3D-kaart, zolang het vlak met de kaart klopt
- Op een Android-wand kon je de tijd van een stekker pas instellen na een tik op het toetsenbord. Tot hoe laat kies je nu uit een lijst per kwartier, net als Om bij Elke dag
- Bij Daken en panelen gingen lengte en breedte van een blok samen omhoog of omlaag zodra de breedte groter werd dan de lengte. Nu blijft elke maat van zichzelf, ook bij een huis van 6 bij 11 meter
- Een plat dak met panelen op rekken bleef op Thuis een puntdak als de kaart een puntdak gaf. Je panelen gaan nu voor
- Klaarzetten vroeg om je slimme meter of omvormer te koppelen, ook als je hem in de app al had gekozen. De melding zegt nu ook wat je moet doen
- Een weerdienst die alleen een verwachting per uur geeft, zoals OpenWeatherMap soms, gaf geen verwachting voor de komende dagen. SunArc maakt er nu zelf dagen van
- Laden met de hand houdt zich aan je hoofdzekering, ook zonder stroommeter per fase
- Liggen er panelen op het huis én op de garage, dan stroomt de zon op Thuis nu ook van de garage
- Koos je bij Inrichten een plat dak, dan bleef het huis soms een puntdak. Plat dak bij Inrichten gaat nu voor, ook voor de dakvorm uit de kaart
- Met een prijs per uur telde Opbrengst stroom en teruglevering soms niet mee, en gas tegen één vaste prijs. Nu telt het zoals Home Assistant, ook het gas. Ontbreekt er een prijs, dan staat bij Kosten wat er niet in zit

*English*

**New**

- Your home battery now shows in the drawing, in its place: on the outside wall, in the garage or inside in a room. You pick it in Rooms and layout › Outside
- If the battery is in the garage, the garage sheet on Home shows how full it is and what it does, with the car if it is in the garage
- Outside now has real places for devices, also without an area in Home Assistant: the front door always, and every part around the house that is on, such as the driveway, the garage and the garden. Rooms and layout › Outside shows how many devices each place has
- For a device you pick a room inside or a place outside, listed apart. A place that did not exist yet is added when you save
- On Home, tapping the front door opens its sheet, with the lights and the camera

**Improved**

- If the tilt from the measurement differs from the 3D map, the face says the 3D map is more accurate for the tilt
- In To do, what runs by hand now shows in the Fixed and planned column, no longer on its own above it. A plug switched on by hand says Switch off there instead of Back
- Every task in Fixed and planned on To do has an × next to the switch to remove it
- Switch off on a plug switches it off right away, without how long or an end time
- In What your house allows, each map says Searching… while SunArc still looks up the outline and the 3D map
- With an hourly price, hours in which Home Assistant did not count the costs yet count at your average, with "partly estimated" at Costs. Over a whole year, what you export above your use counts at the payment rate

**Fixed**

- If you took the direction and tilt from the 3D map in Roofs and panels, it said Set by you. It now says from the 3D map, as long as the face matches the map
- On an Android wall panel you could only set the time of a plug after tapping the keyboard. Until when is now picked from a list per quarter of an hour, as is At for Every day
- In Roofs and panels, the length and width of a block went up or down together once the width got larger than the length. Each size now stays its own, also for a house of 6 by 11 metres
- A flat roof with panels on racks stayed a pitched roof on Home when the map gave a pitched roof. Your panels now come first
- Getting ready asked you to connect your smart meter or inverter, even if you had already picked it in the app. The message now also says what to do
- A weather service that only gives an hourly forecast, like OpenWeatherMap at times, gave no forecast for the coming days. SunArc now makes days out of it
- Charging by hand keeps to your main fuse, also without a current meter per phase
- With panels on the house and on the garage, the sun on Home now also flows from the garage
- If you picked a flat roof in Set up, the house sometimes kept a pitched roof. A flat roof in Set up now comes first, also over the roof shape from the map
- With an hourly price, Energy sometimes left out electricity and export, and counted gas at one fixed price. It now counts as Home Assistant does, gas included. If a price is missing, Costs says what is not included

## 0.142.0

*7 november 2026 · 0.138.0 – 0.142.0*

**Nieuw**

- In het blad van een stekker kies je ook Wanneer: nu, of vast elke dag, op werkdagen of in het weekend om een tijd. Vast komt bij Vast en gepland, en staat ook in het blad
- Een slimme stekker op zon schakelt SunArc nu echt, als je hem toeliet: aan als er zon over is, uit als die wegvalt. Wat je zelf aan- of uitzet, laat SunArc met rust
- Een minimum per dag voor een stekker, bij Regeling › Op zon: bijvoorbeeld minstens 2 uur, uiterlijk 22:00. Haalt de zon het niet, dan gaat hij op het laatst aan van het net
- Een slimme stekker op vaste tijden: bij Nieuw in Vast en gepland kies je hem, wanneer (elke dag, werkdagen, een tijd of bij zonsondergang), aan of uit, en hoe lang
- Een slimme stekker met de hand: tik op de kaart bij Apparaten en zet hem aan of uit voor 30 minuten, een of twee uur, of tot een tijd. Daarna staat hij weer zoals hij was
- Per stekker kies je bij Regeling › Op zon of SunArc hem mag aan- en uitzetten; weg is nee
- Wat met de hand aan of uit staat, zie je ook bij Te doen, met Terug
- Slimme stekkers: SunArc vindt ze zelf en zegt het bij de bel. Zet er een op zon bij Regeling, dan zie je bij Apparaten wanneer hij aan kan op eigen zon
- Meet de stekker zijn eigen verbruik, dan vraagt de bel om de meter toe te voegen; daarna staat hij bij Opbrengst
- Meet hij zijn vermogen zelf, dan onthoudt SunArc wat hij trekt. Zonder meter vul je het in

**Beter**

- Het blad van een stekker zegt Zet aan of Zet uit, met de stand apart bovenaan; zonder add-on alleen de stand
- Bij Nieuwe taak kies je een scène bij de lampen, onder Wat doen ze, in plaats van los tussen de apparaten
- Bij Energie › Meters staan meters per dag, gisteren of maand niet meer tussen die van een apparaat, en twee meters met dezelfde naam krijgen hun id erachter

**Opgelost**

- Na 22:00 lag "de eerstvolgende keer 22:00" twee dagen vooruit in plaats van één, bijvoorbeeld bij "tot een tijd" in het blad van een stekker

*English*

**New**

- In the sheet of a plug you also pick When: now, or fixed every day, on weekdays or at the weekend at a time. Fixed goes to Fixed and planned, and shows in the sheet too
- SunArc now really switches a smart plug on solar, if you allowed it: on when there is solar to spare, off when it goes. What you switch on or off yourself, SunArc leaves alone
- A daily minimum for a plug, in Control › On solar: for example at least 2 hours, by 22:00 at the latest. If the sun does not make it, it switches on from the grid at the last moment
- A smart plug on fixed times: in New in Fixed and planned you pick it, when (every day, weekdays, a time or at sunset), on or off, and for how long
- A smart plug by hand: tap its card in Devices and switch it on or off for 30 minutes, one or two hours, or until a time. Then it is back as it was
- For each plug you choose in Control › On solar whether SunArc may switch it on and off; the default is no
- What is on or off by hand also shows in To do, with Back
- Smart plugs: SunArc finds them itself and tells you at the bell. Put one on solar in Control, and Devices shows when it can be on with your own solar
- If the plug measures its own use, the bell asks you to add the meter; then it shows under Yield
- If it measures its power itself, SunArc remembers what it draws. Without a meter you fill it in

**Improved**

- The sheet of a plug says Switch on or Switch off, with the state on its own at the top; without the add-on only the state
- In New task you pick a scene with the lights, under What do they do, instead of loose between the devices
- In Energy › Meters, meters per day, yesterday or month no longer sit among those of a device, and two meters with the same name get their id added

**Fixed**

- After 22:00, "the next time it is 22:00" was two days ahead instead of one, for example with "until a time" in the sheet of a plug

## 0.137.0

*7 november 2026 · 0.135.0 – 0.137.0*

**Nieuw**

- Meldingen van de auto: vol, laden gestopt met een fout van de laadpaal, en laden met de hand dat klaar is
- Kabel vergeten: staat de auto 's avonds thuis zonder kabel en te leeg, dan krijg je een melding. De tijd en het % kies je bij Energie › Auto en laadpaal
- Op de telefoon een eigen keuze De auto, standaard aan, niet in je nachtrust
- Laden met de hand op de pagina Auto: de hoogste stroom per fase of pauzeren, voor een uur, tot een tijd, tot een % of tot de kabel eruit gaat. Daarna kiest de laadpaal weer zelf
- Laad met 8 A met één tik op de advieskaart, als er meer zon over is
- Bij Energie › Auto en laadpaal zet je aan of SunArc de laadpaal mag bedienen; nooit boven de laadpaal of je zekering
- Advies bij de auto: is er meer zon over dan de auto neemt, dan zie je met hoeveel ampère hij nog op eigen zon laadt, binnen je laadpaal en je zekering
- Met een prijs per uur: de goedkoopste uren om te laden, hoe ver de auto dan komt en wat het ongeveer kost
- Het advies staat onder de auto en als eigen kaart op Thuis, boven de kaart van de auto, en alleen als er iets te winnen is

**Beter**

- Bij Zelf tekenen opent Teken je huis meteen je huis om te schuiven, te draaien en op maat te zetten, en de tekening zegt dat je op de naam van een gebouw tikt

*English*

**New**

- Notifications for the car: full, charging stopped by a charger error, and charging by hand that is done
- Cable forgotten: if the car is home in the evening without the cable and too low, you get a notification. Choose the time and the % in Energy › Car and charger
- On the phone its own choice The car, on by default, not during your night rest
- Charging by hand on the Car page: the highest current per phase or pausing, for an hour, until a time, until a % or until the cable comes out. After that the charger decides again
- Charge at 8 A with one tap on the advice card, when there is more solar to spare
- In Energy › Car and charger you allow SunArc to control the charger; never above the charger or your main fuse
- Advice for the car: when there is more solar to spare than the car takes, you see how many amps it can charge with on your own solar, within your charger and your main fuse
- With an hourly price: the cheapest hours to charge, how far the car gets and roughly what it costs
- The advice shows under the car and as its own card on Home, above the car card, and only when there is something to gain

**Improved**

- Under Draw it yourself, Draw your house opens your house right away to move, turn and resize it, and the drawing says to tap a building's name

## 0.134.0

*6 november 2026 · 0.132.0 – 0.134.0*

**Nieuw**

- Bij Daken en panelen zie je wat kan bij jouw huis: zelf tekenen, je plek uit Home Assistant, de plattegrond en de 3D-kaart van Nederland, elk met wat ze vonden. Jij kiest waar je huis uit getekend wordt
- Zelf tekenen: tik een gebouw aan en sleep het op zijn plek, draai het met het rondje, en zet de lengte en breedte. Een gebouw zonder panelen zet je erbij via Dak of vlak erbij
- Komt je huis uit de 3D-kaart van Nederland, dan staat bij elk schuin vlak op het huis wat de laser mat, naast de meting, met Neem over
- De laadbeurten van de laatste week op de pagina Auto: per beurt hoeveel er geladen is, wat het kostte en welk deel eigen zon was, en alles samen
- Tijdens het laden staat onder de auto wat deze laadbeurt tot nu toe nam en kostte
- Een eigen pagina Auto: hoe vol de auto is, of hij laadt en met hoeveel, de stroom per fase, de laadgrens, hoe laat hij vol is, de kabel en of hij onderweg is. De auto zelf is de meter
- De kaart van de auto op Thuis toont de auto als meter en opent de pagina Auto, net als de auto bij Apparaten

**Beter**

- Kijk wat kan neemt niets over: eerst zie je of je huis, alleen je wijk of niets in de kaart staat. Staat je plek uit, dan brengt Stel in je naar die instelling in Home Assistant
- De stap Hoe ze liggen in Inrichten zegt wat kan bij jouw huis, met een link naar Daken en panelen
- SunArc leest bij meer auto’s hoe lang het laden nog duurt, zoals bij NissanConnect

**Opgelost**

- Een plat dak blijft plat op Thuis, ook nadat je de panelen aanpast. Ook Plat dak bij Inrichten telt mee
- Bij Daken en panelen heet Naar één kant nu Op rekken: daar stel je de helling in van panelen die schuin op een plat dak staan

*English*

**New**

- Roofs and panels shows what your house allows: drawing it yourself, your location from Home Assistant, the street map and the 3D map of the Netherlands, each with what they found. You choose what your house is drawn from
- Draw it yourself: tap a building and drag it into place, rotate it with the circle, and set its length and width. Add a building without panels under Add a roof or plane
- If your house comes from the 3D map of the Netherlands, each sloped plane on the house shows what the laser measured, next to the measurement, with Use this
- The charging sessions of the last week on the Car page: per session how much was charged, what it cost and how much was own solar, and the total
- While charging, the car shows what this session has taken and cost so far
- A Car page of its own: how full the car is, whether it charges and how fast, the current per phase, the charge limit, when it is full, the cable and whether it is away. The car itself is the meter
- The car card on Home shows the car as a meter and opens the Car page, as does the car under Devices

**Improved**

- See what works takes nothing over: first you see whether your house, only your area or nothing is on the map. If your location is not set, Set it takes you to that setting in Home Assistant
- The step How they lie in Set up says what your house allows, with a link to Roofs and panels
- SunArc reads how long charging still takes for more cars, such as with NissanConnect

**Fixed**

- A flat roof stays flat on Home, also after you change the panels. Flat roof in Set up counts too
- In Roofs and panels, One direction is now called On racks: that is where you set the tilt of panels tilted on a flat roof

## 0.131.2

*6 november 2026 · 0.131.0 – 0.131.2*

**Nieuw**

- Bij Energie staat Auto en laadpaal: wat SunArc vond, elk met een schakelaar, en zelf een ander apparaat kiezen. Meerdere auto’s en laadpalen kan ook
- Per auto vul je de accu in, aan welke laadpaal hij laadt en waar hij in de tekening staat: op de oprit, onder de carport of in de garage

**Beter**

- Bij Daken en panelen staat een rood pijltje bij de N van het kompas

**Opgelost**

- Aan de thermostaat van de cv-ketel kies je nu wat eraan hangt, zoals vloerverwarming. Het huis tekent dan geen radiator meer
- Het seizoen is overal hetzelfde: bij de etages, de kamers en Inrichten staat nu ook de herfst van Thuis
- Bij Auto en laadpaal staan geen iBeacons, Proximity of andere apparaten die alleen een afstand meten meer als auto
- De klimaatregeling van een auto telt niet meer als klimaat in huis

*English*

**New**

- Energy has Car and charger: what SunArc found, each with a switch, and choose another device yourself. Several cars and chargers work too
- For each car you fill in the battery, which charger it uses and where it stands in the drawing: on the driveway, under the carport or in the garage

**Improved**

- Roofs and panels has a small red arrow at the N of the compass

**Fixed**

- For the boiler thermostat you now choose what is connected to it, such as underfloor heating. The house no longer draws a radiator then
- The season is the same everywhere: the floors, the rooms and setup now show the same autumn as Home
- Car and charger no longer lists iBeacons, Proximity or other devices that only measure a distance as a car
- A car’s climate control no longer counts as climate in the home

## 0.130.0

*6 november 2026 · 0.129.4 – 0.130.0*

**Nieuw**

- Inrichten heeft een stap Je dag: schuif wanneer het huis voorverwarmt, overdag begint en 's nachts, en de lucht boven het huis schuift mee
- Bij Hoe warm wil je het zet je per kamer overdag en 's nachts, verwarmen en koelen; een kamer volgt het hele huis tot je hem een eigen getal geeft
- Buiten bij Inrichten kent de border, en in de tuin kan een tuinhuis, een schuurtje of allebei

**Opgelost**

- Zet je bij Buiten het terras of de border uit, dan staan ze ook niet meer in de tekening
- Bij de panelen kies je hoeveel kanten van het dak er panelen hebben, zonder Weet ik niet
- Wat je huis kan en Hoe ver je huis is staan meteen op het scherm, ook als een onderdeel nog laadt
- Hoe je huis warmte vasthoudt wordt elke nacht uitgerekend, met veel minder geheugen, en loopt niet meer vast

*English*

**New**

- Set up has a Your day step: drag when the house preheats, when day starts and when night starts, and the sky above the house moves along
- Under How warm do you want it you set each room by day and at night, heating and cooling; a room follows the whole house until you give it its own number
- Outside in Set up knows the flower border, and the garden can have a summer house, a shed or both

**Fixed**

- Turn off the terrace or the border under Outside, and they no longer show in the drawing
- For the panels you pick how many sides of the roof have panels, without Not sure
- What your house can do and How far your house is show up right away, even while one part is still loading
- How your home holds heat is worked out every night, with far less memory, and no longer gets stuck

## 0.129.3

*6 november 2026*

**Beter**

- Wat er nieuw is, staat in één overzicht sinds je vorige versie, ook als er versies tussen zaten: in de app, bij Home Assistant en op GitHub
- Wie iets meldde via Meld een probleem, ziet na deze update wat ermee gebeurde: oost-west op een plat dak, het platte dak op Thuis, de richting van de panelen en Hoe voelt het huis

*English*

**Improved**

- What is new comes in one overview since your previous version, also when versions came in between: in the app, in Home Assistant and on GitHub
- If you reported something via Report a problem, this update tells you what happened to it: east-west on a flat roof, the flat roof on Home, the direction of the panels and How does the house feel

## 0.129.2

*5 november 2026 · 0.122.0 – 0.129.2*

**Nieuw**

- Opbrengst heeft Nu: live waar je stroom heen gaat, met de zon per dak, wat er aan staat en wat terug gaat naar het net
- Geef een dakvlak een eigen naam: tik op de naam bovenaan een open vlak
- In Nederland komt je huis uit 3D BAG: de omtrek en de vorm van het dak met de nok; OpenStreetMap vult aan wat er niet in staat, zoals een tuinhuis
- Voor je de kaart gebruikt, zegt SunArc dat het experimenteel is, wat het doet en hoe je privacy geregeld is
- Zonder kaart zet je huis altijd terug naar een rechthoek; je dakvlakken blijven staan
- Inrichten vraagt kort waar je panelen liggen: tik de plekken aan met hoeveel, bij het hoofddak per kant; elke plek wordt een dakvlak dat SunArc daarna zelf goed zet
- De eerste keer Daken en panelen krijg je een korte rondleiding
- Opbrengst in drie gelijke kolommen, met een nieuw stroombeeld: de zon per dakvlak, het net met wat het kostte, terug met wat het opbracht, Altijd aan (je sluipverbruik) apart, en kleine stromen samen
- Gas staat apart onder het stroombeeld, met m³ en euro’s
- Thuis: met meer dakvlakken een tik op de panelen voor De zon op je daken, met per vlak wat het nu levert en wat het bij heldere lucht zou leveren
- Opbrengst: bij Je panelen een wissel Samen of Per dak, met per vlak de kWh en wat een paneel daar opleverde
- Blijft een dakvlak achter, dan zegt SunArc het: bovenaan Daken en panelen met de lijn van de zonnige dagen, bij Opbrengst en, na drie zonnige dagen, in de bel. Met één omvormer zegt hij wanneer het dak minder geeft en welk vlak dan waarschijnlijk de zon heeft
- De meting per dakvlak: SunArc begint bij wat je invulde en zoekt per vlak de richting en de helling die bij de zonnige dagen passen. Gemeten vlakken volgen de meting vanzelf; bij een vlak dat je zelf instelde staat het voorstel, met Neem over
- Elke omvormer zijn eigen grens: uit het typenummer, of zelf in te vullen bij Omvormers en meters. Een garage met een eigen omvormer kapt niet meer af op die van het huis
- Meet één omvormer meer vlakken, dan zie je bij Omvormers en meters de dag van gisteren, verdeeld per vlak
- Daken en panelen: het huis van boven, met elk dakvlak om aan te tikken. Een leeg dakvlak aantikken legt er panelen op; met een vlak open verplaats je het naar een ander dakvlak
- Per gebouw een dakvorm (zadeldak, schilddak, lessenaar of plat), met een voorstel uit de vlakken die er al zijn
- De omtrek uit de kaart: OpenStreetMap krijgt alleen de wijk te zien, en SunArc kiest zelf je huis. Gebouwen ernaast staan grijs; tik er een aan als hij bij je huis hoort
- Een wissel tussen Van boven en Het huis
- Energie › Daken en panelen: elk dakvlak apart, met een letter. Een uitbouw met panelen oost-west, een garage, panelen op de grond of aan de gevel: elk vlak met zijn eigen richting, helling, aantal en omvormer
- Panelen op de garage, de carport en het tuinhuis tellen nu mee in de verwachting van de zon

**Beter**

- Daken en panelen op de telefoon: de kaart en de uitleg staan onder de tekening, en het vraagteken staat klein rechts naast de titel
- Liggen er meer vlakken op dezelfde plek, dan staat de richting erbij, zoals Hoofddak oost en Hoofddak west, ook bij Opbrengst
- Daken en panelen heeft bovenin een vraagteken om de rondleiding opnieuw te zien, en de rondleiding laat ook je huis met de panelen zien
- Wat je huis kan en de zonnewaaier zeggen dat het huis nog leert zolang alle dakvlakken geschat zijn, en noemen hoeveel vlakken je hebt
- Met bewaarde daken vraagt de bel niet meer om de gemeten panelen te bevestigen
- Van boven tekent SunArc zoveel panelen als je invulde, in rijen vanaf de nok, in plaats van het hele dakvlak vol
- Heeft de kaart je huis en garage als één gebouw, dan wordt het grootste blok het huis met de dakvorm; de rest staat grijs ernaast, om aan te tikken als garage of uitbouw
- Van de gebouwen ernaast alleen wat binnen 12 meter staat, hooguit acht
- Daken en panelen: onder Omvormers en meters heet de knop nu Dakvlakken instellen, met een zin wat je daar doet
- Daken en panelen: bij Gemeten door staan alleen de omvormers die je bij Omvormers en meters koos, in plaats van elke sensor met een vermogen
- Liggen meer vlakken aan één omvormer, dan kies je hem bij elk vlak; met één omvormer staat hij er vanzelf, en Hoort bij zet hem bij alle vlakken zonder meter

**Opgelost**

- Hoe voelt het huis gaf "Niet gelukt" voor een kamer die er via Inrichten bij kwam; nu telt hij meteen mee
- Meten met: een meter uitzetten blijft uit, ook de meter die de app zelf koos; de app neemt geen watertemperatuur van een boiler of warmtepomp als kamertemperatuur
- Een huis met een plat dak krijgt op Thuis een plat dak, met de panelen erop in rijen
- Opbrengst telde de zon alleen uit de omvormer, ook van vóór hij gekoppeld was: dan gaf het stroombeeld 0% zon en Per dak veel te weinig. Waar de omvormer nog niets meet, telt nu de zonnemeter
- Alle dakvlakken weghalen betekent nu echt geen panelen, ook als het instellingenbestand nog een dak had
- Thuis: een tik op de panelen opent De zon op je daken, niet meer de zolder
- Een breed label op het huis valt niet meer buiten beeld, zoals bij de panelen op de telefoon
- Opgewekt komt uit je omvormer als die er is: een zonnemeter die achterliep, gaf te weinig, en dan klopten zelf gebruikt en terug niet
- Op de kaart (de voorkant opmeten) zocht bij de afgeronde plek van het huis, en vond zo niet je eigen huis
- Na het verdraaien van een dakvlak zocht de meting nog maar één kant van het dak; nu zoekt hij weer vrij, en zegt een vlak wat de meting wel ziet
- Daken en panelen opent weer bij de dakvlakken, ook als je eerder bij Omvormers en meters was

*English*

**New**

- Yield has Now: live where your power goes, with the sun per roof, what is on and what goes back to the grid
- Give a roof plane its own name: tap the name at the top of an open plane
- In the Netherlands your house comes from 3D BAG: the outline and the roof shape with its ridge; OpenStreetMap adds what is missing, like a garden shed
- Before you use the map, SunArc says it is experimental, what it does and how your privacy is handled
- Without map always puts your house back to a rectangle; your roof planes stay
- Setup asks briefly where your panels are: tap the places with how many, per side for the main roof; each place becomes a roof plane that SunArc then sets right itself
- The first time you open Roofs and panels you get a short tour
- Yield in three equal columns, with a new flow picture: the sun per roof plane, the grid with what it cost, export with what it earned, Always on (your standby use) apart, and small flows together
- Gas sits apart under the flow picture, with m³ and euros
- Home: with several roof planes, tap the panels for The sun on your roofs, with per plane what it delivers now and what it would with a clear sky
- Yield: a Together or Per roof switch at Your panels, with per plane the kWh and what one panel delivered there
- When a roof plane falls behind, SunArc says so: at the top of Roofs and panels with the line of the sunny days, in Yield and, after three sunny days, in the bell. With one inverter it says when the roof gives less and which plane probably has the sun then
- Measuring per roof plane: SunArc starts from what you entered and looks per plane for the direction and tilt that fit the sunny days. Measured planes follow the measurement by themselves; a plane you set yourself shows the suggestion, with Use it
- Every inverter has its own limit: from the model number, or set yourself under Inverters and meters. A garage with its own inverter no longer clips at the limit of the house
- When one inverter measures several planes, Inverters and meters shows yesterday, split per plane
- Roofs and panels: the house from above, with every roof plane to tap. Tapping an empty roof plane puts panels on it; with a plane open, you move it to another roof plane
- A roof shape per building (gable, hip, lean-to or flat), suggested from the planes that are already there
- The outline from the map: OpenStreetMap only gets to see the neighbourhood, and SunArc picks your house itself. Buildings next door are grey; tap one if it is part of your house
- A switch between From above and The house
- Energy › Roofs and panels: every roof plane on its own, with a letter. An extension with east-west panels, a garage, panels on the ground or on a wall: each plane with its own direction, tilt, number and inverter
- Panels on the garage, carport and shed now count in the solar forecast

**Improved**

- Roofs and panels on the phone: the map and the explanation are below the drawing, and the question mark sits small to the right of the title
- If several planes are in the same place, the direction is added, like Main roof east and Main roof west, also in Yield
- Roofs and panels has a question mark at the top to see the tour again, and the tour also shows your house with the panels
- What your house can do and the sun fan say the house is still learning while all roof planes are estimated, and name how many planes you have
- With saved roofs the bell no longer asks to confirm the measured panels
- From above, SunArc draws as many panels as you entered, in rows from the ridge, instead of filling the whole roof plane
- If the map has your house and garage as one building, the largest block becomes the house with the roof shape; the rest is grey beside it, to tap as garage or extension
- Of the buildings around, only those within 12 metres, eight at most
- Roofs and panels: under Inverters and meters the button is now called Set up roof planes, with a line on what you do there
- Roofs and panels: Measured by only shows the inverters you chose under Inverters and meters, instead of every sensor with a power reading
- When several planes share one inverter, you choose it at each plane; with one inverter it is filled in already, and Belongs to sets it for all planes without a meter

**Fixed**

- How does the house feel said "Did not work" for a room added in Setup; it now counts straight away
- Measure with: switching a meter off stays off, also the meter the app picked itself; the app no longer takes a water temperature of a boiler or heat pump as the room temperature
- A house with a flat roof gets a flat roof on Home, with the panels on it in rows
- Yield counted the sun only from the inverter, also from before it was connected: the flow picture then showed 0% sun and Per roof far too little. Where the inverter does not measure yet, the solar meter counts now
- Removing all roof planes now really means no panels, even if the settings file still had a roof
- Home: tapping the panels opens The sun on your roofs, no longer the attic
- A wide label on the house no longer falls off the screen, like the one at the panels on the phone
- Generated now comes from your inverter when there is one: a solar meter that lagged gave too little, and then self-use and export did not add up
- On the map (measuring the front) searched around the rounded location of the house, and so did not find your own house
- After turning a roof plane the measurement only searched one side of the roof; now it searches freely again, and a plane says what the measurement does see
- Roofs and panels opens on the roof planes again, even if you were at Inverters and meters before

## 0.121.2

*5 november 2026 · 0.121.1 – 0.121.2*

**Opgelost**

- Met een prijs per uur vraagt Contract en prijzen niet meer om een vaste stroomprijs of een dalprijs; Per uur werd bij Normaal en dal zelfs niet bewaard
- Teruglevering telt bij een prijs per uur ook per uur, zoals Home Assistant het bijhoudt; telt Home Assistant dat nog niet, dan staat er wat je daar zet
- De eerste start loopt niet meer vast op "zo niet bruikbaar": wat SunArc nog niet begrijpt, laat hij weg, en dat staat op het scherm en in het logboek
- Het grote welkom van Inrichten heeft weer een kruisje rechtsboven, naar Thuis

*English*

**Fixed**

- With an hourly price, Contract and prices no longer asks for a fixed electricity price or an off-peak price; with Peak and off-peak, Per hour was not even saved
- With an hourly price, export also counts per hour, as Home Assistant tracks it; if Home Assistant does not count it yet, it says what to set there
- The first start no longer gets stuck on "cannot be used like this": SunArc leaves out what it does not understand yet, and says so on screen and in the log
- The big welcome of Setup has a close button at the top right again, back to Home

## 0.121.0

*4 november 2026*

**Nieuw**

- Meld een probleem kan het logboek meesturen: de laatste waarschuwingen en fouten, zonder adressen of sleutels; je ziet vooraf wat er meegaat
- Bij Versie kun je het logboek zelf lezen
- Gaat de eerste start mis, dan staat er een knop Meld dit, met de fout en het logboek al ingevuld

**Opgelost**

- Een app op je telefoon of tablet die de browser terugzet, laadt zichzelf opnieuw als hij een oude versie draait; eerst hielp alleen de cache wissen
- Op de telefoon begonnen Praten met je huis en Stem en luisteren met hetzelfde blok, alsof het één pagina was; de stappen voor "Hé huis" staan nu alleen bij Stem en luisteren
- Bij de eerste start staat onder "De configuratie is zo niet bruikbaar" nu wat er precies mis is, en het logboek van de add-on schrijft het ook op

*English*

**New**

- Report a problem can send the log: the latest warnings and errors, without addresses or keys; you see beforehand what is sent
- Under Version you can read the log yourself
- If the first start goes wrong, there is a Report this button, with the error and the log already filled in

**Fixed**

- An app on your phone or tablet that the browser restores reloads itself when it runs an old version; before, only clearing the cache helped
- On the phone, Talk to your house and Voice and listening started with the same block, as if they were one page; the steps for "Hey house" are now only under Voice and listening
- At the first start, "The configuration cannot be used like this" now shows what exactly is wrong, and the add-on log writes it down too

## 0.120.0

*4 november 2026*

**Nieuw**

- Na een opgeloste melding kun je zeggen of het werkt: Werkt nog niet opent je issue op GitHub om te reageren. Bij Versie staan je meldingen met hun stand

**Opgelost**

- Inrichten op de wand: past een stap niet op de kaart, dan schuift hij, en Volgende blijft in beeld; bij Meter van nu viel de knop eerst weg
- Energie › Prijzen: Per uur kiezen neemt de uurprijs van Home Assistant over; kent Home Assistant die nog niet, dan staat er wat er mist en welke sensor de prijs al geeft
- Een eigen kostensensor in Home Assistant, zoals die van Tibber, telt nu ook als prijs per uur
- Thuis en Inrichten tonen overdag dag, ook als de dienst de stand van de zon niet geeft of de panelen nog niet kent; eerst was het dan altijd nacht
- De browsers van Browser Mod staan niet meer als lamp tussen je apparaten, ook niet bij Inrichten

*English*

**New**

- After a fixed report you can say whether it works: Still not working opens your issue on GitHub to reply. Under Version your reports are listed with their status

**Fixed**

- Setup on the wall: when a step does not fit on the card it scrolls, and Next stays in view; at Live meter the button dropped out of sight before
- Energy › Prices: choosing Per hour takes over the hourly price from Home Assistant; if Home Assistant does not know it yet, it says what is missing and which sensor already gives the price
- An own cost sensor in Home Assistant, such as the one from Tibber, now also counts as an hourly price
- Home and Setup show day in daytime, even when the service gives no sun position or does not know the panels yet; before, it was always night then
- Browsers from Browser Mod no longer show up as lights among your devices, also not in Setup

## 0.119.0

*4 november 2026*

**Nieuw**

- Energie › Prijzen toont de prijs van nu, met een knop om de uurprijs over te nemen

**Opgelost**

- Bij een prijs per uur (zoals Zonneplan of Tibber) rekent Opbrengst met de kosten zoals Home Assistant ze telt, met de prijs van elk uur; eerst bleef de prijs staan op het moment van overnemen

*English*

**New**

- Energy › Prices shows the price right now, with a button to take over the hourly price

**Fixed**

- With an hourly price (such as Zonneplan or Tibber) Energy counts the costs as Home Assistant does, at the price of each hour; before, the price stayed at the moment it was taken over

## 0.118.0

*4 november 2026*

**Nieuw**

- Meld een probleem: in het menu, bij Versie, Over deze app en bij elk apparaat. Na een update zegt de app wat er met je melding gebeurde
- Bij een apparaat dat niet klopt, gaan zijn gegevens mee in de melding, zonder namen of adressen

**Beter**

- Een warmtepomp met een stooklijn of watertemperatuur als doel (zoals Luxtronik of Midea) toont dat ook, en telt niet meer als kamertemperatuur

*English*

**New**

- Report a problem: in the menu, under Version, About this app and on every device. After an update the app tells you what happened with your report
- For a device that is not right, its data goes with the report, without names or addresses

**Improved**

- A heat pump with a heating curve or water temperature as its target (such as Luxtronik or Midea) shows that, and no longer counts as a room temperature

## 0.117.1

*4 november 2026*

**Beter**

- Bedragen staan in de valuta die in Home Assistant is ingesteld; de euro blijft de standaard

*English*

**Improved**

- Amounts are shown in the currency set in Home Assistant; the euro stays the default

## 0.117.0

*4 november 2026*

**Nieuw**

- SunArc zoekt elke drie uur zelf naar een nieuwe versie, en bij Versie staat een knop Zoek naar updates: niet meer zelf zoeken in Home Assistant
- Een knop Herstart SunArc bij Versie, en meteen waar een keuze pas na een nieuwe start ingaat; de app laadt vanzelf als SunArc terug is
- Bij Inrichten › Kamers kun je een etage toevoegen

**Beter**

- Elke etage uit Home Assistant wordt een eigen etage met zijn naam, ook een derde verdieping of een etage zonder niveau; eerst viel alles vanaf de tweede samen
- De koppeling voor Assist (2.0.1) haalt bij verwijderen alleen haar eigen zinnenbestand weg, en ruimt geen bestand met de oude naam meer op

*English*

**New**

- SunArc checks for a new version by itself every three hours, and Version has a Check for updates button: no more checking in Home Assistant yourself
- A Restart SunArc button under Version, and right where a choice only takes effect after a new start; the app reloads by itself once SunArc is back
- Under Set up › Rooms you can add a floor

**Improved**

- Every floor from Home Assistant becomes its own floor with its name, including a third floor or a floor without a level; before, everything from the second floor up merged
- The Assist integration (2.0.1) only removes its own sentences file when removed, and no longer cleans up a file with the old name

## 0.116.0

*4 november 2026*

**Nieuw**

- De netmeter kies je zelf bij Energie › Meters en in Inrichten: elke sensor in W of kW, met wat hij nu zegt; ook afname en teruglevering apart, zoals DSMR
- Meer omvormers kies je bij Energie › Panelen; SunArc telt ze op tot de opbrengst van nu

**Beter**

- Bij het begin vindt SunArc ook DSMR, HomeWizard, Homey en een sensor zonder soort, aan de eenheid W of kW

**Opgelost**

- Een meter of omvormer in kW telde als watt: 0,45 kW werd 0,45 W
- Inrichten, zekering "Weet ik niet": geen lijst meer met "kies eerst de fasen"

*English*

**New**

- Choose the grid meter yourself under Energy › Meters and in Set up: every sensor in W or kW, with what it reports now; also import and export as two sensors, like DSMR
- Choose more inverters under Energy › Solar panels; SunArc adds them up to the output right now

**Improved**

- At the start SunArc also finds DSMR, HomeWizard, Homey and a sensor without a class, by the unit W or kW

**Fixed**

- A meter or inverter in kW counted as watts: 0.45 kW became 0.45 W
- Set up, main fuse "Not sure": no longer a list saying "choose the phases first"

## 0.115.2

*4 november 2026*

**Beter**

- Bij Inrichten kun je de hoofdzekering ook op 32 A zetten, of zelf een waarde invullen
- De Engelse teksten zijn natuurlijker: "on solar" en "manually" in plaats van letterlijk vertaald

**Opgelost**

- Wat je huis kan toonde "undefined × undefined A" bij de zekering als je "Weet ik niet" koos; Instellingen ook
- Een thuisbatterij die het huis al heeft, staat bij Wat je huis kan niet meer als "Batterij nodig"

*English*

**Improved**

- In Set up the main fuse can now be 32 A, or a value you enter yourself
- More natural English: "on solar", "surplus solar" and "manually" instead of "on sun", "spare sun" and "by hand"

**Fixed**

- What your house can do showed "undefined × undefined A" for the fuse after choosing "I don't know"; Settings too
- A home battery the house already has no longer shows as "Battery needed" under What your house can do

## 0.115.1

*2 november 2026*

**Opgelost**

- Bij Inrichten ontbraken iconen, zoals bij buiten en de apparaten; daar stond een huisje

*English*

**Fixed**

- Set up was missing icons, such as for outside and the devices; a little house showed instead

## 0.115.0

*2 november 2026*

**Nieuw**

- Nieuwe iconen overal: één set, met een fijne lijn en een zacht vlak in de kleur van het onderwerp; in het menu krijgt waar je bent zijn kleur

*English*

**New**

- New icons everywhere: one set, with a fine line and a soft fill in the colour of the subject; in the menu, where you are gets its colour

## 0.114.4

*2 november 2026*

**Beter**

- Een bewoner zonder account, zoals een kind, is bij Klaarzetten geen open stap meer

**Opgelost**

- Op de telefoon kon het tankje van de boiler op Thuis zijn kleur missen

*English*

**Improved**

- A resident without an account, such as a child, is no longer an open step in Getting ready

**Fixed**

- On the phone, the boiler tank on Home could lose its colour

## 0.114.3

*2 november 2026*

**Opgelost**

- Klaarzetten zei na een update dat de wand nog niet was ingesteld; nu noemt het bij de wand alleen wat de wand zelf zegt dat mist, en onthoudt het zijn melding

*English*

**Fixed**

- After an update, Getting ready said the wall screen was not set up; now it only lists what the wall screen itself reports as missing, and remembers its report

## 0.114.2

*2 november 2026*

**Beter**

- Klaarzetten ziet op welk model Whisper staat en of Tailscale draait: de add-on mag dat nu lezen bij de Supervisor, en verder niets

*English*

**Improved**

- Getting ready sees which model Whisper uses and whether Tailscale is running: the add-on may now read that from the Supervisor, and nothing more

## 0.114.1

*2 november 2026*

**Beter**

- Apparaten zonder ruimte in Home Assistant zijn geen open stap meer: hun kamer kies je in de app
- Terug uit Klaarzetten gaat naar Instellingen, of naar Inrichten als je daarvandaan kwam; Inrichten heeft op de wand ook een sluitknop

**Opgelost**

- Op de telefoon ontbrak de boog van je dag bij Vast en gepland op Te doen
- Met grote letters op de telefoon schoof het tandwiel op Thuis naar een tweede regel; nu blijft alles op één regel en wordt de klok kleiner

*English*

**Improved**

- Devices without an area in Home Assistant are no longer an open step: you choose their room in the app
- Back from Getting ready goes to Settings, or to Set up if you came from there; Set up also has a close button on the wall screen

**Fixed**

- On the phone, the arc of your day was missing under Regular and planned on To do
- With large text on the phone, the gear on Home moved to a second line; now everything stays on one line and the clock gets smaller

## 0.114.0

*2 november 2026*

**Nieuw**

- Klaarzetten per functie, als laatste deel van Inrichten: voor iedereen, gevorderd en expert, met stappen die zichzelf afvinken zodra SunArc ze ziet
- De wand meldt zelf of Fully Kiosk goed staat: de koppeling met de pagina, en of de camera meekijkt
- Bij Functies staan de open stappen voor "Hé huis" en voor het scherm, en de tegel Inrichten noemt wat er nog open is

*English*

**New**

- Getting ready per feature, as the last part of Set up: for everyone, advanced and expert, with steps that tick themselves off as soon as SunArc sees them
- The wall screen reports itself whether Fully Kiosk is set up well: the link with the page, and whether the camera watches
- Features shows the open steps for "Hey house" and for the screen, and the Set up tile says what is still open

## 0.113.0

*2 november 2026*

**Beter**

- Te doen is rustiger: drie kolommen, boodschappen en to-do als tabbladen onder de herinneringen, en je agenda’s ingeklapt tot één regel
- De droger, de wasmachine en de vaatwasser zijn altijd aan te tikken; staat hij nog niet klaar, dan zie je hoe je hem klaarzet
- Over deze app staat ook bij Bewoners en toegang

**Opgelost**

- Op een brede telefoon liet het blad van een apparaat rechts een strook open

*English*

**Improved**

- To do is calmer: three columns, shopping and to-do as tabs under the reminders, and your calendars folded into one line
- The dryer, washing machine and dishwasher can always be tapped; if it is not ready yet, you see how to get it ready
- About this app is also under Residents and access

**Fixed**

- On a wide phone, the sheet of a device left a strip open on the right

## 0.112.0

*2 november 2026*

**Nieuw**

- Een taak als één zin: kies meerdere apparaten per kamer, en lees meteen wat het huis gaat doen. "Elke werkdag om 07:00 gaan de keukenlamp en de hal aan."
- Op Te doen één knop + Nieuw voor een herinnering of een taak, en Vast en gepland als eigen kolom

**Beter**

- Wordt de zolder gebruikt, dan staat het dak in de tekening op een muurtje, zodat de zolder hoger is

*English*

**New**

- A task as one sentence: choose several devices per room, and read right away what the house will do. "Every weekday at 07:00 the kitchen light and the hall turn on."
- On To do one + New button for a reminder or a task, and Regular and planned as its own column

**Improved**

- When the attic is in use, the roof in the drawing stands on a low wall, so the attic is taller

## 0.111.0

*2 november 2026*

**Nieuw**

- Weer in het voorbeeldhuis: een bui op een zomermiddag, sneeuw op een winterochtend, of kies zelf. De panelen, de screens en de regeling doen mee

**Beter**

- In het voorbeeldhuis begint Vandaag om middernacht, ook als je het later op de dag opent
- De add-on is beter afgeschermd: hij kan alleen nog in zijn eigen mappen schrijven
- Begint het te regenen, dan zie je dat meteen, niet pas na tien minuten

**Opgelost**

- Bij Hoe ver je huis is viel in het vak Samen een getal van twee cijfers weg

*English*

**New**

- Weather in the example home: a shower on a summer afternoon, snow on a winter morning, or pick it yourself. The panels, the screens and the control follow along

**Improved**

- In the example home, Today starts at midnight, even when you open it later in the day
- The add-on is better shielded: it can only write in its own folders
- When it starts to rain, you see it right away, not ten minutes later

**Fixed**

- On How far your home is, a two-digit number dropped out of the Together box

## 0.110.1

*2 november 2026*

**Beter**

- Het adres en de sleutel voor Assist staan ingeklapt: met de add-on heb je ze niet nodig

**Opgelost**

- Na verwijderen in HACS bleef de oude map van de koppeling met Assist staan, en verscheen de knop niet. De knop ruimt die map nu op en zet SunArc neer

*English*

**Improved**

- The address and key for Assist are folded away: with the add-on you do not need them

**Fixed**

- After removing it in HACS, the old folder of the Assist link stayed behind and the button did not appear. The button now clears that folder and puts SunArc in

## 0.110.0

*1 november 2026*

**Beter**

- De koppeling met Assist heet nu sunarc: de add-on zet hem over, met één tik bij Bewoners en toegang

*English*

**Improved**

- The Assist link is now called sunarc: the add-on moves it over, with one tap under Residents and access

## 0.109.0

*1 november 2026*

**Nieuw**

- Nieuw bij Vast en gepland: zeg het, of kies het zelf in vier stappen
- De zin en de boog groeien mee terwijl je kiest, en Klaar laat je komende dagen zien
- Klimaat met de hand en witgoed kun je nu ook op een tijd zetten

*English*

**New**

- New under Fixed and planned: say it, or choose it yourself in four steps
- The sentence and the arc grow while you choose, and Done shows your coming days
- Climate by hand and appliances can now be set for a time too

## 0.108.0

*1 november 2026*

**Nieuw**

- Het voorbeeldhuis heeft prijzen, panelen en een aansluiting, en de lijn van nu loopt mee als je de dag afspeelt
- De uitleg in Home Assistant is opnieuw geschreven voor wie begint

**Beter**

- Verwarmt of koelt een apparaat echt, dan staat dat er, ook als SunArc het anders zou doen
- Een kamer op of boven het doel heet niet meer fris
- Vandaag zegt alleen "ging verwarmen" als het apparaat het echt deed, en "met de zon mee" alleen als de zon de reden was
- Overal gewone woorden voor verwarmen

**Opgelost**

- Het comfort wisselde twee keer als twee bewoners vlak na elkaar thuiskwamen
- Het voorbeeldhuis viel weg bij het afspelen van de dag
- De assistent verstaat "zet melk op de boodschappenlijst"
- Op de telefoon viel het blad achter de balk van het voorbeeld
- Vandaag zei na een herstart dat de droger klaar was na 0 minuten

*English*

**New**

- The example home has prices, panels and a connection, and the now line follows when you play the day
- The guide in Home Assistant is rewritten for new users

**Improved**

- When a device really heats or cools, the app says so, even if SunArc would do otherwise
- A room at or above its target is no longer called chilly
- Today only says "started heating" when the device really did, and "along with the sun" only when the sun was the reason
- Plain words for heating everywhere

**Fixed**

- Comfort switched twice when two residents came home shortly after each other
- The example home dropped out while playing the day
- The assistant understands "put milk on the shopping list"
- On the phone the sheet fell behind the example bar
- After a restart, Today said the dryer was done after 0 minutes

## 0.107.0

*1 november 2026*

**Nieuw**

- Tik op een apparaat bij Apparaten: hetzelfde blad als in het huis, met hoe lang, en nieuw: tot het doel
- De droger aanklikbaar: kies hoe laat hij uiterlijk klaar moet zijn, of start hem nu
- SunArc start de droger zelf op zon, of op tijd voor je eindtijd
- Bij Te doen staat bovenaan wat nu met de hand of op zon loopt

**Opgelost**

- Klimaat met de hand: een opdracht kwam niet door bij de dienst

*English*

**New**

- Tap a device on Devices: the same sheet as in the house, with how long, and new: until the target
- The dryer can be tapped: choose when it must be done at the latest, or start it now
- SunArc starts the dryer itself on sun, or in time for your end time
- To do shows at the top what runs by hand or on sun right now

**Fixed**

- Climate by hand: a command did not get through to the service

## 0.106.1

*1 november 2026*

**Beter**

- Het logo op het always-on display van de wand staat klein rechtsboven; de klok staat weer alleen
- De links in de app wijzen naar de nieuwe naam van de repository: SunARC-HA-APP

*English*

**Improved**

- The logo on the always-on display of the wall sits small in the top right; the clock stands on its own again
- The links in the app point to the new name of the repository: SunARC-HA-APP

## 0.106.0

*1 november 2026*

**Nieuw**

- Een voorbeeldhuis om mee te spelen: vanaf het welkom en Inrichten een huis met alles erin, waar elke knop werkt
- Schuif door een zomer- of winterdag en zie wat het huis doet: koelen op zon, de droger, de batterij die 's avonds het huis voedt

**Beter**

- Het welkom toont het logo voluit

*English*

**New**

- An example home to play with: from the welcome and Setup, a home with everything in it, where every button works
- Slide through a summer or winter day and see what the home does: cooling on sun, the dryer, the battery powering the home in the evening

**Improved**

- The welcome shows the full logo

## 0.105.0

*1 november 2026*

**Beter**

- Een eigen beveiligingsprofiel: Home Assistant geeft SunArc nu het hoogste cijfer, 8
- De add-on wordt ondertekend gebouwd, op een vaste basis, en staat als experimenteel tot het echte regelen
- De uitleg van de add-on zegt welke rechten hij vraagt, en waarom

*English*

**Improved**

- Its own security profile: Home Assistant now gives SunArc the highest rating, 8
- The add-on is built signed, on a fixed base, and is marked experimental until real control
- The add-on documentation says which permissions it asks for, and why

## 0.104.0

*1 november 2026*

**Nieuw**

- Klimaat met de hand: op Apparaten zet je de Nest, de airco's, de badkamer, de radiatorknop in de keuken of een paneel op een stekker tot een tijd
- Verwarmen van de zolder gaat nu ook zonder zon: de app zet de airco zelf op verwarmen, en op tijd weer uit

*English*

**New**

- Climate by hand: on Devices you set the Nest, the air conditioners, the bathroom, the kitchen radiator valve or a panel on a plug until a time
- Heating the attic now works without sun too: the app turns the air conditioner to heat itself, and off again on time

## 0.103.0

*1 november 2026*

**Nieuw**

- Vast en gepland: zeg "elke werkdag een kwartier voor zonsondergang de screens dicht", en het huis doet het steeds
- Een eigen pagina met je dag als boog, een schakelaar om te pauzeren, en Aanpassen voor de tijd, de zon en hoe vaak

*English*

**New**

- Regular and planned: say "close the screens a quarter of an hour before sunset every weekday", and the house keeps doing it
- A page of its own with your day as an arc, a switch to pause, and Change for the time, the sun and how often

## 0.102.1

*1 november 2026*

**Beter**

- De assistent verstaat woorden van je huis beter: airco, screen, jacuzzi, plafonnière en welterusten

*English*

**Improved**

- The assistant understands words of your home better: air conditioning, screen, jacuzzi, ceiling light and good night

## 0.102.0

*1 november 2026*

**Nieuw**

- Over deze app: het logo groot en voluit, de versie, wat de naam betekent en waar de broncode staat

**Beter**

- Het logo staat naast de klok, op Thuis staand en op het scherm van de wand als niemand kijkt; een tik opent Over deze app

*English*

**New**

- About this app: the logo large and in full, the version, what the name means and where the source code is

**Improved**

- The logo sits next to the clock, on Home upright and on the wall screen when nobody is looking; a tap opens About this app

## 0.101.0

*1 november 2026*

**Nieuw**

- Onder Wat het huis eerst leert: hoe je huis warmte vasthoudt. Per kamer hoe snel hij afkoelt, wat de zon en elk apparaat doen, en hoe zeker dat al is

**Beter**

- Op tijd warm of koel zegt nu eerlijk dat het wacht tot het huis het stoken kent

*English*

**New**

- Under What the house learns first: how your home holds heat. Per room how fast it cools down, what the sun and each device do, and how sure that is

**Improved**

- Warm or cool on time now honestly says it waits until the house knows the heating

## 0.100.0

*31 oktober 2026*

**Nieuw**

- Bij een thuisbatterij staat welke maat bij je huis past, wat er dan nog van het net kwam, en per uur wanneer hij had bijgesprongen, uit je eigen jaar

**Beter**

- Wat je huis kan en Hoe ver je huis is blijven twee pagina's, rustiger: de tellers en de standen als tekst met een stipje

*English*

**New**

- A home battery shows which size fits your home, what would still have come from the grid, and per hour when it would have stepped in, from your own year

**Improved**

- What your house can do and How far your house is stay two pages, calmer: counts and states as text with a dot

## 0.99.0

*31 oktober 2026*

**Beter**

- Minder losse knoppen: een keuze uit een paar is één balk, en de kaarten van de wand zijn schakelaars
- Onderaan Thuis staan de voorbeeldvragen als tekst, en op Apparaten staan de etiketten in één regel

*English*

**Improved**

- Fewer loose buttons: a choice between a few is one bar, and the wall cards are switches
- At the bottom of Home the example questions are plain text, and Devices shows its tags on one line

## 0.98.0

*31 oktober 2026*

**Beter**

- Ga je vanuit Inrichten naar Home Assistant of een andere pagina, dan kom je op dezelfde stap terug
- Instellingen zonder "1 van 8" en Volgende, en alleen een pil bij wat mist
- Bewoners opent meteen, en de sleutel voor de assistent staat er alleen als hij nog nodig is

*English*

**Improved**

- Go from Set up to Home Assistant or another page, and you come back to the same step
- Settings without "1 of 8" and Next, and a pill only for what is missing
- Residents opens straight away, and the key for the assistant only shows when it is still needed

## 0.97.0

*31 oktober 2026*

**Beter**

- Een kaart die iets meldt, zoals de droger die draait of de GFT aan de straat, staat bovenaan
- Thuis is rustiger: geen sleutel en geen "Kijkt mee" meer, en wat het huis alleen zou doen gloeit niet oranje
- Apparaten zegt "SunArc zou" één keer in plaats van op elke kaart, en noemt ook je panelen bij de stroom
- Vandaag zegt het doel niet meer twee keer

*English*

**Improved**

- A card with news, such as the dryer running or the bins going out, is at the top
- Home is calmer: no spanner and no "Watching", and what the house only would do no longer glows orange
- Devices says "SunArc would" once instead of on every card, and shows your panels in the power bar
- Today no longer repeats the target

## 0.96.0

*31 oktober 2026*

**Beter**

- De kop op Thuis volgt het dagdeel en het weer, zoals "Frisse ochtend" of "Rustige avond", en wisselt een paar keer per dag
- Eronder één samenvatting in plaats van "zou verwarmen" per kamer
- De assistent begroet je met je naam en hoe het nu is, en wisselt zijn vraag en zijn afscheid af
- Chirp en de stem van je toestel zeggen "app" en "airco" weer gewoon

**Opgelost**

- Bij twee kamers stond er "de de zolder"

*English*

**Improved**

- The heading on Home follows the time of day and the weather, such as "A crisp morning" or "A quiet evening", and changes a few times a day
- Below it one summary instead of "would heat" per room
- The assistant greets you by name with how things are now, and varies its question and its goodbye
- Chirp and your device voice say "app" and "airco" normally again

**Fixed**

- With two rooms the text said "the the attic"

## 0.95.0

*31 oktober 2026*

**Nieuw**

- De assistent heeft de zon als stem: de stralen ademen, luisteren mee, draaien als hij nadenkt en springen als hij praat

**Beter**

- De assistent verstaat "dichtdoen", "opendraaien" en "neerlaten", ook als één woord
- Noem je niet welk screen, dan vraagt hij welke; ook als er in de kamer twee hangen
- Een opdracht met een tijd houdt altijd die tijd; begrijpt hij niet wat, dan zegt hij dat eerlijk

**Opgelost**

- "Om half acht" werd soms gelezen als een screen dat half dichtgaat

*English*

**New**

- The assistant has the sun as its voice: the rays breathe, listen along, turn while it thinks and jump when it speaks

**Improved**

- The assistant understands Dutch verbs such as "dichtdoen" and "opendraaien", also written as one word
- If you do not say which screen, it asks which one; also when a room has two
- A command with a time always keeps that time; if it does not understand what, it says so

**Fixed**

- "Om half acht" (half past seven) was sometimes read as a screen going half closed

## 0.94.1

*31 oktober 2026*

**Opgelost**

- De assistent in Home Assistant heeft het teken van SunArc, op licht en donker
- Het tabblad in de browser en de app op je startscherm halen het nieuwe icoon op
- Het logo van de add-on is ook op het donkere thema leesbaar
- In de zijbalk van Home Assistant staat de zon op de horizon
- Bij Inrichten › Een eigen account staat de regel van je tablet niet meer tegen het blok eronder, en de zin eronder is heel

*English*

**Fixed**

- The assistant in Home Assistant shows the SunArc mark, in light and dark
- The browser tab and the app on your home screen fetch the new icon
- The add-on logo is readable in the dark theme too
- The Home Assistant sidebar shows the sun on the horizon
- In Setup › An own account, the row for your tablet no longer touches the block below, and its sentence is no longer cut off

## 0.94.0

*31 oktober 2026*

**Nieuw**

- Smart Climate heet nu SunArc: Autonomous Residential Climate, met een eigen teken van de zon op de horizon
- Een nieuw icoon voor je startscherm, en de add-on heeft een eigen icoon en logo in Home Assistant

**Beter**

- Het teken staat bovenaan de zijbalk, bij Welkom, Inrichten en Inloggen, en aan het eind van de film
- Assist verstaat ook "SunArc"; "Smart Climate" blijft werken

**Opgelost**

- Je spraakassistent "Smart Climate" en de update van de add-on worden met de nieuwe naam nog herkend; er komt geen tweede bij

*English*

**New**

- Smart Climate is now called SunArc: Autonomous Residential Climate, with its own mark of the sun on the horizon
- A new icon for your home screen, and the add-on has its own icon and logo in Home Assistant

**Improved**

- The mark sits at the top of the sidebar, in Welcome, Setup and Sign in, and at the end of the film
- Assist also understands "SunArc"; "Smart Climate" keeps working

**Fixed**

- Your "Smart Climate" voice assistant and the add-on update are still recognised under the new name; no second one is added

## 0.93.0

*30 oktober 2026*

**Nieuw**

- Een groep van Zigbee2MQTT, zoals een plafonnière van drie spots, is één lamp in de app; de spots staan niet meer los

**Beter**

- Bij Praten met je huis staat "vaste antwoorden, zonder AI" of "eigen woorden, met een AI" in plaats van "vaste zinnen"
- Op Apparaten zegt een zin "Smart Climate zou: …" als dat een ander doel is dan het apparaat zelf noemt
- Opbrengst zegt bij je panelen "van je zon" achter het percentage
- Op Thuis telt alleen de bel; de sleutel staat op de telefoon naast de bel en opent meteen de lijst
- Staat "Hé huis" nog niet in de spraakassistent, dan brengen twee knoppen je naar de plekken in Home Assistant

*English*

**New**

- A Zigbee2MQTT group, such as a ceiling light of three spots, is one light in the app; the spots no longer show separately

**Improved**

- Talk to your house says "fixed answers, without AI" or "own words, with an AI" instead of "fixed sentences"
- On Devices a sentence says "Smart Climate would: …" when that is a different target than the device itself names
- Energy says "of your sun" after the percentage at your panels
- On Home only the bell counts; on the phone the wrench sits next to the bell and opens the list straight away
- If "Hey house" is not in the voice assistant yet, two buttons take you to the places in Home Assistant

## 0.92.0

*30 oktober 2026*

**Beter**

- Bij Inrichten kies je bij vloerverwarming of hij op water of elektrisch is; elektrisch gaat aan met elke thermostaat, zoals die in de badkamer
- Lampen zonder kamer krijgen een kamer voorgesteld op een woord uit hun naam, zoals "Spot 1 Matts" bij Slaapkamer Matts of "Spot hal" bij de Entree
- De add-on heeft in Home Assistant een eigen uitleg, en zijn instellingen hebben een naam; de technische staan bij de ongebruikte opties
- Wat na Inrichten nog mist, heet nu Mist nog; een stap die al is ingevuld, telt daar niet meer mee
- Thuis zegt in de schaduw "Het huis kijkt mee"

**Opgelost**

- Op de eerste dag zeiden de assistent en het weer dat de panelen bijna niets leverden; ze lezen de dag nu net als Vandaag uit Home Assistant
- Een buitentemperatuur die in één woord heet, zoals Buitentemperatuur, wordt bij het begin gevonden
- Een lampgroep die in Home Assistant niet beschikbaar is, staat niet meer als losse lamp naast zijn lampen
- Het welkom telt de etages zoals Inrichten, en gaat na het opslaan meteen naar de eerste stap
- Een bevestigde ligging van de panelen telt bij Instellingen als gekozen

*English*

**Improved**

- In Set up you choose whether underfloor heating runs on water or electricity; electric runs on any thermostat, such as the one in the bathroom
- Lights without a room get one suggested from a word in their name, such as "Spot 1 Matts" for Bedroom Matts or "Hall spot" for the Entrance
- The add-on has its own documentation in Home Assistant, and its settings have a name; the technical ones are with the unused options
- What is still missing after Set up is now called Still missing; a step that is already filled in no longer counts there
- Home says "The house is watching" while in shadow mode

**Fixed**

- On the first day the assistant and the weather said the panels delivered almost nothing; they now read the day from Home Assistant, like Today
- An outdoor temperature named as one word, such as Buitentemperatuur, is found at the start
- A light group that is unavailable in Home Assistant no longer shows as a separate light next to its lights
- The welcome counts the floors like Set up, and goes straight to the first step after saving
- A confirmed panel orientation counts as chosen under Settings

## 0.91.0

*30 oktober 2026*

**Nieuw**

- Ben je thuis, dan staan je eigen agenda’s ook op de wand, met je naam erbij; ga je weg, dan verdwijnen ze weer

*English*

**New**

- When you are home your own calendars also show on the wall, with your name; when you leave they disappear again

## 0.90.1

*30 oktober 2026*

**Beter**

- Bij Instellingen is Inrichten een tegel, op de wand en op je telefoon; de losse knop bovenin is weg
- Op Thuis staat geen knop Buiten meer: buiten tik je aan op het huis, zoals een kamer
- Bij Jij staat geen rij Herinneringen naar meer: een herinnering gaat naar dezelfde telefoon als je meldingen

*English*

**Improved**

- Under Settings, Set up is a tile, on the wall and on your phone; the separate button at the top is gone
- Home no longer has an Outside button: tap outside on the house, like a room
- You no longer has a Reminders go to row: a reminder goes to the same phone as your notifications

## 0.90.0

*30 oktober 2026*

**Nieuw**

- Vraag iets voor later: "zet over vijf minuten de lamp in de keuken aan" of "doe na zonsondergang de screens dicht". Het staat bij Te doen onder Gepland, met een kruisje om te annuleren
- Bij de boodschappen en to-do haal je de afgevinkte in één keer weg
- Bij Instellingen een tegel Jij; op de wand staat daar Dit scherm

**Beter**

- De assistent kent ook "wat staat er dinsdag op de agenda", overmorgen en volgende week
- Op de wand staat geen knop meer naar jouw agenda’s: een scherm heeft er geen
- Op een lange lijst zie je alles wat open is en alleen de laatste vijf afgevinkte

**Opgelost**

- "Over 5 minuten" zette de lamp op 5% in plaats van hem later aan te doen
- Afvinken deed niets als dezelfde naam al eens afgevinkt op de lijst stond

*English*

**New**

- Ask for something later: "turn on the kitchen light in five minutes" or "close the screens after sunset". It shows under To do, Planned, with a cross to cancel
- On the shopping and to-do lists you remove the ticked items in one go
- Settings has a You tile; on the wall it shows This screen

**Improved**

- The assistant also knows "what is on the calendar on Tuesday", the day after tomorrow and next week
- The wall no longer shows a button to your calendars: a screen has none
- On a long list you see everything open and only the last five ticked items

**Fixed**

- "In 5 minutes" set the light to 5% instead of turning it on later
- Ticking an item did nothing when the same name was ticked on the list before

## 0.89.0

*30 oktober 2026*

**Nieuw**

- Te doen is een eigen tab: je herinneringen, de agenda van twee weken en de boodschappen en to-do op één pagina
- Instellingen heeft een groep Assistent, met Praten met je huis, Stem en luisteren en Te doen bij elkaar

**Beter**

- Op de telefoon staan de tabs als iconen; de tab waar je bent staat er met zijn naam bij
- De kaart Te doen op Thuis is een gewone kaart: verbergen en verplaatsen doe je bij Thuis aanpassen
- Te doen loopt mee in Inrichten, de rondleiding, Wat je huis kan en de zonnewaaier

**Opgelost**

- Een tik op een straal van de zonnewaaier geeft geen blauw vak meer

*English*

**New**

- To do is a tab of its own: your reminders, two weeks of calendar and the shopping and to-do lists on one page
- Settings has an Assistant group, with Talk to your house, Voice and listening and To do together

**Improved**

- On the phone the tabs are icons; the tab you are on shows its name too
- The To do card on Home is a regular card: hide and move it under Customise Home
- To do is part of Set up, the tour, What your house can do and the sun fan

**Fixed**

- Tapping a ray of the sun fan no longer shows a blue box

## 0.88.1

*30 oktober 2026*

**Beter**

- De kaart Te doen staat altijd op Thuis als Te doen aan staat, ook als er niets is, met het afval van de hele week
- Bij Functies › Te doen kies je de lijsten en agenda’s uit een keuzelijst in plaats van een rij knoppen
- Vanuit Te doen en Functies kom je met één tik bij je eigen agenda’s bij Jij, waar je er meer tegelijk kiest

*English*

**Improved**

- The To do card is always on Home when To do is on, even when there is nothing, with the waste collection of the whole week
- Under Features › To do you choose the lists and calendars from a drop-down instead of a row of buttons
- From To do and Features one tap takes you to your own calendars under You, where you choose several at once

## 0.88.0

*30 oktober 2026*

**Nieuw**

- Te doen: zeg "herinner me om acht uur aan de container" of "zet melk op de boodschappen". Op het tijdstip zegt de wand het hardop en krijg je een melding op je telefoon
- Een kaart Te doen op Thuis met het afval van morgen, je volgende herinnering en de boodschappen; een tik opent je herinneringen, de week en je lijsten om af te vinken
- Vraag "wanneer komt het GFT?", "wat staat er op de boodschappenlijst?" of "wat staat er morgen?"
- Kies bij Jij je eigen agenda’s, ook de gezinsagenda, of zet het uit; bij Functies welke lijsten en agenda’s van het huis zijn

*English*

**New**

- To do: say "remind me at eight about the bin" or "put milk on the shopping list". At that time the wall says it out loud and you get a notification on your phone
- A To do card on Home with tomorrow’s waste collection, your next reminder and the shopping list; a tap opens your reminders, the week and your lists to tick off
- Ask "when is the green bin collected?", "what is on the shopping list?" or "what is on tomorrow?"
- Choose your own calendars under You, including the family calendar, or turn it off; under Features which lists and calendars belong to the house

## 0.87.1

*30 oktober 2026*

**Beter**

- Het huis zet een bijna goed verstaan woord ook op klank recht: "sitoek" is de zithoek, "koot" is koud. Zo verstaat het snellere Whisper-model (base-int8) je net zo goed als het grote, in een derde van de tijd

**Opgelost**

- Met de tv aan of geroezemoes in de kamer luisterde het huis soms nog lang door na je zin; nu is je eigen stem de maat, en na twee seconden zonder woord van jou is je zin klaar

*English*

**Improved**

- The house also corrects a nearly understood word by sound, so the faster Whisper model (base-int8) understands you as well as the large one, in a third of the time

**Fixed**

- With the TV on or chatter in the room the house sometimes kept listening long after your sentence; now your own voice is the measure, and after two seconds without a word from you your sentence is done

## 0.87.0

*30 oktober 2026*

**Beter**

- Praten met je huis bij Functies opnieuw ingedeeld, zoals Stem en luisteren: links het brein met het model als kaart, vandaag in drie getallen en de week in staafjes; rechts wat de assistent mag bedienen, met zinnen om te proberen
- Te traag of fouten zie je meteen naast de kop

*English*

**Improved**

- Talking to your home under Features rearranged, like Voice and listening: on the left the brain with the model as a card, today in three numbers and the week in bars; on the right what the assistant may operate, with sentences to try
- Too slow or errors shows right next to the heading

## 0.86.1

*29 oktober 2026*

**Beter**

- Is het taalmodel te traag, dan hoor je meteen het vaste antwoord in plaats van eerst vijf seconden te wachten; eens in de tien minuten probeert de assistent het opnieuw

*English*

**Improved**

- If the language model is too slow, you hear the fixed answer straight away instead of waiting five seconds first; every ten minutes the assistant tries again

## 0.86.0

*29 oktober 2026*

**Nieuw**

- Hoe ver je huis is: alles wat je huis met Home Assistant doet als zonnewaaier, met hoe ver het is en wanneer het klimaat zelf regelt
- Tik op een straal voor wat het huis al weet en wat nog komt
- Open het met de kleine waaier op de kaart Wat je huis kan bij Instellingen, of met de knop op Wat je huis kan

**Beter**

- Leert nog heeft een eigen kleur, zodat je het onderscheidt van Kijkt mee

*English*

**New**

- How far your house is: everything your house does with Home Assistant as a sun fan, with how far along it is and when the climate takes over
- Tap a ray to see what the house already knows and what is still to come
- Open it with the small fan on the What your house can do card in Settings, or with the button on What your house can do

**Improved**

- Still learning has its own colour, so you can tell it apart from Watching

## 0.85.0

*29 oktober 2026*

**Nieuw**

- De assistent onthoudt het gesprek: zeg "doe maar terug" en het licht, de screens of de verwarming staan weer zoals ze waren
- Meer in één zin: "screens dicht en de lamp in de zithoek aan" doet allebei
- Met een taalmodel maakt de assistent een plan ("het is hier zo donker en ik ga film kijken") en beantwoordt hij vragen over vandaag en gisteren
- Bij Functies › Praten zie je hoeveel vragen er vandaag naar het taalmodel gingen en hoe snel het antwoordde

**Beter**

- Een getal met een komma klinkt nu goed: "21 komma 5 graden"

**Opgelost**

- Bij "Dit apparaat" hoor je het voorbeeld nu ook echt; aan de wand spreekt Fully Kiosk als het scherm zelf geen stem heeft

*English*

**New**

- The assistant remembers the conversation: say "undo" and the lights, the screens or the heating are back the way they were
- More in one sentence: "screens down and the lamp in the sitting area on" does both
- With a language model the assistant makes a plan ("it is so dark here and I am going to watch a film") and answers questions about today and yesterday
- Under Features › Talking you see how many questions went to the language model today and how fast it answered

**Improved**

- A number with a decimal comma now sounds right in Dutch

**Fixed**

- With "This device" you now really hear the example; on the wall Fully Kiosk speaks when the screen itself has no voice

## 0.84.0

*29 oktober 2026*

**Nieuw**

- Kies de stem van je huis bij Functies › Stem en luisteren: vrouw of man, de heldere stemmen van Google of een stem in huis, en tik op ▶ om hem eerst te horen

**Beter**

- Stem en luisteren staan samen op één plek; de lijst met spraakassistenten en "Waar de stem vandaan komt" zijn weg, want de app regelt dat zelf
- Kies je de stem van dit apparaat, dan spreekt ook de wand daarmee

*English*

**New**

- Choose the voice of your house under Features › Voice and listening: female or male, the clear Google voices or a voice at home, and tap ▶ to hear it first

**Improved**

- Voice and listening are together in one place; the list of voice assistants and "Where the voice comes from" are gone, because the app takes care of it
- If you choose the voice of this device, the wall speaks with it too

## 0.83.0

*29 oktober 2026*

**Beter**

- Het huis verstaat je veel sneller: je zin gaat rechtstreeks naar Whisper in huis, in plaats van via de spraakassistent van Home Assistant
- "Doe de screens naar beneden" doet ze allebei; bij één screen vraagt het huis welke, en "allebei" kan ook
- Na een opdracht sluit het venster vanzelf; het luistert alleen door als het huis iets terugvraagt

**Opgelost**

- Op een keuze tikken, zoals "groot", werd soms een andere vraag

*English*

**Improved**

- The house understands you much faster: your sentence goes straight to Whisper at home instead of through the Home Assistant voice assistant
- "Lower the screens" lowers both; with one screen the house asks which, and "both" works too
- After a command the window closes by itself; it only keeps listening when the house asks something back

**Fixed**

- Tapping a choice, such as "large", sometimes turned into a different question

## 0.82.0

*29 oktober 2026*

**Nieuw**

- "Het is koud in de woonkamer" maakt het nu echt warmer: de assistent zet de dagtemperatuur van je eigen regeling een graad hoger, tot 22:00, en daarna weer terug. Aan te zetten bij Functies › Praten

**Beter**

- 's Nachts zet de assistent de verwarming eerst weer aan; je eigen timer zet hem na twee uur terug

*English*

**New**

- "It is cold in the living room" now really makes it warmer: the assistant raises the day temperature of your own control by one degree until 22:00, then sets it back. Turn it on under Features › Talking to your house

**Improved**

- At night the assistant first turns the heating back on; your own timer sets it back after two hours

## 0.81.0

*29 oktober 2026*

**Nieuw**

- Zeg wat je voelt: "het is donker in de keuken" doet het licht aan, "het is hier zo fel" dimt het, en "het is koud in de woonkamer" begrijpt het huis als verwarmen
- Licht dat bij het moment past: overdag helder, 's avonds warm, 's nachts zacht
- 's Avonds vraagt het huis of je de sfeerverlichting wilt

**Beter**

- Zijn er twee screens of meer kamers, dan vraagt het huis welke ("klein of groot?") en begrijpt het "de grote"; tikken op een keuze kan ook
- De assistent kent de delen van een kamer, zoals de zithoek

*English*

**New**

- Say how it feels: "it is dark in the kitchen" turns the light on, "it is too bright here" dims it, and "it is cold in the living room" is understood as heating
- Light that suits the moment: bright during the day, warm in the evening, soft at night
- In the evening the house asks whether you would like the mood lighting

**Improved**

- With two screens or several rooms, the house asks which one ("small or large?") and understands "the large one"; you can also tap a choice
- The assistant knows the parts of a room, such as the seating area

## 0.80.0

*29 oktober 2026*

**Nieuw**

- Stel per scherm in hoe gevoelig "Hé huis" is: de app hoort het wekwoord nu zelf, en Functies › Praten zegt hoe vaak het huis vandaag wakker werd
- Kies hoe lang het huis wacht na je laatste woord: Vlot, Normaal of Rustig

**Beter**

- Hoort het huis "Hé huis" maar komt er geen vraag, dan sluit het stil, zonder "niet verstaan"
- Een halve zin ("zet de lamp in de …") wacht op de rest, in plaats van meteen te antwoorden

**Opgelost**

- Het huis antwoordde soms al voordat je uitgesproken was

*English*

**New**

- Set per screen how sensitive "Hé huis" is: the app now hears the wake word itself, and Features › Talking to your house shows how often the house woke up today
- Choose how long the house waits after your last word: Quick, Normal or Relaxed

**Improved**

- If the house hears "Hé huis" but no question follows, it closes quietly instead of saying it did not understand
- Half a sentence ("turn on the …") waits for the rest instead of being answered straight away

**Fixed**

- The house sometimes answered before you had finished speaking

## 0.79.3

*29 oktober 2026*

**Nieuw**

- Het always-on display toont overdag de baan van de zon rond het huis, met een stip per uur

*English*

**New**

- The always-on display shows the path of the sun around the house during the day, with a dot for each hour

## 0.79.2

*29 oktober 2026*

**Nieuw**

- Vraag de assistent of er iemand thuis is, hoeveel er vandaag terugging naar het net, of de droger nog draait

**Beter**

- Wat kost de stroom? noemt eerst het hele huis deze maand, met het gas en de vaste kosten, en dan de apparaten met een meter
- De borderverlichting gloeit zachter, alleen in de border zelf

**Opgelost**

- Zet de airco aan zegt wat hij zou doen en dat schakelen nog niet mag, in plaats van hoe het nu staat; zonder kamer vraagt hij welke

*English*

**New**

- Ask the assistant whether anyone is home, how much went back to the grid today, or whether the dryer is still running

**Improved**

- What does electricity cost? first gives the whole house this month, with gas and the fixed costs, then the devices with a meter
- The border lights glow more softly, only in the border itself

**Fixed**

- Turn on the air conditioner says what it would do and that it may not switch yet, instead of how things are now; without a room it asks which

## 0.79.1

*29 oktober 2026*

**Opgelost**

- De film toont bij Je apparaten weer de temperatuur in het rondje, en is ook in het lichte thema goed te lezen
- De assistent kent de woonkamer ook als huiskamer of living room en de zolder als attic, en zegt een onbekende kamer zonder sfeerzinnetje erachter

*English*

**Fixed**

- The film shows the temperature in the ring at Your devices again, and is easy to read in the light theme too
- The assistant also knows the living room and the attic by those names, and says an unknown room without a friendly sentence after it

## 0.79.0

*29 oktober 2026*

**Nieuw**

- Sluipverbruik: tik op een staaf voor die nacht of maand, met hoeveel het boven of onder je gewone nacht lag
- Sluipverbruik ziet het ook als het vaak meer is maar niet elke nacht, zoals hier sinds augustus; wat je zegt dat het is, blijft gelden
- De wand in Fully Kiosk: de camera van de wand wekt het scherm, en bij Functies › Scherm uit zie je of het werkt

**Beter**

- Buiten heeft elk deel en elke zone een vaste plek: geen Naar links en Naar rechts meer, en Weghalen in plaats van Kamer weghalen
- Een lamp die uit is, toont de helderheid niet meer vol, en geen scène als gekozen
- Apparaten zegt het niet meer twee keer: geen "Verwarmen naar 20°" onder "Verwarmen naar 20°"
- Hoe voelt het nu? begint bij de kamer beneden, en de pagina’s laden sneller doordat ze niets dubbel ophalen

**Opgelost**

- Zet Fully Kiosk het scherm aan, dan staat de klok erop in plaats van een zwarte pagina; zonder bewegingsmelder staat er niet meer dat beweging het scherm aanzet
- Waarom een kamer met alleen een airco op zon wacht: omdat die alleen op zon verwarmt of koelt, niet "omdat het er kouder is dan het doel"
- Een kamer opent ook op de naam van zijn regeling, en anders de kamer beneden in plaats van de zolder

*English*

**New**

- Standby use: tap a bar for that night or month, with how far it was above or below your usual night
- Standby use also notices when it is often higher but not every night, as here since August; what you say it is keeps counting
- The wall screen in Fully Kiosk: the camera of the wall screen wakes it, and Features › Screen off shows whether it works

**Improved**

- Outside, each part and each zone has a fixed place: no more To the left and To the right, and Remove instead of Remove room
- A light that is off no longer shows full brightness, nor a scene as chosen
- Devices no longer says things twice: no "Heating to 20°" under "Heating to 20°"
- How does it feel? starts with the room downstairs, and pages load faster because nothing is fetched twice

**Fixed**

- When Fully Kiosk turns the screen on, the clock shows instead of a black page; without a motion sensor it no longer says movement turns the screen on
- Why a room with only an air conditioner on sun waits: because it only heats or cools on sun, not "because it is colder than the target"
- A room also opens by the name of its zone, and otherwise the room downstairs instead of the attic

## 0.78.1

*28 oktober 2026*

**Beter**

- Licht buiten is goed te zien: de border kleurt over de hele lengte mee, het tuinhuis straalt naar buiten en de spots onder het overstek geven een plas licht
- Wat is er rond je huis?: alleen aanvinken, het komt op zijn vaste plek; bij elk deel een knop naar zijn lampen en zones
- Bij de zones staat hoe je een lamp in een zone zet, en het blad buiten heeft er een link naar

**Opgelost**

- Een lamp buiten schakelen slaat meteen om, ook in het huis; eerst wachtte de schakelaar op de lamp

*English*

**Improved**

- Outdoor light is easy to see: the border lights up along its whole length, the shed glows outward and the canopy spots cast a pool of light
- What is around your house?: just tick it, it goes in its fixed place; for each part a button to its lights and zones
- The zones explain how to put a light in a zone, and the outdoor sheet links to it

**Fixed**

- Switching an outdoor light flips at once, in the house too; before, the switch waited for the light

## 0.78.0

*28 oktober 2026*

**Nieuw**

- Buiten op Thuis: een tik op de oprit, de garage of een zone in de tuin opent een blad met de lampen, en je blijft op Thuis
- Alles buiten: elk deel aan of uit, en alles buiten uit in één keer, met de knop Buiten op de wand
- De tuin in zones: de border, het terras, het gazon en het tuinhuis met zijn overstek, elk aan te tikken

**Beter**

- De lampen in de border staan op hun plek in hun eigen kleur; het terras en het overstek lichten op
- Bij de oprit de auto aan de lader, en de garagedeur open of dicht (alleen bekijken)
- De helderheid van het always-on display met een schuif van 0 tot 100, standaard 75 overdag en 25 in de avond
- De helling van het dak vul je precies in bij Zonnepanelen › Zelf aanpassen

**Opgelost**

- De baan van de zon uit bij Weergave haalt nu ook de stippelboog op Thuis weg; eerst veranderde daar niets

*English*

**New**

- Outside on Home: tap the driveway, the garage or a garden zone to open a sheet with its lights, and you stay on Home
- Everything outside: each part on or off, and everything outside off at once, with the Outside button on the wall
- The garden in zones: the border, the patio, the lawn and the shed with its canopy, each one tappable

**Improved**

- The border lights are drawn where they are, in their own colour; the patio and the canopy light up
- At the driveway the car on the charger, and the garage door open or closed (view only)
- The brightness of the always-on display with a slider from 0 to 100, by default 75 by day and 25 in the evening
- Enter the exact roof pitch in Solar panels › Adjust yourself

**Fixed**

- Turning off the path of the sun in Display now also removes the dotted arc on Home; before, nothing changed there

## 0.77.0

*28 oktober 2026*

**Nieuw**

- Bij Zonnepanelen staat de echte zon, met een ring van de dag rond het huis: elk uur een stip, en de tijd van opkomst en ondergang
- Zonnepanelen › Zelf aanpassen: kies of de nok langs of haaks op de straat loopt
- Jij › Weergave: de baan van de zon aan of uit

**Beter**

- Het dak volgt je huis: met de nok langs de straat liggen de panelen op de voorkant, en het dak is zo steil als gemeten
- Het kompas draait met de voorgevel, en op Thuis staat de zon aan de goede kant

*English*

**New**

- Solar panels shows the real sun, with a ring of the day around the house: a dot every hour, and the time of sunrise and sunset
- Solar panels › Adjust yourself: choose whether the ridge runs along or at right angles to the street
- You › Display: the path of the sun on or off

**Improved**

- The roof follows your house: with the ridge along the street the panels are on the front, and the roof is as steep as measured
- The compass turns with the front of the house, and on Home the sun is on the right side

## 0.76.0

*28 oktober 2026*

**Nieuw**

- Terug naar standaard: bij een kamer en voor het hele huis in Comfort, bij elk onderdeel van Functies, en bij Jij voor het uiterlijk en de kaarten

**Beter**

- Een nieuw huis begint zuinig: 20° overdag, 16° 's nachts, weg 15°, koelen vanaf 25°, de dag vanaf 7:00
- Comfort en Inrichten blijven binnen wat de apparaten van een kamer kunnen; eerst werd het hele comfort dan geweigerd

*English*

**New**

- Back to default: for a room and for the whole house in Comfort, for every part of Features, and in You for the look and the cards

**Improved**

- A new house starts economical: 20° during the day, 16° at night, away 15°, cooling from 25°, the day from 7:00
- Comfort and Set up stay within what the devices in a room can do; before, the whole comfort was refused

## 0.75.0

*28 oktober 2026*

**Nieuw**

- Praten werkt meteen met de stem van je telefoon of tablet: hij leest voor en verstaat je via de browser, zonder iets te installeren
- Helemaal in huis: Inrichten zet Whisper, Piper en openWakeWord op een rij, en één knop maakt de spraakassistent
- Inrichten heeft een stap Hoe praat je huis?, en Functies › Praten de keuze waar de stem vandaan komt

**Beter**

- Op je startscherm staat bij Functies onder Gevorderd: de app van Home Assistant is de gewone weg

**Opgelost**

- Op de telefoon kun je bij een kamer vanuit elke etage naar elke andere; de lucht van het huis lag over de knoppen
- Bij sluipverbruik op de telefoon staat het hele getal op de as, ook boven de 1.000 W
- Inrichten op de telefoon: geen welkom meer onder elke stap, en Terug, Later en Volgende blijven onderin

*English*

**New**

- Talking works right away with the voice of your phone or tablet: it reads aloud and understands you through the browser, with nothing to install
- Entirely at home: Set up lists Whisper, Piper and openWakeWord, and one button makes the voice assistant
- Set up has a step How does your house talk?, and Features › Talking the choice where the voice comes from

**Improved**

- On your home screen is now under Advanced in Features: the Home Assistant app is the usual way

**Fixed**

- On the phone you can go from every floor to every other floor in a room; the sky of the house lay over the buttons
- Standby use on the phone shows the whole number on the axis, also above 1,000 W
- Set up on the phone: no welcome below every step any more, and Back, Later and Next stay at the bottom

## 0.74.0

*28 oktober 2026*

**Nieuw**

- De assistent gaat vanzelf aan bij Inrichten › Klaar, terwijl de film speelt: de koppeling erin, Home Assistant herstart, Smart Climate toegevoegd; daarna begint de rondleiding. Bij Toegang met één knop
- Inrichten heeft een stap Een eigen account voor de wand: waarom, en hoe je het maakt

**Beter**

- In de app van Home Assistant staat Smart Climate meteen over het hele scherm; de rondleiding wijst de knop terug naar Home Assistant aan

*English*

**New**

- The assistant turns on by itself at Set up › Done, while the film plays: the integration goes in, Home Assistant restarts, Smart Climate is added; then the tour begins. In Access with one button
- Set up has a step Its own account for the wall: why, and how to make it

**Improved**

- In the Home Assistant app, Smart Climate now opens full screen; the tour points out the button back to Home Assistant

## 0.73.1

*25 oktober 2026*

**Nieuw**

- Bij de bel een melding als een apparaat uit Home Assistant verdwijnt, net als bij een nieuw apparaat; wat je zelf verbergt telt niet, en komt het terug, dan gaat de melding weg

*English*

**New**

- The bell now also tells you when a device disappears from Home Assistant, just like a new device; what you hide yourself does not count, and if it comes back the notification goes away

## 0.73.0

*25 oktober 2026*

**Nieuw**

- De kaart Deurbel is de kaart Camera’s: kies zoveel camera’s als je wilt, ze schikken zich naar de maat van de kaart, en een tik maakt het beeld groot en live, met de andere camera’s eronder
- Bij elk beeld wat de camera nu ziet (een persoon, een voertuig, een dier of beweging) of wanneer het laatst; bij de deurbel wanneer er werd aangebeld

*English*

**New**

- The Doorbell card is now the Cameras card: choose as many cameras as you like, they arrange themselves to the size of the card, and a tap makes the picture large and live, with the other cameras below
- With each picture what the camera sees now (a person, a vehicle, an animal or motion) or when it last did; with the doorbell when someone rang

## 0.72.1

*25 oktober 2026*

**Opgelost**

- Bij Inrichten › Je schermen blijft de kleine wand met het huis binnen zijn kader, ook met veel kaarten

*English*

**Fixed**

- In Setup › Your screens the small wall with the house stays inside its frame, also with many cards

## 0.72.0

*25 oktober 2026*

**Nieuw**

- De film is een trailer: een camera vliegt over je huis, door de etages en naar het dak, de apparaten en de assistent komen voorbij, en hij eindigt met Naar je huis of Nog een keer
- Inrichten begint met een groot welkom: je huis bouwt zich op uit Home Assistant, met wat er gevonden is als labels eraan

**Opgelost**

- Gewoner Nederlands bij verwarmen: een kamer wordt verwarmd, de zolder wordt warm

*English*

**New**

- The film is a trailer: a camera flies over your house, through the floors and to the roof, the devices and the assistant pass by, and it ends with To your house or Play again
- Setup starts with a big welcome: your house builds itself up from Home Assistant, with what was found as labels on it

**Fixed**

- Clearer wording when a room is being heated

## 0.71.0

*25 oktober 2026*

**Beter**

- De wand neemt de weergave, het thema en de taal over van wie hij volgt, net als de kaarten en de kleur
- Seizoenen, het weer en feestdagen staan bij Weergave, onder Huis

*English*

**Improved**

- The wall takes the display, theme and language of the person it follows, like the cards and the colour
- Seasons, the weather and holidays are in Display, under House

## 0.70.0

*25 oktober 2026*

**Nieuw**

- Bij Weergave: seizoenen, het weer en feestdagen in het huis aan of uit, met een pompoen met Halloween, lichtjes met Kerst, vuurwerk met Oud en Nieuw en eieren met Pasen

**Beter**

- Bij aanbellen staat het live beeld van de deurbel er meteen, ook als er al schermen meekijken of het scherm net aangaat
- Is de zon onder of komt hij vandaag niet meer, dan zegt het huis dat, in plaats van dat het op zon wacht

**Opgelost**

- Een kamer heet alleen nog verwarmd als het apparaat echt stookt, niet als het alleen op verwarmen staat
- De zon komt in het huis op aan de kant van het oosten, en de schaduw valt van de zon af
- De tuin en het tuinhuis zijn in het huis aan te tikken
- Een droger die je zelf startte, heet zo, en niet Start op zon

*English*

**New**

- In Display: seasons, the weather and holidays in the house on or off, with a pumpkin at Halloween, lights at Christmas, fireworks at New Year and eggs at Easter

**Improved**

- When someone rings, the live doorbell picture is there right away, also when other screens are watching or the screen has just turned on
- When the sun is down or will not come back today, the house says so instead of waiting for sun

**Fixed**

- A room is only called heated when the device really heats, not when it is just set to heat
- The sun rises in the house on the east side, and the shadow falls away from the sun
- The garden and the shed can be tapped in the house
- A dryer you started yourself says so, not Start on sun

## 0.69.0

*25 oktober 2026*

**Nieuw**

- Inrichten zegt per airco en thermostaat wat hij kan: wat Home Assistant zegt, met een tip per merk, een voorstel als het bereik niet kan kloppen, en een vraag als hij iets niet zegt

**Beter**

- Als thermostaat van de ketel stelt de app eerst een Nest, tado of Netatmo voor

*English*

**New**

- Setup shows for each air conditioner and thermostat what it can do: what Home Assistant says, with a tip per brand, a suggestion when the range cannot be right, and a question when it does not say something

**Improved**

- As the boiler thermostat the app now suggests a Nest, tado or Netatmo first

## 0.68.0

*25 oktober 2026*

**Nieuw**

- Een huis zonder panelen: de tab heet Verbruik, en de kaart Vandaag zegt wat het huis gebruikte en kostte, met de daluren van vandaag
- Een huis zonder slimme meter: de app schat wat je panelen over hebben en wat je zelf gebruikte, en zegt het erbij

**Beter**

- Wat je huis kan zegt wat er zonder slimme meter of zonder panelen bij kan

*English*

**New**

- A house without solar panels: the tab is called Usage, and the Today card shows what the house used and cost, with the off-peak hours of today
- A house without a smart meter: the app estimates what your panels have spare and what you used yourself, and says so

**Improved**

- What your house can do says what can be added without a smart meter or solar panels

## 0.67.2

*25 oktober 2026*

**Opgelost**

- Op de telefoon staat het huis op Thuis weer boven de stroombalk; sinds 0.67.1 zakte het eronder

*English*

**Fixed**

- On the phone the house on Home sits above the power bar again; since 0.67.1 it slid underneath

## 0.67.1

*25 oktober 2026*

**Beter**

- Een verdieping staat in de kamer op hoogte, met de verdieping eronder en erboven vaag erbij

**Opgelost**

- Thuis loopt weer vlot op een oudere tablet aan de wand: wat beweegt in het huis, kost het beeld eronder geen schilderwerk meer
- In de grafiek Vandaag loopt een blokje van de airco niet meer door de naam
- Bij Aanpassen op de wand staan de knoppen van een smalle kaart weer heel in beeld, ook bij Sluipverbruik

*English*

**Improved**

- A floor sits at its height in the room view, with the floors below and above faintly shown

**Fixed**

- Home runs smoothly again on an older tablet on the wall: what moves in the house no longer repaints the picture underneath
- In the Today chart an air conditioning block no longer runs through its name
- When customising the wall, the buttons of a narrow card are fully visible again, Standby use included

## 0.67.0

*25 oktober 2026*

**Nieuw**

- De app werkt ook in een huis zonder slimme verwarming of airco: licht, schermen, energie, op zon en de assistent, en comfort per kamer kan erbij

**Opgelost**

- De test van het sluipverbruik hangt niet meer af van hoe laat hij draait

*English*

**New**

- The app also works in a house without smart heating or air conditioning: lights, blinds, energy, on sun and the assistant, and comfort per room can be added

**Fixed**

- The standby use test no longer depends on the time it runs

## 0.66.0

*25 oktober 2026*

**Nieuw**

- Sluipverbruik: wat je huis elke nacht gebruikt als er niets draait, met een eigen scherm onder Opbrengst, elke nacht en elke maand sinds je meter
- Een melding de ochtend erna als een nacht 50 W of meer boven je gewone nacht lag, en een kaart Sluipverbruik voor Thuis

**Beter**

- De assistent weet je sluipverbruik, en Wat je huis kan heeft het bij Kosten

*English*

**New**

- Standby use: what your house uses every night when nothing runs, with its own screen under Energy, every night and every month since your meter
- A notification the morning after when a night was 50 W or more above your usual night, and a Standby use card for Home

**Improved**

- The assistant knows your standby use, and What your house can do lists it under Costs

## 0.65.0

*24 oktober 2026*

**Nieuw**

- Kamers en indeling werkt zoals Energie: op de telefoon eerst de lijst met etages, Buiten en wat nog in te delen is; op de wand de lijst en het gekozen deel naast elkaar
- Bij Buiten zet je aan wat er rond het huis is, met hetzelfde lijstje als bij Inrichten

**Opgelost**

- Een garage of carport die je buiten toevoegt, staat nu ook in de tekening, ook bij Kamers en indeling en bij een kamer
- Een ruimte die een carport is, kun je bij Inrichten nu aan de carport koppelen

*English*

**New**

- Rooms and layout works like Energy: on the phone first the list of floors, Outside and what is still to arrange; on the wall the list and the chosen part side by side
- At Outside you turn on what is around the house, with the same list as in Set up

**Fixed**

- A garage or carport you add outside now shows in the drawing, also in Rooms and layout and for a room
- An area that is a carport can now be linked to the carport in Set up

## 0.63.1

*24 oktober 2026*

**Beter**

- Het huis staat nu overal op zijn eiland: ook bij een kamer, Kamers en indeling, de assistent, het begin, de film, het inlogscherm en het always-on display

*English*

**Improved**

- The house now stands on its island everywhere: also for a room, Rooms and layout, the assistant, the start, the film, the sign-in screen and the always-on display

## 0.63.0

*24 oktober 2026*

**Nieuw**

- Inrichten in acht hoofdstukken, met het huis op zijn eiland dat bij elke stap iets krijgt
- Bij Inrichten: wat voor huis het is, afwezig en vakantie, wat er op zon mag, en wat er in Home Assistant klaar moet staan

**Beter**

- Het tuinhuis heeft twee spots onder het overstek die omlaag schijnen, elk in de kleur van zijn lamp
- Buiten bij Inrichten kent de jacuzzi en het schuurtje; de wand zie je in het klein, met de kaarten om te kiezen

**Opgelost**

- Panelen op de garage, carport of het tuinhuis vielen weg als je Op zon bij Regeling of Inrichten veranderde

*English*

**New**

- Set up in eight chapters, with the house on its island gaining something at every step
- In Set up: what kind of house it is, away and holiday, what may run on sun, and what has to be ready in Home Assistant

**Improved**

- The garden house has two spots under the overhang shining down, each in the colour of its lamp
- Outside in Set up knows the hot tub and the shed; you see the wall screen in miniature, with the cards to choose

**Fixed**

- Panels on the garage, carport or garden house were dropped when you changed On sun in Control or Set up

## 0.62.2

*24 oktober 2026*

**Beter**

- Het tuinhuis heeft een plat dak met een overstek op twee palen, een vlonder en een glazen pui; heet het een schuur of berging, dan blijft het het houten schuurtje met puntdak

*English*

**Improved**

- The garden house has a flat roof with an overhang on two posts, a deck and a glass front; when it is called a shed, it stays the wooden shed with a pitched roof

## 0.62.1

*24 oktober 2026*

**Beter**

- Het kompas staat niet meer op Thuis; bij Zonnepanelen wel, bij de ligging

*English*

**Improved**

- The compass is no longer on Home; it stays on Solar panels, with how they lie

## 0.62.0

*24 oktober 2026*

**Nieuw**

- Een kaart Boiler: hoe warm de boiler of jacuzzi is, en of hij op zon verwarmt

**Beter**

- Een smalle kaart op de wand is een tegel met een groot getal en een beeldje: een ring voor de auto, een staaf voor de batterij, balkjes voor de maand

**Opgelost**

- In een smalle kaart blijft alles binnen de kaart, ook de grafiek van Vandaag

*English*

**New**

- A water heater card: how warm the water heater or hot tub is, and whether it heats on sun

**Improved**

- A narrow card on the wall is a tile with a large number and a small picture: a ring for the car, a bar for the battery, bars for the month

**Fixed**

- In a narrow card everything stays inside the card, including the chart of Today

## 0.61.1

*24 oktober 2026*

**Beter**

- Doet de oude regeling al wat Smart Climate wil, dan zegt Thuis "De badkamer wordt verwarmd" in plaats van "zou verwarmen"
- Op de telefoon staan zon, huis en net onder het huis als drie vakjes, zonder pijl

**Opgelost**

- Op de wand loopt de lucht weer door achter het huis
- Bij Wat je huis kan valt het label van de auto niet meer over het menu

*English*

**Improved**

- When the old system already does what Smart Climate wants, Home says "The bathroom is being heated" instead of "would heat"
- On the phone sun, home and grid sit below the house as three tiles, without an arrow

**Fixed**

- On the wall the sky runs on behind the house again
- On What your home can do the car label no longer falls over the menu

## 0.61.0

*24 oktober 2026*

**Nieuw**

- Het huis staat nu op een eigen stukje grond, met de kelder eronder, het weer van nu en de seizoenen: regen en sneeuw vallen, de bomen kleuren mee
- Panelen kunnen ook op de garage, de carport of het tuinhuis liggen, elk met hun eigen aantal
- Bij Meldingen wis je alles in één keer

**Beter**

- Zonnepanelen laat het huis zien met hoe de panelen liggen, in graden vanaf het noorden, met per dak het aantal
- De kaarten op de wand staan in twee kolommen; elke kaart kies je smal of breed
- Elke stroom op het huis heeft zijn eigen kleur: zon goud, terug naar het net groen, van het net violet
- Op de telefoon staan de hulp, de bel en het tandwiel op elke tab op dezelfde plek, en onder het huis zie je wat er van of naar het net gaat
- Wat je huis kan staat in zes groepen, met de boiler, de jacuzzi en wat het huis eerst leert

**Opgelost**

- Een boiler stond in het huis als droger getekend; nu als boiler

*English*

**New**

- The house now stands on its own patch of ground, with the basement below, the weather of now and the seasons: rain and snow fall, the trees change colour
- Panels can also lie on the garage, the carport or the garden shed, each with its own number
- Under Notifications you clear everything at once

**Improved**

- Solar panels shows the house with how the panels lie, in degrees from north, with the number per roof
- The cards on the wall stand in two columns; you choose each card narrow or wide
- Every flow on the house has its own colour: sun gold, back to the grid green, from the grid violet
- On the phone help, the bell and the gear sit in the same place on every tab, and below the house you see what goes from or to the grid
- What your home can do is in six groups, with the water heater, the hot tub and what the house learns first

**Fixed**

- A water heater was drawn in the house as a dryer; now as a water heater

## 0.60.0

*23 oktober 2026*

**Nieuw**

- Een boiler of jacuzzi kan op zon: hij verwarmt met wat er over is, houdt een ondergrens vast en is zonder zon op tijd warm in de daluren
- Bij de jacuzzi kies je klaar om: vanavond, morgen of later, en hij is dan op badtemperatuur

**Opgelost**

- Op de telefoon loopt de tekst van de assistent weer mee terwijl hij praat, ook als de browser niet zegt bij welk woord hij is

*English*

**New**

- A water heater or hot tub can run on sun: it heats up with what is spare, keeps a minimum and is warm in time during off-peak hours without sun
- For the hot tub you choose a ready time: tonight, tomorrow or later, and it will be at bath temperature by then

**Fixed**

- On the phone the text of the assistant follows along again while it speaks, even when the browser does not say which word it is at

## 0.59.11

*23 oktober 2026*

**Beter**

- Wat er nieuw is bij een update staat in Home Assistant nu in het Nederlands en het Engels; de app toont het in jouw taal
- Lukt het bewaren bij het begin niet, dan zegt de app waarom in jouw taal

*English*

**Improved**

- What is new in an update is now in Dutch and English in Home Assistant; the app shows it in your language
- If saving at the start does not work, the app says why in your language

## 0.59.10

*23 oktober 2026*

**Opgelost**

- Bij Kamers en indeling gaat een wijziging niet meer verloren als je snel achter elkaar iets verandert

*English*

**Fixed**

- In Rooms and layout a change is no longer lost when you change things quickly one after another

## 0.59.9

*23 oktober 2026*

**Opgelost**

- De app op je startscherm vraagt niet meer na elk sluiten opnieuw om in te loggen bij Home Assistant

*English*

**Fixed**

- The app on your home screen no longer asks you to sign in to Home Assistant again every time you close it

## 0.59.8

*23 oktober 2026*

**Beter**

- Smart Climate op een eigen server, zoals een beta, heeft een eigen naam en een icoon met BETA erop, zodat hij op je startscherm niet lijkt op de add-on

**Opgelost**

- De knop Open in Chrome bij Op je startscherm heeft zijn tekst weer netjes in het midden

*English*

**Improved**

- Smart Climate on its own server, such as a beta, has its own name and an icon with BETA on it, so on your home screen it no longer looks like the add-on

**Fixed**

- The Open in Chrome button under On your home screen has its text neatly centred again

## 0.59.7

*23 oktober 2026*

**Nieuw**

- Automatisch kiest Engels bij een Engels account of een Engelse browser; Engels is geen proef meer

**Beter**

- Bij Automatisch komt een melding op je telefoon in de taal waarin je de app het laatst opende

*English*

**New**

- Automatic chooses English for an English account or browser; English is no longer a trial

**Improved**

- With Automatic, a notification on your phone comes in the language you last opened the app in

## 0.59.6

*23 oktober 2026*

**Beter**

- De assistent verstaat Engels: vragen over je huis en de app, en het licht, de schermen en scènes bedienen
- Assist in Home Assistant kent de vragen aan Smart Climate nu ook in het Engels
- Piper leest voor in het Engels als Home Assistant een Engelse stem heeft, met eenheden zoals je ze zegt

*English*

**Improved**

- The assistant understands English: questions about your house and the app, and controlling lights, screens and scenes
- Assist in Home Assistant now knows the questions for Smart Climate in English too
- Piper reads aloud in English if Home Assistant has an English voice, with units as you say them

## 0.59.5

*22 oktober 2026*

**Beter**

- In het Engels nu ook wat de dienst zelf zegt: de stand van je apparaten, het weer, de meldingen, Opbrengst, de besluiten bij Vandaag, de ligging van je panelen, Klaarzetten en de vragen bij het begin
- Een melding op je telefoon komt in de taal die je bij Jij koos
- Wat er nieuw is staat er ook in het Engels

**Opgelost**

- Bij Bewoners en toegang staat je rol in de taal van de app

*English*

**Improved**

- In English now too: what the service says itself, such as the state of your devices, the weather, the notifications, Energy, the decisions in Today, how your panels lie, Getting Home Assistant ready and the questions at the start
- A notification on your phone comes in the language you chose in You
- What is new is in English too

**Fixed**

- Residents and access shows your role in the language of the app

## 0.59.4

*22 oktober 2026*

**Beter**

- In het Engels nu ook Wat je huis kan, Kamers en indeling, Inrichten, het welkom en de film
- Een buitenruimte wordt ook aan een Engelse naam herkend, zoals garden of driveway

*English*

**Improved**

- In English now too: What your house can do, Rooms and layout, Set up, the welcome and the film
- An outdoor space is also recognised by an English name, such as garden or driveway

## 0.59.3

*22 oktober 2026*

**Beter**

- In het Engels nu ook Instellingen: Jij, Comfort, Regeling, Energie, Functies, en Bewoners en toegang
- Zoeken bij Instellingen vindt een instelling ook op Engelse woorden

**Opgelost**

- Een schermlezer noemt de QR-code bij Bewoners nu een afbeelding

*English*

**Improved**

- In English now too: Settings, with You, Comfort, Control, Energy, Functions, and Residents and access
- Searching in Settings also finds a setting by English words

**Fixed**

- A screen reader now calls the QR code in Residents an image

## 0.59.2

*22 oktober 2026*

**Beter**

- In het Engels nu ook Kamer, Vandaag, Apparaten, Opbrengst en de Assistent; de assistent antwoordt in je taal

**Opgelost**

- Een test van de integratie in Home Assistant faalde soms, als Home Assistant de integratie nog aan het herladen was

*English*

**Improved**

- In English now too: Room, Today, Devices, Energy and the Assistant; the assistant answers in your language

**Fixed**

- A test of the integration in Home Assistant sometimes failed while Home Assistant was still reloading the integration

## 0.59.1

*22 oktober 2026*

**Beter**

- In het Engels nu ook de meldingen, Onderhoud, het rookalarm, aanbellen en wat er nieuw is
- Thuis helemaal in het Engels: ook Aanpassen, de favorieten, de rondleiding en de wand als niemand kijkt

*English*

**Improved**

- In English now too: the notifications, Maintenance, the smoke alarm, the doorbell and what is new
- Home entirely in English: also Customise, the favourites, the tour and the wall screen when nobody is looking

## 0.59.0

*22 oktober 2026*

**Nieuw**

- Bij Jij kies je de taal: automatisch die van je account in Home Assistant, Nederlands of English. Engels is een proef: Thuis staat er al in, de rest volgt

**Beter**

- Een schermlezer bereikt de kamers in de tekening van het huis

*English*

**New**

- In You you choose the language: automatically that of your Home Assistant account, Dutch or English. English is a trial: Home is already in it, the rest follows

**Improved**

- A screen reader can reach the rooms in the drawing of the house

## 0.58.3

*22 oktober 2026*

**Opgelost**

- Een kamer zonder regeling en zonder losse meter, zoals de badkamer, toont weer zijn temperatuur: die van de thermostaat in de kamer
- Bij een open keuken met zones staat de keuken in de tekening onder de zone Keuken en de bank onder de andere, in plaats van altijd links de keuken
- Bij Sleutel voor de assistent zie je of de integratie ook is toegevoegd, en zo niet, waar je op Toevoegen en Verzenden klikt
- Assist kent ook de zones in een kamer, zoals de zithoek en de keuken: "hoe staat het met de zithoek" komt bij de goede regeling uit

*English*

**Fixed**

- A room without control and without its own meter, such as the bathroom, shows its temperature again: that of the thermostat in the room
- With an open-plan kitchen with zones, the drawing puts the kitchen under the Kitchen zone and the sofa under the other, instead of always the kitchen on the left
- Key for the assistant shows whether the integration has also been added, and if not, where to click Add and Submit
- Assist also knows the zones in a room, such as the seating area and the kitchen: "how is the seating area doing" reaches the right control

## 0.58.2

*22 oktober 2026*

**Opgelost**

- Na een herstart van Home Assistant bleef de app hangen: het huis bleef laden, Instellingen leeg, de assistent bleef draaien
- In het lichte thema zie je weer welk woord de assistent nu uitspreekt
- De app ziet of Home Assistant de integratie geladen heeft, en vraagt niet voor niets om een herstart

*English*

**Fixed**

- After a restart of Home Assistant the app got stuck: the house kept loading, Settings stayed empty, the assistant kept spinning
- In the light theme you can see again which word the assistant is saying
- The app sees whether Home Assistant has loaded the integration, and does not ask for a restart for nothing

## 0.58.1

*22 oktober 2026*

**Beter**

- De integratie voor Assist heeft een eigen versie: een update van Smart Climate vraagt geen herstart van Home Assistant meer
- In de app staat hoe je de integratie in HACS vindt

**Opgelost**

- Een tik op een melding op je telefoon opent Smart Climate, in plaats van een 404

*English*

**Improved**

- The integration for Assist has its own version: an update of Smart Climate no longer needs a restart of Home Assistant
- The app explains how to find the integration in HACS

**Fixed**

- Tapping a notification on your phone opens Smart Climate, instead of a 404

## 0.58.0

*22 oktober 2026*

**Nieuw**

- Assist van Home Assistant vraagt Smart Climate zonder YAML: de integratie Smart Climate, via HACS of met een knop in de app
- De add-on meldt zich vanzelf aan bij Home Assistant; de zinnen en de kamers van je huis houdt hij zelf bij

*English*

**New**

- Assist in Home Assistant asks Smart Climate without YAML: the Smart Climate integration, via HACS or with a button in the app
- The add-on registers itself with Home Assistant; it keeps the sentences and the rooms of your house up to date itself

## 0.57.0

*22 oktober 2026*

**Nieuw**

- Meldingen op je telefoon via de app van Home Assistant: rook en een haperende regeling meteen, batterij en een nieuwe versie overdag
- Bij Jij kies je wat je wilt horen, naar welke telefoon, en je nachtrust; met een proefmelding

*English*

**New**

- Notifications on your phone through the Home Assistant app: smoke and a faltering control straight away, battery and a new version during the day
- In You you choose what you want to hear, on which phone, and your quiet hours; with a test notification

## 0.56.0

*21 oktober 2026*

**Nieuw**

- Vier nieuwe kaarten voor Thuis: de auto, de batterij, deze maand en de deurbel
- De auto en de thuisbatterij bij Apparaten: hoe vol, en of ze laden of het huis voeden

## 0.55.2

*21 oktober 2026*

**Beter**

- Het lichte thema ook als je telefoon of tablet ligt; alleen het scherm aan de wand blijft donker
- Bij Jij gaan Kaarten en Favorieten elk meteen naar het aanpassen

**Opgelost**

- Favorieten sprongen na een paar tellen terug naar de eerste pagina

## 0.55.1

*21 oktober 2026*

**Beter**

- De wand toont dezelfde kaarten en favorieten als je telefoon: één keer instellen
- Zes kleuren die beter uit elkaar liggen: lucht, framboos, zeegroen, violet, koper en grafiet
- In het licht een lichter huis, witte kaartjes op het huis en een lichte ring om de bewoners

**Opgelost**

- De knop Inrichten heeft zijn tekst weer in het midden

## 0.55.0

*21 oktober 2026*

**Nieuw**

- Jij, bovenaan Instellingen: je kleur, licht of donker, je Thuis en je comfort op één plek
- Op de telefoon een licht thema, of zoals je telefoon het wil
- Een eigen kleur voor het menu, de keuzes en je naam; de wand toont de kleur, kaarten en favorieten van wie het comfort heeft

**Beter**

- Het getal bij de bel is beter te lezen

## 0.54.0

*21 oktober 2026*

**Nieuw**

- Bij Wat je huis kan: wat er in Home Assistant klaar moet staan, wat er mist, en een tik naar dat scherm

## 0.53.0

*21 oktober 2026*

**Nieuw**

- Bij Meters en prijzen eigen daluren, en geen salderen voor een huis buiten Nederland
- Wasmachines, drogers en vaatwassers van LG, Samsung en Miele kunnen op zon, naast die van Bosch en Siemens

**Beter**

- Het vermogen van een elektrische bron bij Indeling telt mee voor de hoofdzekering, ook als hij niet op zon mag

## 0.52.0

*21 oktober 2026*

**Nieuw**

- Het wekwoord Hé huis zit in de add-on: herstart de openWakeWord-add-on één keer, en kies het bij de spraakassistent
- Bij Sleutel voor de assistent staat ook het adres waar Home Assistant zijn vraag stelt

**Beter**

- Een nieuwe melding, zoals een nieuwe versie, staat meteen bij de bel, op elk scherm

## 0.51.0

*21 oktober 2026*

**Nieuw**

- Bij Comfort › Voorrang een lijst Op zon: zet de droger voor of na de kamers die op zon voorkoelen of opwarmen. Comfort gaat altijd voor

## 0.50.1

*21 oktober 2026*

**Opgelost**

- Een lange titel bij Volgende, zoals "Sleutel voor de assistent", breekt op de telefoon af in plaats van dat het begin wegvalt

## 0.50.0

*21 oktober 2026*

**Nieuw**

- Op je startscherm, bij Functies › Weergave: Smart Climate als app met zijn eigen icoon, of de stappen om dat te kunnen

**Beter**

- Bij het kiezen van favorieten staan de gekozen bovenin als tegels, zoals op Thuis, en schuif je ze met een greep
- Een lamp vasthouden bij de favorieten opent op de telefoon meteen die lamp

**Opgelost**

- Een favoriet in een open ruimte noemt zijn zone in plaats van de hele ruimte
- Bij Bewoners op de telefoon staan thuis of weg en geldt nu onder de naam, niet eroverheen
- Iemand erbij: in Home Assistant wijst de QR-code naar Smart Climate in Home Assistant

## 0.49.0

*21 oktober 2026*

**Beter**

- Een lamp, scherm of beweging zie je meteen op Thuis en in de kamer, ook als je het in Home Assistant bedient
- Wie er thuis komt of weggaat, staat meteen bij de rondjes op Thuis

**Opgelost**

- Een verse installatie zei soms even "geen verbinding" terwijl die er wel was

## 0.48.1

*21 oktober 2026*

**Opgelost**

- Een nieuwe versie staat nu ook op de wand als niemand kijkt; een tik geeft wat er nieuw is en Bijwerken

## 0.48.0

*21 oktober 2026*

**Beter**

- Tabbladen openen sneller: wat niet veranderde, haalt de browser niet opnieuw op
- Op de telefoon via Tailscale gaat alles ingepakt, en het huis wordt maar één keer per verandering uitgerekend

## 0.47.1

*21 oktober 2026*

**Opgelost**

- Een kantoor, toilet of tuinhuis heet in een zin "het kantoor", niet "de kantoor"

## 0.47.0

*21 oktober 2026*

**Nieuw**

- Staat er een nieuwe versie klaar, dan zegt Meldingen het. Een tik toont wat er nieuw is, met een knop Bijwerken

## 0.46.1

*21 oktober 2026*

**Opgelost**

- Bij Comfort sleep je de temperatuur met het bolletje; een tik op de balk of ergens anders verschuift niets meer

## 0.46.0

*21 oktober 2026*

**Nieuw**

- Twaalf favorieten, vier per pagina: schuif met de vinger. Screens en het zonnescherm kunnen er ook bij, en elke lamp heeft het icoon en de naam van zijn kamer
- Rookmelders, zoals de Nest Protect: ziet er een rook, koolmonoxide of hitte, dan staat het op elk scherm, en bij Meldingen waar en wanneer. Bij Onderhoud de batterij, de laatste test en wanneer vervangen
- De helderheid van het always-on display kies je zelf, overdag en in de avondstand
- De gevel opmeten op de kaart, bij Zon en aansluiting › Aanpassen

**Beter**

- Zeg "oké, bedankt" of "dat was het" en de assistent sluit af; alleen ruis telt niet meer als vraag
- De rondjes op Thuis volgen meteen wie er thuis is

**Opgelost**

- Het beeld bij aanbellen bleef soms zwart
- De wand toonde na een tijd "401: Unauthorized"
- Het scherm bleef ’s ochtends soms gedimd
- De radiator van een zolderkamer stak door het dak

## 0.45.0

*18 oktober 2026*

**Nieuw**

- Op Thuis een rondje per bewoner: wie thuis is licht op, en wie gevolgd wordt heeft een ring. Een tik en je kiest wiens comfort geldt

**Beter**

- De grote kaart "Comfort van ..." is weg, en de wand begroet alleen wie thuis is

## 0.44.0

*18 oktober 2026*

**Nieuw**

- Het always-on display heeft een dagstand en een avondstand, elk met een schakelaar en de tijden erbij

**Beter**

- Favorieten kies je per kamer: de lampen eerst, de scènes ingeklapt eronder

**Opgelost**

- In de winter begint de dagstand nu op tijd, niet pas bij zonsopkomst
- De keuze voor de thermostaat bij Inrichten past weer

## 0.43.0

*18 oktober 2026*

**Nieuw**

- Weergave bij Functies: dit scherm, het always-on display met een schakelaar, en wanneer het scherm uitgaat
- Buiten eigen soorten en zones, zoals achtertuin, carport, border en tuinhuis
- De Nest als thermostaat van de cv-ketel; een radiator gaat daarmee aan
- Licht en screens per kamer bij Functies, met een schakelaar om er een uit de app te halen
- Een tik op Automatisch legt de standen van het huis uit

**Beter**

- Op de wand zoveel kaarten als je wilt: de kolom schuift, met alleen een greep
- De droger staat tegen de muur, met de echte eindtijd
- Meten met en de regeling staan bij Verwarmen en koelen
- Inrichten blijft staan waar je was, en voegt ook een radiator toe
- Wie je bent staat bij Bewoners; het deel Inloggen is weg
- "Van je panelen" in plaats van "van je dak", en het percentage zelf gebruikt bij Opbrengst

**Opgelost**

- De droger zei nog "draait" terwijl hij al klaar was
- Apparaten op zon zijn weer uit te zetten
- Onderhoud bij de meldingen ziet nu ook een lege batterij
- De uitleg bij "Wat doet de regeling ermee?" liep over de volgende keuze

## 0.42.0

*18 oktober 2026*

**Nieuw**

- Een scherm aan de wand stel je in vanaf elk apparaat: volledig scherm en luisteren naar "Hé huis"
- Kamers verplaats je in het inrichten met pijltjes, of door ze in het huis te slepen
- Buiten een garage en een carport, en een tuinhuis dat je in het huis aantikt
- Op de wand pijltjes per kaart en "+ Kaart", ook voor Favorieten
- De droger op het always-on scherm, en "De droger draait" op Thuis

**Beter**

- Inrichten: apparaten los van verwarmen en koelen, alles per kamer in de stap zelf, buiten één lijst, bewoners om aan te tikken
- De assistent zegt één keer dat hij het niet begrijpt, met voorbeelden, en stopt daarna bij ruis; "app" klinkt als "ep"
- Panelen precies zoals ze liggen, op beide kanten

**Opgelost**

- Het weer van vandaag gaf de zon van morgen
- Huis en knoppen vielen op een breed scherm buiten beeld; de vraagbalk op de wand liep over
- Bewegingsgolven en de airco op zolder stonden buiten het huis
- Prijzen vielen half buiten hun vak

## 0.41.0

*18 oktober 2026*

**Beter**

- Always-on alleen op het scherm aan de wand: overdag de klok, het huis en het weer, na zonsondergang gedimd
- 's Nachts en als niemand thuis is gaat het scherm uit; beweging zet het weer aan, een tik of "Hé huis" opent de app
- In te stellen hoe lang het scherm aan blijft zonder beweging: 1, 5, 15 of 30 minuten

## 0.40.0

*18 oktober 2026*

**Nieuw**

- De wand als niemand kijkt: van bedtijd tot de ochtend een gedimde klok en een rustig huis, overdag na een paar minuten de klok, het huis en het weer
- Een tik, de bewegingsmelder, de deurbel of "Hé huis" wekt de wand
- Weergave: kies eenvoudig of uitgebreid, grotere letters en minder beweging, onderaan Thuis of achter het tandwiel

## 0.39.0

*18 oktober 2026*

**Beter**

- Instellingen op de telefoon: de onderdelen van een groep staan onder elkaar, niet meer in een rij om opzij te schuiven; een onderdeel opent als eigen scherm
- Onderaan elk onderdeel Vorige en Volgende, en wat nog mist staat bovenaan
- Op de wand grotere regels, en alles past zonder scrollen; de uitleg staat achter Waarvoor is dit?

## 0.38.0

*18 oktober 2026*

**Nieuw**

- Thuis aanpassen: schuif de kaarten op je telefoon in je eigen volgorde, verberg wat je niet nodig hebt en zet het weer van morgen erbij
- Favorieten: vier scènes of lampen met één tik op Thuis
- De wand past de hoofdgebruiker aan met het potlood bovenin, voor iedereen in huis

## 0.37.0

*18 oktober 2026*

**Nieuw**

- Smart Climate staat in Home Assistant bij iedereen in de zijbalk, niet alleen bij beheerders

**Beter**

- Ook in Home Assistant stelt alleen een beheerder het huis, de energie en de functies in; een gast kijkt mee
- Bij Inloggen staat in Home Assistant wie je bent, en of je bewoner of beheerder bent

## 0.36.0

*18 oktober 2026*

**Nieuw**

- Smart Climate kan weer als losse app op je telefoon, met een eigen icoon: via een eigen poort van de add-on en Tailscale

## 0.35.0

*18 oktober 2026*

**Nieuw**

- Op de telefoon staat de Assistent op Thuis altijd in beeld, boven de tabs; de microfoon ernaast luistert meteen
- Hoe voelt het nu?, Vandaag en het apparaat dat draait staan nu ook op de telefoon

**Beter**

- Thuis op de telefoon is rustiger: de knoppen bovenin op één regel, de stand naast de begroeting en de kamers in één kaart

## 0.34.4

*18 oktober 2026*

**Beter**

- Op de telefoon ziet Smart Climate in Home Assistant er altijd uit als de app: met de statusbalk erboven, op elke pagina
- In de app van Home Assistant heeft de statusbalk de kleur van Smart Climate in plaats van grijs
- Bij wat er gevonden is in Inrichten staat waarom verwarmen en koelen geen × hebben

**Opgelost**

- Op de telefoon schuift elke pagina mee, waar je je vinger ook neerzet; in Inrichten ging dat alleen naast de kaart
- De lucht loopt op de telefoon door tot onderaan de pagina

## 0.34.3

*18 oktober 2026*

**Beter**

- Naar Home Assistant laat je in Smart Climate, met de zijbalk van Home Assistant erbij; dezelfde knop zet volledig scherm weer aan
- Op de telefoon staat die knop rechtsboven, naast het tandwiel

## 0.34.2

*18 oktober 2026*

**Opgelost**

- Volledig scherm op de telefoon is weer het hele scherm, zonder grijze balk bovenin

## 0.34.1

*17 oktober 2026*

**Opgelost**

- "Hé huis" en de microfoon werken nu ook in Home Assistant
- Volledig scherm op de telefoon laat de statusbalk en de camera vrij, en de terugknop gaat een pagina terug
- Tussen twee pagina's in Home Assistant zie je de lucht, geen zwart scherm

## 0.34.0

*17 oktober 2026*

**Nieuw**

- Inrichten: kamers samenvoegen tot één ruimte met zones, zoals keuken en zithoek
- Inrichten: per deel aan of uit wat er rond je huis is, van oprit tot tuinhuis
- Inrichten: tik op een getal op het startscherm voor de lijst, en haal weg wat er niet bij hoort
- Prijzen: eerst je soort contract, met gas en wat je vanaf 2027 voor teruglevering krijgt en betaalt

**Beter**

- Inrichten heeft overal Terug en Volgende, en Volgende bewaart wat er staat
- De stappen bovenaan zeggen wat je al nagelopen hebt en wat al klaarstond
- Panelen: ook "geen panelen", en het aantal per kant van het dak
- Een los apparaat krijgt een kamer voorgesteld uit zijn naam
- Comfort voor het hele huis laat kamers met een eigen waarde zoals ze zijn
- Bij de eerste inlog zegt "Klopt iets niet?" waar je het verandert

**Opgelost**

- "Waar staan 1 dit apparaat?" is nu "Waar staat dit apparaat?"
- Het startscherm telt Buiten niet meer als etage
- Na het terugzetten van een back-up laadt de pagina vanzelf opnieuw

## 0.33.0

*17 oktober 2026*

**Nieuw**

- Smart Climate meet zelf hoe je panelen liggen: de richting, de helling en het vermogen, uit een heldere dag. Je bevestigt het bij Inrichten of Energie
- Bij panelen op twee kanten één vraag: wanneer schijnt de zon op de voorkant?

**Beter**

- Een nieuw huis heeft meteen de zon, het weer met opbrengst en de verwachting, eerst met een schatting
- De omvormer haalt Smart Climate uit Home Assistant; die hoef je niet op te zoeken

## 0.32.1

*17 oktober 2026*

**Beter**

- Onder de kop over één kamer staat hoe warm het er is en wat het doel is, in plaats van nog eens hetzelfde
- Een back-up terugzetten in Home Assistant neemt ook de configuratie mee, met je panelen

**Opgelost**

- Vandaag op Thuis toont de hele dag, ook op de eerste dag: wat er nog niet gemeten is, komt uit Home Assistant

## 0.32.0

*17 oktober 2026*

**Nieuw**

- Volledig scherm in Home Assistant, per apparaat: zonder de zijbalk en de balken eromheen, bij Bewoners en toegang › Dit scherm
- Een knop boven de bel brengt je terug naar Home Assistant

**Opgelost**

- De muziek van de film blijft overal binnen de grens, ook bij de hardste tel

## 0.31.0

*17 oktober 2026*

**Nieuw**

- Een welkom voor een leeg huis: je huis groeit uit wat Home Assistant kent, en met één knop ga je inrichten
- Een back-up van een eerdere installatie zet je meteen in het welkom terug

**Beter**

- De add-on opent de app, niet de cijfers
- Vragen bij het inrichten alleen waar Smart Climate echt niet kan kiezen, met de namen uit Home Assistant
- Wie voor het eerst via Home Assistant opent, wordt herkend als bewoner

## 0.30.0

*17 oktober 2026*

**Nieuw**

- Een back-up van je instellingen, en weer terugzetten, bij Bewoners en toegang › Je gegevens
- Opnieuw beginnen met een leeg huis, alleen door de hoofdgebruiker en met eerst een back-up
- Het logboek voor onderzoek, zonder namen en zonder ligging, met alle apparaten en wat Smart Climate ermee doet

**Beter**

- Wie zonder persoon in Home Assistant inlogt, kijkt eerst mee als gast; de hoofdgebruiker maakt er een bewoner van
- Een gast ziet geen instellingen meer die hij toch niet kan veranderen

## 0.29.0

*17 oktober 2026*

**Nieuw**

- Praten met je stem: de wand luistert naar "Hé huis", met een laag over de pagina, een zacht tikje, en het antwoord hardop
- Na het antwoord luistert het huis nog vijf seconden, zodat je zonder "Hé huis" verder kunt praten
- Bij de Assistent een microfoonknop: tikken, praten, en het huis stopt vanzelf als je stil bent
- Bij Functies › Praten met je huis kies je de spraakassistent uit Home Assistant, en of dit scherm luistert

## 0.28.0

*17 oktober 2026*

**Nieuw**

- Bij Functies › Meldingen kies je wanneer een batterij of een airco-filter een melding geeft: onder 5, 10, 20 of 30%, of nooit
- Een scherm zoals de wand beheer je bij Bewoners: een andere naam geven, of weghalen

**Opgelost**

- Een tweede bewoner kan weer een eigen comfort kiezen, ook als er een kamer uit de regeling ging

## 0.27.1

*16 oktober 2026*

**Beter**

- Proberen bij Praten met je huis zegt hoe lang het taalmodel erover deed, en waarom het niet lukte
- Is het gratis gebruik van het taalmodel op, of heeft het het te druk, dan hoor je meteen het vaste antwoord, zonder te wachten

**Opgelost**

- De assistent wacht nu vijf seconden op het taalmodel in plaats van drie

## 0.27.0

*16 oktober 2026*

**Nieuw**

- Lampen, scènes en schermen bedien je met een zin bij de Assistent, zoals "doe het licht beneden wat zachter" of "screen dicht"
- Terwijl een scherm beweegt, stopt "Stop het screen" het scherm en "Stil" het praten; "stop" typen kan ook
- Bij Functies › Praten met je huis kies je een taalmodel uit Home Assistant: dan zegt de assistent het in eigen woorden

**Beter**

- Onder het antwoord staat wat er veranderde, zoals "40%, plafonnière, was 80%", met wat je daarna kunt doen

**Opgelost**

- Een garagedeur, poort of deur staat niet meer als scherm in de app, en gaat dus nooit met een knop open
- Bij Bewoners staan alleen nog je eigen persoon in Home Assistant en sensors om uit te kiezen, geen andere mensen

## 0.26.0

*16 oktober 2026*

**Nieuw**

- Een gast: kijkt mee, en bedient licht en screens alleen als hij thuis is; van een gast wordt niets bewaard

**Opgelost**

- Na het inloggen bij Home Assistant kom je weer echt binnen, in plaats van terug bij het inloggen
- Wie al ingelogd was, kiest bij de eerste pagina of hij hier woont of een scherm is
- Een tablet met een persoon in Home Assistant kan op het welkom "Dit is een scherm" kiezen
- Bij Bewoners staan alleen wie in de app inlogde, niet iedereen uit Home Assistant

## 0.25.0

*16 oktober 2026*

**Nieuw**

- Comfort per bewoner: wie het eerst op de lijst thuis is, bepaalt het comfort; de hoofdgebruiker staat bovenaan
- Het huis begroet je met je naam; de wand begroet wie er thuis is
- Bij Instellingen › Bewoners en toegang: de volgorde, je naam, wat je volgt en je eigen comfort
- De hele app vraagt een inlog; wie voor het eerst inlogt, kiest of hij hier woont of een scherm is

**Beter**

- Toch die van de hoofdgebruiker: het comfort terugzetten met één tik, tot er iemand thuiskomt of weggaat

## 0.24.2

*16 oktober 2026*

**Beter**

- Bij Inrichten kies je per apparaat Op temperatuur, Op zon of Kijkt mee
- Buiten: eerst wat een ruimte is, en daarna met een schakelaar of er een tuinhuis of auto bij hoort

**Opgelost**

- Lijsten schuiven weer met de vinger op de tablet, ook bij Indeling; slepen kan zijwaarts
- De zon staat in de tekening weer op zijn lijn
- Straks op Thuis en de assistent vertellen hetzelfde
- De assistent zegt ook achtergevel goed
- Een camerabeeld stopt nu altijd als je wegtikt, ook als je heel snel wegtikt

## 0.24.1

*16 oktober 2026*

**Opgelost**

- De muziek van de film kan niet meer kraken

## 0.24.0

*16 oktober 2026*

**Nieuw**

- De film is een dag in je huis: de zon komt op, zes beelden met je eigen cijfers, en muziek die opbouwt

**Beter**

- Inrichten zoals de schets: zes hoofdstukken bovenaan, knoppen naast elkaar, en de prijzen en de zekering in vakken

## 0.23.1

*16 oktober 2026*

**Beter**

- Bij Indeling krijgt een zone een soort, zoals zithoek of keuken, en die komt in de tekening
- Kamers en zones schuif je naar links of rechts

**Opgelost**

- Een screen of zonnescherm zegt alleen "zon" als de zon op zijn eigen gevel staat; kies de gevel bij Indeling
- Een bewegingsmelder heeft zijn eigen icoon, ook als hij de temperatuur meet
- De assistent zegt voorgevel met een lange e, niet als voorge-vel

## 0.23.0

*16 oktober 2026*

**Nieuw**

- Inrichten loopt nu langs alles: buiten, welke thermometer telt, de zekering, je prijzen, licht en camera's, en inloggen op de wand
- Een nieuwe film van twintig tellen, met de cijfers van je eigen huis

**Beter**

- De rondleiding komt langs alle tabbladen en een kamer

**Opgelost**

- Een sensor zonder naam in Home Assistant krijgt een leesbare naam

## 0.22.0

*16 oktober 2026*

**Nieuw**

- Het huis heeft een voordeur met de deurbel, de meterkast, de camera op de oprit, de tuin met de border en het terras

**Beter**

- Buitenunits en witgoed op ware grootte, en namen van kamers die binnen hun muren passen

**Opgelost**

- Wat je bij Comfort instelt, geldt nu ook echt; de oude helpers in Home Assistant gingen voor
- De kosten noemen je apparaten zoals in de app

## 0.21.0

*15 oktober 2026*

**Nieuw**

- Een kamer kan meedoen met de regeling van een andere kamer, zoals een slaapkamer met de airco in de kamer ernaast
- Vraag de assistent naar het weer van morgen, en wat je apparaten deze maand kostten

**Beter**

- De assistent antwoordt korter en warmer, en spreekt kilowattuur, tijden en "airco" uit zoals je ze zegt
- Vandaag: een airco die met de zon mee aan en uit gaat, is één regel

**Opgelost**

- Na een tik op Thuis praat de assistent meteen hardop
- Een kamer met een eigen regeling heeft zijn comfort weer terug
- Opbrengst: zelf gebruikt en teruggeleverd tellen precies op tot wat je panelen opwekten
- Een afgeknipte zin, een dubbel doel, en de maan die op de telefoon over de tekst viel

## 0.20.2

*15 oktober 2026*

**Opgelost**

- De assistent spreekt Nederlands: met een Nederlandse stem van Piper, of anders die van het apparaat

## 0.20.1

*15 oktober 2026*

**Nieuw**

- Beweging: een bewegingsmelder laat in de kamer en in het huis zien als hij iemand ziet

**Opgelost**

- Bewegingsmelders staan met hun batterij in de kamer

## 0.20.0

*15 oktober 2026*

**Nieuw**

- De assistent praat: je huis begroet je, leest zijn antwoord voor en vraagt of het nog iets kan doen
- De stem is Piper, in je eigen Home Assistant; de bol leeft mee en de woorden komen mee
- Nieuwe vragen: wat deed je vandaag, en hoe warm is het overal

**Beter**

- Vragen die nu ergens over gaan, met het cijfer erbij
- Zon en straks noemen wat er volgens het weer nog komt

**Opgelost**

- Onderhoud op Thuis heeft een korte, leesbare tekst

## 0.19.2

*15 oktober 2026*

**Opgelost**

- Apparaten vindt ook een kWh-meter die niet aan de airco zelf hangt

## 0.19.1

*15 oktober 2026*

**Nieuw**

- Thuis begroet je: goedemorgen, goedemiddag of goedenavond

**Beter**

- Onderhoud bovenin als een sleutel; een tik laat zien wat er te doen is
- Het getal bij de bel verdwijnt als je de meldingen hebt gezien
- De vraagbalk staat alleen onder het huis; de kaarten rechts krijgen meer ruimte

## 0.19.0

*15 oktober 2026*

**Nieuw**

- Apparaten laat per apparaat zien wat het nu doet en vraagt, en wat het vandaag op eigen zon deed

**Beter**

- Wat nu iets doet, staat bovenaan
- De grafiek van de dag staat alleen nog bij Vandaag

## 0.18.1

*15 oktober 2026*

**Beter**

- Een schakelaar of sensor met een batterij staat bij de kamer, en een melding brengt je erheen

**Opgelost**

- Vandaag toont de temperatuur van elke kamer met een regeling, niet maar twee

## 0.18.0

*15 oktober 2026*

**Nieuw**

- De rondleiding: zeven stops door de app, met je eigen huis, en daarna het filmpje nog eens als je wilt

**Beter**

- Het vraagteken op Thuis start de nieuwe rondleiding

## 0.17.0

*15 oktober 2026*

**Nieuw**

- Het filmpje: hoe je huis leert, in een minuut, met je eigen huis en je eigen cijfers

**Beter**

- Gewone woorden: verwarmen

**Opgelost**

- Gewone kamernamen krijgen weer "de", zoals "de badkamer"

## 0.16.0

*15 oktober 2026*

**Nieuw**

- Inrichten op één pagina: links je huis dat meegroeit, rechts één vraag per stap

**Beter**

- Wat Home Assistant al weet, staat klaar; jij kijkt of het klopt
- Overslaan kan altijd; bij Klaar staat wat nog openstaat

## 0.15.1

*15 oktober 2026*

**Opgelost**

- Bij Meet met staat een gewone naam, ook voor een sensor die het huis verder niet toont

## 0.15.0

*15 oktober 2026*

**Nieuw**

- De regeling per kamer in de app: bij Indeling kies je per apparaat of het de kamer op temperatuur houdt, op zon helpt of alleen kijkt
- Een airco of thermostaat uit Home Assistant doet meteen mee, zonder herstart
- Bij Regeling per kamer wat er regelt, en welke kamers nog niet meedoen

**Beter**

- Bij Verwarmen en koelen staat bovenaan waarmee de kamer meet

## 0.14.2

*15 oktober 2026*

**Beter**

- Een andere sensor bij Meten met telt meteen, zonder herstart

**Opgelost**

- Meten met de airco of de thermostaat zelf telde niet mee: de kamer toont nu het gemiddelde

## 0.14.1

*15 oktober 2026*

**Beter**

- Elke melding is weg te halen met het kruisje
- Een oude melding is weer aan te tikken: een versie toont opnieuw wat er nieuw was
- In de instellingen alleen nog een bolletje waar iets ontbreekt

**Opgelost**

- Onderhoud toont geen groen vinkje meer als een batterij bijna leeg is

## 0.14.0

*15 oktober 2026*

**Nieuw**

- Verwacht naast echt: bij Gisteren hoeveel de panelen opwekten naast wat de dag ervoor werd verwacht
- Zo klopte de verwachting: de afgelopen twee weken per dag naast elkaar
- Bij Opbrengst verwacht naast opgewekt, per dag, week, maand en jaar

**Beter**

- Vandaag en Thuis zetten het opgewekte naast de verwachting
- Het warmste moment staat niet meer over de naam van de kamer

## 0.13.0

*15 oktober 2026*

**Nieuw**

- Meldingen: een bel in het menu, met een getal als er iets aandacht vraagt
- Een melding als iets nieuws in Home Assistant staat, iets niet meer reageert, een batterij of filter bijna op is, of de slimme meter niets meer levert
- Onderhoud: alle batterijen en filters, altijd te bekijken
- Na een update één keer: wat is er nieuw

**Beter**

- Wat vanzelf weer goed komt, schuift naar Eerder
- Op de telefoon staat de stand bovenaan alleen als die niet automatisch is

**Opgelost**

- Op de telefoon liep de kop van Thuis en een lange batterijmelding buiten het scherm

## 0.12.0

*15 oktober 2026*

**Nieuw**

- Voorrang bij koelen en bij verwarmen apart, met een voorstel om mee te beginnen
- Hoe voelt het: na een tik meteen een antwoord, en na een paar keer hetzelfde een voorstel voor Comfort
- Wat het huis leerde: elke tik als een stip op de temperatuur van toen

**Beter**

- Hoe voelt het werkt zonder inlog, voor elke kamer, ook op de kamerpagina

## 0.11.2

*15 oktober 2026*

**Opgelost**

- Een app die open bleef staan, liet na een update nog de oude versie zien; nu laadt hij vanzelf opnieuw

## 0.11.1

*15 oktober 2026*

**Beter**

- Bij Versie staat alleen de nieuwste open, de rest ingeklapt, verdeeld in nieuw, beter en opgelost

## 0.11.0

*15 oktober 2026*

**Nieuw**

- Per kamer kies je hoeveel verder het op zon mag, en of koelen ook van het net mag
- Afwezig en vakantie hebben een eigen deel, per kamer

**Beter**

- Bij Comfort per dagdeel een rustige regel voor verwarmen en voor koelen; een tik zegt wanneer het aan- en uitgaat
- Op de balk het gele stuk: waar het op zon naartoe mag

## 0.10.1

*15 oktober 2026*

**Beter**

- Zoeken vindt ook je kamers en je apparaten

**Opgelost**

- Zoeken bij Instellingen vond meervoud en een deel van een woord niet, zoals "batterij"

## 0.10.0

*15 oktober 2026*

**Nieuw**

- Bij Indeling per kamer wat er verwarmt en koelt: radiator, vloerverwarming, infraroodpaneel, kachel of airco
- Een elektrische bron met een vermogen mag opwarmen op zon
- Haal er meer uit: de drie beste ideeën voor je huis

**Beter**

- Wat Home Assistant al weet, staat er al; een thermostaat vraagt wat eraan hangt
- Wat je huis kan zegt in welke kamers iets werkt

## 0.9.0

*14 oktober 2026*

**Nieuw**

- Een versienummer, en deze lijst met wat er nieuw is
- Alle batterijen en filters zijn altijd te bekijken, ook als niets bijna leeg is

**Beter**

- Elke kamer heet overal zoals in Indeling, ook in de zinnen van het huis
- Bij Comfort per dagdeel een schakelaar voor verwarmen en voor koelen
- De etages naast elkaar van beneden naar boven, onder elkaar zoals het huis staat

**Opgelost**

- De airco in de tekening was te groot en hing voor het raam
