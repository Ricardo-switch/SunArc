# Zo staat het nu

Het [besluitenlog](DECISIONS.md) is een geschiedenis: nieuwste onderaan, met wat
afviel en wat het kostte. Dit is de doorsnede: per onderwerp hoe het nu werkt,
in een paar regels, met de besluiten erbij. Wie het waarom zoekt, klikt door.

*Bijhouden:* verandert een besluit iets hieraan, pas dan ook deze pagina aan en
draai `npm run decisions:index` in `backend/`. Die zet de links onderaan. Een
test eist dat elk besluit dat nog geldt hier genoemd wordt, en dat elke
verwijzing bestaat.

*Stand: 24 december 2026.*

## Waar het project staat

- **Sinds 12 november: geen nieuwe functies tot januari** ([310]). Eerst
  één plek per onderwerp: de instellingen worden vier groepen, een apparaat
  stel je in op zijn eigen kaart, en op Thuis staat altijd wat SunArc doet:
  sinds 0.188.0 een vaste strook met wat het anders zou doen of waar het op
  wacht, en een blad per kamer; de kop zegt alleen wat echt gebeurt ([313]).
  Wat niet klopt, staat sinds 0.189.0 in de bel met een knop, in plaats van
  alleen in het logboek: een keuze die niet is overgenomen, iets dat mislukte,
  de weersverwachting die wegblijft ([314]). De boiler staat sinds 0.190.0 in
  de tekening met zijn temperatuur, zijn doel en zijn stroom, ook zonder kamer
  ([315]). De woorden zijn gekozen, één per ding: SunArc doet en je huis is het
  gebouw, een apparaat houdt op temperatuur, helpt op zon of doet niet mee, en
  zelf bedienen heet met de hand ([316]). Doorvoeren volgt per scherm.
  Sinds 0.192.0 staat per kamer in één blad bij Klimaat (eerst Comfort) hoe
  warm en wat ervoor zorgt, met Helpen bij de cv; Kamers en indeling is weg,
  het gebouw staat bij Je huis ([317]).
  Sinds 0.193.0 stel je een apparaat in op zijn kaart: waar het staat, op zon
  en met de hand in zijn blad; Regeling is weg ([318]). Sinds 0.194.0 ook de
  auto, de laadpaal en de thuisaccu; Energie houdt panelen, aansluiting, meters,
  prijzen en verwarming. Sinds 0.195.0 maakt Toevoegen een gevonden apparaat
  meteen klaar, met Verbergen in plaats van Dit is geen apparaat. Sinds
  0.196.0 kan een airco met de hand ook drogen of ventileren, en het tuinhuis
  verwarmen met de kachel die je kiest ([319]). Sinds 0.197.0 is een zone een
  deel van de kamer: ingesprongen in de lijst, en wat ervoor zorgt per zone
  ([320]). Sinds 0.198.0 staat Instellingen in vier tegels (Je huis, Klimaat,
  Energie, App en bewoners), met de stand als één regel bovenin ([321]);
  sinds 0.309.2 zegt elke knop daar wat er achter zit: Je gegevens en Versie
  apart, Te doen bij Extra's, de koppeling met Home Assistant altijd te vinden
  ([407]). Sinds 0.310.0 toont de beta een label beta bij het logo en het
  versienummer, en is de pakketcamera van een deurbel een eigen camera ([408]).
  Sinds 0.311.0 staan je meldingen in het blad Meld een probleem, met Werkt nu dat
  het issue laat sluiten, reacties van GitHub en op de telefoon een knop naast de bel ([409]).
  Sinds 0.312.0 staat de zon op Thuis pas in de tekening als hij op is, valt zijn licht op de kant
  van het huis die in de zon ligt, en blijft de boog op de telefoon onder de kop ([410]).
  Sinds 0.313.0 krijgen veel kamers op Vandaag op de wand korte rijen zonder dat teksten in elkaar
  lopen ([411]), en vindt SunArc Samsung-witgoed via LocalThings ([412]).
  Sinds 0.313.1 volgt een open blad van witgoed de machine ([413]).
  Sinds 0.314.0 is een screen overal een screen, staat de schuif van een zakkend doek rechtop, en heeft Vandaag een
  ladder met graden en de afname per uur ([414]).
  Sinds 0.315.0 start elk witgoed zoals zijn koppeling het wil, nooit met Diagnose starten, en noemt de kaart de knop
  van het merk ([415]).
  Sinds 0.316.0 zegt witgoed in een huis zonder panelen op tijd in plaats van op zon, en is de kaart van een machine
  die nog niet in de lijst staat niet meer leeg ([416]).
  Sinds 0.317.0 rekent vooruit kijken met het hoofdapparaat, zoals de regeling, leert de cv uit de ochtenden in het
  voorverwarmen, zegt Koelen van het net meteen boven welke temperatuur, en staat een mislukte opslag bij de knop ([417]).
  Sinds 0.318.0 licht de tab Morgen op vanaf middernacht, staat de zon op de telefoon in de kop, blijft Hoe weet SunArc
  dit open en zegt de uitleg bij een kamer tussen verwarmde kamers waarom hij bijna niet zakt ([418]).
  Sinds 0.319.0 komt een melding ook via de GitHub-app op de telefoon met meldcode en versie aan, breekt de titel af
  bij een heel woord, en volgt een melding het kanaal van wie meldde ([419]).
  Sinds 0.320.0 opent de kaart van de droger op Thuis zijn blad bij Witgoed, liggen de panelen op het dak van het
  kleine huis op Vandaag en staat buiten eronder ([420]).
  Sinds 0.321.0 telt Sluipverbruik het laadvermogen van de laadpaal per nacht zelf af: een nacht waarin de auto laadde,
  vraagt niets en meldt niets ([421]).
  Sinds 0.322.0 is een Eufy-camera live als videostroom, tellen persoon, dier en voertuig van Eufy als melder, en
  heeft Toevoegen ook Zonwering, Camera's en Sensoren ([422]).
  Sinds 0.323.0, na het derde proefhuis: de tuin op Thuis is op schaal ([423]), het voorbeeldhuis is af ([424]), er is
  weer in elk huis en CO2 per kamer ([425]), er kunnen meer deurbellen zijn en de bel kan klinken ([426]), de rondleiding
  komt één keer per persoon ([427]), Energie zegt in een nieuw huis wat er nog komt ([428]), elke tijd kies je met
  dezelfde schuif ([429]) en je huis teken je stap voor stap, ook zonder apparaten ([430]).
  Sinds 0.324.0 heeft de telefoon een menu: een zijbalk vanaf links, met de knop of een veeg naar rechts ([431]).
  Ook in 0.324.0 verwarm je een tuinhuis, tuinkamer, schuur of garage met een eigen eind of Klaar om, en staat die op
  Vandaag onder Buiten ([432]). Sinds 0.332.0 staat erbij wat het vraagt, en waarschuwt of wacht SunArc als de hoofdzekering
  het er niet bij kan hebben ([450]).
  Sinds 0.325.0 zegt Wie woont hier van elk profiel of het een bewoner, een scherm of een gast is, en wat dat doet op de
  telefoon en de wand ([433]). Een verkeerd verstane zin verbeter je met een tik, en verstond de assistent alleen de ruimte
  niet, dan vraagt hij welke ([434]).
  Sinds 0.325.1 staat de datum ook op de telefoon bij de klok, en opent een tik op de klok je dag: de week, de zon, en
  een kleine kalender van twee weken met afval, afspraken en herinneringen ([435]).
  Sinds 0.326.0 leg je bij Je huis een foto van je plattegrond onder je tekening, en trek je de kamers over ([436]). De
  assistent neemt de lamp in de kamer die je noemt, en vraagt welke als er meer zo heten ([437]).
  Sinds 0.327.0 kies je het geluid van de bel in het blad met meldingen, ook op de telefoon ([440]), en gaat een
  thermostaat met een eigen schema, zoals Tado, na de hand terug naar dat schema ([439]).
  Sinds 0.328.0 staat SunArc met een eigen icoon op je telefoon via het adres van Home Assistant, en gaat iemand
  toevoegen in vier stappen ([441]).
  Een straal van de waaier bij Wat je huis kan kies je met een tik in die richting, ook op de telefoon ([442]).
  Sinds 0.329.0 zegt de bel het als SunArc Link ontbreekt, met een blad om hem toe te voegen; hij heeft een eigen logo, en
  zijn versie staat bij Versie ([443]).
- Sinds 0.330.0 is de handleiding een eigen pagina, met een stuk over elk onderwerp van de app. Meld een probleem laat
  terwijl je typt het stuk zien dat past. De zijbalk op de tablet toont ingeklapt alleen iconen en schuift open, Praten met
  je huis gaat in stappen, en een apparaat kan een eigen naam krijgen. Vandaag noemt de soort verwarming, en het dak in de
  tekening volgt de buitenmuren ([444]).
  Sinds 0.331.0 past de assistent geplande taken aan met een zin, kijkt hij terug met een reden, kent hij de hele handleiding
  en zichzelf, en bewaakt een vast examen dat in beide talen, meekijkend en zelf regelend ([445]).
  Sinds 0.331.1 maakt een zin die een geplande taak wil aanpassen nooit meer een nieuwe taak, en tonen Te doen, Vandaag en de
  assistent hetzelfde eind voor een ruimte buiten. De assistent zegt het nu ook als een vraag niet over het huis gaat, en alle
  vragen uit de eerste meting staan in het examen. Sinds 0.331.2 haalt een zin een geplande taak ook weg, gaat doorvragen over
  wat het laatste antwoord noemde, en zet een zin over weghalen of stoppen nooit iets aan.
  Sinds 0.332.0 kan een bewoner SunArc per kamer laten regelen bij Klimaat › Automatisch regelen, met een vangnet in Home Assistant
  (integratie 2.3.0). Alles staat uit tot iemand het aanzet. Extra warm zet een kamer op vaste tijden warmer ([451]).
  Het heet Automatisch regelen en staat voorop bij Klimaat. Een andere regeling kent SunArc niet meer ([452]).
  Een thermostaat die uit staat, telt niet als een brandende cv, ook als hij dat blijft melden ([453]).
  Van een airco kent SunArc wat hij hoogstens en meestal vraagt, en hoeveel hoger hij bij verwarmen moet staan ([454]).
  Sinds 0.334.0 doet bij voorverwarmen alleen de cv het werk, tenzij je per kamer de airco erbij kiest. Dagdelen beginnen ook op
  het halve uur, staan bij Klimaat boven de kamers, en een bijgestelde kamer geef je daar terug met Weer automatisch ([457]).
  Het blad Wat SunArc doet op Thuis begint met Automatisch regelen, met per kamer wat er nog nodig is ([455]).
  Sinds 0.334.0 lukt koppelen ook bij een nieuwe installatie, en noemt het vangnet de kamers zoals in de app ([456]).
  Sinds 0.199.0 is Wat je huis kan de ene standpagina: de waaier, wat er
  nog bij kan, eerst dit, elke functie met zijn stand en de weg naar zelf
  regelen; Hoe ver je huis is verwijst ernaar ([322]).
  Sinds 0.200.0 is Inrichten zeven stappen, elk een voorstel met Klopt dit?;
  de standpagina biedt Inrichten aan, niet meer Instellingen ([323]).
  Sinds 0.201.0 is buiten een eigen tekening in Je huis: het erf met het huis
  als vast vak, de gebouwen van de kaart en de delen van de tuin ([324]).
  Sinds 0.202.0 is er hulp op de plek: vraagtekens met stukjes handleiding,
  Ik snap iets niet bij melden, en de assistent antwoordt eruit ([325]).
  Sinds 0.203.0 is stap 3 af: één telling voor hoe ver je huis is, de wand
  past ook met een groot huis, de pagina Functies heet Licht, camera's en
  weer, en de assistent kent de laadpaal en de boiler ([326]).
  Sinds 0.204.0 staat de kaart alleen bij Je huis › Vorm, met de dakvorm en
  de nok; Zonnepanelen (eerst Daken en panelen) bij Energie legt de panelen
  op dat dak, met de straat onder; zonder kaart is de getekende buitenkant
  het dak ([327]). Sinds 0.205.0 voeg je een auto, laadpaal of thuisaccu
  alleen bij Toevoegen toe; op de kaart staat Verbergen ([328]). Sinds
  0.206.0 vragen Energie en Inrichten de zekering en het contract met
  hetzelfde deel (eerst de soort), en opent Aanpassen bij Inrichten Je huis
  met een balk terug ([329]). Sinds 0.207.0 staan dit scherm, het always-on
  display, Scherm uit en Op je startscherm bij Jij ([330]); sinds 0.208.0
  zijn always-on en scherm uit per bewoner ([331]). Sinds 0.209.0 heeft Je
  huis een tab Dak, met de dakvorm en de dakkapel ([332]). Sinds 0.220.0
  tekent het huis zoals getekend radiatoren (met de knop eraan, of vanzelf
  onder het raam), de buitenunit als eigen bolletje en dakramen ([333]).
  Sinds 0.240.0 praat de app niet meer over salderen, behalve bij gegevens
  van 2026 en eerder; het land komt uit Home Assistant ([334]).
  Sinds 0.229.0 zeg je bij Sluipverbruik per nacht wat er draaide, en vraagt
  SunArc bij een nacht die erop lijkt "Weer de pc?" ([335]).
  Sinds 0.230.0 staat De motor achter zeven tikken op de versie bij Over deze
  app: wat SunArc meet, verdeelt en besluit, nu en elk kwartier van vandaag; sinds
  0.231.0 ook wat hij geleerd heeft en hoe vaak hij het met de oude regeling eens
  is ([337]). Sinds 0.232.0 is de oude schaduwpagina weg (met Tailwind) en opent
  elke installatie op Thuis; de winterdagen tellen alleen nog in het huis met een
  oude regeling ernaast ([312]).
  Sinds 0.244.0 zegt alles hetzelfde over regelen: SunArc kijkt mee en leert je
  huis kennen, en weet het genoeg, dan kies jij per kamer of het mag regelen.
  Het voorbeeldhuis is een nieuw huis, en de assistent kent de vragen over
  regelen, wat er mist en de prijs van nu ([347]). Sinds 0.244.1 volgen de
  handleiding en de README's de vier groepen, is Inrichten overal zeven stappen
  van zo'n vijf minuten, en noemt `SECURITY.md` alle deuren uit de code, met een
  test die ze gelijk houdt ([348]).
  Sinds 0.245.0 laadt Thuis zonder getekend huis de tekenaar niet steeds
  opnieuw, en kapt de strook niet meer af.
  Op de telefoon staat één vraagteken, is Apparaten per soort dicht, en zijn
  de kleine knoppen en de staven makkelijker te raken. Een huis zonder panelen
  ziet geen zonknoppen ([349]).
  Sinds 0.246.0 heet elke pagina zoals de regel ernaartoe (Licht, camera's en
  weer heet Extra's), staat de soort verwarming bij Klimaat, heet wie een kamer
  regelt een thermostaat, en is het percentage in de waaier het ene getal voor
  hoe ver je huis is. Inrichten heeft geen losse schermen meer, en een test
  bewaakt de toon ([350]).
  Sinds 0.249.0 opent Aanpassen in Inrichten de pagina waar het later ook
  staat, met de balk terug; alleen Wat elk apparaat kan is nog een eigen deel.
  Elke tekst staat één keer per taal, 4.499 in plaats van 5.336 ([352]).
  Sinds 0.250.0 staan ook de zinnen van de assistent, het bedienen, laden en
  Te doen in de taalbestanden van de dienst; een test bewaakt dat ([353]).
  Sinds 0.256.3 tekent Je huis een vliering met een dicht dak, komt de goot van
  het hoofddak en kan de voorkant uit de straat van het adres komen ([362]).
  Sinds 0.257.0 komt de woningsoort uit de dakhoogtes van de 3D-kaart (een
  garage is geen buurmuur), is het huis het hoge deel van het pand, en staan een
  garage en uitbouw er los naast ([362]).
  Sinds 0.258.0 volgen de kamers Home Assistant: nieuw met iets erin komt erbij,
  weg en leeg verdwijnt, anders een vraag. Een kamer is te verbergen, weg te
  halen en te verplaatsen, nooit een die bij de verwarming hoort ([362]).
  Sinds 0.259.0 kies je bij Dak een zolder, een vliering of niets onder het
  dak, met het huis van opzij; de hoogte per etage volgt die keuze ([362]).
  Sinds 0.260.0 komt het erf uit het kadaster als het perceel recht langs het
  huis ligt; een getekend erf verandert alleen na een keuze ([362]).
  Sinds 0.261.0 is een overkapping een eigen plek buiten met een dak op palen,
  ook in 3D, en bewaart de add-on weer wat de kaarten vinden ([362]).
  Sinds 0.261.1 stopt tot dagdeel als het volgende dagdeel begint ([235]),
  ziet SunArc beta zijn eigen updates ([171]) en kent de add-on alle talen
  ([362]).
  Sinds 0.262.0 kan een getekend huis dat gedraaid staat alsnog draaien, met
  alles wat getekend is, en komt een schuurtje van de kaart erbij ([362]).
  Sinds 0.263.0 staat witgoed ook in het huis als het niet op zon staat, met
  een kamer of verborgen ([318]), en telt een machine in een Engels Home
  Assistant één keer ([361]).
  Sinds 0.266.0 gaat in Je huis niets meer verloren: elke bron van de vorm
  wordt apart bewaard met zijn tekening, vóór een grote wijziging komt een
  versie, en niets herstelt zich stil ([365]).
  Sinds 0.267.0 kies je de straat altijd zelf, deel je een muur (ook een deel
  of de voorkant) met de buren, geef je een gebouw een andere soort, en toont
  Thuis ook een half getekend huis met de kamers zonder vak ([365]).
  Sinds 0.267.1 krijgt een uitbouw op een hogere etage een stippelrand, en
  vraagt Je huis de muren tegen de buren nog één keer als ze gekozen zijn
  zonder bekende voorkant; op Thuis past de auto ook op een korte oprit en
  krijgt een bijkeuken geen keukenblok ([365]).
  Sinds 0.274.3 volgt de soort van een vak met een eigen naam uit die naam,
  zodat Thuis een badkamer of slaapkamer niet meer dicht tekent ([365]).
  Sinds 0.268.0 sleep je de laadpaal in Je huis naar zijn plek, en staat hij
  daar op Thuis ([366]).
  Sinds 0.269.0 werkt met de hand in twee richtingen: zelf aan het apparaat
  telt ook, terug op wat SunArc zou kiezen is weer automatisch, en Terug naar
  je regeling heft elke vorm op ([367]). In 0.269.1 noemt de zin de tijd van
  de laatste bijstelling en is de melding na terug meteen weg.
  Sinds 0.270.0 zet je in Je huis een bewaarde versie terug, begin je opnieuw
  met een deel van je huis, en probeer je de kaart opnieuw naast je huis van
  nu, per verschil houden of overnemen ([368]). In 0.270.1 laat de proef geen
  stuk van een getekend huis wegvallen, en is het kleinste vak 30 cm (de
  meterkast).
  Sinds 0.271.0 heeft Je huis de tabs Vorm, Dak, Etages en kamers, Erf en
  Apparaten, met de knop Bekijken, en wisselt een tik nooit van tab ([369]).
  Sinds 0.272.0 kies je in Je huis hoe je begint: van de kaart, zelf tekenen of
  het Standaardhuis; Thuis toont het standaardhuis alleen bij die keuze ([370]).
  Sinds 0.274.2 komt het getekende huis na een update vanzelf terug ([370]).
  Sinds 0.273.0 kan een gebouw een serre zijn, is een buurmuur ook gedeeld en
  koud, en gaat een strook op als je de muur ertegenaan sleept ([371]).
  Sinds 0.275.0 is een serre op Thuis van glas, met spijlen en een glazen
  dak ([371]).
  Sinds 0.274.0 maak je zelf zones, zet je een gebouw erbij zonder kaart en stel
  je de hoogte per etage in ([372]).
  Sinds 0.280.8 neemt een gebied uit Home Assistant als zone zijn apparaten mee,
  en haal je een zelf gemaakte zone weer weg ([372]).
  Sinds 0.280.9 kan de grens tussen twee kamers open: zones van één ruimte zonder
  muur, ook met een uitbouw ([372]).
  Sinds 0.281.0 werkt Weghalen bij Vorm altijd, ook bij een geschat gebouw; liggen
  er panelen op, dan vraagt de app waar ze liggen. Bestaat niet meer, Weggehaald,
  de soort-knoppen en de min en plus bij de maat zijn weg ([373]).
  Sinds 0.282.0 is Vorm alleen de buitenkant, met een stippellijn waar het dak
  lager wordt; het dak en de hoogte kies je per deel bij Dak, wat erin zit noem je
  bij Etages en kamers (Garage maakt het deel een garage) en een los gebouw bij
  Erf. Wat eerder bij Vorm een naam had, vraagt één keer om opnieuw noemen ([374]).
  Sinds 0.283.0 noemt de kaart niets meer: een laag deel heet Laag deel, een los
  gebouw Wat is dit? tot je kiest, en losse stukjes op het erf horen bij hun buur ([375]).
  Sinds 0.284.0 kan een serre of berging op het erf deel van het huis worden, staat een
  buitenunit ook op een plat dak of aan de muur, en staat de lampsoort bij elke lamp ([376]).
  Sinds 0.286.0 heeft een serre op Thuis een glazen dak, dichte zijkanten en glazen deuren voorin, en
  krijgt een schuur bij Erf een dak naar keuze ([378]).
  Sinds 0.301.0 vraagt Vorm eerst de straat en dan de buren, gaat een nieuw vak tot tegen de muur, schuift een
  binnenmuur per stuk (met Hele muur), gaan de etages erboven mee met een buitenmuur, kan een plat stuk van de kaart
  een uitbouw zijn met een eigen diepte, en kies je bij een trap wat eronder zit ([399]).
  Sinds 0.302.0 vraagt Vorm na een buitenmuur binnen de kaart of het dak daar uitsteekt; zo niet, dan wordt het dak korter ([400]).
  Sinds 0.303.0 volgt het huis op het erf een korter dak, is een uitbouw zo diep als de kaart plus het overstek, en heeft hij op Thuis een plat dak ([400]).
  Sinds 0.275.4 ligt een garage, schuur of carport die buiten hoort als vast
  vak met zijn naam op het erf, kies je bij Vorm of hij binnen of buiten hoort,
  heet de tuin Achtertuin bij een voortuin en kan er nog een overkapping bij
  ([362]). Een serre komt nu ook echt als glas op Thuis aan ([371]).
  Sinds 0.275.6 kan een uitbouw zo hoog zijn als het huis: een vleugel met het
  dak van het huis dwars erop, aangesloten, ook op Thuis ([371]).
  Sinds 0.275.8 laadt Thuis bij een getekend huis nooit meer het standaardhuis,
  ook niet even bij een fout ([370]).
  Sinds 0.276.0 kies je bovenaan Je huis hoe je begint, heeft het
  Standaardhuis alleen Huis, Etages en kamers en Apparaten, ga je naar Zelf
  tekenen met een kopie van de kaartvorm, een leeg vel of je eerdere tekening,
  en blijft wat nieuw is bewaard als een oudere versie de indeling bewaarde
  ([370]).
  Sinds 0.277.0 staat het gekozen huis ook bij de assistent, in Inrichten, in
  de film en bij Zonnepanelen, met de letters op het getekende dak ([370]).
  Sinds 0.278.0 toont de tab Huis bij het Standaardhuis het huis van voren,
  met de soort woning, het dak en wat rond het huis staat in het blad ([370]).
  Sinds 0.279.0 is de erfgrens een eigen lijn die je met een vinger sleept,
  ook tot een L-vorm; een andere grens wist niets ([362]).
  Sinds 0.280.0 heeft een vleugel ook bij Zonnepanelen het dak van het huis,
  wist bewaren daar niets meer van Je huis, en draait een vleugel mee ([371]).
  In 0.274.1 staat Uitloggen weer op Bewoners, bij jezelf ([227]).
  Tot januari gaat er niets meer naar de testers (0.178.2 was de laatste); de
  nieuwe versie komt rond 10 januari, los van de overstap van de regeling, en
  beta bevriest op 31 december ([347]). Daarna hooguit één versie per week.
  Melden staat tot januari op pauze in de add-on.
- **De naam is SunArc** (sinds 31 oktober 2026; eerst Smart Climate): de zon
  op de horizon met stralen in mint, ijs en violet. Wat je ziet heet zo; de
  technische namen bleven ([222]). Het logo staat naast de klok en opent Over
  deze app ([232]); op het always-on display van de wand staat het sinds
  0.106.1 klein rechtsboven, zodat de klok alleen staat.
- **Nu: meekijken.** SunArc draait op de NAS naast de oude YAML-regeling,
  beslist elke ronde en legt vast wat hij zou doen. Screens schakelt hij niet, en
  klimaat alleen in een kamer die een bewoner aanzette ([15], [28], [73], [451]). Met `HEMS_DEUREN=1` kan de NAS alles wat de
  add-on kan ([309]); de add-on op de Pi gaat dan uit.
- **Ernaast, nu al:** C, kamers en zones, en de app (F) groeien in de
  proefomgeving ([96], [94]). B wordt na de winter bewezen, dus dat werk gaat niet
  verloren.
- **Daarna, in deze volgorde:** B echt schakelen, pas bij 30 winterdagen en
  100% functiedekking ([64]), met een bewijsrapport; E tarieven en prognoses;
  D het thermisch model ([46]); de app af ([71]); G de assistent ([44]); H een
  product voor meer huizen ([34]). De dertig winterdagen beginnen op 1
  december; voor B wordt pas gebouwd na de analyse, in januari ([310]). De enige
  uitzondering is het vangnet voor als SunArc uitvalt ([363]). SunArc
  rekent sinds 0.264.0 uit wat er dan terug moet en geeft het teken van leven.
  De integratie kijkt sinds 0.265.0 mee (2.1.0) en bewaart wat ze zou doen. Tot
  de overstap schakelt het vangnet niets.
- **De wintertest is van dit huis** ([312]): hij toetst de regeling één keer
  tegen de oude regeling. Een nieuw huis wacht geen dertig winterdagen: per
  kamer leert SunArc een paar dagen, kijkt mee, en regelt zodra de bewoner dat
  aanzet. De analyse in januari levert naast het bewijs een basis voor elk
  huis (bewezen regels, veilige instellingen, beginwaarden), die de app
  bijstelt met wat hij in het huis zelf meet.
- **De app is af** (21 oktober 2026): nu opruimen, sneller maken, apparaten
  op zon in de voorrang, en wat nog op dit huis leunt een instelling maken. Nog
  te bouwen: een lichte versie met een kleur per bewoner, vier kaarten voor
  Thuis, meldingen op de telefoon en een eigen koppeling voor Assist (alle
  vier staan er, [181] tot en met [184]). Talen: de app, wat de dienst zelf
  zegt en de assistent staan ook in het Engels, en Automatisch kiest het bij
  een Engels account ([185]; stand in `backend/tools/omzetten/LEESMIJ.md`).
  Dan Duits ([172]). Sneller: scripts met een stempel bewaart de
  browser, buiten Ingress gaat alles ingepakt, en het huis wordt één keer per
  verandering uitgerekend ([173]). Het huis en wie er thuis is komen live: de
  dienst zegt het als er iets veranderde ([174]). Op je startscherm met het
  eigen icoon, en de favorieten met hun zone en een greep ([175]). Het wekwoord
  gaat mee in de add-on, Assist vindt de add-on zonder NAS-adres, en meldingen
  komen live ([177]). Eigen daluren en geen salderen voor een huis buiten
  Nederland, LG, Samsung en Miele op zon, en het typeplaatje voor de
  hoofdzekering ([178]). Witgoed herkent SunArc in elke taal ([361]). Wat je huis kan zegt wat er in Home Assistant klaar
  moet staan, met een tik naar dat scherm ([179]); sinds [246] per functie en
  per niveau bij Klaarzetten, met stappen die zichzelf afvinken en een wand die
  zelf meldt hoe Fully staat. Eén iconenset, duotoon, voor de hele app ([247]).
  Een profiel per bewoner,
  met een licht thema op de telefoon en een eigen kleur ([181]).
- **Wat het huis verandert:** eind 2026 drie fasen van 25 A in plaats van één
  van 35 A ([78]); deze winter de ventilatie, een breukpunt voor het thermisch
  model. Open vragen staan in
  [Wat nog een besluit wacht](DECISIONS.md#wat-nog-een-besluit-wacht).

## Visie en principes

- **Waarom opnieuw:** de YAML-regeling werkte grotendeels, maar was niet na te
  gaan ([1]). Een fout faalt daarom luid; alleen de failsafe valt terug ([7]).
- **De schaduw blijft,** ook na de overstap: elk nieuw huis begint met
  meekijken ([28]), en doorloopt leren, meekijken en regelen, met de bewoner
  vanaf dag één ([73]).
- **Twee applicaties:** het instrumentenpaneel en de bewonersapp ([29]). De
  schetsen in `design/app2/` (ontwerp 2) zijn de maatstaf voor de app, en de
  schets is de code: de app gebruikt dezelfde tekenmotor voor het huis ([71],
  [104]). Een keuze uit een paar is één balk, aan of uit is een schakelaar, en
  een bubbel blijft voor wat mist ([228]). De gewone onderdelen zijn sinds 0.234.0
  overal dezelfde bouwsteen, één keer in `basis.css`: de schakelaar (44 × 26,
  aan is mint), het invoerveld (44, op de telefoon 46), de keuze in delen, de
  knop (46, klein 34), de kaart, de titel (46, op de telefoon 30) en de
  foutregel; sinds 0.235.0 ook de ruimte (vijf vaste afstanden) en de vaste
  tinten uit het thema ([339]). De assistent zegt ook hoe warm een kamer is die SunArc niet
  regelt, met de thermometer daar, en wat de boiler doet ([341]). Wie alleen met
  airco's verwarmt, kiest dat bij Energie › Verwarming: geen cv-onderdelen, en
  een airco houdt elke kamer ([342]). Wie de zon krijgt die over is, staat in
  één lijst bij Energie › De zon verdelen, met een marge en knoppen met de hand
  die pas ingaan als SunArc zelf regelt ([343]). De zinnen van de dienst
  staan in één bestand per taal, en de app heeft minder teksten ([344]); hooguit
  5.000 per taal, een saldo zonder min en in het Engels een lidwoord bij een kamer ([388]). Op zon
  zet je alleen nog bij De zon verdelen, Meten en regeling is een eigen deel bij
  Klimaat, en warmte vasthouden is deel van Op tijd warm of koel ([345]). Daar staat ook het vermogen van elektrische
  verwarming, naast wat de slimme meter zag; zonder dat getal mag een kamer straks niet zelf geregeld worden ([447]).
  Een eigen stroommeter, zoals een Shelly, koppel je daar ook; dan leert SunArc het getal zelf ([449]).
  Bij Meldingen kies je per soort wat er in de bel en op de telefoon komt; rook,
  een meter en wat niet klopt staan altijd aan ([346]).
- **Elke opstelling werkt:** de regeling doet wat de opstelling toelaat en zegt
  wat ze daardoor niet kan ([70]). Geavanceerde functies volgen uit wat het huis
  heeft; ingrijpende vragen een bewuste keuze ([78]).
- **Leren:** het huis leert wat het ís (afkoelen, vermogen, zon), niet wat het
  moet doen ([46]). Dat vervangt het eerdere nee tegen een model per huis
  ([14]).
- **De assistent** is een vierde voorsteller, geen baas ([44]). Een opdracht
  wordt een ingreep met een eindtijd ([75]). Assist van Home Assistant vraagt
  hem via de integratie SunArc, zonder YAML: via HACS of met een knop
  in de app, en de add-on meldt zich vanzelf aan; de zinnen en de kamers komen
  uit de add-on ([91], [184]). In de add-on is Koppelen de eerste stap van
  Inrichten, met uitleg en één knop: neerzetten, Home Assistant herstarten en
  toevoegen, met de stappen in beeld tot hij terug is ([202], [382]). Hetzelfde
  stuk staat bij Toegang, en de bel zegt het als de koppeling nog niet is
  toegevoegd of een nieuwe versie een herstart vraagt. De stem komt
  standaard van het apparaat zelf, ook het verstaan via de browser; helemaal in
  huis met Whisper, Piper en openWakeWord kan ook, en dan maakt één knop de
  spraakassistent ([203]). Die knop, *Stem klaarzetten*, opent de add-on die
  aan de beurt is; SunArc kijkt mee, bevestigt wat Home Assistant vindt en maakt
  aan het eind de spraakassistent, en een eigen die in huis verstaat telt ([383]). De stem is de zon van het teken, met stralen die
  luisteren, nadenken en praten. Noemt een zin niet welk screen, dan vraagt hij
  het; bij een tijd zegt het taalmodel alleen wát, nooit wanneer ([224]). Hij
  begroet met je naam en de kop van dat moment, en wisselt zijn vraag en zijn
  afscheid af; de klankregels voor Piper gelden alleen voor Piper ([225]).
- **Zonwering is klimaat;** licht regelt SunArc niet, maar de app heeft
  een knop voor lampen ([92], [97]). Een groep van lampen staat als één lamp in
  het huis, van elk merk; per groep kies je de losse lampen ([360]). In Je huis
  is een groep één lamp met het aantal erbij, tenzij je de lampen apart zet ([403]).
- **Op termijn:** een kastje met een verborgen Home Assistant en een dunne agent
  ([34]). Stap C loopt naast de schaduw en B ([96]).
- **Vrije software:** de code valt onder AGPL-3.0; wie hem aanpast en verspreidt
  of aanbiedt, deelt de broncode. De naam en het teken niet. De voorstappen van
  het wekwoord zijn niet voor commercieel gebruik ([223]).

## Kern en regeling

- **Een pure kern:** `decide()` doet geen I/O en leest geen klok; tijd en
  tijdzone zijn invoer ([2], [6]).
- **Strategieën stellen voor, één arbiter beslist** ([4]). Afbouwen is aan de
  arbiter: draaiend naar standby, na de stabilisatie uit ([5]).
- **Het budget:** een pot vermogen in plaats van een vlag ([3]). Starten vraagt
  meer dan doordraaien ([51]); hooguit één start per beslissing ([68]). Sinds
  7 oktober ook een stroombudget per fase tegen de hoofdzekering, in de schaduw
  ([78]).
- **Terugwinbaar** rekent met wat de apparaten echt opnemen ([49b]), niet met
  wat de schaduw veronderstelt ([49]). Wat comfort aanhoudt, zoals een badkamer
  die te koud is, telt niet: die schakelt de regeling niet terug ([357]).
  Zonder stroommeter telt een apparaat alleen als het echt iets kan vragen,
  en nooit voor meer dan het huis vraagt ([364]).
- **Timers:** de schaduw houdt zijn eigen stabilisatietimer bij ([60]); parkeren
  start hem ook ([61]). Modus en timers horen bij de dienst ([39]) en overleven
  een herstart ([62]).
- **Alleen wat ons aangaat:** 92% van de wijzigingen in Home Assistant wordt
  genegeerd ([16]).
- **Handen af:** `handmatig` trekt de regeling terug ([8]), gelezen uit beide
  knoppen ([8b]). Wie zelf één apparaat bedient, wordt herkend en met rust
  gelaten ([74]); in de schaduw aan een nieuwe stand zonder opdracht van de
  oude regeling ([355]).
- **Een meting die wegvalt**, houdt de regeling tien minuten vast. Duurt het langer, dan gaan alleen in die kamer de
  airco's uit; mist de slimme meter, dan wacht alles wat zelf veel stroom vraagt. De hoofdverwarming regelt door zolang de kamer een temperatuur heeft ([446]).
  Een temperatuur die niet kan, zoals 0 graden uit het niets, telt net zo ([448]).
- **De avond verlengen:** brandt er om tien uur nog een lamp, dan blijft het Dag
  tot alle lampen uit zijn, hooguit tot 03:00; een lamp die later aangaat, telt
  niet ([356]).
- **Comfort** mag koelen boven een plafond, ook op netstroom ([50]). Een zone
  met meer kamers koelt op de warmste en verwarmt op de koudste ([81]); bij twee
  meters in één kamer kiest de bewoner ([95]).
- **Een zone apart regelen:** een zone in een kamer, zoals de keuken in een
  woonkamer, kan een eigen regeling krijgen met haar radiatorknop, met een
  eigen doel bij Comfort, en de knop per zone met de hand ([306]).
- **Helpen bij de cv:** een airco helpt de ketel als die lang stookt en zijn
  eigen kamer achterloopt, maar niet 's nachts, bij afwezig, op vakantie of
  tijdens voorverwarmen, want zijn piepje maakt de slapers wakker ([281]).
  Sinds 0.165.0 een eigen deel bij Regeling, met elke airco, ook zolder: hij
  helpt alleen als hij goedkoper is dan de ketel (prijzen en een tabel per
  buitentemperatuur), gaat door tot zijn kamer op temperatuur is, minstens 30
  minuten aan en 15 uit ([289], [292]). Een airco die zijn eigen meter
  warmer ziet dan de kamer, staat hoger zodat hij doordraait, en in zijn blad
  staat de dag: wanneer de ketel stookte en wanneer hij hielp ([303]). Die
  extra is hooguit 2°, alleen bij helpen bij de cv. 0.255.0 ging verder, maar
  dat is in 0.255.1 teruggedraaid: de airco's vielen niet stil ([359]).
  Sinds 0.299.0 heet het Helpen bij de verwarming en rekent het per soort:
  gas, een warmtenet per GJ of stroom; bij een warmtepomp vergelijkt het niet.
  Verwarming kent zes soorten zonder Weet ik niet ([397]).
  Bij elektrisch helpt het niet: alles gebruikt stroom ([398]).
  Daarvoor per kamer bij Regeling ›
  Klimaat ([283]). Een radiatorknop of de thermostaat van een gasketel kan niet
  op zon ([291]).
- **De stand op Thuis** zegt wat er meespeelt: met de hand, bijspringen,
  vakantie of afwezig, en nog Dag door licht. Op de wand in de knop, op de
  telefoon naast de begroeting; het blad met de dag als balk ([286]). Handmatig
  zegt welke knop in Home Assistant het doet, vakantie sinds wanneer ([287]).
- **Bij zon over:** eerst comfort, dan de batterij, dan de auto. Laadpaal en
  batterij stuurt SunArc niet zelf ([85]). Wat er na comfort over is,
  gaat in de volgorde van de lijst Op zon: kamers die op zon voorkoelen of
  verwarmen en apparaten zoals de droger door elkaar ([176]).
- **Zonder thuisbatterij** rekent de app het afgelopen jaar per uur na: welke
  maat past, wat er dan nog van het net kwam, en wanneer hij had bijgesprongen
  ([230]).
- **Hoe je huis warmte vasthoudt:** het eerste deel van het thermisch model
  (D) leert per kamer afkoelen, zon en elk apparaat uit het logboek, en laat
  het zien onder Leren. De regeling gebruikt het nog niet ([231]). Het kijkt naar
  wat de apparaten zelf melden, rekent apparaten die samen draaien uit elkaar,
  en telt een plotselinge daling als open raam ([404]). Een kamer met alleen een
  meter leert mee, en verwarmen dat SunArc niet ziet wordt een ritme per uur
  ([406]).
- **De zonnesensor:** elk merk omvormer werkt; de app meet hoe snel de sensor is
  ([89]).
- **Sturen:** alleen wat afwijkt. Slimmere timing moet eerst in de replay winnen
  ([90]); de eerste kandidaat, meteen uit als de zon de dag niet meer draagt,
  won nipt en gaat na de start van B in de regeling.
- **Uitstelbare apparaten:** de droger staat in de schaduw. Elke beslissing zegt
  of hij nu op zon zou starten, met de airco's voor; echt starten hoort bij B
  ([98]). Voor hoe laat hij klaar moet zijn, kies je per keer ([101]).
- **Warmte bewaren:** een boiler of jacuzzi verwarmt op zon tot een doel, houdt
  een ondergrens vast en haalt "klaar om" op tijd, zonder zon in de daluren;
  achteraan in de lijst Op zon, en eerst in de schaduw ([186]).
- **Slimme stekkers:** SunArc vindt ze zelf en meldt ze, met een melding om
  hun meter toe te voegen. Op zon gaat een stekker aan zolang er zon over is,
  met een marge van een vijfde van wat hij trekt, en nooit van het net; zijn
  vermogen leert de dienst of geeft de bewoner op. Meekijken, nog niet
  schakelen ([264], 0.138.0). Met de hand aan of uit, met een eind, als de
  bewoner hem toeliet; daarna weer zoals hij was ([265], 0.139.0). Op vaste
  tijden bij Nieuw in Vast en gepland ([266], 0.140.0). Op zon met een minimum
  per dag, en dan schakelt SunArc hem echt als de bewoner hem toeliet; wie zelf
  schakelt, wint ([267], 0.141.0). Het blad zegt Zet aan of Zet uit, en vast
  elke dag, op werkdagen of in het weekend kan er meteen in ([268], 0.142.0).
  Sinds 0.164.0 één schakelaar bij Op zon: op zon is zelf de toestemming, met
  de hand toestaan kan in het blad, en op zon gaat meteen in, zonder herstart ([290]).
  Een geplande scène noemt zijn kamer en, bij Aanpassen, zijn lampen ([285], 0.156.2).
- **Terugkijken:** Opbrengst rekent per dag, week, maand of jaar met de meters
  en prijzen die de app bewaart, overgenomen uit het Energie-dashboard of zelf
  ingesteld; de cijfers komen uit de statistiek van Home Assistant ([102]).

## Configuratie en onboarding

- **JSON, met de hand gevalideerd** ([9], [10]). Het schema weigert alleen
  zonder tijdzone, zone of apparaat ([40]).
- **Alles wat per woning verschilt, staat in de configuratie,** niet in code
  ([31], [32]). Een meetwaarde mag in een attribuut zitten ([43]).
- **De ontdekking** stelt een configuratie voor uit Home Assistant, en besluit
  niet ([41]).
- **Home Assistant levert de apparaten, de app de kamers** ([72]). De opbouw is
  etage, kamer, zone: een deur maakt een kamer, open ruimte een zone ([95]).
  Etages voeg je vrij toe, met de vaste namen als voorstel ([112]).
- **De zon en je aansluiting vraagt de app:** panelen, hoofdzekering,
  stroomcontract en apparaten op zon. De regeling vult er bij het starten de
  configuratie mee aan waar die zwijgt; wat de configuratie noemt, gaat voor
  ([103]).

## Meten, data en analyse

- **Het logboek is zelfvoorzienend** ([11]). Afwijkingen worden episodes ([12]).
  Elke bewering komt uit een harness, met de beperkingen erbij ([13]).
- **De dataset:** de dienst legt de ruwe historie zelf vast ([52]), ook wat
  alleen het thermisch model nodig heeft (`recordOnly`, [65]). De
  buitentemperatuur ([30]) en de gaten daarna ([30b]) gaan mee. De opbrengst van
  de panelen is de instralingsmeter ([47]).
- **De buitentemperatuur van een airco** telt zonder zijn storingen (een sprong
  naar 0,0, even weg); met meer airco's de rustigste meter. Wijkt hij langer
  dan een uur meer dan 3° af van het weer, dan neemt SunArc het weer en zegt
  het in de bel ([354]). Zonder buitensensor is het weer van nu de buitentemperatuur ([438]).
- **Bewaren:** export als tar.gz ([48]); ouder dan een week gecomprimeerd
  ([58]); twee jaar ruw, daarna samengevat ([83]). Bij elk besluit is na te gaan
  welke versie het nam ([66]). De export is voor onderzoek: alleen de
  hoofdgebruiker, zonder namen en ligging, met de instellingen en alle
  entiteiten en waar SunArc ze gebruikt ([151]).
- **Back-up en opnieuw beginnen:** een klein bestand met instellingen, wat het
  huis leerde en de configuratie; terugzetten start de dienst opnieuw. Opnieuw
  beginnen maakt eerst een back-up. Allebei alleen de hoofdgebruiker ([151]).
  Sinds 0.288.0 staat elk bestand naast het logboek in één tabel, en een test
  faalt als er een bij komt zonder soort; opnieuw beginnen laat het logboek
  staan, tenzij je ook dat laat wissen ([381]).
- **De datasetmeter** telt tijd en dekking, en beide moeten 100% halen ([27b]).
  Het eerste getal was te vriendelijk ([27]).
- **Ligging en panelen** meet de app zelf; de bewoner bevestigt. Dit huis: oost
  en west, 6 + 6 panelen, 4.680 Wp op een omvormer van 3.000 W, de lichtsensor
  onder de dakgoot ([93]).
- **Een nieuw huis** krijgt de ligging uit tien dagen opbrengst in de
  statistiek van Home Assistant, de omvormer uit zijn typenummer, en de
  voorkant uit "wanneer schijnt de zon erop?". Tot er een heldere dag is een
  schatting, daarna een melding. Wat de bewoner bevestigt, gaat voor het
  bestand ([157]).

## Weergave

- **Twee weergaven:** `index.html` voor de cijfers, en de app. De app wordt per
  tab herbouwd in ontwerp 2 ([104]): Thuis (`thuis.html`), Vandaag
  (`vandaag.html`), Apparaten (`apparaten.html`), Opbrengst (`opbrengst.html`),
  de Assistent (`assistent.html`), Kamer met de bladen per apparaat
  (`kamer.html`), Instellingen (`instellingen.html`), Wat je huis kan
  (`huis-kan.html`), Je huis (`jehuis.html`), Klimaat (`comfort.html`), Zon en aansluiting
  (`aansluiting.html`) en Meters en prijzen (`meters.html`). De proef
  `nieuw.html` is weg. Zonder verbinding toont elke pagina de laatste stand,
  grijs ([82]). De app blijft dun: alles komt
  kant-en-klaar uit de dienst ([94], [76]).
- **Huis 3.0:** het huis staat op een eiland met de kelder onder de grond, het
  weer en de seizoenen; elke stroom een eigen kleur; panelen ook op de garage,
  carport of het tuinhuis; de kaarten op de wand smal of breed; op de telefoon
  één bovenbalk; Zonnepanelen en Wat je huis kan opnieuw, en Alles wissen bij
  de meldingen ([187]). In de schaduw zegt een kamer "Verwarmt" als het echte
  apparaat al doet wat het besluit wil ([188]); wat het alleen zou doen gloeit
  niet oranje, een kaart die iets meldt staat bovenaan, en Apparaten zegt
  "SunArc zou" één keer ([226]). Een smalle kaart op de wand is
  een tegel zoals in de schets, en er is een kaart Boiler ([189]). Inrichten
  heeft acht hoofdstukken en het huis groeit mee op zijn eiland, met wat voor
  huis, afwezig en vakantie, op zon en klaarzetten ([190]). Het eiland is de
  standaard van de tekening, dus het staat op elke pagina, ook bij Kamer,
  Indeling, de assistent en het always-on display ([191]). Het sluipverbruik
  staat elke nacht in de app: een eigen scherm onder Opbrengst, een kaart op
  Thuis, een melding de ochtend erna als een nacht 50 W of meer boven je gewone
  nacht ligt ([192]). Het dak volgt het huis: de nok langs of haaks op de
  straat, op de gemeten helling, en het kompas draait met de voorgevel; bij
  Zonnepanelen staat de echte zon met een ring van de dag, uit te zetten bij
  Weergave ([205]). Buiten opent een tik een blad naast het huis: de tuin in
  zones met de lampen op hun plek, de oprit met de auto en de garagedeur (alleen
  bekijken), en alles buiten uit in één keer ([206]). Sluipverbruik ziet ook
  een patroon dat niet op rij komt, en een staaf aantikken toont die nacht; de
  wand in Fully Kiosk wordt gewekt door zijn eigen camera ([207]).
- **Gebouwd met Tailwind,** met een bouwstap ([24]). De terugblik is een andere
  waarheid dan de live stand ([26]) en gaat verder waar hij was ([63]). Hij telt
  ook wat de motor erbij zou nemen waar hij ruimer is, geschat met het vermogen
  van de airco; Je huis en Energie onthouden hun antwoord kort ([390]).
- **Voor de bewoner:** nooit een entity-ID ([45]); alleen een oorzaak die
  gemeten is ([88]); toegankelijk en tweetalig ([86]); donker, op de telefoon
  ook licht, en met een eigen kleur per bewoner ([87], [181]).
- **Op de telefoon** is elk tikdoel minstens 44 px, en een knop heet zoals je hem
  ziet; met Tab begin je bij Naar de inhoud ([386]).
- **Een lampgroep** klapt bij Apparaten en op de kamer open: elke lamp een eigen
  schakelaar en een blad; op Thuis en bij de assistent blijft hij één lamp ([387]).
- **Het weer** van vandaag en vijf dagen komt van Buienradar uit Home Assistant,
  met wat de panelen dan leveren: de geleerde heldere lucht maal de zonkans,
  bijgesteld met de eigen opbrengst. Alleen om te tonen ([105]).
- **Camera's** zijn te bekijken in Kamer, alleen lezen en alleen met inlog
  ([106]). Bij aanbellen toont elke open pagina het beeld van de deurbel
  ([107]).
- **Als app op de telefoon** schermvullend via https in het eigen tailnet, met
  Tailscale serve en nooit Funnel ([108]). In de add-on via een eigen poort
  naast Ingress, alleen via een dienst in Tailscale en met een eigen inlog via
  Home Assistant ([160]). Sinds 0.328.0 is de gewone weg `/sunarc` op het adres van Home Assistant zelf, met Nabu Casa,
  Tailscale of een eigen adres met https; de eigen poort blijft bestaan ([441]).
- **Wat per huis verschilt, is een instelling** die de app wegschrijft, met een
  voorstel uit Home Assistant. Camera's en de deurbel eerst; de rest staat in
  `docs/universeel.md` ([109]).
- **Prijzen zoals op het contract:** normaal en dal (de meter zegt welk tarief),
  salderen tot 2027 en daarna een vergoeding min kosten, en vaste posten per dag,
  maand of jaar ([110]).
- **Licht bedienen en de weerbron** stel je in bij Functies; `HEMS_LIGHTS` blijft
  de grens van de installatie, en het weer komt van Buienradar of van elke
  weerentiteit van Home Assistant ([111]), alleen van een weerdienst ([113]).
- **Buitenruimtes** hebben elk hun plek in de tekening: oprit, tuin, terras,
  voortuin en balkon ([113]). Elk deel dat aan staat en de voordeur zijn ook
  plekken voor apparaten, zonder gebied in Home Assistant als dat er niet is;
  bij een apparaat staan binnen en buiten apart ([269], 0.143.0). De
  thuisaccu staat in de tekening aan de gevel, in de garage of binnen, zoals
  de bewoner kiest ([270], 0.144.0). Bij Kamers en indeling › Buiten staat
  bij elke plek een kaartje met hoeveel apparaten er hangen ([307], 0.178.0).
- **Je huis op maat staat stil**: Huisontwerp, Etages, Kamers als vakken en
  apparaten op hun plek zijn gebouwd (0.158.0–0.162.0), maar op beta
  teruggedraaid in 0.163.0 en bewaard op de branch `je-huis`; het huis op
  Thuis op echte maat is gepauzeerd ([288]).
  Het is opnieuw ontworpen als één tekentafel op ruitjes van 10 cm, met het
  huis in 3D uit de tekening ([308]). Stap 1 staat op beta (0.179.0): de
  tekenmotor in `frontend/kit/huistekenen.js` (de schetsen gebruiken hem
  ook), de opslag per etage als rechthoeken in de indeling via
  `api/huistekening`, en de vingerproef als paginatest. Stap 2 (0.180.0):
  de pagina Je huis (`jehuis.html`) in de stand Kamers, met de etages,
  kamers en zones uit de indeling, begin-indelingen, de muren van beneden,
  terug en vooruit; Kamers en indeling heeft een knop ernaartoe. In 0.180.1
  zoom je met twee vingers en sleep je een gekozen ruimte overal weg. Stap 3
  (0.181.0): Apparaten, met de apparaten uit de indeling; slepen naar een
  andere kamer of plek bewaart de kamer en de plek, een plek naast een
  zonelijn zet de zone, en wat nog geen kamer heeft staat in de strook. Stap
  4 (0.182.0): Vorm, met wat elke bron vindt (de 3D-kaart, OpenStreetMap,
  zonder kaart) en de hoogte; de kaarten pas na de melding van Daken en
  panelen, en een gekozen bron geldt ook daar. Een buitenmuur rechttrekken
  blijft in de tekening (`plattegrondBron`). Stap 5 (0.183.0): Huis, het
  huis in 3D uit de tekening (`frontend/kit/huistekenen-3d.js`, dezelfde als
  de schets): de buitenkant van de bron met goot, nok en dak (uit de
  dakvlakken van 3D BAG ook een nok buiten het midden), binnen één etage open
  of dicht met het dak, te draaien. Het huis op Thuis blijft het oude; dat is
  een eigen ronde. Stap 6 (0.184.0): de telefoon en het Engels af, met
  korte etagenamen, de maten in 3D binnen beeld, leesbare kleine tekst en een
  paginatest voor alle standen op de telefoon in het Engels. Kamers en
  indeling blijft naast Je huis tot Ricardo zegt dat de nieuwe goed is.
  0.185.0: bij Vorm staan de gebouwen van de kaart eromheen grijs; aantikken
  en zeggen wat het is (ook een tuinhuis of carport los in de tuin) zet het
  erbij, ook bij Daken en panelen, met een eigen ruimte op de begane grond.
  Weghalen zet het terug. Een tuinhuis telt zo ook mee als het verder dan een
  meter van het huis staat (tot 30 m).
  0.186.0: de plattegrond van OpenStreetMap neemt het dak, de hoogte en de
  dakvlakken van 3D BAG over als die het huis ook kent; van elk dakvlak uit
  3D BAG wordt ook de vorm van boven en de hoogte bewaard, en een dakkapel
  komt uit waar zijn platte dakje echt ligt (niet uit de richting).
  0.187.0: deuren, ramen en de voordeur op de muur bij Kamers (de indeling
  bewaart ze per etage als `openingen`), een screen voor een raam (`raam` bij
  het apparaat) en een trap met een richting (`omhoog`); in 3D bij Je huis
  ramen, deuren en de trap. Thuis met het huis op maat is nog een schets.
- **Inrichten** zet de schermen per huis op een rij, met een balk naar de
  volgende stap ([114]).
- **De assistent** leest ook een vraag in eigen woorden, over het huis en over
  de app, met een woordzoeker ([115]).
- **Het jaar in Opbrengst** begint op de startdatum van het contract ([116]).
- **Een prijs per uur** (Zonneplan, Tibber): Opbrengst rekent met de kostentellers van Home Assistant, en Energie toont de prijs van nu ([251]).
- **Daken en panelen, elk vlak apart**: van boven met de omtrek uit de kaart, dakvorm per gebouw, de meting per vlak, een grens per omvormer, per vlak op Thuis en in Opbrengst, een vlak dat achterblijft, een korte stap in Inrichten en een eigen rondleiding ([254]); de kaart is experimenteel, met 3D BAG naast OpenStreetMap ([256]); wat kan bij jouw huis zegt per kaart wat hij vond, en de bewoner kiest ([261]); zelf tekenen met blokken die je sleept, draait en op maat maakt, en de helling uit de 3D-kaart naast de meting ([254], [256]).
- **Opbrengst in drie kolommen**, met een stroombeeld dat de zon per dakvlak, de kosten, terug, Altijd aan en gas apart laat zien; opgewekt komt uit de omvormer ([255]). Elk apparaat met een meter staat er met zijn naam, pas boven de zes de kleinste samen onder Overig; bij Jaar hele euro's ([284]).
- **Drie fouten van testers opgelost**: het gevoel kent de zones van nu, Meten met kan echt uit (en kiest geen watertemperatuur), en een plat dak op Thuis ([257]).
- **Je dag en hoe warm** in Inrichten: eerst een eigen stap met de dag als balk (voorverwarmen, overdag en 's nachts, te schuiven), dan per kamer overdag en 's nachts, verwarmen en koelen, elk getal aan te tikken; het hele huis is wat de meeste kamers hebben, en een kamer volgt het tot hij een eigen getal krijgt ([260]).
- **De hoofdzekering** stel je in de app in, en die gaat voor de configuratie
  ([117]). Sinds [248] ook de netmeter (één sensor, of afname en teruglevering
  apart zoals DSMR) en de omvormers, die opgeteld worden; kW telt als W.
- **Uitrollen** gaat na de winter via een eigen add-on-bibliotheek op GitHub;
  HACS alleen voor de integratie ([118]).
- **Kamers hebben een soort,** te kiezen bij Indeling, met een voorstel uit de
  naam; ingezoomd staat de inrichting erin ([119]). Een kelder of trapkast
  blijft bij de begane grond.
- **Een liggende telefoon** toont de tabletweergave ([120]).
- **Schermen** bedien je in de app; RTS zonder terugmelding alleen open, dicht
  en stop, en alleen io mag later in de regeling ([121]). Gordijnen, rolluiken
  en rolgordijnen hebben een eigen tekening, en ramen en deuren met een sensor
  staan in hun kamer en op Thuis als ze openstaan ([394]). Sensoren hebben een
  eigen soort bij Apparaten; een raam- of deursensor sleep je in Je huis op zijn
  deur of raam, en alleen open naar buiten telt bij het leren ([403]).
- **Batterijen** staan bij het apparaat, met een melding onder de 10%; de
  verwarming en haar aanvoertemperatuur vul je in bij Zon en aansluiting
  ([122]).
- **Meten met:** per kamer kies je zelf de sensoren; de regeling rekent met het
  gemiddelde, en `sensoren.ndjson` houdt bij welke telden ([123]).
- **Op de tablet** schuiven volle vakken met de vinger, verschuift het
  toetsenbord niets, en zegt een kamer in de schaduw "zou" ([124]).
- **Het screen** sleep je zoals in de schets; **Opbrengst** onthoudt wat al
  uitgerekend is ([125]).
- **Radiatorknoppen** en ander klimaat buiten de configuratie staan in het huis
  en in het logboek; via ZHA zegt de app wat Zigbee2MQTT erbij geeft ([126]).
- **Open-Meteo** geeft weer zonder Home Assistant en de verwachting per uur
  wordt bewaard; de **batterijlijst** opent op Thuis ([127]).
- **Wat je koos blijft staan** tot Home Assistant het doorgeeft; het
  **zonnescherm** toont de laatste opdracht; het **weer per uur** staat onder
  Vandaag ([128]).
- **Airco's** krijgen drogen en hun filter, met een melding onder 10%; gekleurd
  licht is te zien in het huis ([129]).
- **Instellingen** staan in zes groepen met één opbouw, en wat mist staat
  bovenaan; **Comfort** zet je in de app, en de regeling neemt het meteen over;
  **Wat je huis kan** toont per functie hoe het ervoor staat ([130]), en
  **Hoe ver je huis is** laat het als zonnewaaier zien, met de weg naar zelf
  regelen ([214]); ze blijven twee pagina's, met de tellers als tekst ([229]).
  Een nieuw
  huis begint zuinig (20° overdag, 16° 's nachts, de dag vanaf 7:00), binnen
  wat de apparaten kunnen, en bij Comfort, Functies en Jij kun je terug naar
  die standaard ([204]).
- **Versie 0.9.0**, met wat er nieuw is; elke kamer heet overal zoals in
  Indeling; Comfort heeft een schakelaar per dagdeel; de batterijen zijn altijd
  te zien ([131]).
- **Per kamer** staat bij Indeling wat er verwarmt en koelt; een elektrische bron
  mag op zon verwarmen, en Wat je huis kan zegt in welke kamers iets werkt
  ([132]).
- **Comfort** zegt per dagdeel wanneer het aan- en uitgaat, wat er op zon
  gebeurt, en per kamer of koelen van het net mag ([133]). Hoe warm een kamer
  bij voorverwarmen wordt, staat bij de kamer zelf ([457]); zonder eigen getal
  volgt het de dag ([282]).
- **Voorrang** geldt per richting, koelen en verwarmen; **Hoe voelt het** geeft
  een antwoord en een voorstel ([134]); sinds [147] vraagt ook dat een inlog.
- **Vrijgeven:** het werk gaat naar `beta`; de CI zet `stable` voor de NAS
  vooruit, en naar `main` gaat het alleen met een pull request dat de bewoner
  samenvoegt. De repository is openbaar en opgeschoond: geen export van Home
  Assistant en geen configuratie van een echte woning in git ([152]).
  Sinds 1 november 2026 heet de repository `SunArc`; GitHub stuurt het
  oude adres `hems-climate` door, en de Pi houdt dat oude adres (anders ziet
  Home Assistant een andere add-on). De images houden hun naam.
- **De add-on** komt kant-en-klaar van GitHub, voor de Pi en voor amd64; zijn
  versie is die van de app, en Home Assistant werkt bij als die op `main`
  omhooggaat ([153]). Hij wordt gebouwd met de stappen van Home Assistant,
  ondertekend met Cosign, op een vaste basis, met een eigen AppArmor-profiel
  (cijfer 8; sinds [242] houdt het echt tegen), en staat als experimenteel tot
  stap B ([236]). De Supervisor haalt één image op voor beide soorten ([242]).
  Proefhuizen met Home Assistant volgen het kanaal beta: de bron
  `SunArc#addon-beta`, die de CI na elke groene versie op `beta` schrijft, met
  het image `<versie>-beta` ([336]). Staat beta naast de gewone SunArc op één
  Home Assistant, dan bewaart beta alles in `/share/hems/beta`, en blijft de
  koppeling bij de add-on waar ze aan hing ([384]).
  De koppeling heet SunArc Link en is het enige met releases op GitHub; een
  versie van de app krijgt alleen een tag ([385]). Het logboek van de add-on
  zegt in gewone woorden en in de taal van Home Assistant wat er speelt, zonder
  waarschuwingen over wat de app al regelt; de plaatjes bij de scènes tekent
  SunArc zelf, wit als gloed en kleur als landschap ([389]).
- **Wat er nieuw is** staat per uitgave op main in één overzicht, ook als er versies alleen op beta tussen zaten; in de app sinds je eigen versie ([258]).
- **Het voorbeeldhuis:** vanaf het welkom en Inrichten een verzonnen huis met
  alles erin, op een nagemaakt Home Assistant in een eigen proces, met een dag
  om door te spelen; elke knop werkt, alleen in het voorbeeld ([237]). Vandaag
  heeft er de uren van vóór het openen: de regeling rekent ze na ([242]). Het
  weer wisselt vanzelf (een zomerbui, sneeuw in de winter) of je kiest het, en
  de panelen, de screens en de regeling doen mee ([243]). Het staat op vandaag,
  in het seizoen van nu, begint om 13:00, en heeft een gewoon sluipverbruik ([395]).
- **Eén blad per apparaat:** een tik op een kaart bij Apparaten opent de
  bediening, ook tot het doel; witgoed dat op zon wacht kiest een uiterste
  eindtijd, en SunArc drukt zelf op de startknop van de droger ([238]).
- **Wat de app zegt, klopt:** verwarmt of koelt een apparaat echt, dan staat dat er;
  een kamer boven het doel is op temperatuur; Vandaag zegt "zou" als het apparaat
  iets anders deed, en thuiskomen telt meteen voor het comfort ([239]).
- **Nieuw in Vast en gepland:** zeg het, of kies het zelf; ook klimaat met de
  hand en witgoed op een tijd ([240]). Sinds [244] is een taak één zin met
  tikbare stukken, met meerdere apparaten per kamer die per soort samen doen,
  en heeft Te doen één knop + Nieuw (herinnering of taak) en een eigen kolom
  Vast en gepland. In de tekening staat het dak op een muurtje als de zolder
  kamers heeft ([244]). Te doen heeft drie kolommen, met de lijsten als
  tabbladen onder de herinneringen en de agenda's ingeklapt; witgoed is altijd
  aan te tikken, ook als het nog niet klaarstaat ([245]).
- **De integratie heet sunarc:** de add-on zet een oude installatie over, en de
  integratie gaat naar de standaardlijst van HACS, zodat Home Assistant haar
  installaties onder de eigen naam telt ([241]).
- **In de add-on** opent de app, en een leeg huis begint met een welkom: het
  huis groeit uit Home Assistant, één knop naar Inrichten, of een back-up
  terugzetten. Alleen een verplichte keuze zonder voorstel wordt een vraag
  ([154]).
- **Volledig scherm** kies je per apparaat bij Bewoners en toegang › Dit
  scherm: Home Assistant verbergt dan zelf zijn zijbalk en kopbalk, en een
  knop boven de bel brengt je terug ([155]).
- **Vandaag** vult wat het eigen logboek nog niet heeft aan uit de statistiek
  van Home Assistant; een back-up zet in de add-on ook de configuratie terug
  ([156]). Sinds [220] doen de assistent, het brein en het weer dat ook, en
  heeft de add-on in Home Assistant een eigen uitleg en benoemde instellingen.
  Een groep van Zigbee2MQTT is één lamp; de leden komen uit Zigbee2MQTT zelf
  ([221]).
- **Inrichten** heeft onderaan overal Terug en Volgende, en Volgende bewaart
  wat er in beeld staat; de balkjes zeggen wat nagelopen is en wat al klaar
  stond. Kamers samenvoegen tot één ruimte met zones, elk deel rond het huis
  apart, geen panelen of het aantal per kant, eerst het contract en dan de
  prijzen met teruglevering vanaf 2027 ([158]). Vanuit een stap naar Home
  Assistant of een andere pagina, en je komt op die stap terug; een groep bij
  Instellingen heeft geen Volgende meer, alleen de lijst ([227]).
- **Thuis op de telefoon** heeft de Assistent altijd in beeld, in een
  vraagbalk boven de tabs; de microfoon ernaast luistert meteen. Bovenin één
  regel knoppen, de kamers in één kaart, en daaronder Straks, het apparaat,
  Hoe voelt het en Vandaag, net als op de wand ([159]).
- **Thuis naar eigen smaak:** op de telefoon kies en schuif je zelf de kaarten
  en vier favorieten met één tik, bewaard bij je account; Straks schuift er
  vanzelf bij ([162]). Per account kies je eenvoudig of uitgebreid, grotere
  letters en minder beweging ([164]). Om te kiezen ook de auto, de
  thuisbatterij, deze maand en de deurbel, als het huis ze heeft ([182]); en
  de aansluiting: per fase hoe vol hij is tegen de zekering, met de dag en de
  pieken in het blad ([302]). Per fase kies je bij Energie › Aansluiting de
  meter; zonder stroommeter telt het vermogen op die fase, zoals bij een
  HomeWizard P1 waarvan Home Assistant de stroom per fase uit zet ([338]).
- **Auto en laadpaal (alle zes stappen gebouwd, 0.131.0 tot 0.137.0):** Energie › Auto en laadpaal herkent auto's, laadpalen en evcc, met een schakelaar per apparaat, zelf kiezen, en per auto de accu, de laadpaal en de plek (ook de garage, idee 123); het klimaat van een auto telt niet als klimaat in huis (melding 132). De pagina Auto toont de auto als meter, met laden, stroom per fase, laadgrens, vol om, kabel en onderweg; de Thuis-kaart en Apparaten openen hem (0.132.0). De laadbeurten van de laatste week staan erop, met kWh, kosten en het deel eigen zon, uit de statistiek van Home Assistant (0.133.0). Het advies staat onder de auto en als eigen kaart op Thuis boven de auto: meer of minder stroom op zon, binnen de laadpaal en de zekering, of beginnen met de kabel erin; met een prijs per uur de goedkoopste uren (0.135.0). Laden met de hand: de hoogste stroom of pauzeren, met een eind, door een eigen smalle deur, alleen als de bewoner het bij Energie toeliet ([262], 0.136.0); bij Easee via de eigen dienst, met de levensduur van Easee als vangnet ([277], 0.151.0); met evcc de stand van evcc ([278], 0.152.0); in het blad de balk van de dag met zon over, de prijs per uur en tot wanneer ([279], 0.153.0); en met een zin tegen de assistent ([280], 0.154.0). Meldingen: vol, een fout van de laadpaal, met de hand klaar, en kabel vergeten met een vaste avondcheck per auto; op de telefoon de keuze De auto ([263], 0.137.0); het bouwplan staat in `docs/auto-en-laadpaal.md` ([259]). De laadpaal staat in de tekening op zijn eigen plek, met de stromen van zon en net naar de paal en de auto, en een blad bij een tik ([305], 0.176.0).
- **Thuisaccu (ronde van zes stappen, onderzoek in `docs/thuisaccu-onderzoek.md`):** Energie › Thuisaccu toont de gevonden accu's met een schakelaar; je kiest er zelf een, ook een apparaat van Homey met losse sensoren, en per accu welke sensor de lading, het vermogen en de totalen zijn, en wat plus betekent ([271], 0.145.0). Het verbruik van nu en Opbrengst rekenen de accu mee, uit het Energie-dashboard of de gekozen tellers; het stroombeeld heeft Uit de accu en Naar de accu ([272], 0.146.0). Op Thuis en bij Opbrengst › Nu lopen de stromen van en naar de accu, ook als hij binnen staat ([273], 0.147.0). Een tik op de zon, het net of de accu op Thuis opent Stroom nu: per apparaat wat het van die bron gebruikt ([307], 0.178.0). De regeling rekent in de schaduw wat hij zou doen als wat de accu met zon laadt zon over was; het echte besluit verandert niet ([274], 0.148.0). Meer accu's staan samen op één kaart met per accu een regel; met de maat zegt de app hoeveel erin zit, hoe laat hij vol is of hoe lang hij nog voedt, en Wat je huis kan zegt wat hij leverde ([275], 0.149.0). Meldingen als hij niets meer zegt, bij een fout, en als hij vol is met zon over ([276], 0.150.0).
- **Een profiel per bewoner** (Jij, bovenaan Instellingen): je thema op je
  eigen apparaten (donker, licht of zoals je telefoon; een scherm blijft
  donker), een van zes eigen kleuren, je
  kaarten en favorieten (één indeling, ook voor de wand), en je comfort. De wand toont de
  kleur, kaarten en favorieten van wiens comfort geldt, bij niemand thuis die
  van de hoofdgebruiker; de nachtstand en de weergave blijven van de wand
  ([181]).
- **Het scherm aan de wand** (bij Bewoners een scherm) is als niemand kijkt
  een always-on display: overdag de dagstand, na zonsondergang gedimd. 's Nachts
  en als niemand thuis is gaat het uit na een tijd zonder beweging; beweging
  zet het weer aan, een tik of "Hé huis" opent de app ([164], [165]). Wat op
  Thuis beweegt, beweegt er ook, zonder namen of getallen; 's avonds lopen de
  stromen gedimd ([391]). Het huis op Thuis draait na 20 seconden terug, of
  blijft gedraaid als je dat bij Weergave kiest; een garage naast het huis staat
  bij elke hoek goed voor of achter het dak ([392]). Draait
  de droger, dan staat hij erop, en zegt Thuis dat hij draait ([166]).
- **Negentien punten van de bewoner** ([166]): de assistent zegt "niet
  begrepen" één keer en stopt daarna stil bij ruis, noemt hardop voorbeelden,
  zegt "ep" en kent het weer van vandaag. Het huis tekent golven op de vloer,
  de airco onder het dak binnen het dak, precies zoveel panelen per kant, een
  tuinhuis om op te tikken, een garage en een carport. Inrichten past op elk
  scherm, scheidt apparaten en klimaat, verplaatst apparaten en kamers (ook
  door te slepen in het huis), heeft buiten één lijst met delen en bewoners om
  aan te tikken. Een scherm stel je in vanaf elk apparaat, en de wand heeft
  pijltjes en "+ Kaart".
- **Achttien punten van de bewoner** ([167]): de droger zegt "klaar" als het
  drogen klaar is, ook als de trommel nog tegen kreuken draait, met de echte
  eindtijd uit de resterende tijd; hij staat tegen de achtermuur. De kaarten op
  de wand schuiven, zoveel als je wilt, met alleen een greep. Weergave (dit
  scherm, always-on, scherm uit) staat bij Functies, wie je bent bij Bewoners.
  Buiten heeft eigen soorten en zones, Meten met en de regeling staan bij
  Verwarmen en koelen, en de Nest is de thermostaat van de cv-ketel. Apparaten
  op zon gaan uit met een schakelaar, Licht en screens staat per kamer bij
  Functies, "Automatisch" legt de standen uit, en Onderhoud zegt wat bijna op
  is. "Van je dak" heet nu "van je panelen".
- **Favorieten** kies je per kamer, de lampen eerst en de scènes ingeklapt
  eronder; het always-on display heeft een dagstand (vanaf het einde van de
  nacht tot zonsondergang) en een avondstand, elk met een schakelaar ([168]).
- **Wie er thuis is:** op Thuis een rondje per bewoner (op de wand bovenin, op
  de telefoon naast de begroeting); thuis licht op, meteen zoals Home Assistant
  het ziet, en wie gevolgd wordt heeft een ring. Een tik opent het blad om te
  kiezen wiens comfort geldt ([169], [170]).
- **Favorieten, rookmelders en de gevel** ([170]): twaalf favorieten, vier per
  pagina, ook screens, elk met het icoon van zijn kamer; vasthouden opent de
  kamer. Een rookmelder (zoals de Nest Protect) staat in zijn kamer; ziet hij
  rook, koolmonoxide of hitte, dan toont elk scherm een alarm, en staat het bij
  Meldingen. De wand heeft een vaste helderheid per stand. De gevel meet je op
  aan de omtrek van het huis in OpenStreetMap, na een tik. De assistent sluit
  af op "oké, bedankt" en negeert ruis; het beeld bij aanbellen begint met een
  plaatje, en de wand houdt zijn toegang via Home Assistant zelf vast.
- **Meld een probleem:** in het menu, bij Versie, Over en elk apparaat; een vooraf ingevuld issue op GitHub met een meldcode, en na een update de uitkomst ([250]), met Werkt nu of Werkt nog niet ([252]), en het logboek mee ([253]). Apparaatgegevens zonder namen gaan mee; een warmtepomp met een stooklijn of water als doel regelt geen kamer.
- **Bijwerken vanuit de app:** in de add-on zegt Meldingen dat er een nieuwe
  versie klaarstaat; een tik geeft wat er nieuw is (uit `addon/CHANGELOG.md`,
  via Home Assistant) en voor de beheerder een knop Bijwerken ([171]). Ook op
  het always-on display van de wand, met een tik naar Bijwerken. Sinds [249]
  zoekt SunArc elke drie uur zelf (en met een knop bij Versie), en staat er een
  knop Herstart SunArc bij Versie en waar een keuze pas na een start ingaat.
- **Een groep instellingen** toont zijn delen als lijst met een icoon, wat
  mist bovenaan. Op de telefoon opent een deel als eigen scherm met terug naar
  de lijst, en onderaan Vorige en Volgende; op de wand past elk deel zonder
  scrollen en zit de uitleg achter *Waarvoor is dit?* ([163]).
- **Kamers en indeling** was ook zo'n groep (sinds 0.192.0 weg: het gebouw staat bij Je huis, Verwarmen en koelen bij Klimaat, [317]): de etages met Buiten, Nog in te
  delen en Verborgen. Buiten heeft hetzelfde lijstje als Inrichten, en wat je
  bij een buitenruimte kiest, zet dat deel ook aan ([193]). Een huis zonder
  slimme verwarming of airco draait ook: dan doet de app de rest, en comfort
  per kamer kan erbij ([194]). Wat in de tekening beweegt, staat in een eigen
  laag, zodat een oudere tablet aan de wand het bijhoudt; een verdieping staat
  in de kamer op hoogte, met de etages eromheen vaag ([195]). Een huis zonder
  slimme meter of zonder panelen werkt ook: zonder panelen heet Opbrengst
  Verbruik met de daluren op Thuis, zonder meter schat de app wat je zelf
  gebruikte ([196]). Inrichten zegt per klimaatapparaat wat het kan, met een
  tip per merk, een voorstel als het bereik niet klopt en een vraag als Home
  Assistant iets niet weet ([197]). De wand zegt alleen "wordt verwarmd" als
  het apparaat echt stookt, en "geen zon meer" als de zon onder is; de zon komt
  op aan de kant van het oosten, de deurbel geeft meteen live beeld, en bij
  Weergave kunnen seizoen, weer en feestdagen in het huis aan of uit ([198]).
  Kerst is sinds 0.287.0 alleen 24, 25 en 26 december, zonder lichtjes langs de
  goot: de boom wordt een kerstboom en de arreslee staat op de zonneboog, en
  vliegt één keer over als het scherm aangaat ([380]).
  Sinds 0.285.0 verwarmt een radiatorknop pas als de cv brandt: met open klep en
  een stille Nest zegt hij *klep open, de cv brandt niet*. Een zone die verwarmd
  wordt, staat in de kop en de zin (*De woonkamer en de keuken worden verwarmd*),
  en een knop die je met de hand hoger zette, *wacht op de cv* ([377]).
  De wand neemt de weergave, het thema en de taal over van wie hij volgt ([199]).
  De film is een trailer van acht shots met een camera over het huis, en
  Inrichten begint met een groot welkom waarin het huis zich opbouwt ([200]).
  In de app van Home Assistant staat SunArc standaard over het hele
  scherm, en Inrichten raadt de wand een eigen account aan ([202]).
  De kaart Camera's toont zoveel camera's als je kiest, met wat ze nu zien of
  wanneer het laatst, en een tik maakt het beeld groot en live ([201]).
- **Meldingen** staan achter de bel in het menu, met Onderhoud en na een update
  wat er nieuw is ([136]). Wanneer een batterij of filter een melding geeft,
  kies je bij Functies › Meldingen; standaard onder de 10% ([149]).
- **Verwacht naast echt:** bij Vandaag, Thuis en Opbrengst staat de
  zonverwachting naast wat er kwam, en bij Gisteren hoe het de afgelopen twee
  weken klopte ([137]).
- **De regeling per kamer** staat in de app: bij Indeling per apparaat of het
  de kamer op temperatuur houdt, op zon helpt of alleen kijkt; een nieuw
  apparaat doet meteen mee ([138]).
- **Inrichten** gebeurt op één pagina: links het huis dat meegroeit, rechts
  één vraag per stap, alles meteen bewaard ([139]). Vijf hoofdstukken met
  kleine stappen, van buiten tot de wand; daarna een film van twintig tellen
  met je eigen cijfers en een rondleiding langs alle tabbladen ([144]), sinds
  0.298.0 vijftien stops, ook melden; wie van 0.178.2 komt, krijgt eerst het
  blad Vernieuwd ([396]). Zes
  hoofdstukkaarten zoals de schets, en de film is een dag in je huis van 45
  seconden, met muziek die opbouwt naar een drop ([146]).
  Een zone heeft een soort, zoals zithoek of keuken; kamers en zones schuiven
  naar links of rechts. Een scherm hangt aan een gevel, en zegt alleen zon als
  die op zijn gevel staat ([145]).
- **Vandaag** is de dag in de tijd: elke kamer een warmtelint met een schuif
  van vandaag 06:00 tot morgen 09:00, vooruit wat SunArc zou doen, een klein
  huis en het verhaal van de gekozen kamer ([405]). **Apparaten** is het nu, per apparaat een
  kaart met wat het doet, vraagt en vandaag op zon deed ([140]). Sinds 0.166.0
  in soorten, met bovenaan een rij om te springen, alle lampen per kamer met
  een schakelaar, en het zonblok met de strook bovenaan ([294]); een tik op een
  soort toont alleen die soort ([296]). Schakelaars (een Shelly, klik-aan-klik-uit,
  IR) stel je in bij Toevoegen; een lamp komt bij zijn kamer, de rest bij
  Schakelaars, met de hand door de deur van een stekker ([297]). Een tik opent
  bij elk apparaat zijn blad, en bij een schakelaar zonder meter vul je het
  vermogen in voor Opbrengst › Nu ([298]); zo'n schakelaar kan dan ook op zon,
  als een stekker ([304]). Het kinderslot van een thermostaat
  of droger staat onderaan zijn blad ([299]). Een kachel uit IR-knoppen, een
  stekker en een temperatuur is één apparaat bij Klimaat ([300]). Een laadpaal
  uit losse sensoren (Modbus) kies je bij Toevoegen › Losse sensoren ([301]). Toevoegen is
  een eigen scherm met wat nieuw gevonden is en de soorten ([295]). Alles van
  [293] is gebouwd.
- **De assistent** is een gesprek: het huis begroet je, leest zijn antwoord
  voor met Piper uit Home Assistant, en vraagt of het nog iets kan doen
  ([141]). Hij zegt eerst het antwoord, kort en warm, spreekt eenheden en
  tijden uit zoals je ze zegt, en kent ook morgen en wat iets kost ([142]).
  Met een taalmodel uit Home Assistant (een AI-taak, standaard uit) zegt hij
  het vaste antwoord in eigen woorden; elk getal moet kloppen, anders het vaste
  antwoord. Lampen, scènes en schermen bedien je met een zin, via dezelfde
  deuren als de knoppen; een garagedeur is geen scherm meer ([148]).
  Met je stem: de wand luistert naar "Hé huis" (een eigen getraind wekwoord),
  de telefoon met een microfoonknop; Home Assistant hoort en schrijft uit, in
  huis, en de tekst gaat daarna als een getypte zin verder ([150]). Sinds
  0.80.0 hoort de dienst het wekwoord zelf, met een gevoeligheid per scherm,
  en wacht hij tot je klaar bent met praten (Vlot, Normaal of Rustig);
  wakker zonder vraag sluit stil, en een halve zin wacht op de rest ([208]).
  Een gevoel is een opdracht ("het is donker in de keuken"), licht past bij
  het moment, de zithoek is bij naam te bedienen, het huis vraagt door met
  keuzes ("klein of groot?") en stelt 's avonds de sfeerverlichting voor ([209]).
  Tot stap B verwarmt de assistent via de knoppen van het oude systeem, als
  de bewoner dat aanzet: een graad hoger tot 22:00, daarna terug ([210]).
  Met de hand kan elk klimaatapparaat, tot een eindtijd: via zijn knop, en een
  airco op verwarmen ook zelf, met een eigen smalle deur ([235]).
  De dienst verstaat zelf met Whisper in huis, rechtstreeks; meer screens gaan
  samen, en het venster sluit na een opdracht ([211]). De stem kies je bij
  Functies › Stem en luisteren, vrouw of man, Google HD of in huis, met een
  voorbeeld om te horen ([212]). De assistent onthoudt het gesprek, doet meer
  in één zin, maakt met een taalmodel een plan of beantwoordt vragen over
  vandaag en gisteren, en "doe maar terug" zet het weer zoals het was ([213]).
  Met geluid in de kamer is je eigen stem de maat voor het einde van je zin,
  en een bijna goed verstaan woord wordt ook op klank rechtgezet, zodat het
  snelle Whisper-model volstaat ([215]); wat small-int8 vast verkeerd hoort
  ("IJko", "schreeuwen"), staat in een eigen lijst ([233]). Te doen: herinneringen die de wand
  hardop zegt en naar je telefoon gaan, de boodschappen en to-do van Home
  Assistant, en het afval en je agenda's, met je stem en in een eigen tab
  Te doen; de instellingen van de assistent staan bij Instellingen ›
  Assistent ([216], [217]), die van Te doen bij Extra's ([407]). Bovenaan Te doen staat wat nu moet: lege
  batterijen, filters die schoon moeten en het afval, tot het in orde is ([393]).
  Een opdracht kan ook later: op een tijd of na
  zonsondergang, en wat gepland staat zie je bij Te doen ([218]); ook steeds,
  met de zon en minuten, te pauzeren en aan te passen op Vast en gepland
  ([234]). Wie thuis
  is, ziet zijn eigen agenda's ook op de wand ([219]).
- **Een kamer doet mee** met de regeling van een andere kamer, zoals een
  slaapkamer met de airco in de wasruimte ([142]).
- **Comfort per bewoner:** wie hier woont staat op volgorde; de eerste die
  thuis is, bepaalt het comfort, na tien minuten rust. Bewoners komen erbij
  door één keer in te loggen; de wand is een scherm. De hele app vraagt een
  inlog; de assistent van Home Assistant heeft een sleutel ([147]). Een scherm
  krijgt bij Bewoners een andere naam, of gaat weg ([149]). Een account zonder
  persoon in Home Assistant is een gast; alleen de hoofdgebruiker maakt er een
  bewoner van, en een gast verandert geen instellingen ([151]). Sinds 0.247.0
  is Bewoners één lijst met bewoners, gasten en schermen, en voeg je een gast
  toe die alleen een tracker heeft, zonder account; die telt mee als iemand
  thuis. Sinds 0.248.0 bedient een gast die thuis is alles met een knop,
  verandert alleen de hoofdgebruiker of een beheerder instellingen, en kun je
  op de wand alleen bedienen als er alleen gasten thuis zijn ([351]). Sinds
  0.304.0 staat bij Iemand toevoegen ook Een scherm, en maakt de hoofdgebruiker
  een ingelogde gast een scherm ([401]). Sinds 0.305.0 kies je daar ook een
  account uit Home Assistant dat SunArc nog niet kent, en is dat meteen een
  scherm ([402]). Sinds 0.328.0 is Iemand toevoegen een eigen pagina in de stijl van Inrichten: wie het is, wat het
  wordt, thuis of weg (met de app of de wifi), en een code voor de telefoon ([441]).
- **Comfort uit de app gaat voor** de helpers van het oude systeem; het huis
  heeft een voordeur, de meterkast, de camera, de tuin en de buitenunits zoals
  ze zijn ([143]).
- **Meldingen op de telefoon,** via de app van Home Assistant en alleen vanuit
  de add-on: rook en een haperende regeling meteen, ook 's nachts; batterij,
  filter en een nieuwe versie overdag, per bewoner te kiezen bij Jij ([79],
  [183]). Zonder verbinding toont
  de tablet de laatste stand, gemarkeerd ([82]).

## Veiligheid

- **De schaduw schrijft niet naar Home Assistant,** en dat is een grens in de
  code ([15]). Er zijn zes smalle deuren, elk getest: de onboarding achter
  Ingress ([42]), gevoel ([84]), indeling ([96]) en "klaar voor" bij de droger
  ([101]) naar eigen bestanden, lampen aan en uit ([97]) en de scènes van de
  eigen ruimtes ([100]). De eigen add-on bijwerken mag alleen met
  `update.install` op zijn eigen update ([171]), en zoeken met
  `homeassistant.update_entity` op diezelfde update ([249]). Laden met de hand heeft een
  eigen deur: de laadstroom, de laadschakelaar en de pauzeknoppen van een
  laadpaal die de bewoner toeliet ([262]). Klimaat en screens blijven
  dicht tot B.
- **De deuren van de add-on** staan op een eigen server, zoals de NAS, alleen
  open met `HEMS_DEUREN=1`, met een waarschuwing bij het opstarten; in de
  add-on staan ze open zoals voorheen ([309]). Met `HEMS_LOKAAL_LEZEN=1`
  mag een verzoek dat alleen leest en van de server zelf komt, zonder inlog:
  zo kan wie op de server is meekijken; bedienen vraagt altijd een inlog
  ([311]).
- **De weergave luistert,** maar alleen om te lezen ([23]). De hele app vraagt
  een inlog met je Home Assistant-account, ook kijken ([147]); de dienst
  antwoordt alleen op bekende hostnamen ([99]).
- **Licht in kleur en wit gaat door de deur van de lampen; Hue-scènes van de
  eigen ruimtes krijgen een eigen smalle deur** ([100]).
- **De ruwe export van Home Assistant** hoort niet in git ([38]).
- **In de add-on** opent de app via Ingress; een eigen link pas met een eigen
  inlog ([77]). Iedereen in huis bedient, één beheert ([80]). Het paneel staat
  bij iedereen met een account in de zijbalk; beheerder is ook achter Ingress
  wie dat in Home Assistant is, en een gast blijft een gast ([161]). Achter
  Ingress neemt de add-on alleen aan wat van de Supervisor komt; een andere
  add-on op het interne netwerk krijgt nee, ook met een kop die een account
  noemt ([379]).

## Uitrol en beheer

- **De NAS draait,** de add-on wacht tot B ([53]). De Pi kan het aan, gemeten
  ([17b]), anders dan eerst gevreesd ([17]). De add-on is dezelfde dienst
  ([36]), platgeslagen voor de Supervisor ([37]).
- **`deploy.sh`** weet wat er draait ([19]), staat buiten `src/` ([20]), behandelt
  het compose-bestand als bouwinstructie ([25]), vraagt het nieuwe image of het
  de configuratie snapt ([33]), haalt alleen op wat de server draait ([35]), en
  kent de valkuilen van de Taakplanner ([22]).
- **De configuratie** blijft op de NAS buiten git ([21]). Een bewaking tegen
  vastlopen ([18]) en een mail als de opname stilvalt ([67]).
- **Echt schakelen** in dit huis pas met een complete winter en alle functies
  ([64]). Dat is het bewijs van dit ene huis, geen regel voor elk huis ([312]).

## Kwaliteitsbewaking

- **De CI staat vóór de NAS:** alleen groen schuift `stable` op ([54]), na
  een push naar `beta` ([152]). De
  pagina en `deploy.sh` worden ook getest ([69]); een mislukte paginatest laat
  een trace achter.
- **Regels voor elke toestand** over duizenden gegenereerde standen ([56]), een
  linter met een handvol regels ([57]), en de opstart als één zuivere functie
  ([55]).
- **Namen in het Engels,** de rest in het Nederlands ([59]).
- **De geschiedenis in het besluitenlog:** commentaar zegt wat het nu doet,
  zonder datum of naam; een teller laat dat alleen afnemen. Wat er per versie
  nieuw is, staat als gegevens in `backend/src/nieuw.json` ([340]).
- **Kleinere bestanden:** HTTP, de live-verbinding en de opties van de
  webserver staan apart van `server.ts`; de routes per onderwerp in
  `web/routes/`, met een gedeelde context (`web/diensten.ts`); en wat in
  `main.ts` op zichzelf staat in eigen, getoetste bestanden ([180]).

<!-- links:begin -->
[1]: DECISIONS.md#1-weg-van-yaml-niet-omdat-het-niet-werkte
[2]: DECISIONS.md#2-een-pure-kern
[3]: DECISIONS.md#3-een-vermogensbudget-in-plaats-van-een-vlag
[4]: DECISIONS.md#4-strategieën-stellen-voor-één-arbiter-beslist
[5]: DECISIONS.md#5-afwezigheid-van-vraag-is-niet-de-taak-van-een-strategie
[6]: DECISIONS.md#6-tijd-is-invoer-ook-buiten-de-kern
[7]: DECISIONS.md#7-een-fout-hoort-luid-te-falen
[8]: DECISIONS.md#8-handmatig-is-een-modus-waarin-de-regeling-zich-terugtrekt
[8b]: DECISIONS.md#8b-de-knop-staat-op-twee-plekken-de-vertaling-keek-er-maar-naar-één
[9]: DECISIONS.md#9-configuratie-als-json-niet-yaml-niet-meteen-een-database
[10]: DECISIONS.md#10-validatie-met-de-hand-zonder-bibliotheek
[11]: DECISIONS.md#11-het-logboek-is-zelfvoorzienend
[12]: DECISIONS.md#12-episodes-geen-percentages
[13]: DECISIONS.md#13-meten-en-de-beperkingen-erbij-vermelden
[14]: DECISIONS.md#14-geen-rc-model-per-huis
[15]: DECISIONS.md#15-schaduwmodus-schrijft-niet-structureel
[16]: DECISIONS.md#16-filteren-op-wat-ons-aangaat
[17]: DECISIONS.md#17-op-de-nas-niet-op-de-pi
[17b]: DECISIONS.md#17b-gemeten-en-de-vrees-blijkt-ongegrond
[18]: DECISIONS.md#18-een-bewaking-tegen-vastlopen
[19]: DECISIONS.md#19-het-uitrolscript-weet-wat-er-draait
[20]: DECISIONS.md#20-het-uitrolscript-staat-buiten-src
[21]: DECISIONS.md#21-de-configuratie-blijft-buiten-git-op-de-nas
[22]: DECISIONS.md#22-de-taakplanner-is-een-andere-omgeving-dan-een-shell
[23]: DECISIONS.md#23-de-schaduwdienst-gaat-luisteren-maar-alleen-om-te-lezen
[24]: DECISIONS.md#24-tailwind-met-een-bouwstap-niet-via-een-cdn
[25]: DECISIONS.md#25-het-compose-bestand-is-een-bouwinstructie-geen-voorkeur
[26]: DECISIONS.md#26-de-terugblik-hoort-bij-de-weergave-maar-is-een-andere-waarheid
[27]: DECISIONS.md#27-de-datasetmeter-meet-dekking-niet-duur
[27b]: DECISIONS.md#27b-het-eerste-getal-was-te-vriendelijk
[28]: DECISIONS.md#28-de-schaduwmodus-is-geen-steiger
[29]: DECISIONS.md#29-twee-applicaties-en-dat-is-geen-tussenoplossing
[30]: DECISIONS.md#30-buitentemperatuur-naar-voren-gehaald
[30b]: DECISIONS.md#30b-en-toen-zochten-we-naar-het-volgende-gat
[31]: DECISIONS.md#31-de-vertaling-had-een-tweede-configuratie-in-zich
[32]: DECISIONS.md#32-wat-in-code-stond-kon-niet-per-woning-verschillen
[33]: DECISIONS.md#33-de-uitrol-vraagt-het-nieuwe-image-of-het-de-oude-configuratie-snapt
[34]: DECISIONS.md#34-hybride-saas--verborgen-ha-met-een-dunne-agent
[35]: DECISIONS.md#35-een-server-draagt-alleen-wat-hij-draait
[36]: DECISIONS.md#36-de-add-on-is-dezelfde-dienst-niet-een-tweede
[37]: DECISIONS.md#37-de-add-on-wordt-platgeslagen-voordat-de-supervisor-hem-bouwt
[38]: DECISIONS.md#38-de-ruwe-ha-export-hoort-niet-in-versiebeheer
[39]: DECISIONS.md#39-de-modus-en-de-timers-horen-bij-de-dienst-niet-bij-home-assistant
[40]: DECISIONS.md#40-het-schema-weigert-alleen-nog-op-wat-er-echt-niet-zonder-kan
[41]: DECISIONS.md#41-de-ontdekking-stelt-voor-en-besluit-niet
[42]: DECISIONS.md#42-de-weergave-mag-schrijven-waar-home-assistant-de-deur-bewaakt
[43]: DECISIONS.md#43-een-meetwaarde-mag-in-een-attribuut-zitten
[44]: DECISIONS.md#44-de-assistent-is-een-vierde-voorsteller-geen-baas
[45]: DECISIONS.md#45-een-bewoner-ziet-nooit-een-entity-id
[46]: DECISIONS.md#46-het-huis-leert-wat-het-ís-niet-wat-het-moet-doen
[47]: DECISIONS.md#47-de-opbrengst-van-de-panelen-is-de-instralingsmeter
[48]: DECISIONS.md#48-de-dataset-komt-er-met-een-knop-uit-als-targz
[49]: DECISIONS.md#49-de-schaduw-meet-zijn-eigen-geschiedenis
[49b]: DECISIONS.md#49b-de-veronderstelling-blijft-bij-de-meter-en-bij-de-bewoner
[50]: DECISIONS.md#50-comfort-mag-koelen-boven-een-plafond-ook-op-netstroom
[51]: DECISIONS.md#51-starten-vraagt-meer-dan-draaien
[52]: DECISIONS.md#52-de-dienst-legt-de-ruwe-historie-zelf-vast
[53]: DECISIONS.md#53-de-nas-is-de-primaire-omgeving-de-add-on-wacht-tot-stap-b
[54]: DECISIONS.md#54-een-machine-kijkt-mee
[55]: DECISIONS.md#55-de-opstart-is-één-zuivere-functie
[56]: DECISIONS.md#56-regels-die-voor-elke-toestand-gelden
[57]: DECISIONS.md#57-een-linter-met-een-handvol-regels
[58]: DECISIONS.md#58-dagen-ouder-dan-een-week-worden-gecomprimeerd
[59]: DECISIONS.md#59-namen-in-het-engels-de-rest-in-het-nederlands
[60]: DECISIONS.md#60-de-schaduw-gebruikt-zijn-eigen-stabilisatietimer
[61]: DECISIONS.md#61-parkeren-start-de-stabilisatie
[62]: DECISIONS.md#62-de-eigen-stand-overleeft-een-herstart
[63]: DECISIONS.md#63-de-terugblik-gaat-verder-waar-hij-was
[64]: DECISIONS.md#64-echt-schakelen-pas-met-een-complete-winter-en-alle-functies
[65]: DECISIONS.md#65-wat-het-thermisch-model-nodig-heeft-wordt-nu-al-vastgelegd
[66]: DECISIONS.md#66-bij-elk-besluit-is-na-te-gaan-welke-versie-het-nam
[67]: DECISIONS.md#67-een-mail-als-de-opname-stilvalt
[68]: DECISIONS.md#68-hooguit-één-start-per-beslissing
[69]: DECISIONS.md#69-ook-de-pagina-en-deploysh-worden-getest
[70]: DECISIONS.md#70-elke-opstelling-werkt-de-regeling-doet-wat-de-opstelling-toelaat
[71]: DECISIONS.md#71-de-schetsen-van-de-app-zijn-de-maatstaf
[72]: DECISIONS.md#72-kamers-en-zones-horen-bij-de-app-home-assistant-levert-de-apparaten
[73]: DECISIONS.md#73-elk-huis-doorloopt-drie-fasen-en-de-bewoner-doet-vanaf-dag-één-mee
[74]: DECISIONS.md#74-wie-zelf-ingrijpt-wordt-herkend-en-met-rust-gelaten
[75]: DECISIONS.md#75-een-opdracht-aan-de-assistent-wordt-een-ingreep-met-een-eindtijd
[76]: DECISIONS.md#76-de-testpagina-is-een-prototype-de-echte-app-krijgt-een-bewonerscontract
[77]: DECISIONS.md#77-de-add-on-opent-via-home-assistant-een-eigen-link-pas-met-een-eigen-inlog
[78]: DECISIONS.md#78-geavanceerde-functies-volgen-uit-wat-het-huis-heeft-ingrijpende-vragen-een-bewuste-keuze
[79]: DECISIONS.md#79-wat-een-pushmelding-krijgt-en-wat-in-de-app-blijft
[80]: DECISIONS.md#80-iedereen-in-huis-bedient-één-beheert
[81]: DECISIONS.md#81-een-zone-met-meer-sensoren-koelt-op-de-warmste-en-verwarmt-op-de-koudste
[82]: DECISIONS.md#82-zonder-verbinding-toont-de-tablet-de-laatste-stand-gemarkeerd
[83]: DECISIONS.md#83-ruwe-data-twee-jaar-daarna-samengevat
[84]: DECISIONS.md#84-gevoel-en-toelichting-mogen-deze-winter-via-de-testpagina-naar-een-eigen-bestand
[85]: DECISIONS.md#85-bij-zon-over-eerst-comfort-dan-de-batterij-dan-de-auto
[86]: DECISIONS.md#86-de-app-is-vanaf-het-begin-toegankelijk-en-tweetalig
[87]: DECISIONS.md#87-donker-met-later-een-lichte-versie-en-een-eigen-accentkleur
[88]: DECISIONS.md#88-de-app-noemt-alleen-een-oorzaak-die-gemeten-is
[89]: DECISIONS.md#89-elke-omvormer-werkt-de-app-meet-hoe-snel-de-zonnesensor-is-en-wijst-de-lokale-weg
[90]: DECISIONS.md#90-alleen-sturen-wat-afwijkt-slimmere-timing-moet-eerst-in-de-replay-winnen
[91]: DECISIONS.md#91-de-add-on-krijgt-een-eigen-integratie-de-bewoner-plakt-geen-yaml
[92]: DECISIONS.md#92-zonwering-hoort-bij-het-klimaat-verlichting-regelt-smart-climate-niet
[93]: DECISIONS.md#93-hoe-het-huis-en-de-panelen-liggen-meet-de-app-zelf-de-bewoner-bevestigt
[94]: DECISIONS.md#94-de-schaduwweergave-is-voor-de-cijfers-de-proefomgeving-voor-de-app
[95]: DECISIONS.md#95-etage-kamer-en-zone-een-vaste-opbouw-in-de-app-herkend-uit-home-assistant
[96]: DECISIONS.md#96-stap-c-loopt-naast-de-schaduw-en-b-indelen-kan-al-in-de-proefomgeving
[97]: DECISIONS.md#97-lampen-aan-en-uit-vanuit-de-app-alles-groepen-zijn-geen-lamp
[98]: DECISIONS.md#98-uitstelbare-apparaten-de-droger-draait-op-zon-via-de-arbiter
[99]: DECISIONS.md#99-bedienen-vraagt-een-inlog-met-je-home-assistant-account-kijken-blijft-open
[100]: DECISIONS.md#100-licht-in-kleur-en-wit-en-de-scènes-van-hue-aanvulling-op-97
[101]: DECISIONS.md#101-klaar-voor-bij-de-droger-is-per-keer-te-kiezen
[102]: DECISIONS.md#102-opbrengst-meters-en-prijzen-in-de-app-de-cijfers-uit-home-assistant
[103]: DECISIONS.md#103-de-zon-en-je-aansluiting-de-app-vraagt-de-regeling-vult-aan-waar-de-configuratie-zwijgt
[104]: DECISIONS.md#104-ontwerp-2-is-de-maatstaf-en-de-schets-is-de-code
[105]: DECISIONS.md#105-het-weer-van-de-komende-dagen-met-wat-de-panelen-dan-leveren
[106]: DECISIONS.md#106-de-cameras-bekijken-in-de-app-alleen-lezen-en-alleen-met-inlog
[107]: DECISIONS.md#107-aanbellen-het-beeld-van-de-deurbel-meteen-op-het-scherm
[108]: DECISIONS.md#108-https-in-het-tailnet-met-tailscale-serve
[109]: DECISIONS.md#109-wat-van-dit-huis-is-wordt-een-instelling-cameras-en-de-deurbel-eerst
[110]: DECISIONS.md#110-prijzen-zoals-op-het-contract-normaal-en-dal-salderen-vaste-posten
[111]: DECISIONS.md#111-licht-bedienen-en-de-weerbron-zijn-een-functie
[112]: DECISIONS.md#112-etages-vrij-toevoegen-met-de-vaste-namen-als-voorstel
[113]: DECISIONS.md#113-meer-buitenruimtes-in-de-tekening-en-alleen-weer-van-weerdiensten
[114]: DECISIONS.md#114-inrichten-een-wizard-over-de-schermen-die-er-al-zijn
[115]: DECISIONS.md#115-de-assistent-leest-een-vraag-in-eigen-woorden-met-een-woordzoeker
[116]: DECISIONS.md#116-het-jaar-van-opbrengst-begint-op-de-startdatum-van-het-contract
[117]: DECISIONS.md#117-de-hoofdzekering-stel-je-in-de-app-in-die-gaat-voor-de-configuratie
[118]: DECISIONS.md#118-uitrollen-via-een-eigen-add-on-bibliotheek-op-github
[119]: DECISIONS.md#119-kamers-krijgen-een-soort-ingezoomd-staat-de-inrichting-erin
[120]: DECISIONS.md#120-een-liggende-telefoon-toont-de-tabletweergave
[121]: DECISIONS.md#121-schermen-bedien-je-in-de-app-alleen-somfy-io-mag-later-in-de-regeling
[122]: DECISIONS.md#122-batterijen-bij-het-apparaat-en-de-verwarming-met-haar-aanvoertemperatuur
[123]: DECISIONS.md#123-meten-met-per-kamer-zelf-de-sensoren-kiezen
[124]: DECISIONS.md#124-op-de-tablet-volle-vakken-schuiven-het-toetsenbord-verschuift-niets-en-zou-in-de-schaduw
[125]: DECISIONS.md#125-het-screen-zoals-de-schets-en-opbrengst-onthoudt-wat-al-uitgerekend-is
[126]: DECISIONS.md#126-radiatorknoppen-en-ander-klimaat-buiten-de-configuratie-zien-en-vastleggen
[127]: DECISIONS.md#127-het-weer-van-open-meteo-de-batterijlijst-en-een-apparaat-via-twee-koppelingen
[128]: DECISIONS.md#128-wat-je-koos-blijft-staan-het-zonnescherm-het-weer-per-uur-en-een-bredere-wand
[129]: DECISIONS.md#129-drogen-en-het-filter-van-de-airco-gekleurd-licht-en-wat-er-nog-wegviel
[130]: DECISIONS.md#130-instellingen-in-zes-groepen-en-comfort-zet-je-in-de-app
[131]: DECISIONS.md#131-versie-090-één-naam-per-kamer-en-wat-na-een-grondige-test-niet-klopte
[132]: DECISIONS.md#132-verwarmen-en-koelen-per-kamer-op-zon-en-waar-het-werkt
[133]: DECISIONS.md#133-comfort-zegt-wanneer-en-waarmee-aan-en-uit-zon-en-net
[134]: DECISIONS.md#134-voorrang-per-richting-en-hoe-voelt-het-met-een-antwoord
[136]: DECISIONS.md#136-meldingen-in-de-app
[137]: DECISIONS.md#137-verwacht-naast-echt-of-de-zonverwachting-klopte
[138]: DECISIONS.md#138-de-regeling-per-kamer-in-de-app
[139]: DECISIONS.md#139-inrichten-in-één-keer-het-filmpje-en-de-rondleiding
[140]: DECISIONS.md#140-vandaag-is-de-tijd-apparaten-is-het-nu
[141]: DECISIONS.md#141-de-assistent-als-gesprek-met-een-stem
[142]: DECISIONS.md#142-een-kwaliteitsronde-een-kamer-doet-mee-met-een-andere-en-de-assistent-klinkt-als-een-mens
[143]: DECISIONS.md#143-comfort-uit-de-app-gaat-voor-de-oude-helpers-en-het-huis-zoals-het-is
[144]: DECISIONS.md#144-na-inrichten-is-de-app-af-een-film-van-twintig-tellen-en-een-rondleiding-langs-alles
[145]: DECISIONS.md#145-een-zone-heeft-een-soort-en-kamers-en-zones-schuiven
[146]: DECISIONS.md#146-inrichten-zoals-de-schets-en-de-film-als-een-dag-in-je-huis
[147]: DECISIONS.md#147-comfort-per-bewoner-en-inloggen-voor-de-hele-app
[148]: DECISIONS.md#148-de-assistent-zegt-het-in-eigen-woorden-en-bedient-licht-en-schermen-met-een-zin
[149]: DECISIONS.md#149-wanneer-een-batterij-of-filter-een-melding-geeft-een-scherm-beheren-en-een-eigen-comfort-dat-weer-lukt
[150]: DECISIONS.md#150-praten-met-je-stem-de-microfoon-en-hé-huis-op-de-wand
[151]: DECISIONS.md#151-een-gast-zonder-persoon-een-back-up-opnieuw-beginnen-en-een-export-voor-onderzoek
[152]: DECISIONS.md#152-openbaar-en-het-werk-gaat-via-beta
[153]: DECISIONS.md#153-de-add-on-komt-kant-en-klaar-van-github
[154]: DECISIONS.md#154-de-add-on-opent-de-app-en-een-leeg-huis-begint-met-een-welkom
[155]: DECISIONS.md#155-volledig-scherm-in-home-assistant-per-apparaat
[156]: DECISIONS.md#156-de-eerste-dag-uit-home-assistant-en-een-back-up-met-zijn-configuratie
[157]: DECISIONS.md#157-hoe-de-panelen-liggen-gemeten-uit-tien-dagen-opbrengst-de-bewoner-bevestigt
[158]: DECISIONS.md#158-inrichten-overal-terug-en-volgende-en-wat-de-bewoner-tegenkwam
[159]: DECISIONS.md#159-thuis-op-de-telefoon-de-assistent-altijd-in-beeld
[160]: DECISIONS.md#160-smart-climate-los-op-de-telefoon-een-eigen-poort-in-de-add-on-via-tailscale
[161]: DECISIONS.md#161-het-paneel-voor-iedereen-en-achter-ingress-de-rol-uit-home-assistant
[162]: DECISIONS.md#162-thuis-naar-eigen-smaak-kaarten-en-favorieten-per-account-en-voor-de-wand
[163]: DECISIONS.md#163-een-groep-instellingen-de-delen-onder-elkaar-een-deel-als-eigen-scherm
[164]: DECISIONS.md#164-de-wand-als-niemand-kijkt-en-de-weergave-per-account
[165]: DECISIONS.md#165-het-scherm-aan-de-wand-always-on-overdag-en-s-avonds-s-nachts-uit
[166]: DECISIONS.md#166-negentien-punten-van-de-bewoner-assistent-huis-inrichten-en-de-wand
[167]: DECISIONS.md#167-achttien-punten-van-de-bewoner-de-wand-de-droger-instellingen-en-inrichten
[168]: DECISIONS.md#168-favorieten-per-kamer-en-de-dagstand-en-avondstand-van-de-wand
[169]: DECISIONS.md#169-wie-er-thuis-is-en-wiens-comfort-geldt-rondjes-en-een-blad
[170]: DECISIONS.md#170-favorieten-met-paginas-rookmelders-de-gevel-op-de-kaart-en-wat-de-wand-liet-liggen
[171]: DECISIONS.md#171-bijwerken-vanuit-de-app-een-melding-wat-er-nieuw-is-en-een-knop
[172]: DECISIONS.md#172-de-app-is-af-opruimen-wat-er-nog-komt-en-talen-later
[173]: DECISIONS.md#173-sneller-bewaren-inpakken-en-het-huis-één-keer-uitrekenen
[174]: DECISIONS.md#174-het-huis-en-wie-er-thuis-is-live
[175]: DECISIONS.md#175-op-je-startscherm-en-de-favorieten-zoals-de-kaart
[176]: DECISIONS.md#176-apparaten-op-zon-in-de-voorrang-een-lijst-op-zon
[177]: DECISIONS.md#177-universeel-deel-1-het-wekwoord-mee-assist-zonder-nas-en-meldingen-live
[178]: DECISIONS.md#178-universeel-deel-2-regels-per-land-meer-merken-en-het-typeplaatje
[179]: DECISIONS.md#179-klaarzetten-in-home-assistant-bij-wat-je-huis-kan
[180]: DECISIONS.md#180-de-twee-grootste-bestanden-opgeknipt-zonder-dat-er-iets-verandert
[181]: DECISIONS.md#181-een-profiel-per-bewoner-licht-of-donker-een-eigen-kleur-en-de-wand-volgt-wie-er-geldt
[182]: DECISIONS.md#182-vier-kaarten-voor-thuis-de-auto-de-batterij-deze-maand-en-de-deurbel
[183]: DECISIONS.md#183-meldingen-op-de-telefoon-via-de-app-van-home-assistant
[184]: DECISIONS.md#184-de-integratie-smart-climate-assist-zonder-yaml
[185]: DECISIONS.md#185-meertalig-het-fundament-met-thuis-als-proef
[186]: DECISIONS.md#186-warmte-bewaren-de-boiler-en-de-jacuzzi-op-zon
[187]: DECISIONS.md#187-huis-30-het-huis-als-eiland-kaarten-smal-of-breed-en-de-panelen-op-elk-dak
[188]: DECISIONS.md#188-in-de-schaduw-zegt-de-app-wat-er-echt-gebeurt-als-het-klopt
[189]: DECISIONS.md#189-de-kaarten-op-de-wand-als-tegel-en-een-kaart-boiler
[190]: DECISIONS.md#190-inrichten-30-acht-hoofdstukken-en-het-huis-groeit-mee-op-zijn-eiland
[191]: DECISIONS.md#191-huis-30-overal-het-eiland-is-de-standaard-van-de-tekening
[192]: DECISIONS.md#192-sluipverbruik-elke-nacht-gemeten-een-eigen-scherm-onder-opbrengst-en-een-melding-als-het-opvalt
[193]: DECISIONS.md#193-kamers-en-indeling-als-groep-en-één-lijstje-voor-wat-er-rond-het-huis-is
[194]: DECISIONS.md#194-een-huis-zonder-slimme-regeling-de-app-draait-ook-zonder-zones
[195]: DECISIONS.md#195-wat-beweegt-in-een-eigen-laag-het-huis-weer-licht-genoeg-voor-een-tablet-aan-de-wand
[196]: DECISIONS.md#196-een-huis-zonder-slimme-meter-of-zonder-panelen
[197]: DECISIONS.md#197-wat-elk-apparaat-kan-de-klimaatstap-per-merk-in-inrichten
[198]: DECISIONS.md#198-wat-de-wand-zegt-de-zon-op-zijn-plek-de-deurbel-meteen-en-feestdagen-in-het-huis
[199]: DECISIONS.md#199-de-wand-neemt-alle-persoonlijke-instellingen-over-van-wie-hij-volgt
[200]: DECISIONS.md#200-de-film-als-trailer-en-een-groot-welkom-bij-inrichten
[201]: DECISIONS.md#201-de-kaart-cameras-zoveel-cameras-als-je-wilt-met-wat-ze-zien
[202]: DECISIONS.md#202-klaarzetten-voor-iedereen-de-assistent-met-één-knop-volledig-scherm-een-eigen-account-voor-de-wand
[203]: DECISIONS.md#203-de-stem-van-het-apparaat-zelf-of-helemaal-in-huis
[204]: DECISIONS.md#204-de-standaard-voor-een-nieuw-huis-en-terug-naar-standaard
[205]: DECISIONS.md#205-het-dak-volgt-het-huis-en-de-ring-van-de-zon
[206]: DECISIONS.md#206-buiten-op-thuis-de-tuin-in-zones-een-blad-per-deel-en-alles-buiten-uit
[207]: DECISIONS.md#207-sluipverbruik-dat-vaak-terugkomt-de-wand-in-fully-kiosk-en-een-qa-ronde
[208]: DECISIONS.md#208-luisteren-in-de-dienst-het-wekwoord-met-een-schuif-en-wachten-tot-je-klaar-bent
[209]: DECISIONS.md#209-een-assistent-die-meedenkt-een-gevoel-wordt-een-opdracht-licht-dat-bij-het-moment-past-en-doorvragen
[210]: DECISIONS.md#210-de-klimaatbrug-tot-stap-b-via-de-knoppen-van-het-oude-systeem
[211]: DECISIONS.md#211-sneller-verstaan-de-screens-samen-en-het-venster-dicht-na-een-opdracht
[212]: DECISIONS.md#212-de-stem-kiezen-en-stem-en-luisteren-op-één-plek
[213]: DECISIONS.md#213-het-brein-een-gesprek-meer-in-één-zin-en-doe-maar-terug
[214]: DECISIONS.md#214-hoe-ver-je-huis-is-de-zonnewaaier
[215]: DECISIONS.md#215-sneller-verstaan-het-einde-van-je-zin-bij-geluid-en-rechtzetten-op-klank
[216]: DECISIONS.md#216-te-doen-herinneringen-de-lijsten-van-home-assistant-en-afval-en-agenda
[217]: DECISIONS.md#217-te-doen-als-eigen-tab-en-de-assistent-als-groep-bij-instellingen
[218]: DECISIONS.md#218-later-uitvoeren-afvinken-op-uid-en-de-afgevinkte-weghalen
[219]: DECISIONS.md#219-je-eigen-agendas-op-de-wand-als-je-thuis-bent
[220]: DECISIONS.md#220-wat-een-nieuwe-gebruiker-tegenkwam
[221]: DECISIONS.md#221-groepen-van-zigbee2mqtt-en-de-rest-van-de-beoordeling
[222]: DECISIONS.md#222-sunarc-een-nieuwe-naam-en-een-eigen-teken
[223]: DECISIONS.md#223-de-licentie-agpl-30
[224]: DECISIONS.md#224-de-assistent-bij-screens-en-tijden-en-de-zon-als-stem
[225]: DECISIONS.md#225-sfeerzinnen-menselijker-en-wisselend
[226]: DECISIONS.md#226-rust-op-thuis-apparaten-en-vandaag-en-wat-nu-speelt-bovenaan
[227]: DECISIONS.md#227-instellingen-zonder-doorlopen-en-terug-naar-dezelfde-stap-van-inrichten
[228]: DECISIONS.md#228-minder-bubbels
[229]: DECISIONS.md#229-twee-paginas-rustiger-wat-je-huis-kan-en-hoe-ver-je-huis-is
[230]: DECISIONS.md#230-een-thuisbatterij-op-je-eigen-uren
[231]: DECISIONS.md#231-hoe-je-huis-warmte-vasthoudt-het-thermisch-model-leert-en-laat-zien
[232]: DECISIONS.md#232-het-logo-naast-de-klok-en-over-deze-app
[233]: DECISIONS.md#233-wat-whisper-vast-verkeerd-hoort-rechtzetten
[234]: DECISIONS.md#234-vast-en-gepland-herhalen-de-zon-met-minuten-en-aanpassen
[235]: DECISIONS.md#235-klimaat-met-de-hand-elk-apparaat-via-de-knop-of-direct-met-een-eindtijd
[236]: DECISIONS.md#236-klaar-om-te-delen-apparmor-één-ondertekend-image-experimenteel-en-een-verzorgde-repository
[237]: DECISIONS.md#237-het-voorbeeldhuis-de-app-op-een-nagemaakt-home-assistant-met-een-dag-om-door-te-spelen
[238]: DECISIONS.md#238-eén-blad-per-apparaat-klimaat-tot-het-doel-en-sunarc-start-de-droger
[239]: DECISIONS.md#239-wat-de-app-zegt-klopt-met-wat-er-in-huis-gebeurt
[240]: DECISIONS.md#240-nieuw-in-vast-en-gepland-zeg-het-of-kies-het-zelf-in-vier-stappen
[241]: DECISIONS.md#241-de-integratie-heet-sunarc-en-gaat-naar-de-standaardlijst-van-hacs
[242]: DECISIONS.md#242-uit-de-leerstand-één-image-en-vandaag-van-vóór-het-openen
[243]: DECISIONS.md#243-weer-in-het-voorbeeldhuis
[244]: DECISIONS.md#244-een-taak-als-één-zin-en--nieuw-op-te-doen
[245]: DECISIONS.md#245-te-doen-in-drie-kolommen-witgoed-altijd-aan-te-tikken
[246]: DECISIONS.md#246-klaarzetten-per-niveau
[247]: DECISIONS.md#247-eén-iconenset-duotoon
[248]: DECISIONS.md#248-de-netmeter-en-de-omvormers-kies-je-in-de-app
[249]: DECISIONS.md#249-zoeken-naar-updates-en-opnieuw-starten-vanuit-de-app
[250]: DECISIONS.md#250-meld-een-probleem-apparaatgegevens-en-warmtepompen
[251]: DECISIONS.md#251-een-prijs-per-uur-de-kosten-zoals-home-assistant-ze-telt
[252]: DECISIONS.md#252-terugzeggen-na-een-opgeloste-melding
[253]: DECISIONS.md#253-het-logboek-delen-bij-een-melding
[254]: DECISIONS.md#254-daken-en-panelen-elk-dakvlak-apart-ontwerp
[255]: DECISIONS.md#255-opbrengst-het-stroombeeld-vertelt-meer-opgewekt-uit-de-omvormer
[256]: DECISIONS.md#256-de-kaart-is-experimenteel-met-3d-bag-naast-openstreetmap
[257]: DECISIONS.md#257-drie-fouten-van-testers-het-gevoel-meten-met-en-een-plat-dak
[258]: DECISIONS.md#258-wat-er-nieuw-is-één-overzicht-per-uitgave-op-main
[259]: DECISIONS.md#259-auto-en-laadpaal-een-eigen-pagina-en-met-de-hand-laden-ontwerp
[260]: DECISIONS.md#260-je-dag-als-eigen-stap-en-hoe-warm-per-kamer
[261]: DECISIONS.md#261-wat-kan-bij-jouw-huis-de-kaarten-nagaan-de-bewoner-kiest
[262]: DECISIONS.md#262-laden-met-de-hand-een-smalle-deur-naar-de-laadpaal
[263]: DECISIONS.md#263-meldingen-van-de-auto-en-kabel-vergeten-om-een-vaste-tijd
[264]: DECISIONS.md#264-een-slimme-stekker-als-apparaat-op-zon
[265]: DECISIONS.md#265-een-slimme-stekker-met-de-hand-een-smalle-deur-per-stekker
[266]: DECISIONS.md#266-een-slimme-stekker-op-vaste-tijden-bij-vast-en-gepland
[267]: DECISIONS.md#267-een-slimme-stekker-op-zon-met-een-minimum-en-sunarc-schakelt-hem-echt
[268]: DECISIONS.md#268-het-stekkerblad-zegt-wat-je-wilt-herhalen-kan-erin-en-scènes-horen-bij-de-lampen
[269]: DECISIONS.md#269-buiten-heeft-echte-plekken-voor-apparaten-ook-zonder-gebied-in-home-assistant
[270]: DECISIONS.md#270-de-thuisaccu-staat-in-de-tekening-op-de-plek-die-de-bewoner-kiest
[271]: DECISIONS.md#271-een-thuisaccu-zelf-kiezen-bij-energie-ook-uit-losse-sensoren
[272]: DECISIONS.md#272-de-thuisaccu-telt-mee-in-de-cijfers
[273]: DECISIONS.md#273-de-stromen-van-en-naar-de-thuisaccu-in-de-tekening-en-bij-nu
[274]: DECISIONS.md#274-de-regeling-kijkt-in-de-schaduw-mee-met-de-thuisaccu
[275]: DECISIONS.md#275-meer-thuisaccus-samen-met-hun-maat-en-wat-ze-leverden
[276]: DECISIONS.md#276-meldingen-over-de-thuisaccu
[277]: DECISIONS.md#277-easee-met-de-hand-via-de-eigen-dienst-van-easee
[278]: DECISIONS.md#278-de-stand-van-evcc-met-de-hand
[279]: DECISIONS.md#279-de-balk-van-de-dag-in-het-blad-laden
[280]: DECISIONS.md#280-laden-met-de-hand-met-een-zin
[281]: DECISIONS.md#281-de-airco-springt-niet-bij-tijdens-voorverwarmen
[282]: DECISIONS.md#282-voorverwarmen-krijgt-een-eigen-temperatuur-bij-dagdelen
[283]: DECISIONS.md#283-bijspringen-per-kamer-bij-regeling--klimaat
[284]: DECISIONS.md#284-het-stroombeeld-noemt-elk-apparaat-bij-jaar-hele-euros
[285]: DECISIONS.md#285-een-geplande-scène-noemt-zijn-kamer-en-lampen
[286]: DECISIONS.md#286-de-stand-van-het-huis-zegt-wat-er-meespeelt
[287]: DECISIONS.md#287-handmatig-koelen-en-vakantie-bij-de-stand
[288]: DECISIONS.md#288-je-huis-op-maat-vorm-etages-kamers-als-vakken-en-de-plek-van-apparaten
[289]: DECISIONS.md#289-helpen-bij-de-cv-los-van-de-kamer-en-de-airco-draait-door-tot-zijn-kamer-warm-is
[290]: DECISIONS.md#290-een-stekker-op-zon-met-één-schakelaar-en-op-zon-gaat-meteen-in
[291]: DECISIONS.md#291-een-radiatorknop-of-een-gasketel-helpt-niet-op-zon
[292]: DECISIONS.md#292-helpen-bij-de-cv-gebouwd-elke-airco-voor-zijn-eigen-kamer
[293]: DECISIONS.md#293-apparaten-in-soorten-een-eigen-scherm-toevoegen-en-schakelaars
[294]: DECISIONS.md#294-apparaten-in-soorten-gebouwd-met-alle-lampen-per-kamer
[295]: DECISIONS.md#295-apparaat-toevoegen-een-eigen-scherm
[296]: DECISIONS.md#296-de-soorten-op-apparaten-filteren-in-plaats-van-springen
[297]: DECISIONS.md#297-schakelaars-vinden-instellen-bij-toevoegen-en-met-de-hand-schakelen
[298]: DECISIONS.md#298-een-blad-voor-elk-apparaat-en-het-vermogen-invullen-bij-een-schakelaar
[299]: DECISIONS.md#299-het-kinderslot-in-het-blad-van-een-thermostaat-of-witgoed
[300]: DECISIONS.md#300-een-kachel-uit-meer-delen-ir-knoppen-de-stekker-en-de-temperatuur
[301]: DECISIONS.md#301-een-laadpaal-uit-losse-sensoren
[302]: DECISIONS.md#302-de-fasekaart-hoe-vol-elke-fase-is
[303]: DECISIONS.md#303-helpen-bij-de-cv-doordraaien-en-de-dag-in-het-blad-van-de-airco
[304]: DECISIONS.md#304-een-schakelaar-met-een-ingevuld-vermogen-kan-op-zon
[305]: DECISIONS.md#305-de-laadpaal-in-de-tekening-met-de-stromen-en-een-blad
[306]: DECISIONS.md#306-een-zone-apart-regelen-en-de-radiatorknop-per-zone-met-de-hand
[307]: DECISIONS.md#307-stroom-nu-op-thuis-en-wat-er-hangt-bij-de-plekken-buiten
[308]: DECISIONS.md#308-je-huis-tekenen-één-tekentafel-op-ruitjes-en-het-huis-in-3d-uit-de-tekening
[309]: DECISIONS.md#309-de-deuren-van-de-add-on-ook-op-een-eigen-server-hemsdeuren
[310]: DECISIONS.md#310-geen-nieuwe-functies-tot-januari-en-één-plek-per-onderwerp
[311]: DECISIONS.md#311-lezen-van-binnenuit-op-een-eigen-server-hemslokaallezen
[312]: DECISIONS.md#312-de-wintertest-is-van-dit-huis-een-nieuw-huis-leert-kijkt-mee-en-regelt-als-de-bewoner-dat-kiest
[313]: DECISIONS.md#313-op-thuis-staat-vast-wat-sunarc-doet-en-de-kop-zegt-alleen-wat-echt-gebeurt
[314]: DECISIONS.md#314-wat-niet-klopt-staat-in-de-bel-met-een-knop
[315]: DECISIONS.md#315-de-boiler-staat-in-de-tekening-met-zijn-temperatuur-zijn-doel-en-zijn-stroom
[316]: DECISIONS.md#316-de-woordenlijst-één-woord-per-ding
[317]: DECISIONS.md#317-klimaat-per-kamer-in-één-blad-kamers-en-indeling-is-weg
[318]: DECISIONS.md#318-een-apparaat-stel-je-in-op-zijn-kaart-regeling-is-weg
[319]: DECISIONS.md#319-met-de-hand-drogen-en-ventileren-met-een-airco-en-het-tuinhuis
[320]: DECISIONS.md#320-een-zone-is-een-deel-van-de-kamer-geen-kamer
[321]: DECISIONS.md#321-instellingen-in-vier-tegels
[322]: DECISIONS.md#322-eén-standpagina-wat-je-huis-kan
[323]: DECISIONS.md#323-inrichten-in-zeven-stappen
[324]: DECISIONS.md#324-buiten-als-eigen-tekening-in-je-huis
[325]: DECISIONS.md#325-hulp-op-de-plek
[326]: DECISIONS.md#326-stap-3-af-één-telling-bladen-die-passen-één-woord-en-de-assistent
[327]: DECISIONS.md#327-eén-plek-voor-de-kaart-het-dak-in-je-huis-de-panelen-bij-energie
[328]: DECISIONS.md#328-eén-plek-om-een-auto-laadpaal-of-thuisaccu-toe-te-voegen
[329]: DECISIONS.md#329-dezelfde-vraag-bij-energie-en-bij-inrichten
[330]: DECISIONS.md#330-alles-van-dit-scherm-bij-jij
[331]: DECISIONS.md#331-alles-bij-jij-is-persoonlijk
[332]: DECISIONS.md#332-je-huis--dak-het-dak-en-de-dakkapel
[333]: DECISIONS.md#333-radiatoren-buitenunits-en-dakramen-in-het-getekende-huis
[334]: DECISIONS.md#334-salderen-alleen-nog-bij-gegevens-van-2026-en-eerder
[335]: DECISIONS.md#335-sluipverbruik-een-reden-per-nacht-en-herkennen
[336]: DECISIONS.md#336-een-kanaal-beta-voor-de-proefhuizen-met-home-assistant
[337]: DECISIONS.md#337-de-motor-de-schaduwpagina-in-de-vorm-van-de-app
[338]: DECISIONS.md#338-per-fase-een-meter-en-de-stroom-uit-het-vermogen
[339]: DECISIONS.md#339-bouwstenen-één-schakelaar-één-veld-één-keuze-één-knop
[340]: DECISIONS.md#340-de-geschiedenis-in-het-besluitenlog-niet-in-de-code
[341]: DECISIONS.md#341-de-assistent-een-kamer-zonder-regeling-en-wat-de-boiler-doet
[342]: DECISIONS.md#342-alleen-aircos-als-warmtebron
[343]: DECISIONS.md#343-de-zon-verdelen-één-lijst-voor-wie-de-zon-krijgt
[344]: DECISIONS.md#344-klaar-voor-een-nieuwe-taal-de-dienst-in-één-bestand-per-taal-minder-teksten
[345]: DECISIONS.md#345-eén-plek-per-onderwerp-meten-en-regeling-op-zon-en-warmte-vasthouden
[346]: DECISIONS.md#346-meldingen-kies-per-soort-wat-er-in-de-bel-komt
[347]: DECISIONS.md#347-eén-verhaal-over-regelen-en-de-weg-naar-de-uitgave-van-januari
[348]: DECISIONS.md#348-de-handleiding-volgt-de-app-en-securitymd-volgt-de-deuren
[349]: DECISIONS.md#349-thuis-lichter-en-de-telefoon-makkelijker-te-raken
[350]: DECISIONS.md#350-dunner-paginas-heten-zoals-hun-regel-en-één-getal-voor-hoe-ver-je-huis-is
[351]: DECISIONS.md#351-gasten-met-alleen-een-tracker-en-wie-wat-mag
[352]: DECISIONS.md#352-korter-aanpassen-opent-de-pagina-en-elke-tekst-één-keer
[353]: DECISIONS.md#353-de-zinnen-van-de-dienst-in-de-taalbestanden
[354]: DECISIONS.md#354-de-buitentemperatuur-van-een-airco-met-het-weer-als-controle
[355]: DECISIONS.md#355-zelf-bijstellen-herkennen-in-de-schaduw
[356]: DECISIONS.md#356-de-avond-verlengen-alleen-met-een-lamp-van-voor-de-nacht
[357]: DECISIONS.md#357-wat-comfort-aanhoudt-is-geen-ruimte-voor-zon
[359]: DECISIONS.md#359-doordraaien-terug-naar-twee-graden-de-aircos-vielen-niet-stil
[360]: DECISIONS.md#360-een-groep-van-lampen-staat-als-één-lamp-in-het-huis
[361]: DECISIONS.md#361-witgoed-herkennen-in-elke-taal-en-het-getal-op-toevoegen-uit-de-lijst-zelf
[362]: DECISIONS.md#362-je-huis-volgt-het-echte-huis-woningsoort-dak-kamers-erf-en-overkapping
[363]: DECISIONS.md#363-de-weg-terug-één-schakelaar-een-terugplan-en-een-dodemansknop-in-de-integratie
[364]: DECISIONS.md#364-zonder-stroommeter-telt-alleen-wat-echt-iets-vraagt
[365]: DECISIONS.md#365-je-huis-niets-gaat-meer-verloren-en-de-straat-muren-en-garage-kies-je-zelf
[366]: DECISIONS.md#366-de-laadpaal-is-te-slepen-naar-zijn-plek
[367]: DECISIONS.md#367-met-de-hand-werkt-in-twee-richtingen
[368]: DECISIONS.md#368-je-huis-versies-terugzetten-opnieuw-beginnen-en-de-kaart-opnieuw-proberen
[369]: DECISIONS.md#369-je-huis-eigen-tabs-met-erf-en-de-knop-bekijken
[370]: DECISIONS.md#370-je-huis-hoe-je-begint-van-de-kaart-zelf-tekenen-of-het-standaardhuis
[371]: DECISIONS.md#371-je-huis-een-serre-een-koude-buurmuur-en-een-strook-die-opgaat
[372]: DECISIONS.md#372-je-huis-zones-zelf-maken-een-gebouw-zonder-kaart-en-de-hoogte-per-etage
[373]: DECISIONS.md#373-je-huis-na-de-tekentafel-overal-hetzelfde-gebaar-alles-wat-overbodig-is-eruit
[374]: DECISIONS.md#374-je-huis-vorm-is-de-buitenkant-wat-erin-zit-noem-je-bij-etages-en-kamers
[375]: DECISIONS.md#375-je-huis-de-kaart-noemt-niets-losse-stukjes-op-het-erf-horen-bij-hun-buur
[376]: DECISIONS.md#376-je-huis-een-serre-of-berging-op-het-erf-kan-bij-het-huis-een-buitenunit-op-het-dak-de-lampsoort-overal
[377]: DECISIONS.md#377-een-radiatorknop-verwarmt-pas-als-de-cv-brandt-en-zones-in-de-kop
[378]: DECISIONS.md#378-thuis-een-serre-heeft-een-glazen-dak-dichte-zijkanten-en-glazen-deuren-voorin-een-schuur-krijgt-een-dak-naar-keuze-een-buitenunit-op-het-huis-blijft-staan
[379]: DECISIONS.md#379-achter-ingress-neemt-de-add-on-alleen-aan-wat-van-de-supervisor-komt
[380]: DECISIONS.md#380-kerst-in-het-huis-drie-dagen-een-kerstboom-en-de-arreslee-langs-de-zonneboog
[381]: DECISIONS.md#381-back-up-en-opnieuw-beginnen-volgen-een-tabel-en-het-logboek-blijft
[382]: DECISIONS.md#382-koppelen-met-home-assistant-is-een-eigen-stap-meteen-na-welkom
[383]: DECISIONS.md#383-stem-klaarzetten-één-knop-en-sunarc-kijkt-mee
[384]: DECISIONS.md#384-sunarc-beta-naast-de-gewone-sunarc-een-eigen-map-en-de-koppeling-blijft-waar-hij-was
[385]: DECISIONS.md#385-de-koppeling-heet-sunarc-link-en-alleen-zij-heeft-releases
[386]: DECISIONS.md#386-op-de-telefoon-is-alles-minstens-44-px-om-te-tikken-en-een-knop-heet-zoals-je-hem-ziet
[387]: DECISIONS.md#387-een-lampgroep-klapt-open-bij-apparaten-en-op-de-kamer-met-elke-lamp-apart
[388]: DECISIONS.md#388-teksten-een-bedrag-zonder-min-een-lidwoord-in-het-engels-en-hooguit-5000
[389]: DECISIONS.md#389-het-logboek-van-de-add-on-in-gewone-woorden-en-nog-niet-is-geen-fout
[390]: DECISIONS.md#390-je-huis-en-energie-onthouden-hun-antwoord-en-de-terugblik-telt-ook-wat-ruimer-erbij-zou-nemen
[391]: DECISIONS.md#391-op-het-always-on-display-beweegt-wat-op-thuis-beweegt
[392]: DECISIONS.md#392-een-garage-naast-het-huis-staat-bij-het-draaien-goed-en-het-huis-kan-gedraaid-blijven
[393]: DECISIONS.md#393-te-doen-zegt-bovenaan-wat-nu-moet-batterijen-filters-en-het-afval
[394]: DECISIONS.md#394-ramen-en-deuren-en-gordijnen-rolluiken-en-rolgordijnen-met-een-eigen-tekening
[395]: DECISIONS.md#395-het-voorbeeldhuis-staat-op-vandaag-en-heeft-een-gewoon-sluipverbruik
[396]: DECISIONS.md#396-een-nieuwe-rondleiding-en-het-blad-vernieuwd-na-de-winter
[397]: DECISIONS.md#397-helpen-bij-de-verwarming-per-soort-verwarming-zonder-weet-ik-niet
[398]: DECISIONS.md#398-de-laatste-ronde-van-kwaliteitsrapport-3-comfort-met--en--woorden-in-de-balk-en-het-wekwoord-niet-meer-meegeleverd
[399]: DECISIONS.md#399-je-huis-na-het-proefhuis-in-lent-eerst-de-straat-tot-de-rand-tekenen-muren-in-stukken-afdak-of-uitbouw-en-kamers-zones-en-de-trapkast
[400]: DECISIONS.md#400-je-huis-steekt-het-dak-hier-uit
[401]: DECISIONS.md#401-een-scherm-toevoegen-bij-bewoners
[402]: DECISIONS.md#402-een-account-uit-home-assistant-als-scherm-kiezen
[403]: DECISIONS.md#403-sensoren-bij-apparaten-een-sensor-op-een-deur-of-raam-en-een-lampgroep-als-één-lamp
[404]: DECISIONS.md#404-het-thermisch-model-kijkt-naar-wat-de-apparaten-echt-doen
[405]: DECISIONS.md#405-vandaag-als-warmtelinten-met-een-tijdschuif
[406]: DECISIONS.md#406-een-huis-zonder-regeling-met-meters-het-model-leert-ook-daar
[407]: DECISIONS.md#407-instellingen-elke-knop-zegt-wat-er-achter-zit
[408]: DECISIONS.md#408-een-tweede-lens-is-een-eigen-camera-en-de-beta-zegt-dat-hij-de-beta-is
[409]: DECISIONS.md#409-je-meldingen-staan-in-het-blad-meld-een-probleem
[410]: DECISIONS.md#410-de-zon-op-thuis-geen-zon-voor-hij-op-is-licht-op-de-kant-in-de-zon-de-boog-onder-de-kop
[411]: DECISIONS.md#411-veel-kamers-op-vandaag-korte-rijen-en-de-open-kamer-houdt-zijn-ruimte
[412]: DECISIONS.md#412-samsung-via-localthings-smart-control-is-starten-op-afstand
[413]: DECISIONS.md#413-een-open-blad-van-witgoed-volgt-de-machine
[414]: DECISIONS.md#414-screen-overal-gelijk-een-schuif-rechtop-en-een-ladder-op-vandaag
[415]: DECISIONS.md#415-elk-witgoed-start-zoals-zijn-koppeling-het-wil
[416]: DECISIONS.md#416-witgoed-in-een-huis-zonder-panelen-start-op-tijd
[417]: DECISIONS.md#417-vooruit-kijken-volgt-het-hoofdapparaat-en-de-cv-leert-in-het-voorverwarmen
[418]: DECISIONS.md#418-vandaag-de-tab-morgen-de-zon-op-de-telefoon-en-een-kamer-tussen-verwarmde-kamers
[419]: DECISIONS.md#419-een-melding-komt-ook-via-de-github-app-aan-en-volgt-het-kanaal-van-wie-meldde
[420]: DECISIONS.md#420-de-droger-op-thuis-opent-zijn-blad-panelen-op-het-dak-buiten-onder-het-huis
[421]: DECISIONS.md#421-een-nacht-waarin-de-auto-laadde-verklaart-de-app-zelf
[422]: DECISIONS.md#422-eufy-helemaal-live-beeld-als-videostroom-melders-voor-persoon-dier-en-voertuig-toevoegen-met-alle-soorten
[423]: DECISIONS.md#423-de-tuin-op-thuis-is-op-schaal
[424]: DECISIONS.md#424-het-voorbeeldhuis-is-af
[425]: DECISIONS.md#425-weer-in-elk-huis-co2-per-kamer-en-namen-uit-home-assistant
[426]: DECISIONS.md#426-meer-dan-één-deurbel-en-een-geluid-bij-de-bel-voor-meldingen
[427]: DECISIONS.md#427-de-rondleiding-één-keer-per-persoon-en-altijd-een-weg-terug-naar-home-assistant
[428]: DECISIONS.md#428-een-nieuw-huis-ziet-bij-energie-wat-er-nog-komt
[429]: DECISIONS.md#429-eén-schuif-voor-elke-tijd
[430]: DECISIONS.md#430-je-huis-tekenen-zonder-apparaten-stap-voor-stap
[431]: DECISIONS.md#431-het-menu-op-de-telefoon-een-zijbalk-vanaf-links-ook-met-een-veeg
[432]: DECISIONS.md#432-een-ruimte-buiten-verwarmen-klaar-om-een-eigen-eind-en-op-vandaag
[433]: DECISIONS.md#433-wie-woont-hier-van-elk-profiel-een-bewoner-een-scherm-of-een-gast
[434]: DECISIONS.md#434-de-assistent-een-zin-verbeteren-de-ruimte-vragen-en-een-antwoord-dat-erop-slaat
[435]: DECISIONS.md#435-de-klok-op-thuis-laat-de-datum-zien-en-een-tik-opent-je-dag
[436]: DECISIONS.md#436-een-plattegrond-onder-je-tekening-bij-je-huis
[437]: DECISIONS.md#437-de-assistent-neemt-de-lamp-in-de-kamer-die-je-noemt
[438]: DECISIONS.md#438-zonder-buitensensor-telt-het-weer-van-nu
[439]: DECISIONS.md#439-een-thermostaat-met-een-eigen-schema-gaat-na-de-hand-terug-naar-dat-schema
[440]: DECISIONS.md#440-het-geluid-van-de-bel-kies-je-in-het-blad-met-meldingen-ook-op-de-telefoon
[441]: DECISIONS.md#441-sunarc-als-losse-app-via-het-adres-van-home-assistant-en-iemand-toevoegen-in-vier-stappen
[442]: DECISIONS.md#442-een-straal-van-de-zonnewaaier-kies-je-met-een-tik-in-die-richting
[443]: DECISIONS.md#443-sunarc-link-een-melding-als-hij-ontbreekt-een-eigen-logo-en-zijn-versie-in-de-app
[444]: DECISIONS.md#444-de-handleiding-als-eigen-pagina-een-zijbalk-die-openschuift-en-de-stem-in-stappen
[445]: DECISIONS.md#445-de-assistent-af-aanpassen-met-een-zin-terugkijken-met-een-reden-de-handleiding-en-zichzelf-kennen
[446]: DECISIONS.md#446-een-meting-die-even-wegvalt-zet-niets-uit-en-een-lange-uitval-raakt-alleen-de-eigen-kamer
[447]: DECISIONS.md#447-het-vermogen-van-elektrische-verwarming-staat-bij-meten-en-regeling-en-de-slimme-meter-kijkt-mee
[448]: DECISIONS.md#448-een-temperatuur-die-niet-kan-telt-als-een-ontbrekende-meting
[449]: DECISIONS.md#449-een-eigen-stroommeter-bij-elektrische-verwarming-koppel-je-en-die-leert-het-vermogen
[450]: DECISIONS.md#450-een-ruimte-buiten-zegt-wat-de-verwarming-vraagt-en-houdt-rekening-met-de-hoofdzekering
[451]: DECISIONS.md#451-sunarc-regelt-per-kamer-met-een-vangnet-in-home-assistant
[452]: DECISIONS.md#452-automatisch-regelen-staat-voorop-en-sunarc-kent-geen-andere-regeling-meer
[453]: DECISIONS.md#453-uit-is-uit-een-thermostaat-die-blijft-hangen-telt-niet-als-een-brandende-cv
[454]: DECISIONS.md#454-een-airco-hoogstens-en-meestal-en-hoger-instellen-bij-verwarmen
[455]: DECISIONS.md#455-automatisch-regelen-voorop-in-het-blad-wat-sunarc-doet
[456]: DECISIONS.md#456-koppelen-bij-een-nieuwe-installatie-eigen-namen-naar-het-vangnet-en-teksten-die-zeggen-wat-sunarc-nu-doet
[457]: DECISIONS.md#457-klimaat-op-volgorde-eerst-de-dagdelen-dan-per-kamer-hoe-warm
<!-- links:einde -->
